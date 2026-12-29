// 🔴 v228.177 토스 실전 점검(가짜 토스로 여러 날) 고침 · 서버 쪽 (server/toss.mjs · server/runner.mjs) · 항목마다 하나
//  1 답 못 받은 주문 → 토스 주문 목록에서 찾아 맞춤 · 2 1억원 이상은 서버가 막음(9천만원 조각은 통과 · confirmHighValueOrder 없음) · 4 실전 장부 서버 사본 ·
//  5 취소 실패를 셈 · 9 애매한 시도 뒤 401 은 '확인 중' · 10 토큰 받기 한 번에 하나 · 12 계획을 파일에 · 15 장 달력에 미국 날짜
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { makeToss, tossGuard, liveCopyPick } from '../../server/toss.mjs';

const K1 = 'client-id-ABCDEFGH1234', K2 = 'client-secret-ZYXWVUT98765';
// 뉴욕 2026-12-29 화요일 정규장 = KST 12-29 23:30 ~ 12-30 06:00
const START = Date.parse('2026-12-29T14:30:00Z'), END = Date.parse('2026-12-29T21:00:00Z');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().replace('Z', '+09:00').replace(/\.\d+/, '');
// 가짜 토스: 토큰은 마지막 것만 유효 (다시 받으면 예전 것 무효) · 주문 목록 OPEN/CLOSED · 장 달력은 date 를 봄 (없으면 한국 날짜)
function fake(o = {}) {
  const S = { hits: [], orders: new Map(), byCid: new Map(), tokN: 0, n: 0, valid: '', now: o.now || (() => START + 3600e3) };
  const sess = { '2026-12-29': [START, END], '2026-12-30': [START + 864e5, END + 864e5] };
  const srv = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const u = new URL(req.url, 'http://x'), p = u.pathname;
    S.hits.push({ m: req.method, p, q: u.search, auth: req.headers.authorization || '', body });
    const J = (code, j) => { if (!res.writableEnded) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); } return true; };
    if (o.hook && await o.hook(req, u, body, S, J)) return;
    if (p === '/oauth2/token') { if (o.tokDelay) await new Promise(r => setTimeout(r, o.tokDelay)); S.tokN++; S.valid = 'Bearer tok' + S.tokN; return J(200, { access_token: 'tok' + S.tokN, expires_in: 86400 }); }
    if (req.headers.authorization !== S.valid) return J(401, { error: { code: 'token-revoked' } });
    if (p === '/api/v1/accounts') return J(200, { result: [{ accountNo: '1234567890', accountSeq: 7, accountType: 'BROKERAGE' }] });
    if (p === '/api/v1/market-calendar/US') {
      const d = u.searchParams.get('date') || kst(S.now()).slice(0, 10), s = sess[d];
      return J(200, { result: { today: { date: d, regularMarket: s ? { startTime: kst(s[0]), endTime: kst(s[1]) } : null } } });
    }
    if (p === '/api/v1/exchange-rate') return J(200, { result: { rate: o.fx || '1400' } });
    if (p === '/api/v1/holdings') return J(200, { result: { items: [{ symbol: 'SPXL', marketCountry: 'US', quantity: '10.5', averagePurchasePrice: '150', lastPrice: '200' }] } });
    if (p === '/api/v1/buying-power') return J(200, { result: { cashBuyingPower: u.searchParams.get('currency') === 'USD' ? (o.usd || '3000') : '1000000' } });
    if (p === '/api/v1/sellable-quantity') return J(200, { result: { sellableQuantity: '10.5' } });
    if (p === '/api/v1/prices') return J(200, { result: [{ symbol: u.searchParams.get('symbols'), lastPrice: '100' }] });
    if (p === '/api/v1/orders' && req.method === 'GET') {
      const open = u.searchParams.get('status') === 'OPEN', sym = u.searchParams.get('symbol');
      const a = [...S.orders.values()].filter(x => (open ? ['PENDING', 'PENDING_CANCEL'].includes(x.status) : !['PENDING', 'PENDING_CANCEL'].includes(x.status)) && (!sym || x.symbol === sym));
      return J(200, { result: { orders: a.map(x => ({ orderId: x.id, symbol: x.symbol, side: x.side, orderType: x.orderType, status: x.status, orderAmount: x.orderAmount ?? null, quantity: x.quantity ?? null, orderedAt: x.orderedAt })), nextCursor: null, hasNext: false } });
    }
    if (p === '/api/v1/orders' && req.method === 'POST') {
      const b = JSON.parse(body);
      if (S.byCid.has(b.clientOrderId)) return J(200, { result: { orderId: S.byCid.get(b.clientOrderId) } });
      const id = 'ord' + (++S.n); S.orders.set(id, { id, ...b, status: o.status || 'PENDING', orderedAt: kst(S.now()) }); S.byCid.set(b.clientOrderId, id);
      return J(200, { result: { orderId: id } });
    }
    const m = p.match(/^\/api\/v1\/orders\/([^/]+)(\/cancel)?$/);
    if (m && m[2]) { const x = S.orders.get(m[1]); if (x) x.status = o.cancelTo || 'CANCELED'; return J(200, { result: { orderId: 'c' + m[1] } }); }
    if (m) { const x = S.orders.get(m[1]); return x ? J(200, { result: { orderId: x.id, symbol: x.symbol, side: x.side, status: x.status, execution: {} } }) : J(404, { error: { code: 'order-not-found' } }); }
    return J(404, { error: { code: 'nf' } });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ S, base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}
