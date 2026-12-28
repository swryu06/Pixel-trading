import test from 'node:test';
import assert from 'node:assert/strict';
import { sizePlan, entryBlock, checkExit, PROTECT } from '../../app/js/risk.js';
PROTECT.streakN = 2; // 옛 장치 확인 테스트는 2번 기준으로 (실제 기본은 3번)
import { DEFAULT_SETTINGS, DEFAULT_STATE } from '../../app/js/store.js';

const cfg = structuredClone(DEFAULT_SETTINGS);
const st = () => { const s = structuredClone(DEFAULT_STATE); s.day = { date: 'd', trades: 0, realized: 0, aiKRW: 0, startEquity: 1e6, blocked: '' }; return s; };
const T = { phase: 'trade' };

test('손절까지 가도 자본의 0.7% 남짓만 잃는 크기', () => {
  const z = sizePlan({ price: 3000, plan: { stop_price: 2940, target_price: 3120, size_pct: 100 }, atrPct: 0.8, cfg, equity: 1e6, cash: 1e6 }); // 🎯 v228.118 빗썸 표: 100원은 1원 칸(1%) → 3000원으로
  assert.equal(z.stopPct, 2);
  assert.ok(z.maxLossKRW <= 7000 + 1, z.maxLossKRW);
  assert.ok(z.krw <= 300000);
  assert.ok(z.targetPct >= 3);
});
test('AI가 터무니없는 손절을 내도 코드가 0.6~5%로 묶는다', () => {
  assert.equal(sizePlan({ price: 3000, plan: { stop_price: 1500 }, atrPct: 1, cfg, equity: 1e6, cash: 1e6 }).stopPct, 5);
  assert.equal(sizePlan({ price: 3000, plan: { stop_price: 2999.7 }, atrPct: 0.2, cfg, equity: 1e6, cash: 1e6 }).stopPct, 0.6);
  assert.equal(sizePlan({ price: 3000, plan: { stop_price: 3600 }, atrPct: 1, cfg, equity: 1e6, cash: 1e6 }).stopPct, 1.5);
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
  const s2 = st(); s2.kill = true; assert.match(entryBlock({ ph: T, st: s2, cfg, equity: 1e6 }), /새 매수 멈춤/); // v170 이름 바꿈 (예전: 긴급정지)
  const s3 = st(); s3.day.trades = 4; assert.match(entryBlock({ ph: T, st: s3, cfg, equity: 1e6 }), /4회/);
  const s4 = st(); s4.positions = [{ market: 'KRW-BTC' }]; assert.match(entryBlock({ ph: T, st: s4, cfg, equity: 1e6, market: 'KRW-BTC' }), /이미 보유/);
  const s5 = st(); s5.day.aiKRW = 10000; assert.equal(entryBlock({ ph: T, st: s5, cfg, equity: 1e6 }), '', '🔧 v199 AI 예산은 코드 매수를 안 막음 (AI 회의만 · aiMeetOut)');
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

test('🛡 보호 장치: 연속 손실 쉬기 · 코인 쿨다운 · 자주 잃는 코인 · 며칠 낙폭', async () => {
  const { protectBlock, coinProtect } = await import('../../app/js/risk.js');
  const now = Date.parse('2026-12-17T12:00:00Z');
  const T = (minAgo, pnl, market = 'KRW-A', name = '에이') => ({ at: new Date(now - minAgo * 60e3).toISOString(), market, name, pnl });
  const cfg = { capitalKRW: 1e6, dailyLossPct: 2 };
  // 연속 손실: 90분 안에 2번 → 마지막 손실 뒤 60분
  assert.match(protectBlock([T(50, -3000, 'KRW-B'), T(20, -2000, 'KRW-C')], cfg, '', now), /손실 2번이라 40분 쉽니다/);
  assert.equal(protectBlock([T(130, -3000, 'KRW-B'), T(70, -2000, 'KRW-C')], cfg, '', now), '', '마지막 손실 뒤 60분 지남');
  assert.equal(protectBlock([T(50, -3000, 'KRW-B'), T(20, 2000, 'KRW-C')], cfg, '', now), '', '수익은 안 셈');
  // 코인 쿨다운 120분
  assert.match(protectBlock([T(30, -1000)], cfg, 'KRW-A', now), /30분 전에 손실/);
  assert.equal(protectBlock([T(30, -1000)], cfg, 'KRW-Z', now), '', '다른 코인은 괜찮음');
  assert.equal(coinProtect([T(200, -1000)], 'KRW-A', now), '');
  // 최근 7일 2번 이상 합계 손실 (그 코인 마지막 거래 뒤 최대 24시간)
  assert.match(coinProtect([T(3000, -5000), T(2000, -1000), T(600, 2000)], 'KRW-A', now, undefined, {}, 1e6), /3번 거래 합계 -4,000원 손실이라 8시간 쉽니다/); // 🔧 점검: 진짜 손실 2번↑ · 자본 0.4% → 18시간
  assert.equal(coinProtect([T(3000, -5000), T(2000, -1000), T(1500, 2000)], 'KRW-A', now, undefined, {}, 1e6), '', '마지막 거래 뒤 쉬는 시간 지나면 끝');
  assert.equal(coinProtect([T(3000, -5000), T(600, 2000)], 'KRW-A', now, undefined, {}, 1e6), '', '진짜 손실 1번은 안 쉼');
  assert.equal(coinProtect([T(3000, -5000), T(2000, -1000), T(600, 8000)], 'KRW-A', now), '');
  // 72시간 낙폭: 하루 한도(2만 원)의 2배 = 4만 원
  assert.match(protectBlock([T(3000, -25000, 'KRW-B'), T(1000, -20000, 'KRW-C')], cfg, '', now), /최근 3일/);
  assert.equal(protectBlock([T(3000, -25000, 'KRW-B'), T(1000, -20000, 'KRW-C')], { ...cfg, protect: false }, '', now), '', '끌 수 있음');
});
