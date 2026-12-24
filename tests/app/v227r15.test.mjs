// 🔁 v227 반복 검사 15회차 (앱 쪽 · 진짜 서버 쪽과 함께):
//  (1) 부여(번호 3) 뒤 받아 넣기 전에 앱이 꺼짐 → 서버 프로그램 꺼진 동안 옛 번호(1)로 주인 그대로 → 돌아오면 조용히 번호만 바꾸지 않고 다시 받아 넣음 (서버가 산 코인 QQ 의 손절)
//  (2) 이 폰이 주인 · 서버 모드 off · 실전 보유 → 한 번 알림 + 표시 '📱 폰 · ☁️off' (서버를 끄고 다시 켠 뒤 되돌리기를 잊으면 화면을 끈 동안 아무도 손절을 안 봄)
import test from 'node:test';
import assert from 'node:assert/strict';
const { world, RELAY } = await import('./v227world.mjs');
const { makeLease, LMSG } = await import('../../app/js/lease.js');
const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

test('🔁 15: 받아 넣기 전 앱 꺼짐 + 서버 프로그램 꺼짐 → 옛 번호로 주인 → 돌아오면 새 번호를 받아 넣음 (서버가 산 코인을 앎 · 옛 번호로 받아 넣음 표시 안 함)', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone({ srvMode: 'handoff' });
    A.S.save('state', { positions: [{ id: 'PP', market: 'KRW-P', name: 'P', qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live', openedAt: 1 }], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    await A.lease.pushAll(true);
    const e1 = W.ctl.lease.epoch;
    A.hidden = true; A.lease.sleep(); await flush(10);
    for (let i = 0; i < 30 && W.ctl.lease.holder !== 'server'; i++) { await W.run(1000); await flush(5); }
    assert.equal(W.ctl.lease.holder, 'server');
    const st = W.srv.S.load('state', {}); st.positions = [{ id: 'QQ', market: 'KRW-Q', name: 'Q', qty: 5, entry: 10, cost: 50, stop: 9, target: 12, mode: 'live', openedAt: 2 }];
    W.srv.S.save('state', st); W.srv.eng.st = st;
    await W.run(8000); await flush(10);
    assert.deepEqual(W.mirror.getJSON('state')?.positions?.map(p => p.id), ['QQ']);
    // 폰이 다시 달라고 함 → 받음 · 받아 넣기 전에 앱이 꺼짐 (ME_KEY 는 번호 1 그대로)
    A.lease.stop();
    const dev = A.lease.dev;
    const rq = async () => (await W.fetch(RELAY + '/srv/lease/request', { method: 'POST', headers: { 'x-relay-key': 'rk', 'content-type': 'application/json' }, body: JSON.stringify({ dev, rev: 0, epoch: e1 }) })).json();
    await rq();
    for (let i = 0; i < 40 && !(W.ctl.lease.holder === 'phone' && W.ctl.lease.dev === dev); i++) { await W.run(1000); await flush(5); await rq(); }
    const e3 = W.ctl.lease.epoch; assert.ok(e3 > e1 + 1);
    // 서버 프로그램 꺼짐 (Caddy 502) · 앱을 새로 켬
    let down = true;
    const f = async (u, i) => { const p = new URL(u).pathname; if (down && p.startsWith('/srv/')) return { ok: false, status: 502, json: async () => { throw new Error('x'); }, text: async () => 'srv down' }; return W.fetch(u, i); };
    const imported = [];
    const C = makeLease({ side: 'phone', S: A.S, ls: A.S.ls, cfg: () => A.cfg, sync: A.sync, fetchImpl: f, now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => A.run, onImported: a => imported.push(a), confirm: () => true, say: () => {} });
    await C.checkFence(); await C.beat(); await flush(5);
    assert.equal(C.L.epoch, e1); assert.equal(C.L.imported, true, '서버 프로그램 꺼짐 · 옛 번호로 주인 그대로 (14회차)');
    // 돌아옴
    down = false;
    await C.beat();
    assert.notEqual(W.ctl.readyEp, e3, '옛 번호의 ready 로 받아 넣음 표시를 하지 않음');
    await flush(20);
    assert.equal(imported.length, 1, '다시 받아 넣음'); assert.ok(Array.isArray(imported[0].fenceIntents));
    assert.equal(C.L.epoch, e3); assert.equal(C.L.imported, true);
    assert.deepEqual(A.S.load('state', {}).positions.map(p => p.id), ['QQ'], '서버가 산 코인을 받아 손절을 봄 · 이미 판 PP 는 없음');
    assert.equal(JSON.parse(A.S.ls.getItem('pt.leaseMe')).epoch, e3);
    await C.beat(); await flush(5);
    assert.equal(W.ctl.readyEp, e3);
    C.stop();
  } finally { W.done(); }
});

test('🔁 15: 주인 · 서버 모드 off · 실전 보유 → 한 번만 알림 + 표시 📱 폰 · ☁️off (모의·보유 없음·이어 매매면 안 함)', async () => {
  for (const [mode, work, pol, want] of [['live', true, 'off', true], ['dry', true, 'off', false], ['live', false, 'off', false], ['live', true, 'handoff', false]]) {
    const W = world();
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const A = W.mkPhone({ srvMode: pol }); A.cfg.mode = mode;
      const said = [];
      const C = makeLease({ side: 'phone', S: A.S, ls: A.S.ls, cfg: () => A.cfg, sync: A.sync, fetchImpl: (u, i) => W.fetch(u, i), now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => A.run, hasWork: () => work, onImported: () => {}, confirm: () => true, say: t => said.push(t) });
      await C.checkFence();
      assert.equal(await C.request(), true);
      await C.beat(); await flush(5); await C.beat(); await flush(5);
      const n = said.filter(t => t === LMSG.OFF_POL).length;
      assert.equal(n, want ? 1 : 0, `${mode} ${work} ${pol}: ${JSON.stringify(said)}`);
      assert.equal(C.view().badge, want ? '📱 폰 · ☁️off' : '📱 폰', `${mode} ${work} ${pol}`);
      C.stop();
    } finally { W.done(); }
  }
});
