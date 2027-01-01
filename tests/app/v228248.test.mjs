// v228.248 유진 ML VWAP·5·9 EMA 값 · 정배열+VWAP 실험칸 · 2단계 심사 (기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const L = await import('../../app/js/yjml.js'), O = await import('../../app/js/courtopt.js'), Z = await import('../../app/js/zlab.js');
const M = 60e3, B5 = 5 * M, D0 = Date.UTC(2026, 11, 30, 15), C = O.OPT_CONFIG; // 한국 12/31 0시
const bar = (i, c, v = 1) => ({ at: D0 + i * B5, o: c, h: c, l: c, c, v });
test('VWAP 차이: 오늘 0시부터 · 거래량 무게 · 안 끝난 봉과 어제 봉은 안 씀 · 반쪽이면 비움', () => {
  const V = [bar(-2, 500, 99), bar(-1, 500, 99), bar(0, 100, 1), bar(1, 100, 1), bar(2, 104, 2)], at = D0 + 3 * B5 + 9e3, f = b => L.mlFeat({ bars: b, btc: [], ticks: [], px: 102, at });
  assert.equal(f([...V, bar(3, 999, 999)]).vw, 0); assert.equal(L.mlVwap(V, 103.02, at), 1); assert.equal(f(V.slice(3)).vw, null, '0시 봉이 없음'); assert.equal(f(V.slice(0, 4)).vw, null, '오늘 봉 3개 안 됨');
  assert.equal(L.mlVwap(V, 102, at + 4 * B5), null, '낡은 봉');
});
test('5·9 EMA: 손 계산과 같음 · 오르면 + · 봉이 모자라면 비움', () => {
  const V = Array.from({ length: 40 }, (_, i) => bar(i, 100 + Math.sin(i) + i * 0.1)), e = n => V.reduce((p, b) => (p == null ? b.c : p + (b.c - p) * 2 / (n + 1)), null), at = D0 + 40 * B5;
  assert.equal(L.mlEma(V, at), Math.round((e(5) / e(9) - 1) * 1e6) / 1e4); assert.ok(L.mlEma(V.map((b, i) => bar(i, 100 - i * 0.1)), at) < 0); assert.equal(L.mlEma(V.slice(-29), at), null);
});
test('예전 값은 봉을 더 받아도 같음 (60개만 봄)', () => {
  const r = O.rng(3), V = Array.from({ length: 200 }, (_, i) => { const c = 100 + r(); return { at: D0 + i * B5, o: c, h: c + r(), l: c - r(), c, v: r() }; }), at = D0 + 200 * B5 + 1e3, g = b => { const { vw, em, ...x } = L.mlFeat({ bars: b, btc: [], ticks: [], px: 100.5, at }); return x; };
  assert.deepEqual(g(V), g(V.slice(-60)));
});
test('봉 받기: 16:40 전은 한 번 · 뒤는 두 번 · 두 번째가 끊겨도 나머지 값은 저장 · 보유는 안 건드림', async () => {
  for (const [hour, calls, fail] of [[10, 1, 0], [20, 2, 0], [20, 2, 1]]) {
    mem.clear(); const at = D0 + hour * 3600e3 + 9e3; let n = 0; const pos = { id: 'a', via: 'tk:ema', market: 'KRW-A', entry: 101, initStop: 100, target: 103, openedAt: at }, s0 = JSON.stringify(pos);
    const eng = { cfg: { mode: 'live' }, st: { positions: [pos] }, api: { ticks: async () => [], candles: async (m, u, c, to) => { if (m === 'KRW-A') { n++; if (to && fail) throw new Error('끊김'); } const end = to ? Date.parse(to) : at; return Array.from({ length: c }, (_, i) => bar(Math.ceil((end - D0) / B5) - 1 - i, 100)); } } };
    assert.equal(await L.mlTick(eng, () => [], at + 1e3), 'row'); const f = L.mlLog()[0][3]; assert.equal(n, calls); assert.equal(f.vw, fail ? null : 1); assert.equal(f.em, 0); assert.ok(f.atr != null); assert.equal(JSON.stringify(pos), s0);
  }
});
test('실험칸: 둘 다 맞은 거래만 나눔 · 값 없는 옛 거래는 뺌 · 진짜 차이는 통과 · 아무거나면 기각', async () => {
  const mk = real => { const r = O.rng(8); return [{ d: 9, f: {} }, ...Array.from({ length: 160 }, () => { const vw = r() - 0.4, em = r() - 0.4, on = vw > 0 && em > 0; return { f: { vw, em }, d: r() < (real ? (on ? 0.8 : 0.2) : 0.5) ? 0.5 : -0.5 }; })]; };
  const g = await L.mlTrend(mk(true)), b = await L.mlTrend(mk(false)); assert.equal(g.n, 160); assert.equal(g.on.n + g.off.n, 160); assert.equal(g.j.ok, 1); assert.equal(g.j.two, 1); assert.equal(b.j.ok, 0);
  assert.equal((await L.mlTrend(mk(true).slice(0, 30))).j, undefined); assert.match(Z.trendHtml({ res: { t: g } }), /둘 다 맞음.*통과/s); assert.match(Z.trendHtml({ res: { t: b } }), /기각/); assert.match(Z.trendHtml({}), /모으는 중/);
});
test('2단계 심사: 유력한 것만 1만 번 · 최종은 2차 값 · 여러 후보 보정 그대로 · 통과선 5%', async () => {
  const r = O.rng(6), n = 120, X = Array.from({ length: n }, () => [(r() - 0.5) * 2 + 0.3, (r() - 0.5) * 2]), st = (ix, o) => { o.fill(0); for (const i of ix) for (let k = 0; k < o.length; k++) o[k] += X[i][k] / n; };
  const a = await O.bootMax(n, 2, st), b = await O.boot2(n, 2, st), c = await O.bootMax(n, 2, st, { ...C, boot: C.boot2, seed: C.seed + 101 }); assert.ok(a.p(0) <= 0.1 && a.p(1) > 0.1); assert.deepEqual([b.two(0), b.two(1)], [1, 0]); assert.equal(b.p(0), c.p(0)); assert.equal(b.p(1), a.p(1));
  const w = await O.boot2(n, 1, (ix, o) => { let s = 0; for (const i of ix) s += X[i][1]; o[0] = s / n; }); assert.equal(w.two(0), 0); assert.deepEqual([C.pMax, C.boot, C.boot2, C.near], [0.05, 1000, 10000, 0.1]); assert.equal(O.luckTx(0.0512, 1), '운일 확률 5.1% (1만 번 확인)'); assert.equal(O.luckTx(0.31, 0), '운일 확률 31%');
});
test('2단계여도 효과 없는 216개의 1등은 거의 안 통과', async () => {
  let ok = 0; for (let s = 1; s <= 12; s++) { const r = O.rng(s * 77), R = Array.from({ length: 90 }, (_, i) => ['KRW-' + i % 7, D0 + i * 18e6, (r() - 0.5) * 1.2, Array.from({ length: 36 }, () => [1, Math.round(((r() - 0.5) * 1.2 + 0.13) * 1000)]).flat(), [0, 0, 0, 0, 0, 0]]); const e = await O.optEval(R, { ...C, shuffle: 50, boot2: 3000 }); ok += e.top.some(x => x.ok) ? 1 : 0; } assert.ok(ok <= 2, String(ok));
});
