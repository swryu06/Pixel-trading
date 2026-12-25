// 🔧 v228 설치 리허설 고침 1: 리허설(도커 · 가짜 키)에서 나온 것들의 회귀 시험
//  비트 파일 무리(Caddy 가 읽음) · Node 단계(NodeSource 실패 · 옛 node · npm 없음) · apt 잠금 · 다시 깔기 판단(꺼짐+앱 준비 중)
//  pt-srv-status (서비스 줄 · 틱 · 앱 못 엶 · 프로그램 없음) · pt-keys ('-' 지우기 · 연결 안 됨 안내) · 앱 설치 명령 · 문서
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, statSync, chownSync, existsSync } from 'node:fs';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ModeCtl } from '../../server/mode.mjs';
import { Mirror } from '../../server/mirror.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
async function fakeSrv(handler) {
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}

test('🔧 HIGH 비트 파일: runner 가 쓴 mode-on 은 폴더와 같은 무리 (Caddy=pt-relay 가 읽음) · 설치는 폴더 setgid 2750', { skip: process.getuid?.() !== 0 && 'root 만 (무리 바꾸기)' }, () => {
  const D = mkdtempSync(path.join(tmpdir(), 'flaggid-'));
  const lib = path.join(D, 'lib'), fd = path.join(D, 'fence'); mkdirSync(lib); mkdirSync(fd);
  // 폴더 무리를 프로세스 무리와 다르게 (setgid 없이) → writeFlag 가 직접 맞춰야 함
  const G = 54321; chownSync(fd, 0, G);
  const ctl = new ModeCtl({ dir: lib, flagFile: path.join(fd, 'mode-on'), mirror: new Mirror(path.join(lib, 'mirror')), app: {}, log: () => {}, alert: () => {}, journalFile: path.join(lib, 'fence.jsonl') });
  ctl.writeFlag('a1b2c3d4e5f60718');
  const st = statSync(path.join(fd, 'mode-on'));
  assert.equal(st.gid, G, '비트 파일 무리 = 폴더 무리'); assert.equal(st.mode & 0o777, 0o640);
  assert.equal(JSON.parse(readFileSync(path.join(fd, 'mode-on'), 'utf8')).sid, 'a1b2c3d4e5f60718');
  assert.ok(!existsSync(path.join(fd, `mode-on.tmp${process.pid}`)));
  // 다시 써도 (켜기 → pt-fence off → 다시 켜기) 그대로
  ctl.writeFlag('b1b2c3d4e5f60718'); assert.equal(statSync(path.join(fd, 'mode-on')).gid, G);
  const s = read('relay/srv-install.sh');
  assert.match(s, /chown pt-srv:pt-relay "\$FDIR" && chmod 2750 "\$FDIR"/);
  assert.match(read('server/mode.mjs'), /chownSync\(tmp, -1, g\)/);
});

test('🔧 다시 깔기 판단: 비트 꺼짐 + srv-5.x 가 서버 모드 꺼짐이라고 답하면 앱 준비 중이어도 진행 · 예전 모양·켜짐은 그대로 멈춤', () => {
  const s = read('relay/srv-install.sh');
  const js = between(s, '$NH node -e \'', "' 2>/dev/null) || BUSY=unknown");
  const D = mkdtempSync(path.join(tmpdir(), 'busy2-'));
  const lease = path.join(D, 'lease.json'); writeFileSync(lease, 'x');
  const T = (j, { on = 0, rc = 0 } = {}) => {
    const r = spawnSync(process.execPath, ['-e', js], { input: j == null ? '' : JSON.stringify(j), env: { PT_ON: String(on), PT_LG: '0', PT_RC: String(rc), PT_LEASE: lease } });
    assert.equal(r.status, 0, String(r.stderr)); return String(r.stdout);
  };
  const prep = { ok: false, err: '앱 준비 중', v: 'srv-5.1', mode: { on: false } };
  assert.equal(T(prep), '', '리허설 H7: 꺼짐 · 앱 준비 중 → 진행');
  assert.equal(T({ ...prep, err: '앱 느림 (답이 늦어요)' }), '');
  assert.equal(T({ ok: false, err: '앱 준비 중' }), 'unknown', 'v 없음 (예전 모양) → 모름');
  assert.equal(T({ ok: false, err: '앱 준비 중', v: 'srv-5.1' }), 'unknown', 'mode 칸 없음 → 모름');
  assert.equal(T({ ok: false, v: 'srv-5.1', mode: { on: true } }), 'unknown', '프로그램은 켜짐이라는데 비트가 없음 → 모름');
  assert.equal(T(prep, { on: 1 }), 'on', '비트 켜짐이면 그대로 멈춤');
  assert.equal(T(null, { rc: 28 }), 'unknown');
});

