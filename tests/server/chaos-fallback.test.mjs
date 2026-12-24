// 🔁 장애 시험 (진짜 Caddy · 자식 runner) · Caddy 예비(표시 파일)로 지난 주문도 펜스 기록 · 넘겨받기 목록에 (s2 · s4 A) · 넘겨주는 중 예비는 매수를 막음
//  예비는 가진 쪽도 매도·취소만 (X-PT-Side ask·del) · 새 매수는 runner 가 돌아올 때까지 409
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIP, sleep, ordHdr } from './chaos-rig.mjs';

test('s2 runner 가 4초 멈춤 (SIGSTOP) → 예비로 지난 폰 매도도 기록 (매수는 409) → 폰이 죽으면 서버가 둘 다 알고 넘겨받음', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [], orderIntents: [] }); await ph.pushAll();
    ph.startBeat(); await sleep(1000);
    w.stopRunner();
    let t = Date.now();
    assert.equal((await ph.sell('KRW-XRP', 'I-stall')).ok, true, '가진 폰은 멈춘 동안에도 (예비로) 매도');
    assert.ok(Date.now() - t >= 2500);
    const nb = w.bit.log.length;
    const sb = await w.req('POST', '/v1/orders', { headers: { ...ph.headers({ s: 'bid', m: 'KRW-DOT', t: 'price', p: 5000, v: null, ct: Date.now() }), 'content-type': 'application/json' }, body: '{"side":"bid","market":"KRW-DOT","pt_tag":"stall-bid"}' });
    assert.equal(sb.status, 409, '멈춘 동안 새 매수는 예비에서 막힘'); assert.equal(sb.json.error.name, 'pt_nobuy', '가진 쪽 → pt_nobuy (주인은 그대로)'); assert.equal(w.bit.log.length, nb);
    w.contRunner(); await sleep(3500); // Caddy 는 실패 뒤 3초 동안 예비로 (예비는 매수를 막음)
    t = Date.now();
    assert.equal((await ph.buy('KRW-SOL', 'I-after')).ok, true);
    const lines = w.fbLines().filter(x => x.status === 200);
    assert.ok(lines.length >= 1, '예비로 지난 주문이 예비 기록에');
    for (const x of lines) for (const h of ['X-Pt-Srv', 'Authorization', 'X-Relay-Key', 'Cookie']) assert.equal(x.request.headers[h], undefined, h + ' 는 예비 기록에 없음');
    ph.stopBeat(); // 폰이 죽음
    const info = await w.waitServerHeld();
    assert.ok(info);
    const fi = info.events.find(e => e.takeover === info.lease.epoch).fi.map(f => `${f.ord.m}:${f.ord.s}`).sort();
    assert.deepEqual(fi, ['KRW-SOL:bid', 'KRW-XRP:ask'], '넘겨받기 목록에 예비로 지난 주문까지');
    assert.ok(w.journal().some(j => j.fb && j.ord?.m), '펜스 기록에 예비 줄 (fb)');
    assert.deepEqual(await w.unjournaled(), [], '빗썸에 간 주문은 모두 펜스 기록에');
    assert.equal(w.bit.log.filter(x => x.market === 'KRW-XRP').length, 1, '빗썸엔 한 번');
    assert.doesNotMatch(w.runnerLog() + w.caddyLog, /relay-key-chaos-1234|TTTTTTTTTTTTTTTT/, '로그에 비밀번호·토큰 없음');
  } finally { await w.stop(); }
});

