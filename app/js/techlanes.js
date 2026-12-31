// 📐 v228.108 유진 차트 기술별 매수 길 (🎯 유진 몫만 · 코드 · AI 0원 · 사기만(롱) · 순수 함수)
//  대표님 결정: "기술 하나 = 매수 길 하나" · 기술 조건이 맞으면 → 지정가(매수호가)로 삼 → 목표가에 팖 · 손절·시간 정리
//  21개 기술 (6 묶음) · 🔗 바이낸스 선물 먼저 오름은 앱에 선물 시세가 없어 뺌 (바이낸스는 현물만 받음)
//   📉 되돌림: RSI 과매도 반등 · 볼린저 하단 반등 · VWAP 아래 되돌림 · 스토캐스틱 반등 · 이격도 과다
//   📈 추세: EMA 골든크로스 · MACD 전환 · 슈퍼트렌드 전환 · ADX 추세 시작 · 일목 구름 돌파
//   🚀 돌파: 박스 상단 돌파 · 전고점 돌파 · 볼린저 수축 후 확장 · 거래량 급증 돌파 · 1분 연속 양봉
//   🧱 지지: 지지선 반등 · 매물대 하단 반등 · 이전 돌파선 재시험
//   📊 호가·체결: 매수벽 등장 · 체결 매수 우위 급증
//   🔗 다른 시장: 업비트 먼저 오름
//  규칙: 봉 기술은 닫힌 1분봉만 (봉 i 까지 · 지표는 0..i 로만 → 잘라도 같은 값) · 호가·체결·업비트는 그 순간 값만
//  방식 둘 (같은 신호로 나란히 채점): (A) 한 번에 · (B) 나눠 사기 (반 먼저 · 1~3분 안에 +0.15%↑ 이고 1분봉이 오르면 나머지 반 · 산 값 아래로는 절대 안 더 삼 = 물타기 없음)
//   + 나눠 팔기 (목표의 60% 에서 반 팔고 남은 반은 손절선을 본전+비용으로 올린 뒤 따라 팖)
//   실전은 (B) 부터 · 다른 방식은 그림자 · 20번↑ 짝 비교에서 그림자 방식이 비용 빼고 낫고 t > 1 이면 바꿈
//  크기: 평소 코드 매수(×0.5)의 ×0.25 로 바로 실전 → 증명(30번↑ · 3일↑ · 코인 6개↑ · 평균 > 0 · t > 1.5 · 🧮 심판) ×0.5 → 실전 30번 더 평균 > 0 → ×1
//  자동 끄기: 실전 최근 15번 평균 < 0 · t < −1 → 3일 그림자 (그림자는 계속 채점 → 증명되면 다시 ×0.25)
//  자동 맞춤: 기술마다 그림자 20번↑ → 그 기술 자기 MFE·MAE 로 목표·손절 (묶음 기본값의 0.5~2배 · 비용 뺀 평균이 기본보다 나을 때만)
//  나쁜 시간: 기술마다 30번↑ → 한국 시간 시(時)마다 5번↑ · t < −1 이면 그 시간엔 실전 안 삼 (그림자는 그대로)
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
import { TF, tickNo, tickReal, tickOf } from './tickfix.js';
import { tkTgCap, tkTgHi, isBrk, BRK_IDS, RT_IDS, tkRtCount, tkCmp, TB } from './tkbrk.js'; // 📐 v228.117 돌파 되돌림 · 목표 상한
import { ttIn, ttHtml } from './tktime.js'; // 🎯 v228.121 시간 손절 줄이기 칸
import { twIn, twHtml } from './tkwin.js'; // 🎯 겹침 보너스 · 이긴 매매 키우기 칸
import { mkIn, mkLine } from './tkmaker.js'; // 💱 v228.133 지정가 먼저 칸
import { rrIn, rrLine } from './tkrr.js'; // 🔧 점검 ⑤ 목표 1.5배 칸
import { cboIn, cboLine } from './yjcombov.js'; // 🧪 v228.193 1,500가지 시험 칸
import { exIn, exLine } from './tkexh.js'; // 🌋 극단 몰림 거르기 칸
import { tgIn, tgLine } from './tktgsl.js'; // 🎯 v228.x 목표 ≥ 손절 칸
import { hfIn, hfLine } from './tkhot.js'; // 🔥 v228.133 집중 칸

