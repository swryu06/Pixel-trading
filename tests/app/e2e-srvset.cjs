// 🐞 v228.89 ☁️ 서버 보기 ⚙: 탭을 다시 열어도 서버 값 그대로 · 저장 안 한 변경 0 · 저장하면 고친 칸만 서버로
//  (예전: 두 번째로 열면 이 폰 설정으로 채워져 서버와 다른 칸이 '바뀜'으로 세어지고 저장 때 서버로 감)
//  · 되돌릴 모델(1층 모델 칸)은 서버 설정에서 · 🎯 deskLoose 한 칸 = 1개
// 실행: node tests/app/e2e-srvset.cjs  (Playwright 필요 · 외부 주소는 모두 막음)
const { chromium } = require('playwright');
const path = require('path'); const http = require('http'); const fs = require('fs');
const ROOT = path.join(__dirname, '../../app');
const PORT = 8127; const BASE = `http://localhost:${PORT}`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let p = path.join(ROOT, u); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
}).listen(PORT);
const goTab = async (page, n) => { if (await page.isVisible(`nav.tabs [data-tab=${n}]`)) return page.click(`nav.tabs [data-tab=${n}]`); await page.click('#b-menu'); await page.click(`#menusheet [data-go=${n}]`); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route(u => u.hostname !== 'localhost', r => r.abort());
  await ctx.routeWebSocket(/./, () => {});
  const page = await ctx.newPage();
  page.on('dialog', d => d.accept());
  const bad = [];
  // 이 폰: maxOpen 5 · 기찬 모델 phone-x (서버: 3 · srv-y · 1층 모델 켬)
  await page.goto(BASE + '/');
  await page.evaluate(() => { localStorage.setItem('pt.settings', JSON.stringify({ maxOpen: 5, agentModels: { NOVA: 'claude-opus-5-6' } })); });
  await page.reload();
  await page.waitForFunction(() => window.__ptUp === true, null, { timeout: 15000 });
  await page.evaluate(() => {
    const v = window.__ptViewer; window.__sent = [];
    const s = JSON.parse(localStorage.getItem('pt.settings'));
    window.__srvS = { ...s, maxOpen: 3, stfPlan: 'on', agentModels: { ...(s.agentModels || {}), NOVA: 'claude-sonnet-5-5' }, deskLoose: 'auto' };
    v.V.on = true;
    v.link.get = async p => (p === 'settings' ? { j: { ok: true, s: structuredClone(window.__srvS) } } : { j: null });
    v.link.cmd = async (k, o) => { window.__sent.push({ k, o }); if (k === 'settings') Object.assign(window.__srvS, o.patch); return { ok: true }; };
  });
  const look = () => page.evaluate(() => ({ maxOpen: document.querySelector('#settings').elements.maxOpen.value, dirty: document.querySelector('#sui-dirty').textContent }));
  const visit = async () => { await goTab(page, 'office'); await page.waitForTimeout(100); await goTab(page, 'settings'); await page.waitForTimeout(400); return look(); };
  const v1 = await visit(), v2 = await visit(), v3 = await visit();
  for (const [i, v] of [v1, v2, v3].entries()) if (!(v.maxOpen === '3' && v.dirty === '바뀐 것 없음')) bad.push(`visit ${i + 1} ${JSON.stringify(v)}`);
  // 한 칸 고침 → 1개 · 탭 갔다 와도 그대로 · 저장 → 그 칸만
  await page.evaluate(() => { const e = document.querySelector('#settings').elements.maxOpen; e.value = '4'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(150);
  const e1 = await visit();
  if (!(e1.maxOpen === '4' && /변경 1개/.test(e1.dirty))) bad.push('edit kept ' + JSON.stringify(e1));
  // 🧠 1층 모델 끔 → 기찬 칸은 서버에 저장된 모델로 (이 폰 모델 아님)
  const nova = await page.evaluate(() => { const f = document.querySelector('#settings'); f.elements.stfPlan.value = 'off'; f.elements.stfPlan.dispatchEvent(new Event('change', { bubbles: true })); return f.elements['am-NOVA'].value; });
  if (nova !== 'claude-sonnet-5-5') bad.push('stf off model ' + nova);
  await page.evaluate(() => { const f = document.querySelector('#settings'); f.elements.stfPlan.value = 'on'; f.elements.stfPlan.dispatchEvent(new Event('change', { bubbles: true })); });
  // 🎯 deskLoose 한 칸 = 1개 (시각 칸은 안 셈)
  await page.evaluate(() => { const e = document.querySelector('#settings').elements.deskLoose; if (e) { e.value = 'on'; e.dispatchEvent(new Event('change', { bubbles: true })); } });
  await page.waitForTimeout(150);
  const d2 = await look();
  if (!/변경 2개/.test(d2.dirty)) bad.push('deskLoose count ' + JSON.stringify(d2));
  await page.evaluate(() => document.querySelector('#settings').requestSubmit());
  await page.waitForTimeout(500);
  const sent = await page.evaluate(() => window.__sent.filter(x => x.k === 'settings').map(x => x.o.patch));
  const p = sent[0] || {};
  if (!(sent.length === 1 && p.maxOpen === 4 && p.deskLoose === 'on' && !('agentModels' in p) && Object.keys(p).filter(k => k !== 'deskLooseAt').length === 2)) bad.push('sent ' + JSON.stringify(sent));
  const after = await look(), msg = await page.evaluate(() => document.querySelector('#t-out').textContent);
  if (!(after.dirty === '바뀐 것 없음' && /2칸/.test(msg))) bad.push('after save ' + JSON.stringify(after) + ' ' + msg);
  const a2 = await visit();
  if (!(a2.maxOpen === '4' && a2.dirty === '바뀐 것 없음')) bad.push('after save visit ' + JSON.stringify(a2));
  await browser.close(); srv.close();
  if (bad.length) { console.error('FAIL:', bad.join('\n')); process.exit(1); }
  console.log('SRV SETTINGS E2E OK');
})().catch(e => { console.error(e); process.exit(1); });
