// 📊 v228.67 체결 힘 먼저 (승우 결재 · 대표님 '승인률 높이기' 2번)
//  승우가 타이밍·체결 힘으로 자주 기각 → 이미 있는 숫자(하준 체결 tape · 호가 · 업비트)로 짧은 '체결 힘' 묶음을 승우 회의 자료 맨 앞에 (≤ 400자 · AI 0원 · 코드 계산)
//   체결 속도(평소 대비) · 시장가 매수 1분/3분 · 큰 체결 비중 · 위 매도벽 소진 % · 호가 두께 · 호가 차이 · 업비트보다 덜 오름 · 업비트 사는 체결
//  바로 켬 (보여 주기만) · 결재마다 칸(f 1 = 묶음 넣음) 기록 → 📋 승인률·승인 xr 전/후
//  ↩ 자동 빼기: 켠 뒤 승인 실전 거래 최근 20건 합 < 0 이고 그 전 Haiku 승인 20건 합보다 나쁘면 3일 끔 → 다시 켬 (그 뒤 거래만)
import { load, save } from './store.js';
import { ahLog } from './acehk.js';
import { aceXr, teamXrMap, teamXrNear } from './acenote.js';

export const AF = Object.freeze({ maxChars: 400, keep: 400, revN: 20, offDays: 3, st: 'aceFlowSt', log: 'aceFlowLog', last: 200 });
const fin = v => Number.isFinite(v), num = v => (v === null || v === undefined || v === '' ? null : Number.isFinite(+v) ? +v : null);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const won = x => (x >= 1e8 ? `${r1(x / 1e8)}억` : `${Math.round(x / 1e4).toLocaleString()}만`);
const tOf = x => (typeof x === 'number' ? x : Date.parse(x) || 0);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');

