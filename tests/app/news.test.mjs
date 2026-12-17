import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, gatherNews, rssReuse, articleId, tagMarket, FEEDS, fetchFeed } from '../../app/js/news.js';
import { nova } from '../../app/js/agents.js';

const NOW = Date.now(); // nova()는 실제 시계로 24시간 안 기사만 보므로 테스트 기사도 지금 기준으로 만듦
const rfc = h => new Date(NOW - h * 3600e3).toUTCString();
const gnItem = (t, src, h) => `<item><title>${t} - ${src}</title><link>https://news.google.com/rss/articles/x${encodeURIComponent(t)}</link><pubDate>${rfc(h)}</pubDate><description>&lt;a href="x"&gt;${t}&lt;/a&gt;&amp;nbsp;&lt;font&gt;${src}&lt;/font&gt;</description><source url="https://s">${src}</source></item>`;
const GN = items => `<?xml version="1.0"?><rss><channel><title>g</title>${items.join('')}</channel></rss>`;

test('RSS 읽기: 구글 뉴스(제목 뒤 매체 떼기), CDATA·엔티티, Atom', () => {
  const a = parseFeed(GN([gnItem('비트코인 &amp; 이더리움 반등', '연합뉴스', 1)]));
  assert.equal(a.length, 1); assert.equal(a[0].title, '비트코인 & 이더리움 반등'); assert.equal(a[0].source, '연합뉴스');
  assert.equal(a[0].summary, ''); assert.ok(Math.abs(a[0].at - (NOW - 3600e3)) < 1000);
  const b = parseFeed(`<rss><channel><item><title><![CDATA[리플 <b>급등</b>]]></title><link>https://bm/1</link><pubDate>${rfc(2)}</pubDate><description><![CDATA[<p>거래대금이 &#54620; 늘었다</p>]]></description></item></channel></rss>`, '블록미디어');
  assert.equal(b[0].title, '리플 급등'); assert.equal(b[0].source, '블록미디어'); assert.equal(b[0].summary, '거래대금이 한 늘었다');
  const c = parseFeed(`<feed><entry><title>솔라나 업그레이드</title><link href="https://tp/2"/><updated>${new Date(NOW).toISOString()}</updated></entry></feed>`, '토큰포스트');
  assert.equal(c[0].url, 'https://tp/2'); assert.equal(c[0].at, NOW);
});

function fakeFetch(map, calls = []) {
  return async (url, opt) => {
    calls.push({ url, key: opt.headers['x-relay-key'] });
    const u = new URL(url);
    const body = map(u);
    if (body == null) return { ok: false, status: 404, text: async () => 'not found' };
    return { ok: true, status: 200, text: async () => body };
  };
}
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
const cfg = { ...DEFAULT_SETTINGS, relayIP: '1.2.3.4', relayKey: 'k' };
const picks = [{ name: '리플', market: 'KRW-XRP' }];

test('기사 모으기: 24시간 넘은 기사 빼고, 섞인 피드는 코인·거시 기사만, 중복 제거, 후보 코인 기사 먼저, 출처별 상태', async () => {
  const calls = [];
  const f = fakeFetch(u => {
    if (u.pathname === '/news/blockmedia') return null; // 서버 업데이트 전 같은 실패
    if (u.pathname === '/news/tokenpost') return GN([gnItem('GPT-6 출시', '토큰포스트', 1), gnItem('비트코인 1억4천 회복', '토큰포스트', 2)]);
    if (u.pathname === '/news/digitaltoday') return GN([gnItem('XRP 소송 종결', '디지털투데이', 3), gnItem('어제 기사', '디지털투데이', 30)]);
    if (u.pathname === '/news/yna') return GN([gnItem('비트코인 1억4천 회복', '연합뉴스', 1), gnItem('배추값 급등', '연합뉴스', 1)]);
    return GN([]);
  }, calls);
  const g = await gatherNews(cfg, picks, { now: NOW, fetchImpl: f, wait: async () => {} });
  assert.equal(calls[0].url.startsWith('https://1-2-3-4.sslip.io/news/'), true); assert.ok(calls.every(c => c.key === 'k'));
  assert.ok(!calls.some(c => c.url.includes('/news/gn')), 'no google');
  assert.deepEqual(g.articles.map(a => a.title), ['XRP 소송 종결', '비트코인 1억4천 회복']);
  assert.equal(g.articles[0].market, 'KRW-XRP');
  const bm = g.status.find(s => s.name === '블록미디어'); assert.equal(bm.ok, false); assert.match(bm.err, /서버 업데이트/);
  assert.equal(g.status.length, 4);
  assert.equal(rssReuse({ src: 'rss', date: '2026-12-16', fullAt: NOW - 10 * 60e3, ids: g.articles.map(a => a.id), coins: ['KRW-XRP'] }, g.articles, picks, '2026-12-16', NOW), true);
  assert.equal(rssReuse({ src: 'rss', date: '2026-12-16', fullAt: NOW - 10 * 60e3, ids: [articleId('다른 기사')], coins: ['KRW-XRP'] }, g.articles, picks, '2026-12-16', NOW), false);
  assert.deepEqual(await gatherNews({}, picks), { articles: [], status: [], noRelay: true });
});

