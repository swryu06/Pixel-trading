// 🧑‍💼🛡 v228.13 주문 방식 고르기: 코드 승우(매수 바로·지정가·나눠) · 지훈(손절 바로 · 익절 지정가 → 시장가)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Broker } from '../../app/js/broker.js';
import { pickBuy, pickSell, bookOf, tickFloor, urgentOf, EP, methods as EPM, exLoad } from '../../app/js/execpick.js';
import { bookPut, bookClear, bookNow } from '../../app/js/book.js';
import { limitSellFlow } from '../../app/js/exitx.js';

const cfg0 = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, approvalMaxMovePct: 0.7, depthCap: 'off' }; // 🌊 v228.46 일부러 얇은 호가로 주문 방식만 보는 시험 → 깊이 충격은 끔 (tests/app/risk24.test.mjs)
const U = (bid, ask, askSz = 1e6, bidSz = 1e6, n = 3) => Array.from({ length: n }, (_, i) => ({ bid_price: String(bid - i), ask_price: String(ask + i), bid_size: String(bidSz), ask_size: String(askSz) }));

// 가짜 빗썸: 지정가는 매도호가 이상이면 다 체결 · 아래면 bidFill 만큼(나머지 걸림) · 시장가는 매도호가에
function fakeEx({ units, bidFill = 0, askFill = 1, sellFill = 0, cancelOk = true, afterLimit = null, coin = 'XRP' } = {}) {
  const calls = [], O = new Map();
  let n = 0, book = units;
  const put = (o) => { O.set(o.uuid, o); return { uuid: o.uuid }; };
  const api = {
    calls, O,
    setBook: u => { book = u; },
    setCancel: v => { cancelOk = v; },
    orderbook: async m => { calls.push(['ob']); return [{ market: m, orderbook_units: book }]; },
    accounts: async () => [{ currency: 'KRW', balance: '1000000' }, { currency: coin, balance: '100' }],
    buyLimit: async (m, price, vol) => {
      calls.push(['buyLimit', +price, +vol]);
      const frac = +price >= +book[0].ask_price ? askFill : bidFill;
      const r = put({ uuid: `L${++n}`, side: 'bid', ord_type: 'limit', price: +price, volume: +vol, ex: +vol * frac, px: +price, state: frac >= 1 ? 'done' : 'wait' });
      if (afterLimit && +price < +book[0].ask_price) { book = afterLimit; afterLimit = null; }
      return r;
    },
    buyMarketKRW: async (m, krw) => { calls.push(['buyMarket', krw]); const a = +book[0].ask_price; return put({ uuid: `M${++n}`, side: 'bid', ord_type: 'price', price: krw, volume: 0, ex: krw / 1.0004 / a, px: a, state: 'done' }); },
    sellLimit: async (m, price, vol) => { calls.push(['sellLimit', +price, +vol]); return put({ uuid: `S${++n}`, side: 'ask', ord_type: 'limit', price: +price, volume: +vol, ex: +vol * sellFill, px: +price, state: sellFill >= 1 ? 'done' : 'wait' }); },
    sellMarket: async (m, vol) => { calls.push(['sellMarket', +vol]); const b = +book[0].bid_price; return put({ uuid: `X${++n}`, side: 'ask', ord_type: 'market', price: 0, volume: +vol, ex: +vol, px: b, state: 'done' }); },
    cancel: async u => { calls.push(['cancel', u]); const o = O.get(u); if (o && o.state === 'wait' && cancelOk) o.state = 'cancel'; },
    order: async u => { const o = O.get(u); return { uuid: u, side: o.side, state: o.state, ord_type: o.ord_type, price: String(o.price), volume: String(o.volume), executed_volume: String(o.ex), trades: o.ex > 0 ? [{ volume: String(o.ex), funds: String(o.ex * o.px) }] : [], paid_fee: String(o.ex * o.px * 0.0004) }; },
    orders: async ({ state }) => [...O.values()].filter(o => o.state === state).map(o => ({ uuid: o.uuid, side: o.side, ord_type: o.ord_type, price: String(o.price), volume: String(o.volume), executed_volume: String(o.ex), created_at: new Date().toISOString() })),
  };
  return api;
}
// 빠른 체결 조회 (실제 0.7·1.5초 기다림 없이 같은 규칙: 안 끝났으면 취소 → 다시 읽기)
function mkBroker(api, cfg = {}, { hooks = true } = {}) {
  const b = new Broker(api, { ...cfg0, ...cfg });
  b._waitFill = async function (uuid, tries = 12, ref = 0) {
    let o = await this.api.order(uuid);
    if (o.state !== 'done' && o.state !== 'cancel') { try { await this.api.cancel(uuid); } catch { /* */ } o = await this.api.order(uuid); }
    const vol = +o.executed_volume || 0, funds = (o.trades || []).reduce((s, t) => s + +t.funds, 0);
    return { vol, funds, fee: +o.paid_fee || 0, state: o.state, confirmed: o.state === 'done' || o.state === 'cancel' };
  };
  let clock = 0;
  b._sleep = async () => {}; b._now = () => (clock += 1000);
  const said = [];
  if (hooks) Object.assign(b, { pickBuy: (m, krw, px, plan, ob) => b.cfg.execPick === false ? null : pickBuy({ krw, ob, plan, held: !!plan.held, urgent: urgentOf(plan) }), pickSell: (pos, why, px) => b.cfg.execPick === false ? null : pickSell({ why, pos, px, cfg: b.cfg }), exSay: (w, t) => said.push(`${w}: ${t}`) });
  return { b, said };
}

