// 🐍 v228.189 파이썬봇 상태 쪽지: 숫자만 · 링크·큰 파일·이상한 글 거절
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, symlinkSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { botRead } from '../../server/lib.mjs';
test('🐍 botRead: 고른 칸만 · 없음/링크/폴더/큼/깨짐', () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'bot-')), f = n => path.join(d, n);
  try {
    writeFileSync(f('a'), JSON.stringify({ at: 5, bad: 0, kr: true, rows: 7, key: 'SECRET', prop: { n: 2, at: 'x' } })); symlinkSync(f('a'), f('l')); writeFileSync(f('b'), 'x'.repeat(5000)); writeFileSync(f('c'), '{'); writeFileSync(f('n'), 'null');
    assert.deepEqual(JSON.parse(botRead(f('a'))), { at: 5, bad: 0, kr: true, rows: 7, newAt: 0, safe: 0, rep: { kr_close: 0, us_close: 0, daily: 0 }, prop: { n: 2, at: 0 } });
    assert.equal(botRead(f('zz')), '{"none":1}'); for (const n of ['l', 'b', 'c', 'n', '.']) assert.equal(botRead(f(n)), '{"err":1}', n);
  } finally { rmSync(d, { recursive: true, force: true }); }
  assert.match(readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8'), /exposeBinding\('__ptBot', src => \(tossCaller\(src\) \? botRead/);
});
