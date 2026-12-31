// 🔬 v201 수빈 전략 연구 (실장 수빈이 맡음 · 하루 한 번 밤 · AI 1번 · 나머지 코드)
//  ① 밤(한국 01시쯤 · 그 뒤 첫 한가한 때) 하루 한 번: 최근 24시간 놓친 급등 · 손절된 거래 · 잘된 거래의 차트 특징(코드 계산) → 수빈이
//     규칙 후보 최대 5개를 '엄격한 JSON 규칙'으로만 냄 (아래 FEAT 특징 · OPS 비교만 · 코드 실행 없음 · 범위 밖·모르는 이름이면 버림)
//  ② 후보마다 코드 시험: 받아 둔 5분봉 90일(📐 자리 시험과 같은 엔진: 다음 봉 시가 · 같은 손절·목표·20분 점검·60분 · 비용 · 기준선 · 줄여 보기)
//     🔧 검사: 수빈이 본 최근 48시간은 시험에서 뺌 (같은 자료로 두 번 안 봄)
//     → 코인 5개·100번↑ · 살 규칙: 기대 수익 ≥ 매수 강도 문턱 + 기준선과 차이 > z × 차이 표준오차 (z ≥ 2 · 그날 후보 수만큼 본페로니 · 4시간 묶음 SE)
//       피할 규칙: 기준선보다 같은 만큼 나쁨 + 음수
//  ③ 합격 → 그림자: 스캔마다 '샀다면/피했다면'만 적고 60분 뒤 같은 매도 규칙으로 채점 (돈 0 · AI 0)
//     🔧 같은 때 다른 코인 '아무 때나 샀다면' 기준선 줄도 적음 → 그림자는 기준선보다 나은 만큼(초과)으로만 판단 (시장 전체 오름은 안 셈)
//     🔧 후보에서 빠진 코인도 받아 둔 차트로 채점 · 그래도 못 하면 '채점 못 함'으로 세서 보여 줌
//  ④ 초과 줄 30개가 차면 딱 한 번 판정: 평균 초과 > 2 × 1시간 묶음 SE (+ 살 규칙은 평균 손익도 +) → 채택 · 아니면 은퇴 (중간에 엿보지 않음)
//     채택: 📐 자리 'rs:<n>' (살 규칙) · 감점 자리(피할 규칙)로 다른 자리처럼 씀
//     최근 30줄 초과(살 규칙은 손익도)가 반대로 가면 자동 은퇴 · 동시에 최대 12개 · 비슷한 규칙은 하나만
//  대표님께 드리는 제안은 예전처럼 글로만 (이건 코드가 증명하는 자동 시험 · 손절·매도 규칙은 안 건드림)
//  ⚙ research: 'on'(기본) | 'off'
import { load, save } from './store.js';
import { colsOf, prep, planOf, exitOpt, resistAt, partOf, SU, SU_KO, stopCapOf, capOf, suOn } from './setups.js';
import { exitWhy } from './analog.js';
import { SCALP } from './sim.js';
import { REVIEW_MODEL } from './review.js';
import { NG_RULE } from './numground.js'; // 📏 v206 수치 근거만 (고정 지시문 한 줄)
import { isCreditErr } from './llm.js';
import { bsKnobs } from './buystr.js';
import { costByAgent } from './journal.js';
import { costOf } from './slippage.js'; // 🔬 v200 비용 한 곳
import { aiSideOut } from './risk.js'; // 🔧 v199 곁 일 몫 (연구는 곁 일)
import { rbBlocked, rbChip } from './robust.js'; // 🧪 v207 운 거르기

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3), r4 = x => +(+x).toFixed(4);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();

// 🔬 v200·v201 합침: 연구 시험 비용 = 전체 배운 슬리피지 (지금 호가 안 봄) · 못 구하면 설정값
export const rsCost = (cfg = {}) => { const rt0 = ((cfg.feePct ?? 0.04) + (cfg.slippagePct ?? 0.05)) * 2; try { const v = costOf('', { ...cfg, feePct: cfg.feePct ?? 0.04, slippagePct: cfg.slippagePct ?? 0.05 }, { book: false }); return Number.isFinite(v) && v > 0 ? v : rt0; } catch { return rt0; } };
export const RS = Object.freeze({
  key: 'rsRules', dayKey: 'rsDay', who: 'CHIEF_RS', hour: 1, maxCand: 5, maxCond: 4, maxActive: 12, keepOld: 20,
  shadowN: 30, lastN: 30, keepSh: 80, keepPd: 40, pendH: 6, capKRW: 300, maxTokens: 2500, tries: 2, retryMin: 30,
  coins: 30, sameK: 0.1, samples: 6, tickSec: 60,
  holdH: 48, alpha: 0.0228, zMin: 2, zSh: 2, gBt: 240, gSh: 60, baseWin: 60, baseMin: 3, xWaitH: 2, keepBase: 600, keepBpd: 120, sweepMin: 10, tailBars: 700, staleMin: 10,
});

// ── 특징 (봉 i 값은 0..i 봉만 씀 · setups prep 의 지표 그대로) ─────────────────────
export const FEAT = Object.freeze({
  rsi14: { ko: 'RSI(14)', lo: 0, hi: 100 },
  rsiW: { ko: '와일더 RSI', lo: 0, hi: 100 },
  srsiK: { ko: '스토캐스틱 RSI', lo: 0, hi: 100 },
  vol5x: { ko: '거래대금(평소 대비 배)', lo: 0, hi: 50 },
  atrPct: { ko: 'ATR %', lo: 0, hi: 20 },
  bbw: { ko: '볼린저 폭 %', lo: 0, hi: 50 },
  e20D: { ko: 'EMA20 거리(ATR)', lo: -10, hi: 10 },
  vwD: { ko: 'VWAP 거리(ATR)', lo: -10, hi: 10 },
  hiD: { ko: '4시간 고점까지(ATR)', lo: 0, hi: 30 },
  ret15: { ko: '15분 수익 %', lo: -30, hi: 30 },
  ret60: { ko: '1시간 수익 %', lo: -50, hi: 50 },
  ret4h: { ko: '4시간 수익 %', lo: -80, hi: 80 },
  body: { ko: '봉 몸통 비율', lo: -1, hi: 1 },
  upWick: { ko: '윗꼬리 비율', lo: 0, hi: 1 },
  ema20up: { ko: 'EMA20 오름', lo: 0, hi: 1, int: true },
  trend: { ko: 'EMA20>EMA50', lo: 0, hi: 1, int: true },
  h1: { ko: '1시간 방향', lo: -1, hi: 1, int: true },
  h4: { ko: '4시간 방향', lo: -1, hi: 1, int: true },
  stUp: { ko: '슈퍼트렌드 위', lo: 0, hi: 1, int: true },
  macdUp: { ko: 'MACD 히스토그램 +', lo: 0, hi: 1, int: true },
  hourK: { ko: '한국 시각(시)', lo: 0, hi: 23, int: true },
});
export const FEAT_KEYS = Object.freeze(Object.keys(FEAT));
export const OPS = Object.freeze(['>=', '<=', '>', '<', '==', 'between']);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const num = x => (fin(x) ? x : null);

