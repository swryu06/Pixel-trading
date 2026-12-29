// 🔑 v228.174 server/toss.mjs 를 가짜 토스 서버에 붙여 봄 (명세 1.2.32 모양) · 키는 밖으로 안 나감 · 쓰는 길은 주문 만들기·이 앱 주문 취소뿐
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { makeToss, tossGuard, PATHS, TOSS, maskAcct } from '../../server/toss.mjs';
const L = await import('../../server/lib.mjs');

const K1 = 'client-id-ABCDEFGH1234', K2 = 'client-secret-ZYXWVUT98765';
// 뉴욕 2026-12-29 화요일 정규장 = KST 12-29 23:30 ~ 12-30 06:00
const START = Date.parse('2026-12-29T14:30:00Z'), END = Date.parse('2026-12-29T21:00:00Z');
function fakeServer(o = {}) {
  const S = { hits: [], orders: new Map(), byCid: new Map(), tokN: 0, fail: o.fail || {}, n: 0 };
  const srv = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const u = new URL(req.url, 'http://x'), p = u.pathname;
    S.hits.push({ m: req.method, p, auth: req.headers.authorization || '', acct: req.headers['x-tossinvest-account'] || '', body });
    const J = (code, j, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(j)); };
    const f = S.fail[`${req.method} ${p}`]; if (f && f.n-- > 0) return J(f.code, { error: { code: f.err || 'internal' } }, f.h || {});
    if (p === '/oauth2/token') { const q = new URLSearchParams(body); if (q.get('client_id') !== K1 || q.get('client_secret') !== K2) return J(401, { error: 'invalid_client' }); S.tokN++; return J(200, { access_token: 'tok' + S.tokN, token_type: 'Bearer', expires_in: 86400 }); }
    if (req.headers.authorization !== 'Bearer tok' + S.tokN) return J(401, { error: { code: 'invalid-token' } });
    if (p === '/api/v1/accounts') return J(200, { result: [{ accountNo: '1234567890', accountSeq: 7, accountType: 'BROKERAGE' }] });
    if (p === '/api/v1/market-calendar/US') return J(200, { result: { today: { regularMarket: o.holiday ? null : { startTime: new Date(START).toISOString(), endTime: new Date(END).toISOString() } } } });
    if (p === '/api/v1/exchange-rate') return J(200, { result: { rate: '1400.5' } });
    if (req.headers['x-tossinvest-account'] !== '7' && !['/api/v1/prices', '/api/v1/candles'].includes(p)) return J(400, { error: { code: 'account' } });
    if (p === '/api/v1/holdings') return J(200, { result: { items: [{ symbol: 'SPXL', marketCountry: 'US', quantity: '10.5', averagePurchasePrice: '150', lastPrice: '200' }, { symbol: 'AAPL', marketCountry: 'US', quantity: '1', averagePurchasePrice: '1', lastPrice: '1' }] } });
    if (p === '/api/v1/buying-power') return J(200, { result: { currency: u.searchParams.get('currency'), cashBuyingPower: u.searchParams.get('currency') === 'USD' ? (o.usd ?? '3000.25') : '1000000' } });
    if (p === '/api/v1/sellable-quantity') return J(200, { result: { sellableQuantity: '10.5' } });
    if (p === '/api/v1/prices') return J(200, { result: [{ symbol: u.searchParams.get('symbols'), lastPrice: '100' }] });
    if (p === '/api/v1/orders' && req.method === 'GET') return J(200, { result: { orders: [...S.orders.values()].filter(x => x.status === 'PENDING').map(x => ({ orderId: x.id, symbol: x.symbol, side: x.side, status: x.status })), nextCursor: null, hasNext: false } });
    if (p === '/api/v1/orders' && req.method === 'POST') {
      const b = JSON.parse(body);
      if (S.byCid.has(b.clientOrderId)) return J(200, { result: { orderId: S.byCid.get(b.clientOrderId) } });
      const id = 'ord' + (++S.n); S.orders.set(id, { id, ...b, status: 'PENDING' }); S.byCid.set(b.clientOrderId, id);
      if (o.slowFirst && S.n === 1) { await new Promise(r => setTimeout(r, 50)); return J(503, { error: { code: 'internal' } }); }
      return J(200, { result: { orderId: id } });
    }
    const m = p.match(/^\/api\/v1\/orders\/([^/]+)(\/cancel)?$/);
    if (m && m[2] && req.method === 'POST') { const x = S.orders.get(m[1]); if (x) x.status = 'CANCELED'; return J(200, { result: { orderId: m[1] } }); }
    if (m && req.method === 'GET') { const x = S.orders.get(m[1]); return x ? J(200, { result: { orderId: x.id, symbol: x.symbol, side: x.side, status: 'FILLED', quantity: x.quantity || null, orderAmount: x.orderAmount || null, execution: { filledQuantity: '2.5', averageFilledPrice: '120', filledAmount: '300', commission: '0.3', tax: '0' } } }) : J(404, { error: { code: 'order-not-found' } }); }
    return J(404, { error: { code: 'nf' } });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ S, base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}
