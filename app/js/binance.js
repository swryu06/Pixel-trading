// 🌏 바이낸스 선행 (공개 시세, 키 없음, AI 0원)
//  세계에서 가장 큰 거래소라 코인 가격이 바이낸스에서 먼저 움직이고 빗썸이 몇 초~몇 분 늦게 따라오는 일이 많음.
//  업비트 선행과 같은 방식: 15초마다 두 거래소 가격을 받아, 바이낸스가 1분 새 먼저 크게 올랐는데 빗썸이 아직이면 신호.
//  바이낸스 달러 가격은 BTC 환산(빗썸 BTC 원화 ÷ 바이낸스 BTC 달러)으로 원화로 바꿈 → 환율·BTC 김프가 빠지고 코인별 차이만 남음.
//  그 차이를 '평소 차이'(최근 기록 중앙값)와 비교. 평소 차이가 ±8% 밖이면 이름만 같은 다른 코인일 수 있어 뺌. 바이낸스에 없는 국내 코인은 못 봄.
import { UpbitLead } from './upbit.js';

export const BINANCE = {
  everySec: 15, keepMin: 12, winSec: 60,
  leadPct: 0.5, followRatio: 0.5, gapPct: 0.3, dropPct: 0.5,
  cooldownMin: 30, maxMarkets: 60, timeoutMs: 6000, failMin: 10, symbolsEveryMin: 60,
  gapSane: [-8, 8],
};
const BASE = 'https://api.binance.com';
let downUntil = 0;
export function _resetBinance() { downUntil = 0; }

async function get(url, fetchImpl, now) {
  if (downUntil > now) throw new Error('잠시 쉼 (최근 실패)');
  try {
    const r = await fetchImpl(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(BINANCE.timeoutMs) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) { downUntil = now + BINANCE.failMin * 60e3; throw e; }
}
// 바이낸스 USDT 마켓에 있는 코인 기호 (BTC, ETH …)
export async function bnSymbols({ fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now() } = {}) {
  const j = await get(`${BASE}/api/v3/ticker/price`, fetchImpl, now);
  return new Set((j || []).map(t => t.symbol).filter(s => /^[A-Z0-9]{1,12}USDT$/.test(s)).map(s => s.slice(0, -4)));
}
// 원하는 코인만 한 번에: { 'KRW-BTC': 달러 가격 }
export async function bnPrices(markets, { fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now() } = {}) {
  if (!markets.length) return {};
  const syms = markets.map(m => m.slice(4) + 'USDT');
  const j = await get(`${BASE}/api/v3/ticker/price?symbols=${encodeURIComponent(JSON.stringify(syms))}`, fetchImpl, now);
  return Object.fromEntries((j || []).filter(t => t.symbol?.endsWith('USDT')).map(t => [`KRW-${t.symbol.slice(0, -4)}`, +t.price]).filter(([, v]) => v > 0));
}
export class BinanceLead extends UpbitLead { constructor() { super(BINANCE); } }
// 달러 가격 → 원화 (BTC 환산). BTC 가격이 둘 다 있어야 함
export function toKRW(usd, btcKRW) {
  const fx = btcKRW > 0 && usd['KRW-BTC'] > 0 ? btcKRW / usd['KRW-BTC'] : null;
  return fx ? Object.fromEntries(Object.entries(usd).map(([m, v]) => [m, v * fx])) : null;
}
