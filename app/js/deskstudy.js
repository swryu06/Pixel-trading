// 🎓 v215 유진 공부 순환 (코드 · AI 0원 · 새 주소 0 · 순수 함수)
//  ① 📚 기술 시험대: 아직 실전에 안 쓰는 후보 = 새 필터 4개 + 유진 5분 봉 기술 10개의 변형 3개씩(최대 30개)
//     🧭 1시간·4시간 추세 (닫힌 봉만 · 둘 다 내림이면 롱 막음) · 🌦 장세 판별 (ADX + 볼린저 밴드폭 백분위 · 15분/1시간 → 추세장·횡보장·급락장 · 횡보장엔 A 돌파 가족 · 급락장엔 E 눌림 가족 안 씀)
//     🎈 따로 노는 펌핑 (빗썸만 10분 +1%↑ · 업비트·바이낸스는 그 30% 도 못 따라옴 · 이미 받는 선행 감시 자료만) · 🔊 거래대금 확인 (신호 봉 거래대금 < 제 앞 48봉 가운데값이면 안 셈)
//     변형: s5 (세기 ≥ 0.5) · s7 (세기 ≥ 0.7) · tu (1시간 추세 오름일 때만) — 모두 실전에서 그 신호로 바로 확인되는 조건
//  ② 📝 엿보기 없는 시험: 배우기 = 그보다 옛 21일 · 시험 = 최근 7일 (배우기에 절대 안 씀 · 배우기 거래는 시험 시작 전에 끝난 것만)
//     필터: 배우기에서 기대 > 0 인 (코인·기술) 신호 묶음(없으면 전체)을 시험 구간에서 필터 있음/없음으로 비교
//       통과 = 남긴 신호 평균(비용 뺌) > 전체 평균 · 짝 차이(뺀 신호는 −수익, 남긴 신호는 0) t ≥ 3 그리고 남긴 vs 뺀 차이 t ≥ 3 (t 는 1시간 묶음 · 여러 개 시험 보정) · 🧪 운 거르기 ok · 신호가 절반 넘게 줄면 평균이 0.15%p↑ 좋아질 때만
//       (🎈 펌핑 필터는 과거 해외 시세가 없어서 데스크 그림자 줄(신호 때 적은 표시)로 같은 방식 시험)
//     변형·기술: 배우기 평균 > 0 → 시험 평균 > 0 · t(1시간 묶음) ≥ 3 · 🧪 ok → 합격 (한 번에 최대 2개 · 반무게 이상 변형 최대 3개) · 코인마다 전체 쪽으로 줄인 시험 기대(k=20) > 0 인 코인에서만 씀
//  ③ 승급: 합격 → 🌗 반무게 (가족 표 0.5 · 변형 표 합은 가족마다 최대 0.5 → 변형만으로는 가족을 못 켬 → 순위 점수도 ×0.5)
//     변형 표는 원래 기술이 그 코인에서 검증 통과·잠금 안이고 그 코인 시험 줄이 있을 때만 (검증 뒷문 없음)
//     필터 반무게 = '더 엄격' (추세·펌핑: 가족 하나 더 필요 · 장세·거래대금: 걸린 표를 0.5 로) · 온무게 = 막음/뺌
//     변형: 실전 20번 t ≥ 1 → 🟢 온무게 · 합계 < 0 → 🪑 벤치 · 필터: 실전 성적으로 못 잼 → 시험 2번 연속 합격이면 🟢
//     매주 다시 시험 (떨어지면 벤치 · 벤치는 2번 연속 합격해야 반무게) · 🎈 온무게가 1주 넘게 판정 못 하면 반무게로
//  ④ 🔁 매매 오답노트: 산 때 적어 둔 작은 표시(추세·장세·거래대금·펌핑·늦은 정도·호가 차이) + 판 뒤 20분(꼬리 손절)으로 원인 분류
//     (기술, 원인) 8번↑ 합계 < 0 → 그 원인 자리에서 그 기술 표 ×0.5 · 그 뒤 8번 합계 ≥ 0 이면 되돌림
//  손절·하루 손실·브레이커·거부권·잠금·block·호가/벽 관문·늦은 추격·codeBuy·lastNoOf 는 하나도 안 풂 (이 파일은 표를 더하거나 빼기만)
import { prepTf, deskPrep, detect, btTrade, DTP, DT_BY, DT_BAR } from './desktech.js';
import { DK as DK2, DK_COST } from './desktech2.js';
import { statA, aggSum, verdict } from './robust.js';
import { DX } from './desktechx.js';

const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const stOf = xs => statA(aggSum(xs.map(x => [1, x, x * x])));
// 🔧 v215 검사: 같은 1시간 거래는 서로 같이 움직이므로 1시간 평균 하나로 묶어 t 를 냄 (부풀림 막기)
export function stHr(rows = [], f = x => x.r) {
  const by = new Map(); for (const x of rows) { const k = Math.floor(x.t / 3600e3), v = f(x); if (!fin(v)) continue; const a = by.get(k) || [0, 0]; a[0] += v; a[1]++; by.set(k, a); }
  return stOf([...by.values()].map(([s, n]) => s / n));
}

export const SB = Object.freeze({
  examDays: 7, learnDays: 21, sliceMs: 30, pauseMs: 3000, tMin: 3, passMax: 2, varLiveMax: 3, liveT: 1, cutMax: 0.5, bigImp: 0.15, k: 20, minExam: 12,
  halfN: 20, varFamMax: 0.5, reexamMs: 7 * 86400e3, runMs: 20 * 3600e3, autoN: 8, autoK: 0.5, volN: 48,
  wickMs: 20 * 60e3, lateP: 0.25, spMax: 0.15, slipMax: 0.1, decUp: 1.0, decK: 0.3, decWin: 10 * 60e3,
  rg: Object.freeze({ adxT: 25, adxR: 20, bwP: 0.35, bwN: 100, crash: -2.5, crashAdx: -1 }),
  vt: DX.vt, maxVar: 30, key: 'deskStudy', autKeep: 400, dayKeep: 14, coinMax: 15, // 🎯 v226.24 고침: 하루 시험대 코인 수 = 유진 감시 코인 15개 (예전 14)
});

