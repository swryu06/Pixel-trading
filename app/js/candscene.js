// 🔎 v228.x 후보 고르기 고침 (⚙ candFix) · 🛡 시완 장면 예측 거꾸로 구간 막기 (⚙ sceneGuard)
//  🛡 장면 막기 (⚙ sceneGuard 'live' 기본 · 'off'):
//   채점 끝난 장면 예측 줄(simcal anNet · 비용 뺀 60분 '규칙대로 팔았으면' · 끝난 줄만 → 엿보기 없음)을 예측 승률 칸(AN_CAL)마다 봄
//   칸 건수 ≥ 10 이고 (실제 평균 < 0 또는 실제 승률 < 예측 − 15%p) → 그 칸 예측은 점수·순위·확신·크기를 올리지 못함
//   (가점만 막음 · 감점은 그대로: 순위 knnTie ≤ 0 · 점수판 장면 ≤ 0 · 서진 찬성 근거 아님 · 즉시 회의 장면 길 안 엶 · 정찰 자리 기대값 안 씀 · AI 자료엔 '장면 예측 이 구간 안 맞음')
//   뚜렷이 거꾸로 (칸 건수 ≥ 30 · 그 아래 예측 칸들보다 실제 평균이 낮음 Welch t < −2) → 순위에만 작은 감점 (−0.2 · 끝)
//   막힘이 없으면 예전 그대로 (자료 모양·AI 글 안 바뀜)
//  🔎 후보 고치기 (⚙ candFix 'auto' 기본 · 'shadow' 기록만 · 'off' 끔): 깊게 본 코인 순위에
//   ① 박스 돌파 가점 (10 + 거래대금 배수)은 3일 돌파 성적(boStats)이 30건↑ · 비용 빼고 평균 + 일 때만 · 아니면 +0.5
//   ② 이미 오른 코인 감점 (받은 5분봉 · 요청 0 · 🚪 회의 문턱과 같은 기준): 30분 +1%↑ −1 · 1시간 평균가 +0.8%↑ −0.5 · 5분 RSI ≥ 68 −0.5 (합 −1.5 까지)
//   스캔마다 고친 순위 상위(ca)와 예전 순위 상위(cb)를 시완 채점 줄에 남김 → 같은 스캔 안에서 '고친 쪽만 고른 코인' − '예전 쪽만 고른 코인' 30분 뒤 (비용 뺌)
//   그림자 → 40스캔↑ 평균 + · t > 1 또는 48시간 지나 25스캔↑ 평균 + → 실전 · 실전 뒤 최근 40스캔(20↑) 평균 < 0 → 그림자로 (그 뒤 줄만 다시 셈)
//  🔎 v228.x 실전 (⚙ candFix 'live' 기본 · 대표님 결정 1 · 예전 'auto' 는 한 번 'live' 로): 증명 기다리지 않고 고친 순위로 고름
//   같은 스캔 그림자 비교(고친 쪽만 − 예전 쪽만 30분 · 비용 뺌)는 계속 · 실전 뒤 최근 40스캔(20↑) 평균 < 0 → 그림자로 (콘솔 한 줄) → 다시 증명되면 실전
//  📊 고른 이유별 성적 (7일): 회의 후보를 고른 이유(📦 돌파 · 🎯 부름 · 🎲 시완 · 💪 강함 …)마다 같은 스캔 안 고른 코인보다 30분 뒤 (비용 뺌) 얼마나 나았나
//  가벼운 모듈 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 새 요청·새 시계 없음 · 서버 → 폰 1.5KB 안
import { load, save } from './store.js';
import { simcal, AN_CAL, pickWhy } from './journal.js';
import { welchT, GATE } from './meetgate.js';
import { scBrief } from './sigcand.js'; // 🎯 v228.x 신호 후보 (🎲 카드 한 줄)

const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
export const stat = xs => { const n = xs.length; if (!n) return { n: 0, m: null, t: null }; const m = mean(xs), sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0; return { n, m: r3(m), t: sd > 0 ? r2(m / (sd / Math.sqrt(n))) : m > 0 ? 99 : m < 0 ? -99 : 0 }; };

