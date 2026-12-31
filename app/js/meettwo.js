// 👯 v228.x 한 회의에서 2개 사기 (대표님 결정 '26 ㄱ' · ⚙ meetTwo 'live' 기본 · 'off' 예전 그대로 = 회의당 1개)
//  왜: 회의 심사는 1번째 매수가 나오면 바로 멈춤 → 같은 회의에서 승우가 통과시킨 다른 좋은 코인을 버림
//  규칙 (agents.js runMeeting · ⭐ 추가 심사 뒤 · ➕ 2등 앞): 1번째 매수(win)가 나온 뒤 · ⭐·🧾 추가가 없을 때만 (회의당 최대 2개)
//   ① 이미 심사해서 승우가 통과시킨 다른 코인이 있으면 그것 (passes · 🔍 다인 거름·🪝 대기 아님)
//   ② 없으면 다음 순위 후보 하나만 같은 심사(리스크 팀·서진·다인·승우 · 모든 관문) · AI 하루 예산이 30% 넘게 남았을 때만
//      (⭐·🧾 가 이미 더 심사했으면 새로 안 봄 · 🚦 못 사는·🚧 흔들림·🤖 코드 점수 낮은 후보는 예전처럼 AI 안 부름)
//   · 다른 코인 · 같은 테마 아님 (🧩 테마 동반 목록 themeMap: 둘 다 테마를 알면 겹치는 테마가 없어야 함)
//     테마를 모르면 최근 30분 1분 시세(엔진 this.polls · 요청 0) 수익률 상관 < 0.7 (자료가 모자라면 안 삼)
//   · 크기: 그 후보 평소 크기 × 0.5 (엔진 sizeX · ⭐ 점수 ×0.5·✖ 조합·🗳 키우기와 안 겹침 → 평소 × 0.5 위로 안 감) · 꼬리표 ai.two = 1
//   · 사는 건 엔진 proposeExtra → propose 그대로 (보유 수·현금·한 코인 한도·하루 손실·브레이커·보호·호가 차이·공지·BTC 급락·흔들림·장면 막기 …)
//   · 1번째가 코드 점검에 걸려 대신 사는 자리로 올라오면 안 삼 (2번째는 1번째를 산 뒤에만)
//   · 하루 12번 (산 것만 셈) · ↩ 최근 15건(8건↑) 비용 뺀 합 < −1.5% → 3일 쉼 (말 한 줄) → 다시 실전 (그 뒤 거래만 셈)
//  가벼운 모듈 (store 만) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 서버 → 폰 숫자 4개
import { load, save } from './store.js';

export const MT = Object.freeze({ st: 'meetTwoSt', k: 0.5, dayCap: 12, n: 15, minN: 8, cut: -1.5, offMs: 3 * 86400e3, days: 8, corrMax: 0.7, corrMin: 30, corrN: 10, left: 0.3, tickMs: 10 * 60e3 });
const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');

// ── ⚙ 모드 · 상태 { d: { [KST 날짜]: n }, rest: { until, at, n, s }, from } ─────
export const mtMode = cfg => (cfg?.meetTwo === 'off' ? 'off' : 'live');
export const mtState = () => { try { return obj0(load(MT.st, null)); } catch { return {}; } };
const put = s => { try { save(MT.st, s); } catch { /* 기록만 */ } return s; };
const resting = (st, now) => !!st?.rest && now < +st.rest.until;
export const mtPhase = (cfg, now = Date.now(), st = mtState()) => (mtMode(cfg) === 'off' ? 'off' : resting(st, now) ? 'rest' : 'live');
export const mtToday = (now = Date.now(), st = mtState()) => +obj0(st.d)[kd(now)] || 0;
// 지금 2번째를 살 수 있나 → '' 이면 됨
export function mtWhy(cfg, now = Date.now(), st = mtState()) {
  const ph = mtPhase(cfg, now, st);
  if (ph === 'off') return '⚙ 끔';
  if (ph === 'rest') return `3일 쉼 (${md(+st.rest.until)}까지)`;
  if (cfg?.mode === 'hand') return '직접 주문';
  if (mtToday(now, st) >= MT.dayCap) return `오늘 ${MT.dayCap}번 다 씀`;
  return '';
}
export function mtTake(m, now = Date.now()) {
  const st = mtState(), D = st.d = obj0(st.d), d = kd(now);
  D[d] = (+D[d] || 0) + 1;
  st.d = Object.fromEntries(Object.keys(D).sort().slice(-MT.days).map(k => [k, D[k]]));
  put(st); return D[d];
}
// AI 하루 예산이 30% 넘게 남았나 (예산 0 = 한도 없음 → 됨 · reviewStop 3순위 규칙과 같은 셈)
export function mtBudgetOk(cfg, day) {
  const b = +cfg?.aiDailyBudgetKRW || 0, u = +day?.aiKRW || 0;
  return !(b > 0) || u <= b * (1 - MT.left);
}

