// 📈 v228.182 사무실 위 작은 차트 창에 미국 주식 (코인 그대로 + 📈 VOO · SPXL · TQQQ · NVDL · TSLL 은 장부가 쓸 때만)
//  일봉만 · 200일선 (수정 종가로 셈 → 그날 종가 눈금으로 옮겨 그림 · 판단과 같은 값) · 200일선 위/아래 % 배지
//  NVDL · TSLL 은 🎯 스윙이라 SPXL 200일선을 따라감 (배지도 SPXL 기준) · 장부 거래 🤖 태민 매수 ▲ · 📡 지훈 매도 ▼
//  시세: 이 기계 주식 엔진이 이미 받은 일봉 먼저 → 없으면 (보기만 폰) 전달 서버 /yahoo/chart/종목 (GET · 30분 기억)
//  새 주소 없음 · 토스 키 없음 · 주문 없음 (보여 주기만)
import { yhBars, YH_PATH } from './stockmock.js';

export const STK_CH = Object.freeze({ base: Object.freeze(['VOO', 'SPXL', 'TQQQ', 'NVDL']), opt: 'TSLL', sma: 200, cacheMs: 30 * 60e3, timeoutMs: 12e3, lineAt: 100 });
// 코인 탭 단추 (15분 · 1시간 · 1일) 자리를 주식이면 기간으로
export const STK_RANGE = Object.freeze({ 15: Object.freeze(['3달', 63]), 60: Object.freeze(['1년', 252]), day: Object.freeze(['전체', 0]) });
export const COIN_UNITS = Object.freeze({ 15: '15분', 60: '1시간', day: '1일' });
export const FOLLOW = Object.freeze({ NVDL: 'SPXL', TSLL: 'SPXL' }); // 🎯 스윙은 SPXL 200일선만
const SYM_RE = /^[A-Z]{1,6}$/;

// 고를 수 있는 종목: 기본 4 + TSLL 은 장부가 쓸 때만 (받을 종목에 있거나 거래가 있으면)
export function stkSyms({ need = [], marks = [] } = {}) {
  const tsll = (Array.isArray(need) && need.includes(STK_CH.opt)) || (Array.isArray(marks) && marks.some(m => m?.[1] === STK_CH.opt));
  return [...STK_CH.base, ...(tsll ? [STK_CH.opt] : [])];
}
// 200일선 (수정 종가 단순 평균) → 봉마다 { adj, px } (px = 그날 종가 눈금 · 앞 199개는 null)
export function smaLine(bars, n = STK_CH.sma) {
  const L = Array.isArray(bars) ? bars.length : 0, out = new Array(L).fill(null), val = b => (+b.ac > 0 ? +b.ac : +b.c > 0 ? +b.c : NaN);
  let s = 0;
  for (let i = 0; i < L; i++) {
    s += val(bars[i]); if (i >= n) s -= val(bars[i - n]);
    if (i >= n - 1 && Number.isFinite(s)) { const adj = s / n, a = val(bars[i]), c = +bars[i].c; out[i] = { adj, px: c > 0 && a > 0 ? adj * c / a : adj }; }
  }
  return out;
}
// 배지: 그 종목(스윙은 SPXL) 마지막 봉이 200일선 위인가 (같으면 위 · 엔진 'gte' 와 같음)
export function stkBadge(sym, bars, refBars = null) {
  const ref = FOLLOW[sym] || sym, src = FOLLOW[sym] ? refBars : bars;
  if (!Array.isArray(src) || src.length < STK_CH.sma) return null;
  const ln = smaLine(src), i = src.length - 1, p = ln[i];
  if (!p) return null;
  const a = +src[i].ac > 0 ? +src[i].ac : +src[i].c, pct = (a / p.adj - 1) * 100, up = a >= p.adj;
  return { ref, up, pct: Math.round(pct * 10) / 10, text: `${ref !== sym ? `${ref} ` : ''}200일선 ${up ? '위' : '아래'} ${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(1)}%` };
}
// 장부 거래 [[날짜, 종목, 'b'|'s']] → 봉 자리 { i, side } (그 날짜 봉 · 없으면 다음 장 날 · 범위 밖은 버림 · 같은 자리 같은 쪽은 하나)
export function stkMarks(marks, sym, bars) {
  if (!Array.isArray(marks) || !Array.isArray(bars) || !bars.length) return [];
  const out = [], seen = new Set();
  for (const m of marks) {
    if (!Array.isArray(m) || m[1] !== sym || (m[2] !== 'b' && m[2] !== 's')) continue;
    const d = String(m[0]); if (d < bars[0].d || d > bars[bars.length - 1].d) continue;
    const i = bars.findIndex(b => b.d >= d); if (i < 0) continue;
    const k = `${i}${m[2]}`; if (seen.has(k)) continue;
    seen.add(k); out.push({ i, side: m[2] });
  }
  return out;
}
// 이 기계 장부 거래 → 같은 모양 (서버 상태 'sl' 의 mk 와 같음)
export function marksOf(trades) {
  return (Array.isArray(trades) ? trades : []).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.d || '')) && (x.side === 'buy' || x.side === 'sell') && SYM_RE.test(String(x.sym || 'SPXL'))).map(x => [String(x.d), String(x.sym || 'SPXL'), x.side === 'buy' ? 'b' : 's']);
}

