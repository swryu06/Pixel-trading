// 🔓 v228.89 노이즈 손절 위험 통째로 풀기 (🌏 바이낸스 선행만): 15건 · 비용 빼고 평균 +0.05% 넘음 · 나빠지면 되돌림
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const U = await import('../../app/js/upgate.js');
const { NREL, noiseRelOf, noiseRelLine, nrIn, gateLimits, upGateCheck, UPGATE } = U;

let t0 = 1e12;
// 노이즈 하나로만 막힌 신호 (노이즈 % 는 칸 55~70 을 훌쩍 넘는 85 · 한 칸 방식으론 못 풂)
const NB = (ret, o = {}) => ({ at: t0++, m: 'KRW-X', kind: 'binance', ok: false, tags: ['noise'], why: ['최근 2시간이면 85%가 20분 안에 손절선(−0.5%)을 건드림'], ret, info: { noise: 85, spread: 0.1 }, ...o });
const PASS = (ret, noise = 85, o = {}) => ({ at: t0++, m: 'KRW-Y', kind: 'binance', ok: true, tags: [], ret, info: { noise, spread: 0.1 }, ...o });
const rt = 0.2;
// net = ret − 0.1(호가) − 0.2(왕복) → ret 0.5 면 +0.2
const good = n => [...Array(n)].map(() => NB(0.5));

test('🔓 바이낸스 선행: 노이즈만으로 막힌 신호 15건 · 비용 빼고 평균 +0.05% 넘으면 풀림 → 문턱이 노이즈로 안 막음', () => {
  const list = good(15), r = noiseRelOf(list, rt, 'binance');
  assert.deepEqual(r, { n: 15, avg: 0.2, need: 15, on: true });
  assert.equal(U.looseOf('noise', list, rt, 'binance').loosened, false, '한 칸 방식은 85% 라 못 풂 (원인)');
  const lim = gateLimits(list, rt, 'binance');
  assert.equal(lim.noiseMax, NREL.off); assert.ok(lim.why.some(w => /노이즈 손절 위험 풀림 \(15건 평균 \+0\.2%\)/.test(w)));
  // 1분봉: 매 봉 저가가 손절선 아래 → 노이즈 100%
  const c1 = [...Array(60)].map(() => ({ close: 100, low: 98, high: 100 }));
  const arg = { kind: 'binance', lead: { usualGapPct: 2, gapPct: 0, up1m: 1 }, sf: { m5: { rsi14: 50, atrPct: 0.4 } }, c1, rtPct: rt };
  assert.ok(upGateCheck(arg).why.some(w => /손절선/.test(w)), '기본은 막음');
  const g = upGateCheck({ ...arg, lim });
  assert.equal(g.info.noise, 100); assert.ok(!g.why.some(w => /손절선/.test(w))); assert.equal(g.ok, true);
});

test('🔓 문턱: 14건이면 안 풂 · 평균 +0.05% 이하면 안 풂 · 다른 이유가 같이 걸린 신호·넓힌 감시(w)·채점 전은 안 셈', () => {
  assert.equal(noiseRelOf(good(14), rt, 'binance').on, false);
  assert.equal(noiseRelOf(good(14), rt, 'binance').n, 14);
  assert.equal(noiseRelOf([...Array(15)].map(() => NB(0.35)), rt, 'binance').on, false, '평균 +0.05 딱이면 안 풂');
  assert.equal(noiseRelOf([...Array(15)].map(() => NB(0.36)), rt, 'binance').on, true);
  const mixed = [...good(14), NB(0.5, { tags: ['noise', 'spread'] }), NB(0.5, { w: 1 }), NB(null), NB(0.5, { info: { spread: 0.1 } })];
  assert.equal(noiseRelOf(mixed, rt, 'binance').n, 14);
  assert.equal(noiseRelOf(mixed, rt, 'binance').on, false);
  // 노이즈가 기본 기준 아래인 통과 신호는 안 셈 (원래도 안 막혔을 신호)
  assert.equal(noiseRelOf([...good(14), PASS(0.5, 30)], rt, 'binance').n, 14);
});

test('🔓 바이낸스 선행만: 업비트 선행 · 박스 돌파는 같은 기록이어도 안 풂 · 다른 이유(꺾임·호가·매도벽·체결)는 그대로', () => {
  const asKind = k => good(20).map(e => ({ ...e, kind: k }));
  assert.equal(noiseRelOf(asKind('upbit'), rt, 'upbit'), null);
  assert.equal(noiseRelOf(asKind('breakout'), rt, 'breakout'), null);
  assert.equal(gateLimits(asKind('upbit'), rt, 'upbit').noiseMax, UPGATE.noiseMax);
  assert.equal(gateLimits(asKind('breakout'), rt, 'breakout').noiseMax, UPGATE.noiseMax);
  assert.equal(noiseRelOf(asKind('upbit'), rt, 'binance').n, 0, '바이낸스 판단에 업비트 기록을 안 섞음');
  const lim = gateLimits(good(15), rt, 'binance');
  assert.equal(lim.spreadMax, UPGATE.spreadMax); assert.equal(lim.askHeavy, UPGATE.askHeavy);
  const c1 = [...Array(60)].map(() => ({ close: 100, low: 98, high: 100 }));
  const g = upGateCheck({ kind: 'binance', lead: { usualGapPct: 2, gapPct: 0, up1m: 1 }, fade: 0.9, sf: { m5: { rsi14: 50, atrPct: 0.4 } }, c1, book: { spreadPct: 0.6, imbalance: -0.9 }, fake: { buyPct: 20 }, rtPct: rt, lim });
  assert.ok(g.why.some(w => /꺾임/.test(w))); assert.ok(g.why.some(w => /호가 차이/.test(w))); assert.ok(g.why.some(w => /매도벽/.test(w))); assert.ok(g.why.some(w => /체결/.test(w)));
  assert.ok(!g.why.some(w => /손절선/.test(w)));
});

