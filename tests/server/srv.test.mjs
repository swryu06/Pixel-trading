// ☁️ 24시간 매매 서버: 전달 서버 경로 · 설치 스크립트 문법 · 제어 API 키 걸러내기 · 감시/업데이트 판단 (네트워크·크롬 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { SECRET_KEYS as APP_SECRET_KEYS } from '../../app/js/backup.js';
import { makeWorld, SID } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const KEYS = { bithumbKey: 'BK-abcdef123456', bithumbSecret: 'BS-zzzzzzzz9999', claudeKey: 'sk-ant-xxxxxxxx', relayKey: 'RK-qqqqqqqq', tgToken: '123456:TGTOKENVALUE', tgChat: '987654321', fenceTok: 'FT_' + 'f'.repeat(40) };

// ☁️ v228 계약 §11-7: 두 곳이 같아야 함 · 앱 쪽(backup.js)은 앱 작업자가 fenceTok 를 넣음 → 넣기 전이면 건너뜀 (합친 뒤 꼭 통과)
const CONTRACT_KEYS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat', 'fenceTok'];
test('키 목록: 서버 = 계약 (fenceTok 포함) · 앱(backup.js)과 같음', { skip: APP_SECRET_KEYS.includes('fenceTok') ? false : '앱 쪽 backup.js 에 아직 fenceTok 없음 (앱 작업과 합친 뒤 확인)' }, () => {
  assert.deepEqual(L.SECRET_KEYS, APP_SECRET_KEYS);
});
test('키 목록: 서버 = 계약 (fenceTok 포함) · 이름만 봐도 빼는 칸', () => {
  assert.deepEqual(L.SECRET_KEYS, CONTRACT_KEYS);
  for (const k of [...CONTRACT_KEYS, 'relayIP']) assert.ok(L.STRIP_KEYS.has(k), k);
  assert.deepEqual(L.stripSecrets({ fenceTok: 'x', a: { fenceTok: 'y', b: 1 } }), { a: { b: 1 } });
  assert.ok(L.CRED_FIELDS.includes('fenceTok'), '가리기도');
});

