// 📐✅📈 v228.70 추세선 묶음 (Zanger 식 · 분봉에 맞춤 · 코드 · AI 0원)
//  ① 📐 추세선 돌파 (⚙ deskTl): 1분·5분봉 · 피벗 고점 = 양쪽 k(5)봉보다 높은 봉 · 마지막 두 고점이 내려가면 하락 추세선
//     → 봉이 선 위로 '마감'(양봉) + 거래대금 20봉 평균 ×1.5↑ → 유진 데스크 신호 가족 'tl' 로 (그림자 줄 v.rows · 코인 증명 · 기대 관문 · deskTry 관문 그대로)
//     · 선 위로 1% 넘게 떠 있거나 1R 넘게 떠 있으면 안 셈 · 손절 = 돌파 봉 저가 아래 (최소 폭·상한·🛑 학습 손절 그대로) · 목표 = 데스크 규칙
//     · 피벗은 k봉 뒤에야 압 (j ≤ i − 1 − k 인 것만 · 앞을 보지 않음)
//  ② ✅ 돌파 마감 확인 (⚙ brkClose · 기본 'on' 바로 실전 · 대표님 "바로 투입해"): 돌파형 매수(⚡ 빠른 돌파 · 유진 돌파형 자리·기술 · 📐)는
//     신호가 난 1분봉이 돌파 기준선 위로 마감할 때만 삼 (최대 60초 기다림 · 잠금 안 잡음) · 아니면 안 삼
//     · 늘 짝 기록: 신호 때 샀다면(예전) vs 마감 확인 뒤 샀다면 → 같은 손절·목표·30분 길로 1분봉 채점 (수수료 0.04 + 미끄러짐 0.05 · 양쪽)
//     · 되돌림: 실전 최근 20번 합(확인 − 예전) < 0 → 3일 예전 방식 (채팅 + 텔레그램 한 줄)
//  ③ 📈 상승 추세선 매도 (⚙ runTl · 기본 'on'): 일부 익절 뒤 남은 몫(📈 3단계 T1 뒤 · 절반 익절 뒤)만
//     · 1분봉(60분 넘게 들었으면 5분봉)이 마지막 두 오르는 저점을 이은 선 아래로 마감하면 남은 몫을 팖 (저점 2개 없으면 예전 규칙)
//     · 손절선은 안 건드림 (내리지 않음 · 🔒 잠금·추적은 그대로 올리기만) · 늘 짝 기록: 예전 규칙으로 들고 갔다면 → 되돌림 20번 합 < 0 → 3일 예전
import { load, save } from './store.js';
import { statA, aggSum } from './robust.js';
import { colsOf, capOf, suCapOf } from './setups.js';
import { normCandles } from './ta.js';
import { costOf } from './slippage.js';
import { tickOf } from './wall.js';
import { tgSend } from './notify.js';
import { plSnap, isRunner } from './risk.js';
import { plWalk } from './poslock.js';
import { DK, hitEst, expNet, coinProof, deskModeOf, stepEv, stepNeed } from './desk.js';
import { deskRtyOf } from './gate5.js';
import { FAST } from './fastlane.js';

export const TL = Object.freeze({
  key: 'tline', k1: 5, k5: 5, kRun: 5, look: 120, volN: 20, volK: 1.5, gapMax: 1.0, freshMs: 90e3, sigMs: 5 * 60e3,
  fee: 0.04, slip: 0.05, waitMax: 60e3, barLag: 2500, bcN: 40, rnN: 30, revN: 20, offDays: 3, maxMin: 30, beR: 0.6,
  keep: 300, qMax: 80, runHoldMin: 60, everyMs: 10e3, perTick: 3, maxAgeMin: 190, lnKeep: 30, lnMs: 6 * 3600e3,
});
export const TL_MODES = Object.freeze(['on', 'shadow', 'off']);
export const tlMode = cfg => (cfg?.deskTl === 'off' ? 'off' : 'on');
export const bcMode = cfg => (TL_MODES.includes(cfg?.brkClose) ? cfg.brkClose : 'on');
export const rnMode = cfg => (TL_MODES.includes(cfg?.runTl) ? cfg.runTl : 'on');
// 돌파형: 유진 5분 자리(박스·스퀴즈·깃발·시가 범위·좁은 봉·쌍바닥 목선·켈트너·돈치안·추세선·고점 돌파) · 봉 기술(o1·hl·pv·tt) · 📐
export const BRK_SU = Object.freeze(['bo', 'sq', 'fl', 'or', 'nr', 'db', 'kc', 'dc', 'tb', 'pd']);
export const BRK_TK = Object.freeze(['o1', 'hl', 'pv', 'tt']);
export const isBrk = x => !!x && (x.sk === 'tl' || BRK_SU.includes(x.su) || (Array.isArray(x.tk) && x.tk.some(t => BRK_TK.includes(String(t)))));
// 남은 몫 보유 (일부 익절 뒤): 📈 3단계 T1 지남(2·3단계) · 절반 익절 뒤 · 직접 주문은 안 씀 (risk.js 와 같은 규칙)
export { isRunner };
export const rtOf = () => 2 * (TL.fee + TL.slip); // 왕복 비용 % (양쪽 수수료 + 미끄러짐)
// 🔧 v228.70 검사: 마감 확인 기준선 = 진짜 돌파 기준 (📐 = 추세선 값 · 유진 5분 돌파 자리 = 자리 봉 종가 c.A.px) · 기준 없는 돌파형(봉 기술만)은 확인 안 함 (null)
export const lvOf = x => (+x?.lvl > 0 && (x.sk === 'tl' || BRK_SU.includes(x.su)) ? +x.lvl : null);
// ⚡ 박스 위 +0.1~0.6% 띠 (engine-fast inBand 와 같은 셈)
export const fastBand = (px, hi) => px >= hi * FAST.upLo && px <= hi * FAST.upHi;
// 🔧 v228.70 검사: 기다린 뒤 데스크 매수 다시 봄 ('' 이면 됨): 신호 때 값보다 ±0.3% 넘게 움직임 · 📐 선 위 1% 넘게 뜸 · 지금 값으로 기대 모자람
export function bcLateNo(x, ask, lv, ev = null) {
  const ref = +x?.ask > 0 ? +x.ask : +x?.entry;
  if (!(ask > 0) || !(ref > 0)) return '호가 모름';
  const mv = (ask / ref - 1) * 100; if (Math.abs(mv) > DK.pxDrift) return `기다린 사이 값이 움직임 (${r2(mv)}%)`;
  if (x?.sk === 'tl' && lv > 0) { const d = (ask / lv - 1) * 100; if (d > TL.gapMax) return `선 위로 ${r2(d)}% 떠 있음`; }
  return typeof ev === 'function' ? ev(ask) || '' : '';
}

