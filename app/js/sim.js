// SIM (퀀트 시뮬레이터): AI 없이 폰에서 계산 (비용 0원)
//  1) 몬테카를로: 최근 15분봉 움직임(시가·고가·저가·종가)을 4개씩 묶어 무작위로 이어 붙여 앞으로의 가격 경로를
//     paths개 만들고, 앱의 실제 매도 규칙을 그대로 따라가며 결과를 셉니다.
//     - 추세는 절반만 믿음: 최근 48시간 추세와 5일 추세를 섞은 뒤 절반만 씀 (오른 코인이 계속 오른다는 가정을 줄임)
//     - 변동성은 지금 기준: 최근 4시간 변동성을 반영해 크기를 맞춤
//     - 실제 매도 규칙: +1R에서 손절선을 본전으로, 목표가에서 절반 팔고 나머지는 최고가 추적, 시간 손절, 반납 전 정리
//     - 보수적 체결: 한 봉에서 손절·목표가 둘 다 닿으면 손절 먼저, 시가가 손절선 아래로 갭이면 시가에 팔림
//  2) 과거 비슷한 순간: 지난 차트에서 지금과 신호(20EMA 위/아래, 20>50 EMA, RSI 구간, 1시간 방향)가 같았던 때에
//     샀다면 같은 매도 규칙으로 실제로 어떻게 됐는지 셉니다.
//  지표 계산은 TradingAgents 원본 코드(upstreamIndicators)를 씁니다.
import { upstreamIndicators } from './ta.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const DRIFT_SHRINK = 0.5; // 추세를 얼마나 믿을지 (0.5 = 절반)
// 같은 데이터면 같은 결과가 나오게 (시험·다시 보기용) 고정 씨앗 난수
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const hash = str => { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const std = (a, m = mean(a)) => Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1));

// 앱의 기본 손절·목표 (risk.sizePlan 과 같은 규칙, 계획가가 없을 때)
export function defaultPlan(atrPct, rtPct) {
  const stopPct = clamp(1.5 * atrPct, Math.max(0.6, atrPct || 0), 5);
  const targetPct = Math.max(stopPct * 1.5, rtPct * 3);
  return { stopPct, targetPct };
}

// 봉마다 직전 종가 대비 로그 변화 [시가, 고가, 저가, 종가]
export function barMoves(cs) {
  const out = [];
  for (let i = 1; i < cs.length; i++) {
    const pc = cs[i - 1].close;
    if (!(pc > 0) || !(cs[i].close > 0)) continue;
    const o = cs[i].open > 0 ? cs[i].open : pc;
    out.push([Math.log(o / pc), Math.log(cs[i].high / pc), Math.log(cs[i].low / pc), Math.log(cs[i].close / pc)]);
  }
  return out;
}

// 한 경로를 앱의 실제 매도 규칙(risk.checkExit)대로 따라가기. 돌려주는 pct 는 수수료 빼기 전 %.
//  partial: 목표가에서 먼저 팔 비율(0~1, 0이나 1이면 전량), timeBars: 시간 손절 봉 수(0=끔)
export function walk(steps, { stopPct, targetPct, rtPct = 0, partial = 0, timeBars = 0 }) {
  const ln = Math.log;
  let lp = 0, stop = ln(1 - stopPct / 100), half = false, got = 0, peak = 0, raised = false;
  const tgt = ln(1 + targetPct / 100), oneR = ln(1 + stopPct / 100), halfR = ln(1 + stopPct / 200), be = ln(1 + rtPct / 100);
  const trail = ln(1 - clamp(stopPct, 0.8, 3) / 100);
  const split = partial > 0 && partial < 1;
  const done = (x, out) => ({ out: half ? 'partial' : out, pct: got + (half ? 1 - partial : 1) * (Math.exp(x) - 1) * 100, hit: half });
  for (let i = 0; i < steps.length; i++) {
    const [o, h, l, c] = steps[i];
    const O = lp + o, H = Math.max(lp + h, O, lp + c), L = Math.min(lp + l, O, lp + c), C = lp + c;
    if (O <= stop) return done(O, raised ? 'breakeven' : 'stop');            // 갭 하락: 시가에 팔림
    if (L <= stop) return done(stop, raised ? 'breakeven' : 'stop');          // 손절 먼저 (보수적)
    if (!half) {
      if (H >= tgt) {
        const fill = Math.max(tgt, O);
        if (!split) return { out: 'target', pct: (Math.exp(fill) - 1) * 100, hit: true };
        got = partial * (Math.exp(fill) - 1) * 100; half = true; peak = H;
        stop = Math.max(stop, be, peak + trail); raised = true;
      } else if (H >= oneR && stop < be) { stop = be; raised = true; }       // +1R: 손절선을 본전으로
      if (!half && timeBars && i + 1 >= timeBars && C < halfR) return done(C, 'time'); // 시간 손절
    } else { peak = Math.max(peak, H); stop = Math.max(stop, peak + trail); } // 최고가 추적
    lp = C;
  }
  return done(lp, 'cutoff'); // 반납 전 정리
}

