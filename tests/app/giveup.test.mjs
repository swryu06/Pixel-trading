import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
test('🔧 서버 확인 멈춤: 1분 뒤 그만 기다리기 단추 · 누르면 보기만 끝내고 멈춤 화면', async () => {
  const m = await import('../../app/js/viewer.js');
  assert.equal(m.CHK_GIVEUP_MS, 60e3);
  assert.match(src, /data-vw="giveup"/);
  assert.match(src, /b\.dataset\.vw === 'giveup'\) \{ giveUpCheck\(\)/);
  assert.match(src, /function giveUpCheck\(\) \{\s*if \(!V\.on \|\| !V\.checkOff\) return;[\s\S]{0,300}?markRecs\(o, 'giveup'\);\s*leave\(\); reloadLocal\(\);/); // 🧾 v228.x 나가기 전에 받을 기록 표시
  assert.match(src, /V\.checkOff = true; V\.checkAt = now\(\);/);
});
test('🔧 v228.152 전달 서버 답 없음·예전 버전이어도 ⚙ 서버 모드 상자는 보이고 이유 + 다시 확인', () => {
  const m = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /show = srv5 \|\| on \|\| !!engine\.cfg\.relayIP/);
  assert.match(m, /if \(!srv5 && !on\) \{ \$\('#srv-mode-state'\)\.textContent = SRV_NOVER; try \{ srvReprobe\(\); \}/);
  assert.match(m, /toggle\('hide', on \|\| !!wz \|\| !!hb \|\| !srv5\)/);
});
