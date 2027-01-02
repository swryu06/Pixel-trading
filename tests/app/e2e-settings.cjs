// ⚙ v177 설정 화면 시험 (실제 브라우저 · 390×844): 칸이 모두 묶음 하나에 · 기본값이면 '바뀜 0개' · 찾기 · 바뀐 것만 ·
//  기본값으로 · 저장 안 한 변경 수 · 가로 스크롤 없음 · 누르는 곳 32px 이상 · 모든 칸 불러오기 → 저장 → 다시 불러오기 왕복 그대로.
// 실행: node tests/app/e2e-settings.cjs  (Playwright 필요 · 외부 주소는 모두 막음 · SHOTS=폴더 면 화면 사진)
const { chromium } = require('playwright');
const path = require('path'); const http = require('http'); const fs = require('fs');
const ROOT = path.join(__dirname, '../../app');
const PORT = 8126; const BASE = `http://localhost:${PORT}`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let p = path.join(ROOT, u); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
}).listen(PORT);
const SHOTS = process.env.SHOTS;
const shot = async (page, name, opt = {}) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name), ...opt }); } };

// 🎨 v194 사무실 탭은 탭 알약 줄 대신 코인 알약 → 탭 줄이 안 보이면 ☰ 메뉴로 이동
const goTab = async (page, n) => { if (await page.isVisible(`nav.tabs [data-tab=${n}]`)) return page.click(`nav.tabs [data-tab=${n}]`); await page.click('#b-menu'); await page.click(`#menusheet [data-go=${n}]`); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route(u => u.hostname !== 'localhost', r => r.abort());
  await ctx.routeWebSocket(/./, () => {});
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  const bad = [];
  const openSettings = async () => { await page.waitForFunction(() => window.__ptUp === true, null, { timeout: 15000 }); await goTab(page, 'settings'); await page.waitForTimeout(300); };
  // 1) 처음 (저장된 설정 없음 = 기본값): 바뀜 0개 · 📁 v181 묶음은 전부 접힘 (🔑 는 키가 없으니 이름 옆 '🔑 키 필요')
  await page.goto(BASE + '/'); await openSettings();
  const a = await page.evaluate(() => {
    const f = document.querySelector('#settings'), o = {};
    const names = [...new Set([...f.elements].map(e => e.name).filter(Boolean))];
    o.n = names.length;
    o.orphan = names.filter(n => { const e = f.elements[n]; const gs = []; let p = e; while ((p = p.parentElement)) if (p.classList?.contains('sgrp')) gs.push(p.id); return gs.length !== 1; });
    o.groups = [...document.querySelectorAll('.sgrp')].map(d => d.id + ':' + (d.open ? 1 : 0)).join(' ');
    o.keyHint = document.querySelector('#sg-conn .sg-n').textContent;
    o.changed = document.querySelector('#sui-changed').textContent;
    o.dirty = document.querySelector('#sui-dirty').textContent;
    o.status = document.querySelector('#sui-status').textContent;
    o.leftovers = [...f.children].filter(c => !c.matches('.sgrp, .sadv, .sui-bar, .sui-disc')).map(c => c.outerHTML.slice(0, 80));
    return o;
  });
  if (a.n < 130) bad.push('fields ' + a.n);
  if (a.orphan.length) bad.push('not in exactly one group: ' + a.orphan.join(','));
  if (a.groups !== 'sg-main:0 sg-conn:0 sg-tg:0 sg-base:0 sg-safe:0 sg-crew:0 sg-proof:0 sg-rules:0 sg-backup:0') bad.push('open ' + a.groups);
  if (!/🔑 키 필요/.test(a.keyHint)) bad.push('key hint ' + a.keyHint);
  if (!/기본값과 다른 설정 0개/.test(a.changed)) bad.push('defaults not 0: ' + a.changed);
  if (a.dirty !== '바뀐 것 없음') bad.push('dirty ' + a.dirty);
  if (!/모드.*가상.*자동 매수.*⚡ 바로 삼 \(스캘핑\).*오늘 AI 0원/.test(a.status)) bad.push('status ' + a.status);
  if (a.leftovers.length) bad.push('leftovers ' + a.leftovers.join(' | '));
  // (처음 저장 → 다시 켜기: 예전 설정 고치기(store.js 한 번만 도는 것)가 먼저 끝나게)
  await page.click('.sui-bar button[type=submit]'); await page.waitForTimeout(200);
  await page.reload(); await openSettings();
  // 2) 모든 칸을 기본값과 다르게 (🔑 · 거래 방식 빼고) → 저장
  const setAll = await page.evaluate(() => {
    const f = document.querySelector('#settings'), want = {};
    const skip = new Set(['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayIP', 'relayKey', 'mode', 'coinMode']);
    for (const n of [...new Set([...f.elements].filter(e => !e.closest('label')?.hidden).map(e => e.name).filter(Boolean))]) { // 🐞 v228.16 숨긴 칸(성안 모델)은 화면에 없음 → 바뀜 수에 안 셈
      if (skip.has(n)) continue;
      const e = f.elements[n];
      if (e.tagName === 'SELECT') { const vs = [...e.options].map(o => o.value); e.value = vs[(vs.indexOf(e.value) + 1) % vs.length]; }
      else if (e.type === 'number') { const v = +e.value, mx = e.max === '' ? Infinity : +e.max, mn = e.min === '' ? -Infinity : +e.min, st = +e.step || 1; let nv = v + st; if (nv > mx) nv = v - st; if (nv < mn) nv = v; e.value = String(Math.round(nv * 1000) / 1000); }
      else if (e.type === 'time') e.value = n.endsWith('S') ? '07:15' : '23:10';
      else if (n === 'holidays') e.value = '2027-01-01, 2027-02-17';
      else if (n === 'favorites') e.value = 'BTC, PEPE, ONDO';
      else if (n === 'macroList') e.value = '2027-03-18 03:00 FOMC\n2027-04-13 21:30 CPI';
      else if (n === 'tgToken') e.value = '123456789:' + 'A'.repeat(35); // ✈️ v216 봇 토큰·채팅 ID 도 왕복 (tgOn 은 위 select 로 '끔' → 실제로 안 보냄)
      else if (n === 'tgChat') e.value = '987654321';
      else continue;
      want[n] = e.value;
    }
    f.elements.coinMode.value = 'only'; want.coinMode = 'only';
    f.dispatchEvent(new Event('change', { bubbles: true }));
    return want;
  });
  const b = await page.evaluate(() => ({ changed: document.querySelector('#sui-changed').textContent, dirty: document.querySelector('#sui-dirty').textContent }));
  const nSet = Object.keys(setAll).length;
  // 맡길 돈(capitalKRW)은 원래 사람마다 다른 값 · ✈️ 봇 토큰·채팅 ID 는 '바뀜' 표시 안 하는 칸(NODIFF) → '기본값과 다른 설정' 수에 안 셈
  if (!(setAll.tgToken && setAll.tgChat && setAll.tgOn === 'false')) bad.push('tg fields not set ' + JSON.stringify([setAll.tgToken, setAll.tgChat, setAll.tgOn]));
  if (!new RegExp(`다른 설정 ${nSet - 3}개`).test(b.changed)) bad.push(`changed after set ${b.changed} want ${nSet - 3}`);
  if (!new RegExp(`저장 안 한 변경 ${nSet}개`).test(b.dirty)) bad.push(`dirty after set ${b.dirty} want ${nSet}`);
  await page.click('.sui-bar button[type=submit]'); await page.waitForTimeout(300);
  const saved1 = await page.evaluate(() => ({ s: localStorage.getItem('pt.settings'), msg: document.querySelector('#sui-msg').textContent, dirty: document.querySelector('#sui-dirty').textContent }));
  if (!/저장했습니다/.test(saved1.msg)) bad.push('save msg ' + saved1.msg);
  if (saved1.dirty !== '바뀐 것 없음') bad.push('dirty after save ' + saved1.dirty);
  // 3) 다시 켜서 불러오기: 화면 값 = 넣은 값 · 그대로 저장하면 저장된 설정이 한 글자도 안 바뀜 (왕복)
  await page.reload(); await openSettings();
  const back = await page.evaluate(want => {
    const f = document.querySelector('#settings');
    return Object.entries(want).filter(([n, v]) => String(f.elements[n].value).trim() !== String(v).trim()).map(([n, v]) => `${n}:${f.elements[n].value}≠${v}`);
  }, setAll);
  if (back.length) bad.push('reload values ' + back.join(', '));
  // ☁️ v226 서버 보기(srvMode): 저장 → 다시 켜도 'view' · 서버 카드가 사무실·트레이딩 탭 맨 위에 보임
  const sv = await page.evaluate(() => ({ want: document.querySelector('#settings').elements.srvMode.value, st: JSON.parse(localStorage.getItem('pt.settings')).srvMode, cards: ['#srv-card-office', '#srv-card-trade'].map(s => { const e = document.querySelector(s); return !!e && !e.classList.contains('hide') && e.parentElement.firstElementChild === e; }) }));
  if (!(sv.want === 'view' && sv.st === 'view' && sv.cards.every(Boolean))) bad.push('srvMode round trip ' + JSON.stringify(sv));
  // ✈️ 저장된 설정엔 봇 토큰·채팅 ID 가 있고 · 💾 백업 파일엔 없음
  const tgb = await page.evaluate(async () => {
    const st = JSON.parse(localStorage.getItem('pt.settings')), B = await import(new URL('js/backup.js', location.href).href);
    const txt = JSON.stringify(B.makeBackup(localStorage));
    return { tok: st.tgToken, chat: st.tgChat, on: st.tgOn, inBk: txt.includes('AAAAAAAAAA') || txt.includes('987654321') };
  });
  if (!(tgb.tok === '123456789:' + 'A'.repeat(35) && tgb.chat === '987654321' && tgb.on === false && !tgb.inBk)) bad.push('tg round trip/backup ' + JSON.stringify({ ...tgb, tok: !!tgb.tok }));
  await page.click('.sui-bar button[type=submit]'); await page.waitForTimeout(300);
  const saved2 = await page.evaluate(() => localStorage.getItem('pt.settings'));
  const norm = s => { const o = JSON.parse(s); return JSON.stringify(o, Object.keys(o).sort()); };
  if (norm(saved1.s) !== norm(saved2)) {
    const x = JSON.parse(saved1.s), y = JSON.parse(saved2);
    bad.push('round trip changed: ' + Object.keys({ ...x, ...y }).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).join(','));
  }
  // 3b) 저장할 때 고쳐지는 값 (소문자 코인 → 대문자 · 없는 날짜 빠짐 · 빈 시간 → 기본 시간; 숫자 범위는 브라우저가 먼저 막음): 저장 뒤 화면 = 저장된 값 · '바뀐 것 없음'
  await page.evaluate(() => { const f = document.querySelector('#settings'); f.elements.wdE.value = ''; f.elements.favorites.value = 'btc, pepe'; f.elements.holidays.value = '2027-01-01, 내일'; f.dispatchEvent(new Event('input', { bubbles: true })); });
  const cl0 = await page.evaluate(() => document.querySelector('#sui-msg').textContent);
  if (cl0) bad.push('saved msg kept while editing: ' + cl0);
  await page.click('.sui-bar button[type=submit]'); await page.waitForTimeout(300);
  const cl = await page.evaluate(() => { const f = document.querySelector('#settings'), st = JSON.parse(localStorage.getItem('pt.settings')); return { we: f.elements.wdE.value, swe: st.schedule.weekday[1], fav: f.elements.favorites.value, hol: f.elements.holidays.value, sfav: st.favorites.join(', '), dirty: document.querySelector('#sui-dirty').textContent }; });
  if (!(cl.we === '21:00' && cl.swe === '21:00' && cl.fav === 'BTC, PEPE' && cl.sfav === 'BTC, PEPE' && cl.hol === '2027-01-01' && cl.dirty === '바뀐 것 없음')) bad.push('clamped values not shown after save ' + JSON.stringify(cl));
  // 3c) 저장 안 한 변경은 다른 탭에 갔다 와도 그대로
  const dl0 = await page.evaluate(() => document.querySelector('#settings').elements.dailyLossPct.value);
  await page.evaluate(() => { const f = document.querySelector('#settings'); f.elements.dailyLossPct.value = '5'; f.dispatchEvent(new Event('input', { bubbles: true })); });
  await goTab(page, 'office'); await page.waitForTimeout(150); await goTab(page, 'settings'); await page.waitForTimeout(200);
  const tb = await page.evaluate(() => ({ v: document.querySelector('#settings').elements.dailyLossPct.value, dirty: document.querySelector('#sui-dirty').textContent }));
  if (!(tb.v === '5' && tb.dirty === '저장 안 한 변경 1개')) bad.push('unsaved edit lost on tab switch ' + JSON.stringify(tb));
  // 📁 v181: 묶음·속 접기를 열고 찾기·'바뀐 것만'을 켠 채 다른 탭에 갔다 오면 → 전부 접힘 · 찾기 비움 · 전체 보기 · 저장 안 한 값은 그대로
  //          탭 안에 있는 동안은 열어 둔 묶음이 그대로 (상태 줄 다시 그리기로 안 접힘)
  await page.click('#sg-adv > summary'); await page.click('#sg-safe > summary'); await page.click('#sg-base > summary'); await page.waitForTimeout(100);
  await page.evaluate(() => document.querySelectorAll('#settings details').forEach(d => { if (!d.classList.contains('sgrp')) d.open = true; }));
  await goTab(page, 'settings'); await page.waitForTimeout(150); // 같은 탭 다시 누름 = 다시 그리기만
  const stay = await page.evaluate(() => document.querySelector('#sg-safe').open && document.querySelector('#sg-base').open);
  if (!stay) bad.push('group closed while staying in tab');
  await goTab(page, 'record'); await page.waitForTimeout(150); await goTab(page, 'settings'); await page.waitForTimeout(200);
  const f1 = await page.evaluate(() => ({ open: [...document.querySelectorAll('#tab-settings details')].filter(d => d.open).map(d => d.id || d.className), v: document.querySelector('#settings').elements.dailyLossPct.value, dirty: document.querySelector('#sui-dirty').textContent, stored: localStorage.getItem('pt.sui') }));
  if (!(f1.open.length === 0 && f1.v === '5' && f1.dirty === '저장 안 한 변경 1개' && f1.stored === null)) bad.push('v181 fold on tab return ' + JSON.stringify(f1));
  await page.fill('#sui-q', '손절'); await page.click('#sui-changed'); await page.waitForTimeout(100);
  await goTab(page, 'trade'); await page.waitForTimeout(150); await goTab(page, 'settings'); await page.waitForTimeout(200);
  const f2 = await page.evaluate(() => ({ q: document.querySelector('#sui-q').value, chg: document.querySelector('#sui-changed').classList.contains('on'), off: document.querySelectorAll('#tab-settings .sui-off').length, open: [...document.querySelectorAll('#tab-settings details')].filter(d => d.open).length, v: document.querySelector('#settings').elements.dailyLossPct.value }));
  if (!(f2.q === '' && !f2.chg && f2.off === 0 && f2.open === 0 && f2.v === '5')) bad.push('v181 search/filter reset ' + JSON.stringify(f2));
  // 3d) 찾기로 💾 백업 · 가상 매매 초기화 · 모델 이름(선택지 글)도 찾음
  for (const [w, sel] of [['백업', '#bk-save'], ['초기화', '#reset-dry'], ['절반 비용', '.srow[data-name=am-ACE]']]) {
    await page.fill('#sui-q', w); await page.waitForTimeout(100);
    if (!await page.isVisible(sel)) bad.push('search ' + w + ' → ' + sel + ' hidden');
  }
  await page.fill('#sui-q', ''); await page.waitForTimeout(100);
  await page.evaluate(v => { const f = document.querySelector('#settings'); f.elements.dailyLossPct.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); }, dl0);
  if (await page.evaluate(() => document.querySelector('#sui-dirty').textContent) !== '바뀐 것 없음') bad.push('dirty after restoring dailyLossPct');
  // 4) 위 사진 (요약 · 상태)
  // 5) 바뀐 것만 보기 → 묶음이 열리고 바뀐 줄만 · 기본값으로 1개 → 저장 안 한 변경 1개
  await page.click('#sui-changed'); await page.waitForTimeout(100);
  const c = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('.srow')].filter(r => r.offsetParent);
    return { vis: vis.length, allChg: vis.every(r => r.classList.contains('chg')), dots: vis.filter(r => !r.querySelector('.sdot').classList.contains('hide')).length };
  });
  // (✈️ 봇 토큰·채팅 ID 두 칸은 바뀜 표시가 없어 2 더 뺌)
  if (!(c.vis >= nSet - 5 && c.allChg && c.dots === c.vis)) bad.push('changed-only ' + JSON.stringify(c));
  await page.click('.srow[data-name=maxOpen] .sdef'); await page.waitForTimeout(100);
  const d = await page.evaluate(() => ({ v: document.querySelector('#settings').elements.maxOpen.value, dirty: document.querySelector('#sui-dirty').textContent }));
  if (!(d.v === '2' && d.dirty === '저장 안 한 변경 1개')) bad.push('default btn ' + JSON.stringify(d));
  await page.click('#sui-changed'); await page.waitForTimeout(100);
  // 6) 한 묶음 열기 (🛡 안전장치) 사진
  await page.click('#sg-safe > summary'); await page.waitForTimeout(150);
  await page.evaluate(() => document.querySelector('#sg-safe').scrollIntoView());
  const barOk = await page.evaluate(() => { const b = document.querySelector('.sui-bar').getBoundingClientRect(), f = document.querySelector('footer.bar').getBoundingClientRect(); return b.bottom <= f.top + 1 && b.bottom > 0; });
  if (!barOk) bad.push('save bar hidden under footer');
  if (await page.evaluate(() => localStorage.getItem('pt.sui')) !== null) bad.push('v181 open state stored on phone');
  // 7) 찾기: '손절' → 여러 묶음에서 맞는 줄만 · 맞는 묶음 열림 · 지우면 원래대로
  await page.evaluate(() => scrollTo(0, 0));
  await page.fill('#sui-q', '손절'); await page.waitForTimeout(150);
  const s = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('.srow')].filter(r => r.offsetParent);
    const groups = [...document.querySelectorAll('.sgrp')].filter(g => g.offsetParent && g.open).map(g => g.id);
    return { n: vis.length, ok: vis.every(r => r.dataset.q.includes('손절')), groups };
  });
  if (!(s.n >= 3 && s.ok && s.groups.length >= 2)) bad.push('search ' + JSON.stringify(s));
  await page.fill('#sui-q', 'zzz없는말'); await page.waitForTimeout(100);
  if (!await page.isVisible('#sui-empty')) bad.push('search empty note');
  await page.fill('#sui-q', ''); await page.waitForTimeout(100);
  const after = await page.evaluate(() => [...document.querySelectorAll('.sgrp')].map(d => d.id + ':' + (d.open ? 1 : 0)).join(' '));
  if (!/sg-safe:1/.test(after) || /sg-rules:1/.test(after)) bad.push('restore open ' + after);
  // 8) 🧪 전부 기본값(자동)으로 (확인 누름) → 🧪 바뀜 0
  await page.click('#sg-proof > summary'); await page.click('#sui-proof-reset'); await page.waitForTimeout(100);
  const p = await page.evaluate(() => ({ n: document.querySelector('#sg-proof .sg-n').textContent, gray: document.querySelector('#settings').elements.grayZone.value }));
  if (!(p.n === '' && p.gray === 'auto')) bad.push('proof reset ' + JSON.stringify(p));
  // 9) 모든 묶음 펴고: 가로 스크롤 없음 · 누르는 곳 ≥ 32px
  const lay = await page.evaluate(() => {
    document.querySelectorAll('.sgrp, .smore').forEach(d => { d.open = true; });
    const W = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('#tab-settings *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > W + 1).map(e => e.tagName + '.' + e.className + '#' + e.id).slice(0, 5);
    const small = [...document.querySelectorAll('#tab-settings button, #tab-settings select, #tab-settings input:not([type=hidden]), #tab-settings summary')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 32).map(e => (e.id || e.name || e.textContent).slice(0, 20));
    return { sw: document.documentElement.scrollWidth, W, wide, small };
  });
  if (lay.sw > lay.W || lay.wide.length) bad.push('horizontal ' + JSON.stringify(lay));
  if (lay.small.length) bad.push('small tap ' + lay.small.join(','));
  // 10) 사진 (보통 상황: 키 있음 · 몇 개만 바꿈)
  if (SHOTS) {
    await page.evaluate(() => { localStorage.setItem('pt.settings', JSON.stringify({ claudeKey: 'sk-x', bithumbKey: 'k', bithumbSecret: 's', relayIP: '3.38.120.15', maxOpen: 3, style: 'scalp', grayZone: 'shadow', aiDailyBudgetKRW: 15000, splitBuy: false })); localStorage.removeItem('pt.sui'); });
    await page.reload(); await openSettings();
    await page.evaluate(() => scrollTo(0, 0)); await shot(page, '01-top-summary.png');
    await page.click('#sg-base > summary'); await page.click('#sg-safe > summary'); await page.waitForTimeout(100);
    await page.evaluate(() => { const y = document.querySelector('#sg-safe').getBoundingClientRect().top + scrollY - 150; scrollTo(0, y); }); await shot(page, '02-group-open.png');
    await page.evaluate(() => scrollTo(0, 0)); await page.fill('#sui-q', '손절'); await page.waitForTimeout(150); await shot(page, '03-search.png');
    await page.fill('#sui-q', ''); await page.click('#sui-changed'); await page.waitForTimeout(150); await page.evaluate(() => scrollTo(0, 0)); await shot(page, '04-changed-only.png');
  }
  if (errors.length) bad.push('page errors ' + errors.join(' | '));
  await browser.close(); srv.close();
  if (bad.length) { console.error('FAIL:', bad.join('\n')); process.exit(1); }
  console.log(`SETTINGS E2E OK (칸 ${a.n}개 · 바꾼 칸 ${nSet}개 왕복 그대로)`);
})().catch(e => { console.error(e); process.exit(1); });
