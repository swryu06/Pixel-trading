// 🐘 v187 큰 코인 나눠 사기 (시완 SIM · 코드 · 그림자 AI 0원 · 그림자 → 증명 → 켬)
//  대표님 말씀: "큰 코인은 전용 전략으로 물타기처럼 해서 수익 최대화"
//  무엇: 🐘 큰 코인 4시간 길로 사는 것만 (스캘핑 코인은 절대 안 함) 한 번에 다 사지 않고 3번에 나눠 삼
//   계획 크기 S = 🐘 길이 한 번에 샀을 금액 (시험 기간 ×0.5 포함) · 합계는 절대 S 를 안 넘음
//   1차 = S × 50% (산 때) · 2차 = S × 25% (첫 값 × (1 − d1) 아래 · d1 = max(0.6%, 0.8 × 1시간 ATR%))
//   3차 = 나머지 S × 25% (첫 값 × (1 − d2) 아래 · d2 = max(1.0%, 1.3 × ATR%)) — 단 그 자리가 손절선 위일 때만
//   손절선은 한 번에 샀을 때 계획 그대로 (첫 값 기준 · 절대 안 내림) · 목표는 평균 값 × (1 + 목표%) · 본전도 평균 값 기준
//   더 사는 조건: 1시간 오름세(닫힌 1시간 봉 EMA20 > EMA50) 그대로 · BTC 15분 급락 아님 · 처음 150분 안 · 파는 중·손절 뒤 아님
//   오름세가 깨지면 더 안 삼 (팔기는 계획 그대로)
//  ⚠ 솔직히: 지금 🐘 계획 숫자(손절 max(0.8%, 1.2 × ATR))로는 d2 = max(1.0%, 1.3 × ATR) 가 늘 손절 폭보다 깊어서 3차는 안 삼 → 최대 S 의 75%
//  그림자 (짝 비교): 🐘 기록(bigLog) 줄마다 같은 5분 봉 되짚기로 '한 번에'(v186 net 그대로)와 '나눠서'(ns)를 같이 채점
//   나눠서: 봉 저가 ≤ 자리면 그 자리 값에 채움 (같은 봉에서 손절도 닿으면 손절 먼저 · 그 몫은 안 채움) · 몫마다 왕복 비용 · S 의 % (안 채운 몫은 0)
//  증명 (📋 더 사게 하는 장치 · fam · 칸 1): 살 수 있던 신호(ok4)만 · 닫힌 한국 날짜 · 묶음(같은 코인 60분)마다 (나눠서 − 한 번에) 의 날짜 평균
//   8일↑ · 묶음 20개↑ · 차이 평균 > 0 · 날짜 t ≥ riskCrit(B, barCrit, 1) (켜진 동안 켤 때 K) · 나눠서 평균도 > 0 · 새 날짜로 2번 연속
//   켠 뒤 처음 20일 시험 기간 (probFail · 짝 차이) · 증명 풀리면 닫음 (cut) · ⚙ 끔도 cut 남김 · 💽 큰 저장소를 못 연 동안·🪟 보기만은 날짜 안 닫음
//  실전: 🐘 길이 실전(pos.big4)이고 ⚙ bigDca 자동 + 증명됐을 때만 1차만 사고 pos.dca 에 계획을 적음 → 감시(5초·1.5초)가 2·3차를 진짜 주문 길로 삼
//   더 살 때마다 block() (현금·보유 수 두 번 안 셈·브레이커·BTC·보기만·빗썸 이상) · 실패하면 그 뒤로 안 삼 · pos.dca 없는 보유는 v186 그대로
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, storeIssue, roWatch } from './store.js';
import { riskCrit, heldCrit, famK, probFail, FAM } from './famcrit.js';
import { dayT, kstDay, barCrit } from './scorebar.js';
import { normCandles } from './ta.js';
import { barStart } from './upgate.js';
import { BIG, BIG_V, bigLog, bigState, bigMode, liveOpen, emaSeries, closedBars, bigBarsOf } from './biglane.js';
import { MIN_ORDER_KRW } from './risk.js';
import * as J from './journal.js';
import { noteFill } from './slippage.js'; // 🔬 v200 체결 기록

