// 🟢 v208 매매법 17개 바로 실전 (대표님 결정: "이미 증명된 매매법이니 바로 도입")
//  📚 공부 자리(setups2.js 17개)는 믿을 성적을 기다리지 않고 바로 살 자리로 씀. 단:
//   ① 자리마다 첫 20번 실제 거래는 크기 ×0.5
//   ② 빗썸 1년 시험(5분봉 · 비용 뺌)이 계산됐고 확실히 손해(줄인 평균 + 표준오차 < 0 · 30번↑)면 뺌 → 성적이 없으면(켜고 약 1시간) ×0.5 로 삼
//   ③ 자리마다 최근 15번 합계가 − 면 3일 쉼 (쉰 뒤엔 그 뒤 거래로 새로 셈)
//   ④ 회의·합의·확신도·block()·손절 상한 1.2%·호가·감점·큰 악재·🧨 는 그대로 (풀린 건 '믿을 성적 + 기대 ≥ 문턱' 하나뿐)
//  계산만 (AI 0원 · 새 요청 0)
import { load, save } from './store.js';
import { S2_IDS } from './setups2.js';
import { binAggs, aggSum } from './robust.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const S2L = Object.freeze({ firstN: 20, half: 0.5, badN: 30, kAll: 40, prior: -0.05, restN: 15, restDays: 3, key: 's2Rest' });
export const S2_SET = new Set(S2_IDS);
export const isS2 = id => S2_SET.has(String(id ?? '').split('@')[0]);

// ② 1년 시험 성적 (전체 코인 · 시간 칸 [n, 합, 제곱합] 합침) → { n, m(줄인 평균), se, bad, src }
//  5분봉(r5) 이 30번 모자라면 15분봉 1년(r15) 로 · 🔭 미래 엿보기 걸림이면 '모름'(안 뺌)
let MEMO = { st: null, at: null, out: {} };
export function s2Bad(st, id) {
  const base = String(id ?? '').split('@')[0];
  if (!st || st.leak) return { n: 0, m: null, se: null, bad: false };
  if (MEMO.st !== st || MEMO.at !== st.at) MEMO = { st, at: st.at, out: {} };
  if (MEMO.out[base]) return MEMO.out[base];
  const pool = rk => { const xs = []; for (const rec of Object.values(st.coins || {})) { const b = rec?.[rk]?.b?.[base]; if (b) xs.push(...binAggs(b).map(x => x.a)); } return aggSum(xs); };
  let a = pool('r5'), src = 5;
  if (!(a[0] >= S2L.badN)) { const b = pool('r15'); if (b[0] >= S2L.badN) { a = b; src = 15; } }
  const n = a[0] || 0;
  if (!(n >= S2L.badN)) return (MEMO.out[base] = { n, m: null, se: null, bad: false });
  const raw = a[1] / n, v = n > 1 ? Math.max(0, (a[2] - a[1] * a[1] / n) / (n - 1)) : 0, se = Math.sqrt(v / n);
  const m = (a[1] + S2L.kAll * S2L.prior) / (n + S2L.kAll);
  return (MEMO.out[base] = { n, m: r3(m), raw: r3(raw), se: r3(se), bad: m + se < 0, src });
}

// 실제 거래 (지금 모드 · 수동 정리 뺌) 중 이 자리
//  🔧 v210 검사: 시간봉 변형(id@1m · id@15m)도 같은 매매법으로 셈 (×0.5 횟수·쉼 모두)
const baseOf = id => String(id ?? '').split('@')[0];
const mine = (trades, id, mode) => { const b = baseOf(id); return (trades || []).filter(t => t && t.su != null && baseOf(t.su) === b && !t.gone && (!mode || t.mode === mode)); };
export const s2Count = (trades, id, mode) => mine(trades, id, mode).length;

