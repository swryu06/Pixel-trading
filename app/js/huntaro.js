// 📈 v225.2 급등 매수에 코드 민재 (그림자 → 증명되면 관문) · 코드 · AI 0원 · 새 주소 0 · 새 요청 0
//  보통 회의의 민재(TARO)는 그대로 AI. 🔥 급등 사냥(하준 · codeBuy via 'hunt' ×0.5)에서만 '코드 민재' = 원래 민재 코드 차트 점수
//   (codecrew taroInp·taroScore · 🔧 조정된 기준 숫자 knobs('TARO_CODE') · 📐 시험을 통과한 학습 무게 taroLearnUse 가 있으면 그것)
//  봉: 하준이 이미 1분마다 받는 1분봉만 씀 (5분봉은 그 1분봉을 5분씩 묶어 만듦 · 30개 안 되면 5분봉 칸(EMA·MACD·RSI)은 빈칸)
//   · 1시간 추세는 모름 → '1시간 하락' 감점 없음 · 점수를 못 내면 null (안 막음 · 기다리지 않음)
//  ① 그림자: 하준 판단마다(산 것·안 산 것) 점수를 그림자 줄·보유·거래에 적음 (row.tc · pos.hu.tc · trade.hu.tc)
//  ② 증명 (🧪 운 거르기 방식): 하준이 '확인 ✓'한 그림자 줄(점수 있음 · 비용 뺀 결과) 30줄↑
//     · 코인×30분 묶음 평균 · 앞 60%에서 기준(−0.5·0·+0.5·+1점)을 고르고 뒤 40%에서 시험 (앞학습·뒤시험)
//     · 통과 = 거른 쪽 평균 > 전체 평균 · 거른 쪽 평균 > 0 · t ≥ 1.5 · 뒤 시험도 거른 쪽 > 전체 · > 0
//     · 다시 판정은 점수 줄이 10개 더 쌓일 때만 (깜빡임 없음) · 상태는 하준 상태(huntSt.tg)에 저장
//  ③ 관문: 증명되면 민재 점수가 기준 아래면 안 삼 ('📈 민재 차트 낮음') · 그림자는 계속
//     · 증명 뒤 관문 켜고 산 실전 20번 합계 < 0 이거나 다시 판정에서 떨어지면 → 그림자로 돌아감
//  ⚙ huntTaro 'auto'(기본: 그림자 → 증명 → 관문) | 'shadow'(기록만) | 'off'(점수 안 냄)
//  손절·하루 손실·브레이커·멈춤·잠금·block·lastNoOf·주문 전 다시 확인은 하나도 안 풂 (관문은 더 막기만 함)
import { scalpFeatures } from './ta.js';
import { taroInp, taroScore, knobs } from './codecrew.js';
import { taroLearnUse } from './tarolearn.js';
import { agg0, aggAdd, statA } from './robust.js';

