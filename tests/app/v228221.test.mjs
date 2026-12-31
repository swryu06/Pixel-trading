// 👔 v228.221 승우 조건부 바로 실전
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/acecond.js');
const T0 = Date.UTC(2026, 11, 31, 7, 0, 0), DAY = 86400e3, none = { trades: () => [], preds: () => [] };
const tk = (n, px, now) => Array.from({ length: n }, (_, i) => ({ timestamp: now - (n - i) * 1000, trade_price: px, trade_volume: 1, ask_bid: 'BID' }));
const res0 = (o = {}) => ({ market: 'KRW-A', name: '에이', decision: 'HOLD', reason: 'ace', acd: { k: 'priceAbove', op: '>=', v: 1003, ttl: 5 }, pick: { ticker: { price: 1000 } }, plan: { stop_price: 990, target_price: 1015 }, ace: { decision: 'HOLD', confidence: 55 }, guard: { size_multiplier: 0.8 }, ...o });
const eng = px => { const props = [], said = []; return Object.assign({ cfg: { feePct: 0.04, slippagePct: 0.05 }, st: { positions: [], waits: [] }, buyN: 0, timer: 1, props, said, ui: { say: (w, t) => said.push(t), busy() {} }, save() {}, needConf: () => 65, api: { ticks: async () => tk(10, px, T0), orderbook: async () => [], candles: async () => [] }, async propose(r) { props.push(r); return 'buy'; } }, C.acMethods); };

test('저장된 연습 상태(증명 전·쉬는 중)여도 바로 실전 · 첫 점검에서 한 번 옮김', () => {
  for (const st of [null, { ph: 'shadow' }, { ph: 'rest', until: T0 + DAY }]) {
    mem.clear(); if (st) S.save(C.AC.st, st);
    assert.equal(C.acLive({ aceCond: 'auto' }, T0), true);
    assert.match(C.acTick({}, none, T0).say, /바로 실전/); assert.equal(C.acState().from, T0); assert.equal(C.acTick({}, none, T0 + 1), null);
  }
  assert.equal(C.acLive({ aceCond: 'shadow' }, T0), false); assert.equal(C.acLive({ aceCond: 'off' }, T0), false);
});
test('옮긴 뒤 거래만 셈 · 20건 손해면 3일 연습', () => {
  mem.clear(); C.acTick({}, none, T0);
  const tr = d => Array.from({ length: 20 }, (_, i) => ({ mode: 'live', pct: -0.3, at: new Date(T0 + d + i).toISOString(), ai: { acd: 1 } }));
  assert.equal(C.acTick({}, { trades: () => tr(-DAY), preds: () => [] }, T0 + 5), null);
  assert.match(C.acTick({}, { trades: () => tr(100), preds: () => [] }, T0 + 1e5).say, /3일/); assert.equal(C.acLive({}, T0 + 2e5), false);
});
test('조건 닿으면 ×0.5 까지로 실제 매수 · 손절 같은 %', async () => {
  for (const [g, w] of [[0.8, 0.5], [0.25, 0.25]]) {
    mem.clear(); const e = eng(1004); e.acAdd(res0({ guard: { size_multiplier: g } }), T0); await e.acTickE(T0 + 11e3);
    assert.equal(e.props.length, 1); assert.equal(e.props[0].guard.size_multiplier, w);
    assert.ok(Math.abs(e.props[0].plan.stop_price / 1004 - 0.99) < 1e-9);
  }
});
test('큰 악재·목표 앞 매도벽이면 안 삼 · 매도벽 소진 조건은 그 벽을 다시 안 봄', async () => {
  mem.clear(); const e = eng(1004); e.acAdd(res0({ board: [{ market: 'KRW-A', hv: '상장폐지' }] }), T0); await e.acTickE(T0 + 11e3);
  assert.equal(e.props.length, 0); assert.equal(C.acLog()[0].out, 'fatal');
  const wall = { ticker: { price: 1000, value24hKRW: 1e8 }, aw: [{ p: 1010, k: 5e7 }] };
  mem.clear(); const e2 = eng(1004); e2.acAdd(res0({ pick: wall }), T0); await e2.acTickE(T0 + 11e3); assert.equal(e2.props.length, 0);
  mem.clear(); const e3 = eng(1004); const r = res0({ pick: wall, acd: { k: 'wallEaten', op: '>=', v: 80, ttl: 5 } }); e3.acAdd(r, T0);
  assert.equal(await e3.acGo(e3.acOn[0], 1004, T0), 'buy'); assert.equal(e3.props.length, 1);
});
test('대기 작전·작게 사기를 안 줄임 (⚙ waitGo 끔이면 예전처럼 조건만)', () => {
  mem.clear(); assert.equal(C.acSolo({}), false); assert.equal(C.acSolo({ waitGo: 'off' }), true); assert.equal(C.acSolo({ waitGo: 'off', aceCond: 'shadow' }), false);
  assert.match(readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8'), /return acSolo\(ctx\.cfg\)/);
});
