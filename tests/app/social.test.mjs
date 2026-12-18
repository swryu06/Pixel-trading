// 🗣 커뮤니티 글 (StockTwits · 4chan /biz/ · Bluesky · Mastodon)
import test from 'node:test';
import assert from 'node:assert/strict';
import { social, pace, mentions, readStocktwits, readBiz, readBluesky, readMastodon, clean, hasSocial, _resetSocial, SOCIAL } from '../../app/js/social.js';
import { socialLine } from '../../app/js/agents.js';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const ago = m => new Date(NOW - m * 60e3).toISOString();

test('글 속도: 최근 1시간 글 수와 평소 대비 배수', () => {
  // 1시간 안 10개, 그 전 5시간 동안 10개 → 평소 시간당 2개 → 5배
  const posts = [...Array(10)].map((_, i) => ({ at: NOW - (i + 1) * 5 * 60e3 })).concat([...Array(10)].map((_, i) => ({ at: NOW - 3600e3 - (i + 1) * 30 * 60e3 })));
  const p = pace(posts, NOW);
  assert.equal(p.n, 20); assert.equal(p.n1h, 10); assert.equal(p.surge, 5);
  assert.equal(pace([{ at: NOW - 60e3 }], NOW).surge, null, '글이 적으면 배수 없음');
  assert.deepEqual(pace([], NOW), { n: 0, n1h: 0, spanH: null, perH: null, surge: null });
});

test('코인 이름 찾기: $기호 · 3글자 이상 기호(대문자 단어) · 영문 이름', () => {
  assert.ok(mentions('loading up $xrp today', 'XRP'));
  assert.ok(mentions('XRP to the moon', 'XRP'));
  assert.ok(!mentions('the xrpl ledger', 'XRP'));
  assert.ok(!mentions('the one ring', 'ONE'), '소문자 일반 단어는 아님');
  assert.ok(mentions('Solana is pumping', 'SOL', 'Solana'));
  assert.ok(!mentions('OP said', 'OP'), '2글자 기호는 $가 있어야');
  assert.ok(mentions('$OP breakout', 'OP'));
  assert.equal(clean('a<br>b &gt; c <a href="x">link</a> https://t.co/x'), 'a b > c link');
});

test('StockTwits: 강세/약세 표시 수와 샘플', () => {
  const j = { symbol: { watchlist_count: 12000 }, messages: [
    { created_at: ago(5), body: 'Breaking out!', entities: { sentiment: { basic: 'Bullish' } } },
    { created_at: ago(20), body: 'dumping hard', entities: { sentiment: { basic: 'Bearish' } } },
    { created_at: ago(90), body: 'meh', entities: { sentiment: null } },
  ] };
  const r = readStocktwits(j, NOW);
  assert.equal(r.n1h, 2); assert.equal(r.bull, 1); assert.equal(r.bear, 1); assert.equal(r.watchers, 12000);
  assert.deepEqual(r.samples, ['[강세] Breaking out!', '[약세] dumping hard', 'meh']);
  assert.equal(readBluesky({ posts: [{ record: { text: 'x', createdAt: ago(10) }, likeCount: 3 }] }, NOW).likes, 3);
  assert.equal(readMastodon([{ created_at: ago(10), content: '<p>#bitcoin up</p>' }], NOW).samples[0], '#bitcoin up');
});

test('/biz/: 코인이 나온 글 수·댓글, 고정글 제외', () => {
  const t = NOW / 1e3;
  const j = [{ page: 1, threads: [
    { no: 1, sticky: 1, sub: 'XRP rules', com: '', time: t, replies: 999 },
    { no: 2, sub: 'XRP general', com: 'buy $XRP', time: t - 3600, last_modified: t - 60, replies: 120 },
    { no: 3, sub: '', com: 'Ripple and XRP lawsuit', time: t - 30 * 3600, last_modified: t - 7200, replies: 30 },
    { no: 4, sub: 'BTC', com: 'bitcoin', time: t, replies: 5 },
  ] }];
  const r = readBiz(j, [{ market: 'KRW-XRP', en: 'XRP' }, { market: 'KRW-ZZZ', en: 'Zed' }], NOW)['KRW-XRP'];
  assert.equal(r.threads, 2); assert.equal(r.replies, 150); assert.equal(r.new6h, 1); assert.equal(r.active1h, 1); assert.equal(r.ofTotal, 3);
  assert.match(r.samples[0], /^XRP general: buy \$XRP/);
});