// 추세·변동성 보정한 봉 움직임
export function prepMoves(c15, { lookback = 192, longDrift = null, shrink = DRIFT_SHRINK, recent = 16 } = {}) {
  const moves = barMoves(c15.slice(-lookback - 1));
  if (moves.length < 16) return null;
  const cr = moves.map(m => m[3]);
  const mu = mean(cr), sd = std(cr, mu) || 1e-9;
  const sdNow = moves.length > recent ? std(cr.slice(-recent), mu) : sd;
  const volScale = clamp(Math.sqrt(0.5 * sdNow ** 2 + 0.5 * sd ** 2) / sd, 0.6, 1.8);
  const drift = shrink * (longDrift == null ? mu : 0.5 * mu + 0.5 * longDrift);
  const T = x => (x - mu) * volScale + drift;
  const adj = moves.map(([o, h, l, c]) => { const O = o * volScale, C = T(c); return [O, Math.max(T(h), O, C), Math.min(T(l), O, C), C]; });
  return { moves: adj, mu, drift, volScale, sd };
}

// 60분봉 → 15분봉 1개당 평균 로그 변화 (5일 추세)
export function longDriftOf(c60) {
  if (!c60 || c60.length < 24) return null;
  const a = c60.at(0).close, b = c60.at(-1).close;
  return a > 0 && b > 0 ? Math.log(b / a) / ((c60.length - 1) * 4) : null;
}

export function monteCarlo(c15, { stopPct, targetPct, rtPct, bars, paths = 10000, block = 4, lookback = 192, partial = 0, timeBars = 0, longDrift = null, shrink = DRIFT_SHRINK }) {
  const prep = prepMoves(c15, { lookback, longDrift, shrink });
  if (!prep || prep.moves.length < block * 4) return null;
  const { moves } = prep;
  const cs = c15.at(-1);
  const rand = rng(hash(`${cs.t}|${cs.close}|${paths}|${bars}|${shrink}`));
  let win = 0, tgt = 0, stp = 0, sum = 0, sum2 = 0;
  const outs = new Float64Array(paths);
  const steps = new Array(bars);
  for (let p = 0; p < paths; p++) {
    let n = 0;
    while (n < bars) { const s = Math.floor(rand() * (moves.length - block + 1)); for (let k = 0; k < block && n < bars; k++) steps[n++] = moves[s + k]; }
    const r = walk(steps, { stopPct, targetPct, rtPct, partial, timeBars });
    const net = r.pct - rtPct;
    outs[p] = net; sum += net; sum2 += net * net;
    if (net > 0) win++;
    if (r.hit) tgt++; else if (r.out === 'stop') stp++;
  }
  outs.sort();
  const ev = sum / paths, se = Math.sqrt(Math.max(0, sum2 / paths - ev * ev) / paths);
  return {
    paths, bars,
    pTarget: +(tgt / paths * 100).toFixed(1), pStop: +(stp / paths * 100).toFixed(1), pWin: +(win / paths * 100).toFixed(1),
    ev: +ev.toFixed(3), se: +se.toFixed(3), p10: +outs[Math.floor(paths * 0.1)].toFixed(2), p90: +outs[Math.floor(paths * 0.9)].toFixed(2),
    driftPct48h: +(prep.drift * 192 * 100).toFixed(2), volScale: +prep.volScale.toFixed(2),
  };
}

