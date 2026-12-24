// 🔁 v227 반복 검사 16
//  1) 주인 번호 저장(ME_KEY)이 실패해도 hb 마다 다시 받아 넣지 않음 (주문이 hb 마다 막히지 않게)
//  2) 펜스 꺼짐에서 서버 근무를 켜 서버 앱이 혼자 산 코인 → pt-fence on → 서버가 서버 앱 기록으로 넘겨받음 (그 코인의 손절 주인이 있음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { world, RELAY } from './v227world.mjs';
import { makeLease } from '../../app/js/lease.js';
const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

test('v227 반복 16: 주인 번호 저장 실패 → 받아 넣기는 한 번만 · 주문은 계속 됨', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone({ srvMode: 'handoff' });
    const real = A.S.ls;
    const ls = { getItem: k => real.getItem(k), removeItem: k => real.removeItem(k), setItem: (k, v) => { if (k === 'pt.leaseMe') throw new Error('QuotaExceededError'); return real.setItem(k, v); } };
    const imported = [], said = [];
    const C = makeLease({ side: 'phone', S: A.S, ls, cfg: () => A.cfg, sync: A.sync, fetchImpl: (u, i) => W.fetch(u, i), now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => A.run, hasWork: () => true, onImported: a => imported.push(a), confirm: () => true, say: t => said.push(t) });
    await C.checkFence();
    assert.equal(await C.request(), true);
    const gen0 = C.L.gen;
    let blocked = 0;
    for (let i = 0; i < 6; i++) { await C.beat(); if (!C.view().canOrder) blocked++; await flush(20); await W.run(10000); await flush(10); }
    assert.equal(imported.length, 1, '받아 넣기 한 번만');
    assert.equal(blocked, 0, 'hb 마다 주문이 막히지 않음');
    assert.equal(C.L.gen, gen0, '주문 흐름 세대가 hb 마다 바뀌지 않음');
    assert.equal(said.filter(s => s.includes('이어받')).length, 1);
    assert.equal(said.filter(s => s.includes('저장 공간')).length, 1, '저장 실패 알림 한 번');
    C.stop();
  } finally { W.done(); }
});

const XX = { id: 'XX', market: 'KRW-X', name: 'X', qty: 5, entry: 10, cost: 50, stop: 9, target: 12, mode: 'live', openedAt: 2 };
async function fenceOffSrvTrades(pol, { phonePos = null } = {}) {
  const W = world({ status: true });
  const flag = path.join(W.root, 'fence-on');
  W.clk.t += 70e3; await W.ctl.pageOpened();
  const A = W.mkPhone({ srvMode: pol });
  A.S.save('state', { positions: phonePos ? [phonePos] : [], orderIntents: [] });
  await A.lease.checkFence();
  assert.equal(await A.lease.request(), true);
  await A.lease.pushAll(true); await A.lease.beat(); await flush(5);
  rmSync(flag); // sudo pt-fence off
  await W.run(3000); await flush(10);
  await A.lease.checkFence(); await flush(10);
  A.run.run = false; // 폰 근무 끔 → 서버 카드에서 서버 근무 켬
  const c = await (await W.fetch(RELAY + '/srv/cmd', { method: 'POST', headers: { 'x-relay-key': 'rk', 'content-type': 'application/json' }, body: JSON.stringify({ cmd: 'start' }) })).json();
  assert.equal(c.ok, true);
  assert.equal(W.ctl.srvOffMine(), true);
  const st = W.srv.S.load('state', { positions: [], orderIntents: [] }); st.positions = [{ ...XX }];
  W.srv.S.save('state', st); W.srv.eng.st = st; // 서버 앱이 밤새 XX 를 삼
  await W.run(20000); await flush(10);
  await A.lease.pushAll?.(true).catch(() => {}); await flush(5);
  writeFileSync(flag, ''); // 다음 날 sudo pt-fence on (폰 앱 켠 채)
  for (let i = 0; i < 120; i++) { await W.run(1000); await flush(3); if (i % 10 === 0) { await A.lease.checkFence(); await A.lease.beat().catch(() => {}); await flush(5); } }
  return { W, A };
}
const ids = s => (s?.positions || []).map(p => p.id);
const owners = (W, A) => [W.srv.lease.view().canOrder ? ids(W.srv.S.load('state', {})) : null, A.lease.view().canOrder ? ids(A.S.load('state', {})) : null].filter(Boolean);

for (const pol of ['off', 'handoff']) {
  test(`v227 반복 16: 펜스 꺼짐 · 서버 앱이 혼자 산 코인 → pt-fence on → 손절 주인이 있음 (${pol})`, async () => {
    const { W, A } = await fenceOffSrvTrades(pol);
    try {
      // 서버가 서버 앱 기록으로 넘겨받음 (번호 2) · 이어 매매(handoff)면 보이는 폰이 다시 부탁해 XX 까지 받아 갈 수 있음
      assert.ok(W.ctl.lease.epoch >= 2, '서버가 넘겨받음');
      assert.ok(W.ctl.lease.grants.some(g => g.why === 'T7-srvoff'));
      assert.deepEqual(ids(W.mirror.getJSON('state')), ['XX'], '거울에 서버 앱 보유');
      const own = owners(W, A);
      assert.equal(own.length, 1, '주문할 수 있는 곳은 한 곳 (두 곳이 같이 팔지 않게)');
      assert.deepEqual(own[0], ['XX'], '그 곳이 XX 를 앎');
      if (pol === 'off') assert.equal(W.ctl.lease.holder, 'server');
      // 폰이 잠들어도 · 5분 뒤에도 그대로 서버가 XX 를 지킴
      A.hidden = true; A.lease.sleep(); await flush(10);
      for (let i = 0; i < 300; i++) { await W.run(1000); await flush(2); }
      assert.equal(W.ctl.lease.holder, 'server');
      assert.equal(W.srv.lease.view().canOrder, true);
      assert.deepEqual(ids(W.srv.S.load('state', {})), ['XX']);
      A.lease.stop();
    } finally { W.done(); }
  });
}

test('v227 반복 16: 폰 기록에만 있는 보유가 있으면 덮어쓰지 않고 알림', async () => {
  const YY = { ...XX, id: 'YY', market: 'KRW-Y', name: 'Y' };
  const { W, A } = await fenceOffSrvTrades('handoff', { phonePos: YY });
  try {
    assert.equal(W.ctl.lease.holder, 'phone', '서버가 넘겨받지 않음 (폰 보유를 지우지 않게)');
    assert.deepEqual(ids(W.mirror.getJSON('state')), ['YY']);
    assert.ok(W.alerts.some(t => /혼자 산 코인/.test(t)), '알림');
    A.lease.stop();
  } finally { W.done(); }
});
