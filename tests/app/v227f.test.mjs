// 🔁 v227 고장 넣어 보기 (앱 쪽 약속): 가짜 빗썸 + 가짜 전달 서버(주인 확인) + 가짜 서버 프로그램(주인·기록 거울) + 폰 앱 · 서버 앱 (각자 저장소)
//  서버 프로그램은 §2·§4·§5 약속대로 시험용으로만 흉내 (진짜는 server/) · 여기서 보는 것은 앱이 약속을 지키는지
import test from 'node:test';
import assert from 'node:assert/strict';
const gmem = new Map();
globalThis.localStorage = { getItem: k => gmem.has(k) ? gmem.get(k) : null, setItem: (k, v) => gmem.set(k, String(v)), removeItem: k => gmem.delete(k), clear: () => gmem.clear(), get length() { return gmem.size; }, key: i => [...gmem.keys()][i] ?? null };
const RS = await import('../../app/js/store.js');
const { makeSync, pushNet, chunkItems } = await import('../../app/js/sync.js');
const { makeLease, LEASE, LMSG } = await import('../../app/js/lease.js');
const { Bithumb } = await import('../../app/js/bithumb.js');
const { Broker, fenceIntents } = await import('../../app/js/broker.js');
const { fnv2, applyOps, cmpES, classify, stripSettings } = await import('../../app/js/synccore.js');

const RELAY = 'https://13-124-119-8.sslip.io';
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
    mergeRaw: RS.mergeRaw,
    setLeaseHold: w => { hold = w || ''; },
    get hold() { return hold; },
    flush: async () => true,
  };
  return S;
}
const res = (status, j, text) => ({ ok: status < 400, status, json: async () => j, text: async () => (text ?? (j == null ? '' : JSON.stringify(j))) });

// ── 가짜 빗썸 (주문·취소를 그대로 기록)
function fakeBithumb() {
  const B = { posts: [], dels: [], orders: [], bal: { KRW: 1e6 }, seq: 0 };
  B.handle = (method, path, q, body) => {
    if (method === 'GET' && path === '/v1/accounts') return res(200, Object.entries(B.bal).map(([currency, balance]) => ({ currency, balance: String(balance) })));
    if (method === 'GET' && path === '/v1/orders') return res(200, B.orders.filter(o => o.market === q.get('market') && o.state === q.get('state')));
    if (method === 'GET' && path === '/v1/order') { const o = B.orders.find(x => x.uuid === q.get('uuid')); return res(o ? 200 : 404, o || { error: { name: 'nf' } }); }
    if (method === 'DELETE' && path === '/v1/order') { B.dels.push(q.get('uuid')); const o = B.orders.find(x => x.uuid === q.get('uuid')); if (o && o.state === 'wait') o.state = 'cancel'; return res(200, { uuid: q.get('uuid') }); }
    if (method === 'POST' && path === '/v1/orders') {
      B.posts.push(body);
      const o = { uuid: 'o' + (++B.seq), market: body.market, side: body.side, ord_type: body.ord_type, price: body.price, volume: body.volume, state: 'done', created_at: new Date().toISOString(), executed_volume: body.volume || '0', trades: [] };
      if (body.side === 'ask') { const c = body.market.slice(4); B.bal[c] = (B.bal[c] || 0) - +body.volume; B.bal.KRW += +body.volume * 100; o.trades = [{ volume: body.volume, funds: String(+body.volume * 100) }]; }
      else if (body.ord_type === 'price') { const c = body.market.slice(4), v = +body.price / 100; B.bal[c] = (B.bal[c] || 0) + v; B.bal.KRW -= +body.price; o.executed_volume = String(v); o.trades = [{ volume: String(v), funds: body.price }]; }
      B.orders.push(o);
      return res(201, o);
    }
    return res(404, { error: { name: 'nf' } });
  };
  return B;
}

