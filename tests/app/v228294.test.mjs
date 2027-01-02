// v228.294 ✂ 절반 익절 실전 · 📝 다인 몫은 도윤이
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const R = await import('../../app/js/sellroom.js'), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
test('승우 1차: 절반 익절 판결은 exit_type tp · 강제가 먼저', () => {
  const a = o => R.aceExit({ out: 3, base: 'PARTIAL_SELL', why: '반만', desk: { exit_tag: 'HOLD', force_exit: false }, ...o }); assert.deepEqual([a().action, a().exit_type], ['EXIT', 'tp']); const f = a({ desk: { exit_tag: 'HOLD', force_exit: true, block_reason: 'DAILY_LIMIT' } }); assert.equal(f.exit_type, 'manual'); assert.match(f.reason, /강제/);
});
test('다인 몫은 도윤: 회의 말 · 화면 이름 · 예전 회의면 그대로', () => {
  const m = read('app/js/meetone.js'); assert.doesNotMatch(m, /say\('(INSP|ZEN|BLITZ)'/); assert.match(m, /say\('BGRD', `\$\{name\}: \$\{planSay\(zp\)\}`\)/); assert.match(read('app/js/main.js'), /w === 'INSP' && goneNow\(\)\.includes\('INSP'\) \? 'BGRD' : w/);
});
