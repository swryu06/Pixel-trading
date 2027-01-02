// 차트 탭: 빗썸 분봉 캔들 + 거래대금 + EMA20 · MA50 + 보유 코인의 진입·손절·목표선 + 스퀴즈 모멘텀 칸 · 박스 채널 · 지난 신호 (TradingView Lightweight Charts)
import { normCandles } from './ta.js';
import { squeezeSeries, signalBars, boxLines } from './sim.js';
import { chartEvents, eventsAt } from './dash.js'; // 📍 v174 회의 ● · 매수 ▲가격 · 매도 ▼% · 누르면 이유
import { liveWaits, liveBig, waitEndAt, BW_FRESH_MIN } from './waitlive.js'; // 📈 v228.14 끝난 대기는 칩·선 없음

export const UNITS = [[1, '1분'], [5, '5분'], [15, '15분'], [60, '1시간']];

// 고를 수 있는 코인: 보유 → 결재 대기 → 대기 작전(눌림·반등) → 🐘 큰 코인 눌림·반등 → 최근 회의 후보 → SIM이 훑은 코인 → 비트코인 (중복 제거)
// keep: 지금 보고 있는 코인은 목록에서 빠져도(새 회의로 후보가 바뀜) 그대로 둠 → 보던 차트가 갑자기 다른 코인으로 안 바뀜
// ☁️ v228.7 max: 칸 수 (회의실 차트표 7칸) → SIM 칩은 남는 칸만
// 📈 v228.9 대표님 '대형 코인들에 눌림이나 반등 대기중인 종목이랑 보유 종목': 대기 작전을 후보보다 앞에 · '눌림 대기' / '반등 대기' 로 나눔
//   bigw: 🐘 큰 코인 눌림·반등 대기 [{m,name,k:'dip'|'reb'}] (biglane bigWaitsOf · 서버 모드는 서버가 보낸 st.bw)
//   보유 코인에 대기도 있으면 '보유' 칩에 w(눌림 대기·반등 대기)를 붙임 · 칸이 모자라면 SIM → 비트코인 → 후보 순으로 뺌 (보유·대기는 안 뺌)
export const waitTag = w => (w?.kind === 'breakout' || w?.touch || w?.k === 'reb' ? '반등 대기' : '눌림 대기');
export const chipTag = c => (c?.tag || '') + (c?.w ? `·${c.w}` : '');
// 📈 v228.14 '대기 끝났으면 없애줘': 끝난 대기(시각 지남)·이미 산 코인(보유 칩만 · 대기 태그 안 붙임)·묵은 큰 코인 대기는 칩 없음 (now: 지금 시각)
export function chartCoins(st, lastResult, keep = null, max = Infinity, bigw = [], now = Date.now()) {
  const out = [], seen = new Map();
  const held = (st?.positions || []).map(p => p?.market).filter(Boolean);
  const add = (market, name, tag, w = '') => {
    if (!market || typeof market !== 'string') return;
    const o = seen.get(market);
    if (o) { if (w && o.tag === '결재 대기' && !o.w) o.w = w; return; }
    const c = { market, name: name || market.replace('KRW-', ''), tag };
    seen.set(market, c); out.push(c);
  };
  for (const p of st?.positions || []) add(p?.market, p?.name, '보유');
  const pd = st?.pending?.market ? st.pending : st?.pdView?.market ? st.pdView : null;
  if (pd) add(pd.market, pd.name, '결재 대기');
  for (const w of liveWaits(st?.waits, { now, held })) add(w.market, w.name, waitTag(w), waitTag(w));
  for (const b of liveBig(bigw, { now, held })) add(b.m, b.name, waitTag(b), waitTag(b));
  for (const b of (Array.isArray(lastResult?.board) ? lastResult.board : []).slice(0, 5)) add(b?.market, b?.name, '후보');
  for (const c of (st?.watch?.coins || []).slice(0, 6)) add(c?.m, c?.name, 'SIM');
  add('KRW-BTC', '비트코인', '');
  if (keep?.market) add(keep.market, keep.name, '');
  if (!(out.length > max)) return out;
  // 칸이 모자람: SIM → 비트코인(태그 없음) → 후보 순으로 뒤에서부터 뺌 · 보던 코인(keep)은 남김
  for (const t of ['SIM', '', '후보']) {
    for (let i = out.length - 1; i >= 0 && out.length > max; i--) if (out[i].tag === t && out[i].market !== keep?.market) out.splice(i, 1);
    if (out.length <= max) return out;
  }
  const k = keep?.market ? out.find(c => c.market === keep.market) : null; const r = out.slice(0, max); if (k && !r.includes(k)) r[max - 1] = k; return r;
}

