// 🎯 v228.111 유진 손절 공부 + 🧭 유진·지훈 복기 (산 탓 / 판 탓 · 하이쿠 회의)
//  대표님: "유진의 매수법도 손절 날 때마다 자가 학습 및 발전하게 해줘" + 2번 (유진·지훈 같이 복기)
//  · 유진 거래(🎯 데스크 'desk' + 📐 기술 길 'tk:<id>')마다 산 순간 숫자(15분 고점 거리 · 20봉 위치 · RSI · 거래량 배수 · VWAP 거리 · BTC 5분 · 시장 폭 · 호가 단위 …)를 적고
//    보유 중·판 뒤 30분 값 길을 15초마다 적음 → 판 뒤 '손절 노트' (원인 · 🧭 산 탓/판 탓) · 이긴 거래도 같은 숫자로 (비교용)
//  · 산 쪽 공부: 원인 규칙(숫자 문턱)마다 그 조건이 있던 거래 vs 없던 거래 (비용 뺀 % · 코인×날 묶음 · 미래 안 봄) → 증명되면 그 길에서 '안 사기'(또는 ×0.5)
//    그림자(기록·채점만) → 증명 → 🧮 심판(refOk 'yl:<길>:<규칙>') → 실전 → 나빠지면 3일 쉼 (새 줄로 다시 증명)
//  · 손절 폭 한 칸 넓히기(돈 위험 그대로 · 크기 줄임) · 눌림 지정가(−0.2% · 3분) 도 같은 길 (손절 원인이 그쪽으로 몰렸을 때만)
//  · 판 쪽 공부 (지훈 매도 공부 · 유진 보유만): 목표 −20% · 반 먼저 · 따라 팔기 넓게/좁게 · 시간 ±50% 를 같은 값 길로 채점 → 증명되면 refOk('jh:<길>:<방식>')
//  · 손절 뒤 1층 대표실 바로 옆 📚 복기·매도실에서 유진·지훈이 만나 복기 (그림만 · 10분에 한 번) · 하루 두 번 (13시·21시) 하이쿠 회의 → 아이디어는 연습 실험으로만 (매매 직접 안 바꿈)
//  · ⚙ yjLearn: 'auto' 그림자 → 증명된 것만 실전 (기본) | 'shadow' 기록·채점만 | 'off' 예전 그대로 (고리가 아무것도 안 함)
//  engine.js · broker.js · notify.js · codebuy.js · techrun.js · techlanes.js 는 안 고침 (엔진 인스턴스 고리만)
import { load, save } from './store.js';
import { tickOf } from './wall.js';
import { breadthOf } from './breadth.js';
import { sigKind } from './deskstop.js';
import { TECH, TECH_BY, FAM } from './techlanes.js';
import { refOk, refCrit } from './labrf.js';
import { capOf, suCapOf } from './setups.js';
import { qaQueue } from './labqa.js';
import { tgSend } from './notify.js';
import { ygLoad, ygK, ygOnClose, ygLine, ygView, YG } from './yjgrow.js'; // 🧠 v228.124 조금씩 반영 · 손절마다 하이쿠 규칙
import { ybTick, ybSum, ybNotes } from './yjback.js'; // 📚 v228.124 과거 공부
import { yrFacts, yrNext, yrWinLine, yrWinSave } from './yjrv.js'; // 🧭 v228.128 복기 업그레이드 (뭐가 달랐나 · 다음엔 이렇게 · 이긴 복기)

export const YL = Object.freeze({
  key: 'yjlSt', logKey: 'yjlLog', keep: 300, sampleMs: 15e3, postMs: 30 * 60e3, holdMaxMs: 3 * 3600e3, pts: 300,
  minW: 12, minO: 20, tRule: -1.5, tSkip: -2.5, blkMax: 0.5, laneMax: 3, totMax: 12, shKeep: 40,
  revN: 15, revB: 30, revT: -1, restMs: 3 * 864e5, blkKeep: 40,
  domN: 20, domPct: 0.4, jhN: 20, jhT: 1.5, widK: 1.25, widMax: 2.5, pbPct: 0.2, pbMs: 180e3,
  revGapMs: 10 * 60e3, learnMs: 10 * 60e3, meetH: Object.freeze([13, 21]), meetMin: 3, capKRW: 25, estKRW: 4, maxTokens: 3000,
  altKey: 2, altMax: 6, fwA: 0.1,
  who: 'YJM', model: 'claude-haiku-5-5', effort: 'medium', timeoutMs: 90e3, deskMm: 20, emitMax: 3000,
});
export const YL_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const ylMode = cfg => (YL_MODES.includes(cfg?.yjLearn) ? cfg.yjLearn : 'auto');
const fin = Number.isFinite, num = v => typeof v === 'number' && fin(v);
const r2 = x => (num(x) ? Math.round(x * 100) / 100 : null), r3 = x => (num(x) ? Math.round(x * 1e3) / 1e3 : null);
const HOUR = 3600e3;
export const kstHour = ms => new Date(+ms + 9 * HOUR).getUTCHours();
export const kstDay = ms => new Date(+ms + 9 * HOUR).toISOString().slice(0, 10);
const hhmm = ms => new Date(+ms + 9 * HOUR).toISOString().slice(11, 16);
const sg = (v, d = 2) => (v == null || !fin(+v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);
const won = v => `${+v >= 0 ? '+' : '−'}${Math.abs(Math.round(+v || 0)).toLocaleString('ko-KR')}원`;
const isYjVia = via => via === 'desk' || (typeof via === 'string' && via.startsWith('tk:'));
export { isYjVia };
const tkIdOfVia = via => (typeof via === 'string' && via.startsWith('tk:') ? via.slice(3) : null);
const STOP_W = new Set(['stop', 'trailstop', 'bestop']);
export const isStopT = t => STOP_W.has(String(t?.restWhy || t?.why || ''));
// 🧭 v228.121 이긴 손절류(추적 손절·본전 보호가 이익에서 팔림)는 '손절'이 아님 → 복기 안 함 (노트는 공부용으로 그대로 적음)
//  19:29 새턴 +0.22% 추적 손절이 '(손절)' 복기 · '🧭 아직 모름: 이김' 으로 나왔던 것 고침
export const ylWin = n => num(n?.d) && n.d > 0;
export const isLossStop = n => STOP_W.has(String(n?.w || '')) && !ylWin(n); // 복기·회의·손절 수는 이것만
export const ylWinKo = n => (n?.w === 'bestop' ? '본전 보호' : STOP_W.has(String(n?.w || '')) ? '추적 익절' : '판 거래');
const NAME_PFX = /^\s*(?:👀\s*지훈|🎯\s*유진)\s*:\s*/u; // 대본 한 줄 앞에 이름이 또 붙지 않게 (화면이 이름을 붙임)
export const ylNoName = t => { let x = String(t ?? ''); while (NAME_PFX.test(x)) x = x.replace(NAME_PFX, ''); return x; };

// ── 통계 (작게)
export function ylStat(xs) {
  const a = (xs || []).filter(num), n = a.length;
  if (!n) return { n: 0, mean: null, sd: null, t: null };
  const mean = a.reduce((s, x) => s + x, 0) / n;
  if (n < 2) return { n, mean, sd: null, t: null };
  const sd = Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1));
  return { n, mean, sd, t: sd > 0 ? mean / (sd / Math.sqrt(n)) : null };
}
// 코인 × 날 묶음 평균 (같은 날 같은 코인 여러 번은 하나로)
export function ylClusters(rows, val = r => r.d) {
  const g = new Map();
  for (const r of rows) { const v = val(r); if (!num(v)) continue; const k = `${r.m}|${kstDay(r.a)}`; const x = g.get(k) || [0, 0]; x[0] += v; x[1]++; g.set(k, x); }
  return [...g.values()].map(([s, n]) => s / n);
}

// ── 산 순간 숫자 (순수 · S = 1분봉 칸 {c,h,l,v,n})
export function ylRsi(c, n = 14) {
  if (!c || c.length < n + 1) return null;
  let up = 0, dn = 0;
  for (let i = c.length - n; i < c.length; i++) { const d = c[i] - c[i - 1]; if (d > 0) up += d; else dn -= d; }
  if (up + dn === 0) return 50;
  return 100 - 100 / (1 + up / Math.max(dn, 1e-12));
}
const colsOf = S => {
  if (!S || !(S.n >= 2) || !S.c) return null;
  const n = S.n, sl = (a, k) => Array.from({ length: Math.min(k, n) }, (_, j) => +a[n - Math.min(k, n) + j]);
  return { n, c: sl(S.c, 61), h: sl(S.h || S.c, 61), l: sl(S.l || S.c, 61), v: sl(S.v || [], 61) };
};
export function ylFeat(S, px, o = {}) {
  const f = {}, C = colsOf(S);
  if (C && px > 0) {
    const { c, h, l, v } = C, k = c.length;
    const rsi = ylRsi(c); if (num(rsi)) f.rsi = Math.round(rsi);
    const h20 = Math.max(...h.slice(-20)), l20 = Math.min(...l.slice(-20)); if (h20 > l20) f.p20 = r2((px - l20) / (h20 - l20));
    const h15 = Math.max(...h.slice(-15)); if (h15 > 0) f.hi15 = r3(Math.max(0, (h15 / px - 1) * 100));
    const vv = v.filter(num); if (vv.length >= 6) { const last = vv.at(-1), base = vv.slice(-21, -1), mb = base.reduce((s, x) => s + x, 0) / base.length; if (mb > 0) f.vr = r2(last / mb); }
    let pv = 0, vs = 0; for (let j = 0; j < k; j++) { const vol = +v[j] || 0; pv += c[j] * vol; vs += vol; } if (vs > 0) f.vw = r2((px / (pv / vs) - 1) * 100);
    if (k >= 6 && c[k - 6] > 0) f.r5 = r2((px / c[k - 6] - 1) * 100);
    let ar = 0, an = 0; for (let j = Math.max(0, k - 14); j < k; j++) if (c[j] > 0) { ar += (h[j] - l[j]) / c[j] * 100; an++; } if (an) f.atr = r3(ar / an);
  }
  if (num(o.btc)) f.btc = r2(o.btc);
  if (num(o.br)) f.br = Math.round(o.br);
  if (num(o.sp) && o.sp >= 0) f.sp = r3(o.sp);
  if (num(o.sl)) f.sl = r3(o.sl);
  if (num(o.tg)) f.tg = r3(o.tg);
  f.h = kstHour(o.now ?? Date.now());
  if (px > 0) { const tp = tickOf(px) / px * 100; if (tp > 0) { f.tkp = r3(tp); if (num(o.sl)) f.stT = r2(o.sl / tp); if (num(f.sp)) f.spT = r2(f.sp / tp); } }
  return f;
}

// ── 원인 규칙 후보 (숫자 문턱 · 고정 격자)
const isN = v => num(v);
const HB = [[0, 6], [6, 9], [9, 12], [12, 15], [15, 18], [18, 21], [21, 24]];
export const YL_RULES = Object.freeze([
  { id: 'hi02', ko: '15분 고점 0.2% 안이면', cz: 'top', f: x => isN(x.hi15) && x.hi15 <= 0.2 },
  { id: 'p85', ko: '20봉 꼭대기 85%↑면', cz: 'top', f: x => isN(x.p20) && x.p20 >= 0.85 },
  { id: 'rsi70', ko: 'RSI 70↑면', cz: 'top', f: x => isN(x.rsi) && x.rsi >= 70 },
  { id: 'r5up', ko: '5분 +1.5%↑ 오른 뒤면', cz: 'top', f: x => isN(x.r5) && x.r5 >= 1.5 },
  { id: 'vw1', ko: 'VWAP 위 +1%↑면', cz: 'top', f: x => isN(x.vw) && x.vw >= 1 },
  { id: 'vol4', ko: '거래량 4배↑ 튀면', cz: 'fake', f: x => isN(x.vr) && x.vr >= 4 },
  { id: 'rsi30', ko: 'RSI 30↓ 떨어지는 중이면', cz: 'fake', f: x => isN(x.rsi) && x.rsi <= 30 },
  { id: 'btcN', ko: 'BTC 5분 −0.2%↓면', cz: 'mkt', f: x => isN(x.btc) && x.btc <= -0.2 },
  { id: 'brL', ko: '시장 폭 35%↓면', cz: 'mkt', f: x => isN(x.br) && x.br < 35 },
  { id: 'tick3', ko: '손절이 3틱 안이면', cz: 'tick', f: x => isN(x.stT) && x.stT < 3 },
  { id: 'sp2', ko: '호가 차 2틱↑면', cz: 'slip', f: x => isN(x.spT) && x.spT >= 2 },
  ...HB.map(([a, b]) => ({ id: `h${a}`, ko: `${a}~${b}시면`, cz: 'hr', f: x => isN(x.h) && x.h >= a && x.h < b })),
].map(r => Object.freeze(r)));
export const YL_RULE_BY = Object.freeze(Object.fromEntries(YL_RULES.map(r => [r.id, r])));

