// 🎯 v228.x 유진 단골 10 (대표님 결정: '현행 유지에 단골 추가' · 다른 코인은 하나도 안 줄이고 안 막음 · 크기 그대로)
//  매일 (한국 00:00 · 켤 때 날짜가 지났으면 처음 쓸 때) 유진(DESK)의 지난 30일 '끝난' 결과로 단골 코인을 10개까지 고름
//   · 결과 = 🎯 데스크 신호 그림자 줄 (deskLog · 비용 뺀 net · 같은 코인 30분 안은 한 묶음 = 1개) + 📐 유진 기술 길 거래 (tk: · 비용 뺀 %)
//   · 코인마다 n ≥ 15 · 평균 > 0 → 평균 × √n 큰 순 → 같으면 24시간 거래대금 큰 순 · 빗썸 유의·업비트 공지 코인 빼고 · 앞을 보지 않음 (끝난 줄만)
//  단골에게만 (다른 코인은 예전 그대로):
//   (a) 회의 순서: 유진 신호(10분 안 · 🔥 집중)가 단골 코인이면 회의 자리 바꾸기 후보에서 먼저 · AI 자리 안에서도 앞으로 (자리 수·한도는 그대로)
//   (b) 코인 맞춤 손절 · 눌림: 그 코인의 끝난 🛑 손절 공부 줄(deskStop)에서 이긴 신호의 MAE(목표 전 가장 깊이 빠진 %)
//       손절 = 이긴 신호 MAE 75% 선 + 0.05 (아래: 왕복 × 2 · 스캘핑 최소 0.5 · 데스크 최소 0.3 · 호가 차이 × 2 / 위: 그 신호 손절 상한)
//       눌림 = 이긴 신호 MAE 25% 선 (0.05 ~ 0.2% · 손절 반 이하) → 데스크 지정가 신호만 60초 안에 그만큼 눌리면 그 값으로 · 안 오면 원래대로
//       크기는 원래 손절로 계산 (안 키움 · 넓으면 손실 한도는 넓은 손절로 다시 봄) · 매수 기준·관문 하나도 안 낮춤
//  ↩ 자동 끔: 단골 거래(pos.ai.dg) 최근 15건(8건↑) 합 < 0 · 또는 평균이 같은 기간 단골 아닌 유진 평균보다 0.1%p 넘게 낮으면 → 3일 쉼 (콘솔 한 줄) → 그 뒤 거래만 다시 셈
//  ⚙ dangol 'live' (기본) | 'off' · 저장 dangolSt (단골 10 · 쉼 · 날짜별 수 8일) · 새 타이머·폴러 없음 (회의·데스크 신호 때만 셈)
//  engine.js · broker.js · notify.js · exitx.js · labhr.js 안 바꿈 (simpass installSp 자리에서 프로토타입만 감쌈) · 서버 → 폰 숫자만 (작게)
import { load, save, srvView, roWatch } from './store.js';

