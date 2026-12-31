// 📐 v228.92 학습 공식 다른 직원에게도 (대표님 결정 · 코드 · AI 0원): 재윤(DIANA) · 헌재(LEVI) · 하준(TAPE) 코드 점수
//  민재 코드 📐 학습 공식(tarolearn.js · t 3.41)과 같은 방법 · 같은 숫자(TL):
//   ① 자료: 점수판(TEAM) 줄의 1시간 규칙대로 팔았으면(xr, 비용 뺌) ↔ 그 회의 그 코인 직원 예측 줄의 본 숫자(inp) (회의 시각+코인으로 붙임 · 후보 2개↑ 회의 · 최근 400회의)
//   ② 숫자: 기본 규칙마다 점수(규칙 조각) + 새 숫자 5개 (같은 회의 안 평균 빼고) → 능선 회귀 → 크기는 기본 규칙과 같게 · ±3 자름
//   ③ 켜기 1단계(시험): 예전 70% 회의로 배운 무게를 최근 30%에서 "실제로 쓸 모양 그대로"(섞고 · ±2 · 0.25 단위) → 상관 0.05↑ · 기본 규칙 +0.03 넘게 ·
//      같은 회의 짝 비교 평균 + · 2시간 칸 t ≥ 2 · 칸 8개↑ → 무게 고정(후보) · 바로 안 씀
//      2단계(확인): 고정한 뒤 새 회의만(40번↑ · 칸 8개↑ · 고정한 무게 그대로 = 시험 자료로 다시 배우지 않음) 짝 비교 평균 + · t ≥ 2 · 상관 0.05↑ → 실전
//      쓰는 중: 고정 무게 그대로 · 쓰기 시작한 뒤 새 회의에서 짝 비교 평균 ≥ 0 · t > −1 · 상관 > 0 이면 유지 · 아니면 기본 규칙 (처음부터)
//   ⚙ learnMore 'auto' (기본: 그림자 → 확인 → 실전) · 'on' (1단계 시험 통과하면 바로 실전 · 유지 규칙은 같음) · 'off' (예전 그대로 · 계산 안 함)
//   그림자: 후보·쓰는 무게가 있으면 회의마다 점수판 줄에 학습 점수(lmS: D·L·K) 기록 (지금 점수는 parts 에 있음)
//   🔧 기준 숫자(K, tune.js)가 바뀌면 다시 배움 (규칙 조각이 K 로 정해짐) · 🤝 AI 해석(mixa)이 켜져 있으면 해석 입력 코드 점수도 학습 점수
import { preds } from './journal.js';
import { load, save } from './store.js';
import { corr, ridge } from './scorelearn.js';
import { TL, skillDiff } from './tarolearn.js';
import { knobs, LM } from './codecrew.js';
import { TAPE } from './tape.js';
import { refOk, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.97 증명 심판 (확인 통과 → 실전 바로 전 · 보류면 후보 그대로 · 다음 확인 때 다시)

export const LM_WHO = Object.freeze(['DIANA', 'LEVI', 'TAPE']);
export const LM_KO = Object.freeze({ DIANA: '재윤', LEVI: '헌재', TAPE: '하준' });
export const LM_AB = Object.freeze({ DIANA: 'D', LEVI: 'L', TAPE: 'K' });
export const LM_KEY = 'learnMoreSt'; // 폰 저장: { DIANA: { on, at, n, m, rTest, rRule, t, w, mu, mix, cand, use, step }, LEVI, TAPE }
export const lmMode = cfg => (['auto', 'on'].includes(cfg?.learnMore) ? cfg.learnMore : 'off'); // 값이 적혀 있을 때만 (기본값·옮기기 wkMigrate 가 'auto' 를 적음)
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const half = x => Math.round(clamp(x, -2, 2) * 2) / 2;
const quarter = x => Math.round(clamp(x, -2, 2) * 4) / 4;
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
const dot = (w, x) => w.reduce((s, v, i) => s + v * x[i], 0);
const sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + v);
const num = v => (v == null || v === '' || typeof v === 'boolean' || !fin(+v) ? null : +v);
const l2 = v => (num(v) != null && v > 0 ? clamp(Math.log2(Math.max(0.1, +v)), -3, 3) : null);

