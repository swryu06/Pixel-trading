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
function candles(sym, unit, count, to = '') {
  const out = []; const now = Date.now();
  const skip = to ? Math.max(0, Math.round((now - Date.parse(to)) / (unit * 60e3))) : 0; // to 가 있으면 그 전 봉부터 (옛 기록)
  for (let i = 0; i < count; i++) { // 최신 먼저
    const k = i + skip; const p = BASE[sym] * (1 - k * 0.0006 + Math.sin(k / 3) * 0.002);
    const t = new Date(now - k * unit * 60e3 + 9 * 3600e3).toISOString().slice(0, 19);
    out.push({ market: 'KRW-' + sym, candle_date_time_kst: t, opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10 + (k % 5), candle_acc_trade_price: (10 + (k % 5)) * p * (k === 0 ? 4 : 1) });
  }
  return out;
}
const calls = []; const prompts = {}; const models = {}; const batches = {}; let batchSeq = 0, batchCount = 0; const thinks = {}; const efforts = {}; let meetZB = 0; // 📝 v229 회의 안 도현·성안 호출 (교훈 쓰기 ZEN 은 뺌)
function claudeReply(body) {
  const sys = JSON.stringify(body.system || '');
  const who = (sys.match(/'픽셀 트레이딩 펌'의 (\w+)/) || sys.match(/(ZEN)입니다/) || [])[1] || 'X';
  calls.push(who); models[who] = models[who] || body.model; if (body.thinking) thinks[who] = body.thinking.type; if (body.output_config?.effort) efforts[who] = body.output_config.effort; if (who === 'BLITZ' || (who === 'ZEN' && !body.output_config?.format?.schema?.properties?.lesson)) meetZB++; prompts[who] = (prompts[who] || '') + sys + JSON.stringify(body.messages);
  const J = o => JSON.stringify(o);
  const items = ['KRW-BTC', 'KRW-ETH', 'KRW-XRP'].map(m => ({ market: m, score: m === 'KRW-BTC' ? 2 : 0, view: '상승 흐름', evidence: [m + ' 15분봉이 20EMA 위, 거래대금 급증'] }));
  let text;
  if (who === 'NOVA') text = '오늘 국내 기사 정리입니다.\n```json\n' + J({ summary: '빗썸에 비트코인 관련 새 공지는 없고, 국내 기사 분위기는 조금 긍정적입니다.', mood: '약간 긍정', news: [
    { title: '비트코인, 현물 ETF 자금 유입에 1억4천만원대 회복', source: '블록미디어', time: '오늘 14:20', market: 'KRW-BTC', summary: 'ETF로 이틀 연속 자금이 들어오며 가격이 올랐다.', url: 'https://www.blockmedia.co.kr/archives/1' },
    { title: '지어낸 기사', source: '가짜', time: '', market: '*', summary: '링크는 지워져야 함', url: 'https://fake.example/x' }], items }) + '\n```';
  else if (who === 'TARO' || who === 'DIANA') text = J({ summary: who === 'TARO' ? '비트코인이 1시간봉 상승 추세고 20EMA 위에 있습니다.' : '비트코인 호가는 매수벽이 두껍고 김프는 1.2%로 평범합니다.', items });
  else if (who === 'LEVI') text = J({ summary: '비트코인 펀딩비는 0.01%로 평범하고 미결제약정도 천천히 늘고 있어 과열은 아닙니다.', items });
  else if (who === 'VIBE') text = J({ regime: 'risk_on', summary: '해외 가격이 먼저 오르고 있고 오른 코인이 더 많습니다. 위험 선호 분위기예요.', evidence: ['바이낸스 BTC +2.1%'] });
  else if ((who === 'BULL' || who === 'BEAR') && body.output_config?.format?.schema?.properties?.conclusion) text = J(who === 'BULL' // 🗣 숫자 토론: 결론 · 근거 · 숫자 주장 (코드가 숫자표로 검산)
    ? { conclusion: '추세와 직원 점수가 받쳐 줘서 사야 합니다.', text: '민재 점수 sc_TARO 2 · [T1] 20EMA 위.', claims: [{ metric: 'sc_TARO', op: '>=', thr: 1, and: { metric: 'none', op: '>=', thr: 0 } }] }
    : { conclusion: '과열이라 지금 사면 안 됩니다.', text: 'RSI가 높고 남은 시간이 짧습니다.', claims: [{ metric: 'rsi', op: '>=', thr: 70, and: { metric: 'none', op: '>=', thr: 0 } }] });
  else if (who === 'BULL') text = '[T1] 15분봉이 20EMA 위이고 [D4] 매수벽이 두껍습니다. 해외가 먼저 오르는 중이라 국내가 따라올 여지가 있습니다.';
  else if (who === 'BEAR') text = '[T1]은 맞지만 RSI가 높아 단기 과열입니다. 남은 시간이 짧아 목표까지 못 갈 수 있습니다.';
  else if (who === 'ZEN' && body.output_config?.format?.schema?.properties?.lesson) text = J({ lesson: '반납 전 정리 시간까지 목표에 닿기 어려운 계획은 크기를 줄여야 했다.', tags: ['risk_on'] });
  else if (who === 'ZEN') text = J({ verdict: 'BUY', conviction: 72, thesis: '추세와 수급이 같은 방향이라 몇 시간 상승 여지가 있습니다.', key_evidence: ['[T1] 20EMA 위', '[D4] 매수벽 우세'], invalidation: '15분봉이 VWAP 아래로 마감하면 틀린 것', summary: '강세 쪽 근거가 더 탄탄합니다.' });
  else if (who === 'BLITZ') text = J({ stop_price: BASE.BTC * 0.985, target_price: BASE.BTC * 1.03, size_pct: 80, rationale: 'VWAP 아래 손절', summary: '진입 지금, 손절 -1.5%, 목표 +3% 로 잡겠습니다.' });
  else if (who === 'INSP' && body.output_config?.format?.schema?.properties?.entry) text = J({ decision: 'BUY', confidence: 72, entry: BASE.BTC, stop: BASE.BTC * 0.985, target: BASE.BTC * 1.03, size: 1, risk_codes: [], risk_evidence: '', thesis: '추세와 수급이 같은 방향이라 몇 시간 상승 여지가 있습니다.', invalidation: '15분봉이 VWAP 아래로 마감하면 틀린 것', key_evidence: [], summary: '성안 계산표대로 손절 -1.5% · 목표 +3% 로 사겠습니다.' }); // 📝 v229 다인 계획
  else if ((who === 'AGGR' || who === 'NEUT' || who === 'CONS') && body.output_config?.format?.schema?.properties?.verdict) text = J({ verdict: who === 'NEUT' ? 'modify' : 'approve', reasons: { AGGR: '체결이 매수 쪽이라 계획대로 가도 됩니다.', NEUT: '기회와 위험이 비슷해 크기만 조금 줄이면 됩니다.', CONS: '꼭대기 추격일 수 있지만 손절이 가까워 괜찮습니다.' }[who], risk_codes: [], stop: 0, target: 0, size: who === 'NEUT' ? 0.9 : 0, ...(who === 'CONS' ? { premortem: '해외가 꺾이면 같이 밀립니다' } : {}) }); // 🛡 v229 Haiku 리스크 팀
  else if (who === 'AGGR' || who === 'NEUT' || who === 'CONS') text = J({ view: { AGGR: '체결이 매수 쪽이라 크게 가도 됩니다.', NEUT: '기회와 위험이 비슷해 평소 크기면 됩니다.', CONS: '꼭대기 추격일 수 있어 작게 가야 합니다.' }[who], key_risk: '해외가 꺾이면 같이 밀림', size_multiplier: { AGGR: 1, NEUT: 0.75, CONS: 0.5 }[who] });
  else if (who === 'GUARD') text = J({ aggressive: '좋은 자리', neutral: '크기만 줄이면 됨', conservative: '과열 주의', premortem: '해외가 꺾이면 같이 밀립니다', approve: true, size_multiplier: 0.8, summary: '크기를 80%로 줄여서 승인합니다.' });
  else if (who === 'ACE') text = J({ decision: 'BUY', confidence: 74, summary: '팀 의견대로 비트코인 매수 제안 올리겠습니다.' });
  else if (who === 'CHIEF') text = J({ lines: ['오늘 거래는 표본 부족이에요.', 'AI 비용은 예산 안이에요.', '<b>새 장치</b>는 그림자로 기록 중이에요.'], good: [{ who: 'NOVA', why: '기사 기록 중' }, { who: 'NOBODY', why: '없는 직원' }], weak: [], changed: ['바뀐 것 없음'], alerts: [], proposals: [{ who: 'SIM', what: '문턱 표본 더 모으기', why: '표본 부족', evidence: '통과 0건' }] });
  else text = '출근 완료';
  const search = who === 'NOVA' ? [{ type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: '비트코인 뉴스' } }, { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: 'https://www.blockmedia.co.kr/archives/1', title: '비트코인, 현물 ETF 자금 유입', page_age: '1시간 전', encrypted_content: 'x' }] }] : [];
  return { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [...search, { type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 3000, output_tokens: 400, server_tool_use: who === 'NOVA' ? { web_search_requests: 4 } : undefined } };
}