test('🔓 되돌림: 풀린 뒤 노이즈 높은데 통과한 신호도 같이 셈 (최근 30건) → 나빠지면 다시 막음', () => {
  const list = good(15);
  assert.equal(noiseRelOf(list, rt, 'binance').on, true);
  // 풀린 뒤 통과 신호 15건이 비용 빼고 −0.5% → 최근 30건 평균 (0.2 − 0.5)/2 = −0.15 → 되돌림
  const after = [...list, ...[...Array(15)].map(() => PASS(-0.2))];
  const r = noiseRelOf(after, rt, 'binance');
  assert.equal(r.n, 30); assert.equal(r.on, false); assert.ok(r.avg < 0);
  assert.equal(gateLimits(after, rt, 'binance').noiseMax, UPGATE.noiseMax);
  // 오래된 좋은 기록은 30건 창 밖으로 밀림 (예전 기록에 끝없이 기대지 않음)
  const old = [...good(40), ...[...Array(30)].map(() => PASS(0.2))];
  assert.equal(noiseRelOf(old, rt, 'binance').n, 30); assert.equal(noiseRelOf(old, rt, 'binance').on, false);
  // 다시 좋아지면 다시 풀림
  assert.equal(noiseRelOf([...after, ...[...Array(30)].map(() => PASS(0.6))], rt, 'binance').on, true);
});

test('🔓 카드 줄 · 서버 → 폰 모양 검사', () => {
  assert.equal(noiseRelLine({ n: 7, avg: 0.12, need: 15, on: false }), '노이즈 손절 위험만으로 막힘 7/15 · 평균 +0.12%');
  assert.equal(noiseRelLine({ n: 0, avg: null, need: 15, on: false }), '노이즈 손절 위험만으로 막힘 0/15');
  assert.equal(noiseRelLine({ n: 22, avg: -0.3, need: 15, on: false }), '노이즈 손절 위험만으로 막힘 15/15 · 평균 -0.3%');
  assert.match(noiseRelLine({ n: 18, avg: 0.2, need: 15, on: true }), /^🔓 노이즈 손절 위험 풀림 · 최근 18건 평균 \+0\.2%/);
  assert.equal(noiseRelLine(null), ''); assert.equal(noiseRelLine(undefined), '');
  assert.deepEqual(nrIn({ n: 3, avg: 0.123, need: 15, on: true, x: 'junk' }), { n: 3, avg: 0.12, need: 15, on: true });
  assert.equal(nrIn('x'), null); assert.equal(nrIn({ n: -1 }), null);
  assert.deepEqual(nrIn({ n: 2, avg: 'a', on: 'yes' }), { n: 2, avg: null, need: 15, on: false });
  assert.ok(JSON.stringify(nrIn({ n: 1e9, avg: 1.23456, need: 1e9, on: true })).length < 60, '서버 바이트 작게');
});

test('🔓 서버 stSlice nr → 폰 viewer nrView → 🚧 카드 (서버 보기면 서버 값)', async () => {
  const H = await import('../../app/js/srvhost.js');
  const { save } = await import('../../app/js/store.js');
  save('upGate', good(15)); U.nrOutReset(); // 🔧 v228.92 nr 30초 묶음
  const sl = H.stSlice({ st: { positions: [], day: {} }, cfg: { mode: 'paper', feePct: 0.04, slippagePct: 0.06 } }, { now: Date.now() });
  assert.deepEqual(sl.nr, { n: 15, avg: 0.2, need: 15, on: true });
  assert.ok(JSON.stringify(sl.nr).length < 60);
  const src = f => readFileSync(new URL(`../../app/js/${f}`, import.meta.url), 'utf8');
  assert.match(src('srvhost.js'), /nr: \(\(\) => \{ try \{ return nrOut\([^,]+, now\)/); // 🔧 v228.92 30초 묶음 (upgate nrOut)
  assert.match(src('upgate.js'), /const v = nrIn\(noiseRelOf\(upGateLog\(\), rtPct, 'binance'\)\)/);
  assert.match(src('viewer.js'), /st\.nrView = M\.nr \? nrIn\(M\.nr\)/);
  assert.match(src('main.js'), /kk === 'binance' \? \(\(\) => \{ try \{ const l = noiseRelLine\(S\.srvView\(\) \? engine\.st\?\.nrView : noiseRelOf\(/);
});
