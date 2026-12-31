// 🔧 v228 3회차: pt-srv-stop 은 확인 → 새 매수 멈춤 → 다시 확인 → 끔 (사이에 사진 코인이 있으면 되돌리고 거절) · hold 는 서버 안에서만
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const J = { 'content-type': 'application/json' };
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

// 진짜 제어 API(handle) 를 그대로 쓰는 가짜 runner: 첫 /status 는 빈 · 그 뒤로는 st.after
async function runner({ after, holdRes = { ok: true, idle: true } }) {
  const st = { n: 0, seen: [], holds: [] };
  const page = { status: () => (st.n++ === 0 ? { ok: true, positions: [], intents: 0 } : after), idle: () => true, cmd: async () => ({ ok: true }) };
  const ctx = { bridge: { status: async () => page.status() }, up: () => 1, token: 'T'.repeat(32), keys: async () => '', hold: async on => { st.holds.push(on); return holdRes; } };
  const srv = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    st.seen.push(`${req.method} ${req.url}`);
    const r = await L.handle({ method: req.method, path: req.url, body, headers: req.headers }, ctx);
    res.writeHead(r.code, { 'content-type': 'application/json' }); res.end(JSON.stringify(r.json));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  st.url = `http://127.0.0.1:${srv.address().port}`; st.close = () => srv.close();
  return st;
}
function env(R) {
  const D = mkdtempSync(path.join(tmpdir(), 'r3s-'));
  const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
  const log = path.join(D, 'sc.log'), fake = path.join(D, 'systemctl'); writeFileSync(fake, `#!/bin/sh\necho "$@" >> ${log}\n`, { mode: 0o755 });
  const tok = path.join(D, 'tok'); writeFileSync(tok, 'T'.repeat(32));
  return { e: { PT_FLAG_DIR: fd, PT_SRV_URL: R.url, PT_TOKEN_FILE: tok, PT_SYSTEMCTL: fake }, calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []) };
}

test('3회차: pt-srv-stop · 확인 뒤 사진 코인 → 새 매수 되돌리고 거절 (서버 안 끔)', async () => {
  const R = await runner({ after: { ok: true, positions: [{ m: 'KRW-X' }], intents: 0 } });
  try {
    const { e, calls } = env(R);
    const r = await runA('relay/pt-srv-stop', [], e);
    assert.equal(r.code, 1, r.out); assert.deepEqual(calls(), [], '안 끔');
    assert.deepEqual(R.seen, ['GET /status', 'POST /cmd', 'GET /status', 'POST /cmd']);
    assert.deepEqual(R.holds, [true, false], '새 매수 멈춤 → 되돌림');
    assert.match(r.out, /다시 보니 보유 1개/);
  } finally { R.close(); }
});

test('3회차: pt-srv-stop · 멈춘 뒤 다시 봐도 0 · 0 → 끔 (되돌리지 않음) · 주문이 안 끝나면(idle false) 거절', async () => {
  let R = await runner({ after: { ok: true, positions: [], intents: 0 } });
  try {
    const { e, calls } = env(R);
    const r = await runA('relay/pt-srv-stop', [], e);
    assert.equal(r.code, 0, r.out); assert.deepEqual(calls(), ['stop pt-srv']); assert.deepEqual(R.holds, [true]);
  } finally { R.close(); }
  R = await runner({ after: { ok: true, positions: [], intents: 0 }, holdRes: { ok: true, idle: false } });
  try {
    const { e, calls } = env(R);
    const r = await runA('relay/pt-srv-stop', [], e);
    assert.equal(r.code, 1, r.out); assert.deepEqual(calls(), []); assert.deepEqual(R.holds, [true, false]);
  } finally { R.close(); }
});

test('3회차: hold 는 서버 안에서만 (Caddy 거친 요청 거절) · on 은 참일 때만', async () => {
  const holds = [];
  const ctx = { bridge: { status: async () => ({}) }, token: 'T'.repeat(32), keys: async () => '', hold: async on => { holds.push(on); return { ok: true, idle: true, msg: 'x' }; } };
  const ok = { 'x-pt-srv': 'T'.repeat(32), ...J };
  const via = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"hold","arg":{"on":true}}', headers: { ...ok, 'x-forwarded-for': '1.2.3.4', via: '1.1 Caddy' } }, ctx);
  assert.equal(via.code, 403); assert.deepEqual(holds, []);
  const r = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"hold","arg":{"on":"yes"}}', headers: ok }, ctx);
  assert.deepEqual(r.json, { ok: true, idle: true, msg: 'x' }); assert.deepEqual(holds, [false]);
  assert.ok(!L.CMDS.has('hold') && L.LOCAL_CMDS.has('hold'), '폰 명령에는 없음');
});

test('3회차: runner 끌 때 보유 수는 주문이 끝난 뒤에 셈 · 보유가 있으면 손절 공백 알림', () => {
  const r = read('server/runner.mjs');
  const s = r.slice(r.indexOf('const stop = async'), r.indexOf("process.on('SIGTERM'"));
  assert.ok(s.indexOf('bridge.drain(12e3)') < s.indexOf('bridge.status()'), '드레인 뒤에 셈');
  assert.match(s, /손절·목표를 아무도 안 봐요 \(sudo systemctl start pt-srv/);
  assert.match(r, /async function hold\(on\)/); assert.match(r, /keys, hold,/);
});
