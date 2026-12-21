// 🗣 커뮤니티 심리 (영민 VIBE가 봄). 폰에서 바로 받는 공개 데이터, 키·비용 없음
//  1) 공포·탐욕 지수 (alternative.me): 코인 투자자 심리 0~100 (하루 단위)
//  2) 인기 검색 코인 (CoinGecko trending): 지금 사람들이 가장 많이 찾아보는 코인 15개
//  3) 코인별 커뮤니티 투표 (CoinGecko): 오늘 그 코인 페이지에서 "오른다"에 투표한 비율 · 관심 목록에 넣은 사람 수
//  4) 커뮤니티 글 (social.js): StockTwits · 4chan /biz/ · Bluesky · Mastodon 에서 코인 이야기 양·분위기
//  국내 커뮤니티(디시·코인판 등)는 공식 통로가 없어 쓰지 않습니다.
//  못 받으면 빈 값(모름)이고, 모르는 것은 악재가 아닙니다.
import { social, hasSocial } from './social.js';
import { linkOk, linkSeen } from './links.js'; // 🔌 v170 불빛 기록만
const CG = 'https://api.coingecko.com/api/v3';
const FNG = 'https://api.alternative.me/fng/?limit=2';
const TTL = { fng: 60 * 60e3, trend: 10 * 60e3, coin: 30 * 60e3 };
const cache = { fng: null, trend: null, coin: new Map(), ids: new Map() };

