// ⏳🎲 v228.45 타임머신 관문 · 무작위 비교 (코드 · AI 0원) — 엔진에 고리만 닮 (engine.js · broker.js 는 그대로)
//  · 모든 새 매수 길(회의 · 유진 데스크 · 코드 길 · 빠른 돌파 …)은 broker.buy 를 지남 → 그 앞에 한 겹 씌움
//    (엔진이 reload 로 broker 를 새로 만들면 다시 씌움 · 이미 가진 코인 더 사기는 안 봄)
//  · ⚙ tmMode: 'shadow'(기본) 기록만 → 증명되면 저절로 실전 · 'act' 늘 실전 · 'off' 끔
//    실전: 기대 < −0.15% → 안 삼 (막힌 후보는 뒤에서 실제 결과를 채점) · −0.15~0 → ×0.5 · 직접 주문 모드는 기록만
//  · 증명 (지금 모드 실제 거래 40개↑ · 타임머신 기록 있음): 기대 < 0 거래 합계 < 0 · t < −1 · 기대 ≥ 0 거래 평균이 더 높음 → 실전
//    되돌림: 실전 동안 안 산 후보 20개↑ 실제 결과 평균이 산 거래 평균보다 높으면 → 그림자 (다시 40개 새로 셈)
//  · 🎲 무작위 비교: 짝 30개↑ t < −1.5 인 길은 새 매수 ×0.5 (randbase.js · 풀리면 예전 크기)
//  · 저장: pt.tmLog (매수·막힌 후보 줄) · pt.tmSt (증명 상태) · 💾 백업 LEVER_KEYS
import { load, save } from './store.js';
import * as J from './journal.js';
import { noFill } from './broker.js';
import { TM, tmBuild, tmRun, seedOf, pickSeries, tmLine } from './timemachine.js';
import { rbSizeK, rbTick, rbHtml, laneOf, statOf } from './randbase.js';
import { colsOf } from './setups.js';
import { normCandles } from './ta.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const TMG = Object.freeze({ key: 'tmLog', stKey: 'tmSt', keep: 400, minN: 40, tNeg: -1, skipEv: -0.15, halfK: 0.5, revN: 20, joinMs: 15 * 60e3, cacheMs: 10 * 60e3, warmMs: 30 * 60e3, warmPerMin: 6, trackPerMin: 2, idbMs: 80, proofMs: 10 * 60e3, minKrw: 5000, popMs: 5 * 60e3 });
export const TM_MODES = ['shadow', 'act', 'off'];
export const tmModeOf = cfg => (TM_MODES.includes(cfg?.tmMode) ? cfg.tmMode : 'shadow');
const mdOf = m => (m === 'live' ? 'live' : 'dry');
// 증명 상태는 모드마다 따로 { dry:{…}, live:{…} } (모의 증명이 실전을 켜지 않게 · 예전 한 덩어리 저장은 버리고 다시 셈)
const slotOk = x => x && typeof x === 'object' && !Array.isArray(x);
export const tmSt = () => { try { const s = load(TMG.stKey, null); return slotOk(s) ? { dry: slotOk(s.dry) ? s.dry : {}, live: slotOk(s.live) ? s.live : {} } : { dry: {}, live: {} }; } catch { return { dry: {}, live: {} }; } };
export const tmSlot = (cfg, st = tmSt()) => (slotOk(st?.[mdOf(cfg?.mode)]) ? st[mdOf(cfg?.mode)] : {});
export const tmRows = () => { try { const l = load(TMG.key, []); return Array.isArray(l) ? l : []; } catch { return []; } };
// 실전으로 거르나: ⚙ act 이거나 · ⚙ shadow 인데 지금 모드에서 증명됨
export const tmActOn = (cfg, st = tmSt()) => { const m = tmModeOf(cfg); return m === 'act' || (m === 'shadow' && tmSlot(cfg, st).on === true); };
// 기대 → 'take' | 'half' | 'skip'
export const tmDecide = (ev, act) => (!act || !fin(ev) ? 'take' : ev < TMG.skipEv ? 'skip' : ev < 0 ? 'half' : 'take');
export function tmAddRow(row) { try { const l = tmRows(); l.push(row); if (l.length > TMG.keep) l.splice(0, l.length - TMG.keep); save(TMG.key, l); } catch { /* 기록만 */ } }
function tmPatch(id, f) { try { const l = tmRows(), r = l.findLast(x => x.id === id); /* 같은 id 면 가장 최근 줄 */ if (r) { f(r); save(TMG.key, l); } } catch { /* 기록만 */ } }

