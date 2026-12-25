// 🔧 민재 코드 강화 (AI 0원 계산): 민재(코드) 차트 점수를 "돈" 기준으로 더 정확하게
//  ① 기록: 점수판(TEAM) 후보마다 민재 코드가 본 숫자를 짧은 배열(ti)로 → 1시간 뒤 규칙대로 팔았으면(xr, 비용 뺌)과 짝
//   · ti 가 없는 예전 줄은 민재(코드) 예측 줄(inp)을 회의 시각+코인으로 붙임 · 스윙(⚡스캘핑 아님) 줄은 안 남김
//  ② 기준 숫자 조정(tune.js tuneTaro): 방향 적중률 대신 같은 회의 후보 순위 실력 (📈 승격 짝 비교와 같은 식:
//     회의마다 점수·결과에서 회의 평균 빼고 · 점수는 전체 흔들림으로 나눈 표준 점수 → 실력 = 평균(표준 점수 × 결과))
//     · t 는 2시간 칸(칸 안 회의 평균)으로 묶어서 (이웃 회의는 같은 코인·겹치는 1시간 결과라 같이 움직임 · 📈 승격과 같음)
//  ③ 📐 학습 공식: 규칙 8개 점수 + 새 입력 5개(VWAP 거리 · 30분 · 15분÷ATR · 박스 돌파 · 호가 차이)를 같은 회의 안에서 평균 빼고
//     능선 회귀(xr) → 크기는 기본 규칙과 같게 · 예전 70% 회의로 배우고 최근 30%에서 "실제로 쓸 모양 그대로"(섞고 자르고 0.25 단위) 잼
//     켜기 1단계(시험): 같은 회의 상관이 기본 규칙보다 +0.03 넘게 · 0.05 이상 + 같은 회의 짝 비교(회의마다 실력 차이 → 2시간 칸) t ≥ 2 · 칸 8개↑
//      → 통과하면 무게를 고정(후보)하고 바로 안 씀
//     켜기 2단계(확인): 고정한 공식을 그 뒤 새 회의(40번↑ · 2시간 칸 8개↑)로만 한 번 판정 → 짝 비교 평균 + · t ≥ 2 · 상관 0.05↑ 면 씀, 아니면 버림
//      (10분마다 다시 배우니 1단계만으론 우연히 한 번 통과하는 일이 쌓임 · 새 자료 한 번 판정은 그 우연과 따로)
//     쓰는 중: 전체 기록으로 다시 배운 무게를 건수/(건수+200)만큼 섞음 · 최근 30% 짝 비교 평균 ≥ 0 · t > −1 · 상관 > 0 일 때만 유지 (아니면 기본 규칙 → 처음부터)
//     · 10분에 한 번만 다시 배움 · 폰 저장 taroLearn
import { preds } from './journal.js';
import { load, save } from './store.js';
import { corr, ridge, meetStat } from './scorelearn.js';
import { knobs, taroScore, taroRules, taroFeat, TARO_RULES, TARO_NEW, TARO_KO } from './codecrew.js';

export const TL = { minN: 150, minM: 50, split: 0.7, ridge: 1, k: 200, margin: 0.03, minR: 0.05, z: 2, minB: 8, blockH: 2, confM: 40, offT: -1, wMax: 3, memoMs: 10 * 60e3, last: 400 };
// z: 짝 비교 t (2시간 칸) · minB: 시험·확인 모두 2시간 칸 8개 이상 · confM: 후보 확인용 새 회의 수 · offT: 쓰는 중 끄는 t · blockH: 📈 승격과 같은 2시간 칸
export const TL_KEY = 'taroLearn'; // 폰 저장: { on, at, n, rTest, rRule, w, mu, mix, cand(고정한 후보 { at, w, mu, mix } · 없으면 null), use(🧪 쓰는 중인 고정 무게 · 안 쓰면 null) }
const KEYS = [...TARO_RULES, ...TARO_NEW];

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const rms = a => Math.sqrt(mean(a.map(x => x * x)));
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
const dot = (w, x) => w.reduce((s, v, i) => s + v * x[i], 0);
const sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + v);
const half = x => Math.round(clip(x, -2, 2) * 2) / 2;

