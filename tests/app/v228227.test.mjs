// ⏰🌡🧵 v228.227 마감 직전 체크 · 4시간봉 과열 · 이평선 겹침
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const { Broker } = await import('../../app/js/broker.js');
const T = await import('../../app/js/mtf.js'), HC = await import('../../app/js/jhclose.js'), H = await import('../../app/js/heat4h.js'), X = await import('../../app/js/macross.js'), CB = await import('../../app/js/codebuy.js');
const M = 'KRW-XRP', HR = 3600e3;
const bars = (cs, u, now, vol = () => 10) => { const b0 = Math.floor(now / (u * 60e3)) * u * 60e3; return cs.map((c, i) => { const at = b0 - (cs.length - 1 - i) * u * 60e3; return { candle_date_time_kst: new Date(at + 9 * HR).toISOString().slice(0, 19), opening_price: i ? cs[i - 1] : c, high_price: c, low_price: c, trade_price: c, candle_acc_trade_volume: vol(i, cs.length), candle_acc_trade_price: 1 }; }).reverse(); };
const lot = (o = {}) => ({ id: 'a', market: M, name: '리플', qty: 30, entry: 1000, cost: 30000, stop: 990, initStop: 990, target: 1100, openedAt: Date.now() - 300e3, mode: 'live', scalp: true, via: 'meet', ...o });

