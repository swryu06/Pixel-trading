// 🔁 장애 시험 (진짜 Caddy · 자식 runner) · 서버가 가진 채 runner 를 끔 (s4 B · systemctl stop/restart = SIGTERM)
//  끌 때: 주문이 끝나길 기다림 → 마지막 기록을 거울에 → 임대는 서버 그대로 (다시 켜면 바로 손절) · 꺼진 동안은 아무도 주문 못 함 (두 번 주문 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIP, sleep } from './chaos-rig.mjs';

test('s4 B 서버가 보유를 가진 채 SIGTERM → 마지막 기록 · 꺼진 동안 폰 409 · 다시 켜면 바로 손절', { skip: SKIP, timeout: 120e3 }, async () => {
  // 서버 앱 → 거울은 1분에 한 번만 (끌 때 보내는 마지막 기록만 새 보유를 옮길 수 있게)
  const w = await new World().start({ cfg: { srvPullMs: 60e3 } });
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [{ m: 'KRW-BTC', stop: 100, intent: 'P1' }], orderIntents: [] }); await ph.pushAll();
    const info = await w.waitServerHeld();
    assert.ok(info); const E = info.lease.epoch;
    // 서버 앱이 끄기 직전에 새로 산 코인 (거울엔 아직 없음)
    await w.srvWrite('state', { positions: [{ m: 'KRW-BTC', stop: 100, intent: 'P1' }, { m: 'KRW-ETH', stop: 50, intent: 'P2' }], orderIntents: [] });
    const t0 = Date.now();
    await w.killRunner('SIGTERM');
    const tDown = Date.now();
    assert.ok(tDown - t0 < 5e3, '바로 꺼짐 (주문이 없으면 기다리지 않음)');
    assert.match(w.runnerLog(), /shutdown \{"holds":true,"idle":true,"pushed":true\}/, '주문 끝 · 마지막 기록을 거울에');
    const l = w.lease(); assert.equal(l.holder, 'server'); assert.equal(l.epoch, E, '임대는 서버 그대로');
    assert.deepEqual(w.markers(), [`server-${E}-srv`]);
    // 꺼진 동안: 폰은 넘겨받지 못하고 주문도 막힘 (두 곳 주문 없음 · 대신 손절 공백 → README·상태 경고)
    assert.equal((await w.req('POST', '/srv/lease/request', { body: JSON.stringify({ dev: ph.dev, rev: 0 }) })).status, 502);
    ph.force(); ph.L.epoch = E;
    assert.equal((await ph.sell('KRW-BTC', 'phone-stop')).why, 'pt_fenced');
    assert.equal(w.bit.log.filter(x => x.at >= tDown).length, 0, '꺼진 동안 빗썸 주문 없음');
    await sleep(1000);
    await w.startRunner({ PAGE_DELAY: '200' });
    await w.price({ 'KRW-BTC': 90, 'KRW-ETH': 40 });
    await w.waitFor(() => w.bit.log.filter(x => x.side === 'ask').length >= 2, 15e3);
    const asks = w.bit.log.filter(x => x.side === 'ask');
    assert.deepEqual(asks.map(x => x.market).sort(), ['KRW-BTC', 'KRW-ETH'], '끌 때 보낸 마지막 기록의 보유(ETH)까지 손절');
    for (const a of asks) assert.ok(+a.tag.split(':')[1] > E, '다시 켠 뒤 새 번호로');
    const firstStop = Math.min(...asks.map(x => x.at)) - tDown;
    assert.ok(firstStop < 10e3, `다시 켠 뒤 바로 손절 (${firstStop}ms)`);
    assert.deepEqual(await w.unjournaled(), []);
  } finally { await w.stop(); }
});

test('끄는 중에는 넘겨주기 요청을 거절 · 주문 중이면 끝나길 기다림 (최대 3초)', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [{ m: 'KRW-BTC', stop: 100, intent: 'P1' }], orderIntents: [] }); await ph.pushAll();
    const info = await w.waitServerHeld(); assert.ok(info);
    await w.direct('/__chaos/busy', { n: 1 }); // 서버 앱이 주문 중
    const t0 = Date.now();
    const p = w.killRunner('SIGTERM');
    await sleep(300);
    const r = await w.req('POST', '/srv/lease/request', { body: JSON.stringify({ dev: ph.dev, rev: 0 }) });
    assert.equal(r.json.state, 'denied', '끄는 중에는 넘겨주지 않음'); assert.match(r.json.msg, /다시 켜는 중/);
    // 끄는 중에도 펜스는 runner 가 판단 (서버 매수는 새 매수 막힘 · 손절 매도는 통과 · 펜스 기록에 남음)
    const s = await w.srvSell('KRW-BTC', 'stop-during-stop');
    assert.equal(s.status, 201);
    const b = await w.srvBuy('KRW-XRP', 'buy-during-stop');
    assert.equal(b.nofill, 'drain', '끄는 중 새 매수 안 함');
    await p;
    assert.ok(Date.now() - t0 >= 2500, '주문 끝나길 기다림');
    assert.match(w.runnerLog(), /shutdown \{"holds":true,"idle":false,"pushed":true\}/);
    assert.deepEqual(await w.unjournaled(), []);
    assert.equal(w.journal().filter(j => !j.fb && j.ord?.m === 'KRW-BTC' && j.ord.s === 'ask').length, 1, 'runner 가 기록');
  } finally { await w.stop(); }
});
