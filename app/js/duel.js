// ⚔ 그림자 대결: AI가 고른 코인 vs 코드 점수 1등 코인 (AI 0원, 실제 주문 없음)
//  회의마다 기록 → 1시간 뒤 1분봉으로 둘 다 같은 출구 규칙(손절·목표·본전·20분 점검·60분)으로 계산해서 비교.
//  · AI가 산 회의: AI 코인 결과 vs 코드 1등을 샀다면
//  · AI가 안 산 회의 중 코드 1등이 기준을 넘은 회의: 코드 1등을 샀다면 vs 0 (현금)
//  결과만 보여 줌 (자동으로 바꾸지 않음).
import { load, save } from './store.js';
import { simTrade } from './backtest.js';

// 🏢 코드 결재 팀으로 바꿀 수 있는 직원 (토론 · 판정 · 계획 · 리스크 · 최종). 분석가(민재·기찬 등)는 그대로
export const CODE_TEAM = ['BULL', 'BEAR', 'ZEN', 'BLITZ', 'AGGR', 'NEUT', 'CONS', 'ACE'];
const costSum = (all, date) => CODE_TEAM.reduce((s, w) => s + (all?.[date]?.[w] || 0), 0);
// 회의 전·후 직원별 비용 기록(aicost)의 차이 = 이 회의에서 코드 결재 팀이었다면 아꼈을 AI 비용 (원)
export const teamCostDiff = (before, after, date) => Math.max(0, Math.round(costSum(after, date) - costSum(before, date)));

export const DUEL = { scoreMin: 65, scoreMaxMin: 16 * 60, keep: 300 };
export const duels = () => load('duel', []);

// 회의 결과 → 기록 한 줄 (스캘핑 · 후보가 있을 때만)
export function duelOf(res, picks, need, at = Date.now(), extra = {}) {
  const top = res?.board?.[0];
  if (!top) return null;
  const plan = m => { const p = (picks || []).find(x => x.market === m); return p?.sim?.stopPct > 0 && p?.sim?.targetPct > 0 ? { stopPct: p.sim.stopPct, targetPct: p.sim.targetPct } : null; };
  const ai = res.decision === 'BUY' && res.market ? res.market : null;
  const tp = plan(top.market);
  if (!tp) return null;
  const aiP = ai ? plan(ai) : null;
  if (ai && !aiP) return null;
  return { at, top: top.market, topName: top.name, topPx: top.price, topTotal: top.total, need, pass: top.total >= need, topPlan: tp,
    ...(ai ? { ai, aiName: res.name, aiPx: (res.board.find(b => b.market === ai) || {}).price || res.pick?.ticker?.price, aiPlan: aiP } : {}),
    ...(ai && extra.teamPlan?.stopPct > 0 && extra.teamPlan?.targetPct > 0 ? { teamPlan: { stopPct: extra.teamPlan.stopPct, targetPct: extra.teamPlan.targetPct } } : {}),
    ...(extra.cost != null ? { cost: extra.cost } : {}) };
}
export function logDuel(d) { if (d) save('duel', [...duels(), d].slice(-DUEL.keep)); }
export const duelDue = (now = Date.now()) => duels().filter(d => d.topRet == null && now - d.at >= DUEL.scoreMin * 60e3 && now - d.at <= DUEL.scoreMaxMin * 60e3);
// 채점: barsOf(market) → 1분봉
export function scoreDuel(d, barsOf, rtPct) {
  const topR = simTrade(barsOf(d.top), d.topPx, d.at, { ...d.topPlan, rtPct });
  if (!topR) return null;
  if (!d.ai) return { topRet: topR.pct };
  const aiR = d.ai === d.top ? topR : simTrade(barsOf(d.ai), d.aiPx, d.at, { ...d.aiPlan, rtPct });
  if (!aiR) return null;
  // 지금 팀이 실제로 쓴 손절·목표(성안 계획)로도 채점
  const teamR = d.teamPlan ? simTrade(barsOf(d.ai), d.aiPx, d.at, { ...d.teamPlan, rtPct }) : null;
  return { topRet: topR.pct, aiRet: aiR.pct, ...(teamR ? { teamRet: teamR.pct } : {}) };
}
export function saveDuel(at, r, now = Date.now()) {
  const list = duels(), d = list.find(x => x.at === at);
  if (!d) return;
  if (r) Object.assign(d, r); else if (now - d.at > DUEL.scoreMaxMin * 60e3 - 10 * 60e3) d.topRet = 'x';
  save('duel', list.filter(x => x.topRet !== 'x'));
}
export function duelStats(list = duels()) {
  const done = list.filter(d => typeof d.topRet === 'number');
  const avg = xs => xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(2) : null;
  const win = xs => xs.length ? Math.round(xs.filter(x => x > 0).length / xs.length * 100) : null;
  const bought = done.filter(d => d.ai && typeof d.aiRet === 'number'), diff = bought.filter(d => d.ai !== d.top);
  const passNo = done.filter(d => !d.ai && d.pass);
  return {
    bought: { n: bought.length, ai: avg(bought.map(d => d.aiRet)), aiWin: win(bought.map(d => d.aiRet)), code: avg(bought.map(d => d.topRet)), codeWin: win(bought.map(d => d.topRet)), same: bought.length - diff.length,
      aiBetter: diff.filter(d => d.aiRet > d.topRet).length, codeBetter: diff.filter(d => d.topRet > d.aiRet).length },
    skipped: { n: passNo.length, code: avg(passNo.map(d => d.topRet)), codeWin: win(passNo.map(d => d.topRet)) },
    wait: list.filter(d => d.topRet == null).length,
    team: teamVsCode(done),
  };
}

