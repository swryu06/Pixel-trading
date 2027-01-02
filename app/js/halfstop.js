// v228.280 🧪 SHADOW_HALF_STOP: 손실 중 2:2 일 때 손절선을 지금 값 쪽으로 절반 당겼다면? (기록만 · 실제 손절선과 매도는 하나도 안 바꿈)
//  조건: 비용을 빼면 손실 + 유지·정리 2:2 + (센 신호 TIE_STRONG 또는 연속 두 번 TIE_TWICE) · 가상 손절선도 올라가기만 함 · 순수 함수만
const num = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100;
export const HS = Object.freeze({ code: 'SHADOW_HALF_STOP', keep: 200, postMs: 30 * 60e3, dropMs: 20 * 60e3, maxMs: 72 * 3600e3 });
export const halfStopWhy = ({ tie, net, strong, prevTie }) => (!tie || !num(net) || net > 0 ? null : strong ? 'TIE_STRONG' : prevTie ? 'TIE_TWICE' : null);
export function halfStopPx({ px, stop, gapPct = 0.25 }) { if (!(px > 0) || !(stop > 0) || stop >= px) return null; const v = Math.min(stop + (px - stop) / 2, px * (1 - gapPct / 100)); return v > stop ? v : null; } // 더 높아질 때만
// 보유 하나에 한 줄 · 또 걸리면 가상 손절선만 더 올림 (이미 닿았으면 그대로)
export function hsPut(rows, { id, m, ent, px, stop, v, why, sig }, now) {
  const h = rows.find(x => x.id === id && !x.done); if (h) { h.n++; if (h.ht == null && v > h.v) { h.v = v; h.px = px; h.s0 = stop; h.why = why; } return false; }
  rows.push({ id, m, t: now, ent, px, s0: stop, v, why, sig, n: 1 }); return true;
}
// px(코인) 값 · open(보유 id) 아직 들고 있나 · trade(id) 끝난 거래 { exit, at(ms), why, gone }
export function hsTick(rows, { px, open, trade, now }) {
  let ch = false; const fin = [];
  for (const h of rows) { if (h.done) continue; const p = +px(h.m) || 0;
    if (h.rx == null) {
      if (open(h.id)) { if (h.ht == null && p > 0 && p <= h.v) { h.ht = now; h.hp = p; ch = true; } } // 들고 있는 동안만 봄 (판 뒤 값으로 닿았다고 안 함)
      else { const t = trade(h.id); if (t?.gone) { h.done = 1; h.z = 1; ch = true; continue; }
        if (t && t.exit > 0) { h.rx = t.exit; h.rw = t.why || null; if (h.ht == null && t.exit <= h.v && !(t.at < h.t)) { h.ht = num(t.at) ? t.at : now; h.hp = h.v; h.g = 1; } h.d = h.ht == null ? 0 : r2((h.hp - h.rx) / h.ent * 100); ch = true; fin.push(h); } } // g: 확인 사이에 지나감 → 가상 손절선 값으로 봄
    }
    if (h.ht != null && h.y === undefined && !h.x) { const a = now - h.ht; if (a >= HS.postMs && a <= HS.postMs + HS.dropMs && p > 0) { h.y = r2((p / h.hp - 1) * 100); ch = true; } else if (a > HS.postMs + HS.dropMs) { h.x = 1; ch = true; } }
    if (h.rx != null && (h.ht == null || h.y !== undefined || h.x)) { h.done = 1; ch = true; } else if (now - h.t > HS.maxMs) { h.done = 1; if (h.rx == null) h.z = 1; ch = true; }
  } return { ch, fin };
}
export function hsStat(rows) {
  const A = rows.filter(h => !h.z), E = A.filter(h => num(h.d)), H = E.filter(h => h.ht != null), Y = A.filter(h => num(h.y)), av = (v, k) => (v.length ? r2(v.reduce((a, h) => a + h[k], 0) / v.length) : null);
  return { n: A.length, end: E.length, hit: H.length, better: H.filter(h => h.d > 0).length, worse: H.filter(h => h.d < 0).length, d: av(E, 'd'), up30: Y.filter(h => h.y > 0).length, n30: Y.length, y30: av(Y, 'y') };
}
