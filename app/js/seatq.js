// 🪑 v228.x 보통 AI 자리 → 증명된 출처로 (대표님 연구실 회의: '가장 큰 새는 곳은 보통 AI 자리 60분 뒤 손실 n 291, 평균 −0.349, t −9.17' → 1 고름)
//  회의마다 보통('n') 자리 코인을 60분 뒤 성적이 보통보다 0.15%p 이상 나은 출처의 후보로 바꿈 (자리 수·AI 비용 그대로 · 매수 기준·관문 그대로)
//   출처 (재는 곳 = 🔬 AI 자리 쪼개 보기와 같은 줄: 💪 sgBook 'c' 줄 · 7일 · 60분 뒤 g[1] = 규칙대로 팔았으면 · 왕복 비용 뺌 · 같은 코인 60분 안 앞 줄만):
//    'y' 🎯 유진 신호 (10분 안 신호·🔥 집중 · 출신 o 'y') · 'j' 💪 강한 코인 (후보 더하기 sgInj · 출신 o 'j') · 's' ⏳ 시완 장면 (아깝게 sim.near · 🔬 자리 길 'nr')
//   자격: 출처 n ≥ 30 · 보통 n ≥ 30 · 출처 평균 − 보통 평균 ≥ 0.15%p · 채점이 끝난 줄만 (회의 뒤 60분이 지난 줄 · 앞을 보지 않음)
//   후보: 같은 회의 후보 안 · 기준에 닿을 수 있음 · 스테이블·호가 0.5% 넘음·얇은·신규 코인 빼고 · 보유·작전·매수 중·🛡 코인 쉬기·업비트 막힘 빼고
//   순서: 출처 평균 높은 순 → 그 안 코드 점수 높은 순 · 보통 자리는 코드 점수 낮은 것부터 · 보통 자리 1개는 꼭 남김 (대조군 · 보통 성적을 계속 잼)
//   꼬리표: 💪 sgM.o = 출처 · sgM.q = 출처 (바꾼 자리) → 💪 sgBook 'c' 줄 q → 🔬 쪼개 보기 '자리 출신' 칸이 계속 잼
//   🎯 유진 신호 자리(meet3 ③)의 1~2개 한도는 이 길이 실전일 때 없앰 (보통 자리 1개는 남김 · 3번째부터는 바꾼 자리 q 'y')
//  ↩ 자동 끔: 바꾼 자리 최근 40건(20건↑) 60분 뒤 평균 < 같은 기간 보통 자리 평균 → 3일 끔 (예전 자리) → 다시 실전 (그 뒤 줄만 셈)
//  메모리: 새 타이머·폴러 없음 · 회의 때만 계산 (5분 기억 1개 · 작은 숫자만) · 상태는 날짜별 수 8일만
import { load, save, settings } from './store.js';
import { ssSqHook } from './seatsplit.js';

