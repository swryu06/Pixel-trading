// 🧠 v228.124 🎯 유진 완전체 학습 ② 조금씩 반영 + ③ 손절마다 하이쿠 규칙 (대표님: "손절을 할 때마다 학습 후 완전체가 되었으면 해" · 4번 = 셋 다)
//  ② 규칙(길 × 숫자 문턱)마다 '있을 때 − 없을 때' 차이를 증거만큼만 믿음 (경험적 베이즈: 사전 강도 20 으로 0 쪽으로 줄임)
//     ×1 (약함) → ×0.85 (있을 때 6건↑ · t ≤ −1) → ×0.7 (12건↑ · t ≤ −1.5 · 두 절반 같은 쪽) → ×0.5 (🧮 심판 증명 · 예전 길) → 안 사기 (증명 · t ≤ −2.5 · 예전 길)
//     📚 과거 공부 노트(yjback)는 무게 0.5 · 실전 있을 때 4건↑ 이 같은 쪽이어야 ×0.85 아래로 감 · 한 번 살 때 센 규칙 2개만 곱함 · 바닥 ×0.5 · 줄인 차이 −0.05%p↑ · 코인×날 묶음 3개↑ · 실전 배수 규칙 12개까지
//     유진 거래가 닫힐 때마다 바로 다시 셈 (이긴 거래도 → 규칙이 풀림) · 배수 뒤 실전이 앞보다 나쁘면 그 규칙 3일 쉼
//  ③ 유진 손실(%≤0)마다 하이쿠에게 '이 손절을 설명하는 피할 규칙 하나' (정해진 숫자 이름만 · 엄격 JSON) → 과거+실전 노트로 바로 검증
//     (있을 때 20건↑ · t ≤ −1.5 · 두 절반) 통과 → ② 의 후보 (×1 에서 증거만큼) · 탈락은 숫자와 함께 기록 · 하루 20번 · 30원 (장부 YJR)
//  ⚙ yjLearn 'off' 면 아무것도 안 함 · 'shadow' 면 셈·기록만 (배수 안 씀) · ☁️ 서버 보기(폰)·보기만 창에선 아무것도 안 함 (엔진 주인만 공부)
import { load, save, srvView, roWatch } from './store.js';
import { YL, YL_RULES, YL_RULE_BY, ylLoad, ylLog, ylWorse, ylMode, kstDay } from './yjlearn.js';
import { ybNotes } from './yjback.js';
import { refOk } from './labrf.js';
import { yrHkPatch } from './yjrv.js'; // 🧭 v228.128 하이쿠 판정 → 마지막 복기 '다음엔' 줄