// 🏢 지금 팀 vs 코드 결재 팀 (회의 한 번 단위, 안 사면 0%)
//  지금 팀: 실제로 산 코인 · 성안이 정한 손절·목표 (없으면 시완 계획)
//  코드 결재 팀: 분석가 점수판 1등이 매수 기준을 넘으면 삼 · 손절·목표는 시완 계획. 토론·판정·계획·리스크·최종 AI 없음
export function teamVsCode(done) {
  const rows = done.map(d => ({ team: d.ai ? (typeof d.teamRet === 'number' ? d.teamRet : d.aiRet) : 0, code: d.pass ? d.topRet : 0, tBuy: !!d.ai, cBuy: !!d.pass, cost: d.cost }))
    .filter(r => typeof r.team === 'number' && typeof r.code === 'number');
  const sum = xs => +xs.reduce((s, x) => s + x, 0).toFixed(2);
  const planRows = done.filter(d => typeof d.teamRet === 'number' && typeof d.aiRet === 'number');
  const costs = rows.filter(r => r.cost != null).map(r => r.cost);
  const avg = xs => xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(2) : null;
  return {
    n: rows.length, teamSum: sum(rows.map(r => r.team)), codeSum: sum(rows.map(r => r.code)),
    teamBuys: rows.filter(r => r.tBuy).length, codeBuys: rows.filter(r => r.cBuy).length,
    teamWin: rows.filter(r => r.tBuy).length ? Math.round(rows.filter(r => r.tBuy && r.team > 0).length / rows.filter(r => r.tBuy).length * 100) : null,
    codeWin: rows.filter(r => r.cBuy).length ? Math.round(rows.filter(r => r.cBuy && r.code > 0).length / rows.filter(r => r.cBuy).length * 100) : null,
    // 같은 코인에서 성안 계획 vs 시완 계획 (손절·목표만 비교)
    plan: { n: planRows.length, team: avg(planRows.map(d => d.teamRet)), code: avg(planRows.map(d => d.aiRet)) },
    cost: { n: costs.length, sum: costs.reduce((s, x) => s + x, 0), avg: costs.length ? Math.round(costs.reduce((s, x) => s + x, 0) / costs.length) : null },
  };
}
