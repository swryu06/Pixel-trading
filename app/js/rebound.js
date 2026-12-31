// 🧪 반등 전략 테스트 (실제 매매 안 함)
// 급락 뒤 과하게 떨어진 코인이 반등하는 순간을 사서 짧게 먹고 나오는 전략을
// 최근 며칠치 실제 15분봉에 돌려 봅니다. 규칙은 데이터를 보기 전에 고정했고(과최적화 방지),
// 같은 손절·목표·시간 손절로 "아무 때나 샀을 때"와 비교합니다.
import { windows } from './schedule.js';
import { roundTripPct } from './risk.js';
import { isStable } from './market.js';

// 고정 규칙
export const RULES = {
  rsiMax: 30,          // 15분봉 RSI(14)가 이 이하 (과매도)
  dropLookback: 32,    // 최근 8시간 최고가 대비
  dropMinPct: 3,       // 최소 3% 이상 빠졌고
  dropAtrMult: 3,      // ATR의 3배 이상 빠졌고
  volMult: 1.5,        // 거래대금이 최근 20봉 평균의 1.5배 이상
  stopAtr: 1.2,        // 손절 = ATR × 1.2 (0.8~3%)
  targetR: 1.5,        // 목표 = 손절폭 × 1.5 (수수료 3배 이상)
  maxBars: 8,          // 2시간 안에 결판 안 나면 정리
};

const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);

// Wilder RSI / ATR, EMA 없이 단순 이동평균 거래대금
export function indicators(c, n = 14) {
  const L = c.length, rsi = Array(L).fill(null), atr = Array(L).fill(null);
  let g = 0, l = 0, tr = 0;
  for (let i = 1; i < L; i++) {
    const d = c[i].close - c[i - 1].close;
    const t = Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close));
    if (i <= n) { g += Math.max(d, 0) / n; l += Math.max(-d, 0) / n; tr += t / n; }
    else { g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; tr = (tr * (n - 1) + t) / n; }
    if (i >= n) { rsi[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); atr[i] = tr; }
  }
  return { rsi, atr };
}

// 봉 시작 시각(KST 문자열) → 이 봉에 진입해도 되는지 (근무 시간 안 + 신규 진입 금지 전)
export function entryAllowed(sched, tKst) {
  const date = tKst.slice(0, 10), min = +tKst.slice(11, 13) * 60 + +tKst.slice(14, 16);
  const dow = new Date(date + 'T00:00:00Z').getUTCDay();
  const ws = windows(sched, { date, min, weekend: dow === 0 || dow === 6 });
  const w = ws.find(x => min >= x.s && min < x.e);
  return w ? { ok: w.e - min > sched.noEntryMin, cutoffMin: w.e - sched.flattenMin, date } : { ok: false };
}

// i 번째 봉이 끝났을 때 신호가 났나
export function signalAt(c, ind, i, R = RULES) {
  if (i < Math.max(R.dropLookback, 20) || ind.rsi[i] == null) return false;
  const k = c[i], atrPct = ind.atr[i] / k.close * 100;
  const hi = Math.max(...c.slice(i - R.dropLookback, i).map(x => x.high));
  const drop = (hi - k.close) / hi * 100;
  const v20 = avg(c.slice(i - 20, i).map(x => x.value));
  return ind.rsi[i] <= R.rsiMax && drop >= Math.max(R.dropMinPct, R.dropAtrMult * atrPct)
    && k.close > k.open && k.close >= k.low + 0.5 * (k.high - k.low) && k.value >= R.volMult * v20;
}

// i+1 봉 시가에 사서 규칙대로 팔면 몇 % (수수료 뺀 값)
export function tradeFrom(c, ind, i, cfg, sched, R = RULES) {
  const e = c[i + 1]; if (!e) return null;
  let cut = Infinity;
  if (sched) { const a = entryAllowed(sched, e.t); if (!a.ok) return null; cut = a.cutoffMin; }
  const entry = e.open, atrPct = ind.atr[i] / c[i].close * 100;
  const stopPct = Math.min(3, Math.max(0.8, R.stopAtr * atrPct));
  const rt = roundTripPct(cfg);
  const tgtPct = Math.max(R.targetR * stopPct, rt * 3);
  const stop = entry * (1 - stopPct / 100), target = entry * (1 + tgtPct / 100);
  let exit = null, why = '', j = i + 1;
  for (; j < c.length && j <= i + R.maxBars; j++) {
    const k = c[j];
    if (sched && k.t.slice(0, 10) === e.t.slice(0, 10) && +k.t.slice(11, 13) * 60 + +k.t.slice(14, 16) >= cut) { exit = k.open; why = 'cutoff'; break; }
    if (j > i + 1 && k.open <= stop) { exit = k.open; why = 'stop'; break; }        // 갭 하락
    if (k.low <= stop) { exit = stop; why = 'stop'; break; }                          // 같은 봉이면 손절 먼저 (보수적)
    if (k.high >= target) { exit = target; why = 'target'; break; }
  }
  if (exit == null) { const k = c[Math.min(j, c.length) - 1]; if (j >= c.length) return null; exit = k.close; why = 'time'; }
  return { t: e.t, entry, exit, why, bars: j - i, pct: +((exit / entry - 1) * 100 - rt).toFixed(3), next: j };
}

