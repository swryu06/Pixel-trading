// 🔁 v227 반복 검사 2회차 (진짜 lease.js · srvhost.js · bithumb.js · LeaseCtl): runner 가 멈춘 동안 Caddy 예비(8791)의 답
//  · 가진 쪽의 매수 → 409 pt_nobuy: 그 주문만 안 됨 · 주인은 그대로 (매도·손절은 예비로 계속) · 서버 앱도 폰도
//  · 번호 없는 pt_fenced (예비) 도 주인을 놓지 않음 · runner 가 번호와 함께 아니라고 할 때만 놓음
//  · 서버 앱이 그래도 주인을 놓으면 runner 가 15초 안에 다시 알림
//  · '끔' 정책 폰도 받는 중에 잠들면 '잠듦(pending)' 을 알림
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { world, resp } from './v227world.mjs';

// Caddy 8791 예비 흉내 (relay/Caddyfile 그대로): 표시 파일이 있으면 매도·취소 통과 · 그 밖은 pt_nobuy · 표시 파일이 없으면 pt_fenced (둘 다 번호 없음)
function fallback(W, url, init) {
  const h = {}; for (const [k, v] of Object.entries(init.headers || {})) h[k.toLowerCase()] = String(v);
  const mark = path.join(W.root, 'fence', `${h['x-pt-owner']}-${h['x-pt-epoch']}-${h['x-pt-dev']}`);
  const mine = existsSync(mark) || existsSync(mark + '.drain');
  if (mine && ['ask', 'del'].includes(h['x-pt-side']) && h['x-pt-ord']) return null; // 통과
  return resp(409, { error: { name: mine ? 'pt_nobuy' : 'pt_fenced', message: 'runner down' } });
}
// runner 멈춤: /srv 는 502 · /v1 주문은 예비가 판단
function runnerDown(W) {
  const real = W.fetch;
  W.fetch = async (u, i = {}) => {
    const p = new URL(u).pathname, m = i.method || 'GET';
    if (p.startsWith('/srv/')) return resp(502, 'bad gateway');
    if (p.startsWith('/v1/') && m !== 'GET' && m !== 'HEAD') { const r = fallback(W, u, i); if (r) return r; const q = new URL(u); return W.bithumb.handle(m, p, q.searchParams, i.body ? JSON.parse(i.body) : null); }
    return real(u, i);
  };
  return () => { W.fetch = real; };
}
const SELL = { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '1' };
const BUY = { market: 'KRW-C', side: 'bid', ord_type: 'price', price: '10000' };
const tryOrd = async (api, body) => { try { await api._do('POST', '/v1/orders', { body }); return 'sent'; } catch (e) { return `${e.kind}:${e.fence || ''}`; } };

test('🔁 반복2: 서버가 가진 쪽 · runner 가 멈춘 동안 매수 한 번 (예비 409) → 서버 앱은 주인 그대로 · 10분 뒤 손절도 나감', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    await W.ctl.startCmd('start');
    assert.equal(W.ctl.lease.holder, 'server'); assert.ok(W.srv.lease.holding && W.srv.lease.canOrder());
    const up = runnerDown(W);
    assert.equal(await tryOrd(W.srv.bith, BUY), 'fenced:pt_nobuy', '새 매수만 막힘');
    assert.equal(await tryOrd(W.srv.bith, SELL), 'sent', '매도는 예비로');
    assert.ok(W.srv.lease.canOrder(), '주인 그대로');
    up();
    await W.run(600e3);
    assert.ok(W.srv.lease.holding && W.srv.lease.canOrder());
    assert.equal(await tryOrd(W.srv.bith, SELL), 'sent', '10분 뒤 손절');
    assert.equal(await tryOrd(W.srv.bith, BUY), 'sent', 'runner 가 돌아오면 매수도');
  } finally { W.done(); }
});