export function featAt(S, I, i) {
  if (!S || !I || !(i >= 48) || i >= S.n) return null;
  const { o, h, l, c, v, t } = S, A = I.atr[i], rng = h[i] - l[i];
  if (!(A > 0) || !(c[i] > 0)) return null;
  let hh = -Infinity; for (let k = i - 48; k < i; k++) if (h[k] > hh) hh = h[k];
  const hist = I.x?.mhist?.[i], st = I.x?.stUp?.[i];
  return {
    rsi14: num(I.rsi[i]), rsiW: num(I.x?.rsiW?.[i]), srsiK: fin(I.x?.srK?.[i]) ? I.x.srK[i] * 100 : null,
    vol5x: I.va[i] > 0 ? v[i] / I.va[i] : null, atrPct: A / c[i] * 100, bbw: num(I.bw[i]),
    e20D: (c[i] - I.e20[i]) / A, vwD: fin(I.vw[i]) ? (c[i] - I.vw[i]) / A : null, hiD: fin(hh) ? Math.max(0, (hh - c[i]) / A) : null,
    ret15: (c[i] / c[i - 3] - 1) * 100, ret60: (c[i] / c[i - 12] - 1) * 100, ret4h: (c[i] / c[i - 48] - 1) * 100,
    body: rng > 0 ? (c[i] - o[i]) / rng : 0, upWick: rng > 0 ? (h[i] - Math.max(o[i], c[i])) / rng : 0,
    ema20up: I.e20[i] > I.e20[i - 6] ? 1 : 0, trend: I.e20[i] > I.e50[i] ? 1 : 0, h1: I.h1[i], h4: I.h4[i],
    stUp: st === 1 ? 1 : st === 0 ? 0 : null, macdUp: fin(hist) ? (hist > 0 ? 1 : 0) : null,
    hourK: Math.floor((((t[i] + (S.u || 5) + 540) % 1440) + 1440) % 1440 / 60),
  };
}

// ── 규칙 검사 (엄격: 모르는 이름·비교·칸 · 범위 밖 · 늘 참인 조건 · 같은 특징 두 번이면 버림) ──
export function validRule(x) {
  const no = why => ({ ok: false, why });
  if (!x || typeof x !== 'object' || Array.isArray(x)) return no('모양');
  for (const k of Object.keys(x)) if (!['all', 'side', 'why'].includes(k)) return no(`모르는 칸 ${String(k).slice(0, 12)}`);
  if (!['buy', 'avoid'].includes(x.side)) return no('side');
  if (!Array.isArray(x.all) || !x.all.length || x.all.length > RS.maxCond) return no('조건 수');
  const seen = new Set(), all = [];
  for (const c of x.all) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return no('조건 모양');
    for (const k of Object.keys(c)) if (!['f', 'op', 'a', 'b'].includes(k)) return no(`모르는 칸 ${String(k).slice(0, 12)}`);
    if (typeof c.f !== 'string' || !has(FEAT, c.f)) return no(`모르는 특징 ${String(c.f).slice(0, 16)}`);
    if (typeof c.op !== 'string' || !OPS.includes(c.op)) return no(`모르는 비교 ${String(c.op).slice(0, 8)}`);
    if (seen.has(c.f)) return no('같은 특징 두 번'); seen.add(c.f);
    const F = FEAT[c.f], a = c.a, b = c.b;
    if (typeof a !== 'number' || !fin(a) || a < F.lo || a > F.hi) return no(`범위 밖 ${c.f}`);
    if (c.op === '==') { if (!F.int || !Number.isInteger(a)) return no('== 는 정수 특징만'); }
    if (c.op === 'between') { if (typeof b !== 'number' || !fin(b) || b < F.lo || b > F.hi || !(a < b)) return no(`범위 밖 ${c.f}`); if (a <= F.lo && b >= F.hi) return no('늘 참'); }
    if ((c.op === '>=' && a <= F.lo) || (c.op === '<=' && a >= F.hi) || (c.op === '>' && a >= F.hi) || (c.op === '<' && a <= F.lo)) return no(c.op === '>' || c.op === '<' ? '늘 거짓' : '늘 참');
    all.push({ f: c.f, op: c.op, a: r4(a), ...(c.op === 'between' ? { b: r4(b) } : {}) });
  }
  all.sort((p, q) => (p.f < q.f ? -1 : p.f > q.f ? 1 : 0));
  return { ok: true, rule: { all, side: x.side, why: String(x.why ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) } };
}
export function match(rule, fv) {
  if (!rule?.all?.length || !fv) return false;
  for (const c of rule.all) {
    const v = fv[c.f]; if (!fin(v)) return false;
    const ok = c.op === '>=' ? v >= c.a : c.op === '<=' ? v <= c.a : c.op === '>' ? v > c.a : c.op === '<' ? v < c.a : c.op === '==' ? v === c.a : c.op === 'between' ? v >= c.a && v <= c.b : false;
    if (!ok) return false;
  }
  return true;
}
// 비슷한 규칙: 같은 쪽 · 같은 특징·비교 · 숫자가 범위의 10% 안
export function similar(p, q) {
  if (!p || !q || p.side !== q.side || p.all.length !== q.all.length) return false;
  return p.all.every((c, k) => { const d = q.all[k], w = (FEAT[c.f].hi - FEAT[c.f].lo) * RS.sameK; return d && d.f === c.f && d.op === c.op && Math.abs(d.a - c.a) <= w && Math.abs((d.b ?? 0) - (c.b ?? 0)) <= w; });
}
const condKo = c => {
  const F = FEAT[c.f];
  if (c.op === '==') {
    if (c.f === 'h1' || c.f === 'h4') return `${F.ko} ${c.a > 0 ? '오름' : c.a < 0 ? '내림' : '옆'}`;
    if (c.f === 'hourK') return `${c.a}시`;
    return c.a ? F.ko : `${F.ko} 아님`;
  }
  return c.op === 'between' ? `${F.ko} ${c.a}~${c.b}` : `${F.ko} ${c.op === '>=' ? `${c.a}↑` : c.op === '<=' ? `${c.a}↓` : `${c.op} ${c.a}`}`;
};
export const ruleKo = r => `${r.all.map(condKo).join(' · ')} → ${r.side === 'buy' ? '🟢 살 자리' : '⛔ 피할 자리'}`;

