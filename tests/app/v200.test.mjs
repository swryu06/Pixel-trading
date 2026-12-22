// 📵🔬📖 v200: 앱 꺼짐 보호(멈췄다 돌아오면 보유 먼저 · 꺼진 동안 봉으로 종류별 매도) · 실제 슬리피지 측정(비용 한 곳 costOf) · 실시간 호가(매수 관문 · 매도는 안 기다림)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const SL = await import('../../app/js/slippage.js');
const BK = await import('../../app/js/book.js');
const R = await import('../../app/js/realtime.js');
const C = await import('../../app/js/catchup.js');
const { Broker } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

// ── 📵 앱 꺼짐 → 다시 켜짐 (틱 하나로 전체) ──────────────────────────────
async function engine(cfg = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'swing', partialTakePct: 0, timeStopMin: 0, newsWatch: false, ...cfg });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.orderIntents = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = Date.now();
  const sold = [];
  e.broker = { sell: async (st, p, px) => { sold.push(px); return { proceeds: p.qty * px, avg: px, fee: 0, qty: p.qty }; }, cashKRW: async () => 1e6 };
  return { e, said, sold };
}
const pos = (o = {}) => ({ id: 'p' + Math.random(), market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 980, initStop: 980, target: 1040, openedAt: Date.now() - 3600e3, mode: 'dry', ...o });
// gap 분 동안 1분봉 (bar(i) 로 고침) · 5분봉은 따로 (k5)
function suspend(e, { gapMin = 20, px = 1000, bar = () => ({}), k5 = null } = {}) {
  const t0 = Date.now() - gapMin * 60e3, calls = [];
  S.save('lastTick', t0);
  const one = Array.from({ length: gapMin }, (_, i) => ({ candle_date_time_kst: kst(t0 + i * 60e3), opening_price: 1000, high_price: 1002, low_price: 998, trade_price: 1000, ...bar(i) }));
  e.api = {
    ticker: async m => { calls.push('ticker:' + [].concat(m).join(',')); return [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? 1e8 : px, trade_timestamp: Date.now() })); },
    candles: async (m, unit) => { calls.push(`candles:${unit}`); return unit === 5 && k5 ? k5(t0) : one; },
    warnings: async () => [],
  };
  return { t0, calls };
}
const fdPos = o => pos({ scalp: false, fd: { hard: 970, s0: 980 }, ...o });

test('📵 비상 손절선: 꺼진 동안 닿았으면 돌아오자마자 팖 (다른 일보다 먼저 조회) · 한 줄', async () => {
  const { e, said, sold } = await engine();
  const p = fdPos(); e.st.positions = [p];
  const { calls } = suspend(e, { px: 985, bar: i => (i === 7 ? { low_price: 965 } : {}) });
  await e.tick();
  assert.equal(e.st.positions.length, 0); assert.equal(sold.length, 1); assert.equal(p.fd.p, 'hard');
  assert.equal(calls[0], 'ticker:KRW-XRP', '보유 조회가 맨 먼저 (빗썸 상태 점검보다 앞)');
  assert.ok(said.some(t => /^📵 앱 꺼짐 20분 → 다시 점검: 엑스알피 비상 손절/.test(t)), said.join('\n'));
  assert.equal(J.trades().at(-1).why, 'stop');
  assert.ok(Date.now() - S.load('lastTick', 0) < 5000);
});

