// 🎯 v212 전담 데스크(유진) 차트 기술 모음 (코드 · AI 0원 · 사기만(롱) · 1분·5분봉 · 보유 30분 안 · 순수 함수)
//  잘 알려지고 근거가 많은 단타 진입만 · 📐 setups.js·setupsx.js·setups2.js 의 자리 34개와 겹치는 건 뺌
//  봉 기술 14가지 (1년 시험 가능) + 체결·호가 기술 5가지 (desktech2.js · 🌒 그림자 전용)
//   E 눌림 되돌림: 🪃 코너스 RSI(2)(변형) · 🔋 IBS 바닥 마감 · ⏬ 4봉 연속 하락 (셋은 같은 5분 눌림에서 같이 켜짐 → 합의 한 표 'e5dip') · 💧 1분 투매 z-점수 (📏 vb 와 한 표) · 📍 일 피벗 S1 반등
//   D 추세: 🗜 TTM 스퀴즈 발사 · 🧭 ADX +DI 교차 · 🚦 엘더 임펄스 초록 · 🎚 RSI 강세 범위 눌림 · 📦 OBV 선행 신고가 · 〽 1분 EMA9·21 눌림(5분 오름 · 🎀 rb 와 한 표)
//   A 차트 자리: 🎒 포켓 피벗 · 🌇 9시 첫 15분 돌파(1분) · 🪜 저점 높임 + 작은 박스 돌파(1분)
//   B 체결 · C 호가: desktech2.js
//  뺀 것 (겹침): 볼린저 %b<0 반전(🎯 mr) · 유동성 스윕(🪤 sp) · 일목(☁ ic) · 홀리 그레일 ADX 눌림(📈 pb+필터) · 파라볼릭 SAR(🟢 st) · 30분 시작 돌파(🌄 or 5분) · 거래량 폭발 뒤 깃발(⛰ fl)
//  규칙: 봉 i = 닫힌 마지막 봉 · i 까지만 봄 (지표는 0..i 로만 · 잘라도 같은 값 → 시험 있음) · 1분 기술의 5분 방향은 그 1분봉 끝까지 닫힌 5분봉만
//   빗썸 candles 는 만들어지는 중인 봉을 끝에 붙여 줌 → deskPrep({ m5, m1, now }) 로 now 까지 닫힌 봉만 남김 (now 꼭 넘길 것)
//   5분봉은 600개↑ 받기 (빗썸 한 번 200개 → to 로 3번) · 위 추세 필터(SMA200·EMA50)는 400봉↑ 부터만 켬
//   결과 { id, emoji, ko, family, tf, entry(=봉 i 종가), stop(구조 · < entry · 1.2% 넘으면 안 삼), target, strength 0~1, why(숫자 포함) }
//  지표는 deskPrep 에서 한 번만 (5분봉 600 + 1분봉 600 → 모든 봉 기술 5ms 안)
import { DK, DK_COST, finish, clamp, r2, r3, FLOW_TECH, detectFlow } from './desktech2.js';
export { DK, DK_COST, finish } from './desktech2.js';

const fin = Number.isFinite;

// ── 봉 → 열 ───────────────────────────────────────────────────────────────
// 봉 시각: 'YYYY-MM-DDTHH:mm:ss' (KST · 앱 봉) 또는 숫자(ms) → UTC 분
const minOf = t => (typeof t === 'number' ? (t > 1e11 ? Math.round(t / 60e3) : t) : Math.round(Date.parse(String(t).slice(0, 19) + '+09:00') / 60e3));
// at(ms): 이 시각까지 닫힌 봉만 ((시작 분 + u) × 60초 ≤ at) · 시간 순 정렬 · 같은 시각 봉은 뒤의 것 하나만
export function deskCols(bars, u, at = null) {
  const closed = t => at == null || !fin(+at) || (t + u) * 60e3 <= +at;
  if (bars && bars.c instanceof Float64Array && fin(bars.n)) {
    const S = bars.u ? bars : { ...bars, u }; let n = S.n;
    for (let k = 1; k < n; k++) if (!(S.t[k] > S.t[k - 1])) throw new Error('deskCols: 열 봉 시각이 오름차순이 아님');
    while (n > 0 && !closed(S.t[n - 1])) n--;
    if (n === S.n) return S;
    const cut = a => a.subarray(0, n);
    return { ...S, n, t: cut(S.t), o: cut(S.o), h: cut(S.h), l: cut(S.l), c: cut(S.c), v: cut(S.v) };
  }
  const by = new Map();
  for (const b of bars || []) { if (!(b && b.open > 0 && b.high > 0 && b.low > 0 && b.close > 0)) continue; const m = minOf(b.t); if (fin(m) && closed(m)) by.set(m, b); }
  const xs = [...by.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
  const n = xs.length, t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n), v = new Float64Array(n);
  xs.forEach((b, i) => { t[i] = minOf(b.t); o[i] = b.open; h[i] = b.high; l[i] = b.low; c[i] = b.close; v[i] = fin(+b.value) ? +b.value : (+b.volume || 0) * b.close; });
  return { n, t, o, h, l, c, v, u };
}

// ── 지표 (봉 i 값은 0..i 봉만) ─────────────────────────────────────────────
function sma(xs, n, N) { const out = new Float64Array(n).fill(NaN); let s = 0; for (let i = 0; i < n; i++) { s += xs[i]; if (i >= N) s -= xs[i - N]; if (i >= N - 1) out[i] = s / N; } return out; }
function ema(xs, n, N) { const out = new Float64Array(n), k = 2 / (N + 1); let e = xs[0]; for (let i = 0; i < n; i++) { e = i ? xs[i] * k + e * (1 - k) : xs[0]; out[i] = e; } return out; }
// 와일더 평균: from 부터 N 개 단순 평균 → (값 − 앞)/N
function wilder(xs, n, N, from = 0) {
  const out = new Float64Array(n).fill(NaN); let s = 0, k = 0, w = NaN;
  for (let i = from; i < n; i++) { const x = xs[i]; if (fin(w)) { w += (x - w) / N; out[i] = w; continue; } s += x; k++; if (k === N) { w = s / N; out[i] = w; } }
  return out;
}
function rsiW(c, n, N) {
  const g = new Float64Array(n), d = new Float64Array(n);
  for (let i = 1; i < n; i++) { const ch = c[i] - c[i - 1]; g[i] = ch > 0 ? ch : 0; d[i] = ch < 0 ? -ch : 0; }
  const ag = wilder(g, n, N, 1), ad = wilder(d, n, N, 1), out = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (fin(ag[i])) out[i] = ad[i] === 0 ? (ag[i] === 0 ? 50 : 100) : 100 - 100 / (1 + ag[i] / ad[i]);
  return out;
}
const maxH = (S, a, b) => { let m = -Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.h[k] > m) m = S.h[k]; return m; };
const minL = (S, a, b) => { let m = Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.l[k] < m) m = S.l[k]; return m; };

