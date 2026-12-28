// 🌊 v228.x 상승장 회의 기준 완화 (대표님 결정 '30하고' · 코드 · AI 0원 · 바로 실전 + 자동 복귀)
//  시장 전체가 같이 오를 때 회의 기준 점수(분위기 표 + 🛑 브레이크 = 점수판 합계와 비교하는 값)를 한 단계(−0.5점) 낮춤
//   · 알아보기 (엔진이 1분마다 받는 전체 시세 eng.polls · 새 요청 0): 15분 전과 비교
//     BTC 15분 > +0.3% · 오른 코인 비율 ≥ 60% · 코인 15분 등락 가운데값 > +0.2%
//   · 쫓아가지 않기: BTC 60분 > +2.5% · BTC 15분 > +1.5% (급등) · BTC 급락 · 서킷 브레이커 · 새 매수 멈춤 · 큰 경제 일정 · 시장 폭 낮음 → 안 켬
//   · 켜져 있으면: 기준 −0.5 (바닥 0.5 · 🏜 가뭄 낮춤과 안 겹침: 이게 더 낮음) · 🎯 기대 수익·바탕·합의·큰 악재·막는 관문은 그대로 · 🤝·🔧 가점은 이때 안 씀 (겹쳐 낮아지지 않게)
//   · 이 완화로만 넘은 후보(줄 tdP)를 사면 꼬리표 ai.td = 1 · 크기 ×0.5 (다른 줄이기와 작은 쪽 하나 · 겹쳐 더 작게 안 함)
//  ↩ 자동 복귀: 최근 td 매수 15건(8건↑) 비용 뺀 합 < −1.5% → 3일 끔 → 다시 실전 (그 뒤 거래만 셈)
//  ⚙ tideBar: 'live' (기본) · 'off' (예전 그대로)
//  가벼운 모듈 (store 만) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 서버 → 폰 숫자만
import { load, save } from './store.js';
import { isScalp } from './sim.js';
import { macroNow } from './macro.js';

