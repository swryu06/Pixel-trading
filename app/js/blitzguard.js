// 🛡 v228.279 블리츠가드 (새 코드 직원 · 키 BGRD · 에이전트 이름 blitz_guard): 스캘핑 1차 데스크 · AI 0번
//  승우가 '사자 · 스캘핑'이라고 하면 주문 전에 봄: 급락·단기 힘 · 호가 차이 · 매수 잔량 · 매도벽 · 악재 (서진의 절대 차단 4개) · 차트 방향 · 흔들림 · 매도 쏠림 · 쉬는 시간 · 미끄러짐
//  v228.281 부터 매수는 4인 판정(crew4.js) + 안전검사(meetskills.safety_check)로 정하고, 여기 스캘핑 검사는 예전 방식과 견주는 기록에만 씀 (스윙 검사 risk_team 은 그대로)
//  모두 통과하면 승우가 최종 확정. 스윙은 여기를 안 거침 → risk_team (태오·서진·민호) → 승우
//  손절선·하루 손실 한도는 안 만짐 (하드 손절은 회의 밖에서 바로 팖)
import { decide_risk_verdict, mcCfg } from './meetcode.js';
import { mnExtreme } from './minho.js';
import { ML } from './meetline.js';

export const BLITZ_GUARD = Object.freeze({ id: 'blitz_guard', key: 'BGRD', style: 'SCALP', ai: 0, next: 'ACE' });
export const RISK_TEAM = Object.freeze({ id: 'risk_team', keys: Object.freeze(['AGGR', 'NEUT', 'CONS']), style: 'SWING', ai: 0, next: 'ACE' });
export const BG = Object.freeze({ slipPct: 0.3, mom: -0.3 /* 5분 % · 이보다 빠지는 중이면 안 삼 */ });
const num = v => typeof v === 'number' && Number.isFinite(v), no = (code, why) => ({ code, why });

// 서진 절대 차단 4개: 큰 악재 · 호가 차이 · 가까운 매도벽 · 매수 잔량 → { code, why } | null
export function hard4(F, R0) {
  const V = decide_risk_verdict(R0), R = mcCfg().risk, w = R0?.bear?.wall;
  if (V.verdict === 'REJECT') { const y = V.why.join(' · '); return R0.hv || (num(R0.news) && R0.news <= R.newsScore) ? no('BAD_NEWS', y) : num(R0.spread) && R0.spread >= R.spreadPct ? no('SPREAD_WIDE', y) : w && w.distPct <= R.wallNearPct && w.x >= R.wallX ? no('WALL_NEAR', y) : no('DEPTH_LOW', y); }
  if (F.risk.news === 'BLOCK_BAD_NEWS') return no('BAD_NEWS', '큰 악재'); return !num(R0?.spread) || !num(R0?.bids) ? no('SCHEMA_FAIL', '지금 호가를 못 읽음') : null;
}
// 스캘핑 검사 → 걸린 첫 이유 { code, why } | null (통과)
export function blitz_guard({ F, R0, r5, btc15, cool = false, drift = null, style = 'SCALP' }) {
  if (style !== BLITZ_GUARD.style) return no('SWING_SHADOW', '스윙은 블리츠가드가 안 봄');
  const T = F.tech, h = hard4(F, R0); if (h) return h; const x = mnExtreme({ r5, btc15 }); if (x) return no('CRASH', x);
  if (num(r5) && r5 <= BG.mom) return no('MOMENTUM_WEAK', `5분 ${Math.round(r5 * 100) / 100}% 밀리는 중`);
  if (!num(T.mtf)) return no('SCHEMA_FAIL', '차트 방향을 못 읽음'); if (T.mtf < ML.mtf) return no('MTF_LOW', `차트 방향 ${T.mtf} (${ML.mtf} 이상이어야 함)`);
  if (num(F.vol.pn) && F.vol.pn >= ML.pn) return no('SHAKE_HIGH', `흔들림 손절 확률 ${Math.round(F.vol.pn)}%`); if (num(F.flow.imb) && F.flow.imb <= ML.imb) return no('SELL_PRESSURE', `매도 쏠림 ${F.flow.imb}`);
  if (cool) return no('COOLDOWN', '같은 신호 쉬는 시간'); if (num(drift) && drift > BG.slipPct) return no('SLIPPAGE', `그새 +${drift}% 오름`); return null;
}
// 스윙 검사 (태오·서진·민호): 절대 차단 4개 + 시장이 위험한 때 → { code, why, who } | null
export function risk_team({ F, R0, r5, btc15 }) { const h = hard4(F, R0); if (h) return { ...h, who: 'NEUT' }; if (F.risk.regime === 'risk_off') return { ...no('REGIME_BLOCK', '시장이 위험함'), who: 'AGGR' }; const x = mnExtreme({ r5, btc15 }); return x ? { ...no('CRASH', x), who: 'CONS' } : null; }
