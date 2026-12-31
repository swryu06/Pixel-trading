// 🔧 v228 6회차 고침: (1) 서버 페이지가 죽은 동안 새 폰 연결이 몇 시간 전 보유를 받던 것 · (2) pt-srv-stop 중 Ctrl-C 면 새 매수 멈춤이 안 풀리던 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Hub } from '../../server/stream.mjs';
import { SnapKeep } from '../../server/lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const RSRC = readFileSync(path.join(ROOT, 'server/runner.mjs'), 'utf8');
const cut = (from, to = '\n}\n') => { const i = RSRC.indexOf(from); assert.ok(i >= 0, from); return RSRC.slice(i, RSRC.indexOf(to, i) + to.length); };

test('SnapKeep: 페이지 없을 때 = 마지막 snap + 그 뒤 st (snap 부른 사이 온 st 도 남김)', () => {
  const k = new SnapKeep();
  assert.deepEqual(k.fallback(() => ({ pos: [{ m: 'KRW-M' }] })), { pos: [{ m: 'KRW-M' }], down: 'srv-page' }); // 아무것도 없으면 사본
  k.st({ pos: [{ m: 'KRW-A' }] });
  assert.deepEqual(k.fallback(() => ({ pos: [], run: { on: true } })).pos, [{ m: 'KRW-A' }]); // 사본 위에도 st 가 이김
  const mk = k.mark();
  k.st({ cash: 5 }); // snap 을 기다리는 사이에 온 st
  k.page({ pos: [{ m: 'KRW-OLD' }], run: { on: true }, cash: 1, day: { n: 1 } }, mk);
  let f = k.fallback();
  assert.deepEqual(f.pos, [{ m: 'KRW-OLD' }]); assert.equal(f.cash, 5); assert.equal(f.down, 'srv-page');
  k.st({ pos: [] }); k.st({ pos: [{ m: 'KRW-NEW' }], run: { on: true, kill: true } }); k.st({ eq: 3 });
  f = k.fallback();
  assert.deepEqual(f.pos, [{ m: 'KRW-NEW' }]); assert.equal(f.run.kill, true); assert.equal(f.day.n, 1); assert.equal(f.eq, 3);
  k.page({ pos: [{ m: 'KRW-Z' }] }); // 새 snap 이 오면 그 전 st 는 버림
  assert.deepEqual(k.fallback().pos, [{ m: 'KRW-Z' }]); assert.equal(k.fallback().eq, undefined);
});

