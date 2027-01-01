// ⚖ v228.242 청문회 → 8인 코드 기준 숫자 고치기 (코드만 · AI 0원)
//  ① 검사 이준: 손해로 끝난 회의 거래의 판정 근거를 다시 계산 → 조금만 엄격했으면 걸렸을 기준 숫자 상위 2개 + 후보 값 2~3개 (±10~20%)
//  ② 변호사 다온: 후보 값을 근거가 남은 거래 전부(이익 난 것 포함)에 다시 넣어 봄 → 피한 손절·놓친 익절·매매수·1만원당·손익비
//  ③ 판사 해솔: 순손익이 분명히 나아짐 · 매매수 감소 30% 이내 · 무덤칸에 같은 방향 없음 → 셋 다 맞아야 '승인 대기'
//  ④ 대표님 승인(앱·텔레그램)이 있어야만 바뀜 → 그 뒤 15건의 1만원당 손익이 전보다 나쁘면 저절로 되돌리고 무덤칸
//  바꿀 수 있는 것은 meetcode.js MC_KNOBS 목록뿐 (손절선·큰 악재·주문 크기·보유 수·하루 손실 한도·비상 정지는 없음)
import { load, save } from './store.js';
import { MC_KNOBS, mcDef, mcOvOk, mcOvNow, mcWith, mcHook, calc_chart_score, calc_money_flow_score, calc_futures_ref_score, calc_bull_target, calc_bear_risk, build_trade_plan, calc_aggressive_boost, decide_risk_verdict, fixedPlan } from './meetcode.js';
import { isMeetVia } from './meetfloor.js';
import { tgReady, tgSend } from './notify.js';
import { apCall, apAlso } from './labap.js';

