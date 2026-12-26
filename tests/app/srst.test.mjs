// 🧹 v228.33 서버 모드: 폰의 '비용·적중률 기록 초기화'가 서버 기록도 지움 (ackAudit 터널 · 서버 프로그램 안 바꿈)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SR_M } from '../../app/js/srvhost.js';
const src = f => readFileSync(new URL(`../../app/js/${f}`, import.meta.url), 'utf8');
test('🧹 터널 이름은 서버가 받는 코인 이름 꼴 · 서버는 resetStatsLog · 폰은 서버 모드면 터널로 보냄', () => {
  assert.equal(SR_M, 'KRW-ZZSRST'); assert.match(SR_M, /^KRW-[A-Z0-9]{1,20}$/);
  const s = src('srvhost.js'); assert.match(s, /arg\?\.m === SR_M\) \{ try \{ const J = await import\('\.\/journal\.js'\); J\.resetCostLog\(\)/);
  const m = src('main.js'); const i = m.indexOf("$('#stats-reset').onclick"); const blk = m.slice(i, i + 1600);
  assert.ok(blk.indexOf('viewer?.on') > 0 && blk.indexOf("viewer.link.cmd('ackAudit', { m: 'KRW-ZZSRST' })") > blk.indexOf('viewer?.on'));
});
test('🧹 직원 AI 비용만 지움 · 적중률은 그대로', () => {
  const j = src('journal.js'); const i = j.indexOf('export function resetCostLog'); const b = j.slice(i, j.indexOf('\n', i));
  assert.match(b, /save\('aicost', \{\}\); save\('aicache', \{\}\)/); assert.doesNotMatch(b, /preds|weightCarry|hodl/);
  const m = src('main.js'); const k = m.indexOf("$('#stats-reset').onclick"); const blk = m.slice(k, k + 1600); assert.ok(blk.includes('J.resetCostLog()') && !blk.includes('resetStatsLog'));
});
