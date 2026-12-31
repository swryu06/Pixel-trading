// 🔧 v228 설치 리허설 고침 5: 설치가 '다시 켜기 전 새 매수 멈춤' 직후 끊기면 새 매수가 최대 5분 멈춤 (HOLD_MS 로 저절로 풀림)
//  → 그 사이 pt-srv-status 가 '새 매수 멈춤' 만 보이고 까닭·다음 할 일이 없었음
//  → runner /status 에 holdLeft(남은 초) · pt-srv-status 가 까닭 + 약 N분 뒤 저절로 풀림 + 그대로 두면 됨
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const RSRC = readFileSync(path.join(ROOT, 'server/runner.mjs'), 'utf8');
const cut = (from, to = '\n}\n') => { const i = RSRC.indexOf(from); assert.ok(i >= 0, from); return RSRC.slice(i, RSRC.indexOf(to, i) + to.length); };
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

test('🔧 고침 5: runner hold 는 풀리는 때(holdEnd)를 기억 · 상태 extra 에 holdLeft (타이머가 있을 때만)', async () => {
  const src = cut('const HOLD_MS'); const hSrc = cut('async function hold(on)');
  const timers = [];
  const env = { busy: false, ctl: { m: { phase: 'idle' } }, pageAlive: () => true, log: () => {},
    bridge: { ready: async () => true, drain: async () => true, undrain: async () => {} },
    setTimeout: (fn, ms) => { const t = { fn, ms, unref() {} }; timers.push(t); return t; }, clearTimeout: t => { if (t) t.dead = true; } };
  const H = new Function('env', `let { busy, ctl, pageAlive, bridge, log, setTimeout, clearTimeout } = env; ${src}\n${hSrc}\n return { hold, st: () => ({ holdT, holdEnd }) };`)(env);
  const t0 = Date.now();
  await H.hold(true);
  let s = H.st(); assert.ok(s.holdT); assert.ok(s.holdEnd >= t0 + 5 * 60e3 && s.holdEnd <= Date.now() + 5 * 60e3);
  await H.hold(false); assert.equal(H.st().holdT, null, '되돌리면 타이머 없음 → holdLeft 안 보냄');
  await H.hold(true); timers.at(-1).fn(); await new Promise(r => setImmediate(r));
  assert.equal(H.st().holdT, null, '저절로 풀린 뒤에도 없음');
  // extra 에 들어가는 식
  const ex = RSRC.slice(RSRC.indexOf('extra: () => ({'), RSRC.indexOf('\n', RSRC.indexOf('holdLeft', RSRC.indexOf('extra: () => ({'))));
  assert.match(ex, /holdT && holdEnd > Date\.now\(\) \? \{ holdLeft: Math\.ceil\(\(holdEnd - Date\.now\(\)\) \/ 1e3\) \}/);
});

test('🔧 고침 5: pt-srv-status 새 매수 멈춤 + holdLeft → 설치·pt-srv-stop 이 막은 것 · 약 N분 뒤 저절로 풀림 · 없으면 안 보임', async () => {
  let body = null;
  const S = createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(body)); });
  await new Promise(ok => S.listen(0, '127.0.0.1', ok));
  const D = mkdtempSync(path.join(tmpdir(), 'r5s-'));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
    const fake = path.join(D, 'systemctl'); writeFileSync(fake, '#!/bin/sh\necho active\n', { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: `http://127.0.0.1:${S.address().port}`, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake };
    const base = { ok: true, ver: 'pt-v228', v: 'srv-5.1', up: 60, beatAt: Date.now(), running: true, auto: true, paused: true, tradeMode: 'live', positions: [], mode: { on: true, sid: 'abc', phase: 'idle' } };
    body = { ...base, holdLeft: 250 };
    let r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /새 매수 멈춤 · 실전\/가상 실전/);
    assert.match(r.out, /ℹ 새 매수 멈춤은 설치·pt-srv-stop 이 다시 켜기 전에 막아 둔 거예요 \(끊겼으면 약 5분 뒤 저절로 풀림 · 손절·매도는 계속 · 그대로 두면 돼요\)/);
    body = { ...base, holdLeft: 20 };
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /약 1분 뒤 저절로 풀림/);
    body = { ...base }; // 폰에서 누른 멈춤 등 → 안내 없음
    r = await runA('relay/pt-srv-status', [], env);
    assert.doesNotMatch(r.out, /막아 둔 거예요/);
    body = { ...base, paused: false, holdLeft: 100 };
    r = await runA('relay/pt-srv-status', [], env);
    assert.doesNotMatch(r.out, /막아 둔 거예요/);
  } finally { S.close(); rmSync(D, { recursive: true, force: true }); }
});
