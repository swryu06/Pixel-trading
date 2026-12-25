// 📐 v195 차트 단타 자리 (코드 · AI 0원 · 빗썸 공개 봉만 · 새 주소 없음)
//  ① 자리 찾기: 5분봉(살 때) · 15분봉(1년 시험)에서 단타 자리 9가지 + 🕯 캔들(확인 가점만) + 나쁜 자리 4가지(감점)
//     봉 i = 닫힌 마지막 봉 · i 까지만 봄 (미래 봉 안 씀 · 🔭 suLook 검사) · 1시간·4시간 방향은 같은 봉을 닫힌 시간 단위로 묶어 계산
//  ② 이 자리 1년 성적: 받아 둔 차트(chartcache 'ptc': 15분봉 1년 · 5분봉 90일)로 코인×자리마다
//     신호 봉 다음 봉 시가에 샀다면 → 그 자리의 손절·목표 + 우리 매도 규칙(20분 점검 · 60분 정리) → 비용(수수료·미끄러짐 왕복) 뺀 승률·평균·이익 비율
//     코인마다 6시간에 한 번만 (한 번에 한 코인 · 쉬어 가며 · 회의를 안 막음) · 폰 저장 'setupStats' (작음 · 백업 안 함, 다시 계산하면 됨)
//     표본이 적으면 전체 코인 같은 자리 평균 쪽으로 줄여 봄 (n/(n+20)) · 전체도 적으면 보수적 사전값(−0.05%) 쪽으로
//  ③ 후보 · 점수: 기대 수익 EV = 줄인 평균 − 나쁜 자리 감점(🔧 v199 시험에서 잰 값 · 세기는 순서만) · 📐 차트 자리 칸 = EV × 4 (−1.5~+3)
//  ⚙ chartScalp: 'on'(기본) | 'off'(예전 그대로)
import { load, save } from './store.js';
import { exitWhy, xoOpt } from './analog.js';
import { SCALP } from './sim.js';
import { fdHard } from './risk.js';
import { costOf } from './slippage.js'; // 🔬 v200 비용 한 곳 // 🪤 v196 비상 손절선
import { NEWS_FREED, NEWS_NOTBAD } from './newswatch.js';
import { NEWS_SEVERE, NEWS_WARN } from './newssev.js'; // 🚫 v228 큰 악재(막음)는 그 코인 자체 큰 사고만 · 나머지 악재는 경고(막지 않음)
import { SX, SX_SETUPS, SX_IDS, SX_RULES, prepX, detectX, realDropAt } from './setupsx.js'; // 📐 v196 자리 8가지 더 · 🧨 진짜 하락
import { S2_SETUPS, S2_IDS, S2_DOWN_FREE, prepY, detectY } from './setups2.js'; // 📚 v208 매매법 공부 (자리 9가지 더 · 처음엔 그림자)
import { patternsAt, patWeights, qAdd, qSum, CP, CP_KO } from './candlepat.js'; // 🕯 v196 캔들 패턴 (technicalindicators · MIT)
import { cg2Line } from './confgate.js'; import { calLine } from './confcal.js'; // 🎯 v206 확신도 눈금 // 🔧 v199 확신도 새 식 그림자 상태
import { bsKnobs, bsNow, bsLine, tuneLine, lossOwn } from './buystr.js'; // 💪 v196 매수 강도 (기대 문턱 · 손실 한도 · 합의)
import { RB, binAdd, rbBlocked, rbChip } from './robust.js'; // 🧪 v207 운 거르기
import { s2Bad, s2Resting } from './s2live.js'; // 🟢 v208 매매법 17개 바로 실전 (1년 시험 확실히 손해면 뺌)

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);

export const SU = Object.freeze({
  warm: 120, minN: 20, baseFree: 0.1, kCoin: 20, kAll: 40, prior: -0.05, margin: 0.15, partK: 4, partMin: -1.5, partMax: 3, untrusted: 0.3, coinCap: 1.5,
  taroX: 1.5, simX: 1.5, consK: 5, everyH: 6, tickSec: 60, chunk: 1000, key: 'setupStats', keepCoins: 60,
  minCoins: 5, minAll: 100, rt0: 0.18, grow: 1.3, planMin: 20, planPx: 0.3, busyMaxMin: 10, lookH: 24, // 🔧 v195 검사: 전체 코인 5개·100번↑부터 믿음 · 비용 차이 · 계획 신선도 · 회의 중 쉼
  chaseAtr: 3, chaseRun: 2.5, nearR: 0.5, pivK: 3, look: 150,
  pen: Object.freeze({ chase: 0.3, wick: 0.15, nearR: 0.15, down: 0.25, rd: SX.rd.pen, bearR: CP.bearPen }), // 나쁜 자리 감점 (기대 수익 %p) · 🧨 진짜 하락 1.0 · 🕯 저항 근처 내림 캔들 0.1
  // 🛑 v196 손절 강화: 구조 손절(무효선·슈퍼트렌드) 최소 거리 max(0.5 ATR, 왕복 비용×2) · 손실 한도(⚙ maxLossPct · 비우면 💪 매수 강도 1.5/2.0/2.5%)보다 멀면 안 삼 · 넓히지 않음 · 손절 위치·비상선은 고정 한도(stopCapOf)
  //  🪤 종가 확인 손절: 비상 손절선 = max(손절 − 0.5×(산 값−손절), 산 값×(1−손실 한도)) · 🛟 본전 앞당김: +max(0.6R, 비용×2.5) 에서 본전+비용
  maxLoss: 1.5, skipWide: true, lagN: 2, lagPx: 0.3, seenK: 2, seenWin: 6, rtK: 2, hardK: 0.5, beR: 0.6, beCostK: 2.5, ccWorse: 0.02, ccMinN: 100, ver: 199,
  antiK: 20, antiV: 199, // 🔧 v199 나쁜 자리 감점 = 시험에서 잰 차이 (자리|감점 표본 n 이 손으로 정한 값 쪽으로 antiK 만큼 줄여 봄 · 0 밑으로 안 감)
});
export const SU_MODES = ['on', 'off'];
// 🛑 v196 손실 한도 % (⚙ maxLossPct 직접 적으면 0.5~5 · 비우면 💪 매수 강도 1.5/2.0/2.5 · 🌵 가뭄 완화 포함 · relax false = 고른 강도 그대로)
export const capOf = (cfg, relax = true) => { try { return bsKnobs(cfg || {}, { relax }).loss; } catch { return SU.maxLoss; } };
// 🔧 v196 💪 검사: 손절 규칙(비상 손절선 · 구조 손절 고르기 · 시험 비상선)은 매수 강도·🌵 가뭄 완화와 상관없이 고정 (⚙ maxLossPct 직접 적으면 그 값 · 아니면 1.5)
//  capOf 는 '사도 되나(안 삼)'만 정함
// 🔧 v199 '손절이 너무 멂' 선: 손실 한도와 손절 폭 상한(1.2%) 중 작은 쪽 (무효선을 1.2%로 잘라 지지 위에 걸지 않고 안 삼)
export const suCapOf = (cfg, relax = true) => (SU.skipWide ? Math.min(capOf(cfg, relax), SCALP.stopMax) : capOf(cfg, relax));
export const stopCapOf = cfg => { try { return lossOwn(cfg) ?? SU.maxLoss; } catch { return SU.maxLoss; } };
export const suOn = cfg => cfg?.chartScalp !== 'off' && cfg?.style === 'scalp';
export const SETUPS = Object.freeze([
  { id: 'pb', ko: '📈 눌림 반등' }, { id: 'bo', ko: '💥 거래량 돌파 + 되돌림' }, { id: 'sr', ko: '🧱 지지 반등' }, { id: 'os', ko: '🔻 과매도 반등' },
  { id: 'sq', ko: '🌀 볼린저 스퀴즈 돌파' }, { id: 'fl', ko: '⛰ 깃발·삼각 수렴 돌파' }, { id: 'vw', ko: '🌅 VWAP 회복' }, { id: 'gc', ko: '🔁 이평 골든크로스' },
  { id: 'vs', ko: '⚡ 거래량 급증 초기' }, ...SX_SETUPS, ...S2_SETUPS,
]);
export const NEW_IDS = Object.freeze([...SX_IDS, ...S2_IDS]); // 📐 v196 새 자리 (성적 믿기 전엔 가점 0) · 📚 v208 공부 자리도
export const STUDY_IDS = S2_IDS; const STUDY_SET = new Set(S2_IDS); // 📚 v208 공부 자리 · 🟢 v208 바로 실전: 1년 시험이 확실히 손해(s2Bad)일 때만 살 자리로 안 고름
export const SU_IDS = SETUPS.map(s => s.id);
export const SU_KO = Object.fromEntries([...SETUPS.map(s => [s.id, s.ko]), ['cd', '🕯 캔들 패턴'], ...SETUPS.flatMap(s => [[`${s.id}@1m`, `${s.ko} (1분봉)`], [`${s.id}@15m`, `${s.ko} (15분봉)`]])]); // 🔬 v201 얼리지 않음: 수빈 연구 자리 'rs:<n>' 이름을 더함 · 📐 v203 1분봉·15분봉 자리 (setupstf.js)
// 🔧 v199 반등형 자리(과매도·볼린저 하단·스토캐스틱·스프링)는 하락 추세 역행이 자리 모양 그 자체 → 잰 값이 없을 때 손으로 정한 하락 감점 안 씀
export const DOWN_FREE = Object.freeze(['os', 'mr', 'sx', 'sp', ...S2_DOWN_FREE]);
export const ANTI_KO = Object.freeze({ chase: '추격', wick: '윗꼬리 매물', nearR: '저항 바로 밑', down: '하락 추세 역행', rd: '🧨 진짜 하락', bearR: '🕯 저항 근처 내림 캔들' });
// 🔧 v195 검사: newswatch 악재 낱말 중 큰 것 다 (상폐·거래 중단·상장/거래지원 철회·연기·취소·보류·유출·도난·거래 유의/경고) · '해제'·'자금 유출'은 뺌 (newswatch 와 같은 규칙)
// 🚫 v228 큰 악재(막음): 해킹·탈취·상폐·유의/경고·입출금 중단·프로젝트 상대 소송/제재·팀 체포·메인넷 멈춤·언락만 (newssev.js) · '유출 1위' 같은 돈 흐름 통계·가격 하락 기사는 경고만
const NEWS_BAD = NEWS_SEVERE;
export const HARD_RE = NEWS_BAD;

// ── 봉 → 열 (계산용) ────────────────────────────────────────────────────────
export const barMinOf = b => Math.round(Date.parse(String(b.t).slice(0, 19) + '+09:00') / 60e3);
// 봉 객체 배열 → { n, t(분), o, h, l, c, v, u } · 닫힌 봉만 (at 이 있으면 at 까지 끝난 봉만)
export function colsOf(bars, u, at = null) {
  const xs = (bars || []).filter(b => b && b.open > 0 && b.high > 0 && b.low > 0 && b.close > 0 && fin(barMinOf(b)) && (at == null || (barMinOf(b) + u) * 60e3 <= at));
  const n = xs.length, t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n), v = new Float64Array(n);
  xs.forEach((b, i) => { t[i] = barMinOf(b); o[i] = b.open; h[i] = b.high; l[i] = b.low; c[i] = b.close; v[i] = b.value || 0; });
  return { n, t, o, h, l, c, v, u };
}