// 📈 v228.9 차트 가격선 (순수): 보유 → 매수·손절·익절(+1차 익절 · 추가 매수) · 대기 작전 → 눌림 대기 / 반등 대기 (+계획 손절·익절) · 🐘 큰 코인 → 눌림·반등 대기
//  pos: 엔진 보유 (tp3·dca) 또는 서버 폰 보유 (tp1Px · dcaPx) · waits: 이 코인 대기 작전 · bigw: 이 코인 큰 코인 대기
//  → [[가격, 색, 제목]] (0·NaN 은 뺌 · 같은 가격·제목은 한 번)
//  📈 v228.14: 보유면 대기 선 없음 (이미 삼 → 매수·손절·익절만) · 끝난 대기(now 가 끝난 시각 지남)·묵은 큰 코인 대기는 선 없음
// 🤝 v228.32 같은 코인 두 몫 (코드 몫 · 회의 몫): 몫마다 매수·손절·익절 선 · 제목 앞에 몫 이름 · lots = [{ pos, tag }]
export function lotLines(lots, col = {}) { return (Array.isArray(lots) ? lots : []).flatMap(l => (l?.pos ? chartLines(l.pos, [], [], col).map(([v, c, t]) => [v, c, l.tag ? `${l.tag} ${t}` : t]) : [])); }
export const LINE_COL = Object.freeze({ buy: '#ffd23f', stop: '#4ea3ff', tp: '#5ee07a', tp1: '#a8f0b4', dip: '#c08cff', reb: '#ff9f1c', plan: '#8a8fa3' });
const hhmm = ms => { const d = new Date(+ms + 9 * 3600e3); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
export function chartLines(pos, waits = [], bigw = [], col = {}, now = Date.now()) {
  const C = { ...LINE_COL, ...Object.fromEntries(Object.entries(col || {}).filter(([, v]) => v)) }, L = [];
  const put = (v, c, t) => { v = +v; if (Number.isFinite(v) && v > 0 && !L.some(x => Math.abs(x[0] - v) <= v * 1e-9 && x[2] === t)) L.push([v, c, t]); };
  if (pos) {
    put(pos.entry, C.buy, '매수'); put(pos.stop, C.stop, '손절'); put(pos.target ?? pos.grid?.sell, C.tp, '익절');
    const t = pos.tp3;
    const t1 = +pos.tp1Px > 0 ? +pos.tp1Px : t && Number.isFinite(+t.t1) && !(+t.s >= 1) && pos.entry > 0 ? pos.entry * (1 + t.t1 / 100) : 0;
    put(t1, C.tp1, '1차 익절');
    const d = pos.dca;
    const dc = Array.isArray(pos.dcaPx) ? pos.dcaPx : d && d.e0 > 0 && Array.isArray(d.legs) && !d.stop ? d.legs.filter((l, j) => j > 0 && !l.f && !l.off && Number.isFinite(+l.d)).map(l => d.e0 * (1 - l.d / 100)) : [];
    for (const v of dc.slice(0, 2)) if (!(pos.stop > 0) || v > pos.stop) put(v, C.dip, '추가 매수');
  }
  for (const w of pos ? [] : Array.isArray(waits) ? waits : []) {
    if (!w || now > waitEndAt(w)) continue;
    const exp = +w.expiresAt > 0 ? ` ~${hhmm(w.expiresAt)}` : '';
    if (w.kind === 'breakout') put(w.entry, C.reb, '반등 대기' + exp);
    else if (w.touch && +w.touch.low > 0) {
      const need = Math.max(0.15, 0.3 * (+w.atrPct || 0.4)); // engine-rules bounceNeed 와 같은 셈
      put(+w.touch.low * (1 + need / 100), C.reb, '반등 대기' + exp);
      put(w.entry, C.dip, '눌림 닿음');
    } else put(w.entry, C.dip, '눌림 대기' + exp);
    if (!pos) { put(w.plan?.stop_price, C.plan, '손절(계획)'); put(w.plan?.target_price, C.plan, '익절(계획)'); }
  }
  for (const b of pos ? [] : Array.isArray(bigw) ? bigw : []) {
    if (!b || (+b.at > 0 && now - +b.at > BW_FRESH_MIN * 60e3)) continue;
    if (b.k === 'reb') put(b.lv, C.reb, '반등 대기 (15분 EMA20)');
    else { put(b.lv, C.dip, '눌림 대기 (15분 EMA20)'); put(b.lv2, C.dip, '눌림 대기 2 (1시간 EMA20)'); }
  }
  return L;
}

// 단순 이동평균 (앞쪽 n−1개 봉은 값 없음 → null)
export function sma(xs, n) {
  const out = []; let sum = 0;
  xs.forEach((x, i) => { sum += x; if (i >= n) sum -= xs[i - n]; out.push(i >= n - 1 ? sum / n : null); });
  return out;
}
export function ema(xs, n) {
  const k = 2 / (n + 1), out = []; let e;
  for (const x of xs) { e = e === undefined ? x : x * k + e * (1 - k); out.push(e); }
  return out;
}

// 세로축 범위: 캔들 + 보유 선(진입·손절·목표)이 모두 보이게, 위아래 여유 4%
export function priceRange(cs, lines = []) {
  let lo = Math.min(...cs.map(c => c.low)), hi = Math.max(...cs.map(c => c.high));
  for (const l of lines) if (l.v > 0) { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); }
  if (!(hi > lo)) { hi = (hi || 1) * 1.01; lo = (lo || 1) * 0.99; }
  const pad = (hi - lo) * 0.04;
  return { lo: lo - pad, hi: hi + pad };
}

