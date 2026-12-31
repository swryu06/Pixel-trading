// 유진 1단계 점검 스크립트: 조회만 (주문·정정·취소·출금·환전 길 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allowed } from '../../scripts/yj-probe.mjs';

test('점검은 조회 GET 과 토큰만 허용', () => {
  assert.ok(allowed('POST', '/oauth2/token'));
  assert.ok(allowed('GET', '/api/v1/candles'));
  assert.ok(allowed('GET', '/api/v1/stocks/005930/warnings'));
  for (const [m, p] of [['POST', '/api/v1/orders'], ['GET', '/api/v1/orders'], ['POST', '/api/v1/orders/x/cancel'], ['POST', '/api/v1/orders/x/modify'],
    ['POST', '/api/v1/conditional-orders'], ['DELETE', '/api/v1/conditional-orders/1'], ['GET', '/api/v1/holdings'], ['GET', '/api/v1/transactions'], ['PUT', '/api/v1/prices']])
    assert.equal(allowed(m, p), false, `${m} ${p}`);
});

test('소스에 주문 호출·키 출력 없음', () => {
  const s = readFileSync(new URL('../../scripts/yj-probe.mjs', import.meta.url), 'utf8');
  assert.ok(!/call\('POST', '\/api\/v1\/orders/.test(s));
  assert.ok(!/say\([^)]*\bk\.k[12]\b/.test(s));
  assert.ok(!/say\([^)]*\btok\b[^)]*\)/.test(s.replace(/Bearer ' \+ tok/g, '')));
});