export const DTP = Object.freeze({ warm: 60, warm200: 400, orFill: 0.8, bb: 20, kcK: 1.5, piv: 2, vwN: 60, orMin: 15, tolU: 2 });

export function prepTf(S, { vw = false, day = false, or15 = false } = {}) {
  const { n, t, o, h, l, c, v } = S, u = S.u || 5;
  const e9 = ema(c, n, 9), e13 = ema(c, n, 13), e20 = ema(c, n, 20), e21 = ema(c, n, 21), e50 = ema(c, n, 50), e200 = ema(c, n, 200);
  const tr = new Float64Array(n), pdm = new Float64Array(n), mdm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    tr[i] = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i];
    if (i) { const up = h[i] - h[i - 1], dn = l[i - 1] - l[i]; pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0; }
  }
  const sma5 = sma(c, n, 5), sma200 = sma(c, n, 200), atrKc = sma(tr, n, DTP.bb); // 켈트너는 Carter·TradingView 처럼 TR 20봉 단순 평균
  const atr = wilder(tr, n, 14), rsi2 = rsiW(c, n, 2), rsi14 = rsiW(c, n, 14);
  // DMI·ADX (와일더 14)
  const sp = wilder(pdm, n, 14, 1), sm = wilder(mdm, n, 14, 1), st = wilder(tr, n, 14, 1), pdi = new Float64Array(n).fill(NaN), mdi = new Float64Array(n).fill(NaN), dx = new Float64Array(n).fill(NaN);
  let dx0 = -1;
  for (let i = 0; i < n; i++) if (st[i] > 0) { pdi[i] = 100 * sp[i] / st[i]; mdi[i] = 100 * sm[i] / st[i]; const s2 = pdi[i] + mdi[i]; dx[i] = s2 > 0 ? 100 * Math.abs(pdi[i] - mdi[i]) / s2 : 0; if (dx0 < 0) dx0 = i; }
  const adx = dx0 >= 0 ? wilder(dx, n, 14, dx0) : new Float64Array(n).fill(NaN);
  // MACD(12·26·9) 히스토그램
  const ef = ema(c, n, 12), es = ema(c, n, 26), ml = new Float64Array(n); for (let i = 0; i < n; i++) ml[i] = ef[i] - es[i];
  const sg = ema(ml, n, 9), hist = new Float64Array(n); for (let i = 0; i < n; i++) hist[i] = ml[i] - sg[i];
  // 볼린저(20·2) · 켈트너(가운데 ± 1.5 ATR) · TTM 모멘텀 (c − ((20봉 고저 가운데 + SMA20)/2) 의 20봉 선형 회귀 끝값)
  const N = DTP.bb, mid = new Float64Array(n).fill(NaN), bbU = new Float64Array(n).fill(NaN), bbL = new Float64Array(n).fill(NaN), hh = new Float64Array(n).fill(NaN), ll = new Float64Array(n).fill(NaN);
  const sqOn = new Uint8Array(n), mom = new Float64Array(n).fill(NaN), dev = new Float64Array(n).fill(NaN);
  for (let i = N - 1; i < n; i++) {
    const ref = c[i]; let s1 = 0, s2 = 0, H = -Infinity, L = Infinity;
    for (let k = i - N + 1; k <= i; k++) { const d = c[k] - ref; s1 += d; s2 += d * d; if (h[k] > H) H = h[k]; if (l[k] < L) L = l[k]; }
    const m = s1 / N, sd = Math.sqrt(Math.max(0, s2 / N - m * m));
    mid[i] = ref + m; bbU[i] = mid[i] + 2 * sd; bbL[i] = mid[i] - 2 * sd; hh[i] = H; ll[i] = L;
    dev[i] = c[i] - ((H + L) / 2 + mid[i]) / 2;
    if (fin(atrKc[i])) sqOn[i] = bbU[i] < mid[i] + DTP.kcK * atrKc[i] && bbL[i] > mid[i] - DTP.kcK * atrKc[i] ? 1 : 0;
    if (i >= 2 * N - 2) { let sy = 0, sxy = 0; for (let k = 0; k < N; k++) { const y = dev[i - N + 1 + k]; sy += y; sxy += (k - (N - 1) / 2) * y; } const sxx = N * (N * N - 1) / 12; mom[i] = sy / N + sxy / sxx * ((N - 1) / 2); }
  }
  // OBV(거래대금) · 앞 20봉 평균 거래대금 · IBS · 확인된 저점 꼭지 (양옆 2봉)
  const obv = new Float64Array(n), va = new Float64Array(n).fill(NaN), ibs = new Float64Array(n).fill(NaN), pl1 = new Int32Array(n).fill(-1), pl2 = new Int32Array(n).fill(-1);
  let sv = 0, a1 = -1, a2 = -1; const K = DTP.piv;
  for (let i = 0; i < n; i++) {
    if (i) obv[i] = obv[i - 1] + (c[i] > c[i - 1] ? v[i] : c[i] < c[i - 1] ? -v[i] : 0);
    if (i >= 20) va[i] = sv / 20;
    sv += v[i]; if (i >= 20) sv -= v[i - 20];
    if (h[i] > l[i]) ibs[i] = (c[i] - l[i]) / (h[i] - l[i]);
    const p = i - K;
    if (p >= K) { let ok = true; for (let j = p - K; j <= p + K && ok; j++) { if (j === p) continue; if (j < p ? !(l[j] > l[p]) : !(l[j] >= l[p])) ok = false; } if (ok) { a2 = a1; a1 = p; } }
    pl1[i] = a1; pl2[i] = a2;
  }
  const I = { e9, e13, e20, e21, e50, e200, sma5, sma200, atr, rsi2, rsi14, pdi, mdi, adx, hist, mid, bbU, bbL, hh, ll, sqOn, mom, obv, va, ibs, pl1, pl2 };
  // 60봉 굴러가는 VWAP·σ (1분 · 거래대금 가중)
  if (vw) {
    const W = DTP.vwN, vwA = new Float64Array(n).fill(NaN), vsd = new Float64Array(n).fill(NaN);
    for (let i = W - 1; i < n; i++) {
      const ref = c[i]; let sw = 0, sx = 0, sx2 = 0;
      for (let k = i - W + 1; k <= i; k++) { const w = v[k] > 0 ? v[k] : 0, d = (h[k] + l[k] + c[k]) / 3 - ref; sw += w; sx += w * d; sx2 += w * d * d; }
      if (sw > 0) { const m = sx / sw; vwA[i] = ref + m; vsd[i] = Math.sqrt(Math.max(0, sx2 / sw - m * m)); }
    }
    I.vw = vwA; I.vsd = vsd;
  }
  // KST 날: 전날 고·저·종 → 피벗 P·S1 · 오늘 지금까지 최저 저가 · (1분) 9시 첫 15분 고저
  if (day || or15) {
    const tol = DTP.tolU * u, pvP = new Float64Array(n).fill(NaN), pvS1 = new Float64Array(n).fill(NaN), dMinL = new Float64Array(n).fill(NaN), dStart = new Int32Array(n);
    const orH = new Float64Array(n).fill(NaN), orL = new Float64Array(n).fill(NaN), orUp = new Uint16Array(n), orMin = new Float64Array(n).fill(NaN);
    let dk0 = null, dOk = false, dH = -Infinity, dL = Infinity, dC = NaN, P = NaN, S1 = NaN, mL = Infinity, ds = 0;
    let oOk = false, oh = -Infinity, ol = Infinity, up = 0, oc = 0; const oNeed = Math.ceil(DTP.orMin / u * DTP.orFill);
    for (let i = 0; i < n; i++) {
      const dk = Math.floor((t[i] + 540) / 1440), d0 = dk * 1440 - 540; // 그 KST 날 0시 (UTC 분)
      if (dk !== dk0) {
        if (dk0 != null && dk === dk0 + 1 && dOk && fin(dC)) { P = (dH + dL + dC) / 3; S1 = 2 * P - dH; } else { P = NaN; S1 = NaN; }
        dk0 = dk; dOk = t[i] - d0 < tol; dH = -Infinity; dL = Infinity; mL = Infinity; ds = i;
        oOk = false; oh = -Infinity; ol = Infinity; up = 0; oc = 0;
      }
      if (h[i] > dH) dH = h[i]; if (l[i] < dL) dL = l[i]; dC = c[i]; if (l[i] < mL) mL = l[i];
      pvP[i] = P; pvS1[i] = S1; dMinL[i] = mL; dStart[i] = ds;
      if (or15) {
        const anc = dk * 1440; // KST 9시 = UTC 0시
        if (t[i] >= anc && t[i] < anc + DTP.orMin) { if (t[i] - anc < tol && oh === -Infinity) oOk = true; if (oOk) { oc++; if (h[i] > oh) oh = h[i]; if (l[i] < ol) ol = l[i]; } }
        else if (t[i] >= anc + DTP.orMin && oOk && oh > -Infinity && oc >= oNeed) { // 범위 안 봉 80%↑ 있어야
          orH[i] = oh; orL[i] = ol; if (c[i] > oh) up++; orUp[i] = Math.min(up, 65535); orMin[i] = t[i] + u - anc; }
      }
    }
    Object.assign(I, { pvP, pvS1, dMinL, dStart, ...(or15 ? { orH, orL, orUp, orMin } : {}) });
  }
  return I;
}

