// 🔧 v228 설치 리허설 (업그레이드 · 도커 · 가짜 키): 지우기 한 줄 · 모르는 비트 다음 할 일 · 설치 끝 문구
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

test('🔧 지우기: 한 줄 · 비트가 켜져 있거나 pt-srv-stop 이 거절하면 아무것도 안 지움 (여러 줄 붙여 넣기 금지)', async () => {
  const md = read('server/README.md');
  const sec = md.slice(md.indexOf('## 서버 모드 지우기'), md.indexOf('## 🆘'));
  const blocks = sec.split('```').filter((_, i) => i % 2 === 1).map(b => b.trim());
  assert.equal(blocks.length, 1);
  const lines = blocks[0].split('\n');
  assert.equal(lines.length, 1, '붙여 넣는 명령은 한 줄');
  // 진짜로 돌려 봄: sudo · pt-srv-stop · systemctl · rm 을 가짜로 (지우는 대신 기록만)
  const D = mkdtempSync(path.join(tmpdir(), 'uninst-'));
  const bin = path.join(D, 'bin'); mkdirSync(bin);
  const fd = path.join(D, 'fence'); mkdirSync(fd);
  const log = path.join(D, 'log');
  writeFileSync(path.join(bin, 'sudo'), '#!/bin/sh\nexec "$@"\n', { mode: 0o755 });
  writeFileSync(path.join(bin, 'pt-srv-stop'), `#!/bin/sh\necho stop >> ${log}\nexit $(cat ${D}/stoprc)\n`, { mode: 0o755 });
  writeFileSync(path.join(bin, 'systemctl'), `#!/bin/sh\necho "systemctl $*" >> ${log}\n`, { mode: 0o755 });
  writeFileSync(path.join(bin, 'rm'), `#!/bin/sh\necho "rm $*" >> ${log}\n`, { mode: 0o755 });
  const c = lines[0].replaceAll('/var/lib/pt-fence/mode-on', path.join(fd, 'mode-on'));
  const run = async () => { writeFileSync(log, ''); try { const o = await promisify(execFile)('sh', ['-c', c], { env: { PATH: `${bin}:${process.env.PATH}` } }); return { code: 0, out: o.stdout, log: readFileSync(log, 'utf8') }; } catch (e) { return { code: e.code, out: String(e.stdout), log: readFileSync(log, 'utf8') }; } };
  // 1) 비트 켜짐 → 끄지도 지우지도 않음
  writeFileSync(path.join(fd, 'mode-on'), '{}'); writeFileSync(path.join(D, 'stoprc'), '0');
  let r = await run(); assert.notEqual(r.code, 0); assert.equal(r.log, ''); assert.match(r.out, /서버 모드가 아직 켜져 있어요/);
  // 2) 비트 꺼짐 · pt-srv-stop 거절 → 지우지 않음
  unlinkSync(path.join(fd, 'mode-on')); writeFileSync(path.join(D, 'stoprc'), '1');
  r = await run(); assert.notEqual(r.code, 0); assert.equal(r.log.trim(), 'stop');
  // 3) 다 됨 → 끄기 · 지우기
  writeFileSync(path.join(D, 'stoprc'), '0');
  r = await run(); assert.equal(r.code, 0);
  assert.match(r.log, /systemctl disable --now pt-srv pt-srv-watch.timer/);
  assert.match(r.log, /rm -rf \/etc\/pt-srv \/var\/lib\/pt-srv \/opt\/pt-srv \/opt\/pt-srv.next/);
  assert.match(sec, /sudo pt-fence off --force/);
});

async function fakeRunner(body) {
  const srv = http.createServer((q, s) => { s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(body)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}

test('🔧 pt-srv-status: 모르는 비트면 다음 할 일 (pt-fence off --force) · \'지금 끄면 손절\' 은 안 보임', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'unk-'));
  const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
  const fake = path.join(D, 'systemctl'); writeFileSync(fake, '#!/bin/sh\necho active\n', { mode: 0o755 });
  const body = { ok: true, ver: 'v228', v: 'srv-5.1', up: 60, running: false, positions: [], mode: { on: true, sid: 'unknown', phase: 'idle', unknown: true } };
  const env = { PT_FLAG_DIR: fd, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake };
  const R = await fakeRunner(body);
  try {
    const r = await runA('relay/pt-srv-status', [], { ...env, PT_SRV_URL: R.url });
    assert.match(r.out, /모르는 서버 모드 비트예요 .*sudo pt-fence off --force/);
    assert.doesNotMatch(r.out, /지금 끄면\(systemctl stop\)/);
  } finally { R.close(); }
  const R2 = await fakeRunner({ ...body, running: true, mode: { on: true, sid: 'a1b2c3d4e5f60718', phase: 'idle' } });
  try {
    const r = await runA('relay/pt-srv-status', [], { ...env, PT_SRV_URL: R2.url });
    assert.match(r.out, /지금 끄면\(systemctl stop\)/);
    assert.doesNotMatch(r.out, /모르는 서버 모드 비트/);
  } finally { R2.close(); }
});

test('🔧 설치 끝: 모르는 비트면 \'서버가 매매\' 라고 안 함 · 이미 켜져 있으면 6번(서버 모드 켜기)은 건너뜀', () => {
  const s = read('relay/srv-install.sh');
  const i = s.indexOf("MTXT='☁️ 서버 모드 켜짐 (서버가 매매)'");
  const blk = s.slice(i, s.indexOf('✅ 24시간 매매 서버 설치 끝', i));
  assert.match(blk, /\*'"unknown":true'\*\) \[ -f "\$FDIR\/mode-on" \] && MTXT='⚠ 서버가 모르는 서버 모드 비트/);
  assert.match(blk, /S6='\(이미 켜져 있으면 건너뜀\)'/);
  assert.match(s, / 6\. 폰 앱 새로 고침 → ⚙ ☁️ 서버 모드 켜기 \$S6/);
});

test('🔧 시작 스크립트(user-data)에 남는 전달 서버 비밀번호: README 에 알림 · 서버 앱은 메타데이터 주소를 못 읽음', () => {
  const md = read('server/README.md');
  const sec = md.slice(md.indexOf('## 보안'), md.indexOf('## 두 곳이'));
  assert.match(sec, /라이트세일 시작 스크립트\*\*\(인스턴스 user-data\)/);
  assert.match(sec, /예전 값이 거기 남습니다/);
  assert.match(sec, /169\.254\.169\.254/);
  const sh = read('relay/srv-install.sh');
  const unit = sh.slice(sh.indexOf('ConditionPathExists=$DIR/runner.mjs'), sh.indexOf('[Install]', sh.indexOf('ConditionPathExists=$DIR/runner.mjs')));
  assert.match(unit, /\nUser=pt-srv\n/);
  assert.match(unit, /\nIPAddressDeny=169\.254\.169\.254\n/, 'pt-srv 유닛이 메타데이터 주소를 막음');
  // 설치 스크립트가 그 비밀번호를 시작 스크립트에 넣는다는 전제가 바뀌면 이 알림도 다시 봐야 함
  assert.match(read('relay/install.sh'), /시작 스크립트\(Launch script \/ User data\)/);
});