test('봉: 마감된 봉과 진행 중인 봉을 나눔 · 다음 봉까지 다시 안 받음 · 못 읽으면 30초 뒤', async () => {
  T.mtReset(); const now = Date.UTC(2026, 0, 5, 3, 57); let n = 0; const api = { candles: async () => { n++; return bars([1, 2, 3], 60, now); } };
  const v = await T.mtGet(api, M, 60, 200, now); assert.deepEqual(v.done.map(b => b.c), [1, 2]); assert.equal(v.cur.c, 3);
  await T.mtGet(api, M, 60, 200, now + 60e3); assert.equal(n, 1); await T.mtGet(api, M, 60, 200, now + 4 * 60e3); assert.equal(n, 2);
  let k = 0; const bad = { candles: async () => { k++; throw new Error('429'); } }; assert.equal(await T.mtGet(bad, 'KRW-B', 60, 200, now), null); await T.mtGet(bad, 'KRW-B', 60, 200, now + 10e3); assert.equal(k, 1); await T.mtGet(bad, 'KRW-B', 60, 200, now + 31e3); assert.equal(k, 2);
});
test('① 56~59분에만 · EMA7 −0.3%↑ + 음봉만 · 시간당 한 번 · 정각 뒤 마감값 채점 · 매매 안 함', async () => {
  T.mtReset(); mem.clear(); const cs = Array(40).fill(1000); assert.equal(HC.hcSig(cs, 1000, 990).hit, true); assert.equal(HC.hcSig(cs, 980, 990).hit, false, '양봉'); assert.equal(HC.hcSig(cs, 1000, 998).hit, false); assert.equal(HC.hcSig([1], 1, 1), null);
  const h = Date.UTC(2026, 0, 5, 3), said = []; let t = h + 50 * 60e3, last = 990, sold = 0;
  const e = { st: { positions: [lot(), lot({ id: 'b' })] }, prices: { [M]: 990 }, ui: { say: (a, x) => said.push(a + x) }, close: () => sold++, api: { candles: async () => bars(t < h + HR ? [...cs, last] : [...cs, last, 992], 60, t) } };
  await HC.hcTick(e, t); assert.equal(HC.hcRows().length, 0); t = h + 57 * 60e3; await HC.hcTick(e, t); assert.equal(HC.hcRows().length, 1); assert.match(said[0], /WATCH.*마감 3분 전.*팔지는 않아요/);
  t += 30e3; await HC.hcTick(e, t); assert.equal(HC.hcRows().length, 1); t = h + HR + 60e3; await HC.hcTick(e, t); const r = HC.hcRows()[0]; assert.equal(r.c, 990); assert.equal(r.ok, 1); assert.deepEqual(HC.hcStat(HC.hcRows()), { n: 1, ok: 1 }); assert.equal(sold, 0); assert.equal(e.st.positions[0].stop, 990);
});
const up = (n, k = 1.01) => Array.from({ length: n }, (_, i) => 1000 * k ** i);
const D = (cs, v2) => cs.map((c, i) => ({ at: i, c, v: i === cs.length - 1 ? v2 : 10 }));
test('② 신호: 마감 봉 RSI 80↑·90↑ + 거래량 감소만', () => {
  assert.equal(H.h4Sig(D(up(80), 5)).lv, 2); assert.equal(H.h4Sig(D(up(80), 11)).lv, 0, '거래량 늘면 아님'); assert.equal(H.h4Sig(D(Array(80).fill(1000), 5)).lv, 0); assert.equal(H.h4Sig(D(up(20), 5)), null);
  let q = 1000; const w = Array.from({ length: 80 }, (_, i) => (q += i % 2 ? 6 : -1)), s = H.h4Sig(D(w, 5)); assert.ok(s.rsi > 80 && s.rsi < 90 && s.lv === 1, JSON.stringify(s));
});
test('② 보유: 이익 중만 · 추적 30% 좁힘 · 90↑ 절반 · 6,000원 아래/유진 계획 보유는 추적만 · 더 살 보유는 나중에 · 손절선 내리지 않음', () => {
  const s2 = { lv: 2, bar: 1 }, s1 = { lv: 1, bar: 1 }, c = { feePct: 0.04, slippagePct: 0.05 };
  assert.equal(H.h4Plan(lot(), s2, 995, c), null); assert.equal(H.h4Plan(lot(), { lv: 0 }, 1050, c), null);
  const d = H.h4Plan(lot(), s2, 1050, c); assert.equal(d.half, true); assert.ok(Math.abs(d.t - 0.35) < 1e-9); assert.ok(d.stop > 1046 && d.stop < 1050);
  assert.equal(H.h4Plan(lot(), s1, 1050, c).half, false); assert.equal(H.h4Plan(lot({ qty: 11 }), s2, 1050, c).half, false); assert.equal(H.h4Plan(lot({ own: 1, via: 'tk:ema' }), s2, 1050, c).half, false);
  assert.equal(H.h4Plan(lot({ tk: { v: 'B' } }), s2, 1050, c), null); assert.ok(H.h4Plan(lot({ tk: { v: 'B', ad: 1 } }), s2, 1050, c));
  assert.equal(H.h4Plan(lot({ stop: 1049.9 }), s2, 1050, c).stop, 0); assert.equal(H.h4Plan(lot({ mode: 'hand' }), s2, 1050, c), null);
});
test('② 실제: 절반은 봉마다 한 번 · 추적은 계속 · 새 매수는 ×0.8 (6,000원 바닥) · 더 사기는 그대로 · 봉 못 읽으면 그대로', async () => {
  T.mtReset(); const now = Date.now(), cs = [...up(80), 2300], api = { candles: async () => bars(cs, 240, now, (i, n) => (i === n - 2 ? 5 : 10)) }, closes = [];
  const e = { st: { positions: [lot()] }, prices: { [M]: 1050 }, cfg: { feePct: 0.04, slippagePct: 0.05 }, api, ui: { say() {} }, save() {}, close: async (p, w, px, f) => { closes.push([w, f]); p.partialDone = true; p.trailPct = 1; } };
  await H.h4Tick(e, now); assert.deepEqual(closes, [['partial', 0.5]]); assert.ok(e.st.positions[0].trailPct < 0.4); const st = e.st.positions[0].stop; e.prices[M] = 1060; await H.h4Tick(e, now + 6e3); assert.equal(closes.length, 1); assert.ok(e.st.positions[0].stop > st);
  e.prices[M] = 1055; const s3 = e.st.positions[0].stop; await H.h4Tick(e, now + 12e3); assert.ok(e.st.positions[0].stop >= s3);
  class B { constructor(a) { this.api = a; } _st(s) { return s; } async buy(s, m, k) { return k; } } H.h4Install(null, B); const b = new B(api), S0 = { positions: [lot()] };
  assert.equal(await b.buy(S0, M, 20000, 1000, {}), 16000); assert.equal(await b.buy(S0, M, 7000, 1000, {}), 6000); assert.equal(await b.buy(S0, M, 5500, 1000, {}), 5500); assert.equal(await b.buy(S0, M, 20000, 1000, { posId: 'a' }), 20000);
  T.mtReset(); assert.equal(await new B({ candles: async () => { throw new Error('x'); } }).buy(S0, M, 20000, 1000, {}), 20000);
});
test('③ 겹침: 서로 다른 선 3개↑·시간봉 2개↑·값 아래·1시간 MA25 오름 · 비슷한 길이는 1개', () => {
  const rise = Array.from({ length: 120 }, (_, i) => 1000 + (i - 119) * 0.05), by = { 60: rise, 30: rise, 15: rise, 5: rise };
  const s = X.mxSig(by, 1000.5); assert.equal(s.ok, true); assert.ok(s.n >= 3);
  assert.equal(X.mxSig(by, 990).ok, false, '선이 값 위'); assert.equal(X.mxSig({ ...by, 60: Array(120).fill(1000) }, 1000.5).ok, false, '횡보');
  const far = Array(120).fill(500), two = X.mxSig({ 60: rise, 30: far, 15: far, 5: far }, 1000.5); assert.ok(!two.ok);
  const pr = X.mxLines({ 60: rise, 15: rise }).filter(l => (l.u === 60 && l.n === 25) || (l.u === 15 && l.n === 99)); assert.ok(pr[0].len / pr[1].len < X.MX.same || pr[1].len / pr[0].len < X.MX.same, '1시간 MA25 ≈ 15분 MA99');
  assert.equal(X.mxSig({}, 1000), null); assert.ok(Math.abs(CB.szUp({ upK: 1.5, szx: { mc: 1.2 } }).k - 1.5 / 1.8) < 1e-9); assert.equal(CB.szUp({ szx: { mc: 1.2 } }).k, 1);
});
test('③ 실제 codeBuy: 유진만 ×1.2 · 하준은 그대로 · 봉을 못 읽어도 삼 · 한 코인 한도 그대로', async () => {
  const run = async (via, sizeK, ok = true) => {
    T.mtReset(); mem.clear(); const e = new Engine(new Proxy({}, { get: () => () => {} })), buys = [], now = Date.now(), rise = Array.from({ length: 120 }, (_, i) => 999.5 + (i - 119) * 0.05);
    Object.assign(e.cfg, { mode: 'live', style: 'scalp', protect: false, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6, maxPositionPct: 10, feePct: 0.04, slippagePct: 0.05 }); Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { realized: 0, trades: 0 });
    e.equity = () => 1e6; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } }); e.sspPlanBuy = () => null; e.deskNo = () => ''; e.huntNo = () => ''; e.sqzhNo = () => ''; e.codeNo = () => '';
    e.broker = { cashKRW: async () => 1e6, leftover: () => [], busy: () => false, buy: async (st, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
    e.api = { ticker: async () => [{ market: M, trade_price: 1000 }], candles: async (m, u) => { if (!ok) throw new Error('x'); return bars(rise, u, now); } };
    const r = await e.codeBuy({ m: M, name: '리플', px: 1000, last: 1000, stopPct: 0.8, targetPct: 1.6, via, sizeK, yf: 1 }); assert.ok(r.pos, JSON.stringify(r)); return [buys[0], r.pos.szx];
  };
  const [a] = await run('sqzh', 0.4, false), [b, z] = await run('sqzh', 0.4), [h] = await run('hunt', 0.4); assert.ok(Math.abs(b / a - 1.2) < 0.001, `${a} ${b}`); assert.equal(z.mc, 1.2); assert.equal(h, a);
  assert.ok((await run('sqzh', 1))[0] <= 100000, '한도');
});
test('설치: 진짜 Engine·Broker 에 붙음 · 두 번 붙지 않음', () => { HC.hcInstall(Engine); H.h4Install(Engine, Broker); const t = Engine.prototype.tick, b = Broker.prototype.buy; HC.hcInstall(Engine); H.h4Install(Engine, Broker); assert.equal(Engine.prototype.tick, t); assert.equal(Broker.prototype.buy, b); });
test('이평선 식은 chart.js 와 같음', async () => { const C = await import('../../app/js/chart.js'), xs = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i) * 5); assert.deepEqual(T.ema(xs, 7), C.ema(xs, 7)); assert.deepEqual(T.sma(xs, 25), C.sma(xs, 25)); });
