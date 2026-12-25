// ☁️ v228 스트림 허브: hi 채움 · 이어 받기 · snap · 같은 기기 · 느린 손님 · hb · ui 거르기 · 키 가리기 · 줄 크기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Hub, STREAM } from '../../server/stream.mjs';
import { redactValues } from '../../server/lib.mjs';
import { clock, KEYS, MASKS } from './harness.mjs';

class Res extends EventEmitter {
  constructor() { super(); this.out = ''; this.code = 0; this.headers = null; this.ended = false; this.writableLength = 0; this.destroyed = false; }
  writeHead(c, h) { this.code = c; this.headers = h; }
  flushHeaders() {}
  write(s) { this.out += s; return true; }
  end(s) { if (s) this.out += s; this.ended = true; }
  destroy() { this.destroyed = true; }
  lines() { return this.out.split('\n').filter(Boolean).map(l => JSON.parse(l)); }
}
const mk = (o = {}) => { const c = clock(); const h = new Hub({ now: c.now, noTimer: true, redact: s => redactValues(s, MASKS), snap: async () => ({ pos: [{ m: 'KRW-XRP', q: 1 }], run: { on: true } }), info: () => ({ mode: { on: true, sid: 's', phase: 'idle' }, ver: 'v' }), ...o }); return { h, c }; };

test('hi: 1KB 넘게 채움 · 첫 연결은 snap (q = 지금 번호) · 머리말 (ndjson · no-store · x-accel-buffering)', async () => {
  const { h } = mk();
  h.push('st', { eq: 1 }); h.push('st', { eq: 2 });
  const r = new Res();
  await h.attach(null, r, { dev: 'ph1' });
  assert.equal(r.code, 200);
  assert.match(r.headers['content-type'], /application\/x-ndjson/);
  assert.equal(r.headers['cache-control'], 'no-store'); assert.equal(r.headers['x-accel-buffering'], 'no');
  const first = r.out.split('\n')[0];
  assert.ok(Buffer.byteLength(first) >= STREAM.padTo, '1KB 채움');
  const L = r.lines();
  assert.equal(L[0].t, 'hi'); assert.equal(L[0].d.replay, false); assert.equal(L[0].d.boot, h.boot); assert.equal(L[0].d.head, 2);
  assert.equal(L[0].q, undefined, 'hi 는 번호 없음');
  assert.equal(L[1].t, 'snap'); assert.equal(L[1].q, 2); assert.equal(L[1].d.pos[0].m, 'KRW-XRP');
  assert.ok(Array.isArray(L[1].d.cnt));
  h.push('trade', { s: 'B', m: 'KRW-XRP' });
  assert.equal(r.lines().at(-1).q, 3);
});

test('이어 받기: 같은 boot · 고리 안 → since 뒤 것만 순서대로 · boot 다름 → snap · 너무 오래됨 → snap', async () => {
  const { h } = mk({ cfg: { ringMax: 5 } });
  for (let i = 0; i < 4; i++) h.push('st', { i });
  const r = new Res(); await h.attach(null, r, { dev: 'a', boot: h.boot, since: '2' });
  const L = r.lines();
  assert.equal(L[0].d.replay, true);
  assert.deepEqual(L.slice(1).map(x => x.q), [3, 4]);
  const r2 = new Res(); await h.attach(null, r2, { dev: 'b', boot: 'deadbeef', since: '2' });
  assert.equal(r2.lines()[1].t, 'snap');
  for (let i = 0; i < 10; i++) h.push('st', { i });
  const r3 = new Res(); await h.attach(null, r3, { dev: 'c', boot: h.boot, since: '3' });
  assert.equal(r3.lines()[0].d.replay, false, '고리에서 빠짐 → snap');
  const r4 = new Res(); await h.attach(null, r4, { dev: 'd', boot: h.boot, since: String(h.head) });
  assert.equal(r4.lines().length, 1, '이미 다 받음 = hi 만');
  const r5 = new Res(); await h.attach(null, r5, { dev: 'e', boot: h.boot, since: String(h.head + 5) });
  assert.equal(r5.lines()[1].t, 'snap', '앞선 번호(서버가 다시 켜짐) = snap');
});

test('snap 을 만드는 동안 온 글은 snap 뒤에 순서대로 · 빠짐·겹침 없음', async () => {
  let release;
  const { h } = mk({ snap: () => new Promise(ok => { release = ok; }) });
  h.push('st', { a: 1 });
  const r = new Res();
  const p = h.attach(null, r, { dev: 'x' });
  h.push('ui', { f: 'say', a: ['안녕'] }); h.push('trade', { s: 'S', m: 'KRW-A' });
  release({ pos: [] });
  await p;
  const L = r.lines();
  assert.deepEqual(L.map(x => x.t), ['hi', 'snap', 'ui', 'trade']);
  assert.equal(L[1].q, 1); assert.deepEqual(L.slice(2).map(x => x.q), [2, 3]);
});

