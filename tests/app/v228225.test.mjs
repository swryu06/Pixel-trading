// 🤝 v228.225 코인 3갈래 (회의·유진·하준): 따로 사고 · 제 몫만 팔고 · 합친 한도 · 합계 ≤ 빗썸 잔고
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const CB = await import('../../app/js/codebuy.js');
const L = await import('../../app/js/lots.js');
const LB = await import('../../app/js/lotbal.js');
const J = await import('../../app/js/journal.js');
const { Broker } = await import('../../app/js/broker.js');
const ST = await import('../../app/js/store.js');
LB.lbInstall(Engine);
const M = 'KRW-XRP';
function engine(o = {}) {
  const said = [], buys = [], sells = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6, maxPositionPct: 10, ...o.cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: 1e6, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 });
  e.equity = () => 1e6; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  const flt = { k: 1 };
  e.broker = { cashKRW: async () => 1e6, leftover: () => e.st.orderIntents || [], busy: () => false, seq: () => 1,
    buy: async (st, m, krw, px, x) => { buys.push({ m, krw, via: x?.via }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; },
    sell: async (st, p, pr, why) => { sells.push([p.id, p.qty, why]); const q = p.qty * flt.k; return { proceeds: q * pr, avg: pr, fee: 0, qty: q }; } };
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [], accounts: async () => [] };
  e.sspPlanBuy = () => null; e.makerPre = () => null; e.cashFit = async () => ''; e.deskNo = () => ''; e.huntNo = () => ''; e.sqzhNo = () => '';
  return { e, said, buys, sells, flt };
}
const lot = (id, via, qty, o = {}) => ({ id, market: M, name: '리플', qty, entry: 1000, cost: qty * 1000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 300e3, mode: 'live', scalp: true, auto: true, via, ...o });
const three = (a = 30, b = 20, c = 10) => { const r = engine(); r.e.st.positions = [lot('m', 'meet', a, { stop: 985 }), lot('y', 'tk:ema', b), lot('h', 'hunt', c, { stop: 995 })]; return r; };

