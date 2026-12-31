// ☁️ v228 z2회차 (폰·서버 페이지): 강제·멈춤 끄기 뒤 '이 폰으로 이어서' 도 서버의 오늘 장부를 이어받음 · 켜기 전 빗썸 확인이 낡은 '원래 가진 양'에 속지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const BX = await import('../../app/js/bithumb.js');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
function rig(F, ls) {
  const logs = [];
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], orderIntents: [], day: {}, kill: false, auto: null }, prices: {}, timer: null,
    stop() { this.timer = null; }, start() { this.timer = 1; }, api: { orders: async () => [], accounts: async () => [] }, save() {},
    reload() { let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], orderIntents: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, setT: f => setTimeout(f, 1), LP: null, toast() {}, tgMute() {}, pushLog: (k, t) => logs.push(t), confirm: () => true, onLeave() {} });
  return { v, engine, logs };
}
for (const [name, how] of [['강제 꺼짐(pt-fence off --force) 뒤 이 폰으로 이어서', 'resumeStale'], ['멈춤 화면 · 다시 연 앱 (localOk)', 'localOk']]) {
  test(`☁️ z2 폰: ${name} → 서버의 오늘 손실·매수 수를 이어받음 (하루 한도가 0 부터 다시 열리지 않음)`, async () => {
    const today = VW.kstToday(Date.now());
    mem.clear();
    mem.set('pt.state', JSON.stringify({ positions: [], orderIntents: [], auto: null, kill: false, day: { date: today, trades: 0, realized: 0, aiKRW: 0, startEquity: 1e7 } }));
    const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = how === 'resumeStale' ? [P('KRW-XRP')] : [];
    F.day = { d: today, t: 6, ai: 1200, real: -200000, start: 1e7, n: 5, w: 0, sum: -200000 };
    const ls = memLS();
    const R = rig(F, ls);
    try {
      SM.saveOn({ on: true, sid: 's1', at: Date.now() - 5000 }, ls);
      R.v.enter('s1');
      assert.ok(await until(() => ls.getItem(VW.DAY_KEY)));
      F.fence = 'off';
      F.mode = how === 'resumeStale' ? { mode: 'off', sid: 's1', phase: 'idle', forced: true, held: 1, parked: false, intents: 0 } : { mode: 'off', sid: 's1', phase: 'idle', forced: false, held: 0, parked: false, intents: 1 };
      await R.v.recheck();
      assert.ok(R.v.V.stale, '멈춤 화면');
      const ok = how === 'resumeStale' ? await R.v.resumeStale() : R.v.localOk();
      assert.equal(ok, true);
      const d = JSON.parse(mem.get('pt.state')).day;
      assert.equal(d.realized, -200000, '서버의 오늘 손실');
      assert.equal(d.trades, 6, '서버의 오늘 매수 수');
      assert.equal(d.aiKRW, 1200);
      assert.equal(ls.getItem(VW.DAY_KEY), null, '이어받은 뒤 지움');
      assert.ok(!R.logs.some(t => /오늘 손익·매수 수를 못 받았어요/.test(t)));
    } finally { try { R.v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); S.storeIssue.switchHold = 0; }
  });
}
test('☁️ z2 서버 페이지: offVerify({bithumb}) · 장부에 서버 보유가 남았는데 대표님이 같은 코인 자기 몫을 팔아 잔고가 원래 가진 양 아래 → 그래도 남은 것으로', async () => {
  let bal = 150;
  const eng = { cfg: { mode: 'live' }, prices: { 'KRW-XRP': 3000 },
    st: { positions: [{ id: 'p1', market: 'KRW-XRP', qty: 50, entry: 3000, mode: 'live' }], orderIntents: [], coinBase: { 'KRW-XRP': { base: 100, at: Date.now() - 3600e3 } } },
    api: { orders: async () => [], accounts: async () => [{ currency: 'XRP', balance: String(bal), locked: '0' }], ticker: async () => [{ trade_price: 3000 }] } };
  assert.deepEqual((await H.offVerify(eng, { bithumb: true })).held, ['KRW-XRP']);
  bal = 90;
  const r = await H.offVerify(eng, { bithumb: true });
  assert.equal(r.ok, false); assert.deepEqual(r.held, ['KRW-XRP'], '서버 50개가 빗썸에 그대로');
  bal = 20; // 잔고가 장부 양보다 적음 (일부는 팔림) · 남은 20개(6만원)는 남은 것으로
  assert.deepEqual((await H.offVerify(eng, { bithumb: true })).held, ['KRW-XRP']);
  bal = 1; // 먼지 (3천원) → 정리된 것으로
  assert.equal((await H.offVerify(eng, { bithumb: true })).ok, true);
  eng.st.positions = []; bal = 90; // 장부에 보유가 없으면 원래 가진 양(100) 으로 대표님 것 가림 (예전 그대로)
  assert.equal((await H.offVerify(eng, { markets: ['KRW-XRP'], bithumb: true })).ok, true);
});