export const fmtPx = v => v >= 1000 ? Math.round(v).toLocaleString('ko-KR') : v >= 10 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : String(+v.toPrecision(4));

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// 빗썸 분봉 시각(KST 문자열)을 그대로 UTC처럼 넣어서 축에 한국 시각이 보이게
export const kstSec = t => Math.floor(Date.parse(t + 'Z') / 1000);
// 📐📈 v228.70 추세선 값을 봉마다 (선 첫 피벗 봉부터 · tline.js lnPoints 와 같은 셈)
export const tlPts = (ms, L) => { const k = (L.p2 - L.p1) / (L.t2 - L.t1), out = []; for (let i = 0; i < ms.length; i++) if (ms[i] >= L.t1) out.push([i, L.p1 + k * (ms[i] - L.t1)]); return out; };
// 실제 시각(ms) → 그 시각이 들어 있는 봉의 시작 (차트 시간 단위)
export const barSec = (ms, unit) => { const s = Math.floor((ms + 9 * 3600e3) / 1000); return s - s % (unit * 60); };
// 🧹 받은 봉 정리: 시간 순서대로, 같은 시각은 마지막 것만, 숫자가 아닌 봉은 버림 (차트 라이브러리가 순서가 어긋나면 멈춤)
export function cleanBars(cs) {
  const m = new Map();
  for (const c of cs) { const t = kstSec(c.t); if (Number.isFinite(t) && [c.open, c.high, c.low, c.close].every(Number.isFinite) && c.close > 0) m.set(t, c); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c);
}
// 📍 이 코인의 지난 매매 표시 (봉 범위 안만): 산 곳 ▲, 판 곳 ▼ (수익 초록·손실 빨강)
export function tradeMarks(trades, market, unit, fromSec, toSec, up = '#5ee07a', dn = '#ff5a5a', held = []) {
  const out = [];
  // 지금 들고 있는 코인: 산 시점에 '매수 (보유 중)' (팔면 지난 거래 표시로 바뀜)
  for (const p of held || []) {
    if (p?.market !== market || !p.openedAt) continue;
    const bs = barSec(p.openedAt, unit);
    if (bs >= fromSec && bs <= toSec) out.push({ time: bs, position: 'belowBar', color: '#d99a00', shape: 'arrowUp', text: '매수 (보유 중)' });
  }
  for (const t of trades || []) {
    if (t.market !== market || !t.at) continue;
    const end = Date.parse(t.at), start = end - (t.holdMin || 0) * 60e3;
    const bs = barSec(start, unit), be = barSec(end, unit);
    if (bs >= fromSec && bs <= toSec) out.push({ time: bs, position: 'belowBar', color: '#d99a00', shape: 'arrowUp', text: '매수' });
    if (be >= fromSec && be <= toSec) out.push({ time: be, position: 'aboveBar', color: (t.pnl ?? 0) >= 0 ? up : dn, shape: 'arrowDown', text: `${(t.pct ?? 0) >= 0 ? '+' : ''}${t.pct ?? 0}%` });
  }
  return out.sort((a, b) => a.time - b.time);
}
// 📊 보조 지표 (시완이 점수 매길 때와 같은 계산): 스퀴즈 모멘텀 막대 · 압축 구간 · 박스 채널(앞 12봉 최고·최저) · 지난 신호
export const IND = [['sqz', '🗜 스퀴즈'], ['box', '📦 박스'], ['sig', '⚡ 신호'], ['vw', '📊 VWAP·범위']];
export const IND_DEF = { sqz: true, box: true, sig: true, vw: true };
// 📊 v228.70 오늘 VWAP (한국 0시부터 · 차트 봉 그대로 · 요청 없음 · 0시 봉 없는 날은 안 그림) · 0시 첫 60분 고점 (범위가 끝난 뒤부터 그 날 끝까지) · 1시간봉보다 긴 봉이면 안 그림
export function vwapOr(cs = []) {
  const vw = [], orh = [];
  if (cs.length < 2 || kstSec(cs[1].t) - kstSec(cs[0].t) > 3600) return { vw, orh };
  let day = '', sv = 0, sq = 0, H = -Infinity, ok = false;
  for (const c of cs) {
    const d = String(c.t).slice(0, 10), hm = +String(c.t).slice(11, 13) * 60 + +String(c.t).slice(14, 16), T = kstSec(c.t);
    if (d !== day) { day = d; sv = 0; sq = 0; H = -Infinity; ok = hm === 0; }
    const tp = (c.high + c.low + c.close) / 3, v = +c.value > 0 ? +c.value : (+c.volume || 0) * c.close;
    if (v > 0 && tp > 0) { sv += v; sq += v / tp; }
    if (ok && sq > 0) vw.push({ time: T, value: sv / sq }); // 0시 봉부터 있는 날만 (중간부터면 창 VWAP라 안 그림)
    if (hm < 60) { if (c.high > H) H = c.high; } else if (ok && H > 0) orh.push({ time: T, value: H });
  }
  return { vw, orh };
}
export function indicatorData(cs, up = '#ff5a5a', dn = '#4a8cff') {
  const T = c => kstSec(c.t), ss = squeezeSeries(cs);
  const sq = [], zone = [], hi = [], lo = [];
  cs.forEach((c, i) => {
    const x = ss[i], pm = ss[i - 1]?.mom;
    if (x?.mom != null && Number.isFinite(x.mom)) {
      const rising = pm != null && x.mom > pm;
      sq.push({ time: T(c), value: x.mom, color: x.mom >= 0 ? (rising ? up : up + '77') : (rising ? dn + '77' : dn) });
    } else sq.push({ time: T(c) });
    zone.push(x?.on ? { time: T(c), value: 1, color: '#ffd23f3a' } : { time: T(c) });
  });
  boxLines(cs).forEach((b, i) => { if (b) { hi.push({ time: T(cs[i]), value: b.hi }); lo.push({ time: T(cs[i]), value: b.lo }); } });
  // 신호는 마감된 봉만 (진행 중인 마지막 봉 빼고)
  const sig = signalBars(cs.slice(0, -1)).map(({ i, kind }) => kind === 'sq'
    ? { time: T(cs[i]), position: 'belowBar', color: '#d99a00', shape: 'circle', size: 0.6, text: '🗜' }
    : { time: T(cs[i]), position: 'aboveBar', color: '#c08cff', shape: 'circle', size: 0.6, text: '⚡' });
  const vo = vwapOr(cs); // 📊 v228.70
  return { sq, zone, hi, lo, sig, ss, vw: vo.vw, orh: vo.orh };
}
// 가격 크기에 맞춘 소수 자리 (작은 코인도 눈금이 뭉개지지 않게)
export function pxFormat(v) {
  const precision = v >= 1000 ? 0 : v >= 10 ? 2 : v >= 1 ? 3 : Math.min(8, Math.max(4, 2 - Math.floor(Math.log10(v || 1)) + 2));
  return { type: 'price', precision, minMove: 1 / 10 ** precision };
}