// ── ① 기록: ti = [5분 %, 15분 %, 10분 양봉, 거래대금 배수, 1시간 범위 위치, EMA 위(1/0), MACD 부호, RSI, 1시간 하락(1/0), VWAP 거리 %, 30분 %, ATR %, 박스 대비 %, 호가 차이 %]
//  숫자는 반올림 · 없는 값 null · 끝의 null 은 뺌 (한 줄 약 60바이트 · 점수판 약 1,100줄이면 약 66KB)
export const TI = ['ret5m', 'ret15m', 'up10', 'valX', 'pos', 'ema', 'macd', 'rsi', 'down1h', 'vw', 'r30', 'atr', 'bo', 'sp'];
const DIG = { pos: 0, rsi: 1, atr: 3, sp: 3 };
const numOr = v => (v == null || v === '' || typeof v === 'boolean' || !Number.isFinite(+v) ? null : +v);
export function taroTi(x) {
  if (!x?.sc) return null;
  const v = TI.map(k => {
    const a = x[k];
    if (k === 'ema') return a == null ? null : a ? 1 : 0;
    if (k === 'down1h') return a ? 1 : 0;
    if (k === 'macd') { const m = numOr(a); return m == null ? null : Math.sign(m); } // 규칙은 부호만 봄
    const n = numOr(a); return n == null ? null : +n.toFixed(DIG[k] ?? 2);
  });
  while (v.length && v.at(-1) == null) v.pop();
  return v.length ? v : null;
}
export function tiInp(ti) {
  if (!Array.isArray(ti) || !ti.length) return null;
  const o = { sc: true };
  TI.forEach((k, i) => { const v = ti[i]; o[k] = k === 'down1h' ? !!v : v == null ? null : k === 'ema' ? !!v : +v; });
  return o;
}
// 같은 회의 짝: [{ at, rows: [{ m, y(xr), x(민재 코드 입력) }] }] (후보 2개 이상 · 시간 순 · 최근 last 회의)
export function taroMeets(list = preds(), last = TL.last) {
  const code = new Map();
  for (const p of list) if (p?.src === 'TARO_CODE' && p.inp?.sc) code.set(`${p.at}|${p.market}`, p.inp);
  const g = new Map();
  for (const p of list) {
    if (p?.src !== 'TEAM' || !Number.isFinite(p.xr)) continue;
    const x = (p.ti && tiInp(p.ti)) || code.get(`${p.at}|${p.market}`);
    if (!x) continue;
    if (!g.has(p.at)) g.set(p.at, []);
    g.get(p.at).push({ m: p.market, y: +p.xr, x });
  }
  return [...g].filter(([, rows]) => rows.length >= 2).map(([at, rows]) => ({ at, rows })).slice(-last);
}

// ── ② 돈 기준 실력 (tune.js 가 씀) ─────────────────────────────────────
// 기본 규칙 점수 (점수판에 쓰는 0.5 단위 그대로) · 글은 안 만듦
export const ruleScore = (x, K) => half(taroRules(x, K).reduce((t, r) => t + r.d, 0));
// 회의마다 순위 실력 (📈 taropromo taroEvidence 와 같은 식): 점수·결과에서 회의 평균 빼고, 점수는 전체 회의 안 흔들림(rms)으로 나눔
//  → 실력 = 평균(표준 점수 × 결과) · 점수가 늘 같으면(흔들림 0) 0 · 크게만 말한다고 이기지 못함
export function meetSkill(G, f) {
  const D = G.map(g => { const s = g.rows.map(r => f(r.x)), ms = mean(s), my = mean(g.rows.map(r => r.y)); return { at: g.at, s: s.map(v => v - ms), y: g.rows.map(r => r.y - my) }; });
  const q = rms(D.flatMap(d => d.s));
  return D.map(d => ({ at: d.at, k: q > 1e-9 ? mean(d.s.map((v, i) => (v / q) * d.y[i])) : 0 }));
}
// 같은 회의를 두 점수로: 회의마다 차이(f1 − f0) → 2시간 칸(칸 안 회의 평균)으로 묶어 평균 · t · 앞뒤 절반 (meetStat · 📈 승격과 같음)
//  n = 회의 수 · blocks = 2시간 칸 수 (t 는 칸 단위 · 이웃 회의끼리 같이 움직이는 걸 따로 세지 않음)
export function skillDiff(G, f0, f1, blockH = TL.blockH) {
  const a = meetSkill(G, f0), b = meetSkill(G, f1);
  const s = meetStat(a.map((x, i) => ({ at: x.at, d: b[i].k - x.k })), blockH);
  return { n: G.length, blocks: s.m, mean: s.mean, t: s.t, h1: s.h1, h2: s.h2, k0: a.length ? +mean(a.map(x => x.k)).toFixed(4) : null };
}
// 2시간 칸 수 (확인 중 표시용)
export const blocksOf = (G, blockH = TL.blockH) => new Set(G.map(g => { const t = Date.parse(g.at); return Number.isFinite(t) ? Math.floor(t / (blockH * 3600e3)) : `m${g.at}`; })).size;

