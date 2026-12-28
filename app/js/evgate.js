// 🎯 v179 기대 수익 관문 (도현 ZEN · 코드 · AI 0원): 점수 합계 ↔ 기준(1·1.5·2점) 대신 "비용 뺀 기대 수익"으로 회의 후보를 고름
//  왜: 점수판 기록상 기준을 넘은 후보(−0.3%)와 못 넘은 후보(+0.1%)의 돈 차이가 거의 없음 → 더하기 점수 기준이 돈과 잘 안 맞음
//  ① 모델 (폰에서 가벼운 것): 회의 때 이미 있는 숫자 → "규칙대로 팔았으면"(xr · 비용 뺌 · −2~+2.5로 자름) 예측
//     숫자: 직원 원래 점수(민재·재윤·기찬·헌재·영민·하준) · 합계 − 기준(📏 환산 · 가중치가 이미 들어간 그때 값) · 품질 · 장면 차이 · 스퀴즈 ·
//     오른 정도 · 같은 몰림 뺀 몫 · 🛑 브레이크 · 분위기 · 흔들림 손절 확률(pn) · 김프(kpm·kp15) · 15분 움직임÷ATR · 15분 등락 ·
//     거래 규모(하루 거래대금) · 호가 차이 · 시각(하루 주기 sin·cos)
//     능형 회귀(숫자마다 표준화 · 강한 규제) → 예측을 실제 xr 에 맞추는 구간 보정(오르기만 · isotonic) · 6시간에 한 번만 다시 배움
//     배우는 줄 = 점수판 TEAM 줄 · AI 직원이 본 줄만(ai0 뺌) · xr 채점됨 · 최근 30일까지 (점수판 보관 4550줄 → TEAM 줄은 실제로 약 9일)
//     ※ 직원별 📏 환산은 그 환산표가 같은 xr 로 맞춘 것이라 지난 날짜에 지금 환산표를 쓰면 미래를 엿봄 → 직원 점수는 원래 값 · 환산된 합은 '합계 − 기준'으로 들어감
//  ② 날짜별 앞으로 걷기 (엿보기 없음): 날짜 d 는 d 시작 1.5시간 전까지 채점된 줄로만 배운 모델로 예측 (회의 때 남긴 ev 가 있으면 그 값 = 실전 예측)
//     같은 코인 60분 안은 한 번 · 하루 요약 'evDaily' (날짜 다시 안 읽음) · 지금 기준(합계 ≥ 기준) 묶음과 같은 날짜·같은 줄로 짝 비교
//  ③ ⚙ evGate 자동(기본) / 그림자 / 끔 — 열기 증명 (엄격 · 위험을 늘리는 쪽 · 닫은 적 있으면 닫은 뒤 날짜로만): 닫힌 날짜 8일↑ · 묶음 30개↑ · 관문 묶음 날짜 평균 > 0 · 새로 들인 것만도 평균 > 0 · 승률 ≥ 지금 ·
//     날짜 t ≥ 기준(📋 v176 riskCrit(날짜, evOwn, 4) · evOwn = barCrit 과 p 0.003 ÷ 4 중 엄격한 쪽 · 열린 동안은 열 때 K 고정) · 승률 ≥ 지금 기준 승률 · 하루 거래 수 ≥ 지금 × 1.5 · 같은 문턱으로 2번 연속
//     열리면: 기대 수익 ≥ 문턱인 후보는 기준 아래여도 회의에 (토론·다인·승우·리스크 팀은 그대로) · 기준을 넘었어도 기대 수익 < 0 이면 보류 (승률 몫)
//     크기: 연 뒤 5일은 관문으로 들어온 후보 ×0.5 (찔끔 바닥도 ×0.5) → 연 뒤 평균 > 0 이면 보통 · 아니면 자동으로 닫음 · 5~20일은 시험 기간(probFail)에 걸리면 닫음. 증명이 한 번이라도 풀리면 닫음
//  문턱(0 · 0.05 · 0.1 · 0.2%)은 다시 배울 때만 고름: 승률 ≥ 지금 기준 승률인 문턱 중 (평균 × 묶음 수) 가장 큰 것
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, storeIssue, isEvidenceTeam } from './store.js';
import { preds } from './journal.js';
import { tCrit, clusterRows, numRk } from './numbers.js';
import { regOfNb } from './barlow.js'; // 📉 v228.98
import { dayT, kstDay, dayAdd, barCrit, BAR } from './scorebar.js';
import { shakeOf } from './simup.js';
import { kpMode } from './kimp.js';
import { riskCrit, heldCrit, famK, probFail, FAM } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 (관문은 기준 아래 후보를 들이는 장치)

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const dayStart = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3;
const num = v => (v != null && v !== '' && fin(+v) ? +v : null);

// lam: 규제 세기 (표본 수 × lam) · bins·k: 구간 보정 칸 수·당김 · gapH: 앞으로 걷기에서 그날 시작 전 비우는 시간 (xr 60분 채점 + 여유)
export const EV = { trainDays: 30, retrainH: 6, minTrain: 80, lam: 0.3, lam0: 20, bins: 10, binMin: 20, k: 10, thrs: [0, 0.05, 0.1, 0.2], lo: BAR.lo, hi: BAR.hi, clusterMin: BAR.clusterMin, gapH: 1.5, minDays: 8, minN: 30, looks: 2, volX: 1.5, p: BAR.p, stageDays: 5, stageX: 0.5, keep: 180, waitH: BAR.waitH, everyMin: 10, hist: 30, dayCap: 3, folds: 3 };
export const EV_MODES = ['auto', 'shadow', 'off'];
export const evMode = cfg => (EV_MODES.includes(cfg?.evGate) ? cfg.evGate : 'auto');
export const DAILY_KEY = 'evDaily', STATE_KEY = 'evGate', MODEL_KEY = 'evModel';
// 열기 t 기준: 📏 브레이크와 같은 barCrit 보다 느슨하지 않게 + 문턱 4개 중 고른 몫 (p ÷ 4) · 2번 연속
//  📋 v176 전체 기준: 더 사게 하는 장치라 riskCrit(날짜, 자기 기준, 문턱 4개) · 열린 동안은 열 때 K(held)로 고정 (undefined = 지금 K · null = 자기 기준)
export const evOwn = B => Math.max(barCrit(B), (B >= 2 ? tCrit(EV.p / EV.thrs.length, B - 1) : null) ?? 99);
export const evCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, evOwn, EV.thrs.length) : heldCrit(B, evOwn, EV.thrs.length, held));

