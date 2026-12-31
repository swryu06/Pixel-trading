// 🛡 v228.216 서진 기각은 코드로 확인된 결함만 · ⚡ 압도적 신호 ×0.5 · 이유 글 · 안 산 이유 집계 · +5점↑ 실측
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const N = await import('../../app/js/neutcap.js'), M = await import('../../app/js/meetfloor.js'), B = await import('../../app/js/scorebonus.js'), C = await import('../../app/js/cncard.js'), S4 = await import('../../app/js/strong4.js');
const pick = o => ({ ticker: { price: 100, value24hKRW: 288e7 }, book: { spreadPct: 0.05 }, aw: [], ...o });
const V = ({ codes = ['sell_pressure'], on = [], hk = {}, neut = {} } = {}) => { const v = { AGGR: { approve: true }, CONS: { approve: false, onCodes: on, risk_codes: ['downtrend'] }, NEUT: { approve: false, risk_codes: codes, view: '매도 체결 우세', size_multiplier: 0.8, haiku: { verdict: 'reject' }, ...neut } };
  Object.defineProperty(v, 'hk', { value: { verdict: 'reject', rejects: ['NEUT', 'CONS'], changed: [], floor: '', size: null, plan: { target_price: 101 }, ...hk } }); return v; };
const ko = cs => cs.join('·');
test('결함 없으면 기각 → ×0.5 주의 · 서진이 더 작게 적으면 그 크기 · 압도적이면 ×0.5', () => {
  const v = V(); assert.deepEqual(N.ncApply({}, v, { score: 3, buy: 4, pick: pick(), ko }), { size: 0.5, fast: false, why: 'sell_pressure' });
  assert.equal(v.hk.verdict, 'modify'); assert.equal(v.hk.size, 0.5); assert.deepEqual(v.hk.rejects, ['CONS']); assert.equal(v.NEUT.approve, true); assert.match(v.NEUT.view, /^⚠ 주의.*매도 체결 우세/);
  assert.equal(N.ncApply({}, V({ neut: { haiku: { verdict: 'reject', size: 0.3 } } }), { score: 3, buy: 4, pick: pick() }).size, 0.3);
  const f = N.ncApply({}, V({ neut: { haiku: { verdict: 'reject', size: 0.3 } } }), { score: 6.4, buy: 5, pick: pick() }); assert.deepEqual([f.size, f.fast], [0.5, true]);
  assert.equal(N.ncFast(4, 5), true); assert.equal(N.ncFast(3.99, 5), false); assert.equal(N.ncFast(6, 4), false); assert.equal(N.ncFast(null, 5), false);
});
test('확인된 결함이면 압도적이어도 기각 그대로 · 이유에 결함이 적힘', () => {
  for (const [o, v, re] of [[{ hv: '해킹' }, V(), /큰 악재/], [{}, V({ on: ['thin_book'] }), /얇은 호가/], [{ pick: pick({ aw: [{ p: 100.5, k: 2e7 }] }) }, V(), /매도벽/]]) {
    const r = N.ncApply({}, v, { score: 6.4, buy: 7, pick: pick(), ko, ...o }); assert.match(r.fatal, re); assert.equal(v.hk.verdict, 'reject'); assert.match(N.ncWhy(v, ko), /확인된 결함.*매도 체결 우세/); }
  assert.equal(N.wallOn(pick({ aw: [{ p: 102, k: 9e9 }] }), 101), null, '목표 위 벽'); assert.equal(N.wallOn(pick({ aw: [{ p: 100.5, k: 9e6 }] }), 101), null, '5분 거래대금보다 작은 벽');
});
test('그대로 막음: 코드 바닥 · 서진 답 없음 · 끔 · 대기 작전의 공지 이유', () => {
  assert.equal(N.ncApply({}, V({ hk: { floor: '손익' } }), { score: 6, buy: 6, pick: pick() }), null);
  assert.equal(N.ncApply({}, V({ neut: { fb: 'timeout', haiku: undefined } }), { score: 6, buy: 6, pick: pick() }), null);
  assert.equal(N.ncApply({ neutCap: 'off' }, V(), { pick: pick() }), null); assert.equal(N.ncApply({}, V({ hk: { verdict: 'approve' } }), { pick: pick() }), null);
  assert.ok(N.ncApply({}, V({ codes: ['notice'] }), { pick: pick(), noNews: true }).fatal); assert.ok(N.ncApply({}, V({ codes: ['notice'] }), { pick: pick() }).size, '큰 악재가 아니면 뉴스는 기각 이유가 아님');
  assert.match(N.ncWhy(V({ neut: { fb: 'timeout' } })), /시간 초과/); assert.equal(N.ncWhy(V({ hk: { floor: 'x', codeFloor: { AGGR: { approve: false, risk_codes: ['a'] }, CONS: { approve: false, risk_codes: ['b'] } } } }), ko), '태오 a / 민호 b');
});
test('뉴스 경고 줄만 빠짐 · 회의 코드 연결 · 압도적 합의(💪)도 ×0.5 지킴', () => {
  assert.equal(N.ncStrip('a\n⚠ 뉴스 경고 (막지 않음): 월가 유동성 레이더\nb'), 'a\nb');
  const a = readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');
  assert.equal(a.match(/ncApply\(ctx\.cfg/g).length, 2); assert.ok(a.indexOf('ncApply(ctx.cfg, views, { score: top') < a.indexOf('reApply(ctx.cfg, views)')); assert.match(a, /riskTx, wait: null/);
  const r = { market: 'KRW-A', decision: 'BUY', pick: {}, ace: { confidence: 60 }, guard: { size_multiplier: 0.5 } }, q = { buy: 5, no: 1, sc: 5 };
  assert.equal(S4.s4Res({ ...r, ai: { nc: 2 } }, q).guard.size_multiplier, 0.5); assert.equal(S4.s4Res(r, q).guard.size_multiplier, 1);
});
test('매도벽 찾기: 가운데값 5배↑ · 500만 원↑ · 가까운 것부터', () => {
  const u = [1, 1, 1, 12, 1, 30, 1].map((k, i) => ({ ask_price: 100 + i, ask_size: k * 1e6 / (100 + i), bid_price: 99, bid_size: 1 }));
  assert.deepEqual(N.askWalls({ orderbook_units: u }), [{ p: 103, k: 12e6 }, { p: 105, k: 30e6 }]); assert.deepEqual(N.askWalls(null), []);
});
test('안 산 이유 집계: 합 = 사자 − 매수 · 한도는 나눠서 · 카드·폰 전달', () => {
  const o = (r, n = 1) => Array.from({ length: n }, () => ({ reason: r, meet: {} }));
  const d = { ace: 50, conf: 20, bk: { slot: 3 }, dv: 1 }, dr = M.mfDrops(d, [...o('size', 6), ...o('block', 5), ...o('fee', 2), ...o('buy', 8), ...o('zen', 9), { reason: 'size' }], { b: 7, nb: 6 });
  assert.equal(dr.reduce((s, x) => s + x[1], 0), 43); assert.deepEqual(Object.fromEntries(dr), { conf: 20, size: 6, b_slot: 3, b_oth: 2, fee: 2, nofill: 2, insp: 1, oth: 7 });
  assert.deepEqual(M.mfDrops({ ace: 3 }, [], { b: 5 }), []);
  assert.equal(M.blkOf('동시 보유 한도(3개)'), 'slot'); assert.equal(M.blkOf('현금이 모자라'), 'cash'); assert.equal(M.blkOf(''), 'oth');
  const x = M.mfIn({ ph: 'live', dr: [...dr, ['<b>', 3], ['__proto__', 1]] }); assert.deepEqual(x.dr, dr); assert.match(M.mfCard(x), /안 산 43건: 확신 기준·확신도 모자람 20건/);
});
test('다시 온 결과에 이유 글이 없어도 이름표 · 모르는 코드는 예전처럼', () => {
  const h = r => C.cnClean({ at: 1, wv: 1, rows: [{ m: 'KRW-A', nm: 'A', k: 1, ev: 1 }], none: [], out: { at: 2, r } })?.out?.ko;
  assert.match(h('risk'), /리스크/); assert.equal(h('zzz'), '');
});
test('+5점↑ 실측: 15줄이면 따로 · 모자라면 3.5점↑', () => {
  const now = Date.parse('2026-12-31T05:00:00Z'), row = (t, x, i) => ({ src: 'TEAM', total: t, xr: x, at: now - 86400e3 - i * 1e3 });
  const mk = n => [...Array(n)].map((_, i) => row(5.5, 0.2, i)).concat([...Array(20)].map((_, i) => row(3.6, 0, i)), [...Array(100)].map((_, i) => row(1, -0.2, i)));
  const a = B.sbBonus(5.5, B.sbBands(mk(15), now)), b = B.sbBonus(5.5, B.sbBands(mk(5), now)), c = B.sbBonus(3.6, B.sbBands(mk(15), now));
  assert.match(a.s, /^\+5점↑ 실측 n=15/); assert.equal(b.s, '실측 n=25'); assert.equal(c.s, '실측 n=35'); assert.ok(a.b > c.b);
});
