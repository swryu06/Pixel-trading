// 🎯 v228.91 목표가를 실제 오름 폭에 맞추기 (코드 · AI 0원 · 연습 → 증명 → 실전 · 되돌림)
//  왜: 대표님 — 최근 승률 17~25% · 평균 마이너스 (예: 손절 −0.6% · 목표 +2.1%). 목표가 실제로 오르는 폭(MFE)보다 멀어서
//      조금 오르다 목표를 못 찍고 손절·본전·시간 정리로 돌아오는 것 같음. 반대로 목표보다 더 가는 묶음도 있음
//  ① 끝난 거래마다 산 뒤 1분봉 1번 (산 시각이 든 봉은 산 값~종가만 · 미래 안 봄) → 가장 높이 오른 % (MFE · 판 뒤도 최대 보유 시간까지) · 거기까지 분
//     + '목표가 x% 였다면' 결과 줄 (0.2~4% · 0.1 간격): 우리 매도 규칙 그대로 (analog.exitWhy: 손절·본전·20분 점검·추적·최대 시간) 목표만 바꿈 · 비용 뺌
//  ② 묶음 (산 때 이미 아는 것만): 길(via · 🐘) · 흔들림(처음 손절 폭 = ATR 대신) · 확신 점수 · 호가 차이(체결 때)
//     같은 길·같은 코인 8건↑ 이면 코인 → 아니면 길·흔들림·점수·호가 (10건↑) → 길·흔들림·점수 → 길·흔들림 → 길
//  ③ 맞춘 목표 = 그 묶음 MFE 의 q 분위 (q ∈ 40·50·60·70%) · 범위 [아래, 위] 로 자름 (0.1% 단위)
//     아래 = max(0.2%, 왕복 비용 × 2 + 0.1%, 손절 폭 × 0.5) — 손절 폭의 절반은 넘어야 (본전 승률 ≤ 약 67%: 보상/위험이 안 무너짐)
//     위 = min(4%, 지금 목표 × 1.5)
//  ④ q 고르기: 지난 거래마다 '그 거래를 산 때 이미 끝난 거래'로만 맞춘 목표 → 그 목표였다면 평균 (비용 뺀 %) 이 가장 큰 q
//  ⑤ 그림자 (켠 시각부터 새 거래만): 산 순간 맞춘 목표를 적고 끝나면 '맞춘 목표 결과 − 지금 목표 결과' (둘 다 같은 매도 규칙 다시 걷기 · 짝)
//  ⑥ 증명 (🔭 관망 성적표·🧱 와 같은 엄격 규칙): 그림자 30건↑ · 한국 날짜 3일↑ · 평균 > 0 · t > 1.5 · 앞·뒤 절반 모두 + → 실전
//     실전: 새 매수만 (산 뒤 3분 안 · 처음 본 한 번) 목표 = 맞춘 목표 · 이미 가진 보유는 그대로 · 손절·본전·추적·시간은 그대로
//     ↩ 실전 20건↑ 평균(맞춘 − 예전 목표 그림자) < 0 · t < −1 → 3일 예전 목표 → 다시 연습 (새로 셈)
//  📏 지훈 학습 목표가(mfeTgt)와 같은 보유를 둘 다 바꾸지 않음: 여기서 바꾼 보유는 📏 가 안 바꿈 · 📏 가 바꾼 보유는 여기서 안 바꿈
//  ⚙ tgtFit 'auto'(기본: 증명되면 실전) · 'off'(연습 기록만) · 'on'(바로 실전 · 되돌림 없음) · 저장 'tgtFitLog' (400줄) · 어떤 오류도 매매로 안 던짐
import { load, save, srvView, roWatch } from './store.js';
import { costOf } from './slippage.js';
import { trades as jTrades } from './journal.js';
import { SCALP } from './sim.js';
import { exitWhy } from './analog.js';
import { normCandles } from './ta.js';
import { kstTo, barMs } from './entry.js';
import { tOf, kstDay } from './rsoft.js';

