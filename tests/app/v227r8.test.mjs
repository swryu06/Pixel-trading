// 🔁 v227 반복 검사 8: 💸 걸어 둔 지정가 매도가 넘겨받기 뒤에 버려지지 않음 · 남은 양 시장가도 셈 · 펜스 기록 합치기
//  · 서버가 바빠 받아 두기만 한 부탁 · 서버에 빗썸 키 없음 알림 · 잠든 폰 소식(/status)
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, resp } from './v227world.mjs';
import { XL } from '../../app/js/risk.js';
import { bookPut } from '../../app/js/book.js';
import { LMSG } from '../../app/js/lease.js';
const PB = await import('../../app/js/broker.js?r8phone');
const SB = await import('../../app/js/broker.js?r8server');
const flush = async n => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };
const iso = t => new Date(t).toISOString();

// 빗썸: 지정가 매도는 걸려 있음(wait · 코인은 locked) · 시장가 매도는 바로 체결 · 취소하면 풀림
function restingBithumb(W, coin) {
  const B = W.bithumb, base = B.handle;
  B.mk = [];
  B.handle = (m, p, q, body) => {
    if (m === 'GET' && p === '/v1/accounts') return resp(200, [{ currency: 'KRW', balance: '1000000' }, { currency: 'B', balance: String(coin.bal), locked: String(coin.locked) }]);
    if (m === 'POST' && p === '/v1/orders' && body.side === 'ask' && body.ord_type === 'market') { coin.bal -= +body.volume; B.mk.push(body.volume); }
    if (m === 'POST' && p === '/v1/orders' && body.side === 'ask' && body.ord_type === 'limit') {
      B.posts.push(body); coin.bal -= +body.volume; coin.locked += +body.volume;
      const o = { uuid: 'L' + (++B.n), market: body.market, side: 'ask', ord_type: 'limit', price: body.price, volume: body.volume, state: 'wait', executed_volume: '0', trades: [], created_at: new Date().toISOString() };
      B.orders.push(o); return resp(201, o);
    }
    if (m === 'GET' && p === '/v1/order') { const o = B.orders.find(x => x.uuid === q.get('uuid')); return o ? resp(200, o) : resp(404, { error: { name: 'nf' } }); }
    if (m === 'GET' && p === '/v1/orders') return resp(200, B.orders.filter(o => o.market === q.get('market') && o.state === q.get('state')));
    if (m === 'DELETE' && p === '/v1/order') { const o = B.orders.find(x => x.uuid === q.get('uuid')); if (o && o.state === 'wait') { o.state = 'cancel'; coin.bal += +o.volume; coin.locked -= +o.volume; } B.dels.push(q.get('uuid')); return resp(200, { uuid: q.get('uuid') }); }
    return base(m, p, q, body);
  };
  return B;
}