test('Caddyfile: /srv 는 비밀번호 검사(@nokey) 뒤에만 · 127.0.0.1:8790 · /srv 떼고 전달 · 버전 올림', () => {
  const c = read('relay/Caddyfile');
  const nokey = c.indexOf('handle @nokey'), srv = c.indexOf('handle /srv/*');
  assert.ok(nokey > 0 && srv > 0);
  assert.ok(srv > nokey, '/srv 가 비밀번호 검사 뒤');
  assert.equal(c.indexOf(' /srv'), srv + 'handle'.length, '검사 전에 /srv 이야기 없음');
  assert.equal((c.match(/handle \/srv/g) || []).length, 2, '/srv/* 와 그 안의 /srv/stream');
  const block = c.slice(srv, c.indexOf('\n\t}\n', srv));
  const stream = block.slice(block.indexOf('handle /srv/stream'), block.indexOf('\n\t\t}\n', block.indexOf('handle /srv/stream')));
  assert.match(stream, /flush_interval -1/); assert.doesNotMatch(stream, /encode|request_body/);
  assert.match(stream, /header_up X-PT-Srv "\{file\.\{\$PT_TOKEN_FILE:\/etc\/pt-relay\/srv-token\}\}"/);
  assert.match(stream, /header_up -X-Relay-Key/);
  assert.doesNotMatch(c, /encode /, 'Caddy 압축 없음 (스트림이 모이지 않게)');
  assert.match(block, /uri strip_prefix \/srv/);
  assert.match(block, /reverse_proxy \{\$PT_RUNNER:127\.0\.0\.1:8790\}/);
  assert.match(block, /header >Access-Control-Allow-Origin "\{\$APP_ORIGIN\}"/);
  assert.match(block, /header_up -X-Relay-Key/);
  assert.match(block, /max_size 64KB/);
  assert.match(c, /handle \/version \{\n[^\n]*\n\t\trespond "srv-5.1" 200/);
  assert.match(c, /request>headers>X-Pt-Fence delete/);
  // 로그에 비밀번호가 안 남게 · 서버 프로그램 토큰 · /srv 가 꺼져 있을 때 짧은 답
  assert.match(c, /log default \{\n\t\tformat filter \{[\s\S]*?request>headers>X-Relay-Key delete/);
  assert.match(c, /request>headers>X-Pt-Srv delete/);
  assert.match(block, /header_up X-PT-Srv "\{file\.\{\$PT_TOKEN_FILE:\/etc\/pt-relay\/srv-token\}\}"/);
  assert.match(c, /request>headers>Authorization delete/); assert.match(c, /request>headers>X-Pt-Ord delete/);
  assert.match(c, /handle_errors \{[\s\S]*?orig_uri\.path\}\.startsWith\("\/srv\/"\)[\s\S]*?respond "srv down"/);
  // 나머지는 그대로
  assert.match(c, /handle \/v1\/\* \{/);
  assert.match(c, /@nokey not header X-Relay-Key "\{\$RELAY_KEY\}"/);
});

test('설치 스크립트 문법 (sh · dash · bash) · bash 전용 문법 없음 · 실행 권한', () => {
  for (const f of ['relay/srv-install.sh', 'relay/pt-keys', 'relay/pt-srv-status', 'relay/pt-fence', 'relay/pt-srv-stop', 'relay/pt-check']) {
    const p = path.join(ROOT, f);
    for (const sh of ['sh', 'dash', 'bash']) {
      const r = spawnSync(sh, ['-n', p]);
      if (r.error?.code === 'ENOENT') continue;
      assert.equal(r.status, 0, `${sh} -n ${f}: ${r.stderr}`);
    }
    const s = readFileSync(p, 'utf8').replace(/\ncat <<'JS'\n[\s\S]*?\nJS\n/, '\n'); // pt-check 의 node 글(따옴표 친 heredoc)은 셸이 아님
    assert.match(s, /^#!\/bin\/sh\n/, f);
    assert.doesNotMatch(s, /\[\[|function \w+|\bsource\b|<<<|\$\{[A-Za-z_]+\/\//, `${f} bash 전용 문법`);
    assert.ok(statSync(p).mode & 0o111, `${f} 실행 권한`);
  }
  const ins = read('relay/srv-install.sh');
  for (const m of [/MemoryMax=\$\{MEMMAX\}M/, /MemoryHigh=\$\{MEMHIGH\}M/, /MEMHIGH=\$\(\(\$\{RAM:-0\} \* 50 \/ 100\)\); \[ "\$MEMHIGH" -ge 700 \] \|\| MEMHIGH=700/, /MEMMAX=\$\(\(\$\{RAM:-0\} \* 70 \/ 100\)\); \[ "\$MEMMAX" -ge 850 \] \|\| MEMMAX=850/, /MemorySwapMax=1G/, /OOMScoreAdjust=300/, /OOMScoreAdjust=-900/, /cmp -s \/etc\/pt-srv\/srv-token \/etc\/pt-relay\/srv-token/, /OOMPolicy=continue/, /KillMode=mixed/, /ProtectSystem=strict/, /ReadWritePaths=\/var\/lib\/pt-srv \/var\/lib\/pt-fence\n/, /RestartSec=5\n/, /for f in runner\.mjs lib\.mjs mode\.mjs stream\.mjs mirror\.mjs synccore\.mjs package\.json;/, /RestrictAddressFamilies=/, /caddy validate --config \/opt\/pt-relay\/Caddyfile\.new/, /cmp -s \/opt\/pt-relay\/Caddyfile\.new/, /cp \/opt\/pt-relay\/Caddyfile\.old \/opt\/pt-relay\/Caddyfile\n\s+systemctl restart pt-relay/, /npm ci --omit=dev/, /크롬 켜지는지 시험/, /runuser -u pt-srv/, /Amazon Linux 2 에서는/, /-lt 700/, /grep -q "\$VER"/, /srv-token/, /Restart=always/, /After=network-online\.target pt-relay\.service/, /playwright install --with-deps chromium/, /\/var\/lib\/pt-srv/, /\/etc\/pt-srv/, /useradd --system[^\n]*pt-srv/, /swapon/, /systemctl restart pt-relay/, /\$SRC\/relay\/Caddyfile/, /\$SRC\/server\/\$f/, /sudo pt-keys/])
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
  const js = s.slice(s.indexOf("node -e '") + 9, s.indexOf("' && SAME=0"));
  assert.match(s, /"cmd":"keys"/, '켜져 있으면 끄지 않고 키만 다시 읽힘');
  assert.match(s, /printf 'X-PT-Srv: %s\\n' "\$TOK" \| curl [^\n]*-H @-/); // 🔁 v227 반복 검사 14: 토큰은 표준 입력으로
  const dir = mkdtempSync(path.join(tmpdir(), 'ptk-'));
  const F = path.join(dir, 'secrets.json'), TMP = F + '.tmp';
  writeFileSync(F, JSON.stringify({ bithumbKey: 'OLDKEY', bithumbSecret: 'OLDSEC', claudeKey: 'OLDCLAUDE' }));
  const out = execFileSync(process.execPath, ['-e', js], { env: { PT_F: F, PT_TMP: TMP, PT_BITHUMB_URL: 'http://127.0.0.1:1', PT_K_bithumbKey: ' NEWKEY ', PT_K_bithumbSecret: '', PT_K_tgToken: 'TGT', PT_K_tgChat: '', PT_K_relayKey: 'RK' } }).toString();
  const o = JSON.parse(readFileSync(TMP, 'utf8'));
  assert.deepEqual(o, { bithumbKey: 'NEWKEY', bithumbSecret: 'OLDSEC', claudeKey: 'OLDCLAUDE', tgToken: 'TGT', relayKey: 'RK' }, '빈 칸은 예전 값 유지');
  assert.equal(statSync(TMP).mode & 0o777, 0o600);
  for (const v of ['NEWKEY', 'OLDSEC', 'OLDCLAUDE', 'TGT']) assert.ok(!out.includes(v), '출력에 값 없음');
  const r = spawnSync(process.execPath, ['-e', js], { env: { PT_F: path.join(dir, 'none.json'), PT_TMP: path.join(dir, 'x.tmp'), PT_BITHUMB_URL: 'http://127.0.0.1:1' } });
  assert.equal(r.status, 2, '빗썸 키 없으면 실패');
  assert.ok(!existsSync(path.join(dir, 'x.tmp')));
  // 예전과 같으면 종료 코드 3 (서버를 건드리지 않음)
  writeFileSync(F, readFileSync(TMP));
  const same = spawnSync(process.execPath, ['-e', js], { env: { PT_F: F, PT_TMP: TMP, PT_BITHUMB_URL: 'http://127.0.0.1:1' } });
  assert.equal(same.status, 3);
});

test('설정 명령: 키·서버 주소는 버림 (깊은 곳도)', () => {
  const c = L.parseCmd(JSON.stringify({ cmd: 'settings', arg: { patch: { ...KEYS, relayIP: '1.2.3.4', mode: 'live', risk: { maxPos: 3, tgToken: 'x' }, list: [{ claudeKey: 'y', a: 1 }] } } }));
  assert.equal(c.cmd, 'settings');
  assert.deepEqual(c.arg.patch, { mode: 'live', risk: { maxPos: 3 }, list: [{ a: 1 }] });
  assert.deepEqual(L.parseCmd(JSON.stringify({ cmd: 'settings', settings: { maxPos: 2, bithumbKey: 'x' } })).arg, { patch: { maxPos: 2 } }, '예전 모양도');
  assert.deepEqual(L.parseCmd('{"cmd":"rm -rf"}'), { err: '모르는 명령' });
  assert.deepEqual(L.parseCmd('nope'), { err: 'JSON 아님' });
  assert.deepEqual(L.parseCmd('[1]'), { err: 'JSON 아님' });
  assert.deepEqual(L.parseCmd('{"cmd":"settings"}'), { err: '설정 없음' });
  assert.deepEqual(L.parseCmd('{"cmd":"pause","settings":{"bithumbKey":"x"}}'), { cmd: 'pause' });
  assert.deepEqual(L.parseCmd('{"cmd":"auto","on":false}'), { cmd: 'auto', arg: { on: false } });
  assert.deepEqual(L.parseCmd('{"cmd":"auto","on":"yes"}'), { cmd: 'auto' });
  assert.deepEqual(L.parseCmd({ cmd: 'auto', arg: { on: true, coins: ['KRW-XRP', 'bad', 'KRW-<x>'], maxBuys: 999, untilMs: 5, minConf: 70, sellAtEnd: true, evil: 1 }, cid: 'ab12-x1', dev: 'ph1' }), { cmd: 'auto', cid: 'ab12-x1', dev: 'ph1', arg: { on: true, coins: ['KRW-XRP'], maxBuys: 100, untilMs: 5, minConf: 70, sellAtEnd: true } });
  assert.deepEqual(L.parseCmd({ cmd: 'sell', arg: { m: 'KRW-XRP' } }).arg, { m: 'KRW-XRP' });
  assert.equal(L.parseCmd({ cmd: 'sell', arg: { m: '../x' } }).err, '코인 이름이 틀려요');
  assert.equal(L.parseCmd({ cmd: 'stop', cid: 'x'.repeat(41) }).err, 'cid 모양이 틀려요');
  assert.equal(L.parseCmd({ cmd: 'lease' }).err, '모르는 명령', 'v227 lease 명령 없음');
  assert.deepEqual(L.parseCmd({ cmd: 'adopt', arg: { positions: [{ market: 'KRW-A', qty: 1, bithumbKey: 'x' }] } }).arg, { positions: [{ market: 'KRW-A', qty: 1 }] });
  assert.equal(L.parseCmd({ cmd: 'adopt', arg: { positions: [{ market: 'nope' }] } }).err, '보유 모양이 틀려요');
  assert.deepEqual(L.parseCmd({ cmd: 'extsell', arg: { m: 'KRW-A', uuid: 'u-1', at: 5 } }).arg, { m: 'KRW-A', uuid: 'u-1', at: 5 });
  const p = L.stripSecrets(JSON.parse('{"__proto__":{"x":1},"a":1}'));
  assert.deepEqual(p, { a: 1 }); assert.equal({}.x, undefined);
});

// 가짜 페이지: page.evaluate(fn, arg) → 이 프로세스의 globalThis.ptSrv 로 fn 실행
const J = { 'content-type': 'application/json' };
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

  const c = await L.handle({ method: 'POST', path: '/cmd', body: JSON.stringify({ cmd: 'settings', settings: { bithumbKey: 'NEW', relayIP: '9.9.9.9', maxPos: 2 } }), headers: J }, ctx);
  assert.deepEqual(c.json, { ok: true, msg: 'ok settings' });
  assert.deepEqual(sent.at(-1), ['settings', { patch: { maxPos: 2 } }]);
  await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"pause"}', headers: J }, ctx);
  assert.deepEqual(sent.at(-1), ['pause', null]);
  const rl = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"reload"}', headers: J }, ctx);
  assert.equal(reloads, 1); assert.equal(rl.json.msg, '다시 켬');
  assert.equal((await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"x"}', headers: J }, ctx)).code, 400);
  for (const [method, p] of [['GET', '/'], ['GET', '/cmd'], ['POST', '/status'], ['DELETE', '/cmd'], ['GET', '/v1/accounts'], ['GET', '/status/../secrets']])
    assert.equal((await L.handle({ method, path: p, body: '', headers: J }, ctx)).code, 404, `${method} ${p}`);

  // 명령 오류 문구에 키 값이 섞여도 지움
  globalThis.ptSrv.cmd = async () => { throw new Error('bad ' + KEYS.bithumbKey); };
  const e = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"start"}', headers: J }, ctx);
  assert.equal(e.json.ok, false); assert.ok(!e.json.msg.includes(KEYS.bithumbKey));
  // 앱 준비 전
  delete globalThis.ptSrv;
  const n = await L.handle({ method: 'GET', path: '/status' }, ctx);
  assert.deepEqual(n.json, { ok: false, v: 'srv-5.1', up: 42, newVer: '', err: '앱 준비 중' });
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
  assert.deepEqual(L.decideWatch({ ...base, ready: false, loadedAt: now - 4 * M }), { reload: false, why: 'loading' }, '한두 번 답이 늦은 건 넘김');
  assert.deepEqual(L.decideWatch({ ...base, ready: false, loadedAt: now - 4 * M, fails: 3 }), { reload: true, why: 'noapp' }, '세 번 연속이면 다시');
  assert.equal(L.decideWatch({ ...base, ready: false, loadedAt: now - 4 * M, fails: 3, noapps: 1 }).reload, false, '되풀이되면 점점 늦게 (6분)');
  assert.equal(L.decideWatch({ ...base, ready: false, loadedAt: now - 7 * M, fails: 3, noapps: 1 }).reload, true);
  assert.equal(L.decideWatch({ ...base, ready: false, loadedAt: now - 29 * M, fails: 9, noapps: 9 }).reload, false, '최대 30분');
  assert.equal(L.decideWatch({ ...base, ready: false, loadedAt: now - 31 * M, fails: 9, noapps: 9 }).reload, true);
});

test('업데이트 판단: 알아서 안 바꿈 · 대표님이 누를 때 새 버전이면', () => {
  assert.deepEqual(L.decideUpdate({ curV: 'pt-v226', newV: 'pt-v227' }), { reload: true, why: 'update' });
  assert.equal(L.decideUpdate({ curV: 'pt-v226', newV: 'pt-v226' }).reload, false);
  assert.equal(L.decideUpdate({ curV: 'pt-v226', newV: '' }).reload, false, 'sw.js 못 읽음');
  assert.equal(L.decideUpdate({ curV: '', newV: 'pt-v227' }).reload, false);
  const r = read('server/runner.mjs');
  assert.doesNotMatch(r, /setInterval\(update/, '10분마다 알아서 바꾸지 않음');
  assert.match(r, /function loopNew\(\)/);
});

test('☁️ v228 명령: 서버 모드 꺼짐이면 근무·오토·풀기·지금 분석·팔기·맡기기 거절 (앱까지 안 감) · 끄기·멈춤·설정은 됨 · 전환 중엔 사기 시작 거절', async () => {
  const w = makeWorld();
  const sent = () => w.app.calls.filter(c => c[0] === 'cmd').map(c => c[1]);
  for (const b of [{ cmd: 'start' }, { cmd: 'auto', arg: { on: true } }, { cmd: 'resume' }, { cmd: 'analyze' }, { cmd: 'sell', arg: { m: 'KRW-XRP' } }, { cmd: 'adopt', arg: { positions: [{ market: 'KRW-A' }] } }, { cmd: 'extsell', arg: { m: 'KRW-A' } }]) {
    const r = await w.call('POST', '/cmd', b);
    assert.equal(r.ok, false, b.cmd); assert.equal(r.why, 'mode'); assert.match(r.msg, /서버 모드가 꺼져/);
  }
  assert.deepEqual(sent(), [], '앱까지 안 감');
  for (const b of [{ cmd: 'stop' }, { cmd: 'pause' }, { cmd: 'auto', arg: { on: false } }, { cmd: 'settings', arg: { patch: { a: 1 } } }]) assert.equal((await w.call('POST', '/cmd', b)).ok, true, b.cmd);
  await w.ctl.prep({ dir: 'on', sid: SID });
  await w.phoneOn(SID, { state: JSON.stringify({ positions: [] }), run: '{"run":true}', settings: '{}' });
  assert.equal((await w.call('POST', '/cmd', { cmd: 'start' })).ok, true);
  w.ctl.m.phase = 'flatten'; // 끄는 중 (전부 팔기)
  const busy = await w.call('POST', '/cmd', { cmd: 'resume' });
  assert.equal(busy.why, 'busy', '끄는 중엔 사기 시작 거절');
  assert.equal((await w.call('POST', '/cmd', { cmd: 'sell', arg: { m: 'KRW-A' } })).why, undefined, '팔기는 됨');
});

test('제어 API 지키기: 토큰 · JSON 만 · keys 는 서버 안에서만 (Caddy 거친 요청은 거절)', async () => {
  const page = fakePage({ status: () => ({ ok: true }), idle: () => true, cmd: async () => ({ ok: true }), secrets: () => {} });
  let keys = 0;
  const ctx = { bridge: L.makeBridge(() => page), up: () => 1, reload: async () => '', keys: async () => { keys++; return '키 다시 읽음'; }, token: 'T'.repeat(32) };
  assert.equal((await L.handle({ method: 'GET', path: '/status', headers: {} }, ctx)).code, 403, '토큰 없음');
  assert.equal((await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': 'x' } }, ctx)).code, 403, '토큰 틀림');
  const ok = { 'x-pt-srv': 'T'.repeat(32) };
  assert.equal((await L.handle({ method: 'GET', path: '/status', headers: ok }, ctx)).code, 200);
  assert.equal((await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"stop"}', headers: { ...ok, 'content-type': 'text/plain' } }, ctx)).code, 415, 'JSON 아니면 거절');
  assert.equal((await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"stop"}', headers: { ...ok, ...J } }, ctx)).code, 200);
  const viaCaddy = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"keys"}', headers: { ...ok, ...J, 'x-forwarded-for': '1.2.3.4', via: '1.1 Caddy' } }, ctx);
  assert.equal(viaCaddy.code, 403); assert.equal(keys, 0);
  const local = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"keys"}', headers: { ...ok, ...J } }, ctx);
  assert.equal(local.json.msg, '키 다시 읽음'); assert.equal(keys, 1);
  assert.ok(!L.CMDS.has('keys') && L.LOCAL_CMDS.has('keys'));
  delete globalThis.ptSrv;
});

test('다시 열기 전에 새 매수 막기(drain): 한가해질 때까지 · 안 되면 false', async () => {
  const sent = []; let idle = false;
  const page = fakePage({ status: () => ({}), idle: () => idle, cmd: async n => { sent.push(n); return { ok: true }; }, secrets: () => {} });
  const b = L.makeBridge(() => page);
  const sleep = async () => { idle = true; };
  assert.equal(await b.drain(10, 5, sleep), true); assert.deepEqual(sent, ['exitOnly']);
  idle = false;
  assert.equal(await b.drain(10, 5, async () => {}), false);
  await b.undrain(); assert.equal(sent.at(-1), 'undrain');
  delete globalThis.ptSrv;
});

test('runner: 페이지 열고 닫기는 한 번에 하나 · 남은 페이지 다 닫음 · 감시는 겹치지 않음 · 끌 때 기다림', () => {
  const r = read('server/runner.mjs');
  assert.match(r, /function exclusive\(fn\)/);
  assert.match(r, /for \(const p of ctx\.pages\(\)\) await p\.close\(\)/);
  assert.doesNotMatch(r, /setInterval/, 'setInterval 없음 (겹침)');
  assert.match(r, /function loopWatch\(\) \{ if \(!stopping\) watch\(\)\.finally\(\(\) => setTimeout\(loopWatch/);
  // openPage 는 exclusive 안에서만
  for (const m of r.matchAll(/openPage\(/g)) { const before = r.slice(Math.max(0, m.index - 40), m.index); if (/async function $/.test(before)) continue; assert.match(before, /exclusive\(\(\) => (\(d\.why === 'crash' \? )?$|drainAndOpen[\s\S]*$|await $/, before); }
  assert.match(r, /bridge\.drain\(12e3\)/, '끌 때 주문 끝나길 기다림');
  const stop = r.slice(r.indexOf('const stop = async'));
  assert.ok(stop.indexOf("hub.close('stop')") < stop.indexOf('bridge.drain(12e3)'), '스트림에 bye 먼저');
  assert.ok(stop.indexOf('bridge.drain(12e3)') < stop.indexOf('durable()') && stop.indexOf('durable()') < stop.indexOf('ctx.close()'), '주문 끝 → 사본 → 크롬 닫기');
  assert.match(stop, /서버가 꺼져요 · 보유 0개 · 다시 켜지면 이어서 해요/); assert.match(stop, /보유 \$\{pos\}개 · 다시 켜질 때까지 손절·목표를 아무도 안 봐요/); // 🔧 3회차: 드레인 뒤에 셈
  assert.doesNotMatch(stop, /dropFlag|unlink/, '끌 때 비트는 그대로 (다시 켜지면 이어서)');
  assert.ok(r.indexOf('srv.close()') > r.indexOf('ctx.close()'));
  assert.match(r, /handleSIGTERM: false/, 'Playwright 가 먼저 크롬을 닫지 않게');
  assert.doesNotMatch(r, /removeAllListeners/, 'Playwright 닫힘 대기를 지우지 않게');
  assert.match(r, /readSecrets\(\); \/\/ 처음 켤 때/, '처음부터 로그 가림');
  assert.match(r, /bridge\.secrets\(\{ relayIP: ip \}\)/, 'IP 바뀌면 앱에도');
});

test('runner: 127.0.0.1 만 · 키 파일 600 경로 · 가벼운 크롬 옵션 · 서버 표시 · 로그에 키 안 씀 · 모델 이름 없음', () => {
  const r = read('server/runner.mjs');
  assert.match(r, /listen\(PORT, '127\.0\.0\.1'/);
  assert.equal(L.PORT, 8790);
  assert.match(r, /\/etc\/pt-srv\/secrets\.json/);
  assert.match(r, /\/var\/lib\/pt-srv\/profile/);
  for (const a of ['--disable-gpu', '--disable-dev-shm-usage', '--disable-crash-reporter', '--disable-breakpad']) assert.ok(r.includes(a), a);
  assert.ok(!r.includes('max-old-space-size'), '재 보지 않은 메모리 제한 없음');
  assert.match(r, /localStorage\.setItem\('pt\.srvHost', '1'\)/);
  assert.match(r, /localStorage\.setItem\('pt\.o3d', 'off'\)/);
  assert.doesNotMatch(r, /console\.(log|error)\([^)]*(secret|readSecrets|JSON\.stringify\(s\))/i);
  assert.match(r, /const log = s => console\.log\(redactValues\(s, values\)/);
  for (const f of ['server/runner.mjs', 'server/lib.mjs', 'server/mode.mjs', 'server/stream.mjs', 'server/mirror.mjs', 'server/synccore.mjs', 'relay/srv-install.sh', 'relay/pt-keys', 'relay/Caddyfile', 'server/README.md'])
    assert.doesNotMatch(read(f), /claude-(opus|sonnet|haiku)|gpt-\d/i, f);
  const pkg = JSON.parse(read('server/package.json'));
  assert.deepEqual(Object.keys(pkg.dependencies), ['playwright']);
  assert.match(pkg.dependencies.playwright, /^\d+\.\d+\.\d+$/, '정확한 버전');
  const lock = JSON.parse(read('server/package-lock.json'));
  assert.equal(lock.packages['node_modules/playwright'].version, pkg.dependencies.playwright);
  // 세 파일 버전 표시가 같아야 설치됨
  assert.equal(pkg.ptSrvVer, L.SRV_VER);
  for (const f of ['server/runner.mjs', 'server/lib.mjs', 'server/mode.mjs', 'server/stream.mjs', 'server/mirror.mjs', 'server/synccore.mjs']) assert.ok(read(f).includes('pt-srv-ver: ' + L.SRV_VER), f);
  assert.equal(L.SRV_VER, 'srv-5.1');
  assert.ok(!existsSync(path.join(ROOT, 'server/lease.mjs')), 'v227 임대 코드 없음');
  assert.match(read('relay/srv-install.sh'), new RegExp('VER=' + L.SRV_VER));
  assert.match(read('relay/Caddyfile'), new RegExp('respond "' + L.SRV_VER + '"'));
});

test('GitHub Pages: 워크플로 없이 저장소 전체를 올림 (.nojekyll) → server/ · relay/ 도 받을 수 있음', () => {
  assert.ok(existsSync(path.join(ROOT, '.nojekyll')));
  assert.ok(!existsSync(path.join(ROOT, '.github/workflows')), '배포 워크플로가 생기면 server/ relay/ 포함 확인');
});

test('☁️ v228 runner: 사본·모드를 먼저 · 제어 API 를 크롬보다 먼저 · 크롬이 꺼져도 프로그램은 안 끔 · 임대·넘겨받기 없음 · __ptEmit 는 goto 전', () => {
  const r = read('server/runner.mjs');
  const main = r.slice(r.indexOf('async function main()'));
  const iBoot = main.indexOf('ctl.boot()'), iLoad = main.indexOf('mirror.load()'), iServe = main.indexOf('serve(token)'), iLaunch = main.indexOf('await launch()');
  assert.ok(iLoad > 0 && iLoad < iBoot && iBoot < iServe && iServe < iLaunch, '사본 → 모드 → 듣기 → 크롬');
  const onClose = r.slice(r.indexOf('function onClose()'), r.indexOf('async function main()'));
  assert.doesNotMatch(onClose, /process\.exit/); assert.match(onClose, /setTimeout\(launch/);
  const launch = r.slice(r.indexOf('async function launch()'), r.indexOf('function onClose()'));
  assert.doesNotMatch(launch, /process\.exit/);
  assert.ok(launch.indexOf("exposeFunction('__ptEmit'") > 0 && launch.indexOf("exposeFunction('__ptEmit'") < launch.indexOf("openPage('시작')"), '__ptEmit 은 페이지를 열기 전');
  assert.doesNotMatch(r, /takeover|handback|syncTake|fenceIntents|leaseAt|loopLease|pt\.srvLease/i, 'v227 넘겨받기 없음 (예전 lease.json 은 한 번 읽고 지움)');
  assert.match(r, /const flat = ctl\.m\.phase === 'flatten';\n\s*if \(\(ctl\.m\.phase !== 'idle' && !flat\) \|\| \(ctl\.qBusy && !flat\)\) return;/, '켜기 전환 중엔 감시가 다시 열지 않음 · 🔧 1회차: 끄기(전부 팔기) 중에는 감시를 계속');
  assert.match(r, /if \(flatRun\) ctl\.stopFlat\('page'\);[^\n]*\n\s*await exclusive\(\(\) => \(d\.why === 'crash'/, '🔧 1회차: 끄기 중 페이지를 다시 열어야 하면 끄기부터 멈춤');
  assert.match(r, /pageOk: \(\) => pageAlive\(\)/);
  const after = r.slice(r.indexOf('async function afterOpen()'), r.indexOf('// exclusive 안에서만 부름'));
  assert.ok(after.indexOf('ctl.shouldTrade()') > 0 && after.indexOf('restoreIfOlder()') < after.indexOf('bridge.start(run)'), '켜짐: 되살리기 → 근무');
  assert.match(after, /bridge\.park\(\)/, '꺼짐: 쉼');
  assert.match(after, /proto !== 2/, '예전 앱은 매매 안 함');
  assert.match(r, /if \(!ctl\.shouldTrade\(\) \|\| !pageAlive\(\)\) return false; \/\/ 꺼짐이면 사본 안 씀/);
  assert.match(r, /await hub\.attach\(req, res, r\.stream\)/);
  assert.match(r, /srv\.requestTimeout = 0/, '스트림이 2분 30초에 끊기지 않게');
  assert.match(read('server/README.md'), /sudo pt-fence off --force/);
});
