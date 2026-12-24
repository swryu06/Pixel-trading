// 🔁 v227 반복 검사 14회차: pt-srv-stop 이 (1) 폰이 아직 받아 넣는 중 (2) 펜스 꺼짐 + 서버 앱 실전 보유 (3) 결과 모르는 주문 (4) ? 가 파일 이름으로 바뀜 일 때 끄지 않음
//  · 서버 토큰(X-PT-Srv)은 curl 명령줄(argv)에 안 보임 · /status 에 lease.ready
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, chmodSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const read = f => readFileSync(path.join(ROOT, f), 'utf8');

function rig() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptstop14-')), bin = path.join(d, 'bin'), cwd = path.join(d, 'cwd'); mkdirSync(bin); mkdirSync(cwd);
  const sh = (n, body) => { writeFileSync(path.join(bin, n), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, n), 0o755); };
  sh('id', 'echo 0');
  sh('curl', `echo "$*" >> "${d}/curl.args"; cat > "${d}/curl.stdin"; [ -s "${d}/rc" ] && exit $(cat "${d}/rc"); [ -s "${d}/status" ] || exit 7\ncat "${d}/status"`);
  sh('systemctl', `echo "SYSTEMCTL $*"`);
  sh('sleep', 'exit 0');
  const run = (args, { status = null, lease = null, ready = null, fence = true, rc = null, files = [] } = {}) => {
    for (const f of ['status', 'lease.json', 'ready.json', 'fence-on', 'rc', 'curl.args', 'curl.stdin']) rmSync(path.join(d, f), { force: true });
    rmSync(cwd, { recursive: true, force: true }); mkdirSync(cwd); for (const f of files) writeFileSync(path.join(cwd, f), '');
    if (status) writeFileSync(path.join(d, 'status'), JSON.stringify(status));
    if (lease) writeFileSync(path.join(d, 'lease.json'), JSON.stringify(lease));
    if (ready != null) writeFileSync(path.join(d, 'ready.json'), JSON.stringify({ epoch: ready }));
    if (fence) writeFileSync(path.join(d, 'fence-on'), '');
    if (rc != null) writeFileSync(path.join(d, 'rc'), String(rc));
    const r = spawnSync('sh', [path.join(ROOT, 'relay/pt-srv-stop'), ...args], { cwd, env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, PT_FENCE_FLAG: path.join(d, 'fence-on'), PT_LEASE_FILE: path.join(d, 'lease.json') }, encoding: 'utf8' });
    const rd = f => { try { return readFileSync(path.join(d, f), 'utf8'); } catch { return ''; } };
    return { code: r.status, out: r.stdout + r.stderr, args: rd('curl.args'), stdin: rd('curl.stdin') };
  };
  return { run, done: () => rmSync(d, { recursive: true, force: true }) };
}
const st = (holder, policy, { n = 1, ready = true, intents = 0, ok = true, running = true, mode = 'live' } = {}) => ({ ok, running, mode, positions: Array(n).fill({}), intents, lease: { holder, policy, epoch: 3, phase: 'held', on: true, ready } });

test('🔁 14: 폰이 주인(off)이지만 아직 받아 넣는 중(ready false) → 안 끔 · 받아 넣은 뒤에만 끔 (lease.json 은 ready.json 으로)', () => {
  const R = rig();
  try {
    let r = R.run([], { status: st('phone', 'off', { ready: false }) });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /이어받는 중/);
    r = R.run(['--reboot'], { status: st('phone', 'off', { ready: false }) });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = R.run([], { status: st('phone', 'off') }); assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL stop pt-srv/);
    // ready 칸이 없는 옛 응답도 끄지 않음
    const old = st('phone', 'off'); delete old.lease.ready;
    r = R.run([], { status: old }); assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    // 서버 프로그램이 답 없음 → lease.json + ready.json
    r = R.run([], { lease: { holder: 'phone', policy: 'off', epoch: 4 } }); assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = R.run([], { lease: { holder: 'phone', policy: 'off', epoch: 4 }, ready: 3 }); assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = R.run([], { lease: { holder: 'phone', policy: 'off', epoch: 4 }, ready: 4 }); assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL stop/);
  } finally { R.done(); }
});

