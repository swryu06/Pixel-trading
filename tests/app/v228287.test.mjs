// v228.287 회의 매수는 비트코인을 안 봄 · 스윙 실전(6,000원 · 손절 1.2% · 목표 6% · 72시간) · 스윙 트랙 3단 매도와 A/B/C 비교
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
process.env.GICHAN_AI_ENABLED = 'false'; /* 기본 시험은 AI 0번 */ delete process.env.GICHAN_RSS_URLS;
const S = await import('../../app/js/store.js'), L = await import('../../app/js/meetline.js'), O = await import('../../app/js/meetone.js'), G = await import('../../app/js/gichan.js'), A = await import('../../app/js/agents.js'), M = await import('../../app/js/meetcode.js'), N = await import('../../app/js/news.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 600));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), MIN = 60e3, clean = () => { mem.clear(); M._mcReset(); O.cbReset(); O.moReset(); G.gcReset(); };
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55, stopPct: 0.9, stopMap: { rows: [{ stop: 0.9, pNoise20: 20 }] } }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 }, h4: { c4: [100, 100, 100, 100, 100, 101, 101, 102, 102, 103], d1: Array.from({ length: 20 }, (_, i) => [1005, 960 + i * 2]) }, cf: { mtf: 3 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (over = {}, cx = {}, c0 = {}, keep = false) => {
  if (!keep) clean(); const P = (Array.isArray(over) ? over : [over]).map(pickR), calls = [], said = [];
  const llm = { ready: true, ask: async q => { calls.push(q.who); return { json: { verdict: 'BEARISH', why: 'x' } }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', ...cx, mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, btc50: true, btc15: 0, weights: {}, day: { trades: 0, realized: 0, startEquity: 1e6 }, today: '2026-12-31', needConf: 99, newsFetch: async () => { throw new Error('x'); }, ...c0 };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] }); return { r, calls, said, ctx, rows: O.moBook().rows, sw: O.moBook().sw };
};
function eng(cfg = {}, st = {}) {
  const buys = [], sells = [], says = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => says.push(t) : () => {}) }));
  Object.assign(e.cfg, { ...S.DEFAULT_SETTINGS, claudeKey: '', mode: 'live', style: 'scalp', scalpAuto: true, protect: false, capitalKRW: 7e5, maxPositionPct: 40, riskPerTradePct: 2, dailyLossPct: 15, maxOpen: 30, maxTradesPerDay: 300, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {}, ...st }); Object.assign(e.st.day, { realized: 0, trades: 0, startEquity: 7e5 }); e.equity = () => 7e5;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => 1e6, leftover: () => [], preBuy: e.broker?.preBuy, buy: async (s, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; }, sell: async (s, p, px, why) => { sells.push([why, p.qty]); return { qty: p.qty, avg: px, proceeds: p.qty * px, fee: 0 }; } };
  e.acc = []; e.ob = { asks: 1, bids: 1 }; e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: e.prices[x] || 1000 })), warnings: async () => [], candles: async () => [...(e.c1 || [])].reverse() /* 진짜 api.candles 처럼 오래된 봉 먼저 */, orderbook: async ms => [{ market: ms[0], orderbook_units: [{ ask_price: 1001, bid_price: 1000, ask_size: e.ob.asks, bid_size: e.ob.bids }] }], ticks: async () => [], accounts: async () => e.acc };
  O.moWrap(e); return { e, buys, sells, says };
}
const R = (o = {}) => ({ ml: 1, mo: 1, sg: 'SW_FLOW_IMB', ts: Date.now(), decision: 'BUY', market: 'KRW-AAA', name: '에이', pick: pickR(), plan: { sp: 0.9, tp: 1.8, size_pct: 100 }, zen: { thesis: 't', invalidation: 'i' }, ace: { decision: 'BUY', confidence: 0 }, via: 'meet', ...o });
const RK = await import('../../app/js/risk.js'), V = await import('../../app/js/swing.js'), H = 3600e3;
const SWR = (o = {}) => R({ sg: 'SW_REGIME_FLIP', style: 'SWING', plan: { sp: L.ML.sw.sp, tp: L.ML.sw.tp, size_pct: 100 }, ...o });

