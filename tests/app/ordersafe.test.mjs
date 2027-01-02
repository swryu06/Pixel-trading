// 🛡 주문 안전 (v154): 더 사는 중 손절 겹침 · 결과를 모르는 주문(연결 끊김·5xx)을 잔고로 맞추기
import test from 'node:test';
import assert from 'node:assert/strict';
import { Broker, RECON } from '../../app/js/broker.js';
import { BithumbError } from '../../app/js/bithumb.js';
import * as J from '../../app/js/journal.js';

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
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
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

test('💾 취소 뒤 마지막 체결 조회가 실패하면: 걸린 앱 주문을 취소해 보지만 취소 확인을 못 하면 기록을 남김 (🐞 v226.14 · 나중에 다시 맞춤)', { timeout: 30000 }, async () => {
  const api = liveApi();
  let n = 0;
  api.onOrder = async () => { n++; throw netErr(); };
  api.onLimit = async (m, p, v) => { api.bal.XRP = 40; api.bal.KRW -= 40016; api.waiting = [{ uuid: 'L', side: 'bid', ord_type: 'limit', price: String(p), volume: String(v), created_at: new Date().toISOString() }, { uuid: 'OWN', side: 'bid', ord_type: 'limit', price: '900', volume: '5', created_at: new Date().toISOString() }]; return { uuid: 'L' }; };
  const st = {};
  await assert.rejects(new Broker(api, lcfg).buy(st, 'KRW-XRP', 100000, 1000), /결과를 아직 몰라요/);
  assert.ok(n >= 1);
  assert.ok(api.calls.some(c => c[0] === 'orders'));
  assert.deepEqual(api.calls.filter(c => c[0] === 'cancel').map(c => c[1]).filter(u => u !== 'L'), [], '대표님 주문은 취소하지 않음');
  assert.ok(!api.calls.some(c => c[0] === 'market'), '남은 돈을 시장가로 또 사지 않음');
  assert.equal(st.orderIntents.length, 1, '걸린 지정가가 남았을 수 있음 → 기록 남김');
  // 조회가 돌아오면 (취소 확인) 잔고로 맞춤
  api.onOrder = async u => ({ uuid: u, state: 'cancel', executed_volume: '40', price: '1000', trades: [{ volume: '40', funds: '40000' }], paid_fee: '16' });
  const f = await new Broker(api, lcfg).reconcileBuy(st.orderIntents[0], 1000);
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
  // 다시 켠 뒤라 잔고 차이 대신 빗썸 주문 목록에서 앱 매도를 확인 (v154 리뷰)
  api.waiting = [{ uuid: 'S0', side: 'ask', ord_type: 'market', volume: '50', executed_volume: '50', state: 'done', created_at: new Date(Date.now() - 59e3).toISOString() }];
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '50', funds: '49019.6' }], paid_fee: '19.6' });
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

// ── 3) 📏 측정만 (판단엔 안 씀): 체결 순간 호가 차이 · 회의→체결 차이 · 빠른 감시 최고가
test('📏 지정가 걸 때 읽은 1호가를 체결 결과에 붙임 (조회 추가 없음) · 시장가만이면 없음', async () => {
  const api = liveApi(); let obN = 0; const ob0 = api.orderbook; api.orderbook = async m => { obN++; return ob0(m); };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '99.96', funds: '99960' }], paid_fee: '40' });
  const f = await new Broker(api, { ...lcfg, depthCap: 'off' }).buy({}, 'KRW-XRP', 100000, 1000); // 🌊 v228.46 깊이 충격 조회는 따로 (risk24 시험)
  assert.deepEqual(f.ob, { bid: 999, ask: 1000 }); assert.equal(obN, 1);
  assert.equal(api.calls.filter(c => ['limit', 'market'].includes(c[0])).length, 1, '주문은 그대로 한 번');
  const f2 = await new Broker(api, { ...lcfg, limitBuy: false, depthCap: 'off' }).buy({}, 'KRW-XRP', 100000, 1000);
  assert.equal(f2.ob, undefined); assert.equal(obN, 1);
});

test('📏 체결 측정 계산: 1호가 있으면 체결 순간 호가 차이·중간값 대비 체결, 없으면 회의 때 호가 차이', () => {
  assert.deepEqual(J.fillMeas({ planPx: 990, spM: 0.3, ob: { bid: 999, ask: 1000 }, avg: 1000, stopPct: 0.5 }), { mid: 999.5, slipMid: 0.05, sp: 0.1, spR: 0.2, planPx: 990, drift: 1.01 });
  assert.deepEqual(J.fillMeas({ planPx: 1000, spM: 0.04, avg: 997, stopPct: 0.8 }), { sp: 0.04, spR: 0.05, planPx: 1000, drift: -0.3 });
  assert.equal(J.fillMeas({ avg: 1000, stopPct: 0.5 }), null);
});

