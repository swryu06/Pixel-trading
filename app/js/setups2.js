// 📚 v208 매매법 공부 1단계: 잘 알려진 단타 자리 9가지 더 (코드 · AI 0원 · 사기만(롱) · 닫힌 봉만 · 봉 i 값은 0..i 봉만 씀)
//  📉 VWAP 눌림 반등 · 📏 VWAP −2σ 되돌림 · ⚓ 바닥 기준 VWAP 되찾기 · 🌄 시작 30분 돌파(KST 9시·0시) · 🤏 NR7·인사이드 봉 돌파
//  🥉 3봉 플레이 · 🅦 쌍바닥 목선 돌파 · 🔀 RSI 상승 다이버전스 · 📶 MACD 0 위 눌림 뒤 재가속
//  지표는 한 번만 계산 (prepY · 세션 VWAP·σ · 시작 30분 범위 · 마지막 두 저점 꼭지) → 봉마다 몇 줄만 봄 (빠르게)
//  📚 2단계 8가지 더: 🛤 켈트너 돌파 · 🐢 돈치안 20 돌파(거북이) · 🟩 슈퍼트렌드 재시험 · 🎴 하이킨아시 전환 · 🧲 매물대 POC 되찾기 · 💯 큰 수 되찾기
//   · 📐 하락 추세선 돌파+저점 높임 · 📅 전날 고점 돌파 (일목 ic · EMA 리본 rb · 유동성 스윕 sp · ADX 눌림(=pb+필터)은 예전 자리와 겹쳐 뺌)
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
  kc: { k: 2, inside: 5, volX: 1.5, ext: 0.8 }, // 🛤 켈트너 돌파 (EMA20 ± 2 ATR)
  dc: { n: 20, exitN: 10, volX: 1.2, ext: 1, maxW: 6, back: 0.8 }, // 🐢 돈치안 20 돌파
  ss: { within: 30, minAgo: 4, away: 1, touch: 0.3 }, // 🟩 슈퍼트렌드 재시험
  ha: { red: 2, wick: 0.05 }, // 🎴 하이킨아시 전환
  pc: { look: 96, bins: 24, minW: 3, below: 2, volX: 1.2, ext: 1 }, // 🧲 매물대 POC 되찾기
  rn: { below: 2, volX: 1.3, ext: 0.8 }, // 💯 큰 수 되찾기
  tb: { gap: 5, span: 80, volX: 1.2, ext: 1 }, // 📐 하락 추세선 돌파 + 저점 높임
  pd: { volX: 1.2, ext: 1, sessMin: 30 }, // 📅 전날 고점 돌파 (전날 전체가 필요 → 5분봉 600개↑ 받는 길에서만 나옴)
  win: 190, // 🔧 v208 검사: 세션 VWAP 은 세션 시작이 190봉 안일 때만 (실제 길 대부분이 봉 200개 → 1년 시험과 같은 자리만 셈)
});
export const S2_SETUPS = Object.freeze([
  { id: 'vp', ko: '📉 VWAP 눌림 반등' }, { id: 'vb', ko: '📏 VWAP −2σ 되돌림' }, { id: 'av', ko: '⚓ 바닥 기준 VWAP 되찾기' },
  { id: 'or', ko: '🌄 시작 30분 돌파' }, { id: 'nr', ko: '🤏 NR7·인사이드 봉 돌파' }, { id: 't3', ko: '🥉 3봉 플레이' },
  { id: 'db', ko: '🅦 쌍바닥 목선 돌파' }, { id: 'dv', ko: '🔀 RSI 상승 다이버전스' }, { id: 'mz', ko: '📶 MACD 0 위 재가속' },
  { id: 'kc', ko: '🛤 켈트너 돌파' }, { id: 'dc', ko: '🐢 돈치안 20 돌파' }, { id: 'ss', ko: '🟩 슈퍼트렌드 재시험' }, { id: 'ha', ko: '🎴 하이킨아시 전환' },
  { id: 'pc', ko: '🧲 매물대 POC 되찾기' }, { id: 'rn', ko: '💯 큰 수 되찾기' }, { id: 'tb', ko: '📐 하락 추세선 돌파' }, { id: 'pd', ko: '📅 전날 고점 돌파' },
]);
export const S2_IDS = Object.freeze(S2_SETUPS.map(s => s.id));
// 반등형(하락 역행이 자리 모양)이지만 🔧 v208 검사: 증명 전엔 기본 감점 그대로 (setups DOWN_FREE 에 안 넣음 · 잰 값이 쌓이면 그쪽)
export const S2_DOWN_FREE = Object.freeze([]);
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
  kc: ['앞 5봉 켈트너 위 선(EMA20 + 2 ATR) 안 · EMA20 오름', '위 선 위 강한 양봉 마감 (0.8 ATR 안) · 거래대금 1.5배↑'],
  dc: ['20봉 고점 첫 마감 돌파 · EMA20>EMA50 · 1시간 오름', '채널 폭 6 ATR↓ · 1 ATR 안 · 거래대금 1.2배↑'],
  ss: ['슈퍼트렌드 위로 바뀐 지 4~30봉 · 그 뒤 선에서 1 ATR↑ 벌어짐', '선 0.3 ATR 안까지 눌림 → 강한 양봉 (선 안 깸)'],
  ha: ['EMA20>EMA50 · 종가>EMA50 · 하이킨아시 빨강 2봉↑ 눌림', '아래꼬리 없는 하이킨아시 초록 + 진짜 양봉'],
  pc: ['최근 96봉 매물대 가장 두꺼운 값(POC · 폭 3 ATR↑)', '앞 4봉 중 2봉↑ 아래 → 거래대금 1.2배↑ 양봉으로 위 (1 ATR 안)'],
  rn: ['큰 수(가격 자릿수의 10%·25%·50% 단위) 아래 4봉 중 2봉↑', '거래대금 1.3배↑ 강한 양봉으로 큰 수 위 (0.8 ATR 안)'],
  tb: ['내려오는 고점 꼭지 둘로 그은 추세선 · 그 뒤 저점 높임', '추세선 첫 마감 돌파 (1 ATR 안) · 거래대금 1.2배↑'],
  pd: ['KST 전날 고점 · 오늘 처음 위 마감 (세션 30분↑)', '1 ATR 안 · 거래대금 1.2배↑ · 1시간 내림 아님'],
});
export const S2_STOPS = Object.freeze({
  vp: '눌림 저점 − 0.1 ATR 과 VWAP − 0.3 ATR 중 낮은 쪽', vb: 'VWAP −3σ 와 저점 − 0.1 ATR 중 낮은 쪽', av: '5봉 저점 − 0.1 ATR',
  or: '시작 범위 가운데 − 0.1 ATR', nr: '좁은 봉 저점 − 0.1 ATR', t3: '쉼 봉 저점 − 0.1 ATR', db: '두 번째 바닥 − 0.1 ATR', dv: '두 번째 바닥 − 0.15 ATR', mz: '7봉 저점 − 0.1 ATR',
  kc: '이번 봉 저점과 위 선 − 0.5 ATR 중 낮은 쪽 − 0.1 ATR', dc: '10봉 저점과 돌파선 − 0.8 ATR 중 높은 쪽 − 0.1 ATR', ss: '눌림 저점과 슈퍼트렌드 선 중 낮은 쪽 − 0.15 ATR',
  ha: '5봉 저점 − 0.1 ATR', pc: '눌림 저점과 POC − 0.4 ATR 중 낮은 쪽 − 0.1 ATR', rn: '눌림 저점과 큰 수 − 0.3 ATR 중 낮은 쪽 − 0.1 ATR',
  tb: '높인 저점과 4봉 저점 중 높은 쪽 − 0.1 ATR', pd: '이번 봉 저점과 전날 고점 − 0.4 ATR 중 낮은 쪽 − 0.1 ATR',
});
export const S2_SHORT = Object.freeze({
  vp: 'VWAP 위 추세서 VWAP까지 거래 줄며 눌림→양봉', vb: 'VWAP−2σ 닿고 안으로 양봉·목표 VWAP', av: '바닥 기준 VWAP 되찾기+거래대금',
  or: '9시·0시 첫30분 고점 첫 돌파+거래대금', nr: '좁은 봉(NR7·인사이드) 고점 돌파', t3: '큰 양봉→작은 쉼→고점 돌파',
  db: '쌍바닥 목선 첫 돌파', dv: '가격 저점↓·RSI 저점↑ 뒤 고점 돌파', mz: 'MACD 0 위 눌림 뒤 히스토그램 +전환',
  kc: 'EMA20+2ATR 위 거래대금 돌파', dc: '20봉 고점 첫 돌파(추세 필터)', ss: '슈퍼트렌드 선까지 눌림→양봉', ha: '하이킨아시 빨강 눌림→꼬리 없는 초록',
  pc: '96봉 POC 아래→위 되찾기', rn: '큰 수 아래→위 되찾기', tb: '하락 추세선 첫 돌파+저점 높임', pd: '전날 고점 오늘 첫 돌파',
});

