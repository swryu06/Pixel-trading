// v228.250 시완 실전 2가지: 추격 매수 상시 차단 · 심사 3번째 자리 분산
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hotWhy, chaseCut, hourRets, corrOf, mixThird } from '../../app/js/simgate.js';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const P = (name, sf = {}, x = {}) => ({ market: 'KRW-' + name, name, sf, f: {}, ...x });
const CTX = (picks, x = {}) => ({ cfg: { chartScalp: 'on', style: 'scalp' }, dpr: { via: 'meet' }, ...x, snap: { scalpRef: true, picks, ...(x.snap || {}) } });
test('🚪 기준 셋: 초과·이상 경계 · 값이 없으면 안 막음', () => {
  assert.equal(hotWhy(P('A', { ret30m: 1, vsVwap60mPct: 0.8, m5: { rsi14: 67.9 } })), '');
  assert.match(hotWhy(P('A', { ret30m: 1.01 })), /30분/);
  assert.match(hotWhy(P('A', { vsVwap60mPct: 0.81 })), /VWAP/);
  assert.match(hotWhy(P('A', { m5: { rsi14: 68 } })), /RSI/);
  assert.equal(hotWhy(P('A')), ''); assert.equal(hotWhy(null), '');
});
test('🚪 최근 성적과 상관없이 정기 회의에서 늘 뺌 · 하락 추세만으로는 안 뺌', () => {
  const said = [], c = CTX([P('HOT', { ret30m: 3 }), P('OK', { ret30m: 0.2 }), { ...P('DN'), f: { trend1h: 'down' } }]);
  const cut = chaseCut(c, { say: (w, t) => said.push(t) });
  assert.deepEqual(cut.map(([p, v]) => [p.name, v.kind]), [['HOT', 'gate']]);
  assert.deepEqual(c.snap.picks.map(p => p.name), ['OK', 'DN']); assert.equal(said.length, 1);
});
test('🚪 예외 그대로: 지금 분석·앞당긴 회의·재회의·스윙·⚙ 끔 · 기대 넘은 차트 자리', () => {
  for (const x of [{ dpr: { via: 'manual' } }, { dpr: { via: 'surge' } }, { prior: {} }, { cfg: { meetGate: false } }, { snap: { scalpRef: null } }]) { const c = CTX([P('HOT', { ret30m: 3 })], x); assert.equal(chaseCut(c).length, 0); assert.equal(c.snap.picks.length, 1); }
  const c = CTX([P('SU', { ret30m: 3 }, { su: { id: 'bo', ev: 5 } }), P('LOW', { ret30m: 3 }, { su: { id: 'bo', ev: -5 } })]);
  assert.deepEqual(chaseCut(c).map(([p]) => p.name), ['LOW']);
});
const NOW = Date.parse('2027-01-01T12:02:00+09:00');
const bars = (f, n = 20) => Array.from({ length: n }, (_, i) => ({ t: new Date(NOW - 120e3 - (n - i) * 300e3 + 324e5).toISOString().slice(0, 19), close: 100 * (1 + f(i)) }));
const up = i => 0.01 * Math.sin(i), dn = i => -0.01 * Math.sin(i), md = i => 0.01 * Math.cos(i);
const B = { A: bars(up), B: bars(up), C: bars(up), D: bars(md), E: bars(dn) }, c = (m, cs = 2) => ({ market: m, name: m, cs });
const opt = { barsOf: m => B[m], now: NOW, grp: b => (b.cs > 1 ? 0 : 1) };
test('🔀 겹침 계산: 같은 흐름 1 · 반대 −1 · 봉이 모자라거나 안 움직이면 null · 안 끝난 봉은 안 씀', () => {
  assert.ok(corrOf(hourRets(B.A, NOW), hourRets(B.B, NOW)) > 0.99); assert.ok(corrOf(hourRets(B.A, NOW), hourRets(B.E, NOW)) < -0.99);
  assert.equal(corrOf(hourRets(B.A, NOW), hourRets(bars(up, 5), NOW)), null); assert.equal(corrOf(hourRets(B.A, NOW), hourRets(bars(() => 0), NOW)), null);
  const live = [...B.A, { t: new Date(NOW - 120e3 + 324e5).toISOString().slice(0, 19), close: 999 }];
  assert.deepEqual([...hourRets(live, NOW)].at(-1)[0] + 300e3 <= NOW, true);
});
test('🔀 1·2위 그대로 · 3위만 덜 겹치는 코인 · 개수·구성 그대로', () => {
  const r = mixThird([c('A'), c('B'), c('C'), c('D'), c('E')], opt);
  assert.deepEqual(r.cands.map(x => x.market), ['A', 'B', 'E', 'C', 'D']); assert.equal(r.rec.to.market, 'E');
});
test('🔀 못 재면 점수순 그대로 · 낮은 묶음은 못 올라옴 · 걸러질 후보는 자리를 안 씀', () => {
  const o = [c('A'), c('B'), c('C'), c('E')];
  assert.equal(mixThird(o, { ...opt, barsOf: () => null }).cands, o); assert.equal(mixThird(o, { ...opt, barsOf: () => { throw new Error('x'); } }).cands, o);
  assert.equal(mixThird(o.slice(0, 3), opt).rec, null);
  const low = [c('A'), c('B'), c('C'), c('E', 0.5)]; assert.equal(mixThird(low, opt).cands, low);
  const r = mixThird([c('X', 2), c('A'), c('B'), c('C'), c('E')], { ...opt, isCut: b => b.market === 'X' });
  assert.deepEqual(r.cands.map(x => x.market), ['X', 'A', 'B', 'E', 'C']);
});
test('🔌 회의에 연결됨 · 주문·손절 코드는 안 부름', () => {
  const a = read('app/js/agents.js'); assert.match(a, /chaseCut\(ctx, io\)/); assert.match(a, /od \? mixOd\(spOd\(odPick\(/); assert.match(a, /barsOf: spBarsOf/);
  assert.doesNotMatch(read('app/js/simgate.js'), /broker|stopPct|sizeKRW|fetch\(/); assert.match(read('app/sw.js'), /js\/simgate\.js/);
});
