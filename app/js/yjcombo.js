// 🧪 v228.193 🎯 유진 1,500가지 시험 (대표님: "손절·익절·보유 기간 조합 1,500가지 · 앞기간에서 고르고 뒷기간에서 다시 시험 · 손해 본 매매로 배움")
//  📐 기술 길의 봉 기술 18개마다: 파는 규칙 150가지 (손절 5 × 목표 5 × 시간 3 × 한 번에/나눠) × 안 살 조건 10가지 (없음 + 유진이 실제로 손해 본 노트에 많이 나온 9개)
//  일주일에 한 번 (서버 페이지만 · yjback.js 가 14일 1분봉을 받는 김에 · 봉은 안 남김):
//   ① 앞기간 (앞 65%) 에서 1,500가지를 재고 위 5개만 고름 (40번↑ · 8코인↑ · 앞뒤 반쪽 모두 + · 평균 − 오차 순)
//   ② 뒷기간 (앞기간과 2시간 띄움 · 전에 시험에 쓴 날은 다시 안 씀) 에서 그 5개를 딱 한 번 시험 → 운이면 여기서 떨어짐
//   ③ 통과한 1개만 실시간 신호로 모의 비교 (지금 규칙 vs 새 규칙 · 같은 체결 규칙) → 30번↑·3일↑·6코인↑·평균 +·t > 1.5·지금보다 나음·🧮 심판
//   ④ 증명되면 실전 (크기 절반 → 실전 20번 평균 + 면 원래 크기) · 실전 최근 15번 평균 − 면 예전 규칙으로
//  유진이 바꾸는 것은 정해진 격자의 '숫자·조건 번호'뿐 (코드·손실 한도·급락/유의 매도·흔들림 검사·손절 최소 폭·호가 검사는 못 바꿈 · 저장값도 격자에 없으면 버림)
//  산 규칙대로 팖: 이 규칙으로 산 보유(tk.lb)는 그 손절·목표·시간으로만 (이익 잠금·벽 올리기 안 함 · 손절·유의·급락·전체 정리는 그대로)
//  ⚙ yjCombo 'auto'(기본) · 'shadow' 시험·모의 비교만 · 'off' 끔 · 저장 'yjComboSt' (💾 LEVER_KEYS)
import { load, save, roWatch } from './store.js';
import { BAR_IDS, TECH_BY, FAM, tkSim, tkTickNo } from './techlanes.js';
import { TB, tkRtPlan, tkVolPlan, tkVolCap, tkAtrPct } from './tkbrk.js';
import { exMinStop } from './tkexh.js';
import { tickPct } from './tickfix.js';
import { refOk, refCrit } from './labrf.js';
import { YL_RULES, YL_RULE_BY, ylFeat, ylLog, kstDay } from './yjlearn.js';
import { ygLoad, ygRuleF } from './yjgrow.js';
import { CB_MODES } from './yjcombov.js';

const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
const DAY = 864e5, NO = -32768;
export const CB = Object.freeze({
  key: 'yjComboSt', sl: Object.freeze([0.4, 0.5, 0.6, 0.8, 1]), tg: 5, tgK: 2.5, tgMax: 1.5, mm: Object.freeze([15, 30, 60]), v: Object.freeze(['A', 'B']), flt: 9,
  roundMs: 7 * DAY, tryMs: 20 * 3600e3, front: 0.65, gapMs: 2 * 3600e3, backDays: 2, cover: 0.7, perCoin: 60,
  fN: 40, fCoins: 8, fDays: 4, keep: 0.4, top: 5, bN: 15, bCoins: 6,
  pN: 30, pDays: 3, pCoins: 6, pT: 1.5, pMax: 90, pAge: 28 * DAY, pLab: 15, // 모의 비교
  k0: 0.5, upN: 20, revN: 15, badMs: 30 * DAY, q: 300, expMin: 40, keepPr: 1800, keepLr: 400,
});
export const cboMode = cfg => (CB_MODES.includes(cfg?.yjCombo) ? cfg.yjCombo : 'auto');
const srv = () => { try { return !!globalThis.ptSrv; } catch { return false; } };

