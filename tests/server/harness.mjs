// 🔁 v227 서버 쪽 고장 넣기 시험 도구: 가짜 빗썸 · 가짜 전달 서버(펜스 · runner 꺼짐 스위치) · 가짜 앱(폰·서버) · 가짜 시계
//  runner 는 진짜 LeaseCtl + Mirror + lib.handle 을 씀 (크롬만 가짜 앱으로)
import * as fs from 'node:fs';
import { mkdtempSync, existsSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { LeaseCtl } from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
import * as SC from '../../server/synccore.mjs';
import { fnv2, diffRows, rowMap, splitItem } from '../../server/synccore.mjs';

export const TOKEN = 'T'.repeat(40);
export const PH_A = 'a1b2c3d4e5f60718', PH_B = 'b0b0b0b0b0b0b0b0';
export const KEYS = { bithumbKey: 'BK-abcdef123456', bithumbSecret: 'BS-zzzzzzzz9999', claudeKey: 'sk-ant-xxxxxxxx', relayKey: 'RK-qqqqqqqq', tgToken: '123456:TGTOKENVALUE', tgChat: '987654321' };

export function clock(t0 = 1_800_000_000_000) { const c = { t: t0, now: () => c.t, add: ms => { c.t += ms; return c.t; } }; return c; }

// ── 가짜 빗썸: 주문(POST)·취소(DELETE) 를 모두 적어 둠 · 지정가는 'wait' → fill() 로 체결
export class FakeBithumb {
  constructor() { this.posts = []; this.deletes = []; this.orders = new Map(); this.n = 0; this.krw = 1e6; this.coins = {}; }
  handle({ method, path: p, body }) {
    if (method === 'POST' && p === '/v1/orders') {
      const b = JSON.parse(body);
      this.posts.push(body);
      const uuid = 'u' + (++this.n);
      const o = { uuid, market: b.market, side: b.side, ord_type: b.ord_type, price: b.price, volume: b.volume, state: b.ord_type === 'limit' ? 'wait' : 'done' };
      this.orders.set(uuid, o);
      if (o.state === 'done') this.settle(o);
      return { status: 201, json: { uuid } };
    }
    if (method === 'DELETE' && p.startsWith('/v1/order?uuid=')) {
      const u = p.split('=')[1];
      this.deletes.push(u);
      const o = this.orders.get(u);
      if (!o || o.state !== 'wait') return { status: 400, json: { error: { name: 'order_not_found' } } };
      o.state = 'cancel';
      return { status: 200, json: { uuid: u } };
    }
    if (method === 'GET' && p.startsWith('/v1/orders')) return { status: 200, json: [...this.orders.values()] };
    if (method === 'GET' && p === '/v1/accounts') return { status: 200, json: [{ currency: 'KRW', balance: String(this.krw) }, ...Object.entries(this.coins).map(([c, v]) => ({ currency: c, balance: String(v) }))] };
    return { status: 404, json: { error: { name: 'nf' } } };
  }
  fill(uuid) { const o = this.orders.get(uuid); if (o?.state === 'wait') { o.state = 'done'; this.settle(o); } }
  settle(o) { const c = o.market.split('-')[1]; const v = +o.volume || 1; if (o.side === 'bid') this.coins[c] = (this.coins[c] || 0) + v; else this.coins[c] = (this.coins[c] || 0) - v; }
  get bids() { return this.posts.map(b => JSON.parse(b)).filter(b => b.side === 'bid'); }
  get asks() { return this.posts.map(b => JSON.parse(b)).filter(b => b.side === 'ask'); }
}

// ── 가짜 runner: 진짜 LeaseCtl · Mirror · lib.handle (다시 켜기 = 같은 폴더로 새로 만듦)
export function makeWorld({ policy = 'handoff', fenceOn = true } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'pt227-'));
  const w = { root, clk: clock(), logs: [], alerts: [], bithumb: new FakeBithumb(), relayUp: true, cut: new Set() };
  w.lib = path.join(root, 'lib'); w.markers = path.join(root, 'fence'); w.flagDir = path.join(root, 'etc');
  mkdirSync(w.lib, { recursive: true }); mkdirSync(w.markers, { recursive: true }); mkdirSync(w.flagDir, { recursive: true });
  w.flag = path.join(w.flagDir, 'fence-on');
  if (fenceOn) writeFileSync(w.flag, '');
  w.journal = path.join(w.lib, 'fence.jsonl');
  w.srv = new FakeApp(w, { owner: 'server', dev: 'srv', name: 'srv' });
  w.boot = () => {
    w.mirror = new Mirror(path.join(w.lib, 'mirror'), { now: w.clk.now, log: s => w.logs.push('M ' + s), strip: o => L.stripSecrets(o), redact: s => L.redactValues(s, L.secretValues(KEYS)) }).load();
    w.ctl = new LeaseCtl({ dir: w.lib, markerDir: w.markers, journalFile: w.journal, flagFile: w.flag, mirror: w.mirror, app: w.srv.adapter(), now: w.clk.now, log: s => w.logs.push(s), alert: s => w.alerts.push(s), hasKeys: () => true });
    w.ctl.boot();
    return w.ctl;
  };
  w.cmdsSent = [];
  w.bridge = { cmd: async (n, a) => { w.cmdsSent.push([n, a]); return { ok: true, msg: 'ok ' + n }; }, status: async () => ({ ok: true, running: false, mode: 'live', positions: [] }) };
  w.boot();
  if (policy) w.ctl.persist({ ...w.ctl.lease, policy });
  // /srv/* (토큰은 Caddy 가 붙임)
  w.srvCall = async (method, p, body, headers = {}) => {
    const r = await L.handle({ method, path: p, body: body == null ? '' : JSON.stringify(body), headers: { 'x-pt-srv': TOKEN, 'content-type': 'application/json', ...headers } }, { bridge: w.bridge, ctl: w.ctl, token: TOKEN, values: L.secretValues(KEYS), up: () => 1, leaseAt: () => 0, lease: async () => ({ ok: true, msg: 'legacy' }) });
    return r;
  };
  // 가짜 전달 서버 (§3 그대로): 펜스 켜짐 + GET 아님 → runner /fence (꺼져 있으면 표시 파일) → 빗썸
  w.relay = async (from, req) => {
    if (w.cut.has(from)) throw Object.assign(new Error('network'), { net: true });
    if (!['GET', 'HEAD'].includes(req.method) && existsSync(w.flag)) {
      const h = {}; for (const [k, v] of Object.entries(req.headers || {})) h[k.toLowerCase()] = v;
      if (w.relayUp) {
        const r = await L.handle({ method: 'GET', path: '/fence', headers: { ...h, authorization: undefined, 'x-pt-srv': TOKEN, 'x-pt-gate': 'fa', 'x-forwarded-method': req.method, 'x-forwarded-uri': req.path } }, { ctl: w.ctl, token: TOKEN });
        if (r.code !== 200) return { status: r.code, json: r.json };
      } else {
        const o = h['x-pt-owner'], e = h['x-pt-epoch'], d = h['x-pt-dev'];
        // 🔁 v227 검사: 예비는 매도·취소만 (X-PT-Side ask·del) · 통과한 것은 로그 (Caddy 와 같게)
        //  넘겨주는 중(.drain 표시)은 취소·매도(X-PT-Ord 가 {"s":"ask" 로 시작)만
        const id = /^(phone|server)$/.test(o || '') && /^[0-9]{1,12}$/.test(e || '') && /^[a-z0-9]{3,40}$/.test(d || '') && /^[A-Za-z0-9_-]{4,800}={0,2}$/.test(h['x-pt-ord'] || '');
        const ok = id && ((/^(ask|del)$/.test(h['x-pt-side'] || '') && existsSync(path.join(w.markers, `${o}-${e}-${d}`)))
          || ((req.method === 'DELETE' || /^eyJzIjoiYXNrIi/.test(h['x-pt-ord'])) && existsSync(path.join(w.markers, `${o}-${e}-${d}.drain`))));
        if (ok && w.fbLog) fs.appendFileSync(w.fbLog, JSON.stringify({ ts: w.clk.now() / 1000, status: 200, request: { headers: Object.fromEntries(Object.entries(h).map(([k, v]) => [k, [v]]).concat([['x-forwarded-method', [req.method]], ['x-forwarded-uri', [req.path]]])) } }) + '\n');
        if (!ok) return { status: 409, json: { error: { name: 'pt_fenced', message: 'runner down' } } };
      }
    }
    return w.bithumb.handle(req);
  };
  w.phone = (dev = PH_A) => new FakeApp(w, { owner: 'phone', dev, name: 'phone-' + dev.slice(0, 2) });
  w.tick = async (ms = 0) => { if (ms) w.clk.add(ms); await w.ctl.tick(); };
  // 시계를 step 씩 움직이며 tick
  w.run = async (ms, step = 1e3) => { for (let t = 0; t < ms; t += step) await w.tick(step); };
  w.markerList = () => fs.readdirSync(w.markers).sort();
  w.done = () => rmSync(root, { recursive: true, force: true });
  return w;
}

