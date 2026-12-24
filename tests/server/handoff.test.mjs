// 🔁 v227 고장 넣기 시험 (서버 쪽): 가짜 빗썸 + 가짜 전달 서버(펜스·runner 꺼짐) + 진짜 LeaseCtl/Mirror/lib.handle + 가짜 앱(폰·서버)
//  T1 폰이 주문 중에 죽음 · T2 연결 끊김 · T3 넘겨주는 중 서버 다시 켜짐 · T4 동시에 사기 · T5 넘겨주는 중 손절
//  T6 늦게 깬 폰 · T9 잠든다 · T10 새 폰 · T11 펜스 꺼짐 · T12 키 · T13 drain 은 kill 을 안 건드림 · T6' /cmd start
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { makeWorld, PH_A, PH_B, KEYS, TOKEN } from './harness.mjs';
import * as L from '../../server/lib.mjs';

const S0 = { positions: [], orderIntents: [] };
// 가짜 서버 앱의 맞추기: 넘겨받은 상태의 주문 의도 + 펜스 기록 → 빗썸 주문 목록으로 (대기 → 취소 · 체결 → 보유 한 번)
function reconcileOnTakeover(w, app) {
  app.onTakeover = async ({ fenceIntents }) => {
    const st = app.read('state') || { ...S0 };
    const intents = [...(st.orderIntents || [])];
    for (const f of fenceIntents || []) if (f.ord?.s && !f.ord.x && !intents.some(i => i.market === f.ord.m && i.side === f.ord.s)) intents.push({ id: 'f' + f.at, market: f.ord.m, side: f.ord.s, sess: 'fence' });
    for (const it of intents) {
      const o = [...w.bithumb.orders.values()].find(x => x.market === it.market && x.side === it.side);
      if (!o) continue;
      if (o.state === 'wait') await app.cancel(o.uuid);
      else if (o.state === 'done' && it.side === 'bid' && !st.positions.some(p => p.market === it.market)) st.positions.push({ market: it.market, qty: +o.volume || 1, id: 'p-' + o.uuid });
    }
    st.orderIntents = [];
    app.write('state', st);
  };
}
async function grantPhone(w, ph) { await ph.hb(); const r = await ph.request(); assert.equal(r.state, 'granted'); return r; }
// 폰이 10초마다 소식 · ms 동안
async function live(w, phones, ms) { for (let t = 0; t < ms; t += 10e3) { for (const p of phones) await p.hb(); await w.run(10e3); } }

test('T1 폰이 지정가 매수 중에 죽음 → 60초 뒤 서버가 넘겨받음 · 대기 주문 취소 · 두 번 안 삼 · 깬 폰은 막힘', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone();
    reconcileOnTakeover(w, w.srv);
    await grantPhone(w, ph);
    assert.deepEqual(w.markerList(), [`phone-1-${PH_A}`]);
    ph.write('state', S0); ph.write('run', { run: true, auto: true, kill: false, at: 1 }); ph.write('settings', { mode: 'live', ...KEYS });
    assert.equal((await ph.pushAll()).done, true);
    await live(w, [ph], 20e3);
    const o = await ph.order('KRW-XRP', 'bid', { type: 'limit', price: 1000, volume: 5 });
    assert.ok(o.ok);
    ph.write('state', { positions: [], orderIntents: [{ id: 'i1', market: 'KRW-XRP', side: 'bid', uuid: o.uuid }] });
    await ph.pushAll();
    // 폰이 죽음 (소식 없음)
    await w.run(50e3);
    assert.equal(w.ctl.lease.holder, 'phone', '60초 전엔 안 넘겨받음');
    await w.run(15e3);
    assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.epoch, 2); assert.equal(w.ctl.lease.phase, 'held');
    assert.deepEqual(w.markerList(), ['server-2-srv'], '폰 표시 파일 지움');
    assert.equal(w.srv.takeovers.length, 1);
    const t = w.srv.takeovers[0];
    assert.equal(t.epoch, 2); assert.equal(t.scope, 'full'); assert.deepEqual(t.run, { run: true, auto: true, kill: false, at: 1 });
    assert.deepEqual(t.fenceIntents.map(x => [x.ord.m, x.ord.s, x.e]), [['KRW-XRP', 'bid', 1]]);
    assert.ok(w.srv.leaseCalls.some(a => a.me && a.epoch === 2), '앱에 임대 알림 (takeover 전)');
    assert.equal(w.bithumb.deletes.length, 1, '대기 주문 취소 (서버가 가진 쪽이라 통과)');
    assert.equal(w.bithumb.posts.length, 1, '두 번 안 삼');
    assert.equal(w.srv.read('settings').bithumbKey, undefined, '거울을 거친 설정엔 키 없음');
    // 깬 폰: 매수 → 409 → 안 샀음 · 횟수 돌려놓음 · push 도 409
    const before = ph.counters.trades;
    const r = await ph.order('KRW-BTC', 'bid');
    assert.deepEqual(r, { nofill: true, why: 'pt_fenced' }); assert.equal(ph.counters.trades, before);
    assert.equal(w.bithumb.posts.length, 1);
    ph.write('state', { positions: [{ market: 'KRW-OLD' }] });
    ph.L.me = true; ph.imported = true;
    const p = await ph.pushAll(); assert.equal(p.code, 409); assert.equal(p.json.error, 'stale');
    assert.deepEqual(w.mirror.getJSON('state').positions, [], '서버 상태를 덮지 못함');
    assert.ok(w.alerts.length === 0, '고장 알림 없음');
  } finally { w.done(); }
});