test('🔁 반복2: 예전 Caddy (예비가 가진 쪽 매수에도 번호 없는 pt_fenced) → 주인을 놓지 않음 · runner 가 번호와 함께 막으면 놓음 → runner 가 15초 안에 다시 알림', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened(); await W.ctl.startCmd('start');
    const E = W.ctl.lease.epoch;
    W.srv.lease.gate.onFenced('pt_fenced', { epoch: undefined, holder: undefined });
    assert.ok(W.srv.lease.canOrder(), '예비의 답 (번호 없음) → 그대로');
    // 서버 앱이 어떤 이유로든 주인을 놓음 (runner 번호 409 · 예전 앱) → runner 는 서버가 가진 줄 앎
    W.srv.lease.gate.onFenced('pt_fenced', { epoch: E, holder: 'server' });
    assert.equal(W.srv.lease.canOrder(), false);
    let back = null;
    for (let s = 1; s <= 60; s++) { await W.run(1e3); if (W.srv.lease.canOrder()) { back = s; break; } }
    assert.ok(back != null && back <= 16, `서버 앱이 다시 매매하기까지 ${back}초`);
    assert.equal(W.ctl.lease.epoch, E); assert.equal(W.ctl.lease.holder, 'server');
    assert.ok(W.alerts.some(a => /다시 켰어요/.test(a)), '알림');
  } finally { W.done(); }
});

test('🔁 반복2: 폰이 가진 쪽 · 서버 프로그램이 꺼진 동안 매수 한 번 (예비 409 pt_nobuy) → 손절 매도는 계속 나감 · 돌아와도 다시 받아 넣지 않음', async () => {
  const W = world();
  try {
    W.clk.t += 70e3;
    await W.ctl.pageOpened();
    const ph = W.mkPhone();
    ph.S.save('state', { positions: [{ id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 }], orderIntents: [], day: { trades: 1 } });
    await ph.lease.checkFence();
    assert.equal(await ph.lease.request(), true);
    assert.ok(ph.lease.canOrder());
    const nImp = ph.imported.length, gen = ph.lease.gate.gen;
    const up = runnerDown(W);
    assert.equal(await tryOrd(ph.api, SELL), 'sent');
    let e; try { await ph.api._do('POST', '/v1/orders', { body: BUY }); } catch (x) { e = x; }
    assert.equal(e?.fence, 'pt_nobuy'); assert.match(e.message, /새 매수만 막혔어요/);
    for (let s = 0; s < 120; s++) { W.clk.t += 1000; await ph.lease.beat().catch(() => {}); }
    assert.equal(await tryOrd(ph.api, SELL), 'sent', '2분 뒤 손절 매도도 예비로');
    assert.ok(ph.lease.canOrder()); assert.equal(ph.lease.gate.gen, gen, '주문 흐름도 그대로');
    up();
    await ph.lease.beat();
    assert.ok(ph.lease.canOrder()); assert.equal(ph.imported.length, nImp, '다시 받아 넣지 않음');
    // 가진 쪽이 아닌 폰 (표시 파일 없음) 은 예비에서도 막힘
    const other = W.mkPhone();
    other.lease.L.on = true; other.lease.L.me = true; other.lease.L.imported = true; other.lease.L.epoch = W.ctl.lease.epoch;
    const down2 = runnerDown(W);
    assert.equal(await tryOrd(other.api, SELL), 'fenced:pt_fenced');
    down2();
  } finally { W.done(); }
});

test("🔁 반복2: '끔' 정책 폰이 넘겨받는 중(받았지만 못 받아 넣음)에 잠듦 → '잠듦(pending)' 을 알림 · 받아 넣은 폰은 '끔' 이면 안 보냄", async () => {
  const W = world();
  try {
    await W.ctl.pageOpened();
    const ph = W.mkPhone({ srvMode: 'off' });
    const sent = [];
    const real = W.fetch;
    W.fetch = async (u, i = {}) => { if (/\/srv\/lease\/sleep/.test(u)) sent.push(JSON.parse(i.body)); return real(u, i); };
    await ph.lease.checkFence();
    ph.lease.L.me = true; ph.lease.L.imported = false; // 받았지만 아직 못 받아 넣음
    ph.lease.sleep();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(sent.length, 1); assert.equal(sent[0].pending, true);
    ph.lease.L.imported = true; ph.lease.sleep();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(sent.length, 1, "'끔' 에서 받아 넣은 주인은 예전처럼 안 보냄");
  } finally { W.done(); }
});
