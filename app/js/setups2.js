// 📚 v208 매매법 공부 1단계: 잘 알려진 단타 자리 9가지 더 (코드 · AI 0원 · 사기만(롱) · 닫힌 봉만 · 봉 i 값은 0..i 봉만 씀)
//  📉 VWAP 눌림 반등 · 📏 VWAP −2σ 되돌림 · ⚓ 바닥 기준 VWAP 되찾기 · 🌄 시작 30분 돌파(KST 9시·0시) · 🤏 NR7·인사이드 봉 돌파
//  🥉 3봉 플레이 · 🅦 쌍바닥 목선 돌파 · 🔀 RSI 상승 다이버전스 · 📶 MACD 0 위 눌림 뒤 재가속
//  지표는 한 번만 계산 (prepY · 세션 VWAP·σ · 시작 30분 범위 · 마지막 두 저점 꼭지) → 봉마다 몇 줄만 봄 (빠르게)
//  모두 처음엔 📚 공부 중(그림자): 1년 시험(setups backtest) 성적이 믿을 만하고 기대 수익이 문턱 이상일 때만 살 때 씀 (예전 자리와 같은 길)
//  손절이 1.2% 보다 멀면 안 삼 (v199 규칙 그대로) · 나쁜 자리 감점·🧨 진짜 하락 막음 그대로
const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2);

