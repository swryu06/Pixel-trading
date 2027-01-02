// 🧠 v228.70 유진 점수 하나로 (대표님: "유진이 너무 안 사서" → "1 바로 ㄱ 그림자말고")
//  ① 데스크 신호 줄마다 그때 값(가족·체결/호가 분위·RSI·종류·장세·시간대·새 줄의 호가 차이·ATR·손절·목표·비용·기대 여유·BTC·코인 지난 성적) → 비용 뺀 결과(net) 하나로 맞춤
//  ② 모델: 표준화 릿지 선형 회귀 (닫힌 식 · 빠름 · 기여 = 무게 × 값 → 설명) · 최근 30일 그림자+실전 줄 전부 · 6시간마다 다시 배움 (조각조각 · 틱 안 막음)
//  ③ 앞학습·뒤시험 5칸 (시험 칸 시작 전 30분 안 줄은 학습에서 뺌 · 미래 안 봄) → 시험 칸 예측으로 기준 고름: 고른 줄(코인×30분 묶음) 평균 > 0 · t > 1 · 20묶음↑
//     (v228.70 검사: 칸마다 앞 칸으로만 고른 기준을 그 칸에서 채점 · 드문 특징(30줄 미만)은 무게 0 · 예측 ±1%)
//     기준을 못 찾으면 점수 매수 끔 → "🧠 점수: 기록 부족 → 예전 방식" (예전 증명 길은 늘 그대로)
//  ④ 실전 (그림자 아님): 예전 관문이 '안 삼'이라 한 신호만 · 점수 > 기준 (기대 관문에 막힌 신호는 점수 > 그 문턱도) · 코인 자기 기록 손해(15묶음↑ · 평균 < 0 · t < −1)면 안 삼
//     처음 30번 ×0.5 · 자리가 모자라면 점수 높은 것부터 · 다른 안전장치(한도·브레이커·감사·유의·호가·시간·장세·보유 수·하루 횟수·잠금)는 그대로
//  ⑤ 자동 되돌리기: 최근 점수 매수 20번 합 < 0 → 3일 끔 · 30번↑ 실전 평균이 시험 평균 − 2×표준오차 아래면 3일 끔 (유진 말 한 번 + 텔레그램)
import { lsHold } from './loadshed.js'; // 🪶 v228.276 서버가 느리면 공부를 미룸
import { load, save } from './store.js';
import { statA, aggSum } from './robust.js';
import { tgSend } from './notify.js';
import * as J from './journal.js';
import { I4_FEAT, i4FeatX } from './ind4.js'; // 📊 v228.73 새 지표 4개 (vw·cvd·orb·fp 신호 + 숫자 값) → 점수 특징

export const SC = Object.freeze({
  key: 'deskScoreSt', winMs: 30 * 86400e3, retrainMs: 6 * 3600e3, retryMs: 20 * 60e3, folds: 5, first: 0.4, purgeMs: 30 * 60e3 + 20e3 /* 30분 청산 + 20초 지정가 */, gap: 30 * 60e3,
  minTrain: 150, minTest: 20, minOosClu: 20, tMin: 1, halfN: 30, half: 0.5, revN: 20, revMin: 10, revDays: 3, sigN: 30, banN: 15, banT: -1,
  lam: 30, minNz: 30, evCap: 1, shareK: 2, ver: 3 /* 📊 v228.73 새 지표 특징 붙임 → 예전 모델 다시 배움 */, clip: 3, cpK: 20, sigMs: 5 * 60e3, stepMs: 20, chunk: 400, memoMs: 60e3, liveMs: 30e3,
});
export const scModeOf = cfg => (cfg?.deskScore === 'off' ? 'off' : 'on');
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2), r4 = x => +(+x).toFixed(4);
const kstDay = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const kday = t => new Date(t + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x);
const pc = x => { const a = Math.abs(x); return sg(+(a >= 0.1 ? x.toFixed(1) : x.toFixed(2))); };

