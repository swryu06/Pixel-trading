// ☁️ v228 z4회차 (폰·서버 앱): 🆘 맞추기에서 대표님 같은 코인 · 멈춤 화면에서 켜기의 하루 장부 · 끄기 매도의 묶인 잔고 · 닫힌 폰의 끄기 뒤 하루 장부 · 서버 페이지 열 때 엔진 안 켬
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const BX = await import('../../app/js/bithumb.js');
const { Broker } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', relayKey: CFG.relayKey };

// ── #1 🆘 맞추기 (extsell) · 대표님이 같은 코인을 가짐
function sosEngine({ acc, orders = {}, order = null, base = 1000 } = {}) {
  const pos = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 100, entry: 800, mode: 'live' };
  const e = {
    cfg: { mode: 'live', feePct: 0.04 }, prices: { 'KRW-XRP': 700 }, closes: 0, sells: 0,
    st: { positions: [pos], ...(base == null ? {} : { coinBase: { 'KRW-XRP': { base, at: Date.now() - 3600e3 } } }) },
    api: { accounts: async () => acc, orders: async ({ state }) => orders[state] || [], ...(order ? { order } : {}) },
    closing: new Set(), broker: { sell: async () => { e.sells++; throw new Error('진짜 매도'); } },
    async close(p, why, px) { this.closes++; const f = await this.broker.sell(this.st, p, px, why); const left = +(p.qty - f.qty).toFixed(8); if (left > 1e-9) p.qty = left; else this.st.positions = this.st.positions.filter(x => x !== p); return f; },
    save() {},
  };
  return { e, pos };
}
const ACC1000 = [{ currency: 'XRP', balance: '1000', locked: '0' }, { currency: 'KRW', balance: '70000' }];

const ACC1100 = [{ currency: 'XRP', balance: '1100', locked: '0' }, { currency: 'KRW', balance: '70000' }];
test('z4 #1 🆘 맞추기: uuid 없이 · 대표님 XRP 1000 + 서버 100 을 폰이 팖 → 잔고 1000 = 대표님 것 → 서버 몫은 팔린 것 (장부에서 닫음 · 유령 없음 · 매도 없음)', async () => {
  const { e } = sosEngine({ acc: ACC1000 });
  const r = await H.extsellBook(e, e.st.positions[0], {});
  assert.equal(r.ok, true, r.msg); assert.doesNotMatch(r.msg, /아직 있어요/);
  assert.equal(e.st.positions.length, 0, '서버 장부에서 닫힘 (전엔 "아직 있어요" 로 유령 100 XRP 가 남아 손절이 대표님 코인을 팖)'); assert.equal(e.sells, 0);
  // 잔고 1100 (= 원래 1000 + 서버 100) · 원래 가진 양이 있으면 잔고로는 모름 → ok:false (맞출 일을 남김 · 지우지 않음)
  const a = sosEngine({ acc: ACC1100 });
  const ra = await H.extsellBook(a.e, a.e.st.positions[0], {});
  assert.equal(ra.ok, false); assert.equal(a.e.st.positions.length, 1); assert.equal(a.e.closes, 0); assert.equal(a.e.sells, 0);
  // 원래 가진 양을 모름 → ok:false
  const u = sosEngine({ acc: ACC1000, base: null });
  assert.equal((await H.extsellBook(u.e, u.e.st.positions[0], {})).ok, false);
  // 원래 가진 양 0 이고 잔고가 서버 몫을 다 덮음 → 🔧 z5회차: 잔고만으론 '아직 있음' 을 확정하지 않음 (뒤에 산 대표님 코인일 수 있음) → ok:false (체결 목록으로 다시)
  const z = sosEngine({ acc: [{ currency: 'XRP', balance: '100' }], base: 0 });
  const rz = await H.extsellBook(z.e, z.e.st.positions[0], {});
  assert.equal(rz.ok, false); assert.doesNotMatch(rz.msg, /아직 있어요/); assert.equal(z.e.st.positions.length, 1);
  // 원래 가진 양을 빼면 서버 몫이 반만 남음 → 반만 장부에서 뺌 (매도 없음)
  const h = sosEngine({ acc: [{ currency: 'XRP', balance: '1050' }] });
  const rh = await H.extsellBook(h.e, h.e.st.positions[0], {});
  assert.equal(rh.ok, true); assert.equal(h.e.sells, 0); assert.ok(Math.abs(h.e.st.positions[0].qty - 50) < 1e-9, String(h.e.st.positions[0].qty));
});