// ── 거래 하나 (📐 기준선과 같은 계획: 신호 봉 종가 − 1.5 ATR 무효선 · 다음 봉 시가 · 같은 매도 규칙 · 비용) ──
export function tradeAt(S, I, i, { rt = SU.rt0, cap = SU.maxLoss, buyCap = cap, cc = true, beR = 1 } = {}) {
  const u = S.u || 5, mb = Math.max(1, Math.round(SCALP.maxMin / u)), A = I.atr[i];
  if (!(A > 0) || i + mb >= S.n || S.t[i + mb] - S.t[i] > mb * u) return null;
  const ent = S.o[i + 1], bs = S.c[i] - 1.5 * A; if (!(ent > bs) || !(bs > 0)) return null;
  const p = planOf(ent, { stop: bs, target: null }, resistAt(S, I, i), A / S.c[i] * 100, rt, cap, buyCap);
  if (p.far) return null;
  const bars = []; for (let j = i + 1; j <= i + mb; j++) bars.push({ open: S.o[j], high: S.h[j], low: S.l[j], close: S.c[j] });
  const xo = exitOpt(p.stopPct, rt, cap, cc, beR), w = exitWhy(ent, bars, p.stopPct, p.targetPct, { bm: u, rt, ...xo, ...(xo.cc ? { cc: { hard: ent * (1 - xo.cc.hard / 100) } } : {}) });
  return fin(w.r) ? { net: w.r - rt, why: w.why, min: w.min, p } : null;
}

// ── 시험 (코인 하나씩 더함 · 기준선은 setups 와 같이 60분마다 아무 봉) ───────────
//  endT: 이 시각(분) 전에 끝나는 거래만 (🔧 수빈이 본 날은 빼고 시험) · g: 4시간 묶음 { 묶음: [n, 합] } (같은 때 여러 코인은 서로 닮음 → 묶음 SE)
const acc0 = () => ({ n: 0, sum: 0, sq: 0, w: 0, coins: 0, g: {} });
const addTo = (x, net, t, gm) => { x.n++; x.sum += net; x.sq += net * net; if (net > 0) x.w++; const k = Math.floor(t / gm), c = (x.g[k] ||= [0, 0]); c[0]++; c[1] += net; };
export const btInit = rules => ({ rules, r: rules.map(acc0), b: { ...acc0(), w: undefined } });
export async function btCoin(acc, S, { pause = null, every = SU.chunk, stop = () => false, endT = null, ...o } = {}) {
  const u = S?.u || 5, mb = Math.max(1, Math.round(SCALP.maxMin / u));
  if (!S?.n || S.n < SU.warm + mb + 10) return acc;
  const I = prep(S), next = acc.rules.map(() => 0), got = acc.rules.map(() => false);
  for (let i = SU.warm; i < S.n - 1 - mb; i++) {
    if (pause && every && i % every === 0) { await pause(); if (stop()) return acc; }
    if (fin(endT) && S.t[i + mb] + u > endT) break;
    const base = (i - SU.warm) % mb === 0;
    let fv = null;
    for (let k = 0; k < acc.rules.length; k++) {
      if (next[k] > i) continue;
      fv ||= featAt(S, I, i); if (!fv) break;
      if (!match(acc.rules[k], fv)) continue;
      const tr = tradeAt(S, I, i, o); if (!tr) continue;
      addTo(acc.r[k], tr.net, S.t[i + 1], RS.gBt); got[k] = true; next[k] = i + mb;
    }
    if (base) { const tr = tradeAt(S, I, i, { ...o, cap: 99, buyCap: 99 }); if (tr) addTo(acc.b, tr.net, S.t[i + 1], RS.gBt); }
  }
  got.forEach((g, k) => { if (g) acc.r[k].coins++; });
  return acc;
}
const shr = (sum, n) => (sum + SU.kAll * SU.prior) / (n + SU.kAll);
// 표준오차: 보통 SE 와 묶음 SE 중 큰 것 (g 없으면 보통만)
export function seOf(x) {
  const n = x?.n; if (!(n > 1)) return null;
  const m = x.sum / n, iid = Math.sqrt(Math.max(0, x.sq / n - m * m) / n), gs = x.g ? Object.values(x.g) : [];
  if (gs.length < 2) return iid;
  const v = gs.reduce((a, [k, sm]) => a + (sm - k * m) ** 2, 0) * gs.length / (gs.length - 1);
  return Math.max(iid, Math.sqrt(v) / n);
}
// 한쪽 문턱 z: max(2, 정규분포 위 α/k) · k = 그날 시험한 후보 수 (본페로니)
export function zOf(k = 1) {
  const p = RS.alpha / Math.max(1, k), t = Math.sqrt(-2 * Math.log(p));
  const z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
  return r3(Math.max(RS.zMin, z));
}
// 판정: floor = 매수 강도 기대 문턱 · k = 그날 후보 수
export function btJudge(x, b, side, floor = SU.margin, k = 1) {
  const n = x.n, m = n ? x.sum / n : null, se = seOf(x), seB = seOf(b) ?? 0, seD = se == null ? null : Math.sqrt(se * se + seB * seB), z = zOf(k);
  const s = shr(x.sum, n), bm = shr(b.sum, b.n), edge = s - bm, ev = Math.min(s, edge), trusted = x.coins >= SU.minCoins && n >= SU.minAll;
  const pass = trusted && seD != null && (side === 'buy' ? ev >= floor - 1e-9 && edge > z * seD : -edge > z * seD && s < 0);
  return { n, coins: x.coins, w: n ? Math.round(x.w / n * 100) : null, m: m == null ? null : r3(m), se: se == null ? null : r3(se), seD: seD == null ? null : r3(seD), z, shr: r3(s), bm: r3(bm), edge: r3(edge), ev: r3(ev), trusted, pass, ...(side === 'avoid' ? { pen: r3(clamp(bm - s, 0.05, 0.5)) } : {}) };
}
export const btDone = (acc, floor) => acc.rules.map((r, k) => btJudge(acc.r[k], acc.b, r.side, floor, acc.rules.length));

