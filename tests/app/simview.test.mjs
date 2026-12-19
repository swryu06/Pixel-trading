import test from 'node:test';
import assert from 'node:assert/strict';
import { fanOf, simViewLines, FAN } from '../../app/js/simview.js';

const bars = Array.from({ length: 400 }, (_, i) => { const c = 100 * (1 + 0.004 * Math.sin(i / 3) + 0.0003 * Math.cos(i * 1.7)); return { t: String(i), open: c * 0.999, high: c * 1.002, low: c * 0.998, close: c, value: 1e6 }; });

test('fanOf: 시점마다 10≤25≤50≤75≤90, 길이 12', () => {
  const f = fanOf(bars, 100, { stopPct: 0.7, tgtPct: 1.2 });
  assert.equal(f.steps, FAN.steps);
  for (let i = 0; i < f.steps; i++) {
    const v = [10, 25, 50, 75, 90].map(q => f.bands[q][i]);
    assert.ok(v.every((x, k) => !k || x >= v[k - 1]), `step ${i}: ${v}`);
    assert.ok(v.every(Number.isFinite));
  }
  assert.ok(f.bands[90].at(-1) - f.bands[10].at(-1) >= f.bands[90][0] - f.bands[10][0]); // 멀수록 넓어짐
  assert.ok(f.pWin >= 0 && f.pLoss >= 0 && f.pWin + f.pLoss <= 100);
});

test('fanOf: 같은 자료면 같은 결과, 자료 부족·가격 0이면 null', () => {
  assert.deepEqual(fanOf(bars, 100), fanOf(bars, 100));
  assert.equal(fanOf(bars.slice(0, 20), 100), null);
  assert.equal(fanOf(bars, 0), null);
});

test('simViewLines: 숫자 줄과 안내 줄', () => {
  const f = fanOf(bars, 100, { stopPct: 0.7, tgtPct: 1.2 });
  const lines = simViewLines({ px: 100, fan: f, row: { stop: 0.7, target: 1.2, pWin: 30, pLoss: 40, pNoise20: 20 }, hours: 33, ref: { squeeze: { fired: true, onBars: 4, agoBars: 0 } }, fromPlan: true });
  assert.match(lines[0], /60분 뒤 가격/);
  assert.match(lines[1], /목표 먼저/);
  assert.ok(lines.some(l => /스퀴즈 해제/.test(l)));
  assert.match(lines.at(-1), /예측이 아니에요/);
  assert.ok(lines.every(l => !/NaN|undefined/.test(l)));
});
