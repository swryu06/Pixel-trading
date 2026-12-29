// 🧰 v228 설치·업그레이드·끄기 스크립트: 다시 깔기 멈춤 판단 · 예전(v227) 주인 server → 비트 미리 · 펜스 토큰 · pt-fence off --force · pt-srv-stop · 감시(--probe) · 자동 보안 업데이트 · pt-keys
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { spawnSync, spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ModeCtl } from '../../server/mode.mjs';
import { Mirror, keepLoad } from '../../server/mirror.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
// 작은 가짜 runner (/status · /ping) · 답을 바꿀 수 있음
async function fakeRunner() {
  const st = { body: { ok: true, positions: [] }, ping: 200, hits: [] };
  const srv = http.createServer((req, res) => {
    st.hits.push([req.url, req.headers['x-pt-srv'] || '']);
    if (req.url === '/ping') { res.writeHead(st.ping); return res.end('{"ok":true}'); }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(st.body));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  st.url = `http://127.0.0.1:${srv.address().port}`; st.close = () => srv.close();
  return st;
}
const run = (f, args, env, input) => { const r = spawnSync('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env }, input: input ?? '' }); return { code: r.status, out: String(r.stdout) + String(r.stderr) }; };
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

test('🧰 🔧 ON=0개 설치 멈춤 판단 (srv_check 의 node 부분 그대로): 펜스 켜짐 → on · 서버 보유·주문·모름 → held · 서버 프로그램 꺼짐 → mode.json 으로 · 답이 이상함 → unknown · 꺼짐+보유 0 → 진행', () => {
  const s = read('relay/srv-install.sh');
  const js = between(s, '$NH node -e \'', "' 2>/dev/null) || WHY=unknown");
  const D = mkdtempSync(path.join(tmpdir(), 'chk-'));
  const lease = path.join(D, 'lease.json'), mj = path.join(D, 'mode.json');
  const T = (j, { on = 0, lg = 0, rc = 0, holder = null, m } = {}) => {
    if (holder) writeFileSync(lease, JSON.stringify({ holder })); else writeFileSync(lease, 'x');
    if (m === undefined) writeFileSync(mj, 'x'); else writeFileSync(mj, JSON.stringify(m));
    const r = spawnSync(process.execPath, ['-e', js], { input: j == null ? '' : JSON.stringify(j), env: { PT_ON: String(on), PT_LG: String(lg), PT_RC: String(rc), PT_LEASE: lease, PT_MJ: mj } });
    assert.equal(r.status, 0, String(r.stderr)); return String(r.stdout);
  };
  const P = { ok: true, positions: [{ m: 'KRW-XRP' }], intents: 0 }, Z = { ok: true, positions: [], intents: 0 };
  assert.equal(T(Z, { on: 1 }), 'on', '펜스 켜짐이면 보유 0 이어도 멈춤 (폰에서 먼저 끄기)');
  assert.equal(T(P), 'held', '서버 보유');
  assert.equal(T({ ok: true, positions: [], intents: 2 }), 'held', '결과 모르는 주문');
  assert.equal(T({ ok: true, positions: [] }), 'held', 'intents 칸이 없으면 모름 → 멈춤');
  assert.equal(T({ ok: true, intents: 0 }), 'held', 'positions 칸이 없으면 모름 → 멈춤');
  assert.equal(T({ ...P, running: true, mode: 'paper' }), 'held', '가상이어도 보유면 멈춤 (예전 길 판단 없음)');
  assert.equal(T(Z), '', '꺼짐 + 보유·주문 0 → 진행 (같은 v228 다시 깔기 · 예전 v226/v227 도 같은 규칙)');
  assert.equal(T({ ok: false, err: '앱 준비 중' }), 'unknown');
  assert.equal(T(null, { rc: 28 }), 'unknown', '답이 늦음');
  assert.equal(T(null, { rc: 7 }), '', '🔧 z1: 서버 프로그램 꺼짐 + mode.json 없음 + 펜스 꺼짐 = 켠 적 없음 (처음 설치가 중간에 멈춤) → 새로 깔기');
  assert.equal(T(null, { rc: 7, lg: 1, holder: 'phone' }), 'down', '예전 표시가 있으면 모름 → 멈춤');
  // 🔧 z1: 서버 앱이 준비 안 됨(ok:false) · 답이 늦음 → 펜스가 꺼져 있으면 mode.json 으로 (고장 난 크롬·앱을 다시 깔아 고칠 수 있게)
  const FLAT = { mode: 'off', phase: 'idle', sid: 'abcd', parked: true, held: 0, intents: 0 };
  assert.equal(T({ ok: false, err: '앱 준비 중', mode: { on: false } }, { m: FLAT }), '', '쉼 · 보유 0 + 앱 준비 안 됨 → 진행');
  assert.equal(T(null, { rc: 28, m: FLAT }), '', '답이 늦음 + 쉼 · 보유 0 → 진행');
  assert.equal(T({ ok: false, err: '앱 느림' }, { m: { mode: 'off', phase: 'idle', sid: '' } }), '', '켠 적 없는 서버 + 앱 준비 안 됨 → 진행');
  assert.equal(T({ ok: false, err: '앱 준비 중' }, { m: { ...FLAT, held: 1 } }), 'unknown', '보유 남음 + 앱 준비 안 됨 → 모름');
  assert.equal(T({ ok: false, err: '앱 준비 중' }, { m: { ...FLAT, forced: true, parked: false, held: -1 } }), 'held', '강제 꺼짐 → 멈춤');
  assert.equal(T({ ok: false, err: '앱 준비 중' }, { on: 1, m: FLAT }), 'on');
  assert.equal(T(null, { rc: 7, m: { mode: 'off', phase: 'idle', sid: '' } }), '', '켠 적 없는 서버 (꺼짐) → 진행');
  assert.equal(T(null, { rc: 7, m: { mode: 'off', phase: 'idle', sid: 'abcd', parked: true, held: 0, intents: 0 } }), '', '끄기 끝 (보유 0) → 진행');
  assert.equal(T(null, { rc: 7, m: { mode: 'off', phase: 'idle', sid: 'abcd', parked: true, held: 2, intents: 0 } }), 'down');
  assert.equal(T(null, { rc: 7, m: { mode: 'off', phase: 'idle', sid: 'abcd' } }), 'down', '쉼 표시가 없으면 모름');
  for (const m of [{ mode: 'on', phase: 'idle' }, { mode: 'off', phase: 'flatten' }, { mode: 'off', phase: 'idle', forced: true }, { mode: 'off', phase: 'idle', unknown: true }]) assert.equal(T(null, { rc: 7, m }), 'held', JSON.stringify(m));
  assert.equal(T(Z, { lg: 1, holder: 'server' }), 'on', '예전 v227 표시 + 주인 server → 멈춤 (이어 올리지 않음)');
  assert.equal(T(Z, { lg: 1, holder: 'phone' }), '');
  // 순서: 처음 · Caddy 바꾸기 앞 · 다시 켜기 앞에서 다시 봄 → 끄고 지우기 → 바꾸기
  const i0 = s.indexOf('\nsrv_guard\n'), i1 = s.indexOf('  srv_guard  # 다시 켜기 바로 앞'), i2 = s.indexOf('\nsrv_guard  # 다시 켜기 바로 앞'), iC = s.indexOf('\nsrv_clean  #'), iSwap = s.indexOf('\nsrv_swap\n');
  assert.ok(i0 > 0 && i1 > i0 && i2 > i1 && iC > i2 && iSwap > iC, JSON.stringify([i0, i1, i2, iC, iSwap]));
  assert.doesNotMatch(s, /PT_FORCE|srv_hold|srv_busy|srv_unhold|legacy|LEGACY|이어 매매|cmd.*hold/, '예전 업그레이드 길·새 매수 멈춤(hold) 없음');
  assert.match(s, /설치는 서버 모드가 꺼져 있고 서버 보유·주문이 0 일 때만 해요/);
});

// 진짜로 셸을 돌려 봄: 처음 깔기 (서버 없음) · 같은 v228 다시 깔기 (꺼짐 + 보유 0) · 서버 보유 있음 · 펜스 켜짐 · 프로그램 꺼짐
test('🧰 🔧 ON=0개 설치 셸: 처음 = 그냥 진행 · 다시 깔기는 꺼짐+보유 0 일 때만 (예전 기록 지움 · 키는 그대로) · 보유·펜스 켜짐·모름 → 한국어로 멈추고 아무것도 안 바뀜', async () => {
  const s = read('relay/srv-install.sh');
  const fn = between(s, "FDIR=/var/lib/pt-fence\n", '\nsrv_guard\n');
  // 🔧 z2: /cmd = flatchk (서버가 빗썸으로 확인) 답 · 기본은 '확인 못 함'
  const mkRunner = async (body, cmd = { ok: false, held: [], msg: '앱이 답 없음' }) => {
    const srv = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(req.url === '/cmd' ? cmd : body)); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); return { port: srv.address().port, close: () => srv.close() };
  };
  const world = ({ old = true, fence = false } = {}) => {
    const d = mkdtempSync(path.join(tmpdir(), 'pt-inst-'));
    for (const x of ['opt', 'lib', 'fence', 'etc', 'relay']) mkdirSync(path.join(d, x));
    if (old) { writeFileSync(path.join(d, 'lib', 'mode.json'), JSON.stringify({ mode: 'off', phase: 'idle', sid: 'abcd', parked: true, held: 0, intents: 0 })); mkdirSync(path.join(d, 'lib', 'mirror')); writeFileSync(path.join(d, 'lib', 'mirror', 'state'), '{"positions":[]}'); }
    if (fence) writeFileSync(path.join(d, 'fence', 'mode-on'), '{}');
    writeFileSync(path.join(d, 'fence', 'phone-1'), 'x');
    writeFileSync(path.join(d, 'etc', 'srv-token'), 'T'.repeat(48)); writeFileSync(path.join(d, 'etc', 'secrets.json'), '{"bithumbKey":"K"}');
    return d;
  };
  const sh = async (d, port, { old = true } = {}) => {
    const body = fn.replaceAll('/var/lib/pt-srv', path.join(d, 'lib')).replaceAll('/etc/pt-srv/srv-token', path.join(d, 'etc', 'srv-token')).replaceAll('127.0.0.1:8790', `127.0.0.1:${port}`).replaceAll('/etc/pt-relay/fence-on', path.join(d, 'relay', 'fence-on')).replaceAll('/etc/systemd/system/pt-srv.service', path.join(d, 'nounit'));
    const f = path.join(d, 'g.sh');
    writeFileSync(f, `set -eu\nSRC=x; DIR=${old ? path.join(d, 'opt') : path.join(d, 'noopt')}; FDIR=${d}/fence\nnh() { "$@"; }\nsystemctl() { echo "$*" >> ${d}/sc.log; }\n${body}\nsrv_guard\necho GUARD-OK\nsrv_guard\nsrv_clean\necho CLEAN-OK\n`);
    if (!old) { rmSync(path.join(d, 'lib'), { recursive: true }); }
    return promisify(execFile)('bash', [f], { env: { PATH: process.env.PATH } }).then(r => ({ code: 0, out: r.stdout + r.stderr }), e => ({ code: e.code, out: String(e.stdout) + String(e.stderr) }));
  };
  const Z = await mkRunner({ ok: true, positions: [], intents: 0 }), H = await mkRunner({ ok: true, positions: [{ market: 'KRW-XRP' }], intents: 0 }, { ok: false, held: ['KRW-XRP'], msg: '' });
  try {
    // 처음 깔기: 서버 프로그램 없음 → 아무것도 안 봄
    let d = world({ old: false });
    let r = await sh(d, 1, { old: false }); assert.equal(r.code, 0, r.out); assert.match(r.out, /GUARD-OK[\s\S]*CLEAN-OK/); assert.ok(!existsSync(path.join(d, 'sc.log')), '서버 프로그램을 안 건드림');
    // 같은 v228 다시 깔기 (꺼짐 + 보유 0): 진행 · 끄고 예전 기록 지움 · 키·토큰 그대로
    d = world();
    r = await sh(d, Z.port); assert.equal(r.code, 0, r.out); assert.match(r.out, /GUARD-OK[\s\S]*예전 서버 기록을 지웠어요[\s\S]*CLEAN-OK/);
    assert.match(readFileSync(path.join(d, 'sc.log'), 'utf8'), /^stop pt-srv$/m, '지우기 전에 서버 프로그램을 끔');
    assert.ok(!existsSync(path.join(d, 'lib', 'mode.json')) && !existsSync(path.join(d, 'lib', 'mirror')), '예전 서버 기록 지움');
    assert.ok(!existsSync(path.join(d, 'fence', 'phone-1')));
    assert.ok(existsSync(path.join(d, 'etc', 'secrets.json')) && existsSync(path.join(d, 'etc', 'srv-token')), '키·토큰은 그대로');
    // 서버 보유 있음 → 멈춤 · 아무것도 안 바뀜
    d = world();
    r = await sh(d, H.port); assert.equal(r.code, 1, r.out); assert.match(r.out, /서버가 빗썸에서 확인: 서버 코인·주문이 남았어요 \(XRP\) → 다시 깔면 아무도 손절을 안 봐서 다시 깔지 않았어요/); assert.doesNotMatch(r.out, /GUARD-OK/); assert.ok(!existsSync(path.join(d, 'sc.log')));
    assert.ok(existsSync(path.join(d, 'lib', 'mode.json')), '그대로');
    // 펜스 켜짐 (보유 0 이어도) → 멈춤
    d = world({ fence: true });
    r = await sh(d, Z.port); assert.equal(r.code, 1, r.out); assert.match(r.out, /서버 모드가 켜져 있어요[\s\S]*폰 ⚙ ☁️ 서버 모드 끄기/); assert.ok(existsSync(path.join(d, 'fence', 'mode-on')));
    // 서버 프로그램 꺼짐 + 켠 적 있음(쉼 표시 없음) → 모름 → 멈춤
    d = world(); writeFileSync(path.join(d, 'lib', 'mode.json'), JSON.stringify({ mode: 'off', phase: 'idle', sid: 'abcd' }));
    r = await sh(d, 1); assert.equal(r.code, 1, r.out); assert.match(r.out, /서버 프로그램이 꺼져 있어 서버 보유를 확인하지 못했어요/);
    // 🔧 z1: 처음 설치가 3단계(폴더 만들기) 뒤에 멈춤 (버전 · npm · 크롬 · apt 잠금) → 다시 돌리면 그냥 진행 (폴더만 있고 mode.json·유닛·서버 프로그램 없음)
    d = world(); rmSync(path.join(d, 'lib', 'mode.json')); rmSync(path.join(d, 'lib', 'mirror'), { recursive: true });
    r = await sh(d, 1); assert.equal(r.code, 0, r.out); assert.match(r.out, /GUARD-OK[\s\S]*CLEAN-OK/); assert.doesNotMatch(r.out, /systemctl start pt-srv/);
    // 🔧 z1: 같은 v228 다시 깔기인데 서버 앱(크롬)이 준비 안 됨 (ok:false) · 쉼 · 보유 0 → 진행 (다시 깔기가 고치는 길)
    const NR = await mkRunner({ ok: false, err: '앱 준비 중', mode: { on: false, parked: true, held: 0, intents: 0 } });
    try {
      d = world();
      r = await sh(d, NR.port); assert.equal(r.code, 0, r.out); assert.match(r.out, /GUARD-OK[\s\S]*예전 서버 기록을 지웠어요[\s\S]*CLEAN-OK/);
      // 같은데 mode.json 이 보유 남음 → 멈춤 + 'systemctl stop' 안내
      d = world(); writeFileSync(path.join(d, 'lib', 'mode.json'), JSON.stringify({ mode: 'off', phase: 'idle', sid: 'abcd', parked: true, held: 1, intents: 0 }));
      r = await sh(d, NR.port); assert.equal(r.code, 1, r.out); assert.match(r.out, /답이 늦어[\s\S]*sudo systemctl stop pt-srv 뒤 다시/);
    } finally { NR.close(); }
  } finally { Z.close(); H.close(); }
});

test('🧰 설치: srv-5.1 파일 묶음 · 펜스 토큰(없을 때만 · 줄바꿈 없이 · 두 벌 같게) · 비트 폴더 · Caddy 검사 env · 8791 /j 200 · 감시 타이머 · 보안 업데이트만 · pt-fence on 없음', () => {
  const s = read('relay/srv-install.sh');
  assert.match(s, /^VER=srv-5.1 /m);
  assert.equal((s.match(/runner\.mjs lib\.mjs mode\.mjs stream\.mjs mirror\.mjs synccore\.mjs toss\.mjs package\.json/g) || []).length, 3);
  assert.doesNotMatch(s, /lease\.mjs|pt-fence on|fence-on --wait|seenProto|이어 매매/);
  assert.match(s, /if ! grep -Eq '\^\[A-Za-z0-9_-\]\{32,128\}\$' \/etc\/pt-srv\/fence-token/);
  assert.match(s, /head -c 32 \/dev\/urandom \| base64 \| tr '\+\/' '-_' \| tr -d '=\\n' > \/etc\/pt-srv\/fence-token/);
  // 진짜로: 만든 토큰 모양 (줄바꿈 없음 · Caddy 정규식에 맞음)
  const tok = spawnSync('sh', ['-c', "head -c 32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\\n'"]).stdout.toString();
  assert.match(tok, /^[A-Za-z0-9_-]{43}$/);
  assert.match(s, /chown pt-srv:pt-srv \/etc\/pt-srv\/fence-token && chmod 600/);
  assert.match(s, /chown root:pt-relay \/etc\/pt-relay\/fence-token && chmod 640/);
  assert.match(s, /cmp -s \/etc\/pt-srv\/fence-token \/etc\/pt-relay\/fence-token/);
  assert.match(s, /chown pt-srv:pt-relay "\$FDIR" && chmod 2750 "\$FDIR"/, "🔧 리허설: setgid → 새 mode-on 도 pt-relay 무리");
  assert.match(s, /PT_FLAG_DIR="\$FDIR" PT_FENCE_TOKEN_FILE=\/etc\/pt-relay\/fence-token [^\n]*PT_FB_LOG="\$CK\/phone\.log"/);
  assert.match(s, /http:\/\/127\.0\.0\.1:8791\/j/); assert.match(s, /\[ "\$C" = 200 \]/);
  assert.match(s, /ExecStart=\/usr\/local\/bin\/pt-srv-status --probe/); assert.match(s, /OnUnitActiveSec=1min/);
  assert.match(s, /systemctl enable --now pt-srv-watch\.timer/);
  assert.match(s, /\/etc\/apt\/apt\.conf\.d\/52pt-unattended/);
  assert.match(s, /"\$\{distro_id\}:\$\{distro_codename\}-security"/);
  assert.match(s, /Unattended-Upgrade::Automatic-Reboot "false";/);
  assert.match(s, /Package-Blacklist \{ "caddy"; "google-chrome\.\*"; "nodejs"; \};/);
  assert.match(s, /APT::Periodic::Unattended-Upgrade "1";/);
  assert.match(s, /\$nrconf\{override_rc\}\{qr\(\^pt-srv\\\.service\$\)\} = 0;/, 'needrestart 막기 그대로');
  assert.doesNotMatch(between(s, '52pt-unattended <<', 'APT\n  printf'), /-updates"|Automatic-Reboot "true"/);
  // 다음 할 일: 키 → 허용 IP → 폰 IP → 자동 스냅샷 → 서버 모드 켜기
  const tail = s.slice(s.indexOf('다음 할 일 (순서대로)'));
  const order = ['sudo pt-keys', '허용 IP', '서버 고정 IP', '자동 스냅샷 켜기', '☁️ 서버 모드 켜기'].map(x => tail.indexOf(x));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), JSON.stringify(order));
  assert.match(tail, /스냅샷에는 키가 들어 있어요/);
  assert.match(s, /rm -f \/etc\/pt-relay\/fence-on/);
});