const mk = (base, o = {}) => { let J = o.J || null; return makeToss({ base, keys: () => (o.nokey ? null : { k1: K1, k2: K2 }), now: o.now || (() => START + 60 * 60e3), sleep: async () => {}, store: { load: () => J, save: x => { J = structuredClone(x); } } }); };

test('🔑 토스 확인: 토큰 → 계좌(가린 번호) → 잔고 · 키·토큰 값은 결과에 없음 · 키 없으면 바로 안 됨', async () => {
  const F = await fakeServer();
  try {
    const t = mk(F.base);
    const r = await t.check();
    assert.equal(r.ok, true); assert.deepEqual(r.acct, { mask: '****7890', n: 1, list: ['****7890'] });
    assert.equal(r.usd, 3000.25); assert.equal(r.krw, 1e6); assert.equal(r.fx, 1400.5);
    assert.deepEqual(r.hold, [{ sym: 'SPXL', qty: 10.5, avg: 150, last: 200 }], '5종목만');
    const out = JSON.stringify(r) + JSON.stringify(await t.op('status'));
    for (const s of [K1, K2, 'tok1', '1234567890']) assert.ok(!out.includes(s), s);
    assert.equal(F.S.tokN, 1, '토큰은 한 번만 받아 씀 (다시 받으면 예전 것 무효)');
    const r2 = await mk(F.base, { nokey: true }).check(); assert.equal(r2.ok, false); assert.match(r2.why, /키 없음/);
    const bad = makeToss({ base: F.base, keys: () => ({ k1: K1, k2: 'wrong-secret-xx' }), sleep: async () => {} });
    const r3 = await bad.check(); assert.equal(r3.ok, false); assert.match(r3.why, /키가 틀림/); assert.ok(!JSON.stringify(r3).includes('wrong-secret'));
  } finally { F.close(); }
});

test('🔑 주문: 계획에 있는 것만 · 매수 = 금액(MARKET DAY orderAmount) · 매도 = 소수점 수량 · confirmHighValueOrder 절대 없음 · 같은 번호 두 번 안 냄', async () => {
  const F = await fakeServer();
  try {
    const t = mk(F.base);
    const no = await t.order({ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 100 });
    assert.equal(no.ok, false); assert.equal(no.code, 'notrule'); assert.equal(no.hard, true);
    t.plan({ items: [{ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 100.129, px: 100 }, { cid: 'pt-261229-SPXL-S', sym: 'SPXL', side: 'SELL', qty: 10.5, px: 200 }, { cid: 'pt-261229-AAPL-B', sym: 'AAPL', side: 'BUY', usd: 5 }] });
    const a = await t.order({ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 100.129 });
    assert.equal(a.ok, true);
    const b = await t.order({ cid: 'pt-261229-SPXL-S', sym: 'SPXL', side: 'SELL', qty: 10.5 });
    assert.equal(b.ok, true);
    const posts = F.S.hits.filter(h => h.m === 'POST' && h.p === '/api/v1/orders').map(h => JSON.parse(h.body));
    assert.deepEqual(posts, [
      { clientOrderId: 'pt-261229-VOO-B', symbol: 'VOO', side: 'BUY', orderType: 'MARKET', orderAmount: '100.12' },
      { clientOrderId: 'pt-261229-SPXL-S', symbol: 'SPXL', side: 'SELL', orderType: 'MARKET', timeInForce: 'DAY', quantity: '10.5' },
    ]);
    const again = await t.order({ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 100.129 });
    assert.equal(again.ok, true); assert.equal(again.again, true); assert.equal(F.S.orders.size, 2);
    const x = await t.order({ cid: 'pt-261229-AAPL-B', sym: 'AAPL', side: 'BUY', usd: 5 }); assert.equal(x.code, 'symbol');
    const d = await t.op('get', { cid: 'pt-261229-SPXL-S' });
    assert.deepEqual([d.status, d.filledQty, d.avgPx, d.filledUSD, d.comm], ['FILLED', 2.5, 120, 300, 0.3]);
    assert.equal((await t.op('get', { cid: 'pt-other' })).ok, false, '이 앱 주문 아니면 안 봄');
    assert.ok(F.S.hits.every(h => !/confirmHighValueOrder/.test(h.body)));
  } finally { F.close(); }
});

