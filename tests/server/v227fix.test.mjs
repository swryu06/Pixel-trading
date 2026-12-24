// 🔁 v227 검사 고침 (서버 쪽) 되돌아가지 않게: 받는 임대의 펜스 기록 · 넘겨받기 실패 · 정책 · 디스크 · 표시 파일 · 거울 · 예비 확인
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, readdirSync, chmodSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import * as Le from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
import { fnv2 } from '../../server/synccore.mjs';
import { makeWorld, PH_A, PH_B, KEYS } from './harness.mjs';

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const H = (o, e, d, mth, ord, side) => ({ 'x-pt-owner': o, 'x-pt-epoch': String(e), 'x-pt-dev': d, 'x-forwarded-method': mth, 'x-forwarded-uri': mth === 'DELETE' ? '/v1/order?uuid=u1' : '/v1/orders', 'x-pt-ord': b64(ord), ...(side ? { 'x-pt-side': side } : {}) });
const BID = { m: 'KRW-BTC', s: 'bid', t: 'price', p: 5000, v: null, ct: 1 }, ASK = { m: 'KRW-BTC', s: 'ask', t: 'market', p: null, v: 1, ct: 1 };
async function grant(w, ph) { await ph.hb(); const r = await ph.request(); assert.equal(r.state, 'granted'); return r; }
const pushState = async (ph, st = { positions: [], orderIntents: [] }) => { ph.write('state', st); assert.equal((await ph.pushAll()).done, true); };

test('X-PT-Side 는 실제 주문과 같아야 함 (예비 확인이 매수를 매도로 속아 통과시키지 않게)', () => {
  const l = { ...Le.emptyLease(3), holder: 'phone', dev: PH_A, phase: 'held' };
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'POST', BID, 'ask')).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'POST', ASK, 'del')).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'DELETE', { u: 'u1', ct: 1 }, 'ask')).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'POST', BID, 'bid')).ok, true);
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'POST', ASK, 'ask')).ok, true);
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'DELETE', { u: 'u1', ct: 1 }, 'del')).ok, true);
  assert.equal(Le.fenceCheck(l, H('phone', 3, PH_A, 'POST', BID)).ok, true, '없으면 예전 그대로');
  assert.equal(Le.decodeOrd(b64({ ...BID, i: 'abc123' })).i, 'abc123', '주문 의도 번호');
});

test('넘겨받기 판단: 보기만 정책·아무도 없음 → 서버 · 끔 정책·아무도 없음·폰 소식 없음 → 서버(손절만) · 받아 넣지 못한 폰 → 서버', () => {
  const s = (lease, o = {}) => ({ lease: { phase: 'held', ...lease }, now: 1e9, bootAt: 0, fenceOn: true, beatAt: 1e9, lastHbAt: 1e9, ...o });
  assert.equal(Le.takeoverDue(s({ holder: 'none', policy: 'view' })), 'view');
  assert.equal(Le.takeoverDue(s({ holder: 'none', policy: 'off' })), '', '끔 · 폰이 살아 있음');
  assert.equal(Le.takeoverDue(s({ holder: 'none', policy: 'off' }, { lastHbAt: 1e9 - 61e3 })), 'nobody');
  assert.equal(Le.takeoverDue(s({ holder: 'phone', policy: 'off' }, { beatAt: 0 })), '', '끔 · 폰이 가지면 그대로');
  assert.equal(Le.takeoverDue(s({ holder: 'phone', policy: 'view' }, { notReadyAt: 1e9 - 91e3 })), 'notready');
  assert.equal(Le.takeoverDue(s({ holder: 'phone', policy: 'view' }, { notReadyAt: 1e9 - 30e3 })), '');
  assert.equal(Le.takeoverDue(s({ holder: 'phone', policy: 'view' }, { sleepAt: 1e9 - 20e3 })), '', '보기만 정책은 잠듦으로 안 넘겨받음');
});