// ── 원인 (손절 노트) · 🧭 산 탓 / 판 탓
export const CZ_KO = Object.freeze({ top: '꼭대기 매수', flat: '산 뒤 못 오름', fake: '신호 바로 꺾임', tight: '손절 너무 좁음 (판 뒤 목표 감)', tick: '호가 단위 대비 손절 좁음', mkt: '시장 같이 빠짐', slip: '손절 미끄러짐', gave: '오른 걸 다 내줌', early: '너무 일찍 팖', hr: '나쁜 시간' });
export const ATT_KO = Object.freeze({ B: '산 탓', S: '판 탓', M: '둘 다', K: '시장 탓' });
const BUY_CZ = new Set(['top', 'flat', 'fake']), SELL_CZ = new Set(['gave', 'early', 'slip']), BOTH_CZ = new Set(['tight', 'tick']);
// 값 길 P [[초, %(산 값 기준)]] 에서: 판 뒤 최고 · 2분 안 최저
const postHi = (P, exS) => { let hi = null; for (const [s, p] of P || []) if (s > exS && (hi == null || p > hi)) hi = p; return hi; };
const lo2m = P => { let lo = null; for (const [s, p] of P || []) if (s <= 120 && (lo == null || p < lo)) lo = p; return lo; };
export function ylClass(n) {
  const cs = [], f = n.f || {}, stop = STOP_W.has(n.w), x = num(n.x) ? n.x : null, tg = num(n.tg) ? n.tg : null, sl = num(n.sl) ? n.sl : null;
  const ph = num(n.ph) ? n.ph : postHi(n.P, n.exS ?? 1e12), ex = num(n.ex) ? n.ex : null;
  if (stop) {
    if (x != null && x < 0.1) cs.push((isN(f.hi15) && f.hi15 <= 0.3) || (isN(f.p20) && f.p20 >= 0.8) ? 'top' : 'flat');
    const l2 = num(n.l2) ? n.l2 : lo2m(n.P); if (sl && l2 != null && l2 <= -0.5 * sl && !(x != null && x >= 0.2)) cs.push('fake');
    if (tg && ph != null && ph >= tg) cs.push('tight');
    if (isN(f.stT) && f.stT < 3) cs.push('tick');
    if ((num(n.bH) && n.bH <= -0.3) || (num(n.brH) && n.brH <= -15)) cs.push('mkt');
    if ((num(n.oS) && n.oS > 0.3) || (num(n.lag) && n.lag > 20)) cs.push('slip');
    if (tg && x != null && x >= 0.7 * tg) cs.push('gave');
  } else {
    if (tg && x != null && x >= 0.7 * tg && num(n.d) && n.d <= 0.1) cs.push('gave');
    if (tg && ph != null && n.w !== 'target' && ph >= Math.max(tg, (ex ?? 0) + 0.5 * tg)) cs.push('early');
  }
  const b = cs.some(c => BUY_CZ.has(c)), s = cs.some(c => SELL_CZ.has(c)), m = cs.some(c => BOTH_CZ.has(c)), k = cs.includes('mkt');
  const att = (b && s) || (m && (b || s)) ? 'M' : b ? 'B' : s ? 'S' : m ? 'M' : k ? 'K' : '';
  return { cs: [...new Set(cs)], att };
}

// ── 같은 값 길로 다른 방식 채점 (그림자 · 미래 안 봄: 산 뒤 기록한 값 길만)
//  p: { sl, tg, mm(분), trA, trD (따라 팔기: 최고가 trA% 넘은 뒤 trD% 빠지면) } → { p: 판 %(비용 전), why, done }
export function ylSim(P, p) {
  let peak = -Infinity;
  for (const [s, v] of P || []) {
    if (v <= -p.sl) return { p: -p.sl, why: 'stop', done: 1 };
    if (v >= p.tg) return { p: p.tg, why: 'target', done: 1 };
    if (p.trD > 0) { peak = Math.max(peak, v); if (peak >= p.trA && v <= peak - p.trD) return { p: v, why: 'trail', done: 1 }; }
    if (s >= p.mm * 60) return { p: v, why: 'time', done: 1 };
  }
  const last = (P || []).at(-1); return { p: last ? last[1] : 0, why: 'end', done: 0 };
}
export const ALT_KO = Object.freeze({ tg8: '목표 −20%', pt5: '목표 반에서 반 먼저', trW: '따라 팔기 한 칸 넓게', trN: '따라 팔기 한 칸 좁게', tmS: '시간 −50%', tmL: '시간 +50%', wid: '손절 한 칸 넓히기 (크기 줄여 위험 그대로)', pb: '눌림 지정가 (−0.2% · 3분)' });
export const JH_ALTS = Object.freeze(['tg8', 'pt5', 'trW', 'trN', 'tmS', 'tmL']);
export const YJ_ALTS = Object.freeze(['wid', 'pb']);
export function ylGrade(P, { sl, tg, mm, rt = 0.18 } = {}) {
  if (!Array.isArray(P) || P.length < 3 || !(sl > 0) || !(tg > 0) || !(mm > 0)) return null;
  const base = ylSim(P, { sl, tg, mm }), b = base.p, g = {};
  const R = x => r3(x);
  g.tg8 = R(ylSim(P, { sl, tg: tg * 0.8, mm }).p - b);
  { const h = ylSim(P, { sl, tg: tg * 0.5, mm }); g.pt5 = R(h.why === 'target' ? 0.5 * h.p + 0.5 * b - b : 0); }
  const trA = 0.5 * tg, trD = 0.5 * sl, bt = ylSim(P, { sl, tg, mm, trA, trD }).p;
  g.trW = R(ylSim(P, { sl, tg, mm, trA, trD: trD * 1.33 }).p - bt);
  g.trN = R(ylSim(P, { sl, tg, mm, trA, trD: trD * 0.75 }).p - bt);
  g.tmS = R(ylSim(P, { sl, tg, mm: mm * 0.5 }).p - b);
  g.tmL = R(ylSim(P, { sl, tg, mm: mm * 1.5 }).p - b);
  { const s1 = Math.min(YL.widMax, sl * YL.widK), t1 = Math.max(tg, 2 * s1), k = sl / s1; g.wid = R((ylSim(P, { sl: s1, tg: t1, mm }).p - rt) * k - (b - rt)); }
  { // 눌림 지정가: 3분 안 −0.2% 닿으면 그 값에 삼 (그 뒤 값 길을 새 산 값 기준으로) · 안 닿으면 안 삼 (0)
    const j = P.findIndex(([s, v]) => s <= YL.pbMs / 1e3 && v <= -YL.pbPct);
    if (j < 0) g.pb = R(0 - (b - rt));
    else { const k0 = 1 - YL.pbPct / 100, s0 = P[j][0], Q = P.slice(j).map(([s, v]) => [s - s0, r3(((1 + v / 100) / k0 - 1) * 100)]); g.pb = R(ylSim(Q, { sl, tg, mm }).p - rt - (b - rt)); }
  }
  return g;
}

// ── 저장
let LOG = null;
export function ylLog() { if (LOG) return LOG; let v = null; try { v = load(YL.logKey, null); } catch { v = null; } LOG = Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []; return LOG; }
export function ylLogSave(a = ylLog()) { if (a.length > YL.keep) a.splice(0, a.length - YL.keep); LOG = a; try { save(YL.logKey, a); } catch { /* 기록만 */ } return a; }
export function ylLoad() {
  let v = null; try { v = load(YL.key, null); } catch { v = null; }
  v = v && typeof v === 'object' ? v : {};
  return { rules: v.rules && typeof v.rules === 'object' ? v.rules : {}, alt: v.alt && typeof v.alt === 'object' ? v.alt : {}, meet: v.meet && typeof v.meet === 'object' ? v.meet : {}, rv: v.rv && typeof v.rv === 'object' ? v.rv : null, rw: Array.isArray(v.rw) ? v.rw.filter(x => x && typeof x === 'object').slice(-5) : [], ev: Array.isArray(v.ev) ? v.ev.slice(-20) : [], learnAt: +v.learnAt || 0 }; // 🧭 v228.128 rw: ✅ 이긴 복기
}
export const ylSave = s => { try { save(YL.key, s); } catch { /* 기록만 */ } return s; };
export function ylReset() { LOG = null; }

// ── 공부 줄 고르기: 길 열쇠 (L 'desk'|'tk' · G 'desk:A'|'tk:dip')
export const keysOf = n => [n.L, n.G].filter(Boolean);
// 🔧 검사: 🧭 산 탓/판 탓(att)은 판 뒤 30분 값 길로 붙인 꼬리표 (미래) → 공부 줄을 그것으로 거르면 결과로 고른 표본 (판 탓 손실만 빠져 '없을 때' 평균이 부풀음) · 그래서 거르지 않음 (꼬리표는 말·복기에만)
const learnRows = (notes, key, from = 0) => notes.filter(n => n.ok && !n.blk && num(n.d) && n.f && (n.L === key || n.G === key) && n.a >= from);
export function ylRuleEval(rows, rule) {
  const W = rows.filter(r => { try { return rule.f(r.f); } catch { return false; } }), wS = new Set(W), O = rows.filter(r => !wS.has(r));
  const out = { n: W.length, no: O.length, mW: r3(ylStat(W.map(r => r.d)).mean), mO: r3(ylStat(O.map(r => r.d)).mean), t: null, share: rows.length ? r2(W.length / rows.length) : 0, ok: false, act: 'half' };
  if (W.length < YL.minW || O.length < YL.minO) return out;
  const cW = ylStat(ylClusters(W)), cO = ylStat(ylClusters(O));
  if (!(cW.n >= 2 && cO.n >= 2)) return out;
  const se = Math.sqrt((cW.sd ** 2) / cW.n + (cO.sd ** 2) / cO.n), t = se > 0 ? (cW.mean - cO.mean) / se : null;
  const a = [...W].sort((p, q) => p.a - q.a), k = Math.floor(a.length / 2), oM = ylStat(O.map(r => r.d)).mean;
  const h1 = ylStat(a.slice(0, k).map(r => r.d)).mean - oM, h2 = ylStat(a.slice(k).map(r => r.d)).mean - oM;
  out.t = r2(t); out.h = [r3(h1), r3(h2)]; out.df = Math.max(1, Math.min(cW.n, cO.n) - 1); // 🔧 검사: 자유도 = 묶음 수 기준 (줄 수 아님)
  out.ok = t != null && t <= YL.tRule && h1 < 0 && h2 < 0 && out.mW < 0 && out.share <= YL.blkMax;
  out.act = t != null && t <= YL.tSkip ? 'skip' : 'half';
  return out;
}
export function ylAltEval(rows, alt) {
  const R = rows.filter(r => num(r.g?.[alt])), c = ylStat(ylClusters(R, r => r.g[alt]));
  const a = [...R].sort((p, q) => p.a - q.a), k = Math.floor(a.length / 2);
  const h = [ylStat(a.slice(0, k).map(r => r.g[alt])).mean, ylStat(a.slice(k).map(r => r.g[alt])).mean];
  return { n: R.length, df: Math.max(1, c.n - 1), m: r3(ylStat(R.map(r => r.g[alt])).mean), t: r2(c.t), h: h.map(r3), ok: R.length >= YL.jhN && c.t != null && c.t > YL.jhT && h[0] > 0 && h[1] > 0 };
}
// 원인이 몰렸나 (최근 손절 20개 중 40%↑)
export function ylDom(notes, key, cz) {
  const st = notes.filter(n => n.ok && (n.L === key || n.G === key) && STOP_W.has(n.w)).slice(-YL.domN);
  if (st.length < 8) return { ok: false, k: 0, n: st.length };
  const k = st.filter(n => (n.cs || []).includes(cz)).length;
  return { ok: k / st.length >= YL.domPct, k, n: st.length };
}