// ── 가짜 서버 프로그램 + 전달 서버 (주인 확인)
function fenceCheck(L, h) {
  const o = h['x-pt-owner'], e = h['x-pt-epoch'], d = h['x-pt-dev'], ordRaw = h['x-pt-ord'];
  if (!o || e == null || !d) return { code: 409, name: 'pt_old' };
  if (!/^(phone|server)$/.test(o) || !/^\d{1,12}$/.test(e)) return { code: 409, name: 'pt_bad' };
  if (o !== L.holder || +e !== L.epoch || (o === 'phone' && d !== L.dev) || (o === 'server' && d !== 'srv')) return { code: 409, name: 'pt_fenced' };
  let ord = null; try { ord = JSON.parse(Buffer.from(ordRaw || '', 'base64url').toString()); } catch { ord = null; }
  if (L.phase === 'frozen') return { code: 409, name: 'pt_frozen' };
  if (L.phase === 'draining' && ord?.s === 'bid') return { code: 409, name: 'pt_draining' };
  return { ok: true, ord };
}
function makeRunner({ clock, bithumb, saved = null }) {
  const R = {
    lease: saved ? { ...saved.lease } : { epoch: 1, holder: 'none', dev: null, phase: 'held', drainFor: null },
    policy: 'handoff', scope: 'full', beatAt: clock.t, sleepAt: 0, sleepIdle: false, visibleAt: 0,
    mirror: saved ? structuredClone(saved.mirror) : { head: 0, keys: {}, log: [] },
    journal: saved ? saved.journal.slice() : [], stage: new Map(), up: true, fenceOn: true, cut: false, srv: null, grants: [], lastAck: {}, takeFails: 0,
  };
  if (saved && ['draining', 'frozen'].includes(R.lease.phase)) { R.lease.phase = 'held'; R.lease.drainFor = null; } // 켤 때: 하던 넘기기는 없던 일 (주인 그대로)
  R.save = () => ({ lease: { ...R.lease }, mirror: structuredClone(R.mirror), journal: R.journal.slice() });
  const set = (o, why) => { R.lease = { ...R.lease, ...o }; if (o.epoch) R.grants.push({ epoch: o.epoch, holder: R.lease.holder, dev: R.lease.dev, why }); };
  // 거울에 넣기 (C1~C4)
  R.apply = (owner, epoch, dev, body) => {
    const L = R.lease;
    const okW = owner === L.holder && +epoch === L.epoch && (owner === 'server' ? dev === 'srv' : dev === L.dev) && (L.phase !== 'frozen' || owner === 'server'); // 넘기기 직전 마지막 기록은 서버 프로그램이 직접 받음
    if (!okW) return res(409, { error: 'stale', epoch: L.epoch, holder: L.holder });
    const b = R.stage.get(body.batch) || { at: clock.t, n: body.n, got: new Map() };
    b.got.set(body.i, body.items); R.stage.set(body.batch, b);
    if (b.got.size < b.n) return res(200, { ok: true, done: false, rev: R.mirror.head });
    R.stage.delete(body.batch);
    const items = []; for (let i = 0; i < b.n; i++) items.push(...b.got.get(i));
    // 조각 모으기
    const whole = []; const parts = new Map();
    for (const it of items) { if (it.parts > 1) { const k = `${it.k}|${it.e}|${it.s}`; const p = parts.get(k) || []; p[it.part] = it.raw; parts.set(k, p); if (p.filter(x => x != null).length === it.parts) whole.push({ ...it, raw: p.join(''), part: undefined, parts: undefined }); } else whole.push(it); }
    const acked = {}, need = [];
    for (const it of whole) {
      if (classify('pt.' + it.k) === 'deny' && it.k !== 'run') continue;
      const cur = R.mirror.keys[it.k];
      if (cur && cmpES(it, cur) <= 0) { acked[it.k] = cur.rev; continue; } // 같거나 옛것: 그대로
      let raw;
      if (it.kind === 'del') raw = null;
      else if (it.kind === 'full') raw = it.raw;
      else if (it.kind === 'rows') { if (!cur || it.base !== cur.rev) { need.push(it.k); continue; } try { raw = applyOps(cur.raw, it.ops, it.k === 'chiefLog'); } catch { raw = null; } if (raw == null) { need.push(it.k); continue; } }
      if (raw != null && fnv2(raw) !== it.h) { need.push(it.k); continue; }
      if (it.k === 'settings' && raw != null) raw = JSON.stringify(stripSettings(JSON.parse(raw)));
      const rev = ++R.mirror.head;
      R.mirror.keys[it.k] = { e: it.e, s: it.s, rev, h: raw == null ? null : fnv2(raw), raw };
      R.mirror.log.push({ rev, k: it.k, kind: it.kind === 'rows' ? 'rows' : it.kind, base: cur?.rev ?? null, ops: it.kind === 'rows' ? it.ops : null, raw: it.kind === 'full' ? raw : null, h: raw == null ? null : fnv2(raw), e: it.e, s: it.s });
      acked[it.k] = rev;
    }
    R.lastAck[dev] = R.mirror.head;
    return res(200, { ok: true, done: true, acked, need, rev: R.mirror.head });
  };
  // 받기 (C6: 그 뒤 바뀐 기록 · 기록 사슬이 있으면 줄만)
  R.pull = since => {
    const items = [];
    for (const [k, v] of Object.entries(R.mirror.keys)) {
      if (v.rev <= since) continue;
      const chain = R.mirror.log.filter(x => x.k === k && x.rev > since);
      const okChain = chain.length && chain.every((x, i) => (i === 0 ? true : x.base === chain[i - 1].rev)) && (chain[0].kind === 'full' || chain[0].kind === 'del' || R.mirror.log.some(x => x.k === k && x.rev === chain[0].base));
      if (okChain && chain.length < 5) for (const x of chain) items.push(x.kind === 'rows' ? { k, e: x.e, s: x.s, base: x.base, kind: 'rows', ops: x.ops, h: x.h, rev: x.rev } : x.kind === 'del' ? { k, kind: 'del', rev: x.rev, e: x.e, s: x.s } : { k, e: x.e, s: x.s, kind: 'full', raw: x.raw, h: x.h, rev: x.rev });
      else items.push(v.raw == null ? { k, kind: 'del', rev: v.rev, e: v.e, s: v.s } : { k, e: v.e, s: v.s, kind: 'full', raw: v.raw, h: v.h, rev: v.rev });
    }
    items.sort((a, b) => a.rev - b.rev);
    return { ok: true, rev: R.mirror.head, upto: R.mirror.head, more: false, items };
  };
  // 서버 앱 기록을 거울로 (주인일 때 · 넘기기 마지막)
  R.srvPush = async (all = false) => {
    const s = R.srv; const t = await s.api.syncTake({ all });
    if (!t.ok || !t.items.length) return;
    const r = await (R.apply('server', R.lease.epoch, 'srv', { batch: 'S' + clock.t + Math.random(), i: 0, n: 1, items: t.items })).json();
    if (r.done) s.api.syncAck(r.acked, r.need); else s.api.syncUnsent();
  };
  R.srvImport = () => { const s = R.srv; const p = R.pull(s.sync.pulledRev); s.api.syncImport(p.items, { upto: p.upto }); };
  R.takeover = async why => {
    const E = R.lease.epoch + 1;
    set({ epoch: E, holder: 'server', dev: 'srv', phase: 'taking', drainFor: null }, why);
    R.srvImport();
    R.srv.api.lease({ holder: 'server', epoch: E, me: true });
    const run = R.mirror.keys.run?.raw ? JSON.parse(R.mirror.keys.run.raw) : null;
    R.srv.took.push({ epoch: E, scope: R.scope, run, fenceIntents: R.journal.filter(j => j.e < E) });
    R.lease.phase = 'held';
  };
  R.tick = async () => {
    const L = R.lease, t = clock.t;
    if (L.holder === 'phone' && R.policy === 'handoff' && R.srv) {
      const dead = t - R.beatAt > LEASE.deadMs;
      const slept = R.sleepAt && R.sleepIdle && t - R.sleepAt >= LEASE.sleepMs && !(R.visibleAt > R.sleepAt) && !R.journal.some(j => j.o === 'phone' && j.at > R.sleepAt);
      if (dead || slept) await R.takeover(dead ? 'timeout' : 'sleep');
    }
    if (L.phase === 'draining' && L.holder === 'server' && R.srv?.api.idle()) {
      R.srv.api.freeze(); R.lease.phase = 'frozen';
      await R.srvPush(true);
      if (R.srv.sync.pending() || R.srv.sync.changed({ scan: true }).length) { R.lease.phase = 'held'; return; } // 마지막 기록을 못 받으면 넘기지 않음
      const D = R.lease.drainFor.dev;
      set({ epoch: L.epoch + 1, holder: 'phone', dev: D, phase: 'held', drainFor: null }, 'return');
      R.beatAt = clock.t;
      R.srv.api.lease({ holder: 'phone', epoch: R.lease.epoch, me: false });
    } else if (L.holder === 'server' && L.phase === 'held' && R.srv) await R.srvPush(false);
  };
  const leaseReply = dev => { const L = R.lease; return { ok: true, on: true, epoch: L.epoch, holder: L.holder, phase: L.phase, me: L.holder === 'phone' && L.dev === dev, drainFor: L.drainFor ? (L.drainFor.dev === dev ? 'me' : 'other') : null, policy: R.policy, scope: R.scope, rev: R.mirror.head }; };
  R.fetch = async (url, init = {}) => {
    if (R.cut) throw new TypeError('Load failed');
    const u = new URL(url), p = u.pathname, h = init.headers || {}, method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    if (p === '/pt/fence') return res(200, null, R.fenceOn ? 'on' : 'off');
    if (p.startsWith('/v1/')) {
      if (R.fenceOn && method !== 'GET') {
        let ok;
        // runner 꺼짐 = Caddy 예비 (표시 파일): 가진 쪽은 매도·취소만 · 매수는 pt_nobuy · 아니면 pt_fenced (둘 다 번호 없음)
        if (!R.up) { const L = R.lease; const mine = ['held', 'draining', 'taking'].includes(L.phase) && h['x-pt-owner'] === L.holder && +h['x-pt-epoch'] === L.epoch && h['x-pt-dev'] === (L.holder === 'server' ? 'srv' : L.dev); ok = mine ? (['ask', 'del'].includes(h['x-pt-side']) ? { ok: true } : { name: 'pt_nobuy', fb: 1 }) : { name: 'pt_fenced', fb: 1 }; }
        else ok = fenceCheck(R.lease, h);
        if (!ok.ok) return res(409, { error: ok.fb ? { name: ok.name, message: 'runner down' } : { name: ok.name, message: 'fenced', epoch: R.lease.epoch, holder: R.lease.holder } });
        if (R.up) R.journal.push({ at: clock.t, e: +h['x-pt-epoch'], o: h['x-pt-owner'], d: h['x-pt-dev'], mth: method, uri: p, ord: h['x-pt-ord'] });
      }
      return bithumb.handle(method, p, u.searchParams, body);
    }
    if (!R.up) return res(502, null, 'bad gateway');
    const dev = u.searchParams.get('dev') || body?.dev;
    const L = R.lease;
    if (p === '/srv/lease' && method === 'GET') return res(200, leaseReply(dev));
    if (p === '/srv/lease/hb') {
      if (body.policy) R.policy = body.policy; if (body.scope) R.scope = body.scope;
      if (L.holder === 'phone' && L.dev === dev) { R.beatAt = clock.t; if (body.visible) R.visibleAt = clock.t; }
      return res(200, { ...leaseReply(dev), drain: L.holder === 'phone' && L.dev === dev && !!L.drainFor });
    }
    if (p === '/srv/lease/sleep') { if (L.holder === 'phone' && L.dev === dev && +body.epoch === L.epoch) { R.sleepAt = clock.t; R.sleepIdle = !!body.idle && !body.busy; } return res(200, { ok: true }); }
    if (p === '/srv/lease/request') {
      if (R.policy === 'view') return res(200, { ok: true, state: 'view' });
      if (L.holder === 'none') { set({ epoch: L.epoch + 1, holder: 'phone', dev, phase: 'held' }, 'acquire'); R.beatAt = clock.t; return res(200, { ok: true, state: 'granted', epoch: R.lease.epoch }); }
      if (L.holder === 'phone' && L.dev === dev) return res(200, { ok: true, state: 'granted', epoch: L.epoch });
      if (L.holder === 'phone' && clock.t - R.beatAt > LEASE.deadMs) { set({ epoch: L.epoch + 1, holder: 'phone', dev, phase: 'held', drainFor: null }, 'phone-dead'); R.beatAt = clock.t; return res(200, { ok: true, state: 'granted', epoch: R.lease.epoch }); }
      R.lease.phase = L.holder === 'server' ? 'draining' : 'held'; R.lease.drainFor = { who: 'phone', dev };
      if (L.holder === 'server') R.srv.api.cmd('drain');
      return res(200, { ok: true, state: 'draining' });
    }
    if (p === '/srv/lease/release') {
      if (!(L.holder === 'phone' && L.dev === dev && +body.epoch === L.epoch)) return res(409, { error: 'stale' });
      const to = L.drainFor; set({ epoch: L.epoch + 1, holder: to ? 'phone' : 'none', dev: to ? to.dev : null, phase: 'held', drainFor: null }, 'release'); R.beatAt = clock.t;
      return res(200, { ok: true, released: true, epoch: R.lease.epoch, holder: R.lease.holder });
    }
    if (p === '/srv/sync/pull') return res(200, R.pull(+u.searchParams.get('since') || 0));
    if (p === '/srv/sync/push') return R.apply(h['x-pt-owner'] || body.owner, h['x-pt-epoch'] ?? body.epoch, h['x-pt-dev'] || body.dev, body);
    return res(404, null);
  };
  return R;
}
function world({ saved = null } = {}) {
  const clock = { t: 1_800_000_000_000 };
  const bithumb = fakeBithumb();
  const R = makeRunner({ clock, bithumb, saved });
  const now = () => clock.t;
  const setT = (fn, ms) => { clock.t += Math.min(ms, 200); R.tick().then(() => setTimeout(fn, 1)); return 0; }; // 가짜 시계: 한 번 기다릴 때 최대 0.2초
  // 폰
  const mkPhone = () => {
    const S = fakeStore(); let hidden = false;
    const ph = { S, run: { run: true, auto: true, kill: false }, idle: true, busy: false, imported: 0, lost: 0, drains: [], asked: [], confirmAns: true };
    ph.sync = makeSync({ S, ls: S.ls, side: 'phone', getRun: () => ph.run, now });
    ph.cut = false; const pf = (u, i) => (ph.cut ? Promise.reject(new TypeError('Load failed')) : R.fetch(u, i));
    ph.lease = makeLease({ side: 'phone', S, ls: S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'handoff', srvScope: 'full', mode: 'live' }), sync: ph.sync, fetchImpl: pf, now, setT, hidden: () => hidden, idle: () => ph.idle, busy: () => ph.busy, run: () => ph.run, onImported: () => { ph.imported++; }, onLost: () => { ph.lost++; }, drain: on => ph.drains.push(on), confirm: q => { ph.asked.push(q); return ph.confirmAns; } });
    ph.api = new Bithumb({ key: 'k', secret: 's', base: RELAY, relayKey: 'rk' }, pf); ph.api.gate = ph.lease.gate;
    ph.broker = new Broker(ph.api, { mode: 'live', feePct: 0.04, limitBuy: false }, { state: () => ph.st, save: () => S.save('state', ph.st) });
    ph.st = { positions: [], orderIntents: [], day: { trades: 0 } };
    ph.hide = v => { hidden = v; };
    return ph;
  };
  // 서버 앱
  const S2 = fakeStore();
  const srv = { S: S2, took: [], idle: true, drainHold: false, cmds: [] };
  srv.sync = makeSync({ S: S2, ls: S2.ls, side: 'server', now });
  srv.lease = makeLease({ side: 'server', S: S2, ls: S2.ls, cfg: () => ({ relayIP: '13.124.119.8' }), sync: srv.sync, fetchImpl: R.fetch, now, setT, idle: () => srv.idle });
  srv.api = {
    idle: () => srv.idle && !srv.drainHold === false ? srv.idle : srv.idle,
    lease: a => srv.lease.serverLease(a),
    syncTake: async ({ all } = {}) => { if (!srv.lease.holding) return { ok: false, items: [] }; const r = await srv.sync.take({ epoch: srv.lease.L.epoch, all, force: all }); return { ok: true, ...r }; },
    syncAck: (a, n) => srv.sync.ack(a, n), syncUnsent: () => srv.sync.unsent(),
    syncImport: (items, o) => { if (srv.lease.holding) return { ok: false }; const r = srv.sync.importItems(items, o); if (r.needFull) srv.sync.resetPull(); return r; },
    freeze: () => srv.lease.freeze(),
    cmd: c => { srv.cmds.push(c); if (c === 'drain') srv.drainHold = true; },
  };
  srv.bith = new Bithumb({ key: 'k', secret: 's', base: RELAY, relayKey: 'rk' }, R.fetch); srv.bith.gate = srv.lease.gate;
  R.srv = srv;
  return { clock, bithumb, R, mkPhone, srv, now };
}
const state = (positions = [], extra = {}) => ({ positions, orderIntents: [], kill: false, day: { trades: 0 }, ...extra });
async function holdPhone(W, ph) { await ph.lease.checkFence(); assert.equal(ph.lease.on, true); assert.equal(await ph.lease.request(), true); assert.equal(ph.lease.holding, true); }

