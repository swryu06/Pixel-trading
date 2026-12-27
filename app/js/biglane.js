// 🐘 v186 큰 코인 4시간 길 (시완 SIM · 코드 · 그림자 AI 0원 · 그림자 → 증명 → 켬)
//  왜: 비트코인·이더리움 같은 큰 코인은 1시간에 보통 0.2~0.5% 움직이는데 왕복 비용이 약 0.18% → 1시간 스캘핑으론 남는 게 거의 없음
//   그래서 큰 코인만 따로 '4시간 들고 가기'를 그림자로 시험 → 증명된 뒤에만 회의로 보냄 (사는 건 늘 회의가 정함)
//  코인 (BIG_COINS 한 곳): BTC · ETH · XRP · SOL + 🐘 v190 DOGE · ADA · TRX · LINK · AVAX · BCH · SUI (11개 · 빗썸 유의 종목이면 그 코인은 쉼 · 빗썸에 없으면 6시간 쉼)
//   🐘 v190: 규칙(BIG_V)은 그대로라 예전 기록·증명도 그대로 · 직접 받기는 한 번에 최대 3개 코인 (나머지는 다음 틱 · 요청이 몰리지 않게)
//  신호 (정해 둔 규칙 · 기록에 맞춰 고르지 않음 · 코인마다 15분에 한 번만 봄):
//   ① 1시간봉 오름세: EMA20 > EMA50 이고 지금 값(마지막 봉 종가) > EMA20
//   ② 15분봉 눌렸다 돌아섬: 최근 8개 봉(지금 봉 빼고) 중 RSI14 < 45 가 있었고 지금 RSI14 ≥ 50
//      또는 바로 앞 봉 종가 < 그 봉 EMA20 이고 지금 종가 > EMA20 (EMA20 다시 위로)
//   ③ BTC 15분 급락 아님 (BTC_GUARD: 15분 −0.7% 이하면 안 봄)
//   🔧 v186 검사 (BIG_V 2): 닫힌 봉만 봄 (만들어지는 마지막 봉 빼고 '지금' = 마지막 닫힌 봉) · 같은 봉 묶음은 한 번만 · 반납 전 4시간을 못 채우는 신호는 기록만 (ok4 0 · 증명에 안 셈)
//   봉: 스캔이 이미 받은 1시간봉·15분봉 (20분 안 것) · 없으면 코인마다 30분에 한 번만 직접 받음 (1시간봉 120개 + 15분봉 100개 = 요청 2번 · 셈)
//  그림자 기록 'bigLog' (💽 큰 저장소): { at, m, px(그때 값), sp, sl(손절 %), tp(목표 %), be(본전 이동 %), bt(본전선 %=왕복 비용), atr(1시간 ATR %), w(신호), pv }
//   4시간 계획: 손절 = max(0.8%, 1.2 × 1시간 ATR%) · 목표 = max(1.2%, 1.8 × 1시간 ATR%) · +0.6% 넘으면 손절선을 본전(비용 포함)으로 · 240분이면 정리
//  채점 (245분 뒤 · 5분봉 한 번 · 5분마다 3건): 계획 그대로 되짚기 · 👻 보수적으로 (같은 봉에서 손절·목표 둘 다 닿으면 손절 먼저 · 들어간 봉은 손절만 · 본전 이동은 다음 봉부터)
//   net % = 총 % − 그 코인 실제 왕복 비용(수수료·미끄러짐 양쪽 · 호가 차이 · 실전 측정 미끄러짐) − 👻 유령 보정
//  묶음: 같은 코인 60분 안 신호는 한 묶음 (평균 하나)
//  증명 (📋 v176 더 사게 하는 장치 · fam · 칸 1): 닫힌 한국 날짜 · 날짜 평균 · 8일↑ · 묶음 20개↑ · 평균 > 0 · 날짜 t ≥ riskCrit(B, barCrit, 1) (켜진 동안은 켤 때 K)
//   · 날짜 순 앞·뒤 절반 모두 + · 새 날짜로 2번 연속 → 켬 · 💽 큰 저장소를 못 연 동안(bigHold)은 날짜를 안 닫음
//   켠 뒤: 처음 5일은 크기 ×0.5 (찔끔 바닥도 ×0.5) → 평균 + 면 보통 · 처음 20일 시험 기간(probFail) · 증명이 풀려도 닫음 · 닫으면 그 뒤 날짜로만 다시 (cut) · ⚙ 끔도 cut 남김
//  켜지면 (⚙ 자동 · ⚡스캘핑): 새 신호 코인을 바로 회의 (📰·🧩 처럼) · 회의는 그대로 (토론·도현·다인·승우·리스크 팀) + 후보에 한 줄 '🐘 큰 코인 4시간 길 (증명됨): 4시간 보유 계획'
//   산 것만 4시간 계획(손절·목표·본전·240분)으로 팖 · 다른 보유는 그대로 · ✖ ×1.5 · 대기 작전 없음 · 다른 길로 이미 들어온 후보면 아무것도 안 더함
//   회의 중에 꺼지면 안 삼 (gateGone) · 🪟 보기만 창은 기록도 회의도 안 함
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, room, storeIssue, roWatch } from './store.js';
import { dayT, kstDay, barCrit, BAR } from './scorebar.js';
import { riskCrit, heldCrit, famK, probFail, FAM } from './famcrit.js';
import { normCandles } from './ta.js';
import { barStart } from './upgate.js';
import { kstTo } from './entry.js';
import { roundTripPct } from './risk.js';
import { costBias } from './autopsy.js';
import * as J from './journal.js';