const mk = (F, o = {}) => {
  const box = { J: o.J ?? null };
  const t = makeToss({ base: F.base, keys: () => ({ k1: K1, k2: K2 }), now: o.now || F.S.now, sleep: o.sleep || (async () => {}), fetchImpl: o.fetchImpl, store: { load: () => box.J, save: x => { box.J = structuredClone(x); } } });
  return Object.assign(t, { box });
};
const VOO = { cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 50 };

test('🔴 1 서버: 주문 답을 잃어도 기록은 먼저 · 10분 넘으면 토스 주문 목록에서 찾아 맞춤 (두 번 안 냄) · 없으면 "안 들어감"', async () => {
  let NOW = START + 3600e3;
  const F = await fake({ now: () => NOW });
  try {
    let lose = true;
    const fetchImpl = async (url, init) => { const r = await fetch(url, init); if (lose && init.method === 'POST' && url.endsWith('/api/v1/orders')) { await r.text(); throw Object.assign(new Error('aborted due to timeout'), { name: 'TimeoutError' }); } return r; };
    const t = mk(F, { now: () => NOW, fetchImpl, sleep: async ms => { NOW += ms + 4 * 60e3; } }); // 다시 묻는 사이에 10분이 지남 (서버 멈춤·느림)
    t.plan({ items: [VOO] });
    const r = await t.order(VOO);
    assert.equal(r.ok, false); assert.equal(r.code, 'checking'); assert.equal(r.hard, false);
    assert.equal(F.S.orders.size, 1, '토스엔 들어감');
    assert.ok(t.box.J.own[VOO.cid] && !t.box.J.own[VOO.cid].orderId && t.box.J.own[VOO.cid].body, '보내기 전에 기록 · 답 못 받아도 남음');
    lose = false;
    const g = await t.op('get', { cid: VOO.cid }); // 다음 실행: 토스 주문 목록에서 찾음
    assert.equal(g.ok, true); assert.equal(g.status, 'PENDING');
    assert.equal(t.box.J.own[VOO.cid].orderId, 'ord1');
    const again = await t.order(VOO); assert.equal(again.ok, true); assert.equal(F.S.orders.size, 1, '두 번 안 냄');
    // 토스에 안 들어간 주문 (보내기 전에 꺼짐): 10분 + 5분 지나면 'none' → 다시 낼 수 있음
    const t2 = mk(F, { now: () => NOW, J: { day: { d: '2026-12-29', n: 1 }, own: { 'pt-261229-TQQQ-B': { sym: 'TQQQ', side: 'BUY', at: NOW, first: NOW, orderId: '', body: { clientOrderId: 'pt-261229-TQQQ-B', symbol: 'TQQQ', side: 'BUY', orderType: 'MARKET', orderAmount: '20.00' } } }, plans: {} } });
    assert.equal((await t2.resolve('pt-261229-TQQQ-B')).state, 'checking', '멱등 10분 안이면 아직 모름');
    NOW += 16 * 60e3;
    const n = await t2.op('get', { cid: 'pt-261229-TQQQ-B' }); assert.equal(n.ok, false); assert.equal(n.code, 'none'); assert.equal(n.none, true);
    assert.equal(t2.box.J.own['pt-261229-TQQQ-B'], undefined);
    assert.equal(t2.box.J.day.n, 0, '검토: 안 들어간 주문은 하루 건수(12건 한도)에서도 뺌');
    assert.equal((await t2.op('get', { cid: 'pt-261229-NVDL-B' })).code, 'none', 'runner 가 받은 적 없는 번호 = 토스에 안 냄');
  } finally { F.close(); }
});