// 매수 줄 ↔ 일지 거래 짝 (같은 코인 · 같은 모드 · 열린 시각 15분 안) → [{ r, t }]
export function tmPairs(rows, trades, mode, since = 0) {
  const md = mdOf(mode), used = new Set(), out = [];
  const ts = (trades || []).filter(t => t && !t.gone && !t.recon && fin(t.pct) && mdOf(t.mode) === md);
  for (const r of rows || []) {
    if (r?.k !== 'buy' || r.md !== md || !(r.at >= since) || !fin(r.ev)) continue;
    let best = null, bd = Infinity;
    for (let i = 0; i < ts.length; i++) { if (used.has(i) || ts[i].market !== r.m) continue; const d = Math.abs(Date.parse(ts[i].opened || '') - r.at); if (d <= TMG.joinMs && d < bd) { bd = d; best = i; } }
    if (best != null) { used.add(best); out.push({ r, t: ts[best] }); }
  }
  return out;
}
// 증명 (순수) → { s(새 상태), changed: ''|'on'|'off', why, n, neg, pos }
export function tmProof(rows, trades, mode, st0 = {}, now = Date.now()) {
  const s = { ...(st0 || {}) }; let changed = '', why = '';
  if (!s.on) {
    const ps = tmPairs(rows, trades, mode, s.revAt || 0), neg = statOf(ps.filter(p => p.r.ev < 0).map(p => p.t.pct)), pos = statOf(ps.filter(p => p.r.ev >= 0).map(p => p.t.pct));
    const sumNeg = neg.n ? neg.m * neg.n : 0;
    if (ps.length >= TMG.minN && neg.n > 0 && sumNeg < 0 && neg.t < TMG.tNeg && pos.n > 0 && pos.m > neg.m) { s.on = true; s.at = now; s.why = why = `⏳ 타임머신 증명: 기대 − 거래 ${neg.n}번 평균 ${neg.m}% (t ${neg.t}) · 기대 + ${pos.n}번 평균 ${pos.m}% → 실전 (−0.15%↓ 안 삼 · 0 아래 ×0.5)`; changed = 'on'; }
    s.chk = { n: ps.length, neg, pos, at: now };
    return { s, changed, why, n: ps.length, neg, pos };
  }
  const sk = (rows || []).filter(r => r?.k === 'skip' && r.act && r.md === mdOf(mode) && r.at >= (s.at || 0) && fin(r.o)), tk = tmPairs(rows, trades, mode, s.at || 0).map(p => p.t.pct);
  const a = statOf(sk.map(r => r.o)), b = statOf(tk);
  if (sk.length >= TMG.revN && a.m > (b.n ? b.m : 0)) { s.on = false; s.revAt = now; s.why = why = `⏳ 타임머신 되돌림: 안 산 후보 ${a.n}개 실제 평균 ${a.m}% > 산 거래 평균 ${b.n ? b.m : 0}% → 그림자 (다시 증명)`; changed = 'off'; }
  s.chk = { n: tk.length, skip: a, took: b, at: now };
  return { s, changed, why, n: tk.length, skip: a, took: b };
}

