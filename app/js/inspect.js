// 🔍 코드 검사팀 (코드 · AI 0원 · 그림자 먼저 → 증명되면 거부권)
//  ① 검사관 4명: 사기 쪽 🚀 이어가는 힘 · 💰 남는 몫 | 안 사기 쪽 🏔 꼭대기 · 🎭 가짜 신호
//     각자 자기 숫자만 봄 (🧮 숫자표의 일부 · 직원 점수 포함). 점수판 합계·문턱·다른 검사관·뉴스 글·시장 분위기·교훈은 안 봄
//     주장 = 🧮 고정 규칙(numCal) 중 자기 쪽·자기 숫자 규칙이 지금 숫자에서 맞을 때만 (코드가 표 값으로 검산 · 주장한 숫자는 안 믿음)
//     세기 = 그 규칙의 차이·t (0~1) · 검사관 세기 = 센 것부터 1 · ½ · ¼ … 더함 (최대 1.5)
//  ② 판정 (도현 검사팀장 · 코드): P = Σ 사기 쪽 무게×세기 · C = Σ 안 사기 쪽 → C − P ≥ 0.25 면 '안 사기',
//     그 안 사기를 🏔 '이미 오름' 규칙이 이끌었으면 '🪝 대기' · 아니면 '사기' (반만 사기는 없음: 크기 바닥 50%라 효과 없음)
//  ③ 무게: 검사관마다 '말했을 때 − 안 말했을 때' 결과 차이 (문턱 위 묶음 · 한국 날짜 칸 · m·B/(B+8)) → 1 + m̃/0.4 (0~2 · 음수 없음)
//     전체가 다 지는 날도 말했든 안 했든 같이 져서 무게가 저절로 안 움직임 · 규칙 + 무게 = 검사팀 버전 pv (증명 중엔 고정)
//  ④ 기록: 점수판 TEAM 줄마다 ip { v: B 사기|N 안 사기|W 대기, P, C, pv, f(맞은 규칙), i(말한 검사관), a(회의실 매수) }
//  ⑤ 증명 = 거부권: 회의실(승우 최종)이 사기로 한 문턱 위 후보 중 검사팀이 '사기'가 아니었던 것 · 값 = −xr (안 샀으면 아낀 몫)
//     하루 한 번(한국 날짜가 바뀐 뒤 첫 회의) · 묶음 20개↑ · 날짜 10일↑ · 날짜별 평균 t ≥ 기준(p 0.01) · 앞뒤 절반 + · 안 자른 값도 + · 2번 연속
//     🪝 대기는 어느 쪽에도 안 셈 (기다려서 산 결과는 증명에 안 넣음 · 안 산 것으로 셈)
//  ⑥ 실전 (⚙ inspectPanel 자동 · ⚡스캘핑): 회의실이 사기로 했는데 '안 사기' → 안 삼 · '🪝 대기' → 🪝 눌림 대기 (위로 돌파 대기는 안 씀)
//     되돌리기: 최근 14일 실전 거부 평균 < 0 이고 t ≤ −1 → 그림자로 (새 버전으로 처음부터 다시 증명)
import { load, save } from './store.js';
import { preds } from './journal.js';
import { CATALOG, CAT, COMBOS, STAFF, numTable, verifyClaim, loadCal, numCalNow, recalibrate, ruleKo, clusterRows, REPLAY } from './numbers.js';
import { nameOf } from './names.js';
import { isScalp } from './sim.js';
import { CHASE, chaseDepth, chaseTune, chaseLog } from './entry.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
export const kstDay = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');