test('🧰 pt-fence: 상태 · on 없음 · off 는 --force 만 · YES 아니면 그대로 · --yes 면 비트 지우고 mode.json 꺼짐(강제) · 토큰은 표준 입력', async () => {
  const R = await fakeRunner();
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'pf-'));
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const flag = path.join(fd, 'mode-on'), mj = path.join(D, 'mode.json'), tokf = path.join(D, 'tok');
    writeFileSync(tokf, 'T'.repeat(48)); writeFileSync(mj, JSON.stringify({ mode: 'on', sid: 'a1b2c3d4e5f60718', phase: 'idle' }));
    const env = { PT_FLAG_DIR: fd, PT_MODE_JSON: mj, PT_SRV_URL: R.url, PT_TOKEN_FILE: tokf, PT_ETC_DIR: D };  // 깔려 있음 (reh3 upgrade: 없으면 '깔려 있지 않음')
    R.body = { ok: true, positions: [{ m: 'KRW-A' }, { m: 'KRW-B' }], intents: 0, mode: { on: true, sid: 'a1b2c3d4e5f60718' } };
    let r = await runA('relay/pt-fence', [], env);
    assert.equal(r.code, 0); assert.match(r.out, /📱 서버 모드: 꺼짐/);
    writeFileSync(flag, '{}');
    r = await runA('relay/pt-fence', [], env);
    assert.match(r.out, /☁️ 서버 모드: 켜짐[^\n]*보유 2개 · 번호 a1b2c3d4e5f60718/);
    assert.equal(R.hits.at(-1)[1], 'T'.repeat(48));
    assert.ok(!read('relay/pt-fence').match(/-H "X-PT-Srv: \$TOK"/), '토큰은 명령줄에 안 씀');
    r = await runA('relay/pt-fence', ['on'], env); assert.equal(r.code, 2); assert.match(r.out, /폰 ⚙ ☁️ 서버 모드 켜기로만/);
    r = await runA('relay/pt-fence', ['off'], env); assert.equal(r.code, 2); assert.ok(existsSync(flag)); assert.match(r.out, /--force/);
    // YES 를 안 침 (tty 없음 → 빈 답) → 그대로
    r = await runA('relay/pt-fence', ['off', '--force'], env);
    assert.equal(r.code, 1); assert.ok(existsSync(flag)); assert.match(r.out, /⚠ 서버가 보유 2개를 가진 채 끕니다 · 폰에서 ☁️ 서버 모드 끄기를 먼저 해 보세요/);
    // 🔧 1회차: 강제로 끄면 서버 코인은 아무도 안 봄 · 폰도 안 넘겨받음 · 직접 팔기 (예전 '서버 보유를 가져오세요' 없음)
    assert.match(r.out, /서버 코인 2개는 빗썸에 그대로 남고 아무도 손절을 안 봐요/);
    assert.match(r.out, /폰도 그 코인을 넘겨받지 않아요 → 폰 🆘 매도나 빗썸 앱에서 직접 파세요/);
    assert.doesNotMatch(read('relay/pt-fence'), /서버 보유를 (가져|확인하세요)/);
    r = await runA('relay/pt-fence', ['off', '--force', '--yes'], env);
    assert.equal(r.code, 0, r.out); assert.ok(!existsSync(flag));
    const m = JSON.parse(readFileSync(mj, 'utf8'));
    assert.equal(m.mode, 'off'); assert.equal(m.forced, true); assert.equal(m.sid, 'a1b2c3d4e5f60718'); assert.equal(m.phase, 'idle');
    r = await runA('relay/pt-fence', ['off', '--force', '--yes'], env); assert.equal(r.code, 0); assert.match(r.out, /이미 꺼져/);
    // runner 가 답이 없어도 끔 (보유 ?)
    writeFileSync(flag, '{}');
    r = await runA('relay/pt-fence', ['off', '--force', '--yes'], { ...env, PT_SRV_URL: 'http://127.0.0.1:1' });
    assert.equal(r.code, 0); assert.match(r.out, /보유 \?개/); assert.ok(!existsSync(flag));
    // 다시 켜진 runner 는 강제 꺼짐으로 읽음
    const lib = path.join(D, 'lib'); mkdirSync(lib); writeFileSync(path.join(lib, 'mode.json'), readFileSync(mj));
    const ctl = new ModeCtl({ dir: lib, flagFile: flag, mirror: new Mirror(path.join(lib, 'mirror')), app: {}, log: () => {}, journalFile: path.join(lib, 'f.jsonl') }).boot();
    assert.equal(ctl.m.mode, 'off'); assert.equal(ctl.shouldTrade(), false);
  } finally { R.close(); }
});