export const TD = Object.freeze({
  st: 'tideBarSt', b15: 0.3, br: 60, med: 0.2, b60Max: 2.5, b15Max: 1.5, step: 0.5, floor: 0.5, k: 0.5,
  n: 15, minN: 8, sumMin: -1.5, offMs: 3 * 86400e3, freshMs: 3 * 60e3, lo15: 14 * 60e3, hi15: 17 * 60e3, lo60: 55 * 60e3, hi60: 66 * 60e3,
  b15Off: 0.15, brOff: 50, medOff: 0.1, minCoins: 30, days: 8, meetMs: 20 * 60e3, tickMs: 10 * 60e3, minGapMs: 2 * 60e3,
});
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const sg1 = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(1)}`);
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };

// ── ⚙ 모드 · 상태 { d: { 날짜: { m 켜진 분 · n 완화 회의 · p 넘은 후보 · b 산 것 } }, rest?: { until, at, n, s }, from } ─────
export const tdMode = cfg => (cfg?.tideBar === 'off' ? 'off' : 'live');
let ST = null;
export function tdState() {
  if (ST) return ST;
  try { ST = obj0(load(TD.st, null)); } catch { ST = {}; }
  ST.d = obj0(ST.d);
  return ST;
}
const stSave = () => {
  try {
    if (!ST) return;
    const ks = Object.keys(ST.d).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - TD.days))) delete ST.d[k];
    save(TD.st, ST);
  } catch { /* 저장 못 해도 매매 그대로 */ }
};
export const _tdReset = () => { ST = null; CUR = { on: false, at: 0, x: null, miss: 0 }; LAST = null; };
const day = (st, now) => (st.d[kd(now)] = obj0(st.d[kd(now)]));
export const tdRest = (now = Date.now(), st = tdState()) => !!st?.rest && now < +st.rest.until;
export const tdPhase = (cfg, now = Date.now(), st = tdState()) => (tdMode(cfg) === 'off' ? 'off' : tdRest(now, st) ? 'rest' : 'live');

// ── 알아보기 (순수): polls [{ at, px:{m:값} }] → { b15, b60, br, med, n, at } | null ─────
const back = (polls, last, lo, hi) => { for (let i = polls.length - 1; i >= 0; i--) { const x = polls[i], g = last.at - x.at; if (g >= lo && g <= hi && x?.px) return x; if (g > hi) break; } return null; };
export function tdCalc(polls, now = Date.now()) {
  const P = Array.isArray(polls) ? polls : [];
  const last = P.at(-1); if (!last?.px || now - last.at > TD.freshMs) return null;
  const p15 = back(P, last, TD.lo15, TD.hi15); if (!p15) return null;
  const p60 = back(P, last, TD.lo60, TD.hi60);
  const ch = (a, b) => (a > 0 && b > 0 ? (a / b - 1) * 100 : null);
  const b15 = ch(+last.px['KRW-BTC'], +p15.px['KRW-BTC']); if (b15 == null) return null;
  const b60 = p60 ? ch(+last.px['KRW-BTC'], +p60.px['KRW-BTC']) : null;
  const rs = [];
  for (const [m, p] of Object.entries(last.px)) { if (!/^KRW-/.test(m)) continue; const r = ch(+p, +p15.px[m]); if (r != null) rs.push(r); }
  if (rs.length < TD.minCoins) return null;
  rs.sort((a, b) => a - b);
  const mid = rs.length >> 1, med = rs.length % 2 ? rs[mid] : (rs[mid - 1] + rs[mid]) / 2;
  return { b15: r2(b15), b60: b60 == null ? null : r2(b60), br: Math.round(rs.filter(r => r > 0).length / rs.length * 100), med: r2(med), n: rs.length, at: last.at };
}
// 판정 (순수): x + 막는 표시(flags) → { on, why, hard }
//  켜져 있으면(was) 끄는 문턱은 조금 낮게 (BTC 15분 > +0.15% · 오른 코인 ≥ 50% · 가운데값 > +0.1%) → 문턱 근처에서 1~2분마다 켜졌다 꺼졌다 안 함 (급등·급락·브레이커는 바로 끔)
export function tdJudge(x, f = {}, was = false) {
  if (f.crash) return { on: false, why: 'BTC 급락', hard: 1 };
  if (f.brk) return { on: false, why: f.brk, hard: 1 };
  if (f.bad) return { on: false, why: f.bad, hard: 1 };
  if (!x) return { on: false, why: '시세 15분 모자람' };
  if (x.b15 > TD.b15Max) return { on: false, why: `BTC 15분 ${sg(x.b15)}% 급등 (쫓지 않음)`, hard: 1 };
  if (x.b60 == null) return { on: false, why: 'BTC 60분 시세 모자람' };
  if (x.b60 > TD.b60Max) return { on: false, why: `BTC 60분 ${sg(x.b60)}% 급등 (쫓지 않음)`, hard: 1 };
  const b15 = was ? TD.b15Off : TD.b15, br = was ? TD.brOff : TD.br, med = was ? TD.medOff : TD.med;
  if (!(x.b15 > b15)) return { on: false, why: `BTC 15분 ${sg(x.b15)}%` };
  if (!(x.br >= br)) return { on: false, why: `오른 코인 ${x.br}%` };
  if (!(x.med > med)) return { on: false, why: `가운데값 ${sg(x.med)}%` };
  return { on: true, why: '' };
}
export const tdOnSay = x => `🌊 시장 같이 오름 (BTC ${sg1(x.b15)}% · 오른 코인 ${x.br}%) → 회의 기준 한 단계 완화`;
export const tdOffSay = why => `🌊 상승장 완화 끝 (${why}) → 회의 기준 원래대로`;

// 엔진에서 막는 표시 (BTC 급락 · 서킷 브레이커 · 새 매수 멈춤 · 큰 경제 일정 · 시장 폭 낮음)
export function tdFlags(eng) {
  const f = {};
  try { if (eng?.btcCrash) f.crash = 1; } catch { /* 모름 */ }
  try { const lv = eng?.brakeLevel; if (lv && lv !== 'healthy') f.brk = '서킷 브레이커'; } catch { /* 모름 */ }
  try { if (eng?.st?.kill) f.brk = '새 매수 멈춤'; } catch { /* 모름 */ }
  try { if (macroNow(eng?.cfg || {})) f.bad = '큰 경제 일정'; } catch { /* 모름 */ } // 📅 엔진 macroBlock 은 안 부름 (macroHit 을 바꾸고 ⚙ softGate 가 풀어 주면 '' → 큰 일정에도 켜질 수 있음)
  try { if (eng?.brLow) f.bad = f.bad || '시장 폭 낮음'; } catch { /* 모름 */ }
  return f;
}

// ── 지금 (모듈 상태 · 엔진 1분 시세마다 tdEval) ─────
let CUR = { on: false, at: 0, x: null, miss: 0 };
export const tdNow = () => CUR;
export const _tdSet = (on, x = null, at = Date.now()) => { CUR = { on: !!on, at, x, miss: 0 }; };
// 회의에서: 지금 기준을 낮추나 (설정 실전 · 쉼 아님 · 3분 안 판정이 켜짐)
export const tdBarOn = (cfg, now = Date.now()) => tdPhase(cfg, now) === 'live' && CUR.on && now - CUR.at <= TD.freshMs;
// 낮춘 기준 (순수): −0.5 · 바닥 0.5 · 원래보다 높아지지 않음
export const tdNeed = need => (fin(need) ? Math.min(need, Math.max(TD.floor, r2(need - TD.step))) : need);

// 1분 시세 뒤 (엔진 this): 판정 · 켜짐/꺼짐 말 · 켜진 분 · 쉼 끝/되돌림
export function tdEval(eng, now = Date.now()) {
  const cfg = eng?.cfg || {}, st = tdState(), says = [];
  let x = null; try { x = tdCalc(eng?.polls, now); } catch { x = null; }
  const was = CUR.on;
  const j = tdJudge(x, tdFlags(eng), was);
  let on = j.on;
  if (!on && was && !j.hard && CUR.miss < 1) { on = true; CUR.miss = (CUR.miss || 0) + 1; } else if (on) CUR.miss = 0; // 한 번 빠진 건 봐줌 (깜빡임 막기 · 급등·급락·브레이커는 바로 끔)
  if (!on) CUR.miss = 0;
  const live = tdPhase(cfg, now, st) === 'live';
  let dirty = false;
  if (on && live) {
    const d = day(st, now), gap = CUR.at > 0 && CUR.on ? Math.min(now - CUR.at, TD.minGapMs) : 0;
    if (gap > 0) { d.ms = (+d.ms || 0) + gap; d.m = Math.floor(d.ms / 60e3); dirty = true; }
  }
  if (live && on !== was) says.push(on ? tdOnSay(x) : tdOffSay(j.why || '조건 안 맞음'));
  CUR = { on, at: now, x, miss: CUR.miss || 0, ...(on ? {} : { why: j.why || '' }) };
  if (dirty) stSave();
  return says;
}
// ↩ 스스로 지키기 (st 를 고침) → 새로 한 말
const tdTr = (trades, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.td && (!mode || (t.mode || 'dry') === mode) && fin(+t.pct));
export function tdGuard(st, trades = [], { now = Date.now(), mode = null } = {}) {
  const says = [];
  if (st.rest && !(now < +st.rest.until)) { st.from = +st.rest.until; delete st.rest; says.push('🌊 상승장 완화: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'); }
  if (!st.rest) {
    const last = tdTr(trades, mode).filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-TD.n), s = last.reduce((a, t) => a + +t.pct, 0);
    if (last.length >= TD.minN && s < TD.sumMin) {
      st.rest = { until: now + TD.offMs, at: now, n: last.length, s: r2(s) };
      says.push(`↩ 🌊 상승장 완화: 최근 ${last.length}건 합 ${sg(s)}% < ${TD.sumMin}% → ${TD.offMs / 86400e3}일 끔 (~${md(st.rest.until)} 뒤 다시)`);
    }
  }
  return says;
}

// ── 회의 (agents.js): 이 완화로만 넘은 후보 표시 · 기록 ─────
let LAST = null; // { at, ms: Set }
//  완화가 아닌 회의(need ≥ needN)도 불러서 지난 표시를 지움 (예전 완화 회의 표시가 20분 안 다른 회의의 작전에 붙지 않게)
export function tdMark(board, need, needN, now = Date.now()) {
  const ms = [];
  if (!(fin(need) && fin(needN) && need < needN)) { LAST = null; for (const b of Array.isArray(board) ? board : []) if (b) delete b.tdP; return ms; }
  for (const b of Array.isArray(board) ? board : []) {
    if (!b) continue;
    delete b.tdP;
    if (b.ai0 || b.ubS || b.hv || !fin(+b.total)) continue;
    if (+b.total >= need - 1e-9 && +b.total < needN - 1e-9) { b.tdP = 1; ms.push(b.market); }
  }
  LAST = { at: now, ms: new Set(ms) };
  try { const st = tdState(), d = day(st, now); d.n = (+d.n || 0) + 1; d.p = (+d.p || 0) + ms.length; stSave(); } catch { /* 셈만 */ }
  return ms;
}
export const tdLastMeet = () => LAST;

// ── 크기 (순수): 다른 줄이기와 '작은 쪽 하나' (승우·위원회 크기 g · 안쪽 s2 배수 xi · ⭐ 미만 ×0.5 예상 sc) ─────
export function tdMult(k = TD.k, { g = 1, xi = 1, sc = 1 } = {}) {
  const G = fin(+g) && g > 0 && g < 1 ? +g : 1, X = fin(+xi) && xi > 0 && xi < 1 ? +xi : 1, S = fin(+sc) && sc > 0 && sc < 1 ? +sc : 1;
  const want = Math.min(k, G * X * S);
  return +(want / (G * S)).toFixed(4);
}
// 이 결재가 완화로만 넘은 후보인가 (회의 줄 tdP · 대기 작전 w.td)
export function tdOf(res, w = null) {
  if (!res || res.decision !== 'BUY') return false;
  const b = res.board?.find?.(x => x?.market === res.market);
  if (b) return !!b.tdP;
  return !!(w && w.td && w.market === res.market);
}

// ── 엔진에 붙이기 (simpass installSp 자리) ─────
export function tdInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.tdInst) return;
  P.tdInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 1분 전체 시세 뒤: 판정 (새 요청 0)
  wrap('pollAll', async function (o, a) {
    const r = await o.apply(this, a);
    try { for (const t of tdEval(this, Date.now())) { try { this.ui?.say?.('VIBE', t); } catch { /* 말만 */ } } } catch { /* 예전 그대로 */ }
    return r;
  });
  // 작전: 완화로만 넘은 후보의 작전엔 w.td (사면 ×0.5 · 꼬리표)
  wrap('addWaits', function (o, a) {
    try { const L = LAST; if (L && Date.now() - L.at <= TD.meetMs) for (const w of Array.isArray(a[0]) ? a[0] : []) if (w?.market && L.ms.has(w.market)) w.td = 1; } catch { /* 꼬리표만 */ }
    return o.apply(this, a);
  });
  wrap('waitHit', async function (o, a) {
    const prev = this.tdW; this.tdW = a[0] || null;
    try { return await o.apply(this, a); } finally { this.tdW = prev ?? null; }
  });
  // 사기 전: 꼬리표 · 그 사이 꺼짐·쉼이면 안 삼 · 산 것 셈
  wrap('propose', async function (o, a) {
    const res = a[0];
    let td = false; try { td = tdOf(res, this.tdW); } catch { td = false; }
    if (td) {
      if (tdPhase(this.cfg) !== 'live') { try { this.ui?.say?.('GUARD', `🌊 ${res.name || res.market}: 상승장 완화로만 넘은 후보인데 완화가 ${tdMode(this.cfg) === 'off' ? '꺼져' : '3일 쉼이라'} 안 삽니다`); } catch { /* 말만 */ } return 'conf'; }
      res.ai = { ...(res.ai || {}), td: 1 };
    }
    const out = await o.apply(this, a);
    try { if (td && (out === 'buy' || out === 'probe')) { const st = tdState(), d = day(st, Date.now()); d.b = (+d.b || 0) + 1; stSave(); } } catch { /* 셈만 */ }
    return out;
  });
  // 크기 ×0.5 (다른 줄이기와 작은 쪽)
  wrap('s2SizeX', function (o, a) {
    const x = o.apply(this, a), res = a[0];
    if (!res?.ai?.td) return x;
    try {
      const cfg = this.cfg || {}, sb = res.board?.find?.(b => b?.market === res.market) || (fin(+res.meetTotal) ? { total: +res.meetTotal } : null), need = fin(+res.need) ? +res.need : null;
      const sc = isScalp(cfg) && cfg.scoreSize !== false && !res.probe && !res.sizeX && sb && fin(+sb.total) && need != null && +sb.total < need + 1.5 ? 0.5 : 1; // ⭐ 미만 ×0.5 가 뒤에서 걸릴 것 (그와 작은 쪽 하나)
      const m = tdMult(TD.k, { g: res.guard?.size_multiplier, xi: x?.m, sc });
      if (!(m > 0 && m < 1)) return x;
      return { m, why: [x?.m > 0 && x.m < 1 ? x.why : '', `🌊 상승장 완화로만 넘은 후보 ×${TD.k} (다른 줄이기와 작은 쪽)`].filter(Boolean).join(' · ') };
    } catch { return x; }
  });
  wrap('v175Tick', function (o, a) {
    const r = o.apply(this, a);
    try {
      const now = Date.now();
      if (now - (this.tdAt || 0) >= TD.tickMs) {
        this.tdAt = now;
        const st = tdState(), says = tdGuard(st, jTrades(), { now, mode: this.cfg?.mode || 'dry' });
        if (says.length) { stSave(); if (tdMode(this.cfg) !== 'off') for (const t of says) { try { this.ui?.say?.('VIBE', t); } catch { /* 말만 */ } } }
      }
    } catch { /* 기록만 */ }
    return r;
  });
}

// ── 요약 (서버 → 폰 · 숫자만 · 작게) · 카드 줄 ─────
const PH = { off: 0, rest: 1, live: 2 };
export function tdSum(cfg = {}, now = Date.now(), o = {}) {
  const st = o.st || tdState(), T = Array.isArray(o.trades) ? o.trades : jTrades(), mode = cfg?.mode || 'dry', d = obj0(st.d?.[kd(now)]);
  const L = tdTr(T, mode).filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-TD.n), s = L.reduce((a, t) => a + +t.pct, 0);
  const p = PH[tdPhase(cfg, now, st)], x = CUR.x;
  return { p, on: p === 2 && CUR.on && now - CUR.at <= TD.freshMs ? 1 : 0, ...(st.rest && now < +st.rest.until ? { u: +st.rest.until } : {}), m: +d.m || 0, c: +d.p || 0, b: +d.b || 0, n: L.length, s: L.length ? r2(s) : null, ...(x ? { x: [x.b15, x.br, x.med] } : {}) };
}
export function tdIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0)), nn = v => (v == null || !fin(+v) ? null : +v);
  const xs = Array.isArray(x.x) && x.x.length === 3 && x.x.every(v => fin(+v)) ? x.x.map(v => Math.max(-99, Math.min(999, +v))) : null;
  return { p: c(x.p) % 3, on: x.on ? 1 : 0, ...(c(x.u) > 0 ? { u: c(x.u) } : {}), m: c(x.m), c: c(x.c), b: c(x.b), n: c(x.n), s: nn(x.s), ...(xs ? { x: xs } : {}) };
}
// '🌊 상승장 완화: 지금 켜짐/꺼짐 · 오늘 n분 · 산 것 n · 최근 15건 합 x%'
export function tdLine(x, now = Date.now()) {
  if (!x) return '';
  if (x.p === 0) return '🌊 상승장 완화: ⚙ 끔 (예전 기준 그대로)';
  const head = x.p === 1 ? `3일 쉼${x.u > now ? ` ~${md(x.u)}` : ''}` : `지금 ${x.on ? '켜짐' : '꺼짐'}`;
  const mk = x.x ? ` (BTC ${sg1(x.x[0])}% · 오른 코인 ${x.x[1]}%)` : '';
  return `🌊 상승장 완화: ${head}${mk} · 오늘 ${x.m}분 · 산 것 ${x.b} · 최근 ${TD.n}건 합 ${x.n ? `${sg(x.s)}%` : '—'}${x.n ? ` (${x.n}건)` : ''}`;
}
export const tdCard = x => { const t = tdLine(x); return t ? `<p class="note td">${esc(t)}</p>` : ''; };
