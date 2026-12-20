// 📐 점수 공식 자동 학습 (AI 0원)
//  회의 점수판(TEAM 기록)마다 직원별 원래 점수(parts)·차트 점수(Q)·시완 장면(KNN)과,
//  1시간 뒤 "우리 매도 규칙대로 팔았으면"(손절·목표·20분 점검·60분 정리, 비용 뺌) 수익(xr)을 모아
//  같은 회의 후보끼리 비교(시장 전체 흐름 빼기)해서 누구 점수가 실제로 맞았는지 회귀로 찾음.
//  예전 70%로 배우고 최근 30%로 시험해서, 기본 공식보다 확실히 나을 때만 씀. 쓸 때도 건수/(건수+200)만큼만 섞음
//  시험은 "실제로 쓸 모양 그대로": 70%로 배운 계수를 똑같이 자르고(직원 0 아래 없음)·크기 맞추고·지금 무게와 섞고·이미 오른 정도 ±0.75 자른 공식으로 잼
//  (자르고 섞기 전 회귀 계수로만 재면 카드 상관이 실제로 쓰는 공식보다 몇 배 좋게 나옴)
//  🔁 비교 기준은 늘 "기본 공식"(학습 안 쓸 때 도는 공식)을 시험 줄 원래 점수로 다시 매긴 것 · 한 번 통과하면 기본보다 낮아질 때까지 계속 씀
import { preds, agentStats } from './journal.js';
import { load, save } from './store.js';

export const LEARN = { minN: 120, last: 800, ridge: 1, k: 200, margin: 0.03, minR: 0.05, wMax: 2, split: 0.7 };
export const KEYS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE', 'Q', 'KNN'];
// 🏃 "이미 오른 정도" (⚡스캘핑, 회의 때 기록한 rk): 15분 상승 % · 1시간 범위 안 위치(0~1) · 5분 거래대금 배수(log2)
//  직원들이 이미 오른 코인에 점수를 몰아주면 1시간 안에 되돌림을 맞음 → 학습이 이 부분을 따로 빼게 (음수 무게 허용)
export const FX = ['R15', 'POS', 'VALX'];
export const FX_KO = { R15: '15분 상승', POS: '1시간 범위 위치', VALX: '거래대금 배수' };
export const ALL = [...KEYS, ...FX];
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
export function fxOf(rk) {
  const f = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
  const r15 = f(rk?.r15), pos = f(rk?.pos), vx = f(rk?.valX);
  return { R15: r15 == null ? null : clip(r15, -5, 5), POS: pos == null ? null : clip(pos / 100, 0, 1), VALX: vx == null ? null : clip(Math.log2(Math.max(0.1, vx)), -3, 3) };
}
const BASE_W = { Q: 0.5, KNN: 0 }; // 지금 공식: 차트 점수 ×0.5, 시완 장면은 안 씀
export const W_FLOOR = 0; // 🎓 성과급제: 같은 회의 비교에서 실제로 못 맞히는 직원은 0까지 내림 (예전엔 ×0.5 아래로 안 내렸음)
// 🎓 직원 순위 실력: 같은 회의 후보끼리, 그 직원 점수가 높은 코인이 실제로(규칙대로 팔았으면, 비용 뺌) 더 올랐나 (상관)
//  건수가 적으면 0 쪽으로 줄여서 봄(건수/(건수+k)). minN 건 넘게 쌓였는데 상관이 −1/√건수 아래(우연으론 보기 힘든 거꾸로) → 발언권 정지(무게 0),
//  줄인 상관이 low 미만 → 무게 최대 0.5 (0 근처 직원을 우연히 정지시키지 않게: 진짜 상관 +0.03 이어도 200건이면 1/3쯤은 0 이하로 나옴)
//  정지된 직원 몫은 나머지 직원에게 나눠 줌(합계 무게 그대로 → 점수 기준 1·1.5·2점이 그대로 통함)
export const RANK = { minN: 200, k: 200, low: 0.03, cap: 2 };
export const AG = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
export function corr(xs, ys) {
  if (xs.length < 5) return null;
  const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? +(sxy / Math.sqrt(sxx * syy)).toFixed(3) : null;
}
const featOf = p => { const fx = fxOf(p.rk); return ALL.map(k => k === 'KNN' ? (Number.isFinite(p.knn) ? p.knn : 0) : FX.includes(k) ? fx[k] : +(p.parts?.[k] || 0)); };

