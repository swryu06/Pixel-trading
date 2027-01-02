// v228.293 💰 회의 매수 15,000원 고정 · 옮기기 한 번 · 증액 잠금 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map([['pt.settings', JSON.stringify({ style: 'scalp', meetKrw: '6000', m6V1: 1, dailyLossPct: 15 })]]);
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const S = await import('../../app/js/store.js'), L = await import('../../app/js/meetline.js'), saved = JSON.parse(mem.get('pt.settings')), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
test('옮기기: 저장된 6,000원 → 15,000원 한 번만 · 다른 칸 그대로 · 나중에 고른 값은 안 건드림', () => {
  assert.deepEqual([saved.meetKrw, saved.m6V1, saved.dailyLossPct], ['15000', 2, 15]); const ls = { v: JSON.stringify({ meetKrw: '6000', m6V1: 2 }), getItem() { return this.v; }, setItem(k, v) { this.v = v; } }; assert.equal(S.m6Migrate(ls), false); assert.match(ls.v, /"6000"/);
  assert.equal(S.DEFAULT_SETTINGS.meetKrw, '15000'); assert.equal(S.DEFAULT_SETTINGS.m6V1, 2);
});
test('금액: 기본 15,000원 · 한 코인 한도·남은 하루 손실·현금 안으로만 · 증액 잠금 그대로', () => {
  assert.equal(L.ML.krw, 15000); const z = (q = {}, o = {}) => L.moSize({ ...S.DEFAULT_SETTINGS, maxPositionPct: 40, riskPerTradePct: 2, ...o }, { equity: 7e5, cash: 1e6, sp: 1.2, ...q }); assert.equal(z(), 15000); assert.ok(z({ cash: 9000 }) < 9000); assert.ok(z({ lossLeft: 50 }) < 6000); assert.equal(z({}, { maxPositionPct: 1 }), 7000); assert.equal(L.moGate({ rows: [], bn: [], bnAt: 0 }).ok, false); assert.match(read('app/js/meetline.js'), /if \(K > ML\.krw && \(sw \|\| !moGate\(\)\.ok\)\) K = ML\.krw/);
});
test('화면 글도 15,000원 · 절반 익절은 기록만', () => { assert.match(read('app/index.html'), /<option value="15000">15,000원 \(기본 · 고정\)/); assert.match(read('app/js/swing.js'), /한 번에 15,000원씩/); assert.doesNotMatch(read('app/js/settingsui.js'), /meetKrw: [^\]]*6,000/); });