test('승우 방식 고르기: 급함 → 바로 · 촘촘+넉넉 → 바로 · 넓음 → 지정가(한 칸 위·T 늘어남) · 1~3호가보다 큼 → 나눠 · 가진 코인 → 바로 · 데스크·증명 매수호가는 예전 길', () => {
  const deep = bookOf(U(1000, 1001)), wide = bookOf(U(1000, 1003)), wider = bookOf(U(1000, 1006)), one = bookOf(U(1000, 1002, 1e6, 1e6));
  assert.equal(pickBuy({ krw: 1e5, ob: deep, urgent: true }).sty, 'mkt');
  assert.equal(pickBuy({ krw: 1e5, ob: deep }).sty, 'mkt', '1칸 · 물량 넉넉');
  const l = pickBuy({ krw: 1e5, ob: wide });
  assert.equal(l.sty, 'lim'); assert.equal(l.px, 1001); assert.equal(l.inside, true); assert.equal(l.T, 30);
  const l2 = pickBuy({ krw: 1e5, ob: one }); assert.equal(l2.sty, 'lim'); assert.equal(l2.px, 1000, '2칸: 매수 1호가'); assert.equal(l2.T, 20);
  assert.equal(pickBuy({ krw: 1e5, ob: wider }).T, 60, '넓을수록 길게 (최대 60초)');
  const thin = bookOf(U(1000, 1003, 30)); // 1~3호가 약 9만 원
  const s = pickBuy({ krw: 3e5, ob: thin }); assert.equal(s.sty, 'split'); assert.ok(s.n >= 2 && s.n <= 3); assert.equal(s.first.sty, 'lim');
  assert.equal(pickBuy({ krw: 3e5, ob: thin, held: true }).sty, 'mkt', '가진 코인 더 사기는 손절이 밀려서 바로');
  assert.equal(pickBuy({ krw: 3e5, ob: thin, plan: { maker: { step: {} } } }).sty, 'desk');
  assert.equal(pickBuy({ krw: 3e5, ob: thin, plan: { maker: { T: 20 } } }).sty, 'maker');
  assert.equal(pickBuy({ krw: 1e5, ob: null }), null, '호가 모르면 예전 길');
  assert.equal(urgentOf({ via: 'fast' }), true); assert.equal(urgentOf({ via: 'meet' }), false); assert.equal(urgentOf({ urg: 1 }), true);
});