test('🔁 14: 펜스 꺼짐 · 서버 앱이 실전 매매 중이고 보유가 있으면 안 끔 · 답이 없으면 안 끔 · 아무것도 안 들으면(curl 7) 끔', () => {
  const R = rig();
  try {
    let r = R.run(['--reboot'], { fence: false, status: { ok: true, running: true, mode: 'live', positions: [{ c: 'BTC' }], lease: { holder: 'none', on: false } } });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /보유/);
    r = R.run([], { fence: false, status: { ok: true, running: true, mode: 'live', positions: [{ c: 'BTC' }], lease: { holder: 'none', on: false } } });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = R.run([], { fence: false, status: { ok: false, err: '앱 준비 중', lease: { holder: 'none', on: false } } });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = R.run([], { fence: false, status: { ok: true }, rc: 28 }); assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = R.run([], { fence: false }); assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL stop pt-srv/); // curl 7 (안 돎)
    r = R.run([], { fence: false, status: { ok: true, running: false, mode: 'live', positions: [], lease: { holder: 'none', on: false } } }); assert.equal(r.code, 0, r.out);
    r = R.run([], { fence: false, status: { ok: true, running: true, mode: 'dry', positions: [{}], lease: { holder: 'none', on: false } } }); assert.equal(r.code, 0, r.out);
    r = R.run(['--force'], { fence: false, status: { ok: true, running: true, mode: 'live', positions: [{}] } }); assert.equal(r.code, 0, r.out);
  } finally { R.done(); }
});

test('🔁 14: 주인 없음 · 보유 0 이어도 결과 모르는 주문(intents)이 있으면 안 끔 · ? 가 파일 이름(0)으로 바뀌지 않음', () => {
  const R = rig();
  try {
    let r = R.run([], { status: st('none', 'handoff', { n: 0, intents: 2 }) });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /결과 모르는 주문/);
    r = R.run([], { status: st('none', 'handoff', { n: 0, intents: 0 }) }); assert.equal(r.code, 0, r.out);
    // 앱 답 없음(ok:false) → 보유 ? · 지금 폴더에 '0' 이라는 파일이 있어도
    r = R.run([], { status: { ok: false, err: '앱 준비 중', lease: { holder: 'none', policy: 'handoff', epoch: 5, on: true, ready: false } }, files: ['0', 'x'] });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
  } finally { R.done(); }
});

test('🔁 14: 서버 토큰(X-PT-Srv)은 curl 명령줄에 없음 (표준 입력 -H @-) · 모든 스크립트', () => {
  const R = rig();
  try {
    const r = R.run([], { status: st('phone', 'off') });
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.args, /X-PT-Srv/i); assert.match(r.args, /-H @-/); assert.match(r.stdin, /^X-PT-Srv: /);
  } finally { R.done(); }
  for (const f of ['relay/pt-srv-stop', 'relay/pt-fence', 'relay/pt-srv-status', 'relay/pt-keys', 'relay/srv-install.sh']) {
    for (const [i, l] of read(f).split('\n').entries()) {
      if (/curl /.test(l)) assert.doesNotMatch(l, /-H "X-PT-Srv: \$/, `${f}:${i + 1}`);
      if (/X-PT-Srv: %s/.test(l)) assert.match(l, /printf 'X-PT-Srv: %s\\n' "\$\w+" \| curl [^|]*-H @-/, `${f}:${i + 1}`);
    }
  }
});

test('🔁 14: pt-keys (키 그대로 · 앱 답 없음) 안내가 raw restart 를 권하지 않음', () => {
  assert.doesNotMatch(read('relay/pt-keys'), /echo "[^"\n]*'sudo systemctl restart pt-srv' 로 다시 켜거나/);
  assert.match(read('relay/pt-keys'), /sudo pt-srv-stop --reboot/);
});

test('🔁 14: /status lease.ready = 주인이 받아 넣은 번호와 같음', async () => {
  const mk = readyEp => ({ lease: { holder: 'phone', epoch: 7, policy: 'off', scope: 'full' }, readyEp, summary() { return { holder: 'phone', epoch: 7, phase: 'held' }; }, fenceOn: () => true, beatAt: 0, now: () => 1e6 });
  for (const [ep, want] of [[7, true], [6, false], [-1, false]]) {
    const r = await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': 'T'.repeat(40) } }, { ctl: mk(ep), token: 'T'.repeat(40), values: [], bridge: { status: async () => null }, up: () => 1, leaseAt: () => 0 });
    assert.equal(r.json.lease.ready, want, JSON.stringify(r.json));
  }
});
