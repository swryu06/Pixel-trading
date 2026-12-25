// 🔧 v228 설치 리허설 fresh22 (새 컨테이너 ubuntu 22.04 · 설치를 apt·Node·크롬·서비스 등록 뒤에 강제로 끊고 다시 돌림 · 가짜 키)
//  첫 설치가 서비스 등록 뒤 · 프로그램 옮기기 전에 끊기면 (pt-srv.service 는 있고 /opt/pt-srv/runner.mjs 는 없음):
//   pt-srv-status 는 '설치 다시' 만 (전에는 'sudo systemctl start pt-srv' 도 같이 → ConditionPathExists 로 아무것도 안 켜짐)
//   pt-keys 는 '아직 안 깔렸어요 · 설치 다시' (전에는 '다시 켬' 이라고 했지만 안 켜짐)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

test('🔧 fresh22: 프로그램 파일 없음(첫 설치 끊김) → pt-srv-status 는 설치 다시만 · 파일 있으면 다시 켜는 법', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'f22-'));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const sd = path.join(D, 'opt'); mkdirSync(sd);
    const fake = path.join(D, 'systemctl');
    writeFileSync(fake, '#!/bin/sh\ncase "$*" in *"is-active pt-srv"*) echo inactive; exit 3;; *"is-active pt-relay"*) echo active;; esac\n', { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: 'http://127.0.0.1:9', PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_SRV_DIR: sd, PT_ETC_DIR: D };
    let r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /서버 프로그램 파일이 없어요 .* sudo bash/);
    assert.doesNotMatch(r.out, /systemctl start pt-srv/);
    writeFileSync(path.join(sd, 'runner.mjs'), '');
    r = await runA('relay/pt-srv-status', [], env);
    assert.doesNotMatch(r.out, /서버 프로그램 파일이 없어요/);
    assert.match(r.out, /서버 프로그램이 꺼져 있어요 · 다시 켜기: sudo systemctl start pt-srv/);
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 fresh22: pt-keys 는 프로그램 파일이 있을 때만 서버 프로그램을 다시 켬 (없으면 설치 다시)', () => {
  const s = read('relay/pt-keys');
  const i = s.indexOf('rs() {'); assert.ok(i > 0);
  const body = s.slice(i, s.indexOf('\n}', i));
  assert.match(body, /systemctl cat pt-srv\.service >\/dev\/null 2>&1 && \[ -f \/opt\/pt-srv\/runner\.mjs \]; then systemctl restart pt-srv; return 0; fi/);
  assert.match(body, /아직 안 깔렸어요/);
  // 유닛의 ConditionPathExists 와 같은 파일을 봄
  assert.match(read('relay/srv-install.sh'), /ConditionPathExists=\$DIR\/runner\.mjs/);
  assert.match(read('relay/srv-install.sh'), /^DIR=\/opt\/pt-srv$/m);
});