const fin = Number.isFinite, arr = a => (Array.isArray(a) ? a : []), r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
export const HR = Object.freeze({ key: 'courtTune', log: 'courtRows', losses: 10, guard: 15, before: 30, minBefore: 5, minRows: 20, minHit: 3, minGain: 2, dropMax: 30, steps: [0.1, 0.15, 0.2], ttlMs: 24 * 3600e3, linkMs: 15 * 60e3, pendMs: 26 * 3600e3, keep: 240, pend: 120, reqMs: 10 * 60e3, retryMs: 5 * 60e3, everyMs: 30e3, hist: 12, grave: 120, minKRW: 6000 });
export const HR_NAME = Object.freeze({ TARO: '민재', DIANA: '재윤', LEVI: '헌재', BULL: '강혁', BEAR: '동헌', INSP: '다인', AGGR: '태오', NEUT: '서진' });
const newId = () => { const b = new Uint8Array(6); globalThis.crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); };
export const hrKnob = k => { const K = Object.hasOwn(MC_KNOBS, k) ? MC_KNOBS[k] : null; return K ? `${HR_NAME[K.who]} / ${K.ko}` : ''; };
const val = (k, v) => `${v}${MC_KNOBS[k]?.u || ''}`, wn = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(d ? r1(v) : Math.round(v)).toLocaleString('ko-KR')}원`;

// ── 상태 { vals: {k: v}, at: 마지막 청문회가 본 거래 시각, cur, live, bak, hist, grave, req, prog }
export function hrLoad() { let v = null; try { v = load(HR.key, null); } catch { v = null; } return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
const put = v => { save(HR.key, v); return v; };
export const hrRows = () => { try { return arr(load(HR.log, [])); } catch { return []; } };
export const hrVal = (k, ov = mcOvNow()) => (mcOvOk(k, ov?.[k]) ? ov[k] : mcDef(k));
const dirOf = (k, from, to) => (to > from ? 1 : -1), graved = (v, k, d) => arr(v.grave).some(g => g?.k === k && g.d === d);
const bury = (v, g, now) => { v.grave = [...arr(v.grave), { ...g, d: dirOf(g.k, g.from, g.to), at: now }].slice(-HR.grave); };
const hist = (v, h) => { v.hist = [...arr(v.hist), h].slice(-HR.hist); };

// ── 판정 근거 남기기 (회의 결재 때 넣은 숫자 그대로 → 나중에 똑같이 다시 계산)
export function hrSnap(J, V, cons, now = Date.now(), ov = mcOvNow()) {
  const x = J.F?.mx || {}, hi = xs => arr(xs).filter(h => h > J.px).sort((a, b) => a - b).slice(0, 6), b = J.bin || {}, p2 = xs => arr(xs).map(q => [q[0], q[1]]);
  return { ...(J.tk ? { tk: J.tk, rt: J.rt } : {}), at: now, m: J.m, px: J.px, need: J.need, ov: { ...ov }, v: V?.verdict || '', no: cons?.no ? 1 : 0, sc: J.sc, fix: J.fix, base: J.base ? { stop_price: +J.base.stop_price, target_price: +J.base.target_price } : null, ord0: J.ord0, vol: J.vol, buy1: J.F?.buy1 ?? null,
    mx: { h15: hi(x.h15), h60: hi(x.h60), atr: x.atr, vt: x.vt, sup: x.sup, w1: x.w1, w5: x.w5, s1: x.s1, s5: x.s5, s15: x.s15 }, ob: J.F?.ob ? { a: p2(J.F.ob.a), b: [] } : null,
    r: { news: J.R0.news, hv: J.R0.hv, spread: J.R0.spread, bids: J.R0.bids, orderKRW: J.R0.orderKRW }, bin: { score: b.score, buy: b.buy, defect: b.defect, lossRun: b.lossRun, cool: b.cool, dayLeft: b.dayLeft, btcUp: b.btcUp, btc1h: b.btc1h, rs1h: b.rs1h, rs4h: b.rs4h, vol: b.vol, buy1: b.buy1, s60: b.s60 } };
}
const inRange = (r, t) => { const o = Date.parse(t.opened || '') || Date.parse(t.at || '') - (+t.holdMin || 0) * 60e3; return o >= r.at - 5e3 && o - r.at <= HR.linkMs ? o - r.at : null; };
export const krwOf = t => { const c = +t?.mr?.c; if (c > 0) return c; const k = Math.abs(+t?.pnl / (+t?.pct / 100)); return fin(k) && k > 1000 ? Math.round(k) : HR.minKRW; };
export const meetTrades = (T, md) => arr(T).filter(t => t && !t.gone && t.pct != null && fin(+t.pct) && (t.mode || 'dry') === md && isMeetVia(t.via) && t.via !== 'manual');
// 산 거래와 짝짓기 (같은 코인 · 결재 15분 안 · 가장 가까운 결재 하나) → 바뀌었나
export function hrLink(rows, trades, md) {
  let ch = false; const T = meetTrades(trades, md), used = new Set(rows.filter(r => r.t).map(r => `${r.m}|${r.t.at}`));
  for (const t of T.slice(-80)) {
    const id = `${t.market}|${t.at}`; if (used.has(id)) continue;
    const c = rows.filter(r => !r.t && r.m === t.market && inRange(r, t) != null).sort((a, b) => inRange(a, t) - inRange(b, t))[0]; if (!c) continue;
    c.t = { at: t.at, o: t.opened || null, pct: +t.pct, krw: krwOf(t), why: String(t.why || '').slice(0, 20) }; used.add(id); ch = true;
  }
  return ch;
}
export const hrTrim = (rows, now) => { const L = rows.filter(r => r.t).slice(-HR.keep), P = rows.filter(r => !r.t && now - r.at < HR.pendMs).slice(-HR.pend); return [...L, ...P].sort((a, b) => a.at - b.at); };

// ── 다시 계산: 이 숫자였다면 → 크기 배수 (0 안 삼 · 1 평소)
export function hrReplay(r, ov) {
  const C = mcWith(ov), px = r.px, mx = r.mx || {};
  const ds = calc_chart_score(r.sc?.TARO || {}, C.chart).score + calc_money_flow_score(r.sc?.DIANA || {}, C.flow).score + calc_futures_ref_score(r.sc?.LEVI || null, C.fut).score;
  const bull = calc_bull_target({ px, mx, vol: r.vol, buy1: r.buy1, mid: !!r.tk, cost: r.tk >= 2 ? r.rt : null }, C.bull), bear = calc_bear_risk({ px, mx, ob: r.ob, noWall: !!r.tk, soft: r.tk >= 2 }, C.bear);
  const plan = r.fix ? fixedPlan(r.base, px, C.plan) : build_trade_plan({ px, base: r.base || {}, bull, bear, orderKRW: r.ord0 }, C.plan), boost = calc_aggressive_boost({ ...r.bin, rr: plan.rr }, C.boost);
  const V = decide_risk_verdict({ ...r.r, bear, plan, cons: r.no ? { no: 1 } : null }, C.risk), min = Math.min(1, HR.minKRW / Math.max(HR.minKRW, +r.r?.orderKRW || 30000));
  return { ds, V, plan, x: V.verdict === 'REJECT' ? 0 : V.minOnly ? min : V.k * (boost.on && V.verdict === 'PASS' ? boost.k : 1) };
}
export function hrRatio(r, k, to) {
  const ov0 = r.ov || {}, a = hrReplay(r, ov0), b = hrReplay(r, { ...ov0, [k]: to });
  if (fin(r.bin?.score) && fin(r.need) && r.bin.score >= r.need && r.bin.score + b.ds - a.ds < r.need - 1e-9) return 0; // 점수가 통과선 아래로 → 안 삼
  return a.x > 0 ? b.x / a.x : 1; // 그때도 기각이었는데 산 거래(다른 길)는 그대로
}

// ── ② 변호사: 후보 값을 전체에 다시 넣음
const per = L => { const k = L.reduce((s, x) => s + x.krw, 0); return k > 0 ? L.reduce((s, x) => s + x.pnl, 0) / k * 1e4 : null; };
const rrOf = L => { const w = L.filter(x => x.pnl > 0), l = L.filter(x => x.pnl < 0), a = X => X.reduce((s, x) => s + Math.abs(x.pnl), 0) / X.length; return w.length && l.length ? r2(a(w) / a(l)) : null; };
export function hrDefend(rows, k, to) {
  const X = rows.map(r => { const x = hrRatio(r, k, to), pnl = r.t.krw * r.t.pct / 100; return { x, a: { krw: r.t.krw, pnl }, b: { krw: r.t.krw * x, pnl: pnl * x }, d: pnl * (x - 1), at: Date.parse(r.t.at) || r.at }; }).sort((p, q) => p.at - q.at);
  const n = X.length, S = X.filter(q => q.a.pnl < 0 && q.x < 1 - 1e-9), M = X.filter(q => q.a.pnl > 0 && q.x < 1 - 1e-9), cut = X.filter(q => q.x === 0).length, sum = L => L.reduce((s, q) => s + q.d, 0), h = n >> 1, gain = sum(X), p0 = per(X.map(q => q.a)), p1 = per(X.map(q => q.b).filter(q => q.krw > 0));
  return { n, saved: S.length, savedKRW: Math.round(sum(S)), missed: M.length, missedKRW: Math.round(-sum(M)), cut, small: S.length + M.length - S.filter(q => q.x === 0).length - M.filter(q => q.x === 0).length, drop: n ? r1(cut / n * 100) : 0, warn: n > 0 && cut / n * 100 > HR.dropMax ? 1 : 0,
    per0: p0 == null ? null : r1(p0), per1: p1 == null ? null : r1(p1), rr0: rrOf(X.map(q => q.a)), rr1: rrOf(X.map(q => q.b).filter(q => q.krw > 0)), gain: Math.round(gain), h1: Math.round(sum(X.slice(0, h))), h2: Math.round(sum(X.slice(h))), noBest: Math.round(gain - Math.max(0, ...X.map(q => q.d))) };
}
// ── ③ 판사: 세 조건 → { ok, why }
export function hrJudge(v, k, from, to, s) {
  if (!mcOvOk(k, to) || to === from || dirOf(k, from, to) !== MC_KNOBS[k].t) return { ok: false, why: '고칠 수 있는 범위 밖' };
  if (s.per1 == null || s.gain <= 0 || s.per1 - s.per0 < HR.minGain) return { ok: false, why: `순손익이 분명히 나아지지 않음 (1만원당 ${s.per0 == null ? '—' : wn(s.per0)} → ${s.per1 == null ? '—' : wn(s.per1)})` };
  if (s.h1 < 0 || s.h2 < 0) return { ok: false, why: `앞뒤 절반 중 한쪽에서 손해 (앞 ${wn(s.h1, 0)} · 뒤 ${wn(s.h2, 0)})` };
  if (s.noBest <= 0) return { ok: false, why: '거래 한 건 덕분이라 운일 수 있음' };
  if (s.drop > HR.dropMax) return { ok: false, why: `매매수가 ${s.drop}% 줄어 기회를 너무 버림` };
  if (graved(v, k, dirOf(k, from, to))) return { ok: false, why: '무덤칸에 같은 방향이 있음' };
  return { ok: true, why: '세 조건 모두 통과' };
}
// ── ① 검사: 손해 거래를 조금만 엄격했으면 줄였을 숫자 상위 2개
export const hrCands = (k, cur) => { const K = MC_KNOBS[k]; return [...new Set(HR.steps.map(p => +Math.max(K.min, Math.min(K.max, cur * (1 + K.t * p))).toPrecision(3)))].filter(x => x !== cur && dirOf(k, cur, x) === K.t && mcOvOk(k, x)); };
export function hrAccuse(rows, v = {}, ov = mcOvNow()) {
  const L = rows.filter(r => r.t.pct < 0), out = [];
  for (const k of Object.keys(MC_KNOBS)) {
    const cur = hrVal(k, ov), c = hrCands(k, cur); if (!c.length || graved(v, k, MC_KNOBS[k].t)) continue;
    const H = L.filter(r => hrRatio(r, k, c.at(-1)) < 1 - 1e-9); if (H.length < HR.minHit) continue;
    out.push({ k, cur, c, hit: H.length, of: L.length, lost: Math.round(H.reduce((s, r) => s + r.t.krw * r.t.pct / 100, 0)) });
  }
  return out.sort((a, b) => b.hit - a.hit || a.lost - b.lost).slice(0, 2);
}
// 청문회 한 번 (순수) → { at, n, loss, acc, tries, win, why }
export function hrTrial(rows, v = {}, { now = Date.now(), ov = mcOvNow() } = {}) {
  const R = rows.filter(r => r?.t && fin(r.t.pct)), out = { at: now, n: R.length, loss: R.filter(r => r.t.pct < 0).length, acc: [], tries: [], win: null, why: '' };
  if (R.length < HR.minRows) return { ...out, few: 1, why: `판정 근거가 남은 거래가 ${R.length}건뿐 (${HR.minRows}건부터 판결)` };
  out.acc = hrAccuse(R, v, ov); if (!out.acc.length) return { ...out, why: '손해 거래에 겹치는 약한 기준이 없음' };
  for (const a of out.acc) for (const to of a.c) { const s = hrDefend(R, a.k, to); out.tries.push({ k: a.k, from: a.cur, to, s, j: hrJudge(v, a.k, a.cur, to, s) }); }
  out.win = out.tries.filter(t => t.j.ok).sort((a, b) => b.s.gain - a.s.gain)[0] || null; out.why = out.win ? '승인 대기로 올림' : '모두 기각'; return out;
}

// ── 글
const freq = s => `매매수 ${s.cut ? `−${s.drop}%` : '그대로'}${s.small ? ` (크기만 줄임 ${s.small}건)` : ''}`;
export const hrAsk = c => `[${hrKnob(c.k)}: ${val(c.k, c.from)} → ${val(c.k, c.to)} / 피한 손절 ${c.s.saved}건 / 놓친 익절 ${c.s.missed}건 / 예상 1만원당 ${wn(c.s.per0)} → ${wn(c.s.per1)}]`;
export const hrPro = a => `${hrKnob(a.k)}, 지금 ${val(a.k, a.cur)} 기준이 너무 헐거웠어요. 손해 ${a.of}건 중 ${a.hit}건이 조금만 엄격했으면 막히거나 줄었어요 (합 ${wn(a.lost, 0)}). 후보: ${a.c.map(x => val(a.k, x)).join(' · ')}`;
export const hrDef = t => `${val(t.k, t.from)} → ${val(t.k, t.to)}: 피한 손절 ${t.s.saved}건(${wn(t.s.savedKRW, 0)}) · 놓친 익절 ${t.s.missed}건(${wn(-t.s.missedKRW, 0)}) · ${freq(t.s)}${t.s.warn ? ' ⚠ 너무 줄어요' : ''} · 1만원당 ${wn(t.s.per0)} → ${wn(t.s.per1)} · 손익비 ${t.s.rr0 ?? '—'} → ${t.s.rr1 ?? '—'}`;
export function hrText(T) {
  const L = [`⚖ 청문회: 회의 거래 ${T.n}건 (손해 ${T.loss}건)`]; if (!T.acc.length) return [...L, `판사 해솔: ${T.why}`].join('\n');
  for (const a of T.acc) L.push(`검사 이준: ${hrPro(a)}`);
  for (const t of T.tries) L.push(`변호사 다온: ${hrKnob(t.k)} ${hrDef(t)}`, `판사 해솔: ${t.j.ok ? '✅ 통과' : '❌ 기각'} · ${t.j.why}`);
  L.push(`판사 해솔: ${T.win ? `개선안 채택 → 승인 대기 ${hrAsk(T.win)}` : '이번엔 고칠 것 없음'}`); return L.join('\n');
}

// ── 청문회 열기
const busyWhy = v => (v.cur ? '승인을 기다리는 안이 있어요' : v.live && !v.live.ok ? `바꾼 숫자를 지켜보는 중이에요 (${+v.live.n || 0}/${HR.guard}건)` : '');
export function hrOpen({ trades = [], cfg = {}, now = Date.now(), auto = false } = {}) {
  const v = hrLoad(), b = busyWhy(v); if (b) return { ok: false, line: b };
  const T = hrTrial(hrRows(), v, { now });
  hist(v, { ...T, auto: auto ? 1 : 0 }); if (!T.few) v.at = now;
  const by = new Map(); for (const t of T.tries) if (!t.j.ok) by.set(t.k, by.get(t.k) || t);
  for (const [k, t] of by) if (!T.tries.some(x => x.k === k && x.j.ok)) bury(v, { k, from: t.from, to: t.to, why: t.j.why, by: '판사 기각' }, now);
  if (T.win) v.cur = { id: newId(), k: T.win.k, from: T.win.from, to: T.win.to, s: T.win.s, at: now };
  put(v); return { ok: true, line: T.win ? `⚖ 청문회 끝: 승인 대기 ${hrAsk(T.win)}` : `⚖ 청문회 끝: ${T.why}`, T, trades: trades.length, md: cfg.mode };
}

// ── ④ 승인 · 거절 · 되돌리기
const baseOf = (trades, md, now) => { const L = meetTrades(trades, md).filter(t => (Date.parse(t.at) || 0) <= now).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-HR.before).map(t => ({ krw: krwOf(t), pnl: krwOf(t) * t.pct / 100 })); return { n: L.length, per: L.length ? r1(per(L)) : null, rr: rrOf(L) }; };
export function hrAccept(id, { trades = [], cfg = {}, now = Date.now() } = {}) {
  let v = hrLoad(); const c = v.cur; if (!c || c.id !== id) return { ok: false, line: '이미 끝난 안이에요' };
  const drop = line => { hist(v, { at: now, st: 'exp', k: c.k, from: c.from, to: c.to }); v.cur = null; put(v); return { ok: false, line, c }; };
  if (now - c.at >= HR.ttlMs) return drop('⌛ 24시간이 지나 버렸어요 (안 바꿈)');
  if (!mcOvOk(c.k, c.to) || hrVal(c.k, v.vals) !== c.from) return drop('⚠ 그사이 값이 달라져 안 바꿨어요');
  const b = baseOf(trades, cfg.mode || 'dry', now); if (b.n < HR.minBefore) return { ok: false, line: `⚠ 견줄 이전 거래가 ${b.n}건뿐이라 아직 못 바꿔요`, c };
  v.bak = { k: c.k, v: c.from, had: Object.hasOwn(v.vals || {}, c.k) ? 1 : 0, id, at: now }; put(v);
  v = hrLoad(); if (v.bak?.id !== id || v.bak.v !== c.from) return { ok: false, line: '⚠ 예전 값을 저장하지 못해 안 바꿨어요' };
  v.vals = { ...(v.vals || {}), [c.k]: c.to }; v.live = { id, k: c.k, from: c.from, to: c.to, at: now, md: cfg.mode || 'dry', b, n: 0 }; hist(v, { at: now, st: 'on', k: c.k, from: c.from, to: c.to }); v.cur = null; put(v);
  if (hrVal(c.k) !== c.to) return { ok: false, line: '⚠ 저장하지 못했어요 (예전 값 그대로)', c };
  return { ok: true, line: `✅ 승인 → ${hrKnob(c.k)} ${val(c.k, c.to)} 적용. 앞으로 ${HR.guard}건을 전(1만원당 ${wn(b.per)})과 견줘요`, c };
}
export function hrReject(id, now = Date.now()) {
  const v = hrLoad(), c = v.cur; if (!c || c.id !== id) return { ok: false, line: '이미 끝난 안이에요' };
  bury(v, { k: c.k, from: c.from, to: c.to, why: '대표님이 거절', by: '거절' }, now); hist(v, { at: now, st: 'no', k: c.k, from: c.from, to: c.to }); v.cur = null; put(v); return { ok: true, line: '❌ 거절 → 안 바꿨어요', c };
}
export function hrGuard(trades, now = Date.now()) {
  const v = hrLoad(), x = v.live; if (!x || x.ok) return null;
  const T = meetTrades(trades, x.md).filter(t => (Date.parse(t.opened || '') || 0) >= x.at).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(0, HR.guard), L = T.map(t => ({ krw: krwOf(t), pnl: krwOf(t) * t.pct / 100 })), a = { n: L.length, per: L.length ? r1(per(L)) : null, rr: rrOf(L) };
  if (a.n < HR.guard) { if (x.n !== a.n || x.a?.per !== a.per) { x.n = a.n; x.a = a; put(v); } return null; }
  x.n = a.n; x.a = a;
  if (a.per >= x.b.per) { x.ok = 1; hist(v, { at: now, st: 'keep', k: x.k, from: x.from, to: x.to, b: x.b, a }); put(v); return { back: false, x }; }
  const o = { ...(v.vals || {}) }; if (v.bak?.id === x.id && v.bak.had) o[x.k] = v.bak.v; else delete o[x.k];
  v.vals = o; bury(v, { k: x.k, from: x.from, to: x.to, why: `적용 뒤 ${HR.guard}건 1만원당 ${wn(x.b.per)} → ${wn(a.per)}로 나빠져 되돌림`, by: '자동 복구' }, now); hist(v, { at: now, st: 'back', k: x.k, from: x.from, to: x.to, b: x.b, a }); v.live = null; put(v);
  return { back: true, x: { ...x, a } };
}

// ── 텔레그램
const kb = id => ({ inline_keyboard: [[{ text: '✅ 승인', callback_data: `hr:y:${id}` }, { text: '❌ 거절', callback_data: `hr:n:${id}` }]] });
export const hrMsg = c => [`⚖ 청문회 개선안 (판사 통과)`, hrAsk(c), `${freq(c.s)} · 손익비 ${c.s.rr0 ?? '—'} → ${c.s.rr1 ?? '—'} · 거래 ${c.s.n}건으로 다시 계산`, `과거 기록이라 앞으로를 보장하지 않아요. 승인하면 바뀌고, 그 뒤 ${HR.guard}건이 전보다 나쁘면 저절로 되돌려요. 24시간 답이 없으면 버려요.`].join('\n');
async function sendAsk(cfg, now) {
  let v = hrLoad(); const c = v.cur; if (!c || c.mid || c.sent || now - (+c.tryAt || 0) < HR.retryMs) return; c.tryAt = now; put(v);
  const r = await apCall(cfg, 'sendMessage', { chat_id: String(cfg.tgChat).trim(), text: hrMsg(c), reply_markup: kb(c.id) });
  v = hrLoad(); if (r && v.cur?.id === c.id) { v.cur = { ...v.cur, sent: 1, mid: +r.message_id || 0 }; put(v); }
}
// 대표님 채팅에서 누른 것만 (개인 채팅이면 누른 사람도 확인)
export function hrClick(q, cfg, env = {}) {
  const chat = String(cfg?.tgChat ?? '').trim(), m = /^hr:([yn]):([0-9a-f]{12})$/.exec(String(q?.data || ''));
  if (!m || !chat || String(q?.message?.chat?.id) !== chat || (!chat.startsWith('-') && String(q?.from?.id) !== chat)) return null;
  const r = m[1] === 'y' ? hrAccept(m[2], { ...env, cfg }) : hrReject(m[2]);
  apCall(cfg, 'answerCallbackQuery', { callback_query_id: String(q.id), text: r.line.slice(0, 190) });
  if (r.c && +q.message.message_id) apCall(cfg, 'editMessageText', { chat_id: chat, message_id: +q.message.message_id, text: `${hrMsg(r.c)}\n\n${r.line}`, ...(hrLoad().cur?.id === m[2] ? { reply_markup: kb(m[2]) } : {}) });
  return r;
}

// ── 앱·텔레그램에서 온 버튼 → 한 번만
export function hrAct(a, id, env = {}) { return a === 'open' ? hrOpen(env) : a === 'y' ? hrAccept(id, env) : a === 'n' ? hrReject(id, env.now) : { ok: false, line: '' }; }
export const lossNow = (v, rows) => rows.filter(r => r.t && r.t.pct < 0 && (Date.parse(r.t.at) || 0) > (+v.at || 0)).length;
export async function hrTick(eng, { trades = () => [], now = Date.now(), srv = true } = {}) {
  const cfg = eng?.cfg || {}, md = cfg.mode || 'dry', T = trades(), rows = hrRows();
  if (hrLink(rows, T, md)) save(HR.log, hrTrim(rows, now));
  const g = hrGuard(T, now); if (g) tgSend(g.back ? `↩ 청문회 자동 복구: ${hrKnob(g.x.k)} ${val(g.x.k, g.x.to)} → ${val(g.x.k, g.x.from)}\n바꾼 뒤 ${HR.guard}건 1만원당 ${wn(g.x.b.per)} → ${wn(g.x.a.per)}로 나빠져 예전 값으로 돌리고 무덤칸에 넣었어요.` : `✅ 청문회 확인: ${hrKnob(g.x.k)} ${val(g.x.k, g.x.to)} 그대로 써요.\n바꾼 뒤 ${HR.guard}건 1만원당 ${wn(g.x.b.per)} → ${wn(g.x.a.per)}`, `hr:g:${g.x.id}`, cfg);
  let v = hrLoad(); const q = cfg.courtReq;
  if (q && fin(+q.at) && +q.at > (+v.req || 0)) { v.req = +q.at; put(v); if (Math.abs(now - q.at) < HR.reqMs) { const r = hrAct(q.a, q.id, { trades: T, cfg, now }); v = hrLoad(); v.say = { t: r.line, at: now }; put(v); } }
  v = hrLoad(); if (v.cur && now - v.cur.at >= HR.ttlMs) { hist(v, { at: now, st: 'exp', k: v.cur.k, from: v.cur.from, to: v.cur.to }); v.cur = null; put(v); }
  const R = rows.filter(r => r.t), p = { loss: lossNow(v, R), rows: R.length }; if (v.prog?.loss !== p.loss || v.prog?.rows !== p.rows) { v.prog = p; put(v); }
  if (p.loss >= HR.losses && R.length >= HR.minRows && !busyWhy(v)) hrOpen({ trades: T, cfg, now, auto: true });
  if (srv && tgReady(cfg)) await sendAsk(cfg, now);
}
export function hrInstall(eng, { on = () => true, srv = false, trades = () => [], setI = setInterval } = {}) {
  if (!eng || eng.__hrOn) return false; eng.__hrOn = true;
  mcHook((J, V, cons, now) => { if (on() && !eng.roOn) save(HR.log, hrTrim([...hrRows(), hrSnap(J, V, cons, now)], now)); });
  if (srv) apAlso(q => hrClick(q, eng.cfg, { trades: trades() }));
  let busy = false; setI(async () => { if (busy) return; busy = true; try { if (on() && !eng.roOn) await hrTick(eng, { trades, srv }); } catch { /* 다음 번 */ } finally { busy = false; } }, HR.everyMs); return true;
}

// ── 화면 (⚖ 탭 맨 위)
const ST = { on: '✅ 승인', no: '❌ 거절', exp: '⌛ 시간 지남', keep: '✅ 효과 확인', back: '↩ 자동 복구' }, md = t => new Date(t + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
export function hrHtml(esc = s => String(s), v = hrLoad(), { msg = '', now = Date.now() } = {}) {
  try {
    const p = v.prog || { loss: 0, rows: 0 }, c = v.cur, x = v.live, T = arr(v.hist).filter(h => h.tries).at(-1), H = arr(v.hist).filter(h => h.st).slice(-4).reverse(), say = msg || (v.say && now - v.say.at < 5 * 60e3 ? v.say.t : '');
    const num = (a, b) => `<span>${a}<b>${b}</b></span>`, b = (id, a, t, k = '') => `<button type="button" class="btn ${k}" data-ct="hr" data-a="${a}" data-id="${esc(id)}">${t}</button>`;
    const tr = T ? `<details data-k="hr${T.at}"><summary><span class="cs"><small>${md(T.at)}</small><b>${esc(T.win ? '승인 대기로 올림' : T.why)}</b></span></summary>${T.acc.map(a => `<p class="cl"><b>검사</b>${esc(hrPro(a))}</p>`).join('')}${T.tries.map(t => `<p class="cl"><b>변호사</b>${esc(`${hrKnob(t.k)} ${hrDef(t)}`)}</p><p class="cl"><b>판사</b>${t.j.ok ? '✅ 통과' : '❌ 기각'} · ${esc(t.j.why)}</p>`).join('')}</details>` : '';
    return `<div class="zc hr"><h3>⚖ 규칙 고치기 청문회</h3>${say ? `<p class="note"><b>${esc(say)}</b></p>` : ''}
