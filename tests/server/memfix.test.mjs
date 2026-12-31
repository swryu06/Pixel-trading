// 🚑 v228.147 서버 재시작 반복 고침: 메모리를 파일 캐시 빼고 잼 · 정리 사이 쉬기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../../server/lib.mjs';

const MB = 1048576;
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('memory.stat 읽기 · 파일 캐시 뺀 메모리 (current − inactive_file → anon+kernel → current)', () => {
  const st = `anon ${600 * MB}\nfile ${1300 * MB}\nkernel ${50 * MB}\ninactive_file ${1100 * MB}\nactive_file ${200 * MB}\n`;
  assert.deepEqual(L.cgStat('anon 5\nfoo bar\n  inactive_file 7\n'), { anon: 5, inactive_file: 7 });
  assert.equal(L.cgUsedMB(String(1950 * MB), st), 850, 'current − inactive_file');
  assert.equal(L.cgUsedMB(String(1950 * MB) + '\n', `anon ${600 * MB}\nkernel ${50 * MB}\n`), 650, 'inactive_file 없으면 anon+kernel');
  assert.equal(L.cgUsedMB('', `anon ${600 * MB}\nkernel_stack ${10 * MB}\nslab ${30 * MB}\n`), 640, 'kernel 없으면 stack+slab');
  assert.equal(L.cgUsedMB(String(1950 * MB), ''), 1950, 'stat 없으면 예전');
  assert.equal(L.cgUsedMB('', ''), null);
  assert.equal(L.cgUsedMB(String(100 * MB), `inactive_file ${200 * MB}\nanon ${80 * MB}`), 80, '이상한 값이면 anon');
  // 1.9GB MemoryHigh 에 파일 캐시로 붙어 있던 밤 → 이제 정리 안 함
  const b = { totalMB: 3900, limitMB: 1950, upMs: 1e6, sinceRecycleMs: 1e6, kstHour: 14, flat: true, idle: true, meeting: false, minStopDistPct: null };
  assert.equal(L.decideRecycle({ ...b, rssMB: 1940 }).go, true, '예전 잼(캐시 포함)이면 정리');
  assert.equal(L.decideRecycle({ ...b, rssMB: L.cgUsedMB(String(1940 * MB), st) }).go, false, '캐시 빼면 정리 안 함');
  const r = read('server/runner.mjs');
  assert.match(r, /cgUsedMB\(cur, rd\('memory\.stat'\)\)/);
});

test('정리 사이 쉬기: 60분 · 지난 정리가 10% 못 줄이면 6시간 · extreme 30분 · 기록 없으면 예전 그대로', () => {
  const b = { rssMB: 900, totalMB: 1000, upMs: 1e6, sinceRecycleMs: 1e6, kstHour: 14, flat: true, idle: true, meeting: false, minStopDistPct: null };
  const D = o => L.decideRecycle({ ...b, ...o });
  assert.deepEqual([D({}).go, D({}).why], [true, 'mem'], '기록 없으면 예전');
  assert.deepEqual([D({ lastGoMs: 10 * 60e3 }).go, D({ lastGoMs: 10 * 60e3 }).why, D({ lastGoMs: 10 * 60e3 }).want], [false, 'cool', 'mem'], '10분 전 정리 → 쉼');
  assert.equal(D({ lastGoMs: 59 * 60e3 }).go, false);
  assert.equal(D({ lastGoMs: 61 * 60e3 }).go, true, '60분 지나면');
  assert.deepEqual([D({ lastGoMs: 2 * 3600e3, lastDrop: 0.05 }).go, D({ lastGoMs: 2 * 3600e3, lastDrop: 0.05 }).why], [false, 'nohelp'], '지난 정리가 5%만 줄임');
  assert.equal(D({ lastGoMs: 2 * 3600e3, lastDrop: 0.3 }).go, true, '30% 줄였으면 함');
  assert.equal(D({ lastGoMs: 7 * 3600e3, lastDrop: 0.05 }).go, true, '6시간 지나면 다시 해 봄');
  // 보유 있음 critical
  const c = { flat: false, rssMB: 850, minStopDistPct: 0.8 };
  assert.equal(D({ ...c }).why, 'critical');
  assert.equal(D({ ...c, lastGoMs: 30 * 60e3 }).go, false, 'critical 도 60분');
  // extreme: 30분
  const x = { flat: false, rssMB: 950, minStopDistPct: 0.1 };
  assert.equal(D({ ...x }).why, 'extreme');
  assert.deepEqual([D({ ...x, lastGoMs: 20 * 60e3 }).go, D({ ...x, lastGoMs: 20 * 60e3 }).why], [false, 'cool']);
  assert.equal(D({ ...x, lastGoMs: 31 * 60e3, lastDrop: 0.01 }).go, true, 'extreme 은 30분 뒤면 (못 줄였어도)');
  // age (하루 · 새벽) 는 못 줄인 기록과 상관없음
  assert.equal(D({ rssMB: 100, sinceRecycleMs: 25 * 3600e3, kstHour: 4, lastGoMs: 25 * 3600e3, lastDrop: 0 }).why, 'age');
  const r = read('server/runner.mjs');
  assert.match(r, /lastGoMs: \+rs\.recycleAt > 0/);
  assert.match(r, /saveState\(\{ recycleAt: Date\.now\(\), recycleBefore: mem\.rss, recycleAfter: 0 \}\)/);
  assert.match(r, /saveState\(\{ recycleAfter: mem\.rss \}\)/);
  assert.equal(L.decideWatch({ crashed: true }).why, 'crash', 'crash 길 그대로');
});
