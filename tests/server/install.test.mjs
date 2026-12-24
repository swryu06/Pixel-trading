// 🧰 v227 설치·업그레이드: v226 서버 매매 → 펜스 켜짐 (손절 주인) · v227 폰 확인 뒤에만 펜스 · 키 없는 서버 · pt-keys · pt-fence · 설치 스크립트
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LeaseCtl } from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
import { fnv2 } from '../../server/synccore.mjs';
import * as L from '../../server/lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const PH = '0123456789abcdef';

function world({ fence = false, status = null, keys = true, statusFn = true } = {}) {
  const D = mkdtempSync(path.join(tmpdir(), 'ptinst-'));
  const lib = path.join(D, 'lib'), mk = path.join(D, 'fence'), etc = path.join(D, 'etc');
  mkdirSync(mk, { recursive: true }); mkdirSync(etc, { recursive: true });
  const flag = path.join(etc, 'fence-on');
  if (fence) writeFileSync(flag, '');
  const c = { t: 1e12 }; const now = () => c.t;
  const calls = [], logs = [], alerts = [];
  const w = { c, calls, logs, alerts, flag, st: status, hook: null };
  const app = {
    ready: async () => true, proto: async () => 1, idle: async () => true, freeze: async () => true,
    cmd: async n => { calls.push(['cmd', n]); return { ok: true }; },
    lease: async a => { calls.push(['lease', a]); return { ok: true }; },
    syncTake: async () => ({ items: [] }), syncAck: async () => {}, syncImport: async a => ({ rev: a?.upto ?? 0 }),
    takeover: async a => { calls.push(['takeover', a]); return { ok: true }; },
  };
  if (statusFn) app.status = async () => { if (w.hook) await w.hook(); return w.st; };
  const mirror = new Mirror(path.join(lib, 'mirror'), { now }).load();
  const ctl = new LeaseCtl({ dir: lib, markerDir: mk, journalFile: path.join(lib, 'fence.jsonl'), flagFile: flag, mirror, app, now, log: s => logs.push(s), alert: t => alerts.push(t), hasKeys: () => keys }).boot();
  Object.assign(w, { ctl, mirror, app, mk });
  w.tick = async (n = 1, step = 1e3) => { for (let i = 0; i < n; i++) { c.t += step; await ctl.tick(); } };
  w.takes = () => calls.filter(x => x[0] === 'takeover').map(x => x[1]);
  w.leases = () => calls.filter(x => x[0] === 'lease').map(x => x[1]);
  return w;
}
// 폰이 거울에 기록을 보냄 (주인일 때)
function phonePush(w, obj) {
  const items = Object.entries(obj).map(([k, o], i) => { const raw = JSON.stringify(o); return { k, e: w.ctl.lease.epoch, s: i + 1, kind: 'full', raw, h: fnv2(raw) }; });
  const r = w.ctl.push({ 'x-pt-owner': 'phone', 'x-pt-epoch': String(w.ctl.lease.epoch), 'x-pt-dev': PH }, { batch: 'b' + w.c.t, i: 0, n: 1, items });
  assert.equal(r.code, 200, JSON.stringify(r.json));
}

const V226_TRADER = { ok: true, running: true, auto: true, paused: false, mode: 'live', positions: [{ m: 'KRW-BTC' }], intents: 0 };

