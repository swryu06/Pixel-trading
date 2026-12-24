// 🔁 v227 반복 검사 3회차: 진짜 서버 쪽(LeaseCtl · Mirror · lib.handle) + 진짜 앱 쪽(lease.js · sync.js · srvhost.js · bithumb.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { world } from './v227world.mjs';

const SELL = { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '2' };
const P1 = { id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 };
const tryOrd = async (api, body) => { try { await api._do('POST', '/v1/orders', { body }); return 'sent'; } catch (e) { return `${e.kind}:${e.fence || ''}`; } };
const asks = W => W.bithumb.posts.filter(p => p.side === 'ask').length;

test('🔁 반복3 #1: 서버가 넘겨받는 중(taking · 펜스 기록 받기 전)엔 서버 앱이 주문 못 함 → 죽은 폰이 이미 판 보유를 두 번 팔지 않음', async () => {
  const W = world();
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [P1], orderIntents: [], day: { trades: 1 } });
    await ph.lease.checkFence();
    assert.equal(await ph.lease.request(), true);
    await ph.lease.pushAll(true);
    W.clk.t += 2000;
    assert.equal(await tryOrd(ph.api, SELL), 'sent'); // 폰이 손절 매도 (체결) → 기록을 보내기 전에 죽음
    assert.equal(asks(W), 1);
    const app = W.ctl.app, realLease = app.lease, realTake = app.takeover, seen = [];
    app.lease = async a => { const r = await realLease(a); if (a.me) seen.push({ phase: a.phase, can: W.srv.lease.canOrder(), hold: W.srv.S.hold, took: W.srv.eng.took.length, res: await tryOrd(W.srv.bith, SELL) }); return r; };
    app.takeover = async a => { const r = await realTake(a); seen.push({ after: true, can: W.srv.lease.canOrder(), hold: W.srv.S.hold, phase: W.srv.lease.L.phase }); return r; };
    for (let s = 0; s < 80 && W.ctl.lease.holder !== 'server'; s++) { W.clk.t += 1000; await W.ctl.tick(); }
    assert.equal(W.ctl.lease.holder, 'server');
    assert.equal(seen[0].phase, 'taking');
    assert.equal(seen[0].can, false, 'taking 동안 주문 못 함');
    assert.ok(seen[0].hold, '보기만 (leaseHold)');
    assert.match(seen[0].res, /fenced:local/);
    assert.equal(seen[0].took, 0);
    const aft = seen.find(x => x.after);
    assert.equal(aft.can, true, 'takeover(펜스 기록) 뒤에는 매매'); assert.equal(aft.hold, ''); assert.equal(aft.phase, 'held');
    assert.equal(asks(W), 1, '빗썸 매도는 한 번만');
    assert.equal(W.srv.eng.took.at(-1).fenceIntents.length, 1, '폰의 매도가 펜스 기록으로 감');
    assert.ok(W.srv.eng.st.orderIntents.length >= 1, '펜스 기록 → 주문 의도 (저장도 막히지 않음)');
    assert.ok(W.srv.S.load('state', {}).orderIntents.length >= 1);
    // 넘겨받은 뒤 runner 의 다시 알림 점검이 서버 앱을 '놓음' 으로 보지 않음
    assert.equal(W.srv.api.status().lease.canOrder, true);
  } finally { W.done(); }
});

test('🔁 반복3 #1: takeover 가 실패하면 서버 앱은 taking 그대로 (주문 못 함) · 다시 시도에서 held', async () => {
  const W = world();
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const eng = W.srv.eng, t0 = eng.takeover.bind(eng);
    let fail = true;
    eng.takeover = a => { if (fail) throw new Error('boom'); return t0(a); };
    W.srv.lease.serverLease({ on: true, holder: 'server', epoch: 5, me: true, phase: 'taking' });
    assert.equal(W.srv.lease.canOrder(), false);
    const r = W.srv.api.takeover({ epoch: 5, scope: 'full', run: null, fenceIntents: [] });
    assert.equal(r.ok, false);
    assert.equal(W.srv.lease.L.phase, 'taking'); assert.equal(W.srv.lease.canOrder(), false);
    fail = false;
    assert.equal(W.srv.api.takeover({ epoch: 5, scope: 'full', run: null, fenceIntents: [] }).ok, true);
    assert.equal(W.srv.lease.canOrder(), true);
  } finally { W.done(); }
});