// ── 공부 한 번 (순수에 가깝게: st 를 고침) → 일어난 일 [{ kind, id, ko }]
const RULE_IDS = YL_RULES.map(r => r.id);
const liveIn = (o, pre) => Object.values(o).filter(r => r.ph === 'live' && (!pre || r.id.startsWith(pre)));
// 🔧 검사: 실전으로 실제로 쓸 수 있는 방식만 (길마다) · 나머지는 채점·연습만 (실전 표시만 되고 안 쓰이는 일 없음)
//  📐 기술 길: 목표·손절은 기술 자동 맞춤(MFE·MAE)이 정함 → 목표 −20%·손절 넓히기는 안 겹침 · 따라 팔기·시간·눌림 지정가만
//  🎯 데스크: 따라 팔기 칸 없음 · 눌림 지정가는 데스크 매수호가 대기와 겹침 → 목표 −20%·시간·손절 넓히기만
export const LIVE_OK = Object.freeze({ desk: Object.freeze(['tg8', 'tmS', 'tmL', 'wid']), tk: Object.freeze(['trW', 'trN', 'tmS', 'tmL', 'pb']) });
export const liveOk = (key, alt) => (LIVE_OK[String(key).split(':')[0]] || []).includes(alt);
// 🔧 검사: 여러 후보 동시 시험 (본페로니 · 이 장치 안): 이번에 표본이 찬 후보 수 K 로 t 기준을 올림 (🧮 심판의 장치 수 K 와 따로 · 둘 다 넘어야 실전)
export const ylCrit = (df, K) => refCrit(df, Math.max(1, K));
export function ylLearn(st, notes, now = Date.now(), { mode = 'auto', ref = refOk } = {}) {
  const ev = [], keys = new Set(); for (const n of notes) if (n.ok) for (const k of keysOf(n)) keys.add(k);
  const say = (kind, id, ko) => ev.push({ kind, id, ko, at: now });
  // (1) 원인 규칙 (산 쪽) · 먼저 전부 채점 → 표본이 찬 후보 수 K
  const E = [];
  for (const key of keys) {
    for (const rid of RULE_IDS) {
      const id = `${key}:${rid}`, r = st.rules[id];
      if (r?.ph === 'rest') { if (now < +r.until) continue; r.ph = 'shadow'; r.from = +r.until; }
      E.push({ key, rid, id, e: ylRuleEval(learnRows(notes, key, r?.from || 0), YL_RULE_BY[rid]) });
    }
  }
  const Kr = E.filter(x => x.e.t != null).length;
  for (const { key, rid, id, e } of E) {
    const rule = YL_RULE_BY[rid]; let r = st.rules[id];
    if (r?.ph === 'live') { Object.assign(r, { n: e.n, t: e.t, mW: e.mW, mO: e.mO }); continue; }
    if (!r && !(e.n >= 5 && e.t != null && e.t < 0)) continue; // 그림자 칸은 나쁜 쪽만 남김 (저장 작게)
    r ||= (st.rules[id] = { id, key, rid, ph: 'shadow', at: now, from: 0 });
    const crit = e.t != null ? ylCrit(e.df, Kr) : null, fw = e.ok && crit != null && -e.t >= crit;
    Object.assign(r, { n: e.n, no: e.no, t: e.t, mW: e.mW, mO: e.mO, act: e.act, ok: e.ok ? 1 : 0, ...(crit != null ? { cr: crit, K: Kr } : {}) });
    if (!fw || mode !== 'auto') continue;
    const rows = learnRows(notes, key, r.from || 0).filter(x => { try { return rule.f(x.f); } catch { return false; } });
    if (!ref(`yl:${id}`, () => ({ t: -e.t, df: e.df, n: e.n, rows: rows.map(x => ({ m: x.m, at: x.a, v: -x.d })) }), { ko: `🎯 유진 ${rule.ko.slice(0, 14)}`, now })) { r.ref = 1; continue; }
    // 상한: 길마다 3 · 전체 12 (약한 것부터 뺌)
    const lane = key.split(':')[0], L = liveIn(st.rules).filter(x => x.key.split(':')[0] === lane), A = liveIn(st.rules);
    const over = L.length >= YL.laneMax ? L : A.length >= YL.totMax ? A : null;
    if (over) { const weak = [...over].sort((p, q) => (q.t ?? 0) - (p.t ?? 0))[0]; if (!weak || (weak.t ?? 0) <= e.t) continue; weak.ph = 'shadow'; weak.from = now; say('drop', weak.id, `더 센 규칙에 자리 내줌`); }
    Object.assign(r, { ph: 'live', at: now, lv: now, ref: 0, blk: [] }); say('live', id, `${rule.ko} ${e.act === 'skip' ? '안 사기' : '반만 사기'}`);
  }
  // 실전 규칙 되돌리기: (a) 막은 신호가 이겼음 (최근 15 평균 > 0 · t > 1) (b) 실전 뒤 그 길 15건이 앞 30건보다 나쁨 (평균 < 0 · t < −1)
  for (const r of liveIn(st.rules)) {
    const b = (r.blk || []).slice(-YL.revN), sb = ylStat(b.map(x => x.d));
    const all = notes.filter(n => n.ok && !n.blk && num(n.d) && (n.L === r.key || n.G === r.key)), aft = all.filter(n => n.a >= r.lv).slice(-YL.revN), bef = all.filter(n => n.a < r.lv).slice(-YL.revB);
    const why = b.length >= YL.revN && sb.mean > 0 && sb.t > 1 ? `막은 신호 ${b.length}개 평균 ${sg(sb.mean)}% (이긴 걸 막음)` : ylWorse(aft, bef);
    if (why) { Object.assign(r, { ph: 'rest', until: now + YL.restMs, from: now + YL.restMs, blk: [] }); say('rest', r.id, why); }
  }
  // 그림자 칸 정리 (나쁜 쪽 상위만)
  { const sh = Object.values(st.rules).filter(r => r.ph === 'shadow').sort((p, q) => (p.t ?? 0) - (q.t ?? 0)); for (const r of sh.slice(YL.shKeep)) delete st.rules[r.id]; }
  // (2) 방식 (지훈 판 쪽 6 · 유진 손절 넓히기·눌림 지정가 2) · 채점은 전부 · 실전은 그 길에서 쓸 수 있는 것만 (LIVE_OK)
  const EA = [];
  for (const key of keys) {
    for (const alt of [...JH_ALTS, ...YJ_ALTS]) {
      const id = `${key}:${alt}`, a = st.alt[id];
      if (a?.ph === 'rest') { if (now < +a.until) continue; a.ph = 'shadow'; a.from = +a.until; }
      const rows = notes.filter(n => n.ok && !n.blk && (n.L === key || n.G === key) && n.a >= (a?.from || 0)); // 🔧 검사: 🧭 꼬리표(미래)로 안 거름
      EA.push({ key, alt, id, rows, e: a?.ph === 'live' ? null : ylAltEval(rows, alt) });
    }
  }
  const Ka = EA.filter(x => x.e && x.e.t != null && x.e.n >= YL.jhN && liveOk(x.key, x.alt)).length;
  for (const { key, alt, id, rows, e } of EA) {
    const jh = JH_ALTS.includes(alt); let a = st.alt[id];
    if (a?.ph === 'live') {
      // 되돌리기: (a) 그 방식을 실제로 쓴 거래의 짝 차이(원래 계획 기준) 15건 평균 < 0 · t < −1 (b) 쓴 뒤 15건 실제 손익이 앞 30건보다 나쁨
      const ap = rows.filter(n => (n.ap || []).includes(alt)), gp = ap.filter(n => num(n.g?.[alt])).slice(-YL.revN), s = ylStat(gp.map(n => n.g[alt]));
      const all = notes.filter(n => n.ok && !n.blk && num(n.d) && (n.L === key || n.G === key)), bef = all.filter(n => n.a < +a.lv).slice(-YL.revB), aft = ap.filter(n => num(n.d) && n.a >= +a.lv).slice(-YL.revN);
      const why = gp.length >= YL.revN && s.mean < 0 && s.t != null && s.t < YL.revT ? `실전 ${gp.length}건 평균 ${sg(s.mean)}%p` : ylWorse(aft, bef);
      if (why || !liveOk(key, alt)) { Object.assign(a, { ph: 'rest', until: now + YL.restMs, from: now + YL.restMs }); say('rest', id, `${ALT_KO[alt]}: ${why || '이 길에선 실전으로 못 씀'}`); }
      continue;
    }
    if (!a && !(e.n >= 5)) continue;
    a ||= (st.alt[id] = { id, key, alt, ph: 'shadow', at: now, from: 0 });
    const crit = e.t != null ? ylCrit(e.df, Ka) : null, fw = e.ok && crit != null && e.t >= crit;
    Object.assign(a, { n: e.n, m: e.m, t: e.t, ok: e.ok ? 1 : 0, ...(crit != null ? { cr: crit, K: Ka } : {}), ...(liveOk(key, alt) ? {} : { po: 1 }) });
    const dom = alt === 'wid' ? ylDom(notes, key, 'tight') : alt === 'pb' ? ylDom(notes, key, 'top') : { ok: true };
    a.dom = dom.ok ? 1 : 0;
    if (!fw || !dom.ok || mode !== 'auto' || !liveOk(key, alt)) continue;
    if (!ref(`${jh ? 'jh' : 'yl'}:${id}`, () => ({ t: e.t, df: e.df, n: e.n, rows: rows.filter(n => num(n.g?.[alt])).map(n => ({ m: n.m, at: n.a, v: n.g[alt] })) }), { ko: `${jh ? '👀 지훈' : '🎯 유진'} ${ALT_KO[alt].slice(0, 12)}`, now })) { a.ref = 1; continue; }
    // 같은 묶음끼리 하나만 (목표·반 먼저 / 따라 넓게·좁게 / 시간 짧게·길게) · 같은 길(desk ↔ desk:A)도 봄
    const sib = { tg8: ['pt5', 'wid'], pt5: ['tg8'], trW: ['trN'], trN: ['trW'], tmS: ['tmL'], tmL: ['tmS'], wid: ['tg8'] }[alt] || [];
    const lane = key.split(':')[0], LA = liveIn(st.alt);
    if (LA.some(x => sib.includes(x.alt) && (x.key === key || x.key === lane || x.key.split(':')[0] === lane && key === lane))) continue;
    // 🔧 검사: 상한 (길 열쇠마다 2 · 전체 6) · 넘치면 안 켬 (그림자로 계속 채점)
    if (LA.filter(x => x.key === key).length >= YL.altKey || LA.length >= YL.altMax) continue;
    Object.assign(a, { ph: 'live', at: now, lv: now, ref: 0 }); say('live', id, ALT_KO[alt]);
  }
  { const sh = Object.values(st.alt).filter(a => a.ph === 'shadow').sort((p, q) => (q.t ?? -9) - (p.t ?? -9)); for (const a of sh.slice(YL.shKeep)) delete st.alt[a.id]; }
  st.learnAt = now; st.ev = [...(st.ev || []), ...ev].slice(-20);
  return ev;
}
// 실전 뒤 15건 실제 손익이 앞 30건(10건↑)보다 나쁨 (평균 < 0 · 차이 t < −1) → 이유 글 | ''
export function ylWorse(aft, bef) {
  const sa = ylStat(aft.map(n => n.d)), sbf = ylStat(bef.map(n => n.d));
  const tdiff = sa.n >= YL.revN && sbf.n >= 10 && sa.sd > 0 && sbf.sd > 0 ? (sa.mean - sbf.mean) / Math.sqrt(sa.sd ** 2 / sa.n + sbf.sd ** 2 / sbf.n) : null;
  return tdiff != null && sa.mean < 0 && tdiff < YL.revT ? `실전 뒤 ${sa.n}건 평균 ${sg(sa.mean)}% (앞 ${sbf.n}건보다 나쁨)` : '';
}

// ── 살 때 판단: 실전 규칙 (길·묶음) → { act, ids, sh(그림자로 걸린 규칙) }
export function ylAct(st, L, G, f) {
  const hit = (ph) => Object.values(st.rules).filter(r => r.ph === ph && (r.key === L || r.key === G) && (() => { try { return YL_RULE_BY[r.rid]?.f(f || {}); } catch { return false; } })());
  const lv = hit('live'), sh = hit('shadow');
  const act = lv.some(r => r.act === 'skip') ? 'skip' : lv.length ? 'half' : null;
  return { act, ids: lv.map(r => r.id), sh: sh.map(r => r.id).slice(0, 6) };
}
export const ylAltLive = (st, L, G) => {
  const o = new Set(); for (const a of Object.values(st.alt)) if (a.ph === 'live' && (a.key === G || a.key === L) && liveOk(L, a.alt)) o.add(a.alt);
  // 🔧 검사: 길(L)·묶음(G)에서 서로 반대인 방식이 같이 켜져 있으면 둘 다 안 씀 · 목표 −20% 와 손절 넓히기는 같이 안 씀 (목표 ≥ 손절 2배 지킴)
  for (const [x, y] of [['tmS', 'tmL'], ['trW', 'trN'], ['tg8', 'wid']]) if (o.has(x) && o.has(y)) { o.delete(x); o.delete(y); }
  return o;
};

