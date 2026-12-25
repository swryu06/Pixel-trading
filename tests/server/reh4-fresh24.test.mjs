// 🔧 v228 설치 리허설 4회차 fresh24 (새 컨테이너 ubuntu 24.04 · 4GB · 대표님 순서 · 가짜 키)
//  - pt-keys: Enter 만 눌렀는데 저장된 빗썸 키가 틀림(401) → ❌ · ⚠ · 마지막 줄 '✅ 키 그대로' 로 끝나 괜찮은 것처럼 보였음 → 한 줄 ❌ + 마지막 줄도 ❌
//  - pt-fence: 서버 프로그램이 꺼져 있어도(pt-srv-stop 뒤) '보유 모름 (서버 앱 준비 중 · 1~2분 뒤)' → 꺼짐 · 켜는 법
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };

test('🔧 fresh24(4): pt-keys 저장된 빗썸 키가 틀림(Enter 만) → 종료 5 · ❌ 한 줄 · 새로 넣은 틀린 키는 그대로 4 (저장 안 함)', async () => {
  const src = read('relay/pt-keys');
  const js = between(src, 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'f24d-'));
  const bt = createServer((q, res) => { res.writeHead(401, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { name: 'invalid_access_key', message: 'bad' } })); });
  await new Promise(r => bt.listen(0, '127.0.0.1', r));
  const old = { bithumbKey: 'FAKEKEY_REHEARSAL_123', bithumbSecret: 'FAKESECRET_REHEARSAL_789' };
  let n = 0;
  const run = env => new Promise(res => {
    const F = path.join(D, `s${++n}.json`), T = path.join(D, `t${n}`);
    writeFileSync(F, JSON.stringify(old));
    const c = spawn(process.execPath, ['-e', js], { env: { PATH: process.env.PATH, PT_BITHUMB_URL: `http://127.0.0.1:${bt.address().port}`, PT_F: F, PT_TMP: T, ...env } }); let o = '';
    c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d);
    c.on('close', code => res({ code, o, saved: existsSync(T) }));
  });
  try {
    let r = await run({ PT_K_bithumbKey: '', PT_K_bithumbSecret: '' });
    assert.equal(r.code, 5, r.o); assert.ok(r.saved);
    assert.match(r.o, /^❌ 지금 서버에 저장된 빗썸 키가 틀렸어요 \(invalid_access_key\)[^\n]*\n   → 빗썸 API 관리/m);
    assert.equal((r.o.match(/❌/g) || []).length, 1, r.o); assert.doesNotMatch(r.o, /FAKE/);
    r = await run({ PT_K_bithumbKey: 'NEWFAKE_K', PT_K_bithumbSecret: 'NEWFAKE_S' });
    assert.equal(r.code, 4, r.o); assert.match(r.o, /❌ 빗썸 키가 틀렸어요/);
  } finally { bt.close(); rmSync(D, { recursive: true, force: true }); }
  // 셸: 5 → 3 과 같은 길(키 읽히기·꺼진 서버 켜기는 그대로) · '✅ 키 그대로' 대신 '⚠' · 끝에 ❌
  assert.match(src, /BADK=''; \[ "\$SAME" = 5 \] && \{ SAME=3; BADK=1; \}\ncase "\$SAME" in 0\|3\)/);
  const blk = between(src, 'if [ "$SAME" = 3 ]; then', '# 서버가 켜져 있으면 끄지 않고');
  assert.doesNotMatch(blk, /✅ 키 그대로/); assert.equal((blk.match(/\$OKS 키 그대로/g) || []).length, 4);
  assert.match(src, /OKS='⚠'\n  trap '[^\n]*❌ 빗썸 키가 틀린 채예요/);
  assert.equal(spawnSync('sh', ['-n', path.join(ROOT, 'relay/pt-keys')]).status, 0);
});

test('🔧 fresh24(4): pt-fence 상태 · 서버 프로그램이 꺼져 있으면 "준비 중" 대신 꺼짐 · 켜는 법', () => {
  const D = mkdtempSync(path.join(tmpdir(), 'f24e-'));
  try {
    const bin = path.join(D, 'bin'); mkdirSync(bin); mkdirSync(path.join(D, 'flag')); mkdirSync(path.join(D, 'srv')); mkdirSync(path.join(D, 'etc'));
    writeFileSync(path.join(D, 'srv', 'runner.mjs'), '');
    const run = (st, on) => {
      writeFileSync(path.join(bin, 'systemctl'), `#!/bin/sh\n[ "$1" = is-active ] && { echo ${st}; [ ${st} = active ]; exit $?; }\nexit 0\n`, { mode: 0o755 });
      if (on) writeFileSync(path.join(D, 'flag', 'mode-on'), ''); else rmSync(path.join(D, 'flag', 'mode-on'), { force: true });
      const r = spawnSync('sh', [path.join(ROOT, 'relay/pt-fence'), 'status'], { encoding: 'utf8', env: { PATH: `${bin}:${process.env.PATH}`, PT_NOROOT: 1, PT_FLAG_DIR: path.join(D, 'flag'), PT_SRV_DIR: path.join(D, 'srv'), PT_ETC_DIR: path.join(D, 'etc'), PT_MODE_JSON: path.join(D, 'none.json'), PT_SRV_URL: 'http://127.0.0.1:1', PT_TOKEN_FILE: path.join(D, 'tok') } });
      assert.equal(r.status, 0, r.stderr); return r.stdout;
    };
    for (const st of ['inactive', 'failed']) {
      assert.match(run(st, false), /서버 앱 보유 모름 \(서버 프로그램이 꺼져 있어요 · 켜기: sudo systemctl start pt-srv/);
      assert.match(run(st, true), /☁️ 서버 모드: 켜짐[^\n]*보유 모름 \(서버 프로그램이 꺼져 있어요 · 켜기: sudo systemctl start pt-srv/);
    }
    for (const st of ['active', 'activating']) assert.match(run(st, false), /보유 모름 \(서버 앱 준비 중 · 1~2분 뒤 sudo pt-fence\)/);
  } finally { rmSync(D, { recursive: true, force: true }); }
});