// TradingView Lightweight Charts™ (Apache-2.0, https://www.tradingview.com/) 로 그림:
// 손가락으로 옆으로 밀기·두 손가락 확대, 누르고 있으면 십자선. 차트 오른쪽 아래 TradingView 로고는 라이선스 표시라 켜 둠
export class ChartView {
  constructor(el, info) { this.el = el; this.info = info; this.cs = []; this.lines = []; this.key = ''; this.seq = 0; this.unit = 5; this.ind = { ...IND_DEF }; this.tmarks = []; this.ss = []; this.evs = []; }
  retheme() { if (!this.chart) return; const g = css('--chgrid') || '#f3ede4', l = css('--chline') || '#e6dccf'; this.chart.applyOptions({ layout: { background: { type: this.L.ColorType.Solid, color: css('--chbg') || '#fffdf9' }, textColor: css('--mute') || '#8a90c0' }, grid: { vertLines: { color: g }, horzLines: { color: g } }, rightPriceScale: { borderColor: l }, timeScale: { borderColor: l } }); this.e20?.applyOptions({ color: css('--chema') || '#5d544c99' }); } // 🖥 v228.282 색만
  async ensure() {
    if (this.chart) return;
    const L = await import('../vendor/lightweight-charts.mjs');
    this.L = L;
    const mute = css('--mute') || '#8a90c0';
    this.chart = L.createChart(this.el, {
      autoSize: true,
      layout: { background: { type: L.ColorType.Solid, color: css('--chbg') || '#fffdf9' }, textColor: mute, fontFamily: "-apple-system, 'Apple SD Gothic Neo', 'Pretendard', sans-serif", fontSize: 11, attributionLogo: true },
      grid: { vertLines: { color: css('--chgrid') || '#f3ede4' }, horzLines: { color: css('--chgrid') || '#f3ede4' } },
      crosshair: { mode: L.CrosshairMode.Normal },
      rightPriceScale: { borderColor: css('--chline') || '#e6dccf', scaleMargins: { top: 0.08, bottom: 0.24 } },
      timeScale: { borderColor: css('--chline') || '#e6dccf', timeVisible: true, secondsVisible: false, rightOffset: 4 },
      localization: { locale: 'ko-KR', priceFormatter: fmtPx },
    });
    const up = css('--cup') || css('--up') || '#e5484d', dn = css('--cdn') || css('--dn') || '#3b82f6'; // 🎨 v194 밝은 차트 · 한국식 오름 빨강 · 내림 파랑
    this.up = up; this.dn = dn;
    // 한국식: 오르면 빨강, 내리면 파랑
    this.marks = []; // 진입·손절·목표 가격도 세로 범위에 넣어서 항상 보이게
    this.candles = this.chart.addSeries(L.CandlestickSeries, { upColor: up, downColor: dn, borderUpColor: up, borderDownColor: dn, wickUpColor: up, wickDownColor: dn,
      autoscaleInfoProvider: orig => {
        const r = orig(); if (!r?.priceRange || !this.marks.length) return r;
        const { minValue, maxValue } = r.priceRange;
        return { ...r, priceRange: { minValue: Math.min(minValue, ...this.marks), maxValue: Math.max(maxValue, ...this.marks) } };
      } });
    this.vol = this.chart.addSeries(L.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    this.chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    this.e20 = this.chart.addSeries(L.LineSeries, { color: css('--chema') || '#5d544c99', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    this.m50 = this.chart.addSeries(L.LineSeries, { color: '#e08a1ecc', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    this.markers = L.createSeriesMarkers ? L.createSeriesMarkers(this.candles, []) : null;
    // 📦 박스 채널 (앞 12봉 최고가·최저가, 계단선)
    const box = { lineWidth: 1, lineType: L.LineType.WithSteps, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
    this.bHi = this.chart.addSeries(L.LineSeries, { ...box, color: '#0e8fb0cc' });
    this.bLo = this.chart.addSeries(L.LineSeries, { ...box, color: '#0e8fb066', lineStyle: L.LineStyle.Dashed });
    // 📊 v228.70 오늘 VWAP · 0시 첫 60분 고점 (유진 새 지표와 같은 기준)
    this.vwL = this.chart.addSeries(L.LineSeries, { color: '#8a4fd8bb', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    this.orL = this.chart.addSeries(L.LineSeries, { ...box, color: '#d99a00aa', lineStyle: L.LineStyle.Dotted });
    // 📐📈 v228.70 추세선: 📐 돌파 신호의 하락선(파랑) · 남은 몫의 오르는 선(주황)
    const tln = { lineWidth: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
    this.tlDn = this.chart.addSeries(L.LineSeries, { ...tln, color: '#3b82f6' });
    this.tlUp = this.chart.addSeries(L.LineSeries, { ...tln, color: '#f59e0b' });
    // 📍 v174: 표시(●▲▼)를 누르면 그 봉의 이유 한 줄 (차트 아래)
    if (!this.whyEl && this.info?.after && globalThis.document) { this.whyEl = document.createElement('div'); this.whyEl.className = 'chwhy hide'; this.whyEl.id = 'ch-why'; this.info.after(this.whyEl); }
    this.chart.subscribeClick?.(p => this.showWhy(p?.time, p?.point?.x)); // 손가락 폭(±16px) 안 가장 가까운 표시
    this.chart.subscribeCrosshairMove(p => {
      const i = p?.time != null ? this.cs.findIndex(c => kstSec(c.t) === p.time) : -1;
      this.showInfo(i >= 0 ? this.cs[i] : this.cs[this.cs.length - 1]);
    });
  }

  // extra: { waits: 이 코인 대기 작전들, trades: 지난 거래 일지 }
  async load(api, market, unit, pos, extra = {}) {
    await this.ensure();
    const my = ++this.seq;
    const raw = await api.candles(market, unit, 200);
    if (my !== this.seq) return false; // 🐞 받는 사이 다른 코인·단위를 골랐으면 이 결과는 버림 (엉뚱한 차트 방지)
    const cs = cleanBars(normCandles(raw));
    if (!cs.length) throw new Error('봉이 비어 있음');
    const key = `${market}|${unit}`, same = key === this.key && this.cs.length;
    this.unit = unit; this.market = market;
    const range = same ? this.chart.timeScale().getVisibleLogicalRange() : null; // 15초마다 새로 받아도 보던 위치 유지
    this.cs = cs; this.key = key;
    const last = cs[cs.length - 1];
    // 🐞 세로축을 손으로 끌면 자동 맞춤이 꺼져서, 다른 코인으로 바꿔도 예전 코인의 가격 범위가 남아 캔들이 화면 밖으로 사라졌음 → 코인·단위를 바꾸면 다시 자동 맞춤
    if (!same) { this.marks = []; this.candles.priceScale().applyOptions({ autoScale: true }); }
    this.candles.applyOptions({ priceFormat: pxFormat(last?.close || 1) });
    this.candles.setData(cs.map(c => ({ time: kstSec(c.t), open: c.open, high: c.high, low: c.low, close: c.close })));
    this.vol.setData(cs.map(c => ({ time: kstSec(c.t), value: c.value, color: (c.close >= c.open ? this.up : this.dn) + '66' })));
    const e = ema(cs.map(c => c.close), 20);
    this.e20.setData(cs.map((c, i) => ({ time: kstSec(c.t), value: e[i] })));
    const m = sma(cs.map(c => c.close), 50);
    this.m50.setData(cs.map((c, i) => m[i] == null ? null : { time: kstSec(c.t), value: m[i] }).filter(Boolean));
    try { const ms = cs.map(c => Date.parse(String(c.t).slice(0, 19) + '+09:00')); for (const [k, ser] of [['dn', this.tlDn], ['up', this.tlUp]]) { const L0 = extra.tl?.[k]; ser?.setData(L0 ? tlPts(ms, L0).map(([i, v]) => ({ time: kstSec(cs[i].t), value: v })) : []); } } catch { this.tlDn?.setData([]); this.tlUp?.setData([]); } // 📐📈 v228.70 추세선 (봉 시각에 맞춤)
    // 보유 코인: 매수·손절·익절 점선 · 대기 작전·큰 코인: 눌림·반등 대기
    this.dropLines();
    const lc = { buy: css('--acc'), stop: this.dn, tp: css('--ok') }, lots = Array.isArray(extra.lots) && extra.lots.length > 1 ? extra.lots : null;
    const L3 = chartLines(pos, extra.waits || [], extra.bigw || [], lc).filter(() => !lots).concat(lots ? lotLines(lots, lc) : []); // 📈 v228.9 매수·손절·익절 · 눌림·반등 대기 (서버 모드 폰도) · 🤝 v228.32 같은 코인 두 몫은 몫마다 선
    if (!pos && !lots && Array.isArray(extra.aw)) L3.push(...extra.aw.filter(x => Array.isArray(x) && +x[0] > 0)); // ⏳ v228.127 👔 승우 조건 주문 선 (보기만)
    this.marks = L3.map(([v]) => v);
    this.lines = L3.map(([price, color, title]) => this.candles.createPriceLine({ price, color, title, lineWidth: 1, lineStyle: this.L.LineStyle.Dashed, axisLabelVisible: true }));
    if (this.markers) {
      const t0 = kstSec(cs[0].t), t1 = kstSec(last.t);
      if (extra.preds) { this.evs = chartEvents({ trades: extra.trades || [], preds: extra.preds, held: lots ? lots.map(l => l.pos) : pos ? [pos] : [], market, unit, from: t0, to: t1, colors: { up: this.up, dn: this.dn, meetBuy: css('--ok') || '#5ee07a' } }); this.tmarks = this.evs.map(e => e.m); } // 📍 v174
      else { this.evs = []; this.tmarks = tradeMarks(extra.trades, market, unit, t0, t1, css('--ok') || '#5ee07a', this.up, lots ? lots.map(l => l.pos) : pos ? [pos] : []); }
      const ce = (extra.csEv || []).filter(e => e?.m?.time >= t0 && e.m.time <= t1); // ⚡ v205 차트 신호: ✅ 산 것·회의 연 것 · ✖ 안 산 것 (누르면 이유)
      if (ce.length) { this.evs = [...this.evs, ...ce]; this.tmarks = [...this.tmarks, ...ce.map(e => e.m)].sort((a, b) => a.time - b.time); }
    }
    if (!same) this.showWhy(null);
    this.drawInd();
    if (range) this.chart.timeScale().setVisibleLogicalRange(range);
    else if (!same) this.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, cs.length - 90), to: cs.length + 3 });
    this.showInfo(last);
    return true;
  }
  // ⚡ 마지막 봉만 지금 가격으로 갱신 (몇 초마다, 봉 전체를 다시 받지 않음). 새 봉 시각이 되면 false → 전체 다시 받기
  live(market, price, nowMs = Date.now()) {
    const last = this.cs[this.cs.length - 1];
    if (!this.chart || market !== this.market || !last || !(price > 0)) return true;
    if (barSec(nowMs, this.unit) > kstSec(last.t)) return false;
    last.close = price; last.high = Math.max(last.high, price); last.low = Math.min(last.low, price);
    this.candles.update({ time: kstSec(last.t), open: last.open, high: last.high, low: last.low, close: last.close });
    return true;
  }
  // 지표 켜고 끄기 (봉을 다시 받지 않고 지금 봉으로 다시 그림)
  setInd(ind) { this.ind = { ...IND_DEF, ...(ind || {}) }; if (this.chart && this.cs.length) this.drawInd(); }
  drawInd() {
    const L = this.L, on = this.ind, d = indicatorData(this.cs, this.up, this.dn);
    this.ss = d.ss;
    this.bHi.setData(on.box ? d.hi : []); this.bLo.setData(on.box ? d.lo : []);
    this.vwL?.setData(on.vw ? d.vw : []); this.orL?.setData(on.vw ? d.orh : []); // 📊 v228.70
    this.markers?.setMarkers([...this.tmarks, ...(on.sig ? d.sig : [])].sort((a, b) => a.time - b.time));
    if (on.sqz && !this.sqz) {
      // 아래 칸: 압축 구간(노란 배경) 먼저, 그 위에 모멘텀 막대
      this.sqZone = this.chart.addSeries(L.HistogramSeries, { priceScaleId: 'sqzon', lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 1 } }) }, 1);
      this.chart.priceScale('sqzon', 1).applyOptions({ visible: false, scaleMargins: { top: 0, bottom: 0 } });
      this.sqz = this.chart.addSeries(L.HistogramSeries, { lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'custom', minMove: 1e-9, formatter: v => (v < 0 ? '−' : v > 0 ? '+' : '') + fmtPx(Math.abs(v)) } }, 1);
      const ps = this.chart.panes(); ps[0]?.setStretchFactor(3); ps[1]?.setStretchFactor(1);
    } else if (!on.sqz && this.sqz) {
      this.chart.removeSeries(this.sqz); this.chart.removeSeries(this.sqZone); this.sqz = this.sqZone = null;
      try { if (this.chart.panes().length > 1) this.chart.removePane(1); } catch { /* 빈 칸은 라이브러리가 지움 */ }
    }
    if (this.sqz) { this.sqZone.setData(d.zone); this.sqz.setData(d.sq); }
  }
  // 📍 누른 곳 근처(가로 ±16px · 좌표가 없으면 ±1봉) 표시 이유 · 표시 없는 곳을 누르면 닫음
  showWhy(time, x) {
    if (!this.whyEl) return;
    const ts = this.chart?.timeScale?.(), xOf = ts?.timeToCoordinate ? t => ts.timeToCoordinate(t) : null;
    const hit = time == null && !Number.isFinite(x) ? [] : eventsAt(this.evs || [], time, this.unit, { x, xOf });
    this.whyEl.classList.toggle('hide', !hit.length);
    this.whyEl.textContent = '';
    for (const e of hit) { const d = document.createElement('div'); d.className = 'cw ' + e.kind; d.textContent = e.why; this.whyEl.appendChild(d); }
  }
  dropLines() { for (const l of this.lines) this.candles.removePriceLine(l); this.lines = []; }
  // ↺ 보기 초기화: 가격 자동 맞춤 + 최근 90개 봉
  fit() {
    if (!this.chart || !this.cs.length) return;
    this.candles.priceScale().applyOptions({ autoScale: true });
    this.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, this.cs.length - 90), to: this.cs.length + 3 });
  }
  clear() { this.seq++; this.cs = []; this.key = ''; this.marks = []; this.tmarks = []; this.evs = []; this.showWhy(null); this.ss = []; if (this.chart) { this.dropLines(); this.markers?.setMarkers([]); } if (this.chart) { for (const x of [this.candles, this.vol, this.e20, this.m50, this.bHi, this.bLo, this.vwL, this.orL, this.sqz, this.sqZone, this.tlDn, this.tlUp]) x?.setData([]); } this.info.textContent = '차트 불러오는 중…'; }
  showInfo(s) {
    if (!s) return;
    const chg = (s.close / s.open - 1) * 100;
    const x = this.ind.sqz ? this.ss[this.cs.indexOf(s)] : null;
    const sq = x ? (x.on ? ' · 🗜 압축 중' : x.mom != null && Number.isFinite(x.mom) ? ` · 모멘텀 <b class="${x.mom >= 0 ? 'up' : 'dn'}">${x.mom >= 0 ? '+' : '−'}${fmtPx(Math.abs(x.mom))}</b>` : '') : '';
    this.info.innerHTML = `<span>${s.t.slice(5, 16).replace('T', ' ')}</span> 시 <b>${fmtPx(s.open)}</b> 고 <b class="up">${fmtPx(s.high)}</b> 저 <b class="dn">${fmtPx(s.low)}</b> 종 <b>${fmtPx(s.close)}</b> <b class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</b> · 거래대금 ${Math.round(s.value / 1e6).toLocaleString('ko-KR')}백만${sq}`;
  }
}

// ⏳ v228.22 대기 카드 시각 (순수 · 표시만 · 차트와 같은 셈 waitEndAt): 시간 안 'HH:MM까지' · 시간 지났는데 눌림에 닿아 반등 보는 중이면 '🪃 반등 확인 중 · HH:MM까지'
export function waitWhenKo(w, now = Date.now()) {
  const hm = t => new Date(t).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const ex = +w?.expiresAt, end = waitEndAt(w);
  if (!Number.isFinite(end)) return Number.isFinite(ex) ? `${hm(ex)}까지` : '';
  if (Number.isFinite(ex) && now > ex && end > ex) return `🪃 반등 확인 중 · ${hm(end)}까지`;
  return `${hm(end)}까지`;
}