// ── ① 검사관 ────────────────────────────────────────────────────────────────
// 숫자 묶음 (🧮 CATALOG 키): 차트 꼭대기 · 거래·체결 · 시장 · 남는 몫 · 직원 점수
const EXT = ['r5', 'r15', 'r30', 'r60', 'atrMove', 'pos', 'rsi', 'vwap', 'box', 'upBars', 'ema', 'trend'];
const FLOW = ['valX', 'volX', 'buy', 'buy1', 'pace', 'depth'];
const MKT = ['btc15', 'kgap', 'fund', 'oi', 'spread', 'noise20'];
const VALUE = ['rr', 'tpRoom', 'upLeft', 'bnLeft', 'wall', 'stopAtr', 'reMin', 'edge', 'knnEv', 'knnWin', 'mcEv'];
const sc = ks => ks.map(k => `sc_${k}`);
const ALL = CATALOG.map(d => d.key);
const HOTX = ['r15_buyLo', 'box_valLo', 'vwap_valLo', 'val_buyLo', 'pos_rsiHot'];
// 자기 숫자 = 규칙을 쓸 수 있는 칸 (hi: '이상' 규칙 · lo: '이하' 규칙 · combos: 두 숫자 함께) · 쪽(pro·con)마다 (숫자, 방향) 주인은 하나
const I = (id, code, ico, ko, side, ask, hi, lo, combos) => Object.freeze({
  id, code, ico, ko, side, ask, hi: Object.freeze(hi), lo: Object.freeze(lo), combos: Object.freeze(combos),
  keys: Object.freeze([...new Set([...hi, ...lo, ...combos.flatMap(c => { const x = COMBOS.find(y => y.id === c); return x ? [x.metric, x.and.metric] : []; })])].filter(k => CAT[k])),
});
export const INSPECTORS = Object.freeze([
  I('go', 'g', '🚀', '이어가는 힘', 'pro', '오르는 힘·돈이 이어지나', [...EXT, ...FLOW, ...MKT, ...sc(['TARO', 'TC', 'DIANA', 'TAPE', 'Q'])], [], HOTX),
  I('room', 'r', '💰', '남는 몫', 'pro', '사고 나서 남을 몫이 있나 (덜 오른·조용한 후보 포함)', [...VALUE, ...sc(['NOVA', 'LEVI', 'VIBE'])], ALL, ['calm_buyHi']),
  I('top', 't', '🏔', '꼭대기', 'con', '이미 꼭대기를 쫓고 있나', [...EXT, 'btc15', 'kgap', 'fund', 'oi', ...sc(['TARO', 'TC', 'VIBE', 'Q'])], ['rr', 'tpRoom', 'upLeft', 'bnLeft', 'wall', 'stopAtr'], ['pos_rsiHot']),
  I('fake', 'k', '🎭', '가짜 신호', 'con', '좋아 보이는 신호가 가짜인가 (돈·체결이 안 따라옴)', [...FLOW, 'spread', 'noise20', ...VALUE, ...sc(['DIANA', 'TAPE', 'NOVA', 'LEVI'])],
    [...EXT, ...FLOW, ...MKT, 'reMin', 'edge', 'knnEv', 'knnWin', 'mcEv', ...sc(STAFF)], ['r15_buyLo', 'box_valLo', 'vwap_valLo', 'val_buyLo', 'calm_buyHi']),
]);
export const INSP_BY = Object.freeze(Object.fromEntries(INSPECTORS.map(x => [x.id, x])));
export const VERDICT_KO = { B: '사기', N: '안 사기', W: '🪝 대기' };
// gap: 안 사기 − 사기 차이 · sMax: 검사관 세기 한도 · strC/strT: 규칙 세기 1 이 되는 차이(%p)·t · wDen·shrink·wMax·wMinB: 무게 · hot: 너무 자주 말함 경고 · fTop: 기록할 규칙 수
export const INSP = { gap: 0.25, sMax: 1.5, decay: 0.5, strC: 0.5, strT: 3, wDen: 0.4, shrink: 8, wMax: 2, wMinB: 3, hot: 0.9, fTop: 6 };
// 이 규칙의 주인 검사관 id (쪽이 다르거나 목록 밖이면 null)
export function ownerOf(rule) {
  if (!rule || (rule.side !== 'pro' && rule.side !== 'con')) return null;
  const x = INSPECTORS.find(i => i.side === rule.side && (rule.and ? i.combos.includes(rule.id) : (rule.op === '>=' ? i.hi : rule.op === '<=' ? i.lo : []).includes(rule.metric)));
  return x ? x.id : null;
}
// 규칙 세기 0~1: 차이 0.5%p · t 3 이면 1
export const ruleStr = r => r3(clamp(Math.abs(+r?.contrast || 0) / INSP.strC, 0, 1) * clamp(Math.abs(+r?.t || 0) / INSP.strT, 0, 1));
// '이미 오름' 규칙 (🏔 이 이끈 안 사기 → 🪝 대기): 차트 꼭대기 숫자 '이상' · 1시간 꼭대기+RSI
const isExt = r => !!r && ((!r.and && r.op === '>=' && EXT.includes(r.metric)) || r.id === 'pos_rsiHot');
// 검사관이 보는 표: 자기 숫자 칸만 (나머지는 아예 없음 → 다른 숫자 규칙은 검산에서 'offlist')
export const ownTable = (insp, table) => Object.fromEntries(insp.keys.filter(k => table && k in table).map(k => [k, table[k]]));
export function inspectOne(insp, table, cal) {
  const own = ownTable(insp, table), fired = [];
  for (const r of cal?.rules || []) {
    if (ownerOf(r) !== insp.id) continue;
    const c = verifyClaim(r, own);
    if (c.ok === 'ok') fired.push({ id: r.id, s: ruleStr(r), rule: r, v: c.v, v2: c.v2 });
  }
  fired.sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const S = Math.min(INSP.sMax, fired.reduce((t, f, i) => t + f.s * INSP.decay ** i, 0));
  return { id: insp.id, S: r3(S), fired, own };
}
const wOf = (W, id) => { const w = +W?.[id]; return fin(w) ? clamp(w, 0, INSP.wMax) : 1; };
// 검사 + 판정 (순수): table = numTable · cal = 🧮 고정 규칙 · W = { go, room, top, fake } 무게 (없으면 1) → null (규칙 없음) | { v, P, C, f, i, by }
export function inspect(table, cal, W = {}) {
  if (!cal || !Array.isArray(cal.rules)) return null;
  const by = INSPECTORS.map(x => ({ ...inspectOne(x, table, cal), side: x.side, w: wOf(W, x.id) }));
  const sum = side => by.filter(b => b.side === side).reduce((t, b) => t + b.w * b.S, 0);
  const P = r2(sum('pro')), C = r2(sum('con'));
  let v = 'B';
  if (C - P >= INSP.gap - 1e-9 && C > 0) {
    const lead = by.filter(b => b.side === 'con').sort((a, b) => b.w * b.S - a.w * a.S)[0];
    v = lead.id === 'top' && isExt(lead.fired[0]?.rule) ? 'W' : 'N';
  }
  const all = by.flatMap(b => b.fired).sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { v, P, C, f: all.slice(0, INSP.fTop).map(x => x.id), i: by.filter(b => b.fired.length).map(b => INSP_BY[b.id].code).join(''), by };
}

