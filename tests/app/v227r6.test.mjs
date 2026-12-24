// 🔁 v227 반복 검사 6회차: 진짜 서버 쪽(LeaseCtl) + 진짜 앱 쪽(lease.js · srvhost.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world } from './v227world.mjs';

const P1 = { id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 };
const SELL = { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '2' };
const tryOrd = async (api, body) => { try { await api._do('POST', '/v1/orders', { body }); return 'sent'; } catch (e) { return `${e.kind}:${e.fence || ''}`; } };
const flush = async n => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

test('🔁 반복6 #4: 서버가 폰에게 넘겨주는 중(draining) 크롬이 죽음 → 20초 남짓 뒤 기다리는 폰에게 바로 (T3-dead · 90초 안) · 서버 주문은 펜스가 막음', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [P1], orderIntents: [] });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
    await ph.lease.pushAll(true);
    ph.hidden = true; ph.lease.sleep(); await W.run(60e3);
    assert.equal(W.ctl.lease.holder, 'server');
    W.srv.eng.busy = true; // 주문·회의 중 → 넘겨주기가 기다림
    const app = W.ctl.app, realIdle = app.idle, realFreeze = app.freeze;
    ph.hidden = false;
    await ph.lease.wake(); await flush(50);
    assert.equal(W.ctl.lease.phase, 'draining');
    W.appUp = false;
    app.idle = async () => { if (!W.appUp) throw new Error('Target crashed'); return realIdle(); };
    app.freeze = async () => { if (!W.appUp) throw new Error('Target crashed'); return realFreeze(); };
    const crashAt = W.clk.t;
    let n = 0;
    while (!(ph.lease.L.me && ph.lease.L.imported) && n < 30) { await ph.lease.beat(); await W.run(5e3); await flush(5); n++; }
    const s = Math.round((W.clk.t - crashAt) / 1e3);
    assert.equal(W.ctl.lease.holder, 'phone');
    assert.equal(W.ctl.lease.grants.at(-1).why, 'T3-dead');
    assert.ok(s <= 90, `폰이 ${s}초 뒤에야 받음`);
    assert.notEqual(await tryOrd(W.srv.bith, SELL), 'sent', '서버 앱 주문은 막힘');
  } finally { W.done(); }
});

test('🔁 반복6 #4: 넘겨주는 중 크롬이 잠깐(10초) 느렸다 돌아옴 → 바로 주지 않고 원래대로 다 끝낸 뒤 T3', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [P1], orderIntents: [] });
    await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
    await ph.lease.pushAll(true);
    ph.hidden = true; ph.lease.sleep(); await W.run(60e3);
    W.srv.eng.busy = true;
    ph.hidden = false; await ph.lease.wake(); await flush(50);
    W.appUp = false; await W.run(10e3); W.appUp = true; await W.run(3e3);
    assert.equal(W.ctl.lease.holder, 'server'); assert.equal(W.ctl.lease.phase, 'draining');
    W.srv.eng.busy = false;
    let n = 0; while (!(ph.lease.L.me && ph.lease.L.imported) && n < 30) { await ph.lease.beat(); await W.run(3e3); await flush(5); n++; }
    assert.equal(W.ctl.lease.grants.at(-1).why, 'T3');
  } finally { W.done(); }
});

test('🔁 반복6 #2·#5: runner 가 크롬을 다시 여느라 100초 점검을 건너뜀(skipTick) → 말 없는 폰을 멈춤 탓으로 미루지 않음 (바쁨이 끝나면 곧 T2-dead)', async () => {
  const takeAfter = async busyS => {
    const W = world();
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const ph = W.mkPhone();
      ph.S.save('state', { positions: [P1], orderIntents: [] });
      await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
      await ph.lease.pushAll(true); await ph.lease.beat();
      const dieAt = W.clk.t;
      await W.run(10e3);
      for (let i = 0; i < busyS; i++) { W.clk.t += 1000; W.ctl.skipTick(); } // runner loopLease 의 busy
      let t = 0; while (W.ctl.lease.holder === 'phone' && t < 400) { W.clk.t += 1000; await W.ctl.tick(); t++; }
      assert.ok(W.ctl.lease.grants.at(-1).why.startsWith('T2'), W.ctl.lease.grants.at(-1).why);
      return Math.round((W.clk.t - dieAt) / 1e3);
    } finally { W.done(); }
  };
  const a = await takeAfter(0), b = await takeAfter(100);
  assert.ok(a <= 70, `${a}`);
  assert.ok(b <= 120, `바쁨 100초 뒤 ${b}초`);
  // 진짜 멈춤(점검도 skipTick 도 없음)은 예전처럼 미룸
  assert.match(readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8'), /busy \? Promise\.resolve\(ctl\.skipTick\(\{ down: [^\n]*?\}\)\) : ctl\.tick\(\)/);
});