export const BIGDCA = Object.freeze({
  w: [0.5, 0.25, 0.25],                                   // 1차 · 2차 · 3차 (S 의 몫 · 합 1)
  d1Min: 0.6, d1Atr: 0.8, d2Min: 1.0, d2Atr: 1.3,         // 2차 · 3차 자리 (첫 값에서 −%)
  addMin: 150, trendFetchMin: 10, sayMin: 10,             // 더 사는 시간 · 1시간봉 직접 받기 간격 · 막힘 말 간격
  minDays: 8, minN: 20, looks: 2, hist: 30,               // 증명
});
export const DCA_V = 1;
export const DCA_MODES = ['auto', 'shadow', 'off'];
export const dcaMode = cfg => (DCA_MODES.includes(cfg?.bigDca) ? cfg.bigDca : 'auto');
export const DCA_KEY = 'bigDca';
const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const STEP = 5 * 60e3, HOUR = 60 * 60e3;

// ── ① 계획 (순수) ────────────────────────────────────────────────────────
// sl: 🐘 손절 % · atr: 1시간 ATR % (없으면 손절에서 되돌림: sl = max(0.8, 1.2 × ATR) 라 d1·d2 가 같게 나옴)
export function dcaLegs(sl, atr = null) {
  const s = fin(+sl) && +sl > 0 ? +sl : BIG.stopMin, a = fin(+atr) && +atr > 0 ? +atr : s / BIG.stopAtr;
  const d1 = r2(Math.max(BIGDCA.d1Min, BIGDCA.d1Atr * a)), d2 = r2(Math.max(BIGDCA.d2Min, BIGDCA.d2Atr * a));
  return { d1, d2, l2: d1 < s - 1e-9, l3: d2 < s - 1e-9 }; // 자리가 손절선 위일 때만 (손절선은 첫 값 기준 · 안 내림)
}
// 1차 금액 (순수): S = 한 번에 샀을 금액 → { S, k1, k2, d1, d2, l3 } · 2차가 손절선 아래거나 몫이 최소 주문(5,000원)보다 작으면 null (한 번에 삼)
export function dcaFirst(S, big4) {
  const s = Math.floor(+S || 0), g = dcaLegs(big4?.sl, big4?.atr), k1 = Math.floor(s * BIGDCA.w[0]), k2 = Math.floor(s * BIGDCA.w[1]);
  if (!g.l2 || k1 < MIN_ORDER_KRW || k2 < MIN_ORDER_KRW) return null;
  return { S: s, k1, k2, d1: g.d1, d2: g.d2, l3: g.l3 ? 1 : 0 };
}
// 산 뒤 pos.dca (순수): e0 = 1차 체결 값 · cost = 1차 금액
export function dcaInit(p, e0, cost, at = Date.now()) {
  const legs = BIGDCA.w.map((w, i) => (i === 0 ? { w, f: 1, krw: Math.round(cost), px: e0, at } : { w, d: i === 1 ? p.d1 : p.d2, f: 0, ...(i === 2 && !p.l3 ? { off: 1 } : {}) }));
  return { S: p.S, e0, d1: p.d1, d2: p.d2, legs, filled: 1, spent: Math.round(cost), until: at + BIGDCA.addMin * 60e3 };
}
// 지금 더 살 몫 (순수): { i, trig, krw } · 끝낼 때 { end } · 아직이면 null
export function dcaNext(pos, px, now = Date.now()) {
  const d = pos?.dca;
  if (!d || !pos.big4 || d.stop || !(px > 0) || !(d.e0 > 0)) return null;
  if (now >= d.until) return { end: 'time' };
  if (!(px > pos.stop)) return null; // 손절선 아래면 더 안 삼 (손절은 감시가)
  const i = d.legs.findIndex((l, j) => j > 0 && !l.f && !l.off);
  if (i < 0) return { end: 'done' };
  const L = d.legs[i], trig = d.e0 * (1 - L.d / 100);
  if (!(trig > pos.stop)) return { end: 'stop' };
  if (px > trig) return null;
  const krw = Math.floor(Math.min(d.S * L.w, d.S - (d.spent || 0)));
  return { i, trig, krw };
}
// 닫힌 1시간 봉 오름세 (EMA20 > EMA50) · 봉 모자라면 null
export function dcaTrendOk(c60) {
  if (!Array.isArray(c60) || c60.length < BIG.e2) return null;
  const cl = c60.map(b => +b.close), e20 = emaSeries(cl, BIG.e1).at(-1), e50 = emaSeries(cl, BIG.e2).at(-1);
  return fin(e20) && fin(e50) ? e20 > e50 : null;
}

