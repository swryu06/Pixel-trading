// 🏯 v228.x 전달 서버 /upbit/orderbook/<KRW-코인,..≤10> 를 진짜 Caddy 로 돌려 봄 (PT_CADDY=caddy 경로 · 없으면 건너뜀)
//  비밀번호 · GET 만 · 코인 이름 모양 · 10개까지 · 업비트 호가 고정 주소 · 쿠키·Referer·Origin 안 보냄 · 시세 경로 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CADDY = process.env.PT_CADDY || '';
const KEY = 'cafe0123456789abcdef0123', APP = 'https://app.example';
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const freePort = async () => { const s = http.createServer(); const p = await listen(s); await new Promise(r => s.close(r)); return p; };

test('🏯 /upbit/orderbook (진짜 Caddy): 잠김 · GET 만 · 10개까지 · 고정 주소', { skip: !CADDY && 'PT_CADDY 없음', timeout: 60e3 }, async () => {
  const seen = [];
  const up = http.createServer((q, r) => {
    seen.push({ url: q.url, method: q.method, h: q.headers });
    r.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'track=1', 'access-control-allow-origin': '*' });
    r.end(JSON.stringify([{ market: 'KRW-BTC', orderbook_units: [{ ask_price: 2, ask_size: 1, bid_price: 1, bid_size: 1 }] }]));
  });
  const upPort = await listen(up), port = await freePort();
  const home = path.join(process.env.TMPDIR || '/tmp', 'pt-upob-caddy-' + process.pid);
  const caddy = spawn(CADDY, ['run', '--config', path.join(ROOT, 'relay/Caddyfile'), '--adapter', 'caddyfile'], {
    env: { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${port}`, RELAY_KEY: KEY, APP_ORIGIN: APP, UPSTREAM: `http://127.0.0.1:${upPort}`, UP_API: `http://127.0.0.1:${upPort}` },
    stdio: 'ignore',
  });
  try {
    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + '/health'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const H = { 'x-relay-key': KEY, origin: APP, cookie: 'sid=secret', referer: 'https://app.example/x' };
    let r = await fetch(base + '/upbit/orderbook/KRW-BTC', { headers: { origin: APP } });
    assert.equal(r.status, 403, '비밀번호 없음'); assert.equal(seen.length, 0);
    r = await fetch(base + '/upbit/orderbook/KRW-BTC?x=1', { headers: H });
    assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), APP); assert.equal(r.headers.get('set-cookie'), null);
    assert.equal((await r.json())[0].market, 'KRW-BTC');
    assert.equal(seen.at(-1).url, '/v1/orderbook?markets=KRW-BTC', '고정 주소 (앱 쿼리 안 넘김)'); assert.equal(seen.at(-1).method, 'GET');
    for (const h of ['x-relay-key', 'cookie', 'referer', 'origin']) assert.equal(seen.at(-1).h[h], undefined, h);
    const ten = Array.from({ length: 10 }, (_, k) => 'KRW-A' + k).join(',');
    r = await fetch(base + '/upbit/orderbook/' + ten, { headers: H }); assert.equal(r.status, 200); assert.equal(decodeURIComponent(seen.at(-1).url), '/v1/orderbook?markets=' + ten, '쉼표는 %2C 로 갈 수 있음 (시세 경로와 같음)');
    const n0 = seen.length;
    r = await fetch(base + '/upbit/orderbook/' + ten + ',KRW-B', { headers: H }); assert.equal(r.status, 400, '11개');
    for (const bad of ['/upbit/orderbook/BTC-ETH', '/upbit/orderbook/KRW-btc', '/upbit/orderbook/KRW-A%2F..']) { r = await fetch(base + bad, { headers: H }); assert.ok([400, 404].includes(r.status), bad + ' ' + r.status); }
    r = await fetch(base + '/upbit/orderbook/KRW-BTC', { method: 'POST', headers: H, body: 'x' }); assert.equal(r.status, 405);
    r = await fetch(base + '/upbit/orderbookx', { headers: H }); assert.equal(r.status, 404);
    assert.equal(seen.length, n0, '막힌 요청은 업비트까지 안 감');
    r = await fetch(base + '/upbit/ticker/KRW-BTC', { headers: H }); assert.equal(r.status, 200); assert.equal(seen.at(-1).url, '/v1/ticker?markets=KRW-BTC', '시세 경로 그대로');
  } finally {
    caddy.kill('SIGKILL'); up.close();
  }
});
