// ☁️ v228 진짜 Caddy(2.10.2) 로 비트 펜스 확인 (§3.1 F1–F7 · §12.3): PT_CADDY=/path/to/caddy 일 때만 (없으면 건너뜀)
//  토큰 파일 없음·빈 파일·줄바꿈 · 짧은 가짜 토큰 · 매수 ord + ask 헤더 → 409 · 켜짐 DELETE 는 기록 뒤 통과 · 기록에 키 없음
//  빗썸으로 X-PT-* 안 감 · /srv/stream 첫 바이트 < 300ms · 조용해도 hb 로 유지 · /srv/fence 404 · /version srv-5.1 · preflight x-pt-fence
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, unlinkSync, readFileSync, existsSync } from 'node:fs';
import { World, SKIP, KEY, ORIGIN, sleep, ordOf } from './chaos-rig.mjs';
import { FENCE_TOK } from './harness.mjs';

const on = w => writeFileSync(w.flag, JSON.stringify({ sid: 'a1b2c3d4e5f60718', at: Date.now() }));
const off = w => { try { unlinkSync(w.flag); } catch { /* 이미 */ } };
const srvHdr = (side, m, tok = FENCE_TOK) => ({ 'content-type': 'application/json', 'x-pt-side': side, 'x-pt-ord': ordOf(side, m), 'x-pt-dev': 'srv', 'x-pt-fence': tok, authorization: 'Bearer JWT-SRV' });
const body = (side, m) => JSON.stringify(side === 'bid' ? { market: m, side, ord_type: 'price', price: 5000, pt_tag: 't' } : { market: m, side, ord_type: 'market', volume: 1, pt_tag: 't' });

test('F1–F7 매트릭스 · 409 모양 · ACAO · 빗썸에는 X-PT-* 안 감 · 기록(폰 매도·취소)에 키 없음', { skip: SKIP, timeout: 60e3 }, async () => {
  const w = await new World().start();
  try {
    const n0 = () => w.orders().length;
    // /version · preflight · /pt/fence
    assert.equal((await w.req('GET', '/version')).text, 'srv-5.1');
    const pf = await w.req('OPTIONS', '/v1/orders', { headers: { 'access-control-request-method': 'POST' } });
    assert.equal(pf.status, 204);
    for (const h of ['x-pt-fence', 'x-pt-dev', 'x-pt-ord', 'x-pt-side', 'x-pt-cid', 'x-relay-key', 'authorization']) assert.ok(pf.headers['access-control-allow-headers'].includes(h), h);
    assert.ok(!pf.headers['access-control-allow-headers'].includes('x-pt-owner'));
    assert.equal((await w.req('GET', '/pt/fence', { headers: { 'x-relay-key': 'nope' } })).status, 403);
    assert.equal((await w.req('GET', '/pt/fence')).text, 'off');
    // F7 꺼짐 + 폰 (토큰 없음) → 통과 (v226.8)
    let r = await w.phoneOrder('bid', 'KRW-AAA');
    assert.equal(r.status, 201); assert.equal(n0(), 1);
    // F6 꺼짐 + 서버 앱 (토큰 있음 · 맞아도) → 409 pt_srvoff
    r = await w.req('POST', '/v1/orders', { headers: srvHdr('ask', 'KRW-AAA'), body: body('ask', 'KRW-AAA') });
    assert.equal(r.status, 409); assert.equal(r.json.error.name, 'pt_srvoff'); assert.equal(r.headers['access-control-allow-origin'], ORIGIN);
    r = await w.req('DELETE', '/v1/order?uuid=u1', { headers: { 'x-pt-fence': 'x' } });
    assert.equal(r.status, 409, '취소도 · 값이 이상해도'); assert.equal(n0(), 1);
    // F1 읽기는 늘 통과
    assert.equal((await w.req('GET', '/v1/accounts', { headers: { 'x-pt-fence': 'whatever' } })).status, 200);
    on(w);
    assert.equal((await w.req('GET', '/pt/fence')).text, 'on');
    assert.equal((await w.req('GET', '/v1/accounts')).status, 200);
    // F2 켜짐 + 맞는 토큰 → 매수·매도·취소 통과 · 본문·서명 그대로 · X-PT-* 는 빗썸으로 안 감
    const bb = body('bid', 'KRW-BBB');
    r = await w.req('POST', '/v1/orders', { headers: srvHdr('bid', 'KRW-BBB'), body: bb });
    assert.equal(r.status, 201, w.caddyLog.slice(-400));
    r = await w.req('DELETE', '/v1/order?uuid=u2&pt_tag=srv', { headers: { ...srvHdr('del', 'KRW-BBB') } });
    assert.equal(r.status, 200);
    // F5 켜짐 + 폰 매수 → 409 pt_srvmode
    r = await w.phoneOrder('bid', 'KRW-CCC');
    assert.equal(r.status, 409); assert.equal(r.json.error.name, 'pt_srvmode'); assert.equal(r.headers['access-control-allow-origin'], ORIGIN);
    // 매수 ord 인데 ask 헤더 (속임) → 409
    r = await w.phoneOrder('bid', 'KRW-CCC', { sideHdr: 'ask' });
    assert.equal(r.status, 409, 'ord 가 bid');
    // ask ord 인데 헤더 없음 → 409
    r = await w.req('POST', '/v1/orders', { headers: { 'content-type': 'application/json', 'x-pt-ord': ordOf('ask', 'KRW-CCC') }, body: body('ask', 'KRW-CCC') });
    assert.equal(r.status, 409);
    // 짧은 가짜 토큰 · 빈 토큰 · 다른 토큰으로 매수 → 409
    for (const t of ['x', '', 'G'.repeat(40)]) { r = await w.req('POST', '/v1/orders', { headers: srvHdr('bid', 'KRW-DDD', t), body: body('bid', 'KRW-DDD') }); assert.equal(r.status, 409, `tok '${t.slice(0, 3)}'`); }
    // F4 켜짐 + 폰 매도 (ask + ask ord) → 기록 뒤 통과 · F3 취소 → 기록 뒤 통과 (ord 없어도)
    r = await w.phoneOrder('ask', 'KRW-EEE');
    assert.equal(r.status, 201);
    r = await w.phoneCancel('u9');
    assert.equal(r.status, 200);
    // 가짜 토큰을 붙인 폰 매도도 폰 매도로 (기록)
    r = await w.req('POST', '/v1/orders', { headers: { ...srvHdr('ask', 'KRW-FFF', 'short'), authorization: 'Bearer JWT-PH' }, body: body('ask', 'KRW-FFF') });
    assert.equal(r.status, 201);
    const sent = w.orders();
    assert.deepEqual(sent.map(o => o.market || o.method), ['KRW-AAA', 'KRW-BBB', 'DELETE', 'KRW-EEE', 'DELETE', 'KRW-FFF']);
    for (const o of w.bit.log) assert.deepEqual(o.leaked, [], 'X-PT-* · X-Relay-Key 는 빗썸으로 안 감');
    await sleep(300);
    const plog = readFileSync(w.phoneLog, 'utf8');
    const lines = plog.trim().split('\n').map(l => JSON.parse(l));
    assert.equal(lines.length, 3, '폰 매도 2 + 취소 1');
    for (const s of [KEY, FENCE_TOK, 'JWT-PH', 'JWT-SRV', 'Bearer']) assert.ok(!plog.includes(s), '기록에 없음: ' + s.slice(0, 6));
    assert.deepEqual(lines.map(l => l.request.headers['X-Forwarded-Method'][0]), ['POST', 'DELETE', 'POST']);
    off(w);
    r = await w.phoneOrder('bid', 'KRW-GGG');
    assert.equal(r.status, 201, '끄면 바로 폰이 삼 (runner 없이 파일만)');
  } finally { await w.stop(); }
});

