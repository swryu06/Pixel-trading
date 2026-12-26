// ⚡ v205 차트 신호 → 매매 (코드 · AI 0원 · 빗썸 공개 봉만)
//  ① 신호: 차트 탭의 ⚡ 박스 돌파(sim.boFired) · 🗜 스퀴즈 풀림(sim.sqzFired)이 '마감된' 1분봉·5분봉에서 남 (진행 중 봉은 안 봄 · 미래 봉 안 씀)
//     볼 코인: 회의 후보 + 1시간 거래대금 상위 + 15분 많이 오른 코인 (최대 6개 · 보유 코인은 안 삼) · 1분봉은 이 코인만 (요청 아낌: 처음 200봉 · 그 뒤 새 봉 몇 개만)
//  ② 꼭대기 거르기: 30분 +1%↑(5분봉 +1.5%↑) · 같은 오름(최근 저점 뒤) 3번째 ⚡↑ · 1시간 VWAP 위 +1%↑ · RSI(14) 75↑ → 안 삼
//  ③ 계획: 손절 = 깨진 박스(앞 12봉) 최저가 −0.1% (손절 한도보다 멀면 안 삼) · 목표 = 산 값 + 박스 높이 (최소 비용 ×2)
//     목표 절반(+0.5×목표)에서 본전+비용 · 목표 뒤엔 최고가에서 따라가며 팖 · 시간 정리 20분(1분봉) / 60분(5분봉)
//  ④ 시험: (코인|전체) × 신호 × 봉마다 같은 계획 · 비용 뺌 · 거르기를 통과한 신호만 셈 (걸러진 신호는 따로 · 거르기가 맞는지 봄)
//     기준선(아무 봉에서나 샀다면)을 빼고 · 줄여 보고(setups.shrink) · 코인 5개 · 100번↑부터 믿음
//     5분봉: 받아 둔 1년 차트(chartcache · 지금 5분봉은 90일) · 1분봉: 지켜본 코인 봉을 쌓아 30일
//  ⑤ 길: 믿을 만하고 기대 ≥ 💪 매수 강도 기대 문턱 ×2 → 회의 없이 코드 매수 (매수 유형 'chartSig' · 🧭 성적 나쁘면 쉼 · 처음 20번은 크기 ×0.5 · 1시간 6번)
//     아니면 🎯 즉시 회의 (instant.js 출처 'chart' · 같은 지킴)
//  ⚙ chartSig: 'on'(기본) | 'off'
import { boFired, sqzFired, squeezeSeries, scalpTrail, mergeBars, isScalp, BOX } from './sim.js';
import { shrink, capOf, stopCapOf, suCapOf, rdBlocked, rdNow } from './setups.js'; // 🔀 v205 합침: suCapOf 📐 손절 폭 상한 1.2% (v199)
import { noteFill, costOf } from './slippage.js'; // 🔀 v200 합침: 체결 기록 · 비용 한 곳
import { load, save } from './store.js';
import { nlSevere } from './newssev.js'; // 🚫 v228
import * as J from './journal.js';
import { bookImbalance } from './ta.js';
import { warnNote } from './market.js'; // 🩹 v226.15
import { spreadMaxOf } from './upgate.js';
import { sizePlan } from './risk.js';
import { bePlusPos } from './entry.js';
import { uid } from './engine-rules.js';
import { bsKnobs } from './buystr.js';
import { binAdd, rbBlocked, rbChip } from './robust.js'; // 🧪 v207 운 거르기

const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
const pc = x => `${x > 0 ? '+' : ''}${x}%`;

export const CS = Object.freeze({
  tfs: [1, 5], hold: { 1: 20, 5: 12 }, warm: 61,
  runBars: { 1: 30, 5: 6 }, runPct: { 1: 1, 5: 1.5 }, legLook: { 1: 60, 5: 36 }, legMax: 2, vwapBars: { 1: 60, 5: 12 }, vwapPct: 1, rsiN: 14, rsiMax: 75, // ② 꼭대기
  buf: 0.1, stopMin: 0.25, beK: 0.5, tgtCostK: 2,                                                                  // ③ 계획
  kCoin: 20, kAll: 40, prior: -0.05, minCoins: 5, minAll: 100,                                                    // ④ 시험 (setups 와 같은 줄이기)
  evK: 2, evMin: 0.1, tMin: 2, halfMin: 20, firstN: 20, firstX: 0.5, perHour: 6, maxOpen: 2, lateMax: 0.6,                 // ⑤ 코드 매수 (🔧 검사: t값·앞뒤 절반·최소 기대 · 동시 보유 2개 · 박스 위 +0.6%↑ 늦음)
  maxCoins: 6, tickSec: 15, lagMs: 3e3, keepBars: 240, fullMin: 15, candMs: 120e3, keep1d: 30, keepE: 400, keepCoins: 30, tailN: 2, statH: 6, statSec: 60, logKeep: 300,
  key: 'csStats', logKey: 'csLog',
});
export const TF_KO = Object.freeze({ 1: '1분', 5: '5분' });
export const K_KO = Object.freeze({ bo: '박스 돌파', sq: '스퀴즈 풀림' });
export const K_ICON = Object.freeze({ bo: '⚡', sq: '🗜' });
export const csOn = cfg => isScalp(cfg) && cfg?.chartSig !== 'off';

// ── 봉 ─────────────────────────────────────────────────────────────
export const barMs = b => (fin(b?.ms) ? b.ms : Date.parse(String(b?.t).slice(0, 19) + '+09:00'));
// 마감된 봉만 (시작 + 봉 길이 ≤ 지금)
export const closedBars = (bars, tf, now = Date.now()) => (bars || []).filter(b => b && b.close > 0 && fin(barMs(b)) && barMs(b) + tf * 60e3 <= now);
// 1년 차트 열(chartcache unpack: t 분) → 봉
export function colsToBars(S) {
  const out = [];
  for (let i = 0; i < (S?.n || 0); i++) out.push({ ms: S.t[i] * 60e3, open: S.o[i], high: S.h[i], low: S.l[i], close: S.c[i], value: S.v[i] });
  return out;
}