test('🔁 반복6 #3: 시계가 1시간 빠른 기기(아이패드)가 이어 매매로 바꿈 → 서버는 서버 시각으로 적고 아이패드도 맞춤 → 대표님 아이폰이 끔으로 바꾸면 서버·아이패드 모두 끔', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone(); A.cfg.srvMode = 'handoff'; A.cfg.srvPolAt = W.clk.t + 3600e3;
    await A.lease.checkFence(); await A.lease.beat();
    assert.equal(W.ctl.lease.policy, 'handoff');
    assert.ok(W.ctl.lease.polAt <= W.clk.t, '서버 시각을 넘지 않음');
    await A.lease.beat();
    assert.equal(A.cfg.srvPolAt, W.ctl.lease.polAt, '아이패드도 서버 시각으로');
    W.clk.t += 10e3;
    const B = W.mkPhone(); B.cfg.srvMode = 'off'; B.cfg.srvPolAt = W.clk.t;
    await B.lease.checkFence(); await B.lease.beat(); await B.lease.beat();
    assert.equal(W.ctl.lease.policy, 'off');
    assert.equal(B.cfg.srvMode, 'off'); assert.equal(B.said.filter(t => /다른 기기에서/.test(t)).length, 0, JSON.stringify(B.said));
    await A.lease.beat(); await A.lease.beat();
    assert.equal(A.cfg.srvMode, 'off'); assert.equal(W.ctl.lease.policy, 'off', '아이패드가 되돌리지 않음');
  } finally { W.done(); }
});

test('🔁 반복6 #6·#10: ⚙ 폼을 연 뒤 다른 기기가 정책을 바꿈 → 상관없는 칸만 저장하면 옛 폼 값으로 되돌리지 않음 · 직접 바꾼 칸만 정책을 바꿈', async () => {
  const { polFromForm } = await import('../../app/js/lease.js');
  const synced = { srvMode: 'off', srvScope: 'full', srvPolAt: 10 }; // 폼은 handoff 로 채워진 뒤 다른 기기 값(off)으로 맞춰짐
  assert.deepEqual(polFromForm(synced, { mode: 'handoff', scope: 'full' }, { mode: 'handoff', scope: 'full' }, 100), {}, '안 건드린 칸 → 그대로');
  assert.deepEqual(polFromForm({ srvMode: 'handoff', srvPolAt: 10 }, { mode: 'off', scope: 'full' }, { mode: 'handoff', scope: 'full' }, 100), { srvMode: 'off', srvPolAt: 100 });
  assert.deepEqual(polFromForm(synced, { mode: 'view', scope: 'full' }, { mode: 'handoff', scope: 'full' }, 5), { srvMode: 'view', srvPolAt: 11 }, '시계가 늦어도 알던 시각+1');
  assert.deepEqual(polFromForm({ srvMode: 'handoff' }, { mode: 'handoff', scope: 'exit' }, null, 50), { srvScope: 'exit', srvPolAt: 50 }, '폼 기록 없으면 지금 설정과 비교 (예전 그대로)');
  const m = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /f\.dataset\.pol0 = policyOf\(c\)/);
  assert.match(m, /Object\.assign\(c, polFromForm\(/);
});

test('🔁 반복6 #11: 주인 폰인데 서버 프로그램(runner)이 꺼짐(502) → 배지 "📱 폰 · ☁️꺼짐" + 안내 띠 · 다시 닿으면 지움', async () => {
  const { fakeStore, resp } = await import('./v227world.mjs');
  const { makeLease, LMSG } = await import('../../app/js/lease.js');
  const S = fakeStore(); let mode = 'ok';
  const ok = { ok: true, epoch: 5, holder: 'phone', phase: 'held', me: true, policy: 'handoff', scope: 'full', polAt: 1 };
  const fetchImpl = async url => {
    if (url.endsWith('/pt/fence')) return resp(200, 'on');
    if (mode === 'down') return { ok: false, status: 502, json: async () => { throw new Error('x'); }, text: async () => 'srv down' };
    if (url.includes('/srv/lease')) return resp(200, ok);
    return resp(200, { ok: true, items: [], rev: 0 });
  };
  const Lz = makeLease({ side: 'phone', S, ls: S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'k', srvMode: 'handoff' }), fetchImpl, hidden: () => false, setT: () => 0, clrT: () => {} });
  try {
    await Lz.checkFence();
    S.ls.setItem('pt.leaseMe', JSON.stringify({ epoch: 5, dev: Lz.dev, ackRev: 0 }));
    await Lz.beat();
    for (const how of ['wake', 'beat']) {
      mode = 'down';
      if (how === 'wake') await Lz.wake(); else await Lz.beat();
      const v = Lz.view();
      assert.equal(v.canOrder, true, how);
      assert.equal(v.msg, LMSG.SRV_DOWN, how);
      assert.equal(v.badge, '📱 폰 · ☁️꺼짐', how);
      mode = 'ok'; await Lz.beat();
      assert.equal(Lz.view().badge, '📱 폰', how); assert.equal(Lz.view().msg, '');
    }
    assert.match(readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8'), /\|\| v\.msg === LMSG\.SRV_DOWN\)/);
  } finally { Lz.stop?.(); }
});

test('🔁 반복6 #9: v226.x 의 이 기기 전용 캐시(cacheGaps · Claude 캐시 시간)는 폰⇄서버로 안 보냄 · 백업에도 안 넣음 · 두 synccore 는 같음', async () => {
  const C = await import('../../app/js/synccore.js'), Cs = await import('../../server/synccore.mjs'), B = await import('../../app/js/backup.js');
  assert.ok(C.DENY_KEYS.includes('cacheGaps') && Cs.DENY_KEYS.includes('cacheGaps'));
  assert.notEqual(C.classify('cacheGaps'), 'learn');
  assert.ok(B.SKIP.has('cacheGaps'));
});