test('T1b 폰이 주문 뒤 상태를 못 보내고 죽음 → 펜스 기록에서 주문을 찾아 맞춤 (체결이면 보유 한 번)', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone();
    reconcileOnTakeover(w, w.srv);
    await grantPhone(w, ph);
    ph.write('state', S0); ph.write('run', { run: true, auto: false, kill: false, at: 1 }); await ph.pushAll();
    await live(w, [ph], 30e3);
    const o = await ph.order('KRW-SOL', 'bid', { type: 'limit', price: 100, volume: 2 });
    w.bithumb.fill(o.uuid);
    // 테스트 주문(x:1)은 기록돼도 의도로 안 만듦
    const ordX = { m: 'KRW-ETH', s: 'bid', t: 'price', p: 5000, v: null, ct: w.clk.now(), x: 1 };
    await w.relay(ph.name, { method: 'POST', path: '/v1/orders', headers: { ...ph.headers(ordX), 'x-pt-ord': Buffer.from(JSON.stringify(ordX)).toString('base64url') }, body: JSON.stringify({ market: 'KRW-ETH', side: 'bid', ord_type: 'price', price: 5000 }) });
    await w.run(70e3);
    assert.equal(w.ctl.lease.holder, 'server');
    const fi = w.srv.takeovers[0].fenceIntents;
    assert.deepEqual(fi.map(x => x.ord.m), ['KRW-SOL', 'KRW-ETH']);
    assert.equal(fi[1].ord.x, 1);
    const st = w.srv.read('state');
    assert.deepEqual(st.positions.map(p => p.market), ['KRW-SOL'], '보유는 한 번만');
    assert.equal(w.bithumb.bids.length, 2, '서버는 새로 사지 않음');
  } finally { w.done(); }
});

test('T2 연결 끊김: 폰 주문은 빗썸에 안 감 · 60초 뒤 서버 · 다시 연결되면 폰은 막히고 받기만 · 옛 push 409', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone();
    await grantPhone(w, ph);
    ph.write('state', { positions: [{ market: 'KRW-XRP' }] }); await ph.pushAll();
    await live(w, [ph], 30e3);
    w.cut.add(ph.name);
    assert.deepEqual(await ph.order('KRW-XRP', 'ask'), { nofill: true, why: 'net' });
    await assert.rejects(ph.hb());
    assert.equal(w.bithumb.posts.length, 0);
    await w.run(65e3);
    assert.equal(w.ctl.lease.holder, 'server');
    w.cut.delete(ph.name);
    const hb = await ph.hb();
    assert.equal(hb.me, false); assert.equal(hb.holder, 'server');
    assert.deepEqual(await ph.order('KRW-XRP', 'ask'), { nofill: true, why: 'local' }, '번호가 바뀐 걸 알면 보내지도 않음');
    ph.L.me = true; ph.imported = true; // 그래도 보낸다면 (모르는 상태)
    assert.deepEqual(await ph.order('KRW-XRP', 'ask'), { nofill: true, why: 'pt_fenced' });
    ph.write('state', { positions: [] }); ph.L.me = true;
    assert.equal((await ph.pushAll()).code, 409);
    assert.equal(w.bithumb.posts.length, 0);
    // 받기는 됨
    w.srv.write('state', { positions: [{ market: 'KRW-XRP' }], srv: 1 });
    await w.run(6e3);
    await ph.pullAll();
    assert.equal(ph.read('state').srv, 1);
  } finally { w.done(); }
});