// ── 격자 (숫자만)
// 파는 규칙 150가지: [손절 %, 목표 칸 0~4, 시간 분, 방식]
export const CB_EXITS = Object.freeze(CB.sl.flatMap(sl => Array.from({ length: CB.tg }, (_, t) => t).flatMap(t => CB.mm.flatMap(mm => CB.v.map(v => Object.freeze({ sl, t, mm, v }))))));
// 목표 = 손절 × (1 ~ 2.5) · 상한 +1.5% (손절이 넓혀지면 목표도 같은 비율 · 호가 3칸↑)
export const cboTg = (t, sl, px = 0, seen = 0) => {
  const hi = Math.max(1, Math.min(CB.tgK, CB.tgMax / sl)); let g = r2(sl * (1 + (hi - 1) * t / (CB.tg - 1)));
  if (px > 0) { const tp = tickPct(px, seen); if (fin(tp) && g < TB.ticks * tp) g = Math.ceil(TB.ticks * tp * 100 - 1e-9) / 100; }
  return Math.max(g, r2(sl));
};
// 안 살 조건 번호: 봉으로 아는 고정 규칙 id · 하이쿠가 낸 숫자 규칙 'rsi>=70' (이름·문턱만)
const NO_BAR = new Set(['brL', 'sp2', 'tick3']), HK_KEYS = new Set(['hi15', 'p20', 'rsi', 'vr', 'vw', 'r5', 'atr', 'btc', 'h', 'tkp']);
const HK_RE = /^([a-z0-9]+)(>=|<=)(-?\d+(?:\.\d+)?)$/;
const hkOf = id => { const m = HK_RE.exec(String(id || '')); return m && HK_KEYS.has(m[1]) ? { key: m[1], op: m[2], thr: +m[3] } : null; };
export function cboFltF(id) { if (!id) return null; if (YL_RULE_BY[id]) return NO_BAR.has(id) ? null : YL_RULE_BY[id].f; const r = hkOf(id); return r ? ygRuleF(r) : null; }
export const cboFltKo = id => (!id ? '조건 없음' : YL_RULE_BY[id] ? `${YL_RULE_BY[id].ko.replace(/이?면$/, '')} 안 삼` : `${id} 안 삼`);
const hit = (f, x) => { try { return !!f?.(x || {}); } catch { return false; } };
export const cboId = c => `${c.sl}/${c.t}/${c.mm}${c.v}/${c.f || '-'}`;
export const cboKo = c => `손절 −${c.sl}% · 목표 +${cboTg(c.t, c.sl)}% · ${c.mm}분 · ${c.v === 'A' ? '한 번에' : '나눠'} · ${cboFltKo(c.f)}`;
// 저장값 검사: 격자에 없는 값이면 버림
export function cboFix(c) {
  if (!c || typeof c !== 'object' || !CB.sl.includes(c.sl) || !Number.isInteger(c.t) || c.t < 0 || c.t >= CB.tg || !CB.mm.includes(c.mm) || !CB.v.includes(c.v)) return null;
  const f = c.f ? String(c.f) : ''; if (f && !cboFltF(f)) return null;
  const o = { sl: c.sl, t: c.t, mm: c.mm, v: c.v, f }, a = (x, k) => (Array.isArray(x) ? x.slice(0, k).map(v => (fin(+v) ? +v : null)) : []);
  return { ...o, id: cboId(o), at: +c.at || 0, fr: a(c.fr, 2), bk: a(c.bk, 3) };
}

