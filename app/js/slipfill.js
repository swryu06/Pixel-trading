// 📏 v228.41 브로커 체결 고리 (broker.js 는 v226.8 비교 시험 때문에 그대로 → 바깥에서 감쌈)
//  · 실전 체결(빗썸 주문 번호 uuid 가 있는 결과)만 · 모의·결과 모름 맞추기는 안 적음
//  · 매수 결정 가격 = 길이 정한 값(price) · 넓은 호가로 기다렸으면 그 뒤 값(r.ref) · 매도 = 팔기로 한 값(price: 매수호가·손절선)
import { Broker } from './broker.js';
import { slipNote } from './slipreal.js';

export function slipNoteFill(side, market, ref, f, why = '', mode = 'live') {
  const mk = side === 'buy' ? f?.mk?.qty > 0 || f?.ex?.lq > 0 : f?.ex?.sty === 'lim' && f.ex.share > 0; // 💱 지정가(매수호가) 몫은 시장가 미끄러짐이 아님 → 안 적음 (slippage.js noteFill 과 같은 규칙)
  if (mk) return null;
  try { if (f?.uuid && f.qty > 0 && f.avg > 0 && ref > 0) return slipNote({ side, market, ref, avg: f.avg, mode, why }); } catch { /* 측정만 */ }
  return null;
}
export function installSlipFill(P = Broker.prototype) {
  if (P.__slipFill) return;
  const b0 = P.buy, s0 = P.sell;
  P.buy = async function (st, market, krw, price, plan = {}) {
    const r = await b0.call(this, st, market, krw, price, plan);
    if (this.live) slipNoteFill('buy', market, +r?.ref > 0 ? +r.ref : +price, r);
    return r;
  };
  P.sell = async function (st, pos, price, why = '', opt = {}) {
    const f = await s0.call(this, st, pos, price, why, opt);
    if ((pos?.mode || this.cfg?.mode) === 'live' && !f?.gone) slipNoteFill('sell', pos?.market, +price, f, why);
    return f;
  };
  Object.defineProperty(P, '__slipFill', { value: true });
}
installSlipFill();
