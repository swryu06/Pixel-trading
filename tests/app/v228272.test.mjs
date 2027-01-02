// v228.272 🧹 설정창 정리 · 🐞 접힌 칸 때문에 저장이 말없이 막히던 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), U = await import('../../app/js/settingsui.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), html = read('app/index.html'), src = read('app/js/settingsui.js');
test('⭐ 자주 쓰는 15칸 · 모두 있는 칸 · 나머지는 원래 묶음 그대로', () => {
  assert.equal(U.MAIN.length, 15); assert.equal(new Set(U.MAIN).size, 15); for (const n of U.MAIN) { assert.ok(U.FIELDS[n], n); assert.equal(U.groupIn(n), 'main'); }
  const ids = U.GROUPS.map(g => g.id); for (const n of Object.keys(U.FIELDS)) { assert.ok(ids.includes(U.groupIn(n)), n); if (!U.MAIN.includes(n)) assert.equal(U.groupIn(n), U.FIELDS[n][0]); }
  for (const n of ['capitalKRW', 'maxOpen', 'dailyLossPct', 'maxPositionPct']) assert.ok(U.MAIN.includes(n), n);
  assert.deepEqual(U.ADV, ['base', 'safe', 'crew', 'proof', 'rules']); assert.equal(U.groupIn('없는칸'), 'rules');
});
test('🐞 숫자 칸 기본값은 칸 규칙(최소·최대·단위)에 맞음 → 저장이 안 막힘', () => {
  let n = 0; for (const t of html.match(/<input[^>]*type="number"[^>]*>/g)) {
    const a = k => t.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1], name = a('name'), d = name && U.formDefault(name); if (d == null || d === '') continue; n++;
    const v = +d, mn = a('min'), mx = a('max'), st = a('step') ?? '1'; if (mn != null) assert.ok(v >= +mn, name); if (mx != null) assert.ok(v <= +mx, name);
    if (st !== 'any') { const q = (v - (mn != null ? +mn : 0)) / +st; assert.ok(Math.abs(q - Math.round(q)) < 1e-6, `${name} 기본값 ${v} 단위 ${st}`); }
  } assert.ok(n > 15, '본 칸 ' + n);
});
test('막히면 그 칸을 펴고 이름을 알려 줌 · 찾기는 고급 안까지 · 버튼은 🧪 칸만', () => {
  assert.match(src, /addEventListener\('invalid'/); assert.match(src, /저장 안 됨/); assert.match(src, /adv\.open = hit/); assert.match(src, /groupIn\(n\) === 'proof'/); assert.equal(S.DEFAULT_SETTINGS.maxOpen > 0, true);
});
