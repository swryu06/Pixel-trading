// 🛡 주문 안전 (v154): 더 사는 중 손절 겹침 · 결과를 모르는 주문(연결 끊김·5xx)을 잔고로 맞추기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Broker, RECON } from '../../app/js/broker.js';
import { BithumbError } from '../../app/js/bithumb.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const netErr = () => new BithumbError(0, '연결하지 못했습니다', 'network');

async function engine(mode = 'dry') {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode, style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  return { e, said };
}
// 느린 가짜 주문 (산 만큼 그대로 체결)
function slowBroker(sells, ms = 100) {
  return {
    cashKRW: async () => 1e6,
    buy: async (st, m, krw, px) => { await wait(ms); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; },
    sell: async (st, p, pr) => { sells.push(p.qty); return { proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }; },
  };
}
const tickApi = px => ({ ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: String(px) })), warnings: async () => [], candles: async () => [], orderbook: async () => [] });

// ── 1) 나눠 사기·추가 매수 중 손절
test('✂ 나눠 사기 중 손절이 나면 일부만 팔지 않고, 다 산 뒤 다음 점검에서 합친 양을 전부 팖', async () => {
  const { e } = await engine();
  const sells = [];
  e.broker = slowBroker(sells);
  const p = { id: 'p1', market: 'KRW-XRP', name: 'x', qty: 70, entry: 1000, cost: 70000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 10 * 60e3, mode: 'dry', scalp: true, split: { rest: 30000, at: 0, stopPct: 0.7 } };
  e.st.positions = [p];
  const sp = e.splitFill(p, 1001);
  await wait(20);
  assert.equal(p.adding, true);
  await e.close(p, 'stop', 992);
  assert.deepEqual(sells, [], '사는 중에는 일부만 팔지 않음');
  await sp;
  assert.ok(!p.adding);
  assert.equal(e.st.positions.length, 1);
  assert.ok(Math.abs(p.qty - (70 + 30000 / 1001)) < 1e-9, '산 양이 합쳐짐');
  assert.equal(p.sellAgain.why, 'stop');
  e.api = tickApi(992); e.lastHealth = Date.now(); e.lastWarnCheck = Date.now();
  await e.tick();
  assert.equal(sells.length, 1); assert.ok(Math.abs(sells[0] - (70 + 30000 / 1001)) < 1e-9, '합친 양 전부 팖');
  assert.equal(e.st.positions.length, 0);
});

test('✂ 파는 중(매도·매도 회의)이면 나머지를 사지 않음', async () => {
  const { e } = await engine();
  let buys = 0;
  e.broker = { cashKRW: async () => 1e6, buy: async () => { buys++; return { qty: 1, avg: 1000, cost: 1000, fee: 0 }; } };
  const p = { id: 'p2', market: 'KRW-XRP', name: 'x', qty: 70, entry: 1000, cost: 70000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'dry', scalp: true, split: { rest: 30000, at: 0, stopPct: 0.7 } };
  e.st.positions = [p];
  e.closing = new Set(['p2']);
  await e.splitFill(p, 1001);
  e.closing = new Set(); e.sellBusy = new Set(['p2']); p.split = { rest: 30000, at: 0, stopPct: 0.7 };
  await e.splitFill(p, 1001);
  assert.equal(buys, 0);
});

