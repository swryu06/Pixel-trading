// 🔁 장애 시험 (진짜 Caddy · 자식 runner) ① 폰이 주문 중에 죽음 (s1) ② runner 가 임대를 바꾸는 중간에 멈춤 (s3)
//  가짜 빗썸 기록으로 확인: 예전 주인의 주문은 넘겨받은 뒤 하나도 빗썸에 안 감 · 간 주문은 모두 펜스 기록과 넘겨받기 목록에
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIP, sleep } from './chaos-rig.mjs';

test('s1 폰이 주문 중에 죽음 → 서버가 그 주문까지 알고 넘겨받음 · 손절 · 예전 폰은 모두 409', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone();
    await ph.hb();
    const g = await ph.request();
    assert.equal(g.state, 'granted'); assert.equal(g.epoch, 1);
    ph.write('run', { run: true }); ph.write('state', { positions: [{ m: 'KRW-BTC', stop: 100, intent: 'I1' }], orderIntents: [] });
    assert.equal((await ph.pushAll()).ok, true);
    ph.startBeat();
    await sleep(1500);
    // 빗썸이 느림 (2.5초) · 주문이 가는 중에 폰 소식이 끊김
    w.bit.delayNext = 2500;
    const pOrd = ph.buy('KRW-XRP', 'I2');
    await sleep(100); ph.stopBeat();
    assert.equal((await pOrd).ok, true);
    const info = await w.waitServerHeld();
    assert.ok(info, '서버가 넘겨받음');
    assert.equal(info.lease.epoch, 2);
    const ev = info.events.find(e => e.takeover === 2);
    assert.deepEqual(ev.fi.map(f => `${f.ord.m}:${f.ord.s}:e${f.e}`), ['KRW-XRP:bid:e1'], '주문 중이던 폰 매수가 넘겨받기 목록에');
    // 손절은 서버가 (번호 2)
    await w.price({ 'KRW-BTC': 90 });
    await w.waitFor(() => w.bit.log.some(x => x.side === 'ask' && x.market === 'KRW-BTC'), 5e3);
    const stop = w.bit.log.find(x => x.side === 'ask' && x.market === 'KRW-BTC');
    assert.ok(stop, '손절 나감'); assert.match(stop.tag, /^server:2:/);
    // 예전 폰이 깨어나 아직 자기가 가졌다고 믿고 매수·매도·취소·동기화 → 모두 막힘
    const n0 = w.bit.log.length;
    ph.force(); assert.equal((await ph.buy('KRW-ETH', 'I3')).why, 'pt_fenced');
    ph.force(); assert.equal((await ph.sell('KRW-XRP', 'I4')).why, 'pt_fenced');
    ph.force(); assert.equal(await ph.cancel('u1'), false);
    ph.write('state', { positions: [], orderIntents: [] });
    assert.equal((await ph.pushAll()).code, 409, '예전 번호 동기화 막힘');
    assert.equal(w.bit.log.length, n0, '예전 폰 주문은 빗썸에 안 감');
    assert.deepEqual(await w.unjournaled(), [], '빗썸에 간 주문은 모두 펜스 기록에');
    assert.deepEqual(w.bit.log.flatMap(x => x.leaked), [], 'X-PT-*·X-Relay-Key 가 빗썸에 안 감');
  } finally { await w.stop(); }
});

// 넘겨받을 때 runner 가 표시 파일·임대 파일을 바꾸는 중간에 5초 멈춤 (fsync·스왑) → Caddy 는 3초 뒤 예비(표시 파일)로
for (const at of ['revoked', 'saved']) {
  test(`s3 runner 가 넘겨받기 중간(${at === 'revoked' ? '표시 지운 뒤' : 'lease.json 저장 뒤'})에 멈춤 → 예전 폰 주문은 예비에서도 409`, { skip: SKIP, timeout: 120e3 }, async () => {
    const w = await new World().start({ runnerEnv: { STALL_AT: at, STALL_MS: '5000' } });
    try {
      await sleep(w.cfg.bootGraceMs + 500);
      const ph = w.phone(); await ph.hb(); await ph.request();
      ph.write('run', { run: true }); ph.write('state', { positions: [], orderIntents: [] }); await ph.pushAll();
      ph.startBeat(); await sleep(1000); ph.stopBeat(); // 폰 소식만 끊김 (주문 길은 살아 있음)
      // runner 가 멈춘 자리: 예전 폰 표시가 이미 없어야 함
      const seen = await w.waitFor(() => /STALL/.test(w.runnerLog()), 20e3, 20);
      assert.ok(seen, '멈춤 넣음');
      assert.deepEqual(w.markers(), [], '멈춘 동안 표시 파일 없음 (예전 폰 표시는 먼저 지움)');
      if (at === 'saved') { const l = w.lease(); assert.equal(l.holder, 'server'); assert.equal(l.epoch, 2); }
      const t = Date.now();
      ph.force();
      const r = await ph.buy('KRW-XRP', 'I-nonholder');
      assert.equal(r.why, 'pt_fenced', '예전 주인 매수는 막힘'); assert.ok(Date.now() - t >= 2500, 'Caddy 가 runner 를 기다린 뒤 예비로');
      const info = await w.waitServerHeld();
      assert.equal(info.lease.epoch, 2);
      assert.equal(w.bit.log.filter(x => x.tag.startsWith('phone')).length, 0, '빗썸에 폰 주문 없음');
      assert.deepEqual(info.events.find(e => e.takeover === 2).fi, []);
      assert.ok(w.fbLines().some(x => x.status === 409 && x.request.headers['X-Pt-Owner']?.[0] === 'phone'), '예비가 막은 것도 예비 기록에');
      assert.deepEqual(await w.unjournaled(), []);
    } finally { await w.stop(); }
  });
}