test('🔁 T1 폰이 지정가를 걸고 죽음 → 60초 뒤 서버가 넘겨받음 · 걸린 주문 취소 · 보유는 한 번만 · 두 번째 매수 없음', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state());
  await holdPhone(W, ph);
  await ph.lease.syncStep();
  assert.ok(W.R.mirror.keys.state, '상태가 거울에');
  // 폰이 지정가 매수를 걸었는데 체결 확인 전에 꺼짐 (주인 확인 기록에만 남음)
  W.bithumb.handle = ((h) => (m, p, q, b) => { if (m === 'POST' && b.ord_type === 'limit') { W.bithumb.posts.push(b); const o = { uuid: 'L1', market: b.market, side: 'bid', ord_type: 'limit', price: b.price, volume: b.volume, state: 'wait', created_at: new Date(W.clock.t).toISOString(), executed_volume: '30' }; W.bithumb.orders.push(o); W.bithumb.bal.C = 30; return res(201, o); } return h(m, p, q, b); })(W.bithumb.handle);
  await ph.api.buyLimit('KRW-C', 100, 70);
  assert.equal(W.bithumb.posts.length, 1);
  // 폰 조용 → 61초
  W.clock.t += 61e3; await W.R.tick();
  assert.equal(W.R.lease.holder, 'server'); assert.equal(W.srv.lease.holding, true);
  const tk = W.srv.took[0];
  const st2 = JSON.parse(W.srv.S.rawOf('state'));
  const ints = fenceIntents(tk.fenceIntents, st2, W.clock.t, 0.0004);
  assert.equal(ints.length, 1, '주인 확인 기록 → 결과 모르는 매수 1건');
  // 서버 앱이 맞춤: 걸린 주문 취소 → 체결된 만큼만 보유
  W.bithumb.orders.find(o => o.uuid === 'L1').state = 'wait';
  W.bithumb.orders.push({ uuid: 'L1d', market: 'KRW-C', side: 'bid', ord_type: 'limit', price: '100', volume: '70', state: 'cancel', created_at: new Date(W.clock.t - 61e3).toISOString(), executed_volume: '30', trades: [{ volume: '30', funds: '3000' }] });
  const br = new Broker(W.srv.bith, { mode: 'live', feePct: 0.04 }, { state: () => st2, save: () => {} });
  const f = await br.reconcileBuy(ints[0], 100);
  assert.deepEqual(W.bithumb.dels, ['L1'], '걸린 주문 취소 (서버가 주인이라 통과)');
  assert.equal(f.qty, 30);
  assert.equal(W.bithumb.posts.length, 1, '다시 사지 않음');
  // 폰이 깨어나 같은 매수를 다시 하려 함 → 막힘
  await assert.rejects(ph.api.buyMarketKRW('KRW-C', 6000), e => e.kind === 'fenced');
  assert.equal(W.bithumb.posts.length, 1);
  assert.equal(ph.lease.holding, false); assert.equal(ph.S.hold, 'lease', '막히면 보기만');
});