export const S2 = Object.freeze({
  vp: { trendN: 12, above: 9, touch: 0.15, stopK: 0.3, sessMin: 60, hlLook: 36, volFall: 0.9 }, // 📉 VWAP 눌림 반등
  vb: { k: 2, kStop: 3, sessMin: 120, sdMin: 0.3 }, // 📏 VWAP −2σ 되돌림 (손절 −3σ)
  av: { look: 60, minAgo: 6, below: 2, volX: 1.2, rally: 2 }, // ⚓ 바닥 기준 VWAP 되찾기
  or: { min: 30, hours: 3, volX: 1.5, maxA: 3 }, // 🌄 시작 30분 돌파
  nr: { n: 7, volX: 1.2, ext: 1 }, // 🤏 NR7·인사이드 봉 돌파
  t3: { ign: 1.8, top: 0.25, volX: 2, rest: 0.5 }, // 🥉 3봉 플레이
  db: { eq: 0.4, gap: 6, span: 60, depth: 1.5, volX: 1.2 }, // 🅦 쌍바닥
  dv: { gap: 5, span: 40, rsiMax: 40, d: 2, recent: 8 }, // 🔀 RSI 다이버전스
  mz: { look: 8, dip: 0.05 }, // 📶 MACD 0 위 재가속
});
export const S2_SETUPS = Object.freeze([
  { id: 'vp', ko: '📉 VWAP 눌림 반등' }, { id: 'vb', ko: '📏 VWAP −2σ 되돌림' }, { id: 'av', ko: '⚓ 바닥 기준 VWAP 되찾기' },
  { id: 'or', ko: '🌄 시작 30분 돌파' }, { id: 'nr', ko: '🤏 NR7·인사이드 봉 돌파' }, { id: 't3', ko: '🥉 3봉 플레이' },
  { id: 'db', ko: '🅦 쌍바닥 목선 돌파' }, { id: 'dv', ko: '🔀 RSI 상승 다이버전스' }, { id: 'mz', ko: '📶 MACD 0 위 재가속' },
]);
export const S2_IDS = Object.freeze(S2_SETUPS.map(s => s.id));
// 반등형(하락 역행이 자리 모양) → 손으로 정한 하락 감점 안 씀 (setups DOWN_FREE)
export const S2_DOWN_FREE = Object.freeze(['vb', 'db', 'dv']);
// 화면 규칙표 (살 때 두 줄) · 손절 · 직원 수첩용 한 줄
export const S2_RULES = Object.freeze({
  vp: ['세션(KST 0시) VWAP 위 12봉 중 9봉↑ · VWAP 오름 · 저점 높임', 'VWAP ±0.15 ATR 까지 거래 줄며 눌림 → 강한 양봉으로 위 마감'],
  vb: ['세션 2시간↑ · 앞 봉이 VWAP −2σ 아래 닿음 (σ 0.3 ATR↑)', '양봉으로 −2σ 안 마감 · 목표 VWAP'],
  av: ['60봉 바닥(6봉↑ 전 · 뒤로 2 ATR↑ 오름)부터 잰 VWAP', '최근 4봉 중 2봉↑ 아래 → 거래대금 1.2배↑ 양봉으로 되찾음'],
  or: ['KST 9시·0시 첫 30분 고저 (폭 3 ATR↓)', '3시간 안 첫 마감 돌파 · 거래대금 1.5배↑ · 목표 폭만큼 위'],
  nr: ['앞 봉이 7봉 중 가장 좁음(NR7) 또는 인사이드 봉 · EMA20>EMA50', '그 봉 고점 위 양봉 마감 (1 ATR 안) · 거래대금 1.2배↑'],
  t3: ['점화 봉: 1.8 ATR↑ 양봉 · 위 25% 마감 · 거래대금 2배↑', '쉼 봉: 폭 절반↓ · 점화 봉 위쪽 절반 → 두 봉 고점 돌파'],
  db: ['확인된 저점 꼭지 둘 (6~60봉 · 차이 0.4 ATR↓ · 깊이 1.5 ATR↑)', '목선(두 바닥 사이 고점) 첫 마감 돌파 · 거래대금 1.2배↑'],
  dv: ['저점 꼭지 둘: 가격은 더 낮게 · 와일더 RSI 는 2↑ 높게 (첫 RSI 40↓)', '두 번째 바닥 8봉 안 · 그 뒤 고점 첫 마감 돌파'],
  mz: ['MACD 선 8봉 내내 0 위 · EMA20>EMA50', '히스토그램 −0.05 ATR↓ 눌렸다 0 위로 · 양봉'],
});
export const S2_STOPS = Object.freeze({
  vp: '눌림 저점 − 0.1 ATR 과 VWAP − 0.3 ATR 중 낮은 쪽', vb: 'VWAP −3σ 와 저점 − 0.1 ATR 중 낮은 쪽', av: '5봉 저점 − 0.1 ATR',
  or: '시작 범위 가운데 − 0.1 ATR', nr: '좁은 봉 저점 − 0.1 ATR', t3: '쉼 봉 저점 − 0.1 ATR', db: '두 번째 바닥 − 0.1 ATR', dv: '두 번째 바닥 − 0.15 ATR', mz: '7봉 저점 − 0.1 ATR',
});
export const S2_SHORT = Object.freeze({
  vp: 'VWAP 위 추세서 VWAP까지 거래 줄며 눌림→양봉', vb: 'VWAP−2σ 닿고 안으로 양봉·목표 VWAP', av: '바닥 기준 VWAP 되찾기+거래대금',
  or: '9시·0시 첫30분 고점 첫 돌파+거래대금', nr: '좁은 봉(NR7·인사이드) 고점 돌파', t3: '큰 양봉→작은 쉼→고점 돌파',
  db: '쌍바닥 목선 첫 돌파', dv: '가격 저점↓·RSI 저점↑ 뒤 고점 돌파', mz: 'MACD 0 위 눌림 뒤 히스토그램 +전환',
});

const maxH = (S, a, b) => { let m = -Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.h[k] > m) m = S.h[k]; return m; };
const minL = (S, a, b) => { let m = Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.l[k] < m) m = S.l[k]; return m; };