// ── 가짜 앱 (폰·서버 공통): 키 저장소 · (e,s) · 동기화 · 펜스 헤더 · 주문
export class FakeApp {
  constructor(w, { owner, dev, name }) {
    this.w = w; this.owner = owner; this.dev = dev; this.name = name;
    this.ls = new Map(); this.es = new Map(); this.s = 0; this.keyRev = new Map(); this.snap = new Map(); this.dirty = new Set();
    this.importedRev = 0;
    this.L = { on: null, holder: 'none', epoch: 0, me: false, phase: 'held' };
    this.imported = owner === 'server';
    this.drainHold = false; this.frozen = false; this.busyN = 0; this.tg = [];
    this.takeovers = []; this.counters = { trades: 0 };
    this.positions = new Map();
    this.alive = true; this.pageOk = true; this.protoN = 1;
  }
  get epoch() { return this.L.epoch; }
  write(k, v) { this.ls.set(k, JSON.stringify(v)); this.dirty.add(k); }
  read(k) { const r = this.ls.get(k); return r == null ? null : JSON.parse(r); }
  canOrder() { return this.L.on === false || (this.L.me && this.imported && this.L.phase !== 'frozen' && !this.frozen); }
  headers(ord) {
    if (this.L.on === false) return {};
    if (!this.canOrder()) throw Object.assign(new Error('fenced'), { kind: 'fenced', local: true });
    return { 'x-pt-owner': this.owner, 'x-pt-epoch': String(this.L.epoch), 'x-pt-dev': this.dev, 'x-pt-side': ord.u ? 'del' : ord.s === 'ask' ? 'ask' : 'bid', 'x-pt-ord': Buffer.from(JSON.stringify(ord)).toString('base64url') };
  }
  // 주문 → { ok, uuid } | { nofill, why }
  async order(market, side, { type = side === 'bid' ? 'price' : 'market', price = null, volume = null } = {}) {
    if (side === 'bid' && this.drainHold) return { nofill: true, why: 'drain' };
    const body = JSON.stringify({ market, side, ord_type: type, price, volume });
    const ord = { s: side, m: market, t: type, p: price, v: volume, ct: this.w.clk.now() }; // 앱(ordOf)처럼 s 가 맨 앞
    this.counters.trades++;
    let r;
    try { r = await this.w.relay(this.name, { method: 'POST', path: '/v1/orders', headers: this.headers(ord), body }); } catch (e) {
      this.counters.trades--;
      if (e.kind === 'fenced') return { nofill: true, why: 'local' };
      return { nofill: true, why: 'net' };
    }
    if (r.status === 409 && String(r.json?.error?.name || '').startsWith('pt_')) { this.counters.trades--; this.onFenced(r.json.error.name); return { nofill: true, why: r.json.error.name }; }
    return { ok: true, uuid: r.json.uuid };
  }
  async cancel(uuid) {
    try {
      const r = await this.w.relay(this.name, { method: 'DELETE', path: '/v1/order?uuid=' + uuid, headers: this.headers({ u: uuid, ct: this.w.clk.now() }) });
      if (r.status === 409) { this.onFenced(r.json?.error?.name); return false; }
      return r.status === 200;
    } catch { return false; }
  }
  onFenced(name) { if (name === 'pt_fenced' || name === 'pt_frozen') { this.L.me = false; this.imported = this.owner === 'server' ? this.imported : false; } }
  notify(text) { if (this.canOrder()) this.tg.push(text); }