// ── 특징 (고정 순서 · [키, 설명 묶음]) ──
export const FEAT = [
  ['k_main', '신호 종류'], ['k_ev0', '신호 종류'], ['k_loose', '신호 종류'], ['k_up', '업비트 선행'], ['k_flow', '체결 몰림'],
  ['fA', '📐 자리'], ['fB', '체결 쏠림'], ['fC', '호가'], ['fD', '추세'], ['fE', '눌림 반등'], ['fG', '선행 신호'],
  ['nf', '가족 수'], ['ntk', '기술 수'], ['mk', '바로 사기'], ['lg', '선행 신호'], ['sx', '공부 표시'], ['wd', '넓은 손절'],
  ['Bq', '체결 쏠림'], ['Bq_', '체결 쏠림'], ['Cq', '호가'], ['Cq_', '호가'], ['Er', '눌림 반등'], ['Er_', '눌림 반등'],
  ['ux', '업비트 선행'], ['fbr', '체결 몰림'], ['fvm', '체결 몰림'],
  ['rg_t', '장세'], ['rg_r', '장세'], ['rg_v', '장세'],
  ['h0', '시간대'], ['h1', '시간대'], ['h2', '시간대'], ['h3', '시간대'],
  ['sf_', '새 기록'], ['sp', '스프레드'], ['atr', '변동성'], ['s', '손절 폭'], ['tg', '목표 폭'], ['rt', '비용'], ['gap', '기대 여유'], ['btc', 'BTC'],
  ['cp', '코인 성적'], ['cpn', '코인 성적'],
  ['k_tl', '추세선 돌파'], ['tld', '추세선 돌파'], ['tlv', '추세선 돌파'], // 📐 v228.75 'tl' 가족 (sk 'tl' · 선 위 거리 % · 거래량 배수 log) · 뒤에만 더함
  ...I4_FEAT, // 📊 v228.73 i_vw·i_cvd·i_orb·i_fp + vwD…fpD 값·있음
];
export const NF = FEAT.length;
const I4_AT = NF - I4_FEAT.length; // 📊 새 지표 칸은 맨 뒤
// 줄 종류: 업비트 선행·체결 몰림 · 완화 · 기대 관문 전 · 원래
export const kindOf = r => (r?.k === 'uplead' || r?.k === 'flow' ? r.k : r?.lw != null ? 'loose' : r?.ev === 0 ? 'ev0' : 'main');
// 새 줄 그때 값 (짧게 · 소수 3자리): [호가 차이 %, ATR %, 손절 %, 목표 %, 비용 %, 기대 − 문턱, BTC 5분 %]
export function scSf({ sp, atr, s, tg, rt, gap, btc } = {}) { return [sp, atr, s, tg, rt, gap, btc].map(x => (fin(+x) && x !== null ? r3(+x) : null)); }
// 코인 지난 성적 (k=20 줄여 0 쪽) → [줄인 평균, log 줄 수]
export const cpOf = st => { const n = st?.[0] || 0, s = st?.[1] || 0; return [n ? s / (n + SC.cpK) : 0, Math.log1p(n)]; };
export function scFeat(r = {}, cp = [0, 0]) {
  const x = new Array(NF).fill(0), K = kindOf(r), f = String(r.f || ''), tv = r.tv || {};
  x[{ main: 0, ev0: 1, loose: 2, uplead: 3, flow: 4 }[K]] = 1;
  'ABCDEG'.split('').forEach((c, i) => { if (f.includes(c)) x[5 + i] = 1; });
  x[11] = f.replace(/[^A-Z]/g, '').replace(/F/g, '').length / 3; // 📐 v228.75 'tl' 같은 소문자 가족 이름은 가족 수에 안 셈 x[12] = Math.min(5, r.tk ? String(r.tk).split(',').length : 0) / 5;
  x[13] = r.mk ? 1 : 0; x[14] = r.lg ? 1 : 0; x[15] = r.sx ? 1 : 0; x[16] = r.wd ? 1 : 0;
  if (fin(tv.Bq)) { x[17] = tv.Bq; x[18] = 1; } if (fin(tv.Cq)) { x[19] = tv.Cq; x[20] = 1; } if (fin(tv.Ersi)) { x[21] = tv.Ersi / 100; x[22] = 1; }
  if (K === 'uplead' && fin(tv.x)) x[23] = Math.max(-3, Math.min(3, tv.x));
  if (K === 'flow') { if (fin(tv.br)) x[24] = tv.br; if (fin(tv.vm)) x[25] = Math.log1p(Math.max(0, tv.vm)); }
  if (r.rg === 't') x[26] = 1; else if (r.rg === 'v') x[28] = 1; else if (r.rg) x[27] = 1;
  const t = fin(r.t) ? r.t : r.at; if (fin(t)) x[29 + Math.floor(((Math.floor(t / 3600e3) + 9) % 24) / 6)] = 1;
  if (Array.isArray(r.sf)) { x[33] = 1; for (let i = 0; i < 7; i++) { const v = r.sf[i]; if (fin(v)) x[34 + i] = Math.max(-5, Math.min(5, v)); } }
  x[41] = cp[0]; x[42] = cp[1];
  if (r.sk === 'tl' || f === 'tl') { const tl = r.tl || {}; x[43] = 1; if (fin(+tl.d)) x[44] = Math.max(-3, Math.min(3, +tl.d)); if (fin(+tl.vr) && +tl.vr > 0) x[45] = Math.min(3, Math.log(+tl.vr)); } // 📐 v228.75 추세선 돌파 줄도 🧠 점수 특징
  const xi = i4FeatX(r); for (let i = 0; i < xi.length; i++) x[I4_AT + i] = xi[i]; // 📊 v228.73
  return x;
}
// 배울 줄: 원래(기대 관문 전 포함) + 완화 + 👀⚡ · 사진 줄 · 비용 뺀 net · 최근 30일 · 🔥 예전 급등 뺌 · 시간 순
export function scRows(v = {}, now = Date.now(), win = SC.winMs) {
  const ok = r => r && fin(r.net) && fin(r.t) && r.fill && !r.hot && r.t >= now - win && r.t <= now;
  return [...(v.rows || []), ...(v.lrows || []), ...(v.yjRows || [])].filter(ok).sort((a, b) => a.t - b.t);
}
// 코인 × 30분 묶음 (데스크와 같은 규칙)
export function scClu(R = [], gap = SC.gap) {
  const by = new Map(), out = [];
  for (const r of R) (by.get(r.m) || by.set(r.m, []).get(r.m)).push(r);
  for (const L of by.values()) { let c = null; for (const r of [...L].sort((a, b) => a.t - b.t)) { if (!c || r.t - c.t >= gap) { c = { t: r.t, sum: 0, k: 0 }; out.push(c); } c.sum += r.net; c.k++; } }
  return out.map(c => ({ t: c.t, net: c.sum / c.k }));
}
const stOf = C => statA(aggSum(C.map(c => [1, c.net, c.net * c.net])));

