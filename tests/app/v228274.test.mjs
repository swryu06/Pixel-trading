// v228.274 🔧 스윙 엔진이 켜질 때 빗썸 시세를 몰아 받던 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), V = await import('../../app/js/swing.js');
const H = 3600e3, T0 = Date.UTC(2027, 0, 10, 3) + 20 * 60e3, kst = t => new Date(t + 9 * H).toISOString().slice(0, 19);
function mk(bad = () => false) {
  const A = { now: T0, log: [], at: [], live: 0, max: 0, n: 0 };
  const call = async (k, f) => { A.n++; A.log.push(k); A.at.push(performance.now()); A.live++; A.max = Math.max(A.max, A.live); await 0; A.live--; if (bad(A.n, k)) throw new Error('응답 없음'); return f(); };
  A.markets = () => call('mk', () => V.SW.coins.map(market => ({ market })));
  A.candles = (m, u, c, to) => call(`${m}|${u}|${to || ''}`, () => { const w = u === 'day' ? 24 * H : H, end = to ? Date.parse(to + '+09:00') - 1 : A.now, L = []; for (let t = Math.floor(end / w) * w; L.length < c; t -= w) L.push({ candle_date_time_kst: kst(t), high_price: 100, trade_price: 100, candle_acc_trade_price: 1e9 - V.SW.coins.indexOf(m) }); return L; });
  A.ticker = A.orderbook = async () => []; return A;
}
const eng = api => ({ cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, st: { positions: [] }, api, log() {} }), run = (e, t) => { e.api.now = t; return V.swTick(e, t); };
const wipe = p => { mem.clear(); V._swReset(p); };

test('한 번에 하나씩 · 요청 사이를 쉼', async () => {
  wipe(8); const e = eng(mk()); await run(e, T0); const d = e.api.at.slice(1).map((t, i) => t - e.api.at[i]);
  assert.equal(e.api.max, 1); assert.ok(Math.min(...d) >= 6, String(Math.min(...d))); assert.equal(Object.keys(V.swBook().seen).length, 8); assert.ok(V.SW.paceMs >= 300);
});
test('중간에 끊겨도 받은 것은 두고 이어 받음', async () => {
  wipe(); const a = eng(mk()); await run(a, T0); const all = a.api.n;
  wipe(); const e = eng(mk(n => n === 12 || n === 30 || n === 45)); let t = T0; for (let i = 0; i < 8; i++) { await run(e, t); t += 61e3 * (i + 1); }
  assert.equal(Object.keys(V.swBook().seen).length, 8); assert.ok(e.api.n <= all + 12, `${e.api.n} / ${all}`);
});
test('실패하면 1분 → 2분 → 5분 쉼', async () => {
  wipe(); const e = eng(mk(() => true)); for (let s = 0; s < 1800; s += 5) await run(e, T0 + s * 1e3); assert.ok(e.api.n >= 5 && e.api.n <= 9, String(e.api.n));
});
test('빗썸이 불안하면 요청 0 · 받는 도중이면 바로 멈춤', async () => {
  for (const x of [{ down: { why: 'x' } }, { apiFails: 1 }]) { wipe(); const e = Object.assign(eng(mk()), x); await run(e, T0); assert.equal(e.api.n, 0); }
  wipe(); let e; e = eng(mk(n => { if (n === 5) e.apiFails = 1; return false; })); await run(e, T0); assert.equal(e.api.n, 5);
  e.apiFails = 0; await run(e, T0 + 61e3); assert.equal(Object.keys(V.swBook().seen).length, 8, '돌아오면 이어서');
});
test('켠 뒤 3분은 안 받음', async () => {
  wipe(); class E { tick() { return 1; } } V.swInstall(E); const e = Object.assign(new E(), eng(mk())), real = Date.now; let t = T0; Date.now = () => t;
  try { for (; t < T0 + V.SW.bootMs; t += 5e3) e.tick(); await new Promise(r => setTimeout(r, 20)); assert.equal(e.api.n, 0); e.tick(); await new Promise(r => setTimeout(r, 50)); assert.ok(e.api.n > 0); } finally { Date.now = real; }
  assert.ok(V.SW.bootMs < V.SW_RISK.lateMs, '신호 10분 안에는 켜짐');
});
test('손절·목표 규칙은 그대로', () => { assert.deepEqual([V.SW_RISK.stopPct, V.SW_RISK.maxOpen, V.SW_RISK.krw], [3, 4, 10000]); assert.ok(!/buyMarket|buyLimit|sellMarket|sellLimit/.test(readFileSync(new URL('../../app/js/swing.js', import.meta.url), 'utf8'))); });