export const TK = Object.freeze({
  key: 'techLaneSt', logKey: 'techLaneLog', via: 'tk:', lane: '🎯 유진 기술', tag: '📐',
  baseK: 0.5, steps: Object.freeze([0.25, 0.5, 1]), // 평소 코드 매수 ×0.5 의 ×0.25 → ×0.5 → ×1
  maxOpen: 10, maxDay: 120, laneOpen: 1, laneDay: 10, famCoolMs: 10 * 60e3, coinCoolMs: 30 * 60e3, sigCoolMs: 10 * 60e3, buyGapMs: 60e3,
  makerT: 30, maxMove: 0.3, freshMs: 90e3, // 지정가 30초 기다림 (90초 안) → 안 사지면 '미체결' · 신호가 90초 넘게 묵으면 안 삼
  addUp: 0.15, addMinMs: 60e3, addMaxMs: 180e3, splitAt: 0.6, half: 0.5,
  proofN: 30, proofDays: 3, proofCoins: 6, proofT: 1.5, pastW: 0.5, upN: 30,
  offN: 15, offT: -1, offMs: 3 * 864e5, backN: 20, backT: 1,
  tuneN: 20, hourN: 30, hourMin: 5, hourT: -1, swN: 20, swT: 1,
  universe: 40, spMax: 0.15, barReq: 4, keepRows: 120, keepLive: 50, warm: 60,
  rrMin: 2, slMin: 0.3, tickMax: TF.maxPct, tickN: TF.minTicks, // 📐 v228.111 목표 ≥ 손절 × 2 · 맞춤 손절 0.3%↑ · 호가 한 칸 ≤ 0.1% · 손절·목표 각각 3칸↑
});
// 묶음: 목표 % · 손절 % · 최대 보유 분
export const FAM = Object.freeze({
//  📐 v228.111 손익비 고침: 목표 ≥ 손절 × 2 (예전 +0.5%/−0.45% 는 비용 빼면 이겨도 +0.37% · 져도 −0.6~0.7% → 승률 62~65% 넘어야 본전)
//   시간도 목표가 먼 만큼 늘림 (25~45분)
  dip: Object.freeze({ ko: '📉 되돌림', tg: 1.0, sl: 0.5, mm: 30 }),
  trend: Object.freeze({ ko: '📈 추세', tg: 1.3, sl: 0.6, mm: 45 }),
  brk: Object.freeze({ ko: '🚀 돌파', tg: 1.3, sl: 0.6, mm: 35 }),
  sup: Object.freeze({ ko: '🧱 지지', tg: 1.0, sl: 0.5, mm: 30 }),
  book: Object.freeze({ ko: '📊 호가·체결', tg: 1.0, sl: 0.5, mm: 25 }),
  mkt: Object.freeze({ ko: '🔗 다른 시장', tg: 1.1, sl: 0.5, mm: 25 }),
});
export const FAM_IDS = Object.freeze(Object.keys(FAM));
// src: bar (1분봉) · book (호가) · flow (체결) · up (업비트)
export const TECH = Object.freeze([
  { id: 'rsi', fam: 'dip', ko: 'RSI 과매도 반등', src: 'bar' },
  { id: 'bb', fam: 'dip', ko: '볼린저 하단 반등', src: 'bar' },
  { id: 'vwap', fam: 'dip', ko: 'VWAP 아래 되돌림', src: 'bar' },
  { id: 'stoch', fam: 'dip', ko: '스토캐스틱 반등', src: 'bar' },
  { id: 'disp', fam: 'dip', ko: '이격도 과다', src: 'bar' },
  { id: 'ema', fam: 'trend', ko: 'EMA 골든크로스', src: 'bar' },
  { id: 'macd', fam: 'trend', ko: 'MACD 전환', src: 'bar' },
  { id: 'st', fam: 'trend', ko: '슈퍼트렌드 전환', src: 'bar' },
  { id: 'adx', fam: 'trend', ko: 'ADX 추세 시작', src: 'bar' },
  { id: 'ichi', fam: 'trend', ko: '일목 구름 돌파', src: 'bar' },
  { id: 'box', fam: 'brk', ko: '박스 상단 돌파', src: 'bar' },
  { id: 'hh', fam: 'brk', ko: '전고점 돌파', src: 'bar' },
  { id: 'sqz', fam: 'brk', ko: '볼린저 수축 후 확장', src: 'bar' },
  { id: 'vol', fam: 'brk', ko: '거래량 급증 돌파', src: 'bar' },
  { id: 'up3', fam: 'brk', ko: '1분 연속 양봉', src: 'bar' },
  { id: 'sup', fam: 'sup', ko: '지지선 반등', src: 'bar' },
  { id: 'vp', fam: 'sup', ko: '매물대 하단 반등', src: 'bar' },
  { id: 'retest', fam: 'sup', ko: '이전 돌파선 재시험', src: 'bar' },
  { id: 'wall', fam: 'book', ko: '매수벽 등장', src: 'book' },
  { id: 'flow', fam: 'book', ko: '체결 매수 우위 급증', src: 'flow' },
  { id: 'upb', fam: 'mkt', ko: '업비트 먼저 오름', src: 'up' },
].map(t => Object.freeze(t)));
export const TK_SKIP = Object.freeze([{ id: 'bnf', fam: 'mkt', ko: '바이낸스 선물 먼저 오름', why: '앱에 바이낸스 선물 시세가 없음 (현물만 받음)' }]);
export const TECH_BY = Object.freeze(Object.fromEntries(TECH.map(t => [t.id, t])));
export const BAR_IDS = Object.freeze(TECH.filter(t => t.src === 'bar').map(t => t.id));
export const tkVia = id => `${TK.via}${id}`;
export const tkIdOf = via => (typeof via === 'string' && via.startsWith(TK.via) && TECH_BY[via.slice(TK.via.length)] ? via.slice(TK.via.length) : null);
export const isTkVia = via => !!tkIdOf(via);
export const tkKo = id => (TECH_BY[id] ? `📐 ${TECH_BY[id].ko}` : `📐 ${id}`);
export const TK_MODES = Object.freeze(['live', 'shadow', 'off']);
export const tkModeOf = cfg => (TK_MODES.includes(cfg?.techLanes) ? cfg.techLanes : 'live');
export const tkCost = (cfg = {}) => ({ fee: fin(+cfg.feePct) ? +cfg.feePct : 0.04, slip: fin(+cfg.slippagePct) ? +cfg.slippagePct : 0.05 });
export const kstHour = ms => new Date(+ms + 9 * 3600e3).getUTCHours();
export const kstDay = ms => new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── 지표 (봉 i 값은 0..i 봉만) ─────────────────────────────────────────────
function smaA(xs, n, N) { const out = new Float64Array(n).fill(NaN); let s = 0; for (let i = 0; i < n; i++) { s += xs[i]; if (i >= N) s -= xs[i - N]; if (i >= N - 1) out[i] = s / N; } return out; }
// 스토캐스틱 (14 · 3 · 3): %K = SMA3(raw) · %D = SMA3(%K)
export function stochOf(S, N = 14) {
  const { n, h, l, c } = S, raw = new Float64Array(n).fill(NaN);
  for (let i = N - 1; i < n; i++) { let H = -Infinity, L = Infinity; for (let k = i - N + 1; k <= i; k++) { if (h[k] > H) H = h[k]; if (l[k] < L) L = l[k]; } raw[i] = H > L ? (c[i] - L) / (H - L) * 100 : 50; }
  const fill = a => { const b = Float64Array.from(a); for (let i = 0; i < n; i++) if (!fin(b[i])) b[i] = 50; return b; };
  const k = smaA(fill(raw), n, 3), d = smaA(fill(k), n, 3);
  for (let i = 0; i < Math.min(n, N + 4); i++) { k[i] = NaN; d[i] = NaN; }
  return { k, d };
}
// 슈퍼트렌드 (ATR 10 · ×3) 방향: 1 위 · −1 아래
export function superDir(S, N = 10, M = 3) {
  const { n, h, l, c } = S, dir = new Int8Array(n), tr = new Float64Array(n);
  for (let i = 0; i < n; i++) tr[i] = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i];
  let atr = NaN, up = NaN, dn = NaN, d = 0;
  for (let i = 0; i < n; i++) {
    if (i < N) { if (i === N - 1) { let s = 0; for (let k = 0; k < N; k++) s += tr[k]; atr = s / N; } else continue; } else atr = (atr * (N - 1) + tr[i]) / N;
    const mid = (h[i] + l[i]) / 2, bu = mid + M * atr, bl = mid - M * atr;
    const nu = !fin(up) || bu < up || c[i - 1] > up ? bu : up, nl = !fin(dn) || bl > dn || c[i - 1] < dn ? bl : dn;
    if (d === 0) d = c[i] >= mid ? 1 : -1; else if (d === 1 && c[i] < nl) d = -1; else if (d === -1 && c[i] > nu) d = 1;
    up = nu; dn = nl; dir[i] = d;
  }
  return dir;
}
// 일목: 전환선(9) · 기준선(26) · 구름 위 끝(26봉 전 선행 A·B 중 큰 것)
export function ichiOf(S) {
  const { n, h, l } = S, mid = (a, b, i) => { let H = -Infinity, L = Infinity; for (let k = i - a + 1; k <= i; k++) { if (h[k] > H) H = h[k]; if (l[k] < L) L = l[k]; } return (H + L) / 2; };
  const ten = new Float64Array(n).fill(NaN), kij = new Float64Array(n).fill(NaN), sa = new Float64Array(n).fill(NaN), sb = new Float64Array(n).fill(NaN), top = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i >= 8) ten[i] = mid(9, 0, i);
    if (i >= 25) { kij[i] = mid(26, 0, i); sa[i] = (ten[i] + kij[i]) / 2; }
    if (i >= 51) sb[i] = mid(52, 0, i);
    const j = i - 26; if (j >= 51) top[i] = Math.max(sa[j], sb[j]);
  }
  return { ten, kij, top };
}
// 매물대 (봉 a..b · 가격 칸 24개): POC(가장 많이 거래된 칸 가운데) · VAL(거래 70% 칸 아래 끝)
export function volProf(S, a, b, bins = 24) {
  a = Math.max(0, a); if (b - a < 20) return null;
  let H = -Infinity, L = Infinity; for (let k = a; k <= b; k++) { if (S.h[k] > H) H = S.h[k]; if (S.l[k] < L) L = S.l[k]; }
  if (!(H > L)) return null;
  const w = (H - L) / bins, vol = new Float64Array(bins);
  for (let k = a; k <= b; k++) { const tp = (S.h[k] + S.l[k] + S.c[k]) / 3; vol[Math.min(bins - 1, Math.floor((tp - L) / w))] += S.v[k] > 0 ? S.v[k] : 0; }
  let poc = 0; for (let i = 1; i < bins; i++) if (vol[i] > vol[poc]) poc = i;
  const tot = vol.reduce((s, x) => s + x, 0); if (!(tot > 0)) return null;
  let lo = poc, hi = poc, acc = vol[poc];
  while (acc < tot * 0.7 && (lo > 0 || hi < bins - 1)) { const dn = lo > 0 ? vol[lo - 1] : -1, up = hi < bins - 1 ? vol[hi + 1] : -1; if (up >= dn) { hi++; acc += vol[hi]; } else { lo--; acc += vol[lo]; } }
  return { poc: L + (poc + 0.5) * w, val: L + lo * w, vah: L + (hi + 1) * w };
}
const maxH = (S, a, b) => { let m = -Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.h[k] > m) m = S.h[k]; return m; };
const minL = (S, a, b) => { let m = Infinity; for (let k = Math.max(0, a); k <= b; k++) if (S.l[k] < m) m = S.l[k]; return m; };
const green = (S, i) => S.c[i] > S.o[i];

// 한 번 계산 (코인 1분봉 열 S · prepTf 결과 I) → 봉 기술이 같이 씀
export function tkPrep(S, I) { return { S, I, st: superDir(S), so: stochOf(S), ic: ichiOf(S) }; }