// ③ 자리별 쉼 (저장: { [id]: { until, at, why } | { reset } })
export function s2Rest(trades, id, mode, now = Date.now(), st = null) {
  if (!isS2(id)) return null;
  id = baseOf(id);
  const s = st || load(S2L.key, {}), x = s[id];
  if (x?.until > now) return x;
  if (x?.until && x.until <= now) { s[id] = { reset: x.until }; if (!st) save(S2L.key, s); }
  const since = s[id]?.reset || 0, a = mine(trades, id, mode).filter(t => !(Date.parse(t.at) <= since)).slice(-S2L.restN);
  if (a.length < S2L.restN) return null;
  const sum = r3(a.reduce((t, z) => t + (fin(z.pct) ? z.pct : 0), 0));
  if (!(sum < 0)) return null;
  s[id] = { until: now + S2L.restDays * 86400e3, at: now, why: `최근 ${a.length}번 합계 ${sum}%` };
  if (!st) save(S2L.key, s);
  return s[id];
}

// 🔧 v210 검사: 쉬는 중인지 읽기만 (회의 길·후보 채우기에서 빼서 AI 비용 아낌 · 쉼을 새로 정하는 건 살 때 s2Rest)
let RM = { at: 0, v: {} };
export function s2Resting(id, now = Date.now()) {
  if (!isS2(id)) return false;
  try { if (!(now - RM.at < 2000 && now >= RM.at)) RM = { at: now, v: load(S2L.key, {}) || {} }; return RM.v[baseOf(id)]?.until > now; } catch { return false; }
}
export const s2RestMemoClear = () => { RM = { at: 0, v: {} }; };

// 살 때 한 번에: { rest, n, half, m(크기 배수), why } | null (공부 자리 아님)
export function s2Gate(id, trades, mode, now = Date.now(), st = null) {
  if (!id || !isS2(id)) return null;
  const rest = s2Rest(trades, id, mode, now, st), n = s2Count(trades, id, mode), half = n < S2L.firstN;
  return { id, rest, n, half, m: half ? S2L.half : 1, why: half ? `🟢 새 매매법 첫 ${S2L.firstN}번 (${n}/${S2L.firstN}) ×${S2L.half}` : '' };
}

// 📐 카드 표시: '🟢 실전 (첫 20번 절반 · n/20)' · '⛔ 1년 시험 손해라 뺌' · '😴 3일 쉼'
export function s2Badge(id, st, trades = [], mode = '', now = Date.now()) {
  if (!isS2(id)) return '';
  const b = s2Bad(st, id);
  if (b.bad) return '⛔ 1년 시험 손해라 뺌';
  let r = null; try { const x = load(S2L.key, {})[baseOf(id)]; r = x?.until > now ? x : null; } catch { r = null; }
  if (r) return `😴 3일 쉼 (${r.why})`;
  const n = s2Count(trades, id, mode);
  return n < S2L.firstN ? `🟢 실전 (첫 ${S2L.firstN}번 절반 · ${n}/${S2L.firstN})` : '🟢 실전';
}

// 🟢 v211 회의 점수 가점 (s2code.js 에서도 씀 · 회의 길이 가볍게 부르게 여기 둠)
export const S2B = Object.freeze({ bonus: 0.3, n: 10 });
const mdOf = m => (m === 'live' ? 'live' : m === 'hand' ? 'hand' : 'dry');
// 그 매매법 자기 실전 기록 (지금 모드 · 모든 길 · 시간봉 변형 포함)
export function s2Own(id, trades = [], mode = 'dry') {
  const b = baseOf(id), xs = (trades || []).filter(t => t && t.su != null && baseOf(t.su) === b && !t.gone && fin(t.pct) && (!mode || mdOf(t.mode) === mdOf(mode)));
  return { n: xs.length, sum: r3(xs.reduce((s, t) => s + t.pct, 0)) };
}
// 회의 점수 가점 (순수): 매매법 바로 실전 자리 · 자기 기록 10번↑ · 합계 ≥ 0 → +0.3 · 아니면 0
export function s2MeetBonus(su, trades = [], mode = 'dry') {
  try {
    if (!su?.id || su.s2 !== 1 || !isS2(su.id)) return 0;
    const o = s2Own(su.id, trades, mode);
    return o.n >= S2B.n && o.sum >= 0 ? S2B.bonus : 0;
  } catch { return 0; }
}
