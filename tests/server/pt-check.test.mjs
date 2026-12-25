// 🩺 v228 sudo pt-check: 읽기만 하는 서버 점검 · 가짜 서버 뿌리(키 파일·Caddy·설정) + 가짜 빗썸·checkip·runner·전달 서버로
//  점검마다 일부러 고장 → ❌/⚠ 와 고치는 법 · 키 값은 어떤 경우에도 출력에 없음 · 빗썸에는 GET 잔고·주문 조회(+시세)만
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, chmodSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import http from 'node:http';
import { tmpdir, userInfo } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const SEC = { bithumbKey: 'AKfakeAccessKey0123456789abcdef', bithumbSecret: 'SKfakeSecretValue9876543210zyxw', claudeKey: 'sk-ant-fakeClaudeKey55555', tgToken: '123456:fakeTelegramToken777', tgChat: '424242', relayKey: 'RKfakeRelayPassword4444' };
const FT = 'FTfakeFenceToken_0123456789abcdefXYZ';
const VALUES = [...Object.entries(SEC).filter(([k]) => k !== 'tgChat').map(([, v]) => v), FT];

const listen = async h => { const s = http.createServer(h); await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }; };

async function rig() {
  const D = mkdtempSync(path.join(tmpdir(), 'ptck-'));
  const mk = (f, s, mode) => { const p = path.join(D, f); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, s); if (mode) chmodSync(p, mode); return p; };
  const st = {
    D, mk,
    ip: '13.124.119.8', bit: 'ok', ordersBit: 'ok', skewMs: 0, hits: [],
    status: { ok: true, ver: 'pt-v228', v: 'srv-5.1', up: 3600, beatAt: Date.now(), running: true, positions: [{ m: 'KRW-XRP' }], intents: 0, keys: true, tg: true, mode: { on: true, sid: 'abc123', phase: 'idle' } },
    statusCode: 200, relay: { health: 'ok', version: 'srv-5.1', fence: null }, relayHits: [],
  };
  mk('etc/pt-srv/secrets.json', JSON.stringify(SEC), 0o600);
  mk('etc/pt-relay/key', SEC.relayKey + '\n', 0o640);
  mk('etc/pt-srv/srv-token', 'tok0123456789abcdef0123', 0o640);
  mk('etc/pt-relay/srv-token', 'tok0123456789abcdef0123', 0o640); // Caddy 사본 (/srv/* 길이 씀)
  mk('etc/pt-srv/fence-token', FT, 0o600);
  mk('etc/pt-relay/fence-token', FT, 0o640);
  copyFileSync(path.join(ROOT, 'relay/Caddyfile'), mk('opt/pt-relay/Caddyfile', ''));
  mk('opt/pt-srv/package.json', JSON.stringify({ name: 'x', ptSrvVer: 'srv-5.1' }, null, 2));
  mk('var/lib/pt-relay/ip', '13.124.119.8\n');
  mk('var/lib/pt-fence/mode-on', '{}');
  mk('etc/needrestart/conf.d/pt.conf', "$nrconf{override_rc}{qr(^pt-srv\\.service$)} = 0;\n$nrconf{override_rc}{qr(^pt-relay\\.service$)} = 0;\n");
  mk('etc/apt/apt.conf.d/52pt-unattended', 'Unattended-Upgrade::Automatic-Reboot "false";\n');
  mk('var/log/syslog', 'Dec 25 pt-srv: 키 넣음\n');
  mk('var/lib/pt-srv/profile/Default/Local Storage/leveldb/000003.log', 'settings ' + SEC.bithumbSecret); // 크롬 저장소 (원래 키가 있음 → 안 봄)
  mk('meminfo', 'MemTotal: 4000000 kB\nMemAvailable: 2000000 kB\n');
  mk('uptime', '100000.00 200000.00\n');
  mk('units', 'pt-srv=active\npt-relay=active\npt-srv-watch.timer=active\n');
  mk('nrestarts', '0');
  mk('journal', 'pt-srv 켜짐\n');
  mk('ntp', 'yes');
  // 가짜 systemctl · timedatectl · journalctl
  st.systemctl = mk('bin/systemctl', `#!/bin/sh
if [ "$1" = is-active ]; then v=$(grep "^$2=" ${D}/units | cut -d= -f2); [ -n "$v" ] || v=inactive; echo "$v"; [ "$v" = active ]; exit $?; fi
if [ "$1" = show ]; then case "$4" in NRestarts) cat ${D}/nrestarts ;; ActiveEnterTimestampMonotonic) echo 50000000000 ;; esac; exit 0; fi
echo "$@" >> ${D}/sc.log
`, 0o755);
  st.timedatectl = mk('bin/timedatectl', `#!/bin/sh\ncat ${D}/ntp\n`, 0o755);
  // --since (최근 재시작 셈) 은 restarts 파일 · 나머지(키 새는 곳 검사)는 journal 파일
  mk('restarts', '');
  st.journalctl = mk('bin/journalctl', `#!/bin/sh\ncase "$*" in *--since*) cat ${D}/restarts; exit 0 ;; esac\necho "$@" > ${D}/jargs\ncat ${D}/journal\n`, 0o755);
  // 가짜 checkip
  st.checkip = await listen((req, res) => { res.end(st.ip + '\n'); });
  // 가짜 빗썸: GET 만 받음 · 무엇이 불렸는지 기록
  st.bithumb = await listen((req, res) => {
    const u = new URL(req.url, 'http://x');
    st.hits.push([req.method, u.pathname, u.search, req.headers.authorization || '']);
    const date = new Date(Date.now() + st.skewMs).toUTCString();
    const send = (code, j) => { res.writeHead(code, { 'content-type': 'application/json', date }); res.end(JSON.stringify(j)); };
    if (req.method !== 'GET') return send(405, { error: { name: 'no' } });
    if (u.pathname === '/v1/ticker') return send(200, [{ market: 'KRW-BTC' }]);
    const mode = u.pathname === '/v1/orders' ? st.ordersBit : st.bit;
    if (st.bit === 'down') { req.socket.destroy(); return; }
    if (mode === 'ok') return send(200, u.pathname === '/v1/accounts' ? [{ currency: 'KRW', balance: '1000' }] : []);
    if (mode === 'ip') return send(401, { error: { name: 'NotAllowIP', message: 'This is not a verified IP.' } });
    if (mode === 'key') return send(401, { error: { name: 'invalid_access_key', message: 'x' } });
    if (mode === 'scope') return send(401, { error: { name: 'out_of_scope', message: 'permission' } });
    return send(500, { error: { name: 'server' } });
  });
  st.runner = await listen((req, res) => {
    if (req.headers['x-pt-srv'] !== 'tok0123456789abcdef0123') { res.writeHead(403); return res.end(); }
    if (st.statusCode === 0) { req.socket.destroy(); return; }
    res.writeHead(st.statusCode, { 'content-type': 'application/json' }); res.end(JSON.stringify(st.status));
  });
  st.relaySrv = await listen((req, res) => {
    st.relayHits.push([req.url, req.headers['x-relay-key'] || '']);
    if (req.url === '/health' && st.relay.health) return res.end(st.relay.health);
    if (req.url === '/version') return res.end(st.relay.version);
    if (req.url === '/pt/fence') {
      if (req.headers['x-relay-key'] !== SEC.relayKey) { res.writeHead(403); return res.end('relay key mismatch'); }
      let on = true; try { statSync(path.join(D, 'var/lib/pt-fence/mode-on')); } catch { on = false; }
      return res.end(st.relay.fence ?? (on ? 'on' : 'off'));
    }
    // /srv/* 는 Caddy 가 자기 사본(etc/pt-relay/srv-token)을 붙여 서버 프로그램으로 → 사본이 다르거나 없으면 403
    if (req.url === '/srv/ping') {
      if (req.headers['x-relay-key'] !== SEC.relayKey) { res.writeHead(403); return res.end('relay key mismatch'); }
      let tk = ''; try { tk = readFileSync(path.join(D, 'etc/pt-relay/srv-token'), 'utf8'); } catch {}
      if (st.relay.srv === 404 || tk !== 'tok0123456789abcdef0123') { res.writeHead(st.relay.srv === 404 ? 404 : 403); return res.end(); }
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, at: Date.now() }));
    }
    res.writeHead(404); res.end();
  });
  st.env = () => ({
    PATH: process.env.PATH, PT_NOROOT: '1', PT_ROOT: D, PT_RUNAS_SELF: '1', PT_SRV_USER: userInfo().username,
    PT_SYSTEMCTL: st.systemctl, PT_TIMEDATECTL: st.timedatectl, PT_JOURNALCTL: st.journalctl,
    PT_CHECKIP_URL: st.checkip.url, PT_BITHUMB_URL: st.bithumb.url, PT_SRV_URL: st.runner.url, PT_RELAY_URL: st.relaySrv.url,
    PT_MEMINFO: path.join(D, 'meminfo'), PT_UPTIME: path.join(D, 'uptime'), PT_DF_PATH: D, PT_BIT_MS: '3000',
    PT_RELAY_GROUP: spawnSync('id', ['-gn'], { encoding: 'utf8' }).stdout.trim(),
  });
  st.run = async (args = [], extra = {}) => {
    const t0 = Date.now();
    let r;
    try { const o = await promisify(execFile)('sh', [path.join(ROOT, 'relay/pt-check'), ...args], { env: { ...st.env(), ...extra }, timeout: 60e3 }); r = { code: 0, out: o.stdout + o.stderr }; }
    catch (e) { r = { code: e.code, out: String(e.stdout) + String(e.stderr) }; }
    r.ms = Date.now() - t0;
    for (const v of VALUES) assert.ok(!r.out.includes(v), '키 값이 출력에 나옴');
    for (const v of VALUES) assert.ok(!r.out.includes(v.slice(0, 12)), '키 값 앞부분도 안 나옴');
    for (const h of st.hits) assert.equal(h[0], 'GET', '빗썸에는 GET 만');
    for (const h of st.hits) assert.ok(['/v1/accounts', '/v1/orders', '/v1/ticker'].includes(h[1]), '읽기 주소만: ' + h[1]);
    return r;
  };
  st.close = () => { for (const s of [st.checkip, st.bithumb, st.runner, st.relaySrv]) s.close(); rmSync(D, { recursive: true, force: true }); };
  return st;
}
const line = (out, re) => out.split('\n').find(l => re.test(l)) || '';