// 한 코인 준비: { m5: 5분봉, m1: 1분봉, now(ms) } (봉 객체 배열 또는 deskCols 열) → now 까지 닫힌 봉만 · 지표 한 번만
export function deskPrep({ m5 = null, m1 = null, now = null } = {}) {
  const S5 = m5 ? deskCols(m5, 5, now) : null, S1 = m1 ? deskCols(m1, 1, now) : null;
  const I5 = S5?.n ? prepTf(S5, { day: true }) : null, I1 = S1?.n ? prepTf(S1, { vw: true, or15: true }) : null;
  let k5 = null;
  if (S5?.n && S1?.n) { k5 = new Int32Array(S1.n).fill(-1); let j = -1; for (let i = 0; i < S1.n; i++) { while (j + 1 < S5.n && S5.t[j + 1] + 5 <= S1.t[i] + 1) j++; k5[i] = j; } } // 1분봉 끝까지 닫힌 5분봉
  return { S5, I5, S1, I1, k5 };
}

// ── 봉 기술 (fn(def, S, I, i, P) → finish(...) | null) ──────────────────────
const bullOf = (S, i) => S.c[i] > S.o[i];
const strongOf = (S, i) => S.c[i] > S.o[i] && S.c[i] - S.l[i] >= 0.7 * (S.h[i] - S.l[i]);
const vxOf = (S, I, i) => (I.va[i] > 0 ? S.v[i] / I.va[i] : 0);
// 1분봉 i 때 5분 방향: +1 (EMA20>EMA50 · 종가>EMA20) / −1 (종가<EMA50) / 0 · 5분봉 없으면 null
function up5Of(P, i) { const j = P.k5?.[i] ?? -1; if (!P.S5 || j < DTP.warm) return null; const I5 = P.I5, c = P.S5.c[j]; return I5.e20[j] > I5.e50[j] && c > I5.e20[j] ? 1 : c < I5.e50[j] ? -1 : 0; }

export const DTB = Object.freeze({
  c2: { rsi: 10, deep: 5, stopK: 0.3, rise: 12 }, ib: { ibs: 0.2, deep: 0.1, rng: 0.5 }, d4: { k: 4, minA: 1, maxA: 4, rise: 12 },
  zv: { z: -2, volX: 3, close: 0.5, sdMin: 0.2, rng: 1 }, s1: { touch: 0.1, deep: 0.6 },
  tt: { len: 6, long: 12 }, ax: { adx: 20, within: 3 }, el: { off: 2 }, cw: { look: 30, floor: 40, top: 70, dip: 50 }, ob: { n: 20, near: 1.5 },
  e9: { touch: 0.1, deep: 0.6 }, o1: { volX: 1.5, hours: 2 }, hl: { rise: 0.2, minAgo: 3, maxAgo: 15, box: 3, volX: 1.2 },
  pv: { look: 10, near: 0.6, ext: 1.5 },
});

