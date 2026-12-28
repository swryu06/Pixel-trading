// ☁️ v228 z1회차 (폰): 서버가 남긴 코인 카드가 있으면 켜기 안 함 · 빗썸 미체결은 다 셈 · 끄기 뒤 서버의 오늘 장부를 이어받음 · 켜기 전 빗썸 확인(bithumb)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const BX = await import('../../app/js/bithumb.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', claudeKey: 'sk-ant-cccccccccccc', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });

function rig(F, { ls = globalThis.localStorage, confirm = () => true } = {}) {
  const toasts = [], left = [], logs = [];
  const ui = { say: () => {}, busy: () => {}, stage: () => {}, fx: () => {}, alert: () => {} };
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], orderIntents: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, reloads: 0,
    stop() { this.timer = null; }, start() { this.timer = 1; }, api: { orders: async () => [], accounts: async () => [] }, save() {},
    reload() { this.reloads++; let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], orderIntents: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, setT: f => setTimeout(f, 1), LP: null, toast: t => toasts.push(t), tgMute: () => {}, pushLog: (k, t) => logs.push(t), confirm, onLeave: o => left.push(o) });
  return { v, engine, ls, toasts, left, logs };
}
const done = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); S.storeIssue.switchHold = 0; };

test('☁️ z1 폰: 서버가 코인을 남긴 채 꺼짐 (보유 카드) → ⚙ 켜기 거절 · 카드·pt.srvOn 그대로 · 서버에 아무것도 안 보냄 · 이 폰으로 이어서(보유 0) 뒤에는 켜기 됨', async () => {
  mem.clear();
  mem.set('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  mem.set('pt.state', JSON.stringify({ positions: [], orderIntents: [], day: {} }));
  mem.set('pt.srvOn', JSON.stringify({ on: false, stale: true, held: 1, sid: 'a1b2c3d4e5f60718' }));
  mem.set('pt.srvPos', JSON.stringify({ sid: 'a1b2c3d4e5f60718', at: 1, pos: [{ m: 'KRW-XRP', q: 10, e: 1000 }] }));
  const F = makeFakeSrv(); F.fence = 'off';
  const R = rig(F);
  try {
    assert.equal(await R.v.boot({ ver: 'srv-5.1' }), 'stale');
    assert.deepEqual(R.v.V.stale.held.map(p => p.m), ['KRW-XRP']);
    assert.equal(R.v.heldBlock, true, '⚙ 켜기 버튼을 숨김');
    const n0 = F.calls.length;
    const r = await R.v.turnOn();
    assert.equal(r.ok, false); assert.equal(r.held, true); assert.equal(r.msg, VW.VMSG.onHeld);
    assert.match(r.msg, /🆘 로 팔거나 빗썸 앱에서 정리/);
    assert.equal(R.v.on, false); assert.equal(R.v.waiting, null, '0개 기다림도 안 함');
    assert.deepEqual(R.v.V.stale.held.map(p => p.m), ['KRW-XRP'], '카드 그대로');
    assert.deepEqual(JSON.parse(mem.get('pt.srvOn')), { on: false, stale: true, held: 1, sid: 'a1b2c3d4e5f60718' }, 'pt.srvOn 그대로');
    assert.ok(!F.calls.slice(n0).some(c => /\/srv\/mode\//.test(c.p)), '서버에 켜기를 안 보냄');
    // 대표님이 '이 폰으로 이어서 매매 (보유 0)' → 서버 쪽 확인(빗썸)이 마지막 문지기 → 폰은 켜기를 막지 않음
    assert.equal(await R.v.resumeStale(), true);
    assert.equal(R.v.heldBlock, false);
  } finally { done(R.v); }
  // 화면: 보유 카드면 켜기 버튼 숨김
  assert.match(read('app/js/main.js'), /classList\.toggle\('hide', on \|\| !!wz \|\| !!hb(?: \|\| !srv5)?\)/ /* v228.152 서버 답 없으면 켜기도 숨김 */);
});

test('☁️ z1 폰: 취소가 확인 안 된 지정가 매수가 빗썸에 남음 + 그 뒤 매도로 coinBase.at 이 바뀜 → openMine 이 셈 (켜기 기다림)', async () => {
  const T = Date.now();
  const orders = [{ uuid: 'bid1', market: 'KRW-XRP', side: 'bid', ord_type: 'limit', price: '999', volume: '10', state: 'wait', created_at: new Date(T - 10 * 60e3).toISOString() }];
  const eng = { cfg: { mode: 'live' }, prices: {}, st: { positions: [], orderIntents: [], coinBase: { 'KRW-XRP': { base: 0, at: T } }, srvOrd: [] },
    api: { orders: async ({ market }) => orders.filter(o => o.market === market) } };
  assert.equal(H.ordKind(orders[0], [], eng.st.coinBase, []), 'own', '예전 판단은 대표님 것으로 봤음');
  const om = await H.openMine(eng);
  assert.equal(om.ok, true); assert.equal(om.n, 1); assert.deepEqual(om.list, [{ m: 'KRW-XRP', side: 'bid', uuid: 'bid1' }]);
  // 24시간 안에 거래 안 한 코인의 주문(대표님 것)은 안 봄 · 가상은 안 봄
  eng.st.coinBase['KRW-XRP'].at = T - 25 * 3600e3;
  assert.equal((await H.openMine(eng)).n, 0);
  assert.equal((await H.openMine({ ...eng, cfg: { mode: 'paper' } })).n, 0);
});

test('☁️ z1 서버 페이지: offVerify({bithumb}) = 장부는 안 보고 빗썸 잔고·미체결로 (장부에 남은 코인이 빗썸에 없으면 ok)', async () => {
  let bal = 0, waits = [];
  const eng = { cfg: { mode: 'live' }, prices: { 'KRW-XRP': 1000 }, st: { positions: [{ id: 'p1', market: 'KRW-XRP', qty: 10, entry: 1000 }], orderIntents: [{ market: 'KRW-SOL', side: 'bid', at: 1 }], coinBase: {} },
    api: { orders: async ({ market }) => waits.filter(o => o.market === market), accounts: async () => [{ currency: 'XRP', balance: String(bal) }], ticker: async () => [{ trade_price: 100 }] } };
  const v0 = await H.offVerify(eng, { markets: [] });
  assert.equal(v0.ok, false, '평소(끄기 확인)는 장부가 남으면 남은 것');
  let v = await H.offVerify(eng, { markets: [], bithumb: true });
  assert.equal(v.ok, true, JSON.stringify(v)); assert.equal(v.intents, 0);
  bal = 10;
  v = await H.offVerify(eng, { markets: [], bithumb: true });
  assert.equal(v.ok, false); assert.deepEqual(v.held, ['KRW-XRP'], '빗썸에 1만원어치 남음');
  bal = 0; waits = [{ uuid: 'w1', market: 'KRW-SOL', side: 'bid', created_at: new Date().toISOString() }];
  v = await H.offVerify(eng, { markets: [], bithumb: true });
  assert.equal(v.ok, false); assert.deepEqual(v.held, ['KRW-SOL'], '주문 기록 코인의 미체결');
});

test('☁️ z1 폰: 끄기 뒤 서버의 오늘 장부(손익·매수 수·AI 비용)를 이어받음 → 같은 날 하루 손실 한도·매매 수가 0 부터 다시 열리지 않음', async () => {
  const today = VW.kstToday(Date.now());
  // carryDay 단위: 더 조심스러운 쪽
  const st = { day: { date: today, realized: -1000, trades: 2, aiKRW: 50, startEquity: 9e6, blocked: '' } };
  assert.equal(VW.carryDay(st, { d: today, real: -200000, t: 6, ai: 900, start: 1e7 }, today), true);
  assert.deepEqual(st.day, { date: today, realized: -200000, trades: 6, aiKRW: 900, startEquity: 9e6, blocked: '' });
  const st2 = { day: { date: '2000-01-01', realized: 5, trades: 9 } };
  VW.carryDay(st2, { d: today, real: 100, t: 1, ai: 0, start: 1e7 }, today);
  assert.deepEqual(st2.day, { date: today, realized: 100, trades: 1, aiKRW: 0, startEquity: 1e7, blocked: '' }, '어제 폰 장부는 안 씀');
  const st3 = { day: { real: 5 } };
  assert.equal(VW.carryDay(st3, { d: '2000-01-01', real: -1, t: 1 }, today), false, '서버 장부가 오늘 것이 아니면 그대로');
  assert.equal(VW.carryDay(st3, { real: -1, t: 1 }, today), false, '날짜 없는 예전 서버 → 그대로');
  assert.deepEqual(st3.day, { real: 5 });
  // 서버 페이지가 하루 장부를 실어 보냄
  const sl = H.stSlice({ st: { positions: [], day: { date: today, realized: -12.4, trades: 3, aiKRW: 77, startEquity: 1e6 } }, cfg: { mode: 'live' }, equity: () => 1e6 }, { trades: [] });
  assert.deepEqual([sl.day.d, sl.day.t, sl.day.ai, sl.day.real], [today, 3, 77, -12]);
  // 끄기 끝까지 (보기만 → 서버가 다 팔고 끔 → 이 폰이 주인)
  mem.clear();
  mem.set('pt.state', JSON.stringify({ positions: [], orderIntents: [], auto: null, kill: false, day: { date: today, trades: 0, realized: 0, aiKRW: 0, startEquity: 1e7 } }));
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')]; F.offPlan = 'hang';
  F.day = { d: today, t: 6, ai: 1200, real: -200000, start: 1e7, n: 5, w: 0, sum: -200000 };
  const ls = memLS();
  const R = rig(F, { ls });
  try {
    SM.saveOn({ on: true, sid: 's1', at: Date.now() - 5000 }, ls);
    R.v.enter('s1');
    assert.ok(await until(() => R.engine.st.positions.length === 1));
    assert.ok(ls.getItem(VW.DAY_KEY), '받은 서버 장부를 적어 둠 (앱이 다시 열려도)');
    assert.equal((await R.v.turnOff()).ok, true);
    await R.v.recheck();
    F.finishOff();
    assert.ok(await until(() => R.left.length === 1), '주인이 됨');
    const d = JSON.parse(mem.get('pt.state')).day;
    assert.equal(d.date, today); assert.equal(d.realized, -200000); assert.equal(d.trades, 6); assert.equal(d.aiKRW, 1200); assert.equal(d.startEquity, 1e7);
    assert.equal(R.engine.st.day.realized, -200000, '다시 읽은 엔진도');
    assert.equal(ls.getItem(VW.DAY_KEY), null, '다 쓴 뒤 지움');
  } finally { done(R.v); }
});
