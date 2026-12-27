// 🎚 v228.x 확신도로 막힌 매수 성적표 (보기만 · 매매·문턱·관문 그대로 · AI 0원)
//  재료: 🎚 확신도 관문에 막힌 👻 유령 (cfGhost · type lowconf) 중 지금 모드 · 7일 · 채점된 것만 (pct = 그 유령이 스스로 받은 '샀다면' 비용 뺀 값 · 앞날 값 안 씀)
//  나눔: 문턱과의 차이 (−1~−6 구제 칸 · −7~−15 · −16 이하) · 가장 많이 깎은 칸 (승률·승우·자리·차트·합의…; 유령의 cfk · 예전 유령은 '모름')
//  구제 칸은 실제로 🔓 구제로 산 거래(일지 cfc[4]=1 · 지금 모드 · 7일 · 끝난 것)도 같이 보여 줌
//  판정: n ≥ 20 · |t| ≥ 1.5 일 때만 '돈을 지킴' / '너무 깐깐함' · 아니면 '아직 판단 이름'
//  서버: stSlice lc (≤ 1.5KB) → 폰 viewer st.lc · 폰 혼자면 폰 기록으로 셈
import { load } from './store.js';
import { CW_KO } from './confwhy.js';

const fin = Number.isFinite;
const DAY = 86400e3;
export const LC = Object.freeze({ key: 'cfGhost', days: 7, minN: 20, rowN: 10, t: 1.5, band: 6, mid: 15, maxK: 8, maxB: 1500, memoMs: 30e3 });
export const LC_BAND = Object.freeze(['−1~−6 (구제 칸)', '−7~−15', '−16 이하']);
const KEYS = ['ev', 'win', 'str', 'cons', 'dain', 'ace', 'ac2', 'mtf', 'none'];
export const lcKo = k => (k === 'none' ? '모름' : CW_KO[k] || k);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export function lcT(a) {
  const n = a.length; if (n < 2) return null;
  const m = mean(a), v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1), se = Math.sqrt(v / n);
  return se > 1e-9 ? r2(Math.max(-99, Math.min(99, m / se))) : m > 1e-9 ? 99 : m < -1e-9 ? -99 : 0;
}
// [n, 평균 %, 이긴 비율 %, t]
export const lcStat = a => [a.length, r2(mean(a)), a.length ? Math.round(a.filter(x => x > 0).length / a.length * 100) : null, lcT(a)];

// 유령의 관문 값과 문턱 (관문이 실제로 본 값: 🎯 눈금을 썼으면 맞춘 값)
export function lcGap(g) {
  const c = g?.cfc;
  if (Array.isArray(c) && fin(c[0]) && fin(c[2])) { const gv = c[3] === 1 && fin(c[1]) ? c[1] : c[0]; return gv - c[2]; }
  const thr = Array.isArray(g?.cfw) ? g.cfw[2] : null;
  return fin(g?.cfv) && fin(thr) ? g.cfv - thr : null;
}
export const lcBand = gap => (!fin(gap) ? -1 : gap >= -LC.band ? 0 : gap >= -LC.mid ? 1 : 2);
const modeOf = x => x?.md || x?.mode || 'dry';
// 쓸 유령: lowconf · 지금 모드 · 7일 · 채점됨 (pct) · 미래 시각 아님
export function lcRows(gs = [], mode = 'dry', now = Date.now()) {
  return (Array.isArray(gs) ? gs : []).filter(g => g && g.type === 'lowconf' && g.kind === 'skip' && fin(g.pct) && fin(g.at) && g.at <= now && now - g.at <= LC.days * DAY && modeOf(g) === mode);
}
// 🔓 실제 구제 매수 (일지 cfc[4] = 1 · 끝난 거래 · 지금 모드 · 7일)
export function lcRescued(trades = [], mode = 'dry', now = Date.now()) {
  return (Array.isArray(trades) ? trades : []).filter(t => t && Array.isArray(t.cfc) && t.cfc[4] === 1 && !t.gone && fin(t.pct) && (t.mode || 'dry') === mode && (() => { const at = Date.parse(t.at || t.opened) || 0; return at <= now && now - at <= LC.days * DAY; })()).map(t => t.pct);
}

