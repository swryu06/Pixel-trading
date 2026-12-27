// 📐 점수 공식 자동 학습 (AI 0원)
//  회의 점수판(TEAM 기록)마다 직원별 원래 점수(parts)·차트 점수(Q)·시완 장면(KNN)과,
//  1시간 뒤 "우리 매도 규칙대로 팔았으면"(손절·목표·20분 점검·60분 정리, 비용 뺌) 수익(xr)을 모아
//  같은 회의 후보끼리 비교(시장 전체 흐름 빼기)해서 누구 점수가 실제로 맞았는지 회귀로 찾음.
//  예전 70%로 배우고 최근 30%로 시험해서, 기본 공식보다 확실히 나을 때만 씀. 쓸 때도 건수/(건수+200)만큼만 섞음
//  시험은 "실제로 쓸 모양 그대로": 70%로 배운 계수를 똑같이 자르고(직원 0 아래 없음)·크기 맞추고·지금 무게와 섞고·이미 오른 정도 ±0.75 자른 공식으로 잼
//  (자르고 섞기 전 회귀 계수로만 재면 카드 상관이 실제로 쓰는 공식보다 몇 배 좋게 나옴)
//  🔁 비교 기준은 늘 "기본 공식"(학습 안 쓸 때 도는 공식)을 시험 줄 원래 점수로 다시 매긴 것 · 한 번 통과하면 기본보다 낮아질 때까지 계속 씀
import { preds, agentStats } from './journal.js';
import { trades, STRONG } from './journal.js'; // 📐 모든 매수 매도 방식 · 🏃 더 들고 가기 실제 거래 확인
import { load, save, isEvidenceTeam } from './store.js';
import { stfState } from './stf.js';
import { wkLive } from './wgtkeep.js'; // ⚖️⏱ v228.92 무게 합계 유지 스위치 (같은 스위치로 30분 채점)
import { isScalp } from './sim.js'; // 🧠 v228.76 검사: 기찬·영민 환산표는 1층 모델로 바꾸기 전 줄로만 // 🔧 v178: AI 직원이 안 본 줄(ai0 · AI 칸 없음)은 학습·순위·환산·과외에서 뺌

export const LEARN = { minN: 120, last: 800, ridge: 1, k: 200, margin: 0.03, minR: 0.05, wMax: 2, split: 0.7, tPass: 2.3, tKeep: 0 }; // 🧪 v226.15 tPass·tKeep: 회의 묶음 t (잡음 세상에서 켜진 시간 30%→5% 아래 · 이미 쓰던 중이면 t≥0 이면 계속 = 예전과 거의 같음)
export const KEYS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE', 'Q', 'KNN', 'SETUP']; // 📐 v195 SETUP: 차트 자리 칸 (parts.SETUP · 예전 줄엔 없음 → 0)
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
const BASE_W = { Q: 0.5, KNN: 0, SETUP: 1 }; // 지금 공식: 차트 점수 ×0.5, 시완 장면은 안 씀 · 📐 차트 자리 ×1
export const W_FLOOR = 0; // 🎓 성과급제: 같은 회의 비교에서 실제로 못 맞히는 직원은 0까지 내림 (예전엔 ×0.5 아래로 안 내렸음)
// 🎓 직원 순위 실력: 같은 회의 후보끼리, 그 직원 점수가 높은 코인이 실제로(규칙대로 팔았으면, 비용 뺌) 더 올랐나 (상관)
//  건수가 적으면 0 쪽으로 줄여서 봄(건수/(건수+k)). minN 건 넘게 쌓였는데 상관이 −1/√건수 아래(우연으론 보기 힘든 거꾸로) → 발언권 정지(무게 0),
//  줄인 상관이 low 미만 → 무게 최대 0.5 (0 근처 직원을 우연히 정지시키지 않게: 진짜 상관 +0.03 이어도 200건이면 1/3쯤은 0 이하로 나옴)
//  정지된 직원 몫은 나머지 직원에게 나눠 줌(합계 무게 그대로 → 점수 기준 1·1.5·2점이 그대로 통함)
export const RANK = { minN: 200, k: 200, low: 0.03, cap: 2, tMute: 2.5 };
// 🧪 v226.15 정지(⛔)는 상관 < −1/√건수 만으론 안 함: 그건 한쪽 16% 기준이라 실력 0 직원 6명 중 1명 이상이 3번 중 2번꼴로 정지됐음
//  → 회의로 묶은 t ≤ −2.5 도 같이 (직원 6명 나눠 한쪽 약 0.6%씩 · 같은 회의 후보는 서로 묶여 있어 회의 단위로 셈). 그 사이는 ▽ 축소(최대 0.5)
export const AG = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
export function corr(xs, ys) {
  if (xs.length < 5) return null;
  const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? +(sxy / Math.sqrt(sxx * syy)).toFixed(3) : null;
}
// 📈 민재 코드 승격 중 AI 민재를 안 부른 회의는 parts 에 TARO 가 없음 (차트 칸은 코드 점수 TC) → 0점이 아니라 '없음'(회의 평균으로 채워 비교에서 0 · 🎓 순위 실력에서 뺌)
const noTaro = p => !!p.parts && !('TARO' in p.parts);
// 📐 v195 차트 단타로 점수를 낸 줄(sx: 살 자리 후보): 회의가 실제로 쓴 식대로 → 민재 ×1.5 · 차트 품질 ×1.5 · 기찬·영민 감점 ×0.3 (setups SU.taroX·simX·newsClamp 와 같음)
export const SX = Object.freeze({ taro: 1.5, sim: 1.5, clamp: ['NOVA', 'VIBE'] });
const sxOf = (k, v, on) => (!on || v == null ? v : k === 'TARO' ? v * SX.taro : k === 'Q' ? v * SX.sim : SX.clamp.includes(k) && v < 0 ? Math.round(v * 0.3 * 1e4) / 1e4 : v);
const featOf = p => { const fx = fxOf(p.rk); return ALL.map(k => k === 'KNN' ? (Number.isFinite(p.knn) ? p.knn : 0) : FX.includes(k) ? fx[k] : k === 'TARO' && noTaro(p) ? null : sxOf(k, +(p.parts?.[k] || 0), !!p.sx)); };

