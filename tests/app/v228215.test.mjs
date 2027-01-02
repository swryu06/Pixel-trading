// 🪙 v228.215 회의 매수 최소 6,000원: 줄이기가 겹쳐 5,000원 아래여도 삼 · 한도·현금은 그대로 · 코드 매수는 안 바뀜
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sizePlan } from '../../app/js/risk.js';
import * as MB from '../../app/js/minbuy.js';
const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 1, maxPositionPct: 30, minSizePct: 50, maxOpen: 3 };
const base = { price: 1000, atrPct: 0.4, cfg, equity: 233000, cash: 233000, scalp: true, guardMult: 0.045, floorMult: 0.1 };
const plan = { stop_price: 995, target_price: 1011 };
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('크기 계산: 회의 계획만 6,000원으로 · 손실 한도·현금이 안 되면 예전처럼 안 삼', () => {
  const a = sizePlan({ ...base, plan }); assert.ok(a.krw < 5000 && /최소 주문/.test(a.reject), JSON.stringify(a));
  const b = sizePlan({ ...base, plan: { ...plan, minFit: 6000 } }); assert.equal(b.krw, 6000); assert.equal(b.reject, undefined); assert.equal(b.minUp, a.krw); assert.equal(b.maxLossKRW, Math.round(6000 * 0.68 / 100));
  assert.match(sizePlan({ ...base, plan: { ...plan, minFit: 6000 }, dayLossLeftKRW: 20 }).reject, /최소 주문/, '오늘 손실 한도');
  assert.ok(sizePlan({ ...base, plan: { ...plan, minFit: 6000 }, dayLossLeftKRW: 0 }).reject);
  assert.match(sizePlan({ ...base, cash: 5500, plan: { ...plan, minFit: 6000 } }).reject, /./, '현금 모자람');
  assert.ok(sizePlan({ ...base, guardMult: 0, plan: { ...plan, minFit: 6000 } }).reject, '크기 0 은 그대로');
  const c = { ...base, guardMult: 1, floorMult: 1 }; assert.deepEqual(sizePlan({ ...c, plan: { ...plan, minFit: 6000 } }), sizePlan({ ...c, plan }), '보통 크기는 똑같음');
});
test('주문 직전에 깎여도 6,000원 · 코드 매수(표시 없음)·나눠 사기·직접 주문은 그대로', () => {
  const pd = o => ({ krw: 3000, stopPct: 0.5, plan: { minFit: 6000 }, ...o });
  const p = pd(); assert.equal(MB.mbFix(p, cfg), true); assert.equal(p.krw, 6000); assert.equal(p.minUp, 3000);
  for (const q of [pd({ plan: {} }), pd({ split: { rest: 1 } }), pd({ dca: { S: 1 } })]) { assert.equal(MB.mbFix(q, cfg), false); assert.equal(q.krw, 3000); }
  assert.equal(MB.mbFix(pd(), { ...cfg, mode: 'hand' }), false);
  const m = MB.mbMin({ bigIn: 1, big4: { sl: 3 } }, cfg); assert.ok(m > 6000 && Math.floor(m * (1.2 + 0.18) / (3 + 0.18)) >= 6000, `🐘 ${m}`);
});
// 진짜 엔진: 화면 사례 (비트코인 · 작게 사기 ×0.3 + 리스크 팀 ×0.3 + 점수별 ×0.5)
const mem = new Map();
globalThis.localStorage ??= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
test('엔진: 예전엔 "size" 로 안 샀던 회의 → 이제 6,000원어치 삼', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const mk = () => {
    const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
    Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, ...cfg, capitalKRW: 233000, confirmEntry: false, chaseWait: false, driftWait: false, splitBuy: false, autopsy: false, meetFloor: 'off', maxPositionPct: 30, confGate: 'off' });
    e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 233000; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 233000;
    e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
    e.api = { markets: async () => [{ market: 'KRW-BTC' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
    e.s2SizeX = () => ({ m: 0.09, why: '👔 작게 사기 ×0.3 겹침' });
    return e;
  };
  const res = () => ({ market: 'KRW-BTC', name: '비트코인', regime: 'risk_on', decision: 'BUY', pick: { market: 'KRW-BTC', name: '비트코인', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.02 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } }, plan: { ...plan }, guard: { size_multiplier: 0.3, premortem: '' }, ace: { decision: 'BUY', confidence: 95 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, board: [{ market: 'KRW-BTC', total: 2.5 }], need: 2.4, debate: [], analysts: {} });
  const P = Engine.prototype;
  // 설치 전(예전 동작)을 보려고 표시를 지움: 설치가 이미 됐으면 minFit 이 붙으므로 sizePlan 결과로만 비교
  MB.mbInstall(Engine); MB.mbInstall(Engine); assert.equal(P.mbMinInst, 1);
  const e = mk(); const out = await e.propose(res());
  assert.equal(out, 'buy', said.join('\n')); const p = e.st.positions[0]; assert.ok(p, said.join('\n'));
  assert.ok(Math.abs(p.cost - 6000) < 30, `산 금액 ${p.cost}`); assert.ok(said.some(t => /최소 금액 6,000원에 맞췄어요/.test(t)), said.join('\n'));
  assert.equal(said.filter(t => /최소 금액 6,000원/.test(t)).length, 1, '한 번만 말함');
  const e2 = mk(); e2.st.day.realized = -233000 * (+e2.cfg.dailyLossPct || 3) / 100; said.length = 0; assert.notEqual(await e2.propose(res()), 'buy', '오늘 손실 한도'); assert.equal(e2.st.positions.length, 0);
});
test('설치·서비스 워커·README·말', () => {
  const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
  assert.match(read('app/js/simpass.js'), /import\('\.\/minbuy\.js'\)/); assert.match(read('app/sw.js'), /'js\/minbuy\.js'/); assert.match(read('app/README.md'), /v228\.215/);
  assert.ok(!read('app/js/agents.js').includes('(그림자: 주문은 원래 계획서'));
});
