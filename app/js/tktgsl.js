// 🎯 v228.x 유진 기술 길 목표 ≥ 손절 (대표님 결정 3 · ⚙ tkTgSl 'live' 기본 | 'off')
//  🧯 하람 사고 (니어프로토콜 📐 ADX 추세 시작 · 목표 +0.49% · 손절 −0.72% → 손절) : 이겨도 손절보다 작게 버는 계획
//  실전 계획(livePlan · 목표 1.5배 뒤)의 목표 < 손절이면
//   ① 손절을 좁힘: 새 손절 = max(목표, 왕복 × 2, 0.5%) — 그 길의 최소 폭 이상이고 원래 손절보다 좁을 때만 (넓히지 않음 · 크기는 원래 손절로 셈 → 안 키움)
//   ② 안 되면 안 삼 '🎯 목표<손절 건너뜀' (흔들림으로 넓힌 손절은 좁히지 않음 → 안 삼)
//  건너뛴 신호는 신호 다음 1분봉부터 같은 체결 규칙(ttSim)으로 '샀다면' 채점 → 📐 카드 한 줄 (오늘 좁힘 · 건너뜀 · 7일 샀다면 평균)
//  저장 'tkTgSlSt' (💾 LEVER_KEYS) · 새 요청·새 시계 없음 (기술 길 틱에서 채점)
import { load, save, roWatch } from './store.js';
import { ttSim } from './tktime.js';

const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
export const TG = Object.freeze({ key: 'tkTgSlSt', floor: 0.5, rtK: 2, keepW: 200, keepD: 8, q: 100, expMin: 40, ko: '🎯 목표<손절 건너뜀' });
export const tgMode = cfg => (cfg?.tkTgSl === 'off' ? 'off' : 'live');
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── 계획 (순수): plan { tg, sl, sl0?, vw?, mw? } · o { rt(왕복 %), min(그 길 손절 최소 %) }
//  → { plan, act: ''(그대로) | 'tight'(손절 좁힘) | 'skip', why }
export function tgFit(plan, o = {}) {
  const tg = +plan?.tg, sl = +plan?.sl;
  if (!(tg > 0) || !(sl > 0) || tg >= sl - 1e-9) return { plan, act: '', why: '' };
  const rt = fin(+o.rt) && +o.rt > 0 ? +o.rt : 0.18, lo = Math.max(TG.floor, TG.rtK * rt, fin(+o.min) ? +o.min : 0);
  // 🔧 검토: 새 손절은 최소 폭(lo) ≤ 새 손절 ≤ 목표 (목표를 소수 셋째 자리로 내림 · 올림하면 목표 소수가 길 때 괜히 건너뜀)
  const nsl = lo <= tg + 1e-9 ? Math.max(lo, Math.floor(tg * 1e3 + 1e-6) / 1e3) : Infinity;
  if (plan.vw) return { plan, act: 'skip', why: `${TG.ko} (목표 +${r2(tg)}% < 흔들림으로 넓힌 손절 −${r2(sl)}%)` };
  if (!fin(nsl) || nsl > tg + 1e-9 || !(nsl < sl - 1e-9)) return { plan, act: 'skip', why: `${TG.ko} (목표 +${r2(tg)}% < 손절 −${r2(sl)}% · 최소 폭 −${r2(lo)}%)` };
  return { plan: { ...plan, sl: nsl, sl0: +plan.sl0 > 0 ? +plan.sl0 : sl, tgs: sl }, act: 'tight', why: `🎯 목표 ≥ 손절: 손절 −${r2(sl)}% → −${r2(nsl)}% (목표 +${r2(tg)}%)` };
}