// ── 규칙 조각 (codecrew dianaScore · leviScore · tape tapeScore 와 같은 계산 · 합을 0.5 단위로 = 지금 점수) ──
const dianaRules = (x, K) => {
  const gap = fin(x.kimchi) && fin(x.btcK) ? +(x.kimchi - x.btcK).toFixed(2) : null;
  return [
    { k: 'SPRD', d: fin(x.spread) ? (x.spread > K.spread ? -0.5 : 0) : 0 },
    { k: 'VAL', d: fin(x.valX) ? (x.valX >= K.valX && x.ret5m > 0 ? 1 : x.valX >= K.valX && x.ret5m < 0 ? -1 : x.valX < 0.5 ? -0.5 : 0) : 0 },
    { k: 'VOLZ', d: !fin(x.valX) && fin(x.volZ) ? (x.volZ >= 2 ? ((x.chg ?? 0) >= 0 ? 0.5 : -0.5) : 0) : 0 },
    { k: 'KIM', d: gap == null ? 0 : gap >= K.kgap ? -0.5 : gap <= -1.5 ? -0.5 : 0 },
  ];
};
const dianaNew = x => ({ IMB: num(x.imb) == null ? null : clamp(+x.imb, -1, 1), VX: l2(x.valX), R5: num(x.ret5m) == null ? null : clamp(+x.ret5m, -3, 3),
  KG: fin(x.kimchi) && fin(x.btcK) ? clamp(x.kimchi - x.btcK, -5, 5) : null, SP: num(x.spread) == null ? null : clamp(+x.spread, 0, 1) });
const leviRules = (x, K) => {
  const lo = +(2 - K.taker).toFixed(2);
  return [
    { k: 'FUND', d: fin(x.fund) ? (x.fund >= K.fund * 2 ? -1.5 : x.fund >= K.fund ? -1 : x.fund <= -0.03 ? 0.5 : 0) : 0 },
    { k: 'OI', d: fin(x.oi) ? (x.oi >= K.oi && x.ret > 0 ? -0.5 : 0) : 0 },
    { k: 'LS', d: fin(x.ls) ? (x.ls >= K.ls ? -0.5 : x.ls <= 0.7 ? 0.5 : 0) : 0 },
    { k: 'TK', d: fin(x.taker) ? (x.taker >= K.taker ? 0.5 : x.taker <= lo ? -0.5 : 0) : 0 },
  ];
};
const leviNew = x => ({ FD: num(x.fund) == null ? null : clamp(x.fund * 10, -3, 3), OIC: num(x.oi) == null ? null : clamp(x.oi / 10, -3, 3), LSR: num(x.ls) == null ? null : clamp(x.ls - 1, -2, 3),
  TKR: num(x.taker) == null ? null : clamp((x.taker - 1) * 10, -3, 3), RET: num(x.ret) == null ? null : clamp(+x.ret, -5, 5) });
const tapeRules = (m, K) => {
  const lo = 100 - K.buy;
  return [
    { k: 'BUY', d: m.buyPct >= K.buy + 10 ? 1.5 : m.buyPct >= K.buy ? 1 : m.buyPct <= lo - 10 ? -1.5 : m.buyPct <= lo ? -1 : 0 },
    { k: 'PACE', d: m.paceX != null ? (m.paceX >= K.pace && m.buyPct >= 55 ? 0.5 : m.paceX >= K.pace && m.buyPct <= 45 ? -0.5 : 0) : 0 },
    { k: 'WHALE', d: m.whaleN ? (m.whaleBuy > 2 * m.whaleSell ? 0.5 : m.whaleSell > 2 * m.whaleBuy ? -0.5 : 0) : 0 },
    { k: 'DEPTH', d: m.depthRatio != null ? (m.depthRatio >= K.depth ? 0.5 : m.depthRatio <= +(1 / K.depth).toFixed(2) ? -0.5 : 0) : 0 },
    { k: 'AWALL', d: m.askWall && m.askWall.eatPct >= TAPE.eatPct && m.buyPct >= TAPE.eatBuy ? 0.5 : m.askWall ? -0.5 : 0 },
    { k: 'BWALL', d: m.bidWall ? 0.5 : 0 },
  ];
};
const tapeNew = m => { const wb = +m.whaleBuy || 0, ws = +m.whaleSell || 0;
  return { BP: num(m.buyPct) == null ? null : clamp((m.buyPct - 50) / 10, -5, 5), BP1: num(m.buyPct1) == null ? null : clamp((m.buyPct1 - 50) / 10, -5, 5), PX: l2(m.paceX), DR: l2(m.depthRatio), WN: m.whaleN && wb + ws > 0 ? +((wb - ws) / (wb + ws)).toFixed(3) : 0 }; };
