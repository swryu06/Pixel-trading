// 💸 v175 비용 문턱 자동 학습 (코드 · AI 0원 · ⚙ feeLearn 자동/그림자/끔)
//  지금: 목표 − 왕복 비용 < 0.1% 면 안 삼 (engine.js feeGate). 거래가 적은 코인일수록 비용이 크고 덜 남을 수 있어,
//  거래 규모(24시간 거래대금)를 대형 · 중형 · 소형으로 나눠 문턱을 기록으로 배움.
//  점수판(TEAM) 줄마다 남는 몫(net = 시완 계획 목표 tp − 왕복 비용 rt)과 규모(v24 · 억원)로 칸을 만듦:
//   문턱 후보 th (0.15 · 0.2 · 0.25 · 0.3 · 0.4) 마다 '0.1 ≤ net < th'(막힐 줄) · 'net ≥ th'(남는 줄)
//  올리기 (올리기만 · 0.1 아래로는 절대 안 감): 막힐 줄이 + 아님이 증명 (8일↑ · 20묶음↑ · 날짜 평균 < 0 · t ≤ −기준 · 앞뒤 절반 모두 −)
//   + 남는 줄이 같은 날 막힐 줄보다 확실히 나음 (🔧 v178: 날짜 짝 t ≥ 기준) → 그런 th 중 가장 작은 것 · 2번 연속이면 그 문턱으로
//  되돌리기 (빨리 닫기): 올린 뒤 새 날짜(최근 20일) 8일↑에서 막은 칸(0.1~문턱)이 + 면 2번 연속 → 0.1 로
//  ※ 회의 전 코드 점검(preVeto)은 늘 0.1 그대로 (막은 칸 후보도 회의·점수판에 남아 계속 채점 → 되돌릴 증거가 끊기지 않음) · 매수 직전만 배운 문턱
import { load, save } from './store.js';
import { rollRows, liveRows, poolC, pairOf, barCrit, kstDay, pk, halves, BAR } from './proof175.js';
import { tCrit } from './numbers.js';
// 문턱 후보 5개를 같이 보므로 유의수준 ÷ 5 (기본 기준보다 늘 같거나 엄격)
export const flCrit = B => Math.max(barCrit(B), (B >= 2 ? tCrit(BAR.p / FL_THS_N, B - 1) : null) ?? 99);

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export const FL = { base: 0.1, ths: [0.15, 0.2, 0.25, 0.3, 0.4], minDays: 8, minN: 20, looks: 2, big: 300, mid: 30 };
const FL_THS_N = FL.ths.length;
export const FL_KEY = 'feeLearn175';
export const FL_CV = 2; // 칸 규칙 버전 (2: BUY 줄만)
export const FL_MODES = ['auto', 'shadow', 'off'];
export const flMode = cfg => (FL_MODES.includes(cfg?.feeLearn) ? cfg.feeLearn : 'auto');
export const TIERS = ['big', 'mid', 'small'];
export const TIER_KO = { big: `대형 (하루 ${FL.big}억↑)`, mid: `중형 (${FL.mid}~${FL.big}억)`, small: `소형 (${FL.mid}억 미만)` };
export const tierOf = v24 => (!fin(+v24) || v24 == null ? null : +v24 >= FL.big ? 'big' : +v24 >= FL.mid ? 'mid' : 'small');
const k100 = th => Math.round(th * 100);
// 점수판 줄 → 칸 · 살 수 있었던 줄(기준을 넘은 BUY 줄)만 (기준 아래 관망·회피 줄은 원래 안 사므로 문턱 증거에서 뺌 → 낮은 점수 줄의 손해로 문턱이 오르지 않게)
export function flCells(p) {
  if (p?.verdict !== 'BUY') return [];
  const T = tierOf(p?.v24), tp = +p?.tp, rt = +p?.rt;
  if (!T || !fin(tp) || !fin(rt) || p?.tp == null || p?.rt == null) return [];
  const net = tp - rt;
  if (net < FL.base) return [];
  return FL.ths.map(th => `${T}_${net < th ? 'b' : 'a'}${k100(th)}`);
}
// 한 규모의 검사 (순수) → { th(올릴 문턱 · 없으면 null), rows }
export function tierTest(days, T, from = null) {
  const rows = [];
  let th = null;
  for (const t of FL.ths) {
    const B = poolC(days, [`${T}_b${k100(t)}`], from), A = poolC(days, [`${T}_a${k100(t)}`], from), vs = pairOf(A, B);
    const enough = B.B >= FL.minDays && B.n >= FL.minN, crit = rnd(flCrit(B.B), 2);
    const [h1, h2] = halves(B);
    const neg = enough && B.mean < 0 && B.t != null && B.t <= -crit && h1 < 0 && h2 < 0; // 앞뒤 절반 모두 −
    // 🔧 v178: 남는 줄이 같은 날 막힐 줄보다 확실히 나아야 함 (날짜 짝 8일↑ · 평균 > 0 · t ≥ 기준) → 시장 전체가 지는 날들(둘 다 손해)엔 문턱이 안 오름 (비용 효과만 봄)
    const critV = rnd(barCrit(vs.B), 2), notWorse = A.n > 0 && vs.B >= FL.minDays && vs.mean > 0 && vs.t != null && vs.t >= critV;
    rows.push({ th: t, B: pk(B), A: pk(A), vs: vs.mean, vsB: vs.B, vsT: vs.t, crit, critV, ok: neg && notWorse });
    if (th == null && neg && notWorse) th = t;
  }
  return { th, rows };
}
export const flState = () => { try { const s = load(FL_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 하루 한 번 (새로 닫힌 날이 있을 때만) → 바뀐 것 [{ tier, from, to, kind }]
export function flTick(cfg, list, now = Date.now()) {
  const mode = flMode(cfg); if (mode === 'off') return { changes: [], st: flState() };
  const st = flState();
  if (st.cv !== FL_CV) { st.days = []; st.last = null; st.seen = null; st.cv = FL_CV; } // 칸 규칙이 바뀌면 하루 요약을 다시 만듦 (문턱은 그대로)
  const R = rollRows(list, st.days, st.last, now, flCells), changes = [];
  st.days = R.days; st.last = R.last;
  const ld = R.days.at(-1)?.d;
  st.t ||= {};
  if (ld && (!st.seen || ld > st.seen)) {
    st.seen = ld;
    for (const T of TIERS) {
      const s = { th: FL.base, up: 0, cand: null, dn: 0, from: null, ...(st.t[T] || {}) };
      const all = tierTest(R.days, T, s.back || null); // 되돌린 뒤엔 그 뒤 새 날짜만 (예전 손해 날짜로 바로 다시 올리지 않게)
      s.chk = { day: kstDay(now), th: all.th };
      // 올리기: 지금보다 높은 문턱이 증명 · 같은 문턱(또는 더 높은)으로 2번 연속
      if (all.th != null && all.th > s.th + 1e-9) { s.up = s.cand != null && all.th >= s.cand - 1e-9 ? s.up + 1 : 1; s.cand = s.up > 1 ? Math.min(s.cand, all.th) : all.th; }
      else { s.up = 0; s.cand = null; }
      if (s.up >= FL.looks) { changes.push({ tier: T, from: s.th, to: s.cand, kind: 'raise' }); s.th = s.cand; s.up = 0; s.cand = null; s.from = ld; s.dn = 0; }
      else if (s.th > FL.base + 1e-9) {
        // 되돌리기: 올린 뒤 새 날짜에서 막은 칸(0.1 ~ 지금 문턱)이 +
        const B = poolC(R.days.filter(x => !s.from || x.d > s.from).slice(-20), [`${T}_b${k100(s.th)}`]), enough = B.B >= FL.minDays && B.n >= FL.minN;
        s.dn = enough && B.mean > 0 ? s.dn + 1 : 0;
        s.chk.back = { B: B.B, n: B.n, m: B.mean };
        if (s.dn >= FL.looks) { changes.push({ tier: T, from: s.th, to: FL.base, kind: 'back' }); s.th = FL.base; s.dn = 0; s.from = ld; s.back = ld; s.up = 0; s.cand = null; }
      }
      st.t[T] = s;
    }
    if (changes.length) st.hist = [...changes.map(c => ({ at: now, day: kstDay(now), mode, ...c })), ...(st.hist || [])].slice(0, 30);
  }
  save(FL_KEY, st);
  return { changes: changes.map(c => ({ ...c, mode })), st };
}
// 매수 직전 문턱 (⚙ 자동일 때만 배운 값 · 아니면 0.1) · 0.1 아래로는 절대 안 감
export function feeMin(cfg, v24KRW, st = flState()) {
  if (flMode(cfg) !== 'auto') return FL.base;
  const T = tierOf(fin(+v24KRW) ? +v24KRW / 1e8 : null), th = T ? +st?.t?.[T]?.th : NaN;
  return fin(th) && th > FL.base ? th : FL.base;
}
export const flText = c => `💸 ${TIER_KO[c.tier]} 비용 문턱 ${c.from}% → ${c.to}%${c.kind === 'raise' ? ' (남는 몫이 작은 후보가 여러 날 확실히 손해)' : ' (막은 후보가 새 날짜로 + 라 되돌림)'}`;
export { liveRows };