// 봉 기술 하나 (봉 i = 닫힌 봉) → null | { why }
export function tkBar(id, P, i) {
  const { S, I } = P, { c, o, h, l, v } = S, pc = x => r2(x * 100);
  if (!(i >= TK.warm) || i >= S.n) return null;
  switch (id) {
    case 'rsi': { const a = I.rsi14[i - 1], b = I.rsi14[i]; return fin(a) && fin(b) && a < 30 && b >= 30 && green(S, i) ? { why: `RSI ${r2(a)} → ${r2(b)} (30 위로)` } : null; }
    case 'bb': { const ok = fin(I.bbL[i - 1]) && c[i - 1] < I.bbL[i - 1] && c[i] > I.bbL[i] && green(S, i); return ok ? { why: `볼린저 하단 밖 마감 → 다시 안으로` } : null; }
    case 'vwap': {
      const vw = I.vw, sd = I.vsd; if (!vw || !fin(vw[i - 1]) || !(sd[i - 1] > 0)) return null;
      const lo1 = vw[i - 1] - sd[i - 1], lo0 = vw[i] - sd[i];
      return c[i - 1] < lo1 && (vw[i - 1] - c[i - 1]) / vw[i - 1] >= 0.003 && c[i] > lo0 && green(S, i) ? { why: `VWAP −1σ 아래 ${pc((vw[i - 1] - c[i - 1]) / vw[i - 1])}% → 되돌림` } : null;
    }
    case 'stoch': { const { k, d } = P.so; return fin(k[i - 1]) && fin(d[i - 1]) && k[i - 1] <= d[i - 1] && k[i] > d[i] && k[i - 1] < 20 && d[i - 1] < 20 ? { why: `스토캐스틱 %K ${r2(k[i])} > %D ${r2(d[i])} (20 아래)` } : null; }
    case 'disp': { const m1 = I.mid[i - 1]; if (!(m1 > 0)) return null; const g = c[i - 1] / m1 - 1; return g <= -0.012 && green(S, i) && c[i] > c[i - 1] ? { why: `이격도 ${r2(100 + g * 100)} (SMA20 아래 ${pc(-g)}%) → 첫 양봉` } : null; }
    case 'ema': return I.e9[i - 1] <= I.e21[i - 1] && I.e9[i] > I.e21[i] && c[i] > I.e50[i] ? { why: 'EMA9 가 EMA21 위로 (EMA50 위)' } : null;
    case 'macd': return I.hist[i - 1] <= 0 && I.hist[i] > 0 && c[i] > I.e21[i] ? { why: `MACD 막대 − → + (${r3(I.hist[i])})` } : null;
    case 'st': return P.st[i - 1] === -1 && P.st[i] === 1 ? { why: '슈퍼트렌드 아래 → 위로 바뀜' } : null;
    case 'adx': { const a = I.adx; return fin(a[i - 1]) && a[i - 1] < 20 && a[i] >= 20 && I.pdi[i] > I.mdi[i] ? { why: `ADX ${r2(a[i - 1])} → ${r2(a[i])} · +DI > −DI` } : null; }
    case 'ichi': { const T = P.ic.top; return fin(T[i - 1]) && fin(T[i]) && c[i - 1] <= T[i - 1] && c[i] > T[i] && P.ic.ten[i] > P.ic.kij[i] ? { why: '구름 위로 마감 · 전환선 > 기준선' } : null; }
    case 'box': {
      const H = maxH(S, i - 20, i - 1), L = minL(S, i - 20, i - 1);
      return (H - L) / L <= 0.01 && c[i] > H && v[i] >= 1.5 * (I.va[i] || Infinity) ? { why: `20봉 박스 ${pc((H - L) / L)}% 위로 · 거래 ×${r2(v[i] / I.va[i])}`, line: H } : null;
    }
    case 'hh': {
      if (i < 61) return null;
      const H = maxH(S, i - 60, i - 6), near = maxH(S, i - 5, i - 1);
      return near <= H && c[i] > H && c[i - 1] <= H ? { why: '60분 전고점 위로 마감', line: H } : null;
    }
    case 'sqz': return I.sqOn[i - 1] === 1 && I.sqOn[i] === 0 && I.mom[i] > 0 && I.mom[i] > I.mom[i - 1] ? { why: '볼린저 수축 풀림 · 힘 위로', line: fin(I.hh[i - 1]) && c[i] > I.hh[i - 1] ? I.hh[i - 1] : c[i - 1] } : null; // 📐 v228.117 돌파선: 20봉 고점을 넘었으면 그 값 · 아니면 앞 봉 마감
    case 'vol': return v[i] >= 3 * (I.va[i] || Infinity) && fin(I.hh[i - 1]) && c[i] > I.hh[i - 1] && green(S, i) ? { why: `거래 ×${r2(v[i] / I.va[i])} · 20봉 고점 위로`, line: I.hh[i - 1] } : null;
    case 'up3': {
      for (let k = i - 3; k <= i; k++) if (!green(S, k) || (k > i - 3 && !(c[k] > c[k - 1]))) return null;
      const g = c[i] / o[i - 3] - 1; return g >= 0.003 && g <= 0.015 && v[i] >= (I.va[i] || Infinity) && !green(S, i - 4) ? { why: `1분 양봉 4개 연속 +${pc(g)}%`, line: c[i - 1] } : null; // 📐 v228.117 돌파선: 앞 봉 마감
    }
    case 'sup': {
      const p1 = I.pl1[i], p2 = I.pl2[i]; if (p1 < 0 || p2 < 0 || i - p2 > 90) return null;
      const s = Math.min(l[p1], l[p2]); if (Math.abs(l[p1] - l[p2]) / s > 0.004 || p1 - p2 < 10) return null;
      if (maxH(S, p2, p1) < s * 1.004 || minL(S, i - 30, i - 1) < s * 0.999) return null; // 두 저점 사이 0.4%↑ 반등 · 최근 30분 그 아래로 안 빠짐
      return l[i] <= s * 1.002 && l[i] >= s * 0.997 && c[i] > s * 1.001 && green(S, i) ? { why: `저점 두 번 지지 ${s.toPrecision(6)} 에서 반등` } : null;
    }
    case 'vp': {
      const vp = volProf(S, i - 120, i - 1); if (!vp) return null;
      const fresh = l[i] <= minL(S, i - 10, i - 1), cameDown = Math.max(...Array.from({ length: 30 }, (_, k) => c[i - 1 - k] ?? -Infinity)) >= vp.poc, upper = h[i] > l[i] && (c[i] - l[i]) / (h[i] - l[i]) >= 0.6;
      return fresh && cameDown && upper && l[i] <= vp.val * 1.001 && c[i] > vp.val && c[i] < vp.poc && green(S, i) ? { why: `매물대 아래 끝 ${vp.val.toPrecision(6)} 반등 (가운데 ${vp.poc.toPrecision(6)})` } : null;
    }
    case 'retest': {
      for (let j = i - 3; j >= Math.max(21, i - 30); j--) {
        const L = maxH(S, j - 20, j - 1); if (!(c[j] > L * 1.002 && c[j - 1] <= L && v[j] >= 1.5 * (I.va[j] || Infinity))) continue; // 거래가 붙은 진짜 돌파
        let ok = maxH(S, j, i - 1) >= L * 1.003; for (let k = j + 1; k < i && ok; k++) if (c[k] < L * 0.997) ok = false; // 돌파 뒤 0.3%↑ 갔다가 돌아옴
        if (ok && l[i] <= L * 1.001 && c[i] > L && green(S, i)) return { why: `${i - j}분 전 돌파선 ${L.toPrecision(6)} 다시 받침` };
        return null;
      }
      return null;
    }
    default: return null;
  }
}
// 봉 기술 전부 (봉 i) → [{ id, why }]
export function tkBarAll(P, i, ids = BAR_IDS) { const out = []; for (const id of ids) { let x = null; try { x = tkBar(id, P, i); } catch { x = null; } if (x) out.push({ id, ...x }); } return out; }