// ── 저장 ────────────────────────────────────────────────────────────────────
export function rsState() {
  try { const s = load(RS.key, null); if (s && typeof s === 'object' && Array.isArray(s.list)) { s.n ||= 0; s.hist ||= []; s.log ||= []; reg(s); return s; } } catch { /* 새로 */ }
  return { n: 0, list: [], hist: [], log: [] };
}
// 📐 자리 이름 등록 (SU_KO 에 'rs:<n>' → 글 · 다른 자리처럼 화면·로그에 보임)
function reg(s) { for (const r of s.list || []) if (r?.id && !SU_KO[r.id]) { try { SU_KO[r.id] = `🔬 수빈 #${r.n}`; } catch { /* 얼린 표 */ } } }
export function rsSave(s) {
  const act = s.list.filter(r => ['shadow', 'proven'].includes(r.stage)), old = s.list.filter(r => !['shadow', 'proven'].includes(r.stage)).sort((a, b) => (b.done || b.at || 0) - (a.done || a.at || 0)).slice(0, RS.keepOld);
  s.list = [...act, ...old]; s.hist = (s.hist || []).slice(0, 30); s.log = (s.log || []).slice(0, 14);
  save(RS.key, s); reg(s); return s;
}
export const rsActive = (s = rsState()) => s.list.filter(r => r.stage === 'shadow' || r.stage === 'proven');
const avgSe = xs => { const n = xs.length; if (!n) return { n: 0, m: null, se: null }; const m = xs.reduce((a, x) => a + x, 0) / n, v = xs.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, n - 1); return { n, m, se: Math.sqrt(v / n) }; };
// 1시간 묶음 SE (같은 시간 여러 코인 줄은 서로 닮음) · 보통 SE 보다 작게는 안 씀
export function cse(rows, f = z => z.x) {
  const xs = rows.map(f), a = avgSe(xs); if (a.n < 2) return a;
  const g = {}; rows.forEach((z, k) => { const c = (g[Math.floor(z.t / RS.gSh)] ||= [0, 0]); c[0]++; c[1] += xs[k] - a.m; });
  const gs = Object.values(g); if (gs.length < 2) return a;
  const v = gs.reduce((s, [, d]) => s + d * d, 0) * gs.length / (gs.length - 1);
  return { ...a, se: Math.max(a.se, Math.sqrt(v) / a.n) };
}
export const shStat = r => {
  const xs = (r.sh || []).map(x => x.net).filter(fin), a = avgSe(xs), l = avgSe(xs.slice(-RS.lastN)), xr = (r.sh || []).filter(z => fin(z.x)), ex = avgSe(xr.map(z => z.x));
  return { n: a.n, m: a.m == null ? null : r3(a.m), se: a.se == null ? null : r3(a.se), w: a.n ? Math.round(xs.filter(x => x > 0).length / a.n * 100) : null, lastM: l.m == null ? null : r3(l.m), lastN: l.n, xn: ex.n, xm: ex.m == null ? null : r3(ex.m), drop: r.drop || 0 };
};
// 그림자 → 채택 · 채택 → 은퇴 (순수 · 바뀐 것 돌려줌)
//  🔧 검사: 초과(x: 같은 때 기준선보다 나은 만큼) 줄 30개가 차면 딱 한 번 판정 (엿보기 없음) · 채점 못 한 줄이 채점한 줄보다 많으면 치우쳤다고 보고 은퇴
export function stepRule(r, now = Date.now()) {
  const dir = r.side === 'buy' ? 1 : -1, xr = (r.sh || []).filter(z => fin(z.x) && fin(z.net));
  if (r.stage === 'shadow') {
    if (xr.length < RS.shadowN) return null;
    const v = xr.slice(0, RS.shadowN), ex = cse(v), ab = avgSe(v.map(z => z.net)), drop = r.drop || 0;
    Object.assign(r, { vx: r3(ex.m), vse: ex.se == null ? null : r3(ex.se), vm: r3(ab.m), vn: v.length });
    const ok = drop <= (r.sh || []).length && ex.se != null && dir * ex.m > RS.zSh * ex.se && (dir < 0 || ab.m > 0);
    if (ok) { r.stage = 'proven'; r.provenAt = now; return 'proven'; }
    r.stage = 'retired'; r.done = now;
    r.whyOff = drop > (r.sh || []).length ? `채점 못 한 줄 ${drop} > 채점 ${(r.sh || []).length} (치우침)` : `그림자 ${RS.shadowN}줄 증명 못 함 (초과 ${r.vx}% · SE ${r.vse})`;
    return 'retired';
  }
  if (r.stage === 'proven') {
    const L = xr.slice(-RS.lastN); if (L.length < RS.lastN) return null;
    const lx = L.reduce((a, z) => a + z.x, 0) / L.length, ln = L.reduce((a, z) => a + z.net, 0) / L.length;
    if (dir * lx < 0 || (dir > 0 && ln < 0)) { r.stage = 'retired'; r.done = now; r.whyOff = `최근 ${RS.lastN}줄이 반대로 감`; return 'retired'; }
  }
  return null;
}

// ── 채점 (rsLive · rsSweep 같이 씀 · 순수에 가까움: s 를 고침 · 바뀌었으면 true) ──
//  pd: 그림자 줄 { t, m, rt } · s.bpd: 기준선 줄 (같은 때 같은 스캔의 아무 코인) → s.base { t, m, net }
const MB = () => Math.round(SCALP.maxMin / 5);
function gradeCoin(s, act, m, S, I, o) {
  let dirty = false; const mb = MB();
  const one = (p, oo) => { let k = -1; for (let j = S.n - 1; j >= 0 && S.t[j] >= p.t; j--) if (S.t[j] === p.t) { k = j; break; } if (k < 0 || k + mb >= S.n) return undefined; return tradeAt(S, I, k, { ...oo, rt: fin(p.rt) ? p.rt : oo.rt }); };
  for (const r of act) {
    r.pd = (r.pd || []).filter(p => { if (p.m !== m) return true; const tr = one(p, o); if (tr === undefined) return true; if (tr) r.sh.push({ t: p.t, m, net: r3(tr.net) }); dirty = true; return false; });
  }
  s.bpd = (s.bpd || []).filter(p => { if (p.m !== m) return true; const tr = one(p, { ...o, cap: 99, buyCap: 99 }); if (tr === undefined) return true; if (tr) s.base.push({ t: p.t, m, net: r3(tr.net) }); dirty = true; return false; });
  return dirty;
}
// 오래된 줄 버림(채점 못 함 셈) · 초과 채우기 · 판정 · 길이 자르기
function house(s, act, now) {
  let dirty = false; const old = p => now - p.t * 60e3 > RS.pendH * 3600e3;
  const nb = (s.bpd || []).length; s.bpd = (s.bpd || []).filter(p => !old(p)); if (s.bpd.length !== nb) dirty = true;
  if (s.bpd.length > RS.keepBpd) { s.bpd = s.bpd.slice(-RS.keepBpd); dirty = true; }
  if (s.base.length > RS.keepBase) { s.base = s.base.slice(-RS.keepBase); dirty = true; }
  for (const r of act) {
    const n0 = r.pd.length; r.pd = r.pd.filter(p => !old(p)); if (r.pd.length !== n0) { r.drop = (r.drop || 0) + (n0 - r.pd.length); dirty = true; }
    for (const z of r.sh) {
      if (z.x !== undefined) continue;
      const age = now - z.t * 60e3; if (age < RS.xWaitH * 3600e3) continue;
      const bs = s.base.filter(b => Math.abs(b.t - z.t) <= RS.baseWin && b.m !== z.m);
      if (bs.length >= RS.baseMin) { z.x = r3(z.net - bs.reduce((a, b) => a + b.net, 0) / bs.length); dirty = true; } else if (age > (RS.pendH + 1) * 3600e3) { z.x = null; dirty = true; }
    }
    if (r.sh.length > RS.keepSh) r.sh = r.sh.slice(-RS.keepSh);
    if (r.pd.length > RS.keepPd) r.pd = r.pd.slice(-RS.keepPd);
    const ch = stepRule(r, now); if (ch) { s.hist.unshift({ at: now, id: r.id, kind: ch, ko: r.ko }); dirty = true; }
  }
  return dirty;
}
const prepS = s => { s.bpd ||= []; s.base ||= []; for (const r of s.list) { r.sh ||= []; r.pd ||= []; } return s; };