// ── 📥 시세: 엔진 일봉 → 전달 서버 (30분 기억 · 실패면 옛 것 · 그것도 없으면 오류 글)
export function makeStkSource({ local = () => null, base = () => '', key = () => '', fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now() } = {}) {
  const C = new Map(), busy = new Map();
  async function relay(sym) {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 없음');
    const r = await fetchImpl(b + YH_PATH.chart(sym), { method: 'GET', headers: { 'x-relay-key': String(key() || '') }, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(STK_CH.timeoutMs) });
    if (!r.ok) throw new Error(r.status === 403 ? '서버 비밀번호가 달라요' : `시세 응답 ${r.status}`);
    const bars = yhBars(await r.json()); if (bars.length < 2) throw new Error('일봉 없음');
    return bars;
  }
  async function get(sym) {
    if (!STK_CH.base.includes(sym) && sym !== STK_CH.opt) return { bars: null, src: 'none', err: '모르는 종목' };
    let lb = null; try { lb = local(sym); } catch { lb = null; }
    if (Array.isArray(lb) && lb.length >= 2) return { bars: lb, src: 'engine' };
    const t = now(), c = C.get(sym);
    if (c && t - c.at < STK_CH.cacheMs) return { bars: c.bars, src: 'relay' };
    if (!busy.has(sym)) busy.set(sym, relay(sym).finally(() => busy.delete(sym)));
    try { const bars = await busy.get(sym); C.set(sym, { at: now(), bars }); return { bars, src: 'relay' }; } catch (e) {
      if (c) return { bars: c.bars, src: 'relay', stale: true };
      return { bars: null, src: 'none', err: String(e?.message || e).slice(0, 40) };
    }
  }
  return { get, drop: () => C.clear(), size: () => C.size };
}

