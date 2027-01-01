// ➕ v228.263 회의: 이미 가진 코인도 6,000원 한 번 더 (대표님 결정 · 실전 · 코드 · AI 0원) ⚙ fastTrack 과 같이 켜고 끔
//  조건: 회의가 산 보유 · 지금 값이 산 값 −0.1% 이상(본전 근처·수익 중) · 추가는 보유마다 1번 · 한 코인 한도 안
//  그대로 막음: 손실 중(물타기) · 파는 중·더 사는 중 · 나눠 사기·4시간 계획 보유 · 하루 손실 · 비상 정지 · 서진 치명 위험 4개
//  손절선: 올려 둔 것은 안 내림 (engine 의 ➕ 합치기 그대로) · 꼬리표 add_buy_6k (추가 몫·첫 매수 몫 손익을 따로 셈)
import { meetAddOk } from './engine.js';
import { ftOn, AB } from './twotier.js';
const pc = x => `${x > 0 ? '+' : ''}${(Math.round(x * 100) / 100).toFixed(2)}%`;
// 지금 더 사도 되나 → { ok } | { no }
export function abCheck(eng, m, px0 = 0) {
  const p = eng?.heldOf?.(m); if (!ftOn(eng?.cfg) || !p) return { no: '' };
  if (p.scout || !meetAddOk(p)) return { no: '다른 길로 산 보유' };
  if (p.abN || p.ai?.ab) return { no: '추가 매수 1번을 이미 씀' };
  if (p.big4 || p.dca || ['wait', 'buy', 'unk'].includes(p.ssp?.live && p.ssp.st) || +p.split?.rest > 0) return { no: '나눠 사는 중' };
  if (p.adding || p.sellAgain || eng.addBlocked?.(p)) return { no: '파는 중·더 사는 중' };
  const px = px0 > 0 ? px0 : +eng.pxFresh?.(m, 30e3) || 0; if (!(px > 0)) return { no: '지금 값을 못 읽음' };
  const d = (px / p.entry - 1) * 100; if (!(d >= -AB.dip - 1e-9)) return { no: `손실 중 ${pc(d)}` };
  let room = 0; try { room = eng.lotRoom({ market: m, mode: eng.cfg.mode, cost: 0 }); } catch { room = 0; }
  return room >= AB.krw ? { ok: 1, d } : { no: '한 코인 한도' };
}
export const abRes = r => String(r?.ai?.tt || '').split(',').includes('add');
export function abInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__abIn) return; P.__abIn = 1;
  P.ab6 = function (m, px) { try { return abCheck(this, m, px); } catch { return { no: '확인 실패' }; } };
  const o = P.approveNow;
  P.approveNow = async function (...a) {
    const pd = this.st?.pending; if (!pd?.topUp || !abRes(pd)) return o.apply(this, a);
    const pos = this.st.positions.find(p => p.id === pd.topUp), c = pos ? this.ab6(pd.market) : { no: '그사이 정리됨' };
    if (!c.ok) { this.closeAsk('반려'); this.ui?.say?.('GUARD', `➕ ${pd.name}: ${c.no || '조건이 바뀜'} → 더 사지 않습니다.`); return; }
    const q0 = pos.qty, c0 = pos.cost, e0 = pos.entry; pos.abN = 1; this.save?.(); // 결과를 몰라도 두 번은 안 삼
    try { return await o.apply(this, a); } finally {
      const np = this.st.positions.find(p => p.id === pos.id);
      if (np) {
        const q = np.qty - q0, k = np.cost - c0;
        if (q > 0 && k > 0) np.ai = { ...(np.ai || {}), ab: AB.tag, abx: { q, a: k / q, c: Math.round(k), e0 } };
        else if (!(this.st.orderIntents || []).some(x => x.market === np.market)) delete np.abN;
        this.save?.();
      }
    }
  };
}