// 지금과 같은 신호였던 과거 시점에 샀다면? (같은 매도 규칙, 실제 봉 그대로)
export function analogs(c15, { stopPct, targetPct, rtPct, bars, partial = 0, timeBars = 0 }) {
  const ind = upstreamIndicators(c15).columns;
  const e20 = ind.ema_20, e50 = ind.ema_50, rsi = ind.rsi_14;
  const sig = i => {
    if (e20[i] == null || e50[i] == null || rsi[i] == null || i < 4) return null;
    return { above: c15[i].close > e20[i], cross: e20[i] > e50[i], rsi: rsi[i], up1h: c15[i].close > c15[i - 4].close };
  };
  const now = sig(c15.length - 1);
  if (!now) return { n: 0, win: 0, ev: 0, winRate: null };
  const moves = [null, ...barMoves(c15)]; // moves[k] = k번째 봉 (직전 종가 대비)
  let n = 0, win = 0, sum = 0;
  for (let i = 50; i < c15.length - 1 - bars; i++) {
    const s = sig(i);
    if (!s || s.above !== now.above || s.cross !== now.cross || s.up1h !== now.up1h || Math.abs(s.rsi - now.rsi) > 10) continue;
    const steps = moves.slice(i + 1, i + 1 + bars);
    if (steps.length < bars || steps.some(x => !x)) continue;
    const net = walk(steps, { stopPct, targetPct, rtPct, partial, timeBars }).pct - rtPct;
    n++; sum += net; if (net > 0) win++;
    i += 2; // 거의 같은 시점을 여러 번 세지 않게
  }
  return { n, win, ev: n ? +(sum / n).toFixed(3) : 0, winRate: n ? Math.round(win / n * 100) : null };
}

// 코인 하나 판정. pass: 회의를 열 만한가
// spreadPct: 그 코인의 실제 1호가 차이(%). 살 때 매도1호가, 팔 때 매수1호가라 왕복에 한 번 통째로 냄
export function simCoin(c15, f, cfg, minutesLeft, c60 = null, spreadPct = 0) {
  const rtPct = cfg.feePct * 2 + cfg.slippagePct * 2 + Math.max(0, spreadPct || 0);
  const { stopPct, targetPct } = defaultPlan(f.atrPct || 1, rtPct);
  // 보유 시간: 반납 전 정리까지 (최대 8시간). 시간 손절은 따로 적용
  const holdMin = clamp((minutesLeft ?? 240) - (cfg.schedule?.flattenMin ?? 10), 30, 480);
  const bars = Math.max(2, Math.floor(holdMin / 15));
  const partial = (cfg.partialTakePct ?? 50) / 100;
  const timeBars = cfg.timeStopMin > 0 ? Math.round(cfg.timeStopMin / 15) : 0;
  const opt = { stopPct, targetPct, rtPct, bars, partial, timeBars };
  const mc = c15.length >= 60 ? monteCarlo(c15, { ...opt, paths: cfg.simPaths || 10000, longDrift: longDriftOf(c60) }) : null;
  if (!mc) return { pass: false, why: '차트가 짧아 시뮬 불가', stopPct, targetPct, bars };
  const an = analogs(c15, opt);
  const minWin = cfg.simMinWin ?? 50;
  const reasons = [];
  if (mc.ev - 2 * mc.se <= 0) reasons.push(`기대 수익 ${mc.ev}% (수수료 빼면 남는 게 없음)`);
  if (mc.pWin < minWin) reasons.push(`승률 ${mc.pWin}% < ${minWin}%`);
  if (an.n >= 5 && an.ev <= 0) reasons.push(`과거 비슷한 ${an.n}번 평균 ${an.ev}%`);
  return { pass: !reasons.length, why: reasons.join(', '), mc, an, stopPct: +stopPct.toFixed(2), targetPct: +targetPct.toFixed(2), bars };
}