export const SQ = Object.freeze({ st: 'seatSwapSt', minN: 30, edge: 0.15, days: 7, dedupMin: 60, gradeMin: 60, joinMs: 60e3, last: 40, lastMin: 20, baseMin: 5, offDays: 3, memoMs: 5 * 60e3, spMax: 0.5, yjMax: 2 });
export const SQ_SRC = Object.freeze(['y', 'j', 's']);
export const SQ_KO = Object.freeze({ n: '보통', y: '🎯 유진 신호', j: '💪 강한 코인', s: '⏳ 시완 장면' });
// market.js STABLE 과 같은 목록 (가벼운 모듈이라 복사 · 테스트가 같은지 봄)
export const SQ_STABLE = Object.freeze(['USDT', 'USDC', 'USDS', 'USDE', 'USD1', 'USDP', 'DAI', 'TUSD', 'FDUSD', 'PYUSD', 'BUSD', 'RLUSD', 'USDD', 'GUSD', 'EURC']);
const fin = Number.isFinite, DAY = 864e5;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const pc = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%` : '—');
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const sqMode = cfg => (cfg?.seatSwap === 'off' ? 'off' : 'live');

// ── 상태 { rest?: { until, at, n, m, bm }, from, d: { [KST 날짜]: 바꾼 수 } } ─────
export function sqState() {
  let s; try { s = load(SQ.st, null); } catch { s = null; }
  s = s && typeof s === 'object' && !Array.isArray(s) ? { ...s } : {};
  if (!s.d || typeof s.d !== 'object' || Array.isArray(s.d)) s.d = {};
  return s;
}
const stSave = s => { try { const ks = Object.keys(s.d || {}).sort(); for (const k of ks.slice(0, -8)) delete s.d[k]; save(SQ.st, s); } catch { /* 저장 못 해도 자리 그대로 */ } };
const restOn = (s, now) => !!s?.rest && fin(+s.rest.until) && now < +s.rest.until;
export const sqPhase = (cfg, now = Date.now(), s = sqState()) => (sqMode(cfg) === 'off' ? 'off' : restOn(s, now) ? 'rest' : 'live');
export const sqToday = (now = Date.now(), s = sqState()) => +s.d?.[kd(now)] || 0;

// ── 셈 (순수): 출처별 60분 뒤 성적 · 바꾼 자리 vs 보통 ─────────────────────
//  sg = 💪 sgBook 줄 · ss = 🔬 seatSplit 줄 (자리 길 w 'nr' = 시완 아깝게) · from = 자동 끔 뒤 다시 셀 때부터
export function sqCalc(sg = [], ss = [], now = Date.now(), from = 0) {
  const c = (sg || []).filter(r => r && r.k === 'c' && typeof r.m === 'string' && fin(r.at) && fin(r.g?.[1]) && now - r.at >= SQ.gradeMin * 60e3 && now - r.at <= SQ.days * DAY).sort((a, b) => a.at - b.at);
  const last = {}, rows = [];
  for (const r of c) { if (fin(last[r.m]) && r.at - last[r.m] < SQ.dedupMin * 60e3) continue; last[r.m] = r.at; rows.push(r); } // 🔬 쪼개 보기와 같게 (60분 창이 안 겹치게)
  const ssBy = {};
  for (const y of ss || []) if (y && typeof y.m === 'string' && fin(y.at) && y.w === 'nr') (ssBy[y.m] ||= []).push(y.at);
  const nr = r => (ssBy[r.m] || []).some(at => Math.abs(at - r.at) <= SQ.joinMs);
  const st = xs => ({ n: xs.length, m: r3(mean(xs)) });
  const v = r => +r.g[1];
  const o = {
    n: st(rows.filter(r => r.o === 'n' && !r.q).map(v)),
    y: st(rows.filter(r => r.o === 'y').map(v)),
    j: st(rows.filter(r => r.o === 'j').map(v)),
    s: st(rows.filter(r => r.o === 's' || (r.o === 'n' && !r.q && nr(r))).map(v)), // 🔧 검토: 🎯·💪·🚪 줄이 시완 아깝게여도 그 출처에만 셈 (두 번 안 셈)
  };
  const R = rows.filter(r => r.at >= (+from || 0)), Q = R.filter(r => r.q).slice(-SQ.last), t0 = Q.length ? Q[0].at : Infinity;
  const B = R.filter(r => r.o === 'n' && !r.q && r.at >= t0);
  return { o, sw: { n: Q.length, m: r3(mean(Q.map(v))), bn: B.length, bm: r3(mean(B.map(v))) } };
}
// 5분 기억 (회의 때만 부름 · 새 타이머 없음)
let memo = null;
export const sqReset = () => { memo = null; };
const sgLoad = () => { try { const s = load('sgBook', null); return Array.isArray(s?.rows) ? s.rows : []; } catch { return []; } };
const ssLoad = () => { try { const s = load('seatSplit', null); return Array.isArray(s?.rows) ? s.rows : []; } catch { return []; } };
export function sqStats(now = Date.now(), s = sqState(), o = {}) {
  const from = +s.from || 0;
  if (!o.sg && memo && now - memo.at < SQ.memoMs && now >= memo.at && memo.from === from) return memo.v;
  const v = sqCalc(o.sg || sgLoad(), o.ss || ssLoad(), now, from);
  if (!o.sg) memo = { at: now, from, v };
  return v;
}
// 자동 끔 · 쉼 끝 (순수에 가깝게: 상태를 받아 고치고 말 한 줄) → { ph, say, ch }
export function sqCheck(cfg, stats, now = Date.now(), s = sqState()) {
  if (sqMode(cfg) === 'off') return { ph: 'off', say: '', ch: false };
  if (s.rest) {
    if (restOn(s, now)) return { ph: 'rest', say: '', ch: false };
    s.from = +s.rest.until; delete s.rest;
    return { ph: 'live', say: `🪑 보통 자리 바꾸기: ${SQ.offDays}일 끔 끝 → 다시 실전 (그 뒤 자리만 셈)`, ch: true };
  }
  const w = stats?.sw;
  if (w && w.n >= SQ.lastMin && w.bn >= SQ.baseMin && fin(w.m) && fin(w.bm) && w.m < w.bm) {
    s.rest = { until: now + SQ.offDays * DAY, at: now, n: w.n, m: w.m, bm: w.bm };
    return { ph: 'rest', say: `↩ 🪑 보통 자리 바꾸기: 바꾼 자리 최근 ${w.n}건 60분 뒤 ${pc(w.m)} < 같은 기간 보통 ${pc(w.bm)} → ${SQ.offDays}일 끔 (예전 자리 · ${md(now + SQ.offDays * DAY)} 뒤 다시)`, ch: true };
  }
  return { ph: 'live', say: '', ch: false };
}
// 지금 실전인가 (자동 끔 점검 포함 · 상태가 바뀌면 저장) → { ph, stats, say }
export function sqGo(cfg, now = Date.now(), o = {}) {
  if (sqMode(cfg) === 'off') return { ph: 'off', stats: null, say: '' };
  const s = sqState(), stats = o.stats || sqStats(now, s, o), r = sqCheck(cfg, stats, now, s);
  if (r.ch) { stSave(s); sqReset(); }
  return { ph: r.ph, stats: r.ch && r.ph === 'live' && !o.stats ? sqStats(now, s, o) : stats, say: r.say };
}
// 🎯 유진 신호 자리 한도 없앰 (meet3 yjSeats 가 부름 · 실전일 때만 · 쉬는 중·끔이면 예전 1~2개)
//  🔧 검토: 🎯 유진 신호가 실제로 증명된 출처일 때만 (n 30↑ · 보통보다 0.15%p↑) · 아니면 예전 1~2개
export const sqUncap = (cfg, now = Date.now()) => { try { if (sqPhase(cfg, now) !== 'live') return false; return sqSources(sqStats(now)).some(x => x.k === 'y'); } catch { return false; } };

// ── 출처 고르기 (순수) ─────────────────────────────────────────────
//  stats.o: { n, y, j, s: { n, m } } → 자격 있는 출처 [{ k, n, m }] (평균 높은 순)
export function sqSources(stats) {
  const b = stats?.o?.n; if (!b || !(b.n >= SQ.minN) || !fin(b.m)) return [];
  return SQ_SRC.map(k => ({ k, ...(stats.o[k] || {}) })).filter(x => x.n >= SQ.minN && fin(x.m) && x.m - b.m >= SQ.edge - 1e-9).sort((a, b2) => b2.m - a.m);
}
const isStable = m => SQ_STABLE.includes(String(m).replace(/^KRW-/, ''));
const okSeat = p => p && /^KRW-/.test(String(p.market || '')) && !isStable(p.market) && !p.thin && !p.listing && !(fin(+p.book?.spreadPct) && +p.book.spreadPct > SQ.spMax);
// 자리 바꾸기 (순수 · 회의 전 점검 줄 rows = { p, code, best0, b0o? } · min = 가장 낮은 기준 · M = 💪 sgM (출신 o) · hot(m) → 'sig'|'hot'|'' · skip(m) → 빼야 하나)
//  → null | { sub, ins: [{ p, out, k }], say, note? } (note = 자동 끔 말 · 자리는 그대로일 수 있음)
export function sqSwap(o = {}) {
  const g = o.ph ? { ph: o.ph, stats: o.stats, say: '' } : sqGo(o.cfg, o.now ?? Date.now(), o.stats ? { stats: o.stats } : {});
  const note = g.say || '';
  const none = () => (note ? { sub: o.sub, ins: [], say: '', note } : null);
  if (g.ph !== 'live') return none();
  const srcs = sqSources(g.stats); if (!srcs.length) return none();
  const all = Array.isArray(o.all) ? o.all : [], sub = Array.isArray(o.sub) ? [...o.sub] : [];
  if (sub.length < 2 || sub.length >= all.length) return none();
  const rows = Array.isArray(o.rows) ? o.rows : null, rowOf = p => (rows ? rows.find(r => r.p === p) : null);
  const reach = p => { if (!rows) return true; const r = rowOf(p), b = r ? (r.b0o ?? r.best0 ?? r.best) : null; return fin(b) && fin(+o.min) && b >= +o.min - 1e-9; };
  const hotK = p => { try { return typeof o.hot === 'function' ? String(o.hot(p.market) || '') : ''; } catch { return ''; } };
  const skip = p => { try { return typeof o.skip === 'function' ? !!o.skip(p.market) : false; } catch { return true; } };
  const isSrc = { y: p => !!hotK(p), j: p => !!p.sgInj, s: p => !!p.sim?.near };
  const O = o.M?.o && typeof o.M.o === 'object' ? o.M.o : {}, Q = o.M?.q && typeof o.M.q === 'object' ? o.M.q : {};
  const code = p => { const r = rowOf(p); return r && fin(r.code) ? r.code : -sub.indexOf(p) / 100; }; // 점검 줄이 없으면 뒤 자리가 약함
  const any = p => srcs.some(x => isSrc[x.k](p));
  const ord = sub.filter(p => p && (O[p.market] || 'n') === 'n' && !Q[p.market] && !p.focus && !any(p)).sort((a, b) => code(a) - code(b));
  if (ord.length < 2) return none(); // 보통 자리 1개는 대조군으로 남김
  const used = new Set(), ins = [], base = g.stats.o.n;
  const pool = srcs.map(x => ({ ...x, c: all.filter(p => !sub.includes(p) && okSeat(p) && reach(p) && isSrc[x.k](p)).sort((a, b) => code(b) - code(a)) }));
  for (const out of ord.slice(0, ord.length - 1)) {
    let hit = null;
    for (const x of pool) { const p = x.c.find(q => !used.has(q) && !skip(q)); if (p) { hit = { p, x }; break; } }
    if (!hit) break;
    used.add(hit.p); const i = sub.indexOf(out); if (i < 0) continue;
    sub[i] = hit.p; ins.push({ p: hit.p, out, k: hit.x.k, m: hit.x.m });
  }
  if (!ins.length) return none();
  const say = `🪑 ${ins.map(x => `보통 자리 ${x.out.name || x.out.market} → ${SQ_KO[x.k]} ${x.p.name || x.p.market} (보통 ${pc(base.m)} · ${SQ_KO[x.k]} ${pc(x.m)})`).join(' · ')}`;
  return { sub, ins, say, ...(note ? { note } : {}) };
}
// 💪 sgM 고치기: 지금 쓰는 순서에서 빠진 코인 자리에 넣고 출신·바꾼 자리 꼬리표 (meet3 yjTag 와 같은 방법)
export function sqTag(M, ins, now = Date.now()) {
  if (!Array.isArray(ins) || !ins.length) return;
  if (M && Array.isArray(M.old) && Array.isArray(M.alt)) {
    const L = M.live ? M.alt : M.old;
    for (const x of ins) { const i = L.indexOf(x.out?.market); if (i >= 0) L[i] = x.p.market; else if (!L.includes(x.p.market)) L.push(x.p.market); }
    M.o = { ...(M.o && typeof M.o === 'object' ? M.o : {}), ...Object.fromEntries(ins.map(x => [x.p.market, x.k])) };
    M.q = { ...(M.q && typeof M.q === 'object' ? M.q : {}), ...Object.fromEntries(ins.map(x => [x.p.market, x.k])) };
  }
  try { const s = sqState(); s.d[kd(now)] = (+s.d[kd(now)] || 0) + ins.length; stSave(s); } catch { /* 셈만 */ }
}
// 🎯 유진 신호 자리가 한도(1~2개)를 넘어 바꾼 자리 → 바꾼 자리 꼬리표 (이 길 덕분이라)
export function sqMarkY(M, yIns, now = Date.now()) {
  const extra = Array.isArray(yIns) ? yIns.slice(SQ.yjMax) : [];
  if (!extra.length || !M) return 0;
  M.q = { ...(M.q && typeof M.q === 'object' ? M.q : {}), ...Object.fromEntries(extra.map(x => [x.p.market, 'y'])) };
  try { const s = sqState(); s.d[kd(now)] = (+s.d[kd(now)] || 0) + extra.length; stSave(s); } catch { /* 셈만 */ }
  return extra.length;
}

// ── 카드 줄 (🔬 쪼개 보기 카드 · 서버 → 폰 ss.sq 작게 · seatsplit 이 5분마다 같은 기록으로 부름)
//  [단계 0 실전·1 자동 끔·2 ⚙ 끔, 오늘 수, 바꾼 n, 바꾼 평균%, 보통 n, 보통 평균%]
const PH = ['live', 'rest', 'off'];
export function sqSum(now = Date.now(), sg = null, ss = null, cfg = null) {
  const s = sqState(), c = cfg || (() => { try { return settings(); } catch { return {}; } })(), ph = sqPhase(c, now, s);
  const w = (sg ? sqCalc(sg, ss || ssLoad(), now, +s.from || 0) : sqStats(now, s)).sw;
  return [PH.indexOf(ph), sqToday(now, s), w.n, w.m, w.bn, w.bm];
}
ssSqHook((now, sg, ss) => sqSum(now, sg, ss));

// ── 엔진에 붙이기 (simpass installSp 자리 · engine.js 안 바꿈): 회의 자료에 '빼야 하는 코인' (보유·작전·매수 중·업비트 막힘·🛡 코인 쉬기)
export async function sqInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.sqInst) return;
  P.sqInst = 1;
  let R = null, J = null;
  try { [R, J] = await Promise.all([import('./risk.js'), import('./journal.js')]); } catch { R = null; J = null; }
  const o = P.meetCtx; if (typeof o !== 'function') return;
  P.meetCtx = function (...a) {
    const ctx = o.apply(this, a);
    try {
      if (ctx && typeof ctx === 'object') {
        const eng = this, now = Date.now(), st = eng.st || {}, ub = st.upBlock || {};
        const held = new Set([...(st.positions || []).map(p => p.market), st.pending?.market, ...(st.waits || []).map(x => x.market)].filter(Boolean));
        let done = null, off = null;
        ctx.sqSkip = m => {
          if (held.has(m) || +ub[m] > now) return true;
          if (eng.cfg?.protect === false || !R || !J) return false;
          try { done ||= R.protectTrades(J.trades(), eng.cfg); off ||= eng.protOff?.() || {}; return R.coinHits(done, m, now).some(h => !off[h.rule]); } catch { return true; }
        };
      }
    } catch { /* 예전 그대로 */ }
    return ctx;
  };
}
