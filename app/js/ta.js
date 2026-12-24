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
// 🩹 v226.15 아직 안 닫힌 마지막 15분봉(시작 + 15분 > 지금)은 거래량 비교(volZ)에서 뺌 (몇 분에 보느냐에 따라 −6 ~ +10 으로 흔들렸음)
// 🩹 v226.15 단, 점수 기준(+0.7·DIANA ±0.5·Q 무게)은 예전 값에 맞춰져 있어 더 느슨해지지 않게: 예전 값(안 닫힌 봉 포함)과 닫힌 봉 값 중 작은 쪽 → 보너스는 예전보다 같거나 덜 붙음
export const closedBars = (bars, min = 15, now = Date.now()) => { const k = bars?.at?.(-1), t = k?.t ? Date.parse(String(k.t).slice(0, 19) + '+09:00') : NaN; return Number.isFinite(t) && t + min * 60e3 > now ? bars.slice(0, -1) : bars; };
export function features(c15, c60, now = Date.now()) {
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
    volZ: r(Math.min(zscore(c15.map(k => k.value)), zscore(closedBars(c15, 15, now).map(k => k.value)))), hi24, lo24, posIn24hRange: r((price - lo24) / ((hi24 - lo24) || 1)),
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
// 🔧 v226.16 ±100%를 넘으면 바이낸스 같은 기호가 다른 코인(또는 단위가 다름)이라 버림 (김프 5072% 같은 값이 점수·학습에 들어가던 것)
//  🔧 검사: 30%였다가 100%로 (입금 막힘·빗썸만 급등 같은 진짜 큰 김프 30~100%는 남겨 '국내 과열' 감점이 살아 있게)
export const KIMCHI_MAX = 100;
export function kimchi(krwPrice, usdtKrw, usdPrice) {
  if (!krwPrice || !usdtKrw || !usdPrice) return null;
  const k = r((krwPrice / usdtKrw / usdPrice - 1) * 100);
  return Math.abs(k) > KIMCHI_MAX ? null : k;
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
// 🩹 v226.15 now(실시간 호출만): '최근 n분'을 마지막 체결 봉이 아니라 지금 기준으로 (40분째 거래 없는 코인이 '방금 돈 몰림'으로 보이지 않게) · 지난 봉 재생은 now 없이 예전 그대로
export function scalpFeatures(c1, c5, now = null) {
  if (!c1?.length || c1.length < 30) return null;
  const cl = c1.map(k => k.close), price = last(cl);
  const val = c1.map(k => k.value || k.close * k.volume);
  // ⏱ 'n분 전'은 캔들 개수가 아니라 시각으로 셈 (거래 없는 분은 빗썸이 캔들을 안 줘서, 개수로 세면 한산한 코인은 훨씬 옛날과 비교하게 됨)
  const ts = c1.map(k => k.t ? Date.parse(String(k.t).slice(0, 19) + '+09:00') : NaN);
  const timed = ts.every(Number.isFinite), ref = timed && Number.isFinite(now) ? Math.max(last(ts), Math.floor(now / 60e3) * 60e3) : last(ts);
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
    ...(timed && Number.isFinite(now) ? { lastTradeAgoMin: Math.max(0, Math.round((ref - last(ts)) / 60e3)) } : {}), // 마지막 체결 봉이 몇 분 전 (실시간만)
  };
  if (c5?.length >= 30) {
    const col = upstreamIndicators(c5).columns;
    const e20 = lastVal(col.ema_20), a = lastVal(col.atr_14);
    out.m5 = { rsi14: r(lastVal(col.rsi_14), 1), atrPct: r(a / last(c5).close * 100, 3), aboveEma20: last(c5).close > e20, ema20: r(e20, 4), macdHist: r(lastVal(col.macd_histogram_12_26_9), 6) };
  }
  return out;
}

// ── 📊 매물대 · MFI · OBV (5분봉 · 회의 때 이미 받은 봉만 씀 · 요청 0 · 기록만) ─────────────
//  hours: 매물대 볼 시간(최근 24시간 · 받은 봉이 그보다 짧으면 있는 만큼) · minBars: 이보다 봉이 적으면 null (6시간)
//  binPct: 가격 칸 너비 (지금가의 0.5%) · upPct: 위쪽 매물대 범위 (지금가 초과 ~ +2% 이하)
//  hvn: 매물 덩어리 = 가장 많이 거래된 칸(POC)의 70% 이상인 칸 · gapMax: 덩어리까지 거리 상한 (위에 덩어리가 없으면 이 값)
//  mfiN: MFI 봉 수 (RSI 와 같은 14) · obvN: OBV 기울기 봉 수 (12개 = 1시간) · obvBase: 평소 거래량 봉 수 (48개 = 4시간)
export const VP = Object.freeze({ hours: 24, minBars: 72, binPct: 0.5, upPct: 2, hvn: 0.7, gapMax: 10, maxSpan: 400, mfiN: 14, obvN: 12, obvBase: 48 });
const okBar = k => k && [k.high, k.low, k.close].every(v => Number.isFinite(v) && v > 0) && Number.isFinite(k.volume) && k.volume >= 0;
const kstMs = t => (t ? Date.parse(String(t).slice(0, 19) + '+09:00') : NaN);
// 최근 hours 시간 봉 (시각을 못 읽으면 개수로: 5분봉 12개 = 1시간)
function recentBars(c, hours) {
  const ts = c.map(k => kstMs(k?.t));
  if (c.length && ts.every(Number.isFinite)) { const end = ts.at(-1); return c.filter((_, i) => ts[i] > end - hours * 3600e3); }
  return c.slice(-hours * 12);
}
// 매물대 (거래량 분포): 봉마다 거래량을 저가~고가에 고르게 나눠 지금가 기준 0.5% 칸에 쌓음
//  vpUp  = 최근 24시간 거래량 중 지금가 초과 ~ +2% 이하 가격대에서 거래된 비중 % (위에 쌓인 매물 · 0~100)
//  vpGap = 지금가에서 위쪽 가장 가까운 매물 덩어리(POC의 70% 이상 칸) 가운데까지 % (칸 0 = 지금가~+0.5% → 0.25 · 덩어리가 없거나 10% 넘으면 10)
export function volProfile(c, price, K = VP) {
  if (!Array.isArray(c) || !(price > 0)) return null;
  const bars = recentBars(c, K.hours).filter(okBar);
  if (bars.length < K.minBars) return null;
  const tot = bars.reduce((s, k) => s + k.volume, 0);
  if (!(tot > 0)) return null;
  const up = price * (1 + K.upPct / 100), w = price * K.binPct / 100, bins = new Map();
  const add = (i, v) => bins.set(i, (bins.get(i) || 0) + v);
  let above = 0;
  for (const k of bars) {
    const v = k.volume; if (!(v > 0)) continue;
    const lo = Math.min(k.low, k.high), hi = Math.max(k.low, k.high);
    if (hi > lo) above += v * Math.max(0, Math.min(hi, up) - Math.max(lo, price)) / (hi - lo);
    else if (lo > price && lo <= up) above += v;
    const i0 = Math.floor((lo - price) / w), i1 = Math.floor((hi - price) / w);
    if (hi === lo || i0 === i1) { add(i0, v); continue; }
    if (i1 - i0 > K.maxSpan) continue; // 망가진 봉 (칸 400개 넘게 걸침): 건너뜀
    for (let i = i0; i <= i1; i++) { const a = Math.max(lo, price + i * w), b = Math.min(hi, price + (i + 1) * w); if (b > a) add(i, v * (b - a) / (hi - lo)); }
  }
  const poc = Math.max(...bins.values()), thr = poc * K.hvn;
  const near = [...bins.entries()].filter(([i, v]) => i >= 0 && v >= thr).map(([i]) => i).sort((a, b) => a - b)[0];
  const gap = near == null ? K.gapMax : Math.min(K.gapMax, (near + 0.5) * K.binPct);
  return { vpUp: r(Math.min(100, Math.max(0, above / tot * 100)), 1), vpGap: r(gap, 2), n: bars.length };
}
// 자금흐름 MFI (n봉): 대표가 (고+저+종)/3 가 오른 봉의 돈(대표가×거래량) ÷ 내린 봉의 돈 → 0~100 (RSI 에 거래량을 곱한 것) · 오르내림이 없으면 null
export function mfi(c, n = VP.mfiN) {
  if (!Array.isArray(c) || c.length < n + 1) return null;
  const tp = k => (k.high + k.low + k.close) / 3;
  let pos = 0, neg = 0;
  for (let i = c.length - n; i < c.length; i++) {
    if (!okBar(c[i]) || !okBar(c[i - 1])) return null;
    const a = tp(c[i]), b = tp(c[i - 1]), f = a * c[i].volume;
    if (a > b) pos += f; else if (a < b) neg += f;
  }
  if (!(pos + neg > 0)) return null;
  return neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
}
// OBV 기울기: 최근 n봉 OBV(종가가 오른 봉 거래량 +, 내린 봉 −)의 직선 기울기(봉당) ÷ 최근 base봉 평균 거래량 (단위 없음 · 코인끼리 비교 가능)
//  +1 ≈ 1시간 내내 평소 거래량만큼 사들이는 쪽 · −1 ≈ 파는 쪽 · −20~+20 로 자름
export function obvSlope(c, n = VP.obvN, base = VP.obvBase) {
  if (!Array.isArray(c) || c.length < n + 1) return null;
  const seg = c.slice(-(n + 1));
  if (!seg.every(okBar)) return null;
  const ys = []; let o = 0;
  for (let i = 1; i < seg.length; i++) { const d = seg[i].close - seg[i - 1].close; o += d > 0 ? seg[i].volume : d < 0 ? -seg[i].volume : 0; ys.push(o); }
  const m = ys.length, mx = (m - 1) / 2, my = ys.reduce((s, y) => s + y, 0) / m;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < m; i++) { sxy += (i - mx) * (ys[i] - my); sxx += (i - mx) ** 2; }
  const vs = c.slice(-base).filter(okBar).map(k => k.volume), avg = vs.length ? vs.reduce((s, v) => s + v, 0) / vs.length : 0;
  if (!(sxx > 0) || !(avg > 0)) return null;
  return Math.max(-20, Math.min(20, sxy / sxx / avg));
}
// 5분봉 → { vpUp, vpGap, mfi, obvS } (하나씩 따로: 망가지면 그 숫자만 null) · 봉이 없으면 null
export function volFeatures(c5) {
  if (!Array.isArray(c5) || !c5.length) return null;
  const px = c5.at(-1)?.close, out = { vpUp: null, vpGap: null, mfi: null, obvS: null };
  try { const v = volProfile(c5, px); if (v) { out.vpUp = v.vpUp; out.vpGap = v.vpGap; } } catch { /* null */ }
  try { out.mfi = r(mfi(c5), 1); } catch { /* null */ }
  try { out.obvS = r(obvSlope(c5), 3); } catch { /* null */ }
  return Object.values(out).some(v => v != null) ? out : null;
}