// ── ③ 무게 · ⑤ 증명 (순수) ──────────────────────────────────────────────────
// 문턱 위 · 채점된(xr) · 검사팀 기록(ip · pv ≥ 1) TEAM 줄 → 같은 코인 60분 안 재회의는 첫 번만 · w = −2~+2.5% 로 자른 xr
export function ipRows(list = [], filt = null, scored = true) {
  const rows = [];
  for (const p of list || []) {
    if (p?.src !== 'TEAM' || !p.ip || !((p.ip.pv ?? 0) >= 1) || p.expired || !fin(p.total) || !fin(p.need) || p.total < p.need) continue;
    if (scored && !fin(p.xr)) continue;
    const t = Date.parse(p.at); if (!fin(t) || (filt && !filt(p))) continue;
    rows.push({ t, m: p.market, p, y: fin(p.xr) ? p.xr : null, w: fin(p.xr) ? clamp(p.xr, REPLAY.lo, REPLAY.hi) : null });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin);
}
// 검사관마다 '말했을 때 − 안 말했을 때' (쪽 부호 곱한 결과) 를 한국 날짜 칸별로 → m · se · B → 줄인 m̃ → 무게
export function inspWeights(list = preds(), filt = null) {
  const rows = ipRows(list, filt), out = {};
  for (const x of INSPECTORS) {
    const sg = x.side === 'pro' ? 1 : -1, days = new Map();
    let nF = 0;
    for (const r of rows) {
      const on = String(r.p.ip.i || '').includes(x.code), d = kstDay(r.t), o = days.get(d) || { a: [], b: [] };
      (on ? o.a : o.b).push(sg * r.w); days.set(d, o); if (on) nF++;
    }
    const dc = [...days.values()].filter(o => o.a.length && o.b.length).map(o => mean(o.a) - mean(o.b));
    const B = dc.length, m = B ? mean(dc) : 0, mt = B >= INSP.wMinB ? m * B / (B + INSP.shrink) : 0;
    out[x.id] = { w: r2(clamp(1 + mt / INSP.wDen, 0, INSP.wMax)), m: r3(m), mt: r3(mt), se: B >= 2 ? r3(sd(dc) / Math.sqrt(B)) : null, B, n: rows.length, nF, rate: rows.length ? Math.round(nF / rows.length * 100) : null };
  }
  return out;
}
export const wOnly = W => Object.fromEntries(INSPECTORS.map(x => [x.id, W?.[x.id]?.w ?? 1]));

// Student t: 한쪽 꼬리 확률 · 기준값 (불완전 베타 · 숫자 계산만)
function lgamma(x) {
  const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1; let a = 0.99999999999980993; const t = x + 7.5;
  for (let i = 0; i < 8; i++) a += g[i] / (x + i + 1);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function betacf(a, b, x) {
  const TINY = 1e-300; let c = 1, d = 1 - (a + b) * x / (a + 1); if (Math.abs(d) < TINY) d = TINY; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break;
  }
  return h;
}
function ibeta(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
export const tTail = (t, df) => (!(t > 0) ? (t < 0 ? 1 - tTail(-t, df) : 0.5) : 0.5 * ibeta(df / 2, 0.5, df / (df + t * t)));
const tMemo = new Map();
export function tCrit(p, df) {
  if (!(df >= 1) || !(p > 0 && p < 0.5)) return null;
  const k = `${p}|${df}`; if (tMemo.has(k)) return tMemo.get(k);
  let lo = 0, hi = 1000;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (tTail(mid, df) > p) lo = mid; else hi = mid; }
  const v = +((lo + hi) / 2).toFixed(3); tMemo.set(k, v); return v;
}
export const PROOF = { minN: 20, minDays: 10, p: 0.01, looks: 2, krw: 459, revDays: 14, revT: -1, revB: 3 };
const aceIdx = list => { const s = new Set(); for (const p of list || []) if (p?.src === 'ACE' && p.verdict === 'BUY') s.add(`${p.at}|${p.market}`); return s; };
// 회의실이 사기로 함: 승우 최종 예측(같은 회의 시각 + 코인)이 매수 · ip.a = 기록 때 남긴 같은 표시 (승우 기록이 먼저 지워져도 남게)
export const roomBuy = (p, idx) => p?.ip?.a === 1 || !!idx?.has(`${p?.at}|${p?.market}`);
// 거부 묶음: 이 버전(pv) · 회의실 매수 · 검사팀 '사기' 아님 (안 사기 · 🪝 대기) · 채점된 문턱 위
export function vetoRows(list = [], pv = null, filt = null) {
  const idx = aceIdx(list);
  return ipRows(list, p => (pv == null || p.ip.pv === pv) && p.ip.v !== 'B' && roomBuy(p, idx) && (!filt || filt(p)));
}
// 거부권 성적 (순수): 값 = −xr (자른 것) · 날짜별 평균으로 t · 기준 = 한쪽 p 0.01 (자유도 날짜−1) · 시간 순 앞·뒤 절반 · 안 자른 평균 부호
export function proofStats(rows = []) {
  const n = rows.length, days = new Map();
  for (const r of rows) { const d = kstDay(r.t); if (!days.has(d)) days.set(d, []); days.get(d).push(-r.w); }
  const dm = [...days.values()].map(mean), B = dm.length, m = B ? mean(dm) : null, se = B >= 2 ? sd(dm) / Math.sqrt(B) : null;
  const t = m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0;
  const crit = B >= 2 ? tCrit(PROOF.p, B - 1) : null, h = Math.floor(n / 2), avg = a => (a.length ? mean(a.map(r => -r.w)) : null);
  const h1 = avg(rows.slice(0, h)), h2 = avg(rows.slice(h)), raw = n ? mean(rows.map(r => -r.y)) : null, all = avg(rows);
  const ok = n >= PROOF.minN && B >= PROOF.minDays && t != null && crit != null && t >= crit && h1 > 0 && h2 > 0 && raw > 0;
  return { n, B, day: r3(m), mean: r3(all), krw: all == null ? null : Math.round(all * PROOF.krw), t: r2(t), crit, h1: r3(h1), h2: r3(h2), raw: r3(raw), ok };
}
// 되돌리기: 실전(since 뒤) 최근 14 한국 날짜 거부 → 날짜 칸 3개↑ · 평균 < 0 · t ≤ −1
export function revertStats(list, st, now = Date.now()) {
  const from = kstDay(now - (PROOF.revDays - 1) * 86400e3);
  const s = proofStats(vetoRows(list, st?.pv, p => Date.parse(p.at) >= (st?.since ?? 0) && kstDay(Date.parse(p.at)) >= from));
  return { ...s, bad: s.B >= PROOF.revB && s.day < 0 && s.t != null && s.t <= PROOF.revT };
}

