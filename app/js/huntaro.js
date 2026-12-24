// 📈 v225.2 급등 매수에 코드 민재 (그림자 → 증명되면 관문) · 코드 · AI 0원 · 새 주소 0 · 새 요청 0
//  보통 회의의 민재(TARO)는 그대로 AI. 🔥 급등 사냥(하준 · codeBuy via 'hunt' ×0.5)에서만 '코드 민재' = 원래 민재 코드 차트 점수
//   (codecrew taroInp·taroScore · 🔧 조정된 기준 숫자 knobs('TARO_CODE') · v225.6: 기본 규칙 점수 + 📐 지금 맞춘 학습 무게 점수 두 개)
//  봉: 하준이 이미 1분마다 받는 1분봉만 씀 (5분봉은 그 1분봉을 5분씩 묶어 만듦 · 30개 안 되면 5분봉 칸(EMA·MACD·RSI)은 빈칸)
//   · 1시간 추세는 모름 → '1시간 하락' 감점 없음 · 점수를 못 내면 null (안 막음 · 기다리지 않음)
//  ① 그림자: 하준 판단마다(산 것·안 산 것) 점수를 그림자 줄·보유·거래에 적음 (row.tcB·tcL · pos.hu.tcB·tcL · trade.hu.tcB·tcL · 예전 tc)
//  ② 증명 (🧪 운 거르기 방식): 하준이 '확인 ✓'한 그림자 줄(점수 있음 · 비용 뺀 결과) 코인×30분 묶음 30개↑
//     · 묶음 평균 · 묶음 단위로 앞 60%에서 기준(−0.5·0·+0.5·+1점)을 고르고 뒤 40%에서 시험 (앞학습·뒤시험)
//     · 통과 = 거른 쪽 평균 > 전체 평균 · 거른 쪽 평균 > 0 · t ≥ 1.5 · 뒤 시험도 거른 쪽 > 전체 · > 0
//     · 다시 판정은 점수 줄이 10개 더 쌓일 때만 (깜빡임 없음) · 상태는 하준 상태(huntSt.tg)에 저장
//  ③ 관문: 증명되면 민재 점수가 기준 아래면 안 삼 ('📈 민재 차트 낮음') · 그림자는 계속
//     · 증명 뒤 관문 켜고 산 실전 20번 합계 < 0 이거나 다시 판정에서 떨어지면 → 그림자로 돌아감
//  📈 v225.6 점수 두 개를 따로 적고 따로 증명: 기본 규칙(tcB) · 배운 무게(tcL: tarolearn 이 지금 맞춘 무게 · 회의에 안 써도 · 맞춘 게 없으면 null)
//     · 둘을 시험하니 (여러 번 시험 = 운) t 기준을 1.5 → 2.0 으로 올림 · 관문은 증명된 점수만 · 둘 다면 뒤 시험 거른 쪽 평균이 높은 것 (hs.tgs.use 에 적음)
//     · 예전 줄(v225.2~3 의 tc 하나): 옮길 때 폰 저장 학습 상태가 '쓰는 중 아님'이면 기본(tcB)으로 셈 (그땐 기본 규칙으로 냈으니)
//       · '쓰는 중'이면 섞인 점수일 수 있어 둘 다에서 뺌 (잘못 붙이지 않음 · hs.tgOld = 'B' | 'skip') · tc 칸은 그대로 남김 (읽기만)
//  ⚙ huntTaro 'auto'(기본: 그림자 → 증명 → 관문) | 'shadow'(기록만) | 'off'(점수 안 냄)
//  손절·하루 손실·브레이커·멈춤·잠금·block·lastNoOf·주문 전 다시 확인은 하나도 안 풂 (관문은 더 막기만 함)
import { scalpFeatures } from './ta.js';
import { taroInp, taroScore, knobs } from './codecrew.js';
import { taroLearnW, TL_KEY } from './tarolearn.js';
import { load } from './store.js';
import { agg0, aggAdd, statA } from './robust.js';

