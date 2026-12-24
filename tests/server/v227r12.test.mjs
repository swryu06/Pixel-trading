// 🔁 v227 반복 검사 12회차 (설치·운영): '보기만' 정책이면 폰이 넘겨받지 않음을 알려 줌 · 전달 서버 비밀번호 사본 맞춤
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, chmodSync, mkdirSync, existsSync, rmSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const si = readFileSync(new URL('../../relay/srv-install.sh', import.meta.url), 'utf8');

test('r12-4: srv_guard · 서버가 주인 + 보기만 정책 → 먼저 이어 매매로 바꾸라고 (폰이 넘겨받을 수 없는 조언을 하지 않음)', () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr12-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  try {
    const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
    fake('curl', `case "$*" in *8790/status*) printf '%s' "$STATUS"; exit 0 ;; esac; exit 7`);
    fake('sleep', 'exit 0');
    const flag = path.join(d, 'fence-on'); writeFileSync(flag, '');
    const a = si.indexOf('srv_busy() {'), b = si.indexOf('srv_guard "${PT_WAIT:-0}"');
    const fns = 'set -eu\nSRC=x\n' + si.slice(a, b).replaceAll('/etc/pt-relay/fence-on', flag);
    const run = (tail, env) => { if (existsSync(path.join(d, 'n'))) rmSync(path.join(d, 'n')); const r = spawnSync('sh', ['-c', fns + tail + '\necho PASSED'], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, ...env }, encoding: 'utf8' }); return r.stdout + r.stderr; };
    const st = pol => JSON.stringify({ ok: true, running: true, positions: [{ m: 'KRW-BTC' }], lease: { holder: 'server', on: true, policy: pol } });
    const v = run('srv_guard 10', { STATUS: st('view') });
    assert.doesNotMatch(v, /PASSED/);
    assert.match(v, /보기만'이면 폰이 넘겨받지 않아요 → 폰 ⚙ ☁️ 서버 모드를 🔁 이어 매매/);
    assert.match(v, /PT_WAIT=180/);
    assert.doesNotMatch(v, /아이폰 하나뿐이면/, '보기만에선 못 하는 길을 말하지 않음');
    const h = run('srv_guard 0', { STATUS: st('handoff') });
    assert.match(h, /아이폰 하나뿐이면/); assert.doesNotMatch(h, /보기만'이면/);
  } finally { rmSync(d, { recursive: true, force: true }); }
  const pk = readFileSync(new URL('../../relay/pt-keys', import.meta.url), 'utf8'), pf = readFileSync(new URL('../../relay/pt-fence', import.meta.url), 'utf8');
  assert.match(pk, /if \(o === "server" && l\.policy === "view"\) o = "server-view";/);
  assert.match(pk, /\[ "\$H" = server \] \|\| \[ "\$H" = server-view \]/);
  assert.match(pf, /'보기만'이면 폰이 넘겨받지 않아요/);
});

test('r12-5: srv-install 은 전달 서버 비밀번호가 바뀌면 서버 앱 사본(secrets.json relayKey)도 맞춤 · 값은 출력하지 않음', () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr12k-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  try {
    const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
    fake('chown', 'exit 0'); fake('systemctl', 'exit 3'); fake('curl', 'echo CURL >> "' + d + '/curl"; exit 0');
    const sf = path.join(d, 'secrets.json'), kf = path.join(d, 'key');
    const a = si.indexOf('# 🔁 v227 반복 검사 12: 전달 서버 비밀번호'), b = si.indexOf('say "크롬 설치');
    assert.ok(a > 0 && b > a);
    const blk = 'set -eu\nNODE=' + process.execPath + '\nTOK=t\n' + si.slice(a, b).replaceAll('/etc/pt-srv/secrets.json', sf).replaceAll('/etc/pt-relay/key', kf);
    const run = () => { const r = spawnSync('sh', ['-c', blk + '\necho DONE'], { env: { PATH: `${bin}:/usr/bin:/bin` }, encoding: 'utf8' }); return r.stdout + r.stderr; };
    writeFileSync(sf, JSON.stringify({ bithumbKey: 'bk', bithumbSecret: 'bs', relayKey: 'OLDKEY111' }), { mode: 0o600 });
    writeFileSync(kf, 'NEWKEY222\n');
    let out = run();
    assert.match(out, /DONE/); assert.match(out, /사본도 맞췄어요/);
    assert.doesNotMatch(out, /NEWKEY222|OLDKEY111|bs/, '값은 안 보임');
    const j = JSON.parse(readFileSync(sf, 'utf8'));
    assert.equal(j.relayKey, 'NEWKEY222'); assert.equal(j.bithumbSecret, 'bs');
    assert.equal(statSync(sf).mode & 0o777, 0o600);
    out = run();
    assert.match(out, /DONE/); assert.doesNotMatch(out, /맞췄어요/, '같으면 그대로');
  } finally { rmSync(d, { recursive: true, force: true }); }
});