export const BIG_COINS = Object.freeze(['KRW-BTC', 'KRW-ETH', 'KRW-XRP', 'KRW-SOL', 'KRW-DOGE', 'KRW-ADA', 'KRW-TRX', 'KRW-LINK', 'KRW-AVAX', 'KRW-BCH', 'KRW-SUI']); // 🐘 v190 11개
export const BIG_V = 2; // 신호 규칙 버전 (아래 숫자를 바꾸면 올림 · 바뀌면 증명을 처음부터) · 🔧 v186 검사: 2 = 닫힌 봉만 · 4시간 다 들고 갈 수 있던 신호만 증명
export const BIG = Object.freeze({
  everyMin: 15, freshMin: 20, fetchMin: 30, n60: 120, n15: 100, pxMin: 3, fetchPer: 3, missH: 6,  // 보기 · 봉 (🐘 v190 fetchPer: 한 번에 직접 받는 코인 수 · missH: 빗썸에 없는 코인 쉼)
  e1: 20, e2: 50, rsiN: 14, rsiLo: 45, rsiUp: 50, look: 8, btcDrop: -0.7,                        // 신호
  stopMin: 0.8, stopAtr: 1.2, tgtMin: 1.2, tgtAtr: 1.8, be: 0.6, holdMin: 240, atrN: 14,         // 4시간 계획
  scoreMin: 245, scoreMaxMin: 7 * 24 * 60, perScore: 3, scoreEveryMin: 5, n5: 60,                    // 채점
  clusterMin: 60, minDays: 8, minN: 20, looks: 2, stageDays: 5, stageX: 0.5, hist: 30,           // 증명
  meetCoolMin: 60, meetFresh: 5, everyProofMin: 10,                                               // 회의
});
export const BIG_MODES = ['auto', 'shadow', 'off'];
export const bigMode = cfg => (BIG_MODES.includes(cfg?.bigLane) ? cfg.bigLane : 'auto');
export const LOG_KEY = 'bigLog', STATE_KEY = 'bigState';
export const BIG_NOTE = '🐘 큰 코인 4시간 길 (증명됨): 4시간 보유 계획';
const keepN = () => room(1000, 5000);
const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// ── ① 지표 (순수) ────────────────────────────────────────────────────────
// EMA: 첫 n 개 단순 평균에서 시작 → 봉마다 값 (앞 n−1 개는 null)
export function emaSeries(xs, n) {
  const out = new Array(xs.length).fill(null);
  if (xs.length < n) return out;
  let e = mean(xs.slice(0, n)); out[n - 1] = e;
  const k = 2 / (n + 1);
  for (let i = n; i < xs.length; i++) { e = xs[i] * k + e * (1 - k); out[i] = e; }
  return out;
}
// RSI (와일더): 봉마다 값 (앞 n 개는 null)
export function rsiSeries(xs, n = BIG.rsiN) {
  const out = new Array(xs.length).fill(null);
  if (xs.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = xs[i] - xs[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  const rs = () => (l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l));
  out[n] = rs();
  for (let i = n + 1; i < xs.length; i++) { const d = xs[i] - xs[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; out[i] = rs(); }
  return out;
}
// ATR(14) % (단순 평균 · 마지막 n 개 봉)
export function atrPct(cs, n = BIG.atrN) {
  if (!cs || cs.length < n + 1) return null;
  let s = 0;
  for (let i = cs.length - n; i < cs.length; i++) { const pc = cs[i - 1].close; s += Math.max(cs[i].high - cs[i].low, Math.abs(cs[i].high - pc), Math.abs(cs[i].low - pc)); }
  const px = cs.at(-1).close;
  return px > 0 ? s / n / px * 100 : null;
}
// 4시간 계획 (순수): atr = 1시간 ATR % · rt = 왕복 비용 % (본전선)
export const bigPlan = (atr, rt = 0) => ({ sl: r2(Math.max(BIG.stopMin, BIG.stopAtr * (fin(atr) ? atr : 0))), tp: r2(Math.max(BIG.tgtMin, BIG.tgtAtr * (fin(atr) ? atr : 0))), be: BIG.be, bt: r3(Math.max(0, fin(rt) ? rt : 0)), maxMin: BIG.holdMin });

// ── ② 신호 (순수) ────────────────────────────────────────────────────────
// c60 · c15: 봉 배열 (오래된 것 → 최근 · 마지막 = 지금 봉) · btc15: BTC 15분 % (null = 모름 → 막지 않음)
//  → { ok, why: 'rsi'|'ema'|'', trend, atr, rsi, rsiMin, ... } (봉이 모자라면 ok false · why 'short')
export function bigSignal(c60, c15, btc15 = null) {
  if (!Array.isArray(c60) || !Array.isArray(c15) || c60.length < BIG.e2 + 1 || c15.length < Math.max(BIG.e1, BIG.rsiN) + BIG.look + 2) return { ok: false, why: 'short' };
  const cl60 = c60.map(b => b.close), e20 = emaSeries(cl60, BIG.e1).at(-1), e50 = emaSeries(cl60, BIG.e2).at(-1), px60 = cl60.at(-1);
  const trend = e20 > e50 && px60 > e20;
  const cl15 = c15.map(b => b.close), rs = rsiSeries(cl15), em = emaSeries(cl15, BIG.e1), N = cl15.length;
  const prev = rs.slice(N - 1 - BIG.look, N - 1).filter(fin), rsiMin = prev.length ? Math.min(...prev) : null, rsi = rs[N - 1];
  const turnRsi = rsiMin != null && rsiMin < BIG.rsiLo && fin(rsi) && rsi >= BIG.rsiUp;
  const turnEma = fin(em[N - 2]) && fin(em[N - 1]) && cl15[N - 2] < em[N - 2] && cl15[N - 1] > em[N - 1];
  const dump = fin(btc15) && btc15 <= BIG.btcDrop;
  const atr = atrPct(c60);
  const why = turnRsi ? 'rsi' : turnEma ? 'ema' : '';
  return { ok: trend && !!why && !dump && fin(atr), why, trend, dump, atr: r3(atr), rsi: r2(rsi), rsiMin: r2(rsiMin), e20: e20, e50: e50 };
}

// ── ③ 봉 캐시 (스캔이 받은 봉 · market.js 가 넣음 · 요청 0) ───────────────
const BARS = new Map();
let WARN = { at: 0, set: new Set() };
export function bigSeen(m, c15, c60, now = Date.now()) { if (BIG_COINS.includes(m) && Array.isArray(c15) && Array.isArray(c60)) BARS.set(m, { at: now, c15, c60 }); }
export function bigWarnSeen(set, now = Date.now()) { WARN = { at: now, set: new Set(set || []) }; }
export const bigBarsOf = m => BARS.get(m) || null;
export const bigWarned = (m, now = Date.now()) => (now - WARN.at < 6 * 3600e3 ? WARN.set.has(m) : false);
export function _resetBigCache() { BARS.clear(); BW_MEMO.clear(); WARN = { at: 0, set: new Set() }; }

// ── ④ 그림자 기록 · 채점 (순수) ───────────────────────────────────────────
export const bigLog = () => { const l = load(LOG_KEY, []); return Array.isArray(l) ? l.filter(e => e && fin(e.at) && typeof e.m === 'string') : []; };
export function logBig(es) { const l = [...bigLog(), ...es].slice(-keepN()); save(LOG_KEY, l); return l; }
export function bigMark(at, m, o) { const l = bigLog(), e = l.find(x => x.at === at && x.m === m); if (!e) return false; Object.assign(e, o); save(LOG_KEY, l); return true; }
export const bigDue = (now = Date.now(), l = bigLog()) => l.filter(e => e.net == null && !e.x && now - e.at >= BIG.scoreMin * 60e3 && now - e.at <= BIG.scoreMaxMin * 60e3);
// 되짚기: e { at, px, sl, tp, be, bt } · bars 5분봉 (normCandles) · rt 왕복 비용 % · bias 👻 보정
//  들어간 봉(시작 ≤ at): 손절만 봄 (목표·본전 이동은 그 봉에서 들어가기 전 값일 수 있어 안 셈)
//  다음 봉부터: 시가가 손절선 아래면 시가에 · 저가 ≤ 손절선이면 손절 먼저 · 고가 ≥ 목표면 목표 · 고가 ≥ +be% 면 다음 봉부터 손절선 = 본전(+bt%)
//  240분이 지나면 마지막 봉 종가 · 봉이 240분을 다 못 채우면 null (나중에 다시)
export function replay4h(e, bars, rt, bias = 0, hold = BIG.holdMin) {
  if (!(e?.px > 0) || !Array.isArray(bars)) return null;
  const end = e.at + hold * 60e3, step = 5 * 60e3;
  const bs = bars.filter(b => fin(barStart(b)) && barStart(b) + step > e.at && barStart(b) < end).sort((a, b) => barStart(a) - barStart(b));
  if (!bs.length || barStart(bs[0]) > e.at + 2 * step || barStart(bs.at(-1)) + step < end) return null;
  const sl = fin(e.sl) ? e.sl : BIG.stopMin, tp = fin(e.tp) ? e.tp : BIG.tgtMin, be = fin(e.be) ? e.be : BIG.be, bt = fin(e.bt) ? e.bt : 0;
  let stop = e.px * (1 - sl / 100), moved = false, px = null, xw = 'tm';
  const tgt = e.px * (1 + tp / 100), trig = e.px * (1 + be / 100), beStop = e.px * (1 + bt / 100);
  for (const b of bs) {
    const first = barStart(b) <= e.at;
    if (!first && b.open <= stop) { px = b.open; xw = moved ? 'b' : 's'; break; }
    if (b.low <= stop) { px = stop; xw = moved ? 'b' : 's'; break; }
    if (!first && b.high >= tgt) { px = tgt; xw = 't'; break; }
    if (!first && !moved && b.high >= trig && beStop > stop) { stop = beStop; moved = true; }
  }
  if (px == null) px = bs.at(-1).close;
  const gross = (px / e.px - 1) * 100;
  return { net: r3(gross - (fin(rt) ? rt : 0) - (fin(bias) ? bias : 0)), g: r3(gross), xw };
}
// 묶음: 같은 코인 · 그 코인 앞 신호와 60분 안이면 한 묶음 (이어지면 계속 · 🔧 v186 검사: 한국 날짜는 안 넘음 → 닫힌 날짜 값이 다음 날 채점으로 안 바뀜) → [{ t0, m, n, x(평균 net) }] 시각 순 (채점된 줄만)
export function bigClusters(log = [], filt = null) {
  const open = {}, out = [];
  for (const e of [...(log || [])].filter(x => fin(x?.net) && fin(x.at) && (!filt || filt(x))).sort((a, b) => a.at - b.at)) {
    const c = open[e.m];
    if (c && e.at - c.t < BIG.clusterMin * 60e3 && kstDay(e.at) === kstDay(c.t0)) { c.xs.push(e.net); c.t = e.at; } else out.push(open[e.m] = { t0: e.at, t: e.at, m: e.m, xs: [e.net] });
  }
  return out.map(c => ({ t0: c.t0, m: c.m, n: c.xs.length, x: mean(c.xs) }));
}
// 닫힌 날짜 (한국 날짜 · 오늘 전 · 그날 신호가 다 채점됐거나 못 함): 앞에서부터 채점 대기가 있는 날에서 멈춤
//  → [{ d, xs: [묶음 x] }] 날짜 순 (묶음 없는 날은 빠짐)
export function bigDays(log = [], now = Date.now(), pv = null) {
  const L = (log || []).filter(e => fin(e?.at) && (pv == null || e.pv === pv) && e.ok4 !== 0), today = kstDay(now); // 🔧 v186 검사: 반납 전에 4시간을 다 못 채우는 신호(ok4 0)는 실제로 못 사니 증명에서 뺌
  const ds = [...new Set(L.map(e => kstDay(e.at)))].filter(d => d < today).sort(), ok = [];
  for (const d of ds) { if (L.some(e => kstDay(e.at) === d && e.net == null && !e.x)) break; ok.push(d); }
  const set = new Set(ok), by = new Map();
  for (const c of bigClusters(L)) { const d = kstDay(c.t0); if (!set.has(d)) continue; if (!by.has(d)) by.set(d, []); by.get(d).push(c.x); }
  return ok.filter(d => by.has(d)).map(d => ({ d, xs: by.get(d) }));
}

// ── ⑤ 증명 (순수) ────────────────────────────────────────────────────────
export const bigCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, barCrit, 1) : heldCrit(B, barCrit, 1, held));
// days: bigDays · from: 이 날 뒤만 (cut) · held: 열린 동안 켤 때 K
export function bigProof(days, from = null, held = undefined) {
  const R = (days || []).filter(x => x && typeof x.d === 'string' && Array.isArray(x.xs) && x.xs.length && (!from || x.d > from));
  const ds = R.map(x => mean(x.xs)), n = R.reduce((a, x) => a + x.xs.length, 0), all = R.flatMap(x => x.xs);
  const T = dayT(ds), crit = r2(bigCrit(T.B, held)), h = Math.floor(T.B / 2), h1 = T.B >= 2 ? mean(ds.slice(0, h)) : null, h2 = T.B >= 2 ? mean(ds.slice(h)) : null;
  const win = all.length ? rnd(all.filter(x => x > 0).length / all.length * 100, 1) : null, enough = T.B >= BIG.minDays && n >= BIG.minN;
  return { D: R.length, B: T.B, n, mean: r3(T.m), pm: r3(mean(all)), t: r2(T.t), crit, h1: r3(h1), h2: r3(h2), win, enough, ok: enough && T.m > 0 && T.t != null && T.t >= crit && h1 > 0 && h2 > 0 };
}
// ⚙ 그림자에서 열린 것을 자동으로 바꾸면 그날부터 시험 기간 (×0.5 · 5일 다시)
export function bigSync(s, mode, ld) {
  if (!s?.open) return false;
  if (mode === 'auto' && s.mode !== 'auto') { Object.assign(s, { mode: 'auto', full: false, ...(ld ? { from: ld } : {}) }); return true; }
  if (mode !== 'auto' && s.mode !== mode) { s.mode = mode; return true; }
  return false;
}
// 하루 한 번 (새 닫힌 날짜가 생기면): 2번 연속 → 열림 · 닫으면 cut 뒤 날짜로만 다시 (cnbonus cnbStep 과 같은 모양)
export function bigStep(s0, days, now = Date.now(), mode = 'auto') {
  const s = { open: false, full: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = days?.length ? days.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  bigSync(s, mode, ld);
  const T = bigProof(days, s.cut || null, s.open ? (s.k ?? null) : undefined);
  s.look = { day: kstDay(now), D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, h1: T.h1, h2: T.h2, win: T.win, ok: !!T.ok };
  let change = null;
  if (!s.open) {
    s.up = T.ok ? Math.min(BIG.looks, (s.up || 0) + 1) : 0;
    if (s.up >= BIG.looks && refOk('big', refDay(T), { ko: '🐘 큰 코인 4시간', now })) change = { kind: 'open', D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit };
  } else {
    const after = (days || []).filter(x => (!s.from || x.d > s.from) && x.xs?.length);
    const A = bigProof(after, null, s.k ?? null), W = bigProof(after.slice(0, FAM.probMax), null, s.k ?? null); // 📋 시험 기간: 켠 뒤 처음 20일 (신호가 있던 날만)
    s.look.aB = A.D; s.look.aM = A.mean; s.look.pB = W.D; s.look.pM = W.mean;
    if (!T.ok) change = { kind: 'close', why: 'proof', D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit };
    else if (!s.full && A.D >= BIG.stageDays) change = A.mean != null && A.mean > 0 ? { kind: 'full', D: A.D, n: A.n, m: A.mean } : { kind: 'close', why: 'probation', D: A.D, n: A.n, m: A.mean };
    else if (s.full && probFail(W.D, W.mean)) change = { kind: 'close', why: 'probation', D: W.D, n: W.n, m: W.mean };
  }
  if (change?.kind === 'open') Object.assign(s, { open: true, full: false, up: 0, from: ld, at: now, mode, k: famK() }); // 📋 열 때 K 고정
  else if (change?.kind === 'close') Object.assign(s, { open: false, full: false, up: 0, from: ld, cut: ld, at: now, k: null });
  else if (change?.kind === 'full') s.full = true;
  return { s, change };
}
export const bigSizeOf = s => (s?.open && !s.full ? BIG.stageX : 1);
// 반납(정리)까지 남은 분: 🐘 4시간 계획을 다 채울 수 있나 (bigEarly · bigWatch 같은 셈)
export const bigLeft = (ph, cfg) => (fin(ph?.minutesLeft) ? ph.minutesLeft - (cfg?.schedule?.flattenMin || 0) : Infinity);
// 닫힌 봉만 (at = 봉을 받은 때 · unit 분): 아직 만들어지는 마지막 봉은 뺌
export const closedBars = (cs, unit, at) => (cs || []).filter(b => fin(barStart(b)) && barStart(b) + unit * 60e3 <= at);
export const liveOpen = (mode, g) => mode === 'auto' && g?.open === true && g.mode === 'auto';

// ── ⑥ 저장 · 증명 틱 ─────────────────────────────────────────────────────
export const bigState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 10분마다: 닫힌 날짜로 증명 (하루 한 번 바뀜) → { changes } | null
export function bigProofTick(cfg, now = Date.now(), { log = null } = {}) {
  const mode = bigMode(cfg), st = bigState();
  if (mode === 'off') { if (st.g?.open || st.g?.up) { st.g = st.g?.cut ? { cut: st.g.cut } : {}; save(STATE_KEY, st); } return null; } // ⚙ 끔 → 열림·증명 지움 (cut 은 남김)
  if (!log && (storeIssue.bigHold || storeIssue.bad?.[LOG_KEY])) return null; // 💽 큰 저장소를 못 연 동안·🪟 보기만 창은 날짜를 안 닫음
  const L = log || bigLog(), days = bigDays(L, now, BIG_V);
  let changed = false;
  if (st.g?.open && bigSync(st.g, mode, st.g.seen || null)) changed = true;
  if (st.pv !== BIG_V) { if (st.pv != null) st.g = st.g?.cut ? { cut: st.g.cut } : {}; st.pv = BIG_V; changed = true; } // 규칙이 바뀌면 증명을 처음부터 (cut 은 남김)
  const { s, change } = bigStep(st.g, days, now, mode);
  const changes = [];
  if (s.seen !== st.g?.seen || change) { st.g = s; changed = true; }
  if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: kstDay(now), ...change, mode }, ...(st.hist || [])].slice(0, BIG.hist); }
  if (changed) save(STATE_KEY, st);
  return { changes };
}