test('🔁 반복3 #2: 보기만 + 서버에 빗썸 키 없음 → 폰이 놓지 않음 (서버가 거절) · 아무도 안 가졌으면 보기만이어도 폰이 받음', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const ph = W.mkPhone({ srvMode: 'view' });
    ph.S.save('settings', { mode: 'live' });
    ph.S.save('state', { positions: [P1], orderIntents: [], day: { trades: 1 } });
    W.ctl.d.hasKeys = () => false;
    W.ctl.persist({ ...W.ctl.lease, policy: 'view', polAt: 1 });
    await ph.lease.checkFence(); // 펜스 켜짐 → beat
    await ph.lease.beat(); // holder none → maybeRequest (보기만보다 먼저 · 근무 켜짐)
    for (let i = 0; i < 200 && !ph.lease.canOrder(); i++) await new Promise(r => setTimeout(r, 2));
    assert.equal(W.ctl.lease.holder, 'phone', '보기만이어도 서버가 못 맡으면 폰에게 (T1)');
    assert.ok(ph.lease.canOrder());
    await ph.lease.pushAll(true);
    // 보기만 → coopRelease → 서버가 '놓지 마' (키 없음) → 폰이 계속 매매
    for (let s = 0; s < 300; s++) { W.clk.t += 1000; await W.ctl.tick(); if (s % 10 === 0) await ph.lease.beat().catch(() => {}); for (let i = 0; i < 3; i++) await new Promise(r => setTimeout(r, 0)); }
    assert.equal(W.ctl.lease.holder, 'phone');
    assert.ok(ph.lease.canOrder(), '폰이 손절을 계속 봄');
    assert.equal(await tryOrd(ph.api, SELL), 'sent');
    // 키가 생기면 놓고 서버가 받음
    W.ctl.d.hasKeys = () => true;
    for (let s = 0; s < 120 && W.ctl.lease.holder !== 'server'; s++) { W.clk.t += 1000; await W.ctl.tick(); if (s % 10 === 0) await ph.lease.beat().catch(() => {}); for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0)); }
    assert.equal(W.ctl.lease.holder, 'server', '키가 생기면 보기만대로 서버가 매매');
    assert.equal(ph.lease.canOrder(), false);
  } finally { W.done(); }
});

test('🔁 반복3 #2: 서버 release() · request() — 보기만인데 서버가 못 맡으면(키 없음·앱 안 켜짐) 놓기 거절 · 주인 없으면 폰에게', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const D = 'a'.repeat(16);
    W.ctl.persist({ ...W.ctl.lease, policy: 'view', polAt: 1 });
    W.mirror.push({ items: [] }, { owner: 'server', epoch: 0 });
    W.ctl.d.hasKeys = () => true;
    let r = await W.ctl.request({ dev: D });
    assert.equal(r.json.state, 'view', '서버가 맡을 수 있으면 보기만 그대로');
    W.appUp = false;
    r = await W.ctl.request({ dev: D });
    assert.equal(r.json.state, 'granted', '서버 앱이 안 켜짐 → 폰에게');
    W.appUp = true;
    r = await W.ctl.release({ dev: D, epoch: W.ctl.lease.epoch, rev: 0, coop: 'view' });
    assert.equal(r.json.released, true, '서버가 맡을 수 있으면 놓음');
    // 키 없음 (실전)
    W.ctl.d.hasKeys = () => false;
    const ph = W.mkPhone(); ph.S.save('settings', { mode: 'live' });
    W.ctl.persist({ ...W.ctl.lease, policy: 'handoff', polAt: 1 });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true); await ph.lease.pushAll(true);
    W.ctl.persist({ ...W.ctl.lease, policy: 'view', polAt: 2 });
    r = await W.ctl.release({ dev: ph.lease.dev, epoch: W.ctl.lease.epoch, rev: 99, coop: 'view' });
    assert.equal(r.json.released, false); assert.match(r.json.msg, /키가 없어/);
    assert.equal(W.ctl.lease.holder, 'phone');
  } finally { W.done(); }
});

test('🔁 반복3 #3: T4 — 넘겨받으려던 폰(B)이 받기 전에 잠듦 → 부탁을 거둠 · A 가 계속 매매 (늦게 온 놓기도 거절)', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const A = W.mkPhone(), B = W.mkPhone();
    A.S.save('state', { positions: [P1], orderIntents: [], day: { trades: 1 } });
    await A.lease.checkFence(); assert.equal(await A.lease.request(), true);
    await B.lease.checkFence();
    A.idle = false; // 주문 중이라 넘겨주기가 늦음
    const pB = B.lease.request();
    for (let i = 0; i < 5; i++) { await A.lease.beat(); await new Promise(r => setTimeout(r, 5)); }
    assert.equal(W.ctl.lease.phase, 'draining');
    B.hidden = true;
    assert.equal(await pB, false);
    for (let i = 0; i < 10; i++) await new Promise(r => setTimeout(r, 2));
    assert.equal(W.ctl.lease.phase, 'held', 'B 가 잠듦 → 넘겨주기 부탁 거둠'); assert.equal(W.ctl.lease.drainFor, null);
    A.idle = true;
    await A.lease.beat();
    for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 2));
    assert.equal(W.ctl.lease.holder, 'phone'); assert.equal(W.ctl.lease.dev, A.lease.dev, 'A 가 그대로');
    assert.ok(A.lease.canOrder(), 'A 가 손절을 봄');
    // 경합: A 가 이미 얼려서 놓기를 보냈는데 그사이 부탁이 거둬짐 → 서버가 놓기 거절
    const r = await W.ctl.release({ dev: A.lease.dev, epoch: W.ctl.lease.epoch, rev: 99, coop: 'phone' });
    assert.equal(r.json.released, false); assert.equal(W.ctl.lease.holder, 'phone'); assert.equal(W.ctl.lease.dev, A.lease.dev);
    // 예전 폰(coop 없음)의 놓기(T5)는 그대로
    const r2 = await W.ctl.release({ dev: A.lease.dev, epoch: W.ctl.lease.epoch, rev: 99 });
    assert.equal(r2.json.released, true);
  } finally { W.done(); }
});

