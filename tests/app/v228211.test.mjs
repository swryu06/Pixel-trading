// 🔥🔒 v228.211 하준 매수 조건 강화: 상위 40 · 60% 하나로 · 고점·윗꼬리 · BTC · 30건 · 2번 연속 · 탈락 태그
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
const MIN = 60e3, NOW = Math.floor(Date.now() / MIN) * MIN + 30e3; // 분의 가운데 (1분봉 경계 안 걸리게)
const bar = (k, o = {}) => ({ at: Math.floor(NOW / MIN) * MIN - k * MIN, o: 999, h: 1003, l: 998, c: 1002, ...o });
const bars = (o1 = {}) => Array.from({ length: 12 }, (_, i) => bar(12 - i, i === 11 ? o1 : {}));
const fl = (n, o = {}) => Array.from({ length: n }, (_, i) => ({ t: NOW - 55e3 + i * (50e3 / n), v: 1e5, p: 1002, b: 1, ...o }));
const ck = (o = {}) => T.htCheck({ bars: bars(), barsAt: NOW, buf: fl(40), px: 1002, btc: 0, now: NOW, ...o });

test('거름 경계: 통과 · 고점 −0.5% · 윗꼬리 40% · BTC −0.3% · 30건 · 모르면 막음', () => {
  assert.deepEqual(ck().tags, []);
  assert.deepEqual(ck({ px: 1003 * 0.9951 }).tags, []); assert.deepEqual(ck({ px: 1003 * 0.9949 }).tags, ['top10']);
  assert.deepEqual(ck({ bars: bars().map((b, i) => (i ? b : { ...b, at: NOW - 11 * MIN, h: 2000 })) }).tags, [], '10분 넘은 고점은 안 봄');
  assert.deepEqual(ck({ buf: [...fl(40), { t: NOW - 5 * MIN, v: 1, p: 1010 }] }).tags, ['top10'], '체결 고점도 봄');
  const w = r => ck({ bars: bars({ o: 1000, c: 1000, l: 1000 - 4 * (1 - r), h: 1000 + 4 * r }), px: 1003 });
  assert.deepEqual(w(0.4).tags, []); assert.deepEqual(w(0.42).tags, ['wick']);
  assert.equal(ck({ bars: [...bars(), bar(0, { o: 1000, c: 1000, l: 1000, h: 1004 })] }).wick, 0.2, '아직 안 끝난 봉은 직전 봉이 아님');
  assert.equal(ck({ bars: [...bars({ h: 1002 }), bar(0)], barsAt: NOW - 40e3 }).wick, 0.2, '받을 때 안 끝났던 봉은 안 씀 (그 앞 봉)');
  assert.deepEqual(ck({ btc: -0.3 }).tags, []); assert.deepEqual(ck({ btc: -0.31 }).tags, ['btc']); assert.deepEqual(ck({ btc: null }).tags, ['btc']);
  assert.deepEqual(ck({ buf: fl(30) }).tags, []); assert.deepEqual(ck({ buf: fl(29) }).tags, ['few']);
  assert.deepEqual(T.htCheck({ now: NOW }).tags, ['top10', 'wick', 'btc', 'few']);
  assert.deepEqual(ck({ px: 990, btc: -1, buf: fl(3) }).tags, ['top10', 'btc', 'few'], '걸린 태그를 각각');
});
test('BTC 5분: 실시간 값 · 기록 값 · 모름', () => {
  const P = (...xs) => xs.map(([m, px]) => ({ at: NOW - m * MIN, px: { 'KRW-BTC': px } }));
  assert.ok(Math.abs(T.htBtc(P([6, 90], [5, 100], [1, 99.9]), 99.6, NOW) + 0.4) < 1e-9); assert.ok(Math.abs(T.htBtc(P([5, 100], [1, 99.9]), 0, NOW) + 0.1) < 1e-9);
  assert.equal(T.htBtc(P([5, 100], [2, 99]), 0, NOW), null, '기록이 90초 넘게 낡음'); assert.equal(T.htBtc(P([1, 100]), 99, NOW), null, '5분 전 값 없음'); assert.equal(T.htBtc([], 99, NOW), null);
});

