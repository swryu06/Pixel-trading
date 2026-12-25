// 🔧 v228 4회차 고침 (폰·서버 앱 쪽): 끄기 F3 가 대표님 주문을 취소하지 않음 · 끄기 뒤 이 폰만의 보유는 지우지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const H = await import('../../app/js/srvhost.js');
const fs = await import('node:fs');

test('4회차: 서버가 최근 거래한 코인에 대표님이 빗썸 앱에서 건 주문 → 취소하지 않음 · 끄기 멈춤 (누구 것인지 모름) · 확인(F5)도 남은 것으로', async () => {
  const now = Date.now();
  let wait = [{ uuid: 'owner-1', market: 'KRW-AAA', side: 'ask', ord_type: 'limit', created_at: new Date(now - 10 * 60e3).toISOString(), volume: '5', price: '150' }];
  const cancelled = [];
  const engine = {
    cfg: { mode: 'live' }, prices: { 'KRW-AAA': 100 },
    st: { positions: [], orderIntents: [], coinBase: { 'KRW-AAA': { at: now - 3600e3, base: 5 } } },
    api: { orders: async ({ market }) => wait.filter(o => o.market === market), cancel: async u => { cancelled.push(u); wait = wait.filter(o => o.uuid !== u); }, accounts: async () => [{ currency: 'AAA', balance: '0', locked: '5' }] },
  };
  const r = await H.offCancel(engine, { markets: ['KRW-AAA'] });
  assert.equal(r.ok, false); assert.deepEqual(r.unk, ['KRW-AAA']);
  assert.deepEqual(cancelled, [], '대표님 주문은 그대로');
  assert.deepEqual((await H.offVerify(engine, { markets: ['KRW-AAA'] })).held, ['KRW-AAA'], '모르는 주문이 있으면 쉬지 않음');
  // 서버가 그 코인을 거래하기 전에 건 주문은 대표님 것 (확인도 통과)
  wait[0].created_at = new Date(now - 3 * 3600e3).toISOString();
  assert.equal(H.ordKind(wait[0], [], engine.st.coinBase, []), 'own');
  assert.deepEqual(await H.offCancel(engine, { markets: ['KRW-AAA'] }), { ok: true, n: 0, left: 0, markets: [] });
  // 서버 페이지가 적어 둔 주문(uuid)은 서버 것 → 취소
  wait.push({ uuid: 'srv-1', market: 'KRW-AAA', side: 'bid', ord_type: 'limit', created_at: new Date(now - 60e3).toISOString(), volume: '2', price: '99' });
  H.notePlaced(engine.st, { market: 'KRW-AAA', side: 'bid', ord_type: 'limit', price: '99', volume: '2' }, 'srv-1', { now: now - 61e3 });
  assert.deepEqual(await H.offCancel(engine, { markets: ['KRW-AAA'] }), { ok: true, n: 1, left: 0, markets: [] });
  assert.deepEqual(cancelled, ['srv-1']);
});

test('4회차: 서버 페이지가 내는 주문을 적음 (uuid · 답을 못 받으면 모양) · 키·서명은 안 적음 · 폰은 안 적음', async () => {
  const now = Date.now();
  const st = { positions: [], orderIntents: [] };
  assert.equal(H.tapOrders(() => st), true);
  assert.equal(H.tapOrders(() => st), false, '한 번만 끼움');
  let mode = 'ok';
  const fetchImpl = async () => { if (mode === 'net') throw new TypeError('fetch failed'); return { ok: true, status: 201, text: async () => JSON.stringify({ uuid: 'U-1', side: 'bid' }) }; };
  const api = new BX.Bithumb({ key: 'K'.repeat(40), secret: 'S'.repeat(40) }, fetchImpl);
  await api.buyLimit('KRW-XRP', 100, 3);
  assert.deepEqual(st.srvOrd.map(r => [r.m, r.s, r.t, r.u]), [['KRW-XRP', 'bid', 'limit', 'U-1']]);
  assert.ok(!JSON.stringify(st.srvOrd).includes('KKKK') && !JSON.stringify(st.srvOrd).includes('SSSS'), '키 없음');
  mode = 'net';
  await assert.rejects(api.sellLimit('KRW-XRP', 120, 1.5));
  const r2 = st.srvOrd.at(-1);
  assert.deepEqual([r2.m, r2.s, r2.t, r2.p, r2.v, r2.u], ['KRW-XRP', 'ask', 'limit', 120, 1.5, undefined], '답을 못 받음: 모양으로 (빗썸이 받았을 수 있음)');
  const o = (u, extra) => ({ uuid: u, market: 'KRW-XRP', side: 'ask', ord_type: 'limit', price: '120', volume: '1.5', created_at: new Date(now + 2e3).toISOString(), ...extra });
  assert.equal(H.ordKind(o('X'), [], {}, st.srvOrd), 'srv', '같은 모양 · 시간 안');
  assert.equal(H.ordKind(o('X', { volume: '7' }), [], { 'KRW-XRP': { at: now - 1e3 } }, st.srvOrd), 'unk', '양이 다르면 모름');
  assert.equal(H.ordKind(o('U-1', { side: 'bid' }), [], {}, st.srvOrd), 'srv', 'uuid');
  assert.equal(H.ordKind(o('Z', { created_at: new Date(now + 10 * 60e3).toISOString() }), [], {}, st.srvOrd), 'own', '훨씬 뒤에 생긴 같은 모양 · 서버가 거래 안 한 코인');
  // 오래된 것은 버림 · 최대 개수
  for (let i = 0; i < H.ORD_LOG.max + 5; i++) H.notePlaced(st, { market: 'KRW-A', side: 'bid', ord_type: 'price', price: '5000' }, 'u' + i, { now: now + i });
  assert.equal(st.srvOrd.length, H.ORD_LOG.max);
  H.notePlaced(st, { market: 'KRW-B', side: 'bid' }, 'late', { now: now + H.ORD_LOG.ageMs + 1e6 });
  assert.equal(st.srvOrd.length, 1);
  const src = fs.readFileSync(new URL('../../app/js/srvhost.js', import.meta.url), 'utf8');
  assert.match(src, /if \(host && engine\) tapOrders\(\(\) => engine\.st\);/, '서버 페이지에서만');
});