test('🔁 T2 연결 끊김: 폰 주문은 빗썸에 안 감 · NET_CUT · 서버가 넘겨받음 · 다시 연결되면 폰은 받기만 · 옛 번호 기록은 409', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1 }]));
  await holdPhone(W, ph); await ph.lease.syncStep();
  const E = ph.lease.L.epoch;
  ph.cut = true;
  await assert.rejects(ph.api.sellMarket('KRW-B', 1), e => e.kind === 'network');
  assert.equal(W.bithumb.posts.length, 0);
  await ph.lease.beat(); assert.equal(ph.lease.L.net, 'cut'); assert.equal(ph.lease.holding, true, '서버 프로그램이 대답만 못하면 주인 그대로');
  W.clock.t += 61e3; await W.R.tick();
  assert.equal(W.R.lease.holder, 'server');
  // 서버 앱이 보유를 팜 (주인)
  W.bithumb.bal.B = 1;
  await W.srv.bith.sellMarket('KRW-B', 1);
  W.srv.S.save('state', state([])); await W.R.tick();
  // 연결 복구: 폰 hb → 주인 아님 → 보기만 + 서버 기록 받음
  ph.cut = false; ph.hide(true);
  ph.S.save('levels', { phone: 1 });
  await ph.lease.beat();
  assert.equal(ph.lease.holding, false); assert.equal(ph.lost, 1); assert.equal(ph.S.hold, 'lease');
  await ph.lease.syncStep();
  assert.deepEqual(JSON.parse(ph.S.rawOf('state')).positions, [], '서버 상태로 바뀜');
  // 옛 번호로 보내기 → 409
  const r = await W.R.fetch(RELAY + '/srv/sync/push', { method: 'POST', headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': String(E), 'x-pt-dev': ph.lease.dev }, body: JSON.stringify({ batch: 'x', i: 0, n: 1, items: [{ k: 'state', e: E, s: 999, kind: 'full', raw: '{}', h: fnv2('{}') }] }) });
  assert.equal(r.status, 409);
  assert.deepEqual(JSON.parse(W.R.mirror.keys.state.raw).positions, []);
  assert.equal(W.bithumb.posts.length, 1, '판 것은 서버 한 번');
});

