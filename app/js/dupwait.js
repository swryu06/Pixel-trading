// ⏳⏳ v228.138 같은 코인 작전 겹치면 ×1.5 (대표님: "작전코인이 대기중 또 같은코인에 대기작전이 생기면 두배로 매수" → ×1.5 로 정함)
//  예전: 같은 코인에 새 ⏳ 대기 작전이 생기면 엔진 addWaits 가 예전 작전을 지우고(채점 'repl') 새 작전 하나만 남김 → 크기는 늘 ×1
//  지금 (⚙ dupWait 'live' 기본 · 'off' = 예전 그대로):
//   · 새 작전이 생길 때 그 코인에 아직 살아 있는(시간 안 · 닿음/반등 대기 중) 작전이 있고, 그 작전이 3분 넘게 먼저 다른 회의에서 세워졌고,
//     같은 거래 방식(가상·실전)이고 둘 다 그림자 작전이 아니면 → 새 작전에 '⏳⏳ 겹침' 꼬리표 (w.dwx = 1) · 작전은 예전처럼 새 것 하나만 남김
//   · 세 번째 작전이 와도 ×1.5 그대로 (×2.25 로 안 쌓음) · 꼬리표는 그 작전 객체에만 → 작전이 사거나 끝나면 같이 사라짐 (다음 작전에 안 붙음)
//   · 그 작전이 사면 (waitHit → propose → approveNow) 주문 직전 금액 ×1.5 · 한도: 한 코인 한도(코드 몫 포함 lotRoom) · 한 번 손실 한도(riskPerTradePct)
//     · 하루 손실 남은 돈 · 현금 ×0.995 · 다른 키우기(✖ 조합 · 🗳 다수결 · 태오 ×1.2)와 곱해 ×1.5 넘지 않음 · 줄이지는 않음
//     · 🧪 맛보기 · ➕ 가진 코인 더 사기 · 🐘 나눠 사기 · 직접 주문은 예전 그대로
//   · 꼬리표: pos.ai.dwx = 1 · dwk = 실제 배수 · dww = ×1.5 였다면 배수 → 일지 trade.ai 로 그대로 (몫마다 매도는 예전 그대로)
//   ↩ 자동 쉼: 이 꼬리표 거래 최근 10건(5건↑) 수익률 합 < 0 → 3일 쉼(×1 · 꼬리표·기록만) → 다시 실전 (그 뒤 거래만 셈)
//   👻 그림자 비교: 거래가 끝나면 ×1.5 vs ×1 손익 차이를 한 줄씩 남김 (dupWaitLog)
//  가벼운 모듈 (store 만) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈
import { load, save } from './store.js';