test('🩺 pt-check: 모두 좋음 → ✅ · 종료 0 · 30초 안 · 키 값 없음 · 출금은 확인 못 함이라고 정직하게 · 빗썸엔 잔고·주문 조회만', async () => {
  const S = await rig();
  try {
    const r = await S.run();
    assert.equal(r.code, 0, r.out);
    assert.ok(r.ms < 30e3, 'ms ' + r.ms);
    for (const re of [/✅ 키 파일 권한 600/, /✅ 키 파일 주인/, /✅ 키 파일 내용: 빗썸 Access 31자 · Secret 31자 · 텔레그램 있음/, /✅ pt-srv 켜짐/, /✅ pt-relay \(Caddy 전달 서버\) 켜짐/,
      /✅ Caddy 펜스 규칙 있음/, /✅ 전달 서버 길 OK \(\/health · \/version srv-5\.1 · \/pt\/fence on · \/srv\/ping\)/, /✅ 서버 표\(srv-token\) 두 벌 같음/, /✅ 공인 IP 13\.124\.119\.8 = 고정 IP/, /✅ 시계 맞춤\(NTP\) 켜짐/,
      /✅ 빗썸 잔고 조회 OK/, /✅ 빗썸 주문 조회 OK/, /✅ 시계: 빗썸과 0\.\d초 차이/, /✅ 서버 앱\(크롬\) 살아 있음/, /✅ 버전: 서버 프로그램 srv-5\.1 · 앱 pt-v228/,
      /✅ ☁️ 서버 모드 켜짐 \(서버가 매매\) · 번호 abc123 · 보유 1개 · 결과 모르는 주문 0개/, /✅ 남은 메모리 1953MB/, /✅ needrestart/, /✅ 자동 보안 업데이트: 자동 재부팅 안 함/,
      /✅ 키 값이 로그·백업에 없음/, /❌ 0 → 괜찮아요/])
      assert.match(r.out, re);
    assert.match(r.out, /⚠ 주문하기·출금 권한은 여기서 확인 못 해요 \(주문·출금을 해 봐야 알 수 있어 안 함\) → 빗썸 앱 → API 관리에서 자산조회·주문조회·주문하기만 켜짐 · 출금 꺼짐 · 허용 IP 가 13\.124\.119\.8 하나인지 확인/);
    assert.doesNotMatch(r.out, /허용 IP 맞음/, '200 은 IP 가 안 막혔다는 것뿐 (허용 IP 가 정해졌다는 증거 아님)');
    assert.doesNotMatch(r.out, /❌ [^0]/);
    const paths = S.hits.map(h => h[1]).sort();
    assert.deepEqual(paths, ['/v1/accounts', '/v1/orders']);
    // 서명: JWT HS256 · access_key · 주문 조회는 query_hash (SHA512)
    const ord = S.hits.find(h => h[1] === '/v1/orders');
    assert.equal(ord[2], '?market=KRW-BTC&state=wait&limit=1');
    const [, body] = ord[3].replace('Bearer ', '').split('.');
    const p = JSON.parse(Buffer.from(body, 'base64url'));
    assert.equal(p.access_key, SEC.bithumbKey); assert.equal(p.query_hash_alg, 'SHA512'); assert.equal(p.query_hash.length, 128);
    // 전달 서버 비밀번호는 머리말로만 (명령줄 아님)
    assert.ok(S.relayHits.some(h => h[0] === '/pt/fence' && h[1] === SEC.relayKey));
    assert.match(readFileSync(path.join(S.D, 'jargs'), 'utf8'), /-u pt-srv -u pt-relay -u caddy/);
    // 줄마다 ✅/⚠/❌ (머리줄·구분줄·요약 빼고)
    for (const l of r.out.trim().split('\n')) assert.match(l, /^(✅|⚠|❌|──|🩺|점검 끝)/, l);
  } finally { S.close(); }
});

test('🩺 pt-check: 키 파일 고장 (없음 · 644 · 주인 다름 · JSON 깨짐 · 빗썸 칸 없음 · 전달 서버 비밀번호 다름) → ❌ + 고치는 법 · 종료 1', async () => {
  const S = await rig();
  const F = path.join(S.D, 'etc/pt-srv/secrets.json');
  try {
    chmodSync(F, 0o644);
    let r = await S.run();
    assert.equal(r.code, 1); assert.match(r.out, /❌ 키 파일 권한이 644 예요 \(600 이어야 함\) → sudo chmod 600/);
    chmodSync(F, 0o600);
    r = await S.run([], { PT_SRV_USER: 'pt-srv-nobody' });
    assert.match(r.out, /❌ 키 파일 주인이 \S+ 예요 → sudo chown pt-srv-nobody:pt-srv-nobody/);
    writeFileSync(F, '{"bithumbKey":"AKfakeAccessKey0123456789abcdef",'); chmodSync(F, 0o600);
    r = await S.run();
    assert.equal(r.code, 1); assert.match(r.out, /❌ 키 파일이 깨졌어요 \(JSON 아님\) → sudo pt-keys/);
    writeFileSync(F, JSON.stringify({ ...SEC, bithumbSecret: '' }));
    S.hits.length = 0;
    r = await S.run();
    assert.match(r.out, /❌ 키 파일에 빗썸 Access·Secret 이 없어요 → sudo pt-keys/);
    assert.match(r.out, /❌ 빗썸 키가 없어 잔고 조회를 못 해요/);
    assert.ok(S.hits.every(h => h[1] === '/v1/ticker' || h[3] === ''), '키 없으면 서명 요청 없음');
    writeFileSync(F, JSON.stringify({ ...SEC, relayKey: 'RKotherRelayPassword999' }));
    r = await S.run();
    assert.equal(r.code, 1, '사본이 다르면 서버 앱 주문·손절이 전부 403 → ❌');
    assert.match(r.out, /❌ 서버 앱의 전달 서버 비밀번호 사본이 달라 주문·손절이 막혀요 → sudo pt-keys \(Enter 만\)/);
    writeFileSync(F, JSON.stringify({ ...SEC, tgToken: '' }));
    r = await S.run();
    assert.match(r.out, /텔레그램 없음/); assert.match(r.out, /⚠ 텔레그램이 없어/);
    rmSync(F);
    r = await S.run();
    assert.equal(r.code, 1); assert.match(r.out, /❌ 키 파일이 없어요 .* → sudo pt-keys/);
    assert.doesNotMatch(r.out, /사용자가 키 파일을 못 읽어요/, '없음은 한 번만');
  } finally { S.close(); }
});