// 🔍 감사관 다인: 콘솔에 '다인 · 감사관' 감사 줄 · 사무실에 그려짐 · 몸·이름표·책상이 다른 직원과 안 겹침
async function dainCheck(page, shadow = true) {
  return page.evaluate(sh => {
    window.__ptFlushLog?.(); // 🔧 v226.15 대화 저장은 2초 묶음 → 읽기 전에 바로 저장
    const con = JSON.parse(window.__S.rawOf('console') || '[]').filter(x => x.who === 'INSP');
    // 🔍 v228.103 ⚙ 다인 감사 기본 끔: 다인은 📝 계획만 말함 (감사 줄 · 🚀💰🏔🎭 표 · 🧮 임시 규칙 · '못 봐요' 줄 없음)
    const said = con.some(x => /^📝 (회의 순서|.+ 다인 계획)/.test(x.text)) && !con.some(x => /감사 →|🚀|💰|🏔|🎭|🧮 임시 규칙|못 봐요|못 봄/.test(x.text)) && !sh;
    const o = window.__office, B = o?.boxes?.() || {};
    const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    const bad = [];
    for (const k of ['INSP', 'ZEN']) for (const [j, bj] of Object.entries(B)) if (j !== k && B[k]) for (const [n1, a] of Object.entries(B[k])) for (const [n2, b] of Object.entries(bj)) if (hit(a, b)) bad.push(`${k}.${n1}×${j}.${n2}`);
    // 바깥 벽(논리 폭 360 · 양쪽 2px) 안쪽: 다인은 오른쪽 벽 옆 자리라 이름표·책상이 벽에 붙거나 잘리면 안 됨
    for (const k of ['INSP', 'ZEN']) for (const [n, a] of Object.entries(B[k] || {})) if (a[0] < 2 || a[0] + a[2] > 358) bad.push(`${k}.${n}×벽`);
    const logLine = [...document.querySelectorAll('#log .msg')].some(el => el.querySelector('.who')?.textContent === '다인' && /^계획만 \(감사 꺼짐 · 코드 · 토론 손절·목표 반영\)/.test(el.querySelector('.role')?.textContent || '') && /다인 계획/.test(el.querySelector('.txt')?.textContent || '')) && ![...document.querySelectorAll('#log .msg .txt')].some(el => /감사 → /.test(el.textContent || ''));
    return { said, drawn: !!o?.people?.INSP && !!B.INSP, bad, logLine, n: con.length, ...(said ? {} : { lines: con.map(x => x.text.slice(0, 200)) }) };
  }, shadow);
}

