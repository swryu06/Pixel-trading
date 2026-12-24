// 🔁 v227 반복 검사 9: 서버 임대가 새로 시작돼도(다시 깔기 · 번호 0부터) 폰이 옛 큰 번호에 갇히지 않음 (손절 공백)
//  · 폰 기록과 같은 id 의 펜스 기록 → 서버 시각·지정가를 폰 기록에 붙임 (폰 시계가 틀리거나 지정가 걸기 전 기록이어도 산 코인을 찾음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './v227world.mjs';
import { ME_KEY } from '../../app/js/lease.js';
const SB = await import('../../app/js/broker.js?r9server');

test('🔁 반복9 #2: 서버 임대가 새로 시작됨(lid 바뀜) → 폰이 옛 번호를 버리고 새 임대를 받아 손절이 나감', async () => {
  const W1 = world(), W2 = world();
  try {
    W1.clk.t += 70e3; await W1.ctl.pageOpened();
    const A = W1.mkPhone();
    let cur = W1;
    const f1 = W1.fetch; W1.fetch = (u, i) => (cur === W1 ? f1(u, i) : W2.fetch(u, i));
    A.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', name: 'B', qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live' }], orderIntents: [] });
    await A.lease.checkFence();
    for (let i = 0; i < 4; i++) W1.ctl.persist({ ...W1.ctl.lease, epoch: W1.ctl.lease.epoch + 1, holder: 'none', dev: '' });
    assert.equal(await A.lease.request(), true);
    assert.equal(A.lease.L.epoch, 5);
    assert.ok(W1.ctl.lease.lid && W1.ctl.lease.lid !== W2.ctl.lease.lid, '서버마다 다른 임대 이름');
    // 서버를 새로 깜 (같은 주소 · 번호 0부터) · 폰 앱은 그대로
    cur = W2; W2.clk.t = W1.clk.t + 70e3; await W2.ctl.pageOpened();
    A.setT = W2.setT;
    await A.lease.beat(); // 새 서버의 첫 답 (다른 임대 이름) → 내려놓고 다시 받음
    for (let i = 0; i < 6 && !A.lease.holding; i++) { await A.lease.beat(); await new Promise(r => setTimeout(r, 5)); }
    assert.equal(A.lease.holding, true, '새 서버에서 다시 받음');
    assert.equal(W2.ctl.lease.holder, 'phone');
    assert.equal(A.lease.L.epoch, W2.ctl.lease.epoch, '폰 번호 = 새 서버 번호 (옛 큰 번호 버림)');
    const me = JSON.parse(A.S.ls.getItem(ME_KEY) || 'null');
    assert.equal(me.lid, W2.ctl.lease.lid); assert.equal(me.epoch, W2.ctl.lease.epoch);
    await A.api.sellMarket('KRW-B', 1);
    assert.equal(W2.bithumb.posts.length, 1, '손절 매도가 빗썸까지 감 (펜스에 안 막힘)');
    assert.equal(W2.logs.filter(x => /펜스 막음/.test(x)).length, 0);
  } finally { W1.done(); W2.done(); }
});

// 빗썸 가짜: 끝난 주문 하나 · 잔고
const fakeApi = (order, coin) => ({
  gate: { gen: 1, headers: () => ({}) },
  orders: async ({ state }) => (state === 'done' ? [order] : []), order: async () => order, cancel: async () => {},
  accounts: async () => [{ currency: 'KRW', balance: '900000' }, { currency: 'XRP', balance: String(coin) }],
});

