import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
test('v212.1 급등 알림은 매수가 아님 → 성안 실행 안 띄움 · 새 보유 없으면 실행 단계 안 보임', () => {
  assert.doesNotMatch(read('app/js/engine-watch.js'), /this\.ui\.say\(who, text\); this\.ui\.fx\?\.\('buy'\)/);
  assert.match(read('app/js/engine-watch.js'), /fx\?\.\('surge'\)/);
  assert.match(read('app/js/engine.js'), /바로 확인합니다\.`\); this\.ui\.fx\?\.\('surge'\)/);
  assert.match(read('app/js/main.js'), /kind === 'surge' \? 'buy' : kind/);
  assert.match(read('app/js/floor.js'), /const exe = exe0 && !!nb;/);
  assert.match(read('app/sw.js'), /pt-v226\.10'/);
});
