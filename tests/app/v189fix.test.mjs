// 🔧 v189 검사 반영: 1년 시험 정직한 비교 · 거름이 규칙 칸을 다 없애지 않음 · BTC 늦은 값 · BTC 붙인 엿보기 검사 · 다음 봉이 바로 다음 ·
//  📕 시험 목록에서 빠진 규칙은 오답노트 아님 · 저장 실패해도 빈 구간 안 생김 · 실패하는 코인이 다른 코인을 막지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const C = await import('../../app/js/chartcache.js');
const Y = await import('../../app/js/yeartest.js');
const A = await import('../../app/js/autopsy.js');

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const NOW = Date.parse('2026-12-22T03:07:00Z');
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
function history(u, n, endMs, seed = 7) {
  const r = rng(seed), out = [], end = Math.floor(endMs / (u * 60e3)) * u * 60e3;
  let p = 1000;
  for (let i = n - 1; i >= 0; i--) {
    const t = end - i * u * 60e3, o = p, c = o * (1 + (r() - 0.5) * 0.012), hi = Math.max(o, c) * (1 + r() * 0.003), lo = Math.min(o, c) * (1 - r() * 0.003);
    out.push({ t: kst(t), open: o, high: hi, low: lo, close: c, value: 1e7 * (0.5 + r()) });
    p = c;
  }
  return out;
}
const raw = b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1, candle_acc_trade_price: b.value });
function mockApi(hist, log = [], bad = new Set()) {
  return { log, async candles(m, u, count, to = '') {
    log.push({ m, u, to });
    if (bad.has(m)) throw new Error('404 not found');
    const H = hist[`${m}|${u}`] || [];
    const lim = to ? Date.parse(String(to).slice(0, 19) + '+09:00') : Infinity;
    return H.filter(b => Date.parse(b.t + '+09:00') < lim).slice(-count).reverse().map(raw);
  } };
}
const colsOf = (bars, m = 'KRW-X') => Object.assign(C.unpack([C.pack(bars)]), { u: 15, m });

test('🧪 무작위로 막는 규칙은 1년 시험을 통과 못 함 (대용 매수 평균이 비용 때문에 마이너스여도)', () => {
  const r = rng(5), ps = Array.from({ length: 650 }, (_, i) => ({ at: i, net: -0.19 + gauss(r) * 0.6, netW: 0 }));
  let pass = 0;
  for (let k = 0; k < 20; k++) {
    const rr = rng(100 + k), sk = new Set(ps.filter(() => rr() < 0.3).map(p => p.at));
    const rule = { id: `rnd${k}`, skip: t => sk.has(t.at) };
    const x = Y.yrRuleTest(rule, ps.map(p => ({ ...p, t: { at: p.at } })));
    assert.ok(x.gain > 0, '예전 조건(막은 비율 × −평균)만이면 통과하던 것');
    if (x.st === 'pass') pass++;
  }
  assert.ok(pass <= 1, `무작위 규칙 ${pass}/20 통과`);
  // 진짜 나쁜 순간을 막는 규칙은 통과 (막힌 평균 < 남긴 평균 · t ≥ 2 · 두 절반 모두)
  const good = ps.map((p, i) => ({ ...p, net: i % 4 === 0 ? p.net - 0.5 : p.net, t: { at: p.at, bad: i % 4 === 0 } }));
  const g = Y.yrRuleTest({ id: 'g', skip: t => t.bad }, good);
  assert.equal(g.st, 'pass', g.why); assert.ok(g.t >= A.HONEST.passT && g.bm < g.km);
  // 실제 1년 봉에서 고른 대용 매수로도 (무작위 걸음 6코인)
  let cands = [];
  for (let s = 0; s < 6; s++) { const X = colsOf(history(15, 6000, NOW, 40 + s).slice(0, -1), `KRW-R${s}`), F = Y.featAll(X); cands = cands.concat(Y.candOf(X, F, null, 0.18)); }
  const up = Y.pickProxies(cands, []).ps;
  assert.ok(up.length >= Y.YR.minP, `${up.length}`);
  let p2 = 0;
  for (let k = 0; k < 10; k++) { const rr = rng(900 + k), sk = new Set(up.filter(() => rr() < 0.3).map(p => `${p.m}|${p.at}`)); if (Y.yrRuleTest({ id: 'r', skip: t => t.k && sk.has(t.k) }, up.map(p => ({ ...p, t: { ...p.t, k: `${p.m}|${p.at}` } }))).st === 'pass') p2++; }
  assert.ok(p2 <= 1, `실제 봉 무작위 규칙 ${p2}/10 통과`);
});