test('🧰 pt-srv-stop: 꺼짐 → 끔 · 켜짐 → 거절 (보유 n개 · 계약 글) · --force → 끔 · --reboot 도 같은 규칙 · 비트는 안 건드림', async () => {
  const R = await fakeRunner();
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'ps-'));
    const fd = path.join(D, 'fence'); mkdirSync(fd);
    const flag = path.join(fd, 'mode-on'), log = path.join(D, 'sc.log');
    const fake = path.join(D, 'systemctl'); writeFileSync(fake, `#!/bin/sh\necho "$@" >> ${log}\n`, { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: R.url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake };
    const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
    let r = await runA('relay/pt-srv-stop', [], env);
    assert.equal(r.code, 0); assert.deepEqual(calls(), ['stop pt-srv']);
    writeFileSync(flag, '{}');
    R.body = { ok: true, positions: [{ m: 'KRW-A' }, { m: 'KRW-B' }, { m: 'KRW-C' }], intents: 0 }; // 진짜 /status 처럼 (2회차)
    r = await runA('relay/pt-srv-stop', [], env);
    assert.equal(r.code, 1);
    assert.match(r.out, /☁️ 서버가 매매 주인이에요 \(보유 3개 · 주문 0개\)\. 지금 끄면 다시 켤 때까지 손절이 안 나가요/);
    assert.match(r.out, /보유가 0 이 될 때까지 기다렸다가 다시: sudo pt-srv-stop \(빨리 하려면 폰에서 '새 매수 멈춤'/);
    assert.match(r.out, /서버 모드 끄기 \(= 보유 전부 매도\) 는 서버 모드를 아예 그만둘 때만/);
    r = await runA('relay/pt-srv-stop', ['--reboot'], env); assert.equal(r.code, 1); assert.match(r.out, /다시: sudo pt-srv-stop --reboot /);
    assert.deepEqual(calls(), ['stop pt-srv'], '거절하면 아무것도 안 함');
    r = await runA('relay/pt-srv-stop', ['--force'], env);
    assert.equal(r.code, 0); assert.deepEqual(calls().at(-1), 'stop pt-srv'); assert.ok(existsSync(flag), '비트는 그대로 (다시 켜지면 이어서)');
    r = await runA('relay/pt-srv-stop', ['--reboot', '--force'], env); assert.equal(calls().at(-1), 'reboot');
    r = await runA('relay/pt-srv-stop', ['--x'], env); assert.equal(r.code, 2);
    // srv-5.1 (R1-4): 서버 모드 켜짐이어도 보유 0 · 주문 0 이면 --force 없이 끄기·다시 시작 (끄기 = 전부 팔기라 다시 시작만 하려고 끄게 하지 않음)
    R.body = { ok: true, positions: [], intents: 0, mode: { on: true, phase: 'idle' } };
    r = await runA('relay/pt-srv-stop', ['--reboot'], env); assert.equal(r.code, 0, r.out); assert.equal(calls().at(-1), 'reboot'); assert.match(r.out, /보유 0 · 주문 0/);
    R.body = { ok: true, positions: [], intents: 1, mode: { on: true, phase: 'idle' } };
    r = await runA('relay/pt-srv-stop', [], env); assert.equal(r.code, 1, '주문 중이면 거절');
    R.body = { ok: true, positions: [], mode: { on: true, phase: 'idle' } };
    r = await runA('relay/pt-srv-stop', [], env); assert.equal(r.code, 1, '2회차: intents 없음 = 모름 → 거절'); assert.match(r.out, /주문 \?개/);
    R.body = { ok: true, positions: [], intents: 0, mode: { on: true, phase: 'flatten' } };
    const n0 = calls().length;
    r = await runA('relay/pt-srv-stop', [], env); assert.equal(r.code, 1); assert.match(r.out, /전부 팔고 끄는 중/); assert.equal(calls().length, n0);
    R.body = { ok: false };
    r = await runA('relay/pt-srv-stop', [], env); assert.equal(r.code, 1, '모르면 거절');
    assert.ok(existsSync(flag), '비트는 안 건드림');
    assert.match(read('relay/pt-srv-stop'), /trap '' HUP/);
  } finally { R.close(); }
});

