// 🔁 v227 반복 검사 10: 스냅샷 되살림(같은 lid · 옛 작은 번호) → 폰이 옛 큰 번호에 갇히지 않음 (손절 매도가 펜스에 막히지 않게)
//  · 부여한 뒤 받아 넣기 전에 runner 가 다시 켜져도 옛 주인의 마지막 주문(펜스 기록)을 새 주인이 받음
import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './v227world.mjs';
import { LeaseCtl } from '../../server/lease.mjs';

test('🔁 반복10 #2: 서버를 예전 스냅샷으로 되살림 (같은 lid · 번호가 폰보다 작음) → 번호를 올리고 폰이 다시 받아 손절 매도가 나감', async () => {
  const W1 = world(), W2 = world();
  try {
    W1.clk.t += 70e3; await W1.ctl.pageOpened();
    const A = W1.mkPhone();
    let cur = W1;
    const f1 = W1.fetch; W1.fetch = (u, i) => (cur === W1 ? f1(u, i) : W2.fetch(u, i));
    A.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', name: 'B', qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live' }], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    const snap = JSON.parse(JSON.stringify(W1.ctl.lease)); // 이때 스냅샷
    for (let i = 0; i < 4; i++) W1.ctl.persist({ ...W1.ctl.lease, epoch: W1.ctl.lease.epoch + 1, holder: 'none', dev: '' });
    A.lease.L.me = false; A.lease.L.imported = false;
    for (let i = 0; i < 5 && !A.lease.holding; i++) { await A.lease.request(); await A.lease.beat(); }
    assert.equal(A.lease.holding, true); assert.equal(A.lease.L.epoch, 6);
    // 스냅샷으로 새 인스턴스 (같은 lid · 번호 1 · 가진 쪽 이 폰) · 고정 IP 옮김
    W2.ctl.persist({ ...snap });
    assert.equal(W2.ctl.lease.lid, A.lease.L.lid); assert.equal(W2.ctl.lease.epoch, 1);
    cur = W2; W2.clk.t = W1.clk.t + 70e3; await W2.ctl.pageOpened();
    A.setT = W2.setT;
    for (let i = 0; i < 8 && !(A.lease.holding && A.lease.L.epoch === W2.ctl.lease.epoch); i++) { await A.lease.beat(); await new Promise(r => setTimeout(r, 5)); }
    assert.ok(W2.ctl.lease.epoch > 6, '서버 번호가 폰의 옛 번호보다 큼');
    assert.equal(W2.ctl.lease.holder, 'phone'); assert.equal(A.lease.holding, true);
    assert.equal(A.lease.L.epoch, W2.ctl.lease.epoch);
    assert.equal(A.S.load('state').positions.length, 1, '보유는 그대로');
    await A.api.sellMarket('KRW-B', 1);
    assert.equal(W2.bithumb.posts.length, 1, '손절 매도가 빗썸까지 감');
    assert.ok(W2.logs.some(x => /스냅샷/.test(x)));
    // 다른 lid 의 큰 번호는 무시 (새로 깐 서버는 반복9 길)
    const e0 = W2.ctl.lease.epoch;
    W2.ctl.hb({ dev: 'f'.repeat(16), epoch: e0 + 50, lid: '0123456789abcdef' });
    assert.equal(W2.ctl.lease.epoch, e0);
  } finally { W1.done(); W2.done(); }
});

test('🔁 반복10 #1: 부여한 뒤 받아 넣기 전에 runner 가 다시 켜져도 새 폰이 옛 폰의 마지막 매수(펜스 기록)를 받음', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.save('state', { positions: [], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    await A.lease.pushAll(true);
    W.clk.t += 2000;
    A.api.ptIt = 'abuy1';
    await A.api.buyMarketKRW('KRW-X', 50000);
    assert.equal(W.bithumb.posts.length, 1);
    A.lease.stop();
    W.clk.t += 70e3; // A 가 60초 넘게 말이 없음
    const B = W.mkPhone(); B.hidden = true; await B.lease.checkFence(); B.hidden = false;
    const r = await W.ctl.request({ dev: B.lease.dev, rev: 0 }); // T4-dead · 답을 잃음
    assert.equal(r.json.state, 'granted'); assert.equal(r.json.fenceIntents.length, 1);
    W.ctl = new LeaseCtl({ ...W.ctl.d }).boot(); // runner 다시 켜짐
    W.clk.t += 1000;
    for (let i = 0; i < 10 && !B.lease.holding; i++) { await B.lease.beat(); await new Promise(r => setTimeout(r, 5)); }
    assert.equal(B.lease.holding, true);
    assert.equal(B.imported.length, 1);
    assert.equal(B.imported[0].fenceIntents.length, 1, 'A 의 매수를 맞춤 (손절 없는 코인이 안 생김)');
    // 받아 넣은 뒤엔 다시 맞추지 않음
    await B.lease.beat();
    assert.equal(B.imported.length, 1);
  } finally { W.done(); }
});
