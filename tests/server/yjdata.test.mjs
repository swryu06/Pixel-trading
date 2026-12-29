// 📈 v228.184 유진 주식 두뇌 2단계 · 서버 (server/toss.mjs yj* · runner 읽기 목록):
//  조회 전용 (GET · 공식 경로만 · 계좌 머리글 없음) · 같은 토큰 하나 · 한도 장부 (미국·국내 먼저 · 절반까지 · 429 쉼) · 종목 이름 검사 · 쓰기 목록에 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { makeToss, makeTossBudget, tossGroup, yjSym, yjPathOk, YJ, YJ_OPS, PATHS } from '../../server/toss.mjs';

const K1 = 'client-id-ABCDEFGH1234', K2 = 'client-secret-ZYXWVUT98765';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
function fake(o = {}) {
  const S = { hits: [], tokN: 0, valid: '', hold: null, n429: o.n429 || {}, rl: o.rl || {} };
  const srv = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const u = new URL(req.url, 'http://x'), p = u.pathname;
    S.hits.push({ m: req.method, p, q: Object.fromEntries(u.searchParams), acct: req.headers['x-tossinvest-account'] || '', body });
    const J = (code, j, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(j)); };
    if (p === '/oauth2/token') { S.tokN++; S.valid = 'Bearer tok' + S.tokN; return J(200, { access_token: 'tok' + S.tokN, expires_in: 86400 }); }
    if (req.headers.authorization !== S.valid) return J(401, { error: { code: 'token-revoked' } });
    if (S.n429[p] > 0) { S.n429[p]--; return J(429, { error: { code: 'rate-limit-exceeded' } }, { 'retry-after': '3', 'x-ratelimit-limit': '15', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1' }); }
    const rl = S.rl[p] ? { 'x-ratelimit-limit': String(S.rl[p][0]), 'x-ratelimit-remaining': String(S.rl[p][1]), 'x-ratelimit-reset': '1' } : {};
    if (S.hold && S.hold.p === p) await S.hold.wait;
    if (p === '/api/v1/market-calendar/KR') { const d = u.searchParams.get('date'); return J(200, { result: { today: { date: d, integrated: { preMarket: { startTime: `${d}T08:00:00+09:00`, endTime: `${d}T08:50:00+09:00` }, regularMarket: { startTime: `${d}T09:00:00+09:00`, endTime: `${d}T15:30:00+09:00`, singlePriceAuctionStartTime: `${d}T15:20:00+09:00` }, afterMarket: null } }, previousBusinessDay: null, nextBusinessDay: null } }, rl); }
    if (p === '/api/v1/market-calendar/US') { const d = u.searchParams.get('date'); return J(200, { result: { today: { date: d, dayMarket: { startTime: `${d}T09:00:00+09:00`, endTime: `${d}T16:50:00+09:00` }, preMarket: null, regularMarket: { startTime: `${d}T23:30:00+09:00`, endTime: `${d}T06:00:00+09:00`.replace(d, d) }, afterMarket: null } } }, rl); }
    if (p === '/api/v1/stocks/all') return J(200, { result: [{ symbol: '005930', name: '삼성전자', securityType: 'STOCK', isCommonShare: true, isinCode: 'x' }, { symbol: '091160', name: 'KODEX 반도체', securityType: 'STOCK', isCommonShare: true }, { symbol: '0101N0', name: '새종목', securityType: 'STOCK', isCommonShare: true }, { symbol: 'bad sym', name: 'x', securityType: 'STOCK', isCommonShare: true }, { symbol: '000020', name: '우선', securityType: 'STOCK', isCommonShare: false }] }, rl);
    if (p === '/api/v1/stocks') return J(200, { result: u.searchParams.get('symbols').split(',').map(s => ({ symbol: s, name: 'N' + s, market: 'KOSPI', securityType: 'STOCK', isCommonShare: true, status: 'ACTIVE', currency: 'KRW', leverageFactor: s === '000660' ? '2' : null, koreanMarketDetail: { liquidationTrading: false, nxtSupported: true, krxTradingSuspended: false, nxtTradingSuspended: false }, accountNo: '9999' })) }, rl);
    if (/^\/api\/v1\/stocks\/[^/]+\/warnings$/.test(p)) return J(200, { result: [{ warningType: 'VI_STATIC', exchange: 'KRX', startDate: '2026-12-29', endDate: null }] }, rl);
    if (p === '/api/v1/rankings') return J(200, { result: { rankedAt: '2026-12-29T10:00:00+09:00', rankings: [{ rank: 1, symbol: '005930', currency: 'KRW', price: { lastPrice: '72000', basePrice: '71000' }, tradingVolume: '100', tradingAmount: '7200000' }, { rank: 2, symbol: '091160', currency: 'KRW', price: { lastPrice: '1', basePrice: '1' }, tradingVolume: '1', tradingAmount: '1' }] } }, rl);
    if (p === '/api/v1/prices') return J(200, { result: u.searchParams.get('symbols').split(',').map(s => ({ symbol: s, timestamp: '2026-12-29T10:00:00+09:00', lastPrice: '72000', currency: 'KRW' })) }, rl);
    if (p === '/api/v1/candles') return J(200, { result: { candles: [{ timestamp: '2026-12-29T10:01:00+09:00', openPrice: '1', highPrice: '2', lowPrice: '1', closePrice: '2', volume: '5', currency: 'KRW' }, { timestamp: '2026-12-29T10:00:00+09:00', openPrice: '1', highPrice: '1', lowPrice: '1', closePrice: '1', volume: '3', currency: 'KRW' }], nextBefore: '2026-12-29T09:59:00+09:00' } }, rl);
    if (p === '/api/v1/orderbook') return J(200, { result: { timestamp: '2026-12-29T10:00:01+09:00', currency: 'KRW', asks: [{ price: '72100', volume: '10' }], bids: [{ price: '72000', volume: '5' }] } }, rl);
    if (p === '/api/v1/trades') return J(200, { result: [{ price: '72000', volume: '1', timestamp: '2026-12-29T10:00:02+09:00', currency: 'KRW' }] }, rl);
    if (p === '/api/v1/price-limits') return J(200, { result: { timestamp: '2026-12-29T10:00:00+09:00', upperLimitPrice: '93600', lowerLimitPrice: '50400', currency: 'KRW' } }, rl);
    if (p === '/api/v1/accounts') return J(200, { result: [{ accountNo: '1234567890', accountSeq: 7, accountType: 'BROKERAGE' }] });
    return J(404, { error: { code: 'nf' } });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ S, base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}
const NOW = Date.parse('2026-12-29T01:00:30Z'); // KST 10:00:30
const mk = (F, o = {}) => makeToss({ base: F.base, keys: () => ({ k1: K1, k2: K2 }), now: o.now || (() => NOW), sleep: async () => {}, store: { load: () => null, save: () => {} }, ...(o.budget ? { budget: o.budget } : {}) });

test('📈 서버: yj 조회 11개 = 공식 GET 경로만 · 계좌 머리글 없음 · 모양 정리 (키·계좌 칸 안 섞임) · 토큰 하나', async () => {
  const F = await fake();
  try {
    let clk = NOW; const t = mk(F, { now: () => (clk += 1100) - 1100 }); // 한 번 부를 때마다 1.1초 (초당 한도 안)
    const cal = await t.op('yjCalendar', { mc: 'KR' });
    assert.equal(cal.ok, true); assert.equal(cal.q, '2026-12-29', '한국 날짜'); assert.equal(cal.today.reg.s, Date.parse('2026-12-29T00:00:00Z')); assert.equal(cal.today.post, null); assert.ok(cal.today.pre);
    const us = await t.op('yjCalendar', { mc: 'US' }); assert.equal(us.q, '2026-12-28', '미국은 뉴욕 날짜'); assert.ok(us.today.day, '데이마켓은 따로 칸 (엔진은 정규장만 씀)');
    const ms = await t.op('yjMaster', { market: 'KOSPI' });
    assert.deepEqual(ms.list.map(x => x.s), ['005930', '0101N0'], '주식팀 종목 · 이상한 이름 · 우선주 빠짐');
    assert.deepEqual(F.S.hits.find(h => h.p === '/api/v1/stocks/all').q, { market: 'KOSPI', status: 'ACTIVE', securityType: 'STOCK', commonShare: 'true' });
    const st = await t.op('yjStocks', { syms: ['005930', '000660', 'VOO', 'x y'] });
    assert.deepEqual(st.list.map(x => [x.sym, x.lev, x.kr.krxSusp]), [['005930', null, false], ['000660', '2', false]]);
    assert.ok(!JSON.stringify(st).includes('9999'), '모르는 칸 (accountNo 등) 안 넘김');
    const w = await t.op('yjWarnings', { sym: '005930' }); assert.deepEqual(w.list, [{ type: 'VI_STATIC', ex: 'KRX', s: '2026-12-29', e: null }]);
    const rk = await t.op('yjRankings', { mc: 'KR', count: 500 });
    assert.equal(rk.list.length, 1, '주식팀 종목은 순위에서도 빠짐'); assert.equal(rk.list[0].amt, 7200000);
    assert.deepEqual(F.S.hits.find(h => h.p === '/api/v1/rankings').q, { type: 'MARKET_TRADING_AMOUNT', marketCountry: 'KR', duration: 'realtime', excludeInvestmentCaution: 'true', count: '100' });
    const px = await t.op('yjPrices', { syms: ['005930'] }); assert.equal(px.list[0].ts, Date.parse('2026-12-29T01:00:00Z')); assert.ok(px.rx > NOW);
    const cd = await t.op('yjCandles1m', { sym: '005930', count: 999, before: '2026-12-29T10:00:00+09:00' });
    assert.equal(cd.bars[0][0], Date.parse('2026-12-29T01:01:00Z')); assert.deepEqual(cd.bars[0].slice(1), [1, 2, 1, 2, 5]); assert.equal(cd.next, '2026-12-29T09:59:00+09:00'); assert.equal(cd.cur, 'KRW');
    assert.deepEqual(F.S.hits.filter(h => h.p === '/api/v1/candles').at(-1).q, { symbol: '005930', interval: '1m', count: '200', before: '2026-12-29T10:00:00+09:00' });
    const ob = await t.op('yjOrderbook', { sym: '005930' }); assert.deepEqual([ob.asks[0], ob.bids[0]], [[72100, 10], [72000, 5]]);
    const tr = await t.op('yjTrades', { sym: '005930', count: 80 }); assert.equal(tr.list[0].px, 72000); assert.equal(F.S.hits.filter(h => h.p === '/api/v1/trades')[0].q.count, '50');
    const lm = await t.op('yjLimits', { sym: '005930' }); assert.equal(lm.up, 93600);
    const b = await t.op('yjBudget'); assert.equal(b.ok, true); assert.ok(b.g.MARKET_DATA);
    for (const h of F.S.hits) {
      assert.equal(h.acct, '', '계좌 머리글 없음');
      if (h.p !== '/oauth2/token') { assert.equal(h.m, 'GET', `${h.p} GET 만`); assert.ok(yjPathOk(h.p), `${h.p} 공식 유진 경로`); }
    }
    assert.equal(F.S.tokN, 1, '토큰은 한 번만 (같은 하나)');
    assert.ok(!F.S.hits.some(h => /orders|accounts|holdings|buying-power|sellable|transactions|exchange-rate/.test(h.p)));
  } finally { F.close(); }
});

test('📈 서버: 종목 이름 검사 · 주식팀 종목·이상한 이름은 부르지도 않음 · 시장 이름 이상 거절', async () => {
  assert.equal(yjSym('005930'), '005930'); assert.equal(yjSym('0101n0'), '0101N0'); assert.equal(yjSym('aapl'), 'AAPL'); assert.equal(yjSym('BRK.B'), 'BRK.B');
  for (const x of ['091160', '229200', '069500', '042700', 'VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL', '', 'A B', '../x', '12345', 'TOOLONG', '1234567', 'ABCDEF']) assert.equal(yjSym(x), '', x);
  assert.equal(yjSym('AAPL', 'KR'), ''); assert.equal(yjSym('005930', 'US'), '');
  const F = await fake();
  try {
    const t = mk(F);
    for (const [op, a] of [['yjCandles1m', { sym: 'VOO' }], ['yjOrderbook', { sym: '../orders' }], ['yjWarnings', { sym: '091160' }], ['yjTrades', {}], ['yjLimits', { sym: 'a/b' }], ['yjMaster', { market: 'KR_ETC' }], ['yjRankings', { mc: 'JP' }], ['yjCalendar', { mc: '' }]]) {
      const r = await t.op(op, a); assert.equal(r.ok, false, op);
    }
    assert.equal(F.S.hits.length, 0, '하나도 안 부름');
    assert.deepEqual(await t.op('yjPrices', { syms: ['VOO', 'SPXL'] }), { ok: true, list: [], rx: NOW });
  } finally { F.close(); }
});

test('📈 서버: 한도 장부 (순수) — 미국·국내 먼저 · 초당 절반까지 · 남은 한도 절반 아래면 양보 · 429 Retry-After 쉼 · 유진 429 연달아면 더 길게', () => {
  let t = 1e6; const B = makeTossBudget({ now: () => t });
  assert.equal(B.admit('MARKET_DATA').ok, true);
  B.hiStart('MARKET_DATA'); const a = B.admit('MARKET_DATA'); assert.equal(a.ok, false); assert.match(a.why, /미국·국내 먼저/);
  B.hiEnd('MARKET_DATA'); assert.equal(B.admit('MARKET_DATA').ok, false, '방금 끝난 미국·국내 다음 0.3초도 양보');
  t += 400; assert.equal(B.admit('MARKET_DATA').ok, true);
  // 초당 절반 (MARKET_DATA 15 → 7)
  for (let i = 0; i < 7; i++) { assert.equal(B.admit('MARKET_DATA').ok, true, `#${i}`); B.loStart('MARKET_DATA'); }
  const c = B.admit('MARKET_DATA'); assert.equal(c.ok, false); assert.match(c.why, /초당 7번/);
  t += 1001; assert.equal(B.admit('MARKET_DATA').ok, true);
  // 헤더: 남은 한도 (limit 20 → 유진 10 · 남은 ≤ 10 이면 양보)
  const H = o => ({ get: k => o[k] ?? null });
  B.record('MARKET_DATA_CHART', { status: 200, headers: H({ 'x-ratelimit-limit': '20', 'x-ratelimit-remaining': '10', 'x-ratelimit-reset': '1' }) });
  assert.equal(B.admit('MARKET_DATA_CHART').ok, false, '남은 한도가 절반 아래');
  B.record('MARKET_DATA_CHART', { status: 200, headers: H({ 'x-ratelimit-remaining': '15' }) }); assert.equal(B.admit('MARKET_DATA_CHART').ok, true);
  t += 2000; B.record('MARKET_DATA_CHART', { status: 200, headers: H({ 'x-ratelimit-remaining': '1' }) }); t += 1500; assert.equal(B.admit('MARKET_DATA_CHART').ok, true, '오래된 남은 한도는 안 믿음');
  // 모르는 그룹 (STOCK) → 기본 2 → 유진 1
  B.loStart('STOCK'); assert.equal(B.admit('STOCK').ok, false); t += 1001; assert.equal(B.admit('STOCK').ok, true);
  // 429 (미국·국내 쪽이 받아도) → 유진 쉼 (Retry-After 3초)
  B.record('MARKET_DATA', { status: 429, headers: H({ 'x-ratelimit-reset': '1' }), retryMs: 3000 });
  const d = B.admit('MARKET_DATA'); assert.equal(d.ok, false); assert.ok(d.waitMs >= 2900 && d.waitMs <= 3000, String(d.waitMs));
  t += 3001; assert.equal(B.admit('MARKET_DATA').ok, true);
  // 유진 429 연달아 → 2배씩 (상한 120초)
  B.record('RANKING', { lo: true, status: 429, retryMs: 1000 }); assert.ok(B.admit('RANKING').waitMs <= 1000);
  t += 1001; B.record('RANKING', { lo: true, status: 429, retryMs: 1000 }); assert.ok(B.admit('RANKING').waitMs > 1500, '두 번째는 더 길게');
  t += 5000; B.record('RANKING', { lo: true, status: 200 }); B.record('RANKING', { lo: true, status: 429, retryMs: 1000 }); assert.ok(B.admit('RANKING').waitMs <= 1000, '성공 뒤엔 다시 처음부터');
  // 그룹 이름 (공식 명세 Rate Limits Group)
  assert.equal(tossGroup('GET', PATHS.candles), 'MARKET_DATA_CHART'); assert.equal(tossGroup('GET', '/api/v1/prices'), 'MARKET_DATA'); assert.equal(tossGroup('GET', '/api/v1/stocks/all'), 'STOCK_ALL');
  assert.equal(tossGroup('GET', '/api/v1/stocks/005930/warnings'), 'STOCK'); assert.equal(tossGroup('GET', PATHS.calKR), 'MARKET_INFO'); assert.equal(tossGroup('POST', PATHS.orders), 'ORDER'); assert.equal(tossGroup('GET', PATHS.order('x')), 'ORDER_HISTORY');
});

test('📈 서버: 미국·국내 호출이 걸려 있으면 유진은 부르지 않고 양보 · 국내 길은 그대로 됨 · 유진 429 뒤 쉬는 동안도 국내는 됨', async () => {
  const F = await fake({ rl: { '/api/v1/prices': [15, 14] } });
  try {
    const t = mk(F, { now: () => Date.now() });
    await t.op('yjCalendar', { mc: 'KR' }); // 토큰 먼저
    let rel; F.S.hold = { p: '/api/v1/prices', wait: new Promise(r => { rel = r; }) };
    const lane = t.op('krPrices', { syms: ['091160'] }); // 🇰🇷 국내 3칸 (hi)
    await new Promise(r => setTimeout(r, 60));
    const n0 = F.S.hits.filter(h => h.p === '/api/v1/prices').length;
    const y = await t.op('yjPrices', { syms: ['005930'] });
    assert.equal(y.ok, false); assert.equal(y.rate, true, '유진 양보'); assert.ok(y.retryMs >= 250);
    assert.equal(F.S.hits.filter(h => h.p === '/api/v1/prices').length, n0, '유진은 토스를 안 부름');
    rel(); F.S.hold = null;
    const lr = await lane; assert.equal(lr.ok, true); assert.equal(lr.px['091160'], 72000);
    await new Promise(r => setTimeout(r, 350));
    assert.equal((await t.op('yjPrices', { syms: ['005930'] })).ok, true, '미국·국내 끝나고 0.3초 뒤엔 됨');
    // 유진이 429 → Retry-After 3초 쉼 (다시 시도 안 함) · 그동안 국내 길은 그대로
    F.S.n429['/api/v1/orderbook'] = 1;
    const r429 = await t.op('yjOrderbook', { sym: '005930' });
    assert.equal(r429.ok, false); assert.equal(r429.rate, true); assert.ok(r429.retryMs >= 2900, String(r429.retryMs));
    assert.equal(F.S.hits.filter(h => h.p === '/api/v1/orderbook').length, 1, '유진은 429 에 다시 안 부름');
    const again = await t.op('yjOrderbook', { sym: '005930' }); assert.equal(again.rate, true); assert.equal(F.S.hits.filter(h => h.p === '/api/v1/orderbook').length, 1, '쉬는 동안 안 부름');
    assert.equal((await t.op('krPrices', { syms: ['091160'] })).ok, true, '국내는 막히지 않음 (같은 그룹이어도)');
    assert.equal((await t.op('status')).err, '', '유진 오류는 토스 상태 오류 칸을 안 건드림');
  } finally { F.close(); }
});

test('📈 서버: 401 이면 같은 토큰 하나를 새로 받아 한 번만 · 그 밖엔 다시 시도 없음', async () => {
  const F = await fake();
  try {
    const t = mk(F);
    assert.equal((await t.op('yjPrices', { syms: ['005930'] })).ok, true);
    F.S.valid = 'Bearer revoked';
    const r = await t.op('yjPrices', { syms: ['005930'] });
    assert.equal(r.ok, true); assert.equal(F.S.tokN, 2, '토큰 새로 한 번');
  } finally { F.close(); }
});

test('📈 runner: yj 조회는 읽기 목록에만 · 쓰기 목록엔 없음 · 유진 경로에 주문·계좌 없음', () => {
  const s = read('server/runner.mjs');
  assert.match(s, /import \{[^}]*YJ_OPS[^}]*\} from '\.\/toss\.mjs'/);
  assert.match(s, /for \(const o of YJ_OPS\) if \(!TOSS_WRITE\.has\(o\)\) TOSS_READ\.add\(o\);/);
  const w = s.match(/TOSS_WRITE = new Set\(\[([^\]]*)\]\)/)[1];
  assert.deepEqual(w.split(',').map(x => x.trim().replace(/'/g, '')), ['plan', 'order', 'cancelOwn', 'krOrder'], '쓰기 목록 그대로');
  assert.ok(!/TOSS_WRITE\.add/.test(s), '쓰기 목록에 더하는 곳 없음');
  assert.ok(YJ_OPS.every(o => /^yj[A-Z]/.test(o)), '이름은 yj 로 시작');
  assert.ok(!YJ.paths.some(p => /\/orders|account|holding|buying|sellable|transaction|exchange|withdraw|transfer|deposit/i.test(p)));
  for (const p of ['/api/v1/orders', PATHS.order('1'), PATHS.cancel('1'), PATHS.accounts, PATHS.holdings, PATHS.bp, '/api/v1/conditional-orders', '/api/v1/stocks/005930/investor-trading']) assert.equal(yjPathOk(p), false, p);
  const tm = read('server/toss.mjs'), body = tm.slice(tm.indexOf('async function yjGet'), tm.indexOf('async function yjOp'));
  assert.ok(!/raw\('POST'|PATHS\.orders|acct: true|PATHS\.cancel/.test(body), '유진 코드 안엔 POST·주문·계좌 없음');
  // 출금·이체·환전 길은 어디에도 없음
  assert.ok(!/withdraw|transfer|\/fx\/|exchange-order/i.test(tm));
});

// ── v228.184 버그 검사 뒤 고침 (회귀 검사): 401 다시 한 번이 한도 칸에 막히지 않음 · 유진은 길 status 안 바꿈 · 401 이 계속이면 토큰을 자꾸 안 버림
function ff(route) {
  const S = { hits: [], tokN: 0 };
  const res = (status, j, h = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: k => h[k.toLowerCase()] ?? null }, json: async () => j });
  const f = async (url, o) => {
    const u = new URL(url), p = u.pathname; S.hits.push({ p, m: o.method });
    if (p === '/oauth2/token') { S.tokN++; return res(200, { access_token: 'tok' + S.tokN, expires_in: 86400 }); }
    return route(p, u, o, S, res);
  };
  return { f, S };
}
const KEYS = () => ({ k1: K1, k2: K2 });

test('📈 고침: 유진 401 → 토큰 새로 받아 한 번 다시 (STOCK·STOCK_ALL·RANKING·MARKET_INFO 처럼 절반 칸이 1 인 그룹도 · 한도 양보로 안 막힘)', async () => {
  for (const [opn, arg, path] of [['yjStocks', { syms: ['005930'] }, '/api/v1/stocks'], ['yjRankings', { mc: 'KR' }, '/api/v1/rankings'], ['yjCalendar', { mc: 'KR', date: '2026-12-29' }, '/api/v1/market-calendar/KR'], ['yjMaster', { market: 'KOSPI' }, '/api/v1/stocks/all']]) {
    let revoke = true;
    const { f, S } = ff((p, u, o, S, res) => {
      if (revoke && p === path) { revoke = false; return res(401, { error: { code: 'token-revoked' } }, { 'x-ratelimit-limit': '2', 'x-ratelimit-remaining': '1', 'x-ratelimit-reset': '1' }); }
      if (p === '/api/v1/stocks') return res(200, { result: [{ symbol: '005930', name: 'N', market: 'KOSPI', securityType: 'STOCK', isCommonShare: true, status: 'ACTIVE', currency: 'KRW', leverageFactor: null }] });
      if (p === '/api/v1/rankings') return res(200, { result: { rankedAt: null, rankings: [] } });
      if (p === '/api/v1/stocks/all') return res(200, { result: [] });
      return res(200, { result: { today: { date: '2026-12-29', integrated: null } } });
    });
    const tz = makeToss({ keys: KEYS, fetchImpl: f, now: () => 1767000000000, sleep: async () => {}, base: 'http://x' });
    const r = await tz.op(opn, arg);
    assert.equal(r.ok, true, `${opn}: ${r.why}`);
    assert.equal(S.hits.filter(h => h.p === path).length, 2, `${opn} 401 뒤 한 번 다시`); assert.equal(S.tokN, 2);
  }
});

test('📈 고침: 유진 조회 성공·실패·시간 초과가 미국·국내 길 status (err·okAt·errAt) 를 안 바꿈', async () => {
  let t = 1767000000000, mode = 500;
  const { f } = ff((p, u, o, S, res) => { if (p === '/api/v1/prices' && mode === 'throw') throw new Error('net'); return p === '/api/v1/prices' ? res(mode, { error: { code: 'internal' }, result: [] }) : res(200, { result: [] }); });
  const tz = makeToss({ keys: KEYS, fetchImpl: f, now: () => t, sleep: async () => {}, base: 'http://x' });
  await tz.token(); // 같은 토큰 하나 (받는 것은 길 공통 일)
  const s0 = await tz.op('status');
  for (const m of [500, 'throw', 200]) { mode = m; t += 5000; await tz.op('yjPrices', { syms: ['005930'] }); }
  const s1 = await tz.op('status');
  assert.equal(s1.err, ''); assert.equal(s1.errAt, s0.errAt); assert.equal(s1.okAt, s0.okAt);
});

test('📈 고침: 유진 전용 길이 401 을 계속 주면 (권한 없음) 토큰은 10분에 한 번만 버림 · 그 길은 30분 쉼 (미국·국내 토큰이 자꾸 안 바뀜)', async () => {
  const { f, S } = ff((p, u, o, S, res) => (p === '/api/v1/orderbook' ? res(401, { error: { code: 'unauthorized' } }) : res(200, { result: [] })));
  let t = 1767000000000;
  const tz = makeToss({ keys: KEYS, fetchImpl: f, now: () => t, sleep: async () => {}, base: 'http://x' });
  const out = [];
  for (let i = 0; i < 5; i++) { t += 6000; out.push(await tz.op('yjOrderbook', { sym: '005930' })); }
  assert.equal(S.tokN, 2, `토큰 받기 ${S.tokN}번 (처음 + 401 뒤 한 번)`);
  assert.equal(S.hits.filter(h => h.p === '/api/v1/orderbook').length, 2, '새 토큰으로도 401 → 그 뒤로는 안 부름');
  assert.ok(out.every(r => r.ok === false)); assert.match(out[4].why, /30분 쉼/);
  // 다른 유진 길은 그대로 됨
  assert.equal((await tz.op('yjPrices', { syms: ['005930'] })).ok, true); assert.equal(S.tokN, 2);
  // 30분 뒤 다시 물어봄
  t += 31 * 60e3; await tz.op('yjOrderbook', { sym: '005930' });
  assert.equal(S.hits.filter(h => h.p === '/api/v1/orderbook').length, 4);
});

// 📈 v228.186 3단계: 시장 방향용 지수 ETF (069500·229200·SPY·QQQ) 는 1분봉 조회만 받아 줌 (읽기만) · 다른 yj 조회는 그대로 막힘 · 주식팀 다른 종목은 1분봉도 막힘
test('📈 서버 v228.186: 지수 ETF 는 yjCandles1m 만 (GET /api/v1/candles 1m · 계좌 머리글 없음) · 호가·체결·유의사항·값·종목 정보는 막힘', async () => {
  assert.deepEqual([...YJ.proxy], ['069500', '229200', 'SPY', 'QQQ']);
  for (const s of YJ.proxy) { assert.ok(YJ.excl.includes(s), `${s} 는 제외 목록 안`); assert.equal(yjSym(s), '', s); }
  const F = await fake();
  try {
    let clk = NOW; const t = mk(F, { now: () => (clk += 1100) - 1100 });
    for (const s of YJ.proxy) {
      const r = await t.op('yjCandles1m', { sym: s, count: 5 });
      assert.equal(r.ok, true, s); assert.equal(r.sym, s); assert.equal(r.bars.length, 2);
    }
    const hits = F.S.hits.filter(h => h.p !== '/oauth2/token');
    assert.deepEqual(hits.map(h => [h.m, h.p, h.q.symbol, h.q.interval, h.acct]), YJ.proxy.map(s => ['GET', '/api/v1/candles', s, '1m', '']));
    const n = F.S.hits.length;
    for (const s of ['091160', '042700', 'VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL']) assert.equal((await t.op('yjCandles1m', { sym: s })).ok, false, `${s} 1분봉 막힘`);
    for (const s of YJ.proxy) {
      for (const op of ['yjOrderbook', 'yjTrades', 'yjWarnings', 'yjLimits']) assert.equal((await t.op(op, { sym: s })).ok, false, `${op} ${s}`);
      assert.deepEqual((await t.op('yjPrices', { syms: [s] })).list, []); assert.deepEqual((await t.op('yjStocks', { syms: [s] })).list, []);
    }
    assert.equal(F.S.hits.length, n, '막힌 것은 토스를 부르지도 않음');
    assert.ok(!YJ_OPS.some(o => /order(?!book)|cancel|plan|sell|buy/i.test(o)), '유진 일 이름에 주문 없음');
  } finally { F.close(); }
});
test('📈 서버 v228.190: 일봉 yjCandles1d = GET /api/v1/candles 1d 수정 주가 · 날짜 차례 · 주식팀 종목은 막힘 (시장 필터 ETF 만 읽기)', async () => {
  const F = await fake();
  try {
    let clk = NOW; const t = mk(F, { now: () => (clk += 1100) - 1100 });
    const r = await t.op('yjCandles1d', { sym: '005930', count: 100 }); assert.equal(r.ok, true); assert.deepEqual(r.bars, [['2026-12-29', 1, 1, 1, 1, 3]]); assert.equal(r.cur, 'KRW');
    const h = F.S.hits.filter(x => x.p !== '/oauth2/token').at(-1); assert.equal(h.m, 'GET'); assert.equal(h.acct, ''); assert.deepEqual(h.q, { symbol: '005930', interval: '1d', count: '100', adjusted: 'true' });
    assert.equal((await t.op('yjCandles1d', { sym: '069500' })).ok, true); const n = F.S.hits.length; for (const s of ['042700', '091160', 'VOO', '../x']) assert.equal((await t.op('yjCandles1d', { sym: s })).ok, false, s); assert.equal(F.S.hits.length, n);
  } finally { F.close(); }
});