// ── 후보 목록 ──────────────────────────────────────────────────────────────
export const SB_FILTERS = Object.freeze([
  Object.freeze({ id: 'f_tr', kind: 'filter', emoji: '🧭', ko: '1시간·4시간 추세 필터' }),
  Object.freeze({ id: 'f_rg', kind: 'filter', emoji: '🌦', ko: '장세 판별 필터' }),
  Object.freeze({ id: 'f_dc', kind: 'filter', emoji: '🎈', ko: '따로 노는 펌핑 필터' }),
  Object.freeze({ id: 'f_vol', kind: 'filter', emoji: '🔊', ko: '거래대금 확인 필터' }),
]);
export const SB_VKO = Object.freeze({ s5: '세기 0.5↑', s7: '세기 0.7↑', tu: '1시간 오름만' });
export const SB_TECH5 = Object.freeze(DT_BAR.filter(id => DT_BY[id]?.tf === '5m')); // 1분 기술은 받아 둔 1분봉이 10시간뿐이라 7일 시험을 못 함
export const SB_VARS = Object.freeze(SB_TECH5.flatMap(t => Object.keys(SB_VKO).map(k => Object.freeze({ id: `v_${t}_${k}`, kind: 'var', tech: t, vk: k, emoji: DT_BY[t].emoji, ko: `${DT_BY[t].ko} (${SB_VKO[k]})`, family: DT_BY[t].family }))).slice(0, SB.maxVar));
export const SB_ITEMS = Object.freeze([...SB_FILTERS, ...SB_VARS]);
export const SB_BY = Object.freeze(Object.fromEntries(SB_ITEMS.map(x => [x.id, x])));
export const REG_BLOCK = Object.freeze({ 횡보장: Object.freeze(['A']), 급락장: Object.freeze(['E']) });
export const VAR_HIT = Object.freeze({ s5: x => x.st >= 0.5, s7: x => x.st >= 0.7, tu: x => x.tr1 === 'u' });
// 필터가 '걸림'(그 신호를 빼야 함)인가: 거래·신호 줄 x → bool
export const FILTER_HIT = Object.freeze({
  f_tr: x => x.tr === 'dd',
  f_rg: x => !!x.fam && (REG_BLOCK[x.rg] || []).includes(x.fam),
  f_dc: x => x.dc === 1,
  f_vol: x => x.lv === 1,
});

// ── 봉 묶기 (닫힌 봉만) ────────────────────────────────────────────────────
// S: { n, t(분 · 봉 시작), o, h, l, c, v, u } → uOut 분 봉 (uOut 경계 · 마지막 작은 봉까지 있고 80%↑ 찬 묶음만)
export function aggCols(S, uOut) {
  const u = S?.u || 5; if (!S?.n || uOut % u) return { n: 0, t: new Float64Array(0), o: new Float64Array(0), h: new Float64Array(0), l: new Float64Array(0), c: new Float64Array(0), v: new Float64Array(0), u: uOut };
  if (uOut === u) return S;
  const k = uOut / u, T = [], O = [], H = [], L = [], C = [], V = [];
  let g = null, o = 0, h = 0, l = 0, c = 0, v = 0, cnt = 0, lastT = 0;
  const flush = () => { if (g != null && cnt >= Math.ceil(k * 0.8) && lastT + u === g * uOut + uOut) { T.push(g * uOut); O.push(o); H.push(h); L.push(l); C.push(c); V.push(v); } };
  for (let i = 0; i < S.n; i++) {
    const t = +S.t[i], gi = Math.floor(t / uOut);
    if (gi !== g) { flush(); g = gi; o = S.o[i]; h = S.h[i]; l = S.l[i]; v = 0; cnt = 0; }
    if (S.h[i] > h) h = S.h[i]; if (S.l[i] < l) l = S.l[i]; c = S.c[i]; v += S.v[i] || 0; cnt++; lastT = t;
  }
  flush();
  const F = a => Float64Array.from(a);
  return { n: T.length, t: F(T), o: F(O), h: F(H), l: F(L), c: F(C), v: F(V), u: uOut };
}
// 끝 시각 E(분)까지 닫힌 봉 번호 (t + u ≤ E) · 없으면 −1
export function closedIdx(S, E) { let lo = 0, hi = (S?.n || 0) - 1, r = -1; while (lo <= hi) { const md = (lo + hi) >> 1; if (S.t[md] + S.u <= E) { r = md; lo = md + 1; } else hi = md - 1; } return r; }