// ── 말 (코드만 · AI 0원)
export const ylNoteKo = n => (n.cs || []).map(c => CZ_KO[c] || c).join(' · ') || (num(n.d) && n.d > 0 ? '이김' : '뚜렷한 원인 없음');
export function ylRuleKo(id) { const rid = String(id).split(':').at(-1); return YL_RULE_BY[rid]?.ko || ALT_KO[rid] || rid; }
export function ylFeatKo(f = {}) {
  const o = [];
  if (isN(f.hi15)) o.push(`15분 고점 ${f.hi15}% 아래`);
  if (isN(f.p20)) o.push(`20봉 위치 ${Math.round(f.p20 * 100)}%`);
  if (isN(f.rsi)) o.push(`RSI ${f.rsi}`);
  if (isN(f.vr)) o.push(`거래량 ×${f.vr}`);
  if (isN(f.btc)) o.push(`BTC 5분 ${sg(f.btc)}%`);
  if (isN(f.stT)) o.push(`손절 ${f.stT}틱`);
  return o.slice(0, 4).join(' · ');
}
// 같은 원인 몇 번째 · 그 원인과 이어진 가장 가까운 연습 규칙 (n/12)
export function ylSayLine(n, st, notes) {
  const c0 = (n.cs || [])[0];
  const same = c0 ? notes.filter(x => x.G === n.G && STOP_W.has(x.w) && (x.cs || []).includes(c0)).length : 0;
  const rel = Object.values(st.rules).filter(r => (r.key === n.G || r.key === n.L) && YL_RULE_BY[r.rid]?.cz === c0 && r.ph !== 'rest' && (() => { try { return YL_RULE_BY[r.rid].f(n.f || {}); } catch { return false; } })()).sort((a, b) => (a.ph === 'live' ? -1 : 0) - (b.ph === 'live' ? -1 : 0) || (b.n || 0) - (a.n || 0))[0];
  const tail = rel ? ` → ${rel.ph === 'live' ? '실전' : '연습'} 규칙 '${YL_RULE_BY[rel.rid].ko} ${rel.act === 'skip' ? '안 사기' : '반만'}' ${rel.ph === 'live' ? '켜짐' : `시험 중 (${Math.min(rel.n || 0, YL.minW)}/${YL.minW})`}` : '';
  const att = n.att ? ` · 🧭 ${ATT_KO[n.att]}` : '';
  if (ylWin(n)) return `🎯 유진 ${ylWinKo(n)}: ${n.nm || n.m} ${sg(n.d)}% (복기 안 함 · 공부 노트만)`; // 🧭 v228.121
  return `🎯 유진 손절 복기: ${n.nm || n.m} ${sg(n.d)}% · ${ylNoteKo(n)}${c0 && same > 1 ? ` · 같은 이유 ${same}번째` : ''}${att}${tail}`;
}
// 🧭 유진·지훈 복기 대본 (복기·매도실 · 그림만)
//  🧭 v228.128 결과만 다시 말하지 않게: 산 쪽 줄 = 이긴 매매와 가장 다른 산 순간 숫자 · 🔍 비슷한 매수 성적 · → 다음엔 이렇게 (📚 배운 것 줄 대신 · 길이 그대로)
const bfSafe = () => { try { return ybNotes(); } catch { return []; } };
const gsSafe = () => { try { return ygLoad(); } catch { return null; } };
export function ylScript(n, st, notes, now = Date.now(), o = {}) {
  const f = n.f || {}, lines = [];
  const win = ylWin(n), loss = isLossStop(n), wk = loss ? '손절' : win ? ylWinKo(n) : '판 거래'; // 🧭 v228.121 이긴 추적 손절·본전 보호는 '손절' 아님
  const bf = o.bf ?? bfSafe(), gs = o.gs ?? gsSafe();
  let fx = { odd: '', sim: '' }; try { fx = yrFacts(n, notes, bf, win); } catch { /* 숫자 없음 */ }
  lines.push({ k: 'DESK', t: `🧭 유진·지훈 복기 · ${n.nm || n.m} ${sg(n.d)}% (${wk})` });
  const fk = fx.odd || ylFeatKo(f);
  lines.push({ k: 'DESK', t: `산 쪽: 산 뒤 최고 ${sg(n.x)}%${fk ? ` · ${fk}` : ''}` });
  const sl = [`${loss ? '손절' : win ? wk : '판 값'} ${sg(n.d)}%`];
  if (num(n.oS) && n.oS > 0) sl.push(`선보다 −${r2(n.oS)}% 미끄러짐`); if (num(n.lag) && n.lag > 0) sl.push(`${Math.round(n.lag)}초`);
  if (num(n.h)) sl.push(`${Math.round(n.h)}분 보유`);
  sl.push(num(n.ph) ? `판 뒤 30분 최고 ${sg(n.ph)}%` : '판 뒤 30분 지켜볼게요');
  lines.push({ k: 'WATCH', t: `판 쪽: ${sl.join(' · ')}` });
  if (!win) lines.push({ k: n.att === 'S' ? 'WATCH' : 'DESK', t: `🧭 ${n.att ? ATT_KO[n.att] : '아직 모름'}: ${ylNoteKo(n)}` }); // 🧭 v228.121 이긴 거래는 원인 줄 없음
  if (fx.sim) lines.push({ k: 'DESK', t: `🔍 ${fx.sim}` });
  let nx = null; try { nx = win ? { t: `→ ${yrWinLine(n, notes, bf, gs)}` } : yrNext(n, st, gs); } catch { nx = null; }
  lines.push({ k: 'DESK', t: nx?.t || '→ 이번 건은 패턴 없음 (운 쪽) · 그대로 살게요' });
  if (!fx.sim) { const gl = ygLine(n.id); if (gl) lines.push({ k: 'DESK', t: `📚 배운 것: ${gl}` }); } // 🧠 v228.124 (비슷한 매수 줄이 없을 때만 · 줄 수 그대로)
  const ja = Object.values(st.alt).filter(a => (a.key === n.G || a.key === n.L) && JH_ALTS.includes(a.alt) && a.ph !== 'rest').sort((a, b) => (b.t ?? -9) - (a.t ?? -9))[0];
  lines.push({ k: 'WATCH', t: ja ? `매도 공부: ${ALT_KO[ja.alt]} ${ja.ph === 'live' ? '실전' : `연습 ${Math.min(ja.n || 0, YL.jhN)}/${YL.jhN}`} (평균 ${sg(ja.m)}%p)` : '판 쪽은 같은 값 길로 다른 방식도 채점 중이에요' }); // 🧭 v228.121 이름은 화면이 붙임 ('👀 지훈: 👀 지훈:' 겹침 고침)
  lines.push({ k: 'DESK', t: '🧭 복기 끝 · 자리로 갈게요' });
  return { at: now, kind: 'stop', lines: lines.map(x => ({ k: x.k, t: ylNoName(x.t).slice(0, 110) })) };
}
// 🧯 하람 사고 보고 한 줄 (그 거래의 손절 노트가 있으면)
export function ylHrLine(t, st = ylLoad(), notes = ylLog()) {
  const n = notes.find(x => x.id === t?.pid); if (!n) return '';
  const s = ylSayLine(n, st, notes).replace(/^🎯 유진 손절 복기: /, '');
  return `📚 배운 것: ${s}`.slice(0, 160);
}