// ── 지표 (봉 i 값은 0..i 봉만 씀) ───────────────────────────────────────────
function emaArr(c, n, N) { const out = new Float64Array(n), k = 2 / (N + 1); let e = c[0]; for (let i = 0; i < n; i++) { e = i ? c[i] * k + e * (1 - k) : c[0]; out[i] = e; } return out; }
// 닫힌 1시간·4시간 봉 방향 (+1/0/−1): 봉 51개↑ EMA20>EMA50 & 종가>EMA20 · 21~50개 종가>EMA20 & EMA20 오름 (chartfeat tfDir 와 같은 규칙)
function htfDir(S, per) {
  const { n, t, c, u } = S, out = new Int8Array(n);
  let cnt = 0, e20 = 0, e50 = 0, p20 = 0, cur = null, closed = true, last = 0, dir = 0;
  const k20 = 2 / 21, k50 = 2 / 51;
  const push = px => { cnt++; p20 = e20; if (cnt === 1) { e20 = px; e50 = px; } else { e20 = px * k20 + e20 * (1 - k20); e50 = px * k50 + e50 * (1 - k50); }
    dir = cnt >= 51 ? (e20 > e50 && px > e20 ? 1 : e20 < e50 && px < e20 ? -1 : 0) : cnt >= 21 ? (px > e20 && e20 > p20 ? 1 : px < e20 && e20 < p20 ? -1 : 0) : 0; };
  for (let i = 0; i < n; i++) {
    const b = Math.floor((t[i] + 540) / per); // 한국 시각 기준 묶음
    if (cur != null && b !== cur && !closed) push(last); // 묶음 끝 봉이 빠졌으면 다음 묶음 첫 봉에서 닫음 (그 전 종가)
    if (b !== cur) { cur = b; closed = false; }
    last = c[i];
    if ((t[i] + u + 540) % per === 0) { push(c[i]); closed = true; }
    out[i] = dir;
  }
  return out;
}
// 확인된 꼭지 (양옆 k 봉) · 봉 p 는 p+k 봉이 닫힌 뒤에야 씀
function pivFlags(S, k) {
  const { n, h, l } = S, hi = new Uint8Array(n), lo = new Uint8Array(n);
  for (let i = k; i + k < n; i++) {
    let a = true, b = true;
    for (let j = i - k; j <= i + k && (a || b); j++) { if (j === i) continue; if (j < i ? h[j] >= h[i] : h[j] > h[i]) a = false; if (j < i ? l[j] <= l[i] : l[j] < l[i]) b = false; }
    hi[i] = a ? 1 : 0; lo[i] = b ? 1 : 0;
  }
  return { hi, lo };
}
export function prep(S) {
  const { n, h, l, c, v } = S;
  const e9 = emaArr(c, n, 9), e20 = emaArr(c, n, 20), e21 = emaArr(c, n, 21), e50 = emaArr(c, n, 50);
  const atr = new Float64Array(n).fill(NaN), rsi = new Float64Array(n).fill(NaN), mid = new Float64Array(n).fill(NaN), up = new Float64Array(n).fill(NaN), bw = new Float64Array(n).fill(NaN), va = new Float64Array(n).fill(NaN), vw = new Float64Array(n).fill(NaN);
  let tr = 0, g = 0, d = 0, s1 = 0, s2 = 0, sv = 0, pv = 0, vv = 0;
  const TR = i => Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])), W = 48;
  for (let i = 0; i < n; i++) {
    if (i >= 1) { tr += TR(i); const ch = c[i] - c[i - 1]; if (ch > 0) g += ch; else d -= ch; }
    if (i >= 15) { tr -= TR(i - 14); const ch = c[i - 14] - c[i - 15]; if (ch > 0) g -= ch; else d += ch; }
    if (i >= 14) { atr[i] = tr / 14; rsi[i] = g + d > 1e-12 ? g / (g + d) * 100 : 50; }
    s1 += c[i]; s2 += c[i] * c[i]; if (i >= 20) { s1 -= c[i - 20]; s2 -= c[i - 20] * c[i - 20]; }
    if (i >= 19) { const m = s1 / 20, sd = Math.sqrt(Math.max(0, s2 / 20 - m * m)); mid[i] = m; up[i] = m + 2 * sd; bw[i] = m > 0 ? 4 * sd / m * 100 : NaN; }
    if (i >= 20) va[i] = sv / 20; // 앞 20봉 평균 (봉 i 빼고)
    sv += v[i]; if (i >= 20) sv -= v[i - 20];
    const tp = (h[i] + l[i] + c[i]) / 3; pv += tp * v[i]; vv += v[i]; if (i >= W) { const tq = (h[i - W] + l[i - W] + c[i - W]) / 3; pv -= tq * v[i - W]; vv -= v[i - W]; }
    vw[i] = vv > 0 ? pv / vv : c[i];
  }
  const I = { e9, e20, e21, e50, atr, rsi, mid, up, bw, va, vw, h1: htfDir(S, 60), h4: htfDir(S, 240), piv: pivFlags(S, SU.pivK) };
  I.x = prepX(S, I); // 📐 v196 MACD · 슈퍼트렌드 · 일목 · 스토캐스틱 RSI · 리본 · 볼린저 아래 밴드
  I.y = prepY(S, I, SU.pivK); // 📚 v208 세션 VWAP·σ · 시작 30분 범위 · 저점 꼭지
  return I;
}

// ── 캔들 (확인용) ──────────────────────────────────────────────────────────
export function candleAt(S, i, A) {
  const { o, h, l, c } = S; if (i < 2) return null;
  const body = Math.abs(c[i] - o[i]), rng = h[i] - l[i], lw = Math.min(o[i], c[i]) - l[i], uw = h[i] - Math.max(o[i], c[i]);
  if (rng > 0.3 * A && lw >= 2 * Math.max(body, rng * 0.05) && uw <= Math.max(body, rng * 0.15)) return { k: 'hammer', ko: '망치' };
  if (c[i] > o[i] && c[i - 1] < o[i - 1] && c[i] >= o[i - 1] && o[i] <= c[i - 1] && body > Math.abs(c[i - 1] - o[i - 1])) return { k: 'engulf', ko: '상승 장악형' };
  const b2 = o[i - 2] - c[i - 2], b1 = Math.abs(c[i - 1] - o[i - 1]);
  if (b2 > 0.5 * A && b1 < b2 * 0.4 && c[i] > o[i] && c[i] > (o[i - 2] + c[i - 2]) / 2) return { k: 'star', ko: '모닝스타' };
  return null;
}

