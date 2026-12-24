// 🔁 장애 시험 (진짜 Caddy · 자식 runner) · 같은 순간 경쟁 (s5) · 넘겨주는 중 runner 다시 켜기 · 폰⇄폰 넘겨주기에도 펜스 기록 (s5 둘째)
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIP, sleep, PH_B } from './chaos-rig.mjs';

test('s5 폰이 계속 사는 중에 서버가 넘겨받고 바로 삼 → 넘겨받은 뒤 폰 주문 0 · 모든 주문 기록 · 같은 의도 두 번 없음 · 넘겨주는 중 runner 꺼짐', { skip: SKIP, timeout: 180e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [], orderIntents: [] }); await ph.pushAll();
    let stop = false, n = 0, sn = 0;
    const phoneLoop = (async () => { while (!stop) { ph.force(); await ph.buy('KRW-XRP', 'P' + (n++)); await sleep(20); } })();
    const srvLoop = (async () => { while (!stop) { await w.srvBuy('KRW-XRP', 'S' + (sn++)).catch(() => {}); await sleep(20); } })();
    let info = await w.waitServerHeld();
    assert.ok(info);
    await sleep(1000); stop = true; await phoneLoop; await srvLoop;
    info = await w.info();
    const g2 = info.lease.grants.find(g => g.epoch === 2).at;
    const J = w.journal();
    const phoneBit = w.bit.log.filter(x => x.tag.startsWith('phone')), srvBit = w.bit.log.filter(x => x.tag.startsWith('server'));
    assert.ok(phoneBit.length > 10 && srvBit.length > 5, `둘 다 주문함 (폰 ${phoneBit.length} · 서버 ${srvBit.length})`);
    assert.equal(J.filter(j => j.o === 'phone' && j.at >= g2).length, 0, '번호 2 를 준 뒤 펜스를 지난 폰 주문 없음');
    assert.ok(Math.max(...phoneBit.map(x => x.recvAt)) <= g2 + 50, '폰 주문은 모두 넘겨받기 전에 결정됨');
    assert.deepEqual([...new Set(srvBit.map(x => x.tag.split(':')[1]))], ['2']);
    assert.deepEqual([...new Set(phoneBit.map(x => x.tag.split(':')[1]))], ['1']);
    const dup = Object.entries(w.bit.log.reduce((m, x) => (m[x.intent] = (m[x.intent] || 0) + 1, m), {})).filter(([, c]) => c > 1);
    assert.deepEqual(dup, [], '같은 의도가 빗썸에 두 번 안 감');
    assert.deepEqual(await w.unjournaled(), [], '빗썸에 간 주문은 모두 펜스 기록에');
    // 넘겨주는 중 runner 가 죽음 → 켜지면 서버가 그대로 (T7 로 번호 +1) · 그동안 폰은 막힘 · 나중에 폰이 다시 받음
    await w.direct('/__chaos/busy', { n: 1 });
    const r = await w.req('POST', '/srv/lease/request', { body: JSON.stringify({ dev: ph.dev, rev: 0 }) });
    assert.equal(r.json.state, 'draining');
    await w.killRunner();
    const lf = w.lease();
    assert.equal(lf.phase, 'draining'); assert.deepEqual(w.markers(), [`server-${lf.epoch}-srv.drain`]);
    ph.force();
    assert.equal((await ph.buy('KRW-XRP', 'D1')).why, 'pt_fenced', '폰은 아직 아님');
    await w.startRunner();
    await w.direct('/__chaos/busy', { n: 0 });
    const back = await w.waitFor(async () => { const i = await w.info(); return i.lease.holder === 'server' && i.lease.phase === 'held' && i.lease.epoch > lf.epoch ? i : null; }, 20e3);
    assert.ok(back, '켜지면 서버가 그대로 · 번호 +1');
    ph.startBeat();
    const g = await ph.request({ maxTicks: 40 });
    ph.stopBeat();
    assert.equal(g.state, 'granted'); assert.ok(g.epoch > back.lease.epoch);
    assert.ok(Array.isArray(g.fenceIntents), '폰이 받을 때 펜스 기록도 옴');
    assert.deepEqual(await w.unjournaled(), []);
  } finally { await w.stop(); }
});