// ── ③ 📐 학습 공식 ─────────────────────────────────────────────────────
// 회의마다 학습 줄: x = 학습 숫자(없으면 회의 평균) − 회의 평균 · y = xr − 회의 평균 · o = 기본 규칙 합계 − 회의 평균 · f = 원래 숫자 · x0 = 입력
function learnGroups(G, K) {
  return G.map(g => {
    const F = g.rows.map(r => taroFeat(r.x, K)), mX = KEYS.map((_, j) => { const v = F.map(f => f[j]).filter(x => x != null); return v.length ? mean(v) : 0; });
    const S = F.map(f => f.slice(0, TARO_RULES.length).reduce((t, v) => t + v, 0)), ms = mean(S), my = mean(g.rows.map(r => r.y));
    return { at: g.at, rows: g.rows.map((r, i) => ({ x: F[i].map((v, j) => (v == null ? mX[j] : v) - mX[j]), y: r.y - my, o: S[i] - ms, f: F[i], x0: r.x })) };
  });
}
// 회귀 계수 → 무게: 크기를 기본 규칙과 같게 (같은 회의 안 흔들림) · ±wMax 로 자름 · 새 입력 평균(mu: 평균 후보는 0점)
function fitOf(rows) {
  const b = ridge(rows, TL.ridge), p = rows.map(r => dot(b, r.x)), c = sd(p) > 1e-9 ? sd(rows.map(r => r.o)) / sd(p) : 0;
  const w = Object.fromEntries(KEYS.map((k, j) => [k, +clip(b[j] * c, -TL.wMax, TL.wMax).toFixed(3)]));
  const mu = Object.fromEntries(TARO_NEW.map((k, q) => { const j = TARO_RULES.length + q, xs = rows.map(r => r.f[j]).filter(x => x != null); return [k, xs.length ? +mean(xs).toFixed(3) : 0]; }));
  return { w, mu };
}
// 회의 안 평균 뺀 점수 (상관용)
const demean = (G, f) => G.flatMap(g => { const s = g.rows.map(f), m = mean(s); return s.map(v => v - m); });
// 같은 회의 짝 비교 (📈 승격과 같은 식): 회의마다 실력 차이(학습 공식 L − 기본 규칙) → 2시간 칸 평균 · t + 같은 회의 상관 (r 학습 · r0 기본 규칙)
function pairOf(G, K, L) {
  const P = G.map(g => ({ at: g.at, rows: g.rows.map(r => ({ x: r.x0, y: r.y })) })), s1 = x => taroScore(x, K, L).score, s0 = x => taroScore(x, K).score;
  const d = skillDiff(P, s0, s1), ys = G.flatMap(g => g.rows.map(r => r.y));
  return { n: G.length, blocks: d.blocks, mean: d.mean, t: d.t, r: corr(demean(G, r => s1(r.x0)), ys), r0: corr(demean(G, r => s0(r.x0)), ys) };
}
// 순수: 기록(list) · 지금 기준 숫자(K) · 지난 상태(prev: 폰 저장값 { on, cand } · true/false 도 됨) →
//  { on, at, n, m, te, mix, rTest, rRule, d, t, blocks, w, mu, cand, conf, step, why }
//  step: wait(자료 모으는 중) · off(시험 못 넘음) · cand(시험 통과 → 고정 · 새 회의로 확인 중) · on(확인됨 → 씀) · drop(확인 안 됨 → 버림) · kept(쓰는 중 유지) · back(쓰다가 끔)
export function taroLearnFit(list = preds(), K = knobs('TARO_CODE'), prev = null, now = Date.now()) {
  const was = prev && typeof prev === 'object' ? prev : { on: !!prev }, c0 = !was.on && was.cand?.w && Number.isFinite(was.cand.at) ? was.cand : null;
  const groups = learnGroups(taroMeets(list, TL.last), K), n = groups.reduce((t, g) => t + g.rows.length, 0), m = groups.length;
  const v = { on: false, at: now, n, m, te: 0, mix: +(n / (n + TL.k)).toFixed(2), rTest: null, rRule: null, d: null, t: null, blocks: 0, w: null, mu: null, was: !!was.on, kept: false, cand: null, use: null, conf: null, step: 'wait', why: '' };
  if (n < TL.minN || m < TL.minM) { v.cand = c0; v.why = `같은 회의 후보 ${n}/${TL.minN}건 · 회의 ${m}/${TL.minM}번 (쌓이면 학습)`; return v; }
  const cut = Math.floor(m * TL.split), trG = groups.slice(0, cut), teG = groups.slice(cut);
  v.te = teG.reduce((t, g) => t + g.rows.length, 0);
  // 시험: 예전 70%로 배운 무게를 "실제로 쓸 모양"(섞고 · ±2 자르고 · 0.25 단위) 그대로 최근 30%에 · 비교는 같은 줄 기본 규칙(0.5 단위)
  const P = pairOf(teG, K, { ...fitOf(trG.flatMap(g => g.rows)), mix: v.mix });
  Object.assign(v, { rTest: P.r, rRule: P.r0, d: P.mean, t: P.t, blocks: P.blocks }, fitOf(groups.flatMap(g => g.rows))); // 쓸 무게는 전체로 다시 배움 (안 쓸 때도 카드에 보여 줌)
  const pass = P.r != null && P.r >= TL.minR && P.r > (P.r0 ?? 0) + TL.margin && P.blocks >= TL.minB && P.mean > 0 && P.t >= TL.z;
  let pc = `${Math.round(v.mix * 100)}%`; const vs = `학습 ${sg(P.r)} vs 기본 규칙 ${sg(P.r0)} (최근 ${v.te}건 시험 · 짝 비교 ${sg(P.mean)} t ${P.t ?? '—'} · 2시간 칸 ${P.blocks}개)`;
  if (was.on) { // 쓰는 중: 짝 비교 평균 ≥ 0 · t > −1 · 상관 > 0 이면 유지 (조금 흔들릴 때마다 꺼졌다 켜졌다 안 함 · 기본 규칙보다 못하거나 상관 0 이하면 끔)
    // 🧪 v226.15 쓰는 무게 = 확인을 통과한 고정 무게(use) 그대로 (예전엔 10분마다 전체로 다시 배운 무게 = 확인 안 된 무게를 썼음)
    //  유지 시험도 그 고정 무게로, 고정한 뒤 새 회의에서 (2시간 칸이 모자라면 예전처럼 70%로 배운 무게를 최근 30%에서)
    //  예전 저장값(use 없음): 마지막에 쓰던 무게(w)를 그때(at) 고정한 것으로 봄 · 그것도 없으면 지금 배운 무게를 지금 고정
    const use = was.use?.w ? was.use : was.w ? { at: Number.isFinite(was.at) ? was.at : now, w: was.w, mu: was.mu || v.mu, mix: Number.isFinite(was.mix) ? was.mix : v.mix } : null;
    const C = use ? pairOf(groups.filter(g => Date.parse(g.at) > use.at), K, use) : null, S = C && C.blocks >= TL.minB ? C : P;
    v.kept = S.mean != null && S.mean >= 0 && S.t != null && S.t > TL.offT && S.r > 0;
    v.on = v.kept; v.step = v.kept ? 'kept' : 'back';
    if (S === C) v.conf = { n: C.n, blocks: C.blocks, mean: C.mean, t: C.t, r: C.r, r0: C.r0 };
    const fx = use || { at: now, w: v.w, mu: v.mu, mix: v.mix };
    if (v.kept) { Object.assign(v, { w: fx.w, mu: fx.mu, mix: fx.mix }); v.use = { at: fx.at, w: fx.w, mu: fx.mu, mix: fx.mix }; }
    const vk = S === C ? `고정 무게 · 고정 뒤 새 회의 ${C.n}번: 학습 ${sg(C.r)} vs 기본 규칙 ${sg(C.r0)} · 짝 비교 ${sg(C.mean)} t ${C.t ?? '—'}` : vs;
    v.why = v.kept ? `✓ ${vk} → 쓰는 중이라 계속 ${Math.round(v.mix * 100)}% 섞어 씀 (짝 비교가 −가 되거나 상관 0 이하면 끔)` : `${vk} → 기본 규칙보다 못해 기본 규칙으로 돌아감 (다시 쓰려면 시험·확인 처음부터)`;
    return v;
  }
  if (c0) { // 고정한 후보: 고정한 뒤 새 회의로만 한 번 판정 (새 회의 40번 · 2시간 칸 8개가 처음 찬 때)
    const NG = groups.filter(g => Date.parse(g.at) > c0.at), C = pairOf(NG, K, c0);
    v.conf = { n: C.n, blocks: C.blocks, mean: C.mean, t: C.t, r: C.r, r0: C.r0 };
    const cs = `학습 ${sg(C.r)} vs 기본 규칙 ${sg(C.r0)} · 짝 비교 ${sg(C.mean)} t ${C.t ?? '—'}`;
    if (C.n < TL.confM || C.blocks < TL.minB) { v.cand = c0; v.step = 'cand'; v.why = `🔎 시험 통과한 학습 공식(무게 고정) 확인 중: 새 회의 ${C.n}/${TL.confM}번 · 2시간 칸 ${C.blocks}/${TL.minB}개 (그동안 기본 규칙)`; return v; }
    const ok = C.mean > 0 && C.t >= TL.z && C.r != null && C.r >= TL.minR;
    v.on = ok; v.step = ok ? 'on' : 'drop';
    if (ok) { Object.assign(v, { w: c0.w, mu: c0.mu, mix: c0.mix ?? v.mix }); v.use = { at: c0.at, w: c0.w, mu: c0.mu, mix: v.mix }; pc = `${Math.round(v.mix * 100)}%`; } // 🧪 v226.15 확인한 그 고정 무게를 씀
    v.why = ok ? `✓ 새 회의 ${C.n}번에서도 확인 (${cs}) → 학습 공식 ${pc} 섞어 씀` : `새 회의 ${C.n}번에서 확인 안 됨 (${cs}) → 기본 규칙 (후보 버림 · 시험부터 다시)`;
    return v;
  }
  if (pass) { v.cand = { at: Date.parse(groups.at(-1).at), w: v.w, mu: v.mu, mix: v.mix }; v.step = 'cand'; v.why = `🔎 ${vs} → 시험 통과 · 무게를 고정하고 새 회의 ${TL.confM}번(2시간 칸 ${TL.minB}개)에서 한 번 더 확인되면 씀`; return v; }
  v.step = 'off';
  v.why = `${vs} → 확실히 낫지 않아 기본 규칙 (상관이 기본 규칙보다 +${TL.margin} 넘게 · ${TL.minR} 이상 · 짝 비교 t ${TL.z} 이상 · 2시간 칸 ${TL.minB}개 이상이면 후보)`;
  return v;
}
let memo = { at: 0, k: '', v: null };
// 엔진·카드용: 10분에 한 번만 다시 배움 (기준 숫자가 바뀌면 바로) · 지난 상태(쓰는 중인가 · 고정한 후보)는 폰 저장값 · 계산할 때마다 저장 (작게)
export function taroLearnNow(list = null, now = Date.now(), K = knobs('TARO_CODE')) {
  const ks = JSON.stringify(K);
  if (!list && memo.v && now - memo.at < TL.memoMs && memo.k === ks) return memo.v;
  const v = taroLearnFit(list || preds(), K, load(TL_KEY, null), now);
  if (!list) memo = { at: now, k: ks, v };
  save(TL_KEY, { on: v.on, at: v.at, n: v.n, rTest: v.rTest, rRule: v.rRule, w: v.w, mu: v.mu, mix: v.mix, cand: v.cand, use: v.use }); // 🧪 use: 쓰는 중인 고정 무게 { at, w, mu, mix }
  return v;
}
export function _resetTaroLearn() { memo = { at: 0, k: '', v: null }; }
// 회의 자료 ctx.taroLearn: 시험·새 회의 확인을 통과해 쓰는 중일 때만 { w, mu, mix } (codecrew taroScore 가 씀) · 아니면 null (기본 규칙) · 계산이 실패해도 기본 규칙
export function taroLearnUse(now = Date.now()) {
  try { const v = taroLearnNow(null, now); return v.on && v.w ? { w: v.w, mu: v.mu, mix: v.mix } : null; } catch { return null; }
}