// ── 자리 찾기 (봉 i · 닫힌 봉) ────────────────────────────────────────────
//  돌려줌: [{ id, ko, hit:true, strength 0..1, stop(가격), target(가격|null), why }] (맞은 것만)
const maxH = (S, a, b) => { let m = -Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.h[k] > m) m = S.h[k]; return m; };
const minL = (S, a, b) => { let m = Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.l[k] < m) m = S.l[k]; return m; };
export function detectAt(S, I, i, htf = null) {
  const out = [], { o, h, l, c, v } = S, A = I.atr[i];
  if (i < SU.warm || !(A > 0) || i < 60) return out;
  const h1 = htf?.h1 ?? I.h1[i], cd = candleAt(S, i, A), bull = c[i] > o[i], strongClose = bull && (c[i] - l[i]) >= 0.7 * (h[i] - l[i]);
  const vx = I.va[i] > 0 ? v[i] / I.va[i] : 0;
  // 🛑 v196 슈퍼트렌드 선(위 추세 · 값 아래)이 무효선보다 가까우면 손절 후보로 같이 들고 감 (무효선이 손실 한도보다 멀 때만 씀)
  const stL = I.x?.stUp?.[i] === 1 && I.x.stLine[i] < c[i] ? I.x.stLine[i] - 0.1 * A : null;
  const add = (id, strength, stop, target, why) => { if (stop > 0 && stop < c[i]) out.push({ id, ko: SU_KO[id], hit: true, strength: r2(clamp(strength + (cd ? 0.1 : 0), 0, 1)), stop, ...(stL > stop && stL > 0 ? { stopAlt: stL } : {}), target: target > c[i] ? target : null, why: why + (cd ? ` · 🕯 ${cd.ko}` : '') }); };
  // 📈 눌림 반등: 위 추세(1시간 내림 아님 · EMA20>EMA50 · EMA20 오름)에서 EMA20/VWAP 까지 눌렸다가 오르는 봉
  if (h1 >= 0 && I.e20[i] > I.e50[i] && I.e20[i] > I.e20[i - 6]) {
    const lo2 = Math.min(l[i], l[i - 1]), tE = lo2 <= I.e20[i] + 0.3 * A, tV = lo2 <= I.vw[i] + 0.2 * A, touch = tE || tV;
    const ref = tE ? I.e20[i] : I.vw[i]; // 🔧 v195 검사: 닿은 쪽(EMA20 먼저 · 아니면 VWAP) 아래가 무효선
    if (touch && c[i] > I.e20[i] && (cd || (strongClose && c[i] > c[i - 1]))) add('pb', 0.5 + (h1 > 0 ? 0.25 : 0) + (cd ? 0.15 : 0), Math.min(lo2, ref - 0.3 * A) - 0.1 * A, null, `1시간 ${h1 > 0 ? '오름' : '옆'} · EMA20 눌림 뒤 반등`);
  }
  // 💥 거래량 돌파 + 되돌림 확인: 최근 2~8봉 전 20봉 고점을 거래대금 2배↑로 돌파 → 그 줄까지 되돌렸다가 지킴 → 다시 오름
  for (let j = i - 8; j <= i - 2; j++) {
    if (j < 21 || !(I.va[j] > 0)) continue;
    const L = maxH(S, j - 20, j - 1);
    if (!(c[j] > L && v[j] >= 2 * I.va[j])) continue;
    let held = true, lo = Infinity; for (let k = j + 1; k <= i; k++) { lo = Math.min(lo, l[k]); if (c[k] < L - 0.2 * A) held = false; }
    if (held && lo <= L + 0.35 * A && c[i] > L && bull) { const x = v[j] / I.va[j]; add('bo', 0.55 + clamp((x - 2) * 0.1, 0, 0.25) + (h1 > 0 ? 0.1 : 0), Math.min(lo, L - 0.3 * A) - 0.1 * A, null, `거래대금 ${r2(x)}배 돌파 뒤 되돌림 지킴`); break; }
  }
  // 🧱 지지 반등: 확인된 저점 꼭지(또는 박스 바닥) 근처에서 아래꼬리·망치·장악형
  { let S0 = null, touches = 0;
    for (let p = i - SU.pivK; p >= Math.max(0, i - SU.look); p--) if (I.piv.lo[p] && Math.abs(l[p] - l[i]) <= 0.5 * A && p < i - 4) { touches++; S0 = S0 == null ? l[p] : Math.min(S0, l[p]); }
    // 🔧 v195 검사: 느슨함 줄임 → 저점 꼭지 2번↑ 지지 또는 (폭 4 ATR↓ 박스 · 바닥에서 한 번 튄 적 있음)
    const boxLo = minL(S, i - 48, i - 4), boxHi = maxH(S, i - 48, i - 4);
    let bounced = false; if (boxHi - boxLo <= 4 * A) for (let k = i - 44; k <= i - 6 && !bounced; k++) if (l[k] <= boxLo + 0.3 * A && maxH(S, k + 1, Math.min(i - 4, k + 8)) >= boxLo + 0.6 * (boxHi - boxLo)) bounced = true;
    const box = bounced && Math.abs(l[i] - boxLo) <= 0.4 * A;
    const lw = Math.min(o[i], c[i]) - l[i], rng = h[i] - l[i];
    if ((touches >= 2 || box) && c[i] > (S0 ?? boxLo) && (cd || (rng > 0 && lw >= 0.5 * rng && c[i] >= o[i])))
      add('sr', 0.5 + Math.min(0.2, touches * 0.1) + (box ? 0.1 : 0), Math.min(l[i], S0 ?? boxLo) - 0.2 * A, box ? boxHi : null, `${touches ? `저점 꼭지 ${touches}번 지지` : '박스 바닥'} · 아래꼬리 반등`);
  }
  // 🔻 과매도 반등: RSI(14) 30 아래에서 오르기 시작 (+ 상승 다이버전스 가점)
  if (fin(I.rsi[i]) && Math.min(I.rsi[i - 1], I.rsi[i - 2], I.rsi[i - 3]) < 30 && I.rsi[i] > I.rsi[i - 1] && bull) {
    const nl = minL(S, i - 3, i); let pl = Infinity, pr = Infinity;
    for (let k = i - 24; k <= i - 6; k++) if (l[k] < pl) { pl = l[k]; pr = I.rsi[k]; }
    const div = nl < pl && fin(pr) && Math.min(I.rsi[i - 1], I.rsi[i - 2], I.rsi[i - 3], I.rsi[i]) > pr;
    add('os', 0.45 + (div ? 0.3 : 0) + (cd ? 0.1 : 0), nl - 0.2 * A, I.e20[i] > c[i] ? I.e20[i] : null, `RSI ${r2(I.rsi[i - 1])}→${r2(I.rsi[i])}${div ? ' · 상승 다이버전스' : ''}`);
  }
  // 🌀 볼린저 스퀴즈 돌파: 폭이 60봉 중 가장 좁은 쪽 → 위 밴드 위로 마감 + 거래대금
  if (fin(I.bw[i - 1]) && fin(I.up[i])) {
    let mn = Infinity; for (let k = i - 60; k <= i - 1; k++) if (fin(I.bw[k]) && I.bw[k] < mn) mn = I.bw[k];
    const sq = Math.min(I.bw[i - 1], I.bw[i - 2], I.bw[i - 3]) <= mn * 1.05;
    if (sq && c[i] > I.up[i] && vx >= 1.5 && bull) add('sq', 0.5 + (vx >= 2.5 ? 0.25 : 0) + (h1 > 0 ? 0.15 : 0), Math.max(I.mid[i], l[i]) - 0.1 * A, null, `밴드 폭 60봉 최저 → 위 밴드 돌파 · 거래대금 ${r2(vx)}배`);
  }
  // ⛰ 깃발·삼각 수렴 돌파: 강한 상승(3 ATR↑ · 6봉 안) 뒤 좁게 쉬다(높이 절반 안 · 거래대금 줄어듦) 쉼 구간 고점 돌파
  for (let a = i - 18; a <= i - 7; a++) {
    if (a < 1) continue;
    let pk = a, top = c[a]; for (let k = a + 1; k <= Math.min(a + 6, i - 3); k++) if (c[k] > top) { top = c[k]; pk = k; }
    const hgt = top - c[a - 1]; if (!(hgt >= 3 * A) || pk >= i - 2) continue;
    const cLo = minL(S, pk + 1, i - 1), cHi = maxH(S, pk + 1, i - 1);
    let vi = 0, vc = 0; for (let k = a; k <= pk; k++) vi += v[k]; for (let k = pk + 1; k <= i - 1; k++) vc += v[k];
    vi /= pk - a + 1; vc /= i - 1 - pk;
    if (cHi - cLo <= 0.5 * hgt && cLo >= c[a - 1] + 0.5 * hgt && vc < vi && c[i] > cHi && bull) { add('fl', 0.6 + (vx >= 1.5 ? 0.2 : 0), cLo - 0.1 * A, c[i] + hgt * 0.6, `상승 ${r2(hgt / A)} ATR 뒤 수렴 돌파`); break; }
  }
  // 🌅 VWAP 회복: 아래 있다가 거래대금 붙여 VWAP 위로
  if ((c[i - 1] < I.vw[i - 1] || c[i - 2] < I.vw[i - 2]) && c[i] > I.vw[i] + 0.1 * A && vx >= 1.3 && bull) add('vw', 0.5 + (h1 >= 0 ? 0.2 : 0) + (vx >= 2 ? 0.2 : 0), minL(S, i - 2, i) - 0.1 * A, null, `VWAP 회복 · 거래대금 ${r2(vx)}배`);
  // 🔁 이평 골든크로스: EMA9 가 EMA21 위로 (1시간 내림 아님)
  if (I.e9[i] > I.e21[i] && I.e9[i - 1] <= I.e21[i - 1] && h1 >= 0) add('gc', 0.45 + (h1 > 0 ? 0.25 : 0) + (c[i] > I.vw[i] ? 0.15 : 0), minL(S, i - 5, i) - 0.1 * A, null, 'EMA9 > EMA21 교차');
  // ⚡ 거래량 급증 초기: 거래대금 3배↑ 첫 강한 양봉 · 바닥에서 2 ATR 안 (늦지 않음)
  if (vx >= 3 && bull && (c[i] - o[i]) >= 0.6 * (h[i] - l[i])) {
    let prior = false; for (let k = i - 5; k < i; k++) if (I.va[k] > 0 && v[k] >= 2.5 * I.va[k]) prior = true;
    const base = minL(S, i - 10, i - 1);
    if (!prior && (c[i] - base) < 2 * A) add('vs', 0.45 + clamp((vx - 3) * 0.05, 0, 0.25) + (h1 > 0 ? 0.15 : 0), Math.min(o[i], l[i] + (h[i] - l[i]) * 0.3) - 0.1 * A, null, `거래대금 ${r2(vx)}배 첫 양봉 · 바닥에서 ${r2((c[i] - base) / A)} ATR`);
  }
  detectX(S, I, i, h1, add, cd); // 📐 v196 자리 8가지 더 (같은 모양 · 같은 시험)
  detectY(S, I, i, h1, add, cd); // 📚 v208 매매법 공부 9가지 (같은 모양 · 같은 시험)
  return out;
}
// 다음 저항 (확인된 고점 꼭지 · 없으면 48봉 고점) · 없으면 null
export function resistAt(S, I, i) {
  let r = Infinity;
  for (let p = i - SU.pivK; p >= Math.max(0, i - SU.look); p--) if (I.piv.hi[p] && S.h[p] > S.c[i] && S.h[p] < r) r = S.h[p];
  const hh = maxH(S, i - 48, i - 3); // 🔧 v195 검사: 바로 앞 두 봉 고점은 저항으로 안 봄 (방금 만든 꼬리)
  if (hh > S.c[i] && hh < r) r = hh;
  return fin(r) ? r : null;
}
// 나쁜 자리 (감점): [{ id, ko, pen(%p) }]
export function antiAt(S, I, i, htf = null, osHit = false) {
  const out = [], { o, h, l, c } = S, A = I.atr[i]; if (!(A > 0) || i < SU.warm) return out;
  const k = Math.max(1, Math.round(15 / (S.u || 5))), run = (c[i] / c[i - k] - 1) * 100;
  if (c[i] > I.e20[i] + SU.chaseAtr * A || run > SU.chaseRun) out.push({ id: 'chase', ko: ANTI_KO.chase, pen: SU.pen.chase, why: run > SU.chaseRun ? `15분 +${r2(run)}%` : `EMA20 위 ${r2((c[i] - I.e20[i]) / A)} ATR` });
  const hh = maxH(S, i - 48, i); let wk = 0;
  for (let j = i - 2; j <= i; j++) { const uw = h[j] - Math.max(o[j], c[j]), rng = h[j] - l[j]; if (rng > 0 && uw >= 0.5 * rng && uw >= 1.5 * Math.abs(c[j] - o[j]) && h[j] >= hh - 0.5 * A) wk++; }
  if (wk >= 2) out.push({ id: 'wick', ko: ANTI_KO.wick, pen: SU.pen.wick, why: `고점 근처 윗꼬리 ${wk}개` });
  const R = resistAt(S, I, i);
  if (R != null && R - c[i] <= SU.nearR * A) out.push({ id: 'nearR', ko: ANTI_KO.nearR, pen: SU.pen.nearR, why: `저항까지 ${r2((R - c[i]) / A)} ATR` });
  const h1 = htf?.h1 ?? I.h1[i], h4 = htf?.h4 ?? I.h4[i];
  if (h1 < 0 && h4 < 0 && !osHit) out.push({ id: 'down', ko: ANTI_KO.down, pen: SU.pen.down, why: '1시간·4시간 내림' });
  // 🧨 v196 진짜 하락: 최근 30분 안 지지 아래 마감(거래대금 1.5배↑ · 봉 아래 30% 안) → 큰 감점 + 그 코인 30분 안 삼 (block)
  const rd = realDropAt(S, I, i);
  if (rd) out.push({ id: 'rd', ko: ANTI_KO.rd, pen: SU.pen.rd, block: true, until: rd.until, why: `${rd.ago ? `${rd.ago * (S.u || 5)}분 전 ` : ''}지지 ${+rd.sup.toPrecision(6)} 아래 마감 · 거래대금 ${rd.volX}배` });
  // 🕯 v196 저항 근처(0.5 ATR) 내림 캔들 → 감점 0.1%p
  //  (저항까지 올라온 뒤만: 최근 12봉 저점에서 1.5 ATR↑ 올라옴 · 옆으로 기는 봉엔 안 셈)
  const nearR = (R != null ? R - h[i] <= CP.nearA * A : h[i] >= hh - CP.nearA * A) && maxH(S, i - 3, i) - minL(S, i - 12, i - 1) >= 1.5 * A, pats = nearR ? patternsAt(S, i) : { bear: [] };
  if (pats.bear.length) out.push({ id: 'bearR', ko: ANTI_KO.bearR, pen: SU.pen.bearR, why: pats.bear.slice(0, 2).map(n => CP_KO[n] || n).join('·') });
  return out;
}

// ── 손절·목표 (실제 매수 규칙과 같은 범위: risk.sizePlan · codecrew.blitzPct) ──
//  손절: 자리 무효선까지 · 최소 max(0.5%, 0.5 ATR, 왕복 비용) · 최대 1.2% · 목표: 다음 저항(또는 자리 목표) · 최소 손절×1.7·비용×3 · 최대 max(2.5%, 손절×1.7)
//  🛑 v196: 최소 거리 max(0.5 ATR, 왕복 비용×2) · 무효선이 손실 한도(cap)보다 멀면 슈퍼트렌드 선(stopAlt)을 봄 → 그것도 멀면 far:true (안 삼)
//  🔧 v196 💪 검사: cap = 손절 규칙 한도 (고정 · stopCapOf) · buyCap = 사도 되나 한도 (매수 강도 · capOf)
//   손절 위치는 늘 cap 으로 고름 (예전과 같음) · buyCap 이 더 넓으면 cap 안에 선이 없을 때만 buyCap 안의 선으로 삼 (손절 폭은 그대로 1.2% 상한)
export function structStop(entry, hit, cap = SU.maxLoss, buyCap = cap) {
  const pc = s => (entry - s) / entry * 100, ok = (s, c) => fin(s) && s > 0 && s < entry && pc(s) <= c + 1e-9, c0 = Math.min(cap, buyCap);
  if (ok(hit.stop, c0)) return { stop: hit.stop, src: 'set', raw: pc(hit.stop) };
  if (ok(hit.stopAlt, c0)) return { stop: hit.stopAlt, src: 'st', raw: pc(hit.stopAlt) };
  if (buyCap > cap + 1e-9 && ok(hit.stop, buyCap)) return { stop: hit.stop, src: 'set', raw: pc(hit.stop) };
  if (buyCap > cap + 1e-9 && ok(hit.stopAlt, buyCap)) return { stop: hit.stopAlt, src: 'st', raw: pc(hit.stopAlt) };
  return { stop: hit.stop, src: 'far', raw: pc(hit.stop), far: true };
}
//  🔧 v199 skipWide: 무효선이 손절 폭 상한(1.2%)보다 멀면 안 삼 (far) · 예전엔 1.2%로 잘라 지지선 위에 손절을 걸었음 (지지 위 흔들림에 손절) · 슈퍼트렌드 선이 1.2% 안이면 그걸 씀
export function planOf(entry, hit, R, atrPct, rt, cap = SU.maxLoss, buyCap = cap, skipWide = SU.skipWide) {
  if (skipWide) { cap = Math.min(cap, SCALP.stopMax); buyCap = Math.min(buyCap, SCALP.stopMax); }
  const ss = structStop(entry, hit, cap, buyCap), raw = ss.raw, lo = Math.max(SCALP.stopMin, 0.5 * (atrPct || 0), SU.rtK * rt), stopPct = r2(clamp(fin(raw) && raw > 0 ? raw : SCALP.stopMax, Math.min(lo, SCALP.stopMax), SCALP.stopMax));
  const tg = [hit.target, R].filter(x => x > entry), want = tg.length ? (Math.min(...tg) / entry - 1) * 100 : null;
  const minT = Math.max(stopPct * SCALP.targetMult, rt * 3), maxT = Math.max(SCALP.targetMax, stopPct * SCALP.targetMult);
  const targetPct = r2(clamp(want ?? minT, minT, maxT));
  const rr = want == null ? null : r2(want / stopPct);
  return { stopPct, targetPct, rr, wide: fin(raw) && raw > SCALP.stopMax, rrOk: rr == null || rr >= 1.5, ...(ss.far ? { far: true } : {}), ...(ss.src === 'st' ? { stopSrc: 'st', stopUse: ss.stop } : {}), rawPct: r2(raw) };
}

