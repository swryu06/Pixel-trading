// 📅 v228.69 월간 손익표 (일지에서 · 보기·내려받기만 · 매매 안 바꿈)
//  · 거래마다: 날짜(한국) · 코인 · 매수가 · 매도가 · 수량 · 수수료 · 실현 손익(원) + 합계 · 수수료 합계 · 길별 합계
//  · 수량·매수 금액: 판 때 붙인 trade.mr (이번 버전부터) · 없으면 손익÷수익률로 어림 (표에 '추정')
//  · 매달 1일 09:05(한국) 서버가 지난달 요약 + CSV 파일을 텔레그램으로 (api.telegram.org 만 · sendDocument)
//  · 키·서버 비밀번호·토큰은 절대 안 넣음 (마지막에 한 번 더 지움)
import { load, save } from './store.js';
import { TG, tgTok, tgReady, tgSend, tgMuted } from './notify.js';
import { ENTRY_LABEL } from './journal.js';
import { SECRET_KEYS } from './backup.js';

export const MR = Object.freeze({ key: 'monthRepSt', hourKst: 9, minKst: 5, lastHourKst: 23, retryMs: 10 * 60e3, timeoutMs: 8000, maxTry: 6 });
const fin = Number.isFinite;
export const mrMode = cfg => (cfg?.monthRep === 'off' ? 'off' : 'on');
const KST = 9 * 3600e3;
export const kstYm = ms => new Date(ms + KST).toISOString().slice(0, 7);
export const prevYm = ym => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const won = n => Math.round(n);
const MODE_KO = { live: '실전', hand: '직접', dry: '모의' };
const WHY_KO = { stop: '손절', trailstop: '추적 손절', target: '목표가', partial: '분할 익절', time: '시간 손절', warning: '유의 지정', upwarning: '업비트 유의', manual: '직접 매도', autoend: '오토 끝 정리', srvoff: '서버 끄기 정리', scalptime: '스캘핑 시간', scalpmax: '스캘핑 최대 시간', meetsell: '매도 회의', meethalf: '매도 회의 절반', gone: '수동 정리', bestop: '본전 손절', stale: '오래 보유', cutoff: '마감 정리' };