test('📏 회의 가격·호가 차이: 대기 → 포지션 → 거래 · 빠른 감시 최고가는 기록만 (손절선·추적 그대로)', async () => {
  const { e } = await engine('dry');
  Object.assign(e.cfg, { capitalKRW: 1e6, maxOpen: 2, maxTradesPerDay: 6, scout: false, btcGuard: false, maxPositionPct: 30, confirmEntry: false, autopsy: false });
  e.st.day.trades = 0; e.st.day.startEquity = 1e6;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1002 })) };
  const pick = { market: 'KRW-M', name: '엠', ticker: { price: 1000 }, book: { spreadPct: 0.08, imbalance: 0 }, seenAt: Date.now(), sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} };
  const res = { market: 'KRW-M', name: '엠', decision: 'BUY', regime: 'risk_on', pick, plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} };
  assert.equal(await e.propose(res), 'buy');
  const pos = e.st.positions[0], sp0 = (1 - pos.initStop / pos.entry) * 100;
  assert.ok(Math.abs(pos.entry - 1002 * 1.0005) < 1e-9);
  const { eLag, ...meas0 } = pos.meas; // ⏱ eLag: 회의가 가격을 본 시각 → 주문까지 초 (v161)
  assert.deepEqual(meas0, { sp: 0.08, spR: +(0.08 / sp0).toFixed(2), planPx: 1000, drift: 0.25 }, '가상 모드: 회의 때 호가 차이 · 회의 가격 대비 체결');
  assert.ok(eLag >= 0 && eLag <= 5, `eLag ${eLag}`);
  Object.assign(pos, { checked: true, peak: 1003, trailPct: 0.3 });
  const stop0 = pos.stop;
  await e.fastCheck(pos, 1010); await e.fastCheck(pos, 1005);
  assert.equal(pos.wsPeak, 1010); assert.equal(pos.stop, stop0); assert.equal(pos.peak, 1003); assert.equal(pos.maxPx, undefined, '손절선·추적 최고가·5초 최고가는 안 움직임');
  pos.maxPx = 1006;
  await e.close(pos, 'trailstop', 1004);
  const t = J.trades().at(-1);
  assert.equal(t.pid, pos.id);
  assert.deepEqual([t.sp, t.spR, t.planPx, t.drift, t.wsPk, t.maxPct, t.mid], [0.08, pos.meas.spR, 1000, 0.25, +((1010 / pos.entry - 1) * 100).toFixed(2), +((1006 / pos.entry - 1) * 100).toFixed(2), undefined]);
});

test('📏 측정 카드: 기록 있는 거래 10건부터 · 구간별 평균 · 눌림 매수는 회의 가격 차이에서 뺌 · 추적 손절 반납', () => {
  const mk = o => ({ mode: 'live', pct: 0, stopPct0: 0.8, ...o });
  assert.equal(J.measureStats('live', Array.from({ length: 9 }, () => mk({ spR: 0.05 }))).show, false);
  const list = [
    mk({ spR: 0.05, pct: 0.4 }), mk({ spR: 0.05, pct: 0.2 }), mk({ spR: 0.2, pct: -0.1 }), mk({ spR: 0.4, pct: -0.6 }),
    mk({ drift: -0.4, pct: -0.5 }), mk({ drift: 0.1, pct: 0.3 }), mk({ drift: 0.4, pct: -0.2 }), mk({ drift: -0.4, px0: 1000, pct: 0.9 }),
    mk({ wsPk: 1, maxPct: 0.8, entry: 1000, exit: 1005, why: 'trailstop', pct: 0.42 }), mk({ wsPk: 0.5, maxPct: 0.7, entry: 1000, exit: 1004, ran: true, why: 'scalpmax', pct: 0.32 }),
    mk({ wsPk: 2, maxPct: 1, entry: 1000, exit: 990, why: 'stop', pct: -1 }), // 추적 아님 → 반납에서 뺌
    { mode: 'dry', spR: 0.05, pct: 5 }, mk({ pct: 3 }), // 다른 모드 · 새 기록 없음
  ];
  const ms = J.measureStats('live', list);
  assert.equal(ms.n, 11); assert.equal(ms.show, true);
  assert.deepEqual(ms.sp, [{ n: 2, avg: 0.3 }, { n: 1, avg: -0.1 }, { n: 1, avg: -0.6 }]);
  assert.deepEqual(ms.drift, [{ n: 1, avg: -0.5 }, { n: 1, avg: 0.3 }, { n: 1, avg: -0.2 }]);
  assert.deepEqual(ms.give, { n: 2, ws: 0.4, tick: 0.3 }, '빠른 감시 최고가 기준 반납 vs 5초 점검 최고가 기준');
});

