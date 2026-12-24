// 🔁 장애 시험 도구: 진짜 Caddy(relay/Caddyfile 그대로 · 환경 변수만) · 가짜 빗썸 · 자식 프로세스 runner(chaos-runner.mjs) · 가짜 폰
//  Caddy: PT_CADDY 또는 PATH 의 caddy · 없으면 시험을 건너뜀 · 크롬 대신 가짜 앱(FakeApp)
//  임대 시간은 10배 짧게 (deadMs 6초 등) · Caddy 시간은 진짜 (3초 답 기다림 · 3초 예비)
import http from 'node:http';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { FakeApp, PH_A, PH_B } from './harness.mjs';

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
export const CFG = { beatMs: 1e3, deadMs: 6e3, sleepMs: 1500, bootGraceMs: 4e3, drainMaxMs: 15e3, drainPollMs: 200, srvPullMs: 500, appImportMs: 2e3, retryDeniedMs: 5e3, takeRetryMs: 1e3, reqFreshMs: 3e3 };
export { PH_A, PH_B };
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export const ordHdr = o => b64(o);

function hreq(port, method, p, { headers = {}, body = null } = {}) {
  return new Promise((ok, no) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { ...(body != null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const t = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(t); } catch { /* 글 */ } ok({ status: res.statusCode, json: j, text: t, headers: res.headers }); });
    });
    r.on('error', no); if (body != null) r.write(body); r.end();
  });
}

