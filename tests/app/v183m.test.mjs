// 🔀 v183 합치기: 🪟 보기만 창에선 🚦 토론 전 확인도 막음 · 📋 D-n 칩에 🏆 막힘 수
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const V = await import('../../app/js/v183.js');
const L = await import('../../app/js/levers.js');

test('🪟 보기만 창: canBuy 가 모든 후보를 거름 (남은 토론·승우 안 부름) · 보통 창은 예전 그대로', () => {
  const me = { st: {}, via: 'meet', hourPaused: () => '' };
  assert.equal(V.methods.canBuy.call(me, { market: 'KRW-A' }), null);
  S.storeIssue.bigHold = 'ro';
  try { assert.equal(V.methods.canBuy.call(me, { market: 'KRW-A' })?.kind, 'ro'); } finally { S.storeIssue.bigHold = ''; }
});
test('📋 D-n 칩: 🏆 가 켜졌지만 막혔으면 켜짐에 안 세고 "막힘 1"', () => {
  mem.clear();
  const now = Date.parse('2026-12-21T03:00:00Z'), cfg = { ...S.DEFAULT_SETTINGS, tourney: 'auto' };
  S.save('evGate', {});
  S.save('tnState', { g: { open: true, w: 'hedge', full: true, blk: 1, mode: 'auto' } });
  const c = L.dnChip(cfg, now);
  assert.equal(c.blk, 1);
  assert.match(c.text, /^📋 켜짐 \d+ · 막힘 1 · /);
  S.save('tnState', {});
  const c2 = L.dnChip({ ...S.DEFAULT_SETTINGS }, now + 11 * 60e3 + 1);
  assert.doesNotMatch(c2.text, /막힘/);
});
