// 🔁 v227 앞뒤 약속 맞춤 시험: 진짜 서버 쪽(LeaseCtl · Mirror · lib.handle /fence·/srv) + 진짜 앱 쪽(lease.js · sync.js · srvhost.js · bithumb.js · synccore.js)
//  가짜는 빗썸 · 크롬(서버 앱은 같은 프로세스 · 결과를 JSON 으로 주고받음) · 시계 · 엔진(작은 흉내)뿐
//  폰 근무 → 폰 조용 61초 → 서버 넘겨받음(펜스 기록 → 결과 모르는 주문) → 폰 주문 막힘 → 서버가 팔고 큰 기록 3줄 고침 → 폰 돌아옴 → 넘겨받기 → 폰이 서버 기록 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const gmem = new Map();
globalThis.localStorage = { getItem: k => gmem.has(k) ? gmem.get(k) : null, setItem: (k, v) => gmem.set(k, String(v)), removeItem: k => gmem.delete(k), clear: () => gmem.clear(), get length() { return gmem.size; }, key: i => [...gmem.keys()][i] ?? null };
const RS = await import('../../app/js/store.js');
const { makeSync } = await import('../../app/js/sync.js');
const { makeLease } = await import('../../app/js/lease.js');
const { Bithumb } = await import('../../app/js/bithumb.js');
const { fenceIntents } = await import('../../app/js/broker.js');
const { makeSrvHost, restoreRun } = await import('../../app/js/srvhost.js');
const L = await import('../../server/lib.mjs');
const { LeaseCtl } = await import('../../server/lease.mjs');
const { Mirror } = await import('../../server/mirror.mjs');

const RELAY = 'https://13-124-119-8.sslip.io', TOKEN = 'T'.repeat(40);
function mkLS() { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null }; }
function fakeStore(idb = ['preds', 'chiefLog']) {
  const ls = mkLS(), mem = new Map(), cbs = []; let hold = '';
  const put = (k, raw) => { if (idb.includes(k)) mem.set(k, raw); else ls.setItem('pt.' + k, raw); };
  const S = {
    ls, IDB_KEYS: idb,
    rawOf: k => (idb.includes(k) ? (mem.has(k) ? mem.get(k) : null) : ls.getItem('pt.' + k)),
    importRaw(k, raw) { if (raw == null) { mem.delete(k); ls.removeItem('pt.' + k); } else put(k, String(raw)); for (const f of cbs) f(k, true); return true; },
    save(k, v) { if (hold && RS.RO_SKIP.has(k)) return null; put(k, JSON.stringify(v)); for (const f of cbs) f(k, false); return v; },
    load(k, d) { const r = S.rawOf(k); return r == null ? d : JSON.parse(r); },
    onWrite: cb => { cbs.push(cb); return () => {}; },
    mergeRaw: RS.mergeRaw, settings: () => S.load('settings', {}), saveSettings: c => S.save('settings', c),
    setLeaseHold: w => { hold = w || ''; }, get hold() { return hold; }, flush: async () => true,
  };
  return S;
}
const resp = (status, j) => ({ ok: status < 400, status, json: async () => j, text: async () => (typeof j === 'string' ? j : JSON.stringify(j)) });
const jsonRT = v => (v === undefined ? null : JSON.parse(JSON.stringify(v))); // 크롬 evaluate 처럼 JSON 으로만 주고받음

function fakeBithumb() {
  const B = { posts: [], dels: [], orders: [], n: 0 };
  B.handle = (method, p, q, body) => {
    if (method === 'GET' && p === '/v1/accounts') return resp(200, [{ currency: 'KRW', balance: '1000000' }]);
    if (method === 'GET' && p === '/v1/orders') return resp(200, B.orders.filter(o => o.market === q.get('market') && o.state === q.get('state')));
    if (method === 'DELETE' && p === '/v1/order') { B.dels.push(q.get('uuid')); return resp(200, { uuid: q.get('uuid') }); }
    if (method === 'POST' && p === '/v1/orders') {
      B.posts.push(body);
      const o = { uuid: 'o' + (++B.n), market: body.market, side: body.side, ord_type: body.ord_type, price: body.price, volume: body.volume, state: 'done', executed_volume: body.volume || '1', trades: [{ volume: body.volume || '1', funds: body.price || '100' }] };
      B.orders.push(o); return resp(201, o);
    }
    return resp(404, { error: { name: 'nf' } });
  };
  return B;
}