test('T1·T4-dead 로 받는 폰도 펜스 기록을 받음 (앞 주인의 마지막 주문을 빗썸 목록으로 맞춤)', async () => {
  const w = makeWorld();
  try {
    const a = w.phone(PH_A), b = w.phone(PH_B);
    await grant(w, a); await pushState(a);
    const o = await a.order('KRW-XRP', 'bid', { type: 'limit', price: 1000, volume: 5 }); assert.ok(o.ok);
    w.clk.add(61e3);
    const r = (await b.call('POST', '/lease/request', { dev: PH_B, rev: 0 })).json;
    assert.equal(r.state, 'granted');
    assert.ok(r.fenceIntents?.some(x => x.ord?.m === 'KRW-XRP' && x.ord?.s === 'bid'), 'T4-dead 펜스 기록');
    // T1: 놓은 뒤 다른 폰이 아무도 없을 때 받아도
    await b.call('POST', '/lease/release', { dev: PH_B, epoch: r.epoch, rev: 0 });
    assert.equal(w.ctl.lease.holder, 'none');
    const r2 = (await a.call('POST', '/lease/request', { dev: PH_A, rev: 0 })).json;
    assert.equal(r2.state, 'granted'); assert.ok(Array.isArray(r2.fenceIntents), 'T1 도 펜스 기록 (빈 목록이어도)');
    assert.ok(r2.fenceIntents.some(x => x.ord?.m === 'KRW-XRP'));
  } finally { w.done(); }
});

test('넘겨받기 실패 → 단계는 held · 폰이 달라면 기다리지 않고 바로 (펜스 기록 함께) · 알림은 5분에 한 번', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone();
    await grant(w, ph); ph.write('run', { run: true, auto: true, kill: false, at: 1 }); await pushState(ph, { positions: [{ id: 'p', market: 'KRW-XRP', qty: 1 }], orderIntents: [] });
    const ad = w.ctl.app; const realTake = ad.takeover;
    ad.takeover = async () => ({ ok: false, msg: '시험 실패' });
    await w.run(65e3);
    assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.phase, 'held', '실패해도 taking 에 머물지 않음');
    assert.ok(w.ctl.takeFail);
    const n = w.alerts.filter(x => /넘겨받지 못했어요/.test(x)).length;
    await w.run(60e3);
    assert.equal(w.alerts.filter(x => /넘겨받지 못했어요/.test(x)).length, n, '10초마다 다시 하지만 알림은 5분에 한 번');
    const r = (await ph.call('POST', '/lease/request', { dev: PH_A, rev: 0 })).json;
    assert.equal(r.state, 'granted', '서버가 매매 못 하므로 바로'); assert.ok(Array.isArray(r.fenceIntents));
    assert.equal(w.ctl.lease.holder, 'phone'); assert.equal(w.ctl.takeFail, null);
    ad.takeover = realTake;
  } finally { w.done(); }
});

test('정책은 ⚙ 에서 더 나중에 바꾼 기기만 (polAt) · hb 답에 on·정책', async () => {
  const w = makeWorld();
  try {
    const a = w.phone(PH_A), b = w.phone(PH_B);
    let j = await a.hb({ policy: 'view', polAt: 100 });
    assert.equal(w.ctl.lease.policy, 'view'); assert.equal(j.on, true); assert.equal(j.policy, 'view');
    j = await b.hb({ policy: 'handoff', polAt: 1 }); assert.equal(w.ctl.lease.policy, 'view', '기본값 기기가 뒤집지 않음'); assert.equal(j.policy, 'view');
    await b.hb({ policy: 'handoff' }); assert.equal(w.ctl.lease.policy, 'view', 'polAt 없음 = 옛 앱');
    await b.hb({ policy: 'handoff', polAt: 200 }); assert.equal(w.ctl.lease.policy, 'handoff');
    rmSync(w.flag); j = await a.hb(); assert.equal(j.on, false, '펜스 꺼짐을 hb 로 알림');
  } finally { w.done(); }
});

