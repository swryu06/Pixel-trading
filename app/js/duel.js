// ⚔ 그림자 대결: AI가 고른 코인 vs 코드 점수 1등 코인 (AI 0원, 실제 주문 없음)
//  회의마다 기록 → 1시간 뒤 1분봉으로 둘 다 같은 출구 규칙(손절·목표·본전·20분 점검·60분)으로 계산해서 비교.
//  · AI가 산 회의: AI 코인 결과 vs 코드 1등을 샀다면
//  · AI가 안 산 회의 중 코드 1등이 기준을 넘은 회의: 코드 1등을 샀다면 vs 0 (현금)
//  결과만 보여 줌 (자동으로 바꾸지 않음).
import { load, save } from './store.js';
import { simTrade } from './backtest.js';

export const DUEL = { scoreMin: 65, scoreMaxMin: 16 * 60, keep: 300 };
export const duels = () => load('duel', []);

// 회의 결과 → 기록 한 줄 (스캘핑 · 후보가 있을 때만)
export function duelOf(res, picks, need, at = Date.now()) {
  const top = res?.board?.[0];
  if (!top) return null;
  const plan = m => { const p = (picks || []).find(x => x.market === m); return p?.sim?.stopPct > 0 && p?.sim?.targetPct > 0 ? { stopPct: p.sim.stopPct, targetPct: p.sim.targetPct } : null; };
  const ai = res.decision === 'BUY' && res.market ? res.market : null;
  const tp = plan(top.market);
  if (!tp) return null;
  const aiP = ai ? plan(ai) : null;
  if (ai && !aiP) return null;
  return { at, top: top.market, topName: top.name, topPx: top.price, topTotal: top.total, need, pass: top.total >= need, topPlan: tp,
    ...(ai ? { ai, aiName: res.name, aiPx: (res.board.find(b => b.market === ai) || {}).price || res.pick?.ticker?.price, aiPlan: aiP } : {}) };
}
export function logDuel(d) { if (d) save('duel', [...duels(), d].slice(-DUEL.keep)); }
export const duelDue = (now = Date.now()) => duels().filter(d => d.topRet == null && now - d.at >= DUEL.scoreMin * 60e3 && now - d.at <= DUEL.scoreMaxMin * 60e3);
// 채점: barsOf(market) → 1분봉
export function scoreDuel(d, barsOf, rtPct) {
  const topR = simTrade(barsOf(d.top), d.topPx, d.at, { ...d.topPlan, rtPct });
  if (!topR) return null;
  if (!d.ai) return { topRet: topR.pct };
  const aiR = d.ai === d.top ? topR : simTrade(barsOf(d.ai), d.aiPx, d.at, { ...d.aiPlan, rtPct });
  return aiR ? { topRet: topR.pct, aiRet: aiR.pct } : null;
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
  };
}