test('📵 📐 종가 확인 손절: 5분봉(조회) 중 손절선 아래 마감한 봉이 있으면 팖 · 꼬리만이면 들고 감', async () => {
  // 마감 아래: 1분봉은 꼬리만 (종가 위) · 5분봉 하나가 978 마감
  let { e, said, sold } = await engine();
  let p = fdPos(); e.st.positions = [p];
  let x = suspend(e, { px: 990, bar: i => (i === 6 ? { low_price: 975 } : {}), k5: t0 => [0, 1, 2, 3].map(j => ({ candle_date_time_kst: kst(Math.floor(t0 / 300e3) * 300e3 + j * 300e3), trade_price: j === 1 ? 978 : 995, low_price: j === 1 ? 975 : 990, high_price: 1001 })) });
  await e.tick();
  assert.ok(x.calls.includes('candles:5'), '5분봉을 받음');
  assert.equal(sold.length, 1); assert.equal(p.fd.p, 'close');
  // 꼬리만: 5분봉 종가 모두 위 → 안 팖 · wk +1
  ({ e, said, sold } = await engine());
  p = fdPos(); e.st.positions = [p];
  suspend(e, { px: 990, bar: i => (i === 6 ? { low_price: 975 } : {}), k5: t0 => [0, 1, 2, 3].map(j => ({ candle_date_time_kst: kst(Math.floor(t0 / 300e3) * 300e3 + j * 300e3), trade_price: 990, low_price: j === 1 ? 975 : 988, high_price: 1001 })) });
  await e.tick();
  assert.equal(sold.length, 0); assert.equal(e.st.positions.length, 1); assert.equal(p.fd.wk, 1);
  assert.ok(said.some(t => t.includes('엑스알피 꼬리만 → 들고 감')));
  // 아직 닫히지 않은 지금 5분봉은 '마감' 으로 안 셈
  assert.equal(C.gapCloseBelow({ stop: 980 }, [{ candle_date_time_kst: kst(Math.floor(Date.now() / 300e3) * 300e3), trade_price: 970 }], Date.now() - 600e3), null);
});

test('📵 보통 손절 · 추적 손절(최고가 먼저) · 본전 손절 · 시간 손절 · 목표가(스윙) — 꺼진 동안 봉으로', async () => {
  // 보통 손절
  let r = await engine(); r.e.st.positions = [pos()];
  suspend(r.e, { px: 990, bar: i => (i === 4 ? { low_price: 975 } : {}) });
  await r.e.tick(); assert.equal(r.sold.length, 1); assert.equal(J.trades().at(-1).why, 'stop');
  // ⚡ 추적 (스캘핑 점검 통과): 꺼진 동안 최고 1050 → 추적선 1044.75 · 그 뒤 1040 까지 → 추적 손절
  r = await engine({ style: 'scalp' });
  let p = pos({ scalp: true, checked: true, peak: 1010, trailPct: 0.5, stop: 1005, openedAt: Date.now() - 25 * 60e3, target: 1100 }); r.e.st.positions = [p];
  suspend(r.e, { px: 1046, bar: i => (i === 3 ? { high_price: 1050, low_price: 1046 } : i > 3 ? { low_price: 1040, high_price: 1046 } : { low_price: 1006, high_price: 1010 }) });
  await r.e.tick();
  assert.equal(+p.stop.toFixed(2), 1044.75); assert.equal(p.peak, 1050); assert.equal(r.sold.length, 1); assert.equal(J.trades().at(-1).why, 'trailstop');
  // 같은데 최고 뒤 안 내려옴 → 선만 올리고 들고 감
  r = await engine({ style: 'scalp' });
  p = pos({ scalp: true, checked: true, peak: 1010, trailPct: 0.5, stop: 1005, openedAt: Date.now() - 25 * 60e3, target: 1100 }); r.e.st.positions = [p];
  suspend(r.e, { px: 1049, bar: i => (i === 19 ? { high_price: 1050, low_price: 1046 } : { low_price: 1006, high_price: 1010 }) });
  await r.e.tick();
  assert.equal(r.sold.length, 0); assert.equal(+p.stop.toFixed(2), 1044.75); assert.ok(r.said.some(t => t.includes('엑스알피 추적선 올림')));
  // 본전 (스윙): 1R(1020) 넘었다가 본전(1001.8) 아래로 → 본전 손절
  r = await engine(); p = pos(); r.e.st.positions = [p];
  suspend(r.e, { px: 1003, bar: i => (i === 2 ? { high_price: 1025 } : i === 9 ? { low_price: 1001 } : {}) });
  await r.e.tick();
  assert.equal(r.sold.length, 1); assert.ok(p.stop > 1001 && p.stop < 1002);
  // 시간 손절: 꺼진 동안 시간이 지남 → 지금 값으로 바로
  r = await engine({ timeStopMin: 30 }); r.e.st.positions = [pos({ openedAt: Date.now() - 120 * 60e3 })];
  suspend(r.e, { px: 1001 });
  await r.e.tick();
  assert.equal(r.sold.length, 1); assert.equal(J.trades().at(-1).why, 'time'); assert.ok(r.said.some(t => t.includes('엑스알피 시간 손절')));
  // 목표가 (스윙): 꺼진 동안 1045 찍고 1030 → 계획대로 지금 익절 (본전 위)
  r = await engine(); r.e.st.positions = [pos()];
  suspend(r.e, { px: 1030, bar: i => (i === 5 ? { high_price: 1045 } : {}) });
  await r.e.tick();
  assert.equal(r.sold.length, 1); assert.equal(J.trades().at(-1).why, 'target');
});

