// 🔁 v227 반복 검사 11: 펜스를 껐다 켤 때 옛 거울로 넘겨받지 않음 · 켤 때 남은 옛 주인 번호를 믿지 않음
//  · 스냅샷 되살림(번호가 같아도) → 거울 세대를 바꾸고 두 쪽 보유를 합침 · 새로 깐 서버(펜스 꺼짐)에서 주인 폰의 손절 매도가 막히지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, writeFileSync, cpSync } from 'node:fs';
import path from 'node:path';
import { world } from './v227world.mjs';
import { makeLease, LMSG } from '../../app/js/lease.js';
import { makeSync, mergeState } from '../../app/js/sync.js';
import { LeaseCtl } from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };
const P = (id, m) => ({ id, market: m, name: m, qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live', openedAt: 1 });
const ids = S => (S.load('state', {}).positions || []).map(p => p.id).sort();

async function fenceOffTrade(W, { sleepSent }) {
  W.clk.t += 70e3; await W.ctl.pageOpened();
  const A = W.mkPhone();
  A.S.save('state', { positions: [], orderIntents: [] });
  await A.lease.checkFence();
  assert.equal(await A.lease.request(), true);
  await A.lease.pushAll(true);
  await W.run(2000);
  const flag = path.join(W.root, 'fence-on');
  rmSync(flag); // sudo pt-fence off (폰이 주인)
  await W.run(2000);
  await A.lease.checkFence();
  assert.equal(A.lease.canOrder(), true, '펜스 꺼짐: 주인 폰은 v226 처럼 매매');
  await A.api.buyMarketKRW('KRW-P', 50000);
  A.S.save('state', { positions: [P('PP', 'KRW-P')], orderIntents: [] });
  await A.lease.syncStep(); // 펜스 꺼짐에도 그 번호로 기록을 보냄
  if (sleepSent) { A.lease.sleep(); await flush(6); }
  A.hidden = true;
  writeFileSync(flag, ''); // 앱을 뒤로 보낸 채 sudo pt-fence on
  await W.run(75e3);
  return A;
}

test('r11 펜스 off→on (앱이 뒤에 있음): 폰이 잠들며 기록을 다 보냈으면 서버가 그 보유로 넘겨받고 · 폰이 돌아와도 보유를 잃지 않음', async () => {
  const W = world();
  try {
    const A = await fenceOffTrade(W, { sleepSent: true });
    assert.equal(W.ctl.lease.holder, 'server');
    assert.deepEqual(ids(W.srv.S), ['PP'], '넘겨받은 서버가 펜스 꺼진 동안 산 보유를 앎 (손절)');
    W.srv.S.save('state', { ...W.srv.S.load('state', {}), day: { trades: 0, t: 1 } });
    await W.run(6000);
    A.hidden = false;
    await A.lease.wake();
    for (let i = 0; i < 5 && !A.lease.holding; i++) { await A.lease.beat(); await flush(); }
    assert.deepEqual(ids(A.S), ['PP'], '폰이 다시 받아도 보유 그대로');
  } finally { W.done(); }
});

test('r11 펜스 off→on: 잠들 때 기록을 못 보냈으면(앱이 꺼짐) 서버가 옛 거울로 넘겨받지 않고 알림 · 폰이 돌아오면 그대로 이어 매매', async () => {
  const W = world();
  try {
    const A = await fenceOffTrade(W, { sleepSent: false });
    assert.equal(W.ctl.lease.holder, 'phone', '옛 거울로 넘겨받지 않음');
    assert.ok(W.alerts.some(a => a.includes('펜스가 꺼진 동안')), '대표님께 알림');
    // 다른 폰이 죽은 주인을 넘겨받으려 해도 옛 거울로 주지 않음
    const B = W.mkPhone();
    await B.lease.checkFence();
    assert.equal(await B.lease.request(), false);
    assert.equal(W.ctl.lease.holder, 'phone');
    A.hidden = false;
    await A.lease.wake(); await flush();
    for (let i = 0; i < 5 && !A.lease.holding; i++) { await A.lease.beat(); await flush(); }
    assert.equal(A.lease.holding, true);
    assert.deepEqual(ids(A.S), ['PP']);
    await A.lease.beat(); // '보유 기록이 거울과 같음' → 다시 넘겨받을 수 있음
    await A.lease.syncStep(); await A.lease.beat();
    assert.equal(W.ctl.offBlocks(), false);
  } finally { W.done(); }
});

test('r11 켤 때 남은 옛 주인 번호(ME_KEY)로 펜스 꺼짐을 매매하지 않음 · 서버가 이 폰이라고 하면 풂', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.save('state', { positions: [], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    A.lease.stop(); // 주인인 채 아이폰이 앱을 끔 (ME_KEY 남음)
    W.clk.t += 70e3;
    const B = W.mkPhone();
    await B.lease.checkFence();
    for (let i = 0; i < 5 && !B.lease.holding; i++) await B.lease.request();
    assert.equal(B.lease.holding, true);
    rmSync(path.join(W.root, 'fence-on'));
    await W.run(2000);
    await B.lease.checkFence();
    const cold = () => makeLease({ side: 'phone', S: A.S, ls: A.S.ls, cfg: () => A.cfg, sync: null, fetchImpl: (u, i) => W.fetch(u, i), now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => A.run, confirm: () => true });
    const A2 = cold();
    await A2.checkFence(); await flush(6);
    assert.equal(B.lease.canOrder(), true);
    assert.equal(A2.canOrder(), false, '옛 번호의 폰은 보기만');
    assert.equal(A2.L.msg, LMSG.OFF_HOLD);
    // 진짜 주인(B)이 켤 때는 서버 답으로 바로 풀림
    const B2 = makeLease({ side: 'phone', S: B.S, ls: B.S.ls, cfg: () => B.cfg, sync: null, fetchImpl: (u, i) => W.fetch(u, i), now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => B.run, confirm: () => true });
    await B2.checkFence(); await flush(6);
    assert.equal(B2.canOrder(), true, '서버가 이 폰·같은 번호라고 하면 매매');
  } finally { W.done(); }
});

test('r11 스냅샷 되살림(번호가 같음): 되살린 서버가 산 보유와 폰이 가진 보유를 모두 새 주인이 가짐', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.save('state', { positions: [P('P1', 'KRW-A')], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    await A.lease.pushAll(true);
    A.lease.stop();
    await W.run(120e3);
    assert.equal(W.ctl.lease.holder, 'server');
    await W.run(10e3);
    const snap = W.root + '/snap'; cpSync(path.join(W.root, 'lib'), snap, { recursive: true });
    const snapLS = new Map(W.srv.S.ls.m);
    W.srv.eng.st.positions.push(P('P2', 'KRW-B')); W.srv.S.save('state', W.srv.eng.st);
    await W.run(10e3);
    const B = W.mkPhone({ srvMode: 'view' });
    await B.lease.checkFence(); await flush(6);
    await B.lease.pullAll();
    assert.deepEqual(ids(B.S), ['P1', 'P2']);
    // 되살림
    const lib = path.join(W.root, 'lib');
    rmSync(lib, { recursive: true, force: true }); cpSync(snap, lib, { recursive: true });
    W.srv.S.ls.m.clear(); for (const [k, v] of snapLS) W.srv.S.ls.m.set(k, v);
    W.srv.eng.reload();
    W.mirror = new Mirror(path.join(lib, 'mirror'), { now: W.now, log: s => W.logs.push('M ' + s), strip: o => o, redact: s => s }).load();
    W.ctl = new LeaseCtl({ ...W.ctl.d, mirror: W.mirror }).boot();
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const gen0 = W.mirror.gen;
    W.srv.eng.st.positions.push(P('P3', 'KRW-C')); W.srv.S.save('state', W.srv.eng.st);
    await W.run(10e3);
    assert.equal(W.mirror.head, B.sync.pulledRev, '번호가 같아 rev 만으로는 모름');
    B.cfg.srvMode = 'handoff';
    for (let i = 0; i < 40 && !B.lease.holding; i++) { await B.lease.request(); await B.lease.beat(); await W.run(2e3); await flush(); }
    assert.notEqual(W.mirror.gen, gen0, '거울 세대를 바꿈');
    assert.ok(W.alerts.some(a => a.includes('스냅샷')));
    assert.equal(B.lease.holding, true);
    assert.deepEqual(ids(B.S), ['P1', 'P2', 'P3'], '두 쪽 보유를 모두');
    await B.lease.pushAll(true);
    assert.deepEqual((W.mirror.getJSON('state').positions || []).map(p => p.id).sort(), ['P1', 'P2', 'P3']);
    assert.equal(B.sync.meta.fork, undefined, '주인으로 보낸 뒤 합치기 끝');
  } finally { W.done(); }
});

test('r11 거울 갈라짐 찾기: 같은 세대에서 폰의 보유 기록 번호·지문이 거울과 다름 (지난 번호도 oplog 로)', () => {
  const W = world();
  try {
    const M = W.mirror;
    const put = (raw, s) => M.push({ items: [{ k: 'state', e: 1, s, kind: 'full', raw, h: null }].map(x => ({ ...x, h: fnvOf(raw) })) }, { owner: 'phone', epoch: 1 });
    const r1 = put('{"positions":[]}', 1), r2 = put('{"positions":[1]}', 2);
    const h1 = M.info('state').h; put('{"positions":[1,2]}', 3);
    const g = M.gen;
    assert.equal(W.ctl.forkOf({ mg: g, rev: M.head, sr: M.info('state').rev, sh: M.info('state').h }), '');
    assert.equal(W.ctl.forkOf({ mg: g, rev: M.head + 1 }), 'rev');
    assert.equal(W.ctl.forkOf({ mg: g, rev: 2, sr: r2.rev, sh: h1 }), '', '지난 번호의 같은 지문');
    assert.equal(W.ctl.forkOf({ mg: g, rev: 2, sr: r2.rev, sh: 'zz' }), 'state', '지난 번호의 다른 지문');
    assert.equal(W.ctl.forkOf({ mg: 'other', rev: 99 }), '', '세대가 다르면 폰이 처음부터 받음');
    assert.ok(r1.ok);
  } finally { W.done(); }
});

test('r11 합치기: 서버 값이 이김 · 이 기계에만 있는 보유·주문은 붙임 · 일지에 끝난 보유는 뺌', () => {
  const srv = JSON.stringify({ positions: [P('A', 'KRW-A'), P('Z', 'KRW-Z')], orderIntents: [{ id: 'i1' }], day: { t: 1 } });
  const loc = JSON.stringify({ positions: [{ ...P('A', 'KRW-A'), qty: 9 }, P('B', 'KRW-B'), P('C', 'KRW-C')], orderIntents: [{ id: 'i2' }] });
  const out = JSON.parse(mergeState(srv, loc, JSON.stringify([{ pid: 'C' }, { pid: 'Z' }])));
  assert.deepEqual(out.positions.map(p => p.id), ['A', 'B']);
  assert.equal(out.positions[0].qty, 1);
  assert.deepEqual(out.orderIntents.map(x => x.id), ['i1', 'i2']);
  assert.deepEqual(out.day, { t: 1 });
  assert.equal(mergeState(srv, srv, null), srv);
  // 세대가 바뀌면 보유가 있는 폰만 합치기 표시
  const S = { rawOf: k => (k === 'state' ? loc : null), IDB_KEYS: [], onWrite: () => () => {} };
  const ls = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); }, length: 0, key: () => null };
  const sy = makeSync({ S, ls, side: 'phone' });
  sy.mirrorGen('g1'); assert.equal(sy.mirrorGen('g2'), true); assert.equal(sy.meta.fork, true);
});

test('r11 새로 깐 서버(임대 이름이 바뀜 · 펜스 꺼짐): 주인 폰은 보기만이 되지 않고 손절 매도가 나감', async () => {
  const W1 = world(), W2 = world();
  try {
    W1.clk.t += 70e3; await W1.ctl.pageOpened();
    const A = W1.mkPhone();
    let cur = W1;
    const f1 = W1.fetch; W1.fetch = (u, i) => (cur === W1 ? f1(u, i) : W2.fetch(u, i));
    A.S.save('state', { positions: [P('P1', 'KRW-B')], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    rmSync(path.join(W2.root, 'fence-on'));
    cur = W2; W2.clk.t = W1.clk.t + 70e3; await W2.ctl.pageOpened();
    await A.lease.beat();
    assert.equal(A.lease.L.on, false);
    assert.equal(A.lease.L.offHold, false);
    await A.api.sellMarket('KRW-B', 1);
    assert.equal(W2.bithumb.posts.length, 1);
  } finally { W1.done(); W2.done(); }
});

function fnvOf(s) { return FNV(s); }
const { fnv2: FNV } = await import('../../server/synccore.mjs');