test('🧰 감시 (pt-srv-status --probe): 꺼 둔 서비스는 안 건드림 · /ping 실패 3번 연속 → restart · 사이에 성공하면 처음부터', async () => {
  const R = await fakeRunner();
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'pw-'));
    const log = path.join(D, 'sc.log'), act = path.join(D, 'active');
    const fake = path.join(D, 'systemctl');
    writeFileSync(fake, `#!/bin/sh\nif [ "$1" = is-active ]; then [ -f ${act} ]; exit $?; fi\necho "$@" >> ${log}\n`, { mode: 0o755 });
    const env = { PT_SRV_URL: R.url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake, PT_PROBE_FILE: path.join(D, 'cnt') };
    const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
    R.ping = 500;
    for (let i = 0; i < 4; i++) assert.equal((await runA('relay/pt-srv-status', ['--probe'], env)).code, 0);
    assert.deepEqual(calls(), [], '꺼져 있으면 안 켬 (pt-srv-stop 으로 끈 것)');
    writeFileSync(act, '');
    await runA('relay/pt-srv-status', ['--probe'], env); await runA('relay/pt-srv-status', ['--probe'], env);
    R.ping = 200; await runA('relay/pt-srv-status', ['--probe'], env);
    R.ping = 500; await runA('relay/pt-srv-status', ['--probe'], env); await runA('relay/pt-srv-status', ['--probe'], env);
    assert.deepEqual(calls(), [], '사이에 답하면 처음부터');
    const r = await runA('relay/pt-srv-status', ['--probe'], env);
    assert.match(r.out, /3번 연속 답이 없어/); assert.deepEqual(calls(), ['restart pt-srv']);
    assert.ok(!existsSync(path.join(D, 'cnt')));
  } finally { R.close(); }
});

