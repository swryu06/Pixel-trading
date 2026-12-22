// 🔬 v200 실제 슬리피지 측정: 실전 체결마다 { 주문 때 본 가격(결정 가격) · 보낼 때 1호가(매수·매도) · 체결 평균가 · 방향 · 코인 · 금액 · 호가 차이 }
//  · 슬리피지(%, 불리한 쪽 +) = 매수: 체결 ÷ 결정 − 1 · 매도: 1 − 체결 ÷ 결정
//  · 튼튼한 평균: ±1% 로 자르고 위아래 10% 버린 평균 → 0.05%(⚙ slippagePct) 쪽으로 당김: (n × 평균 + 10 × 0.05) ÷ (n + 10)
//  · 코인별은 10건 이상일 때만 믿음 · 아니면 전체 · 기록이 없으면 설정값 (예전과 같음)
//  · 손절류 매도는 '손절선 가격' 기준이라 떨어지는 동안 밀린 게 섞임 → 기록만 · 학습엔 안 씀 (예전 📏 과 같은 규칙)
//  · 비용은 한 곳: costOf(코인) = 왕복 수수료 + 배운 슬리피지 × 2 (지금 호가 차이가 더 크면 그것) + 1호가보다 큰 주문은 조금 더
import { load, save } from './store.js';
import { roundTrip, recordSlip } from './journal.js';
import { bookNow } from './book.js';

export const SLP = Object.freeze({ prior: 0.05, minCoin: 10, k: 10, keep: 400, recentCoin: 40, recentAll: 200, trim: 0.1, clip: 1, cap: 1, impactMax: 0.5 });
const fin = Number.isFinite;
const STOP_WHY = new Set(['stop', 'trailstop', 'scalpmax', 'cutoff', 'scoutavoid']);
export const learnFill = x => !!x && fin(x.pct) && (x.side === 'buy' || (x.why && !STOP_WHY.has(x.why)));
export const fills = () => { try { const v = load('fills', []); return Array.isArray(v) ? v : []; } catch { return []; } };
export const priorOf = cfg => (fin(+cfg?.slippagePct) && cfg.slippagePct >= 0 ? +cfg.slippagePct : SLP.prior);

// 체결 한 건 기록 · 돌려줌: 슬리피지 %
export function recordFill({ market, side, ref, avg, bid, ask, krw, why, at = Date.now(), sp } = {}) {
  if (!(ref > 0 && avg > 0) || !/^KRW-/.test(market || '') || !['buy', 'sell'].includes(side)) return null;
  const pct = +((side === 'buy' ? avg / ref - 1 : 1 - avg / ref) * 100).toFixed(4);
  const s = fin(sp) ? sp : bid > 0 && ask >= bid ? (ask - bid) / ((ask + bid) / 2) * 100 : null;
  const x = { m: market, side, ref: +ref, avg: +avg, pct, at, ...(bid > 0 ? { bid: +bid } : {}), ...(ask > 0 ? { ask: +ask } : {}), ...(fin(s) ? { sp: +s.toFixed(4) } : {}), ...(krw > 0 ? { krw: Math.round(krw) } : {}), ...(side === 'sell' && why ? { why } : {}) };
  try { save('fills', [...fills(), x].slice(-SLP.keep)); } catch { /* 기록 못 해도 매매 그대로 */ }
  return pct;
}
// 엔진 체결 자리에서 한 줄: 예전 📏 기록(J.recordSlip) + 새 기록 · f: 브로커 결과 (avg · ob{bid,ask} · cost/proceeds · qty)
export function noteFill(market, side, ref, f, why) {
  if (!f?.uuid) return null;
  try { recordSlip(market, side, ref, f.avg, Date.now(), side === 'sell' ? why : undefined); } catch { /* 예전 기록 */ }
  const ob = f.ob || bookNow(market) || {};
  return recordFill({ market, side, ref, avg: f.avg, bid: ob.bid, ask: ob.ask, krw: f.cost || (f.qty > 0 && f.avg > 0 ? f.qty * f.avg : 0), why });
}

// 튼튼한 평균: ±1% 로 자르고 위아래 10% 버림
export function robustMean(vals) {
  const a = (vals || []).filter(fin).map(v => Math.max(-SLP.clip, Math.min(SLP.clip, v))).sort((x, y) => x - y);
  if (!a.length) return null;
  const cut = a.length >= 5 ? Math.floor(a.length * SLP.trim) : 0, b = a.slice(cut, a.length - cut);
  return b.reduce((s, v) => s + v, 0) / b.length;
}
export const shrink = (m, n, prior, k = SLP.k) => (n * m + k * prior) / (n + k);
// 배운 한쪽 슬리피지 { v(%), src: 'coin'|'all'|'prior', n }
export function slipModel(cfg = {}, market = '', list = fills()) {
  const prior = priorOf(cfg);
  if (cfg?.slipLearn === false) return { v: prior, src: 'prior', n: 0 };
  const xs = list.filter(learnFill);
  if (!xs.length) return { v: prior, src: 'prior', n: 0 };
  const mine = market ? xs.filter(x => x.m === market).slice(-SLP.recentCoin) : [];
  const use = mine.length >= SLP.minCoin ? mine : xs.slice(-SLP.recentAll), m = robustMean(use.map(x => x.pct));
  const v = Math.max(0, Math.min(SLP.cap, shrink(m, use.length, prior)));
  return { v: +v.toFixed(4), src: use === mine ? 'coin' : 'all', n: use.length };
}
// 💸 왕복 비용 % (한 곳) · o.spreadPct: 알면 넣음 · o.krw: 주문 금액 (1호가보다 크면 그 너머만큼 조금 더)
export function costOf(market, cfg = {}, { spreadPct = null, krw = 0, now = Date.now(), book = true } = {}) { // book:false = 지금 호가는 안 봄 (1년 시험 같은 지난 성적)
  const b = market && book ? bookNow(market, now) : null;
  const sp = Math.max(0, fin(+spreadPct) ? +spreadPct : 0, b?.sp || 0);
  let rt = roundTrip(cfg, market, sp);
  if (b && krw > 0 && b.depth > 0 && krw > b.depth) rt += Math.min(SLP.impactMax, (b.sp / 2) * (krw / b.depth - 1));
  return +rt.toFixed(3);
}
// 📋 현황판 한 줄: 평균 슬리피지 0.03% (매수 0.04 · 매도 0.02, n건)
export function slipBoardText(cfg = {}, list = fills(), bk = {}) {
  const xs = list.filter(learnFill), f = v => (v == null ? '—' : (+v).toFixed(2));
  const all = robustMean(xs.map(x => x.pct)), by = s => robustMean(xs.filter(x => x.side === s).map(x => x.pct));
  const g = slipModel(cfg, '', list);
  const book = bk.ok || bk.skip ? ` · 📖 넓은 호가 기다려 산 ${bk.ok || 0}번 · 안 산 ${bk.skip || 0}번` : '';
  if (!xs.length) return `🔬 평균 슬리피지 — (실전 체결 0건 · 계산엔 설정 ${f(priorOf(cfg))}%)${book}`;
  return `🔬 평균 슬리피지 ${f(all)}% (매수 ${f(by('buy'))} · 매도 ${f(by('sell'))}, ${xs.length}건) · 계산엔 ${f(g.v)}% (설정 ${f(priorOf(cfg))}% 쪽으로 당김 · 코인별은 ${SLP.minCoin}건부터)${book}`;
}