test('이름표: via → 3갈래 · 예전 보유도 자동 · 직접 주문 제외', () => {
  assert.deepEqual(['meet', undefined, 'desk', 'sqzh', 'tk:x', 'hunt', 's2code'].map(CB.laneTeam), ['meeting', 'meeting', 'yujin', 'yujin', 'yujin', 'hajun', 'code']);
  const ps = [lot('a', 'desk', 1), lot('b', 'hunt', 1), lot('c', undefined, 1), lot('d', 'x', 1, { mode: 'hand' })];
  assert.equal(LB.tagTeams(ps), 3); assert.deepEqual(ps.map(p => p.team), ['yujin', 'hajun', 'meeting', undefined]); assert.equal(LB.tagTeams(ps), 0);
  assert.deepEqual(ps.slice(0, 3).map(L.lotLabel), ['유진 몫', '하준 몫', '회의 몫']);
});
test('매수: 다른 갈래 보유는 안 막음 · 같은 갈래·직접 주문·다른 모드·결과 모름은 막음 · 다른 코드 길은 예전 그대로', () => {
  const no = (p, via) => { const { e } = engine(); e.block = () => ''; e.st.positions = [].concat(p); return e.codeNo(M, Date.now(), via); };
  assert.equal(no(lot('m', 'meet', 30), 'hunt'), ''); for (const v of ['sqzh', 'desk', 'tk:x']) for (const p of [lot('m', 'meet', 30), lot('h', 'hunt', 30)]) assert.equal(no(p, v), '이미 보유 (다른 팀)', v); // 🔒 v228.238 유진은 안 겹쳐 삼
  assert.equal(no(lot('y', 'tk:a', 30), 'hunt'), '');
  for (const [p, via] of [[lot('y', 'desk', 30), 'tk:x'], [lot('h', 'hunt', 30), 'hunt'], [lot('x', 'meet', 30, { mode: 'hand' }), 'hunt'], [lot('x', 'meet', 30, { mode: 'dry' }), 'hunt'], [lot('x', 'meet', 30, { intent: 1 }), 'hunt'], [lot('m', 'meet', 30), 's2code'], [lot('m', 'meet', 30), 'reentry']]) assert.equal(no(p, via), '이미 보유', via);
});
test('실제 codeBuy: 회의가 가진 코인을 하준이 따로 삼 · 셋 합쳐 한 코인 한도 100,000원', async () => {
  const { e, buys, said } = engine(); e.st.positions = [lot('m', 'meet', 90)];
  const o = { m: M, name: '리플', px: 1000, last: 1000, stopPct: 0.8, targetPct: 1.6, via: 'hunt', sizeK: 1, yf: 1 };
  const r = await e.codeBuy(o); assert.ok(r.pos, JSON.stringify(r) + said.join('\n')); assert.ok(buys[0].krw <= 10000, String(buys[0].krw));
  assert.equal(e.st.positions.length, 2); assert.equal(e.st.positions[0].qty, 90, '회의 몫 그대로');
  assert.equal((await e.codeBuy(o)).no, '이미 보유'); assert.equal(buys.length, 1);
  const b = engine(); b.e.st.positions = [lot('m', 'meet', 97)]; assert.ok((await b.e.codeBuy(o)).no); assert.equal(b.buys.length, 0, '남은 자리 3,000원 → 안 삼');
  const d = engine().e; assert.equal(d.lotUsed({ cost: 30000, dca: { S: 90000 } }), 90000); assert.equal(d.lotUsed({ cost: 30000, split: { rest: 9000 }, lad: { st: 'wait', rest: 1000 } }), 40000);
});
test('매도: 저마다 제 양만 · 6,000원 아래로 남는 몫만 같이 · 급한 정리는 셋 다', async () => {
  const a = three(); await a.e.close(a.e.st.positions[2], 'stop', 995); assert.deepEqual(a.sells, [['h', 10, 'stop']]); assert.deepEqual(a.e.st.positions.map(p => p.id), ['m', 'y']);
  await a.e.close(a.e.st.positions[1], 'target', 1020); assert.deepEqual(a.sells[1], ['y', 20, 'target']); assert.deepEqual(a.e.st.positions.map(p => [p.id, p.qty]), [['m', 30]]);
  const b = three(30, 20, 5.5); await b.e.close(b.e.st.positions[0], 'stop', 1000); assert.deepEqual(b.sells, [['m', 35.5, 'stop']]); assert.deepEqual(b.e.st.positions.map(p => p.id), ['y'], '유진 몫은 그대로');
  const c = three(); await c.e.close(c.e.st.positions[1], 'manual', 1000); assert.deepEqual(c.sells, [['y', 60, 'manual']]); assert.equal(c.e.st.positions.length, 0);
});
test('부분 체결: 나머지는 판 사람 몫으로 남아 다시 팖 · 다른 몫 그대로', async () => {
  const r = three(); r.flt.k = 0.4; const h = r.e.st.positions[2]; await r.e.close(h, 'stop', 995);
  assert.ok(Math.abs(h.qty - 6) < 1e-9); assert.equal(h.sellAgain.why, 'stop'); assert.deepEqual(r.e.st.positions.map(p => p.id), ['m', 'y', 'h']); assert.equal(r.e.st.positions[0].qty, 30);
});
test('찌꺼기 5,000원 아래: 주문 없이 가장 큰 몫에 합침 (손절선 그대로 · 손익 합 보존) · 다른 몫이 없으면 예전처럼', async () => {
  J.clearTrades?.(); const r = three(30, 20, 3), r0 = r.e.st.day.realized;
  const c0 = r.e.st.positions.reduce((a, p) => a + p.cost, 0); await r.e.close(r.e.st.positions[2], 'stop', 990);
  assert.equal(r.sells.length, 0); const m = r.e.st.positions[0]; assert.deepEqual(r.e.st.positions.map(p => p.id), ['m', 'y']);
  assert.equal(m.qty, 33); assert.equal(m.stop, 985); assert.ok(Math.abs(m.cost - 32970) < 1e-6); assert.ok(Math.abs(m.entry - 32970 / 33) < 1e-6);
  const c1 = r.e.st.positions.reduce((a, p) => a + p.cost, 0); assert.ok(Math.abs((c1 - c0) - (r.e.st.day.realized - r0)) < 1e-6, '줄어든 원가 = 적은 손익'); assert.equal(r.e.closing.size, 0);
  const b = three(30, 20, 3); b.e.st.positions[0].adding = true; await b.e.close(b.e.st.positions[2], 'stop', 990); assert.equal(b.e.st.positions.length, 3); assert.equal(b.e.st.positions[2].sellAgain.why, 'stop', '큰 몫이 사는 중 → 곧 다시');
  const o = engine(); o.e.st.positions = [lot('h', 'hunt', 3)]; await o.e.close(o.e.st.positions[0], 'stop', 990); assert.deepEqual(o.sells, [['h', 3, 'stop']]);
});
test('가짜 빗썸 잔고로 진짜 Broker: 유진 손절이 회의·하준 양을 안 팖', async () => {
  const { e } = three(); const sent = []; let bal = 60, krw = 1e6;
  const api = { accounts: async () => [{ currency: 'KRW', balance: String(krw), locked: '0' }, { currency: 'XRP', balance: String(bal), locked: '0' }] };
  e.cfg.limitSell = 'off'; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} }); e.broker._exOn = () => false;
  for (const k of ['order', 'place', 'sellMarket', 'marketSell', 'createOrder']) api[k] = async (...a) => { sent.push([k, ...a]); throw new Error('시험: 주문 안 냄'); };
  const y = e.st.positions[1]; await e.close(y, 'stop', 989); const txt = JSON.stringify(sent);
  assert.ok(sent.length >= 1, '주문 시도'); assert.ok(/"?20(\.0*)?"?/.test(txt) && !/"?60(\.0*)?"?[,}\]]/.test(txt), txt);
});
test('합계 > 잔고: 연속 2번이면 그 코인 새 매수만 막고 알림 1번 · 손절은 됨 · 맞으면 풀림 · 못 읽음/주문 중이면 그대로', async () => {
  const { e, said, sells } = three(); let have = 40, bad = false; e.prices[M] = 1000;
  e.api.accounts = async () => (bad ? null : [{ currency: 'KRW', balance: '1' }, { currency: 'XRP', balance: String(have - 5), locked: '5' }]);
  const blk = () => e.block(e.ph(), M, e.st.positions[0]); const n0 = () => said.filter(s => /합계가 빗썸/.test(s)).length;
  await LB.lbCheck(e); assert.equal(LB.lbNo(e.st, M), ''); await LB.lbCheck(e); await LB.lbCheck(e);
  assert.match(blk(), /잔고보다 많음/); assert.equal(n0(), 1); assert.equal(LB.lbNo(e.st, 'KRW-BTC'), '');
  bad = true; await LB.lbCheck(e); assert.match(blk(), /잔고보다 많음/, '못 읽으면 그대로'); bad = false;
  await e.close(e.st.positions[1], 'stop', 989); assert.equal(sells.length, 1, '손절은 계속');
  await LB.lbCheck(e); assert.equal(LB.lbNo(e.st, M), '', '회의 30 + 하준 10 = 40 → 풀림'); assert.ok(said.some(s => /다시 맞아/.test(s)));
  have = 0; e.broker.busy = () => true; assert.equal(await LB.lbCheck(e), null);
});

