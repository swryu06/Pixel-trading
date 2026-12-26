// 🎓 v211 고정 크기 매수 길 졸업 (코드 · AI 0원 · 작은 저장 'laneGrad')
//  🔁 재진입 · 🆕 신규 상장 · 📦 박스 매매 · 📢 업비트 상장 공지 = 늘 ×0.5 · ⚡ 빠른 돌파 = 늘 ×0.25
//   → 그 길로 실제 거래(지금 모드 · 수동 정리 뺌) 20번↑ · 비용 뺀 합계 ≥ 0 · 평균 t ≥ 1 · 🧪 운 거르기(앞학습·뒤시험)가 '안 됨'이 아님 → 졸업
//   · 졸업 크기: ×1 (⚡ 빠른 돌파는 한 칸만: ×0.5) · 졸업 뒤 첫 10번은 졸업 크기 × 0.75
//   · 최근 20번 합계 < 0 → 자동으로 예전 크기 (그 뒤 거래로 새로 셈 · 다시 20번 쌓여야 다시 졸업)
//  📐 코드 매수 길(codelane.js clSizeK: 20번↑ · 합계 ≥ 0 → ×1)을 본뜸 · 손절·하루 손실·브레이커·막힘은 하나도 안 바꿈 (크기만)
import { load, save } from './store.js';
import { verdict } from './robust.js';
import { rbNewOk, rbText } from './randbase.js'; // 🎲 v228.45 새 졸업은 무작위 비교도 (짝 20개↑)

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const GRAD = Object.freeze({
  key: 'laneGrad', minN: 20, tMin: 1, firstN: 10, firstK: 0.75, backN: 20,
  // 🔧 v222 운 거르기를 20~39번에도 켬: 40번 전엔 t ≥ 2 + 작은 표본 앞학습·뒤시험이 '됨' · 40번부터 t ≥ 1 + 앞학습·뒤시험 '됨' ('표본 부족'은 졸업 아님)
  //  흔들림 막기: 처음 통과한 뒤 거래가 3번 더 쌓이고 다시 통과해야 졸업 (그 사이 한 번이라도 떨어지면 처음부터)
  tSmall: 2, bigN: 40, small: Object.freeze({ minN: 20, minIs: 12, minOos: 6 }), confirmN: 3,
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
export const laneTrades = (trades, lane, mode) => (trades || []).filter(t => t && t.via === lane && !t.gone && !t.recon && fin(t.pct) && mdOf(t.mode) === mdOf(mode)).sort((a, b) => tOf(a) - tOf(b));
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
  let pass = false;
  if (st.n >= GRAD.minN) {
    const big = st.n >= GRAD.bigN, tNeed = big ? GRAD.tMin : GRAD.tSmall;
    if (!(st.sum >= 0)) why = `합계 ${st.sum}% < 0`;
    else if (!(st.t >= tNeed)) why = `t ${st.t} < ${tNeed}${big ? '' : ` (${GRAD.bigN}번 전)`}`;
    else {
      let rb = null; try { rb = verdict(since.map(t => ({ t: tOf(t), net: t.pct })), big ? {} : GRAD.small); } catch { rb = null; }
      // 🔧 v222 검사: 40번↑인데 기본 검사가 표본 부족이면 20번 기준 검사 + t ≥ 2 로 (경계에서 후보가 지워져 멈추지 않게 · 더 느슨해지지 않음)
      if (big && rb?.st === 'few' && st.t >= GRAD.tSmall) { try { rb = verdict(since.map(t => ({ t: tOf(t), net: t.pct })), GRAD.small); } catch { rb = null; } }
      if (rb?.st !== 'ok') why = `🧪 앞학습·뒤시험 ${rb?.st === 'fail' ? '✗' : '표본 부족'} (${rb?.why || '확인 실패'})`;
      else if (!rbNewOk(lane, mode)) why = rbText(lane, mode); // 🎲 v228.45 무작위보다 나아야 졸업
      else pass = true;
    }
  }
  if (!pass) { if (s.cand) { delete s.cand; } return { k: L.base, on: false, s, changed, why, st }; }
  // 🔧 v222 흔들림 막기: 처음 통과 → 표시만 · 거래 3번 더 쌓인 뒤 다시 통과해야 졸업
  if (!(s.cand?.n > 0) || st.n < s.cand.n) { s.cand = { n: st.n, at: now }; return { k: L.base, on: false, s, changed, why: `🎓 통과 1번째 (${st.n}번) · ${GRAD.confirmN}번 더 쌓인 뒤 다시 보면 졸업`, st }; }
  if (st.n < s.cand.n + GRAD.confirmN) return { k: L.base, on: false, s, changed, why: `🎓 통과 확인 기다림 (${st.n - s.cand.n}/${GRAD.confirmN})`, st };
  delete s.cand;
  s.on = true; s.at = now; s.why = `${st.n}번 합계 +${st.sum}% · t ${st.t}`; changed = 'on';
  return { k: r3(L.up * GRAD.firstK), on: true, s, changed, why: `🎓 졸업 (${s.why}) · 첫 ${GRAD.firstN}번 ×${r3(L.up * GRAD.firstK)}`, st };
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
  return `🎓 고정 크기 길 졸업 (20번↑ · 합계 ≥ 0 · t ≥ 2 (40번↑ t ≥ 1) · 🧪 됨 · 3번 뒤 다시 통과 → ×1 · ⚡ ×0.5 · 최근 20번 합계 − 면 되돌림): ${xs.join(' · ')}`;
}