// ── 스캔마다 (market.js · 코인 하나 · 받은 5분봉만 · 요청 0 · AI 0): 그림자 적기·채점 + 채택된 규칙을 📐 자리에 씀 ──
//  su: liveSetup 결과 (없으면 그대로 돌려줌) · cf: chartfeat (1시간·4시간 방향은 liveSetup 처럼 cf.d 로 · 없으면 그 조건은 안 맞음) · 어떤 오류도 밖으로 안 던짐
export function rsLive(m, bars, su, { rt = SU.rt0, cap = SU.maxLoss, buyCap = cap, now = Date.now(), on = true, st = null, put = rsSave, cf = null } = {}) {
  try {
    if (!on || !m || !su) return su;
    const s = prepS(st || rsState()), act = rsActive(s); if (!act.length) return su;
    const S = colsOf(bars, 5, now); if (S.n < SU.warm + 5) return su;
    const I = prep(S), i = S.n - 1, u = 5, mb = MB(), fv = featAt(S, I, i), o = { rt, cap, buyCap };
    if (fv) { fv.h1 = fin(cf?.d?.[1]) ? cf.d[1] : null; fv.h4 = fin(cf?.d?.[2]) ? cf.d[2] : null; } // 🔧 검사: 받은 봉으론 4시간 봉이 모자람 → 시험과 다른 값 대신 chartfeat 값
    let dirty = gradeCoin(s, act, m, S, I, o);
    const t = S.t[i], near = x => x.m === m && x.t > t - mb * u;
    for (const r of act) if (fv && match(r, fv) && !r.pd.some(near) && !r.sh.some(near)) { r.pd.push({ t, m, rt: r3(rt) }); dirty = true; }
    if (!s.bpd.some(near) && !s.base.some(near)) { s.bpd.push({ t, m, rt: r3(rt) }); dirty = true; }
    if (house(s, act, now)) dirty = true;
    if (dirty) put(s);
    // 채택된 규칙 쓰기
    const out = { ...su }; if (!fv) return out;
    for (const r of act.filter(x => x.stage === 'proven' && match(x, fv))) {
      const sh = shStat(r);
      if (r.side === 'avoid') {
        const pen = fin(r.bt?.pen) ? r.bt.pen : 0.1;
        out.anti = [...(out.anti || []), { id: r.id, ko: `🔬 ${r.ko}`, why: `수빈 연구 피할 자리 · 그림자 ${sh.n}줄 기준선보다 ${sh.xm ?? '—'}%` }];
        out.pen = r3((out.pen || 0) + pen);
        if (fin(out.ev)) out.ev = r3(out.ev - pen);
        if (fin(out.part)) out.part = r2(clamp(out.part - pen * SU.partK, SU.partMin, SU.partMax));
        continue;
      }
      if (out.rd || !(I.atr[i] > 0)) continue;
      if (rbBlocked(r.id)) continue; // 🧪 v207 운 거르기에 걸린 살 규칙은 그림자로 (피할 규칙은 그대로 씀)
      const bs = S.c[i] - 1.5 * I.atr[i], p = planOf(S.c[i], { stop: bs, target: null }, resistAt(S, I, i), I.atr[i] / S.c[i] * 100, rt, cap, buyCap);
      if (p.far || !(bs > 0)) continue;
      // 🔧 검사: 기대 = min(시험 기대, 그림자 판정 때 기준선보다 나은 만큼) · 승률은 시험·그림자 중 낮은 것
      const ev = r3(Math.min(r.bt?.ev ?? 0, fin(r.vx) ? r.vx : 0) - (out.pen || 0) - (out.extra || 0));
      if (out.id != null && fin(out.ev) && out.ev >= ev) continue;
      const px = S.c[i], w = [r.bt?.w, sh.w].filter(fin);
      Object.assign(out, { id: r.id, ko: SU_KO[r.id] || `🔬 수빈 #${r.n}`, strength: 0.5, ev, trusted: true, stopPct: p.stopPct, targetPct: p.targetPct, stopPx: bs, stopRaw: p.rawPct, targetPx: px * (1 + p.targetPct / 100), rr: p.rr, why: `🔬 ${r.ko}`, st: { n: r.bt?.n ?? sh.n, w: w.length ? Math.min(...w) : null, m: r.bt?.m ?? null, pf: null }, rs: r.n });
      delete out.y; delete out.stopSrc;
      out.part = partOf({ id: r.id, ev, coinOk: false, strength: 0.5 }, out.pen || 0);
    }
    return out;
  } catch { return su; }
}
// 후보에서 빠진 코인도 채점 (받아 둔 차트 · 10분마다 · 요청 0): loadS(m) → 5분봉 열
const tailS = (S, k, now) => {
  let e = S.n; while (e > 0 && S.t[e - 1] + (S.u || 5) > Math.floor(now / 60e3)) e--; // 만들어지는 봉 뺌
  const b = Math.max(0, e - k), sl = a => a.subarray ? a.subarray(b, e) : a.slice(b, e);
  return { n: e - b, t: sl(S.t), o: sl(S.o), h: sl(S.h), l: sl(S.l), c: sl(S.c), v: sl(S.v), u: S.u || 5, m: S.m };
};
export async function rsSweep({ loadS, now = Date.now(), o = {}, st = null, put = rsSave } = {}) {
  const s0 = prepS(st || rsState()), act0 = rsActive(s0), due = p => now - p.t * 60e3 >= (SCALP.maxMin + 10) * 60e3;
  const ms = [...new Set([...act0.flatMap(r => r.pd.filter(due).map(p => p.m)), ...s0.bpd.filter(due).map(p => p.m)])].slice(0, 40);
  const got = new Map();
  for (const m of ms) { const S = await Promise.resolve(loadS(m)).catch(() => null); if (S?.n) got.set(m, tailS(S, RS.tailBars, now)); }
  const s = st || prepS(rsState()), act = rsActive(s); // 🔧 기다리는 동안 바뀐 것 다시 읽음
  let dirty = false, n = 0;
  for (const [m, S] of got) { if (S.n < SU.warm) continue; const a = act.reduce((k, r) => k + r.sh.length, s.base.length); if (gradeCoin(s, act, m, S, prep(S), { rt: SU.rt0, cap: SU.maxLoss, buyCap: SU.maxLoss, ...o })) dirty = true; n += act.reduce((k, r) => k + r.sh.length, s.base.length) - a; }
  if (house(s, act, now)) dirty = true;
  if (dirty) put(s);
  return n;
}

