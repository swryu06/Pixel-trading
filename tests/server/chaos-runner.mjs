// ☁️ v228 장애 시험용 runner (자식 프로세스 · SIGSTOP·SIGKILL·SIGTERM 을 받을 수 있게)
//  진짜 ModeCtl + Hub + Mirror + CidCache + lib.handle · 크롬 대신 FakeApp (저장소는 ROOT/app.json = 크롬 프로필)
//  서버 앱의 주문은 진짜 Caddy(/v1 · X-PT-Fence)를 지나 가짜 빗썸으로
//  env: ROOT · RELAY(Caddy 주소) · PORT · RELAY_KEY · APP_FRESH=1 (크롬 프로필을 잃음) · MODE_CFG · STALL_AT(after-flag|mid-sell) · STALL_MS · WAITS (가짜 빗썸 미체결 [{uuid,market}]) · STUCK=1 (취소가 안 먹음)
import http from 'node:http';
import path from 'node:path';
import { readFileSync, writeFileSync, appendFileSync, renameSync, existsSync } from 'node:fs';
import * as L from '../../server/lib.mjs';
import { ModeCtl } from '../../server/mode.mjs';
import { Hub } from '../../server/stream.mjs';
import { Mirror } from '../../server/mirror.mjs';
import { FakeApp, MASKS, FENCE_TOK } from './harness.mjs';

const ROOT = process.env.ROOT, TOKEN = readFileSync(path.join(ROOT, 'srv-token'), 'utf8').trim();
const RELAY = process.env.RELAY, KEY = process.env.RELAY_KEY, PORT = +process.env.PORT;
const LIB = path.join(ROOT, 'lib'), FLAG = path.join(ROOT, 'fence', 'mode-on'), APPF = path.join(ROOT, 'app.json');
const LOG = path.join(ROOT, 'runner.log');
const log = s => appendFileSync(LOG, `${Date.now()} [${process.pid}] ${L.redactValues(String(s), MASKS)}\n`);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function hreq(method, p, headers, body) {
  return new Promise((ok, no) => {
    const r = http.request(RELAY + p, { method, headers: { 'x-relay-key': KEY, ...(body != null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const t = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(t); } catch { /* 글 */ } ok({ status: res.statusCode, json: j, text: t }); });
    });
    r.on('error', no); if (body != null) r.write(body); r.end();
  });
}

let hub = null, ctl = null;
const app = new FakeApp({ emit: s => hub?.ingest(s), order: q => hreq(q.method, q.path, q.headers, q.body) });
app.tok = process.env.FENCE_TOK || FENCE_TOK;
// 크롬 프로필 = 파일 (SIGKILL 에도 남음 · APP_FRESH 면 잃음)
if (!process.env.APP_FRESH && existsSync(APPF)) { try { for (const [k, v] of JSON.parse(readFileSync(APPF, 'utf8'))) app.store.set(k, v); } catch { /* 깨짐 = 잃음 */ } }
const set0 = app.store.set.bind(app.store);
app.store.set = (k, v) => { const r = set0(k, v); writeFileSync(APPF + '.t', JSON.stringify([...app.store])); renameSync(APPF + '.t', APPF); return r; };
// 페이지가 막 열림: 근무 꺼짐 · 모드 모름
app.running = false; app.modeOn = false;

const mirror = new Mirror(path.join(LIB, 'mirror'), { log, strip: o => L.stripSecrets(o), redact: s => L.redactValues(s, MASKS) }).load();
hub = new Hub({ redact: s => L.redactValues(s, MASKS), snap: async () => app.snap(), info: () => ({ mode: ctl?.frame(), ver: 'pt-v228' }) });
// 멈춤 시험: 비트를 쓴 직후 / 얼린 직후(지우기 전)에 STALL_MS 동안 멈춤 (그 사이 SIGTERM·SIGKILL)
const STALL_AT = process.env.STALL_AT || '', STALL_MS = +process.env.STALL_MS || 0;
const ad = app.adapter();
if (STALL_AT === 'after-flag') { const s0 = ad.start; ad.start = async r => { log('STALL after-flag'); await sleep(STALL_MS); return s0(r); }; }
// 끄기(전부 팔기) 중 두 번째 매도 전에 멈춤 (그 사이 SIGTERM·SIGKILL → 다시 켜지면 서버가 이어서)
if (STALL_AT === 'mid-sell') { const s0 = ad.offSell; let n = 0; ad.offSell = async x => { if (++n === 2) { log('STALL mid-sell'); await sleep(STALL_MS); } return s0(x); }; }
if (process.env.WAITS) app.bit.waits = JSON.parse(process.env.WAITS);
if (process.env.STUCK) for (const o of app.bit.waits) app.bit.stuck.add(o.uuid);
ctl = new ModeCtl({
  dir: LIB, flagFile: FLAG, mirror, app: ad, log, journalFile: path.join(LIB, 'fence.jsonl'), phoneLog: path.join(ROOT, 'phone.log'),
  alert: (t, k) => log(`ALERT ${k} ${t}`), emit: (t, d) => hub.push(t, d), hasKeys: () => true, secrets: () => MASKS,
  cfg: { offSettleMs: 5e3, offCancelWaitMs: 300, pollMs: 100, phoneLogEveryMs: 300, ...JSON.parse(process.env.MODE_CFG || '{}') },
  durable: () => durable(),
}).boot();
const cids = new L.CidCache(path.join(LIB, 'cids.json')).load();

