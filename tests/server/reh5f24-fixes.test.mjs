// 🔧 v228 설치 리허설 5회차 fresh24 (새 우분투 24.04 컨테이너 · 대표님 순서)
//  1) 크롬이 죽어 다시 여는 동안 pt-srv-status·폰 서버 카드에 영어 'Cannot read properties of null (reading 'evaluate')' · 서버 모드 켜짐이어도 손절 공백 안내 없음
//  2) 서버 알림(텔레그램)이 안 가도 pt-srv-status 는 '텔레그램: 있음' 뿐
//  3) 전달 서버(pt-relay)가 꺼져 있어도 설치가 '설정 그대로' 뒤 ✅ 로 끝남 (폰·서버 주문이 빗썸에 안 가는데)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

test('🔧 5회차 fresh24: 크롬을 다시 여는 동안(페이지 없음·닫힘·Target closed) 상태 오류는 한국어 · 페이지 안 한국어 오류는 그대로', async () => {
  let page = null;
  const b = L.makeBridge(() => page, { timeoutMs: 200 });
  const ctx = { bridge: b, up: () => 1 };
  let r = await L.handle({ method: 'GET', path: '/status' }, ctx);
  assert.equal(r.json.ok, false); assert.equal(r.json.err, '앱 다시 열리는 중 (크롬)');
  assert.doesNotMatch(JSON.stringify(r.json), /Cannot read|null/);
  page = { isClosed: () => true, evaluate: async () => { throw new Error('should not run'); } };
  r = await L.handle({ method: 'GET', path: '/status' }, ctx);
  assert.equal(r.json.err, '앱 다시 열리는 중 (크롬)');
  page = { isClosed: () => false, evaluate: async () => { throw new Error('page.evaluate: Target page, context or browser has been closed'); } };
  r = await L.handle({ method: 'GET', path: '/status' }, ctx);
  assert.equal(r.json.err, '앱 다시 열리는 중 (크롬)');
  // 페이지 안에서 낸 한국어 오류 · 그 밖의 오류는 예전처럼 (끄기 판단을 바꾸지 않게)
  page = { isClosed: () => false, evaluate: async () => { throw new Error('page.evaluate: Error: 앱에 offSell 없음'); } };
  await assert.rejects(b.call('offSell'), /앱에 offSell 없음/);
  page = { isClosed: () => false, evaluate: async () => { throw new Error('Execution context was destroyed, most likely because of a navigation'); } };
  await assert.rejects(b.cmd('start'), /Execution context was destroyed/);
  // mode.mjs 의 끄기(flatten)는 이 글을 '페이지 문제' 로 알아봄 (예전 'Cannot read …' 은 gone() 으로 알아봤음)
  const MS = readFileSync(path.join(ROOT, 'server/mode.mjs'), 'utf8');
  const re = new RegExp(MS.match(/const pageErr = e => gone\(\) \|\| \/(.+?)\/i\.test/)[1], 'i');
  assert.ok(re.test('앱 다시 열리는 중 (크롬)'));
  page = { isClosed: () => false, evaluate: async () => new Promise(() => {}) };
  await assert.rejects(b.cmd('start'), /앱 응답 없음/);
});

async function statusWith(body, fenceOn = true) {
  const S = createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(body)); });
  await new Promise(ok => S.listen(0, '127.0.0.1', ok));
  const D = mkdtempSync(path.join(tmpdir(), 'r5f-'));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd); if (fenceOn) writeFileSync(path.join(fd, 'mode-on'), '{}');
    const fake = path.join(D, 'systemctl'); writeFileSync(fake, '#!/bin/sh\necho active\n', { mode: 0o755 });
    return await runA('relay/pt-srv-status', [], { PT_FLAG_DIR: fd, PT_SRV_URL: `http://127.0.0.1:${S.address().port}`, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_SRV_DIR: D, PT_ETC_DIR: D });
  } finally { S.close(); rmSync(D, { recursive: true, force: true }); }
}

test('🔧 5회차 fresh24: pt-srv-status · 앱이 다시 열리는 중 + 서버 모드 켜짐 → 손절 공백 · 저절로 열림 · 다음 할 일 (꺼짐·모르는 비트·앱 열기 실패는 그 안내만)', async () => {
  const base = { ok: false, v: 'srv-5.1', up: 90, err: '앱 다시 열리는 중 (크롬)', tg: true };
  let r = await statusWith({ ...base, mode: { on: true, sid: 'abc', phase: 'idle' } });
  assert.match(r.out, /앱: 앱 다시 열리는 중 \(크롬\) · 켜진 지 2분/);
  assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐 · 서버 앱\(크롬\)이 열리는 동안은 손절이 안 나가요 · 보통 1~2분 안에 저절로 열려요 → 1분 뒤 다시 sudo pt-srv-status · 5분 넘게 이러면 이 화면을 캡처해 보여 주세요/);
  r = await statusWith({ ...base, mode: { on: false, phase: 'idle' } }, false);
  assert.doesNotMatch(r.out, /열리는 동안은 손절/);
  r = await statusWith({ ...base, mode: { on: true, unknown: true, phase: 'idle' } });
  assert.doesNotMatch(r.out, /열리는 동안은 손절/);
  r = await statusWith({ ...base, appFail: 2, appFailWhy: '연결 안 됨', mode: { on: true, phase: 'idle' } });
  assert.match(r.out, /⚠ 앱을 못 열어요 \(2번 실패/); assert.doesNotMatch(r.out, /열리는 동안은 손절/);
});