test('🧪 오르는 중 흉내 거름이 시험할 규칙 칸을 다 없애지 않음 (EMA20 아래 · 1시간 하락 · 거래대금 적음)', () => {
  let cands = [];
  for (let s = 0; s < 3; s++) { const X = colsOf(history(15, 6000, NOW, 60 + s).slice(0, -1), `KRW-Q${s}`), F = Y.featAll(X); cands = cands.concat(Y.candOf(X, F, null, 0.18)); }
  const ps = Y.pickProxies(cands, []).ps;
  for (const id of ['emaDn', 'down1h', 'val1']) {
    const r = A.RULES.find(x => x.id === id);
    assert.equal(ps.filter(p => r.skip(p.t)).length, 0, `${id}: 예전 거름이면 해당 0`);
    const alt = Y.pickProxies(cands, [], Y.YR_FREE[id]).ps;
    assert.ok(alt.filter(p => r.skip(p.t)).length >= Y.YR.minBlock, `${id}: 그 칸을 안 거르면 해당 순간이 생김`);
  }
  const map = Y.yrRules(ps, { emaDn: Y.pickProxies(cands, [], Y.YR_FREE.emaDn).ps });
  assert.equal(map.emaDn.free, 1); assert.ok(map.emaDn.blocked > 0); assert.equal(map.pos85.free, undefined);
});

test('📈 지금 BTC 값이 없으면 BTC 칸을 안 봄 · 엔진은 코인 마지막 봉까지 BTC 를 다시 읽음', async () => {
  const X = colsOf(history(15, 3000, NOW, 11).slice(0, -1)), B = colsOf(history(15, 3000, NOW, 12).slice(0, -1), 'KRW-BTC');
  const btc = Y.btcOf(C.sliceS(B, B.n - 3)); // 1시간 전에 읽은 BTC (마지막 봉 없음)
  const F = Y.featAll(X, btc), L = X.n - 1;
  assert.equal(F.nb[L], 1); assert.equal(F.nb[L - 10], 0);
  const r1 = Y.sceneTest(X, F, { stopPct: 0.8, targetPct: 1.4 });
  const r = rng(3); for (let i = 0; i < L; i++) F.f[i * Y.YR.D + 7] = (r() - 0.5) * 8;
  assert.deepEqual(Y.sceneTest(X, F, { stopPct: 0.8, targetPct: 1.4 }).ix, r1.ix, 'BTC 칸 값이 무엇이든 같은 순간');
  // 엔진: 캐시한 BTC 가 코인 마지막 봉보다 옛것이면 다시 읽음
  let loads = 0; const cc = { load: async () => { loads++; return loads === 1 ? C.sliceS(B, B.n - 3) : B; } };
  const eng = { ...Y.methods };
  await eng.yrBtc(cc, NOW); assert.equal(loads, 1);
  await eng.yrBtc(cc, NOW + 60e3, B.t[B.n - 4]); assert.equal(loads, 1, '있는 봉이면 그대로');
  const b2 = await eng.yrBtc(cc, NOW + 60e3, B.t[B.n - 1]); assert.equal(loads, 2); assert.equal(b2.last, B.t[B.n - 1]);
});

test('🔭 BTC 를 붙인 엿보기 검사: 바른 시각 맞추기는 통과 · 미래 BTC 를 쓰면 잡음', () => {
  const X = colsOf(history(15, 3000, NOW, 21).slice(0, -1)), B = colsOf(history(15, 3000, NOW, 22).slice(0, -1), 'KRW-BTC'), idx = Y.lookIdx(X.n);
  const ok = Y.lookCheck(X, idx, Y.lookWithBtc(B));
  assert.ok(ok.ok, JSON.stringify(ok.bad));
  const shifted = BB => { const b = Y.btcOf(BB); const map = new Map(); for (const [k, i] of b.map) map.set(k, i + 4); return { ...b, map }; };
  const bad = Y.lookCheck(X, idx, Y.lookWithBtc(B, shifted));
  assert.ok(!bad.ok, '4봉 뒤 BTC 를 쓰면 잡음');
});

test('⏭ 신호 봉 바로 다음 봉이 없으면(거래 없던 시간) 그 순간은 안 씀', () => {
  const bs = history(15, 6000, NOW, 31).slice(0, -1).filter((_, j) => j % 50 < 46); // 50봉마다 4봉(1시간) 빔
  const X = colsOf(bs), F = Y.featAll(X), cands = Y.candOf(X, F, null, 0.18);
  const pos = new Map(Array.from(X.t, (t, i) => [t, i]));
  assert.ok(cands.length > 100);
  for (const c of cands) { const i = pos.get(c.at); assert.equal(X.t[i + 1] - X.t[i], 15, `대용 매수 ${i}`); }
  const r = Y.sceneTest(X, F, { stopPct: 0.8, targetPct: 1.4 });
  for (const i of r.ix) assert.equal(X.t[i + 1] - X.t[i], 15, `비슷한 장면 ${i}`);
});