for (const lost of [false, true]) {
  test(`반복 8: 💸 지정가 매도가 걸린 채 폰이 잠들어 서버가 넘겨받음 → 서버가 먼저 취소하고 판다 (보유를 '없어짐'으로 안 봄)${lost ? ' · 주문 번호를 못 받은 경우도' : ''}`, async () => {
    const W = world();
    try {
      const coin = { bal: 2, locked: 0 };
      const B = restingBithumb(W, coin);
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const A = W.mkPhone();
      const P = { id: 'P1', market: 'KRW-B', name: 'B', qty: 2, entry: 9000, cost: 18000, stop: 8000, target: 10000, mode: 'live' };
      A.S.save('state', { positions: [P], orderIntents: [], intentLog: [] });
      await A.lease.checkFence(); assert.equal(await A.lease.request(), true);
      await A.lease.pushAll(true);
      XL.limit = true; bookPut('KRW-B', [{ bid_price: 9990, ask_price: 10000, bid_size: 1, ask_size: 1 }], Date.now(), 'ws');
      // 지정가를 건 뒤 폰의 빗썸 통신이 멈춤 (iOS 가 앱을 재움) · lost: 지정가 주문의 답도 못 받음
      let frozen = false; const hang = new Promise(() => {});
      const real = W.fetch;
      A.api.fetch = async (u, i = {}) => {
        if (frozen && /\/v1\//.test(u)) return hang;
        const isPost = /\/v1\/orders/.test(u) && (i.method || 'GET') === 'POST';
        if (isPost && lost) { await real(u, i); frozen = true; return hang; }
        const r = await real(u, i); if (isPost) frozen = true; return r;
      };
      const st = A.S.load('state');
      const pb = new PB.Broker(A.api, { mode: 'live', feePct: 0.04, slippagePct: 0 }, { state: () => st, save: () => A.S.save('state', st) });
      const flow = pb.sell(st, st.positions[0], 10000, 'target', { pxNow: () => 9995 }).then(r => ({ r }), e => ({ e }));
      for (let k = 0; k < 50 && !frozen; k++) await new Promise(r => setTimeout(r, 20));
      await flush(5);
      assert.equal(B.orders.filter(o => o.state === 'wait').length, 1, '지정가가 걸려 있음');
      const it0 = st.orderIntents[0];
      assert.equal(it0.lsTry, true, '지정가를 걸 매도라는 표시');
      if (!lost) { assert.equal(it0.ls, 'L1', '걸자마자 주문 번호를 기록에 남김'); assert.deepEqual(it0.os, ['L1']); }
      // 화면 꺼짐 → 상태를 보냄 · 폰이 바빠 서버는 60초 뒤 넘겨받음
      A.idle = false; A.hidden = true; A.lease.sleep(); await flush(30);
      await W.run(75e3);
      assert.equal(W.ctl.lease.holder, 'server');
      const S2 = W.srv.eng.st;
      assert.equal(S2.orderIntents.length, 1);
      if (!lost) assert.equal(S2.orderIntents[0].ls, 'L1', '서버가 받은 기록에도 주문 번호');
      const sb = new SB.Broker(W.srv.bith, { mode: 'live', feePct: 0.04, slippagePct: 0 }, { state: () => W.srv.eng.st, save: () => W.srv.S.save('state', W.srv.eng.st) });
      const pos = S2.positions.find(p => p.id === 'P1');
      const f = await sb.sell(S2, pos, 9000, 'stop');
      assert.deepEqual(B.dels, ['L1'], '서버가 걸린 지정가를 취소');
      assert.equal(B.orders.find(o => o.uuid === 'L1').state, 'cancel');
      assert.ok(!f.gone, '보유를 없어진 것으로 보지 않음');
      assert.equal(f.qty, 2, '풀린 코인을 시장가로 팖');
      assert.deepEqual(B.mk, ['2'], '시장가 매도는 한 번');
      assert.deepEqual(coin, { bal: 0, locked: 0 }, '걸린 코인이 남지 않음');
      // 폰이 깨어남: 옛 흐름은 주문을 못 냄 (두 번 팔지 않음)
      frozen = false; A.api.fetch = real; A.hidden = false; A.idle = true; await A.lease.wake(); await flush(10);
      await Promise.race([flow, new Promise(r => setTimeout(r, 9000))]);
      assert.deepEqual(B.mk, ['2'], '폰의 옛 흐름이 더 팔지 않음');
      assert.equal(B.posts.filter(o => o.ord_type === 'limit').length, 1, '지정가도 더 안 걸림');
    } finally { XL.limit = false; W.done(); }
  });
}

test('반복 8: 다른 기기의 💸 지정가 매도 기록 · 일부 체결 + 남은 양 시장가 → 둘 다 판 것으로 셈 (대표님 코인을 더 팔지 않음)', async () => {
  for (const withOs of [false, true]) {
    const at = Date.now() - 30e3;
    const coin = { bal: 5 };
    const orders = [
      { uuid: 'L1', market: 'KRW-B', side: 'ask', ord_type: 'limit', price: '10000', volume: '2', state: 'cancel', executed_volume: '1', trades: [{ volume: '1', funds: '10000' }], created_at: iso(at + 500) },
      { uuid: 'M1', market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '1', state: 'done', executed_volume: '1', trades: [{ volume: '1', funds: '9990' }], created_at: iso(at + 7000) },
      // 대표님이 직접 판 같은 양 1 (앱 주문 아님 · 지정가 남은 양 짝이 이미 있으므로 안 셈)
      { uuid: 'U1', market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '1', state: 'done', executed_volume: '1', trades: [{ volume: '1', funds: '9980' }], created_at: iso(at + 9000) },
    ];
    const sells = [];
    const api = {
      accounts: async () => [{ currency: 'KRW', balance: '1000000' }, { currency: 'B', balance: String(coin.bal) }],
      orders: async ({ market, state }) => orders.filter(o => o.market === market && o.state === state),
      order: async u => orders.find(o => o.uuid === u),
      cancel: async () => ({}),
      sellMarket: async (m, v) => { sells.push(v); coin.bal -= +v; return { uuid: 'S' + sells.length }; },
    };
    const st = { positions: [{ id: 'P1', market: 'KRW-B', name: 'B', qty: 2, entry: 9000, cost: 18000, stop: 8000, mode: 'live' }],
      orderIntents: [{ id: 'I1', at, sess: 'phone-session', side: 'ask', market: 'KRW-B', qty: 2, price: 10000, posId: 'P1', reason: 'target', coinBefore: 7, krwBefore: 1000000, ...(withOs ? { lsTry: true, ls: 'L1', os: ['L1'] } : {}) }], intentLog: [], coinBase: { 'KRW-B': { base: 5, at } } };
    const b = new SB.Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0 }, { state: () => st, save: () => {} });
    const f = await b.sell(st, st.positions[0], 9000, 'stop');
    assert.equal(f.qty, 2, `지정가 1 + 남은 양 1 (os ${withOs})`);
    assert.ok(Math.abs(f.avg - 9995) < 1e-6);
    assert.deepEqual(sells, [], '대표님 코인을 팔지 않음');
    assert.equal(st.orderIntents.length, 0);
  }
});