test('🔴 2 서버: 1억원 이상 한 건은 서버가 막고 9천만원 조각은 통과 · confirmHighValueOrder 절대 안 보냄', async () => {
  const ctx = { n: 0, bpUSD: 1e9, sellable: 1e9, total: 1e9, px: 100, krwPerUsd: 1400, acct: 7, mkt: { ok: true } };
  const big = { cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 72000 };
  assert.equal(tossGuard(big, { ...ctx, plan: big }).code, 'krw');
  const c1 = { cid: 'pt-261229-VOO-B-1', sym: 'VOO', side: 'BUY', usd: 64000 }; // 8960만원
  assert.equal(tossGuard(c1, { ...ctx, plan: c1 }).ok, true);
  assert.equal(tossGuard(c1, { ...ctx, plan: c1, krwPerUsd: null }).code, 'krw', '환율을 모르면 1600원으로 (조각은 $56,250 이하로)');
  const c2 = { ...c1, usd: 56250 }; assert.equal(tossGuard(c2, { ...ctx, plan: c2, krwPerUsd: null }).ok, true);
  const F = await fake({ usd: '200000' });
  try {
    const t = mk(F); const o = { cid: 'pt-261229-VOO-B-2', sym: 'VOO', side: 'BUY', usd: 60000 };
    t.plan({ items: [o] }); assert.equal((await t.order(o)).ok, true);
    assert.ok(F.S.hits.every(h => !/confirmHighValueOrder/.test(h.body)));
  } finally { F.close(); }
});