// ── 밤 연구: 자료 (코드) ──────────────────────────────────────────────────────
//  trades: 거래 일지 · surges: 놓친 급등 기록 · loadS(m): 그 코인 5분봉 열 (chartcache) · 최근 24시간만
const PICK = ['rsi14', 'srsiK', 'vol5x', 'atrPct', 'e20D', 'vwD', 'hiD', 'ret15', 'ret60', 'ret4h', 'upWick', 'ema20up', 'trend', 'h1', 'h4', 'stUp', 'macdUp', 'hourK'];
const slim = fv => Object.fromEntries(PICK.filter(k => fin(fv?.[k])).map(k => [k, FEAT[k].int ? fv[k] : r2(fv[k])]));
const openedMs = t => (fin(t?.openedAt) ? t.openedAt : Date.parse(t?.opened || '') || (Date.parse(t?.at || '') - (t?.holdMin || 0) * 60e3));
export async function rsFacts({ trades = [], surges = [], loadS = async () => null, now = Date.now(), mode = null } = {}) {
  const from = now - 24 * 3600e3, cache = new Map(), S5 = async m => { if (!cache.has(m)) cache.set(m, await Promise.resolve(loadS(m)).catch(() => null)); return cache.get(m); };
  const fvAt = async (m, ms) => {
    const S = await S5(m); if (!S?.n) return null;
    const tm = Math.floor(ms / 60e3); let k = -1;
    for (let j = S.n - 1; j >= 0; j--) if (S.t[j] + (S.u || 5) <= tm) { k = j; break; }
    if (k < 60 || tm - (S.t[k] + (S.u || 5)) > RS.staleMin) return null; // 🔧 검사: 받아 둔 차트가 그때까지 안 와 있으면 (오래된 봉) 안 씀
    const I = S.__I ||= prep(S); return featAt(S, I, k);
  };
  const tr = (trades || []).filter(t => t && fin(t.pct) && !t.gone && t.mode !== 'hand' && (!mode || t.mode === mode) && Date.parse(t.at) >= from);
  const grp = async (xs, f) => { const out = []; for (const x of xs.slice(-RS.samples * 2)) { const fv = await f(x); if (fv) out.push(fv); if (out.length >= RS.samples) break; } return out; };
  const stopped = await grp(tr.filter(t => t.pct < 0), t => fvAt(t.market, openedMs(t)).then(fv => fv && { m: t.market, pct: t.pct, why: String(t.why || '').slice(0, 12), f: slim(fv) }));
  const good = await grp(tr.filter(t => t.pct >= 0.3), t => fvAt(t.market, openedMs(t)).then(fv => fv && { m: t.market, pct: t.pct, f: slim(fv) }));
  const sv = (surges || []).filter(e => e && e.c && e.c !== 'y' && fin(e.t0) && e.t0 >= from);
  const missed = await grp(sv, e => fvAt(e.m, e.t0).then(fv => fv && { m: e.m, up: e.up ?? null, cat: e.c, ifBuy: fin(e.n) ? e.n : null, f: slim(fv) }));
  return { n: { trades: tr.length, stopped: tr.filter(t => t.pct < 0).length, good: tr.filter(t => t.pct >= 0.3).length, missed: sv.length }, stopped, good, missed };
}
const featDoc = () => FEAT_KEYS.map(k => `${k}: ${FEAT[k].ko} [${FEAT[k].lo}~${FEAT[k].hi}${FEAT[k].int ? ' 정수' : ''}]`).join('\n');
export function rsReq(facts, active = []) {
  return {
    system: `당신은 '픽셀 트레이딩 펌'의 CHIEF(수빈, 실장)이며 밤에 전략 연구를 합니다.
5분봉 단타 규칙 후보를 최대 ${RS.maxCand}개 내세요. 규칙은 아래 특징과 비교만 쓰는 JSON 입니다 (코드·다른 이름 금지).
- all: 조건 1~${RS.maxCond}개 (모두 참이면 맞음). 조건 { f: 특징, op: ">=" | "<=" | ">" | "<" | "==" | "between", a: 숫자, b: between 일 때 위쪽 숫자 (아니면 0) }
- "==" 는 정수 특징만. 숫자는 각 특징 범위 안. 같은 특징을 두 번 쓰지 마세요.
- side: "buy" (놓친 급등·잘된 거래에서 보인 살 자리) | "avoid" (손절된 거래에서 보인 피할 자리)
- why: 근거 한 줄 (자료의 숫자로 · 40자 안팎)
- 자료가 적으면 후보를 줄이세요. 이미 쓰는 규칙과 비슷한 것은 내지 마세요. 코드가 90일 차트로 시험해 붙은 것만 씁니다.
${NG_RULE}
특징:
${featDoc()}`,
    user: `[최근 24시간 · 코드 계산 · 봉 = 진입/급등 직전 닫힌 5분봉]\n${JSON.stringify(facts)}\n[이미 쓰는 규칙]\n${JSON.stringify(active.map(r => r.ko))}`,
    schema: { type: 'object', additionalProperties: false, required: ['rules'], properties: { rules: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['all', 'side', 'why'], properties: {
      all: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['f', 'op', 'a', 'b'], properties: { f: { type: 'string', enum: FEAT_KEYS }, op: { type: 'string', enum: OPS }, a: { type: 'number' }, b: { type: 'number' } } } },
      side: { type: 'string', enum: ['buy', 'avoid'] }, why: { type: 'string' } } } } } },
    effort: 'low', maxTokens: RS.maxTokens, model: REVIEW_MODEL,
  };
}
// AI 답 → 검사 통과 · 서로·이미 쓰는 규칙과 안 비슷한 것만 · 최대 5개
export function rsPick(json, active = []) {
  const out = [], bad = [];
  for (const x of (Array.isArray(json?.rules) ? json.rules : []).slice(0, RS.maxCand * 2)) {
    const raw = x && typeof x === 'object' && Array.isArray(x.all) ? { ...x, all: x.all.map(c => (c && typeof c === 'object' && c.op !== 'between' && c.b === 0 ? (({ b, ...r }) => r)(c) : c)) } : x; // between 아니면 b(0) 무시
    const v = validRule(raw); if (!v.ok) { bad.push(v.why); continue; }
    if ([...active, ...out].some(r => similar(r, v.rule))) { bad.push('비슷함'); continue; }
    out.push(v.rule); if (out.length >= RS.maxCand) break;
  }
  return { rules: out, bad };
}