// 🎨 v194 사무실 탭은 탭 알약 줄 대신 코인 알약 → 탭 줄이 안 보이면 ☰ 메뉴로 이동
const goTab = async (page, n) => { if (await page.isVisible(`nav.tabs [data-tab=${n}]`)) return page.click(`nav.tabs [data-tab=${n}]`); await page.click('#b-menu'); await page.click(`#menusheet [data-go=${n}]`); };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  // 📂 v170 · 📁 v181: 기록 탭은 들어올 때마다 전부 접힘 → 아래 검사가 카드 안 버튼을 누르니 들어온 뒤 모두 펼침
  const openRecord = async () => { await goTab(page, 'record'); await page.evaluate(() => { const b = document.querySelector('#fold-all'); if (b && document.querySelector('#tab-record > .card.folded')) { if (/접기/.test(b.textContent)) b.click(); b.click(); } }); };
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://api.bithumb.com/**', async route => {
    const u = new URL(route.request().url()); const p = u.pathname;
    let body;
    if (p === '/v1/market/all') body = MK.map(s => ({ market: 'KRW-' + s, korean_name: { BTC: '비트코인', ETH: '이더리움', XRP: '엑스알피', SOL: '솔라나', DOGE: '도지코인', USDT: '테더' }[s], english_name: s }));
    else if (p === '/v1/ticker') body = u.searchParams.get('markets').split(',').map(m => ({ market: m, trade_price: BASE[m.slice(4)], signed_change_rate: 0.012, acc_trade_price_24h: BASE[m.slice(4)] * 1000 }));
    else if (p.startsWith('/v1/candles/minutes/')) body = candles(u.searchParams.get('market').slice(4), +p.split('/').pop(), +u.searchParams.get('count'), u.searchParams.get('to') || '');
    else if (p === '/v1/candles/days') body = candles(u.searchParams.get('market').slice(4), 1440, +u.searchParams.get('count'));
    else if (p === '/v1/orderbook') body = u.searchParams.get('markets').split(',').map(m => ({ market: m, orderbook_units: [{ ask_price: BASE[m.slice(4)] * 1.0002, ask_size: 1, bid_price: BASE[m.slice(4)], bid_size: 2 }] }));
    else if (p === '/v1/trades/ticks') {  const m = u.searchParams.get('market'); body = Array.from({ length: 60 }, (_, i) => ({ market: m, timestamp: Date.now() - i * 5000, trade_price: BASE[m.slice(4)], trade_volume: 0.001 * (1 + (i % 4)), ask_bid: i % 10 < 7 ? 'BID' : 'ASK' })); }
    else if (p === '/v1/market/virtual_asset_warning') body = [];
    else if (p === '/v1/accounts') body = [{ currency: 'KRW', balance: '1000000', locked: '0' }];
    else body = {};
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
  });
  const fapi = { premiumIndex: { lastFundingRate: '0.0001', markPrice: '95000' }, openInterestHist: Array.from({ length: 25 }, (_, i) => ({ sumOpenInterestValue: String(1e9 + i * 1e6) })), globalLongShortAccountRatio: [{ longShortRatio: '1.8' }], takerlongshortRatio: [{ buySellRatio: '1.1' }] };
  await page.route('https://fapi.binance.com/**', r => { const k = new URL(r.request().url()).pathname.split('/').pop(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fapi[k] ?? {}), headers: { 'access-control-allow-origin': '*' } }); });
  // ⚡ 빗썸 실시간 시세(웹소켓): 가짜 서버가 구독을 받으면 지금 가격을 한 번 보냄
  // ⚡ v197 WSBLOCK=1: 웹소켓을 바로 끊음 → 앱은 조회로 똑같이 돌아야 함 (실시간 꺼져도 매매·손절 그대로)
  await page.routeWebSocket(/ws-api\.bithumb\.com/, ws => { if (process.env.WSBLOCK) { ws.close(); return; } ws.onMessage(m => { try { const codes = JSON.parse(String(m))[1].codes || []; for (const c of codes) ws.send(JSON.stringify({ type: 'ticker', code: c, trade_price: BASE[c.slice(4)] })); } catch { /* 무시 */ } }); });
  await page.route('https://api.upbit.com/**', r => { const u = new URL(r.request().url()); const body = u.pathname.endsWith('/market/all') ? [{ market: 'KRW-BTC', korean_name: '비트코인' }, { market: 'KRW-ETH', korean_name: '이더리움' }] : (u.searchParams.get('markets') || 'KRW-BTC').split(',').map(m => ({ market: m, trade_price: 100, timestamp: Date.now() })); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }); });
  await page.route('https://api-manager.upbit.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ success: true, data: { notices: [] } }) }));
  await page.route('https://api.binance.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ symbol: 'BTCUSDT', lastPrice: '95000', priceChangePercent: '2.1' }), headers: { 'access-control-allow-origin': '*' } }));
  const cors = { 'access-control-allow-origin': '*' };
  await page.route('https://api.alternative.me/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ data: [{ value: '71', value_classification: 'Greed' }, { value: '64' }] }) }));
  await page.route('https://api.coingecko.com/**', r => {
    const u = r.request().url();
    const body = u.includes('/search/trending') ? { coins: [{ item: { id: 'bitcoin', symbol: 'btc', name: 'Bitcoin' } }] }
      : u.includes('/search?') ? { coins: [{ id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', market_cap_rank: 1 }] }
      : u.includes('/coins/') ? { sentiment_votes_up_percentage: 83.5, sentiment_votes_down_percentage: 16.5, watchlist_portfolio_users: 2000000 } : {};
    r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
  });
  const iso = m => new Date(Date.now() - m * 60e3).toISOString();
  await page.route('https://api.stocktwits.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ symbol: { watchlist_count: 9 }, messages: [{ created_at: iso(3), body: 'BTC breaking out', entities: { sentiment: { basic: 'Bullish' } } }] }) }));
  await page.route('https://api.bsky.app/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ posts: [{ record: { text: '$BTC strong', createdAt: iso(4) }, likeCount: 2 }] }) }));
  await page.route('https://mastodon.social/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify([{ created_at: iso(6), content: '<p>#bitcoin calm</p>' }]) }));
  await page.route('https://api.anthropic.com/**', async r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    // 📦 Batch API 흉내: 만들면 바로 끝난 것으로, 결과는 JSONL
    const path = new URL(r.request().url()).pathname, H = { 'access-control-allow-origin': '*' };
    const bm = path.match(/^\/v1\/messages\/batches(?:\/([^/]+))?(\/results)?$/);
    if (bm) {
      if (r.request().method() === 'POST') {
        const id = 'msgbatch_' + (++batchSeq); batches[id] = JSON.parse(r.request().postData()).requests; batchCount++;
        return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ id, type: 'message_batch', processing_status: 'in_progress' }) });
      }
      const id = bm[1];
      if (!bm[2]) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ id, type: 'message_batch', processing_status: 'ended', results_url: `https://api.anthropic.com/v1/messages/batches/${id}/results` }) });
      const lines = (batches[id] || []).map(q => JSON.stringify({ custom_id: q.custom_id, result: { type: 'succeeded', message: claudeReply(q.params) } }));
      return r.fulfill({ status: 200, contentType: 'application/binary', headers: H, body: lines.join('\n') });
    }
    const body = JSON.parse(r.request().postData());
    await new Promise(res => setTimeout(res, 150));
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(claudeReply(body)), headers: { 'access-control-allow-origin': '*' } });
  });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    localStorage.setItem('pt.settings', JSON.stringify({ claudeKey: 'sk-test', bithumbKey: 'k', bithumbSecret: 's', style: 'swing', nearFill: true, simGate: false, strongFast: false, tradeReflect: true, codeCrew: false, stfPlan: 'off', stfV1: 1 /* 🧠 v228.76 이 시험은 예전 모델 흐름(민재·헌재 AI)을 봄 */, zenOff: false, lowCut: 'off' /* 🤖 v228.4 시험 후보는 코드 점수가 1점 이하라 AI 회의 흐름을 보려고 끔 */, schedule: { always: true, weekday: ['00:00', '23:59'], weekend: ['00:00', '23:59'], noEntryMin: 0, flattenMin: 0, holidays: [] } /* 23:00~23:59 KST 에도 매매 시간 (시험이 시각에 안 흔들림) */ }));
    // 🧮 규칙(맞춘 기록)이 있어야 🔍 감사관 다인이 회의에서 말함 (처음엔 👻 그림자)
    const R = (id, metric, op, thr, side, contrast, t) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0 });
    localStorage.setItem('pt.numCal', JSON.stringify({ pv: 1, at: Date.now() - 10 * 864e5, nAbove: 200, rules: [R('r15_hi', 'r15', '>=', 1, 'con', -0.6, -3.5), R('valX_lo', 'valX', '<=', 0.8, 'con', -0.3, -2.1), R('rr_hi', 'rr', '>=', 1.5, 'pro', 0.5, 3)] }));
  });
  await page.goto('http://localhost:8123/');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/01-start.png' });
  const crewOk = await page.evaluate(() => document.querySelectorAll('#crew .ac').length === 17 && document.querySelector('#crew .ac b').textContent === '시완');
  if (process.env.SCALP) {
    // ⚡ 스캘핑: 직원 전원 회의 → 결재 없이 바로 매수 → 20분 점검 표시
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pt.settings')); s.style = 'scalp'; s.codeCrew = true; s.zenOff = true; s.chartScalp = 'on'; s.favorites = [...new Set([...(s.favorites || []), 'BTC'])]; /* 🔧 v195 검사: ⚙ 기본(📐 켬) 흐름 · 자리 성적 코인 5개 넣어 둠 → 스캔이 자리 후보로 고름(suPick) · 비트코인은 고른 코인이라 바닥 없이 회의 → 매수 */ localStorage.setItem('pt.settings', JSON.stringify(s)); localStorage.setItem('pt.setupStats', JSON.stringify({ coins: Object.fromEntries(['KRW-AAA', 'KRW-BBB', 'KRW-CCC', 'KRW-DDD', 'KRW-EEE'].map(m => [m, { at: Date.now(), rt: 0.18, u5: { pb: [40, 24, 8, 16, 8], _b: [100, 45, -10, 40, 50] } }])) })); const nc = JSON.parse(localStorage.getItem('pt.numCal')); nc.rules = nc.rules.map(r => r.side === 'con' ? { ...r, thr: r.op === '>=' ? 99 : -99 } : r); localStorage.setItem('pt.numCal', JSON.stringify(nc)); window.__engine.reload(); });
    await page.click('#b-start');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('pt.state')).positions.length === 1, null, { timeout: 30000 }).catch(async e => { console.log(JSON.stringify((await page.evaluate(() => JSON.parse(window.__S.rawOf('console')))).slice(-12).map(x => x.who + ': ' + x.text), null, 1)); throw e; });
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.state')));
    await goTab(page, 'trade'); await page.waitForTimeout(300);
    const posText = await page.evaluate(() => document.querySelector('#positions').innerText);
    // 📏 계산 보기 (⚡ 코드 직원): 줄을 누르면 직원별 계산 · 깨진 값 없음
    const calcT = await (async () => { if (!(await page.$('#board [data-calc]'))) return ''; await page.click('#board [data-calc]'); await page.waitForTimeout(200); return page.evaluate(() => document.querySelector('#board .calc')?.innerText || ''); })();
    const calcOk = /자료 있는 직원 \d+명/.test(calcT) && /합계 /.test(calcT) && /(기준 [\d.]+점 → |분위기 판정 전)/.test(calcT) && !/undefined|NaN|null/.test(calcT);
    if (!calcOk) console.log('scalp calc:', calcT);
    await page.evaluate(() => window.scrollTo(0, 0)); // 줄을 누르느라 내려간 화면을 위로 (아래 회의실 칠판을 화면 좌표로 누름)
    await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/scalp-trade.png', fullPage: true });
    await goTab(page, 'office'); await page.waitForTimeout(300);
    await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/scalp-office.png' });
    // 📈 회의실 화이트보드를 누르면 시완 예측 차트
    // 🏢 v193 픽셀·3D 공통 (화이트보드 화면 위치)
    // 💬 v226.10 말풍선이 화이트보드를 덮어도 칠판이 먼저: 일부러 말풍선 하나를 칠판 위에 올려 두고 그 자리를 누름 (예전엔 직원 카드가 열렸음)
    const cover = () => page.evaluate(() => {
      const o = window.__office, p = o.boardPoint(), k = o.who(Object.keys(o.people).find(x => !o.people[x].walking && !o.people[x].path?.length) || Object.keys(o.people)[0]);
      if (!o.bubbles[k]?.classList.contains('show')) o.say(k, '시험: 칠판 위 말풍선 · 여기를 눌러도 칠판이 열려야 해요');
      const b = o.bubbles[k], ov = o.ov.getBoundingClientRect(); b.style.left = (p.x - ov.left - b.offsetWidth / 2) + 'px'; b.style.top = (p.y - ov.top - b.offsetHeight / 2) + 'px';
      const el = document.elementFromPoint(p.x, p.y);
      return { x: p.x, y: p.y, covered: !!el?.closest('.bubble'), at: el ? el.tagName + '.' + el.className : '' };
    });
    await cover(); await page.waitForTimeout(300); const bp = await cover(); // 말풍선 나타나는 움직임(.12s)이 끝난 뒤
    if (!bp.covered) console.log('scalp board: bubble did not cover the board point', bp.at);
    if (bp) await page.mouse.click(bp.x, bp.y);
    const simChart = await page.waitForFunction(() => /60분 뒤 가격/.test(document.querySelector('#sv-lines')?.textContent || '') && document.querySelector('#sv-cv')?.width > 100, null, { timeout: 10000 }).then(() => true, () => false);
    await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/scalp-simchart.png' });
    await page.evaluate(() => document.querySelector('#sheet [data-x]')?.click());
    const meetWhy = await page.evaluate(() => (window.__ptFlushLog?.(), 0) || JSON.parse(window.__S.rawOf('console')).some(x => /📣 회의 시작 · 이유: /.test(x.text)) && !!document.querySelector('#log details.more') && !!document.querySelector('#entrycard'));
    const localStorage_console = await page.evaluate(() => (window.__ptFlushLog?.(), window.__S.rawOf('console')));
    const dain = await dainCheck(page, false); // 🧑‍⚖️ v191 도현 빼기: 다인이 증명 전에도 거름 (그림자 표시 대신 '도현 빼기')
    const zoLine = JSON.parse(localStorage_console || '[]').some(x => x.who === 'INSP' && /📝 회의 순서/.test(x.text));
    const suOn = JSON.parse(localStorage_console || '[]').some(x => /📐 후보 \d+\. 비트코인: 고른 코인/.test(x.text)); // 🔧 v195 검사: 📐 켬 흐름으로 후보를 골랐음
    const res = { boardCovered: bp.covered, suOn, zoLine, simChart, meetWhy, calls: [...new Set(calls)], pending: st.pending, scalp: st.positions[0].scalp, via: st.positions[0].via, posText, taroHasScalp: /scalp1m5m/.test(prompts.TARO || ''), novaScalp: /스캘핑\(20~60분 매매\)/.test(prompts.NOVA || ''), vibeCommunity: /fearGreed/.test(prompts.VIBE || '') && /83.5/.test(prompts.VIBE || '') && /BTC breaking out/.test(prompts.VIBE || '') && /Bluesky 받음/.test(prompts.VIBE || ''), crewOk, codeCrew: !['DIANA', 'LEVI', 'BLITZ', 'ZEN'].some(c => calls.includes(c)) && ['AGGR', 'NEUT', 'CONS'].every(c => calls.includes(c)) && JSON.parse(localStorage_console || '[]').some(x => /코드 계산/.test(x.text)), riskTeam: /태오 ?\(공격형\)/.test(prompts.ACE || '') && !calls.includes('GUARD') && /시장가 매수 \d+%/.test(prompts.ACE || ''), zenScalp: !calls.includes('ZEN') && /공정 판정 원칙/.test(prompts.ACE || '') && /📝 다인 계획/.test(prompts.ACE || '') && !/도현 판정/.test(prompts.ACE || '') && /숫자 근거/.test(prompts.ACE || ''), errors };
    console.log(JSON.stringify(res, null, 1));
    const ok = simChart && res.boardCovered && res.suOn && ['NOVA', 'VIBE', 'TARO', 'BULL', 'BEAR', 'ACE'].every(c => res.calls.includes(c)) && res.zoLine && !res.pending && res.scalp && /20분 뒤 점검|19분 뒤 점검/.test(posText) && res.taroHasScalp && res.novaScalp && res.vibeCommunity && res.crewOk && res.codeCrew && res.riskTeam && res.zenScalp && res.meetWhy && calcOk && ['meet', 'manual'].includes(res.via) && !errors.length && dain.said && dain.drawn && !dain.bad.length;
    if (!(dain.said && dain.drawn && !dain.bad.length)) console.log('dain:', JSON.stringify(dain));
    await browser.close(); srv.close();
    if (!ok) { console.log('SCALP E2E FAIL'); process.exit(1); }
    console.log('SCALP E2E OK'); return;
  }
  await page.click('#b-start');
  await page.waitForSelector('#ap-yes', { timeout: 30000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/02-approval.png', fullPage: false });
  const dain = await dainCheck(page, false); // 📝 v229 도현 없는 회의: 다인은 늘 증명 전에도 거름 (그림자 표시 없음)
  const flow = await page.evaluate(() => { // 📝 v229 회의 순서: 강혁·동헌 → 다인 계획 → 태오·서진·민호 (Haiku) → 승우
    window.__ptFlushLog?.(); const con = JSON.parse(window.__S.rawOf('console') || '[]');
    const at = (who, re) => con.findIndex(x => x.who === who && (!re || re.test(x.text)));
    return { bull: at('BULL'), bear: at('BEAR'), plan: at('INSP', /^📝 \S.* 다인 계획 \(코드 · 0원\): .*손절 [\d,.]+원\(−/), aggr: at('AGGR'), neut: at('NEUT', /고쳐서|크기→/), cons: at('CONS'), ace: at('ACE', /최종: 매수|^(✅|✏️) 승우/), zen: at('ZEN', /^(?!.*멈췄).*(판정|확신)/), blitz: at('BLITZ'), lines: con.filter(x => ['BULL', 'BEAR', 'INSP', 'AGGR', 'NEUT', 'CONS', 'ACE', 'ZEN', 'BLITZ'].includes(x.who)).map(x => `${x.who}: ${x.text.slice(0, 140)}`) };
  });
  console.log('meeting flow:\n' + flow.lines.join('\n'));
  const flowOk = [flow.bull, flow.bear, flow.plan, flow.aggr, flow.neut, flow.cons, flow.ace].every(i => i >= 0) && flow.plan > flow.bear && Math.min(flow.aggr, flow.neut, flow.cons) > flow.plan && flow.ace > Math.max(flow.aggr, flow.neut, flow.cons) && flow.zen < 0 && flow.blitz < 0;
  const dainOk = dain.said && dain.drawn && !dain.bad.length && dain.logLine && flowOk;
  if (!dainOk) console.log('dain:', JSON.stringify(dain), JSON.stringify(flow));
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/02b-approval-full.png', fullPage: true });
  // NOVA 말풍선 → 조사 노트
  const note = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.notes') || '{}'));
  await page.evaluate(() => window.__openNote?.('NOVA'));
  const sheet = await page.evaluate(() => ({ open: !document.querySelector('#sheet').classList.contains('hide'), links: [...document.querySelectorAll('#sheet a')].map(a => a.href), text: document.querySelector('#sheet').innerText }));
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/02c-news.png' });
  await page.evaluate(() => document.querySelector('#sheet-x').click());
  const notesOk = ['NOVA', 'TARO', 'DIANA', 'LEVI', 'VIBE', 'BULL', 'BEAR', 'INSP', 'AGGR', 'NEUT', 'CONS', 'ACE'].every(k => note[k]) && sheet.open && sheet.links.length === 1 && sheet.links[0].includes('blockmedia') && sheet.text.includes('지어낸 기사');
  await page.click('#ap-yes');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/03-bought.png' });
  await goTab(page, 'trade'); await page.waitForTimeout(300);
  // 📏 계산 보기: 최근 분석 후보 줄을 누르면 점수 계산 (직원별 · 합계 · 기준 · 분위기) · 다시 누르면 접힘 · 깨진 값 없음
  const calcOk = await (async () => {
    const n0 = await page.$$eval('#board [data-calc]', r => r.length);
    if (!n0) { console.log('calc: 후보 줄 없음', await page.textContent('#board')); return false; }
    await page.click('#board [data-calc]'); await page.waitForTimeout(200);
    const t = await page.evaluate(() => document.querySelector('#board .calc')?.innerText || '');
    await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/04b-calc.png', fullPage: true });
    await page.click('#board [data-calc]'); await page.waitForTimeout(200);
    const closed = await page.evaluate(() => !document.querySelector('#board .calc'));
    const ok = /자료 있는 직원 \d+명/.test(t) && /× 성적 가중치/.test(t) && /합계 [+−]?[\d.]+점/.test(t) && /기준 [\d.]+점 → 기준(까지|보다)/.test(t) && /시장 분위기: /.test(t) && /차트 품질 점수 q/.test(t) && !/undefined|NaN|null/.test(t) && closed;
    if (!ok) console.log('calc:', t, closed);
    return ok;
  })();
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/04-trade.png', fullPage: true });
  await goTab(page, 'chart'); await page.waitForTimeout(1500);
  await page.hover('#ch-chart', { position: { x: 120, y: 120 } }); await page.waitForTimeout(300);
  const chartOk = await page.evaluate(() => document.querySelector('#ch-coins button.on')?.textContent.includes('보유') && /시 .*고 .*저 .*종/.test(document.querySelector('#ch-info').textContent) && !!document.querySelector('#ch-chart canvas') && !!document.querySelector('#ch-chart a[href*="tradingview"]'));
  await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/04b-chart.png' });
  // 📊 지표 버튼: 스퀴즈 칸 끄면 아래 칸이 사라지고, 다시 켜면 돌아옴 · 고른 것 저장
  const panes = () => page.evaluate(() => document.querySelectorAll('#ch-chart table tr').length);
  const indOk = await (async () => {
    const n0 = await panes(), chips = await page.$$eval('#ch-ind button.on', bs => bs.length);
    await page.click('#ch-ind [data-i=sqz]'); await page.waitForTimeout(300);
    const n1 = await panes(), saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.chartSel') || localStorage.getItem('chartSel') || '{}').ind?.sqz);
    await page.click('#ch-ind [data-i=sqz]'); await page.click('#ch-ind [data-i=box]'); await page.click('#ch-ind [data-i=sig]'); await page.waitForTimeout(300);
    await page.click('#ch-ind [data-i=box]'); await page.click('#ch-ind [data-i=sig]'); await page.waitForTimeout(300);
    const n2 = await panes();
    if (!(chips === 4 && n1 < n0 && n2 === n0 && saved === false)) { console.log('ind', { n0, n1, n2, chips, saved }); return false; }
    return true;
  })();
  // 🐞 세로축을 끌어 자동 맞춤을 끈 뒤 다른 코인으로 바꿔도 캔들이 보여야 함 (예전엔 예전 코인 가격 범위가 남음)
  { const box = await page.$('#ch-chart'), bb = await box.boundingBox();
    await page.mouse.move(bb.x + bb.width - 20, bb.y + 60); await page.mouse.down(); await page.mouse.move(bb.x + bb.width - 20, bb.y + 200, { steps: 8 }); await page.mouse.up();
    await page.click('#ch-coins button:nth-child(2)'); await page.waitForTimeout(1500);
    await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/04c-chart-switch.png' }); }
  await goTab(page, 'trade'); await page.waitForTimeout(300);
  await page.click('[data-sell]'); await page.waitForTimeout(1500);
  // ⚡ 오토 모드: 1회, 결재 없이 자동 매수 → 팔고 나면 자동 종료
  // 🛡 v158: 방금 비트코인을 수수료만큼 손해 보고 판 건 '손실'이 아님(처음 손절 폭 절반 넘게 잃어야) → 안 막음.
  //  같은 거래가 진짜 손실이었다면 120분 쉼으로 막는지 잠깐 바꿔 보고 되돌림 → 이 단계만 끄고 오토 흐름을 봄
  const protectMsg = await page.evaluate(() => {
    const e = window.__engine, ph = e.ph(), raw = localStorage.getItem('pt.journal'), j = JSON.parse(raw), t = j.at(-1);
    const scratch = e.block(ph, 'KRW-BTC');
    Object.assign(t, { pct: -2, pnl: -2000, stopPct0: 1 }); localStorage.setItem('pt.journal', JSON.stringify(j));
    const real = e.block(ph, 'KRW-BTC');
    localStorage.setItem('pt.journal', raw);
    return /🛡 보호/.test(scratch) ? `scratch blocked: ${scratch}` : real;
  });
  await page.evaluate(() => { window.__engine.cfg.protect = false; });
  await goTab(page, 'office'); await page.click('#b-auto'); await page.waitForTimeout(200);
  await page.click('[data-an="1"]');
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/07-auto.png' });
  await page.click('#auto-go');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pt.state')).positions.length === 1, null, { timeout: 30000 }).catch(async e => { console.log(JSON.stringify((await page.evaluate(() => JSON.parse(window.__S.rawOf('console')))).slice(-8).map(x => x.who + ': ' + x.text), null, 1)); throw e; });
  const autoSt = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.state')));
  // 🌙 오토를 켜면 절전 화면(검은 화면, 사무실 그리기 멈춤) → 두 번 탭하면 돌아옴
  const sleepOn = await page.evaluate(() => !document.querySelector('#sleep').classList.contains('hide') && window.__office.paused === true && /오토 1\/1/.test(document.querySelector('#sleep-box').innerText));
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/07b-sleep.png' });
  await page.click('#sleep', { position: { x: 20, y: 20 } }); await page.waitForTimeout(100); await page.click('#sleep', { position: { x: 20, y: 20 } }); await page.waitForTimeout(200);
  const sleepOff = await page.evaluate(() => document.querySelector('#sleep').classList.contains('hide') && !window.__office.paused);
  if (!sleepOn || !sleepOff) throw new Error('절전 화면 ' + sleepOn + ' ' + sleepOff);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/08-auto-bought.png' });
  await goTab(page, 'trade'); await page.waitForTimeout(300); await page.click('[data-sell]'); await page.waitForTimeout(1500);
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem('pt.state')).auto.on, null, { timeout: 15000 });
  const autoOk = autoSt.auto.on && autoSt.auto.bought === 1 && autoSt.positions[0].auto && !autoSt.pending;
  await openRecord(); await page.waitForTimeout(300);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05-record.png', fullPage: true });
  await page.click('#recap-btn'); await page.waitForTimeout(300);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05b-recap.png' });
  const costOk = await page.evaluate(() => document.querySelector('#aicost-card').innerText.includes('다인') && document.querySelector('#aicost-card').innerText.includes('태오') && document.querySelector('#simcard').innerText.includes('통과') && /횟수/.test(document.querySelector('#outcomes').innerText));
  const recapOk = await page.evaluate(() => document.querySelector('#sheet-card').innerText.includes('결산'));
  const guardCards = await page.evaluate(() => [document.querySelector('#exitcard').innerText, document.querySelector('#slipcard').innerText, document.querySelector('#calib').innerText, document.querySelector('#bandcard').innerText]);
  const guardOk = /기준 미달|아직 점수/.test(guardCards[3]) && /횟수|아직 거래/.test(guardCards[0]) && /체결/.test(guardCards[1]) && /지금 매수 기준: \d+/.test(guardCards[2]);
  if (!guardOk) console.log('guard cards:', guardCards);
  await page.click('#sheet [data-x]');
  await openRecord(); await page.waitForTimeout(200);
  const rbOk = await (async () => { await page.click('#rb-run'); try { await page.waitForFunction(() => /근무 시간에만/.test(document.querySelector('#rebound').innerText), null, { timeout: 60000 }); return true; } catch { console.log('rebound:', await page.textContent('#rebound')); return false; } })();
  await page.evaluate(() => document.querySelector('#rebound').scrollIntoView());
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05d-rebound.png' });
  const meetings = await page.$$eval('#meetings [data-m]', b => b.length);
  await page.click('#meetings [data-m="0"]'); await page.waitForTimeout(1200);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05c-replay.png' });
  const replayOk = (await page.textContent('#stage-name')).includes('다시 보기');
  await openRecord(); await page.waitForTimeout(200); const sbOk = await page.evaluate(() => document.querySelectorAll('#scoreboard tr').length === 11);
  // 🔬 손실 부검 카드: 기록 넣고 지금 부검 버튼 → 표가 그려지고 에러 없음
  await page.evaluate(() => { localStorage.setItem('pt.autopsy', JSON.stringify({ a: { at: '2026-12-01T00:00:00Z', pct: -1, pnl: -1200, main: 'chase', cs: ['chase'] }, b: { at: '2026-12-01T01:00:00Z', pct: -0.5, pnl: -500, main: 'btc', cs: ['btc'] } })); });
  await page.click('#aut-run'); await page.waitForFunction(() => /다시|도는 중|실패/.test(document.querySelector('#aut-run').textContent), null, { timeout: 15000 });
  const autOk = await page.evaluate(() => /꼭대기 추격/.test(document.querySelector('#autcard').textContent) && document.querySelectorAll('#autcard table tr').length >= 3);
  await page.locator('#autcard').scrollIntoViewIfNeeded(); await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05d-autopsy.png' });
  // 📸 한 장 요약: 🆕 새 장치 표 (줄마다 상태·숫자, '못 읽음' 없음)
  await page.click('#onepage-btn'); await page.waitForTimeout(300);
  const one = await page.evaluate(() => document.querySelector('#sheet-card').innerText);
  const oneOk = /🆕 새 장치/.test(one) && ['빠른 돌파', '대기 작전', '추격 대기', '놓친 급등', '뉴스 신호', 'BE+', '승우 모델', '민재 코드 승격', '민재 코드 학습', '측정만', '👻 그림자', 'Haiku 5.5+Sonnet 5.6 · AI로만', '🧠 승우 생각 깊이', '실장 보고', '📋 직무표', '🔍 감사관 다인', '🗣 숫자 토론', '📊 새 숫자', '🧩 테마 동반 상승', '🧾 업비트 체결 쏠림', '📏 기준 점수 검사', '🛑 통과 구간 브레이크'].every(k => one.includes(k)) && !/못 읽음|undefined|NaN/.test(one);
  if (!oneOk) console.log('onepage:', one.slice(0, 1500));
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05e-onepage.png' });
  await page.evaluate(() => document.querySelector('#sheet [data-x]')?.click()); await page.waitForTimeout(200);
  // 📋 직무표: 19명 (🎯 v212 유진) 줄 · 깨진 값 없음 · 🧑‍💼 지금 보고 받기 → 보고 카드 (태그 지움 · 모르는 직원 뺌)
  await openRecord(); await page.waitForTimeout(300);
  // 🔍 감사관 다인 · 🗣 숫자 토론 · 📊 새 숫자 · 🔍 구조 매수 · 🩳 그림자 숏 · 🧩 테마 동반 상승 카드 · 🚧 카드의 🧾 체결 쏠림 칸: 그려지고 깨진 값 없음 · 도현은 코드 검산 표시(✅ + 한국어 조건 · [키 >= 값] 겹쳐 쓰기 없음)를 받음
  const newCards = await page.evaluate(() => ['#inspcard', '#debatecard', '#nums2card', '#rescuecard', '#shortcard', '#themecard', '#barcard'].map(s => (s === '#inspcard' ? (document.querySelector(s)?.closest('.card')?.classList.contains('hide') ? '🔍 v228.103 감사 꺼짐 → 카드 숨김' : '') : document.querySelector(s)?.innerText || ''))); // 🔍 v228.103 ⚙ 다인 감사 기본 끔 → 감사관 다인 카드 숨김
  const newCardsOk = newCards.every(t => t.trim() && !/못 그렸어요|undefined|NaN/.test(t)) && /테마/.test(newCards[5]) && /하루 요약/.test(newCards[6]) && /위험 회피 때 기준을 2점으로 올린 게 돈이 됐나/.test(newCards[6]) && /통과 구간 브레이크/.test(newCards[6]) && await page.evaluate(() => /🧾 업비트 체결 쏠림/.test(document.querySelector('#upgatecard').innerText)) && /✅ 민재 점수 1점 이상 \(실제 /.test(prompts.ZEN || '') && !/\[sc_TARO >= 1\]/.test(prompts.ZEN || '') && /숫자표/.test(prompts.BULL || '') && /숫자표/.test(prompts.BEAR || '');
  if (!newCardsOk) console.log('insp/debate/new cards:', newCards.map(t => t.slice(0, 600)), (prompts.ZEN || '').match(/숫자 토론[^"]{0,300}/g));
  const jobsOk = await page.evaluate(() => { const el = document.querySelector('#jobscard'); return el.querySelectorAll('tr[data-job]').length === 17 && !/못 읽음|undefined|NaN/.test(el.innerText) && /실장/.test(el.innerText); });
  if (!jobsOk) console.log('jobs:', await page.evaluate(() => document.querySelector('#jobscard').innerText.slice(0, 1500)));
  await page.evaluate(() => { localStorage.removeItem('pt.chiefAsk'); window.__S.remove('chiefLog'); });
  await page.click('#chief-run');
  const chiefOk = await page.waitForFunction(() => /표본 부족이에요/.test(document.querySelector('#chiefcard').innerText) && /개선 제안서/.test(document.querySelector('#chiefcard').innerText), null, { timeout: 15000 }).then(() => true, () => false)
    && await page.evaluate(() => { const t = document.querySelector('#chiefcard').innerHTML; return !/<b>새 장치/.test(t) && !/없는 직원/.test(t) && /기찬/.test(t) && JSON.parse(window.__S.rawOf('chiefLog'))[0].ask === 1 && !/못 읽음|undefined|NaN/.test(document.querySelector('#chiefcard').innerText); });
  if (!chiefOk) console.log('chief:', await page.evaluate(() => document.querySelector('#chiefcard').innerText.slice(0, 800)));
  await page.locator('#chiefcard').scrollIntoViewIfNeeded(); await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/05f-chief.png' });
  await page.evaluate(() => window.__openNote?.('CHIEF')); await page.waitForTimeout(200);
  const chiefSheet = await page.evaluate(() => /직무/.test(document.querySelector('#sheet').innerText) && /오늘 한 일/.test(document.querySelector('#sheet').innerText) && /표본 부족이에요/.test(document.querySelector('#sheet').innerText));
  await page.evaluate(() => document.querySelector('#sheet-x')?.click()); await page.waitForTimeout(200);
  // 👔 v170: ⏸ 새 매수 멈춤 이름 · 🔌 불빛 칩 · 🔔 대표님 할 일 칩 · 기록 카드 접기 · 판정 상자 아래 관망 이유
  const v170 = await page.evaluate(async () => {
    const q = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), o = {};
    o.kill = /새 매수 멈춤/.test(q('#b-kill').innerText) && /보유 손절·정리는 계속/.test(q('#b-kill').innerText) && !/긴급정지/.test(document.body.innerText);
    o.lights = /^🔌[🟢🟡🔴⚪⚫]{6} ⚡[🟢🟡⚪](\d+초)?$/u.test(q('#lights')?.textContent || ''); // ⚡ v197 실시간 꼬리
    q('#lights').click(); await wait(150);
    const ls = q('#sheet-card').innerText;
    o.lightsSheet = ['⚡ 실시간', '빗썸 시세', '전달 서버', 'Claude', '업비트', '바이낸스', 'CoinGecko'].every(k => ls.includes(k)) && /정상 · /.test(ls) && /꺼짐 \(설정\)/.test(ls);
    q('#sheet [data-x]')?.click(); await wait(100);
    const e = window.__engine; o.bell0 = q('#bell').classList.contains('hide');
    e.st.credit = { at: Date.now() }; window.__owner.tick();
    o.bell1 = !q('#bell').classList.contains('hide') && q('#bell').textContent === '🔔 1';
    q('#bell').click(); await wait(150); o.bellGo = /충전금 부족/.test(q('#sheet-card').innerText); q('#sheet [data-x]')?.click();
    e.st.credit = null; window.__owner.tick(); o.bell2 = q('#bell').classList.contains('hide');
    // 📂 모두 접기 → 카드 접힘 · 한 줄 설명 · 💸 카드만 펼치면 기억 → 다시 모두 펼치기
    q('#fold-all').click(); await wait(100);
    const cards = [...document.querySelectorAll('#tab-record > .card')], folded = cards.filter(c => c.classList.contains('folded'));
    const sb = cards.find(c => c.querySelector('#scoreboard'));
    o.fold = cards.length >= 40 && folded.length === cards.length && !q('#aicost-card').offsetParent && /채점합니다/.test(sb.querySelector('.foldline').innerText);
    q('#aicost-card').closest('.card').querySelector('h2').click(); await wait(100);
    o.foldOne = !q('#aicost-card').closest('.card').classList.contains('folded') && !!q('#aicost-card').offsetParent && !localStorage.getItem('pt.fold');
    o.chip = [...document.querySelectorAll('#tab-record > .card.folded .fchip')].some(c => !c.classList.contains('hide') && c.textContent.trim());
    o.maxCol = /📏 최대/.test(q('#aicost-card').innerText);
    q('#fold-all').click(); await wait(100);
    o.unfold = !document.querySelector('#tab-record > .card.folded') && !localStorage.getItem('pt.fold');
    // 📁 v181: 다른 탭에 갔다 오면 전부 접힘 · 같은 탭 안 5초 다시 그리기로는 안 접힘
    window.__owner.tick(); window.__owner.tick(Date.now() + 6e3); await wait(50);
    o.stayOpen = !document.querySelector('#tab-record > .card.folded');
    q('[data-tab=office]').click(); await wait(50); q('[data-tab=record]').click(); await wait(100);
    const cs2 = [...document.querySelectorAll('#tab-record > .card.foldable')];
    o.reFold = cs2.length >= 40 && cs2.every(c => c.classList.contains('folded')) && q('#fold-all').textContent === '📂 모두 펼치기' && !document.querySelector('#tab-record details[open]');
    // 📋 v183 D-n 칩: 트레이딩 탭 위 · 누르면 기록 탭 + 📋 현황판만 펼침 (다른 카드는 v181 대로 접힘)
    q('[data-tab=trade]').click(); await wait(100);
    o.dnChip = /^📋 켜짐 \d+( · 막힘 \d+)? · (가장 가까운 장치: .+ 약 D-\d+|증명 중 \d+개 · 지금 추세론 아직 멀어요|증명 중인 장치 없음)$/.test(q('#dn-chip')?.textContent || '') && !!q('#dn-chip').offsetParent;
    q('#dn-chip').click(); await wait(150);
    const lvc = q('#leverscard').closest('.card'), cs3 = [...document.querySelectorAll('#tab-record > .card.foldable')];
    o.dnOpen = q('#tab-record').classList.contains('on') && !lvc.classList.contains('folded') && !!q('#leverscard').offsetParent && cs3.filter(c => c !== lvc).every(c => c.classList.contains('folded'));
    q('#fold-all').click(); await wait(100); // 아래 검사용으로 다시 모두 펼침
    o.err = !!q('#errcard');
    o.why = /^마지막 회의: \S.* \((방금|\d+분 전|\d+시간 전)\)$/.test(q('#v-why')?.textContent || '') && !/undefined/.test(q('#v-why').textContent);
    return o;
  });
  const v170Ok = Object.values(v170).every(Boolean);
  if (!v170Ok) console.log('v170:', JSON.stringify(v170));
  await goTab(page, 'office'); await page.waitForTimeout(200);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/07-v170-office.png' });
  await goTab(page, 'settings'); await page.waitForTimeout(300);
  await page.screenshot({ path: (process.env.OUT || require('os').tmpdir()) + '/06-settings.png' });
  await page.evaluate(() => { const d = document.querySelector('#sg-conn'); if (d) d.open = true; }); // ⚙ v177 🔑 묶음 (가상 모드는 Claude 키만 있으면 닫혀 있음)
  await page.click('#t-check'); await page.waitForFunction(() => !/불러 보는 중/.test(document.querySelector('#t-out').textContent), null, { timeout: 20000 });
  const checkOut = await page.textContent('#t-out');
  const checkOk = /✓ 빗썸 연결 모두 정상/.test(checkOut) && /✓ 과거 5분봉/.test(checkOut) && /✓ 최근 체결/.test(checkOut);
  if (!checkOk) console.log('bithumb check:', checkOut);
  await page.evaluate(async () => { window.__engine.reflectPolled = 0; await window.__engine.pollReflect(); }); // 📦 교훈 Batch 결과 받기
  const st = await page.evaluate(() => ({ state: JSON.parse(localStorage.getItem('pt.state')), journal: JSON.parse(localStorage.getItem('pt.journal') || '[]'), lessons: JSON.parse(localStorage.getItem('pt.lessons') || '[]'), preds: JSON.parse(window.__S.rawOf('preds') || '[]').length, reflectQ: JSON.parse(localStorage.getItem('pt.reflectQ') || '[]').length }));
  console.log(JSON.stringify({ calls, errors, day: st.state.day, cash: st.state.cash, positions: st.state.positions.length, journal: st.journal, lessons: st.lessons, preds: st.preds }, null, 1));
  await browser.close(); srv.close();
  const want = ['NOVA', 'TARO', 'DIANA', 'LEVI', 'VIBE', 'BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS', 'ACE']; // 📝 v229 도현·성안 없음 · 📝 v228.20 다인 계획은 코드 (AI 안 부름)
  const usedSpecs = prompts.LEVI.includes('fundingPct') && prompts.TARO.includes('tradingagents_spec') && prompts.ACE.includes('var_95_1d_pct') && prompts.TARO.includes('ADX(14)') && !meetZB;
  const bad = [!/🛡 보호/.test(protectMsg) && 'protect ' + protectMsg, !v170Ok && 'v170 owner screen ' + JSON.stringify(v170), !crewOk && 'crew cards', !chartOk && 'chart tab', !indOk && 'chart indicators', !sbOk && 'scoreboard', !oneOk && 'onepage new kit', !calcOk && 'board calc view', !newCardsOk && 'insp/debate/theme cards', !jobsOk && 'jobs card', !chiefOk && 'chief report', !chiefSheet && 'chief sheet', !calls.includes('CHIEF') && 'chief call', !autOk && 'autopsy card', !recapOk && 'recap', !(meetings >= 2) && 'meetings', !replayOk && 'replay', !notesOk && 'notes/sheet', !usedSpecs && 'upstream specs/indicators not in prompts', errors.length && 'page errors', want.some(w => !calls.includes(w)) && 'missing agent', calls.includes('INSP') && models.INSP !== 'claude-haiku-5-5' && 'dain AI called (v228.20: code plan · v228.39 Haiku 그림자만)', !autoOk && 'auto mode', !costOk && 'cost/sim cards', !guardOk && 'guard cards', !checkOk && 'bithumb check', !rbOk && 'rebound test', !prompts.NOVA.includes('전에 정리한 뉴스') && 'nova light search', !(models.NOVA === 'claude-haiku-5-5' && models.TARO === 'claude-sonnet-5-6' && models.DIANA === 'claude-haiku-5-5' && models.VIBE === 'claude-haiku-5-5' && models.LEVI === 'claude-haiku-5-5' && (models.INSP === undefined || models.INSP === 'claude-haiku-5-5') && models.ACE === 'claude-haiku-5-5' /* v228.46 승우 Haiku 결재 */ && ['BULL', 'BEAR'].every(k => models[k] === 'claude-haiku-5-5') && ['AGGR', 'NEUT', 'CONS'].every(k => models[k] === 'claude-haiku-5-5')) && 'per-agent models ' + JSON.stringify(models), /가중치를 줍니다/.test(JSON.stringify(prompts)) && 'weight leaked to prompt', st.journal.length !== 2 && 'journal', st.lessons.length !== 2 && 'lesson', !(thinks.DIANA === 'disabled' && thinks.LEVI === 'disabled' && ['AGGR', 'NEUT', 'CONS'].every(k => thinks[k] === 'adaptive' && efforts[k] === 'medium') /* v228.87 1층 보통 */) && 'think ' + JSON.stringify(thinks) + JSON.stringify(efforts), !(['ACE', 'TARO', 'BULL', 'CONS'].every(k => /✂ 답은 짧게/.test(prompts[k] || ''))) && 'brief rule', !(batchCount >= 2) && 'reflect batch ' + batchCount, st.reflectQ && 'reflect queue left', !st.lessons.every(l => l.id) && 'lesson id', !st.journal.every(t => Array.isArray(t.sit) && 'stopPct0' in t) && 'trade sit/plan', st.state.positions.length && 'position left'].filter(Boolean);
  if (!dainOk) bad.push('dain (INSP line/office)');
  if (bad.length) { console.error('FAIL:', bad.join(', ')); process.exit(1); }
  if (process.env.SIZES) console.log('SIZES', JSON.stringify(Object.fromEntries(Object.entries(prompts).map(([k, v]) => [k, [v.length, calls.filter(c => c === k).length]]))));
  console.log('E2E OK');
})().catch(e => { console.error(e); process.exit(1); });
