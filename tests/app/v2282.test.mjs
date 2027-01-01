// 📱 v228.2 좁은 폰 화면: 머리 줄 제목이 안 덮임 · ☁️ 칩은 짧게 · 상태 카드 긴 코인 이름 · 서버 모드면 아래 줄은 viewer 가 씀
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
test('📱 머리 줄 · 상태 카드 CSS · 짧은 ☁️ 칩 · 서버 모드 아래 줄', () => {
  const css = read('app/style.css');
  assert.match(css, /\.bname\{flex:none\}/);
  assert.match(css, /\.brand:has\(#srv-chip:not\(\.hide\)\) #ver\{display:none\}/);
  assert.match(css, /\.st-h b\{flex:0 1 auto;min-width:0;max-width:62%;overflow:hidden;text-overflow:ellipsis\}/);
  const v = read('app/js/viewer.js');
  assert.match(v, /const sh = String\(c\.t\)\.split\(' · '\)\[0\]/);
  assert.match(v, /chip\.title = c\.t \+/);
  assert.equal('☁️ 정상 · 0.2초 · 1초 전'.split(' · ')[0], '☁️ 정상');
  assert.match(read('app/js/main.js'), /if \(!S\.srvView\(\)\) \$\('#bar-msg'\)\.textContent = roW \?/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.245';$/m);
});
