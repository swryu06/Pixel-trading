// 🔧 v228 설치 리허설 2회차 fresh24 (새 컨테이너 ubuntu 24.04 · 4GB · 대표님 순서 그대로 · 가짜 키)
//  - 설치가 SSH 끊김으로 뒤에서 도는 동안 sudo pt-keys (README 5번) → 전에는 '서버 앱이 답이 없어 → pt-srv-stop --reboot' (재부팅하면 설치가 끊김)
//    또는 '아직 안 깔렸어요 → 설치 다시' → 이제 '설치가 아직 돌고 있어요 · 끝나면 서버가 이 키를 읽어요' 만 하고 서버 프로그램은 안 건드림
//  - pt-keys: 빗썸 5xx 면 다음 할 일 · 연결 안 됨이면 서버 IP 를 보여 줌
//  - runner: pt-keys 로 키를 다시 읽으면 최근 기록에 남김 (전에는 '키 파일 없음: sudo pt-keys 로 넣으세요' 가 마지막 기록으로 남아 헷갈림)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };

test('🔧 fresh24(2): pt-keys 는 설치가 돌고 있으면(잠금) 서버 프로그램을 건드리지 않고 기다리라고 함', async () => {
  const s = read('relay/pt-keys');
  const blk = 'IL=/var/log/pt-srv-install.lock' + between(s, 'IL=/var/log/pt-srv-install.lock', '\nfi\n') + '\nfi\n';
  // 잠금 블록은 키를 저장한 뒤 · 서버 프로그램을 다시 읽히거나 켜기 전에
  assert.ok(s.indexOf('mv -f "$TMP" "$F"') < s.indexOf(blk.split('\n')[0]) && s.indexOf(blk.split('\n')[0]) < s.indexOf('if [ "$SAME" = 3 ]'));
  assert.match(blk, /설치가 아직 돌고 있어요/); assert.doesNotMatch(blk, /reboot|systemctl/);
  // srv-install.sh 와 같은 잠금 파일
  assert.match(read('relay/srv-install.sh'), /^INSTLOCK=\/var\/log\/pt-srv-install\.lock$/m);
  const D = mkdtempSync(path.join(tmpdir(), 'f24b-'));
  try {
    const L = path.join(D, 'lock'), sh = blk.replace('IL=/var/log/pt-srv-install.lock', `IL=${L}`) + 'echo NOT_RUNNING\n';
    let r = spawnSync('sh', ['-c', sh]); // 잠금 파일 없음 = 설치 안 돎
    assert.match(String(r.stdout), /NOT_RUNNING/);
    writeFileSync(L, '');
    r = spawnSync('sh', ['-c', sh]); // 파일만 있고 아무도 안 잡음 = 지난 설치가 끝남
    assert.match(String(r.stdout), /NOT_RUNNING/);
    if (spawnSync('sh', ['-c', 'command -v flock']).status === 0) {
      const h = spawn('flock', [L, 'sleep', '5']); await new Promise(res => setTimeout(res, 300));
      try {
        r = spawnSync('sh', ['-c', sh]);
        assert.doesNotMatch(String(r.stdout), /NOT_RUNNING/); assert.match(String(r.stdout), /설치가 아직 돌고 있어요[\s\S]*sudo tail -n 40 \/var\/log\/pt-srv-install\.log/);
        assert.equal(r.status, 0);
      } finally { h.kill(); }
    }
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 fresh24(2): pt-keys 빗썸 5xx → 다음 할 일 · 연결 안 됨 → 서버 IP 보임 (키 값은 안 나옴)', async () => {
  const js = between(read('relay/pt-keys'), 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'f24k-'));
  const srv = createServer((q, res) => { res.writeHead(503, { 'content-type': 'text/plain' }); res.end('busy'); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try {
    const env = { PATH: process.env.PATH, PT_F: path.join(D, 's.json'), PT_TMP: path.join(D, 't'), PT_IP: '13.124.119.8', PT_K_bithumbKey: 'FAKEKEY_REHEARSAL_123', PT_K_bithumbSecret: 'FAKESECRET_REHEARSAL_789' };
    const run = url => new Promise(res => { const c = spawn(process.execPath, ['-e', js], { env: { ...env, PT_BITHUMB_URL: url } }); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', code => res({ code, o })); });
    let r = await run(`http://127.0.0.1:${srv.address().port}`);
    assert.equal(r.code, 0, r.o);
    assert.match(r.o, /빗썸 키를 확인 못 함 \(빗썸 503\) · 저장은 함\n   → .*5분 뒤 sudo pt-keys \(Enter 만 5번\) 로 다시 확인/);
    r = await run('http://127.0.0.1:1');
    assert.match(r.o, /빗썸에 연결이 안 돼 키를 확인 못 함 · 저장은 함\n   → 빗썸이 잠깐 안 되거나 서버 인터넷 문제예요[^\n]*5분 뒤 sudo pt-keys/); // 고침 4: 연결 실패는 허용 IP 탓이 아님
    assert.doesNotMatch(r.o, /허용 IP 에 이 서버 IP/);
    assert.doesNotMatch(r.o, /FAKE/);
  } finally { srv.close(); rmSync(D, { recursive: true, force: true }); }
});

test('🔧 fresh24(2): runner 는 pt-keys 로 키를 다시 읽으면 최근 기록에 남김', () => {
  const rn = read('server/runner.mjs');
  const body = between(rn, 'async function keys() {', '\n}');
  assert.match(body, /log\(ok \? '키 다시 읽음 \(sudo pt-keys\)'/);
  assert.match(body, /return ok \? '키 다시 읽음' : '앱이 답 없음';/); // pt-keys 가 보는 답은 그대로
});