// ── 추세 · 장세 ────────────────────────────────────────────────────────────
// 'u' 오름 (종가 > EMA20 > EMA50) · 'd' 내림 (종가 < EMA20 < EMA50) · 'f' 옆 · null 모름 (50봉 전)
export function trendAt(S, I, j) {
  if (!(j >= 50) || !I) return null;
  const c = S.c[j], a = I.e20[j], b = I.e50[j];
  return c > a && a > b ? 'u' : c < a && a < b ? 'd' : 'f';
}
// 밴드폭 백분위 (앞 bwN 봉 안에서 지금 밴드폭이 몇 % 자리) · 0~1
export function bwPctAt(I, j, N = SB.rg.bwN) {
  const bw = k => (I.mid[k] > 0 && fin(I.bbU[k]) ? (I.bbU[k] - I.bbL[k]) / I.mid[k] : NaN), x = bw(j);
  if (!fin(x)) return null;
  let lo = 0, n = 0; for (let k = Math.max(0, j - N); k < j; k++) { const y = bw(k); if (fin(y)) { n++; if (y < x) lo++; } }
  return n >= 20 ? lo / n : null;
}
// 장세: 1시간 기준 (15분은 횡보 확인) → '급락장' | '추세장' | '횡보장' | '보통' | null
export function regimeAt(S1, I1, j, S15 = null, I15 = null, k = -1, R = SB.rg) {
  if (!(j >= 30) || !I1 || !fin(I1.adx[j])) return null;
  const adx = I1.adx[j], ret6 = j >= 6 ? (S1.c[j] / S1.c[j - 6] - 1) * 100 : 0;
  if (ret6 <= R.crash || (adx >= R.adxT && I1.mdi[j] > I1.pdi[j] && ret6 < R.crashAdx)) return '급락장';
  if (adx >= R.adxT) return '추세장';
  const bp = bwPctAt(I1, j), a15 = I15 && k >= 30 ? I15.adx[k] : null;
  if (adx < R.adxR && bp != null && bp <= R.bwP && !(fin(a15) && a15 >= R.adxR)) return '횡보장';
  return '보통';
}
// 거래대금 약함: 봉 i 거래대금 < 앞 N 봉 가운데값 → 1 · 모름 null
export function lowVolAt(S, i, N = SB.volN) {
  if (!(i >= 10) || !S?.v) return null;
  const xs = []; for (let k = Math.max(0, i - N); k < i; k++) if (S.v[k] > 0) xs.push(S.v[k]);
  const m = med(xs); return m > 0 ? (S.v[i] < m ? 1 : 0) : null;
}
// 바탕 봉(5분 또는 15분) → 문맥 계산기: at(E 분) → { tr1, tr4, tr, rg }
export function ctxBuilder(Sb) { const g = ctxGen(Sb); let r; do { r = g.next(); } while (!r.done); return r.value; }
// 같은 계산을 걸음으로 나눔 (시험대 조각이 30ms 를 넘지 않게 · prepTf 마다 쉼)
export function* ctxGen(Sb) {
  const H1 = aggCols(Sb, 60), H4 = aggCols(Sb, 240), M15 = Sb?.u === 15 ? Sb : aggCols(Sb, 15);
  yield 'agg';
  const I1 = H1.n >= 60 ? prepTf(H1) : null; yield 'h1';
  const I4 = H4.n >= 60 ? prepTf(H4) : null; yield 'h4';
  const I15 = M15.n >= 60 ? prepTf(M15) : null;
  return E => {
    const j1 = closedIdx(H1, E), j4 = closedIdx(H4, E), k = closedIdx(M15, E);
    const tr1 = I1 && j1 >= 0 ? trendAt(H1, I1, j1) : null, tr4 = I4 && j4 >= 0 ? trendAt(H4, I4, j4) : null;
    return { tr1, tr4, tr: tr1 && tr4 ? (tr1 === 'd' && tr4 === 'd' ? 'dd' : tr1 + tr4) : null, rg: I1 && j1 >= 0 ? regimeAt(H1, I1, j1, M15, I15, k) : null };
  };
}

// ── 🎈 따로 노는 펌핑 (선행 감시 자료 h: [{ at, up:{m:px}, bt:{m:px} }]) ─────
//  1 = 빗썸 10분 +1%↑ 인데 해외(업비트·바이낸스)가 그 30% 도 못 따라옴 (자료가 있는 곳 모두) · 0 = 같이 움직임/안 오름 · null 모름
export function decoupledOf(srcs = [], m, now = Date.now(), P = SB) {
  let seen = 0, dec = 0;
  for (const h of srcs || []) {
    const pts = (h || []).filter(x => x && now - x.at <= P.decWin && x.at <= now + 1e3 && x.up?.[m] > 0 && x.bt?.[m] > 0);
    if (pts.length < 3 || now - pts.at(-1).at > 60e3) continue;
    let lo = pts[0]; for (const x of pts) if (x.bt[m] < lo.bt[m]) lo = x;
    const last = pts.at(-1), bt = (last.bt[m] / lo.bt[m] - 1) * 100, mv = (last.up[m] / lo.up[m] - 1) * 100;
    seen++; if (bt >= P.decUp && mv < bt * P.decK) dec++;
  }
  return seen ? (dec === seen ? 1 : 0) : null;
}

