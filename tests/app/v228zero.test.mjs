// 🔧 v228 'ON = 0개일 때만' (폰): 켜기를 누름 → 보유·주문·빗썸 미체결이 0 이면 바로 · 아니면 '0개 기다림'
//  기다리는 동안 새 매수만 멈춤 (손절·매도·취소는 나감) · 0 이 되면 저절로 켬 · [그만두기] = 평소대로
//  답을 잃고 앱이 꺼져도 두 주인이 되지 않음 (펜스 + /srv/mode 로 정함)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, tick, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const XRP = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 10, entry: 1000, cost: 10000, stop: 950, target: 1100 };

function rig(F, { positions = [], intents = [], orders = [], fetchImpl = null } = {}) {
  mem.clear();
  mem.set('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  mem.set('pt.state', JSON.stringify({ positions, orderIntents: intents, day: {} }));
  mem.set('pt.journal', JSON.stringify([{ at: 1, pid: 'j0', market: 'KRW-ETH', pnl: 1 }]));
  BX.setOrderGate(null); S.storeIssue.switchHold = 0; S.setLeaseHold('');
  const R = { orders, ordFail: false, polls: [], t: 1e12 };
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [...positions], orderIntents: [...intents], day: {}, kill: false, auto: null }, prices: {}, timer: 1,
    stop() { this.timer = null; }, start() { this.timer = 1; }, reload() {}, save() { S.saveState?.(this.st); },
    api: { orders: async ({ market }) => { if (R.ordFail) throw new Error('429'); return R.orders.filter(o => o.market === market); }, accounts: async () => [] } };
  const now = () => (R.t += 1000);
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls: globalThis.localStorage, dev: 'd1', fetchImpl: fetchImpl || ((u, i) => F.fetch(u, i)), setI: f => { R.polls.push(f); return 0; }, setT: f => setTimeout(f, 1), now, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => {} });
  R.v = v; R.engine = engine;
  // 5초 넘게 지난 듯 감시 한 번
  R.step = async () => { R.t += SM.SM.zeroOrdMs + 1000; const zp = R.polls.find(f => /zeroPollMs/.test(String(f))); zp(); await tick(5); while (v.waiting?.busy) await tick(5); };
  return R;
}
const bid = () => { try { BX.orderGate()?.headers({ side: 'bid', market: 'KRW-BTC' }, 'POST'); return 'sent'; } catch (e) { return e.kind === 'fenced' ? 'blocked' : 'err'; } };
const ask = () => { try { BX.orderGate()?.headers({ side: 'ask', market: 'KRW-XRP' }, 'POST'); return 'sent'; } catch { return 'blocked'; } };
const del = () => { try { BX.orderGate()?.headers({}, 'DELETE'); return 'sent'; } catch { return 'blocked'; } };
const done = R => { try { R.v.V.armStop = true; R.v.cancelWait(); R.v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); S.storeIssue.switchHold = 0; };

test('0개 기다림: 보유가 있으면 서버에 아무것도 안 보냄 · 새 매수만 멈춤 (손절·매도·취소는 나감) · 그만두기 = 평소대로', async () => {
  const F = makeFakeSrv(), R = rig(F, { positions: [XRP] });
  try {
    const r = await R.v.turnOn();
    assert.equal(r.ok, false); assert.equal(r.waiting, true); assert.equal(r.msg, SM.SM_MSG.waitZero(1)); assert.match(r.msg, /^보유 1개가 정리되면 서버로 넘어가요/);
    assert.equal(F.calls.filter(c => c.p.startsWith('/srv/')).length, 0, '서버에 아무것도 안 보냄 (보유를 넘기지 않음)');
    assert.equal(F.fence, 'off'); assert.equal(R.v.on, false);
    assert.equal(S.storeIssue.switchHold, 1, '새 회의 안 엶'); assert.equal(bid(), 'blocked', '새 매수 막힘'); assert.equal(ask(), 'sent', '손절·목표 매도는 나감'); assert.equal(del(), 'sent', '취소도');
    assert.equal(R.engine.timer, 1, '근무(보유 감시)는 그대로');
    assert.deepEqual(SM.loadOn(globalThis.localStorage).wz?.full, true, '앱이 꺼져도 이어서 기다림');
    assert.equal(R.v.waiting.msg, r.msg);
    assert.equal((await R.v.turnOn()).waiting, true, '두 번 눌러도 기다림 하나');
    await R.step(); assert.equal(F.calls.filter(c => c.p.startsWith('/srv/')).length, 0, '보유가 남은 동안은 안 넘어감');
    const c = R.v.cancelWait(); assert.equal(c.ok, true); assert.equal(c.msg, SM.SM_MSG.waitCancel);
    assert.equal(R.v.waiting, null); assert.equal(S.storeIssue.switchHold, 0); assert.equal(BX.orderGate(), null); assert.deepEqual(SM.loadOn(globalThis.localStorage), { on: false });
    await R.step(); assert.equal(F.calls.filter(c => c.p.startsWith('/srv/')).length, 0, '그만둔 뒤엔 안 넘어감');
  } finally { done(R); }
});