function topUp(e, pos) {
  e.st.pending = { id: 'tu1', topUp: pos.id, market: pos.market, name: pos.name, price: 1000, krw: 75000, stopPct: 0.7, targetPct: 1.2, scalp: true, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }] };
  e.api = tickApi(1000);
}
test('🚩 선발대 채우기 중 손절: 일부만 팔지 않고 합친 뒤 전부 팖 · 파는 중이면 아예 안 삼', async () => {
  const { e } = await engine();
  const sells = [];
  e.broker = slowBroker(sells);
  const s = { id: 's1', market: 'KRW-XRP', name: 'x', qty: 25, entry: 1000, cost: 25000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'dry', scalp: true, scout: true };
  e.st.positions = [s];
  topUp(e, s);
  const ap = e.approve('승인');
  await wait(30);
  assert.equal(s.adding, true);
  await e.close(s, 'stop', 990);
  assert.deepEqual(sells, []);
  await ap;
  assert.equal(e.st.positions.length, 1); assert.equal(s.qty, 100); assert.equal(s.sellAgain.why, 'stop');
  await e.close(s, s.sellAgain.why, 990);
  assert.deepEqual(sells, [100]);
  // 이미 파는 중이면 사지 않음
  const { e: e2, said } = await engine();
  let buys = 0;
  e2.broker = { cashKRW: async () => 1e6, buy: async () => { buys++; return { qty: 1, avg: 1000, cost: 1000, fee: 0 }; } };
  const s2 = { ...s, id: 's2', qty: 25 }; delete s2.sellAgain;
  e2.st.positions = [s2]; topUp(e2, s2); e2.closing = new Set(['s2']);
  await e2.approve('승인');
  assert.equal(buys, 0); assert.ok(said.some(t => t.includes('파는 중이라 더 사지 않습니다')));
});

test('🚩 사는 사이 원래 포지션이 없어지면 산 양을 새 포지션으로 기록하고 다음 점검에 팖', async () => {
  const { e } = await engine();
  const sells = [];
  e.broker = slowBroker(sells);
  const s = { id: 's3', market: 'KRW-XRP', name: 'x', qty: 25, entry: 1000, cost: 25000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'dry', scalp: true, scout: true };
  e.st.positions = [s];
  topUp(e, s);
  const ap = e.approve('승인');
  await wait(30);
  e.st.positions = []; // 예: 다른 경로로 정리됨
  await ap;
  assert.equal(e.st.positions.length, 1);
  const n = e.st.positions[0];
  assert.equal(n.qty, 75); assert.equal(n.entry, 1000); assert.ok(n.stop > 0 && n.stop < 1000 && n.target > 1000);
  assert.equal(n.sellAgain.why, 'stop'); assert.equal(n.sellAgain.at, 0);
});

// ── 2) 결과를 모르는 주문
function liveApi({ coin = 0, krw = 1e6, cur = 'XRP' } = {}) {
  const bal = { [cur]: coin, KRW: krw };
  const calls = [];
  const api = {
    calls, bal,
    accounts: async () => { calls.push(['accounts']); if (api.accFail) throw netErr(); return Object.entries(bal).map(([currency, b]) => ({ currency, balance: String(b) })); },
    orderbook: async () => [{ orderbook_units: [{ ask_price: 1000, bid_price: 999 }] }],
    buyLimit: async (m, p, v) => { calls.push(['limit', m, p, v]); return api.onLimit(m, p, v); },
    buyMarketKRW: async (m, k) => { calls.push(['market', m, k]); return api.onMarket(m, k); },
    sellMarket: async (m, v) => { calls.push(['sell', m, v]); return api.onSell(m, v); },
    order: async u => { calls.push(['order', u]); return api.onOrder(u); },
    cancel: async u => { calls.push(['cancel', u]); },
    orders: async q => { calls.push(['orders', q.market, q.state]); return api.waiting || []; },
    ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: String(api.px || 1000) })),
    onLimit: async () => ({ uuid: 'L' }), onMarket: async () => ({ uuid: 'M' }), onSell: async () => ({ uuid: 'S' }),
    onOrder: async () => ({ state: 'done', trades: [], paid_fee: '0' }),
  };
  return api;
}
const lcfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 };

