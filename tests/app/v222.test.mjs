// 🔧 v222 매수·매도 버그 고침: 주문 직전 재확인 · 🎯 유진 전용 매도 · 결과 모르는 매수 맞추기 · 회의 ➕ · 유의 목록 · 지정가 매도 · 🎓 졸업
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Broker, intentX } = await import('../../app/js/broker.js');
const R = await import('../../app/js/risk.js');
const B = await import('../../app/js/book.js');
const G = await import('../../app/js/grad.js');
const L = await import('../../app/js/leadlane.js');
const CS = await import('../../app/js/chartsig.js');
const ST = await import('../../app/js/stale.js');
const { Engine, meetAddOk } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 24, 1, 0, 0);
const cfgD = { mode: 'dry', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, approvalMaxMovePct: 0.7 };

// ── 1+A 주문 직전 재확인 ──────────────────────────────────────────────
test('1 broker.buy: 호가 관문을 기다린 사이 새 매수 멈춤이 되면 안 삼 (nofill · bookSkip → 횟수 돌려줌)', async () => {
  const br = new Broker({}, { ...cfgD });
  let stop = '';
  br.preBuy = async () => { stop = '새 매수 멈춤'; return { px: 100.1 }; }; // 30초 기다리는 사이 멈춤
  br.preOrder = () => stop;
  const st = { positions: [] };
  await assert.rejects(br.buy(st, 'KRW-A', 10000, 100, {}), e => e.nofill && e.bookSkip && /새 매수 멈춤/.test(e.message));
  assert.equal(st.cash, undefined, '돈이 안 나감');
  stop = ''; br.preBuy = async () => ({ px: 100.1 }); br.preOrder = () => '';
  const f = await br.buy(st, 'KRW-A', 10000, 100, {});
  assert.ok(f.qty > 0, '막히지 않으면 예전처럼 삼');
});

test('1 broker.buy: 기다린 뒤 값이 길의 한도보다 움직이면 안 삼 (기본 ⚙ 0.7% · plan.maxMove)', async () => {
  const br = new Broker({}, { ...cfgD });
  br.preBuy = async () => ({ px: 102 });
  await assert.rejects(br.buy({ positions: [] }, 'KRW-A', 10000, 100, {}), e => e.nofill && e.bookSkip && /움직여/.test(e.message));
  await assert.rejects(br.buy({ positions: [] }, 'KRW-A', 10000, 100, { maxMove: 0.3 }), e => e.bookSkip);
  assert.ok((await br.buy({ positions: [] }, 'KRW-A', 10000, 100, { maxMove: 3 })).qty > 0, '길 한도 안');
  br.preBuy = async () => ''; // 안 기다렸으면 비교 안 함
  assert.ok((await br.buy({ positions: [] }, 'KRW-A', 10000, 100, { maxMove: 0.01 })).qty > 0);
});

test('A broker._makerBuy: 매수호가 대기 뒤 남은 돈을 사기 전 다시 봄 · 막히면 안 삼 (시장가 안 나감)', async () => {
  B.bookClear();
  const log = [];
  let n = 0;
  const api = {
    async accounts() { return [{ currency: 'KRW', balance: '100000' }, { currency: 'A', balance: '0' }]; },
    async orderbook() { return [{ orderbook_units: [{ ask_price: 101, bid_price: 100, ask_size: 1e6, bid_size: 1e6 }] }]; },
    async buyLimit() { log.push('limit'); return { uuid: 'L1' }; },
    async buyMarketKRW() { log.push('market'); return { uuid: 'M1' }; },
    async order() { return { state: 'cancel', executed_volume: '0' }; },
    async cancel() {},
  };
  const br = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.05, approvalMaxMovePct: 0.7 });
  br._waitFill = async () => ({ vol: 0, funds: 0, fee: 0, state: 'cancel' });
  br.preOrder = () => (++n >= 3 ? '서킷 브레이커 매수 중단 단계' : ''); // 보내기 전 2번은 통과 → 매수호가 대기 뒤 막힘
  const st = { positions: [] };
  await assert.rejects(br.buy(st, 'KRW-A', 20000, 100, { maker: { T: 20, skip: false } }), e => e.nofill && e.bookSkip);
  assert.deepEqual(log, ['limit'], '남은 돈 시장가는 안 나감');
  assert.equal((st.orderIntents || []).length, 0, '기록도 지움');
});