export const afMode = cfg => (cfg?.aceFlow === 'off' ? 'off' : 'on');
export const afState = () => { try { const s = load(AF.st, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const afLog = () => { try { const a = load(AF.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const afRest = (now, st) => st.ph === 'rest' && fin(st.until) && now < st.until;
export const afUse = (cfg, now = Date.now(), st = afState()) => afMode(cfg) === 'on' && !afRest(now, st);

// 큰 체결 비중 % (3분 체결 금액 중)
export const bigShare = t => (t && +t.valKRW > 0 ? Math.round(((+t.whaleBuy || 0) + (+t.whaleSell || 0)) / +t.valKRW * 100) : null);
// 숫자 묶음 (pick → 짧은 칸들) · 없으면 null
export function afFacts(pick) {
  const t = pick?.tape, b = pick?.book, u = pick?.ubt, up = pick?.upbit;
  const f = {};
  if (t && fin(+t.n)) {
    f.n = +t.n; if (+t.valKRW > 0) f.val = +t.valKRW;
    if (num(t.paceX) != null) f.pace = +t.paceX;
    if (num(t.buyPct1) != null) f.b1 = +t.buyPct1;
    if (num(t.buyPct) != null) f.b3 = +t.buyPct;
    if (+t.whaleN > 0) { f.wn = +t.whaleN; f.ws = bigShare(t); f.wb = +t.whaleBuy || 0; f.wsl = +t.whaleSell || 0; }
    if (t.askWall && fin(+t.askWall.distPct)) f.aw = { d: +t.askWall.distPct, e: +t.askWall.eatPct || 0 };
    if (t.bidWall && fin(+t.bidWall.distPct)) f.bw = +t.bidWall.distPct;
    if (num(t.depthRatio) != null) f.dp = +t.depthRatio;
  }
  if (num(b?.spreadPct) != null) f.sp = +b.spreadPct;
  const g = num(up?.bithumbVsUpbitPct), us = num(up?.usualPct); if (g != null && us != null && us - g > 0) f.ul = us - g; // 빗썸이 업비트보다 덜 오른 폭 (평소 차이 빼고 · numbers upLeft 와 같은 셈)
  if (num(u?.buy) != null) f.ub = +u.buy;
  return Object.keys(f).length ? f : null;
}
// 📊 체결 힘 묶음 글 (≤ 400자) · 숫자가 없으면 ''
export function afBlock(pick, max = AF.maxChars) {
  const f = afFacts(pick); if (!f) return '';
  const P = [];
  if (fin(f.n)) P.push(`3분 체결 ${f.n}건${f.val ? ` ${won(f.val)}원` : ''}${f.n < 5 ? ' (적음)' : ''}`);
  if (fin(f.pace)) P.push(`속도 평소의 ${f.pace}배`);
  if (fin(f.b1) || fin(f.b3)) P.push(`시장가 매수 1분 ${fin(f.b1) ? f.b1 + '%' : '—'} · 3분 ${fin(f.b3) ? f.b3 + '%' : '—'}`);
  if (f.wn) P.push(`큰 체결 ${f.wn}건 = 체결 금액의 ${f.ws ?? '—'}% (매수 ${won(f.wb)} · 매도 ${won(f.wsl)})`);
  else if (fin(f.n)) P.push('큰 체결 없음');
  if (f.aw) P.push(`위 ${f.aw.d}% 매도벽 소진 ${f.aw.e}%`);
  if (fin(f.bw)) P.push(`아래 ${f.bw}% 매수벽`);
  if (fin(f.dp)) P.push(`±1% 호가 두께 매수÷매도 ${f.dp}배`);
  if (fin(f.sp)) P.push(`호가 차이 ${r2(f.sp)}%`);
  if (fin(f.ul)) P.push(`업비트보다 ${r2(f.ul)}%p 덜 오름`);
  if (fin(f.ub)) P.push(`업비트 사는 체결 ${f.ub}%`);
  const s = `📊 체결 힘 (코드 계산 · 먼저 보세요): ${P.join(' · ')}`;
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
// 기록용 아주 짧은 글 (오답노트 장면에 붙임 · 80자)
export function afShort(pick) {
  const f = afFacts(pick); if (!f) return '';
  return [fin(f.pace) ? `속도${f.pace}배` : '', fin(f.b1) ? `매수1분${f.b1}%` : '', f.ws != null ? `큰체결${f.ws}%` : '', f.aw ? `벽소진${f.aw.e}%` : ''].filter(Boolean).join('·').slice(0, 80);
}
// 기록 (결재마다): f 1 = 묶음 넣음 · ok 1 = 최종 승인
export function afMark(row, now = Date.now()) {
  if (!row?.m) return;
  try {
    const st = afState();
    if (row.f && !fin(st.first)) save(AF.st, { ...st, first: now, from: st.from || now });
    const a = afLog(); a.push({ at: now, m: row.m, ...(Number.isInteger(row.mno) && row.mno > 0 ? { mno: row.mno } : {}), f: row.f ? 1 : 0, ok: row.ok ? 1 : 0, ...(row.s ? { s: String(row.s).slice(0, 80) } : {}) });
    save(AF.log, a.slice(-AF.keep));
  } catch { /* 기록만 */ }
}
const live = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && Number.isInteger(t.mno);
// 켠 뒤 승인 실전 거래 (f 1 · ok 1 줄의 회의 번호+코인) · 그 전 Haiku 승인 실전 거래 (first 전)
export function afTrades(trades = [], log = afLog(), st = afState(), hk = ahLog()) {
  const on = new Set((log || []).filter(r => r.f && r.ok && Number.isInteger(r.mno) && r.at >= (st.from || 0)).map(r => `${r.mno}|${r.m}`));
  const pre = new Set((hk || []).filter(r => Number.isInteger(r.mno) && (!fin(st.first) || r.at < st.first)).map(r => `${r.mno}|${r.m}`));
  const T = (trades || []).filter(live).sort((a, b) => tOf(a.at) - tOf(b.at));
  return { after: T.filter(t => on.has(`${t.mno}|${t.market}`)).map(t => +t.pct), before: T.filter(t => pre.has(`${t.mno}|${t.market}`)).map(t => +t.pct) };
}
export function afRevertOk(tr, P = AF) {
  const a = tr.after.slice(-P.revN), b = tr.before.slice(-P.revN), sa = a.reduce((x, y) => x + y, 0), sb = b.reduce((x, y) => x + y, 0);
  return a.length >= P.revN && sa < 0 && sa < (b.length ? sb : 0);
}
// 🔁 점검 (회의마다): 빼면 { say } 한 번 · 3일 뒤 다시 켬
export function afTick(cfg, trades = () => [], now = Date.now()) {
  if (afMode(cfg) === 'off') return null;
  const st = afState();
  if (afRest(now, st)) return null;
  if (st.ph === 'rest') { save(AF.st, { ...st, ph: 'on', from: st.until }); return { say: '📊 승우 체결 힘 먼저: 3일 쉼 끝 → 다시 켬 (그 뒤 거래만 셈)' }; }
  let T = []; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; }
  const tr = afTrades(T, afLog(), st);
  if (!afRevertOk(tr)) return null;
  const until = now + AF.offDays * 86400e3, sa = r2(tr.after.slice(-AF.revN).reduce((x, y) => x + y, 0));
  save(AF.st, { ...st, ph: 'rest', until, offAt: now, sum: sa });
  return { until, say: `↩ 📊 승우 체결 힘 먼저: 켠 뒤 승인 실전 최근 ${AF.revN}건 합 ${pc(sa)} < 0 · 그 전보다 나빠 ${AF.offDays}일 뺌 (${md(until)} 뒤 다시)` };
}
// 승인률·승인 xr 전/후 (전: 처음 켜기 전 승우 줄 · 후: 켠 기록 줄 f 1)
export function afStats(preds = [], log = afLog(), st = afState(), P = AF) {
  const xm = teamXrMap(preds);
  const pre = aceXr(preds, xm).filter(r => !fin(st.first) || r.t < st.first).slice(-P.last);
  const preAll = (preds || []).filter(p => p?.src === 'ACE' && !p.code && ['BUY', 'HOLD'].includes(p.verdict) && (!fin(st.first) || tOf(p.at) < st.first)).slice(-P.last);
  const on = (log || []).filter(r => r.f).slice(-P.last);
  const ax = on.filter(r => r.ok).map(r => teamXrNear(preds, r.m, r.at)).filter(fin);
  const bx = pre.filter(r => r.v === 'BUY').map(r => r.xr);
  const mean = xs => (xs.length ? r2(xs.reduce((s, x) => s + x, 0) / xs.length) : null), rate = (k, n) => (n ? Math.round(k / n * 100) : null);
  return { before: { n: preAll.length, rate: rate(preAll.filter(p => p.verdict === 'BUY').length, preAll.length), xn: bx.length, xr: mean(bx) }, after: { n: on.length, rate: rate(on.filter(r => r.ok).length, on.length), xn: ax.length, xr: mean(ax) } };
}
// 📋 장치 현황판 한 줄
export function afLine(cfg, preds = [], trades = [], now = Date.now()) {
  if (afMode(cfg) === 'off') return '📊 승우 체결 힘 먼저: ⚙ 끔';
  const st = afState(), s = afStats(preds), tr = afTrades(trades);
  const ph = afRest(now, st) ? `↩ 손해라 빼는 중 ~${md(st.until)}` : '켬 (승우 자료 맨 앞 · ≤400자 · AI 0원)';
  const sum = a => pc(a.slice(-AF.revN).reduce((x, y) => x + y, 0));
  return `📊 승우 체결 힘 먼저: ${ph} · 승인률 후 ${s.after.rate ?? '—'}% (${s.after.n}건) / 전 ${s.before.rate ?? '—'}% (${s.before.n}건) · 승인 xr 평균 후 ${pc(s.after.xr)} (${s.after.xn}) / 전 ${pc(s.before.xr)} (${s.before.xn}) · 실전 승인 후 ${tr.after.length}건 최근 ${AF.revN} 합 ${sum(tr.after)} · 최근 ${AF.revN}건 합 < 0 이고 전보다 나쁘면 ${AF.offDays}일 뺌`;
}
