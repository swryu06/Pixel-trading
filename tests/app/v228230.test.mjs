// ⏳⏱ v228.230 급락 때 기다렸다 사기 · 20분 조기 정리 (연습) · 무덤칸 2개
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js'), W = await import('../../app/js/yjdipwait.js'), Q = await import('../../app/js/yjquit.js'), R = await import('../../app/js/zlabrec.js'), Z = await import('../../app/js/zlab.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kst = (h, m = 0, s = 0) => Date.UTC(2026, 0, 5, h, m, s) - 9 * 3600e3;

const T0 = kst(10, 0, 30), bar = (i, o, h, l, c) => ({ at: kst(10) + i * 60e3, o, h, l, c }), flat = n => Array.from({ length: n }, (_, i) => bar(i - n, 100, 100.05, 99.95, 100)), cost = { fee: 0.04, slip: 0.05 };
const P = (o = {}) => ({ t: T0, m: 'A', v: 'tk:st', e: 100, f: 1, sl: 0.5, tg: 1, mm: 5, st: 150, o: 100, c: 100, ...o });
test('⏳ 체결: 신호 뒤 체결은 안 봄 · 10초 체결강도 · 적으면 모름', () => {
  const k = (s, p, v, b) => ({ timestamp: T0 + s * 1e3, trade_price: p, trade_volume: v, ask_bid: b }); const x = W.dwTicks([k(5, 90, 99, 'ASK'), k(-1, 99.8, 2, 'ASK'), k(-3, 99.9, 1, 'BID'), k(-9, 100, 1, 'BID'), k(-20, 100.1, 50, 'BID'), k(-40, 101, 1, 'BID')], T0);
  assert.deepEqual(x, { st: 100, o: 100.1, c: 99.8 }); assert.equal(W.dwTicks([k(-1, 100, 1, 'BID')], T0).st, null); assert.equal(W.dwTicks([], T0).o, null);
});
test('⏳ 채점: 좋은 순간은 같음 · 급락이면 고가 돌파·아래꼬리 때만 · 안 나오면 안 산 것 · 못 산 지정가는 비움', () => {
  const dn = [...flat(15), bar(0, 100, 100, 99.6, 99.6), bar(1, 99.6, 99.6, 99.2, 99.2), bar(2, 99.2, 99.2, 98.8, 98.8), bar(3, 98.8, 98.8, 98.4, 98.4), ...Array.from({ length: 8 }, (_, i) => bar(4 + i, 98, 98, 97.9, 97.9))];
  assert.deepEqual(W.dwGrade(P(), dn, cost).slice(3), [0, -0.63, -0.63]); assert.deepEqual(W.dwGrade(P({ c: 99.7 }), dn, cost).slice(3), [1, -0.63, null]); assert.equal(W.dwGrade(P({ st: 80 }), dn, cost)[3], 2); assert.deepEqual(W.dwGrade(P({ st: 80, f: 0 }), dn, cost).slice(4), [null, null]);
  const up = [...flat(15), bar(0, 100, 100, 99.7, 99.7), bar(1, 99.7, 100.2, 99.7, 100.1), bar(2, 100.1, 101.2, 100.1, 101.1), ...Array.from({ length: 6 }, (_, i) => bar(3 + i, 101, 101, 101, 101))];
  assert.deepEqual(W.dwEntry(up, 15), { j: 16, e: 100 }); assert.equal(W.dwGrade(P({ st: 80 }), up, cost)[5], 0.87); assert.equal(W.dwEntry([...flat(3), bar(0, 100, 100, 99.5, 99.9), bar(1, 99.9, 99.95, 99.8, 99.8)], 3).e, 99.9);
  assert.equal(W.dwGrade(P(), dn.slice(0, 17), cost)?.[4], -0.63); assert.equal(W.dwGrade(P(), up.slice(0, 16), cost), null, '봉 모자람'); const s = W.dwStat([[1, 'A', 'x', 0, 1, 1], [2, 'A', 'x', 1, -0.6, null], [3, 'A', 'x', 2, 0.2, 0.4]]); assert.equal(s.n, 2); assert.equal(s.wait.n, 1); assert.ok(Math.abs(s.now.per + 20) < 1e-9 && Math.abs(s.wait.per - 20) < 1e-9);
});
test('⏳ 붙임: 매수 결과·인자 그대로 · 막힌 매수·하준은 안 적음 · 체결 조회가 멈춰도 매수는 안 기다림 · 보기만이면 안 씀', async () => {
  mem.clear(); W.dwReset(); const got = []; let hang = false, res = { pos: { id: 'p', entry: 100, tk: { mm: 5 } } }; const wait = () => new Promise(r => setTimeout(r, 10));
  class E { constructor() { this.cfg = {}; this.api = { ticks: () => (hang ? new Promise(() => {}) : Promise.resolve([])), candles: async () => [] }; } async codeBuy(...a) { got.push(a); return res; } tick() { return 7; } }
  W.dwInstall(E); W.dwInstall(E); const e = new E(), o = { m: 'KRW-A', via: 'tk:st', px: 100, stopPct: 0.4, slAct: 0.5, targetPct: 1 };
  assert.equal(await e.codeBuy(o, 1, 2), res); assert.deepEqual(got[0], [o, 1, 2]); await wait(); assert.deepEqual(W.dwLoad().pend.map(p => [p.m, p.f, p.sl, p.mm]), [['A', 1, 0.5, 5]]);
  await e.codeBuy({ ...o, via: 'hunt' }); await e.codeBuy({ ...o, add: {} }); res = { no: '막힘' }; await e.codeBuy(o); e.roOn = true; res = { miss: true, no: 'x' }; await e.codeBuy(o); await wait(); assert.equal(W.dwLoad().pend.length, 1);
  e.roOn = false; hang = true; assert.equal(await e.codeBuy(o), res); assert.equal(e.tick(), 7);
  const t = W.dwLoad().pend[0].t; W.dwReset(); await W.dwTick(e, t + 5 * 3600e3); assert.equal(W.dwLoad().pend.length, 0, '오래되면 버림'); mem.clear();
});
test('🪦 2연패 쉬기: 무덤에 성적만 · 되살리기 단추 없음 · 실험칸에 연습 카드', () => {
  const h = 3600e3, n = (i, m, d) => ({ m, a: kst(10) + i * h, c: kst(10) + i * h + 6e5, d }); const p = R.pxCalc('cd2', [n(0, 'A', -1), n(1, 'A', -1), n(2, 'A', -1), n(2.1, 'B', 1), n(5, 'A', 1)], {}); assert.equal(p.skip, 1); assert.equal(p.base.n, 5); assert.equal(p.alt.n, 4);
  const M = Z.zlabModel({ cfg: S.settings(), trades: [] }), g = Z.zlabHtml(M, 'grave'); assert.match(g, /2연패 3시간 쉬기/); assert.doesNotMatch(g, /data-id="cd2"/); assert.match(Z.zlabHtml(M), /급락 때 기다렸다 사기/); assert.equal(Z.gravePatch('cd2', true, {}), null);
  assert.match(read('app/js/simpass.js'), /yjdipwait\.js/); assert.match(read('app/sw.js'), /js\/yjdipwait\.js/); assert.match(read('app/js/simpass.js'), /yjquit\.js/); assert.match(read('app/sw.js'), /js\/yjquit\.js/); assert.match(g, /0\.35% 본절/); assert.doesNotMatch(g, /data-id="be35"/); assert.match(Z.zlabHtml(M), /20분 조기 정리/); assert.match(Z.zlabHtml(M), /쿼터 켈리 비교/);
});

