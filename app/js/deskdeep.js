// 🔬 v218 더 자세히 보기 (유진 개인 트레이더 · 코드 · AI 0원 · 새 주소 0: 빗썸 공개 호가·봉 + 이미 받는 업비트·바이낸스 감시)
//  ① 깊은 호가: 데스크 정규 코인을 6개씩 묶어 돌려 가며 빗썸 호가(REST · 30호가까지) 한 번에 조회 → 코인마다 2.5초에 한 번
//     · 요청 예산: 10초에 8번까지 (데스크 코인 15개면 예산이 막아 초당 0.8번 · 코인마다 약 3.75초에 한 번 · 앱 나머지와 합쳐도 빗썸 한도 15~20/초보다 한참 아래 · 🎯 v226.24) · 429 면 30초 쉼
//     · 웹소켓 앞 호가는 그대로 실시간 · 웹소켓 호가가 없는 코인은 늘 이 조회로 채움 (그러면 예전 3초 조회는 안 나감 · 🔧 v218 검사)
//     · ±0.5%·±1% 누적 깊이 · 매수/매도 깊이 기울기 · 벽 생김/빠짐 · 깜빡 벽(10초 안 생겼다 빠짐 = 속임수 같음)
//  ② 체결: 데스크가 이미 모으는 체결 기록(dkFl)을 그대로 씀 (따로 안 모음) → 큰 체결(5분 중간값 5배↑) · 매수/매도 연속 · 흡수
//  ③ 여러 봉: 1분·5분·15분은 데스크 봉 그대로 · 1시간봉은 코인마다 한 시간에 한 번 · 4시간은 1시간봉 4개로 만듦 (닫힌 봉만)
//  ④ 다른 거래소: 업비트·바이낸스 감시가 이미 받는 값만 (5분 등락 · 업비트와 값 차이)
//  ⑤ 근거로 쓰기 = 그림자 → 증명 뒤만 (기능마다 따로 · 코인별 30분 묶음 40개↑ · 비용 뺀 평균 개선 > 0 · t ≥ 2 · 앞뒤 반 · 🧪 운 거르기 · 1시간 연속 통과)
//     · 가족 더하기(C 깊은 호가 · B 큰 체결·연속 · D 1시간·4시간 위 · A 🗺 계획 가격 도착): 그 가족만 모자라 못 산 신호를 그림자로 사 봄 → 증명되면 그 가족 표
//     · 거르기(📓 나쁜 시간 · 📓 지지 근처 · 🔬 큰 봉 둘 다 아래 · 📓 BTC 약할 때 ½): 데스크 그림자 줄에 표시 → 표시대로 걸렀을 때가 더 나으면 실전에서 거름(또는 ½)
//     · 목표 낮추기(🗺 저항 아래): 같은 신호를 낮춘 목표로 한 번 더 그림자 → 짝 비교로 나으면 실전 목표를 낮춤
//     · 증명 전엔 실전에 아무것도 안 바뀜 · 늘 줄이거나 거르는 쪽 또는 증명된 표만 · 미리 깔아 두는 실제 주문은 없음
//  손절·하루 손실·브레이커·거부권·잠금·block·호가/벽 관문·늦은 추격·codeBuy·lastNoOf·데스크 상한은 하나도 안 풂
import { bookNow, bookPut } from './book.js';
import { wallFeed } from './wall.js';
import { normCandles } from './ta.js';
import { colsOf, capOf, suCapOf } from './setups.js';
import { statA, aggSum, verdict } from './robust.js';
import { load, save } from './store.js';
import { costOf } from './slippage.js';
import { deskConf, deskStop, shStep, hitEst, expNet, deskClusters, DK, dsLoad, dkLoad } from './desk.js';
import { noteBadHour, noteNearSup, noteText, noteLoad } from './desknote.js';
import { plLoad, planDay, planStats, PL_KO } from './deskplan.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const nm = m => String(m || '').replace(/^KRW-/, '');
const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();
const id0 = s => String(s ?? '');

export const DD = Object.freeze({
  bookGap: 2500, bookN: 6, maxPer10: 8, pauseMs: 30e3, wallK: 5, wallMin: 5e6, evKeep: 60, flickMs: 10e3, gapMs: 15e3,
  trWin: 5 * 60e3, trRec: 2 * 60e3, lgK: 5, trMin: 20, trMs: 5e3, absK: 10,
  h1Gap: 5e3, h1N: 200,
  minN: 40, tMin: 2, g1Min: 20, g0Min: 10, addEvery: 5 * 60e3, key: 'deskDeep', keep: 1200, keepId: 300, openMax: 90, /* 🎯 v226.24 고침: 코인 15개 × 6 (예전 10 × 6 = 60) */ saveMs: 30e3, proofMs: 60e3,
  holdMs: 60 * 60e3, holdGap: 5 * 60e3, // 🔧 v218 검사: 1시간 연속 통과해야 🟢 (확인 사이 5분↑ 비면 처음부터)
  imbC: 0.15, flickC: 3, lgB: 2, runB: 4, betaHi: 1.2, btcWeak: -0.3,
});
// 기능 목록 · k: a 가족 더하기 · f 거르기 · c 목표 낮추기
export const DF = Object.freeze([
  { id: 'dC', k: 'a', fam: 'C', ko: '🔬 깊은 호가 매수 우위' },
  { id: 'dB', k: 'a', fam: 'B', ko: '🔬 큰 체결·매수 연속' },
  { id: 'dD', k: 'a', fam: 'D', ko: '🔬 1시간·4시간 위' },
  { id: 'pA', k: 'a', fam: 'A', ko: '🗺 계획 가격 도착' },
  { id: 'nH', k: 'f', act: 'skip', ko: '📓 나쁜 시간 피하기' },
  { id: 'nS', k: 'f', act: 'skip', ko: '📓 지지 근처만' },
  { id: 'dX', k: 'f', act: 'skip', ko: '🔬 1시간·4시간 둘 다 아래면 안 삼' },
  { id: 'nB', k: 'f', act: 'half', ko: '📓 BTC 약할 때 크기 ½' },
  { id: 'rC', k: 'c', ko: '🗺 목표를 저항 아래로' },
]);
const DFB = Object.fromEntries(DF.map(x => [x.id, x]));

