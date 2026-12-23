// 🧪 v207 운 거르기 (코드 · AI 0원 · 순수 계산 + 작은 저장 'robust')
//  자료로 스스로 켜지는 장치(📐 자리 성적 믿음 · ⚡ 차트 신호 코드 매수 · 🔬 수빈 규칙 · 🎚 확신도 새 식 · 문턱 맞춤 · 🚀 제안 · 📊 전체 시험 추천)가
//  '운 좋은 한 구간'이나 '딱 그 숫자'에만 기대지 않는지 두 가지로 봄
//   ① 앞학습·뒤시험 (walk-forward): 채점 줄을 시간 순서대로(섞지 않음) 앞 70% · 뒤 30% 로 나눔 · 경계 앞 60분은 뺌(겹친 결과 안 씀)
//      통과 = 뒤 평균(비용 뺌) > 0 · 뒤 t ≥ 1 · 앞 평균 > 0 · 뒤 ≥ 앞 × 0.3 (또는 앞 − 뒤 표준오차 1배 안)
//      줄이 200개↑ 면 앞에서부터 쌓아 가며 뒤 묶음 4개를 차례로 시험 (4개 중 3개↑ +)
//   ② 이웃값 (plateau): 손절 %·문턱 같은 숫자를 ±10%·±20% (또는 ±1·2칸) 바꿔 같은 줄로 다시 채점 → 4개 중 3개↑ + · 이웃 가운데값 ≥ 고른 값 평균의 절반
//   줄이 모자라면 '🧪 표본 부족' → 예전 그대로 (거래 가뭄 방지 · 켜지려는 것만 막음)
//  저장 'robust': { at, day, ms, src:{ 이름: at }, items:{ key: { st:'ok'|'fail'|'few', ko, why, wf, pl, at, on } } } (다시 계산하면 됨 · 백업 안 함)
import { load, save } from './store.js';

const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
export const RB = Object.freeze({
  oosFrac: 0.3, minN: 40, minIs: 20, minOos: 15, tMin: 1, oosK: 0.3, seK: 1, embargoMs: 60 * 60e3,
  kfMin: 200, k: 4, kfPass: 0.75, nbPass: 3, nbMed: 0.5, nbF: Object.freeze([0.8, 0.9, 1.1, 1.2]),
  bins: Object.freeze([0.4, 0.7]), // 묶음 저장(코인×자리)용 시간 칸: 가장 오래된 40% · 가운데 30% · 최근 30%
  key: 'robust', everyH: 6, freshH: 7,
});

// ── 기본 통계 (묶음 [n, 합, 제곱합]) ──────────────────────────────────────────
export const agg0 = () => [0, 0, 0];
export const aggAdd = (a, x) => { a[0]++; a[1] += x; a[2] += x * x; return a; };
export const aggSum = (xs) => xs.reduce((a, b) => (b ? [a[0] + (b[0] || 0), a[1] + (b[1] || 0), a[2] + (b[2] || 0)] : a), agg0());
export function statA(a) {
  const n = a?.[0] || 0; if (!n) return { n: 0, m: null, se: null, t: null };
  const m = a[1] / n, v = n > 1 ? Math.max(0, (a[2] - a[1] * a[1] / n) / (n - 1)) : 0, se = n > 1 ? Math.sqrt(v / n) : null;
  return { n, m: r3(m), se: se == null ? null : r3(se), t: se > 0 ? r2(m / se) : m > 0 ? 99 : m < 0 ? -99 : 0 };
}

// ── 시간 칸 (코인×자리 성적을 작게 저장할 때) ──────────────────────────────────
//  나이(끝 시각 − 그 줄 시각) ÷ 기간 → 칸 0(오래됨)·1·2(최근 30%) · 칸마다 [n, 합, 제곱합] = 9칸 배열
export function binOf(t, end, span, B = RB.bins) {
  if (!(span > 0) || !fin(t) || !fin(end)) return 0;
  const pos = 1 - (end - t) / span; let k = 0; for (const e of B) if (pos >= e) k++; return k;
}
export function binAdd(arr, t, end, span, net) {
  if (!fin(net)) return arr;
  const a = arr || new Array((RB.bins.length + 1) * 3).fill(0), k = binOf(t, end, span) * 3;
  a[k]++; a[k + 1] = r3(a[k + 1] + net); a[k + 2] = r3(a[k + 2] + net * net); return a;
}
export const binMerge = (a, b) => { if (!b) return a; const o = a ? a.slice() : new Array(b.length).fill(0); for (let i = 0; i < b.length; i++) o[i] = r3((o[i] || 0) + (b[i] || 0)); return o; };
export const binAggs = arr => { const out = []; for (let i = 0; i + 2 < (arr?.length || 0); i += 3) out.push({ t: i / 3, a: [arr[i] || 0, arr[i + 1] || 0, arr[i + 2] || 0] }); return out; };