test('📵 조회 실패면 lastTick 을 안 넘김 (다음 틱이 다시) · 겹치는 틱은 기다림 · 화면 다시 봄 · pageshow · focus', async () => {
  const { e } = await engine(); e.st.positions = [pos()];
  const t0 = Date.now() - 30 * 60e3; S.save('lastTick', t0);
  e.api = { ticker: async () => { throw new Error('net'); }, candles: async () => [], warnings: async () => [] };
  assert.equal(await e.gapFirst(), false); assert.equal(S.load('lastTick', 0), t0);
  e.gapBusy = true; S.save('lastTick', t0); await e.tick(); assert.equal(S.load('lastTick', 0), t0, '점검 중엔 틱이 아무것도 안 함'); e.gapBusy = false;
  const main = read('app/js/main.js');
  assert.match(main, /addEventListener\('pageshow', \(\) => \{ if \(engine\.timer\) \{ keepAwake\(\); engine\.resume\?\.\('pageshow'\); \} \}\)/);
  assert.match(main, /addEventListener\('focus', \(\) => \{ if \(engine\.timer\) engine\.resume\?\.\('focus'\); \}\)/);
  const eng = read('app/js/engine.js');
  assert.ok(eng.indexOf('await this.gapFirst?.()') < eng.indexOf('this.rollDay();\n    try { bsSet'), '틱 맨 앞');
  assert.equal(C.gapLine(12, ['A 손절', 'B 그대로']), '📵 앱 꺼짐 12분 → 다시 점검: A 손절 · B 그대로');
});

test('📵 gapTrail: 최고가 먼저 올림(보수적) · 🐘 계획 본전 · 올리기만', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  const bars = hs => hs.map(([h, l], i) => ({ candle_date_time_kst: kst(Date.now() - (hs.length - i) * 60e3), high_price: h, low_price: l }));
  const p = { entry: 100, initStop: 99, stop: 100.5, scalp: true, checked: true, peak: 101, trailPct: 0.5 };
  const g = C.gapTrail(p, bars([[101, 100.6], [103, 102], [102.6, 102.4]]), 102.6, cfg);
  assert.equal(g.kind, 'trail'); assert.equal(+p.stop.toFixed(3), 102.485); assert.equal(g.why, 'trailstop', '최고 뒤 102.4 < 102.485');
  const big = { entry: 100, initStop: 98, stop: 98, big4: { be: 0.6, bt: 0.18 } };
  assert.equal(C.gapTrail(big, bars([[100.7, 100.3], [100.5, 100.2]]), 100.4, cfg).why, '');
  assert.equal(+big.stop.toFixed(2), 100.18); assert.equal(big.beDone, true);
  const low = { entry: 100, initStop: 99, stop: 101.6, scalp: true, checked: true, peak: 102, trailPct: 0.5, stopHi: 101.6 };
  assert.equal(C.gapTrail(low, bars([[101, 100]]), 100.5, cfg).kind, '', '최고가가 낮으면 선을 내리지 않음'); assert.equal(low.stop, 101.6);
});