// ── 계획 한 곳 (과거 시험 · 모의 비교 · 실전이 같이 씀): 새 숫자 → 되돌림 손절 → 흔들림 검사 → 손절 최소 폭 → 목표
//  o { fam, rt(되돌림 {line, lo}), px, seen, atr, cap(손실 한도 %), cost, rq(왕복 비용 %) } → livePlan 과 같은 모양
export function cboPlan(c, o = {}) {
  const fam = o.fam, px = +o.px || 0, seen = +o.seen || 0, cap = +o.cap > 0 ? +o.cap : Infinity, rtc = 2 * ((+o.cost?.fee || 0) + (+o.cost?.slip || 0)), rq = +o.rq > 0 ? +o.rq : rtc;
  const base = { sl: c.sl, tg: cboTg(c.t, c.sl), mm: c.mm }, p1 = o.rt ? tkRtPlan(base, o.rt, px, seen) : base;
  const vp = tkVolPlan(p1, o.atr, Math.min(tkVolCap(FAM[fam]?.sl), cap), rtc, px, seen);
  if (vp.no) return { plan: vp.plan, vp, ms: null, no: vp.no, kind: 'vol' };
  let plan = vp.plan;
  const ms = exMinStop(plan, { rt: rq, rtK: rtc, px, seen, cap: CB.tgMax, retg: p => ({ tg: cboTg(c.t, p.sl, px, seen) }) });
  if (ms.no) return { plan, vp, ms, no: ms.no, kind: 'mw' };
  if (ms.w) plan = ms.plan;
  plan = { ...plan, tg: cboTg(c.t, plan.sl, px, seen), mm: c.mm };
  if (plan.sl > cap + 1e-9 || plan.sl > CB.tgMax + 1e-9) return { plan, vp, ms, no: `mw: 손절 −${r2(plan.sl)}% > 한도`, kind: 'mw' };
  return { plan, vp, ms, no: '', kind: '' };
}

// ── 저장
let S = null;
const okTech = id => BAR_IDS.includes(id);
export function cboLoad() {
  if (S) return S;
  let v = null; try { v = load(CB.key, null); } catch { v = null; }
  v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const pick = x => { const o = {}; for (const [k, c] of Object.entries(x && typeof x === 'object' ? x : {})) if (okTech(k)) { const f = cboFix(c); if (f) o[k] = f; } return o; };
  const bad = {}; for (const [k, a] of Object.entries(v.bad && typeof v.bad === 'object' ? v.bad : {})) if (fin(+a)) bad[k] = +a;
  S = {
    at: +v.at || 0, tryAt: +v.tryAt || 0, rd: +v.rd || 0, used: +v.used || 0, c: pick(v.c), L: pick(v.L), bad, err: String(v.err || '').slice(0, 60),
    pr: Array.isArray(v.pr) ? v.pr.filter(p => Array.isArray(p) && okTech(p[2]) && fin(+p[4]) && fin(+p[5])) : [],
    lr: Array.isArray(v.lr) ? v.lr.filter(p => Array.isArray(p) && okTech(p[2]) && fin(+p[4])) : [],
    last: v.last && typeof v.last === 'object' ? { nt: +v.last.nt || 0, nc: +v.last.nc || 0, f: +v.last.f || 0, b: +v.last.b || 0 } : { nt: 0, nc: 0, f: 0, b: 0 }, wAt: 0,
  };
  return S;
}
export const cboReset = () => { S = null; SM = null; };
export function cboSave(s = cboLoad(), force = false, now = Date.now()) {
  if (!force && now - (s.wAt || 0) < 30e3) return false;
  s.wAt = now;
  try { if (roWatch()) return false; } catch { /* 그대로 */ }
  const ids = new Set(Object.values(s.c).map(c => c.id));
  s.pr = s.pr.filter(p => s.c[p[2]] && ids.has(p[3])).slice(-CB.keepPr); s.lr = s.lr.slice(-CB.keepLr);
  for (const [k, a] of Object.entries(s.bad)) if (now - a > CB.badMs) delete s.bad[k];
  try { save(CB.key, { at: s.at, tryAt: s.tryAt, rd: s.rd, used: s.used, c: s.c, L: s.L, bad: s.bad, err: s.err, pr: s.pr, lr: s.lr, last: s.last }); return true; } catch { return false; }
}
// 일주일에 한 번 (서버 페이지만 · 못 하면 20시간 뒤 다시)
export function cboDue(cfg, now = Date.now(), s = cboLoad()) { return cboMode(cfg) !== 'off' && srv() && now - s.at >= CB.roundMs && now - s.tryAt >= CB.tryMs; }