test('디스크에 펜스 기록을 못 쓰면: 매도·취소는 통과(메모리 기록) · 새 매수는 pt_fence_err · 넘겨받을 때 메모리 기록도', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone();
    await grant(w, ph); await pushState(ph);
    const E = w.ctl.lease.epoch;
    w.ctl.d.journalFile = path.join(w.root, 'no-such-dir', 'fence.jsonl');
    const L = { ...w.ctl.lease };
    let r = w.ctl.fence(H('phone', E, PH_A, 'POST', BID, 'bid')); assert.equal(r.code, 409); assert.equal(r.json.error.name, 'pt_fence_err');
    r = w.ctl.fence(H('phone', E, PH_A, 'POST', { ...ASK, i: 'm1' }, 'ask')); assert.equal(r.code, 200, '손절은 보냄');
    r = w.ctl.fence(H('phone', E, PH_A, 'DELETE', { u: 'u1', ct: 2 }, 'del')); assert.equal(r.code, 200, '취소는 보냄');
    assert.equal(w.ctl.memJournal.length, 2);
    assert.ok(w.alerts.some(x => /디스크/.test(x)));
    assert.ok(w.ctl.journalIntents(E + 1).some(x => x.ord?.i === 'm1'), '메모리 기록도 넘겨받을 때');
    void L;
  } finally { w.done(); }
});

test('새 임대를 저장하기 전에 옛 표시 파일부터 지움 · 못 지우면 임대를 안 바꿈', () => {
  const w = makeWorld();
  try {
    const d = path.join(w.root, 'mk'); mkdirSync(d);
    writeFileSync(path.join(d, `phone-3-${PH_A}`), ''); writeFileSync(path.join(d, 'server-4-srv'), '');
    Le.dropStaleMarkers(d, 'server-4-srv'); assert.deepEqual(readdirSync(d), ['server-4-srv']);
    Le.dropStaleMarkers(path.join(w.root, 'none'), 'x'); // 없는 폴더는 그대로
    if (process.getuid?.() !== 0) {
      chmodSync(w.markers, 0o500);
      const before = { ...w.ctl.lease };
      writeFileSync(path.join(w.root, 'x'), '');
      try { assert.throws(() => w.ctl.persist(Le.grantTo(w.ctl.lease, 'phone', PH_A, 1, 't'))); assert.equal(w.ctl.lease.epoch, before.epoch); }
      finally { chmodSync(w.markers, 0o700); }
    }
  } finally { w.done(); }
});

test('거울: state·settings·journal 은 지우지 않음 · push 답에 from · keys 로 일부만 받기 (upto 그대로) · 새로 시작하면 gen 이 바뀜', () => {
  const w = makeWorld();
  try {
    const dir = path.join(w.root, 'm2');
    const m = new Mirror(dir, { now: w.clk.now, log: () => {} }).load();
    const g0 = m.gen; assert.match(g0, /^[a-z0-9]{6,32}$/);
    const it = (k, s, raw) => ({ k, e: 1, s, kind: 'full', raw, h: fnv2(raw) });
    let r = m.push({ items: [it('state', 1, '{"positions":[]}'), it('levels', 2, '{"a":1}')] }, { owner: 'phone', epoch: 1 });
    assert.equal(r.ok, true); assert.ok(Number.isFinite(r.from)); assert.ok(r.from < m.head);
    r = m.push({ items: [{ k: 'state', e: 1, s: 3, kind: 'del' }, { k: 'levels', e: 1, s: 4, kind: 'del' }] }, { owner: 'phone', epoch: 1 });
    assert.equal(m.get('state'), '{"positions":[]}', '보유 기록은 안 지움'); assert.equal(m.get('levels'), null);
    assert.ok(r.acked.state != null, '거절도 답은 줌 (다시 안 보내게)');
    const p = m.pull({ since: 0, keys: ['state'] });
    assert.deepEqual(p.items.map(x => x.k), ['state']); assert.equal(p.upto, 0, '일부만 받으면 커서 그대로'); assert.equal(p.gen, g0);
    assert.equal(new Mirror(dir, { now: w.clk.now, log: () => {} }).load().gen, g0, '다시 켜도 같음');
    rmSync(path.join(dir, 'meta.json'), { force: true });
    if (!existsSync(path.join(dir, 'meta.json'))) assert.notEqual(new Mirror(dir, { now: () => w.clk.now() + 1, log: () => {} }).load().gen, g0, '거울이 새로 시작 → gen 다름');
  } finally { w.done(); }
});

