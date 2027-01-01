// 🚀 v228.220 유진 쿨다운 예외 · 하준 돌파 즉시·봉 진행 중 · 30번 비교
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/hunt.js');
const T = await import('../../app/js/huntight.js');
const F = await import('../../app/js/yjfinal.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const Y = await import('../../app/js/yjbuy.js');
const CB = await import('../../app/js/codebuy.js');
const MIN = 60e3, NOW = Math.floor(Date.now() / MIN) * MIN + 30e3;
const M = 'KRW-H';
function hunter(o = {}) {
  mem.clear(); const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, huntTight: 'on', yhMore: 'on', tkFlow55: 'on', ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.day.realized = 0; e.st.day.trades = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } }); e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  const cs = now => Array.from({ length: 30 }, (_, i) => { const at = Math.floor(now / MIN) * MIN - (30 - i) * MIN, c = 990 + (i + 1) * 0.45; return { candle_date_time_kst: new Date(at + 9 * 3600e3).toISOString().slice(0, 19), opening_price: c - 0.5, high_price: c + 1, low_price: i >= 24 ? 995 : c - 5, trade_price: c, candle_acc_trade_volume: 1000, candle_acc_trade_price: 1000 * c }; });
  let ticks = 0; e.api = { ticker: async () => [], warnings: async () => [], candles: async () => cs(NOW), orderbook: async () => [], ticks: async () => { ticks++; return []; } };
  e.huS = { hot: [{ m: M, at: NOW - 10 * MIN, base: 1e7, x: 5, r10: 1, lowAt: 0, px0: 1000 }], cool: {}, hist: [], days: {}, rows: [], open: [], mig: 1 };
  e.dkS = { coins: [], pins: [], prof: {}, cand: [], days: {}, selAt: NOW, hist: [], since: {} }; e.dkWarn = { at: NOW, set: new Set() }; e.huSet = new Set([M]);
  const at = (now, x = {}) => {
    e.prices = { [M]: 1005, 'KRW-BTC': x.btc ?? 100 }; e.pxAt = { [M]: { at: now }, 'KRW-BTC': { at: now } }; e.polls = [{ at: now - 5 * MIN, px: { 'KRW-BTC': 100, [M]: 1000 } }, { at: now - 20e3, px: { 'KRW-BTC': 100, [M]: 1005 } }];
    const f = []; for (let k = 480; k > 60; k -= 10) f.push({ t: now - k * 1e3, v: 1.7e5, b: k % 20 ? 1 : 0, p: 1000 });
    const n = x.n ?? 40; for (let i = 0; i < n; i++) f.push({ t: now - 58e3 + i * (56e3 / n), v: 2.4e6 / n, b: x.sell ? 0 : i % 5 ? 1 : 0, p: 1004 });
    e.huFl = { [M]: f }; e.huntBook({ market: M, units: Array.from({ length: 5 }, (_, i) => ({ ask_price: 1005 + i, bid_price: 1004 - i, ask_size: 1000, bid_size: 1000 })), at: now });
  };
  const ev = async (d, x) => { at(NOW + d, x); return e.huntEval(M, NOW + d); };
  return { e, said, buys, ev, tk: () => ticks };
}

const iso = t => new Date(t).toISOString();
const polls = (x, up = 1) => Array.from({ length: 41 }, (_, i) => ({ at: NOW - (40 - i) * MIN, acc: { 'KRW-A': 1e9 + i * 1e7 + Math.max(0, i - 35) * 1e7 * (x - 1) }, px: { 'KRW-A': i > 35 ? 100 + up : 100 } }));
const stop = (min, o = {}) => ({ market: 'KRW-A', via: 'tk:rsi', mode: 'live', pct: -0.5, why: 'stop', at: iso(NOW - min * MIN), ...o });
const E = (o = {}) => ({ cfg: { yhMore: 'on', mode: 'live' }, polls: polls(4), ...o });

