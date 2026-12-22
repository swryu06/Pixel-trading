// 📐 v196 차트 단타 자리 더하기 (코드 · AI 0원 · 닫힌 봉만 · 봉 i 값은 0..i 봉만 씀)
//  지표: MACD(12,26,9) · 슈퍼트렌드(ATR 10 · ×3) · 일목균형표(9·26·52 · 구름은 26봉 앞으로 밀어 그림 → 봉 i 구름 = 봉 i−26 에서 계산한 값) ·
//        와일더 RSI(14) · 스토캐스틱 RSI(14 · %K 3 · %D 3) · EMA 리본(8·13·21·34·55)
//   계산 방식은 trading-signals(MIT, 시험에서만 씀)와 같게 맞춤 → tests/app/fixtures/ta-ref.json 으로 1e-6 안에서 같은지 봄
//  자리 8가지: 📊 MACD · ☁ 일목 · 🌀 피보나치 되돌림 · 🟢 슈퍼트렌드 · 🎯 볼린저 하단+RSI 반등 · 🎀 EMA 리본 눌림 · 🔄 스토캐스틱 RSI 교차 · 🪤 가짜 하락 후 회복
//   (Freqtrade 에 흔한 단타 생각 3가지는 우리 말·우리 코드로 새로 씀 · 코드·글 안 가져옴)
//  나쁜 자리: 🧨 진짜 하락 (두 번 닿은 지지·상자 바닥보다 0.25 ATR↑ 아래 5분봉 마감 · 거래대금 1.5배↑ · 봉 아래 30% 안 마감) → 그 코인 30분 안 삼
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => +(+x).toFixed(2);

export const SX = Object.freeze({
  st: { n: 10, k: 3, swing: 2 }, ich: { conv: 9, base: 26, spanB: 52, shift: 26 }, srsi: { n: 14, k: 3, d: 3 }, macd: { f: 12, s: 26, g: 9 },
  ribbon: [8, 13, 21, 34, 55],
  fib: { look: 40, minImp: 4, lo: 0.45, hi: 0.68, deep: 0.786, recent: 4 },
  spring: { volX: 1.5, maxDepth: 1.5, pierce: 0.05 },
  rd: { volX: 1.5, lowPart: 0.3, bars: 6, pen: 1.0, depthA: 0.25, touchA: 0.3 }, // 🧨 진짜 하락: 굳은 지지 0.25 ATR↑ 아래 마감 · 감점 1.0%p · 6봉(30분) 안 삼
});
export const SX_SETUPS = Object.freeze([
  { id: 'md', ko: '📊 MACD 반전' }, { id: 'ic', ko: '☁ 일목균형표' }, { id: 'fb', ko: '🌀 피보나치 되돌림' }, { id: 'st', ko: '🟢 슈퍼트렌드' },
  { id: 'mr', ko: '🎯 볼린저 하단 + RSI 반등' }, { id: 'rb', ko: '🎀 EMA 리본 정배열 눌림' }, { id: 'sx', ko: '🔄 스토캐스틱 RSI 과매도 교차' }, { id: 'sp', ko: '🪤 가짜 하락 후 회복' },
]);
export const SX_IDS = SX_SETUPS.map(s => s.id);