// ── 상태 (폰 저장 'inspPanel' · 작은 객체 하나 · 백업에 들어감) ────────────────
//  { pv, calPv, at, w: {go,room,top,fake}, mode: 'shadow'|'live', since, looks, day(마지막 하루 확인 한국 날짜), last(그때 숫자), rev(마지막 되돌림), hist: [최근 12개] }
export const INSP_KEY = 'inspPanel';
const HIST = 12;
export const inspState = () => { try { const s = load(INSP_KEY, null); return s && typeof s === 'object' && fin(s.pv) ? s : null; } catch { return null; } };
const lazy = l => { let v, done = false; return () => (done ? v : (done = true, v = typeof l === 'function' ? l() : l)); };
const histAdd = (st, e) => { st.hist = [e, ...(Array.isArray(st.hist) ? st.hist : [])].slice(0, HIST); };
// 새 버전: 무게를 지금까지 기록으로 새로 (그 전 버전들의 기록 · 처음엔 모두 1) · 그림자부터 · 연속 통과 0
function newPv(prev, cal, list, now, k, why) {
  let W = {};
  try { W = wOnly(inspWeights(list())); } catch { W = wOnly({}); }
  const st = { pv: (prev?.pv || 0) + 1, calPv: cal.pv, at: now, w: W, mode: 'shadow', since: null, looks: 0, day: kstDay(now), last: null, rev: k === 'revert' ? now : prev?.rev ?? null, hist: prev?.hist || [] };
  histAdd(st, { at: now, k, pv: st.pv, why });
  return st;
}
// 지금 🧮 규칙과 맞춤: 규칙이 처음 생기거나 바뀌었으면 새 버전 (그림자부터) · 규칙이 없으면 null (검사관 조용) · list: 배열 또는 함수(필요할 때만 읽음)
export function inspSync(cal = loadCal(), list = preds, now = Date.now()) {
  if (!cal) return null;
  const st = inspState();
  if (st && st.calPv === cal.pv) return st;
  const nx = newPv(st, cal, lazy(list), now, st ? 'recal' : 'new', st ? `🧮 규칙이 바뀜 (v${st.calPv} → v${cal.pv}) → 그림자부터 다시 증명` : `🧮 규칙 ${cal.rules.length}개로 시작 (그림자)`);
  save(INSP_KEY, nx);
  return nx;
}
// 하루 한 번 (한국 날짜가 바뀐 뒤 첫 회의): 그림자면 증명 확인(2번 연속 통과 → 실전) · 실전이면 되돌리기 확인 · ⚙ 끔이면 안 함
export function inspDaily(cfg = {}, list = preds, now = Date.now(), cal = loadCal()) {
  if (cfg?.inspectPanel === 'off') return null;
  const L = lazy(list);
  let st = inspSync(cal, L, now);
  if (!st) return null;
  const today = kstDay(now);
  if (st.day === today) return st;
  st = { ...st, day: today };
  if (st.mode === 'live') {
    const rv = revertStats(L(), st, now);
    st.last = { n: rv.n, B: rv.B, day: rv.day, t: rv.t, at: now, rev: 1 };
    if (rv.bad) st = newPv(st, cal, L, now, 'revert', `실전 거부 최근 ${PROOF.revDays}일 ${rv.n}묶음 평균 ${rv.day}%p · t ${rv.t} → 그림자로 되돌림 (새 버전으로 다시 증명)`);
  } else {
    const g = proofStats(vetoRows(L(), st.pv));
    st.looks = g.ok ? (st.looks || 0) + 1 : 0;
    st.last = { n: g.n, B: g.B, day: g.day, mean: g.mean, t: g.t, crit: g.crit, ok: g.ok, at: now };
    if (st.looks >= PROOF.looks) { st.mode = 'live'; st.since = now; histAdd(st, { at: now, k: 'live', pv: st.pv, why: `증명됨: 거부 ${g.n}묶음 · ${g.B}일 · t ${g.t} ≥ ${g.crit} · 앞뒤 절반 + · ${PROOF.looks}번 연속 → 실전 거부권` }); }
  }
  save(INSP_KEY, st);
  return st;
}
// 🔍 다시 맞추기 (카드 버튼): 🧮 규칙을 지금 기록으로 다시 (모자라면 그대로) + 무게 새로 → 새 버전 · 그림자부터 다시 증명
export function inspRecal(list = preds(), now = Date.now()) {
  let made = null;
  try { made = recalibrate(list, now); } catch { made = null; }
  const cal = made || loadCal();
  if (!cal) return { ok: false, msg: '🧮 규칙이 아직 없어 그대로예요 (기록 모으는 중).' };
  const st = newPv(inspState(), cal, () => list, now, 'recal', made ? `다시 맞추기: 🧮 규칙 ${cal.rules.length}개 (v${cal.pv}) + 무게 새로` : '다시 맞추기: 무게만 새로 (🧮 규칙은 기록이 모자라 그대로)');
  save(INSP_KEY, st);
  return { ok: true, st, msg: `✓ 새 버전 v${st.pv}: 그림자부터 다시 증명해요.` };
}
// 실전으로 쓸 수 있나 (⚙ 자동 · ⚡스캘핑)
export const inspLive = cfg => (cfg?.inspectPanel ?? 'auto') === 'auto' && isScalp(cfg || {});

