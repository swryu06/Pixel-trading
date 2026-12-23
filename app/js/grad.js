// 🎓 v211 고정 크기 매수 길 졸업 (코드 · AI 0원 · 작은 저장 'laneGrad')
//  🔁 재진입 · 🆕 신규 상장 · 📦 박스 매매 · 📢 업비트 상장 공지 = 늘 ×0.5 · ⚡ 빠른 돌파 = 늘 ×0.25
//   → 그 길로 실제 거래(지금 모드 · 수동 정리 뺌) 20번↑ · 비용 뺀 합계 ≥ 0 · 평균 t ≥ 1 · 🧪 운 거르기(앞학습·뒤시험)가 '안 됨'이 아님 → 졸업
//   · 졸업 크기: ×1 (⚡ 빠른 돌파는 한 칸만: ×0.5) · 졸업 뒤 첫 10번은 졸업 크기 × 0.75
//   · 최근 20번 합계 < 0 → 자동으로 예전 크기 (그 뒤 거래로 새로 셈 · 다시 20번 쌓여야 다시 졸업)
//  📐 코드 매수 길(codelane.js clSizeK: 20번↑ · 합계 ≥ 0 → ×1)을 본뜸 · 손절·하루 손실·브레이커·막힘은 하나도 안 바꿈 (크기만)
import { load, save } from './store.js';
import { verdict } from './robust.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const GRAD = Object.freeze({
  key: 'laneGrad', minN: 20, tMin: 1, firstN: 10, firstK: 0.75, backN: 20,
  lanes: Object.freeze({
    reentry: Object.freeze({ base: 0.5, up: 1, ko: '🔁 익절 뒤 재진입' }),
    newlist: Object.freeze({ base: 0.5, up: 1, ko: '🆕 신규 상장' }),
    grid: Object.freeze({ base: 0.5, up: 1, ko: '📦 박스 매매' }),
    upListing: Object.freeze({ base: 0.5, up: 1, ko: '📢 상장 공지' }),
    fast: Object.freeze({ base: 0.25, up: 0.5, ko: '⚡ 빠른 돌파' }),
  }),
});
const mdOf = mode => (mode === 'live' ? 'live' : 'dry');
const tOf = t => { const x = Date.parse(t?.at); return fin(x) ? x : 0; };
// 그 길의 실제 거래 (지금 모드 · 시각 순)
export const laneTrades = (trades, lane, mode) => (trades || []).filter(t => t && t.via === lane && !t.gone && fin(t.pct) && mdOf(t.mode) === mdOf(mode)).sort((a, b) => tOf(a) - tOf(b));
export function gradStat(xs) {
  const n = xs.length; if (!n) return { n: 0, sum: 0, m: null, t: null };
  const sum = xs.reduce((s, t) => s + t.pct, 0), m = sum / n, v = n > 1 ? xs.reduce((s, t) => s + (t.pct - m) ** 2, 0) / (n - 1) : 0, se = n > 1 ? Math.sqrt(v / n) : 0;
  return { n, sum: r3(sum), m: r3(m), t: se > 0 ? +(m / se).toFixed(2) : m > 0 ? 99 : m < 0 ? -99 : 0 };
}
export const gradLoad = () => { try { const s = load(GRAD.key, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 판정 (순수 · s: 그 길 저장 { on, at, reset, why }) → { k, on, s(바뀐 저장), changed, why, st }
export function gradJudge(lane, trades, mode, s0 = {}, now = Date.now()) {
  const L = GRAD.lanes[lane]; if (!L) return { k: null, on: false, s: s0, changed: '', why: '' };
  const s = { ...(s0 || {}) }, all = laneTrades(trades, lane, mode);
  let changed = '';
  if (s.on) {
    const last = all.filter(t => tOf(t) > (s.at || 0) - 1).slice(-GRAD.backN), after = all.filter(t => tOf(t) >= (s.at || 0));
    const recent = all.slice(-GRAD.backN), rs = gradStat(recent);
    if (recent.length >= GRAD.backN && rs.sum < 0) { s.on = false; s.reset = now; s.why = `최근 ${GRAD.backN}번 합계 ${rs.sum}% < 0 → 예전 크기`; changed = 'off'; }
    else {
      const k = after.length < GRAD.firstN ? r3(L.up * GRAD.firstK) : L.up;
      return { k, on: true, s, changed, why: after.length < GRAD.firstN ? `🎓 졸업 첫 ${GRAD.firstN}번 (${after.length}/${GRAD.firstN}) ×${k}` : `🎓 졸업 ×${k}`, st: gradStat(last) };
    }
  }
  const since = all.filter(t => !(tOf(t) <= (s.reset || 0))), st = gradStat(since);
  let why = `${st.n}/${GRAD.minN}번`;
  if (st.n >= GRAD.minN) {
    if (!(st.sum >= 0)) why = `합계 ${st.sum}% < 0`;
    else if (!(st.t >= GRAD.tMin)) why = `t ${st.t} < ${GRAD.tMin}`;
    else {
      let rb = null; try { rb = verdict(since.map(t => ({ t: tOf(t), net: t.pct }))); } catch { rb = null; }
      if (rb?.st === 'fail') why = `🧪 앞학습·뒤시험 ✗ (${rb.why})`;
      else { s.on = true; s.at = now; s.why = `${st.n}번 합계 +${st.sum}% · t ${st.t}`; changed = 'on'; return { k: r3(L.up * GRAD.firstK), on: true, s, changed, why: `🎓 졸업 (${s.why}) · 첫 ${GRAD.firstN}번 ×${r3(L.up * GRAD.firstK)}`, st }; }
    }
  }
  return { k: L.base, on: false, s, changed, why, st };
}
// 엔진에서: 크기 배수 (실패하면 예전 고정 크기)
export function gradK(lane, trades, mode, now = Date.now(), base = null) {
  const L = GRAD.lanes[lane]; if (!L) return base;
  try {
    const all = gradLoad(), key = `${mdOf(mode)}:${lane}`, j = gradJudge(lane, trades, mode, all[key] || {}, now);
    if (j.changed || JSON.stringify(j.s) !== JSON.stringify(all[key] || {})) { all[key] = j.s; save(GRAD.key, all); }
    return fin(j.k) ? j.k : (base ?? L.base);
  } catch { return base ?? L.base; }
}
// 📋 현황판 한 줄
export function gradBoard(trades, mode, now = Date.now()) {
  const all = gradLoad(), xs = [];
  for (const lane of Object.keys(GRAD.lanes)) {
    const L = GRAD.lanes[lane], j = gradJudge(lane, trades, mode, all[`${mdOf(mode)}:${lane}`] || {}, now);
    xs.push(`${L.ko} ${j.on ? `실전 ×${j.k}` : `그림자 ${Math.min(j.st?.n || 0, GRAD.minN)}/${GRAD.minN} ×${L.base}`}`);
  }
  return `🎓 고정 크기 길 졸업 (20번↑ · 합계 ≥ 0 · t ≥ 1 · 🧪 안 됨 아님 → ×1 · ⚡ ×0.5 · 최근 20번 합계 − 면 되돌림): ${xs.join(' · ')}`;
}