// ── 공통 지표 (한 번만 · 봉 i 값은 0..i) ─────────────────────────────────
//  sv/sd: 세션 VWAP·σ (KST 0시에 새로 · 거래대금 가중 · 기준값 빼고 더해 큰 가격도 정확) · sMin: 세션 시작부터 봉 끝까지 분 · sHi: 세션 고점
//  orH/orL: KST 0시·9시 시작 30분 고저 (30분 끝난 봉부터) · orUp: 그 뒤 고점 위 마감 횟수 (봉 i 포함) · orMin: 시작부터 분 · orA: 0|9
//  pl1/pl2: 확인된 저점 꼭지 (양옆 pk 봉 · 봉 i 에서 이미 확인된 것만: p ≤ i − pk) 가장 최근 · 그 앞
export function prepY(S, I, pk = 3) {
  const { n, t, h, l, c, v } = S, u = S.u || 5, P = S2.or;
  const sv = new Float64Array(n).fill(NaN), sd = new Float64Array(n).fill(NaN), sMin = new Float64Array(n), sHi = new Float64Array(n);
  const orH = new Float64Array(n).fill(NaN), orL = new Float64Array(n).fill(NaN), orUp = new Uint16Array(n), orMin = new Float64Array(n), orA = new Uint8Array(n);
  const pl1 = new Int32Array(n).fill(-1), pl2 = new Int32Array(n).fill(-1);
  let day = null, ref = 0, sw = 0, sx = 0, sx2 = 0, hi = -Infinity, d0 = 0;
  let anc = null, oh = -Infinity, ol = Infinity, ok = false, brk = 0, a1 = -1, a2 = -1;
  const lo = I?.piv?.lo;
  for (let i = 0; i < n; i++) {
    const km = t[i] + 540, dk = Math.floor(km / 1440);
    if (dk !== day) { day = dk; ref = (h[i] + l[i] + c[i]) / 3; sw = 0; sx = 0; sx2 = 0; hi = -Infinity; d0 = dk * 1440 - 540; }
    const tp = (h[i] + l[i] + c[i]) / 3 - ref, w = v[i] > 0 ? v[i] : 0;
    sw += w; sx += w * tp; sx2 += w * tp * tp; if (h[i] > hi) hi = h[i];
    if (sw > 0) { const m = sx / sw; sv[i] = ref + m; sd[i] = Math.sqrt(Math.max(0, sx2 / sw - m * m)); } else { sv[i] = c[i]; sd[i] = 0; }
    sMin[i] = t[i] + u - d0; sHi[i] = hi;
    const mod = km - dk * 1440, ak = dk * 1440 + (mod >= 540 ? 540 : 0) - 540;
    if (ak !== anc) { anc = ak; oh = -Infinity; ol = Infinity; ok = false; brk = 0; }
    if (t[i] < anc + P.min) { if (h[i] > oh) oh = h[i]; if (l[i] < ol) ol = l[i]; if (t[i] + u >= anc + P.min) ok = true; }
    else if (oh > -Infinity) ok = true;
    orMin[i] = t[i] + u - anc; orA[i] = (anc + 540) % 1440 === 540 ? 9 : 0;
    if (ok) { orH[i] = oh; orL[i] = ol; if (t[i] >= anc + P.min && c[i] > oh) brk++; orUp[i] = Math.min(brk, 65535); }
    const p = i - pk; if (lo && p >= 0 && lo[p]) { a2 = a1; a1 = p; }
    pl1[i] = a1; pl2[i] = a2;
  }
  return { sv, sd, sMin, sHi, orH, orL, orUp, orMin, orA, pl1, pl2 };
}