// ── ⑦ 회의 고르기 (순수) ─────────────────────────────────────────────────
//  q: [{ at, m, plan }] · 신선(5분)한 것만 · 같은 코인 60분 · 보유·유의·막힌 코인 빼고 · 4시간 계획을 다 못 채우면(반납까지 남은 분) 빼고
export function bigQPick(q, { now = Date.now(), cool = {}, held = new Set(), warn = new Set(), blockOf = () => '', left = Infinity } = {}) {
  const live = (q || []).filter(e => now - e.at <= BIG.meetFresh * 60e3 && e.at <= now + 60e3);
  if (!(left >= BIG.holdMin)) return { pick: null, q: live, why: 'time' };
  const i = live.findIndex(e => !held.has(e.m) && !warn.has(e.m) && !(now - (cool[e.m] || 0) < BIG.meetCoolMin * 60e3) && !blockOf(e.m));
  return i < 0 ? { pick: null, q: live } : { pick: live[i], q: live.filter((_, j) => j !== i) };
}
// 회의에서 산 후보가 🐘 길 몫인가 (순수): 다른 길(🎯 · 🏆 · 🤝 · 🌫 · 🎲 · 🔍 구조 · ⭐ 추가 · 맛보기 · 가진 코인)로 들어왔으면 아무것도 안 더함
export function bigOwns(res, focus = [], via = '', held = false) {
  if (!res || via !== 'big' || held) return null;
  const fo = (focus || []).find(f => f?.big && f.market === res.market);
  if (!fo) return null;
  if (res.od && res.og === 0) return null; // 🗣 v188 옛 관문이면 토론 안 갔을 후보: 보통 크기 ×1 (시험 크기·4시간 계획 안 붙음)
  if (res.evIn || res.cbIn || res.pkIn || res.gray || res.lr || res.extra || res.sizeX || res.forceProbe || res.via === 'rescue' || res.pick?.via === 'rescue' || (res.via && res.via !== 'big')) return null;
  return fo.big;
}
// 크기: 4시간 손절이 스캘핑 손절 한도(1.2%)보다 넓으면 같은 손실 한도가 되게 금액을 줄임 → { krw, stopPct, targetPct, maxLossKRW }
export function bigSize(sz, plan, rt, price = 0) {
  const k = (sz.stopPct + rt) / (plan.sl + rt), krw = Math.floor(sz.krw * Math.min(1, k > 0 ? k : 1));
  return { krw, stopPct: plan.sl, targetPct: plan.tp, maxLossKRW: Math.round(krw * (plan.sl + rt) / 100), ...(price > 0 ? { stop: price * (1 - plan.sl / 100), target: price * (1 + plan.tp / 100) } : {}) }; // 🔧 v186 검사: 승인 카드 손절·목표 값도 4시간 계획으로
}

