// 🔁 v227 반복 검사 14회차: 서버 프로그램(runner)이 꺼진 동안 iOS 가 앱을 끄고 다시 연 폰 (주인이던 폰) → 매도·손절은 Caddy 예비로 계속
//  (예비는 표시 파일 phone-번호-기기 로만 판단 · 그사이 서버가 넘겨받았으면 막힘 → 두 번 팔지 않음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { world, resp } from './v227world.mjs';
import { makeLease } from '../../app/js/lease.js';
import { Bithumb } from '../../app/js/bithumb.js';

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

// Caddy 흉내: runner 꺼짐 → /srv/* 502 'srv down' · /v1/* 주문은 예비 (relay/Caddyfile 의 :8791 블록과 같은 규칙)
function downFetch(W, st) {
  const markers = path.join(W.root, 'fence');
  return async (url, init = {}) => {
    if (!st.down) return W.fetch(url, init);
    const u = new URL(url), p = u.pathname, method = init.method || 'GET';
    if (p.startsWith('/srv/')) return resp(502, 'srv down');
    if (p.startsWith('/v1/') && method !== 'GET' && method !== 'HEAD') {
      const h = {}; for (const [k, v] of Object.entries(init.headers || {})) h[k.toLowerCase()] = String(v);
      const m = `${h['x-pt-owner']}-${h['x-pt-epoch']}-${h['x-pt-dev']}`;
      const ok = /^(phone|server)$/.test(h['x-pt-owner'] || '') && /^[0-9]{1,12}$/.test(h['x-pt-epoch'] || '') && /^[a-z0-9]{3,40}$/.test(h['x-pt-dev'] || '') && h['x-pt-ord'];
      st.fb.push(m);
      if (ok && /^(ask|del)$/.test(h['x-pt-side'] || '') && existsSync(path.join(markers, m))) return W.bithumb.handle(method, p, u.searchParams, init.body ? JSON.parse(init.body) : null);
      if (ok && existsSync(path.join(markers, m))) return resp(409, { error: { name: 'pt_nobuy', message: 'runner down: no new buys' } });
      return resp(409, { error: { name: 'pt_fenced', message: 'runner down' } });
    }
    return W.fetch(url, init);
  };
}

async function scene({ srvTook }) {
  const W = world();
  const st = { down: false, fb: [] };
  W.clk.t += 70e3; await W.ctl.pageOpened();
  const A = W.mkPhone({ srvMode: srvTook ? 'handoff' : 'off' });
  A.lease.stop();
  let hid = false;
  const f = downFetch(W, st);
  const mk = () => makeLease({ side: 'phone', S: A.S, ls: A.S.ls, cfg: () => A.cfg, sync: A.sync, fetchImpl: f, now: W.now, setT: W.setT, hidden: () => hid, idle: () => true, busy: () => false, run: () => A.run, confirm: () => true, say: () => {} });
  let P = mk();
  A.S.save('state', { positions: [], orderIntents: [] });
  await P.checkFence();
  assert.equal(await P.request(), true);
  assert.equal(P.holding, true);
  A.S.save('state', { positions: [{ id: 'PP', market: 'KRW-P', name: 'P', qty: 1, entry: 100, cost: 100, stop: 90, target: 110, mode: 'live', openedAt: 1 }], orderIntents: [] });
  await P.pushAll(true); await P.beat(); await W.run(2000);
  hid = true; P.sleep();
  if (srvTook) { await W.run(40e3); assert.equal(W.ctl.lease.holder, 'server', '이어 매매: 잠든 폰을 서버가 넘겨받음'); }
  else assert.equal(W.ctl.lease.holder, 'phone');
  st.down = true; // runner 꺼짐 (sudo pt-srv-stop · 멈춤)
  // iOS 가 앱을 끔 → 다시 열기 (같은 localStorage)
  P.stop(); P = mk(); hid = false;
  await P.checkFence(); await flush();
  for (let i = 0; i < 3; i++) { W.clk.t += 10e3; await P.beat().catch(() => {}); await flush(); }
  const api = new Bithumb({ key: 'k', secret: 's', base: 'https://203-0-113-8.sslip.io', relayKey: 'rk' }, f); api.gate = P.gate;
  const n0 = W.bithumb.posts.length;
  let sell = null; try { await api.sellMarket('KRW-P', 1); sell = 'SOLD'; } catch (e) { sell = e.message; }
  let buy = null; try { await api.buyMarket('KRW-P', 10000); buy = 'BOUGHT'; } catch (e) { buy = e.message; }
  const out = { W, P, sell, buy, sent: W.bithumb.posts.length - n0, fb: st.fb.slice(), markers: readdirSync(path.join(W.root, 'fence')) };
  return out;
}

test('🔁 14: 폰 주인 · 서버 모드 off → runner 꺼짐 → iOS 가 끈 앱을 다시 열어도 손절 매도는 예비로 나감 · 새 매수는 막힘', async () => {
  const R = await scene({ srvTook: false });
  try {
    assert.equal(R.sell, 'SOLD', `손절 매도가 막힘: ${R.sell} · ${R.P.L.msg}`);
    assert.notEqual(R.buy, 'BOUGHT');
    assert.equal(R.sent, 1, '매도 한 번만 거래소로');
    assert.equal(R.P.L.me, true); assert.equal(R.P.L.holder, 'phone');
    assert.match(R.P.L.msg, /서버 프로그램 꺼짐/);
  } finally { R.P.stop(); R.W.done(); }
});

test('🔁 14: 그사이 서버가 넘겨받았으면(표시 파일이 서버 것) 다시 연 폰의 매도는 예비가 막음 → 두 번 팔지 않음', async () => {
  const R = await scene({ srvTook: true });
  try {
    assert.ok(R.markers.some(m => m.startsWith('server-')), R.markers.join(','));
    assert.notEqual(R.sell, 'SOLD');
    assert.notEqual(R.buy, 'BOUGHT');
    assert.equal(R.sent, 0, '거래소로 간 주문 없음');
  } finally { R.P.stop(); R.W.done(); }
});