export const YG = Object.freeze({
  key: 'yjgSt', prior: 20, bfW: 0.5, n1: 6, t1: -1, k1: 0.85, n2: 12, t2: -1.5, k2: 0.7, kP: 0.5, floor: 0.5, agree: 4, maxAct: 12, minO: 10, keep: 60, shareMax: 0.5, eff1: -0.05, minK: 3, stack: 2,
  restMs: 3 * 864e5, revN: 15, revB: 30,
  // 🧭 v228.128 키우기 (이긴 쪽): 줄인 차이 +0.1%p↑ · 있을 때 12건↑ · t ≥ 1.5 · 두 절반 + · 실전 4건↑ 같은 쪽 · 🧮 심판 'yl:up:<길>:<규칙>' → ×1.15 (한 번 살 때 하나만 · 겹침 ×1.5 와 합쳐 ×1.5 까지 · 실전 4개까지)
  upK: 1.15, upEff: 0.1, upN: 12, upT: 1.5, upAg: 4, upCap: 1.5, upMax: 4,
  who: 'YJR', capKRW: 30, estKRW: 2, dayMax: 20, hkN: 20, hkT: -1.5, hkMax: 12, jac: 0.8, maxTokens: 3000, timeoutMs: 90e3, logKeep: 12,
});
// 산 순간 숫자 이름 (하이쿠가 쓸 수 있는 것만 · yjlSnap 과 같은 이름)
export const FK = Object.freeze(['hi15', 'p20', 'rsi', 'vr', 'vw', 'r5', 'atr', 'btc', 'br', 'sp', 'sl', 'tg', 'h', 'tkp', 'stT', 'spT']);
export const FK_KO = Object.freeze({ hi15: '15분 고점 거리', p20: '20봉 위치', rsi: 'RSI', vr: '거래량 배수', vw: 'VWAP 거리', r5: '5분 변화', atr: '1분 폭', btc: 'BTC 5분', br: '시장 폭', sp: '호가 차', sl: '손절 폭', tg: '목표 폭', h: '시각', tkp: '호가 한 칸', stT: '손절 칸 수', spT: '호가 차 칸' });
const FK_HELP = 'hi15=15분 고점까지 % · p20=20봉 안 위치 0~1 · rsi=RSI14 · vr=마지막 1분 거래량/앞 20분 평균 · vw=VWAP 위 % · r5=5분 변화 % · atr=1분 평균 폭 % · btc=BTC 5분 % · br=시장 폭 % (오른 코인 비율) · sp=호가 차 % · sl=손절 % · tg=목표 % · h=한국 시각(0~23) · tkp=호가 한 칸 % · stT=손절이 호가 몇 칸 · spT=호가 차가 몇 칸';
const fin = Number.isFinite, num = v => typeof v === 'number' && fin(v);
const r2 = x => (num(x) ? Math.round(x * 100) / 100 : null), r3 = x => (num(x) ? Math.round(x * 1e3) / 1e3 : null);
const sg = (v, d = 2) => (v == null || !fin(+v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
const STOP_W = new Set(['stop', 'trailstop', 'bestop']);

// ── 저장
export function ygLoad() {
  let v = null; try { v = load(YG.key, null); } catch { v = null; }
  v = v && typeof v === 'object' ? v : {};
  const hk = v.hk && typeof v.hk === 'object' ? v.hk : {};
  return { g: v.g && typeof v.g === 'object' ? v.g : {}, c: Array.isArray(v.c) ? v.c.filter(x => x && x.id && x.rule) : [], hk: { d: hk.d || '', n: +hk.n || 0, ids: Array.isArray(hk.ids) ? hk.ids.slice(-40) : [], log: Array.isArray(hk.log) ? hk.log.slice(-YG.logKeep) : [], seq: +hk.seq || 0 }, last: v.last && typeof v.last === 'object' ? v.last : null, ev: Array.isArray(v.ev) ? v.ev.slice(-20) : [], at: +v.at || 0 };
}
export const ygSave = s => { if (quiet()) return s; try { save(YG.key, s); } catch { /* 기록만 */ } return s; };

// ── 하이쿠 규칙 → 판단 함수 (정해진 숫자 이름 · ≥ / ≤ 만)
export function ygRuleF(rule) {
  const k = rule?.key, op = rule?.op, thr = +rule?.thr;
  if (!FK.includes(k) || !['>=', '<='].includes(op) || !fin(thr)) return null;
  return x => num(x?.[k]) && (op === '>=' ? x[k] >= thr : x[k] <= thr);
}
export const ygRuleKo = rule => `${FK_KO[rule.key] || rule.key} ${rule.op === '>=' ? '≥' : '≤'} ${r3(+rule.thr)}`;
// 한 길(key)의 규칙 목록: 고정 18개 + 그 길 하이쿠 후보
const rulesOf = (gs, key) => [...YL_RULES.map(r => ({ rid: r.id, f: r.f, ko: r.ko })), ...gs.c.filter(c => c.key === key).map(c => ({ rid: c.id, f: ygRuleF(c.rule), ko: c.ko, hk: 1 })).filter(r => r.f)];
const ruleF = (gs, rid) => YL_RULE_BY[rid]?.f || ygRuleF(gs.c.find(c => c.id === rid)?.rule);
const hit = (f, x) => { try { return !!f(x || {}); } catch { return false; } };

// ── 무게 있는 비교 (코인 × 날 묶음 · 실전 무게 1 · 과거 공부 0.5)
const wOf = r => (r.bf ? YG.bfW : 1);
const DK = new WeakMap(), dayOf = r => { let k = DK.get(r); if (k == null) { k = `${r.m}|${kstDay(r.a)}`; DK.set(r, k); } return k; }; // 코인×날 열쇠 (다시 셀 때마다 날짜 글자를 안 만듦)
function wClu(rows) {
  const g = new Map();
  for (const r of rows) { const k = dayOf(r), x = g.get(k) || { s: 0, n: 0, w: 0 }; x.s += r.d; x.n++; x.w = Math.max(x.w, wOf(r)); g.set(k, x); }
  const a = [...g.values()].map(x => ({ x: x.s / x.n, w: x.w })), k = a.length, ne = a.reduce((s, c) => s + c.w, 0);
  if (!k || !(ne > 0)) return { k: 0, ne: 0, mean: null, v: null };
  const mean = a.reduce((s, c) => s + c.w * c.x, 0) / ne;
  return { k, ne, mean, v: k > 1 ? a.reduce((s, c) => s + c.w * (c.x - mean) ** 2, 0) / ne * k / (k - 1) : null };
}
const wMean = rows => { const W = rows.reduce((s, r) => s + wOf(r), 0); return W > 0 ? rows.reduce((s, r) => s + wOf(r) * r.d, 0) / W : null; };
// rows: [{ m, a, d, f, bf? }] · f: 규칙 → { nW(있을 때) · nWl(그중 실전) · nO · mW · mO · eff(줄인 차이) · t · h(두 절반) · ag(실전 있을 때 중 없을 때 평균보다 나쁜 수) · share }
export function ygEval(rows, f) {
  const W = [], O = [];
  for (const r of rows) (hit(f, r.f) ? W : O).push(r);
  const nW = W.length, nWl = W.filter(r => !r.bf).length, nO = O.length, share = nW + nO ? r2(nW / (nW + nO)) : 0;
  const out = { nW, nWl, nO, share, mW: r3(wMean(W)), mO: r3(wMean(O)), eff: null, t: null, h: null, ag: 0 };
  if (nW < 3 || nO < YG.minO) return out;
  const cW = wClu(W), cO = wClu(O), mO = wMean(O), neW = W.reduce((s, r) => s + wOf(r), 0);
  const diff = wMean(W) - mO; out.eff = r3(diff * neW / (neW + YG.prior));
  if (cW.k >= 2 && cO.k >= 2 && cW.v != null && cO.v != null) { const se = Math.sqrt(cW.v / cW.ne + cO.v / cO.ne); out.t = se > 0 ? r2((cW.mean - cO.mean) / se) : null; }
  const a = [...W].sort((p, q) => p.a - q.a), k = Math.floor(a.length / 2);
  out.h = [r3(wMean(a.slice(0, k)) - mO), r3(wMean(a.slice(k)) - mO)];
  out.ag = W.filter(r => !r.bf && r.d < mO).length; out.ug = W.filter(r => !r.bf && r.d > mO).length; // 🧭 v228.128 실전 있을 때 중 없을 때보다 좋은 수 (키우기)
  out.kW = cW.k; { const lw = wMean(W.filter(r => !r.bf)); out.lm = lw == null ? null : r3(lw - mO); } // 🔧 검사: 묶음 수 · 실전 있을 때 평균 − 없을 때 평균
  return out;
}
// 증거 → 배수 (proven: 🧮 심판을 넘은 예전 길 규칙 = ×0.5)
export function ygLevel(e, proven = false) {
  if (proven) return YG.kP;
  let k = 1;
  // 🔧 검사: 규칙 18개 × 길 여럿 = 여러 번 시험 → 우연 방지: 줄인 차이가 −0.05%p 보다 커야 · 코인×날 묶음 3개↑
  if (e && e.t != null && e.eff <= YG.eff1 && !(e.kW < YG.minK) && e.share <= YG.shareMax && e.nW >= YG.n1 && e.t <= YG.t1) k = YG.k1;
  if (k === YG.k1 && e.nW >= YG.n2 && e.t <= YG.t2 && e.h && e.h[0] < 0 && e.h[1] < 0) k = YG.k2;
  if (k < YG.k1 && (e.ag < YG.agree || e.lm >= 0 || e.lm === null)) k = YG.k1; // 과거 공부만으로는 ×0.85 까지 · 실전 4건↑ 같은 쪽 (실전 있을 때 평균도 없을 때보다 나빠야) 이어야 더
  return k;
}
// 🧭 v228.128 키우기 증거 (🧮 심판 전): 나쁜 쪽과 같은 엄격함 · 실전 평균도 좋은 쪽이어야
export const ygUpOk = e => !!(e && e.t != null && e.eff != null && e.eff >= YG.upEff && e.nW >= YG.upN && e.t >= YG.upT && !(e.kW < YG.minK) && e.share <= YG.shareMax && e.h && e.h[0] > 0 && e.h[1] > 0 && e.ug >= YG.upAg && e.lm > 0);
const keysOf = n => [n.L, n.G].filter(Boolean);
const rowsByKey = (notes, bf) => {
  const by = new Map(), add = (k, r) => { if (!by.has(k)) by.set(k, []); by.get(k).push(r); };
  for (const n of notes || []) if (!n.bf && !n.blk && num(n.d) && n.f) for (const k of keysOf(n)) add(k, n); // 🔧 실전: 판 뒤 30분을 안 기다림 (산 순간 숫자 · 결과 % 는 닫힐 때 이미 앎)
  for (const n of bf || []) if (num(n.d) && n.f) for (const k of keysOf(n)) add(k, n);
  return by;
};

// ── 다시 셈 (유진 거래가 닫힐 때마다 · gs 를 고침) → 바뀐 일 [{ id, from, to, ... }]
export function ygGrade(gs, st, notes, bf, now = Date.now(), { ref = refOk } = {}) {
  gs.g ||= {}; gs.c ||= []; gs.ev ||= [];
  const by = rowsByKey(notes, bf), want = [];
  for (const [key, rows] of by) {
    for (const R of rulesOf(gs, key)) {
      const id = `${key}:${R.rid}`, prev = gs.g[id], e = ygEval(rows, R.f);
      if (!prev && !(e.nW >= 3 && e.eff != null && (e.eff < 0 || (e.eff >= YG.upEff / 2 && e.nW >= YG.n1)))) continue; // 칸은 나쁜 쪽 + 🧭 뚜렷이 좋은 쪽만 만듦 (저장 작게)
      let g = prev || { id, key, rid: R.rid, ko: String(R.ko).slice(0, 24), k: 1, at: now };
      if (g.ph === 'rest' && now >= +g.until) { g.ph = ''; g.ka = 0; }
      const proven = st?.rules?.[id]?.ph === 'live';
      let k = g.ph === 'rest' ? 1 : ygLevel(e, proven);
      // 🧭 v228.128 키우기: 줄일 규칙이 아니고 좋은 쪽 증거가 뚜렷하면 🧮 심판에 물어 ×1.15
      if (k === 1 && !proven && g.ph !== 'rest' && ygUpOk(e)) {
        const W = rows.filter(n => hit(R.f, n.f));
        let ok = false; try { ok = !!ref(`yl:up:${key}:${R.rid}`, () => ({ t: e.t, df: Math.max(1, (e.kW || 2) - 1), n: e.nW, rows: W.map(n => ({ m: n.m, at: n.a, v: r3(n.d - e.mO) })) }), { ko: `🎯 유진 ⬆ ${String(R.ko).slice(0, 12)}`, now }); } catch { ok = false; }
        if (ok) k = YG.upK;
      }
      // 배수 뒤 실전이 앞보다 나쁘면 3일 쉼 (예전 되돌리기와 같은 셈)
      let why = '';
      if (!proven && g.k !== 1 && g.ka && g.ph !== 'rest') {
        const aft = rows.filter(n => !n.bf && (n.gk || []).includes(id) && n.a >= g.ka).slice(-YG.revN), bef = rows.filter(n => !n.bf && n.a < g.ka && hit(R.f, n.f)).slice(-YG.revB);
        why = ylWorse(aft, bef);
        if (why) k = 1;
      }
      want.push({ g, k, e, R, proven, why });
    }
  }
  // 실전 배수 상한 12 (센 것부터 · 증명된 예전 길 규칙은 예전 길 상한이 따로)
  const act = want.filter(w => w.k < 1 && !w.proven).sort((p, q) => (p.e.t ?? 0) - (q.e.t ?? 0));
  for (const w of act.slice(YG.maxAct)) { w.k = 1; w.cap = 1; }
  const up = want.filter(w => w.k > 1).sort((p, q) => (q.e.t ?? 0) - (p.e.t ?? 0)); // 🧭 키우기 상한 4 (센 것부터)
  for (const w of up.slice(YG.upMax)) { w.k = 1; w.cap = 1; }
  const ev = [];
  for (const { g, k, e, why, cap } of want) {
    const from = +g.k || 1;
    if (why) Object.assign(g, { ph: 'rest', until: now + YG.restMs, ka: 0 });
    if (k !== 1 && (from === 1 || (from < 1) !== (k < 1))) g.ka = now; // 배수를 처음 건 때 (줄이기 ↔ 키우기 바뀌어도 새로)
    if (k === 1) g.ka = 0;
    Object.assign(g, { k, n: e.nW, nl: e.nWl, t: e.t, eff: e.eff, ag: e.ag, mW: e.mW, mO: e.mO, ...(cap ? { cap: 1 } : { cap: 0 }) });
    gs.g[g.id] = g;
    if (k !== from) ev.push({ id: g.id, ko: g.ko, from, to: k, n: e.nW, nl: e.nWl, t: e.t, ...(why ? { why } : {}), at: now });
  }
  // 칸 정리 (배수 걸린 것 + 나쁜 쪽 상위만)
  const all = Object.values(gs.g).sort((p, q) => (p.k - q.k) || ((p.eff ?? 0) - (q.eff ?? 0)));
  for (const g of all.slice(YG.keep)) if (g.k === 1 && g.ph !== 'rest') delete gs.g[g.id];
  gs.at = now; gs.ev = [...gs.ev, ...ev].slice(-20);
  return ev;
}
// 살 때: 이 숫자에 걸린 배수 규칙 → { k(곱 · 바닥 0.5 · 🧭 키우기 ×1.15 하나까지), ids, up?(키우기 배수) } (같은 규칙이 길·묶음 둘 다 있으면 센 쪽 하나만 · 증명된 예전 길 규칙은 ylAct 몫)
export function ygK(gs, L, G, f, st = null) {
  const best = new Map(), ups = [];
  for (const g of Object.values(gs?.g || {})) {
    if (g.k === 1 || !(g.k > 0) || g.ph === 'rest' || (g.key !== L && g.key !== G)) continue;
    if (st?.rules?.[g.id]?.ph === 'live') continue;
    const fn = ruleF(gs, g.rid); if (!fn || !hit(fn, f)) continue;
    if (g.k > 1) { ups.push(g); continue; }
    const b = best.get(g.rid); if (!b || g.k < b.k || (g.k === b.k && g.key === G)) best.set(g.rid, g); // 같으면 묶음(G) 쪽
  }
  const xs = [...best.values()].sort((p, q) => p.k - q.k).slice(0, YG.stack), k = xs.reduce((p, g) => p * g.k, 1); // 🔧 검사: 비슷한 규칙끼리(고점 가까움·20봉 위·RSI 높음) 같은 증거를 여러 번 곱하지 않게 센 2개만
  const u = ups.filter(g => !best.has(g.rid)).sort((p, q) => (q.t ?? 0) - (p.t ?? 0) || (p.key === G ? -1 : 1))[0], up = u ? Math.min(YG.upK, u.k) : 1; // 🧭 키우기는 하나만 · ×1.15 위로 안 감
  const kd = Math.max(YG.floor, Math.round(k * 1000) / 1000);
  return { k: up > 1 ? Math.round(kd * up * 1000 + 1e-6) / 1000 : kd, ids: [...xs.map(g => g.id), ...(u ? [u.id] : [])], ...(up > 1 ? { up, dn: kd } : {}) }; // dn: 줄이기만 (겹침 상한 셈에 씀)
}
export const ygRuleOf = (gs, rid) => ruleF(gs, rid); // 🧭 복기가 씀
export const ygHit = hit;
// 배운 것 한 줄 (이 거래 숫자에 걸린 규칙 중 · 바뀐 것 먼저)
export function ygLineOf(ev, n, gs) {
  const mine = id => keysOf(n).some(k => id.startsWith(`${k}:`)) && hit(ruleF(gs, String(id).split(':').at(-1)), n.f);
  const e = (ev || []).filter(x => mine(x.id)).sort((p, q) => p.to - q.to)[0] || (ev || [])[0];
  if (e) return `'${e.ko}' ×${e.from} → ×${e.to} (근거 ${e.n}건 · 실전 ${e.nl} · t ${sg(e.t, 1)})${e.why ? ' · 실전이 나빠 3일 쉼' : ''}`;
  const g = Object.values(gs.g).filter(x => mine(x.id) && x.ph !== 'rest').sort((p, q) => p.k - q.k || (p.t ?? 0) - (q.t ?? 0))[0];
  return g ? `'${g.ko}' ×${g.k} 그대로 (근거 ${g.n}건 · 실전 ${g.nl} · t ${sg(g.t, 1)})` : '';
}
export function ygLine(id, gs = ygLoad()) { return gs.last && gs.last.id === id ? String(gs.last.line || '') : ''; }

// ── 닫힌 유진 거래마다 (ylOnClose 가 부름) → { ev, line }
export function ygOnClose(eng, n, now = Date.now(), o = {}) {
  if (quiet() || !n) return null;
  const gs = ygLoad(), ev = ygGrade(gs, ylLoad(), ylLog(), o.bf || ybNotes(), now);
  const loss = num(n.d) && n.d <= 0, line = ygLineOf(ev, n, gs);
  gs.last = { id: n.id, at: now, line };
  ygSave(gs);
  if (loss || ev.length) { try { eng?.log?.(`🧠 유진 배움 (${n.nm || n.m} ${sg(n.d)}%): ${line || '근거 쌓는 중'}${ev.length > 1 ? ` · 바뀐 규칙 ${ev.length}개` : ''}`); } catch { /* 말만 */ } }
  if (loss && (o.hk ?? true) && ylMode(eng?.cfg) !== 'off') { const p = ygHaiku(eng, n, now, o.hko || {}); p?.catch?.(() => {}); }
  return { ev, line };
}
// 다시 셈만 (과거 공부가 끝났을 때)
export function ygRecalc(now = Date.now()) { if (quiet()) return []; const gs = ygLoad(), ev = ygGrade(gs, ylLoad(), ylLog(), ybNotes(), now); ygSave(gs); return ev; }

// ── ③ 손절마다 하이쿠 규칙
export const YJR_SCHEMA = Object.freeze({ type: 'object', properties: { rule: { type: 'object', properties: { key: { type: 'string', enum: ['none', ...FK] }, op: { type: 'string', enum: ['>=', '<='] }, thr: { type: 'number' } }, required: ['key', 'op', 'thr'], additionalProperties: false }, why: { type: 'string' } }, required: ['rule', 'why'], additionalProperties: false });
export function ygCost(now = Date.now()) { try { return +load('aicost', {})?.[kstDay(now)]?.[YG.who] || 0; } catch { return 0; } }
export function ygHkNo(gs, n, now = Date.now(), cost = ygCost) {
  if (gs.hk.d !== kstDay(now)) Object.assign(gs.hk, { d: kstDay(now), n: 0 });
  if (gs.hk.ids.includes(n.id)) return '이 손절은 이미 물어봄';
  if (gs.hk.n >= YG.dayMax) return `오늘 ${YG.dayMax}번 다 씀`;
  if (cost(now) + YG.estKRW > YG.capKRW) return `오늘 ${YG.capKRW}원 다 씀`;
  return '';
}
const fTxt = f => FK.filter(k => num(f?.[k])).map(k => `${k}=${f[k]}`).join(' ');
export function ygHkPrompt(n, stops, gs) {
  const L = stops.slice(-8).map(x => `${x.m} ${x.G} ${sg(x.d)}% · ${fTxt(x.f)}`);
  const have = [...YL_RULES.map(r => r.ko), ...gs.c.filter(c => c.key === n.G).map(c => c.ko)].slice(0, 30).join(' / ');
  return {
    system: `당신은 빗썸 원화 코인 단타 앱의 🎯 유진(사는 쪽) 손절 복기 도우미입니다. 방금 난 손절 하나를 설명하는 '피할 규칙' 하나만 제안하세요. 규칙은 산 순간 숫자 하나의 문턱입니다: key 는 이 목록에서만 (${FK.join(', ')}), op 는 '>=' 또는 '<=', thr 는 숫자. 숫자 뜻: ${FK_HELP}. 이미 있는 규칙과 같으면 안 됩니다. 뚜렷한 규칙이 없으면 key 를 'none' 으로. why 는 짧은 한국어 (60자 안). 숫자를 지어내지 말고 JSON 으로만 답하세요.`,
    user: `방금 손절: ${n.m} ${n.G} ${sg(n.d)}% · 산 뒤 최고 ${sg(n.x)}% · ${fTxt(n.f)}\n\n최근 같은 쪽 손절:\n${L.join('\n') || '없음'}\n\n이미 있는 규칙: ${have}`,
  };
}
const parseJson = t => { if (t && typeof t === 'object') return t; const s = String(t ?? ''); const i = s.indexOf('{'), j = s.lastIndexOf('}'); if (i < 0 || j <= i) return null; try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; } };
// 너그럽게 읽기: { rule: {key,op,thr} | null, why } (op '>' '<' 도 받음 · key 'none'/null = 규칙 없음)
export function ygHkValid(j) {
  if (!j || typeof j !== 'object') return null;
  const why = typeof j.why === 'string' ? j.why.replace(/[<>\n\r]/g, ' ').trim().slice(0, 80) : '';
  const r = j.rule;
  if (r == null || r === 'none' || (typeof r === 'object' && (r.key == null || r.key === 'none'))) return { rule: null, why };
  if (typeof r !== 'object') return null;
  const op = { '>=': '>=', '>': '>=', '≥': '>=', '<=': '<=', '<': '<=', '≤': '<=' }[String(r.op).trim()], thr = typeof r.thr === 'string' ? parseFloat(r.thr) : +r.thr;
  if (!FK.includes(r.key) || !op || !fin(thr)) return null;
  return { rule: { key: r.key, op, thr: r3(thr) }, why };
}
export async function ygHkAsk(eng, p, noThink = false) {
  let r;
  try { r = await eng.llm.ask({ system: p.system, user: p.user, schema: YJR_SCHEMA, model: YL.model, effort: 'low', ...(noThink ? { noThink: true } : { think: 'adaptive' }), maxTokens: YG.maxTokens, who: YG.who, bill: YG.who, side: true, timeoutMs: YG.timeoutMs }); }
  catch (e) { const j = e?.text ? parseJson(e.text) : null; if (j) return j; throw e; }
  const j = r?.json && typeof r.json === 'object' ? r.json : parseJson(r?.text);
  if (!j) throw new Error('AI 응답을 읽지 못했습니다');
  return j;
}
// 하이쿠 규칙 검증 (과거 공부 + 실전 · 같은 셈) → { ok, dup, e, why }
export function ygHkCheck(gs, rule, key, notes, bf) {
  const f = ygRuleF(rule); if (!f) return { ok: false, why: '규칙 모양이 틀림' };
  const rows = rowsByKey(notes, bf).get(key) || [], e = ygEval(rows, f);
  const A = new Set(rows.filter(r => hit(f, r.f)));
  if (!A.size) return { ok: false, e, why: '걸리는 거래가 없음' };
  for (const R of rulesOf(gs, key)) {
    let both = 0, any = A.size; for (const r of rows) if (hit(R.f, r.f)) { if (A.has(r)) both++; else any++; }
    if (any > 0 && both / any >= YG.jac) return { ok: false, dup: R.ko, e, why: `있는 규칙 '${String(R.ko).slice(0, 16)}' 과 같음` };
  }
  const ok = e.nW >= YG.hkN && e.t != null && e.t <= YG.hkT && e.h && e.h[0] < 0 && e.h[1] < 0 && e.share <= YG.shareMax;
  return { ok, e, why: ok ? '' : e.nW < YG.hkN ? `있을 때 ${e.nW}건 < ${YG.hkN}` : `t ${sg(e.t, 1)}${e.h && !(e.h[0] < 0 && e.h[1] < 0) ? ' · 두 절반이 갈림' : ''}` };
}
export async function ygHaiku(eng, n, now = Date.now(), { ask = ygHkAsk, cost = ygCost, bf = null } = {}) {
  if (quiet() || !eng?.llm?.ready || !n || !(num(n.d) && n.d <= 0) || !n.G) return null;
  const gs0 = ygLoad(), no = ygHkNo(gs0, n, now, cost);
  if (no) { ygSave(gs0); return { skip: no }; }
  gs0.hk.n++; gs0.hk.ids = [...gs0.hk.ids, n.id].slice(-40); ygSave(gs0); // 손절 하나에 한 번 (먼저 적음)
  const stops = ylLog().filter(x => x.G === n.G && x.id !== n.id && STOP_W.has(x.w));
  const p = ygHkPrompt(n, stops, gs0);
  let v = null, err = '';
  try { v = ygHkValid(await ask(eng, p, false)); } catch (e) { err = String(e?.message || e).slice(0, 40); }
  if (!v && cost(now) + YG.estKRW <= YG.capKRW) { try { v = ygHkValid(await ask(eng, p, true)); } catch (e) { err = String(e?.message || e).slice(0, 40); } } // 생각 끄고 한 번 더
  const gs = ygLoad(); let txt, ok = false, cand = null;
  if (!v) txt = `하이쿠 답 못 읽음${err ? ` (${err})` : ''}`;
  else if (!v.rule) txt = `하이쿠: 뚜렷한 규칙 없음${v.why ? ` (${v.why})` : ''}`;
  else {
    const ko = ygRuleKo(v.rule), c = ygHkCheck(gs, v.rule, n.G, ylLog(), bf || ybNotes());
    const nums = c.e ? `근거 ${c.e.nW}건 · t ${sg(c.e.t, 1)}` : '';
    if (c.ok) {
      gs.hk.seq++; cand = { id: `hk${gs.hk.seq}`, key: n.G, rule: v.rule, ko, at: now, why: v.why };
      gs.c = [...gs.c, cand].slice(-YG.hkMax); ok = true;
      txt = `하이쿠 제안 '${ko}' → 후보 통과 (${nums}) · ×1 에서 증거만큼`;
    } else txt = `하이쿠 제안 '${ko}' → 과거 검증 탈락 (${c.why}${nums && !c.why.startsWith('t ') ? ` · ${nums}` : ''})`;
  }
  gs.hk.log = [...gs.hk.log, { at: now, id: n.id, nm: n.nm || n.m, t: txt.slice(0, 120), ok: ok ? 1 : 0 }].slice(-YG.logKeep);
  if (gs.last?.id === n.id) gs.last.line = [gs.last.line, txt].filter(Boolean).join(' · ').slice(0, 220);
  if (cand) ygGrade(gs, ylLoad(), ylLog(), bf || ybNotes(), now);
  ygSave(gs);
  try { yrHkPatch(n.id, txt); } catch { /* 🧭 v228.128 마지막 복기 '다음엔' 줄 (패턴 없음이었으면 하이쿠 판정으로) */ }
  try { eng.log?.(`🧠 유진 배움: ${txt}`); } catch { /* 말만 */ }
  try { eng.ui?.say?.('DESK', `🧠 ${txt}`.slice(0, 160)); } catch { /* 말만 */ }
  return { ok, txt, cand };
}

// ── 화면 (서버 → 폰 · 작게): r [[id, k, n, nl, t, ko, ph]] · hk [at, 글]
export function ygView(gs = ygLoad()) {
  const r = Object.values(gs.g).filter(g => g.k !== 1 || g.ph === 'rest' || ((g.n || 0) >= YG.n1 && !(g.eff > 0))).sort((p, q) => (p.k - q.k) || ((p.t ?? 0) - (q.t ?? 0))).slice(0, 10)
    .map(g => [g.id, g.k, g.n || 0, g.nl || 0, g.t ?? null, String(g.ko || '').slice(0, 22), g.ph === 'rest' ? 'R' : g.cap ? 'C' : '']);
  const h = gs.hk.log.at(-1);
  return { r, hk: h ? [h.at, h.t] : null, c: gs.c.length };
}
