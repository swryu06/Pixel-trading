// 🔧 v228 r3회차: 켜기 답을 잃은 채 앱이 꺼졌다 다시 열림 (pt.srvOn.arming) → 'normal'(주인) 아님
//  · 펜스 on = 보기만 · 펜스 모름 = 팔기만 + 뒤에서 계속 확인 · 펜스 off 는 서버가 그 sid 취소를 받고 다시 봐도 off 일 때만 주인
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, tick, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const L = await import('../../app/js/srvlink.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const XRP = { id: 'p1', market: 'KRW-XRP', qty: 10, entry: 1000, cost: 10000 };
function fakeStore(ls) { return { IDB_KEYS: [], rawOf: k => ls.getItem('pt.' + k), importRaw: (k, raw) => { ls.setItem('pt.' + k, raw); return true; }, settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), saveSettings: c => ls.setItem('pt.settings', JSON.stringify(c)), state: () => JSON.parse(ls.getItem('pt.state') || '{}'), saveState: s => ls.setItem('pt.state', JSON.stringify(s)), setLeaseHold: () => {}, storeIssue: {} }; }

// 켜기: 서버가 확정했는데(commit) 답을 잃고 펜스도 모름 → pending · pt.srvOn = { on:false, arming }
async function lostOn({ commit = true } = {}) {
  const F = makeFakeSrv(); F.fail.onLost = commit;
  const ls = memLS();
  ls.setItem('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  ls.setItem('pt.state', JSON.stringify({ positions: [XRP] }));
  let after = false, t = 1e12;
  const fx = (u, i) => { const s = String(u); if (s.endsWith('/srv/mode/on')) { after = true; if (!commit) return Promise.reject(new TypeError('lost')); } return F.fetch(u, i); };
  const d = { link: L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: fx, ls, setI: () => 0 }), S: fakeStore(ls), ls, dev: 'd1', full: true, cfg: () => ({}), engine: { st: { orderIntents: [] } }, idle: () => true,
    hold() {}, sellOnly() {}, onLate: p => { p.catch(() => {}); }, sellTried: () => false, runOf: () => ({ run: true, auto: true, kill: false }), cancelled: () => killed,
    fence: async () => (after ? null : SM.fenceNow(CFG, { fetchImpl: fx })), enterView() {}, wait: () => tick(1), now: () => (t += 3000) };
  let killed = false;
  const r = await SM.switchOn(d);
  killed = true; // 앱이 꺼짐 (메모리의 확인·팔기만 문지기는 사라짐)
  assert.equal(r.pending, true);
  return { F, ls, o: SM.loadOn(ls) };
}
// 다시 연 앱 (같은 localStorage)
function relaunch(F, ls) {
  for (const k of ['pt.srvOn', 'pt.settings', 'pt.state']) mem.set(k, ls.getItem(k));
  BX.setOrderGate(null); S.storeIssue.switchHold = 0;
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() { this.timer = null; }, start() { this.timer = 1; }, reload() {} };
  let t = 2e12;
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls: globalThis.localStorage, dev: 'd1', fetchImpl: (u, i) => F.fetch(u, i), setI: () => 0, setT: f => setTimeout(f, 1), now: () => (t += 3000), LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => {} });
  return v;
}
const bid = () => { try { BX.orderGate()?.headers({ side: 'bid', market: 'KRW-XRP' }, 'POST'); return 'sent'; } catch (e) { return e.kind === 'fenced' ? 'blocked' : 'err'; } };
const ask = () => { try { BX.orderGate()?.headers({ side: 'ask', market: 'KRW-XRP' }, 'POST'); return 'sent'; } catch { return 'blocked'; } };
const done = v => { v.V.armStop = true; try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); S.storeIssue.switchHold = 0; };