test('🩺 pt-check: 빗썸 (허용 IP 막힘 · 키 틀림 · 주문조회 권한 없음 · 연결 안 됨 · 시계 어긋남) → IP 허용 13.124.119.8 확인', async () => {
  const S = await rig();
  try {
    S.bit = 'ip';
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(line(r.out, /빗썸이 이 서버 IP/), /^❌ .*NotAllowIP.*IP 허용 13\.124\.119\.8 확인/);
    assert.equal((r.out.match(/IP 로 막혀요/g) || []).length, 0, '같은 일을 두 번 말하지 않음');
    S.bit = 'key'; S.ordersBit = 'key'; // 키 틀림은 두 곳 다 (주문 조회가 되면 키는 맞음 → 자산조회 · 고침 4)
    r = await S.run();
    assert.match(r.out, /❌ 빗썸 키가 틀렸거나 권한이 없어요 \(invalid_access_key\) → IP 허용 13\.124\.119\.8 확인 · 키는 빗썸 API 관리에서 다시 복사해 sudo pt-keys/);
    S.bit = 'ok'; S.ordersBit = 'scope';
    r = await S.run();
    assert.match(r.out, /✅ 빗썸 잔고 조회 OK/); assert.match(r.out, /❌ 빗썸 주문 조회 권한이 없어요 \(out_of_scope\) → 빗썸 API 관리에서 '주문조회' 켜기/);
    S.ordersBit = 'ok'; S.bit = 'down';
    r = await S.run();
    assert.match(r.out, /⚠ 빗썸에 연결이 안 돼 키를 확인 못 함/); assert.match(r.out, /⚠ 빗썸 시계와 비교 못 함/);
    S.bit = 'ok'; S.skewMs = -30e3;
    r = await S.run();
    assert.match(r.out, /❌ 시계: 빗썸과 (29|30)\.\d초 차이 \(서버가 빠름\) → sudo timedatectl set-ntp true/);
    S.skewMs = 5e3;
    r = await S.run();
    assert.match(r.out, /⚠ 시계: 빗썸과 (4|5)\.\d초 차이 \(서버가 느림\)/);
    S.skewMs = 0; writeFileSync(path.join(S.D, 'ntp'), 'no');
    r = await S.run();
    assert.match(r.out, /⚠ 시계 맞춤\(NTP\)이 안 맞아요 → sudo timedatectl set-ntp true/);
  } finally { S.close(); }
});

test('🩺 pt-check: 공인 IP 다름 · 전달 서버 옛 IP · 다른 고정 IP 인자', async () => {
  const S = await rig();
  try {
    S.ip = '3.3.3.3';
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 공인 IP 가 3\.3\.3\.3 예요 \(13\.124\.119\.8 이어야 함\) → 라이트세일 → 네트워킹 → 고정 IP 13\.124\.119\.8 를 이 서버에 붙이기/);
    assert.match(r.out, /⚠ 전달 서버가 옛 IP\(13\.124\.119\.8\)로 켜져 있어요/);
    r = await S.run(['3.3.3.3']);
    assert.match(r.out, /✅ 공인 IP 3\.3\.3\.3 = 고정 IP/);
    r = await S.run(['nope']);
    assert.equal(r.code, 1); assert.match(r.out, /IP 모양이 아니에요/);
  } finally { S.close(); }
});

test('🩺 pt-check: 서비스 (pt-srv 꺼짐 · 자꾸 다시 켜짐 · pt-relay 꺼짐 · 감시 꺼짐) · 서버 앱 (답 없음 + 서버 모드 켜짐 · 멈춘 크롬 · 버전 · 키 없음 · 보유 남음)', async () => {
  const S = await rig();
  const units = s => writeFileSync(path.join(S.D, 'units'), s);
  try {
    units('pt-srv=failed\npt-relay=inactive\n');
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ pt-srv 가 꺼져 있어요 \(failed\) → sudo systemctl start pt-srv/);
    assert.match(r.out, /❌ pt-relay \(Caddy 전달 서버\)가 꺼져 있어요 \(inactive\) → sudo systemctl start pt-relay/);
    assert.match(r.out, /⚠ 감시 타이머가 꺼져 있어요/);
    units('pt-srv=active\npt-relay=active\npt-srv-watch.timer=active\n');
    writeFileSync(path.join(S.D, 'nrestarts'), '7'); writeFileSync(path.join(S.D, 'uptime'), '50030.5 1\n');
    writeFileSync(path.join(S.D, 'restarts'), 'pt-srv.service: Scheduled restart job, restart counter is at 5.\nx\npt-srv.service: Scheduled restart job, restart counter is at 6.\npt-srv.service: Scheduled restart job, restart counter is at 7.\n');
    r = await S.run();
    assert.match(r.out, /❌ pt-srv 가 자꾸 다시 켜져요 \(10분 동안 자동 재시작 3번 · 이번엔 30초 전\)/);
    // 예전(몇 주 전) 재시작이 쌓인 NRestarts 는 "자꾸" 가 아님: 최근 10분에 1번이면 ⚠ 만
    writeFileSync(path.join(S.D, 'nrestarts'), '4'); writeFileSync(path.join(S.D, 'restarts'), 'pt-srv.service: Scheduled restart job, restart counter is at 4.\n');
    writeFileSync(path.join(S.D, 'uptime'), '50060.5 1\n');
    r = await S.run();
    assert.doesNotMatch(r.out, /자꾸 다시 켜져요/);
    assert.match(r.out, /⚠ pt-srv 가 60초 전에 다시 켜졌어요 \(자동 재시작 4번\)/);
    assert.match(readFileSync(path.join(S.D, 'jargs'), 'utf8'), /-u pt-srv -u pt-relay -u caddy/, '키 새는 곳 검사는 --since 없이 전부');
    writeFileSync(path.join(S.D, 'restarts'), '');
    writeFileSync(path.join(S.D, 'nrestarts'), '0'); writeFileSync(path.join(S.D, 'uptime'), '100000 1\n');
    S.statusCode = 0;
    r = await S.run();
    assert.match(r.out, /❌ 서버 프로그램\(8790\)이 답이 없어요/);
    assert.match(r.out, /❌ ☁️ 서버 모드 켜짐인데 서버 프로그램이 답이 없어 지금 아무도 손절을 못 내요/);
    rmSync(path.join(S.D, 'var/lib/pt-fence/mode-on'));
    r = await S.run();
    assert.match(r.out, /✅ 📱 서버 모드 꺼짐 \(폰이 매매\)/);
    S.statusCode = 200; S.status = { ...S.status, beatAt: Date.now() - 600e3, v: 'srv-5.0', newVer: 'pt-v229', keys: false, reboot: true, mode: { on: false, parked: true, held: 2, phase: 'idle' }, audit: { diffs: [{ m: 'KRW-XRP', srv: 1, bit: 0 }] } };
    r = await S.run();
    assert.match(r.out, /⚠ 서버 앱\(크롬\)이 멈춘 것 같아요 \(마지막 틱 \d+초 전\)/);
    assert.match(r.out, /⚠ 버전: 서버 프로그램 srv-5\.0 \(바라는 것 srv-5\.1\)/);
    assert.match(r.out, /⚠ 새 앱 있음 \(pt-v229\)/);
    assert.match(r.out, /❌ 서버 앱에 빗썸 키가 없어요 → sudo pt-keys/);
    assert.match(r.out, /⚠ 📱 서버 모드 꺼짐인데 서버 앱에 보유 2개가 남아 있어요 · 서버 쉼/);
    assert.match(r.out, /⚠ 서버 보유와 빗썸 잔고가 달라요: XRP/);
    assert.match(r.out, /⚠ 보안 업데이트 뒤 다시 시작이 필요해요/);
    mkdirSync(path.join(S.D, 'var/lib/pt-fence'), { recursive: true }); writeFileSync(path.join(S.D, 'var/lib/pt-fence/mode-on'), '{}');
    S.status = { ok: false, err: '앱 준비 중', up: 30, v: 'srv-5.1', mode: { on: true, sid: 'abc123', phase: 'arming' } };
    r = await S.run();
    assert.match(r.out, /❌ 서버 앱\(크롬\): 앱 준비 중/);
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐 · 서버 앱이 준비 중이라 지금 손절을 못 봐요 · 번호 abc123 · 켜는 중/);
    assert.doesNotMatch(r.out, /서버가 매매/);
    S.status = { ok: true, v: 'srv-5.1', running: true, beatAt: Date.now(), positions: [], intents: 0, mode: { on: false, sid: 'abc123', phase: 'idle' } };
    r = await S.run();
    assert.match(r.out, /⚠ 서버 모드 표시가 서로 달라요 \(비트 켜짐 · 프로그램 꺼짐\)/);
  } finally { S.close(); }
});

