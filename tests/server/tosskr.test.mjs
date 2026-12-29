// 🇰🇷 v228.183 server/toss.mjs 국내 3칸 길 (가짜 토스): 국내 장 달력 · 원화 잔고 · 국내 보유만 · 일봉·값 · 정수 시장가 수량 주문 ·
//  'ptk-' 국내 장부 (미국 장부와 따로) · 하루 20건 · 매수 50만원 · 휴장·장 밖 거절 · 같은 번호 두 번 안 냄 · 토큰 하나
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { makeToss, TOSS, TOSS_KR, krCopyPick } from '../../server/toss.mjs';

const K1 = 'client-id-ABCDEFGH1234', K2 = 'client-secret-ZYXWVUT98765';
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().replace('Z', '+09:00').replace(/\.\d+/, '');
const KD = '2026-12-29', OPEN = Date.parse('2026-12-29T00:00:00Z'), CLOSE = Date.parse('2026-12-29T06:30:00Z'); // KST 09:00 ~ 15:30
function fake(o = {}) {
  const S = { hits: [], orders: new Map(), byCid: new Map(), tokN: 0, n: 0, valid: '', now: o.now || (() => OPEN + 3600e3), holiday: new Set(o.holiday || []) };
  const srv = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const u = new URL(req.url, 'http://x'), p = u.pathname;
    S.hits.push({ m: req.method, p, q: u.search, body });
    const J = (code, j) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (p === '/oauth2/token') { S.tokN++; S.valid = 'Bearer tok' + S.tokN; return J(200, { access_token: 'tok' + S.tokN, expires_in: 86400 }); }
    if (req.headers.authorization !== S.valid) return J(401, { error: { code: 'token-revoked' } });
    if (p === '/api/v1/accounts') return J(200, { result: [{ accountNo: '1234567890', accountSeq: 7, accountType: 'BROKERAGE' }] });
    if (p === '/api/v1/market-calendar/KR') {
      if (S.calFail) return J(503, { error: { code: 'internal-error' } });
      const d = u.searchParams.get('date'); const day = Date.parse(d + 'T00:00:00Z');
      return J(200, { result: { today: { date: d, integrated: S.holiday.has(d) ? null : { regularMarket: { startTime: `${d}T09:00:00+09:00`, endTime: `${d}T15:30:00+09:00` } } }, _day: day } });
    }
    if (p === '/api/v1/market-calendar/US') return J(200, { result: { today: { date: u.searchParams.get('date'), regularMarket: null } } });
    if (p === '/api/v1/exchange-rate') return J(200, { result: { rate: '1400' } });
    if (p === '/api/v1/holdings') return J(200, { result: { items: [{ symbol: 'SPXL', marketCountry: 'US', quantity: '10', averagePurchasePrice: '150', lastPrice: '200' }, { symbol: '091160', marketCountry: 'KR', quantity: '17', averagePurchasePrice: '10150', lastPrice: '10300' }, { symbol: '005930', marketCountry: 'KR', quantity: '5', averagePurchasePrice: '70000', lastPrice: '72000' }] } });
    if (p === '/api/v1/buying-power') return J(200, { result: { cashBuyingPower: u.searchParams.get('currency') === 'USD' ? '3000' : (o.krw || '1000000') } });
    if (p === '/api/v1/sellable-quantity') return J(200, { result: { sellableQuantity: u.searchParams.get('symbol') === '091160' ? '17' : '0' } });
    if (p === '/api/v1/prices') return J(200, { result: u.searchParams.get('symbols').split(',').map(s => ({ symbol: s, lastPrice: s === '042700' ? '200000' : '10000', currency: /^\d{6}$/.test(s) ? 'KRW' : 'USD' })) });
    if (p === '/api/v1/candles') {
      const sym = u.searchParams.get('symbol'), n = 30;
      const c = Array.from({ length: n }, (_, i) => { const d = new Date(Date.parse(KD + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10); return { timestamp: `${d}T00:00:00+09:00`, openPrice: '100', highPrice: '110', lowPrice: '90', closePrice: String(100 + i), volume: '1', currency: 'KRW' }; });
      return J(200, { result: { candles: c, nextBefore: null }, sym });
    }
    if (p === '/api/v1/orders' && req.method === 'GET') return J(200, { result: { orders: [...S.orders.values()].map(x => ({ orderId: x.id, symbol: x.symbol, side: x.side, orderType: x.orderType, status: x.status, quantity: x.quantity, orderedAt: x.orderedAt })), hasNext: false } });
    if (p === '/api/v1/orders' && req.method === 'POST') {
      const b = JSON.parse(body);
      if (S.byCid.has(b.clientOrderId)) return J(200, { result: { orderId: S.byCid.get(b.clientOrderId) } });
      const id = 'ord' + (++S.n); S.orders.set(id, { id, ...b, status: 'FILLED', orderedAt: kst(S.now()) }); S.byCid.set(b.clientOrderId, id);
      return J(200, { result: { orderId: id } });
    }
    const m = p.match(/^\/api\/v1\/orders\/([^/]+)$/);
    if (m) { const x = S.orders.get(m[1]); return x ? J(200, { result: { orderId: x.id, symbol: x.symbol, side: x.side, status: x.status, quantity: x.quantity, execution: { filledQuantity: x.quantity, averageFilledPrice: '10010', filledAmount: String(10010 * +x.quantity), commission: '26', tax: '0' } } }) : J(404, { error: { code: 'order-not-found' } }); }
    return J(404, { error: { code: 'nf' } });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ S, base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}
const mk = (F, o = {}) => {
  const box = { J: o.J ?? null };
  const t = makeToss({ base: F.base, keys: () => ({ k1: K1, k2: K2 }), now: o.now || F.S.now, sleep: async () => {}, store: { load: () => box.J, save: x => { box.J = structuredClone(x); } } });
  return Object.assign(t, { box });
};
const BUY = { cid: 'ptk-261229-091160-B01', sym: '091160', side: 'BUY', qty: 17 };

test('🇰🇷 서버: krSnap = 원화 잔고 + 국내 3종목 보유만 + 국내 장 달력 (한국 날짜) · 미국 snap 은 국내 보유 무시', async () => {
  const F = await fake();
  try {
    const t = mk(F);
    const s = await t.op('krSnap');
    assert.equal(s.ok, true); assert.equal(s.krw, 1000000); assert.deepEqual(s.hold.map(h => h.sym), ['091160'], '삼성전자(직접 산 것)·미국 종목은 안 봄');
    assert.equal(s.mkt.ok, true); assert.equal(s.mkt.open, true); assert.equal(s.mkt.d, KD);
    assert.ok(F.S.hits.some(h => h.p === '/api/v1/market-calendar/KR' && h.q.includes(`date=${KD}`)));
    const us = await t.op('snap'); assert.deepEqual(us.hold.map(h => h.sym), ['SPXL'], '미국 장부는 국내 보유 무시');
    assert.equal(F.S.tokN, 1, '토큰 하나만 (미국·국내 같이)');
  } finally { F.close(); }
});

test('🇰🇷 서버: 일봉(1d)은 오래된 것 → 새 것 · 값은 3종목만 · 원화만', async () => {
  const F = await fake();
  try {
    const t = mk(F);
    const c = await t.op('krCandles', { sym: '229200', count: 60 });
    assert.equal(c.ok, true); assert.equal(c.bars.length, 30); assert.ok(c.bars[0].d < c.bars.at(-1).d); assert.equal(c.bars.at(-1).d, KD);
    assert.match(F.S.hits.find(h => h.p === '/api/v1/candles').q, /interval=1d/);
    assert.equal((await t.op('krCandles', { sym: 'VOO' })).ok, false, '미국 종목은 국내 길로 안 줌');
    const p = await t.op('krPrices', { syms: ['091160', '042700', 'VOO'] });
    assert.deepEqual(p.px, { '091160': 10000, '042700': 200000 });
  } finally { F.close(); }
});

test('🇰🇷 서버: 국내 주문 = 시장가 · 정수 수량 · DAY · 금액 주문 없음 · 같은 번호 두 번 안 냄 · 국내 장부(J.kr)에만 · 체결 조회', async () => {
  const F = await fake();
  try {
    const t = mk(F);
    const r = await t.op('krOrder', BUY); assert.equal(r.ok, true, JSON.stringify(r));
    const post = F.S.hits.filter(h => h.m === 'POST' && h.p === '/api/v1/orders');
    assert.equal(post.length, 1); assert.deepEqual(JSON.parse(post[0].body), { clientOrderId: BUY.cid, symbol: '091160', side: 'BUY', orderType: 'MARKET', timeInForce: 'DAY', quantity: '17' });
    assert.ok(!/orderAmount|confirmHighValue/.test(post[0].body));
    assert.equal((await t.op('krOrder', BUY)).again, true); assert.equal(F.S.hits.filter(h => h.m === 'POST' && h.p === '/api/v1/orders').length, 1, '두 번 안 냄');
    assert.ok(t.box.J.kr.own[BUY.cid]); assert.equal(Object.keys(t.box.J.own).length, 0, '미국 장부엔 없음');
    assert.equal(t.box.J.kr.day.d, KD); assert.equal(t.box.J.kr.day.n, 1); assert.equal(t.info().n, 0, '미국 하루 건수 그대로');
    const g = await t.op('krGet', { cid: BUY.cid }); assert.equal(g.ok, true); assert.equal(g.status, 'FILLED'); assert.equal(g.filledQty, 17); assert.equal(g.avgPx, 10010); assert.equal(g.comm, 26); assert.equal(g.usd, undefined);
    assert.equal((await t.op('get', { cid: BUY.cid })).none, true, '미국 길로는 국내 주문 안 보임');
    // 미국 길로 국내 번호·종목 → 거절 · 국내 길로 미국 번호·종목 → 거절
    t.plan({ items: [{ cid: 'pt-261229-091160-B', sym: '091160', side: 'BUY', usd: 50 }] });
    const n0 = F.S.n; assert.equal((await t.order({ cid: 'pt-261229-091160-B', sym: '091160', side: 'BUY', usd: 50 })).ok, false); assert.equal(F.S.n, n0, '미국 길로 국내 종목 안 나감');
    assert.equal((await t.op('krOrder', { cid: 'pt-261229-VOO-B', sym: '091160', side: 'BUY', qty: 1 })).code, 'notrule');
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-VOO-B01', sym: 'VOO', side: 'BUY', qty: 1 })).code, 'symbol');
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-091160-B09', sym: '091160', side: 'BUY', qty: 1, usd: 7 })).code, 'amount');
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-091160-B08', sym: '091160', side: 'BUY', qty: 0.5 })).code, 'amount');
    // 매수 한 건 50만원 · 매도 ≤ 팔 수 있는 수량
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-091160-B07', sym: '091160', side: 'BUY', qty: 51 })).code, 'big');
    { const n1 = F.S.n; assert.equal((await t.op('krOrder', { cid: 'ptk-261229-042700-B01', sym: '042700', side: 'BUY', qty: 1 })).code, 'symbol'); assert.equal(F.S.n, n1, '📦 뺀 종목(한미반도체) 매수는 안 나감'); }
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-091160-S01', sym: '091160', side: 'SELL', qty: 18 })).code, 'sellable');
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-091160-S02', sym: '091160', side: 'SELL', qty: 17 })).ok, true);
  } finally { F.close(); }
});

test('🇰🇷 서버: 하루 20건 (한국 날짜로 셈 · 다음 날 풀림) · 원화 부족 · 휴장 · 장 밖 거절', async () => {
  let NOW = OPEN + 3600e3;
  const F = await fake({ now: () => NOW, holiday: ['2026-12-31'] });
  try {
    const t = mk(F, { now: () => NOW });
    for (let i = 1; i <= 20; i++) assert.equal((await t.op('krOrder', { cid: `ptk-261229-069500-B${String(i).padStart(2, '0')}`, sym: '069500', side: 'BUY', qty: 1 })).ok, true, String(i));
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-069500-B21', sym: '069500', side: 'BUY', qty: 1 })).code, 'count');
    NOW += 864e5; assert.equal((await t.op('krOrder', { cid: 'ptk-261230-069500-B01', sym: '069500', side: 'BUY', qty: 1 })).ok, true, '다음 날 풀림');
    NOW = Date.parse('2026-12-30T07:00:00Z'); assert.equal((await t.op('krOrder', { cid: 'ptk-261230-069500-B02', sym: '069500', side: 'BUY', qty: 1 })).code, 'market', 'KST 16:00 장 밖');
    NOW = Date.parse('2026-12-31T02:00:00Z');
    const s = await t.op('krSnap'); assert.equal(s.mkt.closed, true); assert.equal(s.mkt.open, false);
    assert.equal((await t.op('krOrder', { cid: 'ptk-261231-069500-B01', sym: '069500', side: 'BUY', qty: 1 })).code, 'market', '휴장');
    const F2 = await fake({ krw: '5000' });
    try { const t2 = mk(F2); assert.equal((await t2.op('krOrder', { cid: 'ptk-261229-069500-B01', sym: '069500', side: 'BUY', qty: 1 })).code, 'bp'); } finally { F2.close(); }
  } finally { F.close(); }
});

test('🇰🇷 서버: 장부 파일에 미국·국내 따로 저장 · 다시 켜도 국내 장부 그대로 · 사본 고르기 · runner 길', async () => {
  const F = await fake();
  try {
    const t = mk(F); await t.op('krOrder', BUY);
    const t2 = mk(F, { J: t.box.J }); assert.equal((await t2.op('krOrder', BUY)).again, true, '다시 켜도 같은 번호 두 번 안 냄');
    const old = mk(F, { J: { day: { d: '2026-12-28', n: 1 }, own: {}, plans: {} } }); assert.equal(old.info().krN, 0, '예전 장부 파일(국내 칸 없음)도 읽음');
  } finally { F.close(); }
  const kr = JSON.stringify({ v: 'kr1', bk: { shadow: {} } });
  assert.equal(krCopyPick(null, kr), kr); assert.equal(krCopyPick(kr, kr), null); assert.equal(krCopyPick('{"v":1}', kr), kr); assert.equal(krCopyPick(null, '{"v":2}'), null);
  const run = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
  assert.match(run, /TOSS_READ = new Set\(\[[^\]]*'krSnap', 'krCandles', 'krPrices', 'krGet'\]\)/);
  assert.match(run, /TOSS_WRITE = new Set\(\['plan', 'order', 'cancelOwn', 'krOrder'\]\)/);
  assert.match(run, /op === 'krSnap' && r\?\.ok\) r\.srv = !!ctl\.shouldTrade\(\)/);
  assert.match(run, /TOSS_WRITE\.has\(op\) && op !== 'cancelOwn' && !ctl\.shouldTrade\(\)/, '국내 주문도 서버 모드 꺼짐이면 거절');
  assert.deepEqual([...TOSS_KR.syms], ['091160', '229200', '069500']); assert.deepEqual([...TOSS_KR.old], ['042700']); assert.ok(TOSS.syms.every(s => !TOSS_KR.syms.includes(s)));
});

