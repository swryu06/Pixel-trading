// 🔧 v199 분석 결과 1차 (계산 고침): 1 호가 차이 · 2 손실 한도 1.5 · 7 기대 수익 · 8 나쁜 자리 감점 잼 · 10 빈자리 · 11 회의 문턱 · 14 실제 계획으로 채점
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
  assert.deepEqual(got.map(x => x.market), ['F', 'L', 'K']);
  assert.deepEqual(U.suPick([neg], [neg], 5, 0.08), [], '빈자리는 비워 둠 → 회의 안 함');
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
  assert.equal(U.suGrade(su, 100, 0.2, { ...cfg, chartScalp: 'off' }, 1, now), null); assert.equal(U.suGrade({ ...su, at: now - 20 * 60e3 }, 100, 0.2, cfg, 1, now), null, '신선하지 않으면 예전');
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
  assert.match(read('app/README.md'), /## 🔧 v199 \(분석 결과 전부 고침\)/); assert.match(read('app/README.md'), /### 1차: 계산 고침/);
});