// ── 과거 시험 줄 모으기 (기억만 · 한 코인 다 받을 때마다 yjback.js 가 신호 하나씩 부름)
//  줄: { a, m, f(산 순간 숫자), y: Int16[151] } — y[0..149] 파는 규칙마다 비용 뺀 % × 1000 (못 사는 자리 NO) · y[150] 지금 규칙
let SM = null;
export function cboBegin(key) { if (SM?.key !== key) SM = { key, coins: new Set(), by: {}, tmp: {} }; return SM; }
export const cboSamples = () => SM;
const i16 = d => Math.max(-32000, Math.min(32000, Math.round(d * 1000)));
// o { cost, xs(손절 밀림 %), rt, cur: { plan, v } | null, f, a, m, id } · j: 산 봉
export function cboTake(St, j, e, o) {
  if (!SM || !okTech(o.id) || !(e > 0) || j + 1 + Math.max(...CB.mm) > St.n) return false; // 60분 뒤까지 봉이 있어야 (끝에서 유리한 것만 남지 않게)
  const fam = TECH_BY[o.id].fam, atr = tkAtrPct(cut(St, j)), y = new Int16Array(CB_EXITS.length + 1).fill(NO), xs = o.xs > 0 ? o.xs : 0;
  const run = (plan, v) => { if (tkTickNo(e, plan, 0)) return NO; const r = tkSim(St, j + 1, e, plan, v, o.cost); return r && r.fill && fin(r.d) ? i16(r.d - (r.why === 'stop' ? xs : 0)) : NO; };
  let any = false;
  for (let k = 0; k < CB_EXITS.length; k += CB.mm.length * CB.v.length) { // 손절·목표가 같은 6가지는 계획 한 번만
    const P = cboPlan(CB_EXITS[k], { fam, rt: o.rt, px: e, atr, cost: o.cost, rq: o.rq, cap: o.cap });
    if (P.no) continue;
    for (let q = k; q < k + CB.mm.length * CB.v.length; q++) { const x = CB_EXITS[q]; y[q] = run({ ...P.plan, mm: x.mm }, x.v); if (y[q] !== NO) any = true; }
  }
  if (!any) return false;
  if (o.cur?.plan) y[CB_EXITS.length] = run(o.cur.plan, o.cur.v);
  (SM.tmp[o.id] ||= []).push({ a: o.a, m: o.m, f: o.f, y });
  return true;
}
const cut = (St, j) => { const a = Math.max(0, j - 60), b = j + 1; return { n: b - a, u: St.u, t: St.t.subarray(a, b), o: St.o.subarray(a, b), h: St.h.subarray(a, b), l: St.l.subarray(a, b), c: St.c.subarray(a, b), v: St.v.subarray(a, b) }; };
// 코인 하나 끝: 기술마다 60개까지 날짜 고르게 솎음
export function cboCoin(m) {
  if (!SM) return 0; let n = 0; SM.coins.add(m);
  for (const [id, a] of Object.entries(SM.tmp)) { const q = CB.perCoin, b = a.length <= q ? a : Array.from({ length: q }, (_, k) => a[Math.floor((k + 0.5) * a.length / q)]); (SM.by[id] ||= []).push(...b); n += b.length; }
  SM.tmp = {}; return n;
}