function world() {
  const root = mkdtempSync(path.join(tmpdir(), 'pt227e-'));
  const lib = path.join(root, 'lib'), markers = path.join(root, 'fence'), flag = path.join(root, 'fence-on');
  mkdirSync(lib, { recursive: true }); mkdirSync(markers, { recursive: true }); writeFileSync(flag, '');
  const clk = { t: 1_800_000_000_000 }; const now = () => clk.t;
  const W = { root, clk, now, bithumb: fakeBithumb(), logs: [], alerts: [] };
  // ── 서버 앱 (크롬 안의 앱 흉내: 진짜 srvhost · lease(server) · sync(server))
  const S2 = fakeStore(); S2.ls.setItem('pt.srvHost', '1');
  const eng = {
    st: { positions: [], orderIntents: [], day: { trades: 0 } }, cfg: { mode: 'live', feePct: 0.04 }, timer: null, drainHold: false, srvNoBuy: false,
    busy: false, closing: new Set(), sellBusy: new Set(), broker: { busy: () => false }, buyN: 0, waitIn: false, fastBusy: false, took: [],
    tick: async () => {}, reload() { this.st = S2.load('state', { positions: [], orderIntents: [] }); }, start() { this.timer = 1; }, stop() { this.timer = null; },
    toggleKill() { this.st.kill = !this.st.kill; S2.save('state', this.st); },
    takeover(arg) { this.reload(); this.took.push(arg); const add = fenceIntents(arg.fenceIntents || [], this.st, now(), 0.0004); if (add.length) { this.st.orderIntents.push(...add); S2.save('state', this.st); } this.srvNoBuy = arg.scope === 'exit'; this.drainHold = false; this.timer = 1; return { ok: true, intents: add.length }; },
  };
  const srvSync = makeSync({ S: S2, ls: S2.ls, side: 'server', now });
  const srvLease = makeLease({ side: 'server', S: S2, ls: S2.ls, cfg: () => ({ relayIP: '13.124.119.8' }), sync: srvSync, fetchImpl: (u, i) => W.fetch(u, i), now, idle: () => !eng.busy, legacy: () => restoreRun(eng, S2.ls, { start: () => eng.start() }) });
  const host = makeSrvHost({ engine: eng, S: S2, ls: S2.ls, lease: srvLease, sync: srvSync });
  W.srv = { S: S2, eng, sync: srvSync, lease: srvLease, api: host.api };
  W.srv.bith = new Bithumb({ key: 'k', secret: 's', base: RELAY, relayKey: 'rk' }, (u, i) => W.fetch(u, i)); W.srv.bith.gate = srvLease.gate;
  // runner 의 크롬 다리 (lib makeBridge 처럼 JSON 만)
  const api = W.srv.api;
  W.appUp = true;
  const app = {
    ready: async () => W.appUp, proto: async () => (W.appUp ? +api.proto : 0), idle: async () => !!api.idle(),
    cmd: async (n, a) => jsonRT(await api.cmd(n, jsonRT(a))), lease: async a => jsonRT(api.lease(jsonRT(a))), freeze: async () => !!api.freeze(),
    syncTake: async a => jsonRT(await api.syncTake(jsonRT(a))), syncAck: async (a, n) => { api.syncAck(jsonRT(a), jsonRT(n)); return true; },
    syncImport: async a => jsonRT(await api.syncImport(jsonRT(a))), takeover: async a => jsonRT(await api.takeover(jsonRT(a))),
  };
  W.mirror = new Mirror(path.join(lib, 'mirror'), { now, log: s => W.logs.push('M ' + s), strip: o => L.stripSecrets(o), redact: s => s }).load();
  W.ctl = new LeaseCtl({ dir: lib, markerDir: markers, journalFile: path.join(lib, 'fence.jsonl'), flagFile: flag, mirror: W.mirror, app, now, log: s => W.logs.push(s), alert: s => W.alerts.push(s), hasKeys: () => true }).boot();
  W.ctl.persist({ ...W.ctl.lease, policy: 'handoff' });
  // ── 전달 서버 (Caddy 흉내): /pt/fence · /srv/* (토큰) · /v1/* (GET 아니면 forward_auth /fence 먼저)
  W.fetch = async (url, init = {}) => {
    const u = new URL(url), p = u.pathname, method = init.method || 'GET';
    const h = {}; for (const [k, v] of Object.entries(init.headers || {})) h[k.toLowerCase()] = String(v);
    if (p === '/pt/fence') return resp(200, existsSync(flag) ? 'on' : 'off');
    if (p.startsWith('/srv/')) {
      const r = await L.handle({ method, path: p.slice(4) + u.search, body: init.body || '', headers: { ...h, 'x-pt-srv': TOKEN } }, { ctl: W.ctl, token: TOKEN, values: [], bridge: { status: async () => null, cmd: app.cmd }, up: () => 1, leaseAt: () => 0 });
      return resp(r.code, jsonRT(r.json));
    }
    if (p.startsWith('/v1/')) {
      if (method !== 'GET' && method !== 'HEAD' && existsSync(flag)) {
        const fh = { ...h }; delete fh.authorization; delete fh['x-relay-key'];
        const r = await L.handle({ method: 'GET', path: '/fence', headers: { ...fh, 'x-pt-srv': TOKEN, 'x-pt-gate': 'fa', 'x-forwarded-method': method, 'x-forwarded-uri': p + u.search } }, { ctl: W.ctl, token: TOKEN });
        if (r.code !== 200) return resp(r.code, r.json);
      }
      return W.bithumb.handle(method, p, u.searchParams, init.body ? JSON.parse(init.body) : null);
    }
    return resp(404, { ok: false });
  };
  // 가짜 시계: 기다릴 때마다 runner 1초 점검
  W.setT = (fn, ms) => { clk.t += Math.max(1, Math.min(ms, 1000)); W.ctl.tick().catch(() => {}).finally(() => setTimeout(fn, 0)); return 0; };
  W.run = async ms => { for (let t = 0; t < ms; t += 1000) { clk.t += 1000; await W.ctl.tick(); } };
  // ── 폰
  W.mkPhone = () => {
    const S = fakeStore(); const ph = { S, run: { run: true, auto: false, kill: false }, idle: true, hidden: false, imported: [] };
    ph.sync = makeSync({ S, ls: S.ls, side: 'phone', getRun: () => ph.run, now });
    ph.lease = makeLease({ side: 'phone', S, ls: S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'handoff', srvScope: 'full', mode: 'live' }), sync: ph.sync, fetchImpl: (u, i) => W.fetch(u, i), now, setT: W.setT, hidden: () => ph.hidden, idle: () => ph.idle, busy: () => false, run: () => ph.run, onImported: a => ph.imported.push(a), confirm: () => true });
    ph.api = new Bithumb({ key: 'k', secret: 's', base: RELAY, relayKey: 'rk' }, (u, i) => W.fetch(u, i)); ph.api.gate = ph.lease.gate;
    return ph;
  };
  W.done = () => rmSync(root, { recursive: true, force: true });
  return W;
}
const preds = n => Array.from({ length: n }, (_, i) => ({ src: 'TEAM', at: 1e12 + i, market: 'KRW-A' + (i % 40), horizonH: 4, p: i, hit: null, note: 'x'.repeat(20) }));