test('🔧 5회차 fresh24: pt-srv-status · 마지막 서버 알림이 안 갔으면 ⚠ + 다음 할 일 · 없으면 예전처럼 "텔레그램: 있음"', async () => {
  const base = { ok: true, ver: 'pt-v228', v: 'srv-5.1', up: 60, beatAt: Date.now(), running: true, positions: [], tg: true, mode: { on: true, sid: 'abc', phase: 'idle' } };
  let r = await statusWith({ ...base, tgFail: { ago: 600, why: '연결 안 됨' } });
  assert.match(r.out, /⚠ 텔레그램: 있음 · 그런데 마지막 서버 알림이 안 갔어요 \(10분 전 · 연결 안 됨\) → sudo pt-keys \(Enter 만 5번\) 로 시험 메시지/);
  assert.doesNotMatch(r.out, /^텔레그램: 있음$/m);
  r = await statusWith({ ...base, tgFail: { ago: 5, why: '401<script>' } });
  assert.match(r.out, /\(0분 전 · 401\)/);
  r = await statusWith({ ...base });
  assert.match(r.out, /^텔레그램: 있음$/m); assert.doesNotMatch(r.out, /알림이 안 갔어요/);
  r = await statusWith({ ...base, tg: false, tgFail: { ago: 1, why: 'x' } });
  assert.match(r.out, /⚠ 텔레그램: 없음/); assert.doesNotMatch(r.out, /알림이 안 갔어요/);
});

test('🔧 5회차 fresh24: runner · 알림 실패를 기억 (텔레그램 값을 바꾸면 지움 · 성공하면 지움) · 상태 extra 에 tgFail (텔레그램이 있을 때만)', async () => {
  const R = readFileSync(path.join(ROOT, 'server/runner.mjs'), 'utf8');
  const a = R.slice(R.indexOf('async function alert('), R.indexOf('\n}\n', R.indexOf('async function alert(')) + 3);
  const logs = [];
  let resp = { ok: false, status: 401 };
  const mk = new Function('env', `let tg = env.tg, tgFail = null; const alertAt = new Map(); const log = s => env.logs.push(s); const fetch = async () => { if (env.resp === 'throw') throw new Error('x'); return env.resp; };
${a}
return { alert, st: () => tgFail };`);
  const env = { tg: { token: 't', chat: '1' }, logs, get resp() { return resp; } };
  const A = mk(env);
  await A.alert('하나', 'k1', 0);
  assert.equal(A.st().why, '401'); assert.ok(A.st().at > 0);
  resp = 'throw'; await A.alert('둘', 'k2', 0);
  assert.equal(A.st().why, '연결 안 됨');
  assert.match(logs.at(-1), /텔레그램 알림이 안 감 \(연결 안 됨\) → .*sudo pt-keys \(Enter 만 5번\)/);
  resp = { ok: true, status: 200 }; await A.alert('셋', 'k3', 0);
  assert.equal(A.st(), null);
  assert.match(R, /\.\.\.\(tg && tgFail \? \{ tgFail: \{ ago: Math\.round\(\(Date\.now\(\) - tgFail\.at\) \/ 1e3\), why: tgFail\.why \} \} : \{\}\)/);
  assert.match(R, /if \(!t2 \|\| !tg \|\| t2\.token !== tg\.token \|\| t2\.chat !== tg\.chat\) tgFail = null; tg = t2;/);
  assert.ok(R.indexOf('let tgFail = null;') < R.indexOf('function readSecrets('), 'readSecrets 보다 앞에 선언 (처음 켤 때 TDZ 오류 없음)');
});

test('🔧 5회차 fresh24: srv-install · 설정 그대로여도 전달 서버가 답이 없으면 다시 켜고 확인 · 안 켜지면 끝 줄 ⚠ + 종료 코드 1', () => {
  const S = readFileSync(path.join(ROOT, 'relay/srv-install.sh'), 'utf8');
  const i = S.indexOf('echo "설정 그대로"'), j = S.indexOf('\nelse\n', i);
  const blk = S.slice(i, j);
  assert.match(blk, /if ! systemctl is-active --quiet pt-relay \|\| \[ "\$\(curl -s -o \/dev\/null -w '%\{http_code\}' --max-time 3 http:\/\/127\.0\.0\.1:8791\/j/);
  assert.match(blk, /systemctl restart pt-relay \|\| true/);
  assert.match(blk, /RELAYBAD=1/);
  assert.ok(S.indexOf("RELAYBAD=''") < i, 'RELAYBAD 는 set -u 앞에서 비워 둠');
  assert.match(S, /\[ -n "\$RELAYBAD" \] && DONE='⚠ 서버 프로그램 설치는 끝 · 전달 서버\(pt-relay\)가 안 켜져요/);
  assert.match(S, /\$DONE \(\$START · \$MTXT\)/);
  assert.match(S, /EOT\n\[ -z "\$RELAYBAD" \] \|\| exit 1\n\}/);
});
