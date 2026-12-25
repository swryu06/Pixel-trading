// 브라우저 통합 테스트: 빗썸·Claude·바이낸스를 가짜 응답으로 바꿔 한 번의 근무(분석→결재→매수→매도→교훈)를 돌립니다.
// 실행: node tests/app/e2e.cjs  (Playwright 필요, 스크린샷은 OUT 폴더 또는 임시 폴더)
const { chromium } = require('playwright');
const path = require('path');
const http = require('http'); const fs = require('fs');
const ROOT = path.join(__dirname, '../../app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let p = u.startsWith('/relay/') ? path.join(ROOT, '..', u) : path.join(ROOT, u); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(8123);

const MK = ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE', 'USDT'];
const BASE = { BTC: 140000000, ETH: 5000000, XRP: 3000, SOL: 250000, DOGE: 500, USDT: 1450 };
function candles(sym, unit, count) {
  const out = []; const now = Date.now();
  for (let i = 0; i < count; i++) { // 최신 먼저
    const k = i; const p = BASE[sym] * (1 - k * 0.0006 + Math.sin(k / 3) * 0.002);
    const t = new Date(now - k * unit * 60e3 + 9 * 3600e3).toISOString().slice(0, 19);
    out.push({ market: 'KRW-' + sym, candle_date_time_kst: t, opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10 + (k % 5), candle_acc_trade_price: (10 + (k % 5)) * p * (k === 0 ? 4 : 1) });
  }
  return out;
}
const calls = []; const prompts = {};
function claudeReply(body) {
  const sys = JSON.stringify(body.system || '');
  const who = (sys.match(/'픽셀 트레이딩 펌'의 (\w+)/) || sys.match(/(ZEN)입니다/) || [])[1] || 'X';
  calls.push(who); prompts[who] = (prompts[who] || '') + sys + JSON.stringify(body.messages);
  const J = o => JSON.stringify(o);
  const items = ['KRW-BTC', 'KRW-ETH', 'KRW-XRP'].map(m => ({ market: m, score: m === 'KRW-BTC' ? 2 : 0, view: '상승 흐름', evidence: [m + ' 15분봉이 20EMA 위, 거래대금 급증'] }));
  let text;
  if (who === 'NOVA') text = '오늘 국내 기사 정리입니다.\n```json\n' + J({ summary: '빗썸에 비트코인 관련 새 공지는 없고, 국내 기사 분위기는 조금 긍정적입니다.', mood: '약간 긍정', news: [
    { title: '비트코인, 현물 ETF 자금 유입에 1억4천만원대 회복', source: '블록미디어', time: '오늘 14:20', market: 'KRW-BTC', summary: 'ETF로 이틀 연속 자금이 들어오며 가격이 올랐다.', url: 'https://www.blockmedia.co.kr/archives/1' },
    { title: '지어낸 기사', source: '가짜', time: '', market: '*', summary: '링크는 지워져야 함', url: 'https://fake.example/x' }], items }) + '\n```';
  else if (who === 'TARO' || who === 'DIANA') text = J({ summary: who === 'TARO' ? '비트코인이 1시간봉 상승 추세고 20EMA 위에 있습니다.' : '비트코인 호가는 매수벽이 두껍고 김프는 1.2%로 평범합니다.', items });
  else if (who === 'LEVI') text = J({ summary: '비트코인 펀딩비는 0.01%로 평범하고 미결제약정도 천천히 늘고 있어 과열은 아닙니다.', items });
  else if (who === 'VIBE') text = J({ regime: 'risk_on', summary: '해외 가격이 먼저 오르고 있고 오른 코인이 더 많습니다. 위험 선호 분위기예요.', evidence: ['바이낸스 BTC +2.1%'] });
  else if (who === 'BULL') text = '[T1] 15분봉이 20EMA 위이고 [D4] 매수벽이 두껍습니다. 해외가 먼저 오르는 중이라 국내가 따라올 여지가 있습니다.';
  else if (who === 'BEAR') text = '[T1]은 맞지만 RSI가 높아 단기 과열입니다. 남은 시간이 짧아 목표까지 못 갈 수 있습니다.';
  else if (who === 'ZEN' && body.output_config?.format?.schema?.properties?.lesson) text = J({ lesson: '반납 전 정리 시간까지 목표에 닿기 어려운 계획은 크기를 줄여야 했다.', tags: ['risk_on'] });
  else if (who === 'ZEN') text = J({ verdict: 'BUY', conviction: 72, thesis: '추세와 수급이 같은 방향이라 몇 시간 상승 여지가 있습니다.', key_evidence: ['[T1] 20EMA 위', '[D4] 매수벽 우세'], invalidation: '15분봉이 VWAP 아래로 마감하면 틀린 것', summary: '강세 쪽 근거가 더 탄탄합니다.' });
  else if (who === 'BLITZ') text = J({ stop_price: BASE.BTC * 0.985, target_price: BASE.BTC * 1.03, size_pct: 80, rationale: 'VWAP 아래 손절', summary: '진입 지금, 손절 -1.5%, 목표 +3% 로 잡겠습니다.' });
  else if (who === 'GUARD') text = J({ aggressive: '좋은 자리', neutral: '크기만 줄이면 됨', conservative: '과열 주의', premortem: '해외가 꺾이면 같이 밀립니다', approve: true, size_multiplier: 0.8, summary: '크기를 80%로 줄여서 승인합니다.' });
  else if (who === 'ACE') text = J({ decision: 'BUY', confidence: 60, summary: '팀 의견대로 비트코인 매수 제안 올리겠습니다.' });
  else text = '출근 완료';
  const search = who === 'NOVA' ? [{ type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: '비트코인 뉴스' } }, { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: 'https://www.blockmedia.co.kr/archives/1', title: '비트코인, 현물 ETF 자금 유입', page_age: '1시간 전', encrypted_content: 'x' }] }] : [];
  return { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [...search, { type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 3000, output_tokens: 400, server_tool_use: who === 'NOVA' ? { web_search_requests: 4 } : undefined } };
}

