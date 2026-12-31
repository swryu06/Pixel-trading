// 🔧 점검 ⑤ 📐 유진 기술 길 목표 1.5배 (그림자 먼저) — 대표님: "1:1 그림 바로 바꾸지 말고 그림자로 먼저 비교"
//  점검: 기술 길 목표 ≈ 손절 (tktime 목표 ≥ 손절 × 1 · 흔들림으로 손절을 넓히면 목표를 묶음 상한으로 다시 당김) → 이겨도 비용 빼면 손절보다 작게 범
//  새 규칙 (rr15): ① 비용 뺀 목표(목표 − 왕복 비용 − 예상 밀림) ≥ 손절 × 1.5 → 모자라면 목표를 넓힘 (상한 +RR.cap%) · 상한을 넘어야 하면 안 삼
//                  ② 흔들림으로 넓힌 손절 > 묶음 목표 상한 → 안 삼
//  그림자: 기술 신호마다 지금 방식 vs 1.5배 방식 (넓힌 목표 · 안 삼 = 0) 을 신호 다음 1분봉부터 같은 체결 규칙으로 채점 (미래 안 봄) → 달라진 줄만 짝
//  ⚙ tkRR 'auto'(기본): 짝 30번↑ · 평균 차이 > 0 · t > 1.5 · 🧮 심판 'tk:rr15' → 실전 · 실전 최근 20번 평균 차이 < 0 → 예전으로 되돌림 (다시 증명)
//   'shadow' 기록만 · 'off' 끔 · 저장 'tkRrSt' (💾 LEVER_KEYS)
import { load, save, roWatch } from './store.js';
import { refOk } from './labrf.js';
import { TT, ttSim } from './tktime.js';

const fin = Number.isFinite, r3 = x => Math.round(x * 1e3) / 1e3, r2 = x => Math.round(x * 100) / 100;
const up2 = x => Math.ceil(x * 100 - 1e-9) / 100;
export const RR = Object.freeze({ key: 'tkRrSt', k: 1.5, cap: 1.2, proofN: 30, proofT: 1.5, revN: 20, keep: 400, keepE: 400, expMin: 40, q: 300 });
export const RR_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const rrMode = cfg => (RR_MODES.includes(cfg?.tkRR) ? cfg.tkRR : 'auto');

// ── 계획 (순수): plan { tg, sl, vw?(흔들림으로 넓힘) } · o { fam, rt(왕복 비용 %), xs(예상 밀림 %) }
//  → { tg, skip: '' | 이유, w: 1(목표 넓힘) | 0, same: 1(그대로) }
export function rrPlan(plan, o = {}) {
  if (!plan || !(+plan.sl > 0) || !(+plan.tg > 0)) return { tg: +plan?.tg || 0, skip: '', w: 0, same: 1 };
  const sl = +plan.sl, tg = +plan.tg, rt = fin(+o.rt) ? +o.rt : 0.18, xs = fin(+o.xs) && +o.xs > 0 ? +o.xs : 0, fc = TT.cap[o.fam] ?? 0.6;
  if (plan.vw && sl > fc + 1e-9) return { tg, skip: `넓힌 손절 −${r2(sl)}% > 목표 상한 +${fc}%`, w: 0 };
  const need = up2(RR.k * sl + rt + xs);
  if (tg >= need - 1e-9) return { tg, skip: '', w: 0, same: 1 };
  if (need > RR.cap + 1e-9) return { tg, skip: `비용 뺀 목표가 손절 × ${RR.k} 되려면 +${need}% > 상한 +${RR.cap}%`, w: 0 };
  return { tg: need, skip: '', w: 1 };
}

