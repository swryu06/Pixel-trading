// 🎯 v228.115 호가 단위 배우기 (빗썸 오류에서 · 호가 목록 칸 사이에서) → 지정가 값은 늘 표·배운 값·호가 목록 중 가장 넓은 칸
//  빗썸 400 '호가단위를 잘못 입력하셨습니다. : 50' → 그 코인·그 값 근처는 50원 칸 (저장 'tickLearn' { 코인: { t, px, at } } · 비밀 없음)
//  호가 목록(orderbook)을 받으면 칸 사이(bookTick)를 메모리에 (10분) · 1·5×10ⁿ 꼴만 (빈 칸 섞인 목록이 3칸 같은 이상한 값을 만들지 않게)
//  넓은 칸은 좁은 칸의 배수라 늘 맞는 값 (가장 넓은 쪽을 쓰면 '호가 단위' 거절이 안 남)
import { load, save } from './store.js';
import { tickOf, bookTick } from './tickfix.js';

export const TKL = Object.freeze({ key: 'tickLearn', keepMs: 30 * 864e5, bandK: 2, maxN: 300, bookMs: 10 * 60e3, maxPct: 5 });
const fin = Number.isFinite;

// 빗썸 오류 글 → 맞는 호가 단위 (모르면 0)
export function tickErr(e) {
  const s = String(e?.message ?? e ?? ''), m = s.match(/호가\s*단위[^:]*:\s*([0-9]+(?:\.[0-9]+)?)/);
  const t = m ? +m[1] : 0;
  return fin(t) && t > 0 ? t : 0;
}
// 1·5 × 10ⁿ 꼴 (빗썸 호가 단위 모양)
export function stdTick(t) {
  t = +t; if (!(t > 0) || !fin(t)) return false;
  const k = t / 10 ** Math.floor(Math.log10(t) + 1e-12);
  return Math.abs(k - 1) < 1e-6 || Math.abs(k - 5) < 1e-6 || Math.abs(k - 10) < 1e-6;
}
export const tickDec = t => Math.max(0, Math.ceil(-Math.log10(+t) - 1e-9));
// 값을 칸에 맞춤 (sell: 위로 · buy: 아래로)
export function pxTick(px, t, side = 'sell') {
  px = +px; t = +t; if (!(px > 0) || !(t > 0)) return 0;
  const n = side === 'buy' ? Math.floor(px / t + 1e-9) : Math.ceil(px / t - 1e-9);
  return +(n * t).toFixed(tickDec(t));
}

// ── 배운 값 (저장) ──────────────────────────────────────────────────────
let L = null;
export function tickLearned() {
  if (L) return L;
  try { const v = load(TKL.key, null); L = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { L = {}; }
  return L;
}
export function tickReset() { L = null; BOOK.clear(); } // 시험용
// 배움 → 바뀌었으면 true
export function tickLearn(m, t, px, now = Date.now()) {
  t = +t; px = +px;
  if (typeof m !== 'string' || !m || !(t > 0) || !(px > 0) || t / px * 100 > TKL.maxPct) return false;
  const S = tickLearned(), o = S[m], same = o && nEq(o.t, t) && near(o.px, px);
  S[m] = { t, px, at: now };
  const ks = Object.keys(S);
  if (ks.length > TKL.maxN) for (const k of ks.sort((a, b) => (+S[a]?.at || 0) - (+S[b]?.at || 0)).slice(0, ks.length - TKL.maxN)) delete S[k];
  try { save(TKL.key, S); } catch { /* 메모리엔 있음 */ }
  return !same;
}
// 오류 글에서 배움 → 배운 칸 (아니면 0)
export function tickLearnErr(m, e, px, now = Date.now()) {
  const t = tickErr(e); if (!t) return 0;
  try { tickLearn(m, t, px, now); } catch { /* 값만 */ }
  return t;
}

// ── 호가 목록에서 본 칸 사이 (메모리) ─────────────────────────────────────
const BOOK = new Map();
export function tickSeen(m, t, px, now = Date.now()) {
  t = +t; px = +px;
  if (typeof m !== 'string' || !m || !stdTick(t) || !(px > 0) || t / px * 100 > TKL.maxPct) return;
  BOOK.set(m, { t, px, at: now });
}
// 빗썸 호가 응답(배열) 그대로 → 코인마다 칸 사이 기록
export function tickSeenBook(obs, now = Date.now()) {
  try { for (const ob of Array.isArray(obs) ? obs : []) { const u = ob?.orderbook_units; tickSeen(ob?.market, bookTick(u), +u?.[0]?.bid_price, now); } } catch { /* 기록만 */ }
}

const nEq = (a, b) => Math.abs(+a - +b) <= 1e-9 * Math.max(1, Math.abs(+a), Math.abs(+b));
const near = (a, b) => +a > 0 && +b > 0 && +b <= +a * TKL.bandK && +b >= +a / TKL.bandK; // 같은 값 근처 (×½~×2)

// 실제 쓸 호가 단위: 표 · 배운 값(같은 값 근처 · 30일) · 호가 목록(같은 값 근처 · 10분) 중 가장 넓은 칸
export function tickAt(m, px, now = Date.now()) {
  const base = tickOf(px);
  if (!m || typeof m !== 'string') return base;
  let t = base;
  try {
    const l = tickLearned()[m];
    if (l && +l.t > t && near(l.px, +px) && now - (+l.at || 0) < TKL.keepMs) t = +l.t;
    const b = BOOK.get(m);
    if (b && b.t > t && near(b.px, +px) && now - b.at < TKL.bookMs) t = b.t;
  } catch { /* 표 */ }
  return t;
}
