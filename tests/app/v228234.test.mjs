// 🔥 v228.234 하준 BTC 약할 때 6,000원 · 1시간봉 마감 직전 기록 · 쿼터 켈리 비교 · 무덤칸
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const S = await import('../../app/js/store.js'), H = await import('../../app/js/huntbtc.js'), R = await import('../../app/js/zlabrec.js'), Z = await import('../../app/js/zlab.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8'), HR = 3600e3;
const NOW = Math.floor(Date.now() / HR) * HR + 30 * 60e3;
// 10분봉 130개: 앞은 a, 마지막 1시간 앞 값 b
const btc = (a, b, now = NOW) => Array.from({ length: 130 }, (_, i) => { const at = now - (129 - i) * 600e3, c = i >= 122 ? b : a; return { at, o: c, h: c, l: c, c, v: 1 }; });

test('🔥 BTC 상태: 20시간 평균 아래 + 1시간 −0.2%↓ 둘 다여야 약함 · 모르면 null', () => {
  assert.equal(H.btcState(btc(100, 99), 98.7, NOW), 'weak'); assert.equal(H.btcState(btc(100, 99), 98.9, NOW), 'mid', '1시간 −0.1%'); assert.equal(H.btcState(btc(90, 99), 98.7, NOW), 'mid', '평균 위');
  assert.equal(H.btcState(btc(90, 99), 99.3, NOW), 'strong'); assert.equal(H.btcState(btc(100, 99).slice(-100), 98.7, NOW), null); assert.equal(H.btcState(btc(100, 99), 0, NOW), null); assert.equal(H.btcState(btc(100, 99), 98.7, NOW + 40 * 60e3), null, '낡은 봉');
});
function engine(cfg = {}, eq = 1e6) {
  const buys = [], e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: eq, maxPositionPct: 10, yjNight: 'on', huntBtcSmall: 'on', ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: eq, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 });
  e.equity = () => eq; e.block = () => ''; e.codeNo = () => ''; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => eq, leftover: () => [], buy: async (st, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => [] }; e.sspPlanBuy = () => null; e.makerPre = () => null;
  return { e, buys };
}
const noon = (Math.floor((NOW + 9 * HR) / 864e5) * 24 + 12) * HR - 9 * HR; // 낮 (새벽 6,000원과 안 섞이게)
const weak = (e, px = 98.7) => { e.__hb = { btc: btc(100, 99, noon), btcAt: noon - 1000 }; e.polls = [{ at: noon - 1000, px: { 'KRW-BTC': px } }]; };
const o = via => ({ m: 'KRW-A', name: 'A', px: 1000, stopPct: 0.8, targetPct: 2, via, sizeK: 0.5, scalp: false, noUp: 1, fb: 70, ...(via === 'hunt' ? {} : { yf: 1, extra: f => ({ tk: { id: 'st', v: 'B', k: f.cost } }) }) });
test('🔥 진짜 매수: 약할 때 하준만 6,000원 · 안 약함·끔·모름·유진은 평소 크기 · 매수는 늘 됨', async () => {
  let { e, buys } = engine(); weak(e); assert.ok((await e.codeBuy(o('hunt'), noon)).pos); assert.equal(buys[0], 6000);
  const big = []; for (const [cfg, f, via] of [[{}, x => weak(x, 98.95), 'hunt'], [{ huntBtcSmall: 'off' }, weak, 'hunt'], [{}, () => {}, 'hunt'], [{}, weak, 'tk:st']]) { ({ e, buys } = engine(cfg)); f(e); assert.ok((await e.codeBuy(o(via), noon)).pos); big.push(buys[0]); }
  assert.ok(big.every(k => k > 6000), big.join()); assert.equal(S.DEFAULT_SETTINGS.huntBtcSmall, 'on');
  const src = read('app/js/codebuy.js'); assert.doesNotMatch(src.slice(src.indexOf('  codeNo(m'), src.indexOf('async codeBuy(')), /huntWeak/, '막는 길엔 없음');
});
test('🕐 채점: 목표·본전·손절·시간 · 앞 12시간', () => {
  const t = NOW + 20e3, c = { fee: 0.04, slip: 0.05 }, B = f => Array.from({ length: 45 }, (_, i) => { const [h, l, x] = f(i - 7); return { at: NOW + (i - 7) * 60e3, o: 100, h, l, c: x, v: 1 }; }), flat = [100.1, 99, 100];
  assert.equal(H.hbSim(B(i => (i === 5 ? [103, 100, 102.9] : flat.with(1, i > 0 ? 99.9 : 99))), t, 100, c), 2.345); assert.equal(H.hbSim(B(i => (i === 5 ? [100, 98, 98.5] : flat.with(1, i > 0 ? 99.9 : 99))), t, 100, c), -1.19);
  assert.equal(H.hbSim(B(i => (i === 5 ? [100.8, 100, 100.7] : i === 7 ? [100.5, 99.5, 100] : flat.with(1, i > 0 ? 99.9 : 99))), t, 100, c), 0, '본전'); assert.equal(H.hbSim(B(i => flat.with(1, i > 0 ? 99.9 : 99)), t, 100, c), -0.18); assert.equal(H.hbSim(B(() => flat).slice(0, 30), t, 100, c), null);
  const P = Array.from({ length: 13 }, (_, i) => ({ at: NOW - 30 * 60e3 - (12 - i) * HR, h: 100 + i, v: 2, c: 1 })), h0 = NOW - 30 * 60e3; assert.deepEqual(H.hbPrev(P, h0), { ph: 111, va: 2 }); assert.equal(H.hbPrev(P.slice(3), h0), null);
});
test('🕐 흐름: 봉 모으기 → 58분에 고르기 → 33분 뒤 채점 · 거래량 모자라면 안 셈 · 보기만이면 안 씀', async () => {
  mem.clear(); const h0 = Math.floor(Date.now() / HR) * HR, api = { candles: async (m, u) => (u === 10 ? btc(100, 99, h0) : u === 60 ? Array.from({ length: 14 }, (_, i) => ({ at: h0 - (13 - i) * HR, o: 1, h: i === 13 ? 106 : 104, l: 1, c: i === 13 ? 105 : 100, v: i === 13 ? (m === 'KRW-A' ? 20 : 5) : 10 })) : Array.from({ length: 120 }, (_, i) => ({ at: h0 + (i - 10) * 60e3, o: 105, h: 105.2, l: 104.5, c: 105, v: 1 }))) };
  const e = { cfg: { huntMode: 'auto' }, api, polls: [], huntStats: () => ({ a: { m: 'KRW-A', rank: 1 }, b: { m: 'KRW-B', rank: 2 }, c: { m: 'KRW-C', rank: 99 } }) }, at = m => h0 + m * 60e3;
  for (let k = 0; k < 5; k++) await H.hbTick(e, at(6) + k * 4e3); assert.deepEqual(Object.keys(e.__hb.prev), ['KRW-A', 'KRW-B']);
  e.polls = [{ at: at(58), px: { 'KRW-A': 105, 'KRW-B': 105, 'KRW-BTC': 99 } }]; e.__hb.btcAt = at(57); await H.hbTick(e, at(58)); assert.deepEqual(H.hbLoad().pend.map(p => p.m), ['KRW-A']); await H.hbTick(e, at(58.2)); assert.equal(H.hbLoad().pend.length, 1);
  const p = H.hbLoad().pend[0], t = p.t + 34 * 60e3; e.__hb.btcAt = t; e.roOn = true; await H.hbTick(e, t); assert.equal(H.hbLoad().rows.length, 0); e.roOn = false; await H.hbTick(e, t); const r = H.hbLoad(); assert.equal(r.pend.length, 0); assert.equal(r.rows[0][1], 'KRW-A'); assert.equal(r.rows[0][2], -0.18);
  assert.doesNotMatch(read('app/js/huntbtc.js'), /\.buy\(|\.sell\(|codeBuy\(|buyLimit|\bLLM\b/);
});
test('🎲 쿼터 켈리: 끝난 거래만 · 마이너스·30번 전은 6,000원 · 위 16,000원', () => {
  assert.equal(R.qkSize(Array(29).fill(1), 7e5), 6000); assert.equal(R.qkSize(Array(30).fill(-1), 7e5), 6000); assert.equal(R.qkSize([...Array(20).fill(1), ...Array(10).fill(-1)], 7e5), 16000); for (const [seed, k] of [[1200, 10000], [100, 6000]]) assert.equal(R.qkSize([...Array(20).fill(1), ...Array(10).fill(-1)], seed), k);
  const seen = [], T = [{ a: 1, c: 10, d: 1, krw: 1e4 }, { a: 5, c: 6, d: -1, krw: 2e4 }, { a: 11, c: 12, d: 1, krw: 1e4 }], q = R.qkSum(T, (x, h) => { seen.push(h.length); return x.krw; }); assert.deepEqual(seen, [0, 0, 2]); assert.deepEqual([q.pnl, q.dd, q.max, q.n], [0, 200, 20000, 3]);
});
test('🧪🪦 화면·설정·설치', () => {
  const M = Z.zlabModel({ cfg: S.settings(), trades: [] }); M.notes = Array.from({ length: 6 }, (_, i) => ({ id: 'n' + i, a: i * 10 + 1, c: i * 10 + 5, d: i % 2 ? 0.5 : -0.4, kr: i % 2 ? 50 : -40 })); M.hb = { rows: [[1, 'KRW-A', 0.5, 'strong'], [2, 'KRW-A', -0.5, 'weak']], pend: [] }; M.hu = { drows: [{ t: 1, m: 'KRW-A', net: 0.3 }] };
  const h = Z.zlabHtml(M), g = Z.zlabHtml(M, 'grave'); for (const t of [/쿼터 켈리<\/td>/, /1시간봉 마감 2분 전 돌파/, /첫 눌림<\/td><td>1번/, /BTC 약할 때<\/td><td>1번/]) assert.match(h, t); assert.doesNotMatch(h, /오스카|안티 마틴/); assert.doesNotMatch(h + g, /지금 못 그렸어요/);
  for (const id of ['osc', 'am', 'ot', 'hu55', 'huAmb', 'huRet', 'huSq', 'huStr']) { assert.ok(M.dead.some(x => x.id === id), id); assert.doesNotMatch(g, new RegExp(`data-id="${id}"`)); } assert.ok(!M.dead.some(x => x.id === 'kelly'));
  assert.match(read('app/js/simpass.js'), /huntbtc\.js/); assert.match(read('app/sw.js'), /js\/huntbtc\.js/); assert.match(read('app/index.html'), /name="huntBtcSmall"/); assert.match(read('app/js/main.js'), /c\.huntBtcSmall = /);
});
