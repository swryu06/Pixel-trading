// 💽 v180 큰 저장소 브라우저 시험: 폰 저장소(localStorage)의 큰 기록이 IndexedDB 로 옮겨지고 · 다시 켜도 남는지
// 실행: node tests/app/e2e-idb.cjs  (Playwright 필요)
const { chromium } = require('playwright');
const path = require('path');
const http = require('http'); const fs = require('fs');
const ROOT = path.join(__dirname, '../../app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let p = path.join(ROOT, u); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(8128);

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(u => !/^http:\/\/localhost/.test(String(u)), r => r.abort()); // 바깥 요청은 막음 (시세·AI 없이 저장소만)
  const preds = Array.from({ length: 30 }, (_, i) => ({ src: 'TEAM', at: Date.now() - i * 60e3, m: 'KRW-BTC', sum: i / 10 }));
  await page.addInitScript(p => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    localStorage.setItem('pt.settings', JSON.stringify({ claudeKey: 'sk-test', mode: 'dry' }));
    localStorage.setItem('pt.preds', p);
    localStorage.setItem('pt.console', JSON.stringify([{ who: 'SYS', text: '옮기기 전 대화', t: Date.now() }]));
  }, JSON.stringify(preds));
  await page.goto('http://localhost:8128/');
  await page.waitForFunction(() => !!window.__S && !!window.__ptUp, null, { timeout: 15000 });
  const a = await page.evaluate(() => ({ mode: window.__S.bigMode(), lsPreds: localStorage.getItem('pt.preds'), lsConsole: localStorage.getItem('pt.console'), lsSettings: !!localStorage.getItem('pt.settings'), preds: window.__S.load('preds', []).length, con: window.__S.load('console', []).some(x => x.text === '옮기기 전 대화'), max: window.__S.RETENTION.preds.max }));
  // 새 기록 → 큰 저장소에 쓰고 다시 켬
  await page.evaluate(async () => { window.__S.append('console', { who: 'SYS', text: '큰 저장소 시험 줄', t: Date.now() }); await window.__S.flush(); });
  const stored = await page.evaluate(() => new Promise(ok => { const r = indexedDB.open('pt'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('console'); q.onsuccess = () => { ok(q.result || ''); r.result.close(); }; q.onerror = () => ok(''); }; r.onerror = () => ok(''); }));
  await page.reload();
  await page.waitForFunction(() => !!window.__S && !!window.__ptUp, null, { timeout: 15000 });
  const b = await page.evaluate(() => ({ mode: window.__S.bigMode(), preds: window.__S.load('preds', []).length, line: window.__S.load('console', []).some(x => x.text === '큰 저장소 시험 줄'), lsConsole: localStorage.getItem('pt.console'), usage: window.__S.storeUsage().big }));
  const res = { a, storedHasLine: /큰 저장소 시험 줄/.test(stored), b: { ...b, usage: { mode: b.usage.mode, keys: b.usage.keys.length } }, errors };
  console.log(JSON.stringify(res, null, 1));
  const ok = a.mode === 'idb' && a.lsPreds === null && a.lsConsole === null && a.lsSettings && a.preds === 30 && a.con && a.max > 4550
    && res.storedHasLine && b.mode === 'idb' && b.preds === 30 && b.line && b.lsConsole === null && b.usage.keys.length >= 2 && !errors.length;
  await browser.close(); srv.close();
  if (!ok) { console.log('IDB E2E FAIL'); process.exit(1); }
  console.log('IDB E2E OK');
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