// ── ① 시험대 돌리기 (시간 나눠 돌리는 생성기 · 엿보기 없음) ─────────────────
//  coins: { m: { S5 (5분 열 · 분 시각), S15? (있으면 문맥용), cost } } · now(ms)
//  → 거래 줄 [{ m, id, fam, t(ms 신호 봉 시작), r(비용 뺀 %), st, ex(1 시험 | 0 배우기), tr1, tr4, tr, rg, lv }]
//  배우기 = 시험 시작 전에 끝난 거래만 · 시험 시작 걸친 거래는 버림
export function* benchGen(coins = {}, { now = Date.now(), examDays = SB.examDays, learnDays = SB.learnDays, ids = SB_TECH5, holdMin = DK2.holdMin, every = 300 } = {}) {
  const exFrom = now - examDays * 86400e3, lnFrom = exFrom - learnDays * 86400e3, out = [];
  for (const [m, x] of Object.entries(coins || {})) {
    const S0 = x?.S5; if (!S0?.n) continue;
    // 계산 줄이기: 배우기 시작 400봉 전부터만 (지표는 그 봉까지만 보므로 값이 같음 · 400봉이면 SMA200 다 참)
    let a = 0; const need = Math.floor(lnFrom / 60e3) - (DTP.warm200 + 10) * 5; while (a < S0.n && S0.t[a] < need) a++;
    const cut = k => (S0[k]?.slice ? S0[k].slice(a) : S0[k]); // 복사 (원본 큰 버퍼를 놓아 줌)
    const S = a ? { n: S0.n - a, t: cut('t'), o: cut('o'), h: cut('h'), l: cut('l'), c: cut('c'), v: cut('v'), u: 5 } : { ...S0, u: 5 };
    // 아직 닫히지 않은 봉은 버림 (now 까지)
    let n = S.n; while (n > 0 && (S.t[n - 1] + 5) * 60e3 > now) n--;
    if (n < DTP.warm200 + 50) continue;
    const S5 = n === S.n ? S : { n, t: S.t.subarray(0, n), o: S.o.subarray(0, n), h: S.h.subarray(0, n), l: S.l.subarray(0, n), c: S.c.subarray(0, n), v: S.v.subarray(0, n), u: 5 };
    yield { m, step: 'prep' };
    const P = deskPrep({ m5: S5, now });
    yield { m, step: 'ctx' };
    let Sb = x.S15?.n ? x.S15 : S5;
    if (Sb === x.S15) { // 15분봉 1년 → 배우기 15일 전부터만 (4시간 EMA50 다 참) · 지금까지 닫힌 봉만
      const lo = Math.floor(lnFrom / 60e3) - 15 * 1440, hiE = Math.floor(now / 60e3); let b = 0, e = Sb.n; while (b < e && Sb.t[b] < lo) b++; while (e > b && Sb.t[e - 1] + 15 > hiE) e--;
      const sl = k => Sb[k].slice(b, e); // 복사 (1년치 원본을 놓아 줌) Sb = { n: e - b, t: sl('t'), o: sl('o'), h: sl('h'), l: sl('l'), c: sl('c'), v: sl('v'), u: 15 };
    }
    const ctxAt = yield* ctxGen(Sb), cost = fin(+x.cost) && +x.cost >= 0 ? +x.cost : DK_COST;
    let since = 0;
    for (const id of ids) {
      const d = DT_BY[id]; if (!d?.bt || d.tf !== '5m') continue;
      let next = DTP.warm;
      for (let i = DTP.warm; i < P.S5.n - 1; i++) {
        if (++since >= every) { since = 0; yield { m, id, i }; }
        const tMs = P.S5.t[i] * 60e3; if (tMs < lnFrom) continue;
        if (i < next) continue;
        const hit = detect(id, { P, i }); if (!hit) continue;
        const tr = btTrade(P.S5, i, hit, { holdMin, cost }); if (!tr) continue;
        next = tr.exit;
        const exitMs = (P.S5.t[tr.exit] + 5) * 60e3, ex = tMs >= exFrom ? 1 : exitMs <= exFrom ? 0 : -1;
        if (ex < 0) continue; // 시험 시작에 걸침 → 안 씀
        const E = P.S5.t[i] + 5, c = ctxAt(E);
        out.push({ m, id, fam: d.family, t: tMs, r: r3(tr.r), st: r2(hit.strength || 0), ex, ...c, lv: lowVolAt(P.S5, i) });
      }
    }
  }
  return { at: now, exFrom, lnFrom, trades: out };
}
// 시간 나눠 돌리기: 한 조각 ≤ budget ms · idle() 아니면 쉬었다가 · stop() 이면 멈춤(null)
//  sched(fn, ms): 기본 requestIdleCallback → setTimeout · clock(): 기본 performance.now
export function runSliced(gen, { budget = SB.sliceMs, idle = () => true, stop = () => false, sched = null, clock = null, pauseMs = SB.pauseMs, onSlice = null } = {}) {
  const now = clock || (() => (globalThis.performance?.now ? performance.now() : Date.now()));
  const go = sched || ((fn, ms) => (ms === 0 && typeof globalThis.requestIdleCallback === 'function' ? globalThis.requestIdleCallback(fn, { timeout: 1000 }) : setTimeout(fn, ms)));
  return new Promise((res, rej) => {
    const step = () => {
      try {
        if (stop()) return res(null);
        if (!idle()) return go(step, pauseMs);
        const t0 = now(); let r;
        do { r = gen.next(); } while (!r.done && now() - t0 < budget);
        onSlice?.(now() - t0);
        if (r.done) return res(r.value);
        go(step, 0);
      } catch (e) { rej(e); }
    };
    go(step, 0);
  });
}

