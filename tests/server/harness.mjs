// ☁️ v228 서버 쪽 시험 도구: 가짜 서버 앱(proto 2 · 크롬 대신) · 가짜 시계 · 폰 쪽 옮기기 도우미
//  runner 는 진짜 ModeCtl + Hub + Mirror + lib.handle 을 씀 (크롬 페이지만 FakeApp)
import { mkdtempSync, mkdirSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { ModeCtl } from '../../server/mode.mjs';
import { Hub } from '../../server/stream.mjs';
import { Mirror } from '../../server/mirror.mjs';
import { fnv2, stripSettings } from '../../server/synccore.mjs';

export const TOKEN = 'T'.repeat(40);
export const FENCE_TOK = 'F'.repeat(20) + '_fence-token-0123456789ab';
export const KEYS = { bithumbKey: 'BK-abcdef123456', bithumbSecret: 'BS-zzzzzzzz9999', claudeKey: 'sk-ant-xxxxxxxx', relayKey: 'RK-qqqqqqqq', tgToken: '123456:TGTOKENVALUE', tgChat: '987654321', fenceTok: FENCE_TOK };
export const SID = 'a1b2c3d4e5f60718', SID2 = 'b0b0b0b0b0b0b0b0', SID3 = 'c0c0c0c0c0c0c0c0';
export const MASKS = L.maskValues(KEYS);

export function clock(t0 = 1_800_000_000_000) { const c = { t: t0, now: () => c.t, add: ms => { c.t += ms; return c.t; } }; return c; }

// ── 가짜 서버 앱 (globalThis.ptSrv proto 2 흉내) · 저장소는 글자 그대로
export class FakeApp {
  constructor({ now = Date.now, emit = () => {}, order = null } = {}) {
    this.now = now; this.emitFn = emit; this.orderFn = order;
    this.store = new Map([['settings', JSON.stringify({ mode: 'live', minConfidence: 70, ...KEYS })]]);
    this.proto = 2;
    this.running = false; this.auto = false; this.kill = false; this.exitOnly = false; this.frozen = false; this.modeOn = false;
    this.busyN = 0; this.intents = 0;
    this.calls = []; this.hold = []; this.price = {};
    this.fail = {}; // { adopt: 'throw'|'bad', start: 'throw', read: true }
    // ☁️ 끄기(전부 팔기)용 가짜 빗썸: bal (없으면 보유 양) · waits 미체결 · stuck 취소 안 됨 · failSell 매도 확인 안 됨 · hang 매도가 안 끝남
    this.bit = { bal: {}, waits: [], stuck: new Set(), failSell: new Set(), sells: [], cancels: [], hang: null };
  }
  balOf(m) { if (m in this.bit.bal) return this.bit.bal[m]; return (this.state().positions || []).filter(p => p.market === m).reduce((a, p) => a + (+p.qty || 0), 0); }
  pxOf(m) { const p = (this.state().positions || []).find(x => x.market === m); return this.price[m] ?? p?.entry ?? 100; }
  jadd(row) { const j = JSON.parse(this.store.get('journal') || '[]'); j.push(row); this.store.set('journal', JSON.stringify(j)); }
  offPos() {
    this.calls.push(['offPos']);
    const ps = this.state().positions || [];
    return { ok: true, positions: ps.map(p => ({ id: String(p.id ?? p.market), m: p.market, q: p.qty, px: this.pxOf(p.market) })), intents: this.intents, intentMk: [], markets: [...new Set(ps.map(p => p.market))] };
  }
  async offCancel({ markets = [] } = {}) {
    this.calls.push(['offCancel', markets]);
    if (this.orderFn) for (const o of this.bit.waits.filter(x => markets.includes(x.market))) { const r = await this.orderFn({ method: 'DELETE', path: '/v1/order?uuid=' + o.uuid, headers: { 'x-pt-fence': this.tok ?? FENCE_TOK, 'x-pt-dev': 'srv' }, body: null }); if (r?.status !== 200) this.bit.stuck.add(o.uuid); }
    for (const o of [...this.bit.waits]) if (markets.includes(o.market) && !this.bit.stuck.has(o.uuid)) { this.bit.cancels.push(o.uuid); this.bit.waits = this.bit.waits.filter(x => x !== o); }
    const left = this.bit.waits.filter(o => markets.includes(o.market));
    return { ok: true, left: left.length, markets: [...new Set(left.map(o => o.market))] };
  }
  async offSell({ id, dustKrw = 5000 } = {}) {
    this.calls.push(['offSell', id]);
    const st = this.state(), p = (st.positions || []).find(x => String(x.id ?? x.market) === String(id));
    if (!p) return { ok: true, gone: true };
    if (this.bit.hang?.m === p.market) await this.bit.hang.p;
    if (this.bit.failSell.has(p.market)) return { ok: false, msg: '확인 못 함' };
    const px = this.pxOf(p.market), krw = this.balOf(p.market) * px, dust = krw < dustKrw;
    if (!dust && this.orderFn) { const r = await this.sell(p.market, 'srvoff'); if (!r.ok) return { ok: false, msg: `매도 ${r.status || ''} ${r.name || ''}` }; } // 장애 시험: 진짜 Caddy 를 지나 가짜 빗썸으로
    if (!dust) { this.bit.sells.push(p.market); this.bit.bal[p.market] = 0; }
    const st2 = this.state(); st2.positions = (st2.positions || []).filter(x => x.market !== p.market); this.setState(st2);
    this.jadd({ at: new Date(this.now()).toISOString(), pid: String(p.id ?? p.market), market: p.market, pnl: 1, why: 'srvoff', ...(dust ? { gone: true } : {}) });
    return { ok: true, ...(dust ? { dust: true } : { sold: true }), krw };
  }
  offVerify({ markets = [], dustKrw = 5000, bithumb = false } = {}) {
    this.calls.push(['offVerify', markets, ...(bithumb ? ['bithumb'] : [])]);
    if (this.fail.verify) throw new Error('page crashed');
    const pm = (this.state().positions || []).map(p => p.market);
    const held = new Set(bithumb ? [] : pm);
    if (bithumb) markets = [...new Set([...pm, ...markets])];
    for (const m of markets) if (this.balOf(m) * this.pxOf(m) >= dustKrw) held.add(m);
    for (const o of this.bit.waits) if (markets.includes(o.market)) held.add(o.market);
    const it = bithumb ? 0 : this.intents;
    return { ok: !held.size && !it, held: [...held], intents: it };
  }
  emit(t, extra) { try { this.emitFn(JSON.stringify({ t, ...extra })); } catch { /* 그대로 */ } }
  state() { try { return JSON.parse(this.store.get('state') || 'null') || { positions: [] }; } catch { return { positions: [] }; } }
  setState(st) { this.store.set('state', JSON.stringify({ ...st, savedAt: this.now() })); this.emit('st', { d: { pos: (st.positions || []).map(p => ({ m: p.market, q: p.qty, e: p.entry, s: p.stop })) } }); }
  runObj() { return { run: this.running, auto: this.auto, kill: this.kill, at: this.now() }; }
  saveRun() { this.store.set('run', JSON.stringify(this.runObj())); }
  // ── 다리 (proto 2)
  status() { const st = this.state(); return { ok: true, ver: 'pt-v228', beatAt: this.now(), running: this.running, auto: this.auto, paused: this.kill, mode: 'live', positions: (st.positions || []).map(p => ({ m: p.market, qty: p.qty, entry: p.entry, px: this.price[p.market] ?? p.entry, stop: p.stop })), intents: this.intents }; }
  idle() { return this.busyN === 0 && this.intents === 0; }
  snap() { const st = this.state(); return { pos: (st.positions || []).map(p => ({ m: p.market, n: p.market.slice(4), q: p.qty, e: p.entry, s: p.stop, tg: 0, via: 'meet', o: 1 })), run: { on: this.running, auto: this.auto, kill: this.kill, noBuy: this.kill, exitOnly: this.exitOnly }, eq: 1e6, intents: this.intents }; }
  hashOf(k, raw) { if (k !== 'settings') return fnv2(raw); let o; try { o = JSON.parse(raw); } catch { return fnv2(raw); } return fnv2(JSON.stringify(stripSettings(L.stripSecrets(o)))); }
  stateH() { return fnv2(this.store.get('state') || ''); }
  dump() { const o = {}; for (const [k, v] of this.store) o[k] = { h: fnv2(v), size: v.length }; return o; }
  read(k) { if (this.fail.read) throw new Error('read fail'); return this.store.has(k) ? this.store.get(k) : null; }
  adopt({ items } = {}) {
    this.calls.push(['adopt', (items || []).map(x => x.k)]);
    if (this.fail.adopt === 'throw') throw new Error('page crashed');
    const h = {};
    for (const { k, raw } of items || []) {
      let v = raw;
      if (k === 'settings') { const cur = JSON.parse(this.store.get('settings') || '{}'); const sec = {}; for (const s of L.SECRET_KEYS) if (cur[s]) sec[s] = cur[s]; v = JSON.stringify({ ...JSON.parse(raw), ...sec }); }
      this.store.set(k, v);
      h[k] = this.hashOf(k, v);
    }
    if (this.fail.adopt === 'bad') h.state = 'deadbeefdeadbeef:1';
    return { ok: true, h };
  }
  start(run) {
    this.calls.push(['start', run]);
    if (this.fail.start === 'throw') throw new Error('start fail');
    if (!this.modeOn) return { ok: false, msg: '☁️ 서버 모드가 꺼져 있어요' };
    this.running = run?.run !== false; this.auto = !!run?.auto; this.kill = !!run?.kill; this.exitOnly = false; this.frozen = false;
    this.saveRun();
    return { ok: true };
  }
  park() { this.calls.push(['park']); this.running = false; this.auto = false; this.exitOnly = false; this.frozen = false; return { ok: true }; }
  mode(on) { this.calls.push(['mode', on]); this.modeOn = !!on; return { ok: true }; }
  audit() { return { ok: true, pos: (this.state().positions || []).map(p => ({ m: p.market, q: p.qty })), accounts: this.accounts || [], intents: [], prices: this.price }; }
  secrets(o) { const c = JSON.parse(this.store.get('settings') || '{}'); for (const k of [...L.SECRET_KEYS, 'relayIP']) if (typeof o?.[k] === 'string') c[k] = o[k]; this.store.set('settings', JSON.stringify(c)); return { ok: true }; }
  async cmd(name, arg) {
    this.calls.push(['cmd', name, arg]);
    const BUY = ['start', 'auto', 'resume', 'analyze'];
    if (BUY.includes(name) && !(name === 'auto' && arg?.on === false) && !this.modeOn) return { ok: false, msg: '☁️ 서버 모드가 꺼져 있어요' };
    switch (name) {
      case 'start': this.running = true; break;
      case 'stop': this.running = false; break;
      case 'pause': this.kill = true; break;
      case 'resume': this.kill = false; break;
      case 'auto': this.auto = arg?.on ?? !this.auto; if (this.auto) this.running = true; break;
      case 'analyze': this.emit('ui', { f: 'gather', a: ['지금 분석'] }); break;
      case 'exitOnly': this.exitOnly = arg?.on !== false; break;
      case 'undrain': this.exitOnly = false; this.frozen = false; break;
      case 'drain': this.exitOnly = true; break;
      case 'sell': { const r = await this.sell(arg.m, 'cmd'); return { ok: r.ok, msg: r.ok ? '팔았어요' : r.name || '못 팔았어요' }; }
      case 'extsell': { const st = this.state(); st.positions = (st.positions || []).filter(p => p.market !== arg.m); this.setState(st); this.extsold = [...(this.extsold || []), arg.m]; break; }
      case 'auditHold': this.hold = arg?.ms || []; break;
      case 'ackAudit': this.hold = this.hold.filter(m => m !== arg?.m); break;
      case 'settings': { const c = JSON.parse(this.store.get('settings') || '{}'); this.store.set('settings', JSON.stringify({ ...c, ...(arg?.patch || {}) })); break; }
      default: return { ok: false, msg: '모르는 명령' };
    }
    if (!['exitOnly', 'undrain', 'drain'].includes(name)) this.saveRun(); // 잠깐 막기는 저장 안 함 (v226 drain 처럼)
    return { ok: true, msg: '됐어요', run: { on: this.running, auto: this.auto, kill: this.kill } };
  }
  // ── 주문 (서버 앱 = X-PT-Fence 를 붙임 · bithumb.js 처럼 서버 표시+표 있으면 늘)
  headers(side, m) {
    const ord = Buffer.from(JSON.stringify({ s: side, m, t: side === 'bid' ? 'price' : 'market' })).toString('base64url');
    return { 'x-pt-side': side, 'x-pt-ord': ord, 'x-pt-dev': 'srv', 'x-pt-fence': this.tok ?? FENCE_TOK };
  }
  async buy(m, why = 'meet') {
    if (!this.modeOn || this.exitOnly || this.frozen || this.kill || this.hold.includes(m)) return { ok: false, name: 'local' };
    this.intents++;
    try {
      const r = await this.orderFn?.({ method: 'POST', path: '/v1/orders', headers: this.headers('bid', m), body: JSON.stringify({ market: m, side: 'bid', ord_type: 'price', price: 5000, pt_tag: 'srv:' + why }) });
      if (r?.status === 201) { const st = this.state(); st.positions = [...(st.positions || []), { market: m, qty: 1, entry: this.price[m] || 100, stop: (this.price[m] || 100) * 0.97 }]; this.setState(st); this.emit('trade', { d: { s: 'B', m, q: 1, px: this.price[m] || 100 } }); return { ok: true }; }
      return { ok: false, status: r?.status, name: r?.json?.error?.name };
    } finally { this.intents--; }
  }
  async sell(m, why = 'stop') {
    if (this.frozen) return { ok: false, name: 'local' };
    this.intents++;
    try {
      const r = await this.orderFn?.({ method: 'POST', path: '/v1/orders', headers: this.headers('ask', m), body: JSON.stringify({ market: m, side: 'ask', ord_type: 'market', volume: 1, pt_tag: 'srv:' + why }) });
      if (r?.status === 201) { const st = this.state(); st.positions = (st.positions || []).filter(p => p.market !== m); this.setState(st); this.emit('trade', { d: { s: 'S', m, q: 1, px: this.price[m] || 100 } }); return { ok: true }; }
      return { ok: false, status: r?.status, name: r?.json?.error?.name };
    } finally { this.intents--; }
  }
  // 손절 엔진 한 번 (근무 중 · 얼림 아님)
  async exits() {
    if (!this.modeOn || this.frozen || !this.running) return [];
    const out = [];
    for (const p of [...(this.state().positions || [])]) { const px = this.price[p.market]; if (px != null && px <= p.stop) out.push([p.market, await this.sell(p.market, 'stop')]); }
    return out;
  }
  // ModeCtl 이 쓰는 모양 (모두 Promise)
  adapter() {
    const a = this, w = f => (...x) => { try { return Promise.resolve(f(...x)); } catch (e) { return Promise.reject(e); } };
    return { proto: w(() => a.proto), status: w(() => a.status()), idle: w(() => a.idle()), dump: w(() => a.dump()), read: w(k => a.read(k)), adopt: w(x => a.adopt(x)), start: w(r => a.start(r)), park: w(() => a.park()), mode: w(on => a.mode(on)), cmd: w((n, x) => a.cmd(n, x)), snap: w(() => a.snap()), audit: w(() => a.audit()), offPos: w(() => a.offPos()), offCancel: w(ms => a.offCancel({ markets: ms })), offSell: w(x => a.offSell(x)), offVerify: w(x => a.offVerify(x)) };
  }
  // makeBridge 대신 (lib.handle · chaos runner 가 부르는 것)
  bridge() {
    const a = this;
    return { ...this.adapter(), call: async (n, x) => a[n](x), secrets: async o => { a.secrets(o); return true; }, ready: async () => true, drain: async () => { a.exitOnly = true; return a.idle(); }, undrain: async () => { a.exitOnly = false; } };
  }
}

// ── 폰 쪽 옮기기 (migrate.js 흉내): 항목 → gz 조각 (≤48KB 본문)
export function partsOf(sid, k, raw, { enc = 'gz', partBytes = 33 * 1024 } = {}) {
  const buf = enc === 'gz' ? gzipSync(Buffer.from(raw, 'utf8')) : Buffer.from(raw, 'utf8');
  const n = Math.max(1, Math.ceil(buf.length / partBytes));
  const h = fnv2(raw);
  return Array.from({ length: n }, (_, i) => ({ sid, k, i, n, h, enc, b: buf.subarray(i * partBytes, (i + 1) * partBytes).toString('base64url') }));
}
// OFF 받은 조각 → 글자
export function joinGz(parts) { return gunzipSync(Buffer.concat(parts.map(p => Buffer.from(p.b, 'base64url')))).toString('utf8'); }

// ── 단위 시험용 세계: 진짜 ModeCtl · Hub · Mirror · lib.handle + FakeApp (가짜 시계 · 빠른 기다림)
export function makeWorld({ flag = false, cfg = {} } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'pt228-'));
  const w = { root, clk: clock(), logs: [], alerts: [], frames: [], inst: 'i-box1' };
  w.lib = path.join(root, 'lib'); w.flagDir = path.join(root, 'fence');
  mkdirSync(w.lib, { recursive: true }); mkdirSync(w.flagDir, { recursive: true });
  w.flag = path.join(w.flagDir, 'mode-on');
  w.app = new FakeApp({ now: w.clk.now, emit: s => w.hub?.ingest(s) });
  w.boot = () => {
    w.mirror = new Mirror(path.join(w.lib, 'mirror'), { now: w.clk.now, log: s => w.logs.push('M ' + s), strip: o => L.stripSecrets(o), redact: s => L.redactValues(s, MASKS) }).load();
    w.hub = new Hub({ now: w.clk.now, redact: s => L.redactValues(s, MASKS), snap: async () => w.app.snap(), info: () => ({ mode: w.ctl?.frame() }), noTimer: true });
    const push = w.hub.push.bind(w.hub);
    w.hub.push = (t, d) => { w.frames.push({ t, d }); return push(t, d); };
    w.ctl = new ModeCtl({ dir: w.lib, flagFile: w.flag, mirror: w.mirror, app: w.app.adapter(), now: w.clk.now, log: s => w.logs.push(s), alert: (s, k) => w.alerts.push([k, s]), emit: (t, d) => w.hub.push(t, d), hasKeys: () => true, secrets: () => MASKS, instanceId: () => w.inst, journalFile: path.join(w.lib, 'fence.jsonl'), cfg: { pollMs: 1, offSettleMs: 30, offCancelWaitMs: 5, ...cfg }, sleep: async ms => { w.clk.add(ms); await null; } });
    w.ctl.boot();
    w.cids = new L.CidCache(path.join(w.lib, 'cids.json')).load();
    return w.ctl;
  };
  w.boot();
  w.call = async (method, p, body) => {
    const r = await L.handle({ method, path: p, body: body == null ? '' : JSON.stringify(body), headers: { 'x-pt-srv': TOKEN, 'content-type': 'application/json' } }, { bridge: w.app.bridge(), mode: w.ctl, hub: w.hub, cids: w.cids, mirror: w.mirror, token: TOKEN, values: MASKS, up: () => 1, hasKeys: () => true, tg: () => true, reload: async () => 'ok', update: async () => 'ok', keys: async () => 'ok' });
    return r.json;
  };
  // 폰: 켜기 전체 (ON-1..4) · items = { k: raw }
  //  🔧 'ON = 0개일 때만': 폰은 보유 0 으로만 켬 → items.state 에 보유가 있으면 0 개로 올리고, 켜진 뒤 서버 앱이 산 것처럼 넣음 (시험 준비용 · seed)
  w.phoneOn = async (sid, items0, { skipCommit = false } = {}) => {
    const { items, seed } = flatItems(items0);
    const r = await phoneOn0(sid, items, { skipCommit });
    if (r?.ok && r.mode === 'on' && seed.length) { w.app.setState({ ...w.app.state(), positions: seed }); await w.ctl.d.durable?.(); }
    return r;
  };
  const phoneOn0 = async (sid, items, { skipCommit = false } = {}) => {
    const p = await w.ctl.prep({ dir: 'on', sid, dev: 'ph1' });
    if (!p.ok) return p;
    const man = {};
    for (const [k, raw] of Object.entries(items)) { man[k] = fnv2(raw); for (const part of partsOf(sid, k, raw)) { const r = await w.ctl.put(part); if (!r.ok) return r; } }
    if (skipCommit) return { ok: true, man };
    return w.ctl.commitOn({ sid, manifest: man, stateH: man.state });
  };
  // 폰: 끄기 (srv-5.1) = POST /mode/off 하나 → 서버가 혼자 끝까지 (시험은 그 끝을 기다림)
  w.phoneOff = async (sid, { wait = true } = {}) => {
    const r = await w.ctl.off({ sid, dev: 'ph1' });
    if (wait && r.ok && w.ctl.flatP) await w.ctl.flatP;
    return { r, end: w.ctl.summary() };
  };
  return w;
}
export const ST = (positions = []) => JSON.stringify({ positions, savedAt: 1 });
// 🔧 'ON = 0개일 때만' 시험 도우미: items.state 의 보유를 빼서 (0 개로 올림) seed 로 돌려줌
export function flatItems(items) {
  let st = null; try { st = JSON.parse(items?.state || 'null'); } catch { st = null; }
  const seed = Array.isArray(st?.positions) ? st.positions : [];
  if (!seed.length) return { items, seed: [] };
  return { items: { ...items, state: JSON.stringify({ ...st, positions: [] }) }, seed };
}
export const POS = (m, qty = 1, entry = 100, stop = 97) => ({ market: m, qty, entry, stop });
