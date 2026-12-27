// 📐 v228.117 돌파는 되돌림 확인 후 · 실제 밀림 · 목표 상한 (🎯 유진 기술 길 · 순수 함수 + 밀림 기록)
//  사고: 🚀 거래량 급증 돌파가 신호 봉 꼭대기(83원)에서 사고 한 번도 못 오른 채 손절 · 손절선보다 0.24% 아래 체결 → −1.52R
//  ① 돌파 묶음(box · hh · sqz · vol · up3)은 신호 봉에서 안 삼 → '되돌림 대기'를 걸어 둠
//     신호 뒤 닫힌 1분봉 1~3개 안에: 저가가 돌파선 +0.15% (또는 선 + 1호가) 안까지 내려옴 · 마감이 선 × 0.997 아래로는 안 감 · 선 위 양봉 마감 → 삼
//     선 × 0.997 아래 마감 → '실패' · 안 내려오고 선 +0.6%↑ 로 달아남 → '놓침' · 3봉 지남 → '놓침'
//     예전 방식(신호 때 삼)은 같은 신호로 그림자 채점만 (📐 카드 비교)
//     되돌림으로 산 자리 손절: 되돌림 저가 − 1호가 · 돌파선 − 평소 손절% 중 좁은 쪽 (단 0.3%↑ · 호가 3칸↑)
//  ② 실제 밀림: 실전 손절류 매도(손절·추적 손절)가 손절선보다 얼마나 아래서 팔렸나(거래 overStop %) → 코인마다 · 전체 EWMA
//     기술 길 크기 = 계획 손실(원) ÷ (손절 + 예상 밀림 + 왕복 비용) (손절은 안 넓힘 · 크기만 줄임)
//     얇은 호가 코인은 기술 길에서 뺌: 매수 1~3호가 합 < max(주문 × 5, 30만 원) 또는 예상 밀림 > 0.25% → 'thin'
//  ③ 목표 상한: 기술 목표 = [손절 × 2, min(손절 × 2.5, 1.5%)] 안 (호가 3칸↑) · 자동 맞춤도 이 안에서만
// 📐 v228.121 급등 추격 막기 (19:55 빅타임: 📊 체결 매수 우위 급증이 급등 순간 사서 1분 만에 손절 · 손절선보다 0.34% 아래 체결 → −1.84R)
//  ④ 호가 묶음(wall · flow)도 신호 때 안 사고 되돌림 대기 (돌파와 같은 판정 tkRtScan)
//     기준선 = 신호가 난 1분봉 몸통 가운데 ((시가 + 종가) ÷ 2 · 음봉이면 종가) — 급등 봉 꼭대기가 아니라 산 사람들이 지키는 자리
//     신호 분에 거래가 없으면 그 앞 봉 · 1~3봉 안에 저가가 기준선 +0.15% (또는 + 1호가) 안 · 기준선 위 양봉 마감 → 삼 · 기준선 × 0.997 아래 마감 → 실패 · 신호 봉 마감 +0.6% 달아남·3봉 → 놓침
//  ⑤ 흔들림 검사 (모든 기술 길 실전): 1분 ATR(14) % (닫힌 봉 14개 참 범위 평균 ÷ 마지막 마감)
//     손절 < ATR × 2 → 손절을 ATR × 2 로 넓힘 (한도 = min(묶음 기본 손절 × 2, 1.2%)) · 목표는 상한 규칙 안 (≥ 손절 × 2) · 크기 × (원래 손절 + 왕복) ÷ (새 손절 + 왕복) → 손절까지 잃는 돈(원) 그대로
//     넓혀야 할 손절이 한도를 넘으면 안 삼 ('vol' · 기술마다 오늘 셈 · 📐 카드)
//  ⑥ 급등 밀림: 신호 봉 거래량 ≥ 평균 × 5 (체결 신호는 금액 × 5↑) → 예상 밀림 = max(기록 밀림, 0.25%) (크기만 줄임 · 손절은 이것 때문에 안 넓힘)
import { tickReal, tickPct } from './tickfix.js';
import { load, save } from './store.js';

const fin = Number.isFinite;
const up2 = x => Math.ceil(x * 100 - 1e-9) / 100, dn2 = x => Math.floor(x * 100 + 1e-9) / 100, r3 = x => Math.round(x * 1e3) / 1e3;

