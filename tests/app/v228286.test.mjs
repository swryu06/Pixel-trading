// 🔧 v228.286 회의가 봉을 거꾸로 읽던 것: 진짜 빗썸 답(최신 먼저) → Bithumb.candles → 민재·기찬·지훈 숫자까지 통째로
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { Bithumb } = await import('../../app/js/bithumb.js'), C = await import('../../app/js/crew4.js'), O = await import('../../app/js/meetone.js');
// 빗썸 원본: 최신 봉이 맨 앞 · dir −1 이면 내리는 중 · 0번은 만들어지는 봉
const raw = (n, dir, now = 1000, step = 0.01) => Array.from({ length: n }, (_, i) => { const c = now * (1 - dir * step * i), o = now * (1 - dir * step * (i + 1)); return { candle_date_time_kst: new Date(Date.UTC(2027, 0, 2) - i * 6e4).toISOString().slice(0, 19), opening_price: o, trade_price: c, high_price: Math.max(o, c), low_price: Math.min(o, c), candle_acc_trade_price: i === 0 ? 9e6 : 1e6 }; });
const api = (dir, step) => new Bithumb({}, async u => { const n = +new URL(u).searchParams.get('count'); return { ok: true, status: 200, text: async () => JSON.stringify(raw(n, dir, 1000, step)) }; });

test('민재: 오르면 찬성 쪽 · 내리면 반대 쪽 · 만들어지는 봉은 빠지고 가장 가까운 닫힌 봉이 끝', async () => {
  C.c4Reset(); const u = await C.histOf(api(1), 'KRW-U'), d = await C.histOf(api(-1), 'KRW-D');
  assert.equal(u.c4.length, 10); assert.equal(u.d1.length, 20); assert.ok(Math.abs(u.c4.at(-1) - 990) < 1e-6); assert.ok(Math.abs(u.c4[0] - 900) < 1e-6); assert.ok(Math.abs(u.d1.at(-1)[1] - 990) < 1e-6);
  const A = C.crewA({ px: 1000, ...u }), B = C.crewA({ px: 1000, ...d }); assert.ok(A.x.s4 > 0 && A.x.s1 > 0); assert.equal(A.vote, 1); assert.ok(B.x.s4 < 0 && B.x.s1 < 0); assert.equal(B.vote, -1);
});
test('기찬: 비트코인 50일 평균 위/아래 · 15분 급락은 마이너스로 읽고 막음', async () => {
  C.c4Reset(); const d = await C.btcOf(api(-1, 0.002)); assert.equal(d.up50, false); assert.ok(d.r15 <= -2, String(d.r15)); assert.equal(C.crewD({ r5: 0, btc15: d.r15, btc50: d.up50 }).veto, 'CRASH');
  C.c4Reset(); const u = await C.btcOf(api(1, 0.002)); assert.equal(u.up50, true); assert.ok(u.r15 > 2); assert.equal(C.crewD({ r5: 0, btc15: u.r15, btc50: u.up50 }).veto, null);
  C.c4Reset(); assert.equal((await C.btcOf({ candles: async () => raw(5, 1).reverse() })).r15, null, '봉이 모자라면 모름');
  C.c4Reset();
});
test('지훈: 지금 1분 급락을 바로 봄 (두 번 확인 뒤 매도 회의) · 20분 전 급락은 안 봄', async () => {
  const mk = at => Array.from({ length: 21 }, (_, i) => ({ opening_price: 1000, trade_price: i === at ? 985 : 1000, high_price: 1000, low_price: i === at ? 985 : 999, candle_acc_trade_price: i === at ? 9e6 : 1e6 }));
  const see = async at => { mem.clear(); O.moReset(); const sold = [], pos = { id: 'p' + at, market: 'KRW-A', name: 'A', entry: 1000, maxPx: 1000, qty: 20, cost: 20000, stop: 980, target: 1030, openedAt: Date.now() - 6e5 };
    const B = new Bithumb({}, async u => ({ ok: true, status: 200, text: async () => JSON.stringify(/candles/.test(u) ? mk(at) : []) })), eng = { cfg: { upbit: false, binance: false, feePct: 0.04, slippagePct: 0.05 }, api: B, prices: {}, btcHist: [], ui: { say() {} }, st: { positions: [pos] }, save() {}, sellOrAsk: async (p, why) => { sold.push(why); } };
    const t = Date.now(); await O.moWatch(eng, pos, 999.5, t); const first = O.moBook().rows.length; await O.moWatch(eng, pos, 999.5, t + 21e3); return { first, sig: O.moBook().rows.flatMap(r => r.triggered_signals) }; };
  const a = await see(0), b = await see(20); assert.equal(a.first, 0, '첫 번째는 확인만'); assert.ok(a.sig.includes('JH_TREND_BREAK'), JSON.stringify(a)); assert.deepEqual(b.sig, [], '20분 전 급락을 지금 일로 안 봄');
});
