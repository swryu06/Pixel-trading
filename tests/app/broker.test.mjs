// 실전(live) 주문 경로를 가짜 빗썸으로 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { Broker } from '../../app/js/broker.js';

const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 };
function fakeApi({ states, balance = {}, trades = [{ volume: '0.001', funds: '100000' }] }) {
  const calls = [];
  let i = 0;
  return {
    calls,
    buyMarketKRW: async (m, krw) => { calls.push(['buy', m, krw]); return { uuid: 'u1' }; },
    sellMarket: async (m, v) => { calls.push(['sell', m, v]); return { uuid: 'u2' }; },
    cancel: async u => { calls.push(['cancel', u]); },
    order: async () => { const st = states[Math.min(i++, states.length - 1)]; return { state: st, trades: st === 'wait' ? [] : trades, paid_fee: '40' }; },
    accounts: async () => Object.entries(balance).map(([currency, b]) => ({ currency, balance: String(b) })),
  };
}

test('매수 체결이 오래 걸리면 남은 주문을 취소하고 체결된 만큼만 기록', { timeout: 60000 }, async () => {
  const api = fakeApi({ states: [...Array(12).fill('wait'), 'cancel'] });
  const f = await new Broker(api, cfg).buy({}, 'KRW-BTC', 100000, 1e8);
  assert.ok(api.calls.some(c => c[0] === 'cancel'));
  assert.equal(f.qty, 0.001); assert.equal(f.cost, 100040);
});

test('가상으로 산 코인은 실전 모드가 돼도 실제로 팔지 않음', async () => {
  const api = fakeApi({ states: ['done'], balance: { BTC: 1 } });
  const st = { cash: 0 };
  const f = await new Broker(api, cfg).sell(st, { market: 'KRW-BTC', qty: 0.001, mode: 'dry' }, 1e8);
  assert.equal(api.calls.length, 0); assert.ok(f.proceeds > 0);
});

test('대표님이 원래 갖고 있던 코인은 건드리지 않고 앱이 산 양만 팖', async () => {
  const api = fakeApi({ states: ['done'], balance: { BTC: 0.5 } });
  await new Broker(api, cfg).sell({}, { market: 'KRW-BTC', qty: 0.001, mode: 'live' }, 1e8);
  assert.deepEqual(api.calls[0], ['sell', 'KRW-BTC', '0.001']);
});

test('5,000원 미만 찌꺼기는 주문하지 않음', async () => {
  const api = fakeApi({ states: ['done'], balance: { XRP: 1 } });
  const f = await new Broker(api, cfg).sell({}, { market: 'KRW-XRP', qty: 1, mode: 'live' }, 3000);
  assert.ok(f.gone && f.dust); assert.equal(api.calls.length, 0);
});

test('엔진: 일부만 팔리면 남은 양을 들고 있고, 같은 포지션을 동시에 두 번 팔지 않음', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const ui = new Proxy({}, { get: () => () => {} });
  const e = new Engine(ui);
  e.cfg.claudeKey = '';
  let sells = 0;
  e.broker = { sell: async (st, pos) => { sells++; await new Promise(r => setTimeout(r, 50)); return { qty: pos.qty / 2, proceeds: 50000, avg: 1e8, fee: 20 }; } };
  const pos = { id: 'p1', market: 'KRW-BTC', name: '비트코인', qty: 0.002, cost: 200000, entry: 1e8, openedAt: Date.now(), mode: 'live' };
  e.st.positions = [pos];
  await Promise.all([e.close(pos, 'stop', 1e8), e.close(pos, 'stop', 1e8)]);
  assert.equal(sells, 1);
  assert.equal(e.st.positions.length, 1);
  assert.equal(e.st.positions[0].qty, 0.001);
  assert.equal(e.st.positions[0].cost, 100000);
  e.broker = { sell: async () => ({ qty: 0, proceeds: 0, avg: 1e8, fee: 0 }) };
  await e.close(e.st.positions[0], 'stop', 1e8);
  assert.equal(e.st.positions.length, 1, '체결 안 되면 포지션 유지');
});

test('엔진: 목표가에서 절반 팔고, 나머지는 본전 위 추적 손절로 들고 감', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'dry'; e.st.day.realized = 0;
  e.st.cash = 0;
  const pos = { id: 'p2', market: 'KRW-BTC', name: '비트코인', qty: 0.002, cost: 200000, entry: 1e8, stop: 0.98e8, initStop: 0.98e8, target: 1.04e8, openedAt: Date.now(), mode: 'dry' };
  e.st.positions = [pos];
  await e.close(pos, 'partial', 1.04e8, 0.5);
  assert.equal(e.st.positions.length, 1);
  const p = e.st.positions[0];
  assert.ok(p.partialDone && p.stop > 1e8 && Math.abs(p.qty - 0.001) < 1e-12);
  assert.ok(e.st.day.realized > 0);
  await e.close(p, 'trailstop', 1.05e8);
  assert.equal(e.st.positions.length, 0);
  const t = (await import('../../app/js/journal.js')).trades().at(-1);
  assert.equal(t.why, 'trailstop'); assert.ok(t.pnl > 0 && t.pct > 0);
});