${c ? `<p class="cl"><b>승인 대기</b>${esc(hrKnob(c.k))} ${esc(val(c.k, c.from))} → ${esc(val(c.k, c.to))}</p><div class="zg" style="grid-template-columns:repeat(3,1fr)">${num('피한 손절', `${c.s.saved}건`)}${num('놓친 익절', `${c.s.missed}건`)}${num('1만원당', `${wn(c.s.per1 - c.s.per0)}`)}</div><p class="note">1만원당 ${wn(c.s.per0)} → ${wn(c.s.per1)} · ${freq(c.s)} · 과거 ${c.s.n}건 기준</p><div class="mgo">${b(c.id, 'y', '✅ 승인')}${b(c.id, 'n', '❌ 거절')}</div>`
      : x && !x.ok ? `<p class="cl"><b>지켜보는 중</b>${esc(hrKnob(x.k))} ${esc(val(x.k, x.from))} → ${esc(val(x.k, x.to))}</p><p class="note">적용 뒤 ${+x.n || 0}/${HR.guard}건 · 1만원당 전 ${wn(x.b.per)} · 후 ${x.a?.per == null ? '—' : wn(x.a.per)}. 나빠지면 저절로 되돌려요.</p>`
        : `<p class="note">손절 ${Math.min(p.loss, HR.losses)}/${HR.losses}건 · 근거가 남은 거래 ${p.rows}건 (${HR.minRows}건부터 판결). 손절 ${HR.losses}건마다 저절로 열려요.</p>${b('', 'open', '⚖ 청문회 열기')}`}
${tr}${H.map(h => `<p class="note">${md(h.at)} ${ST[h.st]} ${esc(hrKnob(h.k))} ${esc(val(h.k, h.from))} → ${esc(val(h.k, h.to))}</p>`).join('')}<p class="note">승인해야만 바뀌어요. 손절선·손실 한도·주문 한도는 고칠 수 없어요.</p></div>`;
  } catch { return ''; }
}
export function hrGraveHtml(esc = s => String(s), v = hrLoad()) {
  const G = arr(v.grave).slice(-30).reverse(); return G.length ? `<div class="zc"><h3>⚖ 청문회에서 버린 수정안 <small>${arr(v.grave).length}개</small></h3>${G.map(g => `<p class="note"><b>${esc(hrKnob(g.k))} ${esc(val(g.k, g.from))} → ${esc(val(g.k, g.to))}</b><br>${md(g.at)} ${esc(g.by)}: ${esc(g.why)}</p>`).join('')}</div>` : '';
}