// ── 한 봉 전체 판단 (살 때 · 시험 공통) ────────────────────────────────────
//  🛑 v196 cap: 손실 한도 % · 무효선이 더 멀면 far (안 삼) · 🕯 pw: 증명된 오름 캔들 무게 (지지 근처일 때만 세기 +) · 🧨 진짜 하락이면 자리 없음
export function judgeAt(S, I, i, rt, htf = null, { cap = SU.maxLoss, buyCap = cap, pw = null } = {}) {
  const hits0 = detectAt(S, I, i, htf), A = I.atr[i], px = S.c[i], atrPct = A / px * 100;
  const antiAll = antiAt(S, I, i, htf, false), anti = hits0.some(x => x.id === 'os') ? antiAll.filter(a => a.id !== 'down') : antiAll; // 🔧 v199 자리마다 감점 (antiAll: 하락 역행 포함)
  const R = resistAt(S, I, i), cd = candleAt(S, i, A), rd = anti.find(a => a.id === 'rd') || null;
  const pats = patternsAt(S, i);
  const bonus = pw ? Math.max(0, Math.min(CP.wMax, pats.bull.reduce((t, n) => t + (pw[n] || 0), 0)) - (cd ? CP.cdOverlap : 0)) : 0; // 🔧 v196 검사: 우리 캔들 +0.1 과 두 번 안 셈
  const far = [], hits = [];
  for (const x of rd ? [] : hits0) {
    const p = planOf(px, x, R, atrPct, rt, cap, buyCap); Object.assign(x, p);
    if (p.far) { far.push({ id: x.id, ko: x.ko, rawPct: p.rawPct }); continue; }
    if (!p.rrOk) { x.strength = r2(x.strength * 0.5); x.why += ' · 저항 가까움(손익비 < 1.5)'; } if (p.wide) x.strength = r2(x.strength * 0.7);
    x.s0 = x.strength; // 🕯 기대 수익·점수 칸은 패턴 가점 빼고 (s0)
    if (bonus > 0) { x.strength = r2(clamp(x.strength + bonus, 0, 1)); x.pb = r2(bonus); x.why += ` · 🕯 ${pats.bull.filter(n => pw[n]).map(n => CP_KO[n] || n).join('·')} +${r2(bonus)}`; }
    hits.push(x);
  }
  return { hits, anti, antiAll, R, atrPct: r3(atrPct), candle: cd, ...(far.length ? { far } : {}), ...(rd ? { rd: { until: rd.until, why: rd.why } } : {}), ...(pats.bull.length || pats.bear.length ? { pats: { bull: pats.bull, bear: pats.bear } } : {}) };
}

// ── ② 1년 성적 (코인 하나 · 열 하나) ───────────────────────────────────────
//  신호 봉 i 마감 → 다음 봉 시가에 삼 · 같은 자리는 앞 거래가 끝난 뒤에만 다시 (겹침 없음) · 봉이 비면(거래 없음) 건너뜀
//  돌려줌: { [id]: [n, 이긴 수, 합(%), 이익 합, 손실 합] } · _b: 기준선 (자리 없이 겹치지 않게 아무 봉에서나 샀다면 · 1.5 ATR 손절 · 같은 목표 규칙)
//   → 🔧 v195 검사: 오르기만 하는 코인은 아무 데서나 사도 + → 자리 성적에서 기준선을 빼서 '자리 덕'만 봄
//  🛑 v196: 무효선이 손실 한도(cap)보다 멀면 안 삼(안 셈) · 🧨 진짜 하락 30분 안이면 안 삼 · 매도는 살 때 규칙과 같게 (cc: 🪤 종가 확인 손절 + 비상 손절 · 🛟 본전 앞당김)
//   _ci / _cc: 같은 자리 거래를 예전 매도(즉시 손절 · 1R 본전) / 새 매도로 → 🪤 새 매도가 못하면 예전으로 (suExitOk)
//   q:<캔들> / _s0: 자리 거래 중 그 봉에 오름 캔들이 있던 것 / 없던 것 [n, 합, 제곱 합] (봉마다 첫 거래만) → 🕯 무게 증명 (candlepat patWeights)
//   o.trades = { id } → 그 자리 거래 목록 [{ t(분), net, why }] (화면 차트 점)
//  🔧 v196 검사: 본전 올리는 곳은 살 때(risk.beTrig)와 같게 min(R × beR, max(0.6R, 비용×2.5)) · beR = 기록으로 정한 값 (엔진 suBeR · 없으면 1)
const rbPut = (rb, k, S, i, net) => { rb.b[k] = binAdd(rb.b[k], S.t[i + 1], S.t[S.n - 1], rb.span, net); }; // 🧪 v207 (분 단위 시각)
export const exitOpt = (stopPct, rt, cap = SU.maxLoss, cc = true, beR = 1) => (cc ? { beAt: Math.min(stopPct * (fin(beR) && beR > 0 ? beR : 1), Math.max(SU.beR * stopPct, SU.beCostK * rt)), cc: { hard: Math.min(stopPct * (1 + SU.hardK), cap) } } : { beR: fin(beR) && beR > 0 ? beR : 1 });
//  🧪 v207 rb: { b:{}, nb:{}|null, span(분) } → 자리마다 시간 칸 성적(b · 앞학습·뒤시험) · 손절 ×0.8/0.9/1.1/1.2 로 다시 채점(nb · 이웃값 [n, 합]×4)
export async function backtest(S, rt, { yieldEvery = SU.chunk, pause = () => new Promise(r => setTimeout(r, 0)), I = null, cap = SU.maxLoss, buyCap = cap, cc = true, pats = true, trades = null, beR = 1, anti = true, rb = null } = {}) {
  const u = S.u || 5, mb = Math.max(1, Math.round(SCALP.maxMin / u)), out = {};
  if (!S?.n || S.n < SU.warm + mb + 10) return out;
  I ||= prep(S);
  const nextI = {}, put = (id, net) => { const a = (out[id] ||= [0, 0, 0, 0, 0, 0]); a[0]++; if (net > 0) a[1]++; a[2] += net; if (net > 0) a[3] += net; else a[4] -= net; if (net < a[5]) a[5] = net; }; // a[5]: 가장 큰 손실 (v196 · 📐 카드)
  const walk = (ent, bars, p, useCc = cc) => { const xo = exitOpt(p.stopPct, rt, cap, useCc, beR), o = { bm: u, rt, ...xo, ...(xo.cc ? { cc: { hard: ent * (1 - xo.cc.hard / 100) } } : {}) }; const w = exitWhy(ent, bars, p.stopPct, p.targetPct, o); return { net: w.r - rt, why: w.why }; };
  const H = []; // 🔧 v199 늦게 본 자리: 앞 봉들의 자리 (H[L-1] = 봉 i−L)
  for (let i = SU.warm; i < S.n - 1 - mb; i++) {
    if (yieldEvery && i % yieldEvery === 0) await pause();
    const h0 = detectAt(S, I, i), hp = H.slice(); H.unshift(h0); H.length = Math.min(H.length, SU.lagN);
    if (S.t[i + mb] - S.t[i] > mb * u) continue; // 봉이 이어지지 않음
    const A = I.atr[i], base = (i - SU.warm) % mb === 0 && A > 0;
    let hits = h0;
    // 🔧 v199 늦게 본 자리 (L 봉 전 자리 · 이번 봉엔 같은 자리 없음 · 가격이 그때 종가 ±0.3% 안) → 'id@L' 성적 (같은 봉 다음 시가에 삼 · 살 때 liveSetup 과 같은 규칙)
    const lag = [], seen = new Set(h0.map(x => x.id));
    for (let L = 1; L <= hp.length; L++) { for (const x of hp[L - 1] || []) if (!seen.has(x.id) && S.t[i] - S.t[i - L] === L * u && Math.abs(S.c[i] / S.c[i - L] - 1) * 100 <= SU.lagPx) lag.push({ x, L }); for (const x of hp[L - 1] || []) seen.add(x.id); }
    if (!hits.length && !lag.length && !base) continue;
    if ((hits.length || lag.length) && realDropAt(S, I, i)) { hits = []; lag.length = 0; } // 🧨 30분 안 삼
    const ent = S.o[i + 1], atrPct = A / S.c[i] * 100, R = resistAt(S, I, i);
    const bars = []; for (let j = i + 1; j <= i + mb; j++) bars.push({ open: S.o[j], high: S.h[j], low: S.l[j], close: S.c[j] });
    const bs = S.c[i] - 1.5 * A, bp = ent > bs ? planOf(ent, { stop: bs, target: null }, R, atrPct, rt, 99, 99, false) : null; // 기준선은 예전 그대로 (자르기)
    if (base && bp) { const net = walk(ent, bars, bp).net; if (fin(net)) put('_b', net); }
    let pq = null, fl = null; // 🕯 이 봉 첫 자리 거래만 패턴 성적에 (같은 봉 여러 자리를 겹쳐 세지 않게) · 🔧 v199 fl: 이 봉 나쁜 자리 표시 (자리|표시 성적 → 감점을 잼)
    for (const x of hits) {
      if ((nextI[x.id] ?? 0) > i) continue;
      const p = planOf(ent, x, R, atrPct, rt, cap, buyCap);
      if (p.far) continue; // 🛑 손실 한도보다 먼 손절 → 안 삼
      if (ent <= (p.stopUse ?? x.stop)) continue; // 다음 봉 시가가 이미 무효선 아래
      const w = walk(ent, bars, p);
      if (!fin(w.net)) continue;
      put(x.id, w.net);
      if (rb) { rbPut(rb, x.id, S, i, w.net); if (rb.nb) { const z = (rb.nb[x.id] ||= [0, 0, 0, 0, 0, 0, 0, 0]); RB.nbF.forEach((f, k) => { const v = walk(ent, bars, { ...p, stopPct: p.stopPct * f }).net; if (fin(v)) { z[2 * k]++; z[2 * k + 1] = r3(z[2 * k + 1] + v); } }); } }
      const lite = u !== 5 && STUDY_SET.has(x.id); // 📚 v208 저장 한도: 공부 자리는 15분·1분봉에선 자리 성적만 (감점 표시·늦게 본 자리는 5분봉만 씀)
      if (anti && !lite) { fl ||= antiAt(S, I, i, null, false).filter(a => a.id !== 'rd').map(a => a.id); for (const f of fl) put(`${x.id}|${f}`, w.net); }
      const sh = STUDY_SET.has(x.id); // 🔧 v208 검사: 공부(그림자) 자리 거래는 공용 성적(캔들 가점 q:·_s0 · 🪤 종가 확인 _ci·_cc)에 안 섞음 → 실제 매매 방식을 안 바꿈
      if (pats && pq == null && !sh) { pq = patternsAt(S, i).bull; if (pq.length) for (const n of pq) out['q:' + n] = qAdd(out['q:' + n], w.net); else out._s0 = qAdd(out._s0, w.net); }
      if (trades && trades.id === x.id) (trades.list ||= []).push({ t: S.t[i + 1], net: r3(w.net), why: w.why });
      if (!sh) { const o = walk(ent, bars, p, false); if (fin(o.net)) { put('_ci', o.net); put('_cc', cc ? w.net : o.net); } }
      nextI[x.id] = i + mb;
    }
    for (const { x, L } of lag) {
      if (u !== 5 && STUDY_SET.has(x.id)) continue; // 📚 v208 저장 한도
      const k = `${x.id}@${L}`; if ((nextI[k] ?? 0) > i) continue;
      const p = planOf(ent, x, R, atrPct, rt, cap, buyCap);
      if (p.far || ent <= (p.stopUse ?? x.stop)) continue;
      const w = walk(ent, bars, p); if (!fin(w.net)) continue;
      put(k, w.net); nextI[k] = i + mb; if (rb && !rb.noLag) rbPut(rb, k, S, i, w.net); // 🔧 v207 검토: 15분봉 늦게 본 자리 칸은 안 읽으므로 안 저장
    }
  }
  for (const [k, a] of Object.entries(out)) { if (a.length === 3) { a[1] = +a[1].toFixed(4); a[2] = +a[2].toFixed(4); continue; } a[2] = r3(a[2]); a[3] = r3(a[3]); a[4] = r3(a[4]); a[5] = r3(a[5]); } // 🕯 q:/_s0 는 [n, 합, 제곱 합]
  return out;
}
// 🔭 미래 엿보기 검사: 봉 i 판단을 전체 봉 · i 까지 자른 봉으로 두 번 → 다르면 미래를 쓴 것
export const sliceCols = (S, end) => ({ n: Math.min(end, S.n), t: S.t.subarray(0, end), o: S.o.subarray(0, end), h: S.h.subarray(0, end), l: S.l.subarray(0, end), c: S.c.subarray(0, end), v: S.v.subarray(0, end), u: S.u });
export function suLook(S, idxs, rt = 0.18) {
  const I = prep(S), bad = [];
  for (const i of idxs) { if (!(i >= SU.warm && i < S.n)) continue; const a = JSON.stringify(judgeAt(S, I, i, rt)), T = sliceCols(S, i + 1), b = JSON.stringify(judgeAt(T, prep(T), i, rt)); if (a !== b) bad.push(i); }
  return { ok: !bad.length, bad, n: idxs.length };
}