test('🔑 주문 막기: 접수 시간 밖(안 막고 다음에) · 휴장 · 하루 12건 · 계획과 2% · 잔고보다 큼 · 1억원', async () => {
  const F = await fakeServer();
  try {
    const plan = (t, it) => t.plan({ items: [it] });
    const late = mk(F.base, { now: () => END - 59 * 60e3 }); plan(late, { cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 });
    const r1 = await late.order({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 }); assert.equal(r1.code, 'market'); assert.equal(r1.hard, false);
    const early = mk(F.base, { now: () => START - 60e3 }); plan(early, { cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 });
    assert.equal((await early.order({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 })).code, 'market');
    const t = mk(F.base, { J: { day: { d: '2026-12-29', n: 12 }, own: {} } }); plan(t, { cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 });
    assert.equal((await t.order({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 })).code, 'count');
    const g = (o, c) => tossGuard(o, { plan: { sym: o.sym, side: o.side, usd: o.usd, qty: o.qty }, n: 0, bpUSD: 1e9, sellable: 1e9, total: 1e9, px: 100, krwPerUsd: 1400, acct: 7, mkt: { ok: true }, ...c });
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 }, { plan: { sym: 'VOO', side: 'BUY', usd: 9.7 } }).code, 'plan');
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 }, { bpUSD: 9 }).code, 'bp');
    assert.equal(g({ cid: 'pt-a-SPXL-S', sym: 'SPXL', side: 'SELL', qty: 2 }, { sellable: 1.5 }).code, 'sellable');
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 71500 }).code, 'krw');
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 }, { total: 5 }).code, 'big');
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10, qty: 1 }).code, 'amount');
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: -1 }).code, 'amount');
    assert.equal(g({ cid: 'evil', sym: 'VOO', side: 'BUY', usd: 10 }).code, 'notrule');
    assert.equal(g({ cid: 'pt-a-VOO-B', sym: 'VOO', side: 'BUY', usd: 10 }).ok, true);
    const F2 = await fakeServer({ holiday: true });
    try { const h = mk(F2.base); assert.deepEqual((await h.market()).closed, true); } finally { F2.close(); }
  } finally { F.close(); }
});

test('🔑 토스 답이 늦으면(503) 같은 clientOrderId 로 다시 물어봄 → 주문은 하나 · 거절이면 건수 되돌림 · 취소는 이 앱 주문만', async () => {
  const F = await fakeServer({ slowFirst: true });
  try {
    const t = mk(F.base); t.plan({ items: [{ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 50 }] });
    const r = await t.order({ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 50 });
    assert.equal(r.ok, true); assert.equal(F.S.orders.size, 1);
    assert.equal(F.S.hits.filter(h => h.m === 'POST' && h.p === '/api/v1/orders').length, 2);
    F.S.orders.set('foreign', { id: 'foreign', symbol: 'VOO', side: 'BUY', status: 'PENDING' }); // 대표님이 토스 앱에서 직접 낸 주문
    const c = await t.cancelOwn(); assert.equal(c.n, 1);
    assert.equal(F.S.orders.get('foreign').status, 'PENDING', '남의 주문은 안 건드림');
    assert.equal(t.info().n, 1);
  } finally { F.close(); }
  const F3 = await fakeServer({ fail: { 'POST /api/v1/orders': { n: 1, code: 422, err: 'insufficient-buying-power' } } });
  try {
    const t = mk(F3.base); t.plan({ items: [{ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 50 }] });
    const r = await t.order({ cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 50 });
    assert.equal(r.ok, false); assert.equal(r.rejected, true); assert.equal(r.code, 'insufficient-buying-power'); assert.equal(t.info().n, 0);
  } finally { F3.close(); }
});

