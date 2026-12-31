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
  assert.ok(blk.indexOf('viewer?.on') > 0 && blk.indexOf('ai0Send(true)') > blk.indexOf('viewer?.on') && src('main.js').includes("viewer.link.cmd('ackAudit', { m: 'KRW-ZZSRST' })") /* 🧹 v228.38 ai0Send 로 보냄 */);
});
test('🧹 직원 AI 비용만 지움 · 적중률은 그대로', () => {
  const j = src('journal.js'); const i = j.indexOf('export function resetCostLog'); const b = j.slice(i, j.indexOf('\n', i));
  assert.match(b, /save\('aicost', \{\}\); save\('aicache', \{\}\)/); assert.doesNotMatch(b, /preds|weightCarry|hodl/);
  const m = src('main.js'); const k = m.indexOf("$('#stats-reset').onclick"); const blk = m.slice(k, k + 1600); assert.ok(blk.includes('J.resetCostLog()') && !blk.includes('resetStatsLog'));
});
test('🧹 v228.34 초기화하면 오늘 AI 비용도 0 · 💰 계좌 요약 서버→폰', async () => {
  const s = src('srvhost.js'); assert.match(s, /J\.resetCostLog\(\); try \{ if \(engine\.st\?\.day\) \{ (?:engine\.st\.day\.aiTrue = aiTrueOf\(engine\.st\.day\); )?engine\.st\.day\.aiKRW = 0/);
  const m = src('main.js'); assert.match(m, /engine\.st\.day\.aiKRW = 0; engine\.save\?\.\(\); \} viewer\?\.resetDayAi\?\.\(\)/);
  const { acctOut } = await import('../../app/js/srvhost.js');
  assert.deepEqual(acctOut({ at: 5, krw: 1000.4, coin: 2000, total: 3000.4, n: 2, est: true }), { at: 5, krw: 1000, coin: 2000, total: 3000, n: 2, est: 1 });
  assert.equal(acctOut(null), null); assert.equal(acctOut({ at: 0, krw: 1, total: 1 }), null);
  const v = src('viewer.js'); assert.match(v, /if \(M\.acct && \+M\.acct\.at > 0/);
});
test('🧹 v228.38 옛 서버면 오늘 AI 비용 초기화를 다시 보냄', () => {
  const s = src('srvhost.js'); assert.match(s, /run: \{ sr: 1, ai0: Math\.round/);
  const m = src('main.js'); assert.match(m, /const AI0_KEY = 'pt\.ai0Want'/); assert.match(m, /'ai0' in r/); assert.match(m, /setInterval\(\(\) => \{ try \{ ai0Send\(false\)/); assert.match(m, /w\.n >= 40/);
});