test('T3 넘겨주는 중(draining) 서버가 다시 켜짐 → 번호는 계속 오름 · 서버가 그대로 가짐 · 폰은 한 번만 받음', async () => {
  const w = makeWorld();
  try {
    w.srv.write('state', S0);
    assert.equal(await w.ctl.takeover('test'), true);
    const seen = [w.ctl.lease.epoch];
    const ph = w.phone(); await ph.hb();
    w.srv.busyN = 1; // 손절 매도 중
    const r = await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 });
    assert.equal(r.json.state, 'draining'); assert.equal(w.ctl.lease.phase, 'draining');
    assert.deepEqual(w.srv.cmds, ['drain']);
    await w.run(3e3); assert.equal(w.ctl.lease.phase, 'draining', '주문 중이면 기다림');
    // 다시 켜짐
    w.boot();
    assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.phase, 'held'); assert.equal(w.ctl.lease.epoch, seen[0]);
    assert.deepEqual(w.markerList(), [`server-${seen[0]}-srv`]);
    assert.equal(await w.ctl.pageOpened(), 'take');
    seen.push(w.ctl.lease.epoch);
    assert.equal(w.srv.takeovers.length, 2, 'T7: 다시 넘겨받음');
    assert.equal((await ph.getLease()).me, false);
    w.srv.busyN = 0;
    const g = await ph.request();
    assert.equal(g.state, 'granted'); seen.push(w.ctl.lease.epoch);
    assert.deepEqual(seen, [1, 2, 3], '번호는 오르기만');
    assert.equal(w.ctl.lease.grants.filter(x => x.holder === 'phone').length, 1, '폰은 한 번만 받음');
    assert.deepEqual(w.markerList(), [`phone-3-${PH_A}`]);
    assert.equal(w.srv.L.me, false, '서버 앱은 보기만');
    // 얼린 뒤 다시 켜짐 (frozen 이 남은 경우)
    w.ctl.persist({ ...w.ctl.lease, phase: 'frozen' });
    w.boot();
    assert.equal(w.ctl.lease.phase, 'held'); assert.equal(w.ctl.lease.holder, 'phone'); assert.deepEqual(w.markerList(), [`phone-3-${PH_A}`]);
  } finally { w.done(); }
});

test('T3b 폰에게 준 것을 디스크에 쓴 뒤 답하기 전에 꺼짐 → 폰은 GET /lease 로 압니다 · T3c runner 꺼짐: 가진 폰만 통과', async () => {
  const w = makeWorld();
  try {
    w.srv.write('state', S0); await w.ctl.takeover('test');
    const ph = w.phone(); await ph.hb();
    await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 });
    // 얼리고 마지막 기록까지 하고 폰에게 준 뒤 꺼짐
    await w.ctl.serial(() => w.ctl.freezeAndGrant());
    const E = w.ctl.lease.epoch;
    w.boot();
    const g = await ph.getLease();
    assert.equal(g.me, true); assert.equal(g.epoch, E);
    ph.L = { on: true, holder: 'phone', epoch: E, me: true, phase: 'held' }; ph.imported = true;
    // runner 꺼짐 → 표시 파일로
    w.relayUp = false;
    assert.ok((await ph.order('KRW-BTC', 'ask', { volume: 1 })).ok, '가진 폰은 손절 나감');
    w.srv.L = { on: true, holder: 'server', epoch: E - 1, me: true, phase: 'held' }; w.srv.drainHold = false;
    assert.equal((await w.srv.order('KRW-BTC', 'bid')).why, 'pt_fenced', '나머지는 409');
    const other = w.phone(PH_B); other.L = { on: true, holder: 'phone', epoch: E, me: true, phase: 'held' }; other.imported = true;
    assert.equal((await other.order('KRW-BTC', 'bid')).why, 'pt_fenced', '다른 폰');
    assert.equal(w.bithumb.posts.length, 1);
  } finally { w.done(); }
});