test('1 엔진 orderNo: 새 매수 멈춤 · 브레이커 · 빗썸 이상 · 하루 손실 · 오토 한도 (회의는 아직 안 센 1번까지)', () => {
  const mk = (o = {}) => ({ cfg: { mode: 'dry', dailyLossPct: 2 }, st: { positions: [], day: { realized: 0, startEquity: 1e6 }, auto: null, ...o.st }, brakeLevel: 'healthy', down: null, equity: () => 1e6, dayUnreal: () => 0, ...o });
  const no = (e, p) => Engine.prototype.orderNo.call(e, 'KRW-A', p);
  assert.equal(no(mk()), '');
  assert.match(no(mk({ st: { kill: true } })), /멈춤/);
  assert.match(no(mk({ brakeLevel: 'stopped' })), /브레이커/);
  assert.match(no(mk({ down: { why: 'x' } })), /빗썸/);
  assert.match(no(mk({ st: { day: { realized: -20000, startEquity: 1e6 } } })), /손실 한도/);
  const au = { on: true, maxBuys: 3, bought: 3 };
  assert.equal(no(mk({ st: { auto: au } })), '', '코드 길: 이번 매수까지 센 3번 = 한도 안');
  assert.match(no(mk({ st: { auto: au } }), { autoN: 1 }), /오토/, '회의: 아직 안 센 1번 → 4번째');
  assert.match(no(mk({ st: { auto: { ...au, bought: 4 } } })), /오토/);
  assert.equal(no(mk({ cfg: { mode: 'hand' }, st: { kill: true } })), '', '직접 주문 모드는 주문을 안 보냄');
});

test('6 코드 길 주문 직전: 📐 lastNoOf · ⚡ 차트 신호 csBlock 에 멈춤·오토 · ⚡ 선행 신호 값 다시', () => {
  const cl = read('app/js/codelane.js');
  assert.ok(cl.indexOf("lastNoOf(this, m, 'codeIn')") > cl.indexOf('const cash = await this.broker.cashKRW(this.st);'), '현금을 읽은 뒤');
  assert.ok(cl.indexOf("lastNoOf(this, m, 'codeIn')") < cl.indexOf('(this.dayNow?.() || this.st.day).trades += 1; this.st.day.cl'), '세기 전');
  const fake = { csIn: 'KRW-A', codeIn: 'KRW-A', st: { kill: true }, ph: () => ({}), block: () => '', autoWhy: () => '' };
  assert.match(CS.methods.csBlock.call(fake, 'KRW-A'), /멈춤/);
  fake.st.kill = false; fake.autoWhy = () => '오토 모드 매수 3번을 다 씀';
  assert.match(CS.methods.csBlock.call(fake, 'KRW-A'), /오토/);
  assert.equal(fake.csIn, 'KRW-A', '잠금 되돌림');
  const e = { px: 100, gap: 1 };
  assert.equal(L.leadDrift(e, 100.3), '');
  assert.match(L.leadDrift(e, 100.8), /올라/);
  assert.match(L.leadDrift(e, 0), /모름/);
  assert.equal(L.leadMaxMove(e), 0.5);
});