// ── ① 깊은 호가 (순수) ────────────────────────────────────────────────────
// 돌려 가며 고르기: 코인 n개 → 묶음 g = ⌈n/6⌉ (고르게 나눔) · 묶음 사이 간격 = 2.5초 ÷ g → 코인마다 2.5초에 한 번
export function deepRot(coins = [], i = 0, per = DD.bookN, gap = DD.bookGap) {
  const L = [...new Set((coins || []).filter(m => typeof m === 'string' && /^KRW-[A-Z0-9]{1,15}$/.test(m)))];
  if (!L.length) return { pick: [], next: 0, gap, g: 0 };
  const g = Math.ceil(L.length / per), sz = Math.ceil(L.length / g), k = ((Math.floor(i) % g) + g) % g;
  return { pick: L.slice(k * sz, k * sz + sz), next: (k + 1) % g, gap: Math.round(gap / g), g };
}
// 요청 예산: 최근 10초 요청 시각 → { ok, log }
export function deepBudget(log = [], now = Date.now(), max = DD.maxPer10) { const xs = (log || []).filter(t => t <= now && now - t < 10e3); return { ok: xs.length < max, log: xs }; }
const unit = u => ({ bp: +(u?.bid_price ?? u?.bp), bs: +(u?.bid_size ?? u?.bs), ap: +(u?.ask_price ?? u?.ap), as: +(u?.ask_size ?? u?.as) });
// 누적 깊이 (±0.5% · ±1% · 원) · 매수/매도 imbalance · 기울기(1% 안 누적 깊이 ÷ 거리 · 최소제곱) · sr = ln(매수 기울기 ÷ 매도 기울기)
export function depthFeat(units) {
  const U = (units || []).map(unit), bid = U[0]?.bp, ask = U[0]?.ap;
  if (!(bid > 0 && ask >= bid)) return null;
  const mid = (bid + ask) / 2, o = { mid, sp: r3((ask - bid) / mid * 100), b05: 0, a05: 0, b1: 0, a1: 0, lv: U.length };
  let cb = 0, ca = 0, xyB = 0, xxB = 0, xyA = 0, xxA = 0;
  for (const u of U) {
    if (u.bp > 0 && u.bs > 0) { const d = (mid - u.bp) / mid * 100, k = u.bp * u.bs; if (d <= 1 + 1e-9) { cb += k; xyB += d * cb; xxB += d * d; o.b1 += k; if (d <= 0.5 + 1e-9) o.b05 += k; } }
    if (u.ap > 0 && u.as > 0) { const d = (u.ap - mid) / mid * 100, k = u.ap * u.as; if (d <= 1 + 1e-9) { ca += k; xyA += d * ca; xxA += d * d; o.a1 += k; if (d <= 0.5 + 1e-9) o.a05 += k; } }
  }
  const im = (b, a) => (b + a > 0 ? r3((b - a) / (b + a)) : null);
  o.imb05 = im(o.b05, o.a05); o.imb1 = im(o.b1, o.a1);
  const bS = xxB > 0 ? xyB / xxB : null, aS = xxA > 0 ? xyA / xxA : null;
  o.sr = bS > 0 && aS > 0 ? r3(Math.log(bS / aS)) : null;
  for (const k of ['b05', 'a05', 'b1', 'a1']) o[k] = Math.round(o[k]);
  return o;
}
// 벽: 1% 안 호가 중 (모든 호가 중간값 × 5)↑ · 500만 원↑
export function wallsOf(units, mid) {
  const U = (units || []).map(unit), all = [], out = [];
  if (!(mid > 0)) return out;
  for (const u of U) { if (u.bp > 0 && u.bs > 0) all.push(u.bp * u.bs); if (u.ap > 0 && u.as > 0) all.push(u.ap * u.as); }
  const thr = Math.max(DD.wallK * (med(all) || 0), DD.wallMin);
  for (const u of U) {
    if (u.bp > 0 && u.bs > 0 && (mid - u.bp) / mid * 100 <= 1 && u.bp * u.bs >= thr) out.push({ s: 'b', p: u.bp, krw: Math.round(u.bp * u.bs) });
    if (u.ap > 0 && u.as > 0 && (u.ap - mid) / mid * 100 <= 1 && u.ap * u.as >= thr) out.push({ s: 'a', p: u.ap, krw: Math.round(u.ap * u.as) });
  }
  return out;
}
// 벽 바뀜 (순수): prev { at, w:[{s,p,krw,at0}] } → { w, ev:[{at,s,k:'in'|'pull',p,krw,fl}] }
//  빠짐 = 값이 그 벽을 뚫지 않았는데 사라짐 (아직 1% 안) · 깜빡 = 10초 안에 생겼다 빠짐 · 앞 장이 15초↑ 낡았으면 사건 없이 새로
export function wallDiff(prev, cur = [], now = Date.now(), best = {}) {
  const ev = [], key = w => `${w.s}${w.p}`, pm = new Map((prev?.w || []).map(w => [key(w), w])), cm = new Map();
  const fresh = prev && now - prev.at <= DD.gapMs && now >= prev.at;
  for (const w of cur) { const p0 = pm.get(key(w)); cm.set(key(w), { ...w, at0: p0 ? p0.at0 : now }); if (!p0 && fresh) ev.push({ at: now, s: w.s, k: 'in', p: w.p, krw: w.krw }); }
  if (fresh) for (const [k, w] of pm) {
    if (cm.has(k)) continue;
    const mid = best.mid, near = mid > 0 && Math.abs(w.p / mid - 1) * 100 <= 1;
    const through = w.s === 'b' ? !(best.bid > w.p) : !(best.ask < w.p);
    if (!near || through) continue;
    ev.push({ at: now, s: w.s, k: 'pull', p: w.p, krw: w.krw, ...(now - w.at0 <= DD.flickMs ? { fl: 1 } : {}) });
  }
  return { w: [...cm.values()], ev };
}
export function evCount(ev = [], now = Date.now()) {
  const o = { inB: 0, inA: 0, pullB: 0, pullA: 0, flick: 0 };
  for (const e of ev || []) {
    if (e.at > now) continue;
    if (now - e.at <= 60e3) { if (e.k === 'in') o[e.s === 'b' ? 'inB' : 'inA']++; else o[e.s === 'b' ? 'pullB' : 'pullA']++; }
    if (e.fl && now - e.at <= 120e3) o.flick++;
  }
  return o;
}
// ── ② 체결 (순수 · 데스크 dkFl [{t, v(원), b(1 매수 · 0 매도 · −1), p}] 그대로) ─────────
export function tradeFeat(fl = [], now = Date.now()) {
  const W = []; for (let i = (fl || []).length - 1; i >= 0; i--) { const x = fl[i]; if (x.t > now) continue; if (now - x.t > DD.trWin) break; W.push(x); }
  W.reverse();
  if (W.length < DD.trMin) return { n: W.length };
  const md = med(W.map(x => x.v)), thr = DD.lgK * md, rec = W.filter(x => now - x.t <= DD.trRec);
  let lgB = 0, lgS = 0, nLg = 0;
  for (const x of rec) if (x.v >= thr) { nLg++; if (x.b === 1) lgB += x.v; else if (x.b === 0) lgS += x.v; }
  let rs = null, rn = 0, rk = 0;
  for (let i = W.length - 1; i >= 0; i--) { const b = W[i].b; if (b < 0) continue; if (rs == null) rs = b; if (b !== rs) break; rn++; rk += W[i].v; }
  let mB = 0, mS = 0, cur = -1, cn = 0;
  for (const x of rec) { if (x.b < 0) continue; if (x.b === cur) cn++; else { cur = x.b; cn = 1; } if (cur === 1) mB = Math.max(mB, cn); else mS = Math.max(mS, cn); }
  const L = W.filter(x => now - x.t <= 60e3); let buy = 0, sell = 0; for (const x of L) { if (x.b === 1) buy += x.v; else if (x.b === 0) sell += x.v; }
  const p0 = L[0]?.p, p1 = L.at(-1)?.p, ch = p0 > 0 && p1 > 0 ? r3((p1 / p0 - 1) * 100) : null;
  return { n: W.length, md: Math.round(md), lgB: Math.round(lgB), lgS: Math.round(lgS), nLg, run: { s: rs, n: rn, krw: Math.round(rk) }, mB, mS,
    absB: !!(fin(ch) && ch >= 0 && sell >= 2 * buy && sell >= DD.absK * md), absA: !!(fin(ch) && ch <= 0 && buy >= 2 * sell && buy >= DD.absK * md), ch60: ch };
}
// ── ③ 여러 봉 (순수 · 닫힌 봉만) ──────────────────────────────────────────
// 1시간봉 열 → 4시간봉 열 (한국 0·4·8·12·16·20시 시작 · 4개 다 있는 묶음만)
export function agg4h(S) {
  const o = { t: [], o: [], h: [], l: [], c: [], v: [] };
  if (!S?.n) return { n: 0, ...o, u: 240 };
  let i = 0;
  while (i < S.n) {
    const k = Math.floor((S.t[i] + 540) / 240), t0 = k * 240 - 540; let j = i; while (j < S.n && Math.floor((S.t[j] + 540) / 240) === k) j++;
    if (j - i === 4 && S.t[i] === t0 && S.t[j - 1] === t0 + 180) { let h = -Infinity, l = Infinity, v = 0; for (let q = i; q < j; q++) { h = Math.max(h, S.h[q]); l = Math.min(l, S.l[q]); v += S.v[q] || 0; } o.t.push(t0); o.o.push(S.o[i]); o.h.push(h); o.l.push(l); o.c.push(S.c[j - 1]); o.v.push(v); }
    i = j;
  }
  return { n: o.t.length, ...o, u: 240 };
}
// 방향: 종가 > EMA20 이고 EMA20 오름 → +1 · 반대 → −1 · 아니면 0 · 21봉 미만 null
export function tfDir(S) {
  if (!S || S.n < 21) return null;
  const k = 2 / 21; let e = S.c[0]; const E = [];
  for (let i = 0; i < S.n; i++) { e = i ? S.c[i] * k + e * (1 - k) : S.c[0]; E.push(e); }
  const i = S.n - 1, c = S.c[i];
  return c > E[i] && E[i] > E[i - 3] ? 1 : c < E[i] && E[i] < E[i - 3] ? -1 : 0;
}
export const tfRet = (S, k = 1) => (S?.n > k && S.c[S.n - 1 - k] > 0 ? r2((S.c[S.n - 1] / S.c[S.n - 1 - k] - 1) * 100) : null);
// ── ④ 다른 거래소 (순수 · 업비트/바이낸스 감시 기록 h [{at, up:{m}, bt:{m}}]) ─────
export function xView(up, bn, m, now = Date.now()) {
  const one = (L, gap) => {
    const h = L?.h || [], last = h.at(-1); if (!last || now - last.at > 60e3) return null;
    const px = +last.up?.[m]; if (!(px > 0)) return null;
    let prev = null; for (let i = h.length - 1; i >= 0; i--) if (h[i].at <= last.at - 5 * 60e3 + 30e3) { prev = h[i]; break; }
    const p0 = +prev?.up?.[m], bt = +last.bt?.[m];
    return { px, ch5: p0 > 0 ? r2((px / p0 - 1) * 100) : null, ...(gap && bt > 0 ? { gap: r2((bt / px - 1) * 100) } : {}) };
  };
  return { up: one(up, true), bn: one(bn, false) };
}
// 깊은 근거 → 가족 (C · B · D)
export function deepFams(x = {}) {
  const b = x.bk, e = x.ec || {}, t = x.tr || {}, f = x.tf || {};
  return {
    dC: !!(b && fin(b.imb05) && b.imb05 >= DD.imbC && fin(b.sr) && b.sr > 0 && !e.pullB && e.flick < DD.flickC),
    dB: !!(t.n >= DD.trMin && t.lgB > 0 && t.lgB >= DD.lgB * t.lgS && ((t.run?.s === 1 && t.run.n >= DD.runB) || t.absB)),
    dD: f.d1h === 1 && f.d4h === 1,
  };
}
// ── ⑤ 증명 (순수) ────────────────────────────────────────────────────────
const st0 = xs => statA(aggSum(xs.map(x => [1, x, x * x])));
// 🔧 v218 검사: 겹치는 줄 묶기 (코인별 · 30분 안에 시작한 줄은 한 묶음 · 묶음 평균) → [{ t, net, k, m }] 시간 순
export function coinClus(R = [], val = r => r.net) {
  const by = new Map(); for (const r of R || []) { const v = val(r); if (!fin(v) || !fin(r?.t)) continue; const k = r.m || ''; if (!by.has(k)) by.set(k, []); by.get(k).push({ t: r.t, net: v }); }
  const out = []; for (const [m, xs] of by) for (const c of deskClusters(xs)) out.push({ ...c, m });
  return out.sort((a, b) => a.t - b.t);
}
// 가족 더하기: 그 기능 그림자 줄(그 가족만 모자라 못 산 신호) → 코인별 30분 묶음 평균 > 0 · t ≥ 2 · 40묶음↑ · 🧪 운 거르기
export function addProof(rows = [], id) {
  const C = coinClus((rows || []).filter(r => r?.id === id)), s = st0(C.map(r => r.net)), base = { live: false, n: s.n, m: s.m, t: s.t };
  if (s.n < DD.minN) return { ...base, why: `${s.n}/${DD.minN}` };
  if (!(s.m > 0)) return { ...base, why: `평균 ${s.m}% ≤ 0` };
  if (!(s.t >= DD.tMin)) return { ...base, why: `t ${s.t} < ${DD.tMin}` };
  const v = verdict(C.map(r => ({ t: r.t, net: r.net }))); if (v.st !== 'ok') return { ...base, why: `🧪 ${v.why}` };
  return { ...base, live: true, why: `더한 신호 평균 +${s.m}% · t ${s.t}` };
}
// 거르기: 데스크 그림자 줄 중 표시(dp[id] 1 좋음 · 0 나쁨) 있는 줄 → (좋음·나쁨·모두 따로 코인별 30분 묶음) 좋은 쪽 평균 − 모두 평균 > 0
//  · 좋음 vs 나쁨 t ≥ 2 · 앞뒤 반 모두 개선 · 🧪 운 거르기 (좋음 − 나쁨 차이 열: 좋음 묶음 +net/좋음 비율 · 나쁨 묶음 −net/나쁨 비율)
export function filtProof(rows = [], id) {
  const R = (rows || []).filter(r => fin(r?.net) && fin(r?.t) && (r.dp?.[id] === 0 || r.dp?.[id] === 1)).sort((a, b) => a.t - b.t);
  const g = R2 => { const A = coinClus(R2.filter(r => r.dp[id] === 1)), B = coinClus(R2.filter(r => r.dp[id] === 0)), all = coinClus(R2); return { A, B, a: st0(A.map(r => r.net)), b: st0(B.map(r => r.net)), all: st0(all.map(r => r.net)) }; };
  const G = g(R), base = { live: false, n: G.all.n, n1: G.a.n, n0: G.b.n, imp: G.a.n && G.all.n ? r3(G.a.m - G.all.m) : null, t: null };
  if (G.all.n < DD.minN || G.a.n < DD.g1Min || G.b.n < DD.g0Min) return { ...base, why: `${G.all.n}/${DD.minN} (좋음 ${G.a.n} · 나쁨 ${G.b.n})` };
  const se = Math.sqrt((G.a.se || 0) ** 2 + (G.b.se || 0) ** 2), t = se > 0 ? r2((G.a.m - G.b.m) / se) : 0; base.t = t;
  if (!(base.imp > 0)) return { ...base, why: `거른 쪽 개선 ${base.imp}% ≤ 0` };
  if (!(t >= DD.tMin)) return { ...base, why: `t ${t} < ${DD.tMin}` };
  const h = Math.floor(R.length / 2); for (const part of [R.slice(0, h), R.slice(h)]) { const q = g(part); if (!(q.a.n >= 3 && q.b.n >= 3 && q.a.m - q.all.m > 0)) return { ...base, why: '앞뒤 반 중 하나에서 개선 없음' }; }
  const N = G.A.length + G.B.length, pa = G.A.length / N, pb = G.B.length / N;
  const v = verdict([...G.A.map(r => ({ t: r.t, net: r.net / pa })), ...G.B.map(r => ({ t: r.t, net: -r.net / pb }))].sort((a, b) => a.t - b.t));
  if (v.st !== 'ok') return { ...base, why: `🧪 ${v.why}` };
  return { ...base, live: true, why: `거르면 평균 +${base.imp}%p · t ${t}` };
}
// 목표 낮추기: 짝 [{t, m, d = 낮춘 목표 결과 − 원래 결과}] → 코인별 30분 묶음 평균 > 0 · t ≥ 2 · 40묶음↑ · 앞뒤 반 모두 > 0 · 🧪 운 거르기
export function capProof(pairs = []) {
  const C = coinClus((pairs || []).filter(p => fin(p?.d)), p => p.d), s = st0(C.map(p => p.net)), base = { live: false, n: s.n, m: s.m, t: s.t };
  if (s.n < DD.minN) return { ...base, why: `${s.n}/${DD.minN}` };
  if (!(s.m > 0)) return { ...base, why: `차이 ${s.m}% ≤ 0` };
  if (!(s.t >= DD.tMin)) return { ...base, why: `t ${s.t} < ${DD.tMin}` };
  const h = Math.floor(C.length / 2); for (const part of [C.slice(0, h), C.slice(h)]) if (!(st0(part.map(p => p.net)).m > 0)) return { ...base, why: '앞뒤 반 중 하나에서 개선 없음' };
  const v = verdict(C.map(p => ({ t: p.t, net: p.net }))); if (v.st !== 'ok') return { ...base, why: `🧪 ${v.why}` };
  return { ...base, live: true, why: `낮춘 목표가 +${s.m}%p · t ${s.t}` };
}
export function capPairs(drows = [], deskRows = []) {
  const by = new Map(); for (const r of deskRows || []) if (fin(r?.net)) by.set(`${r.m}|${r.t}`, r.net);
  const out = []; for (const x of drows || []) if (x?.id === 'rC' && fin(x.net)) { const b = by.get(`${x.m}|${x.t0}`); if (fin(b)) out.push({ t: x.t, m: x.m, d: r3(x.net - b) }); }
  return out;
}
export function deepProofs(drows = [], deskRows = []) {
  const o = {};
  for (const f of DF) o[f.id] = f.k === 'a' ? addProof(drows, f.id) : f.k === 'f' ? filtProof(deskRows, f.id) : capProof(capPairs(drows, deskRows));
  return o;
}
export function ddLoad() { try { const v = load(DD.key, null); return v && Array.isArray(v.rows) ? v : { rows: [], open: [] }; } catch { return { rows: [], open: [] }; } }
// 🔧 v218 검사: 기능마다 최근 300줄 (다른 기능 줄에 밀려 증명이 갑자기 꺼지지 않게)
export function ddTrim(rows = []) { const c = {}, out = []; for (let i = rows.length - 1; i >= 0; i--) { const k = rows[i]?.id || ''; if ((c[k] = (c[k] || 0) + 1) <= DD.keepId) out.push(rows[i]); } return out.reverse(); }
export function ddSave(v) { try { v.rows = ddTrim(v.rows); v.open = (v.open || []).slice(-DD.openMax); save(DD.key, v); } catch { /* 기록만 */ } return v; }