export const DG = Object.freeze({
  st: 'dangolSt', max: 10, days: 30, minN: 15, clMs: 30 * 60e3, wMin: 8, sQ: 0.75, sAdd: 0.05, dQ: 0.25, dMin: 0.05, dMax: 0.2,
  stopMin: 0.5, minDist: 0.3, cap0: 1.2, diff: 0.05, dipMs: 60e3, stepMs: 1000, pxDrift: 0.3,
  last: 15, lastMin: 8, otherMin: 5, gap: 0.1, offDays: 3, dayKeep: 8, memoMs: 30e3, chkMs: 60e3, volMax: 400,
});
const fin = Number.isFinite, DAY = 864e5;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const pc = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%` : '—');
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const quant = (xs, q) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nm = m => String(m || '').replace(/^KRW-/, '');
export const isYj = via => via === 'desk' || (typeof via === 'string' && via.startsWith('tk:'));
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const tEnd = t => Date.parse(t?.at || t?.closed || '') || +t?.closedAt || tOpen(t);
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };

// ── ⚙ 모드 · 상태 { day, at, list: [{ m, n, m0(평균), sc, v, s?, d?, w }], rest?, from, d: { [날짜]: { b 단골 매수, p 회의 앞으로 } } }
export const dgMode = cfg => (cfg?.dangol === 'off' ? 'off' : 'live');
let mem = null;
export const dgReset = () => { mem = null; };
export function dgState(now = Date.now()) {
  if (mem && now - mem.at < DG.memoMs && now >= mem.at) return mem.s;
  let s; try { s = obj0(load(DG.st, null)); } catch { s = {}; }
  s = { ...s }; if (!Array.isArray(s.list)) s.list = []; s.d = obj0(s.d);
  mem = { at: now, s }; return s;
}
const ro = () => { try { return srvView() || roWatch(); } catch { return false; } };
export function dgSave(s) {
  try { const ks = Object.keys(s.d || {}).sort(); for (const k of ks.slice(0, -DG.dayKeep)) delete s.d[k]; s.list = (s.list || []).slice(0, DG.max); if (!ro()) save(DG.st, s); } catch { /* 저장 못 해도 매매 그대로 */ }
  mem = { at: Date.now(), s }; return s;
}
const restOn = (s, now) => !!s?.rest && fin(+s.rest.until) && now < +s.rest.until;
export const dgPhase = (cfg, now = Date.now(), s = dgState(now)) => (dgMode(cfg) === 'off' ? 'off' : restOn(s, now) ? 'rest' : 'live');
export const dgList = (s = dgState()) => (Array.isArray(s?.list) ? s.list : []);
export const dgEntry = (m, s = dgState()) => dgList(s).find(x => x && x.m === m) || null;
// 단골 혜택을 지금 쓰나 (오늘 고른 목록 · 실전 · 끔/쉼이면 아무것도 안 함)
export function dgOn(cfg, m, now = Date.now(), s = dgState(now)) {
  if (dgPhase(cfg, now, s) !== 'live' || s.day !== kd(now)) return null;
  return dgEntry(m, s);
}
const bump = (s, k, now, by = 1) => { const d = (s.d[kd(now)] ||= {}); d[k] = (+d[k] || 0) + by; };

// ── 24시간 거래대금 기억 (회의 후보에서 · 작은 숫자 표 · 최대 400개) ─────────────
const VOL = new Map();
export function dgVolNote(picks = []) {
  for (const p of Array.isArray(picks) ? picks : []) { const v = +p?.ticker?.value24hKRW; if (p?.market && fin(v) && v > 0) { VOL.delete(p.market); VOL.set(p.market, v); } }
  while (VOL.size > DG.volMax) VOL.delete(VOL.keys().next().value);
}
export const dgVol = m => VOL.get(m) || 0;

// ── 고르기 (순수 · 앞을 안 봄) ─────────────────────────────────────────
//  rows: 🎯 deskLog 끝난 줄 { m, t, net, ev?, wd?, sgF? } · trades: 일지 · ys: 🛑 deskStop 끝난 줄 { m, t, a, mae }
//  o: { now, mode, skip(m) → 빼야 하나 (유의·공지), vol(m) → 24시간 거래대금 }
export function dgSamples(rows = [], trades = [], o = {}) {
  const now = o.now ?? Date.now(), lo = now - DG.days * DAY, by = new Map();
  const add = (m, t, v) => { (by.get(m) || by.set(m, []).get(m)).push({ t, v }); };
  const R = (rows || []).filter(r => r && typeof r.m === 'string' && fin(+r.net) && fin(+r.t) && r.t >= lo && r.t <= now && r.ev !== 0 && !r.wd && !r.sgF).sort((a, b) => a.t - b.t);
  const cl = new Map();
  for (const r of R) { let c = cl.get(r.m); if (!c || r.t - c.t >= DG.clMs) { c = { t: r.t, s: 0, k: 0 }; cl.set(r.m, c); add(r.m, r.t, c); } c.s += +r.net; c.k++; } // 30분 묶음 = 표본 1개
  for (const xs of by.values()) for (const x of xs) if (x.v && typeof x.v === 'object') x.v = x.v.s / x.v.k;
  for (const t of trades || []) {
    if (!t || t.gone || !(typeof t.via === 'string' && t.via.startsWith('tk:')) || !fin(+t.pct) || typeof t.market !== 'string') continue; // 🎯 데스크 거래는 신호 줄에 이미 있음 (두 번 안 셈)
    if (o.mode && (t.mode || 'dry') !== o.mode) continue;
    const e = tEnd(t); if (!(e >= lo && e <= now)) continue;
    add(t.market, e, +t.pct);
  }
  return by;
}
export function dgPick(rows = [], trades = [], o = {}) {
  const by = dgSamples(rows, trades, o), skip = typeof o.skip === 'function' ? o.skip : () => false, vol = typeof o.vol === 'function' ? o.vol : () => 0;
  const out = [];
  for (const [m, xs] of by) {
    const n = xs.length, mv = mean(xs.map(x => x.v));
    if (n < DG.minN || !(mv > 0)) continue;
    let sk = false; try { sk = !!skip(m); } catch { sk = true; }
    if (sk) continue;
    out.push({ m, n, m0: r3(mv), sc: r3(mv * Math.sqrt(n)), v: +vol(m) || 0 });
  }
  out.sort((a, b) => b.sc - a.sc || b.v - a.v || b.n - a.n || (a.m < b.m ? -1 : 1));
  const L = out.slice(0, DG.max);
  for (const x of L) Object.assign(x, dgLearn(o.ys || [], x.m, o.now ?? Date.now()));
  return L;
}
// 코인 맞춤 손절·눌림 (그 코인 끝난 🛑 손절 공부 줄 · 30일 · 이긴 신호 8개↑)
export function dgLearn(ys = [], m, now = Date.now()) {
  const W = (ys || []).filter(r => r && r.m === m && fin(+r.t) && r.t <= now && now - r.t <= DG.days * DAY && fin(+r.a) && +r.a > 0 && fin(+r.mae) && +r.mae >= 0).map(r => +r.mae);
  if (W.length < DG.wMin) return { w: W.length };
  const s = r2(quant(W, DG.sQ) + DG.sAdd), d0 = quant(W, DG.dQ), d = d0 >= DG.dMin ? r2(Math.min(DG.dMax, d0)) : 0;
  return { w: W.length, s, ...(d > 0 ? { d } : {}) };
}
// 쓸 때 자르기 (순수): 손절 = clamp(배운 값, 아래, 위) · 원래와 0.05 안이면 그대로 (null) · 눌림 ≤ 0.2 · ≤ 손절 반
//  x: 데스크 신호 { stopPct, rt, sp, cap, mkt, re, rty, wide, ys }
export function dgPlan(e, x = {}) {
  if (!e) return null;
  const s0 = +x.stopPct; if (!(s0 > 0)) return null;
  const lo = Math.max(2 * (+x.rt || 0), DG.stopMin, DG.minDist, 2 * (+x.sp || 0)), hi = +x.cap > 0 ? +x.cap : DG.cap0;
  let s = null;
  // 🔧 검토: 배운 쪽으로만 움직임 (배운 값이 좁은데 아래 한도 때문에 오히려 넓어지는 일 없음 · 넓을 땐 목표 % 넘지 않음 = v228.139 '목표 ≥ 손절')
  const tg = +x.tg > 0 ? +x.tg : Infinity, hi2 = Math.min(hi, Math.max(s0, tg));
  if (fin(+e.s) && +e.s > 0 && !x.wide && !x.ys?.a && hi >= lo) {
    const c = r2(Math.max(lo, Math.min(hi2, +e.s)));
    if (Math.abs(c - s0) >= DG.diff - 1e-9 && (+e.s < s0 ? c < s0 : c > s0)) s = c;
  } // 📏 넓은 손절 · 🛑 학습 손절(증명)이 이미 정했으면 그대로
  const sE = s ?? s0;
  let d = 0;
  if (fin(+e.d) && +e.d > 0 && !x.mkt && !x.re && !x.rty) d = r2(Math.min(+e.d, DG.dMax, sE / 2));
  if (!(d >= DG.dMin)) d = 0;
  return { m: e.m, s, s0, d };
}

// ── 회의 순서 (순수에 가깝게) ──────────────────────────────────────────
//  yjSeats 후보 정렬: 같은 신호 종류 안에서 단골 먼저 (자리 수·한도 그대로)
export const dgFirst = (cfg, m, now = Date.now()) => { try { return dgOn(cfg, m, now) ? 1 : 0; } catch { return 0; } };
//  AI 자리 안 순서: 유진 신호가 난 단골 코인을 앞으로 (같은 코인들 · 순서만) → { sub, moved }
export function dgOrder(cfg, sub = [], hot = null, now = Date.now()) {
  if (!Array.isArray(sub) || sub.length < 2 || typeof hot !== 'function' || dgPhase(cfg, now) !== 'live') return { sub, moved: [] };
  const isF = p => { try { return !!p && !!dgOn(cfg, p.market, now) && !!String(hot(p.market) || ''); } catch { return false; } };
  const F = sub.filter(isF); if (!F.length) return { sub, moved: [] };
  const out = [...F, ...sub.filter(p => !F.includes(p))];
  const moved = F.filter(p => sub.indexOf(p) !== out.indexOf(p)).map(p => p.market);
  if (moved.length) { try { const s = dgState(now); bump(s, 'p', now, moved.length); dgSave(s); } catch { /* 셈만 */ } }
  return { sub: out, moved };
}

// ── 자동 끔 (순수에 가깝게) ────────────────────────────────────────────
//  단골 거래 = 유진 거래 중 ai.dg · 그 외 = 유진 거래 중 ai.dg 없음 (같은 기간: 단골 창 첫 거래 뒤)
export function dgRecent(trades = [], mode = null, from = 0) {
  const T = (trades || []).filter(t => t && !t.gone && isYj(t.via) && fin(+t.pct) && (!mode || (t.mode || 'dry') === mode)).sort((a, b) => tOpen(a) - tOpen(b));
  const D = T.filter(t => t.ai?.dg && tOpen(t) >= (+from || 0)).slice(-DG.last), t0 = D.length ? tOpen(D[0]) : Infinity;
  const O = T.filter(t => !t.ai?.dg && tOpen(t) >= t0), v = xs => xs.map(t => +t.pct);
  const s = D.reduce((a, t) => a + +t.pct, 0);
  return { n: D.length, sum: r2(s), m: r3(mean(v(D))), on: O.length, om: r3(mean(v(O))) };
}
export function dgCheck(cfg, trades = [], now = Date.now(), s = dgState(now)) {
  if (dgMode(cfg) === 'off') return { ph: 'off', say: '', ch: false };
  if (s.rest) {
    if (restOn(s, now)) return { ph: 'rest', say: '', ch: false };
    s.from = +s.rest.until; delete s.rest;
    return { ph: 'live', say: `🎯 유진 단골: ${DG.offDays}일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)`, ch: true };
  }
  const r = dgRecent(trades, cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null, +s.from || 0);
  if (r.n >= DG.lastMin) {
    const bad = r.sum < 0 ? `최근 ${r.n}건 합 ${pc(r.sum)}` : r.on >= DG.otherMin && fin(r.om) && fin(r.m) && r.m < r.om - DG.gap - 1e-9 ? `최근 ${r.n}건 평균 ${pc(r.m)} < 단골 아닌 유진 ${pc(r.om)} − ${DG.gap}%p` : '';
    if (bad) {
      s.rest = { until: now + DG.offDays * DAY, at: now, n: r.n, sum: r.sum, m: r.m, om: r.om };
      return { ph: 'rest', say: `↩ 🎯 유진 단골: ${bad} → ${DG.offDays}일 쉼 (단골 혜택 끔 · 다른 코인 그대로 · ${md(now + DG.offDays * DAY)} 뒤 다시)`, ch: true };
    }
  }
  return { ph: 'live', say: '', ch: false };
}
export const dgSay = (L = []) => (L.length ? `🎯 오늘 단골 ${L.length}: ${L.map(x => `${nm(x.m)}(${x.n}·${pc(x.m0)})`).join(' ')}` : '🎯 오늘 단골 0: 조건(30일 n 15↑ · 평균 +) 맞는 코인 없음 (예전 그대로)');

// ── 엔진 쪽 (하루 한 번 고르기 · 자동 끔 점검 · 데스크 손절·눌림 · 회의 거래대금) ──
//  eng: 엔진 · 오늘 날짜가 다르면 고름 (한국 00:00 뒤 처음 쓸 때 = 켤 때 날짜가 지났으면 바로)
export function dgEnsure(eng, now = Date.now(), o = {}) {
  const cfg = eng?.cfg || {};
  if (dgMode(cfg) === 'off' || ro() || eng?.roOn) return dgState(now);
  const s = dgState(now), say = t => { try { eng?.log?.(t); } catch { /* 말만 */ } try { eng?.ui?.say?.('DESK', t); } catch { /* 말만 */ } };
  let tr = null; const T = () => (tr ||= (o.trades || jTrades()));
  let ch = false;
  if (!(now - (+eng?.dgChkAt || 0) < DG.chkMs && now >= +eng?.dgChkAt)) {
    if (eng) eng.dgChkAt = now;
    const c = dgCheck(cfg, T(), now, s); if (c.ch) ch = true; if (c.say) say(c.say);
  }
  // 🔧 검토: 켠 직후 빗썸 유의 목록을 아직 못 읽었으면 읽기를 걸고 이번엔 안 고름 (유의 코인이 하루 단골이 되지 않게 · 10분 넘게 못 읽으면 그냥 고름 · 공지 막힘은 그대로 뺌)
  const wOk = !!eng?.dkWarn?.set || typeof eng?.deskWarnLoad !== 'function' || o.rows;
  if (s.day !== kd(now) && !wOk) {
    if (!eng.dgW0) eng.dgW0 = now;
    if (now - eng.dgW0 < 10 * 60e3) { try { eng.deskWarnLoad(now)?.catch?.(() => null); } catch { /* 다음에 */ } if (ch) dgSave(s); return s; }
  }
  if (s.day !== kd(now)) {
    let rows = [], ys = [];
    try { rows = o.rows || eng?.deskL?.()?.rows || load('deskLog', null)?.rows || []; } catch { rows = []; }
    try { ys = o.ys || eng?.ysV?.()?.rows || load('deskStop', null)?.rows || []; } catch { ys = []; }
    const w = eng?.dkWarn, ub = eng?.st?.upBlock || {};
    const skip = m => (w?.set?.has?.(m) && now - (+w.at || 0) <= DAY) || +ub[m] > now;
    let L = []; try { L = dgPick(rows, T(), { now, mode: cfg.mode === 'live' ? 'live' : 'dry', skip, vol: o.vol || dgVol, ys }); } catch { L = []; }
    s.day = kd(now); s.at = now; s.list = L; ch = true; say(dgSay(L));
  }
  if (ch) dgSave(s);
  return s;
}

export function dgInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.dgInst) return;
  P.dgInst = 1;
  // 회의 자료: 하루 고르기 · 자동 끔 점검 · 후보 거래대금 기억 (새 타이머 없음)
  const mc = P.meetCtx;
  if (typeof mc === 'function') P.meetCtx = function (...a) {
    const ctx = mc.apply(this, a);
    try { dgVolNote(ctx?.snap?.picks); dgEnsure(this, Date.now()); } catch { /* 예전 그대로 */ }
    return ctx;
  };
  // 🎯 데스크 매수: 단골 코인이면 눌림 기다림(60초 · 안 오면 원래대로) · 코인 맞춤 손절 (codeBuy 에서) · 꼬리표 ai.dg
  const dt = P.deskTry;
  if (typeof dt === 'function') P.deskTry = async function (m, x, now = Date.now(), ...rest) {
    let g = null;
    try { dgEnsure(this, now); const e = dgOn(this.cfg, m, now); if (e && x && !x.sgF) g = dgPlan(e, x) || { m, s: null, s0: +x.stopPct, d: 0 }; } catch { g = null; }
    if (!g) return dt.call(this, m, x, now, ...rest);
    let x1 = x, t1 = now;
    if (g.d > 0) {
      const W = (this.dgWait ||= new Set()); if (W.has(m)) return { no: '🎯 같은 코인 단골 눌림 기다리는 중' }; // 🔧 검토: 기다리는 사이 같은 코인 신호가 또 와도 두 번 안 삼
      W.add(m);
      try { const w = await this.dgDip(m, x, g.d); if (w) { x1 = w; g.dh = 1; } } catch { x1 = x; } finally { W.delete(m); }
      t1 = Date.now(); // 🔧 검토: 기다렸으면 (눌림 없이 원래 값이어도) 관문은 지금 시각으로
    }
    const P0 = (this.dgPend ||= {}); P0[m] = g;
    try {
      const r = await dt.call(this, m, x1, t1, ...rest);
      if (r?.pos && !r.add) { try { const s = dgState(); bump(s, 'b', Date.now()); dgSave(s); } catch { /* 셈만 */ } }
      return r;
    } finally { if (P0[m] === g) delete P0[m]; }
  };
  // 눌림 기다림: 매수호가가 신호 값 × (1 − d%) 아래로 오면 그 값 (1초마다 · 최대 60초 · 값이 0.3% 넘게 오르면 그만) → 새 신호 값 | null (원래대로)
  P.dgDip = async function (m, x, d) {
    const want = +x.entry * (1 - d / 100), ref = +x.ask > 0 ? +x.ask : +x.entry, end = Date.now() + (+this.dgDipMs >= 0 ? +this.dgDipMs : DG.dipMs), step = +this.dgStep > 0 ? +this.dgStep : DG.stepMs;
    if (!(want > 0)) return null;
    for (;;) {
      const t = Date.now();
      const q = this.deskBook?.(m, t);
      if (q?.bid > 0 && q.ask >= q.bid) {
        if (q.bid <= want * (1 + 1e-12)) return { ...x, entry: q.bid, ask: q.ask, last: +this.prices?.[m] || q.ask, sp: (q.ask - q.bid) / ((q.ask + q.bid) / 2) * 100, dgd: d };
        if (q.ask > ref * (1 + DG.pxDrift / 100)) return null;
      }
      if (t >= end || this.reloading || !this.timer) return null; // 근무 멈춤·설정 재시작이면 원래대로
      await new Promise(r => setTimeout(r, Math.max(1, Math.min(step, end - t))));
    }
  };
  // 주문 길: 크기는 원래 손절로 · 보유 손절만 단골 손절로 (호가 칸으로 넓힌 손절이면 그대로) · 꼬리표 ai.dg (+ dgs 손절 · dgd 눌림)
  const cb = P.codeBuy;
  if (typeof cb === 'function') P.codeBuy = function (o, ...a) {
    const g = o && o.via === 'desk' && !o.add ? this.dgPend?.[o.m] : null;
    if (!g) return cb.call(this, o, ...a);
    const s = g.s, o2 = { ...o, ai: { ...(o.ai || {}), dg: 1, ...(s ? { dgs: s, dgs0: +o.stopPct } : {}), ...(g.dh ? { dgd: g.d } : {}) } };
    if (s) {
      const ex = o.extra, s0 = +o.stopPct;
      if (s > s0) o2.slAct = Math.max(+o.slAct || 0, s); // 넓으면 손실 한도는 넓은 손절로 다시 봄 (줄이기만)
      o2.extra = (f = {}, stop) => {
        const base = (typeof ex === 'function' ? ex(f, stop) : ex) || {}, avg = +f?.avg;
        if (!(avg > 0) || !(stop > 0) || (1 - stop / avg) * 100 > s0 + 0.01) return base; // 호가 칸으로 이미 넓힌 손절은 그대로
        const sp = avg * (1 - s / 100); return { ...base, stop: sp, initStop: sp };
      };
      o2.text = `${o.text || ''} · 🎯 단골 손절 −${s}% (원래 −${s0}%)`;
    }
    if (g.dh) o2.text = `${o2.text || o.text || ''} · 🎯 단골 눌림 −${g.d}% 에서 삼`;
    return cb.call(this, o2, ...a);
  };
}

// ── 카드 · 서버 → 폰 (숫자만 · 작게) ──────────────────────────────────
//  { p: 0 실전 · 1 쉼 · 2 끔, u: 쉼 끝, l: [[코인, n, 평균, 손절, 눌림]], r: [n, 평균, 승률%] 단골 거래, o: [..] 그 외 유진, b: 오늘 단골 매수, q: 오늘 회의 앞으로 }
const PH = ['live', 'rest', 'off'];
export function dgSum(cfg = {}, now = Date.now(), o = {}) {
  const s = o.st || dgState(now), T = Array.isArray(o.trades) ? o.trades : jTrades(), mode = cfg.mode === 'live' ? 'live' : 'dry', lo = now - DG.days * DAY;
  const Y = T.filter(t => t && !t.gone && isYj(t.via) && fin(+t.pct) && (t.mode || 'dry') === mode && tOpen(t) >= lo);
  const st = xs => [xs.length, r3(mean(xs.map(t => +t.pct))), xs.length ? Math.round(xs.filter(t => +t.pct > 0).length / xs.length * 100) : null];
  const today = s.day === kd(now) ? dgList(s) : [], d = obj0(s.d?.[kd(now)]);
  return {
    p: PH.indexOf(dgPhase(cfg, now, s)), ...(restOn(s, now) ? { u: +s.rest.until } : {}),
    l: today.map(x => [nm(x.m).slice(0, 12), +x.n || 0, r3(+x.m0), fin(+x.s) ? +x.s : null, fin(+x.d) ? +x.d : null]),
    r: st(Y.filter(t => t.ai?.dg)), o: st(Y.filter(t => !t.ai?.dg)), b: +d.b || 0, q: +d.p || 0,
  };
}
export function dgIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0)), nn = v => (v == null || !fin(+v) ? null : +v);
  const tri = a => (Array.isArray(a) ? [c(a[0]), nn(a[1]), nn(a[2])] : [0, null, null]);
  return {
    p: c(x.p) % 3, ...(fin(+x.u) ? { u: +x.u } : {}),
    l: (Array.isArray(x.l) ? x.l : []).slice(0, DG.max).filter(Array.isArray).map(a => [String(a[0] ?? '').slice(0, 12), c(a[1]), nn(a[2]), nn(a[3]), nn(a[4])]),
    r: tri(x.r), o: tri(x.o), b: c(x.b), q: c(x.q),
  };
}
const PH_KO = ['실전', '3일 쉼', '꺼짐'];
export function dgLines(x) {
  if (!x) return [];
  const L = x.l || [], [rn, rm, rw] = x.r || [], [on, om, ow] = x.o || [];
  const res = (n, m, w) => `${n || 0}건${n ? ` · 평균 ${pc(m)} · 승률 ${w ?? '—'}%` : ''}`;
  return [
    L.length ? `🎯 오늘 단골 ${L.length}: ${L.map(a => `${a[0]}(${a[1]}·${pc(a[2])})`).join(' ')}` : '🎯 오늘 단골 0: 조건 맞는 코인 없음 (예전 그대로)',
    `상태 ${PH_KO[x.p] ?? '실전'}${x.p === 1 && x.u ? ` (${md(x.u)} 까지)` : ''} · 오늘 단골 매수 ${x.b || 0} · 회의 앞으로 ${x.q || 0}`,
    `30일 단골 거래 ${res(rn, rm, rw)} vs 그 외 유진 ${res(on, om, ow)}`,
  ];
}
export const DG_RULE = '단골: 30일 n 15↑ · 평균 + · 평균×√n 순 · 유의 빼고 · 혜택: 회의 앞으로 · 코인 맞춤 손절·눌림 (크기 그대로) · 최근 15건 손해면 3일 쉼';
export function dgCard(x) {
  if (!x) return '<p class="empty">단골 기록 없음</p>';
  const L = x.l || [];
  const tune = L.filter(a => fin(a[3]) || fin(a[4])).map(a => `${a[0]} ${fin(a[3]) ? `손절 −${a[3]}%` : ''}${fin(a[4]) ? ` 눌림 −${a[4]}%` : ''}`.trim());
  return dgLines(x).map(l => `<p class="note">${esc(l)}</p>`).join('') + (tune.length ? `<p class="note muted">${esc(`코인 맞춤: ${tune.join(' · ')}`)}</p>` : '') + `<p class="note muted">${esc(DG_RULE)}</p>`;
}