// 🪃 코너스 RSI(2) (Connors·Alvarez 2009 · 단기 눌림 · 변형): 원래 규칙대로 종가 > SMA200 · RSI(2) 가 처음 10 밑 → 그 봉 종가에 삼
//  변형: 원래 청산은 '종가 > SMA5 마감' → 여기선 신호 봉 SMA5 값을 목표 지정가로 · 손절 5봉 저점 − 0.3 ATR · 보유 30분
function tC2(d, S, I, i) {
  const P = DTB.c2, A = I.atr[i], { c } = S;
  if (i < DTP.warm200 || !(c[i] > I.sma200[i]) || !(I.rsi2[i] < P.rsi && I.rsi2[i - 1] >= P.rsi)) return null;
  return finish(d, c[i], minL(S, i - 4, i) - P.stopK * A, I.sma5[i], 0.45 + (I.rsi2[i] < P.deep ? 0.15 : 0) + (c[i] > I.e50[i] ? 0.1 : 0) + (I.sma200[i] > I.sma200[i - P.rise] ? 0.1 : 0),
    `RSI(2) ${r2(I.rsi2[i - 1])}→${r2(I.rsi2[i])} (10 밑) · SMA200 위 ${r2((c[i] / I.sma200[i] - 1) * 100)}% · 목표 SMA5`);
}
// 🔋 IBS 바닥 마감 (내부 봉 강도 (종가−저가)/(고가−저가) < 0.2 · 평균 회귀 연구 다수): EMA50>SMA200 · 종가>SMA200 · EMA50 오름 · 봉 폭 0.5 ATR↑ · 목표 그 봉 고점
function tIB(d, S, I, i) {
  const P = DTB.ib, A = I.atr[i], { h, l, c } = S;
  if (i < DTP.warm200 || !(I.ibs[i] < P.ibs) || !(h[i] - l[i] >= P.rng * A) || !(c[i] > I.sma200[i] && I.e50[i] > I.sma200[i] && I.e50[i] > I.e50[i - 6])) return null;
  return finish(d, c[i], Math.min(l[i], l[i - 1]) - 0.2 * A, h[i], 0.45 + (I.ibs[i] < P.deep ? 0.1 : 0) + (I.rsi14[i] < 40 ? 0.1 : 0),
    `IBS ${r2(I.ibs[i])} (봉 폭 ${r2((h[i] - l[i]) / A)} ATR) · EMA50>SMA200 위 추세 · RSI14 ${r2(I.rsi14[i])}`);
}
// ⏬ 4봉 연속 하락 마감 (연속 하락 뒤 되돌림 · Connors): 종가 4번 연속 낮아짐(처음 4번째) · 합 1~4 ATR · 위 추세(EMA50>SMA200 · 종가>SMA200 · EMA50 오름) · 목표 EMA20
function tD4(d, S, I, i) {
  const P = DTB.d4, A = I.atr[i], { c } = S;
  if (i < DTP.warm200) return null;
  for (let k = 0; k < P.k; k++) if (!(c[i - k] < c[i - k - 1])) return null;
  if (!(c[i - P.k] >= c[i - P.k - 1])) return null; // 처음 4번째만
  const drop = c[i - P.k] - c[i];
  if (!(drop >= P.minA * A && drop <= P.maxA * A) || !(c[i] > I.sma200[i] && I.e50[i] > I.sma200[i] && I.e50[i] > I.e50[i - P.rise])) return null;
  return finish(d, c[i], minL(S, i - 3, i) - 0.3 * A, I.e20[i], 0.45 + (drop >= 2 * A ? 0.1 : 0) + (I.rsi14[i] < 35 ? 0.1 : 0),
    `종가 4봉 연속 하락 −${r2(drop / c[i - P.k] * 100)}% (${r2(drop / A)} ATR) · SMA200 위 ${r2((c[i] / I.sma200[i] - 1) * 100)}%`);
}
// 💧 1분 투매 z-점수 (VWAP 에서 −2σ 밖 + 거래 폭발 = 항복): 60봉 VWAP·σ (σ 0.2%↑) · 저가 z ≤ −2 · 거래대금 3배↑ · 봉 폭 1 ATR↑ · 위 절반 마감(받아 냄) · 목표 VWAP
function tZV(d, S, I, i) {
  const P = DTB.zv, A = I.atr[i], { h, l, c } = S, vw = I.vw?.[i], sd = I.vsd?.[i];
  if (!fin(vw) || !(sd >= P.sdMin / 100 * c[i])) return null;
  const z = (l[i] - vw) / sd, vx = vxOf(S, I, i), rng = h[i] - l[i];
  if (!(z <= P.z && vx >= P.volX && rng >= P.rng * A && (c[i] - l[i]) >= P.close * rng)) return null;
  return finish(d, c[i], l[i] - 0.15 * A, vw, 0.45 + clamp((-z - 2) * 0.1, 0, 0.2) + (vx >= 5 ? 0.1 : 0) + ((c[i] - l[i]) >= 0.7 * rng ? 0.1 : 0),
    `저가 z ${r2(z)} (60봉 VWAP σ ${r2(sd / c[i] * 100)}%) · 거래대금 ${r2(vx)}배 · 아래꼬리 ${Math.round((c[i] - l[i]) / rng * 100)}% 받아 냄`);
}
// 📍 일 피벗 S1 반등 (플로어 트레이더 피벗 · S1 = 2P − 전날 고가): 오늘 처음 S1 닿음(−0.6 ATR 안) → 강한 양봉으로 S1 + 0.1 ATR 위 마감 · 목표 P
function tS1(d, S, I, i) {
  const P = DTB.s1, A = I.atr[i], { l, c } = S, s1 = I.pvS1?.[i];
  if (!fin(s1) || I.dStart[i] > i - 2 || !strongOf(S, i)) return null;
  const lo2 = Math.min(l[i], l[i - 1]);
  if (!(lo2 <= s1 + P.touch * A && lo2 >= s1 - P.deep * A && c[i] > s1 + 0.1 * A) || !(I.dMinL[i - 2] > s1 + P.touch * A)) return null;
  return finish(d, c[i], Math.min(lo2, s1 - 0.3 * A) - 0.1 * A, I.pvP[i], 0.5 + (c[i] > c[i - 1] ? 0.1 : 0) + (I.e50[i] > I.sma200[i] ? 0.1 : 0),
    `전날 피벗 S1 ${+s1.toPrecision(6)} 오늘 첫 닿음 (${r2((lo2 - s1) / A)} ATR) → 양봉 · P 까지 ${r2((I.pvP[i] / c[i] - 1) * 100)}%`);
}
// 🗜 TTM 스퀴즈 발사 (Carter · 볼린저가 켈트너 안 6봉↑ → 밖으로): 이번 봉 풀림 · 모멘텀(선형 회귀) > 0 · 오름 · 종가 > 가운데 · 양봉
function tTT(d, S, I, i) {
  const P = DTB.tt, A = I.atr[i], { c } = S;
  if (i < DTP.warm || I.sqOn[i] || !I.sqOn[i - 1] || !bullOf(S, i) || !(I.mom[i] > 0 && I.mom[i] > I.mom[i - 1] && c[i] > I.mid[i])) return null;
  let len = 0; for (let k = i - 1; k >= 0 && I.sqOn[k]; k--) len++;
  if (len < P.len) return null;
  const vx = vxOf(S, I, i);
  return finish(d, c[i], minL(S, i - 5, i) - 0.1 * A, null, 0.5 + (len >= P.long ? 0.1 : 0) + (vx >= 1.5 ? 0.1 : 0) + (I.e20[i] > I.e50[i] ? 0.1 : 0),
    `스퀴즈 ${len}봉 (볼린저 ⊂ 켈트너 1.5 ATR) → 풀림 · 모멘텀 +${r3(I.mom[i] / A)} ATR 오름 · 거래대금 ${r2(vx)}배`);
}
// 🧭 ADX +DI 교차 (와일더 DMI): 3봉 안 +DI 가 −DI 위로 · ADX 20↑ 오름 · 양봉 · 종가 > EMA20
function tAX(d, S, I, i) {
  const P = DTB.ax, A = I.atr[i], { c } = S;
  if (i < DTP.warm || !(I.pdi[i] > I.mdi[i] && I.adx[i] > P.adx && I.adx[i] > I.adx[i - 2]) || !bullOf(S, i) || !(c[i] > I.e20[i])) return null;
  let x = -1; for (let k = i; k > i - P.within; k--) if (I.pdi[k] > I.mdi[k] && I.pdi[k - 1] <= I.mdi[k - 1]) { x = k; break; }
  if (x < 0) return null;
  return finish(d, c[i], minL(S, i - 5, i) - 0.1 * A, null, 0.45 + clamp((I.adx[i] - P.adx) / 50, 0, 0.2) + (I.pdi[i] - I.mdi[i] >= 10 ? 0.1 : 0),
    `+DI ${r2(I.pdi[i])} > −DI ${r2(I.mdi[i])} (${i - x}봉 전 교차) · ADX ${r2(I.adx[i - 2])}→${r2(I.adx[i])}`);
}
// 🚦 엘더 임펄스 초록 (Elder · EMA13 오름 + MACD 히스토그램 오름): 2봉↑ 초록 아님 → 처음 초록 · 큰 흐름 EMA50 오름·위 · 종가 > EMA13 · 양봉
function tEL(d, S, I, i) {
  const P = DTB.el, A = I.atr[i], { c } = S, g = k => I.e13[k] > I.e13[k - 1] && I.hist[k] > I.hist[k - 1];
  if (i < DTP.warm || !g(i) || !bullOf(S, i) || !(c[i] > I.e13[i] && c[i] > I.e50[i] && I.e50[i] > I.e50[i - 6])) return null;
  for (let k = 1; k <= P.off; k++) if (g(i - k)) return null;
  const vx = vxOf(S, I, i);
  return finish(d, c[i], minL(S, i - 3, i) - 0.1 * A, null, 0.45 + (vx >= 1.3 ? 0.1 : 0) + (I.e20[i] > I.e50[i] ? 0.1 : 0) + (strongOf(S, i) ? 0.05 : 0),
    `임펄스 초록 전환 (EMA13·MACD 히스토그램 둘 다 오름) · EMA50 위 ${r2((c[i] / I.e50[i] - 1) * 100)}%`);
}
// 🎒 포켓 피벗 (Morales·Kacher): 양봉 거래대금 > 최근 10봉 하락봉 최대 거래대금 · EMA20>EMA50 · EMA20 근처서 들림(저가 ≤ EMA20 + 0.6 ATR) · 1.5 ATR 안 (안 늦음)
function tPV(d, S, I, i) {
  const P = DTB.pv, A = I.atr[i], { l, c, v } = S;
  if (i < DTP.warm || !bullOf(S, i) || !(c[i] > c[i - 1]) || !(I.e20[i] > I.e50[i] && c[i] > I.e20[i] && l[i] <= I.e20[i] + P.near * A && c[i] - I.e20[i] <= P.ext * A)) return null;
  let mx = 0, dn = 0; for (let k = i - P.look; k <= i - 1; k++) if (c[k] < c[k - 1]) { dn++; if (v[k] > mx) mx = v[k]; }
  if (!dn || !(v[i] > mx)) return null;
  return finish(d, c[i], Math.min(minL(S, i - 2, i), I.e20[i] - 0.3 * A) - 0.1 * A, null, 0.5 + (v[i] >= 1.5 * mx ? 0.1 : 0) + (I.e50[i] > I.sma200[i] ? 0.1 : 0),
    `거래대금 ${r2(v[i] / mx)}배 > 10봉 하락봉 최대 (${dn}개) · EMA20 근처 들림 (${r2((c[i] - I.e20[i]) / A)} ATR 위)`);
}
// 🎚 RSI 강세 범위 눌림 (Cardwell·Brown 범위 규칙): 30봉 RSI14 가 40 밑으로 안 감 · 70↑ 닿은 적 있음 · 최근 3봉 50↓ 눌림 → RSI 오르며 양봉 · 종가 > EMA50 · 목표 30봉 고점
function tCW(d, S, I, i) {
  const P = DTB.cw, A = I.atr[i], { c } = S, R = I.rsi14;
  if (i < DTP.warm + P.look || !bullOf(S, i) || !(R[i] > R[i - 1] && c[i] > I.e50[i])) return null;
  let lo = Infinity, hi = -Infinity; for (let k = i - P.look; k <= i - 1; k++) { if (R[k] < lo) lo = R[k]; if (R[k] > hi) hi = R[k]; }
  const dip = Math.min(R[i - 1], R[i - 2], R[i - 3]);
  if (!(lo >= P.floor && hi >= P.top && dip <= P.dip)) return null;
  return finish(d, c[i], minL(S, i - 5, i) - 0.1 * A, maxH(S, i - P.look, i - 1), 0.45 + (lo >= 45 ? 0.1 : 0) + (I.e20[i] > I.e50[i] ? 0.1 : 0),
    `RSI14 30봉 바닥 ${r2(lo)}(40↑) · 꼭대기 ${r2(hi)} · ${r2(dip)} 눌림 → ${r2(R[i])}`);
}
// 📦 OBV 선행 신고가 (Granville): OBV 20봉 신고가인데 값은 20봉 고점 아래 (1.5 ATR 안) · EMA20>EMA50 · 양봉 · 목표 20봉 고점
function tOB(d, S, I, i) {
  const P = DTB.ob, A = I.atr[i], { c } = S;
  if (i < DTP.warm || !bullOf(S, i) || !(I.e20[i] > I.e50[i])) return null;
  let om = -Infinity; for (let k = i - P.n; k <= i - 1; k++) if (I.obv[k] > om) om = I.obv[k];
  const H = maxH(S, i - P.n, i - 1);
  if (!(I.obv[i] > om && c[i] < H && H - c[i] <= P.near * A)) return null;
  return finish(d, c[i], minL(S, i - 4, i) - 0.1 * A, H, 0.45 + (c[i] > I.e20[i] ? 0.1 : 0) + (vxOf(S, I, i) >= 1.3 ? 0.1 : 0),
    `OBV 20봉 신고가 · 값은 20봉 고점까지 ${r2((H / c[i] - 1) * 100)}% 아래 (${r2((H - c[i]) / A)} ATR)`);
}
// 〽 1분 EMA9·21 눌림 (5분 오름): 5분 EMA20>EMA50·종가 위 · 1분 EMA9>EMA21 · EMA21 오름 · 저가 EMA21 ±(0.1~−0.6 ATR) 닿음 → 강한 양봉 EMA9 위
function tE9(d, S, I, i, Pp) {
  const P = DTB.e9, A = I.atr[i], { l, c } = S;
  if (i < DTP.warm || up5Of(Pp, i) !== 1 || !(I.e9[i] > I.e21[i] && I.e21[i] > I.e21[i - 5]) || !strongOf(S, i) || !(c[i] > c[i - 1] && c[i] > I.e9[i])) return null;
  const lo2 = Math.min(l[i], l[i - 1]);
  if (!(lo2 <= I.e21[i] + P.touch * A && lo2 >= I.e21[i] - P.deep * A)) return null;
  return finish(d, c[i], Math.min(lo2, I.e21[i] - 0.3 * A) - 0.1 * A, null, 0.5 + (vxOf(S, I, i) >= 1.3 ? 0.1 : 0) + (I.e21[i] > I.e50[i] ? 0.1 : 0),
    `5분 오름 · 1분 EMA21 까지 ${r2((lo2 - I.e21[i]) / A)} ATR 눌림 → 양봉 EMA9 위`);
}
// 🌇 9시 첫 15분 돌파 (1분 · 시작 범위 돌파 ORB): KST 9:00~9:15 고저 → 2시간 안 첫 고점 위 마감 · 거래대금 1.5배↑ · 손절 범위 가운데 · 목표 폭만큼 위
function tO1(d, S, I, i, Pp) {
  const P = DTB.o1, A = I.atr[i], { c } = S, H = I.orH?.[i], L = I.orL?.[i];
  if (!fin(H) || I.orUp[i] !== 1 || !(c[i] > H) || !(I.orMin[i] <= P.hours * 60) || !bullOf(S, i)) return null;
  const vx = vxOf(S, I, i), w = H - L;
  if (!(vx >= P.volX && w > 0)) return null;
  const u5 = up5Of(Pp, i);
  return finish(d, c[i], (H + L) / 2 - 0.1 * A, H + w, 0.5 + (u5 === 1 ? 0.15 : 0) + (vx >= 2.5 ? 0.1 : 0),
    `KST 9시 첫 15분 고점 첫 돌파 · 폭 ${r2(w / c[i] * 100)}% · 거래대금 ${r2(vx)}배${u5 === 1 ? ' · 5분 오름' : ''}`);
}
// 🪜 저점 높임 + 작은 박스 돌파 (1분): 확인된 저점 꼭지 둘 · 뒤가 0.2 ATR↑ 높음 · 3~15봉 전 · 그 뒤 박스(3 ATR↓) 고점 첫 마감 돌파 · 거래대금 1.2배↑ · 5분 내림 아님
function tHL(d, S, I, i, Pp) {
  const P = DTB.hl, A = I.atr[i], { l, c } = S, p1 = I.pl1[i], p2 = I.pl2[i];
  if (i < DTP.warm || p2 < 0 || !bullOf(S, i) || !(l[p1] > l[p2] + P.rise * A) || i - p1 < P.minAgo || i - p1 > P.maxAgo) return null;
  const rh = maxH(S, p1, i - 1), vx = vxOf(S, I, i), u5 = up5Of(Pp, i);
  if (!(rh - l[p1] <= P.box * A && c[i] > rh && c[i - 1] <= maxH(S, p1, i - 2) && minL(S, p1 + 1, i) >= l[p1] && vx >= P.volX) || u5 === -1) return null;
  return finish(d, c[i], l[p1] - 0.1 * A, rh + (rh - l[p2]), 0.5 + (u5 === 1 ? 0.15 : 0) + (vx >= 2 ? 0.1 : 0),
    `저점 ${r2((l[p1] - l[p2]) / A)} ATR 높임 (${p1 - p2}봉 사이) → 박스 ${r2((rh - l[p1]) / A)} ATR 고점 돌파 · 거래대금 ${r2(vx)}배`);
}

