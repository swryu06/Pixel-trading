// 🔧 v228 r3회차: 예전(v227) 서버가 매매 주인인 채 업그레이드가 중간(npm·크롬)에서 멈춤 → 새 도구가 '서버 모드 꺼짐' 으로 보고 끄거나 다시 켜지 않음
//  · 설치: 새 도구는 .new 로 받아만 두고 '예전 주인 → 비트' 뒤에 바꿈 · 도구: /etc/pt-relay/fence-on + lease.json 주인 server = 서버가 주인
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
async function v227Runner() {
  const srv = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(req.url === '/status' ? JSON.stringify({ ok: true, running: true, mode: 'live', positions: [{ m: 'KRW-XRP' }, { m: 'KRW-BTC' }], intents: 0, lease: { holder: 'server', on: true } }) : '{"ok":false}'); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}
function box(holder = 'server') {
  const D = mkdtempSync(path.join(tmpdir(), 'r3l-'));
  const fd = path.join(D, 'fence'); mkdirSync(fd);
  writeFileSync(path.join(D, 'fence-on'), '');
  writeFileSync(path.join(D, 'lease.json'), JSON.stringify({ holder, epoch: 3 }));
  const log = path.join(D, 'sc.log'), fake = path.join(D, 'systemctl');
  writeFileSync(fake, `#!/bin/sh\necho "$@" >> ${log}\n`, { mode: 0o755 });
  const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
  return { D, fd, calls, env: { PT_FLAG_DIR: fd, PT_LEGACY_FENCE: path.join(D, 'fence-on'), PT_LEASE: path.join(D, 'lease.json'), PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_MODE_JSON: path.join(D, 'mode.json') } };
}

test('r3 #3: 업그레이드가 멈춘 v227 주인 서버 → pt-srv-stop --reboot 거절 (--force 만) · pt-fence 는 예전 주인으로 보임 · off --force 도 거절', async () => {
  const R = await v227Runner();
  try {
    const B = box('server'); const env = { ...B.env, PT_SRV_URL: R.url };
    let r = await runA('relay/pt-srv-stop', ['--reboot'], env);
    assert.equal(r.code, 1, r.out); assert.match(r.out, /예전\(v227\) 서버가 매매 주인/); assert.doesNotMatch(r.out, /서버 모드 꺼짐 \(폰이 매매\) → 끕니다/);
    assert.deepEqual(B.calls(), [], '다시 시작 안 함');
    r = await runA('relay/pt-srv-stop', [], env); assert.equal(r.code, 1); assert.deepEqual(B.calls(), []);
    r = await runA('relay/pt-srv-stop', ['--reboot', '--force'], env); assert.equal(r.code, 0); assert.deepEqual(B.calls(), ['reboot']);
    r = await runA('relay/pt-fence', [], env);
    assert.equal(r.code, 0); assert.match(r.out, /예전\(v227\) 서버가 매매 주인 .* 보유 2개/); assert.doesNotMatch(r.out, /꺼짐 \(폰이 매매\)/);
    r = await runA('relay/pt-fence', ['off', '--force', '--yes'], env); assert.equal(r.code, 1); assert.match(r.out, /설치 스크립트를 다시/);
    r = await runA('relay/pt-srv-status', [], env); assert.match(r.out, /예전\(v227\) 서버가 매매 주인/);
    // 주인이 폰 (lease holder phone) 이면 예전처럼 꺼짐 → 끔
    const P = box('phone');
    r = await runA('relay/pt-srv-stop', [], { ...P.env, PT_SRV_URL: R.url }); assert.equal(r.code, 0, r.out); assert.deepEqual(P.calls(), ['stop pt-srv']);
    r = await runA('relay/pt-fence', [], { ...P.env, PT_SRV_URL: R.url }); assert.match(r.out, /📱 서버 모드: 꺼짐/);
  } finally { R.close(); }
});

test('r3 #3: pt-keys 는 예전 주인도 서버 모드처럼 (새 키를 못 읽어도 다시 켜지 않음) · 네 도구 모두 같은 판단', () => {
  for (const f of ['relay/pt-keys', 'relay/pt-srv-stop', 'relay/pt-fence', 'relay/pt-srv-status']) {
    assert.match(read(f), /LEGACY=''; \[ -f "\$\{PT_LEGACY_FENCE:-\/etc\/pt-relay\/fence-on\}" \] && grep -q '"holder" \*: \*"server"' "\$\{PT_LEASE:-\/var\/lib\/pt-srv\/lease\.json\}" 2>\/dev\/null && LEGACY=1/, f);
  }
  assert.match(read('relay/pt-keys'), /if \[ -f "\$\{PT_FLAG_DIR:-\/var\/lib\/pt-fence\}\/mode-on" \] \|\| \[ -n "\$LEGACY" \]; then/);
});

test('r3 #3: 설치 — 새 도구는 받아만 두고 (.new) 예전 주인 → 비트 뒤에 바꿈 (npm·크롬·크롬 시험에서 멈추면 예전 도구 그대로)', () => {
  const s = read('relay/srv-install.sh');
  const dl = s.indexOf('for f in pt-keys pt-srv-status pt-fence pt-srv-stop; do');
  const loop = s.slice(dl, s.indexOf('\ndone\n', dl));
  assert.doesNotMatch(loop, /mv -f "\/usr\/local\/bin\/\$f\.new" "\/usr\/local\/bin\/\$f"\n/, '받는 곳에서 바로 바꾸지 않음 (처음 설치만)');
  assert.match(loop, /\[ -e "\/usr\/local\/bin\/\$f" \] \|\| mv -f/);
  const swap = s.indexOf('\npt_tools_swap  #');
  const fails = [s.indexOf('stage_fail "프로그램 묶음'), s.lastIndexOf('stage_fail "크롬을 못 받았어요"'), s.indexOf('❌ 크롬이 안 켜져요'), s.indexOf('예전(v227) 서버가 매매 주인 → ☁️ 서버 모드 켜짐으로 이어서')];
  for (const i of fails) assert.ok(i > 0 && i < swap, String(i));
  assert.ok(swap < s.indexOf('# 6) 전달 서버 설정 새로 받기'));
});