test('지훈 방식 고르기: 손절·급한 정리는 늘 바로 · 익절류는 수익일 때 지정가 · 손해 난 시간 손절은 바로 · 추적 익절은 본전 위만 짧게', () => {
  const pos = { entry: 1000, stop: 990, qty: 10 };
  for (const w of ['stop', 'bestop', 'warning', 'upwarning', 'cutoff', 'manual', 'autoend', 'srvoff', 'sos', 'scoutavoid', 'gone']) assert.equal(pickSell({ why: w, pos, px: 1050, cfg: cfg0 }).sty, 'mkt', w);
  for (const w of ['target', 'partial', 'scalptime', 'meethalf', 'meetsell', 'time', 'scalpmax', 'stale']) assert.equal(pickSell({ why: w, pos, px: 1010, cfg: cfg0 }).sty, 'lim', w);
  for (const w of ['time', 'scalpmax', 'stale', 'meetsell']) assert.equal(pickSell({ why: w, pos, px: 999, cfg: cfg0 }).sty, 'mkt', `${w} 손해면 바로`);
  const t = pickSell({ why: 'trailstop', pos: { entry: 1000, stop: 1020 }, px: 1020, cfg: cfg0 });
  assert.equal(t.sty, 'lim'); assert.equal(t.T, EP.trailT); assert.ok(t.cut >= 1000 * 1.0018 && t.cut < 1020);
  assert.equal(pickSell({ why: 'trailstop', pos: { entry: 1000, stop: 999 }, px: 999, cfg: cfg0 }).sty, 'mkt', '본전 밑 추적은 바로');
  assert.equal(pickSell({ why: 'target', pos, px: 1010, cfg: cfg0 }).T, 20);
});

test('호가 단위·최소 주문: 한 칸 위 값은 단위에 맞춤 · 5천 원 밑이면 지정가 안 걸고 시장가', async () => {
  const b = bookOf(U(0.5, 0.5007)); const p = pickBuy({ krw: 1e5, ob: b });
  assert.equal(p.px, 0.5001); assert.equal(tickFloor(1234.7), 1234); assert.equal(tickFloor(0.123456), 0.1234);
  const api = fakeEx({ units: U(1000, 1003) });
  const { b: br } = mkBroker(api);
  const f = await br.buy({}, 'KRW-XRP', 5001, 1003, { name: 'XRP' });
  assert.ok(f.qty > 0); assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 0); assert.equal(api.calls.filter(c => c[0] === 'buyMarket').length, 1);
});

test('지정가 기다리기: 일부만 사짐 → 취소 확인 → 남은 돈은 시장가 쪽으로 · 체결량·평균·수수료 합침 · 승우 말', async () => {
  const api = fakeEx({ units: U(1000, 1003), bidFill: 0.4 });
  const { b, said } = mkBroker(api);
  const krw = 100000;
  const f = await b.buy({}, 'KRW-XRP', krw, 1003, { name: 'XRP', via: 'meet' });
  const bl = api.calls.filter(c => c[0] === 'buyLimit');
  assert.equal(bl[0][1], 1001, '한 칸 위 지정가'); assert.ok(api.calls.some(c => c[0] === 'cancel' && c[1] === 'L1'));
  assert.equal(bl[1][1], 1003, '남은 돈: 매도호가 지정가(바로 체결)');
  const v1 = bl[0][2] * 0.4, v2 = bl[1][2];
  assert.ok(Math.abs(f.qty - (v1 + v2)) < 1e-9); assert.ok(Math.abs(f.avg - (v1 * 1001 + v2 * 1003) / (v1 + v2)) < 1e-6);
  assert.ok(f.cost <= krw + 1 && f.fee > 0); assert.equal(f.ex.sty, 'lim'); assert.ok(f.ex.share > 0.3 && f.ex.share < 0.5); assert.equal(f.mk, undefined, 'v173 증명 기록(mk)과 안 섞임');
  assert.ok(said.some(s => s.startsWith('ACE: 🧑‍💼 승우: XRP 호가 벌어짐 → 매수 1호가에 지정가')), said.join('\n'));
  assert.ok(exLoad().s['buy:lim']?.n >= 1, '방식별 기록');
});