// ── 목록 (화면·기록용 메타 · needs: bars5m/bars1m/trades/book · bt: 1년 시험 가능 · shadow: 그림자 전용) ──
const B5 = ['bars5m'], B1 = ['bars1m'], B15 = ['bars1m', 'bars5m'];
const BAR_TECH = [
  { id: 'c2', emoji: '🪃', ko: '코너스 RSI(2) 눌림', family: 'E', tf: '5m', needs: B5, rule: '종가 > SMA200 · RSI(2) 처음 10 밑 → 종가 매수 · 목표 SMA5 지정가', src: 'Connors·Alvarez (2009) Short Term Trading Strategies That Work 의 변형 (원래 청산: 종가 > SMA5 마감)', vote: 'e5dip', fn: tC2 },
  { id: 'ib', emoji: '🔋', ko: 'IBS 바닥 마감', family: 'E', tf: '5m', needs: B5, rule: '(종가−저가)/(고가−저가) < 0.2 · EMA50>SMA200 위 추세 · 목표 그 봉 고점', src: '내부 봉 강도 평균 회귀 (Pagonidis 2014 등)', vote: 'e5dip', fn: tIB },
  { id: 'd4', emoji: '⏬', ko: '4봉 연속 하락 마감', family: 'E', tf: '5m', needs: B5, rule: '종가 4번 연속 낮아짐(1~4 ATR) · 위 추세 · 목표 EMA20', src: 'Connors 연속 하락 되돌림', vote: 'e5dip', fn: tD4 },
  { id: 'zv', emoji: '💧', ko: '1분 투매 z-점수', family: 'E', tf: '1m', needs: B1, rule: '60봉 VWAP 저가 z ≤ −2 · 거래대금 3배↑ · 위 절반 마감 · 목표 VWAP', src: 'VWAP 밴드 + 거래 폭발(항복) 되돌림', dup: 'vb', vote: 'vb', fn: tZV },
  { id: 's1', emoji: '📍', ko: '일 피벗 S1 반등', family: 'E', tf: '5m', needs: B5, rule: '전날 피벗 S1 오늘 첫 닿음 → 강한 양봉 · 목표 P', src: '플로어 트레이더 피벗 포인트', fn: tS1 },
  { id: 'tt', emoji: '🗜', ko: 'TTM 스퀴즈 발사', family: 'D', tf: '5m', needs: B5, rule: '볼린저가 켈트너(1.5 ATR) 안 6봉↑ → 풀림 · 모멘텀 +·오름 · 양봉', src: 'John Carter, Mastering the Trade (TTM Squeeze)', fn: tTT },
  { id: 'ax', emoji: '🧭', ko: 'ADX +DI 교차', family: 'D', tf: '5m', needs: B5, rule: '3봉 안 +DI > −DI 교차 · ADX 20↑ 오름 · EMA20 위 양봉', src: 'Wilder (1978) DMI/ADX', fn: tAX },
  { id: 'el', emoji: '🚦', ko: '엘더 임펄스 초록', family: 'D', tf: '5m', needs: B5, rule: 'EMA13·MACD 히스토그램 둘 다 오름(초록) 처음 · EMA50 오름·위', src: 'Alexander Elder, Come Into My Trading Room (Impulse System)', fn: tEL },
  { id: 'cw', emoji: '🎚', ko: 'RSI 강세 범위 눌림', family: 'D', tf: '5m', needs: B5, rule: '30봉 RSI 40↑ 지킴·70↑ 닿음 → 50↓ 눌림 뒤 오름 · 목표 30봉 고점', src: 'Cardwell·Constance Brown RSI 범위 규칙', fn: tCW },
  { id: 'ob', emoji: '📦', ko: 'OBV 선행 신고가', family: 'D', tf: '5m', needs: B5, rule: 'OBV 20봉 신고가 · 값은 고점 1.5 ATR 아래 · EMA20>EMA50 양봉', src: 'Granville (1963) OBV', fn: tOB },
  { id: 'e9', emoji: '〽', ko: '1분 EMA9·21 눌림', family: 'D', tf: '1m', needs: B15, rule: '5분 오름 · 1분 EMA9>EMA21 · EMA21 까지 눌림 → 강한 양봉', src: '다중 시간 추세 눌림 (Elder 삼중 스크린 방식)', dup: 'rb', vote: 'rb', fn: tE9 },
  { id: 'pv', emoji: '🎒', ko: '포켓 피벗', family: 'A', tf: '5m', needs: B5, rule: '양봉 거래대금 > 10봉 하락봉 최대 · EMA20 근처 들림 · 1.5 ATR 안', src: 'Morales·Kacher, Trade Like an O\'Neil Disciple', fn: tPV },
  { id: 'o1', emoji: '🌇', ko: '9시 첫 15분 돌파', family: 'A', tf: '1m', needs: B1, rule: 'KST 9:00~9:15 고점 2시간 안 첫 돌파 · 거래대금 1.5배↑ · 목표 폭만큼', src: 'Toby Crabel 시작 범위 돌파 (ORB)', fn: tO1 },
  { id: 'hl', emoji: '🪜', ko: '저점 높임 + 작은 박스 돌파', family: 'A', tf: '1m', needs: B1, rule: '저점 꼭지 둘 높임 · 3 ATR↓ 박스 고점 첫 돌파 · 거래대금 1.2배↑ · 5분 내림 아님', src: '다우 이론 추세 구조 (높은 저점) + 박스 돌파', fn: tHL },
];
for (const d of BAR_TECH) { d.bt = true; d.shadow = false; d.vote ||= d.id; Object.freeze(d); }
export const DT = Object.freeze([...BAR_TECH, ...FLOW_TECH]);
export const DT_IDS = Object.freeze(DT.map(d => d.id));
export const DT_BY = Object.freeze(Object.fromEntries(DT.map(d => [d.id, d])));
export const DT_BAR = Object.freeze(BAR_TECH.map(d => d.id));
export const DT_SHADOW = Object.freeze(FLOW_TECH.map(d => d.id));
export const DT_FAMILY = Object.freeze({ A: '차트 자리', B: '체결 흐름', C: '호가', D: '추세', E: '눌림 되돌림' });
// 이미 있는 자리와 겹쳐 뺀 것 (기록·화면 설명용)
export const DT_SKIPPED = Object.freeze([
  { what: '볼린저 %b<0 + 반전 봉', dup: 'mr', why: '🎯 볼린저 하단 + RSI 반등과 같은 자리' },
  { what: '유동성 스윕 뒤 되찾기', dup: 'sp', why: '🪤 가짜 하락 후 회복과 같은 자리' },
  { what: '일목 구름', dup: 'ic', why: '☁ 일목균형표' },
  { what: 'ADX 홀리 그레일 (EMA20 눌림)', dup: 'pb', why: '📈 눌림 반등 + 필터' },
  { what: '파라볼릭 SAR 전환', dup: 'st', why: '🟢 슈퍼트렌드 전환과 같은 생각' },
  { what: '5분 시작 30분 돌파', dup: 'or', why: '🌄 시작 30분 돌파 (1분 15분판 🌇 만 새로)' },
  { what: 'NR4·인사이드 봉', dup: 'nr', why: '🤏 NR7·인사이드 봉 돌파' },
  { what: '볼린저 밴드폭 스퀴즈 돌파', dup: 'sq', why: '🌀 (켈트너·모멘텀 쓰는 🗜 TTM 만 새로)' },
  { what: '거래량 폭발 뒤 첫 눌림 (1분 깃발)', dup: 'fl', why: '⛰ 깃발·삼각 수렴 돌파 (setupstf 가 fl@1m 으로도 돌림)' },
]);
// 합의 표: 같은 표(vote) 기술은 한 표로 (센 것 하나만) · e5dip = 🪃🔋⏬ · zv 는 📏 vb 와, e9 는 🎀 rb 와 같은 표 → 데스크가 기존 자리와 같이 셀 때 두 번 안 셈
export const DT_VOTE = Object.freeze(Object.fromEntries(DT.map(d => [d.id, d.vote || d.id])));
export function deskVotes(hits = []) {
  const by = new Map();
  for (const r of hits || []) { if (!r) continue; const k = DT_VOTE[r.id] || r.id, o = by.get(k); if (!o || r.strength > o.strength) by.set(k, r); }
  return [...by.values()].sort((a, b) => b.strength - a.strength);
}