test('🔑 부르는 길은 명세의 조회 + 주문 만들기 + 주문 취소뿐 (출금·이체·환전·수정·조건 주문 없음) · runner·lib 연결', () => {
  const src = readFileSync(new URL('../../server/toss.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /withdraw|transfer|\/modify|conditional-orders|confirmHighValueOrder:|'DELETE'/i);
  const ps = Object.values(PATHS).map(v => (typeof v === 'function' ? v('X') : v));
  assert.deepEqual(ps, ['/oauth2/token', '/api/v1/accounts', '/api/v1/holdings', '/api/v1/buying-power', '/api/v1/sellable-quantity', '/api/v1/orders', '/api/v1/transactions', '/api/v1/orders/X', '/api/v1/orders/X/cancel', '/api/v1/prices', '/api/v1/candles', '/api/v1/exchange-rate', '/api/v1/market-calendar/US', '/api/v1/market-calendar/KR', '/api/v1/commissions']); // 🇰🇷 v228.183 국내 장 달력 (조회만)
  assert.match(src, /^\/\/ pt-srv-ver: srv-5\.1$/m);
  assert.deepEqual([...TOSS.syms], ['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL']); assert.equal(maskAcct('12-3456-789'), '****6789');
  const run = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
  assert.match(run, /TOSS_WRITE\.has\(op\) && op !== 'cancelOwn' && !ctl\.shouldTrade\(\)/); assert.match(run, /exposeBinding\('__ptToss', \(src, op, raw\) => \(tossCaller\(src\)/);
  assert.doesNotMatch(run, /exposeFunction\('__ptToss'/);
  const inst = readFileSync(new URL('../../relay/srv-install.sh', import.meta.url), 'utf8');
  assert.equal((inst.match(/synccore\.mjs toss\.mjs/g) || []).length, 3);
});

test('🔑 GET /toss: 서버 토큰 필요 · 키 값은 가림', async () => {
  const ctx = { token: 'T'.repeat(20), values: [K2], bridge: { status: async () => ({}) }, tossCheck: async () => ({ ok: true, acct: { mask: '****7890' }, leak: K2 }) };
  const no = await L.handle({ method: 'GET', path: '/toss', headers: {} }, ctx); assert.equal(no.code, 403);
  const r = await L.handle({ method: 'GET', path: '/toss', headers: { 'x-pt-srv': 'T'.repeat(20) } }, ctx);
  assert.equal(r.code, 200); assert.equal(r.json.toss.acct.mask, '****7890'); assert.ok(!JSON.stringify(r.json).includes(K2));
  const old = await L.handle({ method: 'GET', path: '/toss', headers: { 'x-pt-srv': 'T'.repeat(20) } }, { ...ctx, tossCheck: undefined }); assert.equal(old.code, 404);
});

test('🔒 검토: __ptToss 는 서버 앱 맨 위 화면(같은 출처·경로)만 · iframe·다른 사이트 거절', async () => {
  const { tossCallerOk } = await import('../../server/toss.mjs');
  const APP = 'https://swryu06.github.io/Pixel-trading/app/';
  const pg = (url) => { const main = { url: () => url }; return { page: { mainFrame: () => main }, frame: main }; };
  assert.equal(tossCallerOk(pg('https://swryu06.github.io/Pixel-trading/app/'), APP), true);
  assert.equal(tossCallerOk(pg('https://swryu06.github.io/Pixel-trading/app/index.html?x=1'), APP), true);
  assert.equal(tossCallerOk(pg('https://evil.example/'), APP), false);
  assert.equal(tossCallerOk(pg('https://swryu06.github.io/other/'), APP), false, '같은 github.io 의 다른 저장소');
  const p = pg(APP); assert.equal(tossCallerOk({ page: p.page, frame: { url: () => APP } }, APP), false, 'iframe');
  assert.equal(tossCallerOk(null, APP), false); assert.equal(tossCallerOk({ page: p.page, frame: { url: () => { throw new Error('x'); } } }, APP), false);
});

test('🔒 검토: pt-keys 로 토스 키를 바꾸면 예전 토큰·계좌를 버리고 새로 받음', async () => {
  const F = await fakeServer();
  try {
    let k = { k1: K1, k2: K2 };
    const t = makeToss({ keys: () => k, base: F.base, now: () => START + 60 * 60e3, sleep: async () => {} });
    const tokN = () => F.S.hits.filter(h => h.p === '/oauth2/token').length;
    assert.equal((await t.check()).ok, true); const n0 = tokN();
    assert.equal((await t.check()).ok, true); assert.equal(tokN(), n0, '같은 키면 토큰 다시 안 받음');
    k = { k1: 'other-client-id-0000', k2: K2 }; const r = await t.check();
    assert.equal(tokN(), n0 + 1, '새 키로 토큰을 다시 받으려 함'); assert.equal(r.ok, false, '틀린 새 키 → 예전 토큰으로 계속 쓰지 않음');
    assert.ok(!JSON.stringify(r).includes(K2));
  } finally { F.close(); }
});