const fin = Number.isFinite, r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3), r4 = x => +(+x).toFixed(4);
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const nm = m => String(m || '').replace(/^KRW-/, '');
const sg = x => (x >= 0 ? '+' : '') + x;

// ── 피벗 (순수 · 앞을 보지 않음) ───────────────────────────────────────
// 고점 피벗: 양쪽 k봉보다 높음 (같으면 아님) · 저점 피벗: 양쪽 k봉보다 낮음
export function isPiv(S, j, k, hi = true) {
  if (j - k < 0 || j + k >= S.n) return false;
  const a = hi ? S.h : S.l, x = a[j];
  for (let d = 1; d <= k; d++) { if (hi ? !(x > a[j - d] && x > a[j + d]) : !(x < a[j - d] && x < a[j + d])) return false; }
  return true;
}
// upto 봉까지 알 수 있는 피벗만 (j + k ≤ upto) · 최근 look 봉 안
export function pivots(S, k, upto, hi = true, look = TL.look) {
  const out = [];
  for (let j = Math.max(k, upto - look); j + k <= upto && j < S.n; j++) if (isPiv(S, j, k, hi)) out.push(j);
  return out;
}
// 🔧 v228.70 검사: x = 봉 시각(분) · 거래 없는 분이 빠진 봉도 차트(시각 기준)와 같은 선 · slope = 분당
const lineOf = (S, j1, j2, hi) => { const a = hi ? S.h : S.l, p1 = a[j1], p2 = a[j2], x1 = S.t[j1], x2 = S.t[j2]; return { i1: j1, p1, i2: j2, p2, x1, x2, slope: (p2 - p1) / (x2 - x1), t1: x1 * 60e3, t2: x2 * 60e3 }; };
// tm = 봉 시각(분 · S.t[i])
export const lineAt = (L, tm) => L.p2 + L.slope * (tm - L.x2);
// 하락 추세선: 마지막 두 고점 피벗이 내려감 · 오르는 추세선: 마지막 두 저점 피벗이 올라감 (아니면 null)
export function fallLine(S, k, upto) { const P = pivots(S, k, upto, true); if (P.length < 2) return null; const [j1, j2] = P.slice(-2); return S.h[j2] < S.h[j1] ? lineOf(S, j1, j2, true) : null; }
export function riseLine(S, k, upto) { const P = pivots(S, k, upto, false); if (P.length < 2) return null; const [j1, j2] = P.slice(-2); return S.l[j2] > S.l[j1] ? lineOf(S, j1, j2, false) : null; }
const lnOut = L => ({ p1: +L.p1, t1: L.t1, p2: +L.p2, t2: L.t2 });

// ① 막 닫힌 봉(i = n−1)이 하락 추세선 위로 마감했나 → 신호 | { no } | null
//  o: { k, volK, gapMax, cap } · 선은 i−1 봉까지 확정된 피벗만 · 선 뒤 봉들은 아직 선 아래 마감 (처음 뚫음)
export function tlSig(S, o = {}) {
  const k = o.k ?? TL.k5, volK = o.volK ?? TL.volK, gapMax = o.gapMax ?? TL.gapMax, cap = o.cap ?? 1.2;
  if (!S || S.n < TL.volN + 2 * k + 3) return null;
  const i = S.n - 1, L = fallLine(S, k, i - 1); if (!L) return null;
  for (let x = L.i2 + 1; x < i; x++) if (S.c[x] > lineAt(L, S.t[x])) return null; // 이미 뚫은 선
  const lv = lineAt(L, S.t[i]); if (!(lv > 0) || !(S.c[i] > lv) || !(S.c[i] > S.o[i])) return null;
  let sum = 0; for (let x = i - TL.volN; x < i; x++) sum += S.v[x];
  const avg = sum / TL.volN, vr = avg > 0 ? r2(S.v[i] / avg) : 0;
  const base = { tf: S.u, t: S.t[i] * 60e3, at: (S.t[i] + S.u) * 60e3, c: S.c[i], lv: r4(lv), sl: r4(L.slope / lv * 100), vr, ...lnOut(L) };
  if (!(vr >= volK)) return { ...base, no: `거래량 ${vr}배 < ${volK}배` };
  const stop = S.l[i] - tickOf(S.l[i]), R = r3((S.c[i] - stop) / S.c[i] * 100), d = r3((S.c[i] / lv - 1) * 100);
  if (d > gapMax || d > R) return { ...base, d, R, no: `선 위로 ${d}% 떠 있음` };
  if (R > cap + 1e-9) return { ...base, d, R, no: `손절 폭 −${R}% > ${cap}%` };
  return { ...base, d, R, stop, lo: S.l[i] };
}
// ③ 막 닫힌 봉이 오르는 추세선 아래로 처음 마감했나 (선은 i−1 봉까지 확정된 저점만) → { brk, lv, ln } | null
export function runBreak(S, k = TL.kRun) {
  if (!S || S.n < 2 * k + 4) return null;
  const i = S.n - 1, L = riseLine(S, k, i - 1); if (!L) return null;
  const lv = lineAt(L, S.t[i]), lv0 = lineAt(L, S.t[i - 1]);
  return { brk: S.c[i] < lv && S.c[i - 1] >= lv0, lv: r4(lv), c: S.c[i], t: S.t[i] * 60e3, u: S.u, ln: lnOut(L) };
}