const ctxOf = (fetchImpl, cache = null) => {
  const saved = [];
  return { saved, ctx: { cfg, today: '2026-12-16', snap: { picks: picks.map(p => ({ ...p, ticker: { price: 3000 } })), market: {} }, day: {}, newsCache: cache, saveNews: c => saved.push(c), newsFetch: fetchImpl, weights: {}, agentLessons: () => [] } };
};

test('NOVA RSS: 호재/악재 표시 + 점수, 웹 검색 안 씀, 같은 기사면 AI 0원 재사용', async () => {
  const f = fakeFetch(u => u.pathname === '/news/digitaltoday' ? GN([gnItem('빗썸, 리플 유의종목 지정', '뉴스1', 1)]) : GN([]));
  const asks = [];
  const llm = { ask: async o => { asks.push(o); const id = JSON.parse(o.user.split('):\n')[1].split('\n')[0])[0].id; return { json: { summary: '리플 유의종목 지정 악재', mood: '조심', tags: [{ id, sentiment: '악재', impact: '큼', market: 'KRW-XRP' }], items: [{ market: 'KRW-XRP', score: -2, view: '유의종목', evidence: ['빗썸, 리플 유의종목 지정 (뉴스1)'] }] } }; } };
  const { ctx, saved } = ctxOf(f);
  const r = await nova(llm, ctx);
  assert.equal(asks.length, 1); assert.ok(!asks[0].tools, 'no web search'); assert.ok(asks[0].schema); assert.equal(asks[0].who, 'NOVA');
  assert.equal(r.src, 'rss'); assert.equal(r.news[0].sentiment, '악재'); assert.equal(r.news[0].impact, '큼'); assert.equal(r.items[0].score, -2);
  assert.equal(saved.length, 1);
  const again = ctxOf(f, saved[0]);
  const r2 = await nova(llm, again.ctx);
  assert.equal(asks.length, 1, 'reuse without AI'); assert.equal(r2.mode, 'reuse'); assert.equal(r2.news[0].sentiment, '악재');
});

test('NOVA RSS: 기사가 없으면 AI 안 부르고 0점, 서버에 경로가 없으면 웹 검색으로', async () => {
  const llm = { ask: async o => { if (o.tools) return { text: '```json\n{"summary":"웹","mood":"","news":[],"items":[]}\n```', sources: [{ url: 'https://u', title: 't' }] }; throw new Error('unexpected'); } };
  const r = await nova(llm, ctxOf(fakeFetch(() => GN([]))).ctx);
  assert.equal(r.src, 'rss'); assert.equal(r.items[0].score, 0); assert.match(r.summary, /악재가 아닙니다/);
  const w = await nova(llm, ctxOf(fakeFetch(() => null)).ctx);
  assert.match(w.summary, /^\(뉴스 RSS를 받지 못해 웹 검색으로/);
});

test('403이면 한 번 더, 제목으로 코인 표시', async () => {
  let n = 0; const waits = [];
  const f = async () => (++n === 1 ? { ok: false, status: 403, text: async () => '' } : { ok: true, status: 200, text: async () => GN([gnItem('리플 급등', '한경', 1)]) });
  const a = await fetchFeed('https://r', 'k', FEEDS.yna, f, async ms => waits.push(ms));
  assert.equal(n, 2); assert.deepEqual(waits, [1500]); assert.equal(a.length, 1);
  const P = [{ name: '리플', market: 'KRW-XRP' }, { name: '솔라나', market: 'KRW-SOL' }, { name: '에이다', market: 'KRW-ADA' }];
  assert.equal(tagMarket('솔라나 생태계 확장', P), 'KRW-SOL');
  assert.equal(tagMarket('XRP ETF 승인 기대', P), 'KRW-XRP');
  assert.equal(tagMarket('SOLANA 아님 SOLID 단어', P), '');
  assert.equal(tagMarket('비트코인 반등', P), '');
});

test('coinItems: 코인 기사 없으면 AI 점수 무시하고 0점·중립', async () => {
  const { coinItems } = await import('../../app/js/agents.js');
  const picks = [{ market: 'KRW-BARD', name: '롬바드' }, { market: 'KRW-XRP', name: '리플' }];
  const news = [{ market: '*', title: '비트코인 하락' }, { market: 'KRW-XRP', title: '리플 ETF 승인', source: 'a', time: '19:00' }];
  const it = coinItems(picks, [{ market: 'KRW-BARD', score: -2, view: '시장 악재' }, { market: 'KRW-XRP', score: 5, view: '호재' }], news);
  assert.deepEqual(it[0], { market: 'KRW-BARD', score: 0, view: '관련 새 소식 없음 (중립)', evidence: [] });
  assert.equal(it[1].score, 2);
  assert.equal(it[1].evidence.length, 1);
});
