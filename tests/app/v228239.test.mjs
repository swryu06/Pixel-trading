// ✂ v228.239 지훈 50% 분할 익절: 가짜 빗썸(잔고·체결)에 진짜 Broker 로 주문을 내 봄
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js'), { Broker } = await import('../../app/js/broker.js'), JS = await import('../../app/js/jhsplit.js'), J = await import('../../app/js/journal.js'), S = await import('../../app/js/store.js');
await new Promise(r => setTimeout(r, 300)); // simpass 의 늦은 설치
const M = 'KRW-XRP', SHOW = process.env.JS_SHOW;
// 가짜 빗썸: 최소 5,000원 · 수수료 0.04% · 시장가 매도는 지금 값에 체결
function rig(o = {}) {
  const said = [], x = { px: 1000, coin: 0, krw: 1e6, orders: [], fail: 0, lost: 0, part: 1, busy: 0 }, by = new Map();
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.02, limitSell: 'off', exPick: 'off', sellMeet: false, exitPick: false, posLock: 'off', capitalKRW: 7e5, maxPositionPct: 40, maxOpen: 5, ...o.cfg });
  Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {} });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  const api = { hasKeys: true, accounts: async () => [{ currency: 'KRW', balance: String(x.krw), locked: '0' }, { currency: 'XRP', balance: String(x.coin), locked: '0' }],
    sellMarket: async (m, vol) => {
      const v = +vol; if (x.fail-- > 0) throw Object.assign(new Error('빗썸 거절'), { status: 400 });
      if (v * x.px < 5000) throw Object.assign(new Error('최소 주문 5,000원 미달'), { status: 400 }); if (v > x.coin + 1e-9) throw Object.assign(new Error('잔고 부족'), { status: 400 });
      const f = v * x.part, funds = f * x.px, id = 'o' + (by.size + 1); x.coin -= f; x.krw += funds * 0.9996; x.orders.push([f, x.px]);
      by.set(id, { uuid: id, state: 'done', side: 'ask', market: m, executed_volume: String(f), paid_fee: String(funds * 0.0004), trades: [{ volume: String(f), funds: String(funds), price: String(x.px) }] });
      if (x.lost-- > 0) throw Object.assign(new Error('timeout'), { timeout: true, unknown: true }); return { uuid: id };
    },
    order: async id => by.get(id), orders: async () => [], cancel: async () => ({}), orderbook: async () => [], ticker: async () => [{ market: M, trade_price: String(x.px) }], candles: async () => [], warnings: async () => [] };
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  JS.jsInstall(e);
  const add = (krw, p = {}) => { const q = krw / 1000; x.coin += q; const pos = { id: 'p' + (e.st.positions.length + 1), market: M, name: '리플', qty: q, entry: 1000, cost: krw, stop: 992.5, initStop: 992.5, target: 1014, openedAt: Date.now() - 300e3, mode: 'live', scalp: true, auto: true, via: 'meet', ...p }; e.st.positions.push(pos); return pos; };
  const at = async px => { x.px = px; e.prices[M] = px; await e.wsExit(M, px); for (let i = 0; i < 100; i++) { await new Promise(r => setTimeout(r, 20)); if (!e.closing?.size && !e.sellBusy?.size) break; } await new Promise(r => setTimeout(r, 10)); };
  return { e, x, said, add, at };
}
test('30,000원 산 회의 보유: 목표가 → 진짜 반 매도 → 수량 맞춤 → 본절·추적 → 남은 반 매도', async () => {
  J.logTrade && mem.clear(); const r = rig(), p = r.add(30000);
  await r.at(1010); assert.equal(r.x.orders.length, 0);
  await r.at(1014); assert.deepEqual(r.x.orders, [[15, 1014]]); assert.equal(p.qty, 15); assert.equal(r.x.coin, 15, '앱 수량 = 빗썸 잔고'); assert.equal(Math.round(p.cost), 15000);
  assert.ok(p.jhs.done && p.ran && p.partialDone); assert.ok(p.stop >= 1001.5 && p.stop < 1014, String(p.stop));
  await r.at(1014.5); assert.equal(r.x.orders.length, 1, '목표가에 또 안 팖');
  await r.at(1024); assert.ok(p.stop > 1015, '추적: ' + p.stop); await r.at(1020); assert.equal(r.x.orders.length, 1);
  await r.at(1015); assert.deepEqual(r.x.orders[1], [15, 1015]); assert.equal(r.e.st.positions.length, 0); assert.equal(r.x.coin, 0);
  const t = J.trades().at(-1); assert.equal(t.why, 'trailstop'); assert.equal(t.jhs.k, 15); assert.ok(Math.abs(t.pnl - (15 * 1014 + 15 * 1015 - 30000 - 30435 * 0.0004)) < 1.5, String(t.pnl));
  if (SHOW) for (const s of r.said) console.log('LOG ' + s); if (SHOW) console.log('LOG', JSON.stringify({ orders: r.x.orders, trade: { pnl: t.pnl, pct: t.pct, why: t.why, jhs: t.jhs } }));
});
test('본절 스탑: 반 판 뒤 되돌아오면 +0.15% 이상에서 남은 반 정리', async () => {
  const r = rig(), p = r.add(10500); await r.at(1014); assert.deepEqual(r.x.orders, [[5.25, 1014]]); const st = p.stop; assert.ok(st >= 1001.5);
  await r.at(st + 0.5); assert.equal(r.x.orders.length, 1); await r.at(Math.floor(st * 10) / 10 - 0.1); assert.equal(r.x.orders.length, 2); assert.ok(r.x.orders[1][0] * r.x.orders[1][1] >= 5000); assert.equal(r.e.st.positions.length, 0);
});
test('최소 주문: 10,500원 아래는 예전대로 전량 · 반쪽이 5,050원 밑이면 전량', async () => {
  const a = rig(); a.add(10400); await a.at(1014); assert.deepEqual(a.x.orders, [[10.4, 1014]]); assert.equal(a.e.st.positions.length, 0);
  const b = rig(); b.add(9000, { origCost: 12000 }); await b.at(1014); assert.deepEqual(b.x.orders, [[9, 1014]]); assert.equal(b.e.st.positions.length, 0);
  const c = rig({ cfg: { jhSplit: 'off' } }); c.add(30000); await c.at(1014); assert.deepEqual(c.x.orders, [[30, 1014]]);
});
test('유진·🐘·직접 주문은 안 나눔 · 목표가 전 손절은 전량 · 하준은 나눔', async () => {
  const ok = o => JS.jsOk({ entry: 1000, qty: 30, cost: 30000, mode: 'live', via: 'meet', ...o }, {}); assert.ok(ok()); assert.ok(ok({ via: 'hunt' }));
  for (const o of [{ via: 'tk:x' }, { via: 'desk' }, { via: 'sqzh' }, { big4: {} }, { tp3: {} }, { mode: 'hand' }, { partialDone: true }, { cost: 10000 }]) assert.ok(!ok(o), JSON.stringify(o));
  const r = rig(); r.add(30000); await r.at(992); assert.deepEqual(r.x.orders, [[30, 992]]);
});
test('주문 거절: 수량 그대로 · 다시 시도 · 3번이면 전량', async () => {
  const r = rig(), p = r.add(30000); r.x.fail = 1; await r.at(1014); assert.equal(p.qty, 30); assert.ok(!p.partialDone && !p.sellAgain); r.e.sellFailAt = {}; await r.at(1014); assert.deepEqual(r.x.orders, [[15, 1014]]);
  const q = rig(); q.add(30000); q.x.fail = 3; for (let i = 0; i < 4; i++) { q.e.sellFailAt = {}; await q.at(1014); } assert.deepEqual(q.x.orders, [[30, 1014]]);
});
test('응답 시간 초과(팔렸는지 모름): 잔고로 확인 → 두 번 안 팖', async () => {
  const r = rig(), p = r.add(30000); r.x.lost = 1; await r.at(1014); assert.equal(r.x.orders.length, 1); for (let i = 0; i < 3; i++) { r.e.sellFailAt = {}; if (p.sellAgain) { p.sellAgain.at = 0; await r.e.sellAgainGo(p, 1014); } await r.at(1014); }
  assert.equal(r.x.orders.length, 1); assert.equal(p.qty, 15); assert.equal(r.x.coin, 15); assert.ok(p.jhs.done);
});
test('일부 체결: 실제 판 양만 빼고 나머지는 추적', async () => {
  const r = rig(), p = r.add(30000); r.x.part = 0.6; await r.at(1014); assert.ok(Math.abs(p.qty - 21) < 1e-6); assert.ok(Math.abs(r.x.coin - 21) < 1e-6); r.x.part = 1; await r.at(1001); assert.equal(r.e.st.positions.length, 0); assert.ok(r.x.coin < 1e-6);
});
test('같은 코인 유진 몫: 안 건드림 (작은 반도 따로)', async () => {
  const r = rig(), p = r.add(10500), y = r.add(20000, { via: 'tk:x', target: 1100, stop: 900, initStop: 900, tk: { id: 'x', mm: 999 } }); await r.at(1014);
  assert.deepEqual(r.x.orders, [[5.25, 1014]]); assert.equal(y.qty, 20); assert.equal(p.qty, 5.25); assert.ok(Math.abs(r.x.coin - 25.25) < 1e-9);
  await r.at(1001); assert.equal(r.x.orders.length, 2); assert.equal(r.x.orders[1][0], 5.25); assert.equal(y.qty, 20);
});
test('반 판 직후 앱이 꺼짐 → 다음 점검이 본절·추적을 이어서 걸음 · 설정·SW', async () => {
  const r = rig(), p = r.add(15000, { cost: 15000, origCost: 30000, partialDone: true, trailPct: 0.8, peak: 1014, outs: [[1, 1014, 15]], jhs: { on: 1, q0: 30 } }); assert.ok(JS.jsDone(r.e, p)); assert.ok(p.ran && p.stop >= 1001.5); assert.equal(JS.jsDone(r.e, p), false);
  assert.equal(S.DEFAULT_SETTINGS.jhSplit, 'on'); assert.match(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /'js\/jhsplit\.js'/);
});