// ── 숫자 ─────────────────────────────────────────────────────────────────
const STAFF = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
export const FEATS = [...STAFF, 'REL', 'Q', 'KNN', 'SQ', 'CH', 'DUP', 'BRK', 'RON', 'ROFF', 'PN', 'HASPN', 'KPM', 'KP15', 'AM', 'R15', 'LIQ', 'SPR', 'HS', 'HC'];
const F = FEATS.length;
const regOf = nb => regOfNb(nb) || 'neutral'; // 📉 v228.98 낮춘 기준(0.75·1.75)도 같은 분위기
// 점수판 줄(또는 회의 중 같은 모양 줄) → 숫자 배열 (없는 값 0 · 크게 튀는 값은 자름)
export function featOf(p) {
  const x = new Float64Array(F), pa = p?.parts || {}, rk = p?.rk || {};
  const c = (v, a, b) => { const n = num(v); return n == null ? 0 : clamp(n, a, b); };
  STAFF.forEach((a, i) => { x[i] = c(a === 'TARO' ? (pa.TB ?? pa.TARO) : pa[a], -3, 3); }); // 📈 승격 중이면 점수판에 실제로 쓴 차트 값(TB)
  const need = num(p?.need) ?? num(p?.needBase) ?? 1.5, nb = num(p?.needBase) ?? need, tot = (num(p?.total) ?? 0) - (num(p?.wkD) ?? 0) - (num(p?.zcT) ?? 0); /* ⚖ v228.x 점수 영점 실전 몫(zcT)도 빼서 예전 합계로 (관문은 영점 없는 합계로 배움) */ // ⚖️ v228.92 무게 합계 유지 줄은 예전 합계로 (wkD = 새 − 예전 · 회의 입력도 예전 합계 · 두 번 세지 않음)
  let i = STAFF.length;
  x[i++] = clamp(tot - need, -6, 6);
  x[i++] = c(pa.Q ?? p?.q, -3, 3);
  x[i++] = c(p?.knn, -3, 3);
  x[i++] = c(pa.SQ, -2, 2);
  x[i++] = c(pa.CH, -2, 2);
  x[i++] = num(p?.t0) != null ? clamp(p.t0 - (num(p?.wkD) ?? 0) - tot, -4, 4) : 0;
  x[i++] = clamp(need - nb, 0, 3);
  const g = regOf(nb); x[i++] = g === 'risk_on' ? 1 : 0; x[i++] = g === 'risk_off' ? 1 : 0;
  const pn = num(p?.pn); x[i++] = pn == null ? 0 : clamp(pn / 100, 0, 1); x[i++] = pn == null ? 0 : 1;
  x[i++] = c(rk.kpm, -5, 5); x[i++] = c(rk.kp15, -5, 5);
  x[i++] = c(rk.am, -6, 6); x[i++] = c(rk.r15, -10, 10);
  const v24 = num(p?.v24); x[i++] = v24 != null && v24 > 0 ? clamp(Math.log10(v24), -1, 4) : 0; // 억원 → 로그
  x[i++] = c(rk.spread, 0, 2);
  const t = Date.parse(p?.at), h = fin(t) ? ((t / 3600e3 + 9) % 24) : 0; x[i++] = fin(t) ? Math.sin(2 * Math.PI * h / 24) : 0; x[i++] = fin(t) ? Math.cos(2 * Math.PI * h / 24) : 0;
  return x;
}
// 점수판 줄 → 쓸 수 있나 (TEAM · AI 직원이 본 줄 · 만료 아님)
export const teamRow = p => isEvidenceTeam(p) && !p.expired && fin(p.total); // 🔀 v178 공통 도우미 (TEAM · ai0 뺌)
const passOf = p => fin(p.total) && fin(p.need) && p.total >= p.need;
// 줄 모으기 (순수): [{ t, d, m, x, y(null=채점 전), pass, lev(회의 때 남긴 ev) }] 시각 순
export function evRows(list = []) {
  const out = [];
  for (const p of list || []) {
    if (!teamRow(p)) continue;
    const t = Date.parse(p.at); if (!fin(t) || typeof p.market !== 'string') continue;
    out.push({ t, d: kstDay(t), m: p.market, x: featOf(p), y: fin(p.xr) ? clamp(p.xr, EV.lo, EV.hi) : null, pend: p.xr === null, pass: passOf(p), lev: fin(p.ev) ? p.ev : null });
  }
  return out.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
}

