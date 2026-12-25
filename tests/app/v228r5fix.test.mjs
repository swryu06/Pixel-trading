// 🔧 v228 r5회차 (폰): ① 같은 앱 세션에서 보기를 다시 시작(enter 를 fresh 없이)해도 첫 연결은 snap (snapAt 0 → 끄기 버튼·보유 저장이 영영 안 되던 것)
//  ② 서버가 끄기를 아직 이어 가지 못함 (mode.rs) 이면 phase flatten 이어도 '엔진 멈춤' 🆘 를 막지 않음 (진짜로 파는 중일 때만 막음)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const A = '../../app/js/';
const S = await import(A + 'store.js');
const SM = await import(A + 'srvmode.js');
const VW = await import(A + 'viewer.js');
const BX = await import(A + 'bithumb.js');
const L = await import(A + 'srvlink.js');
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });

test('🔧 r5 ① 나왔다가 fresh 없이 다시 보기 → 첫 연결은 snap (snapAt · 지금 보유)', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-OLD')];
  const ls = memLS(); SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls, dev: 'd1-x', fetchImpl: (u, i) => F.fetch(u, i), setI: () => 0, setT: (f, ms) => setTimeout(f, Math.min(ms, 20)), LP: null, toast() {}, tgMute() {}, pushLog() {}, confirm: () => true });
  try {
    v.enter('s1');
    assert.ok(await until(() => v.V.M.snapAt));
    F.push('st', { eq: 1 });
    await until(() => v.link.L.q === F.seq);
    v.leave();
    F.pos = [P('KRW-NEW')]; F.mode = { mode: 'on', sid: 's2', phase: 'idle' };
    F.push('mode', { on: true, sid: 's2', phase: 'idle' });
    F.push('st', { pos: F.pos });
    v.enter('?'); // Caddy 409 훅 · fenceNowCheck 길 (fresh 없음)
    assert.ok(await until(() => v.V.M.snapAt), '다시 보기의 첫 연결이 snap 이어야 함');
    assert.deepEqual(v.V.M.pos.map(p => p.m), ['KRW-NEW']);
    const st = F.calls.filter(c => c.p === '/srv/stream');
    assert.ok(st.length >= 2);
  } finally { v.leave(); S.setLeaseHold(''); BX.setOrderGate(null); }
});

test('🔧 r5 ① makeLink.start(): 매번 forceSnap (since 없이 연결)', async () => {
  const urls = [];
  const fetchImpl = async u => { urls.push(String(u)); throw new Error('x'); };
  const link = L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl, ls: memLS(), setI: () => 0 });
  link.L.boot = 'b1'; link.L.q = 7; link.L.forceSnap = false;
  link.start();
  await until(() => urls.some(u => u.includes('/srv/stream')));
  const u = new URL(urls.find(x => x.includes('/srv/stream')));
  assert.equal(u.searchParams.get('since'), '', '다시 시작한 첫 연결은 이어 받기가 아니라 snap');
  link.stop();
});

test('🔧 r5 ② mode.rs (끄기 이어서 기다림) 이면 flat 아님 → eb 로 🆘 · rs 없으면 flat', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'flatten', rs: 1 }; F.pos = [P('KRW-XRP')];
  const link = L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: (u, i) => F.fetch(u, i), ls: memLS(), setI: () => 0 });
  try {
    link.start();
    assert.ok(await until(() => link.L.conn && link.L.q > 0 || link.L.boot));
    F.push('mode', { on: true, sid: 's1', phase: 'flatten', rs: 1 });
    await until(() => link.L.q === F.seq);
    assert.equal(link.L.flat, false);
    F.push('mode', { on: true, sid: 's1', phase: 'flatten', step: 'sell' });
    await until(() => link.L.q === F.seq);
    assert.equal(link.L.flat, true);
  } finally { link.stop(); }
});
