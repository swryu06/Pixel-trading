// 🔁 장애 시험용 runner (자식 프로세스 · SIGSTOP·SIGKILL·SIGTERM 을 받을 수 있게)
//  진짜 LeaseCtl + Mirror + lib.handle · 크롬 대신 가짜 앱(FakeApp) · 서버 앱의 주문·손절도 진짜 Caddy 를 지나 가짜 빗썸으로
//  env: ROOT · RELAY(Caddy 주소) · PORT · RELAY_KEY · LEASE_CFG · FB_LOG · STALL_AT(revoked|saved) · STALL_MS · PAGE_DELAY
import http from 'node:http';
import path from 'node:path';
import { readFileSync, appendFileSync } from 'node:fs';
import * as L from '../../server/lib.mjs';
import { LeaseCtl } from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
import { FakeApp } from './harness.mjs';

const ROOT = process.env.ROOT, TOKEN = readFileSync(path.join(ROOT, 'srv-token'), 'utf8').trim();
const RELAY = process.env.RELAY, KEY = process.env.RELAY_KEY, PORT = +process.env.PORT;
const LIB = path.join(ROOT, 'lib'), MARK = path.join(ROOT, 'fence'), FLAG = path.join(ROOT, 'etc', 'fence-on');
const LOG = path.join(ROOT, 'runner.log');
const log = s => appendFileSync(LOG, `${Date.now()} [${process.pid}] ${s}\n`);
const cfg = JSON.parse(process.env.LEASE_CFG || '{}');

function hreq(method, p, headers, body) {
  return new Promise((ok, no) => {
    const r = http.request(RELAY + p, { method, headers: { 'x-relay-key': KEY, ...(body != null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, res => {
      const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const t = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(t); } catch { /* 글 */ } ok({ status: res.statusCode, json: j, text: t }); });
    });
    r.on('error', no); if (body != null) r.write(body); r.end();
  });
}
const w = { clk: { now: Date.now }, cut: new Set() };
const srv = new FakeApp(w, { owner: 'server', dev: 'srv', name: 'srv' });
srv.price = {}; srv.events = [];
// 빗썸 본문에 누가 몇 번에서 냈는지 표 (가짜 빗썸이 적음)
w.relay = async (from, q) => {
  let body = q.body;
  if (body) { const b = JSON.parse(body); b.pt_tag = `server:${srv.L.epoch}:${b.pt_intent || ''}`; body = JSON.stringify(b); }
  return hreq(q.method, q.path + (q.method === 'DELETE' ? `&pt_tag=server:${srv.L.epoch}` : ''), q.headers, body);
};
srv.rawOrder = async (body, ord) => {
  let h; try { h = srv.headers({ ...ord, ct: Date.now() }); } catch { return { nofill: 'local' }; }
  const r = await w.relay('srv', { method: 'POST', path: '/v1/orders', headers: h, body });
  if (r.status === 409) srv.onFenced(r.json?.error?.name);
  return { status: r.status, name: r.json?.error?.name };
};
srv.buyIntent = async (m, intent) => { if (srv.drainHold) return { nofill: 'drain' }; return srv.rawOrder(JSON.stringify({ market: m, side: 'bid', ord_type: 'price', price: 5000, volume: null, pt_intent: intent }), { s: 'bid', m, t: 'price', p: 5000, v: null }); };
srv.sellIntent = async (m, intent) => srv.rawOrder(JSON.stringify({ market: m, side: 'ask', ord_type: 'market', price: null, volume: 1, pt_intent: intent }), { s: 'ask', m, t: 'market', p: null, v: 1 });
srv.onTakeover = async a => { srv.events.push({ at: Date.now(), takeover: a.epoch, fi: a.fenceIntents, why: a.why }); log(`APP takeover e${a.epoch} why=${a.why} fi=${JSON.stringify(a.fenceIntents)}`); };
// 손절 엔진: state.positions [{ m, stop, intent }] · 값이 stop 아래면 매도
let stopBusy = false;
setInterval(async () => {
  if (stopBusy || !srv.canOrder()) return;
  const st = srv.read('state'); if (!st?.positions?.length) return;
  stopBusy = true;
  try {
    for (const p of [...st.positions]) {
      const px = srv.price[p.m]; if (px == null || px > p.stop) continue;
      const r = await srv.sellIntent(p.m, 'stop:' + p.intent);
      log(`APP stop-sell ${p.m} -> ${JSON.stringify(r)}`);
      if (r.status === 201) { st.positions = st.positions.filter(x => x.m !== p.m); srv.write('state', st); }
    }
  } finally { stopBusy = false; }
}, 200);

