// 🔁 v227 반복 검사 4회차: 진짜 서버 쪽(LeaseCtl · Mirror · lib.handle) + 진짜 앱 쪽(lease.js · sync.js · srvhost.js · bithumb.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { world, resp } from './v227world.mjs';
import { LeaseCtl } from '../../server/lease.mjs';
import { fnv2 } from '../../server/synccore.mjs';
import { srvStatus } from '../../app/js/srvhost.js';

const SELL = { market: 'KRW-B', side: 'ask', ord_type: 'market', volume: '2' };
const BUY = { market: 'KRW-B', side: 'bid', ord_type: 'price', price: '10000' };
const P1 = { id: 'P1', market: 'KRW-B', qty: 2, mode: 'live', entry: 100 };
const tryOrd = async (api, body) => { try { await api._do('POST', '/v1/orders', { body }); return 'sent'; } catch (e) { return `${e.kind}:${e.fence || ''}`; } };
const flush = async n => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };
const mirState = (W, st, e = 0) => { const raw = JSON.stringify(st); W.mirror.push({ items: [{ k: 'state', e, s: 1, kind: 'full', raw, h: fnv2(raw) }] }, { owner: 'server', epoch: e }); };

test('🔁 반복4 #1: 넘겨받은 뒤 뒤에서 큰 기록을 받는 동안(느린 망)에도 10초 살아 있음(hb)이 나감 → 보이고 매매 중인 폰을 서버가 죽음(T2-dead)으로 보고 빼앗지 않음', async () => {
  const W = world(); let ph; const ivs = []; const realSI = globalThis.setInterval;
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    let hang = null; const realFetch = W.fetch;
    W.fetch = async (u, i) => { if (/sync\/pull/.test(u) && !/keys=/.test(u) && hang) await hang.p; return realFetch(u, i); };
    ph = W.mkPhone();
    ph.S.save('state', { positions: [], orderIntents: [], day: { trades: 0 } });
    await ph.lease.checkFence();
    let rel; hang = { p: new Promise(r => { rel = r; }) };
    assert.equal(await ph.lease.request(), true);
    await ph.lease.pushAll(true);
    globalThis.setInterval = (fn, ms) => { ivs.push({ fn, ms }); return ivs.length; };
    try { ph.lease.start(); } finally { globalThis.setInterval = realSI; }
    const loop = ivs.find(x => x.ms === 10e3).fn;
    const res = [];
    for (let s = 0; s < 9; s++) { loop(); await flush(5); res.push(await tryOrd(ph.api, BUY)); await W.run(10e3); }
    assert.deepEqual(W.ctl.lease.grants.map(g => g.why), ['T1'], '서버가 넘겨받지 않음');
    assert.equal(W.ctl.lease.holder, 'phone');
    assert.ok(res.every(r => r === 'sent'), res.join(','));
    rel(); await flush(20);
  } finally { globalThis.setInterval = realSI; ph?.lease?.stop?.(); W.done(); }
});