test('6 ⚡ 선행 신호 실전: 기다린 사이 빗썸이 따라왔으면 안 삼', async () => {
  mem.clear();
  let got = null;
  const e = { names: {}, st: { day: {}, positions: [] }, scalpAuto: true, fastChk: {}, log() {}, codeBuy: async o => { got = o; return { pos: {} }; },
    api: { warnings: async () => [], orderbook: async () => [{ orderbook_units: [{ ask_price: 100.9 }] }] } };
  const x = { m: 'KRW-A', px: 100, dp: 1e7, stopPct: 0.8, targetPct: 1.4, src: 'u', mv: 1.2, bt: 0.2, gap: 1, sp: 0.05 };
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null); assert.equal(got, null);
  e.api.orderbook = async () => [{ orderbook_units: [{ ask_price: 100.2 }] }];
  assert.ok(await L.methods.leadBuy.call(e, x, T0)); assert.equal(got.maxMove, 0.5, '주문 때도 같은 한도');
});

// ── 2+B 🎯 유진 데스크 전용 매도 ────────────────────────────────────────
const PH = { phase: 'trade' }, cfg = { feePct: 0.04, slippagePct: 0.05 };
const desk = (o = {}) => ({ id: 'd1', via: 'desk', dk: { f: 'a', en: 0.3 }, scalp: true, mode: 'live', market: 'KRW-A', entry: 1000, initStop: 990, stop: 990, target: 1020, openedAt: T0, maxMin: 30, beR: 0.6, ...o });
test('2 데스크 보유: 목표가 = 바로 익절 (매도 방식 trail 이어도) · 20분 손실도 안 팖 · 30분 정리 · 0.6R 본전 · 손절선 안 내림', () => {
  assert.equal(R.checkExit(desk({ ran: true, exitStyle: 'trail' }), 1021, PH, cfg, T0 + 12 * 60e3), 'target', '예전엔 ran 이라 목표가를 안 봄');
  assert.equal(R.checkExit(desk(), 999, PH, cfg, T0 + 20 * 60e3 + 1), '', '예전엔 scalptime');
  assert.equal(R.checkExit(desk(), 999, PH, cfg, T0 + 30 * 60e3), 'scalpmax');
  const p = desk();
  assert.equal(R.checkExit(p, 1006.5, PH, cfg, T0 + 5 * 60e3), 'trail'); assert.ok(Math.abs(p.stop - 1001.8) < 1e-6, '본전 = 산 값 × (1 + 왕복 비용)');
  const q = desk({ stop: 1003 });
  assert.equal(R.checkExit(q, 1006.5, PH, cfg, T0 + 5 * 60e3), ''); assert.equal(q.stop, 1003, '안 내림');
  assert.equal(R.checkExit(desk(), 989, PH, cfg, T0 + 60e3), 'stop');
  assert.equal(R.checkExit(desk({ dk: { hot: 1 } }), 999, PH, cfg, T0 + 20 * 60e3 + 1), 'scalptime', '🔥 하준 급등 보유는 예전 그대로');
  assert.equal(R.checkExit({ ...desk(), via: 'hunt', dk: undefined, hu: {} }, 999, PH, cfg, T0 + 20 * 60e3 + 1), 'scalptime');
});
test('2 데스크 보유: 60분 예외·올린 손절 5분봉 확인·제자리 정리·매도 회의 없음', () => {
  R.XL.hold = true; R.XL.wick = true;
  try {
    assert.equal(R.xhOk(desk({ stop: 1005 }), cfg), false);
    assert.equal(R.xhOk({ ...desk({ stop: 1005 }), via: 'meet', dk: undefined }, cfg), true);
    assert.equal(R.wcActive(desk({ stop: 1002 }), cfg), false);
  } finally { R.XL.hold = false; R.XL.wick = false; }
  assert.match(ST.staleSkip(desk({ auto: true }), 1000, {}), /데스크/);
  const sell = read('app/js/engine-sell.js'), eng = read('app/js/engine.js'), cb = read('app/js/codebuy.js');
  assert.match(sell, /if \(isDeskPos\(pos\)\) return null;/); assert.match(sell, /if \(isDeskPos\(pos\)\) \{ if \(sig === 'target'\) return this\.close\(pos, 'target', px\); return null; \}/);
  assert.match(eng, /!isDeskPos\(pos\) && \(why === 'target' \|\| why === 'scalptime'\)/);
  assert.match(eng, /isDeskPos\(pos\) && pos\.target > 0 && px >= pos\.target/, '빠른 감시도 회의 없이');
  assert.match(cb, /o\.via === 'desk' \? null : this\.exitPickFor/, '매도 방식 고르기 안 함');
});

