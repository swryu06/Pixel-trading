// 🌏 바이낸스 선행 (공개 시세, 키 없음, AI 0원)
//  세계에서 가장 큰 거래소라 코인 가격이 바이낸스에서 먼저 움직이고 빗썸이 몇 초~몇 분 늦게 따라오는 일이 많음.
//  업비트 선행과 같은 방식: 15초마다 두 거래소 가격을 받아, 바이낸스가 1분 새 먼저 크게 올랐는데 빗썸이 아직이면 신호.
//  바이낸스 달러 가격은 BTC 환산(빗썸 BTC 원화 ÷ 바이낸스 BTC 달러)으로 원화로 바꿈 → 환율·BTC 김프가 빠지고 코인별 차이만 남음.
//  그 차이를 '평소 차이'(최근 기록 중앙값)와 비교. 평소 차이가 ±8% 밖이면 이름만 같은 다른 코인일 수 있어 뺌. 바이낸스에 없는 국내 코인은 못 봄.
import { UpbitLead } from './upbit.js';
import { linkOk, linkFail, linkSeen, linkUntil, linkForget } from './links.js';

export const BINANCE = {
  everySec: 15, keepMin: 12, winSec: 60,
  leadPct: 0.5, followRatio: 0.5, gapPct: 0.3, dropPct: 0.5,
  cooldownMin: 30, maxMarkets: 60, timeoutMs: 10000, failMin: 10, failMax: 3, symbolsEveryMin: 60,
  gapSane: [-8, 8],
};
const BASE = 'https://api.binance.com';
let fails = 0;
export function _resetBinance() { fails = 0; linkForget('binance'); }
// 끊김·시간초과(아이폰이 화면 꺼질 때 요청을 끊음 포함)는 잠깐 문제 → 조용히 다음에 다시. 3번 연속이면 쉼
// 🔌 v170: 쉬는 시간은 30초 → 1분 → 2분 → 4분 → 최대 10분 (예전: 늘 10분). 바이낸스가 4xx·418·429 로 거절하면 10분 그대로 (Retry-After 가 더 길면 그만큼)
const isBlip = e => /abort|timeout|timed out|network|load failed|failed to fetch/i.test(`${e?.name} ${e?.message}`);

async function get(url, fetchImpl, now, soft = false) {
  if (linkUntil('binance') > now) throw new Error('잠시 쉼 (최근 실패)');
  try {
    const r = await fetchImpl(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(BINANCE.timeoutMs) });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status, retryAfter: r.headers?.get?.('retry-after') ?? null });
    const j = await r.json();
    if (!soft) { fails = 0; linkOk('binance', now); }
    return j;
  } catch (e) {
    if (soft) throw Object.assign(new Error(`넓힌 감시 시세 실패 (${e?.message || e})`), { soft: true }); // 📡 넓힌 감시: 실패해도 원래 감시는 안 쉼 (엔진이 따로 셈)
    if (isBlip(e) && ++fails < BINANCE.failMax) { linkSeen('binance', false, { now, err: e }); const q = new Error('잠깐 끊김'); q.quiet = true; throw q; }
    fails = 0;
    const waitMs = linkFail('binance', { now, status: e?.status || 0, retryAfter: e?.retryAfter, err: e, longMs: BINANCE.failMin * 60e3 });
    throw Object.assign(new Error(isBlip(e) ? `연결이 ${BINANCE.failMax}번 연속 끊김` : /^HTTP/.test(e.message) ? `거래소 응답 오류 (${e.message})` : '응답을 못 읽음'), { waitMs });
  }
}
// 바이낸스 USDT 마켓에 있는 코인 기호 (BTC, ETH …)
export async function bnSymbols({ fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now() } = {}) {
  const j = await get(`${BASE}/api/v3/ticker/price`, fetchImpl, now);
  return new Set((j || []).map(t => t.symbol).filter(s => /^[A-Z0-9]{1,12}USDT$/.test(s)).map(s => s.slice(0, -4)));
}
// 원하는 코인만 한 번에: { 'KRW-BTC': 달러 가격 }
export async function bnPrices(markets, { fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now(), soft = false } = {}) {
  if (!markets.length) return {};
  const syms = markets.map(m => m.slice(4) + 'USDT');
  const j = await get(`${BASE}/api/v3/ticker/price?symbols=${encodeURIComponent(JSON.stringify(syms))}`, fetchImpl, now, soft);
  return Object.fromEntries((j || []).filter(t => t.symbol?.endsWith('USDT')).map(t => [`KRW-${t.symbol.slice(0, -4)}`, +t.price]).filter(([, v]) => v > 0));
}
export class BinanceLead extends UpbitLead { constructor() { super(BINANCE); } }
// 달러 가격 → 원화 (BTC 환산). BTC 가격이 둘 다 있어야 함
export function toKRW(usd, btcKRW) {
  const fx = btcKRW > 0 && usd['KRW-BTC'] > 0 ? btcKRW / usd['KRW-BTC'] : null;
  return fx ? Object.fromEntries(Object.entries(usd).map(([m, v]) => [m, v * fx])) : null;
}
// 🌏 v175 김프: 바이낸스 USDT 마켓 전체 가격 한 번에 (/api/v3/ticker/price · 기호 없이 = 무게 4)
//  soft: 실패해도 바이낸스 선행 감시의 쉬는 시간은 안 건드림 (김프가 따로 5분 쉼) · 선행 감시가 쉬는 중이면 같이 쉼
export async function bnAll({ fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now() } = {}) {
  const j = await get(`${BASE}/api/v3/ticker/price`, fetchImpl, now, true);
  const out = {};
  for (const t of Array.isArray(j) ? j : []) { const s = String(t?.symbol || ''); if (/^[A-Z0-9]{1,15}USDT$/.test(s) && +t.price > 0) out[s.slice(0, -4)] = +t.price; }
  return out;
}