// 이 모드의 그 달 거래 (실전·직접은 같이 · 모의는 따로)
export function mrTrades(trades, ym, mode = 'dry') {
  const want = mode === 'dry' ? ['dry'] : ['live', 'hand'];
  return (Array.isArray(trades) ? trades : []).filter(t => t && fin(+t.pnl) && t.at && kstYm(Date.parse(t.at)) === ym && want.includes(t.mode || 'dry'))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
// 한 줄 (fee: ⚙ 수수료 % · 한쪽)
export function mrRow(t, fee = 0.04, cfg = {}) {
  const f = fee / 100, ms = Date.parse(t.at), k = new Date(ms + KST).toISOString();
  let c = +t.mr?.c, q = +t.mr?.q, est = false;
  if (!(c > 0)) { c = +t.pct ? +t.pnl / (+t.pct / 100) : 0; est = true; }
  if (!(q > 0)) { q = +t.entry > 0 && c > 0 ? c / (1 + f) / +t.entry : 0; est = true; }
  const out = c + +t.pnl, fees = c > 0 ? c * f / (1 + f) + Math.max(0, out) * f / (1 - f) : 0; // 산 금액(수수료 포함) · 판 금액(수수료 뺀 것)
  return { d: k.slice(0, 10), tm: k.slice(11, 16), no: String(t.no || ''), name: mrScrub(String(t.name || t.market || ''), cfg).slice(0, 30), m: String(t.market || ''), lane: ENTRY_LABEL[t.via || 'meet'] || String(t.via), mode: MODE_KO[t.mode] || '모의', buy: +t.entry || 0, sell: +t.exit || 0, q, c: won(c), fee: won(fees), pnl: won(+t.pnl), pct: fin(+t.pct) ? +t.pct : 0, why: t.gone ? '수동 정리' : WHY_KO[t.why] || String(t.why || ''), est };
}
// 표 전체: 줄 · 합계 · 길별
export function mrBuild(trades, ym, { mode = 'dry', fee = 0.04, cfg = {} } = {}) {
  const rows = mrTrades(trades, ym, mode).map(t => mrRow(t, fee, cfg)); // 이름은 자르기 전에 비밀 값 지움
  const sum = rows.reduce((a, r) => a + r.pnl, 0), fees = rows.reduce((a, r) => a + r.fee, 0), win = rows.filter(r => r.pnl > 0).length;
  const lanes = {};
  for (const r of rows) { const l = (lanes[r.lane] ||= { n: 0, pnl: 0, fee: 0 }); l.n++; l.pnl += r.pnl; l.fee += r.fee; }
  return { ym, mode, rows, n: rows.length, win, sum, fees, buyTot: rows.reduce((a, r) => a + r.c, 0), lanes, est: rows.some(r => r.est) };
}
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s) && !/^-?\d/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; // 엑셀 수식으로 안 읽히게
const nfx = (v, d = 8) => (fin(+v) ? String(+(+v).toFixed(d)) : '');
// 비밀 값이 들어 있으면 지움 (마지막 안전망)
export function mrScrub(text, cfg = {}) {
  let s = String(text);
  for (const k of SECRET_KEYS) { const v = cfg?.[k]; if (typeof v === 'string' && v.trim().length >= 6) s = s.split(v.trim()).join('***'); }
  return s.replace(/\d{5,}:[A-Za-z0-9_-]{30,}/g, '***');
}
// CSV (엑셀용 UTF-8 BOM 은 bom=true 일 때 앞에)
export function mrCsv(rep, { bom = true, cfg = {} } = {}) {
  const L = [];
  L.push(['날짜(한국)', '시각', '번호', '코인', '마켓', '길', '방식', '매수가', '매도가', '수량', '매수 금액(원)', '수수료(원·추정)', '실현 손익(원)', '수익률(%)', '매도 이유', '비고'].map(cell).join(','));
  for (const r of rep.rows) L.push([r.d, r.tm, r.no, r.name, r.m, r.lane, r.mode, nfx(r.buy), nfx(r.sell), nfx(r.q), r.c, r.fee, r.pnl, r.pct.toFixed(2), r.why, r.est ? '수량·금액 추정' : ''].map(cell).join(','));
  L.push('');
  L.push(['합계', '', '', `${rep.n}건 (이익 ${rep.win})`, '', '', '', '', '', '', rep.buyTot, rep.fees, rep.sum, rep.buyTot > 0 ? (rep.sum / rep.buyTot * 100).toFixed(2) : '0.00', '', ''].map(cell).join(','));
  L.push(['수수료 합계', '', '', '', '', '', '', '', '', '', '', rep.fees, '', '', '', '추정'].map(cell).join(','));
  for (const [k, l] of Object.entries(rep.lanes)) L.push(['길별 합계', '', '', '', '', k, '', '', '', '', '', l.fee, l.pnl, '', `${l.n}건`, ''].map(cell).join(','));
  return (bom ? '\uFEFF' : '') + mrScrub(L.join('\r\n'), cfg) + '\r\n';
}
const sg = n => (n >= 0 ? '+' : '−') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
export function mrText(rep, cfg = {}) {
  const [y, m] = rep.ym.split('-');
  const top = Object.entries(rep.lanes).sort((a, b) => b[1].pnl - a[1].pnl).slice(0, 4).map(([k, l]) => `${k} ${l.n}건 ${sg(l.pnl)}원`).join(' · ');
  return mrScrub(`📅 ${y}년 ${+m}월 손익표 (${rep.mode === 'dry' ? '모의' : '실전·직접'})\n매도 ${rep.n}건 (이익 ${rep.win} · 손실 ${rep.n - rep.win}) · 실현 손익 ${sg(rep.sum)}원 · 수수료 약 ${Math.round(rep.fees).toLocaleString('ko-KR')}원${top ? `\n${top}` : ''}`, cfg);
}
export const mrFile = ym => `pt-${ym}.csv`;