test('🧰 F1 v226 서버 매매(view) → 업그레이드 · 펜스 켜짐: 서버가 바로 넘겨받음 (T8-upgrade) · 손절 주인이 빈 적 없음 · 근무·오토 그대로', async () => {
  const w = world({ status: V226_TRADER });
  assert.equal(await w.ctl.pageOpened(), 'off');
  assert.deepEqual(w.leases().at(-1), { on: false, holder: 'none', epoch: 0, me: true, phase: 'held' }, 'v226 처럼 매매');
  await w.tick(30);
  w.ctl.hb({ dev: PH, policy: 'view', polAt: 1, visible: true, proto: 1 }); // v227 폰 인사 (펜스 꺼짐)
  writeFileSync(w.flag, ''); // 설치 8번
  await w.tick(1);
  assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.epoch, 1); assert.equal(w.ctl.lease.phase, 'held');
  const ls = w.leases();
  assert.equal(ls.some(a => a.on === true && a.me === false), false, '서버 앱이 보기만으로 바뀐 적 없음 (손절 공백 없음)');
  assert.deepEqual(ls.at(-1), { on: true, holder: 'server', epoch: 1, me: true, phase: 'taking' });
  const t = w.takes();
  assert.equal(t.length, 1); assert.equal(t[0].why, 'T8-upgrade'); assert.equal(t[0].scope, 'full'); assert.equal(t[0].run.run, true); assert.equal(t[0].run.auto, true);
  assert.ok(existsSync(path.join(w.mk, 'server-1-srv')), '표시 파일 (runner 가 꺼져도 서버 손절 통과)');
  // 그 뒤 5분: 두 번 받지 않음
  await w.tick(300);
  assert.equal(w.takes().length, 1); assert.equal(w.ctl.lease.epoch, 1);
});

test('🧰 F1 runner 가 다시 켜져도: 펜스 켜짐 · 주인 없음 · 서버 앱에 보유 → T8-open (보유만 · 근무만 있던 건 v226 표시 없으면 안 받음)', async () => {
  const w = world({ fence: true, status: { ...V226_TRADER } });
  assert.equal(await w.ctl.pageOpened(), 'take');
  assert.equal(w.takes()[0].why, 'T8-open'); assert.equal(w.ctl.lease.holder, 'server');
  const w2 = world({ fence: true, status: { ...V226_TRADER, positions: [], intents: 0 } });
  assert.equal(await w2.ctl.pageOpened(), 'hold', '보유·주문 없고 v226 매매 표시 없음 → 보기만');
  assert.equal(w2.takes().length, 0);
  const w3 = world({ fence: true, status: { ...V226_TRADER, positions: [], intents: 2 } });
  assert.equal(await w3.ctl.pageOpened(), 'take', '남은 주문도 할 일');
});

test('🧰 F1 off 정책 폰만 매매: 서버가 맡아도 손절·매도만 (scope exit) · view·handoff 는 폰 범위대로', async () => {
  const w = world({ status: V226_TRADER });
  await w.ctl.pageOpened();
  w.ctl.hb({ dev: PH, policy: 'off', proto: 1 });
  writeFileSync(w.flag, ''); await w.tick(1);
  assert.equal(w.takes()[0].scope, 'exit');
});

test('🧰 F1 살아 있는 폰이 근무·보유로 곧 받으면 (off·handoff) 서버는 기다림 → 폰 T1 · 폰이 먼저 받으면 서버 넘겨받기는 그만 (expect)', async () => {
  const w = world({ fence: true, status: { ...V226_TRADER, running: false } });
  w.ctl.hb({ dev: PH, policy: 'off', proto: 1, run: false, work: true });
  assert.equal(await w.ctl.pageOpened(), 'hold');
  assert.equal(w.takes().length, 0);
  const r = await w.ctl.request({ dev: PH });
  assert.equal(r.json.state, 'granted'); assert.equal(w.ctl.lease.holder, 'phone');
  // 받아 넣은(ready) 폰은 조용해져도 주인은 폰 ('끔' · T8 는 주인 없음만)
  w.ctl.hb({ dev: PH, epoch: 1, policy: 'off', proto: 1, visible: true, ready: true });
  await w.tick(90);
  assert.equal(w.takes().length, 0);
  // 경합: 서버가 앱을 기다리는 사이 폰이 받음 → 서버는 번호를 올리지 않음
  const w2 = world({ fence: true, status: { ...V226_TRADER } });
  let once = true;
  w2.app.ready = async () => { if (once) { once = false; w2.ctl.request({ dev: PH }); } return true; };
  w2.ctl.lastPhone = null;
  const how = await w2.ctl.pageOpened();
  assert.equal(w2.ctl.lease.holder, 'phone'); assert.equal(w2.ctl.lease.epoch, 1, '번호는 폰 T1 한 번만');
  assert.equal(w2.takes().length, 0); assert.notEqual(how, 'take');
});