// ── ② 엿보기 없는 시험 ─────────────────────────────────────────────────────
// 배우기 묶음: (코인·기술) 배우기 평균을 전체 기술 평균 쪽으로 줄여(k) > 0 → 'm|id' Set
export function learnSet(trades = [], k = SB.k) {
  const L = trades.filter(x => x.ex === 0), pool = {}, per = {};
  for (const x of L) { (pool[x.id] ||= []).push(x.r); (per[`${x.m}|${x.id}`] ||= []).push(x.r); }
  const pm = Object.fromEntries(Object.entries(pool).map(([id, rs]) => [id, rs.reduce((a, b) => a + b, 0) / rs.length]));
  const out = new Set();
  for (const [key, rs] of Object.entries(per)) { const id = key.split('|')[1], s = (rs.reduce((a, b) => a + b, 0) + k * (pm[id] || 0)) / (rs.length + k); if (s > 0) out.add(key); }
  return out;
}
// 필터 시험 (시험 구간만): rows = [{ t, r, ex, ... }] (거래 줄 또는 그림자 줄) · set = 배우기 묶음 (없거나 줄 부족이면 전체)
export function filterExam(rows = [], fid, set = null, P = SB) {
  const hit = FILTER_HIT[fid]; if (!hit) return { pass: false, judged: false, why: '모르는 필터' };
  const X = rows.filter(x => x.ex === 1 && fin(x.r));
  let base = set ? X.filter(x => set.has(`${x.m}|${x.id}`)) : X, scope = set ? '배운 신호' : '전체 신호';
  if (set && base.length < P.minExam) { base = X; scope = '전체 신호'; }
  const n = base.length;
  if (n < P.minExam) return { pass: false, judged: false, n, why: `시험 줄 ${n}/${P.minExam}` };
  const rem = base.filter(hit), kept = base.filter(x => !hit(x));
  const mAll = base.reduce((a, x) => a + x.r, 0) / n, mKept = kept.length ? kept.reduce((a, x) => a + x.r, 0) / kept.length : null;
  // 짝 차이: 같은 신호마다 (필터 있음 − 없음) = 뺀 신호는 −수익 · 남긴 신호는 0 → 합이 좋아졌나
  //  + 남긴 vs 뺀 차이 t: 손해 보는 신호 묶음에선 아무거나 빼도 짝 차이가 + 가 되므로 '뺀 신호가 남긴 신호보다 확실히 나쁜가'도 봄 → 둘 중 작은 t
  const d = stHr(base, x => (hit(x) ? -x.r : 0)), sk = stHr(kept), sr = stHr(rem); // t 는 1시간 묶음 기준
  const se2 = (sk.se || 0) ** 2 + (sr.se || 0) ** 2, t2 = sk.n > 1 && sr.n > 1 && se2 > 0 ? (sk.m - sr.m) / Math.sqrt(se2) : null;
  const tt = fin(d.t) && d.n > 1 ? (fin(t2) ? Math.min(d.t, t2) : null) : null;
  const cut = rem.length / n, imp = mKept == null ? null : mKept - mAll;
  const base0 = { n, cut: r2(cut), rem: rem.length, mAll: r3(mAll), mKept: mKept == null ? null : r3(mKept), imp: imp == null ? null : r3(imp), t: fin(tt) ? r2(tt) : null, tp: d.n > 1 && fin(d.t) ? r2(d.t) : null, scope, judged: true };
  if (!rem.length) return { ...base0, pass: false, judged: false, why: '걸린 신호 없음' };
  if (mKept == null) return { ...base0, pass: false, why: '다 빠짐' };
  if (!(imp > 0)) return { ...base0, pass: false, why: `평균 ${r3(mAll)}% → ${r3(mKept)}% (안 좋아짐)` };
  if (!(tt >= P.tMin)) return { ...base0, pass: false, why: `차이 t ${base0.t ?? '—'} < ${P.tMin}` };
  if (cut > P.cutMax && !(imp >= P.bigImp)) return { ...base0, pass: false, why: `신호 ${Math.round(cut * 100)}% 줄어듦 (좋아짐 ${r3(imp)}%p < ${P.bigImp})` };
  const v = verdict(rem.map(x => ({ t: x.t, net: mKept - x.r })), P.vt); // 🧪 뺀 신호가 남긴 평균보다 나쁜 게 앞·뒤 구간 모두 그런가
  if (v.st !== 'ok') return { ...base0, pass: false, judged: v.st !== 'few', v: v.st, why: `🧪 ${v.why}` };
  return { ...base0, pass: true, v: 'ok', why: `평균 ${r3(mAll)}% → ${r3(mKept)}% · t ${base0.t} · 신호 −${Math.round(cut * 100)}%` };
}
// 변형·기술 시험: 배우기 평균 > 0 (후보 자격) → 시험 평균 > 0 · t ≥ 2 · 🧪 ok · 코인마다 줄인 시험 기대
export function varExam(rows = [], id, P = SB) {
  const it = SB_BY[id], match = it?.kind === 'var' ? (x => x.id === it.tech && VAR_HIT[it.vk](x)) : (x => x.id === id);
  const L = rows.filter(x => x.ex === 0 && match(x)), X = rows.filter(x => x.ex === 1 && match(x)).sort((a, b) => a.t - b.t);
  const ls = stOf(L.map(x => x.r)), es = stOf(X.map(x => x.r)), eh = stHr(X), coins = {};
  const pm = es.n ? es.m : 0, by = {};
  for (const x of X) (by[x.m] ||= []).push(x.r);
  for (const [m, rs] of Object.entries(by)) coins[m] = r3((rs.reduce((a, b) => a + b, 0) + P.k * pm) / (rs.length + P.k));
  const base = { learn: { n: ls.n, m: ls.n ? r3(ls.m) : null }, exam: { n: es.n, m: es.n ? r3(es.m) : null, t: eh.n > 1 && fin(eh.t) ? r2(eh.t) : null, hr: eh.n }, coins, judged: true };
  if (!(ls.n > 0) || !(ls.m > 0)) return { ...base, pass: false, judged: ls.n >= P.minExam, why: ls.n ? `배우기 평균 ${r3(ls.m)}% ≤ 0` : '배우기 줄 없음' };
  if (es.n < P.minExam) return { ...base, pass: false, judged: false, why: `시험 줄 ${es.n}/${P.minExam}` };
  if (!(es.m > 0)) return { ...base, pass: false, why: `시험 평균 ${r3(es.m)}% ≤ 0` };
  if (!(eh.n > 1 && eh.t >= P.tMin)) return { ...base, pass: false, why: `시험 t(1시간 묶음) ${base.exam.t ?? '—'} < ${P.tMin}` };
  const v = verdict(X.map(x => ({ t: x.t, net: x.r })), P.vt);
  if (v.st !== 'ok') return { ...base, pass: false, judged: v.st !== 'few', v: v.st, why: `🧪 ${v.why}` };
  return { ...base, pass: true, v: 'ok', why: `시험 +${r3(es.m)}% · t ${base.exam.t} · ${es.n}번` };
}

