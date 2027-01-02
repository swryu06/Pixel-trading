// ✅ v228.241 승우가 결재했는데 '확신도'로 안 사던 것 (2027-01-01 이더리움) → 6,000원
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const S = await import('../../app/js/store.js'), B = await import('../../app/js/smallbuy.js'), MB = await import('../../app/js/minbuy.js'), M = await import('../../app/js/buymore.js'), A = await import('../../app/js/autopsy.js');
MB.mbInstall(Engine); M.bmInstall(Engine); B.sbInstall(Engine);
const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 2, maxPositionPct: 30, minSizePct: 50, maxOpen: 3 };
function mk(c = {}) {
  const said = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, ...cfg, capitalKRW: 700000, confirmEntry: false, chaseWait: false, driftWait: false, splitBuy: false, autopsy: false, meetFloor: 'off', confGate: 'off', meetSmall: 'on', ...c });
  Object.assign(e.st, { kill: false, pending: null, positions: [], cash: 700000, waits: [] }); Object.assign(e.st.day, { trades: 0, realized: 0, startEquity: 700000 });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { markets: async () => [], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said };
}
const res = (o = {}, total = 3.2, plan = {}) => ({ market: 'KRW-B', name: 'B', regime: 'risk_on', decision: 'BUY', board: [{ market: 'KRW-B', total }], pick: { market: 'KRW-B', name: 'B', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.02 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } }, plan: { stop_price: 995, target_price: 1011, ...plan }, guard: { size_multiplier: 0.5, premortem: [] }, zen: { thesis: 't', key_evidence: [], invalidation: 'x' }, ace: { confidence: 90 }, debate: [], analysts: {}, ai: { nc: 1 }, ...o });
const weak = { ace: { confidence: 52 }, ip: { P: 0, C: 2 }, ai: {} };
const wr = (o = {}, total = 3.2, plan = {}) => { const r = res({ ...weak, ...o }, total, plan); Object.assign(r.board[0], { cnK: 1, mtf: -2 }); return r; };
const on = { confGate: 'on', buyMore: 'live', minConfidence: 50 };
const ghosts = () => A.ghosts().filter(g => g.type === 'lowconf').length;
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('✅ 승우 결재 + 확신도 낮음 → 6,000원 삼 · 막힌 기록 안 남김 · 2시간 안 산 코인·쉬는 날이어도', async () => {
  const st = M.bmState(); st.rest = { until: Date.now() + 9e6, sum: -2 }; st.buys.push({ at: Date.now(), m: 'KRW-B', md: 'dry' });
  let { e, said } = mk(on); const g0 = ghosts(); const r = wr();
  assert.equal(await e.propose(r), 'buy', said.join('\n')); assert.ok(r.cfd.v < r.cfd.thr, JSON.stringify(r.cfd)); assert.ok(Math.abs(e.st.positions[0].cost - 6000) < 40, String(e.st.positions[0].cost)); assert.equal(ghosts(), g0); assert.ok(said.some(t => /이 이유로는 안 막습니다/.test(t))); assert.ok(!said.some(t => /안 삽니다/.test(t)), said.join('\n'));
  ({ e, said } = mk({ ...on, meetSmall: 'off' })); assert.equal(await e.propose(wr()), 'lowconf', '끄면 예전처럼 막음');
});
test('⭐ 2등 코인: 1등(비트코인)을 산 회의에서 결재된 이더리움도 6,000원 (실제로 안 샀던 그 상황)', async () => {
  M._bmReset(); const { e, said } = mk({ ...on, extraBuy: true, maxOpen: 5 }); const mkM = (m, o) => { const r = wr(o); r.market = r.pick.market = m; r.name = r.pick.name = m; r.board[0].market = m; return r; };
  const btc = mkM('KRW-BTC', { ace: { confidence: 95 }, ip: { P: 2, C: 0 }, ai: {} }); Object.assign(btc.board[0], { cnK: 6, mtf: 3 }); btc.extras = [{ ...mkM('KRW-ETH', {}), extra: true, mj: 1 }]; e.mjWhy = () => '';
  assert.equal(await e.buyStep(btc, 1), 'buy', said.join('\n')); const p = e.st.positions.find(x => x.market === 'KRW-ETH'); assert.ok(p, said.join('\n')); assert.ok(Math.abs(p.cost - 6000) < 40); assert.equal(p.ai?.lc6, 1); assert.ok(!said.some(t => /안 삽니다/.test(t)));
  assert.equal(B.okSmall(e, mkM('KRW-ETH', {})), false, '가진 코인에 더 사기는 안 함');
});
test('✅ 승우 확신이 기준보다 낮은 결재도 6,000원 · 4점↑은 절반 · 확신 넉넉하면 평소 크기', async () => {
  let { e, said } = mk({ ...on, confGate: 'off', minConfidence: 90, probeBand: 0 }); assert.equal(await e.propose(wr()), 'buy', said.join('\n')); assert.ok(Math.abs(e.st.positions[0].cost - 6000) < 40); assert.ok(!e.sbNc);
  ({ e, said } = mk(on)); assert.equal(await e.propose(wr({ guard: { size_multiplier: 1, premortem: [] } }, 4.2)), 'buy', said.join('\n')); const half = e.st.positions[0].cost; assert.ok(half > 6100);
  ({ e, said } = mk(on)); const ok = wr({ ace: { confidence: 95 }, ip: { P: 2, C: 0 }, guard: { size_multiplier: 1, premortem: [] } }); Object.assign(ok.board[0], { cnK: 6, mtf: 3 }); assert.equal(await e.propose(ok), 'buy', said.join('\n')); assert.ok(e.st.positions[0].cost >= half); assert.equal(ok.lc6, undefined);
});
test('🛡 안전선 그대로: 큰 악재·한도·손실 멈춤·직접 주문·보유 코인은 안 삼', async () => {
  let { e } = mk(on); assert.equal(B.okSmall(e, wr()), true);
  for (const x of [{ bigIn: 1 }, { extra: 1 }, { via: 'wait' }, { via: 'theme' }, { via: 'big' }]) assert.equal(B.okSmall(e, wr(x)), true, '모든 회의 길 ' + JSON.stringify(x));
  { const r = wr(); r.board[0].hv = '상장폐지'; assert.equal(B.okSmall(e, r), false, '큰 악재'); }
  for (const x of [{ s4: 1 }, { decision: 'HOLD' }, { via: 'rescue' }]) assert.equal(B.okSmall(e, wr(x)), false, JSON.stringify(x));
  assert.equal(B.okSmall(e, wr({}, 3.2, { target_price: 1002 })), false, '손익비');
  ({ e } = mk({ ...on, mode: 'hand' })); assert.equal(B.okSmall(e, wr()), false);
  ({ e } = mk(on)); e.st.kill = true; assert.equal(await e.propose(wr()), 'block'); assert.equal(e.st.positions.length, 0);
  ({ e } = mk(on)); e.st.day.realized = -400000; assert.equal(await e.propose(wr()), 'block', '하루 손실 한도');
  ({ e } = mk(on)); const v = Engine.prototype.v196Pre; let n = 0; class X { constructor() { this.cfg = e.cfg; this.ui = e.ui; } heldOf() { return null; } get scalpAuto() { return true; } v196Pre() { n++; return 'rdrop'; } propose() {} closeAsk() {} noAgain() {} needConf() { return 50; } }
  B.sbInstall(X); assert.equal(new X().v196Pre(wr(), 1000), 'rdrop', '진짜 하락'); assert.equal(n, 1); assert.ok(v);
});