// ── 성적 묶기 · 줄여 보기 ──────────────────────────────────────────────────
const addA = (a, b) => (b ? a.map((x, k) => (k === 5 ? Math.min(x, b[k] || 0) : x + (b[k] || 0))) : a); // [5] 가장 큰 손실은 작은 쪽
export const statOf = a => (a && a[0] ? { n: a[0], w: Math.round(a[1] / a[0] * 100), m: r3(a[2] / a[0]), pf: a[4] > 0 ? r2(a[3] / a[4]) : a[3] > 0 ? 99 : 0, ml: a[5] < 0 ? r3(a[5]) : null } : { n: 0, w: null, m: null, pf: null, ml: null });
export const suState = () => { try { const s = load(SU.key, null); return s && typeof s === 'object' && !Array.isArray(s) && s.coins ? s : { coins: {} }; } catch { return { coins: {} }; } };
// 코인 하나의 자리 합 · 🔧 v195 검사: 기대 수익은 살 때와 같은 5분봉(u5)만 · 15분봉 1년(u15)은 화면 참고만
export const EV_U = Object.freeze(['u5']), ALL_U = Object.freeze(['u5', 'u15']);
export function coinArr(st, m, id, us = EV_U) { const x = st?.coins?.[m]; let a = [0, 0, 0, 0, 0, 0]; if (x) for (const u of us) a = addA(a, x[u]?.[id]); return a; }
// 전체 코인 합 · skip: 이 코인은 뺌 (자기 표본을 양쪽에 세지 않게) → [합, 표본 있는 코인 수]
export function allArr(st, id, us = EV_U, skip = null) { let a = [0, 0, 0, 0, 0, 0], k = 0; for (const m of Object.keys(st?.coins || {})) { if (m === skip) continue; const c = coinArr(st, m, id, us); if (c[0]) k++; a = addA(a, c); } return Object.defineProperty(a, 'coins', { value: k }); }
// 📐 성적을 믿어도 되나: 자리 성적이 있는 코인 5개↑ (콜드 스타트엔 예전 방식) · 🔭 미래 엿보기 걸림이면 안 믿음
export const suReady = (st = suState()) => !st?.leak && Object.values(st?.coins || {}).filter(x => x?.u5 && Object.keys(x.u5).length).length >= SU.minCoins;
// 줄인 평균: 전체 평균은 사전값(−0.05%) 쪽으로 kAll · 코인 평균은 줄인 전체 평균 쪽으로 kCoin
export function shrink(cN, cSum, gN, gSum, K = SU) {
  const gM = (gSum + K.kAll * K.prior) / (gN + K.kAll);
  return (cSum + K.kCoin * gM) / (cN + K.kCoin);
}
// 이 코인 이 자리 성적 · 믿을 만한가
//  🔧 v195 검사: 전체 평균은 이 코인 빼고 · 다른 코인 5개↑ · 100번↑부터 믿음 · 기준선(_b: 아무 봉에서나 샀다면)을 같은 식으로 줄여서 빼 봄
//   🔧 v199 검토: 기준선이 +0.1%보다 크면(시장이 오른 몫) 넘는 만큼의 절반은 뺌 (오르는 장 · 지금 움직여 뽑힌 코인에서 기대가 부풀지 않게)
//   🔧 v199: m = 자리 평균 (비용 뺀 실제 기대) · 기준선보다 못하면(자리 덕 없음) 예전처럼 min(자리 평균, 자리 평균 − 기준선) → 오르기만 한 코인에서 아무 데서나 산 것보다 못한 자리는 안 셈
export function evStat(st, m, id) {
  const ca = coinArr(st, m, id), ga = allArr(st, id, EV_U, m), cb = coinArr(st, m, '_b'), gb = allArr(st, '_b', EV_U, m);
  const raw = shrink(ca[0], ca[2], ga[0], ga[2]), base = shrink(cb[0], cb[2], gb[0], gb[2]);
  const mm = r3(raw > base ? raw - Math.max(0, base - SU.baseFree) / 2 : Math.min(raw, raw - base));
  // 🧪 v207 운 거르기: + 기대를 믿는 것만 앞학습·뒤시험·이웃값에 걸면 그림자로 (− 기대 '안 삼'은 그대로)
  //  🔧 v207 검토: 그림자로 간 자리는 rb:1 → liveSetup 이 '성적 없는 예전 자리'(가점·후보 채움)로 보지 않게 새 자리처럼 다룸
  const t0 = !st?.leak && ga.coins + (ca[0] ? 1 : 0) >= SU.minCoins && ga[0] + ca[0] >= SU.minAll, rb = t0 && mm > 0 && rbBlocked(`su:${id}`), trusted = t0 && !rb; // 🔧 v210 검사: 공부 자리도 운 거르기 그대로 (코드 매수 suWorth 가 풀리지 않게 · 공부 자리 완화는 회의 길 suLive 의 s2 만)
  return { coin: statOf(ca), all: statOf(ga), y: statOf(coinArr(st, m, id, ['u15'])), raw: r3(raw), base: r3(base), m: mm, trusted, coinOk: trusted && ca[0] >= SU.minN, ...(rb ? { rb: 1 } : {}) };
}

// 🔧 v199 확신도 승률 칸: 이 코인 거래가 적으면(20번 미만) 승률을 전체 코인 승률 쪽으로 줄여 봄 (1~3번짜리 100%·0% 를 그대로 쓰지 않게)
export function stWin(e) {
  const c = e?.coin, a = e?.all;
  if (!c?.n) return a;
  if (c.n >= SU.minN || !fin(a?.w) || !fin(c.w)) return c;
  return { ...c, w: Math.round((c.w * c.n + a.w * SU.kCoin) / (c.n + SU.kCoin)), wS: 1 };
}
// 🔧 v199 나쁜 자리 감점 (자리마다 · %p): 1년 시험에서 그 자리 거래 중 이 표시가 있던 것의 평균이 자리 전체 평균보다 얼마나 낮았나
//  표본 n 을 손으로 정한 값(SU.pen · 반등형 자리의 하락 역행은 0) 쪽으로 antiK 만큼 줄여 봄 · 0 밑으로 안 감 (좋아도 가점 아님) · 🧨 진짜 하락은 그대로 (어차피 안 삼)
//  v199 로 다시 센 코인만 (예전 성적엔 표시가 없음 · 다시 세는 동안은 손으로 정한 값)
export const antiPrior = (id, f) => (f === 'down' && DOWN_FREE.includes(id) ? 0 : SU.pen[f] ?? 0);
export function antiPen(st, id, f) {
  const prior = antiPrior(id, f);
  if (f === 'rd' || st?.leak) return prior;
  let n = 0, s = 0, na = 0, sa = 0;
  for (const x of Object.values(st?.coins || {})) { if (!((x?.v || 0) >= SU.antiV)) continue; const a = x.u5?.[id], b = x.u5?.[`${id}|${f}`]; if (a?.[0]) { na += a[0]; sa += a[2]; } if (b?.[0]) { n += b[0]; s += b[2]; } }
  if (!(n > 0) || !(na > 0)) return prior;
  const d = sa / na - s / n;
  return r3(Math.max(0, (n * d + SU.antiK * prior) / (n + SU.antiK)));
}
export const penOf = (st, id, anti = []) => r3((anti || []).reduce((t, a) => t + antiPen(st, id, a.id), 0));
// 🕯 v196 캔들 무게 (전체 코인 5분봉 합 · 기준선 평균보다 나은 것만) · 🧨 진짜 하락 막음 표 · 🪤 새 매도 증명
export const patStats = (st = suState()) => { const out = {}; for (const c of Object.values(st?.coins || {})) for (const [k, a] of Object.entries(c?.u5 || {})) if (k.startsWith('q:') || k === '_s0') out[k === '_s0' ? k : k.slice(2)] = qSum(out[k === '_s0' ? k : k.slice(2)], a); return out; };
export function patW(st = suState()) { if (st?.leak) return {}; const ps = patStats(st); return patWeights(ps, ps._s0); }
export const RD = new Map();
export const rdBlocked = (market, now = Date.now()) => { const u = RD.get(market); if (u && now >= u) RD.delete(market); return u && now < u ? u : 0; };
// 🧨 받은 5분봉(닫힌 봉만)으로 진짜 하락만 봄 → 30분 막음 등록 · 막힌 끝 시각(없으면 0)
export function rdNow(bars5, market, at = Date.now()) {
  const S = colsOf(bars5, 5, at); if (S.n < 60) return 0;
  const I = prep(S), rd = realDropAt(S, I, S.n - 1);
  if (rd && rd.until > at) { if (market) RD.set(market, rd.until); return rd.until; }
  return 0;
}
// 🪤 종가 확인 손절 + 본전 앞당김을 써도 되나: 같은 자리 거래 100번↑에서 새 매도 평균이 예전보다 0.02%p 넘게 못하면 예전 (즉시 손절)
export function suExitOk(st = suState()) {
  const ci = allArr(st, '_ci'), cc = allArr(st, '_cc');
  if (!(ci[0] >= SU.ccMinN) || !(cc[0] >= SU.ccMinN)) return { ok: true, n: ci[0], why: '시험 쌓는 중' };
  const mi = ci[2] / ci[0], mc = cc[2] / cc[0];
  return { ok: !(mc < mi - SU.ccWorse), n: ci[0], ci: r3(mi), cc: r3(mc) };
}