export const TB = Object.freeze({
  bars: 3, near: 0.15, failK: 0.997, run: 0.6, slFloor: 0.3, ticks: 3, // 되돌림: 3봉 · 선 +0.15% 안 · 선 × 0.997 · 달아남 +0.6% · 손절 0.3%↑ · 호가 3칸↑
  a: 0.3, aAll: 0.1, coinN: 2, allN: 3, lo: -0.25, hi: 2, keep: 80, key: 'tkSlip', // 밀림 EWMA (코인 0.3 · 전체 0.1)
  slipMax: 0.25, thinKRW: 3e5, thinX: 5, // 얇은 호가
  rr: 2, rrHi: 2.5, tgMax: 1.5, // 목표 상한
  oldKey: 'techLaneOld',
  atrN: 14, atrK: 2, volCap: 1.2, famK: 2, // 📐 v228.121 흔들림: ATR(14) × 2 · 한도 min(묶음 손절 × 2, 1.2%)
  surgeX: 5, surgeSlip: 0.25, // 📐 v228.121 급등 밀림: 거래 × 5↑ → 예상 밀림 0.25%↑
});
export const BRK_IDS = Object.freeze(['box', 'hh', 'sqz', 'vol', 'up3']);
export const isBrk = id => BRK_IDS.includes(id);
export const BOOK_IDS = Object.freeze(['wall', 'flow']); // 📐 v228.121 호가 묶음도 되돌림 대기
export const isBook = id => BOOK_IDS.includes(id);
export const RT_IDS = Object.freeze([...BRK_IDS, ...BOOK_IDS]);
export const isRt = id => RT_IDS.includes(id);
export const RT_KO = Object.freeze({ buy: '성공', run: '놓침', exp: '놓침', fail: '실패' });

// ── ③ 목표 상한 ───────────────────────────────────────────────────────────
// 목표 % 를 [손절 × 2, max(손절 × 2, min(손절 × 2.5, 1.5))] 안으로 · px 를 주면 호가 3칸↑ (칸이 크면 위로만)
export const tkTgHi = sl => Math.max(TB.rr * sl, dn2(Math.min(TB.rrHi * sl, TB.tgMax)));
export function tkTgCap(tg, sl, px = 0, seen = 0) {
  sl = +sl; tg = +tg; if (!(sl > 0)) return tg;
  let t = Math.min(tkTgHi(sl), Math.max(up2(TB.rr * sl), fin(tg) ? tg : 0));
  if (+px > 0) { const tp = tickPct(+px, seen); if (fin(tp) && t < TB.ticks * tp - 1e-9) t = up2(TB.ticks * tp); }
  return Math.max(Math.round(t * 100) / 100, up2(TB.rr * sl)); // 반올림이 손절 × 2 아래로 내리지 않게
}

// ── ① 되돌림 확인 ─────────────────────────────────────────────────────────
// 봉 i0 (돌파 신호 봉) 뒤 닫힌 봉을 봄 → { k: ''(아직) | 'buy' | 'run' | 'fail' | 'exp', j(그 봉), lo(되돌림 저가) }
//  S.t 는 분 · 빈 분(거래 없는 분)도 3분으로 셈
export function tkRtScan(S, i0, line, tick = 0, runRef = 0) {
  if (!(line > 0) || !(i0 >= 0) || i0 >= S.n) return { k: 'fail', j: i0 };
  const t0 = S.t[i0], runAt = Math.max(line, +runRef > 0 ? +runRef : 0) * (1 + TB.run / 100); // 📐 v228.121 runRef: 호가 묶음은 달아남을 신호 봉 마감 기준으로 (몸통 가운데 기준이면 큰 봉 다음 봉에서 바로 놓침)
  for (let j = i0 + 1; j < S.n; j++) {
    const dt = S.t[j] - t0; if (dt > TB.bars) return { k: 'exp', j: j - 1 };
    const o = S.o[j], l = S.l[j], c = S.c[j];
    if (c < line * TB.failK) return { k: 'fail', j };
    const touch = l <= line * (1 + TB.near / 100) || (tick > 0 && l <= line + tick);
    if (touch && c > line && c > o) return { k: 'buy', j, lo: l };
    if (!touch && c >= runAt) return { k: 'run', j };
    if (dt >= TB.bars) return { k: 'exp', j };
  }
  return { k: '' };
}
// 되돌림으로 사는 자리의 계획: 손절 = 되돌림 저가 − 1호가 · 돌파선 − 평소 손절% 중 좁은 쪽 (0.3%↑ · 호가 3칸↑) · 목표는 상한 안
export function tkRtPlan(plan, rt, px, seen = 0) {
  if (!rt || !(px > 0) || !(rt.line > 0)) return plan;
  const tk = tickReal(px, seen), a = +rt.lo > 0 ? +rt.lo - tk : -Infinity, b = rt.line * (1 - plan.sl / 100);
  const stopPx = Math.max(a, b);
  const sl = up2(Math.max((px - stopPx) / px * 100, TB.slFloor, TB.ticks * tk / px * 100));
  return { ...plan, sl, tg: tkTgCap(plan.tg, sl, px, seen), rt: 1 };
}
// 📐 v228.121 호가 묶음 기준선: 신호 봉 몸통 가운데 (양봉 (시가 + 종가) ÷ 2 · 아니면 종가)
export function tkBkRef(S, i) {
  if (!(i >= 0) || i >= S.n) return 0;
  const o = S.o[i], c = S.c[i];
  return c > o && o > 0 ? (o + c) / 2 : c;
}
// 되돌림 결과 수 (7일 · 기술마다) ← 사건 [[id, k, 분]]
export function tkRtCount(ev, id, since = 0) {
  const o = { ok: 0, miss: 0, fail: 0 };
  for (const e of ev || []) if (Array.isArray(e) && e[0] === id && e[2] * 60e3 >= since) { if (e[1] === 'buy') o.ok++; else if (e[1] === 'fail') o.fail++; else o.miss++; }
  return o;
}
// 예전(신호 때 삼) vs 새(되돌림) 그림자: 같은 기술·방식 · 비용 뺀 % 의 수 · 평균 · 합
export function tkCmp(rows, old, id, v, since = 0) {
  const sm = xs => { const n = xs.length, s = xs.reduce((a, x) => a + x, 0); return [n, n ? r3(s / n) : null, r3(s)]; };
  const on = sm((old || []).filter(r => r.i === id && r.v === v && r.s && r.f && fin(r.d) && r.a >= since).map(r => r.d));
  const nn = sm((rows || []).filter(r => r.i === id && r.v === v && r.s && r.q && r.f && fin(r.d) && r.a >= since).map(r => r.d));
  return [...on, ...nn];
}

