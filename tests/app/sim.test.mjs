import test from 'node:test';
import assert from 'node:assert/strict';
import { monteCarlo, analogs, simCoin, defaultPlan } from '../../app/js/sim.js';
import { simReport } from '../../app/js/simtalk.js';

// 일정한 추세 + 흔들림이 있는 가짜 15분봉
function candles(n, drift, wiggle = 0.004, seed = 7) {
  let s = seed, p = 1000; const out = [];
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 - 0.5; };
  for (let i = 0; i < n; i++) {
    const o = p; p = p * (1 + drift + r() * wiggle * 2);
    out.push({ t: i * 900000, open: o, close: p, high: Math.max(o, p) * (1 + Math.abs(r()) * wiggle), low: Math.min(o, p) * (1 - Math.abs(r()) * wiggle), volume: 1 });
  }
  return out;
}
const cfg = { feePct: 0.04, slippagePct: 0.05, timeStopMin: 240, schedule: { flattenMin: 10 }, simPaths: 10000, simMinWin: 40 };

test('monte carlo: probabilities add up and are deterministic', () => {
  const c = candles(300, 0.0005);
  const a = monteCarlo(c, { stopPct: 1.5, targetPct: 2.5, rtPct: 0.18, bars: 16 });
  const b = monteCarlo(c, { stopPct: 1.5, targetPct: 2.5, rtPct: 0.18, bars: 16 });
  assert.deepEqual(a, b);
  assert.equal(a.paths, 10000);
  assert.ok(a.pTarget + a.pStop <= 100.01);
  assert.ok(a.p10 <= a.p90);
});

test('uptrend passes, downtrend is blocked', () => {
  const up = simCoin(candles(300, 0.0015), { atrPct: 0.8 }, cfg, 240);
  const down = simCoin(candles(300, -0.0015), { atrPct: 0.8 }, cfg, 240);
  assert.equal(up.pass, true, up.why);
  assert.equal(down.pass, false);
  assert.ok(up.mc.ev > 0 && down.mc.ev < 0);
});

test('same-bar stop and target counts as a stop', () => {
  const c = [];
  for (let i = 0; i < 40; i++) c.push({ t: i, open: 100, close: 100, high: 110, low: 90 });
  const r = monteCarlo(c, { stopPct: 2, targetPct: 3, rtPct: 0.1, bars: 4 });
  assert.equal(r.pStop, 100);
});

test('short chart cannot pass; defaultPlan keeps R:R and fee floor', () => {
  assert.equal(simCoin(candles(10, 0.01), { atrPct: 1 }, cfg, 240).pass, false);
  const p = defaultPlan(1, 0.18);
  assert.equal(p.stopPct, 1.5); assert.equal(p.targetPct, 2.25);
  assert.ok(defaultPlan(0.1, 1).targetPct >= 3);
});

test('analogs count only matching moments', () => {
  const a = analogs(candles(400, 0.001), { stopPct: 1.5, targetPct: 2.5, rtPct: 0.18, bars: 8 });
  assert.ok(a.n >= 0 && a.win <= a.n);
});

test('report says meeting or skip', () => {
  const pass = { market: 'KRW-BTC', name: '비트코인', pass: true, mc: { pTarget: 52, pStop: 30, pWin: 55, ev: 0.4, p10: -1, p90: 2 }, an: { n: 12, win: 7 }, stopPct: 1.5, targetPct: 2.5, bars: 16 };
  const fail = { ...pass, pass: false, mc: { ...pass.mc, ev: -0.2 }, why: '기대 수익 -0.2%' };
  assert.match(simReport({ sim: [pass], gate: true }, cfg).text, /회의 소집/);
  assert.match(simReport({ sim: [fail], gate: true }, cfg).text, /쉬고/);
  assert.equal(simReport({ sim: [], gate: true }, cfg), null);
});
