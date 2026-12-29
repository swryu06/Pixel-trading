// 🧮 숫자표 공용 모듈 · 숫자 재검사: 숫자 출처 · 빈 값 · 검산(and 포함) · 점수판 rk 더 남기기(옛 키 그대로) · 다시 보기(묶기·자르기·구간) · 규칙 맞추기(같은 결과·기준) · 저장 · 카드
import test from 'node:test';
// 🌏 v175: 바이낸스·빗썸 가격 3번 (0 · 15 · 60분 전) → 김프 숫자
function kpReal() {
  const T = 1.8e12, mk = (k, b) => { const px = { 'KRW-USDT': 1400 }, bn = {}; for (let i = 0; i < 10; i++) { px[`KRW-C${i}`] = 1400 * (1 + i / 1000); bn[`C${i}`] = 1; } px['KRW-ONE'] = 1400 * k; bn.ONE = b; return { px, bn }; };
  const hs = [[60, 1.0, 1], [15, 1.004, 1], [0, 1.02, 1.01]].map(([m, k, b]) => { const x = mk(k, b); return premSnap(x.px, x.bn, T - m * 60e3); });
  return premFeat('KRW-ONE', T, hs);
}
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const J = await import('../../app/js/journal.js');
const { scalpFeatures, bookImbalance, features, volFeatures } = await import('../../app/js/ta.js');
const { parseD5 } = await import('../../app/js/bithumb.js'); // 📊 헌재 5분 선물
const { parseMarkets, deriveRow } = await import('../../app/js/mcap.js'); // 📊 시총·유통량
const { simScalpRef, breakoutNow } = await import('../../app/js/sim.js');
const { tapeOf } = await import('../../app/js/tape.js');
const { riskInp, riskRows } = await import('../../app/js/codecrew.js');
const { chaseRk, chaseRow } = await import('../../app/js/entry.js');
const { fxOf } = await import('../../app/js/scorelearn.js');
const { premSnap, premFeat } = await import('../../app/js/kimp.js'); // 🌏 v175
const { methods: watchMethods } = await import('../../app/js/engine-watch.js');
const { ubOf } = await import('../../app/js/upticks.js'); // 🧾 업비트 체결 쏠림 (진짜 계산 함수)
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

// ── 진짜 계산 함수로 만든 후보 (숫자 출처가 코드에 실제로 있는지) ─────────────
const wave = (i, base, amp, drift) => base * (1 + amp * Math.sin(i / 4) + drift * i);
function realPick() {
  const c1 = Array.from({ length: 120 }, (_, i) => { const c = wave(i, 100, 0.004, 0.0001), o = wave(i - 0.5, 100, 0.004, 0.0001); return { open: o, high: Math.max(o, c) * 1.001, low: Math.min(o, c) * 0.999, close: c, volume: 10 + (i % 7), value: c * (10 + (i % 7)) * (i > 114 ? 4 : 1) }; });
  const c5 = Array.from({ length: 300 }, (_, i) => { const c = wave(i, 100, 0.01, 0.00002), o = wave(i - 0.5, 100, 0.01, 0.00002); return { t: i, open: o, high: Math.max(o, c) * 1.002, low: Math.min(o, c) * 0.998, close: c, volume: 100 + (i % 5), value: c * (100 + (i % 5)) }; });
  const sf = scalpFeatures(c1, c5), px = sf.price, now = 1e12;
  const ticks = Array.from({ length: 120 }, (_, i) => ({ timestamp: now - (600 - i * 5) * 1000, trade_price: px, trade_volume: 1 + (i % 3), ask_bid: i % 3 ? 'BID' : 'ASK' }));
  const ob = { orderbook_units: Array.from({ length: 15 }, (_, i) => ({ ask_price: px * (1 + 0.0005 * (i + 1)), bid_price: px * (1 - 0.0005 * (i + 1)), ask_size: i === 2 ? 400 : 10, bid_size: 12 })) };
  // 박스 돌파 (거래대금 3배) · 비슷한 장면(보정) · 바이낸스 선물 · 업비트/바이낸스 비교(엔진 함수 그대로)
  const bo = [...Array.from({ length: 30 }, () => ({ open: 100, high: 100.05, low: 99.95, close: 100, value: 100 })), { open: 100, high: 100.9, low: 100, close: 100.8, value: 300 }, { open: 100.8, high: 101, low: 100.8, close: 101, value: 50 }];
  const knn = J.anCalibrate({ n: 40, pWin: 55, ev: 0.12, baseEv: -0.05, edge: 0.17, coins: 4, pool: 900 });
  const lead = { info: () => ({ up1m: 0.6, bt1m: 0.1, gapPct: -0.3, usualGapPct: 0.2, n: 9 }), sane: () => true };
  const eng = { up: lead, bn: lead, upNotices: [], focus: [], meetKind: '' };
  return {
    market: 'KRW-A', name: 'A', ticker: { price: px }, sf, f: features(c5.slice(-200), c5.slice(-120)),
    sim: { ...simScalpRef(c5, 0.25, px), breakout: breakoutNow(bo, 101.2), knn, mc: { ev: 0.07 } },
    tape: tapeOf(ticks, ob, now), book: bookImbalance(ob), kimchi: 1.4,
    deriv: { fundingPct: 0.012, oiChg4hPct: 6.5 }, upbit: watchMethods.upbitInfo.call(eng, 'KRW-A'), binance: watchMethods.binanceInfo.call(eng, 'KRW-A'),
    // 📊 새 숫자: 받은 5분봉 · 바이낸스 선물 5분 응답 · CoinGecko 한 줄 (진짜 파서)
    vf: volFeatures(c5),
    d5: parseD5(Array.from({ length: 7 }, (_, i) => ({ symbol: 'AUSDT', sumOpenInterest: String(1000 + i * 5), sumOpenInterestValue: String(1e6 + i), timestamp: now - (6 - i) * 300e3 })), [{ buySellRatio: '1.08', timestamp: now }], [{ longShortRatio: '1.9', timestamp: now }], now),
    mc: deriveRow(parseMarkets([{ id: 'a-coin', symbol: 'a', name: 'A', market_cap: 1.2e12, fully_diluted_valuation: 2.4e12, circulating_supply: 5e8, total_supply: 8e8, max_supply: 1e9 }])[0]),
    ubt: ubOf(ticks, now), // 같은 체결 모양 (업비트 /v1/trades/ticks 와 빗썸 체결이 같은 칸)
    kp: kpReal(), // 🌏 v175 김프 (kimp.js 진짜 계산)
  };
}
const CTX = { btc15: -0.12, btcK: 0.9, reMin: 42, parts: { TARO: 1, TC: 0.5, DIANA: -0.5, NOVA: 0, LEVI: -1, VIBE: 0.5, TAPE: 1.5, Q: 1.2 } };