// ── ③ 승급 · 벤치 ──────────────────────────────────────────────────────────
//  상태: 'test' 🧪 시험대 · 'half' 🌗 반무게 · 'full' 🟢 온무게 · 'bench' 🪑 벤치
export const ST_KO = Object.freeze({ test: '🧪시험대', half: '🌗반무게', full: '🟢', bench: '🪑벤치' });
export const weightOf = it => (it?.st === 'full' ? 1 : it?.st === 'half' ? 0.5 : 0);
export const examDue = (it, now = Date.now()) => !it?.examAt || it.ex?.j === false || now - it.examAt >= SB.reexamMs; // 줄이 모자라 판정 못 했으면 다음 공부 때 다시
// 시험 결과 반영 (순수) → { it, change: 'pass'|'bench'|null }
export function applyExam(it0, ex, now = Date.now()) {
  const it = { st: 'test', ...(it0 || {}) }; let change = null;
  it.examAt = now; it.ex = { pass: !!ex?.pass, j: ex?.judged !== false, why: ex?.why || '', m: ex?.exam?.m ?? ex?.mKept ?? null, t: ex?.exam?.t ?? ex?.t ?? null, n: ex?.exam?.n ?? ex?.n ?? 0, ...(ex?.coins ? { coins: ex.coins } : {}), ...(fin(ex?.imp) ? { imp: ex.imp, cut: ex.cut } : {}) };
  const filt = SB_BY[it.id]?.kind === 'filter';
  if (ex?.judged !== false) delete it.nj; // 판정 못 함이 이어진 시작 시각 (🎈 온무게 내리기용)
  if (ex?.pass) {
    if (it.st === 'test') { Object.assign(it, { st: 'half', at: now, why: '시험 합격 → 반무게' }); change = 'pass'; }
    else if (it.st === 'bench') { // 🔧 v215 검사: 벤치는 2번 연속(매주) 합격해야 반무게
      it.bp = (it.bp || 0) + 1;
      if (it.bp >= 2) { delete it.bp; Object.assign(it, { st: 'half', at: now, why: '벤치에서 2번 연속 합격 → 반무게' }); change = 'pass'; } else it.why = '벤치에서 다시 합격 1/2 (다음 주도 합격하면 반무게)';
    } else if (it.st === 'half' && filt) { Object.assign(it, { st: 'full', at: now, why: '필터 시험 2번 연속 합격 → 온무게' }); change = 'full'; } // 필터는 실전 성적으로 못 잼 → 시험으로만
  } else if (ex?.judged !== false) { delete it.bp; if (it.st !== 'bench') { Object.assign(it, { st: 'bench', at: now, why: `시험 떨어짐 (${ex?.why || ''})` }); change = 'bench'; } }
  return { it, change };
}
// 합격 상한: exs [{ x:{id,kind}, it0, ex }] → 새 합격(시험대·벤치에서)은 t 큰 순으로 한 번에 P.passMax 개 · 반무게 이상 변형은 P.varLiveMax 개까지
//  넘친 것은 '판정 못 함'으로 바꿔 다음 공부 때 다시 시험 (exs 를 고침)
export function capPasses(exs = [], items = {}, P = SB) {
  const tOf = e => +(e.ex?.exam?.t ?? e.ex?.t) || 0, isNew = e => e.ex?.pass && (!e.it0?.st || e.it0.st === 'test' || e.it0.st === 'bench');
  let nPass = 0, nVar = SB_VARS.filter(v => weightOf(items[v.id]) > 0).length;
  for (const e of exs.filter(isNew).sort((a, b) => tOf(b) - tOf(a))) {
    const isVar = e.x?.kind === 'var', over = nPass >= P.passMax || (isVar && nVar >= P.varLiveMax);
    if (!over) { nPass++; if (isVar && (e.it0?.bp || 0) + 1 >= (e.it0?.st === 'bench' ? 2 : 1)) nVar++; continue; }
    e.ex = { ...e.ex, pass: false, judged: false, why: `합격 상한 (한 번에 ${P.passMax}개 · 변형 ${P.varLiveMax}개까지) → 다음 공부 때 다시` };
  }
  return exs;
}
// 🎈 판정 못 함이 1주 넘게 이어진 온무게 펌핑 필터 → 반무게 (온무게면 걸린 신호가 그림자 줄에 안 남아 다시 잴 수 없음)
export function staleStep(it0, ex, now = Date.now(), P = SB) {
  const it = { ...(it0 || {}) }; if (ex?.judged !== false) return { it, change: null };
  it.nj ||= now;
  if (it.st === 'full' && now - it.nj >= P.reexamMs) { Object.assign(it, { st: 'half', at: now, why: '1주 넘게 잴 신호가 없어 반무게로 내림 (다시 잴 수 있게)' }); it.nj = now; return { it, change: 'half' }; }
  return { it, change: null };
}
// 실전 성적 반영 (변형만 · 필터는 시험으로만): rows = 오답노트 줄 [{ t, pct, sx:[id] }] (그 변형 표가 실제로 켠 가족이 있던 데스크 거래)
//  반무게: 20번 → t ≥ 1 이면 온무게 · 합계 < 0 벤치 · 그 사이면 반무게 그대로 (최근 20번으로 계속 봄) · 온무게: 최근 20번 합계 < 0 → 벤치
export function liveStep(it0, rows = [], now = Date.now(), P = SB) {
  const it = { ...(it0 || {}) }, id = it.id; let change = null;
  if (it.st !== 'half' && it.st !== 'full') return { it, change };
  if (SB_BY[id]?.kind !== 'var') { delete it.live; return { it, change }; }
  const R = rows.filter(r => (r.sx || []).includes(id) && fin(r.pct) && r.t >= (it.at || 0)).sort((a, b) => a.t - b.t), L = R.slice(-P.halfN), sum = r3(L.reduce((a, r) => a + r.pct, 0));
  it.live = { n: R.length, sum };
  if (L.length >= P.halfN) {
    const lt = stOf(L.map(r => r.pct)).t; it.live.t = fin(lt) ? r2(lt) : null;
    if (it.st === 'half') { if (lt >= P.liveT && sum > 0) { Object.assign(it, { st: 'full', at: now, why: `실전 ${P.halfN}번 합계 ${sum}% · t ${r2(lt)} ≥ ${P.liveT} → 온무게` }); change = 'full'; } else if (sum < 0) { Object.assign(it, { st: 'bench', at: now, why: `실전 ${P.halfN}번 합계 ${sum}% < 0` }); change = 'bench'; } }
    else if (sum < 0) { Object.assign(it, { st: 'bench', at: now, why: `실전 최근 ${P.halfN}번 합계 ${sum}% < 0` }); change = 'bench'; }
  }
  return { it, change };
}