// ── 🔬 실제 슬리피지 ─────────────────────────────────────────────────────────
test('🔬 체결 기록 → 튼튼한 평균 · 0.05% 쪽으로 당김 · 코인별 10건부터 · 손절 매도는 학습 안 함 · 왕복 비용 한 곳', () => {
  S.save('fills', []); S.save('slips', []); BK.bookClear();
  const cfg = { mode: 'dry', feePct: 0.04, slippagePct: 0.05 };
  assert.deepEqual(SL.slipModel(cfg, 'KRW-A'), { v: 0.05, src: 'prior', n: 0 });
  assert.equal(SL.costOf('KRW-A', cfg), 0.18, '기록 없으면 예전 그대로');
  assert.equal(SL.recordFill({ market: 'KRW-A', side: 'buy', ref: 1000, avg: 1001, bid: 999, ask: 1001, krw: 50000 }), 0.1);
  const f0 = SL.fills()[0]; assert.equal(f0.sp, 0.2); assert.equal(f0.krw, 50000);
  // 전체 1건: (1 × 0.1 + 10 × 0.05) / 11
  assert.equal(SL.slipModel(cfg, 'KRW-A').v, 0.0545); assert.equal(SL.slipModel(cfg, 'KRW-A').src, 'all');
  // 튄 값(5%)은 ±1% 로 잘리고 위아래 10% 버림
  for (let i = 0; i < 9; i++) SL.recordFill({ market: 'KRW-A', side: i % 2 ? 'sell' : 'buy', ref: 1000, avg: i % 2 ? 999.8 : 1000.2, why: 'target' });
  SL.recordFill({ market: 'KRW-A', side: 'buy', ref: 1000, avg: 1050 });
  SL.recordFill({ market: 'KRW-A', side: 'sell', ref: 1000, avg: 900, why: 'stop' }); // 손절 매도: 학습 안 함
  const m = SL.slipModel(cfg, 'KRW-A');
  assert.equal(m.src, 'coin'); assert.equal(m.n, 11);
  assert.ok(m.v > 0.02 && m.v < 0.06, `튄 값에 안 끌려감 ${m.v}`);
  assert.equal(SL.slipModel(cfg, 'KRW-B').src, 'all', '다른 코인은 전체');
  assert.equal(J.slipPct(cfg, 'KRW-A'), m.v, '📏 예전 길(J.roundTrip)도 같은 값 (가상 모드에서도)');
  assert.equal(J.roundTrip(cfg, 'KRW-A', 0), +(0.08 + m.v * 2).toFixed(3));
  assert.equal(SL.slipModel({ ...cfg, slipLearn: false }, 'KRW-A').v, 0.05);
  // 📋 현황판 한 줄
  assert.match(SL.slipBoardText(cfg), /^🔬 평균 슬리피지 0\.\d\d% \(매수 0\.\d\d · 매도 0\.\d\d, 11건\)/);
  assert.match(SL.slipBoardText(cfg, []), /실전 체결 0건/);
  S.save('fills', []);
});

