// 🔁 T19 진짜 Caddy(2.10.2) 로 펜스 확인: PT_CADDY=/path/to/caddy 일 때만 (없으면 건너뜀)
//  POST 본문이 빗썸까지 그대로 · 틀린 번호 409 + ACAO · preflight 새 헤더 · 펜스 꺼짐은 헤더 없이 통과
//  runner 꺼짐 + 표시 파일 → 통과 · 없으면 409 · runner 멈춤(3초) → 예비로 · 펜스 통과 뒤 빗썸 끊김 → 502 (빗썸엔 한 번만)
//  /pt/fence on/off · /srv/fence 막힘 · X-PT-Gate 는 /srv 로 못 감 · /fence 에 Authorization·X-Relay-Key 안 감
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { writeFileSync, unlinkSync, readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import * as Le from '../../server/lease.mjs';
import { makeWorld, PH_A, TOKEN } from './harness.mjs';

const CADDY = process.env.PT_CADDY || '';
const CFG = new URL('../../relay/Caddyfile', import.meta.url).pathname;
const ORIGIN = 'https://app.example';
const KEY = 'relay-key-123456';

const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
function req(port, method, p, { headers = {}, body = null } = {}) {
  return new Promise((ok, no) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { ...(body != null ? { 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text: Buffer.concat(parts).toString('utf8') }));
    });
    r.on('error', no);
    if (body != null) r.write(body);
    r.end();
  });
}

