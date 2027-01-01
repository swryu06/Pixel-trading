// v228.245 청문회실 비교 엔진 · 유진 ML · 빈 공간(FVG) (보기·기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const O = await import('../../app/js/courtopt.js'), L = await import('../../app/js/yjml.js'), F = await import('../../app/js/yjfvg.js');
const M = 60e3, A = Date.UTC(2026, 11, 28), C = { ...O.OPT_CONFIG, boot: 300, shuffle: 200 };
const bars = (a, f, n = 241) => Array.from({ length: n }, (_, i) => { const o = f(i), c = f(i + 1); return { at: a + (i + 1) * M, o, h: Math.max(o, c), l: Math.min(o, c), c }; });
const T = (o = {}) => ({ id: 'x', m: 'KRW-A', a: A, e: 100, sl: 0.5, tg: 1, d: -0.5, ...o }), K = O.optCombos(), at = (s, t, h) => K.findIndex(c => c.s === s && c.t === t && c.h === h);
const val = (r, k) => { const c = K[k], m = r[3][c.q * 2]; return (m > 0 && m <= c.h ? r[3][c.q * 2 + 1] : r[4][c.l]) / 1000; };

test('비교 줄: 216개 · 손절은 원래보다 안 넓어짐 · 추적 · 보유시간 · 봉이 비면 안 셈', () => {
  assert.equal(K.length, 216);
  const dn = O.optRow(T(), bars(A, i => 100 - i * 0.01)); assert.ok(Math.abs(val(dn, at(0.8, 0, 240)) + 0.5) < 0.02, '손절 0.8% 후보도 원래 0.5% 에서 나감'); assert.ok(Math.abs(val(dn, at(0.3, 0, 240)) + 0.3) < 0.02);
  const up = O.optRow(T(), bars(A, i => (i < 80 ? 100 + i * 0.03 : 102.4 - (i - 80) * 0.03))); assert.equal(val(up, at(0, 0, 240)), 1); const tr = val(up, at(0, 0.6, 240)); assert.ok(tr > 1.7 && tr < 1.85, String(tr)); assert.ok(val(up, at(0, 0.6, 20)) < 0.65);
  assert.equal(O.optRow(T(), bars(A, () => 100, 60)), null); assert.equal(O.optRow(T({ sl: 0 }), bars(A, () => 100)), null);
});
const mk = (n, f, seed = 3) => { const r = O.rng(seed), R = []; for (let i = 0; i < n; i++) { const d = f(r, i); R.push(['KRW-' + i % 7, A + i * 5 * 3600e3, d.act, Array.from({ length: 36 }, (_, q) => [1, Math.round((d.x(q) + 0.13) * 1000)]).flat(), [0, 0, 0, 0, 0, 0]]); } return R; };
test('판사: 효과 없는 216개의 1등은 기각 · 진짜 효과는 통과 · 앞 절반만 좋으면 기각 · 같은 기록이면 같은 판결', async () => {
  const noise = await O.optEval(mk(150, r => ({ act: (r() - 0.5) * 1.2, x: () => (r() - 0.5) * 1.2 })), C); assert.ok(noise.top[0].per > 2, '1등은 좋아 보임'); assert.ok(noise.top.every(x => !x.ok)); assert.ok(noise.luck > 0);
  const good = await O.optEval(mk(150, r => { const b = (r() - 0.5) * 1.2; return { act: b, x: q => (q === 4 ? b + 0.4 : b + (r() - 0.5) * 0.2) }; }), C); assert.equal(good.top[0].ok, 1); assert.equal(good.top[0].q, 4);
  const half = await O.optEval(mk(150, (r, i) => { const b = (r() - 0.5) * 0.4; return { act: b, x: q => (q === 4 ? b + (i < 75 ? 1 : -0.1) : b) }; }), C); assert.match(half.top[0].no.join(), /뒤 절반/);
  assert.equal((await O.optEval(mk(20, () => ({ act: 0, x: () => 0 })), C)).few, 1);
  const a = await O.optEval(mk(80, r => ({ act: r(), x: () => r() })), C, { now: 1 }), b = await O.optEval(mk(80, r => ({ act: r(), x: () => r() })), C, { now: 1 }); assert.deepEqual(a, b);
});
test('빗썸 1분봉을 받아 줄을 쌓고 비교 · 연결 오류로는 안 버림 · 주문 함수 없음', async () => {
  mem.clear(); O.optReset(); const J = Array.from({ length: 62 }, (_, i) => ({ mode: 'live', via: 'tk:ema', pid: 'p' + i, market: 'KRW-A', opened: new Date(A + i * 3600e3).toISOString(), at: new Date(A + i * 3600e3 + 20 * M).toISOString(), entry: 100, stopPct0: 0.5, targetPct0: 1, pct: i % 2 ? 0.3 : -0.5 }));
  let fail = 1; const eng = { api: { candles: async (m, u, n, to) => { if (fail) throw new Error('끊김'); const t = Date.parse(to); return Array.from({ length: 200 }, (_, i) => ({ at: t - (i + 1) * M, o: 100, h: 100.1, l: 99.9, c: 100 })); } } }; let now = A + 40 * 86400e3; const step = () => O.optTick(eng, () => J, now += 31e3);
  for (let i = 0; i < 6; i++) assert.equal(await step(), 'retry'); assert.equal(Object.keys(O.optRows()).length, 0); fail = 0;
  let r; for (let i = 0; i < 70; i++) { r = await step(); if (r === 'eval') break; } assert.equal(O.optLoad().res.n >= 60, true); assert.match(O.optHtml(), /기각/); assert.ok(JSON.stringify(O.optRows()).length / 62 < 600);
});
test('무덤칸 사유: 3연패 뒤 48시간 안 거래 vs 나머지 (숫자는 일지에서만)', () => {
  const J = [-1, -1, -1, 0.5, 0.2].map((d, i) => ({ mode: 'live', via: 'desk', pid: 'r' + i, market: 'KRW-A', opened: new Date(A + i * 3600e3).toISOString(), at: new Date(A + i * 3600e3 + M).toISOString(), entry: 1, stopPct0: 1, targetPct0: 1, pct: d }));
  const x = O.rotStat(J); assert.deepEqual([x.n, x.rn], [1, 4]); assert.match(O.rotText(x), /1건이 1만원당 \+50\.0원.*미적용 확정/); assert.ok(!/12\.5원/.test(fs.readFileSync(new URL('../../app/js/zlab.js', import.meta.url), 'utf8')));
});