// 안 산 후보의 실제 결과 (순수): 1분봉 열 S · 줄 r { at, px, sp, tp, h } · 비용 rt → 손익 % | null (봉이 아직 모자람)
export function tmRealized(S, r, rt = 0.18) {
  if (!S?.n || !(r?.px > 0)) return null;
  const a = Math.ceil(r.at / 60e3), u = S.u > 0 ? S.u : 1, end = a + (r.h || TM.hMin), up = r.px * (1 + r.tp / 100), dn = r.px * (1 - r.sp / 100);
  let last = null, seen = 0;
  for (let i = 0; i < S.n; i++) {
    const t = S.t[i]; if (t < a) continue; if (t >= end) break; // 정한 뒤 처음 온전한 봉부터 (그 분 봉은 앞 가격이 섞임) · 시간 끝까지
    seen++; if (S.l[i] <= dn) return -r.sp - rt; if (S.h[i] >= up) return r.tp - rt; last = S.c[i];
  }
  if (!seen || !(S.t[S.n - 1] + u >= end)) return null;
  return (last / r.px - 1) * 100 - rt;
}

// ── 엔진 고리 ──────────────────────────────────────────────
// 미리 셈 꺼내기: 기억(10분) → 유진 봉(1분·5분) · 데운 봉 → 1년 차트 저장 5분봉(80ms 안) · 없으면 null (뒤에서 데움)
export async function tmPrep(eng, m, now) {
  const C = (eng.__tmP ||= new Map()), c = C.get(m);
  if (c && now - c.at < TMG.cacheMs) return c.P;
  const B = eng.dkBars?.[m] || {}, W = eng.__tmW?.[m];
  let S = pickSeries(B[1]?.S, B[5]?.S?.n >= TM.days * 288 * 0.66 ? B[5].S : null);
  if (!S && eng.yrCache?.load) {
    try {
      const Y = await Promise.race([eng.yrCache.load(m, 5, now, false), new Promise(r => setTimeout(() => r(null), TMG.idbMs))]);
      if (Y?.n >= TM.minBars && now - (Y.t[Y.n - 1] + 5) * 60e3 < 6 * 3600e3) S = Y;
    } catch { S = null; }
  }
  if (!S) S = pickSeries(null, B[5]?.S) || (W && now - W.at < TMG.warmMs ? pickSeries(null, W.S) : null);
  const P = S ? tmBuild(S) : null;
  if (P) C.set(m, { P, at: now }); if (C.size > 60) C.delete(C.keys().next().value);
  return P;
}
// 뒤에서 데우기 (5분봉 200개 · 빗썸 봉 길 그대로 · 1분 6번까지 · 기다리지 않음)
export function tmWarm(eng, m, now) {
  const w = (eng.__tmWq ||= { min: 0, n: 0 }), mi = Math.floor(now / 60e3); if (w.min !== mi) { w.min = mi; w.n = 0; }
  if (w.n >= TMG.warmPerMin || !eng.api?.candles) return; w.n++;
  Promise.resolve().then(() => eng.api.candles(m, 5, 200)).then(raw => { (eng.__tmW ||= {})[m] = { at: Date.now(), S: colsOf(normCandles(raw || []), 5, Date.now()) }; }).catch(() => { /* 다음에 */ });
}
// 매수 직전 (await) → { krw, skip?, row? } · 어떤 오류도 매수를 막지 않음 (그때는 그대로)
export async function tmPre(eng, m, krw, px, plan = {}, now = Date.now()) {
  const cfg = eng?.cfg || {}, out = { krw };
  try {
    if (plan?.posId && (eng.st?.positions || []).some(p => p.id === plan.posId && p.market === m)) return out; // 더 사기는 안 봄
    const lane = laneOf(plan);
    // 🎲 무작위보다 확실히 못한 길 ×0.5
    try { const z = rbSizeK(lane, cfg.mode, now); if (z.k < 1 && krw > TMG.minKrw) { out.krw = Math.max(TMG.minKrw, Math.floor(krw * z.k)); if (z.changed === 'on' || !eng.__rbSaid?.[lane]) { (eng.__rbSaid ||= {})[lane] = 1; eng.ui?.say?.('GUARD', `${z.why} · ${lane} 새 매수`); } } else if (z.changed === 'off' && eng.__rbSaid) { delete eng.__rbSaid[lane]; eng.ui?.say?.('GUARD', `🎲 ${lane}: 무작위 비교가 돌아옴 → 예전 크기`); } } catch { /* 크기 그대로 */ }
    const mode = tmModeOf(cfg); if (mode === 'off') return out;
    const sp = +plan.stopPct, tp = +plan.targetPct; if (!(sp > 0) || !(tp > 0)) return out;
    const t0 = (globalThis.performance?.now?.() ?? Date.now());
    const P = await tmPrep(eng, m, now);
    if (!P) { tmWarm(eng, m, now); return out; }
    const id = `${m}|${now}`, h = +plan.holdMin > 0 ? +plan.holdMin : TM.hMin;
    let rt = 0.18; try { rt = J.roundTrip(cfg, m); } catch { rt = 0.18; }
    const tm = tmRun(P, { tp, sp, hMin: h, seed: seedOf(id), rt, nowMin: Math.floor(now / 60e3) }); if (!tm) return out;
    const ms = r3((globalThis.performance?.now?.() ?? Date.now()) - t0);
    const act = tmActOn(cfg) && cfg.mode !== 'hand', dec = tmDecide(tm.ev, act);
    const row = { id, m, at: now, via: lane, md: mdOf(cfg.mode), px: +px || 0, sp, tp, h, pt: tm.pt, ps: tm.ps, pn: tm.pn, ev: tm.ev, u: tm.u, k: dec === 'skip' ? 'skip' : 'buy', ...(act ? { act: 1 } : {}), ...(dec === 'half' ? { half: 1 } : {}), ms };
    tmAddRow(row); out.row = row;
    (eng.__tmLast ||= {})[plan.name || m] = { tm: { pt: tm.pt, ps: tm.ps, ev: tm.ev }, at: now }; eng.__tmLast[m] = eng.__tmLast[plan.name || m];
    if (dec === 'skip') { out.skip = `⏳ 타임머신: ${String(plan.name || m.slice(4))} 기대 ${tm.ev}% (손절 먼저 ${Math.round(tm.ps)}%) → 안 삼`; return out; }
    if (dec === 'half' && out.krw > TMG.minKrw) { out.krw = Math.max(TMG.minKrw, Math.floor(out.krw * TMG.halfK)); eng.ui?.say?.('GUARD', `⏳ ${plan.name || m.slice(4)}: 타임머신 기대 ${tm.ev}% → ×${TMG.halfK}`); }
  } catch { /* 그대로 삼 */ }
  return out;
}
// broker.buy 에 한 겹 (이미 씌웠으면 그대로)
export function tmWrap(eng) {
  const b = eng?.broker; if (!b || typeof b.buy !== 'function' || b.buy.__tm) return false;
  const b1 = b.buy;
  const w = async function (st, m, krw, px, plan = {}) {
    const g = await tmPre(eng, m, krw, px, plan || {});
    if (g.skip) throw noFill(Object.assign(new Error(g.skip), { bookSkip: true, tmSkip: true }));
    try { return await b1.call(this, st, m, g.krw, px, plan); }
    catch (e) { if (g.row && e?.nofill) tmPatch(g.row.id, r => { r.k = 'blk'; r.why = String(e.message || '').slice(0, 60); }); throw e; } // 막힌 후보도 기록
  };
  w.__tm = true; b.buy = w; return true;
}
export function tmInstall(eng) {
  if (!eng || eng.__tmOn) return false; eng.__tmOn = true;
  tmWrap(eng);
  const R = eng.reload; if (typeof R === 'function') eng.reload = function (...a) { const r = R.apply(this, a); try { tmWrap(this); } catch { /* 다음 reload */ } return r; };
  return true;
}
// 1분마다 (엔진이 돌 때만): 🎲 짝 4개 · ⏳ 안 산 후보 결과 2개 · 증명 10분마다
export async function tmTick(eng, now = Date.now()) {
  if (!eng || eng.__tmBusy) return; eng.__tmBusy = true;
  try {
    const cfg = eng.cfg || {};
    try {
      await rbTick({ trades: J.trades(), now, rtOf: m => { try { return J.roundTrip(cfg, m); } catch { return 0.18; } },
        getS: async m => { const a = eng.dkBars?.[m]?.[5]?.S; let Y = null; try { Y = eng.yrCache?.load ? await eng.yrCache.load(m, 5, now, false) : null; } catch { Y = null; } return (Y?.n || 0) >= (a?.n || 0) ? (Y?.n ? Y : null) : a; } });
    } catch { /* 다음 분 */ }
    // 안 산 후보 실제 결과 (1분봉 200개 · 끝난 지 190분 안)
    const rows = tmRows(), due = rows.filter(r => r.k === 'skip' && !('o' in r) && now >= r.at + (r.h || TM.hMin) * 60e3 + 60e3).slice(0, TMG.trackPerMin);
    for (const r of due) {
      let o = null;
      if (now - r.at < 190 * 60e3 && eng.api?.candles) { try { o = tmRealized(colsOf(normCandles((await eng.api.candles(r.m, 1, 200)) || []), 1, now), r, J.roundTrip(cfg, r.m)); } catch { o = null; } }
      if (o == null && now - r.at < 190 * 60e3) continue; // 다음 분 다시
      tmPatch(r.id, x => { x.o = o == null ? null : r3(o); });
    }
    if (!(now - (eng.__tmPf || 0) < TMG.proofMs)) {
      eng.__tmPf = now;
      if (tmModeOf(cfg) === 'shadow') { const all = tmSt(), md = mdOf(cfg.mode), p = tmProof(tmRows(), J.trades(), cfg.mode, all[md], now); all[md] = p.s; save(TMG.stKey, all); if (p.changed) { eng.ui?.say?.('GUARD', p.why); eng.log?.(p.why); } }
    }
  } finally { eng.__tmBusy = false; }
}
// 매수 카드에 ⏳ 한 줄 붙이기 (팝업 내용 o 에 tm · 서버 모드면 이 내용이 그대로 폰으로)
export function tmPop(eng, o, now = Date.now()) {
  try { if (o && o.kind === 'buy' && !o.tm) { const x = eng?.__tmLast?.[o.name]; if (x && now - x.at < TMG.popMs) o.tm = { pt: x.tm.pt, ps: x.tm.ps }; } } catch { /* 그림만 */ }
  return o;
}
export { tmLine };
// 📋 장치 현황판 줄
export function tmHtml(cfg = {}, now = Date.now(), esc = s => String(s)) {
  try {
    const m = tmModeOf(cfg), all = tmSt(), s = tmSlot(cfg, all), rows = tmRows(), md = mdOf(cfg.mode), mine = rows.filter(r => r.md === md);
    const nb = mine.filter(r => r.k === 'buy').length, nk = mine.filter(r => r.k === 'skip').length, nbk = mine.filter(r => r.k === 'blk').length, ms = mine.slice(-20).map(r => r.ms).filter(fin);
    const st = m === 'off' ? '끔' : tmActOn(cfg, all) ? (m === 'act' ? '실전 (⚙)' : '실전 (증명됨)') : '그림자';
    const c = s.chk || {}, ev = c.neg ? ` · 기대− ${c.neg.n}번 평균 ${c.neg.m ?? '—'}% (t ${c.neg.t ?? '—'}) · 기대+ ${c.pos?.n || 0}번 평균 ${c.pos?.m ?? '—'}%` : c.skip ? ` · 안 산 ${c.skip.n}개 평균 ${c.skip.m ?? '—'}% vs 산 ${c.took?.m ?? '—'}%` : '';
    const last = mine.at(-1), lt = last ? ` · 마지막 ${esc(String(last.m).slice(4))} ${tmLine(last)} · 기대 ${last.ev}%` : '';
    return `<p class="note">⏳ 타임머신 ${st}: 기록 매수 ${nb} · 막힌 ${nbk} · 안 산 ${nk} · 증명 ${c.n ?? 0}/${TMG.minN}${ev}${lt}${ms.length ? ` · 계산 ${Math.max(...ms)}ms` : ''}</p>` + rbHtml(cfg, esc);
  } catch { return ''; }
}
