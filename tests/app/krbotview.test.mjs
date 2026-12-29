// 🐍 v228.189 파이썬봇 로봇청소기: 상태 다듬기 · 몸짓 · 카드 · 길 (책상 안 뚫음)
import test from 'node:test';
import assert from 'node:assert/strict';
const B = await import('../../app/js/krbotview.js'), L = await import('../../app/js/stocklivectl.js');
const NOW = Date.UTC(2026, 11, 29, 9), M = 60e3;
const ok = o => B.botIn({ at: NOW - 2 * M, bad: 0, kr: false, rows: 1234, newAt: NOW - 90 * M, safe: 0, rep: { kr_close: NOW - 145 * M, us_close: 0, daily: 0 }, prop: { n: 0, at: NOW - 90 * M }, ...o });

test('🐍 상태: 숫자·참거짓만 · 모르는 칸·글은 버림 · sl 로 폰까지', () => {
  const b = ok({ token: 'SECRET', kr: 'yes', rows: 'x' });
  assert.equal(b.kr, false); assert.equal(b.rows, 0); assert.ok(!JSON.stringify(b).includes('SECRET'));
  assert.deepEqual(L.slIn({ on: false, bot: ok() }).bot, ok()); assert.equal(L.slIn({ on: false }).bot, null);
  assert.deepEqual([{ none: 1 }, { err: 1 }, { old: 1 }, {}, null, []].map(x => B.botIn(x)?.st ?? null), ['none', 'err', 'old', 'err', null, null]);
  for (const s of ['none', 'err', 'old']) assert.deepEqual(B.botIn(B.botIn({ st: s })), { st: s }, '두 번 다듬어도 같음');
});
test('🐍 몸짓: 멈춤(16분) > 보고 > 모으기 > 쉼 · 제안 💡 · 모르면 잠', () => {
  const k = o => B.botMood(ok(o), NOW);
  assert.equal(k().k, 'idle'); assert.equal(k({ at: NOW - 17 * M, kr: true }).k, 'dead'); assert.equal(k({ kr: true }).k, 'collect'); assert.equal(k({ newAt: NOW - M }).k, 'collect');
  assert.equal(k({ kr: true, rep: { daily: NOW - M } }).k, 'report'); assert.equal(k({ prop: { n: 2, at: NOW } }).idea, 2); assert.equal(k({ safe: 1 }).warn, true);
  for (const b of [null, { st: 'old' }, { st: 'none' }, { st: 'err' }]) assert.equal(B.botMood(b, NOW).k, 'off');
});
test('🐍 카드: 진짜 값 · 멈춤 안내 · 모르면 할 일 · 글 가림', () => {
  const h = B.botCardHtml(ok({ prop: { n: 3, at: NOW } }), { now: NOW });
  for (const s of ['1,234줄', '제안 3건', '15:35 국장 마감 · 마지막 12/29 15:35', '06:25 미장 마감 · 마지막 아직 없음', '진짜 주문 안 함', 'sheet-x']) assert.ok(h.includes(s), s);
  assert.match(B.botCardHtml(ok({ at: NOW - 60 * M }), { now: NOW }), /안 돌아요.*krbot-status/); assert.match(B.botCardHtml(null, { now: NOW }), /서버 모드/); assert.match(B.botCardHtml({ st: 'old' }, { now: NOW }), /서버 업데이트/);
});
test('🐍 읽기: 예전 서버면 old · 이상한 답이면 err', async () => {
  assert.deepEqual(await B.makeBotPoll({ call: () => undefined }).step(), { st: 'old' });
  assert.deepEqual(await B.makeBotPoll({ call: () => async () => '{"none":1}' }).step(), { st: 'none' });
  assert.deepEqual(await B.makeBotPoll({ call: () => async () => 'x' }).step(), { st: 'err' });
});
test('🐍 길: 가구를 안 뚫음 · 한 바퀴 돌고 충전대 · 멈추면 뒤집힘 → 돌아오면 바로 섬', () => {
  // 가구 네모 [x0, z0, x1, z1] (lab3d 자리에서 · 책상 1.6×0.85 · 의자 포함)
  const box = [[-4.6, 4.1, -0.9, 6], [-1.7, 1.97, -0.1, 2.73], [1.5, 0.1, 6.1, 1.75], [-1.7, -5.3, 2.7, -3.65], [4.9, -5, 8.5, -3.3], [0.9, 4.2, 3.1, 5.6], [4.6, 3.4, 7, 5.8], [-9, -6.5, -4.4, -2.5], [-9, 1.4, -8.2, 5], [0.5, 3.7, 0.6, 3.8], [7.5, -1.3, 8.3, -0.5], [-4.05, 1.55, -2.75, 1.65]];
  const r = B.mkBot(); let laps = 0, seen = 0;
  for (let i = 0; i < 9000; i++) {
    const was = r.i; B.botStep(r, 50, 'collect'); if (was && !r.i) laps++; if (r.moving) seen++;
    for (const [a, b, c, d] of box) assert.ok(Math.hypot(r.x - Math.max(a, Math.min(c, r.x)), r.z - Math.max(b, Math.min(d, r.z))) > B.BOT_R - 0.02, `${r.x.toFixed(2)},${r.z.toFixed(2)} ↔ ${[a, b, c, d]}`);
  }
  assert.ok(laps >= 2 && seen > 1000, `${laps} 바퀴`);
  const at = [r.x, r.z]; for (let i = 0; i < 100; i++) B.botStep(r, 50, 'dead'); assert.equal(r.flip, 1); assert.deepEqual([r.x, r.z], at);
  for (let i = 0; i < 100; i++) B.botStep(r, 50, 'idle'); assert.equal(r.flip, 0);
  for (let i = 0; i < 9000; i++) B.botStep(r, 50, 'off'); assert.deepEqual([r.x, r.z, r.i], [B.BOT_DOCK.x, B.BOT_DOCK.z, 0], '모르면 충전대에서 쉼');
});