// ── 3 결과를 모르는 매수 맞추기 ───────────────────────────────────────────
test('3 intentX: 길·표시·길 규칙을 기록에 남김 (JSON 으로)', () => {
  assert.deepEqual(intentX({ via: 'desk', tag: '🎯', x: { maxMin: 30, dk: { f: 'a' }, fn: () => 1 } }), { via: 'desk', tag: '🎯', x: { maxMin: 30, dk: { f: 'a' } } });
  assert.deepEqual(intentX({}), {});
});
const settleFake = (it, positions, f) => {
  const st = { positions, orderIntents: [it], day: {} }, said = [];
  return { st, said, cfg: { mode: 'live' }, closing: new Set(), api: { ticker: async () => [{ trade_price: 100 }] }, save() {}, log() {}, ui: { say: (w, t) => said.push(t) },
    broker: { leftover: s => s.orderIntents, busy: () => false, seq: () => 1, reconcileBuy: async () => f, drop: (s, x) => { s.orderIntents = s.orderIntents.filter(y => y !== x); } } };
};
test('3 settleIntents: 길 규칙으로 보유를 다시 만듦 (예전 via recon) · 더 사기였으면 원래 보유에 합침 (둘이 안 생김)', async () => {
  const it = { id: 'i1', side: 'bid', market: 'KRW-A', krw: 20000, price: 100, at: Date.now(), stopPct: 0.8, targetPct: 1.5, scalp: true, name: 'A', via: 'desk', tag: '🎯', x: { maxMin: 30, beR: 0.6, dk: { f: 'a' } } };
  const f = { qty: 200, avg: 100, cost: 20008, fee: 8, recon: true };
  let e = settleFake(it, [], f);
  await Engine.prototype.settleIntents.call(e);
  assert.equal(e.st.positions.length, 1); const p = e.st.positions[0];
  assert.equal(p.via, 'desk'); assert.equal(p.maxMin, 30); assert.ok(p.dk); assert.equal(p.tag, '🎯'); assert.ok(R.isDeskPos(p), '데스크 매도 규칙이 붙음');
  const host = { id: 'h1', market: 'KRW-A', qty: 100, entry: 110, cost: 11004, stop: 108, mode: 'live', via: 'meet' };
  e = settleFake({ ...it, id: 'i2', posId: 'h1', via: 'meet', x: undefined }, [host], f);
  await Engine.prototype.settleIntents.call(e);
  assert.equal(e.st.positions.length, 1, '합침'); assert.equal(host.qty, 300); assert.ok(Math.abs(host.entry - (110 * 100 + 100 * 200) / 300) < 1e-9); assert.equal(host.stop, 108, '손절선 그대로');
});
test('3 결과를 모르는 매수는 동시 보유 수·길 보유 수에 셈', () => {
  const st = { positions: [{ id: 'p', market: 'KRW-B', via: 'meet' }], orderIntents: [{ id: 'x', side: 'bid', market: 'KRW-A', via: 'desk', x: { dk: { f: 'a' } } }, { id: 'y', side: 'bid', market: 'KRW-B', posId: 'p' }] };
  const e = { st, cfg: { mode: 'live' }, broker: { leftover: s => s.orderIntents } };
  const pb = Engine.prototype.pendBids.call(e);
  assert.equal(pb.length, 1); assert.equal(pb[0].via, 'desk'); assert.ok(pb[0].dk);
  e.pendBids = Engine.prototype.pendBids;
  assert.equal(Engine.prototype.openAll.call(e).length, 2);
  const eng = read('app/js/engine.js');
  assert.match(eng, /const pend = this\.pendBids\?\.\(\) \|\| \[\], st0 = pend\.length/);
  for (const f of ['desk', 'codelane', 'chartsig', 'leadlane', 's2code', 'v206', 'engine-fast', 'grid', 'hunt']) assert.match(read(`app/js/${f}.js`), /this\.openAll\?\.\(\) \|\| this\.st\.positions/, f);
});

