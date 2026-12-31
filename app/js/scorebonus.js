// 🏅 v228.x 압도적 점수 가산점 (대표님: "점수가 압도적인데 3점 이상 또는 3.5점 이상은 가산점" · 결정 1 + 2 · 크기 줄이기 없음)
//  어디에 더하나: 🤝 합의 기대 (합의 EV = 직원 몫 합 + 바탕 · 비용 뺀 값) · 회의 점수판 합계(카드의 '+4.38점')가 높으면 더함
//   ① 고정: 점수 ≥ 3.5 → +0.30%p · ≥ 3.0 → +0.20%p (바로 실전)
//   ② 점수대 실측: 바탕과 같은 30일 점수판 줄(결과가 나온 줄만 · 엿보기 없음)에서 점수 3.5↑ · 3.0~3.5 줄의 평균 결과(비용 뺀 값)
//      줄 15개↑ → 가산 = clamp(점수대 평균 − 전체 평균, 0, 0.40) (고정 대신 · 점수대가 더 나쁘면 0) · 15개 미만이면 ①
//  어디서 결정이 바뀌나 (agents.js · 합의를 줄에 붙인 바로 뒤 · 회의 안에서만):
//   🤝 합의 가점(cnbStrong: 기대 > 0) · 🏆 토너먼트 합의 투표(기대 > 0) · 🔄 토론 기여도(토론 전 판단 기대 > 0) · 🗣 토론 순서 · 도현·승우에게 주는 합의 한 줄의 숫자
//   기록(점수판 cn · 증명 근거)은 원래 합의 기대 그대로 (회의가 끝나면 되돌림)
//  꼬리표: 가산 덕에 합의 기대가 0을 넘은(원래 ≤ 0 → 가산 뒤 > 0) 후보를 사면 pos.ai.sb = 가산
//  스스로 지키기: 최근 sb 매수 15건(8건↑) 합 < −1.5% → 3일 쉼 (콘솔 한 줄) → 다시 (그 뒤 거래만 셈)
//  막는 관문(하루 손실·브레이커·멈춤·공지·한 코인 한도·현금·손절 너무 멂·호가 차이)은 안 건드림 · 이 장치 가산은 합쳐서 +0.40%p 넘지 않음
import { load, save, storeIssue } from './store.js';
import { CS } from './consensus.js'; // 🔧 검사: 바탕(합의 모델 m0)과 같은 결과 자르기 (CS.lo ~ CS.hi)

