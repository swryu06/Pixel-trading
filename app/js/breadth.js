// 🌊 시장 폭 (코드, AI 0원): 빗썸 원화 코인 전체 중 최근 5분에 오른 코인 비율.
//  알트 스캘핑은 개별 코인이 좋아 보여도 시장 전체가 빠지면 같이 밀리는 일이 많아, 30% 아래면 새로 안 삼
export const BREADTH = { everySec: 60, winMin: 5, slackMin: 3, keepMin: 12, minN: 30, minPct: 30, freshMin: 3, chunk: 100 };
let LAST = null; // 🌧 v228.194 마지막 시세 묶음 (회의 자료의 시장 폭 숫자용)
export function pushBreadth(hist, at, px) {
  return (LAST = [...(hist || []), { at, px }].filter(h => at - h.at <= BREADTH.keepMin * 60e3));
}
export const breadthNow = (now = Date.now()) => (LAST ? breadthOf(LAST, now) : null);
export const breadthReset = () => { LAST = null; };
export function breadthOf(hist, now = Date.now()) {
  const cur = (hist || []).at(-1);
  if (!cur || now - cur.at > BREADTH.freshMin * 60e3) return null;
  const old = (hist || []).filter(h => cur.at - h.at >= BREADTH.winMin * 60e3 && cur.at - h.at <= (BREADTH.winMin + BREADTH.slackMin) * 60e3).at(-1);
  if (!old) return null;
  let up = 0, down = 0;
  for (const [m, p] of Object.entries(cur.px)) { const q = old.px[m]; if (!(q > 0) || !(p > 0) || p === q) continue; if (p > q) up++; else down++; }
  const n = up + down;
  return n >= BREADTH.minN ? { pct: Math.round(up / n * 100), up, down, n, at: cur.at } : null;
}
export const breadthBlock = b => b && b.pct < BREADTH.minPct ? `🌊 시장 전체가 빠지는 중: 최근 ${BREADTH.winMin}분에 오른 코인 ${b.pct}% (${b.up}/${b.n}개, 기준 ${BREADTH.minPct}%)` : '';
// 🌧 v228.194 시장 전체 약세 (다인·승우 위험 코드 market_weak · 대표님): BTC 15분 −0.2%↓ 또는 시장 폭 35% 미만 · 숫자를 모르면 약세 아님
//  둘 다 모르면 k: null · AI 가 숫자와 다르게 고르면 코드가 뺌 (agents.js mwFix)
export const MW = Object.freeze({ btc: -0.2, br: 35 });
export function marketWeak(btc15, pct) {
  const n = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v), b = n(btc15), p = n(pct);
  if (b == null && p == null) return { k: null, line: '' };
  const k = (b != null && b <= MW.btc) || (p != null && p < MW.br);
  return { k, line: `🌧 시장 전체 (코드가 잰 값): BTC 15분 ${b == null ? '자료 없음' : `${b > 0 ? '+' : ''}${b}%`} · 시장 폭 ${p == null ? '자료 없음' : `${p}% (최근 5분에 오른 코인)`} → market_weak ${k ? '해당' : '아님 (고르지 마세요)'}` };
}
