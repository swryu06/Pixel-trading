// NOVA 뉴스: 한국 언론 RSS (AWS 전달 서버의 /news/* 경로로 받음)
// 원본 TradingAgents 처럼 "정해진 곳에서 기사 목록을 받아 오고, AI는 호재/악재 표시와 판단만" 하는 구조입니다.
// 웹 검색 비용이 없고, 기사마다 게시 시각이 정확합니다.
// 구글 뉴스는 괄호·따옴표 검색어와 한꺼번에 몰린 요청을 403으로 거절하는 일이 있어서
// 검색어는 단순하게(구글은 OR가 띄어쓰기보다 먼저 묶임: 'A B OR C' = A 그리고 (B 또는 C)), 요청은 하나씩 보냅니다.
import { relayBase } from './bithumb.js';

const GN = q => ({ path: '/news/gn', params: { q, hl: 'ko', gl: 'KR', ceid: 'KR:ko' } });
export const FEEDS = {
  market: { name: '구글 뉴스 · 시장', ...GN('비트코인 OR 가상자산 OR 암호화폐 when:1d') },
  notice: { name: '구글 뉴스 · 거래소 공지', ...GN('빗썸 유의종목 OR 입출금 OR 거래지원 OR 상장폐지 OR 상장 when:2d'), maxH: 48 },
  blockmedia: { name: '블록미디어', path: '/news/blockmedia' },
  tokenpost: { name: '토큰포스트', path: '/news/tokenpost' },
};
export const coinFeed = (name, sym) => ({ name: `구글 뉴스 · ${name}`, ...GN(`${name} 코인 OR 가상자산 OR 암호화폐 when:1d`), market: `KRW-${sym}` });

const ENT = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&(lt|gt|quot|apos|nbsp);/g, (_, k) => ENT[k]).replace(/&amp;/g, '&');
const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`)); return m ? decode(m[1]).trim() : ''; };

// RSS 2.0 / Atom → [{title, url, at(ms), source, summary}]
export function parseFeed(xml, fallbackSource = '') {
  const out = [];
  for (const it of String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || []) {
    const source = strip(tag(it, 'source')) || fallbackSource;
    let title = strip(decode(tag(it, 'title')));
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3)); // 구글 뉴스 "제목 - 매체"
    const url = tag(it, 'link') || (it.match(/<link[^>]*href="([^"]+)"/) || [])[1] || '';
    const at = Date.parse(tag(it, 'pubDate') || tag(it, 'published') || tag(it, 'updated') || tag(it, 'dc:date'));
    let summary = strip(decode(tag(it, 'description') || tag(it, 'summary')));
    if (!summary || summary.startsWith(title.slice(0, 20))) summary = ''; // 구글 뉴스 설명은 제목 반복
    if (title) out.push({ title, url: decode(url), at, source, summary: summary.slice(0, 200) });
  }
  return out;
}

const key = t => t.replace(/[\s\p{P}\p{S}]/gu, '').slice(0, 40);
export const articleId = t => { let h = 0; for (const c of key(t)) h = (h * 31 + c.codePointAt(0)) >>> 0; return 'a' + h.toString(36); };

// 피드 하나 받기 (전달 서버 비밀번호 필요)
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function fetchFeed(base, relayKey, f, fetchImpl = globalThis.fetch.bind(globalThis), wait = sleep) {
  const qs = f.params ? '?' + new URLSearchParams(f.params) : '';
  const get = () => fetchImpl(base + f.path + qs, { headers: { 'x-relay-key': relayKey }, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  let res = await get();
  if (res.status === 403 || res.status === 429 || res.status >= 500) { await wait(1500); res = await get(); } // 잠깐 막힘이면 한 번 더
  if (!res.ok) throw new Error(res.status === 404 ? '서버에 뉴스 경로 없음 (서버 업데이트 필요)' : `HTTP ${res.status}`);
  return parseFeed(await res.text(), f.path === '/news/gn' ? '' : f.name);
}

// 회의용 기사 모음: 최근 24시간(공지는 48시간), 중복 제거, 최신순, 최대 maxN개
// → { articles:[{id,title,source,at,summary,url,feed,market}], status:[{name, ok, n, err}] }
// 제목에 후보 코인 이름(또는 3글자 이상 심볼)이 있으면 그 코인 기사로 표시
export function tagMarket(title, picks) {
  for (const p of picks) {
    const sym = p.market.slice(4);
    if (title.includes(p.name) || (sym.length >= 3 && new RegExp(`(^|[^A-Za-z])${sym}([^A-Za-z]|$)`).test(title))) return p.market;
  }
  return '';
}
export async function gatherNews(cfg, picks, { now = Date.now(), maxN = 36, fetchImpl, wait = sleep } = {}) {
  const base = relayBase(cfg.relayIP);
  if (!base) return { articles: [], status: [], noRelay: true };
  const feeds = [['market', FEEDS.market], ['notice', FEEDS.notice], ['blockmedia', FEEDS.blockmedia], ['tokenpost', FEEDS.tokenpost],
    ...picks.slice(0, 5).map(p => ['coin', coinFeed(p.name, p.market.slice(4))])];
  const got = [];
  for (const [i, [kind, f]] of feeds.entries()) { // 하나씩 (몰아서 보내면 구글이 거절)
    if (i) await wait(300);
    got.push(await fetchFeed(base, cfg.relayKey, f, fetchImpl, wait).then(a => ({ kind, f, a }), e => ({ kind, f, err: e.message || String(e) })));
  }
  const seen = new Map();
  for (const g of got) {
    if (g.err) continue;
    const maxAge = (g.f.maxH || 24) * 3600e3;
    for (const x of g.a.filter(x => Number.isFinite(x.at) && now - x.at <= maxAge && x.at <= now + 3600e3).sort((a, b) => b.at - a.at).slice(0, 10)) {
      const id = articleId(x.title);
      const prev = seen.get(id);
      if (prev) { if (g.f.market && !prev.market) prev.market = g.f.market; continue; }
      seen.set(id, { id, ...x, feed: g.kind, market: g.f.market || tagMarket(x.title, picks) });
    }
  }
  // 공지성 기사 → 후보 코인 기사 → 나머지(최신순)
  const rank = a => a.feed === 'notice' ? 2 : a.market ? 1 : 0;
  const articles = [...seen.values()].sort((a, b) => rank(b) - rank(a) || b.at - a.at).slice(0, maxN);
  return { articles, status: got.map(g => ({ name: g.f.name, ok: !g.err, n: g.err ? 0 : g.a.length, err: g.err || '' })) };
}

// 지난 정리를 그대로 써도 되나: 같은 날, 60분 안, 새 기사도 새 후보 코인도 없음
export function rssReuse(cache, articles, picks, today, now = Date.now(), maxMin = 60) {
  if (!cache || cache.src !== 'rss' || cache.date !== today || now - cache.fullAt > maxMin * 60e3) return false;
  const ids = new Set(cache.ids || []), coins = new Set(cache.coins || []);
  return articles.every(a => ids.has(a.id)) && picks.every(p => coins.has(p.market));
}

export const SENT_ICON = { 호재: '🟢', 악재: '🔴', 중립: '⚪' };
export const kst = ms => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
