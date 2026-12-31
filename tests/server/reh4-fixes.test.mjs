// 🔧 v228 설치 리허설 고침 4 (새 컨테이너 ubuntu 24.04 · 가짜 키로 재현한 뒤 고침)
//  1) runner: 키 파일은 있는데 못 읽으면(손으로 sudo cp → 주인 root · 반쯤 쓴 JSON) 가릴 값·텔레그램·키 있음을 잊었음
//     (앱은 예전 키로 계속 매매 · 알림은 조용히 끊김) → 예전 값을 그대로 · 상태에 keysErr · 파일이 정말 없을 때만 지움
//  2) pt-srv-status: root 로는 읽혀도 pt-srv 가 못 읽는 키 파일 → '있음' 대신 ⚠ + sudo pt-keys
//  3) pt-fence: 설치 직후(앱 준비 전) '보유 ?개' → '모름 (서버 앱 준비 중 · 1~2분 뒤 sudo pt-fence)'
//  4) pt-keys: 빗썸에 연결이 안 됨(연결 끊김·시간 넘김)은 허용 IP 탓이 아님 (허용 IP 가 없으면 빗썸이 NotAllowIP 로 답함)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, chmodSync, unlinkSync, renameSync } from 'node:fs';
import { execFile, spawn } from 'node:child_process';
import { createServer, request } from 'node:http';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { World, SKIP, TOKEN, SECRETS } from './v228rig.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
const jsonSrv = async body => { const s = createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(body)); }); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); return { s, url: `http://127.0.0.1:${s.address().port}` }; };

test('🔧 고침 4: pt-fence 앱 준비 전 보유 수는 ? 대신 모름 + 다음 할 일', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r4f-'));
  try {
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const tokf = path.join(D, 'tok'); writeFileSync(tokf, 'T'.repeat(48));
    const env = { PT_FLAG_DIR: fd, PT_MODE_JSON: path.join(D, 'mode.json'), PT_SRV_URL: 'http://127.0.0.1:1', PT_TOKEN_FILE: tokf, PT_ETC_DIR: D };
    let r = await runA('relay/pt-fence', [], env);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /📱 서버 모드: 꺼짐 \(폰이 매매\) · 서버 앱 보유 모름 \(서버 앱 준비 중 · 1~2분 뒤 sudo pt-fence\)/);
    assert.doesNotMatch(r.out, /\?개/);
    writeFileSync(path.join(fd, 'mode-on'), '{}');
    r = await runA('relay/pt-fence', [], env);
    assert.match(r.out, /☁️ 서버 모드: 켜짐[^\n]*보유 모름 \(서버 앱 준비 중/); assert.doesNotMatch(r.out, /\?개/);
    // 답이 있으면 숫자 그대로
    const R = await jsonSrv({ ok: true, positions: [{ m: 'KRW-A' }], intents: 0, mode: { on: true, sid: 'abc' } });
    try { r = await runA('relay/pt-fence', [], { ...env, PT_SRV_URL: R.url }); assert.match(r.out, /보유 1개 · 번호 abc/); } finally { R.s.close(); }
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 고침 4: pt-keys 빗썸 연결 안 됨 → 허용 IP 가 아니라 잠깐 장애·인터넷 · 5분 뒤 다시 (키 값은 안 나옴)', async () => {
  const js = between(read('relay/pt-keys'), 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'r4k-'));
  // 연결을 받자마자 끊는 빗썸 (리허설 stub 'down' 과 같음)
  const srv = createServer(); srv.on('connection', c => c.destroy());
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try {
    const env = { PATH: process.env.PATH, PT_F: path.join(D, 's.json'), PT_TMP: path.join(D, 't'), PT_IP: '13.124.119.8', PT_K_bithumbKey: 'FAKEKEY_REHEARSAL_123', PT_K_bithumbSecret: 'FAKESECRET_REHEARSAL_789', PT_BITHUMB_URL: `http://127.0.0.1:${srv.address().port}` };
    const r = await new Promise(res => { const c = spawn(process.execPath, ['-e', js], { env }); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', code => res({ code, o })); });
    assert.equal(r.code, 0, r.o);
    assert.match(r.o, /⚠ 빗썸에 연결이 안 돼 키를 확인 못 함 · 저장은 함\n   → 빗썸이 잠깐 안 되거나 서버 인터넷 문제예요[^\n]*5분 뒤 sudo pt-keys \(Enter 만 5번\) · 계속이면 이 화면을 캡처/);
    assert.doesNotMatch(r.o, /허용 IP 에 이 서버 IP/);
    assert.doesNotMatch(r.o, /FAKE/);
  } finally { srv.close(); rmSync(D, { recursive: true, force: true }); }
});

const asRoot = typeof process.getuid === 'function' && process.getuid() === 0;
test('🔧 고침 4: pt-srv-status 키 파일을 pt-srv 가 못 읽으면 ⚠ + sudo pt-keys · runner 의 keysErr 도 보임', { skip: asRoot ? false : 'root 가 아님 (runuser 필요)' }, async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r4s-'));
  chmodSync(D, 0o755);
  const sc = path.join(D, 'systemctl'); writeFileSync(sc, '#!/bin/sh\ncase "$1" in is-active) echo active ;; is-enabled) echo enabled ;; esac\n'); chmodSync(sc, 0o755);
  const sec = path.join(D, 'secrets.json'); writeFileSync(sec, '{"bithumbKey":"FAKEKEY_REHEARSAL_123"}');
  const R = await jsonSrv({ ok: true, up: 60, keys: true, tg: true, keysErr: '권한', mode: { on: false, sid: '', phase: 'idle' } });
  try {
    const env = { PT_SYSTEMCTL: sc, PT_SECRETS_FILE: sec, PT_SRV_USER: 'nobody', PT_ETC_DIR: D, PT_SRV_DIR: D, PT_SRV_URL: R.url, PT_FLAG_DIR: D, PT_TOKEN_FILE: path.join(D, 'nope') };
    writeFileSync(path.join(D, 'runner.mjs'), '');
    chmodSync(sec, 0o600); // 주인 root · 600 → nobody(pt-srv 흉내) 는 못 읽음
    let r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /⚠ 키 파일: 있음 · 그런데 서버 프로그램\(pt-srv\)이 못 읽어요[^\n]*→ sudo pt-keys \(Enter 만 5번\)/);
    assert.match(r.out, /⚠ 서버 프로그램이 키 파일을 다시 못 읽었어요 \(권한 · 지금은 예전 키로 계속\) → sudo pt-keys/);
    assert.doesNotMatch(r.out, /FAKE/);
    chmodSync(sec, 0o644);
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /\n키 파일: 있음\n/); assert.doesNotMatch(r.out, /못 읽어요/);
  } finally { R.s.close(); rmSync(D, { recursive: true, force: true }); }
});