test('🧰 F1 거울에 기록이 있으면 거울이 맞음: 폰이 다 팔고 놓음 → 서버 앱의 늦은 사본(보유)으로 받지 않음 · 거울에 보유가 있으면 받음', async () => {
  const w = world({ fence: true, status: { ...V226_TRADER, running: false, positions: [{ m: 'KRW-OLD' }] } });
  w.ctl.hb({ dev: PH, policy: 'handoff', polAt: 1, proto: 1 });
  await w.ctl.request({ dev: PH });
  phonePush(w, { state: { positions: [], orderIntents: [] }, run: { run: false }, settings: { mode: 'live' } });
  const rel = await w.ctl.release({ dev: PH, epoch: 1, rev: 99 });
  assert.equal(rel.json.released, true); assert.equal(w.ctl.lease.holder, 'none');
  w.c.t += 120e3;
  assert.equal(await w.ctl.orphanCheck('T8'), false, '거울: 보유 없음');
  const w2 = world({ fence: true, status: null });
  w2.ctl.hb({ dev: PH, policy: 'handoff', polAt: 1, proto: 1 });
  await w2.ctl.request({ dev: PH });
  phonePush(w2, { state: { positions: [{ market: 'KRW-ETH' }], orderIntents: [] }, run: { run: true, auto: false }, settings: { mode: 'paper' } });
  w2.ctl.persist({ ...w2.ctl.lease, holder: 'none', dev: '', epoch: 2 }); // (임대 파일을 되살려 주인 없음)
  w2.c.t += 120e3;
  assert.ok(await w2.ctl.orphanCheck('T8'));
  assert.equal(w2.ctl.lease.holder, 'server'); assert.deepEqual(w2.takes()[0].run, { run: true, auto: false }, '근무는 거울 것');
});

test('🧰 F1·F5 실전인데 서버에 키가 없으면: 주인 없음 T8 도 안 받고 알림 · 폰의 서버 근무 켜기(T6)도 임대를 안 옮김', async () => {
  const w = world({ fence: true, keys: false, status: V226_TRADER });
  assert.equal(await w.ctl.pageOpened(), 'hold');
  assert.equal(w.takes().length, 0);
  assert.ok(w.alerts.some(t => /키가 없어/.test(t)));
  // T6 (repro3)
  const w2 = world({ fence: true, keys: false, status: null });
  w2.ctl.hb({ dev: PH, policy: 'handoff', polAt: 1, proto: 1 });
  await w2.ctl.request({ dev: PH });
  phonePush(w2, { settings: { mode: 'live' }, run: { run: true } });
  await w2.tick(130);
  assert.equal(w2.ctl.lease.holder, 'phone', '자동 넘겨받기도 안 함 (srvGuard)');
  w2.c.t += 1;
  const r = await w2.ctl.startCmd('start');
  assert.deepEqual(r, { ok: false, msg: '서버에 빗썸 키가 없어요 (sudo pt-keys)' });
  assert.equal(w2.ctl.lease.holder, 'phone'); assert.equal(w2.ctl.lease.epoch, 1);
  // 거울에 설정이 없으면 서버 앱 모드로 판단
  const w3 = world({ fence: true, keys: false, status: { ...V226_TRADER, positions: [] } });
  assert.equal((await w3.ctl.startCmd('start')).ok, false);
  const w4 = world({ fence: true, keys: false, status: { ...V226_TRADER, positions: [], mode: 'paper' } });
  assert.equal((await w4.ctl.startCmd('start')).ok, true, '가상은 키 없이 됨');
  // 키가 있으면 그대로
  const w5 = world({ fence: true, keys: true, status: { ...V226_TRADER, positions: [] } });
  assert.equal((await w5.ctl.startCmd('start')).ok, true); assert.equal(w5.ctl.lease.holder, 'server');
});

