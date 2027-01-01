// 🔗 v228.263 유진 신호 겹침 (대표님 결정 · 실전 · 코드 · AI 0원): 같은 코인에 60초 안 서로 다른 신호 → 주문 하나로 묶고 2개 9,000원 · 3개↑ 12,000원
//  작은 주문만 키움 (평소 크기가 더 크면 그대로) · 한 코인 한도·한 번 손실·하루 손실·현금은 codeBuy 가 그대로 봄 · 호가가 얇으면 6,000원
//  서킷 브레이커: 같은 코인에 60초 안 '다른' 신호로 낸 주문은 반복 주문으로 안 셈 · 같은 신호가 되풀이되는 고장은 그대로 셈
import { ttOn } from './twotier.js';
export const MG = Object.freeze({ ms: 60e3, krw: Object.freeze([0, 0, 9000, 12000]), base: 6000 });
// 겹친 신호 수 (지금 신호 포함 · 이미 산 신호는 뺌)
export function mgIds(R, s, cfg) {
  const ids = new Set([s.id]); if (!ttOn(cfg)) return [s.id];
  for (const x of R?.tw?.seen || []) if (x.m === s.m && !x.used && Math.abs((+x.at || 0) - (+s.at || 0)) <= MG.ms) ids.add(x.id);
  return [...ids];
}
export const mgTag = n => (n >= 2 ? `multi_signal_${Math.min(3, n)}` : '');
// 살 금액 (순수): bd 매수 1~3호가 합은 내 주문 2배↑ · ad 매도 1~3호가 합은 k배↑ 여야 · 아니면 한 단계 작게
export function mgKrw(n, { bd = Infinity, ad = Infinity, k = 1 } = {}) {
  for (let i = Math.min(3, n); i >= 2; i--) { const w = MG.krw[i]; if (!(bd < 2 * w) && !(ad < k * w)) return w; }
  return MG.base;
}
// 이 주문을 브레이커에서 뺄까: 같은 코인에 60초 안 다른 신호로 이미 냈으면 1 (처음 시각은 그대로 둬 1분에 한 번은 셈)
export function mgDup(R, s, now = Date.now()) {
  const L = (R.mgL ||= {}), x = L[s.m];
  if (x && now - x.at < MG.ms && now >= x.at && !x.ids.includes(s.id)) { x.ids.push(s.id); return 1; }
  L[s.m] = { at: now, ids: [s.id] }; return 0;
}