async function durable() {
  if (!ctl.shouldTrade()) return;
  const items = [];
  for (const k of ['state', 'run', 'settings', 'journal']) { const raw = app.read(k); if (typeof raw === 'string') items.push({ k, raw }); }
  if (items.length) mirror.store(items);
}
async function afterOpen() {
  if (ctl.shouldTrade() && ctl.resumeFlatten) { await app.mode(true); app.start({ run: true, auto: false, kill: true }); log('OPEN resume-off'); ctl.resumeOff(); return; }
  if (ctl.shouldTrade()) {
    await app.mode(true);
    const mRaw = mirror.get('state'), aRaw = app.read('state');
    if (typeof mRaw === 'string' && typeof aRaw !== 'string') {
      const items = []; for (const k of ['state', 'run', 'journal', 'settings']) { const raw = mirror.get(k); if (typeof raw === 'string') items.push({ k, raw }); }
      app.adopt({ items }); log('RESTORED from mirror');
    }
    let run = null; try { run = JSON.parse(app.read('run') || 'null'); } catch { run = null; }
    app.start(run || { run: true });
    log('OPEN on');
  } else { await app.mode(false); app.park(); if (ctl.needVerify) await ctl.reverify(); log('OPEN off'); }
}
await afterOpen();

// 1초 대신 짧게: 모드 점검 · 폰 기록 합치기 · 손절 · 사본
let stopping = false;
(async function loop() { while (!stopping) { try { await ctl.tick(); } catch (e) { log('tick ' + e.message); } await sleep(200); } })();
(async function loopExits() { while (!stopping) { try { await app.exits(); } catch (e) { log('exits ' + e.message); } await sleep(150); } })();
(async function loopPhone() { while (!stopping) { try { ctl.mergePhoneLog(); } catch (e) { log('phonelog ' + e.message); } await sleep(300); } })();
(async function loopDur() { while (!stopping) { await durable().catch(() => {}); await sleep(500); } })();

const srv = http.createServer(async (req, res) => {
  let body = '';
  try { const parts = []; for await (const c of req) parts.push(c); body = Buffer.concat(parts).toString(); } catch { return; } // 끊긴 요청 (Caddy 413 등)
  const u = new URL(req.url, 'http://x');
  const J = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  try {
    if (u.pathname.startsWith('/__chaos/')) {
      if (req.headers['x-pt-srv'] || req.headers['x-forwarded-for']) return J({ err: 'no' }, 403); // Caddy 로는 못 옴
      const b = body ? JSON.parse(body) : {};
      switch (u.pathname) {
        case '/__chaos/info': return J({ pid: process.pid, mode: ctl.summary(), app: { running: app.running, modeOn: app.modeOn, exitOnly: app.exitOnly, frozen: app.frozen, pos: (app.state().positions || []).map(p => p.market) }, streams: hub.size, head: hub.head, boot: hub.boot });
        case '/__chaos/price': Object.assign(app.price, b); return J({ ok: true });
        case '/__chaos/seed': { const st = app.state(); st.positions = [...(st.positions || []), ...(b.positions || [])]; app.setState(st); await durable(); return J({ ok: true }); } // 🔧 ON=0개: 서버 앱이 산 것처럼 (시험 준비)
        case '/__chaos/buy': return J(await app.buy(b.m, b.why || 'chaos'));
        case '/__chaos/sell': return J(await app.sell(b.m, b.why || 'chaos'));
        case '/__chaos/emit': app.emit(b.t, b.extra || {}); return J({ ok: true });
        default: return J({ err: 'nf' }, 404);
      }
    }
    const r = await L.handle({ method: req.method, path: req.url, body, headers: req.headers }, {
      bridge: app.bridge(), mode: ctl, hub, cids, mirror, token: TOKEN, values: MASKS, up: () => Math.round(process.uptime()), hasKeys: () => true, tg: () => false,
      reload: async () => 'ok', update: async () => 'ok', keys: async () => 'ok', proto: () => 2,
    });
    if (r.stream) { await hub.attach(req, res, r.stream); return; }
    J(r.json, r.code);
  } catch (e) { log('ERR ' + e.stack); J({ ok: false, why: 'busy', msg: 'x' }, 500); }
});
srv.requestTimeout = 0; srv.headersTimeout = 0;
srv.listen(PORT, '127.0.0.1', () => log('listen ' + PORT));

process.on('SIGTERM', async () => {
  stopping = true;
  log('SIGTERM');
  hub.close('stop');
  app.exitOnly = true;
  for (let i = 0; i < 40 && !app.idle(); i++) await sleep(50);
  await durable().catch(() => {});
  srv.close(); process.exit(0);
});
