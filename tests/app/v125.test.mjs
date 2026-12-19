// 🤖 승우 코드 판정 · 🧊 연패 브레이크 · 💱 지정가 먼저 매수 · 🏃 매도 회의 자동 교정
import test from 'node:test';
import assert from 'node:assert/strict';
import { aceCode, aceSkip, aceStats, ACE_CODE } from '../../app/js/acecode.js';
import { lossStreak, STREAK } from '../../app/js/engine-rules.js';
import { Broker } from '../../app/js/broker.js';
import { normalize, keptTooLong } from '../../app/js/sellmeet.js';
import { sellMeetStats } from '../../app/js/journal.js';

const V = (a, b, c) => ({ AGGR: a, NEUT: b, CONS: c });
const yes = (s = 0.8) => ({ approve: true, size_multiplier: s, risk_codes: [] });
const no = code => ({ approve: false, size_multiplier: 0.25, risk_codes: [code], risk_evidence: 'x' });

test('🤖 분명한 매수 · 분명한 보류 · 애매하면 null', () => {
  const buy = aceCode({ verdict: 'BUY', conviction: 70 }, V(yes(1), yes(0.6), yes(0.5)), 60);
  assert.equal(buy.decision, 'BUY'); assert.equal(buy.confidence, 70); assert.equal(buy.size_multiplier, 0.6);
  const hold = aceCode({ verdict: 'BUY', conviction: 80 }, V(yes(), no('chase'), no('thin')), 60);
  assert.equal(hold.decision, 'HOLD'); assert.deepEqual(hold.risk_codes, ['chase', 'thin']);
  assert.equal(aceCode({ verdict: 'BUY', conviction: 55 }, V(yes(), yes(), yes()), 60), null); // 확신 미달
  assert.equal(aceCode({ verdict: 'BUY', conviction: 80 }, V(yes(), yes(), no('chase')), 60), null); // 한 명 반대
  assert.equal(aceCode({ verdict: 'BUY', conviction: 80 }, null, 60), null); // 리스크 팀 꺼짐
});

test('🤖 50건 · 일치 90% 넘어야 대신하고, 5번 중 1번은 진짜 승우', () => {
  const code = { decision: 'BUY' };
  const mk = (n, ok) => Array.from({ length: n }, (_, i) => ({ code: 'BUY', ace: i < ok ? 'BUY' : 'HOLD' }));
  assert.equal(aceSkip({}, code, mk(49, 49)), false);
  assert.equal(aceSkip({}, code, mk(50, 44)), false); // 88%
  assert.equal(aceSkip({ aceCode: false }, code, mk(50, 50)), false);
  assert.equal(aceSkip({}, null, mk(50, 50)), false);
  const log = mk(50, 50);
  let skips = 0;
  for (let i = 0; i < ACE_CODE.audit * 4; i++) { const s = aceSkip({}, code, log); if (s) skips++; log.push(s ? { code: 'BUY', ace: null, skip: true } : { code: 'BUY', ace: 'BUY' }); }
  assert.equal(skips, ACE_CODE.audit * 4 - 4);
  assert.equal(aceStats(log).skipped, skips);
});

test('🧊 이 모드의 최근 3번이 다 손실일 때만, 쉰 뒤 거래부터 다시 셈', () => {
  const t = (pnl, mode = 'live', at = '2026-12-01T00:00:00Z') => ({ pnl, mode, at });
  assert.equal(lossStreak([t(-1), t(-2), t(-3)], 'live'), true);
  assert.equal(lossStreak([t(-1), t(5), t(-3)], 'live'), false);
  assert.equal(lossStreak([t(-1), t(-2, 'dry'), t(-3)], 'live'), false);
  assert.equal(lossStreak([t(-1), t(-2), t(-3)], 'live', Date.parse('2026-12-02T00:00:00Z')), false);
  assert.equal(STREAK.n, 3);
});

