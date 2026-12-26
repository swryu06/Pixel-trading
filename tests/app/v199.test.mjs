// 🔧 v199 분석 결과 1차 (계산 고침): 1 호가 차이 · 2 손실 한도 1.5 · 7 기대 수익 · 8 나쁜 자리 감점 잼 · 10 빈자리 · 11 회의 문턱 · 14 실제 계획으로 채점
//  2차: 3 AI 예산 · 5 안 사진 주문 횟수 · 15 자리 계획 신선도 · 13 동시 보유 수에 맞춘 크기 · 9 확신도 새 식 그림자
//  3차: 16 자리 보유 매도 · 4 하루 손실 · 6 체결 금액 모름 · 12 늦게 본 자리 · 그 밖의 작은 개선
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/setups.js');
const J = await import('../../app/js/journal.js');
const G = await import('../../app/js/meetgate.js');
const M = await import('../../app/js/market.js');
const B = await import('../../app/js/buystr.js');
const A = await import('../../app/js/autopsy.js');
const { exitWhy, xoOpt } = await import('../../app/js/analog.js');
const { blitzPlan } = await import('../../app/js/codecrew.js');
const RK = await import('../../app/js/risk.js');
const CG = await import('../../app/js/confgate.js');
const V6 = await import('../../app/js/v196.js');
const { Broker, noFill } = await import('../../app/js/broker.js');
const C = await import('../../app/js/chief.js');
const TK = await import('../../app/js/talk.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-01T00:00:00+09:00');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const bars = (spec, u = 5) => spec.map(([o, h, l, c, v], i) => ({ t: kst(T0 + i * u * 60e3), open: o, high: h, low: l, close: c, value: v }));
const K = (o, h, l, c, v = 100) => [o, h, l, c, v];
const osc = (n, lo, hi, v = 100) => Array.from({ length: n }, (_, i) => { const p = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(i / 3)), q = lo + (hi - lo) * (0.5 + 0.5 * Math.sin((i + 1) / 3)); return K(p, Math.max(p, q) * 1.0005, Math.min(p, q) * 0.9995, q, v); });
const boSpec = () => { const a = osc(300, 100, 101), L = Math.max(...a.slice(-20).map(x => x[1])); return [...a, K(100.6, L * 1.006, 100.5, L * 1.005, 400), K(L * 1.005, L * 1.006, L * 1.001, L * 1.002, 120), K(L * 1.002, L * 1.003, L * 0.9995, L * 1.0005), K(L * 1.0005, L * 1.005, L, L * 1.0045, 150)]; };
const coins5 = (u5, v = 199) => ({ coins: Object.fromEntries(['KRW-X', 'KRW-P', 'KRW-Q', 'KRW-R', 'KRW-S'].map(m => [m, { at: 1, rt: 0.18, v, u5: JSON.parse(JSON.stringify(u5)) }])) });

