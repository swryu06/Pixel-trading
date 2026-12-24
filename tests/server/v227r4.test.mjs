// 🔁 v227 반복 검사 4회차 (서버 쪽): 느린 앱을 '꺼짐'으로 보지 않음 · 키 그대로여도 다시 읽힘 · 설치 실패가 서버 프로그램을 망가뜨리지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, chmodSync, mkdirSync, existsSync, rmSync, unlinkSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';

const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// curl: $CURL_RC 가 있으면 그 코드로 실패 (28 = 시간 넘김 · 7 = 연결 안 됨) · /status → $STATUS · /cmd → $CMD
function shellRig() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr4-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
  fake('curl', `echo "curl $*" >> "${d}/calls"; case "$*" in *8790/status*) [ -n "\${STATUS_RC:-}" ] && exit $STATUS_RC; [ -n "\${STATUS:-}" ] && printf '%s' "$STATUS" && exit 0; exit 7 ;; *8790/cmd*) [ -n "\${CMD_RC:-}" ] && exit $CMD_RC; [ -n "\${CMD:-}" ] && printf '%s' "$CMD" && exit 0; exit 7 ;; esac; exit 7`);
  fake('sleep', 'exit 0');
  fake('systemctl', `echo "systemctl $*" >> "${d}/calls"; [ "$1" = is-active ] && exit 0; exit 0`);
  const flag = path.join(d, 'fence-on'), lease = path.join(d, 'lease.json'), calls = path.join(d, 'calls');
  const run = (script, env) => {
    if (existsSync(calls)) unlinkSync(calls);
    const r = spawnSync('sh', ['-c', script.replaceAll('/etc/pt-relay/fence-on', flag).replaceAll('/var/lib/pt-srv/lease.json', lease)], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, ...env }, encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, calls: existsSync(calls) ? readFileSync(calls, 'utf8') : '' };
  };
  return { d, flag, lease, run, done: () => rmSync(d, { recursive: true, force: true }) };
}