// 요약 (순수 · 서버가 계산 → 폰): { md, a: [n,m,w,t], b: [[..]×3], r: [..] 구제 실제, k: [[키, n,m,w,t]…] }
export function lcSum(cfg = {}, now = Date.now(), gs = load(LC.key, []), trades = load('journal', [])) {
  const md = cfg?.mode || 'dry', xs = lcRows(gs, md, now), B = [[], [], []], K = {};
  for (const g of xs) {
    const b = lcBand(lcGap(g)); if (b >= 0) B[b].push(g.pct);
    const k = KEYS.includes(g.cfk) ? (g.cfk === 'ac2' ? 'ace' : g.cfk) : 'none';
    (K[k] ||= []).push(g.pct);
  }
  const k = Object.entries(K).map(([key, a]) => [key, ...lcStat(a)]).sort((a, b) => b[1] - a[1]).slice(0, LC.maxK);
  return { md, a: lcStat(xs.map(g => g.pct)), b: B.map(lcStat), r: lcStat(lcRescued(trades, md, now)), k };
}
// 서버 stSlice 는 자주 부름 → 30초 기억
let memo = null;
export const lcReset = () => { memo = null; };
export function lcSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = cfg?.mode || 'dry';
  if (!o.force && memo && memo.key === key && now >= memo.at && now - memo.at < LC.memoMs) return memo.v;
  let v = null;
  try { const s = lcSum(cfg, now, load(LC.key, []), Array.isArray(o.trades) ? o.trades : load('journal', [])); v = JSON.stringify(s).length <= LC.maxB ? s : { ...s, k: s.k.slice(0, 4) }; } catch { v = null; }
  memo = { at: now, key, v };
  return v;
}
// 폰에서 받기 (검사 · 크기 제한)
const nOr = v => (v != null && fin(+v) ? +v : null);
const st4 = x => (Array.isArray(x) ? [Math.max(0, Math.round(+x[0] || 0)), nOr(x[1]), nOr(x[2]), nOr(x[3])] : [0, null, null, null]);
export function lcIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.a)) return null;
  const b = Array.isArray(M.b) ? M.b : [];
  return {
    md: ['dry', 'live', 'hand'].includes(M.md) ? M.md : 'dry', a: st4(M.a), b: [0, 1, 2].map(i => st4(b[i])), r: st4(M.r),
    k: (Array.isArray(M.k) ? M.k : []).slice(0, LC.maxK).filter(x => Array.isArray(x) && KEYS.includes(String(x[0]))).map(x => [String(x[0]), ...st4(x.slice(1))]),
  };
}

// ── 글 ─────────────────────────────────────────────────────────────────
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 전체 판정 한 줄
export function lcVerdict(a) {
  const [n, m, , t] = a || [];
  if (!(n >= LC.minN) || !fin(t) || Math.abs(t) < LC.t || !fin(m)) return `아직 판단 이름 (${n || 0}건)`;
  return m < 0 ? `관문이 돈을 지켰어요 (막힌 것 평균 ${sg(m)})` : `관문이 너무 깐깐해요 (막힌 것 평균 ${sg(m)} · t ${t}) → 문턱 낮추기 검토`;
}
// 칸마다 짧은 표시 (10건↑ · |t| ≥ 1.5)
export const lcMark = ([n, m, , t] = []) => (n >= LC.rowN && fin(t) && Math.abs(t) >= LC.t && fin(m) ? (m < 0 ? '✅ 잘 막음' : '⚠ 깐깐') : '…');
// 회의 카드 한 줄 (막힌 이유가 lowconf 일 때)
export const lcOne = S => (S && S.a?.[0] > 0 ? `🎚 막힌 것 성적: ${S.a[0]}건 평균 ${sg(S.a[1])}` : '');
// 서버 보기 폰이면 서버 값만 (없으면 빈 줄) · 아니면 폰 기록 (30초 기억)
export function lcView(cfg = {}, now = Date.now(), sv = null, srv = false) {
  if (srv) return sv ? lcIn(sv) : null;
  return lcIn(lcSlim(cfg, now));
}
export const LC_RULE = `🎚 확신도 관문에 막힌 자동 매수를 그때 샀다면(우리 매도 규칙 · 비용 뺌) 얼마였는지, 지금 모드 · 지난 ${LC.days}일 · 채점 끝난 것만 모아요. 문턱과의 차이 칸, 가장 많이 깎은 칸별로 나눠요. 판정은 ${LC.minN}건↑ · |t| ≥ ${LC.t} 일 때만. 보기만 하고 매매·문턱은 안 바꿔요.`;
export function lcCard(cfg = {}, now = Date.now(), sv = null, srv = false) {
  if (srv && !sv) return '<p class="empty">서버 값 기다리는 중</p>';
  const S = lcView(cfg, now, sv, srv);
  if (!S) return '<p class="empty">아직 기록이 없어요</p>';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const td = x => `<td>${x[0]}</td><td class="${cls(x[1])}">${sg(x[1])}</td><td>${x[2] ?? '—'}%</td><td>${x[3] ?? '—'}</td>`;
  const H = '<th>건</th><th>샀다면</th><th>이김</th><th>t</th>';
  const L = [`<p class="note"><b>${esc(lcVerdict(S.a))}</b></p>`];
  if (!S.a[0]) L.push('<p class="note">아직 채점된 막힌 매수가 없어요 (막힌 뒤 채점까지 1시간쯤)</p>');
  else {
    L.push(`<p class="note">막힌 ${S.a[0]}건 · 샀다면 평균 <span class="${cls(S.a[1])}">${sg(S.a[1])}</span> · 이김 ${S.a[2] ?? '—'}% · t ${S.a[3] ?? '—'}</p>`);
    L.push(`<table class="sb lcb"><tr><th>문턱과 차이</th>${H}<th></th></tr>${S.b.map((x, i) => `<tr><td>${LC_BAND[i]}</td>${td(x)}<td>${lcMark(x)}</td></tr>`).join('')}</table>`);
    L.push(`<p class="note">🔓 실제 구제 매수 (×0.5): ${S.r[0]}건${S.r[0] ? ` · 평균 <span class="${cls(S.r[1])}">${sg(S.r[1])}</span> · 이김 ${S.r[2] ?? '—'}%` : ''}</p>`);
    if (S.k.length) L.push(`<table class="sb lcb"><tr><th>가장 깎은 칸</th>${H}<th></th></tr>${S.k.map(x => `<tr><td>${esc(lcKo(x[0]))}</td>${td(x.slice(1))}<td>${lcMark(x.slice(1))}</td></tr>`).join('')}</table>`);
  }
  L.push(`<p class="note muted">${esc(LC_RULE)}</p>`);
  return L.join('');
}
