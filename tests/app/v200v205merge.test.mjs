// 🔀 v200·v205 합침: 📖 안 산 것 = nofill (모든 매수 길) · 🔬 새 체결 자리 noteFill · costOf 한 곳 · 📵 자기 계획 보유 되짚기 · 😴 기준 새로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const GP = await import('../../app/js/catchup.js');
const CB = await import('../../app/js/codebuy.js');
const T3 = await import('../../app/js/tp3.js');
const FT = await import('../../app/js/fulltest.js');
const RS = await import('../../app/js/research.js');
const { Engine } = await import('../../app/js/engine.js');
const { Broker } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 22, 3, 0); // 한국 12:00
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const bar = (ms, h, l, c = l) => ({ candle_date_time_kst: kst(ms), high_price: h, low_price: l, trade_price: c });

test('📖 브로커: 넓은 호가로 안 산 것은 bookSkip 이자 nofill (모든 매수 길이 v199 길로 횟수를 한 번만 돌려줌)', async () => {
  const br = new Broker({}, { mode: 'dry', feePct: 0, slippagePct: 0, capitalKRW: 1e6 });
  br.preBuy = async () => '📖 넓음';
  const err = await br.buy({ cash: 1e6 }, 'KRW-A', 10000, 1000).catch(x => x);
  assert.equal(err.bookSkip, true); assert.equal(err.nofill, true);
  // 엔진 쪽 코드는 nofill 로 한 번만 돌려줌 (bookSkip 길에서 또 빼지 않음)
  const eng = read('app/js/engine.js'), fast = read('app/js/engine-fast.js');
  assert.doesNotMatch(eng, /bookSkip\) \{ (if \(!wasScout\) \{ )?this\.st\.day\.trades = Math\.max/);
  assert.doesNotMatch(fast, /bookSkip\) \{ this\.st\.day\.trades = Math\.max/);
  for (const f of ['codebuy', 'codelane']) { const s = read(`app/js/${f}.js`); assert.match(s, /noteFill\(/, f); assert.doesNotMatch(s, /J\.recordSlip/, f); assert.match(s, /err\?\.bookSkip/, f); }
});

test('🤖 코드 매수 한 길: 📖 넓은 호가로 안 삼 → 하루·오토·코드 횟수 돌려줌 · 오류 폭주에 안 셈 · "실패" 안 말함 · 잠금 풂', async () => {
  mem.clear();
  const said = [], logs = []; let errs = 0;
  const e = {
    ...CB.methods,
    cfg: { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0, chartScalp: 'off' },
    st: { kill: false, positions: [], day: { trades: 0, code: 0, realized: 0, startEquity: 1e6 }, auto: { bought: 0 }, pending: null },
    prices: {}, names: {}, autoOn: false, scalpAuto: true, buyN: 0,
    ph: () => ({ phase: 'trade' }), block: () => '', equity: () => 1e6, unrealized: () => 0, dayUnreal: () => 0, save() {}, log: t => logs.push(t),
    tradeBack() { if (this.st.day.trades > 0) this.st.day.trades -= 1; },
    breaker: { recordToolUse() {}, recordError() { errs++; } }, fail(x) { if (!x?.bookSkip) this.breaker.recordError('FIRM'); return x; },
    ui: { say: (w, t) => said.push(t), fx() {}, popup() {} },
    broker: { cashKRW: async () => 1e6, buy: async () => { throw Object.assign(new Error('📖 A 호가 차이가 넓어 사지 않습니다'), { bookSkip: true, nofill: true }); } },
  };
  const r = await e.codeBuy({ m: 'KRW-A', px: 3000, stopPct: 1, targetPct: 2, via: 'reentry', tag: 'reentry' }, T0); // 🎯 v228.118 빗썸 실제 호가 표: 100원은 1원 칸(1%) → 3000원
  assert.match(r.no, /호가 차이/); assert.equal(e.st.day.trades, 0); assert.equal(e.st.day.code, 0); assert.equal(errs, 0); assert.equal(e.codeIn, null);
  assert.ok(!said.some(t => /코드 매수 실패/.test(t))); assert.ok(logs.some(t => /호가 차이/.test(t)));
  // 진짜 실패는 그대로 실패 (오류로 셈)
  e.broker.buy = async () => { throw new Error('서버 오류'); };
  await e.codeBuy({ m: 'KRW-B', px: 3000, stopPct: 1, targetPct: 2, via: 'reentry', tag: 'reentry' }, T0);
  assert.equal(errs, 1); assert.ok(said.some(t => /코드 매수 실패/.test(t)));
  // ⚡ 차트 신호가 사는 중이면 코드 매수 안 함
  e.csIn = 'KRW-Z'; assert.equal(e.codeNo('KRW-C', T0), '다른 코드 매수 중'); e.csIn = null;
});

test('📵 자기 계획 보유 되짚기: 📦 위쪽 선 찍음 → 지금 정리 · 📈 T1 넘음 → 본전+ (그 뒤 아래면 정리) · T2(1단계 계획) → 정리 · 못 닿음 → 그대로', () => {
  const rt = 0.2, t = T0 - 30 * 60e3;
  // 📦
  const g = { entry: 100, stop: 98, grid: { lo: 99, hi: 103, sell: 102.5, maxMin: 360 } };
  assert.equal(GP.gapOwn(g, [bar(t, 102.6, 100), bar(t + 60e3, 101, 100.5)], 101, rt).why, 'target');
  assert.equal(GP.gapOwn({ ...g }, [bar(t, 102.4, 100)], 101, rt).why, '', '선 아래면 그대로');
  // 📈 3단계: T1(2%) 넘었다 → 손절선 본전+ · 그 뒤 최저가가 선 아래 → 정리
  const p3 = () => ({ entry: 100, stop: 98, initStop: 98, stopHi: 98, tp3: T3.tp3Plan({ cost: 30000, t2Pct: 4, rt, stopPct: 2 }) });
  { const p = p3(); const r = GP.gapOwn(p, [bar(t, 102.1, 101), bar(t + 60e3, 101.5, 100.1)], 100.5, rt); assert.equal(r.kind, 'be'); assert.equal(r.why, 'trailstop'); assert.ok(Math.abs(p.stop - 100.2) < 1e-9); assert.equal(p.stopHi, p.stop, '🛑 올리기만'); }
  { const p = p3(); const r = GP.gapOwn(p, [bar(t, 102.1, 101), bar(t + 60e3, 101.5, 101)], 101.2, rt); assert.equal(r.kind, 'be'); assert.equal(r.why, '', '선 위면 들고 감 (몫 팔기는 5초 점검이)'); }
  // T2 넘음 → 최고가에서 추적선
  { const p = p3(); const r = GP.gapOwn(p, [bar(t, 105, 101), bar(t + 60e3, 104, 102)], 102.5, rt); assert.equal(r.kind, 'trail'); assert.ok(Math.abs(p.stop - 105 * (1 - p.tp3.tr / 100)) < 1e-9); assert.equal(r.why, 'trailstop'); }
  // 1단계 계획(작은 금액): T2 찍었으면 계획대로 정리
  { const p = { entry: 100, stop: 98, tp3: T3.tp3Plan({ cost: 9000, t2Pct: 4, rt, stopPct: 2 }) }; assert.equal(p.tp3.n, 1); assert.equal(GP.gapOwn(p, [bar(t, 104.1, 101)], 101, rt).why, 'target'); }
  // 못 닿음
  { const p = p3(); const r = GP.gapOwn(p, [bar(t, 101, 99)], 100, rt); assert.equal(r.kind, ''); assert.equal(p.stop, 98); }
  assert.deepEqual(GP.gapOwn({ entry: 100, stop: 98 }, [bar(t, 110, 99)], 100, rt), { kind: '', why: '' }, '자기 계획이 없으면 예전 길');
});

test('📵 엔진 catchUp: 📦 박스 보유가 꺼진 동안 위쪽 선을 찍었으면 예전 절반 익절 대신 계획대로 전부 정리', async () => {
  const closed = [], said = [];
  const pos = { id: 'g1', market: 'KRW-A', name: 'A', entry: 100, stop: 98, initStop: 98, target: 102.5, openedAt: T0 - 3600e3, scalp: false, own: 1, mode: 'dry', grid: { lo: 99, hi: 103, sell: 102.5, maxMin: 360 } };
  const e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'dry', partialTakePct: 50 }, st: { positions: [pos] }, prices: {}, gapRows: null,
    api: { candles: async () => [bar(T0 - 10 * 60e3, 102.7, 100.8, 101), bar(T0 - 9 * 60e3, 101.2, 100.9, 101)] },
    ui: { say: (w, t) => said.push(t) }, log() {}, save() {}, gapRow: GP.methods.gapRow, close: async (p, why, px, frac) => { closed.push([why, px, frac]); }, exitAct: async () => { throw new Error('예전 절반 익절 길로 가면 안 됨'); } };
  await Engine.prototype.catchUp.call(e, T0 - 20 * 60e3, 20 * 60e3, [{ market: 'KRW-A', trade_price: 101 }]);
  assert.deepEqual(closed, [['target', 101, undefined]]);
  assert.ok(said.some(t => /📦 꺼진 동안 A이 계획의 위쪽 선/.test(t)));
  assert.ok(said.some(t => /📵 앱 꺼짐 20분 → 다시 점검: A 목표가/.test(t)));
});