const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', claudeKey: 'sk-ant-cccccccccccc', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
function rig(F, ls) {
  const left = [], toasts = [];
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null,
    stop() { this.timer = null; }, start() { this.timer = 1; }, api: null,
    reload() { let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls, dev: 'd2-x', fetchImpl: F.fetch, setI: () => 0, setT: () => 0, LP: null, toast: t => toasts.push(t), tgMute: () => {}, pushLog: () => {}, confirm: () => true,
    onLeave: o => { left.push(o); engine.reload(); if (o.flat || engine.st.positions.length) engine.start(); } });
  return { v, engine, left, toasts };
}

test('4회차: 펜스로 보기만이 된 폰의 이 폰만의 보유(서버가 모름) → 끄기 뒤에도 남음 (손절·목표 그대로 · 이 폰이 감시) · 서버가 가졌던 코인만 지움', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')]; F.offPlan = 'hang';
  mem.set('pt.state', JSON.stringify({ positions: [{ id: 'mine', market: 'KRW-ADA', name: 'ADA', qty: 50, entry: 1000, stop: 950, target: 1100 }, { id: 'oldx', market: 'KRW-XRP', qty: 3, entry: 1000, stop: 900 }], orderIntents: [{ market: 'KRW-ADA' }], day: {} }));
  const ls = memLS();
  const { v, engine, left } = rig(F, ls);
  try {
    SM.saveOn({ on: true, sid: '?' }, ls); // Caddy 펜스 고리로 보기만 (넘긴 적 없음)
    v.enter('?');
    assert.ok(await until(() => v.V.M.snapAt));
    v.checkOrphans();
    assert.deepEqual(v.V.orphan.map(p => p.market), ['KRW-ADA']);
    assert.match(VW.VMSG.offOrphan(['ADA']), /이 폰만의 보유 1개\(ADA\)는 서버가 팔지 않아요 → 끈 뒤 이 폰이 계속 감시/);
    const r = await v.turnOff(); assert.equal(r.ok, true);
    F.pos = []; v.frame({ t: 'st', d: { pos: [] } }); // 끄는 동안 서버 보유가 줄어듦 (XRP 팔림)
    F.finishOff();
    await v.recheck();
    assert.ok(await until(() => left.length === 1));
    const st = JSON.parse(mem.get('pt.state'));
    assert.deepEqual(st.positions.map(p => [p.market, p.qty, p.stop, p.target]), [['KRW-ADA', 50, 950, 1100]], 'ADA 남음 · 서버가 가졌던 XRP 는 지움');
    assert.deepEqual(st.orderIntents, []);
    assert.equal(engine.timer, 1, '이 폰 근무 켬 → ADA 손절·목표 감시');
    assert.deepEqual(engine.st.positions.map(p => p.market), ['KRW-ADA']);
    assert.match(left[0].msg, /이 폰만의 보유 1개\(ADA\)는 그대로 두고 이 폰이 감시해요/);
    assert.deepEqual(VW.srvMkOf(ls), new Set(), '다음 서버 모드를 위해 비움');
  } finally { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); }
  // 서버에 넘긴 폰(켠 폰) · 맡기기·팔기를 한 폰은 전부 지움 (서버가 다 팔았음)
  assert.deepEqual(VW.keepOnOff({ handed: true }, [{ market: 'KRW-ADA', qty: 1 }], new Set()), []);
  assert.deepEqual(VW.keepOnOff({ orphanDone: 's1' }, [{ market: 'KRW-ADA', qty: 1 }], new Set()), []);
  assert.deepEqual(VW.keepOnOff({ sid: '?' }, [{ market: 'KRW-ADA', qty: 1 }, { market: 'KRW-XRP', qty: 1 }, { id: 'srv:KRW-SOL', market: 'KRW-SOL', qty: 1 }], new Set(['KRW-XRP'])).map(p => p.market), ['KRW-ADA']);
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /VMSG\.offOrphan\(orph\)/, '끄기 확인 글에 이 폰만의 보유');
});