const raw = (i, o, h, l, c, v = 1) => ({ candle_date_time_kst: new Date(kst(10) + i * 60e3 + 9 * 3600e3).toISOString().slice(0, 19), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_volume: v });
const run = (n, f) => W.dwBars(Array.from({ length: n + 30 }, (_, i) => f(i - 30)));
test('⏱ 빗썸 봉 모양 그대로 읽음 · 20분 값·최고·거래량·본절', () => {
  const n = { id: 'a', m: 'A', a: kst(10, 0, 30), c: kst(10, 40, 10), e: 100, ex: -0.5, d: -0.63 }, c = { fee: 0.04, slip: 0.05 };
  const quiet = run(45, i => (i < 0 ? raw(i, 100, 100, 100, 100, 10) : raw(i, 99.9, 99.95, 99.8, 99.9, 1)));
  assert.equal(quiet[0].v, 10); const r = Q.quRow(n, quiet, c); assert.deepEqual(r, [-0.23, -0.05, 0.1, null, null]); assert.ok(Q.quCut(r));
  const busy = Q.quRow(n, run(45, i => raw(i, 99.9, 99.95, 99.8, 99.9, 10)), c); assert.equal(busy[2], 1); assert.ok(!Q.quCut(busy)); assert.ok(Q.quCut(busy, false));
  const up = Q.quRow(n, run(45, i => (i === 5 ? raw(i, 100, 100.4, 100, 100.3) : raw(i, 100, 100, 99.9, 100))), c); assert.ok(!Q.quCut(up, false)); assert.equal(up[3], 0.02, '0.35 찍고 0.15 아래 → 본절');
  assert.equal(Q.quRow({ ...n, c: kst(10, 15) }, quiet, c)[0], null, '20분 전에 끝난 거래는 그대로'); assert.equal(Q.quRow(n, quiet.slice(40), c), null, '봉 모자람');
  assert.deepEqual(Q.quPairs([n, { id: 'z', d: 1 }], { a: r }), [{ d: -0.63, x: -0.23, cut: 1 }]);
  assert.equal(R.pxCalc('be35', [n], { qu: { a: up } }).alt.per > 0, true); assert.equal(R.pxCalc('be35', [n], { qu: {} }).base.n, 0);
});
test('⏱ 채우기: 새 거래부터 하나씩 · 봉 조회 실패 3번이면 넘김 · 보기만이면 안 씀 · 주문 함수 없음', async () => {
  mem.clear(); Q.quReset(); const t = kst(12), n = { id: 'a', m: 'A', a: kst(10, 0, 30), c: kst(10, 40, 10), e: 100, ex: -0.5, d: -0.63 }; S.save('yjlLog', [{ ...n, id: 'old' }, n]);
  let bars = Array.from({ length: 80 }, (_, i) => raw(i - 35, 100, 100, 99.9, 99.9)), args; const e = { cfg: {}, roOn: true, api: { candles: async (...a) => { args = a; return bars; } } };
  assert.equal(await Q.quTick(e, t), false); e.roOn = false; assert.equal(await Q.quTick(e, t), true); assert.deepEqual(args, ['KRW-A', 1, 200, '2026-01-05T10:42:00+09:00']); assert.deepEqual(Object.keys(Q.quLoad()), ['a']); assert.equal(await Q.quTick(e, t + 1e3), false, '20초에 하나');
  bars = []; for (let i = 1; i <= 3; i++) await Q.quTick(e, t + i * 21e3); assert.equal(Q.quLoad().old, 0); assert.equal(await Q.quTick(e, t + 999e3), false); mem.clear();
  for (const f of ['yjquit', 'yjdipwait']) assert.doesNotMatch(read(`app/js/${f}.js`), /\.buy\(|\.sell\(|\.close\(|broker|\bLLM\b/);
});
