// 🔁 v227 반복 검사 9회차 (서버): 임대 이름(lid)은 다시 켜도 그대로 · 새로 깔면 새 이름 · 펜스 꺼짐에서 느리거나 준비 안 된 서버는 다시 켜지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, chmodSync, mkdirSync, existsSync, rmSync, unlinkSync, renameSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import * as Le from '../../server/lease.mjs';

const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('🔁 반복9 #2: 임대 이름(lid) — 다시 켜도·.bak 로 되살려도 그대로 · 예전 파일(이름 없음)은 새 이름을 바로 저장 · 답(base)에 들어감', () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr9l-'));
  try {
    const dir = path.join(d, 'lib'), md = path.join(d, 'fence');
    const mk = () => new Le.LeaseCtl({ dir, markerDir: md, journalFile: path.join(dir, 'fence.jsonl'), flagFile: path.join(d, 'on'), log() {}, now: () => 1e12 }).boot();
    const a = mk(), lid = a.lease.lid;
    assert.match(lid, /^[0-9a-f]{16}$/);
    assert.equal(a.base('x').lid, lid);
    assert.equal(mk().lease.lid, lid, '다시 켜도 같은 이름');
    // lease.json 이 망가짐 → .bak 로 되살림 (번호 +1) · 이름 그대로
    const f = path.join(dir, 'lease.json');
    { const l4 = { ...mk().lease, epoch: 4 }; Le.saveLeaseFile(dir, l4); Le.saveLeaseFile(dir, l4); } // .bak = 번호 4
    writeFileSync(f, '{bad');
    const b = mk(); assert.equal(b.lease.lid, lid); assert.ok(b.lease.epoch >= 5);
    // 예전(이름 없는) 파일 → 새 이름 · 저장됨 (다음에 켜도 같음)
    const o = JSON.parse(readFileSync(f, 'utf8')); delete o.lid; writeFileSync(f, JSON.stringify(o));
    const c = mk(); assert.match(c.lease.lid, /^[0-9a-f]{16}$/); assert.equal(JSON.parse(readFileSync(f, 'utf8')).lid, c.lease.lid);
    assert.equal(mk().lease.lid, c.lease.lid);
    // 다 지우고 새로 깜 → 새 이름
    rmSync(dir, { recursive: true, force: true }); rmSync(md, { recursive: true, force: true });
    assert.notEqual(mk().lease.lid, c.lease.lid);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

function shellRig() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr9-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
  fake('curl', `echo "curl $*" >> "${d}/calls"; case "$*" in *8790/status*) [ -n "\${STATUS_RC:-}" ] && exit $STATUS_RC; [ -n "\${STATUS:-}" ] && printf '%s' "$STATUS" && exit 0; exit 7 ;; *8790/cmd*) [ -n "\${CMD_RC:-}" ] && exit $CMD_RC; [ -n "\${CMD:-}" ] && printf '%s' "$CMD" && exit 0; exit 7 ;; esac; exit 7`);
  fake('sleep', 'exit 0');
  fake('systemctl', `echo "systemctl $*" >> "${d}/calls"; exit 0`);
  const flag = path.join(d, 'fence-on'), lease = path.join(d, 'lease.json'), calls = path.join(d, 'calls');
  const run = (script, env) => {
    if (existsSync(calls)) unlinkSync(calls);
    const r = spawnSync('sh', ['-c', script.replaceAll('/etc/pt-relay/fence-on', flag).replaceAll('/var/lib/pt-srv/lease.json', lease)], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, ...env }, encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, calls: existsSync(calls) ? readFileSync(calls, 'utf8') : '' };
  };
  return { d, flag, lease, run, done: () => rmSync(d, { recursive: true, force: true }) };
}

test('🔁 반복9 #3: 펜스 꺼짐 — 서버 프로그램이 느림(28)·끊김(52)·앱 준비 안 됨(ok:false) → 모름 (다시 깔지 않음) · 연결 안 됨(7)·폰이 주인·쉬는 서버는 진행', () => {
  const R = shellRig();
  try {
    const si = read('relay/srv-install.sh');
    const fns = 'set -eu\nSRC=x\n' + si.slice(si.indexOf('srv_busy() {'), si.indexOf('srv_guard "${PT_WAIT:-0}"'));
    const busy = env => R.run(fns + 'if srv_busy; then echo "BUSY=$BUSY"; else echo NOTBUSY; fi', env).out.trim();
    const g = env => R.run(fns + 'srv_guard 0\necho PASSED', env);
    assert.ok(!existsSync(R.flag));
    assert.equal(busy({ STATUS_RC: '28' }), 'BUSY=unknown');
    assert.equal(busy({ STATUS_RC: '52' }), 'BUSY=unknown');
    assert.equal(busy({ STATUS: '{"ok":false,"up":300,"err":"앱 응답 없음"}' }), 'BUSY=unknown');
    assert.equal(busy({ STATUS: '{"ok":true,"running":true,"mode":"live","positions":[{"m":"KRW-X"}]}' }), 'BUSY=v226');
    assert.equal(busy({ STATUS_RC: '7' }), 'NOTBUSY', '연결 안 됨 = 서버 프로그램 없음');
    assert.equal(busy({ STATUS: '{"ok":true,"running":false,"positions":[]}' }), 'NOTBUSY');
    assert.equal(busy({ STATUS: '{"ok":false,"lease":{"holder":"phone","on":false}}' }), 'NOTBUSY', '폰이 매매 (서버는 안 함)');
    let r = g({ STATUS_RC: '28' });
    assert.equal(r.code, 1); assert.match(r.out, /확인하지 못했어요/); assert.doesNotMatch(r.out, /PASSED/);
    assert.match(g({ STATUS_RC: '28', PT_FORCE: '1' }).out, /PASSED/);
    // pt-keys: 펜스 꺼짐 · 키 읽기가 늦고 상태도 늦음/준비 안 됨 → 다시 켜지 않음 · 연결 안 됨이면 예전처럼 다시 켬
    const pk = read('relay/pt-keys');
    const tail = pk.slice(pk.indexOf('TOK=$(cat /etc/pt-srv/srv-token'), pk.lastIndexOf('esac') + 4);
    rmSync(R.lease, { force: true });
    for (const env of [{ CMD_RC: '28', STATUS_RC: '28' }, { CMD_RC: '28', STATUS_RC: '56' }, { CMD_RC: '28', STATUS: '{"ok":false,"err":"앱 응답 없음"}' }]) {
      r = R.run(tail, env);
      assert.doesNotMatch(r.calls, /restart/, JSON.stringify(env)); assert.match(r.out, /다시 켜지 않았어요/);
    }
    r = R.run(tail, { CMD_RC: '28', STATUS: '{"ok":true,"running":false,"positions":[]}' });
    assert.match(r.calls, /restart pt-srv/, '쉬는 서버는 다시 켬');
    r = R.run(tail, {});
    assert.match(r.calls, /restart pt-srv/, '답이 없으면(연결 안 됨) 예전처럼 다시 켬');
  } finally { R.done(); }
});