test('📏 선발대·가진 코인에 더 사서 평균 단가가 섞이면 첫 체결 측정은 버림', async () => {
  const { e } = await engine();
  e.broker = slowBroker([], 1);
  const s = { id: 's9', market: 'KRW-XRP', name: 'x', qty: 25, entry: 1000, cost: 25000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now(), mode: 'dry', scalp: true, scout: true, meas: { sp: 0.05, planPx: 1000, drift: 0 } };
  e.st.positions = [s]; topUp(e, s);
  await e.approve('승인');
  assert.equal(s.qty, 100); assert.equal(s.meas, undefined);
});

// ── v154 리뷰: 오래된 주문 기록 · 절반 매도 · 판 뒤 매수 기록 · 주문 테스트
test('💾 결과 모르는 매수: 잔고가 더 늘어도 그 주문으로 살 수 있던 양까지만 앱 것으로', async () => {
  const api = liveApi();
  api.onMarket = async () => { api.bal.XRP += 200; api.bal.KRW -= 50020; throw netErr(); }; // 그사이 대표님이 150개 더 삼
  const f = await new Broker(api, { ...lcfg, limitBuy: false }).buy({}, 'KRW-XRP', 50000, 1000);
  assert.ok(f.recon); assert.ok(f.qty <= 50000 / (1000 * (1 - RECON.krwTol)) + 1e-9 && f.qty >= 50, `qty ${f.qty}`);
});

test('💾 다시 켠 뒤 찾은 매수 기록: 잔고 차이(대표님 매수)는 앱 것으로 잡지 않고, 빗썸 주문 목록에서 앱 주문이 확인될 때만 포지션', async () => {
  const { e, said } = await engine('live');
  const api = liveApi({ coin: 200, krw: 800000 }); // 앱이 꺼진 사이 대표님이 직접 200개 삼
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const at = Date.now() - 3 * 86400e3;
  e.st.orderIntents = [{ id: 'x1', at, side: 'bid', market: 'KRW-XRP', krw: 50000, price: 1000, posId: 'pend1', stopPct: 0.7, targetPct: 1.2, scalp: true, name: 'XRP', coinBefore: 0, krwBefore: 1e6 }];
  await e.settleIntents();
  assert.deepEqual(e.st.positions, [], '대표님 코인을 앱 포지션으로 만들지 않음');
  assert.deepEqual(e.st.orderIntents, []);
  assert.ok(said.some(t => t.includes('주문 목록에서 찾지 못해')), '알림');
  assert.ok(!api.calls.some(c => ['sell', 'market', 'limit'].includes(c[0])));
  // 앱 주문이 체결돼 있었으면 그 체결량·금액으로 (잔고 차이 200이 아니라 50)
  e.st.orderIntents = [{ id: 'x2', at, side: 'bid', market: 'KRW-XRP', krw: 50000, price: 1000, name: 'XRP', stopPct: 0.7, targetPct: 1.2, coinBefore: 0, krwBefore: 1e6 }];
  api.waiting = [{ uuid: 'B1', side: 'bid', ord_type: 'price', price: '50000', executed_volume: '50', state: 'done', created_at: new Date(at + 1000).toISOString() },
    { uuid: 'OWN', side: 'bid', ord_type: 'price', price: '50000', executed_volume: '150', state: 'done', created_at: new Date(at + 86400e3).toISOString() }];
  api.onOrder = async u => u === 'B1' ? { state: 'done', trades: [{ volume: '50', funds: '50000' }], paid_fee: '20' } : { state: 'done', trades: [{ volume: '150', funds: '150000' }], paid_fee: '60' };
  await e.settleIntents();
  assert.equal(e.st.positions.length, 1);
  const p = e.st.positions[0];
  assert.equal(p.qty, 50); assert.ok(Math.abs(p.cost - 50020) < 1e-6); assert.ok(Math.abs(p.entry - 1000) < 1e-6);
});