test('T19 진짜 Caddy 펜스', { skip: !CADDY || !existsSync(CADDY) ? 'PT_CADDY 없음' : false, timeout: 120e3 }, async () => {
  const w = makeWorld();
  const [P, U, R, F] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
  const tokFile = path.join(w.root, 'srv-token'); writeFileSync(tokFile, TOKEN);
  try { unlinkSync(w.flag); } catch { /* 처음엔 꺼짐 */ }
  // 가짜 빗썸
  const up = { hits: [], mode: 'ok' };
  const upstream = http.createServer((q, s) => {
    const parts = []; q.on('data', c => parts.push(c)); q.on('end', () => {
      up.hits.push({ method: q.method, url: q.url, headers: q.headers, body: Buffer.concat(parts) });
      if (up.mode === 'reset') { s.socket.destroy(); return; }
      s.writeHead(q.method === 'POST' ? 201 : 200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); s.end('{"uuid":"u1"}');
    });
  }).listen(U, '127.0.0.1');
  // runner (진짜 handle + LeaseCtl)
  const seen = [];
  const runnerHandler = async (q, s) => {
    const parts = []; for await (const c of q) parts.push(c);
    seen.push({ url: q.url, headers: q.headers });
    let r;
    if (q.url === '/echo') r = { code: 200, json: { headers: q.headers } };
    else r = await L.handle({ method: q.method, path: q.url, body: Buffer.concat(parts).toString('utf8'), headers: q.headers }, { ctl: w.ctl, token: TOKEN, bridge: w.bridge, up: () => 1 });
    s.writeHead(r.code, { 'content-type': 'application/json' }); s.end(JSON.stringify(r.json));
  };
  let runner = http.createServer(runnerHandler).listen(R, '127.0.0.1');
  const home = mkdtempSync(path.join(tmpdir(), 'ptcad-'));
  const fbLog = path.join(home, 'fence-log', 'fallback.log');
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${P}`, RELAY_KEY: KEY, APP_ORIGIN: ORIGIN, UPSTREAM: `http://127.0.0.1:${U}`, PT_FLAG_DIR: w.flagDir, PT_FENCE_DIR: w.markers, PT_RUNNER: `127.0.0.1:${R}`, PT_FB_PORT: String(F), PT_TOKEN_FILE: tokFile, PT_FB_LOG: fbLog };
  w.ctl.d.fbLog = fbLog;
  const cad = spawn(CADDY, ['run', '--config', CFG, '--adapter', 'caddyfile'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  let errLog = ''; cad.stderr.on('data', d => { errLog += d; });
  try {
    for (let i = 0; i < 100; i++) { try { if ((await req(P, 'GET', '/health')).status === 200) break; } catch { /* 켜지는 중 */ } await sleep(100); }
    const K = { 'x-relay-key': KEY, origin: ORIGIN };
    // preflight
    const pf = await req(P, 'OPTIONS', '/v1/orders', { headers: { origin: ORIGIN, 'access-control-request-method': 'POST' } });
    assert.equal(pf.status, 204);
    for (const h of ['x-pt-owner', 'x-pt-epoch', 'x-pt-dev', 'x-pt-ord', 'x-pt-side', 'x-relay-key', 'authorization']) assert.ok(pf.headers['access-control-allow-headers'].includes(h), h);
    assert.equal((await req(P, 'GET', '/version')).text, 'srv-4');
    // /pt/fence
    assert.equal((await req(P, 'GET', '/pt/fence')).status, 403, '비밀번호 필요');
    const off = await req(P, 'GET', '/pt/fence', { headers: K });
    assert.equal(off.text, 'off'); assert.equal(off.headers['access-control-allow-origin'], ORIGIN); assert.equal(off.headers['cache-control'], 'no-store');
    // 펜스 꺼짐: 헤더 없이 통과
    const body = JSON.stringify({ market: 'KRW-BTC', side: 'bid', ord_type: 'price', price: '5000', note: '한글 \u2028 "q"' }) + '  ';
    let r = await req(P, 'POST', '/v1/orders', { headers: { ...K, authorization: 'Bearer JWT1', 'content-type': 'application/json' }, body });
    assert.equal(r.status, 201); assert.equal(up.hits.length, 1); assert.equal(seen.length, 0, '펜스 꺼짐이면 runner 에 안 물어봄');
    // 펜스 켜짐
    writeFileSync(w.flag, '');
    assert.equal((await req(P, 'GET', '/pt/fence', { headers: K })).text, 'on');
    const ph = w.phone(); await ph.hb(); await ph.request();
    const ord = { m: 'KRW-BTC', s: 'bid', t: 'price', p: 5000, v: null, ct: 1 };
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), authorization: 'Bearer JWT2', 'content-type': 'application/json' }, body });
    assert.equal(r.status, 201, errLog.slice(-500));
    const hit = up.hits.at(-1);
    assert.equal(hit.body.toString('utf8'), body, '본문이 그대로');
    assert.equal(hit.headers.authorization, 'Bearer JWT2', '빗썸 서명은 그대로');
    for (const h of ['x-pt-owner', 'x-pt-epoch', 'x-pt-dev', 'x-pt-ord', 'x-pt-side', 'x-pt-gate', 'x-pt-srv', 'x-relay-key']) assert.equal(hit.headers[h], undefined, h);
    const fq = seen.at(-1);
    assert.equal(fq.url, '/fence'); assert.equal(fq.headers['x-forwarded-method'], 'POST'); assert.equal(fq.headers['x-forwarded-uri'], '/v1/orders');
    assert.equal(fq.headers.authorization, undefined); assert.equal(fq.headers['x-relay-key'], undefined); assert.equal(fq.headers.cookie, undefined);
    assert.equal(fq.headers['x-pt-gate'], 'fa'); assert.equal(fq.headers['x-pt-srv'], TOKEN);
    assert.equal(L.redactValues(readFileSync(w.journal, 'utf8'), ['JWT2']).includes('JWT2'), false);
    assert.equal(readFileSync(w.journal, 'utf8').trim().split('\n').length, 1, '기록됨');
    // 틀린 번호 → 409 + ACAO · 빗썸 안 감
    const n0 = up.hits.length;
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), 'x-pt-epoch': '0', 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409); assert.equal(JSON.parse(r.text).error.name, 'pt_fenced'); assert.equal(r.headers['access-control-allow-origin'], ORIGIN);
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409); assert.equal(JSON.parse(r.text).error.name, 'pt_old', 'v226 앱');
    assert.equal(up.hits.length, n0);
    // 읽기는 누구나
    assert.equal((await req(P, 'GET', '/v1/accounts', { headers: K })).status, 200);
    // 취소
    r = await req(P, 'DELETE', '/v1/order?uuid=abc-1', { headers: { ...K, ...ph.headers({ u: 'abc-1', ct: 2 }) } });
    assert.equal(r.status, 200); assert.equal(up.hits.at(-1).method, 'DELETE'); assert.equal(up.hits.at(-1).url, '/v1/order?uuid=abc-1');
    // /srv/fence 막힘 · /srv 로 X-PT-Gate 못 보냄
    assert.equal((await req(P, 'GET', '/srv/fence', { headers: { ...K, 'x-pt-gate': 'fa' } })).status, 404);
    const e = JSON.parse((await req(P, 'GET', '/srv/echo', { headers: { ...K, 'x-pt-gate': 'fa' } })).text);
    assert.equal(e.headers['x-pt-gate'], undefined); assert.equal(e.headers['x-pt-srv'], TOKEN); assert.equal(e.headers['x-relay-key'], undefined);
    const st = await req(P, 'GET', `/srv/lease?dev=${PH_A}`, { headers: K });
    assert.equal(JSON.parse(st.text).me, true);
    // 펜스 통과 뒤 빗썸이 끊김 → 502 · 빗썸엔 한 번만 (POST 다시 안 보냄)
    up.mode = 'reset';
    const n1 = up.hits.length;
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), 'content-type': 'application/json' }, body });
    assert.equal(r.status, 502); assert.equal(up.hits.length - n1, 1, '한 번만');
    up.mode = 'ok';
    // runner 멈춤 (답 없음) → 3초 뒤 예비(표시 파일)로
    await new Promise(ok => runner.close(ok)); runner.closeAllConnections?.();
    const hung = http.createServer(() => { /* 답 안 함 */ }).listen(R, '127.0.0.1');
    const ask = { m: 'KRW-BTC', s: 'ask', t: 'market', p: null, v: 0.001, ct: 3, i: 'askid1' };
    const askBody = JSON.stringify({ market: 'KRW-BTC', side: 'ask', ord_type: 'market', volume: '0.001' });
    const t0 = Date.now();
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ask), 'content-type': 'application/json' }, body: askBody });
    assert.equal(r.status, 201, '가진 폰의 매도는 통과 (표시 파일)'); assert.ok(Date.now() - t0 >= 2500 && Date.now() - t0 < 9000, 'response_header_timeout 3s');
    hung.closeAllConnections?.(); await new Promise(ok => hung.close(ok));
    // 🔁 v227 검사: runner 꺼짐 → 새 매수는 막힘 (가진 쪽도) · 매도·취소만
    const nb = up.hits.length;
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409, '예비 확인은 매수를 막음'); assert.equal(JSON.parse(r.text).error.name, 'pt_nobuy', '가진 쪽 → pt_nobuy (주인은 그대로)'); assert.equal(up.hits.length, nb);
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ask), 'content-type': 'application/json' }, body: askBody });
    assert.equal(r.status, 201);
    r = await req(P, 'DELETE', '/v1/order?uuid=abc-2', { headers: { ...K, ...ph.headers({ u: 'abc-2', ct: 4 }) } });
    assert.equal(r.status, 200, '취소는 통과');
    // 예비가 통과시킨 주문은 로그에 (토큰 없음) → 넘겨받을 때 펜스 기록과 함께
    await sleep(300);
    const fl = readFileSync(fbLog, 'utf8');
    assert.doesNotMatch(fl, new RegExp(TOKEN), '로그에 토큰 없음'); assert.doesNotMatch(fl, /relay-key-123456|JWT/);
    const fb = Le.readFallbackLog(fbLog);
    assert.ok(fb.some(x => x.ord?.i === 'askid1' && x.ord?.s === 'ask' && x.mth === 'POST' && x.o === 'phone' && x.e === w.ctl.lease.epoch), '예비로 통과한 매도도 넘겨받을 때 보임');
    assert.ok(fb.some(x => x.mth === 'DELETE' && x.ord?.u === 'abc-2'));
    assert.ok(!fb.some(x => x.ord?.s === 'bid'), '막힌 매수는 없음');
    const n2 = up.hits.length;
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), 'x-pt-owner': 'server', 'x-pt-dev': 'srv', 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409); assert.equal(JSON.parse(r.text).error.name, 'pt_fenced'); assert.equal(r.headers['access-control-allow-origin'], ORIGIN);
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), 'x-pt-dev': '../../etc', 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409, '이상한 장치 이름');
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409, '헤더 없음');
    assert.equal(up.hits.length, n2);
    // 표시 파일이 없으면 (얼림) 가진 쪽도 막힘
    w.ctl.persist({ ...w.ctl.lease, phase: 'frozen' });
    r = await req(P, 'POST', '/v1/orders', { headers: { ...K, ...ph.headers(ord), 'content-type': 'application/json' }, body });
    assert.equal(r.status, 409);
    // 펜스를 끄면 다시 통과 (runner 없이도)
    unlinkSync(w.flag);
    assert.equal((await req(P, 'POST', '/v1/orders', { headers: { ...K, 'content-type': 'application/json' }, body })).status, 201);
    assert.equal((await req(P, 'GET', '/pt/fence', { headers: K })).text, 'off');
    assert.doesNotMatch(errLog, /JWT2|relay-key-123456/, 'Caddy 로그에 서명·비밀번호 없음');
  } finally {
    cad.kill('SIGTERM');
    await new Promise(ok => cad.once('exit', ok));
    upstream.close(); try { runner.close(); } catch { /* 이미 */ }
    w.done();
  }
});