test('🩺 pt-check: Caddy 규칙 빠짐 · 전달 서버 답 없음 · /pt/fence 가 비트와 다름 · 메모리 적음 · needrestart·자동 업데이트 설정 없음 · 다시 시작 필요', async () => {
  const S = await rig();
  const CF = path.join(S.D, 'opt/pt-relay/Caddyfile');
  try {
    writeFileSync(CF, read('relay/Caddyfile').replace(/pt_srvmode/g, 'x'));
    let r = await S.run();
    assert.equal(r.code, 1); assert.match(r.out, /❌ Caddy 펜스 규칙이 빠졌어요 \(pt_srvmode\)/);
    copyFileSync(path.join(ROOT, 'relay/Caddyfile'), CF);
    S.relay.fence = 'off';
    r = await S.run();
    assert.match(r.out, /❌ 전달 서버의 서버 모드 답\(off\)이 비트\(on\)와 달라요/);
    S.relay.fence = null; S.relay.version = 'srv-4';
    r = await S.run();
    assert.match(r.out, /⚠ 전달 서버 설정 버전이 srv-4 예요/);
    S.relay.health = '';
    r = await S.run();
    assert.match(r.out, /❌ 전달 서버가 답이 없어요 \(\/health\)/);
    S.relay.health = 'ok'; S.relay.version = 'srv-5.1';
    writeFileSync(path.join(S.D, 'meminfo'), 'MemAvailable: 100000 kB\n');
    rmSync(path.join(S.D, 'etc/needrestart/conf.d/pt.conf'));
    rmSync(path.join(S.D, 'etc/apt/apt.conf.d/52pt-unattended'));
    mkdirSync(path.join(S.D, 'run'), { recursive: true }); writeFileSync(path.join(S.D, 'run/reboot-required'), '');
    r = await S.run();
    assert.match(r.out, /❌ 남은 메모리 97MB \(너무 적음\)/);
    assert.match(r.out, /❌ needrestart 막음 설정이 없어요/);
    assert.match(r.out, /❌ 자동 업데이트 설정\(52pt-unattended\)이 없어요/);
    assert.match(r.out, /⚠ 보안 업데이트 뒤 다시 시작이 필요해요/);
    rmSync(path.join(S.D, 'etc/needrestart'), { recursive: true });
    r = await S.run();
    assert.match(r.out, /✅ needrestart 없음/);
  } finally { S.close(); }
});

test('🩺 pt-check: 키 값이 로그·저널·백업(.gz)·명령 기록에 있으면 ❌ (곳만 · 값은 안 보임) · 전달 서버 비밀번호만이면 ⚠ · 크롬 저장소·키 파일 자리는 안 봄', async () => {
  const S = await rig();
  try {
    S.mk('var/log/pt-srv-install.log', 'line\nkey=' + SEC.bithumbSecret + '\n');
    S.mk('var/backups/old.json.gz', gzipSync(Buffer.from('{"k":"' + SEC.bithumbKey + '"}')));
    S.mk('home/ubuntu/.bash_history', 'echo ' + SEC.tgToken + '\n');
    writeFileSync(path.join(S.D, 'journal'), 'pt-srv: claude ' + SEC.claudeKey + '\n');
    let r = await S.run();
    assert.equal(r.code, 1);
    const l = line(r.out, /키 값이 \d+곳에서 보여요/);
    assert.match(l, /^❌ 키 값이 4곳에서 보여요: /);
    for (const p of ['journalctl (pt-srv·pt-relay·caddy)', '/var/log/pt-srv-install.log', '/var/backups/old.json.gz', '/home/ubuntu/.bash_history']) assert.ok(l.includes(p), p);
    assert.ok(!l.includes('profile'), '크롬 저장소는 안 봄');
    assert.ok(!l.includes(S.D), '가짜 뿌리 경로는 빼고 보여 줌');
    assert.match(l, /빗썸 키·Claude 키·텔레그램 토큰 · 값은 안 보여 줌/);
    assert.match(l, /빗썸에서 키 새로 만들기 \(허용 IP 13\.124\.119\.8\) · Claude 콘솔에서 키 새로 만들기 · 텔레그램 BotFather 에서 토큰 새로 받기 → sudo pt-keys/);
    for (const f of ['var/log/pt-srv-install.log', 'var/backups/old.json.gz', 'home/ubuntu/.bash_history']) rmSync(path.join(S.D, f));
    writeFileSync(path.join(S.D, 'journal'), 'ok\n');
    S.mk('var/lib/pt-relay/caddy/autosave.json', '{"match":"' + SEC.relayKey + '"}'); // Caddy 설정 사본: 원래 있음 → 안 셈
    S.mk('var/lib/pt-relay/caddy.log', 'X-Relay-Key ' + SEC.relayKey);
    r = await S.run();
    assert.match(r.out, /⚠ 전달 서버 비밀번호·서버 주문 표가 1곳에서 보여요: \/var\/lib\/pt-relay\/caddy\.log \(빗썸 키는 없음\)/);
    assert.equal(r.code, 0);
  } finally { S.close(); }
});

