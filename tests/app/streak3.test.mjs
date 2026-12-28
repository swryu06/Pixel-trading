import test from 'node:test';
import assert from 'node:assert/strict';
import { protectHits, PROTECT } from '../../app/js/risk.js';

const T0 = Date.UTC(2026, 11, 28, 6, 0, 0);
const loss = (i, m) => ({ at: new Date(T0 - (30 - i * 10) * 60e3).toISOString(), market: m, name: m, mode: 'live', pnl: -1000, pct: -1, stopPct0: 0.7 });

test('🛡 연속 손실 쉬기: 기본은 3번 (2번은 안 쉼)', () => {
  assert.equal(PROTECT.streakN, 3);
  const two = [loss(0, 'KRW-AAA'), loss(1, 'KRW-BBB')];
  assert.ok(!protectHits(two, { mode: 'live', capitalKRW: 1e6, dailyLossPct: 2 }, '', T0).some(h => h.rule === 'streak'));
  const three = [...two, loss(2, 'KRW-CCC')];
  const h = protectHits(three, { mode: 'live', capitalKRW: 1e6, dailyLossPct: 2 }, '', T0).find(x => x.rule === 'streak');
  assert.ok(h && /손실 3번/.test(h.why));
});