test('z4 #1 🆘 맞추기: uuid 없이도 빗썸 체결 목록(완료·매도·Caddy 시각 근처·같은 양)에서 그 주문을 찾아 실제 체결로 닫음 · 그 uuid 는 한 번만 (폰의 uuid 보고는 dup)', async () => {
  const at = Date.now() - 30e3;
  const done = [
    { uuid: 'old-1', side: 'ask', market: 'KRW-XRP', volume: '100', executed_volume: '100', created_at: new Date(at - 3600e3).toISOString() }, // 오래된 매도 (다른 것)
    { uuid: 'own-1', side: 'ask', market: 'KRW-XRP', volume: '7', executed_volume: '7', created_at: new Date(at - 5e3).toISOString() }, // 양이 다름 (대표님 것)
    { uuid: 'sos-1', side: 'ask', market: 'KRW-XRP', volume: '100', executed_volume: '100', created_at: new Date(at - 1e3).toISOString() },
  ];
  const order = async u => (u === 'sos-1' ? { uuid: u, state: 'done', side: 'ask', executed_volume: '100', paid_fee: '28', trades: [{ price: '700', volume: '100', funds: '70000' }] } : null);
  const { e } = sosEngine({ acc: ACC1100, orders: { done }, order }); // 잔고로는 모름 (원래 1000 + ?) → 체결 목록으로
  const r = await H.extsellBook(e, e.st.positions[0], { at, v: 100 });
  assert.equal(r.ok, true, r.msg); assert.equal(e.st.positions.length, 0, '서버 장부에서 닫힘'); assert.equal(e.sells, 0, '다시 팔지 않음');
  assert.deepEqual(e.st.sosDone, ['sos-1']);
  // 폰이 나중에 같은 uuid 로 알림 → dup
  const r2 = await H.extsellBook(e, { id: 'p9', market: 'KRW-XRP', qty: 100, entry: 800 }, { uuid: 'sos-1' });
  assert.equal(r2.dup, true);
  // 이미 uuid 로 맞춘 뒤 Caddy 기록 길(uuid 없음)이 늦게 옴 → 같은 주문만 맞음 → dup (잔고로 다시 셈하지 않음)
  const b = sosEngine({ acc: ACC1100, orders: { done }, order });
  b.e.st.sosDone = ['sos-1'];
  const r3 = await H.extsellBook(b.e, b.e.st.positions[0], { at, v: 100 });
  assert.equal(r3.dup, true); assert.equal(b.e.st.positions.length, 1);
  // 체결 목록을 못 읽음 → 잔고 길 (대표님 코인 · ok:false)
  const c = sosEngine({ acc: ACC1100, order });
  c.e.api.orders = async () => { throw new Error('429'); };
  assert.equal((await H.extsellBook(c.e, c.e.st.positions[0], { at, v: 100 })).ok, false);
  // 서버 앱 명령 길이 at·v 를 넘김
  assert.match(read('app/js/srvhost.js'), /case 'extsell': \{[\s\S]{0,500}at: Number\.isFinite\(\+arg\?\.at\)[\s\S]{0,120}v: /);
});

// ── #4 끄기 매도 (offSell) · 취소 직후 빗썸이 코인을 아직 locked 로 보임
function offRig(phases) {
  let i = 0; const sells = [];
  const accOf = () => phases[Math.min(i++, phases.length - 1)];
  const api = {
    accounts: async () => accOf(), orders: async () => [], ticker: async () => [{ trade_price: 1000 }],
    sellMarket: async (m, v) => { sells.push([m, v]); return { uuid: 'u1' }; },
    order: async () => ({ uuid: 'u1', state: 'done', side: 'ask', executed_volume: '10', trades: [{ price: '1000', funds: '10000', volume: '10' }] }),
  };
  const now = Date.now();
  const st = { positions: [{ id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 10, entry: 1000, cost: 10000, mode: 'live', openedAt: now - 6e5 }], orderIntents: [], coinBase: { 'KRW-XRP': { base: 0, at: now - 6e5 } } };
  const broker = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0, capitalKRW: 1e6 }, { state: () => st, save() {} });
  const e = { cfg: { mode: 'live', feePct: 0.04 }, prices: { 'KRW-XRP': 1000 }, st, closing: new Set(), save() {}, api, broker,
    async close(p, why, px) { try { const f = await this.broker.sell(this.st, p, px, why); if (f.gone || f.qty >= p.qty * 0.999) this.st.positions = this.st.positions.filter(x => x !== p); return f; } catch { p.sellAgain = true; return null; } } };
  return { e, sells };
}
const LOCK = [{ currency: 'KRW', balance: '0' }, { currency: 'XRP', balance: '0', locked: '10' }];
const FREE = [{ currency: 'KRW', balance: '0' }, { currency: 'XRP', balance: '10', locked: '0' }];
const fast = { sleep: async () => {}, tries: 2, ms: 0 };

