// 📈 v228.170 주식팀 모의 보호 (태민 · 아이)
//  📏 증명 기준 미리 고정 · 📊 기준선 비교 · 🧱 코인 사무실 보호(분리·오류 쉼·메모리) · 💰 아이 비용 따로 · 🎯 현실적 모의 체결 · ✂ 액면분할·배당
//  모의 단계: 네트워크 요청 없음 · 거래 없음 · AI 부름 없음 · 엔진·브로커와 안 이어짐 · 실전 주문은 stockcore 가 계속 막음
//  저장은 main.js 가 넘긴 load · save 로만 (stockProofSt · stockAiSt · 오류는 stockLog)
import { kstDate, etDate, netPnlPct, stockLogPush, LOG_KEY, LEV3 } from './stockcore.js';

const fin = x => typeof x === 'number' && Number.isFinite(x);
const r4 = x => Math.round(x * 1e4) / 1e4;
const r6 = x => Math.round(x * 1e6) / 1e6;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const pctS = x => (fin(x) ? `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}%` : '—');

// ── 저장 연결 (main.js 가 store.js load · save · 설정 읽기를 넘김 · 안 넘기면 저장 안 함)
let IO = null, CFG = () => ({});
export function stkGuardBind(io, cfg) {
  IO = io && typeof io.load === 'function' && typeof io.save === 'function' ? io : null;
  CFG = typeof cfg === 'function' ? cfg : () => ({});
}
const ld = (k, d) => { try { return IO ? IO.load(k, d) : d; } catch { return d; } };
const sv = (k, v) => { try { if (IO) IO.save(k, v); } catch { /* 저장 실패해도 부른 곳엔 안 던짐 */ } };
const cfgOf = () => { try { return CFG() || {}; } catch { return {}; } };

