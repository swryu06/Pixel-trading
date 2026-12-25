// 🔧 v228 설치 리허설 3회차 'upgrade' (새 컨테이너 ubuntu 24.04 · 서버 모드 켜짐 + 가짜 보유 → 다시 깔기 · pt-keys · pt-srv-stop · 재부팅 · 자동 보안 업데이트 · Caddy 다시 켜기 · 지우기 → 다시 깔기 · 가짜 키)
//  1) README '서버 모드 지우기' 뒤 sudo pt-fence: '켜기: 폰 ⚙ 서버 모드 켜기' · '보유 ?개' (깔려 있지 않아 켜기가 안 됨)
//     · 비트만 남았을 때(여러 줄로 붙여 넣어 지움): '서버가 매매 · pt-srv-stop --reboot' → 이제 '깔려 있지 않음' / '비트만 남음 → 직접 판 뒤 pt-fence off --force'
//  2) pt-srv-stop 이 보유가 있어 거절할 때 '급하면 --force (… 1~2분 손절 공백)' · 하지만 --force 만이면 저절로 안 켜짐 (감시도 꺼진 서비스는 안 켬)
//     → 손절 공백이 'systemctl start pt-srv 를 칠 때까지' 임을 알림 · --reboot 와 같이 쓸 때만 1~2분
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

test('🔧 reh3 upgrade: 지운 뒤 pt-fence 는 \'깔려 있지 않음\' · 비트만 남으면 직접 판 뒤 off --force', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r3u-'));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: 'http://127.0.0.1:9', PT_TOKEN_FILE: path.join(D, 'none'), PT_MODE_JSON: path.join(D, 'none.json'), PT_SRV_DIR: path.join(D, 'opt'), PT_ETC_DIR: path.join(D, 'gone') };
    let r = await runA('relay/pt-fence', [], env);
    assert.equal(r.code, 0);
    assert.match(r.out, /서버 모드가 깔려 있지 않아요/); assert.match(r.out, /srv-install\.sh \| sudo bash/);
    assert.doesNotMatch(r.out, /켜기: 폰|보유 \?개/);
    writeFileSync(path.join(fd, 'mode-on'), '{}');
    r = await runA('relay/pt-fence', ['status'], env);
    assert.match(r.out, /비트\)만 남았어요/); assert.match(r.out, /직접 판 뒤: sudo pt-fence off --force/);
    assert.doesNotMatch(r.out, /서버가 매매|pt-srv-stop --reboot/);
    mkdirSync(path.join(D, 'gone'));  // 깔려 있음 → 예전 그대로
    r = await runA('relay/pt-fence', [], env);
    assert.match(r.out, /☁️ 서버 모드: 켜짐 \(서버가 매매/);
    rmSync(path.join(fd, 'mode-on'));
    r = await runA('relay/pt-fence', [], env);
    assert.match(r.out, /📱 서버 모드: 꺼짐 \(폰이 매매\) · 서버 앱 보유/); assert.match(r.out, /켜기: 폰/);
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 reh3 upgrade: pt-srv-stop 거절 안내 · --force 만이면 \'저절로 안 켜짐\' (1~2분 아님) · --reboot 면 1~2분', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r3s-'));
  const srv = createServer((q, s) => { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ ok: true, positions: [{ market: 'KRW-XRP' }], intents: 0, mode: { on: true, phase: 'idle' } })); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
    const fake = path.join(D, 'systemctl'); writeFileSync(fake, '#!/bin/sh\necho "SYSTEMCTL $*"\n', { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: `http://127.0.0.1:${srv.address().port}`, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake };
    let r = await runA('relay/pt-srv-stop', [], env);
    assert.equal(r.code, 1); assert.match(r.out, /보유 1개/);
    assert.match(r.out, /급하면 --force \(보유를 가진 채 끔 · sudo systemctl start pt-srv 로 켤 때까지 손절 공백 · 저절로 안 켜짐/);
    assert.doesNotMatch(r.out, /1~2분 손절 공백/); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = await runA('relay/pt-srv-stop', ['--reboot'], env);
    assert.equal(r.code, 1); assert.match(r.out, /다시 켜지는 1~2분 손절 공백/); assert.doesNotMatch(r.out, /SYSTEMCTL/);
    r = await runA('relay/pt-srv-stop', ['--force'], env);
    assert.equal(r.code, 0); assert.match(r.out, /저절로 안 켜져요 · sudo systemctl start pt-srv/); assert.match(r.out, /SYSTEMCTL stop pt-srv/);
    r = await runA('relay/pt-srv-stop', ['--force', '--reboot'], env);
    assert.equal(r.code, 0); assert.match(r.out, /다시 켜지면\(1~2분\) 서버가 이어서/); assert.match(r.out, /SYSTEMCTL reboot/);
  } finally { srv.close(); rmSync(D, { recursive: true, force: true }); }
});
