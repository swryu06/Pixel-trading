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
  assert.equal(await e.gapFirst(), 'fail'); assert.equal(S.load('lastTick', 0), t0);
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
  // 전체 1건: 아직 안 믿음 (전체도 10건부터) → 설정값
  assert.deepEqual(SL.slipModel(cfg, 'KRW-A'), { v: 0.05, src: 'prior', n: 0 });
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
  assert.match(read('app/js/engine.js'), /onBook: b => \{ try \{ this\.onRtBook\?\.\(b\)/); // 🔧 v212 검사: 데스크 호가는 따로 차례로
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
  assert.deepEqual(await e.bookGate('KRW-A'), { px: 1000.5 }, '좁혀지면 삼 (그때 호가 가운데 값)'); assert.equal(n, 2);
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
  assert.match(read('app/js/engine.js'), /this\.broker\.preBuy = \(m, krw, px, plan\) => this\.preBuyGate\?\.\(m, krw, px, plan\);/);
  BK.bookClear();
});

test('📦 v200: SW 목록 · README', () => {
  const sw = read('app/sw.js');
  for (const f of ['js/book.js', 'js/slippage.js', 'js/catchup.js']) assert.ok(sw.includes(`'${f}'`), f);
  const md = read('app/README.md');
  assert.match(md, /v200/); assert.match(md, /📵 앱 꺼짐 보호/); assert.match(md, /🔬 실제 슬리피지/); assert.match(md, /📖 실시간 호가/);
});