test('🩺 pt-check 소스: 서명은 app/js/bithumb.js 와 글자까지 같음 · 주문·취소·출금 주소 없음 · VER = SRV_VER · srv-install 이 깔고 안내 · 셸 문법 · 읽기만', () => {
  const s = read('relay/pt-check'), b = read('app/js/bithumb.js');
  const sig = s.slice(s.indexOf('// ── 서명:'), s.indexOf('// ── 끝 (서명)'));
  for (const name of ['const enc = ', 'const b64url = ', 'const b64urlStr = ', 'const hex = ']) {
    const lineOf = t => t.split('\n').find(x => x.startsWith(name));
    assert.equal(lineOf(sig), lineOf(b), name);
  }
  const fn = (t, name) => { const i = t.indexOf(name); assert.ok(i >= 0, name); return t.slice(i, t.indexOf('\n}\n', i) + 2); };
  for (const name of ['function queryString(', 'async function jwtHS256(', 'async function authHeader(']) assert.equal(fn(sig, name), fn(b.replace(/^export /gm, ''), name), name);
  // 읽기만: POST·DELETE 없음 · 출금(withdraw)·주문 내기 주소 없음
  assert.doesNotMatch(s, /method: "(POST|DELETE|PUT)"|withdraw|\/v1\/order"|\/v1\/withdraws|-X (POST|DELETE)|\/cmd/);
  assert.match(s, /method: "GET"/);
  assert.match(s, /^VER=srv-5\.1 /m); assert.equal(L.SRV_VER, 'srv-5.1');
  // 바깥 주소는 이미 쓰는 곳만
  const hosts = [...new Set((s.match(/https:\/\/[a-z0-9.-]+/g) || []))].sort();
  assert.deepEqual(hosts, ['https://api.bithumb.com', 'https://checkip.amazonaws.com']);
  // 키 값을 출력하지 않음: 값 변수를 out 에 넣지 않음 (길이만)
  assert.doesNotMatch(s, /out\([^)]*\$\{(k|s|rk|o\.\w+)\}/);
  assert.match(s, /빗썸 Access \$\{k\.length\}자 · Secret \$\{s\.length\}자/);
  // 서명은 pt-srv 사용자로
  assert.match(s, /runuser -u "\$SU" -- env PT_CK=bithumb/);
  // srv-install 이 다른 도구와 같이 받음 · 끝 안내 · README
  const ins = read('relay/srv-install.sh');
  assert.match(ins, /for f in pt-keys pt-srv-status pt-fence pt-srv-stop pt-check; do/);
  assert.match(ins, /점검: sudo pt-check/);
  assert.match(read('server/README.md'), /sudo pt-check/);
  // 셸 문법 · 실행 권한
  const p = path.join(ROOT, 'relay/pt-check');
  for (const sh of ['sh', 'dash', 'bash']) { const r = spawnSync(sh, ['-n', p]); if (r.error?.code === 'ENOENT') continue; assert.equal(r.status, 0, sh + ': ' + r.stderr); }
  assert.match(s, /^#!\/bin\/sh\n/);
  assert.doesNotMatch(s.replace(/\ncat <<'JS'[\s\S]*?\nJS\n/, '\n'), /\[\[|function \w+|\bsource\b|<<<|\$\{[A-Za-z_]+\/\//, 'bash 전용 문법');
  assert.ok(statSync(p).mode & 0o111);
  assert.match(s, /\[ "\$\(id -u\)" = 0 \] \|\| \[ -n "\$\{PT_NOROOT:-\}" \] \|\| \{ echo "sudo pt-check/);
});

test('🩺 pt-check: 빗썸 서명은 pt-srv 사용자로 (runuser) · 그 사용자가 못 읽으면 ❌ (root 로 돌 때만)', { skip: process.getuid?.() !== 0 || spawnSync('sh', ['-c', 'command -v runuser && id nobody']).status !== 0 }, async () => {
  const S = await rig();
  try {
    chmodSync(S.D, 0o755);
    for (const d of ['etc', 'etc/pt-srv']) chmodSync(path.join(S.D, d), 0o755);
    const F = path.join(S.D, 'etc/pt-srv/secrets.json');
    const env = { PT_RUNAS_SELF: '', PT_SRV_USER: 'nobody' };
    let r = await S.run([], env);
    assert.match(r.out, /❌ 키 파일 주인이 root 예요 → sudo chown nobody:nobody/);
    assert.match(r.out, /❌ nobody 사용자가 키 파일을 못 읽어요/);
    assert.ok(!S.hits.some(h => h[1] === '/v1/accounts'), '못 읽으면 서명 요청 없음');
    spawnSync('chown', ['nobody', F]);
    r = await S.run([], env);
    assert.match(r.out, /✅ 키 파일 주인 nobody/);
    assert.match(r.out, /✅ 빗썸 잔고 조회 OK \(키 맞음 · 이 서버 IP 로 조회 됨 · nobody 사용자로 서명\)/);
  } finally { S.close(); }
});

// ── v228 check 고침 1: 저널을 끝까지 못 보면 ✅ 아님 · 점검 node 가 죽으면 말없이 넘어가지 않음 · 표 다름(403) ≠ 답 없음 · 30초 안 · 최근 재시작만 셈

test('🩺 pt-check: 저널은 조금씩 읽어 찾음 (큰 저널 끝·조각 경계의 키도 찾음) · 끝까지 못 보면(느림·오류) "저널 +" 없이 ⚠', async () => {
  const S = await rig();
  const J = path.join(S.D, 'bin/journalctl');
  const fake = body => writeFileSync(J, `#!/bin/sh\ncase "$*" in *--since*) exit 0 ;; esac\n${body}\n`);
  try {
    // 600MB 넘게 버퍼에 담던 예전 방식 대신 흘려 읽음: 80MB 뒤 + 파이프 조각(64KB) 경계에 걸친 키도 찾음
    fake(`head -c 80000000 /dev/zero | tr '\\0' 'a'\nhead -c 65530 /dev/zero | tr '\\0' 'b'\nprintf '%s\\n' '${SEC.bithumbSecret}'`);
    let r = await S.run([], { PT_JOURNAL_MS: '20000' });
    assert.equal(r.code, 1, r.out);
    assert.match(line(r.out, /키 값이 \d+곳에서 보여요/), /^❌ 키 값이 1곳에서 보여요: journalctl/);
    // 느린 저널: 시간 초과 → ✅ 줄에 "저널 +" 없음 · ⚠ 저널을 끝까지 못 봤어요
    fake('echo ok; sleep 30');
    r = await S.run([], { PT_JOURNAL_MS: '1500' });
    assert.doesNotMatch(r.out, /✅ 키 값이 로그·백업에 없음/, '끝까지 못 봤으면 ✅ 아님');
    assert.match(r.out, /⚠ 키 새는 곳을 끝까지 못 봐서 키가 없다고 말할 수 없어요 \(파일 \d+개 봄\)/);
    assert.doesNotMatch(r.out, /괜찮아요/); assert.match(r.out, /❌ 0 → 키 새는 곳을 끝까지 못 봤어요/);
    assert.match(r.out, /⚠ 저널을 끝까지 못 봤어요/);
    assert.ok(r.ms < 25e3, 'ms ' + r.ms);
    // 저널 오류 (종료 코드 1) · 저널 프로그램 없음 → 같은 ⚠
    fake('echo part; exit 1');
    r = await S.run();
    assert.match(r.out, /⚠ 저널을 끝까지 못 봤어요/); assert.doesNotMatch(r.out, /저널 \+/);
    r = await S.run([], { PT_JOURNALCTL: path.join(S.D, 'bin/nope') });
    assert.match(r.out, /⚠ 저널을 끝까지 못 봤어요/);
    // 정상 저널 → "저널 + 파일"
    fake('echo ok');
    r = await S.run();
    assert.match(r.out, /✅ 키 값이 로그·백업에 없음 \(저널 \+ 파일 \d+개 봄/); assert.doesNotMatch(r.out, /저널을 끝까지/);
    // 소스: 저널을 통째로 버퍼에 담지 않음
    assert.doesNotMatch(read('relay/pt-check'), /maxBuffer|spawnSync\(/);
  } finally { S.close(); }
});

test('🩺 pt-check: 점검 node 가 죽으면 (메모리 부족·시간 초과) 그 칸이 말없이 사라지지 않음 · 키 새는 곳은 ❌', async () => {
  const S = await rig();
  try {
    // 키 새는 곳 검사 node 가 죽음 (kill -9) + auth.log 에 키 → 예전엔 "괜찮아요"
    writeFileSync(path.join(S.D, 'bin/journalctl'), `#!/bin/sh\ncase "$*" in *--since*) exit 0 ;; esac\nkill -9 $PPID\n`);
    S.mk('var/log/auth.log', 'COMMAND=/usr/bin/echo ' + SEC.bithumbSecret + '\n');
    let r = await S.run();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /── 키 새는 곳\n❌ 키 새는 곳 점검을 못 했어요 \(멈춤·메모리 부족\) → 잠시 뒤 다시 sudo pt-check/);
    assert.doesNotMatch(r.out, /괜찮아요/);
    // keys · status node 가 죽음 → ⚠ 못 했어요
    const real = process.execPath, bin = path.join(S.D, 'nodebin');
    S.mk('nodebin/node', `#!/bin/sh\ncase "$PT_CK" in keys|status) kill -9 $$ ;; esac\nexec "${real}" "$@"\n`, 0o755);
    writeFileSync(path.join(S.D, 'bin/journalctl'), `#!/bin/sh\necho ok\n`);
    rmSync(path.join(S.D, 'var/log/auth.log'));
    r = await S.run([], { PATH: bin + ':' + process.env.PATH });
    assert.match(r.out, /⚠ 키 내용 점검을 못 했어요 → 잠시 뒤 다시 sudo pt-check/);
    assert.match(r.out, /── 서버 앱\n⚠ 서버 앱 점검을 못 했어요/);
    assert.match(r.out, /✅ 키 값이 로그·백업에 없음/, '다른 점검은 그대로');
  } finally { S.close(); }
});

test('🩺 pt-check: 서버 표가 달라 403 → "답이 없어요/아무도 손절 못 내요/🆘" 아님 · 표 다름 ❌ + 서버 모드는 ⚠ 확인', async () => {
  const S = await rig();
  try {
    S.statusCode = 403;
    writeFileSync(path.join(S.D, 'etc/pt-srv/srv-token'), 'tokOTHER0123456789abcdef');
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 서버 프로그램은 켜져 있는데 서버 표가 달라요 \(403 · 폰도 서버를 못 볼 수 있어요\)/);
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐 · 표가 달라 서버 상태는 못 봤어요 → 폰 서버 카드·빗썸 앱에서 보유 확인/);
    assert.doesNotMatch(r.out, /답이 없어요|아무도 손절|🆘|systemctl start pt-srv/);
    // 표 파일을 못 읽음
    rmSync(path.join(S.D, 'etc/pt-srv/srv-token'));
    r = await S.run();
    assert.match(r.out, /❌ 서버 표 파일\(\/etc\/pt-srv\/srv-token\)을 못 읽어요 \(403\)/);
    // 표는 맞는데 이상한 답 (500) → ⚠
    writeFileSync(path.join(S.D, 'etc/pt-srv/srv-token'), 'tok0123456789abcdef0123');
    S.statusCode = 500;
    r = await S.run();
    assert.match(r.out, /⚠ 서버 프로그램 답이 이상해요 \(HTTP 500\)/);
    assert.doesNotMatch(r.out, /아무도 손절/);
    // 정말 답 없음 (연결 끊김) → 예전처럼 ❌ + 🆘
    S.statusCode = 0;
    r = await S.run();
    assert.match(r.out, /❌ 서버 프로그램\(8790\)이 답이 없어요/);
    assert.match(r.out, /❌ ☁️ 서버 모드 켜짐인데 서버 프로그램이 답이 없어/);
  } finally { S.close(); }
});

test('🩺 pt-check: 제일 나쁜 경우도 30초 안 (전달 서버·서버 앱 멈춤 + 느린 저널 · 셋은 같이 · 키 새는 곳은 처음부터 뒤에서)', async () => {
  const S = await rig();
  const hang = await listen(() => {});
  try {
    writeFileSync(path.join(S.D, 'bin/journalctl'), `#!/bin/sh\ncase "$*" in *--since*) exit 0 ;; esac\necho ok\nsleep 40\n`);
    const r = await S.run([], { PT_RELAY_URL: hang.url, PT_SRV_URL: hang.url });
    assert.ok(r.ms < 30e3, 'ms ' + r.ms);
    assert.match(r.out, /❌ 전달 서버가 답이 없어요 \(\/health\)/);
    assert.match(r.out, /⚠ 서버 프로그램이 6초 넘게 답이 없어요/);
    assert.match(r.out, /⚠ 저널을 끝까지 못 봤어요/);
    assert.doesNotMatch(r.out, /중간에 멈췄어요/, '저널을 끊은 뒤 기다리지 않음');
    const s = read('relay/pt-check');
    assert.match(s, /^TO=''; command -v timeout >\/dev\/null 2>&1 && TO='timeout 20'$/m);
  } finally { S.close(); hang.close(); }
});

// ── v228 check 고침 2: 큰 로그·큰 .gz 도 끝까지 · 켜지다 꺼지는 고리 ❌ · '허용 IP 맞음' 아님 · 저널 ⚠ 에 로그 지우기 안내 안 함

test('🩺 pt-check: 32MB 넘는 로그 끝 · 풀면 64MB 넘는 .gz 끝의 키도 찾음 (흘려 읽음) · 깨진 .gz 는 ⚠ 못 봤어요', async () => {
  const S = await rig();
  try {
    const fill = n => Buffer.alloc(n, 0x61);
    S.mk('var/log/syslog', Buffer.concat([fill(40 << 20), Buffer.from('\n' + SEC.bithumbSecret + '\n')]));
    S.mk('var/log/syslog.2.gz', gzipSync(Buffer.concat([fill(70 << 20), Buffer.from('\n' + SEC.bithumbKey + '\n')])));
    let r = await S.run();
    assert.equal(r.code, 1, r.out);
    const l = line(r.out, /키 값이 \d+곳에서 보여요/);
    assert.match(l, /^❌ 키 값이 2곳에서 보여요: /);
    for (const p of ['/var/log/syslog', '/var/log/syslog.2.gz']) assert.ok(l.includes(p), p);
    // 키 없는 큰 파일 → ✅ 에 셈 (봄)
    S.mk('var/log/syslog', fill(40 << 20));
    S.mk('var/log/syslog.2.gz', gzipSync(fill(70 << 20)));
    S.mk('var/log/bad.1.gz', Buffer.from('not gzip at all ' + 'x'.repeat(100)));
    r = await S.run();
    assert.doesNotMatch(r.out, /✅ 키 값이 로그·백업에 없음/, '못 읽은 파일이 있으면 ✅ 아님');
    assert.match(r.out, /⚠ 키 새는 곳을 끝까지 못 봐서/); assert.doesNotMatch(r.out, /괜찮아요/);
    assert.match(r.out, /⚠ 로그 1개를 못 읽어 못 봤어요 \(\/var\/log\/bad\.1\.gz/);
    // 시간 안에 못 끝내면 ⚠ (✅ 만으로 끝나지 않음)
    r = await S.run([], { PT_SCAN_MS: '1' });
    assert.match(r.out, /⚠ 로그 파일이 많아 끝까지 못 봤어요/);
    assert.doesNotMatch(r.out, /✅ 키 값이 로그·백업에 없음/); assert.doesNotMatch(r.out, /괜찮아요/);
    const s = read('relay/pt-check');
    assert.doesNotMatch(s, /maxOutputLength|st\.size > MAXF/);
    assert.match(s, /zlib\.createGunzip\(\)/);
  } finally { S.close(); }
});

test('🩺 pt-check: 켜지자마자 꺼지는 고리 (activating · 10분 재시작 3번+) → ❌ 자꾸 다시 켜져요 · "systemctl start" 안내 안 함', async () => {
  const S = await rig();
  try {
    writeFileSync(path.join(S.D, 'units'), 'pt-srv=activating\npt-relay=active\npt-srv-watch.timer=active\n');
    writeFileSync(path.join(S.D, 'restarts'), 'pt-srv.service: Scheduled restart job, restart counter is at 1.\n'.repeat(5));
    S.statusCode = 0;
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ pt-srv 가 자꾸 다시 켜져요 \(10분 동안 자동 재시작 5번 · 켜지다 꺼짐\) → sudo pt-srv-status 로 기록 보기/);
    assert.doesNotMatch(r.out, /켜지는 중/);
    assert.match(r.out, /❌ 서버 프로그램\(8790\)이 답이 없어요 → sudo pt-srv-status 로 기록 보기/);
    assert.match(r.out, /아무도 손절을 못 내요 → 폰 🆘 매도 · sudo pt-srv-status/);
    assert.doesNotMatch(r.out, /systemctl start pt-srv/);
    // 처음 켜지는 중 (재시작 적음) → ⚠ 켜지는 중
    writeFileSync(path.join(S.D, 'restarts'), 'pt-srv.service: Scheduled restart job, restart counter is at 1.\n');
    r = await S.run();
    assert.match(r.out, /⚠ pt-srv 가 켜지는 중이에요/);
    assert.doesNotMatch(r.out, /자꾸 다시 켜져요/);
  } finally { S.close(); }
});

test('🩺 pt-check: 저널을 끝까지 못 봐도 로그 지우기(vacuum) 안내 안 함 · 최근 것부터 읽음(-r)', async () => {
  const S = await rig();
  try {
    writeFileSync(path.join(S.D, 'bin/journalctl'), `#!/bin/sh\ncase "$*" in *--since*) exit 0 ;; esac\necho "$@" > ${S.D}/jargs\necho ok; sleep 30\n`);
    const r = await S.run([], { PT_JOURNAL_MS: '1500' });
    const l = line(r.out, /저널을 끝까지 못 봤어요/);
    assert.match(l, /^⚠ 저널을 끝까지 못 봤어요 .*최근 것부터 2초만 봄.* → 조용할 때 다시 sudo pt-check/);
    assert.doesNotMatch(l, /vacuum/);
    assert.match(readFileSync(path.join(S.D, 'jargs'), 'utf8'), /(^| )-r( |$)/);
  } finally { S.close(); }
});

// ── v228 check 고침 3: 서버 모드 켜짐 + 근무 꺼짐 ❌ · 가상·새 매수 멈춤 ⚠ · 전달 서버 비밀번호 사본 없음/다름 ❌ · 다 못 본 키 검사는 ✅ 아님 · 샌 키 종류별 안내 · 서버 주문 표(fence-token)

test('🩺 pt-check: 서버 모드 켜짐인데 근무 꺼짐 → ❌ 손절을 아무도 안 봐요 (보유 있음) · 보유 0 이면 ⚠ · 켜는 중 ⚠ · 가상 ⚠ · 새 매수 멈춤 ⚠', async () => {
  const S = await rig();
  try {
    S.status = { ...S.status, running: false, tradeMode: 'live' };
    let r = await S.run();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /❌ ☁️ 서버 모드 켜짐인데 서버 근무가 꺼져 있어 손절을 아무도 안 봐요 · 번호 abc123 · 보유 1개 · 결과 모르는 주문 0개 → 폰 서버 카드에서 근무 켜기/);
    assert.doesNotMatch(r.out, /✅ ☁️ 서버 모드 켜짐/); assert.doesNotMatch(r.out, /괜찮아요/);
    S.status = { ...S.status, positions: [], intents: 1 };
    r = await S.run();
    assert.match(r.out, /❌ ☁️ 서버 모드 켜짐인데 서버 근무가 꺼져/, '결과 모르는 주문이 있으면 ❌');
    S.status = { ...S.status, positions: [], intents: 0 };
    r = await S.run();
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐인데 서버 근무가 꺼져 있어 아무도 매매 안 해요/);
    S.status = { ...S.status, positions: [{ m: 'KRW-XRP' }], mode: { ...S.status.mode, phase: 'arming' } };
    r = await S.run();
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜는 중 · 서버 근무는 아직 꺼짐/);
    // 서버 모드 꺼짐(폰이 매매)이면 근무 꺼짐은 정상
    rmSync(path.join(S.D, 'var/lib/pt-fence/mode-on'));
    S.status = { ...S.status, positions: [], mode: { on: false, sid: '-', phase: 'idle' } };
    r = await S.run();
    assert.doesNotMatch(r.out, /근무가 꺼져/); assert.equal(r.code, 0, r.out);
    S.mk('var/lib/pt-fence/mode-on', '{}');
    S.status = { ...S.status, running: true, tradeMode: 'paper', paused: true, positions: [{ m: 'KRW-XRP' }], mode: { on: true, sid: 'abc123', phase: 'idle' } };
    r = await S.run();
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /✅ ☁️ 서버 모드 켜짐 \(서버가 매매\)/);
    assert.match(r.out, /⚠ ☁️ 서버 앱이 가상 매매예요 \(진짜 주문 안 냄\) → 폰 서버 카드에서 실전으로/);
    assert.match(r.out, /⚠ ☁️ 서버 앱이 새 매수 멈춤이에요 \(보유 손절은 봄\) → 폰 서버 카드에서 ▶ 새 매수 풀기/);
    S.status = { ...S.status, tradeMode: 'hand', paused: false };
    r = await S.run();
    assert.doesNotMatch(r.out, /가상 매매|새 매수 멈춤이에요/);
  } finally { S.close(); }
});

test('🩺 pt-check: 전달 서버는 키 파일 비밀번호를 받는데 서버 앱 사본(secrets.json)이 옛것·없음 → ❌ 주문·손절이 막혀요', async () => {
  const S = await rig();
  const F = path.join(S.D, 'etc/pt-srv/secrets.json');
  try {
    writeFileSync(F, JSON.stringify({ ...SEC, relayKey: 'RKoldRelayPassword0000' })); chmodSync(F, 0o600);
    let r = await S.run();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /✅ 전달 서버 길 OK/, '전달 서버는 키 파일로 통과 (pt-check 는 키 파일을 씀)');
    assert.match(r.out, /❌ 서버 앱의 전달 서버 비밀번호 사본이 달라 주문·손절이 막혀요 → sudo pt-keys \(Enter 만\)/);
    const { relayKey, ...noRk } = SEC;
    writeFileSync(F, JSON.stringify(noRk));
    r = await S.run();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /❌ 서버 앱에 전달 서버 비밀번호 사본이 없어 주문·손절이 막혀요 → sudo pt-keys \(Enter 만\)/);
    // 전달 서버 키 파일이 없으면 (전달 서버 없음) 사본 검사 안 함
    rmSync(path.join(S.D, 'etc/pt-relay/key'));
    r = await S.run();
    assert.doesNotMatch(r.out, /비밀번호 사본/);
  } finally { S.close(); }
});

test('🩺 pt-check: 텔레그램 토큰만 샘 → 빗썸 키 새로 만들라고 안 함 (BotFather) · Claude 키만 → 콘솔 · 서버 주문 표가 로그에 → ⚠', async () => {
  const S = await rig();
  try {
    S.mk('var/log/syslog', 'bot ' + SEC.tgToken + '\n');
    let r = await S.run();
    assert.equal(r.code, 1, r.out);
    let l = line(r.out, /키 값이 \d+곳에서 보여요/);
    assert.match(l, /^❌ 키 값이 1곳에서 보여요: \/var\/log\/syslog \(텔레그램 토큰 · 값은 안 보여 줌\) → 그 파일·기록을 지우고 텔레그램 BotFather 에서 토큰 새로 받기 → sudo pt-keys/);
    assert.doesNotMatch(l, /빗썸/);
    S.mk('var/log/syslog', 'ai ' + SEC.claudeKey + '\n');
    r = await S.run();
    l = line(r.out, /키 값이 \d+곳에서 보여요/);
    assert.match(l, /\(Claude 키 · 값은 안 보여 줌\) → 그 파일·기록을 지우고 Claude 콘솔에서 키 새로 만들기 → sudo pt-keys/);
    assert.doesNotMatch(l, /빗썸|텔레그램/);
    S.mk('var/log/syslog', 'fence ' + FT + '\n');
    r = await S.run();
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /⚠ 전달 서버 비밀번호·서버 주문 표가 1곳에서 보여요: \/var\/log\/syslog/);
  } finally { S.close(); }
});