// ── ⑧ 글 · 카드 ──────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const pc = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const scl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
export function bigText(c) {
  const sh = c.mode && c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : '';
  if (c.kind === 'open') return `🐘 큰 코인 4시간 길 켬${sh}: ${c.B}일간 묶음 ${c.n}개 평균 ${pc(c.m)} (비용 뺌 · t ${sgn(c.t)} ≥ ${c.crit}) → 큰 코인 신호를 회의로 보내요. 처음 ${BIG.stageDays}일은 크기 ×${BIG.stageX}`;
  if (c.kind === 'full') return `🐘 큰 코인 4시간 길 시험 기간 끝: 켠 뒤 ${c.D}일 평균 ${pc(c.m)} → 보통 크기`;
  return `🐘 큰 코인 4시간 길 끔${sh}: ${c.why === 'probation' ? `켠 뒤 ${c.D}일 평균 ${pc(c.m)} (+ 가 아님)` : `증명 풀림 (${c.B ?? '—'}일 · 평균 ${pc(c.m)} · t ${sgn(c.t)} / ${c.crit})`} → 기록만 (그 뒤 날짜로만 다시)`;
}
export function bigStats(log = bigLog(), now = Date.now()) {
  const sc = log.filter(e => fin(e.net)), today = kstDay(now), by = {};
  for (const m of BIG_COINS) { const xs = log.filter(e => e.m === m), s = xs.filter(e => fin(e.net)); by[m] = { n: xs.length, sc: s.length, win: s.length ? Math.round(s.filter(e => e.net > 0).length / s.length * 100) : null, net: s.length ? r2(mean(s.map(e => e.net))) : null }; }
  return { n: log.length, today: log.filter(e => kstDay(e.at) === today).length, sc: sc.length, wait: log.filter(e => e.net == null && !e.x).length, x: log.filter(e => e.net == null && e.x).length, net: sc.length ? r2(mean(sc.map(e => e.net))) : null, win: sc.length ? Math.round(sc.filter(e => e.net > 0).length / sc.length * 100) : null, by };
}
export function bigStateKo(cfg, g = bigState().g) {
  const mode = bigMode(cfg);
  if (mode === 'off') return '⚙ 끔';
  if (g?.open) return mode === 'auto' ? `✓ 켜짐${g.full ? '' : ' · 시험 기간'}` : '✓ 증명됨 · 그림자만(⚙)';
  return '👻 그림자';
}
export function bigKit(cfg = {}, now = Date.now()) {
  if (bigMode(cfg) === 'off') return ['⚙ 끔', ''];
  const s = bigStats(bigLog(), now), l = bigState().g?.look || {};
  return [bigStateKo(cfg), `오늘 신호 ${s.today}건${s.sc ? ` · 채점 ${s.sc}건 ${pc(s.net)} (날짜 ${l.B ?? 0}/${BIG.minDays} · 묶음 ${l.n ?? 0}/${BIG.minN} · t ${l.t ?? '—'}/${l.crit ?? '—'})` : ''}`];
}
export function bigCard({ cfg = {}, log = bigLog(), names = {}, now = Date.now(), req = null } = {}) {
  const mode = bigMode(cfg), g = bigState().g || {}, l = g.look || {}, s = bigStats(log, now);
  const state = mode === 'off' ? '⚙ 꺼짐: 기록·채점 모두 쉼'
    : g.open ? (mode === 'auto' ? `✓ 증명됨: 큰 코인 신호가 오면 바로 회의 (사는 건 회의가 정해요 · 산 것만 4시간 계획으로 팖${g.full ? '' : ` · 처음 ${BIG.stageDays}일은 크기 ×${BIG.stageX}`})` : '✓ 증명됐지만 ⚙ 그림자만: 회의는 안 열어요')
      : '기록만 (그림자): 증명 전엔 아무것도 사지 않아요';
  const tOk = l.t != null && l.crit != null && l.t >= l.crit;
  const grid = `<div class="grid3"><div><span>채점된 신호</span><b class="${scl(s.net)}">${pc(s.net)}</b><span>${s.sc}건 · 승률 ${s.win ?? '—'}%</span></div><div><span>날짜 · 묶음</span><b>${l.B ?? 0}일 · ${l.n ?? 0}개</b><span>${BIG.minDays}일 · ${BIG.minN}개부터 판단</span></div><div><span>t (기준)</span><b class="${tOk ? 'up' : ''}">${l.t ?? '—'}</b><span>기준 ${l.crit ?? '—'} · 앞 ${pc(l.h1)} · 뒤 ${pc(l.h2)}</span></div></div>`;
  const rows = BIG_COINS.map(m => { const b = s.by[m]; return `<tr><td>${esc(names[m] || m.slice(4))}</td><td>${b.n}건</td><td>${b.sc ? `${b.win}%` : '—'}</td><td class="${scl(b.net)}">${b.sc ? pc(b.net) : '채점 전'}</td></tr>`; }).join('');
  const tb = `<table class="sb"><tr><th>코인</th><th>신호</th><th>승률</th><th>평균 (비용 뺌)</th></tr>${rows}</table>`;
  const looks = g.open ? '' : ` · 연속 통과 ${g.up || 0}/${BIG.looks}${g.cut ? ` · ${g.cut} 뒤 날짜로 다시 증명` : ''}`;
  const why = `왜: 큰 코인은 천천히 움직여서 1시간 스캘핑으론 비용(왕복 약 ${rnd(roundTripPct({ feePct: cfg.feePct ?? 0.04, slippagePct: cfg.slippagePct ?? 0.05 }), 2)}%)을 넘기 어려워요. 그래서 4시간 들고 가기를 기록으로 먼저 시험해요 (손절 −${BIG.stopMin}%↑ · 목표 +${BIG.tgtMin}%↑ · +${BIG.be}% 넘으면 본전 · ${BIG.holdMin}분 정리). 증명 전엔 아무것도 안 사요. BTC·ETH 는 조건이 까다로워 신호가 드물 수 있어요. 코인 ${BIG_COINS.length}개 (빗썸에 없는 코인은 건너뜀).`;
  return grid + tb + `<p class="note">${esc(state)}<br>${esc(why)}<br>오늘 신호 ${s.today}건 · 전체 ${s.n}건 (채점 대기 ${s.wait}건${s.x ? ` · 못 채점 ${s.x}건` : ''})${looks}${req ? ` · 최근 1시간 빗썸 요청 ${req}번` : ''}</p>`;
}