// 화면이 읽을 짧은 요약 (모듈 메모리 · 요청 0)
let SNAP = {}, PRF = null;
export const deepSnap = () => SNAP;
export const deepPrf = () => PRF; // 🔧 v218 검사: 엔진이 계산한 증명 (화면은 다시 계산 안 함)

// 🔧 v218 검사: 연속 통과 (순수) · S { id: { s 처음 통과, at 마지막 확인 } } · S 없으면(화면만) 🟢 대신 '연속 확인 전'
export function deepHold(P = {}, S = null, now = Date.now()) {
  const o = {};
  for (const [id, p] of Object.entries(P || {})) {
    if (!p?.live) { if (S) delete S[id]; o[id] = p; continue; }
    let w = 0; if (S) { const x = S[id]; if (!x || now - x.at > DD.holdGap || now < x.at) S[id] = { s: now, at: now }; else x.at = now; w = now - S[id].s; }
    o[id] = w >= DD.holdMs ? p : { ...p, live: false, pass: 1, why: `🟡 ${p.why} · 연속 통과 ${Math.floor(w / 60e3)}/${DD.holdMs / 60e3}분` };
  }
  return o;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
export const methods = {
  deepOn() { try { return !!this.deskOn?.() && this.cfg?.deskDeep !== 'off'; } catch { return false; } },
  deepD() { return (this.dpD ||= ddLoad()); },
  deepCoins() { try { return this.deskS().coins.slice(); } catch { return []; } }, // 정규 데스크 코인 (🔥 자리는 늘 ×0.5 · 따로 안 봄)
  // 1초 시계 (deskFast 에서 · dkPx 를 돌리기 전): 깊은 호가 조회 띄우기 · 체결 특징 · 그림자 걸음
  deepTick(now = Date.now()) {
    if (!this.deepOn()) return;
    const coins = this.deepCoins();
    if (coins.length && !this.dpBusy && now >= (this.dpPause || 0)) {
      const R = deepRot(coins, this.dpI || 0);
      if (now - (this.dpAt || 0) >= R.gap) {
        const B = deepBudget(this.dpLog || [], now); this.dpLog = B.log;
        if (B.ok && this.api?.orderbook) { this.dpAt = now; this.dpI = R.next; this.dpLog.push(now); this.dpBusy = true; Promise.resolve().then(() => this.deepBook(R.pick, now)).catch(e => { if (e?.status === 429) this.dpPause = Date.now() + DD.pauseMs; }).finally(() => { this.dpBusy = false; }); }
      }
    }
    // 체결 특징: 5초마다 한 번에 모든 데스크 코인 (dkFl 뒤 5분만 훑음)
    if (now - (this.dpTrAt || 0) >= DD.trMs) { this.dpTrAt = now; const S = (this.dpS ||= {}); for (const m of coins) { try { (S[m] ||= {}).tr = tradeFeat(this.dkFl?.[m] || [], now); } catch { /* 그 코인만 */ } } this.deepSnapAll(now); }
    this.deepStep(now);
    try { this.planTick?.(now); } catch { /* 🗺 그림자 지정가 */ }
  },
  async deepBook(pick, now = Date.now()) {
    const S = (this.dpS ||= {});
    for (const o of (await this.api.orderbook(pick)) || []) {
      const m = o?.market, u = o?.orderbook_units; if (!m || !pick.includes(m) || !Array.isArray(u)) continue;
      const f = depthFeat(u); if (!f) continue;
      const x = (S[m] ||= {}), top = { bid: +u[0].bid_price, ask: +u[0].ask_price, mid: f.mid };
      const d = wallDiff(x.wl || null, wallsOf(u, f.mid), now, top);
      x.wl = { at: now, w: d.w }; x.ev = [...(x.ev || []), ...d.ev].slice(-DD.evKeep); x.bk = { at: now, ...f };
      // 웹소켓 호가가 없는 코인은 늘 데스크 호가·벽 기록을 이 조회로 채움 (예전 3초 조회와 같은 넣기)
      //  🔧 v218 검사: 지난 조회가 넣은 'rest' 호가는 신선해도 다시 채움 (안 그러면 7.5초에 한 번만 채워 예전 3초 조회가 또 나감)
      const bn = bookNow(m, now);
      if (!bn || bn.src !== 'ws') {
        (this.dkBk ||= {})[m] = { units: u, at: now }; try { this.deskBkH?.(m, u, now); } catch { /* 기록만 */ }
        bookPut(m, u, now, 'rest');
        try { if (this.cfg?.wallTrade !== 'off') wallFeed(m, u, now); } catch { /* 보조 */ }
      }
    }
    for (const k of Object.keys(S)) if (!this.deepCoins().includes(k)) delete S[k];
    for (const k of Object.keys(this.dpCx || {})) if (!this.deepCoins().includes(k)) delete this.dpCx[k];
  },
  // 5초 틱에서 (기다리지 않음): 1시간봉 (코인마다 한 시간에 한 번 · 한 번에 하나) · 📓 노트 · 🗺 작전
  deepSlow(now = Date.now()) {
    if (!this.deepOn()) return;
    if (!this.dpSlowBusy) {
      this.dpSlowBusy = true;
      (async () => {
        try {
          const S = (this.dpS ||= {}), hr = Math.floor(now / 3600e3);
          const m = this.deepCoins().find(c => { const h = S[c]?.h1; return !h || (Math.floor(h.at / 3600e3) < hr && now - hr * 3600e3 >= DD.h1Gap && now - h.at > 60e3); });
          if (m && this.api?.candles) {
            const B = deepBudget(this.dpLog || [], now); this.dpLog = B.log;
            if (B.ok && now >= (this.dpPause || 0)) {
              this.dpLog.push(now);
              let bars = []; try { bars = normCandles((await this.api.candles(m, 60, DD.h1N)) || []); } catch (e) { if (e?.status === 429) this.dpPause = Date.now() + DD.pauseMs; bars = null; }
              const H = bars ? colsOf(bars, 60, now) : null; // 닫힌 봉만
              (S[m] ||= {}).h1 = { at: now, S: H?.n ? H : S[m]?.h1?.S || null };
            }
          }
          await this.noteTick?.(now);
          await this.planSlow?.(now);
        } catch { /* 다음 틱 */ } finally { this.dpSlowBusy = false; }
      })();
    }
  },
  // 이 코인 깊은 근거 (판단 · 화면)
  deepCtx(m, now = Date.now()) {
    const C = (this.dpCx ||= {})[m]; if (C && now - C.at < 1000 && now >= C.at) return C.v;
    const v = this.deepCtx0(m, now); this.dpCx[m] = { at: now, v }; return v;
  },
  deepCtx0(m, now = Date.now()) {
    const x = this.dpS?.[m] || {}, B = this.dkBars?.[m] || {}, H = x.h1?.S || null, H4 = H ? (x.h1.H4At === x.h1.at ? x.h1.H4 : (x.h1.H4At = x.h1.at, x.h1.H4 = agg4h(H))) : null;
    const bk = x.bk && now - x.bk.at <= 6e3 ? x.bk : null;
    return { bk, ec: evCount(x.ev || [], now), tr: x.tr || {}, tf: { d5: tfDir(B[5]?.S), d15: tfDir(B[15]?.S), d1h: tfDir(H), d4h: tfDir(H4), r1h: tfRet(H, 1), r4h: tfRet(H4, 1) }, x: xView(this.up, this.bn, m, now) };
  },
  deepLive(now = Date.now()) {
    const C = this.dpPr; if (C && now - C.at < DD.proofMs && now >= C.at) return C.p;
    let p = {}; try { p = deepProofs(this.deepD().rows, this.deskL().rows || []); } catch { p = {}; }
    p = deepHold(p, (this.dpOk ||= {}), now);
    this.dpPr = { at: now, p }; PRF = { at: now, p }; return p;
  },
  // deskEval 에서 가족 합의 전: 증명된 가족 더하기만 표로 · 증명 전이면 '그 가족만 모자라 못 산' 신호를 그림자로 사 봄
  deepAdd(m, now, f, fv, ctx = {}) {
    if (!this.deepOn() || !this.deskS().coins.includes(m)) return null;
    const P0 = this.deepLive(now), anyLive = DF.some(d => d.k === 'a' && P0[d.id]?.live);
    if (!anyLive && (deskConf(f, fv).ok || !DF.some(d => d.k === 'a' && !f[d.fam] && deskConf({ ...f, [d.fam]: true }, { ...fv, [d.fam]: [...(fv[d.fam] || []), d.id] }).ok))) return { used: [] }; // 가볍게: 더해도 안 바뀌면 깊은 계산 안 함
    const D = this.deepCtx(m, now), fam = deepFams(D);
    let sp0 = null; try { sp0 = this.planSpotOf?.(m, ctx.ask, now) || null; } catch { sp0 = null; }
    fam.pA = !!sp0;
    // 🔧 v218 검사: 데스크 자체 가족(f0) 기준으로 '그 가족만 모자란' 신호는 증명된 뒤에도 그림자를 계속 남김 (실전에 쓰는 동안도 다시 증명)
    const f0 = { ...f }, fv0 = Object.fromEntries(Object.entries(fv).map(([k, v]) => [k, [...(v || [])]])), ok0 = deskConf(f0, fv0).ok;
    const P = this.deepLive(now), used = [], c = ((this.dkC ||= {})[m] ||= {}), ca = (c.dpA ||= {}), V = this.deepD();
    const rec = d => {
      if (ok0 || f0[d.fam] || now - (ca[d.id] || 0) < DD.addEvery || (V.open || []).length >= DD.openMax) return; // 🔧 v218 검사: 90개(🎯 v226.24 · 예전 60) 차면 새로 안 엶 (기록 없이 버리지 않게)
      if (!deskConf({ ...f0, [d.fam]: true }, { ...fv0, [d.fam]: [...(fv0[d.fam] || []), d.id] }).ok) return;
      const pl = this.deepPlan(m, now, ctx); if (!pl) return;
      ca[d.id] = now;
      (V.open ||= []).push({ at: now, m, id: d.id, bid: pl.bid, ask: pl.ask, mk: 0, s: pl.s, tg: pl.tg, rt: pl.rt, st: 'wait', k: 'a', nw: 1 });
      this.dpDirty = true;
    };
    for (const d of DF) {
      if (d.k !== 'a' || !fam[d.id]) continue;
      rec(d);
      if (P[d.id]?.live) { f[d.fam] = true; (fv[d.fam] ||= []).push(d.id); used.push(d.id); }
    }
    return { used };
  },
  // 그림자 계획 (deskEval 과 같은 손절·목표·기대 문턱 · 지정가)
  deepPlan(m, now, { bid, ask, px, sp } = {}) {
    if (!(bid > 0 && ask >= bid)) return null;
    const prof = this.deskS().prof?.[m] || {}, c = this.dkC?.[m] || {}, rt = costOf(m, this.cfg, { spreadPct: sp }), cap = Math.min(capOf(this.cfg), suCapOf(this.cfg));
    const sto = deskStop({ px: bid, atrPct: prof.atrPct, sK: prof.sK || DK.s0, swingLow: c.swing, wallP: 0, sp, rt, cap }); if (sto.no) return null;
    const tg = r3((prof.tK || DK.t0) * (prof.atrPct > 0 ? prof.atrPct : sto.stopPct / (prof.sK || DK.s0)));
    const sAtr = (prof.sK || DK.s0) * (prof.atrPct || 0), pNear = sAtr > 0 && Math.abs(sto.stopPct / sAtr - 1) <= DK.profNear;
    const p = hitEst(pNear ? prof : null, (this.deskL().rows || []).filter(r => r.m === m && r.ev !== 0 /* 🔧 v228.30 */), sto.stopPct, tg), en = expNet(p, sto.stopPct, tg, rt), need = r3(rt * ((prof.bad || []).includes(kstHour(now)) ? DK.badHourK : DK.netK));
    if (!(en >= need)) return null;
    return { bid, ask, s: sto.stopPct, tg, rt, px };
  },
  // deskEval 그림자 줄을 만들 때: 거르기 표시(dp) · 낮춘 목표 짝 그림자 → 실전에 쓸 것 (증명된 것만) { no, half, tg }
  deepTag(m, sh, now = Date.now(), x = {}) {
    if (!this.deepOn() || !sh || !this.deskS().coins.includes(m)) return null;
    const n = this.noteGet?.(m) || null, D = this.deepCtx(m, now), dp = {}, px = x.entry || sh.bid || sh.ask;
    if (n?.hr) { dp.nH = noteBadHour(n, kstHour(now)) ? 0 : 1; dp.nS = noteNearSup(n, px) ? 1 : 0; }
    if (D.tf.d1h != null && D.tf.d4h != null) dp.dX = D.tf.d1h === -1 && D.tf.d4h === -1 ? 0 : 1;
    if (fin(n?.beta)) { const b1 = (() => { const S = this.dpS?.['KRW-BTC']?.h1?.S || this.dkBars?.['KRW-BTC']?.[5]?.S; return S?.u === 60 ? tfRet(S, 1) : tfRet(S, 12); })(); if (fin(b1)) dp.nB = n.beta >= DD.betaHi && b1 <= DD.btcWeak ? 0 : 1; }
    if (Object.keys(dp).length) sh.dp = dp;
    let cp = null; try { cp = this.planCapOf?.(m, sh.mk ? sh.ask : sh.bid, sh.tg, sh.s, sh.rt, now) || null; } catch { cp = null; }
    if (cp && !x.loose /* 🎯 v226.31 완화 신호는 깊은 그림자 안 만듦 */ && (this.deepD().open ||= []).length < DD.openMax) { this.deepD().open.push({ at: now, t0: sh.at, m, id: 'rC', bid: sh.bid, ask: sh.ask, mk: sh.mk, s: sh.s, tg: cp.tg, rt: sh.rt, st: 'wait', k: 'c', nw: 1 }); this.dpDirty = true; } // 🔧 v218 검사: 90개(🎯 v226.24) 차면 새로 안 엶
    const P = this.deepLive(now), out = {};
    for (const d of DF) if (d.k === 'f' && dp[d.id] === 0 && P[d.id]?.live) { if (d.act === 'skip') out.no ||= `${d.ko} (증명됨)`; else out.half = true; }
    if (cp && P.rC?.live) out.tg = cp.tg;
    return Object.keys(out).length ? out : null;
  },
  // 깊은 그림자 걸음 (데스크 그림자와 같은 shStep · 비용 뺌)
  deepStep(now = Date.now()) {
    const V = this.deepD(); if (!V.open?.length && !this.dpDirty) return;
    const Pq = this.dkPx || {}; let ch = !!this.dpDirty; this.dpDirty = false;
    for (const sh of V.open) { if (sh.nw) { delete sh.nw; ch = true; continue; } /* 🔧 v218 검사: 만든 그 초는 안 걸음 (신호 앞 체결로 사지지 않게 · 데스크 그림자와 같은 초부터) */ const q = Pq[sh.m], px = this.prices?.[sh.m]; if (!(px > 0)) { if (now - sh.at > (DK.maxMin + 10) * 60e3) { sh.st = 'done'; sh.net = null; ch = true; } continue; } const was = sh.st; shStep(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt }); if (sh.st !== was) ch = true; }
    const done = V.open.filter(s => s.st === 'done');
    if (done.length) { V.open = V.open.filter(s => s.st !== 'done'); for (const s of done) if (fin(s.net)) V.rows.push({ t: s.at, m: s.m, id: s.id, net: s.net, win: s.win || 0, ...(s.t0 ? { t0: s.t0 } : {}) }); this.dpPr = null; }
    if (ch) this.dpSaveDirty = true;
    if (this.dpSaveDirty && !this.deskRO?.() && now - (this.dpSavedAt || 0) >= DD.saveMs) { this.dpSavedAt = now; this.dpSaveDirty = false; ddSave(V); }
  },
  deepSnapAll(now = Date.now()) {
    const o = {}; for (const m of this.deepCoins()) { try { const c = this.deepCtx(m, now); o[m] = { at: now, ...c, fam: deepFams(c) }; } catch { /* 그 코인만 */ } }
    SNAP = o;
  },
};

