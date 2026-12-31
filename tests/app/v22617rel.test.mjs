// v226.17 묶음 검사: E2E 는 시각(23:00~23:59 KST 진입 금지·청산)에 안 흔들려야 함
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir = new URL('./', import.meta.url);
test('E2E 설정은 noEntryMin 0 · flattenMin 0 (시각 무관)', () => {
  const fs2 = fs.readdirSync(dir).filter(f => /^e2e.*\.cjs$/.test(f));
  let n = 0;
  for (const f of fs2) {
    const s = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const m of s.matchAll(/noEntryMin:\s*(\d+)/g)) { n++; assert.equal(m[1], '0', f + ' noEntryMin'); }
    for (const m of s.matchAll(/flattenMin:\s*(\d+)/g)) assert.equal(m[1], '0', f + ' flattenMin');
  }
  assert.ok(n >= 2, 'e2e.cjs · e2e-hand.cjs 둘 다 시간표 있음');
});
test('v22612 의 "약 0원/일" 확인이 주석에 묻히지 않음', () => {
  const s = fs.readFileSync(new URL('v22612.test.mjs', dir), 'utf8');
  assert.ok(!/\/\/[^\n]*assert\.match\(html, \/약 0원/.test(s));
  assert.match(s, /assert\.match\(html, \/약 0원\\\/일\/\);/);
});
