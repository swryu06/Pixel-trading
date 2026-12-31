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
// ⚡ 스캘핑 규칙 (보유 스타일 '20분 스캘핑'): 5분봉으로 시뮬, 20분에 점검, 최대 60분
//  점검 때 수익이 keepPct 이상이면 손절선을 수익 쪽으로 바짝 따라 올리며 계속 들고, 아니면 정리
//  (성적표: +0.3% 미달로 일찍 판 거래가 판 뒤 더 오른 경우가 많아 keepPct 0 → 손실일 때만 정리)
export const SCALP = { barMin: 5, checkMin: 20, maxMin: 60, keepPct: 0, stopMin: 0.5, stopMax: 1.2, targetMult: 1.7, targetMax: 2.5, waitMin: 30, chasePct: 0.5, everyMin: 15, minHoldMin: 25 };
export const isScalp = cfg => cfg?.style === 'scalp';
// 점검을 통과한 뒤 최고가에서 이만큼(%) 빠지면 팖
export const scalpTrail = stopPct => clamp(stopPct / 2, 0.3, 0.8);
export function scalpPlan(atr5Pct, rtPct) {
  const stopPct = clamp(1.5 * (atr5Pct || 0.4), SCALP.stopMin, SCALP.stopMax);
  return { stopPct, targetPct: Math.max(stopPct * SCALP.targetMult, rtPct * 3) };
}
// 봉 배열의 ATR(14) % (단순 평균)
export function atrPctOf(cs, n = 14) {
  if (!cs || cs.length < n + 1) return null;
  let s = 0;
  for (let i = cs.length - n; i < cs.length; i++) { const pc = cs[i - 1].close; s += Math.max(cs[i].high - cs[i].low, Math.abs(cs[i].high - pc), Math.abs(cs[i].low - pc)); }
  const px = cs.at(-1).close;
  return px > 0 ? +(s / n / px * 100).toFixed(3) : null;
}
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
//  스캘핑: checkBar(점검 봉) · keepPct(점검 때 이만큼 수익이면 계속) · trailPct(점검 뒤 최고가 추적 폭)
export function walk(steps, { stopPct, targetPct, rtPct = 0, partial = 0, timeBars = 0, checkBar = 0, keepPct = 0, trailPct = 0 }) {
  const ln = Math.log;
  let lp = 0, stop = ln(1 - stopPct / 100), half = false, got = 0, peak = 0, raised = false, checked = false;
  const keep = ln(1 + keepPct / 100), strail = ln(1 - trailPct / 100);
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
      if (checkBar && checked) { peak = Math.max(peak, H); stop = Math.max(stop, peak + strail); }    // 점검 통과 뒤 최고가 추적
      else if (checkBar && i + 1 >= checkBar) {                                                       // ⚡ 20분 점검
        if (C < keep) return done(C, 'time');
        checked = true; peak = C; stop = Math.max(stop, C >= be ? be : stop, peak + strail); raised = true; // 비용 전이면 본전선은 아직 안 걸음 (걸면 바로 팔림)
      }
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
export function longDriftOf(c60, perHour = 4) {
  if (!c60 || c60.length < 24) return null;
  const a = c60.at(0).close, b = c60.at(-1).close;
  return a > 0 && b > 0 ? Math.log(b / a) / ((c60.length - 1) * perHour) : null;
}

export function monteCarlo(c15, { stopPct, targetPct, rtPct, bars, paths = 10000, block = 4, lookback = 192, partial = 0, timeBars = 0, checkBar = 0, keepPct = 0, trailPct = 0, longDrift = null, shrink = DRIFT_SHRINK }) {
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
    const r = walk(steps, { stopPct, targetPct, rtPct, partial, timeBars, checkBar, keepPct, trailPct });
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
export function analogs(c15, { stopPct, targetPct, rtPct, bars, partial = 0, timeBars = 0, checkBar = 0, keepPct = 0, trailPct = 0 }) {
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
    const net = walk(steps, { stopPct, targetPct, rtPct, partial, timeBars, checkBar, keepPct, trailPct }).pct - rtPct;
    n++; sum += net; if (net > 0) win++;
    i += 2; // 거의 같은 시점을 여러 번 세지 않게
  }
  return { n, win, ev: n ? +(sum / n).toFixed(3) : 0, winRate: n ? Math.round(win / n * 100) : null };
}

// 코인 하나 판정. pass: 회의를 열 만한가
// spreadPct: 그 코인의 실제 1호가 차이(%). 살 때 매도1호가, 팔 때 매수1호가라 왕복에 한 번 통째로 냄
export function simCoin(c15, f, cfg, minutesLeft, c60 = null, spreadPct = 0, c5 = null) {
  const rtPct = cfg.feePct * 2 + cfg.slippagePct * 2 + Math.max(0, spreadPct || 0);
  if (isScalp(cfg)) return simScalp(c5, cfg, minutesLeft, c60, rtPct);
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

// ⚡ 스캘핑 시뮬: 5분봉 움직임으로 앞으로 최대 60분, 20분 점검 규칙과 전량 익절(목표가)·본전 올림·추적까지 그대로
export function simScalp(c5, cfg, minutesLeft, c60, rtPct) {
  const atr5 = atrPctOf(c5) || 0.4;
  const { stopPct, targetPct } = scalpPlan(atr5, rtPct);
  const room = (minutesLeft ?? 240) - (cfg.schedule?.flattenMin ?? 10);
  const bars = Math.floor(clamp(room, SCALP.checkMin, SCALP.maxMin) / SCALP.barMin);
  const opt = { stopPct, targetPct, rtPct, bars, checkBar: SCALP.checkMin / SCALP.barMin, keepPct: SCALP.keepPct, trailPct: scalpTrail(stopPct) };
  const base = { stopPct: +stopPct.toFixed(2), targetPct: +targetPct.toFixed(2), bars, barMin: SCALP.barMin, scalp: true, atr5 };
  const mc = c5?.length >= 60 ? monteCarlo(c5, { ...opt, paths: cfg.simPaths || 10000, block: 3, longDrift: longDriftOf(c60, 60 / SCALP.barMin) }) : null;
  if (!mc) return { pass: false, why: '5분봉 차트가 짧아 시뮬 불가', ...base };
  const an = analogs(c5, opt);
  const minWin = cfg.simMinWin ?? 50;
  const reasons = [];
  if (mc.ev - 2 * mc.se <= 0) reasons.push(`기대 수익 ${mc.ev}% (수수료 빼면 남는 게 없음)`);
  if (mc.pWin < minWin) reasons.push(`승률 ${mc.pWin}% < ${minWin}%`);
  if (an.n >= 5 && an.ev <= 0) reasons.push(`과거 비슷한 ${an.n}번 평균 ${an.ev}%`);
  return { pass: !reasons.length, why: reasons.join(', '), mc, an, ...base };
}

// ── ⚡ 스캘핑 시완 (2026-12): 방향은 맞히려 하지 않고, 실제로 지난 봉에서 일어난 일만 셉니다 ──
// 봉: normCandles 꼴 [{t, open, high, low, close, value}] 오래된 → 최신. 마지막 봉은 진행 중일 수 있음
export const BOX = { bars: 12, volBars: 20, volX: 1.5, maxUpPct: 1, holdBars: 6 }; // 1시간 박스(5분봉 12개) · 거래대금 20봉 평균의 1.5배 · 1% 넘게 지나쳤으면 늦음 · 30분 뒤 성적
export const WEATHER = { bars: 12, cloud: 0.5, storm: 0.8, mult: { clear: 1, cloudy: 0.75, storm: 0.5 }, word: { clear: '맑음', cloudy: '흐림', storm: '폭풍' } };
export const HOT_MULT = 0.5; // 24시간 상위가 아닌데 최근 1시간 돈이 몰려 들어온 코인은 절반 크기
export const STOPS = [0.5, 0.7, 0.9, 1.2];
export const NOISE = { bars: 4, okPct: 35 };
// 🎯 흔들림 보정: 실제 채점에서 예측이 꾸준히 높거나 낮으면 그 비율(0.5~1.2배)을 곱해서 추천 손절을 고름 (journal.noiseFactor) // 20분 안에 그냥 흔들림으로 손절에 걸릴 확률이 이 이하인 가장 좁은 손절을 추천

// ① 손절·목표 거리표: 지난 봉의 모든 시점에서 샀다면, 손절 s% / 목표 t% 중 무엇에 먼저 닿았나 (60분 안, 같은 봉이면 손절 먼저)
export function stopMap(bars, rtPct, { holdBars = SCALP.maxMin / SCALP.barMin, noiseX = 1 } = {}) {
  const done = (bars || []).slice(0, -1); // 진행 중인 마지막 봉 빼고
  if (done.length < holdBars + 30) return null;
  const rows = STOPS.map(s => {
    const t = +Math.min(Math.max(s * SCALP.targetMult, rtPct * 3), Math.max(SCALP.targetMax, s * SCALP.targetMult)).toFixed(2);
    let n = 0, win = 0, loss = 0, noise = 0, sum = 0;
    for (let i = 0; i + holdBars < done.length; i++) {
      const e = done[i].close, lo = e * (1 - s / 100), hi = e * (1 + t / 100);
      let r = null;
      for (let j = i + 1; j <= i + holdBars; j++) {
        if (done[j].low <= lo) { r = -s; loss++; if (j - i <= NOISE.bars) noise++; break; }
        if (done[j].high >= hi) { r = t; win++; break; }
      }
      if (r == null) r = (done[i + holdBars].close / e - 1) * 100;
      sum += r - rtPct; n++;
    }
    const raw = noise / n * 100;
    return { stop: s, target: t, n, pWin: Math.round(win / n * 100), pLoss: Math.round(loss / n * 100), pNoise20: Math.round(Math.min(100, raw * noiseX)), pNoiseRaw: Math.round(raw), ev: +(sum / n).toFixed(3) };
  });
  const pick = rows.find(r => r.pNoise20 <= NOISE.okPct);
  return { rows, recommend: pick ? pick.stop : null, hours: +(done.length * SCALP.barMin / 60).toFixed(1), note: pick ? '' : `손절 ${STOPS.at(-1)}%여도 20분 안에 흔들림으로 걸릴 확률이 ${rows.at(-1).pNoise20}%로 높음` };
}

// ② 박스 돌파 지금: 1시간 박스 상단을 넘었고 거래대금이 평소의 1.5배 이상, 1% 넘게 지나치지 않음
export function boxOf(bars) {
  const done = (bars || []).slice(0, -1);
  if (done.length < BOX.volBars + 1) return null;
  const box = done.slice(-BOX.bars), prev = done.slice(-BOX.volBars - 1, -1);
  const avgV = mean(prev.map(b => b.value || 0));
  return { hi: Math.max(...box.map(b => b.high)), lo: Math.min(...box.map(b => b.low)), avgV, lastV: done.at(-1).value || 0, nowV: bars.at(-1).value || 0 };
}
export function breakoutNow(bars, px) {
  const b = boxOf(bars);
  if (!b || !(px > 0) || !(b.avgV > 0)) return null;
  const upPct = +((px / b.hi - 1) * 100).toFixed(2);
  const volX = +(Math.max(b.lastV, b.nowV) / b.avgV).toFixed(1);
  if (upPct <= 0 || volX < BOX.volX) return null;
  return { boxHi: b.hi, boxLo: b.lo, upPct, volX, widthPct: +((b.hi / b.lo - 1) * 100).toFixed(2), late: upPct > BOX.maxUpPct };
}

// ③ 박스 돌파 성적: 여러 코인의 지난 봉에서 같은 신호(종가가 박스 위 + 거래대금 1.5배, 막 넘은 봉)가 나온 뒤
// 다음 봉 시가에 샀다면 30분 뒤 종가로 얼마였나 (왕복 비용 뺌). 같은 코인은 30분 안에 다시 세지 않음
// 마감된 봉 i 가 막 박스(앞 12봉 최고가)를 종가로 넘었고 거래대금이 앞 20봉 평균의 1.5배 이상인가 (성적·차트 표시가 같은 규칙)
export function boFired(done, i) {
  if (i < BOX.volBars + 1 || i >= done.length) return false;
  const box = done.slice(i - BOX.bars, i), prev = done.slice(i - BOX.volBars, i);
  const hi = Math.max(...box.map(b => b.high)), avgV = mean(prev.map(b => b.value || 0));
  const wasAbove = done[i - 1].close > Math.max(...done.slice(i - 1 - BOX.bars, i - 1).map(b => b.high));
  return done[i].close > hi && !wasAbove && avgV > 0 && done[i].value >= BOX.volX * avgV;
}
// 봉마다 박스 상단·하단 (그 봉 앞 12봉의 최고가·최저가, 앞쪽은 null) → 차트의 박스 채널 선
export function boxLines(bars) {
  return (bars || []).map((_, i) => {
    if (i < BOX.bars) return null;
    const w = bars.slice(i - BOX.bars, i);
    return { hi: Math.max(...w.map(b => b.high)), lo: Math.min(...w.map(b => b.low)) };
  });
}
export function breakoutStats(seriesList, rtPct) {
  const rets = [];
  for (const bars of seriesList || []) {
    const done = (bars || []).slice(0, -1);
    for (let i = BOX.volBars + 1; i + 1 + BOX.holdBars < done.length; i++) {
      if (!boFired(done, i)) continue;
      const e = done[i + 1].open;
      rets.push((done[i + 1 + BOX.holdBars].close / e - 1) * 100 - rtPct);
      i += BOX.holdBars;
    }
  }
  const n = rets.length;
  return { n, avg: n ? +(mean(rets)).toFixed(3) : null, winRate: n ? Math.round(rets.filter(r => r > 0).length / n * 100) : null, enough: n >= 10 };
}

// ⑤ 스퀴즈 해제 (LazyBear Squeeze Momentum 규칙): 볼린저밴드(20, 2)가 켈트너 채널(20, 1.5×평균 TR) 안으로
// 쪼그라들었다가(에너지 압축) 밖으로 풀린 봉 + 모멘텀(종가 − 20봉 중심선의 선형회귀값) 양수 → 상승 확장 시작
// 마감된 봉만 봄. 최근 3봉(15분) 안에 풀렸고 지금 모멘텀도 양수일 때만 신호. 압축이 2봉 이상 이어졌어야 함
export const SQZ = { len: 20, bbK: 2, kcK: 1.5, minOn: 2, look: 3, holdBars: 6, minN: 10, pts: 0.5, rank: 3 };
function linregLast(ys) { // 길이 n 값의 선형회귀선 마지막 점 (Pine linreg(src, n, 0))
  const n = ys.length, mx = (n - 1) / 2, my = mean(ys);
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (i - mx) * (ys[i] - my); sxx += (i - mx) ** 2; }
  return my + (sxx ? sxy / sxx : 0) * (n - 1 - mx);
}
// 봉마다 { on: 압축 중, mom: 모멘텀 } (계산 못 하는 앞쪽은 null)
export function squeezeSeries(done, K = SQZ) {
  const L = K.len, out = new Array(done.length).fill(null), d = [];
  for (let i = 0; i < done.length; i++) {
    if (i >= L - 1) {
      const w = done.slice(i - L + 1, i + 1), cl = w.map(b => b.close), m = mean(cl), sd = Math.sqrt(cl.reduce((s, x) => s + (x - m) ** 2, 0) / L);
      const tr = w.map((b, k) => { const pc = k ? w[k - 1].close : (i - L >= 0 ? done[i - L].close : b.open); return Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); });
      const rng = mean(tr), hi = Math.max(...w.map(b => b.high)), lo = Math.min(...w.map(b => b.low));
      d.push(done[i].close - ((hi + lo) / 2 + m) / 2);
      const on = m - K.bbK * sd > m - K.kcK * rng && m + K.bbK * sd < m + K.kcK * rng;
      out[i] = { on, mom: d.length >= L ? linregLast(d.slice(-L)) : null };
    }
  }
  return out;
}
// 봉 i 에서 막 풀렸나: i−1 까지 minOn 봉 연속 압축, i 는 해제, 모멘텀 양수
export const sqzFired = (ss, i, K = SQZ) => {
  const x = ss[i]; if (!x || x.on || !(x.mom > 0)) return 0;
  let k = 0; while (i - 1 - k >= 0 && ss[i - 1 - k]?.on) k++;
  return k >= K.minOn ? k : 0;
};
export function squeezeNow(bars, K = SQZ) {
  const done = (bars || []).slice(0, -1);
  if (done.length < K.len * 2 + K.minOn) return null;
  const ss = squeezeSeries(done.slice(-(K.len * 3 + K.look + K.minOn + 40)), K), last = ss.length - 1, now = ss[last];
  if (!now) return null;
  for (let a = 0; a < K.look; a++) {
    const on = sqzFired(ss, last - a, K);
    if (on && now.mom > 0) return { fired: true, agoBars: a, onBars: on, mom: +now.mom.toPrecision(4), up: ss[last - 1]?.mom != null ? now.mom > ss[last - 1].mom : null };
  }
  return now.on ? { fired: false, on: true } : null;
}
// 스퀴즈 성적: 여러 코인의 지난 봉에서 해제 봉이 나온 뒤 다음 봉 시가에 샀다면 30분 뒤 종가 (왕복 비용 뺌)
export function squeezeStats(seriesList, rtPct, K = SQZ) {
  const rets = [];
  for (const bars of seriesList || []) {
    const done = (bars || []).slice(0, -1), ss = squeezeSeries(done, K);
    for (let i = 0; i + 1 + K.holdBars < done.length; i++) {
      if (!sqzFired(ss, i, K)) continue;
      rets.push((done[i + 1 + K.holdBars].close / done[i + 1].open - 1) * 100 - rtPct);
      i += K.holdBars;
    }
  }
  const n = rets.length;
  return { n, avg: n ? +mean(rets).toFixed(3) : null, winRate: n ? Math.round(rets.filter(r => r > 0).length / n * 100) : null, enough: n >= K.minN };
}
// 차트 표시용 지난 신호: 마감된 봉에서 스퀴즈 해제(sq) · 박스 돌파(bo)가 난 봉 번호 (성적 계산과 같은 규칙)
export function signalBars(done, K = SQZ) {
  const ss = squeezeSeries(done, K), out = [];
  for (let i = 0; i < done.length; i++) {
    if (sqzFired(ss, i, K)) out.push({ i, kind: 'sq' });
    if (boFired(done, i)) out.push({ i, kind: 'bo' });
  }
  return out;
}
// 점수판 가점: 지금 막 풀렸고(fired) 최근 성적이 충분히 쌓여 비용 빼고 플러스일 때만
export const squeezeGood = st => !!(st?.enough && st.avg > 0);
export const squeezeBonus = (sq, st, K = SQZ) => (sq?.fired && squeezeGood(st) ? K.pts : 0);