const fin = Number.isFinite;
const sgn = v => `${v > 0 ? '+' : ''}${v}`;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%` : '—');

export const HT = Object.freeze({ minN: 30, step: 10, grid: Object.freeze([-0.5, 0, 0.5, 1]), train: 0.6, tMin: 2, minKeep: 8, minKeepTest: 4, liveN: 20, clMs: 30 * 60e3, learnMs: 10 * 60e3, judgeMs: 30e3 }); // 🔧 검사: minN·minKeep·minKeepTest 는 묶음 수
export const HUNT_TARO = ['auto', 'shadow', 'off'];
export const huntTaroModeOf = cfg => (HUNT_TARO.includes(cfg?.huntTaro) ? cfg.huntTaro : 'auto');
export const tcText = tc => (fin(tc) ? `📈 민재 차트 ${sgn(tc)}점` : '📈 민재 차트 —');
// 📈 v225.6 점수 두 개: B = 기본 규칙 (🔧 기준 숫자) · L = 배운 무게 (tarolearn 이 지금 맞춘 무게 · 회의에 안 써도 · 맞춘 게 없으면 null)
export const TK = Object.freeze(['B', 'L']);
export const TK_KO = Object.freeze({ B: '기본', L: '배운 무게' });
const fld = k => (k === 'L' ? 'tcL' : 'tcB');
const pt = v => (fin(v) ? `${sgn(v)}점` : '—');
export const tcText2 = (b, l) => `📈 민재 차트 기본 ${pt(b)} · 배운 무게 ${pt(l)}`;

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
// 하준 '확인 ✓' 그림자 줄 중 점수(k: B 기본 · L 배운 무게)·결과 있는 것 (시간 순 · since 뒤 줄만) → { t, m, net, tc }
export const tcRows = (rows = [], since = 0, k = 'B') => { const f = fld(k); return (rows || []).filter(r => r && r.ok && fin(r[f]) && fin(r.net) && fin(r.t) && r.t > (since || 0)).map(r => ({ t: r.t, m: r.m, net: r.net, tc: r[f] })).sort((a, b) => a.t - b.t); };
// 코인×30분 묶음 (첫 시각 순) → [[줄…], …]
export function clusters(rows, P = HT) {
  const g = new Map();
  for (const r of rows) { const k = `${r.m}|${Math.floor(r.t / P.clMs)}`; if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
  return [...g.values()].sort((a, b) => a[0].t - b[0].t);
}
// 묶음마다 평균 → statA (같은 급등 몰림을 한 번만 셈 · n = 묶음 수)
const clSt = cls => { const a = agg0(); for (const c of cls) if (c.length) aggAdd(a, c.reduce((x, r) => x + r.net, 0) / c.length); return statA(a); };
const keepCl = (cls, thr) => cls.map(c => c.filter(r => r.tc >= thr)).filter(c => c.length);
export const clStat = (rows, P = HT) => clSt(clusters(rows, P));
export const tcCl = (rows = [], since = 0, P = HT, k = 'B') => clusters(tcRows(rows, since, k), P).length;
// 🔧 검사: 묶음을 먼저 만들고 묶음 단위로 앞 60%·뒤 40% (같은 묶음이 양쪽에 안 걸침) · 개수 조건은 모두 묶음 수
//  · 마지막 t 는 전체(앞+뒤) 거른 쪽 기준 (v225.6: ≥ 2.0 · 점수 두 개라) · 뒤 시험은 따로 통과해야 함
export function huntTaroProof(rows = [], P = HT, since = 0, k = 'B') {
  const R = tcRows(rows, since, k), C = clusters(R, P), n = R.length, nc = C.length;
  if (nc < P.minN) return { st: 'few', ok: false, n, nc, why: `그림자 ${nc}/${P.minN}` };
  const cut = Math.floor(nc * P.train), A = C.slice(0, cut), B = C.slice(cut), aA = clSt(A), nA = A.reduce((x, c) => x + c.length, 0);
  let best = null;
  for (const thr of P.grid) {
    const kk = keepCl(A, thr); if (kk.length < P.minKeep || kk.reduce((x, c) => x + c.length, 0) === nA) continue;
    const s = clSt(kk); if (fin(s.m) && (!best || s.m > best.s.m)) best = { thr, s };
  }
  const all = clSt(C), no = (why, o = {}) => ({ st: 'fail', ok: false, n, nc, am: all.m, why, ...o });
  if (!best || !(best.s.m > aA.m)) return no('앞부분에서 거른 쪽이 안 나음');
  const kB = keepCl(B, best.thr), sB = clSt(kB), aB = clSt(B);
  const wf = { n: kB.length, m: sB.m, all: aB.m, ok: kB.length >= P.minKeepTest && sB.m > aB.m && sB.m > 0 };
  const K = keepCl(C, best.thr), sK = clSt(K), o = { thr: best.thr, km: sK.m, kn: K.reduce((x, c) => x + c.length, 0), kc: K.length, t: sK.t, wf };
  if (!(sK.m > all.m)) return no(`거른 쪽 ${pc(sK.m)} ≤ 전체 ${pc(all.m)}`, o);
  if (!(sK.m > 0)) return no(`거른 쪽 ${pc(sK.m)} ≤ 0`, o);
  if (!(sK.n >= 2 && sK.t >= P.tMin)) return no(`t ${sK.t} < ${P.tMin} (운일 수 있음)`, o);
  if (!wf.ok) return no(`뒤 시험 ${pc(sB.m)} (전체 ${pc(aB.m)} · ${kB.length}묶음) 못 넘음`, o);
  return { st: 'ok', ok: true, n, nc, am: all.m, ...o, why: `기준 ${sgn(best.thr)}점 · 거른 쪽 ${pc(sK.m)} vs 전체 ${pc(all.m)} · t ${sK.t} · 뒤 시험 ${pc(sB.m)}` };
}
// 증명 뒤 관문 켜고 산 실전 (시간 순) · k: 그 점수로 관문 켜고 산 것만 (예전 tg:1 은 기본)
export function gatedTrades(trades = [], mode = null, since = 0, k = 'B') {
  const L = (trades || []).filter(t => t?.via === 'hunt' && (t.hu?.tg === k || (k === 'B' && t.hu?.tg === 1)) && !t.gone && fin(t.pct) && (!mode || t.mode === mode) && Date.parse(t.at) >= (since || 0)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const last = new Map(); L.forEach((t, i) => { if (t.pid) last.set(t.pid, i); }); // 🔧 검사: 같은 보유(pid)는 한 번만
  return L.filter((t, i) => !t.pid || last.get(t.pid) === i);
}
// 📈 v225.6 예전 상태 옮기기 (한 번 · hs 를 고침 · 옮겼으면 true)
//  learnedOn: 옮길 때 학습 무게를 회의에 쓰는 중인가 (폰 저장 taroLearn.on) → 쓰는 중이면 예전 tc 줄은 둘 다에서 뺌
export function huntTaroMig(hs, learnedOn = false) {
  if (!hs || hs.tgs) return false;
  const old = learnedOn ? 'skip' : 'B'; hs.tgOld = old;
  if (old === 'B') for (const r of [...(hs.rows || []), ...(hs.open || [])]) if (r && 'tc' in r && !('tcB' in r)) r.tcB = fin(r.tc) ? r.tc : null;
  const B = old === 'B' && hs.tg?.st ? { ...hs.tg } : { st: 'shadow' }; delete B.j; // 예전 증명(t ≥ 1.5)은 바로 t ≥ 2.0 으로 다시 판정
  hs.tgs = { B, L: { st: 'shadow' }, use: '' }; hs.tgs.use = huntTaroUse(hs.tgs); // 예전 관문은 다시 판정까지 그대로 (안 풂)
  hs.tgn = { B: old === 'B' ? (hs.rows || []).filter(r => r?.ok && fin(r.tcB)).length : 0, L: 0 };
  delete hs.tg; delete hs.tgN;
  return true;
}
// 그림자 → 줄 점수 칸 (예전 tc 하나만 있는 그림자도 옮긴 규칙대로)
export function tcRowOf(s, hs) {
  const o = {};
  if ('tcB' in s || 'tcL' in s) { o.tcB = fin(s.tcB) ? s.tcB : null; o.tcL = fin(s.tcL) ? s.tcL : null; }
  else if ('tc' in s) { o.tc = fin(s.tc) ? s.tc : null; if (hs?.tgOld === 'B') o.tcB = o.tc; }
  if (s.tw) o.tw = s.tw;
  return o;
}
// 관문에 쓸 점수: 증명된 것만 · 둘 다면 뒤 시험 거른 쪽 평균(wm)이 높은 것 (같으면 기본)
export function huntTaroUse(G) {
  const pr = TK.filter(k => G?.[k]?.st === 'proven' && fin(G[k].thr));
  if (pr.length < 2) return pr[0] || '';
  return fin(G.L.wm) && (!fin(G.B.wm) || G.L.wm > G.B.wm) ? 'L' : 'B';
}
// 점수 하나 판정 (T = hs.tgs[k] 를 고침 · 바뀌면 { k, from, to, why } · 아니면 null)
//  hs.tgn[k]: 그 점수 있는 '확인 ✓' 그림자 줄 누적 수 · T: { st:'shadow'|'proven', j: 마지막 판정 때 줄 수, thr, wm: 뒤 시험 거른 쪽 평균, on: 증명 시각, rv: 실전 되돌림 시각, why, pf }
//  🔧 검사: 실전으로 되돌린 뒤엔 그 뒤 새 그림자 줄(rv 뒤)만으로 다시 증명 (예전 줄로 바로 다시 켜지지 않음)
function judgeK(hs, k, trades, mode, now, P) {
  const T = (hs.tgs[k] ||= { st: 'shadow' }), N = hs.tgn?.[k] || 0, from = T.st;
  if (T.st === 'proven') {
    const L = gatedTrades(trades, mode, T.on, k).slice(-P.liveN), sum = L.reduce((a, t) => a + t.pct, 0);
    if (L.length >= P.liveN && sum < 0) {
      Object.assign(T, { st: 'shadow', j: N, on: 0, rv: now, at: now, why: `관문 켜고 산 실전 ${L.length}번 합계 ${pc(sum)} → 그림자로` });
      return { k, from, to: 'shadow', why: T.why };
    }
  }
  if (!(N >= P.minN) || (fin(T.j) && N < T.j + P.step)) return null;
  const pf = huntTaroProof(hs.rows, P, T.rv || 0, k);
  T.j = N; T.at = now; T.pf = { st: pf.st, n: pf.n, nc: pf.nc ?? null, thr: pf.thr ?? null, km: pf.km ?? null, am: pf.am ?? null, t: pf.t ?? null, wf: pf.wf?.ok ? 1 : 0, wm: pf.wf?.m ?? null };
  if (pf.ok) { if (T.st !== 'proven') { T.on = now; } T.st = 'proven'; T.thr = pf.thr; T.wm = pf.wf.m; T.why = pf.why; }
  else { T.st = 'shadow'; T.on = 0; T.why = pf.why; }
  return T.st !== from ? { k, from, to: T.st, why: T.why } : null;
}
// 두 점수 판정 + 관문 점수 고름 (hs 를 고침 · 바뀌면 { ch: [{ k, from, to, why }], use, was } · 아니면 null)
export function huntTaroJudge(hs, trades = [], mode = null, now = Date.now(), P = HT) {
  if (!hs.tgs) huntTaroMig(hs, false);
  const G = hs.tgs, was = G.use || '', ch = TK.map(k => judgeK(hs, k, trades, mode, now, P)).filter(Boolean);
  const use = huntTaroUse(G); G.use = use; if (use !== was) G.useAt = now;
  return ch.length || use !== was ? { ch, use, was } : null;
}
// 관문: '' (삼) | '📈 민재 차트 낮음' · tcs = { B, L } · 관문 점수를 모르면 안 막음
export function huntTaroBlock(cfg, hs, tcs) {
  if (huntTaroModeOf(cfg) !== 'auto') return '';
  const G = hs?.tgs, k = G?.use, T = k ? G[k] : null; if (T?.st !== 'proven' || !fin(T.thr)) return '';
  const v = tcs?.[k]; if (!fin(v)) return '';
  return v < T.thr ? '📈 민재 차트 낮음' : '';
}
// 관문 켜짐이면 그 점수 'B' | 'L' · 아니면 ''
export const huntTaroGateOn = (cfg, hs) => { if (huntTaroModeOf(cfg) !== 'auto') return ''; const G = hs?.tgs, k = G?.use; return k && G[k]?.st === 'proven' && fin(G[k].thr) ? k : ''; };
// 화면 한 줄: 📈 민재 차트 (기본) 그림자 n/30 · (배운 무게) n/30 · 관문: 없음 | 기본 | 배운 무게 (기준 x점)
export function huntTaroText(cfg = {}, hs = {}, P = HT) {
  const md = huntTaroModeOf(cfg);
  if (md === 'off') return '📈 민재 차트 관문: ⚙ 끔';
  const G = hs?.tgs || {}, part = (k, w) => {
    const T = G[k] || {}, n = tcCl(hs?.rows, T.rv || 0, P, k), rv = T.rv ? ' 되돌린 뒤 새로' : '';
    if (T.st === 'proven' && fin(T.thr)) return `증명됨 (기준 ${sgn(T.thr)}점)`;
    return n < P.minN ? `${w}${n}/${P.minN}${rv}` : `${w}${n}묶음 아직 증명 안 됨${rv}`;
  };
  const k = huntTaroUse(G), gate = k ? `${TK_KO[k]} (기준 ${sgn(G[k].thr)}점)${md === 'shadow' ? ' · ⚙ 그림자만 · 안 막음' : ''}` : `없음${md === 'shadow' ? ' · ⚙ 그림자만' : ''}`;
  return `📈 민재 차트 (기본) ${part('B', '그림자 ')} · (배운 무게) ${part('L', '')} · 관문: ${gate}`;
}

// ── 엔진 메서드 (hunt.js methods 에 섞음) ───────────────────────────────────
const learnedOnNow = () => { try { return !!load(TL_KEY, null)?.on; } catch { return true; } }; // 못 읽으면 조심: 예전 줄은 뺌
export const taroMethods = {
  // 📈 v225.6 예전 상태를 옮긴 하준 상태
  huntTg() { const hs = this.huntS(); if (!hs.tgs && huntTaroMig(hs, learnedOnNow())) this.huDirty = true; return hs; },
  // 코인마다 1분봉이 새로 올 때만 한 번 계산 (빠름 · 못 내면 null · 기다리지 않음) → { B, L } (각각 { s, why, m5 } | null)
  huntTaroOf(m, bars, sp = null, now = Date.now()) {
    try {
      if (huntTaroModeOf(this.cfg) === 'off') return null;
      const c = ((this.huTc ||= {})[m] ||= {});
      if (c.bars === bars && c.n === bars?.length) return c.r;
      if (!this.huTL || now - this.huTL.at >= HT.learnMs || now < this.huTL.at) {
        let K = null, W = null; try { K = knobs('TARO_CODE'); } catch { K = null; } try { W = taroLearnW(now); } catch { W = null; }
        this.huTL = { at: now, K, W };
      }
      const B = huntTaroScore(bars, { sp, K: this.huTL.K }), L = this.huTL.W ? huntTaroScore(bars, { sp, K: this.huTL.K, L: this.huTL.W }) : null;
      const r = { B, L };
      c.bars = bars; c.n = bars?.length; c.r = r; return r;
    } catch { return null; }
  },
  // 30초마다 증명·되돌림 판정 (점수마다 줄 +10 마다만 다시 판정)
  huntTaroTick(trades = null, now = Date.now()) {
    try {
      if (huntTaroModeOf(this.cfg) === 'off') return null;
      if (now - (this.huTgAt || 0) < HT.judgeMs && now >= (this.huTgAt || 0)) return null;
      this.huTgAt = now;
      const hs = this.huntTg(); let tr = trades;
      if (typeof tr === 'function') { try { tr = tr(); } catch { tr = []; } } // 🔧 검사: 30초 막힘 뒤에만 거래 기록 읽음
      if (!tr) { try { tr = this.huntTrades?.() || []; } catch { tr = []; } }
      const r = huntTaroJudge(hs, tr, this.cfg?.mode, now);
      if (r) {
        this.huDirty = true; const G = hs.tgs, au = huntTaroModeOf(this.cfg) === 'auto';
        for (const c of r.ch) this.ui?.say?.('TARO', c.to === 'proven' ? `📈 급등 매수 민재 차트 (${TK_KO[c.k]}) 증명됨 (기준 ${sgn(G[c.k].thr)}점) · ${c.why}` : `📈 급등 매수 민재 차트 (${TK_KO[c.k]}) → 그림자 (${c.why})`);
        if (r.use !== r.was) this.ui?.say?.('TARO', r.use ? `📈 급등 매수 민재 차트 관문: ${TK_KO[r.use]} 점수 (기준 ${sgn(G[r.use].thr)}점) → ${au ? '켬' : '⚙ 그림자만 · 안 막음'}` : '📈 급등 매수 민재 차트 관문: 없음 (그림자만)');
      }
      return r;
    } catch { return null; }
  },
};
