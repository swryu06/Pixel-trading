// 🎨 v194 사무실 탭 위쪽 (승인 시안): 코인 알약 · 시세 카드 · 작은 차트 · 진행 상태 · 6단계 · 실시간 발언.
//  매매·AI 는 그대로 (보여 주기만). 시세는 빗썸 공개 API (사무실 탭이 보일 때만 · 절전·숨김이면 안 받음).
import { AGENTS, nameOf, AWAY } from './office.js';
import { ENTRY_LABEL } from './journal.js';
import { row0 } from './bithumb.js'; // 🧯 v228.133
import { XTRA, XT, STRIP, stripCell, xBadge, pickable, STK_RANGE, COIN_UNITS, FOLLOW, stkSyms, stkBadge, stkMarks, drawStk, stkTitle } from './stkchart.js'; // 📈 v228.182 같은 창에 미국 주식

export const STEPS6 = [['애널리스트', '분석'], ['토론', '강혁·동헌'], ['다인', '계획'], ['리스크', '점검'], ['승우', '결재'], ['주문', '실행']]; // 🐞 v228.16 v229 다인 계획 · 성안은 다인에 합침
export const BIG6 = ['분석 중', '토론 중', '다인 계획', '리스크 점검', '승우 결재', '주문 실행'];
const ANALYST = new Set(['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'TAPE']);
// 말한 직원 → 단계 (성안은 승우 결재 전이면 리스크 단계의 계획 · 뒤면 실행)
export function stepOf(who, cur = 0) {
  if (!who || ANALYST.has(who) || who === '시장 스캔') return 0;
  if (who === 'BULL' || who === 'BEAR' || who === 'ZEN') return 1; // 도현 = 토론 심판 (토론 단계)
  if (who === 'INSP') return 2;
  if (who === 'AGGR' || who === 'NEUT' || who === 'CONS' || who === 'GUARD') return 3;
  if (who === 'ACE') return 4;
  if (who === 'BLITZ' || who === 'BGRD') return cur >= 4 ? 5 : 3;
  return -1; // 모르는 이름: 단계 그대로
}
// 진행: 지금 말한 직원의 단계 (실제 순서 그대로 · 다인이 토론 앞에 오면 앞에) · 지나온 단계는 seen 비트
//  승우는 다른 단계(토론·다인·리스크)를 거친 뒤에만 결재로 봄 (회의 중 ⭐ 점수 알림은 결재 아님)
export function advance(m, who, now) {
  let s = stepOf(who, m.step);
  if (who === 'ACE' && !((m.seen || 0) & 0b1110)) s = -1;
  if (s < 0 || s === m.step) return m;
  m.step = s; m.stepAt = now; m.seen = (m.seen || 0) | (1 << s);
  return m;
}
export const doneCount = m => { let n = 0; for (let i = 0; i < 6; i++) if (i !== m.step && (m.seen >> i) & 1) n++; return n; };
// 시안 코인 이름 (짧게) · 기본 코인
export const MAJORS = [['KRW-BTC', '비트코인'], ['KRW-ETH', '이더리움'], ['KRW-XRP', '리플'], ['KRW-SOL', '솔라나'], ['KRW-DOGE', '도지']];
const SHORT = Object.fromEntries(MAJORS);
export function floorCoins(st, last) {
  const out = [], seen = new Set();
  const add = (m, n) => { if (m && !seen.has(m)) { seen.add(m); out.push({ market: m, name: SHORT[m] || n || m.replace('KRW-', '') }); } };
  for (const p of st?.positions || []) add(p.market, p.name);
  if (st?.pending?.market) add(st.pending.market, st.pending.name);
  for (const b of (last?.board || []).slice(0, 3)) add(b.market, b.name);
  for (const [m, n] of MAJORS) add(m, n);
  return out.slice(0, 9);
}
// 큰 가격 짧게 (142,180,000 → 142.2M)
export function shortPx(v) {
  v = +v; if (!Number.isFinite(v) || v <= 0) return '—';
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e8 ? 1 : 2) + 'M';
  if (v >= 1000) return Math.round(v).toLocaleString('ko-KR');
  return v >= 10 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : String(+v.toPrecision(4));
}
export const fullPx = v => { v = +v; return !Number.isFinite(v) || v <= 0 ? '—' : v >= 100 ? Math.round(v).toLocaleString('ko-KR') : String(+v.toPrecision(5)); };
export const agoText = (t, now = Date.now()) => { const s = Math.max(0, (now - t) / 1000); return s < 60 ? '방금' : s < 3600 ? `${Math.floor(s / 60)}분 전` : `${Math.floor(s / 3600)}시간 전`; };
const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ROOM = { BULL: '토론팀 자리', BEAR: '토론팀 자리', ZEN: '토론방', INSP: '감사석', AGGR: '리스크팀', NEUT: '리스크팀', CONS: '리스크팀', BLITZ: '트레이딩', BGRD: '트레이딩', WATCH: '트레이딩', ACE: '대표실', CHIEF: '대표실' };
const roomOf = (k, p) => (p?.atSell ? '리스크팀' : p?.atMeet ? '토론방' : p?.away ? AWAY[p.away.spot]?.join(' ') || '' : ROOM[k] || (ANALYST.has(k) ? '분석팀' : '')); // 🚶 산책 중이면 간 곳
const luma = hex => { const n = parseInt(String(hex).slice(1), 16); return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114; };
export const avColor = k => { const a = AGENTS[k]; if (!a) return '#8a7f75'; return luma(a.shirt) > 190 ? (luma(a.hair) > 170 ? '#8a7f75' : a.hair) : a.shirt; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 작은 차트 (캔들 · 이동평균 2개 · 마지막 가격 표) — 한국식 오름 빨강 · 내림 파랑
export function drawMini(cv, bars, dpr = 1) {
  const w = cv.clientWidth || 200, h = cv.clientHeight || 96; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d'); if (!g) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const cs = (bars || []).slice(-32); if (cs.length < 2) { g.fillStyle = '#a0968b'; g.font = '11px sans-serif'; g.fillText('차트 받는 중…', 8, h / 2); return; }
  const UP = '#e5484d', DN = '#3b82f6', x0 = 2, y0 = 6, cw = w - 56, ch = h - 14;
  let lo = Infinity, hi = -Infinity; for (const c of cs) { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); }
  const pad = (hi - lo) * 0.08 || hi * 0.001; lo -= pad; hi += pad;
  const Y = v => y0 + (hi - v) / (hi - lo) * ch, step = cw / cs.length, bw = Math.max(1, step * 0.6);
  g.strokeStyle = 'rgba(60,40,20,0.07)'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const yy = Math.round(y0 + ch * i / 4) + 0.5; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + cw, yy); g.stroke(); }
  for (const [len, col] of [[7, '#c99a4b'], [20, '#4a6fa8']]) {
    g.strokeStyle = col; g.lineWidth = 1.1; g.beginPath();
    cs.forEach((c, i) => { const a = cs.slice(Math.max(0, i - len + 1), i + 1), m = a.reduce((s, q) => s + q.c, 0) / a.length, xx = x0 + step * i + step / 2; i ? g.lineTo(xx, Y(m)) : g.moveTo(xx, Y(m)); });
    g.stroke();
  }
  cs.forEach((c, i) => {
    const cx = x0 + step * i + step / 2, col = c.c >= c.o ? UP : DN;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1, bw * 0.18);
    g.beginPath(); g.moveTo(cx, Y(c.h)); g.lineTo(cx, Y(c.l)); g.stroke();
    const t = Y(Math.max(c.o, c.c)), b = Y(Math.min(c.o, c.c)); g.fillRect(cx - bw / 2, t, bw, Math.max(1, b - t));
  });
  const last = cs[cs.length - 1], ly = Y(last.c), col = last.c >= cs[0].o ? UP : DN;
  g.setLineDash([2, 3]); g.strokeStyle = col + '99'; g.beginPath(); g.moveTo(0, ly); g.lineTo(w - 54, ly); g.stroke(); g.setLineDash([]);
  const txt = shortPx(last.c); g.font = 'bold 10px -apple-system, sans-serif'; const tw = Math.max(40, g.measureText(txt).width + 10);
  g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(w - tw - 2, ly - 8, tw, 16, 4); else g.rect(w - tw - 2, ly - 8, tw, 16); g.fill();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, w - tw + 3, ly + 0.5);
}
const asBar = b => ({ o: +b.opening_price, h: +b.high_price, l: +b.low_price, c: +b.trade_price });