// ── ① 앞학습·뒤시험 ─────────────────────────────────────────────────────────
//  rows: [{ t, net }] (줄) 또는 [{ t, a:[n,합,제곱합] }] (시간 칸) · o.cut: 이 시각 뒤 줄은 뺌(48시간 빼기 등) · o.embargoMs: 경계 앞 빼는 시간
//  → { st:'ok'|'fail'|'few', ok, is, oos, n, kf, why }
const toAggs = (rows, cut) => (rows || []).filter(r => r && fin(r.t) && (!fin(cut) || r.t <= cut)).map(r => (Array.isArray(r.a) ? { t: r.t, a: r.a } : fin(r.net) ? { t: r.t, a: [1, r.net, r.net * r.net] } : null)).filter(r => r && r.a[0] > 0).sort((x, y) => x.t - y.t);
export function wfTest(rows, o = {}) {
  const K = { ...RB, ...o }, A = toAggs(rows, o.cut), N = A.reduce((s, r) => s + r.a[0], 0);
  const few = why => ({ st: 'few', ok: false, n: N, is: null, oos: null, kf: null, why });
  if (N < K.minN) return few(`표본 ${N}/${K.minN}`);
  // 경계: 뒤 30% 가 시작하는 줄(칸)
  let c = 0, s = A.length; for (let i = A.length - 1; i >= 0; i--) { c += A[i].a[0]; s = i; if (c >= K.oosFrac * N) break; }
  if (s === 0) s = Math.min(1, A.length - 1); // 칸이 하나뿐이면 나눌 수 없음
  const t0 = A[s].t, emb = fin(K.embargoMs) && Array.isArray(rows) && !Array.isArray(rows[0]?.a) ? K.embargoMs : 0;
  const isA = aggSum(A.slice(0, s).filter(r => !(emb && r.t > t0 - emb)).map(r => r.a)), ooA = aggSum(A.slice(s).map(r => r.a));
  const is = statA(isA), oos = statA(ooA);
  if (is.n < K.minIs || oos.n < K.minOos) return { ...few(`앞 ${is.n}/${K.minIs} · 뒤 ${oos.n}/${K.minOos}`), is, oos };
  // 쌓아 가며 시험 (줄이 많을 때): 앞에서부터 k+1 묶음 → 뒤 k 묶음 각각
  let kf = null;
  if (N >= K.kfMin) {
    const G = []; if (A.length <= K.k + 1) for (const r of A) G.push(r.a);
    else { const per = N / (K.k + 1); let g = agg0(), acc = 0; for (const r of A) { g = aggSum([g, r.a]); acc += r.a[0]; if (acc >= per * (G.length + 1) && G.length < K.k) { G.push(g); g = agg0(); } } if (g[0]) G.push(g); }
    const tests = G.slice(1).map(g => statA(g)).filter(x => x.n > 0), pos = tests.filter(x => x.m > 0).length;
    kf = { k: tests.length, pos, ok: tests.length < 2 || pos >= Math.ceil(K.kfPass * tests.length) };
  }
  let why = '', ok = false;
  if (!(oos.m > 0)) why = `뒤 ${pc(oos.m)} ≤ 0`;
  else if (!(oos.t >= K.tMin)) why = `뒤 t ${oos.t} < ${K.tMin} (운일 수 있음)`;
  else if (!(is.m > 0)) why = `앞 ${pc(is.m)} ≤ 0`;
  else if (!(oos.m >= K.oosK * is.m || oos.m >= is.m - K.seK * (oos.se || 0))) why = `뒤 ${pc(oos.m)} 가 앞 ${pc(is.m)} 보다 많이 나쁨`;
  else if (kf && !kf.ok) why = `쌓아 가며 시험 ${kf.pos}/${kf.k} 만 +`;
  else { ok = true; why = `앞 ${pc(is.m)} → 뒤 ${pc(oos.m)} (t ${oos.t})${kf ? ` · 쌓아 가며 ${kf.pos}/${kf.k}` : ''}`; }
  return { st: ok ? 'ok' : 'fail', ok, n: N, is, oos, kf, why };
}
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');

