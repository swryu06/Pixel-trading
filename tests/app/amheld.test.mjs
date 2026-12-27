// ➕ v228.120 👔 조건 주문: 보유 중이어도 이익일 때만 더 사기 (물타기 안 함)
import test from 'node:test';
import assert from 'node:assert/strict';
import { amMethods } from '../../app/js/acemore.js';
const mk = (pos, extra = {}) => ({ st: { positions: pos, waits: [] }, block: () => '', ph: () => 'x', ...extra });
const x = { m: 'KRW-ETH', w: { sp: 0.5 } };
test('보유 없으면 그대로', () => { assert.equal(amMethods.amNo.call(mk([]), x, 100, 100), ''); });
test('보유 · 이익 0.1%↑ → 삼', () => { assert.equal(amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 99.8 }]), x, 100, 100), ''); });
test('보유 · 손실/본전 → 안 삼 (물타기 금지)', () => {
  assert.equal(amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 100 }]), x, 100, 100), 'held');
  assert.equal(amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 101 }]), x, 100, 100), 'held');
});
test('더 사는 중 · 절반 판 뒤 · 코드 몫 있으면 안 삼', () => {
  assert.equal(amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 99, adding: true }]), x, 100, 100), 'held');
  assert.equal(amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 99, partialDone: true }]), x, 100, 100), 'held');
  assert.equal(amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 99 }], { codeLotOf: () => ({}) }), x, 100, 100), 'held');
});
test('block 에 그 보유를 넘김', () => { let got; amMethods.amNo.call(mk([{ market: 'KRW-ETH', entry: 99 }], { block: (ph, m, h) => { got = h; return ''; } }), x, 100, 100); assert.equal(got?.entry, 99); });
