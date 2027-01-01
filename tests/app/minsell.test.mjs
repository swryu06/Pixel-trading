// 🧱 v228.240 못 파는 코인 막기: 가짜 빗썸(최소 5,000원 거절)에 진짜 Broker·Engine
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js'), { Broker } = await import('../../app/js/broker.js'), MM = await import('../../app/js/minsell.js'), J = await import('../../app/js/journal.js');
await new Promise(r => setTimeout(r, 300));
const M = 'KRW-NEAR', FEE = 0.0004;
function rig(o = {}) {
  mem.clear();
  const said = [], x = { px: 1000, coin: 0, krw: 1e6, orders: [], fill: 1, no: '' }, by = new Map();
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.02, limitSell: 'off', limitBuy: false, execPick: false, sellMeet: false, exitPick: false, posLock: 'off', capitalKRW: 7e5, maxPositionPct: 40, maxOpen: 5, ...o.cfg });
  Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {} });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  const done = (side, v, px) => { const id = 'o' + (by.size + 1), funds = v * px; x.coin += side === 'bid' ? v : -v; x.krw += side === 'bid' ? -funds * (1 + FEE) : funds * (1 - FEE); by.set(id, { uuid: id, state: 'done', side, market: M, executed_volume: String(v), paid_fee: String(funds * FEE), trades: [{ volume: String(v), funds: String(funds), price: String(px) }] }); x.orders.push([side, Math.round(funds), +v.toFixed(6)]); return { uuid: id }; };
  const api = { hasKeys: true, accounts: async () => [{ currency: 'KRW', balance: String(x.krw), locked: '0' }, { currency: 'NEAR', balance: String(x.coin), locked: '0' }],
    buyMarketKRW: async (m, krw) => { if (krw < 5000) throw Object.assign(new Error('최소 5,000원'), { status: 400 }); return done('bid', krw / (1 + FEE) / x.px, x.px); },
    buyLimit: async (m, px, vol) => { if (vol * px < 5000) throw Object.assign(new Error('최소 5,000원'), { status: 400 }); return done('bid', vol * x.fill, px); },
    sellMarket: async (m, vol) => { const v = +vol; if (v * x.px < 5000) throw Object.assign(new Error('최소 5,000원'), { status: 400 }); if (v > x.coin + 1e-9) throw Object.assign(new Error('잔고 부족'), { status: 400 }); return done('ask', v, x.px); },
    order: async id => by.get(id), orders: async () => [], cancel: async () => ({}), orderbook: async () => [{ market: M, orderbook_units: [{ ask_price: x.px, bid_price: x.px - 1, ask_size: 1e6, bid_size: 1e6 }] }], ticker: async () => [{ market: M, trade_price: String(x.px) }], candles: async () => [], warnings: async () => [] };
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} }); e.broker.preBuy = async () => o.pre ?? '';
  if (o.last) e.broker.preOrder = async () => x.no;
  if (o.install !== false) MM.msInstall(e, { trades: () => o.trades || [] });
  e.pxFresh = () => x.px; e.prices[M] = x.px;
  const own = (krw, p = {}) => { const q = krw / 1000; x.coin += q; const pos = { id: 'p' + (e.st.positions.length + 1), market: M, name: '니어', qty: q, entry: 1000, cost: krw, stop: 980, initStop: 980, target: 1100, openedAt: Date.now() - 300e3, mode: 'live', scalp: true, auto: true, via: 'meet', ...p }; e.st.positions.push(pos); return pos; };
  const px = p => { x.px = p; e.prices[M] = p; };
  return { e, x, said, own, px };
}
test('예전: 5,000원에 사고 떨어지면 장부만 지워지고 코인이 남음 (니어와 같은 일)', async () => {
  const r = rig({ install: false }), f = await r.e.broker.buy(r.e.st, M, 5000, 1000, { stopPct: 1 }); assert.ok(f.cost <= 5001);
  r.e.st.positions.push({ id: 'a', market: M, name: '니어', qty: f.qty, entry: f.avg, cost: f.cost, stop: 990, initStop: 990, openedAt: Date.now(), mode: 'live', via: 'meet' }); r.px(956);
  await r.e.close(r.e.st.positions[0], 'stop', 956); assert.equal(r.e.st.positions.length, 0); assert.ok(r.x.coin > 4.9, '코인이 남음'); assert.ok(!r.x.orders.some(o => o[0] === 'ask'));
});
test('① 새 매수는 6,000원부터 → 손절이 진짜로 나감 · 손절이 멀면 더 크게 · 더 사기는 그대로', async () => {
  const r = rig(), f = await r.e.broker.buy(r.e.st, M, 5000, 1000, { stopPct: 1 }); assert.ok(Math.abs(f.cost - 6000) < 1, f.cost);
  const p = { id: 'a', market: M, name: '니어', qty: f.qty, entry: f.avg, cost: f.cost, stop: 990, initStop: 990, openedAt: Date.now(), mode: 'live', via: 'meet' }; r.e.st.positions.push(p);
  const g = await r.e.broker.buy(r.e.st, M, 5000, 1000, { posId: 'a', stopPct: 1 }); assert.ok(Math.abs(g.cost - 5000) < 1); p.qty += g.qty; p.cost += g.cost;
  r.px(940); await r.e.close(p, 'stop', 940); assert.ok(r.x.coin < 1e-6); assert.equal(MM.msFloor(1), 6000); assert.ok(MM.msFloor(20) * 0.8 >= 5150); assert.equal(MM.msFloor(undefined), 6000);
  const b = rig(); assert.ok(Math.abs((await b.e.broker.buy(b.e.st, M, 20000, 1000, {})).cost - 20000) < 1, '큰 주문은 그대로');
});
test('① 한 코인 한도에 6,000원이 안 들어가면 안 삼 · 앞 관문이 막으면 그대로 막힘', async () => {
  const r = rig({ cfg: { capitalKRW: 13000, maxPositionPct: 40 } }); await assert.rejects(r.e.broker.buy(r.e.st, M, 5000, 1000, {}), e => e.nofill && /한도/.test(e.message)); assert.equal(r.x.orders.length, 0);
  const s = rig({ pre: '넓은 호가' }); await assert.rejects(s.e.broker.buy(s.e.st, M, 9000, 1000, {}), /넓은 호가/);
});
test('② 조금만 체결되면 팔 수 있게 채움 · 멈춤이면 안 채움 · 조각은 6,000원↑', async () => {
  const r = rig({ cfg: { limitBuy: true } }); r.x.fill = 0.3; const f = await r.e.broker.buy(r.e.st, M, 6000, 1000, { stopPct: 1 }); assert.ok(f.qty * 1000 > 6500 && f.cost < 7100, f.cost); assert.ok(Math.abs(f.qty - r.x.coin) < 1e-6); assert.equal(r.e.st.orderIntents.length, 0); assert.ok(r.said.some(t => /더 채웠/.test(t)));
  const n = rig({ cfg: { limitBuy: true }, last: 1 }); n.x.fill = 0.3; const o = n.e.api.buyLimit; n.e.api.buyLimit = async (...a) => { const z = await o(...a); n.x.no = '비상 정지'; return z; }; const g = await n.e.broker.buy(n.e.st, M, 6000, 1000, {}); assert.ok(g.cost < 2000); assert.equal(n.x.orders.length, 1);
  assert.equal(MM.msSplit({ sty: 'split', n: 3 }, 10000).sty, 'mkt'); assert.equal(MM.msSplit({ sty: 'split', n: 3 }, 13000).n, 2); assert.equal(MM.msSplit({ sty: 'split', n: 2, first: { sty: 'lim', T: 5 } }, 10000).T, 5); assert.equal(MM.msSplit(null, 1), null); assert.equal(MM.msSplit({ sty: 'lim' }, 1).sty, 'lim');
});
test('③ 5,100원 밑으로 내려가면 팔 수 있을 때 정리', async () => {
  const r = rig(), p = r.own(5400, { stop: 800 }); r.px(960); await r.e.msTick(); assert.equal(r.e.st.positions.length, 1); r.px(940); await r.e.msTick(); assert.equal(r.e.st.positions.length, 0); assert.ok(r.x.coin < 1e-9); assert.equal(J.trades().at(-1).why, 'minsell');
  const q = rig(); q.own(5050, { mode: 'hand' }); await q.e.msTick(); assert.equal(q.x.orders.length, 0);
});
test('④ 이미 남은 것: 다음 매도에 같이 팔림 · 손익은 이 보유 것만', async () => {
  const at = new Date().toISOString(), r = rig({ trades: [{ gone: true, dust: true, mode: 'live', market: M, at, mr: { q: 1.4 } }] }); r.x.coin = 1.4; await r.e.msTick(); assert.equal(MM.msLeft()[M].qty, 1.4);
  const p = r.own(10000); r.px(1010); await r.e.close(p, 'target', 1010); assert.ok(r.x.coin < 1e-9); assert.deepEqual(MM.msLeft(), {}); const t = J.trades().at(-1); assert.ok(Math.abs(t.pnl - 96) <= 1, t.pnl); assert.ok(r.said.some(s => /같이 팔았어요/.test(s)));
});
test('④ 5,000원 밑 보유를 정리하면 적어 둠 → 값이 5,100원↑ 되면 혼자 팖 · 대표님 코인은 안 건드림', async () => {
  const r = rig(), p = r.own(5200); r.px(950); await r.e.close(p, 'stop', 950); assert.ok(Math.abs(MM.msLeft()[M].qty - 5.2) < 1e-9); r.x.coin += 3; // 대표님이 따로 산 3개
  await r.e.msTick(Date.now()); assert.equal(r.x.orders.length, 0); r.px(1000); await r.e.msTick(Date.now() + 61e3); assert.ok(Math.abs(r.x.coin - 3) < 1e-9, '적어 둔 양만'); assert.deepEqual(MM.msLeft(), {});
  const q = rig(), z = q.own(5200); q.px(950); await q.e.close(z, 'stop', 950); q.x.coin = 0; await q.e.msTick(); assert.deepEqual(MM.msLeft(), {}, '직접 파셨으면 지움');
  const s = rig({ trades: [{ gone: true, dust: true, mode: 'live', market: M, at: new Date().toISOString(), mr: { q: 1.4 } }] }); s.x.coin = 9; await s.e.msTick(); assert.deepEqual(MM.msLeft(), {}, '예전 것은 지갑과 양이 맞을 때만');
});
test('반만 파는 매도에는 안 섞임', async () => {
  const r = rig(), p = r.own(30000); r.x.coin += 1.4; MM.msAdd(M, 1.4); await r.e.close(p, 'partial', 1000, 0.5); assert.equal(p.qty, 15); assert.equal(MM.msLeft()[M].qty, 1.4);
});

