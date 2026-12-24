// 🔁 v227 반복 검사 7회차 (서버): 크롬을 다시 여는 중에도 서버 앱이 죽은 시간을 셈 · 설치의 node 단계가 SSH 끊김에 안 죽음 · 매매 주인 판단을 못 하면 다시 켜지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, chmodSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { LeaseCtl } from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const PH = 'a1b2c3d4e5f60718';

async function reopenRun(busyDown) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'ptr7-')); const lib = path.join(root, 'lib'), mk = path.join(root, 'fence'), flag = path.join(root, 'on');
  mkdirSync(lib, { recursive: true }); writeFileSync(flag, '');
  let t = 1_800_000_000_000; const now = () => t;
  try {
    const mirror = new Mirror(path.join(lib, 'mirror'), { now, log() {}, strip: o => o, redact: s => s }).load();
    let up = true;
    const app = { ready: async () => up, proto: async () => (up ? 1 : 0), idle: async () => true, cmd: async () => ({}), lease: async () => ({ ok: true }), freeze: async () => true,
      syncTake: async () => ({ items: [] }), syncAck: async () => true, syncImport: async () => ({ rev: mirror.head }), takeover: async () => ({ ok: true }), status: async () => ({ positions: [{ m: 'KRW-X' }], running: true, mode: 'live' }) };
    const ctl = new LeaseCtl({ dir: lib, markerDir: mk, journalFile: path.join(lib, 'f.jsonl'), flagFile: flag, mirror, app, now, log: () => {}, alert: () => {}, hasKeys: () => true });
    ctl.boot(); ctl.persist({ ...ctl.lease, policy: 'handoff' }); ctl.srvReady = true;
    t += 61e3; await ctl.takeover('T6-run');
    for (let i = 0; i < 10; i++) { t += 1e3; await ctl.tick(); }
    up = false; const t0 = t; let got = null; const denies = [];
    for (let s = 0; s < 300 && got == null; s++) {
      t += 1e3;
      if (s < 200) ctl.skipTick({ down: busyDown }); else await ctl.tick();
      if (s % 10 === 0) { const r = await ctl.request({ dev: PH, rev: 0 }); if (r.json.state === 'granted') got = { s: (t - t0) / 1e3, why: ctl.lease.grants.at(-1)?.why }; else denies.push(r.json); }
    }
    return { got, denies };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test('🔁 반복7 #2: runner 가 크롬을 다시 여는 중(busy · 200초)에 서버 앱이 죽어도 60초 남짓 뒤 보이는 폰이 T3-dead 로 받음 · 막는 글은 10초 뒤 다시', async () => {
  const a = await reopenRun(true);
  assert.ok(a.got && a.got.s <= 75, JSON.stringify(a.got)); assert.equal(a.got.why, 'T3-dead');
  assert.ok(a.denies.every(d => d.retryS <= 10), '서버 앱을 다시 켜는 중이면 60초 막지 않음');
  assert.ok(a.denies.some(d => /다시 켜는 중/.test(d.msg)));
  const rn = read('server/runner.mjs');
  assert.match(rn, /ctl\.skipTick\(\{ down: opening \|\| crashed/, 'runner 가 여는 중을 알려 줌');
  assert.match(rn, /opening = true;/); assert.match(rn, /finally \{ opening = false; \}/);
});

test('🔁 반복7 #3: srv-install — SSH 가 끊겨도(HUP) node 단계(npm ci·크롬)가 안 죽음 (setsid -w)', { skip: spawnSync('sh', ['-c', "setsid --help 2>&1 | grep -q -- --wait"]).status !== 0 }, async () => {
  const si = read('relay/srv-install.sh');
  for (const k of ['nh npm ci', 'nh env NEEDRESTART_MODE=l npx playwright install --with-deps', 'nh npx playwright install chromium', 'nh runuser -u pt-srv']) assert.ok(si.includes(k), k);
  const nhDef = si.slice(si.indexOf('if command -v setsid'), si.indexOf('\n', si.indexOf('if command -v setsid')) + 1);
  assert.match(nhDef, /nh\(\) \{ setsid -w "\$@"; \}/);
  for (const sh of ['sh', 'bash']) {
    const d = mkdtempSync(path.join(os.tmpdir(), 'ptr7h-')), log = path.join(d, 'i.log');
    try {
      const blk = si.slice(si.indexOf('INSTLOG=/var/log'), si.indexOf('echo "ℹ SSH 가 끊겨도')).replace('INSTLOG=/var/log/pt-srv-install.log', 'INSTLOG=' + log).replace('INSTLOCK=/var/log/pt-srv-install.lock', 'INSTLOCK=' + path.join(d, 'l'));
      const body = 'set -eu\n' + blk + nhDef + `echo STEP1\nnh "${process.execPath}" -e 'setTimeout(()=>console.log("NODE_OK"),1500)' || { echo STAGE_FAIL; exit 1; }\necho DONE\n`;
      const p = spawn(sh, [], { stdio: ['pipe', 'pipe', 'pipe'], detached: true });
      p.stdin.end(body); p.stdout.on('data', () => {});
      const ex = new Promise(r => p.on('exit', (c, s) => r({ c, s })));
      await new Promise(r => setTimeout(r, 500));
      p.stdout.destroy(); p.stderr.destroy(); try { process.kill(-p.pid, 'SIGHUP'); } catch { /* 끝 */ }
      const { c, s } = await ex;
      assert.equal(c, 0, `${sh}: ${s} ${readFileSync(log, 'utf8')}`);
      assert.match(readFileSync(log, 'utf8'), /STEP1\nNODE_OK\nDONE/);
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
});

test('🔁 반복7 #3: srv_busy · pt-keys — 판단하는 node 가 죽으면 바쁨(다시 켜지 않음) · pt-srv 가 아직 없으면 한국어로 알림', () => {
  const si = read('relay/srv-install.sh');
  const fn = si.slice(si.indexOf('srv_busy() {'), si.indexOf('srv_guard() {'));
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr7b-'));
  try {
    const bin = path.join(d, 'bin'); mkdirSync(bin);
    writeFileSync(path.join(bin, 'curl'), `#!/bin/sh\nprintf '%s' '{"ok":true,"running":true,"mode":"live","positions":[{"c":"BTC"}],"lease":{"holder":"server","epoch":7,"on":true,"policy":"handoff"}}'\n`);
    writeFileSync(path.join(bin, 'node'), `#!/bin/sh\n[ "\${NODE_DIE:-}" = 1 ] && kill -HUP $$\nexec "${process.execPath}" "$@"\n`);
    chmodSync(path.join(bin, 'curl'), 0o755); chmodSync(path.join(bin, 'node'), 0o755);
    const run = die => spawnSync('sh', ['-c', 'set -eu\nNH_UNUSED=1\n' + fn.replaceAll('/etc/pt-relay/fence-on', path.join(d, 'nofence')) + 'if srv_busy; then echo "BUSY=$BUSY"; else echo NOTBUSY; fi'], { encoding: 'utf8', env: { PATH: `${bin}:/usr/bin:/bin`, NODE_DIE: die ? '1' : '' } }).stdout.trim();
    assert.equal(run(false), 'BUSY=v226', '대조: node 가 살면 그대로 판단');
    assert.equal(run(true), 'BUSY=unknown', 'node 가 죽으면 모름 = 바쁨');
  } finally { rmSync(d, { recursive: true, force: true }); }
  assert.match(si.slice(si.indexOf('srv_guard() {'), si.indexOf('srv_guard "${PT_WAIT:-0}"')), /"\$BUSY" = unknown/);
  const pk = read('relay/pt-keys');
  assert.match(pk, /2>\/dev\/null\) \|\| H=server/, 'pt-keys 도 판단 못 하면 다시 켜지 않음');
  assert.doesNotMatch(pk.replace(/^rs\(\) \{[\s\S]*?\n\}/m, ''), /\n\s*(''\) )?systemctl restart pt-srv/, '다시 켜기는 rs 로만 (서비스가 없으면 한국어 안내)');
  assert.match(pk, /systemctl cat pt-srv\.service/);
  assert.match(read('server/README.md'), /SSH 가 끊겼으면 다시 접속해서 먼저 결과 보기: `sudo tail -n 40 \/var\/log\/pt-srv-install\.log`/);
});
