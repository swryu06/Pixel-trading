// 🔁 v227 반복 검사 12회차: 펜스 꺼짐 상태를 앱을 다시 켜도 지킴 · 펜스 꺼진 동안의 폰 기록이 없으면 어느 길로도 서버가 옛 거울로 넘겨받지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
const { world, RELAY } = await import('./v227world.mjs');
const { makeLease, ME_KEY, OFF_KEY, LMSG } = await import('../../app/js/lease.js');
const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };
const P = (id, m) => ({ id, market: m, name: m, qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live', openedAt: 1 });
const ids = S => (S.load('state', {}).positions || []).map(p => p.id).sort();
function mkLS() { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
const resp = (status, j) => ({ ok: status < 400, status, json: async () => j, text: async () => (typeof j === 'string' ? j : JSON.stringify(j)) });
const LID = 'abcdef0123456789';

// 폰 A: 펜스 끔 → v226 처럼 KRW-P 매수 → 마지막 기록 없이 숨음 → 펜스 켬 (offBlocks)
async function offTraded(W) {
  W.clk.t += 70e3; await W.ctl.pageOpened();
  const A = W.mkPhone();
  A.S.save('state', { positions: [], orderIntents: [] });
  await A.lease.checkFence();
  assert.equal(await A.lease.request(), true);
  await A.lease.pushAll(true);
  await W.run(2000);
  const flag = path.join(W.root, 'fence-on');
  rmSync(flag); await W.run(2000);
  await A.lease.checkFence();
  assert.equal(A.lease.canOrder(), true);
  await A.api.buyMarketKRW('KRW-P', 50000);
  A.S.save('state', { positions: [P('PP', 'KRW-P')], orderIntents: [] });
  return { A, flag };
}

test('r12-1: 펜스 꺼진 동안 폰이 산 기록이 없으면 다른 기기의 ☁️ 시작(T6)으로도 서버가 넘겨받지 않음 → 폰이 돌아와 보유를 지킴', async () => {
  const W = world();
  try {
    const { A, flag } = await offTraded(W);
    A.hidden = true; writeFileSync(flag, '');
    await W.run(75e3);
    assert.equal(W.ctl.lease.holder, 'phone'); assert.equal(W.ctl.offBlocks(), true);
    const r = await W.fetch(RELAY + '/srv/cmd', { method: 'POST', headers: { 'content-type': 'application/json', 'x-relay-key': 'rk' }, body: JSON.stringify({ cmd: 'start' }) });
    const j = await r.json().catch(() => ({}));
    assert.equal(j.ok, false, '거절'); assert.match(String(j.msg || ''), /펜스가 꺼진 동안/);
    await W.run(9000);
    assert.equal(W.ctl.lease.grants.some(g => /T6/.test(g.why)), false, '옛 거울로 T6 하지 않음');
    assert.equal(W.ctl.lease.holder, 'phone');
    A.hidden = false;
    await A.lease.wake(); await flush();
    for (let i = 0; i < 5 && !A.lease.holding; i++) { await A.lease.beat(); await flush(); }
    assert.deepEqual(ids(A.S), ['PP'], '폰이 산 코인을 그대로 봄');
  } finally { W.done(); }
});

test('r12-1b: takeover() 자체도 offBlocks 면 거절 (모든 길 · T4-dead 도 새 폰에게 옛 거울을 주지 않음)', async () => {
  const W = world();
  try {
    const { A, flag } = await offTraded(W);
    A.lease.stop(); A.hidden = true; writeFileSync(flag, '');
    await W.run(2000);
    assert.equal(W.ctl.offBlocks(), true);
    assert.equal(await W.ctl.takeover('T-test'), false);
    assert.equal(W.ctl.lease.holder, 'phone');
    // A 가 살아 있다고 보는 동안 B 가 부탁 → draining → A 가 죽음 → T4-dead 로 B 에게 주지 않음
    W.ctl.beatAt = W.now();
    const B = W.mkPhone();
    const rq = await W.ctl.request({ dev: B.lease.dev, epoch: 0, rev: 0, lid: W.ctl.lease.lid });
    assert.equal(rq.json?.state, 'draining', JSON.stringify(rq.json));
    W.clk.t += 61e3; await W.ctl.tickDrain(W.now());
    assert.equal(W.ctl.lease.holder, 'phone'); assert.equal(W.ctl.lease.phase, 'held');
    assert.equal(W.ctl.lease.grants.some(g => /T4-dead/.test(g.why)), false, '옛 거울로 새 폰에게 주지 않음');
  } finally { W.done(); }
});

test('r12-2: 펜스 꺼짐에 보기만이던 폰이 앱을 다시 켜도 보기만 (주인 폰 옆에서 같이 사지 않음)', async () => {
  const ls = mkLS(); let fence = 'on';
  const fetchImpl = async u => {
    if (u.endsWith('/pt/fence')) return resp(200, fence);
    return resp(200, { ok: true, on: fence === 'on', holder: 'phone', epoch: 5, me: false, phase: 'held', policy: 'handoff', lid: LID });
  };
  const mk = () => makeLease({ side: 'phone', S: { setLeaseHold() {} }, ls, cfg: () => ({ relayIP: '203.0.113.8', srvMode: 'handoff' }), fetchImpl, setT: () => 0, clrT: () => {} });
  const B = mk();
  await B.checkFence(); await B.beat();
  assert.equal(B.canOrder(), false);
  fence = 'off'; await B.checkFence();
  assert.equal(B.canOrder(), false);
  assert.ok(JSON.parse(ls.getItem(OFF_KEY)).hold, '저장');
  const B2 = mk();
  assert.equal(B2.canOrder(), false, '켜자마자');
  await B2.checkFence(); await flush(4);
  assert.equal(B2.canOrder(), false, '다시 켜도 보기만');
  assert.throws(() => B2.gate.headers({ side: 'bid', market: 'KRW-P' }, 'POST', '/v1/orders'), /근무를 다시 켜/);
  B2.clearOffHold();
  assert.equal(B2.canOrder(), true, '대표님이 근무를 다시 켜면 v226 처럼');
  assert.equal(ls.getItem(OFF_KEY), null);
  // 저장된 것 없이(예전 버전) 켜도 서버 첫 답(다른 폰이 주인)으로 보기만
  const B3 = mk();
  await B3.checkFence(); await flush(4);
  assert.equal(B3.canOrder(), false, '서버 첫 답: 다른 폰 주인 → 보기만');
  // 펜스를 다시 켜면 저장한 것을 지움
  fence = 'on'; await B3.checkFence();
  assert.equal(ls.getItem(OFF_KEY), null);
});

test('r12-3: 펜스 꺼짐 · 주인 폰이 앱을 다시 켜도 그 번호로 기록을 계속 보냄 (펜스를 켜면 서버가 이어받을 수 있게)', async () => {
  for (const saved of [true, false]) {
    const ls = mkLS(); ls.setItem('pt.leaseOn', '0');
    const fetchImpl = async u => {
      if (u.endsWith('/pt/fence')) return resp(200, 'off');
      return resp(200, { ok: true, on: false, holder: 'phone', epoch: 5, me: true, phase: 'held', policy: 'handoff', lid: LID });
    };
    const mk = () => makeLease({ side: 'phone', S: { setLeaseHold() {} }, ls, cfg: () => ({ relayIP: '203.0.113.8', srvMode: 'handoff' }), fetchImpl, setT: () => 0, clrT: () => {}, sync: { hbInfo: () => ({}) } });
    const A0 = mk();
    ls.setItem(ME_KEY, JSON.stringify({ epoch: 5, dev: A0.dev, ackRev: 3, lid: LID }));
    if (saved) ls.setItem(OFF_KEY, JSON.stringify({ dev: A0.dev, hold: false, ep: 5, lid: LID }));
    const A = mk();
    await A.checkFence(); await flush(4);
    assert.equal(A.L.offEp, 5, saved ? '저장된 번호' : '서버 첫 답');
    assert.equal(A.canOrder(), true);
  }
});

test('r12-6: README 끄기 (runner 끔 + pt-fence off) 뒤 앱을 다시 켬 → 매도·손절은 됨 · 새 매수만 막음', async () => {
  const W = world();
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    const A = W.mkPhone();
    A.S.save('state', { positions: [], orderIntents: [] });
    await A.lease.checkFence();
    assert.equal(await A.lease.request(), true);
    await W.run(2000);
    A.lease.stop();
    rmSync(path.join(W.root, 'fence-on'));
    const said = [];
    const f = async (u, i) => { const p = new URL(u).pathname; if (p.startsWith('/srv/')) return new Response('srv down', { status: 502 }); return W.fetch(u, i); };
    const A2 = makeLease({ side: 'phone', S: A.S, ls: A.S.ls, cfg: () => A.cfg, sync: null, fetchImpl: f, now: W.now, setT: W.setT, hidden: () => false, idle: () => true, busy: () => false, run: () => A.run, confirm: () => true, say: t => said.push(t) });
    await A2.checkFence(); await flush(8);
    for (let i = 0; i < 3; i++) { W.clk.t += 60e3; await A2.checkFence(); await flush(8); }
    assert.equal(A2.canOrder(), true, '손절 매도가 막히지 않음');
    assert.deepEqual(A2.gate.headers({ side: 'ask', market: 'KRW-P' }, 'POST', '/v1/orders', {}), {}, '매도 통과');
    assert.deepEqual(A2.gate.headers(null, 'DELETE', '/v1/order', { params: { uuid: 'u' } }), {}, '취소 통과');
    assert.throws(() => A2.gate.headers({ side: 'bid', market: 'KRW-P' }, 'POST', '/v1/orders', {}), e => e.kind === 'fenced' && e.message === LMSG.SRV_DOWN, '새 매수는 막음');
    assert.ok(said.some(t => /매도·손절만/.test(t)), '알림');
  } finally { W.done(); }
});

test('r12-pin: 펜스 꺼짐 기록(leaseOff)은 맞추기·백업에서 빠짐', async () => {
  const C = await import('../../app/js/synccore.js');
  const SC = await import('../../server/synccore.mjs');
  const BK = await import('../../app/js/backup.js');
  assert.equal(C.classify('leaseOff'), 'deny'); assert.equal(SC.classify('leaseOff'), 'deny'); assert.ok(BK.SKIP.has('leaseOff'));
  const src = readFileSync(new URL('../../server/lease.mjs', import.meta.url), 'utf8');
  assert.match(src, /if \(this\.offBlocks\(\)\) \{ this\.alertOnce\(OFF_MSG, 'offsync'\); this\.log\(`☁️ 넘겨받기 그만/);
});
