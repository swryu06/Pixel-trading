// 지표 계산은 AI가 아니라 코드가 정확히 합니다. (TradingAgents의 '수치는 도구로 계산' 원칙)
export const last = a => a[a.length - 1];
export function ema(xs, n) {
  const k = 2 / (n + 1); const out = []; let e;
  xs.forEach((x, i) => { e = i === 0 ? x : x * k + e * (1 - k); out.push(e); });
  return out;
}
export function sma(xs, n) { return xs.map((_, i) => i < n - 1 ? NaN : xs.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n); }
export function rsi(closes, n = 14) {
  if (closes.length <= n) return NaN;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = closes[i] - closes[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  for (let i = n + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
  }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}
export function atr(c, n = 14) {
  if (c.length < 2) return NaN;
  const tr = c.slice(1).map((k, i) => Math.max(k.high - k.low, Math.abs(k.high - c[i].close), Math.abs(k.low - c[i].close)));
  if (tr.length < n) return tr.reduce((a, b) => a + b, 0) / tr.length;
  let a = tr.slice(0, n).reduce((x, y) => x + y, 0) / n;
  for (let i = n; i < tr.length; i++) a = (a * (n - 1) + tr[i]) / n;
  return a;
}
export function macd(closes) {
  const e26 = ema(closes, 26);
  const m = ema(closes, 12).map((x, i) => x - e26[i]);
  const sig = ema(m, 9);
  return { macd: last(m), signal: last(sig), hist: last(m) - last(sig), histPrev: m[m.length - 2] - sig[sig.length - 2] };
}
export function bollinger(closes, n = 20, k = 2) {
  const s = closes.slice(-n); const mean = s.reduce((a, b) => a + b, 0) / s.length;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length);
  const up = mean + k * sd, lo = mean - k * sd;
  return { mid: mean, up, lo, pctB: (last(closes) - lo) / (up - lo || 1), widthPct: (up - lo) / mean * 100 };
}
export function zscore(xs, n = 20) {
  const s = xs.slice(-n - 1, -1); if (s.length < 5) return 0;
  const m = s.reduce((a, b) => a + b, 0) / s.length; const sd = Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length) || 1;
  return (last(xs) - m) / sd;
}
const pct = (a, b) => (a / b - 1) * 100;
const r = (x, d = 2) => Number.isFinite(x) ? +x.toFixed(d) : null;

// 빗썸 캔들 → {open,high,low,close,volume,value,t}
export function normCandles(raw) {
  return raw.map(k => ({ t: k.candle_date_time_kst, open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price, volume: +k.candle_acc_trade_volume, value: +k.candle_acc_trade_price }));
}

// 15분봉 + 1시간봉 → 차트 수치 묶음
export function features(c15, c60) {
  const cl = c15.map(k => k.close), price = last(cl);
  const e20 = last(ema(cl, 20)), e50 = last(ema(cl, 50));
  const cl60 = c60.map(k => k.close); const t60 = last(ema(cl60, 20)), t60b = last(ema(cl60, 50));
  const a = atr(c15, 14); const bb = bollinger(cl); const m = macd(cl);
  const today = c15.slice(-Math.min(c15.length, 32)); // 최근 8시간 VWAP
  const vwap = today.reduce((s, k) => s + (k.high + k.low + k.close) / 3 * k.volume, 0) / (today.reduce((s, k) => s + k.volume, 0) || 1);
  const hi24 = Math.max(...c15.slice(-96).map(k => k.high)), lo24 = Math.min(...c15.slice(-96).map(k => k.low));
  return {
    price,
    ret1h: r(pct(price, cl[cl.length - 5])), ret4h: r(pct(price, cl[cl.length - 17])), ret24h: r(pct(price, cl[Math.max(0, cl.length - 97)])),
    ema20: r(e20, 4), ema50: r(e50, 4), aboveEma20: price > e20, ema20over50: e20 > e50,
    trend1h: t60 > t60b ? 'up' : 'down',
    rsi14: r(rsi(cl)), macdHist: r(m.hist, 6), macdTurn: m.hist > 0 && m.histPrev <= 0 ? 'golden' : m.hist < 0 && m.histPrev >= 0 ? 'dead' : 'none',
    bbPctB: r(bb.pctB), bbWidthPct: r(bb.widthPct),
    atr: r(a, 6), atrPct: r(a / price * 100), vwap: r(vwap, 4), vsVwapPct: r(pct(price, vwap)),
    volZ: r(zscore(c15.map(k => k.value))), hi24, lo24, posIn24hRange: r((price - lo24) / ((hi24 - lo24) || 1)),
  };
}

// 호가 쏠림: +면 매수벽이 두꺼움
export function bookImbalance(ob) {
  if (!ob) return null;
  const u = (ob.orderbook_units || []).slice(0, 10);
  const bid = u.reduce((s, x) => s + x.bid_price * x.bid_size, 0), ask = u.reduce((s, x) => s + x.ask_price * x.ask_size, 0);
  const spread = u[0] ? (u[0].ask_price - u[0].bid_price) / u[0].bid_price * 100 : null;
  return { imbalance: r((bid - ask) / ((bid + ask) || 1)), spreadPct: r(spread, 3) };
}

// 김치 프리미엄 = (빗썸 원화가 ÷ USDT 원화가) ÷ 해외 달러가 - 1
export function kimchi(krwPrice, usdtKrw, usdPrice) {
  if (!krwPrice || !usdtKrw || !usdPrice) return null;
  return r((krwPrice / usdtKrw / usdPrice - 1) * 100);
}

// 후보 고르기 점수 (AI 전에 코드가 걸러서 비용을 아낌)
export function quickScore(f) {
  let s = 0;
  if (f.trend1h === 'up') s += 1; else s -= 1;
  if (f.aboveEma20) s += 0.5;
  if (f.ema20over50) s += 0.5;
  if (f.macdTurn === 'golden') s += 0.7;
  if (f.volZ > 1.5) s += 0.7;
  if (f.rsi14 > 75) s -= 1; else if (f.rsi14 < 30) s -= 0.3;
  if (f.atrPct < 0.15) s -= 0.7; // 너무 안 움직이면 수수료만 냄
  return +s.toFixed(2);
}
