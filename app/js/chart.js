// 차트 탭: 빗썸 분봉 캔들 + 거래대금 + EMA20 + 보유 코인의 진입·손절·목표선 (픽셀 스타일 캔버스)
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

export class ChartView {
  constructor(canvas, info) { this.cv = canvas; this.info = info; this.cs = []; this.lines = []; this.sel = -1;
    canvas.addEventListener('pointerdown', e => this.pick(e)); canvas.addEventListener('pointermove', e => e.buttons && this.pick(e)); }

  async load(api, market, unit, pos) {
    const raw = await api.candles(market, unit, 120);
    this.cs = normCandles(raw);
    this.lines = pos ? [{ v: pos.entry, c: css('--acc'), t: '진입' }, { v: pos.stop, c: css('--dn'), t: '손절' }, { v: pos.target, c: css('--ok'), t: '목표' }] : [];
    this.sel = -1; this.draw();
  }

  geo() {
    const W = this.cv.clientWidth, H = this.cv.clientHeight;
    return { W, H, padR: this.padR || 64, top: 8, priceH: Math.round(H * 0.74), volTop: Math.round(H * 0.78), volH: Math.round(H * 0.2) };
  }

  pick(e) {
    if (!this.cs.length) return;
    const r = this.cv.getBoundingClientRect(), g = this.geo();
    const step = (g.W - g.padR) / this.cs.length;
    this.sel = Math.max(0, Math.min(this.cs.length - 1, Math.floor((e.clientX - r.left) / step)));
    this.draw();
  }

  draw() {
    const cv = this.cv, dpr = window.devicePixelRatio || 1, g = this.geo();
    cv.width = Math.round(g.W * dpr); cv.height = Math.round(g.H * dpr);
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.imageSmoothingEnabled = false;
    x.fillStyle = css('--panel2'); x.fillRect(0, 0, g.W, g.H);
    const cs = this.cs;
    if (!cs.length) { x.fillStyle = css('--mute'); x.font = '14px Galmuri11, monospace'; x.fillText('차트 불러오는 중…', 12, 24); return; }
    const up = css('--up'), dn = css('--dn'), mute = css('--mute');
    const { lo, hi } = priceRange(cs, this.lines);
    x.font = '11px Galmuri11, monospace';
    // 오른쪽 가격 눈금 칸은 가장 긴 숫자에 맞춤 (비트코인처럼 큰 가격도 잘리지 않게)
    this.padR = g.padR = Math.ceil(Math.max(...[lo, hi, cs[cs.length - 1].close].map(v => x.measureText(fmtPx(v)).width))) + 10;
    const plotW = g.W - g.padR, step = plotW / cs.length, bw = Math.max(1, Math.floor(step * 0.7));
    const Y = v => Math.round(g.top + (hi - v) / (hi - lo) * (g.priceH - g.top));
    // 가로 격자 + 가격 눈금
    x.font = '11px Galmuri11, monospace'; x.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const v = lo + (hi - lo) * i / 4, y = Y(v);
      x.fillStyle = '#2b3263'; x.fillRect(0, y, plotW, 1);
      x.fillStyle = mute; x.fillText(fmtPx(v), plotW + 4, y);
    }
    // 거래대금 막대 (최대값 기준)
    const vmax = Math.max(...cs.map(c => c.value)) || 1;
    cs.forEach((c, i) => {
      const h = Math.max(1, Math.round(c.value / vmax * g.volH)), cx = Math.floor(i * step + (step - bw) / 2);
      x.globalAlpha = 0.45; x.fillStyle = c.close >= c.open ? up : dn; x.fillRect(cx, g.volTop + g.volH - h, bw, h); x.globalAlpha = 1;
    });
    // 캔들 (한국식: 오르면 빨강, 내리면 파랑)
    cs.forEach((c, i) => {
      const cx = Math.floor(i * step + (step - bw) / 2), mid = cx + Math.floor(bw / 2);
      x.fillStyle = c.close >= c.open ? up : dn;
      x.fillRect(mid, Y(c.high), 1, Math.max(1, Y(c.low) - Y(c.high)));
      const yo = Y(Math.max(c.open, c.close)), yc = Y(Math.min(c.open, c.close));
      x.fillRect(cx, yo, bw, Math.max(1, yc - yo));
    });
    // EMA20
    const e20 = ema(cs.map(c => c.close), 20);
    x.strokeStyle = '#f3ead2aa'; x.lineWidth = 1; x.beginPath();
    e20.forEach((v, i) => { const px = i * step + step / 2; i ? x.lineTo(px, Y(v)) : x.moveTo(px, Y(v)); }); x.stroke();
    // 보유 선 (점선) + 오른쪽 이름표
    for (const l of this.lines) {
      if (!(l.v > 0)) continue;
      const y = Y(l.v); x.fillStyle = l.c;
      for (let px = 0; px < plotW; px += 6) x.fillRect(px, y, 3, 1);
      // 이름표는 왼쪽 안쪽에 (오른쪽 현재가 이름표와 겹치지 않게)
      const t = `${l.t} ${fmtPx(l.v)}`, tw = x.measureText(t).width + 6;
      x.fillRect(2, y - 7, tw, 14); x.fillStyle = css('--line'); x.fillText(t, 5, y);
    }
    // 현재가 이름표
    const last = cs[cs.length - 1], yl = Y(last.close);
    x.fillStyle = last.close >= last.open ? up : dn; x.fillRect(plotW, yl - 8, g.padR, 16);
    x.fillStyle = '#fff'; x.fillText(fmtPx(last.close), plotW + 3, yl);
    // 누른 캔들 표시
    const s = this.sel >= 0 ? cs[this.sel] : last;
    if (this.sel >= 0) { x.fillStyle = '#ffffff22'; x.fillRect(Math.floor(this.sel * step), 0, Math.ceil(step), g.H); }
    const chg = (s.close / s.open - 1) * 100;
    this.info.innerHTML = `<span>${s.t.slice(5, 16).replace('T', ' ')}</span> 시 <b>${fmtPx(s.open)}</b> 고 <b class="up">${fmtPx(s.high)}</b> 저 <b class="dn">${fmtPx(s.low)}</b> 종 <b>${fmtPx(s.close)}</b> <b class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</b> · 거래대금 ${Math.round(s.value / 1e6).toLocaleString('ko-KR')}백만`;
  }
}