// 📈 v225.6 급등 코드 민재 '배운 무게' 점수용: 지금 맞춘 무게 { w, mu, mix } (회의에 안 써도 · 쓰는 중이면 쓰는 그 무게) · 아직 맞춘 게 없으면 null
export function taroLearnW(now = Date.now()) {
  try { const v = taroLearnNow(null, now); return v.w && v.mix > 0 ? { w: v.w, mu: v.mu, mix: v.mix } : null; } catch { return null; }
}

// ── 카드 (📈 민재 AI vs 코드 카드 아래 "🔧 코드 민재 학습") ───────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 쉬운 말 무게: 규칙은 "×무게 (기본 ×1)", 새 입력은 단위당 몇 점 (기본 0)
export function taroWeightText(w) {
  if (!w) return [];
  const unit = { VW: '1%당', R30: '1%당', NM: '1배당', BO: '돌파면', SP: '1%당' }, r2 = x => +(+x || 0).toFixed(2);
  return [...TARO_RULES.map(k => `${TARO_KO[k]} ×${r2(w[k])}`), ...TARO_NEW.map(k => `${TARO_KO[k]} ${unit[k]} ${sg(r2(w[k]))}점`)];
}
// 카드에 넘길 정보: 학습 상태 + 🔧 민재(코드) 기준 조정 마지막 판단·바뀐 기록 (폰 저장값 'tune' 에서)
export function taroLearnInfo(now = Date.now()) {
  let L = null; try { L = taroLearnNow(null, now); } catch { /* 카드만 */ }
  const t = load('tune', null) || {};
  return { L, last: (t.last || []).find(x => x.who === 'TARO_CODE')?.why || '', log: (t.log || []).find(x => x.who === 'TARO_CODE') || null };
}
export function taroLearnCard(info = {}) {
  const L = info.L, on = !!L?.on, cd = !on && L?.step === 'cand' ? L.cand : null, kst = s => { const t = Date.parse(s); return Number.isFinite(t) ? new Date(t + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : ''; };
  const state = on ? `학습 공식 ${Math.round((L.mix || 0) * 100)}% 섞음` : cd ? '기본 규칙 (학습 공식 확인 중)' : '기본 규칙';
  const ws = taroWeightText(cd ? cd.w : L?.w);
  const lg = info.log ? `${info.log.revert ? '↩' : '🔧'} ${info.log.why} (${kst(info.log.at)})` : '아직 바꾼 적 없음';
  return `<h3>🔧 코드 민재 학습</h3><div class="grid3"><div><span>지금 점수 공식</span><b>${esc(state)}</b><span>후보 ${L?.n ?? 0}건 · 회의 ${L?.m ?? 0}번</span></div>`
    + `<div><span>최근 30% 시험 (같은 회의 상관)</span><b>${esc(sg(L?.rTest))} vs ${esc(sg(L?.rRule))}</b><span>학습 vs 기본 규칙 · 짝 비교 t ${esc(L?.t ?? '—')}</span></div>`
    + `<div><span>기준 숫자 조정</span><b>💰 돈 기준</b><span>같은 회의 순위 실력</span></div></div>`
    + `<p class="note">${esc(L?.why || '')}${ws.length ? `<br>${on ? '쓰는 무게' : cd ? '고정한 무게 (확인 중 · 아직 안 씀)' : '배운 무게 (아직 안 씀)'}: ${esc(ws.join(' · '))}` : ''}`
    + `<br>기준 숫자: ${esc(info.last || '거래 3번마다 확인')} · 마지막 변경: ${esc(lg)}`
    + `<br>기준 숫자(15분 상승 · 거래대금 · RSI)는 방향 적중률이 아니라 "같은 회의 후보 중 실제로 더 번 코인(규칙대로 팔았으면 · 비용 뺌)을 위에 두나"로 조정해요 (2시간 칸으로 묶어 우연 걸러 냄). 학습 공식은 규칙마다 무게와 새 숫자(VWAP 거리 · 30분 · 15분÷ATR · 박스 돌파 · 호가 차이)를 배워, 최근 기록 시험을 통과하면 무게를 고정하고 그 뒤 새 회의 ${TL.confM}번에서 한 번 더 기본 규칙보다 나을 때만 섞어 써요. 쓰다가 기본 규칙보다 못하면 바로 끄고 처음부터 다시 증명해요 (AI 0원).</p>`;
}