// ── ② 짝 되짚기 (순수) ───────────────────────────────────────────────────
// e: bigLog 줄 { at, px, sl, tp, be, bt, atr, e20, e50, h60(마지막 닫힌 1시간 봉 시작) } · bars: 그 코인 5분봉 · btc: BTC 5분봉 (없으면 급락 검사 안 함)
//  replay4h 와 같은 순서 (들어간 봉은 손절만 · 시가 손절 · 저가 손절 먼저 · 목표 · 본전) + 손절·목표를 본 뒤에 그 봉 저가로 2·3차 (같은 봉 손절이면 안 채움)
//  오름세: 1시간 봉 종가(그 시간 마지막 5분봉 종가)로 EMA 를 이어 감 · 깨지면 그 뒤로 안 채움 · 봉이 비면 모름 → 안 채움
//  → { ns: S 의 % (비용 뺌), nl: 채운 몫 수, g } · 봉이 모자라면 null
export function replaySplit(e, bars, rt, bias = 0, btc = null, hold = BIG.holdMin) {
  if (!(e?.px > 0) || !Array.isArray(bars) || !fin(e.e20) || !fin(e.e50) || !fin(e.h60)) return null;
  const end = e.at + hold * 60e3, all = bars.filter(b => fin(barStart(b))).sort((a, b) => barStart(a) - barStart(b));
  const bs = all.filter(b => barStart(b) + STEP > e.at && barStart(b) < end);
  if (!bs.length || barStart(bs[0]) > e.at + 2 * STEP || barStart(bs.at(-1)) + STEP < end) return null;
  const sl = fin(e.sl) ? e.sl : BIG.stopMin, tp = fin(e.tp) ? e.tp : BIG.tgtMin, be = fin(e.be) ? e.be : BIG.be, bt = fin(e.bt) ? e.bt : 0;
  const g = dcaLegs(sl, e.atr), legs = [{ w: BIGDCA.w[0], d: 0, p: e.px }, { w: BIGDCA.w[1], d: g.d1, off: !g.l2 }, { w: BIGDCA.w[2], d: g.d2, off: !g.l3 }];
  let stop = e.px * (1 - sl / 100), moved = false, px = null, broke = false;
  const avg = () => { const f = legs.filter(l => l.p > 0), w = f.reduce((s, l) => s + l.w, 0); return f.reduce((s, l) => s + l.w * l.p, 0) / w; };
  // 1시간 EMA 이어 가기
  const k20 = 2 / (BIG.e1 + 1), k50 = 2 / (BIG.e2 + 1);
  let E20 = e.e20, E50 = e.e50, hEnd = e.h60 + 2 * HOUR;
  const hourClose = he => { let c = null; for (const b of all) { const s = barStart(b); if (s >= he - HOUR && s + STEP <= he) c = +b.close; } return c; };
  const trendAt = T => { while (hEnd <= T) { const c = hourClose(hEnd); if (!fin(c)) return null; E20 = c * k20 + E20 * (1 - k20); E50 = c * k50 + E50 * (1 - k50); hEnd += HOUR; } return E20 > E50; };
  const B = Array.isArray(btc) ? btc.filter(b => fin(barStart(b))).sort((a, b) => barStart(a) - barStart(b)) : null;
  const btcAt = T => { if (!B) return null; let c1 = null, c0 = null; for (const b of B) { const s = barStart(b) + STEP; if (s <= T) c1 = +b.close; if (s <= T - 15 * 60e3) c0 = +b.close; } return c1 > 0 && c0 > 0 ? (c1 / c0 - 1) * 100 : null; };
  for (const b of bs) {
    const first = barStart(b) <= e.at, a = avg(), tgt = a * (1 + tp / 100);
    if (!first && b.open <= stop) { px = b.open; break; }
    if (b.low <= stop) { px = stop; break; }
    if (!first && b.high >= tgt) { px = tgt; break; }
    if (!first && !moved && b.high >= a * (1 + be / 100) && a * (1 + bt / 100) > stop) { stop = a * (1 + bt / 100); moved = true; continue; } // 본전으로 올린 봉은 더 안 삼 (보수적)
    if (first || broke || moved || barStart(b) >= e.at + BIGDCA.addMin * 60e3) continue;
    const tr = trendAt(barStart(b));
    if (tr !== true) { broke = true; continue; }
    const bd = btcAt(barStart(b));
    if (fin(bd) && bd <= BIG.btcDrop) continue;
    for (const l of legs.slice(1)) { if (l.p || l.off) continue; const trig = e.px * (1 - l.d / 100); if (!(trig > stop) || b.low > trig) break; l.p = trig; }
  }
  if (px == null) px = bs.at(-1).close;
  const c = (fin(rt) ? rt : 0) + (fin(bias) ? bias : 0), f = legs.filter(l => l.p > 0);
  const gross = f.reduce((s, l) => s + l.w * (px / l.p - 1) * 100, 0), net = f.reduce((s, l) => s + l.w * ((px / l.p - 1) * 100 - c), 0);
  return { ns: r3(net), nl: f.length, g: r3(gross) };
}