test('지정가 안 사짐 + 값이 +0.3% 넘게 달아남 → 남은 돈 안 삼 (산 게 없으면 안 산 것) · 조금 사졌으면 산 만큼만', async () => {
  let api = fakeEx({ units: U(1000, 1003), bidFill: 0, afterLimit: U(1007, 1010) });
  let m = mkBroker(api);
  await assert.rejects(m.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP' }), e => e.nofill === true);
  assert.equal(api.calls.filter(c => c[0] === 'buyMarket').length, 0); assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 1);
  assert.ok(m.said.some(s => s.includes('올라 안 삼')), m.said.join('\n'));
  api = fakeEx({ units: U(1000, 1003), bidFill: 0.5, afterLimit: U(1007, 1010) });
  m = mkBroker(api);
  const f = await m.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP' });
  assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 1); assert.equal(api.calls.filter(c => c[0] === 'buyMarket').length, 0);
  assert.ok(f.ex.moved > 0.3); assert.equal(f.ex.share, 1); assert.ok(m.said.some(s => s.includes('남은 돈은 안 삼')));
  // 내려가면 마저 삼 (오른 쪽만 막음)
  api = fakeEx({ units: U(1000, 1003), bidFill: 0.5, afterLimit: U(990, 993) });
  m = mkBroker(api);
  await m.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP' });
  assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 2);
});

test('급한 매수·가진 코인 더 사기 → 바로 시장가 (지정가 안 기다림)', async () => {
  for (const plan of [{ via: 'fast' }, { held: 1, posId: 'p1' }]) {
    const api = fakeEx({ units: U(1000, 1003) });
    const { b, said } = mkBroker(api);
    const f = await b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP', ...plan });
    assert.deepEqual(api.calls.filter(c => c[0] !== 'ob').map(c => c[0]), ['buyMarket']); assert.equal(f.ex.sty, 'mkt');
    assert.ok(said.some(s => s.includes('→ 바로 사기')));
  }
  const s = mkBroker(fakeEx({ units: U(1000, 1003) }));
  await s.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP', via: 'fast' });
  assert.ok(s.said.some(x => x === 'ACE: 🧑‍💼 승우: XRP 돌파 급함 → 바로 사기'));
});

test('나눠 사기: 조각마다 같은 규칙 · 앱이 다시 켜져도 모든 조각을 찾게 시간 창(mkT) 넓힘 · 달아나면 멈춤', async () => {
  const api = fakeEx({ units: U(1000, 1003, 30), bidFill: 1 });
  const { b, said } = mkBroker(api);
  const its = []; const d0 = b._done.bind(b); b._done = (st, it) => { its.push({ ...it }); d0(st, it); };
  const f = await b.buy({}, 'KRW-XRP', 300000, 1003, { name: 'XRP' });
  assert.equal(f.ex.sty, 'split'); assert.ok(f.ex.n >= 2);
  const bl = api.calls.filter(c => c[0] === 'buyLimit'); assert.equal(bl.length, f.ex.n);
  assert.ok(f.cost <= 300000 + 1 && f.cost > 290000);
  assert.ok(its[0].maker === 1 && its[0].mkT >= f.ex.n * EP.splitT, `mkT ${its[0].mkT}`);
  assert.ok(its[0].lims.every(l => l.price === 1001) && its[0].lims.length >= 1, '건 지정가 기록 (같은 값·양 조각은 한 줄로 모두 맞음)');
  assert.ok(said.some(s => s.includes('번 나눠 사기')));
  // 두 번째 조각 전에 +0.3% 넘게 오르면 멈춤 (산 만큼만)
  const api2 = fakeEx({ units: U(1000, 1003, 30), bidFill: 1 });
  const m2 = mkBroker(api2);
  const bl0 = api2.buyLimit; api2.buyLimit = async (...a) => { const r = await bl0(...a); api2.setBook(U(1010, 1013, 30)); return r; };
  const f2 = await m2.b.buy({}, 'KRW-XRP', 300000, 1003, { name: 'XRP' });
  assert.equal(api2.calls.filter(c => c[0] === 'buyLimit').length, 1); assert.ok(f2.ex.moved > 0.3); assert.ok(f2.cost < 200000);
});

