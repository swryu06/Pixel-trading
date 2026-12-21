// 🔧 v176·v177·v178 합치기 검사: 📋 판 '🗣 복기 교훈' 줄은 근거 부족(l.thin) 교훈을 켜짐으로 안 셈 (지시문에서 쉬는 것과 같게)
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/levers.js');
const T = await import('../../app/js/talk.js');

const lesson = (effect, extra = {}) => ({ id: 'T' + effect, at: 1, rule: { effect }, st: 'proven', pAt: 2, pf: { n: 80, days: 10, diff: effect === 'worse' ? -0.5 : 0.5, t: 3, crit: 2 }, ...extra });
const row = (k, cfg) => L.leverRows(cfg).find(r => r.key === k);

test('근거 부족인 증명 교훈은 📋 판에서 켜짐 아님 · 다시 차면 켜짐', () => {
  const cfg = { reviewTalkCap: 300 }, thin = { at: 3, why: '날짜 부족', n: 10, days: 3 };
  S.save(T.TALK_KEY, { since: 0, lessons: [lesson('better', { thin }), lesson('worse', { thin })], day: '', n: 0, krw: 0, done: [], log: [], chk: 0 });
  assert.equal(T.proven().length, 0);
  for (const k of ['talkUp', 'talkDown']) { const r = row(k, cfg); assert.equal(r.on, false, k); assert.notEqual(r.state, 'open', k); }
  S.save(T.TALK_KEY, { since: 0, lessons: [lesson('better'), lesson('worse')], day: '', n: 0, krw: 0, done: [], log: [], chk: 0 });
  assert.equal(T.proven().length, 2);
  for (const k of ['talkUp', 'talkDown']) { const r = row(k, cfg); assert.equal(r.on, true, k); assert.equal(r.state, 'open', k); }
});
