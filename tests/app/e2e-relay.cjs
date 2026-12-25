// AWS 전달 서버 경로 시험: 앱 → (https://IP.sslip.io 를 로컬 Caddy로 돌림) → Caddy → 가짜 빗썸
// 실행: CADDY=/path/to/caddy node tests/app/e2e-relay.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.sh': 'text/plain', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const site = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/Pixel-trading/, '')); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(8124);
const seen = [];
const bithumb = http.createServer((q, r) => {
  seen.push({ url: q.url, auth: !!q.headers.authorization, relayKey: q.headers['x-relay-key'] || null, origin: q.headers.origin || null });
  const u = new URL(q.url, 'http://x');
  let body = {};
  if (u.pathname === '/v1/ticker') body = [{ market: 'KRW-BTC', trade_price: 140000000 }];
  if (u.pathname === '/v1/accounts') body = q.headers.authorization ? [{ currency: 'KRW', balance: '500000', locked: '0' }] : { error: { name: 'no', message: 'auth' } };
  r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); r.end(JSON.stringify(body));
}).listen(9921);
const newsSeen = [];
const rssNow = new Date().toUTCString();
const news = http.createServer((q, r) => {
  newsSeen.push({ url: q.url, relayKey: q.headers['x-relay-key'] || null, cookie: q.headers.cookie || null, origin: q.headers.origin || null });
  const t = q.url.startsWith('/feed') ? '블록미디어 단독: 비트코인 거래대금 급증' : '빗썸, 비트코인 입금 재개 - 연합뉴스';
  r.writeHead(200, { 'content-type': 'application/rss+xml', 'set-cookie': 'track=1' });
  r.end(`<rss><channel><item><title>${t}</title><link>https://n/1</link><pubDate>${rssNow}</pubDate><source url="https://yna">연합뉴스</source></item></channel></rss>`);
}).listen(9922);
const socSeen = [];
const soc = http.createServer((q, r) => {
  socSeen.push({ url: q.url, relayKey: q.headers['x-relay-key'] || null, cookie: q.headers.cookie || null, origin: q.headers.origin || null });
  const iso = new Date(Date.now() - 120e3).toISOString();
  const body = q.url.startsWith('/biz/') ? [{ threads: [{ no: 1, sub: 'BTC to 200k', com: 'Bitcoin', time: Date.now() / 1e3, replies: 42 }] }]
    : q.url.startsWith('/api/2/streams/symbol/BTC.X.json') ? { messages: [{ created_at: iso, body: 'up', entities: { sentiment: { basic: 'Bullish' } } }] }
    : q.url.startsWith('/xrpc/app.bsky.feed.searchPosts?q=%24BTC') ? { posts: [{ record: { text: '$BTC', createdAt: iso } }] }
    : q.url === '/v1/ticker?markets=KRW-BTC' ? [{ market: 'KRW-BTC', trade_price: 140000000 }]
    : q.url === '/v1/market/all' ? [{ market: 'KRW-BTC' }]
    : q.url === '/api/v1/announcements?os=web&page=1&per_page=20&category=trade' ? { success: true, data: { notices: [{ id: 7, title: '[거래] 아이오엑스(IOTX) KRW 마켓 디지털 자산 추가', listed_at: iso }] } } : null;
  r.writeHead(body ? 200 : 404, { 'content-type': 'application/json', 'set-cookie': 'track=1', 'access-control-allow-origin': '*' }); r.end(JSON.stringify(body || {}));
}).listen(9923);
const KEY = 'feedbeefcafe0123456789ab';
const caddy = spawn(process.env.CADDY || 'caddy', ['run', '--config', path.join(ROOT, 'relay/Caddyfile')], { env: { ...process.env, SITE: 'http://localhost:9920', RELAY_KEY: KEY, APP_ORIGIN: 'http://localhost:8124', UP_API: 'http://127.0.0.1:9923', UP_MGR: 'http://127.0.0.1:9923', UPSTREAM: 'http://127.0.0.1:9921', NEWS_BM: 'http://127.0.0.1:9922', NEWS_TP: 'http://127.0.0.1:9929', NEWS_DT: 'http://127.0.0.1:9922', NEWS_YNA: 'http://127.0.0.1:9922', NEWS_CN: 'http://127.0.0.1:9922', SOC_BIZ: 'http://127.0.0.1:9923', SOC_ST: 'http://127.0.0.1:9923', SOC_BSKY: 'http://127.0.0.1:9923' }, stdio: 'ignore' });