export const LM_SPEC = Object.freeze({
  DIANA: { R: ['SPRD', 'VAL', 'VOLZ', 'KIM'], N: ['IMB', 'VX', 'R5', 'KG', 'SP'], rules: dianaRules, news: dianaNew, ok: x => !!x && typeof x === 'object' },
  LEVI: { R: ['FUND', 'OI', 'LS', 'TK'], N: ['FD', 'OIC', 'LSR', 'TKR', 'RET'], rules: leviRules, news: leviNew, ok: x => !!x && typeof x === 'object' },
  TAPE: { R: ['BUY', 'PACE', 'WHALE', 'DEPTH', 'AWALL', 'BWALL'], N: ['BP', 'BP1', 'PX', 'DR', 'WN'], rules: tapeRules, news: tapeNew, ok: x => !!x && typeof x === 'object' && x.n >= TAPE.minTrades },
});
const keysOf = S => [...S.R, ...S.N];
const featOf = (S, x, K) => { const F = S.news(x); return [...S.rules(x, K).map(r => r.d), ...S.N.map(k => F[k])]; };
// 점수: L 없으면 기본 규칙(지금 점수 · 0.5 단위) · 있으면 (1−mix)·규칙 합 + mix·(규칙 × 무게 + 새 숫자 × 무게(값 − 평균)) → 0.25 단위 (민재 taroScore 와 같은 모양)
export function lmScore(who, x, K, L = null) {
  const S = LM_SPEC[who];
  if (!S || !S.ok(x)) return { score: 0, base: 0, s: 0 };
  const R = S.rules(x, K), s = R.reduce((t, r) => t + r.d, 0), base = half(s);
  if (!L?.w || !(L.mix > 0)) return { score: base, base, s };
  const w = k => (fin(L.w[k]) ? L.w[k] : 1), F = S.news(x);
  let lv = R.reduce((t, r) => t + w(r.k) * r.d, 0);
  for (const k of S.N) { const v = F[k]; if (v != null) lv += (fin(L.w[k]) ? L.w[k] : 0) * (v - (L.mu?.[k] ?? 0)); }
  return { score: quarter((1 - L.mix) * s + L.mix * lv), base, s, lv: +lv.toFixed(3) };
}

