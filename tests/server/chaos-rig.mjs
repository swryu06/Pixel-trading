// ☁️ v228 장애 시험 도구: 진짜 Caddy(relay/Caddyfile 그대로 · 환경 변수만) · 가짜 빗썸 · 자식 프로세스 runner(chaos-runner.mjs) · 가짜 폰
//  Caddy: PT_CADDY 또는 PATH 의 caddy · 없으면 시험을 건너뜀 · 크롬 대신 가짜 앱(FakeApp)
//  폰은 진짜로 Caddy 를 지남: /srv/mode/* · /srv/migr/* · /srv/stream · /v1/orders (x-pt-side · x-pt-ord · x-pt-dev)
import http from 'node:http';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fnv2 } from '../../server/synccore.mjs';
import { partsOf, joinGz, FENCE_TOK } from './harness.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const CADDYFILE = path.join(HERE, '../../relay/Caddyfile');
function findCaddy() {
  const e = process.env.PT_CADDY || '';
  if (e) return existsSync(e) ? e : '';
  try { return execFileSync('sh', ['-c', 'command -v caddy'], { encoding: 'utf8' }).trim(); } catch { return ''; }
}
export const CADDY = findCaddy();
export const SKIP = CADDY ? false : 'Caddy 없음 (PT_CADDY=/path/to/caddy 로 켬)';
export const KEY = 'relay-key-chaos-1234', ORIGIN = 'https://app.example', TOKEN = 'T'.repeat(40);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
export const ordOf = (s, m, t = s === 'bid' ? 'price' : 'market') => Buffer.from(JSON.stringify({ s, m, t })).toString('base64url');

function hreq(port, method, p, { headers = {}, body = null } = {}) {
  return new Promise((ok, no) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { ...(body != null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const t = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(t); } catch { /* 글 */ } ok({ status: res.statusCode, json: j, text: t, headers: res.headers }); });
    });
    r.on('error', no); if (body != null) r.write(body); r.end();
  });
}