test('💾 지정가 주문이 연결 끊김으로 실패하면 시장가로 또 사지 않고, 늘어난 잔고를 체결로 기록', async () => {
  const api = liveApi();
  api.onLimit = async () => { api.bal.XRP = 99.96; api.bal.KRW -= 99960 * 1.0004; throw netErr(); }; // 빗썸은 받았는데 응답이 끊김
  const st = { positions: [] };
  const f = await new Broker(api, lcfg).buy(st, 'KRW-XRP', 100000, 1000, { stopPct: 0.7, targetPct: 1.2 });
  assert.ok(!api.calls.some(c => c[0] === 'market'), '시장가로 두 번 사지 않음');
  assert.ok(f.recon); assert.equal(f.qty, 99.96); assert.ok(Math.abs(f.avg - 1000) < 1e-6); assert.ok(Math.abs(f.cost - 99960 * 1.0004) < 1e-6);
  assert.deepEqual(st.orderIntents, [], '확인했으면 기록 지움');
});

test('💾 4xx 거절은 확실히 안 된 것: 예전처럼 시장가로', async () => {
  const api = liveApi();
  api.onLimit = async () => { throw new BithumbError(400, '빗썸 오류 400: invalid', 'api'); };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '99', funds: '99000' }], paid_fee: '40' });
  const st = {};
  const f = await new Broker(api, lcfg).buy(st, 'KRW-XRP', 100000, 1000);
  assert.ok(api.calls.some(c => c[0] === 'market')); assert.equal(f.qty, 99); assert.ok(!f.recon);
  assert.deepEqual(st.orderIntents, []);
});

test('💾 시장가 매수가 결과를 모르고 잔고도 그대로면: 다시 주문하지 않고 실패로 끝냄', async () => {
  const api = liveApi();
  api.onMarket = async () => { throw new BithumbError(504, '빗썸 오류 504', 'api'); };
  const st = {};
  await assert.rejects(new Broker(api, { ...lcfg, limitBuy: false }).buy(st, 'KRW-XRP', 100000, 1000), /사지지 않았습니다/);
  assert.equal(api.calls.filter(c => c[0] === 'market').length, 1);
  assert.deepEqual(st.orderIntents, []);
});

test('💾 취소 뒤 마지막 체결 조회가 실패하면: 아직 걸린 앱 주문을 취소하고 잔고로 맞춤', { timeout: 30000 }, async () => {
  const api = liveApi();
  let n = 0;
  api.onOrder = async () => { n++; throw netErr(); };
  api.onLimit = async (m, p, v) => { api.bal.XRP = 40; api.bal.KRW -= 40016; api.waiting = [{ uuid: 'L', side: 'bid', ord_type: 'limit', price: String(p), volume: String(v), created_at: new Date().toISOString() }, { uuid: 'OWN', side: 'bid', ord_type: 'limit', price: '900', volume: '5', created_at: new Date().toISOString() }]; return { uuid: 'L' }; };
  const st = {};
  const f = await new Broker(api, lcfg).buy(st, 'KRW-XRP', 100000, 1000);
  assert.ok(n >= 1);
  assert.ok(api.calls.some(c => c[0] === 'orders'));
  assert.deepEqual(api.calls.filter(c => c[0] === 'cancel').map(c => c[1]).filter(u => u !== 'L'), [], '대표님 주문은 취소하지 않음');
  assert.ok(!api.calls.some(c => c[0] === 'market'), '남은 돈을 시장가로 또 사지 않음');
  assert.equal(f.qty, 40); assert.ok(f.recon); assert.ok(Math.abs(f.avg - 1000) < 1e-6);
});

