// 🔬 v201 수빈 전략 연구 (실장 수빈이 맡음 · 하루 한 번 밤 · AI 1번 · 나머지 코드)
//  ① 밤(한국 01시쯤 · 그 뒤 첫 한가한 때) 하루 한 번: 최근 24시간 놓친 급등 · 손절된 거래 · 잘된 거래의 차트 특징(코드 계산) → 수빈이
//     규칙 후보 최대 5개를 '엄격한 JSON 규칙'으로만 냄 (아래 FEAT 특징 · OPS 비교만 · 코드 실행 없음 · 범위 밖·모르는 이름이면 버림)
//  ② 후보마다 코드 시험: 받아 둔 5분봉 90일(📐 자리 시험과 같은 엔진: 다음 봉 시가 · 같은 손절·목표·20분 점검·60분 · 비용 · 기준선 · 줄여 보기)
//     → 코인 5개·100번↑ · 살 규칙: 기대 수익 ≥ 매수 강도 문턱 + 기준선보다 표준오차 1배 넘게 나음 · 피할 규칙: 기준선보다 1 SE 넘게 나쁨 + 음수
//  ③ 합격 → 그림자: 스캔마다 '샀다면/피했다면'만 적고 60분 뒤 같은 매도 규칙으로 채점 (돈 0 · AI 0)
//  ④ 그림자 30줄↑ · 평균이 표준오차 1배 넘게 + (피할 규칙은 −) → 채택: 📐 자리 'rs:<n>' (살 규칙) · 감점 자리(피할 규칙)로 다른 자리처럼 씀
//     최근 30줄 평균이 반대로 가면 자동 은퇴 · 동시에 최대 12개 · 비슷한 규칙은 하나만
//  대표님께 드리는 제안은 예전처럼 글로만 (이건 코드가 증명하는 자동 시험 · 손절·매도 규칙은 안 건드림)
//  ⚙ research: 'on'(기본) | 'off'
import { load, save } from './store.js';
import { colsOf, prep, planOf, exitOpt, resistAt, partOf, SU, SU_KO, stopCapOf, capOf, suOn } from './setups.js';
import { exitWhy } from './analog.js';
import { SCALP } from './sim.js';
import { REVIEW_MODEL } from './review.js';
import { isCreditErr } from './llm.js';
import { bsKnobs } from './buystr.js';
import { costByAgent } from './journal.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3), r4 = x => +(+x).toFixed(4);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();

