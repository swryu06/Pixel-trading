// ☁️ v228 장애 시험 도구 (검은 상자: 안쪽 클래스 이름·함수 모양에 기대지 않음 · HTTP 와 파일만 봄)
//  진짜 Caddy (relay/Caddyfile 그대로 · 환경 변수만) · 진짜 server/runner.mjs (자식 프로세스 · 진짜 크롬 · playwright)
//  크롬이 여는 앱은 가짜 페이지 (ptSrv proto 2 · 주문은 진짜 Caddy /v1 을 X-PT-Fence 로 지남)
//  가짜 빗썸 (주문·취소·잔고를 모두 적음) · 가짜 폰 (Caddy /srv/stream · /srv/cmd · /srv/mode · /srv/migr · /v1 · /pt/fence)
//  소스: PT_V228_SRC (server/ 와 relay/ 가 든 폴더 · 기본 = 이 저장소) · Caddy: PT_CADDY · 크롬: playwright (PLAYWRIGHT_BROWSERS_PATH)
//  없는 것이 있으면 시험은 건너뜀 (이유를 적음) · 합친 뒤 그대로 돌리면 됨
import http from 'node:http';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, existsSync, mkdtempSync, copyFileSync, symlinkSync, statSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync, gunzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const SRC = path.resolve(process.env.PT_V228_SRC || path.join(HERE, '../..'));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const b64u = s => Buffer.from(s).toString('base64url');

// ── 키 (모두 가짜 · 시험은 이 값들이 어디에도 새지 않는지 봄)
export const KEY = 'relay-key-v228-chaos-77';
export const TOKEN = 'S'.repeat(8) + randomBytes(16).toString('hex');
export const FENCE_TOK = randomBytes(32).toString('base64url'); // 43자 · 줄바꿈 없음 (설치와 같게)
export const SECRETS = { bithumbKey: 'BK-v228-abcdef123456', bithumbSecret: 'BS-v228-zzzzzzzz9999', claudeKey: 'sk-ant-v228-xxxxxxxx', relayKey: KEY, tgToken: '123456:TGTOKENV228VALUE', tgChat: '987654321' };
export const SECRET_VALUES = () => [...Object.values(SECRETS), FENCE_TOK, TOKEN];
// 서버 앱(크롬 속 페이지)이 아는 진짜 열쇠 (텔레그램 방 번호·srv-token 은 페이지가 모르거나 비밀 글이 아님)
export const PAGE_CREDS = () => [SECRETS.bithumbKey, SECRETS.bithumbSecret, SECRETS.claudeKey, SECRETS.relayKey, SECRETS.tgToken, FENCE_TOK];
export const PH = 'phoneA-1', PH2 = 'phoneB-1';

// fnv2 (synccore 와 같은 식 · 따로 적어 둠: 검은 상자)
export function fnv2(str) {
  const s = String(str ?? '');
  let a = 0x811c9dc5, b = 0x050c5d1f;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x01000193); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + ':' + s.length;
}

// ── 준비물 확인 (없으면 건너뛸 이유)
function findCaddy() {
  const e = process.env.PT_CADDY || '';
  if (e) return existsSync(e) ? e : '';
  try { return execFileSync('sh', ['-c', 'command -v caddy'], { encoding: 'utf8' }).trim(); } catch { return ''; }
}
export const CADDY = findCaddy();
function findPlaywright() {
  const c = [process.env.PT_PLAYWRIGHT_MODULES, path.join(SRC, 'server/node_modules'), path.join(SRC, 'node_modules'), '/opt/node-tools/node_modules'].filter(Boolean);
  for (const d of c) if (existsSync(path.join(d, 'playwright/package.json'))) return d;
  return '';
}
export const PW_MODULES = findPlaywright();
const rd = f => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
const MY_PGRP = (() => { const st = rd('/proc/self/stat'); return +st.slice(st.lastIndexOf(')') + 2).split(' ')[2] || -1; })();
export function why228() {
  if (!CADDY) return 'Caddy 없음 (PT_CADDY=/path/to/caddy 로 켬)';
  if (!PW_MODULES) return 'playwright 없음 (PT_PLAYWRIGHT_MODULES=…/node_modules)';
  const runner = rd(path.join(SRC, 'server/runner.mjs')), cf = rd(path.join(SRC, 'relay/Caddyfile'));
  if (!/srv-5/.test(runner) || !existsSync(path.join(SRC, 'server/mode.mjs')) || !existsSync(path.join(SRC, 'server/stream.mjs'))) return 'v228 서버(srv-5 runner · mode.mjs · stream.mjs)가 아직 없음 (합친 뒤 돌리세요 · PT_V228_SRC 로 다른 폴더 지정 가능)';
  if (!/srv-5/.test(cf) || !/\/srv\/stream/.test(cf) || !/pt_srvmode/.test(cf)) return 'v228 Caddyfile(srv-5 · /srv/stream · pt_srvmode)이 아직 없음';
  return false;
}
export const SKIP = why228();

function hreq(port, method, p, { headers = {}, body = null, timeout = 15e3 } = {}) {
  return new Promise((ok, no) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { ...(body != null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const t = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(t); } catch { /* 글 */ } ok({ status: res.statusCode, json: j, text: t, headers: res.headers }); });
      res.on('error', no);
    });
    r.setTimeout(timeout, () => r.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    r.on('error', no); if (body != null) r.write(body); r.end();
  });
}