// ═══ v228.183 모의 운영(시뮬) 에서 찾은 것 (서버 쪽) ═══
test('🇰🇷 시뮬6 서버 장 달력: 10분 뒤 다시 읽다가 실패해도 오늘 이미 읽은 달력으로 계속 (15:20 매도 안 막힘) · 오늘 한 번도 못 읽었으면 그대로 막음 · 다음 날엔 어제 달력 안 씀', async () => {
  let NOW = Date.parse('2026-12-29T05:00:00Z'); // KST 14:00
  const F = await fake({ now: () => NOW });
  try {
    const t = mk(F, { now: () => NOW });
    assert.equal((await t.op('krSnap')).mkt.ok, true);
    F.S.calFail = true; NOW = Date.parse('2026-12-29T06:20:00Z'); // KST 15:20 · 달력 다시 읽을 때
    const s = await t.op('krSnap'); assert.equal(s.mkt.ok, true, '오늘 아까 읽은 달력'); assert.equal(s.mkt.open, true);
    const r = await t.op('krOrder', { cid: 'ptk-261229-091160-S01', sym: '091160', side: 'SELL', qty: 17 }); assert.equal(r.ok, true, '15:20 매도 나감');
    NOW = Date.parse('2026-12-29T06:31:00Z'); assert.equal((await t.op('krOrder', { cid: 'ptk-261229-091160-S02', sym: '091160', side: 'SELL', qty: 1 })).code, 'market', '마감 시각은 그대로 지킴');
    NOW = Date.parse('2026-12-30T01:00:00Z'); // 다음 날 10:00 · 달력 계속 실패
    const s2 = await t.op('krSnap'); assert.equal(s2.mkt.ok, false); assert.equal(s2.mkt.open, false, '어제 달력은 안 씀');
    assert.equal((await t.op('krOrder', { cid: 'ptk-261230-091160-S01', sym: '091160', side: 'SELL', qty: 1 })).code, 'market');
    F.S.calFail = false; NOW += 60e3; assert.equal((await t.op('krSnap')).mkt.ok, true, '달력이 돌아오면 바로');
    const F2 = await fake({ now: () => NOW }); F2.S.calFail = true;
    try { const t2 = mk(F2, { now: () => NOW }); assert.equal((await t2.op('krOrder', { cid: 'ptk-261230-069500-B01', sym: '069500', side: 'BUY', qty: 1 })).code, 'market', '한 번도 못 읽음 → 막음'); assert.equal(F2.S.hits.filter(h => h.m === 'POST' && h.p === '/api/v1/orders').length, 0); } finally { F2.close(); }
  } finally { F.close(); }
});