const maxH = (S, a, b) => { let m = -Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.h[k] > m) m = S.h[k]; return m; };
const minL = (S, a, b) => { let m = Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.l[k] < m) m = S.l[k]; return m; };

// ── 공통 지표 (한 번만 · 봉 i 값은 0..i) ─────────────────────────────────
//  sv/sd: 세션 VWAP·σ (KST 0시에 새로 · 거래대금 가중 · 기준값 빼고 더해 큰 가격도 정확) · sMin: 세션 시작부터 봉 끝까지 분 · sHi: 세션 고점
//  orH/orL: KST 0시·9시 시작 30분 고저 (30분 끝난 봉부터) · orUp: 그 뒤 고점 위 마감 횟수 (봉 i 포함) · orMin: 시작부터 분 · orA: 0|9
//  pl1/pl2: 확인된 저점 꼭지 (양옆 pk 봉 · 봉 i 에서 이미 확인된 것만: p ≤ i − pk) 가장 최근 · 그 앞 · ph1/ph2: 고점 꼭지 같은 규칙
//  haO/haC: 하이킨아시 시가·종가 (앞 봉까지로만) · pdH: KST 전날 고점 · pdUp: 오늘 전날 고점 위 마감 횟수 (봉 i 포함)
export function prepY(S, I, pk = 3) {
  const { n, t, o, h, l, c, v } = S, u = S.u || 5, P = S2.or;
  const ph1 = new Int32Array(n).fill(-1), ph2 = new Int32Array(n).fill(-1), haO = new Float64Array(n), haC = new Float64Array(n), pdH = new Float64Array(n).fill(NaN), pdUp = new Uint16Array(n);
  let b1 = -1, b2 = -1, dHi = -Infinity, pHi = NaN, up = 0, dd = null;
  const hiF = I?.piv?.hi;
  const sv = new Float64Array(n).fill(NaN), sd = new Float64Array(n).fill(NaN), sMin = new Float64Array(n), sHi = new Float64Array(n);
  const orH = new Float64Array(n).fill(NaN), orL = new Float64Array(n).fill(NaN), orUp = new Uint16Array(n), orMin = new Float64Array(n), orA = new Uint8Array(n);
  const pl1 = new Int32Array(n).fill(-1), pl2 = new Int32Array(n).fill(-1);
  let day = null, ref = 0, sw = 0, sx = 0, sx2 = 0, hi = -Infinity, d0 = 0, sOk = false, dOk = false;
  let anc = null, oh = -Infinity, ol = Infinity, ok = false, brk = 0, a1 = -1, a2 = -1, aOk = false;
  const tol = 2 * u; // 🔧 v208 검사: 세션·시작 30분·전날의 첫 봉이 받은 봉 안에 있어야 (빠진 봉 1개까지 봐줌) → 없으면 '모름'(NaN) · 짧은 봉 묶음(실제 5분봉 200개)과 1년 시험이 같은 값
  const lo = I?.piv?.lo;
  for (let i = 0; i < n; i++) {
    const km = t[i] + 540, dk = Math.floor(km / 1440);
    if (dk !== day) { day = dk; ref = (h[i] + l[i] + c[i]) / 3; sw = 0; sx = 0; sx2 = 0; hi = -Infinity; d0 = dk * 1440 - 540; sOk = t[i] - d0 < tol; }
    const tp = (h[i] + l[i] + c[i]) / 3 - ref, w = v[i] > 0 ? v[i] : 0;
    sw += w; sx += w * tp; sx2 += w * tp * tp; if (h[i] > hi) hi = h[i];
    if (!sOk || t[i] - d0 > S2.win * u) { /* 세션 앞이 잘렸거나 190봉보다 앞 → sv·sd NaN */ } else if (sw > 0) { const m = sx / sw; sv[i] = ref + m; sd[i] = Math.sqrt(Math.max(0, sx2 / sw - m * m)); } else { sv[i] = c[i]; sd[i] = 0; }
    sMin[i] = t[i] + u - d0; sHi[i] = fin(sv[i]) ? hi : NaN;
    const mod = km - dk * 1440, ak = dk * 1440 + (mod >= 540 ? 540 : 0) - 540;
    if (ak !== anc) { anc = ak; oh = -Infinity; ol = Infinity; ok = false; brk = 0; aOk = t[i] - anc < tol; }
    if (!aOk) { /* 시작 30분 앞이 잘림 → orH NaN */ } else if (t[i] < anc + P.min) { if (h[i] > oh) oh = h[i]; if (l[i] < ol) ol = l[i]; if (t[i] + u >= anc + P.min) ok = true; }
    else if (oh > -Infinity) ok = true;
    orMin[i] = t[i] + u - anc; orA[i] = (anc + 540) % 1440 === 540 ? 9 : 0;
    if (ok && aOk) { orH[i] = oh; orL[i] = ol; if (t[i] >= anc + P.min && c[i] > oh) brk++; orUp[i] = Math.min(brk, 65535); }
    const p = i - pk; if (lo && p >= 0 && lo[p]) { a2 = a1; a1 = p; }
    pl1[i] = a1; pl2[i] = a2;
    if (hiF && p >= 0 && hiF[p]) { b2 = b1; b1 = p; }
    ph1[i] = b1; ph2[i] = b2;
    haC[i] = (o[i] + h[i] + l[i] + c[i]) / 4; haO[i] = i ? (haO[i - 1] + haC[i - 1]) / 2 : (o[i] + c[i]) / 2;
    if (dk !== dd) { if (dd != null) pHi = dk === dd + 1 && dOk ? dHi : NaN; dd = dk; dHi = -Infinity; up = 0; dOk = sOk; } // 새 KST 날 첫 봉 (하루 건너뛰거나 전날 앞이 잘렸으면 없음)
    if (h[i] > dHi) dHi = h[i];
    if (fin(pHi)) { pdH[i] = pHi; if (c[i] > pHi) up++; pdUp[i] = Math.min(up, 65535); }
  }
  return { sv, sd, sMin, sHi, orH, orL, orUp, orMin, orA, pl1, pl2, ph1, ph2, haO, haC, pdH, pdUp };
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
  // 🛤 켈트너 돌파: 앞 5봉 위 선(EMA20 + 2 ATR) 안 마감 · EMA20 오름 · 1시간 내림 아님 → 위 선 위 강한 양봉 (0.8 ATR 안) · 거래대금 1.5배↑
  { const P = S2.kc, U = I.e20[i] + P.k * A;
    if (h1 >= 0 && strongClose && vx >= P.volX && c[i] > U && c[i] - U <= P.ext * A && I.e20[i] > I.e20[i - 3]) {
      let ins = true; for (let k = i - P.inside; k <= i - 1; k++) if (!(c[k] <= I.e20[k] + P.k * I.atr[k])) { ins = false; break; }
      if (ins) add('kc', 0.45 + (h1 > 0 ? 0.15 : 0) + (vx >= 2.5 ? 0.1 : 0), Math.min(l[i], U - 0.5 * A) - 0.1 * A, null, `켈트너 위 선(EMA20+2 ATR) 돌파 ${r2((c[i] - U) / A)} ATR · 거래대금 ${r2(vx)}배`);
    }
  }
  // 🐢 돈치안 20 돌파 (거북이 · 걸러냄): 20봉 고점 첫 마감 돌파 · EMA20>EMA50 · 종가>EMA50 · 1시간 오름 · 채널 폭 6 ATR↓ · 1 ATR 안 · 거래대금 1.2배↑ (💥 bo 는 되돌림 확인 뒤라 다른 자리)
  { const P = S2.dc;
    if (h1 > 0 && bull && vx >= P.volX && I.e20[i] > I.e50[i] && c[i] > I.e50[i]) {
      const D = maxH(S, i - P.n, i - 1);
      if (c[i] > D && c[i] - D <= P.ext * A && c[i - 1] <= maxH(S, i - P.n - 1, i - 2)) {
        const lo = minL(S, i - P.n, i - 1);
        if (D - lo <= P.maxW * A) add('dc', 0.45 + (vx >= 2 ? 0.15 : 0) + (strongClose ? 0.1 : 0), Math.max(minL(S, i - P.exitN, i - 1), D - P.back * A) - 0.1 * A, null, `20봉 고점 첫 돌파 ${r2((c[i] - D) / A)} ATR · 채널 ${r2((D - lo) / A)} ATR · 거래대금 ${r2(vx)}배`);
      }
    }
  }
  // 🟩 슈퍼트렌드 재시험: 위로 바뀐 지 4~30봉 (그 사이 계속 위) · 그 뒤 선에서 1 ATR↑ 벌어졌다 선 0.3 ATR 안까지 눌림 → 강한 양봉 (🟢 st 는 바뀐 그 봉이라 다른 자리)
  { const P = S2.ss, U = X?.stUp, L = X?.stLine;
    if (U && U[i] === 1 && strongClose && c[i] > c[i - 1] && h1 >= 0) {
      let f = -1; for (let k = i; k >= i - P.within && k >= 1; k--) { if (U[k] !== 1) break; if (U[k - 1] === 0) { f = k; break; } }
      const lo2 = Math.min(l[i], l[i - 1]), ln = L[i];
      if (f >= 0 && i - f >= P.minAgo && lo2 <= ln + P.touch * A && maxH(S, f, i - 2) >= ln + P.away * A)
        add('ss', 0.5 + (h1 > 0 ? 0.15 : 0) + (vx >= 1.3 ? 0.1 : 0), Math.min(lo2, ln) - 0.15 * A, maxH(S, f, i - 1), `슈퍼트렌드 위 ${i - f}봉 · 선 ${r2((lo2 - ln) / A)} ATR 까지 눌림 뒤 양봉`);
    }
  }
  // 🎴 하이킨아시 전환: EMA20>EMA50 · 종가>EMA50 · 앞 2봉↑ 하이킨아시 빨강(눌림) → 아래꼬리 없는 하이킨아시 초록 + 진짜 양봉
  { const P = S2.ha, hO = Y.haO, hC = Y.haC;
    if (h1 >= 0 && bull && I.e20[i] > I.e50[i] && c[i] > I.e50[i] && hC[i] > hO[i] && hO[i] - l[i] <= P.wick * A) {
      let red = 0; for (let k = i - 1; k >= i - 6 && hC[k] < hO[k]; k--) red++;
      if (red >= P.red) add('ha', 0.45 + (h1 > 0 ? 0.15 : 0) + (red >= 3 ? 0.1 : 0), minL(S, i - 4, i) - 0.1 * A, null, `하이킨아시 빨강 ${red}봉 눌림 → 꼬리 없는 초록 (몸통 ${r2((hC[i] - hO[i]) / A)} ATR)`);
    }
  }
  // 🧲 매물대 POC 되찾기: 최근 96봉 거래대금을 대표값 칸(24칸)에 쌓아 가장 두꺼운 칸(POC · 폭 3 ATR↑) · 앞 봉 아래 · 앞 4봉 중 2봉↑ 아래 → 거래대금 1.2배↑ 양봉으로 위 (1 ATR 안)
  { const P = S2.pc;
    if (bull && strongClose && vx >= P.volX && i > P.look) {
      const a = i - P.look, hi = maxH(S, a, i - 1), lo = minL(S, a, i - 1), w = hi - lo;
      if (w >= P.minW * A && c[i] < hi) {
        const bins = new Float64Array(P.bins), bw = w / P.bins;
        for (let k = a; k <= i - 1; k++) { const j = Math.min(P.bins - 1, Math.floor(((h[k] + l[k] + c[k]) / 3 - lo) / bw)); bins[j] += v[k] > 0 ? v[k] : 0; }
        let jb = 0; for (let j = 1; j < P.bins; j++) if (bins[j] > bins[jb]) jb = j;
        const poc = lo + (jb + 0.5) * bw;
        let below = 0; for (let k = i - 4; k <= i - 1; k++) if (c[k] < poc) below++;
        if (c[i - 1] < poc && below >= P.below && c[i] > poc + 0.05 * A && c[i] - poc <= P.ext * A)
          add('pc', 0.45 + (h1 >= 0 ? 0.15 : 0) + (vx >= 2 ? 0.1 : 0), Math.min(Math.min(l[i], l[i - 1]), poc - 0.4 * A) - 0.1 * A, hi, `${P.look}봉 매물대 POC 되찾기 · 아래 ${below}/4봉 · 거래대금 ${r2(vx)}배`);
      }
    }
  }
  // 💯 큰 수 되찾기: 큰 수 = 가격 자릿수(10^k)의 10%(1~2)·25%(2~5)·50%(5~10) 단위 · 앞 4봉 중 2봉↑ 아래 마감 → 거래대금 1.3배↑ 강한 양봉으로 위 (0.8 ATR 안) · 목표 다음 큰 수
  { const P = S2.rn;
    if (h1 >= 0 && strongClose && vx >= P.volX && c[i] > 0) {
      const base = 10 ** Math.floor(Math.log10(c[i])), m = c[i] / base, step = base * (m < 2 ? 0.1 : m < 5 ? 0.25 : 0.5);
      const R = +(Math.floor(c[i] / step + 1e-9) * step).toPrecision(12);
      if (R > 0 && c[i] > R + 0.05 * A && c[i] - R <= P.ext * A && c[i - 1] < R + 0.05 * A) {
        let below = 0; for (let k = i - 4; k <= i - 1; k++) if (c[k] < R) below++;
        if (below >= P.below) add('rn', 0.45 + (h1 > 0 ? 0.15 : 0) + (vx >= 2 ? 0.1 : 0), Math.min(Math.min(l[i], l[i - 1]), R - 0.3 * A) - 0.1 * A, R + step, `큰 수 ${R} 되찾기 · 아래 ${below}/4봉 · 거래대금 ${r2(vx)}배`);
      }
    }
  }
  // 📐 하락 추세선 돌파 + 저점 높임: 확인된 고점 꼭지 둘(5~80봉 · 내려옴)로 그은 선 · 그 뒤 첫 마감 돌파 (1 ATR 안) · 마지막 저점 꼭지가 그 앞보다 높음 · 거래대금 1.2배↑ · 목표 앞 고점
  { const P = S2.tb, q1 = Y.ph1[i], q2 = Y.ph2[i], p1 = Y.pl1[i], p2 = Y.pl2[i];
    if (bull && vx >= P.volX && q2 >= 0 && q1 - q2 >= P.gap && i - q2 <= P.span && h[q1] < h[q2] && p1 > q2 && p2 >= 0 && l[p1] > l[p2] + 0.1 * A && minL(S, p1 + 1, i) > l[p1]) { // 🔧 v208 검사: 그 뒤 더 낮은 저점(아직 꼭지 확인 전)이 없어야
      const sl = (h[q1] - h[q2]) / (q1 - q2), ln = k => h[q1] + sl * (k - q1), Li = ln(i);
      let first = true; for (let k = q1 + 1; k <= i - 1; k++) if (c[k] > ln(k)) { first = false; break; }
      const stp = Math.max(l[p1], minL(S, i - 3, i)) - 0.1 * A;
      if (first && c[i] > Li + 0.05 * A && c[i] - Li <= P.ext * A && stp < c[i])
        add('tb', 0.45 + (h1 >= 0 ? 0.15 : 0) + (vx >= 2 ? 0.1 : 0), stp, h[q2], `고점 꼭지 둘(${q1 - q2}봉 사이) 추세선 첫 돌파 · 저점 ${r2((l[p1] - l[p2]) / A)} ATR 높임 · 거래대금 ${r2(vx)}배`);
    }
  }
  // 📅 전날 고점 돌파: KST 전날 고점 · 오늘 처음 위 마감 (세션 30분↑) · 1 ATR 안 · 거래대금 1.2배↑ · 1시간 내림 아님 (🌄 or 은 시작 30분 고점이라 다른 자리)
  { const P = S2.pd, D = Y.pdH[i];
    if (fin(D) && Y.pdUp[i] === 1 && c[i] > D && c[i] - D <= P.ext * A && Y.sMin[i] >= P.sessMin && bull && vx >= P.volX && h1 >= 0)
      add('pd', 0.5 + (h1 > 0 ? 0.15 : 0) + (strongClose ? 0.1 : 0), Math.min(l[i], D - 0.4 * A) - 0.1 * A, null, `KST 전날 고점 오늘 첫 돌파 ${r2((c[i] - D) / A)} ATR · 거래대금 ${r2(vx)}배`);
  }
}
