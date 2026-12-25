// 🔧 v228 5회차 고침 (서버 앱 쪽): eq(자산 추정)는 시세마다 바뀌어도 250ms 마다 보내지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { memLS } = await import('./fakesrv.mjs');
const H = await import('../../app/js/srvhost.js');

test('5회차: 보유 중 시세 ±2원 → 1분 st 240번 → 몇 번만 · 보유가 바뀌면 바로 · 30초마다 eq · 0.1% 움직이면 바로', () => {
  let T = 1e12;
  const e = { cfg: { mode: 'live' }, prices: { 'KRW-XRP': 1000 }, st: { positions: [{ id: 'a', market: 'KRW-XRP', name: '리플', qty: 50, entry: 1000, stop: 980, target: 1020, openedAt: 1 }], day: {}, cash: 5e5, orderIntents: [] }, timer: 1,
    appEquity() { return 1e6 + (this.prices['KRW-XRP'] - 1000) * 50; }, equity() { return this.appEquity(); }, tick: async () => {}, reload() {}, start() {}, stop() {} };
  const out = [];
  const h = H.makeSrvHost({ engine: e, S: { settings: () => ({}), rawOf: () => '{}', storeIssue: {} }, ls: memLS({ 'pt.srvHost': '1' }), emit: f => out.push(f), ui: {}, setI: () => 0, now: () => T, trades: () => [] });
  h.emitLoop(); assert.equal(out.filter(f => f.t === 'st').length, 1, '처음엔 전부');
  out.length = 0;
  for (let i = 0; i < 240; i++) { T += 250; e.prices['KRW-XRP'] = 1000 + ((i * 7) % 5) - 2; h.emitLoop(); }
  const n = out.filter(f => f.t === 'st').length;
  assert.ok(n <= 3, `1분 st ${n}번 (예전 240)`);
  assert.ok(n >= 1, '30초마다는 eq 감');
  // 보유가 바뀌면 바로 (eq 도 같이)
  out.length = 0; T += 250; e.st.positions[0].stop = 990; h.emitLoop();
  assert.ok(out.find(f => f.t === 'st')?.d.pos, '보유 바뀜은 바로');
  // 0.1% 넘게 움직이면 바로
  out.length = 0; T += 250; e.prices['KRW-XRP'] = 1030; h.emitLoop();
  assert.equal(out.find(f => f.t === 'st')?.d.eq, 1e6 + 30 * 50);
  // snap 은 언제나 eq
  assert.equal(h.api.snap().eq, 1e6 + 30 * 50);
});

test('5회차: eqDue', () => {
  assert.equal(H.eqDue(100, null, 0, 0, false), true);
  assert.equal(H.eqDue(100, 100.05, 0, 1e3, false), false);
  assert.equal(H.eqDue(100, 100.2, 0, 1e3, false), true);
  assert.equal(H.eqDue(100, 100.05, 0, 30e3, false), true);
  assert.equal(H.eqDue(100, 100.05, 0, 1e3, true), true);
});
