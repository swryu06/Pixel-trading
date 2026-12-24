// ☁️ 24시간 매매 서버: 전달 서버 경로 · 설치 스크립트 문법 · 제어 API 키 걸러내기 · 감시/업데이트 판단 (네트워크·크롬 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { SECRET_KEYS as APP_SECRET_KEYS } from '../../app/js/backup.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const KEYS = { bithumbKey: 'BK-abcdef123456', bithumbSecret: 'BS-zzzzzzzz9999', claudeKey: 'sk-ant-xxxxxxxx', relayKey: 'RK-qqqqqqqq', tgToken: '123456:TGTOKENVALUE', tgChat: '987654321' };

test('키 목록이 앱(backup.js)과 같음', () => {
  assert.deepEqual(L.SECRET_KEYS, APP_SECRET_KEYS);
  for (const k of [...APP_SECRET_KEYS, 'relayIP']) assert.ok(L.STRIP_KEYS.has(k), k);
});

test('Caddyfile: /srv 는 비밀번호 검사(@nokey) 뒤에만 · 127.0.0.1:8790 · /srv 떼고 전달 · 버전 올림', () => {
  const c = read('relay/Caddyfile');
  const nokey = c.indexOf('handle @nokey'), srv = c.indexOf('handle /srv/*');
  assert.ok(nokey > 0 && srv > 0);
  assert.ok(srv > nokey, '/srv 가 비밀번호 검사 뒤');
  assert.equal(c.indexOf('/srv'), srv + 'handle '.length, '검사 전에 /srv 이야기 없음');
  assert.equal((c.match(/handle \/srv/g) || []).length, 1);
  const block = c.slice(srv, c.indexOf('\n\t}\n', srv));
  assert.match(block, /uri strip_prefix \/srv/);
  assert.match(block, /reverse_proxy 127\.0\.0\.1:8790/);
  assert.match(block, /header >Access-Control-Allow-Origin "\{\$APP_ORIGIN\}"/);
  assert.match(block, /header_up -X-Relay-Key/);
  assert.match(block, /max_size 64KB/);
  assert.match(c, /handle \/version \{\n[^\n]*\n\t\trespond "srv-1" 200/);
  // 나머지는 그대로
  assert.match(c, /handle \/v1\/\* \{/);
  assert.match(c, /@nokey not header X-Relay-Key "\{\$RELAY_KEY\}"/);
});

test('설치 스크립트 문법 (sh · dash · bash) · bash 전용 문법 없음 · 실행 권한', () => {
  for (const f of ['relay/srv-install.sh', 'relay/pt-keys', 'relay/pt-srv-status']) {
    const p = path.join(ROOT, f);
    for (const sh of ['sh', 'dash', 'bash']) {
      const r = spawnSync(sh, ['-n', p]);
      if (r.error?.code === 'ENOENT') continue;
      assert.equal(r.status, 0, `${sh} -n ${f}: ${r.stderr}`);
    }
    const s = readFileSync(p, 'utf8');
    assert.match(s, /^#!\/bin\/sh\n/, f);
    assert.doesNotMatch(s, /\[\[|function \w+|\bsource\b|<<<|\$\{[A-Za-z_]+\/\//, `${f} bash 전용 문법`);
    assert.ok(statSync(p).mode & 0o111, `${f} 실행 권한`);
  }
  const ins = read('relay/srv-install.sh');
  for (const m of [/MemoryMax=9\d\dM/, /Restart=always/, /After=network-online\.target pt-relay\.service/, /playwright install --with-deps chromium/, /\/var\/lib\/pt-srv/, /\/etc\/pt-srv/, /useradd --system[^\n]*pt-srv/, /swapon/, /systemctl restart pt-relay/, /\$SRC\/relay\/Caddyfile/, /\$SRC\/server\/\$f/, /sudo pt-keys/])
    assert.match(ins, m);
  assert.match(ins, /SRC="\$\{PT_SRC:-https:\/\/swryu06\.github\.io\/Pixel-trading\}"/);
});

test('pt-keys: 숨김 입력 · 값은 환경 변수로만 · 600 · 원자적 저장 · 값을 화면에 안 씀', () => {
  const s = read('relay/pt-keys');
  assert.match(s, /stty -echo/);
  assert.match(s, /mv -f "\$TMP" "\$F"/);
  assert.match(s, /chmod 600 "\$TMP"/);
  assert.match(s, /chown pt-srv:pt-srv "\$TMP"/);
  assert.doesNotMatch(s, /echo "?\$PT_K_|printf[^\n]*\$PT_K_|\$ANS"? *>&?\s*\/dev\/tty/);
  assert.doesNotMatch(s, /node -e[^\n]*\$PT_K/, '명령줄에 값 없음');
  // node 부분만 떼서 진짜로 돌려 봄
  const js = s.slice(s.indexOf("node -e '") + 9, s.indexOf("' || {"));
  const dir = mkdtempSync(path.join(tmpdir(), 'ptk-'));
  const F = path.join(dir, 'secrets.json'), TMP = F + '.tmp';
  writeFileSync(F, JSON.stringify({ bithumbKey: 'OLDKEY', bithumbSecret: 'OLDSEC', claudeKey: 'OLDCLAUDE' }));
  const out = execFileSync(process.execPath, ['-e', js], { env: { PT_F: F, PT_TMP: TMP, PT_K_bithumbKey: ' NEWKEY ', PT_K_bithumbSecret: '', PT_K_tgToken: 'TGT', PT_K_tgChat: '', PT_K_relayKey: 'RK' } }).toString();
  const o = JSON.parse(readFileSync(TMP, 'utf8'));
  assert.deepEqual(o, { bithumbKey: 'NEWKEY', bithumbSecret: 'OLDSEC', claudeKey: 'OLDCLAUDE', tgToken: 'TGT', relayKey: 'RK' }, '빈 칸은 예전 값 유지');
  assert.equal(statSync(TMP).mode & 0o777, 0o600);
  for (const v of ['NEWKEY', 'OLDSEC', 'OLDCLAUDE', 'TGT']) assert.ok(!out.includes(v), '출력에 값 없음');
  const r = spawnSync(process.execPath, ['-e', js], { env: { PT_F: path.join(dir, 'none.json'), PT_TMP: path.join(dir, 'x.tmp') } });
  assert.equal(r.status, 2, '빗썸 키 없으면 실패');
  assert.ok(!existsSync(path.join(dir, 'x.tmp')));
});

test('설정 명령: 키·서버 주소는 버림 (깊은 곳도)', () => {
  const c = L.parseCmd(JSON.stringify({ cmd: 'settings', settings: { ...KEYS, relayIP: '1.2.3.4', mode: 'live', risk: { maxPos: 3, tgToken: 'x' }, list: [{ claudeKey: 'y', a: 1 }] } }));
  assert.equal(c.cmd, 'settings');
  assert.deepEqual(c.settings, { mode: 'live', risk: { maxPos: 3 }, list: [{ a: 1 }] });
  assert.deepEqual(L.parseCmd('{"cmd":"rm -rf"}'), { err: '모르는 명령' });
  assert.deepEqual(L.parseCmd('nope'), { err: 'JSON 아님' });
  assert.deepEqual(L.parseCmd('[1]'), { err: 'JSON 아님' });
  assert.deepEqual(L.parseCmd('{"cmd":"settings"}'), { err: '설정 없음' });
  assert.deepEqual(L.parseCmd('{"cmd":"pause","settings":{"bithumbKey":"x"}}'), { cmd: 'pause' });
  assert.deepEqual(L.parseCmd('{"cmd":"auto","on":false}'), { cmd: 'auto', arg: { on: false } });
  assert.deepEqual(L.parseCmd('{"cmd":"auto","on":"yes"}'), { cmd: 'auto' });
  const p = L.stripSecrets(JSON.parse('{"__proto__":{"x":1},"a":1}'));
  assert.deepEqual(p, { a: 1 }); assert.equal({}.x, undefined);
});

// 가짜 페이지: page.evaluate(fn, arg) → 이 프로세스의 globalThis.ptSrv 로 fn 실행
function fakePage(srv) {
  globalThis.ptSrv = srv;
  return { evaluate: async (fn, arg) => fn(arg) };
}

test('제어 API: 상태에 키 이름·값 없음 · up 붙임 · 명령 전달 · 설정은 걸러서 · 그 밖은 404', async () => {
  const sent = [];
  const st = {
    ok: true, ver: 'pt-v226', beatAt: 1000, running: true, auto: true, paused: false, mode: 'live', equity: 1e6, dayPnl: 1000, dayPct: 0.1,
    positions: [{ m: 'KRW-XRP', name: '리플', qty: 1, entry: 1, px: 1, pct: 0, via: 'code', stop: 0.9, target: 1.1, holdMin: 3 }],
    today: { n: 1, wins: 1, sum: 100 }, desk: { light: 'g', text: '좋음' },
    logs: [{ who: 'SYS', text: `키 ${KEYS.bithumbSecret} 실수로 섞임`, t: 1 }],
    bithumbKey: KEYS.bithumbKey, cfg: { claudeKey: KEYS.claudeKey, tgToken: KEYS.tgToken, relayIP: '1.2.3.4', style: 'scalp' },
  };
  const page = fakePage({ status: () => st, idle: () => true, cmd: async (n, a) => { sent.push([n, a]); return { ok: true, msg: 'ok ' + n }; }, secrets: () => {} });
  const bridge = L.makeBridge(() => page);
  let reloads = 0;
  const ctx = { bridge, up: () => 42, reload: async () => { reloads++; return '다시 켬'; }, values: L.secretValues(KEYS) };
  const r = await L.handle({ method: 'GET', path: '/status' }, ctx);
  assert.equal(r.code, 200);
  const j = JSON.stringify(r.json);
  for (const v of Object.values(KEYS)) assert.ok(!j.includes(v), '값 없음: ' + v.slice(0, 3));
  for (const k of [...L.STRIP_KEYS]) assert.ok(!j.includes(`"${k}"`), '이름 없음: ' + k);
  assert.equal(r.json.up, 42); assert.equal(r.json.ok, true); assert.equal(r.json.cfg.style, 'scalp');
  assert.equal(r.json.positions[0].m, 'KRW-XRP');
  assert.match(r.json.logs[0].text, /키 \*\*\* 실수로/);

  const c = await L.handle({ method: 'POST', path: '/cmd', body: JSON.stringify({ cmd: 'settings', settings: { bithumbKey: 'NEW', relayIP: '9.9.9.9', maxPos: 2 } }) }, ctx);
  assert.deepEqual(c.json, { ok: true, msg: 'ok settings' });
  assert.deepEqual(sent.at(-1), ['settings', { maxPos: 2 }]);
  await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"pause"}' }, ctx);
  assert.deepEqual(sent.at(-1), ['pause', null]);
  const rl = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"reload"}' }, ctx);
  assert.equal(reloads, 1); assert.equal(rl.json.msg, '다시 켬');
  assert.equal((await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"x"}' }, ctx)).code, 400);
  for (const [method, p] of [['GET', '/'], ['GET', '/cmd'], ['POST', '/status'], ['DELETE', '/cmd'], ['GET', '/v1/accounts'], ['GET', '/status/../secrets']])
    assert.equal((await L.handle({ method, path: p, body: '' }, ctx)).code, 404, `${method} ${p}`);

  // 명령 오류 문구에 키 값이 섞여도 지움
  globalThis.ptSrv.cmd = async () => { throw new Error('bad ' + KEYS.bithumbKey); };
  const e = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"start"}' }, ctx);
  assert.equal(e.json.ok, false); assert.ok(!e.json.msg.includes(KEYS.bithumbKey));
  // 앱 준비 전
  delete globalThis.ptSrv;
  const n = await L.handle({ method: 'GET', path: '/status' }, ctx);
  assert.deepEqual(n.json, { ok: false, up: 42, err: '앱 준비 중' });
  assert.equal(await bridge.idle(), false); assert.equal(await bridge.ready(), false);
});

test('다리: secrets() 는 값을 돌려주지 않음 · 앱이 멈추면 시간 초과', async () => {
  let got = null;
  const page = fakePage({ secrets: o => { got = o; return o; }, status: () => ({}), idle: () => true, cmd: () => new Promise(() => {}) });
  const b = L.makeBridge(() => page, { timeoutMs: 50 });
  assert.equal(await b.secrets(KEYS), true);
  assert.deepEqual(got, KEYS);
  await assert.rejects(b.cmd('start'), /앱 응답 없음/);
  delete globalThis.ptSrv;
});

test('본문 64KB 넘으면 413', async () => {
  const { EventEmitter } = await import('node:events');
  const big = new EventEmitter();
  const p = L.readBody(big);
  big.emit('data', Buffer.alloc(L.BODY_MAX + 1)); big.emit('end');
  await assert.rejects(p, e => e.code === 413);
  const ok = new EventEmitter(); const q = L.readBody(ok);
  ok.emit('data', Buffer.from('{"cmd":"stop"}')); ok.emit('end');
  assert.equal(await q, '{"cmd":"stop"}');
});

test('sw.js 버전 읽기 (지금 앱 sw.js 도)', () => {
  assert.equal(L.parseSwVersion("const V = 'pt-v221.1';\nconst FILES"), 'pt-v221.1');
  assert.equal(L.parseSwVersion('nothing'), '');
  assert.match(L.parseSwVersion(read('app/sw.js')), /^pt-v/);
});

test('감시 판단: 죽음 → 바로 · 틱 3분 멈춤 → 한가할 때만 · 10분 넘으면 강제 · 꺼져 있으면 그대로', () => {
  const now = 10_000_000, M = 60e3;
  const base = { now, loadedAt: now - 60 * M, beatAt: now - 10e3, running: true, ready: true, idle: true, crashed: false };
  assert.deepEqual(L.decideWatch({ ...base, crashed: true, idle: false }), { reload: true, why: 'crash' });
  assert.equal(L.decideWatch(base).reload, false);
  assert.equal(L.decideWatch({ ...base, beatAt: now - 2 * M }).reload, false, '2분은 괜찮음');
  assert.deepEqual(L.decideWatch({ ...base, beatAt: now - 4 * M }), { reload: true, why: 'stale' });
  assert.deepEqual(L.decideWatch({ ...base, beatAt: now - 4 * M, idle: false }), { reload: false, why: 'stale-busy' });
  assert.deepEqual(L.decideWatch({ ...base, beatAt: now - 11 * M, idle: false }), { reload: true, why: 'stale-force' });
  assert.equal(L.decideWatch({ ...base, beatAt: now - 30 * M, running: false }).reload, false, '근무 꺼짐');
  assert.equal(L.decideWatch({ ...base, beatAt: 0, loadedAt: now - 60e3 }).reload, false, '방금 다시 켬');
  assert.deepEqual(L.decideWatch({ ...base, ready: false, loadedAt: now - 60e3 }), { reload: false, why: 'loading' });
  assert.deepEqual(L.decideWatch({ ...base, ready: false, loadedAt: now - 4 * M }), { reload: true, why: 'noapp' });
});

test('업데이트 판단: 새 버전 · 한가함 · 5분 안에 다시 연 적 없음', () => {
  const now = 10_000_000, M = 60e3;
  const b = { now, curV: 'pt-v226', newV: 'pt-v227', idle: true, lastReloadAt: now - 30 * M };
  assert.deepEqual(L.decideUpdate(b), { reload: true, why: 'update' });
  assert.equal(L.decideUpdate({ ...b, newV: 'pt-v226' }).reload, false);
  assert.equal(L.decideUpdate({ ...b, newV: '' }).reload, false, 'sw.js 못 읽음');
  assert.equal(L.decideUpdate({ ...b, curV: '' }).reload, false);
  assert.deepEqual(L.decideUpdate({ ...b, idle: false }), { reload: false, why: 'busy' });
  assert.deepEqual(L.decideUpdate({ ...b, lastReloadAt: now - 4 * M }), { reload: false, why: 'recent' });
});

test('runner: 127.0.0.1 만 · 키 파일 600 경로 · 가벼운 크롬 옵션 · 서버 표시 · 로그에 키 안 씀 · 모델 이름 없음', () => {
  const r = read('server/runner.mjs');
  assert.match(r, /listen\(PORT, '127\.0\.0\.1'/);
  assert.equal(L.PORT, 8790);
  assert.match(r, /\/etc\/pt-srv\/secrets\.json/);
  assert.match(r, /\/var\/lib\/pt-srv\/profile/);
  for (const a of ['--disable-gpu', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=384']) assert.ok(r.includes(a), a);
  assert.match(r, /localStorage\.setItem\('pt\.srvHost', '1'\)/);
  assert.match(r, /localStorage\.setItem\('pt\.o3d', 'off'\)/);
  assert.match(r, /setInterval\(watch, 30e3\)/);
  assert.match(r, /setInterval\(update, 10 \* 60e3\)/);
  assert.doesNotMatch(r, /console\.(log|error)\([^)]*(secret|readSecrets|JSON\.stringify\(s\))/i);
  assert.match(r, /const log = s => console\.log\(redactValues\(s, values\)/);
  for (const f of ['server/runner.mjs', 'server/lib.mjs', 'relay/srv-install.sh', 'relay/pt-keys', 'server/README.md'])
    assert.doesNotMatch(read(f), /claude-(opus|sonnet|haiku)|gpt-\d/i, f);
  const pkg = JSON.parse(read('server/package.json'));
  assert.deepEqual(Object.keys(pkg.dependencies), ['playwright']);
});

test('GitHub Pages: 워크플로 없이 저장소 전체를 올림 (.nojekyll) → server/ · relay/ 도 받을 수 있음', () => {
  assert.ok(existsSync(path.join(ROOT, '.nojekyll')));
  assert.ok(!existsSync(path.join(ROOT, '.github/workflows')), '배포 워크플로가 생기면 server/ relay/ 포함 확인');
});
