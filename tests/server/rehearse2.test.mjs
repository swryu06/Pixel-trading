// 🔧 v228 설치 리허설 2 (새 컨테이너 ubuntu 24.04 · 가짜 키): 대표님이 보는 글 고침의 회귀 시험
//  pt-srv-status (서비스 상태 한국어 · 꺼져 있으면 다시 켜는 법 · 서버 모드 꺼짐이면 '새 매수 멈춤' 대신 '쉼' · 실전/가상 한국어)
//  pt-keys (허용 IP 없음 → 무슨 IP · 다시 확인하는 법) · pt-fence status · pt-srv-stop 문구
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
async function fakeSrv(handler) {
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}

test('🔧 pt-srv-status: 서비스 상태 한국어 · 꺼져 있으면 다시 켜는 법 · 서버 모드 꺼짐(쉼)이면 근무·새 매수 줄 대신 쉼 · 실전/가상 한국어', async () => {
  let body = null;
  const R = await fakeSrv((req, res) => { if (!body) { res.writeHead(500); return res.end(); } res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); });
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'pst3-'));
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const sd = path.join(D, 'opt'); mkdirSync(sd); writeFileSync(path.join(sd, 'runner.mjs'), '');
    const fake = path.join(D, 'systemctl');
    const sysctl = (srv, relay) => writeFileSync(fake, `#!/bin/sh\ncase "$*" in *"is-active pt-srv"*) echo ${srv}; [ ${srv} = active ] || exit 3;; *"is-active pt-relay"*) echo ${relay};; esac\n`, { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: R.url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_SRV_DIR: sd };
    // 꺼 둔 서버 프로그램 (pt-srv-stop 뒤) · 서버 모드 꺼짐 → 다시 켜는 법
    sysctl('inactive', 'active');
    let r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /^서비스: 꺼짐 · 전달 서버: 켜짐$/m);
    assert.match(r.out, /서버 프로그램이 꺼져 있어요 · 다시 켜기: sudo systemctl start pt-srv/);
    sysctl('failed', 'active');
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /^서비스: 실패 \(멈춤\) · 전달 서버: 켜짐$/m); assert.match(r.out, /sudo systemctl start pt-srv/);
    // 켜지는 중이면 다시 켜라고 하지 않음
    sysctl('activating', 'active');
    r = await runA('relay/pt-srv-status', [], env);
    assert.doesNotMatch(r.out, /서버 프로그램이 꺼져 있어요/);
    // 서버 모드 꺼짐 · 쉼 (frozen) · 다시 켜진 뒤 kill 이 남아 '새 매수 멈춤' 이 보이던 것
    sysctl('active', 'active');
    body = { ok: true, ver: 'v228', v: 'srv-5.1', up: 120, running: false, paused: true, tradeMode: 'paper', frozen: true, positions: [], mode: { on: false, phase: 'idle' } };
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /^서비스: 켜짐 · 전달 서버: 켜짐$/m);
    assert.match(r.out, /서버 앱: 쉼 \(📱 폰이 매매/); assert.doesNotMatch(r.out, /새 매수 멈춤|paper|실전\/가상/);
    // 서버 모드 켜짐 → 근무 줄 · 실전/가상 한국어
    writeFileSync(path.join(fd, 'mode-on'), '{}');
    body = { ...body, frozen: false, running: true, beatAt: Date.now(), paused: false, tradeMode: 'live', mode: { on: true, phase: 'idle', sid: 'a1b2' } };
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /근무 켜짐 · 오토 꺼짐 · 새 매수 가능 · 실전\/가상 실전/); assert.doesNotMatch(r.out, /서버 앱: 쉼/);
  } finally { R.close(); }
});

test('🔧 pt-keys: 빗썸 허용 IP 없음 → 무슨 IP 인지 · 넣은 뒤 다시 확인하는 법 · 키는 저장', async () => {
  const s = read('relay/pt-keys');
  assert.match(s, /PT_IP=\$\(cat \/var\/lib\/pt-relay\/ip 2>\/dev\/null \| tr -cd '0-9\.' \| head -c 15\) PT_F="\$F"/);
  const js = between(s, 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const B = await fakeSrv((req, res) => { res.writeHead(401, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { name: 'NotAllowIP', message: 'ip not allowed' } })); });
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'pk2-'));
    const F = path.join(D, 'secrets.json'), TMP = path.join(D, 'tmp');
    const r = await new Promise(res => { const c = execFile(process.execPath, ['-e', js], { env: { PATH: process.env.PATH, PT_F: F, PT_TMP: TMP, PT_IP: '13.124.119.8', PT_BITHUMB_URL: B.url, PT_K_bithumbKey: 'FAKEKEY_REHEARSAL_123', PT_K_bithumbSecret: 'FAKESECRET_REHEARSAL_789' } }, (e, so, se) => res({ code: e ? e.code : 0, out: so + se })); c.stdin.end(); });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /⚠ 빗썸 허용 IP 에 이 서버 IP \(13\.124\.119\.8\) 가 없어요 \(NotAllowIP\) · 키는 저장함\n   → 빗썸 → API 관리 → 허용 IP 에 넣은 뒤 sudo pt-keys \(Enter 만 5번\) 로 다시 확인/);
    assert.doesNotMatch(r.out, /FAKE/);
    assert.equal(JSON.parse(readFileSync(TMP, 'utf8')).bithumbKey, 'FAKEKEY_REHEARSAL_123');
  } finally { B.close(); }
});

test('🔧 pt-fence status (치기 쉬운 이름) = pt-fence · pt-srv-stop 꺼짐 문구에 ☁️ 가 섞이지 않음', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'pf3-'));
  const fd = path.join(D, 'fence'); mkdirSync(fd);
  const env = { PT_FLAG_DIR: fd, PT_SRV_URL: 'http://127.0.0.1:1', PT_TOKEN_FILE: path.join(D, 'none'), PT_MODE_JSON: path.join(D, 'none.json') };
  const a = await runA('relay/pt-fence', [], env), b = await runA('relay/pt-fence', ['status'], env);
  assert.equal(b.code, 0, b.out); assert.equal(b.out, a.out); assert.match(b.out, /📱 서버 모드: 꺼짐/);
  const st = read('relay/pt-srv-stop');
  assert.doesNotMatch(st, /📱 ☁️/); assert.match(st, /📱 서버 모드 꺼짐 \(폰이 매매\) → 서버 프로그램을 끕니다/);
  assert.equal(spawnSync('sh', ['-n', path.join(ROOT, 'relay/pt-fence')]).status, 0);
});
