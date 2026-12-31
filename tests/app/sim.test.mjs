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
  assert.match(simReport({ sim: [fail, { ...fail, why: '승률 40% < 50%' }], gate: true }, cfg).text, /탈락 이유: 기대 수익 부족\(오르는 힘이 약함\) 1, 승률 부족 1/);
  assert.equal(simReport({ sim: [], gate: true }, cfg), null);
});

import { walk, prepMoves, longDriftOf } from '../../app/js/sim.js';
const bar = (o, h, l, c) => [Math.log(o), Math.log(h), Math.log(l), Math.log(c)]; // 직전 종가 1 기준 비율
const R = { stopPct: 2, targetPct: 4, rtPct: 0.2, partial: 0.5, timeBars: 0 };

test('실제 매도 규칙: +1R 뒤 손절선 본전, 목표가 절반 + 최고가 추적, 시간 손절, 갭', () => {
  // +2%(1R) 찍고 내려오면 손절이 아니라 본전 근처에서 나옴
  let r = walk([bar(1, 1.021, 1, 1.01), bar(1, 1.0, 0.98, 0.99)], R);
  assert.equal(r.out, 'breakeven'); assert.ok(r.pct > 0 && r.pct < 0.5);
  // 목표 +4%에서 절반, 나머지는 최고가에서 2% 빠질 때
  r = walk([bar(1, 1.05, 1, 1.045), bar(1, 1.0, 0.97, 0.98)], R);
  assert.equal(r.out, 'partial'); assert.ok(r.hit);
  assert.ok(Math.abs(r.pct - (0.5 * 4 + 0.5 * ((1.05 * 0.98) - 1) * 100)) < 0.05, `${r.pct}`);
  // 시간 손절: 3봉 지나도 +0.5R(1%) 못 가면 정리
  r = walk([bar(1, 1.004, 0.998, 1.002), bar(1, 1.004, 0.998, 1.001), bar(1, 1.004, 0.998, 1.0), bar(1, 1.2, 1, 1.2)], { ...R, timeBars: 3 });
  assert.equal(r.out, 'time');
  // 갭 하락: 시가가 손절선 아래면 시가에 팔림 (손절가보다 나쁨)
  r = walk([bar(0.95, 0.96, 0.94, 0.95)], R);
  assert.equal(r.out, 'stop'); assert.ok(r.pct < -4.9);
  // 끝까지 가면 반납 전 정리
  assert.equal(walk([bar(1, 1.005, 0.995, 1.003)], R).out, 'cutoff');
});

test('추세는 절반만, 변동성은 지금 기준으로 보정', () => {
  const c = candles(300, 0.002, 0.004);
  const p = prepMoves(c);
  assert.ok(Math.abs(p.drift - p.mu * 0.5) < 1e-12, '5일 추세 없으면 48시간 추세의 절반');
  const p2 = prepMoves(c, { longDrift: 0 });
  assert.ok(Math.abs(p2.drift - p.mu * 0.25) < 1e-12, '5일 추세와 반반 섞고 절반');
  assert.ok(p.volScale >= 0.6 && p.volScale <= 1.8);
  assert.equal(longDriftOf(null), null);
  const c60 = [{ close: 100 }, ...Array(22).fill({ close: 100 }), { close: 110 }];
  assert.ok(Math.abs(longDriftOf(c60) - Math.log(1.1) / (23 * 4)) < 1e-12);
});

test('추세 없는 무작위 코인은 거의 통과 못 함 (헛통과 방지)', () => {
  let pass = 0;
  for (let k = 1; k <= 20; k++) if (simCoin(candles(200, 0, 0.006, k * 7919), { atrPct: 0.7 }, { ...cfg, simPaths: 2000, simMinWin: 50, partialTakePct: 50, timeStopMin: 150 }, 240).pass) pass++;
  assert.ok(pass <= 2, `무작위 코인 ${pass}/20 통과`);
});

test('통과가 3개보다 적으면 아깝게 탈락한 코인으로 채움', async () => {
  const { nearMiss } = await import('../../app/js/market.js');
  const mk = (ev, pWin, pass = false) => ({ pass, mc: { ev, pWin } });
  assert.equal(nearMiss(mk(0.01, 47), 50), true);
  assert.equal(nearMiss(mk(-0.04, 46), 50), true);
  assert.equal(nearMiss(mk(-0.2, 60), 50), false, '기대 수익이 많이 모자람');
  assert.equal(nearMiss(mk(0.3, 40), 50), false, '승률이 5%p 넘게 모자람');
  assert.equal(nearMiss(mk(0.3, 60, true), 50), false, '이미 통과');
  const pass = { market: 'KRW-BTC', name: '비트코인', pass: true, mc: { pTarget: 52, pStop: 30, pWin: 55, ev: 0.4, p10: -1, p90: 2 }, an: { n: 0 }, stopPct: 1.5, targetPct: 2.5, bars: 16 };
  const nr = { ...pass, market: 'KRW-SOL', name: '솔라나', pass: false, near: true, why: '승률 47% < 50%' };
  const t = simReport({ sim: [pass, nr], gate: true }, cfg).text;
  assert.match(t, /승산 있는 코인: 비트코인/); assert.match(t, /아깝게 탈락한 솔라나/); assert.match(t, /회의 소집/);
  assert.match(simReport({ sim: [nr], gate: true }, cfg).text, /기준을 넘은 코인은 없습니다.*회의 소집/);
});

test('호가 차이가 넓은 코인은 시뮬 비용이 커져 기대 수익이 깎임', async () => {
  const { simCoin } = await import('../../app/js/sim.js');
  const { features, normCandles } = await import('../../app/js/ta.js');
  const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
  let p = 1000; const t0 = Date.UTC(2026, 0, 1);
  const mk = (n, step) => Array.from({ length: n }, (_, i) => { const o = p; p *= 1 + Math.sin(i * 0.7) * 0.004 + 0.0004; return { candle_date_time_kst: new Date(t0 + i * step * 60e3).toISOString().slice(0, 19), opening_price: o, high_price: Math.max(o, p) * 1.002, low_price: Math.min(o, p) * 0.998, trade_price: p, candle_acc_trade_price: 1e8, candle_acc_trade_volume: 1e5 }; }).reverse();
  const c15 = normCandles(mk(200, 15)); p = 1000; const c60 = normCandles(mk(120, 60));
  const f = features(c15, c60);
  const cfg = { ...DEFAULT_SETTINGS, style: 'swing', simPaths: 4000 };
  const tight = simCoin(c15, f, cfg, 180, c60, 0.02), wide = simCoin(c15, f, cfg, 180, c60, 0.45);
  assert.ok(wide.mc.ev < tight.mc.ev, `${wide.mc.ev} < ${tight.mc.ev}`);
  assert.ok(wide.targetPct >= tight.targetPct);
});