// ── 저장 ─────────────────────────────────────────────────────────────
let S = null;
export function rrLoad() {
  if (S) return S;
  let v = null; try { v = load(RR.key, null); } catch { v = null; }
  v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  S = { pr: Array.isArray(v.pr) ? v.pr.filter(p => Array.isArray(p) && fin(+p[0]) && fin(+p[3]) && fin(+p[4])) : [], e: Array.isArray(v.e) ? v.e.filter(Array.isArray) : [], live: v.live ? 1 : 0, liveAt: +v.liveAt || 0, rev: +v.rev || 0, from: +v.from || 0, at: 0, ch: 0 };
  return S;
}
export const rrReset = () => { S = null; };
export function rrSave(s = rrLoad(), force = false, now = Date.now()) {
  if (!force && now - (s.at || 0) < 30e3) { s.ch = 1; return false; }
  s.at = now; s.ch = 0;
  try { if (roWatch()) return false; } catch { /* 그대로 */ }
  s.pr = s.pr.slice(-RR.keep); s.e = s.e.slice(-RR.keepE);
  try { save(RR.key, { pr: s.pr, e: s.e, live: s.live, liveAt: s.liveAt, rev: s.rev, from: s.from }); return true; } catch { return false; }
}
// 실전 사건 ('w' 목표 넓혀 삼 · 's' 1.5배가 안 돼 안 삼)
export function rrEv(kind, now = Date.now(), s = rrLoad()) { s.e.push([Math.round(now / 60e3), kind]); rrSave(s, false, now); }

// ── 그림자 짝 ─────────────────────────────────────────────────────────
//  q: { m, a(신호 ms), e(건 값), j0t(첫 봉 분), cur(지금 계획), rr(1.5배 계획 | null = 안 삼), id, L(실전 중 1) }
export function rrQueue(R, q, now = Date.now()) {
  if (!R || !q?.m || !(q.e > 0) || !q.cur) return false;
  const mm = Math.max(+q.cur.mm || 30, +q.rr?.mm || 0);
  (R.rrq ||= []).push({ ...q, exp: now + (mm + RR.expMin) * 60e3 });
  if (R.rrq.length > RR.q) R.rrq.splice(0, R.rrq.length - RR.q);
  return true;
}
const idx = (Sb, t) => { for (let k = Sb.n - 1; k >= 0 && Sb.t[k] >= t; k--) if (Sb.t[k] === t) return k; return -1; };
const dOf = r => (r && r.fill ? r.d : 0);
export function rrPairAdd(s, p) { if (!fin(p[3]) || !fin(p[4]) || Math.abs(p[4] - p[3]) < 1e-9) return false; s.pr.push(p); s.ch = 1; return true; }
// 틱마다: 봉이 생긴 줄 채점 (be 없이 · 같은 체결 규칙) → 달라진 줄만 [분, 코인, 기술, 지금 d, 1.5배 d, 실전 중]
export function rrResolve(R, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }, s = rrLoad()) {
  const keep = []; let ch = 0;
  for (const q of R?.rrq || []) {
    const Sb = R.B?.[q.m]?.S; let done = false;
    if (Sb?.n) {
      const j0 = idx(Sb, q.j0t);
      if (j0 >= 0) {
        const a = ttSim(Sb, j0, q.e, q.cur, { cost }), b = q.rr ? ttSim(Sb, j0, q.e, q.rr, { cost }) : { fill: 0 };
        if (a && b) { if (rrPairAdd(s, [Math.round(q.a / 60e3), String(q.m).replace(/^KRW-/, ''), q.id || '', r3(dOf(a)), r3(dOf(b)), q.L ? 1 : 0])) ch = 1; done = true; }
      } else if (Sb.t[Sb.n - 1] > q.j0t) done = true; // 첫 봉 없음 (거래 없는 분) → 버림
    }
    if (!done && now < q.exp) keep.push(q);
  }
  if (R) R.rrq = keep;
  if (ch) rrSave(s, false, now);
  return ch;
}

