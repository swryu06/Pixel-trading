// ⚡ v226.35 전달 서버 /news/coinness 를 진짜 Caddy 로 돌려 봄 (PT_CADDY=caddy 경로 · 없으면 건너뜀)
//  비밀번호 · GET 만 · 앱 주소만 · 고정 경로·쿼리 (앱 쿼리 안 넘김) · 쿠키·Referer·Origin·UA 안 보냄 · 응답 쿠키 지움 · 다른 경로 그대로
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

test('🔒 /news/coinness (진짜 Caddy): 잠김 · 고정 주소 · 개인 정보 안 보냄', { skip: !CADDY && 'PT_CADDY 없음', timeout: 60e3 }, async () => {
  const seen = [];
  let redir = false;
  const up = http.createServer((q, r) => {
    seen.push({ url: q.url, method: q.method, h: q.headers });
    if (redir) { r.writeHead(302, { location: 'http://evil.example/steal' }); return r.end(); }
    r.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'track=1', 'access-control-allow-origin': '*' });
    r.end(JSON.stringify([{ id: 1, title: '비트코인 상승', publishAt: new Date().toISOString() }]));
  });
  const upPort = await listen(up), port = await freePort();
  const home = path.join(process.env.TMPDIR || '/tmp', 'pt-cn-caddy-' + process.pid);
  const caddy = spawn(CADDY, ['run', '--config', path.join(ROOT, 'relay/Caddyfile'), '--adapter', 'caddyfile'], {
    env: { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${port}`, RELAY_KEY: KEY, APP_ORIGIN: APP, UPSTREAM: `http://127.0.0.1:${upPort}`, NEWS_CN: `http://127.0.0.1:${upPort}`, NEWS_TP: `http://127.0.0.1:${upPort}` },
    stdio: 'ignore',
  });
  try {
    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + '/health'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const H = { 'x-relay-key': KEY, origin: APP, cookie: 'sid=secret', referer: 'https://app.example/x', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Personal', authorization: 'Bearer x',
      'accept-language': 'ko-KR', 'sec-ch-ua-platform': '"Android"', 'sec-fetch-mode': 'cors', forwarded: 'for=1.2.3.4', 'x-real-ip': '1.2.3.4' };
    // 비밀번호 없음 → 403 · 서버까지 안 감
    let r = await fetch(base + '/news/coinness', { headers: { origin: APP } });
    assert.equal(r.status, 403); assert.equal(seen.length, 0);
    // 앱이 쿼리·경로를 붙여도 고정 주소로만
    r = await fetch(base + '/news/coinness?languageCode=en&limit=9999&x=../../admin', { headers: H });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('access-control-allow-origin'), APP); assert.equal(r.headers.get('set-cookie'), null);
    assert.equal((await r.json())[0].title, '비트코인 상승');
    assert.equal(seen.length, 1);
    const s = seen[0];
    assert.equal(s.url, '/feed/v1/breaking-news?languageCode=ko&limit=10'); assert.equal(s.method, 'GET');
    for (const h of ['x-relay-key', 'cookie', 'referer', 'origin', 'authorization', 'x-forwarded-for', 'accept-language', 'sec-ch-ua-platform', 'sec-fetch-mode', 'forwarded', 'x-real-ip']) assert.equal(s.h[h], undefined, h);
    assert.equal(s.h['user-agent'], 'Mozilla/5.0');
    // 서버 프로그램처럼 Origin 없는 요청은 됨
    r = await fetch(base + '/news/coinness', { headers: { 'x-relay-key': KEY } }); assert.equal(r.status, 200);
    // 다른 Origin → 403 · POST → 405 · 다른 경로 → 404 (서버까지 안 감)
    const n0 = seen.length;
    r = await fetch(base + '/news/coinness', { headers: { ...H, origin: 'https://evil.example' } }); assert.equal(r.status, 403);
    r = await fetch(base + '/news/coinness', { method: 'POST', headers: H, body: 'x' }); assert.equal(r.status, 405);
    r = await fetch(base + '/news/coinness', { method: 'DELETE', headers: H }); assert.equal(r.status, 405);
    r = await fetch(base + '/news/coinness/feed/v1/articles', { headers: H }); assert.equal(r.status, 404);
    r = await fetch(base + '/news/coinnessx', { headers: H }); assert.equal(r.status, 404);
    assert.equal(seen.length, n0, '막힌 요청은 서버까지 안 감');
    // 🔧 고침 1: 코인니스가 다른 곳으로 보내라고(3xx) 해도 그 주소를 앱에 안 넘김 → 502
    redir = true;
    r = await fetch(base + '/news/coinness', { headers: H, redirect: 'manual' });
    assert.equal(r.status, 502); assert.equal(r.headers.get('location'), null);
    redir = false;
    // 다른 뉴스 경로 그대로
    r = await fetch(base + '/news/tokenpost', { headers: H }); assert.equal(r.status, 200); assert.equal(seen.at(-1).url, '/rss');
  } finally {
    caddy.kill('SIGKILL'); up.close();
  }
});