test('걸린 지정가 취소가 확인 안 되면: 결과 모름 → 기록(lims·maker) 남김 · 다시 맞출 때 그 주문을 취소', { timeout: 60000 }, async () => {
  const api = fakeEx({ units: U(1000, 1003), bidFill: 0, cancelOk: false });
  const { b } = mkBroker(api);
  const st = {};
  await assert.rejects(b.buy(st, 'KRW-XRP', 100000, 1003, { name: 'XRP' }), /결과를 아직 몰라요/);
  const it = st.orderIntents?.[0];
  assert.ok(it && it.maker === 1 && it.lims.some(l => l.price === 1001), JSON.stringify(it));
  assert.equal(api.O.get('L1').state, 'wait');
  api.setCancel(true);
  await b.reconcileBuy(it, 1003);
  assert.equal(api.O.get('L1').state, 'cancel', '고아 주문 취소');
});

test('지훈 손절 → 지정가 없이 바로 시장가 · 익절 → 지정가 20초 → 남은 양 시장가 · 기다리는 사이 손절선 근처 → 바로 시장가', async () => {
  bookClear();
  // 손절
  let api = fakeEx({ units: U(1000, 1003) });
  let m = mkBroker(api);
  const pos = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 50, entry: 980, stop: 1000, mode: 'live' };
  let f = await m.b.sell({}, pos, 1000, 'stop', { pxNow: () => 1000 });
  assert.equal(api.calls.filter(c => c[0] === 'sellLimit').length, 0); assert.equal(api.calls.filter(c => c[0] === 'sellMarket').length, 1);
  assert.equal(f.qty, 50); assert.ok(m.said.includes('WATCH: 🛡 지훈: XRP 손절 → 바로 팔기'), m.said.join('\n'));
  // 익절: 40% 지정가 → 20초 → 취소 → 30개 시장가
  api = fakeEx({ units: U(1000, 1003), sellFill: 0.4 });
  m = mkBroker(api);
  f = await m.b.sell({}, { ...pos, stop: 950, entry: 950 }, 1001, 'target', { pxNow: () => 1001 });
  const sl = api.calls.filter(c => c[0] === 'sellLimit'); assert.equal(sl.length, 1); assert.equal(sl[0][1], 1002, '매도 1호가 −1칸');
  assert.equal(api.calls.filter(c => c[0] === 'sellMarket')[0][1], 30);
  assert.equal(f.qty, 50); assert.ok(Math.abs(f.avg - (20 * 1002 + 30 * 1000) / 50) < 1e-9); assert.equal(f.ex.sty, 'lim'); assert.equal(f.ls.fill, 1);
  assert.ok(m.said.includes('WATCH: 🛡 지훈: XRP 익절 → 지정가로 팔기 (20초 뒤 시장가)'), m.said.join('\n'));
  // 기다리는 사이 손절선 +0.2% 안으로 → 바로 시장가
  api = fakeEx({ units: U(1000, 1003), sellFill: 0 });
  m = mkBroker(api);
  let p = 1001; const px = () => { const v = p; p = 960; return v; };
  f = await m.b.sell({}, { ...pos, stop: 959, entry: 900 }, 1001, 'target', { pxNow: px });
  assert.equal(f.ls.cut, 'stop'); assert.equal(api.calls.filter(c => c[0] === 'sellMarket')[0][1], 50);
});