// 📊 매수벽 등장: 매수호가 위 5칸 중 한 칸이 위 10칸 가운데값 × 3↑ · 500만 원↑ · 위 5칸 매수 ≥ 매도 · 지난번엔 없던 벽
//  units: [{ bid_price, bid_size, ask_price, ask_size }] → { wall, px, krw, why }
export function wallOf(units) {
  const u = (units || []).slice(0, 10); if (u.length < 5) return { wall: false };
  const bk = u.map(x => (+x.bid_price || 0) * (+x.bid_size || 0)), ak = u.map(x => (+x.ask_price || 0) * (+x.ask_size || 0));
  const med = [...bk].sort((a, b) => a - b)[bk.length >> 1];
  let j = -1; for (let k = 0; k < 5; k++) if (bk[k] >= 3 * med && bk[k] >= 5e6 && (j < 0 || bk[k] > bk[j])) j = k;
  const b5 = bk.slice(0, 5).reduce((s, x) => s + x, 0), a5 = ak.slice(0, 5).reduce((s, x) => s + x, 0);
  return j >= 0 && b5 >= a5 ? { wall: true, px: +u[j].bid_price, krw: Math.round(bk[j]), why: `매수벽 ${Math.round(bk[j] / 1e6)}백만 원 (${j + 1}번째 호가 · 평소 ×${r2(bk[j] / med)})` } : { wall: false };
}
// 📊 체결 매수 우위 급증: 최근 60초 매수 체결 70%↑ · 금액이 앞 5분 1분 평균 × 3↑ · 값이 안 빠짐
//  ticks: [{ t, p, v(원), buy }] (시각 오름 아님 무관)
export function flowOf(ticks, now) {
  const xs = (ticks || []).filter(k => k && fin(+k.t) && +k.t <= now && +k.v > 0);
  const w1 = xs.filter(k => now - k.t <= 60e3), w5 = xs.filter(k => now - k.t > 60e3 && now - k.t <= 360e3);
  if (w1.length < 5 || w5.length < 5) return null;
  const s1 = w1.reduce((s, k) => s + k.v, 0), b1 = w1.filter(k => k.buy).reduce((s, k) => s + k.v, 0), span = (360e3 - 60e3) / 60e3;
  const old = Math.min(...w5.map(k => k.t)), base = w5.reduce((s, k) => s + k.v, 0) / Math.max(1, Math.min(span, (now - 60e3 - old) / 60e3));
  const w1s = [...w1].sort((a, b) => a.t - b.t), up = w1s.at(-1).p >= w1s[0].p;
  const bp = b1 / s1;
  return bp >= 0.7 && s1 >= 3 * base && up && s1 >= 3e6 ? { why: `1분 매수 체결 ${Math.round(bp * 100)}% · 금액 ×${r2(s1 / base)}`, x: r2(s1 / base), bp: r3(bp) } : null; // 📐 v228.121 x: 금액 배수 (급등 밀림) · 🌋 bp: 매수 체결 비율 (극단 몰림)
}

// ── 그림자 채점 (같은 체결 규칙 · 비용 뺌) ─────────────────────────────────
//  S: 1분봉 열 · j0: 신호 뒤 첫 봉 · e: 산다고 건 값 (매수호가) · plan { tg, sl, mm } · v 'A' | 'B'
//  지정가: j0 봉 저가가 e 아래로 찍혀야 사짐 (아니면 미체결 { fill: 0 }) · 같은 봉에선 손절 먼저 (보수적)
//  돌려줌: null (봉이 아직 모자람) | { fill: 0 } | { fill: 1, d(비용 뺀 % · 기술 몫 크기 기준), x(MFE %), n(MAE %), e(끝 값 %), why, add }
export function tkSim(S, j0, e, plan, v = 'A', cost = { fee: 0.04, slip: 0.05 }) {
  if (!(e > 0) || !(j0 >= 0)) return { fill: 0 };
  if (j0 >= S.n) return null;
  if (!(S.l[j0] < e)) return { fill: 0 };
  const mm = Math.max(1, Math.round(plan.mm)), end = j0 + mm - 1;
  if (end >= S.n) return null;
  const fee = cost.fee / 100, slip = cost.slip / 100, rtPct = 2 * (cost.fee + cost.slip);
  const tgPx = e * (1 + plan.tg / 100), sl0 = e * (1 - plan.sl / 100);
  let mfe = -Infinity, mae = Infinity; for (let k = j0; k <= end; k++) { if (S.h[k] / e - 1 > mfe) mfe = S.h[k] / e - 1; if (S.l[k] / e - 1 < mae) mae = S.l[k] / e - 1; }
  const fx = { x: r3(mfe * 100), n: r3(mae * 100), e: r3((S.c[end] / e - 1) * 100) };
  if (v !== 'B') { // (A) 한 번에: 손절(시장가) → 목표(지정가 · 목표 위로 거래돼야) → 시간(시장가)
    for (let k = j0; k <= end; k++) {
      if (S.l[k] <= sl0) return { fill: 1, d: r3(((sl0 * (1 - slip)) * (1 - fee) / (e * (1 + fee)) - 1) * 100), why: 'stop', add: 0, ...fx };
      if (k > j0 && S.h[k] > tgPx) return { fill: 1, d: r3((tgPx * (1 - fee) / (e * (1 + fee)) - 1) * 100), why: 'target', add: 0, ...fx };
      if (k === end) return { fill: 1, d: r3((S.c[k] * (1 - slip) * (1 - fee) / (e * (1 + fee)) - 1) * 100), why: 'time', add: 0, ...fx };
    }
    return null;
  }
  // (B) 나눠 사기 + 나눠 팔기 · 몫 = 1 (반 = 0.5)
  let q = 0.5 / (e * (1 + fee)), spent = 0.5, got = 0, stop = sl0, added = 0, half = false, peak = 0, avg = e;
  const tr = Math.max(0.25, plan.sl * 0.7) / 100, halfPx = e + TK.splitAt * (tgPx - e);
  const sell = (px, frac, mk) => { const qq = q * frac; got += qq * px * (mk ? 1 : 1 - slip) * (1 - fee); q -= qq; };
  for (let k = j0; k <= end; k++) {
    if (S.l[k] <= stop) { sell(stop, 1, false); break; }
    if (k > j0 && !half && S.h[k] > halfPx) { sell(halfPx, 0.5, true); half = true; peak = S.h[k]; stop = Math.max(stop, avg * (1 + rtPct / 100)); }
    if (half) { peak = Math.max(peak, S.h[k]); stop = Math.max(stop, peak * (1 - tr)); }
    // 더 사기: 1~3분 (j0+1 · j0+2 봉) · 마감이 산 값 +0.15%↑ · 양봉 · 손절 안 닿음 · 반 팔기 전
    if (!added && !half && (k === j0 + 1 || k === j0 + 2) && S.c[k] >= e * (1 + TK.addUp / 100) && S.c[k] > S.o[k]) {
      const px = S.c[k] * (1 + slip), qq = 0.5 / (px * (1 + fee)); avg = (avg * q + px * qq) / (q + qq); q += qq; spent += 0.5; added = 1;
    }
    if (k === end) { sell(S.c[k], 1, false); break; }
  }
  if (q > 1e-12) sell(S.c[end], 1, false);
  return { fill: 1, d: r3((got - spent) * 100), why: half ? 'split' : 'B', add: added, ...fx };
}

