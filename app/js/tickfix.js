// 📐 v228.111 빗썸 원화 호가 단위 (의존 없음 · wall.js 가 tickOf 를 그대로 다시 내보냄)
//  손절·목표가 호가 몇 칸인지 확인: 한 칸이 값의 0.1% 넘는 코인은 안 삼 · 손절·목표는 각각 3칸↑ (아니면 '호가 단위' 로 안 삼)
//  실제 호가 목록이 있으면 칸 사이(가장 좁은 값 차이)도 봄 → 표보다 넓으면 그 값 (엄한 쪽만)
const fin = Number.isFinite;
export const TF = Object.freeze({ maxPct: 0.1, minTicks: 3 });

// 빗썸 원화 호가 단위 (표 · 패딩·지정가 계산용)
//  🎯 v228.115 빗썸 실제 표로 고침: 예전 표(2백만↑1000 · 1백만↑500 · 50만↑100 · 10만↑50 · 1만↑10 · 1천↑1 · 100↑0.1)는 업비트 표라
//   빗썸이 '호가단위를 잘못 입력하셨습니다. : 50'(5만~10만원 · 예전 10) · ': 1'(100~1천원 · 예전 0.1)로 거절함
//   빗썸: 1백만↑1000 · 50만↑500 · 10만↑100 · 5만↑50 · 1만↑10 · 5천↑5 · 100↑1 · 10↑0.01 · 1↑0.001 · 그 밑 0.0001 (새 칸은 모두 예전 칸의 배수 → 늘 맞는 값)
export function tickOf(p) {
  p = +p || 0;
  return p >= 1e6 ? 1000 : p >= 5e5 ? 500 : p >= 1e5 ? 100 : p >= 5e4 ? 50 : p >= 1e4 ? 10 : p >= 5e3 ? 5 : p >= 100 ? 1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001;
}
// 호가 목록(orderbook_units) → 가장 좁은 칸 사이 (한 쪽에 칸 3개↑일 때만 · 모르면 0)
export function bookTick(units) {
  if (!Array.isArray(units) || units.length < 4) return 0;
  let best = Infinity;
  for (const k of ['ask_price', 'bid_price']) {
    const ps = units.slice(0, 10).map(u => +u?.[k]).filter(x => x > 0);
    if (ps.length < 4) continue;
    for (let i = 1; i < ps.length; i++) { const d = Math.abs(ps[i] - ps[i - 1]); if (d > 1e-12 && d < best) best = d; }
  }
  return fin(best) ? +best.toPrecision(8) : 0;
}
// 거르기용 표: 1원 미만은 tickOf 의 한 칸(0.0001)이 너무 거칠어 (0.1원 밑 코인이 '한 칸 > 0.1%' 로 잘못 걸러지고 회의 손절이 수십 %로 넓혀짐)
//  → 0.1원 밑은 더 잘게 (값의 0.01~0.1%) · 실제로 더 넓으면 호가 목록 칸 사이(seen)가 잡음 · 주문 값 계산(tickOf)은 그대로
export function tickFilt(p) {
  p = +p || 0;
  return p >= 0.1 ? tickOf(p) : p >= 0.01 ? 1e-5 : p >= 1e-3 ? 1e-6 : p >= 1e-4 ? 1e-7 : 1e-8;
}
// 실제 쓸 호가 단위: 표 · 호가 목록 칸 사이 중 넓은 쪽
export const tickReal = (px, seen = 0) => Math.max(tickFilt(px), +seen > 0 ? +seen : 0);
export const tickPct = (px, seen = 0) => (+px > 0 ? tickReal(px, seen) / +px * 100 : Infinity);
// 손절·목표 % 가 호가 칸으로 괜찮은지 → '' 이면 됨 · 아니면 'tick: …'
export function tickNo(px, stopPct, targetPct, seen = 0, o = {}) {
  const K = { ...TF, ...o }, tp = tickPct(px, seen), r = x => Math.round(x * 1e3) / 1e3;
  if (!fin(tp)) return 'tick: 값 모름';
  if (tp > K.maxPct + 1e-9) return `tick: 호가 한 칸 ${r(tp)}% > ${K.maxPct}%`;
  if (fin(+stopPct) && +stopPct < K.minTicks * tp - 1e-9) return `tick: 손절 −${r(+stopPct)}% < 호가 ${K.minTicks}칸 ${r(K.minTicks * tp)}%`;
  if (fin(+targetPct) && +targetPct < K.minTicks * tp - 1e-9) return `tick: 목표 +${r(+targetPct)}% < 호가 ${K.minTicks}칸 ${r(K.minTicks * tp)}%`;
  return '';
}
// 손절이 3칸보다 좁으면 3칸으로 넓히고 크기를 줄여 손절까지 잃는 돈(원)을 같게 → { stopPct, k(크기 배수 ≤ 1), wid }
export function tickWiden(px, stopPct, seen = 0, o = {}) {
  const K = { ...TF, ...o }, need = K.minTicks * tickPct(px, seen);
  if (!(+stopPct > 0) || !fin(need) || +stopPct >= need - 1e-9) return { stopPct: +stopPct, k: 1, wid: 0 };
  const s = Math.ceil(need * 100 - 1e-9) / 100; // 0.01% 단위로 올림 (3칸 이상)
  return { stopPct: s, k: +stopPct / s, wid: 1 };
}