test('🩺 pt-check: 서버 주문 표(fence-token) 없음 · 모양 틀림 · Caddy 사본과 다름 · Caddy 사본 없음 · 주인 다름 → ❌ (값은 안 보임)', async () => {
  const S = await rig();
  const A = path.join(S.D, 'etc/pt-srv/fence-token'), B = path.join(S.D, 'etc/pt-relay/fence-token');
  try {
    let r = await S.run();
    assert.match(r.out, /✅ 서버 주문 표\(fence-token\) 있음 · 주인 \S+ \(값은 안 보여 줌\)/);
    rmSync(A);
    r = await S.run();
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /❌ 서버 주문 표\(fence-token\)가 없어 서버 매수가 막혀요 → 서버 보유 0 일 때 설치 다시/);
    S.mk('etc/pt-srv/fence-token', 'short', 0o600);
    r = await S.run();
    assert.match(r.out, /❌ 서버 주문 표\(fence-token\) 모양이 틀려 서버 매수가 막혀요/);
    S.mk('etc/pt-srv/fence-token', FT.replace('F', 'G'), 0o600);
    r = await S.run();
    assert.match(r.out, /❌ 서버 주문 표 두 벌\(서버 앱·Caddy\)이 달라 서버 매수가 막혀요/);
    S.mk('etc/pt-srv/fence-token', FT + '\n', 0o600);
    rmSync(B);
    r = await S.run();
    assert.match(r.out, /❌ Caddy 쪽 서버 주문 표가 없어 서버 매수가 막혀요/);
    S.mk('etc/pt-relay/fence-token', FT + '\n', 0o640);
    r = await S.run([], { PT_SRV_USER: 'pt-srv-nobody' });
    assert.match(r.out, /❌ 서버 주문 표 주인이 \S+ 예요 → sudo chown pt-srv-nobody:pt-srv-nobody/);
    // pt-srv 로 읽기 검사 (값은 안 읽음 · 읽을 수 있는지만)
    const s = read('relay/pt-check');
    assert.match(s, /fs\.accessSync\(E\.PT_FT, fs\.constants\.R_OK\)/);
    assert.match(s, /runuser -u "\$SU" -- env PT_CK=bithumb [^\n]*PT_FT="\$FT" PT_FT_HAS="\$FTHAS"/);
  } finally { S.close(); }
});