// ── ② 이웃값 ────────────────────────────────────────────────────────────────
//  center: 고른 값 평균 · nb: [이웃 평균 | { m, n }] (4개 권장) → { st, ok, vals, med, why }
export function plateauTest(center, nb, o = {}) {
  const K = { ...RB, ...o }, vals = (nb || []).map(x => (fin(x) ? x : fin(x?.m) && (x.n == null || x.n > 0) ? x.m : null)).filter(fin).map(r3);
  if (!fin(center) || vals.length < Math.min(4, K.nbPass + 1)) return { st: 'few', ok: false, vals, med: null, why: '이웃값 표본 부족' };
  const srt = vals.slice().sort((a, b) => a - b), med = r3(srt.length % 2 ? srt[(srt.length - 1) / 2] : (srt[srt.length / 2 - 1] + srt[srt.length / 2]) / 2);
  const pos = vals.filter(v => v > 0).length, need = Math.max(K.nbPass, Math.ceil(vals.length * 0.75));
  let ok = false, why;
  if (!(center > 0)) why = `고른 값 ${pc(r3(center))} ≤ 0`;
  else if (pos < need) why = `이웃값 ${pos}/${vals.length} 만 +`;
  else if (med < K.nbMed * center) why = `이웃 가운데 ${pc(med)} < 고른 값 ${pc(r3(center))}의 절반`;
  else { ok = true; why = `이웃값 ${pos}/${vals.length} + · 가운데 ${pc(med)}`; }
  return { st: ok ? 'ok' : 'fail', ok, vals, med, why };
}

// ── 합친 판정 ───────────────────────────────────────────────────────────────
//  rows: 채점 줄 · o.nb/o.center: 이웃값 (없으면 앞학습·뒤시험만) → { st, ok, wf:{is,oos,n}, plateau:{vals}, why, badge }
export function verdict(rows, o = {}) {
  const w = wfTest(rows, o), p = o.nb ? plateauTest(fin(o.center) ? o.center : w.is && w.oos ? (w.is.m * w.is.n + w.oos.m * w.oos.n) / (w.is.n + w.oos.n) : null, o.nb, o) : null;
  let st = w.st;
  if (st === 'ok' && p && p.st === 'fail') st = 'fail';
  const why = st === 'few' ? `표본 부족 (${w.why})` : [w.why, p && p.st !== 'few' ? p.why : ''].filter(Boolean).join(' · ');
  const v = { st, ok: st === 'ok', wfOk: w.ok, wf: { is: w.is, oos: w.oos, n: w.n, ...(w.kf ? { kf: w.kf } : {}) }, plateau: p ? { st: p.st, vals: p.vals, med: p.med } : null, why };
  return { ...v, badge: rbBadge(v) };
}
export function rbBadge(v) {
  if (!v || !v.st) return '';
  if (v.st === 'few') return '🧪 표본 부족';
  const p = !v.plateau || v.plateau.st === 'few' ? '' : v.plateau.st === 'ok' ? ' · 이웃값 ✓' : ' · 이웃값 ✗';
  return `🧪 앞학습·뒤시험 ${v.wfOk ? '✓' : '✗'}${p}`;
}

// ── 문턱 맞춤용 (🎚 확신도 문턱 · 💪 기대 문턱): 문턱을 내리는(느슨하게 하는) 이동만 검사 ─────────────
//  rows: [{ at, pct, ... }] · val: 줄 → 값 · table: tuneBy 표 { T: { avg, keep, days } } · o.pick: 줄 → 그 줄로 고른 문턱 (tuneBy 의 best)
//  🔧 v207 검토: 고르는 데 쓴 자료로 시험하지 않음 → 시간 순 앞 70% 로만 문턱 T_is 를 고르고 뒤 30% 에서 T_is 로 남는 줄 평균 > 0 (t ≥ 1)
//   · 전체로 고른 T 가 T_is ±1칸 안일 때만 통과 · 이웃 칸(±1·2칸) 평균도 봄 · 앞 구간에서 고를 수 없으면 표본 부족(예전 그대로)
export function tuneCheck(rows, cands, T, table, val, o = {}) {
  const K = { ...RB, ...o }, R = (rows || []).filter(r => r && fin(r.at) && fin(r.pct) && fin(val(r))).sort((a, b) => a.at - b.at);
  const few = why => ({ st: 'few', ok: false, wfOk: false, wf: { is: null, oos: null, n: R.length }, plateau: null, why: `표본 부족 (${why})`, badge: '🧪 표본 부족' });
  if (R.length < K.minN) return few(`표본 ${R.length}/${K.minN}`);
  const s = Math.max(1, Math.min(R.length - 1, Math.round(R.length * (1 - K.oosFrac)))), t0 = R[s].at;
  const isR = R.slice(0, s).filter(r => !(fin(K.embargoMs) && r.at > t0 - K.embargoMs)), ooR = R.slice(s);
  let Tis = null; try { Tis = typeof o.pick === 'function' ? o.pick(isR) : null; } catch { Tis = null; }
  if (Tis == null || !cands.includes(Tis)) return few('앞 구간에서 고를 문턱 없음');
  const st = xs => statA(aggSum(xs.map(r => [1, r.pct, r.pct * r.pct])));
  const is = st(isR.filter(r => val(r) >= Tis - 1e-9)), oos = st(ooR.filter(r => val(r) >= Tis - 1e-9));
  if (oos.n < K.minOos) return { ...few(`뒤 ${oos.n}/${K.minOos}`), wf: { is, oos, n: R.length } };
  const i = cands.indexOf(T), j = cands.indexOf(Tis), near = i >= 0 && Math.abs(i - j) <= 1;
  let wfOk = false, why;
  if (!(oos.m > 0)) why = `앞에서 고른 ${Tis} → 뒤 ${pc(oos.m)} ≤ 0`;
  else if (!(oos.t >= K.tMin)) why = `앞에서 고른 ${Tis} → 뒤 t ${oos.t} < ${K.tMin} (운일 수 있음)`;
  else if (!near) why = `앞 구간만으로 고르면 ${Tis} (옮길 ${T} 와 1칸 넘게 다름)`;
  else { wfOk = true; why = `앞에서 고른 ${Tis} → 뒤 ${pc(oos.m)} (t ${oos.t})`; }
  const nb = [-2, -1, 1, 2].map(d => cands[i + d]).filter(x => x != null).map(x => table?.[x]?.avg).filter(fin);
  const p = nb.length >= 2 ? plateauTest(table?.[T]?.avg, nb, { ...o, nbPass: 1 }) : null;
  const stt = !wfOk ? 'fail' : p && p.st === 'fail' ? 'fail' : 'ok';
  const v = { st: stt, ok: stt === 'ok', wfOk, wf: { is, oos, n: R.length, Tis }, plateau: p ? { st: p.st, vals: p.vals, med: p.med } : null, why: [why, p && p.st !== 'few' ? p.why : ''].filter(Boolean).join(' · ') };
  return { ...v, badge: rbBadge(v) };
}

