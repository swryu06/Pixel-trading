// ☁️ v228 z5회차 (서버): 끄기 끝 하루 장부(dayClean)에 다른 길·곁 일 하루 수(ln) · 어젯밤 넘어온 보유 몫(carry) · 코인별 다시 사기 수(re)
//  · 체결 직후 0~0.3초에 크롬이 죽어도 (OOM · kill -9) 산 코인은 장부에 남고 (손절 이어서) 판 코인은 되살아나지 않음 (진짜 Caddy · 진짜 runner · 진짜 크롬)
//  돌리기: PT_CADDY=…/caddy node --test tests/server/v228z5.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as MD from '../../server/mode.mjs';
import { World, SKIP, sleep } from './v228rig.mjs';

test('☁️ z5: dayClean 이 ln(길·곁 일 하루 수) · carry(음수 포함) · re(코인별 다시 사기 수)를 남김 · 이상한 칸은 버림', () => {
  const d = MD.dayClean({ d: '2026-12-25', t: 3, real: -5, ln: { fast: 6, lead: 6, cs: 3, aiSide: 900.4, 'x y': 1, neg: -1, s: 'a' }, carry: -1234.6, re: { 'KRW-XRP': 2, bad: 3, 'KRW-ETH': 0 } });
  assert.deepEqual(d, { d: '2026-12-25', t: 3, real: -5, carry: -1235, ln: { fast: 6, lead: 6, cs: 3, aiSide: 900 }, re: { 'KRW-XRP': 2 } });
  assert.deepEqual(MD.dayClean({ d: '2026-12-25' }), { d: '2026-12-25' });
});

const posOf = async w => ((await w.pageInfo()).state?.positions || []).map(p => p.market).sort();
async function restart(w) {
  const h0 = w.pg.hellos.length;
  await w.killChrome();
  assert.ok(await w.waitFor(() => w.pg.hellos.length > h0, 30e3), '크롬 다시 켬');
  await w.waitReady();
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running, 15e3), '다시 근무');
  await sleep(1500);
}
for (const gap of [0, 300]) {
  test(`☁️ z5 장애: 서버 매수 체결 ${gap}ms 뒤 크롬이 죽음 → 산 코인은 장부에 남고 손절 이어서 (한 번)`, { skip: SKIP, timeout: 240e3 }, async () => {
    const w = await new World().start({});
    try {
      const r = await w.phone().turnOn({ positions: [] });
      assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
      await sleep(2500);
      w.price({ 'KRW-BTC': 100 });
      const b = await w.srvBuy('KRW-BTC');
      assert.equal(b.status, 201, JSON.stringify(b)); w.bit.bal.BTC = 1;
      if (gap) await sleep(gap);
      await restart(w);
      assert.deepEqual(await posOf(w), ['KRW-BTC'], '산 코인이 장부에 남음 (사본으로 되살림)');
      assert.equal(w.bids.length, 1, '다시 안 삼');
      w.price({ 'KRW-BTC': 50 });
      assert.ok(await w.waitFor(() => w.asks.some(x => x.market === 'KRW-BTC'), 8e3), '손절 이어서');
      await sleep(1500);
      assert.equal(w.asks.filter(x => x.market === 'KRW-BTC').length, 1, '손절 한 번');
    } finally { await w.stop(); }
  });
}
test('☁️ z5 장애: 손절 매도 체결 직후 크롬이 죽음 → 판 코인이 되살아나 다시 팔지 않음 (대표님 코인 안 팖)', { skip: SKIP, timeout: 240e3 }, async () => {
  const w = await new World().start({});
  try {
    const r = await w.phone().turnOn({ positions: [] });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
    await sleep(2500);
    w.price({ 'KRW-XRP': 100 });
    assert.equal((await w.srvBuy('KRW-XRP')).status, 201); w.bit.bal.XRP = 1;
    await sleep(1500);
    w.price({ 'KRW-XRP': 50 });
    assert.ok(await w.waitFor(() => w.asks.some(x => x.market === 'KRW-XRP'), 8e3), '손절 매도');
    w.bit.bal.XRP = 5; // 대표님이 따로 가진 XRP
    assert.ok(await w.waitFor(async () => !(await posOf(w)).includes('KRW-XRP'), 5e3, 20), '페이지가 판 것을 적음');
    await restart(w);
    assert.deepEqual(await posOf(w), [], '판 코인이 되살아나지 않음');
    await sleep(2500);
    assert.equal(w.asks.filter(x => x.market === 'KRW-XRP').length, 1, '다시 팔지 않음 (대표님 XRP 그대로)');
  } finally { await w.stop(); }
});