// ── v228 check 고침 4: 자산조회만 꺼짐 · 서버 앱 준비 중·멈춤이면 "서버가 매매" ✅ 안 띄움 · /srv/* 길과 서버 표 사본

test('🩺 pt-check: 자산조회만 꺼짐 (잔고 조회 out_of_scope · 주문 조회 OK) → ❌ 자산조회 켜기 · 키 다시 복사·IP 확인으로 안 보냄', async () => {
  const S = await rig();
  try {
    S.bit = 'scope'; S.ordersBit = 'ok';
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 빗썸 잔고 조회 권한이 없어요 \(out_of_scope\) → 빗썸 API 관리에서 '자산조회' 켜기/);
    assert.match(r.out, /✅ 빗썸 주문 조회 OK/);
    assert.doesNotMatch(r.out, /키가 틀렸거나|다시 복사/);
    // 이름이 scope 가 아니어도 주문 조회가 되면 키·IP 는 맞음 → 자산조회
    S.bit = 'key'; S.ordersBit = 'ok';
    r = await S.run();
    assert.match(r.out, /❌ 빗썸 잔고 조회 권한이 없어요 \(invalid_access_key\) → 빗썸 API 관리에서 '자산조회' 켜기/);
    // 둘 다 키 틀림 → 예전처럼 다시 복사
    S.ordersBit = 'key';
    r = await S.run();
    assert.match(r.out, /❌ 빗썸 키가 틀렸거나 권한이 없어요 \(invalid_access_key\) → IP 허용 13\.124\.119\.8 확인 · 키는 빗썸 API 관리에서 다시 복사해 sudo pt-keys/);
    assert.doesNotMatch(r.out, /자산조회' 켜기/);
  } finally { S.close(); }
});