// ── 크롬이 여는 가짜 앱 (ptSrv proto 2) · 지시는 /ctl/poll 로 받음 (시험 → 페이지) · 저장은 localStorage
//  🔧 z5회차: 크롬은 localStorage 를 늦게(수십 초 뒤에도 안) 디스크에 씀 → SIGKILL 이면 잃을 수 있음 · 진짜 앱처럼 보유·주문 기록이 바뀌면 __ptDurable 로 바로 사본 (매수는 그 뒤에 보냄)
const PAGE_JS = String.raw`
(() => {
const Q = new URLSearchParams(location.search), RELAY = Q.get('relay') || '';
const LS = localStorage;
${fnv2.toString()}
const mem = { keys: {}, modeOn: false, running: false, exitOnly: false, frozen: false, inflight: 0, prices: {}, cfg: {}, sess: Math.random().toString(36).slice(2, 10), cmds: [], beat: Date.now(), stopBusy: false };
globalThis.__fake = mem;
const get = k => { try { return JSON.parse(LS.getItem('pt.' + k)); } catch { return null; } };
const put = (k, v) => LS.setItem('pt.' + k, JSON.stringify(v));
const emit = ev => { try { const f = globalThis.__ptEmit; if (f) Promise.resolve(f(JSON.stringify(ev))).catch(() => {}); } catch (e) {} };
const delay = ms => new Promise(r => setTimeout(r, +ms || 0));
const state = () => { const s = get('state'); return s && Array.isArray(s.positions) ? s : { positions: [], orderIntents: [] }; };
const P = p => ({ m: p.market, n: String(p.market).replace('KRW-', ''), q: p.qty, e: p.entry, s: p.stop, tg: p.target || 0, via: p.via || 'meet', o: p.openedAt || 0 });
let durP = Promise.resolve(true);
const dur = () => { const raw = LS.getItem('pt.state'); const f = globalThis.__ptDurable; if (!f || mem.cfg.noDurable || typeof raw !== 'string') return durP; durP = durP.then(() => f(raw)).then(r => r === true, () => false); return durP; };
function saveState(st) { st.savedAt = Date.now(); put('state', st); dur(); emit({ t: 'st', d: { pos: st.positions.map(P), intents: (st.orderIntents || []).length } }); }
function jadd(x) { const j = get('journal') || []; j.push({ at: Date.now(), ...x }); put('journal', j); }
const canOrder = () => mem.modeOn && mem.running && !mem.frozen;
const ordOf = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function order(side, m, qty) {
  const h = { 'content-type': 'application/json', 'x-relay-key': mem.keys.relayKey || '', 'x-pt-side': side, 'x-pt-dev': 'srv' };
  h['x-pt-ord'] = ordOf({ s: side, m, t: side === 'bid' ? 'price' : 'market', ct: Date.now() });
  if (mem.keys.fenceTok) h['x-pt-fence'] = mem.keys.fenceTok;
  const body = JSON.stringify({ market: m, side, ord_type: side === 'bid' ? 'price' : 'market', price: side === 'bid' ? '5000' : null, volume: side === 'ask' ? String(qty) : null, pt_tag: 'srv:' + mem.sess });
  mem.inflight++;
  { const st = state(); st.orderIntents = [...(st.orderIntents || []), m]; st.savedAt = Date.now(); put('state', st); }
  if (side === 'bid' && (await dur()) !== true && globalThis.__ptDurable && !mem.cfg.noDurable) { mem.inflight--; const st = state(); st.orderIntents = (st.orderIntents || []).filter(x => x !== m); put('state', st); return { status: 0, err: 'durable' }; }
  try { const r = await fetch(RELAY + '/v1/orders', { method: 'POST', headers: h, body }); const j = await r.json().catch(() => null); return { status: r.status, name: j && j.error && j.error.name || '', uuid: j && j.uuid || '' }; }
  catch (e) { return { status: 0, err: String(e && e.message || e) }; }
  finally { mem.inflight--; const st = state(); st.orderIntents = (st.orderIntents || []).filter(x => x !== m); put('state', st); }
}
async function buy(m) {
  if (!canOrder() || mem.exitOnly) return { refused: true, why: !mem.modeOn ? 'mode' : !mem.running ? 'stopped' : mem.frozen ? 'frozen' : 'exitOnly' };
  const px = mem.prices[m] || 100;
  const r = await order('bid', m, 1);
  if (r.status === 201) {
    const st = state(); st.positions.push({ market: m, qty: 1, entry: px, stop: +(px * 0.9).toFixed(4), openedAt: Date.now(), via: 'meet' }); saveState(st); await durP;
    jadd({ s: 'B', m, q: 1, px }); emit({ t: 'trade', d: { s: 'B', m, n: m.replace('KRW-', ''), q: 1, px } });
  }
  return r;
}
async function sell(m, why) {
  const st = state(), p = st.positions.find(x => x.market === m);
  if (!p) return { none: true };
  if (!mem.modeOn || mem.frozen || !mem.running) return { refused: true };
  const r = await order('ask', m, p.qty);
  if (r.status === 201) {
    const s2 = state(); s2.positions = s2.positions.filter(x => x.market !== m); saveState(s2); await durP;
    jadd({ s: 'S', m, q: p.qty, why }); emit({ t: 'trade', d: { s: 'S', m, n: m.replace('KRW-', ''), q: p.qty, px: mem.prices[m] || 0, why } });
  }
  return r;
}
setInterval(async () => {
  mem.beat = Date.now();
  if (mem.stopBusy || !canOrder()) return;
  mem.stopBusy = true;
  try { for (const p of state().positions) { const px = mem.prices[p.market]; if (px != null && px <= p.stop) await sell(p.market, 'stop'); } } finally { mem.stopBusy = false; }
}, 150);
globalThis.ptSrv = {
  proto: 2,
  status() { return { ok: true, running: mem.running, mode: 'live', beatAt: mem.beat, positions: state().positions.map(p => ({ market: p.market, qty: p.qty, stop: p.stop, px: mem.prices[p.market] != null ? mem.prices[p.market] : p.entry })), intents: mem.inflight, auto: false, kill: false }; },
  idle() { return mem.inflight === 0 && !mem.stopBusy; },
  snap() { return { pos: state().positions.map(P), run: { on: mem.running, auto: false, kill: false, noBuy: mem.exitOnly, exitOnly: mem.exitOnly }, intents: mem.inflight, logs: [] }; },
  stateH() { return fnv2(LS.getItem('pt.state') || ''); },
  dump() { const o = {}; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (!k || !k.startsWith('pt.')) continue; const v = LS.getItem(k); o[k.slice(3)] = { h: fnv2(v), size: v.length }; } return o; },
  read(k) { return LS.getItem('pt.' + k); },
  async adopt(a) {
    mem.cmds.push(['adopt']);
    await delay(mem.cfg.adoptDelay);
    if (mem.cfg.adoptFail) return { ok: false, msg: 'fake adopt fail' };
    mem.running = false;
    const h = {};
    for (const it of (a && a.items) || []) { LS.setItem('pt.' + it.k, it.raw); h[it.k] = fnv2(it.raw); }
    if (mem.cfg.adoptBad) h.state = '0000000000000000:1';
    return { ok: true, h };
  },
  async start(run) {
    mem.cmds.push(['start']);
    await delay(mem.cfg.startDelay);
    if (!mem.modeOn) return { ok: false, msg: '☁️ 서버 모드가 꺼져 있어요' };
    mem.running = !!(run && run.run !== undefined ? run.run : true); mem.exitOnly = false; mem.frozen = false;
    put('run', { run: mem.running, auto: false, kill: false });
    return { ok: true };
  },
  park() { mem.cmds.push(['park']); mem.running = false; mem.frozen = false; mem.exitOnly = false; return { ok: true }; },
  mode(on) { mem.modeOn = !!on; if (!on) mem.running = false; return { ok: true }; },
  async audit() {
    const r = await fetch(RELAY + '/v1/accounts', { headers: { 'x-relay-key': mem.keys.relayKey || '' } });
    const accounts = await r.json().catch(() => []);
    return { ok: true, pos: state().positions.map(p => ({ m: p.market, q: p.qty })), accounts, intents: [], prices: mem.prices };
  },
  async cmd(n, a) {
    mem.cmds.push([n, a]);
    if (['start', 'resume', 'auto', 'analyze'].includes(n) && !mem.modeOn) return { ok: false, msg: '☁️ 서버 모드가 꺼져 있어요' };
    if (n === 'start' || n === 'resume') { mem.running = true; return { ok: true, run: { on: true } }; }
    if (n === 'stop') { mem.running = false; return { ok: true, run: { on: false } }; }
    if (n === 'exitOnly') { mem.exitOnly = !(a && a.on === false); mem.frozen = false; return { ok: true }; }
    if (n === 'undrain') { mem.exitOnly = false; mem.frozen = false; return { ok: true }; }
    if (n === 'drain') { mem.exitOnly = true; return { ok: true }; }
    if (n === 'sell') { const r = await sell(a && a.m, 'owner'); return { ok: r.status === 201, msg: 'sell ' + (r.status || '') }; }
    if (n === 'extsell') { const st = state(); const had = st.positions.some(p => p.market === (a && a.m)); st.positions = st.positions.filter(p => p.market !== (a && a.m)); if (had) { saveState(st); jadd({ s: 'S', m: a.m, via: 'sos' }); } return { ok: true }; }
    return { ok: true, msg: n };
  },
  // ☁️ 끄기 = 전부 팔기 (srv-5.1): 앱 srvhost 와 같은 모양 · cfg.stuckCancel 취소 안 됨 · cfg.failSell [m] 매도 확인 못 함
  offPos() { const st = state(); return { ok: true, positions: st.positions.map(p => ({ id: p.market, m: p.market, q: p.qty, px: mem.prices[p.market] || p.entry })), intents: mem.inflight, intentMk: (st.orderIntents || []).slice(0, 20), markets: [] }; },
  async offCancel(a) { mem.cmds.push(['offCancel']); const ms = (a && a.markets) || []; const left = mem.cfg.stuckCancel ? ms.filter(m => m === mem.cfg.stuckCancel) : []; return { ok: true, left: left.length, markets: left }; },
  async offSell(a) {
    mem.cmds.push(['offSell', a && a.id]);
    const st = state(), p = st.positions.find(x => x.market === (a && a.id));
    if (!p) return { ok: true, gone: true };
    const px = mem.prices[p.market] || p.entry, krw = p.qty * px;
    if (krw < ((a && a.dustKrw) || 5000)) { st.positions = st.positions.filter(x => x !== p); saveState(st); jadd({ s: 'S', m: p.market, q: p.qty, why: 'srvoff', gone: true }); return { ok: true, dust: true, krw }; }
    if ((mem.cfg.failSell || []).includes(p.market)) return { ok: false, msg: 'fake 확인 못 함' };
    const r = await sell(p.market, 'srvoff');
    return r.status === 201 ? { ok: true, sold: true, krw } : { ok: false, msg: 'sell ' + (r.status || '') + ' ' + (r.name || '') };
  },
  async offVerify(a) {
    const held = state().positions.map(p => p.market);
    if (mem.cfg.stuckCancel) held.push(mem.cfg.stuckCancel);
    return { ok: !held.length && !mem.inflight, held, intents: mem.inflight };
  },
  secrets(o) { Object.assign(mem.keys, o || {}); const s = get('settings') || { mode: 'live' }; put('settings', { ...s, ...(o || {}) }); return true; },
};
async function run(op) {
  if (op.op === 'buy') return buy(op.m);
  if (op.op === 'sell') return sell(op.m, 'test');
  if (op.op === 'say') { emit({ t: 'ui', f: 'say', a: ['BLITZ', op.x] }); return { ok: true }; }
  if (op.op === 'info') return { mem: { modeOn: mem.modeOn, running: mem.running, exitOnly: mem.exitOnly, frozen: mem.frozen, inflight: mem.inflight, cmds: mem.cmds.slice(-50), sess: mem.sess }, state: state(), run: get('run'), settings: get('settings') };
  if (op.op === 'write') { put(op.k, op.v); if (op.k === 'state') saveState(op.v); return { ok: true }; }
  return { bad: op.op };
}
async function poll() {
  try {
    const r = await fetch('ctl/poll?sess=' + mem.sess, { cache: 'no-store' });
    const j = await r.json();
    mem.prices = j.prices || {}; mem.cfg = j.cfg || {};
    for (const op of j.ops || []) run(op).then(x => x, e => ({ err: String(e && e.message || e) })).then(x => fetch('ctl/done', { method: 'POST', body: JSON.stringify({ id: op.id, r: x }) }).catch(() => {}));
  } catch (e) {}
  setTimeout(poll, 100);
}
fetch('ctl/hello?sess=' + mem.sess).catch(() => {});
poll();
})();
`;
const PAGE_HTML = '<!doctype html><html><head><meta charset="utf-8"><title>pt fake</title></head><body>fake<script src="app.js"></script></body></html>';