// ── ② 짝 채점 (순수) · 1분봉 { t(ms), o, h, l, c } ────────────────────
// 한 팔: from 에 e 로 삼 → 다음 봉부터 손절(먼저) → 목표 → 0.6R 넘으면 본전(비용) → maxMin 이면 그 봉 종가 · 순 % (왕복 비용 뺌)
export function walkArm(bars, { e, from, s, tg, maxMin = TL.maxMin, rt = rtOf() } = {}) {
  if (!(e > 0) || !(s > 0) || !(tg > 0)) return null;
  let sp = e * (1 - s / 100), be = false; const tp = e * (1 + tg / 100), arm = e * (1 + TL.beR * s / 100), end = from + maxMin * 60e3, t0 = Math.ceil(from / 60e3) * 60e3; // 산 뒤 처음 시작하는 봉부터
  const out = x => r3((x / e - 1) * 100 - rt);
  let last = null;
  for (const b of bars) {
    if (b.t < t0) continue;
    if (b.l <= sp) return out(Math.min(sp, b.o));
    if (b.h >= tp) return out(tp);
    if (!be && b.h >= arm) { be = true; sp = Math.max(sp, e * (1 + rt / 100)); }
    last = b;
    if (b.t + 60e3 >= end) return out(b.c);
  }
  return last && last.t + 60e3 >= end ? out(last.c) : null; // 봉이 모자라면 아직 (null)
}
// 짝 하나 채점: 신호 때 산 팔(예전) · 마감 확인 팔 (확인 실패 = 안 삼 = 0) → { unc, conf, d } | null
export function gradePair(it, bars) {
  const unc = walkArm(bars, { e: it.e0, from: it.at, s: it.s, tg: it.tg }); if (unc == null) return null;
  let ok = it.ok, e1 = it.e1, t1 = Math.floor(+it.t1 / 60e3) * 60e3; // 🔧 v228.70 검사: 실전 확인 매수는 산 그 봉부터 채점 (예전 팔과 같은 봉 b0+60 · 올림으로 한 봉 건너뛰지 않게)
  if (ok == null) { // 그림자: 신호 든 1분봉 마감으로 판정 (마감 값에 삼)
    const b0 = Math.floor(it.at / 60e3) * 60e3, b = bars.find(x => x.t === b0); if (!b) return null;
    ok = b.c > it.lv ? 1 : 0; e1 = b.c; t1 = b0 + 60e3;
  }
  const conf = ok ? walkArm(bars, { e: e1, from: t1, s: it.s, tg: it.tg }) : 0; if (conf == null) return null;
  return { unc, conf, ok: ok ? 1 : 0, d: r3(conf - unc) };
}
// 짝 통계 (평균 · t)
export const pairStat = ds => statA(aggSum((ds || []).filter(fin).map(d => [1, d, d * d])));
// 되돌림 판정: 실전(live) 최근 20줄 합 < 0 → true (지난 되돌림 뒤 줄만)
export function revDue(rows = [], since = 0, n = TL.revN) {
  const L = rows.filter(r => r?.live && fin(r.d) && !(+r.at <= since)).slice(-n);
  if (L.length < n) return null;
  const sum = r3(L.reduce((a, r) => a + r.d, 0));
  return sum < 0 ? { sum, n: L.length } : null;
}

// ── 저장 ─────────────────────────────────────────────────────────────
export function tlLoad() {
  try {
    const v = load(TL.key, null);
    if (v && typeof v === 'object') {
      const A = k => (Array.isArray(v[k]) ? v[k] : []);
      return { d: typeof v.d === 'string' ? v.d : '', n: +v.n || 0, dn: v.dn && typeof v.dn === 'object' ? v.dn : {}, bq: A('bq'), br: A('br'), rq: A('rq'), rr: A('rr'), off: v.off && typeof v.off === 'object' ? v.off : {} };
    }
  } catch { /* 새로 */ }
  return { d: '', n: 0, dn: {}, bq: [], br: [], rq: [], rr: [], off: {} };
}
export function tlSave(v) {
  try {
    for (const [k, n] of [['br', TL.keep], ['rr', TL.keep], ['bq', TL.qMax], ['rq', TL.qMax]]) if (v[k].length > n) v[k].splice(0, v[k].length - n);
    const ks = Object.keys(v.dn || {}).sort((a, b) => (v.dn[b]?.at || 0) - (v.dn[a]?.at || 0)); for (const k of ks.slice(TL.lnKeep)) delete v.dn[k];
    save(TL.key, v);
  } catch { /* 기록만 */ }
  return v;
}
// 지금 쓸 방식: 'on' 이어도 3일 되돌림 중이면 'shadow' (예전 그대로 + 짝 기록)
export const bcEff = (cfg, v = tlLoad(), now = Date.now()) => { const m = bcMode(cfg); return m === 'on' && +v.off?.bc > now ? 'shadow' : m; };
export const rnEff = (cfg, v = tlLoad(), now = Date.now()) => { const m = rnMode(cfg); return m === 'on' && +v.off?.rn > now ? 'shadow' : m; };
const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);