test('① 쿨다운 예외: 10분 · 거래대금 3배 · 오르는 중 · 기술 길만 · 한 번만 · ⚙', () => {
  mem.clear(); const f = (e, T, via) => Y.ybCool(e, 'KRW-A', T, NOW, via);
  assert.equal(f(E(), [stop(12)]), true); assert.equal(f(E(), [stop(9)]), false, '10분 전'); assert.equal(f(E(), [stop(12), stop(5, { via: 'hunt' })]), false, '가장 최근 손절로 봄');
  assert.equal(f(E({ polls: polls(2) }), [stop(12)]), false); assert.equal(f(E({ polls: polls(4, -1) }), [stop(12)]), false); assert.equal(f(E({ polls: [] }), [stop(12)]), false);
  for (const v of ['hunt', 'desk', 'sqzh']) assert.equal(f(E(), [stop(12)], v), false, v); assert.equal(f(E({ cfg: { yhMore: 'off' } }), [stop(12)]), false); assert.equal(f(E(), []), false);
  assert.equal(Y.ybResting({ coinAt: {} }, [stop(12)], 'KRW-A', NOW), true); assert.equal(Y.ybResting({ coinAt: {} }, [stop(31)], 'KRW-A', NOW), false);
  S.save('journal', [stop(12)]); const eng = { ...CB.methods, ...E(), cfg: { ...S.DEFAULT_SETTINGS, mode: 'live', yjAlways: 'off' }, autoOn: true, st: { positions: [], day: {}, cash: 1e6 }, names: {}, prices: {}, ph: () => ({ phase: 'trade' }), block: () => '' };
  assert.doesNotMatch(String(eng.codeNo('KRW-A', NOW, 'tk:rsi', {})), /30분 쉼/); assert.match(eng.codeNo('KRW-A', NOW, 'hunt', {}), /30분 쉼/);
  Y.ybMark(null, 'p1', 'cool', 'KRW-A', NOW - 5 * MIN); assert.equal(f(E(), [stop(12)]), false, '이미 한 번 씀'); assert.match(eng.codeNo('KRW-A', NOW, 'tk:rsi', {}), /30분 쉼/);
});
test('② 돌파 즉시: 첫 확인에 ×0.25 · 돌파 아니면 두 번 확인 ×0.5 · 못 사면 두 번째에 삼', async () => {
  let h = hunter(); const a = await h.ev(0); assert.equal(h.buys.length, 1, JSON.stringify(a?.no || a?.why)); assert.equal(a.pos.hu.bk, 'bo'); const k1 = h.buys[0].krw; assert.equal(Y.ybSt().rows[0][1], 'bo');
  await h.ev(5e3); assert.equal(h.buys.length, 1, '가진 코인은 또 안 삼');
  h = hunter({ cfg: { yhMore: 'off' } }); await h.ev(0); assert.equal(h.buys.length, 0); await h.ev(5e3); assert.equal(h.buys.length, 1); assert.ok(Math.abs(k1 / h.buys[0].krw - 0.5) < 0.02, `${k1} / ${h.buys[0].krw}`); assert.equal(Y.ybSt().rows[0][1], 'h2');
  h = hunter(); const b0 = h.e.broker.buy; h.e.broker.buy = async () => { throw Object.assign(new Error('x'), { nofill: true }); }; await h.ev(0).catch(() => null); h.e.broker.buy = b0; const r = await h.ev(5e3); assert.equal(h.buys.length, 1, JSON.stringify(r?.no || r?.why));
  h = hunter(); await h.ev(0, { btc: 99 }); await h.ev(5e3, { btc: 99 }); assert.equal(h.buys.length, 0, 'BTC 역풍은 그대로 막음');
});
test('돌파 판정: 끝난 봉 고점 · 5초 전 체결 · 봉 3개', () => {
  const B = [4, 3, 2, 1].map(k => ({ at: NOW - 30e3 - k * MIN, h: 100 + k }));
  assert.equal(Y.ybBreak(B, 105, NOW), true); assert.equal(Y.ybBreak(B, 104, NOW), false); assert.equal(Y.ybBreak([...B, { at: NOW - 30e3, h: 200 }], 105, NOW), true, '진행 중 봉은 안 봄');
  assert.equal(Y.ybBreak(B, 105, NOW, [{ t: NOW - 10e3, p: 106 }]), false); assert.equal(Y.ybBreak(B.slice(2), 105, NOW), false); assert.equal(Y.ybBreak(null, 1, NOW), false);
  assert.equal(Y.ybSize(1e6), 0.25); assert.ok(Math.abs(Y.ybSize(15000) - 0.4) < 1e-9); assert.equal(Y.ybSize(5000), 0.5); assert.equal(Y.ybSize(NaN), 0.25);
});
test('③ 봉 진행 중: 체결 기록 4분 전이어도 급등 전 평소 3배↑ + 돌파면 ×0.25 · 끄면 기다림', async () => {
  const go = async (more, val) => { const h = hunter({ cfg: { yhMore: more } }), c0 = h.e.api.candles; h.e.api.candles = async (...a) => (await c0(...a)).map(b => ({ ...b, candle_acc_trade_price: val }));
    const m0 = h.e.huntEval.bind(h.e); h.e.huntEval = (m, now) => { h.e.huFl[M] = h.e.huFl[M].filter(x => x.t > now - 60e3); return m0(m, now); }; return [h, await h.ev(0)]; };
  const [h, r] = await go('on', 4e5); assert.equal(h.buys.length, 1, JSON.stringify(r?.no || r?.why)); assert.equal(r.pos.hu.bk, 'mid');
  const [h2, r2] = await go('off', 4e5); assert.equal(h2.buys.length, 0); assert.match(r2.why, /체결 기록 부족/);
  const [h3] = await go('on', 1e6); assert.equal(h3.buys.length, 0, '3배 아래');
});
test('④ 30번 비교: 바꾸기 전·뒤 승률·손익비 · 한 번만 · 폰 값 · 카드', () => {
  mem.clear(); const from = NOW - 100 * MIN; S.save(Y.YB.key, { from, rows: [], sent: {} });
  const T = (i, o, pct, via) => ({ pid: `${via}${o}${i}`, market: 'KRW-A', via, mode: 'live', pct, opened: iso(o), at: iso(o + MIN) }), L = [];
  for (let i = 0; i < 40; i++) L.push(T(i, from - (50 - i) * MIN * 10, i % 2 ? 1 : -1, 'tk:rsi')); for (let i = 0; i < 29; i++) L.push(T(i, from + (i + 1) * MIN, i % 3 ? 1.5 : -1, 'tk:rsi'));
  const said = [], send = t => { said.push(t); return true; }, eng = { cfg: { mode: 'live' }, log() {} };
  assert.equal(Y.ybTick(eng, L, NOW, send), 0); Y.ybMark(eng, L.at(-1).pid, 'cool', 'KRW-A', NOW); L.push(T(99, from + 40 * MIN, 1.5, 'tk:rsi'));
  assert.equal(Y.ybTick({ cfg: { mode: 'dry' } }, L, NOW, send), 0); assert.equal(Y.ybTick(eng, L, NOW, () => false), 0, '못 보내면 다음에'); assert.equal(Y.ybTick(eng, L, NOW, send), 1); assert.equal(Y.ybTick(eng, L, NOW, send), 0);
  assert.match(said[0], /바꾸기 전: 승률 50% · 손익비 1 \(30번\)/); assert.match(said[0], /바꾼 뒤: 승률 67% · 손익비 1\.5 \(30번\)/); assert.match(said[0], /쿨다운 예외/); assert.doesNotMatch(said[0], /undefined|NaN|하준/);
  const v = Y.ybIn(JSON.parse(JSON.stringify(Y.ybSum({ yhMore: 'on', mode: 'live' }, L)))); assert.equal(v.yj.now.rr, 1.5); assert.match(Y.ybCard(v), /유진 30\/30번/); assert.doesNotMatch(Y.ybCard(v), /undefined|NaN/); assert.equal(Y.ybIn('x'), null); assert.doesNotMatch(Y.ybCard(Y.ybIn({ k: [['<b>', 1]] })), /<b>/);
});
test('배선: 설정 · 백업 · SW · 기술 길 첫 단계 크기', async () => {
  assert.equal(S.DEFAULT_SETTINGS.yhMore, 'on'); assert.match(read('app/index.html'), /select name="yhMore"/); assert.match(read('app/sw.js'), /js\/yjbuy\.js/); assert.ok((await import('../../app/js/backup.js')).LEVER_KEYS.includes('yjBuyLog'));
  const t = read('app/js/techrun.js'); assert.match(t, /const st = cx \? \{ \.\.\.stOf\(g, s\.id\), lv: 0 \}/); assert.equal((read('app/js/main.js').match(/\['yhMore', 'buyMore'/g) || []).length, 2);
});