// 점수판 한 줄 검사: 규칙·상태가 없으면 null · 있으면 { ip (기록용 작은 것), r (자세한 것: 화면·말풍선용) }
export function inspRow(table, cal, st) {
  if (!cal || !st || st.calPv !== cal.pv) return null;
  const r = inspect(table, cal, st.w);
  if (!r) return null;
  return { ip: { v: r.v, P: r.P, C: r.C, pv: st.pv, ...(r.f.length ? { f: r.f } : {}), ...(r.i ? { i: r.i } : {}) }, r };
}
// 말풍선 주장: 쪽 규칙 중 센 것 2개 "뜻 기준 (지금 값)"
const unit = k => CAT[k]?.unit || '';
export function claimKo(r, side = 'con', n = 2) {
  const fs = (r?.by || []).filter(b => b.side === side).flatMap(b => b.fired).sort((a, b) => b.s - a.s).slice(0, n);
  return fs.map(f => `${ruleKo(f.rule)} (지금 ${f.v}${unit(f.rule.metric)}${f.rule.and && f.v2 != null ? ` · ${f.v2}${unit(f.rule.and.metric)}` : ''})`).join(' · ');
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 회의·매매로 안 던짐 ──
export const methods = {
  // 회의 기록 직전 한 번: 하루 확인 + 줄마다 검사할 함수 (b → { ip } 또는 {}) · 같은 코인 회의 결과(res·others·extras)에 r.ip · r.ipd 를 붙임
  inspPrep(res, snap, now = Date.now()) {
    const none = () => ({});
    try {
      if (this.cfg?.inspectPanel === 'off') return none;
      const cal = loadCal(), st = inspDaily(this.cfg, preds, now, cal);
      if (!st || !cal || st.calPv !== cal.pv) return none;
      const rs = [res, ...(res?.others || []), ...(res?.extras || [])].filter(r => r?.market);
      const buy = new Set(rs.filter(r => r.ace?.decision === 'BUY').map(r => r.market));
      return b => {
        try {
          const pick = snap?.picks?.find(p => p.market === b.market);
          if (!pick) return {};
          let btc15 = b.rk?.btc ?? null; if (btc15 == null) try { btc15 = this.btc15?.() ?? null; } catch { btc15 = null; }
          let reMin = null; try { reMin = this.reOf?.(b.market)?.re ?? null; } catch { reMin = null; }
          const x = inspRow(numTable(pick, { parts: b.parts || {}, btc15, btcK: snap?.market?.btcKimchi ?? null, reMin }), cal, st);
          if (!x) return {};
          const ip = { ...x.ip, ...(buy.has(b.market) ? { a: 1 } : {}) };
          for (const r of rs) if (r.market === b.market) { r.ip = ip; r.ipd = x.r; }
          return { ip };
        } catch { return {}; }
      };
    } catch { return none; }
  },
  // 실전 거부권 (propose 가 회의실 매수 결정 뒤 부름): null = 예전 그대로 · 'N' = 안 삼 · 'W' = 🪝 눌림 대기 (canWait 아니면 'N')
  inspVeto(res, canWait = false) {
    try {
      const ip = res?.ip;
      if (!ip || ip.v === 'B' || !inspLive(this.cfg)) return null;
      const st = inspState();
      if (!st || st.mode !== 'live' || st.pv !== ip.pv) return null;
      return ip.v === 'W' && canWait ? 'W' : 'N';
    } catch { return null; }
  },
  inspNo(res) {
    try { const c = claimKo(res?.ipd); this.ui.say('ZEN', `🔍 검사팀: 안 사기 (주장 ${c || res?.ip?.f?.join(', ') || '—'}) · ${res?.name || ''}은 회의실이 사기로 했지만 이번엔 안 삽니다 (사기 ${res?.ip?.P ?? 0} vs 안 사기 ${res?.ip?.C ?? 0}).`); } catch { /* 말풍선 실패해도 안 삼 */ }
    try { return this.noAgain(res.pick, 'insp'); } catch { return 'insp'; }
  },
  // 🪝 대기: 이미 만든 매수(pending)를 🪝 추격 대기와 같은 방식으로 (손절 폭 × 깊이 · 5분 · 🔬 부검 눌림과 겹치면 깊은 값 하나) · 짝 기록(🪝 깊이 조정용)은 안 남김
  inspChase(res, price, sz, autDip = 0, now = Date.now()) {
    try {
      const p = this.st.pending;
      if (!p || !(sz?.stopPct > 0) || !(price > 0)) return false;
      let f = CHASE.f0; try { f = chaseTune(chaseLog()).f ?? CHASE.f0; } catch { f = CHASE.f0; }
      const dd = Math.max(chaseDepth(f, sz.stopPct), autDip || 0), px = price * (1 - dd / 100);
      p.dip = { since: now, d: dd, px, until: now + CHASE.waitMin * 60e3, chase: 1, f, ip: 1, ...(autDip ? { aut: autDip } : {}) };
      this.save();
      const c = claimKo(res?.ipd);
      this.ui.say('ZEN', `🔍 검사팀: 🪝 대기 (주장 ${c || '—'}) · ${res.name} 바로 안 사고 ${dd}% 아래 ${(+px.toPrecision(6)).toLocaleString()}원에 오면 삽니다 (${CHASE.waitMin}분 · 위로 돌파 대기는 안 해요).`);
      return true;
    } catch { return false; }
  },
};

// ── 📸 · 📋 한 줄 ──────────────────────────────────────────────────────────
export function inspSummary(cfg = {}, list = preds(), now = Date.now()) {
  if (cfg?.inspectPanel === 'off') return { off: true };
  const cal = loadCal(), st = cal ? inspSync(cal, list, now) : null;
  if (!st) return { st: null };
  return { st, g: proofStats(vetoRows(list, st.pv)), act: st.mode === 'live' && inspLive(cfg) };
}
export function inspKit(cfg = {}, list = preds(), now = Date.now()) {
  const s = inspSummary(cfg, list, now);
  if (s.off) return ['⚙ 끔', ''];
  if (!s.st) return ['모으는 중', '🧮 규칙이 생기면 시작'];
  const st = s.st, g = s.g;
  const state = st.mode === 'live' ? (s.act ? '✓ 실전 거부권' : cfg?.inspectPanel === 'shadow' ? '증명됨 (⚙ 그림자)' : '증명됨 (⚡스캘핑에서만)') : '👻 그림자';
  return [state, `v${st.pv} · 거부 ${g.n}/${PROOF.minN}묶음 · ${g.B}/${PROOF.minDays}일 · t ${g.t ?? '—'}`];
}

// ── 기록 탭 카드 '🔍 검사팀 (코드 · 0원)' ────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}`);
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
const staffKo = k => (k === 'TC' ? `${nameOf('TARO')}(코드)` : k === 'Q' ? '후보 품질' : nameOf(k));
const ruleOf = (cal, id) => (cal?.rules || []).find(r => r.id === id);
const idKo = (cal, id) => { const r = ruleOf(cal, id); return r ? `${r.side === 'pro' ? '👍' : '👎'} ${ruleKo(r)}` : id; };
// list: 예측 기록 · cfg: 설정 · msg: '다시 맞추기' 뒤 한 줄
export function inspCard(list = preds(), cfg = {}, now = Date.now(), msg = '') {
  const off = cfg?.inspectPanel === 'off', note = msg ? `<p class="note">${esc(msg)}</p>` : '';
  const who = `<table class="sb"><tr><th>검사관</th><th>쪽</th><th>묻는 것</th></tr>${INSPECTORS.map(x => `<tr><td>${x.ico} ${esc(x.ko)}</td><td>${x.side === 'pro' ? '사기' : '안 사기'}</td><td>${esc(x.ask)}</td></tr>`).join('')}</table>`
    + `<p class="note">검사관은 자기 숫자(🧮 숫자표 일부 · 직원 점수 포함)만 봐요. 점수판 합계·문턱·다른 검사관·뉴스 글·시장 분위기는 안 봐요. 말은 🧮 고정 규칙이 지금 숫자에서 맞을 때만 하고, 숫자는 코드가 다시 확인해요 (AI 0원).</p>`;
  if (off) return `<p><b>⚙ 꺼짐</b> · 검사도 기록도 안 해요 (예전 그대로).</p>${who}${note}`;
  const c = numCalNow(list, now), cal = c.cal;
  if (!cal) return `<p><b>기록 모으는 중</b> · 🧮 규칙이 생기면 (문턱 위 후보 ${c.nAbove}/${c.need}건) 검사관 4명이 말하기 시작해요. 그 전엔 조용해요.</p>${who}${note}`;
  const st = inspSync(cal, list, now) || {};
  const cur = ipRows(list, p => p.ip.pv === st.pv, false), next = inspWeights(list), aidx = aceIdx(list);
  // 상태
  const days = st.at ? Math.max(1, Math.round((now - st.at) / 86400e3)) : 0;
  const state = st.mode === 'live' ? `✓ 실전 거부권 (${st.since ? kst(st.since) : ''}부터)${!inspLive(cfg) ? (cfg?.inspectPanel === 'shadow' ? ' · ⚙ 그림자라 실제로는 안 막음' : ' · ⚡스캘핑에서만 막음') : ''}` : `👻 그림자 ${days}일째${st.rev ? ` (${kst(st.rev)} 되돌림 뒤 다시 증명 중)` : ''}`;
  const head = `<p><b>${esc(state)}</b> · v${st.pv} (${st.at ? kst(st.at) : '—'} 시작 · 🧮 규칙 v${cal.pv} ${cal.rules.length}개)<br><small class="muted">다음 확인: 한국 날짜가 바뀐 뒤 첫 회의 · ${st.mode === 'live' ? `최근 ${PROOF.revDays}일 실전 거부가 평균 손해이고 t ≤ ${PROOF.revT}이면 그림자로 되돌려요` : `거부 ${PROOF.minN}묶음·${PROOF.minDays}일 넘고 t가 기준 넘기를 ${PROOF.looks}번 연속이면 실전`}. 검사팀은 회의실이 사기로 한 것을 막기만 하고, 더 사는 일은 없어요.</small></p>`;
  // 검사관 표
  const rate = x => (cur.length ? Math.round(cur.filter(r => String(r.p.ip.i || '').includes(x.code)).length / cur.length * 100) : null);
  const hot = [];
  const rows = INSPECTORS.map(x => {
    const rt = rate(x), nx = next[x.id] || {};
    if (rt != null && rt > INSP.hot * 100 && cur.length >= 10) hot.push(`${x.ico} ${x.ko} ${rt}%`);
    const sk = nx.B ? `${sg(nx.mt)}${nx.se != null ? ` ±${nx.se}` : ''} (${nx.B}일)` : '—';
    return `<tr><td>${x.ico} ${esc(x.ko)}</td><td>${rt == null ? '—' : `${rt}%`}</td><td>×${wOf(st.w, x.id)}</td><td class="${cls(nx.mt)}">${esc(sk)}</td><td>×${nx.w ?? 1}</td></tr>`;
  }).join('');
  const tbl = `<table class="sb"><tr><th>검사관</th><th>발언율</th><th>무게</th><th>실력 m̃ ± se</th><th>다음 무게</th></tr>${rows}</table>`
    + `<p class="note">발언율 = 이 버전 문턱 위 후보 ${cur.length}건 중 말한 비율. 실력 = 말했을 때 − 안 말했을 때 결과 차이 (사기 쪽은 +가 좋고, 안 사기 쪽은 손해를 더 잘 집을수록 +) · 날짜 칸 평균을 B/(B+8)로 줄임. 무게는 버전이 바뀔 때만 '다음 무게'로 바뀌어요 (지금은 정보만).</p>`
    + (hot.length ? `<p class="note">⚠ ${esc(hot.join(' · '))}: 90% 넘게 말해서 후보를 잘 못 가려요.</p>` : '');
  // 오늘
  const today = kstDay(now), td = list.filter(p => p?.src === 'TEAM' && p.ip?.pv === st.pv && kstDay(Date.parse(p.at)) === today);
  const up = td.filter(p => fin(p.total) && fin(p.need) && p.total >= p.need), cnt = (a, v) => a.filter(p => p.ip.v === v).length;
  const todayH = `<p>오늘 문턱 위 ${up.length}건: 사기 ${cnt(up, 'B')} · 안 사기 ${cnt(up, 'N')} · 🪝 대기 ${cnt(up, 'W')}<br><small class="muted">문턱 아래까지 전체 ${td.length}건 (사기 ${cnt(td, 'B')} · 안 사기 ${cnt(td, 'N')} · 🪝 대기 ${cnt(td, 'W')})</small></p>`;
  // 회의실과 비교 (이 버전 문턱 위)
  const rb = cur.filter(r => roomBuy(r.p, aidx)), agree = cur.filter(r => roomBuy(r.p, aidx) === (r.p.ip.v === 'B')).length;
  const roomH = `<p>회의실과 같은 결론 ${cur.length ? Math.round(agree / cur.length * 100) : '—'}% (${cur.length}건) · 회의실이 사기로 한 ${rb.length}건 중 검사팀 거부 ${rb.filter(r => r.p.ip.v !== 'B').length}건</p>`;
  // 증명
  const g = proofStats(vetoRows(list, st.pv)), ok = (b, t) => `${b ? '✓' : '✗'} ${t}`;
  const proofH = `<div class="grid3"><div><span>거부 묶음</span><b>${g.n}/${PROOF.minN}</b><span>날짜 ${g.B}/${PROOF.minDays}일</span></div>`
    + `<div><span>아낀 몫 (묶음 평균)</span><b class="${cls(g.mean)}">${g.mean == null ? '—' : `${sg(g.mean)}%p`}</b><span>${g.krw == null ? '—' : `≈ ${sg(g.krw)}원/건`}</span></div>`
    + `<div><span>날짜별 t</span><b>${g.t ?? '—'}</b><span>기준 ${g.crit ?? '—'} (p ${PROOF.p})</span></div></div>`
    + `<p class="note">${esc([ok(g.h1 > 0 && g.h2 > 0, `앞·뒤 절반 ${sg(g.h1)} · ${sg(g.h2)}`), ok(g.raw > 0, `안 자른 평균 ${sg(g.raw)}`), `연속 통과 ${st.mode === 'live' ? PROOF.looks : st.looks || 0}/${PROOF.looks}`].join(' · '))}<br>`
    + `거부 = 회의실(승우)이 사기로 한 후보를 검사팀이 '사기'라고 안 한 것. 아낀 몫 = 그 후보를 "규칙대로 팔았으면"(비용 뺌) 결과의 반대 (손해였으면 +). 1%p ≈ ${PROOF.krw}원. 🪝 대기는 어느 쪽에도 안 셈 (기다려서 산 결과는 안 넣고 안 산 것으로 봐요). 이 버전(v${st.pv}) 기록만 셈.</p>`;
  const live = st.mode === 'live' ? (() => { const rv = revertStats(list, st, now); return `<p class="note">실전 최근 ${PROOF.revDays}일: 거부 ${rv.n}묶음 · ${rv.B}일 · 날짜 평균 ${sg(rv.day)}%p · t ${rv.t ?? '—'} (평균 < 0 이고 t ≤ ${PROOF.revT} 이면 되돌림)</p>`; })() : '';
  // 👥 직원 점수와 같이 보기
  const pool = ipRows(list, null, false), grpB = pool.filter(r => r.p.ip.v === 'B'), grpN = pool.filter(r => r.p.ip.v !== 'B');
  const av = (a, k) => { const v = a.map(r => +r.p.parts?.[k]).filter(fin); return v.length ? r2(mean(v)) : null; };
  const used = {}; for (const r of pool) for (const id of r.p.ip.f || []) if (id.startsWith('sc_')) { const k = id.replace(/^sc_|_(hi|lo)$/g, ''); used[k] = (used[k] || 0) + 1; }
  const staffT = `<table class="sb"><tr><th>직원</th><th>검사팀 사기 후보</th><th>안 사기·대기 후보</th><th>주장에 씀</th></tr>${STAFF.map(k => `<tr><td>${esc(staffKo(k))}</td><td>${sg(av(grpB, k))}</td><td>${sg(av(grpN, k))}</td><td>${used[k] || 0}번</td></tr>`).join('')}</table>`;
  const recent = pool.slice(-5).reverse().map(r => {
    const pt = STAFF.filter(k => fin(+r.p.parts?.[k]) && +r.p.parts[k] !== 0).map(k => `${staffKo(k)} ${sg(+r.p.parts[k])}`).join(' · ') || '직원 점수 0';
    const cl = (r.p.ip.f || []).slice(0, 2).map(id => idKo(cal, id)).join(' / ');
    return `<div class="row"><span>${esc(kst(r.t))} ${esc(String(r.m).replace(/^KRW-/, ''))} · <b>${esc(VERDICT_KO[r.p.ip.v] || r.p.ip.v)}</b> (사기 ${r.p.ip.P} vs 안 사기 ${r.p.ip.C})${roomBuy(r.p, aidx) ? ' · 회의실 매수' : ''}</span><small>👥 ${esc(pt)}${cl ? `<br>🔍 ${esc(cl)}` : ''}${fin(r.p.xr) ? ` · 결과 ${sg(r.p.xr)}%` : ''}</small></div>`;
  }).join('');
  const staffH = `<h3>👥 직원 분석과 같이 보기</h3><p class="note">검사관도 직원 점수(민재·재윤·기찬·헌재·영민·하준 · 민재 코드 · 후보 품질)를 숫자 하나로 봐요 (예: 🏔 은 차트·분위기 점수가 높은데 이미 오른 것, 🎭 은 수급·체결·뉴스 점수가 높은데 돈이 안 따라온 것). 문턱 위 후보 ${pool.length}건에서 검사팀 판정별 직원 평균 점수:</p>${staffT}${recent ? `<h3>최근 문턱 위 후보</h3>${recent}` : ''}`;
  const hist = (st.hist || []).slice(0, 5).map(h => `<div class="row"><span>${esc(kst(h.at))} v${h.pv}</span><small>${esc(h.why || h.k)}</small></div>`).join('');
  return head + who + `<h3>검사관 4명</h3>${tbl}<h3>오늘</h3>${todayH}${roomH}<h3>거부권 증명 (v${st.pv})</h3>${proofH}${live}${staffH}`
    + (hist ? `<h3>바뀐 기록</h3>${hist}` : '')
    + `<div class="btnrow"><button type="button" id="insp-recal">🔍 다시 맞추기</button></div><p class="note">다시 맞추기 = 🧮 규칙을 지금 기록으로 다시 맞추고(모자라면 그대로) 무게도 새로 → 새 버전으로 그림자부터 다시 증명해요.</p>${note}`;
}
