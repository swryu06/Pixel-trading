// ⏳ v228.209 유진 만기 예외 (대표님 승인 · 코드 · AI 0원): 정한 시간이 다 됐는데 본전(왕복 비용) 위 + 추세가 살아 있으면 120분까지 따라감
//  · 추세 = 1분봉 20개 평균 위 또는 최근 5분 거래량이 그 앞 30분 평균만큼 유지 (yjfinal.js 가 20초마다 적어 둠 · 2분 30초 넘게 낡으면 추세 없음으로 봄 → 예전처럼 정리)
//  · 따라가는 동안 손절선은 본전선 이상 + 최고가에서 따라 올림 (내리지 않음) · 추세가 꺾이면 예전 시간 정리 · 손절·목표가·하드 손절은 그대로 먼저
//  · 유진이 산 코인만 (📐 기술 · 🎯 데스크 · 🔥 급등) · 🗜 히스토그램은 원래 120분 · 회의가 산 코인은 안 바꿈 ⚙ yjHold
export const YH = Object.freeze({ maxMs: 120 * 60e3, freshMs: 150e3, ma: 20, vN: 5, vBase: 30, pad: 1.001 });
const TR = new Map(); // 코인 → { at, ok, why }
export const yhSet = (m, o) => { TR.set(m, o); if (TR.size > 80) TR.delete(TR.keys().next().value); };
export const yhTrend = (m, now = Date.now()) => { const t = TR.get(m); return !!t && t.ok === true && now - t.at <= YH.freshMs; };
export const yhClear = () => TR.clear();
const mine = via => via === 'desk' || via === 'hunt' || (typeof via === 'string' && via.startsWith('tk:'));
export const yhOn = (pos, cfg) => cfg?.yjHold === 'on' && !!pos && mine(pos.via) && pos.mode !== 'hand' && !pos.locked;
// 봉(옛 → 새 · {c,v}) + 지금 값 → { ok, why }
export function trendOf(bars, px) {
  const B = (Array.isArray(bars) ? bars : []).filter(b => +b?.c > 0); if (B.length < YH.ma || !(px > 0)) return { ok: false, why: '봉 모자람' };
  const ma = B.slice(-YH.ma).reduce((s, b) => s + +b.c, 0) / YH.ma; if (px > ma) return { ok: true, why: '이평선 위' };
  const C = B.slice(0, -1), a = C.slice(-YH.vN), b = C.slice(-YH.vN - YH.vBase, -YH.vN), av = X => X.reduce((s, x) => s + (+x.v || 0), 0) / X.length; // 만드는 중인 봉은 뺌
  if (b.length >= YH.vBase && av(b) > 0 && av(a) >= av(b)) return { ok: true, why: '거래량 유지' };
  return { ok: false, why: '추세 꺾임' };
}
// 시간이 다 된 보유 → false (예전처럼 정리) · 'up' (손절선 올림) · 'hold'
export function yxHold(pos, price, cfg, now, rt) {
  if (!yhOn(pos, cfg) || !(pos.entry > 0) || !(price > 0) || pos.tk?.be || now - pos.openedAt >= YH.maxMs) return false;
  const be = pos.entry * (1 + rt / 100);
  if (!(pos.stop >= be - 1e-9) && !(price > be * YH.pad)) return false;
  if (!yhTrend(pos.market, now)) return false;
  const y = (pos.yx ||= { at: now, px: price }); y.pk = Math.max(+y.pk || 0, price);
  const w = (pos.entry - (pos.initStop || pos.stop)) / pos.entry * 50, tr = +pos.tk?.tr > 0 ? +pos.tk.tr : Math.min(0.8, Math.max(0.3, w || 0.3));
  const ns = Math.max(be, y.pk * (1 - tr / 100)); if (ns > pos.stop) { pos.stop = ns; return 'up'; }
  return 'hold';
}