test('🔴 4 서버: 주식 실전 장부(stockLive)도 서버 사본에 · 크롬에 없으면 사본으로 되살리고 🚨 (혼자 장부 맞추기 안 함)', () => {
  const live = JSON.stringify({ v: 2, live: { on: true }, w: {} });
  assert.equal(liveCopyPick(null, live), live, '크롬에 없음 → 사본');
  assert.equal(liveCopyPick('{"v":2}', live), live, '실전 칸 없는 장부 → 사본');
  assert.equal(liveCopyPick(live, JSON.stringify({ v: 2, live: { on: false } })), null, '크롬에 있으면 그대로');
  assert.equal(liveCopyPick(null, null), null); assert.equal(liveCopyPick(null, '{"v":1}'), null); assert.equal(liveCopyPick(null, 'xx'), null);
  const run = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
  assert.match(run, /async function durable\(keys = \['state', 'run', 'settings', 'journal', 'stockLive', 'stockKr'\]\)/);
  assert.equal((run.match(/if \(!\(await restoreIfOlder\(\)\)\) await restoreLive\(\);/g) || []).length, 2, '페이지를 열 때 두 길 모두');
  assert.match(run, /liveCopyPick\(await bridge\.read\('stockLive'\)/);
  assert.match(run, /alert\(x, 'live-restore'/);
});

test('🔴 5 서버: 취소가 실패하면 성공이라 안 함 · 취소 뒤 열린 주문을 다시 읽음', async () => {
  let failCancel = true;
  const F = await fake({ hook: (req, u, b, S, J) => (failCancel && /\/cancel$/.test(u.pathname) ? J(500, { error: { code: 'internal-error' } }) : false) });
  try {
    const t = mk(F); t.plan({ items: [VOO] }); assert.equal((await t.order(VOO)).ok, true);
    F.S.orders.set('foreign', { id: 'foreign', symbol: 'VOO', side: 'BUY', status: 'PENDING', orderType: 'MARKET', orderAmount: '50.00', orderedAt: kst(START) });
    const c = await t.op('cancelOwn', {});
    assert.equal(c.ok, false); assert.equal(c.fail, 1); assert.equal(c.left, 1); assert.match(c.why, /취소 실패 1건/);
    failCancel = false;
    const c2 = await t.op('cancelOwn', {}); assert.equal(c2.ok, true); assert.equal(c2.n, 1); assert.equal(c2.left, 0);
    assert.equal(F.S.orders.get('foreign').status, 'PENDING', '남의 주문은 안 건드림');
  } finally { F.close(); }
  const F2 = await fake({ cancelTo: 'PENDING' }); // 토스가 취소를 받았다고 했는데 주문이 그대로 열림
  try {
    const t = mk(F2); t.plan({ items: [VOO] }); await t.order(VOO);
    const c = await t.op('cancelOwn', {}); assert.equal(c.ok, false); assert.equal(c.left, 1); assert.match(c.why, /남음/);
  } finally { F2.close(); }
  const F3 = await fake({ hook: (req, u, b, S, J) => (req.method === 'GET' && u.pathname === '/api/v1/orders' ? J(500, { error: { code: 'internal-error' } }) : false) });
  try { const t = mk(F3); const c = await t.op('cancelOwn', {}); assert.equal(c.ok, false, '열린 주문을 못 읽으면 성공 아님'); } finally { F3.close(); }
});

test('🔴 9 서버: 첫 시도 시간 초과 뒤 401 → "거절" 아님 · 기록 그대로 "확인 중" → 토스 주문 목록으로 맞춤', async () => {
  const F = await fake();
  try {
    let posts = 0;
    const fetchImpl = async (url, init) => {
      if (init.method === 'POST' && url.endsWith('/api/v1/orders') && ++posts === 1) { const r = await fetch(url, init); await r.text(); F.S.valid = 'revoked'; throw Object.assign(new Error('aborted due to timeout'), { name: 'TimeoutError' }); }
      if (init.method === 'POST' && url.endsWith('/api/v1/orders') && posts >= 2) return new Response(JSON.stringify({ error: { code: 'token-revoked' } }), { status: 401 });
      return fetch(url, init);
    };
    const t = mk(F, { fetchImpl }); t.plan({ items: [VOO] });
    const r = await t.order(VOO);
    assert.notEqual(r.rejected, true); assert.equal(r.code, 'checking'); assert.equal(r.checking, true);
    assert.ok(t.box.J.own[VOO.cid], '기록 안 지움'); assert.equal(t.box.J.day.n, 1, '건수 안 되돌림');
    const g = await t.op('get', { cid: VOO.cid }); assert.equal(g.ok, true, '토스 주문 목록에서 찾음'); assert.equal(t.box.J.own[VOO.cid].orderId, 'ord1');
  } finally { F.close(); }
  // 애매한 시도 없이 422 → 예전처럼 거절 (건수 되돌림)
  const F2 = await fake({ hook: (req, u, b, S, J) => (req.method === 'POST' && u.pathname === '/api/v1/orders' ? J(422, { error: { code: 'insufficient-buying-power' } }) : false) });
  try { const t = mk(F2); t.plan({ items: [VOO] }); const r = await t.order(VOO); assert.equal(r.rejected, true); assert.equal(t.box.J.day.n, 0); } finally { F2.close(); }
});

test('🔴 10 서버: 토큰을 동시에 받지 않음 (한 번에 하나) · 401 은 그 요청이 쓴 토큰만 버림', async () => {
  const F = await fake({ tokDelay: 30 });
  try {
    const t = mk(F, { sleep: () => new Promise(r => setTimeout(r, 5)) });
    const rs = await Promise.all([t.check(), t.op('snap'), t.op('snap'), t.op('snap')]);
    assert.deepEqual(rs.map(r => r.ok), [true, true, true, true]);
    assert.equal(F.S.tokN, 1, '토큰은 한 번만');
    assert.equal(F.S.hits.filter(h => h.p !== '/oauth2/token' && h.auth !== 'Bearer tok1').length, 0, '버려진 토큰으로 보낸 요청 없음');
    const st = await t.op('status'); assert.ok(st.okAt > 0, '마지막 성공 시각'); assert.ok(!JSON.stringify(st).includes(K2) && !JSON.stringify(st).includes('tok1'));
  } finally { F.close(); }
  const run = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
  assert.match(run, /if \(!tossChk\.p\) tossChk\.p = toss\.check\(\)/, '카드 토스 확인도 겹치면 한 번');
});

test('🔴 12 서버: 주문 사이에 서버가 다시 켜져도 계획을 기억 (파일) · 20시간 지나면 버림', async () => {
  let NOW = START + 3600e3;
  const F = await fake({ now: () => NOW });
  try {
    const a = mk(F, { now: () => NOW });
    a.plan({ items: [VOO, { cid: 'pt-261229-SPXL-S', sym: 'SPXL', side: 'SELL', qty: 2, px: 200 }] });
    assert.equal((await a.order(VOO)).ok, true);
    const b = mk(F, { now: () => NOW, J: a.box.J }); // 다시 켜짐 (같은 파일)
    const r = await b.order({ cid: 'pt-261229-SPXL-S', sym: 'SPXL', side: 'SELL', qty: 2 });
    assert.equal(r.ok, true, '계획에 없는 주문으로 안 막힘');
    NOW += 21 * 3600e3;
    const c = mk(F, { now: () => NOW, J: b.box.J }); c.plan({ items: [] });
    assert.deepEqual(Object.keys(c.box.J.plans), [], '오래된 계획은 지움');
  } finally { F.close(); }
});

test('🔴 15 서버: 장 달력에 미국 날짜를 꼭 붙임 (한국 자정 뒤에도 정규장) · 날짜가 다르면 모름', async () => {
  let NOW = 0;
  const F = await fake({ now: () => NOW });
  try {
    for (const k of ['2026-12-29T23:40:00+09:00', '2026-12-30T00:30:00+09:00', '2026-12-30T03:00:00+09:00']) {
      NOW = Date.parse(k);
      const t = mk(F, { now: () => NOW });
      const m = await t.market();
      assert.equal(m.ok, true, k);
      assert.match(F.S.hits.filter(h => h.p.endsWith('/US')).pop().q, /date=2026-12-29/);
    }
    // 같은 프로그램이 날짜가 바뀌면 다시 물어봄
    NOW = Date.parse('2026-12-30T03:00:00+09:00'); const t = mk(F, { now: () => NOW }); await t.market();
    NOW = Date.parse('2026-12-30T23:40:00+09:00'); const m2 = await t.market(); assert.equal(m2.ok, true);
    assert.match(F.S.hits.filter(h => h.p.endsWith('/US')).pop().q, /date=2026-12-30/);
  } finally { F.close(); }
  const F2 = await fake({ hook: (req, u, b, S, J) => (u.pathname.endsWith('/US') ? J(200, { result: { today: { date: '2026-12-30', regularMarket: { startTime: kst(START), endTime: kst(END) } } } }) : false) });
  try { const t = mk(F2); const m = await t.market(); assert.equal(m.ok, false); assert.match(m.why, /날짜가 다름/); } finally { F2.close(); }
});

test('🔴 금액 주문: timeInForce 안 보냄 · 센트 안 깎임 · 거래내역은 읽기만 (입금·배당·환전)', async () => {
  const F = await fake({ hook: (req, u, b, S, J) => (u.pathname === '/api/v1/transactions' ? J(200, { result: { transactions: [{ transactionType: 'DEPOSIT', currency: 'USD', amount: '30', netAmount: '30', settlementDate: '2026-12-29', settled: true, transactionTime: '2026-12-29T10:00:00+09:00', isCancellation: false, isinCode: 'X' }], hasNext: false, nextCursor: null } }) : false) });
  try {
    const t = mk(F); const o = { ...VOO, usd: 50.29 }; t.plan({ items: [o] }); await t.order(o);
    const body = JSON.parse(F.S.hits.find(h => h.m === 'POST' && h.p === '/api/v1/orders').body);
    assert.equal(body.orderAmount, '50.29'); assert.equal('timeInForce' in body, false);
    const x = await t.op('tx', { from: '2026-12-01' });
    assert.equal(x.ok, true); assert.deepEqual(x.list.map(y => [y.type, y.cur, y.amt]), [['DEPOSIT', 'USD', 30]]);
    const q = F.S.hits.find(h => h.p === '/api/v1/transactions').q; assert.match(q, /transactionTypes=DEPOSIT%2CDIVIDEND%2CEXCHANGE_IN%2CEXCHANGE_OUT/); assert.doesNotMatch(q, /WITHDRAW|TRANSFER/);
    assert.equal(F.S.hits.filter(h => h.p === '/api/v1/transactions' && h.m !== 'GET').length, 0);
  } finally { F.close(); }
});