test('🩺 pt-check: 서버 모드 켜짐 + 서버 앱 준비 중 · 멈춤 → "서버가 매매" ✅ 안 띄움 · ⚠ 손절 못 봐요 → 🆘 매도 준비 (보유 0 이면 🆘 없음)', async () => {
  const S = await rig();
  try {
    S.status = { ok: false, err: '앱 준비 중', v: 'srv-5.1', up: 30, keys: true, mode: { on: true, sid: 'abc', phase: 'idle' } };
    let r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 서버 앱\(크롬\): 앱 준비 중/);
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐 · 서버 앱이 준비 중이라 지금 손절을 못 봐요 · 번호 abc · 보유 \?개 · 결과 모르는 주문 \?개 → 폰 🆘 매도 준비/);
    assert.doesNotMatch(r.out, /✅ ☁️|서버가 매매/);
    S.status = { ok: true, ver: 'pt-v228', v: 'srv-5.1', up: 3600, beatAt: Date.now() - 600e3, running: true, positions: [{ m: 'KRW-XRP' }], intents: 0, keys: true, mode: { on: true, sid: 'abc123', phase: 'idle' } };
    r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 서버 앱\(크롬\)이 멈춘 것 같아요/);
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐 · 서버 앱이 멈춰 지금 손절을 못 봐요 · 번호 abc123 · 보유 1개 · 결과 모르는 주문 0개 → 폰 🆘 매도 준비/);
    assert.doesNotMatch(r.out, /✅ ☁️|서버가 매매/);
    S.status = { ...S.status, positions: [] };
    r = await S.run();
    assert.match(r.out, /⚠ ☁️ 서버 모드 켜짐 · 서버 앱이 멈춰 지금 매매를 못 해요 · 번호 abc123 · 보유 0개/);
    assert.doesNotMatch(r.out, /🆘/);
    // 살아 있으면 예전처럼 ✅
    S.status = { ...S.status, beatAt: Date.now(), positions: [{ m: 'KRW-XRP' }] };
    r = await S.run();
    assert.match(r.out, /✅ ☁️ 서버 모드 켜짐 \(서버가 매매\) · 번호 abc123 · 보유 1개/);
  } finally { S.close(); }
});

test('🩺 pt-check: 폰이 쓰는 /srv/* 길 (/srv/ping) · 서버 표 Caddy 사본 다름·없음·권한 → ❌ (값은 안 보임) · "전달 서버 길 OK" 아님', async () => {
  const S = await rig();
  const TR = path.join(S.D, 'etc/pt-relay/srv-token');
  try {
    let r = await S.run();
    assert.equal(r.code, 0, r.out);
    assert.ok(S.relayHits.some(h => h[0] === '/srv/ping' && h[1] === SEC.relayKey), '비밀번호는 머리말로');
    // 사본이 다름 → Caddy 가 틀린 표를 붙여 403
    writeFileSync(TR, 'tokOTHER0123456789abcdef'); chmodSync(TR, 0o640);
    r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 전달 서버로 서버 앱에 못 가요 \(\/srv\/ping\) → 폰 서버 카드·서버 모드 끄기가 안 돼요 · 서버 보유 0 일 때 설치 다시/);
    assert.match(r.out, /❌ 서버 표 두 벌\(서버 프로그램·Caddy\)이 달라 폰이 서버를 못 봐요 → 서버 보유 0 일 때 설치 다시/);
    assert.doesNotMatch(r.out, /전달 서버 길 OK/);
    assert.ok(!r.out.includes('tokOTHER') && !r.out.includes('tok0123'), '표 값은 안 나옴');
    // 사본 없음
    rmSync(TR);
    r = await S.run();
    assert.match(r.out, /❌ Caddy 쪽 서버 표\(srv-token\)가 없어 폰이 서버를 못 봐요/);
    // 같지만 권한이 다름 (644 · 다른 그룹)
    writeFileSync(TR, 'tok0123456789abcdef0123'); chmodSync(TR, 0o644);
    r = await S.run();
    assert.match(r.out, /❌ Caddy 쪽 서버 표 권한이 \S+ 644 예요 \(pt-relay 640 이어야 함\) → sudo chown root:pt-relay .* && sudo chmod 640/);
    chmodSync(TR, 0o640);
    r = await S.run([], { PT_RELAY_GROUP: 'pt-relay-nobody' });
    assert.match(r.out, /❌ Caddy 쪽 서버 표 권한이/);
    // 사본은 맞는데 /srv/* 가 404 (Caddy 규칙 문제) → ❌
    S.relay.srv = 404;
    r = await S.run();
    assert.equal(r.code, 1);
    assert.match(r.out, /❌ 전달 서버로 서버 앱에 못 가요 \(\/srv\/ping\)/);
    assert.match(r.out, /✅ 서버 표\(srv-token\) 두 벌 같음/);
    // 서버 프로그램도 답이 없으면 ⚠ 만 (❌ 는 아래 서버 앱 칸에서 한 번)
    S.relay.srv = null; S.statusCode = 0;
    writeFileSync(TR, 'tokX'); chmodSync(TR, 0o640);
    r = await S.run();
    assert.match(r.out, /⚠ 전달 서버로 서버 앱에 못 가요 \(\/srv\/ping · 서버 프로그램도 답이 없음/);
    assert.match(r.out, /❌ 서버 프로그램\(8790\)이 답이 없어요/);
  } finally { S.close(); }
});
