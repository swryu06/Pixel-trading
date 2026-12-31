// 📈 v228.172 전달 서버 /yahoo/* (주식 모의 시세 · 조회만)
//  /yahoo/chart/종목 → query1.finance.yahoo.com/v8/finance/chart/종목?interval=1d&range=2y · /yahoo/intra/종목 → interval=5m&range=1d
//  종목 7개만 (📈 v228.173 VOO SPXL TQQQ NVDL TSLL SPY QQQ · 인버스·UPRO 뺌) · GET 만 · 비밀번호 · 앱 주소만 · 앱이 보낸 쿼리·Authorization·쿠키 안 넘김 · 브라우저 User-Agent · 3xx 막음
//  설치(srv-install.sh)는 Caddyfile 을 통째로 받아 검사·교체 → 이 길도 같이 깔림 (키·기록은 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const CADDY = process.env.PT_CADDY || '';
const KEY = 'cafe0123456789abcdef0123', APP = 'https://app.example';
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const freePort = async () => { const s = http.createServer(); const p = await listen(s); await new Promise(r => s.close(r)); return p; };

test('🔒 /yahoo/* (진짜 Caddy): 정해진 주소·쿼리 · 종목 7개만 · GET 만 · 비밀번호 · 앱 주소만 · 헤더 거름 · 3xx 막음', { skip: !CADDY && 'PT_CADDY 없음', timeout: 60e3 }, async () => {
  const seen = []; let redir = false;
  const up = http.createServer((q, r) => {
    seen.push({ url: q.url, method: q.method, h: q.headers });
    if (redir) { r.writeHead(302, { location: 'http://evil.example/steal' }); return r.end(); }
    r.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'B=1', 'access-control-allow-origin': '*' });
    r.end('{"chart":{"result":[]}}');
  });
  const bt = http.createServer((q, r) => { r.writeHead(200); r.end('{}'); }); // 빗썸 자리 (야후와 따로)
  const upPort = await listen(up), btPort = await listen(bt), port = await freePort();
  const home = path.join(process.env.TMPDIR || '/tmp', 'pt-yh-caddy-' + process.pid);
  const caddy = spawn(CADDY, ['run', '--config', path.join(ROOT, 'relay/Caddyfile'), '--adapter', 'caddyfile'], {
    env: { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${port}`, RELAY_KEY: KEY, APP_ORIGIN: APP, UPSTREAM: `http://127.0.0.1:${btPort}`, YAHOO_API: `http://127.0.0.1:${upPort}` },
    stdio: 'ignore',
  });
  try {
    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + '/health'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const H = { 'x-relay-key': KEY, origin: APP, authorization: 'Bearer phone', cookie: 'sid=1', referer: 'https://app.example/x', 'x-pt-fence': 'f', 'x-forwarded-for': '1.2.3.4', 'accept-language': 'ko' };
    // 비밀번호 없음 → 403 · 야후까지 안 감
    let r = await fetch(base + '/yahoo/chart/SPXL', { headers: { origin: APP } });
    assert.equal(r.status, 403); assert.equal(seen.length, 0);
    // 일봉 · 앱이 붙인 쿼리는 버리고 고정 쿼리
    r = await fetch(base + '/yahoo/chart/SPXL?range=max&interval=1m&x=1', { headers: H });
    assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), APP); assert.equal(r.headers.get('set-cookie'), null);
    assert.equal(seen.at(-1).url, '/v8/finance/chart/SPXL?interval=1d&range=2y'); assert.equal(seen.at(-1).method, 'GET');
    assert.match(seen.at(-1).h['user-agent'], /^Mozilla\/5\.0 \(Windows/);
    for (const h of ['authorization', 'x-relay-key', 'cookie', 'referer', 'origin', 'x-pt-fence', 'x-forwarded-for', 'accept-language']) assert.equal(seen.at(-1).h[h], undefined, h);
    // 5분봉
    r = await fetch(base + '/yahoo/intra/QQQ', { headers: H }); assert.equal(r.status, 200);
    assert.equal(seen.at(-1).url, '/v8/finance/chart/QQQ?interval=5m&range=1d');
    for (const s of ['VOO', 'TQQQ', 'NVDL', 'TSLL', 'SPY', 'KRW=X', '091160.KS', '229200.KS', '069500.KS']) { r = await fetch(base + '/yahoo/chart/' + s, { headers: H }); assert.equal(r.status, 200, s); }
    for (const s of ['VOO', 'NVDL', 'TSLL']) { r = await fetch(base + '/yahoo/intra/' + s, { headers: H }); assert.equal(r.status, 200, s); }
    const n0 = seen.length;
    // 목록에 없는 종목 · 소문자 · 이상한 경로 → 400
    for (const p of ['/yahoo/chart/SPXS', '/yahoo/chart/SPXU', '/yahoo/chart/SQQQ', '/yahoo/chart/UPRO', '/yahoo/intra/SQQQ', '/yahoo/chart/AAPL', '/yahoo/chart/spxl', '/yahoo/chart/SPXLX', '/yahoo/chart/', '/yahoo/chart/SPXL/x', '/yahoo/x/SPXL', '/yahoo/v8/finance/chart/SPXL']) { r = await fetch(base + p, { headers: H }); assert.equal(r.status, 400, p); }
    // GET 아닌 것 → 405
    for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) { r = await fetch(base + '/yahoo/chart/SPXL', { method: m, headers: H, body: m === 'DELETE' ? undefined : '{}' }); assert.equal(r.status, 405, m); }
    // 다른 Origin → 403
    r = await fetch(base + '/yahoo/chart/SPXL', { headers: { ...H, origin: 'https://evil.example' } }); assert.equal(r.status, 403);
    // 날것 경로 (.. 로 밖으로 못 감)
    const raw = p => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, headers: { 'x-relay-key': KEY } }, res => { res.resume(); ok(res.statusCode); }); q.on('error', no); q.end(); });
    for (const p of ['/yahoo/chart/../../x', '/yahoo/chart/SPXL/..%2F..%2Fx', '/yahoo/%2e%2e/chart/SPXL', '/yahoo/chart/../AAPL']) assert.ok([400, 404].includes(await raw(p)), p);
    await raw('/yahoo/chart/../../v1/x'); // Caddy 가 줄인 /v1/x 는 빗썸 길 (야후 아님)
    assert.equal(seen.length, n0, '막힌 요청은 야후까지 안 감');
    redir = true;
    r = await fetch(base + '/yahoo/chart/SPXL', { headers: H, redirect: 'manual' });
    assert.equal(r.status, 502); assert.equal(r.headers.get('location'), null);
  } finally { caddy.kill('SIGKILL'); up.close(); bt.close(); }
});