test('T4 같은 순간에 폰(가진 쪽)과 서버(옛 번호)가 삼 → 빗썸엔 하나만 · 다른 쪽은 409 → 안 샀음 · 횟수 돌려놓음', async () => {
  const w = makeWorld();
  try {
    w.srv.write('state', S0); await w.ctl.takeover('test');
    const ph = w.phone(); await ph.hb();
    assert.equal((await ph.request()).state, 'granted');
    // 서버 페이지가 아직 자기가 가진 줄 앎 (좀비)
    w.srv.L = { on: true, holder: 'server', epoch: 1, me: true, phase: 'held' }; w.srv.drainHold = false;
    const [a, b] = await Promise.all([ph.order('KRW-BTC', 'bid'), w.srv.order('KRW-BTC', 'bid')]);
    assert.ok(a.ok); assert.deepEqual(b, { nofill: true, why: 'pt_fenced' });
    assert.equal(w.bithumb.posts.length, 1);
    assert.equal(w.srv.counters.trades, 0, '서버 횟수 돌려놓음');
    // 반대로 (폰이 옛 번호)
    const w2 = makeWorld();
    try {
      const p2 = w2.phone(); await grantPhone(w2, p2);
      await w2.run(61e3); await w2.run(10e3);
      w2.srv.write('state', S0);
      assert.equal(w2.ctl.lease.holder, 'phone', '할 일 없으면 안 넘겨받음');
      assert.equal(w2.srv.takeovers.length, 0);
      p2.write('run', { run: true }); p2.write('state', S0); await p2.hb(); await p2.pushAll();
      await w2.run(59e3);
      assert.equal(w2.ctl.lease.holder, 'phone');
      await w2.run(3e3);
      assert.equal(w2.ctl.lease.holder, 'server');
      const [x, y] = await Promise.all([p2.order('KRW-ETH', 'bid'), w2.srv.order('KRW-ETH', 'bid')]);
      assert.equal(x.why, 'pt_fenced'); assert.ok(y.ok); assert.equal(w2.bithumb.posts.length, 1);
    } finally { w2.done(); }
  } finally { w.done(); }
});

test('T5 넘겨주는 중 손절: 서버가 팖 (매수는 펜스가 막음) · 끝나야 폰에게 · 폰은 보유 없음 + 일지 줄을 받음 · 매도는 한 번', async () => {
  const w = makeWorld();
  try {
    w.srv.write('state', { positions: [{ market: 'KRW-XRP', qty: 3 }], orderIntents: [] }); w.srv.write('journal', []);
    await w.ctl.takeover('test');
    await w.run(6e3);
    const ph = w.phone(); await ph.hb(); await ph.pullAll();
    assert.equal(ph.read('state').positions.length, 1);
    assert.equal((await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: ph.importedRev })).json.state, 'draining');
    // 서버 앱이 매수하려 함 (앱이 drain 을 놓쳐도 펜스가 막음)
    w.srv.drainHold = false;
    assert.equal((await w.srv.order('KRW-BTC', 'bid')).why, 'pt_draining');
    w.srv.drainHold = true;
    // 손절 → 매도 (주문 중엔 넘겨주지 않음)
    w.srv.busyN = 1;
    const s = await w.srv.order('KRW-XRP', 'ask', { volume: 3 });
    assert.ok(s.ok);
    await w.run(3e3);
    assert.equal(w.ctl.lease.holder, 'server', '주문 중');
    w.srv.write('state', { positions: [], orderIntents: [] }); w.srv.write('journal', [{ market: 'KRW-XRP', pnl: -100, at: 5 }]);
    w.srv.busyN = 0;
    const g = await ph.request();
    assert.equal(g.state, 'granted');
    assert.deepEqual(ph.read('state').positions, []);
    assert.deepEqual(ph.read('journal'), [{ market: 'KRW-XRP', pnl: -100, at: 5 }]);
    assert.equal(w.bithumb.asks.length, 1); assert.equal(w.bithumb.bids.length, 0);
    // 폰도 같은 손절을 다시 하지 않음 (보유 없음)
    assert.equal(ph.read('state').positions.length, 0);
    // 얼린 뒤 서버 앱은 주문 못 함
    assert.equal((await w.srv.order('KRW-XRP', 'ask')).why, 'local');
  } finally { w.done(); }
});

