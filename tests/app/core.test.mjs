import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import { jwtHS256, queryString, Bithumb, fmtVol } from '../../app/js/bithumb.js';
import { rsi, atr, ema, features, kimchi, bookImbalance } from '../../app/js/ta.js';
import { phase, kstParts } from '../../app/js/schedule.js';

test('JWT HS256 은 표준 HMAC 서명과 같다', async () => {
  const t = await jwtHS256({ access_key: 'ak', nonce: 'n', timestamp: 1 }, 'secret');
  const [h, b, s] = t.split('.');
  const want = createHmac('sha256', 'secret').update(`${h}.${b}`).digest('base64url');
  assert.equal(s, want);
  assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url')), { access_key: 'ak', nonce: 'n', timestamp: 1 });
});

test('주문 요청은 본문의 query_hash 를 실어 JSON 으로 보낸다', async () => {
  let seen;
  const api = new Bithumb({ key: 'ak', secret: 'sk' }, async (url, opt) => { seen = { url, opt }; return new Response('{"uuid":"u1"}', { status: 201 }); });
  const r = await api.buyMarketKRW('KRW-BTC', 10000.7);
  assert.equal(r.uuid, 'u1');
  assert.equal(seen.url, 'https://api.bithumb.com/v1/orders');
  assert.deepEqual(JSON.parse(seen.opt.body), { market: 'KRW-BTC', side: 'bid', ord_type: 'price', price: '10000' });
  const tok = seen.opt.headers.authorization.replace('Bearer ', '').split('.')[1];
  const p = JSON.parse(Buffer.from(tok, 'base64url'));
  const qh = createHash('sha512').update('market=KRW-BTC&side=bid&ord_type=price&price=10000').digest('hex');
  assert.equal(p.query_hash, qh); assert.equal(p.query_hash_alg, 'SHA512'); assert.equal(p.access_key, 'ak');
});

test('빗썸 오류 메시지를 읽어 준다, 네트워크 차단은 CORS 안내', async () => {
  const api = new Bithumb({ key: 'a', secret: 'b' }, async () => new Response('{"error":{"name":"invalid_access_key","message":"잘못된 키"}}', { status: 401 }));
  await assert.rejects(api.accounts(), /401.*invalid_access_key/);
  const api2 = new Bithumb({}, async () => { throw new TypeError('Load failed'); });
  await assert.rejects(api2.markets(), e => e.kind === 'network' && /중계/.test(e.message));
  await assert.rejects(new Bithumb({}).accounts(), e => e.kind === 'nokey');
});

test('수량 포맷은 내림', () => {
  assert.equal(fmtVol(0.123456789), '0.12345678');
  assert.equal(fmtVol(2), '2');
  assert.equal(queryString({ a: 1, b: ['x', 'y'], c: null }), 'a=1&b%5B%5D=x&b%5B%5D=y');
});

test('지표 계산', () => {
  const up = Array.from({ length: 50 }, (_, i) => 100 + i);
  assert.equal(rsi(up), 100);
  const zig = Array.from({ length: 60 }, (_, i) => 100 + (i % 2 ? 1 : -1));
  assert.ok(Math.abs(rsi(zig) - 50) < 5);
  const c = Array.from({ length: 30 }, () => ({ open: 100, high: 102, low: 98, close: 100 }));
  assert.equal(atr(c), 4);
  assert.equal(ema([1, 1, 1], 5)[2], 1);
  assert.equal(kimchi(1450 * 100 * 1.02, 1450, 100), 2);
  assert.deepEqual(bookImbalance({ orderbook_units: [{ ask_price: 101, ask_size: 1, bid_price: 100, bid_size: 3 }] }).imbalance, 0.5);
});

test('features 는 숫자를 채운다', () => {
  const mk = n => Array.from({ length: n }, (_, i) => { const p = 1000 + i + Math.sin(i) * 5; return { open: p - 1, high: p + 3, low: p - 3, close: p, volume: 10 + (i % 7), value: (10 + (i % 7)) * p }; });
  const f = features(mk(200), mk(120));
  for (const k of ['price', 'rsi14', 'atrPct', 'vwap', 'ret4h', 'bbPctB']) assert.ok(Number.isFinite(f[k]), k);
  assert.equal(f.trend1h, 'up');
});

test('시간표: 평일 18-21, 주말 08:30-21, 반납 60분 전 진입 금지, 30분 전 정리', () => {
  const S = { weekday: ['18:00', '21:00'], weekend: ['08:30', '21:00'], noEntryMin: 60, flattenMin: 30 };
  const at = s => new Date(s + '+09:00');
  assert.equal(phase(S, at('2026-12-15T17:59:00')).phase, 'off');      // 화요일
  assert.equal(phase(S, at('2026-12-15T18:00:00')).phase, 'trade');
  assert.equal(phase(S, at('2026-12-15T20:00:00')).phase, 'noentry');
  assert.equal(phase(S, at('2026-12-15T20:30:00')).phase, 'flatten');
  assert.equal(phase(S, at('2026-12-15T21:00:00')).phase, 'off');
  assert.equal(phase(S, at('2026-12-19T09:00:00')).phase, 'trade');    // 토요일
  assert.equal(phase(S, at('2026-12-19T08:00:00')).phase, 'off');
  assert.equal(kstParts(at('2026-12-19T09:00:00')).weekend, true);
});