// ── ② 실제 밀림 ───────────────────────────────────────────────────────────
//  d = { all: { e, n }, by: { 'KRW-X': { e, n, at } }, last(처리한 마지막 거래 ms) }
const ew = (c, x, a) => (c && c.n > 0 ? { e: r3(c.e + a * (x - c.e)), n: c.n + 1 } : { e: r3(x), n: 1 });
export function slipLoad() {
  try { const v = load(TB.key, null); if (v && typeof v === 'object' && !Array.isArray(v)) return { all: v.all && fin(+v.all.e) ? { e: +v.all.e, n: +v.all.n || 0 } : { e: 0, n: 0 }, by: v.by && typeof v.by === 'object' ? v.by : {}, last: +v.last || 0 }; } catch { /* 새로 */ }
  return { all: { e: 0, n: 0 }, by: {}, last: 0 };
}
export function slipSave(d) { try { const ks = Object.keys(d.by); if (ks.length > TB.keep) for (const k of ks.sort((a, b) => (d.by[a].at || 0) - (d.by[b].at || 0)).slice(0, ks.length - TB.keep)) delete d.by[k]; save(TB.key, d); } catch { /* 기록만 */ } return d; }
// 한 건 더하기 (pct: 손절선보다 아래로 팔린 % · +면 불리)
export function slipAdd(d, m, pct, at = Date.now()) {
  if (!fin(+pct) || !/^KRW-/.test(m || '')) return d;
  const x = Math.max(TB.lo, Math.min(TB.hi, +pct));
  d.by[m] = { ...ew(d.by[m], x, TB.a), at }; d.all = ew(d.all, x, TB.aAll);
  return d;
}
// 거래 일지 훑기: 실전 손절류 매도 중 손절선 대비(overStop)가 있는 거래 · 처리한 뒤 것만 → 더한 수
export function slipScan(d, trades = []) {
  let n = 0, last = +d.last || 0;
  const xs = (trades || []).filter(t => t && t.mode === 'live' && !t.gone && fin(+t.overStop) && /^KRW-/.test(t.market || '')).map(t => [Date.parse(t.at), t]).filter(([a]) => fin(a) && a > (+d.last || 0)).sort((a, b) => a[0] - b[0]);
  for (const [a, t] of xs) { slipAdd(d, t.market, +t.overStop, a); n++; if (a > last) last = a; }
  d.last = last; return n;
}
// 이 코인 예상 밀림 % (≥ 0): 코인 2건↑ → 코인 · 1건 → 코인·전체 반반 · 아니면 전체(3건↑) · 모르면 0 (왕복 비용에 이미 ⚙ 미끄러짐이 있음)
export function slipOf(d, m) {
  const c = d?.by?.[m], A = d?.all || { e: 0, n: 0 };
  let v = 0;
  if (c?.n >= TB.coinN) v = c.e; else if (c?.n === 1) v = A.n >= TB.allN ? (c.e + A.e) / 2 : c.e / 2; else if (A.n >= TB.allN) v = A.e;
  return r3(Math.max(0, +v || 0));
}
// 크기 배수: (손절 + 왕복) ÷ (손절 + 예상 밀림 + 왕복) → 손절까지 잃는 돈(원)이 밀림까지 넣어도 계획과 같게
// 이 코인 자기 밀림 기록이 있나 (얇은 호가 거르기는 자기 기록 있는 코인만 · 전체 평균이 높다고 모든 코인을 막지 않음)
export const slipOwn = (d, m) => +d?.by?.[m]?.n > 0;
export const slipK = (sl, xs, rt) => (+sl > 0 && +xs > 0 ? (+sl + (+rt || 0)) / (+sl + +xs + (+rt || 0)) : 1);
// 얇은 호가 ('' 이면 삼) · bd: 매수 1~3호가 합(원 · 모르거나 0 이면 거르지 않음) · xs: 이 코인 자기 기록이 있을 때의 예상 밀림 (전체 기본값만으론 안 거름) · est: 살 금액 어림
export function thinNo(bd, est, xs) {
  if (+xs > TB.slipMax + 1e-9) return `thin: 예상 밀림 ${r3(+xs)}% > ${TB.slipMax}%`;
  const need = Math.max(TB.thinX * (+est || 0), TB.thinKRW);
  if (fin(bd) && bd > 0 && bd < need) return `thin: 매수 1~3호가 ${Math.round(bd).toLocaleString()}원 < ${Math.round(need).toLocaleString()}원`;
  return '';
}
// 코인별 밀림 목록 (화면 · 최근 순 · n 건)
export function slipList(d, n = 6) {
  return Object.entries(d?.by || {}).filter(([, c]) => c && c.n > 0).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, n).map(([m, c]) => [m.replace(/^KRW-/, ''), r3(c.e), c.n]);
}