test('z4 #4 끄기 매도: 코인이 계속 locked 로 보임 → 팔았다고 하지 않음 (ok:false · 장부 그대로 · 주문 없음)', async () => {
  const { e, sells } = offRig([LOCK]);
  const r = await H.offSell(e, { id: 'p1' }, fast);
  assert.equal(r.ok, false); assert.equal(r.locked, true);
  assert.equal(e.st.positions.length, 1, '장부 그대로 (손절 감시 계속)'); assert.deepEqual(sells, []);
});
test('z4 #4 끄기 매도: 잠깐 locked → 다시 읽으니 풀림 → 시장가로 진짜 팖', async () => {
  const { e, sells } = offRig([LOCK, FREE]);
  const r = await H.offSell(e, { id: 'p1' }, fast);
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.sold, true);
  assert.equal(sells.length, 1, '시장가 매도 한 번'); assert.equal(e.st.positions.length, 0);
});
test('z4 #4 끄기 매도: 매도 길이 "이미 계좌에 없음(gone)" 인데 잔고+묶인 양이 장부를 덮음 → 믿지 않음 (장부 그대로)', async () => {
  // 처음 읽을 땐 풀려 있음 (미리 확인 통과) → broker.sell 이 읽을 땐 balance 0 · locked 10 → gone → 다시 읽으면 locked 10
  const { e, sells } = offRig([FREE, LOCK, LOCK]);
  const r = await H.offSell(e, { id: 'p1' }, fast);
  assert.equal(r.ok, false, JSON.stringify(r)); assert.equal(e.st.positions.length, 1); assert.deepEqual(sells, []);
  assert.equal(Object.prototype.hasOwnProperty.call(e.broker, 'sell'), false, 'broker.sell 은 원래대로');
  // 진짜로 빗썸에 없음 (대표님이 빗썸 앱에서 팜) → 먼지로 장부만 (예전 그대로)
  const g = offRig([[{ currency: 'XRP', balance: '0', locked: '0' }]]);
  const rg = await H.offSell(g.e, { id: 'p1' }, fast);
  assert.equal(rg.ok, true); assert.equal(rg.dust, true); assert.equal(g.e.st.positions.length, 0); assert.deepEqual(g.sells, []);
});

// ── #2 · #5 폰 viewer
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
function rig(F, ls) {
  const logs = [];
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], orderIntents: [], day: {}, kill: false, auto: null }, prices: {}, timer: null,
    stop() { this.timer = null; }, start() { this.timer = 1; }, api: { orders: async () => [], accounts: async () => [] }, save() {},
    reload() { let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], orderIntents: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, setT: f => setTimeout(f, 1), LP: null, toast() {}, tgMute() {}, pushLog: (k, t) => logs.push(t), confirm: () => true, onLeave() {} });
  return { v, engine, logs };
}
const done = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); S.storeIssue.switchHold = 0; };
const phoneState = today => JSON.stringify({ positions: [], orderIntents: [], auto: null, kill: false, day: { date: today, trades: 0, realized: 0, aiKRW: 0, startEquity: 1e7 } });

test('z4 #2 멈춤 화면(보유 없음)에서 바로 ☁️ 켬 → 서버의 오늘 장부(손실·매수 수)를 먼저 이어받아 올림 (서버가 0 부터 다시 세지 않음)', async () => {
  const today = VW.kstToday(Date.now());
  mem.clear(); mem.set('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' })); mem.set('pt.state', phoneState(today));
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [];
  F.day = { d: today, t: 6, ai: 1200, real: -200000, start: 1e7, n: 5, w: 0, sum: -200000 };
  const ls = globalThis.localStorage;
  const { v } = rig(F, ls);
  try {
    SM.saveOn({ on: true, sid: 's1', at: Date.now() - 5000 }, ls);
    v.enter('s1');
    assert.ok(await until(() => ls.getItem(VW.DAY_KEY)));
    F.fence = 'off'; F.mode = { mode: 'off', sid: 's1', phase: 'idle', forced: false, held: 0, parked: false, intents: 1 };
    await v.recheck();
    assert.ok(v.V.stale && !v.heldBlock, '보유 없는 멈춤 화면');
    F.mode = { mode: 'off', sid: 's1', phase: 'idle', forced: false, held: 0, parked: true, intents: 0 };
    const r = await v.turnOn();
    assert.equal(r.ok, true, JSON.stringify(r));
    const st = JSON.parse(F.adopted?.state || 'null');
    assert.equal(st.day.realized, -200000, '서버의 오늘 손실'); assert.equal(st.day.trades, 6, '서버의 오늘 매수 수'); assert.equal(st.day.aiKRW, 1200);
  } finally { done(v); }
});

