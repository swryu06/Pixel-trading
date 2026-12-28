import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
test('🔧 서버 확인 멈춤: 1분 뒤 그만 기다리기 단추 · 누르면 보기만 끝내고 멈춤 화면', async () => {
  const m = await import('../../app/js/viewer.js');
  assert.equal(m.CHK_GIVEUP_MS, 60e3);
  assert.match(src, /data-vw="giveup"/);
  assert.match(src, /b\.dataset\.vw === 'giveup'\) \{ giveUpCheck\(\)/);
  assert.match(src, /function giveUpCheck\(\) \{\s*if \(!V\.on \|\| !V\.checkOff\) return;\s*leave\(\); reloadLocal\(\);/);
  assert.match(src, /V\.checkOff = true; V\.checkAt = now\(\);/);
});