test('1 호가 차이: 고른 코인만(자동 코인 지정)이어도 호가를 받음 · 실패 묶음 한 번 더 · 못 받으면 최근 값 · 없으면 0 (예전 0.5%)', async () => {
  M._resetSpreads();
  assert.equal(M.spreadCost({}, 'KRW-A'), 0, '모르면 0 (설정 미끄러짐이 이미 비용에 있음)');
  assert.equal(M.spreadCost({ 'KRW-A': 0.1234 }, 'KRW-A'), 0.123);
  M.spreadSeen('KRW-A', 0.07, 1000); assert.equal(M.spreadCost({}, 'KRW-A', 2000), 0.07, '최근 받은 값');
  assert.equal(M.spreadCost({}, 'KRW-A', 1000 + 7 * 3600e3), 0, '6시간 지나면 안 씀');
  const calls = []; let fail = 1;
  const api = { markets: async () => ['KRW-BTC', 'KRW-XRP', 'KRW-SOL', 'KRW-DOGE'].map(m => ({ market: m, korean_name: m, english_name: m })), warnings: async () => [],
    ticker: async xs => [].concat(xs).map(m => ({ market: m, trade_price: 1000, signed_change_rate: 0, acc_trade_price_24h: 5e10, trade_timestamp: Date.now() })),
    orderbook: async ms => { calls.push([].concat(ms)); if (fail-- > 0) throw new Error('잠깐 실패'); return [].concat(ms).map(m => ({ market: m, orderbook_units: [{ ask_price: 1001, bid_price: 1000 }] })); },
    candles: async () => [] };
  await M.snapshot(api, { ...S.DEFAULT_SETTINGS, favorites: ['BTC', 'XRP', 'SOL'], coinMode: 'only', wideScan: false }, () => {}, { hourValue: null });
  assert.equal(calls.length, 2, '실패한 묶음은 한 번 더');
  assert.deepEqual(calls[1].sort(), ['KRW-BTC', 'KRW-SOL', 'KRW-XRP'], '고른 코인 호가');
  assert.equal(M.spreadCost({}, 'KRW-XRP'), 0.1, '받은 값은 기억');
  assert.match(read('app/js/market.js'), /const top = \[\.\.\.new Set\(\[\.\.\.fav, \.\.\.\(cfg\.coinMode !== 'only'/);
});

test('2 손실 한도: v196 기본값 1.5 가 직접 정한 값으로 남아 있으면 한 번 비움 · 직접 적은 표시(maxLossOwned)가 있으면 그대로', () => {
  const ls = new Map(), L = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ maxLossPct: 1.5 })); S.lossNull(L);
  assert.equal(JSON.parse(ls.get('pt.settings')).maxLossPct, null); assert.equal(JSON.parse(ls.get('pt.settings')).lossNullV, 1);
  ls.set('pt.settings', JSON.stringify({ maxLossPct: 1.5, lossNullV: 1 })); S.lossNull(L); assert.equal(JSON.parse(ls.get('pt.settings')).maxLossPct, 1.5, '한 번만');
  ls.set('pt.settings', JSON.stringify({ maxLossPct: 1.5, maxLossOwned: true })); S.lossNull(L); assert.equal(JSON.parse(ls.get('pt.settings')).maxLossPct, 1.5, '직접 적은 값');
  ls.set('pt.settings', JSON.stringify({ maxLossPct: 2.2 })); S.lossNull(L); assert.equal(JSON.parse(ls.get('pt.settings')).maxLossPct, 2.2, '다른 값은 그대로');
  assert.equal(B.bsKnobs({ buyStrength: 'normal', maxLossPct: null }).loss, 2, '비면 💪 보통 2.0%');
  assert.match(read('app/js/main.js'), /c\.maxLossOwned = c\.maxLossPct != null/);
});

test('7 기대 수익: 줄인 평균 그대로 (세기 안 곱함) · 기준선보다 나은 자리는 자리 평균 · 못하면 자리 평균 − 기준선', () => {
  const st = coins5({ bo: [40, 26, 6, 10, 4] }), B5 = bars(boSpec()), last = Date.parse(B5.at(-1).t + '+09:00');
  const su = U.liveSetup(B5, { at: last + 5 * 60e3, rt: 0.18, st, market: 'KRW-X' });
  assert.equal(su.id, 'bo'); assert.ok(su.strength < 1);
  const m = +U.shrink(40, 6, 160, 24).toFixed(3);
  assert.equal(su.ev, +(m - su.pen).toFixed(3), '+0.15% 자리가 세기 0.45 로 +0.07% 가 되던 것 → 그대로');
  const e = U.evStat({ coins: { ...st.coins, ...Object.fromEntries(Object.entries(st.coins).map(([k, c]) => [k, { ...c, u5: { ...c.u5, _b: [100, 55, 5, 8, 3] } }])) } }, 'KRW-X', 'bo');
  assert.ok(e.raw > e.base && e.base > 0 && e.m === e.raw, '오르는 장에서 기준선을 또 빼지 않음');
});

test('8 나쁜 자리 감점: 1년 시험이 자리|표시 성적을 남김 · 잰 차이를 손으로 정한 값 쪽으로 줄여 봄 · 0 밑 안 감 · 반등형 자리 하락 역행은 사전값 0', async () => {
  const C = U.colsOf(bars([...osc(200, 100, 101), ...boSpec().slice(-60), ...osc(200, 102, 104), ...osc(100, 101, 102.5)]), 5);
  const r = await U.backtest(C, 0.18, { yieldEvery: 0 });
  const keys = Object.keys(r).filter(k => k.includes('|'));
  for (const k of keys) { const [id, f] = k.split('|'); assert.ok(U.SU_IDS.includes(id) && U.ANTI_KO[f] && f !== 'rd', k); assert.ok(r[k][0] <= r[id][0], '표시 거래는 자리 거래 중 일부'); }
  assert.deepEqual(Object.keys(await U.backtest(C, 0.18, { yieldEvery: 0, anti: false })).filter(k => k.includes('|')), [], 'anti 끔');
  // 사전값
  assert.equal(U.antiPrior('pb', 'chase'), 0.3); assert.equal(U.antiPrior('os', 'down'), 0); assert.equal(U.antiPrior('mr', 'down'), 0); assert.equal(U.antiPrior('pb', 'down'), 0.25);
  assert.equal(U.antiPen({ coins: {} }, 'pb', 'chase'), 0.3, '잰 값 없음 → 손으로 정한 값');
  // 잰 값: 자리 평균 +0.2 · 추격 표시 거래 평균 +0.15 (n 80) → 차이 0.05 → (80×0.05 + 20×0.3)/100 = 0.1
  const st = coins5({ pb: [40, 20, 8, 10, 2], 'pb|chase': [16, 8, 2.4, 3, 0.6] });
  assert.equal(U.antiPen(st, 'pb', 'chase'), 0.1);
  const good = coins5({ pb: [40, 20, 8, 10, 2], 'pb|nearR': [40, 30, 20, 21, 1] });
  assert.equal(U.antiPen(good, 'pb', 'nearR'), 0, '표시가 오히려 나으면 0 (가점 아님)');
  assert.equal(U.antiPen(coins5({ pb: [40, 20, 8, 10, 2], 'pb|chase': [16, 8, 2.4, 3, 0.6] }, 196), 'pb', 'chase'), 0.3, '예전(v196) 성적 코인은 안 셈');
  assert.equal(U.antiPen(st, 'pb', 'rd'), 1, '🧨 진짜 하락은 그대로');
  assert.equal(U.penOf(st, 'pb', [{ id: 'chase' }, { id: 'wick' }]), 0.25);
  assert.equal(U.SU.ver, 199, '모든 코인 다시 셈 (예전 코인 먼저)');
});

test('10 빈자리: 기대를 잰 자리가 문턱 아래면 안 채움 (AI 아낌) · 0↑ + 시완 장면 + 는 남김 · 고른 코인·자리 없는 장면 + 는 그대로', () => {
  const s = (m, o = {}) => ({ market: m, name: m, sim: {}, ...o });
  const neg = s('N', { su: { id: 'pb', ev: -0.4 }, sim: { knn: { n: 30, ev: 0.3 } } }), low = s('L', { su: { id: 'bo', ev: 0.02 }, sim: { knn: { n: 30, ev: 0.1 } } }), lo2 = s('Q', { su: { id: 'bo', ev: 0.02 } }), kn = s('K', { su: { id: null, ev: null }, sim: { knn: { n: 30, ev: 0.2 } } }), fav = s('F', { fav: true, su: { id: 'pb', ev: -1 } });
  const got = U.suPick([neg, low, lo2, kn, fav], [neg, low, lo2, kn], 5, 0.08);
  assert.deepEqual(got.map(x => x.market), ['N', 'L', 'Q', 'K', 'F'], '🔧 v226.8 자리 기대로 안 거름 (점수 순 그대로 · 고른 코인은 늘 붙임)');
  assert.deepEqual(U.suPick([neg], [neg], 5, 0.08).map(x => x.suWhy), ['score']);
});

test('11 회의 문턱: 반등형 자리는 1시간 하락으로 안 자름 · 기대 문턱 넘은 자리는 안 뺌 · 쫓는 후보 기록이 모자라면 안 뺌 · 안 고른 코인보다 못할 때만 켬', () => {
  const p = (su, f = { trend1h: 'down' }, sf = {}) => ({ name: 'x', f, sf, ...(su ? { su } : {}) });
  assert.match(G.chaseWhy(p(null)), /하락/); assert.equal(G.chaseWhy(p({ id: 'os', ev: 0.12 })), ''); assert.equal(G.chaseWhy(p({ id: 'sp' })), '');
  assert.match(G.chaseWhy(p({ id: 'bo' })), /하락/, '돌파형은 그대로');
  const hot = p({ id: 'bo', ev: 0.2 }, { trend1h: 'up' }, { ret30m: 1.4 });
  assert.equal(G.applyGate([hot]).cut.length, 1); assert.equal(G.applyGate([hot], undefined, x => U.suWorth(x.su, 0.08)).keep.length, 1, '📐 자리는 1년 성적이 이미 셈');
  const at = i => new Date(T0 + i * 9e5).toISOString();
  const rows = [...Array.from({ length: 40 }, (_, i) => ({ at: at(i), picked: true, anNet: -0.2, ch: 0 })), ...Array.from({ length: 40 }, (_, i) => ({ at: at(i), picked: false, xn: -0.3 + (i % 3) * 0.01 }))];
  const g = G.gateState(rows, G.GATE, { net: true });
  assert.equal(g.on, false, '안 고른 코인이 더 못함 → 회의 후보 탓 아님'); assert.equal(g.cut, false, '쫓는 후보 기록 없음 → 안 뺌');
  assert.match(read('app/js/engine.js'), /applyGate\(snap\.picks, undefined, p => this\.suOn\?\.\(\) && suWorth\(p\.su\)\)/);
  // 새 줄은 실제 계획 ln
  assert.equal(G.pickVsRest([{ at: 'a', picked: true, pg: 1, ln: 0.5, anNet: -9 }, { at: 'a', picked: false, pg: 1, ln: 0.1 }]).a, 0.5);
});

test('14 채점 계획: 성안과 같은 자리 계획 · 종가 확인 손절(꼬리 무시) + 비상선 · 본전 앞당김 → 점수판 xr · 시완 기록 ln · 👻 유령 · 예전 줄은 기대 문턱 학습에서 뺌', async () => {
  const now = Date.now(), su = { id: 'bo', stopPx: 99, targetPx: 102, stopLo: 0.5, at: now - 60e3, price: 100 };
  // 성안(codecrew)과 같은 값
  const pick = { market: 'KRW-A', name: 'A', ticker: { price: 100 }, su, sim: { stopPct: 0.8, targetPct: 1.2, atr5: 0.4 }, sf: { m5: { atrPct: 0.4 } } };
  const bp = blitzPlan(pick, true, { stopX: 1, tgtX: 1 }), pl = U.suPlan(su, 100);
  assert.equal(+(100 * (1 - pl.sp / 100)).toPrecision(6), bp.stop_price); assert.equal(+(100 * (1 + pl.tp / 100)).toPrecision(6), bp.target_price);
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', chartScalp: 'on', mode: 'dry' };
  const g = U.suGrade(su, 100, 0.2, cfg, 1, now);
  assert.deepEqual(g, { sp: 1, tp: 2, xo: { h: 1.5, be: 0.6 } }, '비상선 min(1.5R, 한도) · 본전 min(R, max(0.6R, 비용×2.5))');
  assert.equal(U.suGrade(su, 100, 0.2, { ...cfg, chartScalp: 'off' }, 1, now), null); assert.equal(U.suGrade({ ...su, at: now - 21 * 60e3 }, 100, 0.2, cfg, 1, now), null, '신선하지 않으면 예전');
  assert.deepEqual(U.suGrade(su, 100, 0.2, { ...cfg, fakeDropStop: 'off' }, 0.8, now).xo, { be: 0.8 }, '⚙ 종가 확인 손절 끔 → 본전만');
  // 5분봉: 첫 봉 꼬리가 손절선 아래(98.9)지만 99.5 마감 → 오른 뒤 목표 102
  const t0 = Math.floor((now - 2 * 3600e3) / 60e3) * 60e3, cl = [99.5, 100.2, 100.8, 101.4, 102.1, 102.3, 102.2, 102, 101.9, 101.8, 101.7, 101.6, 101.6];
  const candles = async () => cl.map((c, i) => { const o = i ? cl[i - 1] : 100; return { candle_date_time_kst: kst(t0 + i * 300e3), opening_price: o, high_price: Math.max(o, c) + 0.05, low_price: i === 0 ? 98.9 : Math.min(o, c) - 0.05, trade_price: c }; });
  const row = o => ({ src: 'TEAM', at: new Date(t0).toISOString(), market: 'KRW-A', price: 100, horizonH: 1, total: 1, need: 2, sp: 1, tp: 2, rt: 0.2, ret: 1, hit: true, xr: null, ...o });
  S.save('preds', [row({ xo: g.xo, sps: 1, tps: 2, pg: 1, suEv: 0.1, md: 'dry' }), row({ market: 'KRW-B' })]);
  await J.scorePredictions({ candles }, { feePct: 0.04, slippagePct: 0.05 }, now);
  const [a, b] = S.load('preds');
  assert.equal(a.xr, 1.8, '종가 확인 손절: 꼬리는 무시 → 목표'); assert.equal(a.xw, 'target'); assert.equal(a.xr0, -1.2, '예전 방식(꼬리 손절)은 xr0 으로 남김');
  assert.equal(b.xr, -1.2, '자리 계획 아닌 줄은 예전 그대로');
  // 시완 채점 기록: 자리 코인은 ln = 실제 계획 · 아닌 코인은 ln = xn
  S.save('simcal', []);
  const snap = { sim: [{ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2, rtPct: 0.2, su }, { market: 'KRW-B', price: 100, stopPct: 1, targetPct: 2, rtPct: 0.2 }], picks: [{ market: 'KRW-A', name: 'A', su, f: {}, sf: {} }] };
  J.recordSimScalp(snap, new Date(t0).toISOString(), (s, px, rt) => U.suGrade(s, px, rt, cfg, 1, now));
  let rs = J.simcal(); assert.deepEqual([rs[0].ps, rs[0].pt, rs[0].xo, rs[0].pg, rs[0].ln], [1, 2, { h: 1.5, be: 0.6 }, 1, null]); assert.equal(rs[1].ps, undefined);
  await J.scoreSimScalp({ candles }, now); rs = J.simcal();
  assert.equal(rs[0].ln, 1.8); assert.equal(rs[0].xn, -1.2, 'xn(시완 계획)은 그대로'); assert.equal(rs[1].ln, rs[1].xn);
  assert.equal(G.netOf(rs[0]), 1.8, '회의 문턱은 ln');
  S.save('simcal', []); S.save('preds', []);
  // 👻 유령: 자리 계획이면 1분봉을 5분으로 묶어 같은 매도 규칙
  const m1 = []; for (let i = 0; i < 65; i++) { const c = cl[Math.min(cl.length - 1, Math.floor(i / 5))], o = i ? m1[i - 1].close : 100; m1.push({ t: kst(t0 + i * 60e3), open: o, high: Math.max(o, c) + 0.02, low: i === 2 ? 98.9 : Math.min(o, c) - 0.02, close: c }); }
  const gh = A.scoreGhost({ market: 'KRW-A', price: 100, at: t0, stopPct: 1, targetPct: 2, xo: g.xo }, m1, 0.2);
  assert.equal(gh.sim, 1.8); assert.ok(A.scoreGhost({ market: 'KRW-A', price: 100, at: t0, stopPct: 1, targetPct: 2 }, m1, 0.2).sim < 0, '예전 유령은 꼬리 손절');
  assert.equal(A.bars5From(m1, t0).length, 13);
  // 기대 문턱 학습: 예전 채점 줄(pg 없음)은 안 씀
  assert.equal(B.evRows([{ src: 'TEAM', at: t0, market: 'A', suEv: 0.1, xr: -1, md: 'dry' }, { src: 'TEAM', at: t0, market: 'B', suEv: 0.1, xr: 1.8, md: 'dry', pg: 1 }], [{ market: 'C', at: t0, sue: 0.1, pct: -1, md: 'dry' }], 'dry').length, 1);
  assert.deepEqual(xoOpt({ h: 1.5, be: 0.6 }, 100), { cc: { hard: 98.5 }, beAt: 0.6 });
  // 회의 점수판 줄 · 유령 · 엔진 연결
  assert.match(read('app/js/agents.js'), /ctx\.suGrade\(p\.su, p\.ticker\.price, p\.sim\.rtPct\)/);
  assert.match(read('app/js/engine.js'), /suGrade: \(su, px, rt\) => this\.suGradeOf\?\.\(su, px, rt\) \|\| null/);
  assert.match(read('app/js/v196.js'), /\.\.\.\(xo \? \{ xo \} : \{\}\), pg: 1 \}/);
});