test('반복 8: 펜스 기록 · 같은 주문 기록(i:)의 여러 주문을 한 기록으로 합침 (💸 남은 양 · 다시 건 지정가)', async () => {
  const { fenceIntents } = SB;
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const t0 = Date.now() - 60e3;
  const st = { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live' }], orderIntents: [], intentLog: [] };
  const J = [
    { at: t0, e: 3, o: 'phone', mth: 'POST', ord: enc({ m: 'KRW-B', s: 'ask', t: 'limit', p: 10000, v: 2, i: 'A1' }) },
    { at: t0 + 6e3, e: 3, o: 'phone', mth: 'POST', ord: enc({ m: 'KRW-B', s: 'ask', t: 'market', v: 1, i: 'A1' }) },
    { at: t0 + 10e3, e: 3, o: 'phone', mth: 'POST', ord: enc({ m: 'KRW-C', s: 'bid', t: 'limit', p: 100, v: 50, i: 'B1' }) },
    { at: t0 + 20e3, e: 3, o: 'phone', mth: 'POST', ord: enc({ m: 'KRW-C', s: 'bid', t: 'limit', p: 101, v: 49, i: 'B1' }) },
  ];
  const out = fenceIntents(J, st, Date.now(), 0);
  assert.equal(out.length, 2);
  const a = out.find(x => x.side === 'ask'), b = out.find(x => x.side === 'bid');
  assert.equal(a.qty, 2); assert.deepEqual(a.ovs, [2, 1]); assert.equal(a.ls, '?'); assert.equal(a.posId, 'P1');
  assert.deepEqual(b.lims.map(l => l.price), [100, 101]); assert.equal(b.krw, 100 * 50 + 101 * 49);
  // 합친 매도 기록: 빗썸 주문 목록에서 두 주문을 모두 셈
  const orders = [
    { uuid: 'L1', market: 'KRW-B', side: 'ask', ord_type: 'limit', price: '10000', volume: '2', state: 'cancel', executed_volume: '1', trades: [{ volume: '1', funds: '10000' }], created_at: iso(t0 + 300) },
    { uuid: 'M1', market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '1', state: 'done', executed_volume: '1', trades: [{ volume: '1', funds: '9990' }], created_at: iso(t0 + 6300) },
  ];
  const br = new SB.Broker({ orders: async ({ market, state }) => orders.filter(o => o.market === market && o.state === state), order: async u => orders.find(o => o.uuid === u) }, { mode: 'live', feePct: 0 });
  const f = await br._ownFill(a, 9000);
  assert.equal(f.vol, 2);
  // 다시 건 지정가(값이 다름)도 매수 체결로 셈
  const bo = [
    { uuid: 'X1', market: 'KRW-C', side: 'bid', ord_type: 'limit', price: '100', volume: '50', state: 'cancel', executed_volume: '10', trades: [{ volume: '10', funds: '1000' }], created_at: iso(t0 + 10300) },
    { uuid: 'X2', market: 'KRW-C', side: 'bid', ord_type: 'limit', price: '101', volume: '49', state: 'done', executed_volume: '49', trades: [{ volume: '49', funds: '4949' }], created_at: iso(t0 + 20300) },
  ];
  const br2 = new SB.Broker({ orders: async ({ market, state }) => bo.filter(o => o.market === market && o.state === state), order: async u => bo.find(o => o.uuid === u) }, { mode: 'live', feePct: 0 });
  assert.equal((await br2._ownFill(b, 100)).vol, 59);
});

test('반복 8: 서버가 바빠(일 줄) 부탁만 받아 둠 → 폰은 그만두지 않고 기다려 받음 · 기다리다 잠들면 서버가 부탁을 버림 (잠든 폰에게 안 넘김)', async () => {
  for (const sleepy of [false, true]) {
    const W = world();
    try {
      const P1 = { id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 };
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const ph = W.mkPhone();
      ph.S.save('state', { positions: [P1], orderIntents: [] });
      await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
      await ph.lease.pushAll(true);
      ph.hidden = true; ph.lease.sleep(); await W.run(30e3);
      assert.equal(W.ctl.lease.holder, 'server');
      let rel; const gate = new Promise(r => { rel = r; });
      W.ctl.serial(() => gate);
      ph.hidden = false;
      await ph.lease.wake(); // 깨어남 → 정책대로 넘겨받기 부탁
      for (let i = 0; i < 400 && !W.ctl.pendingReq; i++) await flush(5);
      assert.equal(W.ctl.pendingReq?.dev != null, true, '서버가 부탁을 받아 둠');
      assert.equal(W.ctl.getLease(W.ctl.pendingReq.dev).drainFor, 'me', '받아 둔 부탁 = 그 폰에게 기다리는 중');
      for (let i = 0; i < 20; i++) await flush(5);
      assert.equal(ph.lease.L.wanting, true, '폰이 그만두지 않음');
      assert.notEqual(ph.lease.L.msg, LMSG.FAIL);
      if (sleepy) { ph.hidden = true; for (let i = 0; i < 40; i++) await flush(5); assert.equal(W.ctl.pendingReq, null, '잠든 폰의 부탁은 버림'); }
      rel(); await flush(20);
      if (!sleepy) {
        for (let i = 0; i < 400 && !(ph.lease.L.me && ph.lease.L.imported); i++) await flush(5);
        assert.equal(ph.lease.L.me && ph.lease.L.imported, true, '폰이 넘겨받음');
        assert.equal(W.ctl.lease.holder, 'phone');
      } else {
        for (let i = 0; i < 100; i++) await flush(5);
        await W.run(70e3);
        assert.equal(W.ctl.lease.holder, 'server', '잠든 폰에게 넘기지 않음');
        assert.ok(!W.ctl.lease.grants.some(g => g.why === 'T3'), W.ctl.lease.grants.map(g => g.why).join(','));
      }
    } finally { W.done(); }
  }
});

test('반복 8: 서버에 빗썸 키가 없음 + 이어 매매 실전 → 폰이 받을 때 바로 알리고 표시에도 남김 (화면을 끄면 아무도 손절을 못 봄)', async () => {
  const W = world();
  try {
    W.ctl.d.hasKeys = () => false;
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [] });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
    await ph.lease.beat();
    assert.equal(ph.said.filter(t => t === LMSG.NO_KEYS).length, 1, '한 번만 알림');
    assert.match(ph.lease.view().badge, /키 없음/);
    const hb = W.ctl.hb({ dev: 'a'.repeat(16) }).json;
    assert.equal(hb.keys, false); assert.equal(JSON.stringify(hb).includes('secret'), false);
    W.ctl.d.hasKeys = () => true;
    await ph.lease.beat();
    assert.doesNotMatch(ph.lease.view().badge, /키 없음/);
    // 모의 매매·보기만 정책이면 알리지 않음
    const W2 = world();
    try {
      W2.ctl.d.hasKeys = () => false; W2.clk.t += 70e3; await W2.ctl.pageOpened();
      const p2 = W2.mkPhone(); p2.cfg.mode = 'dry';
      p2.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [] });
      await p2.lease.checkFence(); await p2.lease.request(); await p2.lease.beat();
      assert.equal(p2.said.includes(LMSG.NO_KEYS), false);
    } finally { W2.done(); }
  } finally { W.done(); }
});

test('반복 8: /status 폰 소식 · 잠들었다고 알린 폰과 막 켜진 서버는 beatAgoS 모름(null) → 설치·pt-keys 가 다시 켜지 않음', async () => {
  const W = world();
  try {
    assert.equal(W.ctl.phoneBeat().beatAgoS, null);
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [] });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
    await ph.lease.beat(); W.clk.t += 3e3;
    assert.equal(W.ctl.phoneBeat().beatAgoS, 3);
    ph.hidden = true; ph.lease.sleep(); await flush(10); W.clk.t += 5e3;
    const b = W.ctl.phoneBeat();
    assert.equal(b.beatAgoS, null, '잠든 폰은 소식이 신선해도 모름');
    assert.equal(b.sleepAgoS, 5);
    // 막 켜진 서버 (boot 가 beatAt 을 지금으로) → 20초 동안 모름
    W.ctl.sleepAt = 0; W.ctl.bootAt = W.clk.t; W.ctl.beatAt = W.clk.t; W.clk.t += 5e3;
    assert.equal(W.ctl.phoneBeat().beatAgoS, null);
    W.clk.t += 20e3;
    assert.equal(W.ctl.phoneBeat().beatAgoS, 25);
  } finally { W.done(); }
});