// ── ④ 실전 관문 (순수 · 표를 더하거나 빼기만) ───────────────────────────────
//  in: { f, fv, tech:{ id: fam } (봉·체결 기술 표 → 기술 id), extra:{ A:[hit], D:[], E:[] } (승급 변형 표 · w 붙음), ctx:{ tr, rg, lv5, lv1, dc, causes }, items, dw }
//  가족 무게 = 서로 다른 표 무게의 합 (표 무게 1 · 반무게 0.5 · 오답노트 ×0.5 · 필터 반무게 ×0.5 · 온무게 0) → 1 이상이면 그 가족 켬
//  → { f, fv, strict(더 필요한 가족 수), no(막는 이유), used:[쓰인 시험대 id], notes }
export function studyGate({ f = {}, fv = {}, tech = {}, tf = {}, extra = {}, ctx = {}, items = {}, dw = {} } = {}) {
  const W = id => weightOf(items[id]), used = new Set(), notes = [];
  const out = { f: { ...f }, fv: {}, strict: 0, no: '', used: [], notes };
  const fams = ['A', 'B', 'C', 'D', 'E', 'G'];
  const wt = {};
  for (const k of fams) { wt[k] = new Map(); for (const v of fv[k] || []) wt[k].set(v, 1); }
  // 승급 변형 표: 가족마다 변형 표 무게 합은 최대 0.5 (변형만으로는 가족을 못 켬) · 실제로 켠 가족에 남은 표만 used
  const vsx = {};
  for (const k of ['A', 'D', 'E']) { let vw = 0; vsx[k] = new Map(); for (const h of extra[k] || []) { const w = Math.min(W(h.sx), SB.varFamMax - vw); if (!(w > 1e-9) || wt[k].has(h.vote)) continue; vw += w; wt[k].set(h.vote, w); vsx[k].set(h.vote, h.sx); tech[h.vote] ||= h.id; tf[h.vote] ||= DT_BY[h.id]?.tf; notes.push(`${h.emoji || ''} ${SB_BY[h.sx]?.ko || h.sx} ×${w}`); } }
  // 오답노트: (기술, 지금 원인) 줄인 것 ×0.5
  for (const k of fams) for (const [v, w] of wt[k]) { const id = tech[v]; if (!id) continue; for (const c of ctx.causes || []) if (dw[`${id}|${c}`]) { wt[k].set(v, w * SB.autoK); notes.push(`🔁 ${id} ${c} ×${SB.autoK}`); break; } }
  // 🔊 거래대금: 약한 봉 기술 표
  const wv = W('f_vol');
  if (wv > 0) for (const k of ['A', 'D', 'E']) for (const [v, w] of wt[k]) { const id = tech[v]; if (!id) continue; const lv = (tf[v] || DT_BY[id]?.tf) === '1m' ? ctx.lv1 : ctx.lv5; if (lv === 1) { wt[k].set(v, wv >= 1 ? 0 : w * 0.5); used.add('f_vol'); } }
  // 🌦 장세: 안 맞는 가족
  const wr = W('f_rg');
  if (wr > 0) for (const k of REG_BLOCK[ctx.rg] || []) if (wt[k]?.size) { for (const [v, w] of wt[k]) wt[k].set(v, wr >= 1 ? 0 : w * 0.5); used.add('f_rg'); notes.push(`🌦 ${ctx.rg}: ${k} ${wr >= 1 ? '뺌' : '×0.5'}`); }
  for (const k of fams) {
    const sum = [...wt[k].values()].reduce((a, b) => a + b, 0);
    out.f[k] = sum >= 1 - 1e-9; out.fv[k] = out.f[k] ? [...wt[k].entries()].filter(([, w]) => w > 0).map(([v]) => v) : [];
    if (out.f[k]) for (const v of out.fv[k]) { const sx = vsx[k]?.get(v); if (sx) used.add(sx); }
  }
  // 🧭 추세 · 🎈 펌핑: 온무게 막음 · 반무게 가족 하나 더
  const wtr = W('f_tr'), wdc = W('f_dc');
  if (wtr > 0 && ctx.tr === 'dd') { used.add('f_tr'); if (wtr >= 1) out.no ||= '🧭 1시간·4시간 둘 다 내림'; else out.strict++; }
  if (wdc > 0 && ctx.dc === 1) { used.add('f_dc'); if (wdc >= 1) out.no ||= '🎈 빗썸만 따로 오름 (해외는 조용)'; else out.strict++; }
  // 쓰인 시험대 장치 = 실제로 걸린 필터 · 켠 가족에 남은 변형 표만 (실전 성적은 변형만 씀)
  out.used = [...used];
  return out;
}

