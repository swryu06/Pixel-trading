// 🔑 v228 토스 키 칸 · 토스 경로(조회만)
//  pt-keys 토스 칸 (숨김 입력 · 골라서 · '-' 로 지움 · 빗썸 키는 그대로) · 서버는 메모리에만 (앱·백업·상태에 값 없음 · 상태는 참/거짓만)
//  전달 서버 /toss/* (진짜 Caddy · PT_CADDY 있을 때): GET 만 · 비밀번호 · 앱 주소만 · Authorization 버림 · 경로 조각만 · 3xx 막음
//  설치 보관(srv_rescue): 거울의 교훈·결과·AI 비용도 · 토스 키 값이 섞인 기록은 뺌
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const T1 = 'TOSSAPPKEY_fake_1234', T2 = 'TOSSSECRET_fake_5678';

test('pt-keys 토스 칸: 빗썸 칸 뒤 · 숨김 입력(ask = stty -echo) · 값은 환경 변수로만 · 지우는 법이 칸 글에', () => {
  const s = read('relay/pt-keys');
  const ask = between(s, 'ask() {', '\n}');
  assert.match(ask, /stty -echo <\/dev\/tty/);
  const i5 = s.indexOf('ask "5/5 텔레그램 채팅 ID'), i1 = s.indexOf('ask "토스 키 1 (앱 키 / Client ID'), i2 = s.indexOf('ask "토스 키 2 (시크릿');
  assert.ok(i5 > 0 && i1 > i5 && i2 > i1, '빗썸·Claude·텔레그램 5칸 뒤');
  assert.match(s, /ask "토스 키 1 \(앱 키 \/ Client ID · 그대로면 Enter · 토스 키를 지우려면 -\)"; PT_K_toss1=\$ANS/);
  assert.match(s, /ask "토스 키 2 \(시크릿 · 그대로면 Enter\)"; PT_K_toss2=\$ANS/);
  assert.match(s, /export [^\n]*PT_K_toss1 PT_K_toss2/); assert.match(s, /unset [^\n]*PT_K_toss1 PT_K_toss2/);
  assert.doesNotMatch(s, /(echo|printf)[^\n]*\$PT_K_toss/, '값을 화면에 안 씀');
  assert.doesNotMatch(s, /node -e[^\n]*\$PT_K/, '명령줄에 값 없음');
  // 빗썸 칸 번호·안내는 그대로
  for (const l of ['ask "1/5 빗썸 Access Key (다시 할 땐 그대로면 Enter)";  PT_K_bithumbKey=$ANS', 'ask "2/5 빗썸 Secret Key (다시 할 땐 그대로면 Enter)";  PT_K_bithumbSecret=$ANS']) assert.ok(s.includes(l), l);
});

function runKeys(old, env) {
  const js = between(read('relay/pt-keys'), 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'tsk-')), F = path.join(D, 'secrets.json'), TMP = path.join(D, 'tmp');
  if (old) writeFileSync(F, JSON.stringify(old));
  const r = spawnSync(process.execPath, ['-e', js], { env: { PATH: process.env.PATH, PT_F: F, PT_TMP: TMP, PT_BITHUMB_URL: 'http://127.0.0.1:1', PT_FLAG: path.join(D, 'none'), ...env } });
  let o = null; try { o = JSON.parse(readFileSync(TMP, 'utf8')); } catch {}
  return { status: r.status, out: String(r.stdout) + String(r.stderr), o, mode: o ? statSync(TMP).mode & 0o777 : 0 };
}
const OLD = { bithumbKey: 'FAKEBK_123456789', bithumbSecret: 'FAKEBS_987654321', claudeKey: 'FAKECL_55555555', tgToken: '123456789:' + 'a'.repeat(32), tgChat: '12345' };