// ── 다른 테마 (순수) ─────────────────────────────────────────────────
// 🧩 테마 동반 목록 (themelane.js 'themeMap' { t: { id: { s: [기호] } } }) → 그 코인의 테마 id 들
const symOf = m => String(m || '').replace(/^KRW-/, '').toUpperCase();
export function mtThemes(m, map) {
  const s = symOf(m), T = obj0(obj0(map).t), out = [];
  for (const [id, x] of Object.entries(T)) if (Array.isArray(x?.s) && x.s.includes(s)) out.push(id);
  return out;
}
// 최근 30분 1분 시세(polls [{ at, px: { 코인: 값 } }]) 수익률 상관 → { r, n } (자료 모자라거나 한쪽이 안 움직이면 null)
export function mtCorr(a, b, polls, now = Date.now(), P = MT) {
  const ps = (Array.isArray(polls) ? polls : []).filter(p => p && fin(+p.at) && now - p.at <= (P.corrMin + 1) * 60e3 && p.at <= now + 60e3 && +p.px?.[a] > 0 && +p.px?.[b] > 0).sort((x, y) => x.at - y.at);
  const xs = [], ys = [];
  for (let i = 1; i < ps.length; i++) { xs.push(ps[i].px[a] / ps[i - 1].px[a] - 1); ys.push(ps[i].px[b] / ps[i - 1].px[b] - 1); }
  if (xs.length < P.corrN) return null;
  const n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  if (!(sxx > 0) || !(syy > 0)) return null;
  return { r: Math.round(sxy / Math.sqrt(sxx * syy) * 1000) / 1000, n };
}
// 1번째(a)와 다른 테마인가 → { ok, how: 'theme'|'corr', why }
export function mtDiff(a, b, o = {}) {
  if (!a || !b || a === b) return { ok: false, why: '같은 코인' };
  let map = o.map; if (map === undefined) { try { map = load('themeMap', null); } catch { map = null; } }
  const ta = mtThemes(a, map), tb = mtThemes(b, map);
  if (ta.length && tb.length) {
    const same = ta.filter(x => tb.includes(x));
    return same.length ? { ok: false, how: 'theme', why: `같은 테마 (${same.slice(0, 2).join('·')})` } : { ok: true, how: 'theme', why: '다른 테마' };
  }
  const c = mtCorr(a, b, o.polls ?? mtPolls(), o.now ?? Date.now());
  if (!c) return { ok: false, how: 'corr', why: '테마 모름 · 30분 상관 자료 모자람' };
  return c.r < MT.corrMax ? { ok: true, how: 'corr', r: c.r, why: `테마 모름 · 30분 상관 ${c.r} < ${MT.corrMax}` } : { ok: false, how: 'corr', r: c.r, why: `테마 모름 · 30분 상관 ${c.r} ≥ ${MT.corrMax}` };
}
// 회의 결과 → 엔진 추가 매수 줄 (×0.5 · 꼬리표)
export const mtRow = (r, w = null) => ({ ...r, extra: true, sizeX: MT.k, two: 1, ...(w?.market ? { w1: w.market } : {}), wait: null, ai: { ...(r.ai || {}), two: 1 } }); // w1: 1번째 코인 (🚩 선발대가 다른 코인을 샀으면 3번째가 되니 안 삼)
export const mtSay = (r, w) => `👯 같은 회의 2번째 매수 ${r.name} ×${MT.k} (1번째 ${w.name} · 다른 테마)`;

