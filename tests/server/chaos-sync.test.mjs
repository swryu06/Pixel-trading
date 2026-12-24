// 🔁 장애 시험 (진짜 Caddy · 자식 runner) · 동기화 (s6): 같은 조각 두 번 · 늦은 조각 · 묶음 없는 다시 보내기 · 뒤로 간 순번 · 틀린 번호 · 넘겨받기 사이 반쪽 묶음 · 예전 번호 덮기
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIP, sleep } from './chaos-rig.mjs';
import { fnv2 } from '../../server/synccore.mjs';

test('s6 동기화는 가진 쪽·지금 번호만 · 한 번만 · 예전 것으로 못 덮음', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    const ph = w.phone(); await ph.hb(); await ph.request();
    const E = ph.L.epoch, H = { 'x-pt-owner': 'phone', 'x-pt-epoch': String(E), 'x-pt-dev': ph.dev };
    const push = b => w.req('POST', '/srv/sync/push', { headers: H, body: JSON.stringify(b) }).then(r => ({ s: r.status, ...r.json }));
    const v1 = JSON.stringify({ positions: [{ m: 'KRW-BTC', stop: 1 }], pad: 'x'.repeat(30000) });
    const it = (raw, s, extra = {}) => ({ k: 'state', e: E, s, kind: 'full', raw, h: fnv2(raw), ...extra });
    const c0 = { batch: 'bat1', i: 0, n: 2, items: [it(v1, 1)] };
    const c1 = { batch: 'bat1', i: 1, n: 2, items: [{ k: 'journal', e: E, s: 2, kind: 'full', raw: '[]', h: fnv2('[]') }] };
    const r0 = await push(c0), r0d = await push(c0), r1 = await push(c1), r1d = await push(c1), r0l = await push(c0);
    assert.equal(r0.s, 200); assert.equal(r0.done, false); assert.equal(r0d.s, 200); assert.equal(r1.done, true);
    assert.equal(r1d.s, 200); assert.equal(r0l.s, 200);
    let p = await w.req('GET', '/srv/sync/pull?since=0');
    const head1 = p.json.upto;
    assert.deepEqual(p.json.items.map(x => x.k).sort(), ['journal', 'state'], '묶음은 한 번만 들어감');
    assert.equal(p.json.items.length, 2);
    // 묶음 없이 같은 것 다시 → 그대로 · 같은 번호의 뒤로 간 순번 → 안 덮음
    await push({ items: [it(v1, 1)] });
    const old = await push({ items: [it(JSON.stringify({ positions: [] }), 0)] });
    assert.ok(old.need?.includes('state'), '뒤로 간 순번은 다시 보내라고 함 (need)');
    p = await w.req('GET', '/srv/sync/pull?since=0');
    assert.equal(p.json.items.find(x => x.k === 'state').raw, v1, '상태는 그대로');
    assert.equal(p.json.upto, head1, '바뀐 것 없음');
    // 지금 번호가 아닌 e
    assert.equal((await push({ items: [{ ...it('{}', 9), e: E - 1 }] })).s, 409);
    // 넘겨받기 사이 반쪽 묶음 · 예전 번호로 덮기 · 본문으로 주인 흉내
    await push({ items: [{ k: 'run', e: E, s: 5, kind: 'full', raw: '{"run":true}', h: fnv2('{"run":true}') }] });
    assert.equal((await push({ batch: 'bat2', i: 0, n: 2, items: [it('{"positions":[]}', 10)] })).s, 200);
    const info = await w.waitServerHeld();
    assert.ok(info && info.lease.epoch > E);
    assert.equal((await push({ batch: 'bat2', i: 1, n: 2, items: [] })).s, 409, '넘겨받은 뒤 반쪽 묶음 마무리는 막힘');
    assert.equal((await push({ items: [it('{"positions":[]}', 99)] })).s, 409, '예전 번호로 덮기 막힘');
    const forged = await w.req('POST', '/srv/sync/push', { body: JSON.stringify({ owner: 'server', epoch: info.lease.epoch, dev: 'srv', items: [{ ...it('{"positions":[]}', 100), e: info.lease.epoch }] }) });
    assert.equal(forged.status, 409, '본문으로 서버 흉내 막힘');
    p = await w.req('GET', '/srv/sync/pull?since=0');
    assert.equal(p.json.items.find(x => x.k === 'state').raw, v1, '거울 상태는 마지막 바른 것');
    assert.deepEqual(info.state?.positions, [{ m: 'KRW-BTC', stop: 1 }], '서버 앱이 그 상태를 받음');
  } finally { await w.stop(); }
});