// runner 가 임대를 바꾸는 중간에 멈춤 (fsync·스왑 멈춤 흉내) · 서버로 넘겨받는 첫 번에만
const stallAt = process.env.STALL_AT || '', stallMs = +process.env.STALL_MS || 0;
let stalled = false;
const stall = where => (prev, next) => {
  if (stalled || where !== stallAt || next.holder !== 'server' || next.epoch === prev.epoch) return;
  stalled = true; log(`STALL ${where} e${next.epoch} ${stallMs}ms`);
  const t = Date.now(); while (Date.now() - t < stallMs) { /* 멈춤 */ }
};
const mirror = new Mirror(path.join(LIB, 'mirror'), { log: s => log('M ' + s), strip: o => L.stripSecrets(o) }).load();
const ctl = new LeaseCtl({ dir: LIB, markerDir: MARK, journalFile: path.join(LIB, 'fence.jsonl'), flagFile: FLAG, fbLog: process.env.FB_LOG, mirror, app: srv.adapter(), log, alert: s => log('ALERT ' + s), hasKeys: () => true, cfg, hooks: { revoked: stall('revoked'), saved: stall('saved') } });
ctl.boot();
log(`boot lease ${JSON.stringify(ctl.lease)}`);
const bridge = { cmd: async n => ({ ok: true, msg: n }), status: async () => ({ ok: true }) };
const server = http.createServer(async (q, s) => {
  const parts = []; for await (const c of q) parts.push(c);
  const body = Buffer.concat(parts).toString();
  if (q.url.startsWith('/__chaos/')) {
    const a = body ? JSON.parse(body) : {};
    let out = {};
    if (q.url === '/__chaos/price') Object.assign(srv.price, a);
    if (q.url === '/__chaos/info') out = { lease: ctl.lease, srvL: srv.L, state: srv.read('state'), events: srv.events, mirrorHead: mirror.head, drainHold: srv.drainHold };
    if (q.url === '/__chaos/buy') out = await srv.buyIntent(a.m, a.intent);
    if (q.url === '/__chaos/sell') out = await srv.sellIntent(a.m, a.intent);
    if (q.url === '/__chaos/write') { srv.write(a.k, a.v); out = { ok: true }; }
    if (q.url === '/__chaos/busy') { srv.busyN = a.n | 0; out = { ok: true }; }
    s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify(out));
  }
  const r = await L.handle({ method: q.method, path: q.url, body, headers: q.headers }, { ctl, token: TOKEN, bridge, up: () => 1, leaseAt: () => 0, lease: async () => ({ ok: true }), values: [] });
  s.writeHead(r.code, { 'content-type': 'application/json' }); s.end(JSON.stringify(r.json));
}).listen(PORT, '127.0.0.1', () => log('listening'));
// 크롬이 켜진 뒤 runner.openPage 처럼
setTimeout(async () => { const how = await ctl.pageOpened(); log('pageOpened ' + how + ' ' + JSON.stringify(ctl.lease)); }, +(process.env.PAGE_DELAY || 200));
let stopping = false;
const loop = () => { if (stopping) return; ctl.tick().catch(e => log('tick err ' + e.message)).finally(() => setTimeout(loop, 200)); };
setTimeout(loop, 300);
// runner.mjs 처럼: 끌 때 서버가 가진 쪽이면 주문 끝 → 마지막 기록 · 펜스는 끝까지 답함
process.on('SIGTERM', async () => {
  if (stopping) return; stopping = true;
  log('SIGTERM');
  const r = await ctl.shutdown({ waitMs: 3e3 }).catch(e => ({ err: e.message }));
  log('shutdown ' + JSON.stringify(r));
  server.close();
  process.exit(0);
});