// Node 단계만 떼서 가짜 apt-get · curl · node · dpkg-query 로 돌림
function nodeStep(D, { curlRc = 0, makeRepo = true, nodeAfter = 'v22.11.0', npm = true, nodeBefore = '' } = {}) {
  const s = read('relay/srv-install.sh');
  const blk = s.slice(s.indexOf('# 2) Node 20 이상 + npm'), s.indexOf('# 3) 사용자 · 폴더'));
  const bin = path.join(D, 'bin'), src = path.join(D, 'src'), calls = path.join(D, 'calls');
  mkdirSync(bin, { recursive: true }); mkdirSync(src, { recursive: true });
  const w = (n, body) => writeFileSync(path.join(bin, n), '#!/bin/sh\n' + body + '\n', { mode: 0o755 });
  w('apt-get', `echo "apt-get $*" >> ${calls}; case "$*" in *"install -y nodejs"*) [ -f ${D}/node-after ] && cp ${D}/node-after ${bin}/node && chmod 755 ${bin}/node; ${npm ? `printf '#!/bin/sh\\necho 10.9.0\\n' > ${bin}/npm; chmod 755 ${bin}/npm` : 'true'};; esac; exit 0`);
  w('curl', `echo "curl $*" >> ${calls}; [ ${curlRc} = 0 ] || exit ${curlRc}; while [ $# -gt 0 ]; do [ "$1" = -o ] && { printf '%s\\n' '${makeRepo ? `echo "deb https://deb.nodesource.com/node_22.x nodistro main" > ${src}/nodesource.list` : 'true'}' > "$2"; }; shift; done; exit 0`);
  w('dpkg-query', `[ -n "${nodeBefore}" ] && printf 'nodejs install ok installed\\nlibnode72 install ok installed\\n'; exit 0`);
  w('dpkg', 'exit 0');
  writeFileSync(path.join(D, 'node-after'), `#!/bin/sh\ncase "$1" in -v) echo ${nodeAfter};; -p) echo ${nodeAfter.slice(1).split('.')[0]};; esac\n`);
  if (nodeBefore) writeFileSync(path.join(bin, 'node'), `#!/bin/sh\ncase "$1" in -v) echo ${nodeBefore};; -p) echo ${nodeBefore.slice(1).split('.')[0]};; esac\n`, { mode: 0o755 });
  const pre = 'INSTLOG=' + path.join(D, 'inst.log') + '\nPKG=apt\nsay() { echo "== $1"; }\n' + '#' + between(s, '# 🔧 v228 설치 리허설: apt 가 잠겨 있으면', 'VER=srv-5.1');
  const r = spawnSync('sh', ['-c', 'set -eu\n' + pre + blk + '\necho NODE_OK', ], { env: { PATH: `${bin}:/usr/bin:/bin`, PT_APT_SRC: src } });
  return { code: r.status, out: String(r.stdout) + String(r.stderr), calls: existsSync(calls) ? readFileSync(calls, 'utf8') : '' };
}