// ── 지표 (봉 i 까지만) ──────────────────────────────────────────────
export function rsiAt(done, i, n = CS.rsiN) {
  if (!(i >= n)) return null;
  const a = Math.max(1, i - n * 5);
  let g = 0, l = 0;
  for (let k = a; k < a + n; k++) { const d = done[k].close - done[k - 1].close; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  for (let k = a + n; k <= i; k++) { const d = done[k].close - done[k - 1].close; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
  return l === 0 ? (g > 0 ? 100 : 50) : 100 - 100 / (1 + g / l);
}
// 거래대금 가중 평균가 (봉 n개 · 대표가 = (고+저+종)/3)
export function vwapAt(done, i, n) {
  let v = 0, q = 0;
  for (let k = Math.max(0, i - n + 1); k <= i; k++) { const b = done[k], p = (b.high + b.low + b.close) / 3, x = b.value || 0; if (p > 0 && x > 0) { v += x; q += x / p; } }
  return q > 0 ? v / q : null;
}
// 같은 오름의 몇 번째 ⚡ 인가: 최근 legLook 봉 최저가 뒤로 나온 박스 돌파 수 + 지금 신호 1
export function legCount(done, i, tf, bo = null, K = CS) {
  const a = Math.max(0, i - K.legLook[tf] + 1);
  let lo = Infinity, li = a;
  for (let k = a; k <= i; k++) if (done[k].low < lo) { lo = done[k].low; li = k; }
  let n = 1;
  for (let k = li; k < i; k++) if (bo ? bo[k] : boFired(done, k)) n++;
  return n;
}
// ② 꼭대기 거르기 → { ok, code, why, val }
export function topCheck(done, i, tf, K = CS, ctx = {}) {
  const c = done[i].close, rb = K.runBars[tf];
  if (i >= rb) { const run = (c / done[i - rb].close - 1) * 100; if (run >= K.runPct[tf]) return { ok: false, code: 'run', val: r2(run), why: `꼭대기라 안 삼 (30분 ${pc(r2(run))})` }; }
  const leg = legCount(done, i, tf, ctx.bo, K);
  if (leg > K.legMax) return { ok: false, code: 'leg', val: leg, why: `꼭대기라 안 삼 (같은 오름 ${leg}번째 ⚡)` };
  const vw = vwapAt(done, i, K.vwapBars[tf]);
  if (vw > 0) { const d = (c / vw - 1) * 100; if (d > K.vwapPct) return { ok: false, code: 'vwap', val: r2(d), why: `꼭대기라 안 삼 (1시간 VWAP 위 ${pc(r2(d))})` }; }
  const rsi = rsiAt(done, i, K.rsiN);
  if (rsi != null && rsi > K.rsiMax) return { ok: false, code: 'rsi', val: Math.round(rsi), why: `꼭대기라 안 삼 (RSI ${Math.round(rsi)})` };
  return { ok: true, code: '', why: '', leg };
}

// ── ③ 계획 ──────────────────────────────────────────────────────────
//  박스 = 신호 봉 앞 12봉 (boxLines 와 같음) · cap: 손절 한도 % (더 멀면 far → 안 삼)
export function planAt(done, i, entry, rt, cap, tf, K = CS) {
  if (!(i >= BOX.bars) || !(entry > 0)) return null;
  const w = done.slice(i - BOX.bars, i), hi = Math.max(...w.map(b => b.high)), lo = Math.min(...w.map(b => b.low));
  const raw = (entry - lo * (1 - K.buf / 100)) / entry * 100;
  if (!(raw > 0)) return null; // 이미 박스 아래
  if (entry > hi * (1 + K.lateMax / 100)) return { far: true, late: true, why: `박스 위로 이미 +${r2((entry / hi - 1) * 100)}% 지나침 → 안 삼` }; // 🔧 검사: 늦은 매수 (시험도 같은 기준)
  const stopPct = Math.max(raw, K.stopMin, rt);
  if (stopPct > cap + 1e-9) return { far: true, stopPct: r2(stopPct), why: `손절이 너무 멂 (−${r2(stopPct)}% > 한도 ${cap}%) → 안 삼` };
  const targetPct = Math.max((hi - lo) / entry * 100, K.tgtCostK * rt);
  return { stopPct: r3(stopPct), targetPct: r3(targetPct), beAt: r3(K.beK * targetPct), trail: r3(scalpTrail(stopPct)), maxMin: K.hold[tf] * tf, boxHi: hi, boxLo: lo };
}
// 계획대로 봉을 걸음 (같은 봉이면 손절 먼저 · 본전·따라가기는 다음 봉부터) → { r: 비용 전 %, why }
export function walkPlan(entry, bars, p, rt) {
  let stop = entry * (1 - p.stopPct / 100), peak = entry, ran = false, be = false;
  const tgt = entry * (1 + p.targetPct / 100), beAt = entry * (1 + p.beAt / 100), beLvl = entry * (1 + rt / 100);
  for (let j = 0; j < bars.length; j++) {
    const b = bars[j];
    if (b.low <= stop) return { r: (Math.min(b.open, stop) / entry - 1) * 100, why: ran ? 'trail' : be ? 'be' : 'stop', bars: j + 1 };
    if (!be && b.high >= beAt) { be = true; stop = Math.max(stop, beLvl); }
    if (b.high >= tgt) ran = true;
    if (ran) { peak = Math.max(peak, b.high); stop = Math.max(stop, peak * (1 - p.trail / 100)); }
  }
  const last = bars.at(-1);
  return last ? { r: (last.close / entry - 1) * 100, why: 'time', bars: bars.length } : { r: 0, why: 'none', bars: 0 };
}

// ── ① 신호 ───────────────────────────────────────────────────────────
export function sigsAt(done, i, ss = null) {
  const out = [];
  if (boFired(done, i)) out.push('bo');
  if (sqzFired(ss || squeezeSeries(done), i)) out.push('sq');
  return out;
}
// 지금 막 마감된 마지막 봉의 신호 → { done, i, t, sigs }
export function liveSigs(bars, tf, now = Date.now(), K = CS) {
  const done = closedBars(bars, tf, now), i = done.length - 1;
  if (i < K.warm) return { done, i, t: i >= 0 ? barMs(done[i]) : null, sigs: [] };
  return { done, i, t: barMs(done[i]), sigs: sigsAt(done, i) };
}

// ── ④ 시험 ───────────────────────────────────────────────────────────
//  신호 봉 i 마감 → 다음 봉 시가에 삼 → 계획대로 hold 봉 · 비용 뺌. 같은 신호는 앞 거래가 끝난 뒤에만 (거르기 통과한 것만 자리 차지)
//  from(ms): 이 시각 이하 신호 봉은 건너뜀 (1분봉 쌓기) · 돌려줌 { evs: [{ t, k, net, p, c }], lastT: 끝까지 걸어 본 마지막 신호 봉 시각 }
//  🔧 v209 검사: nx(ms) = 종류마다 다음 신호를 셀 수 있는 시각 (앞 거래가 끝나는 봉) · 1분봉 쌓기에서 부를 때마다 이어 받음 (겹친 거래를 따로 세지 않음)
//   기준선(_b)은 봉 번호가 아니라 시각으로 뽑음 (창이 미끄러져도 hold 봉마다 한 번)
export function sigBacktest(...a) { const g = sigGen(...a); let r; while (!(r = g.next()).done); return r.value; }
// 🔧 v226.15 같은 시험을 몇천 봉마다 쉬어 가며 (5분봉 90일 = 2만6천 봉을 한 번에 돌면 아이폰 화면이 0.5~1초 멈춤)
export async function sigBacktestAsync(...a) { const g = sigGen(...a); let r; while (!(r = g.next()).done) await new Promise(res => setTimeout(res, 0)); return r.value; }
const SIG_CHUNK = 2000;
function* sigGen(done, tf, rt, { cap = 1.5, K = CS, from = -Infinity, to = Infinity, base = true, nx = null } = {}) {
  const hold = K.hold[tf], n = (done || []).length, evs = [], bar = tf * 60e3;
  const next = { bo: fin(nx?.bo) ? nx.bo : -Infinity, sq: fin(nx?.sq) ? nx.sq : -Infinity, _b: fin(nx?._b) ? nx._b : -Infinity };
  let lastT = null;
  if (n < K.warm + hold + 2) return { evs, lastT, nx: next };
  const ss = squeezeSeries(done), bo = new Array(n);
  for (let i = 0; i < n; i++) { bo[i] = boFired(done, i); if ((i + 1) % SIG_CHUNK === 0) yield; }
  yield;
  for (let i = K.warm; i + hold < n; i++) {
    if ((i - K.warm + 1) % SIG_CHUNK === 0) yield;
    const t = barMs(done[i]); lastT = t;
    if (t > to) break; // 🔧 검사: 볼 코인에서 빠진 뒤 신호는 안 셈 (그 전 신호만 끝까지 채점)
    if (!(t > from)) continue;
    if (barMs(done[i + hold]) - t > hold * tf * 60e3) continue; // 봉이 이어지지 않음 (거래 없던 분)
    const ent = done[i + 1].open, path = done.slice(i + 1, i + 1 + hold);
    if (base && Math.floor(t / bar) % hold === 0 && t >= next._b) {
      const p = planAt(done, i, ent, rt, cap, tf, K);
      if (p && !p.far) { evs.push({ t, k: '_b', net: r3(walkPlan(ent, path, p, rt).r - rt), p: 1 }); next._b = barMs(done[i + hold]); }
    }
    const kinds = []; if (bo[i]) kinds.push('bo'); if (sqzFired(ss, i)) kinds.push('sq');
    for (const k of kinds) {
      if (t < next[k]) continue;
      const p = planAt(done, i, ent, rt, cap, tf, K);
      if (!p || p.far) continue; // 실제로도 안 삼
      const top = topCheck(done, i, tf, K, { bo }), net = r3(walkPlan(ent, path, p, rt).r - rt);
      evs.push({ t, k, net, p: top.ok ? 1 : 0, ...(top.ok ? {} : { c: top.code }) });
      if (top.ok) next[k] = barMs(done[i + hold]);
    }
  }
  return { evs, lastT, nx: next };
}
// 묶기: { bo, box(걸러진 ⚡), sq, sqx, _b } → [n, 이긴 수, 합, 제곱합, 뒤 절반 n, 뒤 절반 합] (🔧 검사: t값·앞뒤 절반 확인용 · 절반 = 이 기록 처음~끝 시각의 가운데)
const Z = () => [0, 0, 0, 0, 0, 0];
export function aggOf(evs) {
  const a = {}; let t0 = Infinity, t1 = -Infinity;
  for (const e of evs || []) if (fin(e.t)) { t0 = Math.min(t0, e.t); t1 = Math.max(t1, e.t); }
  const mid = t1 >= t0 ? (t0 + t1) / 2 : null;
  for (const e of evs || []) {
    const key = e.k === '_b' ? '_b' : e.k + (e.p ? '' : 'x'), x = (a[key] ||= Z());
    x[0]++; if (e.net > 0) x[1]++; x[2] = r3(x[2] + e.net); x[3] = r3(x[3] + e.net * e.net);
    if (mid != null && fin(e.t) && e.t > mid) { x[4]++; x[5] = r3(x[5] + e.net); }
  }
  return a;
}
const addA = (a, b) => (b ? a.map((v, i) => r3(v + (b[i] || 0))) : a);
export const statOf = a => (a?.[0] ? { n: a[0], w: Math.round(a[1] / a[0] * 100), m: r3(a[2] / a[0]) } : { n: 0, w: null, m: null });

// 저장: u1[m] = { e: [[분, 0 ⚡|1 🗜, net×1000, 통과 1|0]], b: [[날, n, 이긴 수, 합]] 기준선(하루 묶음), last(ms) } · u5[m] = { a: aggOf, at, n, v: 2 }
//  🔧 검사: 기준선은 하루 묶음으로 (신호 자리를 안 차지 · 정말 30일) · 쓰기는 한 번 돌 때 한 번 · 코인 30개 × 신호 400개
const KC = ['bo', 'sq', '_b'];
export const csState = () => { try { const s = load(CS.key, null); if (s && typeof s === 'object' && !Array.isArray(s)) { s.u1 ||= {}; s.u5 ||= {}; return s; } } catch { /* 새로 */ } return { u1: {}, u5: {} }; };
export function coinAgg(st, tf, m) {
  if (tf === 5) return st?.u5?.[m]?.a || {};
  const u = st?.u1?.[m], a = aggOf((u?.e || []).map(x => ({ t: x[0] * 60e3, k: KC[x[1]], net: x[2] / 1000, p: x[3] })));
  for (const b of u?.b || []) a._b = addA(a._b || Z(), [b[1], b[2], b[3], 0, 0, 0]);
  return a;
}
// 1분봉 쌓기: 새로 걸어 본 신호만 붙임 · 30일 · 코인당 600개 · 코인 40개
export function learn1(st, m, evs, lastT, now = Date.now(), K = CS) {
  const c = (st.u1[m] ||= { e: [], b: [], last: 0 }); c.b ||= [];
  for (const e of evs) {
    if (!(e.t > (c.last || 0))) continue;
    if (e.k === '_b') { const d = Math.floor(e.t / 86400e3); let x = c.b.find(y => y[0] === d); if (!x) c.b.push(x = [d, 0, 0, 0]); x[1]++; if (e.net > 0) x[2]++; x[3] = r3(x[3] + e.net); continue; }
    c.e.push([Math.round(e.t / 60e3), KC.indexOf(e.k), Math.round(e.net * 1000), e.p]);
  }
  if (fin(lastT)) c.last = Math.max(c.last || 0, lastT);
  const old = (now - K.keep1d * 86400e3) / 60e3;
  c.e = c.e.filter(x => x[0] >= old).slice(-K.keepE); c.b = c.b.filter(x => x[0] * 1440 >= old - 1440); c.at = now;
  const ks = Object.keys(st.u1).sort((a, b) => (st.u1[b].at || 0) - (st.u1[a].at || 0));
  for (const k of ks.slice(K.keepCoins)) delete st.u1[k];
  return st;
}
// 이 코인(없으면 전체) 이 신호 기대 → { ev, raw, base, n, N, coins, trusted }
export function evOf(st, tf, m, k, K = CS) {
  const coins = Object.keys(tf === 5 ? st?.u5 || {} : st?.u1 || {});
  const mine = m ? coinAgg(st, tf, m) : {}, cA = mine[k] || Z(), cB = mine._b || Z();
  let g = Z(), b = Z(), nc = cA[0] ? 1 : 0;
  const mins = new Set(); // 1분봉: 같은 분에 여러 코인이 낸 신호는 하나로 (BTC 하나가 움직인 것)
  if (tf === 1) for (const c of coins) for (const x of st.u1[c]?.e || []) if (KC[x[1]] === k && x[3]) mins.add(x[0]);
  for (const c of coins) { if (c === m) continue; const a = coinAgg(st, tf, c); if (a[k]?.[0]) { nc++; g = addA(g, a[k]); } b = addA(b, a._b); }
  const raw = shrink(cA[0], cA[2], g[0], g[2], K), base = shrink(cB[0], cB[2], b[0], b[2], K);
  const N = g[0] + cA[0];
  // 🔧 검사: 운 거르기 — 전체(이 코인 포함) 평균에서 기준선을 빼고 t값 (같은 분 신호는 하나로 셈) · 앞뒤 절반 둘 다 +
  const all = addA(g, cA), bAll = addA(b, cB), b0 = Math.max(0, bAll[0] ? bAll[2] / bAll[0] : 0), n = all[0];
  const sd = n > 1 ? Math.sqrt(Math.max(0, (all[3] - all[2] * all[2] / n) / (n - 1))) : 0, nEff = tf === 1 ? Math.min(n, mins.size || n) : n;
  const t = n > 1 && sd > 0 ? r2((all[2] / n - b0) / (sd / Math.sqrt(nEff))) : 0;
  const nA = n - all[4], h1 = nA >= K.halfMin ? r3((all[2] - all[5]) / nA - b0) : null, h2 = all[4] >= K.halfMin ? r3(all[5] / all[4] - b0) : null;
  return { ev: r3(raw - Math.max(0, base)), raw: r3(raw), base: r3(base), n: cA[0], N, coins: nc, trusted: nc >= K.minCoins && N >= K.minAll, t, nEff, h1, h2 };
}
// ⑤ 길: 'code'(회의 없이 삼) | 'meet'(즉시 회의) | 'skip'(믿을 만한데 기대 0 이하 → 안 삼)
//  🔧 검사: 코드 매수 = 믿음 + 기대 ≥ max(💪 문턱×2, 0.1%) + t값 2↑ + 앞뒤 절반 둘 다 + (운으로 넘지 않게)
export const csRoute = (x, floor, K = CS) => {
  if (x?.trusted && fin(x.ev) && x.ev <= 0) return 'skip';
  return x?.trusted && fin(x.ev) && fin(floor) && x.ev >= Math.max(K.evK * floor, K.evMin) - 1e-9 && x.t >= K.tMin && x.h1 > 0 && x.h2 > 0 ? 'code' : 'meet';
};
// 처음 20번은 ×0.5 (지금 모드 실제 거래)
export const csSizeX = (trades, mode, K = CS) => ((trades || []).filter(t => t?.via === 'chartSig' && (t.mode || 'dry') === (mode || 'dry') && !t.gone).length < K.firstN ? K.firstX : 1);
// 1시간 6번 (buys: 시각 또는 { t, m })
const bT = x => (fin(x) ? x : x?.t);
export const csHourOk = (buys, now = Date.now(), K = CS) => (buys || []).filter(x => now - bT(x) < 3600e3 && bT(x) <= now).length < K.perHour;

// ── 글 ───────────────────────────────────────────────────────────────
export function csText(s, name, out = {}) {
  const head = `${K_ICON[s.k] || '⚡'} 차트 신호: ${name || String(s.m).slice(4)} ${TF_KO[s.tf] || ''} ${K_KO[s.k] || s.k}`;
  if (out.act === 'code') return `${head} → 코드 매수 (시험 기대 ${pc(out.ev)})`;
  if (out.act === 'meet') return `${head} → 즉시 회의${fin(out.ev) ? ` (시험 기대 ${pc(out.ev)}${out.trusted ? '' : ' · 아직 못 믿음'})` : ''}`;
  return `${head} → ${out.why || '안 삼'}`;
}
// 차트 탭 표시용 기록 { at, m, tf, k, t(봉 시작 ms), act: code|meet|skip, why }
export const csLog = () => { try { const l = load(CS.logKey, []); return Array.isArray(l) ? l : []; } catch { return []; } };
export function csLogAdd(e, K = CS) { const l = csLog(); l.push(e); try { save(K.logKey, l.slice(-K.logKeep)); } catch { /* 표시만 */ } return e; }
// 차트 표시 (봉 단위가 같은 신호만): ✅ 산 것·회의 연 것 · ✖ 안 산 것 · 누르면 이유
export function csEvents(log, market, unit) {
  return (log || []).filter(e => e?.m === market && e.tf === unit && fin(e.t)).map(e => {
    const ok = e.act === 'code' || e.act === 'meet';
    return { kind: 'cs', why: e.why || '', m: { time: Math.floor((e.t + 9 * 3600e3) / 1000), position: 'aboveBar', color: ok ? '#2fa84f' : '#9a8f86', shape: 'circle', size: 0.6, text: ok ? '✅' : '✖' } };
  });
}
// 📒 기록 카드
export function csCard(cfg = {}, trades = [], log = csLog(), st = csState(), esc = s => String(s ?? ''), now = Date.now()) {
  const fmt = v => (fin(v) ? pc(v) : '—'), cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const cell = a => { const x = statOf(a); return x.n ? `${x.n}번 · ${x.w}%<br><b class="${cls(x.m)}">${fmt(x.m)}</b>` : '—'; };
  const rows = [], warn = [];
  for (const tf of CS.tfs) {
    let all = {}; for (const m of Object.keys(tf === 5 ? st.u5 || {} : st.u1 || {})) { const a = coinAgg(st, tf, m); for (const [k, v] of Object.entries(a)) all[k] = addA(all[k] || Z(), v); }
    for (const k of ['bo', 'sq']) {
      const x = evOf(st, tf, null, k), ps = statOf(all[k]), xs = statOf(all[k + 'x']);
      if (ps.n >= CS.minAll && xs.n >= CS.minAll / 2 && xs.m > ps.m) warn.push(`${TF_KO[tf]} ${K_ICON[k]}`); // 🔧 검사: 걸러진 신호가 더 나으면 알림 (거르기가 손해일 수 있음)
      rows.push(`<tr><td>${TF_KO[tf]} ${K_ICON[k]} ${K_KO[k]}</td><td>${cell(all[k])}</td><td>${cell(all[k + 'x'])}</td><td>${cell(all._b)}</td><td><b class="${cls(x.ev)}">${fmt(x.ev)}</b><br><small>${x.trusted ? '믿음' : `코인 ${x.coins}/${CS.minCoins} · ${x.N}/${CS.minAll}번`} · t ${x.t}${x.h1 != null && x.h2 != null ? ` · 앞 ${fmt(x.h1)}/뒤 ${fmt(x.h2)}` : ''}</small></td></tr>`);
    }
  }
  const md = cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? 'hand' : 'dry';
  const tr = (trades || []).filter(t => t?.via === 'chartSig' && (t.mode || 'dry') === md && fin(t.pct));
  const avg = tr.length ? r2(tr.reduce((s, t) => s + t.pct, 0) / tr.length) : null;
  const day = (log || []).filter(e => now - e.at < 86400e3), cnt = a => day.filter(e => e.act === a).length;
  const rbt = (() => { try { return rbChip('cs:'); } catch { return ''; } })(); // 🧪 v207
  return (cfg.chartSig === 'off' ? '<p class="note">⚙에서 꺼짐</p>' : '')
    + (rbt ? `<p class="note">${esc(rbt)} (그림자로 간 신호는 코드 매수 대신 즉시 회의)</p>` : '')
    + (warn.length ? `<p class="note">⚠ ${warn.join(' · ')}: 꼭대기 거르기로 걸러진 신호 성적이 더 좋아요 (거르기가 손해일 수 있음 · ${CS.minAll}번↑ 기준)</p>` : '')
    + `<table class="sb"><tr><th>신호</th><th>시험 (거르기 통과)</th><th>걸러진 신호</th><th>기준선 (아무 봉)</th><th>기대 (기준선 뺌)</th></tr>${rows.join('')}</table>`
    + `<p class="note">실제 코드 매수 ${tr.length}번${tr.length ? ` · 평균 <b class="${cls(avg)}">${fmt(avg)}</b> (수수료 포함)` : ''}${tr.length < CS.firstN ? ` · 처음 ${CS.firstN}번은 크기 ×${CS.firstX}` : ''} · 오늘 신호 ${day.length}번 (코드 매수 ${cnt('code')} · 즉시 회의 ${cnt('meet')}${cnt('q') ? ` (줄 섰다 안 열림 ${cnt('q')})` : ''} · 안 삼 ${cnt('skip')})</p>`
    + `<p class="note">시험: 신호 봉 다음 봉 시가에 사서 손절 = 박스 최저가 −${CS.buf}% · 목표 = 박스 높이(최소 비용 ×${CS.tgtCostK}) · 목표 절반에서 본전 · 목표 뒤 따라가기 · 1분봉 ${CS.hold[1]}분 / 5분봉 ${CS.hold[5] * 5}분 정리 · 비용 뺌. 꼭대기 거르기(30분 +${CS.runPct[1]}%/5분봉 +${CS.runPct[5]}% · 같은 오름 3번째 ⚡ · 1시간 VWAP 위 +${CS.vwapPct}% · RSI ${CS.rsiMax}↑)를 통과한 신호만 셉니다. 5분봉은 받아 둔 차트, 1분봉은 지켜본 코인 봉을 ${CS.keep1d}일 쌓음. 코인 ${CS.minCoins}개·${CS.minAll}번↑ 믿고 기대가 💪 기대 문턱 ×${CS.evK}(최소 +${CS.evMin}%) 이상 · t값 ${CS.tMin}↑(같은 분 신호는 하나로) · 앞뒤 절반 둘 다 + 이면 회의 없이 사고 (차트 신호 보유 ${CS.maxOpen}개까지 · 한 번에 1개), 믿을 만한데 기대가 0 이하면 안 삼, 나머지는 🎯 즉시 회의로 보냄. AI 0원.</p>`;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 오류는 매매로 안 던짐 ──
const CS_WARN_MAX = 30 * 60e3; // 🔧 v222 유의 목록이 이보다 낡으면 안 삼

export const methods = {
  // 틱마다 (기다리지 않음): 15초에 한 번 보고 새 1분봉이 닫혔을 때만 일함
  csTick(now = Date.now()) {
    if (!csOn(this.cfg) || this.csBusy || now - (this.csAt || 0) < CS.tickSec * 1e3) return null;
    this.csAt = now; this.csBusy = true;
    return this.csRun(now).catch(() => null).finally(() => { this.csBusy = false; });
  },
  async csRun(now = Date.now()) {
    try { await this.csStatTick?.(now); } catch { /* 다음에 */ }
    const min = Math.floor(now / 60e3);
    if (min === this.csMin || now - min * 60e3 < CS.lagMs) return [];
    this.csMin = min;
    const blk = Math.floor(min / 5), do5 = blk !== this.cs5Blk; this.cs5Blk = blk;
    const out = [], coins = this.csCoins(now), W = (this.csW ||= {}), st = csState();
    // 🔧 검사: 볼 코인이 된 뒤 시작한 봉의 신호만 셈 (처음 받은 200봉의 지난 신호·고를 때 진행 중이던 봉 = 오른 뒤에 고른 것 → 안 셈)
    for (const m of coins) { const w = W[m]; if (!w || now - w.seen > 3 * 60e3) W[m] = { since: now, seen: now }; else w.seen = now; }
    this.csRunBuy = false; let dirty = false;
    for (const m of coins) {
      for (const tf of CS.tfs) {
        if (tf === 5 && !do5) continue;
        let bars; try { bars = await this.csBars(m, tf, now); } catch { bars = null; }
        if (!bars?.length) continue;
        if (tf === 1) { try { this.csLearn(m, bars, now, { from: W[m].since, st }); dirty = true; } catch { /* 기록만 */ } }
        const r = liveSigs(bars, tf, now), key = `${m}|${tf}`, seen = (this.csSeen ||= {});
        if (!r.sigs.length || seen[key] === r.t) continue;
        seen[key] = r.t;
        for (const k of r.sigs) { try { const a = await this.csAct({ m, tf, k, t: r.t }, r, now); if (a) out.push(a); } catch { /* 이 신호만 */ } }
      }
    }
    // 🔧 검사: 볼 코인에서 빠진 코인도 빠지기 전 신호는 끝까지 채점 (안 오르고 빠진 코인의 뒤 하락도 셈 · 한 번에 2개)
    let tails = 0;
    for (const [m, w] of Object.entries(W)) {
      if (coins.includes(m)) continue;
      const to = Math.floor(w.seen / 60e3) * 60e3 - 60e3, c = st.u1[m];
      if (!c || (c.last || 0) >= to || now - w.seen > 3600e3) { delete W[m]; continue; }
      if (tails >= CS.tailN) continue;
      tails++;
      try { const bars = await this.csBars(m, 1, now); if (bars?.length) { this.csLearn(m, bars, now, { from: w.since, to, st }); dirty = true; } } catch { /* 다음에 */ }
    }
    if (dirty) { try { save(CS.key, st); } catch { /* 기록만 */ } }
    return out;
  },
  // 볼 코인: 회의 후보 + 1시간 거래대금 상위 + 15분 많이 오른 코인 (보유·스테이블·업비트 공지 코인 뺌)
  csCoins(now = Date.now()) {
    const held = new Set((this.st.positions || []).map(p => p.market)), out = [];
    const add = m => { if (typeof m === 'string' && m.startsWith('KRW-') && !held.has(m) && !/^KRW-(USDT|USDC|DAI|TUSD|USDE|USD1|USDS)$/.test(m) && !(this.st.upBlock?.[m] > now) && !out.includes(m)) out.push(m); };
    for (const c of (this.st.watch?.coins || []).slice(0, 3)) add(c.m);
    const add3 = ms => { let k = 0; for (const m of ms) { if (k >= 3) break; const n = out.length; add(m); if (out.length > n) k++; } };
    try { const hv = this.hourValues?.(now); if (hv) add3(Object.entries(hv).sort((a, b) => b[1] - a[1]).map(x => x[0])); } catch { /* 없음 */ }
    try {
      const ps = this.polls || [], last = ps.at(-1), p0 = ps.find(p => now - p.at <= 16 * 60e3);
      if (last && p0 && last !== p0) add3(Object.keys(last.px || {}).map(m => [m, p0.px?.[m] > 0 ? last.px[m] / p0.px[m] - 1 : 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]));
    } catch { /* 없음 */ }
    return out.slice(0, CS.maxCoins);
  },
  // 봉 받기 (요청 아낌): 처음·오래됐으면 200봉 · 그 뒤 빠진 만큼 + 3봉만 받아 합침
  async csBars(m, tf, now = Date.now()) {
    const c = (this.csC ||= {}), key = `${m}|${tf}`, x = c[key];
    const full = !x || x.bars.length < 150 || now - x.at > CS.fullMin * 60e3 * tf;
    const cnt = full ? 200 : Math.min(200, Math.ceil((now - x.at) / (tf * 60e3)) + 3);
    const raw = await this.api.candles(m, tf, cnt);
    const nb = (Array.isArray(raw) ? raw : []).map(k => ({ t: k.candle_date_time_kst, open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price, value: +k.candle_acc_trade_price })).filter(b => b.t && b.close > 0);
    const bars = mergeBars(full ? [] : x.bars, nb).slice(-CS.keepBars);
    c[key] = { bars, at: now };
    for (const k of Object.keys(c)) if (now - c[k].at > 3600e3) delete c[k];
    return bars;
  },
  // 1분봉 시험 쌓기 (지켜본 코인 · 새로 걸어 본 신호만) · from: 볼 코인이 된 때 · to: 볼 코인에서 빠진 때 · st 를 주면 저장은 부른 쪽이 한 번에
  csLearn(m, bars, now = Date.now(), { from = -Infinity, to = Infinity, st = null } = {}) {
    const s0 = st || csState(), done = closedBars(bars, 1, now), rt = this.csRt(m), cap = this.csCap();
    const { evs, lastT, nx } = sigBacktest(done, 1, rt, { cap, from: Math.max(s0.u1[m]?.last || -Infinity, from), to, nx: s0.u1[m]?.nx });
    learn1(s0, m, evs, lastT, now);
    if (s0.u1[m]) s0.u1[m].nx = Object.fromEntries(Object.entries(nx || {}).filter(([, v]) => fin(v))); // 🔧 v209 검사: 다음 부를 때 이어 받음
    if (!st) save(CS.key, s0);
    return evs.length;
  },
  // 5분봉 시험: 1분에 한 코인 · 받아 둔 차트(📈 1년 시험 저장소) · 코인마다 6시간에 한 번 · 회의 중엔 쉼
  async csStatTick(now = Date.now()) {
    if (this.csStatBusy || this.busy || now - (this.csStatAt || 0) < CS.statSec * 1e3) return null;
    const cc = this.yrCache; if (!cc?.idx) return null;
    this.csStatAt = now; this.csStatBusy = true;
    try {
      const st = csState(), coins = [...new Set(Object.values(cc.idx).filter(x => x?.u === 5 && x?.n > CS.warm + 20).map(x => x.m))];
      const due = c => st.u5[c]?.v !== 2 || now - (st.u5[c]?.at || 0) >= CS.statH * 3600e3; // 예전 묶음(제곱합·절반 없음)은 다시 셈
      const m = coins.filter(due).sort((a, b) => (st.u5[a]?.v === 2) - (st.u5[b]?.v === 2) || (st.u5[a]?.at || 0) - (st.u5[b]?.at || 0))[0];
      if (!m) return null;
      const S = await cc.load(m, 5, now, false).catch(() => null); if (!S?.n) return null;
      const { evs } = await sigBacktestAsync(colsToBars(S), 5, this.csRt(m), { cap: this.csCap() }); // 🔧 v226.15 쉬어 가며
      const end = evs.reduce((x, e) => Math.max(x, e.t || 0), 0), w = {}; for (const e of evs) if (e.k !== '_b' && e.p) w[e.k] = binAdd(w[e.k], e.t, end, 90 * 86400e3, e.net); // 🧪 v207 시간 칸 (거르기 통과 신호)
      const st2 = csState(); st2.u5[m] = { a: aggOf(evs), at: now, n: S.n, v: 2, w };
      const ks = Object.keys(st2.u5).sort((a, b) => (st2.u5[b].at || 0) - (st2.u5[a].at || 0));
      for (const k of ks.slice(CS.keepCoins)) delete st2.u5[k];
      save(CS.key, st2);
      return m;
    } finally { this.csStatBusy = false; }
  },
  csRt(m = '') { const rt0 = ((this.cfg.feePct || 0) + (this.cfg.slippagePct || 0)) * 2; try { const v = costOf(m, this.cfg, { book: false }); return fin(v) && v > 0 ? v : rt0; } catch { return rt0; } }, // 🔀 v200 합침: 배운 슬리피지 (코인 10건부터 · 없으면 설정값)
  csCap() { try { return Math.min(capOf(this.cfg), stopCapOf(this.cfg), suCapOf(this.cfg)); } catch { return 1.2; } }, // 🛑 손절 한도 (가장 좁은 쪽 · 🔀 v199 📐 손절 폭 상한 1.2%도)
  // 신호 하나 → 거르기 · 계획 · 길 (코드 매수 | 즉시 회의 | 안 삼) · 콘솔 한 줄 · 차트 기록
  async csAct(s, r, now = Date.now()) {
    if (this.ph?.()?.phase !== 'trade') return null; // 🔧 검사: 매매 시간 아니면 시험만 쌓고 콘솔·차트 표시 안 함
    const name = this.names?.[s.m] || s.m.slice(4), rt = this.csRt(s.m), cap = this.csCap();
    const fin1 = out => { const why = csText(s, name, out); csLogAdd({ at: now, m: s.m, tf: s.tf, k: s.k, t: s.t, act: out.act, why }); this.log?.(why); return { ...s, ...out, text: why }; };
    const top = topCheck(r.done, r.i, s.tf);
    if (!top.ok) return fin1({ act: 'skip', why: top.why });
    const px = this.prices?.[s.m] > 0 ? this.prices[s.m] : r.done[r.i].close;
    const plan = planAt(r.done, r.i, px, rt, cap, s.tf);
    if (!plan) return fin1({ act: 'skip', why: '이미 박스 아래 → 안 삼' });
    if (plan.far) return fin1({ act: 'skip', why: plan.why });
    const x = evOf(csState(), s.tf, s.m, s.k);
    let floor = 0.15; try { floor = bsKnobs(this.cfg).ev; } catch { /* 기본 */ }
    let route = csRoute(x, floor);
    if (route === 'code' && rbBlocked(`cs:${s.tf}:${s.k}`)) route = 'meet'; // 🧪 v207 운 거르기에 걸린 신호는 코드 매수 대신 즉시 회의 (그림자로)
    if (route === 'skip') return fin1({ act: 'skip', why: `시험 기대 ${pc(x.ev)} (${x.N}번) → 안 삼` }); // 🔧 검사: 손해로 확인된 신호에 AI·매수 안 씀
    if (route === 'code') {
      const b = await this.csBuy(s, r, plan, x, now);
      if (b?.id) return fin1({ act: 'code', ev: x.ev });
      if (!b?.meet) return fin1({ act: 'skip', why: `코드 매수 안 함 (${b?.no || '막힘'})` });
    }
    if (this.cfg.instantMeet === 'off') return fin1({ act: 'skip', why: '즉시 회의 꺼짐 (⚙)' });
    // 🔧 검사: 즉시 회의를 지금 못 열면 ✅ 로 남기지 않음 (줄 서면 'q' · 실제로 열리면 csMet 이 'meet' 로 바꿈)
    let bw = ''; try { bw = this.imBlockWhy?.(this.ph(), now) || ''; } catch { bw = ''; }
    if (bw) return fin1({ act: 'skip', why: `즉시 회의 못 엶 (${bw})` });
    const out = { act: 'q', ev: x.ev, trusted: x.trusted }, text = csText(s, name, { ...out, act: 'meet' });
    this.csCand = [...(this.csCand || []).filter(c => now - c.at <= CS.candMs && c.m !== s.m), { src: 'chart', m: s.m, px, tf: s.tf, k: s.k, t: s.t, ev: x.ev, at: now, score: fin(x.ev) ? x.ev : 0, text }];
    const why = text; csLogAdd({ at: now, m: s.m, tf: s.tf, k: s.k, t: s.t, act: 'q', why: `${why} (줄 섬 · 아직 안 열림)` }); this.log?.(why);
    return { ...s, ...out, act: 'meet', text: why };
  },
  // 즉시 회의가 차트 신호로 실제로 열림 → 기록을 ✅ 로 (instant.js imRun 이 부름)
  csMet(sig, now = Date.now()) {
    try {
      const l = csLog(), e = [...l].reverse().find(x => x.m === sig.m && x.tf === sig.tf && x.k === sig.k && x.t === sig.t && x.act === 'q');
      if (e) { e.act = 'meet'; e.why = sig.text || e.why; e.met = now; save(CS.logKey, l.slice(-CS.logKeep)); }
      this.csCand = (this.csCand || []).filter(c => c.m !== sig.m);
    } catch { /* 표시만 */ }
  },
  // 코드 매수를 못 하는 이유 → [이유, 회의로 넘겨도 됨] ('' 이면 됨)
  //  🔧 검사: 코인 자체가 막힌 이유(보유·하락·악재·유의·block)는 안 삼 · 코드 길만 막힌 이유(직접 주문·다른 주문 중·한도)는 즉시 회의로
  csNo(m, now = Date.now()) {
    if (this.cfg.mode === 'hand') return ['직접 주문 모드', true];
    if (!(this.autoOn || this.scalpAuto)) return ['자동 매수가 아님', true];
    if (this.st.kill) return ['새 매수 멈춤', false];
    if (this.fastIn || this.buyN > 0 || this.csIn || this.codeIn || this.clIn) return ['다른 매수 주문이 도는 중', true]; // 🔀 v205 합침: 📐📢📦🔁🆕 코드 매수 잠금(codeIn·clIn)도
    if (this.csRunBuy) return ['이번 분에 이미 코드 매수 (한 번에 1개)', true];
    const au = this.autoOn ? this.st.auto : null;
    if (au?.maxBuys && au.bought >= au.maxBuys) return [`오토 모드 매수 ${au.maxBuys}번을 다 씀`, false];
    if (au?.coins?.length && !au.coins.includes(m.replace(/^KRW-/, ''))) return ['오토 모드에서 고른 코인이 아님', false];
    if (this.st.positions.some(p => p.market === m)) return ['이미 보유', false];
    if ((this.openAll?.() || this.st.positions || []).filter(p => p.via === 'chartSig').length >= CS.maxOpen) return [`차트 신호 보유는 ${CS.maxOpen}개까지`, true];
    if (this.st.pending?.market === m) return ['이 코인 결재·매수 대기 중', false];
    if (this.apM?.m === m && now - this.apM.at < 180e3) return ['회의가 방금 이 코인을 사기 시작함', false];
    if (this.cfg.chartScalp !== 'off' && rdBlocked(m, now)) return ['🧨 진짜 하락 30분', false];
    try { const nl = load('newsLog', null) || []; if (nl.some(e => e?.m === m && e.s === '악재' && nlSevere(e) && now - (e.at || 0) < 86400e3)) return ['큰 악재 뉴스 (막음) 24시간', false]; } catch { /* 없음 */ } // 🚫 v228 큰 악재만 막음 · 경고는 막지 않음
    if (this.csWarn?.has?.(m)) return ['빗썸 유의 종목', false];
    return [(this.blockOrd ? this.blockOrd(this.ph(), m) : this.block(this.ph(), m)) || '', false]; // 🔧 v228.31 검사: 실제 매수 시도 → 🌊 유령
  },
  async csBuy(s, r, plan0, x, now = Date.now()) {
    const m = s.m, name = this.names?.[m] || m.slice(4);
    const [no, nm] = this.csNo(m, now); if (no) return { no, meet: nm };
    this.st.csBuys = (this.st.csBuys || this.csBuys || []).filter(b => now - bT(b) < 3600e3); // 🔧 검사: 1시간 6번을 저장 (앱을 다시 켜도 이어짐)
    if (!csHourOk(this.st.csBuys, now)) return { no: `코드 매수 1시간 ${CS.perHour}번 다 씀`, meet: true };
    const off = J.entryOff(this.cfg, 'chartSig', now, () => ({ market: m, price: this.prices?.[m], stopPct: plan0.stopPct, targetPct: plan0.targetPct, mode: this.cfg.mode }));
    if (off) return { no: `코드 매수 성적 나빠 쉼 (${off.why || '성적'})`, meet: true };
    // 🔧 v222 검사: 다시 읽기가 실패하면 다음에 읽힐 때까지 안 삼 (못 읽음 = 안 삼 · 다시 시도는 1분 간격)
    if (this.api?.warnings && (!this.csWarn || this.csWarnBad || now - (this.csWarnAt || 0) > 600e3) && !(now - (this.csWarnTry || 0) < 60e3 && this.csWarnBad)) { this.csWarnTry = now; let ok = false; try { const ws = warnNote(await this.api.warnings(), now); if (Array.isArray(ws)) { this.csWarn = new Set(ws.map(w => w?.market)); this.csWarnAt = now; ok = true; } } catch { /* 아래 */ } this.csWarnBad = !ok; }
    if (this.api?.warnings && (!this.csWarn || this.csWarnBad || now - (this.csWarnAt || 0) > CS_WARN_MAX)) return { no: '빗썸 유의 목록을 못 읽음' }; // 🔧 v222 못 읽었거나 30분 넘게 낡으면 안 삼
    if (this.csWarn?.has?.(m)) return { no: '빗썸 유의 종목' };
    // 🔧 검사: 🧨 진짜 하락을 훑기가 안 본 코인도 5분봉으로 봄 (받아 둔 5분봉 · 없으면 1번 받음)
    if (this.cfg.chartScalp !== 'off') {
      let b5 = this.csC?.[`${m}|5`]?.bars; if (!(b5?.length >= 60)) { try { b5 = await this.csBars(m, 5, now); } catch { b5 = null; } }
      try { if (b5?.length && rdNow(closedBars(b5, 5, now), m, now) > now) return { no: '🧨 진짜 하락 30분 (5분봉 확인)' }; } catch { /* 모름 → 그대로 */ }
    }
    const rt = this.csRt(m), ob = await this.api.orderbook([m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0], sp = bookImbalance(ob?.[0])?.spreadPct;
    if (!fin(sp) || sp > spreadMaxOf(undefined, rt, 'breakout').max) return { no: `호가 차이 ${fin(sp) ? sp.toFixed(2) + '%' : '모름'}` };
    const px = +u?.ask_price > 0 ? +u.ask_price : r.done[r.i].close;
    const plan = planAt(r.done, r.i, px, rt, this.csCap(), s.tf);
    if (!plan || plan.far) return { no: plan?.why || '이미 박스 아래' };
    if (this.csIn || this.codeIn || this.clIn || this.fastIn) return { no: '그새 다른 코드 매수가 시작됨', meet: false }; // 🔀 v205 합침: 호가 받는 사이 (그 잠금을 풀지 않게)
    this.csIn = m; this.codeIn = m; // block() 이 이 코인을 막고 회의 결재·선발대·나머지 채우기가 이 주문이 끝나길 기다림 · 🔀 codeIn: 다른 코드 매수 길(codebuy·codelane)과 한 잠금 (codeDone 도 기다림)
    let counted = false;
    try {
      return await this.buyLock(async () => {
        // 🔧 검사: 기다리는 사이 다른 매수 길이 잠금에 들어왔거나(buyN>1) 회의가 이 코인을 사기 시작했으면 안 삼
        if (this.buyN > 1 || this.fastIn || this.clIn || this.codeIn !== m) return { no: '그새 다른 매수 주문이 시작됨', meet: false };
        if (this.apM?.m === m && Date.now() - this.apM.at < 180e3) return { no: '회의가 방금 이 코인을 사기 시작함' };
        const cash = await this.broker.cashKRW(this.st), base = this.st.day.startEquity || this.equity();
        const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + (this.dayUnreal ? this.dayUnreal() : this.unrealized()); // 🔀 v199 오늘 손실용 평가 손익
        const sz = sizePlan({ price: px, plan: { stop_price: px * (1 - plan.stopPct / 100), target_price: px * (1 + plan.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: 1, dayLossLeftKRW: lossLeft, scalp: true });
        if (sz.reject) return { no: sz.reject }; // 🔧 검사: 🚫 찔끔 매수 방지(최소 크기)도 지킴
        if (plan.stopPct > this.csCap() + 1e-9) return { no: `🛑 손절 −${r2(plan.stopPct)}% > 한도 ${this.csCap()}%` }; // 🔀 v199 손절 폭 상한 (산 가격으로 다시 잰 계획)
        const riskK = Math.min(1, (sz.stopPct + rt) / (plan.stopPct + rt)), sx = csSizeX(J.trades(), this.cfg.mode); // 손절이 sizePlan 보다 멀면 손실이 같게 줄임
        const krw = Math.floor(sz.krw * riskK * sx);
        if (krw < 5000) return { no: `주문 금액 ${krw.toLocaleString()}원 < 빗썸 최소 5,000원` };
        if (this.st.positions.some(p => p.market === m) || this.st.pending?.market === m || this.fastIn || this.clIn) return { no: '그새 다른 길이 삼' };
        const b2 = this.csBlock(m); if (b2) return { no: b2 }; // 🔧 v200·v205 합침 검사: 자기 잠금(csIn·codeIn = m)은 빼고 봄 (예전엔 block 이 자기 잠금에 늘 막혀 코드 매수가 한 번도 안 됨)
        (this.dayNow?.() || this.st.day).trades += 1; this.st.day.cs = (this.st.day.cs || 0) + 1;
        if (this.autoOn) this.st.auto.bought += 1;
        this.st.csBuys = [...(this.st.csBuys || []), { t: now, m }].filter(b => now - bT(b) < 3600e3); this.csRunBuy = true;
        counted = true;
        this.save();
        this.breaker.recordToolUse('FIRM', 'order', { market: m, side: 'bid' });
        const ssp = this.sspPlanBuy?.({ lane: 'chartSig', scalp: true, auto: true, krw, stopPct: plan.stopPct }) || null; // ✂ v226.26 스캘핑 나눠 사기 · 실전이면 반만
        this.ui.say('BLITZ', `${K_ICON[s.k]} ${name}: ${TF_KO[s.tf]} ${K_KO[s.k]} — 시험 기대 ${pc(x.ev)}로 회의 없이 바로 삽니다 (${(ssp?.live ? ssp.k1 : krw).toLocaleString()}원${sx < 1 ? ` · 처음 ${CS.firstN}번 ×${sx}` : ''}, 손절 −${r2(plan.stopPct)}% · 목표 +${r2(plan.targetPct)}%)${this.sspSayKo?.(ssp) || ''}.`); // 🔧 v226.26 고침 1: 실제로 사는 금액 · ✂ 말
        const pa0 = this.pxAt?.[m], ref0 = this.prices?.[m] > 0 && pa0?.at > 0 && Date.now() - pa0.at <= 15e3 ? this.prices[m] : px; // 🔧 v209 다시 고침: 15초 넘게 안 바뀐 가격은 안 씀 (신호 가격)
        const f = await this.broker.buy(this.st, m, ssp?.live ? ssp.k1 : krw, px, { stopPct: plan.stopPct, targetPct: plan.targetPct, scalp: true, name, via: 'chartSig', x: { beR: r3(plan.beAt / plan.stopPct), maxMin: plan.maxMin, cs: { tf: s.tf, k: s.k, ev: x.ev, trail: plan.trail } } }); // 🔧 v222 결과를 모를 때 다시 붙일 규칙
        try { noteFill(m, 'buy', ref0, f); } catch { /* 측정만 */ } // 🔀 v200 체결 기록 (예전 📏 포함) · 🔧 v209 검사: 기준은 주문 직전 마지막 체결가 (신호 봉 종가 아님 · 다른 매수 길과 같게)
        const stop = f.avg * (1 - plan.stopPct / 100), target = f.avg * (1 + plan.targetPct / 100), id = uid(), opened = Date.now();
        this.st.positions.push({ id, auto: true, scalp: true, market: m, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: opened, mode: this.cfg.mode, conf: null, probe: false, via: 'chartSig',
          ...bePlusPos(this.cfg, J.trades()), beR: r3(plan.beAt / plan.stopPct), maxMin: plan.maxMin, ...(s.tf === 5 ? { extendUntil: opened + plan.maxMin * 60e3 } : {}),
          cs: { tf: s.tf, k: s.k, ev: x.ev, trail: plan.trail }, thesis: `${K_ICON[s.k]} 차트 신호: ${TF_KO[s.tf]} ${K_KO[s.k]} · 시험 기대 ${pc(x.ev)} (${x.N}번)`, regime: null, sit: [], lessonIds: [] });
        if (ssp) { const np = this.st.positions.find(p => p.id === id); if (np) this.sspAttach?.(np, ssp, f, plan.targetPct); } // ✂ v226.26
        this.prices[m] = f.avg; this.save();
        try { this.bsBuy?.(); } catch { /* 가뭄 끝 */ }
        this.ui.fx?.('buy');
        this.ui.popup?.({ kind: 'buy', tag: 'chartSig', name, krw: f.cost, stopPct: r2(plan.stopPct), targetPct: r2(plan.targetPct) });
        return { id, krw: f.cost };
      });
    } catch (err) {
      if (err?.nofill && counted) { // 🔀 v199 안 사졌으면 횟수 돌려줌 (📖 v200 넓은 호가로 안 산 것도 nofill)
        this.st.day.cs = Math.max(0, (this.st.day.cs || 0) - 1); if (this.autoOn && this.st.auto.bought > 0) this.st.auto.bought -= 1;
        const i = (this.st.csBuys || []).findLastIndex?.(b => b?.m === m && bT(b) === now); if (i >= 0) this.st.csBuys.splice(i, 1);
        this.csRunBuy = false; this.tradeBack?.(); this.save?.();
      }
      if (err?.bookSkip) { this.log?.(`⚡ ${name}: ${err.message}`); return { no: err.message }; } // 📖 v200 실패 아님 (오류로 안 셈)
      this.ui.say('GUARD', `⚡ 차트 신호 매수 실패: ${this.fail ? this.fail(err).message : err.message}`); return { no: '주문 실패' };
    }
    finally { this.csIn = null; if (this.codeIn === m) this.codeIn = null; }
  },
  // 🔧 v200·v205 합침 검사: 잠금 안에서 block 다시 보기 — 이 매수가 건 잠금(csIn · codeIn = 그 코인)만 잠깐 빼고 나머지 지킴은 그대로 (동기 · 기다림 없음 → 그 사이 다른 길이 끼지 못함)
  csBlock(m) {
    const a = this.csIn, c = this.codeIn;
    if (a === m) this.csIn = null; if (c === m) this.codeIn = null;
    try { return (this.st?.kill ? '새 매수 멈춤' : '') || this.block(this.ph(), m) || this.autoWhy?.(0, m) || ''; } finally { this.csIn = a; this.codeIn = c; } // 🔧 v222 새 매수 멈춤·오토 한도도 (codeBuy 의 lastNoOf 와 같게)
  },
  // 다른 매수 길(회의 결재·선발대·나머지 채우기·나눠 사기)이 차트 신호 매수 주문이 끝나길 기다림 (최대 60초) → 끝났으면 true
  async csDone() { for (const t0 = Date.now(); this.csIn && Date.now() - t0 < 60e3;) await new Promise(r => setTimeout(r, 50)); return !this.csIn; },
  // 목표가 도달 → 매도 회의 없이 계획대로 따라가며 팖 (손절선은 올리기만)
  csAtTarget(pos, px) {
    const tr = pos.cs?.trail > 0 ? pos.cs.trail : 0.5, rt = this.csRt(pos.market), be = pos.entry * (1 + rt / 100);
    Object.assign(pos, { ran: true, checked: true, peak: Math.max(pos.peak || 0, px), trailPct: tr, stop: Math.max(pos.stop || 0, be < px ? be : 0, px * (1 - tr / 100)) });
    this.log?.(`${K_ICON[pos.cs?.k] || '⚡'} ${pos.name}: 차트 신호 목표가 도달 → 계획대로 따라가며 팖 (최고가에서 ${tr}% 빠지면)`);
    this.save?.();
    return { act: 'run' };
  },
};