test('T5b 3분 안에 안 끝나면 서버가 계속 · 폰은 1분 뒤 다시 · 마지막 기록이 안 되면 서버가 그대로 가짐', async () => {
  const w = makeWorld();
  try {
    w.srv.write('state', S0); await w.ctl.takeover('test');
    const ph = w.phone(); await ph.hb();
    w.srv.busyN = 1;
    await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 });
    await w.run(181e3, 5e3);
    assert.equal(w.ctl.lease.phase, 'held'); assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.epoch, 1);
    assert.equal(w.srv.cmds.at(-1), 'undrain');
    assert.equal((await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 })).json.state, 'denied');
    w.srv.busyN = 0;
    await w.run(61e3);
    // 마지막 기록 실패
    const take = w.srv.adapter().syncTake;
    w.ctl.app.syncTake = async () => { throw new Error('앱 응답 없음'); };
    assert.equal((await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 })).json.state, 'draining');
    await w.run(3e3);
    assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.phase, 'held'); assert.equal(w.ctl.lease.epoch, 1, '얼렸다 되돌림 (번호 그대로)');
    assert.deepEqual(w.markerList(), ['server-1-srv'], '표시 파일 다시');
    assert.ok(w.alerts.some(a => /넘겨주지 못했어요/.test(a)));
    w.ctl.app.syncTake = take;
  } finally { w.done(); }
});

test('T6 늦게 깬 폰: 서버가 넘겨받은 뒤 팔기/사기 → 409 · 보기로 · push 409 · 텔레그램 안 보냄 · 서버 상태 그대로', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone();
    await grantPhone(w, ph);
    ph.write('state', { positions: [{ market: 'KRW-DOGE', qty: 10 }], orderIntents: [] }); ph.write('run', { run: true }); await ph.pushAll();
    await live(w, [ph], 30e3);
    await w.run(65e3);
    assert.equal(w.ctl.lease.holder, 'server');
    w.srv.write('state', { positions: [], orderIntents: [], soldBy: 'server' });
    await w.run(6e3);
    assert.equal(w.mirror.getJSON('state').soldBy, 'server');
    // 깸 (아직 모름)
    assert.deepEqual(await ph.order('KRW-DOGE', 'ask', { volume: 10 }), { nofill: true, why: 'pt_fenced' });
    assert.equal(ph.L.me, false); assert.equal(ph.imported, false);
    ph.notify('매도'); assert.deepEqual(ph.tg, [], '가진 쪽이 아니면 텔레그램 안 보냄');
    ph.L.me = true; ph.write('state', { positions: [{ market: 'KRW-DOGE', qty: 10 }] });
    assert.equal((await ph.pushAll()).code, 409);
    assert.equal(w.mirror.getJSON('state').soldBy, 'server');
    assert.equal(w.bithumb.posts.length, 0);
    // 받아서 보면 서버 것
    ph.dirty.clear(); await ph.pullAll();
    assert.equal(ph.read('state').soldBy, 'server');
  } finally { w.done(); }
});

test('T9 잠든다: 바쁘면 60초 규칙 · 한가하면 15초 · 그 뒤 화면 켜짐 소식이나 주문이 있으면 취소', async () => {
  for (const v of ['idle', 'busy', 'visible', 'order']) {
    const w = makeWorld();
    try {
      const ph = w.phone();
      await grantPhone(w, ph);
      ph.write('run', { run: true }); ph.write('state', S0); await ph.pushAll();
      await live(w, [ph], 60e3);
      await ph.hb();
      await ph.sleep(v === 'busy' ? { idle: false, busy: true } : {});
      if (v === 'visible') { await w.run(5e3); await ph.hb({ visible: true }); }
      if (v === 'order') { await w.run(5e3); assert.ok((await ph.order('KRW-XRP', 'ask', { volume: 1 })).ok); }
      await w.run(v === 'idle' ? 14e3 : 9e3);
      assert.equal(w.ctl.lease.holder, 'phone', v + ' 15초 전');
      await w.run(2e3);
      assert.equal(w.ctl.lease.holder, v === 'idle' ? 'server' : 'phone', v + ' 15초');
      await w.run(55e3);
      assert.equal(w.ctl.lease.holder, 'server', v + ' 60초 규칙');
    } finally { w.done(); }
  }
  // 번호가 틀린 잠든다는 안 셈
  const w = makeWorld();
  try {
    const ph = w.phone(); await grantPhone(w, ph);
    ph.L.epoch = 99;
    assert.equal((await ph.sleep()).counted, false);
  } finally { w.done(); }
});