export const SB = Object.freeze({
  hi: 3.5, lo: 3.0, bHi: 0.30, bLo: 0.20, cap: 0.40, minN: 15, days: 30, yLo: CS.lo, yHi: CS.hi, hDef: 4,
  top: 5.0, // 🏅 v228.216 +5점↑ 는 따로 셈 (15줄 모자라면 3.5↑ 실측 → 고정)
  n: 15, minN2: 8, sumMin: -1.5, offMs: 3 * 86400e3, st: 'scoreBonusSt', keep: 200, memoMs: 10 * 60e3,
});
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(+v).toFixed(2)}`;
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
export const sbMode = cfg => (cfg?.scoreBonus === 'off' ? 'off' : 'live');

// ── 상태 { log: [{ at, m, t, b, s, f }], off?: { until, at, n, s }, from } ─────
let ST = null;
export function sbState() {
  if (ST) return ST;
  try { const s = load(SB.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.log)) ST.log = [];
  return ST;
}
const stSave = () => { try { if (ST) { ST.log = ST.log.slice(-SB.keep); save(SB.st, ST); } } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _sbReset = () => { ST = null; MEMO = null; };

// ── ① 고정 (순수) ─────
export const sbFixed = t => (!fin(t) ? 0 : t >= SB.hi - 1e-9 ? SB.bHi : t >= SB.lo - 1e-9 ? SB.bLo : 0);
export const sbBand = t => (!fin(t) ? null : t >= SB.hi - 1e-9 ? 'hi' : t >= SB.lo - 1e-9 ? 'lo' : null);

// 🔧 검사: 기록 total 은 📐 차트 단타(suD)·📊 차트 특징(cfA) 뺀 합계 (cfBase) · 회의 때 카드 점수(가산을 정하는 값)는 뺀 것 전 합계
//  → 같은 자로 재려고 기록에서 그 합계를 되살림: cfT(차트 특징 · 단타 포함 · 가점 전) → tSu(단타) → total
//  ⚖ v228.x 점수 영점 실전 몫(zcT)은 뺌 (가산은 영점 없는 합계 기준 · 영점으로 오른 합계에 가산을 또 얹지 않음)
export const sbTot = p => (fin(+p?.cfT) ? +p.cfT : fin(+p?.tSu) ? +p.tSu : +p?.total) - (fin(+p?.zcT) ? +p.zcT : 0);
// ── ② 점수대 실측 (순수) · 바탕(합의 모델 m0)과 같은 30일 점수판 TEAM 줄 · 결과(xr)가 now 전에 나온 줄만 ─────
export function sbBands(list = [], now = Date.now()) {
  const lo = now - SB.days * 86400e3, acc = { all: [0, 0], hi: [0, 0], lo: [0, 0], top: [0, 0] };
  for (const p of list || []) {
    if (!p || p.src !== 'TEAM' || p.ai0 || p.expired || !fin(p.total) || !fin(p.xr)) continue;
    const t = typeof p.at === 'number' ? p.at : Date.parse(p.at); if (!fin(t) || t < lo || t > now) continue;
    const h = fin(+p.horizonH) && +p.horizonH > 0 ? +p.horizonH : SB.hDef;
    if (t + h * 3600e3 > now) continue; // 엿보기 없음: 그때 결과가 아직 안 나왔을 줄은 뺌
    const y = clamp(+p.xr, SB.yLo, SB.yHi), b = sbBand(sbTot(p));
    acc.all[0]++; acc.all[1] += y;
    if (b) { acc[b][0]++; acc[b][1] += y; }
    if (sbTot(p) >= SB.top - 1e-9) { acc.top[0]++; acc.top[1] += y; }
  }
  const avg = a => (a[0] ? r3(a[1] / a[0]) : null);
  return { at: now, base: avg(acc.all), N: acc.all[0], hi: { n: acc.hi[0], m: avg(acc.hi) }, lo: { n: acc.lo[0], m: avg(acc.lo) }, top: { n: acc.top[0], m: avg(acc.top) } };
}
// 점수 → { b(가산 %p), s('고정' | '실측 n=23'), k(점수대) } (순수)
export function sbBonus(t, bands = null) {
  const k = sbBand(t); if (!k) return { b: 0, s: '', k: null };
  const tp = t >= SB.top - 1e-9 && bands?.top?.n >= SB.minN && fin(bands.top.m) ? bands.top : null; // 🏅 v228.216
  const B = tp || bands?.[k];
  if (B && B.n >= SB.minN && fin(B.m) && fin(bands.base)) return { b: r2(clamp(B.m - bands.base, 0, SB.cap)), s: `${tp ? '+5점↑ ' : ''}실측 n=${B.n}`, k };
  return { b: Math.min(SB.cap, sbFixed(t)), s: '고정', k };
}
// 기록에서 점수대 (10분 기억 · 무거운 줄 풀기는 가끔)
let MEMO = null;
export function sbBandsNow(now = Date.now(), list = null) {
  if (!list && MEMO && now - MEMO.at < SB.memoMs && now >= MEMO.at) return MEMO;
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return { at: now, base: null, N: 0, hi: { n: 0, m: null }, lo: { n: 0, m: null } }; // 🛡 점수판 기록이 깨진 동안은 고정 (토너먼트 배움과 같은 규칙)
  let L = list; if (!L) { try { L = load('preds', []); } catch { L = []; } }
  const r = sbBands(Array.isArray(L) ? L : [], now);
  if (!list) MEMO = r;
  return r;
}

// ── 스스로 지키기 (st 를 고침) → 새로 한 말 ─────
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const mOk = (t, mode) => !mode || (t?.mode || 'dry') === mode;
export const sbTrades = (trades = [], mode = null, from = 0) => (trades || []).filter(t => t && !t.gone && fin(+t?.ai?.sb) && +t.ai.sb > 0 && fin(+t.pct) && mOk(t, mode) && tOpen(t) >= from).sort((a, b) => tOpen(a) - tOpen(b));
export function sbGuard(st, trades = [], { now = Date.now(), mode = null } = {}) {
  const says = [];
  if (st.off && !(now < +st.off.until)) { st.from = +st.off.until; delete st.off; says.push('🏅 점수 가산: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'); }
  if (!st.off) {
    const last = sbTrades(trades, mode, +st.from || 0).slice(-SB.n), s = last.reduce((a, t) => a + +t.pct, 0);
    if (last.length >= SB.minN2 && s < SB.sumMin) { st.off = { until: now + SB.offMs, at: now, n: last.length, s: r2(s) }; says.push(`↩ 🏅 점수 가산: 가산 덕에 산 최근 ${last.length}건 합 ${sg(s)}% < ${sg(SB.sumMin)}% → 3일 쉼`); }
  }
  return says;
}
// 지금 상태: 'off' · 'rest'(3일 쉼) · 'live'
export function sbPhase(cfg, now = Date.now(), st = sbState()) {
  if (sbMode(cfg) === 'off') return 'off';
  if (st.off && now < +st.off.until) return 'rest';
  return 'live';
}

// ── 회의 점수판에 붙이기 (agents.js · 합의 cn 이 붙은 뒤 · 🤝 가점·🏆 토너먼트 전) ─────
//  board: 줄 (b.cn 붙음) · cns: Map(코인 → 합의) (같은 객체에 ev·sb·sbS 를 고침 → 합의 한 줄·카드도 같은 숫자)
//  → { got: [줄], says: [말], ph } · 실패·끔 → 아무것도 안 바꿈
export function sbApply(board, cns, cfg = {}, { now = Date.now(), trades = null, bands = null } = {}) {
  const out = { got: [], says: [], ph: 'off' };
  if (sbMode(cfg) === 'off' || !Array.isArray(board)) return out;
  const st = sbState();
  let T = trades; if (!Array.isArray(T)) { try { T = load('journal', []); } catch { T = []; } }
  try { const s = sbGuard(st, Array.isArray(T) ? T : [], { now, mode: cfg?.mode || null }); if (s.length) { out.says.push(...s); stSave(); } } catch { /* 지키기 실패 → 그대로 */ }
  out.ph = sbPhase(cfg, now, st); if (out.ph !== 'live') return out;
  let B = bands; if (!B) { try { B = sbBandsNow(now); } catch { B = null; } }
  let logged = false;
  for (const b of board) {
    if (!b || b.ai0 || b.pre || !fin(b.cn) || !fin(b.total)) continue;
    const c = cns?.get?.(b.market); if (c?.bk === 'band') continue; // 🚀 v228.219 바탕이 이미 점수 구간별 실측 → 두 번 안 더함
    const ev0 = fin(c?.ev0) ? +c.ev0 : fin(b.cn0) ? +b.cn0 : +b.cn; // 같은 줄에 두 번 더하지 않음 (원래 값에서 다시 셈)
    const x = sbBonus(+b.total - (fin(+b.zcT) ? +b.zcT : 0), B); /* ⚖ v228.x 영점 없는 합계로 */ if (!(x.b > 0)) continue;
    const bb = Math.min(SB.cap, x.b), ev = r3(ev0 + bb), f = ev0 <= 0 && ev > 0 ? 1 : 0;
    b.cn0 = ev0; b.cn = ev; b.sbB = bb; b.sbS = x.s; if (f) b.sbF = 1; else delete b.sbF;
    if (c && typeof c === 'object') { if (!fin(c.ev0)) c.ev0 = ev0; c.ev = ev; c.sb = bb; c.sbS = x.s; }
    out.got.push(b);
    dayAdd(st, now, b.market, f);
    st.log.push({ at: now, m: b.market, t: r2(+b.total), b: bb, s: x.s, ...(f ? { f: 1 } : {}) }); logged = true;
  }
  if (logged) stSave();
  const fl = out.got.filter(b => b.sbF);
  if (fl.length) out.says.push(`🏅 ${fl.map(b => `${b.name || String(b.market).replace('KRW-', '')} ${b.total}점: 합의 기대 ${sg(b.cn0)} + 점수 가산 ${sg(b.sbB)} (${b.sbS}) = ${sg(b.cn)}%`).join(', ')} → 0을 넘음 (막는 관문은 그대로)`);
  return out;
}
// 🔧 검사: 오늘 가산·넘긴 코인 (코인 이름 한 번씩 · log 200줄이 하루를 못 담아도 맞게)
function dayAdd(st, now, m, f) {
  const k = kd(now); if (!st.day || st.day.k !== k) st.day = { k, m: [], f: [] };
  if (!Array.isArray(st.day.m)) st.day.m = []; if (!Array.isArray(st.day.f)) st.day.f = [];
  if (!st.day.m.includes(m)) st.day.m.push(m); if (f && !st.day.f.includes(m)) st.day.f.push(m);
}
// 회의 끝 (agents.js runResearch 감쌈): 기록은 원래 합의 기대로 되돌림 · 가산 덕에 0을 넘은 코인을 사면 res.ai.sb
export function sbFinish(res) {
  if (!res || typeof res !== 'object') return res;
  const bd = Array.isArray(res.board) ? res.board : [];
  const me = res.market ? bd.find(b => b && b.market === res.market && b.sbF) : null;
  if (me && res.decision === 'BUY' && fin(me.sbB) && me.sbB > 0) res.ai = { ...(res.ai || {}), sb: me.sbB };
  for (const b of bd) if (b && fin(b.cn0) && fin(b.sbB)) { b.cnS = b.cn; b.cn = b.cn0; delete b.cn0; }
  return res;
}

// ── 요약 (서버 → 폰 · 숫자만) ─────
export function sbSum(cfg = {}, now = Date.now(), o = {}) {
  const st = sbState(), mode = cfg?.mode || 'dry', today = kd(now);
  let B = null; try { B = o.bands || sbBandsNow(now); } catch { B = null; }
  const hi = sbBonus(SB.hi, B), lo = sbBonus(SB.lo, B);
  const T = sbTrades(Array.isArray(o.trades) ? o.trades : (() => { try { return load('journal', []); } catch { return []; } })(), mode, +st.from || 0).slice(-SB.n), s = T.reduce((a, t) => a + +t.pct, 0); // 🔧 검사: 스스로 지키기·📋 와 같은 창 (쉼 뒤 거래만)
  const D = st.day && st.day.k === today ? st.day : null, dn = D && Array.isArray(D.m) ? D.m.length : 0, dfn = D && Array.isArray(D.f) ? D.f.length : 0;
  return { ph: sbPhase(cfg, now, st), ...(st.off && now < +st.off.until ? { u: +st.off.until, rn: st.off.n, rs: st.off.s } : {}),
    hb: hi.b, hs: hi.s, lb: lo.b, ls: lo.s, d: dn, df: dfn, n: T.length, s: r2(s) };
}
export function sbIn(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : 0), c = v => Math.max(0, Math.round(n(v))), src = v => (typeof v === 'string' && /^(고정|실측 n=\d{1,5})$/.test(v) ? v : '고정');
  return { ph: ['live', 'rest', 'off'].includes(x.ph) ? x.ph : 'live', ...(n(x.u) > 0 ? { u: n(x.u), rn: c(x.rn), rs: n(x.rs) } : {}),
    hb: clamp(n(x.hb), 0, SB.cap), hs: src(x.hs), lb: clamp(n(x.lb), 0, SB.cap), ls: src(x.ls), d: c(x.d), df: c(x.df), n: c(x.n), s: n(x.s) };
}
const phKo = x => (x.ph === 'off' ? '⚙ 끔' : x.ph === 'rest' ? `3일 쉼${x.u ? ` ~${md(x.u)}` : ''} (최근 ${x.rn}건 합 ${sg(x.rs)}%)` : '실전');
const bTx = (b, s) => `${sg(b)}${s === '고정' ? '' : ` (${s})`}`;
// 카드 한 줄 (짧게)
export function sbLine(x) {
  if (!x) return '';
  return `🏅 점수 가산: 3.5점↑ ${bTx(x.hb, x.hs)} · 3점↑ ${bTx(x.lb, x.ls)} · 오늘 넘긴 ${x.df} (가산 ${x.d}) · 성적 ${x.n ? `${x.n}건 합 ${sg(x.s)}%` : '아직 없음'}${x.ph !== 'live' ? ` · ${phKo(x)}` : ''}`;
}
