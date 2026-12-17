// 차트 탭: 빗썸 분봉 캔들 + 거래대금 + EMA20 + 보유 코인의 진입·손절·목표선 (TradingView Lightweight Charts)
import { normCandles } from './ta.js';

export const UNITS = [[1, '1분'], [5, '5분'], [15, '15분'], [60, '1시간']];

// 고를 수 있는 코인: 보유 → 승인 대기 → 최근 회의 후보 → SIM이 훑은 코인 → 비트코인 (중복 제거)
export function chartCoins(st, lastResult) {
  const out = [], seen = new Set();
  const add = (market, name, tag) => { if (market && !seen.has(market)) { seen.add(market); out.push({ market, name: name || market.replace('KRW-', ''), tag }); } };
  for (const p of st.positions || []) add(p.market, p.name, '보유');
  if (st.pending?.status === 'waiting' || st.pending?.market) add(st.pending.market, st.pending.name, '대기');
  for (const b of (lastResult?.board || []).slice(0, 5)) add(b.market, b.name, '후보');
  for (const c of (st.watch?.coins || []).slice(0, 6)) add(c.m, c.name, 'SIM');
  add('KRW-BTC', '비트코인', '');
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
// 가격 크기에 맞춘 소수 자리 (작은 코인도 눈금이 뭉개지지 않게)
export function pxFormat(v) {
  const precision = v >= 1000 ? 0 : v >= 10 ? 2 : v >= 1 ? 3 : Math.min(8, Math.max(4, 2 - Math.floor(Math.log10(v || 1)) + 2));
  return { type: 'price', precision, minMove: 1 / 10 ** precision };
}

// TradingView Lightweight Charts™ (Apache-2.0, https://www.tradingview.com/) 로 그림:
// 손가락으로 옆으로 밀기·두 손가락 확대, 누르고 있으면 십자선. 차트 오른쪽 아래 TradingView 로고는 라이선스 표시라 켜 둠
export class ChartView {
  constructor(el, info) { this.el = el; this.info = info; this.cs = []; this.lines = []; this.key = ''; }
  async ensure() {
    if (this.chart) return;
    const L = await import('../vendor/lightweight-charts.mjs');
    this.L = L;
    const mute = css('--mute') || '#8a90c0';
    this.chart = L.createChart(this.el, {
      autoSize: true,
      layout: { background: { type: L.ColorType.Solid, color: css('--panel2') || '#1b2048' }, textColor: mute, fontFamily: 'Galmuri11, monospace', fontSize: 11, attributionLogo: true },
      grid: { vertLines: { color: '#262c5a' }, horzLines: { color: '#262c5a' } },
      crosshair: { mode: L.CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#3a4180', scaleMargins: { top: 0.08, bottom: 0.24 } },
      timeScale: { borderColor: '#3a4180', timeVisible: true, secondsVisible: false, rightOffset: 4 },
      localization: { locale: 'ko-KR', priceFormatter: fmtPx },
    });
    const up = css('--up') || '#ff5a5a', dn = css('--dn') || '#4a8cff';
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
    this.e20 = this.chart.addSeries(L.LineSeries, { color: '#f3ead2aa', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    this.chart.subscribeCrosshairMove(p => {
      const i = p?.time != null ? this.cs.findIndex(c => kstSec(c.t) === p.time) : -1;
      this.showInfo(i >= 0 ? this.cs[i] : this.cs[this.cs.length - 1]);
    });
  }

  async load(api, market, unit, pos) {
    await this.ensure();
    const raw = await api.candles(market, unit, 200);
    const cs = normCandles(raw);
    const key = `${market}|${unit}`, same = key === this.key && this.cs.length;
    const range = same ? this.chart.timeScale().getVisibleLogicalRange() : null; // 15초마다 새로 받아도 보던 위치 유지
    this.cs = cs; this.key = key;
    const last = cs[cs.length - 1];
    this.candles.applyOptions({ priceFormat: pxFormat(last?.close || 1) });
    this.candles.setData(cs.map(c => ({ time: kstSec(c.t), open: c.open, high: c.high, low: c.low, close: c.close })));
    this.vol.setData(cs.map(c => ({ time: kstSec(c.t), value: c.value, color: (c.close >= c.open ? this.up : this.dn) + '66' })));
    const e = ema(cs.map(c => c.close), 20);
    this.e20.setData(cs.map((c, i) => ({ time: kstSec(c.t), value: e[i] })));
    // 보유 코인: 진입·손절·목표 점선
    for (const l of this.lines) this.candles.removePriceLine(l);
    const L3 = pos ? [[pos.entry, css('--acc') || '#ffd23f', '진입'], [pos.stop, this.dn, '손절'], [pos.target, css('--ok') || '#5ee07a', '목표']]
      .filter(([v]) => v > 0) : [];
    this.marks = L3.map(([v]) => v);
    this.lines = L3.map(([price, color, title]) => this.candles.createPriceLine({ price, color, title, lineWidth: 1, lineStyle: this.L.LineStyle.Dashed, axisLabelVisible: true }));
    if (range) this.chart.timeScale().setVisibleLogicalRange(range);
    else if (!same) this.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, cs.length - 90), to: cs.length + 3 });
    this.showInfo(last);
  }
  clear() { this.cs = []; this.key = ''; if (this.chart) { this.candles.setData([]); this.vol.setData([]); this.e20.setData([]); } this.info.textContent = '차트 불러오는 중…'; }
  showInfo(s) {
    if (!s) return;
    const chg = (s.close / s.open - 1) * 100;
    this.info.innerHTML = `<span>${s.t.slice(5, 16).replace('T', ' ')}</span> 시 <b>${fmtPx(s.open)}</b> 고 <b class="up">${fmtPx(s.high)}</b> 저 <b class="dn">${fmtPx(s.low)}</b> 종 <b>${fmtPx(s.close)}</b> <b class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</b> · 거래대금 ${Math.round(s.value / 1e6).toLocaleString('ko-KR')}백만`;
  }
}
