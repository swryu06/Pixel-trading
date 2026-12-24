// v226.8: 📐 회의 후보는 점수 순 그대로 (자리 기대로 안 바꾸고 안 거름 · 자리는 붙여 둠)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const U = await import('../../app/js/setups.js');
const read = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('높은 점수 코인은 자리 없음·기대 낮음이어도 후보 · 순서 = 점수 순 · 자리 붙어 있음', () => {
  const s = (m, su, o = {}) => ({ market: m, name: m, sim: {}, ...(su ? { su } : {}), ...o });
  const hi = s('HI', { id: null, ev: null }), low = s('LOW', { id: 'pb', ev: -0.3, stopPx: 9 }), none = s('NONE'), good = s('GOOD', { id: 'bo', ev: 0.9 }), fav = s('FAV', { id: null }, { fav: true });
  const old = [hi, low, none, good];
  const got = U.suPick([good, fav, ...old], old, 3, 0.15);
  assert.deepEqual(got.map(x => x.market), ['HI', 'LOW', 'NONE', 'GOOD', 'FAV'], '점수 순 그대로 · 기대 높은 자리라고 앞으로 안 감 · 고른 코인은 뒤에 붙임 (늘 회의)');
  assert.deepEqual(got.map(x => x.suWhy), ['score', 'score', 'score', 'setup', 'keep']);
  assert.equal(got[1].su.ev, -0.3); assert.equal(got[1].su.stopPx, 9, '자리 그대로 붙음 (점수 suPart·토론 바닥용)');
  assert.equal(got[0], hi, '같은 객체');
  assert.deepEqual(U.suPick([], [], 5), []);
});

test('연결: market.js 후보 줄 · 뺌 줄 없음 · 🛑 손절 먼 줄 · v203 · 차트 목록 · README', () => {
  const mk = read('app/js/market.js');
  assert.doesNotMatch(mk, /차트 자리가 없거나 기대 수익이 비용보다 작아 후보에서 뺌/);
  assert.match(mk, /🛑 손절이 너무 멀어 안 삼/);
  assert.match(mk, /picks\.filter\(p => !\(p\.thin \|\| p\.listing\) \|\| \(suGo && suWorth\(p\.su, ev\)\)\)/, 'v203 그대로');
  assert.match(mk, /const suList = scalp && suOn\(cfg\) \? scored\.filter\(s => s\.su\?\.id\)\.map\(s => \(\{ market: s\.market, ev: s\.su\.ev \}\)\) : \[\];/);
  assert.match(mk, /'점수 순'/);
  assert.match(read('app/js/agents.js'), /suFloor/, '토론 바닥 그대로');
  assert.match(read('app/README.md'), /v226\.8: 회의 후보도 자리 기대 순으로 안 거름/);
});