test('💾 다시 켠 뒤 찾은 매도 기록: 대표님이 판 만큼을 앱 매도로 보지 않고, 주문 목록에 없으면 앱 코인을 그대로 팖', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 50, krw: 100000 + 99960 }); // 대표님이 원래 100개를 이미 팖
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const pos = { id: 'q9', market: 'KRW-XRP', name: 'XRP', qty: 50, entry: 1000, cost: 50020, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 3600e3, mode: 'live', scalp: true };
  e.st.positions = [pos];
  e.st.coinBase = { 'KRW-XRP': { base: 100, at: Date.now() - 3600e3, alertAt: 0 } };
  e.st.orderIntents = [{ id: 'k1', at: Date.now() - 3600e3, side: 'ask', market: 'KRW-XRP', qty: 50, price: 992, posId: 'q9', reason: 'stop', coinBefore: 150, krwBefore: 100000 }];
  await e.settleIntents();
  assert.equal(pos.sellAgain.why, 'stop');
  api.onSell = async (m, v) => { api.bal.XRP -= +v; api.bal.KRW += +v * 990 * 0.9996; return { uuid: 'S' }; };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '50', funds: '49500' }], paid_fee: '19.8' });
  await e.close(pos, 'stop', 990);
  assert.deepEqual(api.calls.filter(c => c[0] === 'sell').map(c => c[2]), ['50'], '앱의 50개를 실제로 팖');
  assert.equal(e.st.positions.length, 0); assert.equal(api.bal.XRP, 0);
  const t = J.trades().at(-1);
  assert.equal(t.pid, 'q9'); assert.equal(t.why, 'stop'); assert.equal(t.pnl, Math.round(49500 - 19.8 - 50020));
});

test('💾 결과 모르는 절반 매도(회의 절반): 다시 팔 때도 절반만 · 이미 확인된 기록은 건너뜀', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 100, krw: 0 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  api.onSell = async () => { api.accFail = true; throw netErr(); }; // 빗썸에 안 닿음 + 잔고 확인도 실패
  const pos = { id: 'm1', market: 'KRW-XRP', name: 'XRP', qty: 100, entry: 1000, cost: 100040, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 5 * 60e3, mode: 'live', scalp: true };
  e.st.positions = [pos];
  await e.close(pos, 'meethalf', 1010, 0.5);
  assert.equal(e.st.orderIntents.length, 1); assert.equal(pos.sellAgain, undefined);
  api.accFail = false;
  await e.settleIntents();
  assert.deepEqual(pos.sellAgain, { why: 'meethalf', at: 0, frac: 0.5 });
  const sold = [];
  api.onSell = async (m, v) => { sold.push(+v); api.bal.XRP -= +v; api.bal.KRW += +v * 1010 * 0.9996; return { uuid: 'S' }; };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: String(sold.at(-1)), funds: String(sold.at(-1) * 1010) }], paid_fee: '0' });
  api.px = 1010; e.lastHealth = Date.now(); e.lastWarnCheck = Date.now(); e.lastBalCheck = Date.now();
  await e.tick();
  assert.deepEqual(sold, [50], '전부가 아니라 절반만');
  assert.equal(e.st.positions.length, 1); assert.equal(pos.qty, 50); assert.ok(pos.halfDone);
  // 다른 매도가 이미 확인해 지운 기록이면 settleIntents가 다시 팔기 표시를 하지 않음
  const { e: e2 } = await engine('live');
  const api2 = liveApi({ coin: 100, krw: 0 });
  e2.api = api2;
  const p2 = { ...pos, id: 'm2', qty: 100 }; delete p2.sellAgain; delete p2.halfDone;
  e2.st.positions = [p2];
  const rec = { id: 'a2', sess: 'x', at: Date.now(), side: 'ask', market: 'KRW-XRP', qty: 50, posId: 'm2', reason: 'meethalf', coinBefore: 100, krwBefore: 0 };
  e2.st.orderIntents = [rec];
  e2.broker = { leftover: () => [rec, { id: 'b2', side: 'bid', market: 'KRW-BTC' }], reconcileBuy: async () => null, drop: () => {} };
  e2.st.orderIntents = []; // 스냅샷 뒤 이미 확인돼 지워짐
  await e2.settleIntents();
  assert.equal(p2.sellAgain, undefined);
});