const privateHits = [];
// 🎨 v194 사무실 탭은 탭 알약 줄 대신 코인 알약 → 탭 줄이 안 보이면 ☰ 메뉴로 이동
const goTab = async (page, n) => { if (await page.isVisible(`nav.tabs [data-tab=${n}]`)) return page.click(`nav.tabs [data-tab=${n}]`); await page.click('#b-menu'); await page.click(`#menusheet [data-go=${n}]`); };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://api.bithumb.com/**', async route => {
    const u = new URL(route.request().url()); const p = u.pathname;
    let body;
    if (p === '/v1/market/all') body = MK.map(s => ({ market: 'KRW-' + s, korean_name: { BTC: '비트코인', ETH: '이더리움', XRP: '엑스알피', SOL: '솔라나', DOGE: '도지코인', USDT: '테더' }[s], english_name: s }));
    else if (p === '/v1/ticker') body = u.searchParams.get('markets').split(',').map(m => ({ market: m, trade_price: BASE[m.slice(4)], signed_change_rate: 0.012, acc_trade_price_24h: BASE[m.slice(4)] * 1000 }));
    else if (p.startsWith('/v1/candles/minutes/')) body = candles(u.searchParams.get('market').slice(4), +p.split('/').pop(), +u.searchParams.get('count'));
    else if (p === '/v1/candles/days') body = candles(u.searchParams.get('market').slice(4), 1440, +u.searchParams.get('count'));
    else if (p === '/v1/orderbook') body = u.searchParams.get('markets').split(',').map(m => ({ market: m, orderbook_units: [{ ask_price: BASE[m.slice(4)] * 1.0002, ask_size: 1, bid_price: BASE[m.slice(4)], bid_size: 2 }] }));
    else if (p === '/v1/market/virtual_asset_warning') body = [];
    else if (p === '/v1/orders' || p === '/v1/order' || p === '/v1/accounts') { privateHits.push(p); body = {}; }
    else if (p === '/v1/accounts__') body = [{ currency: 'KRW', balance: '1000000', locked: '0' }];
    else body = {};
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
  });
  const fapi = { premiumIndex: { lastFundingRate: '0.0001', markPrice: '95000' }, openInterestHist: Array.from({ length: 25 }, (_, i) => ({ sumOpenInterestValue: String(1e9 + i * 1e6) })), globalLongShortAccountRatio: [{ longShortRatio: '1.8' }], takerlongshortRatio: [{ buySellRatio: '1.1' }] };
  await page.route('https://fapi.binance.com/**', r => { const k = new URL(r.request().url()).pathname.split('/').pop(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fapi[k] ?? {}), headers: { 'access-control-allow-origin': '*' } }); });
  await page.route('https://api.upbit.com/**', r => { const u = new URL(r.request().url()); const body = u.pathname.endsWith('/market/all') ? [{ market: 'KRW-BTC', korean_name: '비트코인' }, { market: 'KRW-ETH', korean_name: '이더리움' }] : (u.searchParams.get('markets') || 'KRW-BTC').split(',').map(m => ({ market: m, trade_price: 100, timestamp: Date.now() })); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }); });
  await page.route('https://api-manager.upbit.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ success: true, data: { notices: [] } }) }));
  await page.route('https://api.binance.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ symbol: 'BTCUSDT', lastPrice: '95000', priceChangePercent: '2.1' }), headers: { 'access-control-allow-origin': '*' } }));
  for (const h of ['https://api.alternative.me/**', 'https://api.coingecko.com/**', 'https://api.stocktwits.com/**', 'https://api.bsky.app/**', 'https://mastodon.social/**']) await page.route(h, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await page.route('https://api.anthropic.com/**', async r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const body = JSON.parse(r.request().postData());
    await new Promise(res => setTimeout(res, 150));
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(claudeReply(body)), headers: { 'access-control-allow-origin': '*' } });
  });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    localStorage.setItem('pt.settings', JSON.stringify({ claudeKey: 'sk-test', mode: 'hand', style: 'swing', strongBonus: false, nearFill: true, schedule: { weekday: ['00:00', '23:59'], weekend: ['00:00', '23:59'], noEntryMin: 0, flattenMin: 0, holidays: [] } /* 23:00~23:59 KST 에도 매매 시간 (시험이 시각에 안 흔들림) */ }));
  });
  const O = process.env.OUT || require('os').tmpdir();
  await page.goto('http://localhost:8123/');
  await page.waitForTimeout(1200);
  await page.click('#b-start');
  await page.waitForSelector('#ap-yes', { timeout: 30000 });
  await page.waitForTimeout(500);
  const label = await page.textContent('#ap-yes');
  await page.evaluate(() => document.querySelector('#approval').scrollIntoView());
  await page.screenshot({ path: O + '/h1-recommend.png' });
  await page.click('#ap-yes');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pt.state')).positions.length === 1, null, { timeout: 10000 });
  const pos = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.state')).positions[0]);
  // 손절 알림 유도: 가격을 손절가 아래로
  await page.evaluate(() => { const e = window.__engine; const p = e.st.positions[0]; e.askSell(p, 'stop', p.stop * 0.999); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: O + '/h2a-alert.png' });
  await goTab(page, 'trade'); await page.waitForTimeout(300);
  await page.screenshot({ path: O + '/h2-sellnow.png' });
  // 🐞 v226.15b: 줄을 다시 안 그려도 판 가격 칸은 매초 지금 가격 (예전엔 처음 그린 가격에 멈춤 → 그대로 누르면 옛 가격으로 기록)
  const pxNow = Math.round(pos.entry * 1.003) + 1; // 손절·목표 사이
  await page.evaluate(v => { const e = window.__engine; e.prices[e.st.positions[0].market] = v; }, pxNow);
  await page.waitForTimeout(2500);
  const soldPx = await page.evaluate(() => document.querySelector('[data-soldpx]')?.value);
  if (+soldPx !== pxNow) { console.log('FAIL 판 가격 칸이 지금 가격을 안 따라감', soldPx, pxNow); process.exitCode = 1; }
  await page.fill('[data-soldpx]', String(Math.round(pos.stop)));
  await page.click('[data-sold]');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pt.state')).positions.length === 0, null, { timeout: 10000 });
  const j = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.journal')).at(-1));
  await page.screenshot({ path: O + '/h3-done.png', fullPage: true });
  const outs = await page.evaluate(() => JSON.parse(window.__S.rawOf('outcomes') || '[]').map(o => o.reason));
  await browser.close(); srv.close();
  const ok = label.includes('샀어요') && pos.probe === true && j.probe === true && outs.includes('probe') && pos.mode === 'hand' && j.why === 'stop' && j.mode === 'hand' && privateHits.length === 0 && !errors.length;
  console.log(JSON.stringify({ label, probe: pos.probe, cost: pos.cost, outs, posMode: pos.mode, journal: { why: j.why, mode: j.mode, pnl: j.pnl }, privateHits, errors }));
  if (!ok) { console.log('HAND E2E FAIL'); process.exit(1); }
  console.log('HAND E2E OK');
})().catch(e => { console.error(e); process.exit(1); });
