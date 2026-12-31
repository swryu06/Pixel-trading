// 🔧 v228 설치 리허설 4회차 'upgrade' (새 컨테이너 ubuntu 24.04 · 설치 → 서버 모드 켜짐 + 가짜 보유 → 다시 깔기(거절 · PT_FORCE · 보유 0 이면 새 매수 멈춤 뒤)
//  · pt-keys 다시 · pt-srv-stop (보유 0 · 보유 1 · --reboot · --force) · 보안 업데이트(needrestart) · Caddy 다시 켜기 · 재부팅 · 가짜 키)
//  찾은 것: 서버 프로그램을 sudo pt-srv-stop --force 로 끈 뒤(서버 모드 켜짐) sudo pt-srv-stop --reboot 를 치면
//   '서버가 매매 주인이에요 (보유 ?개 · 주문 ?개) · 보유가 0 이 될 때까지 기다렸다가 다시' 로 거절 → 꺼진 동안은 0 이 될 수 없고 지금도 아무도 손절을 안 봄
//   (다시 시작하면 오히려 켜져서 손절을 다시 봄) · 그냥 pt-srv-stop 도 같은 거절 (이미 꺼져 있는데 '지금 끄면')
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [f, ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

function box(url) {
  const D = mkdtempSync(path.join(tmpdir(), 'reh4u-'));
  const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
  const log = path.join(D, 'sc.log'), fake = path.join(D, 'systemctl'); writeFileSync(fake, `#!/bin/sh\necho "$@" >> ${log}\n`, { mode: 0o755 });
  return { e: { PT_FLAG_DIR: fd, PT_SRV_URL: url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake }, calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []) };
}
// 닫힌 포트 = 서버 프로그램이 안 돎 (curl 7)
async function closedUrl() { const s = http.createServer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); const u = `http://127.0.0.1:${s.address().port}`; await new Promise(r => s.close(r)); return u; }

test('🔧 reh4 upgrade: 서버 프로그램이 이미 꺼짐 + 서버 모드 켜짐 → --reboot 는 다시 시작 (기다리라고 거절 안 함) · 그냥 끄기는 이미 꺼짐 + 켜는 법', async () => {
  const url = await closedUrl();
  let b = box(url);
  let r = await runA(path.join(ROOT, 'relay/pt-srv-stop'), ['--reboot'], b.e);
  assert.equal(r.code, 0, r.out);
  assert.ok(b.calls().includes('reboot'), r.out + b.calls().join('|'));
  assert.doesNotMatch(r.out, /보유 \?개|기다렸다가/);
  assert.match(r.out, /이미 꺼져 있어요/);
  b = box(url);
  r = await runA(path.join(ROOT, 'relay/pt-srv-stop'), [], b.e);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(b.calls(), [], '끌 것 없음');
  assert.match(r.out, /이미 꺼져 있어요[\s\S]*sudo systemctl start pt-srv/);
  assert.doesNotMatch(r.out, /기다렸다가/);
});

test('🔧 reh4 upgrade: 서버 프로그램이 답하고 보유 1개면 예전처럼 거절 (--reboot 도)', async () => {
  const srv = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, positions: [{ m: 'KRW-XRP' }], intents: 0, mode: { on: true, phase: 'idle' } })); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try {
    const b = box(`http://127.0.0.1:${srv.address().port}`);
    const r = await runA(path.join(ROOT, 'relay/pt-srv-stop'), ['--reboot'], b.e);
    assert.equal(r.code, 1, r.out); assert.deepEqual(b.calls(), []);
    assert.match(r.out, /보유 1개/);
  } finally { srv.close(); }
});

test('🔧 reh4 upgrade: 진짜 systemctl 일 때 켜지는 중(activating)이면 꺼짐으로 보지 않음', () => {
  const s = readFileSync(path.join(ROOT, 'relay/pt-srv-stop'), 'utf8');
  assert.match(s, /\[ "\$SRC0" = 7 \] && \[ -z "\$FORCE" \]/);
  assert.match(s, /case "\$ACT0" in active\|activating\|reloading\|deactivating\) ;;/);
});