test('T10 새 폰: 지금 폰에게 넘겨 달라고 (hb 에 drain) → 놓으면 새 폰 · 지금 폰이 답이 없으면 60초 뒤 바로 · 옛 폰은 막힘', async () => {
  const w = makeWorld();
  try {
    const A = w.phone(PH_A), B = w.phone(PH_B);
    await grantPhone(w, A);
    A.write('state', { positions: [{ market: 'KRW-ADA' }] }); A.write('preds', [{ src: 'a', at: 1, market: 'M' }]); await A.pushAll();
    await B.hb(); await B.pullAll();
    assert.equal(B.read('state').positions.length, 1, '새 폰은 처음부터 다 받음');
    const r = await w.srvCall('POST', '/lease/request', { dev: PH_B, rev: B.importedRev });
    assert.equal(r.json.state, 'draining');
    assert.equal((await B.getLease()).drainFor, 'me');
    // 넘겨주는 중 A 는 매수 못 함 (매도는 됨)
    assert.equal((await A.order('KRW-BTC', 'bid')).why, 'pt_draining');
    assert.ok((await A.order('KRW-ADA', 'ask', { volume: 1 })).ok);
    const hb = await A.hb();
    assert.equal(hb.drain, true);
    A.write('state', { positions: [], last: 'A' });
    // 놓기 전에 마지막 기록 확인 (rev 가 모자라면 거절)
    assert.equal((await w.srvCall('POST', '/lease/release', { dev: PH_A, epoch: 1, rev: 0 })).json.released, false);
    const rel = await A.release();
    assert.equal(rel.released, true);
    assert.equal(w.ctl.lease.holder, 'phone'); assert.equal(w.ctl.lease.dev, PH_B); assert.equal(w.ctl.lease.epoch, 2);
    const g = await B.request();
    assert.equal(g.state, 'granted'); assert.equal(B.read('state').last, 'A');
    assert.equal((await A.order('KRW-BTC', 'bid')).why, 'pt_fenced');
    assert.equal((await w.srvCall('POST', '/lease/release', { dev: PH_A, epoch: 1, rev: 99 })).code, 409, '옛 폰은 못 놓음');
    // 답 없는 폰
    const C = w.phone('c0c0c0c0c0c0c0c0');
    await C.hb();
    assert.equal((await w.srvCall('POST', '/lease/request', { dev: C.dev, rev: 0 })).json.state, 'draining');
    await w.run(61e3);
    assert.equal(w.ctl.lease.dev, C.dev); assert.equal(w.ctl.lease.epoch, 3);
    assert.equal((await B.order('KRW-BTC', 'bid')).why, 'pt_fenced');
  } finally { w.done(); }
});

test('T11 펜스 꺼짐: 헤더 없어도 통과 · 넘겨받기 없음 · 임대 요청은 off · /cmd lease 는 v226 그대로', async () => {
  const w = makeWorld({ fenceOn: false });
  try {
    const r = await w.relay('x', { method: 'POST', path: '/v1/orders', headers: {}, body: JSON.stringify({ market: 'KRW-BTC', side: 'bid', ord_type: 'price', price: 5000 }) });
    assert.equal(r.status, 201);
    assert.equal((await w.srvCall('POST', '/lease/request', { dev: PH_A })).json.state, 'off');
    w.ctl.persist({ ...w.ctl.lease, holder: 'phone', dev: PH_A, epoch: 1 });
    await w.run(200e3, 10e3);
    assert.equal(w.ctl.lease.holder, 'phone'); assert.equal(w.srv.takeovers.length, 0);
    assert.equal((await w.srvCall('POST', '/cmd', { cmd: 'lease', on: true })).json.msg, 'legacy');
    // 펜스를 켜면 앱에 다시 알림
    assert.equal(await w.ctl.pageOpened(), 'off');
    assert.equal(w.srv.L.on, false); assert.equal(w.srv.L.me, false, '폰이 가진 쪽이었으면 서버는 보기만');
    const { writeFileSync } = await import('node:fs'); writeFileSync(w.flag, '');
    await w.tick(1e3);
    assert.equal(w.srv.L.on, true); assert.equal(w.srv.L.me, false);
    assert.equal((await w.srvCall('POST', '/cmd', { cmd: 'lease', on: true })).json.msg, '알겠어요', '켜짐이면 아무것도 안 함');
    assert.equal(w.cmdsSent.length, 0, 'pause 안 보냄');
  } finally { w.done(); }
});