// ── ⑤ 🔁 매매 오답노트 ─────────────────────────────────────────────────────
export const CAUSE = Object.freeze({ wick: '🪡 꼬리 손절', slipf: '💸 체결 미끄러짐', pump: '🎈 따로 노는 펌핑', late: '🏃 늦은 진입', trend: '🧭 큰 추세 역행', regime: '🌦 장세 안 맞음', vol: '🔇 거래대금 약함', slip: '💸 호가·미끄러짐', etc: '기타' });
const CAUSE_ORDER = ['wick', 'pump', 'late', 'trend', 'regime', 'vol', 'slip', 'slipf'];
// 판 뒤에야 아는 원인 (표시만 · 산 때 관문엔 안 씀)
export const CAUSE_AFTER = Object.freeze(['wick', 'slipf']);
// 산 때 표시 → 원인 (산 때 알 수 있는 것만 · 꼬리 손절은 판 뒤)
export function snapCauses(s = {}) {
  const c = [];
  if (s.dc === 1) c.push('pump');
  if (fin(s.late) && s.late >= SB.lateP) c.push('late');
  if (s.tr1 === 'd' || s.tr4 === 'd') c.push('trend');
  if ((REG_BLOCK[s.rg] || []).some(k => String(s.f || '').includes(k))) c.push('regime');
  if (s.lv === 1) c.push('vol');
  if (fin(s.sp) && s.sp > SB.spMax) c.push('slip');
  return c;
}
// 거래 하나 부검: trade { pct, why, entry }, snap, after { hi (판 뒤 20분 최고가) }
export function autopsyOf(trade = {}, snap = {}, after = {}) {
  const causes = snapCauses(snap), pct = +trade.pct;
  const stop = /손절|stop/i.test(String(trade.why || '')), entry = +trade.entry;
  if (stop && entry > 0 && after.hi >= entry) causes.unshift('wick');
  if (snap.ask > 0 && entry > 0 && (entry / snap.ask - 1) * 100 > SB.slipMax) causes.push('slipf'); // 체결 뒤에야 앎 → 표시만
  const win = pct > 0, main = win ? '' : (CAUSE_ORDER.find(k => causes.includes(k)) || 'etc');
  return { causes, main, win };
}
// (기술, 원인) 통계: rows [{ t, pct, tk:[id], causes:[] }] → { 'id|cause': { n, sum } }
export function autStats(rows = [], from = 0) {
  const o = {};
  for (const r of rows) { if (!(r.t > from) || !fin(r.pct)) continue; for (const id of r.tk || []) for (const c of r.causes || []) { if (CAUSE_AFTER.includes(c)) continue; const a = (o[`${id}|${c}`] ||= { n: 0, sum: 0 }); a.n++; a.sum = r3(a.sum + r.pct); } }
  return o;
}
// 줄이기·되돌리기 (순수) → { dw, changes:[{ kind:'down'|'back', key, n, sum }] }
//  줄이기: 8번↑ 합계 < 0 · 되돌리기: 줄인 뒤 8번↑ 의 최근 8번 합계 ≥ 0 (꼬리 손절은 산 때 모르니 제외)
export function dwStep(dw0 = {}, rows = [], now = Date.now(), P = SB) {
  const dw = { ...(dw0 || {}) }, changes = [], all = autStats(rows);
  for (const [key, s] of Object.entries(all)) if (!dw[key] && s.n >= P.autoN && s.sum < 0) { dw[key] = { at: now, n: s.n, sum: s.sum }; changes.push({ kind: 'down', key, n: s.n, sum: s.sum }); }
  for (const [key, d] of Object.entries(dw)) {
    const [id, c] = key.split('|'), R = rows.filter(r => r.t > d.at && (r.tk || []).includes(id) && (r.causes || []).includes(c) && fin(r.pct)).sort((a, b) => a.t - b.t);
    if (R.length >= P.autoN) { const sum = r3(R.slice(-P.autoN).reduce((a, r) => a + r.pct, 0)); if (sum >= 0) { delete dw[key]; changes.push({ kind: 'back', key, n: R.length, sum }); } }
  }
  return { dw, changes };
}
// 가장 많이 진 원인 (최근 14일 진 거래)
export function topCause(rows = [], now = Date.now(), days = SB.dayKeep) {
  const c = {}; for (const r of rows) if (!r.win && r.main && now - r.t <= days * 86400e3) c[r.main] = (c[r.main] || 0) + 1;
  const b = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return b ? { k: b[0], ko: CAUSE[b[0]] || b[0], n: b[1] } : null;
}

// ── 저장 모양 ──────────────────────────────────────────────────────────────
export const sbEmpty = () => ({ v: 1, items: {}, runAt: 0, runN: 0, tech: {}, snaps: {}, aut: [], watch: [], dw: {}, days: {}, hist: [] });
export function sbNorm(s) {
  const o = s && typeof s === 'object' && s.v === 1 ? s : sbEmpty();
  for (const [k, d] of Object.entries(sbEmpty())) if (o[k] == null || typeof o[k] !== typeof d || Array.isArray(o[k]) !== Array.isArray(d)) o[k] = d;
  for (const x of SB_ITEMS) o.items[x.id] = { id: x.id, st: 'test', ...(o.items[x.id] || {}) };
  return o;
}
export function sbDay(s, now = Date.now(), k = 'study', n = 1) {
  const d = kstDay(now), D = (s.days ||= {}); (D[d] ||= {})[k] = (D[d][k] || 0) + n;
  const ks = Object.keys(D).sort(); while (ks.length > SB.dayKeep) delete D[ks.shift()];
  return s;
}
export { kstDay };
// 열 두 개 합치기 (B 는 A 마지막 봉 뒤만) · 끝에서 keep 봉만
export function mergeCols(A, B, keep = 2000) {
  const u = A?.u || B?.u || 15, lastA = A?.n ? +A.t[A.n - 1] : -Infinity;
  const a = A?.n ? A.n : 0; const ib = []; for (let i = 0; i < (B?.n || 0); i++) if (+B.t[i] > lastA) ib.push(i);
  const n = a + ib.length, s = Math.max(0, n - keep), m = n - s;
  const T = new Float64Array(m), O = new Float64Array(m), H = new Float64Array(m), L = new Float64Array(m), C = new Float64Array(m), V = new Float64Array(m);
  for (let k = s; k < n; k++) { const S = k < a ? A : B, i = k < a ? k : ib[k - a], j = k - s; T[j] = +S.t[i]; O[j] = S.o[i]; H[j] = S.h[i]; L[j] = S.l[i]; C[j] = S.c[i]; V[j] = S.v[i] || 0; }
  return { n: m, t: T, o: O, h: H, l: L, c: C, v: V, u };
}