  // ── 폰 쪽 HTTP (/srv)
  async call(method, p, body, h) { if (this.w.cut.has(this.name)) throw new Error('net'); return this.w.srvCall(method, p, body, h); }
  async hb(extra = {}) {
    const r = await this.call('POST', '/lease/hb', { dev: this.dev, epoch: this.L.epoch, visible: true, run: true, auto: false, kill: false, idle: !this.busyN, busy: !!this.busyN, policy: 'handoff', scope: 'full', proto: 1, ...extra });
    this.lastHb = r.json; this.absorb(r.json);
    return r.json;
  }
  absorb(j) { if (!j) return; this.L.on = true; this.L.holder = j.holder; this.L.phase = j.phase; if (!j.me) { this.L.me = false; } else if (j.epoch === this.L.epoch) this.L.me = true; }
  async getLease() { const r = await this.call('GET', `/lease?dev=${this.dev}`); return r.json; }
  // 달라고 하기 → 받을 때까지 (maxTicks 번 1초씩)
  async request({ maxTicks = 400 } = {}) {
    await this.pullAll();
    let r = (await this.call('POST', '/lease/request', { dev: this.dev, rev: this.importedRev })).json;
    for (let i = 0; i < maxTicks && r.state === 'draining'; i++) {
      await this.w.tick(1e3);
      const g = await this.getLease();
      if (g.me) { r = { ...g, state: 'granted' }; break; }
      if (g.holder === 'server' && g.phase === 'held' && g.denied) { r = { ...g, state: 'denied' }; break; }
    }
    if (r.state === 'granted') {
      this.L = { on: true, holder: 'phone', epoch: r.epoch, me: true, phase: 'held' };
      await this.pullAll();
      this.imported = true;
    }
    return r;
  }
  async release() { await this.pushAll(); return (await this.call('POST', '/lease/release', { dev: this.dev, epoch: this.L.epoch, rev: this.ackRev || 0 })).json; }
  async sleep({ idle = true, busy = false } = {}) { return (await this.call('POST', '/lease/sleep', { dev: this.dev, epoch: this.L.epoch, idle, busy })).json; }