// 지금 연구할까? 이유가 있으면 안 함 ('' = 함)
export function rsSkip({ cfg = {}, st = {}, ready = false, busy = false, now = Date.now(), day = null, costToday = 0, coins = 0 } = {}) {
  if (cfg.research === 'off') return '⚙에서 꺼짐';
  if (busy) return '바쁨';
  if (!suOn(cfg)) return '📐 차트 단타 아님';
  if (kstHour(now) < RS.hour) return '01시 전';
  const d = day ?? load(RS.dayKey, {}), today = kstDay(now);
  if (d?.date === today && (d.done || d.n >= RS.tries || now - (d.at || 0) < RS.retryMin * 60e3)) return '오늘 연구 끝';
  if (!ready || !cfg.claudeKey) return 'Claude 키 없음';
  if (st.credit) return 'API 충전금 부족';
  { const so = aiSideOut(st.day || {}, { aiDailyBudgetKRW: cfg.aiDailyBudgetKRW ?? 0 }); if (so) return so; } // 🔧 v199 곁 일 몫 (예산 다 씀 · 복기·보고 몫 다 씀)
  if (costToday >= RS.capKRW) return `연구 하루 한도 ${RS.capKRW}원`;
  if (coins < SU.minCoins) return '받아 둔 차트 코인 모자람';
  return '';
}

// 밤 연구 한 번 (AI 1번 + 코드 시험). 돌려줌: 기록 한 줄
//  onAsk(): AI 답을 받자마자 부름 (🔧 검사: 하루 한 번 표시를 시험 전에 · 시험 중 앱이 꺼져도 AI 다시 안 부름)
export async function rsNight({ llm, loadS, coins = [], cfg = {}, now = Date.now(), trades = [], surges = [], pause = null, stop = () => false, usdKrw = 1450, floor = null, onAsk = () => {} } = {}) {
  const today = kstDay(now);
  const facts = await rsFacts({ trades, surges, loadS, now, mode: cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? null : 'dry' });
  const row = { date: today, at: now, facts: facts.n, cand: 0, pass: 0, krw: 0, ko: [] };
  if (!facts.stopped.length && !facts.good.length && !facts.missed.length) { row.skip = '자료 없음 (AI 안 부름)'; const s1 = rsState(); s1.log.unshift(row); rsSave(s1); return row; } // 🔧 검사: 차트 읽는 동안 바뀐 그림자 줄을 덮지 않게 다시 읽음
  const res = await llm.ask({ ...rsReq(facts, rsActive(rsState())), who: RS.who, side: true }); // 🔧 v199 곁 일 몫
  try { onAsk(); } catch { /* 표시만 */ }
  row.krw = Math.round((res?.usd || 0) * usdKrw);
  const { rules, bad } = rsPick(res?.json, rsActive(rsState()));
  if (!res?.json) row.skip = 'AI 답이 비었거나 잘림';
  row.cand = rules.length; row.bad = bad.length;
  if (rules.length) {
    const acc = btInit(rules), o = { rt: rsCost(cfg) /* 🔬 v200 배운 슬리피지 */, cap: stopCapOf(cfg), buyCap: capOf(cfg, false), cc: cfg.fakeDropStop !== 'off', pause, stop, endT: Math.floor(now / 60e3) - RS.holdH * 60 }; // 🔧 검사: 최근 48시간(수빈이 본 자료) 빼고 시험
    for (const m of coins.slice(0, RS.coins)) { if (stop()) break; const S = await Promise.resolve(loadS(m)).catch(() => null); if (S?.n) await btCoin(acc, { ...S, u: 5 }, o); }
    const fl = fin(floor) ? floor : (() => { try { return bsKnobs(cfg, { relax: false }).ev; } catch { return SU.margin; } })();
    const J = btDone(acc, fl);
    const s2 = rsState(); // 시험하는 동안 바뀐 것 다시 읽음
    rules.forEach((r, k) => {
      const bt = J[k], n = ++s2.n, ok = bt.pass && rsActive(s2).length < RS.maxActive && !rsActive(s2).some(x => similar(x, r));
      const rec = { id: `rs:${n}`, n, ...r, ko: ruleKo(r), at: now, day: today, stage: ok ? 'shadow' : 'fail', bt, sh: [], pd: [], ...(ok ? {} : { done: now, whyOff: bt.pass ? '자리 꽉 참·비슷함' : !bt.trusted ? `표본 모자람 (${bt.coins}코인 · ${bt.n}번)` : '시험 떨어짐' }) };
      s2.list.push(rec); if (ok) row.pass++;
      row.ko.push(`${rec.ko} → ${ok ? '그림자' : '탈락'}`);
    });
    s2.log.unshift(row); rsSave(s2);
    return row;
  }
  const s3 = rsState(); s3.log.unshift(row); rsSave(s3);
  return row;
}
// 수빈 일일 보고에 붙는 짧은 요약
export function rsBrief(s = rsState()) {
  const a = s.list || [], L = s.log?.[0];
  return { last: L ? { date: L.date, cand: L.cand, pass: L.pass } : null, shadow: a.filter(r => r.stage === 'shadow').length, proven: a.filter(r => r.stage === 'proven').map(r => r.ko).slice(0, 6) };
}

