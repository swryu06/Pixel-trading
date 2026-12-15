// SIM (퀀트 시뮬레이터): AI 없이 폰에서 계산 (비용 0원)
//  1) 몬테카를로: 최근 15분봉 움직임(종가·고가·저가 변화)을 4개씩 묶어 무작위로 이어 붙여 앞으로의 가격 경로를
//     paths개 만들고, 우리 손절·목표·수수료 규칙으로 결과를 셉니다. 한 봉 안에서 손절·목표가 둘 다 닿으면 손절로 칩니다(보수적).
//  2) 과거 비슷한 순간: 지난 차트에서 지금과 신호(20EMA 위/아래, 20>50 EMA, RSI 구간, 1시간 방향)가 같았던 때에
//     샀다면 실제로 어떻게 됐는지 셉니다.
//  지표 계산은 TradingAgents 원본 코드(upstreamIndicators)를 씁니다.
import { upstreamIndicators } from './ta.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// 같은 데이터면 같은 결과가 나오게 (시험·다시 보기용) 고정 씨앗 난수
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const hash = str => { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// 앱의 기본 손절·목표 (risk.sizePlan 과 같은 규칙, 계획가가 없을 때)
export function defaultPlan(atrPct, rtPct) {
  const stopPct = clamp(1.5 * atrPct, Math.max(0.6, atrPct || 0), 5);
  const targetPct = Math.max(stopPct * 1.5, rtPct * 3);
  return { stopPct, targetPct };
}

// 한 경로 따라가기: 봉마다 [종가 변화, 고가 변화, 저가 변화] (직전 종가 대비 로그)
function walk(steps, stopPct, targetPct) {
  let lp = 0;
  const ls = Math.log(1 - stopPct / 100), lt = Math.log(1 + targetPct / 100);
  for (const [r, hi, lo] of steps) {
    if (lp + lo <= ls) return { out: 'stop', pct: -stopPct };
    if (lp + hi >= lt) return { out: 'target', pct: targetPct };
    lp += r;
  }
  return { out: 'time', pct: (Math.exp(lp) - 1) * 100 };
}

export function monteCarlo(c15, { stopPct, targetPct, rtPct, bars, paths = 10000, block = 4, lookback = 192 }) {
  const cs = c15.slice(-lookback - 1);
  const moves = [];
  for (let i = 1; i < cs.length; i++) {
    const pc = cs[i - 1].close;
    if (!(pc > 0)) continue;
    moves.push([Math.log(cs[i].close / pc), Math.log(cs[i].high / pc), Math.log(cs[i].low / pc)]);
  }
  if (moves.length < block * 4) return null;
  const rand = rng(hash(`${cs.at(-1).t}|${cs.at(-1).close}|${paths}|${bars}`));
  let win = 0, tgt = 0, stp = 0, sum = 0;
  const outs = new Float64Array(paths);
  for (let p = 0; p < paths; p++) {
    const steps = [];
    while (steps.length < bars) { const s = Math.floor(rand() * (moves.length - block + 1)); for (let k = 0; k < block && steps.length < bars; k++) steps.push(moves[s + k]); }
    const r = walk(steps, stopPct, targetPct);
    const net = r.pct - rtPct;
    outs[p] = net; sum += net;
    if (net > 0) win++;
    if (r.out === 'target') tgt++; else if (r.out === 'stop') stp++;
  }
  outs.sort();
  return {
    paths, bars,
    pTarget: +(tgt / paths * 100).toFixed(1), pStop: +(stp / paths * 100).toFixed(1), pWin: +(win / paths * 100).toFixed(1),
    ev: +(sum / paths).toFixed(3), p10: +outs[Math.floor(paths * 0.1)].toFixed(2), p90: +outs[Math.floor(paths * 0.9)].toFixed(2),
  };
}

// 지금과 같은 신호였던 과거 시점에 샀다면?
export function analogs(c15, { stopPct, targetPct, rtPct, bars }) {
  const ind = upstreamIndicators(c15).columns;
  const e20 = ind.ema_20, e50 = ind.ema_50, rsi = ind.rsi_14;
  const sig = i => {
    if (e20[i] == null || e50[i] == null || rsi[i] == null || i < 4) return null;
    return { above: c15[i].close > e20[i], cross: e20[i] > e50[i], rsi: rsi[i], up1h: c15[i].close > c15[i - 4].close };
  };
  const now = sig(c15.length - 1);
  if (!now) return { n: 0, win: 0, ev: 0, winRate: null };
  let n = 0, win = 0, sum = 0;
  for (let i = 50; i < c15.length - 1 - bars; i++) {
    const s = sig(i);
    if (!s || s.above !== now.above || s.cross !== now.cross || s.up1h !== now.up1h || Math.abs(s.rsi - now.rsi) > 10) continue;
    const pc0 = c15[i].close, steps = [];
    let prev = pc0;
    for (let k = i + 1; k <= i + bars; k++) { const pc = prev; steps.push([Math.log(c15[k].close / pc), Math.log(c15[k].high / pc), Math.log(c15[k].low / pc)]); prev = c15[k].close; }
    const net = walk(steps, stopPct, targetPct).pct - rtPct;
    n++; sum += net; if (net > 0) win++;
    i += 2; // 거의 같은 시점을 여러 번 세지 않게
  }
  return { n, win, ev: n ? +(sum / n).toFixed(3) : 0, winRate: n ? Math.round(win / n * 100) : null };
}

// 코인 하나 판정. pass: 회의를 열 만한가
export function simCoin(c15, f, cfg, minutesLeft) {
  const rtPct = cfg.feePct * 2 + cfg.slippagePct * 2;
  const { stopPct, targetPct } = defaultPlan(f.atrPct || 1, rtPct);
  const holdMin = Math.max(30, Math.min(cfg.timeStopMin || 240, (minutesLeft ?? 240) - (cfg.schedule?.flattenMin ?? 10)));
  const bars = Math.max(2, Math.floor(holdMin / 15));
  const mc = c15.length >= 60 ? monteCarlo(c15, { stopPct, targetPct, rtPct, bars, paths: cfg.simPaths || 10000 }) : null;
  if (!mc) return { pass: false, why: '차트가 짧아 시뮬 불가', stopPct, targetPct, bars };
  const an = analogs(c15, { stopPct, targetPct, rtPct, bars });
  const minWin = cfg.simMinWin ?? 50;
  const reasons = [];
  if (mc.ev <= 0) reasons.push(`기대 수익 ${mc.ev}% (수수료 빼면 손해)`);
  if (mc.pWin < minWin) reasons.push(`승률 ${mc.pWin}% < ${minWin}%`);
  if (an.n >= 5 && an.ev <= 0) reasons.push(`과거 비슷한 ${an.n}번 평균 ${an.ev}%`);
  return { pass: !reasons.length, why: reasons.join(', '), mc, an, stopPct: +stopPct.toFixed(2), targetPct: +targetPct.toFixed(2), bars };
}