const fin = Number.isFinite;
const sgn = v => `${v > 0 ? '+' : ''}${v}`;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%` : '—');

export const HT = Object.freeze({ minN: 30, step: 10, grid: Object.freeze([-0.5, 0, 0.5, 1]), train: 0.6, tMin: 1.5, minKeep: 5, minKeepTest: 3, liveN: 20, clMs: 30 * 60e3, learnMs: 10 * 60e3, judgeMs: 30e3 });
export const HUNT_TARO = ['auto', 'shadow', 'off'];
export const huntTaroModeOf = cfg => (HUNT_TARO.includes(cfg?.huntTaro) ? cfg.huntTaro : 'auto');
export const tcText = tc => (fin(tc) ? `📈 민재 차트 ${sgn(tc)}점` : '📈 민재 차트 —');

// ── 점수 (순수) ────────────────────────────────────────────────────────────
const kst = at => new Date(at + 9 * 3600e3).toISOString().slice(0, 19);
const c1Of = bars => bars.map(b => ({ t: kst(b.at), open: +b.o, high: +b.h, low: +b.l, close: +b.c, volume: +b.v || 0, value: +b.val > 0 ? +b.val : (+b.v || 0) * +b.c }));
// 1분봉 → 5분봉 (시각 5분 칸마다 시가 첫 봉 · 종가 끝 봉 · 고가 최대 · 저가 최소 · 거래량·대금 합)
export function to5m(bars = []) {
  const g = new Map();
  for (const b of bars) {
    if (!fin(b?.at) || !(b.c > 0)) continue;
    const k = Math.floor(b.at / 300e3) * 300e3, x = g.get(k);
    const val = +b.val > 0 ? +b.val : (+b.v || 0) * +b.c;
    if (!x) g.set(k, { t: kst(k), open: +b.o, high: +b.h, low: +b.l, close: +b.c, volume: +b.v || 0, value: val });
    else { x.high = Math.max(x.high, +b.h); x.low = Math.min(x.low, +b.l); x.close = +b.c; x.volume += +b.v || 0; x.value += val; }
  }
  return [...g.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
}
// bars: 하준 1분봉 [{at, o, h, l, c, v, val}] (시각 순) · sp 호가 차이 % · K 기준 숫자 · L 학습 무게 → { s, why, m5 } | null
export function huntTaroScore(bars, { sp = null, K = null, L = null } = {}) {
  try {
    if (!Array.isArray(bars) || bars.length < 30) return null;
    const c5 = to5m(bars), sf = scalpFeatures(c1Of(bars), c5.length >= 30 ? c5 : null);
    if (!sf) return null;
    const p = { market: '', sf, book: fin(sp) ? { spreadPct: sp } : null, f: {} };
    const r = taroScore(taroInp(p, true), K || knobs('TARO_CODE'), L || null);
    if (!fin(r?.score)) return null;
    const why = (r.ev || []).slice(0, 2).join(' · ').slice(0, 48) || '차트 특이점 없음';
    return { s: r.score, why, m5: sf.m5 ? 1 : 0 };
  } catch { return null; }
}

// ── 증명 (순수) ────────────────────────────────────────────────────────────
// 하준 '확인 ✓' 그림자 줄 중 점수·결과 있는 것 (시간 순)
export const tcRows = (rows = []) => (rows || []).filter(r => r && r.ok && fin(r.tc) && fin(r.net) && fin(r.t)).sort((a, b) => a.t - b.t);
// 코인×30분 묶음 평균 → statA (같은 급등 몰림을 한 번만 셈)
export function clStat(rows, P = HT) {
  const g = new Map();
  for (const r of rows) { const k = `${r.m}|${Math.floor(r.t / P.clMs)}`, x = g.get(k) || [0, 0]; x[0]++; x[1] += r.net; g.set(k, x); }
  const a = agg0(); for (const [n, s] of g.values()) aggAdd(a, s / n);
  return statA(a);
}
export function huntTaroProof(rows = [], P = HT) {
  const R = tcRows(rows), n = R.length;
  if (n < P.minN) return { st: 'few', ok: false, n, why: `그림자 ${n}/${P.minN}` };
  const cut = Math.floor(n * P.train), A = R.slice(0, cut), B = R.slice(cut), aA = clStat(A, P);
  let best = null;
  for (const thr of P.grid) {
    const k = A.filter(r => r.tc >= thr); if (k.length < P.minKeep || k.length === A.length) continue;
    const s = clStat(k, P); if (fin(s.m) && (!best || s.m > best.s.m)) best = { thr, s };
  }
  const all = clStat(R, P), no = (why, o = {}) => ({ st: 'fail', ok: false, n, am: all.m, why, ...o });
  if (!best || !(best.s.m > aA.m)) return no('앞부분에서 거른 쪽이 안 나음');
  const kB = B.filter(r => r.tc >= best.thr), sB = clStat(kB, P), aB = clStat(B, P);
  const wf = { n: kB.length, m: sB.m, all: aB.m, ok: kB.length >= P.minKeepTest && sB.m > aB.m && sB.m > 0 };
  const K = R.filter(r => r.tc >= best.thr), sK = clStat(K, P), o = { thr: best.thr, km: sK.m, kn: K.length, t: sK.t, wf };
  if (!(sK.m > all.m)) return no(`거른 쪽 ${pc(sK.m)} ≤ 전체 ${pc(all.m)}`, o);
  if (!(sK.m > 0)) return no(`거른 쪽 ${pc(sK.m)} ≤ 0`, o);
  if (!(sK.t >= P.tMin)) return no(`t ${sK.t} < ${P.tMin} (운일 수 있음)`, o);
  if (!wf.ok) return no(`뒤 시험 ${pc(sB.m)} (전체 ${pc(aB.m)} · ${kB.length}줄) 못 넘음`, o);
  return { st: 'ok', ok: true, n, am: all.m, ...o, why: `기준 ${sgn(best.thr)}점 · 거른 쪽 ${pc(sK.m)} vs 전체 ${pc(all.m)} · t ${sK.t} · 뒤 시험 ${pc(sB.m)}` };
}
// 증명 뒤 관문 켜고 산 실전 (시간 순)
export const gatedTrades = (trades = [], mode = null, since = 0) => (trades || []).filter(t => t?.via === 'hunt' && t.hu?.tg && !t.gone && fin(t.pct) && (!mode || t.mode === mode) && Date.parse(t.at) >= (since || 0)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
// 상태 판정 (hs 를 고침 · 바뀌면 { from, to, why } · 아니면 null)
//  hs.tgN: 점수 있는 '확인 ✓' 그림자 줄 누적 수 · hs.tg: { st:'shadow'|'proven', j: 마지막 판정 때 tgN, thr, on: 증명 시각, why, pf }
export function huntTaroJudge(hs, trades = [], mode = null, now = Date.now(), P = HT) {
  const T = (hs.tg ||= { st: 'shadow' }), N = hs.tgN || 0, from = T.st;
  if (T.st === 'proven') {
    const L = gatedTrades(trades, mode, T.on).slice(-P.liveN), sum = L.reduce((a, t) => a + t.pct, 0);
    if (L.length >= P.liveN && sum < 0) {
      Object.assign(T, { st: 'shadow', j: N, on: 0, at: now, why: `관문 켜고 산 실전 ${L.length}번 합계 ${pc(sum)} → 그림자로` });
      return { from, to: 'shadow', why: T.why };
    }
  }
  if (!(N >= P.minN) || (fin(T.j) && N < T.j + P.step)) return null;
  const pf = huntTaroProof(hs.rows, P);
  T.j = N; T.at = now; T.pf = { st: pf.st, n: pf.n, thr: pf.thr ?? null, km: pf.km ?? null, am: pf.am ?? null, t: pf.t ?? null, wf: pf.wf?.ok ? 1 : 0 };
  if (pf.ok) { if (T.st !== 'proven') { T.on = now; } T.st = 'proven'; T.thr = pf.thr; T.why = pf.why; }
  else { T.st = 'shadow'; T.on = 0; T.why = pf.why; }
  return T.st !== from ? { from, to: T.st, why: T.why } : null;
}
// 관문: '' (삼) | '📈 민재 차트 낮음' · 점수 모르면 안 막음
export function huntTaroBlock(cfg, hs, tc) {
  if (huntTaroModeOf(cfg) !== 'auto') return '';
  const T = hs?.tg; if (T?.st !== 'proven' || !fin(T.thr) || !fin(tc)) return '';
  return tc < T.thr ? '📈 민재 차트 낮음' : '';
}
export const huntTaroGateOn = (cfg, hs) => huntTaroModeOf(cfg) === 'auto' && hs?.tg?.st === 'proven' && fin(hs.tg.thr);
// 화면 한 줄
export function huntTaroText(cfg = {}, hs = {}, P = HT) {
  const md = huntTaroModeOf(cfg);
  if (md === 'off') return '📈 민재 차트 관문: ⚙ 끔';
  const T = hs?.tg || {}, n = tcRows(hs?.rows).length;
  if (T.st === 'proven' && fin(T.thr)) return `📈 민재 차트 관문: 증명됨 · ${md === 'auto' ? `관문 켜짐 (기준 ${sgn(T.thr)}점)` : `⚙ 그림자만 (기준 ${sgn(T.thr)}점)`}`;
  if (n < P.minN) return `📈 민재 차트 관문: 그림자 ${n}/${P.minN}${md === 'shadow' ? ' · ⚙ 그림자만' : ''}`;
  return `📈 민재 차트 관문: 그림자 ${n}줄 · 아직 증명 안 됨${T.why ? ` (${T.why})` : ''}${md === 'shadow' ? ' · ⚙ 그림자만' : ''}`;
}

// ── 엔진 메서드 (hunt.js methods 에 섞음) ───────────────────────────────────
export const taroMethods = {
  // 코인마다 1분봉이 새로 올 때만 한 번 계산 (빠름 · 못 내면 null · 기다리지 않음)
  huntTaroOf(m, bars, sp = null, now = Date.now()) {
    try {
      if (huntTaroModeOf(this.cfg) === 'off') return null;
      const c = ((this.huTc ||= {})[m] ||= {});
      if (c.bars === bars && c.n === bars?.length) return c.r;
      if (!this.huTL || now - this.huTL.at >= HT.learnMs || now < this.huTL.at) {
        let K = null, L = null; try { K = knobs('TARO_CODE'); } catch { K = null; } try { L = taroLearnUse(now); } catch { L = null; }
        this.huTL = { at: now, K, L };
      }
      const r = huntTaroScore(bars, { sp, K: this.huTL.K, L: this.huTL.L });
      c.bars = bars; c.n = bars?.length; c.r = r; return r;
    } catch { return null; }
  },
  // 30초마다 증명·되돌림 판정 (점수 줄 +10 마다만 다시 판정)
  huntTaroTick(trades = null, now = Date.now()) {
    try {
      if (huntTaroModeOf(this.cfg) === 'off') return null;
      if (now - (this.huTgAt || 0) < HT.judgeMs && now >= (this.huTgAt || 0)) return null;
      this.huTgAt = now;
      const hs = this.huntS(); let tr = trades;
      if (!tr) { try { tr = this.huntTrades?.() || []; } catch { tr = []; } }
      const ch = huntTaroJudge(hs, tr, this.cfg?.mode, now);
      if (ch) {
        this.huDirty = true;
        this.ui?.say?.('TARO', ch.to === 'proven' ? `📈 급등 매수 민재 차트 관문 증명됨 → 켬 (기준 ${sgn(hs.tg.thr)}점) · ${ch.why}` : `📈 급등 매수 민재 차트 관문 → 그림자 (${ch.why})`);
      }
      return ch;
    } catch { return null; }
  },
};