export const TF = Object.freeze({
  key: 'tgtFitLog', keep: 400, days: 14, qs: [40, 50, 60, 70], q0: 50, coinN: 8, grpN: 10, pickN: 20,
  g0: 0.2, g1: 4, gs: 0.1, edge: 0.1, rr: 0.5, hiX: 1.5,
  minN: 30, minDays: 3, t: 1.5, revN: 20, revT: -1, offDays: 3,
  firstMs: 3 * 60e3, deskMax: 30, holdCap: 190, fetchMs: 30e3, tries: 3, waitMs: 2 * 60e3, stepMs: 10 * 60e3, memoMs: 15e3, gMax: 6,
});
const fin = Number.isFinite;
const DAY = 864e5;
const r2 = x => Math.round(x * 100) / 100;
const r3 = x => Math.round(x * 1000) / 1000;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const TF_MODES = ['auto', 'off', 'on'];
export const tfMode = cfg => (TF_MODES.includes(cfg?.tgtFit) ? cfg.tgtFit : 'auto');

// ── 묶음 (산 때 아는 것만) ──────────────────────────────────────────────
export const laneTf = p => (p?.big4 || p?.big ? 'big' : String(p?.via || 'meet').slice(0, 16));
export const volB = sp => (!(sp > 0) ? 'na' : sp < 0.7 ? 'lo' : sp < 1 ? 'md' : 'hi'); // 처음 손절 폭 = clamp(1.5×ATR) → 흔들림
export const confB = c => (!fin(+c) || c === null ? 'code' : +c < 70 ? 'lo' : +c < 80 ? 'md' : 'hi');
export const liqB = s => (s == null || !fin(+s) || +s < 0 ? 'na' : +s < 0.1 ? 'hi' : +s <= 0.25 ? 'md' : 'lo'); // 체결 때 호가 차이 (좁을수록 거래 많음)
export const grpOf = x => ({ l: laneTf(x), v: volB(+x.sp), s: confB(x.conf), q: liqB(x.spr) });
// 목표가가 진짜 파는 자리인 보유만 (📏 와 같은 규칙: 📈 3단계 · 🗜 · 📦 · 🏃 · 회의 더 들고 가기 · 나눠 사기 · 더 사는 중은 뺌)
export const tfExit = p => !!p && !p.grid && !p.tp3 && p.via !== 'sqzh' && !p.sqh && p.exitStyle !== 'ride' && !p.met?.target && !p.ssp?.live && !p.dca && !p.split && !p.splitDone && !p.adding;

// ── 목표 칸 (0.2 ~ 4% · 0.1 간격) ───────────────────────────────────────
export const GRID = Object.freeze(Array.from({ length: Math.round((TF.g1 - TF.g0) / TF.gs) + 1 }, (_, i) => r2(TF.g0 + i * TF.gs)));
const gi = L => { const i = Math.round((L - TF.g0) / TF.gs); return i >= 0 && i < GRID.length && Math.abs(GRID[i] - L) < 1e-6 ? i : -1; };
export const cvAt = (row, L) => { const i = gi(L); return i >= 0 && Array.isArray(row?.cv) && fin(row.cv[i]) ? row.cv[i] / 100 : null; };

// 1분봉 → 산 뒤 봉 (산 시각이 든 봉: 산 값~종가만 · 산 전 봉 버림) [{ ms, open, high, low, close }]
export function tfBars(bars, e, openMs) {
  return (bars || []).map(b => ({ ...b, ms: fin(b.ms) ? b.ms : barMs(b) })).filter(b => fin(b.ms) && b.high > 0 && b.low > 0 && b.ms + 60e3 > openMs).sort((a, b) => a.ms - b.ms)
    .map(b => (b.ms <= openMs ? { ms: b.ms, open: e, high: Math.max(e, b.close), low: Math.min(e, b.close), close: b.close } : { ms: b.ms, open: b.open, high: b.high, low: b.low, close: b.close }));
}
// MFE (산 값 기준 최고 % · hold 분까지) · 거기까지 분
export function tfPath(B, e, openMs, holdMin) {
  let hi = e, tm = 0;
  for (const b of B) { if (b.ms >= openMs + holdMin * 60e3) break; if (b.high > hi) { hi = b.high; tm = Math.max(0, Math.round((b.ms + 60e3 - openMs) / 60e3)); } }
  return { mfe: r2(Math.max(0, (hi / e - 1) * 100)), tm };
}
// 목표만 바꿔 매도 규칙 다시 걷기 → 비용 뺀 % (같은 손절·본전·점검·추적·시간)
export const tfWalk = (B, e, sp, L, { rt = 0.18, beR = 1, hold = SCALP.maxMin } = {}) => exitWhy(e, B, sp, L, { bm: 1, rt, beR, maxBars: hold }).r - rt;
export function tfCurve(B, e, sp, t0, o = {}) {
  if (!(e > 0) || !(sp > 0) || !B?.length) return null;
  return { cv: GRID.map(L => Math.round(tfWalk(B, e, sp, L, o) * 100)), b0: Math.round(tfWalk(B, e, sp, t0, o) * 100) };
}