  // ── 동기화 (synccore 그대로)
  makeItems(all = false, max = 1 << 20) {
    const items = [];
    for (const k of [...this.dirty]) {
      const raw = this.ls.get(k);
      const e = this.L.epoch, s = ++this.s;
      if (raw == null) { items.push({ k, e, s, kind: 'del' }); continue; }
      let arr = null; try { arr = JSON.parse(raw); } catch { /* 글자 */ }
      const base = this.keyRev.get(k);
      if (Array.isArray(arr) && this.snap.has(k) && base != null && !all) {
        const d = diffRows(this.snap.get(k), arr, SC.NEWEST_FIRST.includes(k));
        if (d.ops) items.push({ k, e, s, base, kind: 'rows', ops: d.ops, h: fnv2(raw), _map: d.map });
        else items.push({ k, e, s, kind: 'full', raw, h: fnv2(raw), _map: d.map });
      } else items.push({ k, e, s, kind: 'full', raw, h: fnv2(raw), _map: Array.isArray(arr) ? rowMap(arr) : null });
    }
    return items.flatMap(it => splitItem(it, max));
  }
  ackItems(items, acked, need) {
    for (const it of items) {
      if (acked?.[it.k] != null && !(need || []).includes(it.k)) { this.keyRev.set(it.k, acked[it.k]); if (it._map) this.snap.set(it.k, it._map); this.dirty.delete(it.k); }
      if ((need || []).includes(it.k)) { this.snap.delete(it.k); }
    }
  }
  // 폰: 48KB 조각 묶음으로 push
  async pushAll() {
    if (!this.dirty.size) return { ok: true };
    const items = this.makeItems(false, 40 * 1024).map(({ _map, ...x }) => x);
    const maps = new Map(this.makeItemsMaps());
    const chunks = []; let c = [], b = 0;
    for (const it of items) { const n = JSON.stringify(it).length; if (c.length && b + n > 40 * 1024) { chunks.push(c); c = []; b = 0; } c.push(it); b += n; }
    chunks.push(c);
    const batch = 'b' + this.w.clk.now() + Math.random().toString(36).slice(2, 8);
    let last = null;
    for (let i = 0; i < chunks.length; i++) {
      const r = await this.call('POST', '/sync/push', { batch, i, n: chunks.length, items: chunks[i] }, { 'x-pt-owner': 'phone', 'x-pt-epoch': String(this.L.epoch), 'x-pt-dev': this.dev });
      if (r.code !== 200) return { ok: false, code: r.code, json: r.json };
      last = r.json;
    }
    if (last?.done) {
      this.ackRev = last.rev;
      for (const it of items) if (last.acked[it.k] != null && !last.need.includes(it.k)) { this.keyRev.set(it.k, last.acked[it.k]); const m = maps.get(it.k); if (m) this.snap.set(it.k, m); this.dirty.delete(it.k); }
      for (const k of last.need) this.snap.delete(k);
    }
    return { ok: true, ...last };
  }
  makeItemsMaps() { const out = []; for (const k of this.dirty) { try { const a = JSON.parse(this.ls.get(k)); if (Array.isArray(a)) out.push([k, rowMap(a)]); } catch { /* 그대로 */ } } return out; }
  async pullAll() {
    for (let n = 0; n < 50; n++) {
      const r = (await this.call('GET', `/sync/pull?since=${this.importedRev}&dev=${this.dev}`)).json;
      this.importItems(r.items, r.upto);
      if (!r.more) return r;
    }
  }
  importItems(items, upto) {
    const { joinParts, applyOps, NEWEST_FIRST } = SC;
    const { items: list } = joinParts(items);
    const need = [];
    for (const it of list) {
      if (it.kind === 'del') { this.ls.delete(it.k); this.keyRev.set(it.k, it.rev); continue; }
      let raw = it.raw;
      if (it.kind === 'rows') {
        if (this.keyRev.get(it.k) !== it.base) { need.push(it.k); continue; }
        raw = applyOps(this.ls.get(it.k), it.ops, NEWEST_FIRST.includes(it.k));
        if (raw == null || fnv2(raw) !== it.h) { need.push(it.k); continue; }
      }
      this.ls.set(it.k, raw); this.keyRev.set(it.k, it.rev); this.es.set(it.k, [it.e, it.s]); this.dirty.delete(it.k);
      try { const a = JSON.parse(raw); if (Array.isArray(a)) this.snap.set(it.k, rowMap(a)); } catch { /* 그대로 */ }
    }
    if (upto != null && !need.length) this.importedRev = Math.max(this.importedRev, upto);
    return need;
  }