test('🧮 숫자 목록: 키·뜻·단위·소수 자리 · rk 칸 겹침 없음 · 직원 점수(점수판 칸) 있음 · 합계·문턱은 없음', () => {
  const keys = N.CATALOG.map(d => d.key), rks = N.CATALOG.map(d => d.rk).filter(Boolean);
  assert.equal(new Set(keys).size, keys.length); assert.equal(new Set(rks).size, rks.length);
  for (const d of N.CATALOG) {
    assert.ok(d.ko && typeof d.unit === 'string' && Number.isInteger(d.dec) && typeof d.get === 'function', d.key);
    assert.ok(N.GRP_KO[d.grp], d.key); assert.ok(Object.isFrozen(d));
    assert.ok(d.rk || d.row, `${d.key}: 기록에서 읽을 곳`);
  }
  for (const k of ['r5', 'r15', 'r30', 'r60', 'atrMove', 'pos', 'rsi', 'vwap', 'box', 'upBars', 'valX', 'volX', 'buy', 'buy1', 'pace', 'depth', 'spread', 'wall', 'btc15', 'ema', 'trend', 'rr', 'tpRoom', 'edge', 'knnEv', 'knnWin', 'mcEv', 'upLeft', 'bnLeft', 'kgap', 'fund', 'oi', 'noise20', 'stopAtr', 'reMin']) assert.ok(N.CAT[k], k);
  for (const a of ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE']) { assert.ok(N.CAT[`sc_${a}`], a); assert.match(N.CAT[`sc_${a}`].ko, /점수$/); }
  assert.equal(N.CAT.sc_NOVA.ko, '기찬 점수');
  assert.ok(!['total', 'need', 'bar', 'margin'].some(k => keys.includes(k)), '점수판 합계·문턱은 안 넣음');
  // 예전 rk 칸(riskInp · chaseRk)은 같은 숫자일 때만 같은 이름 (다른 뜻으로 덮지 않음)
  const old = { r5: 'r5', r15: 'r15', r60: 'r60', pos: 'pos', rsi: 'rsi', valX: 'valX', buy: 'buy', spread: 'spread', btc15: 'btc', ema: 'ema', vwap: 'vw', r30: 'r30' };
  for (const d of N.CATALOG) if (['sc', 'imb', 'tr', 'r1h', 'rsi14'].includes(d.rk)) assert.fail(`${d.key} 가 예전 칸 ${d.rk} 를 씀`);
  for (const [k, rk] of Object.entries(old)) assert.equal(N.CAT[k].rk, rk, k);
});

test('🧮 숫자 출처: 진짜 계산 함수(시세·체결·호가·시완·비슷한 장면·업비트/바이낸스 비교)로 만든 후보에서 다 읽힘', () => {
  const p = realPick(), t = N.numTable(p, CTX);
  const none = Object.entries(t).filter(([, v]) => v == null).map(([k]) => k);
  assert.deepEqual(none, [], `없는 숫자: ${none}`);
  const sf = p.sf;
  assert.equal(t.r15, +sf.ret15m.toFixed(2)); assert.equal(t.pos, sf.posIn60mRangePct); assert.equal(t.rsi, +sf.m5.rsi14.toFixed(1));
  assert.equal(t.vwap, +sf.vsVwap60mPct.toFixed(2)); assert.equal(t.valX, +sf.value5mVsAvg.toFixed(2)); assert.equal(t.upBars, sf.upBars10m);
  assert.equal(t.ema, sf.m5.aboveEma20 ? 1 : 0); assert.equal(t.trend, p.f.trend1h === 'up' ? 1 : -1);
  assert.equal(t.atrMove, +Math.max(-4, Math.min(4, sf.ret15m / sf.m5.atrPct)).toFixed(2));
  assert.equal(t.box, +((sf.price / p.sim.boxHi - 1) * 100).toFixed(2)); assert.equal(t.tpRoom, +((sf.hi60m / sf.price - 1) * 100).toFixed(2));
  assert.equal(t.volX, p.sim.breakout.volX); assert.equal(t.buy, p.tape.buyPct); assert.equal(t.buy1, p.tape.buyPct1); assert.equal(t.pace, p.tape.paceX);
  assert.equal(t.depth, p.tape.depthRatio); assert.equal(t.wall, p.tape.askWall.distPct); assert.equal(t.spread, p.book.spreadPct);
  assert.equal(t.rr, +((p.sim.targetPct - p.sim.rtPct) / (p.sim.stopPct + p.sim.rtPct)).toFixed(2));
  assert.equal(t.stopAtr, +(p.sim.stopPct / sf.m5.atrPct).toFixed(2));
  const near = p.sim.stopMap.rows.reduce((a, r) => (Math.abs(r.stop - p.sim.stopPct) < Math.abs(a.stop - p.sim.stopPct) ? r : a));
  assert.equal(t.noise20, near.pNoise20);
  assert.equal(t.knnEv, +p.sim.knn.evCal.toFixed(2)); assert.equal(t.knnWin, p.sim.knn.pWinCal); assert.equal(t.edge, +(p.sim.knn.evCal - p.sim.knn.baseEv).toFixed(2));
  assert.equal(t.upLeft, 0.5); assert.equal(t.bnLeft, 0.5); assert.equal(t.kgap, 0.5); assert.equal(t.fund, 0.012); assert.equal(t.oi, 6.5); assert.equal(t.mcEv, 0.07);
  assert.equal(t.ubBuy, p.ubt.buy); assert.equal(t.ubPace, p.ubt.pace); assert.ok(t.ubBuy > 0 && t.ubBuy < 100);
  assert.equal(t.btc15, -0.12); assert.equal(t.reMin, 42); assert.equal(t.sc_TAPE, 1.5); assert.equal(t.sc_Q, 1.2); assert.equal(t.sc_LEVI, -1);
});

test('🧮 numTable: 자료가 없으면 null · 망가진 자료도 멈추지 않음 · 소수 자리 반올림', () => {
  for (const x of [{}, null, undefined, { sf: null, sim: null, tape: null }]) {
    const t = N.numTable(x);
    assert.deepEqual(Object.keys(t), N.CATALOG.map(d => d.key));
    assert.ok(Object.values(t).every(v => v === null));
  }
  const bad = { get sf() { throw new Error('boom'); }, tape: { buyPct: 61.4 }, f: { trend1h: 'down' } };
  const t = N.numTable(bad);
  assert.equal(t.r15, null); assert.equal(t.buy, 61); assert.equal(t.trend, -1);
  const p = { sf: { ret15m: 0.123456, m5: { aboveEma20: false, rsi14: 70.06 } }, sim: { knn: { n: 0, ev: 1 } }, tape: { askWall: null } };
  const u = N.numTable(p, { btcK: 1 });
  assert.equal(u.r15, 0.12); assert.equal(u.ema, 0); assert.equal(u.rsi, 70.1);
  assert.equal(u.edge, null, '비슷한 장면 없음'); assert.equal(u.wall, null, '매도벽 없음'); assert.equal(u.kgap, null, '코인 김프 없음'); assert.equal(u.volX, null, '박스 돌파 없음'); assert.equal(u.reMin, null);
  assert.equal(u.atrMove, null, 'ATR 없으면 못 셈');
});

test('🧮 numText: "키 (한글, 단위): 값" 한 줄씩 · 없는 것은 마지막 한 줄', () => {
  const t = N.numTable(realPick(), CTX);
  const s = N.numText(t, { keys: ['r15', 'rsi', 'sc_NOVA'] });
  assert.equal(s, `r15 (15분 등락, %): ${t.r15}\nrsi (5분봉 RSI): ${t.rsi}\nsc_NOVA (기찬 점수, 점): 0`);
  const s2 = N.numText({ r15: 1.2, box: null, volX: null, nope: 3 });
  assert.equal(s2, 'r15 (15분 등락, %): 1.2\n자료 없음: box, volX');
  assert.match(N.numText({ box: null }, { nulls: true }), /^box \(1시간 박스 위쪽보다 위, %\): 없음$/);
});

test('🧮 verifyClaim: 값은 표에서(주장 숫자 안 믿음) · ok/wrong/nodata/offlist · and 1개까지 · 우선순위', () => {
  const t = { r15: 1.2, buy: 52, box: null, rsi: 70 };
  assert.deepEqual(N.verifyClaim({ metric: 'r15', op: '>=', thr: 1, value: 99 }, t), { ok: 'ok', v: 1.2, v2: null });
  assert.deepEqual(N.verifyClaim({ metric: 'r15', op: '<=', thr: 1 }, t), { ok: 'wrong', v: 1.2, v2: null });
  assert.deepEqual(N.verifyClaim({ metric: 'r15', op: '>=', thr: 1.2 }, t).ok, 'ok', '같으면 이상/이하 모두 참');
  assert.deepEqual(N.verifyClaim({ metric: 'box', op: '>=', thr: 0 }, t), { ok: 'nodata', v: null, v2: null });
  assert.equal(N.verifyClaim({ metric: 'pos', op: '>=', thr: 80 }, t).ok, 'offlist', '표에 없는 키');
  assert.equal(N.verifyClaim({ metric: 'made_up', op: '>=', thr: 1 }, { made_up: 3 }).ok, 'offlist', '목록에 없는 숫자');
  assert.equal(N.verifyClaim({ metric: 'r15', op: '>', thr: 1 }, t).ok, 'offlist');
  assert.equal(N.verifyClaim({ metric: 'r15', op: '>=', thr: 'x' }, t).ok, 'offlist');
  assert.equal(N.verifyClaim(null, t).ok, 'offlist');
  assert.equal(N.verifyClaim({ metric: 'r15', op: '>=', thr: '1' }, t).ok, 'ok', '글자 숫자도 숫자로');
  const and = (b, o = {}) => N.verifyClaim({ metric: 'r15', op: '>=', thr: 1, and: { metric: 'buy', op: '<=', thr: b }, ...o }, t);
  assert.deepEqual(and(55), { ok: 'ok', v: 1.2, v2: 52 });
  assert.deepEqual(and(50), { ok: 'wrong', v: 1.2, v2: 52 });
  assert.equal(N.verifyClaim({ metric: 'r15', op: '<=', thr: 0, and: { metric: 'box', op: '>=', thr: 0 } }, t).ok, 'nodata', '없음이 틀림보다 먼저');
  assert.equal(N.verifyClaim({ metric: 'r15', op: '>=', thr: 0, and: { metric: 'pos', op: '>=', thr: 0 } }, t).ok, 'offlist');
  assert.equal(N.verifyClaim({ metric: 'r15', op: '>=', thr: 0, and: { metric: 'buy', op: '<=', thr: 99, and: { metric: 'rsi', op: '>=', thr: 0 } } }, t).ok, 'offlist', 'and 는 1개까지');
  const cal = { rules: [{ id: 'a', metric: 'r15', op: '>=', thr: 1, side: 'con' }, { id: 'b', metric: 'buy', op: '>=', thr: 60, side: 'pro' }, { id: 'c', metric: 'rsi', op: '<=', thr: 70, side: 'pro' }] };
  const h = N.applyRules(cal, t);
  assert.deepEqual(h.con.map(r => r.id), ['a']); assert.deepEqual(h.pro.map(r => r.id), ['c']); assert.equal(h.rows.find(r => r.id === 'b').ok, 'wrong');
});

test('🧮 점수판 rk 더 남기기: 없는 칸만 · 예전 키·값 그대로 (참/거짓 그대로) · 숫자만 · 예전 읽는 곳 결과 같음', async () => {
  const p = realPick(), base = { ...riskInp(p, true, { btc15: -0.12 }), ...chaseRk(p.sf) };
  const extra = N.numRk(p, CTX, base);
  for (const k of Object.keys(extra)) assert.ok(!(k in base), `${k} 덮음`);
  assert.ok(Object.values(extra).every(v => typeof v === 'number' && Number.isFinite(v)));
  assert.ok(['am', 'bo', 'ub', 'b1', 'pc', 'dp', 'wl', 'hr', 'nz', 'sa', 'ke', 'kw', 'rm', 'td'].every(k => k in extra), JSON.stringify(extra));
  const rk = { ...base, ...extra };
  assert.equal(typeof rk.ema, 'boolean', 'ema 는 예전처럼 참/거짓 (🎯 과외가 씀)');
  assert.deepEqual(fxOf(rk), fxOf(base)); assert.equal(chaseRow(rk), chaseRow(base)); assert.deepEqual(riskRows(rk), riskRows(base));
  assert.ok(JSON.stringify(extra).length < 380, `한 줄 크기 ${JSON.stringify(extra).length}`); // 잰 값 363자 (v166 260 한도 · 📊 새 숫자 11칸 + 🧾 체결 쏠림 2칸 = 점수판 줄당 +127자 · 🌏 v175 김프 4칸 +42자)
  // 기록 줄 → 같은 표 (rk · parts · knn · sp/tp/rt)
  const row = { src: 'TEAM', rk, parts: CTX.parts, knn: 0.17, sp: p.sim.stopPct, tp: p.sim.targetPct, rt: p.sim.rtPct };
  const live = N.numTable(p, CTX), back = N.rowNums(row);
  for (const k of ['r15', 'pos', 'valX', 'buy', 'buy1', 'box', 'atrMove', 'tpRoom', 'noise20', 'stopAtr', 'knnEv', 'knnWin', 'rr', 'ema', 'trend', 'reMin', 'sc_TAPE', 'sc_LEVI']) assert.equal(back[k], live[k], k);
  assert.equal(back.edge, 0.17); assert.equal(N.rowNums({}).r15, null);
  // 엔진: 기록할 때 rkPlus (실패하면 예전 rk 그대로)
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  const snap = { picks: [p], market: { btcKimchi: 0.9 } };
  const out = e.rkPlus({ market: 'KRW-A' }, base, snap);
  for (const [k, v] of Object.entries(base)) assert.deepEqual(out[k], v, k);
  assert.equal(out.kg, 0.5, 'BTC 김프는 시세 자료(snap.market)'); assert.equal(out.rm, undefined, '판 적 없으면 없음');
  assert.equal(e.rkPlus({ market: 'KRW-Z' }, base, snap), base, '후보 없으면 그대로');
  e.reOf = () => { throw new Error('boom'); };
  assert.equal(e.rkPlus({ market: 'KRW-A' }, base, snap), base, '실패해도 예전 rk');
  assert.match(read('js/engine.js'), /rk: this\.rkPlus\(b, \{ \.\.\.b\.rk, \.\.\.chaseRk\(/);
});

// ── 다시 보기 ────────────────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-01T00:00:00Z');
let seq = 0;
const row = (o = {}) => { const i = seq++; return { src: 'TEAM', at: new Date(o.t ?? T0 + i * 61 * 60e3).toISOString(), market: o.m ?? `KRW-${i}`, total: o.total ?? 1.2, need: o.need ?? 1, parts: o.parts ?? { TARO: 0, NOVA: 0 }, rk: o.rk ?? {}, sp: 0.8, tp: 1.4, rt: 0.25, xr: o.xr ?? 0, ...(o.extra || {}) }; };
// 결정적 잡음: ±a 번갈아
const alt = (i, a = 0.8) => (i % 2 ? a : -a);

test('🧮 replayStats: TEAM·채점된 줄만 · 같은 코인 60분 안 재회의는 첫 번만(첫 회의 기준) · 문턱 위 묶음은 문턱 위끼리', () => {
  const t0 = T0, m = min => new Date(t0 + min * 60e3).toISOString();
  const list = [
    { src: 'TEAM', at: m(0), market: 'KRW-A', total: 0.5, need: 1, xr: 0.1 },
    { src: 'TEAM', at: m(20), market: 'KRW-A', total: 1.5, need: 1, xr: 0.2 }, // 문턱 위 첫 번 (전체 묶음에선 빠짐)
    { src: 'TEAM', at: m(59), market: 'KRW-A', total: 1.5, need: 1, xr: 0.3 },
    { src: 'TEAM', at: m(61), market: 'KRW-A', total: 1.5, need: 1, xr: 0.4 },
    { src: 'TEAM', at: m(125), market: 'KRW-A', total: 0.2, need: 1, xr: 0.5 },
    { src: 'TEAM', at: m(30), market: 'KRW-B', total: 1.1, need: 1, xr: -0.1 },
    { src: 'TEAM', at: m(31), market: 'KRW-C', total: 1.1, need: 1, xr: null }, // 채점 전
    { src: 'TEAM', at: m(32), market: 'KRW-D', total: 1.1, need: 1, xr: 0.9, expired: true },
    { src: 'ZEN', at: m(33), market: 'KRW-E', total: 1.1, need: 1, xr: 0.9 },
    { src: 'TEAM', at: m(34), market: 'KRW-F', xr: 0.9 }, // 점수 없음
  ];
  const st = N.replayStats(list);
  assert.deepEqual(st.n, { rows: 6, all: 4, above: 2, below: 2 }); // 🔍 구조 매수: 문턱 아래끼리 (A 0분 · A 125분)
  assert.equal(st.pools.below.n, 2); assert.equal(st.pools.below.raw, +((0.1 + 0.5) / 2).toFixed(3));
  assert.equal(N.replayStats(list, { below: false }).pools.below, undefined, 'below: false 면 문턱 아래 묶음 안 셈');
  assert.equal(st.nAbove, 2);
  assert.equal(st.pools.all.n, 4); assert.equal(st.pools.all.raw, +((0.1 + 0.4 + 0.5 - 0.1) / 4).toFixed(3), '전체: A 0분 · 61분(0분 기준 61분) · 125분(61분 기준 64분) · B');
  assert.equal(st.pools.above.raw, +((0.2 - 0.1) / 2).toFixed(3), '문턱 위끼리: A 20분(첫 번 · 59·61분은 20분 기준 60분 안) · B');
  const shuffled = [...list].reverse();
  assert.deepEqual(N.replayStats(shuffled), st, '입력 순서와 상관없이 같은 결과');
  assert.deepEqual(N.clusterRows([{ t: 0, m: 'A' }, { t: 59 * 60e3, m: 'A' }, { t: 60 * 60e3, m: 'A' }, { t: 100 * 60e3, m: 'A' }]).map(r => r.t / 60e3), [0, 60], '60분 지나면 새 묶음 · 다음은 60분 기준');
});

test('🧮 replayStats: 평균은 −2~+2.5로 자름(원래 값도) · 이긴 비율 · 점수대 표', () => {
  seq = 0;
  const list = [row({ xr: 10, total: 3 }), row({ xr: -5, total: 1.2 }), row({ xr: 0.5, total: 1.7 }), row({ xr: -0.1, total: 0.4 }), row({ xr: 0.3, total: 2.2 })];
  const st = N.replayStats(list), A = st.pools.above;
  assert.equal(A.n, 4); assert.equal(A.mean, +((2.5 - 2 + 0.5 + 0.3) / 4).toFixed(3)); assert.equal(A.raw, +((10 - 5 + 0.5 + 0.3) / 4).toFixed(3)); assert.equal(A.win, 75);
  const b = Object.fromEntries(st.bands.map(x => [x.id, x]));
  assert.deepEqual(st.bands.map(x => x.id), ['below', 'b0', 'b05', 'b1', 'star']);
  assert.equal(b.below.n, 1); assert.equal(b.b0.n, 1); assert.equal(b.b05.n, 1); assert.equal(b.b1.n, 1); assert.equal(b.star.n, 1);
  assert.equal(b.star.mean, 2.5); assert.equal(b.star.raw, 10); assert.equal(b.b0.mean, -2); assert.equal(b.below.win, 0);
});

test('🧮 replayStats: 구간은 5등분까지 · 구간마다 25건 이상 · 적으면 덜 나눔 · 같은 값은 같은 구간', () => {
  seq = 0;
  const mk = n => Array.from({ length: n }, (_, i) => row({ rk: { r15: i / 100, ema: i % 2 === 0, pos: 50 }, xr: alt(i, 0.3) }));
  let M = N.replayStats(mk(125)).pools.above.metrics;
  assert.equal(M.r15.bins.length, 5); assert.ok(M.r15.bins.every(b => b.n === 25));
  assert.deepEqual(M.r15.bins.map(b => [b.lo, b.hi]), [[0, 0.24], [0.25, 0.49], [0.5, 0.74], [0.75, 0.99], [1, 1.24]]);
  assert.equal(M.ema.bins.length, 2, '참/거짓은 2구간'); assert.deepEqual(M.ema.bins.map(b => [b.lo, b.hi, b.n]), [[0, 0, 62], [1, 1, 63]]);
  assert.equal(M.pos.bins.length, 0, '값이 다 같으면 못 나눔'); assert.equal(M.rr.bins.length, 0);
  seq = 0; M = N.replayStats(mk(60)).pools.above.metrics;
  assert.equal(M.r15.bins.length, 2); assert.deepEqual(M.r15.bins.map(b => b.n), [30, 30]);
  seq = 0; M = N.replayStats(mk(49)).pools.above.metrics;
  assert.equal(M.r15.bins.length, 0, '50건 밑이면 안 나눔'); assert.equal(M.r15.n, 49);
  // 몰린 값: 0이 70건이면 0은 한 구간에 다 (구간 경계가 값 사이에만)
  seq = 0;
  const lump = Array.from({ length: 125 }, (_, i) => row({ parts: { NOVA: i < 70 ? 0 : i < 100 ? 0.5 : 1 }, xr: alt(i) }));
  const sc = N.replayStats(lump).pools.above.metrics.sc_NOVA;
  assert.deepEqual(sc.bins.map(b => [b.lo, b.hi, b.n]), [[0, 0, 70], [0.5, 0.5, 30], [1, 1, 25]]);
  assert.deepEqual(N.binEdges([1, 1, 1, 2, 2, 3], 3, 1), [2], '자르는 곳이 제일 작은 값이면 건너뜀'); assert.deepEqual(N.binEdges([1, 1, 2, 3, 4, 5], 3, 1), [2, 4]); assert.deepEqual(N.binEdges([1, 1, 1, 1], 2, 1), []);
});

test('🧮 replayStats: 구간 차이·t·방향 · 두 숫자 함께 (자료 있을 때만)', () => {
  seq = 0;
  // 15분 등락이 높을수록 손해 · 체결 매수가 높을수록 이득 · 15분 1%↑ + 매수 55%↓ 는 더 나쁨
  const list = Array.from({ length: 200 }, (_, i) => { const r15 = (i % 40) / 20, buy = 40 + (i * 7) % 40; return row({ rk: { r15, buy }, xr: +(-0.4 * r15 + 0.02 * (buy - 60) - (r15 >= 1 && buy <= 55 ? 0.5 : 0) + alt(i, 0.3)).toFixed(3) }); });
  const A = N.replayStats(list).pools.above;
  assert.equal(A.metrics.r15.dir, 'down'); assert.equal(A.metrics.buy.dir, 'up');
  const top = A.metrics.r15.bins.at(-1), low = A.metrics.r15.bins[0];
  assert.ok(top.contrast < 0 && top.t <= -2, JSON.stringify(top)); assert.ok(low.contrast > 0 && low.t >= 2);
  assert.ok(Math.abs(top.contrast - (top.mean - top.meanOut)) < 0.002);
  const ms = A.metrics.r15.bins.map(b => b.mean);
  assert.equal(A.metrics.r15.worst, ms.indexOf(Math.min(...ms))); assert.ok(A.metrics.r15.worst >= 3); assert.equal(A.metrics.r15.best, 0);
  const c = A.combos.find(x => x.id === 'r15_buyLo');
  assert.ok(c && c.n > 0 && c.nAll === 200 && c.contrast < 0 && c.t <= -2, JSON.stringify(c));
  assert.ok(!A.combos.some(x => x.id === 'box_valLo'), '박스 숫자가 없으면 그 조합은 없음');
  assert.deepEqual(N.COMBOS.map(x => x.id).length, 6);
});

// ── 규칙 맞추기 ──────────────────────────────────────────────────────────────
// 결정적 난수 (mulberry32) · 섞기 → 숫자 값이 시간 순서와 상관없게 (앞·뒤 절반 검사가 공정하게)
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const perm = (n, rnd) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function calWorld() {
  seq = 0;
  // r5: 안쪽 구간만 다름(2번째 +1 · 4번째 −1 · 끝 구간은 차이 없음) · r15: 제일 높은 구간 손해 · buy: 제일 낮은 구간 손해 · 문턱 아래 50건도 섞음
  const rnd = prng(11), p5 = perm(150, rnd), p15 = perm(150, rnd), pb = perm(150, rnd), out = [];
  for (let i = 0; i < 150; i++) {
    const v5 = p5[i], mid = v5 >= 30 && v5 < 60 ? 1 : v5 >= 90 && v5 < 120 ? -1 : 0;
    const r15 = p15[i] / 100, buy = 40 + Math.floor(pb[i] / 5); // 매수 % 는 정수 → 값마다 5건
    out.push(row({ rk: { r5: v5 / 100, r15, buy }, xr: +(mid + (r15 >= 1.2 ? -0.9 : 0) + (buy < 46 ? -0.8 : 0) + (rnd() - 0.5) * 1.2).toFixed(3) }));
  }
  for (let i = 0; i < 50; i++) out.push(row({ total: 0.5, rk: { r5: 0 }, xr: 0 }));
  return out;
}

test('🧮 calibrate: 같은 입력 → 같은 규칙(고정) · 끝 구간만 · n ≥ 30 · |t| ≥ 2 · 이득/손해 쪽 · 기준값 = 구간 끝', () => {
  const st = N.replayStats(calWorld()), A = st.pools.above;
  const cal = N.calibrate(st, { now: 5, pv: 3 });
  assert.deepEqual(N.calibrate(st, { now: 5, pv: 3 }), cal); assert.equal(JSON.stringify(N.calibrate(N.replayStats([...calWorld()].reverse()), { now: 5, pv: 3 })), JSON.stringify(cal));
  assert.ok(Object.isFrozen(cal) && Object.isFrozen(cal.rules) && cal.rules.every(Object.isFrozen));
  assert.equal(cal.pv, 3); assert.equal(cal.at, 5); assert.equal(cal.nAbove, 150);
  assert.ok(A.metrics.r5.bins[1].t >= 2 && A.metrics.r5.bins[3].t <= -2, '안쪽 구간은 확실히 다름');
  assert.ok(!cal.rules.some(r => r.metric === 'r5'), '가운데(안쪽) 구간은 규칙으로 안 씀 · 끝 구간은 차이 작음');
  const hi = cal.rules.find(r => r.id === 'r15_hi'), lo = cal.rules.find(r => r.id === 'buy_lo');
  assert.ok(hi && hi.side === 'con' && hi.op === '>=' && hi.thr === A.metrics.r15.bins.at(-1).lo, JSON.stringify(cal.rules));
  assert.ok(lo && lo.side === 'con' && lo.op === '<=' && lo.thr === A.metrics.buy.bins[0].hi);
  for (const r of cal.rules) {
    assert.ok(r.n >= 30 && Math.abs(r.t) >= 2 && ['pro', 'con'].includes(r.side) && (r.side === 'pro') === (r.contrast > 0), JSON.stringify(r));
    if (!N.COMBOS.some(c => c.id === r.id)) { const m = A.metrics[r.metric]; assert.ok(r.id === `${r.metric}_lo` ? r.thr === m.bins[0].hi : r.thr === m.bins.at(-1).lo, r.id); }
  }
  // 규칙이 가리키는 후보 = 그 구간 후보 (코드 검산으로 같은 수)
  const rows = calWorld().filter(p => p.total >= p.need).map(N.rowNums);
  assert.equal(rows.filter(t => N.verifyClaim(hi, t).ok === 'ok').length, hi.n);
  assert.ok(cal.rules.every((r, i, a) => i === 0 || Math.abs(a[i - 1].t) >= Math.abs(r.t)), '|t| 큰 순');
  // 기준을 올리면 규칙 없음 · 문턱 위만 봄 (문턱 아래 50건은 nAbove 에 없음)
  assert.equal(N.calibrate(st, { minT: 50 }).rules.length, 0);
  assert.equal(N.calibrate(st, { minN: 31 }).rules.filter(r => !N.COMBOS.some(c => c.id === r.id)).length, 0, '구간 30건 < 31');
  assert.deepEqual(N.calibrate({}).rules, []);
});

test('🧮 calibrate: 원래 값 방향이 다르거나(큰 값 하나) 앞·뒤 절반 방향이 다르면 우연으로 보고 뺌', () => {
  seq = 0;
  // r15 위 구간: 30건 중 29건 −0.5, 1건 +60 → 자른 평균은 손해, 원래 평균은 이득
  const pa = perm(150, prng(5)), hit = pa.findIndex(v => v >= 120);
  const a = Array.from({ length: 150 }, (_, i) => row({ rk: { r15: pa[i] / 100 }, xr: pa[i] >= 120 ? (i === hit ? 60 : -0.5 + alt(i, 0.05)) : alt(i, 0.05) }));
  const st = N.replayStats(a), top = st.pools.above.metrics.r15.bins.at(-1);
  assert.ok(top.contrast < 0 && top.rawC > 0 && top.t <= -2, JSON.stringify(top));
  assert.ok(!N.calibrate(st).rules.some(r => r.id === 'r15_hi'));
  assert.ok(N.calibrate(st, { rawSign: false }).rules.some(r => r.id === 'r15_hi' && r.side === 'con'));
  // buy 위 구간: 앞 절반엔 +2, 뒤 절반엔 −0.5 → 전체는 이득이지만 뒤 절반이 반대
  seq = 0;
  const b = Array.from({ length: 150 }, (_, i) => { const buy = 40 + (i % 30) + (i % 5 === 0 ? 40 : 0); return row({ rk: { buy }, xr: buy >= 70 ? (i < 75 ? 2 : -0.5) + alt(i, 0.05) : alt(i, 0.05) }); });
  const s2 = N.replayStats(b), tb = s2.pools.above.metrics.buy.bins.at(-1);
  assert.ok(tb.t >= 2 && tb.h1 > 0 && tb.h2 < 0, JSON.stringify(tb));
  assert.ok(!N.calibrate(s2).rules.some(r => r.id === 'buy_hi'));
  assert.ok(N.calibrate(s2, { halves: false }).rules.some(r => r.id === 'buy_hi' && r.side === 'pro'));
});

// ── 저장 · 카드 · 장치 표 ─────────────────────────────────────────────────────
function many(n, start = T0) {
  seq = 0;
  return Array.from({ length: n }, (_, i) => row({ t: start + i * 61 * 60e3, rk: { r15: (i % 50) / 25, buy: 40 + (i % 37) }, parts: { NOVA: (i % 5) / 2 - 1, TARO: 0 }, xr: +(-(i % 50) / 50 + alt(i, 0.4)).toFixed(3) }));
}

test('🧮 저장: 문턱 위 90건(v226.23 · 예전 150) 모이면 한 번만 자동으로 맞춰 고정 · 기록이 늘어도 그대로 · 다시 맞추기는 버전 +1', () => {
  mem.clear(); N.numStatsReset();
  const few = many(89);
  let c = N.numCalNow(few, 1000);
  assert.equal(c.cal, null); assert.equal(c.made, false); assert.equal(c.nAbove, 89); assert.equal(c.need, 90);
  assert.equal(N.loadCal(), null); assert.equal(N.recalibrate(few, 1000), null, '90건 전엔 다시 맞추기도 안 함');
  const enough = many(220);
  c = N.numCalNow(enough, 2000);
  assert.equal(c.made, true); assert.equal(c.cal.pv, 1); assert.equal(c.cal.at, 2000); assert.equal(c.cal.nAbove, 220);
  assert.ok(c.cal.rules.some(r => r.id === 'r15_hi' && r.side === 'con'), JSON.stringify(c.cal.rules));
  assert.deepEqual(JSON.parse(mem.get('pt.' + N.CAL_KEY)), JSON.parse(JSON.stringify(c.cal)));
  const more = [...enough, ...many(80, T0 + 400 * 61 * 60e3).map(p => ({ ...p, xr: 1 }))];
  // 🔧 v226.36: 누적 문턱 위 300건 고비 → 한 번만 자동 다시 맞추기 (220건에 맞춘 것이라) · 그 뒤로는 다시 고정
  const again = N.numCalNow(more, 3000);
  assert.equal(again.made, true); assert.equal(again.auto, true); assert.equal(again.cal.at, 3000); assert.equal(again.cal.pv, 2); assert.equal(again.cal.how, 'auto'); assert.equal(again.cal.am, 300); assert.equal(again.nAbove, 300);
  const fixed = N.numCalNow(more, 3500);
  assert.equal(fixed.made, false); assert.equal(fixed.cal.at, 3000, '고정');
  assert.ok(Object.isFrozen(N.loadCal()));
  const re = N.recalibrate(more, 4000);
  assert.equal(re.pv, 3); assert.equal(re.at, 4000); assert.equal(re.how, 'hand'); assert.equal(N.loadCal().pv, 3);
  assert.equal(N.recalibrate(few, 5000), null); assert.equal(N.loadCal().pv, 3, '모자라면 그대로');
  assert.equal(N.recalibrate(few, 5000, { force: true }).pv, 4);
  assert.equal(S.SHRINK.includes(N.CAL_KEY), false, '작은 값 하나 (화면용 줄이기 대상 아님)');
});

test('🧮 카드: 빈 기록 · 모으는 중 · 규칙 · 점수대 · 직원 점수 · 다시 맞추기 버튼 (캐시: 기록 그대로면 다시 안 셈)', () => {
  mem.clear(); N.numStatsReset();
  assert.match(N.numCard([], 1), /아직 채점된 점수판 기록이 없어요/);
  const few = many(80);
  let h = N.numCard(few, 1);
  assert.match(h, /문턱 위 후보 80건 · 비용 뺀 결과/); assert.match(h, /점수 거꾸로 확인/); assert.match(h, /⭐ \+1\.5 이상/);
  assert.match(h, /기록 80\/90건 모으는 중/); assert.doesNotMatch(h, /num-recal/);
  assert.match(h, /👥 직원 점수/); assert.match(h, /기찬 점수/); assert.match(h, /15분 등락 <small class="muted">높을수록 손해/);
  assert.doesNotMatch(h, /undefined|NaN|null%/);
  const st1 = N.numStats(few, 1); assert.equal(N.numStats(few, 2), st1, '캐시'); assert.notEqual(N.numStats(many(81), 2), st1);
  h = N.numCard(many(230), 9e12, '✓ 다시 맞췄어요');
  assert.match(h, /규칙 \d+개<\/b> · .* 맞춤 \(처음 자동\) · v1/); assert.match(h, /반으로 나눠 확인 통과 \d+개/); assert.match(h, /다음 자동 다시 맞추기: 기록 230\/300/); assert.match(h, /id="num-recal"/); assert.match(h, /👎 15분 등락/); assert.match(h, /✓ 다시 맞췄어요/);
  assert.match(N.numCard([{ src: 'TEAM', at: 'x', xr: 1, total: 1, need: 1 }], 1), /아직 채점된/);
});

test('🧮 장치 표 · 직무표 · 화면 연결 · 서비스 워커', async () => {
  mem.clear(); N.numStatsReset();
  const { kitRows } = await import('../../app/js/kit.js');
  const { JOBS, jobRows } = await import('../../app/js/jobs.js');
  const cfg = { ...S.DEFAULT_SETTINGS, mode: 'dry' };
  let k = kitRows(cfg).find(r => r[3] === 'numcheck');
  assert.deepEqual(k.slice(0, 3), ['🧮 숫자 재검사', '모으는 중', '가르는 숫자 0개 · 문턱 위 0/90건']);
  S.save('preds', many(230));
  k = kitRows(cfg).find(r => r[3] === 'numcheck');
  assert.match(k[1], /^규칙 \d+개$/); assert.match(k[2], /^가르는 숫자 [1-9]\d*개 · 문턱 위 230건$/);
  assert.ok(JOBS.SIM.devices.includes('numcheck'));
  const d = jobRows(cfg, { today: '2026-12-20' }).find(r => r.key === 'SIM').devices.find(x => x.id === 'numcheck');
  assert.equal(d.state, k[1]); assert.equal(d.num, k[2]);
  const html = read('index.html'), main = read('js/main.js'), sw = read('sw.js');
  assert.match(html, /<div id="taropromo"><\/div><\/div>\n\s*<div class="px card"><h2>🧮 숫자 재검사<\/h2>.*<div id="numcard"><\/div><\/div>/);
  assert.match(main, /function renderNum\(\)/); assert.match(main, /renderNum\(\); \/\/ 🧮/);
  assert.match(main, /closest\('#num-recal'\)[\s\S]{0,80}if \(!confirm\(/);
  assert.match(sw, /'js\/numbers\.js'/); assert.match(sw, /^const V = 'pt-v228.202';$/m);
  S.save('preds', []);
});