test('🔁 반복9 #1: 폰 시계가 틀려도(+8초 · -150초) 같은 id 펜스 기록의 서버 시각으로 폰의 시장가 매수를 찾음 (손절 없는 코인이 안 생김)', async () => {
  for (const SKEW of [0, 8000, -150000]) {
    const T = Date.now() - 30e3;
    const it = { id: 'ph1abc', at: T + SKEW, sess: 'phoneSess', side: 'bid', market: 'KRW-XRP', krw: 100000, price: 1000, coinBefore: 0, krwBefore: 1e6, stopPct: 2 };
    const order = { uuid: 'U1', side: 'bid', ord_type: 'price', price: '100000', volume: null, executed_volume: '99.96', created_at: new Date(T + 300).toISOString(), state: 'done', trades: [{ volume: '99.96', funds: '99960' }], paid_fee: '40' };
    const st = { orderIntents: [it], positions: [], intentLog: [] };
    const fj = [{ at: T + 200, e: 5, o: 'phone', mth: 'POST', ord: { m: 'KRW-XRP', s: 'bid', t: 'price', p: 100000, i: 'ph1abc', ct: T + SKEW } }];
    const add = SB.fenceIntents(fj, st);
    assert.equal(add.length, 0, '같은 주문은 한 번만 (두 번 맞추지 않음)');
    assert.equal(it.srvAt, T + 200); assert.ok(add.merged > 0);
    assert.equal(SB.fenceIntents(fj, st).merged, 0, '다시 와도 그대로');
    const f = await new SB.Broker(fakeApi(order, 99.96), { mode: 'live', feePct: 0.04 }).reconcileBuy(it, 1000);
    assert.ok(f && Math.abs(f.qty - 99.96) < 1e-9, `skew ${SKEW}: 산 코인을 찾음`);
  }
});

test('🔁 반복9 #1: 지정가를 걸기 전에 보낸 폰 기록(lims 없음) + 펜스 기록의 지정가 → 지정가 체결을 앱 것으로 · 걸린 지정가는 취소', async () => {
  const T = Date.now() - 30e3, vol = 99.96;
  const it = { id: 'ph2abc', at: T, sess: 'phoneSess', side: 'bid', market: 'KRW-XRP', krw: 100000, price: 1000, coinBefore: 0, krwBefore: 1e6, stopPct: 2 };
  const order = { uuid: 'L1', side: 'bid', ord_type: 'limit', price: '1000', volume: String(vol), executed_volume: String(vol), created_at: new Date(T + 300).toISOString(), state: 'done', trades: [{ volume: String(vol), funds: '99960' }], paid_fee: '40' };
  const st = { orderIntents: [it], positions: [], intentLog: [] };
  const fj = [{ at: T + 300, e: 5, o: 'phone', mth: 'POST', ord: { m: 'KRW-XRP', s: 'bid', t: 'limit', p: 1000, v: vol, i: 'ph2abc', ct: T + 300 } }];
  const add = SB.fenceIntents(fj, st);
  assert.equal(add.length, 0);
  assert.deepEqual(SB.limsOf(it), [{ price: 1000, vol }]);
  const f = await new SB.Broker(fakeApi(order, vol), { mode: 'live', feePct: 0.04 }).reconcileBuy(it, 1000);
  assert.ok(f && Math.abs(f.qty - vol) < 1e-9, '지정가 체결을 찾음');
  // 아직 걸린 지정가(폰 시계 +90초) → 서버 시각으로 취소 창 안
  const it2 = { id: 'ph3abc', at: T + 90e3, sess: 'phoneSess', side: 'bid', market: 'KRW-XRP', krw: 100000, price: 1000, coinBefore: 0, krwBefore: 1e6 };
  const st2 = { orderIntents: [it2], positions: [], intentLog: [] };
  SB.fenceIntents([{ at: T, e: 5, o: 'phone', mth: 'POST', ord: { m: 'KRW-XRP', s: 'bid', t: 'limit', p: 1000, v: vol, i: 'ph3abc', ct: T + 90e3 } }], st2);
  const wait = { uuid: 'W1', side: 'bid', ord_type: 'limit', price: '1000', volume: String(vol), executed_volume: '0', created_at: new Date(T).toISOString(), state: 'wait', trades: [] };
  const cancels = [];
  const api = { ...fakeApi({ ...wait, state: 'cancel' }, 0), orders: async ({ state }) => (state === 'wait' ? [wait] : []), cancel: async u => { cancels.push(u); } };
  await new SB.Broker(api, { mode: 'live', feePct: 0.04 }).reconcileBuy(it2, 1000);
  assert.deepEqual(cancels, ['W1'], '걸린 매수 지정가를 취소 (두 번 사지 않게)');
});