export class World {
  // o: { timescale, mem (%), noTg }
  async start(o = {}) {
    this.o = o;
    this.root = mkdtempSync(path.join(tmpdir(), 'pt228-'));
    for (const d of ['lib', 'fence', 'relay', 'home', 'srv']) mkdirSync(path.join(this.root, d), { recursive: true });
    const F = n => path.join(this.root, n);
    this.flagDir = F('fence'); this.flag = path.join(this.flagDir, 'mode-on'); this.lib = F('lib'); this.profile = path.join(this.lib, 'profile');
    writeFileSync(F('srv-token'), TOKEN);
    writeFileSync(F('fence-token'), FENCE_TOK);
    const sec = { ...SECRETS }; if (o.noTg) { delete sec.tgToken; delete sec.tgChat; }
    writeFileSync(F('secrets.json'), JSON.stringify(sec));
    this.phoneLog = path.join(this.root, 'relay', 'phone.log');
    this.tgFile = F('tg.jsonl'); this.memFile = F('mem');
    if (o.mem) writeFileSync(this.memFile, String(o.mem));
    [this.P, this.U, this.R, this.Fp, this.A] = await Promise.all([freePort(), freePort(), freePort(), freePort(), freePort()]);
    // 가짜 빗썸
    const bit = this.bit = { log: [], delayNext: 0, n: 0, bal: {}, leaks: [] };
    this.bitSrv = http.createServer((q, s) => {
      const parts = []; q.on('data', c => parts.push(c)); q.on('end', async () => {
        const body = Buffer.concat(parts).toString(); const t0 = Date.now();
        const leaked = Object.keys(q.headers).filter(h => h.startsWith('x-pt-') || h === 'x-relay-key');
        if (leaked.length) bit.leaks.push({ url: q.url, leaked });
        if (q.method === 'GET' && q.url.startsWith('/v1/accounts')) {
          s.writeHead(200, { 'content-type': 'application/json' });
          return s.end(JSON.stringify([{ currency: 'KRW', balance: '1000000', locked: '0', unit_currency: 'KRW' }, ...Object.entries(bit.bal).map(([c, v]) => ({ currency: c, balance: String(v), locked: '0', unit_currency: 'KRW' }))]));
        }
        if (q.method !== 'GET') {
          const d = bit.delayNext; bit.delayNext = 0;
          let b = {}; try { b = JSON.parse(body); } catch { /* 빈 본문 */ }
          const uuid = 'u' + (++bit.n);
          const rec = { recvAt: t0, at: 0, method: q.method, url: q.url, side: b.side, market: b.market, volume: b.volume, tag: b.pt_tag || '', uuid, done: false };
          bit.log.push(rec);
          if (d) await sleep(d);
          rec.at = Date.now(); rec.done = true;
          if (q.method === 'POST' && b.market) { const c = b.market.split('-')[1]; bit.bal[c] = (bit.bal[c] || 0) + (b.side === 'bid' ? 1 : -(+b.volume || 1)); if (Math.abs(bit.bal[c]) < 1e-9) delete bit.bal[c]; }
          try { s.writeHead(q.method === 'POST' ? 201 : 200, { 'content-type': 'application/json' }); s.end(JSON.stringify({ uuid })); } catch { /* 끊김 */ }
          return;
        }
        s.writeHead(200, { 'content-type': 'application/json' }); s.end('[]');
      });
    }).listen(this.U, '127.0.0.1');
    // 가짜 앱 페이지 + 지시 통로
    const pg = this.pg = { prices: {}, cfg: {}, ops: [], wait: new Map(), n: 0, hellos: [], polls: 0 };
    this.pageSrv = http.createServer((q, s) => {
      const parts = []; q.on('data', c => parts.push(c)); q.on('end', () => {
        const u = new URL(q.url, 'http://x');
        const send = (code, type, body) => { s.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); s.end(body); };
        if (u.pathname === '/app/' || u.pathname === '/app/index.html') return send(200, 'text/html; charset=utf-8', PAGE_HTML);
        if (u.pathname === '/app/app.js') return send(200, 'text/javascript; charset=utf-8', PAGE_JS);
        if (u.pathname === '/app/sw.js') return send(200, 'text/javascript', "const V = 'pt-v228-fake';\n");
        if (u.pathname === '/app/ctl/hello') { pg.hellos.push({ at: Date.now(), sess: u.searchParams.get('sess') }); return send(200, 'application/json', '{}'); }
        if (u.pathname === '/app/ctl/poll') { pg.polls++; pg.lastPoll = Date.now(); const ops = pg.ops.splice(0); for (const op of ops) pg.wait.get(op.id)?.sent?.(); return send(200, 'application/json', JSON.stringify({ prices: pg.prices, cfg: pg.cfg, ops })); }
        if (u.pathname === '/app/ctl/done') { let j = {}; try { j = JSON.parse(Buffer.concat(parts).toString()); } catch { /* 그대로 */ } const w = pg.wait.get(j.id); if (w) { pg.wait.delete(j.id); w.ok(j.r); } return send(200, 'application/json', '{}'); }
        send(404, 'text/plain', 'nf');
      });
    }).listen(this.A, '127.0.0.1');
    // Caddy
    const env = { ...process.env, HOME: F('home'), XDG_DATA_HOME: F('home'), XDG_CONFIG_HOME: F('home'), SITE: `http://127.0.0.1:${this.P}`, RELAY_KEY: KEY, APP_ORIGIN: `http://127.0.0.1:${this.A}`, UPSTREAM: `http://127.0.0.1:${this.U}`, PT_FLAG_DIR: this.flagDir, PT_FENCE_TOKEN_FILE: F('fence-token'), PT_RUNNER: `127.0.0.1:${this.R}`, PT_FB_PORT: String(this.Fp), PT_TOKEN_FILE: F('srv-token'), PT_FB_LOG: this.phoneLog };
    this.caddy = spawn(CADDY, ['run', '--config', path.join(SRC, 'relay/Caddyfile'), '--adapter', 'caddyfile'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    this.caddyLog = ''; this.caddy.stderr.on('data', d => { this.caddyLog += d; });
    for (let i = 0; i < 150; i++) { try { if ((await this.req('GET', '/health')).status === 200) break; } catch { /* 켜지는 중 */ } await sleep(100); }
    // runner 사본 (playwright 를 찾게 node_modules 연결 · 소스는 그대로)
    for (const f of readdirSync(path.join(SRC, 'server'))) if (/\.(mjs|json)$/.test(f)) copyFileSync(path.join(SRC, 'server', f), path.join(this.root, 'srv', f));
    symlinkSync(PW_MODULES, path.join(this.root, 'srv', 'node_modules'), 'dir');
    await this.startRunner();
    return this;
  }
  runnerEnv(extra = {}) {
    const F = n => path.join(this.root, n);
    return {
      ...process.env, HOME: F('home'), APP_URL: `http://127.0.0.1:${this.A}/app/?relay=${encodeURIComponent(`http://127.0.0.1:${this.P}`)}`,
      PT_PROFILE: this.profile, PT_SECRETS: F('secrets.json'), PT_TOKEN: F('srv-token'), PT_FENCE_TOKEN: F('fence-token'), PT_FLAG_DIR: this.flagDir,
      PT_FB_LOG: this.phoneLog, PT_REBOOT_FILE: F('reboot-required'),
      PT_TEST_PORT: String(this.R), PT_TEST_TIMESCALE: String(this.o.timescale ?? 1 / 30), PT_TEST_TG: this.tgFile, PT_TEST_MEM: this.memFile, ...extra,
    };
  }
  // 진짜 runner (자식 · 자기 프로세스 묶음) · 페이지가 열리고 /srv/status 가 proto 2 일 때까지 기다림
  async startRunner(extra = {}, { waitReady = true } = {}) {
    const out = path.join(this.root, 'runner.log');
    const fd = (await import('node:fs')).openSync(out, 'a');
    this.runner = spawn(process.execPath, ['--import', path.join(HERE, 'v228shim.mjs'), path.join(this.root, 'srv', 'runner.mjs')], { env: this.runnerEnv(extra), stdio: ['ignore', fd, fd], detached: true });
    this.runnerStarts = (this.runnerStarts || 0) + 1;
    if (!waitReady) return true;
    return this.waitReady();
  }
  async waitReady(ms = 45e3) {
    const r = await this.waitFor(async () => { const s = await this.srv('GET', '/status'); return s.status === 200 && s.json?.proto === 2 && s.json?.ok !== false ? s.json : null; }, ms, 250);
    if (!r) throw new Error('runner/페이지가 안 켜짐\n' + this.runnerLog().slice(-3000));
    return r;
  }
  req(method, p, { headers = {}, body = null, timeout } = {}) { return hreq(this.P, method, p, { headers: { 'x-relay-key': KEY, origin: `http://127.0.0.1:${this.A}`, ...headers }, body: body == null ? null : typeof body === 'string' ? body : JSON.stringify(body), timeout }); }
  srv(method, p, body, o = {}) { return this.req(method, '/srv' + p, { body, ...o }); }
  fence() { return this.req('GET', '/pt/fence').then(r => r.text.trim()); }
  async waitFor(fn, ms = 20e3, step = 200) { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await fn(); if (v) return v; } catch { /* 다시 */ } await sleep(step); } return v; }
  // ── 가짜 앱에 지시 (페이지가 0.1초마다 가져감)
  page(op, args = {}, ms = 15e3) {
    const id = ++this.pg.n;
    return new Promise(ok => {
      const t = setTimeout(() => { this.pg.wait.delete(id); ok({ lost: true }); }, ms);
      this.pg.wait.set(id, { ok: r => { clearTimeout(t); ok(r); } });
      this.pg.ops.push({ id, op, ...args });
    });
  }
  price(o) { Object.assign(this.pg.prices, o); }
  // 페이지가 새 설정을 받을 때까지 (0.1초마다 가져감)
  async pageCfg(o) { Object.assign(this.pg.cfg, o); const n = this.pg.polls; await this.waitFor(() => this.pg.polls >= n + 2, 5e3, 20); }
  srvBuy(m) { return this.page('buy', { m }); }
  pageInfo() { return this.page('info'); }
  get bids() { return this.bit.log.filter(x => x.method === 'POST' && x.side === 'bid'); }
  get asks() { return this.bit.log.filter(x => x.method === 'POST' && x.side === 'ask'); }
  // ── 프로세스 (systemd KillMode=mixed 흉내: SIGTERM 은 runner 만 · 그 뒤 남은 크롬은 SIGKILL · SIGKILL 은 묶음 전체)
  // 크롬 프로세스: 프로필 경로가 든 것 + 그 프로세스 묶음(playwright 는 크롬을 따로 묶음으로 띄움 · 자식은 같은 묶음)
  procs() {
    const out = [];
    for (const d of readdirSync('/proc')) {
      if (!/^\d+$/.test(d)) continue;
      let c = '', st = ''; try { c = readFileSync(`/proc/${d}/cmdline`, 'utf8'); st = readFileSync(`/proc/${d}/stat`, 'utf8'); } catch { continue; }
      const f = st.slice(st.lastIndexOf(')') + 2).split(' '); // state ppid pgrp …
      if (f[0] === 'Z') continue;
      out.push({ pid: +d, c, pgrp: +f[2] });
    }
    return out;
  }
  chromePids({ main = false } = {}) {
    const ps = this.procs();
    const mains = ps.filter(p => p.c.includes(this.profile) && !p.c.includes('--type='));
    if (main) return mains.map(p => p.pid);
    const groups = new Set(mains.map(p => p.pgrp).concat(this.chromeGroups || []));
    return ps.filter(p => p.c.includes(this.profile) || groups.has(p.pgrp)).map(p => p.pid);
  }
  async killChrome(sig = 'SIGKILL') {
    const ps = this.procs();
    const mains = ps.filter(p => p.c.includes(this.profile) && !p.c.includes('--type='));
    this.chromeGroups = [...new Set([...(this.chromeGroups || []), ...mains.map(p => p.pgrp)])].filter(g => g > 1 && g !== process.pid && g !== MY_PGRP);
    for (const p of mains) { try { process.kill(p.pid, sig); } catch { /* 이미 꺼짐 */ } }
    for (const g of this.chromeGroups) { if (g !== this.runner?.pid) { try { process.kill(-g, 'SIGKILL'); } catch { /* 이미 */ } } }
    await this.waitFor(() => this.chromePids().length === 0, 10e3, 100);
    for (const p of this.chromePids()) { try { process.kill(p, 'SIGKILL'); } catch { /* 이미 */ } }
    this.chromeGroups = [];
  }
  runnerAlive() { const r = this.runner; return !!(r && r.exitCode == null && r.signalCode == null); }
  async killRunner(sig = 'SIGKILL', { maxMs = 45e3 } = {}) {
    const r = this.runner; if (!this.runnerAlive()) { await this.killChrome(); return; }
    const p = new Promise(ok => r.once('exit', ok));
    try { process.kill(r.pid, 'SIGCONT'); } catch { /* 그대로 */ }
    if (sig === 'SIGKILL') { try { process.kill(-r.pid, 'SIGKILL'); } catch { r.kill('SIGKILL'); } }
    else r.kill(sig);
    const t = setTimeout(() => { try { process.kill(-r.pid, 'SIGKILL'); } catch { /* 그대로 */ } }, maxMs);
    await p; clearTimeout(t);
    await this.killChrome();
  }
  stopRunner() { process.kill(this.runner.pid, 'SIGSTOP'); }
  contRunner() { try { process.kill(this.runner.pid, 'SIGCONT'); } catch { /* 꺼짐 */ } }
  // ── 파일
  runnerLog() { return rd(path.join(this.root, 'runner.log')); }
  modeJson() { try { return JSON.parse(readFileSync(path.join(this.lib, 'mode.json'), 'utf8')); } catch { return null; } }
  tg() { return rd(this.tgFile).split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return { text: l }; } }); }
  setMem(pct) { writeFileSync(this.memFile, String(pct)); }
  phoneLogLines() { return rd(this.phoneLog).split('\n').filter(Boolean); }
  // 디스크에 남은 모든 글 (키가 새는지 볼 때) · 크롬 프로필은 빼고 (서버 앱 저장소 = 키를 갖는 곳)
  diskText() {
    const out = [];
    const walk = d => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (p.startsWith(this.profile) || p === path.join(this.root, 'srv') || p === path.join(this.root, 'secrets.json') || p === path.join(this.root, 'srv-token') || p === path.join(this.root, 'fence-token') || p === path.join(this.root, 'home')) continue; let s; try { s = statSync(p); } catch { continue; } if (s.isDirectory()) walk(p); else if (s.size < 8e6) out.push([p, rd(p)]); } };
    walk(this.root);
    return out;
  }
  phone(dev = PH) { return new Phone(this, dev); }
  async stop() {
    this.contRunner();
    for (const s of this.streams || []) s.close();
    try { await this.killRunner('SIGKILL'); } catch { /* 그대로 */ }
    if (this.caddy && this.caddy.exitCode == null) { this.caddy.kill('SIGTERM'); await new Promise(ok => this.caddy.once('exit', ok)); }
    for (const s of [this.bitSrv, this.pageSrv]) { s.closeAllConnections?.(); await new Promise(ok => s.close(ok)); }
    if (process.env.CHAOS_KEEP) console.error('CHAOS_KEEP ' + this.root); else { try { rmSync(this.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { console.error('지우기 실패 ' + this.root + ' ' + e.code); } }
  }
}

// ── 실시간 스트림 받는 쪽 (가짜 폰 · 진짜 Caddy 를 지남)
export class Stream {
  constructor(w, dev, { boot = '', since = '' } = {}) {
    this.w = w; this.dev = dev; this.frames = []; this.bytes = 0; this.raw = ''; this.closed = false; this.status = 0; this.openAt = Date.now();
    (w.streams ||= []).push(this);
    const q = `/srv/stream?v=1&dev=${encodeURIComponent(dev)}&boot=${encodeURIComponent(boot)}&since=${encodeURIComponent(since)}&at=${Date.now()}`;
    this.ready = new Promise(ok => {
      this.req = http.request({ host: '127.0.0.1', port: w.P, method: 'GET', path: q, headers: { 'x-relay-key': KEY, origin: `http://127.0.0.1:${w.A}` } }, res => {
        this.status = res.statusCode; this.headers = res.headers; this.res = res;
        res.setEncoding('utf8');
        let buf = '';
        res.on('data', c => {
          this.bytes += Buffer.byteLength(c); this.raw += c; buf += c;
          let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line) continue; let f; try { f = JSON.parse(line); } catch { f = { t: '?bad', line }; } f._rx = Date.now(); f._len = Buffer.byteLength(line); this.frames.push(f); if (f.t === 'hi') this.hi = f; }
        });
        res.on('end', () => { this.closed = true; });
        res.on('error', () => { this.closed = true; });
        res.on('close', () => { this.closed = true; });
        ok(this);
      });
      this.req.on('error', e => { this.err = e; this.closed = true; ok(this); });
      this.req.end();
    });
  }
  async waitFrame(pred, ms = 10e3) { const t = Date.now(); while (Date.now() - t < ms) { const f = this.frames.find(pred); if (f) return f; if (this.closed && !this.frames.find(pred)) { await sleep(50); if (!this.frames.find(pred)) return null; } await sleep(20); } return this.frames.find(pred) || null; }
  get boot() { return this.hi?.d?.boot || ''; }
  get lastQ() { let q = 0; for (const f of this.frames) { if (Number.isInteger(f.q)) q = Math.max(q, f.q); if (f.t === 'hb' && Number.isInteger(f.d?.q)) q = Math.max(q, f.d.q); } return q; }
  seqs() { return this.frames.filter(f => Number.isInteger(f.q) && f.t !== 'snap').map(f => f.q); }
  close() { try { this.req?.destroy(); } catch { /* 그대로 */ } this.closed = true; }
}

