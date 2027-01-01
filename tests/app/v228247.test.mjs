// v228.247 유진 ML: Brier 점수 · 버전별 성적표 (기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const L = await import('../../app/js/yjml.js'), O = await import('../../app/js/courtopt.js'); const M = 60e3, A = Date.UTC(2026, 11, 28), C = { ...O.OPT_CONFIG, boot: 300 };
test('Brier: 손으로 센 값과 같음 · +면 평균보다 정확 · 값이 없으면 비움', () => {
  assert.deepEqual(L.mlBrier([{ p: 0.8, b: 0.5, d: 1 }, { p: 0.4, b: 0.5, d: -1 }]), { n: 2, b: 0.1, b0: 0.25, d: 0.15 }); assert.ok(L.mlBrier([{ p: 0.9, b: 0.5, d: -1 }]).d < 0); assert.equal(L.mlBrier([{ p: null, b: 0.5, d: 1 }, { p: 0.5, d: 1 }]), null);
});
test('Brier 판정: 진짜 맞히면 통과 · 아무 확률이면 운으로 표시', async () => {
  const mk = real => { const r = O.rng(4); return Array.from({ length: 200 }, () => { const p = r() < 0.5 ? 0.3 : 0.7, w = r() < (real ? p : 0.5); return { p, b: 0.5, cut: 0.5, d: w ? 0.5 : -0.5 }; }); };
  const g = await L.mlEval(mk(true), undefined, C), b = await L.mlEval(mk(false), undefined, C); assert.ok(g.br.d > 0 && g.br.p <= 0.05); assert.equal(g.j.ok, 1); assert.equal(b.j.ok, 0); assert.ok(b.br.p > 0.05); assert.equal((await L.mlEval(mk(true).slice(0, 30), undefined, C)).br.p, undefined);
});
test('성적표: 버전 한 줄씩 · 같은 거래로 앞 버전과 비교 · 거래가 빠져도 적어 둔 줄 유지', () => {
  const J = [1, -1].map(d => ({ v: 2, p: d > 0 ? 0.8 : 0.2, pp: 0.5, b: 0.5, cut: 0.5, d })), H = L.mlHist([{ v: 1, at: 1, t: 50, n: 9, win: 0.5, per: 1, d: 0.01 }, { v: 2, at: 2, t: 100 }], J, { v: 3, at: 3, n: 150 });
  assert.deepEqual([H[0].n, H[1].n, H[1].win, H[1].per, H[1].d, H[1].pd, H[2].n], [9, 2, 1, 100, 0.21, 0, 0]); assert.equal(L.mlLine(H[1]), 'v2 · 2건 · 승률 100% · 1만원당 +100.0원 · delta +0.210 (같은 거래를 v1이 봤다면 0.000)'); assert.match(L.mlLine(H[2]), /150건으로 배움/); assert.equal(L.mlHist(H, [])[1].n, 2);
});
test('고리 전체: 산 순간 예측 → 50건마다 v1·v2·v3 · 앞 모델 예측도 같이 저장 · 화면 · 보유는 그대로', async () => {
  mem.clear(); const r = O.rng(9), T = [], logs = [], eng = { cfg: { mode: 'live' }, st: { positions: [] }, log: x => logs.push(x), api: { ticks: async () => [], candles: async () => Array.from({ length: 60 }, (_, i) => ({ at: eng.t - (60 - i) * 5 * M, o: 100, h: 100.2, l: 99.9, c: 100, v: 1 })) } };
  for (let i = 0; i < 160; i++) { const at = eng.t = A + i * 20 * M, sl = 0.5 + (i % 5) * 0.2, pos = { id: 'p' + i, via: 'tk:ema', market: 'KRW-A', entry: 100, initStop: 100 - sl, stop: 100 - sl, target: 101, openedAt: at }, s0 = JSON.stringify(pos); eng.st.positions = [pos]; assert.equal(await L.mlTick(eng, () => T, at + 5e3), 'row'); assert.equal(JSON.stringify(pos), s0);
    const win = r() < (sl > 0.8 ? 0.8 : 0.2); T.push({ mode: 'live', via: 'tk:ema', pid: pos.id, market: 'KRW-A', opened: new Date(at).toISOString(), at: new Date(at + 10 * M).toISOString(), entry: 100, stopPct0: sl, targetPct0: 1, pct: win ? 0.5 : -0.5, pnl: win ? 50 : -50 }); eng.st.positions = []; if (i % 10 === 9) await L.mlTick(eng, () => T, at + 11 * M); }
  const Md = L.mlModel(), last = L.mlLog().at(-1); assert.deepEqual(Md.hist.map(h => h.v), [1, 2, 3]); assert.equal(Md.prev.v, 2); assert.ok(Md.hist[1].n >= 49 && Md.hist[1].d > 0 && Number.isFinite(Md.hist[1].pd)); assert.ok(last[8] >= 0 && last[9] > 0); assert.ok(Md.res.br.d > 0); assert.equal(logs.length, 3); assert.match(logs[2], /v3 배움 \(150건\) · 지난 모델 v2/);
  const h = L.mlHtml(); assert.match(h, /Brier.*평균보다 잘 맞힘/s); assert.match(h, /버전별 성적표 3개/); assert.ok(JSON.stringify(Md).length < 120e3);
});