// ── 자료 · 학습 (tarolearn 과 같은 식) ──
export function lmMeets(who, list = preds(), last = TL.last) {
  const S = LM_SPEC[who], code = new Map();
  for (const p of list) if (p?.src === who && p.inp && S.ok(p.inp)) code.set(`${p.at}|${p.market}`, p.inp);
  const g = new Map();
  for (const p of list) {
    if (p?.src !== 'TEAM' || !fin(p.xr)) continue;
    const x = code.get(`${p.at}|${p.market}`); if (!x) continue;
    if (!g.has(p.at)) g.set(p.at, []);
    g.get(p.at).push({ m: p.market, y: +p.xr, x });
  }
  return [...g].filter(([, rows]) => rows.length >= 2).map(([at, rows]) => ({ at, rows })).slice(-last);
}
function learnGroups(S, G, K) {
  const nR = S.R.length, KS = keysOf(S);
  return G.map(g => {
    const F = g.rows.map(r => featOf(S, r.x, K)), mX = KS.map((_, j) => { const v = F.map(f => f[j]).filter(x => x != null); return v.length ? mean(v) : 0; });
    const Sm = F.map(f => f.slice(0, nR).reduce((t, v) => t + v, 0)), ms = mean(Sm), my = mean(g.rows.map(r => r.y));
    return { at: g.at, rows: g.rows.map((r, i) => ({ x: F[i].map((v, j) => (v == null ? mX[j] : v) - mX[j]), y: r.y - my, o: Sm[i] - ms, f: F[i], x0: r.x })) };
  });
}
function fitOf(S, rows) {
  const KS = keysOf(S), b = ridge(rows, TL.ridge), p = rows.map(r => dot(b, r.x)), c = sd(p) > 1e-9 ? sd(rows.map(r => r.o)) / sd(p) : 0;
  const w = Object.fromEntries(KS.map((k, j) => [k, +clamp(b[j] * c, -TL.wMax, TL.wMax).toFixed(3)]));
  const mu = Object.fromEntries(S.N.map((k, q) => { const j = S.R.length + q, xs = rows.map(r => r.f[j]).filter(x => x != null); return [k, xs.length ? +mean(xs).toFixed(3) : 0]; }));
  return { w, mu };
}
const demean = (G, f) => G.flatMap(g => { const s = g.rows.map(f), m = mean(s); return s.map(v => v - m); });
function pairOf(who, G, K, L) {
  const P = G.map(g => ({ at: g.at, rows: g.rows.map(r => ({ x: r.x0, y: r.y })) })), s1 = x => lmScore(who, x, K, L).score, s0 = x => lmScore(who, x, K).score;
  const d = skillDiff(P, s0, s1), ys = G.flatMap(g => g.rows.map(r => r.y));
  return { n: G.length, blocks: d.blocks, mean: d.mean, t: d.t, r: corr(demean(G, r => s1(r.x0)), ys), r0: corr(demean(G, r => s0(r.x0)), ys) };
}
// 순수: 직원 · 기록 · K · 지난 상태 · 지금 · ⚙ 모드 → { on, step, n, m, te, mix, rTest, rRule, d, t, blocks, w, mu, cand, use, conf, why }
//  step: wait · off · cand(고정 · 새 회의 확인 중) · on · drop · kept · back (taroLearnFit 과 같음)
export function lmFit(who, list = preds(), K = knobs(who), prev = null, now = Date.now(), mode = 'auto') {
  const S = LM_SPEC[who], was = prev && typeof prev === 'object' ? prev : { on: !!prev }, c0 = !was.on && was.cand?.w && fin(was.cand.at) ? was.cand : null;
  const groups = learnGroups(S, lmMeets(who, list, TL.last), K), n = groups.reduce((t, g) => t + g.rows.length, 0), m = groups.length;
  const v = { who, on: false, at: now, n, m, te: 0, mix: +(n / (n + TL.k)).toFixed(2), rTest: null, rRule: null, d: null, t: null, blocks: 0, w: null, mu: null, was: !!was.on, kept: false, cand: null, use: null, conf: null, step: 'wait', why: '' };
  if (n < TL.minN || m < TL.minM) { v.cand = c0; if (c0) v.step = 'cand'; v.why = `같은 회의 후보 ${n}/${TL.minN}건 · 회의 ${m}/${TL.minM}번 (쌓이면 학습)`; return v; }
  const cut = Math.floor(m * TL.split), trG = groups.slice(0, cut), teG = groups.slice(cut);
  v.te = teG.reduce((t, g) => t + g.rows.length, 0);
  const P = pairOf(who, teG, K, { ...fitOf(S, trG.flatMap(g => g.rows)), mix: v.mix });
  Object.assign(v, { rTest: P.r, rRule: P.r0, d: P.mean, t: P.t, blocks: P.blocks }, fitOf(S, groups.flatMap(g => g.rows)));
  const pass = P.r != null && P.r >= TL.minR && P.r > (P.r0 ?? 0) + TL.margin && P.blocks >= TL.minB && P.mean > 0 && P.t >= TL.z;
  const vs = `학습 ${sg(P.r)} vs 기본 규칙 ${sg(P.r0)} (최근 ${v.te}건 시험 · 짝 비교 ${sg(P.mean)} t ${P.t ?? '—'} · 2시간 칸 ${P.blocks}개)`;
  if (was.on) { // 쓰는 중: 고정 무게(use) 그대로 · 쓰기 시작한 뒤 새 회의로 유지 판정 (칸 모자라면 70/30 시험)
    const use = was.use?.w ? was.use : was.w ? { at: fin(was.at) ? was.at : now, w: was.w, mu: was.mu || v.mu, mix: fin(was.mix) ? was.mix : v.mix } : null;
    const C = use ? pairOf(who, groups.filter(g => Date.parse(g.at) > use.at), K, use) : null, Sx = C && C.blocks >= TL.minB ? C : P;
    v.kept = Sx.mean != null && Sx.mean >= 0 && Sx.t != null && Sx.t > TL.offT && Sx.r > 0;
    v.on = v.kept; v.step = v.kept ? 'kept' : 'back';
    if (Sx === C) v.conf = { n: C.n, blocks: C.blocks, mean: C.mean, t: C.t, r: C.r, r0: C.r0 };
    const fx = use || { at: now, w: v.w, mu: v.mu, mix: v.mix };
    if (v.kept) { Object.assign(v, { w: fx.w, mu: fx.mu, mix: fx.mix }); v.use = { at: fx.at, w: fx.w, mu: fx.mu, mix: fx.mix }; }
    v.why = v.kept ? `✓ 고정 무게로 쓰는 중 (짝 비교 ${sg(Sx.mean)} t ${Sx.t ?? '—'} · 상관 ${sg(Sx.r)}) · −가 되거나 상관 0 이하면 끔` : `짝 비교 ${sg(Sx.mean)} t ${Sx.t ?? '—'} · 상관 ${sg(Sx.r)} → 기본 규칙으로 돌아감 (다시 쓰려면 처음부터)`;
    return v;
  }
  if (c0) { // 고정한 후보: 고정한 뒤 새 회의로만 한 번 판정 (시험 자료로 다시 배우지 않음)
    const NG = groups.filter(g => Date.parse(g.at) > c0.at), C = pairOf(who, NG, K, c0);
    v.conf = { n: C.n, blocks: C.blocks, mean: C.mean, t: C.t, r: C.r, r0: C.r0 };
    const cs = `학습 ${sg(C.r)} vs 기본 규칙 ${sg(C.r0)} · 짝 비교 ${sg(C.mean)} t ${C.t ?? '—'}`;
    if (C.n < TL.confM || C.blocks < TL.minB) { v.cand = c0; v.step = 'cand'; v.why = `🔎 고정한 학습 공식 확인 중: 새 회의 ${C.n}/${TL.confM}번 · 2시간 칸 ${C.blocks}/${TL.minB}개 (그동안 기본 규칙 · 그림자 기록)`; return v; }
    const ok = C.mean > 0 && C.t >= TL.z && C.r != null && C.r >= TL.minR;
    if (ok && mode !== 'on' && !refOk(`lm:${who}`, { t: C.t, df: C.blocks - 1, n: C.n }, { ko: `📐 ${LM_KO[who]} 학습 공식`, now })) { v.cand = c0; v.step = 'cand'; v.why = `${refWhy(`lm:${who}`) || RF_SAY} · 확인은 됨 (${cs})`; return v; } // 🧮 v228.97 심판 보류 → 후보(그림자) 그대로
    v.on = ok; v.step = ok ? 'on' : 'drop';
    if (ok) { Object.assign(v, { w: c0.w, mu: c0.mu, mix: c0.mix ?? v.mix }); v.use = { at: c0.at, w: c0.w, mu: c0.mu, mix: c0.mix ?? v.mix }; }
    v.why = ok ? `✓ 새 회의 ${C.n}번에서도 확인 (${cs}) → 학습 공식 실전` : `새 회의 ${C.n}번에서 확인 안 됨 (${cs}) → 기본 규칙 (시험부터 다시)`;
    return v;
  }
  if (pass) {
    const cand = { at: Date.parse(groups.at(-1).at), w: v.w, mu: v.mu, mix: v.mix };
    if (mode === 'on') { v.on = true; v.step = 'on'; v.use = cand; v.why = `✓ ${vs} → ⚙ 바로 씀 (확인 건너뜀 · 유지 규칙은 같음)`; return v; }
    v.cand = cand; v.step = 'cand'; v.why = `🔎 ${vs} → 시험 통과 · 무게 고정 · 새 회의 ${TL.confM}번(2시간 칸 ${TL.minB}개)에서 한 번 더 확인되면 씀`; return v;
  }
  v.step = 'off';
  v.why = `${vs} → 확실히 낫지 않아 기본 규칙`;
  return v;
}

