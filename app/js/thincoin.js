// 🪙 v203 거래대금 하위 코인 일부 포함 (코드 · AI 0원 · 이미 받는 호가만 · 요청 0)
//  하루 거래대금이 문턱(⚙ wideMinKRW · 기본 3억 / 예전 1억)보다 작아도 아래를 다 넘으면 후보 풀에 넣음
//   · 24시간 거래대금 ≥ 낮은 바닥 (문턱의 절반 · 최대 3억 · 1억 아래로는 안 내림)
//   · 지금 1호가 차이 ≤ 0.15%
//   · 1~3호가 깊이(매수·매도 중 얕은 쪽) ≥ 살 금액 × 5 (팔 때도 밀리지 않게)
//   · 최대 5개 · 살 자리(📐 기대 수익 ≥ 문턱)가 있을 때만 회의 후보 · 크기 ×0.5
//  ⚙ thinCoins: 끄면 예전 그대로
import { wideOn, wideMin } from './widescan.js';
const fin = Number.isFinite;
export const THIN = Object.freeze({ spMax: 0.15, depthK: 5, lvl: 3, low: 3e8, floor0: 5e7, max: 5, size: 0.5 });
export const thinOn = cfg => cfg?.thinCoins !== false && cfg?.style === 'scalp' && cfg?.coinMode !== 'only';
// 낮은 바닥: 문턱 × 0.5 (최대 3억 · 최소 0.5억) · 🔧 v203 검사: 문턱이 1억이면 예전엔 바닥도 1억이라 늘 빈 목록이었음
export const thinLow = floor => Math.max(THIN.floor0, Math.min(THIN.low, (fin(floor) ? floor : THIN.floor0) * 0.5));
// 1~n 호가 깊이 (원) · 매수·매도 중 얕은 쪽
export function depthOf(ob, n = THIN.lvl) {
  const us = (ob?.orderbook_units || []).slice(0, n);
  if (us.length < n) return 0;
  let a = 0, b = 0;
  for (const u of us) { a += (+u.ask_price || 0) * (+u.ask_size || 0); b += (+u.bid_price || 0) * (+u.bid_size || 0); }
  return Math.min(a, b);
}
// 지금 거래대금 문턱 (스캔과 같음: 🔭 넓은 훑기 = ⚙ wideMinKRW · 아니면 1억)
export const thinFloor = cfg => (cfg?.style === 'scalp' && wideOn(cfg) ? wideMin(cfg) : 1e8);
// 살 금액 (원): sizePlan 이 쓰는 가장 큰 값 = 자본 × 2(최대) × 한 종목 한도 × 0.5 (이 코인은 크기 ×0.5 · 바닥도 ×0.5)
//  🔧 v203 검사: 예전엔 자본 × 한도 × 0.5 라 실제 주문보다 작게 잡혀 깊이 여유가 5배가 아니라 2.5배까지 내려갈 수 있었음
export const thinOrder = cfg => Math.max(5000, (+cfg?.capitalKRW || 0) * 2 * (fin(+cfg?.maxPositionPct) ? +cfg.maxPositionPct : 20) / 100 * THIN.size);
// tradable: 거래대금 내림차순 티커 · floor: 지금 문턱 · spreads/depth: {market: %/원} · pool: 이미 들어간 코인
export function thinPick(tradable, { floor, spreads = {}, depth = {}, order = 0, pool = [] } = {}) {
  const lo = thinLow(floor), inP = new Set(pool), out = [];
  for (const t of tradable || []) {
    const m = t.market, v = +t.acc_trade_price_24h;
    if (inP.has(m) || !(v < floor) || !(v >= lo)) continue;
    if (!(spreads[m] <= THIN.spMax)) continue;
    if (!(depth[m] >= THIN.depthK * order) || !(order > 0)) continue;
    out.push(m);
    if (out.length >= THIN.max) break;
  }
  return out;
}