test('limitSellFlow: waitMs 로 기다리는 시간 · cutPx 로 바로 시장가 값 (추적 익절: 손절선 아래 본전 위 선)', async () => {
  const mk = () => { const log = []; return { log, api: { sellLimit: async () => ({ uuid: 'L1' }), order: async u => (u === 'M1' ? { state: 'done', executed_volume: '10', trades: [{ funds: '9990' }] } : log.some(x => x === 'cancel') ? { state: 'cancel', executed_volume: '0' } : { state: 'wait', executed_volume: '0' }), cancel: async () => { log.push('cancel'); }, sellMarket: async () => ({ uuid: 'M1' }) } }; };
  let n = 0, clock = 0; const now = () => (clock += 1000);
  let m = mk();
  await limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 900 }, { sleep: async () => { n++; }, now, pxNow: () => 1000, waitMs: 20e3 });
  assert.ok(n >= 18 && n <= 22, `20초 ${n}`);
  clock = 0; m = mk();
  const r = await limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 900 }, { sleep: async () => {}, now, pxNow: () => 1000, waitMs: 10e3, cutPx: 1000 });
  assert.equal(r.lim.cut, 'stop');
  clock = 0; m = mk(); n = 0;
  const r2 = await limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 1001 }, { sleep: async () => { n++; }, now, pxNow: () => 1000, waitMs: 10e3, cutPx: 995 });
  assert.equal(r2.lim.cut, '', '추적 익절: 손절선 밑이어도 cut 위면 10초 기다림'); assert.ok(n >= 9 && n <= 11, `${n}`);
});

test('모의: 실시간 호가·시세가 신선하면 같은 방식으로 흉내 (지정가 값 위 체결 2번 → 그 값 · 손절선 근처 → 바로) · 아니면 예전 바로 체결', async () => {
  bookClear();
  const at = Date.now();
  let px = 1003;
  const e = { cfg: { feePct: 0.04, slippagePct: 0.05, execPick: true }, prices: { 'KRW-XRP': 1003 }, pxFresh: () => px, _epSleep: async () => {}, ...EPM };
  bookPut('KRW-XRP', U(1000, 1003), at);
  let g = await e.epPaperSell({ market: 'KRW-XRP', stop: 950 }, { sty: 'lim', T: 20 });
  assert.equal(g.px, 1002); assert.equal(g.lq, 1);
  px = 951; g = await e.epPaperSell({ market: 'KRW-XRP', stop: 950 }, { sty: 'lim', T: 20 });
  assert.equal(g.cut, 'stop');
  px = 999; g = await e.epPaperBuy('KRW-XRP', 1e5, pickBuy({ krw: 1e5, ob: bookOf(U(1000, 1003)) }));
  assert.equal(g.px, 1001, '지정가(한 칸 위) 아래 체결 2번 → 그 값');
  px = 1010; g = await e.epPaperBuy('KRW-XRP', 1e5, pickBuy({ krw: 1e5, ob: bookOf(U(1000, 1003)) }));
  assert.ok(g.miss && g.run, '달아나면 안 삼');
  bookClear();
  assert.equal(await e.epPaperBuy('KRW-XRP', 1e5, { sty: 'lim', T: 20, px: 1001, ask: 1003 }), null, '호가 낡음 → 예전 길');
  // 브로커 모의: 호가 없으면 예전 바로 체결 (말 없음)
  const { b, said } = mkBroker(fakeEx({ units: U(1000, 1003) }), { mode: 'dry' });
  b.paperBuy = (m, k, pk) => e.epPaperBuy(m, k, pk);
  const f = await b.buy({ cash: 1e6 }, 'KRW-XRP', 1e5, 1003, { name: 'XRP' });
  assert.ok(Math.abs(f.avg - 1003 * 1.0005) < 1e-9); assert.equal(said.length, 0);
});

