// 📊 v228.209 주식 성적표 (숫자는 지어낸 예시)
import test from 'node:test'; import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const X = await import('../../app/js/stkscore.js'), L = await import('../../app/js/stocklivectl.js');
const us = on => ({ v: 2, live: { on }, trades: [{ side: 'buy', sym: 'SPXL', usd: 100 }, { side: 'sell', sym: 'SPXL', netPct: 10, pnl: 5, usd: 55 }, { side: 'sell', sym: 'SPXL', netPct: -4, pnl: -2, usd: 48 }, { side: 'sell', sym: 'NVDL', netPct: 25, usd: 125 }], w: { core: { SPXL: { qty: 2, avgCost: 10 } } }, px: { SPXL: { c: 11 } } });
const kr = { v: 'kr1', px: { '091160': 1100 }, bk: { live: { sl: { '091160': { qty: 3, cost: 3000 } } }, shadow: { sl: {} } }, journal: [{ ev: 'exit', mode: 'live', t: '091160', pnl: -300, pnlPct: -1 }, { ev: 'entry', mode: 'live', t: '091160' }, { ev: 'exit', mode: 'shadow', t: '229200', pnl: 500, pnlPct: 2 }] };
const db = { stockLive: us(true), stockMock: us(false), stockKr: kr }, load = (k, d) => db[k] ?? d;
test('📊 장부 → 종목별 승률·평균·손익 · 보유 중 따로', () => {
  const v = X.ssBuild(load);
  assert.deepEqual([v.us.live, v.us.n, v.us.w, v.us.pnl, v.us.open, v.us.hold], [1, 3, 2, 28, 2, 1]); assert.deepEqual(v.us.by[0], ['NVDL', 1, 1, 25, 25]);
  assert.deepEqual([v.kr.n, v.kr.w, v.kr.pnl, v.kr.open], [1, 0, -300, 300]); assert.deepEqual([v.sh.n, v.sh.pnl], [1, 500]);
  assert.equal(X.ssBuild((k, d) => (k === 'stockLive' ? us(false) : load(k, d))).us.live, 0, '실전 꺼짐 = 모의 장부');
});
test('📊 폰: 숫자·아는 종목만 · sl 길 그대로 · 깨진 값도 안 죽음', () => {
  const v = X.ssBuild(load); assert.deepEqual(X.ssIn(JSON.parse(JSON.stringify(v))), v);
  assert.deepEqual(L.slIn({ on: true, sc: v }).sc, v); assert.equal(L.slIn({ on: true }).sc, null);
  assert.deepEqual(X.ssIn({ us: { n: 'x', by: [['<b>', 1], null, ['VOO', 1, 1, null, 'a']] } }).us.by, [['VOO', 1, 1, null, 0]]);
  assert.deepEqual(X.ssBuild(() => { throw new Error('x'); }), { us: null, kr: null, sh: null });
});
test('📊 카드 글', () => {
  const h = X.ssCard(X.ssBuild(load), { st: { n: 2, win: 50, avg: -0.5 } });
  assert.match(h, /미국 \(🔴 실전\)/); assert.match(h, /−300원/); assert.match(h, /\+\$28\.00/); assert.match(h, /승률 50%/); assert.doesNotMatch(h, /undefined|NaN|null/);
  assert.match(X.ssCard(null), /새 버전/); assert.doesNotMatch(X.ssCard({ us: null, kr: null, sh: null }), /undefined|NaN/);
});
