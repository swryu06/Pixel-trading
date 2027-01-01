// 🔧 v228.259 다수결 크기: 실전인데 '(그림자)'로 보이던 글
import { test } from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const V = await import('../../app/js/votesize.js'), S = await import('../../app/js/store.js');
const go = (voteSize, v, plan) => V.methods.vsFor.call({ cfg: { voteSize } }, v, 20000, plan);
test('실전이면 크기가 ×1 이어도 (실전) · 그림자 설정만 (그림자) · 쉬는 중은 따로 · 금액 규칙은 그대로', () => {
  S.save(V.VS.stKey, {});
  const a = go('live', { cnK: 3, cnV: 3 }, () => null); assert.match(a.say, /3\/3 찬성 → 크기 ×1 \(×1\.15 못 씀: 한도·위험 줄이기\) \(실전\)$/); assert.equal(a.live, false); assert.equal(a.sz, null);
  const b = go('live', { cnK: 3, cnV: 4 }, k => ({ krw: 20000 * k })); assert.match(b.say, /×1 \(실전\)$/);
  const c = go('live', { cnK: 3, cnV: 3 }, k => ({ krw: Math.round(20000 * k) })); assert.match(c.say, /×1\.15 \(실전\)$/); assert.equal(c.live, true); assert.equal(c.sz.krw, 23000);
  assert.match(go('shadow', { cnK: 3, cnV: 3 }, k => ({ krw: 20000 * k })).say, /\(그림자\)$/); assert.match(go('auto', { cnK: 3, cnV: 3 }, () => null).say, /\(그림자\)$/);
  S.save(V.VS.stKey, { l: { until: Date.now() + 1e6 } }); const d = go('live', { cnK: 3, cnV: 3 }, k => ({ krw: 20000 * k })); assert.match(d.say, /3일 쉼\)$/); assert.equal(d.live, false);
});
