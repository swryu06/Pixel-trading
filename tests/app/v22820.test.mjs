// ♻ v228.20 20분 거르기 설정 (기본 끔)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
test('♻ 20분 거르기: 기본 끔 → 엔진이 odNoReuse 를 넘김 · 켜면 예전처럼 재사용', async () => {
  const { DEFAULT_SETTINGS: DEFAULTS } = await import('../../app/js/store.js');
  assert.equal(DEFAULTS.odReuse, false);
  const ag = read('app/js/agents.js');
  assert.match(ag, /rr = ctx\.odNoReuse \|\| ctx\.cfg\?\.odReuse !== true \? null : reuseOf/);
  assert.match(ag, /if \(od && !ctx\.odNoReuse && ctx\.cfg\?\.odReuse === true\) \{/);
  const idx = read('app/index.html');
  assert.match(idx, /<select name="odReuse"><option value="false">끔/);
  const main = read('app/js/main.js');
  assert.match(read("app/README.md"), /v228\.21 ♻ 20분 거르기/);
  assert.match(main, /c\.odReuse = f\.elements\.odReuse\.value === 'true'/);
  assert.match(main, /f\.elements\.odReuse\.value = String\(c\.odReuse === true\)/);
  const U = await import('../../app/js/settingsui.js');
  assert.equal(U.FIELDS.odReuse[0], 'crew');
});
