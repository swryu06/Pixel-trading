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
//       · 🔧 검사: 기본 규칙 점수는 0.5 단위 · 배운 무게 점수는 0.25 단위 → 예전 tc 에 x.25·x.75 가 하나라도 있으면 (학습을 켰다 끈 뒤 옮김) 'skip'
//       · 🔧 검사: '쓰는 중'일 때 켜져 있던 예전 관문은 배운 무게(L) 관문으로 옮김 (legacy · 끄지 않음 · 안 풂) → L 줄 30묶음 되면 t ≥ 2 로 다시 판정
//         · 그동안 배운 무게 점수가 없으면 기본 점수를 예전 기준에 댐 · 예전 관문 켜고 산 거래(tg:1)는 L 실전 되돌림에 셈
//       · 기본(B)으로 옮긴 예전 관문은 옮길 때 한 번 t ≥ 2 로 판정해 wm 을 적음 (통과 못 하고 줄이 30묶음↑ 이면 다음 판정에서 그림자로 · 30 안 되면 그대로 · 안 풂)
//     · 관문 점수를 이번에 못 내면 다른 증명된 점수가 있으면 그것으로 막음 (실제 쓴 점수를 거래 tg 에 적음 · 관문이 조용히 꺼지지 않음)
//     · 배운 무게는 10분마다 다시 맞춤 → 줄마다 무게 판(tlv: 짧은 해시)을 적고 증명에 몇 판이 섞였는지(nv) 적음
//       (무게가 바뀔 때마다 처음부터 다시 증명하면 영영 증명 못 함 · 뒤 40% 시험이 나중 무게로 하고 · 실전 20번 되돌림이 지킴)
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
const inpOf = (bars, sp) => {
  if (!Array.isArray(bars) || bars.length < 30) return null;
  const c5 = to5m(bars), sf = scalpFeatures(c1Of(bars), c5.length >= 30 ? c5 : null);
  if (!sf) return null;
  return { inp: taroInp({ market: '', sf, book: fin(sp) ? { spreadPct: sp } : null, f: {} }, true), m5: sf.m5 ? 1 : 0 };
};
const scoreOf = (I, K, L) => {
  try {
    const r = taroScore(I.inp, K || knobs('TARO_CODE'), L || null);
    if (!fin(r?.score)) return null;
    const why = (r.ev || []).slice(0, 2).join(' · ').slice(0, 48) || '차트 특이점 없음';
    return { s: r.score, why, m5: I.m5 };
  } catch { return null; }
};
export function huntTaroScore(bars, { sp = null, K = null, L = null } = {}) {
  try { const I = inpOf(bars, sp); return I ? scoreOf(I, K, L) : null; } catch { return null; }
}
// 🔧 검사: 점수 두 개를 입력 한 번 만들어 계산 (봉 묶기·특징 계산 한 번) → { B, L } (L 무게 없으면 L null)
export function huntTaroScore2(bars, { sp = null, K = null, W = null } = {}) {
  try { const I = inpOf(bars, sp); return I ? { B: scoreOf(I, K, null), L: W ? scoreOf(I, K, W) : null } : { B: null, L: null }; } catch { return { B: null, L: null }; }
}
// 배운 무게 판 (짧은 해시 · 같은 무게면 같음)
export function tlvOf(W) {
  if (!W) return null;
  try { const s = JSON.stringify([W.w, W.mu, W.mix]); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); } catch { return null; }
}