// ── ⑨ 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 ──
const reqKeep = (o, now) => (o || []).filter(t => now - t < 3600e3);
export const methods = {
  // 틱마다 부름 (기다리지 않음 · 한 번에 하나): 코인마다 15분 신호 → 기록 (켜졌으면 회의 줄) · 5분마다 채점 · 10분마다 증명
  async bigTick(now = Date.now()) {
    if (this.bigBusy) return null;
    this.bigBusy = true;
    try {
      if (roWatch() || this.roOn || this.down) return null;
      const mode = bigMode(this.cfg), was = this.bigLastMode; this.bigLastMode = mode;
      if (mode === 'off') { // 🔧 v186 검사: ⚙ 끔 → 열림·증명 지움 (cut 은 남김) · 다시 자동으로 바꾸면 새로 2번 증명
        if (was !== 'off' || now - (this.bigOffAt || 0) >= 60e3) { this.bigOffAt = now; try { bigProofTick(this.cfg, now); } catch { /* 예전대로 */ } try { this.dcaProofNow?.(now); } catch { /* 🐘 v187 */ } this.bigQ = []; }
        return null;
      }
      if (now - (this.bigProofAt || 0) >= BIG.everyProofMin * 60e3) { this.bigProofAt = now; this.bigProofNow(now); }
      if (now - (this.bigScAt || 0) >= BIG.scoreEveryMin * 60e3) { this.bigScAt = now; await this.bigScore(now).catch(() => {}); }
      if (this.ph().phase === 'trade') await this.bigWatch(now).catch(() => {});
      return true;
    } finally { this.bigBusy = false; }
  },
  bigProofNow(now = Date.now()) {
    let r = null;
    try { r = bigProofTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = bigText(c); if (c.mode === 'auto') this.ui.say('SIM', t); else this.log(t, 'SIM'); if (c.kind === 'close') this.bigQ = []; }
    try { this.dcaProofNow?.(now); } catch { /* 🐘 v187 나눠 사기 증명 (실패해도 매매 그대로) */ }
    return r;
  },
  // 요청 세기 (최근 1시간 · 화면용)
  bigReq(n = 1, now = Date.now()) { this.bigReqs = reqKeep(this.bigReqs, now); for (let i = 0; i < n; i++) this.bigReqs.push(now); return this.bigReqs.length; },
  bigReqN(now = Date.now()) { return reqKeep(this.bigReqs, now).length; },
  // 코인마다 15분에 한 번: 봉(스캔 것 · 없으면 30분에 한 번 직접) → 신호 → 기록
  async bigWatch(now = Date.now()) {
    const seen = (this.bigSeenAt ||= {}), got = (this.bigGotAt ||= {}), out = [];
    const st = bigState(), live = liveOpen(bigMode(this.cfg), st.g), evAt = (this.bigEvAt ||= {});
    const ok4 = bigLeft(this.ph(), this.cfg) >= BIG.holdMin ? 1 : 0; // 🔧 v186 검사: 실제로 4시간 다 들고 갈 수 있던 신호만 증명에 셈
    const miss = (this.bigMissAt ||= {});
    let fetched = 0; // 🐘 v190 이번 틱 직접 받은 코인 수 (최대 fetchPer · 나머지는 다음 틱)
    for (const m of BIG_COINS) {
      if (now - (seen[m] || 0) < BIG.everyMin * 60e3 || bigWarned(m, now)) continue;
      if (now - (miss[m] || 0) < BIG.missH * 3600e3) continue; // 🐘 v190 빗썸에 없는 코인 (빈 봉 · 없는 코인 오류) → 6시간 쉼
      let b = bigBarsOf(m);
      if (!b || now - b.at > BIG.freshMin * 60e3) {
        if (now - (got[m] || 0) < BIG.fetchMin * 60e3) continue; // 직접 받기는 30분에 한 번
        if (fetched >= BIG.fetchPer) continue; // 🐘 v190 한 틱에 몰리지 않게
        got[m] = now; fetched++; this.bigReq(2, now);
        try {
          const c60 = normCandles(await this.api.candles(m, 60, BIG.n60));
          if (!c60.length) { miss[m] = now; continue; } // 🐘 v190 빗썸에 없음 → 15분봉은 안 받음
          const c15 = normCandles(await this.api.candles(m, 15, BIG.n15));
          bigSeen(m, c15, c60, now); b = bigBarsOf(m);
        } catch (e) { if (e?.kind === 'api' && (e.status === 400 || e.status === 404)) miss[m] = now; continue; } // 🐘 v190 없는 코인 (빗썸 400·404)
      }
      if (evAt[m] === b.at) continue; // 🔧 v186 검사: 같은 봉 묶음을 두 번 보지 않음 (새 스캔 봉이 오면 바로 봄)
      seen[m] = now; evAt[m] = b.at;
      const btc = this.btc15?.(now), bb = bigBarsOf('KRW-BTC'), bc = bb ? closedBars(bb.c15, 15, bb.at) : [], btc15 = fin(btc) ? btc : bc.length >= 2 ? (bc.at(-1).close / bc.at(-2).close - 1) * 100 : null;
      const c60c = closedBars(b.c60, 60, b.at), sg = bigSignal(c60c, closedBars(b.c15, 15, b.at), btc15); // 🔧 v186 검사: 닫힌 봉만 (나중에 봉으로 다시 맞춰 볼 수 있게)
      if (!sg.ok) continue;
      const pp = this.polls?.at?.(-1), pxP = pp && now - pp.at <= BIG.pxMin * 60e3 ? +pp.px?.[m] : NaN;
      let px = pxP > 0 ? pxP : now - b.at <= 2 * 60e3 ? b.c15.at(-1).close : NaN;
      if (!(px > 0)) { try { this.bigReq(1, now); const r = await this.api.ticker([m]), t = Array.isArray(r) ? r[0] : null; px = +t?.trade_price; } catch { px = NaN; } }
      if (!(px > 0)) continue;
      const sv = this.wideSv && now - this.wideSv.at <= 10 * 60e3 ? this.wideSv : null, sp = fin(sv?.list?.find(x => x.m === m)?.sp) ? +sv.list.find(x => x.m === m).sp : 0;
      const rt = J.roundTrip(this.cfg, m, sp), plan = bigPlan(sg.atr, rt);
      const h60 = barStart(c60c.at(-1)), tr = fin(sg.e20) && fin(sg.e50) && fin(h60) ? { e20: +sg.e20.toPrecision(10), e50: +sg.e50.toPrecision(10), h60 } : {}; // 🐘 v187 나눠 사기 그림자: 1시간 EMA 를 이어 갈 시작값 (마지막 닫힌 1시간 봉)
      const e = { at: now, m, px: +(+px).toPrecision(8), sp: rnd(sp, 3), sl: plan.sl, tp: plan.tp, be: plan.be, bt: plan.bt, atr: sg.atr, w: sg.why, pv: BIG_V, ok4, ...tr };
      out.push(e);
      const name = this.names?.[m] || m.slice(4);
      if (live && ok4 && bigMode(this.cfg) === 'auto') { (this.bigQ ||= []).push({ at: now, m, plan: { ...plan, atr: sg.atr } }); /* 🐘 v187 atr: 나눠 사기 자리 (d1·d2) */ this.log(`🐘 ${name}: 1시간 오름세 + 15분 ${sg.why === 'rsi' ? 'RSI 다시 50 위' : 'EMA20 다시 위'} → 회의 줄에 올림 (4시간 계획 손절 −${plan.sl}% · 목표 +${plan.tp}%)`, 'SIM'); }
      else this.log(`🐘 기록만${ok4 ? '' : ' (반납 전 4시간 안 됨 · 증명엔 안 셈)'}: ${name} 1시간 오름세 + 15분 ${sg.why === 'rsi' ? 'RSI 다시 50 위' : 'EMA20 다시 위'} · 4시간 뒤 채점 (손절 −${plan.sl}% · 목표 +${plan.tp}%)`, 'SIM');
    }
    if (out.length) logBig(out);
    return out.length;
  },
  // 📏 채점 (245분 뒤 · 5분봉 한 번 · 5분마다 3건) · 7일 넘게 못 하면 닫음 (🔧 v186 검사: 지난 봉으로 채점하니 폰이 오래 꺼져도 버리지 않음)
  async bigScore(now = Date.now()) {
    for (const e of bigLog().filter(x => x.net == null && !x.x && now - x.at > BIG.scoreMaxMin * 60e3)) bigMark(e.at, e.m, { x: 1 });
    const due = bigDue(now).slice(0, BIG.perScore);
    if (!due.length) return 0;
    const rt0 = roundTripPct(this.cfg), md = this.cfg.mode === 'live' ? 'live' : this.cfg.mode === 'hand' ? 'hand' : 'dry', rtOf = (m, sp) => J.roundTrip(this.cfg, m, sp);
    let bias = 0; try { bias = costBias(J.trades().filter(t => (t.mode || 'dry') === md), rt0, { fee2: 2 * this.cfg.feePct, rtOf }); } catch { bias = 0; } // 👻 유령과 같은 보정
    for (const e of due) {
      try {
        this.bigReq(1, now);
        const to = kstTo(Math.min(now, e.at + (BIG.holdMin + 10) * 60e3)), bars = normCandles(await this.api.candles(e.m, 5, BIG.n5, to)), rt = rtOf(e.m, e.sp || 0);
        const s = replay4h(e, bars, rt, bias);
        if (!s) throw new Error('봉 모자람');
        let sp = null; try { sp = await this.dcaScore?.(e, bars, rt, bias, to, now); } catch { sp = null; } // 🐘 v187 같은 봉으로 나눠서도 (한 번에 net 은 그대로)
        bigMark(e.at, e.m, { ...s, ...(sp || {}) });
      } catch { bigMark(e.at, e.m, (e.tries || 0) >= 2 ? { x: 1 } : { tries: (e.tries || 0) + 1 }); }
    }
    return due.length;
  },
  // 🎯 앞당긴 회의 (upbitEarly 안: 🧩 테마 다음): 켜짐 · ⚙ 자동 · ⚡스캘핑 · 🪟 보기만 아님 · 직접 사지 않음 (회의가 정함)
  bigEarly(now = Date.now()) {
    try {
      if (bigMode(this.cfg) !== 'auto' || this.cfg.style !== 'scalp' || !this.bigQ?.length || this.down || roWatch() || this.roOn) return null;
      if (!liveOpen('auto', bigState().g)) { this.bigQ = []; return null; }
      const ph = this.ph(), held = new Set(this.st.positions.map(p => p.market)), st = this.st;
      const cool = Object.fromEntries(Object.entries(st.bigCool || {}).filter(([, t]) => now - t < BIG.meetCoolMin * 60e3));
      const left = bigLeft(ph, this.cfg);
      const r = bigQPick(this.bigQ, { now, cool, held, warn: new Set(BIG_COINS.filter(m => bigWarned(m, now))), blockOf: m => this.block(ph, m, null, true, true), left });
      this.bigQ = r.q;
      if (!r.pick) return null;
      const e = r.pick, name = this.names?.[e.m] || e.m.slice(4);
      st.bigCool = { ...cool, [e.m]: now }; this.save();
      return { kind: 'big', focus: [{ market: e.m, name, big: e.plan }], who: 'SIM', text: `🐘 ${name}: 1시간 오름세에서 15분 눌림이 끝나 다시 오르는 중이에요. 증명된 큰 코인 4시간 길이라 바로 회의합니다 (4시간 계획: 손절 −${e.plan.sl}% · 목표 +${e.plan.tp}% · 사는 건 회의가 정해요).` };
    } catch { return null; }
  },
  // 회의 ctx · 매수 직전: 🐘 길이 아직 실전인가
  bigLive() { try { return liveOpen(bigMode(this.cfg), bigState().g); } catch { return false; } },
  bigSizeX() { try { const g = bigState().g; return liveOpen(bigMode(this.cfg), g) ? bigSizeOf(g) : 1; } catch { return 1; } },
  // propose 맨 앞: 이 후보가 🐘 길 몫이면 res.bigIn · res.big4 (아니면 아무것도 안 붙임) · 길이 회의 중에 꺼졌으면 gateGone 이 막음
  bigTag(res, held = false) {
    try { const p = bigOwns(res, this.focus, this.via, held); if (p) { res.bigIn = 1; res.big4 = { ...p }; } } catch { /* 예전 그대로 */ }
    return res;
  },
};