// ── 화면 카드 (기록 탭) ────────────────────────────────────────────────────────
export function rsCard(cfg = {}, esc = x => String(x ?? ''), s = rsState()) {
  const L = s.log?.[0], a = s.list || [], sh = a.filter(r => r.stage === 'shadow'), pv = a.filter(r => r.stage === 'proven');
  const pct = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');
  const line = r => { const t = shStat(r); return `<div class="row"><span>${esc(SU_KO[r.id] || r.id)} ${esc(r.ko)}<br><small class="muted">시험 ${r.bt?.n ?? 0}번·${r.bt?.coins ?? 0}코인 · 기대 ${pct(r.bt?.ev)} · 기준선보다 ${pct(r.bt?.edge)} (차이 SE ${r.bt?.seD ?? r.bt?.se ?? '—'} · 문턱 ${r.bt?.z ?? '—'}배) · 그림자 ${t.n}줄 ${pct(t.m)} · 같은 때 기준선보다 ${pct(t.xm)} (${t.xn}줄)${fin(r.vx) ? ` · 판정 ${pct(r.vx)} (SE ${r.vse})` : ''}${t.drop ? ` · 채점 못 함 ${t.drop}줄` : ''}${r.whyOff ? ` · ${esc(r.whyOff)}` : ''}${r.why ? ` · 왜: ${esc(r.why)}` : ''}</small></span><b>${{ shadow: '👻 그림자', proven: '✅ 채택', fail: '✗ 탈락', retired: '↩ 은퇴' }[r.stage] || esc(r.stage)}</b></div>`; };
  const old = a.filter(r => r.stage === 'fail' || r.stage === 'retired').slice(0, 6);
  const rbt = (() => { try { return rbChip('rs:'); } catch { return ''; } })(); // 🧪 v207
  return (cfg.research === 'off' ? '<p class="note">⚙에서 꺼짐 (채택된 규칙도 안 씀)</p>' : '')
    + (rbt ? `<p class="note">${esc(rbt)} (채택된 살 규칙 · 그림자 줄로)</p>` : '')
    + `<div class="grid3"><div><span>오늘 후보</span><b>${L?.cand ?? 0}</b><span>${esc(L?.date || '—')}${L?.skip ? ` · ${esc(L.skip)}` : ''}</span></div><div><span>시험 합격</span><b>${L?.pass ?? 0}</b><span>90일 5분봉</span></div><div><span>그림자 → 채택</span><b>${sh.length} → ${pv.length}</b><span>최대 ${RS.maxActive}개</span></div></div>`
    + [...pv, ...sh].map(line).join('') + (old.length ? `<details class="more"><summary>탈락·은퇴 ${old.length}개</summary>${old.map(line).join('')}</details>` : '')
    + `<p class="note">수빈이 밤(01시쯤) 하루 한 번 최근 24시간 놓친 급등·손절·잘된 거래를 보고 규칙 후보(최대 ${RS.maxCand}개 · 정해진 특징·비교만)를 내면, 코드가 수빈이 본 최근 48시간을 뺀 90일 5분봉으로 📐 자리와 같은 방법(다음 봉 시가 · 같은 손절·매도 · 비용 · 기준선)으로 시험해요 (기준선보다 표준오차 2배↑ · 후보가 많으면 더 엄하게). 합격하면 그림자로 같은 때 기준선보다 나은 만큼을 ${RS.shadowN}줄 모아 한 번만 판정해 확실할 때만 📐 자리(🔬)로 쓰고, 최근 ${RS.lastN}줄이 반대로 가면 은퇴해요. 연구 AI 하루 ${RS.capKRW}원 한도.</p>`;
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────────
export const methods = {
  async rsTick(now = Date.now()) {
    if (this.rsBusy || now - (this.rsAt || 0) < RS.tickSec * 1e3) return null;
    this.rsAt = now;
    try { const s = rsState(), seen = this.rsSeenAt ?? (this.rsSeenAt = s.hist?.[0]?.at || 0); const nw = (s.hist || []).filter(h => h.at > seen); if (nw.length) { this.rsSeenAt = nw[0].at; for (const h of nw.reverse()) this.ui?.say?.('CHIEF', h.kind === 'proven' ? `🔬 연구 규칙 채택: ${h.ko} (그림자 ${RS.shadowN}줄↑ 확실)` : `🔬 연구 규칙 은퇴: ${h.ko}`); } } catch { /* 화면 */ }
    const cc = this.yrCache;
    if (cc?.idx && this.cfg?.research !== 'off' && now - (this.rsSwAt || 0) >= RS.sweepMin * 60e3) { // 🔧 검사: 후보에서 빠진 코인 그림자 줄도 받아 둔 차트로 채점
      this.rsSwAt = now;
      try { const c = this.cfg; rsSweep({ loadS: m => (cc.meta?.(m, 5) ? cc.load(m, 5, now, false) : null), now, o: { rt: rsCost(c) /* 🔬 v200 */, cap: stopCapOf(c), buyCap: capOf(c) } }).catch(() => {}); } catch { /* 다음에 */ }
    }
    const coins = cc?.idx ? Object.values(cc.idx).filter(x => x?.u === 5 && x.n > SU.warm + 50).sort((a, b) => b.n - a.n).map(x => x.m) : [];
    let costToday = 0; try { costToday = (costByAgent(kstDay(now)).find(x => x[0] === RS.who) || [, 0])[1]; } catch { /* 0 */ }
    const why = rsSkip({ cfg: this.cfg, st: this.st, ready: !!this.llm?.ready, busy: !!this.busy, now, costToday, coins: coins.length });
    if (why) return { skip: why };
    const today = kstDay(now), d = load(RS.dayKey, {});
    save(RS.dayKey, { date: today, n: (d?.date === today ? d.n || 0 : 0) + 1, at: now });
    this.rsBusy = true;
    try { this.ui?.busy?.('CHIEF', true); } catch { /* 화면 */ }
    try {
      const t0 = Date.now(), pause = async () => { await new Promise(r => setTimeout(r, 0)); while (this.busy && Date.now() - t0 < 10 * 60e3) await new Promise(r => setTimeout(r, 2000)); };
      const row = await rsNight({ llm: this.llm, loadS: m => cc.load(m, 5, now, false), coins, cfg: this.cfg, now, trades: load('journal', []), surges: load('surgeLog', []), pause, usdKrw: this.cfg.usdKrw, onAsk: () => save(RS.dayKey, { ...load(RS.dayKey, {}), done: 1 }) });
      save(RS.dayKey, { ...load(RS.dayKey, {}), done: 1 });
      try { this.ui?.say?.('CHIEF', row.skip ? `🔬 밤 연구: ${row.skip}` : `🔬 밤 연구: 후보 ${row.cand}개 → 90일 시험 합격 ${row.pass}개 (그림자로 채점 시작 · AI ${row.krw}원)`); } catch { /* 화면 */ }
      return { row };
    } catch (e) {
      if (isCreditErr(e)) { try { this.creditOut?.(); } catch { /* 무시 */ } }
      return { error: String(e?.message || e).slice(0, 120) };
    } finally { this.rsBusy = false; try { this.ui?.busy?.('CHIEF', false); } catch { /* 화면 */ } }
  },
};