// 🔁 반복1: 잠깐 보고 끈 폰 (넘겨 달라고 한 뒤 받아 넣기 전에 화면이 꺼지고 iOS 가 JS 를 멈춤) → 서버가 계속 손절을 봄
async function serverHeldWorld() {
  const W = world();
  await W.ctl.pageOpened();
  const ph = W.mkPhone();
  ph.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [], kill: false, day: { trades: 1 } });
  ph.S.save('settings', { capitalKRW: 500000, srvMode: 'handoff' });
  await ph.lease.checkFence();
  assert.equal(await ph.lease.request(), true);
  await ph.lease.pushAll(true);
  ph.lease.sleep(); await W.run(75e3);
  assert.equal(W.ctl.lease.holder, 'server'); assert.ok(W.srv.lease.holding);
  return { W, ph };
}
const watching = W => W.srv.lease.holding && W.srv.lease.canOrder();

test('🔁 반복1: 넘겨 달라고 한 직후 화면을 끄고 멈춘 폰 → 서버가 멈춤을 풀고 계속 봄 (60초 빈틈 없음)', async () => {
  const { W, ph } = await serverHeldWorld();
  try {
    const real = W.fetch; let suspended = false;
    W.fetch = async (u, i) => { if (suspended) return new Promise(() => {}); const r = await real(u, i); if (/lease\/request/.test(u)) { ph.hidden = true; ph.lease.sleep(); suspended = true; } return r; };
    ph.hidden = false;
    ph.lease.wake().catch(() => {});
    for (let i = 0; i < 50 && !suspended; i++) await new Promise(r => setTimeout(r, 20));
    assert.ok(suspended);
    W.fetch = real;
    let gap = 0, worst = 0;
    for (let s = 1; s <= 120; s++) { await W.run(1e3); if (!watching(W)) { gap++; worst = Math.max(worst, gap); } else gap = 0; }
    assert.ok(worst <= 16, `손절을 아무도 안 본 시간 ${worst}초`);
    assert.ok(watching(W)); assert.equal(ph.lease.holding, false);
  } finally { W.done(); }
});

test('🔁 반복1: 받는 중(받았지만 아직 못 받아 넣음)에 화면이 꺼지고 멈춘 폰 → 서버가 곧바로 다시 받음 (60초 안 기다림)', async () => {
  const { W, ph } = await serverHeldWorld();
  try {
    const real = W.fetch; let suspended = false, hid = false;
    // 서버가 넘겨준 뒤 폰이 마지막 기록을 받는 때 화면이 꺼지고 멈춤
    W.fetch = async (u, i) => {
      if (suspended) return new Promise(() => {});
      if (/\/srv\/sync\/pull/.test(u) && W.ctl.lease.holder === 'phone' && !hid) { hid = true; ph.hidden = true; ph.lease.sleep(); suspended = true; return new Promise(() => {}); }
      return real(u, i);
    };
    ph.hidden = false;
    ph.lease.wake().catch(() => {});
    for (let s = 0; s < 30 && !hid; s++) { await W.run(1e3); for (let i = 0; i < 10; i++) await new Promise(r => setTimeout(r, 5)); }
    assert.ok(hid, '폰이 받는 중에 멈춤');
    W.fetch = real;
    let back = null;
    for (let s = 1; s <= 90; s++) { await W.run(1e3); if (watching(W)) { back = s; break; } }
    assert.ok(back != null && back <= 16, `서버가 다시 받기까지 ${back}초`);
    assert.equal(ph.lease.holding, false);
  } finally { W.done(); }
});