// ── 📋 현황판 · 서버 → 폰 ─────────────────────────────────────────────
export function tlSum(now = Date.now(), v = tlLoad(), rowsN = 0, cfg = {}, ups = {}) {
  const bs = pairStat(v.br.map(r => r.d)), rs = pairStat(v.rr.map(r => r.d)), live = (now2 => Object.fromEntries(Object.entries(v.dn || {}).filter(([, x]) => now2 - (+x?.at || 0) <= TL.lnMs)))(now);
  return { n: v.d === kst(now) ? v.n : 0, m: Math.max(0, +rowsN || 0), tl: tlMode(cfg), bc: { n: bs.n, m: bs.m ?? 0, md: bcEff(cfg, v, now), off: +v.off?.bc > now ? 1 : 0 }, rn: { n: rs.n, m: rs.m ?? 0, md: rnEff(cfg, v, now), off: +v.off?.rn > now ? 1 : 0 }, dn: live, up: ups };
}
const lnIn = x => (x && fin(+x.p1) && fin(+x.p2) && fin(+x.t1) && fin(+x.t2) && +x.t2 > +x.t1 ? { p1: +x.p1, t1: +x.t1, p2: +x.p2, t2: +x.t2 } : null);
const lnMap = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([m]) => /^KRW-[A-Z0-9]{1,20}$/.test(m)).slice(0, TL.lnKeep).map(([m, x]) => [m, lnIn(x)]).filter(([, x]) => x));
const mdIn = x => (TL_MODES.includes(x) ? x : 'on');
const armIn = x => ({ n: Math.max(0, Math.round(+x?.n || 0)), m: fin(+x?.m) ? +x.m : 0, md: mdIn(x?.md), off: x?.off ? 1 : 0 });
export const tlIn = x => (x && typeof x === 'object' && fin(+x.n) ? { n: Math.max(0, Math.round(+x.n)), m: Math.max(0, Math.round(+x.m || 0)), tl: x.tl === 'off' ? 'off' : 'on', bc: armIn(x.bc), rn: armIn(x.rn), dn: lnMap(x.dn), up: lnMap(x.up) } : null);
export function tlLines(x) {
  const v = tlIn(x); if (!v) return [];
  const tail = a => (a.md === 'off' ? ' · 꺼짐' : a.off ? ' · 3일 예전 방식' : a.md === 'shadow' ? ' · 그림자만' : '');
  return [`📐 추세선 돌파: 오늘 신호 ${v.n} · 기록 ${v.m}${v.tl === 'off' ? ' · 꺼짐' : ''}`,
    `✅ 마감 확인: 그림자 ${v.bc.n}/${TL.bcN} · 차이 ${sg(r3(v.bc.m))}%${tail(v.bc)}`,
    `📈 추세선 매도: 그림자 ${v.rn.n}/${TL.rnN} · 차이 ${sg(r3(v.rn.m))}%${tail(v.rn)}`];
}
export function tlHtml(x, esc = s => String(s)) { try { const L = tlLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
// 차트 선: { dn: 이 코인 마지막 📐 신호의 하락선, up: 이 코인 남은 몫의 오르는 선 } | null
export function tlChart(m, x) {
  const v = x && typeof x === 'object' ? x : null; if (!v) return null;
  const dn = lnIn(v.dn?.[m]), up = lnIn(v.up?.[m]);
  return dn || up ? { ...(dn ? { dn } : {}), ...(up ? { up } : {}) } : null;
}
// 봉마다 선 값 (봉 시각 ms 배열 → 선 시작 봉부터 끝까지) · 차트가 씀
export function lnPoints(ms, L) {
  const s = (L.p2 - L.p1) / (L.t2 - L.t1), out = [];
  for (let i = 0; i < ms.length; i++) if (ms[i] >= L.t1) out.push([i, L.p1 + s * (ms[i] - L.t1)]);
  return out;
}
// 엔진에서 지금 판 요약 (보유의 오르는 선 포함)
export function tlSumOf(eng, now = Date.now()) {
  const ups = {}; for (const p of eng?.st?.positions || []) { const ln = p?.tlr?.ln; if (ln && isRunner(p)) ups[p.market] = ln; }
  let n = 0; try { n = (eng?.deskL?.()?.rows || []).filter(r => r?.sk === 'tl').length; } catch { n = 0; }
  return tlSum(now, tlLoad(), n, eng?.cfg || {}, ups);
}

// ── 엔진 메서드 ─────────────────────────────────────────────────────
export const tlMethods = {
  // 데스크 봉이 새로 오면 (deskBarsChanged 뒤): 1분·5분 막 닫힌 봉으로 📐 신호
  tlBars(m, u, now = Date.now()) {
    if ((u !== 1 && u !== 5) || m === 'KRW-BTC' || tlMode(this.cfg) === 'off' || deskModeOf(this.cfg) === 'off') return null;
    if (this.deskRO?.()) return null;
    const S = this.dkBars?.[m]?.[u]?.S; if (!S?.n) return null;
    const cap = Math.min(capOf(this.cfg), suCapOf(this.cfg));
    const g = tlSig(S, { k: u === 1 ? TL.k1 : TL.k5, cap }); if (!g || g.no) return null;
    if (now - g.at > TL.freshMs || g.at > now + 5e3) return null; // 막 닫힌 봉만
    return this.tlFire(m, g, now);
  },
  // 📐 신호 → 계획(손절·목표·기대) · 그림자 줄(v.open · sk 'tl') · 실전이면 데스크 관문 길(deskTry)
  tlFire(m, g, now = Date.now()) {
    const c = ((this.dkC ||= {})[m] ||= {});
    if (now - (c.tlAt || 0) < TL.sigMs) return null;
    if (g.tf === 5 && c.A?.id === 'tb' && now - (+c.A.at || 0) <= 2 * 60e3) return null; // 같은 봉 5분 '📐 하락 추세선 돌파' 자리와 한 표
    const q = this.deskBook?.(m, now); if (!(q?.bid > 0 && q.ask >= q.bid)) return null;
    const { bid, ask } = q, sp = (ask - bid) / ((ask + bid) / 2) * 100, px = this.prices?.[m] || ask;
    const d = r3((ask / g.lv - 1) * 100); if (d > TL.gapMax) return null; // 봉 마감 뒤 더 떠서 늦음
    const ds = this.deskS(), prof = ds.prof?.[m] || {}, rt = costOf(m, this.cfg, { spreadPct: sp }), cap = Math.min(capOf(this.cfg), suCapOf(this.cfg));
    const entry = bid, minD = Math.max(DK.minDist, 2 * sp, rt);
    if (!(entry > g.stop)) return null;
    const s0 = r3(Math.max(minD, (entry - g.stop) / entry * 100)); if (s0 > cap + 1e-9) return null;
    let ys = null; try { ys = this.ysPlan?.(m, now, { f: { tl: 1 }, s0, cap, minD }) || null; } catch { ys = null; } // 🛑 학습 손절 (증명 뒤만)
    const s = ys?.act ? ys.sL : s0;
    const tg = r3((prof.tK || DK.t0) * (prof.atrPct > 0 ? prof.atrPct : s0 / (prof.sK || DK.s0)));
    const v = this.deskL(), R = (v.rows || []).filter(r => r?.sk === 'tl' && !r.wd);
    const sAtr = (prof.sK || DK.s0) * (prof.atrPct || 0), pNear = sAtr > 0 && Math.abs(s0 / sAtr - 1) <= DK.profNear;
    const p = hitEst(pNear ? prof : null, R, s0, tg), en = expNet(p, s0, tg, rt);
    let K = DK.netK; try { K = this.deskNetK?.(now) ?? DK.netK; } catch { K = DK.netK; }
    const need = r3(rt * K), ev = en >= need;
    c.tlAt = now;
    const tl = { tf: g.tf, sl: g.sl, d, vr: g.vr, lv: g.lv, p1: g.p1, t1: g.t1, p2: g.p2, t2: g.t2 };
    const sh = { at: now, m, bid, ask, mk: 0, s: s0, tg, rt, st: 'wait', f: 'tl', sk: 'tl', tl, ...(ev ? {} : { ev: 0 }) };
    (v.open ||= []).push(sh); this.dkLogDirty = true;
    let dx = null; try { dx = this.deepTag?.(m, sh, now, { entry, ask, bid, px, rt }) || null; } catch { dx = null; } // 🔧 v228.70 검사: 🔬 증명된 깊은 거르기도 다른 신호와 똑같이 (안 삼 · ×0.5 · 목표)
    try { if (ys) this.ysOpen?.({ at: now, m, f: 'tl', bid, ask, mk: false, s0, sL: ys.sL, tg, rt, act: ys.act }, now); } catch { /* 🛑 기록만 */ }
    const t = tlLoad(), td = kst(now); if (t.d !== td) { t.d = td; t.n = 0; } t.n += 1; t.dn[m] = { ...tl, at: now }; tlSave(t);
    const name = this.names?.[m] || nm(m), why = `📐 추세선 돌파 (${g.tf}분봉 · 거래량 ${g.vr}배 · 선 위 ${d}%)`;
    if (!ev || tlMode(this.cfg) !== 'on' || deskModeOf(this.cfg) !== 'auto') { this.log?.(`🎯 ${name}: ${why} → 그림자 기록 (${!ev ? `기대 ${en}% < ${need}%` : '실전 아님'})`); return { sh, live: false }; }
    let pr = null; try { pr = coinProof(v.rows, m, null, ds.since?.[m] || 0, this.deskBtFor?.(m, now)); } catch { pr = null; }
    let fz = null; if (!pr?.live) { try { fz = this.deskFamOk?.(m, 'tl', now) || null; } catch { fz = null; } } // 🟢 v228.73 📐 도 종류 증명 (데스크 전체 tl 증명 → 🟢 아닌 코인 ×0.5 · deskTry 가 표시)
    if (!pr?.live && !fz?.ok) { this.log?.(`🎯 ${name}: ${why} → 그림자 기록 (${pr?.why || '증명 모름'})`); return { sh, live: false }; }
    if (dx?.no) { this.log?.(`🎯 ${name}: ${why} → 안 삼 (${dx.no})`); try { this.fnLaneHit?.('desk', null, dx.no); } catch { /* 기록만 */ } return { sh, live: false, no: dx.no }; }
    this.deskTry?.(m, { at: now, name, why, entry, ask, last: px, sp: r2(sp), stopPct: s, ...(ys?.sL ? { ys: { s: ys.sL, s0, at: now, ...(ys.act ? { a: 1 } : {}) } } : {}), tg: dx?.tg > 0 && dx.tg < tg ? dx.tg : tg, mkt: false, rt, need, need0: need, cap, prof: pNear ? prof : null, ...(dx?.half ? { dsz: 0.5 } : {}), f: { tl: 1 }, en, sk: 'tl', su: null, sh, tk: [], lvl: g.lv, ...(pr?.bt ? { bt: 1 } : {}) }, now)?.catch?.(() => null);
    return { sh, live: true, ...(fz?.ok ? { fam: 1 } : {}) };
  },
  // 10초마다 (exitWatch 뒤 · 기다리지 않음): ③ 남은 몫 선 보기 · ②③ 채점 · 되돌림
  async tlTickE(now = Date.now()) {
    if (this.__tlBusy || now - (this.__tlAt || 0) < TL.everyMs) return null;
    if (this.roOn || this.reloading) return null;
    this.__tlAt = now; this.__tlBusy = true;
    try {
      if (!this.api?.candles) return null;
      await this.tlRunTick(now);
      await this.tlGrade(now);
      return true;
    } finally { this.__tlBusy = false; }
  },
  // ③ 남은 몫: 1분봉(60분 넘게 들었으면 5분봉)이 새로 닫히면 오르는 추세선 아래 마감인지 봄
  async tlRunTick(now = Date.now()) {
    const md = rnMode(this.cfg); if (md === 'off') return 0;
    const v = tlLoad(), live = rnEff(this.cfg, v, now) === 'on';
    let n = 0;
    for (const p of [...(this.st?.positions || [])]) {
      if (n >= TL.perTick) break;
      if (!isRunner(p) || p.tlr?.hx) continue;
      const u = now - (+p.openedAt || now) > TL.runHoldMin * 60e3 ? 5 : 1, bk = Math.floor(now / (u * 60e3));
      if (p.tlr?.bk === bk && p.tlr?.u === u) continue;
      if (now - bk * u * 60e3 < 3e3) continue; // 봉이 막 닫힌 뒤 3초 (거래소 봉 반영)
      n++;
      let S = null; try { S = colsOf(normCandles((await this.api.candles(p.market, u, 150)) || []), u, now); } catch { S = null; }
      if (!S?.n || !this.st.positions.includes(p)) continue;
      const r = runBreak(S, TL.kRun);
      p.tlr = { ...(p.tlr || {}), bk, u, ...(r?.ln ? { ln: r.ln } : {}) };
      if (r?.brk) {
        const name = p.name || nm(p.market);
        if (live) {
          p.tlr.hx = 1; p.tlr.hxAt = now; p.tlr.hpx = r.c;
          this.ui?.say?.('WATCH', `📈 ${name} 남은 몫: ${u}분봉이 오르는 추세선(${Math.round(r.lv).toLocaleString('ko-KR')}원) 아래로 마감 → 남은 몫을 팝니다 (손절선은 그대로 · 내리지 않음)`);
        } else if (!p.tlr.sh) p.tlr.sh = { t: now, px: r.c };
      }
      this.save?.();
    }
    return n;
  },
  // ②③ 채점 (봉이 다 모이면 · 한 번에 2개씩) · 되돌림
  async tlGrade(now = Date.now()) {
    let v = tlLoad(), k = 0;
    const dueB = v.bq.filter(it => now >= it.at + (TL.maxMin + 3) * 60e3);
    for (const it of dueB) {
      if (k >= 2) break;
      let out = null, drop = now - it.at > TL.maxAgeMin * 60e3 * 0.8;
      if (!drop) { k++; try { out = gradePair(it, barsOf(await this.api.candles(it.m, 1, 200))); } catch { out = null; } if (!out && (it.tr || 0) >= 2) drop = true; }
      v = tlLoad();
      const i = v.bq.findIndex(x => x.id === it.id); if (i < 0) continue;
      if (out) { v.bq.splice(i, 1); v.br.push({ at: now, d0: kst(it.at), m: it.m, lane: it.lane, live: it.live ? 1 : 0, ok: out.ok, unc: out.unc, conf: out.conf, d: out.d }); }
      else if (drop) v.bq.splice(i, 1);
      else v.bq[i].tr = (v.bq[i].tr || 0) + 1;
      tlSave(v);
    }
    const dueR = v.rq.filter(it => now >= Math.max(it.end, it.c) + 2 * 60e3);
    for (const it of dueR) {
      if (k >= 3) break;
      let out = null, drop = now - it.from > TL.maxAgeMin * 60e3;
      if (!drop) { k++; try { const bars = barsOf(await this.api.candles(it.m, 1, 200)); const w = bars.length && bars[0].t <= it.from ? plWalk(bars, { e: it.e, from: it.from, stop: it.stop, tg: it.tg, end: it.end, sn: it.sn, cf: it.cf }) : null; if (w) { const cfx = w.px * (1 - TL.slip / 100); out = { d: r3((it.x - cfx) / it.e * 100), krw: Math.round((it.x - cfx) * it.q) }; } } catch { out = null; } if (!out && (it.tr || 0) >= 2) drop = true; }
      v = tlLoad();
      const i = v.rq.findIndex(x => x.pid === it.pid && x.c === it.c); if (i < 0) continue;
      if (out) { v.rq.splice(i, 1); v.rr.push({ at: now, d0: kst(it.c), m: it.m, pid: it.pid, live: 1, ...out }); }
      else if (drop) v.rq.splice(i, 1);
      else v.rq[i].tr = (v.rq[i].tr || 0) + 1;
      tlSave(v);
    }
    this.tlRevert(now);
    return k;
  },
  // 되돌림: 실전 최근 20번 합(새 방식 − 예전) < 0 → 그 장치 3일 예전 방식 (채팅 + 텔레그램 한 줄)
  tlRevert(now = Date.now()) {
    const v = tlLoad(), out = [];
    for (const [p, rows, ko] of [['bc', v.br, '✅ 돌파 마감 확인'], ['rn', v.rr, '📈 상승 추세선 매도']]) {
      if (+v.off?.[p] > now) continue;
      const r = revDue(rows, +v.off?.['a' + p] || 0); if (!r) continue;
      v.off = { ...(v.off || {}), [p]: now + TL.offDays * 86400e3, ['a' + p]: now }; out.push(p);
      const t = `${ko}: 실전 최근 ${r.n}번 합 ${r.sum}% (예전 방식보다 손해) → ${TL.offDays}일 예전 방식으로 돌립니다 (짝 기록은 계속).`;
      try { this.ui?.say?.('GUARD', t); } catch { /* 말만 */ }
      try { tgSend(`🛡 ${t}`, `tl:${p}:${now}`, this.cfg); } catch { /* 알림만 */ }
    }
    if (out.length) tlSave(v);
    return out;
  },
  // ② 짝 줄 넣기
  tlPair(it) { try { const v = tlLoad(); v.bq.push({ id: `${it.lane}:${it.m}:${it.at}:${Math.random().toString(36).slice(2, 6)}`, ...it }); tlSave(v); return true; } catch { return false; } },
  // ② 신호 든 1분봉이 닫힐 때까지 (최대 60초 · 잠금 안 잡음) → 그 봉 종가 > 기준선? { ok, close } (봉을 못 받으면 지금 값으로)
  async tlBarClose(m, at, lv) {
    const b0 = Math.floor(at / 60e3) * 60e3, until = Math.min(b0 + 60e3 + TL.barLag, Date.now() + TL.waitMax), wait = until - Date.now();
    if (wait > 0) await new Promise(r => { const h = setTimeout(r, wait); h?.unref?.(); });
    let close = null;
    try { const bars = barsOf(await this.api.candles(m, 1, 5)); const b = bars.find(x => x.t === b0); if (b && Date.now() >= b0 + 60e3) close = b.c; } catch { close = null; }
    if (!(close > 0)) close = +this.prices?.[m] || null;
    return { ok: close > lv, close };
  },
};

// ── 고리 (엔진 본문·broker 안 바꿈 · 어떤 오류도 매매로 안 던짐) ─────────
// 프로토타입: tl 메서드 · 데스크 봉 고리 · exitWatch(틱마다) 뒤 10초 일 · 인스턴스 고리 걸기
export function tlInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__tlInst) return false;
  P.__tlInst = 1;
  Object.assign(P, tlMethods);
  const b0 = P.deskBarsChanged;
  if (typeof b0 === 'function') P.deskBarsChanged = function (m, u, now = Date.now(), ...a) {
    const out = b0.call(this, m, u, now, ...a);
    try { this.tlBars(m, u, now); } catch { /* 📐 그 코인만 */ }
    return out;
  };
  const x0 = P.exitWatch;
  if (typeof x0 === 'function') P.exitWatch = function (...a) {
    const out = x0.apply(this, a);
    try { tlArm(this); this.tlTickE(Date.now()).catch?.(() => {}); } catch { /* 매매 그대로 */ }
    return out;
  };
  return true;
}
// 인스턴스 고리 (다른 고리(🔒 poslock · 🎯 deskres)가 인스턴스에 먼저 걸려도 그 위에 감쌈 · 한 번만)
export function tlArm(eng) {
  if (!eng || eng.__tlArm) return false;
  try { const C = eng.constructor; if (C && C !== Object && typeof C.prototype?.tick === 'function') tlInstall(C); } catch { /* 메서드는 이미 */ }
  eng.__tlArm = 1;
  const M = k => (typeof eng[k] === 'function' ? eng[k] : tlMethods[k]); // 엔진에 없으면 이 모듈 것
  // ② 유진 돌파형 매수: 신호 든 1분봉 마감 확인
  const d0 = eng.deskTry;
  if (typeof d0 === 'function') eng.deskTry = async function (m, x, now = Date.now(), ...rest) {
    let md = 'off'; try { md = isBrk(x) && !x.re && !x.rty && !x.bc && lvOf(x) ? bcEff(this.cfg, tlLoad(), now) : 'off'; } catch { md = 'off'; }
    if (md === 'off') return d0.call(this, m, x, now, ...rest);
    const lv = lvOf(x), at = +x.at || now, fam = x.sk || x.su || (x.tk || []).find(t => BRK_TK.includes(t)) || '';
    const base = { lane: 'desk', m, at, lv, e0: +x.ask > 0 ? +x.ask : +x.entry, s: +x.stopPct, tg: +x.tg, fam };
    if (md === 'shadow') { M('tlPair').call(this, { ...base, live: 0 }); return d0.call(this, m, x, now, ...rest); }
    const W = (this.__bcWait ||= new Set()); if (W.has(m)) return { no: '✅ 같은 코인 마감 확인 중' };
    W.add(m);
    let r;
    try { r = await M('tlBarClose').call(this, m, at, lv); } catch { r = { ok: false, close: null }; } finally { W.delete(m); }
    const q = this.deskBook?.(m, Date.now()), t1 = Date.now(), name = x.name || nm(m);
    if (!r.ok || !(q?.ask > 0)) {
      M('tlPair').call(this, { ...base, live: 1, ok: 0, t1 });
      this.log?.(`✅ ${name}: 돌파 봉이 기준선(${lv}) 위로 마감 못 함 → 안 삼 (마감 확인)`);
      return { no: '✅ 돌파 봉 마감 확인 실패' };
    }
    // 🔧 v228.70 검사: 기다린 사이 값이 ±0.3% 넘게 움직였거나 · 📐 선 위로 1% 넘게 떴거나 · 지금 값으로 기대가 모자라면 안 삼 (늦은 돌파)
    const ev = Number.isFinite(+stepNeed(x)) ? a => { try { return stepEv({ ask: a, entry: x.entry, stopPct: x.ys?.a ? x.ys.s0 : x.stopPct, tg: x.tg, rt: x.rt, need: stepNeed(x), cap: x.cap > 0 ? x.cap : 1.2, prof: x.prof || null, rows: (this.deskL?.()?.rows || []).filter(z => z.m === m && !z.wd), evx: this.cfg?.deskEvLoose !== false, beR: DK.beR, pr: x.hp || null, keepTg: deskRtyOf(this.cfg) !== 'off' }).no || ''; } catch { return '기대 모름'; } } : null;
    const late = bcLateNo(x, q.ask, lv, ev);
    if (late) {
      M('tlPair').call(this, { ...base, live: 1, ok: 0, t1, why: late });
      this.log?.(`✅ ${name}: 마감 확인 뒤 ${late} → 안 삼 (늦음)`);
      return { no: `✅ 마감 확인 뒤 ${late}` };
    }
    M('tlPair').call(this, { ...base, live: 1, ok: 1, e1: q.ask, t1 });
    const sp = (q.ask - q.bid) / ((q.ask + q.bid) / 2) * 100;
    // ask 는 신호 때 값 그대로 (데스크의 ±0.3% 움직임 검사가 신호 값과 비교) · 지정가·마지막 값만 지금 값
    return d0.call(this, m, { ...x, bc: 1, entry: x.mkt ? q.ask : q.bid, last: +this.prices?.[m] || q.ask, sp: r2(sp), why: `${x.why} · ✅ 1분봉 마감 확인` }, t1, ...rest);
  };
  // ② ⚡ 빠른 돌파: 기다리는 동안 15초 감시(엔진 틱)를 막지 않게 뒤에서 기다렸다가 원래 길로
  const f0 = eng.fastBuy;
  if (typeof f0 === 'function') eng.fastBuy = async function (c, e, now = Date.now(), ...rest) {
    let md = 'off'; try { md = e?.bc ? 'off' : bcEff(this.cfg, tlLoad(), now); } catch { md = 'off'; }
    if (md === 'off' || !c?.m || !(+c.hi > 0)) return f0.call(this, c, e, now, ...rest);
    const base = { lane: 'fast', m: c.m, at: +e.at || now, lv: +c.hi, e0: +e.px, s: +e.stopPct, tg: +e.targetPct, fam: 'fast' };
    if (md === 'shadow') { M('tlPair').call(this, { ...base, live: 0 }); return f0.call(this, c, e, now, ...rest); }
    const W = (this.__bcWait ||= new Set()); if (W.has(c.m)) return null;
    W.add(c.m);
    (async () => {
      let r; try { r = await M('tlBarClose').call(this, c.m, base.at, base.lv); } catch { r = { ok: false }; } finally { W.delete(c.m); }
      const t1 = Date.now(), name = this.names?.[c.m] || nm(c.m);
      let ask = null; if (r.ok) { try { ask = +(await this.api.orderbook([c.m]))?.[0]?.orderbook_units?.[0]?.ask_price || null; } catch { ask = null; } if (!(ask > 0)) ask = r.close; }
      if (!r.ok || !(ask > 0)) { M('tlPair').call(this, { ...base, live: 1, ok: 0, t1 }); this.log?.(`✅ ⚡ ${name}: 돌파 봉이 박스 위로 마감 못 함 → 안 삼 (마감 확인)`); return; }
      if (!fastBand(ask, base.lv)) { M('tlPair').call(this, { ...base, live: 1, ok: 0, t1, why: '늦음' }); this.log?.(`✅ ⚡ ${name}: 마감 확인 뒤 매도호가가 박스 위 띠(+0.1~0.6%) 밖 → 안 삼 (늦음)`); return; } // 🔧 v228.70 검사: 손절 폭은 박스 근처 값 기준 계획
      M('tlPair').call(this, { ...base, live: 1, ok: 1, e1: ask, t1 });
      try { await f0.call(this, c, { ...e, px: ask, bc: 1 }, t1, ...rest); } catch { /* 빠른 길이 스스로 말함 */ }
    })().catch(() => {});
    return null;
  };
  // ③ 판 때: 남은 몫이 추세선으로 팔렸으면(실전) · 선이 깨졌는데 안 팔았으면(그림자) 짝 줄 · 일지 꼬리표 xt 'tl'
  const w0 = eng.wallClose;
  eng.wallClose = function (pos, trade, ...a) {
    try { tlRunClose(this, pos, trade); } catch { /* 채점 줄만 */ }
    return typeof w0 === 'function' ? w0.call(this, pos, trade, ...a) : undefined;
  };
  return true;
}
// ③ 판 때 짝 줄 (순수에 가까움 · 엔진은 cfg 만 씀)
export function tlRunClose(eng, pos, trade, now = Date.now()) {
  const tr = pos?.tlr; if (!tr || !trade || !(pos.entry > 0) || !(+trade.exit > 0) || trade.why === 'partial' || tr.done) return null;
  const cfg = eng?.cfg || {}, e = +pos.entry, x = +trade.exit;
  if (tr.hx && trade.why === 'trailstop') {
    tr.done = 1; trade.ai = { ...(trade.ai || {}), xt: 'tl' }; // 🧑‍⚖ 판 이유 꼬리표 (추세선)
    const lim = pos.scalp ? +pos.maxMin || 60 : +pos.tp3?.maxMin || (cfg.timeStopMin > 0 ? +cfg.timeStopMin : 0), o = +pos.openedAt || now, from = +tr.hxAt || now;
    const end = Math.min(lim > 0 ? o + lim * 60e3 : now + 60 * 60e3, from + 150 * 60e3);
    const it = { pid: String(pos.id || ''), m: pos.market, e, x, q: +pos.qty || 0, c: now, from, end: Math.max(end, now), stop: +pos.stop, tg: +pos.target || 0,
      sn: plSnap({ ...pos, tlr: undefined }, +pos.stop), cf: { feePct: TL.fee, slippagePct: TL.slip, timeStopMin: +cfg.timeStopMin || 0, partialTakePct: +cfg.partialTakePct || 0 } };
    const v = tlLoad(); v.rq.push(it); tlSave(v);
    return it;
  }
  if (tr.sh && +tr.sh.px > 0) { // 그림자: 선이 깨진 봉 종가에 팔았다면 − 실제
    tr.done = 1;
    const tlx = +tr.sh.px * (1 - TL.slip / 100), row = { at: now, d0: kst(now), m: pos.market, pid: String(pos.id || ''), live: 0, d: r3((tlx - x) / e * 100), krw: Math.round((tlx - x) * (+pos.qty || 0)) };
    const v = tlLoad(); v.rr.push(row); tlSave(v);
    return row;
  }
  return null;
}
