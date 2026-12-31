// 🧵 v228.227 시간봉 이평선 겹침 → 유진 매수 가산점 (막지 않음 · AI 0원)
//  EMA7·MA25·MA99 × 5분·15분·30분·1시간 (마감된 봉) · 길이가 비슷한 선(1시간 MA25 ≈ 15분 MA99)은 한 개로 셈
//  서로 다른 선 3개↑ · 시간봉 2개↑ 가 지금 값 바로 아래 0.3% 안 + 1시간 MA25 오르는 중 → ×1.2 (다른 가산점과 합쳐 ×1.5 까지 · 한도는 codeCap 그대로)
import { mtGet, mtSoon, ema, sma } from './mtf.js';
export const MX = Object.freeze({ tf: [60, 30, 15, 5], near: 0.3, lines: 3, tfs: 2, same: 1.3, k: 1.2, up: 3, bars: 200, waitMs: 1200 });
// 순수: by = { 60: [종가…], … } → [{ u, n, len(분), v }]
export function mxLines(by) {
  const out = [];
  for (const u of MX.tf) { const c = by?.[u] || []; for (const n of [7, 25, 99]) { if (c.length < n) continue; const v = (n === 7 ? ema(c, 7) : sma(c, n)).at(-1); if (v > 0) out.push({ u, n, len: u * n, v }); } }
  return out;
}
export function mxSig(by, px) {
  const h = sma(by?.[60] || [], 25), a = h.at(-1), b = h.at(-1 - MX.up); if (!(px > 0) || !(a > 0) || !(b > 0)) return null;
  const near = mxLines(by).filter(l => l.v <= px && l.v >= px * (1 - MX.near / 100)).sort((x, y) => x.len - y.len), pick = [];
  for (const l of near) if (pick.every(p => l.len / p.len >= MX.same)) pick.push(l);
  const tfs = new Set(pick.map(l => l.u)).size, rise = a > b;
  return { ok: pick.length >= MX.lines && tfs >= MX.tfs && rise, n: pick.length, tfs, rise, ko: pick.map(l => `${l.u === 60 ? '1시간' : l.u + '분'} ${l.n === 7 ? 'EMA7' : 'MA' + l.n}`).join('·') };
}
export async function mxGet(api, m, px, now = Date.now()) {
  if (typeof api?.candles !== 'function') return null;
  const xs = await mtSoon(Promise.all(MX.tf.map(u => mtGet(api, m, u, MX.bars, now))), MX.waitMs);
  if (!xs || xs.some(x => !x?.done?.length)) return null; // 하나라도 못 읽으면 가산점 없음 (예전 크기)
  return mxSig(Object.fromEntries(MX.tf.map((u, i) => [u, xs[i].done.map(b => b.c)])), px);
}