// 🧪 v226.15 최근 N줄 (맨 앞 회의가 반쯤 잘리면 그 회의는 뺌: 후보 일부만 남으면 회의 평균이 틀어짐)
export function lastMeets(ok, N) {
  const ps = ok.slice(-N);
  if (ok.length > ps.length && ps.length && ok[ok.length - ps.length - 1].at === ps[0].at) { const a = ps[0].at; return ps.filter(p => p.at !== a); }
  return ps;
}
// 같은 회의(같은 시각) 후보 2개 이상인 것만 · 회의 안 평균을 빼서 시장 흐름 제거
//  ⏱ v228.92 y: 결과 칸 ('xr' 규칙대로 팔았으면 · 'x30' 회의 뒤 30분, 둘 다 비용 뺌) · x30 은 그 칸이 있는 줄만 (한 학습에 두 결과를 섞지 않음)
export function learnRows(list = preds(), y = 'xr') {
  const ps = lastMeets(list.filter(p => isEvidenceTeam(p) && p.parts && Number.isFinite(p[y]) && Number.isFinite(p.total)), LEARN.last);
  const g = new Map();
  for (const p of ps) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  const groups = [];
  for (const [at, arr] of g) {
    if (arr.length < 2) continue;
    // 이미 오른 정도가 없는 후보(예전 기록·스캘핑 아님)는 그 회의 평균으로 채움 → 비교에서 0
    const X = arr.map(featOf), mX = ALL.map((_, j) => { const v = X.map(r => r[j]).filter(x => x != null); return v.length ? mean(v) : 0; });
    for (const r of X) for (let j = 0; j < r.length; j++) if (r[j] == null) r[j] = mX[j];
    const my = mean(arr.map(p => p[y])), mt = mean(arr.map(p => p.total));
    groups.push({ at, rows: arr.map((p, i) => ({ g: at, x: X[i].map((v, j) => v - mX[j]), y: p[y] - my, old: p.total - mt, r: X[i].map((v, j) => (p.sx && AG.includes(ALL[j]) && !(ALL[j] === 'TARO' && noTaro(p)) ? +(p.parts?.[ALL[j]] || 0) : v)), ...(p.sx ? { sx: 1 } : {}) })) }); // r: 원래 점수 그대로 (📏 환산표용 · sx 줄도 원래 점수)
    arr.forEach((p, i) => { if (noTaro(p)) groups.at(-1).rows[i].nt = 1; }); // 📈 AI 민재 없는 줄 표시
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
export const LEARN_KEY = 'learnOn'; // 🔁 지난 시험에서 쓰기로 했나 (폰에 저장 · 앱 다시 켜도 이어감) · ⏱ v228.92 y: 어느 결과 칸 공식인가 (다른 칸이면 쓰던 중 아님 → 엄격 시험부터)
let memo = { xr: { at: 0, v: null }, x30: { at: 0, v: null } }; // ⏱ v228.92 결과 칸마다 따로 기억 (번갈아 불러도 서로 지우지 않음)
const learnWas = y => { const s = load(LEARN_KEY, { on: false }) || {}; return !!s.on && (s.y || 'xr') === y; };
//  was: 지금 학습 공식을 쓰는 중인가. 안 주면 자료 없이 부를 때만 폰 저장값, 자료를 넘기면 false (그 자료만으로 판단)
//  cal: 📏 환산표(calibWeights 결과). 쓰는 중이면 학습도 환산 점수로 (회의가 환산 점수에 학습 무게를 곱하니까)
//   · 시험 줄은 예전 70%로 만든 환산표로 바꿔서 잼 (최근 30%를 미리 보지 않게) · 비교 기준도 "기본 공식 + 환산"(학습이 안 돌 때 실제로 도는 공식)
//   · 안 주면 자료 없이 부를 때만 지금 환산표 상태, 자료를 넘기면 환산 없이 (그 자료만으로 판단)
//  y: ⏱ v228.92 결과 칸 ('xr' 예전 · 'x30' 스캘핑 30분 · learnY)
export function learnWeights(list = null, now = Date.now(), ag = null, was = null, cal = undefined, y = 'xr') {
  const useMemo = !list && !ag; // 부른 쪽이 자료를 안 줬을 때만 10분 기억 (ag 는 아래에서 채우니 미리 정함)
  if (cal === undefined) cal = useMemo ? calibWeights(null, now) : null;
  const calOn = !!(cal?.apply && AG.some(a => cal.T?.[a]?.tab));
  const mk = y === 'x30' ? 'x30' : 'xr', M = memo[mk];
  if (useMemo && M.v && now - M.at < 10 * 60e3 && M.v.calOn === calOn) return M.v; // 환산표가 켜지고 꺼지면 다시 배움
  if (was == null) was = useMemo ? learnWas(mk) : false;
  const done = v => { if (useMemo) { memo[mk] = { at: now, v }; const s = load(LEARN_KEY, { on: false }) || {}; if (v.apply !== !!s.on || (s.y || 'xr') !== mk) save(LEARN_KEY, { on: v.apply, at: now, ...(mk !== 'xr' ? { y: mk } : {}) }); } return v; };
  const src = list || preds();
  const groups = learnRows(src, y), n = groups.reduce((t, g) => t + g.rows.length, 0);
  const cut = Math.floor(groups.length * LEARN.split), trG = groups.slice(0, cut), teG = groups.slice(cut), trRaw = trG.flatMap(g => g.rows);
  const Tt = calOn ? calibFit(trG) : null, tr = calOn ? calRows(trG, Tt, cal.mix) : trRaw, te = calOn ? calRows(teG, Tt, cal.mix) : teG.flatMap(g => g.rows);
  const all = calOn ? calRows(groups, cal.T, cal.mix) : groups.flatMap(g => g.rows);
  const v = { ...(y !== 'xr' ? { y } : {}), n, groups: groups.length, te: te.length, apply: false, was, kept: false, calOn, w: null, rRef: null, rLive: null, rNew: null, rUse: null, why: '' };
  if (n < LEARN.minN || te.length < 20) { v.why = `같은 회의 후보 비교 ${n}/${LEARN.minN}건 (쌓이면 학습)`; return done(v); }
  const mix = +(n / (n + LEARN.k)).toFixed(2);
  ag ||= agentStats(src, undefined, y === 'x30' ? 'x30' : 'hit');
  // 시험: 예전 70%만으로 "실제로 쓸 공식"을 그대로 만들어 최근 30%에서 잼 (자르기·크기 맞춤·섞기·점수 차이 거의 안 낸 직원은 지금 무게)
  const bt = ridge(tr), lt = learnedOf(bt, tr);
  const live = j => tr.filter(r => Math.abs(r.x[j]) > 1e-9).length;
  const Wt = Object.fromEntries(ALL.map((k, j) => [k, FX.includes(k) ? useW(k, lt[k], mix) : (AG.includes(k) || k === 'SETUP') && live(j) < 30 ? oldW(k, ag) : useW(k, lt[k], mix, oldW(k, ag))]));
  v.setupN = (j => all.filter(r => Math.abs(r.x[j]) > 1e-9).length)(ALL.indexOf('SETUP')); // 📐 차트 자리 칸이 점수 차이를 낸 줄 (30 미만이면 원래 무게 1)
  const ys = te.map(r => r.y), Wb = refW(ag, rankOf(trRaw)); // 🎓 관문은 늘 원래 점수로
  v.rRef = corr(te.map(r => scoreOf(Wb, r.x)), ys); // 기본 공식 (같은 시험 줄 · 📏 환산 중이면 환산 점수로 = 학습이 안 돌 때 실제로 도는 공식)
  v.rLive = corr(te.map(r => r.old), ys); // 그때 실제로 돈 공식 (카드 참고용 · 판단엔 안 씀)
  v.rNew = corr(te.map(r => dot(bt, r.x)), ys); // 자르고 섞기 전 회귀만 (참고)
  v.rUse = corr(te.map(r => scoreOf(Wt, r.x)), ys);
  // 🧪 v226.15 회의 묶음 t: 시험 회의마다 (쓸 공식 − 기본 공식) 같은 회의 순위 맞힘 차이 → 평균/표준오차
  //  상관 +0.03 만으론 잡음 세상에서 3번 중 1번꼴로 켜졌음 (같은 시험 줄을 10분마다 다시 봐서) → 회의 단위로 확실히 나을 때만
  v.t = blockT(teG.map(g => g.rows.length), te.map(r => scoreOf(Wt, r.x)), te.map(r => scoreOf(Wb, r.x)), ys);
  const ref = v.rRef ?? 0, pass = v.rUse != null && v.rUse >= LEARN.minR && v.rUse > ref + LEARN.margin && v.t >= LEARN.tPass;
  v.kept = !pass && was && v.rUse != null && v.rUse >= ref && v.t >= LEARN.tKeep; // 계속 쓰기도 회의 묶음으로 조금은 나아야 (운 좋게 한 번 켜진 게 눌러앉지 않게) // 🔁 쓰던 중이면 기본 공식보다 낮아질 때까지 계속 (조금 흔들릴 때마다 꺼졌다 켜졌다 안 함)
  v.apply = pass || v.kept;
  // 쓸 때는 전체로 다시 배움 (같은 방식으로 자르고 크기 맞춤) · 음수는 0 (직원은 섞은 뒤 W_FLOOR 아래로 안 내림)
  v.learned = learnedOf(ridge(all), all);
  // 이미 오른 정도는 평균에서 얼마나 벗어났나로 씀(평균 후보는 0) → 점수 크기(기준 1·1.5·2점)가 한쪽으로 밀리지 않게
  const raw = src.filter(p => isEvidenceTeam(p) && p.rk).slice(-LEARN.last).map(p => fxOf(p.rk));
  v.mu = Object.fromEntries(FX.map(k => { const xs = raw.map(r => r[k]).filter(x => x != null); return [k, xs.length ? +mean(xs).toFixed(3) : 0]; }));
  v.mix = mix;
  const pc = `${Math.round(mix * 100)}%`, rb = v.rRef ?? '—';
  v.why = pass ? `✓ 최근 ${te.length}건 시험: 실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse} > 기본 공식 ${rb} → ${pc} 섞어 씀`
    : v.kept ? `✓ 최근 ${te.length}건 시험: 실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse} ≥ 기본 공식 ${rb} → 쓰던 중이라 계속 ${pc} 섞어 씀 (기본보다 낮아지면 끔)`
    : was ? `실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse ?? '—'} < 기본 공식 ${rb} (최근 ${te.length}건 시험) → 기본 공식보다 낮아져 기본 공식으로 돌아감`
    : `실제로 쓸 공식(섞은 뒤) 상관 ${v.rUse ?? '—'} · 기본 공식 ${rb} (최근 ${te.length}건 시험) → 확실히 낫지 않아 기본 공식 유지`;
  v.why += ` · 자르고 섞기 전 회귀 상관 ${v.rNew ?? '—'} (참고)${calOn ? ' · 📏 환산 점수로 배움' : ''} · 회의 묶음 t ${v.t ?? '—'} (켜려면 ≥${LEARN.tPass}, 계속 쓰려면 ≥${LEARN.tKeep})`;
  return done(v);
}
// 회의 묶음 t (같은 회의 후보는 서로 묶여 있어 줄 단위 상관은 실제보다 확실해 보임): 회의마다 두 공식 점수를 회의 안 평균 빼고 크기 맞춰
//  결과와 곱한 합의 차이 d → t = 평균 d / 표준오차. 회의 5개 미만이면 0
export function blockT(lens, u, b, y) {
  const su = sd(u) || 1, sb = sd(b) || 1, d = []; let i = 0;
  for (const n of lens) {
    const U = u.slice(i, i + n), B = b.slice(i, i + n), Y = y.slice(i, i + n), mu = mean(U), mb = mean(B); i += n;
    d.push(Y.reduce((t, yy, k) => t + ((U[k] - mu) / su - (B[k] - mb) / sb) * yy, 0));
  }
  if (d.length < 5) return 0;
  const m = mean(d), s = sd(d) * Math.sqrt(d.length / (d.length - 1));
  return s > 0 ? +(m / (s / Math.sqrt(d.length))).toFixed(2) : m > 0 ? 9 : 0;
}
export function _resetLearn() { memo = { xr: { at: 0, v: null }, x30: { at: 0, v: null } }; }

// 🎓 직원(과 이미 오른 정도)별 순위 실력: 같은 회의 안 상관 · 건수 · 줄인 상관 · 상태
export function rankSkill(list = preds(), y = 'xr') { return rankOf(learnRows(list, y).flatMap(g => g.rows)); }
// ⏱ v228.92 스캘핑 채점 시간: ⚖️ 무게 합계 유지가 실전(같은 스위치 · 되돌림도 같이)이고 ⚡스캘핑이면 직원 무게 학습(📐 학습 · 🎓 순위 · 성적표)을
//  회의 뒤 30분 수익(x30, 비용 뺌)으로. x30 이 있는 같은 회의 짝 줄이 LEARN.minN(120)건 쌓이기 전엔 예전 xr (한 학습에 섞지 않음)
//  30분: 스캘핑 실제 보유가 20분 점검 ~ 60분 끝 사이(📋 보유 중간값 표시) → 30분이 그 가운데 · 15분(x15)은 기록·표시만 (더 시끄러운 이른 값)
let ymemo = { at: 0, v: null };
export function learnY(cfg = {}, list = null, now = Date.now()) {
  try {
    if (!isScalp(cfg) || !wkLive(cfg, now)) return 'xr';
    if (!list && ymemo.v && now - ymemo.at < 60e3) return ymemo.v.y;
    const n = learnRows(list || preds(), 'x30').reduce((t, g) => t + g.rows.length, 0), y = n >= LEARN.minN ? 'x30' : 'xr';
    if (!list) ymemo = { at: now, v: { y, n } };
    return y;
  } catch { return 'xr'; }
}
export const learnYN = () => ymemo.v?.n ?? null; // 📋 x30 짝 줄 수 (마지막 계산)
export const x30N = (list = preds()) => learnRows(list, 'x30').reduce((t, g) => t + g.rows.length, 0); // 📋 표시용
export function _resetLearnY() { ymemo = { at: 0, v: null }; }
function rankOf(all) {
  const out = {};
  ALL.forEach((k, j) => {
    const rs = k === 'TARO' ? all.filter(r => !r.nt) : all; // 📈 AI 민재를 안 부른 회의는 민재 순위 실력에서 뺌 (0점으로 세면 상관이 묽어짐)
    const xs = rs.map(r => r.x[j]), live = xs.filter(x => Math.abs(x) > 1e-9).length;
    const ic = live >= 5 ? corr(xs, rs.map(r => r.y)) : null, n = live;
    const s = ic == null ? null : +(ic * n / (n + RANK.k)).toFixed(3);
    const t = ic == null ? null : clusterTOf(rs, j);
    const status = !AG.includes(k) || ic == null || n < RANK.minN ? 'few' : ic < -1 / Math.sqrt(n) && t != null && t <= -RANK.tMute ? 'mute' : s < RANK.low ? 'low' : 'ok';
    out[k] = { ic, n, s, t, status };
  });
  return out;
}
// 회의로 묶은 t (결과 ~ 점수 기울기, 회의 안 평균은 이미 뺐음 · 회의별 Σx·잔차 로 표준오차) · 회의 5개 미만이면 null
//  예전 줄(g 없음)은 줄마다 한 묶음
function clusterTOf(rs, j) {
  let sxx = 0, sxy = 0;
  for (const r of rs) { sxx += r.x[j] ** 2; sxy += r.x[j] * r.y; }
  if (!(sxx > 0)) return null;
  const b = sxy / sxx, G = new Map();
  rs.forEach((r, i) => { const key = r.g ?? i; G.set(key, (G.get(key) || 0) + r.x[j] * (r.y - b * r.x[j])); });
  if (G.size < 5) return null;
  let v = 0; for (const u of G.values()) v += u * u;
  const se = Math.sqrt(v * G.size / (G.size - 1)) / sxx;
  return se > 0 ? +(b / se).toFixed(2) : null;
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
// 📏 직원별 점수 환산표 (AI 0원): 회의는 직원 점수를 그대로 더해 왔음 → ① 늘 ±2 를 주는 "목소리 큰" 직원이 실력이 약해도 합계를 쥐고
//  ② 어떤 직원은 +2 가 +1 보다 나쁨(이미 오른 코인에 흥분). 직선 무게(기본 공식·학습 공식)로는 ②를 못 고침
//  → 직원마다 점수 칸(-2·-1·0·+1·+2)별로, 같은 회의 후보끼리 비교한 실제 결과(규칙대로 팔았으면·비용 뺌)로 점수를 환산
//  · 자료가 적은 칸은 "그 직원 평균 기울기 직선"(= 원래 점수 모양) 쪽으로 당김 · 0점은 늘 0 · ±2 안 · 칸 부호는 안 뒤집음(+를 −로 안 바꿈)
//  · 전체로 거꾸로(기울기 ≤ 0)인 직원 · 0 아닌 점수가 적은 직원(소식 없으면 0점인 기찬)은 원래 점수 (거꾸로는 🎓 관문이 따로 다룸)
//  · 직원 사이: 1점당 실제 차이가 큰 직원은 키우고 작은 직원(늘 ±2인데 차이는 작은)은 줄임(건수 적으면 평균 쪽)
//  · 점수 크기 지키기 (기준 1·1.5·2점, ⭐ +1.5): ① 환산한 직원 합의 같은 회의 안 흔들림을 원래와 같게 (±2 자르기 전 기준 · 자른 뒤엔 더 작을 수 있음)
//    ② 기준의 뜻 = 기준을 넘는 후보 비율: 지금 기본 공식으로 최근 기록을 매겨 원래 점수와 5%p 넘게 다르면 섞는 양을 줄임
//    (①만으론 못 지킴: ±2 에 붙어 흔들림이 줄거나, 점수가 한쪽(+)으로 몰린 직원을 줄이거나 키우면 합계 수준이 움직임 ·
//     모의 세계 40개씩에서 ①만 쓰면 켜진 경우 4번 중 3번꼴로 5%p 넘게, 많게는 25%p 바뀌었음 → ②를 더해 늘 5%p 안)
//  쓰는 건 📐 학습처럼 시험 통과할 때만: 예전 70% 회의로 만든 표를 최근 30%에서 "기본 공식 + 환산" vs "기본 공식 + 원래 점수" 상관으로 비교
//  쓸 때도 건수/(건수+200)만큼만 섞음 · 기록(parts)은 늘 원래 점수 (🎓·채점은 원래 점수로, 표는 매번 원래 점수에서 다시 만듦)
//  📐 학습 공식도 환산 점수로 배우고 씀 (learnWeights cal) · 모의 세계에서 "학습이 돌 땐 환산 쉼"보다 나았음 (쉬면 학습이 도는 동안 환산 효과가 사라짐)
export const CALIB = { minN: 120, minNZ: 100, k0: 50, kg: 200, k: 200, margin: 0.04, minR: 0.05, shareMax: 5, th: [1, 1.5, 2, 2.5, 3, 3.5] };
export const CALIB_KEY = 'calibOn'; // 지난 시험에서 쓰기로 했나 (폰에 저장 · 작게)
export const LV = [-2, -1, 0, 1, 2];
const NZ = [0, 1, 3, 4]; // 0점 칸은 기준이라 뺌
const hat = s => { const v = clip(+s || 0, -2, 2); return LV.map(l => Math.max(0, 1 - Math.abs(v - l))); }; // 칸 사이 점수(1.5)는 두 칸에 반씩
// 환산: tab = [c(-2), c(-1), 0, c(+1), c(+2)] · 칸 사이는 직선 · 표가 없으면 원래 점수
export const calOf = (tab, s) => (Array.isArray(tab) ? +hat(s).reduce((t, w, i) => t + w * tab[i], 0).toFixed(3) : +s || 0);
export function calibFit(groups) {
  const all = groups.flatMap(g => g.rows), out = {};
  for (const a of AG) {
    const j = ALL.indexOf(a), xs = all.map(r => r.x[j]);
    const sxx = xs.reduce((t, x) => t + x * x, 0), b = sxx ? xs.reduce((t, x, i) => t + x * all[i].y, 0) / sxx : 0;
    const o = out[a] = { n: xs.filter(x => Math.abs(x) > 1e-9).length, nz: all.filter(r => Math.abs(r.r[j]) >= 0.5).length,
      cnt: LV.map((_, i) => Math.round(all.reduce((t, r) => (a === 'TARO' && r.nt ? t : t + hat(r.r[j])[i]), 0))), b: +b.toFixed(4), tab: null, why: '' }; // 📈 AI 민재 없는 줄은 칸 수에서 뺌
    o.why = o.nz < CALIB.minNZ || o.n < CALIB.minNZ ? 'few' : !(b > 0) ? 'neg' : ''; // 0 아닌 점수 적음 · 전체로 거꾸로(0 이하)
    o.b0 = b;
  }
  const C = AG.filter(a => !out[a].why);
  if (!C.length) { for (const a of AG) delete out[a].b0; return out; }
  const bb = mean(C.map(a => out[a].b0)), lev = {}; // 직원 사이 크기: 1점당 차이(기울기)를 건수만큼만 믿음 (적으면 환산할 직원 평균 쪽)
  for (const a of C) {
    const o = out[a], j = ALL.indexOf(a), g = (o.n * o.b0 + CALIB.kg * bb) / (o.n + CALIB.kg), g0 = NZ.map(i => g * LV[i]), rows = [];
    for (const gr of groups) { // 같은 회의 안에서 칸 비율을 빼고 비교 (시장 흐름·회의 전체에 같은 점수 준 건 빠짐)
      const H = gr.rows.map(r => hat(r.r[j])), m = NZ.map(i => mean(H.map(h => h[i])));
      gr.rows.forEach((r, k) => { const x = NZ.map((i, q) => H[k][i] - m[q]); rows.push({ x, y: r.y - dot(g0, x) }); });
    }
    const d = ridge(rows, CALIB.k0); // 칸마다 직선(g × 점수)에서 얼마나 벗어나나 · 자료 적은 칸은 직선 그대로
    lev[a] = LV.map((l, i) => (l ? g0[NZ.indexOf(i)] + d[NZ.indexOf(i)] : 0)); // 칸별 실제 차이 (수익 % 단위)
    o.g = +g.toFixed(4);
  }
  // 점수 단위로: 환산한 직원 합의 (같은 회의 안) 흔들림을 ±2 자르기 전 기준으로 원래와 같게
  //  자른 뒤엔 잘 맞히는 직원이 ±2 에 붙어 흔들림이 원래보다 작을 수 있음(모의 세계 0.55~1배, 가운데 0.7). 자른 뒤 기준으로 다시 키우면
  //  모자란 흔들림을 목소리 큰 약한 직원(재윤 ±2 → ±1.6~2)과 흥분 직원(+2 ≥ +1)이 채워 환산의 목적이 사라져서 안 키움
  //  → 기준 1·1.5·2점의 뜻(기준을 넘는 후보 비율)은 calibWeights 의 기준 지키기(calibShift)로 따로 지킴
  const js = C.map(a => ALL.indexOf(a)), rawD = [], calD = [];
  for (const gr of groups) {
    const rs = gr.rows.map(r => js.reduce((t, j) => t + r.r[j], 0)), cs = gr.rows.map(r => C.reduce((t, a, q) => t + calOf(lev[a], r.r[js[q]]), 0));
    const mr = mean(rs), mc = mean(cs); rs.forEach((v, i) => { rawD.push(v - mr); calD.push(cs[i] - mc); });
  }
  const k = sd(calD) > 0 ? sd(rawD) / sd(calD) : 0;
  for (const a of AG) {
    delete out[a].b0;
    if (C.includes(a) && k > 0) out[a].tab = LV.map((l, i) => { const v = clip(k * lev[a][i], -2, 2); return +(l > 0 ? Math.max(0, v) : l < 0 ? Math.min(0, v) : 0).toFixed(2); });
  }
  return out;
}
// 기준(1·1.5·2점, ⭐ +1.5)을 넘는 후보 비율이 원래 점수와 몇 %p 다른가 (가장 크게 다른 기준) · 기본 공식 W · mix 만큼 섞은 환산
//  흔들림을 맞춰도 ±2 에 붙어 흔들림이 줄거나, 점수가 한쪽(+)으로 몰린 직원을 줄이거나 키우면 합계 수준 자체가 움직임 → 이걸로 따로 막음
export function calibShift(groups, T, mix, W) {
  const rows = groups.flatMap(g => g.rows), C = AG.filter(a => T?.[a]?.tab);
  if (!rows.length || !C.length || !(mix > 0)) return 0;
  const B = Object.fromEntries(C.map(a => [a, blendTab(T[a].tab, mix)])); // 회의가 실제로 쓰는 값 그대로 (scoreCalib 과 같은 반올림)
  const tot = (r, cal) => ALL.reduce((t, k, j) => t + (FX.includes(k) ? 0 : (W[k] || 0) * (cal && B[k] ? calOf(B[k], r.r[j]) : r.r[j])), 0);
  const a = rows.map(r => tot(r, false)), b = rows.map(r => tot(r, true)), cnt = (v, t) => v.filter(x => x >= t - 1e-9).length;
  return Math.max(...CALIB.th.map(t => Math.abs(cnt(b, t) - cnt(a, t)) / rows.length * 100));
}
// 환산 점수로 다시 매긴 줄 (같은 회의 안 평균 다시 뺌) · mix 만큼만 섞음
function calRows(groups, T, mix) {
  const C = AG.filter(a => T?.[a]?.tab), js = C.map(a => ALL.indexOf(a));
  if (!C.length) return groups.flatMap(g => g.rows);
  return groups.flatMap(g => {
    const v = g.rows.map(r => js.map((j, q) => sxOf(C[q], (1 - mix) * r.r[j] + mix * calOf(T[C[q]].tab, r.r[j]), !!r.sx))), m = js.map((_, q) => mean(v.map(x => x[q]))); // 📐 sx 줄은 환산 뒤 차트 단타 식
    return g.rows.map((r, i) => { const x = r.x.slice(); js.forEach((j, q) => { x[j] = v[i][q] - m[q]; }); return { ...r, x }; });
  });
}
// 시험: 예전 70% 회의로 만든 환산표 · 🎓 관문(예전 70%) 기본 공식으로 최근 30%를 매겨 상관 비교
// 🧠 v228.76 검사: 기찬·영민 환산표는 1층 모델(Haiku 깊게 · ⚡ v228.87 보통)로 바꾸기 전 회의 줄로만 맞춤 → 이 표는 예전 모델(⚙ 끔 · 쉬는 중)에만 쓰임 (1층 모델 중엔 agents 가 원래 점수)
//  예전엔 바꾸기 전·뒤 줄을 섞어 맞춰서 새 모델 답이 예전 모델 표를 흔들었음 · 바꾼 적 없으면(stfSt.at 없음) 예전 그대로
const STF_CAL = ['NOVA', 'VIBE'];
const gAt = g => (typeof g.at === 'number' ? g.at : Date.parse(g.at));
export function calibFitStf(groups, at = (() => { try { return stfState().at; } catch { return null; } })()) {
  const T = calibFit(groups);
  if (!Number.isFinite(at)) return T;
  const pre = groups.filter(g => Number.isFinite(gAt(g)) && gAt(g) < at);
  if (pre.length === groups.length) return T;
  const P = pre.length ? calibFit(pre) : null;
  for (const a of STF_CAL) T[a] = P?.[a] || { ...T[a], tab: null, why: 'stf' }; // 바꾸기 전 줄이 없으면 원래 점수
  return T;
}
function calibTest(trG, teG, ag, mix) {
  const tr = trG.flatMap(g => g.rows), te = teG.flatMap(g => g.rows), ys = te.map(r => r.y), Wb = refW(ag, rankOf(tr)), Tt = calibFitStf(trG);
  return { rRaw: corr(te.map(r => scoreOf(Wb, r.x)), ys), rCal: corr(calRows(teG, Tt, mix).map(r => scoreOf(Wb, r.x)), ys), Tt };
}
let cmemo = { at: 0, v: null };
//  was: 지금 환산표를 쓰는 중인가 (learnWeights 와 같음: 안 주면 자료 없이 부를 때만 폰 저장값)
export function calibWeights(list = null, now = Date.now(), ag = null, was = null) {
  const useMemo = !list && !ag;
  if (useMemo && cmemo.v && now - cmemo.at < 10 * 60e3) return cmemo.v;
  if (was == null) was = useMemo ? !!load(CALIB_KEY, { on: false }).on : false;
  const done = v => { if (useMemo) { cmemo = { at: now, v }; if (v.apply !== was) save(CALIB_KEY, { on: v.apply, at: now }); } return v; };
  const src = list || preds();
  const groups = learnRows(src), n = groups.reduce((t, g) => t + g.rows.length, 0);
  const cut = Math.floor(groups.length * LEARN.split), trG = groups.slice(0, cut), teG = groups.slice(cut), te = teG.reduce((t, g) => t + g.rows.length, 0);
  const mix0 = +(n / (n + CALIB.k)).toFixed(2);
  const v = { n, te, apply: false, was, kept: false, mix: mix0, mix0, shift: 0, shift0: 0, rRaw: null, rCal: null, T: calibFitStf(groups), why: '' };
  if (n < CALIB.minN || te < 20) { v.why = `자료 부족 ${n}/${CALIB.minN}건`; return done(v); }
  ag ||= agentStats(src);
  // 📏 기준 지키기: 지금 기본 공식(🎓 관문 포함)으로 최근 기록을 매겼을 때 기준 넘는 후보 비율이 원래 점수와 shareMax %p 넘게 다르면
  //  섞는 양을 그 안으로 줄임 (결과 y 는 안 봄 → 시험 줄을 미리 보는 것 아님) · 줄인 양 그대로 시험
  const Wall = refW(ag, rankOf(groups.flatMap(g => g.rows))), sh = m => calibShift(groups, v.T, m, Wall);
  const s0 = sh(mix0);
  v.shift0 = v.shift = +s0.toFixed(1);
  if (s0 > CALIB.shareMax) { // 0.01 단위 이분법: lo 는 늘 기준 안 (0 = 원래 점수 = 0%p → 안 씀)
    let lo = 0, hi = Math.round(mix0 * 100);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (sh(mid / 100) <= CALIB.shareMax) lo = mid; else hi = mid; }
    v.mix = lo / 100; v.shift = +sh(v.mix).toFixed(1);
  }
  const mix = v.mix, t = calibTest(trG, teG, ag, mix);
  v.rRaw = t.rRaw; v.rCal = t.rCal;
  const pass = v.rCal != null && v.rCal >= CALIB.minR && v.rCal > (v.rRaw ?? 0) + CALIB.margin;
  v.kept = !pass && was && v.rCal != null && v.rCal >= (v.rRaw ?? 0);
  v.apply = (pass || v.kept) && mix > 0 && AG.some(a => v.T[a].tab); // 전체 자료로 다시 만든 표에 환산할 직원이 없으면 원래 점수
  const pc = `${Math.round(mix * 100)}%`, vs = `환산 상관 ${v.rCal ?? '—'} vs 원래 ${v.rRaw ?? '—'} (최근 ${te}건)`;
  const low = mix < mix0 ? ` · 기준 넘는 비율이 ${v.shift0}%p 바뀌어 ${Math.round(mix0 * 100)}%→${pc}로 줄임` : '';
  v.why = v.apply ? `✓ 쓰는 중 ${pc} 섞음${low} · ${vs}${v.kept ? ' · 쓰던 중이라 원래보다 낮아질 때까지 계속' : ''}` : was ? `원래 점수로 돌아감 · ${vs}${low}` : `시험 중: ${vs}${low} → 확실히 낫지 않아 원래 점수`;
  return done(v);
}
export function _resetCalib() { cmemo = { at: 0, v: null }; }
const blendTab = (tab, mix) => LV.map((l, i) => +((1 - mix) * l + mix * tab[i]).toFixed(2)); // 원래 점수와 mix 만큼 섞은 표
// 회의에 넘길 환산표: 시험 통과했을 때만 { mix, TARO: [5칸 실제로 쓰는 값(섞은 뒤)], ... } 아니면 null
//  기본 공식이든 📐 학습 공식이든 이 값에 무게를 곱함 (학습도 같은 환산 점수로 배웠음)
export function scoreCalib(C = calibWeights()) {
  if (!C?.apply) return null;
  const out = { mix: C.mix };
  for (const a of AG) if (C.T?.[a]?.tab) out[a] = blendTab(C.T[a].tab, C.mix);
  return Object.keys(out).length > 1 ? out : null;
}

// 회의에 넘길 가중치: 직원 성적표 가중치(agentStats) + Q·KNN. 학습이 통과했으면 섞음 (이미 오른 정도도 같이)
//  학습이 아직(시험 미통과)이면 🎓 순위 실력 관문으로: 같은 회의 비교에서 못 맞히는 직원은 발언권 정지·축소
//  ⏱ v228.92 안 넘긴 칸(성적표·학습·순위)은 learnY(cfg) 결과 칸으로 (끔·스윙·쌓이기 전 = 예전과 같음)
export function teamWeights(cfg = {}, ag, L, R = null) {
  const y = ag === undefined || L === undefined || !R ? learnY(cfg) : 'xr';
  if (ag === undefined) ag = agentStats(undefined, undefined, y === 'x30' ? 'x30' : 'hit');
  if (L === undefined) L = learnWeights(null, Date.now(), null, null, undefined, y);
  const out = { ...ag, Q: { n: 8, w: BASE_W.Q }, KNN: { n: 8, w: BASE_W.KNN }, SETUP: { n: 8, w: BASE_W.SETUP } };
  R = R || rankSkill(undefined, y);
  for (const k of AG) if (out[k] && R[k]) out[k] = { ...out[k], rank: R[k] }; // 직원에게 보여 줄 같은 회의 비교 성적 (무게는 안 알려 줌)
  if (cfg.scoreLearn !== false && L.apply) {
    for (const k of KEYS) {
      const old = oldW(k, ag);
      if (AG.includes(k) && (R[k]?.n ?? 0) < 30) continue;
      if (k === 'SETUP' && !((L.setupN ?? 0) >= 30)) continue; // 📐 v195 예전 줄엔 차트 자리 칸이 없음 → 쌓일 때까지 원래 무게 (0으로 배우지 않게) // 점수 차이를 거의 안 낸 직원(예: 소식 없으면 0점인 기찬)은 배울 게 없으니 원래 무게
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
  const ps = list.filter(p => isEvidenceTeam(p) && Number.isFinite(p.xr) && Number.isFinite(p.total) && Number.isFinite(p.need)).slice(-LEARN.last)
    .map(p => (Number.isFinite(p.needBase) && p.needBase !== p.need ? { ...p, need: p.needBase } : p)); // 📏 v169 점수대는 기본 기준으로 (🛑 브레이크와 무관)
  const row = a => ({ n: a.length, avg: a.length ? +mean(a.map(p => p.xr)).toFixed(2) : null, win: a.length ? Math.round(a.filter(p => p.xr > 0).length / a.length * 100) : null });
  const groups = learnRows(list);
  const all = groups.flatMap(g => g.rows);
  return { n: ps.length, weak: row(ps.filter(p => p.total < p.need)), pass: row(ps.filter(p => p.total >= p.need && p.total < p.need + 1.5)), strong: row(ps.filter(p => p.total >= p.need + 1.5)),
    rIn: corr(all.map(r => r.old), all.map(r => r.y)), pairs: all.length };
}

// 🔍 출구 규칙 진단: 규칙대로 팔았으면(xr) 어디서 팔렸나(xw)별로 · 같은 후보를 그냥 1시간 들고 있었으면(xh)과 비교
export const XW_KO = { stop: '처음 손절선', gap: '봉 시작부터 손절 아래', be: '본전으로 올린 손절선', check: '20분 점검 정리', trail: '점검 뒤 추적 손절', target: '목표가', time: '60분 끝' };
export function xrWhy(list = preds(), last = LEARN.last) {
  const ps = list.filter(p => isEvidenceTeam(p) && Number.isFinite(p.xr) && p.xw).slice(-last);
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
// ⭐ 줄만: v162부터 기준 넘은 후보(BUY)에도 xv 를 남기므로, 점수가 있는 줄은 ⭐(기준 +1.5 이상)만 · 점수 없는 예전 줄은 그대로 (그땐 ⭐만 xv 를 남김)
const starRow = p => !(Number.isFinite(p.total) && Number.isFinite(p.need)) || p.total >= p.need + STRONG.margin;
export function strongExit(list = preds(), { noTrail = false } = {}) {
  const x = list.filter(p => isEvidenceTeam(p) && p.xv && typeof p.xv === 'object' && starRow(p)).slice(-STYLE.last);
  const keys = ['base', 'long', 'trail', 'loose'];
  const has = k => x.filter(p => Number.isFinite(p.xv[k])); // 빈 칸은 0 으로 세지 않고 뺌
  const avg = Object.fromEntries(keys.map(k => { const h = has(k); return [k, h.length ? +mean(h.map(p => p.xv[k])).toFixed(3) : null]; }));
  const win = Object.fromEntries(keys.map(k => { const h = has(k); return [k, h.length ? Math.round(h.filter(p => p.xv[k] > 0).length / h.length * 100) : null]; }));
  let pick = 'base';
  if (x.length >= STYLE.minN && avg.base != null) for (const k of keys.slice(1)) if (!(noTrail && k === 'trail') && avg[k] != null && avg[k] > avg[pick] && avg[k] >= avg.base + STYLE.margin) pick = k;
  return { n: x.length, avg, win, pick, ready: x.length >= STYLE.minN };
}

// 📐 모든 매수 매도 방식 자동 선택 (⚙ exitPick): 같은 후보를 방식마다 같은 봉으로 계산한 짝 차이(그 방식 − 기본, 비용 뺌)로 판단
//  90분·목표 없이 추적·점검 완화: 기준 넘은 후보(BUY) 줄의 xv (그 칸이 있는 줄만) · 🏃 더 들고 가기: 점수와 상관없이 목표가에 닿은 후보 전부
//  (xrd − xr: 목표가에 닿기 전까진 기본과 똑같아서 닿은 줄만 다름)
//  같은 회의(at) 후보는 회의 평균 먼저 → 2시간 칸(blockH)마다 회의 평균의 평균 → t 는 칸 평균으로 (같은 코인이 이웃 회의에 또 나오고
//   장 흐름이 몇 시간 이어져 이웃 회의끼리 결과가 같이 움직임: 회의로만 묶으면 아무 차이 없는 세계에서도 15~23% 잘못 고름) →
//   칸 30개↑ · 평균 ≥ +0.05%p · t ≥ 2.8(후보 4개 · 칸끼리도 조금 이어짐) · 앞·뒤 절반 모두 + 일 때만 통과.
//   (아무 차이 없는 세계 · 코인 이어짐 50~70% · 장 흐름 ρ 0.5~0.6 에서 잘못 고르는 비율: 회의 묶음 t 2.4 면 15~24% · 2시간 칸 t 2.4 면 4~8% · t 2.8 이면 0.7~4.3%)
//  '목표 없이 추적'은 아래쪽 한계(xv.tl, 목표가 닿은 봉부터 봉 안에서 불리한 순서)로 · 🏃 더 들고 가기도 아래쪽 한계(xrd)로 (5분봉 0.3% 추적은 저가 먼저로 세면 낙관적)
//  통과한 것 중 매수 1번당 이득이 가장 큰 것 (🏃 은 '목표가에 닿은 것' 평균이라 기준 넘은 후보 중 닿는 비율을 곱해 같은 잣대로).
//  고른 방식은 평균 > 0 · t ≥ 1 인 동안 유지 (자주 안 바뀌게) · noTrail(🏃 '더 들고 가기' 채점 나쁨)이면 추적·더 들고 가기 안 고름 · off.ride(실제 거래 나빠 쉼)면 더 들고 가기 안 고름
export const PICK = { minM: 30, t: 2.8, holdT: 1, blockH: 2, last: 1000, keys: ['long', 'trail', 'loose', 'ride'] }; // last: 최근 몇 줄 (2시간 묶음 30개 = 약 60시간 치가 들어가게 · 점수판 보관 약 1,100줄)
// 묶음 통계: rows [{ at, d }] → 회의(at) 평균 → blockH 시간 칸마다 평균 → { m(칸 수), mean, t, h1, h2(시간 순 앞·뒤 절반 평균) } (blockH 0 이면 회의마다)
export function meetStat(rows, blockH = PICK.blockH) {
  const g = new Map();
  for (const r of rows) { if (!Number.isFinite(r.d)) continue; const k = String(r.at); if (!g.has(k)) g.set(k, []); g.get(k).push(r.d); }
  const b = new Map();
  [...g.entries()].forEach(([at, ds], i) => { const t = Date.parse(at), k = Number.isFinite(t) && blockH > 0 ? Math.floor(t / (blockH * 3600e3)) : `m${at}`; if (!b.has(k)) b.set(k, { t, i, vs: [] }); b.get(k).vs.push(mean(ds)); });
  const ms = [...b.values()].sort((a, c) => (a.t - c.t) || (a.i - c.i)).map(x => mean(x.vs));
  const m = ms.length; if (!m) return { m: 0, mean: null, t: null, h1: null, h2: null };
  const mu = mean(ms), sd = m > 1 ? Math.sqrt(ms.reduce((s, x) => s + (x - mu) ** 2, 0) / (m - 1)) : 0, h = Math.floor(m / 2), r3 = x => +x.toFixed(3);
  const t = sd > 1e-9 ? Math.max(-99, Math.min(99, mu / (sd / Math.sqrt(m)))) : mu > 1e-9 ? 99 : mu < -1e-9 ? -99 : 0; // 차이가 모두 같으면(소수 오차) ±99
  return { m, mean: r3(mu), t: +t.toFixed(2), h1: h ? r3(mean(ms.slice(0, h))) : null, h2: r3(mean(ms.slice(h))) };
}
const buyRow = p => isEvidenceTeam(p) && Number.isFinite(p.total) && Number.isFinite(p.need) && p.total >= p.need;
const rideRows = list => list.filter(p => isEvidenceTeam(p) && p.xw === 'target' && Number.isFinite(p.xrd) && Number.isFinite(p.xr)).slice(-PICK.last);
export function exitPick(list = preds(), { noTrail = false, was = null, off = {} } = {}) {
  const xs = list.filter(p => buyRow(p) && p.xv && typeof p.xv === 'object').slice(-PICK.last), rd = rideRows(list);
  const bx = list.filter(p => buyRow(p) && p.xw && Number.isFinite(p.xr)).slice(-PICK.last);
  const share = bx.length ? bx.filter(p => p.xw === 'target').length / bx.length : 0; // 기준 넘은 후보 중 목표가에 닿은 비율
  const st = {};
  for (const k of PICK.keys) {
    const kv = k === 'trail' ? 'tl' : k; // 목표 없이 추적: 아래쪽 한계 칸(tl)이 있는 줄만
    const s = meetStat(k === 'ride' ? rd.map(p => ({ at: p.at, d: p.xrd - p.xr })) : xs.filter(p => Number.isFinite(p.xv[kv]) && Number.isFinite(p.xv.base)).map(p => ({ at: p.at, d: p.xv[kv] - p.xv.base })));
    const block = noTrail && (k === 'trail' || k === 'ride') ? 'kept' : k === 'ride' && off.ride ? 'off' : '';
    const pass = s.m >= PICK.minM && s.mean >= STYLE.margin && s.t >= PICK.t && s.h1 > 0 && s.h2 > 0;
    st[k] = { ...s, pass, block, per: s.mean == null ? null : +(k === 'ride' ? s.mean * share : s.mean).toFixed(3) };
  }
  const ok = k => !!st[k] && !st[k].block;
  const keep = !!was && was !== 'base' && ok(was) && st[was].m > 0 && st[was].mean > 0 && st[was].t >= PICK.holdT;
  let pick = keep ? was : 'base';
  if (!keep) for (const k of PICK.keys) if (ok(k) && st[k].pass && (pick === 'base' || st[k].per > st[pick].per)) pick = k;
  return { pick, held: keep, st, share: +share.toFixed(3), n: xs.length, nRide: rd.length };
}
// 엔진용: 지난번 고른 방식(상태 'exitPick')으로 유지 조건을 보고, 바뀌면 저장 (작은 ASCII)
export function exitPickNow(o = {}, list = preds()) {
  const was = load('exitPick', null)?.pick || null, r = exitPick(list, { ...o, was });
  if (r.pick !== (was || 'base')) save('exitPick', { pick: r.pick, at: Date.now() });
  return r;
}
// 🏃 더 들고 가기 실제 거래 확인: 목표가에서 더 들고 간 거래(ride:1, tgtPct = 목표가 %)의 실제 판 값 % − 목표가 % (둘 다 비용 전, 같은 산 값 기준)
//  그런 거래 최근 30건 중 10건 이상인데 평균이 0 미만이면 3일 쉼 (쉬는 동안 ride 방식 포지션도 목표가에선 예전처럼 매도 회의) · 쉼이 끝나면 그 뒤 거래로만 새로 셈
export const RIDE = { recent: 30, minN: 10, offDays: 3 };
export const rideGain = t => {
  const o = Array.isArray(t?.outs) && t.outs.length ? t.outs : null, q = o ? o.reduce((s, x) => s + (+x[2] || 0), 0) : 0;
  const ex = o && q > 0 ? o.reduce((s, x) => s + (+x[1]) * (+x[2] || 0), 0) / q : t?.exit; // 나눠 판 거래는 판 값 평균
  return t?.entry > 0 && ex > 0 && Number.isFinite(t.tgtPct) ? (ex / t.entry - 1) * 100 - t.tgtPct : null;
};
export function rideOff(now = Date.now(), list = trades()) {
  const st = load('rideOff', {}) || {};
  if (st.until > now) return { ...st, why: rideOffWhy(st) };
  if (st.until) { save('rideOff', { reset: st.until }); return null; }
  const xs = list.filter(t => t.ride && !t.gone && Date.parse(t.at) > (st.reset || 0)).map(rideGain).filter(Number.isFinite).slice(-RIDE.recent);
  if (xs.length < RIDE.minN) return null;
  const d = mean(xs);
  if (d >= 0) return null;
  const off = { until: now + RIDE.offDays * 86400e3, n: xs.length, avg: +d.toFixed(3) };
  save('rideOff', off);
  return { ...off, why: rideOffWhy(off) };
}
// 저장은 숫자만 { until, n, avg } · 문장은 보여 줄 때
export const rideOffWhy = o => (o?.until ? `최근 ${o.n}번 더 들고 간 거래가 목표가에 판 것보다 평균 ${(+o.avg).toFixed(2)}%p` : '');
// 🔍 카드용: 목표가에 닿은 후보를 더 들고 갔으면 (xrd) vs 규칙대로 목표가에 팔았으면 (xr), 둘 다 비용 뺌
//  ride: 아래쪽 한계(봉 안에서 불리한 순서, 고르기에 씀) · up: 저가 먼저(유리한 순서) — 엔진 실제는 그 사이
export function rideWhy(list = preds()) {
  const rd = rideRows(list), avg = k => { const v = rd.map(p => p[k]).filter(Number.isFinite); return v.length ? +mean(v).toFixed(2) : null; };
  return { n: rd.length, ride: avg('xrd'), up: avg('xru'), rule: avg('xr') };
}

// 🤝 직원 의견 일치도: 점수판에서 직원(민재·재윤·기찬·헌재·영민·하준)이 합계와 같은 방향인 비율.
//  합계가 같아도 한두 명만 크게 좋아하는 것과 다 같이 좋아하는 건 다름 → 일치도 구간별로 "규칙대로 팔았으면"(xr, 비용 뺌)을 모아
//  기록상 지는 구간(30건 이상, 평균 마이너스, 전체보다 0.1%p 넘게 나쁨)이면 그 구간 후보는 크기 절반
export const AGREE = { bands: [[0, 60], [60, 80], [80, 101]], minN: 30, worse: 0.1, mult: 0.5, last: 400, minVotes: 3, min: 0.5 };
const AG_KEYS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
export function agreeOf(parts) {
  if (!parts) return null;
  // 📈 민재 코드 승격 중 회의(parts.TB = 점수판 차트 칸에 실제로 쓴 코드 점수)는 차트 표를 TB 로 (비교용 AI 점수 TARO 는 점수판에 안 넣었으니 안 셈)
  const vs = AG_KEYS.map(k => +(k === 'TARO' && 'TB' in parts ? parts.TB : parts[k])).filter(v => Number.isFinite(v) && Math.abs(v) >= AGREE.min);
  if (vs.length < AGREE.minVotes) return null;
  const tot = vs.reduce((s, v) => s + v, 0);
  return tot ? Math.round(vs.filter(v => Math.sign(v) === Math.sign(tot)).length / vs.length * 100) : 0;
}
export function agreeStats(list = preds()) {
  const xs = list.filter(p => isEvidenceTeam(p) && p.verdict === 'BUY' && Number.isFinite(p.xr) && p.parts).slice(-AGREE.last)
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