// ── 📏 증명 기준 (미리 고정 · 바꾸면 처음부터 다시)
export const STK_PROOF = Object.freeze({ minWeeks: 4, minTrades: 50, meanNetPct: 0, tMin: 1.5, mustBeatBaselines: true, oosLastPct: 30 });
export const PROOF_KEY = 'stockProofSt';
export const PROOF_LINE = '📏 증명 기준: 4주 · 50건 · 비용 뺀 평균 +, 기준선 이기기 (고정)';
// 순서 고정 글 → FNV-1a 32비트 (같은 기준이면 늘 같은 값)
export function stkProofHash(p = STK_PROOF) {
  const s = JSON.stringify(Object.keys(p).sort().map(k => [k, p[k]]));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const tradeT = x => (fin(+x?.exitT) ? +x.exitT : +x?.t);
const tStat = a => {
  if (a.length < 2) return 0;
  const m = mean(a), sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
  return sd > 0 ? m / (sd / Math.sqrt(a.length)) : (m > 0 ? Infinity : m < 0 ? -Infinity : 0);
};
// 순수 판정: st = 저장된 {hash, startAt} (없으면 지금 시작) → {state, reasons[], st(새로 저장할 값), changed}
export function stkProofJudge(trades, baselines, now = Date.now(), st = null, P = STK_PROOF) {
  const H = stkProofHash(P);
  if (!st || typeof st !== 'object' || !st.hash || !fin(+st.startAt)) {
    return { state: '모으는 중', reasons: ['📏 기준 고정 · 오늘부터 모음'], st: { v: 1, hash: H, startAt: now, resets: 0 }, changed: true };
  }
  if (st.hash !== H) {
    return { state: '모으는 중', reasons: ['기준 바뀜 — 처음부터 다시'], st: { v: 1, hash: H, startAt: now, resets: (+st.resets || 0) + 1, prevHash: st.hash }, changed: true };
  }
  const start = +st.startAt;
  const ts = (Array.isArray(trades) ? trades : []).filter(x => x && fin(+x.netPct) && tradeT(x) >= start && tradeT(x) <= now).sort((a, b) => tradeT(a) - tradeT(b));
  const weeks = (now - start) / (7 * 864e5), n = ts.length, reasons = [];
  if (weeks < P.minWeeks) reasons.push(`기간 ${Math.max(0, weeks).toFixed(1)}/${P.minWeeks}주`);
  if (n < P.minTrades) reasons.push(`거래 ${n}/${P.minTrades}건`);
  if (reasons.length) return { state: '모으는 중', reasons, st, changed: false };
  const net = ts.map(x => +x.netPct), m = mean(net), t = tStat(net);
  const oosN = Math.max(1, Math.ceil(n * P.oosLastPct / 100)), oos = mean(net.slice(n - oosN));
  const bad = [], good = [];
  (m > P.meanNetPct ? good : bad).push(`비용 뺀 평균 ${pctS(m)}`);
  (t >= P.tMin ? good : bad).push(`t ${fin(t) ? t.toFixed(2) : t > 0 ? '∞' : '−∞'} (기준 ${P.tMin})`);
  (oos > P.meanNetPct ? good : bad).push(`뒤 ${P.oosLastPct}% ${oosN}건 평균 ${pctS(oos)}`);
  if (P.mustBeatBaselines) {
    const q = baselines?.qqqMeanPct, r = baselines?.randMeanPct;
    if (!fin(q) || !fin(r) || baselines?.enough === false) return { state: '모으는 중', reasons: [`기준선 자료 부족${baselines?.enough === false ? ` (무작위 ${baselines?.randN ?? 0}/30)` : ''}`], st, changed: false }; // 무작위 표본 30개 안 되면 판정 안 함
    (m > q ? good : bad).push(`QQQ 보유 ${pctS(q)} ${m > q ? '이김' : '못 이김'}`);
    (m > r ? good : bad).push(`무작위 ${pctS(r)} ${m > r ? '이김' : '못 이김'}`);
  }
  return bad.length ? { state: '실패', reasons: bad, st, changed: false } : { state: '통과', reasons: good, st, changed: false };
}
// 저장 연결 판정 (처음 쓸 때 기준 지문 + 시작일 저장 · 기준이 달라지면 시작일 다시)
export function stkProofVerdict(trades, baselines, now = Date.now()) {
  try {
    const r = stkProofJudge(trades, baselines, now, ld(PROOF_KEY, null));
    if (r.changed) sv(PROOF_KEY, r.st);
    return { state: r.state, reasons: r.reasons };
  } catch (e) { return { state: '모으는 중', reasons: ['판정 오류: ' + String(e?.message || e).slice(0, 60)] }; }
}

// ── 📊 기준선 (같은 구간 QQQ 그냥 보유 · 아무 때나 사기)
// 결정적 난수 (같은 씨앗이면 같은 표본)
export function stkRng(seed = 228) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const firstAt = (bars, t) => { for (let i = 0; i < bars.length; i++) if (+bars[i].t >= t) return i; return -1; };
const lastAt = (bars, t) => { for (let i = bars.length - 1; i >= 0; i--) if (+bars[i].t <= t) return i; return -1; };
// trades: [{sym, entryT, exitT, netPct}] · priceSeries: {SYM: [{t,o,h,l,c,v}] (시간순), QQQ: [...]}
export function stkBaselines(trades, priceSeries, { seed = 228, minSamples = 30, bench = 'QQQ' } = {}) {
  const T = (Array.isArray(trades) ? trades : []).filter(x => x && fin(+x.entryT) && fin(+x.exitT) && x.exitT >= x.entryT);
  const ps = priceSeries && typeof priceSeries === 'object' ? priceSeries : {};
  const sessions = new Set(T.flatMap(x => [etDate(+x.entryT), etDate(+x.exitT)])); // 모의가 장에 있던 날 (들어간 날 + 나온 날)
  const per = Math.max(1, Math.ceil(minSamples / Math.max(1, T.length)));
  const rnd = stkRng(seed), q = ps[bench] || [], perTrade = [], randAll = [];
  T.forEach((x, i) => {
    const sym = String(x.sym || '').toUpperCase(), lev3x = LEV3.has(sym), bars = ps[x.sym] || ps[sym] || [];
    let qqqPct = null;
    const qa = firstAt(q, +x.entryT), qb = lastAt(q, +x.exitT);
    if (qa >= 0 && qb >= qa) qqqPct = netPnlPct({ entryUSD: +q[qa].o, exitUSD: +q[qb].c, sym: bench });
    const ea = firstAt(bars, +x.entryT), eb = lastAt(bars, +x.exitT), L = ea >= 0 && eb >= ea ? eb - ea : -1;
    const rs = [];
    if (L >= 0) {
      const cand = [];
      for (let j = 0; j + L < bars.length; j++) if (sessions.has(etDate(+bars[j].t)) && sessions.has(etDate(+bars[j + L].t))) cand.push(j); // 들어가고 나오는 봉 다 같은 장 날들 안
      for (let k = 0; k < per && cand.length; k++) {
        const j = cand[Math.floor(rnd() * cand.length)], v = netPnlPct({ entryUSD: +bars[j].o, exitUSD: +bars[j + L].c, sym, lev3x });
        if (fin(v)) rs.push(v);
      }
    }
    randAll.push(...rs);
    perTrade.push({ i, sym, mockPct: fin(+x.netPct) ? +x.netPct : null, qqqPct: fin(qqqPct) ? r4(qqqPct) : null, randPct: rs.length ? r4(mean(rs)) : null, randN: rs.length, holdBars: L });
  });
  const mk = perTrade.filter(p => fin(p.mockPct)).map(p => p.mockPct), qs = perTrade.filter(p => fin(p.qqqPct)).map(p => p.qqqPct);
  const summary = {
    n: T.length, mockMeanPct: mk.length ? r4(mean(mk)) : null, qqqMeanPct: qs.length ? r4(mean(qs)) : null,
    randMeanPct: randAll.length ? r4(mean(randAll)) : null, randN: randAll.length, enough: randAll.length >= minSamples,
  };
  summary.beatQqq = fin(summary.mockMeanPct) && fin(summary.qqqMeanPct) ? summary.mockMeanPct > summary.qqqMeanPct : null;
  summary.beatRand = fin(summary.mockMeanPct) && fin(summary.randMeanPct) ? summary.mockMeanPct > summary.randMeanPct : null;
  return { perTrade, summary };
}
export const stkBaseLine = s => `📊 모의 평균 ${pctS(s?.mockMeanPct)} vs QQQ 보유 ${pctS(s?.qqqMeanPct)} vs 무작위 ${pctS(s?.randMeanPct)}${s && !s.enough ? ` (무작위 ${s.randN ?? 0}/30)` : ''}`;

// ── 🧱 코인 사무실 보호 (주식팀 일은 모두 이 포장 안에서 · 오류는 부른 곳으로 안 던짐)
export const SANDBOX = Object.freeze({ ring: 50, errMax: 5, errWinMs: 10 * 60e3, pauseMs: 30 * 60e3, capMB: 150, rowBytes: 400, heapPct: 85, everyMs: 60e3 });
export const PAUSE_ERR = '📈 주식팀 쉼: 오류 많음', PAUSE_MEM = '📈 주식팀 쉼: 메모리 많음';
const G = { ring: [], errAt: [], pausedUntil: 0, why: '', pauses: 0, drops: 0, timer: null, caches: new Map() };
export const stkGuardState = () => ({ ring: G.ring.slice(), pausedUntil: G.pausedUntil, why: G.why, pauses: G.pauses, drops: G.drops, running: !!G.timer });
export function stkGuardReset() { stkGuardStop(); G.ring = []; G.errAt = []; G.pausedUntil = 0; G.why = ''; G.pauses = 0; G.drops = 0; G.caches.clear(); }
export const stkPaused = (now = Date.now()) => now < G.pausedUntil;
export function stkPause(why, now = Date.now(), ms = SANDBOX.pauseMs) {
  G.pausedUntil = Math.max(G.pausedUntil, now + ms); G.why = why; G.pauses++;
  logRow({ kind: 'error', msg: why }, now);
}
function logRow(row, now) {
  try { if (IO) IO.save(LOG_KEY, stockLogPush(IO.load(LOG_KEY, []), row, now)); } catch { /* 기록 실패도 안 던짐 */ }
}
export function stkErr(name, e, now = Date.now()) {
  try {
    const r = { t: now, name: String(name || '?').slice(0, 30), msg: String(e?.message || e).slice(0, 120) };
    G.ring.push(r); if (G.ring.length > SANDBOX.ring) G.ring.splice(0, G.ring.length - SANDBOX.ring);
    logRow({ kind: 'error', msg: `${r.name}: ${r.msg}` }, now);
    G.errAt = G.errAt.filter(t => now - t < SANDBOX.errWinMs); G.errAt.push(now);
    if (G.errAt.length >= SANDBOX.errMax && !stkPaused(now)) { stkPause(PAUSE_ERR, now); G.errAt = []; }
  } catch { /* 안 던짐 */ }
}
// fn 을 감쌈: 쉬는 중이면 안 부름 · 오류(약속 거절 포함)는 잡아 기록 · 늘 undefined 또는 값
export function stkSandbox(fn, { name = 'stock', now = () => Date.now() } = {}) {
  return (...args) => {
    let t; try { t = now(); } catch { t = Date.now(); }
    if (stkPaused(t)) return undefined;
    try {
      const v = fn(...args);
      if (v && typeof v.then === 'function') return v.then(x => x, e => { let t2; try { t2 = now(); } catch { t2 = Date.now(); } stkErr(name, e, t2); return undefined; });
      return v;
    } catch (e) { stkErr(name, e, t); return undefined; }
  };
}
// 주식 자료 캐시 등록: rows() 줄 수 · drop() 비우기 (메모리 넘으면 비움)
export function stkCacheRegister(name, { rows, drop } = {}) {
  if (typeof rows !== 'function' || typeof drop !== 'function') return false;
  G.caches.set(String(name), { rows, drop }); return true;
}
export function stkDropCaches() {
  for (const c of G.caches.values()) { try { c.drop(); } catch { /* 안 던짐 */ } }
  G.drops++;
}
const heapNow = () => {
  try {
    const pm = globalThis.performance?.memory;
    if (pm && fin(pm.usedJSHeapSize) && fin(pm.jsHeapSizeLimit) && pm.jsHeapSizeLimit > 0) return { used: pm.usedJSHeapSize, limit: pm.jsHeapSizeLimit };
    const mu = globalThis.process?.memoryUsage?.();
    if (mu && fin(mu.heapUsed)) return { used: mu.heapUsed, limit: null }; // node: 한도는 모름 → 비율 검사 안 함
  } catch { /* 없음 */ }
  return null;
};
// 메모리 검사: 주식 자료 (줄 수 × 줄 크기 어림) > capMB 이거나 전체 힙 > 85% 면 쉼 + 캐시 비움
export function stkMemCheck(now = Date.now(), { heap = heapNow(), capMB } = {}) {
  try {
    let rows = 0;
    for (const c of G.caches.values()) { try { const n = +c.rows(); if (fin(n) && n > 0) rows += n; } catch { /* 셈만 */ } }
    try { const a = IO ? IO.load(LOG_KEY, []) : []; if (Array.isArray(a)) rows += a.length; } catch { /* 셈만 */ }
    const cap = fin(+capMB) && +capMB > 0 ? +capMB : fin(+cfgOf().stockMemCapMB) && +cfgOf().stockMemCapMB > 0 ? +cfgOf().stockMemCapMB : SANDBOX.capMB;
    const estMB = rows * SANDBOX.rowBytes / 1048576;
    const pct = heap && fin(heap.used) && fin(heap.limit) && heap.limit > 0 ? heap.used / heap.limit * 100 : null;
    const over = estMB > cap || (fin(pct) && pct > SANDBOX.heapPct);
    if (over) { stkDropCaches(); if (!stkPaused(now)) stkPause(PAUSE_MEM, now); }
    return { rows, estMB: r4(estMB), capMB: cap, heapPct: fin(pct) ? r4(pct) : null, over };
  } catch { return { over: false }; }
}
// 하나뿐인 타이머 (두 번 켜도 하나 · stop() 으로 끔)
export function stkGuardStart({ everyMs = SANDBOX.everyMs } = {}) {
  if (!G.timer) { G.timer = setInterval(() => { try { stkMemCheck(Date.now()); } catch { /* 안 던짐 */ } }, everyMs); try { G.timer.unref?.(); } catch { /* node 만 */ } }
  return { stop: stkGuardStop };
}
export function stkGuardStop() { if (G.timer) { clearInterval(G.timer); G.timer = null; } }

// ── 💰 아이 비용 따로 (코인 AI 하루 예산·계량과 안 섞임 · KST 하루)
export const AI_KEY = 'stockAiSt', AI_BUDGET_DEF = 3000;
export const stkAiBudget = (cfg = cfgOf()) => { const v = Number(cfg?.stockAiBudgetKRW); return Number.isFinite(v) && v >= 0 ? v : AI_BUDGET_DEF; };
export function stkAiToday(st, now = Date.now()) {
  const day = kstDate(now);
  return st && typeof st === 'object' && st.day === day ? { day, spentKRW: +st.spentKRW || 0, calls: +st.calls || 0 } : { day, spentKRW: 0, calls: 0 };
}
// 순수: 이번 부름(어림 estKRW)을 해도 예산 안인지
//  예산 0 이거나 이미 다 쓴 날(spent ≥ budget)은 어림 0 이어도 안 됨 (stkAiMode '태민만 기록' 과 같은 판정)
export const stkAiOk = (st, estKRW, budget, now = Date.now()) => { const sp = stkAiToday(st, now).spentKRW; return budget > 0 && sp < budget && sp + Math.max(0, Number(estKRW) || 0) <= budget; };
export function aiAllowed(estKRW = 0, now = Date.now()) {
  try { return stkAiOk(ld(AI_KEY, null), estKRW, stkAiBudget(), now); } catch { return false; }
}
export function stkAiSpend(krw, now = Date.now()) {
  const s = stkAiToday(ld(AI_KEY, null), now), k = Math.max(0, Number(krw) || 0);
  const n = { day: s.day, spentKRW: r6(s.spentKRW + k), calls: s.calls + 1 };
  sv(AI_KEY, n); return n;
}
export const stkAiMode = (now = Date.now()) => (stkAiToday(ld(AI_KEY, null), now).spentKRW < stkAiBudget() ? '태민+아이' : '태민만 기록');

// ── 🎯 현실적 모의 체결
export const FILL = Object.freeze({ halfPct: 0.02, half3xPct: 0.04, edgeX: 3, openMin: 15, closeMin: 5, volPct: 1 });
const toTick = (px, tick, up) => { const n = px / tick; return r6((up ? Math.ceil(n - 1e-9) : Math.floor(n + 1e-9)) * tick); };
// → {filled, price, qty, partial, halfSpreadPct, why}
//  ℹ 이 체결가에는 반 스프레드·미끄러짐이 이미 들어 있음 → stockCost 엔 slipPct: 0 으로 넘김 (두 번 빼지 않게)
export function stkFill({ side, type = 'market', limitPx, bar, tick = 0.01, isLev3x = false, minsFromOpen = 60, minsToClose = 60, spreadPct, slipPct = 0, qty = 1 } = {}) {
  const b = bar || {}, o = +b.o, h = +b.h, l = +b.l, v = +b.v, tk = +tick > 0 ? +tick : 0.01;
  const no = why => ({ filled: false, price: null, qty: 0, partial: false, halfSpreadPct: null, why });
  if (side !== 'buy' && side !== 'sell') return no('방향 모름');
  if (![o, h, l].every(x => fin(x) && x > 0)) return no('봉 없음');
  const edge = (fin(+minsFromOpen) && minsFromOpen < FILL.openMin) || (fin(+minsToClose) && minsToClose < FILL.closeMin);
  const half = (fin(+spreadPct) && +spreadPct >= 0 ? +spreadPct / 2 : isLev3x ? FILL.half3xPct : FILL.halfPct) * (edge ? FILL.edgeX : 1);
  let price;
  if (type === 'limit') {
    const lp = +limitPx; if (!(lp > 0)) return no('지정가 없음');
    if (side === 'buy') { if (!(l <= lp - tk + 1e-9)) return no('지정가 안 뚫림'); price = Math.min(lp, o); }
    else { if (!(h >= lp + tk - 1e-9)) return no('지정가 안 뚫림'); price = Math.max(lp, o); }
    price = r6(price);
  } else if (type === 'market') {
    const k = (half + (fin(+slipPct) ? +slipPct : 0)) / 100;
    price = side === 'buy' ? toTick(o * (1 + k), tk, true) : toTick(o * (1 - k), tk, false);
  } else return no('주문 종류 모름');
  const want = Math.max(0, +qty || 0), cap = fin(v) && v > 0 ? Math.floor(v * FILL.volPct / 100) : 0;
  if (cap <= 0) return no('거래량 부족');
  const q = Math.min(want, cap);
  return { filled: q > 0, price, qty: q, partial: q < want, halfSpreadPct: r6(half), why: q < want ? `거래량 1% 한도 ${cap}주` : '' };
}

// ── ✂ 액면분할 · 배당
export const SPLIT_R = Object.freeze([2, 3, 4, 5, 10, 20, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 10, 1 / 20]);
export const SPLIT_TOL = 0.03;
// 비율 보이기: 4 → '4:1' · 0.1 → '1:10'
export const splitLabel = r => (r >= 1 ? `${Math.round(r)}:1` : `1:${Math.round(1 / r)}`);
// 전날 종가 → 오늘 시가가 분할 비율과 ±3% 안이면 그 비율 (아니면 null)
export function stkSplitGuess(prevClose, open) {
  const p = +prevClose, o = +open; if (!(p > 0 && o > 0)) return null;
  const r = p / o;
  for (const R of SPLIT_R) if (Math.abs(r / R - 1) <= SPLIT_TOL) return R;
  return null;
}
// 분할 적용: 수량 ×ratio · 평단·손절·목표 ÷ratio
export function stkSplitPos(pos, ratio) {
  if (!pos || !(ratio > 0)) return pos;
  const o = { ...pos, qty: r6((+pos.qty || 0) * ratio) };
  for (const k of ['avg', 'avgPx', 'entry', 'stop', 'target']) if (fin(+pos[k])) o[k] = r6(+pos[k] / ratio);
  return o;
}
// 과거 값 되돌려 맞춤 (분할 날 전 봉: 값 ÷ratio · 거래량 ×ratio)
//  atT: 숫자면 그 시각 전 봉 · 'YYYY-MM-DD' 면 뉴욕 날짜로 그날 전 봉 (분할 날 뒤 봉을 두 번 나누지 않게)
export function stkBackAdjust(bars, ratio, atT) {
  if (!Array.isArray(bars) || !(ratio > 0)) return bars;
  const before = typeof atT === 'string' && atT ? b => etDate(+b.t) < atT : b => +b.t < atT;
  return bars.map(b => (before(b) ? { ...b, o: r6(b.o / ratio), h: r6(b.h / ratio), l: r6(b.l / ratio), c: r6(b.c / ratio), ...(fin(+b.v) ? { v: r6(b.v * ratio) } : {}) } : b));
}
const actOn = (acts, date) => (Array.isArray(acts) ? acts : acts ? [acts] : []).filter(a => a && (!date || !a.date || a.date === date));
// prevClose · open → 판정 (순수)
//  known 없음: 분할 비율 닮은 틈 → '분할 의심' · 손절 막음 · '확인 필요' (폭락으로 안 봄)
//  known split: 포지션 수량·평단 맞춤 · 과거 봉 되돌림 · known dividend: 배당락 하락분은 손실 아님 (현금 넣음)
export function stkCorpAdjust(prevClose, open, knownActions = null, { pos = null, bars = null, date = '', atT } = {}) {
  const acts = actOn(knownActions, date);
  const sp = acts.find(a => a.type === 'split' && +a.ratio > 0);
  if (sp) {
    const ratio = +sp.ratio, t0 = fin(+atT) ? +atT : fin(+sp.t) ? +sp.t : (sp.date || date || Infinity); // 시각 없으면 분할 날짜 기준 (그날 봉은 그대로)
    return { kind: 'split', ratio, label: splitLabel(ratio), blockStop: false, flag: '', pos: stkSplitPos(pos, ratio), bars: bars ? stkBackAdjust(bars, ratio, t0) : null, prevCloseAdj: r6(+prevClose / ratio), creditUSD: 0 };
  }
  const dv = acts.find(a => a.type === 'dividend' && +a.amount > 0);
  if (dv) {
    const amt = +dv.amount, q = +pos?.qty || 0;
    return { kind: 'dividend', ratio: 1, blockStop: false, flag: '', pos, bars, prevCloseAdj: r6(+prevClose - amt), creditUSD: r6(amt * q), note: '배당락: 그만큼 내린 건 손실 아님 (현금 넣음)' };
  }
  const g = stkSplitGuess(prevClose, open);
  if (g) return { kind: 'suspect', ratio: g, label: splitLabel(g), blockStop: true, flag: '분할 의심', check: '확인 필요', pos, bars, prevCloseAdj: +prevClose, creditUSD: 0 };
  return { kind: 'none', ratio: 1, blockStop: false, flag: '', pos, bars, prevCloseAdj: +prevClose, creditUSD: 0 };
}
// 모의 손익: 배당 현금을 넣은 비용 뺀 % (진입·청산 값 + 받은 배당 USD)
export function stkPnlWithDiv({ entryUSD, exitUSD, qty = 1, divUSD = 0, ...o } = {}) {
  const base = netPnlPct({ entryUSD, exitUSD, qty, ...o });
  if (!fin(base)) return null;
  return r6(base + (Math.max(0, +divUSD || 0) / (+entryUSD * +qty)) * 100);
}

// ── 카드 줄 (짧은 한국말)
export function stkGuardLines(now = Date.now()) {
  const b = stkAiBudget(), s = stkAiToday(ld(AI_KEY, null), now), won = x => Math.round(x).toLocaleString('ko-KR');
  const p = stkPaused(now) ? ` · 지금 쉼 ${Math.ceil((G.pausedUntil - now) / 60e3)}분` : '';
  return [PROOF_LINE, `💰 아이 예산 오늘 ${won(s.spentKRW)}/${won(b)}원${s.spentKRW < b ? '' : ' · 태민만 기록'}`, `🧱 코인과 분리 · 오류 쉼 ${G.pauses}${p}`];
}
