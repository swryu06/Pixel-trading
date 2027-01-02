// v228.288 스윙 실전 C안만 · 회의는 비트코인 50일 평균 위에서만 · 그림자 트랙 끔
import test, { after } from 'node:test';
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


const C = await import('../../app/js/swlive.js'), C4 = await import('../../app/js/crew4.js'), CS = await import('../../app/js/confscore.js'), LV = await import('../../app/js/levlab.js');
const mark = (ago = MIN) => S.save('swingLog', { since: 1, rows: [{ m: 'KRW-AAA', T: Date.now() - ago, s: 'wait' }] });
let last = null; const free = () => { if (last) last.st.positions = []; }; // 앞 시험에서 산 코인이 '이미 가진 코인'으로 안 남게
const meet = async (o = {}, c0 = {}, ago) => { clean(); free(); if (ago !== null) mark(ago); return run(o, {}, c0, true); };
const LR = r => ({ ...r, ts: Date.now() });
test('회의에서 승우가 고름: 20일 최고가 돌파면 스윙 · 아니면 스캘핑 · 10분 지난 신호는 스캘핑', async () => {
  let a = await meet(); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.said.slice(-4))); assert.deepEqual([a.r.style, a.r.c24, a.r.sg, a.r.plan.sp], ['SWING', 1, 'SW_HI20', 1.2]); assert.ok(a.said.some(x => x[0] === 'ACE' && /🌊 스윙/.test(x[1]))); for (const w of ['TARO', 'DIANA', 'VIBE', 'NOVA']) assert.ok(a.said.some(x => x[0] === w && /에이/.test(x[1])), w); assert.deepEqual(a.calls, []); assert.ok(!a.said.some(x => /100%/.test(x[1])), JSON.stringify(a.said.slice(-4)));
  a = await meet({}, {}, null); assert.deepEqual([a.r.decision, a.r.style, a.r.c24], ['BUY', 'SCALP', undefined]); a = await meet({}, {}, 11 * MIN); assert.equal(a.r.style, 'SCALP');
});
test('스윙도 투표·안전검사를 그대로 거침: 찬성 모자람 · 비트코인 50일 아래 · 매도벽이면 안 삼', async () => {
  let a = await meet({ h4: { c4: [110, 109, 108, 107, 106, 105, 104, 103, 102, 90], d1: Array.from({ length: 20 }, () => [1500, 990]) }, sf: { ...pickR().sf, ret60m: 5.9 }, book: { imbalance: -0.5, spreadPct: 0.05 } }); assert.equal(a.r.decision, 'HOLD', JSON.stringify(a.said.slice(-4))); assert.ok(a.r.code);
  a = await meet({}, { btc50: false }); assert.equal(a.r.decision, 'HOLD'); a = await meet({ obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, i === 1 ? 9e8 : 2e6]), b: pickR().obk.b, sp: 0.1 } }); assert.equal(a.r.decision, 'HOLD', JSON.stringify(a.said.slice(-4)));
});
const buy = async (c, s) => { const a = await meet(); const x = eng(c, s); last = x.e; x.e.timer = 1; const o = await x.e.propose(LR(a.r)); return { x, o, p: x.e.st.positions.find(p => p.market === 'KRW-AAA') }; };
test('진짜 엔진: 15,000원 · 손절 1.2% · 고정 목표 없음 · 72시간 · 멈춤·하루 손실 한도는 그대로', async () => {
  const { x, o, p } = await buy({ meetKrw: 'risk' }); assert.equal(o, 'buy', x.says.join('|')); assert.deepEqual(x.buys, [15000]); assert.deepEqual([p.big4.sw, p.big4.c24, p.maxMin, p.ai.sg], [1, 1, 4320, 'SW_HI20']); assert.ok(Math.abs(p.stop / p.entry - 0.988) < 1e-6); assert.ok(p.target / p.entry > 1.9); assert.equal(O.moPos(p, x.e.cfg), false, '매도 회의 없음'); assert.ok(!x.says.some(t => /100%/.test(t)), x.says.join('|'));
  const k = await buy({}, { kill: true }); assert.notEqual(k.o, 'buy'); assert.deepEqual(k.x.buys, []);
  const a = await meet(), t = eng(); t.e.st.day.realized = -7e5 * 0.16; assert.notEqual(await t.e.propose(LR(a.r)), 'buy'); assert.deepEqual(t.buys, []);
});
test('24시간 점검: +1% 못 넘으면 진짜로 정리 · 넘으면 72시간까지 · 한 번만 · 낡은 값이면 미룸', async () => {
  const go = async () => { const { x, p } = await buy(), t0 = +new Date(p.openedAt), at = (h, m, age = 0) => { const n = t0 + h * H; x.e.polls = [{ at: n - age, px: { 'KRW-AAA': p.entry * m } }]; return C.swcTick(x.e, n); }; return { x, p, t0, at }; }, ck = (z, px, h) => RK.checkExit(z.p, px, { phase: 'trade' }, z.x.e.cfg, z.t0 + h * H);
  let z = await go(); assert.equal(z.at(23.9, 1), 0); assert.equal(z.at(24.1, 1, 10 * MIN), 0); assert.equal(z.p.big4.c24, 1); assert.ok(!ck(z, z.p.entry, 24.1)); assert.equal(z.at(24.1, 1.005), 1); assert.equal(z.p.big4.c24, 3); assert.ok(ck(z, z.p.entry * 1.005, 24.1));
  z.x.e.prices['KRW-AAA'] = z.p.entry; z.p.openedAt = Date.now() - 24.2 * H; await z.x.e.tick().catch(() => {}); assert.equal(z.x.sells.length, 1, '진짜 엔진이 팖');
  z = await go(); assert.equal(z.at(24.1, 1.02), 1); assert.equal(z.p.big4.c24, 2); assert.equal(z.at(30, 0.995), 0, '한 번만'); assert.ok(!ck(z, z.p.entry * 1.08, 71), '고정 익절 없음'); assert.ok(ck(z, z.p.entry, 72.1));
});
test('신호 → 회의 열기: 3분마다 · 10분 지나면 끝 · 산 것은 샀음으로 · 남은 가상 보유는 끝 · 주문은 안 함', async () => {
  const T0 = Date.UTC(2027, 0, 10), set = rows => { mem.clear(); V._swReset(); S.save('swingLog', { since: 1, rows }); }, api = { candles: async () => [], warnings: async () => [], orderbook: async () => [{ market: 'KRW-A', orderbook_units: [{ ask_price: 100, bid_price: 99.9, ask_size: 1e9, bid_size: 1e9 }] }], ticker: async () => [], markets: async () => V.SW.coins.map(market => ({ market })) }, L = [];
  const e = { timer: 1, cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, st: { positions: [] }, api, log() {}, ph: () => ({ phase: 'trade' }), heldOf: () => null, earlyMeet: async o => { L.push(o.focus[0].market); } }, row = m => V.swBook().rows.find(r => r.m === m);
  set([{ m: 'KRW-A', T: T0, s: 'wait' }, { m: 'KRW-Z', T: T0 - 90 * H, s: 'open', e: 1, ea: T0 - 90 * H, st: 0.9 }]); await V.swTick(e, T0 + 20e3); assert.equal(row('KRW-Z').s, 'end'); assert.deepEqual([row('KRW-A').s, row('KRW-A').y], ['wait', 'meet']); await V.swTick(e, T0 + 60e3); assert.equal(L.length, 1); await V.swTick(e, T0 + 205e3); assert.equal(L.length, 2);
  e.st.positions = [{ market: 'KRW-A', entry: 100, openedAt: T0 + 206e3, big4: { c24: 1 } }]; await V.swTick(e, T0 + 210e3); assert.equal(row('KRW-A').s, 'live'); assert.equal(L.length, 2); e.st.positions = [];
  set([{ m: 'KRW-A', T: T0, s: 'wait' }]); e.busy = true; await V.swTick(e, T0 + 20e3); assert.equal(row('KRW-A').y, 'busy'); e.busy = false; await V.swTick(e, T0 + 11 * MIN); assert.equal(row('KRW-A').s, 'miss'); assert.equal(L.length, 2);
  const h = V.swCard(e.cfg); assert.match(h, /실전이에요/); assert.doesNotMatch(h, /undefined|NaN/);
});
test('50일 평균: 위·아래·모름 · 회의 자료에 없으면 직접 읽음 · 그림자 기록은 모두 꺼짐', async () => {
  const d = (l, n = 52) => ({ candles: async () => Array.from({ length: n }, (_, i) => ({ trade_price: i === n - 1 ? l : 100 })) }), r = async a => { C4.c4Reset(); return C4.btcUp50(a, Date.UTC(2027, 0, 10, 5)); }; assert.equal(await r({ candles: async () => { throw new Error('x'); } }), null); assert.equal(await r({}), null); const bars = l => ({ candles: async () => Array.from({ length: 52 }, (_, i) => ({ candle_date_time_utc: new Date(Date.UTC(2027, 0, 10) - (51 - i) * 864e5).toISOString().slice(0, 19), candle_date_time_kst: new Date(Date.UTC(2027, 0, 10) - (51 - i) * 864e5 + 9 * H).toISOString().slice(0, 19), trade_price: i === 51 ? l : 100 })) }); assert.equal(await r(bars(101)), true); assert.equal(await r(bars(99)), false);
  const c = S.DEFAULT_SETTINGS; assert.equal(c.swingC, 'on'); assert.deepEqual([O.virtOn(c), CS.csOn(c), LV.lvOn(c)], [false, false, false]); free(); const a = await run(); assert.equal(a.r.decision, 'BUY', JSON.stringify([a.r.notes, a.said.slice(-3)])); assert.equal(a.sw.length, 0); assert.deepEqual(a.calls, []);
  for (const [f, x] of [['app/index.html', /name="swingC"/], ['app/js/main.js', /c\.swingC = /], ['app/sw.js', /js\/swlive\.js/], ['app/js/simpass.js', /swcInstall/]]) assert.match(read(f), x); assert.doesNotMatch(read('app/js/srvhost.js'), /drain\('서버가 전부 팔고/); assert.equal(Engine.prototype.__swcIn, 1); assert.equal(V.SWH.live, C.swcMeet);
});

// ── 💪 독립 수급 ──
const X = await import('../../app/js/rsflow.js'), NOW = Date.UTC(2027, 0, 10, 5, 3);
const b10 = (f, now = NOW, n = 152) => Array.from({ length: n }, (_, i) => { const t = Math.floor(now / 600e3) * 600e3 - (n - 1 - i) * 600e3, ago = (now - t) / H, x = f(ago); return { candle_date_time_kst: new Date(t + 9 * H).toISOString().slice(0, 19), trade_price: x[0], high_price: x[1] ?? x[0], candle_acc_trade_price: x[2] ?? 100 }; });
const strong = ago => (ago < 1 ? [103, 103, 300] : [100, 100, 100]), flat = () => [100];
test('독립 수급 조건 4개: 하나라도 모자라면 신호 없음 · 자료 모자라면 모름', () => {
  const x = X.rsStat(b10(strong), NOW); assert.deepEqual([x.r4, x.hi], [3, 0]); assert.ok(x.vx >= 2.9 && x.vx <= 3.1, String(x.vx)); assert.equal(X.rsHit(x, 0), true); assert.equal(X.rsHit(x, 0.1), false, '비트코인이 오르면 아님'); assert.equal(X.rsHit(x, null), false);
  assert.equal(X.rsHit({ ...x, r4: 1.9 }, 0), false); assert.equal(X.rsHit({ ...x, r4: 0.5 }, -1.5), true, '비트코인 대비로 잼'); assert.equal(X.rsHit({ ...x, vx: 1.9 }, 0), false); assert.equal(X.rsHit({ ...x, hi: -1.1 }, 0), false); assert.equal(X.rsHit({ ...x, hi: 0.5 }, 0), true, '돌파');
  assert.equal(X.rsStat(b10(strong, NOW, 100), NOW), null); assert.equal(X.rsStat(b10(strong), NOW + 2 * H), null, '낡은 봉'); assert.equal(X.rsStat(null, NOW), null); assert.equal(X.rsStat([{ trade_price: NaN }], NOW), null);
});
test('받기: 비트코인이 오르면 코인은 안 받음 · 혼자 강한 코인만 · 끊겨도 안 터짐', async () => {
  const L = [], api = btc => ({ candles: async m => { L.push(m); if (m === 'KRW-E') throw new Error('x'); return b10(m === 'KRW-BTC' ? btc : m === 'KRW-S' ? strong : flat); } }), P = ['KRW-S', 'KRW-F', 'KRW-E'].map(market => ({ market }));
  let r = await X.rsScan(api(a => (a < 1 ? [101] : [100])), P, NOW); assert.deepEqual([r.b4, r.hit, L], [1, {}, ['KRW-BTC']]); r = await X.rsScan(api(a => (a < 1 ? [99] : [100])), P, NOW); assert.deepEqual(Object.keys(r.hit), ['KRW-S']); assert.equal(r.hit['KRW-S'].d4, 4); assert.deepEqual(await X.rsScan({}, P, NOW), { b4: null, hit: {} });
});
const HIT = { b4: -1, hit: { 'KRW-AAA': { r4: 3, vx: 2.5, hi: -0.2, d4: 4 } } };
test('회의: 비트코인 50일 아래에서도 독립 수급만 통과 · 4명 투표 그대로 · rs_breakout 으로 따로 적음', async () => {
  let a = await meet({}, { btc50: false, rs: HIT }, null); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.said.slice(-4))); assert.deepEqual([a.r.sg, a.r.tag, a.r.style, a.r.b50], ['RS_BREAKOUT', 'rs_breakout', 'SCALP', 0]); assert.deepEqual(a.calls, []); const k = X.rsBook(); assert.equal(k.length, 1); assert.deepEqual([k[0].tag, k[0].a, k[0].wk, k[0].d4], ['rs_breakout', 1, 1, 4]); assert.deepEqual(a.rows.at(-1).triggered_signals, ['RS_BREAKOUT'], '약세장엔 다른 신호 안 섞임');
  a = await meet([{}, { market: 'KRW-BBB', name: '비' }], { btc50: false, rs: HIT }, null); assert.equal(a.r.market, 'KRW-AAA'); assert.match(a.r.notes['KRW-BBB'], /비트코인/); a = await meet({}, { btc50: false, rs: { b4: -1, hit: {} } }, null); assert.equal(a.r.decision, 'HOLD');
  a = await meet({}, { btc50: null, rs: HIT }, null); assert.equal(a.r.decision, 'HOLD', '50일 평균을 모르면 쉼'); a = await meet({}, { btc50: true }, null); assert.equal(a.r.tag, undefined); assert.equal(a.r.b50, 1); assert.equal(X.rsBook().length, 0);
});
test('쓰레기 컷: 호가 차이 · 1시간 +6% · 5분 −3% 면 안 사고 까닭을 적음', async () => {
  for (const [o, w] of [[{ book: { imbalance: 0.4, spreadPct: 0.26 } }, 'SPREAD_WIDE'], [{ sf: { ...pickR().sf, ret60m: 6 } }, 'CHASE'], [{ sf: { ...pickR().sf, ret5m: -3 } }, 'CRASH']]) { const a = await meet(o, { btc50: false, rs: HIT }, null); assert.equal(a.r.decision, 'HOLD', w); assert.deepEqual([X.rsBook()[0].w, X.rsBook()[0].a], [w, undefined]); }
});
test('진짜 엔진: 15,000원 · 손절 1.2% 안 · 꼬리표가 보유까지 감', async () => {
  const a = await meet({}, { btc50: false, rs: HIT }, null), x = eng(); last = x.e; x.e.btc15 = () => -3; assert.equal(await x.e.propose(LR(a.r)), 'buy', x.says.join('|')); assert.deepEqual(x.buys, [15000]); const p = x.e.st.positions[0]; assert.deepEqual([p.ai.sg, p.ai.tag, p.ai.b50, p.big4], ['RS_BREAKOUT', 'rs_breakout', 0, undefined]); assert.ok(p.stop / p.entry >= 0.988 - 1e-6); assert.equal(O.moPos(p, x.e.cfg), true, '매도 회의 그대로');
});
test('비교: 1시간 뒤 비용 뺀 값 · 독립 수급과 기존 신호 따로 · 화면', () => {
  mem.clear(); X.rsAdd([{ m: 'KRW-A', px: 100, wk: 1 }], NOW); assert.equal(X.rsAdd([{ m: 'KRW-A', px: 100, wk: 1 }], NOW + MIN), 0, '30분 안 겹침'); assert.equal(X.rsTick({ 'KRW-A': 101 }, 0.18, NOW + 30 * MIN), 0); X.rsTick({ 'KRW-A': 101 }, 0.18, NOW + 61 * MIN); assert.equal(X.rsBook()[0].y, 0.82);
  const t = (pid, pct, ai, o = {}) => ({ pid, pct, mode: 'live', ai: { mo: 1, ...ai }, ...o }), T = [t('a', 1, { tag: 'rs_breakout', b50: 0 }), t('a', 0, { tag: 'rs_breakout', b50: 0 }), t('b', -0.3, { tag: 'rs_breakout', b50: 1 }), t('c', -1, { b50: 1 }), t('d', 9, {}, { mode: 'dry' }), { pid: 'e', pct: 5, mode: 'live', via: 'tk:x' }]; assert.deepEqual(X.rsCompare(T), { rs: { n: 2, win: 50, net: 0.1 }, rsWeak: { n: 1, win: 100, net: 0.5 }, old: { n: 1, win: 0, net: -1 } });
  const h = X.rsHtml(T, 'live'); assert.match(h, /독립 수급/); assert.match(h, /\+0\.1%/); assert.doesNotMatch(h, /undefined|NaN/); assert.match(O.moCard({ ...S.DEFAULT_SETTINGS }), /독립 수급과 기존 신호/); assert.match(read('app/sw.js'), /js\/rsflow\.js/);
});
test('순서: 승우 1차 → 스캘핑은 도윤 · 스윙은 리스크팀(서진·민호·태오) → 승우 최종 · 걸리면 최종 없음', async () => {
  const LOW = { obk: { a: pickR().obk.a, b: Array.from({ length: 10 }, (_, i) => [1000 - i, i < 3 ? 3900 : 3e7]), sp: 0.1 } };
  for (const [ago, mid, not] of [[null, ['BGRD', 'BGRD', 'AGGR', 'CONS', 'NEUT'], []], [MIN, ['NEUT', 'CONS', 'AGGR', 'AGGR', 'CONS', 'NEUT'], ['BGRD', 'BGRD']]]) {
    const a = await meet({}, {}, ago), L = a.said.filter(x => /에이/.test(x[1])), k = L.findIndex(x => x[0] === 'ACE' && /1차\)/.test(x[1])), e = L.findIndex(x => x[0] === 'ACE' && /최종\)/.test(x[1])); assert.equal(a.r.decision, 'BUY'); assert.ok(k > 0 && e > k); assert.deepEqual(L.slice(k + 1, e).map(x => x[0]), mid); for (const w of not) assert.ok(!L.some(x => x[0] === w), w); assert.ok(L.findIndex(x => x[0] === 'VIBE') < k);
    const b = await meet(LOW, {}, ago), t = b.said.filter(x => /에이/.test(x[1])).at(-1); assert.equal(b.r.decision, 'HOLD'); assert.equal(b.r.code, 'DEPTH_LOW', JSON.stringify(b.said.slice(-8))); assert.equal(t[0], mid[0] === 'BGRD' ? 'BGRD' : mid[0], JSON.stringify(t)); assert.ok(!b.said.some(x => /최종\)/.test(x[1])));
  }
  const src = read('app/js/meetone.js'); assert.match(src, /G = n4 \|\| safety_check/); const B = await import('../../app/js/blitzguard.js'), F = { risk: { news: null } }, h = o => B.hard4(F, { news: 0, hv: '', spread: 0.1, bids: 1e8, orderKRW: 6000, bear: {}, ...o })?.code ?? null; assert.deepEqual([h({}), h({ hv: 'x' }), h({ spread: 0.3 }), h({ bids: 100 }), h({ bear: { wall: { distPct: 0.2, x: 5 } } })], [null, 'BAD_NEWS', 'SPREAD_WIDE', 'DEPTH_LOW', 'WALL_NEAR']);
  const W = await import('../../app/js/crewnow.js'); assert.deepEqual([...W.goneOf(S.DEFAULT_SETTINGS)], ['LEVI', 'INSP']);
});
test('v228.290 직원 카드 실전: 재윤이 약하다면 안 삼 · 끄면 예전 투표로 삼 · 기록에 둘 다 · 여섯 명 말', async () => {
  const S4 = await import('../../app/js/shadow4.js'), j = () => S4.s4Book().rows.findLast(r => r.k === 'j');
  let a = await meet({}, {}, null); assert.equal(a.r.decision, 'BUY'); let r = j(); assert.deepEqual([r.b0, r.b1, r.b], [1, 1, 1]); for (const k of ['tv', 'dv', 'nv', 'bv', 'ev']) assert.ok(r[k], k); assert.equal(r.ev.fee_drag_ok, true); assert.ok(a.said.some(x => x[0] === 'BULL' && /더 오름|약함/.test(x[1]))); assert.deepEqual(a.calls, []);
  const weak = { ticker: { ...pickR().ticker, value24hKRW: 1e9 } }; a = await meet(weak, {}, null); assert.equal(a.r.decision, 'HOLD'); assert.equal(a.rows.at(-1).blocked_by_gate, 'TEAM_SUM'); r = j(); assert.deepEqual([r.b0, r.b1, r.b, r.v[1], r.dv.liq_ok], [1, 0, undefined, -1, false]);
  clean(); free(); a = await run(weak, { cardVote: 'off' }, {}, true); assert.equal(a.r.decision, 'BUY', '끄면 예전 투표'); assert.equal(j().b0, undefined);
});
test('v228.291 계획표·검사표가 기록에 남음 · 스윙엔 없음 · 걸리면 까닭 · 매수 판정은 그대로', async () => {
  const S4 = await import('../../app/js/shadow4.js'), j = () => S4.s4Book().rows.findLast(r => r.k === 'j'); let a = await meet({}, {}, null); assert.equal(a.r.decision, 'BUY'); let r = j(); assert.equal(r.zp.ready, true); assert.ok(r.zp.stop_ref < r.zp.entry_ref); assert.deepEqual([r.gp.pass, r.gp.max_stop_pct, r.gp.block_reason], [true, 1.2, 'NONE']); assert.ok(r.gp.stop_pct <= 1.2); assert.equal(r.op.vote, 'APPROVE'); assert.ok(a.said.some(x => x[0] === 'BGRD' && /계획/.test(x[1])));
  a = await meet({}, {}, MIN); assert.equal(a.r.style, 'SWING'); assert.equal(j().zp, undefined); a = await meet({ obk: { a: pickR().obk.a, b: Array.from({ length: 10 }, (_, i) => [1000 - i, i < 3 ? 3900 : 3e7]), sp: 0.1 } }, {}, null); assert.equal(a.r.decision, 'HOLD'); assert.deepEqual([j().gp.pass, j().gp.block_reason], [false, 'DEPTH_LOW']);
});
test('v228.291 태오 의견은 거절이어도 매수를 안 막고 · 막힌 매수도 못 풂', async () => {
  const n = Date.now(), sg = (await meet({}, {}, null)).r.sg, JL = pct => Array.from({ length: 12 }, (_, i) => ({ pid: 'z' + i, market: 'KRW-Z' + i, at: new Date(n - 3 * H - i * MIN).toISOString(), opened: new Date(n - 5 * H).toISOString(), pct, mode: 'dry', ai: { mo: 1, sg } })), BP = await import('../../app/js/blitzplan.js'); assert.equal(BP.oppStat(JL(-1), sg, 'dry').n, 12);
  const go = async (pct, cx = {}, o = {}) => { clean(); free(); S.save('journal', JL(pct)); return run(o, cx, {}, true); }, last = a => a.said.filter(x => x[0] === 'AGGR' && /에이/.test(x[1])).map(x => x[1]).join('|');
  let a = await go(-1); const S4 = await import('../../app/js/shadow4.js'), op = S4.s4Book().rows.findLast(r => r.k === 'j').op; assert.ok(['HOLD', 'REJECT'].includes(op.vote)); assert.equal(a.r.decision, 'BUY', '손해 난 유형이어도 그대로 삼');
  { const E0 = { st: { day: { startEquity: 1e6, realized: -99e3 }, positions: [] }, cfg: { dailyLossPct: 10 }, dayUnreal: () => 0 }; assert.equal(BP.dayLeft(E0) < 0.02, true); }
  a = await go(2); assert.equal(a.r.decision, 'BUY', last(a));
  a = await go(2, {}, { obk: { a: pickR().obk.a, b: Array.from({ length: 10 }, (_, i) => [1000 - i, i < 3 ? 3900 : 3e7]), sp: 0.1 } }); assert.equal(a.r.decision, 'HOLD'); assert.match(last(a), /막았지만/);
  assert.doesNotMatch(read('app/js/meetone.js'), /OPP_REJECT|(op|bk)\.vote|rk0?\.(gate_pass|adj_conf)/);
});
test('v228.291 리스크 세 명: 의견이 어떻든 표·합계·금액·매수가 같음 · 스윙에서 막혀도 기록됨', async () => {
  const S4 = await import('../../app/js/shadow4.js'), j = () => S4.s4Book().rows.findLast(r => r.k === 'j'); let a = await meet({}, {}, null), r = j(); assert.ok(r.bk.vote && r.op.vote); assert.equal(typeof r.rk.gate_pass, 'boolean'); assert.equal(a.r.plan.size_pct, 100); assert.equal(a.r.guard.size_multiplier, 1);
  a = await meet({ obk: { a: pickR().obk.a, b: Array.from({ length: 10 }, (_, i) => [1000 - i, i < 3 ? 3900 : 3e7]), sp: 0.1 } }, {}, MIN); assert.equal(a.r.decision, 'HOLD'); r = j(); assert.equal(r.bk.vote, 'REJECT'); assert.ok(r.rk);
  const m = read('app/js/meetone.js'), L = m.split('\n').filter(x => /const opp = g =>/.test(x)); assert.equal(L.length, 1); assert.doesNotMatch(L[0], /return/); assert.doesNotMatch(m, /(=|\(|return) *opp\(/);
});
after(() => setTimeout(() => process.exit(), 500)); // 진짜 엔진 tick 이 켠 시세 받기 타이머가 시험을 붙잡지 않게