// ── 능형 회귀 + 구간 보정 (순수) ──────────────────────────────────────────
function solve(A, b) { // 가우스 소거 (부분 피벗) · A: n×n 배열 (복사본 위에서)
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) continue;
    if (p !== c) { const t = M[p]; M[p] = M[c]; M[c] = t; }
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; if (!f) continue; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { if (Math.abs(M[r][r]) < 1e-12) { x[r] = 0; continue; } let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}
const lin = (m, x) => { let s = m.b; for (let j = 0; j < F; j++) if (m.w[j]) s += m.w[j] * (x[j] - m.mu[j]) / m.sd[j]; return s; };
// 구간 보정: 예측 순서대로 칸 → 칸 평균 xr (전체 평균 쪽으로 k 만큼 당김) → 오르기만 하게 합침 (PAV) → [예측, 보정값] 점들
export function isoFit(px, ys) {
  const n = px.length; if (n < EV.binMin * 2) return [];
  const ix = px.map((v, i) => i).sort((a, b) => px[a] - px[b]), B = Math.max(2, Math.min(EV.bins, Math.floor(n / EV.binMin))), gm = ys.reduce((s, v) => s + v, 0) / n;
  let bl = [];
  for (let k = 0; k < B; k++) {
    const a = Math.floor(k * n / B), z = Math.floor((k + 1) * n / B); let sx = 0, sy = 0;
    for (let j = a; j < z; j++) { sx += px[ix[j]]; sy += ys[ix[j]]; }
    const w = z - a; if (w) bl.push({ w, x: sx / w, y: (sy + gm * EV.k) / (w + EV.k) });
  }
  const st = [];
  for (const b of bl) { st.push({ ...b }); while (st.length > 1 && st.at(-2).y > st.at(-1).y) { const q = st.pop(), p = st.pop(), w = p.w + q.w; st.push({ w, x: (p.x * p.w + q.x * q.w) / w, y: (p.y * p.w + q.y * q.w) / w }); } }
  bl = st;
  return bl.map(b => [rnd(b.x, 5), rnd(b.y, 4)]);
}
export function isoApply(iso, v) {
  if (!Array.isArray(iso) || !iso.length) return v;
  if (v <= iso[0][0]) return iso[0][1];
  if (v >= iso.at(-1)[0]) return iso.at(-1)[1];
  for (let i = 1; i < iso.length; i++) if (v <= iso[i][0]) { const [x0, y0] = iso[i - 1], [x1, y1] = iso[i]; return x1 > x0 ? y0 + (y1 - y0) * (v - x0) / (x1 - x0) : y1; }
  return iso.at(-1)[1];
}
// 능형 회귀 하나 (순수): R [{ x, y }] → { n, b, mu, sd, w } (반올림 전)
function ridge(R) {
  const n = R.length, mu = new Array(F).fill(0), sd = new Array(F).fill(0); let ym = 0;
  for (const r of R) { ym += r.y; for (let j = 0; j < F; j++) mu[j] += r.x[j]; }
  ym /= n; for (let j = 0; j < F; j++) mu[j] /= n;
  for (const r of R) for (let j = 0; j < F; j++) sd[j] += (r.x[j] - mu[j]) ** 2;
  const use = [];
  for (let j = 0; j < F; j++) { sd[j] = Math.sqrt(sd[j] / n); if (sd[j] > 1e-9) use.push(j); else sd[j] = 1; }
  const k = use.length, A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0), z = new Float64Array(k);
  for (const r of R) {
    for (let a = 0; a < k; a++) z[a] = (r.x[use[a]] - mu[use[a]]) / sd[use[a]];
    const yc = r.y - ym;
    for (let a = 0; a < k; a++) { const za = z[a]; if (!za) continue; b[a] += za * yc; const Ra = A[a]; for (let c = a; c < k; c++) Ra[c] += za * z[c]; }
  }
  const lam = EV.lam * n + EV.lam0;
  for (let a = 0; a < k; a++) { A[a][a] += lam; for (let c = 0; c < a; c++) A[a][c] = A[c][a]; }
  const wk = k ? solve(A, b) : [], w = new Array(F).fill(0); use.forEach((j, a) => { w[j] = wk[a]; });
  return { n, b: ym, mu, sd, w };
}
// 배우기 (순수): rows [{ x, y }] (시각 순) → 모델 | null · drop: 0 으로 둘 숫자 이름 (예: 김프 끔 → KPM·KP15)
//  구간 보정은 '배운 줄 밖' 예측으로 맞춤 (시각 순 3토막 · 토막마다 나머지로 배운 모델의 예측) → 끝 구간(관문 'in'·'hold' 를 가르는 곳)이 낙관적으로 안 나옴
export function evTrain(rows, { drop = [] } = {}) {
  const dj = (drop || []).map(k => FEATS.indexOf(k)).filter(j => j >= 0);
  const R = (rows || []).filter(r => r && r.x && fin(r.y)).map(r => (dj.length ? { ...r, x: (() => { const x = Float64Array.from(r.x); for (const j of dj) x[j] = 0; return x; })() } : r)), n = R.length;
  if (n < EV.minTrain) return null;
  const f = ridge(R), m = { v: 2, n, b: f.b, mu: f.mu.map(v => rnd(v, 5)), sd: f.sd.map(v => rnd(v, 5)), w: f.w.map(v => rnd(v, 6)), ...(dj.length ? { drop: drop.filter(k => FEATS.includes(k)) } : {}) };
  const K = EV.folds, px = new Array(n);
  let oof = K >= 2;
  for (let q = 0; q < K && oof; q++) {
    const a = Math.floor(q * n / K), z = Math.floor((q + 1) * n / K), tr = R.slice(0, a).concat(R.slice(z));
    if (tr.length < EV.minTrain / 2) { oof = false; break; }
    const mf = ridge(tr); for (let j = a; j < z; j++) px[j] = lin(mf, R[j].x);
  }
  m.iso = isoFit(oof ? px : R.map(r => lin(m, r.x)), R.map(r => r.y));
  return m;
}
// 예측 (순수): 모델 · 숫자 배열 → 기대 수익 % (비용 뺌)
export const evPredict = (m, x) => {
  if (!(m && Array.isArray(m.w) && m.w.length === F && x)) return null;
  if (Array.isArray(m.drop) && m.drop.length) { x = Float64Array.from(x); for (const k of m.drop) { const j = FEATS.indexOf(k); if (j >= 0) x[j] = 0; } } // 배울 때 0 으로 둔 숫자는 예측 때도 0
  return r3(isoApply(m.iso, lin(m, x)));
};
// 날짜 d 에 쓸 모델: d 시작 gapH 전까지 채점된 줄 (최근 trainDays 일) 로만 (엿보기 없음)
export function trainBefore(rows, d) {
  const end = dayStart(d) - EV.gapH * 3600e3, from = dayStart(d) - EV.trainDays * 86400e3;
  return evTrain(rows.filter(r => r.t < end && r.t >= from && fin(r.y)));
}

