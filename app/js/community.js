// 🗣 커뮤니티 심리 (영민 VIBE가 봄). 폰에서 바로 받는 공개 데이터, 키·비용 없음
//  1) 공포·탐욕 지수 (alternative.me): 코인 투자자 심리 0~100 (하루 단위)
//  2) 인기 검색 코인 (CoinGecko trending): 지금 사람들이 가장 많이 찾아보는 코인 15개
//  3) 코인별 커뮤니티 투표 (CoinGecko): 오늘 그 코인 페이지에서 "오른다"에 투표한 비율 · 관심 목록에 넣은 사람 수
//  4) 커뮤니티 글 (social.js): StockTwits · 4chan /biz/ · Bluesky · Mastodon 에서 코인 이야기 양·분위기
//  국내 커뮤니티(디시·코인판 등)는 공식 통로가 없어 쓰지 않습니다.
//  못 받으면 빈 값(모름)이고, 모르는 것은 악재가 아닙니다.
import { social, hasSocial } from './social.js';
const CG = 'https://api.coingecko.com/api/v3';
const FNG = 'https://api.alternative.me/fng/?limit=2';
const TTL = { fng: 60 * 60e3, trend: 10 * 60e3, coin: 30 * 60e3 };
const cache = { fng: null, trend: null, coin: new Map(), ids: new Map() };

// 🦎 CoinGecko 공용 간격 (무료 요청 한도 · 📊 시총 mcap.js 와 같이 씀): 마지막 요청 시각 · 429(한도) 뒤 쉴 때까지
export const cgGate = { last: 0, until: 0 };
async function getJSON(url, fetchImpl) {
  const cg = url.startsWith(CG);
  if (cg) { cgGate.last = Date.now(); cgLast = Date.now(); } // 🦎 📊 시총 · 🧩 테마 목록과 같은 간격
  const r = await fetchImpl(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) { if (cg && r.status === 429) cgGate.until = Date.now() + 2 * 60e3; throw new Error(`HTTP ${r.status}`); }
  return r.json();
}
// 🧩 CoinGecko 공용 간격 (무료 한도 ≈ 1분에 몇 번): 회의 때 영민이 부른 것 · 테마 목록 받기 모두 마지막 부른 시각을 같이 씀
//  cgFree: 마지막 CoinGecko 요청 뒤 CG_GAP_MS 지났나 · cgJSON: 간격이 안 됐으면 부르지 않고 null (기다리지 않음) · 됐으면 부르고 시각을 남김
export const CG_BASE = CG, CG_GAP_MS = 20e3;
let cgLast = 0;
export const cgLastAt = () => cgLast;
export const cgFree = (now = Date.now()) => !(now - cgLast < CG_GAP_MS) || cgLast > now + 60e3; // 시계가 뒤로 갔으면(폰 시간 바뀜) 막지 않음
export async function cgJSON(path, fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now()) {
  if (!cgFree(now)) return null;
  cgLast = now;
  const r = await fetchImpl(CG + path, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(8000) });
  cgLast = Math.max(cgLast, now);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export function _resetCg() { cgLast = 0; }
const fresh = (x, ttl, now) => x && now - x.at < ttl;

export async function fearGreed(fetchImpl, now = Date.now()) {
  if (fresh(cache.fng, TTL.fng, now)) return cache.fng.v;
  const j = await getJSON(FNG, fetchImpl);
  const [a, b] = j.data || [];
  const v = a ? { value: +a.value, label: a.value_classification, yesterday: b ? +b.value : null } : null;
  cache.fng = { at: now, v };
  return v;
}
export async function trending(fetchImpl, now = Date.now()) {
  if (fresh(cache.trend, TTL.trend, now)) return cache.trend.v;
  const j = await getJSON(`${CG}/search/trending`, fetchImpl);
  const v = (j.coins || []).map((c, i) => ({ rank: i + 1, symbol: String(c.item?.symbol || '').toUpperCase(), name: c.item?.name || '', id: c.item?.id || '' }));
  cache.trend = { at: now, v };
  return v;
}
// 빗썸 기호 → CoinGecko id. 기호가 같고 영문 이름이 같은 것을 먼저, 없으면 시가총액 순위가 가장 높은 것
export function pickId(coins, sym, en = '') {
  const same = (coins || []).filter(c => String(c.symbol).toUpperCase() === sym);
  if (!same.length) return null;
  const byName = same.find(c => en && String(c.name).toLowerCase() === en.toLowerCase());
  if (byName) return byName.id;
  return same.slice().sort((a, b) => (a.market_cap_rank ?? 1e9) - (b.market_cap_rank ?? 1e9))[0].id;
}
async function coinId(sym, en, fetchImpl) {
  if (cache.ids.has(sym)) return cache.ids.get(sym);
  const j = await getJSON(`${CG}/search?query=${encodeURIComponent(sym)}`, fetchImpl);
  const id = pickId(j.coins, sym, en);
  cache.ids.set(sym, id);
  return id;
}
async function coinVotes(sym, en, fetchImpl, now) {
  const c = cache.coin.get(sym);
  if (fresh(c, TTL.coin, now)) return c.v;
  const id = await coinId(sym, en, fetchImpl);
  if (!id) { cache.coin.set(sym, { at: now, v: null }); return null; }
  const j = await getJSON(`${CG}/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=true&developer_data=false&sparkline=false`, fetchImpl);
  const up = j.sentiment_votes_up_percentage, down = j.sentiment_votes_down_percentage;
  const v = Number.isFinite(up) ? { upPct: +up.toFixed(1), downPct: Number.isFinite(down) ? +down.toFixed(1) : null, watchlist: j.watchlist_portfolio_users ?? null } : null;
  cache.coin.set(sym, { at: now, v });
  return v;
}

// picks: [{market, name, en}] → { fearGreed, trendingTop, coins: {market: {trendingRank, votes}}, errors[] }
export async function community(picks, { fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now(), cfg = {}, withSocial = true } = {}) {
  const errors = [];
  const soP = withSocial ? social(picks, cfg, { fetchImpl, now }).catch(e => ({ coins: {}, status: [], ok: false, err: e.message })) : Promise.resolve(null);
  const safe = (p, label) => p.catch(e => { errors.push(`${label}: ${e.message}`); return null; });
  const [fg, tr] = await Promise.all([safe(fearGreed(fetchImpl, now), '공포·탐욕 지수'), safe(trending(fetchImpl, now), '인기 검색')]);
  const coins = {};
  for (const p of picks) { // 차례로 (무료 API 요청 한도)
    const sym = p.market.replace(/^KRW-/, '');
    const votes = await safe(coinVotes(sym, p.en || '', fetchImpl, now), `${p.name} 투표`);
    const t = (tr || []).find(x => x.symbol === sym);
    coins[p.market] = { trendingRank: t ? t.rank : null, votes };
  }
  const so = await soP;
  for (const p of picks) if (Object.keys(so?.coins?.[p.market] || {}).length) coins[p.market].social = so.coins[p.market];
  return { fearGreed: fg, trendingTop: (tr || []).slice(0, 15).map(t => t.symbol), coins, errors, socialStatus: so?.status || [], ok: !!(fg || tr || so?.ok) };
}
// 코인에 커뮤니티 자료가 하나라도 있나 (없으면 그 코인 점수는 0점)
export const hasCommunity = c => !!(c && (c.trendingRank || c.votes || hasSocial(c.social)));
export function _reset() { cache.fng = null; cache.trend = null; cache.coin.clear(); cache.ids.clear(); }