test('runner: 페이지가 죽은 동안 새로 붙은 폰의 snap = 지금 보유 (팔린 코인 되살아나지 않음 · 새 보유 빠지지 않음)', async () => {
  assert.match(cut('const hub = new Hub('), /onSt: d => \{ snapKeep\.st\(d\);/);
  const pSrc = RSRC.match(/^const P = p => .*$/m)[0];
  const bSrc = cut('async function buildSnap()');
  let alive = true, pagePos = [{ m: 'KRW-OLD', n: 'OLD', q: 10, e: 1000, s: 950 }];
  const env = { pageAlive: () => alive, bridge: { snap: async () => ({ pos: pagePos, run: { on: true }, down: '' }) }, wait: ms => new Promise(r => setTimeout(r, ms)),
    mirror: { getJSON: () => ({}) }, ctl: { frame: () => ({ on: true, phase: 'idle' }) }, audits: {}, reboot: false, snapKeep: new SnapKeep() };
  const R = new Function('env', `let { pageAlive, bridge, wait, mirror, ctl, audits, reboot, snapKeep } = env; ${pSrc}\n${bSrc}\n return { buildSnap };`)(env);
  const hub = new Hub({ snap: () => R.buildSnap(), onSt: d => env.snapKeep.st(d), noTimer: true });
  const fakeRes = () => { const out = []; return { out, writeHead() {}, write(l) { out.push(l); }, end(l) { if (l) out.push(l); }, on() {} }; };
  await hub.attach(null, fakeRes(), { dev: 'ph1' });
  hub.ingest({ t: 'st', d: { pos: [] } }); hub.ingest({ t: 'trade', d: { s: 'S', m: 'KRW-OLD' } });
  pagePos = [{ m: 'KRW-NEW', n: 'NEW', q: 3, e: 5000, s: 4800 }];
  hub.ingest({ t: 'st', d: { pos: pagePos } }); hub.ingest({ t: 'trade', d: { s: 'B', m: 'KRW-NEW' } });
  alive = false;
  const r2 = fakeRes(); await hub.attach(null, r2, { dev: 'ph1b' });
  const snap = r2.out.map(l => JSON.parse(l)).find(f => f.t === 'snap');
  assert.deepEqual(snap.d.pos.map(p => p.m), ['KRW-NEW']);
  assert.equal(snap.d.down, 'srv-page');
});

test('runner hold: 5분 뒤 저절로 풀림 · 되돌리기가 먼저 처리되면 뒤늦은 멈춤이 다시 막지 않음', async () => {
  const src = cut('const HOLD_MS') ; const hSrc = cut('async function hold(on)');
  const timers = []; const calls = [];
  const env = { busy: false, ctl: { m: { phase: 'idle' } }, pageAlive: () => true, log: () => {},
    bridge: { ready: async () => true, drain: async () => { calls.push('drain'); return true; }, undrain: async () => { calls.push('undrain'); } },
    setTimeout: (fn, ms) => { const t = { fn, ms, unref() {} }; timers.push(t); return t; }, clearTimeout: t => { if (t) t.dead = true; } };
  let gate = null;
  const mk = () => new Function('env', `let { busy, ctl, pageAlive, bridge, log, setTimeout, clearTimeout } = env; ${src}\n${hSrc}\n return { hold };`)(env);
  let H = mk();
  assert.equal((await H.hold(true)).ok, true);
  assert.deepEqual(calls, ['drain']);
  const t = timers.at(-1); assert.equal(t.ms, 5 * 60e3);
  t.fn(); await new Promise(r => setImmediate(r));
  assert.deepEqual(calls, ['drain', 'undrain'], '5분 지나면 저절로 풀림');
  // off 가 오면 타이머 취소 → 나중에 또 풀지 않음
  calls.length = 0; timers.length = 0; H = mk();
  await H.hold(true); const t2 = timers.at(-1); await H.hold(false);
  assert.equal(t2.dead, true); t2.fn(); await new Promise(r => setImmediate(r));
  assert.deepEqual(calls, ['drain', 'undrain']);
  // on 이 ready 를 기다리는 사이 off 가 먼저 끝나면 on 은 막지 않음
  calls.length = 0; H = mk();
  env.bridge.ready = () => new Promise(r => { gate = r; });
  const pOn = H.hold(true);
  env.bridge.ready = async () => true;
  await H.hold(false); gate(true);
  assert.equal((await pOn).ok, false);
  assert.deepEqual(calls, ['undrain']);
  // 다시 열기·모드 바꾸는 중이면 저절로 풀지 않음
  calls.length = 0; timers.length = 0; H = mk();
  await H.hold(true); env.ctl.m.phase = 'flatten'; timers.at(-1).fn(); await new Promise(r => setImmediate(r));
  assert.deepEqual(calls, ['drain']);
});

test('🧰 pt-srv-stop: 새 매수를 멈춘 뒤 Ctrl-C(INT)·TERM 이면 되돌리기(hold false)를 보냄', async () => {
  for (const sig of ['SIGINT', 'SIGTERM']) {
    const cmds = [];
    const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => (b += d)).on('end', () => {
      if (q.url === '/status') return r.end(JSON.stringify({ ok: true, positions: [], intents: 0, mode: { phase: 'idle', on: true } }));
      if (q.url === '/cmd') { cmds.push(JSON.parse(b)); const on = /"on":true/.test(b); return void setTimeout(() => { try { r.end('{"ok":true,"idle":true}'); } catch { /* 끊김 */ } }, on ? 3000 : 0); }
      r.end('{}');
    }); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    try {
      const D = mkdtempSync(path.join(tmpdir(), 'ps6-')); const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
      const sc = path.join(D, 'systemctl'); writeFileSync(sc, '#!/bin/sh\necho "$@" >> ' + path.join(D, 'sc.log') + '\n', { mode: 0o755 });
      const p = spawn('sh', [path.join(ROOT, 'relay/pt-srv-stop')], { detached: true, stdio: ['ignore', 'pipe', 'pipe'],
        env: { PATH: process.env.PATH, PT_NOROOT: '1', PT_FLAG_DIR: fd, PT_SRV_URL: `http://127.0.0.1:${srv.address().port}`, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: sc } });
      let out = ''; p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d));
      const done = new Promise(r => p.on('exit', (c, s) => r({ c, s })));
      for (let i = 0; i < 100 && !cmds.length; i++) await new Promise(r => setTimeout(r, 30));
      await new Promise(r => setTimeout(r, 200));
      process.kill(-p.pid, sig); // 터미널 Ctrl-C 처럼 무리 전체에
      const ex = await done;
      for (let i = 0; i < 50 && cmds.length < 2; i++) await new Promise(r => setTimeout(r, 30));
      assert.deepEqual(cmds.map(c => c.arg.on), [true, false], sig + ' ' + out);
      assert.equal(ex.c, 130, out);
      let sclog = ''; try { sclog = readFileSync(path.join(D, 'sc.log'), 'utf8'); } catch { /* 없음 = 안 끔 */ }
      assert.equal(sclog, '', '끄기는 안 함');
    } finally { srv.closeAllConnections?.(); srv.close(); }
  }
});