// 한 코인 전체 기간: 신호 거래 + 비교용(아무 봉에서나 4봉 간격으로 산 경우)
export function backtestCoin(c, cfg, sched, R = RULES) {
  const ind = indicators(c), trades = [], base = [];
  for (let i = 0; i < c.length - 1; i++) {
    if (signalAt(c, ind, i, R)) { const t = tradeFrom(c, ind, i, cfg, sched, R); if (t) { trades.push(t); i = t.next - 1; } }
  }
  for (let i = 40; i < c.length - 1; i += 4) { if (ind.atr[i] == null) continue; const t = tradeFrom(c, ind, i, cfg, sched, R); if (t) base.push(t.pct); }
  return { trades, base };
}

export function summarize(all, base) {
  const n = all.length, pcts = all.map(t => t.pct);
  const sorted = all.slice().sort((a, b) => a.t.localeCompare(b.t));
  const half = Math.floor(n / 2);
  let eq = 0, peak = 0, dd = 0;
  for (const t of sorted) { eq += t.pct; peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak); }
  const r = x => +x.toFixed(2);
  const s = {
    n, winRate: n ? Math.round(pcts.filter(x => x > 0).length / n * 100) : 0,
    avgPct: r(avg(pcts)), sumPct: r(pcts.reduce((a, b) => a + b, 0)), maxDDPct: r(dd),
    firstAvg: r(avg(sorted.slice(0, half).map(t => t.pct))), secondAvg: r(avg(sorted.slice(half).map(t => t.pct))),
    baseN: base.length, baseAvg: r(avg(base)),
    why: Object.fromEntries(['target', 'stop', 'time', 'cutoff'].map(w => [w, all.filter(t => t.why === w).length])),
  };
  s.verdict = n < 15 ? 'few' : s.avgPct > 0 && s.firstAvg > 0 && s.secondAvg > 0 && s.avgPct > s.baseAvg ? 'promising' : 'no';
  return s;
}

// 15분봉 pages×200개 (오래된 → 최신). 빗썸 to 파라미터로 과거로 넘김
export async function history(api, market, pages = 5, pause = ms => new Promise(r => setTimeout(r, ms))) {
  const seen = new Map(); let to;
  for (let p = 0; p < pages; p++) {
    let raw;
    try { raw = await api._do('GET', '/v1/candles/minutes/15', { params: { market, count: 200, ...(to ? { to } : {}) } }); }
    catch (e) { if (!to) throw e; break; } // 과거 페이지만 실패하면 받은 데까지로 테스트 (기간은 결과에 표시)
    if (!raw?.length) break;
    for (const k of raw) seen.set(k.candle_date_time_kst, { t: k.candle_date_time_kst, open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price, volume: +k.candle_acc_trade_volume, value: +k.candle_acc_trade_price });
    const oldest = raw[raw.length - 1].candle_date_time_utc;
    if (!oldest || oldest === to?.replace(' ', 'T')) break;
    to = oldest.replace('T', ' ');
    await pause(120);
  }
  return [...seen.values()].sort((a, b) => a.t.localeCompare(b.t));
}

// 거래대금 상위 코인들로 테스트. onProgress(i, n, name)
export async function runReboundTest(api, cfg, { coins = 15, pages = 5, onProgress = () => {} } = {}) {
  const mk = (await api.markets()).filter(m => m.market.startsWith('KRW-') && !isStable(m.market));
  const names = Object.fromEntries(mk.map(m => [m.market, m.korean_name]));
  const tk = []; // 한 번에 다 요청하면 주소가 너무 길어 빗썸이 414로 거절 → 100개씩
  for (let i = 0; i < mk.length; i += 100) tk.push(...await api.ticker(mk.slice(i, i + 100).map(m => m.market)));
  const top = tk.sort((a, b) => b.acc_trade_price_24h - a.acc_trade_price_24h).slice(0, coins).map(t => t.market);
  const win = [], day = [], baseW = [], baseD = [], byCoin = [];
  let from = '', to = '';
  for (let i = 0; i < top.length; i++) {
    onProgress(i, top.length, names[top[i]] || top[i]);
    const c = await history(api, top[i], pages);
    if (c.length < 100) continue;
    if (!from || c[0].t < from) from = c[0].t; if (c[c.length - 1].t > to) to = c[c.length - 1].t;
    const a = backtestCoin(c, cfg, cfg.schedule), b = backtestCoin(c, cfg, null);
    win.push(...a.trades.map(t => ({ ...t, market: top[i] }))); baseW.push(...a.base);
    day.push(...b.trades.map(t => ({ ...t, market: top[i] }))); baseD.push(...b.base);
    byCoin.push({ market: top[i], name: names[top[i]] || top[i], n: b.trades.length, avgPct: +avg(b.trades.map(t => t.pct)).toFixed(2) });
  }
  return { at: Date.now(), from, to, coins: top.length, rules: RULES, inHours: summarize(win, baseW), allDay: summarize(day, baseD), byCoin: byCoin.filter(x => x.n).sort((a, b) => b.n - a.n), recent: win.slice(-8) };
}