// ── 릿지 (조각조각 · yield 마다 틱에 돌려줌) ──
// 🧠 v228.70 검사 고침 1: 드문 특징이 한 줄을 외우지 않게 → 받침(가장 흔한 값과 다른 줄 수) 30개 미만 특징은 끔 (act 0 · 무게 0) · 특징마다 λ × n ÷ 받침 · mask = 쓸 수 있는 특징만
function* fitGen(X, Y, idx, lam = SC.lam, mask = null) {
  const d = NF, n = idx.length, mu = new Array(d).fill(0), sd = new Array(d).fill(0), cnt = Array.from({ length: d }, () => new Map()); let ym = 0;
  for (let k = 0; k < n; k++) { const x = X[idx[k]]; for (let i = 0; i < d; i++) { mu[i] += x[i]; const v = r4(x[i]), C = cnt[i]; C.set(v, (C.get(v) || 0) + 1); } ym += Y[idx[k]]; if (k % SC.chunk === SC.chunk - 1) yield; }
  for (let i = 0; i < d; i++) mu[i] /= n; ym /= n;
  const nz = cnt.map(C => { let mx = 0; for (const c of C.values()) if (c > mx) mx = c; return n - mx; }), act = nz.map((c, i) => (c >= SC.minNz && (!mask || mask[i]) ? 1 : 0));
  for (let k = 0; k < n; k++) { const x = X[idx[k]]; for (let i = 0; i < d; i++) sd[i] += (x[i] - mu[i]) ** 2; if (k % SC.chunk === SC.chunk - 1) yield; }
  for (let i = 0; i < d; i++) sd[i] = Math.sqrt(sd[i] / Math.max(1, n - 1)) || 1;
  const A = Array.from({ length: d }, () => new Array(d).fill(0)), b = new Array(d).fill(0), z = new Array(d);
  for (let k = 0; k < n; k++) {
    const x = X[idx[k]], y = Y[idx[k]] - ym;
    for (let i = 0; i < d; i++) z[i] = act[i] ? (x[i] - mu[i]) / sd[i] : 0;
    for (let i = 0; i < d; i++) { const zi = z[i]; if (!zi) continue; b[i] += zi * y; const Ai = A[i]; for (let j = i; j < d; j++) Ai[j] += zi * z[j]; }
    if (k % SC.chunk === SC.chunk - 1) yield;
  }
  for (let i = 0; i < d; i++) { for (let j = 0; j < i; j++) A[i][j] = A[j][i]; A[i][i] += lam * (act[i] ? n / nz[i] : 1); }
  yield;
  const w = solve(A, b).map((v, i) => (act[i] ? v : 0));
  return { mu, sd, w, b: ym, act };
}
// 가우스 소거 (부분 피벗)
export function solve(A, b) {
  const d = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < d; c++) {
    let p = c; for (let r = c + 1; r < d; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]]; const v = M[c][c]; if (Math.abs(v) < 1e-12) continue;
    for (let r = c + 1; r < d; r++) { const f = M[r][c] / v; if (!f) continue; for (let k = c; k <= d; k++) M[r][k] -= f * M[c][k]; }
  }
  const w = new Array(d).fill(0);
  for (let i = d - 1; i >= 0; i--) { let s = M[i][d]; for (let k = i + 1; k < d; k++) s -= M[i][k] * w[k]; w[i] = Math.abs(M[i][i]) < 1e-12 ? 0 : s / M[i][i]; }
  return w;
}
const predRaw = (F, x) => { let s = F.b; for (let i = 0; i < NF; i++) s += F.w[i] * (x[i] - F.mu[i]) / F.sd[i]; return s; };
// 시험 칸 예측으로 기준 고르기: 기준 후보(예측 분위 · 0 아래는 0) → 고른 줄 코인×30분 묶음 평균 > 0 · t > 1 · 20묶음↑ 중 평균×√n 최대 · 없으면 thr null
export function scThr(oos = [], o = {}) { return scRunSync(scThrGen(oos, o)); }
export function* scThrGen(oos = [], o = {}) {
  const minN = o.minN ?? SC.minOosClu, tMin = o.tMin ?? SC.tMin, ps = oos.map(r => r.p).filter(fin).sort((a, b) => a - b);
  if (!ps.length) return { thr: null, why: '시험 예측 없음' };
  const cand = [...new Set([0, ...Array.from({ length: 19 }, (_, i) => ps[Math.floor((i + 1) * 0.05 * (ps.length - 1))]).map(v => Math.max(0, r4(v)))])].sort((a, b) => a - b);
  let best = null, top = null;
  for (const thr of cand) {
    yield; // 기준 후보마다 한 조각
    const st = stOf(scClu(oos.filter(r => r.p > thr)));
    if (!top || (st.n && (st.m ?? -9) > (top.m ?? -9))) top = { thr, ...st };
    if (!(st.n >= minN && st.m > 0 && st.t > tMin)) continue;
    const sc = st.m * Math.sqrt(st.n);
    if (!best || sc > best.sc) best = { thr, n: st.n, m: st.m, se: st.se, t: st.t, sc };
  }
  if (!best) return { thr: null, why: top?.n ? `시험 ${top.n}묶음 평균 ${top.m}% · t ${top.t} (기준 못 찾음)` : '시험에서 점수 > 0 인 신호 없음' };
  return { thr: best.thr, n: best.n, m: best.m, sd: r3((best.se || 0) * Math.sqrt(best.n)), t: best.t, why: '' };
}
// 기준 고르기 한 번 더 미래 안 봄 (oos 줄마다 k = 칸): 칸 j 의 기준 = 앞 칸들 예측으로만 고름 → 칸 j 에서 기준 넘은 줄 · 모두 모아 묶음 평균 > 0 · t > 1 · 20묶음↑ · 고른 칸 2개↑ 중 이득 칸이 반 넘게
export function scNest(oos = [], o = {}) { return scRunSync(scNestGen(oos, o)); }
export function* scNestGen(oos = [], o = {}) {
  const minN = o.minN ?? SC.minOosClu, tMin = o.tMin ?? SC.tMin, ks = [...new Set(oos.map(r => r.k))].sort((a, b) => a - b), sel = []; let nk = 0, pk = 0;
  for (let j = 1; j < ks.length; j++) {
    const th = yield* scThrGen(oos.filter(r => r.k < ks[j]), o); if (th.thr == null) continue;
    const q = oos.filter(r => r.k === ks[j] && r.p > th.thr); sel.push(...q);
    if (q.length) { nk++; if (stOf(scClu(q)).m > 0) pk++; }
  }
  const st = stOf(scClu(sel));
  if (st.n >= minN && st.m > 0 && st.t > tMin && !(nk >= 2 && pk * 2 > nk)) return { ok: false, n: st.n, why: `칸마다 새로 고른 기준: 이득 칸 ${pk}/${nk} (반 넘어야 · 운일 수 있음)` };
  if (!(st.n >= minN && st.m > 0 && st.t > tMin)) return { ok: false, n: st.n, why: st.n ? `칸마다 새로 고른 기준 시험 ${st.n}묶음 평균 ${st.m}% · t ${st.t} (기준 못 찾음)` : '칸마다 새로 고른 기준으로 고른 신호 없음' };
  return { ok: true, n: st.n, m: st.m, sd: r3((st.se || 0) * Math.sqrt(st.n)), t: st.t };
}
// 코인 지난 성적 (시간 순 R): 그 줄 시각에 결과가 이미 난 줄만 (t + 30분 ≤ 지금 줄 t · 미래 안 봄)
export function scCpSeq(R = [], purge = SC.purgeMs) {
  const out = new Array(R.length), cs = new Map(); let j = 0;
  for (let i = 0; i < R.length; i++) {
    while (j < i && R[j].t + purge <= R[i].t) { const q = R[j], s = cs.get(q.m) || [0, 0]; s[0]++; s[1] += q.net; cs.set(q.m, s); j++; }
    out[i] = cpOf(cs.get(R[i].m));
  }
  return out;
}
// 배우기 (제너레이터 · 순수): rows(시간 순 아니어도 됨) → 모델 { at, n, thr, wf, w, mu, sd, b, cm, folds:[{start, nTrain, nTest, lastTrainT}] }
export function* scTrainGen(rows = [], now = Date.now(), o = {}) {
  const R = [...rows].filter(r => r && fin(r.net) && fin(r.t)).sort((a, b) => a.t - b.t), n = R.length, purge = o.purgeMs ?? SC.purgeMs;
  yield;
  const CP = scCpSeq(R, purge), X = new Array(n), Y = new Array(n); yield;
  for (let i = 0; i < n; i++) { X[i] = scFeat(R[i], CP[i]); Y[i] = Math.max(-SC.clip, Math.min(SC.clip, R[i].net)); if (i % SC.chunk === SC.chunk - 1) yield; }
  const cm = {}; for (const r of R) { const s = (cm[r.m] ||= [0, 0]); s[0]++; s[1] = r4(s[1] + r.net); }
  const base = { v: SC.ver, at: now, n, nf: NF, cm };
  const minTrain = o.minTrain ?? SC.minTrain, folds = o.folds ?? SC.folds;
  if (n < minTrain + SC.minTest) return { ...base, thr: null, why: `학습 ${n}건 (${minTrain + SC.minTest}건 필요)` };
  // 앞학습·뒤시험: 앞 40% 는 학습만 · 나머지를 5칸 · 칸 시작 전 30분(결과 안 난 줄)은 학습에서 뺌
  const s0 = Math.floor(n * SC.first), step = (n - s0) / folds, oos = [], F = []; let last = null;
  for (let k = 0; k < folds; k++) {
    const a = s0 + Math.floor(k * step), b = k === folds - 1 ? n : s0 + Math.floor((k + 1) * step); if (b - a < 1) continue;
    const T0 = R[a].t, tr = []; for (let i = 0; i < a; i++) if (R[i].t + purge <= T0) tr.push(i);
    if (tr.length < minTrain) { F.push({ start: T0, nTrain: tr.length, nTest: 0, skip: 1 }); continue; }
    const fit = yield* fitGen(X, Y, tr, o.lam ?? SC.lam);
    for (let i = a; i < b; i++) oos.push({ t: R[i].t, m: R[i].m, net: R[i].net, p: predRaw(fit, X[i]), k, i }); last = fit;
    F.push({ start: T0, nTrain: tr.length, nTest: b - a, lastTrainT: R[tr.at(-1)].t });
    yield;
  }
  // 🧠 v228.70 검사 고침 2: 기준 고르기도 미래 안 봄 → 칸 k 의 기준은 앞 칸(1..k−1) 시험 예측으로만 고르고 칸 k 에서 채점 · 그 채점만 모아 평균 > 0 · t > 1 이어야 켬
  const nest = yield* scNestGen(oos, o), th = nest.ok ? yield* scThrGen(oos, o) : { thr: null, why: nest.why };
  // 🧠 고침 1: 마지막 모델은 마지막 칸 학습에서 쓸 수 있던 특징만 (시험 안 거친 무게 안 씀) · 예측은 시험 예측 범위 · ±1% 안으로
  const all = Array.from({ length: n }, (_, i) => i); let fit = yield* fitGen(X, Y, all, o.lam ?? SC.lam, last?.act || null), dep = 'all';
  const ps = oos.map(r => r.p).filter(fin), pr = ps.length ? [r4(Math.max(-SC.evCap, Math.min(...ps))), r4(Math.min(SC.evCap, Math.max(...ps)))] : [-SC.evCap, SC.evCap];
  if (th.thr != null && last) { // 마지막 모델이 기준을 넘기는 몫이 시험 때보다 훨씬 많으면 → 시험 거친 마지막 칸 모델을 씀
    const so = oos.filter(r => r.p > th.thr).length / oos.length; let sf = 0; for (const r of oos) if (predRaw(fit, X[r.i]) > th.thr) sf++; sf /= oos.length;
    if (sf > SC.shareK * so + 0.05) { fit = last; dep = 'last'; }
  }
  const act = fit.act.reduce((a, v) => a + v, 0);
  return { ...base, mu: fit.mu.map(r4), sd: fit.sd.map(r4), w: fit.w.map(r4), b: r4(fit.b), pr, act, dep, thr: th.thr, wf: th.thr == null ? null : { n: nest.n, m: nest.m, sd: nest.sd, t: nest.t }, why: th.why || '', nOos: oos.length, folds: F };
}
// 조각 실행: 한 조각 stepMs(20ms) 넘으면 setTimeout 으로 틱에 돌려줌
export async function scRun(gen, stepMs = SC.stepMs, onStep = null) {
  for (;;) {
    const t = Date.now(); let r;
    do { r = gen.next(); } while (!r.done && Date.now() - t < stepMs);
    onStep?.(Date.now() - t);
    if (r.done) return r.value;
    await new Promise(res => setTimeout(res, 0));
  }
}
export function scRunSync(gen) { let r; do r = gen.next(); while (!r.done); return r.value; }
// 점수: { ev, top3:[{ko, c}] } · 모델 없거나 특징 수가 다르면 null
export function scPredict(M, r) {
  if (!M?.w || M.w.length !== NF || M.nf !== NF || M.v !== SC.ver) return null; // 예전 모델(v1 · 드문 특징 외움)은 안 씀 → 다시 배울 때까지 예전 방식
  const x = scFeat(r, cpOf(M.cm?.[r?.m])), g = new Map(); let ev = M.b;
  for (let i = 0; i < NF; i++) { const c = M.w[i] * (x[i] - M.mu[i]) / (M.sd[i] || 1); ev += c; const ko = FEAT[i][1]; g.set(ko, (g.get(ko) || 0) + c); }
  const lo = Math.max(-SC.evCap, fin(M.pr?.[0]) ? M.pr[0] : -SC.evCap), hi = Math.min(SC.evCap, fin(M.pr?.[1]) ? M.pr[1] : SC.evCap); ev = Math.max(lo, Math.min(hi, ev)); // 🧠 고침 1: 시험 예측 범위 · ±1%
  const top3 = [...g.entries()].filter(([, c]) => Math.abs(c) >= 0.005).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([ko, c]) => ({ ko, c: r2(c) }));
  return { ev: r2(ev), top3 };
}
// "🧠 유진 점수 +0.42% (체결 몰림 +0.2 · 업비트 선행 +0.15 · 시간대 −0.05)"
export function scExplain(p) {
  if (!p || !fin(p.ev)) return '';
  const t = (p.top3 || []).map(z => `${z.ko} ${sg(r2(z.c))}`).join(' · ');
  return `🧠 유진 점수 ${sg(r2(p.ev))}%${t ? ` (${t})` : ''}`;
}
export const scTag = sc => (sc && fin(sc.ev) ? ` (🧠 점수 ${pc(sc.ev)}%)` : '');
// 코인 자기 기록 손해 (점수 줄 전부 · 들어온 뒤): 15묶음↑ · 평균 < 0 · t < −1 → 이유 · 아니면 ''
export function scBan(rows = [], m, since = 0) {
  const st = stOf(scClu(rows.filter(r => r?.m === m && fin(r.net) && fin(r.t) && r.fill && r.t > (since || 0))));
  return st.n >= SC.banN && st.m < 0 && fin(st.t) && st.t < SC.banT ? `🧠 이 코인 기록 ${st.n}묶음 평균 ${st.m}% (t ${st.t} · 손해)` : '';
}
// 점수 매수 거래 (일지 dk.sc)
export const scTrades = (trades = [], mode = null, from = 0) => (trades || []).filter(t => t?.via === 'desk' && t.dk?.sc && fin(t.pct) && !t.gone && (!mode || t.mode === mode) && !(Date.parse(t.at) < (from || 0))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
// 크기: 점수 매수 처음 30번 ×0.5 → 그 뒤 null (평소 크기)
export const scHalfK = (trades = [], mode = null) => ((trades || []).filter(t => t?.via === 'desk' && t.dk?.sc && !t.gone && (!mode || t.mode === mode)).length < SC.halfN ? SC.half : null);
// 켜짐 판단 (순수 · S 를 바꿀 수 있음 → ch) → { on, why, fb?, say?, ch? }
export function scLive(cfg = {}, S = {}, trades = [], now = Date.now()) {
  if (scModeOf(cfg) === 'off') return { on: false, why: '⚙ 끔' };
  let ch = false, say = '';
  if (S.off && now >= +S.off.until) { S.from = +S.off.until; S.was = S.off; delete S.off; ch = true; say = '🧠 유진 점수 3일 쉼 끝 · 다시 점수로 삼'; }
  if (S.off) return { on: false, why: `쉼 ~${kday(+S.off.until)} (${S.off.why})`, ch };
  const M = S.m;
  if (!M || M.thr == null || M.v !== SC.ver) return { on: false, fb: 1, why: '기록 부족 → 예전 방식', ch, say };
  const T = scTrades(trades, cfg.mode || null, S.from || 0), L = T.slice(-SC.revN), sum = r2(L.reduce((a, t) => a + t.pct, 0));
  let off = null;
  if (L.length >= SC.revMin && sum < 0) off = `최근 점수 매수 ${L.length}번 합 ${sum}%`;
  else if (T.length >= SC.sigN && M.wf && fin(M.wf.m) && fin(M.wf.sd)) {
    const mean = T.reduce((a, t) => a + t.pct, 0) / T.length, lo = M.wf.m - 2 * M.wf.sd / Math.sqrt(T.length);
    if (mean < lo) off = `실전 ${T.length}번 평균 ${r2(mean)}% < 시험 ${M.wf.m}% − 2σ`;
  }
  if (off) { S.off = { at: now, until: now + SC.revDays * 86400e3, why: off }; return { on: false, why: off, ch: true, say: `🧠 유진 점수 되돌림: ${off} → ${SC.revDays}일 점수 매수 끔 (예전 방식은 그대로)`, tg: 1 }; }
  return { on: true, why: '', ch, say };
}
// 📋 한 줄
export function scLine(cfg = {}, S = {}, trades = [], todayN = 0, now = Date.now()) {
  if (scModeOf(cfg) === 'off') return '🧠 유진 점수: ⚙ 끔 (예전 방식만)';
  const M = S.m, L = scTrades(trades, cfg.mode || null, 0).slice(-SC.revN), sum = r2(L.reduce((a, t) => a + t.pct, 0));
  const head = `🧠 유진 점수: 학습 ${M?.n || 0}건`;
  if (!M || M.thr == null || M.v !== SC.ver) return `${head} · 기록 부족 → 예전 방식`;
  const tail = ` · 오늘 점수 매수 ${todayN} · 최근 ${L.length}번 합 ${sg(sum)}%`;
  if (S.off && now < +S.off.until) return `${head} · ↩ 쉼 ~${kday(+S.off.until)}${tail}`;
  return `${head} · 기준 ${sg(r2(M.thr))}%${tail}`;
}
let lm = { at: 0, v: '' };
export const _resetScLine = () => { lm = { at: 0, v: '' }; };
// 1분 메모 (☁️ 서버 stSlice 에서도 부름) · eng = 엔진(없어도 됨)
export function scLineNow(cfg = {}, tradesFn = () => [], eng = null, now = Date.now()) {
  if (lm.v && now - lm.at < SC.memoMs && now >= lm.at && lm.md === scModeOf(cfg)) return lm.v;
  let v = ''; try { const S = eng?.scS?.() || load(SC.key, null) || {}, d = eng?.deskS?.()?.days?.[kstDay(now)]?.scbuy || 0; v = scLine(cfg, S, tradesFn() || [], d, now); } catch { v = ''; }
  lm = { at: now, v, md: scModeOf(cfg) }; return v;
}
export const scOk = s => (typeof s === 'string' && s.startsWith('🧠 유진 점수') && s.length <= 160 ? s : '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const scHtml = text => (scOk(text) ? `<p class="note deskscore">${esc(text)}</p>` : '');

// ── 엔진 메서드 (desk.js methods 에 합침) ──
export const methods = {
  scS() { return (this.scSt ||= (() => { try { const v = load(SC.key, null); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })()); },
  scSave() { try { save(SC.key, this.scS()); } catch { /* 기록만 */ } },
  // 6시간마다 다시 배움 (기다리지 않음 · 조각조각 · 보기만 창은 안 함)
  scTick(now = Date.now()) {
    if (scModeOf(this.cfg) === 'off' || this.roOn || this.scBusy) return false;
    const M = this.scS().m; if (M && M.v === SC.ver && now - (M.at || 0) < SC.retrainMs && now >= (M.at || 0)) return false;
    if (now - (this.scTryAt || 0) < SC.retryMs || lsHold('sc', now)) return false;
    this.scTryAt = now; this.scBusy = true;
    const rows = scRows(this.deskL?.() || {}, now);
    scRun(scTrainGen(rows, now)).then(m => {
      const S = this.scS(), was = S.m?.thr ?? null; S.m = m; this.scSave(); this.scLv = null;
      if ((was == null) !== (m.thr == null)) this.ui?.say?.('DESK', m.thr == null ? `🧠 유진 점수: 기록 부족 → 예전 방식 (${m.why})` : `🧠 유진 점수 배움: ${m.n}건 · 기준 ${sg(r2(m.thr))}% · 시험 ${m.wf.n}묶음 평균 ${m.wf.m}% (t ${m.wf.t}) → 점수로도 삼`);
    }).catch(() => null).finally(() => { this.scBusy = false; });
    return true;
  },
  // 켜짐 (30초 메모 · fresh 면 다시 · 끌 때 유진 말 + 텔레그램 한 번)
  scLiveNow(now = Date.now(), fresh = false) {
    if (!fresh && this.scLv && now - this.scLv.at < SC.liveMs && now >= this.scLv.at && this.scLv.md === scModeOf(this.cfg)) return this.scLv.v;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const S = this.scS(), r = scLive(this.cfg || {}, S, tr, now);
    if (r.ch) this.scSave();
    if (r.say) { this.ui?.say?.('DESK', r.say); if (r.tg) { try { tgSend(r.say, `dsc:off:${now}`, this.cfg); } catch { /* 알림만 */ } } }
    this.scLv = { at: now, v: r, md: scModeOf(this.cfg) }; return r;
  },
  // 코인 자기 손해면 이유 (1분 메모)
  scBanNo(m, now = Date.now()) {
    const C = (this.scBn ||= {}), c = C[m]; if (c && now - c.at < SC.memoMs && now >= c.at) return c.v;
    let v = ''; try { v = scBan(scRows(this.deskL?.() || {}, now, Infinity), m, this.deskS?.()?.since?.[m] || 0); } catch { v = ''; }
    C[m] = { at: now, v }; return v;
  },
  // 예전 관문이 '안 삼'이라 한 신호 → 점수 (o = { kind, row(그림자·특징 줄), need(기대 관문 문턱 · 이미 넘었으면 0), x(deskTry 값) }) → 넘으면 이번 초 줄에 넣음
  scTry(m, now = Date.now(), o = {}) {
    if (scModeOf(this.cfg) === 'off' || !o.x || !o.row) return null;
    const C = (this.scC ||= {}), k = `${m}|${o.kind || ''}`; if (now - (C[k] || 0) < SC.sigMs) return null;
    const L = this.scLiveNow(now); if (!L.on) return null;
    const M = this.scS().m, p = scPredict(M, o.row); if (!p) return null;
    const bar = Math.max(M.thr, fin(+o.need) ? +o.need : 0); // 기대 관문: 점수 기대도 그 문턱을 넘어야
    if (!(p.ev > bar)) return null;
    C[k] = now;
    if (this.scBanNo(m, now)) return null;
    o.row.sc = 1; o.row.sev = p.ev; this.dkLogDirty = true;
    (this.scQ ||= []).push({ m, ev: p.ev, kind: o.kind, x: { ...o.x, sc: { ev: p.ev, top3: p.top3, thr: M.thr } } });
    return p;
  },
  // 이번 초 점수 신호: 점수 높은 것부터 빈 데스크 자리만큼 (코인마다 하나)
  scFlush(now = Date.now()) {
    const Q = this.scQ; if (!Q?.length) return 0;
    this.scQ = [];
    let free = 1; try { free = this.deskSlots ? this.deskSlots() : 1; } catch { free = 0; }
    const seen = new Set(), go = [];
    for (const q of [...Q].sort((a, b) => b.ev - a.ev)) { if (go.length >= free) break; if (seen.has(q.m)) continue; seen.add(q.m); go.push(q); }
    for (const q of go) {
      try { this.ui?.say?.('DESK', `${scExplain(q.x.sc)} → ${q.x.name || q.m.replace(/^KRW-/, '')} 매수 시도 (예전 관문은 안 삼)`); } catch { /* 말만 */ }
      this.deskTry?.(q.m, q.x, now)?.catch?.(() => null);
    }
    return go.length;
  },
  scHalf(trades = []) { return scHalfK(trades, this.cfg?.mode || null); },
};