// 기술 하나 보기: ctx = { P: deskPrep 결과, i?(그 기술 봉 번호 · 없으면 마지막 닫힌 봉), i5?, i1?, trades?, book?, now? }
export function detect(id, ctx = {}) {
  const d = DT_BY[id]; if (!d) return null;
  if (!d.bt) return detectFlow(d, ctx);
  const P = ctx.P; if (!P) return null;
  const S = d.tf === '1m' ? P.S1 : P.S5, I = d.tf === '1m' ? P.I1 : P.I5;
  if (!S?.n || !I) return null;
  const i = fin(ctx.i) ? ctx.i : fin(d.tf === '1m' ? ctx.i1 : ctx.i5) ? (d.tf === '1m' ? ctx.i1 : ctx.i5) : S.n - 1;
  if (!(i >= DTP.warm && i < S.n) || !(I.atr[i] > 0)) return null;
  const r = d.fn(d, S, I, i, P);
  return r ? { ...r, i, at: S.t[i] } : null;
}
// 모든 기술 한 번에 (봉: 각 시간 단위 마지막 봉 · ctx.i5/i1 로 바꿈) → 세기 순
export function deskScan(ctx = {}, ids = DT_IDS) {
  const out = [];
  for (const id of ids) { const r = detect(id, { ...ctx, i: undefined }); if (r) out.push(r); }
  return out.sort((a, b) => b.strength - a.strength);
}