test('pt-keys 토스: 넣기 → toss:{k1,k2} (빗썸·Claude·텔레그램은 그대로) · Enter 면 그대로 · - 면 지움 · 값은 화면에 없음', () => {
  let r = runKeys(OLD, { PT_K_toss1: ` ${T1} `, PT_K_toss2: T2 });
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(r.o, { ...OLD, toss: { k1: T1, k2: T2 } });
  assert.equal(r.mode, 0o600);
  assert.match(r.out, /\n토스 키: 있음\n/);
  for (const v of [T1, T2, 'FAKE', 'TOSS']) assert.ok(!r.out.includes(v), v);
  // 다시 Enter 만 → 예전과 같음 (3) · 토스 그대로
  const kept = { ...OLD, toss: { k1: T1, k2: T2 } };
  r = runKeys(kept, {});
  assert.equal(r.status, 3, r.out); assert.deepEqual(r.o, kept); assert.match(r.out, /토스 키: 있음/);
  // 한 칸만 바꿈 → 나머지는 예전 값
  r = runKeys(kept, { PT_K_toss2: 'NEWSECRET_fake_000' });
  assert.equal(r.status, 0); assert.deepEqual(r.o.toss, { k1: T1, k2: 'NEWSECRET_fake_000' });
  // '-' → 토스만 지움 (빗썸 키 그대로)
  r = runKeys(kept, { PT_K_toss1: '-' });
  assert.equal(r.status, 0, r.out); assert.deepEqual(r.o, OLD); assert.match(r.out, /🗑 토스 키를 지웠어요/); assert.match(r.out, /토스 키: 없음/);
  // 처음인데 한 칸만 → 저장 안 함 (안내)
  r = runKeys(OLD, { PT_K_toss1: T1 });
  assert.equal(r.status, 3); assert.ok(!('toss' in r.o)); assert.match(r.out, /두 칸\(앱 키 · 시크릿\)이 다 있어야/); assert.ok(!r.out.includes(T1));
  // 빈칸·한글이 섞이면 저장 안 함 · 예전 토스 키 그대로
  r = runKeys(kept, { PT_K_toss1: '토스 키 abc', PT_K_toss2: T2 });
  assert.deepEqual(r.o.toss, { k1: T1, k2: T2 }); assert.match(r.out, /토스 키 모양이 이상해요/);
  // 토스 칸을 안 쓰면 예전과 똑같은 파일 (빗썸 길 그대로)
  r = runKeys({ bithumbKey: 'OLDKEY', bithumbSecret: 'OLDSEC' }, { PT_K_bithumbKey: 'NEWKEY' });
  assert.deepEqual(r.o, { bithumbKey: 'NEWKEY', bithumbSecret: 'OLDSEC' }); assert.match(r.out, /토스 키: 없음/);
  // 토스만 있고 빗썸 키 없으면 예전처럼 실패 (2)
  r = runKeys(null, { PT_K_toss1: T1, PT_K_toss2: T2 });
  assert.equal(r.status, 2); assert.equal(r.o, null);
});

