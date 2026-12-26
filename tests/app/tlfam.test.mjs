// 🟢📐🧹 v228.73 합침: 추세선 돌파 'tl' 도 유진 신호 종류 증명 · 그림자 정리 명부에 deskTl·brkClose·runTl
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const F = await import('../../app/js/deskfam.js');
const P = await import('../../app/js/shprune.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('📐 tl 은 종류 키 · 그림자 줄(f tl)·실전 일지(ai.yk tl) 모두 종류 증명에 들어감', () => {
  assert.equal(F.famKeyOf({ tl: 1 }, 'tl'), 'tl');
  assert.equal(F.famKeyOf('tl'), 'tl');
  assert.equal(F.famKeyOf({ A: 1 }), 'A');
  assert.equal(F.famKo('tl'), '📐 추세선 돌파');
  const now = Date.UTC(2026, 11, 20);
  const rows = [{ m: 'KRW-A', t: now - 1e6, net: 0.5, fill: 1, f: 'tl', sk: 'tl' }];
  const trades = [{ via: 'desk', market: 'KRW-B', pct: 0.4, at: new Date(now - 5e5).toISOString(), openedAt: new Date(now - 6e5).toISOString(), ai: { yk: 'tl' } }];
  const R = F.famRows({ rows, trades, now });
  assert.deepEqual(R.map(r => r.k), ['tl', 'tl']);
});
test('📐 tline: 🟢 아닌 코인도 종류 증명(deskFamOk tl)이면 deskTry 로', () => {
  const s = read('app/js/tline.js');
  assert.match(s, /this\.deskFamOk\?\.\(m, 'tl', now\)/);
  assert.match(s, /if \(!pr\?\.live && !fz\?\.ok\)/);
});
test('🧹 정리 명부: deskTl·brkClose·runTl 끄는 칸 · 터널 번호는 뒤에 · 안전 아님', () => {
  const ids = P.SP_IDS; assert.equal(ids.indexOf('mfeTgt') + 1, ids.indexOf('deskTl'));
  for (const k of ['deskTl', 'brkClose', 'runTl']) { assert.deepEqual(P.SW[k], [k, 'off']); assert.equal(P.NEVER.has(k), false, k); }
  const reg = P.spRegistry({}, Date.now(), []);
  for (const k of ['deskTl', 'brkClose', 'runTl']) assert.ok(reg.some(r => r.key === k), k);
  const rn = P.tlnRows({ runTl: 'shadow' }, Date.now(), { rr: [{ d: 0.2 }, { d: -0.1 }] }).find(r => r.key === 'runTl');
  assert.equal(rn.state, 'shadow'); assert.equal(rn.ev.n, 2); assert.equal(rn.ev.mean, 0.05);
  assert.equal(P.spNever(rn, 'runTl'), false);
});