const M = 'KRW-H';
function hunter(o = {}) {
  mem.clear(); const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, huntTight: 'on', yhMore: 'off' /* 🚀 v228.220 돌파 즉시는 v228220.test */, tkFlow55: 'on', ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.day.realized = 0; e.st.day.trades = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } }); e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  const cs = now => Array.from({ length: 30 }, (_, i) => { const at = Math.floor(now / MIN) * MIN - (30 - i) * MIN, c = 990 + (i + 1) * 0.5; return { candle_date_time_kst: new Date(at + 9 * 3600e3).toISOString().slice(0, 19), opening_price: c - 0.5, high_price: c + 1, low_price: i >= 24 ? 995 : c - 5, trade_price: c, candle_acc_trade_volume: 1000, candle_acc_trade_price: 1000 * c }; });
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
test('엔진: 2번 연속이면 삼 (1번째는 기록만) · 다시 안 물음 · 백업 · 꼬리표', async () => {
  const h = hunter(); const a = await h.ev(0); assert.equal(a.hold, 1, JSON.stringify(a)); assert.equal(h.buys.length, 0); assert.equal(h.e.huS.open.length, 0, '1번째는 그림자 줄도 안 적음');
  const b = await h.ev(5e3); assert.equal(h.buys.length, 1, JSON.stringify(b?.no || b?.why)); assert.equal(b.pos.hu.ht, 1); assert.equal(b.pos.via, 'hunt'); assert.equal(h.tk(), 0, '체결을 또 안 물음 (60% 하나로)');
  assert.equal(h.e.huS.htBak.old.topN, 50); assert.equal(h.e.huS.htBak.old.gate1m, 55); assert.ok(!h.e.huS.topen?.length, '산 신호는 탈락 아님');
});
test('엔진: 12초 넘게 비면 처음부터 · 두 번째에 깨지면 twice (첫 값으로 샀다면) · 거름마다 태그', async () => {
  let h = hunter(); await h.ev(0); const g = await h.ev(13e3); assert.equal(g.hold, 1, '연속 아님'); assert.ok(!h.e.huS.topen?.length);
  h = hunter(); await h.ev(0); const s = await h.ev(5e3, { sell: 1 }); assert.equal(s.ok, false); assert.deepEqual(h.e.huS.topen.map(x => [x.tags, x.at]), [[['twice'], NOW]]); assert.equal(h.buys.length, 0);
  h = hunter(); await h.ev(0); await h.ev(5e3, { btc: 99.5 }); assert.deepEqual(h.e.huS.topen[0].tags, ['btc'], '거름에 걸리면 그 태그만 (두 번 안 셈)'); await h.ev(10e3); const r = await h.ev(15e3); assert.equal(h.buys.length, 1, JSON.stringify(r?.no || r?.why));
  h = hunter(); const f = await h.ev(0, { n: 20, btc: 99 }); assert.match(f.why, /BTC 5분 -1% < -0\.3% · 60초 체결 20건 < 30건/); assert.deepEqual(h.e.huS.topen[0].tags, ['btc', 'few']);
  await h.ev(5e3, { n: 20, btc: 99 }); assert.equal(h.e.huS.topen.length, 1, '5분에 한 번'); await h.ev(10e3, { sell: 1 }); assert.equal(h.e.huS.topen.length, 1, '예전 조건에 걸린 신호는 태그 없음');
});
test('⚙ 끔 = 예전 그대로: 첫 확인에 바로 · 거름 없음 · 관문은 1분 체결 55%', async () => {
  const h = hunter({ cfg: { huntTight: 'off', tkFlow55: 'off' } }); await h.ev(0, { n: 12, btc: 90 }); assert.equal(h.buys.length, 1); assert.ok(!h.e.huS.topen && !h.e.huS.htBak);
  const k = hunter({ cfg: { huntTight: 'off' } }); await k.ev(0); assert.equal(k.tk(), 1, '예전 관문은 체결을 물음'); assert.equal(k.buys.length, 0);
});
test('결과: 샀다면 채점 → 태그마다 한 줄 → 카드 (30건 전 모으는 중 · 뒤 판정)', async () => {
  const h = hunter(); await h.ev(0, { n: 20, btc: 99 }); const e = h.e, at = NOW + 60e3; e.prices[M] = 1100; e.pxAt[M] = { at }; e.huPx = { [M]: { lo: 1005, hi: 1005 } }; e.huntStep(at); e.prices[M] = 1100; e.huPx = { [M]: { lo: 1005, hi: 1100 } }; e.huntStep(at + 5e3);
  assert.equal(e.huS.topen.length, 0); assert.deepEqual(e.huS.trows.map(r => r.tag), ['btc', 'few']); assert.ok(e.huS.trows[0].net > 0 && e.huS.trows[0].md === 'live' && e.huS.trows[0].id !== e.huS.trows[1].id);
  const mk = (tag, n, net) => Array.from({ length: n }, (_, i) => ({ id: `${tag}${i}`, t: NOW, m: M, tag, net })), hs = { htBak: { at: NOW }, trows: [...mk('btc', 30, -0.4), ...mk('few', 30, 0.3), ...mk('wick', 29, 1)] };
  const s = T.htSum(hs, [{ pct: 1, at: new Date(NOW + 1e3).toISOString() }, { pct: -9, at: new Date(NOW - 1e6).toISOString() }]); assert.deepEqual(s.buy, { n: 1, avg: 1, win: 100 }); assert.deepEqual(Object.fromEntries(s.tags.map(x => [x.k, x.st])), { top10: 'few', wick: 'few', btc: 'good', few: 'bad', twice: 'few' });
  const c = H.huntCardHtml({ cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, hs: { ...e.huS, ...hs } }); assert.match(c, /상위 40/); assert.match(c, /모으는 중 29\/30/); assert.match(c, /이익도 막음/); assert.doesNotMatch(c, /undefined|NaN/); assert.match(H.huntCardHtml({ cfg: { huntTight: 'off' }, hs: e.huS }), /상위 50/);
  const big = { ...e.huS, trows: mk('btc', 900, 1) }; H.huSave(big); assert.equal(H.huLoad().trows.length, T.HT.keep);
});
test('관문 60%: 방금 본 값 · 못 봤으면 물어봄 · 유진 다른 길은 55% 그대로', async () => {
  const E = { cfg: { tkFlow55: 'on' }, api: { ticks: async () => null } };
  assert.equal((await F.yfGate(E, 'KRW-A', [], NOW, { pass: 60, b: 60 })).no, ''); assert.match((await F.yfGate(E, 'KRW-A', [], NOW, { pass: 60, b: 59 })).no, /59% < 60%/); assert.match((await F.yfGate(E, 'KRW-A2', [], NOW, { pass: 60 })).no, /못 봄/);
});
test('설정 · SW · 파이썬 봇 태그 이름 맞음', async () => {
  assert.equal(S.DEFAULT_SETTINGS.huntTight, 'on'); assert.match(read('app/index.html'), /select name="huntTight"/); assert.match(read('app/sw.js'), /js\/huntight\.js/); assert.match(read('app/js/main.js'), /'huntTight', 'tkFlow55'/);
  const py = read('krbot/analyzer/app_import.py'); for (const k of Object.keys(T.HT_TAG)) assert.match(py, new RegExp(`'${k}': 'hunt_`));
});