const B5 = 5 * M, b5 = (i, o, h, l, c, v = 1) => ({ at: A + i * B5, o, h, l, c, v }), flat = n => Array.from({ length: n }, (_, i) => b5(i, 100, 100.05, 99.95, i % 2 ? 100.02 : 99.98));
const gap = () => [...flat(25), b5(25, 100, 101.2, 100, 101.1), b5(26, 101.1, 101.4, 100.7, 101.3)]; // 빈 공간 100.05~100.7
test('빈 공간(FVG): 첫 눌림 양봉만 · 이미 눌렸거나 바닥이 깨지면 안 삼 · 저가 먼저', () => {
  const hit = [...gap(), b5(27, 100.5, 100.9, 100.4, 100.8)], z = F.fvHit(hit, A + 28 * B5); assert.ok(z && z.lo === 100.05 && z.hi === 100.7);
  assert.equal(F.fvHit([...gap(), b5(27, 100.9, 100.95, 100.4, 100.5)], A + 28 * B5), null); assert.equal(F.fvHit([...hit, b5(28, 100.5, 100.9, 100.4, 100.8)], A + 29 * B5), null); assert.equal(F.fvHit([...gap(), b5(27, 100.5, 100.9, 99.9, 100.8)], A + 28 * B5), null); assert.equal(F.fvHit(flat(40), A + 40 * B5), null);
  assert.equal(F.fvIn(gap(), 100.4), 1); assert.equal(F.fvIn(gap(), 101), 0); const pl = F.fvPlan(100.8, 100.05); assert.ok(pl.sl > 0.7 && pl.sl < 1.2); assert.equal(F.fvPlan(103, 100.05), null);
  const p = { t: A + 20e3, m: 'KRW-A', e: 100, sl: 0.5, tg: 0.75, s: A }; assert.equal(F.fvStep(p, [b5(0, 100, 101, 99.9, 100), b5(1, 100, 101, 99, 100)], A + 2 * B5).done.pct, -0.5); assert.equal(F.fvStep(p, [b5(0, 100, 101, 99.9, 100), b5(1, 100, 101, 99.9, 100)], A + 2 * B5).done.pct, 0.75); assert.ok(F.fvStep(p, Array.from({ length: 25 }, (_, i) => b5(i, 100, 100.1, 99.9, 100)), A + 25 * B5).done);
});
test('ML 값: 산 뒤 체결·안 끝난 봉은 안 씀 · 모르면 비움', () => {
  const t = A + 30 * B5 + 90e3, X = [...gap(), b5(27, 100.5, 100.9, 100.4, 100.8), b5(28, 100.8, 101, 100.6, 100.9), b5(29, 100.9, 101, 100.6, 100.9, 3), b5(30, 1, 999, 1, 999, 999)], tk = (s, b) => ({ timestamp: t + s * 1e3, trade_price: 100, trade_volume: 1, ask_bid: b });
  const f = L.mlFeat({ bars: X, btc: Array.from({ length: 31 }, (_, i) => b5(i, 100, 100, 100, 100 + i * 0.1)), ticks: [...[-50, -40, -30].map(s => tk(s, 'BID')), tk(-20, 'ASK'), tk(-10, 'ASK'), tk(5, 'BID'), tk(6, 'BID'), tk(-90, 'BID')], px: 100.4, sl: 0.5, tg: 1, at: t });
  assert.equal(f.buy, 60); assert.ok(f.rng < 5 && f.atr < 2); assert.ok(f.vr > 2.9 && f.vr < 3.1); assert.equal(f.bt, 1); assert.equal(f.fvg, 1); assert.deepEqual(Object.keys(f), L.ML_FEATS.map(x => x[0]));
  const g = L.mlFeat({ bars: [], btc: [], ticks: null, px: 100, at: t }); assert.equal(g.buy, null); assert.equal(g.bt, null);
});
test('ML 재학습: 50건마다 · 산 순간 예측만 채점 · 잘 맞으면 통과, 아무거나면 기각 · 600건 넘어도 계속', async () => {
  const r = O.rng(5), J = []; let Md = {}, tr = 0; const run = async real => { J.length = 0; Md = {}; tr = 0; for (let i = 0; i < 320; i++) { const buy = Math.round(r() * 100), w = real ? r() < (buy > 50 ? 0.8 : 0.2) : r() < 0.45; const f = { buy, atr: r(), rng: r(), vr: r(), bt: 0, b1h: 0, fvg: 0, h: i % 24, sl: 0.5, tg: 1 }; J.push({ id: 'i' + i, a: A + i * 1e6, c: A + i * 1e6 + 1, f, p: L.rfProb(Md, f), cut: Md.cut ?? null, d: w ? 0.6 : -0.5 }); const N = L.mlTrain(J, Md, A + i * 1e6 + 2); if (N) { Md = N; tr++; } } return L.mlEval(J, L.ML_CONFIG, C); };
  const good = await run(true); assert.equal(tr, 6); assert.equal(good.n, 270); assert.ok(good.hi.win > good.lo.win + 0.3); assert.equal(good.j.ok, 1); const bad = await run(false); assert.equal(bad.j.ok, 0);
  assert.ok(JSON.stringify(Md).length < 60e3); assert.equal(L.mlTrain(Array.from({ length: 600 }, (_, i) => ({ f: {}, d: i % 2 ? 1 : -1, c: i < 540 ? 1 : 9 })), { n: 600, v: 9, at: 5 }) != null, true);
});
test('ML 고리: 실전 유진 보유만 한 번 저장 · 오래된 보유·다른 직원은 안 함 · 보유는 안 건드림', async () => {
  mem.clear(); const now = A + 100 * B5, pos = [['a', 'tk:ema', now - 5e3], ['b', 'hunt', now - 5e3], ['c', 'desk', now - 10 * M]].map(([id, via, openedAt]) => ({ id, via, openedAt, market: 'KRW-A', entry: 100, stop: 99.5, target: 101 })), s0 = JSON.stringify(pos);
  const eng = { cfg: { mode: 'live' }, st: { positions: pos }, api: { candles: async () => Array.from({ length: 60 }, (_, i) => b5(40 + i, 100, 100.1, 99.9, 100)), ticks: async () => [] } };
  assert.equal(await L.mlTick(eng, () => [], now), 'row'); await L.mlTick(eng, () => [], now + 1e4); assert.deepEqual(L.mlLog().map(r => r[0]), ['a']); assert.equal(JSON.stringify(pos), s0); assert.match(L.mlHtml(), /첫 학습까지 50건/);
  eng.cfg.mode = 'dry'; eng.__ml = null; assert.equal(await L.mlTick(eng, () => [], now), '');
});
test('주문 기능과 안 이어짐 · sw.js 에 새 파일', () => {
  const sw = fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  for (const f of ['courtopt', 'yjfvg', 'yjml']) { const s = fs.readFileSync(new URL(`../../app/js/${f}.js`, import.meta.url), 'utf8'); assert.ok(!/broker|\.buy\(|\.sell\(|\.close\(|llm|claude/i.test(s), f); assert.ok(sw.includes(`'js/${f}.js'`)); }
});
