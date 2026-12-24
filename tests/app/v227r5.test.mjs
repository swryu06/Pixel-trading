// 🔁 v227 반복 검사 5회차: 진짜 서버 쪽(LeaseCtl · Mirror · lib.handle) + 진짜 앱 쪽(lease.js · sync.js · srvhost.js · bithumb.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './v227world.mjs';

const SELL = { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '2' };
const P1 = { id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 };
const tryOrd = async (api, body) => { try { await api._do('POST', '/v1/orders', { body }); return 'sent'; } catch (e) { return `${e.kind}:${e.fence || ''}`; } };
const flush = async n => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

test('🔁 반복5 #1: 서버가 넘겨받은 뒤 깨어날 때 GET /lease 가 한 번 실패 → 확인 못 한 주인(unconf)에 갇히지 않고 다시 받음 (T3 · 서버 앱이 죽었으면 T3-dead)', async () => {
  for (const appDown of [false, true]) {
    const W = world();
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const ph = W.mkPhone();
      ph.S.save('state', { positions: [P1], orderIntents: [] });
      await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
      await ph.lease.pushAll(true);
      ph.hidden = true; ph.lease.sleep(); await W.run(120e3);
      assert.equal(W.ctl.lease.holder, 'server');
      ph.hidden = false;
      const real = W.fetch; let fail = 1;
      W.fetch = async (u, i) => { if (/\/srv\/lease\?/.test(u) && fail-- > 0) throw new Error('timeout'); return real(u, i); };
      await ph.lease.wake();
      assert.equal(ph.lease.L.unconf, true, '재현 조건: 확인 못 한 주인');
      if (appDown) W.appUp = false;
      for (let k = 0; k < 12; k++) { await ph.lease.beat(); await W.run(10e3); await flush(3); }
      const whys = W.ctl.lease.grants.map(g => g.why);
      assert.equal(W.ctl.lease.holder, 'phone', JSON.stringify(whys));
      assert.ok(whys.at(-1).startsWith('T3'), JSON.stringify(whys));
      assert.equal(ph.lease.L.me && ph.lease.L.imported, true);
      assert.equal(ph.lease.L.unconf, false);
      assert.equal(await tryOrd(ph.api, SELL), 'sent');
    } finally { W.done(); }
  }
});

test('🔁 반복5 #3: 처음 받은 뒤 큰 일지 때문에 첫 기록을 다 못 보내고 잠듦 → 잠들 때 보유(state)만이라도 보내 서버가 넘겨받음 · 그것도 못 가면 빈 손으로 넘겨받지 않고 알림', async () => {
  for (const beacon of [true, false]) {
    const W = world();
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const A = W.mkPhone();
      A.S.save('state', { positions: [P1], orderIntents: [] });
      A.S.save('journal', Array.from({ length: 400 }, (_, i) => ({ id: 't' + i, market: 'KRW-X', note: 'x'.repeat(200), pnl: 1 })));
      await A.lease.checkFence();
      const real = W.fetch; let block = false;
      W.fetch = async (u, i = {}) => { if (block && /sync\/push/.test(u) && !(beacon && i.keepalive)) throw new Error('net (suspended)'); return real(u, i); };
      block = true;
      assert.equal(await A.lease.request(), true);
      assert.equal(W.ctl.lease.holder, 'phone');
      await A.lease.beat();
      assert.equal(W.mirror.info('state'), null, '재현 조건: 거울에 보유 기록 없음');
      A.hidden = true; A.lease.sleep(); await flush(20);
      await W.run(5 * 60e3);
      if (beacon) {
        assert.ok(W.mirror.info('state'), '잠들 때 보유 기록이 감');
        assert.equal(W.ctl.lease.holder, 'server', JSON.stringify(W.ctl.lease.grants.map(g => g.why)));
        assert.deepEqual(W.srv.eng.st.positions.map(p => p.id), ['P1'], '서버 앱이 보유를 앎');
      } else {
        assert.equal(W.ctl.lease.holder, 'phone', '빈 손으로 넘겨받지 않음');
        assert.ok(W.alerts.some(a => /보유 기록을 서버에 다 보내기 전에/.test(a)), JSON.stringify(W.alerts));
      }
    } finally { W.done(); }
  }
});

test('🔁 반복5 #4: 다른 기기가 ⚙ 에서 더 나중에 서버 정책을 바꿈 → 주인 폰도 그 정책을 따르고 알림 (이 폰은 이어 매매인 줄 아는데 서버는 끔인 채로 잠들지 않게)', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone({ srvMode: 'handoff' });
    A.cfg.srvPolAt = 5;
    A.S.save('state', { positions: [P1], orderIntents: [] });
    await A.lease.checkFence(); assert.equal(await A.lease.request(), true);
    await A.lease.beat();
    assert.equal(W.ctl.lease.policy, 'handoff');
    const B = W.mkPhone({ srvMode: 'off' }); B.cfg.srvPolAt = 10;
    await B.lease.checkFence(); await B.lease.beat();
    assert.equal(W.ctl.lease.policy, 'off');
    await A.lease.beat();
    assert.equal(A.cfg.srvMode, 'off'); assert.equal(A.cfg.srvPolAt, 10);
    assert.equal(A.said.filter(t => /다른 기기에서 서버 정책을 '끔'/.test(t)).length, 1, JSON.stringify(A.said));
    await A.lease.beat(); await A.lease.beat();
    assert.equal(A.said.filter(t => /다른 기기에서 서버 정책/.test(t)).length, 1, '한 번만');
    assert.equal(W.ctl.lease.policy, 'off', 'A 가 되돌리지 않음');
    // 반대로 A 가 다시 이어 매매로 바꾸면 (더 나중) 서버도 따름
    A.cfg.srvMode = 'handoff'; A.cfg.srvPolAt = 20; await A.lease.beat();
    assert.equal(W.ctl.lease.policy, 'handoff');
    await B.lease.beat(); assert.equal(B.cfg.srvMode, 'handoff');
  } finally { W.done(); }
});
