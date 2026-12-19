import test from 'node:test';
import assert from 'node:assert/strict';
import { squeezeSeries, squeezeNow, squeezeStats, squeezeBonus, squeezeGood, SQZ } from '../../app/js/sim.js';

// 넓게 흔들리다(압축 아님) → 아주 좁게 횡보(압축) → 위로 큰 양봉(해제)
const mk = (closes, wide = []) => closes.map((c, i) => ({ t: `2026-12-19T00:${String(i).padStart(2, '0')}:00`, open: c, high: c * (1 + (wide[i] ?? 0.0005)), low: c * (1 - (wide[i] ?? 0.0005)), close: c, value: 1e6 }));
function scene(up = 1.01) {
  const cl = [], w = [];
  for (let i = 0; i < 40; i++) { cl.push(60 + i); w.push(0.002); } // 꾸준히 이동 (종가 퍼짐 큼 → BB 넓음)
  for (let i = 0; i < 30; i++) { cl.push(100 + (i % 2 ? 0.02 : -0.02)); w.push(0.006); } // 종가는 거의 그대로, 꼬리는 길게 → BB 가 KC 안
  for (let i = 0; i < 4; i++) { cl.push(100 * up ** (i + 1)); w.push(0.003); }
  return mk(cl, w);
}

test('squeezeSeries: 좁은 횡보는 압축(on), 큰 흔들림은 아님', () => {
  const ss = squeezeSeries(scene().slice(0, 70));
  assert.equal(ss[65].on, true);
  assert.equal(ss[45].on, false);
  assert.equal(ss[5], null);
});

test('squeezeNow: 압축 뒤 위로 풀리면 fired + 모멘텀 양수', () => {
  const b = scene();
  const sq = squeezeNow([...b, b.at(-1)]); // 마지막 봉은 진행 중으로 빠짐
  assert.ok(sq?.fired, JSON.stringify(sq));
  assert.ok(sq.mom > 0);
  assert.ok(sq.onBars >= SQZ.minOn);
});

test('squeezeNow: 아래로 풀리면 신호 없음', () => {
  const b = scene(0.99);
  const sq = squeezeNow([...b, b.at(-1)]);
  assert.ok(!sq?.fired);
});

test('squeezeNow: 아직 압축 중이면 on 만 알려 줌', () => {
  const b = scene().slice(0, 70);
  assert.deepEqual(squeezeNow([...b, b.at(-1)]), { fired: false, on: true });
});

test('squeezeStats: 해제 뒤 30분 성적을 비용 빼고 셈', () => {
  const b = scene();
  const tail = Array.from({ length: 10 }, (_, i) => ({ ...b.at(-1), t: `2026-12-19T02:${String(i).padStart(2, '0')}:00`, open: 105, close: 106, high: 106.1, low: 104.9 }));
  const st = squeezeStats([[...b, ...tail]], 0.2);
  assert.ok(st.n >= 1);
  assert.ok(Number.isFinite(st.avg));
  assert.equal(st.enough, st.n >= SQZ.minN);
  assert.deepEqual(squeezeStats([], 0.2), { n: 0, avg: null, winRate: null, enough: false });
});

test('squeezeBonus: 성적이 충분하고 플러스일 때만 가점', () => {
  const fired = { fired: true };
  assert.equal(squeezeBonus(fired, { enough: true, avg: 0.1 }), SQZ.pts);
  assert.equal(squeezeBonus(fired, { enough: true, avg: -0.1 }), 0);
  assert.equal(squeezeBonus(fired, { enough: false, avg: 0.5 }), 0);
  assert.equal(squeezeBonus({ fired: false, on: true }, { enough: true, avg: 0.5 }), 0);
  assert.equal(squeezeBonus(null, null), 0);
  assert.equal(squeezeGood(null), false);
});