// ── 엔진에 붙이기 (인스턴스 고리 · ⚙ off 면 그냥 지나감)
const rtOf = (eng) => (eng.__yl ||= { tr: new Map(), post: [], blk: [], x: {}, at: 0, revAt: 0, learnAt: 0, meetBusy: false, saveAt: 0 });
const costOf = (cfg = {}) => ((num(+cfg.feePct) ? +cfg.feePct : 0.04) + (num(+cfg.slippagePct) ? +cfg.slippagePct : 0.05)) * 2;
const barsOf = (eng, m) => eng?.dkBars?.[m]?.[1]?.S || eng?.__tk?.B?.[m]?.P?.S || null;
const brOf = eng => { try { return breadthOf(eng?.brHist)?.pct ?? null; } catch { return null; } };
export function ylLaneOf(via, pos = null, x = null) {
  const id = tkIdOfVia(via);
  if (id) { const fam = TECH_BY[id]?.fam || pos?.tk?.fam || 'etc'; return { L: 'tk', G: `tk:${fam}`, i: id, mm: +pos?.tk?.mm || FAM[fam]?.mm || 15 }; }
  const dk = pos?.dk || {}, f = x?.f ? Object.keys(x.f).filter(k => x.f[k] && k !== 'F').join('') : dk.f || '';
  const tag = (dk.trial || x?.trial) ? 'trial' : (dk.loose || x?.loose) ? 'loose' : (dk.fam || x?.fam) ? 'fam' : x?.sc || dk.sc ? 'sc' : (dk.wide || x?.wide) ? 'wide' : (dk.evx || x?.evx) ? 'evx' : (dk.re) ? 're' : 'base';
  return { L: 'desk', G: `desk:${sigKind(f)}`, i: tag, mm: +pos?.maxMin || YL.deskMm };
}
export function yjlSnap(eng, m, via, o = {}, x = null, now = Date.now()) {
  const px = +o.px || +eng?.prices?.[m] || 0, sp = num(+o.spread) ? +o.spread : num(+x?.sp) ? +x.sp : null;
  let btc = null; try { btc = eng?.deskBtc5?.(now) ?? null; } catch { btc = null; }
  return ylFeat(barsOf(eng, m), px, { btc, br: brOf(eng), sp, sl: +o.stopPct, tg: +o.targetPct, now });
}
export function yjlInstall(eng, o = {}) {
  if (!eng || eng.__ylOn || typeof eng.codeBuy !== 'function' || typeof eng.close !== 'function' || typeof eng.addCum !== 'function') return false;
  eng.__ylOn = true;
  const on = o.on || (() => true), md = () => ylMode(eng.cfg), act = () => { try { return md() !== 'off' && on() && !eng.roOn; } catch { return false; } };
  const send = o.send || tgSend, R = rtOf(eng);
  R.onReview = o.onReview || null;
  // ① 유진 데스크 신호 (deskTry) → 그 신호 숫자 기억 (codeBuy 가 씀)
  if (typeof eng.deskTry === 'function') { const d0 = eng.deskTry; eng.deskTry = function (m, x, ...a) { try { if (act()) R.x[m] = { x, at: Date.now() }; } catch { /* 기억만 */ } return d0.call(this, m, x, ...a); }; }
  // ② 실제 매수 (desk · tk:) → 숫자 적기 · 실전 규칙 (안 사기 · 반만) · 실전 방식 (손절 넓히기 · 눌림 지정가 · 목표·시간·따라 팔기)
  const b0 = eng.codeBuy;
  eng.codeBuy = async function (o0, now = Date.now(), onBuy = null) {
    if (!o0 || !isYjVia(o0.via) || o0.add || !act()) return b0.call(this, o0, now, onBuy);
    let ox = o0, ctx = null;
    try {
      const xs = o0.via === 'desk' && R.x[o0.m] && now - R.x[o0.m].at < 120e3 ? R.x[o0.m].x : null;
      const ln = ylLaneOf(o0.via, null, xs), f = yjlSnap(this, o0.m, o0.via, o0, xs, now), st = ylLoad(), live = md() === 'auto';
      const a = ylAct(st, ln.L, ln.G, f);
      ctx = { ln, f, a, ap: [] };
      if (live && a.act === 'skip') {
        const why = `🎯 유진 손절 공부: ${ylRuleKo(a.ids[0])} 안 사기 (증명된 규칙)`;
        try { this.log?.(`🎯 ${o0.name || o0.m}: ${why}`); } catch { /* 말만 */ }
        R.blk.push({ m: o0.m, at: now, e: +o0.px || +this.prices?.[o0.m] || 0, sl: +o0.stopPct, tg: +o0.targetPct, mm: ln.mm, ids: a.ids, P: [[0, 0]] }); if (R.blk.length > 20) R.blk.shift();
        return { no: why };
      }
      const alts = live && !o0.lab /* 🧪 v228.193 새 규칙으로 산 것은 손절·목표·시간을 안 바꿈 */ ? ylAltLive(st, ln.L, ln.G) : new Set();
      ox = { ...o0 };
      // 🧠 v228.124 증거만큼 조금씩: 증명된 규칙(반만 ×0.5) × 조금씩 규칙(×0.85 · ×0.7) · 바닥 ×0.5 (안 사기는 위에서)
      let gk = null, gsv = null; try { gsv = ygLoad(); gk = ygK(gsv, ln.L, ln.G, f, st); } catch { gk = null; }
      // 🧭 v228.128 ⬆ 키우기 ×1.15: 줄이기(바닥 ×0.5) 뒤에 곱함 · 🤝 겹침 ×1.5(o0.upK) 와 합쳐 ×1.5 까지
      const up0 = gk?.up > 1 ? gk.up : 1, up = Math.max(1, Math.min(up0, YG.upCap / Math.max(1, +o0.upK || 1))), dn = gk?.dn ?? gk?.k ?? 1;
      const K = Math.round(Math.max(YG.floor, (a.act === 'half' ? 0.5 : 1) * dn) * up * 1000 + 1e-6) / 1000;
      if (live && K !== 1) { ox.sizeK = Math.round((ox.sizeK ?? ox.size ?? 0.5) * K * 1000) / 1000; delete ox.size; ctx.ap.push(a.act === 'half' ? 'half' : K < 1 ? 'gk' : 'gu'); if (up > 1) ox.szx = { ...(o0.szx && typeof o0.szx === 'object' ? o0.szx : {}), gu: up }; } // 🔧 점검: ⬆ 배수 적음 (codeBuy 가 다 합쳐 ×1.5 까지)
      if (gk && up0 > 1 && up === 1) gk = { ...gk, ids: gk.ids.filter(id => !(gsv?.g?.[id]?.k > 1)) }; // 키우기를 못 쓴 매수는 키우기 되돌리기 채점에서 뺌
      if (live && gk?.ids?.length) ctx.gk = gk.ids;
      // 📏 손절 한 칸 넓히기 (🎯 데스크만): 🛑 학습 손절(yjStop)·📏 넓은 손절(ATR)이 이미 정한 신호는 안 건드림 (두 공부가 같은 손절 폭을 두고 안 싸움)
      //  🔧 검사: codeBuy 손절 폭 상한(데스크 1.2%) 안으로만 (넘으면 '손실 한도'로 매수 자체가 막힘) · 크기 × 원래/새 손절 → 손절까지 잃는 돈 그대로 (줄기만) · 목표 ≥ 손절 2배
      if (alts.has('wid') && o0.via === 'desk' && xs && !xs.wide && !(xs.ys?.s > 0) && +o0.stopPct > 0 && +o0.targetPct > 0) {
        let cap = YL.widMax; try { cap = Math.min(YL.widMax, capOf(this.cfg), suCapOf(this.cfg)); } catch { cap = 0; }
        const s1 = r3(Math.min(cap, +o0.stopPct * YL.widK)), t1 = r3(Math.max(+o0.targetPct, 2 * s1)), k = +o0.stopPct / s1;
        if (s1 > +o0.stopPct + 1e-9 && k > 0 && k < 1) {
          ox.stopPct = s1; ox.targetPct = t1; ox.sizeK = Math.floor((ox.sizeK ?? ox.size ?? 0.5) * k * 1000) / 1000; delete ox.size; ctx.ap.push('wid');
        }
      }
      if (alts.has('pb') && o0.via !== 'desk' && o0.maker && +o0.px > 0) { // 📐 기술 길만 (지정가 길이 있음) · 데스크는 연습만
        const bid = +o0.px * (1 - YL.pbPct / 100), t0 = Date.now(), paper = !this.broker?.live;
        ox.px = bid; ox.maker = { ...o0.maker, T: Math.round(YL.pbMs / 1e3), inside: false, ...(paper ? { paperFill: async () => { await new Promise(r => setTimeout(r, YL.pbMs)); try { const ts = (await this.api.ticks(o0.m, 100)) || []; return ts.some(k => +k.timestamp >= t0 && +k.trade_price > 0 && +k.trade_price < bid); } catch { return false; } } } : {}) };
        ox.maxMove = Math.max(+o0.maxMove || 0, YL.pbPct + 0.1); ctx.ap.push('pb');
      }
      ctx.alts = alts;
    } catch { ox = o0; ctx = null; }
    const r = await b0.call(this, ox, now, onBuy);
    try {
      if (ctx && r?.pos) {
        const pos = r.pos, al = ctx.alts || new Set(), e0 = +pos.entry || +ox.px, tg = +ox.targetPct;
        if (al.has('tg8') && !ctx.ap.includes('wid') && e0 > 0 && tg > 0) { pos.target = e0 * (1 + tg * 0.8 / 100); ctx.ap.push('tg8'); }
        const tk = pos.tk && typeof pos.tk === 'object', mm0 = tk ? +pos.tk.mm || ctx.ln.mm : +pos.maxMin || ctx.ln.mm;
        if (al.has('tmS') || al.has('tmL')) { const k = al.has('tmS') ? 0.5 : 1.5; if (tk && +pos.tk.mm > 0) pos.tk.mm = Math.max(2, Math.round(pos.tk.mm * k)); else pos.maxMin = Math.max(5, Math.round((+pos.maxMin || YL.deskMm) * k)); ctx.ap.push(al.has('tmS') ? 'tmS' : 'tmL'); }
        if (tk && (al.has('trW') || al.has('trN')) && +pos.tk.tr > 0) { pos.tk.tr = r3(pos.tk.tr * (al.has('trW') ? 1.33 : 0.75)); ctx.ap.push(al.has('trW') ? 'trW' : 'trN'); }
        pos.yl = { L: ctx.ln.L, G: ctx.ln.G, i: ctx.ln.i, f: ctx.f, ...(ctx.gk ? { gk: ctx.gk } : {}), ...(ctx.a.sh.length ? { sh: ctx.a.sh } : {}), ...(ctx.ap.length ? { ap: ctx.ap } : {}), mm: tk ? +pos.tk.mm || ctx.ln.mm : +pos.maxMin || ctx.ln.mm, ...(ctx.ap.length ? { bp: { sl: +o0.stopPct, tg: +o0.targetPct, mm: mm0 } } : {}) /* 🔧 검사: 원래 계획 (바꾼 방식을 원래 계획과 비교해 채점) */, btc: +this.prices?.['KRW-BTC'] || null, br: brOf(this) };
        R.tr.set(pos.id, { m: pos.market, at: +pos.openedAt || now, e: e0, P: [[0, 0]], lo2: null });
      }
    } catch { /* 기록만 */ }
    return r;
  };
  // ③ 판 거래 (close 동안 보유 기억 → addCum 에서 손절 노트)
  const live = new Map(), c0 = eng.close, a0 = eng.addCum;
  eng.close = async function (pos, ...a) {
    const id = pos?.id; if (id != null && isYjVia(pos?.via)) live.set(id, pos);
    try { return await c0.call(this, pos, ...a); } finally { if (id != null && live.get(id) === pos) live.delete(id); }
  };
  eng.addCum = function (t, ...a) {
    const r = a0.call(this, t, ...a);
    try { if (t && !t.gone && isYjVia(t.via) && act()) ylOnClose(this, t, live.get(t.pid) || null, Date.now(), { send }); } catch { /* 기록만 */ }
    return r;
  };
  // ④ 틱마다 (15초에 한 번): 값 길 적기 · 판 뒤 30분 끝난 노트 마무리 · 막은 신호 채점 · 10분마다 공부 · 하이쿠 회의
  const t0 = eng.tick;
  if (typeof t0 === 'function') eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { if (act()) { ylTick(this, Date.now(), { send }); ybTick(this, Date.now(), { act }); } } catch { /* 다음 틱 */ } } }; // 📚 v228.124 과거 공부 (엔진 주인만 · 기다리지 않음)
  return true;
}
const pctOf = (px, e) => (px > 0 && e > 0 ? r3((px / e - 1) * 100) : null);
export function ylOnClose(eng, t, pos, now = Date.now(), { send = tgSend } = {}) {
  const R = rtOf(eng), y = pos?.yl || {}, tr = R.tr.get(t.pid), ln = y.L ? y : ylLaneOf(t.via, pos);
  const op = Date.parse(t.opened) || +pos?.openedAt || now, exS = Math.max(1, Math.round((now - op) / 1e3));
  const P = tr?.P ? tr.P.slice() : null, e = tr?.e || +t.entry || 0;
  if (P && e > 0 && +t.exit > 0) P.push([exS, pctOf(+t.exit, e)]);
  const btcNow = +eng.prices?.['KRW-BTC'] || 0;
  const n = {
    id: t.pid, m: String(t.market || '').replace(/^KRW-/, ''), nm: String(t.name || '').slice(0, 14), a: op, c: now, L: ln.L, G: ln.G, i: ln.i,
    d: num(+t.pct) ? +t.pct : null, kr: Math.round(+t.pnl || 0), w: String(t.restWhy || t.why || ''), sl: num(+t.stopPct0) ? +t.stopPct0 : y.f?.sl ?? null, tg: num(+t.targetPct0) ? +t.targetPct0 : y.f?.tg ?? null,
    mm: +y.mm || ln.mm || YL.deskMm, x: num(+t.maxPct) ? +t.maxPct : null, h: num(+t.holdMin) ? +t.holdMin : null, f: y.f || null,
    ...(num(+t.overStop) ? { oS: +t.overStop } : +pos?.stop > 0 && +t.exit > 0 && STOP_W.has(String(t.restWhy || t.why || '')) ? { oS: r3(Math.max(0, (+pos.stop - +t.exit) / +pos.stop * 100)) } : {}), ...(num(+t.lagS) ? { lag: +t.lagS } : {}), // 🔧 검사: 손절선보다 얼마나 아래서 팔렸나 (보유의 마지막 손절선 기준)
    ...(y.bp && num(+y.bp.sl) && num(+y.bp.tg) ? { bp: { sl: +y.bp.sl, tg: +y.bp.tg, mm: +y.bp.mm || null } } : {}),
    ...(y.btc > 0 && btcNow > 0 ? { bH: pctOf(btcNow, y.btc) } : {}), ...(num(y.br) && num(brOf(eng)) ? { brH: brOf(eng) - y.br } : {}),
    ...(y.sh ? { rs: y.sh } : {}), ...(y.ap ? { ap: y.ap } : {}), ...(Array.isArray(y.gk) ? { gk: y.gk } : {}), exS, ex: e > 0 && +t.exit > 0 ? pctOf(+t.exit, e) : null, e, ok: 0, ...(P ? { P } : {}),
  };
  const c = ylClass(n); n.cs = c.cs; n.att = c.att;
  const L = ylLog(); L.push(n); ylLogSave(L);
  R.tr.delete(t.pid); R.post.push(n);
  try { ygOnClose(eng, n, now); } catch { /* 🧠 v228.124 닫힐 때마다 바로 다시 셈 (이긴 거래도) · 손실이면 하이쿠 규칙 */ }
  if (isLossStop(n)) { // 🧭 v228.121 이익에서 판 추적 손절·본전 보호는 복기·'손절 복기' 말 안 함 (노트는 위에서 적음)
    const st = ylLoad();
    try { eng.ui?.say?.('DESK', ylSayLine(n, st, L)); } catch { /* 말만 */ }
    if (now - R.revAt >= YL.revGapMs) { R.revAt = now; const s = ylScript(n, st, L, now); st.rv = { at: now, id: n.id, nm: n.nm || n.m, d: n.d, att: n.att, cs: n.cs, lines: s.lines.slice(0, 8) }; ylSave(st); try { R.onReview?.(s); } catch { /* 그림만 */ } }
  } else if (ylWin(n)) { // 🧭 v228.128 ✅ 이긴 복기: 장면 없음 (복기실은 손절만) · 유진 한 줄 + 🧭 목록
    try {
      const st = ylLoad(), line = yrWinLine(n, L, bfSafe(), gsSafe());
      ylSave(yrWinSave(st, n, line, now));
      try { eng.ui?.say?.('DESK', `✅ 이긴 복기: ${n.nm || n.m} ${sg(n.d)}% · ${line}`.slice(0, 200)); } catch { /* 말만 */ }
    } catch { /* 말만 */ }
  }
  return n;
}
export function ylFinal(n, rt = 0.18) {
  if (n.ok) return n;
  if (Array.isArray(n.P) && n.P.length >= 2) {
    n.ph = postHi(n.P, n.exS); n.l2 = lo2m(n.P);
    // 🔧 검사: 실전 방식을 쓴 거래는 원래 계획(bp)으로 채점 (안 그러면 '한 칸 더' 바꾼 것을 채점 → 되돌리기가 엉뚱한 걸 봄) · 눌림 지정가로 산 거래는 원래 산 값 길이 없어 눌림 칸은 안 채점
    const b = n.bp || {}, g = ylGrade(n.P, { sl: +b.sl > 0 ? +b.sl : n.sl, tg: +b.tg > 0 ? +b.tg : n.tg, mm: +b.mm > 0 ? +b.mm : n.mm || YL.deskMm, rt });
    if (g) { if ((n.ap || []).includes('pb')) delete g.pb; n.g = g; }
  }
  const c = ylClass(n); n.cs = c.cs; n.att = c.att; n.ok = 1; delete n.P;
  return n;
}
export function ylTick(eng, now = Date.now(), { send = tgSend } = {}) {
  const R = rtOf(eng); if (now - R.at < YL.sampleMs) return; R.at = now;
  const px = eng.prices || {}, pos = eng.st?.positions || [], rt = costOf(eng.cfg);
  for (const [id, tr] of R.tr) {
    const p = pos.find(q => q.id === id);
    if (!p) { if (now - tr.at > YL.holdMaxMs) R.tr.delete(id); continue; }
    const v = pctOf(+px[tr.m], tr.e); if (v != null && tr.P.length < YL.pts) tr.P.push([Math.round((now - tr.at) / 1e3), v]);
  }
  let changed = false;
  for (const n of R.post.slice()) {
    const v = pctOf(+px[`KRW-${n.m}`], n.e); if (v != null && Array.isArray(n.P) && n.P.length < YL.pts) n.P.push([Math.round((now - n.a) / 1e3), v]);
    if (now - n.c >= YL.postMs) { ylFinal(n, rt); R.post.splice(R.post.indexOf(n), 1); changed = true; }
  }
  // 앱을 다시 켜서 따라가던 노트를 잃었으면 (2시간 지난 미완성) 있는 것으로 마무리
  for (const n of ylLog()) if (!n.ok && !R.post.includes(n) && now - n.c > 2 * HOUR) { ylFinal(n, rt); changed = true; }
  // 막은 신호 채점 (같은 계획대로였다면)
  const st0 = R.blk.length ? ylLoad() : null; let stCh = false;
  for (const b of R.blk.slice()) {
    const v = pctOf(+px[b.m], b.e); if (v != null && b.P.length < YL.pts) b.P.push([Math.round((now - b.at) / 1e3), v]);
    const s = ylSim(b.P, { sl: b.sl, tg: b.tg, mm: b.mm });
    if (s.done || now - b.at > (b.mm * 60 + 120) * 1e3) {
      R.blk.splice(R.blk.indexOf(b), 1);
      const d = r3(s.p - rt);
      for (const id of b.ids) { const r = st0.rules[id]; if (r) { r.blk = [...(r.blk || []), { m: b.m.replace(/^KRW-/, ''), at: b.at, d }].slice(-YL.blkKeep); stCh = true; } }
    }
  }
  if (stCh) ylSave(st0);
  if (changed) ylLogSave();
  if (changed || now - R.learnAt >= YL.learnMs) {
    R.learnAt = now;
    const st = st0 && stCh ? st0 : ylLoad(), ev = ylLearn(st, ylLog(), now, { mode: ylMode(eng.cfg) }); ylSave(st);
    for (const e of ev) {
      const msg = `🎯 유진 손절 공부: ${e.kind === 'live' ? '✅ 실전' : e.kind === 'rest' ? '↩ 3일 쉼' : '🔁 바꿈'} · ${ylKeyKo(e.id)} ${e.ko}`;
      try { eng.ui?.say?.(e.id.includes(':tg8') || JH_ALTS.some(a => e.id.endsWith(`:${a}`)) ? 'WATCH' : 'DESK', msg); } catch { /* 말만 */ }
      if (e.kind === 'live' || e.kind === 'rest') { try { send(msg, `yl:${e.kind}:${e.id}`, eng.cfg); } catch { /* 알림만 */ } }
    }
  }
  if (!R.meetBusy) { R.meetBusy = true; ylMeetTick(eng, now, { send }).catch(() => {}).finally(() => { R.meetBusy = false; }); }
}
const LANE_KO = { desk: '🎯 데스크', tk: '📐 기술', 'desk:A': '🎯 자리(A)', 'desk:E': '🎯 눌림(E)', 'desk:AE': '🎯 자리+눌림', 'desk:X': '🎯 기타 신호' };
export function ylKeyKo(id) {
  const p = String(id).split(':'), key = p.length > 2 ? `${p[0]}:${p[1]}` : p[0];
  return LANE_KO[key] || (key.startsWith('tk:') ? `📐 ${FAM[key.slice(3)]?.ko || key.slice(3)}` : key);
}