// ── 회의 (agents.js 한 자리) ──────────────────────────────────────────
// o: { cfg, day, win, results, ok(r) 승우 통과?, pool 다음 순위 후보들(순서대로), done(c) 이미 본·거른 후보?, fresh 새 심사 해도 되나,
//      why(c) 심사 전 막을 이유('' 이면 됨), review(c) → 결과(심사 + results·notes 기록), note(m, t), say(t), no: Set(같은 테마·상관 높음이 확실해 안 산 코인 → ➕ 2등도 안 삼 · 자료 모자람은 안 넣음), now, polls, map }
export async function mtRun(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), win = o.win, no = o.no || new Set();
  if (!win?.market || mtWhy(cfg, now)) return null;
  const dOf = m => mtDiff(win.market, m, { now, ...(o.polls ? { polls: o.polls } : {}), ...(o.map !== undefined ? { map: o.map } : {}) });
  const note = (m, t) => { try { o.note?.(m, t); } catch { /* 표시만 */ } };
  const say = t => { try { o.say?.(t); } catch { /* 말만 */ } };
  const okR = r => r && r !== win && r.market && r.market !== win.market && !r.amW && r.reason !== 'insp' && o.ok?.(r);
  // ① 이미 심사해서 통과한 후보
  for (const r of o.results || []) {
    if (!okR(r)) continue;
    const d = dOf(r.market);
    if (d.ok) { say(mtSay(r, win)); return mtRow(r, win); }
    if (d.how === 'theme' || d.r != null) { no.add(r.market); note(r.market, `👯 2번째 매수 안 함: ${d.why}`); }
  }
  // ② 다음 순위 하나만 새로 심사
  if (!o.fresh || typeof o.review !== 'function') return null;
  if (!mtBudgetOk(cfg, o.day)) return null;
  for (const c of o.pool || []) {
    if (!c?.market || c.market === win.market || no.has(c.market) || o.done?.(c)) continue;
    const d = dOf(c.market);
    if (!d.ok) { if (d.how === 'theme' || d.r != null) { no.add(c.market); note(c.market, `심사 안 함: 👯 2번째 후보지만 ${d.why}`); } continue; } // 자료 모자람은 표시도 안 바꿈 (확실할 때만)
    const why = o.why?.(c) || '';
    if (why) { note(c.market, `심사 안 함: 👯 2번째 후보지만 ${why}`); return null; }
    say(`👯 ${win.name}은(는) 통과했습니다. 다음 순위 ${c.name}(점수 ${c.total})도 같은 심사를 해요 (${d.why} · 통과하면 ×${MT.k}).`);
    const r = await o.review(c);
    if (okR(r)) { say(mtSay(r, win)); return mtRow(r, win); }
    return null;
  }
  return null;
}

// ── ↩ 자동 쉼 (10분마다 · 닫힌 거래 trade.ai.two) ─────────────────────
const tagged = (trades, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.two && (!mode || (t.mode || 'dry') === mode) && fin(+t.pct));
export function mtLast(st, trades, mode) {
  const xs = tagged(trades, mode).filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-MT.n).map(t => +t.pct);
  return { n: xs.length, s: xs.length ? r2(xs.reduce((a, b) => a + b, 0)) : null };
}
export function mtStep(cfg, { now = Date.now(), trades = jTrades() } = {}) {
  if (mtMode(cfg) === 'off') return [];
  const st = mtState(), says = [], mode = cfg?.mode || 'dry';
  if (st.rest && !(now < +st.rest.until)) { st.from = +st.rest.until; delete st.rest; says.push('👯 한 회의에서 2개 사기: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'); }
  if (!st.rest) {
    const L = mtLast(st, trades, mode);
    if (L.n >= MT.minN && L.s < MT.cut) { st.rest = { until: now + MT.offMs, at: now, n: L.n, s: L.s }; says.push(`↩ 👯 한 회의에서 2개 사기: 최근 ${L.n}건 합 ${sg(L.s)}% < ${MT.cut}% → 3일 쉼 (회의당 1개 · ${md(now + MT.offMs)} 뒤 다시)`); }
  }
  if (says.length) put(st);
  return says;
}