test('🔁 T3 서버 프로그램이 넘기는 중 다시 켜짐: 번호는 늘기만 · 서버가 주인 그대로 · 폰이 다시 요청해 한 번만 받음 · 꺼진 동안 주인 주문은 통과', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1 }]));
  await holdPhone(W, ph); await ph.lease.syncStep();
  W.clock.t += 61e3; await W.R.tick(); const E1 = W.R.lease.epoch; assert.equal(W.R.lease.holder, 'server');
  // 폰 돌아옴 → 요청 → 서버가 바쁨 (넘기는 중)
  W.srv.idle = false;
  await W.R.fetch(RELAY + '/srv/lease/request', { method: 'POST', body: JSON.stringify({ dev: ph.lease.dev, rev: 0 }) });
  assert.equal(W.R.lease.phase, 'draining');
  // 서버 프로그램 다시 켜짐 (저장된 상태로)
  const W2 = world({ saved: W.R.save() }); W2.clock.t = W.clock.t;
  assert.equal(W2.R.lease.phase, 'held'); assert.equal(W2.R.lease.holder, 'server'); assert.equal(W2.R.lease.epoch, E1);
  // T7: 새 페이지 → 번호 +1 (서버 그대로)
  W2.R.lease.epoch++; W2.srv.api.lease({ holder: 'server', epoch: W2.R.lease.epoch, me: true });
  // 폰은 W2 에 다시 붙어 요청 → 한 번만 받음
  const ph2 = W2.mkPhone(); ph2.S.ls.setItem('pt.devId', ph.lease.dev);
  const ph3 = W2.mkPhone();
  await ph3.lease.checkFence();
  const ok = await ph3.lease.request();
  assert.equal(ok, true); assert.equal(W2.R.grants.filter(g => g.holder === 'phone').length, 1);
  assert.ok(W2.R.lease.epoch > E1 + 1, '번호는 늘기만');
  assert.equal(ph3.lease.holding, true); assert.equal(W2.srv.lease.holding, false, '서버는 보기만');
  // 꺼진 동안 (마커): 주인 주문 통과 · 남은 막힘
  W2.R.up = false; W2.bithumb.bal.B = 1;
  await ph3.api.sellMarket('KRW-B', 1); assert.equal(W2.bithumb.posts.length, 1);
  await assert.rejects(W2.srv.bith.sellMarket('KRW-B', 1), e => e.kind === 'fenced' || e.kind === 'nokey');
  assert.equal(W2.bithumb.posts.length, 1);
});

test('🔁 T3b 부여를 저장한 직후 답이 끊김 → 폰은 GET /lease 로 알고 받아 넣은 뒤 매매', async () => {
  const W = world(), ph = W.mkPhone();
  W.srv.S.save('state', state([{ id: 'S1', market: 'KRW-A', qty: 1 }]));
  await W.R.takeover('cmd'); await W.R.tick();
  // 부여는 됐는데 폰은 답을 못 받음
  W.R.lease = { ...W.R.lease, epoch: W.R.lease.epoch + 1, holder: 'phone', dev: ph.lease.dev, phase: 'held', drainFor: null }; W.srv.api.lease({ holder: 'phone', epoch: W.R.lease.epoch, me: false });
  await ph.lease.checkFence(); await ph.lease.beat(); await new Promise(r => setTimeout(r, 20));
  assert.equal(ph.lease.holding, true); assert.equal(ph.imported, 1);
  assert.equal(JSON.parse(ph.S.rawOf('state')).positions[0].id, 'S1', '서버 기록을 받은 뒤');
});

test('🔁 T4 동시에 사기: 주인 폰은 한 번 · 옛 번호 서버 앱은 409 → nofill (횟수 돌려줌 표시)', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state()); await holdPhone(W, ph);
  W.srv.api.lease({ holder: 'server', epoch: ph.lease.L.epoch - 1, me: true }); // 서버 앱이 옛 번호를 주인으로 앎 (좀비)
  const sst = state();
  const sb = new Broker(W.srv.bith, { mode: 'live', feePct: 0.04, limitBuy: false }, { state: () => sst, save: () => {} });
  const [a, b] = await Promise.allSettled([ph.broker.buy(ph.st, 'KRW-C', 6000, 100), sb.buy(sst, 'KRW-C', 6000, 100)]);
  assert.equal(W.bithumb.posts.length, 1, '빗썸엔 한 번만');
  assert.equal(a.status, 'fulfilled');
  assert.equal(b.status, 'rejected'); assert.equal(b.reason.nofill, true, '안 산 것 → 오늘 횟수·오토 횟수 돌려줌'); assert.equal(b.reason.unknown, undefined);
  assert.deepEqual(sst.orderIntents, [], '결과 모르는 기록 안 남음');
  assert.equal(W.srv.lease.holding, false, '막히면 보기만');
});