// ── 고르기 (순수)
// 손해 본 매매 공부 연결: 유진 실제 노트에서 손실에 많고 이익에 적은 조건 순 9개 (뒷기간 시작 전 노트만 · 적으면 고정 순서)
export function cboFilters(fam, notes = [], hk = [], until = Infinity) {
  const ids = [...YL_RULES.map(r => r.id).filter(id => !NO_BAR.has(id)), ...hk.slice(0, 3)];
  const N = notes.filter(n => n && fin(+n.d) && n.f && (+n.c || +n.a || 0) < until), nf = N.filter(n => n.G === `tk:${fam}`), A = nf.filter(n => n.d < 0).length >= 10 ? nf : N;
  const L = A.filter(n => n.d < 0), W = A.filter(n => n.d >= 0); if (L.length < 10) return ids.slice(0, CB.flt);
  const sc = id => { const f = cboFltF(id), h = x => x.filter(n => hit(f, n.f)).length; return h(L) / L.length - (W.length ? h(W) / W.length : 0); };
  return ids.map((id, k) => ({ id, k, s: sc(id) })).sort((a, b) => b.s - a.s || a.k - b.k).slice(0, CB.flt).map(x => x.id);
}
// 코인 × 날 묶음 평균 (같은 코인 같은 날 신호가 겹쳐 부풀지 않게) → { n, k, m(건 평균), cm(묶음 평균), se, t, coins, days }
export function cboStat(rows) { // rows: [{ d, m, a }]
  const g = new Map(), cs = new Set(), ds = new Set(); let sum = 0;
  for (const r of rows) { const dy = kstDay(r.a), k = `${r.m}|${dy}`, x = g.get(k) || [0, 0]; x[0] += r.d; x[1]++; g.set(k, x); cs.add(r.m); ds.add(dy); sum += r.d; }
  const a = [...g.values()].map(x => x[0] / x[1]), k = a.length, n = rows.length; if (!n) return { n: 0, k: 0, m: null, cm: null, se: null, t: null, coins: 0, days: 0 };
  const cm = a.reduce((s, x) => s + x, 0) / k, sd = k > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - cm) ** 2, 0) / (k - 1)) : 0, se = k > 1 ? sd / Math.sqrt(k) : null;
  return { n, k, m: sum / n, cm, se, t: se > 0 ? cm / se : null, coins: cs.size, days: ds.size };
}
// 앞기간: 1,500가지 → 위 5개 (제너레이터 · 조건 하나마다 쉼)
export function* cboFront(rows, flts) {
  const N = rows.length, out = []; if (N < CB.fN) return out;
  const t0 = Math.min(...rows.map(r => r.a)), t1 = Math.max(...rows.map(r => r.a)), mid = (t0 + t1) / 2;
  const ck = new Map(), cl = new Int32Array(N), half = new Uint8Array(N), coin = new Map(), cn = new Int32Array(N), day = new Map(), dn = new Int32Array(N);
  rows.forEach((r, i) => { const d = kstDay(r.a), k = `${r.m}|${d}`; if (!ck.has(k)) ck.set(k, ck.size); cl[i] = ck.get(k); half[i] = r.a > mid ? 1 : 0; if (!coin.has(r.m)) coin.set(r.m, coin.size); cn[i] = coin.get(r.m); if (!day.has(d)) day.set(d, day.size); dn[i] = day.get(d); });
  const K = ck.size;
  for (const f of ['', ...flts]) {
    const F = cboFltF(f), ix = []; for (let i = 0; i < N; i++) if (!F || !hit(F, rows[i].f)) ix.push(i);
    if (ix.length >= CB.fN && ix.length >= N * CB.keep && (!f || ix.length < N)) for (let e = 0; e < CB_EXITS.length; e++) {
      const s = new Float64Array(K), c = new Int32Array(K), hs = [0, 0], hn = [0, 0], cs = new Set(), ds = new Set(); let n = 0;
      for (const i of ix) { const d = rows[i].y[e]; if (d === NO) continue; n++; s[cl[i]] += d; c[cl[i]]++; hs[half[i]] += d; hn[half[i]]++; cs.add(cn[i]); ds.add(dn[i]); }
      if (n < CB.fN || n < N * CB.keep || cs.size < CB.fCoins || ds.size < CB.fDays || !hn[0] || !hn[1] || hs[0] <= 0 || hs[1] <= 0) continue;
      let k = 0, a = 0, b = 0; for (let q = 0; q < K; q++) if (c[q]) { const x = s[q] / c[q] / 1000; k++; a += x; b += x * x; }
      if (k < 3) continue; const m = a / k, se = Math.sqrt(Math.max(0, (b / k - m * m) * k / (k - 1)) / k);
      if (m > 0) out.push({ e, f, n, m, sc: m - se });
    }
    yield 0;
  }
  out.sort((a, b) => b.sc - a.sc);
  const top = []; for (const x of out) { const E = CB_EXITS[x.e]; if (top.some(y => y.f === x.f && CB_EXITS[y.e].sl === E.sl && CB_EXITS[y.e].v === E.v)) continue; top.push(x); if (top.length >= CB.top) break; }
  return top;
}
// 뒷기간: 고른 5개만 한 번 · 지금 규칙보다 나아야 (안 산 자리 = 0)
export function cboBack(rows, top) {
  let best = null;
  for (const x of top) {
    const F = cboFltF(x.f), kept = [], diff = [];
    for (const r of rows) { const d = r.y[x.e], b = r.y[CB_EXITS.length], on = d !== NO && !(F && hit(F, r.f)); if (on) kept.push({ d: d / 1000, m: r.m, a: r.a }); diff.push((on ? d / 1000 : 0) - (b === NO ? 0 : b / 1000)); }
    const s = cboStat(kept), dm = diff.length ? diff.reduce((a, v) => a + v, 0) / diff.length : 0;
    if (s.n < CB.bN || s.coins < CB.bCoins || !(s.m > 0) || !(s.cm > 0) || s.t == null || !(s.t >= refCrit(s.k - 1, top.length)) || !(dm > 0)) continue;
    if (!best || s.cm - s.se > best.sc) best = { x, s, dm, sc: s.cm - s.se };
  }
  return best;
}
const hkIds = fam => { try { return ygLoad().c.filter(c => c.key === `tk:${fam}` || c.key === 'tk').map(c => `${c.rule.key}${c.rule.op}${+c.rule.thr}`).filter(id => cboFltF(id)); } catch { return []; } };
// 한 판: 모은 줄 → 앞기간 고르기 → 뒷기간 한 번 → 모의 비교에 올림
export async function cboRound(total, { now = Date.now(), notes = null, sleep = () => Promise.resolve(), say = () => {}, s = cboLoad() } = {}) {
  const M = SM; SM = null; s.tryAt = now;
  const all = Object.values(M?.by || {}).flat();
  const stop = err => { s.err = err; cboSave(s, true, now); say(`🧪 유진 1,500가지 시험: ${err}`); return { ok: false, err }; };
  if (!M || !(total > 0) || M.coins.size < total * CB.cover || !all.length) return stop('봉을 덜 받아 내일 다시');
  let lo = Infinity, hi = -Infinity; for (const r of all) { if (r.a < lo) lo = r.a; if (r.a > hi) hi = r.a; }
  const split = Math.max(lo + CB.front * (hi - lo), s.used); // 전에 시험에 쓴 날은 다시 시험에 안 씀
  if (hi - split < CB.backDays * DAY || split - lo < CB.fDays * DAY) return stop('새 뒷기간이 짧아 내일 다시');
  const N = notes || (() => { try { return ylLog(); } catch { return []; } })();
  let f = 0, b = 0, nt = 0; const add = [];
  for (const id of BAR_IDS) {
    const rows = M.by[id] || []; if (!rows.length) continue; nt++;
    const fam = TECH_BY[id].fam, it = cboFront(rows.filter(r => r.a <= split - CB.gapMs), cboFilters(fam, N, hkIds(fam), split));
    let r = it.next(); while (!r.done) { await sleep(0); r = it.next(); }
    if (!r.value.length) continue; f++;
    const w = cboBack(rows.filter(x => x.a > split), r.value); if (!w) continue; b++;
    const E = CB_EXITS[w.x.e], c = cboFix({ ...E, f: w.x.f, at: now, fr: [w.x.n, r3(w.x.m)], bk: [w.s.n, r3(w.s.m), r2(w.s.t)] });
    if (!c || s.bad[`${id}|${c.id}`] || s.L[id]?.id === c.id) continue;
    if (s.c[id] && s.pr.some(p => p[2] === id && p[3] === s.c[id].id)) continue; // 비교 중인 것은 끝까지 (갈아타며 다시 뽑지 않음)
    s.c[id] = c; add.push(`${TECH_BY[id].ko}: ${cboKo(c)}`);
  }
  Object.assign(s, { at: now, rd: s.rd + 1, used: hi, err: '', last: { nt, nc: CB_EXITS.length * (CB.flt + 1), f, b } }); cboSave(s, true, now);
  say(`🧪 유진 1,500가지 시험 ${s.rd}번째: 기술 ${nt}개 · 앞기간 통과 ${f} → 뒷기간 통과 ${b}${add.length ? ` · 모의 비교 시작: ${add.slice(0, 3).join(' / ')}${add.length > 3 ? ` 외 ${add.length - 3}개` : ''}` : ' · 새로 올릴 것 없음 (운으로 보임 · 지금 규칙 그대로)'}`);
  return { ok: true, nt, f, b, add: add.length };
}