// ── 엔진에 붙이기 (simpass installSp 자리) ──────────────────────────────
let ENG = null; // 1분 시세(this.polls)를 읽을 엔진 (하나뿐 · 새 요청·새 기록 없음)
export const mtPolls = () => { try { return ENG?.polls || []; } catch { return []; } };
export const _mtEng = e => { ENG = e; };
export function mtInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.mtInst) return;
  P.mtInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  wrap('propose', async function (o, a) {
    ENG = this;
    const res = a[0];
    if (res?.two) {
      // 🚩 선발대가 1번째 아닌 다른 코인을 이미 샀으면 (그 코인 회의는 관망) 2번째가 사실상 3번째 → 안 삼
      let sc = ''; try { sc = (this.st?.positions || []).some(p => p?.scout && p.market !== res.w1 && p.market !== res.market) ? '🚩 선발대가 이미 다른 코인을 사서 (회의당 최대 2개)' : ''; } catch { sc = ''; }
      const why = !res.extra ? '1번째가 안 사져서 (2번째는 1번째를 산 뒤에만)' : sc || mtWhy(this.cfg);
      if (why) { try { this.ui?.say?.('GUARD', `👯 ${res.name || res.market}: 2번째 매수는 ${why} 안 삽니다`); } catch { /* 말만 */ } return 'conf'; }
    }
    const out = await o.apply(this, a);
    // 🔍 구조 매수 (회의 바로 뒤 · 같은 바퀴 · 이번 회의 줄 rsNow 를 씀): 이 회의가 이미 2개 샀으면 3번째로 안 삼 → 그 줄을 비움 (rescueStep 은 안 감쌈)
    try { if (res?.two && (out === 'buy' || out === 'probe')) { mtTake(res.market); if (this.rsNow?.rows?.length) { this.rsNow = null; this.log?.('🔍 구조 매수 안 함 (👯 이 회의가 이미 2개 삼)'); } } } catch { /* 셈만 */ }
    return out;
  });
  // 회의 중 올라 ⏱ 대기 작전으로 바뀌면 ×0.5·꼬리표·하루 한도가 안 따라감 → 대기로 안 바꿈 (👔 am · 🗣 dv 와 같은 방식)
  wrap('lateCheck', function (o, a) {
    const res = a[0];
    if (res?.two) { const a2 = [...a]; a2[1] = a2[1] ?? Date.now(); a2[2] = { ...(a2[2] || {}), noWait: true }; return o.apply(this, a2); }
    return o.apply(this, a);
  });
  wrap('v175Tick', function (o, a) {
    ENG = this;
    const r = o.apply(this, a);
    try { const now = Date.now(); if (now - (this.mtAt || 0) >= MT.tickMs) { this.mtAt = now; for (const t of mtStep(this.cfg || {}, { now })) { try { this.ui?.say?.('ZEN', t); } catch { /* 말만 */ } } } } catch { /* 기록만 */ }
    return r;
  });
}

// ── 요약 (서버 → 폰 · 숫자 4개) · 🔎 관문 현황 카드 줄 ────────────────────
const PH = { off: 0, rest: 1, live: 2 };
export function mtSum(cfg = {}, now = Date.now(), o = {}) {
  const st = o.st || mtState(), T = Array.isArray(o.trades) ? o.trades : jTrades(), L = mtLast(st, T, cfg.mode || 'dry');
  return { p: PH[mtPhase(cfg, now, st)], n: mtToday(now, st), c: L.n, s: L.s };
}
export function mtIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0));
  return { p: c(x.p) % 3, n: c(x.n), c: Math.min(MT.n, c(x.c)), s: x.s == null || !fin(+x.s) ? null : +x.s };
}
const PH_KO = ['⚙ 끔', '3일 쉼', '실전'];
export function mtLine(x) {
  if (!x) return '';
  return `👯 2개 사기: 오늘 ${x.n}${x.p !== 2 ? ` (${PH_KO[x.p]})` : ''} · 최근 ${MT.n}건 합 ${x.c ? `${sg(x.s)}%` : '—'}${x.c && x.c < MT.n ? ` (${x.c}건)` : ''}`;
}
export const MT_RULE = `👯 1번째 매수 뒤 같은 회의에서 승우가 통과시킨 다른 코인(같은 테마 아님 · 테마 모르면 30분 상관 < ${MT.corrMax})을 평소 × ${MT.k} 로 하나 더 · 새 심사는 다음 순위 하나 · AI 예산 30% 넘게 남을 때만 · 하루 ${MT.dayCap}번 · 최근 ${MT.n}건(${MT.minN}건↑) 합 < ${MT.cut}% 면 3일 쉼`;
export function mtCard(x) {
  if (!x) return '';
  return `<p class="note">${esc(mtLine(x))}</p><p class="note muted">${esc(MT_RULE)}</p>`;
}