// ── 🛡 장면 예측 거꾸로 구간 막기 ─────────────────────────────────────
export const SG = Object.freeze({ minN: 10, gapPct: 15, invN: 30, invT: -2, pen: 0.2, memoMs: 10 * 60e3 });
export const SG_TXT = '장면 예측 이 구간 안 맞음';
export const sgMode = cfg => (cfg?.sceneGuard === 'off' ? 'off' : 'live');
let sgMemo = null;
// 칸마다 { band, a, b, n, pred, real, avg, blk(막음), inv(뚜렷이 거꾸로), t }
export function sgBands(list = null, now = Date.now()) {
  if (!list && sgMemo && now - sgMemo.at < SG.memoMs && sgMemo.at <= now) return sgMemo.v;
  let v;
  try {
    const x = (list || simcal()).filter(r => fin(r?.anNet) && fin(r?.anP)).slice(-AN_CAL.last);
    const bands = AN_CAL.bands.map(([a, b]) => {
      const g = x.filter(r => r.anP >= a && r.anP < b), vals = g.map(r => r.anNet), n = g.length;
      const pred = n ? mean(g.map(r => r.anP)) : null, real = n ? g.filter(r => r.anNet > 0).length / n * 100 : null, avg = n ? mean(vals) : null;
      const blk = n >= SG.minN && (avg < 0 || real < pred - SG.gapPct);
      const lower = x.filter(r => r.anP < a).map(r => r.anNet), t = n >= SG.invN && lower.length >= SG.invN ? welchT(vals, lower) : null;
      return { band: `${a}~${Math.min(b, 100)}%`, a, b, n, pred: n ? Math.round(pred) : null, real: n ? Math.round(real) : null, avg: r3(avg), blk: !!blk, inv: !!(blk && t != null && t < SG.invT), t };
    });
    v = { n: x.length, bands };
  } catch { v = { n: 0, bands: [] }; }
  if (!list) sgMemo = { at: now, v };
  return v;
}
export const _sgReset = () => { sgMemo = null; };
// 이 예측(knn)이 막힌 칸에 있나 → { b: 칸, inv: 1|0 } · 아니면 null (새 장면 예측 v2 는 따로 증명돼서 안 봄)
export function sgOf(knn, cfg, G = null) {
  try {
    if (sgMode(cfg) === 'off' || !knn?.n || knn.v2 || !fin(knn.pWin)) return null;
    const bs = (G || sgBands()).bands || [], b = bs.find(x => knn.pWin >= x.a && knn.pWin < x.b);
    return b?.blk ? { b: b.band, inv: b.inv ? 1 : 0 } : null;
  } catch { return null; }
}
// 장면 예측에 꼬리표 (gd) 붙이기 · 막힘 아니면 그대로 (같은 객체)
export const sgMark = (knn, cfg, G = null) => { const g = sgOf(knn, cfg, G); return g ? { ...knn, gd: g } : knn; };
// 순위 장면 점수: 막힌 칸이면 가점만 0 (감점은 그대로 · 뚜렷이 거꾸로면 −0.2 까지) · 아니면 예전 값
//  막기는 '올리지 못함'만: 낮은 칸(예: 0~40%) 의 − 예측을 0 으로 올려 그 코인을 앞당기면 안 됨
export const sgTie = (knn, base) => (knn?.gd ? Math.min(fin(base) ? base : 0, knn.gd.inv ? -SG.pen : 0) : base);
// 📈 v228.x 장면 신호 (siwanup 장면 기대 수익 예측이 실전이면 그 값 · 아니면 예전 '보정 평균 − 기준선')
export const kEdge = k => (k?.eL && fin(k.ep) ? k.ep : k ? (k.calN ? k.evCal : k.ev) - k.baseEv : NaN);
// 막힌 칸 예측을 숨길까: 예측이 + 쪽(기준선보다 나음)일 때만 · − 예측은 그대로 보여 줌 (AI 자료·직원 숫자 · 안 바뀌면 해시도 그대로)
export const sgHide = k => { if (!k?.gd) return false; const e = kEdge(k); return !(fin(e) && e <= 0); };
// 📈 v228.x 예전 승률·평균(ev − 기준선)을 쓰는 곳: 승률 칸 막기(gd · 📈 실전이면 gw 로 옮겨 둠) 그대로 · 실전 아니면 sgHide 와 같음
export const sgOld = k => !!(k?.gd || k?.gw);
export const sgHideW = k => { if (!sgOld(k)) return false; const e = (k.calN ? k.evCal : k.ev) - k.baseEv; return !(fin(e) && e <= 0); };
// 막힌 칸 이어 붙이기: '40~60%'
export function sgLine(G = sgBands()) {
  const out = []; let cur = null;
  for (const b of (G?.bands || [])) { if (b.blk) { if (cur && cur.b === b.a) cur.b = Math.min(b.b, 100); else { cur = { a: b.a, b: Math.min(b.b, 100) }; out.push(cur); } } else cur = null; }
  return out.map(x => `${x.a}~${x.b}%`).join(' · ');
}