// ── 증명 (순수) ────────────────────────────────────────────────────────────
// 하준 '확인 ✓' 그림자 줄 중 점수(k: B 기본 · L 배운 무게)·결과 있는 것 (시간 순 · since 뒤 줄만) → { t, m, net, tc }
export const tcRows = (rows = [], since = 0, k = 'B') => { const f = fld(k); return (rows || []).filter(r => r && r.ok && fin(r[f]) && fin(r.net) && fin(r.t) && r.t > (since || 0)).map(r => ({ t: r.t, m: r.m, net: r.net, tc: r[f], ...(k === 'L' && r.tlv ? { v: r.tlv } : {}) })).sort((a, b) => a.t - b.t); };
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
  const R = tcRows(rows, since, k), C = clusters(R, P), n = R.length, nc = C.length, nv = k === 'L' ? new Set(R.map(r => r.v).filter(Boolean)).size : 0;
  if (nc < P.minN) return { st: 'few', ok: false, n, nc, why: `그림자 ${nc}/${P.minN}` };
  const cut = Math.floor(nc * P.train), A = C.slice(0, cut), B = C.slice(cut), aA = clSt(A), nA = A.reduce((x, c) => x + c.length, 0);
  let best = null;
  for (const thr of P.grid) {
    const kk = keepCl(A, thr); if (kk.length < P.minKeep || kk.reduce((x, c) => x + c.length, 0) === nA) continue;
    const s = clSt(kk); if (fin(s.m) && (!best || s.m > best.s.m)) best = { thr, s };
  }
  const all = clSt(C), no = (why, o = {}) => ({ st: 'fail', ok: false, n, nc, nv, am: all.m, why, ...o });
  if (!best || !(best.s.m > aA.m)) return no('앞부분에서 거른 쪽이 안 나음');
  const kB = keepCl(B, best.thr), sB = clSt(kB), aB = clSt(B);
  const wf = { n: kB.length, m: sB.m, all: aB.m, ok: kB.length >= P.minKeepTest && sB.m > aB.m && sB.m > 0 };
  const K = keepCl(C, best.thr), sK = clSt(K), o = { thr: best.thr, km: sK.m, kn: K.reduce((x, c) => x + c.length, 0), kc: K.length, t: sK.t, wf };
  if (!(sK.m > all.m)) return no(`거른 쪽 ${pc(sK.m)} ≤ 전체 ${pc(all.m)}`, o);
  if (!(sK.m > 0)) return no(`거른 쪽 ${pc(sK.m)} ≤ 0`, o);
  if (!(sK.n >= 2 && sK.t >= P.tMin)) return no(`t ${sK.t} < ${P.tMin} (운일 수 있음)`, o);
  if (!wf.ok) return no(`뒤 시험 ${pc(sB.m)} (전체 ${pc(aB.m)} · ${kB.length}묶음) 못 넘음`, o);
  return { st: 'ok', ok: true, n, nc, nv, am: all.m, ...o, why: `기준 ${sgn(best.thr)}점 · 거른 쪽 ${pc(sK.m)} vs 전체 ${pc(all.m)} · t ${sK.t} · 뒤 시험 ${pc(sB.m)}${nv > 1 ? ` · 무게 ${nv}판 섞임` : ''}` };
}
// 증명 뒤 관문 켜고 산 실전 (시간 순) · k: 그 점수로 관문 켜고 산 것만 · old1: 예전 tg:1 도 셈 (기본: B · 학습 쓰는 중 옮김이면 L)
export function gatedTrades(trades = [], mode = null, since = 0, k = 'B', old1 = k === 'B') {
  const L = (trades || []).filter(t => t?.via === 'hunt' && (t.hu?.tg === k || (old1 && t.hu?.tg === 1)) && !t.gone && fin(t.pct) && (!mode || t.mode === mode) && Date.parse(t.at) >= (since || 0)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const last = new Map(); L.forEach((t, i) => { if (t.pid) last.set(t.pid, i); }); // 🔧 검사: 같은 보유(pid)는 한 번만
  return L.filter((t, i) => !t.pid || last.get(t.pid) === i);
}
// 📈 v225.6 예전 상태 옮기기 (한 번 · hs 를 고침 · 옮겼으면 true)
//  learnedOn: 옮길 때 학습 무게를 회의에 쓰는 중인가 (폰 저장 taroLearn.on) → 쓰는 중이면 예전 tc 줄은 둘 다에서 뺌
const isQ = v => fin(v) && Math.abs(v * 2 - Math.round(v * 2)) > 1e-9; // 0.25 단위 (배운 무게로만 나옴)
export function huntTaroMig(hs, learnedOn = false, P = HT) {
  if (!hs || hs.tgs) return false;
  const olds = [...(hs.rows || []), ...(hs.open || [])].filter(r => r && 'tc' in r && !('tcB' in r) && !('tcL' in r));
  const old = learnedOn || olds.some(r => isQ(r.tc)) ? 'skip' : 'B'; hs.tgOld = old;
  if (old === 'B') for (const r of olds) r.tcB = fin(r.tc) ? r.tc : null;
  const pv = hs.tg?.st === 'proven' && fin(hs.tg.thr) ? { ...hs.tg } : null; if (pv) delete pv.j;
  // 예전 관문은 끄지 않음: 기본으로 셀 수 있으면 B · 학습 쓰는 중이었으면 L (legacy) · 둘 다 새 줄로 t ≥ 2.0 다시 판정
  const B = old === 'B' && pv ? pv : { st: 'shadow' }, L = old === 'skip' && pv ? { ...pv, legacy: 1 } : { st: 'shadow' };
  hs.tgs = { B, L, use: '' };
  hs.tgn = { B: old === 'B' ? (hs.rows || []).filter(r => r?.ok && fin(r.tcB)).length : 0, L: 0 };
  if (B.st === 'proven') { // 옮길 때 한 번 t ≥ 2.0 판정 → 통과하면 wm·기준 (못 하면 그대로 · 다음 판정이 정함)
    const pf = huntTaroProof(hs.rows, P, B.rv || 0, 'B');
    if (pf.ok) Object.assign(B, { thr: pf.thr, wm: pf.wf.m, j: hs.tgn.B, why: pf.why });
  }
  hs.tgs.use = huntTaroUse(hs.tgs);
  delete hs.tg; delete hs.tgN;
  return true;
}
// 그림자 → 줄 점수 칸 (예전 tc 하나만 있는 그림자도 옮긴 규칙대로)
export function tcRowOf(s, hs) {
  const o = {};
  if ('tcB' in s || 'tcL' in s) { o.tcB = fin(s.tcB) ? s.tcB : null; o.tcL = fin(s.tcL) ? s.tcL : null; if (o.tcL !== null && s.tlv) o.tlv = s.tlv; }
  else if ('tc' in s) { o.tc = fin(s.tc) ? s.tc : null; if (hs?.tgOld === 'B' && !isQ(o.tc)) o.tcB = o.tc; }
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
    const L = gatedTrades(trades, mode, T.on, k, k === 'B' ? hs.tgOld !== 'skip' : hs.tgOld === 'skip').slice(-P.liveN), sum = L.reduce((a, t) => a + t.pct, 0);
    if (L.length >= P.liveN && sum < 0) {
      Object.assign(T, { st: 'shadow', j: N, on: 0, rv: now, at: now, why: `관문 켜고 산 실전 ${L.length}번 합계 ${pc(sum)} → 그림자로` });
      return { k, from, to: 'shadow', why: T.why };
    }
  }
  if (!(N >= P.minN) || (fin(T.j) && N < T.j + P.step)) return null;
  const pf = huntTaroProof(hs.rows, P, T.rv || 0, k);
  T.j = N; T.at = now; delete T.legacy; T.pf = { st: pf.st, n: pf.n, nc: pf.nc ?? null, nv: pf.nv ?? null, thr: pf.thr ?? null, km: pf.km ?? null, am: pf.am ?? null, t: pf.t ?? null, wf: pf.wf?.ok ? 1 : 0, wm: pf.wf?.m ?? null };
  if (pf.ok) { if (T.st !== 'proven') { T.on = now; } T.st = 'proven'; T.thr = pf.thr; T.wm = pf.wf.m; T.why = pf.why; }
  else { T.st = 'shadow'; T.on = 0; T.why = pf.why; }
  return T.st !== from ? { k, from, to: T.st, why: T.why } : null;
}
// 두 점수 판정 + 관문 점수 고름 (hs 를 고침 · 바뀌면 { ch: [{ k, from, to, why }], use, was } · 아니면 null)
export function huntTaroJudge(hs, trades = [], mode = null, now = Date.now(), P = HT) {
  if (!hs.tgs) huntTaroMig(hs, true, P); // 🔧 검사: 옮기지 않은 채 불리면 조심 쪽 (예전 tc 는 안 셈 · 예전 관문은 L legacy 로 유지)
  const G = hs.tgs, was = G.use || '', ch = TK.map(k => judgeK(hs, k, trades, mode, now, P)).filter(Boolean);
  const use = huntTaroUse(G); G.use = use; if (use !== was) G.useAt = now;
  return ch.length || use !== was ? { ch, use, was } : null;
}
// 관문이 이번에 실제로 쓸 점수 → { k: 관문(tg 에 적음), v: 점수, thr, by: 실제 점수 칸 'B'|'L' } | null
//  관문 점수(use)가 없으면: 다른 증명된 점수가 있으면 그것 · legacy L(예전 관문 옮김)이면 기본 점수를 예전 기준에 댐 · 둘 다 없으면 null (안 막음)
export function huntTaroPick(cfg, hs, tcs) {
  if (huntTaroModeOf(cfg) !== 'auto') return null;
  const G = hs?.tgs, k = G?.use, pv = x => G?.[x]?.st === 'proven' && fin(G[x].thr); if (!k || !pv(k)) return null;
  if (fin(tcs?.[k])) return { k, v: tcs[k], thr: G[k].thr, by: k };
  const o = k === 'L' ? 'B' : 'L';
  if (pv(o) && fin(tcs?.[o])) return { k: o, v: tcs[o], thr: G[o].thr, by: o };
  if (k === 'L' && G.L.legacy && fin(tcs?.B)) return { k: 'L', v: tcs.B, thr: G.L.thr, by: 'B' };
  return null;
}
// 관문: '' (삼) | '📈 민재 차트 낮음' · tcs = { B, L } · 관문 점수를 모르면 안 막음
export function huntTaroBlock(cfg, hs, tcs) {
  const p = huntTaroPick(cfg, hs, tcs);
  return p && p.v < p.thr ? '📈 민재 차트 낮음' : '';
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
        this.huTL = { at: now, K, W, v: tlvOf(W) };
      }
      const r = huntTaroScore2(bars, { sp, K: this.huTL.K, W: this.huTL.W }); if (r.L) { const v = this.huTL.v ?? (this.huTL.v = tlvOf(this.huTL.W)); if (v) r.v = v; }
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