// 🎨 v194 사무실 탭은 탭 알약 줄 대신 코인 알약 → 탭 줄이 안 보이면 ☰ 메뉴로 이동
const goTab = async (page, n) => { if (await page.isVisible(`nav.tabs [data-tab=${n}]`)) return page.click(`nav.tabs [data-tab=${n}]`); await page.click('#b-menu'); await page.click(`#menusheet [data-go=${n}]`); };
(async () => {
  await new Promise(r => setTimeout(r, 1500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8124' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  // https://3-38-120-15.sslip.io → 로컬 Caddy (응답 헤더는 Caddy 그대로 → 브라우저 CORS 검사도 진짜로 받음)
  await page.route('https://3-38-120-15.sslip.io/**', async route => {
    const u = new URL(route.request().url());
    const res = await route.fetch({ url: 'http://localhost:9920' + u.pathname + u.search });
    await route.fulfill({ response: res });
  });
  await page.addInitScript(k => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('pt.settings', JSON.stringify({ relayKey: k, bithumbKey: 'ak', bithumbSecret: 'sk' })); }, KEY);
  await page.goto('http://localhost:8124/Pixel-trading/app/');
  await goTab(page, 'settings'); await page.waitForTimeout(800);
  await page.click('#sg-conn > summary'); await page.waitForTimeout(100); // 📁 v181: 묶음은 처음에 전부 접힘 → 🔑 연결 묶음 펼침
  const pw = await page.inputValue('[name=relayKey]');
  await page.click('#relay-copy'); await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  await page.fill('[name=relayIP]', '3.38.120.15');
  await page.click('#relay-test'); await page.waitForFunction(() => !/확인 중/.test(document.querySelector('#relay-out').textContent), null, { timeout: 10000 });
  const relayOut = await page.textContent('#relay-out');
  await page.click('#t-private'); await page.waitForFunction(() => !/확인 중/.test(document.querySelector('#t-out').textContent), null, { timeout: 10000 });
  const balOut = await page.textContent('#t-out');
  await page.click('#news-cmd'); await page.waitForTimeout(200);
  const newsCmd = await page.evaluate(() => navigator.clipboard.readText());
  await page.click('#news-test'); await page.waitForFunction(() => !/받는 중/.test(document.querySelector('#news-out').textContent), null, { timeout: 20000 });
  const newsOut = await page.textContent('#news-out');
  // 🗣 커뮤니티: 폰에서 바로 부르면 막힘(CORS 흉내) → 전달 서버의 /social/* 로 받음
  for (const h of ['https://api.stocktwits.com/**', 'https://api.bsky.app/**', 'https://mastodon.social/**', 'https://api.upbit.com/**', 'https://api-manager.upbit.com/**']) await page.route(h, r => r.abort('accessdenied'));
  await page.click('#social-test'); await page.waitForFunction(() => !/받는 중/.test(document.querySelector('#social-out').textContent), null, { timeout: 30000 });
  const socialOut = await page.textContent('#social-out');
  await page.evaluate(() => document.querySelector('fieldset.relay').scrollIntoView());
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/r1-relay.png' });
  // 비밀번호가 틀리면 거절되는지
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pt.settings')); s.relayKey = 'wrong'; localStorage.setItem('pt.settings', JSON.stringify(s)); });
  await page.click('#t-public'); await page.waitForFunction(() => !/확인 중/.test(document.querySelector('#t-out').textContent), null, { timeout: 10000 });
  const wrongOut = await page.textContent('#t-out');
  // 업비트 경로: 정해진 모양만 (소문자·이상한 문자는 400), 비밀번호 없으면 403
  const H = { 'x-relay-key': KEY };
  const up = await Promise.all([
    fetch('http://localhost:9920/upbit/ticker/KRW-BTC', { headers: H }).then(r => r.status),
    fetch('http://localhost:9920/upbit/ticker/krw-btc', { headers: H }).then(r => r.status),
    fetch('http://localhost:9920/upbit/ticker/KRW-BTC%26x=1', { headers: H }).then(r => r.status),
    fetch('http://localhost:9920/upbit/notices').then(r => r.status),
  ]);
  const upOk = up.join() === '200,400,400,403' && !socSeen.some(x => x.relayKey || x.cookie || x.origin);
  await browser.close(); site.close(); bithumb.close(); news.close(); soc.close(); caddy.kill();
  const acc = seen.find(s => s.url.startsWith('/v1/accounts'));
  const ok = pw === KEY && clip.includes(`RELAY_KEY='${KEY}'`) && !clip.includes('__RELAY_KEY__')
    && relayOut.startsWith('✓') && balOut.includes('500,000') && acc?.auth && !acc.relayKey && !acc.origin
    && wrongOut.includes('비밀번호') && !errors.length
    && /^✓ 커뮤니티 출처 3\/4개/.test(socialOut) && /✓ 서버 설정: 최신/.test(socialOut) && /✓ StockTwits: 서버 거쳐서/.test(socialOut) && /✓ 4chan \/biz\/: 서버 거쳐서/.test(socialOut) && /✓ Bluesky: 서버 거쳐서/.test(socialOut) && /✗ Mastodon: 폰: 연결 막힘/.test(socialOut) && upOk && /✓ 업비트 시세: 서버 거쳐서/.test(socialOut) && /✓ 업비트 공지: 서버 거쳐서 \(상장·유의·종료 공지 1건, 최근: \[거래\] 아이오엑스/.test(socialOut) && /\/biz\/ 글 1개 · 댓글 42/.test(socialOut)
    && socSeen.filter(n => !/^\/(v1\/|api\/v1\/announcements)/.test(n.url)).length === 3 && socSeen.every(n => !n.relayKey && !n.cookie && !n.origin)
    && newsCmd.includes('/relay/Caddyfile') && newsCmd.includes('systemctl restart pt-relay')
    && /^✓ 뉴스 출처 3\/4개/.test(newsOut) && /✗ 토큰포스트/.test(newsOut) && /입금 재개|거래대금 급증/.test(newsOut)
    && newsSeen.length >= 3 && newsSeen.every(n => !n.relayKey && !n.cookie && !n.origin) && newsSeen.some(n => n.url === '/rss/allArticle.xml') && newsSeen.some(n => n.url === '/rss/economy.xml');
  console.log(JSON.stringify({ relayOut, balOut, wrongOut, acc, newsOut, socialOut, socSeen, newsSeen: newsSeen.slice(0, 3), errors }, null, 1));
  console.log(ok ? 'RELAY E2E OK' : 'RELAY E2E FAIL'); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); caddy.kill(); process.exit(1); });
