// 🔧 v228 설치 리허설 2회차 'upgrade' (새 컨테이너 ubuntu 24.04 · 설치 → 서버 모드 켜짐 + 가짜 보유 → 다시 깔기 · pt-keys · pt-srv-stop · 재부팅 · 되돌리기 · 지우기 · 가짜 키)
//  1) pt-srv-stop --force(보유 1개) 뒤 sudo pt-keys (Enter 만): '서버 앱이 답이 없어 · 1~2분 뒤 다시 · 보유 0 일 때 --reboot' 라고만 하고 꺼진 채 둠
//     (보유가 있으면 0 이 될 일이 없고 그동안 아무도 손절을 안 봄) → 이제 꺼져 있으면 켬 (키가 바뀌었을 때와 같게)
//  2) README '서버 모드 지우기' 뒤 남은 도구: pt-keys 는 영어 node 오류(ENOENT /etc/pt-srv/secrets.json.tmp) · pt-srv-status 는 '설치가 끊겼어요 · sudo pt-keys'
//     · pt-srv-stop 은 영어 'Unit pt-srv.service not loaded' → 이제 '서버 모드가 깔려 있지 않아요'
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

test('🔧 reh2 upgrade: pt-keys (키 그대로) 는 꺼진 서버 프로그램을 켬 · rs 는 그 앞에 있음 · 지운 뒤에는 node 앞에서 멈춤', () => {
  const s = read('relay/pt-keys');
  const iEtc = s.indexOf('[ -d /etc/pt-srv ] ||'), iNode = s.indexOf("node -e '"), iRs = s.indexOf('rs() {'), iSame = s.indexOf('if [ "$SAME" = 3 ]; then');
  assert.ok(iEtc > 0 && iEtc < iNode, '/etc/pt-srv 확인이 node 앞'); assert.match(s, /서버 모드가 깔려 있지 않아요/);
  assert.ok(iRs > 0 && iRs < iSame, 'rs 가 SAME 블록보다 앞 (sh 는 부르기 전에 정의돼야 함)');
  const same = s.slice(iSame, s.indexOf('\nfi\n', iSame));
  const iOff = same.indexOf('if ! systemctl is-active --quiet pt-srv; then'), iCurl = same.indexOf('{"cmd":"keys"}');
  assert.ok(iOff > 0 && iOff < iCurl, '꺼져 있으면 키 읽히기 전에 켬');
  assert.match(same.slice(iOff, iCurl), /\n    rs\n    echo "\$OKS 키 그대로 · 꺼져 있던 서버 프로그램을 켰어요/);
  assert.match(s, /꺼져 있던 서버 프로그램을 켰어요 \(켜질 때 새 키를 읽어요\)/);
});

test('🔧 reh2 upgrade: 지운 뒤 pt-srv-status 는 \'깔려 있지 않음\' (설치 끊김 · sudo pt-keys 아님)', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r2u-'));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const sd = path.join(D, 'opt'); mkdirSync(sd);
    const fake = path.join(D, 'systemctl');
    writeFileSync(fake, '#!/bin/sh\ncase "$*" in *"is-active pt-srv"*) echo inactive; exit 3;; *"is-active pt-relay"*) echo active;; esac\n', { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: 'http://127.0.0.1:9', PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_SRV_DIR: sd, PT_ETC_DIR: path.join(D, 'gone') };
    let r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /서버 모드가 깔려 있지 않아요 \(지웠거나 아직 설치 전/);
    assert.doesNotMatch(r.out, /설치가 중간에 끊겼어요|sudo pt-keys|systemctl start pt-srv/);
    mkdirSync(path.join(D, 'gone'));  // 키 폴더는 있고 프로그램만 없음 = 첫 설치가 끊김
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /설치가 중간에 끊겼어요/); assert.doesNotMatch(r.out, /깔려 있지 않아요/);
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 reh2 upgrade: 지운 뒤 pt-srv-stop 은 영어 오류 대신 \'끌 것 없음\' (진짜 systemctl 일 때만 봄)', () => {
  const s = read('relay/pt-srv-stop');
  assert.match(s, /elif \[ -z "\$\{PT_SYSTEMCTL:-\}" \] && \[ "\$\(systemctl show -p LoadState --value pt-srv 2>\/dev\/null \|\| true\)" = not-found \]; then echo "ℹ 서버 프로그램\(pt-srv\)이 깔려 있지 않아요/);
});
