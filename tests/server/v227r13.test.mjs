// 🔁 v227 반복 검사 13회차: 안전한 끄기(pt-srv-stop) · 설치 중 비밀번호가 명령줄(argv)에 안 보임
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, chmodSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const read = f => readFileSync(path.join(ROOT, f), 'utf8');

function rig() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptstop-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  const sh = (n, body) => { writeFileSync(path.join(bin, n), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, n), 0o755); };
  sh('id', 'echo 0');
  sh('curl', `[ -s "${d}/status" ] || exit 7\ncat "${d}/status"`);
  sh('systemctl', `echo "SYSTEMCTL $*"`);
  sh('sleep', 'exit 0');
  const run = (args, { status = null, lease = null, fence = true, ready = null } = {}) => {
    rmSync(path.join(d, 'ready.json'), { force: true }); if (ready != null) writeFileSync(path.join(d, 'ready.json'), JSON.stringify({ epoch: ready }));
    rmSync(path.join(d, 'status'), { force: true }); rmSync(path.join(d, 'lease.json'), { force: true }); rmSync(path.join(d, 'fence-on'), { force: true });
    if (status) writeFileSync(path.join(d, 'status'), JSON.stringify(status));
    if (lease) writeFileSync(path.join(d, 'lease.json'), JSON.stringify(lease));
    if (fence) writeFileSync(path.join(d, 'fence-on'), '');
    const r = spawnSync('sh', [path.join(ROOT, 'relay/pt-srv-stop'), ...args], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, PT_FENCE_FLAG: path.join(d, 'fence-on'), PT_LEASE_FILE: path.join(d, 'lease.json') }, encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  return { run, done: () => rmSync(d, { recursive: true, force: true }) };
}

test('🔁 13: pt-srv-stop · 폰이 주인이고 서버 모드 off 일 때만 끔 (이어 매매면 SSH 로 오는 동안 서버가 다시 넘겨받으므로 거절)', () => {
  const R = rig();
  try {
    const st = (holder, policy, n = 1) => ({ ok: true, positions: Array(n).fill({}), intents: 0, lease: { holder, policy, epoch: 3, phase: 'held', on: true, ready: true } }); // 🔁 14: ready · intents
    let r = R.run([], { status: st('phone', 'off') });
    assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL stop pt-srv/);
    r = R.run(['--reboot'], { status: st('phone', 'off') });
    assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL reboot/); assert.doesNotMatch(r.out, /SYSTEMCTL stop/);
    for (const [h, p] of [['phone', 'handoff'], ['phone', 'view'], ['server', 'handoff'], ['server', 'off'], ['none', 'handoff']]) {
      r = R.run([], { status: st(h, p) });
      assert.equal(r.code, 1, `${h}/${p}: ${r.out}`); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /서버 모드 → off/);
    }
    r = R.run(['--reboot'], { status: st('phone', 'handoff') });
    assert.equal(r.code, 1); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /sudo pt-srv-stop --reboot/);
    r = R.run([], { status: st('none', 'off', 0) }); assert.equal(r.code, 0, r.out); // 보유 없음
    // 서버 프로그램이 답 없음 → lease.json · 서버가 주인이면 거절
    r = R.run([], { lease: { holder: 'server', policy: 'handoff', epoch: 4 } }); assert.equal(r.code, 1); assert.match(r.out, /☁️ 서버가 매매 주인/);
    r = R.run([], { lease: { holder: 'phone', policy: 'off', epoch: 4 }, ready: 4 }); assert.equal(r.code, 0, r.out);
    r = R.run([]); assert.equal(r.code, 1); assert.match(r.out, /알 수 없어/);
    r = R.run([], { status: st('server', 'handoff'), fence: false }); assert.equal(r.code, 0, r.out); // 펜스 꺼짐: 예전처럼
    r = R.run(['--force'], { status: st('server', 'handoff') }); assert.equal(r.code, 0); assert.match(r.out, /SYSTEMCTL stop pt-srv/);
    r = R.run(['--bogus']); assert.equal(r.code, 2);
  } finally { R.done(); }
});

test('🔁 13: 설치·문서가 raw systemctl stop 대신 pt-srv-stop 을 안내 · 설치가 pt-srv-stop 을 받음', () => {
  const si = read('relay/srv-install.sh'), md = read('server/README.md'), ss = read('relay/pt-srv-status');
  assert.match(si, /for f in pt-keys pt-srv-status pt-fence pt-srv-stop; do/);
  assert.match(si, /서버 모드를 off 로 저장 → 근무 켜기로 넘겨받기\(📱 폰 표시\) → sudo pt-srv-stop/);
  assert.doesNotMatch(si, /echo "[^"\n]*sudo systemctl stop pt-srv/);
  assert.doesNotMatch(md, /sudo systemctl stop pt-srv/);
  assert.match(md, /sudo pt-srv-stop --reboot/); assert.match(md, /System restart required/);
  assert.doesNotMatch(ss, /오래 끌 거면 먼저 폰에서 넘겨받기/); assert.match(ss, /pt-srv-stop/);
});

test('🔁 13: 설치 중 caddy validate 가 비밀번호를 env 프로그램의 명령줄(argv)로 넘기지 않음', () => {
  const si = read('relay/srv-install.sh');
  const lines = si.split('\n');
  for (const [i, l] of lines.entries()) if (/RELAY_KEY=/.test(l)) assert.doesNotMatch(l, /(^|[\s!|&;(])env\s/, `줄 ${i + 1}`);
  assert.match(si, /\|\| ! HOME="\$CK" XDG_DATA_HOME="\$CK"/);
});
test('🔁 13: 설치 끝 안내에 raw systemctl stop 없음', () => { assert.doesNotMatch(read('relay/srv-install.sh'), /^끄기:\s+sudo systemctl stop pt-srv/m); });