test('🔁 T5 넘기는 중 손절: 서버가 팜 (매도는 통과 · 새 매수는 막힘) · 주문이 끝나야 넘김 · 폰은 보유 없이 · 일지 줄은 있게 받음 · 매도는 한 번', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1 }])); ph.S.save('journal', []);
  await holdPhone(W, ph); await ph.lease.syncStep();
  ph.hide(true); W.clock.t += 61e3; await W.R.tick(); ph.hide(false);
  assert.equal(W.R.lease.holder, 'server');
  W.srv.idle = false; // 손절 매도 중
  ph.lease.wake(); // 화면이 다시 보임 → 주인 아님 → 넘겨받기 요청
  for (let i = 0; i < 200 && W.R.lease.phase !== 'draining'; i++) await new Promise(r => setTimeout(r, 2));
  assert.equal(W.R.lease.phase, 'draining'); assert.deepEqual(W.srv.cmds, ['drain']);
  W.bithumb.bal.B = 1;
  await W.srv.bith.sellMarket('KRW-B', 1);
  await assert.rejects(W.srv.bith.buyMarketKRW('KRW-C', 6000), e => e.kind === 'fenced' && e.fence === 'pt_draining');
  W.srv.S.save('state', state([])); W.srv.S.save('journal', [{ id: 't1', market: 'KRW-B', pnl: -10 }]);
  assert.equal(ph.lease.holding, false, '아직 안 받음');
  W.srv.idle = true;
  for (let i = 0; i < 300 && !ph.lease.holding; i++) await new Promise(r => setTimeout(r, 2));
  assert.equal(ph.lease.holding, true); assert.equal(ph.imported, 2, '처음 받기 + 돌려받기 한 번');
  assert.deepEqual(JSON.parse(ph.S.rawOf('state')).positions, []);
  assert.equal(JSON.parse(ph.S.rawOf('journal'))[0].id, 't1');
  assert.equal(W.bithumb.posts.filter(p => p.side === 'ask').length, 1, '매도 한 번');
  assert.equal(W.srv.lease.holding, false); assert.equal(W.srv.lease.L.phase, 'held');
  assert.ok(ph.lease.view().msg === '' && !ph.lease.view().wanting);
});