test('🔁 반복4 #2: 폰이 주인 · runner 꺼짐(502) · 화면을 껐다 켬 → 손절 매도는 Caddy 예비로 나감 (새 매수는 막힘) · 그사이 서버가 넘겨받았으면 예비가 막음 (두 번 안 팜)', async () => {
  for (const srvTook of [false, true]) {
    const W = world();
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      const ph = W.mkPhone();
      ph.S.save('state', { positions: [P1], orderIntents: [] });
      await ph.lease.checkFence(); assert.equal(await ph.lease.request(), true);
      const real = W.fetch, mk = path.join(W.root, 'fence');
      if (srvTook) { ph.hidden = true; ph.lease.sleep(); await W.run(120e3); assert.equal(W.ctl.lease.holder, 'server'); }
      // runner 꺼짐: /srv/* → Caddy 502 'srv down' · /v1 주문은 8791 예비 (표시 파일 + 매도·취소만)
      const sent = [];
      W.fetch = async (u, i = {}) => {
        const p = new URL(u).pathname, m = i.method || 'GET';
        if (p.startsWith('/srv/')) return resp(502, 'srv down');
        if (p.startsWith('/v1/') && m !== 'GET') {
          const h = {}; for (const [k, v] of Object.entries(i.headers || {})) h[k.toLowerCase()] = String(v);
          const name = `${h['x-pt-owner']}-${h['x-pt-epoch']}-${h['x-pt-dev']}`;
          if (!existsSync(path.join(mk, name))) return resp(409, { error: { name: 'pt_fenced', message: 'runner down' } });
          if (!/^(ask|del)$/.test(h['x-pt-side'])) return resp(409, { error: { name: 'pt_nobuy', message: 'runner down' } });
          sent.push(h['x-pt-side']);
          return W.bithumb.handle(m, p, new URL(u).searchParams, JSON.parse(i.body || 'null'));
        }
        return real(u, i);
      };
      ph.hidden = true; ph.lease.sleep(); ph.hidden = false; await ph.lease.wake();
      for (let k = 0; k < 5; k++) { W.clk.t += 10e3; await ph.lease.beat(); }
      const r = await tryOrd(ph.api, SELL), b = await tryOrd(ph.api, BUY);
      if (!srvTook) {
        assert.equal(r, 'sent', '손절 매도는 나감'); assert.equal(ph.lease.canOrder(), true);
        assert.match(ph.lease.L.msg, /서버 프로그램 꺼짐/);
        assert.notEqual(b, 'sent', '새 매수는 예비가 막음');
        assert.deepEqual(sent, ['ask']);
      } else {
        assert.notEqual(r, 'sent', '서버가 넘겨받은 뒤면 예비가 막음'); assert.deepEqual(sent, []);
      }
      // runner 가 돌아오면 서버 답대로 (넘겨받았으면 놓음)
      W.fetch = real; W.clk.t += 10e3; await ph.lease.beat();
      assert.equal(ph.lease.holding, !srvTook);
    } finally { W.done(); }
  }
});

for (const how of ['down', 'fail']) test(`🔁 반복4 #3: 보기만 정책 · 서버가 가졌지만 매매를 못 함(${how === 'down' ? '서버 앱 꺼짐' : '넘겨받기 실패'}) → 보이는 폰이 받아 손절을 냄 · 서버가 못 맡는 동안 되돌려 주지 않음`, async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    W.ctl.persist({ ...W.ctl.lease, policy: 'view', polAt: 1 });
    const ph = W.mkPhone({ srvMode: 'view' });
    ph.S.save('settings', { mode: 'live' });
    ph.S.save('state', { positions: [P1], orderIntents: [], day: { trades: 1 } });
    mirState(W, { positions: [P1], orderIntents: [] }, W.ctl.lease.epoch);
    if (how === 'fail') W.srv.eng.takeover = () => { throw new Error('engine boom'); };
    await W.ctl.takeover('T6-test');
    assert.equal(W.ctl.lease.holder, 'server');
    if (how === 'down') { assert.equal(W.srv.lease.canOrder(), true); W.appUp = false; W.srv.lease.serverLease({ on: true, holder: 'server', epoch: W.ctl.lease.epoch, me: false }); }
    else assert.ok(W.ctl.takeFail);
    await ph.lease.checkFence();
    let first = null;
    for (let s = 0; s < 300; s++) {
      W.clk.t += 1000; await W.ctl.tick();
      if (s % 10 === 0) await ph.lease.beat().catch(() => {});
      await flush(30);
      if (first == null && ph.lease.canOrder()) first = s;
    }
    assert.equal(W.ctl.lease.holder, 'phone'); assert.ok(first != null && first <= 130, 'first ' + first);
    assert.equal(W.ctl.lease.grants.filter(g => g.holder === 'phone').length, 1, '놓고 받기를 되풀이하지 않음');
    assert.equal(await tryOrd(ph.api, SELL), 'sent');
  } finally { W.done(); }
});

for (const pol of ['off', 'handoff']) test(`🔁 반복4 #4: 주인 없음 + 보유 + 숨은 기기만 hb (${pol}) → 서버가 받음 (끔이면 손절·매도만) · 보이는 폰에게는 계속 양보`, async () => {
  for (const hidden of [true, false]) {
    const W = world({ status: true });
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      W.ctl.persist({ ...W.ctl.lease, policy: pol, polAt: 1 });
      mirState(W, { positions: [P1], orderIntents: [] });
      const ph = W.mkPhone({ srvMode: pol });
      ph.S.save('settings', { mode: 'live' });
      ph.S.save('state', { positions: [P1], orderIntents: [] });
      ph.hidden = hidden;
      await ph.lease.checkFence();
      for (let s = 0; s < 120 && W.ctl.lease.holder === 'none'; s++) { W.clk.t += 1000; await W.ctl.tick(); if (s % 10 === 0) await ph.lease.beat().catch(() => {}); await flush(10); }
      if (hidden) {
        assert.equal(W.ctl.lease.holder, 'server');
        if (pol === 'off') assert.equal(W.srv.eng.took.at(-1)?.scope, 'exit');
      } else { await flush(50); assert.equal(W.ctl.lease.holder, 'phone', '보이는 폰이 받음'); }
    } finally { W.done(); }
  }
});