// 진짜 runner (자식 · 진짜 크롬 · 가짜 앱): 키 파일을 못 읽어도 예전 값을 지킴 · 정말 없을 때만 지움
const direct = (w, method, p, body) => new Promise((ok, no) => {
  const q = request({ host: '127.0.0.1', port: w.R, method, path: p, headers: { 'x-pt-srv': TOKEN, 'content-type': 'application/json' } }, r => { let s = ''; r.on('data', d => s += d); r.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { /* 그대로 */ } ok({ status: r.statusCode, json: j, text: s }); }); });
  q.on('error', no); q.end(body ? JSON.stringify(body) : undefined);
});
test('🔧 고침 4: runner 키 파일을 못 읽으면 예전 키·텔레그램·가릴 값을 지킴 · 없을 때만 지움', { skip: SKIP, timeout: 180e3 }, async () => {
  const w = await new World().start();
  try {
    const F = path.join(w.root, 'secrets.json'), keep = F + '.keep';
    let s = (await direct(w, 'GET', '/status')).json;
    assert.equal(s.keys, true); assert.equal(s.tg, true); assert.equal(s.keysErr, undefined);
    // a) 읽기 오류 (디렉터리로 바뀜 = EISDIR · root 로 도는 시험이라 권한 오류 대신)
    renameSync(F, keep); mkdirSync(F);
    let r = await direct(w, 'POST', '/cmd', { cmd: 'keys' });
    assert.match(r.json?.msg || r.text, /키 파일을 못 읽음 \(EISDIR\) · 예전 키로 계속/);
    s = (await direct(w, 'GET', '/status')).json;
    assert.equal(s.keys, true, '키 있음을 잊지 않음'); assert.equal(s.tg, true, '텔레그램을 잊지 않음'); assert.equal(s.keysErr, 'EISDIR');
    rmSync(F, { recursive: true });
    // b) 깨진 JSON (반쯤 씀)
    writeFileSync(F, '{"bithumbKey":"BK-');
    r = await direct(w, 'POST', '/cmd', { cmd: 'keys' });
    assert.match(r.json?.msg || r.text, /키 파일을 못 읽음 \(모양이 깨짐\)/);
    s = (await direct(w, 'GET', '/status')).json; assert.equal(s.keys, true); assert.equal(s.tg, true);
    // c) 고친 뒤 다시 읽음 → keysErr 사라짐
    renameSync(keep, F);
    r = await direct(w, 'POST', '/cmd', { cmd: 'keys' });
    assert.match(r.json?.msg || r.text, /키 다시 읽음/);
    s = (await direct(w, 'GET', '/status')).json; assert.equal(s.keysErr, undefined); assert.equal(s.keys, true);
    // d) 정말 없으면 지움
    unlinkSync(F);
    r = await direct(w, 'POST', '/cmd', { cmd: 'keys' });
    assert.match(r.json?.msg || r.text, /키 파일 없음/);
    s = (await direct(w, 'GET', '/status')).json; assert.equal(s.keys, false); assert.equal(s.tg, false);
    writeFileSync(F, JSON.stringify(SECRETS));
    // 로그에 키 값이 안 남음
    const log = w.runnerLog();
    for (const v of [SECRETS.bithumbKey, SECRETS.bithumbSecret, SECRETS.tgToken]) assert.ok(!log.includes(v), '로그에 키 값');
    assert.match(log, /키 파일을 못 읽음 \(EISDIR\) → 예전 키로 계속/);
  } finally { await w.stop(); }
});