test('0개 기다림 → 손절로 보유가 정리됨 → 저절로 서버로 (서버는 보유 0 으로 시작 · 펜스 on · 폰은 보기만 · 폰은 매수 못 함)', async () => {
  const F = makeFakeSrv(), R = rig(F, { positions: [XRP] });
  try {
    assert.equal((await R.v.turnOn()).waiting, true);
    R.engine.st.positions = []; mem.set('pt.state', JSON.stringify({ positions: [], orderIntents: [], day: {} })); // 손절로 팔림 (엔진이 평소대로)
    await R.step();
    assert.ok(await until(() => R.v.on, 2000), '저절로 켜짐');
    assert.equal(F.fence, 'on'); assert.equal(SM.stateFlat(F.adopted.state), true, '서버가 받은 state 는 보유 0');
    assert.equal(F.adopted.journal, mem.get('pt.journal'), '기록·학습은 같이');
    assert.equal(R.v.waiting, null); assert.equal(SM.loadOn(globalThis.localStorage).on, true);
    assert.equal(S.leaseHold?.() ?? S.storeIssue.leaseHold, 'srv', '이 폰은 보기만');
  } finally { done(R); }
});

test('보유 0 + 빗썸에 이 폰이 낸 미체결 주문 → 안 넘어감 (주문이 끝나면 넘어감) · 미체결을 못 읽으면 안 넘어감 · 대표님 주문은 안 셈', async () => {
  const at = Date.now() - 3600e3;
  const F = makeFakeSrv(), R = rig(F, { intents: [] });
  R.engine.st.coinBase = { 'KRW-XRP': { at, base: 0 } };
  R.orders = [{ uuid: 'u1', market: 'KRW-XRP', side: 'ask', ord_type: 'limit', created_at: new Date(at + 5e3).toISOString(), volume: '10', price: '1100' }];
  try {
    const r = await R.v.turnOn();
    assert.equal(r.waiting, true); assert.equal(r.msg, SM.SM_MSG.ordOpen(1));
    assert.equal(F.calls.some(c => c.p.startsWith('/srv/mode')), false); assert.equal(bid(), 'blocked');
    R.ordFail = true; await R.step(); assert.equal(R.v.waiting.msg, SM.SM_MSG.ordUnknown); assert.equal(R.v.on, false);
    R.ordFail = false; R.orders = [{ uuid: 'own', market: 'KRW-XRP', side: 'bid', ord_type: 'limit', created_at: new Date(at - 86400e3).toISOString(), volume: '1', price: '500' }]; // 대표님이 빗썸 앱에서 예전에 건 주문
    await R.step();
    assert.ok(await until(() => R.v.on, 2000), '이 폰 주문이 끝나면 넘어감');
    assert.equal(F.fence, 'on');
  } finally { done(R); }
});

test('보유 0 이면 바로 켬 · 서버가 거절(held: 폰 state 에 보유) → 이 폰이 계속 주인 · 두 주인 없음', async () => {
  const F = makeFakeSrv(), R = rig(F);
  try {
    const r = await R.v.turnOn();
    assert.equal(r.ok, true); assert.equal(R.v.on, true); assert.equal(F.fence, 'on');
  } finally { done(R); }
  const F2 = makeFakeSrv(); F2.fail.prep = true; const R2 = rig(F2);
  try {
    const r = await R2.v.turnOn(); assert.equal(r.ok, false); assert.equal(R2.v.on, false); assert.equal(F2.fence, 'off');
    assert.equal(bid(), 'sent', '이 폰이 계속 주인 (매수 가능)'); assert.equal(S.storeIssue.switchHold, 0); assert.deepEqual(SM.loadOn(globalThis.localStorage), { on: false });
  } finally { done(R2); }
});