test('🇰🇷 시뮬4·8 서버: krSnap 에 오늘 이 앱 국내 주문 번호 (번호·종목·방향만 · 어제 것·미국 것 없음) · 팔 수 있는 수량보다 큰 매도 거절엔 그 수량을 알려 줌', async () => {
  let NOW = OPEN + 3600e3;
  const F = await fake({ now: () => NOW });
  try {
    const t = mk(F, { now: () => NOW });
    assert.deepEqual((await t.op('krSnap')).own, []);
    assert.equal((await t.op('krOrder', BUY)).ok, true);
    const s = await t.op('krSnap');
    assert.deepEqual(s.own.map(o => [o.cid, o.sym, o.side]), [[BUY.cid, '091160', 'BUY']]); assert.equal(s.own[0].at, NOW);
    assert.deepEqual(Object.keys(s.own[0]).sort(), ['at', 'cid', 'side', 'sym'], '주문 내용·계좌는 안 줌');
    const r = await t.op('krOrder', { cid: 'ptk-261229-091160-S02', sym: '091160', side: 'SELL', qty: 18 });
    assert.equal(r.ok, false); assert.equal(r.code, 'sellable'); assert.equal(r.sellable, 17);
    assert.equal((await t.op('krOrder', { cid: 'ptk-261229-069500-B03', sym: '069500', side: 'BUY', qty: 9999 })).sellable, undefined);
    assert.equal(F.S.hits.filter(h => h.m === 'POST' && h.p === '/api/v1/orders').length, 1, '거절된 매도는 토스에 안 감');
    NOW += 864e5; assert.deepEqual((await t.op('krSnap')).own, [], '다음 날엔 어제 주문 없음');
  } finally { F.close(); }
});
