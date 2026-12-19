// 🌊 시장 폭 (코드, AI 0원): 빗썸 원화 코인 전체 중 최근 5분에 오른 코인 비율.
//  알트 스캘핑은 개별 코인이 좋아 보여도 시장 전체가 빠지면 같이 밀리는 일이 많아, 30% 아래면 새로 안 삼
export const BREADTH = { everySec: 60, winMin: 5, slackMin: 3, keepMin: 12, minN: 30, minPct: 30, freshMin: 3, chunk: 100 };
export function pushBreadth(hist, at, px) {
  return [...(hist || []), { at, px }].filter(h => at - h.at <= BREADTH.keepMin * 60e3);
}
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