test('runner 가 꺼졌을 때 예비 확인: 매도·취소만 · 통과한 것은 로그 → 넘겨받을 때 펜스 기록과 함께', async () => {
  const w = makeWorld();
  try {
    w.fbLog = path.join(w.root, 'fb.log'); w.ctl.d.fallbackLog = w.fbLog;
    const ph = w.phone();
    await grant(w, ph); await pushState(ph, { positions: [{ id: 'p', market: 'KRW-XRP', qty: 5 }], orderIntents: [] });
    w.relayUp = false;
    const ask = await ph.order('KRW-XRP', 'ask', { volume: 5 }); assert.equal(ask.ok, true, '매도는 통과');
    const nb = w.bithumb.orders.size;
    const bid = await w.relay(ph.name, { method: 'POST', path: '/v1/orders', headers: ph.headers({ m: 'KRW-XRP', s: 'bid', t: 'price', p: 5000, v: null, ct: 2 }), body: '{}' });
    assert.equal(bid.status, 409, '매수는 막힘 (주인이어도)'); assert.equal(w.bithumb.orders.size, nb);
    // 옛 앱 (X-PT-Side 없음) → 예비 확인 통과 못 함
    const h = ph.headers({ m: 'KRW-XRP', s: 'ask', t: 'market', v: 1, ct: 1 }); delete h['x-pt-side'];
    const r = await w.relay(ph.name, { method: 'POST', path: '/v1/orders', headers: h, body: '{}' });
    assert.equal(r.status, 409);
    const fb = Le.readFallbackLog(w.fbLog);
    assert.equal(fb.length, 1); assert.equal(fb[0].ord.s, 'ask'); assert.equal(fb[0].fb, 1); assert.equal(fb[0].d, PH_A.slice(0, 4));
    assert.ok(w.ctl.journalIntents(w.ctl.lease.epoch + 1).some(x => x.ord?.s === 'ask' && x.ord?.m === 'KRW-XRP'));
    // 망가진 줄·실패한 답·틀린 주인은 버림
    writeFileSync(w.fbLog, '{bad\n' + JSON.stringify({ status: 409, ts: 1, request: { headers: { 'X-Pt-Owner': ['phone'], 'X-Pt-Epoch': ['1'] } } }) + '\n' + JSON.stringify({ status: 200, ts: 1, request: { headers: { 'X-Pt-Owner': ['pc'], 'X-Pt-Epoch': ['1'] } } }) + '\n', { flag: 'a' });
    assert.equal(Le.readFallbackLog(w.fbLog).length, 1);
    assert.deepEqual(Le.readFallbackLog(path.join(w.root, 'nope')), []);
    assert.equal(JSON.stringify(Le.readFallbackLog(w.fbLog)).includes(KEYS.relayKey), false);
  } finally { w.done(); }
});

test('FREEZE_KEYS: 넘겨줄 때 꼭 보낼 기록 = 대표님 기록 (run 빼고)', () => {
  assert.ok(Le.FREEZE_KEYS.includes('state')); assert.ok(Le.FREEZE_KEYS.includes('settings')); assert.ok(!Le.FREEZE_KEYS.includes('run'));
});

test('최종: 실전인데 서버에 빗썸 키가 없으면 서버 근무 켜기(T6)로 임대를 가져가지 않음 (폰만 막히지 않게)', async () => {
  const w = makeWorld({ policy: 'off' });
  try {
    const ph = w.phone(); await grant(w, ph);
    ph.write('settings', { mode: 'live', srvMode: 'off' }); await pushState(ph);
    await w.run(61e3);
    w.ctl.d.hasKeys = () => false;
    const r = await w.ctl.startCmd('start');
    assert.equal(r.ok, false); assert.match(r.msg, /키가 없어요/);
    assert.equal(w.ctl.lease.holder, 'phone'); assert.equal(w.ctl.lease.epoch, 1);
    w.ctl.d.hasKeys = () => true;
    assert.equal((await w.ctl.startCmd('start')).ok, true);
    assert.equal(w.ctl.lease.holder, 'server');
  } finally { w.done(); }
});