// ── 하루 요약 (순수) ──────────────────────────────────────────────────────
const add4 = (c, y) => { c[0]++; c[1] = rnd(c[1] + y, 4); c[2] = rnd(c[2] + y * y, 4); if (y > 0) c[3]++; };
const thrKey = th => String(th);
// 관문 묶음 (문턱 th): 기대 ≥ th · 또는 기준을 넘었고 기대 ≥ 0 (기준 넘은 후보 중 기대 < 0 만 보류)
export const gateIn = (ev, pass, th) => fin(ev) && (ev >= th || (pass && ev >= 0));
// 그날 줄(y 있음 · ev 있음) → { b: 지금 기준, g: { 문턱: [...] }, a: { 문턱: 새로 들인 것만 (기준 아래 · 기대 ≥ 문턱) }, h: 기준 넘었지만 기대 < 0 (보류될 것), e: 순수 기대 ≥ 문턱, lv, wf }
export function summarizeEvDay(rows) {
  const R = (rows || []).filter(r => fin(r.y) && fin(r.ev)); if (!R.length) return null;
  const cl = sel => { const c = [0, 0, 0, 0]; for (const r of clusterRows(R.filter(sel), EV.clusterMin)) add4(c, r.y); return c; };
  const g = {}, e = {}, a = {};
  for (const th of EV.thrs) { g[thrKey(th)] = cl(r => gateIn(r.ev, r.pass, th)); e[thrKey(th)] = cl(r => r.ev >= th); a[thrKey(th)] = cl(r => !r.pass && r.ev >= th); }
  return { b: cl(r => r.pass), g, a, e, h: cl(r => r.pass && r.ev < 0), lv: R.filter(r => r.live).length, wf: R.filter(r => !r.live).length };
}
// 날짜 하나 앞으로 걷기 (순수): 회의 때 남긴 ev 가 있으면 그 값 (실전) · 없으면 그날 전 줄로 배운 모델
export function evDay(rows, d, memo = null) {
  const day = rows.filter(r => r.d === d && fin(r.y)); if (!day.length) return null;
  let m;
  const out = day.map(r => {
    if (fin(r.lev)) return { ...r, ev: r.lev, live: true };
    if (m === undefined) m = memo?.has(d) ? memo.get(d) : trainBefore(rows, d);
    return { ...r, ev: m ? evPredict(m, r.x) : null, live: false };
  });
  return summarizeEvDay(out);
}
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.r && typeof x.r === 'object';
// 닫힌 날 채우기 (순수 · 날짜 다시 안 읽음 · 채점 중이면 그날에서 멈춤): 처음엔 기록의 가장 오래된 날 건너뜀 (보관 정리로 잘렸을 수 있음)
export function rollEv(list, days = [], last = null, now = Date.now(), { skipFirst = true, maxDays = Infinity } = {}) {
  const rows = evRows(list), today = kstDay(now), ks = [...new Set(rows.map(r => r.d))].sort();
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : 1)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [], stop: null };
    L = skipFirst ? (ks[0] < today ? ks[0] : dayAdd(today, -1)) : dayAdd(ks[0], -1);
    if (out.length && out.at(-1).d > L) L = out.at(-1).d;
  }
  const added = []; let capped = false;
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    if (added.length >= maxDays) { capped = true; break; } // 나머지는 다음 틱에
    const end = dayStart(d) + 86400e3;
    if (now < end || (rows.some(r => r.d === d && r.pend) && now < end + EV.waitH * 3600e3)) { stop = d; break; }
    const r = evDay(rows, d);
    if (r) { out.push({ d, r }); added.push(d); }
    L = d;
  }
  if (!stop && !capped) { const y = dayAdd(today, -1); if (y > L) L = y; }
  return { days: out.slice(-EV.keep), last: L, added, stop, capped };
}
// 앞으로 걷기 전체 (순수 · 시험·카드용): 모든 닫힌 날짜
export const evWalk = (list, now = Date.now()) => rollEv(list, [], null, now, { skipFirst: false }).days;