function limitApi({ limitDone }) {
  const calls = [];
  return {
    calls,
    orderbook: async () => [{ orderbook_units: [{ ask_price: 1000, bid_price: 999 }] }],
    buyLimit: async (m, p, v) => { calls.push(['limit', m, p, v]); return { uuid: 'L' }; },
    buyMarketKRW: async (m, krw) => { calls.push(['market', m, krw]); return { uuid: 'M' }; },
    cancel: async u => { calls.push(['cancel', u]); },
    order: async u => u === 'L'
      ? (limitDone ? { state: 'done', trades: [{ volume: '99.96', funds: '99960' }], paid_fee: '40' } : { state: 'cancel', trades: [{ volume: '40', funds: '40000' }], paid_fee: '16' })
      : { state: 'done', trades: [{ volume: '59', funds: '59950' }], paid_fee: '24' },
  };
}
const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 };

test('💱 지정가로 다 사지면 시장가 안 씀', async () => {
  const api = limitApi({ limitDone: true });
  const f = await new Broker(api, cfg).buy({}, 'KRW-X', 100000, 1000);
  assert.equal(api.calls[0][0], 'limit'); assert.equal(api.calls[0][2], 1000); assert.equal(api.calls[0][3], 99.96001599);
  assert.ok(!api.calls.some(c => c[0] === 'market'));
  assert.equal(f.qty, 99.96); assert.equal(f.cost, 100000); assert.ok(Math.abs(f.avg - 1000) < 1e-9); assert.equal(f.uuid, 'L');
});

test('💱 일부만 사지면 남은 돈은 시장가로, 합쳐서 기록', async () => {
  const api = limitApi({ limitDone: false });
  const f = await new Broker(api, cfg).buy({}, 'KRW-X', 100000, 1000);
  const m = api.calls.find(c => c[0] === 'market');
  assert.equal(m[2], 59984); // 100000 - (40000 + 16)
  assert.equal(f.qty, 99); assert.equal(f.cost, 40016 + 59974); assert.equal(f.fee, 40);
  assert.equal(f.limit.qty, 40);
});

test('💱 호가를 못 읽거나 꺼져 있으면 바로 시장가', async () => {
  const api = limitApi({ limitDone: true });
  api.orderbook = async () => { throw new Error('x'); };
  await new Broker(api, cfg).buy({}, 'KRW-X', 100000, 1000);
  assert.equal(api.calls[0][0], 'market');
  const api2 = limitApi({ limitDone: true });
  await new Broker(api2, { ...cfg, limitBuy: false }).buy({}, 'KRW-X', 100000, 1000);
  assert.equal(api2.calls[0][0], 'market');
});

test('🏃 더 들고 가기 채점이 나쁘면 목표가·20분 점검에서 그냥 팖 (원래 뜻은 기록)', () => {
  const pos = { entry: 100, stop: 99, target: 102 };
  const run = normalize({ decision: 'LET_RUN' }, 'target', pos, 102.5, { sellKept: true });
  assert.equal(run.act, 'sell'); assert.equal(run.want, 'run'); assert.ok(run.note);
  const more = normalize({ decision: 'HOLD_MORE' }, 'scalptime', pos, 100.1, { sellKept: true });
  assert.equal(more.act, 'sell'); assert.equal(more.want, 'more');
  assert.equal(normalize({ decision: 'LET_RUN' }, 'target', pos, 102.5, {}).act, 'run');
  const list = [...Array(5)].map((_, i) => ({ act: i < 2 ? 'run' : 'sell', want: i < 2 ? undefined : 'more', good: true, ret20: i < 2 ? 0.5 : -0.4 }));
  const st = sellMeetStats(list);
  assert.equal(st.ran.n, 5); assert.equal(st.ran.good, 40);
  assert.equal(keptTooLong(st), true);
  assert.equal(keptTooLong(sellMeetStats(list.slice(0, 4))), false);
});