// 텔레그램 파일 보내기 (api.telegram.org 만 · 토큰은 주소에만 · 오류 글엔 안 남김)
let F = (...a) => globalThis.fetch(...a);
export const mrDeps = o => { if (o?.fetch) F = o.fetch; };
const errWord = e => String(e?.word || (e?.name === 'AbortError' ? '8초 안에 답 없음' : '') || e?.message || e || '오류').replace(/bot\d+:[\w-]+/g, 'bot…').replace(/\d{5,}:[\w-]{20,}/g, '…').slice(0, 80);
export async function mrSendDoc(cfg, csv, name, caption = '') {
  const tok = tgTok(cfg?.tgToken);
  if (!tok || !tgReady(cfg)) throw Object.assign(new Error('텔레그램 꺼짐'), { word: '텔레그램 꺼짐' });
  const fd = new FormData();
  fd.append('chat_id', String(cfg.tgChat).trim());
  if (caption) fd.append('caption', String(caption).slice(0, 1000));
  fd.append('document', new Blob([csv], { type: 'text/csv;charset=utf-8' }), name);
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = setTimeout(() => { try { ctl?.abort(); } catch { /* 그대로 */ } }, MR.timeoutMs);
  try {
    const r = await F(`${TG.api}/bot${tok}/sendDocument`, { method: 'POST', body: fd, ...(ctl ? { signal: ctl.signal } : {}), cache: 'no-store', referrerPolicy: 'no-referrer' });
    let j = null; try { j = await r.json(); } catch { j = null; }
    if (!r.ok || !j?.ok) throw Object.assign(new Error(`텔레그램 오류 ${r.status || j?.error_code || 0}`), { word: `텔레그램 오류 ${r.status || j?.error_code || 0}` });
    return true;
  } catch (e) { throw Object.assign(new Error(errWord(e)), { word: errWord(e) }); } finally { clearTimeout(t); }
}

export function mrLoad() { try { const v = load(MR.key, null); if (v && typeof v === 'object') return { sent: v.sent && typeof v.sent === 'object' ? v.sent : {}, tries: v.tries && typeof v.tries === 'object' ? v.tries : {}, err: String(v.err || '') }; } catch { /* 새로 */ } return { sent: {}, tries: {}, err: '' }; }
const mrSave = v => { try { const ks = Object.keys(v.sent).sort(); for (const k of ks.slice(0, -24)) delete v.sent[k]; for (const k of Object.keys(v.tries)) if (!(k in v.sent) && k < ks.at(-6)) delete v.tries[k]; save(MR.key, v); } catch { /* 기록만 */ } return v; };
// 지금 보낼 때인가: 한국 시간 1일 09:05~23:59 · 지난달 · 안 보냄 · 마지막 시도에서 10분 지남 · 6번까지
export function mrDue(now, v = mrLoad()) {
  const k = new Date(now + KST);
  if (k.getUTCDate() !== 1) return null;
  const mins = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (mins < MR.hourKst * 60 + MR.minKst || k.getUTCHours() > MR.lastHourKst) return null;
  const ym = prevYm(kstYm(now));
  if (v.sent[ym]) return null;
  const tr = v.tries[ym] || { n: 0, at: 0 };
  if (tr.n >= MR.maxTry || now - tr.at < MR.retryMs) return null;
  return ym;
}
// 1분마다 (서버 페이지만 부름): 때가 되면 요약 글 + CSV
export async function mrTick({ cfg, trades, now = Date.now(), send = mrSendDoc } = {}) {
  if (mrMode(cfg) === 'off' || !tgReady(cfg) || tgMuted()) return null;
  const v = mrLoad(), ym = mrDue(now, v); if (!ym) return null;
  v.tries[ym] = { n: (v.tries[ym]?.n || 0) + 1, at: now }; mrSave(v); // 먼저 적음 (두 번 안 가게)
  const rep = mrBuild(trades, ym, { mode: cfg.mode === 'dry' || !cfg.mode ? 'dry' : 'live', fee: +cfg.feePct || 0.04, cfg });
  const text = mrText(rep, cfg);
  try {
    await send(cfg, mrCsv(rep, { cfg }), mrFile(ym), text.split('\n')[0]);
    const w = mrLoad(); w.sent[ym] = now; w.err = ''; mrSave(w);
    tgSend(text, `MR:${ym}`, cfg);
    return { ym, ok: true, text };
  } catch (e) { const w = mrLoad(); w.err = errWord(e); mrSave(w); return { ym, ok: false, err: w.err }; }
}

