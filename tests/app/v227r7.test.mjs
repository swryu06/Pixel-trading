// 🔁 v227 반복 검사 7회차: 이미 맞춘 펜스 기록이 다음 넘겨받기에 다시 들어가지 않음 · 보기만 전환 · 다른 폰 글
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world } from './v227world.mjs';
import { fenceIntents, logIntent } from '../../app/js/broker.js';

const P1 = { id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 };
const flush = async n => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('🔁 반복7 #1: 폰 일부 매도 → 기록 못 보내고 잠듦 → 서버가 펜스 기록으로 맞춤 → 1분 안에 폰이 다시 받아도 같은 주문을 다시 넣지 않음 (서버 T7 도)', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.save('state', { positions: [P1], orderIntents: [], intentLog: [] });
    await A.lease.checkFence(); assert.equal(await A.lease.request(), true);
    await A.lease.pushAll(true);
    const real = W.fetch; let block = true;
    W.fetch = async (u, i = {}) => { if (block && /sync\/push/.test(u)) throw new Error('net'); return real(u, i); };
    W.clk.t += 30e3;
    A.api.ptIt = 'I1';
    await A.api._do('POST', '/v1/orders', { body: { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '1' } });
    A.api.ptIt = null;
    const st = A.S.load('state'); st.positions[0].qty = 1; logIntent(st, { id: 'I1', at: W.clk.t, side: 'ask', market: 'KRW-B' }); A.S.save('state', st);
    W.clk.t += 1500; A.hidden = true; A.lease.sleep(); await flush(20);
    await W.run(25e3);
    assert.equal(W.ctl.lease.holder, 'server');
    const s2 = W.srv.eng.st; const fi = s2.orderIntents.find(x => x.sess === 'fence');
    assert.ok(fi && fi.src === 'i:I1', '서버가 펜스 기록으로 맞출 주문 (출처 = 폰 주문 id)');
    // 진짜 엔진처럼 맞춤: 끝난 기록(_done → logIntent)에 남음
    s2.orderIntents = s2.orderIntents.filter(x => x !== fi); logIntent(s2, fi); s2.positions[0].qty = 1; W.srv.S.save('state', s2);
    assert.equal(s2.intentLog.at(-1).src, 'i:I1', '끝난 기록이 출처를 남김');
    // 서버 T7 (같은 펜스 기록으로 다시 넘겨받음) → 0건
    assert.equal(fenceIntents(W.srv.eng.took.at(-1).fenceIntents, s2, W.clk.t, 0.0004).length, 0, '서버가 다시 넘겨받아도 다시 넣지 않음');
    await W.run(10e3);
    block = false;
    W.clk.t += 120e3;
    A.hidden = false; await A.lease.wake();
    for (let k = 0; k < 10 && !(A.lease.L.me && A.lease.L.imported); k++) { await W.run(3e3); await flush(5); await A.lease.beat(); }
    assert.equal(W.ctl.lease.holder, 'phone');
    const imp = A.imported.at(-1);
    assert.ok(imp?.fenceIntents?.length >= 1, '같은 펜스 기록이 다시 옴 (기록을 받은 때 - 60초 창)');
    assert.deepEqual(fenceIntents(imp.fenceIntents, A.S.load('state'), W.clk.t, 0.0004), [], '이미 맞춘 매도를 다시 넣지 않음');
  } finally { W.done(); }
});

test('🔁 반복7 #1: 주문 id 없는 펜스 기록도 출처로 한 번만 · 출처 없는 예전 기록은 예전처럼 id 로', () => {
  const T = 1_800_000_000_000;
  const J = [{ at: T, e: 2, o: 'phone', mth: 'POST', ord: { m: 'KRW-C', s: 'bid', t: 'price', p: 7000, ct: T } }];
  const st = { positions: [], orderIntents: [], intentLog: [] };
  const [it] = fenceIntents(J, st, T + 1e3);
  assert.ok(it && it.src);
  logIntent(st, it, T + 300e3); // 맞춘 뒤 (시각 ±5초 창 밖)
  assert.deepEqual(fenceIntents(J, st, T + 400e3), [], '맞춘 매수를 다시 넣지 않음 (두 번째 보유 없음)');
  st.orderIntents = [{ ...it }]; st.intentLog = [];
  assert.deepEqual(fenceIntents(J, st, T + 400e3), [], '아직 남은 기록이 있으면 다시 넣지 않음');
  const old = { positions: [], orderIntents: [{ id: it.id, at: T, side: 'bid', market: 'KRW-C' }], intentLog: [] };
  assert.deepEqual(fenceIntents(J, old, T + 400e3), [], '출처 없는 예전 기록 · 같은 id');
});