test('🔧 Node 단계: NodeSource 에 못 닿으면 우분투 nodejs 를 깔지 않고 한국어로 멈춤 (curl | bash 없음)', () => {
  const s = read('relay/srv-install.sh');
  assert.doesNotMatch(s, /\| bash -/, '파이프 설치 없음 (curl 실패가 0 으로 끝남)');
  assert.match(s, /setup_\$\{NODE_SETUP\}\.x" -o "\$NSF"/); assert.match(s, /^NODE_SETUP=22$/m);
  let r = nodeStep(mkdtempSync(path.join(tmpdir(), 'ns1-')), { curlRc: 22 });
  assert.equal(r.code, 1, r.out); assert.match(r.out, /❌ Node 설치 실패 \(NodeSource 에 연결이 안 돼요\) → 10분 뒤 다시/);
  assert.doesNotMatch(r.calls, /install -y nodejs/, '우분투 nodejs 를 몰래 깔지 않음');
  r = nodeStep(mkdtempSync(path.join(tmpdir(), 'ns2-')), { makeRepo: false });
  assert.equal(r.code, 1, r.out); assert.match(r.out, /NodeSource 저장소가 안 생겼어요/); assert.doesNotMatch(r.calls, /install -y nodejs/);
});

test('🔧 Node 단계: 깔린 뒤 20 미만·npm 없음이면 멈춤 · 정상이면 Node·npm 버전 · 옛 우분투 node(12) 와 libnode 는 먼저 지움 · apt 는 잠금 10분 기다림', () => {
  let r = nodeStep(mkdtempSync(path.join(tmpdir(), 'ns3-')), { nodeAfter: 'v18.19.1' });
  assert.equal(r.code, 1, r.out); assert.match(r.out, /깔린 Node 가 v18\.19\.1 이에요 \(20 이상 필요\)/);
  r = nodeStep(mkdtempSync(path.join(tmpdir(), 'ns4-')), { npm: false });
  assert.equal(r.code, 1, r.out); assert.match(r.out, /npm 이 없어요/);
  r = nodeStep(mkdtempSync(path.join(tmpdir(), 'ns5-')), { nodeBefore: 'v12.22.9' });
  assert.equal(r.code, 0, r.out); assert.match(r.out, /Node v22\.11\.0 · npm 10\.9\.0/); assert.match(r.out, /NODE_OK/);
  assert.match(r.calls, /apt-get -o DPkg::Lock::Timeout=600 remove -y nodejs libnode72/);
  assert.ok(r.calls.indexOf('remove -y') < r.calls.indexOf('install -y nodejs'));
  for (const l of r.calls.split('\n').filter(x => x.startsWith('apt-get'))) assert.match(l, /DPkg::Lock::Timeout=600/, l);
  const s = read('relay/srv-install.sh');
  assert.match(s, /export APT_CONFIG="\$PT_APTCONF"/, 'playwright --with-deps 의 apt-get 도 잠금 기다림');
  assert.match(s, /apt_fix\n  nh env NEEDRESTART_MODE=l npx playwright install --with-deps chromium/);
  const iNr = s.indexOf('/etc/needrestart/conf.d/pt.conf'), iNode = s.indexOf('# 2) Node 20 이상 + npm');
  assert.ok(iNr > 0 && iNr < iNode, 'needrestart 설정은 첫 apt 앞');
});

test('🔧 apt 잠금·끊긴 dpkg: 진짜로 apt_fix 가 lock 이면 기다리고 아니면 경고하고 계속 · apt_run 실패는 한국어', () => {
  const s = read('relay/srv-install.sh');
  const helpers = '#' + between(s, '# 🔧 v228 설치 리허설: apt 가 잠겨 있으면', 'VER=srv-5.1');
  const D = mkdtempSync(path.join(tmpdir(), 'aptfix-'));
  const bin = path.join(D, 'bin'); mkdirSync(bin);
  // 처음 두 번은 잠김 → 세 번째에 됨
  writeFileSync(path.join(bin, 'dpkg'), `#!/bin/sh\nn=$(cat ${D}/n 2>/dev/null || echo 0); n=$((n+1)); echo $n > ${D}/n; [ $n -ge 3 ] && exit 0; echo "dpkg: error: dpkg frontend lock was locked by another process" >&2; exit 2\n`, { mode: 0o755 });
  writeFileSync(path.join(bin, 'apt-get'), '#!/bin/sh\nexit 100\n', { mode: 0o755 });
  writeFileSync(path.join(bin, 'sleep'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const r = spawnSync('sh', ['-c', `INSTLOG=${D}/i.log\n${helpers}\napt_fix; echo "N=$(cat ${D}/n)"; apt_run install -y x; echo after`], { env: { PATH: `${bin}:/usr/bin:/bin` } });
  const out = String(r.stdout) + String(r.stderr);
  assert.match(out, /⏳ 우분투 자동 업데이트가 끝나길 기다려요/); assert.match(out, /N=3/);
  assert.match(out, /❌ 우분투 패키지 설치\(apt-get install\)가 안 됐어요 → 우분투 자동 업데이트 중이거나 인터넷 문제/);
  assert.doesNotMatch(out, /after/); assert.equal(r.status, 1);
  assert.match(s, /apt_fix\n\s+apt_run update -y/, 'Node 단계 앞에서 끊긴 dpkg 를 먼저 끝냄');
});

test('🔧 첫 설치: pt-srv 는 프로그램을 옮기고 /status 가 답한 뒤에 enable · 프로그램 파일이 없으면 안 켬 (재부팅 무한 다시 켜기 없음) · 처음이면 \'아직 서버 프로그램 없음\'', () => {
  const s = read('relay/srv-install.sh');
  assert.match(s, /^ConditionPathExists=\$DIR\/runner\.mjs$/m);
  const iEn = s.indexOf('systemctl enable pt-srv.service'), iSwap = s.indexOf('\nsrv_swap\n'), iOk = s.indexOf('if [ -z "$OK" ]; then');
  assert.ok(iEn > iSwap && iEn > iOk, '옮기기·확인 뒤에 enable');
  assert.equal((s.match(/systemctl enable pt-srv\.service/g) || []).length, 1);
  const kt = between(s, 'keep_txt() {', '}\n');
  const D = mkdtempSync(path.join(tmpdir(), 'keep-'));
  const r1 = spawnSync('sh', ['-c', `DIR=${D}\nkeep_txt() {${kt}}\nkeep_txt`]).stdout.toString();
  writeFileSync(path.join(D, 'runner.mjs'), '');
  const r2 = spawnSync('sh', ['-c', `DIR=${D}\nkeep_txt() {${kt}}\nkeep_txt`]).stdout.toString();
  assert.match(r1, /아직 서버 프로그램 없음/); assert.match(r2, /지금 서버 프로그램은 그대로/);
  assert.doesNotMatch(s, /지금 서버 프로그램은 그대로예요"; exit 1/);
  assert.match(s, /1~2분 뒤 sudo pt-srv-status/);
});

test('🔧 pt-srv-status: 서비스 줄 하나 (activating + 없음 두 줄 아님) · 근무 꺼짐이면 틱 \'-\' · 앱 열기 연달아 실패면 요약 경고 · 프로그램 파일 없으면 설치 다시', async () => {
  let body = {};
  const R = await fakeSrv((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); });
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'pst2-'));
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const fake = path.join(D, 'systemctl'); writeFileSync(fake, '#!/bin/sh\ncase "$*" in *"is-active pt-srv"*) echo activating; exit 3;; *"is-active pt-relay"*) echo active;; esac\n', { mode: 0o755 });
    const sd = path.join(D, 'opt'); mkdirSync(sd);
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: R.url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_SRV_DIR: sd, PT_ETC_DIR: D };
    body = { ok: false, err: '앱 준비 중', v: 'srv-5.1', up: 90, mode: { on: false }, appFail: 3, appFailWhy: '인증서 문제' };
    let r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /^서비스: 켜지는 중 · 전달 서버: 켜짐$/m); assert.doesNotMatch(r.out, /^없음/m);
    assert.match(r.out, /⚠ 서버 프로그램 파일이 없어요 \(설치가 중간에 끊겼어요\) → 설치 한 줄을 다시/);
    assert.match(r.out, /⚠ 앱을 못 열어요 \(3번 실패 · 인증서 문제 · 저절로 다시 시도 중\) → GitHub 접속 문제일 수 있어요 · 10분 뒤 다시 확인/);
    writeFileSync(path.join(sd, 'runner.mjs'), '');
    body = { ok: true, ver: 'pt-v228', v: 'srv-5.1', up: 600, beatAt: Date.now() - 245e3, running: false, positions: [], mode: { on: false } };
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /마지막 틱 - \(근무 꺼짐 · 정상\)/); assert.doesNotMatch(r.out, /245초 전/); assert.doesNotMatch(r.out, /파일이 없어요|앱을 못 열어요/);
    body = { ...body, running: true, beatAt: Date.now() - 3e3 };
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /마지막 틱 \d초 전/);
    // 값이 비면 '없음'
    writeFileSync(fake, '#!/bin/sh\nexit 4\n', { mode: 0o755 });
    r = await runA('relay/pt-srv-status', [], env);
    assert.match(r.out, /^서비스: 없음 · 전달 서버: 없음$/m);
  } finally { R.close(); }
  const rn = read('server/runner.mjs');
  assert.match(rn, /appFail\+\+; appFailWhy = failKind\(e\);/); assert.match(rn, /\.\.\.\(appFail \? \{ appFail, appFailWhy \} : \{\}\)/);
});