test('z4 #2 다시 연 앱(pt.srvOn stale · 보유 없음) · 보기만 뒤 ⚙ 켜기도 같음', async () => {
  const today = VW.kstToday(Date.now());
  mem.clear(); mem.set('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' })); mem.set('pt.state', phoneState(today));
  const ls = globalThis.localStorage;
  ls.setItem(VW.DAY_KEY, JSON.stringify({ d: today, t: 3, ai: 50, real: -70000, start: 1e7 }));
  SM.saveOn({ on: false, stale: true, sid: 's1' }, ls);
  const F = makeFakeSrv(); F.fence = 'off'; F.mode = { mode: 'off', sid: 's1', phase: 'idle', parked: true, held: 0, intents: 0 }; F.pos = [];
  const { v } = rig(F, ls);
  try {
    assert.equal(await v.boot({ ver: 'srv-5.1' }), 'stale');
    const r = await v.turnOn();
    assert.equal(r.ok, true, JSON.stringify(r));
    const st = JSON.parse(F.adopted?.state || 'null');
    assert.equal(st.day.realized, -70000); assert.equal(st.day.trades, 3);
  } finally { done(v); }
});

test('z4 #5 끄기를 누르고 폰을 닫음 → 서버가 혼자 다 팔아 손실이 커짐 → 다시 열면 서버가 준 끝 장부(/srv/mode day)를 이어받음', async () => {
  const today = VW.kstToday(Date.now());
  const run = async (finalDay) => {
    mem.clear(); mem.set('pt.state', phoneState(today));
    const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')];
    F.day = { d: today, t: 4, ai: 100, real: -10000, start: 1e7, n: 3, w: 0, sum: -10000 };
    const ls = memLS();
    let R = rig(F, ls);
    SM.saveOn({ on: true, sid: 's1', at: Date.now() - 5000 }, ls);
    R.v.enter('s1');
    assert.ok(await until(() => ls.getItem(VW.DAY_KEY)));
    SM.saveOn({ on: true, sid: 's1', at: Date.now() - 5000, offing: 's2', offAt: Date.now() }, ls);
    done(R.v);
    F.pos = []; F.fence = 'off'; F.mode = { mode: 'off', on: false, sid: 's2', phase: 'idle', parked: true, held: 0, intents: 0, sold: 1, ...(finalDay ? { day: finalDay } : {}) };
    R = rig(F, ls);
    try { assert.equal(await R.v.boot({ ver: 'srv-5.1' }), 'owner'); } finally { done(R.v); }
    return { st: JSON.parse(mem.get('pt.state')), logs: R.logs };
  };
  const a = await run({ d: today, t: 4, ai: 100, real: -300000, start: 1e7 });
  assert.equal(a.st.day.realized, -300000, '끄기 전부 팔기 손실 포함'); assert.equal(a.st.kill, false);
  // 끝 장부를 못 받음 (예전 서버) → 낡은 것을 조용히 쓰지 않음: 알림 + 새 매수 멈춤
  const b = await run(null);
  assert.equal(b.st.kill, true, '새 매수 멈춤');
  assert.ok(b.logs.some(t => t === VW.VMSG.offNoDay), b.logs.join('\n'));
});

test('z4 #3 서버 페이지(proto 2 · __ptEmit)는 열 때 엔진을 켜지 않음 (runner 가 되살리기 뒤에 켬) · 열 때 savedAt 을 기억', () => {
  const m = read('app/js/main.js');
  assert.match(m, /const srvProto2 = SRV_HOST && typeof globalThis\.__ptEmit === 'function';\nif \(!srvWait && !srvProto2\) bootLocal\(\);/);
  assert.match(read('app/js/store.js'), /export const bootSavedAt = /);
  assert.match(read('app/js/srvhost.js'), /bootAt: \(\) => \+S\.bootSavedAt \|\| 0/);
  // 저장 전에 읽은 값 (모듈을 불러올 때) · 그 뒤 저장해도 안 바뀜
  const b0 = S.bootSavedAt; S.saveState({ positions: [] }); assert.equal(S.bootSavedAt, b0);
});
