// 🔁 v227 반복 검사 13회차: 펜스 꺼짐 매도만 폰 ↔ 다시 켜진 서버 앱 겹침 · 일지 두 번 · 펜스 꺼짐 보기만 안내
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, readFileSync } from 'node:fs';
import path from 'node:path';
const { world } = await import('./v227world.mjs');
const { makeLease, LMSG } = await import('../../app/js/lease.js');
const RS = await import('../../app/js/store.js');
const { makeSync, dropDupTrades } = await import('../../app/js/sync.js');
const { fnv2 } = await import('../../app/js/synccore.js');
const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('🔁 13: 펜스 꺼짐 · runner 꺼진 채 매도·손절만(offSell) 하던 폰 → runner 가 다시 켜져 서버 앱이 매매하면 5초 안에 내려놓음', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.save('state', { positions: [], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    A.S.save('state', { positions: [{ id: 'PP', market: 'KRW-P', name: 'P', qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live', openedAt: 1 }], orderIntents: [] });
    await A.lease.pushAll(true);
    await W.run(2000);
    A.lease.stop(); // iOS 가 앱을 꺼서 lost() 못 함
    await W.run(80e3);
    assert.equal(W.ctl.lease.holder, 'server');
    rmSync(path.join(W.root, 'fence-on')); // runner 끔 + pt-fence off (넘겨받기 건너뜀)
    let down = true;
    const f = async (u, i) => { const p = new URL(u).pathname; if (down && p.startsWith('/srv/')) return new Response('srv down', { status: 502 }); return W.fetch(u, i); };
    const A2 = makeLease({ side: 'phone', S: A.S, ls: A.S.ls, cfg: () => A.cfg, sync: null, fetchImpl: f, now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => A.run, confirm: () => true, say: () => {} });
    await A2.checkFence(); await flush(8);
    for (let i = 0; i < 2; i++) { W.clk.t += 60e3; await A2.checkFence(); await flush(8); }
    assert.equal(A2.L.offSell, true, '매도·손절만');
    down = false; // runner 다시 켜짐
    W.srv.lease.L.on = true;
    await W.ctl.tick(); await W.ctl.pageOpened();
    assert.equal(W.srv.lease.canOrder(), true);
    let both = 0;
    for (let s = 0; s < 90; s++) {
      let ph = false; try { ph = !!A2.gate.headers({ side: 'ask', market: 'KRW-P' }, 'POST', '/v1/orders', {}); } catch { ph = false; }
      if (ph && W.srv.lease.canOrder()) both++;
      W.clk.t += 1000; await A2.checkFence(); await flush(4); // checkFence 가 hello (offSell 이면 5초 간격)
    }
    assert.ok(both <= 5, `겹친 초 ${both}`);
    assert.equal(A2.L.offSell, false);
  } finally { W.done(); }
  assert.match(read('app/js/lease.js'), /else if \(L\.on === false && L\.offSell\) hello\(\); \}, LEASE\.fenceRetryMs\)/);
});

test('🔁 13: 같은 보유(pid)의 매도가 폰 줄(T1) + 서버가 맞춘 줄(T2)로 두 번 남지 않음 (서버 줄이 이김)', async () => {
  const W = await import('./v227world.mjs');
  const S = W.fakeStore();
  const sync = makeSync({ S, ls: S.ls, side: 'phone', now: () => 1 });
  await sync.importItems([{ k: 'journal', kind: 'full', raw: '[]', rev: 1, h: fnv2('[]') }], 1);
  S.save('journal', [{ at: '2026-12-24T00:00:00.000Z', pid: 'P0', market: 'KRW-A', pnl: 10 }, { at: '2026-12-24T01:00:00.000Z', pid: 'P1', market: 'KRW-XRP', pnl: -5000, why: 'stop' }]);
  const srvRaw = JSON.stringify([{ at: '2026-12-24T01:01:10.000Z', pid: 'P1', market: 'KRW-XRP', pnl: -5100, why: 'stop' }]);
  await sync.importItems([{ k: 'journal', kind: 'full', raw: srvRaw, rev: 2, h: fnv2(srvRaw) }], 2);
  const j = JSON.parse(S.rawOf('journal'));
  assert.equal(j.filter(x => x.pid === 'P1').length, 1);
  assert.equal(j.find(x => x.pid === 'P1').pnl, -5100, '서버 줄');
  assert.equal(j.filter(x => x.pid === 'P0').length, 1, '이 폰에만 있는 다른 매도는 남김');
  // 이 기계 줄이 다 빠지면 서버 값 그대로
  const a = [{ at: 'T2', pid: 'X', market: 'KRW-B' }], sr = JSON.stringify(a);
  assert.equal(dropDupTrades(JSON.stringify([{ at: 'T1', pid: 'X', market: 'KRW-B' }, ...a]), a, sr), sr);
  // pid 가 없는 줄 · 다른 코인 같은 pid 는 그대로
  const m = JSON.stringify([{ at: 'T1', market: 'KRW-B' }, { at: 'T3', pid: 'X', market: 'KRW-C' }, ...a]);
  assert.equal(dropDupTrades(m, a, sr), m);
});

test('🔁 13: 펜스가 꺼져 보기만(offHold) 된 폰 → 화면에 "근무를 다시 켜 주세요" (서버가 매매 중이라 하지 않음)', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.storeIssue = A.S.storeIssue || {};
    A.S.save('state', { positions: [], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(A.lease.L.on, true);
    // 서버가 주인인 채 펜스 꺼짐
    rmSync(path.join(W.root, 'fence-on'));
    await A.lease.checkFence(); await flush(6);
    assert.equal(A.lease.L.offHold, true);
    assert.equal(A.lease.view().msg, LMSG.OFF_HOLD);
    assert.equal(A.S.storeIssue.leaseWho, 'off');
  } finally { W.done(); }
  const m = read('app/js/main.js'), e = read('app/js/engine.js');
  assert.match(m, /\(v\.on === false && \(v\.msg === LMSG\.OFF_HOLD \|\| v\.msg === LMSG\.SRV_DOWN\)\)/);
  assert.match(e, /w === 'off' \? '☁️ 서버 확인이 꺼졌어요 · 이 폰은 보기만 해요 · 근무를 껐다 다시 켜 주세요'/);
  assert.match(e, /leaseWho === 'off' \? '☁️ 서버 확인이 꺼짐/);
});
