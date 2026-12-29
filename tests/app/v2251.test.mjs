// 🔥 v225.1 급등 찾기 → 하준 (TAPE) · 지훈(WATCH)은 모든 보유 코인 감시·매도만 · 매매 기준·시간은 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { JOBS } = await import('../../app/js/jobs.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('📋 직무표: 하준 = 🔥 급등 찾기(1분마다) + 체결·호가 확인 · 지훈 = 보유 감시·매도만', () => {
  assert.match(JOBS.TAPE.job, /^🔥 급등 찾기\(1분마다\) \+ 체결·호가 확인/);
  assert.ok(JOBS.TAPE.devices.includes('hunt'));
  assert.ok(!/급등/.test(JOBS.WATCH.job), '지훈 직무에 급등 없음');
  assert.match(JOBS.WATCH.job, /보유 코인 감시/); assert.match(JOBS.WATCH.job, /매도/);
  assert.ok(!JOBS.WATCH.devices.includes('hunt'));
  assert.deepEqual(JOBS.WATCH.devices, ['sellmeet', 'check20', 'yjLearn'], '지훈 장치 그대로 (+ 🎯 v228.111 🧭 유진 손절 같이 복기)');
});

test('🔥 hunt.js: 찾음·뺌 말은 하준(TAPE) · 지훈(WATCH) 말 없음 · 화면 글도 하준', () => {
  const h = read('app/js/hunt.js');
  assert.match(h, /ui\?\.say\?\.\('TAPE', `🔥 .* 급등 찾음/);
  assert.match(h, /ui\?\.say\?\.\('TAPE', `🔥 .* 급등 목록에서 뺌/);
  assert.ok(!/say\?\.\('WATCH'/.test(h), 'hunt.js 에서 지훈이 말하지 않음');
  assert.ok(!/지훈/.test(h.replace(/\/\/.*$/gm, '')), 'hunt.js 화면·말에 지훈 없음 (주석 빼고)');
  assert.match(h, /하준이 1분마다 찾음/); assert.match(h, /하준 찾기:/);
});

test('🔧 숫자·시간 그대로 · 다른 곳 글', () => {
  const h = read('app/js/hunt.js');
  assert.match(h, /now - \(this\.huScanAt \|\| 0\) < DP\.scanMs/);
  assert.match(read('app/js/settingsui.js'), /하준이 급등을 찾고 체결로 확인/);
  assert.ok(!/지훈이 급등|지훈이 찾은 급등/.test(read('app/js/settingsui.js') + read('app/js/jobs.js')));
  const rd = read('app/README.md');
  assert.match(rd, /v225\.1 급등 찾기 → 하준/); assert.match(rd, /\*\*하준\*\*이 1분마다 급등을 찾음/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.187';$/m);
});

test('📋 오늘 한 일: 급등 찾은 수는 하준 칸 · 지훈 칸에 없음', () => {
  const j = read('app/js/jobs.js');
  assert.ok(!/찾아 하준에게/.test(j));
  const tape = j.split('\n').find(l => l.includes("if (k === 'TAPE')"));
  assert.match(tape, /🔥 급등 \$\{h\.found \|\| 0\}개 찾음/);
  const w = j.slice(j.indexOf("if (k === 'WATCH') {"), j.indexOf("if (k === 'BEAR')"));
  assert.ok(!/급등/.test(w), '지훈 칸에 급등 없음');
});

test('🔥 v226.5 즉시 회의 말하는 사람: 후보 실시간 급변·체결 강도 = 하준 · 보유 코인 급변만 지훈', async () => {
  const I = await import('../../app/js/instant.js');
  assert.equal(I.imWho({ src: 'rt', held: false }), 'TAPE');
  assert.equal(I.imWho({ src: 'rt', held: true }), 'WATCH');
  assert.equal(I.imWho({ src: 'flow' }), 'TAPE');
  assert.equal(I.imWho({ src: 'upbit' }), 'DIANA');
  assert.equal(I.imWho({ src: 'chart' }), 'SIM');
  assert.equal(I.imWho({ src: '??' }), 'SIM');
  assert.match(read('app/js/instant.js'), /who: imWho\(sig\)/);
});
