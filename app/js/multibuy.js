// 🧾 v202 회의 한 번에 여러 코인 결재 (⚙ multiJudge 1~3 · 기본 3)
//  1등이 결재를 통과해도 다음 후보를 같은 관문(토론 바닥·🚦·다인·토론·리스크 팀·승우·확신도) 그대로 차례로 심사 (지름길 없음)
//  멈춤: 회의당 심사 최대 N개 · AI 예산 20% 미만 · 회의가 10분 넘음 · 자리·하루 횟수·하루 손실 여유가 모자람 · 앞 후보를 다인이 거름
//  산다: 엔진 ⭐ 추가 매수 길 그대로 (한 건씩 다시 한도 확인 · 크기는 평소 그대로)
import { aiTrueOut } from './aitrue.js'; // 💸 v228.41 진짜 하루 AI 상한
const fin = Number.isFinite;
export const MJ = Object.freeze({ max: 3, budgetLeft: 0.2, maxMin: 10 });
export const MJ_OPTS = [3, 2, 1];
export const mjMax = cfg => { const v = Math.round(+cfg?.multiJudge); return fin(v) && v >= 1 ? Math.min(MJ.max, v) : MJ.max; };
// 더 심사하면 안 되는 이유 ('' 이면 됨) · wins: 이미 통과한 코인들
export function mjStop(ctx, elapsedMs, wins = []) {
  const budget = ctx?.cfg?.aiDailyBudgetKRW || 0, used = ctx?.day?.aiKRW || 0;
  if (aiTrueOut(ctx?.day, ctx?.cfg)) return 'AI 진짜 하루 상한'; // 💸 v228.41
  if (budget > 0 && used > budget * (1 - MJ.budgetLeft)) return `AI 예산 ${Math.max(0, Math.round((1 - used / budget) * 100))}%만 남음`;
  if (elapsedMs > MJ.maxMin * 60e3) return `회의가 ${Math.round(elapsedMs / 60e3)}분째`;
  let why = ''; try { why = ctx?.multiWhy ? ctx.multiWhy(wins) || '' : '여러 코인 결재 안 씀'; } catch { why = '한도 확인 실패'; }
  return why;
}
export const methods = {
  // 통과한 코인들(wins)을 다 산다고 치고 한 개 더 살 자리가 있나 (⭐ extraWhy 와 같은 셈 · 여러 개)
  mjWhy(wins = []) {
    if (mjMax(this.cfg) < 2) return '⚙ 한 개만';
    if (this.cfg.mode === 'hand' || !(this.autoOn || this.scalpAuto)) return '오토 모드가 아님';
    const held = new Set(this.st.positions.map(p => p.market)), add = wins.filter(m => !held.has(m)).length;
    if (held.size + add + 1 > this.cfg.maxOpen) return `동시 보유 한도(${this.cfg.maxOpen}개)`; // 🤝 v228.32 코인 수 (같은 코인 두 몫은 한 자리)
    if (this.st.day.trades + wins.length + 1 > this.cfg.maxTradesPerDay) return `오늘 매수 한도(${this.cfg.maxTradesPerDay}회)`;
    { const sc = new Set(this.st.positions.filter(p => p.scout).map(p => p.market)), aw = this.autoWhy?.(wins.filter(m => !sc.has(m)).length); if (aw) return aw; } // 🤖 v209 오토 모드 매수 횟수 (🚩 선발대 코인은 이미 셈)
    const eq = this.equity(), base = this.st.day.startEquity || eq;
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
    if (lossLeft < eq * this.cfg.riskPerTradePct / 100 * (wins.length + 1)) return '오늘 손실 여유 부족';
    return '';
  },
};
