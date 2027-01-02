// 🎖 v228.283 서버 저장소 더 기다림 · 빨리 다시 열기 · 기록을 못 읽은 동안 직급 그대로 · "null%" 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), J = await import('../../app/js/journal.js');
const { Engine } = await import('../../app/js/engine.js'), { lvInstall } = await import('../../app/js/lvhold.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
lvInstall(Engine); lvInstall(Engine);
const run = () => { const say = []; Engine.prototype.checkPromotions.call({ ui: { say: (w, t) => say.push(`${w} ${t}`), fx() {} } }); return say; };
const lv = () => S.load('levels', {});
const preds = (n, hits) => Array.from({ length: n }, (_, i) => ({ src: 'NOVA', at: new Date(1.79e12 + i * 6e4).toISOString(), market: 'KRW-A', horizonH: 4, hit: i < hits }));

test('🎖 큰 저장소를 못 연 동안·예측 기록이 깨진 동안: 말 없음 · 저장된 직급 그대로', () => {
  S.save('levels', { NOVA: { lv: 3 }, DIANA: { lv: 2 } });
  S.storeIssue.bigHold = 'ls'; assert.deepEqual(run(), []); assert.equal(lv().NOVA.lv, 3);
  S.storeIssue.bigHold = ''; S.storeIssue.bad.preds = { at: 1, why: 'x' }; assert.deepEqual(run(), []); assert.equal(lv().DIANA.lv, 2);
  delete S.storeIssue.bad.preds;
});
test('🎖 정말 채점 0건이면 조용히 맞춤 (null% 없음) · 채점이 있으면 예전처럼 말함', () => {
  assert.deepEqual(run(), []); assert.equal(lv().NOVA.lv, 1);
  S.save('preds', preds(20, 12)); const up = run(); assert.equal(up.length, 1); assert.match(up[0], /^NOVA .*승진.*60%/);
  S.save('preds', preds(20, 2)); const dn = run(); assert.equal(dn.length, 1); assert.match(dn[0], /내려갔습니다.*10%/);
  assert.equal(J.levels().NOVA.hit, 10);
});
test('💽 서버는 20초 · 폰은 4초 기다림 · 못 열면 5초 뒤부터 다시', async () => {
  assert.deepEqual([S.BIG.timeoutMs, S.BIG.srvTimeoutMs, S.BIG.bootRetryMs], [4000, 20e3, 5e3]);
  const slow = { open: () => ({}) }, go = async srv => { S._resetBig(); if (srv) mem.set('pt.srvHost', '1'); else mem.delete('pt.srvHost'); S.BIG.timeoutMs = 20; S.BIG.srvTimeoutMs = 120; const t = Date.now(); await S.ready({ factory: slow, nav: null }); return Date.now() - t; };
  const phone = await go(false), srv = await go(true); assert.ok(phone < 100 && srv >= 110, `${phone} ${srv}`);
  S.BIG.timeoutMs = 4000; S.BIG.srvTimeoutMs = 20e3; mem.delete('pt.srvHost'); S._resetBig();
  const H = await import('../../app/js/srvhost.js'); assert.equal(H.SRV_HOST_KEY, 'pt.srvHost');
});
test('🔌 켜기 전에 붙음 · SW · 테마 글자', () => {
  const m = read('app/js/main.js'); assert.ok(m.indexOf('lvInstall(Engine)') > 0 && m.indexOf('lvInstall(Engine)') < m.indexOf('new Engine('));
  assert.match(read('app/sw.js'), /'js\/lvhold\.js'/);
  const c = read('app/floor.css'); assert.match(c, /running\{[^}]*white-space:nowrap/); assert.match(c, /body::before\{[^}]*safe-area-inset-top/);
});