// ── 지표 ──────────────────────────────────────────────────────────────────
// EMA: 첫 값에서 시작 (trading-signals EMA 와 같음)
export function emaFirst(c, n, N, from = 0) {
  const out = new Float64Array(n).fill(NaN), k = 2 / (N + 1); let e = NaN;
  for (let i = from; i < n; i++) { const x = c[i]; if (!fin(x)) continue; e = fin(e) ? x * k + e * (1 - k) : x; out[i] = e; }
  return out;
}
// MACD: 빠른·느린 EMA 는 첫 봉부터 · 시그널은 느린 기간(26)째 봉부터 MACD 값을 첫 값으로 (trading-signals MACD 와 같음)
export function macdArr(c, n, P = SX.macd) {
  const f = emaFirst(c, n, P.f), s = emaFirst(c, n, P.s), line = new Float64Array(n).fill(NaN);
  for (let i = P.s - 1; i < n; i++) line[i] = f[i] - s[i];
  const sig = emaFirst(line, n, P.g, P.s - 1), hist = new Float64Array(n).fill(NaN);
  for (let i = P.s - 1; i < n; i++) hist[i] = line[i] - sig[i];
  return { line, sig, hist };
}
// 와일더 평균: 첫 N 개 단순 평균에서 시작 → 이후 (값 − 앞)/N (trading-signals WSMA 와 같음)
function wsma(xs, n, N, from = 0) {
  const out = new Float64Array(n).fill(NaN); let s = 0, k = 0, w = NaN;
  for (let i = from; i < n; i++) { const x = xs[i]; if (fin(w)) { w += (x - w) / N; out[i] = w; continue; } s += x; k++; if (k === N) { w = s / N; out[i] = w; } }
  return out;
}
// 와일더 ATR: 첫 봉 TR = 고가−저가 (trading-signals ATR 와 같음)
export function atrW(S, N) {
  const { n, h, l, c } = S, tr = new Float64Array(n);
  for (let i = 0; i < n; i++) tr[i] = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i];
  return wsma(tr, n, N);
}
// 와일더 RSI (trading-signals RSI 와 같음: 오른 폭·내린 폭 각각 와일더 평균 · 내린 폭 0이면 100)
export function rsiW(c, n, N = 14) {
  const g = new Float64Array(n), d = new Float64Array(n);
  for (let i = 1; i < n; i++) { const ch = c[i] - c[i - 1]; g[i] = ch > 0 ? ch : 0; d[i] = ch > 0 ? 0 : -ch; }
  const ag = wsma(g, n, N, 1), ad = wsma(d, n, N, 1), out = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (fin(ag[i])) out[i] = ad[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / ad[i]);
  return out;
}
const smaArr = (xs, n, N) => { const out = new Float64Array(n).fill(NaN); let s = 0, k = 0; const q = []; for (let i = 0; i < n; i++) { const x = xs[i]; if (!fin(x)) { s = 0; k = 0; q.length = 0; continue; } q.push(x); s += x; k++; if (q.length > N) { s -= q.shift(); k--; } if (k === N) out[i] = s / N; } return out; };
// 스토캐스틱 RSI: 최근 14개 RSI 안 위치(0~1 · 폭 0이면 1) · %K = 3개 평균 · %D = %K 3개 평균 (trading-signals StochasticRSI 와 같음)
export function stochRsi(c, n, P = SX.srsi) {
  const rs = rsiW(c, n, P.n), raw = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (!fin(rs[i]) || i < P.n - 1 || !fin(rs[i - P.n + 1])) continue;
    let lo = Infinity, hi = -Infinity; for (let j = i - P.n + 1; j <= i; j++) { lo = Math.min(lo, rs[j]); hi = Math.max(hi, rs[j]); }
    raw[i] = hi - lo === 0 ? 1 : (rs[i] - lo) / (hi - lo);
  }
  const k = smaArr(raw, n, P.k), d = smaArr(k, n, P.d);
  return { rsi: rs, raw, k, d };
}
// 슈퍼트렌드 (ATR 10 · ×3 · trading-signals SuperTrend 와 같음): line = 위면 아래 띠 · 아래면 위 띠 · up 1/0
export function superTrend(S, P = SX.st) {
  const { n, h, l, c } = S, A = atrW(S, P.n), line = new Float64Array(n).fill(NaN), up = new Int8Array(n).fill(-1);
  let st = null;
  for (let i = 0; i < n; i++) {
    if (!fin(A[i])) continue;
    const hl2 = (h[i] + l[i]) / 2, bu = hl2 + P.k * A[i], bl = hl2 - P.k * A[i];
    let fu, fl, isUp;
    if (!st) { fu = bu; fl = bl; isUp = c[i] > fu; }
    else { fu = bu < st.fu || st.c > st.fu ? bu : st.fu; fl = bl > st.fl || st.c < st.fl ? bl : st.fl; isUp = st.up ? c[i] >= fl : c[i] > fu; }
    st = { c: c[i], fu, fl, up: isUp };
    line[i] = isUp ? fl : fu; up[i] = isUp ? 1 : 0;
  }
  return { line, up, atr: A };
}
// 일목균형표: 전환선(9) · 기준선(26) · 선행 A = (전환+기준)/2 · 선행 B = 52봉 가운데 · 구름(봉 i) = 봉 i−26 의 선행 A·B (미래 봉 안 씀)
export function ichimoku(S, P = SX.ich) {
  const { n, h, l } = S, mid = (N, i) => { let hi = -Infinity, lo = Infinity; for (let j = i - N + 1; j <= i; j++) { if (h[j] > hi) hi = h[j]; if (l[j] < lo) lo = l[j]; } return (hi + lo) / 2; };
  const conv = new Float64Array(n).fill(NaN), base = new Float64Array(n).fill(NaN), sa = new Float64Array(n).fill(NaN), sb = new Float64Array(n).fill(NaN), ca = new Float64Array(n).fill(NaN), cb = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i >= P.conv - 1) conv[i] = mid(P.conv, i);
    if (i >= P.base - 1) { base[i] = mid(P.base, i); sa[i] = (conv[i] + base[i]) / 2; }
    if (i >= P.spanB - 1) sb[i] = mid(P.spanB, i);
    if (i >= P.shift) { ca[i] = sa[i - P.shift]; cb[i] = sb[i - P.shift]; }
  }
  return { conv, base, sa, sb, ca, cb };
}
export function prepX(S, I = {}) {
  const { n, c } = S;
  const m = macdArr(c, n), st = superTrend(S), ic = ichimoku(S), sr = stochRsi(c, n);
  const rib = SX.ribbon.map(N => emaFirst(c, n, N));
  return { macd: m.line, msig: m.sig, mhist: m.hist, stLine: st.line, stUp: st.up, ic, srK: sr.k, srD: sr.d, rsiW: sr.rsi, rib, lo: I.mid && I.up ? I.mid.map((x, i) => 2 * x - I.up[i]) : null };
}