// ── 통계 ────────────────────────────────────────────────────────────────
// 무게 있는 평균·t (과거 줄 ×0.5)
export function wStat(xs, ws = null) {
  const n = xs.length; if (!n) return { n: 0, ne: 0, mean: null, t: null };
  const w = ws || xs.map(() => 1), W = w.reduce((s, x) => s + x, 0); if (!(W > 0)) return { n, ne: 0, mean: null, t: null };
  const m = xs.reduce((s, x, i) => s + x * w[i], 0) / W;
  if (n < 2) return { n, ne: W, mean: r3(m), t: null };
  const vr = xs.reduce((s, x, i) => s + w[i] * (x - m) ** 2, 0) / W * (n / (n - 1)), sd = Math.sqrt(vr);
  return { n, ne: r2(W), mean: r3(m), t: sd > 1e-9 ? r2(m / (sd / Math.sqrt(W))) : (m > 0 ? 99 : m < 0 ? -99 : 0) };
}
// 줄: { i(기술), v('A'|'B'), s(1 그림자 · 0 실전), p(1 과거 되짚기), a(산 때 ms), m(코인), f(1 체결 · 0 미체결), d, x, n, e, h(KST 시), k(1 호가 단위 손해 · 성적 제외) }
//  줄 묶음 → 저장용 배열 (작게) · 되돌림
export const rowPack = r => [r.i, r.v, (r.s ? 1 : 0) | (r.p ? 2 : 0) | (r.f ? 4 : 0) | (r.ad ? 8 : 0) | (r.k ? 16 : 0) | (r.q ? 32 : 0), Math.round(r.a / 60e3), r.m, fin(r.d) ? Math.round(r.d * 1e3) : null, fin(r.x) ? Math.round(r.x * 100) : null, fin(r.n) ? Math.round(r.n * 100) : null, fin(r.e) ? Math.round(r.e * 100) : null];
export const rowUnpack = a => (Array.isArray(a) ? { i: a[0], v: a[1], s: a[2] & 1 ? 1 : 0, p: a[2] & 2 ? 1 : 0, f: a[2] & 4 ? 1 : 0, ad: a[2] & 8 ? 1 : 0, ...(a[2] & 16 ? { k: 1 } : {}), ...(a[2] & 32 ? { q: 1 } : {}), a: a[3] * 60e3, m: a[4], ...(a[5] != null ? { d: a[5] / 1e3 } : {}), ...(a[6] != null ? { x: a[6] / 100 } : {}), ...(a[7] != null ? { n: a[7] / 100 } : {}), ...(a[8] != null ? { e: a[8] / 100 } : {}), h: kstHour(a[3] * 60e3) } : a);
// 기술 하나 · 방식 하나의 채점된 줄 (실전 + 그림자 · 미체결 뺌)
export const laneRows = (rows, id, v) => rows.filter(r => r.i === id && r.v === v && r.f && fin(r.d) && !r.k); // 📐 v228.111 호가 단위 손해 줄(k)은 성적에서 뺌
// 증명 근거 (실전 방식 줄 · 과거 ×0.5)
export function tkProof(rows, id, v, since = 0) {
  const xs = laneRows(rows, id, v).filter(r => r.a >= since), st = wStat(xs.map(r => r.d), xs.map(r => (r.p ? TK.pastW : 1)));
  const days = new Set(xs.filter(r => !r.p).map(r => kstDay(r.a))).size, coins = new Set(xs.map(r => r.m)).size;
  const ok = st.ne >= TK.proofN && days >= TK.proofDays && coins >= TK.proofCoins && st.mean > 0 && st.t > TK.proofT;
  return { ...st, days, coins, ok, rows: xs };
}
// 방식 짝 비교: 같은 신호(코인·시각)의 그림자 A·B → 다른 방식 − 실전 방식
export function tkPair(rows, id, live) {
  const alt = live === 'A' ? 'B' : 'A', by = new Map();
  for (const r of rows) if (r.i === id && r.s && r.f && fin(r.d) && !r.k) { const k = `${r.m}|${r.a}`; const o = by.get(k) || {}; o[r.v] = r.d; by.set(k, o); }
  const ds = []; for (const o of by.values()) if (fin(o.A) && fin(o.B)) ds.push(o[alt] - o[live]);
  const st = wStat(ds); return { alt, ...st, sw: st.n >= TK.swN && st.mean > 0 && st.t > TK.swT };
}
// 목표·손절 자동 맞춤 (그림자 MFE·MAE · 끝 값 · 비용 뺀 평균이 기본보다 나을 때만)
//  📐 v228.111 늘 목표 ≥ 손절 × 2 (반올림한 값으로) · 손절 0.3%↑ (호가 3칸은 코인마다 tkTickNo 가 따로 봄)
//   🔧 예전엔 '더 나은 값 고르기' 줄이 주석 안에 들어가 맞춤이 한 번도 안 됐음 → 고침
export function tkTune(rows, id, cost = { fee: 0.04, slip: 0.05 }) {
  const F = FAM[TECH_BY[id]?.fam] || FAM.dip, xs = rows.filter(r => r.i === id && r.s && r.f && !r.k && fin(r.x) && fin(r.n) && fin(r.e));
  const base = { tg: tkTgCap(F.tg, F.sl), sl: F.sl, mm: F.mm, n: xs.length, tuned: false }; // 📐 v228.117 목표 상한 [손절×2, min(손절×2.5, 1.5%)]
  if (xs.length < TK.tuneN) return base;
  const mk = 2 * cost.fee, mt = 2 * cost.fee + cost.slip;
  const ev = (tg, sl) => xs.reduce((s, r) => s + (r.n <= -sl ? -sl - mt : r.x > tg ? tg - mk : r.e - mt), 0) / xs.length;
  let best = { tg: base.tg, sl: F.sl, m: ev(base.tg, F.sl) }; const m0 = best.m;
  for (let a = Math.round(Math.max(0.4, F.tg * 0.5) * 20); a <= Math.round(F.tg * 2 * 20); a++) for (let b = Math.round(Math.max(TK.slMin, F.sl * 0.5) * 20); b <= Math.round(Math.min(1.2, F.sl * 2) * 20); b++) {
    const tg = r2(a / 20), sl = r2(b / 20);
    if (tg < TK.rrMin * sl - 1e-9) continue; // 목표 ≥ 손절 × 2
    if (tg > tkTgHi(sl) + 1e-9) continue; // 📐 v228.117 목표 ≤ min(손절 × 2.5, 1.5%) (맞춤이 돌파를 +2.6% 까지 올렸던 것 막음)
    if (tg < 2 * mk || TK.splitAt * tg <= 2 * (cost.fee + cost.slip)) continue; // 🔧 검사: 나눠 팔기 반(목표 60%)이 본전+비용 선보다 위여야 (아니면 반 팔자마자 남은 반이 손절)
    const m = ev(tg, sl); if (m > best.m + 1e-9) best = { tg, sl, m };
  }
  return best.m > m0 ? { tg: r2(best.tg), sl: r2(best.sl), mm: F.mm, n: xs.length, tuned: true, m: r3(best.m), m0: r3(m0) } : { ...base, m0: r3(m0) };
}
// 📐 v228.111 호가 단위: 이 코인 이 값에서 손절·목표가 각각 호가 3칸↑ · 한 칸 ≤ 0.1% 인지 ('' 이면 삼 · 아니면 'tick: …')
//  seen: 호가 목록에서 본 칸 사이 (표보다 넓으면 그 값)
export const tkTickNo = (px, plan, seen = 0) => tickNo(px, plan?.sl, plan?.tg, seen);
// 판 실전 거래가 호가 단위 손해 자리였나 (산 값 · 처음 손절 % · 목표 %) → 1 | 0
export const tkTickBad = (entry, stopPct, targetPct, seen = 0) => (+entry > 0 && (+stopPct > 0 || +targetPct > 0) && /^tick/.test(tickNo(+entry, +stopPct > 0 ? +stopPct : NaN, +targetPct > 0 ? +targetPct : NaN, seen)) ? 1 : 0);
// 저장된 실전 줄 ↔ 거래 일지 (같은 기술 · 코인 · 산 시각 90초 안) → 호가 단위 손해면 k = 1 (바뀐 줄 수)
export function tkMarkTick(rows, trades = []) {
  let n = 0; const ts = (trades || []).filter(t => isTkVia(t?.via) && +t.entry > 0);
  if (!ts.length) return 0;
  for (const r of rows || []) {
    if (r.s || r.k || !r.f) continue;
    const t = ts.find(t => t.via === tkVia(r.i) && String(t.market).replace(/^KRW-/, '') === r.m && Math.abs((Date.parse(t.opened) || (Date.parse(t.at) - (+t.holdMin || 0) * 60e3)) - r.a) <= 90e3);
    if (t && tkTickBad(+t.entry, +t.stopPct0, +t.targetPct0, +t.tkT || 0)) { r.k = 1; n++; }
  }
  return n;
}
// 나쁜 시간 (KST 시 → t < −1) · 30줄↑ 부터
export function tkBadHours(rows, id, v) {
  const xs = laneRows(rows, id, v); if (xs.length < TK.hourN) return [];
  const by = {}; for (const r of xs) (by[r.h] ||= []).push(r.d);
  return Object.entries(by).filter(([, ds]) => ds.length >= TK.hourMin && wStat(ds).t < TK.hourT).map(([h]) => +h).sort((a, b) => a - b);
}