export const DWX = Object.freeze({ k: 1.5, gapMs: 3 * 60e3, n: 10, minN: 5, offDays: 3, st: 'dupWaitSt', log: 'dupWaitLog', keep: 200, seen: 400, tickMs: 5 * 60e3, minKRW: 5000 });
const DAY = 86400e3;
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const won = v => Math.round(+v || 0).toLocaleString();
const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`;
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
export const dwMode = cfg => (cfg?.dupWait === 'off' ? 'off' : 'live');

// ── 상태 { rest?: { until, at, n, s }, from, seen: [거래 id] } ─────
let ST = null;
export function dwState() {
  if (ST) return ST;
  try { const s = load(DWX.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.seen)) ST.seen = [];
  return ST;
}
const stSave = () => { try { if (ST) { ST.seen = ST.seen.slice(-DWX.seen); save(DWX.st, ST); } } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _dwReset = () => { ST = null; };
export const dwRest = (now = Date.now(), st = dwState()) => !!st.rest && fin(+st.rest.until) && now < +st.rest.until;
// 지금 실제로 키우나: 'live' · 'rest'(3일 쉼: ×1 · 꼬리표만) · 'off'
export const dwPhase = (cfg, now = Date.now()) => (dwMode(cfg) === 'off' ? 'off' : dwRest(now) ? 'rest' : 'live');

// ── 작전이 겹치나 (순수) ─────
// 살아 있는 작전: 시간 안이거나 닿은 뒤 반등을 보는 중 (엔진 checkWaits 가 끝난 작전은 목록에서 뺌)
const alive = (w, now) => !!w && (!(now > +w.expiresAt) || !!w.touch || !!w.hit);
// prev: 그 코인에 이미 있던 작전 · nw: 새 작전 → true 면 새 작전에 ⏳⏳ 꼬리표
export function dwPair(prev, nw, { now = Date.now(), mode = null } = {}) {
  if (!prev || !nw || prev === nw || prev.market !== nw.market) return false;
  if (prev.sh || nw.sh || !alive(prev, now)) return false; // 👻 그림자 작전은 안 삼
  const m0 = prev.md ?? mode, m1 = nw.md ?? mode;
  if (m0 !== m1) return false; // 같은 거래 방식만 (가상·실전)
  const a = +prev.setAt, b = +(nw.setAt ?? now);
  return fin(a) && fin(b) && b - a >= DWX.gapMs; // 다른 회의 · 3분 넘게 뒤
}
// 새 작전들에 꼬리표 (엔진 addWaits 앞) → 꼬리표 붙인 작전
// 🟢 v228.x 검토: ⚙ 눌림 대기 바로 실전(dipGo)으로만 실전이 된 눌림 작전은 예전 그림자처럼 겹침에 안 셈 (평소 크기 · 평소보다 안 키움)
const dgOnly = (w, cfg) => !!w && w.kind !== 'breakout' && !w.dw && cfg?.dipGo !== false && cfg?.dipWait !== true;
export function dwMark(waits, ws, { cfg = {}, now = Date.now() } = {}) {
  const out = [];
  for (const w of ws || []) {
    if (!w || typeof w !== 'object') continue;
    if (w.md == null && cfg?.mode) w.md = cfg.mode;
    delete w.dwx; delete w.dwp; // 다른 데서 따라온 꼬리표는 안 믿음 (새로 셈)
    if (dwMode(cfg) === 'off' || dgOnly(w, cfg)) continue;
    const prev = (waits || []).find(x => x?.market === w.market && !dgOnly(x, cfg) && dwPair(x, w, { now, mode: cfg?.mode }));
    if (prev) { w.dwx = 1; w.dwp = +prev.setAt; out.push(w); }
  }
  return out;
}

// ── 크기 (순수): 지금 금액 tot → 키운 금액 · 한도 이유 ─────
// o: { tot, k, u0, stopPct, rt, eq, riskPct, lossLeft, room, cash }
export function dwSize(o) {
  const tot = +o.tot || 0, kw = Math.max(1, Math.min(DWX.k, DWX.k / Math.max(1, +o.u0 || 1)));
  if (!(tot > 0) || kw <= 1 + 1e-9) return { krw: tot, k: 1, kw: r2(kw), why: kw <= 1 + 1e-9 ? '다른 키우기가 이미 ×1.5' : '' };
  const lim = [[tot * kw, '']];
  const sp = (+o.stopPct || 0) + (+o.rt || 0);
  const risk = Math.min((+o.eq || 0) * (+o.riskPct || 0) / 100, fin(+o.lossLeft) ? +o.lossLeft : Infinity);
  lim.push([sp > 0 ? risk / (sp / 100) : 0, '한 번 손실 한도']);
  lim.push([fin(+o.room) ? +o.room : 0, '한 코인 한도']);
  lim.push([fin(+o.cash) ? +o.cash * 0.995 : 0, '현금']);
  let [T, why] = lim[0]; for (const [v, w] of lim.slice(1)) if (v < T) { T = v; why = w; }
  T = Math.floor(T);
  if (!(T > tot)) return { krw: tot, k: 1, kw: r2(kw), why: why || '한도' };
  return { krw: T, k: r2(T / tot), kw: r2(kw), why };
}

// ── 결재 카드(pending)에 적용 (엔진 this) ─────
async function applyTo(eng, pd) {
  if (!pd || pd.dwDone) return null;
  pd.dwDone = 1;
  const cfg = eng.cfg || {}, ph = dwPhase(cfg);
  if (ph === 'off') return null;
  const tot0 = (+pd.krw || 0) + (+pd.split?.rest || 0);
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1);
  if (cfg.mode === 'hand') return null; // 직접 주문: 예전 그대로 (꼬리표도 안 붙임)
  const skip = ph === 'rest' ? '3일 쉼' : pd.probe ? '맛보기' : pd.topUp ? '가진 코인 더 사기' : pd.dca ? '나눠 사기' : pd.ai?.dw5 ? '📝 다인 약한 관망 ×0.5' : pd.ai?.dp ? '🏅 고득점 다인 통과 ×0.5' : pd.ai?.s4 ? '💪 압도적 합의 ×1' : ''; // 👔 v228.x 검토 2: ×0.5 매수는 안 키움 (설치 순서와 무관)
  let r = { krw: tot0, k: 1, kw: r2(Math.max(1, Math.min(DWX.k, DWX.k / Math.max(1, u0)))), why: skip };
  if (!skip) {
    try {
      const eq = Math.min(eng.equity(), (+cfg.capitalKRW || 0) * 2), base = eng.st?.day?.startEquity || eng.equity();
      const lossLeft = base * (+cfg.dailyLossPct || 0) / 100 + (+eng.st?.day?.realized || 0) + (+eng.dayUnreal?.() || 0);
      const lot = pd.lot ? (eng.st.positions || []).find(p => p.id === pd.lot) || eng.codeLotOf?.(pd.market) : eng.codeLotOf?.(pd.market) || null;
      const room = lot && typeof eng.lotRoom === 'function' ? eng.lotRoom(lot) : eq * (+cfg.maxPositionPct || 0) / 100;
      const cash = await eng.broker.cashKRW(eng.st);
      r = dwSize({ tot: tot0, u0, stopPct: +pd.stopPct, rt: ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2, eq, riskPct: +cfg.riskPerTradePct, lossLeft, room, cash });
    } catch { r = { krw: tot0, k: 1, kw: r.kw, why: '한도 확인 실패' }; }
  }
  if (r.k > 1) {
    const f = r.krw / tot0;
    if (pd.split?.rest > 0) { const first = Math.floor(pd.krw * f); pd.split.rest = Math.floor(r.krw - first); pd.krw = first; } else pd.krw = r.krw;
    const rt = ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2;
    pd.maxLossKRW = Math.round(r.krw * ((+pd.stopPct || 0) + rt) / 100);
  }
  pd.ai = { ...(pd.ai || {}), dwx: 1, dwk: r.k, dww: r.kw };
  try { const q = Array.isArray(pd.humanQA) ? pd.humanQA[0] : null; if (q && typeof q.q === 'string') q.q += r.k > 1 ? ` · ⏳⏳ 겹침 ×${r.k} (${won(r.krw)}원)` : ' · ⏳⏳ 겹침 (×1)'; } catch { /* 글만 */ }
  const nm = pd.name || pd.market;
  try {
    if (r.k > 1) eng.ui?.say?.('GUARD', `⏳⏳ ${nm}: 작전 두 번 겹침 → ×${r.k === DWX.k ? '1.5' : `${r.k} (${r.why || '다른 키우기와 합쳐'} 맞춤 · 약속 ×1.5)`} · ${won(tot0)}원 → ${won(r.krw)}원`);
    else eng.ui?.say?.('GUARD', `⏳⏳ ${nm}: 작전 두 번 겹침이지만 ${r.why || '한도'}라 ×1 (기록만)`);
  } catch { /* 말만 */ }
  try { eng.save?.(); } catch { /* 다음 저장 */ }
  return r;
}

// ── 자동 쉼 · 그림자 비교 (순수에 가깝게: trades 를 받음) ─────
const tagged = (trades, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.dwx && t.mode !== 'hand' && fin(+t.pct) && (!mode || (t.mode || 'dry') === mode));
const tAt = t => Date.parse(t.at || t.opened) || 0;
export function dwStep(cfg, trades = [], now = Date.now()) {
  if (dwMode(cfg) === 'off') return [];
  const st = dwState(), says = [];
  let ch = false;
  if (st.rest && !dwRest(now, st)) { st.from = +st.rest.until; delete st.rest; ch = true; says.push(`⏳⏳ 작전 겹침 ×1.5: ${DWX.offDays}일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)`); }
  const tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null;
  // 👻 그림자 비교: 새로 끝난 꼬리표 거래 → 한 줄 (×1 손익 = 손익 ÷ 실제 배수 · ×1.5 였다면 = ×1 손익 × 1.5 였을 배수)
  const seen = new Set(st.seen.map(String)), rows = [];
  const wm = +st.wm || 0; // 이미 본 시각 − 하루보다 옛 거래는 안 봄 (seen 을 잘라도 두 번 안 적음)
  for (const t of tagged(trades, null)) {
    const id = String(t.pid || t.id || `${t.market}|${t.at}`), at = tAt(t); if (seen.has(id) || (wm && at < wm - DAY)) continue;
    seen.add(id); st.seen.push(id); ch = true; if (at > (+st.wm || 0)) st.wm = at;
    const k = Math.max(1, +t.ai.dwk || 1), kw = Math.max(1, +t.ai.dww || DWX.k), pnl = +t.pnl || 0, p1 = pnl / k, pX = k > 1 ? pnl : p1 * kw;
    rows.push({ at: tAt(t) || now, m: String(t.market || ''), md: t.mode || 'dry', k: r2(k), kw: r2(kw), pct: r2(+t.pct), pnl: Math.round(pnl), p1: Math.round(p1), pX: Math.round(pX), d: Math.round(pX - p1) });
  }
  if (rows.length) { try { const L = dwLog(); save(DWX.log, [...L, ...rows].slice(-DWX.keep)); } catch { /* 기록만 */ } }
  if (!dwRest(now, st)) {
    const xs = tagged(trades, tm).filter(t => tAt(t) >= (+st.from || 0)).sort((a, b) => tAt(a) - tAt(b)).slice(-DWX.n), s = xs.reduce((a, t) => a + +t.pct, 0);
    if (xs.length >= DWX.minN && s < 0) { st.rest = { until: now + DWX.offDays * DAY, at: now, n: xs.length, s: r2(s) }; ch = true; says.push(`↩ ⏳⏳ 작전 겹침 ×1.5: 최근 ${xs.length}건 수익률 합 ${sg(s)}% → ${DWX.offDays}일 쉼 (×1 · 기록만)`); }
  }
  if (ch) stSave();
  return says;
}
export const dwLog = () => { try { const L = load(DWX.log, []); return Array.isArray(L) ? L : []; } catch { return []; } };
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
export function dwTick(eng, now = Date.now()) {
  const cfg = eng?.cfg || {};
  if (now - (eng.dwAt || 0) < DWX.tickMs && now >= (eng.dwAt || 0)) return [];
  eng.dwAt = now;
  let says = []; try { says = dwStep(cfg, jTrades(), now); } catch { says = []; }
  for (const t of says) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } }
  return says;
}

// 이 결재 카드가 지금 사는 겹침 작전 것인가: 같은 코인 · 작전 확인 전부터 있던 카드가 아님 (다른 회의 카드에 안 붙음) · 한 번만
export const dwFor = (cur, pd, pd0 = null) => !!cur?.dwx && !!pd && pd !== pd0 && pd.market === cur.market && !pd.dwDone && pd.status !== 'done';
// ── 엔진에 붙이기 (simpass installSp 자리) ─────
export function dwInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.dwInst) return;
  P.dwInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 작전을 세우기 전: 겹침 꼬리표 → 엔진이 예전처럼 새 작전 하나만 남김 · 그림자로 바뀐 작전은 꼬리표 뗌
  wrap('addWaits', function (o, a) {
    let marked = [];
    try { marked = dwMark(this.st?.waits || [], a[0], { cfg: this.cfg, now: Date.now() }); } catch { marked = []; }
    const out = o.apply(this, a);
    try {
      let ch = false;
      for (const w of this.st?.waits || []) if (w?.dwx && w.sh) { delete w.dwx; delete w.dwp; ch = true; }
      for (const w of marked) if (w.dwx && (this.st?.waits || []).includes(w)) this.log?.(`⏳⏳ ${w.name || w.market}: 먼저 세운 작전이 살아 있는데 다른 회의가 또 작전 → 겹침 (사면 ×1.5)`, 'GUARD');
      if (ch) this.save?.();
    } catch { /* 꼬리표만 */ }
    return out;
  });
  // 작전 가격에 와서 사는 동안: 이 작전이 겹침이면 결재 카드에 ×1.5 (바로 사면 approveNow 앞 · 결재·확인 대기면 지금)
  wrap('waitHit', async function (o, a) {
    const w = a[0], cur = w?.dwx ? w : null, pd0 = this.st?.pending || null;
    const prev = this.dwCur, prev0 = this.dwPd0; this.dwCur = cur; this.dwPd0 = pd0;
    try { return await o.apply(this, a); } finally {
      this.dwCur = prev ?? null; this.dwPd0 = prev0 ?? null;
      try { const pd = this.st?.pending; if (dwFor(cur, pd, pd0)) await applyTo(this, pd); } catch { /* 크기 그대로 */ }
    }
  });
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (dwFor(this.dwCur, pd, this.dwPd0)) await applyTo(this, pd); } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  });
  wrap('v175Tick', function (o, a) { const r = o.apply(this, a); try { dwTick(this, Date.now()); } catch { /* 기록만 */ } return r; });
}

// ── 요약 (서버 → 폰 · 숫자만) ─────
export function dwSum(cfg = {}, now = Date.now(), o = {}) {
  const st = dwState(), trades = Array.isArray(o.trades) ? o.trades : jTrades(), tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null;
  const xs = tagged(trades, tm).filter(t => tAt(t) >= (+st.from || 0)).sort((a, b) => tAt(a) - tAt(b)).slice(-DWX.n);
  const L = (Array.isArray(o.log) ? o.log : dwLog()).filter(r => !tm || r.md === tm);
  return { ph: dwPhase(cfg, now), n: xs.length, s: r2(xs.reduce((a, t) => a + +t.pct, 0)), ...(dwRest(now, st) ? { u: +st.rest.until } : {}), ln: L.length, d: Math.round(L.reduce((a, r) => a + (+r.d || 0), 0)) };
}
export function dwIn(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : 0);
  return { ph: ['live', 'rest', 'off'].includes(x.ph) ? x.ph : 'live', n: Math.max(0, Math.round(n(x.n))), s: n(x.s), ...(n(x.u) > 0 ? { u: n(x.u) } : {}), ln: Math.max(0, Math.round(n(x.ln))), d: Math.round(n(x.d)) };
}
export function dwLine(x) {
  if (!x) return '';
  if (x.ph === 'off') return '⏳⏳ 작전 겹침 ×1.5: ⚙ 끔 (예전 그대로 ×1)';
  return `⏳⏳ 작전 겹침 ×1.5: ${x.ph === 'rest' ? `쉼 (×1)${x.u ? ` ~${md(x.u)}` : ''}` : '실전'} · 최근 ${x.n}건 합 ${sg(x.s)}% · ×1.5−×1 차이 ${x.ln}건 ${x.d > 0 ? '+' : ''}${won(x.d)}원`;
}
// 대기 목록 줄 꼬리 (화면)
export const dwTag = (w, ph = 'live') => (!w?.dwx || ph === 'off' ? '' : ph === 'rest' ? ' ⏳⏳ 겹침 (쉼 ×1)' : ' ⏳⏳ 겹침 ×1.5');
