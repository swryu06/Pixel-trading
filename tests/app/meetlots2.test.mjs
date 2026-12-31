// 🤝 v228.32 검사 고침: 같은 코인 두 몫 매도의 안전
//  1 두 몫 같이 판 주문의 결과를 모르면 → 두 몫 다 '다시 팔기' · 다시 볼 때도 두 몫 같이 맞춤 (한 몫이 유령으로 남지 않게) · 걸린 지정가면 한 몫만 혼자 안 팖
//  2 두 몫 매도 주문이 같은 코인에 한꺼번에 두 개 나가지 않음 (손절도 다른 몫 매도가 끝나길 기다림)
//  3 서버 끄기: 다른 몫이 파는 중이면 '잠시 뒤' (바꿔치기한 broker.sell 이 기다리는 사이 풀리지 않게)
//  4 회의 몫은 혼자 팔 수 있는 6,000원 이상만 · 5 차트는 두 몫 선을 다 그림
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const { Broker } = await import('../../app/js/broker.js');
const L = await import('../../app/js/lots.js');
const J = await import('../../app/js/journal.js');
const SH = await import('../../app/js/srvhost.js');
const { lotLines } = await import('../../app/js/chart.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const M = 'KRW-XRP';
const lot = o => ({ id: 'c' + Math.random().toString(36).slice(2, 8), market: M, name: '리플', qty: 30, entry: 1000, cost: 30000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 5 * 60e3, mode: 'live', scalp: true, auto: true, via: 'desk', dk: { s: 1 }, ...o });
function engine(o = {}) {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6, maxPositionPct: 10, execPick: false, limitSell: 'off', ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.equity = () => 1e6;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.sspPlanBuy = () => null; e.makerPre = () => null; e.cashFit = async () => '';
  return { e, said };
}
// 실전 Broker + 가짜 빗썸 (잔고·주문)
function liveTwo({ codeQty = 5.5, meetQty = 70 } = {}) {
  const { e, said } = engine();
  const ex = { coin: codeQty + meetQty, lock: 0, krw: 1e6, accFail: false, sells: [], orders: {} };
  const api = {
    accounts: async () => { if (ex.accFail) throw new Error('잔고 못 읽음'); return [{ currency: 'KRW', balance: String(ex.krw) }, { currency: 'XRP', balance: String(ex.coin), locked: String(ex.lock) }]; },
    sellMarket: async (m, v) => { if (ex.failAfter) { ex.accFail = true; ex.failAfter = false; } const q = +v; ex.sells.push(q); ex.coin -= q; ex.krw += q * 1000 * 0.9996; const u = 'S' + ex.sells.length; ex.orders[u] = { uuid: u, state: 'done', side: 'ask', volume: String(q), executed_volume: String(q), trades: [{ volume: String(q), funds: String(q * 1000) }], paid_fee: String(q * 1000 * 0.0004) }; return { uuid: u }; },
    order: async u => ex.orders[u] || { uuid: u, state: 'wait', executed_volume: '0', trades: [] },
    orders: async () => [],
    cancel: async () => {},
    orderbook: async () => [],
    ticker: e.api.ticker,
  };
  e.api = { ...e.api, ...api };
  const br = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  br._waitFill = async u => { const o = ex.orders[u]; return { vol: +o.executed_volume, funds: +o.executed_volume * 1000, fee: +o.paid_fee, state: o.state, confirmed: true }; };
  e.broker = br;
  const c = lot({ id: 'code1', qty: codeQty, cost: codeQty * 1000 }), m = lot({ id: 'meet1', via: 'meet', dk: undefined, qty: meetQty, cost: meetQty * 1000, stop: 985, initStop: 985 });
  e.st.positions = [c, m];
  return { e, said, ex, br, c, m };
}
const unkOnce = br => { const w0 = br._waitFill; br._waitFill = async () => { br._waitFill = w0; throw Object.assign(new Error('응답 끊김'), { unknown: true }); }; };

// ── 1 ─────────────────────────────────────────────────────────────────────
test('1A 두 몫 같이 판 주문의 결과를 모르면 두 몫 다 다시 팔기 · 다른 몫의 제 매도가 와도 두 몫 같이 맞춤 (주문 다시 안 냄 · 유령 없음)', async () => {
  const { e, ex, br, c, m, said } = liveTwo();
  unkOnce(br); ex.failAfter = true; // 주문은 빗썸에서 체결됐는데 결과 확인·잔고 읽기가 실패
  await e.close(m, 'stop', 1000);
  assert.deepEqual(ex.sells, [75.5], '한 주문으로 75.5 ' + said.join('\n'));
  assert.equal(ex.coin, 0);
  assert.equal(e.st.positions.length, 2, '결과를 모름 → 장부 그대로');
  assert.equal(m.sellAgain?.why, 'stop'); assert.equal(c.sellAgain?.why, 'lotmerge', '다른 몫도 다시 팔기');
  const rec = e.st.orderIntents.find(x => x.side === 'ask');
  assert.deepEqual(rec.lots, ['meet1', 'code1'], '기록에 두 몫 id'); assert.equal(rec.posId, 'meet1'); assert.equal(rec.qty, 75.5);
  ex.accFail = false;
  const n0 = J.trades().length;
  delete c.sellAgain; await e.close(c, 'scalpmax', 1000); // 코드 몫이 제 규칙(30분)으로 먼저
  assert.deepEqual(ex.sells, [75.5], '다시 팔지 않음 (잔고로 판 것 확인)');
  assert.equal(e.st.positions.length, 0, '두 몫 다 장부에서 빠짐 (유령 없음)');
  assert.equal(e.st.orderIntents.length, 0);
  const ts = J.trades().slice(n0);
  assert.equal(ts.length, 2);
  const tc = ts.find(t => t.pid === 'code1'), tm = ts.find(t => t.pid === 'meet1');
  assert.equal(tm.why, 'stop', '맨 앞 몫은 원래 이유'); assert.equal(tc.why, 'lotmerge', '다른 몫은 같이 정리 (원래 이유를 빌리지 않음)');
  assert.equal(tc.via, 'desk'); assert.equal(tm.via, 'meet');
  assert.ok(Math.abs(tc.exit - 1000) < 1 && Math.abs(tm.exit - 1000) < 1, `${tc.exit} ${tm.exit}`);
});

test('1A 앱이 다시 켜진 뒤(settleIntents)도 두 몫 같이 맞춤 · 맨 앞 몫이 장부에 없으면 남은 몫으로 옮김', async () => {
  const { e, ex, br, c, m } = liveTwo();
  unkOnce(br); ex.failAfter = true;
  await e.close(m, 'stop', 1000);
  ex.accFail = false; delete c.sellAgain; delete m.sellAgain;
  await e.settleIntents();
  assert.equal(m.sellAgain?.why, 'stop', '맨 앞 몫에 다시 팔기');
  await e.sellAgainGo(m, 1000, Date.now() + 60e3);
  assert.deepEqual(ex.sells, [75.5]); assert.equal(e.st.positions.length, 0);
  // 맨 앞 몫이 장부에서 빠진 기록: 지우지 않고 남은 몫으로
  const b = liveTwo(); b.e.st.positions = [b.c];
  b.e.st.orderIntents = [{ id: 'r1', side: 'ask', market: M, qty: 75.5, posId: 'meet1', lots: ['meet1', 'code1'], reason: 'stop', coinBefore: 75.5, krwBefore: 1e6, at: Date.now() }];
  await b.e.settleIntents();
  assert.equal(b.e.st.orderIntents.length, 1, '기록을 지우지 않음'); assert.equal(b.e.st.orderIntents[0].posId, 'code1'); assert.equal(b.c.sellAgain?.why, 'stop');
});

test('1B 걸린 지정가(ls)가 두 몫 것이면 다른 몫은 혼자 팔지 않음 (잠긴 코인을 "이미 없음"으로 지우지 않음) · 취소가 확인되면 두 몫 같이', async () => {
  const { e, ex, c, m } = liveTwo();
  ex.coin = 0; ex.lock = 75.5;
  e.st.orderIntents = [{ id: 'r2', side: 'ask', market: M, qty: 75.5, posId: 'meet1', lots: ['meet1', 'code1'], reason: 'target', ls: 'L9', coinBefore: 75.5, krwBefore: 1e6, at: Date.now() }];
  ex.orders.L9 = { uuid: 'L9', state: 'wait', executed_volume: '0', trades: [] };
  await e.close(c, 'scalpmax', 1000); // 예전: 코드 몫 혼자 → 쓸 수 있는 잔고 0 → '이미 계좌에 없음' 으로 지움
  assert.deepEqual(ex.sells, []); assert.equal(e.st.positions.length, 2, '두 몫 다 장부에 그대로');
  assert.ok(c.sellAgain && m.sellAgain, '두 몫 다 다시 팔기');
  // 지정가가 취소됨 (안 팔림) → 두 몫 같이 한 주문
  ex.orders.L9.state = 'cancel'; ex.coin = 75.5; ex.lock = 0;
  delete c.sellAgain; await e.close(c, 'scalpmax', 1000);
  assert.deepEqual(ex.sells, [75.5], '한 주문으로 두 몫'); assert.equal(e.st.positions.length, 0);
});

test('1 🤝 v228.225 다른 몫들의 기록에 이 몫이 없으면 이 몫은 바로 팖 (손절이 안 밀림) · 같이 판 주문 실패는 두 몫 다 다시 팔기', async () => {
  const { e, c, m } = liveTwo({ codeQty: 30 });
  e.st.orderIntents = [{ id: 'r3', side: 'ask', market: M, qty: 70, posId: 'meet1', lots: ['meet1', 'zzz'], reason: 'stop', coinBefore: 100, krwBefore: 1e6, at: Date.now() }];
  const s0 = e.broker.sell; let n = 0; e.broker.sell = async (...a) => { n++; return s0.apply(e.broker, a); };
  await e.close(c, 'stop', 1000);
  assert.equal(n, 1, '제 양만 바로 팖'); assert.deepEqual(e.st.positions.map(p => p.id), ['meet1']);
  const src = read('app/js/lots.js');
  assert.match(src, /for \(const p of all\) \{ p\.sellAgain = \{ why: p === pos \? why : sibWhy\(why\), at: t \}; fa\[p\.id\] = t; \}/);
  assert.match(read('app/js/broker.js'), /\.\.\.\(Array\.isArray\(pos\.lots\) && pos\.lots\.length > 1 \? \{ lots: pos\.lots\.map\(String\) \} : \{\}\)/);
});

// ── 2 ─────────────────────────────────────────────────────────────────────
test('2 두 몫이 각자 팔 때도 같은 코인 매도 주문은 한 번에 하나 (손절은 다른 몫 매도가 끝나길 기다림)', async () => {
  const { e } = engine();
  const c = lot({ id: 'code1', qty: 30, cost: 30000 }), m = lot({ id: 'meet1', via: 'meet', dk: undefined, qty: 70, cost: 70000 });
  e.st.positions = [c, m];
  let fly = 0, max = 0; const sells = [];
  e.broker = { leftover: () => e.st.orderIntents, sell: async (st, p, pr, why) => { fly++; max = Math.max(max, fly); sells.push([p.id, p.qty, why]); await new Promise(r => setTimeout(r, 60)); fly--; return { proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }; } };
  await Promise.all([e.close(c, 'scalpmax', 1000), e.close(m, 'stop', 1000)]);
  assert.equal(max, 1, '한꺼번에 두 주문 안 냄');
  assert.deepEqual(sells, [['code1', 30, 'scalpmax'], ['meet1', 70, 'stop']], '몫마다 제 양 · 제 이유');
  assert.equal(e.st.positions.length, 0);
  // 기다림이 30초를 넘으면 10초 뒤 다시 (같은 이유 · 절반이면 비율도)
  const src = read('app/js/lots.js');
  assert.ok(src.indexOf('① 다른 몫이 파는 중이면') < src.indexOf('몫마다 따로 (이 몫 양만)'), '기다림이 몫마다 매도보다 먼저');
});

// ── 3 ─────────────────────────────────────────────────────────────────────
test('3 서버 끄기(offSell): 같은 코인 다른 몫이 파는 중이면 팔지 않고 잠시 뒤 (broker.sell 바꿔치기도 안 함)', async () => {
  const { e } = engine({ cfg: { mode: 'dry' } });
  const c = lot({ id: 'code1', mode: 'dry' }), m = lot({ id: 'meet1', via: 'meet', mode: 'dry' });
  e.st.positions = [c, m]; e.prices[M] = 1000;
  let n = 0; const sell = async (st, p) => { n++; return { proceeds: p.qty * 1000, avg: 1000, fee: 0, qty: p.qty }; };
  e.broker = { leftover: () => [], sell };
  (e.closing ||= new Set()).add('meet1');
  const r = await SH.offSell(e, { id: 'code1' });
  assert.equal(r.ok, false); assert.match(r.msg, /파는 중/);
  assert.equal(n, 0); assert.equal(e.broker.sell, sell, 'broker.sell 그대로'); assert.equal(e.st.positions.length, 2);
  e.closing.delete('meet1');
  const r2 = await SH.offSell(e, { id: 'code1' });
  assert.equal(r2.ok, true, JSON.stringify(r2)); assert.equal(n, 1); assert.equal(e.st.positions.length, 0);
});

// ── 4 ─────────────────────────────────────────────────────────────────────
test('4 회의 몫은 혼자 팔 수 있는 6,000원 이상만 (5,000~5,999원 자리면 안 삼)', () => {
  const { e, said } = engine();
  assert.equal(L.LOT.minBuy, 6000); assert.equal(L.LOT.minBuy, L.LOT.minSell, '살 때 최소 = 혼자 팔 때 최소');
  const c = lot({ cost: 94500 }); e.st.positions = [c];
  assert.equal(e.lotRoom(c), 5500);
  assert.equal(e.lotCapSz({ krw: 80000, stopPct: 1 }, c, '리플'), 'block');
  assert.equal(e.lotGate({ name: '리플', krw: 80000, stopPct: 1 }, c), false);
  assert.ok(said.some(t => /남은 게 5,500원 \(혼자 팔 수 있는 6,000원 아래/.test(t)), said.join('\n'));
  c.cost = 94000; const sz = { krw: 80000, stopPct: 1 };
  assert.equal(e.lotCapSz(sz, c, '리플'), ''); assert.equal(sz.krw, 6000);
});

// ── 5 ─────────────────────────────────────────────────────────────────────
test('5 차트: 같은 코인 두 몫이면 몫마다 매수·손절·익절 선 (몫 이름)', () => {
  const c = lot({ entry: 1000, stop: 990, target: 1020 }), m = lot({ via: 'meet', entry: 1010, stop: 985, target: 1040 });
  const ls = lotLines([{ pos: c, tag: L.lotLabel(c) }, { pos: m, tag: L.lotLabel(m) }], {});
  const t = ls.map(x => `${x[2]}@${x[0]}`);
  for (const w of ['유진 몫 매수@1000', '유진 몫 손절@990', '유진 몫 익절@1020', /* 🤝 v228.225 갈래 이름 */ '회의 몫 매수@1010', '회의 몫 손절@985', '회의 몫 익절@1040']) assert.ok(t.includes(w), w + ' / ' + t.join(','));
  const main = read('app/js/main.js');
  assert.match(main, /lots: mine\.length > 1 \? mine\.map\(p => \(\{ pos: p, tag: lotLabel\(p\) \}\)\) : null/);
  assert.match(read('app/js/chart.js'), /const L3 = chartLines\(pos, extra\.waits \|\| \[\], extra\.bigw \|\| \[\], lc\)\.filter\(\(\) => !lots\)\.concat\(lots \? lotLines\(lots, lc\) : \[\]\);/);
});
