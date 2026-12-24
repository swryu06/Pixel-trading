// 🔁 v227 반복 검사 6회차 #1: 진짜 Engine + 진짜 store · 깨어날 때(wake) 점검 한 번 → 주인 잃음(lease) → 점검 없이 서버 기록 받아 넣음 → 엔진이 다시 읽어야 함
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const { Engine } = await import('../../app/js/engine.js');
const pos0 = (id, m) => ({ id, market: m, name: m.slice(4), qty: 1, entry: 1000, cost: 1000, stop: 990, target: 1100, openedAt: Date.now(), mode: 'live', scalp: true });

for (const soft of ['wake', 'check']) {
  test(`🔁 반복6 #1: 부드러운 보기만(${soft}) 중 점검 → 'lease' → 점검 없이 받아 넣음 → 엔진이 서버 보유(B)를 읽고 저장해도 B 그대로`, () => {
    const e = new Engine(new Proxy({}, { get: () => () => {} }));
    S.setLeaseHold('');
    S.saveState({ ...e.st, positions: [pos0('A', 'KRW-BTC')] });
    e.reload();
    S.setLeaseHold(soft); assert.equal(e.roTick(), true); assert.equal(e.roSoft, true);
    S.setLeaseHold('lease');
    S.importRaw('state', JSON.stringify({ ...e.st, positions: [pos0('B', 'KRW-XRP')] }));
    S.setLeaseHold('');
    if (e.roOn) e.roTick(); else e.reload(); // main.js onImported 의 옛 줄 그대로여도 엔진이 다시 읽음
    assert.deepEqual(e.st.positions.map(p => p.id), ['B']);
    e.save();
    assert.deepEqual(S.state().positions.map(p => p.id), ['B']);
  });
}

test('🔁 반복6 #1: wake 만 거치고(lease 없음) 다시 주인 → 이 폰 기록 그대로 (다시 읽지 않음 · 예전 동작)', () => {
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  S.setLeaseHold('');
  S.saveState({ ...e.st, positions: [pos0('A', 'KRW-BTC')] });
  e.reload(); e.roTick();
  S.setLeaseHold('wake'); e.roTick(); assert.equal(e.roSoft, true);
  e.st.positions[0].stop = 995; // 메모리에만 (부드러운 보기만은 다시 읽지 않음)
  S.setLeaseHold(''); e.roTick();
  assert.equal(e.st.positions[0].stop, 995);
});