// ── 가짜 폰 (v228 계약 그대로 · 주문은 X-PT-Side/X-PT-Ord/X-PT-Dev · 표 없음)
export class Phone {
  constructor(w, dev) { this.w = w; this.dev = dev; this.n = 0; }
  stream(o) { return new Stream(this.w, this.dev, o).ready; }
  ordHdr(side, m, extra = {}) { return b64u(JSON.stringify({ s: side, m, t: side === 'bid' ? 'price' : 'market', ct: Date.now(), ...extra })); }
  // side: 'bid'|'ask' · o: { ord: false (헤더 없음) · sideHdr · ordSide (X-PT-Ord 의 s) · fence (표를 붙임) }
  async order(side, m, o = {}) {
    const h = { 'x-pt-dev': this.dev };
    if (o.ord !== false) { h['x-pt-side'] = o.sideHdr || side; h['x-pt-ord'] = this.ordHdr(o.ordSide || side, m); }
    if (o.fence !== undefined) h['x-pt-fence'] = o.fence;
    const r = await this.w.req('POST', '/v1/orders', { headers: h, body: { market: m, side, ord_type: side === 'bid' ? 'price' : 'market', price: side === 'bid' ? '5000' : null, volume: side === 'ask' ? String(o.volume ?? 1) : null, pt_tag: 'phone:' + this.dev } });
    return { status: r.status, name: r.json?.error?.name || '', uuid: r.json?.uuid || '' };
  }
  async cancel(uuid, o = {}) {
    const h = { 'x-pt-dev': this.dev, 'x-pt-side': 'del', 'x-pt-ord': b64u(JSON.stringify({ u: uuid, ct: Date.now() })) };
    if (o.fence !== undefined) h['x-pt-fence'] = o.fence;
    const r = await this.w.req('DELETE', '/v1/order?uuid=' + uuid, { headers: h });
    return { status: r.status, name: r.json?.error?.name || '' };
  }
  cid() { return this.dev.slice(0, 8) + '-' + (++this.n).toString(36); }
  async cmd(cmd, arg = null, cid = this.cid()) { const r = await this.w.srv('POST', '/cmd', { cmd, arg, cid, dev: this.dev }); return { status: r.status, ...(r.json || {}), cid }; }
  // ── ☁️ 켜기 (폰 → 서버): prep → put(gz 조각) → on · items = {k: 값(객체)}
  static items({ positions = [], run = { run: true, auto: false, kill: false }, extra = {} } = {}) {
    return {
      state: JSON.stringify({ positions, orderIntents: [], savedAt: Date.now() }),
      run: JSON.stringify(run),
      settings: JSON.stringify({ mode: 'live', maxBuys: 3 }),
      journal: JSON.stringify([{ at: 1, s: 'B', m: 'KRW-OLD', q: 1 }]),
      ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])),
    };
  }
  sid() { return randomBytes(8).toString('hex'); }
  async prepOn(sid, est = 1000) { return (await this.w.srv('POST', '/mode/prep', { dir: 'on', sid, dev: this.dev, est })).json; }
  async put(sid, k, raw, { part = 48e3 * 0.7, gz = true, badHash = false, only = null } = {}) {
    const buf = gz ? gzipSync(Buffer.from(raw, 'utf8')) : Buffer.from(raw, 'utf8');
    const step = Math.max(1, Math.floor(part)), n = Math.max(1, Math.ceil(buf.length / step));
    const h = badHash ? fnv2(raw + 'x') : fnv2(raw);
    let last = null;
    for (let i = 0; i < n; i++) {
      if (only && !only.includes(i)) continue;
      const r = await this.w.srv('POST', '/migr/put', { sid, k, i, n, h, enc: gz ? 'gz' : 'raw', b: buf.subarray(i * step, (i + 1) * step).toString('base64url') });
      last = r.json || { status: r.status };
      if (last.ok === false) return last;
    }
    return last;
  }
  async have(sid) { return (await this.w.srv('GET', `/migr/have?sid=${sid}`)).json; }
  async commitOn(sid, items) { const manifest = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, fnv2(v)])); return (await this.w.srv('POST', '/mode/on', { sid, manifest, stateH: manifest.state }, { timeout: 60e3 })).json; }
  //  🔧 'ON = 0개일 때만': 폰은 보유 0 으로만 켬 → o.positions 는 켜진 뒤 서버 앱이 산 것처럼 페이지에 넣음 (시험 준비 · seed)
  async turnOn(o = {}) {
    const seed = o.positions || [];
    const r = await this.turnOn0({ ...o, positions: [] });
    if (r?.ok && r.mode === 'on' && seed.length) {
      const st = { ...((await this.w.pageInfo()).state || {}), positions: seed, orderIntents: [] };
      const x = await this.w.page('write', { k: 'state', v: st });
      if (!x?.ok) return { ok: false, step: 'seed', r: x, sid: r.sid };
    }
    return r;
  }
  async turnOn0(o = {}) {
    const items = Phone.items(o), sid = o.sid || this.sid();
    const p = await this.prepOn(sid);
    if (!p?.ok) return { ok: false, step: 'prep', r: p, sid };
    for (const [k, raw] of Object.entries(items)) { const r = await this.put(sid, k, raw); if (r?.ok === false) return { ok: false, step: 'put', r, sid }; }
    const r = await this.commitOn(sid, items);
    return { ...r, sid, items };
  }
  // ── ☁️ 끄기 (srv-5.1): POST /mode/off 하나 → 서버가 전부 팔고 끔 → 끝(/mode) 기다림 → 닫은 거래 기록(journal)만 받음
  async getRecs(sid, k, since = 0) {
    const parts = []; let n = 1, h = '';
    for (let i = 0; i < n; i++) {
      const r = (await this.w.srv('GET', `/mode/records?sid=${sid}&k=${k}&since=${since}&i=${i}`)).json;
      if (!r?.ok) return { err: r };
      n = r.n; h = r.h; parts.push(Buffer.from(r.b, 'base64url'));
    }
    const raw = gunzipSync(Buffer.concat(parts)).toString('utf8');
    return { raw, ok: fnv2(raw) === h };
  }
  async turnOff({ sid = this.sid(), wait = true, ms = 30e3 } = {}) {
    const r = (await this.w.srv('POST', '/mode/off', { sid, dev: this.dev }, { timeout: 30e3 })).json;
    if (!r?.ok) return { ok: false, step: 'off', r, sid };
    if (!wait) return { ...r, sid };
    const end = await this.w.waitFor(async () => { const m = (await this.w.srv('GET', '/mode')).json; return m && m.phase === 'idle' ? m : null; }, ms, 100);
    if (!end?.parked) return { ok: false, step: 'flatten', end, sid };
    const got = {};
    for (const k of ['journal', 'lessons', 'outcomes']) { const g = await this.getRecs(sid, k); if (g.err) return { ok: false, step: 'records', r: g.err, sid }; got[k] = g.raw; }
    return { ok: true, sid, end, got };
  }
}

// 위치 하나 (폰 state 모양 · v226.8)
export const pos = (m, { qty = 1, entry = 100, stop = 90 } = {}) => ({ market: m, qty, entry, stop, openedAt: Date.now() - 60e3, via: 'meet' });
