// 🔧 v228 r4회차 (폰): ① 켜기 답을 잃고 앱이 꺼졌다가 펜스 on 으로 다시 열림 → handed 를 남김 (끌 때 넘긴 보유를 이 폰 보유로 되살리지 않음)
//  ② 같은 페이지에서 나왔다 다시 켬 → 지난번 서버 보유를 지금 것처럼 보이지 않음 (🆘 카드 · 끄기 확인)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, tick, until } = await import('./fakesrv.mjs');
const A = '../../app/js/';
const S = await import(A + 'store.js');
const SM = await import(A + 'srvmode.js');
const L = await import(A + 'srvlink.js');
const VW = await import(A + 'viewer.js');
const BX = await import(A + 'bithumb.js');
const XRP = { id: 'p1', market: 'KRW-XRP', qty: 10, entry: 1000, cost: 10000, stop: 950, target: 1100 };
function fakeStore(ls) { return { IDB_KEYS: [], rawOf: k => ls.getItem('pt.' + k), importRaw: (k, raw) => { ls.setItem('pt.' + k, raw); return true; }, settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), saveSettings: c => ls.setItem('pt.settings', JSON.stringify(c)), state: () => JSON.parse(ls.getItem('pt.state') || '{}'), saveState: s => ls.setItem('pt.state', JSON.stringify(s)), setLeaseHold: () => {}, storeIssue: {} }; }
async function lostOn() {
  const F = makeFakeSrv(); F.fail.onLost = true;
  const ls = memLS();
  ls.setItem('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  ls.setItem('pt.state', JSON.stringify({ positions: [XRP] }));
  let after = false, t = 1e12, killed = false;
  const fx = (u, i) => { if (String(u).endsWith('/srv/mode/on')) after = true; return F.fetch(u, i); };
  const d = { link: L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: fx, ls, setI: () => 0 }), S: fakeStore(ls), ls, dev: 'd1', full: true, cfg: () => ({}), engine: { st: { orderIntents: [] } }, idle: () => true,
    hold() {}, sellOnly() {}, onLate: p => { p.catch(() => {}); }, sellTried: () => false, runOf: () => ({ run: true, auto: false, kill: false }), cancelled: () => killed,
    fence: async () => (after ? null : SM.fenceNow(CFG, { fetchImpl: fx })), enterView() {}, wait: () => tick(1), now: () => (t += 3000) };
  const r = await SM.switchOn(d); killed = true;
  assert.equal(r.pending, true);
  return { F, ls };
}
function relaunch(F, ls, bal) {
  for (const k of ['pt.srvOn', 'pt.settings', 'pt.state']) mem.set(k, ls.getItem(k));
  BX.setOrderGate(null); S.storeIssue.switchHold = 0;
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() { this.timer = null; }, start() { this.timer = 1; }, reload() {},
    api: { accounts: async () => [{ currency: 'KRW', balance: '1000000' }, { currency: 'XRP', balance: String(bal), locked: '0' }] } };
  let t = 2e12;
  return VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls: globalThis.localStorage, dev: 'd1', fetchImpl: (u, i) => F.fetch(u, i), setI: () => 0, setT: f => setTimeout(f, 1), now: () => (t += 3000), LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => {} });
}

test('🔧 r4 ① 켜기 답 잃음 + 앱 꺼짐 + 펜스 on 으로 다시 열림 (서버가 XRP 를 이미 팖) → 보기만 · handed · 끄면 이 폰 보유 0', async () => {
  const { F, ls } = await lostOn();
  assert.equal(F.fence, 'on');
  F.pos = []; // server owned XRP and already sold it (stop) while the phone app was dead
  const v = relaunch(F, ls, 100); // owner holds 100 XRP of their own on Bithumb (long-term)
  assert.equal(await v.boot({ ver: 'srv-5.1' }), 'viewer');
  const o = SM.loadOn(globalThis.localStorage);
  assert.equal(o.on, true); assert.equal(o.handed, true, 'armView 와 같게 handed'); assert.ok(!o.arming);
  await until(() => v.V.M.snapAt, 1000);
  F.offPlan = 'done';
  const r = await v.turnOff(); assert.equal(r.ok, true);
  await until(async () => { await v.recheck(); return !v.on; }, 3000);
  await until(() => (S.state().positions || []).length > 0, 300);
  const pos = S.state().positions || [];
  assert.equal(v.on, false);
  assert.equal(pos.length, 0, 'phone must start OFF with ZERO positions (server sold XRP); got a resurrected phone position');
});

const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
const el = () => ({ innerHTML: '', textContent: '', className: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
test('🔧 r4 ② 같은 페이지에서 다시 켬 (서버 새 sid · 스트림 안 됨) → 지난번 서버 보유를 지금 것처럼 안 보임 · 🆘 카드는 \'아직 못 받았어요\'', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-OLD')];
  const ls = memLS(); SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
  const els = { 'srv-banner': el(), 'srv-chip': el() };
  const doc = { hidden: false, getElementById: id => els[id] || null, querySelectorAll: () => [], addEventListener() {} };
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc, ls, dev: 'd1-x', fetchImpl: (u, i) => F.fetch(u, i), setI: () => 0, setT: () => 0, LP: null, toast() {}, tgMute() {}, pushLog() {}, confirm: () => true });
  v.enter('s1');
  assert.ok(await until(() => v.V.M.pos.length === 1));
  v.leave(); // e.g. finishOff / goStale -> phone owner
  // later, same page: owner turns server mode ON again (server now holds NEW coin) but stream/srv unreachable
  F.pos = [P('KRW-NEW')]; F.mode = { mode: 'on', sid: 's2', phase: 'idle' }; F.fail.stream = true; F.fail.srv = true;
  v.enter('s2', { fresh: true });
  await new Promise(r => setTimeout(r, 50));
  v.V.sos = 'arm'; v.paint();
  assert.equal(v.V.M.snapAt || 0, 0, '첫 snap 전 = 모름');
  assert.ok(!v.V.M.pos.some(p => p.m === 'KRW-OLD'), '지난번 서버 보유를 지금 것처럼 안 보임');
  assert.ok(!engine.st.positions.some(p => p.market === 'KRW-OLD'));
  assert.match(els['srv-banner'].innerHTML, /서버 보유를 아직 못 받았어요/);
  assert.doesNotMatch(els['srv-banner'].innerHTML, /data-sos-sell="KRW-OLD"/);
  v.leave(); S.setLeaseHold(''); BX.setOrderGate(null);
});