// ── 표 · 증명 (순수) ──────────────────────────────────────────────────────
const pool = (recs, pick, from = null) => {
  let n = 0, s = 0, w = 0; const ds = [];
  for (const x of recs || []) { if (from && x.d <= from) continue; const c = pick(x.r); if (!Array.isArray(c) || !(c[0] > 0)) continue; n += c[0]; s += c[1]; w += c[3] || 0; ds.push(c[1] / c[0]); }
  const T = dayT(ds);
  return { n, B: T.B, mean: r3(T.m), pm: n ? r3(s / n) : null, t: r2(T.t), win: n ? rnd(w / n * 100, 1) : null, sum: rnd(s, 3) };
};
// 날짜 수 (기록이 있는 닫힌 날) · 지금 기준 · 문턱마다 관문 묶음 → 하루 거래 수 · 승률 · 평균 · t
export function evTable(recs, from = null) {
  const R = (recs || []).filter(x => goodRec(x) && (!from || x.d > from)), D = R.length;
  const per = P => ({ ...P, perDay: D ? rnd(P.n / D, 2) : null });
  return { D, bar: per(pool(R, r => r.b)), hold: per(pool(R, r => r.h)), rows: EV.thrs.map(th => ({ th, ...per(pool(R, r => r.g?.[thrKey(th)])), add: per(pool(R, r => r.a?.[thrKey(th)])), pure: per(pool(R, r => r.e?.[thrKey(th)])) })) };
}
// 문턱 고르기 (다시 배울 때만): 승률 ≥ 지금 기준 승률인 문턱 중 합(평균 × 묶음 수)이 가장 큰 것 (하루 거래 수 ×1.5 도 맞는 문턱 먼저) · 없으면 null
export function chooseThr(recs) {
  const T = evTable(recs), wb = T.bar.win ?? 0;
  const ok = T.rows.filter(r => r.n > 0 && r.win != null && r.win >= wb), vol = ok.filter(r => (T.bar.n > 0 ? r.n >= EV.volX * T.bar.n : r.n >= EV.minN)); // 하루 거래 수 ×1.5 도 맞는 문턱을 먼저
  const P = vol.length ? vol : ok;
  return P.length ? P.reduce((a, r) => (r.sum > a.sum ? r : a)).th : null;
}
// 열기 증명 (순수)
export function evProof(recs, th, from = null, held = undefined) {
  const T = evTable(recs, from), G = T.rows.find(r => r.th === th) || { n: 0, B: 0 }, Bb = T.bar, crit = r2(evCrit(G.B, held));
  const vol = Bb.n > 0 ? G.n >= EV.volX * Bb.n : G.n >= EV.minN, win = G.win != null && (Bb.win == null || G.win >= Bb.win);
  const enough = T.D >= EV.minDays && G.n >= EV.minN;
  // 새로 들인 후보(기준 아래 · 기대 ≥ 문턱)만 따로: 날짜 평균 > 0 · 승률 ≥ 지금 기준 승률 (보류로 묶음 평균을 끌어올려 지는 새 후보를 가리지 않게)
  const Ad = G.add || { n: 0 }, addOk = Ad.n > 0 && Ad.mean != null && Ad.mean > 0 && Ad.win != null && (Bb.win == null || Ad.win >= Bb.win);
  return { D: T.D, n: G.n, B: G.B, mean: G.mean, t: G.t, win: G.win, winB: Bb.win, perDay: G.perDay, perDayB: Bb.perDay, nB: Bb.n, crit, vol, winOk: win, enough, addN: Ad.n, addM: Ad.mean ?? null, addWin: Ad.win ?? null, addOk, ok: enough && G.mean > 0 && G.t != null && G.t >= crit && win && vol && addOk };
}
// 하루 한 번 (순수): { s, change } · 새 날짜가 없으면 확인으로 안 셈
//  cut: 마지막으로 닫은 날 → 다시 열기·열린 동안 검사는 그 뒤 날짜로만 (닫은 뒤 옛 날짜 증명으로 바로 다시 열리는 고리 방지)
//  up: 같은 문턱으로 2번 연속일 때만 (문턱이 바뀌면 처음부터) · mode: 연 때의 ⚙ (그림자에서 열렸으면 자동으로 바꿀 때 시험 기간부터 다시)
export function evStep(s0, recs, th, now = Date.now(), mode = 'auto') {
  const s = { open: false, full: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = recs?.length ? recs.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  evSync(s, mode, ld);
  if (s.open && fin(s.th)) th = s.th; // 열린 동안은 연 때 문턱으로 검사 (다시 고른 문턱은 닫힌 뒤부터)
  const prevTh = s.look ? s.look.th : null, okTh = fin(th) && EV.thrs.includes(th), T = okTh ? evProof(recs, th, s.cut || null, s.open ? (s.k ?? null) : undefined) : { ok: false, D: (recs || []).length }; // 📋 열린 동안은 열 때 K
  s.look = { day: kstDay(now), th: okTh ? th : null, D: T.D, n: T.n, B: T.B, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB, perDay: T.perDay, perDayB: T.perDayB, addN: T.addN, addM: T.addM, addWin: T.addWin, ok: !!T.ok };
  let change = null;
  if (!s.open) {
    if (prevTh !== (okTh ? th : null)) s.up = 0; // 문턱이 바뀌면 처음부터 (다른 문턱 두 번은 2번 연속이 아님)
    s.up = T.ok ? Math.min(EV.looks, (s.up || 0) + 1) : 0;
    if (s.up >= EV.looks && !refOk('evGate', { t: T.t, df: (T.B ?? T.D) - 1, n: T.n }, { ko: '🎯 기대 수익 관문', now })) s.look.ref = 1; // 🧮 v228.92 심판 보류 → 닫힌 그대로 (다음 날 다시 · 날짜 묶음이라 코인·절반 규칙 n/a)
    else if (s.up >= EV.looks) change = { kind: 'open', th, D: T.D, n: T.n, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB, perDay: T.perDay, perDayB: T.perDayB };
  } else {
    const A = evProof(recs, th, s.from, s.k ?? null);
    // 📋 v176 시험 기간 창: 연 뒤 처음 FAM.probMax 날짜만 (5~20일 평균 + 아니면 닫음 · 20일 다 채우고 + 면 📋 K 에서 빠짐)
    const W = evProof((recs || []).filter(x => goodRec(x) && (!s.from || x.d > s.from)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).slice(0, FAM.probMax), th, null, s.k ?? null);
    s.look.aB = A.D; s.look.aM = A.mean; s.look.pB = W.D; s.look.pM = W.mean;
    if (!T.ok) change = { kind: 'close', why: 'proof', th, D: T.D, n: T.n, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB };
    else if (!s.full && A.D >= EV.stageDays) change = A.mean != null && A.mean > 0 ? { kind: 'full', D: A.D, n: A.n, m: A.mean } : { kind: 'close', why: 'probation', D: A.D, n: A.n, m: A.mean };
    else if (s.full && probFail(W.D, W.mean)) change = { kind: 'close', why: 'probation', D: W.D, n: W.n, m: W.mean };
  }
  if (change?.kind === 'open') Object.assign(s, { open: true, full: false, up: 0, from: ld, th, at: now, mode, k: famK() }); // 📋 열 때 K 고정 (열린 동안 검사 기준)
  else if (change?.kind === 'close') Object.assign(s, { open: false, full: false, up: 0, from: ld, cut: ld, at: now, k: null });
  else if (change?.kind === 'full') s.full = true;
  return { s, change };
}
// ⚙ 바뀜 맞추기 (s 를 고침 · 바뀌었으면 true): 그림자(또는 다른 ⚙)에서 열린 관문을 자동으로 바꾸면 그날부터 시험 기간 (×0.5 · 연 뒤 5일 다시)
export function evSync(s, mode, ld) {
  if (!s?.open) return false;
  if (mode === 'auto' && s.mode !== 'auto') { Object.assign(s, { mode: 'auto', full: false, ...(ld ? { from: ld } : {}) }); return true; }
  if (mode !== 'auto' && s.mode !== mode) { s.mode = mode; return true; }
  return false;
}
// 크기: 연 뒤 첫 5일(시험 기간)은 관문으로 들어온 후보 ×0.5
export const evSizeOf = s => (s?.open && !s.full ? EV.stageX : 1);
const liveOpen = (mode, g) => mode === 'auto' && g?.open === true && g.mode === 'auto'; // 자동에서 열렸거나 자동으로 바꿔 시험 기간을 다시 시작한 관문만
// 회의 판정 (순수): 기대 수익 · 기준 통과 · 열림 → 'in'(기준 아래지만 들임) | 'hold'(기준 넘었지만 보류) | null
export function evAct(ev, pass, th, open) {
  if (!open || !fin(ev) || !fin(th)) return null;
  if (pass) return ev < 0 ? 'hold' : null;
  return ev >= th ? 'in' : null;
}

// ── 저장 ─────────────────────────────────────────────────────────────────
export const evDaily = () => { try { const a = load(DAILY_KEY, []); return Array.isArray(a) ? a.filter(goodRec) : []; } catch { return []; } };
export const evState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const evModel = () => { try { const m = load(MODEL_KEY, null); return m && Array.isArray(m.w) && m.w.length === F ? m : null; } catch { return null; } };
// 다시 배울 때인가 (6시간에 한 번)
export const evDue = (m, now = Date.now(), kp = null) => !m || !fin(m.at) || now - m.at >= EV.retrainH * 3600e3 || now < m.at || (kp != null && (m.kp ?? 1) !== kp);
const KP_F = ['KPM', 'KP15']; // 🌏 김프 끔 → 회의 줄에 김프 숫자가 없음 → 배울 때도 0 (배운 줄·회의 줄이 같은 모양)
// 다시 배우기 (순수): 최근 30일 채점된 줄 → 모델 + 문턱
export function evRetrain(list, recs, now = Date.now(), { kp = 1 } = {}) {
  const rows = evRows(list).filter(r => fin(r.y) && r.t >= now - EV.trainDays * 86400e3 && r.t <= now);
  const m = evTrain(rows, { drop: kp ? [] : KP_F }), th = chooseThr(recs);
  return m ? { ...m, at: now, th, kp, days: new Set(rows.map(r => r.d)).size } : { at: now, none: true, n: rows.length, th, kp };
}
// 엔진 틱 (10분마다): 6시간마다 다시 배움 · 하루 한 번 날짜 닫기 + 증명 → { trained, added, changes } | null
export function evTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = evMode(cfg), st = evState(), today = kstDay(now);
  if (mode === 'off') { if (st.g?.open || st.g?.up) { st.g = st.g?.cut ? { cut: st.g.cut } : {}; save(STATE_KEY, st); } return null; } // ⚙ 끔 → 열림·증명 지움 (다시 켜면 새로 2번) · 🔧 v183 cut 은 남김 (닫은 뒤 옛 날짜로 바로 다시 열리지 않게)
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null; // 🛡 점수판 기록이 깨진 동안은 안 배우고 날짜도 안 닫음
  const L = () => list || (list = preds()); // 🔧 v183: 날짜 닫기·다시 배우기를 할 때만 읽음 (10분마다 5MB 풀지 않게)
  let changed = false, trained = false, R = null;
  if (st.g?.open && evSync(st.g, mode, st.last || null)) changed = true; // ⚙ 그림자 → 자동: 시험 기간부터 다시 (다음 날짜 확인을 안 기다림)
  if (st.chk !== today || st.v !== 1) {
    R = rollEv(L(), evDaily(), st.last, now, { maxDays: EV.dayCap }); // 처음·밀린 날은 한 번에 3일까지 (폰 화면 안 멈추게 · 다음 10분에 이어서)
    if (R.added.length) save(DAILY_KEY, R.days);
    st.v = 1; st.last = R.last;
    changed = true;
  }
  const recs = R ? R.days : evDaily();
  const m0 = load(MODEL_KEY, null), kp = kpMode(cfg) === 'off' ? 0 : 1;
  if (evDue(m0, now, kp)) { const m = evRetrain(L(), recs, now, { kp }); save(MODEL_KEY, m); trained = true; }
  const changes = [];
  if (R && !(R.last == null || R.last < dayAdd(today, -1))) {
    const th = (trained ? load(MODEL_KEY, null) : m0)?.th;
    const { s, change } = evStep(st.g, recs, fin(th) ? th : null, now, mode);
    st.g = s;
    if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: today, ...change, mode }, ...(st.hist || [])].slice(0, EV.hist); }
    st.chk = today;
  }
  if (changed) save(STATE_KEY, st);
  return { trained, added: R?.added || [], changes };
}