test('📕 시험 목록에서 빠진 규칙(⚙ 끔 등)은 틀린 수정으로 안 적음', () => {
  assert.equal(A.autWrong('re60', undefined, { since: { re60: NOW - 86400e3 } }, NOW), null);
  assert.ok(A.autWrong('pos85', { pass: false, why: 'x', n: 30, gain: -0.1 }, {}, NOW));
});

test('💽 저장 실패해도 받은 줄이 앞서 가지 않음 (빈 구간 없음) · 지우기 실패하면 다음에 다시', async () => {
  const hist = { 'KRW-BTC|15': history(15, 3000, NOW, 3) }, api = mockApi(hist), kv = C.memKV(), put0 = kv.putMany;
  let boom = 0; kv.putMany = async (...a) => { if (boom === 1) { boom = 2; throw new Error('QuotaExceededError'); } return put0(...a); };
  const cc = new C.ChartCache({ kv, open: async () => kv });
  await cc.step(api, ['KRW-BTC'], NOW);
  await cc.step(api, ['KRW-BTC'], NOW); // 🔧 v199 5분봉 먼저 (이 시험엔 5분봉이 없음 → 한 번 받고 끝)
  const m1 = { ...cc.meta('KRW-BTC', 15) };
  boom = 1;
  await assert.rejects(cc.step(api, ['KRW-BTC'], NOW), /Quota/);
  assert.deepEqual(cc.meta('KRW-BTC', 15), m1, '실패하면 그대로');
  await cc.step(api, ['KRW-BTC'], NOW);
  const S = await cc.load('KRW-BTC', 15, NOW), m = cc.meta('KRW-BTC', 15);
  assert.equal(S.n, m.n); assert.equal(m.n, 399, '처음 199 + 다시 받은 200');
  for (let i = 1; i < S.n; i++) assert.equal(S.t[i] - S.t[i - 1], 15);
  // 지우기
  const c2 = new C.ChartCache({ kv: C.memKV() }); await c2.init();
  for (let i = 0; i < 42; i++) c2.idx[`KRW-C${i}|15`] = { m: `KRW-C${i}`, u: 15, n: 10, bytes: 240, at: i, ch: [1] };
  const p2 = c2.kv.putMany; let fail = true; c2.kv.putMany = async (...a) => { if (fail) { fail = false; throw new Error('abort'); } return p2(...a); };
  await assert.rejects(c2.evict([], 100));
  assert.equal(Object.keys(c2.idx).length, 42, '실패하면 목록 그대로');
  assert.deepEqual(await c2.evict([], 100), ['KRW-C0', 'KRW-C1']);
  assert.equal(Object.keys(c2.idx).length, 40);
});

test('🚦 자꾸 실패하는 코인(상장 폐지 등)이 다른 코인 받기를 막지 않음', async () => {
  const hist = { 'KRW-A|15': history(15, 500, NOW, 5), 'KRW-A|5': history(5, 500, NOW, 6) }, api = mockApi(hist, [], new Set(['KRW-BAD']));
  const cc = new C.ChartCache({ kv: C.memKV() });
  let t = NOW;
  for (let k = 0; k < 6; k++) { await C.burst(cc, api, ['KRW-BAD', 'KRW-A'], { now: () => t, sleep: async () => {} }); t = Math.max(t, cc.pauseUntil) + 1000; }
  assert.ok(cc.meta('KRW-A', 15)?.full && cc.meta('KRW-A', 5)?.n > 0, 'KRW-A 를 다 받음');
  const bad = api.log.filter(x => x.m === 'KRW-BAD').length;
  assert.ok(bad <= 6, `실패 코인은 한 번 받기에 많아야 한 번 (${bad})`);
  assert.equal(api.log[1].m, 'KRW-A', '실패한 다음엔 다른 코인 먼저');
  assert.ok(cc.fails.get('KRW-BAD|15').n >= 1 && !cc.fails.has('KRW-A|15'), '되면 실패 기록 지움');
});

test('🔧 v226.15 엿보기 표시(leak): 다음 검사 2번 연속 통과하면 지움 (한 번 걸리면 영영 꺼지던 것) · 다시 걸리면 처음부터', async () => {
  const B = colsOf(history(15, 600, NOW, 22).slice(0, -1), 'KRW-BTC');
  const cc = { load: async m => (m === 'KRW-BTC' ? B : null), fullCoins: () => [] }, eng = { ...Y.methods };
  const st = { leak: { at: 1, why: '예전 특징' } };
  assert.equal(await eng.yrLook(cc, st, NOW), true); assert.ok(st.look.ok);
  assert.ok(st.leak, '한 번 통과로는 안 지움'); assert.equal(st.lookOk, 1);
  await eng.yrLook(cc, st, NOW + 86400e3);
  assert.equal(st.leak, undefined, '2번 연속 통과 → 다시 켬'); assert.equal(st.lookOk, 2);
});