test('s5 둘째: 폰 A 가 마지막 기록 뒤 사고 죽음 (근무 꺼짐·보유 없음) → 서버가 그 매수를 일로 보고 넘겨받음', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const A = w.phone(); await A.hb(); await A.request();
    A.write('run', { run: false }); A.write('state', { positions: [], orderIntents: [] }); await A.pushAll();
    A.startBeat(); await sleep(500);
    assert.equal((await A.buy('KRW-DOGE', 'A1')).ok, true); // 기록을 보내기 전에 산 코인 (A 만 앎)
    A.stopBeat();
    const info = await w.waitServerHeld(25e3);
    assert.ok(info, '할 일 없음(idle)으로 보지 않고 넘겨받음');
    assert.deepEqual(info.events.find(e => e.takeover === info.lease.epoch).fi.map(f => `${f.ord.m}:${f.ord.s}`), ['KRW-DOGE:bid'], '손절을 지킬 수 있게 그 매수를 줌');
  } finally { await w.stop(); }
});

test('s5 셋째: 폰⇄폰 (T4-dead · T4) 으로 받은 새 폰도 그 전 폰의 마지막 기록 뒤 주문을 받음 (request 답 · GET /lease)', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    // 서버 모드 off: 서버는 넘겨받지 않음 → 폰끼리만
    const A = w.phone(undefined, { policy: 'off' }); await A.hb(); await A.request();
    A.write('run', { run: true }); A.write('state', { positions: [], orderIntents: [] }); await A.pushAll();
    A.startBeat(); await sleep(500);
    assert.equal((await A.buy('KRW-DOGE', 'A1')).ok, true);
    A.stopBeat();
    await sleep(w.cfg.deadMs + 1500);
    assert.equal((await w.info()).lease.holder, 'phone');
    const B = w.phone(PH_B, { policy: 'off' }); await B.hb();
    const raw = await w.req('POST', '/srv/lease/request', { body: JSON.stringify({ dev: PH_B, rev: 0 }) });
    assert.equal(raw.json.state, 'granted'); assert.equal(raw.json.epoch, 2);
    assert.deepEqual(raw.json.fenceIntents.map(f => `${f.ord.m}:${f.ord.s}:e${f.e}`), ['KRW-DOGE:bid:e1'], 'T4-dead 답에 펜스 기록');
    const gl = await w.req('GET', '/srv/lease?dev=' + PH_B);
    assert.deepEqual(gl.json.fenceIntents.map(f => f.ord.m), ['KRW-DOGE']);
    assert.equal((await w.req('GET', '/srv/lease?dev=' + A.dev)).json.fenceIntents, undefined, '다른 폰에겐 안 줌');
    // T4 (살아 있는 B 가 넘겨줌): C 가 달라고 함 → B 가 사고 놓음 → C 가 B 의 매수를 받음
    B.L = { on: true, holder: 'phone', epoch: 2, me: true, phase: 'held' }; B.imported = true;
    B.startBeat();
    const C = 'c0c0c0c0c0c0c0c0';
    const rc = await w.req('POST', '/srv/lease/request', { body: JSON.stringify({ dev: C, rev: 0 }) });
    assert.equal(rc.json.state, 'draining');
    assert.equal((await B.sell('KRW-DOGE', 'B1')).ok, true, '넘겨주는 중에도 매도는');
    assert.equal((await B.buy('KRW-SOL', 'B2')).why, 'pt_draining', '넘겨주는 중 새 매수는 막힘');
    const rel = await B.release();
    assert.equal(rel.released, true);
    B.stopBeat();
    const gc = await w.req('GET', '/srv/lease?dev=' + C);
    assert.equal(gc.json.me, true); assert.equal(gc.json.epoch, 3);
    assert.ok(gc.json.fenceIntents.some(f => f.ord.m === 'KRW-DOGE' && f.ord.s === 'ask' && f.e === 2), 'T4 로 받은 폰도 펜스 기록을 받음');
    assert.deepEqual(await w.unjournaled(), []);
  } finally { await w.stop(); }
});