test('답을 잃음 + 앱이 꺼짐 → 다시 열 때까지 이 폰도 서버도 같이 사지 않음 · 펜스/서버로 하나만 주인', async () => {
  for (const commit of [true, false]) {
    const F = makeFakeSrv(); F.fail.onLost = commit;
    let lost = true, sent = false, dead = false;
    const fx = (u, i) => { const s = String(u); if (dead) return Promise.reject(new TypeError('app killed')); if (s.endsWith('/srv/mode/on')) { sent = true; if (lost && !commit) return Promise.reject(new TypeError('lost')); return F.fetch(u, i); } if (lost && sent && /\/pt\/fence|\/srv\/mode/.test(s)) return Promise.reject(new TypeError('net')); return F.fetch(u, i); }; // LTE 끊김: 그 뒤로 펜스·서버 모두 안 보임
    const R = rig(F, { fetchImpl: fx });
    const r = await R.v.turnOn();
    assert.equal(r.pending, true, `commit=${commit}: 답을 잃음`);
    assert.equal(R.v.on, false); assert.equal(bid(), 'blocked', '이 폰은 매수 못 함 (팔기만)');
    const o = SM.loadOn(globalThis.localStorage); assert.ok(o.arming, JSON.stringify(o)); assert.equal(o.on, false);
    // 서버: 펜스가 켜졌으면 서버가 주인 (폰 매수는 Caddy 가 막음) · 안 켜졌으면 서버는 안 삼 (on 을 못 받음 · prep 은 사지 않음)
    assert.equal(F.fence, commit ? 'on' : 'off');
    R.v.V.armStop = true; dead = true; done(R); // 앱이 꺼짐 (메모리의 확인 고리도 멈춤)
    // 다시 엶 (같은 localStorage)
    lost = false;
    const keep = new Map(mem);
    const R2 = rig(F); for (const [k, x] of keep) mem.set(k, x);
    try {
      const b = await R2.v.boot({ ver: 'srv-5.1' });
      if (commit) { assert.equal(b, 'viewer'); assert.equal(R2.v.on, true, '펜스 on → 보기만 (서버만 주인)'); }
      else {
        assert.equal(b, 'arming'); assert.equal(bid(), 'blocked', '확인 전엔 팔기만');
        const x = await R2.v.V.armP; assert.equal(x.ok, false); assert.ok(F.aborted.size >= 1, '서버에 그 sid 취소');
        assert.equal(R2.v.on, false); assert.equal(bid(), 'sent', '서버가 취소를 받은 뒤에만 이 폰이 주인'); assert.equal(F.fence, 'off');
      }
    } finally { done(R2); }
  }
});

test('앱이 꺼졌다 켜져도 0개 기다림 이어서 (새 매수 멈춤) · 화면: 그만두기 버튼 · 기다림 중 펜스가 켜지면 보기만', async () => {
  const F = makeFakeSrv(), R = rig(F, { positions: [XRP] });
  await R.v.turnOn(); const keep = new Map(mem); done(R);
  const R2 = rig(F, { positions: [XRP] }); for (const [k, x] of keep) mem.set(k, x);
  try {
    assert.equal(await R2.v.boot({ ver: 'srv-5.1' }), 'normal');
    assert.ok(R2.v.waiting); assert.equal(bid(), 'blocked'); assert.equal(S.storeIssue.switchHold, 1);
  } finally { done(R2); }
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="srv-wait-cancel"/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /viewer\.cancelWait\(\)/);
  const vsrc = readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
  assert.match(vsrc, /name === 'pt_srvmode' && !V\.on && !V\.lostAt && \(!S\.storeIssue\.switchHold \|\| V\.wz\)/, '기다리는 중에 서버 모드가 되면 보기만');
});