test('📦 v199 README', () => {
  assert.match(read('app/README.md'), /## 🔧 v199 \(분석 결과 전부 고침\)/); assert.match(read('app/README.md'), /### 1차: 계산 고침/); assert.match(read('app/README.md'), /### 2차: 막히던 매수 풀기 \(3 · 5 · 15 · 13 · 9\)/); assert.match(read('app/README.md'), /### 3차: 보유·장부·작은 개선 \(16 · 4 · 6 · 12 · 그 밖\)/);
});

// ── 2차 ──────────────────────────────────────────────────────────────────
test('3 AI 예산: 다 써도 코드 매수(entryBlock)는 안 막음 · AI 회의만 쉼 · 복기·잡담·보고·교훈은 예산의 25% 몫 · 브레이커는 예산 × 1.5', () => {
  const cfg = { ...S.DEFAULT_SETTINGS, aiDailyBudgetKRW: 10000, maxTradesPerDay: 9, maxOpen: 9, dailyLossPct: 2 };
  const st = { kill: false, positions: [], day: { trades: 0, realized: 0, aiKRW: 12000, startEquity: 1e6, blocked: '' } };
  assert.equal(RK.entryBlock({ ph: { phase: 'trade' }, st, cfg, equity: 1e6 }), '', '⚡ 빠른 돌파·🚩 선발대·손절은 계속');
  assert.match(RK.aiMeetOut(st.day, cfg), /AI 회의만 쉼/);
  assert.equal(RK.aiMeetOut({ aiKRW: 9999 }, cfg), '');
  assert.equal(RK.aiSideOut({ aiKRW: 3000, aiSide: 2400 }, cfg), '');
  assert.match(RK.aiSideOut({ aiKRW: 3000, aiSide: 2500 }, cfg), /복기·보고 몫\(하루 예산의 25% · 2,500원\)/);
  assert.match(RK.aiSideOut({ aiKRW: 10000, aiSide: 0 }, cfg), /예산 다 씀/);
  const base = { cfg: { aiDailyBudgetKRW: 10000, claudeKey: 'k' }, ready: true, phase: 'trade', today: '2026-12-22', log: [], tries: {} };
  assert.match(C.chiefSkip({ ...base, st: { day: { aiKRW: 3000, aiSide: 2600 } } }), /복기·보고 몫/, '🧑‍💼 보고도 곁 일 몫');
  assert.equal(C.chiefSkip({ ...base, st: { day: { aiKRW: 3000, aiSide: 100 } } }), '');
  const room = TK.talkRoom({ day: '2026-12-22', n: 0, krw: 0 }, { reviewTalkCap: 300, aiDailyBudgetKRW: 10000 }, '2026-12-22', 3000, { aiKRW: 3000, aiSide: 2500 });
  assert.equal(room.ok, false); assert.match(room.why, /복기·보고 몫/);
  const eng = read('app/js/engine.js'), sh = read('app/js/engine-shadow.js');
  assert.match(eng, /\|\| aiMeetOut\(this\.st\.day, this\.cfg\); \/\/ 🔧 v199 AI 예산은 AI 회의만 막음/, '정기·앞당긴 회의(cycle)');
  assert.match(eng, /costCapUsd: this\.capKRW\(\) \* AI_SIDE\.brake/); // 🐞 v226.14 그날 가장 큰 예산
  assert.match(eng, /if \(u\?\.side\) this\.st\.day\.aiSide =/);
  assert.match(eng, /sellMeetOn\(\) \{ return [^}]*!aiMeetOut\(/, '매도 회의 대신 코드 매도 규칙');
  assert.match(eng, /AI 재확인을 못 해 접습니다/); assert.match(eng, /AI 결재를 못 받아 접습니다/);
  assert.match(sh, /aiSideOut\(this\.st\.day, this\.cfg\)\) return null/, '📝 복기 회의');
  for (const [f, re] of [['app/js/review.js', /who: 'ACE', (bill: 'ACE_REV', )?side: true/], ['app/js/chief.js', /who: 'CHIEF', side: true/], ['app/js/talk.js', /talkReq\(c, crew, table\), side: true/], ['app/js/agents.js', /who: 'INSP', (bill: 'INSP_REFL', )?side: true/], ['app/js/llm.js', /const tok = side \? \{ side: 1 \} : \{\}/]]) assert.match(read(f), re, f);
  { const ag = read('app/js/agents.js'), i = ag.indexOf('export const reflectReq'); assert.doesNotMatch(ag.slice(i, ag.indexOf('\n});', i)), /side/, 'Batch 요청 본문엔 side 를 안 넣음'); }
});

test('5 안 사진 주문: 보내기 전 거절·0개 체결·확인해 보니 안 사짐 → nofill → 오늘 매수 횟수 돌려줌 · 결과 모름은 그대로 셈', async () => {
  const cfg = { ...S.DEFAULT_SETTINGS, mode: 'live', limitBuy: false };
  const st = { positions: [], orderIntents: [] };
  const b1 = new Broker({ accounts: async () => { throw new Error('잔고 못 읽음'); } }, cfg, { state: () => st, save: () => {} });
  await assert.rejects(b1.buy(st, 'KRW-A', 10000, 100), e => e.nofill === true);
  const st2 = { positions: [], orderIntents: [{ market: 'KRW-A' }] };
  await assert.rejects(new Broker({}, cfg, { state: () => st2, save: () => {} }).buy(st2, 'KRW-A', 10000, 100), e => e.nofill === true && /확인 중/.test(e.message));
  const b3 = new Broker({ accounts: async () => [], buyMarket: async () => { throw Object.assign(new Error('잘못된 요청'), { status: 400 }); } }, cfg, { state: () => st, save: () => {} });
  await assert.rejects(b3.buy(st, 'KRW-B', 10000, 100), e => e.nofill === true, '거래소가 거절 (결과를 앎)');
  assert.equal(noFill(new Error('x')).nofill, true);
  const eng = read('app/js/engine.js'), fast = read('app/js/engine-fast.js');
  assert.match(eng, /if \(e\?\.nofill && !wasScout\) this\.tradeBack\(\);/);
  assert.match(eng, /catch \(e\) \{ if \(e\?\.nofill\) this\.tradeBack\(\);[^\n]*`🚩 선발대 매수 실패/); // 🔀 v200 합침: 그 사이 📖 bookSkip 줄
  assert.match(fast, /if \(err\?\.nofill\) \{ this\.st\.day\.fast = [^}]*this\.tradeBack\?\.\(\); \}/);
  const e = { st: { day: { trades: 2 } }, save() {} }; (await import('../../app/js/engine.js')).Engine.prototype.tradeBack.call(e); assert.equal(e.st.day.trades, 1);
  e.st.day.trades = 0; (await import('../../app/js/engine.js')).Engine.prototype.tradeBack.call(e); assert.equal(e.st.day.trades, 0, '0 밑으로 안 감');
});

test('15 자리 계획: 회의가 10분 넘거나 가격이 0.3% 움직여도 자리 무효선 그대로 (20분 안) · 멀어진 만큼은 🛑 손절이 너무 멂이 막음 · 스캔 가격을 남김', () => {
  const now = Date.now(), su = { id: 'pb', ko: '눌림', stopPx: 990, targetPx: 1030, at: now - 14 * 60e3, price: 1000, st: { n: 30, w: 58, m: 0.42 } };
  assert.equal(U.suFresh(su, 1004, now), true, '14분 · +0.4%');
  assert.equal(U.suFresh({ ...su, at: now - 21 * 60e3 }, 1004, now), false, '20분 넘음');
  assert.equal(U.suFresh(su, 989, now), false, '무효선 아래');
  const base = { market: 'KRW-A', name: '에이', ticker: { price: 1030 }, sim: { stopPct: 0.8, targetPct: 1.4 }, f: { atrPct: 1 } };
  const p = blitzPlan({ ...base, su: { ...su, at: now } }, true, { stopX: 1, tgtX: 2 });
  assert.equal(p.su, 'pb', '+3% 올라도 자리 계획'); assert.ok(p.suRaw > 2.8, String(p.suRaw));
  const said = [], e = { cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', maxLossPct: 2 }, scalpAuto: true, ui: { say: (a, t) => said.push(t) }, ...V6.methods };
  assert.equal(e.v196Pre({ market: 'KRW-A', name: '에이', pick: { market: 'KRW-A' }, plan: p }, 1030), 'sufar', '예전엔 시완 손절로 샀음 → 이제 손절이 너무 멂');
  assert.equal(U.suGrade({ ...su, at: now }, 1030, 0.2, { style: 'scalp', chartScalp: 'on', maxLossPct: 2 }, 1, now), null, '안 살 자리는 예전 채점');
  assert.match(read('app/js/market.js'), /if \(su && f\.price > 0\) su\.price = f\.price;/);
  assert.equal(U.SU.planMin, 20);
});

test('13 동시 보유 수에 맞춘 크기: 바닥 = min(평소 × minSizePct, max(2만, 자본 ÷ 동시 보유)) · 5천 원 최소 · 화면 글', () => {
  const cfg = { ...S.DEFAULT_SETTINGS, riskPerTradePct: 1, maxPositionPct: 30, minSizePct: 50, maxOpen: 30, maxTradesPerDay: 20, feePct: 0.04, slippagePct: 0.05 };
  const f0 = RK.floorKRW({ cfg: { ...cfg, maxOpen: 3 }, equity: 1e6, stopPct: 2 });
  assert.equal(Math.round(f0), 150000, '동시 보유 3개면 예전 그대로 (자본 ÷ 3 이 더 큼)');
  assert.equal(Math.round(RK.floorKRW({ cfg, equity: 1e6, stopPct: 2 })), 33333, '1,000,000 ÷ 30');
  assert.equal(RK.floorKRW({ cfg: { ...cfg, maxOpen: 200 }, equity: 1e6, stopPct: 2 }), RK.POS_MIN_KRW, '2만 원 밑으로 안 내림');
  const plan = { stop_price: 98, target_price: 104, size_pct: 100 };
  const a = RK.sizePlan({ price: 100, plan, atrPct: 1, cfg, equity: 1e6, cash: 40000 });
  assert.equal(a.reject, undefined, '현금 4만 원이면 작게 삼 (예전: 15만 원 못 채워 안 삼)'); assert.equal(a.krw, Math.floor(40000 * 0.995));
  const b = RK.sizePlan({ price: 100, plan, atrPct: 1, cfg, equity: 1e6, cash: 30000 });
  assert.match(b.reject, /최소 크기 33,334원/);
  assert.match(RK.fitNote(cfg, 1e6), /현금이 모자라면 33,333원까지 줄여 삼 \(동시 보유 30개 · 최소 20,000원\)/);
  assert.match(RK.fitNote({ ...cfg, maxTradesPerDay: 4 }, 1e6), /⚠ 하루 매수 4회 < 동시 보유 30개/);
  assert.equal(RK.cashNeed({ cfg, equity: 1e6, scalp: true }), RK.floorKRW({ cfg, equity: 1e6, stopPct: 1.2 }));
  assert.match(read('app/js/main.js'), /fitNote\(c, engine\.equity\?\.\(\) \|\| c\.capitalKRW\)/);
});

test('9 확신도 새 식: 겹친 📐 칸 빼고 승우 (확신 − 40)/40 · 그림자로 둘 다 남김 · 예전 식으로 판단 · 👻 비교 30줄↑ 못하지 않으면 자동으로 바꿈 (모드 따로)', () => {
  mem.clear(); U.RD.clear();
  const inp = { su: { id: 'pb', ev: 0, st: { w: 20 }, strength: 0 }, cnK: 5, ip: { P: 2, C: 1 }, ace: 65, mtf: 1 }; // 🔓 v228.44 ④ 기대 < 0 칸은 빠지므로 예전 식이 막는 예는 승률·세기 낮은 자리로
  const o = CG.confOf(inp), n = CG.confOf2(inp);
  assert.equal(n.parts.map(p => p.k).join(), 'cons,dain,ac2,mtf'); assert.ok(n.v > o.v, `${n.v} > ${o.v}`);
  assert.equal(n.v, Math.round((15 * 5 / 6 + 10 * 0.75 + 20 * 0.625 + 10 * 4 / 6) / 55 * 100));
  assert.deepEqual(CG.confMerge2({ parts: [{ k: 'ev', s: 1 }, { k: 'cons', s: 0.5 }, { k: 'ace', s: 1 }] }, { parts: [{ k: 'ac2', s: 0.5, w: 20 }] }).parts.map(p => p.k).sort(), ['ac2', 'cons']);
  // 엔진: 예전 식으로 막고 둘 다 남김
  const said = [], e = { cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', cgRescue: 'off', maxLossPct: 1.5, buyStrength: 'normal' }, scalpAuto: true, ui: { say: (a, t) => said.push(t) }, ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), ...V6.methods };
  const res = () => ({ market: 'KRW-A', name: '에이', pick: { market: 'KRW-A', su: inp.su }, plan: {}, board: [{ market: 'KRW-A', cnK: 5, mtf: 1 }], ip: { P: 2, C: 1 }, ace: { confidence: 65 } });
  const r = res(); assert.equal(e.v196Pre(r, 100), 'lowconf', '예전 식 ' + r.cfd.v);
  assert.deepEqual(r.cfd.vv, [o.v, n.v, 50]); assert.equal(r.cfd.nf, 0);
  const g = JSON.parse(localStorage.getItem('pt.cfGhost') || '[]'); assert.deepEqual(g[0].cfw, [o.v, n.v, 50]);
  // 비교
  const day = i => T0 + i * 86400e3;
  const gh = (k, pct, md = 'dry') => Array.from({ length: k }, (_, i) => ({ at: day(i % 9), md, cfw: [40, 60, 50], sim: pct + (i % 2 ? 0.05 : -0.05) }));
  const tr = (k, pct, v2 = 70) => Array.from({ length: k }, (_, i) => ({ mode: 'dry', pct, cfw: [60, v2, 50], opened: new Date(day(i)).toISOString() }));
  assert.match(CG.cg2Judge([], gh(29, 0.2), 'dry').why, /29\/30줄/);
  assert.equal(CG.cg2Judge([], gh(30, -0.1), 'dry').ok, false, '평균 마이너스');
  assert.equal(CG.cg2Judge(tr(10, 0.6), gh(30, 0.1), 'dry').ok, false, '산 거래보다 못함');
  assert.equal(CG.cg2Judge(tr(10, 0.6, 40), gh(30, 0.55), 'dry').ok, false, '새 식이 막을 거래가 더 좋음');
  assert.equal(CG.cg2Judge(tr(10, 0.15), gh(30, 0.2), 'dry').ok, true);
  assert.equal(CG.cg2Judge(tr(10, 0.15), gh(30, 0.2, 'live'), 'dry').a.n, 0, '모드 따로');
  assert.equal(CG.cg2Maybe(tr(10, 0.15), gh(29, 0.2), 'dry').changed, false); assert.equal(CG.cg2On('dry'), false);
  assert.match(CG.cg2Line('dry'), /그림자 비교 중 \(지금은 예전 식으로 판단 · 새 식만 통과시킨 그림자 29\/30줄\)/);
  assert.equal(CG.cg2Maybe(tr(10, 0.15), gh(30, 0.2), 'dry').changed, true); assert.equal(CG.cg2On('dry'), true); assert.equal(CG.cg2On('live'), false);
  assert.match(CG.cg2Line('dry'), /새 식 사용 중/);
  const r2 = res(); assert.equal(e.v196Pre(r2, 100), '', '바꾼 뒤엔 새 식으로 판단'); assert.equal(r2.cfd.v, n.v); assert.equal(r2.cfd.nf, 1);
  // 문턱 학습: 새 식 값으로 · 예전 식으로 배운 문턱은 안 씀
  assert.deepEqual(CG.cgRows([{ cfv: 55, pct: 1, cfw: [55, 61, 50], opened: '2026-12-01T00:00:00Z' }, { cfv: 55, pct: 1, opened: '2026-12-01T00:00:00Z' }], [], 'dry', true).map(r => r.cf), [61]);
  localStorage.setItem('pt.confGate', JSON.stringify({ thr: 55, n: 50, base: 50, mode: 'dry', f: 1 }));
  assert.equal(B.confTuned('normal', 'dry'), null, '예전 식 문턱');
  localStorage.setItem('pt.confGate', JSON.stringify({ thr: 55, n: 50, base: 50, mode: 'dry', f: 2 }));
  assert.equal(B.confTuned('normal', 'dry'), 55);
  assert.match(read('app/js/engine.js'), /cfv: p\.cfd\.v, \.\.\.\(p\.cfd\.vv \? \{ cfw: p\.cfd\.vv \} : \{\}\)/);
  assert.match(read('app/js/engine.js'), /cfv: pos\.cfv, \.\.\.\(pos\.cfw \? \{ cfw: pos\.cfw \} : \{\}\)/);
  assert.match(U.suCard({ mode: 'dry', style: 'scalp' }, [], []), /확신도 새 식 사용 중/, '📐 카드에 상태');
});

// ── 3차 ──────────────────────────────────────────────────────────────────
const { Engine } = await import('../../app/js/engine.js');
const ER = await import('../../app/js/engine-rules.js');
const SM = await import('../../app/js/sellmeet.js');
const W = await import('../../app/js/widescan.js');
const boLag = () => { const sp = boSpec(), c = sp.at(-1)[3]; sp.push(K(c, c * 1.0003, c * 0.999, c * 0.9995, 90)); return sp; };

test('12 늦게 본 자리: 1년 시험이 id@1·id@2 (앞 봉 자리 · 이번 봉엔 없음 · ±0.3% 안) 성적을 남김 · 살 때도 그 성적이 믿을 만하면 앞 봉 자리를 씀 · 신호 봉(bar)을 남김', async () => {
  const C = U.colsOf(bars([...osc(200, 100, 101), ...boSpec().slice(-60), ...osc(200, 102, 104), ...osc(100, 101, 102.5)]), 5);
  const r = await U.backtest(C, 0.18, { yieldEvery: 0 }), lag = Object.keys(r).filter(k => k.includes('@'));
  assert.ok(lag.length > 0); for (const k of lag) { const [id, L] = k.split('@'); assert.ok(U.SU_IDS.includes(id) && ['1', '2'].includes(L), k); assert.equal(r[k].length, 6); }
  const B5 = bars(boLag()), last = Date.parse(B5.at(-1).t + '+09:00'), at = last + 5 * 60e3;
  const no = U.liveSetup(B5, { at, rt: 0.18, st: coins5({ bo: [40, 26, 6, 10, 4] }), market: 'KRW-X' });
  assert.equal(no.id, null, '늦게 본 자리 성적이 없으면 안 씀 (예전처럼 이번 봉만)');
  const su = U.liveSetup(B5, { at, rt: 0.18, st: coins5({ bo: [40, 26, 6, 10, 4], 'bo@1': [40, 26, 8, 10, 2] }), market: 'KRW-X' });
  assert.equal(su.id, 'bo'); assert.equal(su.lag, 1); assert.match(su.why, /5분 전 봉/);
  assert.equal(su.ev, +(U.shrink(40, 8, 160, 32) - su.pen).toFixed(3), '늦게 산 경우 성적으로');
  const B4 = bars(boSpec()), l4 = Date.parse(B4.at(-1).t + '+09:00'), s4 = U.liveSetup(B4, { at: l4 + 5 * 60e3, rt: 0.18, st: coins5({ bo: [40, 26, 6, 10, 4] }), market: 'KRW-X' });
  assert.equal(s4.bar, su.bar, '같은 신호 봉 → 같은 표시'); assert.equal(s4.lag, undefined);
});

test('16 📐 자리로 산 보유: 목표가·20분 점검은 매도 회의 없이 자리 규칙 · 약한 신호(호가 쏠림·수익 반납)는 회의 안 함 · 센 일(급락·BTC·먼저 하락)만 회의 · 손으로 산 것·🐘 은 예전', async () => {
  assert.equal(SM.suCoded({ su: 'pb', scalp: true }), true);
  assert.equal(SM.suCoded({ su: 'pb', scalp: true, big4: {} }), false); assert.equal(SM.suCoded({ su: 'pb', scalp: true, mode: 'hand' }), false); assert.equal(SM.suCoded({ scalp: true }), false);
  const mk = () => { const said = [], sold = []; const e = { cfg: { mode: 'dry' }, st: { positions: [] }, sellBusy: new Set(), closing: new Set(), prices: {}, ui: { say: (w, t) => said.push(t), sellMeet() {} }, watchNote() {}, rideOn: () => false, sellMeetOn: () => { throw new Error('회의 열면 안 됨'); }, sellOrAsk: async (p, w, px) => sold.push([w, px]), save() {} }; return { e, said, sold }; };
  for (const sig of ['target', 'scalptime']) {
    const { e, said, sold } = mk(), pos = { id: 'a', name: '에이', su: 'bo', scalp: true, entry: 100, target: 102, stop: 99 };
    assert.equal(await Engine.prototype.sellMeeting.call(e, pos, sig, 102), null);
    assert.deepEqual(sold, [[sig, 102]]); assert.match(said[0], /📐 에이 .*자리 규칙대로 (익절|정리)합니다 \(1년 시험과 같은 매도 · 매도 회의 없음\)/); assert.equal(pos.xc, 'su');
  }
  { const { e, sold } = mk(); assert.equal(await Engine.prototype.sellMeeting.call(e, { id: 'b', su: 'bo', scalp: true, entry: 100, target: 102, stop: 99 }, '호가가 매도 쪽으로 크게 쏠림', 100, { type: 'book' }), null); assert.deepEqual(sold, [], '약한 신호 → 아무것도 안 함'); }
  { const { e } = mk(); await assert.rejects(Engine.prototype.sellMeeting.call(e, { id: 'c', su: 'bo', scalp: true, entry: 100, target: 102, stop: 99 }, '1분 만에 −2% 급락', 98, { type: 'dump' }), /회의 열면 안 됨/, '센 일은 예전처럼 회의로 감'); }
  const es = read('app/js/engine-sell.js'); assert.match(es, /if \(suCoded\(pos, this\.cfg\) && !SU_HARD\.includes\(s\.type\)\) return null;/, '20초 약한 신호 감시');
  assert.deepEqual([...SM.SU_HARD], ['dump', 'btc', 'lead']);
  assert.match(read('app/js/engine.js'), /\.\.\.\(pos\.xc \? \{ xc: pos\.xc \} : \{\}\)/, '어느 길로 팔았나 기록');
});

test('4 하루 손실: 어젯밤 들고 넘어온 평가손실은 날짜가 바뀔 때 값부터 셈 (startEquity 와 두 번 안 셈) · 판 몫도 뺌 · 시세를 몰랐으면 예전처럼', () => {
  const e = { cfg: { mode: 'dry', feePct: 0, capitalKRW: 1e6 }, prices: { 'KRW-A': 865 }, st: { cash: 0, positions: [{ id: 'a', market: 'KRW-A', qty: 100, entry: 1000, cost: 100000 }], day: { date: '2026-12-21', trades: 0, realized: 0 } }, ph: () => ({ kst: { date: '2026-12-22' } }), save() {} };
  for (const k of ['equity', 'unrealized', 'dayUnreal', 'dayCarry', 'rollDay']) e[k] = Engine.prototype[k].bind(e);
  assert.equal(e.unrealized(), -13500);
  e.rollDay(); assert.deepEqual(e.st.positions[0].dayPre, { d: '2026-12-22', v: -13500 });
  assert.equal(e.dayUnreal(), 0, '오늘 거래 0건 → 오늘 손실 0 (예전 −13,500)');
  e.prices['KRW-A'] = 855; assert.equal(e.dayUnreal(), -1000, '오늘 더 빠진 만큼만');
  e.dayCarry(e.st.positions[0], 0.5); e.st.day.realized += -7250; e.st.positions[0].qty = 50; e.st.positions[0].cost = 50000;
  assert.equal(e.st.day.realized + e.dayUnreal(), -1000, '절반 판 뒤에도 같음');
  const RKb = RK.entryBlock({ ph: { phase: 'trade' }, st: { kill: false, positions: [], day: { trades: 0, realized: -14500, carry: -13500, startEquity: 1e6, blocked: '' } }, cfg: { maxTradesPerDay: 9, maxOpen: 9, dailyLossPct: 2 }, equity: 1e6, unrealized: 13500 /* dayUnreal = 0 − 0 − carry(−13,500) */ });
  assert.equal(RKb, '', '어제 몫을 뺀 오늘 손실 −1,000 은 한도 안');
  const g = { ...e, prices: {}, st: { ...e.st, day: { date: '2026-12-21' }, positions: [{ id: 'b', market: 'KRW-B', qty: 1, entry: 1, cost: 1 }] } }; g.rollDay = Engine.prototype.rollDay.bind(g); g.equity = () => 0; g.rollDay();
  assert.equal(g.st.positions[0].dayPre, undefined, '시세 모르면 예전처럼 다 셈');
  const eng = read('app/js/engine.js');
  assert.equal((eng.match(/this\.st\.day\.realized \+ this\.dayUnreal\(\)/g) || []).length, 4); assert.match(eng, /unrealized: this\.dayUnreal\(\), market/);
  assert.match(read('app/js/engine-fast.js'), /this\.st\.day\.realized \+ this\.dayUnreal\(\)/);
});

test('6 체결 금액을 모르는 체결: 잔고로 맞춤 · −100% 로 안 적음 (시장가 매도 체결 목록이 비어도)', async () => {
  const cfg = { ...S.DEFAULT_SETTINGS, mode: 'live', limitBuy: false, feePct: 0.04 };
  const st = { positions: [], orderIntents: [] }, coin = { v: 10 }, krw = { v: 0 };
  const api = { accounts: async () => [{ currency: 'A', balance: String(coin.v) }, { currency: 'KRW', balance: String(krw.v) }], sellMarket: async () => { coin.v = 0; krw.v = 14994; return { uuid: 'u1' }; }, order: async () => ({ state: 'done', executed_volume: '10', price: null, ord_type: 'market', trades: [] }) };
  const b = new Broker(api, cfg, { state: () => st, save: () => {} });
  const f = await b.sell(st, { id: 'p', market: 'KRW-A', qty: 10, mode: 'live' }, 1500, 'stop');
  assert.ok(f.recon && f.qty === 10 && Math.abs(f.proceeds - 14994) < 1e-6, JSON.stringify(f));
  assert.match(read('app/js/broker.js'), /if \(f\.vol > 0 && !\(f\.funds > 0\)\) throw unk\(new Error\('체결 금액을 못 읽음'\)\);/);
  assert.match(read('app/js/engine.js'), /매도 체결 금액을 못 읽어 지금 시세로 적어요 \(−100%로 적지 않게\)/, '엔진 안전망');
});

test('📦 3차 작은 개선: 5분봉 먼저 · 자리 6번 중 2번 · 새 자리면 변화 없음/다시 안 보기로 안 건너뜀 · 깊게 볼 30개 중 15개는 거래대금 순 · 적은 표본 승률 줄여 봄 · 1.2%보다 먼 무효선은 안 삼 · 찌꺼기 매수 막음', async () => {
  assert.match(read('app/js/chartcache.js'), /x\.u === 5 \? 1 : 2/);
  // 새 자리
  const p = (m, px, su) => ({ market: m, ticker: { price: px }, f: { atrPct: 1 }, ...(su ? { su } : {}) });
  const prev = { at: Date.now(), decision: 'HOLD', picks: ER.meetPicks([p('KRW-A', 100, { id: 'bo', bar: 1 }), p('KRW-B', 100)]) };
  assert.equal(prev.picks[0].su, 'bo@1');
  assert.equal(ER.unchanged(prev, { picks: [p('KRW-A', 100.1, { id: 'bo', bar: 1 }), p('KRW-B', 100)] }, 15), true, '같은 자리 같은 봉');
  assert.equal(ER.unchanged(prev, { picks: [p('KRW-A', 100.1, { id: 'bo', bar: 1 }), p('KRW-B', 100, { id: 'pb', bar: 2 })] }, 15), false, '새 자리 → 회의');
  const rec = { 'KRW-A': { at: Date.now(), px: 100, atr: 1, pass: false, su: 'bo@1' } };
  assert.equal(ER.recentlyNo(rec, p('KRW-A', 100.1, { id: 'bo', bar: 1 })), true);
  assert.equal(ER.recentlyNo(rec, p('KRW-A', 100.1, { id: 'bo', bar: 7 })), false, '새 신호 봉 → 다시 봄');
  assert.equal(ER.recentlyNo({ 'KRW-A': { ...rec['KRW-A'], su: undefined } }, p('KRW-A', 100.1)), true);
  // 깊게 볼 코인: 점수 순 15 + 거래대금 순 15
  const T = Array.from({ length: 100 }, (_, i) => ({ market: `KRW-C${i}`, trade_price: 100, acc_trade_price_24h: (100 - i) * 1e9 }));
  const hv = Object.fromEntries(T.map((t, i) => [t.market, i >= 50 ? 1e12 - i : 1])); // 뒤쪽 50개만 돈 몰림·움직임
  const s = W.stage1(T, { hourValue: hv, px15: Object.fromEntries(T.slice(50).map(t => [t.market, 95])) });
  assert.equal(s.pool.length, 30); assert.equal(s.pool.filter(m => +m.slice(5) >= 50).length, 15, '움직인 코인은 15개까지'); assert.ok(s.pool.includes('KRW-C0') && s.pool.includes('KRW-C14'), '나머지 15개는 거래대금 큰 순');
  // 승률 줄여 봄
  assert.deepEqual(U.stWin({ coin: { n: 2, w: 100, m: 1 }, all: { n: 300, w: 50 } }), { n: 2, w: 55, m: 1, wS: 1 }, '1~3번짜리 100% 를 그대로 안 씀');
  assert.equal(U.stWin({ coin: { n: 25, w: 80 }, all: { n: 300, w: 50 } }).w, 80); assert.equal(U.stWin({ coin: { n: 0 }, all: { n: 9, w: 40 } }).w, 40);
  // 1.2% 보다 먼 무효선
  assert.equal(U.SU.skipWide, true);
  assert.equal(U.planOf(100, { stop: 98.6 }, 103, 0.2, 0.18, 2, 2).far, true, '1.4% → 잘라서 지지 위 1.2%에 걸지 않고 안 삼');
  const q = U.planOf(100, { stop: 98.6, stopAlt: 99 }, 103, 0.2, 0.18, 2, 2); assert.equal(q.far, undefined); assert.equal(q.stopUse, 99, '슈퍼트렌드 선이 1.2% 안이면 그걸로');
  assert.equal(U.suCapOf({ maxLossPct: 2 }), 1.2); assert.equal(U.suCapOf({ maxLossPct: 1 }), 1);
  // 찌꺼기 매수
  const BR = await import('../../app/js/broker.js'); assert.deepEqual(BR.BUY_DUST, { minKRW: 6000, topKRW: 7000 });
  let ob = 0; const bought = [];
  const api = { orderbook: async () => [{ orderbook_units: [ob++ ? { bid_price: 101.9, ask_price: 102 } : { bid_price: 100, ask_price: 100.1 }] }], buyLimit: async () => ({ uuid: 'L' }), cancel: async () => ({}),
    buyMarketKRW: async (m, k) => { bought.push(k); return { uuid: 'M' }; },
    order: async u => (u === 'L' ? { state: 'cancel', ord_type: 'limit', price: '100', executed_volume: '30', paid_fee: '1.2' } : { state: 'done', ord_type: 'price', trades: [{ volume: String(bought[0] / 102), funds: String(bought[0]) }], paid_fee: '1' }) };
  const bk = new BR.Broker(api, { ...S.DEFAULT_SETTINGS, mode: 'live', feePct: 0.04, approvalMaxMovePct: 0.7 });
  const r = await bk._makerBuy('KRW-A', 20000, null, {}, { T: 1, skip: false }, 100);
  assert.deepEqual(bought, [5000], '3,001원어치만 사진 채 값이 움직임 → 팔 수 있게 최소 주문(5천 원)만 마저 삼 (예전: 3천 원 찌꺼기로 끝)'); assert.ok(r.cost > 6000, String(r.cost));
});

// ── 검토 뒤 고침 (F1~F8) ─────────────────────────────────────────────────
test('F1 찌꺼기 마저 사기가 거절돼도 남은 돈 전부를 움직인 값에 사지 않음', async () => {
  const BR = await import('../../app/js/broker.js');
  let ob = 0; const bought = [], lim = [];
  const api = { orderbook: async () => [{ orderbook_units: [ob++ ? { bid_price: 101.9, ask_price: 102 } : { bid_price: 100, ask_price: 100.1 }] }],
    buyLimit: async (m, p, v) => { lim.push(p); return { uuid: 'L' }; }, cancel: async () => ({}),
    buyMarketKRW: async (m, k) => { bought.push(k); throw Object.assign(new Error('거절'), { status: 400 }); },
    order: async () => ({ state: 'cancel', ord_type: 'limit', price: '100', executed_volume: '55', paid_fee: '2.2' }) };
  const bk = new BR.Broker(api, { ...S.DEFAULT_SETTINGS, mode: 'live', feePct: 0.04, approvalMaxMovePct: 0.7 });
  const r = await bk._makerBuy('KRW-A', 200000, null, {}, { T: 1, skip: false }, 100);
  assert.deepEqual(bought, [5000], '마저 사기 한 번만'); assert.deepEqual(lim, [100], '매도호가 지정가로 남은 돈을 안 삼');
  assert.equal(r.qty, 55); assert.ok(r.cost < 6000, String(r.cost));
});

test('F2 확신도 새 식 바꿈: t ≥ 1.5 · 10줄 늘 때만 다시 판정 · 바꾼 뒤 실제 성적 나쁘면 되돌림', () => {
  mem.clear();
  const day = i => T0 + i * 86400e3;
  const gh = (k, f) => Array.from({ length: k }, (_, i) => ({ at: day(i % 9) + i, md: 'dry', cfw: [40, 60, 50], sim: f(i) }));
  const noisy = gh(30, i => (i % 2 ? 1.0 : -0.96)); // 평균 +0.02 · 큰 흔들림
  const j = CG.cg2Judge([], noisy, 'dry'); assert.equal(j.ok, false); assert.match(j.why, /운일 수 있음/);
  assert.equal(CG.cg2Maybe([], noisy, 'dry', T0).changed, false);
  // 9줄 더 늘어도 다시 판정 안 함 (좋은 줄이어도)
  const more = [...noisy, ...gh(9, () => 0.5).map(g => ({ ...g, at: g.at + 1e6 }))];
  assert.equal(CG.cg2Maybe([], more, 'dry', T0 + 1).changed, false); assert.equal(CG.cg2All().dry.a.n, 30, '판정 안 함');
  const good = gh(40, i => 0.3 + (i % 2 ? 0.05 : -0.05));
  assert.equal(CG.cg2Maybe([], good, 'dry', T0 + 2).changed, true); assert.equal(CG.cg2On('dry'), true);
  // 바꾼 뒤: 새 식만 통과시켜 산 거래가 나쁨 → 되돌림
  const tr = (k, pct) => Array.from({ length: k }, (_, i) => ({ mode: 'dry', pct: pct + (i % 2 ? 0.05 : -0.05), cfw: [40, 60, 50], opened: new Date(T0 + 3 + 60e3 * (i + 1)).toISOString() }));
  assert.equal(CG.cg2Maybe(tr(19, -0.4), good, 'dry', T0 + 3).changed, false, '19건은 아직');
  const r = CG.cg2Maybe(tr(20, -0.4), good, 'dry', day(20)); assert.equal(r.changed, true); assert.equal(r.on, false); assert.equal(CG.cg2On('dry'), false);
  assert.match(CG.cg2Line('dry'), /예전 식으로 되돌림/);
  // 되돌린 뒤엔 그 뒤 줄로만 다시 셈 (예전 좋은 그림자로 바로 다시 안 바꿈)
  assert.equal(CG.cg2Maybe([], good, 'dry', day(21)).changed, false); assert.equal(CG.cg2On('dry'), false);
  assert.equal(CG.cg2Back(tr(20, 0.2), 'dry', 0).back, false);
});

test('F3 새 식 칸이 모자라면(다인·차트 방향 없음) 관문을 끄지 않고 예전 식으로 · 그림자 기록도 그 값', () => {
  mem.clear(); U.RD.clear();
  const inp = { su: { id: 'pb', ev: -0.2, st: { w: 40 }, strength: 0.3 }, cnK: 5, ace: 65 };
  assert.equal(CG.cgReady(CG.confOf2(inp)), false); assert.equal(CG.cgReady(CG.confOf(inp)), true);
  const o = CG.confOf(inp);
  localStorage.setItem('pt.confGate2', JSON.stringify({ dry: { on: true, at: T0 } }));
  const said = [], e = { cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', cgRescue: 'off', maxLossPct: 1.5, buyStrength: 'normal' }, scalpAuto: true, ui: { say: (a, t) => said.push(t) }, ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), ...V6.methods };
  const r = { market: 'KRW-A', name: '에이', pick: { market: 'KRW-A', su: inp.su }, plan: {}, board: [{ market: 'KRW-A', cnK: 5 }], ace: { confidence: 65 } };
  assert.equal(e.v196Pre(r, 100), 'lowconf', '새 식 사용 중이어도 칸이 모자라면 예전 식으로 막음 (예전엔 통째로 통과)');
  assert.deepEqual(r.cfd.vv, [o.v, o.v, 50]); assert.equal(r.cfd.v, o.v);
  const g = JSON.parse(localStorage.getItem('pt.cfGhost') || '[]'); assert.equal(CG.cg2Judge([], g, 'dry').a.n, 0, '새 식만 통과로 세지 않음');
});

test('F4 호가 차이: 볼 코인인데 호가를 못 받았으면 한 번 더 받음 · 끝내 모르는 얇은 코인(1억 미만)은 0.25% (0 아님)', () => {
  M._resetSpreads();
  assert.equal(M.spreadCost({}, 'KRW-A', Date.now(), true), 0.25); assert.equal(M.spreadCost({}, 'KRW-A', Date.now(), false), 0);
  M.spreadSeen('KRW-A', 0.07, 1000); assert.equal(M.spreadCost({}, 'KRW-A', 2000, true), 0.07, '최근 값이 있으면 그 값');
  const src = read('app/js/market.js');
  assert.match(src, /const miss = pool\.filter\(m => !Number\.isFinite\(spreads\[m\]\)\)/);
  assert.match(src, /spreadCost\(spreads, m, Date\.now\(\), !\(\+byM\[m\]\?\.acc_trade_price_24h >= MIN_VALUE_KRW\)\)/);
});

test('F4 기대 수익: 기준선(아무 데서나 샀다면)이 +0.1%보다 크면 넘는 만큼 절반은 뺌 (시장 오른 몫)', () => {
  const st = coins5({ bo: [40, 26, 6, 10, 4] });
  const big = { coins: Object.fromEntries(Object.entries(st.coins).map(([k, c]) => [k, { ...c, u5: { ...c.u5, bo: [100, 70, 60, 8, 3], _b: [100, 55, 30, 8, 3] } }])) };
  const e = U.evStat(big, 'KRW-X', 'bo');
  assert.ok(e.raw > e.base && e.base > 0.1, `${e.raw} ${e.base}`);
  assert.ok(Math.abs(e.m - (e.raw - (e.base - 0.1) / 2)) < 0.0015, `${e.m}`); assert.ok(e.m < e.raw);
  assert.equal(U.SU.baseFree, 0.1);
});

test('F6 유령 채점 5분봉: 1분봉 5개씩이 아니라 시각으로 5분씩 · 빈 5분은 앞 종가 · 끝 칸은 다 찼을 때만', () => {
  const m1 = mins => mins.map(i => ({ t: kst(T0 + i * 60e3), open: 100 + i, high: 101 + i, low: 99 + i, close: 100.5 + i }));
  const r = A.bars5From(m1([0, 1, 2, 3, 4, 5, 7, 16, 17, 18, 19, 20]), T0);
  assert.equal(r.length, 4, '0~4 · 5~9 · (빈 10~14) · 15~19 · 20 은 아직');
  assert.equal(r[1].close, 107.5); assert.deepEqual(r[2], { open: 107.5, high: 107.5, low: 107.5, close: 107.5 }); assert.equal(r[3].open, 116);
  assert.equal(A.bars5From(m1([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), T0).length, 2, '빈 분 없으면 예전과 같음');
});

test('F7 📐 자리 보유는 🏃 들고 가기를 골랐어도 목표가에서 익절 (1년 시험 규칙) · 자리 아닌 보유는 그대로 들고 감', async () => {
  const mk = () => { const said = [], sold = [], rode = []; const e = { cfg: { mode: 'dry' }, st: { positions: [] }, sellBusy: new Set(), closing: new Set(), prices: {}, ui: { say: (w, t) => said.push(t), sellMeet() {} }, watchNote() {}, rideOn: () => true, rideAtTarget: (p, px) => { rode.push(px); return 'ride'; }, sellMeetOn: () => false, sellOrAsk: async (p, w, px) => sold.push([w, px]), save() {} }; return { e, said, sold, rode }; };
  { const { e, sold, rode } = mk(); await Engine.prototype.sellMeeting.call(e, { id: 'a', name: '에이', su: 'bo', scalp: true, entry: 100, target: 102, stop: 99 }, 'target', 102); assert.deepEqual(rode, []); assert.deepEqual(sold, [['target', 102]]); }
  { const { e, sold, rode } = mk(); assert.equal(await Engine.prototype.sellMeeting.call(e, { id: 'b', name: '비', scalp: true, entry: 100, target: 102, stop: 99 }, 'target', 102), 'ride'); assert.deepEqual(rode, [102]); assert.deepEqual(sold, []); }
});

test('F8 손실 한도 1.5 비움: 대표님이 직접 정했을 수도 있어 한 번 알려 드림', () => {
  const ls = new Map(), L = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ maxLossPct: 1.5 })); S.lossNull(L);
  assert.equal(JSON.parse(ls.get('pt.settings')).lossNullSay, 1);
  ls.set('pt.settings', JSON.stringify({ maxLossPct: 2.2 })); S.lossNull(L); assert.equal(JSON.parse(ls.get('pt.settings')).lossNullSay, undefined);
  assert.match(read('app/js/main.js'), /if \(engine\.cfg\?\.lossNullSay\) \{ ui\.say\('GUARD', '🛑 손실 한도 칸에 남아 있던 1\.5%/);
});