test('서버: 토스 키는 runner 메모리에만 (앱에 넘기는 키 묶음에서 뗌) · 로그 가리기 · 상태는 참/거짓만', async () => {
  const rn = read('server/runner.mjs');
  const rs = between(rn, 'function readSecrets() {', '\n}\n');
  assert.match(rs, /const tk = tossOf\(o\.toss\); delete o\.toss; tossKeys = tk;/);
  assert.ok(rs.indexOf('delete o.toss') < rs.indexOf('lastSecrets = o'), '앱에 가는 o 에서 먼저 뗌');
  assert.match(rs, /values = \[\.\.\.secretValues\(o\), \.\.\.tv\]/); assert.match(rs, /masks = \[\.\.\.maskValues\(o\), \.\.\.tv\]/);
  assert.match(rn, /tossKeys = null; const ip/, '키 파일 없음이면 잊음');
  assert.match(rn, /toss: \(\) => !!tossKeys,/);
  assert.doesNotMatch(rn, /tossinvest|fetch\([^)]*toss/i, '아직 토스에 요청 안 함');
  // 앱(크롬)은 SECRET_KEYS 칸만 받음 · toss 는 그 목록에 없음 · 폰 설정으로도 못 넣음
  assert.ok(!L.SECRET_KEYS.includes('toss')); assert.ok(L.STRIP_KEYS.has('toss'));
  assert.deepEqual(L.stripSecrets({ toss: { k1: 'x' }, a: 1 }), { a: 1 });
  assert.match(read('app/js/srvhost.js'), /for \(const k of SECRET_KEYS\) \{\n\s+if \(typeof obj\[k\] !== 'string'/);
  // 상태: 참/거짓만
  const bridge = { status: async () => ({ ok: true, positions: [] }) };
  for (const v of [true, false]) {
    const r = await L.handle({ method: 'GET', path: '/status' }, { bridge, values: [T1, T2], toss: () => v ? { k1: T1, k2: T2 } : null });
    assert.equal(r.json.toss, v); assert.ok(!JSON.stringify(r.json).includes('TOSS'));
  }
  const r0 = await L.handle({ method: 'GET', path: '/status' }, { bridge, values: [] });
  assert.ok(!('toss' in r0.json), '예전 runner 는 칸 없음');
});

test('pt-srv-status: 토스 키: 있음/없음 (값·길이 없음)', () => {
  const s = read('relay/pt-srv-status');
  const js = between(s, "printf '%s' \"$J\" | node -e '", "'\nfi\n");
  for (const [v, want] of [[true, /\n토스 키: 있음\n/], [false, /\n토스 키: 없음\n/]]) {
    const r = spawnSync(process.execPath, ['-e', js], { input: JSON.stringify({ ok: true, v: 'srv-5.1', tg: true, toss: v, positions: [] }) });
    assert.match('\n' + String(r.stdout), want, String(r.stderr));
  }
  const r = spawnSync(process.execPath, ['-e', js], { input: JSON.stringify({ ok: false, err: '앱 준비 중' }) });
  assert.doesNotMatch(String(r.stdout), /토스/, '예전 서버 프로그램(칸 없음)이면 안 보임');
});

test('pt-check: 토스 키 값도 새는 곳 찾기에', () => {
  const s = read('relay/pt-check');
  assert.match(s, /strong\.push\(\[v, "toss"\]\)/); assert.match(s, /toss: "토스 키"/);
});

test('설치 보관(srv_rescue): 서버 앱이 답이 없어도 거울의 거래 일지·교훈·결과·AI 비용 · 토스 키 값이 섞인 것은 뺌', async () => {
  const sh = read('relay/srv-install.sh');
  const js = sh.slice(sh.indexOf("<<'PTRESCUE'\n") + 13, sh.indexOf('\nPTRESCUE\n'));
  const D = mkdtempSync(path.join(tmpdir(), 'tskr-')), lib = path.join(D, 'lib'), out = path.join(D, 'out');
  mkdirSync(path.join(lib, 'mirror', 'v'), { recursive: true }); mkdirSync(out);
  writeFileSync(path.join(D, 'tok'), 't'.repeat(24));
  writeFileSync(path.join(D, 'sec.json'), JSON.stringify({ bithumbKey: 'SECRETKEY-12345678', toss: { k1: T1, k2: T2 } }));
  writeFileSync(path.join(lib, 'mirror', 'meta.json'), JSON.stringify({ keys: { journal: { file: 'journal.3.json' }, lessons: { file: 'lessons.2.json' }, outcomes: { file: 'outcomes.1.json' }, aicost: { file: '../x' } } }));
  writeFileSync(path.join(lib, 'mirror', 'v', 'journal.3.json'), '[{"id":"j1"}]');
  writeFileSync(path.join(lib, 'mirror', 'v', 'lessons.2.json'), '[{"t":"l1"}]');
  writeFileSync(path.join(lib, 'mirror', 'v', 'outcomes.1.json'), '[{"o":"o1"}]');
  const f = path.join(D, 'rescue.js'); writeFileSync(f, js);
  // 서버 앱 없음 (연결 거절)
  const run = () => new Promise(ok => { const c = spawn(process.execPath, [f], { env: { PATH: process.env.PATH, PT_URL: 'http://127.0.0.1:1', PT_OUT: out, PT_LIB: lib, PT_TOKF: path.join(D, 'tok'), PT_FTOKF: path.join(D, 'none'), PT_SEC: path.join(D, 'sec.json') } }); let so = ''; c.stdout.on('data', d => { so += d; }); c.on('close', code => ok({ code, so })); });
  let r = await run();
  assert.equal(r.code, 0, r.so);
  assert.deepEqual(readdirSync(out), ['mirror.json']);
  const m = JSON.parse(readFileSync(path.join(out, 'mirror.json'), 'utf8'));
  assert.deepEqual(Object.keys(m.data).sort(), ['journal', 'lessons', 'outcomes']);
  // 토스 키 값이 섞이면 뺌
  writeFileSync(path.join(lib, 'mirror', 'v', 'lessons.2.json'), `[{"t":"${T2}"}]`);
  const out2 = path.join(D, 'out2'); mkdirSync(out2);
  r = await new Promise(ok => { const c = spawn(process.execPath, [f], { env: { PATH: process.env.PATH, PT_URL: 'http://127.0.0.1:1', PT_OUT: out2, PT_LIB: lib, PT_TOKF: path.join(D, 'tok'), PT_FTOKF: path.join(D, 'none'), PT_SEC: path.join(D, 'sec.json') } }); let so = ''; c.stdout.on('data', d => { so += d; }); c.on('close', code => ok({ code, so })); });
  assert.deepEqual(readdirSync(out2), []); assert.match(r.so, /키 값이 섞여 뺐어요/); assert.ok(!r.so.includes(T2));
  const run2 = (o, sec) => new Promise(ok => { const c = spawn(process.execPath, [f], { env: { PATH: process.env.PATH, PT_URL: 'http://127.0.0.1:1', PT_OUT: o, PT_LIB: lib, PT_TOKF: path.join(D, 'tok'), PT_FTOKF: path.join(D, 'none'), PT_SEC: sec } }); let so = ''; c.stdout.on('data', d => { so += d; }); c.on('close', code => ok({ code, so })); });
  // 따옴표가 든 토스 시크릿은 JSON 안에서 \" 로 바뀌어도 찾음
  const Q = 'TOSS"SECRET\\fake_99', sq = path.join(D, 'secq.json'); writeFileSync(sq, JSON.stringify({ bithumbKey: 'SECRETKEY-12345678', toss: { k1: T1, k2: Q } }));
  writeFileSync(path.join(lib, 'mirror', 'v', 'lessons.2.json'), JSON.stringify([{ t: Q }]));
  const out3 = path.join(D, 'out3'); mkdirSync(out3); r = await run2(out3, sq);
  assert.deepEqual(readdirSync(out3), []); assert.match(r.so, /키 값이 섞여 뺐어요/);
  // 빈 기록뿐이면 (새로 깐 빈 서버) 보관본을 안 만듦 → '마지막 2개' 에서 예전 진짜 보관본을 밀어내지 않음 · 지운 칸(del)은 안 가져감
  writeFileSync(path.join(lib, 'mirror', 'meta.json'), JSON.stringify({ keys: { journal: { file: 'journal.3.json' }, lessons: { file: 'lessons.2.json' }, outcomes: { file: 'outcomes.1.json', del: 1 } } }));
  writeFileSync(path.join(lib, 'mirror', 'v', 'journal.3.json'), '[]'); writeFileSync(path.join(lib, 'mirror', 'v', 'lessons.2.json'), ' {} ');
  const out4 = path.join(D, 'out4'); mkdirSync(out4); r = await run2(out4, path.join(D, 'sec.json'));
  assert.equal(r.code, 0); assert.deepEqual(readdirSync(out4), []);
});

test('주식팀 카드: 서버 상태의 토스 키 참/거짓 → 서버에 있음 / 아직 없음', async () => {
  const K = await import('../../app/js/stockseats.js');
  const now = Date.UTC(2026, 11, 28, 3);
  const on = K.stkSheetHtml('STK_CODE', now, undefined, true), off = K.stkSheetHtml('STK_CODE', now, undefined, false), no = K.stkSheetHtml('STK_CODE', now);
  assert.ok(on.includes('🔑 토스 키: 서버에 있음')); assert.ok(on.includes('모의 준비 중 · 토스 키 서버에 있음 · 거래 안 함'));
  for (const h of [off, no]) { assert.ok(h.includes('🔑 토스 키: 아직 없음')); assert.ok(h.includes('모의 준비 중 · 토스 키 아직 없음 · 거래 안 함')); }
  const V = await import('../../app/js/srvview.js');
  const cfg = { relayIP: '1.2.3.4', relayKey: 'RK' };
  const fx = j => async (u, o) => { assert.match(u, /\/srv\/status$/); assert.equal(o.headers['x-relay-key'], 'RK'); return { ok: true, json: async () => j }; };
  assert.equal(await V.srvToss(cfg, { fetchImpl: fx({ ok: false, toss: true }) }), true);
  assert.equal(await V.srvToss(cfg, { fetchImpl: fx({ ok: true, toss: false }) }), false);
  assert.equal(await V.srvToss(cfg, { fetchImpl: fx({ ok: true }) }), null);
  assert.equal(await V.srvToss({}, { fetchImpl: fx({ toss: true }) }), null);
  assert.equal(await V.srvToss(cfg, { fetchImpl: async () => { throw new Error('x'); } }), null);
  const main = read('app/js/main.js');
  assert.match(main, /card\.innerHTML = stkSheetHtml\(k, Date\.now\(\), esc, v(?:, mk)?\)/); // 📈 v228.172 mk: 모의 매매 줄
  assert.match(main, /srvToss\(engine\.cfg\)/);
});

const CADDY = process.env.PT_CADDY || '';
const KEY = 'cafe0123456789abcdef0123', APP = 'https://app.example';
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const freePort = async () => { const s = http.createServer(); const p = await listen(s); await new Promise(r => s.close(r)); return p; };

test('🔒 /toss/* (진짜 Caddy): GET 만 · 비밀번호 · 앱 주소만 · Authorization 버림 · 경로 조각만 · 3xx 막음', { skip: !CADDY && 'PT_CADDY 없음', timeout: 60e3 }, async () => {
  const seen = [];
  let redir = false;
  const up = http.createServer((q, r) => {
    seen.push({ url: q.url, method: q.method, h: q.headers });
    if (redir) { r.writeHead(302, { location: 'http://evil.example/steal' }); return r.end(); }
    r.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'track=1', 'access-control-allow-origin': '*' });
    r.end('{"ok":1}');
  });
  const upPort = await listen(up), port = await freePort();
  const home = path.join(process.env.TMPDIR || '/tmp', 'pt-tsk-caddy-' + process.pid);
  const caddy = spawn(CADDY, ['run', '--config', path.join(ROOT, 'relay/Caddyfile'), '--adapter', 'caddyfile'], {
    env: { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${port}`, RELAY_KEY: KEY, APP_ORIGIN: APP, UPSTREAM: `http://127.0.0.1:${upPort}`, TOSS_API: `http://127.0.0.1:${upPort}` },
    stdio: 'ignore',
  });
  try {
    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + '/health'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const H = { 'x-relay-key': KEY, origin: APP, authorization: 'Bearer phone-should-not-send', cookie: 'sid=1', referer: 'https://app.example/x', 'x-pt-fence': 'f', 'x-forwarded-for': '1.2.3.4' };
    // 비밀번호 없음 → 403 (다른 경로와 같은 코드) · 토스까지 안 감
    let r = await fetch(base + '/toss/api/v1/quotes', { headers: { origin: APP } });
    assert.equal(r.status, 403); assert.equal(seen.length, 0);
    // GET → 전달 (앞의 /toss 만 뗌 · 쿼리 그대로)
    r = await fetch(base + '/toss/api/v1/stock-prices?codes=AAPL', { headers: H });
    assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), APP); assert.equal(r.headers.get('set-cookie'), null);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, '/api/v1/stock-prices?codes=AAPL'); assert.equal(seen[0].method, 'GET');
    for (const h of ['authorization', 'x-relay-key', 'cookie', 'referer', 'origin', 'x-pt-fence', 'x-forwarded-for']) assert.equal(seen[0].h[h], undefined, h);
    // Origin 없는 요청(서버 프로그램) 은 됨
    r = await fetch(base + '/toss/api/v1/x', { headers: { 'x-relay-key': KEY } }); assert.equal(r.status, 200);
    const n0 = seen.length;
    // POST·PUT·DELETE·PATCH → 405 (주문·이체·출금 없음)
    for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) { r = await fetch(base + '/toss/api/v1/orders', { method: m, headers: H, body: m === 'DELETE' ? undefined : '{}' }); assert.equal(r.status, 405, m); }
    // 다른 Origin → 403
    r = await fetch(base + '/toss/api/v1/x', { headers: { ...H, origin: 'https://evil.example' } }); assert.equal(r.status, 403);
    // 경로: 점·이상한 글자·빈 경로 → 400
    for (const p of ['/toss/', '/toss/a.b', '/toss/a@b', '/toss/a/b/c/d/e/f/g/h/i']) { r = await fetch(base + p, { headers: H }); assert.equal(r.status, 400, p); }
    // 날것 경로 (fetch 가 .. 를 미리 줄이지 않게) · Caddy 가 줄여도 /toss 밖으로는 못 감
    const raw = p => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, headers: { 'x-relay-key': KEY } }, res => { res.resume(); ok(res.statusCode); }); q.on('error', no); q.end(); });
    for (const p of ['/toss/a/../b.c', '/toss/a%2E%2E/b', '/toss/..%2F..%2Fadmin', '/toss/%2e%2e']) assert.ok([400, 404].includes(await raw(p)), p);
    r = await fetch(base + '/tossx', { headers: H }); assert.equal(r.status, 404);
    assert.equal(seen.length, n0, '막힌 요청은 토스까지 안 감');
    // 토스가 다른 곳으로 보내라고 해도 안 넘김
    redir = true;
    r = await fetch(base + '/toss/api/v1/x', { headers: H, redirect: 'manual' });
    assert.equal(r.status, 502); assert.equal(r.headers.get('location'), null);
  } finally {
    caddy.kill('SIGKILL'); up.close();
  }
});

test('Caddyfile /toss: 고정 주소 openapi.tossinvest.com · GET 만 · Authorization 버림', () => {
  const c = read('relay/Caddyfile');
  const blk = between(c, 'handle /toss/* {', '\n\t}\n');
  assert.match(blk, /@tsbad not method GET/); assert.match(blk, /respond "method not allowed" 405/);
  assert.match(blk, /reverse_proxy \{\$TOSS_API:https:\/\/openapi\.tossinvest\.com\}/);
  assert.match(blk, /header_up -Authorization/); assert.match(blk, /header_down -Location/);
  assert.ok(c.indexOf('@nokey not header X-Relay-Key') < c.indexOf('handle /toss/*'), '비밀번호 검사 뒤');
});

test('README: 맨 앞 절 = 🔑 토스 키 칸 · 토스 경로(조회만)', () => {
  assert.match(read('app/README.md'), /^## v228\.\S+ 🔑 토스 키 칸 · 토스 경로\(조회만\)$/m); // 📈 v228.172 부터 맨 앞은 주식 모의매매 절
  assert.match(read('server/README.md'), /토스 키 칸 \(골라서\)/);
});