// ── 🧭 하이쿠 회의 (하루 두 번 13시·21시 · 그 뒤 유진 손절 3번↑일 때만 · 하루 25원 · 장부 YJM)
export const YJM_SCHEMA = Object.freeze({ type: 'object', properties: { summary: { type: 'string' }, ideas: { type: 'array', items: { type: 'object', properties: { who: { type: 'string', enum: ['YUJIN', 'WATCH'] }, what: { type: 'string' }, test: { type: 'string' } }, required: ['who', 'what', 'test'], additionalProperties: false } } }, required: ['summary', 'ideas'], additionalProperties: false });
export function ylCost(now = Date.now()) { try { return +load('aicost', {})?.[kstDay(now)]?.[YL.who] || 0; } catch { return 0; } }
export function ylMeetDue(st, notes, now = Date.now()) {
  const h = kstHour(now), slot = `${kstDay(now)}:${h}`;
  if (!YL.meetH.includes(h) || st.meet?.slot === slot) return null;
  const since = +st.meet?.at || 0, stops = notes.filter(n => n.c > since && isLossStop(n));
  return stops.length >= YL.meetMin ? { slot, stops } : null;
}
export function ylMeetPrompt(stops, st) {
  const L = stops.slice(-12).map(n => `${hhmm(n.c)} ${n.m} ${ylKeyKo(n.G)} ${sg(n.d)}% · ${ylNoteKo(n)} · ${n.att ? ATT_KO[n.att] : '?'} · ${ylFeatKo(n.f || {})}`);
  const R = Object.values(st.rules).filter(r => r.ph !== 'shadow' || r.ok).slice(0, 8).map(r => `${ylKeyKo(r.id)} '${ylRuleKo(r.id)}' ${r.ph} n${r.n} t${r.t}`);
  return {
    system: '당신은 빗썸 원화 코인 단타 앱의 두 직원입니다: 🎯 유진(YUJIN · 사는 쪽 · 전담 코인 데스크와 차트 기술 매수 길)과 👀 지훈(WATCH · 보유 감시·매도). 코드가 쓴 최근 손절 노트만 근거로, 숫자를 지어내지 말고, 짧은 한국어로 답하세요. summary: 두 사람 대화 요약 2문장 이내(120자). ideas: 최대 3개 · who 는 YUJIN 또는 WATCH · what 은 무엇을 바꿔 볼지 (50자 안) · test 는 그림자로 어떻게 시험할지 (50자 안). 매매를 직접 바꾸라는 말은 하지 말고 그림자 실험으로만 제안하세요. JSON 으로만 답하세요.',
    user: `최근 유진 손절 ${stops.length}건:\n${L.join('\n')}\n\n지금 배운 규칙:\n${R.join('\n') || '아직 없음'}`,
  };
}
const parseJson = t => { if (t && typeof t === 'object') return t; const s = String(t ?? ''); const i = s.indexOf('{'), j = s.lastIndexOf('}'); if (i < 0 || j <= i) return null; try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; } };
export function ylMeetValid(j) {
  if (!j || typeof j !== 'object') return null;
  const sum = typeof j.summary === 'string' ? j.summary.replace(/[<>\n\r]/g, ' ').trim().slice(0, 160) : '';
  const ideas = (Array.isArray(j.ideas) ? j.ideas : []).filter(x => x && typeof x === 'object' && typeof x.what === 'string' && x.what.trim()).slice(0, 3).map(x => ({ who: x.who === 'WATCH' ? 'WATCH' : 'YUJIN', what: x.what.replace(/[<>\n\r]/g, ' ').trim().slice(0, 60), test: String(x.test || '').replace(/[<>\n\r]/g, ' ').trim().slice(0, 60) }));
  if (!sum && !ideas.length) return null;
  return { sum: sum || `아이디어 ${ideas.length}개`, ideas };
}
export async function ylAsk(eng, p, noThink = false) {
  let r;
  try { r = await eng.llm.ask({ system: p.system, user: p.user, schema: YJM_SCHEMA, model: YL.model, effort: YL.effort, ...(noThink ? { noThink: true } : { think: 'adaptive' }), maxTokens: YL.maxTokens, who: YL.who, bill: YL.who, side: true, timeoutMs: YL.timeoutMs }); }
  catch (e) { const j = e?.text ? parseJson(e.text) : null; if (j) return j; throw e; }
  const j = r?.json && typeof r.json === 'object' ? r.json : parseJson(r?.text);
  if (!j) throw new Error('AI 응답을 읽지 못했습니다');
  return j;
}
export async function ylMeetTick(eng, now = Date.now(), { send = tgSend, ask = ylAsk, cost = ylCost, q = qaQueue } = {}) {
  const st = ylLoad(), due = ylMeetDue(st, ylLog(), now); if (!due) return null;
  st.meet = { ...(st.meet || {}), slot: due.slot };
  let skip = '';
  if (!eng?.llm?.ready) skip = 'AI 키 없음';
  else if (cost(now) + YL.estKRW > YL.capKRW) skip = `오늘 ${YL.capKRW}원 다 씀`;
  if (skip) { st.meet = { ...st.meet, at: now, skip }; ylSave(st); return st.meet; }
  ylSave(st);
  const p = ylMeetPrompt(due.stops, st);
  let v = null, err = '';
  try { v = ylMeetValid(await ask(eng, p, false)); } catch (e) { err = String(e?.message || e).slice(0, 40); }
  if (!v && cost(now) + YL.estKRW <= YL.capKRW) { try { v = ylMeetValid(await ask(eng, p, true)); err = v ? '' : err || '답 못 읽음'; } catch (e) { err = String(e?.message || e).slice(0, 40); } } // 생각 끄고 한 번 더
  const w = ylLoad();
  if (!v) { w.meet = { ...w.meet, slot: due.slot, at: now, skip: `AI 실패: ${err || '답 못 읽음'}` }; ylSave(w); return w.meet; }
  w.meet = { slot: due.slot, at: now, n: due.stops.length, sum: v.sum, ideas: v.ideas };
  let fresh = 0;
  for (const x of v.ideas) { try { const r = q({ key: `yjm:${x.what}`.slice(0, 60), txt: `${x.who === 'WATCH' ? '👀 지훈' : '🎯 유진'} ${x.what}${x.test ? ` (시험: ${x.test})` : ''}`, src: '🧭' }, now); if (r?.ok) fresh++; } catch { /* 연구 쪽 */ } }
  const lines = [{ k: 'DESK', t: `🧭 유진·지훈 회의 (Haiku): ${v.sum}` }, { k: 'WATCH', t: v.ideas.length ? `💡 연습 실험 ${v.ideas.length}개: ${v.ideas.map(x => x.what).join(' · ')} (매매는 안 바꿈 · 🏛 연구실 줄로)` : '💡 이번엔 새 아이디어 없음' }];
  w.rv = { at: now, meet: 1, lines }; ylSave(w);
  for (const l of lines) { try { eng.ui?.say?.(l.k, l.t); } catch { /* 말만 */ } }
  try { rtOf(eng).onReview?.({ at: now, kind: 'meet', lines }); } catch { /* 그림만 */ }
  if (fresh) { try { send(`🧭 유진·지훈 회의: 새 연습 실험 ${fresh}개 (${v.ideas.map(x => x.what).join(' · ')})`.slice(0, 200), `yjm:${due.slot}`, eng.cfg); } catch { /* 알림만 */ } }
  return w.meet;
}

