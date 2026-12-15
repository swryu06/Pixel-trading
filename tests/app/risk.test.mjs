import test from 'node:test';
import assert from 'node:assert/strict';
import { sizePlan, entryBlock, checkExit } from '../../app/js/risk.js';
import { DEFAULT_SETTINGS, DEFAULT_STATE } from '../../app/js/store.js';

const cfg = structuredClone(DEFAULT_SETTINGS);
const st = () => { const s = structuredClone(DEFAULT_STATE); s.day = { date: 'd', trades: 0, realized: 0, aiKRW: 0, startEquity: 1e6, blocked: '' }; return s; };
const T = { phase: 'trade' };

test('손절까지 가도 자본의 0.7% 남짓만 잃는 크기', () => {
  const z = sizePlan({ price: 100, plan: { stop_price: 98, target_price: 104, size_pct: 100 }, atrPct: 0.8, cfg, equity: 1e6, cash: 1e6 });
  assert.equal(z.stopPct, 2);
  assert.ok(z.maxLossKRW <= 7000 + 1, z.maxLossKRW);
  assert.ok(z.krw <= 300000);
  assert.ok(z.targetPct >= 3);
});
test('AI가 터무니없는 손절을 내도 코드가 0.6~5%로 묶는다', () => {
  assert.equal(sizePlan({ price: 100, plan: { stop_price: 50 }, atrPct: 1, cfg, equity: 1e6, cash: 1e6 }).stopPct, 5);
  assert.equal(sizePlan({ price: 100, plan: { stop_price: 99.99 }, atrPct: 0.2, cfg, equity: 1e6, cash: 1e6 }).stopPct, 0.6);
  assert.equal(sizePlan({ price: 100, plan: { stop_price: 120 }, atrPct: 1, cfg, equity: 1e6, cash: 1e6 }).stopPct, 1.5);
});
test('최소 주문 미만이면 거절, 리스크 팀 배수 0이면 0원', () => {
  assert.match(sizePlan({ price: 100, plan: { stop_price: 98 }, atrPct: 1, cfg, equity: 1e6, cash: 3000 }).reject, /최소 주문/);
  assert.ok(sizePlan({ price: 100, plan: { stop_price: 98 }, atrPct: 1, cfg, equity: 1e6, cash: 1e6, guardMult: 0 }).reject);
});
test('진입 차단 규칙', () => {
  const s = st();
  assert.equal(entryBlock({ ph: T, st: s, cfg, equity: 1e6 }), '');
  assert.match(entryBlock({ ph: { phase: 'noentry' }, st: s, cfg, equity: 1e6 }), /신규 진입 금지/);
  assert.match(entryBlock({ ph: { phase: 'off' }, st: s, cfg, equity: 1e6 }), /폰 사용 시간/);
  s.day.realized = -15000; assert.equal(entryBlock({ ph: T, st: s, cfg, equity: 1e6 }), '');
  assert.match(entryBlock({ ph: T, st: s, cfg, equity: 1e6, unrealized: -6000 }), /손실 한도/);
  const s2 = st(); s2.kill = true; assert.match(entryBlock({ ph: T, st: s2, cfg, equity: 1e6 }), /긴급정지/);
  const s3 = st(); s3.day.trades = 4; assert.match(entryBlock({ ph: T, st: s3, cfg, equity: 1e6 }), /4회/);
  const s4 = st(); s4.positions = [{ market: 'KRW-BTC' }]; assert.match(entryBlock({ ph: T, st: s4, cfg, equity: 1e6, market: 'KRW-BTC' }), /이미 보유/);
  const s5 = st(); s5.day.aiKRW = 10000; assert.match(entryBlock({ ph: T, st: s5, cfg, equity: 1e6 }), /AI 비용/);
});
test('청산: 손절·익절·반납 정리·본전 이동', () => {
  const pos = () => ({ entry: 100, stop: 98, initStop: 98, target: 104, openedAt: Date.now() });
  assert.equal(checkExit(pos(), 97.9, T, cfg), 'stop');
  assert.equal(checkExit(pos(), 104, T, cfg), 'partial');
  assert.equal(checkExit(pos(), 104, T, { ...cfg, partialTakePct: 0 }), 'target');
  assert.equal(checkExit(pos(), 101, { phase: 'flatten' }, cfg), 'cutoff');
  assert.equal(checkExit(pos(), 101, { phase: 'off' }, cfg), 'cutoff');
  const p = pos(); assert.equal(checkExit(p, 102.1, T, cfg), 'trail'); assert.ok(p.stop > 100);
  assert.equal(checkExit(p, 100.1, T, cfg), 'stop');
});

test('절반 익절 뒤에는 최고가를 따라 손절선을 올리고, 떨어지면 나머지를 판다', () => {
  const p = { entry: 100, stop: 100.2, initStop: 98, target: 104, openedAt: Date.now(), partialDone: true, peak: 104, trailPct: 2 };
  assert.equal(checkExit(p, 106, T, cfg), 'trail'); assert.ok(Math.abs(p.stop - 103.88) < 0.01);
  assert.equal(checkExit(p, 105, T, cfg), '');
  assert.equal(checkExit(p, 103.8, T, cfg), 'stop');
});
test('시간 손절: 150분이 지나도 0.5R 못 가면 정리, 이미 오른 건 유지', () => {
  const old = Date.now() - 151 * 60e3;
  assert.equal(checkExit({ entry: 100, stop: 98, initStop: 98, target: 104, openedAt: old }, 100.5, T, cfg), 'time');
  assert.equal(checkExit({ entry: 100, stop: 98, initStop: 98, target: 104, openedAt: old }, 101.2, T, cfg), '');
  assert.equal(checkExit({ entry: 100, stop: 98, initStop: 98, target: 104, openedAt: old }, 100.5, T, { ...cfg, timeStopMin: 0 }), '');
});