// 🦎 CoinGecko 공용 문 하나 (무료 요청 한도 · 키 없음): 영민 회의 자료(이 파일) · 📊 시총(mcap.js) · 🧩 테마 목록(themelane.js)이 모두 이 문으로
//  · 배경 요청(시총 쪽 · 테마 목록)은 CGQ.gapMs(20초)에 한 번만 · 기다리지 않음: 차례가 아니면 그 틱은 건너뜀 (cgFree → cgJSON / cgTake)
//    → 시총 4쪽 · 테마 16개가 켜자마자 몰리지 않고 20초에 하나씩 · 앱을 켠 뒤 CGQ.bootMs(60초)는 배경 요청 안 함 (엔진 start → cgHold)
//  · 회의 자료(인기 검색 · 코인 검색·투표)는 회의를 기다리게 하지 않으려 간격을 안 기다리지만, 부른 시각을 남겨 배경 요청이 그 뒤 20초 비켜 줌
//  · 429(한도)는 누가 받든 모두 쉼: 2분 → 4 → 8 → 16 → 30분 (Retry-After 가 더 길면 그만큼 · 30분까지) · 쉬는 동안 회의 자료도 안 부름(모름 = 0점) · 한 번 성공하면 다시 2분부터
//  하루 요청 수 (최악 계산):
//   배경 평소 = 시총 4쪽 × 하루 4번(6시간) 16 + 테마 16개 × 하루 한 번 16 = 32번
//   배경 최악 (계속 실패 · 429 아님) = 시총 10분마다 1번 144 + 테마 16개 × 1시간마다 384 = 528번 (20초 간격이라 하루 4,320번을 넘을 수 없음)
//   회의 자료 = 인기 검색 10분 캐시 → 최대 144번 + 후보마다 투표 30분 캐시(+ 처음 한 번 검색 · 앱 켜 있는 동안 기억)
//    → 회의 n번 × 후보 k개면 최대 n × 2k (스캘핑 하루 약 39번 × 3개 ≈ 234번 · 같은 코인이 30분 안에 다시 오면 0번)
//   합계 평소 ≈ 32 + 144 + 234 ≈ 410번/일 이하 · 최악 ≈ 528 + 144 + 234 ≈ 906번/일 (1분에 약 0.6번)
export const CG_BASE = CG;
export const CGQ = Object.freeze({ gapMs: 20e3, bootMs: 60e3, back0Ms: 2 * 60e3, backMaxMs: 30 * 60e3, timeoutMs: 8e3, skewMs: 60e3 });
export const CG_GAP_MS = CGQ.gapMs;
// last: 마지막 CoinGecko 요청 시각 (누가 했든) · until: 429 뒤 모두 쉴 때까지 · hits: 연속 429 수 · from: 켠 직후 배경 요청 안 할 때까지 · who: 마지막 배경 요청
export const cgGate = { last: 0, until: 0, hits: 0, from: 0, who: '' };
// 폰 시계가 뒤로 가면(시간 바뀜) 옛 값이 오래 막지 않게: 지금보다 한참 뒤 값은 없는 것으로
const ahead = (t, now, max) => t > now + max;
// 배경 요청을 못 하는 이유 ('' = 됨): 'cg' 429 쉼 · 'boot' 켠 직후 · 'gap' 20초 안
export function cgWhy(now = Date.now()) {
  const g = cgGate;
  if (now < (g.until || 0) && !ahead(g.until, now, CGQ.backMaxMs + CGQ.skewMs)) return 'cg';
  if (now < (g.from || 0) && !ahead(g.from, now, CGQ.bootMs + CGQ.skewMs)) return 'boot';
  if (now - (g.last || 0) < CGQ.gapMs && !ahead(g.last, now, CGQ.skewMs)) return 'gap';
  return '';
}
export const cgFree = (now = Date.now()) => !cgWhy(now);
export const cgLastAt = () => cgGate.last;
export const cgResting = (now = Date.now()) => now < (cgGate.until || 0) && !ahead(cgGate.until, now, CGQ.backMaxMs + CGQ.skewMs);
// 차례 잡기 (부르기 직전): 시각을 남김
export function cgTake(who = '', now = Date.now()) { cgGate.last = Math.max(ahead(cgGate.last, now, CGQ.skewMs) ? 0 : cgGate.last || 0, now); cgGate.who = who; }
// 응답 보기: 429 → 모두 쉼 (두 배씩 · 30분까지 · Retry-After 초) · 성공 → 다시 2분부터 · 그 밖의 오류는 쉼 안 늘림
export function cgSaw(status, now = Date.now(), retryAfter = null) {
  if (status === 429) {
    cgGate.hits = Math.min(10, (cgGate.hits || 0) + 1);
    const ra = Number.isFinite(+retryAfter) && +retryAfter > 0 ? +retryAfter * 1e3 : 0;
    const ms = Math.min(CGQ.backMaxMs, Math.max(CGQ.back0Ms * 2 ** (cgGate.hits - 1), ra));
    cgGate.until = Math.max(cgResting(now) ? cgGate.until : 0, now + ms);
  } else if (status >= 200 && status < 300) cgGate.hits = 0;
  if (status >= 200 && status < 300) linkOk('cg', now); else linkSeen('cg', false, { now, status, err: `HTTP ${status}` }); // 🔌 v170 기록만 (쉼은 위 cgGate 가 정함)
}
// 켠 직후 배경 요청 쉬기 (엔진 start): 회의 자료가 먼저 · 시총·테마가 같이 몰리지 않게
export function cgHold(now = Date.now(), ms = CGQ.bootMs) { cgGate.from = Math.max(ahead(cgGate.from, now, CGQ.bootMs + CGQ.skewMs) ? 0 : cgGate.from || 0, now + ms); }
const retryOf = r => { try { return r?.headers?.get?.('retry-after') ?? null; } catch { return null; } };
const sigT = ms => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {});
// 배경 요청 하나 (차례가 아니면 부르지 않고 null · 기다리지 않음) · 응답이 오류면 던짐 (429면 모두 쉼)
export async function cgJSON(path, fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now(), who = '') {
  if (!cgFree(now)) return null;
  cgTake(who, now);
  const r = await fetchImpl(CG + path, { cache: 'no-store', credentials: 'omit', ...sigT(CGQ.timeoutMs) });
  cgSaw(r?.status ?? (r?.ok ? 200 : 0), now, retryOf(r));
  if (!r?.ok) throw new Error(`HTTP ${r?.status}`);
  return r.json();
}
export function _resetCg() { Object.assign(cgGate, { last: 0, until: 0, hits: 0, from: 0, who: '' }); }
async function getJSON(url, fetchImpl) {
  const cg = url.startsWith(CG), now = Date.now();
  if (cg) {
    if (cgResting(now)) throw new Error('CoinGecko 요청 한도로 잠시 쉼'); // 429 뒤: 회의 자료도 안 부름 (모름 = 0점)
    cgTake('meet', now); // 🦎 배경 요청(📊 시총 · 🧩 테마 목록)이 20초 비켜 줌
  }
  const r = await fetchImpl(url, { cache: 'no-store', ...sigT(CGQ.timeoutMs) });
  if (cg) cgSaw(r?.status ?? (r?.ok ? 200 : 0), Date.now(), retryOf(r));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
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
