// 🔁 v227 앞뒤 약속 맞춤 시험: 진짜 서버 쪽(LeaseCtl · Mirror · lib.handle /fence·/srv) + 진짜 앱 쪽(lease.js · sync.js · srvhost.js · bithumb.js · synccore.js)
//  가짜는 빗썸 · 크롬(서버 앱은 같은 프로세스 · 결과를 JSON 으로 주고받음) · 시계 · 엔진(작은 흉내)뿐
//  폰 근무 → 폰 조용 61초 → 서버 넘겨받음(펜스 기록 → 결과 모르는 주문) → 폰 주문 막힘 → 서버가 팔고 큰 기록 3줄 고침 → 폰 돌아옴 → 넘겨받기 → 폰이 서버 기록 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './v227world.mjs';

const preds = n => Array.from({ length: n }, (_, i) => ({ src: 'TEAM', at: 1e12 + i, market: 'KRW-A' + (i % 40), horizonH: 4, p: i, hit: null, note: 'x'.repeat(20) }));

// 🔁 반복1: 잠깐 보고 끈 폰 (넘겨 달라고 한 뒤 받아 넣기 전에 화면이 꺼지고 iOS 가 JS 를 멈춤) → 서버가 계속 손절을 봄
async function serverHeldWorld() {
  const W = world();
  await W.ctl.pageOpened();
  const ph = W.mkPhone();
  ph.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [], kill: false, day: { trades: 1 } });
  ph.S.save('settings', { capitalKRW: 500000, srvMode: 'handoff' });
  await ph.lease.checkFence();
  assert.equal(await ph.lease.request(), true);
  await ph.lease.pushAll(true);
  ph.lease.sleep(); await W.run(75e3);
  assert.equal(W.ctl.lease.holder, 'server'); assert.ok(W.srv.lease.holding);
  return { W, ph };
}
const watching = W => W.srv.lease.holding && W.srv.lease.canOrder();

test('🔁 반복1: 넘겨 달라고 한 직후 화면을 끄고 멈춘 폰 → 서버가 멈춤을 풀고 계속 봄 (60초 빈틈 없음)', async () => {
  const { W, ph } = await serverHeldWorld();
  try {
    const real = W.fetch; let suspended = false;
    W.fetch = async (u, i) => { if (suspended) return new Promise(() => {}); const r = await real(u, i); if (/lease\/request/.test(u)) { ph.hidden = true; ph.lease.sleep(); suspended = true; } return r; };
    ph.hidden = false;
    ph.lease.wake().catch(() => {});
    for (let i = 0; i < 50 && !suspended; i++) await new Promise(r => setTimeout(r, 20));
    assert.ok(suspended);
    W.fetch = real;
    let gap = 0, worst = 0;
    for (let s = 1; s <= 120; s++) { await W.run(1e3); if (!watching(W)) { gap++; worst = Math.max(worst, gap); } else gap = 0; }
    assert.ok(worst <= 16, `손절을 아무도 안 본 시간 ${worst}초`);
    assert.ok(watching(W)); assert.equal(ph.lease.holding, false);
  } finally { W.done(); }
});

test('🔁 반복1: 받는 중(받았지만 아직 못 받아 넣음)에 화면이 꺼지고 멈춘 폰 → 서버가 곧바로 다시 받음 (60초 안 기다림)', async () => {
  const { W, ph } = await serverHeldWorld();
  try {
    const real = W.fetch; let suspended = false, hid = false;
    // 서버가 넘겨준 뒤 폰이 마지막 기록을 받는 때 화면이 꺼지고 멈춤
    W.fetch = async (u, i) => {
      if (suspended) return new Promise(() => {});
      if (/\/srv\/sync\/pull/.test(u) && W.ctl.lease.holder === 'phone' && !hid) { hid = true; ph.hidden = true; ph.lease.sleep(); suspended = true; return new Promise(() => {}); }
      return real(u, i);
    };
    ph.hidden = false;
    ph.lease.wake().catch(() => {});
    for (let s = 0; s < 30 && !hid; s++) { await W.run(1e3); for (let i = 0; i < 10; i++) await new Promise(r => setTimeout(r, 5)); }
    assert.ok(hid, '폰이 받는 중에 멈춤');
    W.fetch = real;
    let back = null;
    for (let s = 1; s <= 90; s++) { await W.run(1e3); if (watching(W)) { back = s; break; } }
    assert.ok(back != null && back <= 16, `서버가 다시 받기까지 ${back}초`);
    assert.equal(ph.lease.holding, false);
  } finally { W.done(); }
});