// ── 화면 연결
export function setupFloor({ engine, office, $, logs, getLast, openConsole, onBell, stk = null }) {
  const m = { step: -1, at: 0, stepAt: 0, seen: 0 }; // 지금 회의 (step -1 = 대기)
  let sel = 'KRW-BTC', unit = 60, tk = null, bars = [], barsKey = '', tkAt = 0, barsAt = 0, busyFetch = false;
  const on = () => $('#tab-office')?.classList.contains('on') && !document.hidden && !office.paused;
  // 📈 v228.182 같은 창에 주식 (ss = 고른 종목 · '' 이면 코인 그대로) · sr = 기간 단추 (3달 · 1년 · 전체)
  let ss = '', sr = '60', sv = null, sAt = 0, sTok = 0;
  const dprN = () => Math.min(2, devicePixelRatio || 1);
  function unitsLabel() {
    for (const x of $('#cc-units')?.children || []) { const k = x.dataset.u; x.textContent = ss ? STK_RANGE[k][0] : COIN_UNITS[k]; x.classList.toggle('on', ss ? k === sr : k === String(unit)); }
  }
  function symOpts() {
    const el = $('#cc-sym'); if (!el || !stk) return;
    let mk = []; try { mk = stk.marks() || []; } catch { mk = []; }
    let need = []; try { need = stk.need() || []; } catch { need = []; }
    const html = ['<option value="">🪙 코인 (위에서 고른 것)</option>', ...Object.entries(XTRA).map(([k, x]) => `<option value="${k}">${k === 'KRW=X' ? '💵' : '🇰🇷'} ${x.n}</option>`), ...stkSyms({ need, marks: mk }).map(x => `<option value="${x}">📈 ${x}${FOLLOW[x] ? ` (${FOLLOW[x]} 200일선)` : ''}</option>`)].join('');
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.value = ss;
  }
  function paintStk() { if (!ss) return; $('#cc-title').textContent = stkTitle(ss); drawStk($('#cc-cv'), { ...(sv || {}), n: STK_RANGE[sr][1] }, dprN()); }
  async function loadStk(force = false) {
    if (!ss || !stk) return;
    const t = Date.now(); if (!force && sv && t - sAt < 60e3) return paintStk();
    const sym = ss, tok = ++sTok; sAt = t;
    try {
      const a = await stk.bars(sym), r = FOLLOW[sym] ? await stk.bars(FOLLOW[sym]) : null;
      if (tok !== sTok || sym !== ss) return;
      let mk = []; try { mk = stk.marks() || []; } catch { mk = []; }
      sv = a?.bars?.length === 1 ? { bars: null, err: `지금 ${stripCell(sym, a.bars).px} · 그래프는 오늘부터 모아서 내일 보여요` } : a?.bars && XTRA[sym] ? { bars: a.bars, sym, sma: XT.sma, badge: xBadge(a.bars), marks: [], src: a.src } : a?.bars ? { bars: a.bars, badge: stkBadge(sym, a.bars, r?.bars || null), marks: stkMarks(mk, sym, a.bars), src: a.src } : { bars: null, err: a?.err || '시세 없음' };
    } catch (e) { if (tok === sTok) sv = { bars: null, err: String(e?.message || e).slice(0, 30) }; }
    paintStk();
  }
  function pickStk(sym) {
    ss = stk && pickable(sym) ? sym : ''; sv = null; sAt = 0; sTok++;
    $('#ccard')?.classList.toggle('stk', !!ss); unitsLabel(); symOpts(); paintStrip();
    if (ss) { drawStk($('#cc-cv'), { bars: [] }, dprN()); loadStk(true); } else { paintPrice(); drawMini($('#cc-cv'), bars, dprN()); }
  }
  $('#cc-sym')?.addEventListener('change', ev => pickStk(ev.target.value));
  $('#cc-sym')?.addEventListener('focus', () => symOpts());
  // 💵 v228.197 시세 줄: 환율 · 국내 3종 · 미국 4종 (누르면 아래 차트 · 한 번 더 누르면 코인으로) · 사무실 탭을 볼 때만 · 10분마다
  const cells = {}; let stripAt = 0, stripBusy = false;
  function paintStrip() {
    const el = $('#mkstrip'); if (!el || !stk) return;
    const html = STRIP.map(k => { const c = stripCell(k, cells[k]?.bars, cells[k]?.err); return `<button type="button" data-s="${esc(k)}" class="${ss === k ? 'on' : ''}" aria-pressed="${ss === k}"><small>${esc(c.n)}</small><b>${esc(c.px)}</b><i class="${c.cls}">${esc(c.chg)}</i></button>`; }).join('');
    if (el.dataset.h !== html) { const x = el.scrollLeft; el.innerHTML = html; el.dataset.h = html; el.scrollLeft = x; }
  }
  async function loadStrip() {
    try { stk?.keep?.(); } catch { /* 보기만 */ }
    const now = Date.now(); if (!stk || stripBusy || now - stripAt < XT.cacheMs + 5e3) return;
    stripBusy = true; stripAt = now;
    try { for (const k of STRIP) { try { const a = await stk.bars(k); cells[k] = a?.bars ? a : { ...a, bars: null }; } catch (e) { cells[k] = { err: String(e?.message || e) }; } paintStrip(); } if (STRIP.some(k => !cells[k]?.bars)) stripAt = Date.now() - XT.cacheMs + 60e3; /* 못 받은 칸 있으면 1분 뒤 다시 (받은 것은 기억) */ } finally { stripBusy = false; }
  }
  $('#mkstrip')?.addEventListener('click', ev => { const b = ev.target.closest('[data-s]'); if (b) pickStk(b.dataset.s === ss ? '' : b.dataset.s); });
  paintStrip();
  // 코인 알약
  function renderCoins() {
    const coins = floorCoins(engine.st, getLast());
    if (!coins.some(c => c.market === sel)) sel = coins[0]?.market || 'KRW-BTC';
    const html = coins.map(c => `<button type="button" role="tab" data-m="${esc(c.market)}" class="${c.market === sel ? 'on' : ''}" aria-selected="${c.market === sel}">${esc(c.name)}</button>`).join('');
    const box = $('#coins'); if (box && box.innerHTML !== html) box.innerHTML = html;
  }
  $('#coins')?.addEventListener('click', ev => { const b = ev.target.closest('[data-m]'); if (!b) return; if (ss) pickStk(''); if (b.dataset.m === sel) return; sel = b.dataset.m; tk = null; bars = []; barsKey = ''; renderCoins(); paintPrice(); if (!ss) drawMini($('#cc-cv'), [], devicePixelRatio || 1); fetchNow(true); });
  $('#cc-units')?.addEventListener('click', ev => { const b = ev.target.closest('[data-u]'); if (!b) return; if (ss) { sr = b.dataset.u in STK_RANGE ? b.dataset.u : '60'; unitsLabel(); paintStk(); return; } unit = b.dataset.u === 'day' ? 'day' : +b.dataset.u; for (const x of $('#cc-units').children) x.classList.toggle('on', x === b); bars = []; barsKey = ''; fetchNow(true); });
  function paintPrice() {
    const c = floorCoins(engine.st, getLast()).find(x => x.market === sel) || { name: sel.replace('KRW-', '') };
    const sym = sel.replace('KRW-', '');
    $('#pc-name').textContent = c.name; $('#pc-sym').textContent = `${sym}/KRW`; if (!ss) $('#cc-title').textContent = `빗썸 ${sym}/KRW`;
    const px = tk ? +tk.trade_price : bars.length ? bars[bars.length - 1].c : 0;
    $('#pc-px').textContent = fullPx(px);
    const r = tk && Number.isFinite(+tk.signed_change_rate) ? +tk.signed_change_rate * 100 : null, ch = $('#pc-chg');
    ch.textContent = r == null ? '—' : `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(2)}%`;
    ch.className = 'pchip ' + (r > 0 ? 'up' : r < 0 ? 'dn' : '');
    const n24 = unit === 'day' ? 1 : Math.round(1440 / unit), b24 = bars.slice(-n24); // 시세에 고가·저가가 없으면 받은 봉 24시간치로
    const day = b24.length ? { h: Math.max(...b24.map(b => b.h)), l: Math.min(...b24.map(b => b.l)) } : null;
    $('#pc-hi').textContent = shortPx(tk?.high_price ?? day?.h); $('#pc-lo').textContent = shortPx(tk?.low_price ?? day?.l);
  }
  async function fetchNow(force = false) {
    if (busyFetch || !engine?.api) return; const now = Date.now();
    const key = `${sel}|${unit}`;
    if (!force && now - tkAt < 5000 && (barsKey === key && now - barsAt < 30000)) return;
    busyFetch = true;
    try {
      const want = sel;
      const t = row0(await engine.api.ticker(want).catch(() => null)); // 🧯 v228.133 배열이 아니어도 안 터짐
      if (want === sel && t) { tk = t; tkAt = Date.now(); }
      if (barsKey !== key || Date.now() - barsAt > 30000) {
        const raw = await engine.api.candles(want, unit, 60).catch(() => null);
        if (want === sel && `${sel}|${unit}` === key && Array.isArray(raw)) { bars = raw.map(asBar).filter(b => b.c > 0); barsKey = key; barsAt = Date.now(); }
      }
    } finally { busyFetch = false; }
    paintPrice(); if (!ss) drawMini($('#cc-cv'), bars, Math.min(2, devicePixelRatio || 1));
  }
  // 진행 상태 · 6단계 · 발언
  function stage(who, step, at = 0) { // at: 회의 시작 시각 (서버 모드 폰의 snap 에서만)
    const now = Date.now();
    if (step < 0) { if (m.step >= 0) { m.lastSeen = m.seen; m.lastAt = m.at; } m.step = -1; m.at = 0; return paint(); }
    if (m.step < 0 || (step === 0 && who === '시장 스캔')) { m.step = 0; m.at = now; m.stepAt = now; m.seen = 1; m.coin = ''; }
    if (+at > 0 && +at < m.at) m.at = +at; // ⏱ v228.285 다시 이어도 경과 시간은 진짜 시작부터
    advance(m, who, now); paint();
  }
  // 매수 체결: 회의 중이면 '성안 실행' 단계 · 회의 뒤(결재 승인)면 90초 동안 '성안 실행' 으로 보여 줌
  function bought() { const now = Date.now(); if (m.step >= 0) { m.step = 5; m.stepAt = now; m.seen |= 1 << 5; } else m.boughtAt = now; paint(); }
  function paint() {
    const e = engine, now = Date.now(), cfg = e?.cfg || {}, st = e?.st || {}, last = getLast();
    const run = m.step >= 0, pend = st.pending && !st.pending.dip && !st.pending.confirm;
    // 결재 대기: 회의는 끝났지만 6단계 중 '승우 결재' 에 머묾 (지난 회의에서 지나온 단계는 완료로)
    const pAt = st.pending?.createdAt || now, fresh = m.lastAt && pAt - m.lastAt < 15 * 60e3 && pAt >= m.lastAt; // 방금 끝난 회의가 올린 결재인지 (대기 작전 도착 결재는 회의 없이)
    const exe0 = !run && !pend && m.boughtAt && now - m.boughtAt < 90e3;
    // 🔧 방금 산 보유 (회의 아닌 코드 매수일 수 있음 → 지난 회의 코인·단계로 보여 주지 않음)
    const nb = exe0 ? (st.positions || []).filter(p => p && (p.openedAt || 0) >= m.boughtAt - 120e3).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0))[0] : null;
    const exe = exe0 && !!nb; // 🔧 v212.1 새 보유가 없으면 (걸러짐·안 사짐) '성안 실행' 안 띄움
    const fromMeet = !!(nb && last && last.market === nb.market && m.lastAt && m.boughtAt - m.lastAt < 30 * 60e3);
    const fresh2 = exe && fromMeet;
    const nbLane = nb ? (ENTRY_LABEL[nb.via] || (nb.scout ? '🚩 선발대' : '')) : '';
    const v = run ? m : exe ? { step: 5, seen: (fresh2 ? (m.lastSeen || 1) & 0b11111 : 0) | 0b110000, stepAt: m.boughtAt, at: fresh2 ? m.lastAt : m.boughtAt } : pend ? { step: 4, seen: (fresh ? (m.lastSeen || 1) & 0b1111 : 0) | 0b10000, stepAt: pAt, at: fresh ? m.lastAt : pAt } : null;
    const nBusy = Object.entries(office.people).filter(([k, p]) => ANALYST.has(k) && p.busy).length;
    const stName = $('#stage-name')?.textContent || '';
    const big = run ? BIG6[m.step] : exe ? BIG6[5] : pend ? '승우 결재' : /다시 보기/.test(stName) ? '다시 보기' : '대기 중';
    const sub = run && m.step === 0 && nBusy ? `애널리스트 ${nBusy}명 동시 분석 중` : run ? stName : exe ? `${nb ? `${nb.name} ` : ''}매수 주문을 넣었어요${nbLane && !fromMeet ? ` (${nbLane})` : ''}` : pend ? `${st.pending.name || ''} 매수 · 대표님 결재를 기다려요` : /다시 보기/.test(stName) ? stName : ($('#bar-msg')?.textContent || '');
    const el = v ? mmss(now - v.at) : '';
    const set = (id, v) => { const x = $(id); if (x && x.textContent !== v) x.textContent = v; };
    set('#oh-stage', run ? (m.step === 0 && nBusy ? `애널리스트 ${nBusy}명 동시 분석 중` : `${BIG6[m.step]} · ${stName}`) : exe ? '주문 실행 · 매수 주문' : pend ? `승우 결재 대기 · ${st.pending.name || ''}` : big);
    set('#oh-el', v ? `경과 ${el}` : e?.timer ? '근무 중' : '대기');
    set('#st-coin', exe && nb ? nb.name : pend && !run ? st.pending.name || '—' : run ? m.coin || (last && last.at >= m.at && last.name) || '전체 코인' : last?.name || '전체 코인');
    const scalp = cfg.style !== 'swing', every = (() => { try { return e.everyMin(); } catch { return cfg.analysisEveryMin || 15; } })();
    set('#st-mode', `${scalp ? '스캘핑' : '스윙'} · ${every}분 주기${st.auto?.on ? ' · ⚡ 오토' : ''}`);
    set('#st-big', big); set('#st-sub', sub || '—'); set('#st-el', v ? el : '0:00');
    const done = v ? doneCount(v) : 0; set('#st-done', `${done}/6`);
    const pr = $('#st-prog'); if (pr) pr.style.width = `${Math.max(4, Math.round(done / 6 * 100))}%`;
    $('#stcard')?.classList.toggle('run', !!v);
    const sh = STEPS6.map(([a, b], i) => {
      const cls = !v ? 'off' : i === v.step ? 'on' : (v.seen >> i) & 1 ? 'done' : 'off';
      const small = cls === 'on' ? `${b.split('·')[0]} ${mmss(now - v.stepAt)}` : b;
      return `${i ? `<div class="line${v && (v.seen >> i) & 1 && (v.seen >> (i - 1)) & 1 ? ' done' : ''}"></div>` : ''}<div class="step ${cls}"><span class="ring"></span><b>${a}</b><small>${esc(small)}</small></div>`;
    }).join('');
    const sb = $('#steps'); if (sb && sb.innerHTML !== sh) sb.innerHTML = sh;
    // 실시간 발언 (콘솔 마지막 줄)
    const l = [...logs].reverse().find(x => x.who !== 'SYS');
    if (l) {
      const k = l.who, w = nameOf(k) || k;
      const av = $('#fd-av'); if (av.textContent !== w[0]) av.textContent = w[0]; av.style.background = avColor(k);
      set('#fd-who', w); set('#fd-room', roomOf(k, office.people[k])); set('#fd-t', agoText(l.t, now));
      const tx = String(l.text || '').replace(/\s+/g, ' '); set('#fd-txt', tx.length > 160 ? tx.slice(0, 158) + '…' : tx);
    }
  }
  $('#feed')?.addEventListener('click', () => openConsole?.());
  $('#b-bell')?.addEventListener('click', () => onBell?.());
  let n = 0;
  const timer = setInterval(() => {
    if (document.hidden || office.paused) return;
    n++; paint();
    const bell = document.getElementById('bell'); $('#bell-dot')?.classList.toggle('hide', !bell || bell.classList.contains('hide'));
    // ☰ 안에 숨은 경고 칩(다른 창이 매매 중 · 정리 시간 · 경제 일정)이 켜져 있으면 ☰ 에 점 · 실전이면 버전 알약 옆에 '실전'
    const shown = id => { const x = $(id); return !!x && !x.hidden && !x.classList.contains('hide'); };
    $('#b-menu')?.classList.toggle('warn', shown('#rochip') || shown('#hourchip') || shown('#macrochip'));
    const md = $('#mode'), live = !!md?.classList.contains('live'), lv = $('#ver-live');
    if (lv) { lv.classList.toggle('hide', !live); const t = (md?.textContent || '').replace(/^\S+\s*/, ''); if (live && lv.textContent !== t) lv.textContent = t; }
    if (on() && n % 5 === 1) fetchNow(false);
    if (on() && n % 5 === 3) loadStrip(); // 💵 10분 기억
    if (on() && ss && n % 60 === 7) loadStk(false); // 📈 1분마다 (엔진 일봉 · 전달 서버는 30분 기억)
  }, 1000);
  renderCoins(); paintPrice(); paint(); fetchNow(true); symOpts();
  const coin = name => { if (m.step >= 0 && name) { m.coin = String(name); paint(); } }; // 🤝 합의 카드가 알려 준 이번 회의 코인
  return { stage, bought, coin, paint, render: () => { renderCoins(); paint(); }, sel: () => sel, stk: () => ss, pickStk, state: () => ({ ...m }), stop: () => clearInterval(timer) };
}