// ④ 변동성 날씨: 최근 1시간(5분봉 12개) 변동이 지난 봉 전체에서 몇 번째로 큰가 → 맑음(하위 50%) · 흐림 · 폭풍(상위 20%)
const volAt = (done, i) => { const r = []; for (let k = i - WEATHER.bars + 1; k <= i; k++) r.push(Math.log(done[k].close / done[k - 1].close)); return std(r, 0); };
export function weatherOf(bars) {
  const done = (bars || []).slice(0, -1);
  if (done.length < WEATHER.bars * 4) return null;
  const series = [];
  for (let i = WEATHER.bars; i < done.length; i++) series.push(volAt(done, i));
  const now = series.at(-1);
  const pct = series.filter(v => v < now).length / series.length;
  const tier = pct >= WEATHER.storm ? 'storm' : pct >= WEATHER.cloud ? 'cloudy' : 'clear';
  return { tier, word: WEATHER.word[tier], pctile: Math.round(pct * 100), mult: WEATHER.mult[tier], hours: +(done.length * SCALP.barMin / 60).toFixed(1) };
}
// 여러 묶음 봉을 시각으로 합침 (캐시해 둔 옛 봉 + 이번에 받은 최신 봉). 같은 시각이면 최신 것
export function mergeBars(...lists) {
  const m = new Map();
  for (const l of lists) for (const b of l || []) m.set(b.t, b);
  return [...m.values()].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
}

