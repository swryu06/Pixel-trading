// ⬇ 아래 동작 줄: 화면 맨 아래에 붙은 단단한 줄 (떠서 내용 가리지 않게) · 본문 아래 여백 = 줄 높이 · 글자판 뜨면 숨김
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('⬇ 아래 줄은 맨 아래에 붙음 · 여백 = 줄 높이 · 글자판 뜨면 숨김', () => {
  const css = read('app/style.css'), last = css.slice(css.lastIndexOf('\n.bar{'));
  assert.match(last, /^\n\.bar\{left:0;right:0;bottom:0;max-width:none;margin:0;[^}]*border-radius:0;box-shadow:none/, '마지막 .bar 규칙 = 틈·둥근 모서리·그림자 없음');
  assert.match(last, /calc\(6px \+ env\(safe-area-inset-bottom\)\)/, '아이폰 아래 안전 여백');
  assert.match(last, /body,body\[data-tab\]\{padding-bottom:calc\(var\(--barh/, '본문 아래 여백 = 줄 높이');
  assert.match(last, /body\.kbd \.bar\{display:none\}/);
  const main = read('app/js/main.js');
  assert.match(main, /root\.style\.setProperty\('--barh', h \+ 'px'\)/);
  assert.match(main, /document\.body\.classList\.toggle\('kbd', kbd\)/);
  const html = read('app/index.html'), i = html.indexOf('<footer class="bar">');
  assert.ok(i > html.indexOf('</main>') && html.indexOf('</div>', html.lastIndexOf('<div', i)) < i, '줄은 body 바로 아래 (transform 조상 없음)');
});

test('⬇ iOS 확대로 줄이 가운데에 뜨지 않게: 글자 칸 16px 이상 · 확대 중엔 줄 숨김', () => {
  assert.match(read('app/style.css'), /#settings textarea\{font-size:16px\}/);
  assert.match(read('app/js/main.js'), /\(vv\.scale \|\| 1\) > 1\.05/);
});