for (const mode of ['wake-first', 'beat-first']) test(`🔁 반복3 #4: 주인 폰이 잠든 사이 펜스를 끔 → 깨어나도 그 폰이 계속 매매 (${mode})`, async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [P1], orderIntents: [], day: { trades: 1 } });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
    ph.hidden = true;
    rmSync(path.join(W.root, 'fence-on')); // sudo pt-fence off
    await W.run(3000);
    assert.equal(W.srv.lease.canOrder(), false, '서버 앱은 보기만 (폰이 주인이었음)');
    ph.hidden = false;
    if (mode === 'wake-first') await ph.lease.wake(); else { await ph.lease.beat(); await ph.lease.checkFence(); }
    assert.equal(ph.lease.L.offHold, false);
    assert.ok(ph.lease.canOrder(), '폰이 손절을 봄');
    assert.equal(await tryOrd(ph.api, SELL), 'sent');
  } finally { W.done(); }
});

test('🔁 반복3 #4: 깨어나는 중 서버 답 없이 펜스 꺼짐을 봄 → 일단 보기만 · 서버 임대가 이 폰이면 풀림 · 다른 쪽이면 그대로', async () => {
  for (const other of [false, true]) {
    const W = world({ status: true });
    try {
      W.clk.t += 70e3;
      await W.ctl.pageOpened();
      const ph = W.mkPhone();
      ph.S.save('state', { positions: [P1], orderIntents: [], day: { trades: 1 } });
      await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
      if (other) { W.ctl.persist({ ...W.ctl.lease, holder: 'server', dev: 'srv', epoch: W.ctl.lease.epoch + 1 }); }
      rmSync(path.join(W.root, 'fence-on'));
      ph.lease.L.wake = true; ph.lease.L.imported = false; // wake() 가 GET /lease 를 기다리는 중
      await ph.lease.checkFence();
      assert.equal(ph.lease.L.on, false);
      for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 2));
      ph.lease.L.wake = false;
      if (other) { assert.equal(ph.lease.L.offHold, true, '서버가 주인이 됨 → 폰은 보기만'); assert.equal(ph.lease.canOrder(), false); }
      else { assert.equal(ph.lease.L.offHold, false, '서버 임대가 이 폰 → 풀림'); assert.ok(ph.lease.canOrder()); }
    } finally { W.done(); }
  }
});

test('🔁 반복3 #7: 서버에 텔레그램이 없으면 GET /lease · hb 답에 tg:false (참/거짓만) → 폰이 정책과 상관없이 한 번 알림', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    W.ctl.d.tg = () => false;
    const said = [];
    const { makeLease } = await import('../../app/js/lease.js');
    const ph = W.mkPhone();
    ph.lease.stop();
    ph.lease = makeLease({ side: 'phone', S: ph.S, ls: ph.S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'handoff', srvScope: 'full', mode: 'live' }), sync: ph.sync, fetchImpl: (u, i) => W.fetch(u, i), now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => ph.run, say: t => said.push(t), confirm: () => true });
    await ph.lease.checkFence(); await ph.lease.beat(); await ph.lease.beat();
    assert.equal(ph.lease.view().tg, false);
    assert.equal(said.filter(t => /텔레그램이 없어요/.test(t)).length, 1, '한 번만');
    const g = W.ctl.getLease(ph.lease.dev); assert.equal(g.tg, false);
    W.ctl.d.tg = () => true;
    assert.equal(W.ctl.getLease(ph.lease.dev).tg, true);
    assert.equal(W.ctl.hb({ dev: ph.lease.dev }).json.tg, true);
    delete W.ctl.d.tg;
    assert.equal('tg' in W.ctl.getLease(ph.lease.dev), false, '모르면 안 넣음');
    const run = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
    assert.match(run, /hasKeys: \(\) => hasKeys, tg: \(\) => !!tg/, 'runner 가 참/거짓만 넘김');
  } finally { W.done(); }
});

test('🔁 반복3 #8: 백업 불러오기 — 서버 확인 중(lease.on null)이면 먼저 확인하고 그래도 모르면 막음', () => {
  const m = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  const a = m.indexOf('async function loadBackup(file) {'), b = m.indexOf('S.bigRO()', a);
  const head = m.slice(a, b);
  assert.match(head, /lease\.on === null\) \{ try \{ await lease\.checkFence\(\)/);
  assert.match(head, /lease\.on === null\) \{ bkMsg\('☁️ 서버 확인 중이에요/);
  assert.match(head, /lease\.on !== false && !lease\.holding/);
});