// ── 맞추기 ────────────────────────────────────────────────────────────
export function quant(xs, q) {
  const a = xs.filter(fin).sort((x, y) => x - y), n = a.length; if (!n) return null;
  const p = Math.max(0, Math.min(1, q / 100)) * (n - 1), i = Math.floor(p), f = p - i;
  return i + 1 < n ? a[i] + (a[i + 1] - a[i]) * f : a[i];
}
export const tfLo = (rt, sp) => r2(Math.max(TF.g0, 2 * rt + TF.edge, TF.rr * (sp > 0 ? sp : 0)));
export const tfHi = t0 => r2(Math.min(TF.g1, (t0 > 0 ? t0 : 0) * TF.hiX));
const snapUp = x => Math.ceil(x * 10 - 1e-6) / 10, snapDn = x => Math.floor(x * 10 + 1e-6) / 10;
// 묶음 고르기 (코인 → 길·흔들림·점수·호가 → 길·흔들림·점수 → 길·흔들림 → 길)
export function poolOf(rows, { m, g }) {
  const ok = rows.filter(r => r && fin(r.mfe) && r.g);
  const lane = ok.filter(r => r.g.l === g.l);
  if (m) { const c = lane.filter(r => r.m === m); if (c.length >= TF.coinN) return { src: 'coin', xs: c }; }
  const lv = [
    ['lvsq', r => r.g.v === g.v && r.g.s === g.s && r.g.q === g.q, g.q !== 'na'],
    ['lvs', r => r.g.v === g.v && r.g.s === g.s, true],
    ['lv', r => r.g.v === g.v, true],
    ['l', () => true, true],
  ];
  for (const [src, f, on] of lv) { if (!on) continue; const xs = lane.filter(f); if (xs.length >= TF.grpN) return { src, xs }; }
  return null;
}
// → { L, raw, src, n, lo, hi } | null (모자라면 지금 목표 그대로)
export function fitL(rows, { m = null, g, t0, sp, rt, q = TF.q0 } = {}) {
  if (!g || !(t0 > 0) || !fin(rt)) return null;
  const P = poolOf(rows || [], { m, g }); if (!P) return null;
  const lo = tfLo(rt, sp), hi = tfHi(t0);
  const L0 = snapUp(lo), L1 = snapDn(hi); if (L1 < L0 - 1e-9) return null;
  const raw = quant(P.xs.map(r => r.mfe), q);
  const L = r2(Math.max(L0, Math.min(L1, Math.round(raw * 10) / 10)));
  return { L, raw: r2(raw), src: P.src, n: P.xs.length, lo, hi };
}
// 지난 거래로 q 고르기 (거래마다 그 거래를 산 때 이미 끝난 거래로만) → { q, by:{q:평균}, base, n, per:Map(k→L) }
export function tfPick(rows, qs = TF.qs) {
  const D = (rows || []).filter(r => r && r.cv && fin(r.b0) && fin(r.mfe)).sort((a, b) => a.at - b.at);
  const base = D.length ? r3(mean(D.map(r => r.b0 / 100))) : null, by = {}, pers = {};
  for (const q of qs) {
    const v = [], per = new Map();
    for (const r of D) {
      const f = fitL(D.filter(x => x.c < r.at), { m: r.m, g: r.g, t0: r.t0, sp: r.sp, rt: r.rt, q });
      const y = f ? cvAt(r, f.L) : null; if (f && y != null) per.set(r.k, f.L);
      v.push(y != null ? y : r.b0 / 100);
    }
    by[q] = v.length ? r3(mean(v)) : null; pers[q] = per;
  }
  let q = TF.q0;
  if (D.length >= TF.pickN) for (const k of qs) if (by[k] > by[q] + 1e-9) q = k;
  return { q, by, base, n: D.length, per: pers[q] };
}