test('⚙ 주문 방식 고르기 끔 = 예전 길과 같은 주문 순서', async () => {
  const run = async (opt) => { const api = fakeEx({ units: U(1000, 1003), bidFill: 0.4 }); const { b, said } = mkBroker(api, opt.cfg, { hooks: opt.hooks }); await b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP' }); await b.sell({}, { id: 'p', market: 'KRW-XRP', name: 'XRP', qty: 50, entry: 950, stop: 940, mode: 'live' }, 1001, 'target', { pxNow: () => 1001 }); return { calls: api.calls.filter(c => c[0] !== 'ob'), said }; };
  const old = await run({ hooks: false }), off = await run({ hooks: true, cfg: { execPick: false } }), on = await run({ hooks: true });
  assert.deepEqual(off.calls, old.calls); assert.equal(off.said.length, 0);
  assert.deepEqual(old.calls.map(c => c[0]), ['buyLimit', 'sellMarket'], '예전: 매도호가 지정가 · 시장가 매도 (💸 증명 전)');
  assert.notDeepEqual(on.calls, old.calls);
});

test('엔진 연결: 브로커에 고리 · 끄면 고르지 않음 · 가진 코인(posId 보유)은 바로', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  assert.equal(typeof e.broker.pickBuy, 'function'); assert.equal(typeof e.broker.pickSell, 'function');
  e.st.positions = [{ id: 'h1', market: 'KRW-XRP', qty: 1 }];
  assert.equal(e.epBuy('KRW-XRP', 1e5, 1003, { posId: 'h1' }, bookOf(U(1000, 1003))).sty, 'mkt');
  assert.equal(e.epBuy('KRW-XRP', 1e5, 1003, { posId: 'new' }, bookOf(U(1000, 1003))).sty, 'lim');
  e.broker.exSay('WATCH', '🛡 지훈: 손절 → 바로 팔기'); assert.ok(said.includes('WATCH: 🛡 지훈: 손절 → 바로 팔기'));
  e.cfg.execPick = false;
  assert.equal(e.epBuy('KRW-XRP', 1e5, 1003, {}, bookOf(U(1000, 1003))), null); assert.equal(e.epSell({ entry: 1 }, 'target', 2), null);
});

test('검사: 지정가 매도가 걸린 사이 앱이 꺼져도 기록(ls)이 남아 다시 켜진 뒤 그 주문을 찾아 취소 · 잠긴 코인을 판 것으로 안 봄', async () => {
  bookClear();
  const api = fakeEx({ units: U(1000, 1003), sellFill: 0 });
  const { b } = mkBroker(api);
  const st = {};
  let seen = null;
  const sl0 = api.sellLimit;
  api.sellLimit = async (...a) => { seen = JSON.parse(JSON.stringify(b._st(st).orderIntents || [])); return sl0(...a); };
  b.api = api;
  await b.sell(st, { id: 'p9', market: 'KRW-XRP', name: 'XRP', qty: 50, entry: 950, stop: 950, mode: 'live' }, 1001, 'target', { pxNow: () => 1001 });
  assert.ok(seen && seen.length === 1 && seen[0].ls === '?', JSON.stringify(seen));
  // 손절은 지정가 기록 없이 바로
  const api2 = fakeEx({ units: U(1000, 1003) }); const m2 = mkBroker(api2); const st2 = {};
  await m2.b.sell(st2, { id: 'p8', market: 'KRW-XRP', name: 'XRP', qty: 50, entry: 980, stop: 1000, mode: 'live' }, 1000, 'stop', { pxNow: () => 1000 });
  assert.equal(api2.calls.filter(c => c[0] === 'sellLimit').length, 0);
});

test('검사: 추적 익절인데 값이 이미 비상선·본전 가까이면 바로 시장가', () => {
  // 본전 ≈ 1000 × (1+0.08% + 슬리피지) · 손절선 1003 → 선 −0.15% = 1001.5 · 값 1001.6 은 거의 그 선 → 바로
  assert.equal(pickSell({ why: 'trailstop', pos: { entry: 1000, stop: 1003 }, px: 1001.6, cfg: cfg0 }).sty, 'mkt');
  assert.equal(pickSell({ why: 'trailstop', pos: { entry: 1000, stop: 1020 }, px: 1020, cfg: cfg0 }).sty, 'lim');
});

