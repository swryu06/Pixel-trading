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

test('🔁 앞뒤 약속: 진짜 runner(임대·펜스·거울) ⇄ 진짜 앱(폰·서버) · 넘겨받기 왕복 · 주문은 한 번씩만', async () => {
  const W = world();
  try {
    // 서버 페이지가 열림 (임대 없음 → 보기만)
    assert.equal(await W.ctl.pageOpened(), 'hold');
    assert.equal(W.srv.lease.holding, false); assert.equal(W.srv.lease.on, true);
    // 폰: 펜스 켜짐 확인 → 임대 받음 (T1)
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [], kill: false, day: { trades: 1 } });
    ph.S.save('settings', { capitalKRW: 500000, bithumbKey: 'SECRET-K', bithumbSecret: 'SECRET-S', relayKey: 'rk', srvMode: 'handoff' });
    ph.S.save('preds', preds(3000));
    ph.S.save('levels', { a: 1 });
    assert.equal(await ph.lease.checkFence(), true);
    assert.equal(await ph.lease.request(), true);
    assert.equal(ph.lease.holding, true); assert.equal(W.ctl.lease.holder, 'phone');
    const E1 = W.ctl.lease.epoch;
    assert.ok(readFileSync(path.join(W.root, 'lib', 'lease.json'), 'utf8').includes('"holder":"phone"'));
    // 폰 기록 → 거울 (큰 preds 는 48KB 조각으로)
    const pr = await ph.lease.pushAll(true);
    assert.equal(pr.ok, true, JSON.stringify(pr));
    assert.deepEqual(W.mirror.getJSON('state').positions.map(p => p.id), ['P1']);
    assert.equal(W.mirror.getJSON('preds').length, 3000);
    assert.equal(W.mirror.getJSON('settings').capitalKRW, 500000);
    assert.ok(!JSON.stringify(W.mirror.getJSON('settings')).includes('SECRET'), '키는 거울에 없음');
    assert.deepEqual(W.mirror.getJSON('run'), { run: true, auto: false, kill: false });
    // 폰 주문: 펜스 통과 → 빗썸 1번 · 서버 앱 주문은 막힘 (보내지 않음)
    await ph.api.buyMarketKRW('KRW-C', 6000);
    assert.equal(W.bithumb.posts.length, 1);
    await assert.rejects(W.srv.bith.buyMarketKRW('KRW-C', 6000), e => e.kind === 'fenced');
    assert.equal(W.bithumb.posts.length, 1);
    // 순번이 다른 서버 쪽 헤더로 직접 → 409 pt_fenced (Caddy 가 막음)
    const forged = await W.fetch(RELAY + '/v1/orders', { method: 'POST', headers: { 'x-pt-owner': 'server', 'x-pt-epoch': String(E1), 'x-pt-dev': 'srv', 'x-pt-ord': Buffer.from(JSON.stringify({ m: 'KRW-C', s: 'bid', t: 'price', p: 6000, ct: W.now() })).toString('base64url') }, body: '{}' });
    assert.equal(forged.status, 409); assert.equal((await forged.json()).error.name, 'pt_fenced');
    // 폰 조용 61초 → 서버가 넘겨받음 (T2)
    ph.hidden = true;
    await W.run(62e3);
    assert.equal(W.ctl.lease.holder, 'server'); assert.equal(W.ctl.lease.phase, 'held'); assert.ok(W.ctl.lease.epoch > E1);
    assert.equal(W.srv.lease.holding, true);
    assert.deepEqual(JSON.parse(W.srv.S.rawOf('state')).positions.map(p => p.id), ['P1'], '서버 앱이 폰 보유를 받음');
    assert.equal(JSON.parse(W.srv.S.rawOf('preds')).length, 3000);
    assert.equal(W.srv.eng.took.length, 1);
    assert.deepEqual(W.srv.eng.took[0].run, { run: true, auto: false, kill: false });
    assert.equal(W.srv.eng.took[0].scope, 'full');
    assert.equal(W.srv.eng.took[0].fenceIntents.length, 1, '폰이 낸 매수는 결과 모르는 주문으로');
    assert.equal(W.srv.eng.st.orderIntents.length, 1);
    // 옛 폰(아직 뒤에 있음)이 팔려고 함 → 펜스 409 → 막힘 · 보기만 (보이면 바로 넘겨받기를 시작하므로 여기선 숨김)
    await assert.rejects(ph.api.sellMarket('KRW-B', 2), e => e.kind === 'fenced');
    assert.equal(W.bithumb.posts.length, 1);
    assert.equal(ph.lease.holding, false); assert.equal(ph.S.hold, 'lease');
    // 옛 번호로 기록 보내기 → 409
    const stale = await W.fetch(RELAY + '/srv/sync/push', { method: 'POST', headers: { 'content-type': 'application/json', 'x-pt-owner': 'phone', 'x-pt-epoch': String(E1), 'x-pt-dev': ph.lease.dev }, body: JSON.stringify({ batch: 'x', i: 0, n: 1, items: [{ k: 'state', e: E1, s: 999, kind: 'full', raw: '{}', h: 'x' }] }) });
    assert.equal(stale.status, 409);
    // 서버가 주인: 팔고 · 큰 기록 3줄 고침 → 거울로 (rows)
    await W.srv.bith.sellMarket('KRW-B', 2);
    assert.equal(W.bithumb.posts.length, 2);
    W.srv.S.save('state', { ...JSON.parse(W.srv.S.rawOf('state')), positions: [], orderIntents: [] });
    const p2 = JSON.parse(W.srv.S.rawOf('preds')); for (const i of [3, 1500, 2999]) p2[i] = { ...p2[i], hit: 1 };
    W.srv.S.save('preds', p2);
    const head0 = W.mirror.head;
    await W.run(6e3);
    assert.ok(W.mirror.head > head0);
    assert.deepEqual(W.mirror.getJSON('state').positions, []);
    assert.equal(JSON.stringify(W.mirror.getJSON('preds')), JSON.stringify(p2), '서버 앱 줄 차이 → 거울 (같은 synccore)');
    const ops = (W.mirror.pull({ since: head0 }).items || []).find(x => x.k === 'preds');
    assert.ok(ops, '거울에 preds 변경'); assert.equal(ops.kind, 'rows', '줄만 보냄');
    // 폰이 돌아와 넘겨받기 (T3): 서버 새 매수 멈춤 → 한가 → 얼림 → 마지막 기록 → 폰에게
    ph.hidden = false;
    assert.equal(await ph.lease.request(), true);
    assert.equal(W.ctl.lease.holder, 'phone'); assert.equal(ph.lease.holding, true);
    assert.equal(W.srv.lease.holding, false, '서버 앱은 보기만');
    assert.ok(W.logs.some(x => x.includes('새 매수 멈추고')), '넘기기 전 서버 새 매수 멈춤 (drain)');
    assert.ok(!JSON.parse(W.srv.S.rawOf('state')).kill, 'kill 은 그대로');
    assert.deepEqual(JSON.parse(ph.S.rawOf('state')).positions, [], '폰이 서버 결과를 받음');
    await ph.lease.syncStep(); // 🔁 v227 검사: 큰 기록은 넘겨받은 뒤 뒤에서 받음 (보유·설정 먼저 → 손절 감시를 바로)
    assert.equal(ph.S.rawOf('preds'), JSON.stringify(p2), '큰 기록도 글자까지 같음');
    assert.equal(JSON.parse(ph.S.rawOf('settings')).bithumbKey, 'SECRET-K', '폰 키는 그대로');
    assert.equal(ph.imported.length, 2);
    // 이제 폰만 주문 · 서버 앱은 막힘
    await assert.rejects(W.srv.bith.buyMarketKRW('KRW-D', 6000), e => e.kind === 'fenced');
    await ph.api.buyMarketKRW('KRW-D', 6000);
    assert.equal(W.bithumb.posts.length, 3);
    assert.deepEqual(W.bithumb.posts.map(b => `${b.side}:${b.market}`), ['bid:KRW-C', 'ask:KRW-B', 'bid:KRW-D'], '주문마다 한 번씩');
    // 마커는 지금 주인 하나
    assert.deepEqual((await import('node:fs')).readdirSync(path.join(W.root, 'fence')), [`phone-${W.ctl.lease.epoch}-${ph.lease.dev}`]);
  } finally { W.done(); }
});

test('🔁 앞뒤 약속: 서버 꺼짐(fence off) → 서버 앱은 v226 그대로 (지난 근무 상태 되살림 한 번)', async () => {
  const W = world();
  try {
    rmSync(path.join(W.root, 'fence-on'));
    W.srv.S.ls.setItem('pt.srvRun', JSON.stringify({ run: true, auto: false, kill: false }));
    assert.equal(await W.ctl.pageOpened(), 'off');
    assert.equal(W.srv.lease.on, false); assert.equal(W.srv.lease.canOrder(), true);
    assert.equal(W.srv.eng.timer, 1, '지난 근무 상태로 켬');
    assert.deepEqual(W.srv.lease.gate.headers({ market: 'KRW-A', side: 'bid' }, 'POST', '/v1/orders'), {}, '머리말 없음');
  } finally { W.done(); }
});
