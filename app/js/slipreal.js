// 📏 v228.41 실제 미끄러짐 측정 → 비용 자동 보정 (실전 체결만 · 모의는 안 적음)
//  · 체결마다 (broker 매수·매도 끝): 미끄러짐 % = 매수: 체결 평균 ÷ 결정 가격 − 1 · 매도: 1 − 체결 평균 ÷ 결정 가격 (불리하면 +)
//    결정 가격 = 매수: 길이 정한 값(신호·매도호가 · 넓은 호가로 기다렸으면 그 뒤 값) · 매도: 팔기로 한 값(매수호가·손절선)
//  · 코인별 최근 30건 + 전체 최근 30건 (pt.slipReal · 💾 백업 LEVER_KEYS)
//  · slipFor(코인) = 코인 평균을 전체 평균 쪽으로 당김 (k=10) → [⚙ 미끄러짐, 0.6%] 로 자름 · 전체 5건부터 · 설정값보다 낮게는 절대 안 함 (사기만 더 엄해짐)
//  · 손절류 매도(급락 중 손절선 대비)는 적기만 하고 평균엔 안 넣음 (감시 간격 동안 떨어진 몫이 섞임 · v200 📏 과 같은 규칙)
//  · ⚙ slipAuto 'auto'(기본) | 'off' (끄면 예전 그대로)
import { load, save } from './store.js';

export const SR = Object.freeze({ key: 'slipReal', keep: 30, k: 10, minAll: 5, cap: 0.6, lo: -1, hi: 2, coins: 80, ttlMs: 5e3 });
const fin = Number.isFinite;
const STOP_WHY = new Set(['stop', 'trailstop', 'scalpmax', 'cutoff', 'scoutavoid']);
const empty = () => ({ all: [], by: {} });
let memo = null; // { at, d } 짧게 (비용 계산이 코인마다 불러도 매번 안 풂)
export function srLoad(fresh = false) {
  const t = Date.now();
  if (!fresh && memo && t - memo.at < SR.ttlMs && t >= memo.at) return memo.d;
  let d = empty();
  try { const v = load(SR.key, null); if (v && typeof v === 'object' && !Array.isArray(v)) d = { all: Array.isArray(v.all) ? v.all : [], by: v.by && typeof v.by === 'object' && !Array.isArray(v.by) ? v.by : {} }; } catch { d = empty(); }
  memo = { at: t, d };
  return d;
}
export const srReset = () => { memo = null; };
// 한 건 % (불리하면 +)
export const slipPctOf = (side, ref, avg) => (ref > 0 && avg > 0 ? +((side === 'buy' ? avg / ref - 1 : 1 - avg / ref) * 100).toFixed(4) : null);
// 체결 한 건 적기 · 돌려줌: % (안 적었으면 null)
export function slipNote({ side, market, ref, avg, mode = 'live', why = '', at = Date.now() } = {}) {
  if (mode !== 'live') return null; // 모의는 안 적음
  if (!['buy', 'sell'].includes(side) || !/^KRW-[A-Z0-9]{1,20}$/.test(market || '')) return null;
  const p = slipPctOf(side, +ref, +avg);
  if (!fin(p) || Math.abs(p) > 20) return null; // 엉뚱한 값 (가격 단위 착오 등)
  const x = { p, s: side === 'buy' ? 'b' : 's', at, ...(side === 'sell' && STOP_WHY.has(why) ? { st: 1 } : {}) };
  try {
    const d = srLoad(true), by = { ...d.by };
    by[market] = [...(Array.isArray(by[market]) ? by[market] : []), x].slice(-SR.keep);
    const ks = Object.keys(by);
    if (ks.length > SR.coins) { ks.sort((a, b) => (by[a].at?.(-1)?.at || 0) - (by[b].at?.(-1)?.at || 0)); for (const k of ks.slice(0, ks.length - SR.coins)) if (k !== market) delete by[k]; }
    save(SR.key, { all: [...d.all, { ...x, m: market }].slice(-SR.keep), by });
    memo = null;
  } catch { /* 기록 못 해도 매매 그대로 */ }
  return p;
}
const usable = x => x && fin(+x.p) && !x.st;
const meanOf = xs => { const a = xs.map(x => Math.max(SR.lo, Math.min(SR.hi, +x.p))); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; };
const baseOf = cfg => (fin(+cfg?.slippagePct) && +cfg.slippagePct >= 0 ? +cfg.slippagePct : 0.05);
// 전체 평균 { v, n } (평균에 쓰는 건만)
export function slipAll(d = srLoad()) { const xs = d.all.filter(usable); return { v: meanOf(xs), n: xs.length }; }
// 이 코인 한쪽 미끄러짐 % (null = 아직 안 씀: 꺼짐 · 전체 5건 전)
export function slipFor(cfg = {}, market = '', d = srLoad()) {
  if (cfg?.slipAuto === 'off') return null;
  const g = slipAll(d);
  if (g.n < SR.minAll || g.v == null) return null;
  const mine = market && Array.isArray(d.by[market]) ? d.by[market].filter(usable) : [], n = mine.length;
  const v = n ? (n * meanOf(mine) + SR.k * g.v) / (n + SR.k) : g.v;
  const base = baseOf(cfg);
  return +Math.max(base, Math.min(SR.cap, v)).toFixed(4); // 설정값보다 낮게는 안 함 · 0.6% 위로도 안 함
}
// 📋 한 줄
export function slipRealText(cfg = {}, d = srLoad()) {
  const g = slipAll(d), base = baseOf(cfg), f = v => (+v).toFixed(2);
  const use = slipFor(cfg, '', d);
  const tail = cfg?.slipAuto === 'off' ? ' · ⚙ 자동 보정 끔' : g.n < SR.minAll ? ` · ${SR.minAll}건부터 비용에 씀` : use > base ? ` · 계산엔 ${f(use)}%` : ' · 가정보다 작아 가정 그대로';
  return `📏 실제 미끄러짐 평균 ${g.v == null ? '—' : f(g.v) + '%'} (${g.n}건) · 가정 ${f(base)}%${tail}`;
}