test('v228.265 💱 유진 지정가만: 조금 사지면 팔 수 있게 한 번 채움 · 비상 정지면 안 채움 · 많이 사지면 안 쫓음', { timeout: 30000 }, async () => {
  const K = await import('../../app/js/tkmaker.js'), plan = { maker: { T: 1, skip: true, yj: 1 }, maxMove: 0.3, stopPct: 1 };
  const go = async (krw, fill, stop) => {
    const r = rig({ cfg: { limitBuy: true } }); r.x.fill = fill; r.e.orderNo = () => r.x.no; r.e.broker.preOrder = (m, p) => r.e.orderNo(m, p); K.mkInstall(r.e);
    if (stop) { const o = r.e.api.buyLimit; r.e.api.buyLimit = async (...a) => { const z = await o(...a); r.x.no = '비상 정지'; return z; }; }
    K.mkBegin(r.e, { m: M, p: 999, ask: 1000 }); let f; try { f = await r.e.broker.buy(r.e.st, M, krw, 1000, plan); await assert.rejects(r.e.api.buyMarketKRW(M, 6000), /시장가로 안 쫓음/); } finally { K.mkEndCur(); }
    return { r, f };
  };
  const a = await go(6000, 0.4); assert.ok(a.f.qty * 1000 > 5600 && a.f.cost < 7600, a.f.cost); assert.equal(a.r.x.orders.length, 2); assert.ok(Math.abs(a.f.qty - a.r.x.coin) < 1e-6); assert.equal(a.r.e.st.orderIntents.length, 0);
  const b = await go(6000, 0.4, 1); assert.ok(b.f.cost < 2500); assert.equal(b.r.x.orders.length, 1);
  const c = await go(20000, 0.4); assert.equal(c.r.x.orders.length, 1); assert.ok(c.f.cost < 8100);
});