// ── 줄 · 저장 ─────────────────────────────────────────────────────────
const blank = () => ({ v: 1, rows: [], st: {}, bf: 0, pk: null });
export function tfLoad() {
  try {
    const v = load(TF.key, null); if (!v || typeof v !== 'object') return blank();
    return { ...blank(), ...v, rows: Array.isArray(v.rows) ? v.rows.filter(r => r && typeof r === 'object' && r.k != null) : [], st: v.st && typeof v.st === 'object' ? v.st : {} };
  } catch { return blank(); }
}
export function tfSave(v, now = Date.now()) {
  try { const old = now - 30 * DAY; v.rows = v.rows.filter(r => r.fw || r.at >= old).sort((a, b) => a.at - b.at).slice(-TF.keep); save(TF.key, v); } catch { /* 기록만 */ }
  return v;
}
const holdOf = x => Math.min(TF.holdCap, +x?.maxMin > 0 ? +x.maxMin : x?.via === 'desk' ? TF.deskMax : SCALP.maxMin);
// 일지 거래 → 줄 (예전 거래 · 목표가 파는 자리였던 것만)
export function rowOfT(t, rt = 0.18) {
  if (!t || t.gone || t.recon || t.orphan || t.mode === 'hand' || !t.market || !fin(+t.pct)) return null;
  if (t.exitStyle === 'ride' || t.ride || t.ran || t.via === 'sqzh' || t.big || t.dca || t.ssp || t.split) return null;
  const at = Date.parse(t.opened), c = Date.parse(t.at), e = +t.entry, sp = +t.stopPct0, t0 = +t.tf?.t0 > 0 ? +t.tf.t0 : +t.targetPct0;
  if (!fin(at) || !fin(c) || c < at || !(e > 0) || !(sp > 0) || !(t0 > 0)) return null;
  return { k: String(t.pid ?? `${t.opened}${t.market}`), at, c, m: t.market, g: grpOf({ via: t.via, big: t.big, sp, conf: t.conf, spr: t.sp }), e, sp: r2(sp), t0: r2(t0), rt: r3(rt), be: 1, hold: holdOf(t), pct: r2(+t.pct), fw: 0 };
}
export function backfill(v, list = [], rtOf = () => 0.18, now = Date.now()) {
  const have = new Set(v.rows.map(r => r.k)), from = now - TF.days * DAY; let n = 0;
  for (const t of list || []) { if ((Date.parse(t?.at) || 0) < from) continue; const r = rowOfT(t, rtOf(t)); if (r && !have.has(r.k)) { v.rows.push(r); have.add(r.k); n++; } }
  v.bf = 1; return n;
}
// 1분봉 받을 줄 (보유 시간이 다 지난 것 · 새 것 먼저)
export const winEnd = r => Math.min(r.at + TF.holdCap * 60e3, Math.max(r.c, r.at + r.hold * 60e3));
export const tfDue = (v, now = Date.now()) => v.rows.filter(r => !r.cv && !(r.x >= TF.tries) && now >= winEnd(r) + TF.waitMs).sort((a, b) => b.at - a.at)[0] || null;
// 1분봉 → 줄 채움 (MFE · 결과 줄 · 그림자 짝)
export function tfFill(r, raw) {
  const B = tfBars(Array.isArray(raw) ? normCandles(raw) : [], r.e, r.at), end = winEnd(r);
  if (!B.length || B[B.length - 1].ms + 60e3 < Math.min(end, r.at + r.hold * 60e3) - 3 * 60e3) { r.x = (r.x || 0) + 1; return false; } // 덜 받음 → 다시 (3번까지)
  const P = tfPath(B, r.e, r.at, Math.max(r.hold, (r.c - r.at) / 60e3));
  const C = tfCurve(B, r.e, r.sp, r.t0, { rt: r.rt, beR: r.be || 1, hold: r.hold }); if (!C) { r.x = (r.x || 0) + 1; return false; }
  Object.assign(r, P, C);
  if (r.L > 0) { const y = cvAt(r, r.L); if (y != null) r.d = r2(y - r.b0 / 100); } // 맞춘 목표 결과 − 지금(예전) 목표 결과 (같은 규칙 · 짝)
  return true;
}