test('s4 A runner 가 꺼진 동안 폰이 표시 파일로 매도 (매수는 409) → 다시 켤 때 합침 → 폰이 죽으면 그 매도까지 넘겨받기', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [], orderIntents: [] }); await ph.pushAll();
    await w.killRunner();
    assert.equal((await w.req('GET', '/srv/lease?dev=' + ph.dev)).status, 502);
    assert.equal((await ph.sell('KRW-ADA', 'I-down')).ok, true, '가진 폰은 runner 없이도 매도');
    const db = await w.req('POST', '/v1/orders', { headers: { ...ph.headers({ s: 'bid', m: 'KRW-DOT', t: 'price', p: 5000, v: null, ct: Date.now() }), 'content-type': 'application/json' }, body: '{"side":"bid","market":"KRW-DOT","pt_tag":"down-bid"}' });
    assert.equal(db.status, 409, 'runner 가 꺼진 동안 새 매수는 막힘'); assert.equal(db.json.error.name, 'pt_nobuy');
    const forged = await w.req('POST', '/v1/orders', { headers: { 'x-pt-owner': 'server', 'x-pt-epoch': '1', 'x-pt-dev': 'srv', 'x-pt-ord': ordHdr({ s: 'bid', m: 'KRW-ADA' }), 'content-type': 'application/json' }, body: '{"side":"bid","market":"KRW-ADA","pt_tag":"forged-server"}' });
    assert.equal(forged.status, 409, '가진 쪽이 아니면 막힘'); assert.equal(forged.json.error.name, 'pt_fenced');
    const noOrd = await w.req('POST', '/v1/orders', { headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': '1', 'x-pt-dev': ph.dev, 'content-type': 'application/json' }, body: '{"side":"bid","market":"KRW-ADA","pt_tag":"no-ord"}' });
    assert.equal(noOrd.status, 409, 'X-PT-Ord 가 없으면 예비도 막음 (기록에 남길 수 없음)');
    await w.startRunner();
    await w.waitFor(() => w.journal().some(j => j.fb && j.ord?.m === 'KRW-ADA'), 5e3);
    assert.ok(w.journal().some(j => j.fb && j.ord?.m === 'KRW-ADA' && j.o === 'phone' && j.e === 1), '켤 때 예비 기록을 합침');
    ph.startBeat(); await sleep(1500); ph.stopBeat(); // 폰이 잠깐 돌아왔다가 (새 기록 안 보내고) 죽음
    const info = await w.waitServerHeld();
    assert.ok(info);
    assert.deepEqual(info.events.find(e => e.takeover === info.lease.epoch).fi.map(f => `${f.ord.m}:${f.ord.s}`), ['KRW-ADA:ask']);
    assert.deepEqual(w.bit.log.map(x => x.tag).filter(t => /forged|no-ord|down-bid/.test(t)), []);
    assert.deepEqual(await w.unjournaled(), []);
    // 한 번만 합침 (runner 를 다시 켜도 같은 줄은 두 번 안 씀)
    await w.killRunner(); await w.startRunner(); await sleep(500);
    assert.equal(w.journal().filter(j => j.fb && j.ord?.m === 'KRW-ADA').length, 1);
  } finally { await w.stop(); }
});

test('넘겨주는 중(draining) runner 꺼짐 → 예비는 매수 409 · 매도·취소만 통과 · 얼리면 모두 409', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [{ m: 'KRW-BTC', stop: 100, intent: 'P1' }], orderIntents: [] }); await ph.pushAll();
    const info = await w.waitServerHeld();
    const E = info.lease.epoch;
    // 서버 앱이 바쁨 → 넘겨주기가 끝나지 않음 (draining 그대로)
    await w.direct('/__chaos/busy', { n: 1 });
    const r = await w.req('POST', '/srv/lease/request', { body: JSON.stringify({ dev: ph.dev, rev: 0 }) });
    assert.equal(r.json.state, 'draining');
    assert.deepEqual(w.markers(), [`server-${E}-srv.drain`]);
    await w.killRunner();
    const H = (ord, extra = {}) => ({ 'x-pt-owner': 'server', 'x-pt-epoch': String(E), 'x-pt-dev': 'srv', 'x-pt-ord': ordHdr(ord), 'content-type': 'application/json', ...extra });
    const n0 = w.bit.log.length;
    assert.equal((await w.req('POST', '/v1/orders', { headers: H({ s: 'bid', m: 'KRW-XRP', ct: 1 }), body: '{"side":"bid","market":"KRW-XRP","pt_tag":"drain-bid"}' })).status, 409, '넘겨주는 중 매수는 예비도 막음');
    assert.equal((await w.req('POST', '/v1/orders', { headers: H({ m: 'KRW-BTC', s: 'ask', ct: 2 }), body: '{"side":"ask","market":"KRW-BTC","pt_tag":"drain-ask-oldorder"}' })).status, 409, 's 가 앞에 없으면 (예전 앱) 매도도 막음 (닫힌 쪽)');
    assert.equal((await w.req('POST', '/v1/orders', { headers: H({ s: 'ask', m: 'KRW-BTC', t: 'market', ct: 3 }), body: '{"side":"ask","market":"KRW-BTC","pt_tag":"drain-ask"}' })).status, 201, '손절 매도는 통과');
    assert.equal((await w.req('DELETE', '/v1/order?uuid=u9&pt_tag=drain-cancel', { headers: H({ u: 'u9', ct: 4 }) })).status, 200, '취소는 통과');
    assert.equal((await w.req('POST', '/v1/orders', { headers: { ...H({ s: 'ask', m: 'KRW-BTC' }), 'x-pt-owner': 'phone', 'x-pt-dev': ph.dev }, body: '{"side":"ask","market":"KRW-BTC","pt_tag":"phone-drain"}' })).status, 409, '폰은 아직 아님');
    assert.deepEqual(w.bit.log.slice(n0).map(x => x.tag), ['drain-ask', 'drain-cancel']);
    // 다시 켜면 예비로 지난 매도·취소가 펜스 기록에 · 넘겨주던 중이면 서버가 그대로 가짐 (T7)
    await w.startRunner();
    const back = await w.waitFor(async () => { const i = await w.info(); return i.lease.holder === 'server' && i.lease.phase === 'held' && i.lease.epoch > E ? i : null; }, 20e3);
    assert.ok(back, '다시 켜면 서버가 번호를 올려 그대로 가짐 (T7)');
    const fb = w.journal().filter(j => j.fb);
    assert.deepEqual(fb.map(j => `${j.mth}:${j.ord?.s || ''}:${j.e}`).sort(), [`DELETE::${E}`, `POST:ask:${E}`]);
    // 얼림(frozen) · 넘겨준 뒤: 서버 표시가 없음 → 예비는 서버 주문을 모두 막음
    await w.direct('/__chaos/busy', { n: 0 });
    const E2 = back.lease.epoch;
    ph.startBeat();
    const g = await ph.request({ maxTicks: 30 });
    ph.stopBeat();
    assert.equal(g.state, 'granted');
    await w.killRunner();
    const S = { 'x-pt-owner': 'server', 'x-pt-epoch': String(E2), 'x-pt-dev': 'srv', 'content-type': 'application/json' };
    assert.equal((await w.req('POST', '/v1/orders', { headers: { ...S, 'x-pt-ord': ordHdr({ s: 'ask', m: 'KRW-BTC' }) }, body: '{"side":"ask","market":"KRW-BTC","pt_tag":"old-server-ask"}' })).status, 409);
    assert.equal((await w.req('DELETE', '/v1/order?uuid=u1&pt_tag=old-server-cancel', { headers: { ...S, 'x-pt-ord': ordHdr({ u: 'u1' }) } })).status, 409);
    assert.equal(w.bit.log.filter(x => /old-server/.test(x.tag)).length, 0);
  } finally { await w.stop(); }
});