test('비트코인이 급락하든 50일 평균 아래든 모르든 회의 매수는 같음', async () => {
  for (const o of [{ btc15: 0, btc50: true }, { btc15: -5, btc50: false }, { btc15: null, btc50: null }]) { const a = await run({}, {}, o); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.said.slice(-3))); assert.ok(!a.said.some(x => /비트코인|BTC/.test(x[1]) && x[0] === 'NOVA'), JSON.stringify(a.said)); }
  const f = { ...pickR().f, macdTurn: 'golden' }, b = await run({ f, book: { imbalance: 0.1, spreadPct: 0.05 } }, {}, { btc15: -5, btc50: false, snap: { at: new Date().toISOString(), market: { btcChg24h: -9 }, picks: [pickR({ f, book: { imbalance: 0.1, spreadPct: 0.05 } })] } }); assert.equal(b.r.style, 'SWING', JSON.stringify(b.said.slice(-3)));
});
test('진짜 엔진: 비트코인 −3% 에도 회의는 주문까지 감 · 코드 매수(유진 등)는 예전처럼 막힘 · 다른 관문은 그대로', async () => {
  clean(); const x = eng(); x.e.btc15 = () => -3; assert.match(x.e.block(x.e.ph()), /BTC/); assert.match(x.e.blockOrd(x.e.ph(), 'KRW-AAA'), /BTC/);
  assert.equal(await x.e.propose(R()), 'buy', x.says.join('|')); assert.deepEqual(x.buys, [6000]); assert.equal(x.e.btc15(), -3, '원래대로 돌아옴'); assert.match(x.e.block(x.e.ph()), /BTC/); assert.match(x.e.blockOrd(x.e.ph(), 'KRW-AAA'), /BTC/, '산 뒤 코드 매수는 다시 막힘');
  clean(); const k = eng(); k.e.btc15 = () => -3; k.e.st.kill = true; assert.notEqual(await k.e.propose(R()), 'buy'); assert.deepEqual(k.buys, []);
  clean(); const q = eng({ maxOpen: 1 }, { positions: [{ id: 'z', market: 'KRW-Z', name: 'z', entry: 1, qty: 9000, cost: 9000, stop: 0.9, target: 2, openedAt: Date.now() }] }); q.e.btc15 = () => -3; assert.notEqual(await q.e.propose(R()), 'buy'); assert.deepEqual(q.buys, []);
});
test('진짜 엔진: 회의 열기 첫 점검도 비트코인을 안 봄 · 끄면 예전처럼 막힘', async () => {
  for (const [v, n] of [['on', false], ['off', true]]) { clean(); const x = eng({ meetOne: v }); x.e.btc15 = () => -3; let bl = []; const o = x.e.block; x.e.block = function (...a) { const r = o.apply(this, a); bl.push(r); return r; }; x.e.snapshot = async () => { throw new Error('여기까지'); }; await x.e.cycle().catch(() => {}); assert.ok(bl.length, v); assert.equal(/BTC/.test(String(bl[0])), n, `${v} ${bl[0]}`); }
});
test('스윙 실전: 6,000원 · 손절 1.2% · 목표 6% · 20분·60분·4시간에 안 팖 · 손절/목표/72시간은 바로 · 매도 회의 없음', async () => {
  const buy = async () => { clean(); const x = eng(); x.e.btc15 = () => -3; assert.equal(await x.e.propose(SWR()), 'buy', x.says.join('|')); assert.deepEqual(x.buys, [6000]); return [x, x.e.st.positions[0]]; };
  let [x, p] = await buy(); assert.equal(p.ai.sw, 1); assert.equal(p.big4.sw, 1); assert.equal(p.maxMin, 4320); assert.ok(Math.abs(p.stop / p.entry - 0.988) < 1e-6, String(p.stop)); assert.ok(Math.abs(p.target / p.entry - 1.06) < 1e-3); assert.equal(O.moPos(p, x.e.cfg), false);
  const t0 = +p.openedAt || Date.parse(p.openedAt), ck = (px, m) => RK.checkExit(p, px, { phase: 'trade' }, x.e.cfg, t0 + m * MIN); for (const m of [1, 21, 61, 241, 1441, 4319]) assert.ok(!ck(p.entry * 0.995, m), `${m}분 ${ck(p.entry * 0.995, m)}`); assert.ok(!ck(p.entry * 1.04, 300)); assert.ok(ck(p.entry, 4321)); const st = p.stop; x.e.prices['KRW-AAA'] = p.entry * 1.03; await x.e.fastCheck(p, p.entry * 1.03); assert.equal(x.sells.length, 0); assert.equal(p.stop, st, '본전으로 당기지 않음');
  await O.moWatch(x.e, p, p.entry * 0.995, Date.now() + 1e6); await x.e.fastCheck(p, p.entry * 1.061); assert.deepEqual(x.sells.map(s => s[0]), ['target']);
  [x, p] = await buy(); x.e.prices['KRW-AAA'] = p.stop * 0.999; await x.e.fastCheck(p, p.stop * 0.999); assert.deepEqual(x.sells.map(s => s[0]), ['stop']);
  assert.ok(!x.says.some(t => /🐘|4시간/.test(t)), x.says.join('|'));
  clean(); const y = eng({ meetKrw: 'risk' }); assert.equal(await y.e.propose(SWR({ plan: { sp: 3, tp: 6, size_pct: 100 } })), 'buy', y.says.join('|')); assert.ok(y.buys[0] <= 6000); assert.ok(y.e.st.positions[0].stop / y.e.st.positions[0].entry >= 0.988 - 1e-6, '손절 상한 1.2%');
});
test('비트코인 급락 알림: 스윙 손절선은 안 당기고 · 스캘핑 보유는 예전처럼 · 말은 사실대로', async () => {
  clean(); const x = eng(); await x.e.propose(SWR()); const p = x.e.st.positions[0]; x.e.btc15 = () => -3; x.says.length = 0; const c = { ...p, id: 'c', big4: undefined, market: 'KRW-C', name: '씨', stop: 990, entry: 1000 }; x.e.st.positions.push(c); x.e.polls = [{ at: Date.now(), px: { 'KRW-AAA': 1000, 'KRW-C': 1000 } }]; const s = p.stop; x.e.btcWatch(); assert.equal(p.stop, s); assert.ok(c.stop > 990, '스캘핑은 예전처럼'); assert.ok(x.says.some(t => /회의 매수는 그대로/.test(t)), x.says.join('|')); assert.equal(p.scalp, true); assert.ok(!x.says.some(t => /회복할 때까지 새로 사지/.test(t)), x.says.join('|'));
});

