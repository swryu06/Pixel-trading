// 🧹 v228.284 새 회의에서 할 일이 없어진 직원(헌재·다인·서진)은 사무실·직원 카드에서 뺌 · 예전 회의면 다시 나옴
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { Office } = await import('../../app/js/office.js'), C = await import('../../app/js/crewnow.js'), S = await import('../../app/js/store.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('🧹 새 회의면 둘 (헌재 · v228.294 다인) · 예전 회의면 없음 · 둘 다 지금 매수 회의 줄이 아니거나 리스크 말 없음', () => {
  const on = { ...S.DEFAULT_SETTINGS }; assert.deepEqual([...C.goneOf(on)], ['LEVI', 'INSP']); assert.deepEqual(C.goneOf({ ...on, meetOne: 'off' }), []); assert.deepEqual(C.goneOf(null), []);
  const mo = read('app/js/meetone.js'); for (const k of C.MO_GONE) assert.doesNotMatch(mo, new RegExp(`say\\??\\.?\\('${k}'`), k);
  for (const k of ['AGGR', 'NEUT', 'CONS', 'BGRD', 'BULL', 'BEAR']) assert.match(mo, new RegExp(`'${k}'`), k);
  assert.match(read('app/js/hunt.js'), /say\?\.\('TAPE'/, '하준은 급등 사냥으로 남음');
});
test('🧹 사무실: 사람·말풍선만 빠짐 · 같은 목록이면 다시 안 그림 · 빈 목록이면 돌아옴', () => {
  const o = Object.create(Office.prototype), rm = []; const seats = { LEVI: [1, 1], INSP: [2, 2], NEUT: [3, 3], ACE: [4, 4] };
  Object.assign(o, { L: { seats, meet: {}, desk: {} }, people: {}, bubbles: { LEVI: { remove: () => rm.push('LEVI') } }, zo: true, t: 0 });
  for (const k of Object.keys(seats)) o.addPerson(k);
  assert.equal(o.setGone(C.MO_GONE), true); assert.deepEqual(Object.keys(o.people), ['NEUT', 'ACE']); assert.deepEqual(rm, ['LEVI']);
  assert.equal(o.setGone([...C.MO_GONE]), false); o.say('LEVI', 'x'); assert.deepEqual(['ZEN', 'BLITZ', 'INSP', 'ACE'].map(k => o.who(k)), ['BGRD', 'BGRD', 'BGRD', 'ACE'], '다인 몫은 도윤 자리');
  assert.equal(o.setGone([]), true); assert.equal(o.who('BLITZ'), 'INSP'); assert.deepEqual(Object.keys(o.people).sort(), ['ACE', 'INSP', 'LEVI', 'NEUT']);
});