// ── 회의 연결 (엔진 → agents ctx.evGate) ──────────────────────────────────
// 회의 중 후보 하나 → 점수판 줄과 같은 모양 (그 자리에서 숫자만) · ⚖️ v228.92 wkD 도 실음 (featOf 만 예전 합계로 · 통과 여부는 실제 합계)
export function liveRow(b, pick, { need, needBase, btc15 = null, now = Date.now() } = {}) {
  let rk = {};
  // 엔진 기록과 같게: 점수판 후보에 rk 가 있을 때만 (스캘핑) · 그 값 + 빈 칸만 숫자표로 (엔진 rkPlus 와 같은 순서) → 스윙 회의는 배운 줄처럼 0
  try { rk = b?.rk ? { ...b.rk, ...numRk(pick || {}, { btc15: b.rk.btc ?? btc15 }, b.rk) } : {}; } catch { rk = {}; }
  const pn = (() => { try { return shakeOf(pick?.sim); } catch { return null; } })(), v = pick?.ticker?.value24hKRW;
  return { at: new Date(now).toISOString(), parts: b.parts, total: b.total, t0: b.t0, ...(fin(b?.wkD) ? { wkD: b.wkD } : {}), ...(fin(b?.zcT) ? { zcT: b.zcT } : {}), knn: b.knn, need, needBase, rk, ...(fin(pn) ? { pn } : {}), ...(fin(+v) && v > 0 ? { v24: v / 1e8 } : {}) };
}
// 회의 점수판 → Map(코인 → { ev, w(관문이라면 삼), act }) · 모델이 없거나 ⚙ 끔이면 null
export function evBoard(cfg, board, picks, { regime, need, needBase, btc15 = null, now = Date.now(), m = evModel(), st = evState() } = {}) {
  const mode = evMode(cfg); if (mode === 'off' || !m || m.none) return null;
  const th = fin(m.th) ? m.th : EV.thrs[1], open = liveOpen(mode, st.g), out = new Map();
  for (const b of board || []) {
    if (!b || b.ai0 || b.pre) continue;
    const ev = evPredict(m, featOf(liveRow(b, (picks || []).find(p => p.market === b.market), { need, needBase, btc15, now })));
    if (!fin(ev)) continue;
    const pass = fin(b.total) && b.total >= need;
    out.set(b.market, { ev, w: gateIn(ev, pass, th) ? 1 : 0, act: evAct(ev, pass, fin(st.g?.th) ? st.g.th : th, open) });
  }
  return { map: out, th: fin(st.g?.th) && open ? st.g.th : th, open, mode, size: open ? evSizeOf(st.g) : 1, regime };
}