// ── 증명 · 되돌림 (🔭🧱 와 같은 엄격 규칙) ─────────────────────────────
export function tfProof(rows, since = 0) {
  const xs = (rows || []).filter(r => r && r.fw && !r.act && fin(r.d) && r.at >= since).sort((a, b) => a.at - b.at);
  const v = xs.map(r => r.d), n = v.length, h = Math.floor(n / 2), days = new Set(xs.map(r => kstDay(r.at))).size;
  const m = mean(v), t = tOf(v), h1 = h ? mean(v.slice(0, h)) : null, h2 = n - h ? mean(v.slice(h)) : null;
  const pass = n >= TF.minN && days >= TF.minDays && m > 0 && t > TF.t && h1 > 0 && h2 > 0;
  return { n, days, m: m == null ? null : r3(m), t, h1: h1 == null ? null : r3(h1), h2: h2 == null ? null : r3(h2), pass };
}
export function tfRevert(rows, since = 0) {
  const v = (rows || []).filter(r => r && r.fw && r.act && fin(r.d) && r.at >= since).sort((a, b) => a.at - b.at).map(r => r.d);
  const n = v.length, m = mean(v), t = tOf(v);
  return { n, m: m == null ? null : r3(m), t, bad: n >= TF.revN && m < 0 && t < TF.revT };
}
export function tfPhase(st = {}, now = Date.now()) { if (st.ph === 'rest' && fin(st.until) && now < st.until) return 'rest'; return st.ph === 'live' ? 'live' : 'shadow'; }
export const tfLive = (cfg, v, now = Date.now()) => { const md = tfMode(cfg); return md === 'on' ? true : md === 'off' ? false : tfPhase(v?.st, now) === 'live'; };
// 한 걸음: 쉼 끝 → 연습(새로 셈) · 연습 증명 → 실전 · 실전 나쁨 → 3일 쉼. 바뀌면 { ph, say }
export function tfStep(cfg, v, now = Date.now()) {
  const st = (v.st ||= {});
  if (!st.since) st.since = now;
  if (st.ph === 'rest' && fin(st.until) && now >= st.until) { v.st = { ph: 'shadow', since: st.until }; return { ph: 'shadow', say: '🎯 목표가 맞추기: 3일 쉼 끝 → 다시 연습 (새로 셈)' }; }
  if (tfMode(cfg) !== 'auto') return null;
  const ph = tfPhase(st, now);
  if (ph === 'shadow') {
    const P = tfProof(v.rows, st.since); if (!P.pass) return null;
    v.st = { ph: 'live', since: st.since, liveAt: now, proof: { n: P.n, d: P.days, m: P.m, t: P.t } };
    return { ph: 'live', say: `🎯 목표가 맞추기 증명 (${P.n}건 · ${P.days}일 · 평균 +${P.m}%p · t ${P.t}) → 실전: 새 매수 목표만 맞춘 목표로 (손절·본전·시간은 그대로)` };
  }
  if (ph === 'live') {
    const R = tfRevert(v.rows, st.liveAt || 0); if (!R.bad) return null;
    v.st = { ph: 'rest', since: st.since, until: now + TF.offDays * DAY, rev: { n: R.n, m: R.m, t: R.t, at: now } };
    return { ph: 'rest', say: `🎯 맞춘 목표로 산 ${R.n}건 평균 ${R.m}%p (t ${R.t}) → ${TF.offDays}일 예전 목표` };
  }
  return null;
}