// ── 자리 찾기 (detectAt 안에서 부름 · add(id, 세기, 무효선, 목표, 이유) 는 setups.js 것) ──
export function detectY(S, I, i, h1, add, cd) {
  const Y = I.y, X = I.x; if (!Y) return;
  const { o, h, l, c, v } = S, A = I.atr[i], u = S.u || 5, bull = c[i] > o[i], rng = h[i] - l[i], strongClose = bull && (c[i] - l[i]) >= 0.7 * rng;
  const vx = I.va[i] > 0 ? v[i] / I.va[i] : 0;
  // 📉 VWAP 눌림 반등: 세션 VWAP 위 추세(12봉 중 9봉↑ 위 마감 · VWAP 오름 · 1시간 내림 아님) · 저점 높임 · VWAP ±0.15 ATR 까지 거래 줄며 눌림 → 강한 양봉으로 다시 위
  { const P = S2.vp, sv = Y.sv[i];
    if (h1 >= 0 && Y.sMin[i] >= Math.max(P.sessMin, (P.trendN + 1) * u) && fin(sv) && sv > Y.sv[i - 6]) {
      let ab = 0; for (let k = i - P.trendN; k <= i - 1; k++) if (c[k] > Y.sv[k]) ab++;
      const dI = Math.abs(l[i] - sv), d1 = Math.abs(l[i - 1] - Y.sv[i - 1]), touch = Math.min(dI, d1) <= P.touch * A, lo2 = Math.min(l[i], l[i - 1]);
      const p = Y.pl1[i], prevLo = p >= 0 && p >= i - P.hlLook ? l[p] : minL(S, i - 24, i - 6);
      let vd = 0, vu = 0; for (let k = i - 3; k <= i - 1; k++) vd += v[k]; for (let k = i - 9; k <= i - 4; k++) vu += v[k]; vd /= 3; vu /= 6;
      if (ab >= P.above && touch && prevLo < lo2 && vu > 0 && vd < P.volFall * vu && strongClose && c[i] > c[i - 1] && c[i] > sv + 0.05 * A)
        add('vp', 0.5 + (h1 > 0 ? 0.2 : 0) + (ab >= P.trendN - 1 ? 0.1 : 0), Math.min(lo2 - 0.1 * A, sv - P.stopK * A), Y.sHi[i], `세션 VWAP 위 ${ab}/${P.trendN}봉 · VWAP까지 ${r2(Math.min(dI, d1) / A)} ATR 눌림 · 거래 ${r2(vd / vu)}배로 줄며 · 저점 높임`);
    }
  }
  // 📏 VWAP −2σ 되돌림: 세션 2시간↑ · 앞 봉(또는 이번 봉)이 −2σ 아래 닿음 → 양봉으로 −2σ 안 마감 (VWAP 아래) · 목표 VWAP · 손절 −3σ 와 저점 중 낮은 쪽
  { const P = S2.vb, sv = Y.sv[i], sd = Y.sd[i];
    if (Y.sMin[i] >= P.sessMin && fin(sd) && sd >= P.sdMin * A && bull && strongClose) {
      const b1 = Y.sv[i - 1] - P.k * Y.sd[i - 1], b0 = sv - P.k * sd, lo2 = Math.min(l[i], l[i - 1]);
      if ((l[i - 1] <= b1 || l[i] <= b0) && c[i] > b0 && c[i] < sv - 0.2 * A)
        add('vb', 0.45 + (h1 >= 0 ? 0.1 : 0) + (lo2 <= sv - 2.5 * sd ? 0.1 : 0), Math.min(lo2 - 0.1 * A, sv - P.kStop * sd), sv, `VWAP −${r2((sv - lo2) / sd)}σ 닿고 안으로 양봉 · VWAP까지 ${r2((sv - c[i]) / A)} ATR`);
    }
  }
  // ⚓ 바닥 기준 VWAP 되찾기: 60봉 안 가장 낮은 저점(6봉↑ 전 · 뒤로 2 ATR↑ 오름)부터 잰 VWAP · 최근 4봉 중 2봉↑ 아래 마감 → 거래대금 1.2배↑ 양봉으로 위 · 바닥 안 깸
  { const P = S2.av;
    if (bull && vx >= P.volX && i > P.look) {
      let a = -1, L = Infinity; for (let k = i - P.look; k <= i - P.minAgo; k++) if (l[k] < L) { L = l[k]; a = k; }
      if (a >= 0 && maxH(S, a, i) - L >= P.rally * A && minL(S, i - 4, i) > L) {
        let pv = 0, vv = 0, below = 0, av = NaN;
        for (let k = a; k <= i; k++) { const w = v[k] > 0 ? v[k] : 0; pv += w * ((h[k] + l[k] + c[k]) / 3 - L); vv += w; av = vv > 0 ? L + pv / vv : NaN; if (k >= i - 4 && k <= i - 1 && fin(av) && c[k] < av) below++; }
        if (fin(av) && below >= P.below && c[i] > av + 0.05 * A)
          add('av', 0.45 + (h1 >= 0 ? 0.15 : 0) + (vx >= 2 ? 0.1 : 0), minL(S, i - 4, i) - 0.1 * A, null, `${i - a}봉 전 바닥부터 잰 VWAP 되찾음 · 아래 ${below}/4봉 · 거래대금 ${r2(vx)}배`);
      }
    }
  }
  // 🌄 시작 30분 돌파: KST 9시·0시 첫 30분 고저 (폭 3 ATR↓) · 3시간 안 첫 고점 위 마감 · 거래대금 1.5배↑ · 손절 범위 가운데 · 목표 폭만큼 위
  { const P = S2.or, H = Y.orH[i], L = Y.orL[i];
    if (fin(H) && Y.orUp[i] === 1 && c[i] > H && Y.orMin[i] <= P.hours * 60 && bull && vx >= P.volX) {
      const w = H - L;
      if (w > 0 && w <= P.maxA * A) add('or', 0.5 + (h1 > 0 ? 0.15 : 0) + (Y.orA[i] === 9 ? 0.1 : 0) + (vx >= 2.5 ? 0.1 : 0), (H + L) / 2 - 0.1 * A, H + w, `KST ${Y.orA[i]}시 첫 30분 고점 첫 돌파 · 폭 ${r2(w / A)} ATR · 거래대금 ${r2(vx)}배`);
    }
  }
  // 🤏 NR7·인사이드 봉 돌파: 앞 봉이 7봉 중 가장 좁거나(NR7) 그 앞 봉 안에 들어감(인사이드) · 위 추세(EMA20>EMA50 · 종가>EMA50 · 1시간 내림 아님) · 그 봉 고점 위 양봉 마감(1 ATR 안) · 거래대금 1.2배↑
  { const P = S2.nr, j = i - 1, rj = h[j] - l[j];
    if (rj > 0 && h1 >= 0 && bull && vx >= P.volX && c[i] > h[j] && c[i] - h[j] <= P.ext * A && I.e20[i] > I.e50[i] && c[i] > I.e50[i]) {
      let nr7 = true; for (let k = j - P.n + 1; k < j; k++) if (!(h[k] - l[k] > rj)) { nr7 = false; break; }
      const ins = h[j] <= h[j - 1] && l[j] >= l[j - 1];
      if (nr7 || ins) add('nr', 0.45 + (nr7 && ins ? 0.15 : 0) + (h1 > 0 ? 0.15 : 0), l[j] - 0.1 * A, null, `${nr7 ? 'NR7' : ''}${nr7 && ins ? '·' : ''}${ins ? '인사이드' : ''} 봉(폭 ${r2(rj / A)} ATR) 고점 돌파 · 거래대금 ${r2(vx)}배`);
    }
  }
  // 🥉 3봉 플레이: 점화 봉(1.8 ATR↑ 양봉 · 위 25% 마감 · 거래대금 2배↑) → 쉼 봉(폭 절반↓ · 점화 봉 위쪽 절반) → 두 봉 고점 위 마감
  { const P = S2.t3, g = i - 2, r = i - 1, rg = h[g] - l[g];
    if (bull && rg >= P.ign * A && c[g] > o[g] && h[g] - c[g] <= P.top * rg && I.va[g] > 0 && v[g] >= P.volX * I.va[g]
      && h[r] - l[r] <= P.rest * rg && l[r] >= l[g] + 0.5 * rg && c[i] > Math.max(h[g], h[r]))
      add('t3', 0.5 + (h1 >= 0 ? 0.15 : 0) + (vx >= 1.5 ? 0.1 : 0), l[r] - 0.1 * A, h[g] + rg, `점화 봉 ${r2(rg / A)} ATR · 거래대금 ${r2(v[g] / I.va[g])}배 → 쉼 봉 ${r2((h[r] - l[r]) / rg * 100)}% → 돌파`);
  }
  // 🅦 쌍바닥 목선 돌파: 마지막 두 저점 꼭지 (6~60봉 · 차이 0.4 ATR↓ · 목선까지 깊이 1.5 ATR↑) · 두 번째 바닥 뒤 처음 목선 위 마감 · 거래대금 1.2배↑ · 목표 깊이만큼 위
  { const P = S2.db, p2 = Y.pl1[i], p1 = Y.pl2[i];
    if (p1 >= 0 && p2 - p1 >= P.gap && i - p1 <= P.span && Math.abs(l[p1] - l[p2]) <= P.eq * A && bull && vx >= P.volX) {
      const neck = maxH(S, p1 + 1, p2 - 1), bot = Math.min(l[p1], l[p2]), dep = neck - bot;
      let first = true; for (let k = p2; k <= i - 1; k++) if (c[k] > neck) { first = false; break; }
      if (dep >= P.depth * A && first && c[i] > neck && minL(S, p2 + 1, i) > bot)
        add('db', 0.5 + (l[p2] >= l[p1] ? 0.1 : 0) + (h1 >= 0 ? 0.1 : 0), l[p2] - 0.1 * A, neck + dep, `쌍바닥 (${p2 - p1}봉 사이 · 차이 ${r2(Math.abs(l[p1] - l[p2]) / A)} ATR) 목선 돌파 · 깊이 ${r2(dep / A)} ATR`);
    }
  }
  // 🔀 RSI 상승 다이버전스: 마지막 두 저점 꼭지 (5~40봉) 가격은 더 낮게 · 와일더 RSI 는 2↑ 높게 (첫 RSI 40↓) · 두 번째 바닥 8봉 안 · 바닥 안 깸 · 그 뒤 고점 첫 마감 돌파
  { const P = S2.dv, p2 = Y.pl1[i], p1 = Y.pl2[i], R = X?.rsiW;
    if (R && p1 >= 0 && p2 - p1 >= P.gap && p2 - p1 <= P.span && i - p2 <= P.recent && l[p2] < l[p1] && fin(R[p1]) && fin(R[p2]) && R[p1] <= P.rsiMax && R[p2] >= R[p1] + P.d && bull) {
      const top = maxH(S, p2, i - 1);
      if (c[i] > top && c[i - 1] <= maxH(S, p2, i - 2) && minL(S, p2 + 1, i) > l[p2]) {
        const tg = maxH(S, p1 + 1, p2 - 1);
        add('dv', 0.5 + (R[p1] < 30 ? 0.1 : 0) + (h1 >= 0 ? 0.1 : 0), l[p2] - 0.15 * A, tg, `가격 저점 ${r2((l[p2] / l[p1] - 1) * 100)}% 낮게 · RSI ${r2(R[p1])}→${r2(R[p2])} 높게 · 고점 돌파`);
      }
    }
  }
  // 📶 MACD 0 위 재가속: MACD 선 8봉 내내 0 위 · EMA20>EMA50 · 히스토그램 −0.05 ATR↓ 눌렸다 0 위로 · 양봉 · 1시간 내림 아님
  { const P = S2.mz, H = X?.mhist, M = X?.macd;
    if (H && fin(H[i - P.look]) && H[i] > 0 && H[i - 1] <= 0 && bull && h1 >= 0 && I.e20[i] > I.e50[i]) {
      let mMin = Infinity, hMin = Infinity; for (let k = i - P.look; k <= i; k++) { if (M[k] < mMin) mMin = M[k]; if (k < i && H[k] < hMin) hMin = H[k]; }
      if (mMin > 0 && hMin <= -P.dip * A) add('mz', 0.45 + (h1 > 0 ? 0.2 : 0) + (vx >= 1.3 ? 0.1 : 0), minL(S, i - 6, i) - 0.1 * A, null, `MACD 0 위 ${P.look}봉 · 히스토그램 ${r2(hMin / A)} ATR 눌림 뒤 + 전환`);
    }
  }
}
