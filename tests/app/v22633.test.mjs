// 🧑‍⚖️ v226.33 승우 하루 결재 한도 40 → 80 (⚙ aceCap · 정수 20~200 · 기본 80 · 이상한 값 → 80)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const Z = await import('../../app/js/zenoff.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('기본 160 (⚙ 없음 · 기본 설정 · 🔓 v228.x A안 2: 80 → 160)', () => {
  mem.clear();
  assert.equal(Z.ZO.cap, 160);
  assert.equal(Z.aceCapOf(undefined), 160); assert.equal(Z.aceCapOf({}), 160);
  assert.equal(Z.capRead(Date.now()).max, 160);
  assert.match(read('app/js/store.js'), /^\s*aceCap: 160,/m);
});

test('⚙ 값 지킴 · 범위 끝값 · 이상한 값 → 160', () => {
  assert.equal(Z.aceCapOf({ aceCap: 30 }), 30);
  assert.equal(Z.aceCapOf({ aceCap: '120' }), 120);
  assert.equal(Z.aceCapOf({ aceCap: 55.6 }), 56);
  assert.equal(Z.aceCapOf({ aceCap: 5 }), 20); assert.equal(Z.aceCapOf({ aceCap: 0 }), 20);
  assert.equal(Z.aceCapOf({ aceCap: 999 }), 200);
  for (const v of ['', null, 'abc', NaN, Infinity, {}]) assert.equal(Z.aceCapOf({ aceCap: v }), 160, String(v));
  assert.equal(Z.capRead(Date.now(), { aceCap: 30 }).max, 30);
});

test('오늘 센 수 그대로 이어서 (저장 모양 { d, n } 그대로)', () => {
  mem.clear();
  const now = Date.now(), d = Z.kstDay(now);
  S.save('zoCap', { d, n: 40 }); // 예전 한도 40 을 다 쓴 날
  assert.deepEqual(Z.capRead(now), { d, n: 40, max: 160 });
  assert.equal(Z.capOk(Z.capRead(now), false), true, '160 이면 더 봄');
  assert.equal(Z.capTake(now), 41);
  assert.deepEqual(S.load('zoCap', null), { d, n: 41 });
  assert.equal(Z.capRead(now + 86400e3).n, 0, '다음 날 0');
});

test('한도 끝에서: 확실 후보만', () => {
  mem.clear();
  const now = Date.now(), d = Z.kstDay(now);
  S.save('zoCap', { d, n: 159 });
  assert.equal(Z.capOk(Z.capRead(now), false), true);
  S.save('zoCap', { d, n: 160 });
  assert.equal(Z.capOk(Z.capRead(now), false), false); assert.equal(Z.capOk(Z.capRead(now), true), true);
  assert.equal(Z.capOk(Z.capRead(now, { aceCap: 180 }), false), true, '⚙ 180 이면 아직 됨');
  S.save('zoCap', { d, n: 30 });
  assert.equal(Z.capOk(Z.capRead(now, { aceCap: 30 }), false), false, '⚙ 30 이면 찼음');
  // 회의는 ⚙ 값으로 읽음 · 성적표도
  assert.equal((read('app/js/agents.js').match(/capRead\(Date\.now\(\), ctx\.cfg\)/g) || []).length, 2);
  assert.match(Z.zoCard([], { aceCap: 30 }, [], now), /오늘 승우 30\/30/);
});

test('⚙ 칸 · 저장/불러오기 · 글에 40번 없음', () => {
  assert.match(read('app/index.html'), /<input name="aceCap" type="number" min="20" max="200" step="1">/);
  assert.match(read('app/js/settingsui.js'), /aceCap: \['crew', '🧑‍⚖️ 승우 하루 결재 한도', '넘으면 다인 확실 후보만 승우에게 · 1번 약 15~20원'\]/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.aceCap\.value = String\(aceCapOf\(c\)\)/); assert.match(m, /c\.aceCap = aceCapOf\(\{ aceCap: f\.elements\.aceCap\.value \}\)/);
  for (const f of ['app/js/jobs.js', 'app/js/settingsui.js', 'app/js/journal.js', 'app/index.html']) assert.doesNotMatch(read(f), /하루 40번|결재 40번/, f);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.182';$/m);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.182'/);
});