// ── 🎨 그리기 (코인 작은 차트와 같은 모양 · 한국식 오름 빨강 · 내림 파랑)
const UP = '#e5484d', DN = '#3b82f6', SMA_C = '#d98a1c', BUY_C = '#14975a', SELL_C = '#7c3aed';
const usd = v => (+v >= 1000 ? `$${Math.round(+v).toLocaleString('en-US')}` : `$${(+v).toFixed(2)}`);
export function drawStk(cv, v, dpr = 1) {
  const w = cv.clientWidth || 200, h = cv.clientHeight || 96; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d'); if (!g) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const all = v?.bars || [];
  if (all.length < 2) { g.fillStyle = '#a0968b'; g.font = '11px sans-serif'; g.fillText(v?.err ? `주식 차트 못 받음 (${v.err})` : '일봉 받는 중…', 8, h / 2); return; }
  const n = v.n > 0 ? Math.min(v.n, all.length) : all.length, s0 = all.length - n, cs = all.slice(s0), ln = smaLine(all).slice(s0);
  const x0 = 2, y0 = 18, cw = w - 56, ch = h - y0 - 4;
  let lo = Infinity, hi = -Infinity;
  cs.forEach((c, i) => { lo = Math.min(lo, c.l, ln[i]?.px ?? Infinity); hi = Math.max(hi, c.h, ln[i]?.px ?? -Infinity); });
  const pad = (hi - lo) * 0.08 || hi * 0.001; lo -= pad; hi += pad;
  const Y = q => y0 + (hi - q) / (hi - lo) * ch, step = cw / cs.length, bw = Math.max(1, step * 0.6), X = i => x0 + step * i + step / 2;
  g.strokeStyle = 'rgba(60,40,20,0.07)'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const yy = Math.round(y0 + ch * i / 4) + 0.5; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + cw, yy); g.stroke(); }
  if (cs.length > STK_CH.lineAt) { // 봉이 많으면 종가 선 (작은 창에서 1px 아래 봉은 안 보임)
    g.strokeStyle = '#5b5148'; g.lineWidth = 1.1; g.beginPath();
    cs.forEach((c, i) => (i ? g.lineTo(X(i), Y(c.c)) : g.moveTo(X(i), Y(c.c)))); g.stroke();
  } else cs.forEach((c, i) => {
    const col = c.c >= c.o ? UP : DN; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1, bw * 0.18);
    g.beginPath(); g.moveTo(X(i), Y(c.h)); g.lineTo(X(i), Y(c.l)); g.stroke();
    const t = Y(Math.max(c.o, c.c)), b = Y(Math.min(c.o, c.c)); g.fillRect(X(i) - bw / 2, t, bw, Math.max(1, b - t));
  });
  g.strokeStyle = SMA_C; g.lineWidth = 1.5; g.beginPath(); let on = false;
  ln.forEach((p, i) => { if (!p) { on = false; return; } if (on) g.lineTo(X(i), Y(p.px)); else { g.moveTo(X(i), Y(p.px)); on = true; } }); g.stroke();
  // 🤖 태민 매수 ▲ (봉 아래) · 📡 지훈 매도 ▼ (봉 위)
  for (const m of v.marks || []) {
    const i = m.i - s0; if (i < 0 || i >= cs.length) continue;
    const c = cs[i], x = X(i), buy = m.side === 'b', y = buy ? Math.min(y0 + ch + 2, Y(c.l) + 3) : Math.max(y0 - 2, Y(c.h) - 3);
    g.fillStyle = buy ? BUY_C : SELL_C; g.beginPath();
    if (buy) { g.moveTo(x, y); g.lineTo(x - 4, y + 6); g.lineTo(x + 4, y + 6); } else { g.moveTo(x, y); g.lineTo(x - 4, y - 6); g.lineTo(x + 4, y - 6); }
    g.closePath(); g.fill();
  }
  // 배지 (왼쪽 위) · 범례
  g.font = 'bold 9.5px -apple-system, sans-serif'; g.textBaseline = 'middle';
  let bx = 2;
  if (v.badge) {
    const t = v.badge.text, tw = g.measureText(t).width + 10;
    g.fillStyle = v.badge.up ? '#fde5e4' : '#e3edfd'; g.beginPath(); if (g.roundRect) g.roundRect(bx, 2, tw, 13, 4); else g.rect(bx, 2, tw, 13); g.fill();
    g.fillStyle = v.badge.up ? '#d9363e' : '#2f6fdf'; g.fillText(t, bx + 5, 9); bx += tw + 4;
  }
  g.font = '9px -apple-system, sans-serif'; g.fillStyle = SMA_C; g.fillText('━200일', bx, 9); bx += g.measureText('━200일').width + 4;
  if ((v.marks || []).some(m => m.i >= s0)) { g.fillStyle = BUY_C; g.fillText('▲태민', bx, 9); bx += g.measureText('▲태민').width + 3; g.fillStyle = SELL_C; g.fillText('▼지훈', bx, 9); }
  // 마지막 값 표
  const last = cs[cs.length - 1], ly = Y(last.c), col = last.c >= cs[0].o ? UP : DN;
  g.setLineDash([2, 3]); g.strokeStyle = col + '99'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, ly); g.lineTo(w - 54, ly); g.stroke(); g.setLineDash([]);
  const txt = usd(last.c); g.font = 'bold 10px -apple-system, sans-serif'; const tw = Math.max(40, g.measureText(txt).width + 10);
  g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(w - tw - 2, ly - 8, tw, 16, 4); else g.rect(w - tw - 2, ly - 8, tw, 16); g.fill();
  g.fillStyle = '#fff'; g.fillText(txt, w - tw + 3, ly + 0.5);
}
// 창 제목
export const stkTitle = sym => `📈 ${sym} 일봉${FOLLOW[sym] ? ` (${FOLLOW[sym]}선)` : ''}`;