test('r3 #1·#2: bootRule — arming 이 남았으면 펜스 모름·off 는 arming (normal 아님) · on 은 보기만 · 전달 서버 버전을 몰라도', () => {
  const o = { on: false, arming: 'abcd1234abcd1234' };
  assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'srv-5.1', fence: null, srvOn: o }), 'arming');
  assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'srv-5.1', fence: 'off', srvOn: o }), 'arming');
  assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'srv-5.1', fence: 'on', srvOn: o }), 'viewer');
  assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'old', fence: null, srvOn: o }), 'arming');
  assert.equal(SM.bootRule({ relayIP: '', ver: 'none', fence: null, srvOn: o }), 'normal', '전달 서버 없음 = 서버 모드 없음');
  assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'srv-5.1', fence: null, srvOn: { on: false } }), 'normal', '그 밖은 예전 그대로');
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const srvFlag = !!\(srvOn0\.on \|\| srvOn0\.offing \|\| srvOn0\.stale \|\| srvOn0\.arming\);/);
  assert.match(main, /if \(\(r === 'normal' \|\| r === 'owner' \|\| r === 'arming'\) && srvWait\) bootLocal\(\);/);
});

test('r3 #1: 켜기 답을 잃음 → 앱이 꺼짐 → 전달 서버가 안 보이는 채 다시 열림 → 팔기만 (매수 막힘 · 손절 나감) → LTE 가 돌아오면 보기만 (서버가 주인)', async () => {
  const { F, ls, o } = await lostOn({ commit: true });
  assert.ok(o.arming && o.on === false); assert.equal(F.fence, 'on', '서버는 켰음');
  F.fail.fence = true; F.fail.srv = true;
  const v = relaunch(F, ls);
  try {
    const r = await v.boot({ ver: 'old' }); // relayVersion 도 실패
    assert.equal(r, 'arming', 'normal 이 아님');
    assert.equal(v.on, false); assert.equal(S.storeIssue.switchHold, 1, '새 회의 안 엶');
    assert.equal(bid(), 'blocked', '매수 막힘'); assert.equal(ask(), 'sent', '손절·매도는 나감');
    assert.equal(v.lostWait, true, '확인 중엔 다시 켜기 안 됨');
    await tick(30); assert.equal(v.on, false, '모르는 동안은 그대로 팔기만'); assert.equal(bid(), 'blocked');
    F.fail.fence = false; F.fail.srv = false;
    const x = await v.V.armP;
    assert.equal(x.ok, true); assert.equal(v.on, true, '펜스 on → 보기만');
    const o2 = SM.loadOn(globalThis.localStorage); assert.equal(o2.on, true); assert.equal(o2.sid, o.arming); assert.equal(o2.arming, undefined);
    assert.equal(S.storeIssue.switchHold, 0);
  } finally { done(v); }
});

test('r3 #2: 다시 열 때 펜스 on → 바로 보기만 (arming sid 로)', async () => {
  const { F, ls, o } = await lostOn({ commit: true });
  const v = relaunch(F, ls);
  try {
    assert.equal(await v.boot({ ver: 'old' }), 'viewer');
    assert.equal(v.on, true); assert.equal(SM.loadOn(globalThis.localStorage).sid, o.arming);
  } finally { done(v); }
});

test('r3 #2: 켜기가 서버에 안 닿음 · 다시 열 때 펜스 off 인데 서버가 취소에 답을 안 함 → 주인 아님 (팔기만) · 취소를 받고 다시 봐도 off → 이 폰이 주인', async () => {
  const { F, ls, o } = await lostOn({ commit: false });
  assert.equal(F.fence, 'off');
  const v = relaunch(F, ls);
  let abortOk = false; const f0 = F.fetch;
  F.fetch = (u, i) => (String(u).endsWith('/srv/mode/abort') && !abortOk ? Promise.reject(new TypeError('net')) : f0(u, i));
  try {
    assert.equal(await v.boot({ ver: 'srv-5.1' }), 'arming');
    await tick(30);
    assert.equal(v.on, false); assert.equal(bid(), 'blocked', '펜스 off 만으로는 주인이 아님'); assert.equal(S.storeIssue.switchHold, 1);
    assert.ok(SM.loadOn(globalThis.localStorage).arming, 'arming 그대로 (또 꺼져도 다시 확인)');
    abortOk = true;
    const x = await v.V.armP;
    assert.equal(x.ok, false); assert.equal(x.msg, '서버가 켜지지 않았어요 · 이 폰이 계속 매매해요');
    assert.ok(F.aborted.has(o.arming), '그 sid 를 취소');
    assert.deepEqual(SM.loadOn(globalThis.localStorage), { on: false });
    assert.equal(bid(), 'sent', '이제 이 폰이 주인'); assert.equal(S.storeIssue.switchHold, 0); assert.equal(v.on, false);
  } finally { done(v); }
});