// ── 기술 상태 (저장 'techLaneSt') ─────────────────────────────────────────
//  st[id] = { lv: 0|1|2 (×0.25·×0.5·×1), off: 꺼진 끝 ms(0 = 켜짐), offAt, offN, v: 실전 방식 'A'|'B', lv1At, sw: [[ms, 'A→B']] }
export const tkSt0 = () => ({ lv: 0, off: 0, offAt: 0, offN: 0, v: 'B', lv1At: 0, sw: [] });
export const tkK = s => TK.baseK * TK.steps[clamp(+s?.lv || 0, 0, 2)]; // codeBuy sizeK
export const tkStepKo = s => `×${TK.steps[clamp(+s?.lv || 0, 0, 2)]}`;
// 한 번 판단 (5분마다) → { st(바뀐 상태), ev: [{ id, kind: 'off'|'on'|'up'|'sw', why }] } · ref(id, proof) → 심판 통과?
export function tkJudge(st0, rows, id, now = Date.now(), ref = () => true) {
  const s = { ...tkSt0(), ...(st0 || {}) }, ev = [];
  const live = rows.filter(r => r.i === id && !r.s && r.f && fin(r.d) && !r.k).sort((a, b) => a.a - b.a); // 📐 v228.111 호가 단위 손해(k) 뺌
  if (s.off && s.kc !== s.offAt) { // 📐 v228.111 호가 단위 손해 줄 때문에만 꺼졌으면 다시 켬 (꺼질 때마다 한 번만 봄)
    s.kc = s.offAt;
    const pre = rows.filter(r => r.i === id && !r.s && r.f && fin(r.d) && r.a < s.offAt).sort((a, b) => a.a - b.a), win = pre.slice(-TK.offN), kn = win.filter(r => r.k).length;
    if (kn) { const cl = pre.filter(r => !r.k).slice(-TK.offN), L = wStat(cl.map(r => r.d)); if (!(cl.length >= TK.offN && L.mean < 0 && L.t < TK.offT)) { s.off = 0; s.lv = 0; s.onAt = now; s.offN = Math.max(0, (+s.offN || 0) - 1); ev.push({ id, kind: 'on', why: `호가 단위 손해 ${kn}건을 성적에서 빼니 끌 이유가 없어 되돌림` }); return { st: s, ev }; } }
  }
  if (s.off) { // 꺼짐: 3일 지나고 꺼진 뒤 그림자가 증명되면 다시 ×0.25
    if (now >= s.off) { const P = wStat(laneRows(rows, id, s.v).filter(r => r.a >= s.offAt && !r.p).map(r => r.d)); if (P.n >= TK.backN && P.mean > 0 && P.t > TK.backT) { s.off = 0; s.lv = 0; s.onAt = now; ev.push({ id, kind: 'on', why: `꺼진 뒤 그림자 ${P.n}번 평균 +${P.mean}% · t ${P.t}` }); } }
    return { st: s, ev };
  }
  const last = live.filter(r => r.a >= (s.onAt || 0)).slice(-TK.offN);
  if (last.length >= TK.offN) { const L = wStat(last.map(r => r.d)); if (L.mean < 0 && L.t < TK.offT) { s.off = now + TK.offMs; s.offAt = now; s.offN = (s.offN || 0) + 1; s.lv = 0; s.onAt = now; ev.push({ id, kind: 'off', why: `실전 최근 ${last.length}번 평균 ${L.mean}% · t ${L.t}` }); return { st: s, ev }; } }
  // 방식 바꾸기 (짝 비교)
  const pr = tkPair(rows, id, s.v); if (pr.sw) { const from = s.v; s.v = pr.alt; s.sw = [...(s.sw || []), [now, `${from}→${pr.alt}`]].slice(-5); ev.push({ id, kind: 'sw', why: `${pr.alt === 'A' ? '한 번에' : '나눠 사기'}가 ${pr.n}번 짝에서 평균 +${pr.mean}%p · t ${pr.t}` }); }
  if (s.lv === 0) { const P = tkProof(rows, id, s.v); if (P.ok && ref(id, P)) { s.lv = 1; s.lv1At = now; ev.push({ id, kind: 'up', why: `증명 ${P.n}번 · ${P.days}일 · 코인 ${P.coins}개 · 평균 +${P.mean}% · t ${P.t} → ×0.5` }); } }
  else if (s.lv === 1) { const xs = live.filter(r => r.a >= s.lv1At); const L = wStat(xs.map(r => r.d)); if (xs.length >= TK.upN && L.mean > 0) { s.lv = 2; ev.push({ id, kind: 'up', why: `×0.5 실전 ${xs.length}번 평균 +${L.mean}% → ×1` }); } }
  return { st: s, ev };
}

// ── 지키기 (순수 · '' 이면 삼) ───────────────────────────────────────────
//  o: { id, m, now, open: [tk 보유], day: { n, by }, famAt: { 'fam|m': ms }, coinAt: { m: ms(손절 뒤 쉼 끝) }, held: Set(보유 코인) }
export function tkGuardNo(o) {
  const t = TECH_BY[o.id]; if (!t) return '모르는 기술';
  const open = o.open || [];
  if (o.held?.has?.(o.m)) return '이 코인 이미 보유 (유진 데스크·기술 같이 안 삼)';
  if (open.length >= TK.maxOpen) return `기술 길 보유 ${TK.maxOpen}개까지`;
  if (open.filter(p => tkIdOf(p.via) === o.id).length >= TK.laneOpen) return `${tkKo(o.id)} 보유 ${TK.laneOpen}개까지`;
  if ((o.day?.n || 0) >= TK.maxDay) return `오늘 기술 매수 ${TK.maxDay}번을 다 씀`;
  if ((o.day?.by?.[o.id] || 0) >= TK.laneDay) return `오늘 ${tkKo(o.id)} ${TK.laneDay}번을 다 씀`;
  const fa = o.famAt?.[`${t.fam}|${o.m}`]; if (fa && o.now - fa < TK.famCoolMs) return `같은 묶음(${FAM[t.fam].ko}) 기술이 10분 안에 이 코인을 삼`;
  const ca = o.coinAt?.[o.m]; if (ca && o.now < ca) return '기술 길 손절 뒤 30분 쉼';
  return '';
}

