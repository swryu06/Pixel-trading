// 🔧 v228 설치 리허설 5회차 upgrade (새 컨테이너 ubuntu 24.04 · 서버 모드 켜짐 + 가짜 보유 · 가짜 키로 재현한 뒤 고침)
//  1) pt-keys: ☁️ 서버 모드 켜짐(서버가 보유의 손절을 냄)에 새 빗썸 키가 허용 IP 없음(NotAllowIP)·확인 못 함이어도 '키는 저장함' →
//     서버가 바로 새 키로 바꿔 손절·매도 주문이 빗썸에서 막힐 수 있었음 (잘 되던 예전 키는 사라짐)
//     → 서버 모드 켜짐이면 확인 안 된 새 빗썸 키는 저장 안 함 · 예전 키로 계속 · 텔레그램·Claude 칸은 그대로 저장
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const OLD = { bithumbKey: 'FAKEKEY_REHEARSAL_123_OLD', bithumbSecret: 'FAKESECRET_REHEARSAL_789_OLD', relayKey: 'R' };

test('🔧 5회차 upgrade: pt-keys 서버 모드 켜짐 + 확인 안 된 새 빗썸 키 → 저장 안 함 · 예전 키로 계속', async () => {
  const js = between(read('relay/pt-keys'), 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'r5u-'));
  let mode = 'ip';
  const bt = createServer((q, r) => {
    if (mode === 'ok') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('[]'); }
    if (mode === 'busy') { r.writeHead(503); return r.end('{}'); }
    r.writeHead(401, { 'content-type': 'application/json' }); r.end(JSON.stringify({ error: { name: 'NotAllowIP', message: 'ip not allowed' } }));
  });
  bt.on('connection', c => { if (mode === 'down') c.destroy(); });
  await new Promise(r => bt.listen(0, '127.0.0.1', r));
  const F = path.join(D, 's.json'), T = path.join(D, 't'), FLAG = path.join(D, 'mode-on'), NOFLAG = path.join(D, 'nope');
  const run = env => new Promise(res => {
    writeFileSync(F, JSON.stringify(OLD)); rmSync(T, { force: true });
    const c = spawn(process.execPath, ['-e', js], { env: { PATH: process.env.PATH, PT_F: F, PT_TMP: T, PT_IP: '13.124.119.8', PT_BITHUMB_URL: `http://127.0.0.1:${bt.address().port}`, PT_TG_URL: 'http://127.0.0.1:1', PT_K_relayKey: 'R', PT_K_bithumbKey: 'FAKEKEY_REHEARSAL_123_NEW', PT_K_bithumbSecret: 'FAKESECRET_REHEARSAL_789_NEW', ...env } });
    let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d);
    c.on('close', code => { let s = null; try { s = JSON.parse(readFileSync(T, 'utf8')); } catch {} res({ code, o, s }); });
  });
  try {
    // 서버 모드 켜짐 + 허용 IP 없음 → 예전 키 그대로 (7 = 나머지도 그대로)
    writeFileSync(FLAG, '{}');
    let r = await run({ PT_FLAG: FLAG });
    assert.equal(r.code, 7, r.o);
    assert.equal(r.s.bithumbKey, OLD.bithumbKey); assert.equal(r.s.bithumbSecret, OLD.bithumbSecret);
    assert.match(r.o, /❌ 새 빗썸 키를 저장하지 않았어요 \(빗썸 허용 IP 에 이 서버 IP \(13\.124\.119\.8\) 가 없음 · NotAllowIP\)\n   ☁️ 서버 모드가 켜져 있어[^\n]*예전 빗썸 키로 계속 매매\n   → 빗썸 → API 관리 → 새 키의 허용 IP 에 13\.124\.119\.8 를 넣은 뒤 sudo pt-keys 1·2번 칸에 새 키를 다시/);
    assert.doesNotMatch(r.o, /키는 저장함/);
    assert.doesNotMatch(r.o, /FAKE/);
    // 텔레그램은 바꾸면 그것만 저장 (8)
    r = await run({ PT_FLAG: FLAG, PT_K_tgToken: '123456789:AAFAKETG_REHEARSAL_555abcdefghijklmnopq', PT_K_tgChat: '12345678' });
    assert.equal(r.code, 8, r.o);
    assert.equal(r.s.bithumbKey, OLD.bithumbKey); assert.equal(r.s.tgChat, '12345678');
    // 빗썸이 답 없음·바쁨도 같음 (확인 못 한 키로 바꾸지 않음)
    mode = 'down'; r = await run({ PT_FLAG: FLAG });
    assert.equal(r.code, 7, r.o); assert.equal(r.s.bithumbKey, OLD.bithumbKey); assert.match(r.o, /빗썸에 연결이 안 돼 확인 못 함[\s\S]*5분 뒤 sudo pt-keys 1·2번 칸에 새 키를 다시/);
    mode = 'busy'; r = await run({ PT_FLAG: FLAG });
    assert.equal(r.code, 7, r.o); assert.equal(r.s.bithumbKey, OLD.bithumbKey); assert.match(r.o, /빗썸 503 · 확인 못 함/);
    // 확인되면 서버 모드 켜짐이어도 바꿈
    mode = 'ok'; r = await run({ PT_FLAG: FLAG });
    assert.equal(r.code, 0, r.o); assert.equal(r.s.bithumbKey, 'FAKEKEY_REHEARSAL_123_NEW');
    // 서버 모드 꺼짐(폰이 매매)이면 예전처럼 저장 + 알림
    mode = 'ip'; r = await run({ PT_FLAG: NOFLAG });
    assert.equal(r.code, 0, r.o); assert.equal(r.s.bithumbKey, 'FAKEKEY_REHEARSAL_123_NEW'); assert.match(r.o, /키는 저장함/);
    // 처음 넣는 키(예전 키 없음)는 서버 모드와 상관없이 저장
    writeFileSync(F, '{}');
    r = await new Promise(res => { const c = spawn(process.execPath, ['-e', js], { env: { PATH: process.env.PATH, PT_F: F, PT_TMP: T, PT_FLAG: FLAG, PT_BITHUMB_URL: `http://127.0.0.1:${bt.address().port}`, PT_K_bithumbKey: 'K1', PT_K_bithumbSecret: 'S1' } }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', code => res({ code, o })); });
    assert.equal(r.code, 0, r.o);
  } finally { bt.close(); rmSync(D, { recursive: true, force: true }); }
});

test('🔧 5회차 upgrade: pt-keys 셸 — 7·8 은 저장하되 마지막 줄 ❌ 새 빗썸 키는 저장 안 함', () => {
  const s = read('relay/pt-keys');
  assert.match(s, /KEPT=''; \[ "\$SAME" = 7 \] && \{ SAME=3; KEPT=1; \}; \[ "\$SAME" = 8 \] && \{ SAME=0; KEPT=1; \}/);
  assert.match(s, /❌ 새 빗썸 키는 저장 안 함 · 예전 빗썸 키로 계속/);
});

//  2) pt-srv-stop: 설치가 뒤에서 도는 중(SSH 끊김 뒤 다시 접속)에 --reboot 하면 설치가 크롬 받기 중에 끊겼음 → 설치 중이면 거절 (--force 만 그대로)
//  3) pt-srv-status: 설치 기록이 ✅·❌ 없이 끝났으면(중간에 끊김) ⚠ + 설치 다시 · 설치 중이면 ⏳
import { execFile as ef2, spawn as sp2 } from 'node:child_process';
import { promisify as pf2 } from 'node:util';
import { chmodSync as ch2 } from 'node:fs';
const runB = async (f, args, env) => { try { const r = await pf2(ef2)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
const hasFlock = (() => { try { return !!process.env.PATH.split(':').find(d => { try { readFileSync(path.join(d, 'flock')); return true; } catch { return false; } }); } catch { return false; } })();

test('🔧 5회차 upgrade: pt-srv-stop 설치 중이면 끄기·다시 시작 거절 · pt-srv-status ⏳ / 끊긴 설치 ⚠', { skip: hasFlock ? false : 'flock 없음' }, async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r5us-'));
  const sc = path.join(D, 'systemctl'); writeFileSync(sc, `#!/bin/sh\necho "$*" >> ${D}/calls\ncase "$1" in is-active) echo active ;; is-enabled) echo enabled ;; esac\n`); ch2(sc, 0o755);
  const lock = path.join(D, 'inst.lock'), log = path.join(D, 'inst.log'); writeFileSync(lock, '');
  const env = { PT_SYSTEMCTL: sc, PT_FLAG_DIR: D, PT_SRV_URL: 'http://127.0.0.1:1', PT_TOKEN_FILE: path.join(D, 'nope'), PT_INST_LOCK: lock, PT_INST_LOG: log, PT_ETC_DIR: D, PT_SRV_DIR: D };
  const holder = sp2('flock', ['-o', lock, 'sleep', '30']); await new Promise(r => setTimeout(r, 300));
  try {
    let r = await runB('relay/pt-srv-stop', ['--reboot'], env);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /⏳ 서버 설치가 아직 돌고 있어요[^\n]*지금 다시 시작하면 설치가 중간에 끊겨요 · 아무것도 안 했어요\n   결과 보기: sudo tail -n 40 \/var\/log\/pt-srv-install\.log · ✅ 나 ❌ 로 끝난 뒤 다시: sudo pt-srv-stop --reboot/);
    r = await runB('relay/pt-srv-stop', [], env); assert.equal(r.code, 1); assert.match(r.out, /지금 끄면 설치가/); assert.doesNotMatch(r.out, /끄면1|하면1/);
    assert.throws(() => readFileSync(path.join(D, 'calls'), 'utf8').match(/reboot|stop/) || (() => { throw new Error('none'); })());
    r = await runB('relay/pt-srv-stop', ['--reboot', '--force'], env); assert.equal(r.code, 0, r.out); assert.match(readFileSync(path.join(D, 'calls'), 'utf8'), /reboot/);
    writeFileSync(path.join(D, 'runner.mjs'), '');
    r = await runB('relay/pt-srv-status', [], env); assert.match(r.out, /⏳ 서버 설치가 돌고 있어요/);
  } finally { holder.kill(); }
  await new Promise(r => setTimeout(r, 300));
  // 설치가 끝났으면 (잠금 풀림) 그대로 진행 · 끊긴 기록이면 ⚠
  writeFileSync(log, '== 프로그램 받기\n\n== 크롬 설치 (몇 분 걸림)\n');
  let r = await runB('relay/pt-srv-status', [], env);
  assert.match(r.out, /⚠ 지난 설치가 끝나지 않고 끊겼어요[^\n]*설치 한 줄을 다시: curl -fsSL/); assert.doesNotMatch(r.out, /⏳/);
  writeFileSync(log, '...\n✅ 24시간 매매 서버 설치 끝 (켜짐)\n'); r = await runB('relay/pt-srv-status', [], env); assert.doesNotMatch(r.out, /끊겼어요|⏳ 서버 설치/);
  writeFileSync(log, '...\n❌ 크롬이 안 켜져요\n'); r = await runB('relay/pt-srv-status', [], env); assert.doesNotMatch(r.out, /끊겼어요/);
  r = await runB('relay/pt-srv-stop', [], env); assert.equal(r.code, 0, r.out); assert.match(r.out, /📱 서버 모드 꺼짐/);
  rmSync(D, { recursive: true, force: true });
});

//  4) pt-srv-status: 전달 서버 비밀번호를 바꾼 뒤 서버 앱 사본(secrets.json relayKey)이 다르면 ⚠ + sudo pt-keys · 같으면 조용
//     relay/install.sh: 서버 모드가 깔려 있으면 비밀번호를 바꾼 뒤 할 일을 알려 줌
test('🔧 5회차 upgrade: pt-srv-status 전달 서버 비밀번호 사본이 다르면 ⚠ (값은 안 나옴) · install.sh 안내', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r5ur-'));
  try {
    const sc = path.join(D, 'systemctl'); writeFileSync(sc, '#!/bin/sh\ncase "$1" in is-active) echo active ;; is-enabled) echo enabled ;; esac\n'); ch2(sc, 0o755);
    const sec = path.join(D, 'secrets.json'), rk = path.join(D, 'key');
    writeFileSync(sec, JSON.stringify({ bithumbKey: 'FAKEKEY_REHEARSAL_123', relayKey: 'FAKERELAY_REHEARSAL_456' })); ch2(sec, 0o644);
    writeFileSync(rk, 'FAKERELAY_REHEARSAL_456_NEW');
    writeFileSync(path.join(D, 'runner.mjs'), '');
    const env = { PT_SYSTEMCTL: sc, PT_SECRETS_FILE: sec, PT_RELAY_KEY_FILE: rk, PT_SRV_USER: 'nobody-x', PT_ETC_DIR: D, PT_SRV_DIR: D, PT_SRV_URL: 'http://127.0.0.1:1', PT_FLAG_DIR: D, PT_TOKEN_FILE: path.join(D, 'nope'), PT_INST_LOCK: path.join(D, 'l'), PT_INST_LOG: path.join(D, 'g') };
    let r = await runB('relay/pt-srv-status', [], env);
    assert.match(r.out, /⚠ 서버 앱이 가진 전달 서버 비밀번호가 지금 것과 달라요[^\n]*서버 주문\(손절 포함\)이 전달 서버에서 막혀요[^\n]*sudo pt-keys \(Enter 만 5번\)/);
    assert.doesNotMatch(r.out, /FAKE/);
    writeFileSync(rk, 'FAKERELAY_REHEARSAL_456\n');
    r = await runB('relay/pt-srv-status', [], env); assert.doesNotMatch(r.out, /비밀번호가 지금 것과 달라요/);
  } finally { rmSync(D, { recursive: true, force: true }); }
  assert.match(read('relay/install.sh'), /if \[ -s \/etc\/pt-srv\/secrets\.json \]; then\n  echo "⚠ ☁️ 서버 모드가 깔려 있어요 → 전달 서버 비밀번호를 바꿨다면 지금: sudo pt-keys \(Enter 만 5번\) → sudo systemctl restart pt-relay/);
});