// ── 실시간 (techrun.js 가 부름)
export const cboLive = (cfg, id, s = cboLoad()) => (cboMode(cfg) === 'auto' && s.L[id]) || null;
export const cboK = (id, s = cboLoad()) => { const c = s.L[id]; if (!c) return 1; const L = s.lr.filter(r => r[2] === id && r[3] === c.id && r[0] * 60e3 >= c.at).slice(-CB.upN); return L.length >= CB.upN && L.reduce((a, r) => a + r[4], 0) > 0 ? 1 : CB.k0; };
// 산 순간 숫자 (과거 시험과 같은 함수·같은 봉: 신호 봉까지)
export function cboFeat(eng, R, x, now = Date.now()) {
  if (x.lf) return x.lf;
  const Sb = R.B?.[x.m]?.S; if (!Sb?.n) return null;
  let j = Sb.n - 1; const j0 = x.j0t ?? Math.floor(x.at / 60e3) + 1; while (j >= 0 && Sb.t[j] >= j0) j--; if (j < 30) return null;
  let btc = null; try { btc = eng?.deskBtc5?.(now) ?? null; } catch { btc = null; }
  return (x.lf = ylFeat(cut(Sb, j), x.e, { btc, now: j0 * 60e3 }));
}
// 안 살 조건에 걸렸나 · 숫자를 못 읽으면 안 삼 (증명한 규칙과 다르게 사지 않게)
export function cboSkip(c, f) { if (!c?.f) return ''; if (!f || (/^btc/.test(c.f) && f.btc == null)) return '산 순간 숫자를 못 읽음'; return hit(cboFltF(c.f), f) ? cboFltKo(c.f) : ''; }
// 모의 비교 줄 걸기: cur·lab = { plan, v } | null (안 삼)
export function cboQueue(R, q, now = Date.now()) {
  if (!R || !q?.m || !(q.e > 0) || (!q.cur && !q.lab)) return false;
  (R.cbq ||= []).push({ ...q, exp: now + (Math.max(+q.cur?.plan?.mm || 0, +q.lab?.plan?.mm || 0) + CB.expMin) * 60e3 });
  if (R.cbq.length > CB.q) R.cbq.splice(0, R.cbq.length - CB.q);
  return true;
}
export function cboResolve(R, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }, s = cboLoad()) {
  const keep = []; let n = 0;
  for (const q of R?.cbq || []) {
    if (s.c[q.id]?.id !== q.cid) continue; // 비교가 끝난 것
    const Sb = R.B?.[q.m]?.S; let done = false;
    if (Sb?.n) {
      let j = -1; for (let k = Sb.n - 1; k >= 0 && Sb.t[k] >= q.j0t; k--) if (Sb.t[k] === q.j0t) { j = k; break; }
      if (j >= 0) {
        const one = x => { if (!x) return 0; const r = tkSim(Sb, j, q.e, x.plan, x.v, cost); return r == null ? null : r.fill ? r3(r.d - (r.why === 'stop' && q.xs > 0 ? q.xs : 0)) : 0; };
        const a = one(q.cur), b = one(q.lab);
        if (a != null && b != null) { if (a || b) { s.pr.push([Math.round(q.a / 60e3), String(q.m).replace(/^KRW-/, ''), q.id, q.cid, a, b, q.lab ? 1 : 0]); n++; } done = true; }
      } else if (Sb.t[Sb.n - 1] > q.j0t) done = true; // 첫 봉 없음 → 버림
    }
    if (!done && now < q.exp) keep.push(q);
  }
  if (R) R.cbq = keep;
  if (n) cboSave(s, false, now);
  return n;
}
export function cboProof(id, s = cboLoad()) {
  const c = s.c[id], P = c ? s.pr.filter(p => p[2] === id && p[3] === c.id) : [], T = P.map(p => ({ d: p[5], m: p[1], a: p[0] * 60e3 }));
  const st = cboStat(T), lab = P.filter(p => p[6]).length, df = P.length ? P.reduce((a, p) => a + p[5] - p[4], 0) / P.length : null;
  return { n: P.length, lab, days: st.days, coins: st.coins, m: st.m == null ? null : r3(st.m), t: st.t == null ? null : r2(st.t), k: st.k, df: df == null ? null : r3(df), rows: P, ok: P.length >= CB.pN && lab >= CB.pLab && st.days >= CB.pDays && st.coins >= CB.pCoins && st.m > 0 && st.cm > 0 && st.t > CB.pT && df > 0 };
}
// 5분마다: 모의 비교 → 실전 · 못 하면 버림 · 실전이 나쁘면 예전으로
export function cboJudge(cfg, now = Date.now(), s = cboLoad(), say = null) {
  const md = cboMode(cfg), out = []; if (md === 'off') return out;
  const tell = t => { out.push(t); try { say?.(t); } catch { /* 말만 */ } };
  for (const id of Object.keys(s.L)) {
    const c = s.L[id], L = s.lr.filter(r => r[2] === id && r[3] === c.id && r[0] * 60e3 >= c.at).slice(-CB.revN); if (L.length < CB.revN) continue;
    const m = L.reduce((a, r) => a + r[4], 0) / L.length; if (!(m < 0)) continue;
    delete s.L[id]; s.bad[`${id}|${c.id}`] = now; tell(`🧪 유진 ${TECH_BY[id].ko}: 새 규칙 실전 최근 ${L.length}번 평균 ${r3(m)}% → 예전 규칙으로 되돌림`);
  }
  for (const id of Object.keys(s.c)) {
    const c = s.c[id], P = cboProof(id, s);
    if (md === 'auto' && P.ok && refOk(`cbo:${id}`, () => ({ rows: P.rows.map(p => ({ k: `cb|${id}|${p[1]}|${p[0]}`, m: p[1], at: p[0] * 60e3, v: p[5] })), n: P.n, t: P.t, df: P.k - 1 }), { ko: `🧪 ${TECH_BY[id].ko}`.slice(0, 24), now })) {
      s.L[id] = { ...c, at: now }; delete s.c[id];
      tell(`🧪 유진 ${TECH_BY[id].ko}: 새 규칙 증명됨 (모의 ${P.n}번 · 평균 +${P.m}% · t ${P.t} · 지금보다 +${P.df}%p) → 실전 크기 절반부터 · ${cboKo(c)}`);
    } else if (P.n >= CB.pMax && !P.ok || now - c.at > CB.pAge) {
      delete s.c[id]; s.bad[`${id}|${c.id}`] = now; tell(`🧪 유진 ${TECH_BY[id].ko}: 새 규칙 모의 비교 ${P.n}번으로 증명 못 함 → 버림 (지금 규칙 그대로)`);
    }
  }
  if (out.length) cboSave(s, true, now);
  return out;
}
// 판 거래 (tk.lb 로 산 것만)
export function cboClosed(pos, r, s = cboLoad()) {
  const id = pos?.tk?.lb; if (!id || !r || !fin(+r.d)) return false;
  s.lr.push([Math.round((+r.a || Date.now()) / 60e3), String(r.m), r.i, String(id), +r.d]); cboSave(s, true); return true;
}