test('💾 확인도 못 하면 기록을 남기고 같은 코인은 안 삼 → 나중에 잔고로 포지션을 만들어 손절·목표로 지킴', async () => {
  const { e, said } = await engine('live');
  const api = liveApi();
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  api.onMarket = async () => { api.bal.XRP = 50; api.bal.KRW -= 50020; api.accFail = true; throw netErr(); };
  e.cfg.limitBuy = false;
  await assert.rejects(e.broker.buy(e.st, 'KRW-XRP', 50000, 1000, { stopPct: 0.7, targetPct: 1.2, scalp: true, name: '리플' }), /결과를 아직 몰라요/);
  assert.equal(e.st.orderIntents.length, 1, '기록은 남김');
  api.accFail = false;
  await assert.rejects(e.broker.buy(e.st, 'KRW-XRP', 50000, 1000), /확인 중이라 사지 않습니다/);
  assert.equal(api.calls.filter(c => c[0] === 'market').length, 1);
  await e.settleIntents();
  assert.equal(e.st.orderIntents.length, 0);
  assert.equal(e.st.positions.length, 1);
  const p = e.st.positions[0];
  assert.equal(p.qty, 50); assert.equal(p.mode, 'live'); assert.equal(p.scalp, true);
  assert.ok(Math.abs(p.stop - p.entry * 0.993) < 1e-6 && Math.abs(p.target - p.entry * 1.012) < 1e-6);
  assert.ok(said.some(t => t.includes('결과를 모르던 매수가 잔고에 있어요')));
});

test('💾 매도 결과를 몰라도 코인이 줄었으면 실제 받은 돈으로 원래 이유의 거래를 기록 (0원 처리 아님)', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 100, krw: 0 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  api.onSell = async () => { api.bal.XRP = 0; api.bal.KRW += 96961.2; throw netErr(); }; // 970원에 팔림 (수수료 뺀 금액)
  const pos = { id: 'q1', market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100040, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'live', scalp: true };
  e.st.positions = [pos];
  await e.close(pos, 'stop', 975);
  assert.equal(e.st.positions.length, 0);
  assert.equal(api.calls.filter(c => c[0] === 'sell').length, 1);
  const t = (await import('../../app/js/journal.js')).trades().at(-1);
  assert.equal(t.why, 'stop'); assert.equal(t.pnl, Math.round(96961.2 - 100040)); assert.ok(Math.abs(t.exit - 970) < 0.01);
  assert.ok(Math.abs(e.st.day.realized - (96961.2 - 100040)) < 1e-6);
  assert.deepEqual(e.st.orderIntents, []);
});

test('💾 매도 결과를 모르고 확인도 실패하면: 다음 시도 때 먼저 잔고로 확인해 두 번 팔지 않음 · 안 팔렸으면 예전처럼 다시 팖', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 100, krw: 0 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  api.onSell = async () => { api.bal.XRP = 0; api.bal.KRW += 98960.4; api.accFail = true; throw netErr(); };
  const pos = { id: 'q2', market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100040, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'live', scalp: true };
  e.st.positions = [pos];
  await e.close(pos, 'scalptime', 990);
  assert.equal(e.st.positions.length, 1); assert.equal(pos.sellAgain.why, 'scalptime'); assert.equal(e.st.orderIntents.length, 1);
  api.accFail = false;
  await e.close(pos, 'stop', 985); // 다른 이유로 다시 와도 원래 이유로 기록
  assert.equal(api.calls.filter(c => c[0] === 'sell').length, 1, '다시 팔지 않음');
  assert.equal(e.st.positions.length, 0);
  const t = (await import('../../app/js/journal.js')).trades().at(-1);
  assert.equal(t.why, 'scalptime'); assert.equal(t.pnl, Math.round(98960.4 - 100040));
  // 안 팔린 경우: 예전처럼 다시 시도 표시
  const { e: e2 } = await engine('live');
  const api2 = liveApi({ coin: 100, krw: 0 });
  e2.api = api2; e2.broker = new Broker(api2, e2.cfg, { state: () => e2.st, save: () => {} });
  api2.onSell = async () => { throw netErr(); };
  const pos2 = { ...pos, id: 'q3' }; delete pos2.sellAgain;
  e2.st.positions = [pos2];
  await e2.close(pos2, 'stop', 990);
  assert.equal(e2.st.positions.length, 1); assert.equal(pos2.sellAgain.why, 'stop'); assert.deepEqual(e2.st.orderIntents, []);
});

