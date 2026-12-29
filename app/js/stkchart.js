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
// 💵 v228.197 환율 · 국내 3종 (보여 주기만 · 매매 판단에 안 씀 · 전달 서버 /yahoo/chart 만 · 20일선)
export const XTRA = Object.freeze({
  'KRW=X': Object.freeze({ n: '달러 환율', s: '환율', dg: 1 }), '091160.KS': Object.freeze({ n: 'KODEX 반도체', s: '반도체', dg: 0 }),
  '229200.KS': Object.freeze({ n: 'KODEX 코스닥150', s: '코스닥150', dg: 0 }), '069500.KS': Object.freeze({ n: 'KODEX 200', s: '코스피200', dg: 0 }),
});
export const XT = Object.freeze({ sma: 20, cacheMs: 10 * 60e3 });
export const STRIP = Object.freeze([...Object.keys(XTRA), 'VOO', 'SPXL', 'TQQQ', 'NVDL']);
const isX = s => Object.hasOwn(XTRA, String(s));
export const pickable = s => isX(s) || SYM_RE.test(String(s || ''));
export const fmtPx = (sym, v) => (!(+v > 0) ? '—' : isX(sym) ? `${(+v).toLocaleString('ko-KR', { minimumFractionDigits: XTRA[sym].dg, maximumFractionDigits: XTRA[sym].dg })}원` : usd(v));
// 야후 일봉 → 봉 (그 시장 날짜 · 빈 봉 버림 · 같은 날은 마지막 것)
export function xBars(j) {
  const r = j?.chart?.result?.[0], ts = r?.timestamp, q = r?.indicators?.quote?.[0]; if (!Array.isArray(ts) || !q) return [];
  const off = +r.meta?.gmtoffset || 0, m = new Map();
  ts.forEach((t, i) => { const o = +q.open?.[i], c = +q.close?.[i]; if (!(o > 0 && c > 0 && +t > 0)) return; const d = new Date((+t + off) * 1000).toISOString().slice(0, 10); m.set(d, { d, t: t * 1000, o, h: Math.max(+q.high?.[i] || 0, o, c), l: Math.min(+q.low?.[i] || Infinity, o, c), c, ac: c }); });
  return [...m.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
}
// 📈 v228.199 서버 재설치 없이: 서버 앱이 토스 조회 길(이미 있음)로 환율·국내 3종을 받아 저장소 'mktq' 에 → 폰은 '서버 기록 보기' 로 자동으로 받음 (조회만 · 주문 없음)
export const MQ = Object.freeze({ key: 'mktq', everyMs: 10 * 60e3, keep: 60, fxKeep: 120, staleMs: 4 * 864e5 });
const kD = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10), D_RE = /^\d{4}-\d{2}-\d{2}$/;
const mqRow = r => Array.isArray(r) && D_RE.test(String(r[0])) && [1, 2, 3, 4].every(i => +r[i] > 0);
export function mqBars(st, sym) { // 저장값 → 봉
  const a = !st || typeof st !== 'object' ? null : sym === 'KRW=X' ? st.fx : isX(sym) ? st.kr?.[String(sym).slice(0, 6)] : null;
  return (Array.isArray(a) ? a : []).filter(mqRow).map(([d, o, h, l, c]) => ({ d, t: Date.parse(d), o: +o, h: +h, l: +l, c: +c, ac: +c }));
}
export function mqPut(st, { fx = 0, kr = {} } = {}, now = Date.now()) { // 새 값 합치기 (환율은 하루 봉으로 모음)
  const o = st && typeof st === 'object' ? st : {}, F = (Array.isArray(o.fx) ? o.fx : []).filter(mqRow), K = { ...(o.kr || {}) }; let ch = false;
  if (+fx > 500 && +fx < 5000) { const d = kD(now), v = +(+fx).toFixed(2), i = F.findIndex(r => r[0] === d); if (i < 0) F.push([d, v, v, v, v]); else { const r = F[i]; F[i] = [d, r[1], Math.max(r[2], v), Math.min(r[3], v), v]; } ch = true; }
  for (const [k, b] of Object.entries(kr)) { const a = (Array.isArray(b) ? b : []).map(x => [x.d, +x.o, +x.h, +x.l, +x.c]).filter(mqRow).slice(-MQ.keep); if (a.length >= 2) { K[k] = a; ch = true; } }
  return ch ? { at: now, fx: F.slice(-MQ.fxKeep), kr: K } : null;
}
export async function mqPull(run, { load, save, now = () => Date.now() } = {}) { // 서버 앱만 (run = 토스 길 · 'snap' · 'krCandles' 조회만)
  if (typeof run !== 'function') return false;
  const got = { fx: 0, kr: {} };
  try { const s = await run('snap'); if (s?.ok) got.fx = +s.fx || 0; else if (/키 없음|길 없음/.test(String(s?.why || ''))) return false; } catch { /* 환율만 */ }
  for (const k of Object.keys(XTRA)) { if (k === 'KRW=X') continue; const c = k.slice(0, 6); try { const r = await run('krCandles', { sym: c, count: MQ.keep }); if (r?.ok) got.kr[c] = r.bars; } catch { /* 그 종목만 */ } }
  const n = mqPut(load(MQ.key, null), got, now()); if (n) save(MQ.key, n); return !!n;
}
// 마지막 값 · 전날 대비 %
export function lastChg(bars) { const n = Array.isArray(bars) ? bars.length : 0; if (n < 2) return null; const a = +bars[n - 1].c, b = +bars[n - 2].c; return a > 0 && b > 0 ? { px: a, pct: (a / b - 1) * 100, d: bars[n - 1].d } : null; }
const pctT = p => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(2)}%`;
export function xBadge(bars) { const x = lastChg(bars); return x ? { up: x.pct >= 0, pct: x.pct, text: `전날보다 ${pctT(x.pct)}` } : null; }
// 시세 줄 한 칸 (글자만 · 못 받으면 까닭)
export function stripCell(sym, bars, err = '') {
  const x = lastChg(bars), n = isX(sym) ? XTRA[sym].s : sym;
  if (!x && bars?.length === 1 && +bars[0].c > 0) return { sym, n, px: fmtPx(sym, bars[0].c), chg: '오늘부터 모음', cls: '' }; // 📈 v228.199
  return { sym, n, px: x ? fmtPx(sym, x.px) : '—', chg: x ? pctT(x.pct) : err ? (isX(sym) ? (/서버 새 버전/.test(err) ? '서버 새 버전 뒤' : '서버가 받는 중') : '못 받음') : '…', cls: x ? (x.pct > 0 ? 'up' : x.pct < 0 ? 'dn' : '') : '' };
}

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
export function makeStkSource({ srv = () => null, note = () => '', local = () => null, base = () => '', key = () => '', fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now() } = {}) {
  const C = new Map(), busy = new Map();
  async function relay(sym) {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 없음');
    const r = await fetchImpl(b + YH_PATH.chart(sym), { method: 'GET', headers: { 'x-relay-key': String(key() || '') }, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(STK_CH.timeoutMs) });
    if (!r.ok) throw new Error(r.status === 403 ? '서버 비밀번호가 달라요' : `시세 응답 ${r.status}`);
    const j = await r.json(), bars = isX(sym) ? xBars(j) : yhBars(j); if (bars.length < 2) throw new Error('일봉 없음');
    return bars;
  }
  async function get(sym) {
    if (!STK_CH.base.includes(sym) && sym !== STK_CH.opt && !isX(sym)) return { bars: null, src: 'none', err: '모르는 종목' };
    let lb = null; try { lb = isX(sym) ? null : local(sym); } catch { lb = null; }
    if (Array.isArray(lb) && lb.length >= 2) return { bars: lb, src: 'engine' };
    let sb = null; if (isX(sym)) { try { sb = mqBars(srv(), sym); } catch { sb = null; } if (sym !== 'KRW=X' && sb?.length >= 2 && now() - sb.at(-1).t < MQ.staleMs * 2) return { bars: sb, src: 'srv' }; } // 📈 v228.199 서버 앱이 받은 것 먼저 (환율은 옛 날짜가 많은 길 먼저 → 안 되면 서버 것)
    const t = now(), c = C.get(sym);
    if (c && t - c.at < (isX(sym) ? XT.cacheMs : STK_CH.cacheMs)) return { bars: c.bars, src: 'relay' };
    if (!busy.has(sym)) busy.set(sym, relay(sym).finally(() => busy.delete(sym)));
    try { const bars = await busy.get(sym); C.set(sym, { at: now(), bars }); return { bars, src: 'relay' }; } catch (e) {
      if (c) return { bars: c.bars, src: 'relay', stale: true };
      if (sb?.length) return { bars: sb, src: 'srv' };
      if (isX(sym)) { let w = ''; try { w = String(note() || ''); } catch { w = ''; } return { bars: null, src: 'none', err: w || '서버가 받는 중' }; } // 🔄 v228.200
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
  const n = v.n > 0 ? Math.min(v.n, all.length) : all.length, s0 = all.length - n, cs = all.slice(s0), ln = smaLine(all, v.sma || STK_CH.sma).slice(s0);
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
  g.font = '9px -apple-system, sans-serif'; g.fillStyle = SMA_C; const lg = `━${v.sma || STK_CH.sma}일`; g.fillText(lg, bx, 9); bx += g.measureText(lg).width + 4;
  if ((v.marks || []).some(m => m.i >= s0)) { g.fillStyle = BUY_C; g.fillText('▲태민', bx, 9); bx += g.measureText('▲태민').width + 3; g.fillStyle = SELL_C; g.fillText('▼지훈', bx, 9); }
  // 마지막 값 표
  const last = cs[cs.length - 1], ly = Y(last.c), col = last.c >= cs[0].o ? UP : DN;
  g.setLineDash([2, 3]); g.strokeStyle = col + '99'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, ly); g.lineTo(w - 54, ly); g.stroke(); g.setLineDash([]);
  const txt = v.sym ? fmtPx(v.sym, last.c).replace('원', '') : usd(last.c); g.font = 'bold 10px -apple-system, sans-serif'; const tw = Math.max(40, g.measureText(txt).width + 10);
  g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(w - tw - 2, ly - 8, tw, 16, 4); else g.rect(w - tw - 2, ly - 8, tw, 16); g.fill();
  g.fillStyle = '#fff'; g.fillText(txt, w - tw + 3, ly + 0.5);
}
// 창 제목
export const stkTitle = sym => isX(sym) ? `${sym === 'KRW=X' ? '💵' : '🇰🇷'} ${XTRA[sym].n}` : `📈 ${sym} 일봉${FOLLOW[sym] ? ` (${FOLLOW[sym]}선)` : ''}`;