// ── 화면 · 📋
export function cboView(cfg = {}, now = Date.now(), run = 0, s = cboLoad()) {
  const cs = Object.keys(s.c), cn = cs.reduce((a, id) => Math.max(a, s.pr.filter(p => p[2] === id && p[3] === s.c[id].id).length), 0);
  const l = cboMode(cfg) === 'auto' ? Object.entries(s.L).map(([id, c]) => { const L = s.lr.filter(r => r[2] === id && r[3] === c.id && r[0] * 60e3 >= c.at); return [TECH_BY[id].ko, cboK(id, s), L.length, L.length ? r3(L.reduce((a, r) => a + r[4], 0) / L.length) : null]; }) : [];
  return { md: cboMode(cfg), sv: srv() ? 1 : 0, rd: s.rd, at: Math.round(s.at / 60e3), run, ...s.last, c: cs.length, cn: Math.min(cn, CB.pN), l, e: s.err };
}
export function cboProg(cfg) {
  const s = cboLoad(), md = cboMode(cfg); if (md === 'off') return null;
  let b = null; for (const id of Object.keys(s.c)) { const p = cboProof(id, s); if (!b || p.n > b.n) b = p; }
  return { n: b ? Math.min(b.n, CB.pN) : 0, need: CB.pN, t: b?.t ?? null, tNeed: CB.pT, m: b?.m ?? null, mNeed: 0, noEta: 1 };
}
export const cboPhase = cfg => { const md = cboMode(cfg); return md === 'off' ? 'off' : md === 'auto' && Object.keys(cboLoad().L).length ? 'live' : 'shadow'; };