test('💾 앱이 매도 중 꺼졌으면: 다시 켤 때 그 포지션을 원래 이유로 다시 팔기 (먼저 잔고 확인)', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 0, krw: 50000 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const pos = { id: 'q4', market: 'KRW-XRP', name: '리플', qty: 50, entry: 1000, cost: 50020, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'live' };
  e.st.positions = [pos];
  e.st.orderIntents = [{ id: 'old1', side: 'ask', market: 'KRW-XRP', qty: 50, price: 980, posId: 'q4', reason: 'stop', at: Date.now() - 60e3, coinBefore: 50, krwBefore: 1000 }, { id: 'old2', side: 'ask', market: 'KRW-ABC', qty: 1, price: 1, posId: 'gone', reason: 'stop', at: 0, coinBefore: 1, krwBefore: 0 }];
  await e.settleIntents();
  assert.equal(pos.sellAgain.why, 'stop'); assert.equal(e.st.orderIntents.length, 1, '포지션이 없는 기록은 버림');
  await e.close(pos, pos.sellAgain.why, 980);
  assert.ok(!api.calls.some(c => c[0] === 'sell'));
  const t = (await import('../../app/js/journal.js')).trades().at(-1);
  assert.equal(t.why, 'stop'); assert.equal(t.pnl, Math.round(49000 - 50020));
});

test('💾 잔고 비교: 앱 기록 + 원래 가진 양보다 많으면 1시간에 한 번 알림만 (주문 없음, 대표님 코인은 그대로)', async () => {
  const { e, said } = await engine('live');
  const api = liveApi({ coin: 30, krw: 1e6 }); // 대표님이 원래 30개
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  api.onMarket = async () => { api.bal.XRP += 50; api.bal.KRW -= 50020; return { uuid: 'M' }; };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '50', funds: '50000' }], paid_fee: '20' });
  e.cfg.limitBuy = false;
  await e.broker.buy(e.st, 'KRW-XRP', 50020, 1000);
  e.st.positions = [{ id: 'b1', market: 'KRW-XRP', name: '리플', qty: 50, entry: 1000, cost: 50020, stop: 993, target: 1012, openedAt: Date.now(), mode: 'live' }];
  assert.equal(e.st.coinBase['KRW-XRP'].base, 30);
  const before = api.calls.length;
  await e.balanceCheck();
  assert.ok(!said.some(t => t.includes('잔고가 앱 기록보다')), '대표님 코인 30개는 알림 대상 아님');
  api.bal.XRP += 20; // 놓친 매수 20개 (20,000원어치)
  e.prices['KRW-XRP'] = 1000;
  await e.balanceCheck();
  await e.balanceCheck(Date.now() + 60e3);
  assert.equal(said.filter(t => t.includes('잔고가 앱 기록보다')).length, 1, '같은 코인은 1시간에 한 번');
  await e.balanceCheck(Date.now() + (RECON.alertMin + 1) * 60e3);
  assert.equal(said.filter(t => t.includes('잔고가 앱 기록보다')).length, 2);
  assert.ok(!api.calls.slice(before).some(c => ['sell', 'market', 'limit'].includes(c[0])), '자동 주문 없음');
  // 대표님이 원래 코인을 팔면 기준도 낮아짐
  api.bal.XRP = 50; await e.balanceCheck(Date.now() + 3 * 3600e3);
  assert.equal(e.st.coinBase['KRW-XRP'].base, 0);
});

test('💾 가상 모드는 예전 그대로: 잔고 조회·주문 기록 없음', async () => {
  const api = liveApi();
  const st = { cash: 1e6 };
  const b = new Broker(api, { ...lcfg, mode: 'dry' });
  const f = await b.buy(st, 'KRW-XRP', 100000, 1000);
  await b.sell(st, { market: 'KRW-XRP', qty: f.qty, mode: 'dry' }, 1000);
  assert.equal(api.calls.length, 0); assert.equal(st.orderIntents, undefined);
  const { e } = await engine('dry');
  e.api = api;
  await e.balanceCheck(); await e.settleIntents();
  assert.equal(api.calls.length, 0);
});