// ── 🔎 후보 고르기 고침 ─────────────────────────────────────────────
export const CF = Object.freeze({ st: 'candFixSt', boN: 30, boBonus: 0.5, r30: GATE.ret30Max, vw: GATE.vwapMax, rsi: GATE.rsiMax, pR: -1, pV: -0.5, pS: -0.5, pMax: -1.5,
  proofN: 40, proofT: 1, fastMs: 48 * 3600e3, fastN: 25, revN: 40, revMin: 20, rtDef: 0.2, days: 7, monMin: 10, memoMs: 10 * 60e3, sumMs: 30e3, slimMax: 1500 });
export const CF_MODES = Object.freeze(['live', 'auto', 'shadow', 'off']);
export const cfMode = cfg => (CF_MODES.includes(cfg?.candFix) ? cfg.candFix : 'live');
export function cfState() { try { const s = load(CF.st, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } }
const putSt = s => { try { save(CF.st, s); } catch { /* 기록만 */ } return s; };
// 'live': 되돌림(lvOff) 전까지 실전 · 'auto': 증명(on) 뒤 실전
export const cfLive = (cfg, st = cfState()) => { const m = cfMode(cfg); return m === 'live' ? !st.lvOff : m === 'auto' && st.on === true; };
// 지금 단계가 시작된 때 (비교 줄을 이때부터 셈)
export const cfFrom = (cfg, st = cfState()) => { const m = cfMode(cfg); if (m === 'live') return +(st.lvOff || st.lvAt) || 0; return +(st.on ? st.at : st.from) || 0; };
export const cfPhase = (cfg, st = cfState()) => (cfMode(cfg) === 'off' ? 'off' : cfLive(cfg, st) ? 'live' : 'shadow');
export const boGood = st => !!(st && st.n >= CF.boN && st.avg > 0);
// 5분봉 RSI 14 (Wilder)
export function rsi14(cl) {
  if (!Array.isArray(cl) || cl.length < 15) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= 14; i++) { const d = cl[i] - cl[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= 14; l /= 14;
  for (let i = 15; i < cl.length; i++) { const d = cl[i] - cl[i - 1]; g = (g * 13 + Math.max(0, d)) / 14; l = (l * 13 + Math.max(0, -d)) / 14; }
  return l > 0 ? r2(100 - 100 / (1 + g / l)) : g > 0 ? 100 : 50;
}
// 이미 오른 정도 (받은 5분봉 · 마지막 봉은 진행 중 = 지금 가격): { r30, vw, rsi }
export function extOf(c5) {
  if (!Array.isArray(c5) || c5.length < 8) return null;
  const px = c5.at(-1)?.close, p30 = c5.at(-7)?.close;
  const w = c5.slice(-12), vol = w.reduce((s, b) => s + (+b.volume || 0), 0), val = w.reduce((s, b) => s + (fin(+b.value) && +b.value > 0 ? +b.value : (+b.volume || 0) * ((b.high + b.low + b.close) / 3)), 0);
  const vwap = vol > 0 ? val / vol : null;
  return { r30: px > 0 && p30 > 0 ? r3((px / p30 - 1) * 100) : null, vw: px > 0 && vwap > 0 ? r3((px / vwap - 1) * 100) : null, rsi: rsi14(c5.slice(-60).map(b => +b.close).filter(v => v > 0)) };
}
export function extPen(e) {
  if (!e) return 0;
  const p = (fin(e.r30) && e.r30 > CF.r30 ? CF.pR : 0) + (fin(e.vw) && e.vw > CF.vw ? CF.pV : 0) + (fin(e.rsi) && e.rsi >= CF.rsi ? CF.pS : 0);
  return Math.max(CF.pMax, p);
}
// 순위 고침 (≤ 0): 돌파 가점 줄이기 + 이미 오른 감점
export function cfDelta(s, boStats) {
  try {
    const bo = s?.sim?.breakout, boX = bo && !bo.late ? (10 + (+bo.volX || 0)) : 0;
    const dBo = boX && !boGood(boStats) ? -(boX - CF.boBonus) : 0;
    return r3(dBo + extPen(extOf(s?.c5))) || 0;
  } catch { return 0; }
}
// 스캔마다 (market.js): 예전 순위 rank0 · 고친 순위 rank0 + cfDelta → 상위 N 에 cb · ca 꼬리표 · 실전이면 고친 순위로 정렬
export function cfRank(scored, rank0, boStats, cfg, N) {
  const mode = cfMode(cfg);
  if (mode === 'off' || !Array.isArray(scored) || !scored.length) return { live: false, rank: rank0 };
  const d = new Map(scored.map(s => [s, cfDelta(s, boStats)])), rank1 = s => rank0(s) + (d.get(s) || 0);
  try {
    const top = f => scored.slice().sort((a, b) => f(b) - f(a)).slice(0, Math.max(1, N | 0));
    for (const s of top(rank0)) if (s.sim) s.sim.cb = 1;
    for (const s of top(rank1)) if (s.sim) s.sim.ca = 1;
  } catch { /* 꼬리표만 */ }
  const live = cfLive(cfg);
  return { live, rank: live ? rank1 : rank0 };
}
const netOf = r => (fin(r?.ret30) ? r.ret30 - (fin(r.rt) ? r.rt : CF.rtDef) : null);
// 같은 스캔: 고친 쪽만 고른 코인 평균 − 예전 쪽만 고른 코인 평균 (30분 뒤 · 비용 뺌)
export function cfDiffs(rows = simcal()) {
  const by = new Map();
  for (const r of rows || []) { if (!r || r.expired || !(r.ca || r.cb) || (r.ca && r.cb)) continue; const v = netOf(r); if (v == null) continue; const k = String(r.at); if (!by.has(k)) by.set(k, [[], []]); by.get(k)[r.ca ? 0 : 1].push(v); }
  const out = [];
  for (const [at, [a, b]] of by) if (a.length && b.length) out.push({ at: Date.parse(at) || 0, d: r3(mean(a) - mean(b)) });
  return out.sort((x, y) => x.at - y.at);
}
let stepAt = 0;
const say = (o, t) => { try { o?.say?.(t); } catch { /* 말만 */ } };
// 🔎 'live': 실전 뒤 최근 40스캔(20↑) 평균 < 0 → 그림자로 · 그림자면 'auto' 와 같은 증명으로 다시 실전
function cfStepLive(st, now, ds, o) {
  if (!fin(st.lvAt)) { st.lvAt = now; return putSt(st); }
  if (!st.lvOff) {
    const S = stat(ds.filter(x => x.at >= st.lvAt).slice(-CF.revN).map(x => x.d));
    if (S.n >= CF.revMin && S.m < 0) {
      say(o, `↩ 🔎 후보 고르기 고침: 최근 ${S.n}스캔 고친 쪽만 − 예전 쪽만 30분 ${sg(S.m)}% < 0 → 그림자로 (예전 순위 · 비교는 계속 · 다시 증명되면 실전)`);
      return putSt({ ...st, lvOff: now, rev: now, rv: [S.n, S.m] });
    }
    return st;
  }
  const S = stat(ds.filter(x => x.at >= st.lvOff).map(x => x.d));
  const ok = (S.n >= CF.proofN && S.m > 0 && S.t > CF.proofT) || (now - st.lvOff >= CF.fastMs && S.n >= CF.fastN && S.m > 0);
  if (!ok) return st;
  say(o, `🔎 후보 고르기 고침: 그림자 ${S.n}스캔 평균 ${sg(S.m)}% (t ${S.t}) → 다시 실전`);
  const nx = { ...st, lvAt: now, pf: [S.n, S.m, S.t] }; delete nx.lvOff; return putSt(nx);
}
// 증명 · 되돌림 (스캔마다 부름 · 10분 기억) · o.say(글): 콘솔 한 줄
export function cfStep(cfg, now = Date.now(), o = {}) {
  if (cfMode(cfg) === 'off') return cfState();
  if (!o.force && now - stepAt < CF.memoMs && stepAt <= now) return cfState();
  stepAt = now;
  const st = { ...cfState() };
  if (cfMode(cfg) === 'live') return cfStepLive(st, now, cfDiffs(o.rows || simcal()), o);
  if (!fin(st.from)) { st.from = now; return putSt(st); }
  const ds = cfDiffs(o.rows || simcal());
  if (!st.on) {
    if (cfMode(cfg) !== 'auto') return st;
    const S = stat(ds.filter(x => x.at >= st.from).map(x => x.d));
    const ok = (S.n >= CF.proofN && S.m > 0 && S.t > CF.proofT) || (now - st.from >= CF.fastMs && S.n >= CF.fastN && S.m > 0);
    if (ok) return putSt({ ...st, on: true, at: now, pf: [S.n, S.m, S.t] });
    return st;
  }
  const S = stat(ds.filter(x => x.at >= (st.at || 0)).slice(-CF.revN).map(x => x.d));
  if (S.n >= CF.revMin && S.m < 0) return putSt({ ...st, on: false, from: now, rev: now, rv: [S.n, S.m] });
  return st;
}
export const _cfReset = () => { stepAt = 0; };

// ── 📊 고른 이유별 성적 ─────────────────────────────────────────────
export const W_KO = Object.freeze({ sn: '🎯 신호 후보', fo: '🎯 부름(돌파·즉시)', bo: '📦 박스 돌파', sq: '🗜 스퀴즈', ri: '🎲 시완 추천', sg: '💪 강한 코인', wd: '🔭 넓게 바꿈', fav: '⭐ 고른 코인', hot: '🔥 급등 코인', q: '📊 차트 점수' });
// 회의 후보를 고른 이유 (journal recordSimScalp 가 줄에 w 로 남김)
export const wOf = pickWhy;
// 같은 스캔 안 고른 코인 평균보다 (30분 · 비용 뺌) → [{ w, n, m, t }]
export function cfMon(rows = simcal(), now = Date.now()) {
  const from = now - CF.days * 86400e3, by = new Map();
  for (const r of rows || []) { if (!r || r.expired || (r.picked && !r.w)) continue; /* w 없는 예전 고른 줄은 이유를 몰라 뺌 ('q' 로 섞지 않음) */ const t0 = Date.parse(r.at); if (!(t0 >= from)) continue; const v = netOf(r); if (v == null) continue; const k = String(r.at); if (!by.has(k)) by.set(k, [[], []]); by.get(k)[r.picked ? 0 : 1].push([r.w || 'q', v]); }
  const per = {};
  for (const [a, b] of by.values()) {
    if (!a.length || !b.length) continue;
    const base = mean(b.map(x => x[1]));
    for (const [w, v] of a) { (per[w] ||= []).push(v - base); (per.all ||= []).push(v - base); }
  }
  return Object.entries(per).map(([w, xs]) => ({ w, ...stat(xs) })).sort((x, y) => (x.w === 'all' ? -1 : y.w === 'all' ? 1 : (x.m ?? 0) - (y.m ?? 0)));
}

// ── 카드 · 폰 조각 ─────────────────────────────────────────────────
let sumMemo = null;
export function csSum(cfg = {}, now = Date.now(), o = {}) {
  if (!o.fresh && sumMemo && now - sumMemo.at < CF.sumMs && sumMemo.at <= now) return sumMemo.v;
  let v = null;
  try {
    const rows = o.rows || simcal(), G = o.G || sgBands(o.rows || null, now), st = o.st || cfState(), ph = cfPhase(cfg, st);
    const ds = cfDiffs(rows), S = stat(ds.filter(x => x.at >= cfFrom(cfg, st)).map(x => x.d));
    const mon = cfMon(rows, now).filter(x => x.w === 'all' || x.n >= CF.monMin).slice(0, 6).map(x => [x.w, x.n, x.m, x.t]);
    v = { g: sgMode(cfg), gb: sgLine(G), gi: (G.bands || []).filter(b => b.inv).map(b => b.band).join(' · '), p: ph, n: S.n, m: S.m, t: S.t, ...(st.rev ? { rv: 1 } : {}), ...(cfMode(cfg) === 'live' ? { lv: 1 } : {}), mon, ...((x => (x ? { sc: x } : {}))(scBrief(cfg, rows, now))) };
  } catch { v = null; }
  if (!o.rows) sumMemo = { at: now, v };
  return v;
}
export const _csReset = () => { sumMemo = null; };
export function csIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || !fin(+v) ? null : +v), s = (v, k = 60) => String(v ?? '').slice(0, k);
  const mon = (Array.isArray(x.mon) ? x.mon : []).slice(0, 6).filter(r => Array.isArray(r) && (r[0] === 'all' || W_KO[r[0]])).map(r => [r[0], Math.max(0, Math.round(nn(r[1]) || 0)), nn(r[2]), nn(r[3])]);
  const sc = Array.isArray(x.sc) ? [Math.max(0, Math.min(2, Math.round(nn(x.sc[0]) || 0))), Math.max(0, Math.round(nn(x.sc[1]) || 0)), nn(x.sc[2]), nn(x.sc[3])] : null; // 🎯 신호 후보 [단계 0 끔·1 쉼·2 실전, 줄 수, 신호 평균, 그 외 평균]
  const v = { g: x.g === 'off' ? 'off' : 'live', gb: s(x.gb), gi: s(x.gi), p: ['live', 'shadow', 'off'].includes(x.p) ? x.p : 'shadow', n: Math.max(0, Math.round(nn(x.n) || 0)), m: nn(x.m), t: nn(x.t), ...(x.rv ? { rv: 1 } : {}), ...(x.lv ? { lv: 1 } : {}), mon, ...(sc ? { sc } : {}) };
  return JSON.stringify(v).length <= CF.slimMax ? v : { ...v, mon: v.mon.slice(0, 2) };
}
const PH_KO = { live: '실전', shadow: '그림자', off: '끔' };
export function csCard(v) {
  if (!v) return '';
  const g = v.g === 'off' ? '🛡 장면 예측 막기: ⚙ 끔' : v.gb ? `🛡 거꾸로 구간 막음: ${esc(v.gb)}${v.gi ? ` (뚜렷이 거꾸로 ${esc(v.gi)} → 순위 조금 감점)` : ''} · 이 구간 예측은 점수·순위·크기를 안 올려요` : '🛡 장면 예측 막기: 막힌 구간 없음 (칸마다 10건↑ 채점부터)';
  const cf = v.p === 'off' ? '🔎 후보 고치기: ⚙ 끔' : `🔎 후보 고치기 (돌파 가점은 성적 + 일 때만 · 이미 오른 코인 감점): <b>${PH_KO[v.p]}</b>${v.lv ? ' (live)' : ''} · 고친 쪽만 고른 코인 − 예전 쪽 30분 ${sg(v.m)}% (${v.n}스캔${v.t != null ? ` · t ${v.t}` : ''})${v.p === 'shadow' ? ` → ${CF.proofN}스캔↑ + · t > ${CF.proofT} 이면 실전` : v.lv ? ` · 최근 ${CF.revN}스캔(${CF.revMin}↑) − 면 그림자로` : ''}${v.rv ? ' · ↩ 한 번 되돌림' : ''}`;
  const SC_KO = ['⚙ 끔', '3일 쉼', '실전'], sc = v.sc ? `<br>🎯 신호 후보 (회의 후보 10 중 최대 4자리 · 10분 안 유진·🔥·스퀴즈·눌림): <b>${SC_KO[v.sc[0]] || '실전'}</b> · 신호 후보 30분 ${sg(v.sc[2])}% vs 그 외 ${sg(v.sc[3])}% (${v.sc[1]}줄 · 비용 뺌)` : '';
  const mon = (v.mon || []).length ? `<br>📊 고른 이유별 (7일 · 같은 스캔 안 고른 코인보다 30분 · 비용 뺌): ${v.mon.map(([w, n, m, t]) => `${w === 'all' ? '전체' : W_KO[w] || w} ${sg(m)}%p (${n}${t != null ? ` · t ${t}` : ''})`).join(' · ')}` : '';
  return `<p class="note">${g}<br>${cf}${sc}${mon}</p>`;
}