// ── 화면 (작게 · 서버 → 폰 3KB 안) ─────────────────────────────────────────
//  view: { md, today: { n, pnl, buy }, open, t: [[id, 상태, 오늘 매수, n7, 승률, 평균, t, 체결률, 목표, 손절, 방식, A 평균, B 평균]], skip }
//  📐 v228.111 k: { n(오늘 호가 단위로 안 산 신호), by: { id: n }, ex: [[id, 코인, d, 산 ms]](호가 단위 손해 · 성적 제외 · 최근 8), exN }
//  📐 v228.117 b: { rt: { id: [대기, 성공, 놓침, 실패] }, cm: { id: [예전 n, 평균, 합, 새 n, 평균, 합] }, th: { n, by }(오늘 얇은 호가로 안 삼), sl: [[코인, 밀림 %, 건]] }
//  📐 v228.121 b.rt·cm 에 호가 묶음(wall · flow)도 · b.vo: { n, by }(오늘 흔들림 검사로 안 삼) · b.vw: { n }(오늘 손절 넓혀 삼)
export function tkSum(cfg, stAll, rows, trades = [], now = Date.now(), dayBuy = null, tune = null, tick = null, bx = null) {
  const md = tkModeOf(cfg), d0 = kstDay(now), wk = now - 7 * 864e5, live = (trades || []).filter(t => isTkVia(t?.via) && t.mode === (cfg?.mode || 'dry'));
  const today = live.filter(t => kstDay(Date.parse(t.at)) === d0);
  const t = TECH.map(T => {
    const s = { ...tkSt0(), ...(stAll?.[T.id] || {}) }, rs = rows.filter(r => r.i === T.id && r.a >= wk && !r.k), lv = rs.filter(r => r.v === s.v), fl = lv.filter(r => r.f && fin(r.d));
    const W = wStat(fl.map(r => r.d)), all = lv.length, tu = (tune ? tune(T.id) : null) || tkTune(rows, T.id, tkCost(cfg));
    const vA = wStat(rs.filter(r => r.v === 'A' && r.s && r.f && fin(r.d)).map(r => r.d)), vB = wStat(rs.filter(r => r.v === 'B' && r.s && r.f && fin(r.d)).map(r => r.d));
    const state = md === 'off' ? 'off' : s.off ? 'rest' : md === 'shadow' ? 'shadow' : `live${s.lv}`;
    return [T.id, state, dayBuy?.[T.id] || 0, W.n, W.n ? Math.round(fl.filter(r => r.d > 0).length / W.n * 100) : null, W.mean, W.t, all ? Math.round(fl.length / all * 100) : null, tu.tg, tu.sl, s.v, vA.mean, vB.mean];
  });
  const exs = rows.filter(r => r.k && !r.s && r.f && fin(r.d)).sort((a, b) => a.a - b.a);
  const k = { n: +tick?.n || 0, by: tick?.by && typeof tick.by === 'object' ? { ...tick.by } : {}, ex: exs.slice(-8).map(r => [r.i, r.m, r.d, r.a]), exN: exs.length };
  return { md, today: { n: today.length, pnl: Math.round(today.reduce((a, x) => a + (+x.pnl || 0), 0)), buy: dayBuy ? Object.values(dayBuy).reduce((a, x) => a + x, 0) : today.length }, t, skip: TK_SKIP.map(s => s.ko), k, b: tkBIn(bx) };
}
// 서버 → 폰 작게: 기본값 줄(실전×0.25 · 오늘 0 · 7일 0)은 빼고 · 끝의 빈 칸 뺌 (폰 tkIn 이 기본값으로 다시 채움)
export function tkSlim(v) {
  if (!v) return null;
  const t = v.t.filter(r => r[2] || r[3] || r[1] !== (v.md === 'live' ? 'live0' : v.md)).map(r => { const a = [...r]; while (a.length > 2 && a.at(-1) == null) a.pop(); return a; });
  const b = v.b, bOn = b && (Object.keys(b.rt || {}).length || Object.keys(b.cm || {}).length || b.th?.n || b.sl?.length || b.vo?.n || b.vw?.n || b.mw?.n);
  return { md: v.md, today: v.today, t, ...(v.k && (v.k.n || v.k.exN) ? { k: v.k } : {}), ...(bOn ? { b } : {}), ...(v.tt ? { tt: v.tt } : {}), ...(v.x ? { x: v.x } : {}), ...(v.mk ? { mk: v.mk } : {}), ...(v.rr ? { rr: v.rr } : {}), ...(v.tg && (v.tg.md === 'off' || v.tg.t || v.tg.s || v.tg.n) ? { tg: v.tg } : {}), ...(v.ex ? { ex: v.ex } : {}), ...(v.lb ? { lb: v.lb } : {}), ...(v.fz ? { fz: v.fz } : {}) };
}
const defRow = (T, md) => [T.id, md === 'live' ? 'live0' : md, 0, 0, null, null, null, null, FAM[T.fam].tg, FAM[T.fam].sl, 'B', null, null];
// 폰에서 받은 것 다듬기 (모양 틀리면 null · 빠진 기술은 기본값 줄)
export function tkIn(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.t)) return null;
  const num = v => (v == null || v === '' || !fin(+v) ? null : +v);
  return { md: TK_MODES.includes(x.md) ? x.md : 'live', today: { n: num(x.today?.n) || 0, pnl: num(x.today?.pnl) || 0, buy: num(x.today?.buy) || 0 },
    t: (() => { const md = TK_MODES.includes(x.md) ? x.md : 'live', by = Object.fromEntries(x.t.filter(r => Array.isArray(r) && TECH_BY[r[0]]).slice(0, 30).map(r => [r[0], r])); return TECH.map(T => { const r = by[T.id]; if (!r) return defRow(T, md); return [r[0], String(r[1] || '').slice(0, 8), num(r[2]) || 0, num(r[3]) || 0, num(r[4]), num(r[5]), num(r[6]), num(r[7]), num(r[8]) ?? FAM[T.fam].tg, num(r[9]) ?? FAM[T.fam].sl, r[10] === 'A' ? 'A' : 'B', num(r[11]), num(r[12])]; }); })(),
    skip: TK_SKIP.map(s => s.ko), k: tkKIn(x.k), b: tkBIn(x.b), x: twIn(x.x), ...(ttIn(x.tt) ? { tt: ttIn(x.tt) } : {}), ...(mkIn(x.mk) ? { mk: mkIn(x.mk) } : {}), ...(rrIn(x.rr) ? { rr: rrIn(x.rr) } : {}), ...(tgIn(x.tg) ? { tg: tgIn(x.tg) } : {}), ...(exIn(x.ex) ? { ex: exIn(x.ex) } : {}), ...(cboIn(x.lb) ? { lb: cboIn(x.lb) } : {}), ...(hfIn(x.fz) ? { fz: hfIn(x.fz) } : {}) };
}
// 📐 v228.117 돌파 되돌림 · 얇은 호가 · 밀림 칸 (모양 틀리면 빈 칸)
export function tkBIn(b) {
  const nz = v => (v == null || v === '' || !fin(+v) ? 0 : +v), nn = v => (v == null || v === '' || !fin(+v) ? null : +v);
  const o = { rt: {}, cm: {}, th: { n: 0, by: {} }, sl: [], vo: { n: 0, by: {} }, vw: { n: 0 }, mw: { n: 0 } };
  if (!b || typeof b !== 'object') return o;
  for (const id of RT_IDS) { // 📐 v228.121 호가 묶음도
    const r = b.rt?.[id]; if (Array.isArray(r) && r.some(x => nz(x) > 0)) o.rt[id] = [0, 1, 2, 3].map(k => Math.max(0, Math.round(nz(r[k]))));
    const c = b.cm?.[id]; if (Array.isArray(c) && (nz(c[0]) > 0 || nz(c[3]) > 0)) o.cm[id] = [Math.round(nz(c[0])), nn(c[1]), nn(c[2]), Math.round(nz(c[3])), nn(c[4]), nn(c[5])];
  }
  for (const kk of ['th', 'vo']) if (b[kk] && typeof b[kk] === 'object') { o[kk].n = Math.max(0, Math.round(nz(b[kk].n))); if (b[kk].by && typeof b[kk].by === 'object') for (const [id, n] of Object.entries(b[kk].by)) if (TECH_BY[id] && nz(n) > 0) o[kk].by[id] = Math.round(nz(n)); } // 📐 v228.121 vo: 흔들림
  if (b.vw && typeof b.vw === 'object') o.vw.n = Math.max(0, Math.round(nz(b.vw.n)));
  if (b.mw && typeof b.mw === 'object') o.mw.n = Math.max(0, Math.round(nz(b.mw.n))); // 🛑 손절 최소 폭
  o.sl = (Array.isArray(b.sl) ? b.sl : []).filter(r => Array.isArray(r) && r[0]).slice(0, 6).map(r => [String(r[0]).slice(0, 12), nz(r[1]), Math.round(nz(r[2]))]);
  return o;
}
// 📐 v228.111 호가 단위 칸 (모양 틀리면 0)
function tkKIn(k) {
  const num = v => (v == null || v === '' || !fin(+v) ? 0 : +v);
  if (!k || typeof k !== 'object') return { n: 0, by: {}, ex: [], exN: 0 };
  const by = {}; if (k.by && typeof k.by === 'object') for (const [id, n] of Object.entries(k.by)) if (TECH_BY[id] && num(n) > 0) by[id] = Math.round(num(n));
  const ex = (Array.isArray(k.ex) ? k.ex : []).filter(r => Array.isArray(r) && TECH_BY[r[0]]).slice(-8).map(r => [r[0], String(r[1] || '').slice(0, 12), num(r[2]), num(r[3])]);
  return { n: Math.round(num(k.n)), by, ex, exN: Math.max(ex.length, Math.round(num(k.exN))) };
}
const ST_KO = { live0: '실전×0.25', live1: '실전×0.5', live2: '실전×1', rest: '꺼짐(연습)', shadow: '연습', off: '끔' };
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(r2(v))}`);
export function tkTop(v) { if (!v) return ''; return `📐 오늘 기술 매수 ${v.today.buy}건 · 판 ${v.today.n}건 · 손익 ${sg(v.today.pnl)}원${v.md === 'off' ? ' (꺼짐)' : v.md === 'shadow' ? ' (연습만)' : ''}`; }
export function tkHtml(v, esc = s => String(s)) {
  if (!v) return '<p class="empty">아직 기술 길 기록이 없어요.</p>';
  const by = Object.fromEntries(v.t.map(r => [r[0], r]));
  const K = v.k || { n: 0, by: {}, ex: [], exN: 0 };
  let h = `<p class="note"><b>${esc(tkTop(v))}</b> · 🎯 유진 몫 · 지정가(매수호가) 30초 · 목표가엔 지정가 매도를 미리 걸어 둠 · 같은 코인은 유진 데스크와 같이 안 삼</p>`;
  { const L = [hfLine(v.fz, esc), esc(mkLine(v.mk)), esc(rrLine(v.rr)), esc(tgLine(v.tg)), esc(exLine(v.ex)), esc(cboLine(v.lb))].filter(Boolean); if (L.length) h += `<p class="note">${L.join('<br>')}</p>`; } // 🔥💱 v228.133
  h += `<p class="note">📏 목표: 아래 🎯 ①② (손절 × 1↑ · 🎯 끄면 예전 손절 × 2) · 호가 한 칸이 ${TK.tickMax}% 넘는 코인과 손절·목표가 호가 ${TK.tickN}칸 안 되는 자리는 안 삼 · 오늘 호가 단위로 거른 신호 <b>${K.n}건</b></p>`;
  const Bx = { rt: {}, cm: {}, th: { n: 0, by: {} }, sl: [], vo: { n: 0, by: {} }, vw: { n: 0 }, mw: { n: 0 }, ...(v.b || {}) };
  h += `<p class="note">🎯 목표 상한: 손절 × 2 ~ min(손절 × 2.5, ${TB.tgMax}%) · 💧 얇은 호가(매수 1~3호가 &lt; max(주문 × ${TB.thinX}, ${(TB.thinKRW / 1e4).toLocaleString()}만 원) · 예상 밀림 &gt; ${TB.slipMax}%)로 오늘 안 산 신호 <b>${Bx.th.n}건</b>${Bx.sl.length ? ` · 실제 밀림(손절 체결이 손절선보다 아래): ${esc(Bx.sl.map(r => `${r[0]} ${r[1]}%(${r[2]})`).join(' · '))}` : ''}</p>`;
  h += `<p class="note">〰 흔들림 검사: 손절 &lt; 1분 ATR × ${TB.atrK} 이면 손절을 넓히고 크기를 줄임 (잃는 돈 그대로 · 한도 min(묶음 손절 × ${TB.famK}, ${TB.volCap}%)) · 오늘 넓혀 삼 <b>${Bx.vw.n}건</b> · 한도 넘어 안 삼 <b>${Bx.vo.n}건</b> · 🚀 급등(거래 ×${TB.surgeX}↑) 신호는 예상 밀림 ${TB.surgeSlip}%↑ 로 크기 줄임 · 🛑 손절 최소 폭(왕복 비용 × 2 · 크기 줄여 잃는 돈 그대로) 손절 넓힘 <b>${+Bx.mw?.n || 0}</b></p>`; // 📐 v228.121
  for (const f of FAM_IDS) {
    const ts = TECH.filter(T => T.fam === f); if (!ts.length) continue;
    const fk = ts.reduce((a, T) => a + (+K.by?.[T.id] || 0), 0);
    const fth = ts.reduce((a, T) => a + (+Bx.th.by?.[T.id] || 0), 0), fvo = ts.reduce((a, T) => a + (+Bx.vo.by?.[T.id] || 0), 0);
    h += `<h4>${esc(FAM[f].ko)} <small>기본 손절 −${FAM[f].sl}% · 목표 +${FAM[f].tg}% · ${FAM[f].mm}분 · 오늘 호가 단위 거름 ${fk} · 얇은 호가 ${fth} · 흔들림 ${fvo}</small></h4><div class="tk-wrap"><table class="tk"><tr><th>기술</th><th>상태</th><th>오늘</th><th>7일 n</th><th>승률</th><th>비용 뺀 평균</th><th class="tk-lo">t</th><th class="tk-lo">체결률</th><th>목표/손절</th><th class="tk-lo">방식</th></tr>`; // 🔧 점검: 좁은 폰(420px↓)은 t·체결률·방식 숨김 · 옆으로 밀어 봄
    for (const T of ts) {
      const r = by[T.id]; if (!r) continue;
      h += `<tr><td>${esc(T.ko)}</td><td>${esc(ST_KO[r[1]] || r[1])}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4] == null ? '—' : `${r[4]}%`}</td><td>${sg(r[5])}%</td><td class="tk-lo">${r[6] == null ? '—' : r[6]}</td><td class="tk-lo">${r[7] == null ? '—' : `${r[7]}%`}</td><td>+${r[8] ?? '—'}% / −${r[9] ?? '—'}%</td><td class="tk-lo">${r[10] === 'A' ? '한 번에' : '나눠 사기'} <small>(A ${sg(r[11])} · B ${sg(r[12])})</small></td></tr>`;
    }
    h += '</table></div>';
    if (f === 'brk' || f === 'book') { // 📐 v228.117 돌파는 되돌림 확인 뒤 삼 (신호 때 사던 예전 방식은 그림자 비교만) · 📐 v228.121 호가 묶음도
      const ln = ts.map(T => { const r = Bx.rt[T.id] || [0, 0, 0, 0], c = Bx.cm[T.id], th = +Bx.th.by?.[T.id] || 0, vo = +Bx.vo.by?.[T.id] || 0; return `${esc(T.ko)}: 되돌림 대기 ${r[0]} · 성공 ${r[1]} · 놓침 ${r[2]} · 실패 ${r[3]}${c ? ` · 예전(신호 때) ${c[0]}번 합 ${sg(c[2])}%p vs 새(되돌림) ${c[3]}번 합 ${sg(c[5])}%p` : ''}${th ? ` · 얇은 호가 ${th}` : ''}${vo ? ` · 흔들림 ${vo}` : ''}`; });
      h += `<p class="note">${f === 'brk' ? '↩ 돌파는 신호 봉에서 안 사고 1~3분 안에 돌파선까지 되돌아와 선 위 양봉으로 마감하면 삼 (7일)' : '↩ 호가·체결은 신호 때 안 사고 1~3분 안에 신호 봉 몸통 가운데(시가·종가 가운데)까지 되돌아와 그 위 양봉으로 마감하면 삼 · 신호 봉 마감 +0.6% 달아나면 놓침 (7일)'}<br>${ln.join('<br>')}</p>`;
    } else { const vl = ts.filter(T => +Bx.vo.by?.[T.id] > 0).map(T => `${esc(T.ko)} ${Bx.vo.by[T.id]}`); if (vl.length) h += `<p class="note">〰 흔들림으로 안 삼: ${vl.join(' · ')}</p>`; }
  }
  h += ttHtml(v.tt, esc); // 🎯 v228.121
  h += twHtml(v.x, esc, Object.fromEntries(FAM_IDS.map(f => [f, FAM[f].ko]))); // 🎯 겹침 보너스 · 이긴 매매 키우기
  if (K.exN) h += `<p class="note">호가 단위 손해 ${K.exN}건 (성적 제외): ${K.ex.map(r => esc(`${TECH_BY[r[0]]?.ko || r[0]} ${r[1]} ${sg(r[2])}%`)).join(' · ')}</p>`;
  if (v.skip?.length) h += `<p class="note">뺀 기술: ${esc(v.skip.join(' · '))} (앱에 그 시세가 없음)</p>`;
  return h;
}
// 📋 장치 현황판 한 줄
export function tkLever(v) {
  if (!v) return '';
  const n = v.t.filter(r => /^live/.test(r[1])).length, off = v.t.filter(r => r[1] === 'rest').length;
  return `📐 유진 기술별 매수 길 ${v.t.length}개: 실전 ${n} · 꺼짐 ${off}${v.md !== 'live' ? ` (⚙ ${v.md === 'off' ? '끔' : '연습만'})` : ''} · ${tkTop(v)}`;
}