test('🔬 지금 호가·깊이를 비용에: 호가 차이가 크면 그것 · 1호가보다 큰 주문은 조금 더 · 1년 시험은 지금 호가 안 봄', () => {
  S.save('fills', []); BK.bookClear();
  const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05 }, now = Date.now();
  BK.bookPut('KRW-A', [{ ask_price: 1003, bid_price: 997, ask_size: 10, bid_size: 10 }], now);
  assert.equal(BK.bookNow('KRW-A', now).sp, 0.6);
  assert.equal(SL.costOf('KRW-A', cfg, { now }), +(0.08 + 0.1 + 0.6).toFixed(3));
  assert.equal(SL.costOf('KRW-A', cfg, { now, book: false }), 0.18);
  assert.ok(SL.costOf('KRW-A', cfg, { now, krw: 20060 }) > SL.costOf('KRW-A', cfg, { now, krw: 5000 }), '1호가 10,030원 넘는 주문');
  assert.equal(SL.costOf('KRW-A', cfg, { now: now + 6000 }), 0.18, '5초 지나면 낡음');
  // 쓰는 곳: 📐 1년 시험 · 🎯 즉시 회의 · 🎯 관문 · 💸 비용 문턱
  assert.match(read('app/js/setups.js'), /const rt = costOf\(m, this\.cfg, \{ book: false \}\)/);
  assert.match(read('app/js/instant.js'), /rt: costOf\('', this\.cfg\)/);
  const eng = read('app/js/engine.js');
  assert.match(eng, /rt: costOf\('', this\.cfg\) \}\); \/\/ 🔬 v200/);
  assert.match(eng, /feeGate\(sz\.targetPct, costOf\(res\.market, this\.cfg, \{ spreadPct: res\.pick\.book\?\.spreadPct, krw: sz\.krw \}\)/);
  assert.equal((eng.match(/noteFill\(/g) || []).length, 4); assert.equal((eng.match(/J\.recordSlip\(/g) || []).length, 0);
  BK.bookClear();
});

test('🔬 noteFill: 예전 📏 기록 + 새 기록 (보낼 때 1호가 · 금액) · uuid 없으면(가상) 안 셈', () => {
  S.save('fills', []); S.save('slips', []);
  assert.equal(SL.noteFill('KRW-A', 'buy', 1000, { avg: 1001, cost: 5000 }), null);
  assert.equal(SL.noteFill('KRW-A', 'buy', 1000, { uuid: 'u', avg: 1001, cost: 7000, ob: { bid: 999, ask: 1000 } }), 0.1);
  assert.equal(SL.noteFill('KRW-A', 'sell', 1000, { uuid: 'v', avg: 998, qty: 5, ob: { bid: 998, ask: 1000 } }, 'meetsell'), 0.2);
  const [a, b] = SL.fills();
  assert.deepEqual([a.side, a.bid, a.ask, a.krw], ['buy', 999, 1000, 7000]); assert.deepEqual([b.side, b.why, b.krw], ['sell', 'meetsell', 4990]);
  assert.equal(J.slips().length, 2);
  S.save('fills', []); S.save('slips', []);
});

// ── 📖 실시간 호가 ──────────────────────────────────────────────────────────
function fakeWS() {
  const made = [];
  class FakeWS { constructor(u) { this.u = u; this.sent = []; made.push(this); } send(x) { this.sent.push(x); } close() { this.closed = true; } }
  return { made, FakeWS };
}
test('📖 웹소켓 호가: 구독에 orderbook (엔진이 onBook 을 줄 때만) · 기본·짧은 이름 · 가격·5분봉엔 안 씀', async () => {
  BK.bookClear();
  const ob = { type: 'orderbook', code: 'KRW-XRP', timestamp: 1700000000000, orderbook_units: [{ ask_price: 1001, bid_price: 1000, ask_size: 50, bid_size: 70 }] };
  assert.deepEqual(R.parseMsg(JSON.stringify(ob)), { kind: 'book', market: 'KRW-XRP', units: ob.orderbook_units, ts: 1700000000000 });
  assert.equal(R.parseMsg('{"ty":"orderbook","cd":"KRW-A","obu":[{"ap":2,"bp":1,"as":1,"bs":1}]}').kind, 'book');
  assert.equal(R.parseMsg('{"type":"orderbook","code":"KRW-BTC"}'), null);
  assert.deepEqual(JSON.parse(R.subMsg(['KRW-A'], { ticket: 't', book: true }))[2], { type: 'orderbook', codes: ['KRW-A'] });
  let t = 1_700_000_000_000; const { made, FakeWS } = fakeWS(), ticks = [], books = [];
  const r = new R.Realtime({ onTick: x => ticks.push(x), onBook: b => books.push(b), WS: FakeWS, now: () => t, timers: false });
  r.start(); r.want(['KRW-XRP']); made[0].onopen();
  assert.equal(JSON.parse(made[0].sent[0])[2].type, 'orderbook');
  r.handle(JSON.stringify(ob), t);
  assert.equal(books.length, 1); assert.equal(ticks.length, 0); assert.equal(r.fresh('KRW-XRP', t), false, '호가는 가격 신선함이 아님');
  // 엔진: onRtBook → 호가 표
  const { e } = await engine();
  e.onRtBook({ market: 'KRW-XRP', units: ob.orderbook_units, at: Date.now() });
  const b = BK.bookNow('KRW-XRP'); assert.equal(b.bid, 1000); assert.equal(b.depth, 50050); assert.equal(+b.sp.toFixed(3), 0.1);
  assert.match(read('app/js/engine.js'), /onBook: b => this\.onRtBook\?\.\(b\)/);
  BK.bookClear();
});

test('📖 매수 관문: 넓으면 30초까지 다시 봄 → 좁혀지면 삼 · 안 좁혀지면 이유와 안 삼 · 낡으면 조회(실전만) · 매도는 안 기다림', async () => {
  BK.bookClear(); S.save('bookStats', {});
  const u = (a, b) => [{ ask_price: a, bid_price: b, ask_size: 100, bid_size: 100 }];
  const { e, said } = await engine({ mode: 'live' });
  // 평소 0.1% (표본 3개 · 10초 간격)
  const t = Date.now() - 60e3; for (let i = 0; i < 3; i++) BK.bookPut('KRW-A', u(1001, 1000), t + i * 11e3);
  assert.equal(BK.normSpread('KRW-A'), 0.1); assert.equal(BK.wideLim('KRW-A'), 0.25);
  BK.bookPut('KRW-A', u(1001, 1000), Date.now());
  assert.equal(await e.bookGate('KRW-A'), '', '평소면 바로');
  // 넓음(0.6%) → 두 번 기다린 뒤 좁혀짐
  BK.bookPut('KRW-A', u(1003, 997), Date.now());
  let n = 0; e.bookSleep = async () => { if (++n === 2) BK.bookPut('KRW-A', u(1001, 1000), Date.now()); else BK.bookPut('KRW-A', u(1003, 997), Date.now()); };
  e.api = { orderbook: async () => { throw new Error('조회 안 해야 함'); } };
  assert.equal(await e.bookGate('KRW-A'), ''); assert.equal(n, 2);
  assert.ok(said.some(s => s.includes('📖 KRW-A'.slice(4)) || s.includes('호가 차이가 0.60%로 넓어요')));
  // 끝까지 넓음 → 10번 보고 안 삼
  n = 0; BK.bookPut('KRW-A', u(1003, 997), Date.now()); e.bookSleep = async () => { n++; BK.bookPut('KRW-A', u(1003, 997), Date.now()); };
  const why = await e.bookGate('KRW-A', 50e4);
  assert.equal(n, 10); assert.match(why, /^📖 A 호가 차이 0\.60%가 30초 기다려도 선\(0\.25%\) 아래로 안 좁혀져 사지 않습니다/); assert.match(why, /1호가 100,300원 < 주문 500,000원/);
  assert.deepEqual(S.load('bookStats', {}), { ok: 1, skip: 1 });
  // 실시간 호가가 낡음 → 실전은 조회로
  BK.bookClear(); let rest = 0;
  e.api = { orderbook: async ms => { rest++; return [{ market: ms[0], orderbook_units: u(1001, 1000) }]; } };
  assert.equal(await e.bookGate('KRW-B'), ''); assert.equal(rest, 1);
  e.cfg.mode = 'dry'; BK.bookClear(); assert.equal(await e.bookGate('KRW-C'), ''); assert.equal(rest, 1, '가상은 조회 안 늘림');
  e.cfg.mode = 'live'; e.cfg.bookGate = 'off'; BK.bookPut('KRW-A', u(1010, 990), Date.now()); assert.equal(await e.bookGate('KRW-A'), '');
  // 브로커: 매수만 관문 · 매도는 preBuy 를 안 부름
  const br = new Broker({}, { mode: 'dry', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 });
  let asked = 0; br.preBuy = async () => { asked++; return '📖 넓음'; };
  await assert.rejects(br.buy({ cash: 1e6 }, 'KRW-A', 10000, 1000), /📖 넓음/);
  const s = await br.sell({ cash: 0 }, { market: 'KRW-A', qty: 10, mode: 'dry' }, 1000, 'stop');
  assert.equal(asked, 1); assert.ok(s.proceeds > 0);
  assert.match(read('app/js/engine.js'), /this\.broker\.preBuy = \(m, krw\) => this\.bookGate\?\.\(m, krw\);/);
  BK.bookClear();
});

test('📦 v200: SW 목록 · README', () => {
  const sw = read('app/sw.js');
  for (const f of ['js/book.js', 'js/slippage.js', 'js/catchup.js']) assert.ok(sw.includes(`'${f}'`), f);
  const md = read('app/README.md');
  assert.match(md, /v200/); assert.match(md, /📵 앱 꺼짐 보호/); assert.match(md, /🔬 실제 슬리피지/); assert.match(md, /📖 실시간 호가/);
});