// ── 요약 (서버 계산 → 폰) ─────────────────────────────────────────────
const LN = { desk: '유진', meet: '회의', big: '큰 코인', wait: '대기', wbreak: '대기', fast: '빠른 돌파', binance: '바이낸스', upbit: '업비트', btclead: '비트', codeLane: '민재 코드', chartSig: '민재 코드' };
const VB = { lo: '잔잔', md: '보통', hi: '출렁', na: '?' };
export const grpKo = k => { const [l, v] = String(k).split('|'); return `${LN[l] || String(l).slice(0, 10)} · ${VB[v] || '?'}`; };
const med = xs => quant(xs, 50);
export function tfSum(cfg = {}, v = tfLoad(), now = Date.now()) {
  const st = v.st || {}, ph = tfPhase(st, now), P = tfProof(v.rows, st.since || now), R = tfRevert(v.rows, st.liveAt || 0);
  const D = v.rows.filter(r => r.cv && fin(r.b0)), pk = v.pk || {}, per = new Map(Object.entries(pk.per || {}));
  const by = new Map(); for (const r of D) { const k = `${r.g.l}|${r.g.v}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const g = [...by.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, TF.gMax).map(([k, xs]) => {
    const t0 = mean(xs.map(r => r.t0)), sp = mean(xs.map(r => r.sp)), rt = mean(xs.map(r => r.rt));
    const f = fitL(D, { g: xs[0].g, t0, sp, rt, q: pk.q || TF.q0 });
    const ifv = xs.map(r => { const L = per.get(r.k); const y = L > 0 ? cvAt(r, L) : null; return y != null ? y : r.b0 / 100; });
    return [k, xs.length, r2(t0), r2(med(xs.map(r => r.mfe))), f ? f.L : null, r2(mean(ifv)), r2(mean(xs.map(r => r.pct)))];
  });
  return {
    md: tfMode(cfg), ph, n: P.n, d: P.days, m: P.m, t: P.t, h1: P.h1, h2: P.h2, ln: R.n, lm: R.m, lt: R.t, ...(ph === 'rest' && fin(st.until) ? { u: st.until } : {}),
    q: pk.q || TF.q0, qm: fin(pk.by?.[pk.q]) ? pk.by[pk.q] : null, b: fin(pk.base) ? pk.base : null, pn: D.length, a: D.length ? r2(mean(D.map(r => r.pct))) : null,
    w: v.rows.filter(r => !r.cv && !(r.x >= TF.tries)).length, g,
  };
}
let memo = null;
export const tfMemoReset = () => { memo = null; };
export function tfSlim(cfg = {}, v = null, now = Date.now()) {
  const key = `${tfMode(cfg)}`;
  if (memo && memo.key === key && now - memo.at < TF.memoMs && now >= memo.at) return memo.v;
  let s = null; try { s = tfSum(cfg, v || tfLoad(), now); } catch { s = null; }
  memo = { at: now, key, v: s }; return s;
}
const nOr = x => (x != null && fin(+x) ? +x : null), cnt = x => Math.max(0, Math.round(+x || 0));
export function tfIn(M) {
  if (!M || typeof M !== 'object' || !fin(+M.n)) return null;
  const g = (Array.isArray(M.g) ? M.g : []).slice(0, TF.gMax).filter(x => Array.isArray(x) && /^[A-Za-z0-9_]{1,16}\|(lo|md|hi|na)$/.test(String(x[0])))
    .map(x => [String(x[0]), cnt(x[1]), nOr(x[2]), nOr(x[3]), nOr(x[4]), nOr(x[5]), nOr(x[6])]);
  return {
    md: TF_MODES.includes(M.md) ? M.md : 'auto', ph: ['shadow', 'live', 'rest'].includes(M.ph) ? M.ph : 'shadow', n: cnt(M.n), d: cnt(M.d), m: nOr(M.m), t: nOr(M.t), h1: nOr(M.h1), h2: nOr(M.h2),
    ln: cnt(M.ln), lm: nOr(M.lm), lt: nOr(M.lt), ...(fin(+M.u) ? { u: +M.u } : {}), q: TF.qs.includes(+M.q) ? +M.q : TF.q0, qm: nOr(M.qm), b: nOr(M.b), pn: cnt(M.pn), a: nOr(M.a), w: cnt(M.w), g,
  };
}
const pc = x => (x == null ? '?' : `${x > 0 ? '+' : ''}${x}%`);
const hm = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
export function tfStatus(s) {
  if (s.md === 'off') return `⚙ 연습만 ${Math.min(s.n, TF.minN)}/${TF.minN}`;
  if (s.md === 'on') return '⚙ 바로 실전';
  if (s.ph === 'live') return `✓ 실전 ${s.ln}건 · ${s.lm == null ? '?' : `${s.lm > 0 ? '+' : ''}${s.lm}%p`}`;
  if (s.ph === 'rest') return `↩ 쉬는 중${s.u ? ` (~${hm(s.u)})` : ''}`;
  return `연습 ${Math.min(s.n, TF.minN)}/${TF.minN} · ${Math.min(s.d, TF.minDays)}/${TF.minDays}일 · t ${s.t ?? '?'}`;
}
// 📋 한 줄
export function tfLine(x) {
  const s = tfIn(x); if (!s) return '';
  const past = s.pn ? ` · 지난 ${s.pn}건: 맞춘 목표(${s.q}%)였다면 ${pc(s.qm)} vs 지금 목표 ${pc(s.b)} (실제 ${pc(s.a)})` : ` · 1분봉 모으는 중${s.w ? ` ${s.w}건` : ''}`;
  return `🎯 목표가 맞추기: ${tfStatus(s)}${past}`;
}
export function tfCard(x, esc = t => String(t)) {
  const s = tfIn(x); if (!s) return '<p class="empty">아직 기록이 없어요.</p>';
  const tb = s.g.length ? `<table class="sb"><tr><th>묶음</th><th>건</th><th>지금 목표</th><th>실제 최고 오름</th><th>맞춘 목표</th><th>이 목표였다면</th><th>실제</th></tr>${s.g.map(r => `<tr><td>${esc(grpKo(r[0]))}</td><td>${r[1]}</td><td>${esc(pc(r[2]))}</td><td>${esc(pc(r[3]))}</td><td>${esc(pc(r[4]))}</td><td class="${r[5] > (r[6] ?? 0) ? 'up' : 'dn'}">${esc(pc(r[5]))}</td><td>${esc(pc(r[6]))}</td></tr>`).join('')}</table>` : `<p class="empty">1분봉 모으는 중${s.w ? ` (${s.w}건)` : ''}.</p>`;
  return `<p class="note"><b>${esc(tfStatus(s))}</b>${s.n ? ` · 연습 평균 ${s.m > 0 ? '+' : ''}${s.m ?? '?'}%p (앞 ${s.h1 ?? '?'} · 뒤 ${s.h2 ?? '?'})` : ''}</p>${tb}`
    + `<p class="note">실제 최고 오름 = 산 뒤 가장 높이 간 % 중앙값. 맞춘 목표 = 묶음의 ${s.q}% 분위 (손절 폭 절반 ~ 지금 목표 1.5배). '이 목표였다면'은 같은 매도 규칙으로 목표만 바꿔 다시 걸은 값 (비용 뺌). 연습 ${TF.minN}건·${TF.minDays}일·t>${TF.t}·앞뒤 절반 + 면 새 매수만 실전.</p>`;
}

// ── 엔진 고리 (📏 installMfe 안에서 · 어떤 오류도 매매로 안 던짐) ──────
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
export const methods = {
  tfV() {
    if (!this._tfV) this._tfV = tfLoad();
    const v = this._tfV;
    if (!v.bf) { try { backfill(v, jTrades(), t => costOf(t.market, this.cfg, { book: false })); tfSave(v); } catch { v.bf = 1; } }
    return v;
  },
  // 보유 처음 볼 때 한 번: 맞춘 목표를 적음 · 실전이면 새 매수 목표만 바꿈
  tfSync(pos, now = Date.now()) {
    try {
      if (!pos || pos.srv || pos.mode === 'hand' || !(+pos.entry > 0) || quiet()) return;
      if (pos.tf && pos.tf.o === pos.openedAt) { if (pos.tf.g) (this._tfP ||= new Map()).set(pos.id, pos); return; } // 서버 다시 켜도 끝날 때 찾게
      const e = +pos.entry, t0 = +pos.target > 0 ? r2((pos.target / e - 1) * 100) : 0, s0 = +pos.initStop || +pos.stop, sp = s0 > 0 ? r2((1 - s0 / e) * 100) : 0;
      const tf = pos.tf = { o: pos.openedAt, e, t0, sp };
      if (!(t0 > 0) || !(sp > 0) || !tfExit(pos)) return;
      (this._tfP ||= new Map()).set(pos.id, pos);
      const v = this.tfV(), rt = costOf(pos.market, this.cfg, { book: false }), g = grpOf({ via: pos.via, big: pos.big4, sp, conf: pos.conf, spr: pos.meas?.sp }), q = v.pk?.q || TF.q0;
      const f = fitL(v.rows.filter(r => r.cv), { m: pos.market, g, t0, sp, rt, q });
      Object.assign(tf, { g, rt, q, be: +pos.beR > 0 ? +pos.beR : 1, hold: holdOf(pos), ...(f ? { L: f.L, src: f.src } : {}) });
      const fresh = now - (+pos.openedAt || now) < TF.firstMs && !pos.partialDone && !pos.checked && !pos.ran && !pos.ride && !pos.halfDone;
      const mfeAct = pos.mft && pos.mft.o === pos.openedAt && pos.mft.act; // 📏 가 이미 바꾼 보유는 안 건드림
      if (f && fresh && !mfeAct && tfLive(this.cfg, v, now)) {
        tf.act = 1; pos.target = e * (1 + f.L / 100);
        if (pos.lad?.st === 'wait') pos.lad.tp = f.L; // 🪜 유진 나눠 사기 ② 체결이 예전 목표로 다시 쓰지 않게
      }
    } catch { /* 기록만 */ }
  },
  // 거래 끝 (addCum 앞): 그림자 줄 (1분봉은 보유 시간이 다 지난 뒤 받음)
  tfClose(t, now = Date.now()) {
    try {
      const pos = t && t.pid != null ? this._tfP?.get(t.pid) : null;
      if (!pos || pos.srv || quiet()) return;
      this._tfP.delete(t.pid);
      const tf = pos.tf; if (!tf || tf.o !== pos.openedAt || !tf.g || t.gone || t.mode === 'hand' || !fin(+t.pct)) return;
      if (tf.L > 0) t.tf = { L: tf.L, t0: tf.t0, act: tf.act ? 1 : 0 };
      const same = Math.abs(+pos.entry / tf.e - 1) < 1e-4 && tfExit(pos) && !pos.ran && !pos.ride; // 더 사서 평균이 바뀌었거나 목표가 파는 자리가 아니게 됐으면 뺌
      if (!same) return;
      const v = this.tfV(), k = String(t.pid);
      v.rows = v.rows.filter(r => r.k !== k);
      v.rows.push({ k, at: +pos.openedAt, c: Date.parse(t.at) || now, m: t.market, g: tf.g, e: tf.e, sp: tf.sp, t0: tf.t0, rt: r3(tf.rt), be: tf.be, hold: tf.hold, pct: r2(+t.pct), fw: 1, ...(tf.L > 0 ? { L: tf.L, q: tf.q } : {}), ...(tf.act ? { act: 1 } : {}) });
      tfSave(v, now); memo = null;
    } catch { /* 기록만 */ }
  },
  // 틱: 보유 보기 · 30초에 1분봉 1번 · 10분마다 q 고르기·증명
  async tfTick(now = Date.now()) {
    try {
      if (quiet()) return;
      for (const p of this.st?.positions || []) this.tfSync(p, now);
      const v = this.tfV();
      if (!v.st?.since) { (v.st ||= {}).since = now; tfSave(v, now); }
      let ch = false;
      if (!this._tfBusy && now - (this._tfAt || 0) >= TF.fetchMs && this.api?.candles) {
        const r = tfDue(v, now);
        if (r) {
          this._tfAt = now; this._tfBusy = 1;
          let raw = null;
          try { raw = await this.api.candles(r.m, 1, Math.min(200, Math.ceil((winEnd(r) - r.at) / 60e3) + 3), kstTo(winEnd(r) + 60e3)); } catch { raw = null; } finally { this._tfBusy = 0; }
          tfFill(r, raw); ch = true; v.dirty = 1;
        }
      }
      if (now - (this._tfPk || 0) >= TF.stepMs) {
        this._tfPk = now;
        if (v.dirty || !v.pk) { const P = tfPick(v.rows); v.pk = { q: P.q, by: P.by, base: P.base, n: P.n, per: Object.fromEntries(P.per || []) }; v.dirty = 0; ch = true; }
        const s = tfStep(this.cfg, v, now); if (s) { ch = true; try { this.ui?.say?.('WATCH', s.say); } catch { /* 말만 */ } }
      }
      if (ch) { tfSave(v, now); memo = null; }
    } catch { /* 기록만 */ }
  },
};