test('🔁 반복7 #4: 펜스 켜짐 · 주인 폰이 ⚙ 보기만으로 바꿈 → 근무를 끄지 않고 넘김 → 서버가 근무 켜진 채 매매 (main.js 도 근무를 끄지 않음)', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const ph = W.mkPhone({ srvMode: 'handoff' });
    ph.run = { run: true, auto: true, kill: false };
    ph.S.save('state', { positions: [], orderIntents: [] });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
    await ph.lease.pushAll(true);
    ph.cfg.srvMode = 'view'; ph.cfg.srvPolAt = W.now();
    for (let k = 0; k < 12 && W.ctl.lease.holder !== 'server'; k++) { await ph.lease.beat(); await W.run(10e3); await flush(5); }
    assert.equal(W.ctl.lease.holder, 'server', JSON.stringify(W.ctl.lease.grants.map(g => g.why)));
    assert.ok(W.srv.eng.timer, '서버 엔진이 매매');
    assert.ok(!W.srv.eng.srvNoBuy, '새 매수도 (근무 켜짐)');
  } finally { W.done(); }
  const m = read('app/js/main.js');
  const i = m.indexOf("const leaseOn = !SRV_HOST && lease.on === true;");
  assert.ok(i > 0);
  const blk = m.slice(i, m.indexOf('leaseMute(); try { srvView?.sync(); }', i));
  assert.match(blk, /!leaseOn && viewOn\(c\) && !viewOn\(engine\.cfg\)/, '펜스 켜짐이면 팔고 바꾸라고 막지 않음');
  assert.match(blk, /if \(running && \(!viewNow \|\| leaseOn\)\) \{ engine\.start\(\);/, '펜스 켜짐이면 근무 그대로');
});

test('🔁 반복7 #5: 다른 기기가 정책을 보기만으로 바꾸면(setPolicy) 서버 카드 받아 오기도 켬', () => {
  const m = read('app/js/main.js');
  const blk = m.slice(m.indexOf('  setPolicy: p => {'), m.indexOf('  onImported:'));
  assert.match(blk, /srvView\?\.sync\(\)/); assert.match(blk, /leaseMute\(\)/);
});

test('🔁 반복7 #6: 다른 폰이 매매 주인이면 주문 막힘·보기만 글이 \'서버가 매매 중\' 이 아님', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone(), B = W.mkPhone();
    A.S.save('state', { positions: [P1], orderIntents: [] });
    await A.lease.checkFence(); assert.equal(await A.lease.request(), true);
    B.cfg.srvMode = 'off'; B.run = { run: false, auto: false, kill: false };
    await B.lease.checkFence(); await B.lease.beat(); await flush(5);
    assert.equal(B.lease.L.holder, 'phone');
    let msg = '';
    try { await B.api._do('POST', '/v1/orders', { body: { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '1' } }); } catch (e) { msg = e.message; }
    assert.match(msg, /다른 폰이 매매 중/); assert.doesNotMatch(msg, /서버가 매매 중/);
    assert.equal(B.S.storeIssue?.leaseWho ?? 'phone', 'phone');
  } finally { W.done(); }
  const e = read('app/js/engine.js');
  assert.equal((e.match(/roWho\(S\.storeIssue\.leaseWho\)/g) || []).length, 2, '보기만 알림 두 곳 (🔁 v227 반복 검사 13: roWho)');
  assert.match(e, /const roWho = w => \(w === 'phone' \? '📱 다른 폰이 매매 중/);
  assert.equal((e.match(/leaseWho === 'phone' \? '📱 다른 폰이 매매 중/g) || []).length, 1, '매수 막힘 이유');
});