test('토큰 파일: 없음 · 빈 파일 → 서버 앱도 못 삼 (빈 값끼리 같다고 보지 않음) · 줄바꿈 끝 = 그대로 통과', { skip: SKIP, timeout: 60e3 }, async () => {
  for (const [tf, want] of [[null, 409], ['', 409], [FENCE_TOK + '\n', 201], [FENCE_TOK, 201]]) {
    const w = await new World().start({ tokFile: tf });
    try {
      on(w);
      const r = await w.req('POST', '/v1/orders', { headers: srvHdr('bid', 'KRW-AAA'), body: body('bid', 'KRW-AAA') });
      assert.equal(r.status, want, JSON.stringify(tf));
      const e = await w.req('POST', '/v1/orders', { headers: { ...srvHdr('bid', 'KRW-AAA'), 'x-pt-fence': '' }, body: body('bid', 'KRW-AAA') });
      assert.equal(e.status, 409, '빈 헤더');
    } finally { await w.stop(); }
  }
});

test('/srv: 비밀번호 · /srv/fence 404 · runner 토큰은 Caddy 가 붙임 (폰이 보낸 X-PT-Srv 는 덮음) · 스트림 첫 바이트 < 300ms · hb 로 조용해도 유지 · 글 바로 도착', { skip: SKIP, timeout: 90e3 }, async () => {
  const w = await new World().start();
  try {
    assert.equal((await w.req('GET', '/srv/status', { headers: { 'x-relay-key': 'bad' } })).status, 403);
    const st = await w.req('GET', '/srv/status', { headers: { 'x-pt-srv': 'evil' } });
    assert.equal(st.status, 200); assert.equal(st.json.v, 'srv-5.1'); assert.equal(st.headers['access-control-allow-origin'], ORIGIN);
    assert.equal((await w.req('GET', '/srv/fence')).status, 404);
    assert.equal((await w.req('GET', '/srv/fence/x')).status, 404);
    const big = await w.req('POST', '/srv/migr/put', { body: JSON.stringify({ b: 'x'.repeat(70 * 1024) }) });
    assert.equal(big.status, 413, '64KB 넘는 본문');
    const t0 = Date.now();
    const s = w.stream('?dev=ph1abc');
    await w.waitFor(() => s.lines.length >= 2, 3e3, 10);
    assert.equal(s.status, 200);
    assert.ok(s.firstAt - t0 < 300, `첫 바이트 ${s.firstAt - t0}ms`);
    assert.equal(s.headers['access-control-allow-origin'], ORIGIN); assert.match(s.headers['content-type'], /ndjson/);
    assert.equal(s.lines[0].t, 'hi'); assert.equal(s.lines[1].t, 'snap');
    // 글 하나 → 300ms 안에 (Caddy 가 모으지 않음)
    const a0 = Date.now();
    await w.direct('/__chaos/emit', { t: 'alert', extra: { d: { k: 'x', x: '시험' } } });
    const got = await w.waitFor(() => s.lines.find(l => l.t === 'alert'), 2e3, 5);
    assert.ok(got && got.at - a0 < 300, `글 ${got && got.at - a0}ms`);
    // 조용히 31초 → hb 5개 이상 · 끊기지 않음 (Caddy·runner 시간 제한 없음)
    const n = s.lines.length;
    await sleep(31e3);
    const hbs = s.lines.slice(n).filter(l => l.t === 'hb');
    assert.ok(hbs.length >= 5, `hb ${hbs.length}`); assert.ok(!s.closed);
    assert.equal(hbs.at(-1).d.q, got.q);
    s.close();
  } finally { await w.stop(); }
});