// ── ③ 살 때 판단 (회의 후보 · 점수) ────────────────────────────────────────
//  bars5: 받은 5분봉 (만들어지는 봉 포함 가능 → 닫힌 봉만 씀) · cf: chartfeat (15분·1시간·4시간 방향 d) · rt: 왕복 비용 %
//  돌려줌: { id, ko, strength, ev(%|null), trusted, stopPct, targetPct, part, pen, anti:[...], hits:[...], st:{n,w,m,pf}, line } | null
//  🛑 v196 cap: 손실 한도 % (⚙ maxLossPct) · 🧨 rd: 진짜 하락 → 자리 없음 + 30분 안 삼 (rdBlocked) · far: 손절이 너무 먼 자리
export function liveSetup(bars5, { at = Date.now(), cf = null, rt = 0.18, st = suState(), market = '', cap = SU.maxLoss, buyCap = cap } = {}) {
  const S = colsOf(bars5, 5, at); if (S.n < SU.warm + 5) return null;
  const I = prep(S), i = S.n - 1;
  const htf = cf?.d ? { h1: fin(cf.d[1]) ? cf.d[1] : I.h1[i], h4: fin(cf.d[2]) ? cf.d[2] : I.h4[i] } : null;
  const c0 = fin(cap) && cap > 0 ? cap : SU.maxLoss, j = judgeAt(S, I, i, rt, htf, { cap: c0, buyCap: fin(buyCap) && buyCap > 0 ? buyCap : c0, pw: patW(st) });
  if (j.rd && market) RD.set(market, j.rd.until);
  const pen0 = r3(j.anti.reduce((s, a) => s + a.pen, 0)); // 자리 없을 때 점수 칸 감점 (손으로 정한 값)
  // 🔧 v195 검사: 1년 시험은 기본 비용(rt0)으로 셈 → 이 코인 실제 비용(호가 차이·배운 미끄러짐 · rt)이 더 크면 그만큼 더 뺌
  const rtB = fin(st?.coins?.[market]?.rt) ? st.coins[market].rt : SU.rt0, extra = Math.max(0, (fin(rt) ? rt : SU.rt0) - rtB);
  //  🔧 v199: 기대 수익 = 줄인 평균 − 이 자리 감점(잰 값) − 비용 차이 (세기는 순서만 · 좋은 쪽만 깎던 '× 세기' 뺌)
  const hits = j.hits.map(x => { const e = evStat(st, market, x.id), pe = penOf(st, x.id, j.antiAll || j.anti), base = e.trusted ? e.m : null; const s2 = STUDY_SET.has(x.id) ? (s2Bad(st, x.id).bad ? 'bad' : 'live') : null; return { ...x, pen: pe, ev: base == null ? null : r3(base - pe - extra), trusted: e.trusted, coinOk: e.coinOk, st: stWin(e), y: e.y, ...(e.rb ? { rb: 1 } : {}), ...(s2 ? { s2 } : {}) }; });
  // 🔧 v199 늦게 본 자리: 15분마다 보니 앞 봉(1~2개 전)에 나온 자리를 놓쳤음 → 이번 봉에 같은 자리가 없고 가격이 그때 종가 ±0.3% 안이면 '늦게 산 경우' 성적(id@L)으로 따로 봄 (그 성적을 믿을 만할 때만)
  if (!j.rd) {
    const seen = new Set([...j.hits.map(x => x.id), ...(j.far || []).map(x => x.id)]), px0 = S.c[i], bc = fin(buyCap) && buyCap > 0 ? buyCap : c0;
    for (let L = 1; L <= SU.lagN && i - L >= SU.warm; L++) {
      const xs = detectAt(S, I, i - L), ok = S.t[i] - S.t[i - L] === L * 5 && Math.abs(px0 / S.c[i - L] - 1) * 100 <= SU.lagPx;
      for (const x of ok ? xs : []) {
        if (seen.has(x.id)) continue;
        const e = evStat(st, market, `${x.id}@${L}`); if (!e.trusted) continue;
        const p = planOf(px0, x, j.R, j.atrPct, rt, c0, bc); if (p.far || !(px0 > (p.stopUse ?? x.stop))) continue;
        let sg = x.strength; if (!p.rrOk) sg = r2(sg * 0.5); if (p.wide) sg = r2(sg * 0.7);
        const pe = penOf(st, x.id, j.antiAll || j.anti);
        hits.push({ ...x, ...p, strength: sg, s0: sg, lag: L, why: `${x.why} · ${L * 5}분 전 봉 (늦게 본 자리 성적)`, pen: pe, ev: r3(e.m - pe - extra), trusted: true, coinOk: e.coinOk, st: stWin(e), y: e.y });
      }
      for (const x of xs) seen.add(x.id);
    }
  }
  const newU = x => (x.ev == null && (NEW_IDS.includes(x.id) || x.rb) ? 1 : 0); // 🔧 v196 검사: 성적 없는 새 자리는 성적 없는 예전 자리 뒤로
  const best = hits.filter(x => x.s2 !== 'bad').sort((a, b) => (b.ev ?? -9) - (a.ev ?? -9) || newU(a) - newU(b) || b.strength - a.strength)[0] || null; // 🟢 v208 공부 자리는 바로 실전 (1년 시험 확실히 손해면 뺌 · 성적 없으면 성적 있는 자리 뒤로)
  const pen = best ? best.pen : pen0, part = partOf(best, pen), lagB = best?.lag || 0;
  const slim = x => ({ id: x.id, s: x.strength, ev: x.ev });
  const far = (j.far || []).filter(x => !STUDY_SET.has(x.id) || !s2Bad(st, x.id).bad); // 🟢 v208 실전 공부 자리의 '손절 멂'도 예전 자리처럼 막음 (뺀 자리만 안 셈)
  const px = S.c[i], tPx = best && fin(best.targetPct) ? px * (1 + best.targetPct / 100) : null, stopLo = r2(Math.max(SCALP.stopMin, 0.5 * (j.atrPct || 0), SU.rtK * (fin(rt) ? rt : SU.rt0)));
  return { at, ...(best ? { id: best.id, ko: best.ko, strength: best.strength, ev: best.ev, trusted: best.trusted, ...(best.rb ? { rb: 1 } : {}), ...(best.s2 === 'live' ? { s2: 1 } : {}), stopPct: best.stopPct, targetPct: best.targetPct, stopPx: best.stopUse ?? best.stop, stopRaw: best.rawPct, ...(best.stopSrc ? { stopSrc: best.stopSrc } : {}), stopLo, ...(tPx ? { targetPx: tPx } : {}), rr: best.rr, why: best.why, st: best.st, ...(best.y?.n ? { y: best.y } : {}), bar: S.t[i - lagB], ...(lagB ? { lag: lagB } : {}) } : { id: null, ev: null }),
    ...(extra > 0.005 ? { extra: r3(extra) } : {}), part, pen, anti: j.anti.map(a => ({ id: a.id, ko: a.ko, why: a.why })), hits: hits.map(slim), candle: j.candle?.ko || null, price: S.c[i],
    ...(j.rd ? { rd: j.rd } : {}), ...(far.length ? { far } : {}), ...(j.pats ? { pats: j.pats } : {}) };
}
// 📐 차트 자리 점수 칸: 믿을 만한 성적 → EV × 4 (−1.5~+3 · 코인 자체 표본 20 미만이면 최대 +1.5) · 아직 성적 없음 → +0.3 × 세기 − 감점 · 자리 없음 → 감점만
export function partOf(best, pen = 0) {
  const pp = pen * SU.partK;
  if (!best) return r2(clamp(-pp, SU.partMin, 0));
  if (best.ev == null) return r2(clamp((NEW_IDS.includes(best.id) || best.rb ? 0 : SU.untrusted * (fin(best.s0) ? best.s0 : best.strength)) - pp, SU.partMin, SU.untrusted)); // 📐 v196 새 자리는 성적 믿기 전엔 가점 0
  return r2(clamp(best.ev * SU.partK, SU.partMin, best.coinOk ? SU.partMax : SU.coinCap));
}
// 성안 계획에 이 자리를 써도 되나: 본 지 20분 안(회의 15분 + 여유) · 무효선이 지금 가격 아래
//  🔧 v199: 예전엔 회의가 10분 넘거나 가격이 ±0.3% 움직이면 자리를 버리고 시완 손절로 샀음 (검증된 손절도 '손절이 너무 멂' 확인도 사라짐)
//   → 가격이 움직여도 자리 무효선을 그대로 쓰고, 멀어진 만큼은 매수 직전 🛑 손절이 너무 멂(suRaw > 손실 한도)이 막음
export const suFresh = (su, price, now = Date.now()) => !!su?.id && fin(su.stopPx) && su.stopPx > 0 && fin(price) && price > 0 && su.stopPx < price && fin(su.at) && now - su.at <= SU.planMin * 60e3;
// 📐 성안이 쓰는 자리 계획 (codecrew 와 같은 식): 무효선 → 손절 % (stopLo~1.2%) · 자리 목표 → 목표 % (손절 × 1.7 ~ max(2.5%, 손절 × 1.7))
export function suPlan(su, price) {
  if (!su?.id || !fin(su.stopPx) || !(price > 0)) return null;
  const raw = (price - su.stopPx) / price * 100, sp = clamp(raw, Math.min(fin(su.stopLo) ? su.stopLo : SCALP.stopMin, SCALP.stopMax), SCALP.stopMax), floor = sp * SCALP.targetMult;
  const tg = fin(su.targetPx) && su.targetPx > price ? (su.targetPx / price - 1) * 100 : floor;
  return { raw, sp, tg, floor, tp: clamp(tg, floor, Math.max(SCALP.targetMax, floor)) };
}
// 🔧 v199 채점 계획: 자리로 사면 실제로 쓰는 계획 그대로 (자리 손절·목표 · 🪤 종가 확인 손절 + 비상선 · 🛟 본전 앞당김) → 학습(기대 문턱·회의 문턱 등)이 실제 매매와 같은 성적표로 배움
//  돌려줌: { sp, tp, xo: { h(비상선 %)?, be(본전 올리는 %) } } | null (자리 아님·신선하지 않음)
export function suGrade(su, price, rt, cfg = {}, beR = 1, now = Date.now()) {
  try {
    if (!suOn(cfg) || !suFresh(su, price, now)) return null;
    const p = suPlan(su, price); if (!p) return null;
    if (p.raw > suCapOf(cfg) + 1e-9) return null; // 🔧 v199 손절이 너무 멀어 안 살 자리 → 예전 채점
    return { sp: r3(p.sp), tp: r3(p.tp), xo: suXo(p.sp, rt, cfg, beR) };
  } catch { return null; }
}
// 자리 보유 매도 옵션 (엔진 suExitFields 와 같은 조건: ⚙ fakeDropStop · 시험에서 새 매도가 못하지 않음) → { h?, be }
export function suXo(sp, rt, cfg = {}, beR = 1) {
  const cc = cfg.fakeDropStop !== 'off' && cfg.mode !== 'hand' && suExitOk().ok, x = exitOpt(sp, fin(rt) ? rt : SU.rt0, stopCapOf(cfg), cc, beR);
  return cc ? { h: r3(x.cc.hard), be: r3(x.beAt) } : { be: r3(sp * x.beR) };
}
export { xoOpt }; // exitWhy 에 넘길 매도 옵션 (analog.js)
// 💪 v196 매수 강도: 기대 문턱 m (기본 = 지금 매수 강도 · 신중 0.15 · 보통 0.08 · 공격 0.03 · 자동 맞춤 · 🌵 가뭄 완화)
export const evFloor = () => { try { return bsNow().ev; } catch { return SU.margin; } };
export const consFloor = () => { try { return bsNow().cons; } catch { return SU.consK; } };
export const suWorth = (su, m = evFloor()) => !!su && su.id != null && fin(su.ev) && su.ev >= m - 1e-9;
// 🟢 v208 회의 길(토론 바닥·후보·즉시 회의)에서만: 실전 공부 자리(1년 시험 확실히 손해 아님)도 통과 · 회의 없는 코드 매수(🔁·🆕·📐)는 suWorth 그대로
export const suLive = (su, m = evFloor()) => !(su?.id != null && s2Resting(su.id)) && (suWorth(su, m) || (!!su && su.id != null && su.s2 === 1)); // 🔧 v210 검사: 쉬는 공부 자리는 회의·후보에서 뺌 (AI 비용)
// 토론 바닥 (⚙ chartScalp): 살 자리 EV ≥ 문턱 또는 분석 직원 합의 (💪 매수 강도 5/6 · 공격 4/6)↑
export const suFloor = (b, m = evFloor(), k = consFloor()) => suLive(b?.su, m) || (fin(b?.cnK) && b.cnK >= k);
export const suFloorNote = (b, m = evFloor()) => (b?.su?.id ? `토론 안 함: 📐 ${SU_KO[b.su.id]} 기대 수익 ${fin(b.su.ev) ? `${b.su.ev > 0 ? '+' : ''}${b.su.ev}%` : '성적 없음'} < 비용 문턱 +${m}% (AI 0원)` : '토론 안 함: 📐 차트 자리 없음 (AI 0원)');
// 한 줄: "📐 눌림 반등 · 5분 90일 58% · 평균 +0.42% (n번) · 1년(15분) 55%" (기대 수익은 5분봉 성적으로)
export function suLine(su) {
  if (!su?.id) return '';
  const s = su.st, y = su.y, yr = (s?.n ? ` · ${su.tf ? `${su.tf}분 ${su.tf === 1 ? '30일' : '1년'}` : '5분 90일'} ${s.w}% · 평균 ${s.m > 0 ? '+' : ''}${s.m}% (${s.n}번)` : ' · 성적 쌓는 중') + (y?.n ? ` · 1년(15분) ${y.w}%` : '');
  return `📐 ${SU_KO[su.id]}${yr}${fin(su.ev) ? ` · 기대 ${su.ev > 0 ? '+' : ''}${su.ev}%` : ''}${su.anti?.length ? ` · ⚠ ${su.anti.map(a => a.ko).join('·')}` : ''}`;
}