// ── 1년 시험 (봉 기술만) ───────────────────────────────────────────────────
//  신호 봉 다음 봉 시가에 삼 · 손절(그 시가 기준 1.2% 로 자름)·목표 · 최대 30분 (같은 봉에 둘 다 닿으면 손절 먼저 · 시가가 손절 아래면 시가)
//  시가가 이미 손절 아래(갭)면 빼지 않고 시가에 바로 손절로 셈 ('gap0') · 시가가 이미 목표 위면 시가에 사서 바로 팖으로 셈 ('gapup' · 비용만 잃음)
//  비용 왕복 0.18% (수수료 0.04%×2 + 미끄러짐 0.05%×2 · cost 로 바꿈) 뺌 · 손절·갭 청산엔 미끄러짐 stopSlip 0.05% 더 · 같은 기술은 앞 거래가 끝난 뒤에만 다시
export function btTrade(S, i, hit, { holdMin = DK.holdMin, cost = DK_COST, stopSlip = DK.stopSlip } = {}) {
  const u = S.u || 5, H = Math.max(1, Math.round(holdMin / u)), last = i + H;
  if (!hit || last > S.n - 1) return null;
  const e = S.o[i + 1], tg = hit.target, stop = Math.max(hit.stop, e * (1 - DK.stopMax / 100));
  if (!(e > 0)) return null;
  let x = S.c[last], j = last, why = 'time';
  if (!(e > stop)) { x = e; j = i + 1; why = 'gap0'; }
  else if (!(e < tg)) { x = e; j = i + 1; why = 'gapup'; }
  else for (let k = i + 1; k <= last; k++) {
    if (k > i + 1 && S.o[k] <= stop) { x = S.o[k]; j = k; why = 'gap'; break; }
    if (S.l[k] <= stop) { x = stop; j = k; why = 'stop'; break; }
    if (S.h[k] >= tg) { x = tg; j = k; why = 'target'; break; }
  }
  const extra = why === 'stop' || why === 'gap' || why === 'gap0' ? stopSlip : 0;
  return { r: (x / e - 1) * 100 - cost - extra, gross: (x / e - 1) * 100, exit: j, why, entry: e, px: x };
}
export function statsOf(rs) {
  const n = rs.length; if (!n) return { n: 0, mean: null, se: null, win: null, t: null, sum: 0 };
  const m = rs.reduce((s, x) => s + x, 0) / n, sd = n > 1 ? Math.sqrt(rs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : NaN, se = n > 1 ? sd / Math.sqrt(n) : null;
  return { n, mean: +m.toFixed(4), se: se == null ? null : +se.toFixed(4), win: Math.round(rs.filter(x => x > 0).length / n * 100), t: se > 0 ? r2(m / se) : null, sum: +rs.reduce((s, x) => s + x, 0).toFixed(3) };
}
// candlesByCoin: { 'KRW-XXX': { m5: 봉[], m1: 봉[] } } 또는 { 'KRW-XXX': 5분봉[] } → { cost, holdMin, ids: { id: { n, mean, se, win, t, sum, coins } }, shadow: [...] }
//  costFor(market) → 그 코인 왕복 비용 % (예: m => costOf(m, cfg, { book: false }) · 스프레드·배운 미끄러짐 포함) · 없으면 cost
export function btDeskTech(candlesByCoin = {}, { ids = DT_BAR, holdMin = DK.holdMin, cost = DK_COST, costFor = null, stopSlip = DK.stopSlip, rows = false } = {}) {
  const acc = Object.fromEntries(ids.filter(id => DT_BY[id]?.bt).map(id => [id, { rs: [], ts: [], coins: 0 }]));
  for (const [mk, x] of Object.entries(candlesByCoin || {})) {
    const P = deskPrep(Array.isArray(x) ? { m5: x } : { m5: x?.m5 || null, m1: x?.m1 || null });
    const cc = typeof costFor === 'function' ? +costFor(mk) : NaN, cst = fin(cc) && cc >= 0 ? cc : cost;
    for (const id of Object.keys(acc)) {
      const d = DT_BY[id], S = d.tf === '1m' ? P.S1 : P.S5; if (!S?.n) continue;
      let next = DTP.warm, got = 0;
      for (let i = DTP.warm; i < S.n - 1; i++) {
        if (i < next) continue;
        const hit = detect(id, { P, i }); if (!hit) continue;
        const tr = btTrade(S, i, hit, { holdMin, cost: cst, stopSlip }); if (!tr) continue;
        acc[id].rs.push(tr.r); if (rows) acc[id].ts.push(S.t[i] * 60e3); got++; next = tr.exit;
      }
      if (got) acc[id].coins++;
    }
  }
  const out = {};
  for (const [id, a] of Object.entries(acc)) out[id] = { ...statsOf(a.rs), coins: a.coins, ...(rows ? { rows: a.rs.map((r, k) => ({ t: a.ts[k], net: r })) } : {}) }; // 🔧 v212 검사: rows → 기술별 🧪 운 거르기용
  return { cost, holdMin, ids: out, shadow: DT_SHADOW.slice() };
}

// 화면 한 줄
export const dtLine = r => (r ? `${r.emoji} ${r.ko} · 손절 −${r.stopPct}% · 목표 +${r.targetPct}% · 세기 ${r.strength} · ${r.why}` : '');