// ── 스윙 트랙 ──
const row = (o = {}) => ({ m: 'KRW-A', T: 0, ea: 0, e: 100, st: 97, ab: 1, ...o }), ev = (t, p, o = {}) => ({ t: t * H, lo: p, hi: p, c: p, ...o }), path = (ps, weak) => { let r = row(), z; for (const [t, p] of ps) { z = V.swStep(r, [ev(t, p)], weak); r = { ...r, bs: z.bs, bp: z.bp, cs: z.cs, ...(z.b ? { rb: z.b.at, wb: z.b.w } : {}), ...(z.c ? { rc: z.c.at, wc: z.c.w } : {}) }; } return r; };
test('3단 매도: +2% 본전 잠금 0.3% · +4% 부터 최고가 −2% · 비트코인 약하면 −1.5% · 손절선은 안 내려감', () => {
  let r = path([[1, 101.9]]); assert.equal(r.bs, 97); r = path([[1, 102], [2, 101]]); assert.ok(Math.abs(r.bs - 100.3) < 1e-9); assert.equal(r.rb, undefined); r = path([[1, 102], [2, 100.2]]); assert.equal(r.wb, 'lock');
  r = path([[1, 110], [2, 108]]); assert.ok(Math.abs(r.bs - 107.8) < 1e-9, '고정 익절 없음'); assert.equal(r.rb, undefined); r = path([[1, 110], [2, 107.7]]); assert.equal(r.wb, 'trail'); r = path([[1, 110], [2, 109], [3, 108.5]]); assert.ok(Math.abs(r.bs - 107.8) < 1e-9);
  r = path([[1, 98]]); assert.equal(r.rb, undefined); r = path([[1, 99]], true); assert.ok(Math.abs(r.bs - 98.5) < 1e-9); r = path([[1, 98.4]], true); assert.equal(r.wb, 'weak'); r = path([[1, 97]]); assert.equal(r.wb, 'stop'); const z = V.swStep(row(), [ev(1, 100, { lo: 96, hi: 110 })]); assert.equal(z.b.w, 'stop', '한 봉 안에서는 손절 먼저');
});
test('C: 24시간 뒤 +1% 안 되면 정리 · 되면 한 번만 보고 계속', () => { let r = path([[23, 100], [24, 100.9]]); assert.equal(r.wc, 'flat'); assert.equal(r.rb, undefined); r = path([[24, 101], [30, 99]]); assert.equal(r.rc, undefined); r = path([[24, 101], [30, 96.9]]); assert.equal(r.wc, 'stop'); });
test('비교 집계: 순평균 · 상위 2% 뺀 순평균 · 최대 연패 · 셋 다 있는 거래만', () => {
  const k = [[-3, 0.1, -0.2], [-3, -1, -0.2], [6, 4, -0.2], [-3, 2, 1]].map(([r, rb, rc], i) => ({ m: 'a', T: i, s: 'done', r, rb, rc })), a = V.swAbc([...k, { s: 'done', T: 9, r: 50 }, { s: 'open', T: 10 }]); assert.equal(a.n, 4);
  assert.deepEqual([a.A.net, a.A.cut, a.A.lose], [-0.75, -3, 2]); assert.deepEqual([a.B.net, a.B.cut, a.B.lose], [1.275, 0.367, 1]); assert.deepEqual([a.C.net, a.C.cut, a.C.lose], [0.1, -0.2, 3]); assert.deepEqual(V.swAbc([]).A, { n: 0, net: null, cut: null, win: null, lose: 0 }); assert.equal(V.swGate(k).net, 127.5, '관문은 3단 성적으로');
});
test('스윙 트랙 통째로: 오르다 내리면 B 는 추적으로 먼저 · A 는 72시간 · 꺼져 있던 동안도 봉으로 · 주문 0', async () => {
  const T0 = Date.UTC(2027, 0, 10), kst = t => new Date(t + 9 * H).toISOString().slice(0, 19); let px = 100, bars = [], orders = 0; const now0 = T0;
  const api = { ticker: async L => L.map(market => ({ market, trade_price: market === 'KRW-BTC' ? 1e8 : px })), candles: async () => bars, orderbook: async () => [{ orderbook_units: [{ ask_price: px, bid_price: px, ask_size: 1e9, bid_size: 1e9 }] }], markets: async () => { throw new Error('x'); } }; for (const k of ['buyMarketKRW', 'sellMarket']) api[k] = async () => { orders++; };
  const e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'live', feePct: 0.04, slippagePct: 0.05 }, st: {}, api, log() {} }, put0 = () => { mem.clear(); V._swReset(); S.save('swingLog', { since: 1, rows: [{ m: 'KRW-A', T: T0, s: 'open', e: 100, ea: T0, st: 97, ck: T0, ab: 1, bs: 97, bp: 100 }] }); }, at = async (t, p) => { px = p; await V.swTick(e, t); return V.swBook().rows[0]; };
  put0(); await at(now0 + 60e3, 105); let r = await at(now0 + 120e3, 102.8); assert.equal(r.s, 'open'); assert.equal(r.wb, 'trail'); assert.ok(Math.abs(r.rb - 2.62) < 0.01, String(r.rb)); r = await at(now0 + 72 * H + 1e3, 99); assert.deepEqual([r.s, r.w, r.wb], ['done', 'time', 'trail']); assert.ok(Math.abs(r.r + 1.18) < 0.01); assert.equal(r.wc, 'flat', JSON.stringify(r)); assert.equal(orders, 0);
  put0(); bars = [105, 106, 103].map((h, i) => ({ candle_date_time_kst: kst(T0 + (i + 1) * 60e3), high_price: h, low_price: h - 0.5, trade_price: h })); r = await at(T0 + 10 * 60e3, 106); assert.equal(r.wb, 'trail'); assert.ok(Math.abs(r.rb - (3.88 - 0.18)) < 0.01, '지금 값이 높아도 걸린 값으로 ' + r.rb); assert.equal(r.s, 'open'); bars = [];
  put0(); r = await at(T0 + 60e3, 96); assert.deepEqual([r.s, r.w, r.wb, r.wc], ['done', 'stop', 'stop', 'stop']); assert.equal(r.r, r.rb); assert.equal(r.r, r.rc);
  const h = V.swCard(e.cfg); assert.match(h, /A·B·C 비교/); assert.match(h, /B 3단/); assert.doesNotMatch(h, /undefined|NaN/);
});
