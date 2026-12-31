// 🪙 v228.232 회의: AI 반대·확신도 낮음 매수는 6,000원 (대표님 결정 · 안 막음 · AI 0원) ⚙ meetSmall 'on' | 'off'(예전 ×0.5)
//  대상: 🚀 AI 관망·확신 부족을 넘겨 산 것(bm) · 서진 기각을 넘긴 것(nc·riskEased) · 확신도 구제(cgr) — 합의 4점↑(압도적)은 예전 ×0.5 그대로
//  줄이기만 함: 이미 6,000원보다 작으면 그대로 · 한도·손절·코드 바닥(큰 악재·얇은 호가·매도벽)은 하나도 안 바꿈 · engine.js 안 바꿈
//  🧱 막힌 이유도 나눔: 매도벽 때문에 목표가 모자라 안 산 것은 'size'(금액 작음) 대신 'wallno'
import { MB_MIN } from './minbuy.js';
import { bmRow } from './buymore.js';
import { roundTripPct, wtMissed } from './risk.js';
export const SB = Object.freeze({ krw: MB_MIN, strong: 4 });
export const EASE_AT = Date.parse('2026-12-31T15:39:00+09:00'); // 회의 완화(v228.214~219)가 다 올라간 시각 → 그 뒤만 따로 셈
export const sbOn = cfg => cfg?.meetSmall === 'on' && cfg.mode !== 'hand';
const strong = res => { const s = bmRow(res)?.total ?? res?.meetTotal; return s != null && Math.round(+s * 100) / 100 >= SB.strong; };
export const sbWeak = res => !!res && (!!res.ai?.mc6 || (/^w(ait|break)$/.test(res.via || '') && res.pick?.nc6 === 2)) /* 🧮 v228.237 회의 코드: 경고 중간·민호 반대·손익비 낮음 → 점수와 상관없이 6,000원 */ || !!res && !strong(res) && !!(res.bm || res.ai?.bm || res.ai?.nc || res.riskEased || res.cfd?.cgr || (/^w(ait|break)$/.test(res.via || '') && res.pick?.nc6)); // nc6: 대기 작전 결재
// 주문 직전 → 줄였으면 true (나눠 사기 계획은 합쳐서 6,000원 한 번)
export function sbFix(pd, cfg = {}) {
  if (!pd?.plan?.sm6 || !sbOn(cfg) || !(+pd.krw > 0)) return false;
  const tot = Math.max(+pd.krw + (+pd.split?.rest || 0), +pd.dca?.S || 0); if (tot <= SB.krw) return false;
  delete pd.split; delete pd.dca;
  pd.krw = SB.krw; pd.maxLossKRW = Math.round(SB.krw * ((+pd.stopPct || 0) + roundTripPct(cfg)) / 100); pd.ai = { ...(pd.ai || {}), sm6: 1 };
  return true;
}
export function sbInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.sbInst) return; P.sbInst = 1;
  const wrap = (k, f) => { const o = P[k]; if (typeof o === 'function') P[k] = Object.assign(function (...a) { return f.call(this, o, a); }, o); };
  const mark = (e, res) => { try { if (res?.plan && sbOn(e.cfg) && sbWeak(res)) res.plan = { ...res.plan, sm6: 1 }; } catch { /* 예전 크기 */ } };
  wrap('propose', function (o, a) { mark(this, a[0]); return o.apply(this, a); });
  wrap('v196Pre', function (o, a) { const r = o.apply(this, a); mark(this, a[0]); return r; }); // 확신도 구제는 여기서 정해짐
  wrap('closeAsk', function (o, a) {
    try { const pd = this.st?.pending; if (pd && a[0] && a[0] !== '반려' && sbFix(pd, this.cfg)) this.ui?.say?.('GUARD', `🪙 ${pd.name}: AI 반대·확신도 낮음이라 막지 않고 ${SB.krw.toLocaleString('ko-KR')}원만 삽니다`); } catch { /* 주문 그대로 */ }
    return o.apply(this, a);
  });
  wrap('noAgain', function (o, a) { let w = false; try { w = a[1] === 'size' && wtMissed(); } catch { w = false; } return o.apply(this, w ? [a[0], 'wallno'] : a); });
}