export class World {
  async start({ runnerEnv = {}, tokFile = FENCE_TOK } = {}) {
    this.root = mkdtempSync(path.join(tmpdir(), 'ptchaos-'));
    for (const d of ['lib', 'fence', 'home']) mkdirSync(path.join(this.root, d), { recursive: true });
    writeFileSync(path.join(this.root, 'srv-token'), TOKEN);
    this.fenceTokFile = path.join(this.root, 'fence-token');
    if (tokFile != null) writeFileSync(this.fenceTokFile, tokFile);
    this.flag = path.join(this.root, 'fence', 'mode-on');
    this.phoneLog = path.join(this.root, 'phone.log');
    [this.P, this.U, this.R, this.F] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
    // 가짜 빗썸: 주문·취소를 모두 적음 (본문 pt_tag = 누가) · X-PT-*·X-Relay-Key 가 새어 오면 적음
    const bit = this.bit = { log: [], n: 0, down: false };
    this.bitSrv = http.createServer((q, s) => {
      const parts = []; q.on('data', c => parts.push(c)); q.on('end', () => {
        const body = Buffer.concat(parts).toString();
        const leaked = Object.keys(q.headers).filter(h => h.startsWith('x-pt-') || h === 'x-relay-key');
        if (q.method !== 'GET') {
          let b = {}; try { b = JSON.parse(body); } catch { /* 빈 본문 */ }
          const uuid = 'u' + (++bit.n);
          bit.log.push({ at: Date.now(), method: q.method, url: q.url, side: b.side, market: b.market, tag: b.pt_tag || new URL(q.url, 'http://x').searchParams.get('pt_tag') || '', uuid, leaked });
          s.writeHead(q.method === 'POST' ? 201 : 200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ uuid }));
        }
        bit.log.push({ at: Date.now(), method: 'GET', url: q.url, leaked });
        s.writeHead(200, { 'content-type': 'application/json' }); s.end('[]');
      });
    }).listen(this.U, '127.0.0.1');
    await this.startCaddy();
    await this.startRunner(runnerEnv);
    return this;
  }
  async startCaddy() {
    const home = path.join(this.root, 'home');
    const env = { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${this.P}`, RELAY_KEY: KEY, APP_ORIGIN: ORIGIN, UPSTREAM: `http://127.0.0.1:${this.U}`, PT_FLAG_DIR: path.join(this.root, 'fence'), PT_FENCE_TOKEN_FILE: this.fenceTokFile, PT_RUNNER: `127.0.0.1:${this.R}`, PT_FB_PORT: String(this.F), PT_TOKEN_FILE: path.join(this.root, 'srv-token'), PT_FB_LOG: this.phoneLog };
    this.caddy = spawn(CADDY, ['run', '--config', CADDYFILE, '--adapter', 'caddyfile'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    this.caddyLog = ''; this.caddy.stderr.on('data', d => { this.caddyLog += d; });
    for (let i = 0; i < 150; i++) { try { if ((await this.req('GET', '/health')).status === 200) break; } catch { /* 켜지는 중 */ } await sleep(100); }
  }
  async stopCaddy() { if (this.caddy && this.caddy.exitCode == null) { const p = new Promise(ok => this.caddy.once('exit', ok)); this.caddy.kill('SIGTERM'); await p; } }
  req(method, p, { headers = {}, body = null } = {}) { return hreq(this.P, method, p, { headers: { 'x-relay-key': KEY, origin: ORIGIN, ...headers }, body }); }
  direct(p, body) { return hreq(this.R, 'POST', p, { body: JSON.stringify(body || {}) }).then(r => r.json); }
  async startRunner(extra = {}) {
    this.runner = spawn(process.execPath, [path.join(HERE, 'chaos-runner.mjs')], { env: { ...process.env, ROOT: this.root, RELAY: `http://127.0.0.1:${this.P}`, PORT: String(this.R), RELAY_KEY: KEY, ...extra }, stdio: ['ignore', 'inherit', 'inherit'] });
    for (let i = 0; i < 200; i++) { try { await this.info(); break; } catch { /* 켜지는 중 */ } await sleep(50); }
  }
  async killRunner(sig = 'SIGKILL') { const r = this.runner; if (!r || r.exitCode != null || r.signalCode) return; const p = new Promise(ok => r.once('exit', ok)); r.kill(sig); await p; }
  stopRunner() { this.runner.kill('SIGSTOP'); }
  contRunner() { try { this.runner.kill('SIGCONT'); } catch { /* 이미 꺼짐 */ } }
  info() { return this.direct('/__chaos/info'); }
  price(o) { return this.direct('/__chaos/price', o); }
  srvBuy(m) { return this.direct('/__chaos/buy', { m }); }
  srvSell(m) { return this.direct('/__chaos/sell', { m }); }
  async waitFor(fn, ms = 15e3, step = 100) { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await fn(); if (v) return v; } catch { /* 다시 */ } await sleep(step); } return v; }
  journal() { try { return readFileSync(path.join(this.root, 'lib', 'fence.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } }
  runnerLog() { try { return readFileSync(path.join(this.root, 'runner.log'), 'utf8'); } catch { return ''; } }
  orders(filter = () => true) { return this.bit.log.filter(b => b.method !== 'GET' && filter(b)); }
  // ── 가짜 폰 (v228 앱처럼 · 서버 표시 없음 = X-PT-Fence 안 붙임)
  srv(method, p, body) { return this.req(method, '/srv' + p, { body: body == null ? null : JSON.stringify(body) }).then(r => ({ code: r.status, ...(r.json || {}) })); }
  phoneOrder(side, m, { dev = 'ph1abc', ord = null, sideHdr = side, tag = 'phone' } = {}) {
    const body = JSON.stringify(side === 'bid' ? { market: m, side: 'bid', ord_type: 'price', price: 5000, pt_tag: tag } : { market: m, side: 'ask', ord_type: 'market', volume: 1, pt_tag: tag });
    return this.req('POST', '/v1/orders', { headers: { 'content-type': 'application/json', 'x-pt-side': sideHdr, 'x-pt-ord': ord ?? ordOf(side, m), 'x-pt-dev': dev }, body });
  }
  phoneCancel(uuid, { dev = 'ph1abc' } = {}) { return this.req('DELETE', `/v1/order?uuid=${uuid}&pt_tag=phone`, { headers: { 'x-pt-side': 'del', 'x-pt-dev': dev } }); }
  // 켜기 전체 (ON-1..4) · items = { k: raw } · stopAt = 'put' (조각 일부만) | 'commit' (확정 전)
  async phoneOn(sid, items, { stopAt = '', dev = 'ph1abc' } = {}) {
    const p = await this.srv('POST', '/mode/prep', { dir: 'on', sid, dev });
    if (!p.ok) return p;
    const man = {};
    let first = true;
    for (const [k, raw] of Object.entries(items)) {
      man[k] = fnv2(raw);
      if (p.have?.[k] === man[k]) continue;
      for (const part of partsOf(sid, k, raw)) {
        if (stopAt === 'put' && !first) return { ok: true, partial: true, man };
        first = false;
        const r = await this.srv('POST', '/migr/put', part); if (!r.ok) return r;
      }
    }
    if (stopAt === 'commit') return { ok: true, man };
    return this.srv('POST', '/mode/on', { sid, manifest: man, stateH: man.state });
  }
  // 끄기 전체 (OFF-1..5) → { r, got }
  async phoneOff(sid, { beforeCommit = null, beforeFreeze = null, stopAt = '', dev = 'ph1abc' } = {}) {
    const p = await this.srv('POST', '/mode/prep', { dir: 'off', sid, dev });
    if (!p.ok) return { r: p };
    const got = {};
    const pull = async man => { for (const [k, e] of Object.entries(man || {})) { if (got[k] && fnv2(got[k]) === e.h) continue; const parts = []; for (let i = 0; i < e.n; i++) { const g = await this.srv('GET', `/migr/get?sid=${sid}&k=${encodeURIComponent(k)}&i=${i}`); if (!g.ok) return g; parts.push(g); } got[k] = joinGz(parts); } return { ok: true }; };
    await pull(p.manifest);
    if (beforeFreeze) await beforeFreeze();
    const f = await this.srv('POST', '/mode/freeze', { sid2: sid });
    if (!f.ok) return { r: f, got };
    await pull(f.manifest);
    if (stopAt === 'commit') return { r: { ok: true, frozen: true }, got, stateH: f.stateH };
    if (beforeCommit) await beforeCommit();
    let r;
    for (let n = 0; n < 3; n++) {
      r = await this.srv('POST', '/mode/off', { sid2: sid, stateH: fnv2(got.state) });
      if (r.ok || r.why !== 'changed') break;
      const l = await this.srv('GET', `/migr/list?sid=${sid}`); await pull(l.manifest);
    }
    return { r, got };
  }
  // 스트림 읽기 (NDJSON) · lines 에 쌓임 · firstByteAt
  stream(q = '') {
    const s = { lines: [], raw: '', firstAt: 0, closed: false };
    s.req = http.request({ host: '127.0.0.1', port: this.P, method: 'GET', path: '/srv/stream' + q, headers: { 'x-relay-key': KEY, origin: ORIGIN } }, res => {
      s.status = res.statusCode; s.headers = res.headers;
      res.on('data', c => { if (!s.firstAt) s.firstAt = Date.now(); s.raw += c; let i; while ((i = s.raw.indexOf('\n')) >= 0) { const l = s.raw.slice(0, i); s.raw = s.raw.slice(i + 1); if (l.trim()) { try { s.lines.push({ at: Date.now(), ...JSON.parse(l) }); } catch { s.lines.push({ at: Date.now(), bad: l }); } } } });
      res.on('end', () => { s.closed = true; }); res.on('error', () => { s.closed = true; });
    });
    s.req.on('error', () => { s.closed = true; });
    s.req.end();
    s.close = () => { try { s.req.destroy(); } catch { /* 그대로 */ } };
    return s;
  }
  async stop() {
    this.contRunner();
    await this.killRunner();
    await this.stopCaddy();
    this.bitSrv.closeAllConnections?.();
    await new Promise(ok => this.bitSrv.close(ok));
    if (process.env.CHAOS_KEEP) console.error('CHAOS_KEEP ' + this.root); else rmSync(this.root, { recursive: true, force: true });
  }
}