// ── ⑤ 흔들림 검사 (📐 v228.121) ──────────────────────────────────────────
// 1분 ATR % (닫힌 봉 n 개 참 범위 평균 ÷ 마지막 마감 × 100) · 봉이 모자라면 null
export function tkAtrPct(S, n = TB.atrN) {
  if (!S || !(S.n > n)) return null;
  let s = 0;
  for (let k = S.n - n; k < S.n; k++) s += Math.max(S.h[k] - S.l[k], Math.abs(S.h[k] - S.c[k - 1]), Math.abs(S.l[k] - S.c[k - 1]));
  const c = S.c[S.n - 1]; return c > 0 && fin(s) ? r3(s / n / c * 100) : null;
}
// 손절 한도: min(묶음 기본 손절 × 2, 1.2%)
export const tkVolCap = famSl => Math.min(TB.volCap, +famSl > 0 ? TB.famK * +famSl : TB.volCap);
// 계획 → { plan, k(크기 배수), no('' | 'vol: …'), atr, need }
//  손절 ≥ ATR × 2 면 그대로 · 아니면 손절 = ATR × 2 (한도 안) · 목표 = 상한 규칙 안 · k = (원래 손절 + 왕복) ÷ (새 손절 + 왕복)
export function tkVolPlan(plan, atr, cap, rt = 0, px = 0, seen = 0) {
  if (!plan || !(+atr > 0) || !(+plan.sl > 0)) return { plan, k: 1, no: '', atr: +atr || null };
  const need = up2(TB.atrK * +atr);
  if (+plan.sl >= need - 1e-9) return { plan, k: 1, no: '', atr: +atr, need };
  if (need > +cap + 1e-9) return { plan, k: 0, no: `vol: 1분 흔들림 ${r3(+atr)}% → 손절 ${need}% 필요 > 한도 ${r3(+cap)}%`, atr: +atr, need };
  const sl = need, tg = tkTgCap(Math.max(+plan.tg || 0, TB.rr * sl), sl, px, seen), r = +rt || 0;
  return { plan: { ...plan, sl, tg, sl0: +plan.sl, vw: 1 }, k: (+plan.sl + r) / (sl + r), no: '', atr: +atr, need };
}
// ── ⑥ 급등 밀림 (📐 v228.121) ─────────────────────────────────────────────
//  sv: 신호 봉 거래량 ÷ 평균 (체결 신호는 금액 배수) · ≥ 5 → 예상 밀림 0.25%↑ (크기만)
export const tkSurge = sv => +sv >= TB.surgeX - 1e-9;
export const tkSurgeSlip = (xs, sv) => (tkSurge(sv) ? Math.max(+xs || 0, TB.surgeSlip) : +xs || 0);
