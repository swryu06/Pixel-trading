// 지표 계산은 AI가 아니라 코드가 합니다. RSI·MACD·볼린저·ATR·ADX·스토캐스틱·ROC·EMA 는
// TradingAgents 원본 계산 코드(vendor/TradingAgents/src/compute/indicators.ts)를 그대로 씁니다.
// VWAP·거래대금 z점수·호가·김프처럼 원본에 없는 것만 이 파일에서 계산합니다.
import { indicatorsOf } from '../vendor/upstream.mjs';
export const last = a => a[a.length - 1];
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

const UPSTREAM_REQ = [
  { name: 'ema', periods: [20, 50] }, { name: 'rsi' }, { name: 'macd' }, { name: 'bollinger' },
  { name: 'atr' }, { name: 'adx' }, { name: 'stochastic' }, { name: 'roc', periods: [16] },
];
const lastVal = col => { for (let i = (col || []).length - 1; i >= 0; i--) if (col[i] != null) return col[i]; return NaN; };
const prevVal = col => { let seen = 0; for (let i = (col || []).length - 1; i >= 0; i--) if (col[i] != null && ++seen === 2) return col[i]; return NaN; };

// TradingAgents indicatorsOf 를 봉 배열에 돌림. from = 최근 window 개 봉에서 사실·교차를 셈
export function upstreamIndicators(c, window = 32) {
  const bars = { dates: c.map(k => k.t || ''), highs: c.map(k => k.high), lows: c.map(k => k.low), closes: c.map(k => k.close) };
  return indicatorsOf(bars, UPSTREAM_REQ, Math.max(0, c.length - window));
}

// TARO 에게 줄 요약: 지표 이름, 정의, 최신값, 최근 교차
export function indicatorBrief(ind) {
  return ind.results.map(r => 'error' in r ? { label: r.label, error: r.error } : {
    label: r.label, definition: r.definition,
    latest: Object.fromEntries(r.lines.map(l => [l.label, l.latest ? r6(l.latest.value) : null])),
    window: Object.fromEntries(r.lines.filter(l => l.facts).map(l => [l.label, { change: r6(l.facts.change), slope: r6(l.facts.slope), min: r6(l.facts.min.value), max: r6(l.facts.max.value) }])),
    crossings: r.crossings.map(x => ({ kind: x.kind, side: x.side, count: x.total, latest: x.events[0] || null })),
  });
}
const r6 = x => Number.isFinite(x) ? +(+x).toPrecision(6) : null;