// ── 🎯 유진 매수법 성적표 + 손절 공부 카드 (서버 → 폰 · 작게)
const DESK_TAG_KO = { base: '기본 매수', trial: '🟡 시험 매수', loose: '완화 매수', fam: '🟢 종류 증명', sc: '🧠 점수 매수', wide: '📏 넓은 손절', evx: '🔓 새 문턱', re: '↩ 눌림 재진입' };
const tagOfTrade = t => { const k = t.dk || {}; return k.trial ? 'trial' : k.loose ? 'loose' : k.wide ? 'wide' : k.evx ? 'evx' : k.re ? 're' : 'base'; };
export function ylView(cfg = {}, now = Date.now(), { trades = [], tkV = null, notes = ylLog(), st = ylLoad() } = {}) {
  const mdTr = (trades || []).filter(t => t && !t.gone && isYjVia(t.via) && (t.mode || 'dry') === (cfg.mode || 'dry'));
  const d0 = kstDay(now), wk = now - 7 * 864e5, at = t => Date.parse(t.at) || 0;
  const byPid = new Map(notes.map(n => [n.id, n]));
  const rows = new Map();
  const row = k => { if (!rows.has(k)) rows.set(k, { dn: 0, wn: 0, w: 0, ds: [], sum: 0, st: 0, sB: 0, sS: 0, tk: 0 }); return rows.get(k); };
  const deskSt = cfg.deskMode === 'off' ? 'off' : cfg.deskMode === 'shadow' ? 'sh' : 'live';
  for (const t of mdTr) {
    const ta = at(t); if (ta < wk) continue;
    const n = byPid.get(t.pid), k = t.via === 'desk' ? `d:${n?.i && DESK_TAG_KO[n.i] ? n.i : tagOfTrade(t)}` : `k:${tkIdOfVia(t.via)}`, r = row(k);
    r.wn++; if (kstDay(ta) === d0) r.dn++; if (+t.pct > 0) r.w++; r.ds.push(+t.pct || 0); r.sum += +t.pnl || 0;
    if (isStopT(t) && !(+t.pct > 0)) { r.st++; if (n?.att === 'B' || n?.att === 'M') r.sB++; if (n?.att === 'S' || n?.att === 'M') r.sS++; if ((n?.cs || []).includes('tick')) r.tk++; }
  }
  const tkRow = id => (tkV?.t || []).find(x => x[0] === id) || null, tkSt = s => (/^live/.test(s || '') ? `x${['0.25', '0.5', '1'][+String(s).slice(4) || 0]}` : s === 'rest' ? 'rest' : s === 'shadow' ? 'sh' : s === 'off' ? 'off' : '');
  const R = [];
  for (const k of Object.keys(DESK_TAG_KO)) { const r = rows.get(`d:${k}`); if (!r && k !== 'base') continue; const s = ylStat((r?.ds) || []); R.push([`d:${k}`, deskSt, r?.dn || 0, r?.wn || 0, r?.wn ? Math.round(r.w / r.wn * 100) : null, r3(s.mean), Math.round(r?.sum || 0), r2(s.t), null, r?.st || 0, r?.sB || 0, r?.sS || 0, r?.tk || 0]); }
  for (const T of TECH) { const r = rows.get(`k:${T.id}`), x = tkRow(T.id), s = ylStat((r?.ds) || []); R.push([`k:${T.id}`, tkSt(x?.[1]) || (cfg.techLanes === 'off' ? 'off' : cfg.techLanes === 'shadow' ? 'sh' : 'x0.25'), r?.dn || 0, r?.wn || 0, r?.wn ? Math.round(r.w / r.wn * 100) : null, r3(s.mean), Math.round(r?.sum || 0), r2(s.t), x?.[7] ?? null, r?.st || 0, r?.sB || 0, r?.sS || 0, r?.tk || 0]); }
  R.sort((a, b) => b[6] - a[6] || b[3] - a[3]);
  const sumD = mdTr.filter(t => kstDay(at(t)) === d0), sumW = mdTr.filter(t => at(t) >= wk);
  const ru = Object.values(st.rules).filter(r => r.ph !== 'shadow' || (r.n || 0) >= 5).sort((a, b) => ({ live: 0, rest: 1, shadow: 2 }[a.ph] - { live: 0, rest: 1, shadow: 2 }[b.ph]) || (a.t ?? 0) - (b.t ?? 0)).slice(0, 12)
    .map(r => [r.id, r.ph === 'live' ? 'L' : r.ph === 'rest' ? 'R' : r.ok && +r.cr > 0 && -(r.t ?? 0) >= +r.cr ? 'W' : 'S', r.act === 'skip' ? 's' : 'h', r.n || 0, r.mW ?? null, r.mO ?? null, r.t ?? null, (r.blk || []).length, r3(ylStat((r.blk || []).map(x => x.d)).mean)]);
  const al = Object.values(st.alt).filter(a => a.ph !== 'shadow' || (a.n || 0) >= 5).sort((a, b) => ({ live: 0, rest: 1, shadow: 2 }[a.ph] - { live: 0, rest: 1, shadow: 2 }[b.ph]) || (b.t ?? -9) - (a.t ?? -9)).slice(0, 10)
    .map(a => [a.id, a.ph === 'live' ? 'L' : a.ph === 'rest' ? 'R' : a.ok && a.dom && !a.po && +a.cr > 0 && (a.t ?? 0) >= +a.cr ? 'W' : 'S', a.n || 0, a.m ?? null, a.t ?? null]);
  const cz = {}, att = {}; for (const n of notes) if (n.c >= wk && isLossStop(n)) { for (const c of n.cs || []) cz[c] = (cz[c] || 0) + 1; if (n.att) att[n.att] = (att[n.att] || 0) + 1; }
  const no = notes.filter(isLossStop).slice(-10).reverse().map(n => [n.c, n.nm || n.m, n.G, n.d, (n.cs || []).join(','), n.att || '', n.ok ? 1 : 0]);
  const mt = st.meet?.at ? { at: st.meet.at, s: String(st.meet.sum || st.meet.skip || '').slice(0, 120), i: (st.meet.ideas || []).map(x => `${x.who === 'WATCH' ? '👀' : '🎯'} ${x.what}`.slice(0, 50)) } : null;
  const rv = st.rv ? { at: st.rv.at, l: (st.rv.lines || []).slice(0, 8).map(x => [x.k, ylNoName(x.t).slice(0, 90)]) } : null;
  const rw = (st.rw || []).slice(-3).reverse().map(x => [+x.at || 0, `${x.nm} ${sg(x.d)}% · ${String(x.t || '').replace(/^이긴 이유: /, '')}`.slice(0, 90)]); // 🧭 v228.128 ✅ 이긴 복기
  let gr = null; try { gr = { ...ygView(), bf: ybSum(now) }; } catch { gr = null; } // 🧠📚 v228.124 배우는 중 · 과거 공부
  return { md: ylMode(cfg), top: [sumD.length, Math.round(sumD.reduce((a, t) => a + (+t.pnl || 0), 0)), sumW.length, Math.round(sumW.reduce((a, t) => a + (+t.pnl || 0), 0))], r: R, ru, al, cz, att, no, mt, rv, rw, cost: Math.round(ylCost(now)), gr };
}
const B = o => new TextEncoder().encode(JSON.stringify(o)).length;
export function ylSlim(v, max = YL.emitMax) {
  if (!v) return null;
  const o = { ...v, ...(v.gr ? { gr: { ...v.gr, r: [...(v.gr.r || [])] } } : {}), r: v.r.filter(r => r[3] > 0 || r[0] === 'd:base' || !/^x0\.25$|^sh$|^off$/.test(r[1])).map(r => { const a = [...r]; while (a.length > 2 && (a.at(-1) == null || a.at(-1) === 0)) a.pop(); return a; }), no: [...(v.no || [])], ru: [...(v.ru || [])], al: [...(v.al || [])], rw: [...(v.rw || [])] };
  while (B(o) > max && o.rw.length > 1) o.rw.pop(); // 🧭 v228.128
  while (B(o) > max && o.no.length) o.no.pop();
  while (B(o) > max && o.al.length) o.al.pop();
  while (B(o) > max && o.gr?.r?.length > 3) o.gr.r.pop(); // 🧠 v228.124
  while (B(o) > max && o.ru.length) o.ru.pop();
  while (B(o) > max && o.r.length > 1) o.r.pop();
  if (B(o) > max) { o.rv = null; o.mt = null; o.rw = []; }
  if (B(o) > max && o.gr) o.gr = { ...o.gr, r: [], hk: null };
  return o;
}
export function ylIn(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.r)) return null;
  const s = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n), nm = v => (v == null || v === '' || !fin(+v) ? null : +v), arr = v => (Array.isArray(v) ? v : []);
  const pad = (r, n) => { const a = [...r]; while (a.length < n) a.push(a.length >= 9 ? 0 : null); return a; };
  return {
    md: YL_MODES.includes(x.md) ? x.md : 'auto', top: arr(x.top).slice(0, 4).map(v => nm(v) || 0),
    r: arr(x.r).filter(Array.isArray).slice(0, 40).map(r0 => { const r = pad(r0, 13); return [s(r[0], 20), s(r[1], 6), nm(r[2]) || 0, nm(r[3]) || 0, nm(r[4]), nm(r[5]), nm(r[6]) || 0, nm(r[7]), nm(r[8]), nm(r[9]) || 0, nm(r[10]) || 0, nm(r[11]) || 0, nm(r[12]) || 0]; }),
    ru: arr(x.ru).filter(Array.isArray).slice(0, 12).map(r => [s(r[0], 40), s(r[1], 1), s(r[2], 1), nm(r[3]) || 0, nm(r[4]), nm(r[5]), nm(r[6]), nm(r[7]) || 0, nm(r[8])]),
    al: arr(x.al).filter(Array.isArray).slice(0, 10).map(r => [s(r[0], 40), s(r[1], 1), nm(r[2]) || 0, nm(r[3]), nm(r[4])]),
    cz: Object.fromEntries(Object.entries(x.cz && typeof x.cz === 'object' ? x.cz : {}).filter(([k]) => CZ_KO[k]).map(([k, v]) => [k, nm(v) || 0])),
    att: Object.fromEntries(Object.entries(x.att && typeof x.att === 'object' ? x.att : {}).filter(([k]) => ATT_KO[k]).map(([k, v]) => [k, nm(v) || 0])),
    no: arr(x.no).filter(Array.isArray).slice(0, 10).map(r => [nm(r[0]) || 0, s(r[1], 14), s(r[2], 12), nm(r[3]), s(r[4], 60), s(r[5], 1), r[6] ? 1 : 0]),
    mt: x.mt && typeof x.mt === 'object' ? { at: nm(x.mt.at) || 0, s: s(x.mt.s, 160), i: arr(x.mt.i).slice(0, 3).map(v => s(v, 60)) } : null,
    rv: x.rv && typeof x.rv === 'object' ? { at: nm(x.rv.at) || 0, l: arr(x.rv.l).filter(Array.isArray).slice(0, 8).map(l => [['DESK', 'WATCH'].includes(l[0]) ? l[0] : 'DESK', s(l[1], 110)]) } : null,
    rw: arr(x.rw).filter(Array.isArray).slice(0, 3).map(r => [nm(r[0]) || 0, s(r[1], 110)]), // 🧭 v228.128 ✅ 이긴 복기
    cost: nm(x.cost) || 0,
    gr: x.gr && typeof x.gr === 'object' ? { r: arr(x.gr.r).filter(Array.isArray).slice(0, 10).map(r => [s(r[0], 40), nm(r[1]) ?? 1, nm(r[2]) || 0, nm(r[3]) || 0, nm(r[4]), s(r[5], 24), s(r[6], 1)]), hk: Array.isArray(x.gr.hk) ? [nm(x.gr.hk[0]) || 0, s(x.gr.hk[1], 120)] : null, c: nm(x.gr.c) || 0, bf: arr(x.gr.bf).slice(0, 6).map((v, j) => (j === 4 ? s(v, 4) : nm(v) || 0)) } : null, // 🧠📚 v228.124
  };
}
export const ylSumC = (eng, now = Date.now(), o = {}) => ylSlim(ylView(eng?.cfg || {}, now, o));
// 글자 · 화면
const ST_KO = { live: '실전', sh: '연습', off: '꺼짐', rest: '쉼', 'x0.25': '실전 ×0.25', 'x0.5': '실전 ×0.5', x1: '실전 ×1' };
const PH_KO = { L: '✅ 실전', R: '↩ 3일 쉼', W: '🧮 심판 대기', S: '🧪 연습' };
const rowKo = k => (k.startsWith('d:') ? `🎯 ${DESK_TAG_KO[k.slice(2)] || k.slice(2)}` : `📐 ${TECH_BY[k.slice(2)]?.ko || k.slice(2)}`);
const famOf = k => (k.startsWith('d:') ? 'desk' : TECH_BY[k.slice(2)]?.fam || 'etc');
const FAM_KO = id => (id === 'desk' ? '🎯 유진 데스크' : FAM[id]?.ko || id);
export function ylLever(v) {
  if (!v) return '';
  const L = v.ru.filter(r => r[1] === 'L').length + v.al.filter(r => r[1] === 'L').length, S = v.ru.filter(r => r[1] !== 'L' && r[1] !== 'R').length;
  return `🎯 유진 손절 공부: 실전 ${L} · 연습 ${S}${v.md !== 'auto' ? ` (⚙ ${v.md === 'off' ? '끔' : '기록만'})` : ''} · 7일 유진 ${v.top[2]}건 ${won(v.top[3])}`;
}
export function ylTopHtml(v, esc = s => String(s)) {
  return `<p class="note"><b>오늘 유진 ${v.top[0]}건 ${esc(won(v.top[1]))} · 7일 ${v.top[2]}건 ${esc(won(v.top[3]))}</b>${v.md !== 'auto' ? ` · ⚙ ${v.md === 'off' ? '손절 공부 끔' : '손절 공부 기록만'}` : ''}</p>`;
}
// 📋 v228.116 성적표 위 요약 (대표님 요청): 7일 승률 · 비용 뺀 평균 · 잘 되는 3 · 안 되는 3 · 손절 산/판 · 배운 규칙
export function ylSumHtml(v, esc = s => String(s)) {
  if (!v || !Array.isArray(v.r)) return '';
  const rs = v.r.filter(r => r[3] > 0), n = rs.reduce((a, r) => a + r[3], 0);
  if (!n) return `<div class="ylsum"><p class="note"><b>📋 요약</b> · 7일 유진 매매 아직 없음</p></div>`;
  const w = rs.reduce((a, r) => a + (r[4] != null ? Math.round(r[4] * r[3] / 100) : 0), 0);
  const mN = rs.filter(r => r[5] != null), mw = mN.reduce((a, r) => a + r[3], 0), m = mw ? mN.reduce((a, r) => a + r[5] * r[3], 0) / mw : null;
  const st = rs.reduce((a, r) => a + (r[9] || 0), 0), sB = rs.reduce((a, r) => a + (r[10] || 0), 0), sS = rs.reduce((a, r) => a + (r[11] || 0), 0);
  const by = [...rs].sort((a, b) => b[6] - a[6]), nm = r => esc(rowKo(r[0]));
  const good = by.filter(r => r[6] > 0).slice(0, 3).map(r => `${nm(r)} ${esc(won(r[6]))} (${r[3]}건)`).join(' · ') || '아직 없음';
  const bad = by.filter(r => r[6] < 0).reverse().slice(0, 3).map(r => `${nm(r)} ${esc(won(r[6]))} (${r[3]}건)`).join(' · ') || '없음';
  const live = (v.ru || []).filter(r => r[1] === 'L').length + (v.al || []).filter(r => r[1] === 'L').length, tst = (v.ru || []).filter(r => r[1] === 'S' || r[1] === 'W').length;
  const tot = v.top?.[3] ?? rs.reduce((a, r) => a + r[6], 0), mood = tot > 0 ? '🟢 벌고 있어요' : tot < 0 ? '🔴 잃고 있어요' : '⚪ 본전';
  return `<div class="ylsum" style="border:2px solid #2a231e;border-radius:10px;padding:8px;margin:6px 0"><p class="note"><b>📋 요약 · 7일 ${mood}</b></p><ul class="yllist">`
    + `<li>매매 ${n}건 · 승률 ${Math.round(w / n * 100)}% · 비용 뺀 평균 ${m == null ? '—' : esc(sg(Math.round(m * 1e3) / 1e3))}% · 합계 ${esc(won(tot))}</li>`
    + `<li>👍 잘 되는 매수법: ${good}</li><li>👎 안 되는 매수법: ${bad}</li>`
    + `<li>🛑 손절 ${st}건 (🧭 산 탓 ${sB} · 판 탓 ${sS})</li>`
    + `<li>🧪 배운 규칙: 실전 ${live} · 시험 중 ${tst}</li></ul></div>`;
}
export function ylSheetHtml(v0, esc = s => String(s)) {
  const v = ylIn(v0); if (!v) return '<p class="empty">아직 성적표가 없어요 (서버 값을 기다리는 중일 수 있어요)</p>';
  const fams = [...new Set(v.r.map(r => famOf(r[0])))];
  const td = (x, f = y => y) => `<td>${x == null ? '—' : esc(f(x))}</td>`;
  const line = r => `<tr>${`<td>${esc(rowKo(r[0]))}</td>`}${td(ST_KO[r[1]] || r[1] || '—')}${td(r[2])}${td(r[3])}${td(r[4], x => `${x}%`)}${td(r[5], x => `${sg(x)}%`)}${td(r[6], won)}${td(r[7])}${td(r[8], x => `${x}%`)}${td(`${r[9]} (${r[10]}/${r[11]})`)}${td(r[12])}</tr>`;
  const sub = f => { const rs = v.r.filter(r => famOf(r[0]) === f), n = rs.reduce((a, r) => a + r[3], 0), s = rs.reduce((a, r) => a + r[6], 0), d = rs.reduce((a, r) => a + r[2], 0); return `<tr class="sub"><td colspan="2"><b>${esc(FAM_KO(f))} 합계</b></td><td>${d}</td><td>${n}</td><td colspan="2"></td><td><b>${esc(won(s))}</b></td><td colspan="4"></td></tr>`; };
  const body = fams.sort((a, b) => v.r.filter(r => famOf(r[0]) === b).reduce((x, r) => x + r[6], 0) - v.r.filter(r => famOf(r[0]) === a).reduce((x, r) => x + r[6], 0)).map(f => v.r.filter(r => famOf(r[0]) === f).map(line).join('') + sub(f)).join('');
  const lr = [...v.ru.map(r => `<tr><td>🧪 ${esc(ylKeyKo(r[0]))} '${esc(ylRuleKo(r[0]))} ${r[2] === 's' ? '안 사기' : '반만'}'</td><td>${esc(PH_KO[r[1]] || r[1])}</td><td colspan="2">${r[3]}</td><td colspan="2">있을 때 ${esc(sg(r[4]))}% · 없을 때 ${esc(sg(r[5]))}%</td><td>${r[7] ? `막음 ${r[7]} (${esc(sg(r[8]))}%)` : ''}</td><td>${r[6] ?? '—'}</td><td colspan="3"></td></tr>`),
    ...v.al.map(a => `<tr><td>${JH_ALTS.includes(String(a[0]).split(':').at(-1)) ? '👀' : '🎯'} ${esc(ylKeyKo(a[0]))} ${esc(ylRuleKo(a[0]))}</td><td>${esc(PH_KO[a[1]] || a[1])}</td><td colspan="2">${a[2]}</td><td colspan="2">짝 차이 ${esc(sg(a[3], 3))}%p</td><td></td><td>${a[4] ?? '—'}</td><td colspan="3"></td></tr>`)].join('');
  return ylTopHtml(v, esc) + ylSumHtml(v, esc) + `<div class="ylsheet" style="overflow-x:auto"><table class="yltab"><thead><tr><th>매수법</th><th>상태</th><th>오늘</th><th>7일</th><th>승률</th><th>비용 뺀 평균</th><th>합계</th><th>t</th><th>체결률</th><th>손절 (산/판)</th><th>호가 단위</th></tr></thead><tbody>${body}${lr ? `<tr class="sub"><td colspan="11"><b>🧪 배운 규칙·방식 (그림자 → 증명 → 🧮 심판 → 실전)</b></td></tr>${lr}` : ''}</tbody></table></div>`
    + '<p class="note">7일 합계 순 · 손절 (산 탓/판 탓) · 호가 단위 = 손절이 3틱 안이라 좁았던 손절 수 · 체결률은 📐 기술 길 지정가만</p>';
}
export function ylCardHtml(v0, esc = s => String(s)) {
  const v = ylIn(v0); if (!v) return '<p class="empty">서버 값을 기다려요</p>';
  if (v.md === 'off') return '<p class="empty">⚙ 🎯 유진 손절 공부가 꺼져 있어요 (예전 그대로)</p><p><button type="button" data-yl="sheet">📊 유진 매수법 성적표</button></p>';
  const cz = Object.entries(v.cz).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${CZ_KO[k]} ${n}`).join(' · ') || '7일 손절 없음';
  const at = Object.entries(v.att).map(([k, n]) => `${ATT_KO[k]} ${n}`).join(' · ');
  const ru = v.ru.map(r => `<li>${esc(PH_KO[r[1]] || r[1])} ${esc(ylKeyKo(r[0]))}: '${esc(ylRuleKo(r[0]))} ${r[2] === 's' ? '안 사기' : '반만'}' · 있을 때 ${esc(sg(r[4]))}% (${r[3]}건) / 없을 때 ${esc(sg(r[5]))}% · t ${r[6] ?? '—'}${r[1] === 'S' || r[1] === 'W' ? ` · 증명까지 ${Math.min(r[3], YL.minW)}/${YL.minW}` : ''}${r[7] ? ` · 막은 신호 ${r[7]}개 ${esc(sg(r[8]))}%` : ''}</li>`).join('');
  const al = v.al.map(a => `<li>${esc(PH_KO[a[1]] || a[1])} ${esc(ylKeyKo(a[0]))}: ${esc(ylRuleKo(a[0]))} · 같은 값 길 ${a[2]}건 차이 ${esc(sg(a[3], 3))}%p · t ${a[4] ?? '—'}</li>`).join('');
  const no = v.no.map(n => `<li>${esc(hhmm(n[0]))} ${esc(n[1])} ${esc(sg(n[3]))}% · ${esc(n[4] ? n[4].split(',').map(c => CZ_KO[c] || c).join(' · ') : '원인 없음')}${n[5] ? ` · 🧭 ${esc(ATT_KO[n[5]])}` : ''}${n[6] ? '' : ' (판 뒤 30분 보는 중)'}</li>`).join('');
  const mt = v.mt ? `<p class="note">🧭 하이쿠 회의 ${esc(hhmm(v.mt.at))}: ${esc(v.mt.s)}${v.mt.i.length ? `<br>💡 ${v.mt.i.map(esc).join(' · ')}` : ''} · 오늘 ${v.cost}원/${YL.capKRW}원</p>` : `<p class="note">🧭 하이쿠 회의: 13시·21시 (그 사이 유진 손절 ${YL.meetMin}번↑일 때만 · 하루 ${YL.capKRW}원)</p>`;
  return ylTopHtml(v, esc) + ylSumHtml(v, esc) + `<p><button type="button" data-yl="sheet">📊 유진 매수법 성적표</button> <button type="button" data-yl="rv">🧭 마지막 복기</button></p>`
    + `<p class="note">7일 손절 원인: ${esc(cz)}${at ? `<br>🧭 ${esc(at)}` : ''}</p>`
    + `<h4>🧪 배운 규칙 (산 쪽 · 유진)</h4>${ru ? `<ul class="yllist">${ru}</ul>` : `<p class="empty">아직 후보 없음 (규칙마다 있을 때 ${YL.minW}건 · 없을 때 ${YL.minO}건↑ 필요)</p>`}`
    + `<h4>👀 지훈 매도 공부 · 손절 폭·눌림 (같은 값 길 채점)</h4>${al ? `<ul class="yllist">${al}</ul>` : '<p class="empty">아직 채점 줄 없음</p>'}`
    + ylGrowHtml(v, esc)
    + `<h4>📝 최근 손절 노트</h4>${no ? `<ul class="yllist">${no}</ul>` : '<p class="empty">아직 없음 (유진 손절마다 써요)</p>'}`
    + (v.rw.length ? `<p class="note">✅ 이긴 복기 ${esc(hhmm(v.rw[0][0]))}: ${esc(v.rw[0][1])}</p>` : '') + mt;
}
// 🧠📚 v228.124 배우는 중 (조금씩 반영 · 과거 공부 · 하이쿠 규칙)
export function ylGrowHtml(v, esc = s => String(s)) {
  const g = v?.gr; if (!g) return '';
  const b = g.bf || [], bf = `📚 과거 공부: ${b[0] || 0}일 · 코인 ${b[1] || 0} · 노트 ${(b[2] || 0).toLocaleString('ko-KR')} · 진행 ${b[3] || 0}%${b[4] === 'run' ? ' (받는 중)' : ''}`;
  const li = g.r.map(r => `<li>${esc(ylKeyKo(r[0]))}: '${esc(r[5])}' ${r[6] === 'R' ? '↩ 3일 쉼' : r[1] > 1 ? `⬆ ×${r[1]}` : `×${r[1]}`}${r[6] === 'C' ? ' (상한 밖)' : ''} · 근거 ${r[2]}건 (실전 ${r[3]}) · t ${r[4] ?? '—'}</li>`).join('');
  return `<h4>🧠 배우는 중 (증거만큼 조금씩 · 바닥 ×0.5 · ⬆ 키우기 ×${YG.upK})</h4><p class="note">${esc(bf)}${g.hk ? `<br>🤖 ${esc(hhmm(g.hk[0]))} ${esc(g.hk[1])}` : ''}${g.c ? ` · 하이쿠 후보 ${g.c}개` : ''}</p>`
    + (li ? `<ul class="yllist">${li}</ul>` : '<p class="empty">아직 근거가 쌓이는 중 (있을 때 6건↑ · t ≤ −1 이면 ×0.85)</p>');
}
export function ylRvHtml(v0, esc = s => String(s)) {
  const v = ylIn(v0);
  const rw = v?.rw?.length ? `<p class="note">✅ 이긴 복기 (장면 없이 유진 한 줄)</p><ul class="yllist">${v.rw.map(([at, t]) => `<li>${esc(hhmm(at))} <b>🎯 유진</b>: ${esc(t)}</li>`).join('')}</ul>` : ''; // 🧭 v228.128
  if (!v?.rv?.l?.length) return '<p class="empty">아직 🧭 유진·지훈 복기가 없어요. 유진 손절이 나면 1층 대표실 옆 📚 복기·매도실에서 해요.</p>' + rw;
  return `<p class="note">🧭 ${esc(hhmm(v.rv.at))} 유진·지훈 복기 (📚 복기·매도실)</p><ul class="yllist">${v.rv.l.map(([k, t]) => `<li><b>${k === 'WATCH' ? '👀 지훈' : '🎯 유진'}</b>: ${esc(ylNoName(t))}</li>`).join('')}</ul>` + rw;
}
export function ylStaffHtml(v0, esc = s => String(s)) {
  const v = ylIn(v0); if (!v) return '';
  return `<h4>🎯 손절 공부 · 매수법 성적표</h4><p class="note">${esc(ylLever(v))}</p><p><button type="button" data-yl="sheet">📊 유진 매수법 성적표</button> <button type="button" data-yl="rv">🧭 마지막 복기</button></p>`;
}
// 📋 직무표 줄 [상태, 숫자]
export function ylJobRow(cfg = {}) {
  const md = ylMode(cfg), st = ylLoad(), L = Object.values(st.rules).filter(r => r.ph === 'live').length + Object.values(st.alt).filter(a => a.ph === 'live').length;
  return [{ auto: '자동 (증명된 것만 실전)', shadow: '기록만', off: '⚙ 끔' }[md], `실전 ${L} · 손절 노트 ${ylLog().filter(isLossStop).length}`];
}
// 🧪 현황판 진행 (가장 증명에 가까운 연습 규칙)
export function ylProgress() {
  const st = ylLoad(), best = Object.values(st.rules).filter(r => r.ph === 'shadow').sort((a, b) => (b.n || 0) - (a.n || 0))[0];
  return best ? { n: Math.min(best.n || 0, YL.minW), need: YL.minW, t: best.t == null ? null : -best.t, tNeed: -YL.tRule } : null;
}
export function ylState(cfg = {}) {
  const md = ylMode(cfg); if (md === 'off') return 'off'; if (md === 'shadow') return 'shadow';
  const st = ylLoad(); return Object.values(st.rules).some(r => r.ph === 'live') || Object.values(st.alt).some(a => a.ph === 'live') ? 'live' : Object.values(st.rules).some(r => r.ph === 'rest') ? 'rest' : 'shadow';
}
