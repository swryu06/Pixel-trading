// 🛟 GitHub Pages 오류·배포 중 앱 시작 시험: 한 번 받은 뒤 파일 하나가 503·무응답이어도 받아 둔 앱으로 켜지고,
// main.js 를 아예 못 받으면 10초 시작 감시가 빨간 안내(보유 코인 수 · 다시 받기)를 띄우는지 봅니다. 외부 주소는 모두 막음.
// 실행: node tests/app/e2e-sw.cjs  (Playwright 필요, 약 20초)
const { chromium } = require('playwright');
const path = require('path'); const http = require('http'); const fs = require('fs');
const ROOT = path.join(__dirname, '../../app');
const PORT = 8125; const BASE = `http://localhost:${PORT}`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const fail = {}; const hits = {}; // 경로 → 503 | 'hang' · 받은 횟수
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); hits[u] = (hits[u] || 0) + 1;
  if (fail[u] === 'hang') return; // 답 없음
  if (fail[u]) { r.writeHead(fail[u], { 'content-type': 'text/html' }); r.end('<h1>503 Service Unavailable</h1>'); return; }
  let p = path.join(ROOT, u); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
}).listen(PORT);
const pos = (market, mode) => ({ id: market, market, name: market.slice(4), qty: 0.001, entry: 1e8, cost: 1e5, stop: 0.99e8, initStop: 0.99e8, target: 1.02e8, openedAt: Date.now(), mode, auto: true, sit: [], lessonIds: [] });

async function context(browser, state) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(u => u.hostname !== 'localhost', r => r.abort()); // 빗썸·바이낸스 등 바깥 요청은 막음
  await ctx.routeWebSocket(/./, () => {});
  await ctx.addInitScript(s => { if (!localStorage.getItem('pt.state')) localStorage.setItem('pt.state', s); }, JSON.stringify(state));
  return ctx;
}
const up = (page, ms) => page.waitForFunction(() => window.__ptUp === true, null, { timeout: ms }).then(() => true, () => false);

(async () => {
  const t0 = Date.now();
  const browser = await chromium.launch();
  const bad = [];
  // 1) 처음 켜기 + 서비스 워커 설치 (main.js 는 https 에서만 등록하므로 여기서 직접 등록)
  const ctx = await context(browser, { positions: [pos('KRW-BTC', 'dry')] });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + '/');
  if (!await up(page, 15000)) bad.push('first boot');
  await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  const cached = await page.evaluate(async () => (await caches.match('js/engine.js'))?.status);
  if (cached !== 200) bad.push('install cache ' + cached);

  // 2) GitHub Pages 503: engine.js 하나가 오류 → 받아 둔 것으로 켜지고, 저장본은 오류로 덮이지 않음
  fail['/js/engine.js'] = 503; const h503 = hits['/js/engine.js'] || 0;
  await page.reload({ waitUntil: 'commit' });
  const ok503 = await up(page, 10000);
  const eng = await page.evaluate(() => !!window.__engine?.timer); // 보유 코인 감시 시작
  const still = await page.evaluate(async () => { const r = await caches.match('js/engine.js'); return r ? r.status + ':' + /Service Unavailable/.test(await r.text()) : 'none'; });
  if (!ok503 || !eng) bad.push(`503 boot up=${ok503} engine=${eng}`);
  if ((hits['/js/engine.js'] || 0) <= h503) bad.push('503 not requested');
  if (still !== '200:false') bad.push('cache overwritten ' + still);

  // 3) 무응답(배포 중 멈춤): 4초 뒤 받아 둔 것으로
  fail['/js/engine.js'] = 'hang'; const t1 = Date.now();
  await page.reload({ waitUntil: 'commit' });
  const okHang = await up(page, 12000);
  if (!okHang) bad.push('hang boot');
  const hangMs = Date.now() - t1;
  delete fail['/js/engine.js'];
  await ctx.close();

  // 4) main.js 를 못 받음(받아 둔 것도 없음) → 10초 시작 감시가 빨간 안내 · 다시 받기로 회복
  fail['/js/main.js'] = 503;
  const ctx2 = await context(browser, { positions: [pos('KRW-BTC', 'live'), pos('KRW-XRP', 'live')], orderIntents: [] });
  const p2 = await ctx2.newPage();
  await p2.clock.install();
  await p2.goto(BASE + '/');
  await p2.clock.fastForward(9000);
  const early = await p2.locator('#pt-boot').count();
  await p2.clock.fastForward(2000);
  const box = await p2.locator('#pt-boot').innerText().catch(() => '');
  if (early) bad.push('watchdog too early');
  if (!/보유 코인 2개를 감시하지 못하고/.test(box) || !/빗썸 앱에서 확인/.test(box) || !/다시 받기/.test(box)) bad.push('watchdog text: ' + box);
  delete fail['/js/main.js']; // 서버가 돌아옴
  await Promise.all([p2.waitForEvent('load'), p2.click('#pt-boot-re')]);
  if (!await up(p2, 15000)) bad.push('reboot after 다시 받기');
  if (await p2.locator('#pt-boot').count()) bad.push('notice stays');
  await ctx2.close();

  await browser.close(); srv.closeAllConnections(); srv.close();
  console.log(JSON.stringify({ hangMs, errors: errors.slice(0, 5), sec: Math.round((Date.now() - t0) / 1000) }));
  if (bad.length) { console.error('FAIL:', bad.join(', ')); process.exit(1); }
  console.log('E2E SW OK');
})().catch(e => { console.error(e); srv.closeAllConnections(); process.exit(1); });