// ── 지지 · 진짜 하락 ───────────────────────────────────────────────────────
const maxH = (S, a, b) => { let m = -Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.h[k] > m) m = S.h[k]; return m; };
const minL = (S, a, b) => { let m = Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.l[k] < m) m = S.l[k]; return m; };
// 봉 k 직전 지지: 확인된 저점 꼭지(k−4 까지 · 양옆 3봉이 닫힌 것만) 중 가장 가까운 아래 · 없으면 앞 48봉 저점 (봉 k 는 안 셈)
export function supportAt(S, I, k, look = 150) {
  const ref = S.c[k - 1]; let best = -Infinity;
  if (I?.piv?.lo) for (let p = k - 4; p >= Math.max(0, k - look); p--) if (I.piv.lo[p] && S.l[p] <= ref && S.l[p] > best) best = S.l[p];
  const box = minL(S, k - 48, k - 1);
  return fin(best) && best > box ? best : box;
}
// 🧨 진짜 하락에 쓰는 굳은 지지 (봉 k 직전): 확인된 저점 꼭지 중 0.3 ATR 안에 다른 꼭지가 하나 더 있는 것(두 번 닿음) 중 가장 가까운 아래 · 없으면 앞 48봉 저점
//  🔧 v196 검사: 아무 작은 꼭지나 지지로 보면 거의 모든 봉이 '진짜 하락'이 됨 → 두 번 닿은 꼭지나 상자 바닥만
export function firmSupportAt(S, I, k, look = 150) {
  const ref = S.c[k - 1], A = I.atr[k] || I.atr[k - 1] || 0, ps = []; let best = -Infinity;
  if (I?.piv?.lo) for (let p = k - 4; p >= Math.max(0, k - look); p--) if (I.piv.lo[p]) ps.push(S.l[p]);
  for (let a = 0; a < ps.length; a++) { const L = ps[a]; if (L > ref || L <= best) continue; for (let b = 0; b < ps.length; b++) if (b !== a && Math.abs(ps[b] - L) <= SX.rd.touchA * A) { best = L; break; } }
  const box = minL(S, k - 48, k - 1);
  return fin(best) && best > box ? best : box;
}
// 🧨 진짜 하락 (봉 k): 굳은 지지보다 0.25 ATR↑ 아래 마감 · 거래대금 1.5배↑ · 종가가 봉 아래 30% 안 → { k, sup, volX }
export function realDropBar(S, I, k) {
  const A = I.atr[k]; if (!(A > 0) || !(I.va[k] > 0) || k < 50) return null;
  const sup = firmSupportAt(S, I, k), rng = S.h[k] - S.l[k], vx = S.v[k] / I.va[k];
  if (S.c[k] < sup - SX.rd.depthA * A && vx >= SX.rd.volX && rng > 0 && (S.c[k] - S.l[k]) <= SX.rd.lowPart * rng) return { k, sup, volX: r2(vx) };
  return null;
}
// 최근 6봉(30분) 안 진짜 하락 → 가장 최근 것 (그 봉 끝 + 30분까지 안 삼)
export function realDropAt(S, I, i) {
  for (let k = i; k > i - SX.rd.bars && k >= 0; k--) { const x = realDropBar(S, I, k); if (x) return { ...x, ago: i - k, until: (S.t[k] + (S.u || 5) + SX.rd.bars * (S.u || 5)) * 60e3 }; }
  return null;
}