// ── 후보 고르기 (market.js) ────────────────────────────────────────────────
//  scored: 시완이 본 코인 (s.su · s.fav · s.focus · s.sim.knn) · old: 예전 방식 후보 (순서대로) · want: 후보 수
//  → 예전 후보 순서 그대로 (점수 순) + 빠진 고른 코인·박스 돌파로 부른 코인은 뒤에 붙임 (예전처럼 늘 회의)
// 🔧 v226.8: 회의 후보는 점수 순 그대로 (📐 자리 기대 순으로 안 바꾸고 · 자리 없음·기대 낮음이어도 안 뺌) · 자리(su)는 붙여 두고 점수(suPart·ov)에만 씀
//  1년 시험: 모든 자리가 비용 뺀 뒤 − (기준선 아무 봉 −0.389% 와 비슷) → 자리 기대로 후보를 거르면 근거 없이 좋은 점수 코인을 버림
//  suWhy: keep(고른 코인·박스 돌파로 부른 코인) · setup(기대 ≥ 문턱 자리) · score(점수로 온 코인) · want 는 예전 부르는 곳과 맞춤 (안 씀)
export function suPick(scored = [], old = [], want = 5, m = evFloor()) {
  const o = old || [], keep = (scored || []).filter(s => (s.fav || s.focus) && !o.includes(s)); // 🔧 v226.8 검사: 고른 코인은 예전처럼 늘 후보
  return [...o, ...keep].map(s => { s.suWhy = s.fav || s.focus ? 'keep' : suLive(s.su, m) ? 'setup' : 'score'; delete s.suSim; return s; });
}

// ── 뉴스·커뮤니티 감점은 30%만 (더하는 점수는 그대로 · 큰 악재는 막음) ──────────
export const NEWS_NEG = 0.3;
export const newsClamp = (who, x, on) => (on && (who === 'NOVA' || who === 'VIBE') && x < 0 ? Math.round(x * NEWS_NEG * 1e4) / 1e4 : x);
// 큰 악재: 상장폐지·거래지원 종료·투자 유의/경고·유의 종목·입출금 중단·해킹/보안 사고 → 사지 않음 ('해제'는 빼고)
// 🔧 v226.16 정확히 그 코인만: '비트코인캐시' 뉴스가 비트코인을, '이더리움클래식'이 이더리움을 막던 것
//  기호는 영문·숫자 경계 · 한글 이름은 뒤에 조사만 붙거나 끝 · 더 긴 다른 코인 이름(names: 시세 목록 이름표)의 일부면 아님 (긴 이름 우선)
//  뉴스에 다른 코인 표시가 있고 그 코인 기호도 글에 있으면 그 코인 뉴스 (같은 글에 이름만 나온 것)
let VETO_NAMES = {};
export const setVetoNames = n => { if (n && typeof n === 'object') VETO_NAMES = n; };
//  🔧 v226.16 검사: 조사 여러 개('에도'·'에서는'·'과의')도 됨 · '네트워크'·'재단' 같은 말도 됨 · 이름표가 있으면 더 긴 코인 이름만 아니면 됨 ('수이네트워크')
const JOSA = /^(?:으로|에서|에게|까지|부터|처럼|보다|마저|조차|라도|이나|이랑|에선|은|는|이|가|을|를|의|에|와|과|도|로|만|엔|랑|나)+(?![가-힣])/;
const COIN_SFX = /^(?:네트워크|재단|체인|메인넷|프로토콜|코인|토큰|지갑|생태계|측|팀)/;
const reEsc = x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function coinIn(t0, market, name = '', names = VETO_NAMES) {
  const t = String(t0 || ''), sym = String(market || '').replace(/^KRW-/, '');
  if (sym && new RegExp(`(^|[^A-Za-z0-9])${reEsc(sym)}(?![A-Za-z0-9])`).test(t)) return true;
  if (!name) return false;
  const table = Object.keys(names || {}).length > 0;
  const longer = Object.entries(names || {}).filter(([m, n]) => m !== market && typeof n === 'string' && n.length > name.length && n.includes(name)).flatMap(([, n]) => [n, n.replace(/\s+/g, '')]);
  for (let i = t.indexOf(name); i >= 0; i = t.indexOf(name, i + 1)) {
    if (i > 0 && /[가-힣A-Za-z0-9]/.test(t[i - 1])) continue;
    const rest = t.slice(i + name.length);
    if (longer.some(n => { const k = n.indexOf(name); return k >= 0 && i - k >= 0 && t.slice(i - k, i - k + n.length) === n; })) continue;
    if (/^[가-힣]/.test(rest) && !JOSA.test(rest) && !COIN_SFX.test(rest) && !table) continue; // 이름표 없으면 조사·뒷말만
    return true;
  }
  return false;
}
// 🔧 v226.16 정기 점검·네트워크 업그레이드로 입출금만 잠깐 멈춤 = 알림만 (큰 악재 아님) · 상장폐지·유의·해킹 같은 다른 악재가 같이 있으면 그대로 큰 악재
const MAINT = /정기\s*점검|(시스템|지갑|서버|네트워크)\s*(정기\s*)?점검|(네트워크|메인넷)\s*(업그레이드|업데이트|전환)|하드\s*포크|업그레이드|점검/;
const WALLET = /(입출금|입금|출금)\s*(일시\s*)?(중단|중지|정지)/;
const URGENT = /긴급|비정상|이상\s*(거래|징후|출금)|보안|공격|취약|사고|오류|장애|도난|실패|정지|중단|중지|장기화|지연|무기한|미정|exploit|hack/i; // 정기가 아닌 멈춤은 그대로 큰 악재
// 🔧 v226.16 검사: '예정된' 점검만 알림 (정기·예정·날짜/시간 표시가 있어야) · 실패·체인 정지·장기화·지연·무기한·미정은 큰 악재 (입출금 중단 말 자체는 빼고 봄)
const SCHED = /정기|예정|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*[/.]\s*\d{1,2}|\d{1,2}\s*:\s*\d{2}|\d{1,2}\s*시/;
const routine = t => { const r = t.replace(new RegExp(WALLET, 'g'), ' '); return MAINT.test(t) && SCHED.test(t) && !URGENT.test(r) && WALLET.test(t) && !NEWS_BAD.test(r); };
// 큰 악재: 상장폐지·거래지원 종료·투자 유의/경고·유의 종목·입출금 중단·해킹/보안 사고 → 사지 않음 ('해제'는 빼고)
//  alert: 정기 점검 입출금 중단 같은 '알림만' 줄을 담을 배열 (선택)
export function hardVeto(market, nova, name = '', names = VETO_NAMES, alert = null) {
  const clean = t0 => String(t0).replace(new RegExp(NEWS_FREED, 'g'), ' ').replace(NEWS_NOTBAD, ' '); // '유의 종목 해제'·'자금 유출'은 뺌 (newswatch 와 같은 규칙)
  const bad = t0 => { const t = clean(t0); return !NEWS_BAD.test(t) ? false : routine(t) ? 'note' : true; };
  for (const x of nova?.news || []) {
    const t = `${x.title || ''} ${x.summary || ''}`;
    const other = x.market && x.market !== market && coinIn(t, x.market, '', {});
    const mine = x.market === market || (!other && coinIn(t, market, name, names));
    const b = mine && x.sentiment !== '호재' ? bad(t) : false;
    if (b === 'note') { alert?.push?.(`정기 점검 입출금 중단 (알림만): ${String(x.title || '').slice(0, 40)}`); continue; }
    if (b) return `큰 악재 뉴스 (막음): ${String(x.title || '').slice(0, 40)}`;
  }
  const it = (nova?.items || []).find(i => i.market === market);
  const b = it && +it.score <= -1.5 ? bad(`${it.view || ''} ${(it.evidence || []).join(' ')}`) : false;
  if (b === 'note') alert?.push?.(`정기 점검 입출금 중단 (알림만): ${String(it.view || '').slice(0, 40)}`);
  else if (b) return `기찬 큰 악재 (막음): ${String(it.view || '').slice(0, 40)}`;
  return '';
}
// ⚠ v228 뉴스 경고 (막지 않음): 그 코인 악재 기사지만 큰 악재(hardVeto)는 아님 → 토론·다인·리스크 팀·승우가 보고 정함 (크기 안 줄임)
//  hardVeto 가 '' 일 때만 부름 · 정기 점검 입출금 중단(알림만)은 뺌 · '🚫'·'큰 악재' 말은 안 씀 (funnel.noteWhy 가 막힘으로 읽음)
export function newsWarn(market, nova, name = '', names = VETO_NAMES) {
  const clean = t0 => String(t0).replace(new RegExp(NEWS_FREED, 'g'), ' ').replace(NEWS_NOTBAD, ' ');
  for (const x of nova?.news || []) {
    if (x.sentiment === '호재') continue;
    const t = `${x.title || ''} ${x.summary || ''}`;
    const other = x.market && x.market !== market && coinIn(t, x.market, '', {});
    const mine = x.market === market || (!other && coinIn(t, market, name, names));
    if (!mine) continue;
    const c = clean(t);
    if (routine(c)) continue;
    if (x.sentiment === '악재' || NEWS_WARN.test(c) || NEWS_BAD.test(c)) return `뉴스 경고: ${String(x.title || '').slice(0, 40)}`;
  }
  const it = (nova?.items || []).find(i => i.market === market);
  if (it && +it.score <= -1.5) return `기찬 경고: ${String(it.view || '').slice(0, 40)}`;
  return '';
}

