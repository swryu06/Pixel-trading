// 🧰 v227 설치 때 폰 쪽: 펜스가 막 켜짐 · off 정책 폰이 근무·보유 중이면 바로 임대를 받음 (손절 막힘 없음) · 펜스 꺼짐에도 v227 인사
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const LE = await import('../../app/js/lease.js');
const wait = ms => new Promise(r => setTimeout(r, ms));

function phone({ policy = 'off', run = false, work = false, fence = 'off', fenceStatus = 200, viewSrv = false } = {}) {
  const w = { fence, fenceStatus, sent: [], holds: [], holder: 'none', epoch: 0 };
  const store = new Map(); const ls = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const fetchImpl = async (url, init = {}) => {
    const p = new URL(url).pathname;
    if (p === '/pt/fence') return { status: w.fenceStatus, text: async () => w.fence };
    w.sent.push({ p, body: init.body ? JSON.parse(init.body) : null });
    const me = w.holder === 'phone';
    if (p === '/srv/lease/hb') return { status: 200, json: async () => ({ ok: true, epoch: w.epoch, holder: w.holder, phase: 'held', me, drain: false, rev: 0 }) };
    if (p === '/srv/lease') return { status: 200, json: async () => ({ ok: true, epoch: w.epoch, holder: w.holder, phase: 'held', me, on: true }) };
    if (p === '/srv/lease/request' && viewSrv) return { status: 200, json: async () => ({ ok: true, epoch: w.epoch, holder: w.holder, phase: 'held', me: false, state: 'view' }) }; // 서버가 맡을 수 있음 → 보기만
    if (p === '/srv/lease/request') { w.holder = 'phone'; w.epoch++; return { status: 200, json: async () => ({ ok: true, epoch: w.epoch, holder: 'phone', phase: 'held', me: true, state: 'granted' }) }; }
    return { status: 200, json: async () => ({ ok: true, items: [], rev: 0, more: false }) };
  };
  w.L = LE.makeLease({ side: 'phone', S: { setLeaseHold: x => w.holds.push(x) }, ls, cfg: () => ({ relayIP: '1.2.3.4', relayKey: 'k', srvMode: policy, mode: 'live' }), fetchImpl, run: () => ({ run }), hasWork: () => work });
  w.reqs = () => w.sent.filter(x => x.p === '/srv/lease/request').length;
  return w;
}
const SELL = [{ market: 'KRW-BTC', side: 'ask', ord_type: 'market', volume: '1' }, 'POST', '/v1/orders'];

test('🧰 F2 off 정책 폰이 근무 중일 때 펜스가 켜짐 → 묻지 않고 바로 임대 요청 → 받은 뒤 손절 주문 됨 (repro1)', async () => {
  const w = phone({ run: true });
  await w.L.checkFence();
  assert.equal(w.L.view().canOrder, true);
  w.fence = 'on'; await w.L.checkFence(); await wait(50);
  assert.equal(w.reqs(), 1, '임대 요청 한 번');
  assert.equal(w.L.view().me, true); assert.equal(w.L.view().canOrder, true);
  const h = w.L.gate.headers(...SELL);
  assert.equal(h['x-pt-owner'], 'phone'); assert.equal(h['x-pt-epoch'], '1');
});

test('🧰 F2 근무는 꺼졌지만 보유·남은 주문(hasWork)이 있어도 바로 받음 · 둘 다 없으면 안 받음 (근무를 켤 때 받음)', async () => {
  const w = phone({ work: true });
  await w.L.checkFence(); w.fence = 'on'; await w.L.checkFence(); await wait(50);
  assert.equal(w.reqs(), 1); assert.equal(w.L.view().canOrder, true);
  const w2 = phone();
  await w2.L.checkFence(); w2.fence = 'on'; await w2.L.checkFence(); await wait(50);
  assert.equal(w2.reqs(), 0, '할 일 없는 폰은 가만히');
  assert.equal(w2.L.view().canOrder, false);
  // 주인 없음: '서버가 매매 중' 이 아니라 '주인을 정하는 중'
  assert.throws(() => w2.L.gate.headers(...SELL), e => e.kind === 'fenced' && e.message === LE.LMSG.NOBODY && !/서버가 매매 중/.test(e.message));
  // view 정책: 주인 없음 + 할 일 → 서버에게 물음 (🔁 반복 검사 3: 서버가 못 맡으면 폰에게) · 서버가 맡을 수 있으면 'view' → 받지 않음 · 서버 보기 글
  const w3 = phone({ policy: 'view', run: true, viewSrv: true });
  await w3.L.checkFence(); w3.fence = 'on'; await w3.L.checkFence(); await wait(50);
  assert.equal(w3.reqs(), 1); assert.equal(w3.L.view().me, false);
  assert.throws(() => w3.L.gate.headers(...SELL), e => e.message === LE.LMSG.VIEW);
});

test('🧰 F2 서버가 주인이면 그대로 묻기 (off 정책은 근무를 켤 때) · 막힌 글은 서버가 매매 중', async () => {
  const w = phone({ run: true });
  w.holder = 'server'; w.epoch = 4;
  await w.L.checkFence(); w.fence = 'on'; await w.L.checkFence(); await wait(50);
  assert.equal(w.reqs(), 0, '서버가 매매 중이면 묻지 않고 넘겨받지 않음');
  assert.throws(() => w.L.gate.headers(...SELL), e => e.message === LE.LMSG.FENCED);
});

test('🧰 F3 펜스 꺼짐(200 off)인 v227 서버: 1분에 한 번 인사 (hb · proto 1 · work) · 404(예전 전달 서버)·403 은 인사 안 함', async () => {
  const w = phone({ policy: 'handoff', work: true });
  await w.L.checkFence(); await wait(10);
  let hb = w.sent.filter(x => x.p === '/srv/lease/hb');
  assert.equal(hb.length, 1); assert.equal(hb[0].body.proto, 1); assert.equal(hb[0].body.work, true); assert.equal(hb[0].body.policy, 'handoff');
  assert.equal(/bithumbKey|relayKey|secret/i.test(JSON.stringify(hb[0].body)), false, '키 없음');
  await w.L.checkFence(); await wait(10);
  hb = w.sent.filter(x => x.p === '/srv/lease/hb');
  assert.equal(hb.length, 1, '1분 안에는 다시 안 함');
  assert.equal(w.L.view().canOrder, true, '인사는 주문을 막지 않음');
  for (const st of [404, 403]) {
    const w2 = phone({ fenceStatus: st, fence: 'not found' });
    await w2.L.checkFence(); await wait(10);
    assert.equal(w2.sent.length, 0, String(st));
  }
});