test('🧰 pt-srv-status: 서버 모드 · 번호 · 폰 연결 · 보유 맞춤 다름 · 다시 시작 필요 · 키 없음 · 비트 켜짐+답 없음 경고 · 키 값 안 보임', async () => {
  const R = await fakeRunner();
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'pst-'));
    const fd = path.join(D, 'fence'); mkdirSync(fd); writeFileSync(path.join(fd, 'mode-on'), '{}');
    const fake = path.join(D, 'systemctl'); writeFileSync(fake, '#!/bin/sh\necho active\n', { mode: 0o755 });
    const env = { PT_FLAG_DIR: fd, PT_SRV_URL: R.url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: fake };
    R.body = { ok: true, ver: 'pt-v228', v: 'srv-5.1', up: 600, beatAt: Date.now(), running: true, tradeMode: 'live', positions: [{ m: 'KRW-XRP' }], mode: { on: true, sid: 'a1b2c3d4e5f60718', phase: 'idle' }, streams: 2, audit: { at: Date.now(), ok: false, diffs: [{ m: 'KRW-XRP', srv: 120, bit: 0 }] }, reboot: true, keys: false, tg: false };
    const r = await runA('relay/pt-srv-status', [], env);
    for (const x of [/☁️ 서버 모드: 켜짐/, /서버 모드\(프로그램\): ☁️ 켜짐 · 그대로 · 번호 a1b2c3d4e5f60718/, /폰 실시간 연결: 2개/, /서버 보유와 빗썸 잔고가 달라요: XRP 서버 120 · 빗썸 0/, /다시 시작이 필요해요/, /서버에 빗썸 키가 없어요/, /실전\/가상 실전/, /프로그램 srv-5.1/])
      assert.match(r.out, x);
    const r2 = await runA('relay/pt-srv-status', [], { ...env, PT_SRV_URL: 'http://127.0.0.1:1' });
    assert.match(r2.out, /☁️ 서버 모드가 켜져 있는데 서버 프로그램이 답이 없어요/);
  } finally { R.close(); }
});

test('🧰 pt-keys: 서버 모드 켜짐(비트)이면 답 없는 서버 프로그램을 다시 켜지 않음 · 꺼짐이면 다시 켬 · 임대 판단 없음', () => {
  const s = read('relay/pt-keys');
  assert.doesNotMatch(s, /lease|fence-on|holder|이어 매매|LEGACY/);
  const blk = s.slice(s.lastIndexOf('  *)\n'));
  assert.match(blk, /if \[ -f "\$\{PT_FLAG_DIR:-\/var\/lib\/pt-fence\}\/mode-on" \]; then/);
  assert.ok(blk.indexOf('다시 켜지 않았어요') < blk.indexOf('else') && blk.indexOf('rs\n') > blk.indexOf('else'));
});

test('🧰 F6 설치: Caddy 바꾼 뒤 8791 /j 가 200 으로 답할 때까지 (40초) · 저절로 다시 켜짐(NRestarts) 보면 되돌림 · .old 못 남기면 멈춤', () => {
  const s = read('relay/srv-install.sh');
  const blk = s.slice(s.indexOf('cp /opt/pt-relay/Caddyfile /opt/pt-relay/Caddyfile.old'), s.indexOf('# 7) 서버 프로그램 켜기'));
  assert.doesNotMatch(blk, /Caddyfile\.old 2>\/dev\/null \|\| true/);
  assert.match(blk, /http:\/\/127\.0\.0\.1:8791\/j/); assert.match(blk, /\[ "\$C" = 200 \]/); assert.match(blk, /NRestarts/);
  assert.ok(blk.indexOf('systemctl restart pt-relay') < blk.indexOf('NR0='));
  assert.match(blk, /cp \/opt\/pt-relay\/Caddyfile\.old \/opt\/pt-relay\/Caddyfile\n\s+systemctl restart pt-relay/);
  assert.match(blk, /grep -v -i -e 'x-relay-key' -e 'authorization'/);
});