test('받는 길: 폰에서 바로 → 막히면 전달 서버(비밀번호, 정해진 경로) → 둘 다 안 되면 20분 쉼', async () => {
  _resetSocial();
  const urls = [];
  const J = o => ({ ok: true, status: 200, json: async () => o });
  const fetchImpl = async (u, o) => {
    urls.push([u, o.headers['x-relay-key'] || null]);
    if (u.startsWith('https://api.stocktwits.com')) throw new TypeError('Load failed'); // CORS
    if (u.includes('/social/st/BTC')) return J({ messages: [{ created_at: ago(3), body: 'up', entities: { sentiment: { basic: 'Bullish' } } }] });
    if (u.includes('/social/biz')) return J([{ threads: [{ no: 1, sub: 'BTC', com: '', time: NOW / 1e3, replies: 7 }] }]);
    if (u.includes('api.bsky.app')) return J({ posts: [{ record: { text: '$BTC', createdAt: ago(2) } }] });
    if (u.includes('/social/bsky')) return J({ posts: [] });
    if (u.includes('mastodon.social')) return { ok: false, status: 401, json: async () => ({}) };
    return { ok: false, status: 404, json: async () => ({}), text: async () => 'not found' };
  };
  const cfg = { relayIP: '3.38.120.15', relayKey: 'kk' };
  const g = await social([{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }], cfg, { fetchImpl, now: NOW });
  const st = Object.fromEntries(g.status.map(s => [s.src, s]));
  assert.equal(st.stocktwits.how, 'relay'); assert.equal(st.biz.how, 'relay'); assert.equal(st.bluesky.how, 'direct');
  assert.equal(st.mastodon.ok, false); assert.match(st.mastodon.err, /401/);
  const c = g.coins['KRW-BTC'];
  assert.equal(c.stocktwits.bull, 1); assert.equal(c.biz.replies, 7); assert.equal(c.bluesky.n1h, 1); assert.equal(c.mastodon, undefined);
  assert.ok(hasSocial(c));
  assert.match(socialLine(c), /StockTwits 1시간 1개 · 강세 1\/약세 0 · \/biz\/ 글 1개 · 댓글 7 · Bluesky 1시간 1개/);
  // 전달 서버로는 비밀번호를 붙이고, 폰에서 바로 부를 때는 안 붙임
  assert.ok(urls.filter(([u]) => u.includes('sslip.io')).every(([, k]) => k === 'kk'));
  assert.ok(urls.filter(([u]) => !u.includes('sslip.io')).every(([, k]) => k === null));
  // 5분 안에는 다시 안 부름, 실패한 Mastodon은 20분 쉼. StockTwits는 이제 서버 길부터
  const n = urls.length;
  await social([{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }], cfg, { fetchImpl, now: NOW + 60e3 });
  assert.equal(urls.length, n);
  await social([{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }], cfg, { fetchImpl, now: NOW + (SOCIAL.ttlMin + 1) * 60e3 });
  const again = urls.slice(n).map(([u]) => u);
  assert.ok(!again.some(u => u.includes('mastodon')), '쉬는 중');
  assert.ok(again.find(u => /stocktwits|social\/st/.test(u)).includes('/social/st/'), '된 길부터');
  // 이상한 기호는 아예 안 부름, 전달 서버 없으면 /biz/ 는 못 받음
  _resetSocial();
  const g2 = await social([{ market: 'KRW-A-B', name: 'x' }], {}, { fetchImpl, now: NOW });
  assert.equal(g2.ok, false);
  _resetSocial();
  const g3 = await social([{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }], {}, { fetchImpl, now: NOW });
  assert.match(g3.status.find(s => s.src === 'biz').err, /전달 서버 필요/);
  // 오류 문구: 전달 서버가 모르는 경로 vs 사이트가 거절
  _resetSocial();
  const f4 = async u => u.includes('/social/st/') ? { ok: false, status: 404, text: async () => 'not found' } : u.includes('/social/bsky/') ? { ok: false, status: 404, text: async () => '{"error":"x"}' } : u.includes('/social/biz') ? { ok: false, status: 403, text: async () => 'relay key mismatch' } : Promise.reject(new TypeError('Load failed'));
  const g4 = await social([{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }], cfg, { fetchImpl: f4, now: NOW });
  const e4 = Object.fromEntries(g4.status.map(s => [s.src, s.err]));
  assert.equal(e4.stocktwits, '폰: 연결 막힘 / 서버: 서버에 경로 없음 (서버 업데이트 필요)');
  assert.equal(e4.bluesky, '폰: 연결 막힘 / 서버: 사이트가 서버 요청 거절 HTTP 404');
  assert.equal(e4.biz, '서버: 서버 비밀번호 틀림');
  assert.equal(e4.mastodon, '폰: 연결 막힘');
});

test('생각 끄기: Sonnet 5.5 는 between_tools, Haiku 5.5 는 disabled, Opus 는 그대로', async () => {
  const { thinkOff } = await import('../../app/js/llm.js');
  assert.deepEqual(thinkOff('claude-sonnet-5-5'), { thinking: { type: 'between_tools' } });
  assert.deepEqual(thinkOff('claude-haiku-5-5'), { thinking: { type: 'disabled' } });
  assert.deepEqual(thinkOff('claude-opus-5-5'), {});
});

test('⚡ 스캘핑 뉴스: 최근 6시간 기사만, 기사마다 몇 분 전인지', async () => {
  const { gatherNews } = await import('../../app/js/news.js');
  const now = Date.now();
  const rss = h => `<rss><channel><item><title>비트코인 ${h}시간 전 소식</title><link>https://n/${h}</link><pubDate>${new Date(now - h * 3600e3).toUTCString()}</pubDate></item></channel></rss>`;
  const fetchImpl = async u => ({ ok: true, status: 200, text: async () => u.includes('blockmedia') ? rss(1) + rss(5) : rss(10) });
  const cfg = { relayIP: '3.38.120.15', relayKey: 'k' };
  const all = await gatherNews(cfg, [], { fetchImpl, now });
  const scalp = await gatherNews(cfg, [], { fetchImpl, now, maxH: 6 });
  assert.ok(all.articles.some(a => a.title.includes('10시간')));
  assert.ok(!scalp.articles.some(a => a.title.includes('10시간')));
});
