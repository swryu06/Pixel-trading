// 📶 v228.50 기록 받기 한도 (⚙ vdCap · 0 = 무제한)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeViewData, VD } from '../../app/js/viewdata.js';
const rd = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const mk = (cap, d) => makeViewData({ link: { post: async () => ({ ok: false }) }, S: {}, du: { get: () => ({ today: { d } }) }, capMB: () => cap, hidden: () => false });
test('📶 한도: 0 = 무제한 · 숫자 MB · 없으면 25MB', async () => {
  const big = 30 * 1024 * 1024;
  for (const [cap, skip] of [[0, false], [100, false], [25, true], [null, true], [undefined, true], ['', true]]) {
    const vd = mk(cap, big); vd.start?.();
    const r = await vd.pull('poll').catch(() => ({}));
    assert.equal(r?.skip === 'cap', skip, `cap ${cap}`);
    vd.stop?.();
  }
  assert.equal(VD.dayCap, 25 * 1024 * 1024);
});
test('📶 설정 네 곳', () => {
  assert.match(rd('js/store.js'), /vdCap: 0,/);
  assert.match(rd('js/settingsui.js'), /vdCap: \['conn'/);
  assert.match(rd('index.html'), /name="vdCap"><option value="0">무제한/);
  const m = rd('js/main.js'); assert.match(m, /f\.elements\.vdCap\.value = /); assert.match(m, /c\.vdCap = /);
  assert.match(rd('js/viewer.js'), /capMB: \(\) => cfg\(\)\.vdCap/);
});
