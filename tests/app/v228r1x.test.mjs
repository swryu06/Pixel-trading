// 🔧 v228 r1회차 고침: 서버 모드가 다른 곳에서 꺼진 뒤 '이어서' (resumeStale · localOk) 도 이 폰만의 보유는 지우지 않음 (finishOff 와 같음)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
const ADA = { id: 'mine', market: 'KRW-ADA', name: 'ADA', qty: 50, entry: 1000, stop: 950, target: 1100 };
function rig(F, ls) {
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null,
    stop() { this.timer = null; }, start() { this.timer = 1; },
    api: { accounts: async () => [{ currency: 'ADA', balance: '50', locked: '0' }, { currency: 'XRP', balance: '10', locked: '0' }] },
    reload() { let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls, dev: 'd2-x', fetchImpl: F.fetch, setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => engine.reload() });
  return { v, engine };
}
const mks = () => JSON.parse(mem.get('pt.state')).positions.map(p => p.market).sort();

test('r1: 펜스로 보기만이 된 폰 · pt-fence off --force (서버가 XRP 보유) → 이 폰이 맡아 이어서 → 이 폰만의 ADA(손절 그대로) + 서버가 남긴 XRP', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')];
  mem.set('pt.state', JSON.stringify({ positions: [ADA], orderIntents: [], day: {} }));
  const ls = memLS();
  const { v } = rig(F, ls);
  try {
    SM.saveOn({ on: true, sid: '?' }, ls);
    v.enter('?');
    assert.ok(await until(() => v.V.M.snapAt));
    v.checkOrphans();
    assert.deepEqual(v.V.orphan.map(p => p.market), ['KRW-ADA']);
    F.fence = 'off'; F.mode = { mode: 'off', sid: 's1', phase: 'idle', forced: true, parked: false, held: 1, intents: 0 };
    await v.recheck();
    assert.ok(v.V.stale?.held, '보유 카드');
    assert.equal(await v.resumeStale(), true);
    assert.deepEqual(mks(), ['KRW-ADA', 'KRW-XRP']);
    const ada = JSON.parse(mem.get('pt.state')).positions.find(p => p.market === 'KRW-ADA');
    assert.equal(ada.stop, 950); assert.equal(ada.qty, 50);
  } finally { try { v.leave(); } catch {} S.setLeaseHold(''); BX.setOrderGate(null); }
});

test('r1: 다시 연 앱(멈춤 · 서버 보유 없음) → 근무 누름(localOk) → 서버가 가졌던 XRP 는 지우고 이 폰만의 ADA 는 남김 · srvMk 비움', () => {
  mem.clear();
  const F = makeFakeSrv();
  mem.set('pt.state', JSON.stringify({ positions: [ADA, { id: 'x', market: 'KRW-XRP', name: 'XRP', qty: 10, entry: 1000, stop: 980 }], orderIntents: [], day: {} }));
  const ls = memLS();
  ls.setItem(VW.POS_KEY, JSON.stringify({ sid: 's1', at: 1, pos: [], mk: ['KRW-XRP'] }));
  SM.saveOn({ on: false, stale: true, sid: 's1' }, ls);
  const { v } = rig(F, ls);
  assert.equal(v.localOk(), true);
  assert.deepEqual(mks(), ['KRW-ADA']);
  assert.deepEqual(JSON.parse(ls.getItem(VW.POS_KEY)).mk, []);
  assert.equal(SM.loadOn(ls).stale, undefined);
});

test('r1: 넘긴 폰(handed)은 그대로 보유 0 (예전 보유를 되살리지 않음)', () => {
  mem.clear();
  const F = makeFakeSrv();
  mem.set('pt.state', JSON.stringify({ positions: [ADA], orderIntents: [], day: {} }));
  const ls = memLS();
  SM.saveOn({ on: false, stale: true, handed: true, sid: 's1' }, ls);
  const { v } = rig(F, ls);
  assert.equal(v.localOk(), true);
  assert.deepEqual(mks(), []);
});