// ── 화면 (유진 카드 아래 · 그리기만) ──────────────────────────────────────
const won = p => (p >= 100 ? Math.round(p).toLocaleString() : (+p).toPrecision(4));
const eok = k => (k >= 1e8 ? `${r2(k / 1e8)}억` : `${Math.round(k / 1e4).toLocaleString()}만`);
const dirKo = d => (d === 1 ? '↑' : d === -1 ? '↓' : d === 0 ? '→' : '—');
export function deepLine(s) {
  if (!s) return '보는 중 (첫 조회 전)';
  const out = [], b = s.bk, e = s.ec || {}, t = s.tr || {}, f = s.tf || {}, x = s.x || {};
  if (b) out.push(`±0.5% 매수 ${eok(b.b05)} / 매도 ${eok(b.a05)}${fin(b.sr) ? ` · 기울기 ${b.sr > 0 ? '매수' : '매도'} 쪽` : ''}`);
  if (e.inB || e.inA || e.pullB || e.pullA) out.push(`벽 1분: 생김 ${e.inB + e.inA} · 빠짐 ${e.pullB + e.pullA}${e.flick ? ` · 깜빡 ${e.flick}` : ''}`);
  if (t.n >= DD.trMin) out.push(`큰 체결 2분 매수 ${eok(t.lgB)} / 매도 ${eok(t.lgS)}${t.run?.n >= 3 ? ` · ${t.run.s === 1 ? '매수' : '매도'} ${t.run.n}연속` : ''}${t.absB ? ' · 매도 흡수' : t.absA ? ' · 매수 흡수' : ''}`);
  out.push(`5분${dirKo(f.d5)} 15분${dirKo(f.d15)} 1시간${dirKo(f.d1h)} 4시간${dirKo(f.d4h)}`);
  if (x.up) out.push(`업비트 5분 ${fin(x.up.ch5) ? `${x.up.ch5 > 0 ? '+' : ''}${x.up.ch5}%` : '—'}${fin(x.up.gap) ? ` · 차이 ${x.up.gap > 0 ? '+' : ''}${x.up.gap}%` : ''}`);
  if (x.bn && fin(x.bn.ch5)) out.push(`바이낸스 5분 ${x.bn.ch5 > 0 ? '+' : ''}${x.bn.ch5}%`);
  const fm = s.fam || {}; const on = ['dC', 'dB', 'dD'].filter(k => fm[k]).map(k => DFB[k].ko.replace('🔬 ', ''));
  if (on.length) out.push(`근거: ${on.join(' · ')}`);
  return out.join(' · ');
}
export function planLine(p, rest = []) {
  if (!p) return '오늘 작전 전 (09시 · 봉 모으는 중)';
  const L = k => (fin(p[k]) ? won(p[k]) : '—');
  const z = (p.lv || []).filter(x => x.k === 'ZS' || x.k === 'ZR').map(x => `${PL_KO[x.k]} ${won(x.p)}`).slice(0, 2);
  const r = rest.filter(x => x.st === 'rest').map(x => `${PL_KO[x.k] || x.k} ${won(x.p)}`);
  return `어제 고 ${L('H')} · 저 ${L('L')} · 종 ${L('C')} · P ${L('P')} · S1 ${L('S1')} · R1 ${L('R1')} · VWAP ${L('VW')} · POC ${L('POC')} (가치 ${L('VAL')}~${L('VAH')})${z.length ? ` · ${z.join(' · ')}` : ''}${r.length ? ` · 🪤 그림자 지정가 ${r.join(' · ')}` : ''}`;
}
export function deepChip(P = {}) {
  return DF.map(d => { const p = P[d.id] || {}; return `${d.ko} ${p.live ? '🟢' : (p.why || `0/${DD.minN}`)}`; }).join(' · ');
}
export function deepCardHtml({ ds = dsLoad(), names = {}, esc = id0, now = Date.now(), snap = deepSnap(), notes = noteLoad(), plan = plLoad(), drows = null, rows = null } = {}) {
  const coins = ds?.coins || [];
  const head = '<p class="note">🎯 유진 개인 트레이더: 🔬 깊은 감시 (30호가 · 큰 체결 · 1분~4시간 봉 · 업비트·바이낸스) · 📓 코인 노트 · 🗺 아침 작전 · 증명 전엔 기록만 (실전 그대로) · 🪤 미리 깔아 두는 지정가는 그림자만</p>';
  if (!coins.length) return head + '<p class="none">아직 데스크 코인이 없어요. 근무를 시작하면 코인마다 깊게 봅니다.</p>';
  let P = {}; try { P = !drows && PRF && now - PRF.at <= 5 * 60e3 && now >= PRF.at ? PRF.p : deepHold(deepProofs(drows || ddLoad().rows, rows || dkLoad().rows || []), null, now); } catch { P = {}; } // 🔧 v218 검사: 엔진 증명 캐시
  const d0 = planDay(now), pst = planStats(plan.rows), cnt = Object.values(plan.cnt || {}).reduce((a, c) => ({ put: a.put + (c.put || 0), fill: a.fill + (c.fill || 0) }), { put: 0, fill: 0 });
  const tr = coins.map(m => {
    const p = plan.p?.[m]?.d0 === d0 ? plan.p[m] : null, ps = planStats((plan.rows || []).filter(r => r.m === m));
    return `<tr><td>${esc(names[m] || nm(m))}</td><td>${esc(deepLine(snap[m]))}</td><td>${esc(noteText(notes[m]))}</td><td>${esc(planLine(p, (plan.rest || []).filter(r => r.m === m)))}${ps.n ? esc(` · 🪤 ${ps.n}번 평균 ${ps.m > 0 ? '+' : ''}${ps.m}%`) : ''}</td></tr>`;
  }).join('');
  return head + `<table class="sb"><tr><th>코인</th><th>🔬 지금</th><th>📓 노트</th><th>🗺 오늘 작전</th></tr>${tr}</table>`
    + `<p class="note">증명 (기능마다 40줄↑ · 비용 뺀 개선 > 0 · t ≥ 2 · 앞뒤 반): ${esc(deepChip(P))}</p>`
    + `<p class="note">🪤 그림자 지정가 (실제 주문 없음): 깔음 ${cnt.put} · 사짐 ${cnt.fill} · 끝난 ${pst.n}번${pst.n ? ` · 평균 ${pst.m > 0 ? '+' : ''}${pst.m}% · 승 ${Math.round(pst.w * 100)}%` : ''}</p>`;
}