// 폰·서버 화면: 내려받기 (a[download])
export function mrDownload(doc, rep, cfg = {}) {
  const blob = new Blob([mrCsv(rep, { cfg })], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob), a = doc.createElement('a');
  a.href = url; a.download = mrFile(rep.ym); doc.body.appendChild(a); a.click();
  setTimeout(() => { try { URL.revokeObjectURL(url); a.remove(); } catch { /* 그대로 */ } }, 2000);
}
// 기록 탭 카드
export function mrCardHtml(trades, cfg = {}, now = Date.now(), esc = s => String(s)) {
  const ym = kstYm(now), md = cfg.mode === 'dry' || !cfg.mode ? 'dry' : 'live';
  const a = mrBuild(trades, ym, { mode: md, fee: +cfg.feePct || 0.04 }), b = mrBuild(trades, prevYm(ym), { mode: md, fee: +cfg.feePct || 0.04 });
  const st = mrLoad(), last = Object.keys(st.sent).sort().at(-1);
  const line = r => `${r.ym} · ${r.n}건 · 실현 ${sg(r.sum)}원 · 수수료 약 ${Math.round(r.fees).toLocaleString('ko-KR')}원`;
  return `<p class="note">${esc(line(a))}<br>${esc(line(b))}${a.est || b.est ? '<br>수량·매수 금액 일부는 손익÷수익률로 어림 (표에 \'추정\')' : ''}</p>`
    + `<div class="btnrow"><button type="button" id="mr-now">📅 이번 달 표 받기</button><input type="month" id="mr-month" value="${esc(prevYm(ym))}" max="${esc(ym)}"><button type="button" id="mr-pick">고른 달 받기</button></div>`
    + `<p class="note">${mrMode(cfg) === 'off' ? '텔레그램 월간 보내기 꺼짐' : `매달 1일 09:05 서버가 지난달 표를 텔레그램으로${last ? ` (마지막 ${esc(last)})` : ''}${st.err ? ` · ⚠ ${esc(st.err)}` : ''}`}</p>`;
}
// 판 때 수량·매수 금액을 일지 줄에 (close 고리에서 보유를 기억 → addCum 직전 줄에 붙임 · 매매는 안 바꿈)
export function mrInstall(eng) {
  if (!eng || eng.__mrOn || typeof eng.close !== 'function' || typeof eng.addCum !== 'function') return false;
  eng.__mrOn = true;
  const live = new Map(), c0 = eng.close, a0 = eng.addCum;
  eng.close = async function (pos, ...a) {
    const id = pos?.id; if (id != null) live.set(id, pos);
    try { return await c0.call(this, pos, ...a); } finally { if (id != null && live.get(id) === pos) live.delete(id); }
  };
  eng.addCum = function (t, ...a) {
    try { const p = t && live.get(t.pid); if (p && !t.mr) { const q = +p.origQty || +p.qty, c = +p.origCost || +p.cost; if (q > 0 && c > 0) t.mr = { q: +q.toFixed(8), c: Math.round(c) }; } } catch { /* 표만 */ }
    return a0.call(this, t, ...a);
  };
  return true;
}