test('직접 주문 모드: 주문 API를 부르지 않고, 손절가에 알림 → 팔았어요로 기록', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'hand'; e.st.day.realized = 0; e.st.kill = false; e.st.positions = [];
  e.broker = { buy: () => { throw new Error('주문 API 호출 금지'); }, sell: () => { throw new Error('주문 API 호출 금지'); } };
  e.api = { ticker: async () => [{ market: 'KRW-BTC', trade_price: '97000000' }], warnings: async () => [] };
  e.block = () => '';
  e.st.pending = { id: 'h1', market: 'KRW-BTC', name: '비트코인', price: 1e8, krw: 100000, stopPct: 2, targetPct: 4, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }] };
  await assert.rejects(e.approve('승인', null));
  await e.approve('승인', { price: 1e8, krw: 100000 });
  assert.equal(e.st.positions.length, 1);
  const pos = e.st.positions[0];
  assert.equal(pos.mode, 'hand'); assert.equal(pos.cost, 100000);
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  await e.tick();
  assert.equal(e.st.positions.length, 1, '알림만, 자동 매도 없음');
  assert.equal(pos.sellAsk.why, 'stop');
  assert.ok(said.some(t => t.includes('팔았어요')));
  await e.confirmSold(pos.id, 97900000);
  assert.equal(e.st.positions.length, 0);
  const t = (await import('../../app/js/journal.js')).trades().at(-1);
  assert.equal(t.why, 'stop'); assert.equal(t.mode, 'hand'); assert.ok(t.pnl < 0);
});

test('실제 주문 테스트: 사고 바로 팔고 손익 보고, 잔고 부족이면 주문 안 함', async () => {
  const { orderTest } = await import('../../app/js/broker.js');
  const calls = []; let xrp = 0;
  const api = {
    accounts: async () => [{ currency: 'KRW', balance: '10000' }, { currency: 'XRP', balance: String(xrp) }],
    buyMarketKRW: async (m, krw) => { calls.push(['buy', m, krw]); xrp = 2; return { uuid: 'b' }; },
    sellMarket: async (m, v) => { calls.push(['sell', m, v]); xrp = 0; return { uuid: 's' }; },
    order: async u => u === 'b' ? { state: 'done', trades: [{ volume: '2', funds: '5997.6' }], paid_fee: '2.4' } : { state: 'done', trades: [{ volume: '2', funds: '5990' }], paid_fee: '2.4' },
    cancel: async () => {},
  };
  const r = await orderTest(api, { wait: async () => {} });
  assert.deepEqual(calls, [['buy', 'KRW-XRP', 6000], ['sell', 'KRW-XRP', '2']]);
  assert.equal(r.pnl, Math.round(5990 - 2.4 - 6000));
  const poor = { ...api, accounts: async () => [{ currency: 'KRW', balance: '3000' }] };
  calls.length = 0;
  await assert.rejects(orderTest(poor, { wait: async () => {} }), /잔고/);
  assert.equal(calls.length, 0);
});

test('🔁 회의 매도·공지 매도가 실패하면 10초 뒤 같은 이유로 다시 팖 (손절이 아니어도)', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'dry'; e.st.kill = false; e.st.pending = null; e.st.day.realized = 0;
  e.api = { ticker: async () => [{ market: 'KRW-ABC', trade_price: '1000' }, { market: 'KRW-BTC', trade_price: '1e8' }], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.positions = [{ id: 'r1', market: 'KRW-ABC', name: 'ABC', qty: 10, entry: 1000, cost: 10000, stop: 900, initStop: 900, target: 1100, openedAt: Date.now(), mode: 'dry' }];
  let n = 0;
  e.broker = { sell: async (st, pos) => { if (n++ === 0) throw new Error('네트워크'); return { qty: pos.qty, proceeds: 10000, avg: 1000, fee: 4 }; } };
  await e.close(e.st.positions[0], 'upwarning', 1000);
  assert.equal(e.st.positions.length, 1); assert.equal(e.st.positions[0].sellAgain.why, 'upwarning');
  e.lastHealth = Date.now(); await e.tick();
  assert.equal(e.st.positions.length, 1, '10초 전에는 기다림');
  e.st.positions[0].sellAgain.at -= 11e3; e.lastHealth = Date.now();
  await e.tick();
  assert.equal(e.st.positions.length, 0);
  const t = (await import('../../app/js/journal.js')).trades().at(-1);
  assert.equal(t.why, 'upwarning');
});
