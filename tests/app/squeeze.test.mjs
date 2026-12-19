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

// 📊 차트용: 박스 채널 · 박스 돌파 · 지난 신호 (점수 계산과 같은 판정)
import { boFired, boxLines, signalBars, sqzFired, BOX } from '../../app/js/sim.js';

test('boxLines: 앞 12봉 최고·최저 (지금 봉은 빼고), 앞쪽은 null', () => {
  const b = mk(Array.from({ length: 20 }, (_, i) => 100 + i));
  const L = boxLines(b);
  assert.equal(L[BOX.bars - 1], null);
  assert.deepEqual(L[15], { hi: Math.max(...b.slice(3, 15).map(x => x.high)), lo: Math.min(...b.slice(3, 15).map(x => x.low)) });
});

test('boFired: 거래대금 실린 첫 돌파만 (이미 위에 있던 봉은 아님)', () => {
  const cl = Array.from({ length: 30 }, (_, i) => 100 + (i % 2 ? 0.1 : -0.1));
  const b = mk([...cl, 103, 104]);
  b[30].value = 3e6; b[31].value = 3e6;
  assert.equal(boFired(b, 30), true);
  assert.equal(boFired(b, 31), false); // 바로 앞 봉이 이미 박스 위
  const quiet = mk([...cl, 103]);
  assert.equal(boFired(quiet, 30), false); // 거래대금 평소 그대로 → 아님
  assert.equal(boFired(b, 5), false);
});

test('signalBars: 압축 풀림 🗜 과 박스 돌파 ⚡ 위치', () => {
  const b = scene();
  b[70].value = 3e6;
  const s = signalBars(b);
  const ss = squeezeSeries(b);
  assert.ok(s.some(x => x.kind === 'sq' && sqzFired(ss, x.i)), JSON.stringify(s));
  assert.ok(s.some(x => x.kind === 'bo' && x.i === 70), JSON.stringify(s));
  assert.ok(s.every(x => x.i >= 0 && x.i < b.length));
});