test('🔁 T6 옛 폰이 깨어나 사고팖: 409 pt_fenced → 확실히 안 됨 · 보기만 · 보내기 409 · 텔레그램 꺼짐 조건 · 서버 기록 안 덮음', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1 }]));
  await holdPhone(W, ph); await ph.lease.syncStep();
  W.clock.t += 61e3; await W.R.tick();
  W.srv.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1, srv: 1 }])); await W.R.tick();
  const Eold = ph.lease.L.epoch;
  const before = W.R.mirror.keys.state.raw;
  // 폰은 아직 주인이라 생각 (hb 전)
  assert.equal(ph.lease.canOrder(), true);
  await assert.rejects(ph.broker.buy(ph.st, 'KRW-C', 6000, 100), e => e.nofill === true);
  assert.equal(ph.lease.canOrder(), false); assert.equal(ph.lease.view().canOrder, false, '텔레그램 쉼 (주인 아님)');
  await assert.rejects(ph.api.sellMarket('KRW-B', 1), e => e.kind === 'fenced');
  assert.equal(W.bithumb.posts.length, 0);
  ph.S.save('levels', { stale: 1 });
  const r = await pushNet(ph.sync, async body => { const x = await W.R.fetch(RELAY + '/srv/sync/push', { method: 'POST', headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': String(Eold), 'x-pt-dev': ph.lease.dev }, body: JSON.stringify(body) }); return x.status === 409 ? { stale: true } : x.json(); }, { epoch: Eold });
  assert.equal(r.stale, true);
  assert.equal(W.R.mirror.keys.state.raw, before, '서버 기록 그대로');
  ph.hide(true); await ph.lease.beat(); await ph.lease.syncStep();
  assert.equal(JSON.parse(ph.S.rawOf('state')).positions[0].srv, 1, '폰은 서버 값을 받음 (auth 덮음)');
});

test('🔁 T7 같은 조각 두 번 · 순서 바뀜 · 덜 온 묶음은 안 넣음', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state()); await holdPhone(W, ph);
  const big = 'x'.repeat(120e3); ph.S.save('notes', { big });
  const { items } = await ph.sync.take({ epoch: ph.lease.L.epoch, all: true });
  const reqs = chunkItems(items);
  assert.ok(reqs.length >= 3, '48KB 아래 조각들');
  for (const q of reqs) assert.ok(Buffer.byteLength(JSON.stringify({ batch: 'b', i: 0, n: 9, items: q })) < 48 * 1024);
  const send = (i, b = 'B1') => W.R.fetch(RELAY + '/srv/sync/push', { method: 'POST', headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': String(ph.lease.L.epoch), 'x-pt-dev': ph.lease.dev }, body: JSON.stringify({ batch: b, i, n: reqs.length, items: reqs[i] }) }).then(r => r.json());
  const head0 = W.R.mirror.head;
  for (let i = reqs.length - 1; i >= 1; i--) { const r = await send(i); assert.equal(r.done, false); }
  await send(1); // 같은 조각 두 번
  assert.equal(W.R.mirror.head, head0, '덜 온 묶음은 안 넣음');
  const r = await send(0); assert.equal(r.done, true);
  assert.equal(JSON.parse(W.R.mirror.keys.notes.raw).big.length, 120e3);
  const h1 = W.R.mirror.head;
  // 다 끝난 묶음을 또 보냄 → 그대로 (같은 e,s)
  for (let i = 0; i < reqs.length; i++) await send(i, 'B2');
  assert.equal(W.R.mirror.head, h1, '같은 것 두 번은 그대로');
  ph.sync.ack(r.acked, r.need);
  // 폰 받기 쪽: 같은 항목 두 번 · 조각 한 개만 → 안 넣음
  const ph2 = W.mkPhone();
  const p = W.R.pull(0);
  const parts = chunkItems(p.items.filter(x => x.k === 'notes').map(x => ({ ...x }))).flat().map(x => ({ ...x, rev: W.R.mirror.keys.notes.rev }));
  assert.ok(parts.length > 1);
  ph2.sync.importItems(parts.slice(0, 1), {});
  assert.equal(ph2.S.rawOf('notes'), null, '조각 하나로는 안 넣음');
  assert.equal(ph2.sync.pulledRev, 0);
  ph2.sync.importItems(p.items, { upto: p.upto }); ph2.sync.importItems(p.items, { upto: p.upto });
  assert.equal(ph2.S.rawOf('notes'), W.R.mirror.keys.notes.raw);
});

test('🔁 T8 옛 번호 덮어쓰기 없음 · 낮은 (e,s) 무시 · 기준(base) 틀린 줄 → need → 통째로 · 지문 틀림 → 되돌림', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state());
  ph.S.save('preds', Array.from({ length: 50 }, (_, i) => ({ src: 'TEAM', at: i, market: 'KRW-A', v: i })));
  await holdPhone(W, ph); await ph.lease.pushAll(true);
  const E = ph.lease.L.epoch, dev = ph.lease.dev;
  const post = (items, e = E) => W.R.fetch(RELAY + '/srv/sync/push', { method: 'POST', headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': String(e), 'x-pt-dev': dev }, body: JSON.stringify({ batch: 'q' + Math.random(), i: 0, n: 1, items }) });
  assert.equal((await post([{ k: 'state', e: E - 1, s: 1, kind: 'full', raw: '{}', h: fnv2('{}') }], E - 1)).status, 409);
  const cur = W.R.mirror.keys.state;
  const r1 = await (await post([{ k: 'state', e: cur.e, s: cur.s - 1, kind: 'full', raw: '{"old":1}', h: fnv2('{"old":1}') }])).json();
  assert.equal(r1.acked.state, cur.rev); assert.equal(W.R.mirror.keys.state.raw, cur.raw, '낮은 (e,s) 무시');
  // 줄 바뀜인데 기준이 틀림 → need → 폰은 통째로
  const pr = W.R.mirror.keys.preds;
  const r2 = await (await post([{ k: 'preds', e: E, s: 9e6, base: pr.rev - 1, kind: 'rows', ops: { del: [], put: [] }, h: pr.h }])).json();
  assert.deepEqual(r2.need, ['preds']);
  ph.sync.ack({}, ['preds']);
  const a = JSON.parse(ph.S.rawOf('preds')); a[3] = { ...a[3], v: 99 }; ph.S.save('preds', a);
  const t = await ph.sync.take({ epoch: E, force: true });
  assert.equal(t.items.find(x => x.k === 'preds').kind, 'full', 'need 뒤엔 통째로');
  ph.sync.unsent();
  // 지문 틀림 → 안 넣음 (need)
  const r3 = await (await post([{ k: 'preds', e: E, s: 9e6 + 1, kind: 'full', raw: '[]', h: fnv2('[1]') }])).json();
  assert.deepEqual(r3.need, ['preds']); assert.equal(W.R.mirror.keys.preds.raw, pr.raw);
  // 정상: 줄만 → 서버가 같은 값으로
  await ph.lease.pushAll(true);
  const a2 = JSON.parse(ph.S.rawOf('preds')); a2[10] = { ...a2[10], v: -1 }; ph.S.save('preds', a2);
  const t2 = await ph.sync.take({ epoch: E, force: true }); const it = t2.items.find(x => x.k === 'preds');
  assert.equal(it.kind, 'rows'); ph.sync.unsent();
  await ph.lease.pushAll(true);
  assert.equal(W.R.mirror.keys.preds.raw, ph.S.rawOf('preds'));
  // 받는 쪽: 줄 바뀜으로 받아도 글자 그대로
  const ph2 = W.mkPhone(); const p0 = W.R.pull(0); ph2.sync.importItems(p0.items, { upto: p0.upto });
  assert.equal(ph2.S.rawOf('preds'), ph.S.rawOf('preds'));
  // 받는 쪽 지문 틀림 → 넣지 않고 처음부터 다시
  const before = ph2.S.rawOf('preds');
  const bad = ph2.sync.importItems([{ k: 'preds', e: E, s: 1e9, base: W.R.mirror.keys.preds.rev, kind: 'rows', ops: { del: [], put: [['zz', '{"z":1}']] }, h: 'bad:1', rev: W.R.mirror.keys.preds.rev + 1 }]);
  assert.equal(bad.needFull, true); assert.equal(ph2.S.rawOf('preds'), before);
});

test('🔁 T9 "나 잠든다": 주문 중(busy)이면 일찍 안 넘김 · 쉬면 15초 · 그 뒤 보이면 취소', async () => {
  for (const kase of ['busy', 'idle', 'visible']) {
    const W = world(), ph = W.mkPhone();
    ph.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1 }]));
    await holdPhone(W, ph);
    ph.busy = kase === 'busy'; ph.idle = kase !== 'busy';
    ph.hide(true); ph.lease.sleep(); await new Promise(r => setTimeout(r, 10));
    assert.equal(W.R.sleepAt, W.clock.t);
    if (kase === 'visible') { W.clock.t += 5e3; ph.hide(false); await ph.lease.beat(); }
    W.clock.t += 16e3; await W.R.tick();
    assert.equal(W.R.lease.holder, kase === 'idle' ? 'server' : 'phone', kase);
    W.clock.t += 50e3; await W.R.tick();
    if (kase === 'busy') assert.equal(W.R.lease.holder, 'server', '60초 규칙은 그대로');
  }
});