// 스캘핑 시완 한 코인 (관문 아님 — 회의에 참고 자료로만). bars = 합친 5분봉(최근 최대 약 3일)
export function simScalpRef(bars, rtPct, px, noiseX = 1) {
  const recent = (bars || []).slice(-200);
  const atr5 = atrPctOf(recent) || 0.4;
  const sm = stopMap(bars, rtPct, { noiseX });
  const base = scalpPlan(atr5, rtPct);
  // 손절: ATR 계획과 "흔들림에 잘 안 걸리는 가장 좁은 손절" 중 넓은 쪽 (상한 1.2%)
  const stopPct = +Math.min(SCALP.stopMax, Math.max(base.stopPct, sm?.recommend ?? base.stopPct)).toFixed(2);
  const targetPct = +Math.max(stopPct * SCALP.targetMult, rtPct * 3).toFixed(2);
  const box = boxOf(bars);
  return {
    ref: true, scalp: true, pass: true, barMin: SCALP.barMin, bars: SCALP.maxMin / SCALP.barMin, atr5, rtPct: +rtPct.toFixed(3),
    stopPct, targetPct, stopMap: sm, weather: weatherOf(bars), breakout: breakoutNow(bars, px), squeeze: squeezeNow(bars), boxHi: box?.hi ?? null,
  };
}
