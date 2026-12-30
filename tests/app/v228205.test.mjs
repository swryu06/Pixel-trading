// 🚀 v228.205 유진 급등 추격 막기
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), G = await import('../../app/js/yjguard.js'), T = await import('../../app/js/techrun.js'), V = await import('../../app/js/viewdata.js');
const C = S.DEFAULT_SETTINGS, MIN = 60e3, NOW = Math.floor(Date.now() / MIN) * MIN + 20e3;
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// back[i] = i분 전에 시작한 봉의 종가
const bars = f => Array.from({ length: 30 }, (_, i) => 30 - i).map(k => ({ t: kst(Math.floor(NOW / MIN) * MIN - k * MIN), c: f(k) }));
const rt = (f, at = NOW - 5e3, bid = 102) => ({ ...T.tkRt(), ob: { 'KRW-A': { bid, ask: bid * 1.0005, sp: 0.05, at: NOW } }, B: { 'KRW-A': { bars: bars(f), at } } });
const no = (R, cfg = {}) => T.tkNo({ cfg: { ...C, mode: 'live', ...cfg }, st: { positions: [], day: {} }, prices: {} }, T.tkLoad(), R, { id: 'st', m: 'KRW-A' }, NOW);
const clr = () => mem.delete('pt.' + G.SG.key);
test('🚀 5분 +2% 부터 막음 · 1.9%는 통과', () => {
  clr(); assert.match(no(rt(() => 100)), /급등 추격 안 함 \(5분 \+2\.0%/); assert.equal(no(rt(() => 100, NOW - 5e3, 101.9)), '');
});
test('🚀 15분 +4% 부터 막음 (5분은 조용해도) · 3.9%는 통과 · 내린 코인 통과', () => {
  const f = k => (k >= 15 ? 100 : 104); clr();
  assert.match(no(rt(f, NOW, 104)), /15분 \+4\.0%/); assert.equal(no(rt(k => (k >= 15 ? 100 : 103.9), NOW, 103.9)), ''); assert.equal(no(rt(() => 110)), '');
});
test('🚀 5분 전 = 5분 전에 이미 끝난 봉 (막 끝난 봉·미래 자료 안 씀)', () => {
  const R = rt(k => (k <= 5 ? 102 : 100)); assert.equal(Math.round(G.runUp(R.B['KRW-A'], 102, NOW).u5), 2);
  assert.equal(G.runUp(rt(k => (k <= 6 ? 102 : 100)).B['KRW-A'], 102, NOW).u5, 0);
});
test('🚀 봉이 없거나 낡으면 안 막음 · 이상한 값도 조용', () => {
  assert.equal(no(rt(() => 100, NOW - 3 * MIN)), ''); const R = rt(() => 100); R.B = {}; assert.equal(no(R), '');
  for (const b of [null, {}, { bars: [], at: NOW }, { bars: [{ t: 'x', c: 1 }], at: NOW }, { bars: [{ c: 0 }], at: NOW }]) assert.equal(G.runUp(b, 100, NOW), null);
});
test('🚀 기록만·끔은 안 막음 · 같은 코인 10분 한 번 · 카드·서버 보기', () => {
  clr(); const R = rt(() => 100); assert.equal(no(R, { tkSurge: 'off' }), ''); assert.equal(G.surgeRows().length, 0);
  assert.equal(no(R, { tkSurge: 'shadow' }), ''); assert.deepEqual(G.surgeRows().map(x => x.slice(1)), [['KRW-A', 'st', 2, 2, 0]]);
  no(R); no(R); assert.equal(G.surgeRows().length, 1); assert.equal(V.viewOk(G.SG.key), true);
  assert.match(G.ygCard2(C, [], NOW), /켬 · 최근 24시간 1번 막음/); assert.ok(!/NaN|undefined/.test(G.ygCard2({}, [], NOW)));
});
test('🚀 다른 이유(꺼 둔 신호 등)가 먼저면 급등으로 안 셈', () => {
  clr(); assert.match(T.tkNo({ cfg: { ...C, mode: 'live' }, st: { positions: [], day: {} }, prices: {} }, T.tkLoad(), rt(() => 100), { id: 'adx', m: 'KRW-A' }, NOW), /꺼 둔 신호/); assert.equal(G.surgeRows().length, 0);
});