// ── 저장 { d: { 날: [좁힘, 건너뜀] }, w: [[분, 코인, 샀다면 d(체결 안 됨 null)]] } ─────────
let S = null;
export function tgLoad() {
  if (S) return S;
  let v = null; try { v = load(TG.key, null); } catch { v = null; }
  v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  S = { d: v.d && typeof v.d === 'object' && !Array.isArray(v.d) ? v.d : {}, w: Array.isArray(v.w) ? v.w.filter(x => Array.isArray(x) && fin(+x[0])) : [], at: 0 };
  return S;
}
export const tgReset = () => { S = null; };
export function tgSave(s = tgLoad(), force = false, now = Date.now()) {
  if (!force && now - (s.at || 0) < 30e3) return false;
  s.at = now;
  try { if (roWatch()) return false; } catch { /* 그대로 */ }
  for (const k of Object.keys(s.d).sort().slice(0, -TG.keepD)) delete s.d[k];
  s.w = s.w.slice(-TG.keepW);
  try { save(TG.key, { d: s.d, w: s.w }); return true; } catch { return false; }
}
// 셈 (0 좁힘 · 1 건너뜀)
export function tgCount(i, now = Date.now(), s = tgLoad()) { const d = kd(now), v = Array.isArray(s.d[d]) ? s.d[d] : [0, 0]; v[i] = (+v[i] || 0) + 1; s.d[d] = v; tgSave(s, true, now); }

// ── 건너뛴 신호 '샀다면' (q: { m, a, e, j0t, plan }) ──────────────────────
export function tgQueue(R, q, now = Date.now()) {
  if (!R || !q?.m || !(q.e > 0) || !q.plan) return false;
  (R.tgq ||= []).push({ ...q, exp: now + ((+q.plan.mm || 30) + TG.expMin) * 60e3 });
  if (R.tgq.length > TG.q) R.tgq.splice(0, R.tgq.length - TG.q);
  return true;
}
const idx = (Sb, t) => { for (let k = Sb.n - 1; k >= 0 && Sb.t[k] >= t; k--) if (Sb.t[k] === t) return k; return -1; };
export function tgResolve(R, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }, s = tgLoad()) {
  const keep = []; let ch = 0;
  for (const q of R?.tgq || []) {
    const Sb = R.B?.[q.m]?.S; let done = false;
    if (Sb?.n) {
      const j0 = idx(Sb, q.j0t);
      if (j0 >= 0) { const r = ttSim(Sb, j0, q.e, q.plan, { cost }); if (r) { s.w.push([Math.round(q.a / 60e3), String(q.m).replace(/^KRW-/, ''), r.fill ? r3(r.d) : null]); ch = 1; done = true; } }
      else if (Sb.t[Sb.n - 1] > q.j0t) done = true;
    }
    if (!done && now < q.exp) keep.push(q);
  }
  if (R) R.tgq = keep;
  if (ch) tgSave(s, false, now);
  return ch;
}

// ── 화면 (서버 → 폰 작게) ────────────────────────────────────────────────
export function tgView(cfg = {}, now = Date.now(), s = tgLoad()) {
  const d = s.d[kd(now)] || [0, 0], wk = Math.round((now - 7 * 864e5) / 60e3), W = s.w.filter(x => x[0] >= wk), F = W.filter(x => fin(x[2])).map(x => x[2]);
  return { md: tgMode(cfg), t: +d[0] || 0, s: +d[1] || 0, n: W.length, f: F.length, m: F.length ? r3(F.reduce((a, b) => a + b, 0) / F.length) : null, w: F.filter(x => x > 0).length };
}
export function tgIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || v === '' || !fin(+v) ? null : +v), nz = v => Math.max(0, Math.round(nn(v) || 0));
  return { md: x.md === 'off' ? 'off' : 'live', t: nz(x.t), s: nz(x.s), n: nz(x.n), f: nz(x.f), m: nn(x.m), w: nz(x.w) };
}
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`);
export function tgLine(v) {
  if (!v) return '';
  if (v.md === 'off') return '🎯 목표 ≥ 손절: 끔 (예전대로)';
  return `🎯 목표 ≥ 손절: 오늘 손절 좁힘 ${v.t} · 건너뜀 ${v.s} · 7일 건너뛴 ${v.n}건 샀다면 ${v.f ? `평균 ${sg(v.m)}% (이김 ${v.w}/${v.f})` : '채점 전'}`;
}