// ── 자리 찾기 (detectAt 안에서 부름 · add(id, 세기, 무효선, 목표, 이유) 는 setups.js 것) ──
export function detectX(S, I, i, h1, add, cd) {
  const { o, h, l, c, v } = S, A = I.atr[i], bull = c[i] > o[i], strongClose = bull && (c[i] - l[i]) >= 0.7 * (h[i] - l[i]);
  const vx = I.va[i] > 0 ? v[i] / I.va[i] : 0, X = I.x; if (!X) return;
  const lo2 = Math.min(l[i], l[i - 1]);
  // 📊 MACD: 0 아래에서 시그널 위로 교차(골든) 또는 깊은 히스토그램이 2봉 연속 줄어듦 · 양봉 · 거래대금 1.1배↑ · 1시간 내림 아님
  if (fin(X.mhist[i - 3]) && bull && vx >= 1.1 && h1 >= 0) {
    const H = X.mhist, cross = H[i] > 0 && H[i - 1] <= 0 && X.macd[i] < 0 && X.macd[i] > X.macd[i - 1];
    let deep = Infinity; for (let k = i - 10; k <= i; k++) if (fin(H[k]) && H[k] < deep) deep = H[k];
    const rev = H[i] < 0 && H[i] > H[i - 1] && H[i - 1] > H[i - 2] && H[i - 2] <= H[i - 3] && deep <= -0.15 * A;
    if (cross || rev) add('md', 0.45 + (cross ? 0.1 : 0) + (h1 > 0 ? 0.15 : 0) + (vx >= 1.5 ? 0.1 : 0), minL(S, i - 6, i) - 0.1 * A, null, cross ? `MACD 0 아래 골든 교차 (${r2(X.macd[i] / A)} ATR)` : `MACD 히스토그램 바닥 반전 (최저 ${r2(deep / A)} ATR)`);
  }
  // ☁ 일목: 전환선 > 기준선 교차 + 구름 위 · 또는 구름 위로 돌파 (전환선 > 기준선) · 양봉 · 닫힌 봉 · 구름은 26봉 전 값
  { const ic = X.ic, top = j => Math.max(ic.ca[j], ic.cb[j]);
    if (fin(ic.cb[i - 1]) && fin(ic.base[i - 1]) && bull) {
      const tk = ic.conv[i] > ic.base[i] && ic.conv[i - 1] <= ic.base[i - 1], above = c[i] > top(i), brk = above && c[i - 1] <= top(i - 1) && ic.conv[i] > ic.base[i];
      if ((tk && above) || brk) add('ic', 0.5 + (ic.ca[i] > ic.cb[i] ? 0.1 : 0) + (h1 > 0 ? 0.15 : 0) + (vx >= 1.5 ? 0.1 : 0), Math.min(ic.base[i], top(i), l[i]) - 0.1 * A, null, tk ? '전환선 > 기준선 교차 · 구름 위' : '구름 위로 돌파');
    }
  }
  // 🌀 피보나치: 40봉 안 상승(4 ATR↑) 뒤 0.5~0.618 되돌림(0.45~0.68) 바닥이 최근 4봉 안 · 반전 봉 (캔들 또는 강한 양봉) · 0.786 아래로 안 감
  { const F = SX.fib; let b = -1, H = -Infinity; for (let k = i - F.look; k <= i - 2; k++) if (h[k] > H) { H = h[k]; b = k; }
    if (b > 30) {
      let a = -1, L = Infinity; for (let k = b - 30; k < b; k++) if (l[k] < L) { L = l[k]; a = k; }
      const imp = H - L, pl = minL(S, b + 1, i);
      let plk = -1; for (let k = b + 1; k <= i; k++) if (l[k] === pl) plk = k;
      const rt = imp > 0 ? (H - pl) / imp : 0;
      if (a >= 0 && b - a >= 3 && imp >= F.minImp * A && rt >= F.lo && rt <= F.hi && plk >= i - F.recent && bull && (cd || strongClose) && c[i] > c[i - 1])
        add('fb', 0.5 + (rt >= 0.5 && rt <= 0.618 ? 0.15 : 0) + (h1 > 0 ? 0.15 : 0), Math.min(pl, H - F.deep * imp) - 0.1 * A, H, `상승 ${r2(imp / A)} ATR 의 ${Math.round(rt * 1000) / 10}% 되돌림 뒤 반전`);
    }
  }
  // 🟢 슈퍼트렌드: 아래 → 위로 바뀜 (ATR 10 · ×3) · 양봉 · 거래대금 1.2배↑ · 무효선 = 슈퍼트렌드 선
  //   🔧 v196 검사: 무효선 = 뒤집힌 봉·앞 봉 저점(구조) 과 슈퍼트렌드 선 중 가까운 쪽 − 0.1 ATR (뒤집힐 때 선은 3 ATR 아래라 거의 늘 손실 한도를 넘었음)
  if (X.stUp[i] === 1 && X.stUp[i - 1] === 0 && bull && vx >= 1.2) add('st', 0.45 + (h1 > 0 ? 0.2 : 0) + (vx >= 1.5 ? 0.1 : 0), Math.max(minL(S, i - SX.st.swing + 1, i), X.stLine[i]) - 0.1 * A, null, `슈퍼트렌드 위로 · 선 ${r2((c[i] - X.stLine[i]) / A)} ATR 아래`);
  // 🎯 볼린저 하단 + RSI 저점 반등 (평균 회귀): 앞 봉이 아래 밴드 닿음 · 와일더 RSI 30 아래 · 이번 봉 양봉으로 밴드 안 마감 · RSI 오름 · 목표 = 가운데 선
  if (X.lo && fin(X.lo[i - 1]) && fin(X.rsiW[i]) && bull) {
    const touch = Math.min(l[i - 1], l[i]) <= X.lo[i - 1], rlo = Math.min(X.rsiW[i - 1], X.rsiW[i - 2]);
    if (touch && rlo < 30 && X.rsiW[i] > X.rsiW[i - 1] && c[i] > X.lo[i] && c[i] < I.mid[i] && strongClose) add('mr', 0.45 + (rlo < 25 ? 0.1 : 0) + (h1 >= 0 ? 0.1 : 0) + (cd ? 0.05 : 0), lo2 - 0.2 * A, I.mid[i], `아래 밴드 닿고 RSI ${r2(rlo)} → ${r2(X.rsiW[i])} 반등`);
  }
  // 🎀 EMA 리본 정배열 눌림: 8>13>21>34>55 (3봉 내내) · 리본 폭 0.5 ATR↑ · EMA21 까지 눌림 · 13 위로 강한 양봉 · 1시간 내림 아님
  { const R = X.rib, ord = j => R[0][j] > R[1][j] && R[1][j] > R[2][j] && R[2][j] > R[3][j] && R[3][j] > R[4][j];
    if (h1 >= 0 && ord(i) && ord(i - 1) && ord(i - 2) && R[0][i] - R[4][i] >= 0.5 * A && lo2 <= R[2][i] + 0.2 * A && c[i] > R[1][i] && strongClose && c[i] > c[i - 1])
      add('rb', 0.5 + (h1 > 0 ? 0.2 : 0) + (cd ? 0.05 : 0), Math.min(lo2, R[3][i]) - 0.2 * A, null, 'EMA 8·13·21·34·55 정배열 · 21 까지 눌림 뒤 반등');
  }
  // 🔄 스토캐스틱 RSI 과매도 교차: %K 가 %D 위로 (0.2 아래에서) · 양봉 · 거래대금 1.2배↑ · EMA50 위 또는 1시간 오름
  if (fin(X.srD[i - 1]) && X.srK[i] > X.srD[i] && X.srK[i - 1] <= X.srD[i - 1] && Math.min(X.srK[i - 1], X.srD[i - 1]) < 0.2 && bull && vx >= 1.2 && (c[i] > I.e50[i] || h1 > 0))
    add('sx', 0.45 + (h1 > 0 ? 0.15 : 0) + (c[i] > I.e50[i] ? 0.1 : 0), minL(S, i - 4, i) - 0.15 * A, null, `스토캐스틱 RSI ${r2(X.srK[i - 1])} → ${r2(X.srK[i])} 교차`);
  // 🪤 가짜 하락 후 회복 (스프링): 지지 아래로 꼬리(또는 1봉 마감)가 빠졌다가 1~2봉 안 지지 위로 마감 · 거래대금 1.5배↑ (빠진 봉 또는 회복 봉)
  { const P = SX.spring;
    for (const j of [i, i - 1]) {
      const sup = supportAt(S, I, j), dep = sup - l[j];
      if (!(dep >= P.pierce * A && dep <= P.maxDepth * A)) continue;
      if (j === i - 1 && c[i - 1] >= sup && l[i] < sup) continue; // 두 봉 다 빠짐 → 이번 봉 기준으로 봄
      const vmax = Math.max(v[j], v[i]) / (I.va[j] > 0 ? I.va[j] : Infinity);
      if (c[i] > sup && bull && vmax >= P.volX && !(j === i - 1 && realDropBar(S, I, i - 1))) {
        add('sp', 0.5 + (j === i ? 0.1 : 0) + (vmax >= 2 ? 0.1 : 0) + (h1 >= 0 ? 0.1 : 0), Math.min(l[j], l[i]) - 0.2 * A, null, `지지 ${r2(dep / A)} ATR 아래로 ${j === i ? '꼬리' : '1봉'} 빠졌다 회복 · 거래대금 ${r2(vmax)}배`);
        break;
      }
    }
  }
}
// 이 자리 규칙 숫자 (화면 규칙표)
export const SX_RULES = Object.freeze({
  md: ['MACD(12·26·9) 0 아래 골든 교차 또는 히스토그램(−0.15 ATR↓) 2봉 반전', '양봉 · 거래대금 1.1배↑ · 1시간 내림 아님'],
  ic: ['전환선(9) > 기준선(26) 교차 + 구름(52 · 26봉 밀림) 위', '또는 구름 위로 돌파 · 양봉'],
  fb: ['40봉 안 상승 4 ATR↑ 뒤 45~68% 되돌림 (0.5~0.618 가점)', '바닥이 최근 4봉 안 · 반전 양봉'],
  st: ['슈퍼트렌드(ATR 10 · ×3) 아래 → 위', '양봉 · 거래대금 1.2배↑ · 손절 = 뒤집힌 봉·앞 봉 저점과 선 중 가까운 쪽'],
  mr: ['볼린저(20·2) 아래 밴드 닿음 · 와일더 RSI 30↓', '강한 양봉으로 밴드 안 · RSI 오름 · 목표 가운데 선'],
  rb: ['EMA 8>13>21>34>55 3봉 내내 · 폭 0.5 ATR↑', 'EMA21 까지 눌림 → 13 위 강한 양봉'],
  sx: ['스토캐스틱 RSI(14·3·3) %K > %D 교차 (0.2 아래)', '양봉 · 거래대금 1.2배↑ · EMA50 위 또는 1시간 오름'],
  sp: ['지지 0.05~1.5 ATR 아래로 꼬리/1봉 빠짐 → 1~2봉 안 위로 마감', '거래대금 1.5배↑ · 진짜 하락 봉 아님'],
});