// ── 증명 · 되돌림 ───────────────────────────────────────────────────────
const stat = xs => { const n = xs.length; if (!n) return { n: 0, mean: null, t: null }; const m = xs.reduce((a, x) => a + x, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)) : 0; return { n, mean: r3(m), t: sd > 0 ? r2(m / (sd / Math.sqrt(n))) : n > 1 && m !== 0 ? (m > 0 ? 99 : -99) : null }; };
export const rrShadow = (s = rrLoad()) => s.pr.filter(p => !p[5] && p[0] * 60e3 >= (s.from || 0));
export const rrLiveRows = (s = rrLoad()) => s.pr.filter(p => p[5] && p[0] * 60e3 >= (s.liveAt || 0));
export function rrProof(s = rrLoad()) { const st = stat(rrShadow(s).map(p => p[4] - p[3])); return { ...st, ok: st.n >= RR.proofN && st.mean > 0 && st.t > RR.proofT }; }
// 5분마다: 그림자 → 실전 (🧮 심판 'tk:rr15') · 실전 최근 20번 평균 차이 < 0 → 예전으로
export function rrJudge(cfg, now = Date.now(), s = rrLoad(), say = null) {
  if (rrMode(cfg) !== 'auto') return s.live ? 'live(쉼)' : 'shadow';
  if (!s.live) {
    const P = rrProof(s);
    if (P.ok && refOk('tk:rr15', () => ({ rows: rrShadow(s).map(p => ({ k: `${p[1]}|${p[0]}`, m: p[1], at: p[0] * 60e3, v: r3(p[4] - p[3]) })), n: P.n, t: P.t }), { ko: '📐 목표 1.5배', now })) {
      s.live = 1; s.liveAt = now; rrSave(s, true, now);
      try { say?.(`📐 유진 목표 1.5배: 증명됨 (${P.n}번 · 평균 차이 +${P.mean}%p · t ${P.t}) → 기술 길은 비용 뺀 목표 ≥ 손절 × ${RR.k} (모자라면 넓힘 · 상한 넘으면 안 삼)`); } catch { /* 말만 */ }
      return 'live';
    }
    return 'shadow';
  }
  const L = rrLiveRows(s).slice(-RR.revN), st = stat(L.map(p => p[4] - p[3]));
  if (st.n >= RR.revN && st.mean < 0) {
    s.live = 0; s.rev = now; s.from = now; rrSave(s, true, now);
    try { say?.(`📐 유진 목표 1.5배: 실전 최근 ${st.n}번 평균 차이 ${st.mean}%p < 0 → 예전 목표로 되돌림 (그림자에서 다시 증명)`); } catch { /* 말만 */ }
    return 'shadow';
  }
  return 'live';
}
export const rrLive = (cfg, s = rrLoad()) => rrMode(cfg) === 'auto' && !!s.live;

// ── 화면 (서버 → 폰 작게) ───────────────────────────────────────────────
export function rrView(cfg = {}, now = Date.now(), s = rrLoad()) {
  const md = rrMode(cfg), P = rrProof(s), L = stat(rrLiveRows(s).slice(-RR.revN).map(p => p[4] - p[3])), wk = Math.round((now - 7 * 864e5) / 60e3);
  const e7 = s.e.filter(x => x[0] >= wk), cnt = k => e7.filter(x => x[1] === k).length;
  return { md, on: md === 'auto' && s.live ? 1 : 0, n: P.n, m: P.mean, t: P.t, ln: L.n, lm: L.mean, w: cnt('w'), s: cnt('s'), rev: Math.round((s.rev || 0) / 60e3) };
}
export function rrIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || v === '' || !fin(+v) ? null : +v), nz = v => Math.max(0, Math.round(nn(v) || 0));
  return { md: RR_MODES.includes(x.md) ? x.md : 'auto', on: x.on ? 1 : 0, n: nz(x.n), m: nn(x.m), t: nn(x.t), ln: nz(x.ln), lm: nn(x.lm), w: nz(x.w), s: nz(x.s), rev: nz(x.rev) };
}
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`);
export function rrLine(v) {
  if (!v) return '';
  if (v.md === 'off') return '📐 목표 1.5배: 끔 (예전 목표 ≈ 손절)';
  const st = v.on ? `실전 (최근 ${v.ln}번 차이 ${sg(v.lm)}%p) · 7일 목표 넓힘 ${v.w} · 안 삼 ${v.s}` : `${v.md === 'shadow' ? '기록만' : '그림자'} ${Math.min(v.n, RR.proofN)}/${RR.proofN} · 차이 ${sg(v.m)}%p · t ${v.t ?? '—'}`;
  return `📐 목표 1.5배 (비용 뺀 목표 ≥ 손절 × ${RR.k} · 넓힌 손절 > 목표 상한이면 안 삼): ${st}`;
}