test('🧰 F3 v227 폰 인사(펜스 꺼짐 hb) → /status 에 seenAgoS·seenProto · 옛 앱(proto 없음)은 0', async () => {
  const w = world({ status: { ok: true } });
  const ctx = { bridge: { status: async () => ({ ok: true }) }, up: () => 1, ctl: w.ctl, token: 'T'.repeat(16) }; // 토큰이 없으면 다 거절 (v227 검사)
  const TK = { 'x-pt-srv': 'T'.repeat(16) };
  let r = await L.handle({ method: 'GET', path: '/status', headers: TK }, ctx);
  assert.equal(r.json.lease.seenAgoS, null); assert.equal(r.json.lease.seenProto, 0);
  const hb = await L.handle({ method: 'POST', path: '/lease/hb', headers: { ...TK, 'content-type': 'application/json' }, body: JSON.stringify({ dev: PH, proto: 1, policy: 'handoff', polAt: 1, work: true }) }, ctx);
  assert.equal(hb.code, 200);
  r = await L.handle({ method: 'GET', path: '/status', headers: TK }, ctx);
  assert.ok(r.json.lease.seenAgoS >= 0 && r.json.lease.seenAgoS <= 2); assert.equal(r.json.lease.seenProto, 1); assert.equal(r.json.lease.seenPolicy, 'handoff');
  assert.equal(w.ctl.lease.policy, 'handoff', '정책은 펜스 꺼짐에도 미리 앎');
});

// pt-fence 안의 판단 (node 부분) 을 떼서 돌려 봄
test('🧰 F3 pt-fence: v227 폰을 2분 안에 봤거나 주인이 있을 때만 켬 · 답 없음은 2 · 기다리기는 조건으로만', () => {
  const s = read('relay/pt-fence');
  const js = s.slice(s.indexOf("node -e '") + 9, s.indexOf("' && return 0"));
  const run = o => spawnSync(process.execPath, ['-e', js], { input: typeof o === 'string' ? o : JSON.stringify(o) }).status;
  assert.equal(run({ ok: true, lease: { holder: 'none', seenProto: 1, seenAgoS: 30 } }), 0);
  assert.equal(run({ ok: false, lease: { holder: 'none', seenProto: 1, seenAgoS: 30 } }), 0, '앱 준비 중이어도 runner 가 봄');
  assert.equal(run({ ok: true, lease: { holder: 'none', seenProto: 1, seenAgoS: 300 } }), 1, '오래전');
  assert.equal(run({ ok: true, lease: { holder: 'none', seenProto: 0, seenAgoS: null } }), 1, '못 봄');
  assert.equal(run({ ok: true, lease: { holder: 'phone', seenProto: 0, seenAgoS: null } }), 0, '이미 주인');
  assert.equal(run({ ok: true }), 2); assert.equal(run('nope'), 2);
  assert.match(s, /\[ "\$\(id -u\)" = 0 \]/);
  assert.doesNotMatch(s, /^\s*sleep 10\b/m);
  for (const sh of ['sh', 'bash', 'dash']) { const r = spawnSync(sh, ['-n', path.join(ROOT, 'relay/pt-fence')]); if (r.error?.code === 'ENOENT') continue; assert.equal(r.status, 0, sh); }
  assert.ok(statSync(path.join(ROOT, 'relay/pt-fence')).mode & 0o111);
});