export const RS = Object.freeze({
  key: 'rsRules', dayKey: 'rsDay', who: 'CHIEF_RS', hour: 1, maxCand: 5, maxCond: 4, maxActive: 12, keepOld: 20,
  shadowN: 30, lastN: 30, failN: 60, keepSh: 80, keepPd: 40, pendH: 6, capKRW: 300, maxTokens: 1500, tries: 2, retryMin: 30,
  coins: 30, sameK: 0.1, samples: 6, tickSec: 60,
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
export const btInit = rules => ({ rules, r: rules.map(() => ({ n: 0, sum: 0, sq: 0, w: 0, coins: 0 })), b: { n: 0, sum: 0, sq: 0 } });
export async function btCoin(acc, S, { pause = null, every = SU.chunk, stop = () => false, ...o } = {}) {
  const u = S?.u || 5, mb = Math.max(1, Math.round(SCALP.maxMin / u));
  if (!S?.n || S.n < SU.warm + mb + 10) return acc;
  const I = prep(S), next = acc.rules.map(() => 0), got = acc.rules.map(() => false);
  for (let i = SU.warm; i < S.n - 1 - mb; i++) {
    if (pause && every && i % every === 0) { await pause(); if (stop()) return acc; }
    const base = (i - SU.warm) % mb === 0;
    let fv = null;
    for (let k = 0; k < acc.rules.length; k++) {
      if (next[k] > i) continue;
      fv ||= featAt(S, I, i); if (!fv) break;
      if (!match(acc.rules[k], fv)) continue;
      const tr = tradeAt(S, I, i, o); if (!tr) continue;
      const x = acc.r[k]; x.n++; x.sum += tr.net; x.sq += tr.net * tr.net; if (tr.net > 0) x.w++; got[k] = true; next[k] = i + mb;
    }
    if (base) { const tr = tradeAt(S, I, i, { ...o, cap: 99, buyCap: 99 }); if (tr) { acc.b.n++; acc.b.sum += tr.net; acc.b.sq += tr.net * tr.net; } }
  }
  got.forEach((g, k) => { if (g) acc.r[k].coins++; });
  return acc;
}
const shr = (sum, n) => (sum + SU.kAll * SU.prior) / (n + SU.kAll);
// 판정: floor = 매수 강도 기대 문턱
export function btJudge(x, b, side, floor = SU.margin) {
  const n = x.n, m = n ? x.sum / n : null, sd = n ? Math.sqrt(Math.max(0, x.sq / n - m * m)) : null, se = n > 1 ? sd / Math.sqrt(n) : null;
  const s = shr(x.sum, n), bm = shr(b.sum, b.n), edge = s - bm, ev = Math.min(s, edge), trusted = x.coins >= SU.minCoins && n >= SU.minAll;
  const pass = trusted && se != null && (side === 'buy' ? ev >= floor - 1e-9 && edge > se : -edge > se && s < 0);
  return { n, coins: x.coins, w: n ? Math.round(x.w / n * 100) : null, m: m == null ? null : r3(m), se: se == null ? null : r3(se), shr: r3(s), bm: r3(bm), edge: r3(edge), ev: r3(ev), trusted, pass, ...(side === 'avoid' ? { pen: r3(clamp(bm - s, 0.05, 0.5)) } : {}) };
}
export const btDone = (acc, floor) => acc.rules.map((r, k) => btJudge(acc.r[k], acc.b, r.side, floor));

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
export const shStat = r => { const xs = (r.sh || []).map(x => x.net).filter(fin), a = avgSe(xs), l = avgSe(xs.slice(-RS.lastN)); return { n: a.n, m: a.m == null ? null : r3(a.m), se: a.se == null ? null : r3(a.se), w: a.n ? Math.round(xs.filter(x => x > 0).length / a.n * 100) : null, lastM: l.m == null ? null : r3(l.m), lastN: l.n }; };
// 그림자 → 채택 · 채택·그림자 → 은퇴 (순수 · 바뀐 것 돌려줌)
export function stepRule(r, now = Date.now()) {
  const st = shStat(r), dir = r.side === 'buy' ? 1 : -1;
  if (r.stage === 'shadow' && st.n >= RS.shadowN && dir * st.m > st.se && st.se != null) { r.stage = 'proven'; r.provenAt = now; return 'proven'; }
  if (r.stage === 'proven' && st.lastN >= RS.lastN && dir * st.lastM < 0) { r.stage = 'retired'; r.done = now; r.whyOff = '최근 30줄이 반대로 감'; return 'retired'; }
  if (r.stage === 'shadow' && st.n >= RS.failN) { r.stage = 'retired'; r.done = now; r.whyOff = `그림자 ${st.n}줄에도 증명 못 함`; return 'retired'; }
  return null;
}

// ── 스캔마다 (market.js · 코인 하나 · 받은 5분봉만 · 요청 0 · AI 0): 그림자 적기·채점 + 채택된 규칙을 📐 자리에 씀 ──
//  su: liveSetup 결과 (없으면 그대로 돌려줌) · 어떤 오류도 밖으로 안 던짐
export function rsLive(m, bars, su, { rt = SU.rt0, cap = SU.maxLoss, buyCap = cap, now = Date.now(), on = true, st = null, put = rsSave } = {}) {
  try {
    if (!on || !m || !su) return su;
    const s = st || rsState(), act = rsActive(s); if (!act.length) return su;
    const S = colsOf(bars, 5, now); if (S.n < SU.warm + 5) return su;
    const I = prep(S), i = S.n - 1, u = 5, mb = Math.round(SCALP.maxMin / u), fv = featAt(S, I, i), o = { rt, cap, buyCap };
    let dirty = false;
    for (const r of act) {
      r.sh ||= []; r.pd ||= [];
      r.pd = r.pd.filter(p => {
        if (now - p.t * 60e3 > RS.pendH * 3600e3) { dirty = true; return false; }
        if (p.m !== m) return true;
        let k = -1; for (let j = S.n - 1; j >= 0 && S.t[j] >= p.t; j--) if (S.t[j] === p.t) { k = j; break; }
        if (k < 0 || k + mb >= S.n) return true;
        const tr = tradeAt(S, I, k, o); if (tr) r.sh.push({ t: p.t, m, net: r3(tr.net) });
        dirty = true; return false;
      });
      if (fv && match(r, fv)) {
        const t = S.t[i], near = x => x.m === m && x.t > t - mb * u;
        if (!r.pd.some(near) && !r.sh.some(near)) { r.pd.push({ t, m }); dirty = true; }
      }
      if (r.sh.length > RS.keepSh) r.sh = r.sh.slice(-RS.keepSh);
      if (r.pd.length > RS.keepPd) r.pd = r.pd.slice(-RS.keepPd);
      const ch = stepRule(r, now); if (ch) { s.hist.unshift({ at: now, id: r.id, kind: ch, ko: r.ko }); dirty = true; }
    }
    if (dirty) put(s);
    // 채택된 규칙 쓰기
    const out = { ...su }; if (!fv) return out;
    for (const r of act.filter(x => x.stage === 'proven' && match(x, fv))) {
      const sh = shStat(r);
      if (r.side === 'avoid') {
        const pen = fin(r.bt?.pen) ? r.bt.pen : 0.1;
        out.anti = [...(out.anti || []), { id: r.id, ko: `🔬 ${r.ko}`, why: `수빈 연구 피할 자리 · 그림자 ${sh.n}줄 평균 ${sh.m}%` }];
        out.pen = r3((out.pen || 0) + pen);
        if (fin(out.ev)) out.ev = r3(out.ev - pen);
        if (fin(out.part)) out.part = r2(clamp(out.part - pen * SU.partK, SU.partMin, SU.partMax));
        continue;
      }
      if (out.rd || !(I.atr[i] > 0)) continue;
      const bs = S.c[i] - 1.5 * I.atr[i], p = planOf(S.c[i], { stop: bs, target: null }, resistAt(S, I, i), I.atr[i] / S.c[i] * 100, rt, cap, buyCap);
      if (p.far || !(bs > 0)) continue;
      const ev = r3(Math.min(r.bt?.ev ?? 0, sh.m ?? 0) - (out.pen || 0) - (out.extra || 0));
      if (out.id != null && fin(out.ev) && out.ev >= ev) continue;
      const px = S.c[i];
      Object.assign(out, { id: r.id, ko: SU_KO[r.id] || `🔬 수빈 #${r.n}`, strength: 0.5, ev, trusted: true, stopPct: p.stopPct, targetPct: p.targetPct, stopPx: bs, stopRaw: p.rawPct, targetPx: px * (1 + p.targetPct / 100), rr: p.rr, why: `🔬 ${r.ko}`, st: { n: sh.n, w: sh.w, m: sh.m, pf: null }, rs: r.n });
      delete out.y; delete out.stopSrc;
      out.part = partOf({ id: r.id, ev, coinOk: false, strength: 0.5 }, out.pen || 0);
    }
    return out;
  } catch { return su; }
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
    if (k < 60) return null;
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
  if ((st.day?.aiKRW || 0) >= (cfg.aiDailyBudgetKRW ?? 0)) return '오늘 AI 예산 다 씀';
  if (costToday >= RS.capKRW) return `연구 하루 한도 ${RS.capKRW}원`;
  if (coins < SU.minCoins) return '받아 둔 차트 코인 모자람';
  return '';
}

// 밤 연구 한 번 (AI 1번 + 코드 시험). 돌려줌: 기록 한 줄
export async function rsNight({ llm, loadS, coins = [], cfg = {}, now = Date.now(), trades = [], surges = [], pause = null, stop = () => false, usdKrw = 1450, floor = null } = {}) {
  const s = rsState(), act = rsActive(s), today = kstDay(now);
  const facts = await rsFacts({ trades, surges, loadS, now, mode: cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? null : 'dry' });
  const row = { date: today, at: now, facts: facts.n, cand: 0, pass: 0, krw: 0, ko: [] };
  if (!facts.stopped.length && !facts.good.length && !facts.missed.length) { row.skip = '자료 없음 (AI 안 부름)'; s.log.unshift(row); rsSave(s); return row; }
  const res = await llm.ask({ ...rsReq(facts, act), who: RS.who });
  row.krw = Math.round((res?.usd || 0) * usdKrw);
  const { rules, bad } = rsPick(res?.json, act);
  row.cand = rules.length; row.bad = bad.length;
  if (rules.length) {
    const acc = btInit(rules), o = { rt: (cfg.feePct ?? 0.04) * 2 + (cfg.slippagePct ?? 0.05) * 2, cap: stopCapOf(cfg), buyCap: capOf(cfg, false), cc: cfg.fakeDropStop !== 'off', pause, stop };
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
  const line = r => { const t = shStat(r); return `<div class="row"><span>${esc(SU_KO[r.id] || r.id)} ${esc(r.ko)}<br><small class="muted">시험 ${r.bt?.n ?? 0}번·${r.bt?.coins ?? 0}코인 · 기대 ${pct(r.bt?.ev)} · 기준선보다 ${pct(r.bt?.edge)} (SE ${r.bt?.se ?? '—'}) · 그림자 ${t.n}줄 ${pct(t.m)}${r.whyOff ? ` · ${esc(r.whyOff)}` : ''}${r.why ? ` · 왜: ${esc(r.why)}` : ''}</small></span><b>${{ shadow: '👻 그림자', proven: '✅ 채택', fail: '✗ 탈락', retired: '↩ 은퇴' }[r.stage] || esc(r.stage)}</b></div>`; };
  const old = a.filter(r => r.stage === 'fail' || r.stage === 'retired').slice(0, 6);
  return (cfg.research === 'off' ? '<p class="note">⚙에서 꺼짐 (채택된 규칙도 안 씀)</p>' : '')
    + `<div class="grid3"><div><span>오늘 후보</span><b>${L?.cand ?? 0}</b><span>${esc(L?.date || '—')}${L?.skip ? ` · ${esc(L.skip)}` : ''}</span></div><div><span>시험 합격</span><b>${L?.pass ?? 0}</b><span>90일 5분봉</span></div><div><span>그림자 → 채택</span><b>${sh.length} → ${pv.length}</b><span>최대 ${RS.maxActive}개</span></div></div>`
    + [...pv, ...sh].map(line).join('') + (old.length ? `<details class="more"><summary>탈락·은퇴 ${old.length}개</summary>${old.map(line).join('')}</details>` : '')
    + `<p class="note">수빈이 밤(01시쯤) 하루 한 번 최근 24시간 놓친 급등·손절·잘된 거래를 보고 규칙 후보(최대 ${RS.maxCand}개 · 정해진 특징·비교만)를 내면, 코드가 90일 5분봉으로 📐 자리와 같은 방법(다음 봉 시가 · 같은 손절·매도 · 비용 · 기준선)으로 시험해요. 합격하면 그림자로 ${RS.shadowN}줄 이상 채점해 확실할 때만 📐 자리(🔬)로 쓰고, 최근 ${RS.lastN}줄이 반대로 가면 은퇴해요. 연구 AI 하루 ${RS.capKRW}원 한도.</p>`;
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────────
export const methods = {
  async rsTick(now = Date.now()) {
    if (this.rsBusy || now - (this.rsAt || 0) < RS.tickSec * 1e3) return null;
    this.rsAt = now;
    try { const s = rsState(), seen = this.rsSeenAt ?? (this.rsSeenAt = s.hist?.[0]?.at || 0); const nw = (s.hist || []).filter(h => h.at > seen); if (nw.length) { this.rsSeenAt = nw[0].at; for (const h of nw.reverse()) this.ui?.say?.('CHIEF', h.kind === 'proven' ? `🔬 연구 규칙 채택: ${h.ko} (그림자 ${RS.shadowN}줄↑ 확실)` : `🔬 연구 규칙 은퇴: ${h.ko}`); } } catch { /* 화면 */ }
    const cc = this.yrCache, coins = cc?.idx ? Object.values(cc.idx).filter(x => x?.u === 5 && x.n > SU.warm + 50).sort((a, b) => b.n - a.n).map(x => x.m) : [];
    let costToday = 0; try { costToday = (costByAgent(kstDay(now)).find(x => x[0] === RS.who) || [, 0])[1]; } catch { /* 0 */ }
    const why = rsSkip({ cfg: this.cfg, st: this.st, ready: !!this.llm?.ready, busy: !!this.busy, now, costToday, coins: coins.length });
    if (why) return { skip: why };
    const today = kstDay(now), d = load(RS.dayKey, {});
    save(RS.dayKey, { date: today, n: (d?.date === today ? d.n || 0 : 0) + 1, at: now });
    this.rsBusy = true;
    try { this.ui?.busy?.('CHIEF', true); } catch { /* 화면 */ }
    try {
      const t0 = Date.now(), pause = async () => { await new Promise(r => setTimeout(r, 0)); while (this.busy && Date.now() - t0 < 10 * 60e3) await new Promise(r => setTimeout(r, 2000)); };
      const row = await rsNight({ llm: this.llm, loadS: m => cc.load(m, 5, now, false), coins, cfg: this.cfg, now, trades: load('journal', []), surges: load('surgeLog', []), pause, usdKrw: this.cfg.usdKrw });
      save(RS.dayKey, { ...load(RS.dayKey, {}), done: 1 });
      try { this.ui?.say?.('CHIEF', row.skip ? `🔬 밤 연구: ${row.skip}` : `🔬 밤 연구: 후보 ${row.cand}개 → 90일 시험 합격 ${row.pass}개 (그림자로 채점 시작 · AI ${row.krw}원)`); } catch { /* 화면 */ }
      return { row };
    } catch (e) {
      if (isCreditErr(e)) { try { this.creditOut?.(); } catch { /* 무시 */ } }
      return { error: String(e?.message || e).slice(0, 120) };
    } finally { this.rsBusy = false; try { this.ui?.busy?.('CHIEF', false); } catch { /* 화면 */ } }
  },
};
