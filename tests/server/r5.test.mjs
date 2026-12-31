// 🔧 v228 5회차 고침 (서버 쪽): 보유 중 st 가 계속 가도 eb(엔진 멈춤 초)가 폰에 닿음 · eq 만 바뀐 st 는 백업 안 함
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Hub } from '../../server/stream.mjs';
import * as L from '../../server/lib.mjs';
import { makeLink } from '../../app/js/srvlink.js';
import { sosState } from '../../app/js/sos.js';

async function run({ st, stalledS = 300 }) {
  let T = 1_000_000; const since = T;
  const hub = new Hub({ noTimer: true, now: () => T, hbExtra: () => ({ eb: (T - since) / 1e3 }), snap: async () => ({ pos: [{ m: 'KRW-XRP', q: 50, e: 1000, s: 980 }], run: { on: true } }) });
  let feed; const body = new ReadableStream({ start(c) { feed = c; } });
  let hb = 0;
  const res = { writeHead() {}, on() {}, writableLength: 0, write: l => { if (l.includes('"t":"hb"')) hb++; feed.enqueue(new TextEncoder().encode(l)); } };
  const fetchImpl = async url => (url.includes('/srv/stream') ? { ok: true, status: 200, body } : { ok: true, status: 200, text: async () => '{"ok":true}' });
  const m = new Map(); const ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const link = makeLink({ cfg: () => ({ relayIP: '1.2.3.4', relayKey: 'k' }), fetchImpl, now: () => T, ls, setI: () => 0, setT: () => 0, hidden: () => false });
  link.start(); await new Promise(r => setTimeout(r, 10));
  await hub.attach(null, res, { dev: 'phone' });
  let eq = 1e6;
  for (let ms = 0; ms <= stalledS * 1e3; ms += 250) {
    T += 250;
    if (st) hub.ingest({ t: 'st', d: { eq: ++eq } });
    if (ms % 1000 === 0) hub.beat();
    await new Promise(r => setImmediate(r));
  }
  await new Promise(r => setTimeout(r, 20));
  const s = link.status();
  link.stop?.();
  return { hb, eb: link.L.eb, stalledS: s.stalledS, sos: sosState(s, { phone: true, relay: true }, T, 'off'), q: link.L.q, head: hub.seq };
}

test('5회차: 엔진이 멈췄는데 페이지가 st 를 250ms 마다 보내도 hb(eb) 가 5초마다 감 → 폰 멈춤 🆘 켜짐', async () => {
  const r = await run({ st: true });
  assert.ok(r.hb >= 55, `hb ${r.hb}`);
  assert.ok(r.stalledS >= 120, `stalledS ${r.stalledS}`);
  assert.equal(r.sos, 'arm');
  assert.equal(r.q, r.head, '번호 빠짐 없음 (hb 가 gap 을 만들지 않음)');
  const c = await run({ st: false });
  assert.equal(c.sos, 'arm'); assert.ok(c.stalledS >= 120);
});

test('5회차: eb 없으면 (멈춤 아님) 예전처럼 5초 조용할 때만 hb', () => {
  let T = 0; const hub = new Hub({ noTimer: true, now: () => T, hbExtra: () => ({}) });
  const lines = []; const c = { ready: true, dead: false, res: { write: l => lines.push(l), writableLength: 0 }, lastWrite: 0, sent: 0, bytes: 0 };
  hub.clients.add(c);
  for (let i = 0; i < 80; i++) { T += 250; hub.ingest({ t: 'st', d: { eq: i } }); if (i % 4 === 0) hub.beat(); }
  assert.equal(lines.filter(l => l.includes('"t":"hb"')).length, 0);
  T += 6e3; hub.beat();
  assert.equal(lines.filter(l => l.includes('"t":"hb"')).length, 1);
});

test('5회차: eq 만 바뀐 st 는 백업(durableSoon) 안 함 · 보유·근무 등이 바뀌면 함', () => {
  assert.equal(L.stNeedsDurable({ eq: 1 }), false);
  assert.equal(L.stNeedsDurable({}), false);
  assert.equal(L.stNeedsDurable(null), false);
  assert.equal(L.stNeedsDurable({ pos: [] }), true);
  assert.equal(L.stNeedsDurable({ run: {}, eq: 1 }), true);
  assert.equal(L.stNeedsDurable({ cash: 1 }), true);
  const src = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
  assert.match(src, /onSt: d => \{ (?:snapKeep\.st\(d\); )?if \(stNeedsDurable\(d\)\) durableSoon\(\['state', 'run'\]\); \}/);
});