// ── 저장 (상태판) ───────────────────────────────────────────────────────────
let memo = null, memoAt = 0;
export function rbState() {
  const now = Date.now(); if (memo && now - memoAt < 30e3) return memo;
  let s; try { s = load(RB.key, null); } catch { s = null; }
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = { items: {}, src: {} };
  s.items ||= {}; s.src ||= {};
  memo = s; memoAt = now; return s;
}
export function rbSave(s) { memo = s; memoAt = Date.now(); try { save(RB.key, s); } catch { /* 기록만 */ } return s; }
export const rbReset = () => { memo = null; memoAt = 0; };
export const rbItem = key => rbState().items?.[key] || null;
export const rbStatus = key => rbItem(key)?.st || null;
// 막힘: 판정이 '안 됨'(fail) 이면 막음 · 새로 켜지려는 것(판정 목록에 없음)은 그 장치 검사가 최근에 돌았으면 처음 본 뒤 한 번의 검사까지만 막음
//  🔧 v207 검토: 처음 본 시각(seen)을 적고, 그 뒤 검사가 한 번 돌았는데도 목록에 없으면(판정 자료가 모자람) 더는 안 막음 (영구 막기 방지)
//  표본 부족·검사 전(앱 처음 · 시험)은 예전 그대로
export function rbBlocked(key, now = Date.now()) {
  try {
    const s = rbState(), x = s.items?.[key];
    if (x) return x.st === 'fail';
    const src = String(key).split(':')[0], at = s.src?.[src];
    if (!(fin(at) && now - at < RB.freshH * 3600e3 && !!s.strict?.[src])) return false;
    s.seen ||= {}; let f = s.seen[key];
    if (!fin(f)) { f = s.seen[key] = now; rbSave(s); }
    return !(at > f) && now - f < RB.freshH * 3600e3;
  } catch { return false; }
}
// 개수: 막는 판정만 (on:false 인 보여 주기용 판정은 뺌)
export function rbCounts(s = rbState(), pre = '') {
  const c = { ok: 0, fail: 0, few: 0 };
  for (const [k, x] of Object.entries(s.items || {})) if ((!pre || k.startsWith(pre)) && x?.on !== false && c[x?.st] != null) c[x.st]++;
  return c;
}
// 카드 한 줄 (앞 글자 pre 로 고름)
export function rbChip(pre, s = rbState()) {
  const c = rbCounts(s, pre); if (!(c.ok + c.fail + c.few)) return '';
  return `🧪 운 거르기: 통과 ${c.ok} · 그림자로 ${c.fail} · 표본 부족 ${c.few}`;
}
export function rbBoardText(s = rbState(), now = Date.now()) {
  const c = rbCounts(s); if (!s.at) return '🧪 운 거르기 (앞학습·뒤시험 · 이웃값): 아직 검사 전';
  const ago = Math.max(0, Math.round((now - s.at) / 3600e3));
  return `🧪 운 거르기 (앞학습·뒤시험 · 이웃값): 통과 ${c.ok} · 그림자로 ${c.fail} · 표본 부족 ${c.few} · ${ago}시간 전 검사${fin(s.ms) ? ` (${s.ms}ms)` : ''}`;
}