test('Caddyfile /yahoo: 고정 주소 query1.finance.yahoo.com · 비밀번호 검사 뒤 · 다른 길 그대로', () => {
  const c = read('relay/Caddyfile');
  const sn = between(c, '(yahoo) {', '\n}\n');
  assert.match(sn, /reverse_proxy \{\$YAHOO_API:https:\/\/query1\.finance\.yahoo\.com\}/);
  for (const h of ['-Authorization', '-Cookie', '-X-Relay-Key', '-Origin', '-Referer', '-Sec-*']) assert.ok(sn.includes('header_up ' + h), h);
  assert.match(sn, /header_down -Location/); assert.match(sn, /header_down -Set-Cookie/);
  const blk = between(c, 'handle /yahoo/* {', '\n\t}\n');
  assert.match(blk, /@yhbad not method GET/);
  assert.match(blk, /\^\/yahoo\/chart\/\(VOO\|SPXL\|TQQQ\|NVDL\|TSLL\|SPY\|QQQ\|KRW=X\|091160\\\.KS\|229200\\\.KS\|069500\\\.KS\)\$/);
  assert.match(blk, /\^\/yahoo\/intra\/\(VOO\|SPXL\|TQQQ\|NVDL\|TSLL\|SPY\|QQQ\)\$/);
  assert.doesNotMatch(blk, /SPXS|SPXU|SQQQ|UPRO/, '📈 v228.173 인버스·UPRO 없음');
  assert.match(blk, /import yahoo \/v8\/finance\/chart\/\{re\.yhc\.1\}\?interval=1d&range=2y/);
  assert.match(blk, /import yahoo \/v8\/finance\/chart\/\{re\.yhi\.1\}\?interval=5m&range=1d/);
  assert.ok(c.indexOf('@nokey not header X-Relay-Key') < c.indexOf('handle /yahoo/*'), '비밀번호 검사 뒤');
  assert.ok(c.includes('handle /toss/* {') && c.includes('respond "srv-5.1" 200'), '토스 길 · 버전 그대로');
  // 설치: Caddyfile 을 통째로 받아 검사(validate) 뒤 교체 · 예전 설정 .old · 키·기록 파일은 안 건드림
  const sh = read('relay/srv-install.sh');
  assert.match(sh, /curl -fsSL --retry 5 "\$SRC\/relay\/Caddyfile\?v=\$\(date \+%s\)" -o \/opt\/pt-relay\/Caddyfile\.new/);
  assert.match(sh, /caddy validate --config \/opt\/pt-relay\/Caddyfile\.new --adapter caddyfile/);
});