test('🔧 pt-keys: Claude·텔레그램은 \'-\' 로 지움 (빗썸 키는 못 지움) · 빗썸 연결 안 됨이면 다음 할 일 · runner 는 지운 칸을 앱에 빈 값으로', () => {
  const s = read('relay/pt-keys');
  const js = between(s, 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'pk-'));
  const F = path.join(D, 'secrets.json'), TMP = path.join(D, 'tmp');
  writeFileSync(F, JSON.stringify({ bithumbKey: 'FAKEKEY_REHEARSAL_123', bithumbSecret: 'FAKESECRET_REHEARSAL_789', claudeKey: 'FAKECLAUDE_REHEARSAL_777', tgToken: 'FAKETG_REHEARSAL_555', tgChat: '12345' }));
  const r = spawnSync(process.execPath, ['-e', js], { env: { PATH: process.env.PATH, PT_F: F, PT_TMP: TMP, PT_BITHUMB_URL: 'http://127.0.0.1:1', PT_K_bithumbKey: '-', PT_K_bithumbSecret: '', PT_K_claudeKey: '-', PT_K_tgToken: '-', PT_K_tgChat: '-' } });
  const out = String(r.stdout) + String(r.stderr);
  assert.equal(r.status, 0, out);
  const o = JSON.parse(readFileSync(TMP, 'utf8'));
  assert.equal(o.bithumbKey, '-', "빗썸 칸의 '-' 는 지우기가 아님 (키 값으로 봄 · 빗썸이 확인)"); assert.equal(o.bithumbSecret, 'FAKESECRET_REHEARSAL_789');
  assert.ok(!('claudeKey' in o) && !('tgToken' in o) && !('tgChat' in o), JSON.stringify(Object.keys(o)));
  assert.match(out, /빗썸에 연결이 안 돼 키를 확인 못 함 · 저장은 함\n   → 빗썸이 잠깐 안 되거나 서버 인터넷 문제예요[^\n]*5분 뒤 sudo pt-keys \(Enter 만 5번\)/);
  assert.doesNotMatch(out, /FAKE/);
  assert.match(s, /지우려면 -/); assert.match(s, /서버 앱 저장소\(\/var\/lib\/pt-srv/);
  assert.match(read('server/runner.mjs'), /if \(hasKeys\) for \(const k of \['claudeKey', 'tgToken', 'tgChat'\]\) if \(typeof o\[k\] !== 'string'\) o\[k\] = '';/);
});