// ── 🔧 v200 검사 뒤 손봄 ─────────────────────────────────────────────────────
test('🔧 📖 가진 코인에 더 사기는 안 기다림 (사는 동안 손절이 밀리지 않게) · 안 산 건 실패 아님 · 기다린 뒤 결정 가격', async () => {
  BK.bookClear(); S.save('bookStats', {});
  const u = (a, b) => [{ ask_price: a, bid_price: b, ask_size: 100, bid_size: 100 }];
  const { e } = await engine({ mode: 'live' });
  e.st.positions = [pos()];
  BK.bookPut('KRW-XRP', u(1003, 997), Date.now());
  let slept = 0; e.bookSleep = async () => { slept++; };
  const why = await e.preBuyGate('KRW-XRP', 10000);
  assert.equal(slept, 0, '기다리지 않음'); assert.match(why, /^📖 XRP 호가 차이 0\.60%가 선\(0\.25%\)보다 넓어 더 사지 않습니다/);
  // 새 코인은 기다림 · 기다리는 사이 호가를 못 읽으면 막지 않음 (지금 시세를 결정 가격으로)
  BK.bookPut('KRW-A', u(1003, 997), Date.now()); e.prices['KRW-A'] = 1001;
  e.api = { orderbook: async () => { throw new Error('net'); } };
  e.bookSleep = async () => { slept++; BK.bookClear(); };
  assert.deepEqual(await e.preBuyGate('KRW-A', 10000), { px: 1001 }); assert.equal(slept, 1);
  // 좁혀지면 그때 호가 가운데 값
  BK.bookPut('KRW-A', u(1003, 997), Date.now());
  e.bookSleep = async () => { BK.bookPut('KRW-A', u(1011, 1010), Date.now()); };
  assert.deepEqual(await e.bookGate('KRW-A'), { px: 1010.5 });
  // 브로커: 안 사면 bookSkip (오류 폭주 차단에 안 셈) · 기다렸으면 price·ref 를 바꿈
  const br = new Broker({}, { mode: 'dry', feePct: 0, slippagePct: 0, capitalKRW: 1e6 });
  br.preBuy = async () => '📖 넓음';
  const err = await br.buy({ cash: 1e6 }, 'KRW-A', 10000, 1000).catch(x => x);
  assert.equal(err.bookSkip, true); assert.equal(err.nofill, true, '🔀 v199 합침: 안 산 것 = nofill (모든 매수 길이 횟수를 돌려줌)');
  let errs = 0; e.breaker = { recordError: () => { errs++; } };
  e.fail(err); assert.equal(errs, 0); e.fail(new Error('x')); assert.equal(errs, 1);
  br.preBuy = async () => ({ px: 1010 });
  const f = await br.buy({ cash: 1e6 }, 'KRW-A', 10100, 1000);
  assert.equal(f.avg, 1010); assert.equal(f.ref, 1010);
  S.save('fills', []); S.save('slips', []);
  assert.equal(SL.noteFill('KRW-A', 'buy', 1000, { uuid: 'u', avg: 1011, ref: 1010, cost: 5000 }), 0.099, '기다린 30초 움직임은 슬리피지로 안 셈');
  // 엔진 쪽: 넓은 호가로 안 산 매수는 하루 횟수를 돌려줌 · 나눠 사기는 그만두지 않음
  const eng = read('app/js/engine.js');
  // 🔀 v200·v199 합침: 안 산 것(bookSkip)은 nofill 도 → 하루 횟수는 v199 nofill 길이 한 번만 돌려줌 · 메시지는 실패가 아님
  assert.match(eng, /if \(e\?\.nofill && !wasScout\) this\.tradeBack\(\);[\s\S]{0,200}else if \(e\?\.bookSkip\) this\.ui\.say\('GUARD', e\.message\)/);
  assert.match(eng, /if \(e\?\.nofill\) this\.tradeBack\(\); if \(e\?\.bookSkip\) \{ this\.ui\.say\('GUARD', `🚩 선발대: /);
  assert.match(read('app/js/bigdca.js'), /if \(e\?\.bookSkip\) \{ this\.dcaSay\(pos, `쉼: \$\{e\.message\}`\); return null; \}/);
  assert.match(read('app/js/engine-fast.js'), /if \(err\?\.bookSkip\) \{ this\.save\(\); this\.log\(/);
  S.save('fills', []); S.save('slips', []); BK.bookClear();
});

test('🔧 📖 ✂ 더 사는 중 손절: 넓은 호가에서도 매수가 바로 끝나 손절이 다음 점검에 바로 나감', async () => {
  BK.bookClear();
  const { e, sold } = await engine({ mode: 'dry' });
  const p = pos({ split: { rest: 50000, at: Date.now() - 1000, stopPct: 2 } }); e.st.positions = [p];
  BK.bookPut('KRW-XRP', [{ ask_price: 1006, bid_price: 1000, ask_size: 100, bid_size: 100 }], Date.now());
  let slept = 0; e.bookSleep = async () => { slept++; };
  e.broker = new Broker({}, e.cfg); e.broker.preBuy = (m, krw) => e.preBuyGate(m, krw);
  const sellOrig = e.broker.sell.bind(e.broker); e.broker.sell = async (...a) => { sold.push(a[2]); return sellOrig(...a); };
  e.block = () => ''; e.fastIn = null;
  S.save('bookStats', {}); await e.splitFill(p, 1003);
  assert.equal(S.load('bookStats', {}).skip, 1, '관문을 거침'); assert.equal(slept, 0); assert.equal(p.adding, undefined, '더 사는 표시가 바로 풀림'); assert.equal(p.qty, 100, '안 삼');
  await e.close(p, 'stop', 975);
  assert.equal(sold.length, 1, '손절은 바로'); assert.equal(e.st.positions.length, 0);
  BK.bookClear();
});

test('🔧 🔬 슬리피지: 적은 기록·유리한 체결로 비용이 0 이 되지 않음 · 💱 매수호가 대기는 학습에서 뺌', () => {
  const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05 };
  assert.deepEqual(SL.slipModel(cfg, 'KRW-A', [{ m: 'KRW-A', side: 'buy', pct: -0.6 }]), { v: 0.05, src: 'prior', n: 0 }, '1건은 안 믿음');
  const neg = Array.from({ length: 12 }, () => ({ m: 'KRW-A', side: 'buy', pct: -0.6 }));
  const m = SL.slipModel(cfg, 'KRW-A', neg);
  assert.equal(m.src, 'coin'); assert.equal(m.v, 0.025, '바닥: 설정의 절반');
  assert.equal(SL.robustMean([-0.6]), -0.25, '유리한 쪽은 −0.25% 까지만');
  const mk = Array.from({ length: 12 }, () => ({ m: 'KRW-A', side: 'buy', pct: -0.1, mk: 1 }));
  assert.equal(SL.slipModel(cfg, 'KRW-A', mk).src, 'prior', '매수호가 대기 체결은 학습 안 함');
  S.save('fills', []); S.save('slips', []);
  SL.noteFill('KRW-A', 'buy', 1000, { uuid: 'u', avg: 999, cost: 5000, mk: { qty: 5 } });
  assert.equal(SL.fills()[0].mk, 1); assert.equal(J.slips().length, 0, '예전 📏 에도 안 넣음');
  // 체결 뒤 호가는 '보낼 때 1호가' 로 안 씀
  BK.bookPut('KRW-A', [{ ask_price: 1001, bid_price: 1000, ask_size: 1, bid_size: 1 }], Date.now());
  SL.noteFill('KRW-A', 'buy', 1000, { uuid: 'v', avg: 1001, cost: 5000 });
  assert.equal(SL.fills()[1].bid, undefined);
  S.save('fills', []); S.save('slips', []); BK.bookClear();
});

test('🔧 📵 조회가 두 번 실패해도 꺼진 동안 점검을 잃지 않음 → 조회가 되면 그때 되짚어 팖', async () => {
  const { e, said, sold } = await engine();
  e.st.positions = [fdPos()];
  const { t0 } = suspend(e, { px: 985, bar: i => (i === 7 ? { low_price: 965 } : {}) });
  const ok = e.api.ticker; e.api.ticker = async () => { throw new Error('net'); };
  await assert.rejects(e.tick());
  assert.equal(S.load('lastTick', 0), t0, '못 했으니 안 넘김');
  e.api.ticker = ok;
  await e.tick();
  assert.equal(sold.length, 1); assert.ok(said.some(t => /^📵 앱 꺼짐 \d+분 → 다시 점검: 엑스알피 비상 손절/.test(t)), said.join('\n'));
  // 조회 첫 번은 실패 · 틱 안의 보유 조회는 성공 → 그 자리 되짚기가 하고 lastTick 을 넘김
  const r = await engine(); r.e.st.positions = [fdPos()];
  suspend(r.e, { px: 985, bar: i => (i === 7 ? { low_price: 965 } : {}) });
  const ok2 = r.e.api.ticker; let n = 0; r.e.api.ticker = async m => { if (++n === 1) throw new Error('net'); return ok2(m); };
  await r.e.tick();
  assert.equal(r.sold.length, 1); assert.ok(Date.now() - S.load('lastTick', 0) < 5000);
});

test('🔧 📵 꺼지기 전 꼬리로 최고점·본전선을 올리지 않음 · 5분봉이 모자라면 예전 방식도 봄 · 조회에 없는 코인은 옛 값으로 안 팖', async () => {
  // 꺼지기 바로 전 1분봉 최고 1025 (1R 1020 넘음) · 꺼진 동안은 1002 까지 · 지금 1001 → 본전선으로 안 올림 · 안 팖
  const r = await engine(); const p = pos(); r.e.st.positions = [p];
  const { t0 } = suspend(r.e, { px: 1001 });
  const one = await r.e.api.candles('KRW-XRP', 1);
  r.e.api.candles = async () => [{ candle_date_time_kst: kst(Math.floor(t0 / 60e3) * 60e3 - 60e3), high_price: 1025, low_price: 1000, trade_price: 1001 }, ...one];
  await r.e.tick();
  assert.equal(r.sold.length, 0); assert.equal(p.stop, 980); assert.ok(!(p.peak > 1002));
  assert.equal(C.gapBars([{ candle_date_time_kst: kst(t0 - 60e3) }, { candle_date_time_kst: kst(t0 + 60e3) }], t0).length, 1);
  assert.equal(C.gapBars([{ candle_date_time_kst: kst(t0 + 60e3) }], t0, t0 + 120e3).length, 0, '산 뒤 봉만');
  // 5분봉이 꺼진 시각까지 못 닿음 → null (예전 방식으로) · 닿으면 false · 아래 마감 봉이 있으면 true
  const now = Date.now(), from = now - 3000 * 60e3, b5 = t => ({ candle_date_time_kst: kst(t), trade_price: 990 });
  const late = Array.from({ length: 10 }, (_, i) => b5(Math.floor(now / 300e3) * 300e3 - (i + 1) * 300e3));
  assert.equal(C.gapCloseBelow({ stop: 980 }, late, from, now), null);
  assert.equal(C.gapCloseBelow({ stop: 980 }, [b5(Math.floor(from / 300e3) * 300e3), ...late], from, now), false);
  assert.equal(C.gapCloseBelow({ stop: 995 }, late, from, now), true);
  // 조회에 없는 코인 (거래 정지 등): 꺼지기 전 값(손절선 아래)으로 팔지 않음
  const q = await engine({ timeStopMin: 30 }); q.e.st.positions = [pos({ openedAt: Date.now() - 120 * 60e3 })];
  suspend(q.e, { px: 1001 });
  q.e.api.ticker = async () => []; q.e.prices['KRW-XRP'] = 900;
  await q.e.gapFirst();
  assert.equal(q.sold.length, 0); assert.ok(q.said.some(t => t.includes('엑스알피 지금 값 없음')), q.said.join('\n'));
});

test('🔧 📵 화면 보임·pageshow·focus 가 한꺼번에 와도 틱은 한 번 · focus 는 밀린 게 없으면 안 함 · 📖 호가만 와선 실시간이 살아 있지 않음 · 평소 호가 정리', async () => {
  const { e } = await engine(); let n = 0; e.tick = async () => { n++; }; e.timer = 1;
  S.save('lastTick', Date.now() - 5 * 60e3);
  const t = Date.now(); e.resume('visible', t); e.resume('pageshow', t + 100); e.resume('focus', t + 300);
  assert.equal(n, 1);
  S.save('lastTick', t + 3000); assert.equal(e.resume('focus', t + 4000), null); assert.equal(n, 1, '밀린 게 없음');
  e.resume('visible', t + 4000); assert.equal(n, 2);
  assert.match(read('app/js/main.js'), /if \(engine\.resume\) engine\.resume\('visible'\); else engine\.tick\(\)/);
  // 실시간: 호가만 와선 lastMsg 를 안 올림
  let now = 1_700_000_000_000; const { made, FakeWS } = fakeWS();
  const r = new R.Realtime({ onBook: () => {}, WS: FakeWS, now: () => now, timers: false });
  r.start(); r.want(['KRW-XRP']); made[0].onopen();
  const at0 = r.lastMsg; now += 10e3;
  r.handle(JSON.stringify({ type: 'orderbook', code: 'KRW-XRP', orderbook_units: [{ ask_price: 2, bid_price: 1, ask_size: 1, bid_size: 1 }] }), now);
  assert.equal(r.lastMsg, at0);
  // 평소 호가: 3일 넘은 코인 지움 · 80개만
  const nn = { 'KRW-OLD': { s: [0.1], at: Date.now() - 4 * 864e5 } };
  for (let i = 0; i < 90; i++) nn['KRW-C' + i] = { s: [0.1], at: Date.now() - i * 1000 };
  BK.normPrune(nn);
  assert.equal(nn['KRW-OLD'], undefined); assert.equal(Object.keys(nn).length, 80); assert.ok(nn['KRW-C0'] && !nn['KRW-C89']);
});
