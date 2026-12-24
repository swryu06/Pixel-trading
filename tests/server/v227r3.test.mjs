// 🔁 v227 반복 검사 3회차 (서버 쪽): 설치·키 넣기가 손절 공백을 만들지 않게 · 텔레그램 표시
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, chmodSync, mkdirSync, existsSync, rmSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function shellRig() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr3-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
  fake('curl', `case "$*" in *8790/status*) [ -n "\${STATUS:-}" ] && printf '%s' "$STATUS" && exit 0; exit 7 ;; *8790/cmd*) [ -n "\${CMD:-}" ] && printf '%s' "$CMD" && exit 0; exit 7 ;; esac; exit 7`);
  fake('sleep', 'exit 0');
  fake('systemctl', `echo "systemctl $*" >> "${d}/calls"; [ "$1" = is-active ] && exit 0; exit 0`);
  const flag = path.join(d, 'fence-on');
  const calls = path.join(d, 'calls');
  const run = (script, env) => {
    if (existsSync(calls)) unlinkSync(calls);
    const r = spawnSync('sh', ['-c', script.replaceAll('/etc/pt-relay/fence-on', flag)], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, ...env }, encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, calls: existsSync(calls) ? readFileSync(calls, 'utf8') : '' };
  };
  return { d, flag, run, done: () => rmSync(d, { recursive: true, force: true }) };
}

test('🔁 반복3 #5·#6: srv-install — 주인 폰이 잠들어 있거나(1분 넘는 손절 공백) 예전(v226) 서버가 실전 매매 중이면 다시 켜지 않음', () => {
  const R = shellRig();
  try {
    const si = read('relay/srv-install.sh');
    const a = si.indexOf('srv_busy() {'), b = si.indexOf('srv_guard "${PT_WAIT:-0}"');
    const fns = 'set -eu\nSRC=x\n' + si.slice(a, b);
    const g = (w, env) => R.run(fns + `srv_guard ${w}\necho PASSED`, env);
    const ph = (beatAgoS, extra = {}) => JSON.stringify({ ok: true, running: true, positions: [{ m: 'KRW-B' }], lease: { holder: 'phone', on: true, policy: 'handoff', beatAgoS }, ...extra });
    writeFileSync(R.flag, '');
    // 폰이 잠듦 (45초째 소식 없음) → 멈춤
    let r = g(0, { STATUS: ph(45) });
    assert.equal(r.code, 1); assert.match(r.out, /폰이 잠들어 있어요/); assert.doesNotMatch(r.out, /PASSED/);
    r = g(10, { STATUS: ph(45) });
    assert.match(r.out, /앱을 연 채로 두세요/); assert.doesNotMatch(r.out, /PASSED/);
    assert.match(g(0, { STATUS: ph(null) }).out, /폰이 잠들어 있어요/, '소식을 모르면 잠든 것으로');
    // 폰이 살아 있음 → 진행
    assert.match(g(0, { STATUS: ph(4) }).out, /PASSED/);
    // 끔 정책: 서버가 넘겨받지 않으므로 다시 켜도 공백이 늘지 않음 → 진행
    assert.match(g(0, { STATUS: JSON.stringify({ ok: true, running: true, positions: [{ m: 'X' }], lease: { holder: 'phone', on: true, policy: 'off', beatAgoS: 45 } }) }).out, /PASSED/);
    // 지킬 보유·근무가 없으면 진행
    assert.match(g(0, { STATUS: ph(45, { running: false, positions: [] }) }).out, /PASSED/);
    assert.match(g(0, { STATUS: ph(45), PT_FORCE: '1' }).out, /PASSED/);
    // 예전(v226) 서버: 펜스 파일 없음 · lease 없음 · 실전 + 보유 + 근무 → 멈춤 (기다리지 않음)
    unlinkSync(R.flag);
    const v226 = JSON.stringify({ ok: true, ver: 'v226', running: true, auto: true, mode: 'live', paused: false, positions: [{ m: 'KRW-XRP' }], up: 3600 });
    r = g(180, { STATUS: v226 });
    assert.equal(r.code, 1); assert.match(r.out, /예전\(v226\) 서버가 실전 매매 중/); assert.doesNotMatch(r.out, /기다려요|PASSED/);
    assert.match(g(0, { STATUS: v226, PT_FORCE: '1' }).out, /PASSED/);
    assert.match(g(0, { STATUS: JSON.stringify({ ok: true, running: true, mode: 'paper', positions: [{ m: 'X' }] }) }).out, /PASSED/, '가상은 진행');
    assert.match(g(0, { STATUS: JSON.stringify({ ok: true, running: true, mode: 'live', positions: [] }) }).out, /PASSED/, '보유 없음 → 진행');
    assert.match(g(0, { STATUS: JSON.stringify({ ok: true, running: true, mode: 'live', positions: [{ m: 'X' }], lease: { holder: 'phone' } }) }).out, /PASSED/, 'v227 펜스 꺼짐 · 폰이 주인 → 서버 앱은 보기만');
    assert.match(g(0, {}).out, /PASSED/, '답이 없으면 진행 (어차피 아무도 안 봄)');
    // 맨 앞과 다시 켜기 바로 앞 둘 다에서 봄
    assert.ok(si.indexOf('srv_guard "${PT_WAIT:-0}"') < si.indexOf('npm ci'), '맨 앞 (npm ci 전에)');
    const g7 = si.indexOf('srv_guard 180', si.indexOf('# 7)')), r7 = si.indexOf('systemctl restart pt-srv');
    assert.ok(g7 > 0 && g7 < r7);
  } finally { R.done(); }
  assert.match(read('server/README.md'), /예전\(v226\) 서버가 실전 매매 중이면 꼭/);
  assert.doesNotMatch(read('server/README.md'), /못 팔았으면 그대로 둬도 손절은 한 곳이 이어서 봅니다/);
});

test('🔁 반복3 #5: pt-keys — 주인 폰이 잠들어 있으면 서버를 다시 켜지 않음', () => {
  const R = shellRig();
  try {
    const pk = read('relay/pt-keys');
    const tail = pk.slice(pk.indexOf('TOK=$(cat /etc/pt-srv/srv-token'), pk.lastIndexOf('esac') + 4);
    const ph = beatAgoS => JSON.stringify({ ok: true, running: true, positions: [{ m: 'X' }], lease: { holder: 'phone', on: true, policy: 'handoff', beatAgoS } });
    writeFileSync(R.flag, '');
    const CMD = '{"ok":true,"msg":"앱이 답 없음"}';
    let r = R.run(tail, { CMD, STATUS: ph(45) });
    assert.doesNotMatch(r.calls, /restart/, '잠든 폰 → 다시 켜지 않음'); assert.match(r.out, /넘겨받은 뒤/);
    r = R.run(tail, { CMD, STATUS: ph(3) });
    assert.match(r.calls, /restart pt-srv/, '폰이 살아 있음 → 다시 켬');
    unlinkSync(R.flag);
    r = R.run(tail, { CMD, STATUS: JSON.stringify({ ok: true, running: true, mode: 'live', positions: [{ m: 'X' }] }) });
    assert.doesNotMatch(r.calls, /restart/, '펜스 없이 서버가 실전 매매 중 → 다시 켜지 않음');
  } finally { R.done(); }
});