test('🧰 F7 설치: 메모리 한도는 RAM 비례 · 도구 5개를 못 받으면 멈춤 · 고정 IP 바뀜은 먼저', () => {
  const s = read('relay/srv-install.sh');
  const calc = ram => {
    const lines = s.split('\n').filter(x => /^MEM(HIGH|MAX)=/.test(x)).join('\n');
    return spawnSync('sh', ['-c', `RAM=${ram}\n${lines}\necho $MEMHIGH $MEMMAX`]).stdout.toString().trim();
  };
  assert.equal(calc(3906), '1953 2734'); assert.equal(calc(910), '700 850'); assert.equal(calc(1910), '955 1337');
  assert.match(s, /for f in pt-keys pt-srv-status pt-fence pt-srv-stop pt-check; do/);
  assert.match(s, /❌ \$f 를 못 받았어요/);
  const iIP = s.indexOf('# 0) 공인 IP'), iCaddy = s.indexOf('caddy validate');
  assert.ok(iIP > 0 && iIP < iCaddy);
  assert.match(s, /IP 가 바뀌었어요[\s\S]*서버 모드를 켜기 전에/);
});

test('🧰 문서: 설치 순서 (고정 IP → 새로 고침 → 설치 → 키 → 허용 IP → 폰 IP → 자동 스냅샷 → 서버 모드 켜기) · 끄기 · 급할 때 pt-fence off --force · v227 글 없음', () => {
  const md = read('server/README.md');
  const sec = md.slice(md.indexOf('## 설치'), md.indexOf('## 보안'));
  let at = 0; const steps = [];
  for (const x of ['고정 IP', '새로 고침', 'srv-install.sh', 'sudo pt-keys', '허용 IP', '서버 고정 IP', '자동 스냅샷 켜기', '☁️ 서버 모드 켜기']) { at = sec.indexOf(x, at); steps.push(at); if (at < 0) break; at += x.length; }
  assert.ok(steps.every(v => v > 0), JSON.stringify(steps));
  assert.match(sec, /스냅샷에는 키가 들어 있어요/);
  assert.match(md, /sudo pt-fence off --force/); assert.doesNotMatch(md, /pt-fence on`|이어 매매|lease|handoff|임대/);
  assert.match(md, /IP 가 바뀌면/); assert.match(md, /sudo pt-srv-stop --reboot/);
});

test('🧰 F8 pt-keys: Ctrl-C 면 멈춤 (다음 질문 안 함) · sudo 없는 pt-srv-status 는 멈춤', () => {
  const s = read('relay/pt-keys');
  assert.match(s, /trap '[^']*exit 130' INT TERM/);
  assert.doesNotMatch(s, /EXIT INT TERM/);
  // 진짜로: INT 를 받으면 바로 끝남 (130)
  const fake = s.replace(/^set -eu[\s\S]*?\nTMP=/m, 'set -eu\nTMP=').replace(/ANS=''\nask\(\) \{[\s\S]*$/, 'kill -INT $$$$\necho "continued"\n');
  for (const sh of ['sh', 'bash', 'dash']) {
    const r = spawnSync(sh, ['-c', fake]);
    if (r.error?.code === 'ENOENT') continue;
    assert.equal(r.status, 130, sh + ' ' + r.stdout); assert.doesNotMatch(String(r.stdout), /continued/);
  }
  assert.match(read('relay/pt-srv-status'), /\[ "\$\(id -u\)" = 0 \] \|\| \[ -n "\$\{PT_NOROOT:-\}" \] \|\| \{ echo "sudo pt-srv-status/);
});

test('🧰 F8 pt-keys 키 확인: 잔고 조회 200 → 저장 · 틀린 키 401 → 저장 안 함 (4) · 허용 IP 문제 → 알리고 저장 · 연결 안 됨 → 저장 · 값은 출력 안 함', async () => {
  const s = read('relay/pt-keys');
  const js = s.slice(s.indexOf("node -e '") + 9, s.indexOf("' && SAME=0"));
  let mode = 200, auth = '';
  const srv = http.createServer((req, res) => {
    auth = req.headers.authorization || '';
    if (req.url !== '/v1/accounts' || req.method !== 'GET') { res.writeHead(404); return res.end(); }
    if (mode === 200) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('[]'); }
    res.writeHead(401, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { name: mode === 'ip' ? 'NotAllowIP' : 'invalid_access_key', message: 'x' } }));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const U = `http://127.0.0.1:${srv.address().port}`;
  const dir = mkdtempSync(path.join(tmpdir(), 'ptk2-'));
  const go = async (env) => { try { const r = await promisify(execFile)(process.execPath, ['-e', js], { env }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
  try {
    const F = path.join(dir, 's.json'), TMP = F + '.tmp';
    const base = { PT_F: F, PT_TMP: TMP, PT_BITHUMB_URL: U, PT_K_bithumbKey: 'ACCESSKEY123', PT_K_bithumbSecret: 'SECRETVAL999' };
    let r = await go(base);
    assert.equal(r.code, 0, r.out); assert.match(r.out, /빗썸 키 확인됨/); assert.ok(existsSync(TMP));
    const [h, b, sig] = auth.replace('Bearer ', '').split('.');
    assert.equal(JSON.parse(Buffer.from(b, 'base64url')).access_key, 'ACCESSKEY123');
    assert.equal(JSON.parse(Buffer.from(h, 'base64url')).alg, 'HS256'); assert.ok(sig.length > 20);
    for (const v of ['ACCESSKEY123', 'SECRETVAL999']) assert.ok(!r.out.includes(v));
    mode = 401; const F2 = path.join(dir, 's2.json');
    r = await go({ ...base, PT_F: F2, PT_TMP: F2 + '.tmp' });
    assert.equal(r.code, 4); assert.match(r.out, /빗썸 키가 틀렸어요/); assert.ok(!existsSync(F2 + '.tmp'), '틀린 키는 저장 안 함');
    mode = 'ip';
    r = await go({ ...base, PT_F: F2, PT_TMP: F2 + '.tmp' });
    assert.equal(r.code, 0); assert.match(r.out, /허용 IP/); assert.ok(existsSync(F2 + '.tmp'));
    r = await go({ ...base, PT_F: path.join(dir, 's3.json'), PT_TMP: path.join(dir, 's3.tmp'), PT_BITHUMB_URL: 'http://127.0.0.1:1' });
    assert.equal(r.code, 0); assert.match(r.out, /확인 못 함/);
    assert.match(s, /4\) rm -f "\$TMP"; exit 4/);
  } finally { srv.close(); }
});

test('🧰 셸 검사: sh·dash·bash -n · shellcheck 이 있으면 오류 없음 (PT_SHELLCHECK 로 경로 지정 가능)', () => {
  const files = ['relay/srv-install.sh', 'relay/pt-keys', 'relay/pt-fence', 'relay/pt-srv-status', 'relay/pt-srv-stop', 'relay/pt-check'].map(f => path.join(ROOT, f));
  for (const f of files) for (const sh of ['sh', 'dash', 'bash']) { const r = spawnSync(sh, ['-n', f]); if (r.error?.code === 'ENOENT') continue; assert.equal(r.status, 0, `${sh} -n ${f}: ${r.stderr}`); }
  const sc = process.env.PT_SHELLCHECK || 'shellcheck';
  const r = spawnSync(sc, ['-s', 'sh', '-S', 'warning', '-e', 'SC2034,SC1091', ...files]);
  if (r.error?.code === 'ENOENT') return;
  assert.equal(r.status, 0, String(r.stdout));
});

test('🧰 1회차: 정비 안내 (보안 업데이트 재시작 · 상태 · 키 · 설치 · 펜스) 는 "보유 0 까지 기다렸다 pt-srv-stop --reboot" · 폰 끄기(= 전부 매도)는 아예 그만둘 때만 · --force 로 다시 시작하라고 안 함', () => {
  const runner = read('server/runner.mjs'), st = read('relay/pt-srv-status'), keys = read('relay/pt-keys'), inst = read('relay/srv-install.sh'), fence = read('relay/pt-fence');
  assert.match(runner, /서버 보안 업데이트 뒤 재시작이 필요해요 · 서버 보유가 0 일 때: sudo pt-srv-stop --reboot \(빨리 하려면 폰에서 '새 매수 멈춤'/);
  for (const [n, s] of [['runner', runner], ['status', st], ['keys', keys], ['install', inst], ['fence', fence]]) {
    assert.doesNotMatch(s, /--reboot[^\n]*보유가 있으면 --force|reboot --force/, n + ': 다시 시작을 --force 로 안내하지 않음');
    assert.doesNotMatch(s, /끄면 서버가 (보유를 )?전부 팔(아요|고 꺼져요)\) · 급할|다시 시작만: sudo pt-srv-stop --reboot \(보유가 있으면/, n);
  }
  assert.match(st, /flatten: "끄는 중 \(서버가 보유를 전부 파는 중\)"/);
  assert.match(st, /다시 시작·업데이트는 서버 보유가 0 일 때: sudo pt-srv-stop --reboot \(빨리 하려면 폰에서 \\x27새 매수 멈춤\\x27/);
  assert.equal((keys.match(/서버 보유가 0 일 때 sudo pt-srv-stop --reboot/g) || []).length, 2);
  assert.match(inst, /다시 시작: 서버 보유가 0 일 때 sudo pt-srv-stop --reboot \(서버 모드는 켜진 채\) · 설치 다시\(업데이트\): 폰에서 ☁️ 서버 모드를 끈 뒤에만/);
  assert.match(inst, /서버 모드 그만두기: 폰 ⚙ ☁️ 서버 모드 끄기 = 서버가 보유를 전부 팔고 끔/);
  assert.match(inst, /팔지 않고 끔 · 서버 코인은 빗썸에 남고 아무도 손절을 안 봐요 · 폰도 넘겨받지 않음/);
  assert.match(fence, /다시 시작·업데이트: 서버 보유 0 일 때 sudo pt-srv-stop --reboot/);
});

test('🧰 r1회차 설치: 우분투 자동 업데이트가 apt 잠금을 쥐면 한국어로 기다림 (풀리면 계속 · 너무 오래면 1) · apt 를 부르기 전에 모두 기다림', { skip: spawnSync('sh', ['-c', 'command -v fuser && command -v python3']).status !== 0 && 'fuser/python3 없음' }, async () => {
  const s = read('relay/srv-install.sh');
  const blk = s.slice(s.indexOf("APTL='-o DPkg::Lock::Timeout=600'"), s.indexOf('# apt_wait 끝'));
  assert.ok(blk.includes('apt_wait()'));
  // 모든 apt-get · --with-deps 앞에 apt_wait (그리고 apt-get 은 잠금 기다림 옵션)
  for (const line of s.split('\n').filter(x => /apt-get (update|install)|--with-deps/.test(x) && !/^\s*#/.test(x))) {
    if (/apt-get/.test(line)) assert.match(line, /apt-get \$APTL /, line);
  }
  const before = (needle) => { const i = s.indexOf(needle); return s.slice(Math.max(0, i - 400), i); };
  // v228 합치기: Node 단계는 apt_fix (잠금 기다림·끊긴 dpkg 고침) + apt_run (잠금 10분) · rehearse1 의 Node 단계 시험
  assert.match(before('apt_run update -y'), /apt_fix/);
  assert.match(before('apt_run install -y nodejs'), /NodeSource/);
  assert.match(before('npx playwright install --with-deps chromium'), /apt_wait \|\| stage_fail "우분투 자동 업데이트/);
  const D = mkdtempSync(path.join(tmpdir(), 'aptl-'));
  const lk = path.join(D, 'lock-frontend'); writeFileSync(lk, '');
  const holder = (sec) => spawn('python3', ['-I', '-c', `import fcntl,time,sys\nf=open(sys.argv[1],'w'); fcntl.lockf(f,fcntl.LOCK_EX); print('held',flush=True); time.sleep(float(sys.argv[2]))`, lk, String(sec)], { stdio: ['ignore', 'pipe', 'ignore'] });
  const held = p => new Promise(r => p.stdout.once('data', r));
  const sh = (wait) => promisify(execFile)('sh', ['-c', `PKG=apt\n${blk}\napt_wait; echo rc=$?`], { env: { PATH: process.env.PATH, PT_APT_LOCKS: lk, PT_APT_WAIT: String(wait) } }).then(r => r.stdout);
  // 잠금 없음 → 바로 계속 (메시지 없음)
  assert.equal((await sh(600)).trim(), 'rc=0');
  // 잠금 6초 → 기다렸다가 계속
  let p = holder(6); await held(p);
  let out = await sh(600);
  assert.match(out, /우분투 자동 업데이트가 끝나기를 기다려요/); assert.match(out, /자동 업데이트 끝/); assert.match(out, /rc=0/);
  // 너무 오래 → 한국어로 1
  p = holder(30); await held(p);
  out = await sh(5);
  assert.match(out, /아직 안 끝났어요/); assert.match(out, /rc=1/); assert.doesNotMatch(out, /Could not get lock/);
  p.kill();
});

// 📒 v228.191 다시 깔아도 주식팀 장부 그대로 (국내 3칸 · 미국 실전 · 토스 주문 기록)
test('📒 다시 깔기: 주식팀 장부·toss.json 은 남고 나머지는 지움 · 새 서버가 이어받음 · 두 번 이어 깔아도 남음 · 깨졌으면 아무것도 안 지우고 멈춤', async () => {
  const s = read('relay/srv-install.sh'), fn = '\nsrv_keep() {' + between(s, '\nsrv_keep() {', '\n# 🧾 v228.x 다시 깔기 전에');
  const LIVE = JSON.stringify({ v: 2, live: { on: true }, w: { vault: { VOO: { qty: 1.25, cash: 3 } } }, trades: [] }), KR = JSON.stringify({ v: 'kr1', bk: { live: { sl: { '091160': { qty: 7 } } } } }), TOSS = JSON.stringify({ day: { d: '2026-12-29', n: 2 }, own: { 'pt-1': {} }, plans: {}, kr: { own: { 'ptk-1': { orderId: 'o' } } } });
  const go = d => { writeFileSync(path.join(d, 'g.sh'), `set -eu\nSRV_OLD=1; OLDREC=x; FDIR=${d}/fence\nsystemctl() { echo "$*" >> ${d}/sc.log; }\n${fn.replaceAll('/var/lib/pt-srv', path.join(d, 'lib')).replaceAll('/etc/pt-relay/fence-on', path.join(d, 'fo'))}\nsrv_clean\necho CLEAN-OK\n`); const r = spawnSync('bash', [path.join(d, 'g.sh')]); return { code: r.status, out: String(r.stdout) + String(r.stderr) }; };
  const world = (keys = { stockLive: LIVE, stockKr: KR }) => {
    const d = mkdtempSync(path.join(tmpdir(), 'pt-keep-')), lib = path.join(d, 'lib'); mkdirSync(path.join(d, 'fence')); mkdirSync(path.join(lib, 'profile'), { recursive: true });
    writeFileSync(path.join(lib, 'mode.json'), '{}'); writeFileSync(path.join(lib, 'profile', 'x'), 'x'); writeFileSync(path.join(lib, 'toss.json'), TOSS);
    new Mirror(path.join(lib, 'mirror')).load().store([{ k: 'state', raw: '{"positions":[]}' }, { k: 'journal', raw: '[]' }, ...Object.entries(keys).map(([k, raw]) => ({ k, raw }))]); return { d, lib };
  };
  const ls = lib => spawnSync('ls', ['-A', lib]).stdout.toString().trim().split('\n').sort();
  let W = world(), r = go(W.d); assert.equal(r.code, 0, r.out); assert.match(r.out, /주식팀 장부 2개를 남겼어요[\s\S]*CLEAN-OK/);
  assert.deepEqual(ls(W.lib), ['stock-keep.json', 'toss.json'], '코인 기록·크롬 기록은 예전처럼 지움'); assert.equal(readFileSync(path.join(W.lib, 'toss.json'), 'utf8'), TOSS); assert.equal(statSync(path.join(W.lib, 'stock-keep.json')).mode & 0o777, 0o600);
  // 새 서버가 켜지기 전에 또 깖 → 그대로
  r = go(W.d); assert.equal(r.code, 0, r.out); assert.deepEqual(ls(W.lib), ['stock-keep.json', 'toss.json']);
  // 새 서버 프로그램: 새 사본에 넣고 파일을 지움 · 글자 하나 안 바뀜 · 코인 기록은 안 들어감
  let M = new Mirror(path.join(W.lib, 'mirror')).load(); assert.deepEqual(keepLoad(W.lib, M), { n: 2, err: '' }); assert.ok(!existsSync(path.join(W.lib, 'stock-keep.json')));
  M = new Mirror(path.join(W.lib, 'mirror')).load(); assert.equal(M.get('stockLive'), LIVE); assert.equal(M.get('stockKr'), KR); assert.equal(M.get('state'), null); assert.deepEqual(keepLoad(W.lib, M), { n: 0, err: '' });
  // 서버 모드를 안 켠 채 다시 깔아도 이어짐
  r = go(W.d); assert.equal(r.code, 0, r.out); M = new Mirror(path.join(W.lib, 'mirror')).load(); assert.equal(keepLoad(W.lib, M).n, 2); assert.equal(M.get('stockKr'), KR);
  // 장부 없음 (주식 안 씀) → 그냥 진행 · 하나만 있으면 하나만
  W = world({}); r = go(W.d); assert.equal(r.code, 0, r.out); assert.deepEqual(ls(W.lib), ['toss.json']); assert.doesNotMatch(r.out, /남겼어요/);
  W = world({ stockKr: KR }); r = go(W.d); assert.match(r.out, /장부 1개를/);
  // 장부 파일이 없어졌거나 깨짐 · meta 가 깨짐 · 링크 → 멈춤 · 아무것도 안 지움 · 서버 다시 켬
  for (const brk of [w => spawnSync('sh', ['-c', `rm ${w.lib}/mirror/v/stockKr.*`]), w => spawnSync('sh', ['-c', `for f in ${w.lib}/mirror/v/stockLive.*; do echo '{"v":2,' > $f; done`]), w => writeFileSync(path.join(w.lib, 'mirror', 'meta.json'), '{'), w => spawnSync('sh', ['-c', `for f in ${w.lib}/mirror/v/stockKr.*; do rm $f; ln -s /etc/hostname $f; done`])]) {
    W = world(); brk(W); const before = ls(W.lib); r = go(W.d); assert.equal(r.code, 1, r.out); assert.match(r.out, /아무것도 지우지 않았어요/); assert.doesNotMatch(r.out, /CLEAN-OK/); assert.deepEqual(ls(W.lib), before); assert.match(readFileSync(path.join(W.d, 'sc.log'), 'utf8'), /start pt-srv/);
  }
  // 깨진 stock-keep.json 은 새 서버도 지우지 않음 · 사본에 이미 있으면 사본 것
  W = world({ stockKr: KR }); writeFileSync(path.join(W.lib, 'stock-keep.json'), '{'); M = new Mirror(path.join(W.lib, 'mirror')).load(); assert.ok(keepLoad(W.lib, M).err); assert.ok(existsSync(path.join(W.lib, 'stock-keep.json')));
  writeFileSync(path.join(W.lib, 'stock-keep.json'), JSON.stringify({ v: 1, data: { stockKr: '{"old":1}' } })); assert.equal(keepLoad(W.lib, M).n, 0); assert.equal(M.get('stockKr'), KR);
  // runner: 켜자마자 이어받음 · 꺼짐일 때 크롬에 되살림 · 빈 새 장부로 사본을 안 덮음
  const R = read('server/runner.mjs'); assert.match(R, /mirror\.load\(\);\n  \{ const k = keepLoad\(LIB, mirror\);/); assert.match(R, /await bridge\.mode\(false\);\n    await restoreLive\(\)/); assert.match(R, /!stockLost\(k, raw\)/);
});