// ── 엔진·회의용 (10분 기억 · K 바뀌면 바로 · 상태 저장 작게) ──
let memo = {}, said = [];
const compact = v => ({ on: v.on, at: v.at, n: v.n, m: v.m, rTest: v.rTest, rRule: v.rRule, t: v.t, w: v.w, mu: v.mu, mix: v.mix, cand: v.cand, use: v.use, step: v.step, ...(v.conf ? { cn: v.conf.n, cb: v.conf.blocks } : {}) });
export const lmState = () => { try { const s = load(LM_KEY, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export function lmNow(who, cfg = {}, list = null, now = Date.now()) {
  const mode = lmMode(cfg);
  if (mode === 'off' || !LM_SPEC[who]) return null;
  const K = knobs(who), ks = JSON.stringify(K) + mode, mm = memo[who];
  if (!list && mm && now - mm.at < TL.memoMs && mm.k === ks) return mm.v;
  const all = lmState(), prev = all[who] || null, v = lmFit(who, list || preds(), K, prev, now, mode);
  if (!list) {
    memo[who] = { at: now, k: ks, v };
    if (!!prev?.on !== !!v.on) said.push(v.on ? `📐 ${LM_KO[who]} 학습 공식 실전: ${v.why}` : `📐 ${LM_KO[who]} 학습 공식 끔: ${v.why}`);
    else if (v.step === 'cand' && prev?.step !== 'cand') said.push(`📐 ${LM_KO[who]} 학습 공식 시험 통과 (그림자): ${v.why}`);
    save(LM_KEY, { ...all, [who]: compact(v) });
  }
  return v;
}
export function _resetLm() { memo = {}; said = []; shadow.clear(); }
// 회의마다 (🧠 stfTick 옆): 세 직원 다시 보고 바뀐 것만 한 번 말함
export function lmTick(cfg, now = Date.now()) {
  if (lmMode(cfg) === 'off') return null;
  for (const w of LM_WHO) { try { lmNow(w, cfg, null, now); } catch { /* 다음 회의 */ } }
  const say = said; said = [];
  return say.length ? { say } : null;
}
export function lmUse(who, cfg, now = Date.now()) { try { const v = lmNow(who, cfg, null, now); return v?.on && v.w ? { w: v.w, mu: v.mu, mix: v.mix } : null; } catch { return null; } }
// 그림자 점수 (점수판 줄 lmS) · 실전이면 점수 바꿈 (계산표·근거에 한 줄)
const shadow = new Map();
const sgn = n => (n > 0 ? '+' : '') + n;
export function lmApply(who, items, cfg, K = null, viewOf = null, now = Date.now()) {
  if (!Array.isArray(items)) return items;
  let v = null; try { v = lmNow(who, cfg, null, now); } catch { v = null; }
  for (const k of [...shadow.keys()]) if (k.startsWith(`${who}|`)) shadow.delete(k);
  if (!v) return items;
  const use = v.on && v.w ? { w: v.w, mu: v.mu, mix: v.mix } : null, sh = use || v.cand || null;
  if (!sh) return items;
  K ||= knobs(who);
  return items.map(it => {
    if (!it?.inp || !LM_SPEC[who].ok(it.inp)) return it;
    let r; try { r = lmScore(who, it.inp, K, sh); } catch { return it; }
    if (!fin(r.score)) return it;
    shadow.set(`${who}|${it.market}`, { at: now, s: r.score });
    if (!use || r.score === it.score) return it;
    const line = `📐 학습 공식 (확인됨 · ${Math.round(use.mix * 100)}% 섞음): 기본 규칙 ${sgn(r.base)}점 → ${sgn(r.score)}점`;
    return { ...it, score: r.score, ...(viewOf ? { view: viewOf(r.score) } : {}), ...(Array.isArray(it.calc) ? { calc: [...it.calc, line] } : { evidence: [...(it.evidence || []), line] }), lm: 1 };
  });
}
// 하준 체결 읽기 결과 (readTape) 에 씌움 · 실패하면 그대로
const tapeView = s => (s >= 1 ? '지금 사는 힘이 강함' : s <= -1 ? '지금 파는 힘이 강함' : '사고파는 힘이 비슷함');
export function lmWrapTape(r, cfg) { try { if (!r?.items) return r; const items = lmApply('TAPE', r.items, cfg, null, tapeView); return items === r.items ? r : { ...r, items }; } catch { return r; } }
export function lmTeam(market, now = Date.now()) {
  const o = {};
  for (const w of LM_WHO) { const x = shadow.get(`${w}|${market}`); if (x && now - x.at <= 30 * 60e3) o[LM_AB[w]] = x.s; }
  return Object.keys(o).length ? { lmS: o } : {};
}
LM.apply = lmApply; // codecrew 재윤·헌재 점수가 부름 (순환 import 없이)

// ── 📋 줄 · ☁️ 서버 → 폰 ──
export const LM_STEPS = Object.freeze(['wait', 'off', 'cand', 'on', 'drop', 'kept', 'back']); const STEPS = LM_STEPS;
const STEP_KO = { wait: '자료 모으는 중', off: '기본 규칙 (시험 못 넘음)', cand: '🔎 그림자 확인 중', on: '✓ 학습 공식 실전', drop: '기본 규칙 (확인 안 됨)', kept: '✓ 학습 공식 실전', back: '기본 규칙 (되돌림)' };
export function lmSlim(cfg, st = lmState()) {
  if (lmMode(cfg) === 'off') return undefined;
  const o = {};
  for (const w of LM_WHO) { const s = st[w]; if (!s) continue; const n2 = v => (fin(v) ? +(+v).toFixed(3) : null); o[LM_AB[w]] = [Math.max(0, STEPS.indexOf(s.step)), s.n | 0, n2(s.rTest), n2(s.rRule), n2(s.t), s.cn | 0, s.cb | 0, n2(s.mix)]; }
  return o;
}
export const lmIn = M => {
  if (!M || typeof M !== 'object') return null;
  const o = {};
  for (const w of LM_WHO) { const a = M[LM_AB[w]]; if (!Array.isArray(a) || a.length < 8) continue; const n = v => (fin(+v) && v !== null ? +v : null); o[LM_AB[w]] = [clamp(Math.round(+a[0] || 0), 0, STEPS.length - 1), Math.max(0, Math.round(+a[1] || 0)), n(a[2]), n(a[3]), n(a[4]), Math.max(0, Math.round(+a[5] || 0)), Math.max(0, Math.round(+a[6] || 0)), n(a[7])]; }
  return o;
};
export function lmLines(cfg, sv = null) {
  if (lmMode(cfg) === 'off') return ['📐 학습 공식 다른 직원에게도: ⚙ 끔 (재윤·헌재·하준 기본 규칙)'];
  const s = sv || lmSlim(cfg) || {};
  return LM_WHO.map(w => {
    const a = s[LM_AB[w]]; if (!a) return `📐 ${LM_KO[w]} 학습 공식: 회의 전`;
    const step = STEPS[a[0]] || 'wait';
    return `📐 ${LM_KO[w]} 학습 공식: ${STEP_KO[step]}${step === 'on' || step === 'kept' ? ` ${Math.round((a[7] || 0) * 100)}% 섞음` : ''} · 후보 ${a[1]}건 · 시험 ${sg(a[2])} vs ${sg(a[3])} · t ${a[4] ?? '—'}${step === 'cand' ? ` · 새 회의 ${a[5]}/${TL.confM}번 · 칸 ${a[6]}/${TL.minB}` : ''}`;
  });
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const lmHtml = (cfg, sv = null) => { try { return lmLines(cfg, sv).map(l => `<p class="note lm">${esc(l)}</p>`).join(''); } catch { return ''; } };