test('🧰 F6 설치: Caddy 바꾼 뒤 8791 이 409 로 답할 때까지 (40초) · 저절로 다시 켜짐(NRestarts) 보면 되돌림 · .old 못 남기면 멈춤', () => {
  const s = read('relay/srv-install.sh');
  const blk = s.slice(s.indexOf('cp /opt/pt-relay/Caddyfile /opt/pt-relay/Caddyfile.old'), s.indexOf('# 7) 서버 프로그램 켜기'));
  assert.doesNotMatch(blk, /Caddyfile\.old 2>\/dev\/null \|\| true/, '.old 실패를 숨기지 않음');
  assert.match(blk, /http:\/\/127\.0\.0\.1:8791\//); assert.match(blk, /\[ "\$C" = 409 \]/); assert.match(blk, /NRestarts/);
  assert.match(blk, /for i in \$\(seq 1 40\)/);
  assert.ok(blk.indexOf('systemctl restart pt-relay') < blk.indexOf('NR0='), '다시 켠 뒤의 횟수를 기준으로');
  assert.match(blk, /cp \/opt\/pt-relay\/Caddyfile\.old \/opt\/pt-relay\/Caddyfile\n\s+systemctl restart pt-relay/);
  assert.match(blk, /grep -v -i -e 'x-relay-key' -e 'authorization'/, '기록을 보여 줄 때도 비밀 헤더는 빼고');
});

test('🧰 F7·F8 설치: 메모리 한도는 RAM 비례 (4GB → 1.9GB·2.7GB · 1GB → 700·850 + 스왑 따로) · 도구를 못 받으면 멈춤 · 고정 IP 바뀜은 먼저 · 다음 할 일 순서', () => {
  const s = read('relay/srv-install.sh');
  const calc = ram => {
    const lines = s.split('\n').filter(x => /^MEM(HIGH|MAX)=/.test(x)).join('\n'); // 설치 스크립트의 그 두 줄 그대로
    const r = spawnSync('sh', ['-c', `RAM=${ram}\n${lines}\necho $MEMHIGH $MEMMAX`]);
    return r.stdout.toString().trim();
  };
  assert.ok(s.includes('MEMHIGH=$((${RAM:-0} * 50 / 100)); [ "$MEMHIGH" -ge 700 ] || MEMHIGH=700'));
  assert.equal(calc(3906), '1953 2734'); assert.equal(calc(910), '700 850'); assert.equal(calc(1910), '955 1337');
  assert.match(s, /MemorySwapMax=1G/); assert.match(s, /OOMScoreAdjust=300/);
  assert.doesNotMatch(s, /스왑 포함/);
  assert.match(s, /for f in pt-keys pt-srv-status pt-fence pt-srv-stop; do/);
  assert.match(s, /❌ \$f 를 못 받았어요/);
  assert.doesNotMatch(s, /-o "\/usr\/local\/bin\/\$f\.new" && mv/);
  const iIP = s.indexOf('# 0) 공인 IP'), iCaddy = s.indexOf('caddy validate');
  assert.ok(iIP > 0 && iIP < iCaddy, 'IP 확인이 Caddy 검사보다 먼저 (새 주소로 검사)');
  assert.match(s, /checkip\.amazonaws\.com/, '이미 쓰는 주소만');
  const tail = s.slice(s.indexOf('다음 할 일 (순서대로)'));
  const order = ['sudo pt-keys', '허용 IP', '서버 고정 IP', "'🔁 이어 매매 (추천)'"].map(x => tail.indexOf(x));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), '키 → 허용 IP → 폰 IP → 이어 매매');
  assert.match(s, /IP 가 바뀌었어요[\s\S]*이어 매매를 고르기 전에/);
  assert.doesNotMatch(s, /고정 IP 꼭 붙이기/, '고정 IP 는 설치 전에 (README 1번)');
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
  assert.match(read('relay/pt-srv-status'), /\[ "\$\(id -u\)" = 0 \] \|\| \{ echo "sudo pt-srv-status/);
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

test('🧰 F8 runner: 키 파일이 없어도 서버 주소(relayIP)는 앱에 · 키 표시는 지움 · keys() 는 키가 있을 때만', () => {
  const r = read('server/runner.mjs');
  const fn = r.slice(r.indexOf('function readSecrets()'), r.indexOf('// ── 텔레그램 알림'));
  assert.match(fn, /const noKeys = \(\) => \{ values = \[\]; masks = \[\]; hasKeys = false; tg = null; const ip = readIP\(\); return ip \? \{ relayIP: ip \} : \{\}; \};/);
  assert.equal((fn.match(/return noKeys\(\);/g) || []).length, 2);
  assert.doesNotMatch(fn, /return \{\};/);
  assert.match(r, /if \(!hasKeys\) return '키 파일 없음';/);
  assert.match(r, /status: \(\) => \(pageAlive\(\) \? bridge\.status\(\) : Promise\.resolve\(null\)\)/);
});

test('🧰 문서: 설치 순서 (고정 IP → 폰 새로 고침 → 설치 → 키 → 허용 IP → 폰 IP → 이어 매매) · 펜스 끄기는 pt-fence', () => {
  const md = read('server/README.md');
  const sec = md.slice(md.indexOf('## 설치'), md.indexOf('## 보안'));
  let at = 0; const steps = [];
  for (const x of ['고정 IP', '새로 고침', 'srv-install.sh', 'sudo pt-keys', '허용 IP', '서버 고정 IP', '🔁 이어 매매']) { at = sec.indexOf(x, at); steps.push(at); if (at < 0) break; at += x.length; }
  assert.ok(steps.every(v => v > 0), JSON.stringify(steps));
  assert.doesNotMatch(sec, /서버 보기\*\* 켜기 → 서버 카드에서 \*\*근무 켜기/, 'v226 글 없음');
  assert.match(md, /sudo pt-fence off/); assert.match(md, /sudo pt-fence on/);
  assert.match(md, /IP 가 바뀌면/);
});

test('🧰 F1 off 정책에서 T8 로 받은 서버가 다시 켜져도 (T7) 손절·매도만 · 다른 까닭(T6 등)이면 폰 범위', async () => {
  const w = world({ status: V226_TRADER });
  await w.ctl.pageOpened();
  w.ctl.hb({ dev: PH, policy: 'off', proto: 1 });
  writeFileSync(w.flag, ''); await w.tick(1);
  assert.equal(w.takes()[0].scope, 'exit');
  assert.equal(await w.ctl.pageOpened(), 'take');
  assert.equal(w.takes()[1].why, 'T7'); assert.equal(w.takes()[1].scope, 'exit');
  w.ctl.hb({ dev: PH, policy: 'handoff', polAt: 1, proto: 1 });
  await w.ctl.pageOpened();
  assert.equal(w.takes()[2].scope, 'full');
});

test('🧰 셸 검사: sh·dash·bash -n · shellcheck 이 있으면 오류 없음 (PT_SHELLCHECK 로 경로 지정 가능)', () => {
  const files = ['relay/srv-install.sh', 'relay/pt-keys', 'relay/pt-fence', 'relay/pt-srv-status', 'relay/pt-srv-stop'].map(f => path.join(ROOT, f));
  for (const f of files) for (const sh of ['sh', 'dash', 'bash']) { const r = spawnSync(sh, ['-n', f]); if (r.error?.code === 'ENOENT') continue; assert.equal(r.status, 0, `${sh} -n ${f}: ${r.stderr}`); }
  const sc = process.env.PT_SHELLCHECK || 'shellcheck';
  const r = spawnSync(sc, ['-s', 'sh', '-S', 'warning', '-e', 'SC2034,SC1091', ...files]);
  if (r.error?.code === 'ENOENT') return;
  assert.equal(r.status, 0, String(r.stdout));
});

test('🔁 합치기: 업그레이드(T8-upgrade) 때 근무 중인 v227 폰을 최근에 봤으면 (보기 정책 아님) 폰에게 양보 · 폰이 안 받고 조용하면 서버가 받음', async () => {
  // 폰이 근무 중(off 정책)이고 1분 전 인사 → 서버 앱에 v226 보유가 있어도 서버는 안 받음 → 폰이 T1
  const w = world({ status: V226_TRADER });
  assert.equal(await w.ctl.pageOpened(), 'off');
  w.ctl.hb({ dev: PH, policy: 'off', proto: 1, run: true, work: true });
  await w.tick(60); // 펜스 꺼짐에선 1분마다만 인사
  writeFileSync(w.flag, ''); await w.tick(1);
  assert.equal(w.takes().length, 0, '폰이 매매 중이면 서버가 먼저 잡지 않음');
  assert.equal(w.ctl.lease.holder, 'none');
  assert.ok(w.logs.some(s => /폰이 받게 기다림/.test(s)));
  const r = await w.ctl.request({ dev: PH });
  assert.equal(r.json.state, 'granted'); assert.equal(w.ctl.lease.holder, 'phone'); assert.equal(w.ctl.lease.epoch, 1);
  await w.tick(30);
  assert.equal(w.takes().length, 0);
  // 폰이 양보받고도 안 받고 조용해짐 → 서버 앱 보유를 서버가 맡음 (손절이 오래 비지 않게)
  const w2 = world({ status: V226_TRADER });
  await w2.ctl.pageOpened();
  w2.ctl.hb({ dev: PH, policy: 'handoff', polAt: 1, proto: 1, run: true });
  writeFileSync(w2.flag, ''); await w2.tick(1);
  assert.equal(w2.takes().length, 0);
  await w2.tick(80);
  assert.equal(w2.ctl.lease.holder, 'server', '폰 소식이 끊기면 서버가 받음'); assert.match(w2.takes()[0].why, /^T8/);
  // 폰이 '보기만' 이면 바로 서버 (v226 서버 매매 그대로)
  const w3 = world({ status: V226_TRADER });
  await w3.ctl.pageOpened();
  w3.ctl.hb({ dev: PH, policy: 'view', polAt: 1, proto: 1, run: true, work: true });
  writeFileSync(w3.flag, ''); await w3.tick(1);
  assert.equal(w3.takes()[0]?.why, 'T8-upgrade');
});

test('🔁 합치기: 받은 폰이 아직 받아 넣지 못했으면(ready false) hb 답에도 펜스 기록 · 받아 넣은 뒤엔 안 줌', async () => {
  const w = world({ fence: true, status: { ok: true } });
  await w.tick(70);
  const r = await w.ctl.request({ dev: PH });
  assert.equal(r.json.state, 'granted'); assert.ok(Array.isArray(r.json.fenceIntents));
  assert.ok(Array.isArray(w.ctl.hb({ dev: PH, proto: 1, ready: false }).json.fenceIntents));
  assert.equal(w.ctl.hb({ dev: PH, proto: 1, ready: true }).json.fenceIntents, undefined);
  assert.equal(w.ctl.hb({ dev: '1123456789abcdef', proto: 1, ready: false }).json.fenceIntents, undefined, '다른 폰은 안 줌');
});

test('🔁 합치기: pt-fence off 는 ☁️ 서버가 매매 주인이면 거절 (--force 일 때만) · 주인은 runner 에게 묻고 답이 없으면 lease.json', () => {
  const s = read('relay/pt-fence');
  const off = s.slice(s.indexOf('  off)'), s.indexOf(';;', s.indexOf('  off)')));
  assert.ok(off.indexOf('H=$(holder)') > 0 && off.indexOf('H=$(holder)') < off.indexOf('rm -f "$FLAG"'), '끄기 전에 주인 확인');
  assert.match(off, /\[ "\$H" = server \] && \[ "\$\{2:-\}" != "--force" \]/);
  assert.match(off, /exit 1/);
  const h = s.slice(s.indexOf('holder() {'), s.indexOf('\n}\n', s.indexOf('holder() {')));
  assert.match(h, /127\.0\.0\.1:8790\/status/); assert.match(h, /\/var\/lib\/pt-srv\/lease\.json/);
  // holder 안의 node 판단을 떼서 돌려 봄
  const js = h.slice(h.indexOf("node -e '") + 9, h.indexOf("' 2>/dev/null"));
  const run = o => spawnSync(process.execPath, ['-e', js], { input: JSON.stringify(o) }).stdout.toString();
  assert.equal(run({ ok: true, lease: { holder: 'server' } }), 'server'); assert.equal(run({ ok: true, lease: { holder: 'phone' } }), 'phone'); assert.equal(run({ ok: true }), '');
});