test('🔁 반복4 #4b: 보이는 폰이 hb 는 보내는데 계속 못 받으면 (작은 기록 받기 실패) 60초 넘게 양보하지 않음', async () => {
  const W = world({ status: true });
  try {
    W.clk.t += 70e3; await W.ctl.pageOpened();
    W.ctl.persist({ ...W.ctl.lease, policy: 'handoff', polAt: 1 });
    mirState(W, { positions: [P1], orderIntents: [] });
    const D = 'c'.repeat(16);
    let took = null;
    for (let s = 0; s < 200 && W.ctl.lease.holder === 'none'; s++) {
      W.clk.t += 1000;
      if (s % 10 === 0) W.ctl.hb({ dev: D, epoch: W.ctl.lease.epoch, visible: true, ready: false, run: true, work: true, proto: 1, policy: 'handoff', polAt: 1 });
      await W.ctl.tick();
      if (W.ctl.lease.holder !== 'none') took = s;
    }
    assert.equal(W.ctl.lease.holder, 'server'); assert.ok(took >= 55 && took <= 90, 'took ' + took);
  } finally { W.done(); }
});

test('🔁 반복4 #5: 끔 정책 · 받은 뒤 한 번도 받아 넣지 못한 폰 · runner 가 다시 켜져도 서버가 다시 받음 (다시 켜기가 손절 공백을 영원히 만들지 않음) · 받아 넣은 폰은 그대로', async () => {
  for (const ready of [false, true]) {
    const W = world({ status: true });
    try {
      W.clk.t += 70e3; await W.ctl.pageOpened();
      W.ctl.persist({ ...W.ctl.lease, policy: 'off', polAt: 1 });
      mirState(W, { positions: [P1], orderIntents: [] });
      const D = 'b'.repeat(16);
      const hb = () => W.ctl.hb({ dev: D, epoch: W.ctl.lease.epoch, visible: true, ready, run: true, proto: 1, policy: 'off', polAt: 1 });
      hb(); assert.equal((await W.ctl.request({ dev: D, rev: 0 })).json.state, 'granted');
      hb();
      for (let s = 0; s < 300 && W.ctl.lease.holder !== 'server'; s++) {
        W.clk.t += 1000;
        if (s === 20) { W.ctl = new LeaseCtl(W.ctl.d).boot(); await W.ctl.pageOpened(); }
        if (s % 10 === 0 && !ready) hb();
        await W.ctl.tick();
      }
      assert.equal(W.ctl.lease.holder, ready ? 'phone' : 'server');
    } finally { W.done(); }
  }
});

test('🔁 반복4 #9: 서버 앱 상태 — 텔레그램 채팅 번호가 숫자 속에 있어도 올바른 JSON (숫자는 안 건드림) · 진짜 키는 글자 속에서 가림', () => {
  const chat = '143512345', key = 'BITHUMBKEY_abcdef123456';
  const engine = { st: { positions: [{ market: 'KRW-BTC', qty: 0.001, entry: 143512345, stop: 140000000 }], day: { realized: 0, startEquity: 0 } }, cfg: { mode: 'live', tgChat: chat, bithumbKey: key, tgToken: '12345:AAAAbbbbCCCCdddd' }, prices: { 'KRW-BTC': 143600000 }, equity: () => 3143512345, timer: 1 };
  const st = srvStatus(engine, { beat: 1714351234500, logs: [{ who: 'SYS', text: 'k=' + key + ' tok 12345:AAAAbbbbCCCCdddd', t: 1 }] });
  assert.equal(st.ok, true);
  assert.equal(st.positions[0].entry, 143512345); assert.equal(st.equity, 3143512345); assert.equal(st.beatAt, 1714351234500);
  const s = JSON.stringify(st);
  assert.doesNotMatch(s, /BITHUMBKEY_abcdef123456|AAAAbbbbCCCCdddd/);
});