test('T6 /cmd start·auto: 폰이 살아 있으면 거절 · 아무도 없거나 폰이 60초 조용하면 서버가 넘겨받고 명령 전달 · 끄기는 늘 됨', async () => {
  const w = makeWorld({ policy: 'off' });
  try {
    const ph = w.phone(); await grantPhone(w, ph);
    for (const body of [{ cmd: 'start' }, { cmd: 'auto', on: true }, { cmd: 'resume' }]) {
      const r = await w.srvCall('POST', '/cmd', body);
      assert.equal(r.json.ok, false); assert.match(r.json.msg, /폰이 실전 매매 중/);
    }
    assert.equal(w.cmdsSent.length, 0);
    assert.equal((await w.srvCall('POST', '/cmd', { cmd: 'stop' })).json.ok, true);
    await w.run(61e3);
    assert.equal(w.ctl.lease.holder, 'phone', 'off 정책: 폰을 시간으로 끊지 않음');
    const r = await w.srvCall('POST', '/cmd', { cmd: 'start' });
    assert.equal(r.json.ok, true); assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.epoch, 2);
    assert.deepEqual(w.cmdsSent.map(x => x[0]), ['stop', 'start']);
    const st = await w.srvCall('GET', '/status');
    assert.deepEqual({ h: st.json.lease.holder, e: st.json.lease.epoch, on: st.json.lease.on }, { h: 'server', e: 2, on: true });
    // view 정책: 폰은 못 받음
    w.ctl.persist({ ...w.ctl.lease, policy: 'view' });
    assert.equal((await w.srvCall('POST', '/lease/request', { dev: PH_A })).json.state, 'view');
  } finally { w.done(); }
});

test('T12·T13 키가 거울·기록·로그·상태에 안 남음 · /fence 에 Authorization·비밀번호 안 감 · drain 은 kill 을 안 건드림', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone(); await grantPhone(w, ph);
    ph.write('settings', { ...KEYS, relayIP: '3.3.3.3', srvMode: 'handoff', mode: 'live' }); ph.write('state', S0); ph.write('run', { run: true });
    await ph.pushAll();
    // 주문에 Authorization · X-Relay-Key 가 붙어 와도 기록엔 없음
    const ord = { m: 'KRW-BTC', s: 'bid', t: 'price', p: 5000, v: null, ct: 1 };
    const r = await L.handle({ method: 'GET', path: '/fence', headers: { ...ph.headers(ord), authorization: 'Bearer ' + KEYS.bithumbSecret, 'x-relay-key': KEYS.relayKey, 'x-pt-srv': TOKEN, 'x-pt-gate': 'fa', 'x-forwarded-method': 'POST', 'x-forwarded-uri': '/v1/orders' } }, { ctl: w.ctl, token: TOKEN });
    assert.equal(r.code, 200);
    await live(w, [ph], 30e3); await w.run(65e3);
    assert.equal(w.ctl.lease.holder, 'server');
    const st = await w.srvCall('GET', '/status');
    const pull = await w.srvCall('GET', '/sync/pull?since=0');
    const lease = await w.srvCall('GET', `/lease?dev=${PH_A}`);
    const blob = [readFileSync(w.journal, 'utf8'), w.logs.join('\n'), w.alerts.join('\n'), JSON.stringify(st.json), JSON.stringify(pull.json), JSON.stringify(lease.json), JSON.stringify(w.srv.takeovers), readFileSync(`${w.lib}/lease.json`, 'utf8')].join('\n');
    for (const v of Object.values(KEYS)) assert.ok(!blob.includes(v), '값 없음 ' + v.slice(0, 4));
    assert.ok(!blob.includes('Bearer') && !/authorization/i.test(readFileSync(w.journal, 'utf8')));
    assert.ok(!blob.includes(PH_A), '장치 번호 전체는 안 남김');
    assert.equal(w.mirror.getJSON('settings').mode, 'live'); assert.equal(w.mirror.getJSON('settings').relayIP, undefined);
    // drain: 앱에 drain 만 (pause·kill 아님)
    const ph2 = w.phone(PH_B); await ph2.hb();
    await w.srvCall('POST', '/lease/request', { dev: PH_B });
    assert.deepEqual(w.srv.cmds, ['drain']);
    assert.ok(!w.cmdsSent.some(x => x[0] === 'pause'));
  } finally { w.done(); }
});

