// 💸 AI 비용 줄이기: 회의 문턱 · 파생·심리 재사용 · 2순위 경계선 생략
import test from 'node:test';
import assert from 'node:assert/strict';
import { gateState, applyGate, chaseWhy, GATE } from '../../app/js/meetgate.js';

test('🚪 회의 문턱: 채점 30건 전엔 없음, 회의 후보 평균이 마이너스면 켜지고 플러스면 풀림', () => {
  const rows = (n, r) => Array.from({ length: n }, () => ({ picked: true, ret30: r }));
  assert.equal(gateState(rows(20, -0.5)).on, false);
  const on = gateState([...rows(40, 0.3), ...rows(40, -0.2), { picked: false, ret30: 5 }]);
  assert.equal(on.on, true); assert.equal(on.n, GATE.recent); assert.match(on.why, /평균 -0\.\d/);
  assert.equal(gateState(rows(40, 0.1)).on, false);
});

test('🚪 쫓아 사는 후보만 뺌: 30분 급등 · 평균가 위 · RSI 과열 · 1시간 하락', () => {
  const p = (sf, f = { trend1h: 'up' }) => ({ name: 'x', sf, f });
  assert.equal(chaseWhy(p({ ret30m: 0.4, vsVwap60mPct: 0.2, m5: { rsi14: 55 } })), '');
  assert.match(chaseWhy(p({ ret30m: 2.1 })), /이미 오름/);
  assert.match(chaseWhy(p({ ret30m: 0.2, vsVwap60mPct: 1.5 })), /평균가/);
  assert.match(chaseWhy(p({ m5: { rsi14: 72 } })), /RSI 72/);
  assert.match(chaseWhy(p({}, { trend1h: 'down' })), /하락/);
  const { keep, cut } = applyGate([p({ ret30m: 0.1 }), p({ ret30m: 3 })]);
  assert.equal(keep.length, 1); assert.equal(cut.length, 1);
});

test('♻ 파생·심리 재사용: 같은 후보·30분 안이면 AI 안 부름, 새 후보가 있거나 끄면 새로', async () => {
  const { reuseOr } = await import('../../app/js/agents.js');
  const store = {}; let calls = 0;
  const ctx = picks => ({ cfg: { reuseMin: 30 }, snap: { picks: picks.map(m => ({ market: m })) }, reuse: { get: w => store[w] || null, set: (w, r) => { store[w] = r; } } });
  const fresh = async () => { calls++; return { summary: '펀딩 정상', items: [{ market: 'KRW-A', score: 1 }, { market: 'KRW-B', score: -1 }] }; };
  const t0 = Date.now();
  await reuseOr(ctx(['KRW-A', 'KRW-B']), 'LEVI', fresh, t0);
  const r = await reuseOr(ctx(['KRW-A']), 'LEVI', fresh, t0 + 10 * 60e3);
  assert.equal(calls, 1); assert.equal(r.reused, true); assert.deepEqual(r.items.map(i => i.market), ['KRW-A']); assert.match(r.summary, /10분 전 분석 재사용/);
  await reuseOr(ctx(['KRW-A', 'KRW-C']), 'LEVI', fresh, t0 + 11 * 60e3); assert.equal(calls, 2, '새 후보');
  await reuseOr(ctx(['KRW-A']), 'LEVI', fresh, t0 + 50 * 60e3); assert.equal(calls, 3, '30분 지남');
  const off = { ...ctx(['KRW-A']), cfg: { reuseMin: 0 } };
  await reuseOr(off, 'LEVI', fresh, t0 + 51 * 60e3); assert.equal(calls, 4, '끄면 항상 새로');
});

test('2순위부터는 경계선 점수면 심사 안 함 (1순위는 그대로)', async () => {
  const { reviewStop, CLOSE_MARGIN } = await import('../../app/js/agents.js');
  const ctx = { cfg: { aiDailyBudgetKRW: 30000 }, day: { aiKRW: 0 } };
  assert.match(reviewStop(1, ctx, 0, { total: 1.6 }, 1.5), /경계선/);
  assert.equal(reviewStop(1, ctx, 0, { total: 1.5 + CLOSE_MARGIN }, 1.5), '');
});
