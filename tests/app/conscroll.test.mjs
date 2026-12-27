// 🖥 v228.140 콘솔: 위 줄 읽는 중엔 새 줄이 와도 보던 줄 자리 유지
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
test('콘솔: 맨 아래일 때만 따라 내려가고, 아니면 보던 줄 자리로 되돌림', () => {
  const f = src.slice(src.indexOf('function renderLog('), src.indexOf('function dw('));
  assert.match(f, /if \(!atBottom\) \{[^\n]*anc = \{ k: el\.dataset\.k/);
  assert.match(f, /if \(atBottom\) box\.scrollTop = box\.scrollHeight;\n\s*else if \(anc\)/);
});