// ── ⑧ 차트 탭: 큰 코인 눌림·반등 대기 (순수 · 받아 둔 봉만 · 요청 0) ─────────
//  📈 v228.9 대표님 '대형 코인들에 눌림이나 반등 대기중인 종목': 🐘 길은 대기 작전을 안 만들어서 차트 탭에 큰 코인이 안 보였음
//   1시간봉 오름세(EMA20 > EMA50)인 큰 코인만 · 15분 종가가 15분 EMA20 위면 '눌림 대기'(EMA20 까지 눌리길) · 아래면 '반등 대기'(EMA20 위로 다시)
//   → [{ m, name, k:'dip'|'reb', lv(15분 EMA20), lv2?(1시간 EMA20 · 눌림 2차), px, rsi }] · 봉이 40분 넘게 묵었으면 뺌
export const BIG_KO = Object.freeze({ 'KRW-BTC': '비트코인', 'KRW-ETH': '이더리움', 'KRW-XRP': '리플', 'KRW-SOL': '솔라나', 'KRW-DOGE': '도지코인', 'KRW-ADA': '에이다', 'KRW-TRX': '트론', 'KRW-LINK': '체인링크', 'KRW-AVAX': '아발란체', 'KRW-BCH': '비트코인캐시', 'KRW-SUI': '수이' });
export const BIG_WAIT = Object.freeze({ freshMin: 40, max: 6 });
const pr8 = v => +(+v).toPrecision(8);
const BW_MEMO = new Map();
//  📈 v228.14 대표님 '대기 끝났으면 이거 없애줘': 길 설정이 정말 기다리는 중일 때만
//   ① 1시간 오름세 = bigSignal 그대로 (EMA20 > EMA50 이고 1시간 종가 > EMA20) · 깨지면 없음
//   ② 이번 눌림에서 15분 신호(bigSignal 의 RSI 돌아섬 · EMA20 다시 위로)가 이미 났으면 없음 (bigFiredAt: 최근 8개 닫힌 15분봉 · 그 뒤 새 눌림이 오면 새 설정)
//   ③ 보유 코인 · ⚙ 큰 코인 길 끔이면 없음 (bigWaitsOf held · cfg) · at: 봉 받은 시각 (폰이 40분 지나면 버림)
//  15분 신호가 난 봉 (i: 닫힌 봉 번호 · bigSignal 과 같은 셈)
const bigTurnAt = (cl, rs, em, i) => {
  if (i < 1) return false;
  const prev = rs.slice(Math.max(0, i - BIG.look), i).filter(fin), rsiMin = prev.length ? Math.min(...prev) : null;
  const turnRsi = rsiMin != null && rsiMin < BIG.rsiLo && fin(rs[i]) && rs[i] >= BIG.rsiUp;
  const turnEma = fin(em[i - 1]) && fin(em[i]) && cl[i - 1] < em[i - 1] && cl[i] > em[i];
  return turnRsi || turnEma;
};
// 새 눌림 봉: RSI 가 45 아래로 · 또는 EMA20 아래로 새로 내려감
const bigDipAt = (cl, rs, em, j) => (fin(rs[j]) && rs[j] < BIG.rsiLo) || (j >= 1 && fin(em[j]) && fin(em[j - 1]) && cl[j] < em[j] && cl[j - 1] >= em[j - 1]);
// 최근 BIG.look 개 닫힌 봉 안에서 신호가 났고 그 뒤 새 눌림이 없으면 그 봉 번호 (없으면 −1)
export function bigFiredAt(cl, rs, em) {
  const N = cl.length;
  for (let i = N - 1; i >= Math.max(1, N - BIG.look); i--) {
    if (bigTurnAt(cl, rs, em, i)) return i;
    if (bigDipAt(cl, rs, em, i)) return -1; // 이 봉에서 새 눌림이 시작 → 더 앞 신호는 지난 설정
  }
  return -1;
}
export function bigWaitOne(m, b) {
  if (!b || !fin(b.at)) return null;
  const c60 = closedBars(b.c60, 60, b.at), c15 = closedBars(b.c15, 15, b.at);
  if (c60.length < BIG.e2 + 1 || c15.length < Math.max(BIG.e1, BIG.rsiN) + 2) return null;
  const cl60 = c60.map(x => +x.close), e20h = emaSeries(cl60, BIG.e1).at(-1), e50h = emaSeries(cl60, BIG.e2).at(-1), px60 = cl60.at(-1);
  if (!(fin(e20h) && fin(e50h) && e20h > e50h && px60 > e20h)) return null; // 1시간 오름세만 (bigSignal trend 와 같음)
  const cl15 = c15.map(x => +x.close), em = emaSeries(cl15, BIG.e1), rs = rsiSeries(cl15), e15 = em.at(-1), px = cl15.at(-1), rsi = rs.at(-1);
  if (!(fin(e15) && e15 > 0 && px > 0)) return null;
  if (bigFiredAt(cl15, rs, em) >= 0) return null; // 이번 눌림의 15분 신호가 이미 남 → 기다릴 것 없음
  const o = { m, name: BIG_KO[m] || m.slice(4), k: px < e15 ? 'reb' : 'dip', lv: pr8(e15), px: pr8(px), rsi: r2(rsi), at: b.at };
  if (o.k === 'dip' && e20h < e15) o.lv2 = pr8(e20h);
  return o;
}
// held: 보유 코인 (Set · 배열 · [{market}]) → 뺌 · cfg: ⚙ 큰 코인 길 끔(bigLane 'off')이면 없음
export function bigWaitsOf(now = Date.now(), { max = BIG_WAIT.max, get = bigBarsOf, held = null, cfg = null } = {}) {
  const out = [];
  if (cfg && bigMode(cfg) === 'off') return out;
  const h = held instanceof Set ? held : new Set((Array.isArray(held) ? held : []).map(x => (typeof x === 'string' ? x : x?.market)).filter(Boolean));
  for (const m of BIG_COINS) {
    if (out.length >= max) break;
    if (h.has(m)) continue;
    const b = get(m);
    if (!b || !(now - b.at <= BIG_WAIT.freshMin * 60e3)) continue;
    let o; const c = BW_MEMO.get(m);
    if (get === bigBarsOf && c && c.b === b) o = c.o; else { try { o = bigWaitOne(m, b); } catch { o = null; } if (get === bigBarsOf) BW_MEMO.set(m, { b, o }); }
    if (o) out.push(o);
  }
  return out;
}
// 받아 둔 큰 코인 봉 중 신선한(40분) 것 수 (차트 탭이 직접 받을지 고를 때)
export const bigFreshN = (now = Date.now()) => BIG_COINS.filter(m => { const b = BARS.get(m); return b && now - b.at <= BIG_WAIT.freshMin * 60e3; }).length;