export class World {
  async start({ fenceOn = true, runnerEnv = {}, cfg = {} } = {}) {
    this.root = mkdtempSync(path.join(tmpdir(), 'ptchaos-'));
    for (const d of ['lib', 'fence', 'etc', 'home']) mkdirSync(path.join(this.root, d), { recursive: true });
    if (fenceOn) writeFileSync(path.join(this.root, 'etc', 'fence-on'), '');
    writeFileSync(path.join(this.root, 'srv-token'), TOKEN);
    this.fbLog = path.join(this.root, 'fence-log', 'fallback.log');
    this.cfg = { ...CFG, ...cfg };
    [this.P, this.U, this.R, this.F] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
    // 가짜 빗썸: 주문·취소를 모두 적음 (본문의 pt_tag = 누가 몇 번에서) · X-PT-*·X-Relay-Key 가 새어 오면 적음
    const bit = this.bit = { log: [], delayNext: 0, n: 0 };
    this.bitSrv = http.createServer((q, s) => {
      const parts = []; q.on('data', c => parts.push(c)); q.on('end', async () => {
        const body = Buffer.concat(parts).toString();
        const t0 = Date.now();
        if (q.method !== 'GET') {
          const d = bit.delayNext; bit.delayNext = 0; if (d) await sleep(d);
          let b = {}; try { b = JSON.parse(body); } catch { /* 빈 본문 */ }
          const tag = b.pt_tag || new URL(q.url, 'http://x').searchParams.get('pt_tag') || '';
          const leaked = Object.keys(q.headers).filter(h => h.startsWith('x-pt-') || h === 'x-relay-key');
          const uuid = 'u' + (++bit.n);
          bit.log.push({ recvAt: t0, at: Date.now(), method: q.method, url: q.url, side: b.side, market: b.market, intent: b.pt_intent || '', tag, uuid, leaked });
          s.writeHead(q.method === 'POST' ? 201 : 200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ uuid }));
        }
        s.writeHead(200, { 'content-type': 'application/json' }); s.end('[]');
      });
    }).listen(this.U, '127.0.0.1');
    const home = path.join(this.root, 'home');
    const env = { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${this.P}`, RELAY_KEY: KEY, APP_ORIGIN: ORIGIN, UPSTREAM: `http://127.0.0.1:${this.U}`, PT_FLAG_DIR: path.join(this.root, 'etc'), PT_FENCE_DIR: path.join(this.root, 'fence'), PT_RUNNER: `127.0.0.1:${this.R}`, PT_FB_PORT: String(this.F), PT_TOKEN_FILE: path.join(this.root, 'srv-token'), PT_FB_LOG: this.fbLog };
    this.caddy = spawn(CADDY, ['run', '--config', CADDYFILE, '--adapter', 'caddyfile'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    this.caddyLog = ''; this.caddy.stderr.on('data', d => { this.caddyLog += d; });
    for (let i = 0; i < 150; i++) { try { if ((await this.req('GET', '/health')).status === 200) break; } catch { /* 켜지는 중 */ } await sleep(100); }
    await this.startRunner(runnerEnv);
    return this;
  }
  req(method, p, { headers = {}, body = null } = {}) { return hreq(this.P, method, p, { headers: { 'x-relay-key': KEY, origin: ORIGIN, ...headers }, body }); }
  direct(p, body) { return hreq(this.R, 'POST', p, { body: JSON.stringify(body || {}) }).then(r => r.json); }
  async startRunner(extra = {}) {
    this.runner = spawn(process.execPath, [path.join(HERE, 'chaos-runner.mjs')], { env: { ...process.env, ROOT: this.root, RELAY: `http://127.0.0.1:${this.P}`, PORT: String(this.R), RELAY_KEY: KEY, LEASE_CFG: JSON.stringify(this.cfg), FB_LOG: this.fbLog, ...extra }, stdio: ['ignore', 'inherit', 'inherit'] });
    for (let i = 0; i < 200; i++) { try { await this.info(); break; } catch { /* 켜지는 중 */ } await sleep(50); }
  }
  async killRunner(sig = 'SIGKILL') { const r = this.runner; if (!r || r.exitCode != null || r.signalCode) return; const p = new Promise(ok => r.once('exit', ok)); r.kill(sig); await p; }
  stopRunner() { this.runner.kill('SIGSTOP'); }
  contRunner() { try { this.runner.kill('SIGCONT'); } catch { /* 이미 꺼짐 */ } }
  info() { return this.direct('/__chaos/info'); }
  price(o) { return this.direct('/__chaos/price', o); }
  srvBuy(m, intent) { return this.direct('/__chaos/buy', { m, intent }); }
  srvSell(m, intent) { return this.direct('/__chaos/sell', { m, intent }); }
  srvWrite(k, v) { return this.direct('/__chaos/write', { k, v }); }
  async waitFor(fn, ms = 20e3, step = 200) { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await fn(); if (v) return v; } catch { /* 다시 */ } await sleep(step); } return v; }
  async waitServerHeld(ms = 25e3) { return this.waitFor(async () => { const i = await this.info(); return i.lease.holder === 'server' && i.lease.phase === 'held' ? i : null; }, ms); }
  lease() { try { return JSON.parse(readFileSync(path.join(this.root, 'lib', 'lease.json'), 'utf8')); } catch { return null; } }
  markers() { return readdirSync(path.join(this.root, 'fence')).sort(); }
  journal() { const out = []; for (const f of ['fence.jsonl.1', 'fence.jsonl']) { try { for (const l of readFileSync(path.join(this.root, 'lib', f), 'utf8').split('\n')) if (l) out.push(JSON.parse(l)); } catch { /* 없음 */ } } return out; }
  fbLines() { try { return readFileSync(this.fbLog, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } }
  runnerLog() { try { return readFileSync(path.join(this.root, 'runner.log'), 'utf8'); } catch { return ''; } }
  // 가짜 폰 (Caddy /srv 와 /v1 을 진짜로 지남) · 본문에 pt_tag(누가 몇 번에서) · pt_intent
  phone(dev = PH_A, hbExtra = {}) {
    const self = this;
    const pw = {
      clk: { now: Date.now }, cut: new Set(), name: 'phone',
      srvCall: async (method, p, body, headers = {}) => { const r = await self.req(method, '/srv' + p, { headers, body: body == null ? null : JSON.stringify(body) }); return { code: r.status, json: r.json }; },
      relay: async (from, q) => {
        let body = q.body, url = q.path;
        if (body) { const b = JSON.parse(body); b.pt_tag = `phone:${ph.L.epoch}:${dev.slice(0, 4)}`; b.pt_intent = ph.nextIntent || ''; body = JSON.stringify(b); }
        if (q.method === 'DELETE') url += `&pt_tag=phone:${ph.L.epoch}`;
        return self.req(q.method, url, { headers: q.headers, body });
      },
      tick: async ms => sleep(ms || 0),
    };
    const ph = new FakeApp(pw, { owner: 'phone', dev, name: 'phone-' + dev.slice(0, 2) });
    const hb0 = ph.hb.bind(ph);
    ph.hb = (extra = {}) => hb0({ polAt: 1, ...hbExtra, ...extra }); // 정책은 ⚙ 에서 바꾼 기기만 (polAt)
    ph.buy = async (m, intent) => { ph.nextIntent = intent; return ph.order(m, 'bid'); };
    ph.sell = async (m, intent) => { ph.nextIntent = intent; return ph.order(m, 'ask', { volume: 1 }); };
    ph.force = () => { ph.L.me = true; ph.imported = true; }; // 예전 폰이 아직 자기가 가졌다고 믿음 (소식을 못 들음)
    ph.beating = false;
    ph.startBeat = () => { ph.beating = true; const f = async () => { if (!ph.beating) return; try { await ph.hb(); } catch { /* 끊김 */ } setTimeout(f, 1000); }; f(); };
    ph.stopBeat = () => { ph.beating = false; };
    return ph;
  }
  // 빗썸에 간 주문 하나하나가 펜스 기록에 있는지 (누가 · 번호 · 매수/매도 · 코인)
  //  (Caddy 예비로 지난 줄은 runner 가 다음 점검(0.2초)에 합치므로 조금 기다린 뒤 봄)
  async unjournaled() {
    await sleep(800);
    const J = this.journal().filter(j => j.mth === 'POST' && j.ord);
    const pool = J.map(j => `${j.o}:${j.e}:${j.ord.s}:${j.ord.m}`);
    const miss = [];
    for (const x of this.bit.log.filter(b => b.method === 'POST')) {
      const [o, e] = x.tag.split(':');
      const k = `${o}:${e}:${x.side}:${x.market}`;
      const i = pool.indexOf(k);
      if (i >= 0) pool.splice(i, 1); else miss.push(k);
    }
    return miss;
  }
  async stop() {
    this.contRunner();
    await this.killRunner();
    if (this.caddy.exitCode == null) { this.caddy.kill('SIGTERM'); await new Promise(ok => this.caddy.once('exit', ok)); }
    this.bitSrv.closeAllConnections?.();
    await new Promise(ok => this.bitSrv.close(ok));
    if (process.env.CHAOS_KEEP) console.error("CHAOS_KEEP " + this.root); else rmSync(this.root, { recursive: true, force: true });
  }
}