// ── ③ 짝 날짜 · 증명 (순수) ──────────────────────────────────────────────
// 살 수 있던 신호(ok4)만 · 닫힌 한국 날짜 (그날 채점 대기가 있으면 멈춤) · 묶음: 같은 코인 60분 · 한국 날짜 안 넘음 → [{ d, xs: [차이], ss: [나눠서], os: [한 번에] }]
export function dcaPairs(log = []) {
  const open = {}, out = [];
  for (const e of [...(log || [])].filter(x => fin(x?.net) && fin(x?.ns) && fin(x.at)).sort((a, b) => a.at - b.at)) {
    const c = open[e.m];
    if (c && e.at - c.t < BIG.clusterMin * 60e3 && kstDay(e.at) === kstDay(c.t0)) { c.r.push(e); c.t = e.at; } else out.push(open[e.m] = { t0: e.at, t: e.at, m: e.m, r: [e] });
  }
  return out.map(c => ({ t0: c.t0, m: c.m, n: c.r.length, x: mean(c.r.map(e => e.ns - e.net)), s: mean(c.r.map(e => e.ns)), o: mean(c.r.map(e => e.net)) }));
}
export function dcaDays(log = [], now = Date.now()) {
  const L = (log || []).filter(e => fin(e?.at) && e.pv === BIG_V && e.ok4 !== 0), today = kstDay(now);
  const ds = [...new Set(L.map(e => kstDay(e.at)))].filter(d => d < today).sort(), ok = [];
  for (const d of ds) { if (L.some(e => kstDay(e.at) === d && e.net == null && !e.x)) break; ok.push(d); }
  const set = new Set(ok), by = new Map();
  for (const c of dcaPairs(L)) { const d = kstDay(c.t0); if (!set.has(d)) continue; if (!by.has(d)) by.set(d, { d, xs: [], ss: [], os: [] }); const o = by.get(d); o.xs.push(c.x); o.ss.push(c.s); o.os.push(c.o); }
  return ok.filter(d => by.has(d)).map(d => by.get(d));
}
export const dcaCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, barCrit, 1) : heldCrit(B, barCrit, 1, held));
export function dcaProof(days, from = null, held = undefined) {
  const R = (days || []).filter(x => x && typeof x.d === 'string' && Array.isArray(x.xs) && x.xs.length && (!from || x.d > from));
  const dm = R.map(x => mean(x.xs)), sm = R.map(x => mean(x.ss || [])).filter(fin), om = R.map(x => mean(x.os || [])).filter(fin), n = R.reduce((a, x) => a + x.xs.length, 0);
  const T = dayT(dm), crit = r2(dcaCrit(T.B, held)), sM = sm.length ? mean(sm) : null, enough = T.B >= BIGDCA.minDays && n >= BIGDCA.minN;
  return { D: R.length, B: T.B, n, mean: r3(T.m), t: r2(T.t), crit, sM: r3(sM), oM: r3(om.length ? mean(om) : null), enough, ok: enough && T.m > 0 && T.t != null && T.t >= crit && sM != null && sM > 0 };
}
export function dcaSync(s, mode, ld) {
  if (!s?.open) return false;
  if (mode === 'auto' && s.mode !== 'auto') { Object.assign(s, { mode: 'auto', ...(ld ? { from: ld } : {}) }); return true; } // 그림자에서 자동으로 → 그날부터 시험 기간
  if (mode !== 'auto' && s.mode !== mode) { s.mode = mode; return true; }
  return false;
}
// 하루 한 번 (새 닫힌 날짜): 2번 연속 → 열림 · 열린 동안 증명 풀림 → 닫음 · 시험 기간(켠 뒤 처음 20일) 짝 차이 평균 + 아님 → 닫음
export function dcaStep(s0, days, now = Date.now(), mode = 'auto') {
  const s = { open: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = days?.length ? days.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  dcaSync(s, mode, ld);
  const T = dcaProof(days, s.cut || null, s.open ? (s.k ?? null) : undefined);
  s.look = { day: kstDay(now), D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, sM: T.sM, oM: T.oM, ok: !!T.ok };
  let change = null;
  if (!s.open) {
    s.up = T.ok ? Math.min(BIGDCA.looks, (s.up || 0) + 1) : 0;
    if (s.up >= BIGDCA.looks && refOk('bigDca', refDay(T), { ko: '🐘 큰 코인 나눠 사기', now })) change = { kind: 'open', D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, sM: T.sM };
  } else {
    const after = (days || []).filter(x => (!s.from || x.d > s.from) && x.xs?.length), W = dcaProof(after.slice(0, FAM.probMax), null, s.k ?? null);
    s.look.pB = W.D; s.look.pM = W.mean;
    if (!T.ok) change = { kind: 'close', why: 'proof', D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, sM: T.sM };
    else if (probFail(W.D, W.mean)) change = { kind: 'close', why: 'probation', D: W.D, n: W.n, m: W.mean };
  }
  if (change?.kind === 'open') Object.assign(s, { open: true, up: 0, from: ld, at: now, mode, k: famK() });
  else if (change?.kind === 'close') Object.assign(s, { open: false, up: 0, from: ld, cut: ld, at: now, k: null });
  return { s, change };
}
export const dcaState = () => { try { const s = load(DCA_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 10분마다: ⚙ 끔 → 열림·증명 지움 (cut 남김) · 💽 큰 저장소를 못 연 동안·🪟 보기만 → 쉼
export function dcaProofTick(cfg, now = Date.now(), { log = null } = {}) {
  const mode = dcaMode(cfg), st = dcaState();
  if (mode === 'off') { if (st.g?.open || st.g?.up) { st.g = st.g?.cut ? { cut: st.g.cut } : {}; save(DCA_KEY, st); } return null; }
  if (!log && (storeIssue.bigHold || storeIssue.bad?.bigLog || roWatch())) return null;
  const days = dcaDays(log || bigLog(), now);
  let changed = false;
  if (st.g?.open && dcaSync(st.g, mode, st.g.seen || null)) changed = true;
  if (st.pv !== DCA_V) { if (st.pv != null) st.g = st.g?.cut ? { cut: st.g.cut } : {}; st.pv = DCA_V; changed = true; }
  const { s, change } = dcaStep(st.g, days, now, mode), changes = [];
  if (s.seen !== st.g?.seen || change) { st.g = s; changed = true; }
  if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: kstDay(now), ...change, mode }, ...(st.hist || [])].slice(0, BIGDCA.hist); }
  if (changed) save(DCA_KEY, st);
  return { changes };
}

// ── ④ 글 · 카드 ──────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const pc = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const scl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
export function dcaText(c) {
  const sh = c.mode && c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : '';
  if (c.kind === 'open') return `🐘 큰 코인 나눠 사기 켬${sh}: ${c.B}일간 묶음 ${c.n}개 · 나눠서가 한 번에보다 평균 ${pc(c.m)} (t ${sgn(c.t)} ≥ ${c.crit}) · 나눠서 평균 ${pc(c.sM)} → 🐘 로 살 때 반만 먼저 사고 내리면 나눠 더 사요 (합계는 한 번에 금액 이하)`;
  return `🐘 큰 코인 나눠 사기 끔${sh}: ${c.why === 'probation' ? `켠 뒤 ${c.D}일 차이 평균 ${pc(c.m)} (+ 가 아님)` : `증명 풀림 (${c.B ?? '—'}일 · 차이 ${pc(c.m)} · t ${sgn(c.t)} / ${c.crit})`} → 한 번에 사기 (그 뒤 날짜로만 다시)`;
}
// 짝 비교 (살 수 있던 신호 · 둘 다 채점된 줄)
export function dcaStats(log = bigLog()) {
  const R = (log || []).filter(e => fin(e?.net) && fin(e?.ns) && e.ok4 !== 0 && e.pv === BIG_V), side = k => { const xs = R.map(e => e[k]); return { m: xs.length ? r2(mean(xs)) : null, win: xs.length ? Math.round(xs.filter(x => x > 0).length / xs.length * 100) : null, worst: xs.length ? r2(Math.min(...xs)) : null }; };
  const nl = [1, 2, 3].map(k => R.filter(e => e.nl === k).length);
  return { n: R.length, one: side('net'), split: side('ns'), diff: R.length ? r2(mean(R.map(e => e.ns - e.net))) : null, nl };
}
export function dcaStateKo(cfg, g = dcaState().g) {
  const mode = dcaMode(cfg);
  if (mode === 'off') return '⚙ 끔';
  if (g?.open) return mode === 'auto' ? '✓ 켜짐' : '✓ 증명됨 · 그림자만(⚙)';
  return '👻 그림자';
}
export function dcaCard({ cfg = {}, log = bigLog() } = {}) {
  const mode = dcaMode(cfg), g = dcaState().g || {}, l = g.look || {}, s = dcaStats(log);
  const state = mode === 'off' ? '⚙ 나눠 사기 꺼짐: 🐘 은 한 번에 사요'
    : g.open ? (mode === 'auto' ? '✓ 증명됨: 🐘 로 살 때 반만 먼저 사고, 내리면 나눠 더 사요 (🐘 길이 실전일 때만)' : '✓ 증명됐지만 ⚙ 그림자만: 한 번에 사요')
      : '기록만 (그림자): 증명 전엔 한 번에 사요';
  const cell = (t, o) => `<div><span>${t}</span><b class="${scl(o.m)}">${pc(o.m)}</b><span>승률 ${o.win ?? '—'}% · 최악 ${pc(o.worst)}</span></div>`;
  const grid = `<div class="grid3">${cell('한 번에', s.one)}${cell('나눠서', s.split)}<div><span>차이 (나눠서 − 한 번에)</span><b class="${scl(s.diff)}">${pc(s.diff)}</b><span>날짜 ${l.B ?? 0}/${BIGDCA.minDays} · 묶음 ${l.n ?? 0}/${BIGDCA.minN} · t ${l.t ?? '—'}/${l.crit ?? '—'}</span></div></div>`;
  const looks = g.open ? '' : ` · 연속 통과 ${g.up || 0}/${BIGDCA.looks}${g.cut ? ` · ${g.cut} 뒤 날짜로 다시 증명` : ''}`;
  const why = `나눠 사기: 반(50%) 먼저 · −${BIGDCA.d1Min}%↓ 에서 25% · −${BIGDCA.d2Min}%↓ 에서 25% (손절선 위일 때만 · 지금 계획은 3차가 손절선 아래라 최대 75%). 합계는 한 번에 금액을 안 넘어요. 계속 내리는 날엔 다 사고 손절돼요. 한 번에보다 낫다고 증명될 때만 써요.`;
  return `<h3 class="sub">🐘 나눠 사기 (한 번에 vs 나눠서)</h3>${grid}<p class="note">${esc(state)} · 비교 ${s.n}건 (2차까지 ${s.nl[1]}건 · 3차까지 ${s.nl[2]}건)${looks}<br>${esc(why)}</p>`;
}
// 보유 카드 한 줄: '🐘 나눠 사기 2/3 · 평균 …원'
export const dcaHoldKo = p => (p?.dca ? ` · 🐘 나눠 사기 ${p.dca.filled || 1}/3 · 평균 ${Math.round(p.entry).toLocaleString()}원${p.dca.stop && p.dca.stop !== 'done' ? ' (더 안 삼)' : ''}` : '');

// ── ⑤ 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 ──
const END_KO = { time: '150분 지남', done: '다 삼', stop: '자리가 손절선 아래', trend: '1시간 오름세가 깨짐', fail: '주문 실패', cash: '현금·한도 모자람', gone: '나눠 사기가 꺼짐', exit: '파는 중', gap: '꺼진 동안 손절선 아래' };
export const methods = {
  // 🐘 나눠 사기가 실전인가: 🐘 길 실전 + ⚙ bigDca 자동 + 증명
  dcaLive() { try { return liveOpen(dcaMode(this.cfg), dcaState().g) && !!this.bigLive?.(); } catch { return false; } },
  dcaProofNow(now = Date.now()) {
    let r = null;
    try { r = dcaProofTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = dcaText(c); if (c.mode === 'auto') this.ui.say('SIM', t); else this.log(t, 'SIM'); }
    return r;
  },
  // propose: 🐘 길 몫 · 실전일 때 1차 금액 (아니면 null → 한 번에)
  dcaPlanBuy(S, big4) { try { return this.cfg.mode !== 'hand' && this.dcaLive() ? dcaFirst(S, big4) : null; } catch { return null; } },
  // 채점: 같은 5분 봉으로 나눠서도 (BTC 5분 봉 한 번 더 · BTC 면 같은 봉)
  async dcaScore(e, bars, rt, bias, to, now = Date.now()) {
    try {
      if (!fin(e?.e20) || dcaMode(this.cfg) === 'off') return null;
      let bb = e.m === 'KRW-BTC' ? bars : null;
      if (!bb) { try { this.bigReq?.(1, now); bb = normCandles(await this.api.candles('KRW-BTC', 5, BIG.n5, to)); } catch { bb = null; } }
      const r = replaySplit(e, bars, rt, bias, bb);
      return r ? { ns: r.ns, nl: r.nl } : null;
    } catch { return null; }
  },
  // 닫힌 1시간 봉 오름세 (스캔 봉 · 없으면 코인마다 10분에 한 번 직접) → true / false / null(모름)
  async dcaTrend(m, now = Date.now()) {
    const b = bigBarsOf(m);
    if (b && now - b.at <= BIG.freshMin * 60e3) return dcaTrendOk(closedBars(b.c60, 60, b.at));
    const c = (this.dcaC60 ||= {})[m];
    if (c?.c60 && now - c.at <= BIG.freshMin * 60e3) return dcaTrendOk(closedBars(c.c60, 60, c.at));
    if (now - (c?.try || 0) < BIGDCA.trendFetchMin * 60e3) return null;
    this.dcaC60[m] = { ...(c || {}), try: now };
    try { this.bigReq?.(1, now); const c60 = normCandles(await this.api.candles(m, 60, BIG.n60)); this.dcaC60[m] = { at: now, try: now, c60 }; return dcaTrendOk(closedBars(c60, 60, now)); } catch { return null; }
  },
  dcaEnd(pos, why) { if (pos?.dca && !pos.dca.stop) { pos.dca.stop = why; this.save(); if (why !== 'done' && why !== 'time') this.log(`🐘 ${pos.name} 나눠 사기 그만: ${END_KO[why] || why} (팔기는 계획 그대로)`, 'SIM'); } },
  // 감시 (5초 점검 · 1.5초 빠른 감시 · 실시간 시세): 자리에 왔으면 더 사기 시작 (기다리지 않음 · 코인마다 한 번에 하나)
  dcaWatch(pos, px, now = Date.now()) {
    try {
      if (!pos?.dca || pos.dca.stop || pos.mode === 'hand' || roWatch() || this.roOn) return null;
      const busy = (this.dcaBusy ||= new Set());
      if (busy.has(pos.id) || this.closing?.has(pos.id) || this.sellBusy?.has(pos.id) || pos.sellAgain || pos.adding || this.st?.pending?.market === pos.market) return null; // 🔧 v188 검사: 이 코인 ➕ 결재·주문 중이면 기다림
      const nx = dcaNext(pos, px, now);
      if (!nx) return null;
      if (nx.end) { this.dcaEnd(pos, nx.end); return null; }
      busy.add(pos.id);
      return this.buyLock(() => this.dcaAddNow(pos, nx, now)).catch(e => this.log(`🐘 나눠 사기 오류: ${e?.message || e}`, 'SIM')).finally(() => busy.delete(pos.id));
    } catch { return null; }
  },
  dcaSay(pos, why, now = Date.now()) { const s = (this.dcaSaid ||= {}), k = pos.id; if (s[k]?.why === why && now - s[k].at < BIGDCA.sayMin * 60e3) return; s[k] = { why, at: now }; this.ui.say('GUARD', `🐘 ${pos.name} 나눠 사기 ${why}`); },
  async dcaAddNow(pos, nx, now = Date.now()) {
    if (S_ro(this) || this.addBlocked(pos) || pos.sellAgain || pos.dca?.stop) return null;
    if (!this.dcaLive()) { this.dcaEnd(pos, 'gone'); return null; }
    const tr = await this.dcaTrend(pos.market, now);
    if (tr === false) { this.dcaEnd(pos, 'trend'); return null; }
    if (tr !== true) return null; // 모름 → 다음에 다시
    const btc = this.btc15?.(now);
    if (fin(btc) && btc <= BIG.btcDrop) { this.dcaSay(pos, `잠시 쉼: BTC 15분 ${btc}%`, now); return null; }
    if ((this.fastIn && !(await this.fastDone?.())) || (this.csIn && !(await this.csDone?.())) || (this.codeIn && !(await this.codeDone?.()))) return null; // ⚡ v205 차트 신호 주문도 기다림 · 🔀 📐📢📦🔁🆕 코드 매수(codeIn)도
    const blk = this.block(this.ph(), pos.market, pos, true); // 같은 보유 (보유 수·하루 매수 횟수 두 번 안 셈)
    if (blk) { this.dcaSay(pos, `막힘: ${blk}`, now); return null; }
    const cash = await this.broker.cashKRW(this.st), room = Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100 - (this.liveOf?.(pos) || pos).cost); // 🔧 v188 검사: 지금 보유 금액으로
    const px = this.prices[pos.market] > 0 ? this.prices[pos.market] : null;
    const d = pos.dca, nx2 = px ? dcaNext(pos, px, Date.now()) : null; // 기다리는 사이 값이 바뀌었으면 다시 봄 (손절선 아래 · 자리 위 → 안 삼)
    if (S_ro(this) || this.addBlocked(pos) || pos.sellAgain || pos.adding || this.st?.pending?.market === pos.market || !d || d.stop || !nx2 || nx2.end || nx2.i !== nx.i) { if (nx2?.end) this.dcaEnd(pos, nx2.end); return null; }
    const krw = Math.floor(Math.min(nx2.krw, room, cash * 0.995));
    if (krw < MIN_ORDER_KRW) { this.dcaEnd(pos, 'cash'); return null; }
    this.breaker.recordToolUse('FIRM', 'order', { market: pos.market, side: 'bid' });
    const tp = pos.big4?.tp ?? BIG.tgtMin, stopPct = (1 - pos.stop / px) * 100, leg = nx2.i + 1;
    pos.adding = true; // 사는 동안 손절이 나면 일부만 팔지 않고, 다 산 뒤 전부 팖
    try {
      const f = await this.broker.buy(this.st, pos.market, krw, px, { posId: pos.id, stopPct, targetPct: tp, scalp: !!pos.scalp, name: pos.name, ...(pos.via ? { via: pos.via } : {}) });
      delete pos.adding;
      noteFill(pos.market, 'buy', px, f); // 🔬 v200
      const cur = this.liveOf(pos);
      if (!cur) { this.orphanBuy(pos, f, stopPct, tp); return null; }
      const qty = cur.qty + f.qty, entry = (cur.entry * cur.qty + f.avg * f.qty) / qty, cd = cur.dca || d;
      cd.legs[nx2.i] = { ...cd.legs[nx2.i], f: 1, krw: Math.round(f.cost), px: f.avg, at: Date.now() };
      cd.filled = cd.legs.filter(l => l.f).length; cd.spent = Math.round((cd.spent || 0) + f.cost);
      Object.assign(cur, { qty, entry, cost: cur.cost + f.cost, origCost: (cur.origCost || cur.cost) + f.cost, origQty: (cur.origQty || cur.qty) + f.qty, target: entry * (1 + tp / 100), dca: cd }); // 손절선 그대로 (첫 값 기준) · 목표·본전은 평균으로
      this.save();
      this.ui.say('BLITZ', `🐘 나눠 사기 ${leg}차 · 평균 ${Math.round(entry).toLocaleString()}원 · ${cur.name} ${Math.round(f.cost).toLocaleString()}원 더 (합계 ${cd.spent.toLocaleString()} / 계획 ${cd.S.toLocaleString()}원) · 손절선 ${Math.round(cur.stop).toLocaleString()} 그대로 · 목표 ${Math.round(cur.target).toLocaleString()}`);
      this.ui.fx?.('buy');
      return f;
    } catch (e) { if (e?.bookSkip) { this.dcaSay(pos, `쉼: ${e.message}`); return null; } /* 📖 v200 넓은 호가 → 이번만 안 삼 (나눠 사기는 계속) */ this.dcaEnd(pos, 'fail'); this.ui.say('GUARD', `🐘 나눠 사기 ${leg}차 실패 → 더 안 삼: ${this.fail ? this.fail(e).message : e?.message}`); return null; }
    finally { delete pos.adding; }
  },
};
const S_ro = eng => roWatch() || !!eng.roOn;