test('🔧 앱: 서버 모드 설치 한 줄 복사 버튼 · 준비 안 됨·옛 서버 안내에 다음 할 일 · 버전 pt-v228', async () => {
  const { SRV_INSTALL_CMD, SM_MSG } = await import('../../app/js/srvmode.js');
  assert.equal(SRV_INSTALL_CMD, 'curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash');
  assert.ok(read('server/README.md').includes(SRV_INSTALL_CMD), 'README 와 같은 한 줄');
  assert.ok(read('relay/srv-install.sh').split('\n')[2].includes(SRV_INSTALL_CMD.replace('curl', '')), '스크립트 머리말과 같음');
  for (const k of ['noSrv', 'old']) assert.match(SM_MSG[k], /서버 모드 설치 명령 복사/);
  assert.match(SM_MSG.noSrv, /sudo pt-keys/);
  const html = read('app/index.html'), main = read('app/js/main.js');
  assert.match(html, /<button type="button" id="srv-cmd">서버 모드 설치 명령 복사<\/button>/);
  assert.match(html, /<pre id="srv-cmd-out" class="out"><\/pre>/);
  assert.match(main, /copyText\(SRV_INSTALL_CMD, ta\)/); assert.match(main, /1\. sudo pt-keys/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228';$/m);
});

test('🔧 문서·Caddy: 다시 깔기는 보유 0 까지 기다림 (서버 모드 끄기 = 전부 매도 아님) · 키가 앱 저장소에도 · 지우기 절 · autosave 안 씀', () => {
  const md = read('server/README.md');
  assert.doesNotMatch(md, /폰에서 ☁️ 서버 모드를 끈 뒤 다시 돌리거나/);
  assert.match(md, /서버 보유가 0 이 될 때까지 기다렸다가 다시 돌리세요/);
  assert.match(md, /업데이트하려고 \*\*폰 ☁️ 서버 모드 끄기를 누르지 마세요\*\*/);
  assert.doesNotMatch(md, /secrets\.json` 에만/);
  assert.match(md, /서버 앱 저장소\*\*\(`\/var\/lib\/pt-srv`/);
  const sec = md.slice(md.indexOf('## 서버 모드 지우기'));
  assert.ok(sec.length > 100);
  for (const x of ['pt-srv-stop && systemctl disable --now pt-srv pt-srv-watch.timer', 'if [ -f /var/lib/pt-fence/mode-on ]; then', 'sudo pt-fence off --force', 'rm -rf /etc/pt-srv /var/lib/pt-srv /opt/pt-srv', 'Caddyfile.old']) assert.ok(sec.includes(x), x);
  assert.match(read('relay/Caddyfile'), /^\tpersist_config off$/m);
});

test('🔧 되돌리기: 새 runner 가 켜지자마자 죽기를 되풀이하면(NRestarts +3) 2분을 다 기다리지 않음', () => {
  const s = read('relay/srv-install.sh');
  const blk = between(s, '# 7) 서버 프로그램 켜기', 'if [ -z "$OK" ]; then');
  assert.match(blk, /SR0=\$\(systemctl show -p NRestarts --value pt-srv/);
  assert.match(blk, /if \[ \$\(\(SR - SR0\)\) -ge 3 \]; then [^\n]*; break; fi/);
  // 진짜로: 가짜 systemctl(부를 때마다 NRestarts +1) · /status 는 안 답함 → 3번째 확인에서 멈춤
  const D = mkdtempSync(path.join(tmpdir(), 'nr-'));
  const bin = path.join(D, 'bin'); mkdirSync(bin);
  writeFileSync(path.join(bin, 'systemctl'), `#!/bin/sh\nn=$(cat ${D}/n 2>/dev/null || echo 0); echo $((n+1)) > ${D}/n; echo $n\n`, { mode: 0o755 });
  writeFileSync(path.join(bin, 'sleep'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  writeFileSync(path.join(bin, 'curl'), '#!/bin/sh\nexit 7\n', { mode: 0o755 });
  const r = spawnSync('sh', ['-c', `TOK=x\nOK=''\n${blk.slice(blk.indexOf('SR0='))}\necho "OK=[$OK] i=$i"`], { env: { PATH: `${bin}:/usr/bin:/bin` } });
  const out = String(r.stdout) + String(r.stderr);
  assert.match(out, /켜지자마자 꺼져요/); assert.match(out, /OK=\[\] i=3/);
});
