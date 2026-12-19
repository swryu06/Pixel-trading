// 🧹 비용 · 적중률 기록만 초기화 (작동에 필요한 값은 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { resetStatsLog, agentStats, preds } from '../../app/js/journal.js';
import { save, load } from '../../app/js/store.js';

test('🧹 초기화: 비용·캐시·직원 적중률만 지우고, 팀 예측·시완·매매·교훈은 그대로 · 가중치는 이어서', () => {
  const t0 = Date.parse('2026-12-19T03:00:00Z');
  const p = (src, hit, i) => ({ src, at: new Date(t0 + i * 60e3).toISOString(), verdict: 'UP', ret: hit ? 0.5 : -0.5, hit });
  // 영민 40건 중 30건 적중(75% → ×1.36), 재윤 40건 중 12건(30% → ×0.55, 빼지 않음)
  const list = [...Array.from({ length: 40 }, (_, i) => p('VIBE', i < 30, i)), ...Array.from({ length: 40 }, (_, i) => p('DIANA', i < 12, i)),
    { src: 'TEAM', at: new Date(t0).toISOString(), verdict: 'BUY', total: 2, need: 1, ret: 1, hit: true }, { src: 'SIM', verdict: 'UP', ret: 1, hit: true }, p('ZEN', true, 1)];
  save('preds', list); save('aicost', { '2026-12-19': { ZEN: 3000 } }); save('aicache', { '2026-12-19': { ZEN: { in: 1, read: 1, n: 1 } } });
  save('journal', [{ at: 'x', pnl: 100 }]); save('lessons', [{ id: 'L1' }]); save('weightCarry', null);
  const w0 = agentStats(); assert.equal(w0.VIBE.w, 1.36); assert.equal(w0.DIANA.w, 0.55);
  const r = resetStatsLog(t0);
  assert.equal(r.preds, 81);
  assert.deepEqual(preds().map(x => x.src), ['TEAM', 'SIM']);
  assert.deepEqual(load('aicost', null), {}); assert.deepEqual(load('aicache', null), {});
  assert.equal(load('journal', []).length, 1); assert.equal(load('lessons', []).length, 1);
  // 새 기록이 없어도 가중치는 초기화 직전 값 그대로
  const w1 = agentStats();
  assert.equal(w1.VIBE.w, 1.36); assert.equal(w1.DIANA.w, 0.55); assert.equal(w1.VIBE.n, 0);
  // 새 기록 8건이 쌓이면 새 성적으로
  save('preds', [...preds(), ...Array.from({ length: 8 }, (_, i) => p('VIBE', i < 4, 100 + i))]);
  assert.equal(agentStats().VIBE.w, 0.91);
  save('weightCarry', null);
});