// 🔁 반복 검사 2: 서버가 가진 쪽 · runner 가 4초 멈춤 (SIGSTOP) → 서버 앱의 매수는 예비에서 pt_nobuy (주인 그대로 · 매도는 통과)
//  → runner 가 돌아오면 서버 앱이 그대로 매매 (매수·손절) · 가진 쪽이 아닌 폰은 예비에서도 pt_fenced
test('반복2 서버가 가진 채 runner 멈춤 → 서버 매수는 pt_nobuy · 매도 통과 · 다시 켜지면 서버가 그대로 매매', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [{ m: 'KRW-BTC', stop: 100, intent: 'P1' }], orderIntents: [] }); await ph.pushAll();
    const info = await w.waitServerHeld();
    assert.ok(info); const E = info.lease.epoch;
    // 크롬 안의 서버 앱은 runner 와 다른 프로세스 → runner 가 멈춰도 주문을 냄 (같은 머리말)
    const H = (ord, extra = {}) => ({ 'x-pt-owner': 'server', 'x-pt-epoch': String(E), 'x-pt-dev': 'srv', 'x-pt-side': ord.s || 'del', 'x-pt-ord': ordHdr(ord), 'content-type': 'application/json', ...extra });
    w.stopRunner();
    const n0 = w.bit.log.length;
    const b = await w.req('POST', '/v1/orders', { headers: H({ s: 'bid', m: 'KRW-XRP', t: 'price', p: 5000, v: null, ct: 1 }), body: '{"side":"bid","market":"KRW-XRP","pt_tag":"stall-srv-bid"}' });
    assert.equal(b.status, 409); assert.equal(b.json.error.name, 'pt_nobuy', '가진 쪽 매수 → pt_nobuy (lease.js: 주인 그대로)');
    const a = await w.req('POST', '/v1/orders', { headers: H({ s: 'ask', m: 'KRW-BTC', t: 'market', p: null, v: 1, ct: 2 }), body: `{"side":"ask","market":"KRW-BTC","pt_tag":"server:${E}:stall-ask"}` });
    assert.equal(a.status, 201, '손절 매도는 예비로 통과');
    const pb = await w.req('POST', '/v1/orders', { headers: { ...H({ s: 'ask', m: 'KRW-BTC', ct: 3 }), 'x-pt-owner': 'phone', 'x-pt-dev': ph.dev }, body: '{"side":"ask","market":"KRW-BTC","pt_tag":"stall-phone"}' });
    assert.equal(pb.status, 409); assert.equal(pb.json.error.name, 'pt_fenced', '가진 쪽이 아님 → pt_fenced');
    assert.deepEqual(w.bit.log.slice(n0).map(x => x.tag), [`server:${E}:stall-ask`]);
    w.contRunner(); await sleep(3500);
    const i2 = await w.info();
    assert.equal(i2.lease.holder, 'server'); assert.equal(i2.lease.epoch, E); assert.equal(i2.srvL.me, true, '서버 앱은 주인 그대로');
    assert.equal((await w.srvBuy('KRW-SOL', 'after-stall')).status, 201, '다시 매수');
    await w.price({ 'KRW-BTC': 90 });
    assert.ok(await w.waitFor(() => w.bit.log.some(x => x.side === 'ask' && /^server:\d+:stop:/.test(x.tag)), 5e3), '손절 감시 계속');
    assert.deepEqual(await w.unjournaled(), []);
  } finally { w.contRunner(); await w.stop(); }
});