test('💾 결과 모르는 나머지 매수 뒤 같은 코인을 팔았으면: 판 만큼 매수 기록 기준을 옮겨 산 코인을 포지션으로 지킴', async () => {
  const { e, said } = await engine('live');
  Object.assign(e.cfg, { capitalKRW: 1e6, maxPositionPct: 30, limitBuy: false });
  e.st.day.startEquity = 1e6;
  const api = liveApi({ coin: 70, krw: 1e6 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const pos = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 70, entry: 1000, cost: 70028, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 10 * 60e3, mode: 'live', scalp: true, split: { rest: 30000, at: 0, stopPct: 0.7 } };
  e.st.positions = [pos];
  api.onMarket = async () => { api.bal.XRP += 30; api.bal.KRW -= 30012; api.accFail = true; throw netErr(); };
  await e.splitFill(pos, 1001);
  assert.equal(e.st.orderIntents.length, 1); assert.equal(e.st.orderIntents[0].coinBefore, 70);
  api.accFail = false;
  api.onSell = async (m, v) => { api.bal.XRP -= +v; api.bal.KRW += +v * 990 * 0.9996; return { uuid: 'S' }; };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '70', funds: String(70 * 990) }], paid_fee: '28' });
  await e.close(pos, 'stop', 990);
  assert.equal(e.st.orderIntents[0].coinBefore, 0, '판 70개만큼 기준을 옮김');
  await e.settleIntents();
  assert.equal(e.st.positions.length, 1);
  assert.equal(e.st.positions[0].qty, 30); assert.equal(e.st.positions[0].via, 'recon');
  assert.ok(!said.some(t => t.includes('사지지 않았습니다')));
});

test('🔧 주문 테스트: 매수 응답이 끊겨도 잔고로 산 양을 확인하고 그대로 팖 ("안 사짐"으로 끝내지 않음)', async () => {
  const { orderTest } = await import('../../app/js/broker.js');
  const api = liveApi({ coin: 0, krw: 1e6 });
  api.onMarket = async () => { api.bal.XRP += 6; api.bal.KRW -= 6002.4; throw netErr(); };
  api.onSell = async (m, v) => { api.bal.XRP -= +v; api.bal.KRW += +v * 999 * 0.9996; return { uuid: 'S' }; };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '6', funds: '5994' }], paid_fee: '2.4' });
  const r = await orderTest(api, { wait: async () => {} });
  assert.ok(r.buy.recon); assert.equal(r.buy.qty, 6); assert.ok(Math.abs(r.buy.avg - 1000) < 1e-6);
  assert.deepEqual(api.calls.filter(c => c[0] === 'sell').map(c => c[2]), ['6']);
  assert.equal(api.bal.XRP, 0);
  assert.equal(api.calls.filter(c => c[0] === 'market').length, 1, '다시 사지 않음');
});

test('💾 다시 켠 뒤 찾은 매수 기록: 그사이 값이 올라도 확인된 앱 체결량은 다 지킴 (지금 가격으로 깎지 않음)', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 49.98, krw: 950000 });
  api.px = 1200; // 하루 사이 +20%
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const at = Date.now() - 86400e3;
  e.st.orderIntents = [{ id: 'y1', at, side: 'bid', market: 'KRW-XRP', krw: 50000, price: 1000, name: 'XRP', stopPct: 0.7, targetPct: 1.2, coinBefore: 0, krwBefore: 1e6 }];
  api.waiting = [{ uuid: 'B1', side: 'bid', ord_type: 'price', price: '50000', executed_volume: '49.98', state: 'done', created_at: new Date(at + 1000).toISOString() }];
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '49.98', funds: '49980' }], paid_fee: '20' });
  await e.settleIntents();
  assert.equal(e.st.positions.length, 1); assert.ok(Math.abs(e.st.positions[0].qty - 49.98) < 1e-9, String(e.st.positions[0].qty));
});

test('💾 다른 주문·매도가 도는 중이면 남은 매수 기록은 다음에 확인 (잔고가 섞여 산 코인을 놓치지 않게)', async () => {
  const { e } = await engine('live');
  const api = liveApi({ coin: 30, krw: 1e6 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  e.st.orderIntents = [{ id: 'z1', at: Date.now() - 1000, side: 'bid', market: 'KRW-XRP', krw: 30000, price: 1000, name: 'XRP', stopPct: 0.7, targetPct: 1.2, coinBefore: 70, krwBefore: 1e6, sess: 'other' }];
  e.closing = new Set(['p1']); // 같은 코인을 파는 중
  await e.settleIntents();
  assert.equal(e.st.orderIntents.length, 1, '기록은 남김'); assert.equal(e.st.positions.length, 0);
  assert.ok(!api.calls.some(c => c[0] === 'accounts'), '섞인 잔고는 읽지도 않음');
});
