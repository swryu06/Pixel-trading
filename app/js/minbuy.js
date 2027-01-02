// 🪙 v228.215 회의 매수 최소 금액 (대표님: "최소 주문금액 5,000원은 적어도 넘기도록")
//  승우가 사자고 했는데 줄이기 배수(작게 사기 ×0.3 · 리스크 팀 · 점수별 ×0.5 …)가 겹쳐 5,000원 아래가 되면 안 사던 것 → 6,000원으로 맞춰 삼
//  6,000원인 까닭: 딱 5,000원에 사면 조금만 내려도 빗썸 최소 주문 아래라 손절을 못 함 (broker BUY_DUST · lots LOT 과 같은 값)
//  한도는 그대로: 평소 크기(한 번 손실 한도 · 한 코인 한도 · 오늘 남은 손실)나 현금이 6,000원보다 작으면 예전처럼 안 삼 (risk.js sizePlan)
//  회의 매수(propose)만 · 코드 매수(유진·하준 등)는 안 바뀜 · engine.js 안 바꿈
import { SCALP } from './sim.js';
import { roundTripPct } from './risk.js';
export const MB_MIN = 6000;
const fin = Number.isFinite, won = n => Math.round(n).toLocaleString();
// 계획에 붙일 최소 금액: 🐘 4시간 계획은 넓은 손절만큼 뒤에서 다시 줄이므로(bigSize) 그만큼 미리 크게
export function mbMin(res, cfg = {}) {
  const sl = +res?.big4?.sl;
  if (!res?.bigIn || !(sl > SCALP.stopMax)) return MB_MIN;
  const rt = roundTripPct(cfg);
  return Math.ceil(MB_MIN * (sl + rt) / (SCALP.stopMax + rt)) + 10;
}
// 주문 직전: 제안 뒤에 다른 줄이기가 6,000원 아래로 깎았으면 다시 6,000원 (나눠 사기는 그대로) → 맞췄으면 true
export function mbFix(pd, cfg = {}) {
  if (!pd || !(pd.plan?.minFit > 0) || cfg.mode === 'hand' || pd.dca || pd.split || !(pd.krw > 0) || pd.krw >= MB_MIN) return false;
  pd.minUp = Math.min(fin(pd.minUp) ? pd.minUp : Infinity, pd.krw);
  pd.krw = MB_MIN; pd.maxLossKRW = Math.round(MB_MIN * ((+pd.stopPct || 0) + roundTripPct(cfg)) / 100);
  return true;
}
export function mbInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.mbMinInst) return;
  P.mbMinInst = 1;
  const p0 = P.propose, c0 = P.closeAsk;
  if (typeof p0 === 'function') P.propose = Object.assign(async function (res, ...a) {
    try { if (res?.plan && this.cfg?.mode !== 'hand') res.plan = { ...res.plan, minFit: mbMin(res, this.cfg) }; } catch { /* 예전 크기 */ }
    return p0.call(this, res, ...a);
  }, p0);
  if (typeof c0 === 'function') P.closeAsk = function (answer, ...a) {
    try {
      const pd = this.st?.pending;
      if (answer && answer !== '반려' && pd) { mbFix(pd, this.cfg); if (fin(pd.minUp) && !pd.mbSaid) { pd.mbSaid = 1; this.ui?.say?.('GUARD', `🪙 ${pd.name}: 줄이는 조건이 겹쳐 ${won(pd.minUp)}원까지 작아져서 최소 금액 ${won(MB_MIN)}원에 맞췄어요 (손절 때 손실 약 ${won(pd.maxLossKRW)}원).`); }
      }
    } catch { /* 주문 그대로 */ }
    return c0.call(this, answer, ...a);
  };
}