test('😴 gapFirst: 꺼진 동안은 못 봤으니 제자리 정리 기준을 새로 (꺼지기 전 시계로 팔지 않음)', async () => {
  mem.clear();
  const pos = { id: 'p', market: 'KRW-A', name: 'A', entry: 100, stop: 98, initStop: 98, target: 103, openedAt: T0 - 3600e3, scalp: true, auto: true, stl: { a: 100, t: T0 - 3600e3, l: T0 - 120e3 }, stlNext: T0 - 1 };
  S.save('lastTick', Date.now() - 5 * 60e3);
  const e = { ...GP.methods, cfg: { ...S.DEFAULT_SETTINGS, mode: 'dry' }, st: { positions: [pos] }, prices: {}, timer: 1,
    api: { ticker: async () => [{ market: 'KRW-A', trade_price: 100 }] }, pxRest() {}, catchUp: async () => {}, ph: () => ({ phase: 'trade' }),
    exitAct: async () => {}, ui: { say() {} }, log() {}, closing: new Set() };
  assert.equal(await e.gapFirst(), true);
  assert.equal(pos.stl, undefined); assert.equal(pos.stlNext, undefined);
});

test('🔬 비용 한 곳: 📊 전체 시험·🔬 연구 시험은 costOf (기록이 없으면 설정값 그대로) · 📐 코드 매수 기대도', () => {
  mem.clear();
  assert.equal(FT.ftCost('KRW-A', {}), 0.18); assert.equal(FT.ftCost('KRW-A', { feePct: 0.04, slippagePct: 0.1 }), 0.28);
  assert.equal(RS.rsCost({}), 0.18);
  assert.match(read('app/js/codelane.js'), /liveSetup\(bars, \{ rt: rtOf\(m\)/);
  assert.match(read('app/js/chartsig.js'), /csRt\(m = ''\) \{[^\n]*costOf\(m, this\.cfg, \{ book: false \}\)/);
});