test('검사: 지정가 기다린 뒤 호가를 못 읽으면 남은 돈 안 삼 (달아났는지 모름) · 하나도 안 샀으면 안 산 것', async () => {
  for (const [bidFill, buys] of [[0, 0], [0.5, 0]]) {
    const api = fakeEx({ units: U(1000, 1003), bidFill });
    const ob0 = api.orderbook; let n = 0;
    api.orderbook = async m => { if (++n >= 3) throw new Error('호가 끊김'); return ob0(m); };
    const m = mkBroker(api);
    if (!bidFill) await assert.rejects(m.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP' }), e => e.nofill === true);
    else { const f = await m.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP' }); assert.ok(f.qty > 0 && f.cost < 60000, JSON.stringify(f)); }
    assert.equal(api.calls.filter(c => c[0] === 'buyMarket').length, buys);
    assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 1);
  }
});

// 🐞 v228.16 ⚙ '지정가 먼저 매수/매도' 끔이면 주문 방식 고르기(켬)여도 지정가·나눠 사기 안 씀 (대표님 설정이 이김 · 바로 시장가)
test('limitBuy 끔 → 넓은 호가·큰 돈이어도 바로 시장가 · limitSell off → 익절도 바로 시장가 (실전·모의)', async () => {
  bookClear();
  let api = fakeEx({ units: U(1000, 1003), bidFill: 0.4 });
  let m = mkBroker(api, { limitBuy: false });
  let f = await m.b.buy({}, 'KRW-XRP', 100000, 1003, { name: 'XRP', via: 'meet' });
  assert.ok(f.qty > 0); assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 0, '지정가 없음'); assert.equal(api.calls.filter(c => c[0] === 'buyMarket').length, 1);
  api = fakeEx({ units: U(1000, 1001, 10, 10) }); m = mkBroker(api, { limitBuy: false }); // 얇은 1호가 (나눠 사기·얇음 지정가 자리)
  f = await m.b.buy({}, 'KRW-XRP', 100000, 1001, { name: 'XRP', via: 'meet' });
  assert.equal(api.calls.filter(c => c[0] === 'buyLimit').length, 0); assert.equal(api.calls.filter(c => c[0] === 'buyMarket').length, 1);
  api = fakeEx({ units: U(1000, 1003), sellFill: 0.4 }); m = mkBroker(api, { limitSell: 'off' });
  const pos = { id: 'p9', market: 'KRW-XRP', name: 'XRP', qty: 50, entry: 950, stop: 950, mode: 'live' };
  f = await m.b.sell({}, pos, 1001, 'target', { pxNow: () => 1001 });
  assert.equal(api.calls.filter(c => c[0] === 'sellLimit').length, 0); assert.equal(api.calls.filter(c => c[0] === 'sellMarket').length, 1); assert.equal(f.qty, 50);
  assert.ok(m.said.includes('WATCH: 🛡 지훈: XRP 익절 → 바로 팔기'), m.said.join('\n'));
  // 모의: paperBuy·paperSell 을 안 부름 (바로 체결)
  const b = new Broker(null, { ...cfg0, mode: 'dry', limitBuy: false, limitSell: 'off' }); let pb = 0, ps = 0;
  Object.assign(b, { pickBuy: () => ({ sty: 'lim', T: 20, ask: 1003, bid: 1000, why: '' }), pickSell: () => ({ sty: 'lim', T: 20 }), paperBuy: async () => { pb++; return { px: 1000 }; }, paperSell: async () => { ps++; return { px: 1002 }; } });
  bookPut('KRW-XRP', U(1000, 1003)); assert.ok(bookNow('KRW-XRP'), '신선한 호가 (모의 방식 길)');
  const st = { cash: 1e6 };
  f = await b.buy(st, 'KRW-XRP', 10000, 1003, { name: 'XRP' }); assert.equal(pb, 0); assert.ok(f.qty > 0);
  f = await b.sell(st, { ...pos, mode: 'dry' }, 1001, 'target'); assert.equal(ps, 0); assert.equal(f.qty, 50);
  bookClear();
});