test('🔁 반복4 #7: /status 는 앱이 느려도 몇 초 안에 답함 (임대 포함 · ok:false) → 설치·pt-keys 가 서버가 주인인 걸 앎', async () => {
  const TOKEN = 'T'.repeat(40);
  const ctl = { lastPhone: null, lease: { holder: 'server', epoch: 4, phase: 'held', policy: 'handoff', scope: 'full' }, beatAt: 0, summary() { return { holder: 'server', epoch: 4, phase: 'held' }; }, fenceOn: () => true, now: Date.now };
  const ctx = { token: TOKEN, values: [], up: () => 5, leaseAt: () => 0, ctl, statusMs: 50, bridge: { status: () => new Promise(r => setTimeout(() => r({ ok: true, positions: [] }), 400)) } };
  const t0 = Date.now();
  const r = await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': TOKEN } }, ctx);
  assert.ok(Date.now() - t0 < 300, '기다리지 않음');
  assert.equal(r.json.ok, false); assert.match(r.json.err, /느림/); assert.equal(r.json.lease.holder, 'server');
  // 늦게 실패해도 처리되지 않은 거부가 없음
  ctx.bridge.status = () => new Promise((_, no) => setTimeout(() => no(new Error('x')), 100));
  assert.equal((await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': TOKEN } }, ctx)).json.ok, false);
  await new Promise(r => setTimeout(r, 150));
  // 빠르면 그대로
  ctx.bridge.status = async () => ({ ok: true, running: true, positions: [] });
  assert.equal((await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': TOKEN } }, ctx)).json.ok, true);
});

test('🔁 반복4 #7: srv_busy · pt-keys — 상태 답이 시간 넘김(28)이면 꺼짐이 아님 → 임대 파일로 판단 (서버·잠든 주인 폰이면 다시 켜지 않음) · 연결 안 됨(7)은 예전처럼', () => {
  const R = shellRig();
  try {
    const si = read('relay/srv-install.sh');
    const fns = 'set -eu\nSRC=x\n' + si.slice(si.indexOf('srv_busy() {'), si.indexOf('srv_guard "${PT_WAIT:-0}"'));
    const g = env => R.run(fns + 'srv_guard 0\necho PASSED', env);
    writeFileSync(R.flag, '');
    writeFileSync(R.lease, JSON.stringify({ holder: 'server', epoch: 3, policy: 'handoff' }));
    let r = g({ STATUS_RC: '28' });
    assert.equal(r.code, 1); assert.match(r.out, /서버가 매매 주인이에요/); assert.doesNotMatch(r.out, /PASSED/);
    writeFileSync(R.lease, JSON.stringify({ holder: 'phone', epoch: 3, policy: 'handoff' }));
    assert.match(g({ STATUS_RC: '28' }).out, /폰이 잠들어 있어요/, '폰 소식을 모르면 잠든 것으로');
    writeFileSync(R.lease, JSON.stringify({ holder: 'none', epoch: 3, policy: 'handoff' }));
    assert.match(g({ STATUS_RC: '28' }).out, /PASSED/);
    writeFileSync(R.lease, JSON.stringify({ holder: 'server', epoch: 3, policy: 'handoff' }));
    assert.match(g({ STATUS_RC: '7' }).out, /PASSED/, '연결 안 됨 = 꺼짐 → 예전처럼 진행');
    // pt-keys 끝부분: 키 읽기가 시간 넘김 · 상태도 시간 넘김 · 임대는 서버 → 다시 켜지 않음
    const pk = read('relay/pt-keys');
    const tail = pk.slice(pk.indexOf('TOK=$(cat /etc/pt-srv/srv-token'), pk.lastIndexOf('esac') + 4);
    r = R.run(tail, { CMD_RC: '28', STATUS_RC: '28' });
    assert.doesNotMatch(r.calls, /restart/); assert.match(r.out, /다시 켜지 않았어요/);
    r = R.run(tail, { CMD: '{"ok":true,"msg":"앱이 답 없음"}', STATUS: JSON.stringify({ ok: false, err: '앱 느림', lease: { holder: 'server', on: true, policy: 'handoff' } }) });
    assert.doesNotMatch(r.calls, /restart/, '느린 상태(ok:false)에도 임대가 있음');
    r = R.run(tail, {});
    assert.match(r.calls, /restart pt-srv/, '서버 프로그램이 답이 없으면(연결 안 됨) 예전처럼 다시 켬');
    // pt-srv-status: 느림은 '켜세요' 라고 하지 않음
    const ps = read('relay/pt-srv-status');
    assert.match(ps, /JRC" = 28/); assert.match(ps, /켜져 있지만 느림/);
  } finally { R.done(); }
});

test('🔁 반복4 #8: pt-keys — 키가 그대로여도(Enter 만) 서버 앱에 키를 다시 읽힘 · 서버 프로그램은 다시 켜지 않음', () => {
  const R = shellRig();
  try {
    const pk = read('relay/pt-keys');
    const a = pk.indexOf('if [ "$SAME" = 3 ]; then'), b = pk.indexOf('\nfi\n', a) + 4;
    const blk = 'SAME=3\n' + pk.slice(a, b) + 'echo AFTER';
    let r = R.run(blk, { CMD: '{"ok":true,"msg":"키 다시 읽음"}' });
    assert.match(r.calls, /8790\/cmd/); assert.match(r.out, /키를 다시 읽음/); assert.doesNotMatch(r.calls, /restart/); assert.doesNotMatch(r.out, /AFTER/);
    r = R.run(blk, {});
    assert.match(r.out, /못 읽혔어요/); assert.doesNotMatch(r.calls, /restart/);
    assert.doesNotMatch(pk, /키 그대로 · 서버는 건드리지 않음"; exit 0/);
  } finally { R.done(); }
});

test('🔁 반복4 #6: srv-install — 새 프로그램은 옆 폴더에서 npm ci·크롬 시험까지 한 뒤 다시 켜기 바로 앞에서 바꿈 · 실패하면 지금 것은 그대로 · 안 켜지면 되돌림', () => {
  const si = read('relay/srv-install.sh');
  const iNext = si.indexOf('mv "$TMPD/$f" "$NEXT/$f"'), iCi = si.indexOf('npm ci --omit=dev'), iChrome = si.indexOf('크롬 켜지는지 시험'), iSwap = si.lastIndexOf('srv_swap\n'), iRestart = si.indexOf('systemctl restart pt-srv');
  assert.ok(iNext > 0 && iNext < iCi && iCi < iChrome && iChrome < iSwap && iSwap < iRestart, '준비 → npm ci → 크롬 시험 → 바꿈 → 다시 켜기');
  assert.doesNotMatch(si, /mv "\$TMPD\/\$f" "\$DIR\/\$f"/, '새 파일을 바로 $DIR 로 옮기지 않음');
  assert.match(si.slice(iCi, iCi + 120), /\|\| stage_fail/);
  const g7 = si.indexOf('srv_guard 180', si.indexOf('# 7)'));
  assert.ok(g7 < iSwap && si.slice(g7, iRestart).split('\n').length <= 3, '다시 켜기 바로 앞 (주인 확인 뒤)');
  assert.match(si, /예전 서버 프로그램으로 되돌려 다시 켰어요/);
  // stage_fail · srv_swap 을 진짜로 돌려 봄
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr4i-'));
  try {
    const DIR = path.join(d, 'pt-srv'); mkdirSync(path.join(DIR, 'node_modules', 'playwright'), { recursive: true }); mkdirSync(path.join(DIR, 'browsers'));
    const files = ['runner.mjs', 'lib.mjs', 'lease.mjs', 'mirror.mjs', 'synccore.mjs', 'package.json', 'package-lock.json'];
    for (const f of files) writeFileSync(path.join(DIR, f), 'old');
    const a = si.indexOf('NEXT="$DIR.next"'), b = si.indexOf('for f in pt-keys pt-srv-status pt-fence pt-srv-stop; do');
    const TMPD = path.join(d, 'tmp'); mkdirSync(TMPD); for (const f of files) writeFileSync(path.join(TMPD, f), 'new');
    const pre = `set -eu\nDIR=${DIR}\nTMPD=${TMPD}\n` + si.slice(a, b);
    // 실패: 지금 것 그대로 · 준비 폴더 지움
    let r = spawnSync('sh', ['-c', pre + 'mkdir -p "$NEXT/node_modules"; false || stage_fail "프로그램 묶음(npm ci)을 못 받았어요"\necho NOPE'], { encoding: 'utf8' });
    assert.equal(r.status, 1); assert.match(r.stdout, /지금 서버 프로그램은 그대로/); assert.doesNotMatch(r.stdout, /NOPE/);
    assert.equal(readFileSync(path.join(DIR, 'runner.mjs'), 'utf8'), 'old'); assert.ok(existsSync(path.join(DIR, 'node_modules', 'playwright'))); assert.ok(!existsSync(DIR + '.next'));
    // 성공: 바꿈 · 예전 것은 .prev
    for (const f of files) writeFileSync(path.join(TMPD, f), 'new');
    r = spawnSync('sh', ['-c', pre + 'mkdir -p "$NEXT/node_modules/playwright"; : > "$NEXT/node_modules/playwright/new"\nsrv_swap\necho DONE'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /DONE/);
    assert.equal(readFileSync(path.join(DIR, 'runner.mjs'), 'utf8'), 'new'); assert.ok(existsSync(path.join(DIR, 'node_modules', 'playwright', 'new')));
    assert.equal(readFileSync(path.join(DIR, '.prev', 'runner.mjs'), 'utf8'), 'old'); assert.ok(existsSync(path.join(DIR, 'browsers'))); assert.ok(!existsSync(DIR + '.next'));
    assert.deepEqual(readdirSync(DIR).sort(), ['.prev', 'browsers', ...files, 'node_modules'].sort());
  } finally { rmSync(d, { recursive: true, force: true }); }
});
