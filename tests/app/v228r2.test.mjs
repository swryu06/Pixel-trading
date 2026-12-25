// ☁️ v228 2회차 고침 (폰 쪽): 앱을 다시 열면 첫 연결은 snap · snap 전엔 '보유 0개' 라고 하지 않음 · 서버가 코인을 가진 채 꺼지면 팔기만 카드
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const SOS = await import('../../app/js/sos.js');
const H = await import('../../app/js/srvhost.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
const el = () => ({ innerHTML: '', textContent: '', className: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
function rig(F, ls, { doc = null } = {}) {
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() {}, start() {}, reload() { this.st = { positions: [], day: {} }; } };
  const v = VW.makeViewer({ engine, ui: {}, doc, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, setT: () => 0, LP: null, toast() {}, tgMute() {}, pushLog() {}, confirm: () => true });
  return { v, engine };
}
const done = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); };

test('2회차: 아이폰이 앱을 죽였다 다시 열면 → 첫 연결은 since 없이 snap (서버 보유·근무 상태가 바로 보임) · 같은 페이지에서 다시 이을 때만 이어 받기', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP'), P('KRW-SOL')];
  const ls = memLS();
  SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
  const a = rig(F, ls);
  a.v.enter('s1');
  assert.ok(await until(() => a.engine.st.positions.length === 2));
  assert.ok(a.v.V.M.snapAt > 0);
  a.v.leave(); S.setLeaseHold('');
  F.push('st', { eq: 1000500 }); F.push('st', { eq: 1000700 });
  const urls = [], f0 = F.fetch; F.fetch = async (u, i) => { if (String(u).includes('/srv/stream')) urls.push(String(u)); return f0(u, i); };
  const b = rig(F, ls);
  assert.equal(await b.v.boot({ ver: 'srv-5.1' }), 'viewer');
  assert.deepEqual(b.v.V.M.pos.map(p => p.m), ['KRW-XRP', 'KRW-SOL'], 'snap 전에도 마지막으로 받은 서버 보유 (🆘 카드용)');
  assert.equal(b.v.V.M.snapAt, undefined); assert.ok(b.v.V.M.cachedAt > 0);
  assert.ok(await until(() => b.v.V.M.snapAt > 0), '새 페이지는 snap 을 받음');
  assert.ok(urls.length >= 1); const q = new URL(urls[0]).searchParams;
  assert.ok(q.get('boot'), '예전 boot 는 보냄'); assert.equal(q.get('since'), '', 'since 없이 → snap');
  assert.equal(b.engine.st.positions.length, 2); assert.equal(b.v.V.M.run.on, true, '근무 상태도');
  done(b.v);
  assert.match(read('app/js/srvlink.js'), /forceSnap: true,/);
});

test('2회차: snap 전엔 🆘 카드가 "보유 없음" 이라고 하지 않음 · 끄기 버튼은 snap 전엔 묻지 않음', () => {
  const h0 = SOS.sosCardHtml({ pos: [], unknown: true });
  assert.doesNotMatch(h0, /서버가 알던 보유 없음/); assert.match(h0, /아직 못 받았어요/);
  const h1 = SOS.sosCardHtml({ pos: [P('KRW-XRP')], unknown: true, cachedAt: Date.now() });
  assert.match(h1, /마지막으로 받은 서버 보유/); assert.match(h1, /data-sos-sell="KRW-XRP"/); assert.match(h1, /data-sos-all/);
  assert.match(SOS.sosCardHtml({ pos: [] }), /서버가 알던 보유 없음/, 'snap 을 받은 뒤 진짜 0 이면 그대로');
  const main = read('app/js/main.js');
  assert.match(main, /if \(!viewer\.V\.M\.snapAt\) \{ srvProg\('☁️ 서버 상태를 받는 중이에요/);
});

for (const [label, mode] of [['pt-fence off --force', { mode: 'off', sid: 's1', phase: 'idle', forced: true, parked: false, held: 0, intents: 0 }], ['다시 확인에서 보유 남음', { mode: 'off', sid: 's1', phase: 'idle', parked: false, held: 2, intents: 0 }]]) {
  test(`2회차: 서버가 코인을 가진 채 꺼짐 (${label}) → 보기만은 그만두되 서버 보유 🆘 카드(팔기·취소만) · 사지 않음 · 쉼+보유 0 이면 카드 없음`, async () => {
    const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP'), P('KRW-SOL')];
    const ls = memLS(); SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
    const els = { 'srv-banner': el(), 'srv-chip': el() };
    const doc = { hidden: false, getElementById: id => els[id] || null, querySelectorAll: () => [], addEventListener() {} };
    const { v } = rig(F, ls, { doc });
    try {
      v.enter('s1');
      assert.ok(await until(() => v.V.M.pos.length === 2));
      F.fence = 'off'; F.mode = mode;
      await v.recheck(); v.paint();
      assert.equal(v.on, false);
      assert.deepEqual(v.V.stale.held.map(p => p.m), ['KRW-XRP', 'KRW-SOL']);
      assert.match(els['srv-banner'].innerHTML, /data-sos-sell="KRW-XRP"/); assert.match(els['srv-banner'].innerHTML, /이 폰이 맡아 이어서 매매/);
      assert.match(v.V.stale.why, /손절을 안 봐요/);
      const g = BX.orderGate(); assert.ok(g?.view);
      assert.throws(() => g.headers({ side: 'bid', market: 'KRW-BTC' }, 'POST', '/v1/orders'));
      assert.equal(g.headers({ side: 'ask', market: 'KRW-XRP', volume: '1', ord_type: 'market' }, 'POST', '/v1/orders')['x-pt-side'], 'ask');
      assert.equal(SM.loadOn(ls).held, 1);
      // 다시 연 앱도 카드 그대로
      const b = rig(F, ls, { doc });
      assert.equal(await b.v.boot({ ver: 'srv-5.1' }), 'stale');
      assert.deepEqual(b.v.V.stale.held.map(p => p.m), ['KRW-XRP', 'KRW-SOL']);
    } finally { done(v); }
  });
}
test('2회차: srvHeld 표', () => {
  assert.equal(VW.srvHeld({ held: 2 }), true); assert.equal(VW.srvHeld({ forced: true, parked: false }), true);
  assert.equal(VW.srvHeld({ forced: true, parked: true, held: 0 }), false); assert.equal(VW.srvHeld({ parked: true, held: 0 }), false);
  assert.equal(VW.srvHeld({ held: -1 }), false); assert.equal(VW.srvHeld(null), false);
});

test('2회차: 진짜 /status (srvStatus) 에 intents = 주문 기록 수 (pt-srv-stop · 다시 깔기 확인 · 메모리 정리가 봄)', () => {
  const st = H.srvStatus({ st: { positions: [], orderIntents: [{ market: 'KRW-XRP', side: 'bid' }], day: {} }, cfg: { mode: 'live' }, timer: 1, equity: () => 1e6, prices: {} });
  assert.equal(st.intents, 1);
  assert.equal(H.srvStatus({ st: { positions: [], day: {} }, cfg: {}, equity: () => 0, prices: {} }).intents, 0);
});