// 15분봉 + 1시간봉 → 차트 수치 묶음
export function features(c15, c60) {
  const cl = c15.map(k => k.close), price = last(cl);
  const ind = upstreamIndicators(c15);
  const col = ind.columns;
  const e20 = lastVal(col.ema_20), e50 = lastVal(col.ema_50);
  const ind60 = upstreamIndicators(c60);
  const t60 = lastVal(ind60.columns.ema_20), t60b = lastVal(ind60.columns.ema_50);
  const a = lastVal(col.atr_14);
  const hist = lastVal(col.macd_histogram_12_26_9), histPrev = prevVal(col.macd_histogram_12_26_9);
  const today = c15.slice(-Math.min(c15.length, 32)); // 최근 8시간 VWAP
  const vwap = today.reduce((s, k) => s + (k.high + k.low + k.close) / 3 * k.volume, 0) / (today.reduce((s, k) => s + k.volume, 0) || 1);
  const hi24 = Math.max(...c15.slice(-96).map(k => k.high)), lo24 = Math.min(...c15.slice(-96).map(k => k.low));
  return {
    price,
    ret1h: r(pct(price, cl[cl.length - 5])), ret4h: r(pct(price, cl[cl.length - 17])), ret24h: r(pct(price, cl[Math.max(0, cl.length - 97)])),
    ema20: r(e20, 4), ema50: r(e50, 4), aboveEma20: price > e20, ema20over50: e20 > e50,
    trend1h: t60 > t60b ? 'up' : 'down',
    rsi14: r(lastVal(col.rsi_14)), macdHist: r(hist, 6), macdTurn: hist > 0 && histPrev <= 0 ? 'golden' : hist < 0 && histPrev >= 0 ? 'dead' : 'none',
    bbPctB: r(lastVal(col.bb_percent_b_20)), bbWidthPct: r(lastVal(col.bb_bandwidth_20)),
    adx14: r(lastVal(col.adx_14)), plusDI: r(lastVal(col.plus_di_14)), minusDI: r(lastVal(col.minus_di_14)),
    stochK: r(lastVal(col.stoch_k_14_3)), roc16: r(lastVal(col.roc_16)),
    atr: r(a, 6), atrPct: r(a / price * 100), vwap: r(vwap, 4), vsVwapPct: r(pct(price, vwap)),
    volZ: r(zscore(c15.map(k => k.value))), hi24, lo24, posIn24hRange: r((price - lo24) / ((hi24 - lo24) || 1)),
    indicators: indicatorBrief(ind),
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

// ⚡ 스캘핑용 짧은 수치: 1분봉(최근 1~2시간) + 5분봉. 앞으로 20~60분을 보는 직원에게 줌
export function scalpFeatures(c1, c5) {
  if (!c1?.length || c1.length < 30) return null;
  const cl = c1.map(k => k.close), price = last(cl);
  const val = c1.map(k => k.value || k.close * k.volume);
  // ⏱ 'n분 전'은 캔들 개수가 아니라 시각으로 셈 (거래 없는 분은 빗썸이 캔들을 안 줘서, 개수로 세면 한산한 코인은 훨씬 옛날과 비교하게 됨)
  const ts = c1.map(k => k.t ? Date.parse(String(k.t).slice(0, 19) + '+09:00') : NaN);
  const timed = ts.every(Number.isFinite), ref = last(ts);
  const back = n => {
    if (!timed) return cl[Math.max(0, cl.length - 1 - n)];
    for (let i = cl.length - 1; i >= 0; i--) if (ts[i] <= ref - n * 60e3) return cl[i];
    return cl[0];
  };
  const inWin = (from, to) => c1.map((_, i) => i).filter(i => timed ? ts[i] > ref - from * 60e3 && ts[i] <= ref - to * 60e3 : i >= c1.length - from && i < c1.length - to);
  const sumV = ix => ix.reduce((s, i) => s + val[i], 0);
  const recent = sumV(inWin(5, 0));
  // 그 전 1시간 평균 5분 거래대금: 거래 없던 분은 0으로 침 (시각 기준이면 60분으로 나눔)
  const baseIx = inWin(65, 5), avg5 = timed ? sumV(baseIx) / 60 * 5 : (baseIx.length ? sumV(baseIx) / baseIx.length * 5 : 0);
  const h60 = inWin(60, 0).map(i => c1[i]), hi = Math.max(...h60.map(k => k.high)), lo = Math.min(...h60.map(k => k.low));
  const vw = h60.reduce((s, k) => s + (k.high + k.low + k.close) / 3 * k.volume, 0) / (h60.reduce((s, k) => s + k.volume, 0) || 1);
  const out = {
    price, ret5m: r(pct(price, back(5))), ret15m: r(pct(price, back(15))), ret30m: r(pct(price, back(30))), ret60m: r(pct(price, back(60))),
    value5mVsAvg: avg5 > 0 ? r(recent / avg5) : null, // 최근 5분 거래대금 ÷ 그 전 1시간 평균 5분 거래대금 (2 이상이면 돈이 몰림)
    hi60m: hi, lo60m: lo, posIn60mRangePct: hi > lo ? r((price - lo) / (hi - lo) * 100, 0) : null,
    vsVwap60mPct: r(pct(price, vw)),
    upBars10m: inWin(10, 0).filter(i => c1[i].close > c1[i].open).length, // 최근 10분 1분봉 중 양봉 수 (가격이 안 움직인 봉은 양봉 아님)
  };
  if (c5?.length >= 30) {
    const col = upstreamIndicators(c5).columns;
    const e20 = lastVal(col.ema_20), a = lastVal(col.atr_14);
    out.m5 = { rsi14: r(lastVal(col.rsi_14), 1), atrPct: r(a / last(c5).close * 100, 3), aboveEma20: last(c5).close > e20, ema20: r(e20, 4), macdHist: r(lastVal(col.macd_histogram_12_26_9), 6) };
  }
  return out;
}