// ── 화면 카드 (기록 탭) ────────────────────────────────────────────────────
//  trades: 실제 매매 (t.su · t.pct) · list: 점수판 줄 (p.su · p.xr 1시간 채점)
export function suCard(cfg = {}, trades = [], list = [], st = suState(), esc = s => String(s ?? '')) {
  const off = cfg.chartScalp === 'off', fmt = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—'), cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const net = t => (fin(t.pct) ? t.pct : null); // 실제 수익률 (수수료 포함)
  const rows = SETUPS.map(({ id, ko }) => {
    const tr = trades.filter(t => t.su === id && fin(net(t))), sc = list.filter(p => p.src === 'TEAM' && p.su === id && fin(p.xr));
    const a = statOf(allArr(st, id)), y = statOf(allArr(st, id, ['u15'])), avg = xs => (xs.length ? r2(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
    return { ko, tn: tr.length, tw: tr.length ? Math.round(tr.filter(t => net(t) > 0).length / tr.length * 100) : null, tm: avg(tr.map(net)), sn: sc.length, sm: avg(sc.map(p => p.xr)), a, y };
  });
  const coins = Object.keys(st.coins || {}).length, ready = suReady(st), b = statOf(allArr(st, '_b'));
  let bk = null; try { bk = bsKnobs(cfg); } catch { bk = null; } // 💪 v196 매수 강도
  const tl = bk ? tuneLine(bk) : '';
  const cell = x => (x.n ? `${x.n}번 · ${x.w}%<br><b class="${cls(x.m)}">${fmt(x.m)}</b> · 이익비 ${x.pf}` : '—');
  return (off ? '<p class="note">⚙에서 꺼짐 · 예전 방식으로 후보를 골라요 (성적은 그대로 남음)</p>' : '')
    + (!off && cfg.yearTest === false ? '<p class="note">⚠ 📈 1년 시험이 꺼져 있어 차트를 안 받아요 → 자리 성적을 못 쌓아 예전 방식으로 후보를 골라요 (⚙ 1년 시험 켜기).</p>' : '')
    + (!off && !ready ? `<p class="note">⏳ 아직 자리 성적이 있는 코인이 ${SU.minCoins}개 미만 (${coins}개) · 그동안은 예전 방식으로 후보·점수·토론을 해요.</p>` : '')
    + (st.leak ? '<p class="note">🔭 미래 엿보기 검사에 걸려 자리 성적을 안 써요 (예전 방식).</p>' : '')
    + (() => { try { const t = rbChip('su:'); return t ? `<p class="note">${esc(t)} (자리 성적 · 그림자로 간 자리는 기대 수익을 안 믿고 새로 안 삼)</p>` : ''; } catch { return ''; } })() // 🧪 v207
    + (bk ? `<p class="note su-bs">💪 ${esc(bsLine(bk))}${tl ? `<br>📐 ${esc(tl)}` : ''}${(() => { try { return cfg.mode === 'hand' ? '' : `<br>${esc(cg2Line(cfg.mode || 'dry'))}<br>${esc(calLine(cfg.mode || 'dry'))}`; } catch { return ''; } })()}</p>` : '')
    + `<table class="sb"><tr><th>자리</th><th>실제 매매</th><th>회의 후보 1시간<br><small>시완 계획 채점</small></th><th>5분 90일<br><small>살 때 기준</small></th><th>15분 1년</th></tr>${rows.map(r => `<tr><td>${esc(r.ko)}</td><td>${r.tn ? `${r.tn}번 · ${r.tw}%<br><b class="${cls(r.tm)}">${fmt(r.tm)}</b>` : '—'}</td><td>${r.sn ? `${r.sn}번<br><b class="${cls(r.sm)}">${fmt(r.sm)}</b>` : '—'}</td><td>${cell(r.a)}</td><td>${cell(r.y)}</td></tr>`).join('')}<tr><td>기준선 (아무 봉)</td><td>—</td><td>—</td><td>${cell(b)}</td><td>—</td></tr></table>`
    + `<p class="note">시험: 받아 둔 차트 코인 ${coins}개 (15분봉 1년 · 5분봉 90일) · 다음 봉 시가에 사서 그 자리 손절·목표 + 20분 점검 · 60분 정리 · 왕복 비용 뺌 · 코인마다 ${SU.everyH}시간에 한 번. 기대 수익은 살 때와 같은 5분봉 성적으로 · 이 코인은 빼고 다른 코인 평균 쪽으로 줄여 보고(${SU.minCoins}개·${SU.minAll}번↑부터 믿음) · 기준선(아무 봉에서나 샀다면)보다 나은 만큼만 · 호가 차이가 크면 그만큼 더 뺌. 후보·토론은 비용 뺀 기대 +${bk ? bk.ev : SU.margin}%↑ 자리만 (AI 아낌 · 💪 매수 강도 따라). 회의 후보 1시간 칸은 v199부터 자리로 살 때 실제 계획(자리 손절·목표 · 종가 확인 손절 · 본전 앞당김)으로 채점해요 (그 전 줄은 시완 계획).</p>`;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 · 기다리지 않음 ──
export const methods = {
  suOn() { return suOn(this.cfg); },
  // 🔧 v199 채점 계획 (점수판 줄 · 시완 채점 기록) · 살 때와 같은 본전 시점(suBeR)
  suGradeOf(su, price, rt) { try { return suGrade(su, price, rt, this.cfg, this.suBeR?.() ?? 1); } catch { return null; } },
  suXoOf(sp, rt) { try { return suXo(sp, rt, this.cfg, this.suBeR?.() ?? 1); } catch { return null; } },
  // 🪤🛟 v196 📐 자리로 산 새 보유: 종가 확인 손절(fd) + 본전 앞당김(beSoon) · ⚙ fakeDropStop 'off' · 🐘 · 시험에서 새 매도가 못하면(suExitOk) 예전 그대로
  suExitFields(p, entry, stop) {
    try {
      if (!p?.scalp || p.big4 || this.cfg.mode === 'hand' || this.cfg.fakeDropStop === 'off' || !suOn(this.cfg) || !(entry > 0) || !(stop > 0) || !(stop < entry)) return {};
      if (!suExitOk().ok) return {};
      return { fd: { s0: stop, hard: fdHard(entry, stop, stopCapOf(this.cfg)) } /* 🔧 손절 규칙은 고정 한도 */, beSoon: 1 };
    } catch { return {}; }
  },
  // 스캔이 찾은 자리 코인 → 1년 차트 받을 목록 뒤에 (yeartest yrWant)
  //  🔧 v195 검사: 스캔마다 바뀌는 코인으로 차트 저장소가 돌지 않게 · 🔧 v199: 최근 6번 스캔 중 2번↑ 자리가 보인 코인 (연속 3번은 자리가 봉 하나라 거의 안 됐음) · 기대 수익 높은 순 · 최대 12개
  suSeen(list = []) {
    try {
      const now = new Set((list || []).filter(s => s?.market).map(s => s.market)), h = (this.suSeenH ||= []);
      h.unshift(now); h.length = Math.min(h.length, SU.seenWin);
      const n = {}; for (const x of h) for (const m of x) n[m] = (n[m] || 0) + 1;
      this.suSeenN = n;
      this.suWant = (list || []).filter(s => s?.market && n[s.market] >= SU.seenK).sort((a, b) => (b.ev ?? -9) - (a.ev ?? -9)).slice(0, 12).map(s => s.market);
    } catch { this.suWant = []; }
  },
  // 틱마다 (1분에 한 번 · 한 코인만): 받아 둔 차트 코인 중 6시간 넘게 안 셌거나 · 그 뒤 봉이 30%↑ 늘어난(받는 중이던) 코인 하나 → 5분·15분 성적 다시 셈
  //  🔧 v195 검사: 회의 중이면 쉬어 감(최대 10분) · 1000봉마다 쉼 · 읽기만(지우기 순서 안 바꿈) · 하루 한 번 🔭 미래 엿보기 검사 (걸리면 성적 안 씀)
  async suTick(now = Date.now()) {
    if (this.suBusy || !this.suOn() || now - (this.suAt || 0) < SU.tickSec * 1e3) return null;
    const cc = this.yrCache; if (!cc?.idx) return null;
    this.suBusy = true; this.suAt = now;
    try {
      const st = suState(), nOf = (m, u) => (cc.meta ? cc.meta(m, u)?.n : Object.values(cc.idx).find(x => x?.m === m && x?.u === u)?.n) || 0;
      const coins = [...new Set(Object.values(cc.idx).filter(x => x?.n > SU.warm).map(x => x.m))];
      const grew = c => { const r = st.coins[c]; return !!r && [5, 15].some(u => nOf(c, u) > (r[`n${u}`] || 0) * SU.grow + 50); };
      const old = c => (st.coins[c]?.v || 0) < SU.ver; // 📐 v196 새 자리·캔들·새 매도로 다시 셈 (예전 성적 코인 먼저)
      const m = coins.filter(c => old(c) || now - (st.coins[c]?.at || 0) >= SU.everyH * 3600e3 || grew(c)).sort((a, b) => (old(b) - old(a)) || (st.coins[a]?.at || 0) - (st.coins[b]?.at || 0))[0];
      if (!m) return null;
      const t0 = Date.now(), pause = async () => { await new Promise(r => setTimeout(r, 0)); while (this.busy && Date.now() - t0 < SU.busyMaxMin * 60e3) await new Promise(r => setTimeout(r, 2000)); };
      const rt = costOf(m, this.cfg, { book: false }) /* 🔬 v200 배운 슬리피지 (그 코인 10건부터 · 없으면 설정값 그대로) */, cap = stopCapOf(this.cfg), buyCap = capOf(this.cfg, false) /* 💪 1년 시험은 🌵 가뭄 완화 없이 · 손절은 고정 한도 */, rec = { at: now, rt: r3(rt), v: SU.ver, cap: buyCap } /* 🔧 그때 쓴 손실 한도 */, ccOn = this.cfg.fakeDropStop !== 'off', beR = (() => { try { return this.suBeR?.() ?? 1; } catch { return 1; } })();
      let look = null;
      for (const u of [5, 15]) {
        const S = await cc.load(m, u, now, false).catch(() => null); if (!S?.n) continue;
        const rb = { b: {}, nb: u === 5 ? {} : null, span: (u === 5 ? 90 : 365) * 1440, ...(u === 15 ? { noLag: 1 } : {}) }; // 🧪 v207 시간 칸 · 이웃값 (5분봉만)
        rec[`n${u}`] = S.n; rec[`u${u}`] = await backtest({ ...S, u }, rt, { pause, cap, buyCap, cc: ccOn, pats: u === 5, beR, rb });
        rec[`r${u}`] = { b: rb.b, ...(rb.nb ? { nb: rb.nb } : {}) };
        if (u === 5 && now - (st.lookAt || 0) >= SU.lookH * 3600e3 && S.n > SU.warm + 50) { await pause(); const idx = Array.from({ length: 8 }, () => SU.warm + Math.floor(Math.random() * (S.n - SU.warm))); look = suLook({ ...S, u }, idx, rt); }
      }
      const st2 = suState(); st2.coins[m] = rec; // 계산하는 동안 바뀐 것 다시 읽고 이 코인만
      if (look) { st2.lookAt = now; if (!look.ok) { st2.leak = { at: now, m, bad: look.bad.slice(0, 4) }; this.log?.(`🔭 📐 차트 자리 미래 엿보기 검사에 걸림 (${m}) → 자리 성적을 안 쓰고 예전 방식으로 돌아가요.`); } else if (st2.leak) delete st2.leak; }
      const ks = Object.keys(st2.coins).sort((a, b) => (st2.coins[b].at || 0) - (st2.coins[a].at || 0));
      for (const k of ks.slice(SU.keepCoins)) delete st2.coins[k];
      st2.at = now; save(SU.key, st2);
      return m;
    } catch (e) { if (globalThis.SU_DEBUG) console.log(e); return null; } finally { this.suBusy = false; }
  },
};
