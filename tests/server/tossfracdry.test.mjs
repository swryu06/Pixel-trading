// 토스 소수점(금액) 주문 dry-run 검사기: 공식 문서 규칙과 같음 · 서버 주문 몸통도 통과
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkOrder, fracWindow, usDst, isFractional } from '../../scripts/toss-frac-dryrun.mjs';

const ok = b => assert.deepEqual(checkOrder(b), []), bad = b => assert.ok(checkOrder(b).length > 0, JSON.stringify(b));
test('문서 예시 4개 통과', () => {
  ok({ clientOrderId: 'my-order-001', symbol: '005930', side: 'BUY', orderType: 'LIMIT', quantity: '10', price: '70000' });
  ok({ symbol: 'AAPL', side: 'BUY', orderType: 'MARKET', orderAmount: '100.5' });
  ok({ symbol: 'AAPL', side: 'SELL', orderType: 'MARKET', quantity: '0.5' });
  ok({ symbol: 'AAPL', side: 'BUY', orderType: 'LIMIT', timeInForce: 'CLS', quantity: '10', price: '185.5' });
});
test('문서가 막는 것: 소수 매수·지정가 소수·국내 소수·7자리·둘 다·금액 지정가', () => {
  bad({ symbol: 'AAPL', side: 'BUY', orderType: 'MARKET', quantity: '0.5' });
  bad({ symbol: 'AAPL', side: 'SELL', orderType: 'LIMIT', quantity: '0.5', price: '100' });
  bad({ symbol: '005930', side: 'SELL', orderType: 'MARKET', quantity: '0.5' });
  bad({ symbol: '005930', side: 'BUY', orderType: 'MARKET', orderAmount: '1000' });
  bad({ symbol: 'AAPL', side: 'SELL', orderType: 'MARKET', quantity: '0.1234567' });
  bad({ symbol: 'AAPL', side: 'BUY', orderType: 'MARKET', quantity: '1', orderAmount: '10' });
  bad({ symbol: 'AAPL', side: 'BUY', orderType: 'LIMIT', orderAmount: '10', price: '1' });
  bad({ symbol: 'AAPL', side: 'BUY', orderType: 'MARKET', orderAmount: '10', price: '1' });
  ok({ symbol: 'AAPL', side: 'SELL', orderType: 'MARKET', quantity: '0.123456' });
  ok({ symbol: 'AAPL', side: 'SELL', orderType: 'MARKET', quantity: '2.000000' });
});
test('접수 창 (KST): 표준시 23:30~05:00 · 서머타임 22:30~04:00 · 주말 닫힘', () => {
  const K = s => Date.parse(`${s}:00+09:00`);
  assert.equal(usDst(K('2026-12-29T23:40')), false);
  assert.equal(fracWindow(K('2026-12-29T23:29')).open, false);
  assert.equal(fracWindow(K('2026-12-29T23:30')).open, true);
  assert.equal(fracWindow(K('2026-12-30T04:59')).open, true);
  assert.equal(fracWindow(K('2026-12-30T05:00')).open, false); // 마감 1시간 전
  assert.equal(usDst(K('2026-07-01T23:00')), true);
  assert.equal(fracWindow(K('2026-07-01T22:30')).open, true);
  assert.equal(fracWindow(K('2026-07-02T04:00')).open, false);
  assert.equal(fracWindow(K('2026-12-27T00:30')).open, false); // 뉴욕 토요일
  const half = { start: K('2026-12-24T23:30'), end: K('2026-12-25T03:00') }; // 반일장은 장 달력 값으로
  assert.equal(fracWindow(K('2026-12-25T02:30'), half).open, false);
  assert.equal(fracWindow(K('2026-12-25T01:59'), half).open, true);
});
test('서버가 실제로 만드는 미국 주문 몸통과 같은 꼴: 매수는 금액 2자리 · 매도는 수량', () => {
  const src = fs.readFileSync(new URL('../../server/toss.mjs', import.meta.url), 'utf8');
  assert.ok(src.includes("orderType: 'MARKET'") && src.includes('orderAmount: (Math.floor(num(o.usd) * 100 + 1e-6) / 100).toFixed(2)'));
  const buy = { clientOrderId: 'pt-x', symbol: 'SPXL', side: 'BUY', orderType: 'MARKET', orderAmount: (Math.floor(12.349 * 100 + 1e-6) / 100).toFixed(2) };
  ok(buy); assert.equal(buy.orderAmount, '12.34'); assert.equal(isFractional(buy), true);
});