// ── 검토에서 찾은 것 (가짜 빗썸 + 진짜 Broker) ─────────────────────────────
function ex(o = {}) {
  ST.save('journal', []); // 앞 시험의 손절 뒤 쉼 지움
  const r = engine(), { e } = r, w = { xrp: o.xrp ?? 60, krw: 1e6, sent: [], os: [], n: 0, listBad: false };
  Object.assign(e.cfg, { limitSell: 'off', limitBuy: false, execPick: false });
  const done = (side, vol, funds, x = {}) => { const u = { uuid: 'u' + w.n++, side, market: M, state: 'done', created_at: new Date().toISOString(), executed_volume: vol, paid_fee: 0, trades: [{ funds, volume: vol, price: 1000 }], ...x }; w.os.push(u); return u; };
  const bad = () => Object.assign(new Error('timeout'), { timeout: true });
  Object.assign(e.api, {
    accounts: async () => [{ currency: 'KRW', balance: String(w.krw) }, { currency: 'XRP', balance: String(w.xrp) }],
    orders: async ({ state }) => { if (w.listBad) throw new Error('429'); return w.os.filter(x => x.state === state); }, order: async u => w.os.find(x => x.uuid === u), cancel: async () => ({}),
    sellMarket: async (m, v) => { v = +v; w.sent.push(['SELL', v]); w.xrp -= v; w.krw += v * 1000; const u = done('ask', v, v * 1000, { ord_type: 'market', volume: v }); if (o.sellSlow && !w.slow) { w.slow = 1; await new Promise(z => setTimeout(z, o.sellSlow)); throw bad(); } return u; },
    buyMarketKRW: async (m, k) => { w.sent.push(['BUY', k]); await new Promise(z => setTimeout(z, 150)); w.xrp += k / 1000; w.krw -= k; return done('bid', k / 1000, k, { ord_type: 'price', price: k }); } });
  e.broker = new Broker(e.api, e.cfg, { state: () => e.st, save: () => {} }); e.prices[M] = 1000; return { ...r, w };
}
const sum = e => e.st.positions.reduce((a, p) => a + p.qty, 0);
test('검토①: 하준이 사는 중에 회의 손절이 체결됐는데 응답이 끊김 → 주문 목록으로 확인 · 하준 몫을 또 팔지 않음', async () => {
  const { e, w } = ex({ sellSlow: 700 }); e.st.positions = [lot('m', 'meet', 60)]; e.block(e.ph(), M);
  const b = e.codeBuy({ m: M, name: '리플', px: 1000, last: 1000, stopPct: 0.8, targetPct: 1.6, via: 'hunt', sizeK: 0.4, yf: 1 });
  let br = null; b.then(x => { br = x; }); while (!w.sent.length && !br) await new Promise(z => setTimeout(z, 10)); assert.ok(w.sent.length, JSON.stringify(br));
  const p = e.close(e.st.positions[0], 'stop', 1000); assert.ok((await b).pos); await p;
  const m = () => e.st.positions.find(x => x.id === 'm'); assert.ok(m(), '아직 결과 모름'); assert.equal(e.st.orderIntents.length, 1, '기록을 남김');
  w.listBad = true; await e.close(m(), 'stop', 1000); assert.ok(m()); assert.equal(e.st.orderIntents.length, 1, '목록도 못 읽으면 다음에'); w.listBad = false;
  await e.close(m(), 'stop', 1000); assert.equal(m(), undefined);
  assert.deepEqual(w.sent.filter(x => x[0] === 'SELL'), [['SELL', 60]], '매도는 한 번'); assert.ok(sum(e) > 0 && Math.abs(sum(e) - w.xrp) < 1e-6, `장부 ${sum(e)} = 잔고 ${w.xrp}`);
});
test('검토②③: 다른 몫들의 결과 모르는 매도·걸어 둔 지정가 때문에 이 몫 손절이 밀리지 않음', async () => {
  const a = three(); a.e.st.orderIntents = [{ id: 'j', side: 'ask', market: M, qty: 50, posId: 'm', lots: ['m', 'y'], at: Date.now(), coinBefore: 60, krwBefore: 0 }];
  await a.e.close(a.e.st.positions[2], 'stop', 995); assert.deepEqual(a.sells, [['h', 10, 'stop']]); assert.equal(a.e.lotBusy(a.e.st.positions[1]), 'ask', '같이 판 기록의 뒤 몫도 확인 중');
  const b = three(); b.e.closing = new Set(['y']); b.e.st.orderIntents = [{ id: 'l', side: 'ask', market: M, qty: 20, posId: 'y', ls: 'u1' }]; const t = Date.now();
  await b.e.close(b.e.st.positions[2], 'stop', 995); assert.deepEqual(b.sells, [['h', 10, 'stop']]); assert.ok(Date.now() - t < 90, '바로');
});
test('검토④⑤: 다른 갈래가 있어도 회의가 제 몫을 더 삼 · 주문 직전 셋 합계로 자름', async () => {
  const { e } = engine(); const m = lot('m', 'meet', 20, { scout: true }); e.st.positions = [m, lot('h', 'hunt', 30)];
  const seen = []; const P = {}; L.installLots(P); // 설치는 한 번 · 아래는 엔진 것
  e.lotTop = M; assert.equal(e.codeLotOf(M), null); e.lotTop = null; assert.equal(e.codeLotOf(M).id, 'h'); assert.equal(seen.length, 0);
  assert.deepEqual(LB.lotClamp(e, M, 80000, { posId: 'm' }), { krw: 50000 }); assert.deepEqual(LB.lotClamp(e, 'KRW-A', 80000, {}), { krw: 80000 });
  e.st.positions[1].cost = 78000; assert.match(LB.lotClamp(e, M, 80000, { posId: 'm' }).no, /남은 게 2,000원/);
  e.st.positions = [m]; assert.deepEqual(LB.lotClamp(e, M, 80000, { posId: 'm' }), { krw: 80000 }, '혼자면 예전 그대로');
});
test('검토⑥⑦: 다른 갈래가 가진 코인의 결과 모르는 매수도 셈 · 실전 밖에선 잔고 막기 없음', () => {
  const { e } = engine(); e.st.positions = [lot('m', 'meet', 30)]; e.st.orderIntents = [{ id: 'q', side: 'bid', market: M, via: 'hunt', posId: null }];
  assert.equal(e.openAll().length, 2); assert.equal(e.codeNo(M, Date.now(), 'hunt'), '이미 보유'); e.st.orderIntents[0].via = 'meet'; assert.equal(e.openAll().length, 1);
  e.st.lotBad = { [M]: { n: 2, on: 1 } }; assert.equal(LB.lbNo(e.st, M, 'dry'), ''); assert.notEqual(LB.lbNo(e.st, M, 'live'), '');
});
test('v228.226: 같은 몫의 지난 매도 기록은 섞임이 아님 · 다른 몫·매수와 겹칠 때만', () => {
  const { e } = ex(), st = e.st, I = o => e.broker._intent(st, { side: 'ask', market: M, qty: 1, ...o });
  const a = I({ posId: 'p' }), b = I({ posId: 'p' }); assert.ok(!a.mix && !b.mix);
  const c = I({ posId: 'q' }); assert.ok(a.mix && b.mix && c.mix); assert.equal(a.sess, 'mix');
});
