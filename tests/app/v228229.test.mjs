// 🧑‍⚖️ v228.229 승우 하루 결재 한도 200 (한 번만 옮김)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
mem.set('pt.settings', JSON.stringify({ aceCap: 150, mode: 'live' }));
const S = await import('../../app/js/store.js'), Z = await import('../../app/js/zenoff.js');
const get = () => JSON.parse(mem.get('pt.settings'));

test('저장된 150 → 켤 때 200 · 다른 설정 그대로', () => {
  assert.equal(get().aceCap, 200); assert.equal(get().mode, 'live'); assert.equal(Z.aceCapOf(S.settings()), 200);
  const now = Date.now(); S.save('zoCap', { d: Z.kstDay(now), n: 199 }); assert.ok(Z.capOk(Z.capRead(now, { ...S.settings(), aceNoCap: "off" }), false)); S.save('zoCap', { d: Z.kstDay(now), n: 200 }); assert.ok(!Z.capOk(Z.capRead(now, { ...S.settings(), aceNoCap: "off" }), false));
});
test('그 뒤 고른 값은 그대로 · 예전 백업도 같은 규칙', () => {
  mem.set('pt.settings', JSON.stringify({ aceCap: 90, aceCapV: 1 })); assert.equal(S.aceCap200(), 0); assert.equal(get().aceCap, 90);
  assert.equal(S.DEFAULT_SETTINGS.aceCapV, 1); assert.match(fs.readFileSync(new URL('../../app/js/backup.js', import.meta.url), 'utf8'), /if \(!\(o\.aceCapV >= 1\)\) aceCapFix\(o\)/);
});
