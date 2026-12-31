// v228.27: 🧪 싼 모델 그림자 비용 줄이 서버 모드에서 '기타'에 섞이지 않음 (awPack/acPack ASCII 키 'CSHADOW')
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const AC = await import('../../app/js/acsum.js');
const { CS } = await import('../../app/js/cheapsh.js');
const D = '2026-12-26';

test('CSH.ko 는 cheapsh CS.costWho 와 같음', () => {
  assert.equal(AC.CSH.ko, CS.costWho);
});

test('awPack → awUnpack: 싼 모델 그림자 줄 이름 유지 · 기타와 따로', () => {
  const p = AC.awPack([['NOVA', 100], [CS.costWho, 30], ['기타', 5]], [['NOVA', 500], [CS.costWho, 90], ['기타', 20]], D, 135);
  assert.deepEqual(p.k, [['NOVA', 100, 500], ['CSHADOW', 30, 90], ['ETC', 5, 20]]);
  assert.ok(!JSON.stringify(p).includes('🧪'));
  const u = AC.awUnpack(p);
  assert.equal(u.today[CS.costWho], 30);
  assert.equal(u.today['기타'], 5);
  assert.deepEqual(u.rows.find(r => r[0] === CS.costWho), [CS.costWho, 90]);
  const only = AC.awUnpack(AC.awPack([[CS.costWho, 30]], [[CS.costWho, 90]], D, 30));
  assert.deepEqual(Object.keys(only.today), [CS.costWho]);
});

test('acPack → acUnpack: 캐시 요약도 싼 모델 그림자 줄 유지', () => {
  const c = { n: 5, days: 2, pct: 40, read: 1, wr: 0 };
  const p = AC.acPack({ [CS.costWho]: c, NOVA: c }, { [CS.costWho]: { n: 1, pct: 50, sv: 3 } }, D);
  assert.ok(p.w.CSHADOW);
  const u = AC.acUnpack(p);
  assert.equal(u.cache[CS.costWho].n, 5);
  assert.equal(u.cacheT[CS.costWho].sv, 3);
});