// ── 글 ───────────────────────────────────────────────────────────────────
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const pc = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
export function evText(c) {
  const sh = c.mode && c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : '';
  if (c.kind === 'open') return `🎯 기대 수익 관문 열림${sh}: 기대 ≥ ${c.th}% 후보 ${c.D}일간 하루 ${c.perDay}개 (지금 기준 ${c.perDayB}개) · 승률 ${c.win}% (지금 ${c.winB}%) · 평균 ${pc(c.m)} (t ${sgn(c.t)} ≥ ${c.crit} · ${EV.looks}번 연속). 처음 ${EV.stageDays}일은 관문으로 들어온 후보 크기 ×${EV.stageX}`;
  if (c.kind === 'full') return `🎯 기대 수익 관문 시험 기간 끝: 연 뒤 ${c.D}일 평균 ${pc(c.m)} → 관문 후보도 보통 크기`;
  return `🎯 기대 수익 관문 닫힘${sh}: ${c.why === 'probation' ? `연 뒤 ${c.D}일 평균 ${pc(c.m)} (+ 가 아님)` : `증명 풀림 (${c.D}일 · 평균 ${pc(c.m)} · t ${sgn(c.t)} / ${c.crit} · 승률 ${c.win ?? '—'}% vs ${c.winB ?? '—'}%)`} → 예전 기준 점수로`;
}
// 계산 보기 한 줄 (main.js): '🎯 기대 수익 +0.12% (기준 0.05)'
export function evCalc(r, market) {
  try {
    const b = (r?.board || []).find(x => x.market === market), g = r?.evg;
    if (!b || !fin(b.ev)) return [];
    const th = fin(g?.th) ? g.th : null;
    return [`🎯 기대 수익 ${pc(b.ev)} (비용 뺌${th != null ? ` · 기준 ${th}%` : ''})${b.evA === 'in' ? ' → 기준 아래지만 회의에' : b.evA === 'hold' ? ' → 기준은 넘었지만 보류' : g?.open ? '' : b.evW ? ' · 관문이라면 삼 (그림자)' : ' · 관문이라면 안 삼 (그림자)'}`];
  } catch { return []; }
}
const MODE_KO = { auto: '자동', shadow: '그림자', off: '끔' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stateKo = (mode, s) => (mode === 'off' ? '⚙ 끔 (예전 기준 점수)' : s?.open ? (mode === 'auto' ? (s.full ? '✓ 열림' : `✓ 열림 · 시험 기간 ×${EV.stageX}`) : '열림 증명됨 (그림자)') : `닫힘 (증명 전 · 예전 기준 점수)${s?.up ? ` · 통과 ${s.up}/${EV.looks}` : ''}`);
export function evKit(cfg = {}) {
  try {
    const mode = evMode(cfg); if (mode === 'off') return ['⚙ 끔', '예전 기준 점수'];
    const s = evState().g || {}, m = evModel(), T = evTable(evDaily()), th = fin(s.th) && s.open ? s.th : m?.th;
    const G = T.rows.find(r => r.th === th);
    return [stateKo(mode, s), T.D ? `${T.D}일 · 지금 하루 ${T.bar.perDay ?? 0}개 ${T.bar.win ?? '—'}% → 기대 ≥ ${th ?? '—'}% 하루 ${G?.perDay ?? '—'}개 ${G?.win ?? '—'}%` : (m && !m.none ? '모델 있음 · 닫힌 날짜 없음' : '모으는 중')];
  } catch { return ['—', '']; }
}
export function evCard(cfg = {}, now = Date.now()) {
  const mode = evMode(cfg);
  if (mode === 'off') return '<p class="empty">⚙ 끔: 예전 기준 점수(더하기 점수 ≥ 1·1.5·2점)만 써요. 기록·계산도 안 해요.</p>';
  const st = evState(), s = st.g || {}, m = evModel(), recs = evDaily(), T = evTable(recs), th = fin(s.th) && s.open ? s.th : m?.th ?? null;
  const tr = (ko, P, on) => `<tr${on ? ' class="on"' : ''}><td>${esc(ko)}</td><td>${P.perDay ?? '—'}</td><td>${P.win != null ? `${P.win}%` : '—'}</td><td class="${P.mean > 0 ? 'up' : P.mean < 0 ? 'down' : ''}">${pc(P.mean)}</td><td>${P.B >= 2 ? sgn(P.t) : '—'}</td></tr>`;
  const P = th != null ? evProof(recs, th, s.cut || null, s.open ? (s.k ?? null) : undefined) : null; // 📋 열린 동안은 연 때 K
  const need = P ? [`날짜 ${P.D}/${EV.minDays}`, `묶음 ${P.n}/${EV.minN}`, `평균 ${pc(P.mean)} (> 0)`, `t ${sgn(P.t)} / ${P.crit}`, `승률 ${P.win ?? '—'}% vs ${P.winB ?? '—'}%`, `하루 ${P.perDay ?? '—'} vs ${P.perDayB ?? '—'}×${EV.volX}`, `새로 들인 후보 ${P.addN}묶음 평균 ${pc(P.addM)} (> 0) · 승률 ${P.addWin ?? '—'}%`].join(' · ') : '';
  const h = (st.hist || [])[0];
  return `<p><b>상태</b> ${esc(stateKo(mode, s))}${th != null ? ` · 고른 문턱 <b>${th}%</b>` : ''}${m && !m.none ? ` · 모델 ${new Date(m.at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} (${m.n}줄 · ${m.days ?? '—'}일)` : ' · 모델 없음 (채점된 줄 ' + EV.minTrain + '개 필요)'}</p>`
    + `<table class="tbl"><tr><th>앞으로 걷기 (${T.D}일)</th><th>하루 거래</th><th>승률</th><th>평균</th><th>t</th></tr>${tr('지금 기준 (점수 ≥ 기준)', T.bar)}${T.rows.map(r => tr(`기대 수익 ≥ ${r.th}%`, r, r.th === th)).join('')}${tr('보류될 것 (기준 넘음 · 기대 < 0)', T.hold)}</table>`
    + (need ? `<p class="note">${s.open ? `열림 유지 검사 중 (닫은 뒤 날짜로): ${esc(need)} · 연 뒤 ${s.look?.aB ?? 0}일 평균 ${pc(s.look?.aM)}` : `열기 증명${s.cut ? ` (${esc(s.cut)} 닫은 뒤 날짜로만)` : ''}: ${esc(need)} · ${EV.looks}번 연속 (지금 ${s.up || 0}/${EV.looks})`}</p>` : '')
    + (h ? `<p class="note">마지막 변경 ${esc(h.day)}: ${esc(evText(h))}</p>` : '')
    + `<p class="note">'하루 거래'는 회의 후보 기준 (같은 코인 60분 안은 한 번) · 실제 매수는 토론·다인·승우·리스크 팀을 거쳐 더 적어요. 값은 "규칙대로 팔았으면"(비용 뺌). 각 날짜는 그날 전 기록으로만 배운 모델로 예측해요 (엿보기 없음 · 회의 때 남긴 예측이 있으면 그 값). 열리면 기대 ≥ 문턱인 후보는 기준 아래여도 회의에 올리고, 기준을 넘었어도 기대 < 0 이면 보류해요. 처음 ${EV.stageDays}일은 관문 후보 크기 ×${EV.stageX}, 연 뒤 평균이 + 가 아니면 자동으로 닫아요 (AI 0원).</p>`;
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────
export const methods = {
  evTick(now = Date.now()) {
    if (now - (this.evPolled || 0) < EV.everyMin * 60e3) return null;
    this.evPolled = now;
    let r = null;
    try { r = evTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = evText(c); if (c.mode === 'auto') this.ui.say('ZEN', t); else this.log(t, 'ZEN'); }
    return r;
  },
  // 회의 ctx.evGate: (점수판, 분위기, 기준, 기본 기준) → evBoard 결과 | null (실패하면 null → 예전 기준 그대로)
  evGateFor(snap) {
    return (board, regime, need, needBase) => { try { return evBoard(this.cfg, board, snap?.picks || [], { regime, need, needBase, btc15: this.btc15?.() ?? null }); } catch { return null; } };
  },
  evSizeX() { try { const g = evState().g; return liveOpen(evMode(this.cfg), g) ? evSizeOf(g) : 1; } catch { return 1; } },
  evLive() { try { return liveOpen(evMode(this.cfg), evState().g); } catch { return false; } }, // 🔧 v183 매수 직전: 🎯 로 들인 후보는 관문이 아직 실전으로 열려 있을 때만
};