  // ── 서버 앱 (ptSrv) 다리
  adapter() {
    const self = this;
    const chk = () => { if (!self.alive || !self.pageOk) throw new Error('앱 응답 없음'); };
    return {
      ready: async () => self.alive && self.pageOk,
      proto: async () => { chk(); return self.protoN; },
      idle: async () => { chk(); return !self.busyN; },
      cmd: async (n) => { chk(); if (n === 'drain') self.drainHold = true; if (n === 'undrain') self.drainHold = false; self.cmds = [...(self.cmds || []), n]; return { ok: true }; },
      lease: async (a) => { chk(); self.L = { on: a.on, holder: a.holder, epoch: a.epoch, me: !!a.me, phase: a.phase }; self.frozen = false; self.leaseCalls = [...(self.leaseCalls || []), a]; return { ok: true }; },
      freeze: async () => { chk(); self.frozen = true; return !self.busyN; },
      syncTake: async ({ all } = {}) => { chk(); const items = self.makeItems(!!all); self._taken = items; return { items: items.map(({ _map, ...x }) => x), more: false }; },
      syncAck: async (acked, need) => { chk(); self.ackItems(self._taken || [], acked, need); return true; },
      syncImport: async ({ items, upto } = {}) => { chk(); const need = items?.length ? self.importItems(items, upto) : []; if (!items?.length && upto != null) self.importedRev = Math.max(self.importedRev, upto); return { rev: self.importedRev, need }; },
      takeover: async (a) => { chk(); self.takeovers.push(a); self.drainHold = false; self.frozen = false; if (self.onTakeover) await self.onTakeover(a); return { ok: true }; },
    };
  }
}
