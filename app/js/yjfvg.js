// 🕳 v228.245 유진 실험칸: 빈 공간(FVG) 눌림 (기록만 · 주문 없음 · AI 0원 · 빗썸 시세)
//  5분봉 세 개에서 가운데 봉이 크게 올라 첫 봉 고가와 셋째 봉 저가 사이가 비면 '빈 공간' → 처음으로 그 안까지 눌렸다가 양봉으로 가운데 위에 마감하면 산 것으로 침
//  '직전 저점 훑고 반등'은 이미 있는 🪤 가짜 하락 후 회복과 같아서 안 넣음
//  손절: 빈 공간 바닥 바로 아래 (1.2% 넘게 멀면 안 삼) · 목표: 손절폭 × 1.5 · 최대 2시간 · 저가를 먼저 봄 · 왕복 비용 뺌
import { load, save, roWatch } from './store.js';
import { isStable } from './market.js';
import { dwBars } from './yjdipwait.js';
export const FVG_CONFIG = Object.freeze({
  topN: 20, gapPct: 0.3, bodyX: 1.5, avgN: 20, look: 12,          // 거래대금 상위 코인 수 · 빈 공간 최소 % · 가운데 봉 몸통 ÷ 평균 · 평균 봉 수 · 몇 봉 안에 눌려야 하나
  padPct: 0.05, minSl: 0.4, maxSl: 1.2, rr: 1.5, holdMin: 120, costPct: 0.13,
  gapMs: 1500, lateMs: 100e3, dropMs: 4 * 3600e3, keep: 400, open: 30,
});
export const FVG_KEY = 'yjFvgSt';
const C0 = FVG_CONFIG, B5 = 5 * 60e3, arr = v => (Array.isArray(v) ? v : []), r3 = v => Math.round(v * 1e3) / 1e3;
export const fvLoad = () => { let v; try { v = load(FVG_KEY, null); } catch { v = null; } return { rows: arr(v?.rows), open: arr(v?.open) }; };
// 순수: 마감된 5분봉 (t0 = 지금 봉 시작) → 방금 마감된 봉이 첫 눌림 반등이면 { lo, hi, at } | null
export function fvHit(B, t0, C = C0) {
  const X = arr(B).filter(b => b.at < t0), n = X.length - 1, x = X[n]; if (n < C.avgN + 3 || x.at !== t0 - B5 || !(x.c > x.o)) return null;
  for (let i = n - 1; i >= Math.max(C.avgN + 1, n - C.look); i--) {
    const lo = X[i - 2].h, hi = X[i].l, mid = X[i - 1]; if (X[i].at - X[i - 2].at !== 2 * B5 || !((hi / lo - 1) * 100 >= C.gapPct) || !(mid.c > mid.o)) continue;
    const P = X.slice(i - 1 - C.avgN, i - 1), av = P.reduce((s, b) => s + Math.abs(b.c - b.o), 0) / P.length; if (!(mid.c - mid.o >= C.bodyX * av)) continue;
    if (X.slice(i + 1, n).some(b => b.l <= hi)) continue; // 이미 한 번 눌림
    if (x.l <= hi && x.l > lo && x.c >= (lo + hi) / 2) return { lo, hi, at: X[i].at };
  }
  return null;
}
// 순수: 값 px 가 아직 안 메워진 빈 공간 안인가 (유진 ML 이 씀 · 마감된 봉만)
export function fvIn(B, px, C = C0) {
  const X = arr(B); for (let i = X.length - 1; i >= 2 && i >= X.length - C.look; i--) { const lo = X[i - 2].h, hi = X[i].l; if (X[i].at - X[i - 2].at === 2 * B5 && (hi / lo - 1) * 100 >= C.gapPct && !X.slice(i + 1).some(b => b.l <= lo) && px >= lo && px <= hi) return 1; } return 0;
}
export function fvPlan(e, lo, C = C0) { const d = (1 - lo / e) * 100 + C.padPct; if (!(e > lo) || d > C.maxSl) return null; const sl = Math.max(C.minSl, d); return { sl: r3(sl), tg: r3(sl * C.rr) }; }
// 순수: 보유 하나를 마감된 봉으로 → { p, done: null | { pct, t } } (산 봉은 저가만 봄)
export function fvStep(p, B, now, C = C0) {
  let s = p.s, last = p.l || p.e; const g = v => (v / p.e - 1) * 100;
  for (const b of arr(B).filter(b => b.at >= s && b.at + B5 <= now)) {
    if (g(b.l) <= -p.sl) return { p, done: { pct: b.at > p.t ? Math.min(-p.sl, g(b.o)) : -p.sl, t: b.at + B5 } };
    if (b.at > p.t && g(b.h) >= p.tg) return { p, done: { pct: p.tg, t: b.at + B5 } };
    s = b.at + B5; last = b.c; if (s - p.t >= C.holdMin * 60e3) return { p, done: { pct: g(b.c), t: s } };
  }
  return now - p.t >= C.holdMin * 60e3 + 2 * B5 ? { p, done: { pct: g(last), t: now } } : { p: { ...p, s, l: last }, done: null };
}
const off = e => roWatch() || !!e?.roOn;
export async function fvTick(eng, now = Date.now(), C = C0) {
  if (off(eng) || !eng?.api?.candles) return; const S = (eng.__fvg ||= { h: 0, q: [], at: 0 }); if (S.busy || now - S.at < C.gapMs) return;
  const t0 = Math.floor(now / B5) * B5, age = now - t0; if (age < 3e3 || (age > C.lateMs && !S.q.length)) return;
  S.busy = true; S.at = now;
  try {
    const a = fvLoad();
    if (S.h !== t0) { S.h = t0; if (age > C.lateMs) { S.q = []; return; } S.q = [...new Set([...a.open.map(p => p.m), ...Object.values(eng.huntStats?.(now) || {}).filter(x => x.hour > 0 && !isStable(x.m) && !eng.deskWarnNo?.(x.m, now)).sort((x, y) => y.hour - x.hour).slice(0, C.topN).map(x => x.m)])]; }
    const m = S.q.shift(); if (!m) return;
    const B = dwBars(await eng.api.candles(m, 5, 60)); if (!B.length || off(eng)) return;
    const s = fvLoad(), p = s.open.find(x => x.m === m), live = arr(eng.polls).at(-1), rest = s.open.filter(x => x !== p);
    if (p) { if (now - p.s > C.dropMs) { save(FVG_KEY, { rows: s.rows, open: rest }); return; } const r = fvStep(p, B, now, C); save(FVG_KEY, r.done ? { rows: [...s.rows, [p.t, m, r3(r.done.pct - C.costPct), Math.round((r.done.t - p.t) / 60e3)]].slice(-C.keep), open: rest } : { rows: s.rows, open: [...rest, r.p] }); return; }
    if (age > C.lateMs || s.open.length >= C.open) return; const z = fvHit(B, t0, C), e = +live?.px?.[m]; if (!z || !(e > 0) || now - live.at > 30e3) return;
    const pl = fvPlan(e, z.lo, C); if (pl) save(FVG_KEY, { rows: s.rows, open: [...s.open, { t: now, m, e, ...pl, s: t0 }] });
  } catch { /* 기록만 */ } finally { S.busy = false; }
}
export function fvInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__fvIn || typeof P.tick !== 'function') return; P.__fvIn = 1; const t0 = P.tick;
  P.tick = Object.assign(function (...a) { try { fvTick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); }, t0);
}