test('같은 기기 → 예전 것 bye dup · 6개 넘으면 가장 오래된 것 · 느린 손님(256KB 밀림) 끊음 · 끌 때 bye stop', async () => {
  const { h, c } = mk();
  const a = new Res(); await h.attach(null, a, { dev: 'ph1' });
  const b = new Res(); await h.attach(null, b, { dev: 'ph1' });
  assert.equal(a.lines().at(-1).t, 'bye'); assert.equal(a.lines().at(-1).d, 'dup'); assert.ok(a.ended);
  assert.equal(h.size, 1);
  const many = [];
  for (let i = 0; i < 6; i++) { c.add(10); const r = new Res(); await h.attach(null, r, { dev: 'd' + i }); many.push(r); }
  assert.equal(h.size, 6); assert.equal(b.lines().at(-1).d, 'dup', '가장 오래된 것');
  many[0].writableLength = 300 * 1024;
  h.push('st', { x: 1 });
  assert.ok(many[0].destroyed); assert.equal(h.size, 5);
  h.close();
  assert.equal(many[1].lines().at(-1).d, 'stop');
  const late = new Res(); await h.attach(null, late, { dev: 'z' });
  assert.equal(late.code, 503);
  const bad = new Res(); await new Hub({ noTimer: true }).attach(null, bad, { dev: '../x' });
  assert.equal(bad.code, 400);
});

test('hb: 5초 조용하면 {t:hb, d:{q:마지막 번호}} · 글이 있으면 안 보냄 · 끊김 감지는 폰 몫', async () => {
  const { h, c } = mk();
  const r = new Res(); await h.attach(null, r, { dev: 'p' });
  h.push('st', { a: 1 });
  c.add(4e3); h.beat();
  assert.equal(r.lines().filter(x => x.t === 'hb').length, 0);
  c.add(1.1e3); h.beat();
  const hb = r.lines().at(-1);
  assert.equal(hb.t, 'hb'); assert.equal(hb.d.q, 1); assert.equal(hb.q, undefined);
  assert.ok(JSON.stringify(hb).length < 60, '작음');
  c.add(5e3); h.beat(); c.add(5e3); h.beat();
  assert.equal(r.lines().filter(x => x.t === 'hb').length, 3);
});

test('페이지 글(ingest): ui 허용 목록만 · result 는 결정만 · render/log 안 보냄 · 모르는 종류 버림 · 키 값 가림 · 큰 줄 → skip · 셈(cnt)', async () => {
  const { h } = mk();
  const r = new Res(); await h.attach(null, r, { dev: 'p' });
  assert.equal(h.ingest(JSON.stringify({ t: 'ui', f: 'render', a: [] })), null);
  assert.equal(h.ingest(JSON.stringify({ t: 'ui', f: 'log', a: ['x'] })), null);
  assert.equal(h.ingest(JSON.stringify({ t: 'mode', d: {} })), null, '모드는 runner 만');
  assert.equal(h.ingest('not json'), null);
  h.ingest(JSON.stringify({ t: 'ui', f: 'say', a: ['BULL', '키 ' + KEYS.bithumbSecret + ' 와 ' + KEYS.claudeKey] }));
  h.ingest(JSON.stringify({ t: 'ui', f: 'result', a: [{ decision: 'BUY', market: 'KRW-XRP', name: 'XRP', need: 70, regime: 'up', calc: { big: 1 }, board: [1, 2, 3] }] }));
  h.ingest(JSON.stringify({ t: 'ui', f: 'consensusAll', a: ['x'.repeat(5000)] }));
  h.ingest(JSON.stringify({ t: 'ui', f: 'say', a: ['y'.repeat(20000)] }));
  h.ingest(JSON.stringify({ t: 'trade', d: { s: 'B', m: 'KRW-XRP', q: 1, px: 900 } }));
  h.ingest(JSON.stringify({ t: 'ui', f: 'meetEnd', a: [] }));
  h.ingest(JSON.stringify({ t: 'alert', d: { k: 'x', x: 'y' } }));
  const L = r.lines().slice(2);
  assert.equal(L[0].t, 'ui'); assert.ok(!JSON.stringify(L[0]).includes(KEYS.bithumbSecret)); assert.ok(!JSON.stringify(L[0]).includes(KEYS.claudeKey));
  assert.deepEqual(L[1].d.a[0], { decision: 'BUY', market: 'KRW-XRP', name: 'XRP', need: 70, regime: 'up' });
  assert.equal(L[2].t, 'skip', 'consensusAll 4KB 넘음');
  assert.ok(Buffer.byteLength(JSON.stringify(L[3])) <= STREAM.lineMax, '긴 글은 자르거나 skip');
  assert.equal(L[4].t, 'trade');
  for (const x of r.out.split('\n').filter(Boolean)) assert.ok(Buffer.byteLength(x) <= STREAM.lineMax);
  const s = await h.snap();
  assert.deepEqual(s.cnt.map(x => x[1]), ['B', 'M', 'A']);
});

test('고리: 20분 넘은 글은 버림 (since 가 그 앞이면 snap)', async () => {
  const { h, c } = mk();
  h.push('st', { a: 1 });
  c.add(21 * 60e3);
  h.push('st', { a: 2 });
  assert.equal(h.ring.length, 1);
  const r = new Res(); await h.attach(null, r, { dev: 'p', boot: h.boot, since: '0' });
  assert.equal(r.lines()[1].t, 'snap');
});