// ── 4 회의 ➕ ────────────────────────────────────────────────────────────
test('4 회의 ➕ 더 사기는 회의로 산 보유에만 (코드 길 보유는 안 됨)', () => {
  for (const via of ['meet', 'manual', 'instant', 'surge', 'wait', 'fast', undefined]) assert.equal(meetAddOk({ via }), true, String(via));
  for (const via of ['chartSig', 'codeLane', 'desk', 'grid', 'upListing', 'lead', 'nearMiss', 's2code', 'reentry', 'newlist', 'recon', 'hunt']) assert.equal(meetAddOk({ via }), false, via);
  assert.equal(meetAddOk({ via: 'meet', own: 1 }), false); assert.equal(meetAddOk({ via: 'meet', cs: {} }), false);
  assert.match(read('app/js/engine.js'), /if \(scoutPos && !scoutPos\.scout && !meetAddOk\(scoutPos\)\)/);
});

// ── 5 유의 목록 못 읽으면 안 삼 ─────────────────────────────────────────
test('5 📐·🟢·⏳ 유의 목록을 못 읽으면 안 삼 (예전엔 유의 아님으로 봄) · ⚡ 차트 신호도', () => {
  for (const f of ['codelane', 's2code', 'v206']) {
    const s = read(`app/js/${f}.js`);
    assert.doesNotMatch(s, /warnings\?\.\(\)\.catch\(\(\) => null\)/, f);
    assert.match(s, /bad = await laneWarn\(this\.api, /, f); // 🩹 v226.15 한 곳(market.laneWarn)에서: 못 읽으면 '빗썸 유의 목록을 못 읽음'
  }
  assert.match(read('app/js/market.js'), /if \(!Array\.isArray\(ws\)\) return '빗썸 유의 목록을 못 읽음';/);
  assert.match(read('app/js/chartsig.js'), /return \{ no: '빗썸 유의 목록을 못 읽음' \}/);
});

// ── 7 지정가 먼저 매도 ──────────────────────────────────────────────────
const lsApi = (calls, bal = '10') => ({
  async accounts() { return [{ currency: 'XRP', balance: bal }, { currency: 'KRW', balance: '0' }]; },
  async orders() { throw new Error('429'); }, async cancel() { throw new Error('429'); }, async order(u) { if (u === 'M') return { state: 'done', executed_volume: calls.vol, trades: [{ funds: String(+calls.vol * 1000) }], paid_fee: '1' }; throw new Error('429'); },
  async sellMarket(m, v) { calls.push(['market', +v]); calls.vol = v; return { uuid: 'M' }; },
});
test('7 지난 지정가 취소를 확인 못 해도 손절은 풀려 있는 앱 코인을 바로 시장가로 (기록은 남김) · 급하지 않은 매도는 예전처럼 기다림', async () => {
  B.bookClear();
  const calls = [];
  const br = new Broker(lsApi(calls), { mode: 'live', feePct: 0.04, slippagePct: 0.05 });
  const mkSt = () => ({ positions: [], orderIntents: [{ id: 'old', side: 'ask', market: 'KRW-XRP', qty: 10, posId: 'p1', reason: 'partial', ls: '?', at: Date.now() - 1000, sess: 'x' }] });
  let st = mkSt();
  await assert.rejects(br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 20, mode: 'live' }, 1000, 'target'), /지정가/);
  assert.equal(calls.length, 0);
  st = mkSt();
  const f = await br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 20, mode: 'live' }, 1000, 'stop');
  assert.deepEqual(calls[0], ['market', 10], '걸린 10개는 빼고 풀린 10개');
  assert.equal(f.qty, 10);
  assert.ok(st.orderIntents.some(x => x.id === 'old'), '걸린 쪽 기록은 남김');
  st = { positions: [], orderIntents: [{ ...mkSt().orderIntents[0], qty: 20 }] }; calls.length = 0;
  await assert.rejects(br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 20, mode: 'live' }, 1000, 'stop'), /지정가/, '다 걸려 있으면 예전처럼 기다림');
});
test('7 일부 매도가 지정가로 걸린 채 실패해도 다시 팖 · 지금 값은 10초 안 것만', () => {
  assert.match(read('app/js/engine.js'), /if \(fraction >= 1 \|\| e\?\.lsOpen\) \{ pos\.sellAgain = \{ why, at: Date\.now\(\), \.\.\.\(fraction < 1 \? \{ frac: fraction \} : \{\}\) \}/);
  const now = Date.now(), e = { prices: { 'KRW-A': 100 }, pxAt: { 'KRW-A': { at: now - 9e3 } } };
  assert.equal(Engine.prototype.pxFresh.call(e, 'KRW-A', 10e3, now), 100);
  e.pxAt['KRW-A'].at = now - 11e3;
  assert.equal(Engine.prototype.pxFresh.call(e, 'KRW-A', 10e3, now), 0, '예전엔 30초 · 그 뒤 낡은 시세까지 씀');
  assert.match(read('app/js/engine.js'), /pxNow: m => this\.pxFresh\(m\)/);
});

// ── 8 🎓 졸업 ───────────────────────────────────────────────────────────
const tr = (via, pcts, o = {}) => pcts.map((pct, i) => ({ via, pct, mode: 'dry', market: 'KRW-A', at: new Date(T0 + i * 3600e3).toISOString(), ...o }));
test('8 졸업: 20~39번은 t ≥ 2 · 작은 표본 앞학습·뒤시험이 됨이어야 · 한 번 통과는 표시만 (3번 더 쌓인 뒤 다시 통과)', () => {
  // t ≈ 1.3 (예전 t ≥ 1 로는 졸업)
  const mid = Array.from({ length: 24 }, (_, i) => (i % 2 ? 1.6 : -1.1));
  const j = G.gradJudge('reentry', tr('reentry', mid), 'dry', {}, T0 + 40 * 3600e3);
  assert.equal(j.k, 0.5); assert.equal(j.on, false); assert.match(j.why, /t .* < 2/);
  // 뒤 구간이 마이너스 → 앞학습·뒤시험 ✗ (예전엔 40번 전이라 '표본 부족' → 통과)
  const fade = [...Array(16).fill(0.6), ...Array(8).fill(-0.05)];
  const f = G.gradJudge('reentry', tr('reentry', fade), 'dry', {}, T0 + 40 * 3600e3);
  assert.equal(f.on, false); assert.match(f.why, /🧪/);
  // 흔들림: 통과 → 표시만 · 그 사이 떨어지면 처음부터
  const ok = Array.from({ length: 26 }, (_, i) => 0.3 + (i % 3) * 0.1);
  const a = G.gradJudge('grid', tr('grid', ok.slice(0, 20)), 'dry', {}, T0 + 40 * 3600e3);
  assert.equal(a.on, false); assert.equal(a.s.cand.n, 20);
  const b = G.gradJudge('grid', tr('grid', ok.slice(0, 22)), 'dry', a.s, T0 + 40 * 3600e3);
  assert.equal(b.on, false, '2번만 더');
  const c = G.gradJudge('grid', tr('grid', ok.slice(0, 23)), 'dry', b.s, T0 + 40 * 3600e3);
  assert.equal(c.on, true); assert.equal(c.changed, 'on'); assert.equal(c.s.cand, undefined);
  const bad = G.gradJudge('grid', [...tr('grid', ok.slice(0, 20)), ...tr('grid', [-9], { at: new Date(T0 + 21 * 3600e3).toISOString() })], 'dry', a.s, T0 + 40 * 3600e3);
  assert.equal(bad.on, false); assert.equal(bad.s.cand, undefined, '떨어지면 표시 지움');
});

// ── v222 검사 고침 ────────────────────────────────────────────────────
// 최근(이번 켬) 지정가 매도 기록: 잔고 차이로 확인하는 길 (보내는 중 표시는 지움)
const lsRecent = br => { const st = { positions: [], orderIntents: [] }; const o = br._intent(st, { side: 'ask', market: 'KRW-XRP', qty: 10, posId: 'p1', reason: 'partial', ls: 'L1', coinBefore: 20, krwBefore: 0 }); o.id0 = o.id; br._done({ orderIntents: [] }, o); o.id = 'old'; return st; };
test('검사 1: 걸린 지정가를 둔 채 손절로 판 뒤, 그 지정가가 안 팔리고 취소됐으면 남은 코인을 시장가로 팖 (판 것으로 잘못 안 셈)', async () => {
  B.bookClear();
  let coin = 10, krw = 0, cancelOk = false; const sold = [];
  const api = {
    async accounts() { return [{ currency: 'XRP', balance: String(coin) }, { currency: 'KRW', balance: String(krw) }]; },
    async orders() { throw new Error('429'); },
    async cancel() { if (!cancelOk) throw new Error('429'); },
    async order(u) { if (u.startsWith('M')) return { state: 'done', executed_volume: '10', trades: [{ funds: '10000' }], paid_fee: '4' }; if (cancelOk) return { state: 'cancel', executed_volume: '0' }; throw new Error('429'); },
    async sellMarket(m, v) { sold.push(+v); coin -= +v; krw += +v * 1000 - 4; return { uuid: 'M' + sold.length }; },
  };
  const br = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.05 });
  const st = lsRecent(br);
  const f = await br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 20, mode: 'live' }, 1000, 'stop');
  assert.equal(f.qty, 10); assert.deepEqual(sold, [10]);
  assert.equal(st.orderIntents.find(x => x.id === 'old').coinBefore, 10, '지금 판 만큼 기준을 옮김');
  cancelOk = true; coin = 10; // 지정가가 안 팔리고 취소됨 → 10개가 다시 풀림
  const g = await br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 10, mode: 'live' }, 1000, 'stop');
  assert.deepEqual(sold, [10, 10], '남은 10개도 시장가로'); assert.equal(g.qty, 10); assert.ok(!g.recon);
});
test('검사 1: 지정가가 그사이 팔렸으면 다음 매도는 판 것으로 기록 (두 번 안 팖)', async () => {
  B.bookClear();
  let coin = 10, krw = 0, cancelOk = false; const sold = [];
  const api = {
    async accounts() { return [{ currency: 'XRP', balance: String(coin) }, { currency: 'KRW', balance: String(krw) }]; },
    async orders() { throw new Error('429'); },
    async cancel() { if (!cancelOk) throw new Error('429'); },
    async order(u) { if (u.startsWith('M')) return { state: 'done', executed_volume: '10', trades: [{ funds: '10000' }], paid_fee: '4' }; if (cancelOk) return { state: 'done', executed_volume: '10' }; throw new Error('429'); },
    async sellMarket(m, v) { sold.push(+v); coin -= +v; krw += +v * 1000 - 4; return { uuid: 'M' + sold.length }; },
  };
  const br = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.05 });
  const st = lsRecent(br);
  await br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 20, mode: 'live' }, 1000, 'stop');
  cancelOk = true; coin = 0; krw += 10000 - 4; // 지정가 10개 체결
  const g = await br.sell(st, { id: 'p1', market: 'KRW-XRP', qty: 10, mode: 'live' }, 1000, 'stop');
  assert.deepEqual(sold, [10], '다시 안 팖'); assert.equal(g.qty, 10); assert.ok(g.recon);
});
test('검사 2·5·6·7·8: ⚡ 길 표시 · 확인된 매수는 성적에서 뺌 · 유의 목록 다시 읽기 실패 · 지정가 뒤 재확인 · 일부 매도 재시도 때 손절', async () => {
  assert.match(read('app/js/engine-fast.js'), /scalp: true, name, via: 'fast' \}\)/);
  assert.match(read('app/js/engine.js'), /\.\.\.\(pos\.recon \? \{ recon: 1 \} : \{\}\)/);
  assert.match(read('app/js/engine.js'), /openedAt: it\.at > 0 && it\.at <= Date\.now\(\) \? it\.at : Date\.now\(\)/);
  assert.equal(G.laneTrades([{ via: 'grid', pct: 1, mode: 'dry', recon: 1, at: new Date(T0).toISOString() }, { via: 'grid', pct: 1, mode: 'dry', at: new Date(T0).toISOString() }], 'grid', 'dry').length, 1);
  assert.match(read('app/js/engine.js'), /if \(saFr < 1\) \{ const sh = stopHit\(pos, px, this\.cfg\); if \(sh\)/);
  assert.match(read('app/js/chartsig.js'), /this\.csWarnBad = !ok;/);
  // 📐 지정가 먼저(약 5초) 뒤 남은 돈을 시장가로 사기 전 다시 봄
  B.bookClear();
  const log = []; let n = 0;
  const api = {
    async accounts() { return [{ currency: 'KRW', balance: '100000' }, { currency: 'A', balance: '0' }]; },
    async orderbook() { return [{ orderbook_units: [{ ask_price: 101, bid_price: 100, ask_size: 1e6, bid_size: 1e6 }] }]; },
    async buyLimit() { log.push('limit'); return { uuid: 'L1' }; },
    async buyMarketKRW() { log.push('market'); return { uuid: 'M1' }; },
    async order() { return { state: 'cancel', executed_volume: '0' }; }, async cancel() {},
  };
  const br = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.05 });
  br._waitFill = async () => ({ vol: 0, funds: 0, fee: 0, state: 'cancel' });
  br.preOrder = () => (++n >= 3 ? '새 매수 멈춤' : '');
  const st = { positions: [] };
  await assert.rejects(br.buy(st, 'KRW-A', 20000, 100, {}), e => e.nofill && e.bookSkip);
  assert.deepEqual(log, ['limit'], '남은 돈 시장가는 안 나감');
});
test('검사 4: 40번↑인데 기본 검사가 표본 부족이면 20번 기준 검사 + t ≥ 2 로 (후보가 경계에서 안 지워짐)', () => {
  const ok = Array.from({ length: 42 }, (_, i) => 0.3 + (i % 3) * 0.1);
  const j = G.gradJudge('grid', tr('grid', ok), 'dry', {}, T0 + 60 * 3600e3);
  assert.doesNotMatch(j.why, /표본 부족/); assert.ok(j.s.cand?.n === 42 || j.on);
  const mid = Array.from({ length: 42 }, (_, i) => (i % 2 ? 1.6 : -1.1)); // t < 2 → 예전처럼 안 됨
  assert.equal(G.gradJudge('grid', tr('grid', mid), 'dry', {}, T0 + 60 * 3600e3).on, false);
});

test('연결: sw 목록 · README', () => {
  assert.match(read('app/README.md'), /v222/);
  assert.match(read('app/js/engine.js'), /this\.broker\.preOrder = \(m, plan\) => this\.orderNo\(m, plan\)/);
});