// 같은 회의(같은 시각) 후보 2개 이상인 것만 · 회의 안 평균을 빼서 시장 흐름 제거
export function learnRows(list = preds()) {
  const ps = list.filter(p => p.src === 'TEAM' && p.parts && Number.isFinite(p.xr) && Number.isFinite(p.total)).slice(-LEARN.last);
  const g = new Map();
  for (const p of ps) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  const groups = [];
  for (const [at, arr] of g) {
    if (arr.length < 2) continue;
    // 이미 오른 정도가 없는 후보(예전 기록·스캘핑 아님)는 그 회의 평균으로 채움 → 비교에서 0
    const X = arr.map(featOf), mX = ALL.map((_, j) => { const v = X.map(r => r[j]).filter(x => x != null); return v.length ? mean(v) : 0; });
    for (const r of X) for (let j = 0; j < r.length; j++) if (r[j] == null) r[j] = mX[j];
    const my = mean(arr.map(p => p.xr)), mt = mean(arr.map(p => p.total));
    groups.push({ at, rows: arr.map((p, i) => ({ x: X[i].map((v, j) => v - mX[j]), y: p.xr - my, old: p.total - mt })) });
  }
  return groups;
}
// 능선 회귀 (작은 연립방정식, 가우스 소거)
export function ridge(rows, lam = LEARN.ridge) {
  const d = rows[0]?.x.length || ALL.length, A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? lam : 0))), b = new Array(d).fill(0);
  for (const r of rows) for (let i = 0; i < d; i++) { b[i] += r.x[i] * r.y; for (let j = 0; j < d; j++) A[i][j] += r.x[i] * r.x[j]; }
  for (let c = 0; c < d; c++) {
    let p = c; for (let r = c + 1; r < d; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    if (Math.abs(A[c][c]) < 1e-12) continue;
    for (let r = 0; r < d; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < d; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  return b.map((v, i) => (Math.abs(A[i][i]) < 1e-12 ? 0 : v / A[i][i]));
}
const dot = (w, x) => w.reduce((s, v, i) => s + v * x[i], 0);
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
// 회귀 계수 → 학습 무게: 점수 크기를 지금 공식과 맞춤(c) · 직원·차트·장면은 0~wMax, 이미 오른 정도는 ±wMax
const learnedOf = (b, rows) => {
  const pred = rows.map(r => dot(b, r.x)), c = sd(pred) > 0 ? sd(rows.map(r => r.old)) / sd(pred) : 0;
  return Object.fromEntries(ALL.map((k, i) => [k, +(FX.includes(k) ? clip(b[i] * c, -LEARN.wMax, LEARN.wMax) : Math.max(0, Math.min(LEARN.wMax, b[i] * c))).toFixed(3)]));
};
const oldW = (k, ag) => k in BASE_W ? BASE_W[k] : (ag?.[k]?.n >= 8 ? ag[k].w : 1); // 지금 무게 (teamWeights 와 같음)
// 실제로 쓰는 무게 (teamWeights 와 같은 식): 직원·차트·장면은 지금 무게와 섞고 0 아래로 안 내림, 이미 오른 정도는 섞은 만큼만
const useW = (k, learned, mix, old) => FX.includes(k) ? +(mix * learned).toFixed(3) : +Math.max(k in BASE_W ? 0 : W_FLOOR, (1 - mix) * old + mix * learned).toFixed(2);
// 배운 공식으로 매긴 점수 (같은 회의 안 기준): 직원·차트·장면 + 이미 오른 정도 보정(후보마다 ±CHASE_MAX)
const scoreOf = (W, x) => ALL.reduce((s, k, i) => FX.includes(k) ? s : s + W[k] * x[i], 0) + clip(FX.reduce((s, k) => s + W[k] * x[ALL.indexOf(k)], 0), -CHASE_MAX, CHASE_MAX);

// 🔁 비교 기준 = 학습이 시험을 못 넘으면 실제로 도는 기본 공식: 직원 성적표 무게 + 🎓 순위 실력 관문 · 차트 ×0.5 · 시완 장면 0 · 이미 오른 정도 없음
//  (예전엔 그때그때 실제로 돈 점수 total 과 비교 → 학습 공식이 한동안 돌면 자기 자신과 비교하게 돼 꺼졌다 켜졌다 함)
//  시험 줄의 원래 점수(parts)로 다시 매겨 같은 최근 30%에서 잼 · 관문 실력도 학습처럼 예전 70%로만 봄
const refW = (ag, R) => {
  const g = rankGate({ ...ag }, R), w = k => (g[k]?.n >= 8 ? g[k].w : 1); // teamWeights 관문 → 회의 W() 와 같은 식
  return Object.fromEntries(ALL.map(k => [k, FX.includes(k) ? 0 : AG.includes(k) ? w(k) : BASE_W[k]]));
};
export const LEARN_KEY = 'learnOn'; // 🔁 지난 시험에서 쓰기로 했나 (폰에 저장 · 앱 다시 켜도 이어감)
let memo = { at: 0, v: null };
//  was: 지금 학습 공식을 쓰는 중인가. 안 주면 자료 없이 부를 때만 폰 저장값, 자료를 넘기면 false (그 자료만으로 판단)
export function learnWeights(list = null, now = Date.now(), ag = null, was = null) {
  const useMemo = !list && !ag; // 부른 쪽이 자료를 안 줬을 때만 10분 기억 (ag 는 아래에서 채우니 미리 정함)
  if (useMemo && memo.v && now - memo.at < 10 * 60e3) return memo.v;
  if (was == null) was = useMemo ? !!load(LEARN_KEY, { on: false }).on : false;
  const done = v => { if (useMemo) { memo = { at: now, v }; if (v.apply !== was) save(LEARN_KEY, { on: v.apply, at: now }); } return v; };
  const src = list || preds();
  const groups = learnRows(src), all = groups.flatMap(g => g.rows), n = all.length;
  const cut = Math.floor(groups.length * LEARN.split), tr = groups.slice(0, cut).flatMap(g => g.rows), te = groups.slice(cut).flatMap(g => g.rows);
  const v = { n, groups: groups.length, te: te.length, apply: false, was, kept: false, w: null, rRef: null, rLive: null, rNew: null, rUse: null, why: '' };
  if (n < LEARN.minN || te.length < 20) { v.why = `같은 회의 후보 비교 ${n}/${LEARN.minN}건 (쌓이면 학습)`; return done(v); }
  const mix = +(n / (n + LEARN.k)).toFixed(2);
  ag ||= agentStats(src);
  // 시험: 예전 70%만으로 "실제로 쓸 공식"을 그대로 만들어 최근 30%에서 잼 (자르기·크기 맞춤·섞기·점수 차이 거의 안 낸 직원은 지금 무게)
  const bt = ridge(tr), lt = learnedOf(bt, tr);
  const live = j => tr.filter(r => Math.abs(r.x[j]) > 1e-9).length;
  const Wt = Object.fromEntries(ALL.map((k, j) => [k, FX.includes(k) ? useW(k, lt[k], mix) : AG.includes(k) && live(j) < 30 ? oldW(k, ag) : useW(k, lt[k], mix, oldW(k, ag))]));
  const ys = te.map(r => r.y), Wb = refW(ag, rankOf(tr));
  v.rRef = corr(te.map(r => scoreOf(Wb, r.x)), ys); // 기본 공식 (같은 시험 줄)
  v.rLive = corr(te.map(r => r.old), ys); // 그때 실제로 돈 공식 (카드 참고용 · 판단엔 안 씀)
  v.rNew = corr(te.map(r => dot(bt, r.x)), ys); // 자르고 섞기 전 회귀만 (참고)
  v.rUse = corr(te.map(r => scoreOf(Wt, r.x)), ys);
  const ref = v.rRef ?? 0, pass = v.rUse != null && v.rUse >= LEARN.minR && v.rUse > ref + LEARN.margin;
  v.kept = !pass && was && v.rUse != null && v.rUse >= ref; // 🔁 쓰던 중이면 기본 공식보다 낮아질 때까지 계속 (조금 흔들릴 때마다 꺼졌다 켜졌다 안 함)
  v.apply = pass || v.kept;
  // 쓸 때는 전체로 다시 배움 (같은 방식으로 자르고 크기 맞춤) · 음수는 0 (직원은 섞은 뒤 W_FLOOR 아래로 안 내림)
  v.learned = learnedOf(ridge(all), all);
  // 이미 오른 정도는 평균에서 얼마나 벗어났나로 씀(평균 후보는 0) → 점수 크기(기준 1·1.5·2점)가 한쪽으로 밀리지 않게
  const raw = src.filter(p => p.src === 'TEAM' && p.rk).slice(-LEARN.last).map(p => fxOf(p.rk));
  v.mu = Object.fromEntries(FX.map(k => { const xs = raw.map(r => r[k]).filter(x => x != null); return [k, xs.length ? +mean(xs).toFixed(3) : 0]; }));
  v.mix = mix;
  const pc = `${Math.round(mix * 100)}%`, rb = v.rRef ?? '—';
  v.why = pass ? `✓ 최근 ${te.length}건 시험: 실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse} > 기본 공식 ${rb} → ${pc} 섞어 씀`
    : v.kept ? `✓ 최근 ${te.length}건 시험: 실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse} ≥ 기본 공식 ${rb} → 쓰던 중이라 계속 ${pc} 섞어 씀 (기본보다 낮아지면 끔)`
    : was ? `실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse ?? '—'} < 기본 공식 ${rb} (최근 ${te.length}건 시험) → 기본 공식보다 낮아져 기본 공식으로 돌아감`
    : `실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse ?? '—'} · 기본 공식 ${rb} (최근 ${te.length}건 시험) → 확실히 낫지 않아 기본 공식 유지`;
  v.why += ` · 자르고 섞기 전 회귀 상관 ${v.rNew ?? '—'} (참고)`;
  return done(v);
}
export function _resetLearn() { memo = { at: 0, v: null }; }

// 🎓 직원(과 이미 오른 정도)별 순위 실력: 같은 회의 안 상관 · 건수 · 줄인 상관 · 상태
export function rankSkill(list = preds()) { return rankOf(learnRows(list).flatMap(g => g.rows)); }
function rankOf(all) {
  const ys = all.map(r => r.y);
  const out = {};
  ALL.forEach((k, j) => {
    const xs = all.map(r => r.x[j]), live = xs.filter(x => Math.abs(x) > 1e-9).length;
    const ic = live >= 5 ? corr(xs, ys) : null, n = live;
    const s = ic == null ? null : +(ic * n / (n + RANK.k)).toFixed(3);
    const status = !AG.includes(k) || ic == null || n < RANK.minN ? 'few' : ic < -1 / Math.sqrt(n) ? 'mute' : s < RANK.low ? 'low' : 'ok';
    out[k] = { ic, n, s, status };
  });
  return out;
}
// 🎓 순위 실력 관문: 정지(0)·축소(최대 0.5) 뒤, 정지·축소로 빠진 몫을 나머지 직원에게 비율대로 나눠 줌 (합계 무게 그대로, 한 명 최대 ×2)
export function rankGate(out, R) {
  const ks = AG.filter(k => out[k]), before = ks.reduce((t, k) => t + (out[k].n >= 8 ? out[k].w : 1), 0);
  const w0 = Object.fromEntries(ks.map(k => [k, out[k].n >= 8 ? out[k].w : 1]));
  const w1 = Object.fromEntries(ks.map(k => [k, R[k]?.status === 'mute' ? 0 : R[k]?.status === 'low' ? Math.min(w0[k], 0.5) : w0[k]]));
  if (!ks.some(k => w1[k] !== w0[k])) return out;
  const cut = k => R[k]?.status === 'mute' || R[k]?.status === 'low';
  const fixed = ks.filter(cut).reduce((t, k) => t + w1[k], 0), free = ks.filter(k => !cut(k)).reduce((t, k) => t + w1[k], 0);
  if (free <= 0) return out; // 아무도 실력이 없으면 관문을 쓰지 않음 (점수판이 0이 되면 회의가 멈춤)
  const up = Math.max(1, (before - fixed) / free);
  for (const k of ks) out[k] = { ...out[k], n: Math.max(8, out[k].n || 0), w: +Math.min(RANK.cap, w1[k] * (cut(k) ? 1 : up)).toFixed(2), rank: R[k], was: w0[k] };
  return out;
}
// 회의에 넘길 가중치: 직원 성적표 가중치(agentStats) + Q·KNN. 학습이 통과했으면 섞음 (이미 오른 정도도 같이)
//  학습이 아직(시험 미통과)이면 🎓 순위 실력 관문으로: 같은 회의 비교에서 못 맞히는 직원은 발언권 정지·축소
export function teamWeights(cfg = {}, ag = agentStats(), L = learnWeights(), R = null) {
  const out = { ...ag, Q: { n: 8, w: BASE_W.Q }, KNN: { n: 8, w: BASE_W.KNN } };
  R = R || rankSkill();
  for (const k of AG) if (out[k] && R[k]) out[k] = { ...out[k], rank: R[k] }; // 직원에게 보여 줄 같은 회의 비교 성적 (무게는 안 알려 줌)
  if (cfg.scoreLearn !== false && L.apply) {
    for (const k of KEYS) {
      const old = oldW(k, ag);
      if (AG.includes(k) && (R[k]?.n ?? 0) < 30) continue; // 점수 차이를 거의 안 낸 직원(예: 소식 없으면 0점인 기찬)은 배울 게 없으니 원래 무게
      out[k] = { ...(out[k] || {}), n: Math.max(8, out[k]?.n || 0), w: useW(k, L.learned[k], L.mix, old), learned: L.learned[k] };
    }
    for (const k of FX) if (L.learned?.[k]) out[k] = { n: 8, w: useW(k, L.learned[k], L.mix), mu: L.mu?.[k] ?? 0, learned: L.learned[k] };
    return out;
  }
  if (cfg.rankGate === false) return out;
  return rankGate(out, R);
}
// 🏃 이미 오른 정도 보정 점수 (학습 무게 × 이번 회의 후보 평균에서 벗어난 만큼)
//  학습은 같은 회의 후보끼리 비교(회의 안 평균 빼기)로만 배웠으니, 쓸 때도 이번 회의 후보 평균 기준으로 씀
//  → 후보들 보정 합이 0 (시장 전체가 빠질 때 모든 후보에 가산점 주는 일 없음). 후보 1개 회의는 비교할 게 없어 0
//  한 후보에 최대 ±0.75점: 가장 낮은 기준(1점)을 혼자서는 못 넘김
export const CHASE_MAX = 0.75;
export function fxCenter(rks = []) {
  const xs = rks.filter(Boolean).map(fxOf);
  return Object.fromEntries(FX.map(k => { const v = xs.map(r => r[k]).filter(x => x != null); return [k, v.length >= 2 ? mean(v) : null]; }));
}
export function chaseAdj(rk, W, ctr) {
  if (!W || !rk || !ctr) return 0;
  const fx = fxOf(rk);
  const v = FX.reduce((t, k) => t + (W[k]?.w && fx[k] != null && ctr[k] != null ? W[k].w * (fx[k] - ctr[k]) : 0), 0);
  return +clip(v, -CHASE_MAX, CHASE_MAX).toFixed(2);
}

// 성적표: 점수대별 "규칙대로 팔았으면" 수익 · 같은 회의 안 상관
export function xrBands(list = preds()) {
  const ps = list.filter(p => p.src === 'TEAM' && Number.isFinite(p.xr) && Number.isFinite(p.total) && Number.isFinite(p.need)).slice(-LEARN.last);
  const row = a => ({ n: a.length, avg: a.length ? +mean(a.map(p => p.xr)).toFixed(2) : null, win: a.length ? Math.round(a.filter(p => p.xr > 0).length / a.length * 100) : null });
  const groups = learnRows(list);
  const all = groups.flatMap(g => g.rows);
  return { n: ps.length, weak: row(ps.filter(p => p.total < p.need)), pass: row(ps.filter(p => p.total >= p.need && p.total < p.need + 1.5)), strong: row(ps.filter(p => p.total >= p.need + 1.5)),
    rIn: corr(all.map(r => r.old), all.map(r => r.y)), pairs: all.length };
}

// 🔍 출구 규칙 진단: 규칙대로 팔았으면(xr) 어디서 팔렸나(xw)별로 · 같은 후보를 그냥 1시간 들고 있었으면(xh)과 비교
export const XW_KO = { stop: '처음 손절선', gap: '봉 시작부터 손절 아래', be: '본전으로 올린 손절선', check: '20분 점검 정리', trail: '점검 뒤 추적 손절', target: '목표가', time: '60분 끝' };
export function xrWhy(list = preds(), last = LEARN.last) {
  const ps = list.filter(p => p.src === 'TEAM' && Number.isFinite(p.xr) && p.xw).slice(-last);
  const avg = (a, k) => { const v = a.map(p => p[k]).filter(Number.isFinite); return v.length ? +mean(v).toFixed(2) : null; };
  const rows = Object.keys(XW_KO).map(k => { const a = ps.filter(p => p.xw === k); return { k, n: a.length, rule: avg(a, 'xr'), hold: avg(a, 'xh'), min: a.length ? Math.round(mean(a.map(p => p.xm || 0))) : null }; }).filter(r => r.n);
  const rule = avg(ps, 'xr'), hold = avg(ps, 'xh'), x0 = avg(ps, 'x0');
  const early = ps.filter(p => ['stop', 'gap', 'check', 'be'].includes(p.xw) && Number.isFinite(p.xh));
  const cut = early.length ? Math.round(early.filter(p => p.xh > p.xr).length / early.length * 100) : null; // 일찍 판 것 중 들고 있었으면 나았던 비율
  const verdict = ps.length < 20 ? 'few' : hold != null && rule != null && hold - rule > 0.15 ? 'rules' : 'ok';
  return { n: ps.length, rows, rule, hold, x0, cut, earlyN: early.length, verdict };
}

// ⭐ 고득점 매수 매도 방식 자동 선택: 고득점 후보(기준 +1.5 이상)마다 계산해 둔 4가지 방식(xv)의 평균을 비교해서
//  STYLE.minN건 이상 쌓였고 기본보다 STYLE.margin%p 넘게 나은 방식이 있으면 그걸 씀. 아니면 기본
export const STYLE = { minN: 30, last: 200, margin: 0.05 };
export function strongExit(list = preds(), { noTrail = false } = {}) {
  const x = list.filter(p => p.src === 'TEAM' && p.xv && typeof p.xv === 'object').slice(-STYLE.last);
  const keys = ['base', 'long', 'trail', 'loose'];
  const avg = Object.fromEntries(keys.map(k => [k, x.length ? +mean(x.map(p => p.xv[k] ?? 0)).toFixed(3) : null]));
  const win = Object.fromEntries(keys.map(k => [k, x.length ? Math.round(x.filter(p => (p.xv[k] ?? 0) > 0).length / x.length * 100) : null]));
  let pick = 'base';
  if (x.length >= STYLE.minN) for (const k of keys.slice(1)) if (!(noTrail && k === 'trail') && avg[k] > avg[pick] && avg[k] >= avg.base + STYLE.margin) pick = k;
  return { n: x.length, avg, win, pick, ready: x.length >= STYLE.minN };
}

// 🤝 직원 의견 일치도: 점수판에서 직원(민재·재윤·기찬·헌재·영민·하준)이 합계와 같은 방향인 비율.
//  합계가 같아도 한두 명만 크게 좋아하는 것과 다 같이 좋아하는 건 다름 → 일치도 구간별로 "규칙대로 팔았으면"(xr, 비용 뺌)을 모아
//  기록상 지는 구간(30건 이상, 평균 마이너스, 전체보다 0.1%p 넘게 나쁨)이면 그 구간 후보는 크기 절반
export const AGREE = { bands: [[0, 60], [60, 80], [80, 101]], minN: 30, worse: 0.1, mult: 0.5, last: 400, minVotes: 3, min: 0.5 };
const AG_KEYS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
export function agreeOf(parts) {
  if (!parts) return null;
  const vs = AG_KEYS.map(k => +parts[k]).filter(v => Number.isFinite(v) && Math.abs(v) >= AGREE.min);
  if (vs.length < AGREE.minVotes) return null;
  const tot = vs.reduce((s, v) => s + v, 0);
  return tot ? Math.round(vs.filter(v => Math.sign(v) === Math.sign(tot)).length / vs.length * 100) : 0;
}
export function agreeStats(list = preds()) {
  const xs = list.filter(p => p.src === 'TEAM' && p.verdict === 'BUY' && Number.isFinite(p.xr) && p.parts).slice(-AGREE.last)
    .map(p => ({ a: agreeOf(p.parts), v: p.xr })).filter(x => x.a != null);
  const avg = g => g.length ? +(g.reduce((s, x) => s + x.v, 0) / g.length).toFixed(3) : null;
  const all = avg(xs);
  const bands = AGREE.bands.map(([lo, hi]) => {
    const g = xs.filter(x => x.a >= lo && x.a < hi), a = avg(g);
    return { band: `${lo}~${Math.min(hi, 100)}%`, lo, hi, n: g.length, avg: a, win: g.length ? Math.round(g.filter(x => x.v > 0).length / g.length * 100) : null,
      bad: g.length >= AGREE.minN && a < 0 && all != null && a < all - AGREE.worse };
  });
  return { n: xs.length, all, bands };
}
export const agreeBad = (a, st = agreeStats()) => a == null ? null : st.bands.find(b => a >= b.lo && a < b.hi && b.bad) || null;