test('🔁 T10 새 폰: 옛 폰이 살아 있으면 hb 답 drain → 주문 끝 → 마지막 기록 → 놓음 · 옛 폰은 그 뒤 막힘 · 대답 없는 옛 폰은 60초 뒤 바로', async () => {
  const W = world(), A = W.mkPhone(), Bp = W.mkPhone();
  A.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1 }]));
  await holdPhone(W, A); await A.lease.syncStep();
  await Bp.lease.checkFence();
  const r = await (await W.R.fetch(RELAY + '/srv/lease/request', { method: 'POST', body: JSON.stringify({ dev: Bp.lease.dev }) })).json();
  assert.equal(r.state, 'draining');
  A.S.save('state', state([{ id: 'P', market: 'KRW-B', qty: 1, last: 1 }]));
  A.idle = false;
  await A.lease.beat(); await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(A.drains, [true]);
  A.idle = true; for (let i = 0; i < 300 && A.lease.holding; i++) await new Promise(r => setTimeout(r, 2)); await new Promise(r => setTimeout(r, 10));
  assert.equal(W.R.lease.dev, Bp.lease.dev); assert.equal(A.lease.holding, false);
  assert.equal(JSON.parse(W.R.mirror.keys.state.raw).positions[0].last, 1, '마지막 기록 보냄');
  assert.deepEqual(A.drains, [true, false]);
  await Bp.lease.beat(); await new Promise(r => setTimeout(r, 20));
  assert.equal(Bp.lease.holding, true); assert.equal(JSON.parse(Bp.S.rawOf('state')).positions[0].last, 1);
  await assert.rejects(A.api.sellMarket('KRW-B', 1), e => e.kind === 'fenced');
  // 대답 없는 옛 폰 (B) → 60초 뒤 C 가 바로
  const Cp = W.mkPhone(); await Cp.lease.checkFence();
  W.clock.t += 61e3;
  assert.equal(await Cp.lease.request(), true); assert.equal(W.R.lease.dev, Cp.lease.dev);
});

test('🔁 T12 비밀: 키가 든 설정을 보내도 거울·받기·머리말에 없음 · 받는 폰은 자기 키 그대로', async () => {
  const W = world(), ph = W.mkPhone();
  const SEC = { bithumbKey: 'BK_live_access_9f8e7d6c5b', bithumbSecret: 'BS_secret_value_1234567890', claudeKey: 'sk-ant-zzzzzzzzzz', relayKey: 'abcdef0123456789abcdef01', tgToken: '123:AAHfake', tgChat: '987654321' };
  ph.S.save('settings', { ...SEC, relayIP: '13.124.119.8', srvMode: 'handoff', srvScope: 'exit', capitalKRW: 777 });
  ph.S.save('state', state()); await holdPhone(W, ph); await ph.lease.pushAll(true);
  const all = JSON.stringify(W.R.mirror) + JSON.stringify(W.R.pull(0)) + JSON.stringify(W.R.journal);
  for (const v of Object.values(SEC)) assert.equal(all.includes(v), false, v);
  assert.equal(JSON.parse(W.R.mirror.keys.settings.raw).capitalKRW, 777);
  assert.equal('srvScope' in JSON.parse(W.R.mirror.keys.settings.raw), false);
  const ph2 = W.mkPhone(); ph2.S.save('settings', { bithumbKey: 'MINE', relayIP: '1.1.1.1', capitalKRW: 1 });
  const p = W.R.pull(0); ph2.sync.importItems(p.items, { upto: p.upto });
  const got = JSON.parse(ph2.S.rawOf('settings'));
  assert.equal(got.bithumbKey, 'MINE'); assert.equal(got.relayIP, '1.1.1.1'); assert.equal(got.capitalKRW, 777);
  for (const k of ['devId', 'syncMeta', 'leaseMe', 'leaseOn']) assert.equal(k in W.R.mirror.keys, false, k);
});

test('🔁 C5 주인을 잃은 폰의 안 보낸 기록: auth 는 서버 값 · learn 목록은 합침 (서버 줄이 이김 + 폰 줄 붙임) → 다시 주인이 되면 보냄', async () => {
  const W = world(), ph = W.mkPhone();
  ph.S.save('state', state()); ph.S.save('preds', [{ src: 'TEAM', at: 1, market: 'KRW-A', y: null }]);
  await holdPhone(W, ph); await ph.lease.pushAll(true);
  W.clock.t += 61e3; await W.R.tick();
  W.srv.S.save('preds', [{ src: 'TEAM', at: 1, market: 'KRW-A', y: 1 }, { src: 'TEAM', at: 2, market: 'KRW-A' }]);
  W.srv.S.save('state', state([{ id: 'S' }])); await W.R.tick();
  // 폰은 그사이 (보기만 전에) 자기 기록을 씀
  ph.S.setLeaseHold('');
  ph.S.save('preds', [{ src: 'TEAM', at: 1, market: 'KRW-A', y: -5 }, { src: 'TEAM', at: 3, market: 'KRW-A' }]);
  ph.S.save('state', state([{ id: 'PHONE' }]));
  ph.hide(true); await ph.lease.beat(); await ph.lease.syncStep();
  assert.equal(JSON.parse(ph.S.rawOf('state')).positions[0].id, 'S');
  const pr = JSON.parse(ph.S.rawOf('preds'));
  assert.deepEqual(pr.map(x => [x.at, x.y]), [[1, 1], [2, undefined], [3, undefined]]);
  ph.hide(false); W.srv.idle = true;
  assert.equal(await ph.lease.request(), true);
  await ph.lease.pushAll(true);
  assert.equal(JSON.parse(W.R.mirror.keys.preds.raw).length, 3, '합친 줄을 보냄');
});

test('🔁 받기만: 정책 view 는 넘겨받지 않음 · off 는 묻고', async () => {
  const W = world(), ph = W.mkPhone();
  W.srv.S.save('state', state()); await W.R.takeover('cmd');
  await ph.lease.checkFence();
  W.R.policy = 'view';
  const r = await (await W.R.fetch(RELAY + '/srv/lease/request', { method: 'POST', body: JSON.stringify({ dev: ph.lease.dev }) })).json();
  assert.equal(r.state, 'view');
  ph.confirmAns = false;
  const l2 = makeLease({ side: 'phone', S: ph.S, ls: ph.S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'off' }), sync: ph.sync, fetchImpl: W.R.fetch, now: W.now, confirm: q => { ph.asked.push(q); return false; } });
  await l2.checkFence(); W.R.policy = 'off';
  assert.equal(await l2.acquire({ ask: true }), false);
  assert.deepEqual(ph.asked, [LMSG.ASK_TAKE]);
  assert.equal(W.R.lease.holder, 'server');
});