test('동기화 길: 가진 폰만 push · 다른 번호의 e 는 409 · 덜 온 조각 · 서버가 가진 동안 5초마다 앱 → 거울 · 보는 동안 거울 → 앱', async () => {
  const w = makeWorld();
  try {
    const ph = w.phone(); await grantPhone(w, ph);
    const bad = await w.srvCall('POST', '/sync/push', { items: [{ k: 'state', e: 0, s: 1, kind: 'full', raw: '{}', h: 'x' }] }, { 'x-pt-owner': 'phone', 'x-pt-epoch': '1', 'x-pt-dev': PH_A });
    assert.equal(bad.code, 409, 'e 가 지금 번호가 아님');
    assert.equal((await w.srvCall('POST', '/sync/push', { items: [] }, { 'x-pt-owner': 'server', 'x-pt-epoch': '1', 'x-pt-dev': 'srv' })).code, 409);
    assert.equal((await w.srvCall('POST', '/sync/push', { items: [] }, { 'x-pt-owner': 'phone', 'x-pt-epoch': '1', 'x-pt-dev': PH_A, 'content-type': 'text/plain' })).code, 415);
    ph.write('preds', Array.from({ length: 3000 }, (_, i) => ({ src: 'a', at: i, market: 'M' + i, horizonH: 4, pad: 'x'.repeat(30) })));
    const p = await ph.pushAll(); assert.equal(p.done, true);
    // 보는 동안 (가진 쪽 아님) 서버 앱은 거울을 받음
    await w.run(31e3);
    assert.equal(w.srv.read('preds').length, 3000);
    // 줄 몇 개 → rows
    const a = ph.read('preds'); a[5].pad = 'y'; a.push({ src: 'a', at: 9e9, market: 'Z' }); ph.write('preds', a);
    const items = ph.makeItems(); assert.equal(items[0].kind, 'rows');
    ph.s -= 1;
    await ph.pushAll();
    await w.run(31e3);
    assert.equal(JSON.stringify(w.srv.read('preds')), JSON.stringify(a));
  } finally { w.done(); }
});

test('서버 앱이 60초 넘게 죽어 있으면(옛 앱 포함) 폰이 달라고 할 때 바로 줌 · 그 뒤 펜스 기록을 함께 · 그 전엔 기다림', async () => {
  const w = makeWorld();
  try {
    w.srv.write('state', S0); await w.ctl.takeover('test');
    await w.run(6e3);
    const ord = await w.srv.order('KRW-XRP', 'bid', { type: 'limit', price: 10, volume: 1 }); assert.ok(ord.ok);
    w.srv.pageOk = false; // 앱이 멈춤
    const ph = w.phone(); await ph.hb();
    await w.run(6e3);
    let r = (await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 })).json;
    assert.equal(r.state, 'denied', '아직 60초 안 됨');
    await w.run(60e3);
    r = (await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 })).json;
    assert.equal(r.state, 'granted'); assert.equal(w.ctl.lease.holder, 'phone'); assert.equal(w.ctl.lease.epoch, 2);
    assert.deepEqual(r.fenceIntents.map(x => [x.ord.m, x.ord.s, x.e]), [['KRW-XRP', 'bid', 1]]);
    assert.deepEqual((await ph.getLease()).fenceIntents.map(x => x.ord.m), ['KRW-XRP']);
    assert.ok(w.alerts.some(a => /답이 없어 폰에게/.test(a)));
    // 되살아난 서버 앱은 막힘
    w.srv.pageOk = true;
    assert.equal((await w.srv.order('KRW-BTC', 'bid')).why, 'pt_fenced');
  } finally { w.done(); }
});
