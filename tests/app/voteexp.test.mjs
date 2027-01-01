// 🧪 v228.251 찬성 중복 비교 (기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const V = await import('../../app/js/voteexp.js'), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const t0 = V.VE.from + 36e5, p = (i, parts, xr, o = {}) => ({ src: 'TEAM', at: new Date(t0 + i * 36e5).toISOString(), market: 'KRW-A', total: 3, need: 1.25, price: 1, horizonH: 1, xr, parts, ...o });
test('줄: 붙인 뒤 · 점수와 찬성 3명을 통과 · 결과 나온 것만', () => {
  const g = { DIANA: 1, TAPE: 1, TB: 1, LEVI: 1 }; const R = V.veRows([p(0, g, 1), p(-2, g, 1), p(1, { DIANA: 1, TAPE: 1 }, 1), p(2, g, null), p(3, g, 1, { total: 1 })]); assert.equal(R.length, 1); assert.equal(R[0].y, 1);
});
test('재윤·하준 둘 다 + 면 1표 · 평균 점수만큼 뺌 · 헌재 0점', () => {
  const r = (v, total = 3) => ({ v, total, need: 1.25 }); // SIM NOVA TARO DIANA VIBE LEVI TAPE
  assert.equal(V.veOne(r([0, 0, 1, 1, 0, 0, 1])), false); assert.equal(V.veOne(r([0, 0, 1, 1, 0, 1, 1])), true); assert.equal(V.veOne(r([0, 0, 1, 2, 0, 1, 2])), false); assert.equal(V.veOne(r([0, 0, 1, 1, 1, 0, 0])), true);
  assert.equal(V.veLevi(r([0, 0, 1, 1, 0, 0, 1])), false); assert.equal(V.veLevi(r([0, 0, 1, 1, 0, -1, 1])), true);
});
test('판결: 모자라면 없음 · 뚜렷하면 통과 · 차이 없으면 기각', () => {
  const mk = (n, bad) => Array.from({ length: n }, (_, i) => ({ t: t0 + i * 36e5, y: i % 2 ? bad : 0.1 * ((i % 3) - 1), v: [0, 0, 1, 1, 1, i % 2 ? 0 : 1, 0], total: 3, need: 1 }));
  assert.equal(V.veSum(mk(50, -1)).levi.j, null); assert.equal(V.veSum(mk(120, -1)).levi.j.ok, 1); assert.equal(V.veSum(mk(120, 0)).levi.j.ok, 0);
  const h = V.veHtml(V.veSum(mk(120, -1))); assert.match(h, /✅/); assert.doesNotMatch(h + V.veHtml(V.veSum([])), /undefined|NaN/); assert.match(V.veHtml(V.veSum([])), /모으는 중/);
});
test('기록만: 매매 쪽은 안 부름 · 실험실과 SW 에만 연결', () => {
  for (const f of ['agents', 'engine', 'acesign', 'meetcode']) assert.doesNotMatch(read(`app/js/${f}.js`), /voteexp/); assert.match(read('app/js/zlab.js'), /voteexp\.js/); assert.match(read('app/sw.js'), /js\/voteexp\.js/); assert.doesNotMatch(read('app/js/voteexp.js'), /\bsave\(/);
});
