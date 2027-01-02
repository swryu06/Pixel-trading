import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage ||= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };
const { Engine } = await import('../../app/js/engine.js');
const { wbInstall, wqTick } = await import('../../app/js/waitbuy.js');
const { save, load } = await import('../../app/js/store.js');
wbInstall(Engine);

let px;
function engine() {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '', capitalKRW: 1e6, maxOpen: 5, maxTradesPerDay: 9, scout: false, btcGuard: false, maxPositionPct: 30, dailyLossPct: 15, riskPerTradePct: 2, extraBuy: true, confirmEntry: false });
  Object.assign(e.st, { kill: false, pending: null, positions: [], cash: 1e6, upBlock: {}, wq: [] });
  Object.assign(e.st.day, { trades: 0, realized: 0, startEquity: 1e6, aiKRW: 0 });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  px = {}; e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px[x] || 1000 })) };
  save('autRules', { active: ['dip02'] }); // 0.2% 아래에서 사기
  return { e, said };
}
const res = (m, extra = {}) => ({ market: m, name: m, decision: 'BUY', regime: 'risk_on', pick: { market: m, name: m, ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: 60, paceX: 1 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} }, plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...extra });
const X = m => res(m, { extra: true, sizeX: 0.7 });
const mk = e => e.st.positions.map(p => p.market);

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('⏳⭐ 1등이 기다려도 다음 코인을 바로 삼 · 1등 대기는 그대로', async () => {
  const { e, said } = engine();
  await e.propose(res('KRW-A')); const main = e.st.pending, until = main.dip.until; assert.ok(main.dip);
  save('autRules', { active: [] });
  assert.equal(await e.proposeExtra(X('KRW-B'), {}), 'buy');
  assert.deepEqual(mk(e), ['KRW-B']); assert.equal(e.st.pending, main); assert.equal(main.dip.until, until); assert.deepEqual(e.st.wq, []);
  assert.ok(!said.some(t => /대기 중이라 건너뜁니다/.test(t)));
  px['KRW-A'] = 997; assert.equal(await e.checkDip(), 'buy'); assert.deepEqual(mk(e), ['KRW-B', 'KRW-A']);
});

test('⏳⏳ 다음 코인도 기다리면 둘이 따로 · 먼저 온 쪽부터 · 시간이 지나면 취소', async () => {
  const { e } = engine();
  await e.propose(res('KRW-A')); const main = e.st.pending;
  const n0 = load('outcomes', []).length;
  await e.proposeExtra(X('KRW-B'), { regime: 'x' }); await e.proposeExtra(X('KRW-C'), { regime: 'x' });
  assert.equal(load('outcomes', []).length, n0);
  assert.equal(e.st.pending, main); assert.deepEqual(e.st.wq.map(q => q.market), ['KRW-B', 'KRW-C']); assert.deepEqual(mk(e), []);
  px['KRW-C'] = 997; await wqTick(e);
  assert.deepEqual(mk(e), ['KRW-C']); assert.equal(e.st.pending, main); assert.ok(main.dip); assert.deepEqual(e.st.wq.map(q => q.market), ['KRW-B']);
  e.st.wq[0].dip.until = 1; e.wbAt = {}; await wqTick(e);
  assert.deepEqual(e.st.wq, []); assert.equal(e.st.pending, main); assert.deepEqual(mk(e), ['KRW-C']);
  assert.deepEqual(load('outcomes', []).slice(n0).map(o => o.reason), ['buy', 'autdip']); // 한 번씩만
});

test('1등이 끝나면 남은 대기가 엔진 자리로 · 새 매수를 멈추면 모두 취소', async () => {
  const { e } = engine();
  await e.propose(res('KRW-A')); await e.proposeExtra(X('KRW-B'), {});
  px['KRW-A'] = 997; await e.checkDip(); assert.equal(e.st.pending, null);
  assert.equal(await wqTick(e), 'move'); assert.equal(e.st.pending.market, 'KRW-B'); assert.deepEqual(e.st.wq, []);
  await e.proposeExtra(X('KRW-C'), {}); assert.equal(e.st.wq.length, 1);
  e.st.kill = true; await wqTick(e); assert.deepEqual(e.st.wq, []); assert.deepEqual(mk(e), ['KRW-A']);
});

test('한도: 기다리는 주문도 산 것으로 셈 · 같은 코인·대표님 결재 카드는 예전처럼 건너뜀', async () => {
  const { e, said } = engine();
  e.cfg.maxOpen = 2; await e.propose(res('KRW-A')); await e.proposeExtra(X('KRW-B'), {});
  assert.equal(await e.proposeExtra(X('KRW-C'), {}), 'block'); assert.ok(said.some(t => /동시 보유 한도\(2개\)/.test(t)));
  e.cfg.maxOpen = 9; e.cfg.maxTradesPerDay = 2; assert.equal(await e.proposeExtra(X('KRW-C'), {}), 'block');
  e.cfg.maxTradesPerDay = 9; e.st.day.realized = -1e6 * e.cfg.dailyLossPct / 100 + 1e6 * e.cfg.riskPerTradePct / 100 * 2; assert.equal(await e.proposeExtra(X('KRW-C'), {}), 'block');
  e.st.day.realized = 0; assert.equal(await e.proposeExtra(X('KRW-A'), {}), undefined);
  delete e.st.pending.dip; assert.equal(await e.proposeExtra(X('KRW-C'), {}), undefined); assert.equal(e.st.pending.market, 'KRW-A');
});

test('자리를 바꾸는 동안 1등 확인은 쉼 (다른 코인을 잘못 사지 않음) · 오류가 나도 1등이 돌아옴', async () => {
  const { e } = engine();
  await e.propose(res('KRW-A')); const main = e.st.pending; px['KRW-A'] = 997;
  const p0 = e.propose; let mid;
  e.propose = async () => { mid = await e.checkDip(); throw new Error('x'); };
  await assert.rejects(e.proposeExtra(X('KRW-B'), {})); e.propose = p0;
  assert.equal(mid, null); assert.equal(e.st.pending, main); assert.ok(main.dip); assert.deepEqual(e.st.wq, []); assert.deepEqual(mk(e), []);
  assert.equal(await e.checkDip(), 'buy'); assert.deepEqual(mk(e), ['KRW-A']);
});
