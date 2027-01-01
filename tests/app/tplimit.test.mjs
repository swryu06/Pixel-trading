// 🎯 v228.69 목표가에 미리 매도 걸어두기 (그림자 → 증명 후 실전 · 다른 매도 전에 꼭 취소) — 가짜 빗썸으로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const T = await import('../../app/js/tplimit.js');
const { Engine } = await import('../../app/js/engine.js');
const { Broker } = await import('../../app/js/broker.js');
const J = await import('../../app/js/journal.js');
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { posOf } = await import('../../app/js/srvhost.js');
const { toPos } = await import('../../app/js/viewer.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const M = 'KRW-XRP';

// 가짜 빗썸: 주문 상태는 표(ords)로 · 호출 순서는 calls
function fakeApi(o = {}) {
  const calls = [], ords = o.ords || {};
  let n = 0;
  const api = {
    calls, ords, wait: o.wait || [], free: o.free ?? 30, locked: o.locked ?? 0,
    sellLimit: async (m, px, q) => { calls.push(['lim', m, px, q]); if (o.limErr) throw o.limErr; const u = `L${++n}`; ords[u] = { uuid: u, state: 'wait', side: 'ask', price: String(px), volume: String(q), executed_volume: '0', trades: [] }; return { uuid: u }; },
    cancel: async u => { calls.push(['cancel', u]); if (o.cancelErr) throw o.cancelErr; const x = ords[u]; if (x && x.state === 'wait' && !o.stuck) { x.state = 'cancel'; if (o.onCancel) o.onCancel(x); } },
    order: async u => { calls.push(['order', u]); const x = ords[u]; if (!x) throw new Error('없음'); return { ...x }; },
    orders: async ({ market, state }) => { calls.push(['orders', market, state]); return state === 'wait' ? api.wait.filter(x => !x.market || x.market === market) : []; },
    accounts: async () => [{ currency: 'XRP', balance: String(api.free), locked: String(api.locked) }, { currency: 'KRW', balance: '1000000', locked: '0' }],
    ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })),
  };
  return api;
}
function engine(o = {}) {
  const said = [], sells = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', feePct: 0.04, slippagePct: 0.1, capitalKRW: 1e6, tpLimit: 'auto', mfeTgt: 'off', deskLock: 'off', ...o.cfg });
  e.st.kill = false; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.tlReg = []; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = o.api || fakeApi();
  e.broker = { cashKRW: async () => 1e6, leftover: () => [], busy: () => false, seq: () => 0, sell: async (st, p, pr, why) => { sells.push({ id: p.id, qty: p.qty, why }); return { proceeds: p.qty * pr * 0.9996, avg: pr, fee: p.qty * pr * 0.0004, qty: p.qty }; } };
  e._tlSleep = async () => {};
  e._tlV = { v: 1, rows: [], st: o.live === false ? {} : { live: 1, liveAt: 1 } };
  e.prices = { [M]: 1000 };
  return { e, said, sells, api: e.api };
}
const pos = (o = {}) => ({ id: 'p' + Math.random().toString(36).slice(2, 7), market: M, name: '리플', qty: 30, entry: 1000, cost: 30012, stop: 985, initStop: 985, target: 1020.4, openedAt: Date.now() - 60e3, mode: 'live', scalp: true, via: 'desk', dk: { s: 1.5 }, ...o });

test('호가 단위로 올린 목표가 (목표 이상 · 아래로 절대 안 감) · 너무 큰 단위는 안 검', () => {
  assert.equal(T.tlPrice(3062.4), 3063); assert.equal(T.tlPrice(3063), 3063); assert.equal(T.tlPrice(999.95), 1000); assert.equal(T.tlPrice(12345.6), 12350);
  assert.equal(T.tlPrice(0.00123), 0, '0.0001 단위로 +5% → 안 검'); assert.equal(T.tlPrice(0), 0);
  for (let i = 0; i < 300; i++) { const tg = 0.5 + Math.random() * 3e6, p = T.tlPrice(tg); if (p) assert.ok(p >= tg && p / tg - 1 <= 0.0025 + 1e-12, `${tg} → ${p}`); }
  assert.equal(T.tlLine({ tl: { px: 3063, qty: 1 } }), '🎯 목표 매도 걸림 3,063'); assert.equal(T.tlLine({ tl: { px: 3063, fin: 1 } }), ''); assert.equal(T.tlLine({}), '');
});

test('걸 수 있는 보유: 목표가가 진짜 파는 자리만 (🏃·📦·📈·나눠 사기·🐘·🗜·직접·절반·잠금·더 사는 중·사다리 대기 뺌)', () => {
  const p = pos();
  assert.equal(T.tlElig(p), true);
  for (const x of [{ ride: 1 }, { exitStyle: 'ride' }, { grid: {} }, { tp3: {} }, { split: 1 }, { met: { target: 1 } }, { mode: 'hand' }, { via: 'sqzh', sqh: {} }, { big4: {} }, { dca: {} }, { adding: true }, { partialDone: true }, { halfDone: true }, { locked: true }, { sellAgain: { why: 'stop' } }, { lad: { st: 'wait' } }, { dka: { pend: 1 } }, { ssp: { live: 1 } }, { target: 0 }])
    assert.equal(T.tlElig({ ...p, ...x }), false, JSON.stringify(x));
  assert.equal(T.tlElig({ ...p, via: 'meet', dk: undefined, scalp: false }, { partialTakePct: 50 }), false, '스윙 절반 익절');
  assert.equal(T.tlElig({ ...p, via: 'meet', dk: undefined, scalp: false }, { partialTakePct: 0 }), true);
});

test('실전 보유가 열리면 목표가 지정가 전량 매도를 걺 (pos.tl · 기록 st.tlReg) · 그림자 중엔 안 검', async () => {
  const { e, api, said } = engine();
  const p = pos(); e.st.positions.push(p);
  await e.tlTick(Date.now());
  assert.deepEqual(api.calls.filter(c => c[0] === 'lim'), [['lim', M, 1021, 30]]);
  assert.equal(p.tl.id, 'L1'); assert.equal(p.tl.px, 1021); assert.equal(p.tl.qty, 30);
  assert.deepEqual(e.st.tlReg.map(r => [r.u, r.pid]), [['L1', p.id]]);
  assert.ok(said.some(s => s.includes('목표가 1,021원에 전량 매도를 미리 걸었어요')));
  // 그림자(증명 전) · 가상 보유 · 거절된 주문은 안 검/물러남
  const g = engine({ live: false }); g.e.st.positions.push(pos()); await g.e.tlTick(Date.now()); assert.equal(g.api.calls.filter(c => c[0] === 'lim').length, 0);
  const d = engine(); d.e.st.positions.push(pos({ mode: 'dry' })); await d.e.tlTick(Date.now()); assert.equal(d.api.calls.filter(c => c[0] === 'lim').length, 0);
  const r = engine({ api: fakeApi({ limErr: Object.assign(new Error('잔고 부족'), { status: 400 }) }) }); const q = pos(); r.e.st.positions.push(q); await r.e.tlTick(Date.now());
  assert.equal(q.tl, undefined); assert.ok(q.tlNo > Date.now()); assert.equal(r.e.st.tlReg.length, 0);
  // 결과 모름 (시간 초과): '?' 로 남겨 다음에 빗썸 목록에서 찾음
  const u = engine({ api: fakeApi({ limErr: Object.assign(new Error('응답 없음'), { kind: 'network' }) }) }); const w = pos(); u.e.st.positions.push(w); await u.e.tlTick(Date.now());
  assert.equal(w.tl.id, '?'); assert.equal(u.e.st.tlReg[0].u, '?');
});

test('손절 매도 전에 걸린 주문부터 취소 확인 → 그다음에만 시장가 (한 번)', async () => {
  const { e, api, sells } = engine();
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now());
  await e.close(p, 'stop', 985);
  const i = api.calls.findIndex(c => c[0] === 'cancel'), j = api.calls.findIndex((c, k) => k > i && c[0] === 'order');
  assert.ok(i >= 0 && j > i, '취소 → 상태 확인');
  assert.deepEqual(sells.map(s => [s.qty, s.why]), [[30, 'stop']]);
  assert.equal(e.st.positions.length, 0); assert.equal(e.st.tlReg.length, 0);
  assert.equal(J.trades().at(-1).why, 'stop');
});

test('취소하는 사이 다 팔렸으면 목표가로 기록하고 다시 안 팖 · 일지·손익 그대로', async () => {
  const api = fakeApi({ onCancel: x => Object.assign(x, { state: 'done', executed_volume: '30', trades: [{ volume: '30', funds: '30630' }], paid_fee: '12.25' }) });
  const { e, sells } = engine({ api });
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now());
  const r0 = e.st.day.realized;
  await e.close(p, 'stop', 985);
  assert.equal(sells.length, 0, '시장가 안 팖');
  assert.equal(e.st.positions.length, 0);
  const t = J.trades().at(-1); assert.equal(t.why, 'target'); assert.equal(t.exit, 1021); assert.equal(t.tl, 1);
  assert.equal(Math.round(e.st.day.realized - r0), Math.round(30630 - 12.25 - 30012));
  assert.equal(e.tlV().st.day.n, 1); assert.equal(e.st.tlReg.length, 0);
  await e.close(p, 'stop', 985); assert.equal(sells.length, 0, '두 번 안 팖');
});

test('일부만 팔림: 팔린 양은 목표가 일부 매도로 · 남은 양만 원래 이유로 시장가', async () => {
  const api = fakeApi({ free: 20, onCancel: x => Object.assign(x, { executed_volume: '10', trades: [{ volume: '10', funds: '10210' }], paid_fee: '4' }) });
  const { e, sells } = engine({ api });
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now());
  await e.close(p, 'trailstop', 990);
  assert.deepEqual(sells.map(s => [s.qty, s.why]), [[20, 'trailstop']]);
  assert.equal(e.st.positions.length, 0);
  const t = J.trades().at(-1); assert.equal(t.why, 'trailstop');
  assert.ok(Math.abs(t.pnl - Math.round(10210 - 4 + 20 * 990 * 0.9996 - 30012)) <= 1, `${t.pnl}`);
});

test('취소 결과를 모르면 팔지 않고 다시 (sellAgain) · 걸린 코인이 안 풀려도 안 팖', async () => {
  const api = fakeApi({ stuck: true });
  const { e, sells } = engine({ api });
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now());
  await e.close(p, 'stop', 985);
  assert.equal(sells.length, 0); assert.equal(e.st.positions.length, 1); assert.equal(p.sellAgain.why, 'stop'); assert.ok(p.tl && !p.tl.fin);
  // 취소는 됐지만 잔고에 아직 묶여 보임 → 안 팖 (예전 broker.sell 은 0개 → '이미 계좌에 없음' 으로 지웠을 것)
  const a2 = fakeApi({ free: 0 }); const z = engine({ api: a2 }); const q = pos(); z.e.st.positions.push(q); await z.e.tlTick(Date.now());
  await z.e.close(q, 'stop', 985);
  assert.equal(z.sells.length, 0); assert.equal(z.e.st.positions.length, 1);
  a2.free = 30; delete q.sellAgain; await z.e.close(q, 'stop', 985);
  assert.deepEqual(z.sells.map(s => s.why), ['stop']);
});

test('두 번 안 팖: 동시에 온 매도 둘 · 체결 확인이 목표가로 정리한 뒤 온 손절', async () => {
  const { e, sells } = engine();
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now());
  await Promise.all([e.close(p, 'stop', 985), e.close(p, 'stop', 985), e.close(p, 'scalpmax', 990)]);
  assert.equal(sells.length, 1);
  // 체결 확인 (5초): 다 팔림 → 목표가 · 그 뒤 손절 신호는 아무것도 안 함
  const f = engine(); const q = pos(); f.e.st.positions.push(q); const t0 = Date.now(); await f.e.tlTick(t0);
  Object.assign(f.api.ords[q.tl.id], { state: 'done', executed_volume: '30', trades: [{ volume: '30', funds: '30630' }], paid_fee: '12' });
  await f.e.tlTick(t0 + 6e3);
  assert.equal(f.e.st.positions.length, 0); assert.equal(J.trades().at(-1).why, 'target'); assert.equal(f.sells.length, 0);
  await f.e.close(q, 'stop', 985); assert.equal(f.sells.length, 0);
});

test('목표가 신호가 오면 걸린 지정가가 받을 틈을 줌 → 그래도 안 팔리면 예전처럼 취소 뒤 시장가', async () => {
  const { e, sells, api } = engine();
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now());
  let k = 0; const o0 = api.order; api.order = async u => { if (++k === 2) Object.assign(api.ords[u], { state: 'done', executed_volume: '30', trades: [{ volume: '30', funds: '30630' }], paid_fee: '12' }); return o0(u); };
  e.prices[M] = 1021; await e.close(p, 'target', 1021);
  assert.equal(sells.length, 0); assert.equal(J.trades().at(-1).why, 'target'); assert.equal(api.calls.filter(c => c[0] === 'cancel').length, 0, '팔렸으니 취소 안 함');
  const g = engine(); const q = pos(); g.e.st.positions.push(q); await g.e.tlTick(Date.now()); g.e.prices[M] = 1021;
  await g.e.close(q, 'target', 1021);
  assert.deepEqual(g.sells.map(s => s.why), ['target']); assert.ok(g.api.calls.some(c => c[0] === 'cancel'));
});

test('목표가 바뀌면 취소 뒤 새 목표가로 다시 (60초에 한 번) · 못 걸 보유가 되면 바로 취소', async () => {
  const { e, api } = engine();
  const p = pos(); e.st.positions.push(p); const t0 = Date.now(); await e.tlTick(t0);
  p.target = 1030.2;
  await e.tlTick(t0 + 10e3); assert.equal(api.calls.filter(c => c[0] === 'cancel').length, 0, '60초 안엔 그대로');
  await e.tlTick(t0 + 61e3); assert.ok(api.calls.some(c => c[0] === 'cancel' && c[1] === 'L1')); assert.equal(p.tl, undefined);
  await e.tlTick(t0 + 62e3);
  assert.deepEqual(api.calls.filter(c => c[0] === 'lim').map(c => c[2]), [1021, 1031]); assert.equal(p.tl.id, 'L2');
  p.met = { target: 1 }; // 회의가 '더 들고 가기'
  await e.tlTick(t0 + 63e3); assert.ok(api.calls.some(c => c[0] === 'cancel' && c[1] === 'L2')); assert.equal(p.tl, undefined); assert.equal(e.st.tlReg.length, 0);
  // ⚙ 끄면 걸린 것도 취소
  const f = engine(); const q = pos(); f.e.st.positions.push(q); await f.e.tlTick(t0); f.e.cfg.tpLimit = 'off';
  await f.e.tlTick(t0 + 5e3); assert.equal(q.tl, undefined); assert.ok(f.api.calls.some(c => c[0] === 'cancel'));
});

test('더 사기 주문 전에도 먼저 취소 · 그사이 팔렸으면 이번엔 안 삼 (nofill)', async () => {
  const mk = o => { const api = fakeApi(o); api.buyMarketKRW = async (m, krw) => { api.calls.push(['buy', m, krw]); return { uuid: 'B1' }; }; api.ords.B1 = { uuid: 'B1', state: 'done', trades: [{ volume: '10', funds: '10000' }], paid_fee: '4' }; return api; };
  const api = mk(), st = { positions: [], orderIntents: [], coinBase: {} }, p = pos({ tl: { id: 'L1', m: M, px: 1021, qty: 30, at: Date.now() } });
  api.ords.L1 = { uuid: 'L1', state: 'wait', side: 'ask', price: '1021', volume: '30', executed_volume: '0', trades: [] };
  st.positions.push(p); st.tlReg = [{ u: 'L1', m: M, pid: p.id, px: 1021, q: 30, at: 1 }];
  const b = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.1, capitalKRW: 1e6 }, { state: () => st, save() {} }); b._tlSleep = async () => {};
  await b.buy(st, M, 10000, 1000, { posId: p.id });
  const i = api.calls.findIndex(c => c[0] === 'cancel'), j = api.calls.findIndex(c => c[0] === 'buy');
  assert.ok(i >= 0 && j > i, '취소 먼저'); assert.equal(p.tl, undefined); assert.equal(st.tlReg.length, 0);
  const a2 = mk({ onCancel: x => Object.assign(x, { state: 'done', executed_volume: '30', trades: [{ volume: '30', funds: '30630' }] }) }), q = pos({ tl: { id: 'L1', m: M, px: 1021, qty: 30, at: Date.now() } });
  a2.ords.L1 = { uuid: 'L1', state: 'wait', side: 'ask', price: '1021', volume: '30', executed_volume: '0', trades: [] };
  const st2 = { positions: [q], orderIntents: [], coinBase: {} }, b2 = new Broker(a2, { mode: 'live', feePct: 0.04 }, { state: () => st2, save() {} }); b2._tlSleep = async () => {};
  await assert.rejects(b2.buy(st2, M, 10000, 1000, {}), e => e.nofill === true);
  assert.equal(a2.calls.filter(c => c[0] === 'buy').length, 0); assert.equal(q.tl.fin, 1); assert.equal(q.tl.fv, 30, '팔린 양은 다음 점검이 목표가로 기록');
});

test('다시 켜짐: 보유 있는 주문은 다시 붙이고 · 보유 없는 주문(고아)은 취소 + 바로 끄고 GUARD', async () => {
  const now = Date.now(), c = new Date(now - 60e3).toISOString();
  const api = fakeApi({ wait: [{ uuid: 'L7', side: 'ask', price: '1021', volume: '30', created_at: c }, { uuid: 'X9', side: 'ask', price: '1050', volume: '5', created_at: c }, { uuid: 'Q3', side: 'ask', price: '1031', volume: '12', created_at: c }, { uuid: 'OWN', side: 'ask', price: '2000', volume: '1', created_at: c }] });
  for (const x of api.wait) api.ords[x.uuid] = { ...x, state: 'wait', executed_volume: '0', trades: [] };
  const { e, said } = engine({ api });
  const p = pos({ tl: { id: 'L7', m: M, px: 1021, qty: 30, at: now - 60e3 } }), q = pos({ qty: 12, tl: { id: '?', m: M, px: 1031, qty: 12, at: now - 61e3 } });
  e.st.positions.push(p, q);
  e.st.tlReg = [{ u: 'L7', m: M, pid: p.id, px: 1021, q: 30, at: now - 60e3 }, { u: '?', m: M, pid: q.id, px: 1031, q: 12, at: now - 61e3 }, { u: 'X9', m: M, pid: 'gone', px: 1050, q: 5, at: now - 60e3 }];
  assert.equal(await e.tlBoot(), true); e._tlBooted = 1;
  assert.equal(p.tl.id, 'L7'); assert.equal(q.tl.id, 'Q3', '결과 모르던 주문도 다시 붙임');
  assert.deepEqual(api.calls.filter(x => x[0] === 'cancel').map(x => x[1]), ['X9'], '고아만 취소 · 대표님 주문(OWN)은 그대로');
  assert.deepEqual(e.st.tlReg.map(r => r.u).sort(), ['L7', 'Q3']);
  assert.equal(e.tlV().st.live, 0); assert.ok(e.tlV().st.offUntil > now); assert.equal(e.tlV().st.why, 'orphan');
  assert.ok(said.some(s => s.startsWith('GUARD: 🎯 목표가 미리 걸기 사고')));
  // 꺼졌으니 다음 점검에서 걸린 것도 취소
  await e.tlTick(now + 5e3); assert.equal(p.tl, undefined); assert.equal(q.tl, undefined);
  // 목록을 못 읽으면 아무것도 안 걺 (다음에 다시)
  const f = engine({ api: Object.assign(fakeApi(), { orders: async () => { throw new Error('5xx'); } }) }); f.e.st.positions.push(pos()); f.e.st.tlReg = [{ u: 'Z', m: M, pid: 'x', px: 1, q: 1, at: 1 }];
  await f.e.tlTick(now); assert.equal(f.api.calls.filter(c => c[0] === 'lim').length, 0); assert.ok(!f.e._tlBooted);
});

test('💾 잔고 비교: 목표가 매도에 묶인 코인 때문에 대표님 기준량을 낮추거나 알림하지 않음', async () => {
  const now = Date.now();
  const api = fakeApi({ free: 40, locked: 30 }); // 대표님 40 + 앱 30 (지정가에 묶임)
  const { e, said } = engine({ api });
  const p = pos({ tl: { id: 'L1', m: M, px: 1021, qty: 30, at: now } }); e.st.positions.push(p);
  e.st.coinBase = { [M]: { base: 40, at: now - 60e3, alertAt: 0 } };
  await e.balanceCheck(now);
  assert.equal(e.st.coinBase[M].base, 40, '기준량 그대로');
  delete p.tl; api.free = 70; api.locked = 0;
  await e.balanceCheck(now + 1);
  assert.equal(said.filter(s => s.includes('잔고가 앱 기록보다')).length, 0, '거짓 알림 없음');
});

test('그림자 채점: 1틱 넘게 거래 = 체결 · 걸린 값 2번 = 체결 · 1번은 아님 · 닿고 손절 = 위험 줄', () => {
  const k = T.tlSeeInit(pos()); assert.equal(k.px, 1021);
  T.tlSee(k, 1021, 1); assert.equal(k.fAt, undefined); T.tlSee(k, 1021, 2); assert.equal(k.fAt, 2); assert.equal(k.hit, 0);
  const h = T.tlSeeInit(pos()); T.tlSee(h, 1022, 5); assert.equal(h.hit, 1); assert.equal(h.fAt, 5);
  const o = T.tlSeeInit(pos()); T.tlSee(o, 1021, 1); T.tlSee(o, 1015, 2); assert.equal(o.fAt, undefined);
  const r = T.tlRow(h, { exit: 1020.4 * 0.999, why: 'target', feePct: 0.04 }); assert.ok(r.d > 0); assert.equal(r.fill, 1);
  assert.equal(T.tlRow(o, { exit: 985, why: 'stop' }).d, 0, '안 찍었으면 실제와 같음');
  const rk = T.tlRow(k, { exit: 985, why: 'stop' }); assert.equal(rk.rk, 1); assert.ok(rk.d > 3);
  const a = T.tlRow({ ...h, lim: 1, fx: 1021 }, { exit: 1021, why: 'target', act: true, slipPct: 0.1 }); assert.equal(a.act, 1); assert.ok(a.dl > 0.09);
  // 엔진 고리: 빠른 감시 값 → 일지 끝에 줄 (가상 보유도)
  const { e } = engine({ live: false }); const p = pos({ mode: 'dry', id: 'S1' });
  e.st.positions.push(p); e.fastCheck = Engine.prototype.fastCheck; e.tlSeeOne(p, 1000); e.tlSeeOne(p, 1023);
  e.addCum({ pid: 'S1', market: M, mode: 'dry', pnl: 1, pct: 1.8, exit: 1019, why: 'meetsell', at: new Date().toISOString() });
  const row = e.tlV().rows.at(-1); assert.equal(row.act, 0); assert.equal(row.fill, 1); assert.ok(row.d > 0.1);
});

test('증명: 30번↑ · 평균 > 0 · t > 1 · 닿고 손절 0 → 실전 · 실전 20번 합 < 0 → 3일 그림자 · ⚙ 그림자면 끔', () => {
  const sh = n => Array.from({ length: n }, (_, i) => ({ at: i, act: 0, d: i % 3 ? 0.12 : 0 }));
  const v = { rows: sh(29), st: {} }; assert.equal(T.tlProof(v, 'auto', 100), null);
  v.rows.push({ at: 29, act: 0, d: 0.1 }); assert.equal(T.tlProof(v, 'auto', 100), 'live'); assert.equal(v.st.live, 1);
  const w = { rows: [...sh(40), { at: 50, act: 0, d: 0.5, rk: 1 }], st: {} }; assert.equal(T.tlProof(w, 'auto', 100), null, '닿고 손절 한 번이라도 있으면 아직');
  const x = { rows: sh(40).map(r => ({ ...r, d: -r.d })), st: {} }; assert.equal(T.tlProof(x, 'auto', 100), null);
  v.rows.push(...Array.from({ length: 20 }, (_, i) => ({ at: 200 + i, act: 1, dl: i ? 0.01 : -0.5 })));
  assert.equal(T.tlProof(v, 'auto', 300), 'revert'); assert.equal(v.st.live, 0); assert.equal(v.st.offUntil, 300 + T.TL.offMs);
  assert.equal(T.tlProof(v, 'auto', 400), null, '3일 동안은 다시 증명 안 함');
  const y = { rows: [], st: { live: 1 } }; assert.equal(T.tlProof(y, 'shadow', 1), 'off'); assert.equal(y.st.live, 0);
  // 📋 장치 현황판
  assert.equal(T.tlBoard({}, { rows: sh(12), st: {} }), '🎯 목표가 미리 걸기: 그림자 12/30 · 걸었으면 +0.08%');
  assert.equal(T.tlBoard({ tpLimit: 'off' }, { rows: [], st: {} }), '🎯 목표가 미리 걸기: ⚙ 끔');
  assert.match(T.tlBoard({ tpLimit: 'shadow' }, { rows: sh(3), st: {} }), /⚙ 그림자만$/);
  const now = Date.now(), d = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  assert.equal(T.tlBoard({}, { rows: [], st: { live: 1, liveAt: 1, day: { d, n: 3 } } }, now), '🎯 목표가 미리 걸기: 실전 · 오늘 체결 3');
  assert.match(T.tlBoard({}, { rows: [...sh(31), { at: 5, act: 0, d: 1, rk: 1 }], st: {} }), /⚠ 닿고 손절 1/);
});

test('설정 네 곳 · 💾 LEVER_KEYS · SW · README · ☁️ 서버 보기 · engine.js·broker.js 안 바꿈 · 매도 길 하나(close)', () => {
  assert.equal(S.DEFAULT_SETTINGS.tpLimit, 'auto');
  const [g, label, hint] = U.FIELDS.tpLimit; assert.equal(g, 'proof'); assert.ok(label.length <= 24 && hint.length <= 40, `${label.length} ${hint.length}`);
  assert.match(read('app/index.html'), /<select name="tpLimit"><option value="auto">/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.tpLimit\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.tpLimit\)/);
  assert.match(main, /c\.tpLimit = \['auto', 'shadow', 'off'\]\.includes\(f\.elements\.tpLimit\.value\)/);
  assert.match(main, /tlLine\(p\) \/\* 🎯 v228\.69 \*\//); assert.match(main, /tlBoard\(engine\.cfg, engine\.tlV \? engine\.tlV\(\) : undefined, Date\.now\(\)\)\]\.join/);
  assert.equal(T.tlModeOf({}), 'auto'); assert.equal(T.tlModeOf({ tpLimit: 'x' }), 'auto');
  assert.ok(B.LEVER_KEYS.includes('tpLimitLog'));
  assert.ok(read('app/sw.js').includes("'js/tplimit.js'"));
  assert.ok(read('app/README.md').split('\n## ').some((s) => s.startsWith('v228.72 🎯 목표가에 미리 매도 걸어두기 (그림자 → 증명 후 실전 · 다른 매도 전에 꼭 취소)')));
  assert.equal(read('app/js/engine.js').includes('tplimit'), false); assert.equal(read('app/js/broker.js').includes('tplimit'), false);
  assert.match(read('app/js/mfetgt.js'), /installTpLimit\(P\)/);
  assert.equal(Engine.prototype.__tpl, 1); assert.equal(Broker.prototype.__tpl, 1);
  // 서버 → 폰: 걸린 값 · 양 (보유 카드 '🎯 목표 매도 걸림')
  const o = posOf({ market: M, qty: 30, entry: 1000, stop: 985, target: 1020.4, openedAt: 1, tl: { id: 'L1', px: 1021, qty: 30 } });
  assert.deepEqual(o.tl, [1021, 30]);
  assert.equal(posOf({ market: M, qty: 30, entry: 1000, stop: 985, target: 1020, openedAt: 1, tl: { id: 'L1', px: 1021, qty: 30, fin: 1 } }).tl, undefined);
  const vp = toPos(o, 'live'); assert.deepEqual(vp.tl, { px: 1021, qty: 30 }); assert.equal(T.tlLine(vp), '🎯 목표 매도 걸림 1,021');
  assert.match(read('app/js/srvhost.js'), /tlBoard\(cfg, engine\?\.tlV\?\.\(\), now\)\]\.join/);
});

test('폰(서버 보기) 보유·직접 주문 보유는 취소·주문을 안 함 · 걸린 게 없으면 close 는 예전 그대로', async () => {
  const { e, api, sells } = engine();
  const p = pos({ srv: true, tl: { id: 'L1', m: M, px: 1021, qty: 30, at: 1 } }); e.st.positions.push(p);
  await e.tlTick(Date.now()); assert.equal(api.calls.length, 0);
  const q = pos(); e.st.positions.push(q); e.cfg.tpLimit = 'shadow'; await e.close(q, 'stop', 985);
  assert.deepEqual(sells.map(s => s.why), ['stop']); assert.equal(api.calls.filter(c => c[0] !== 'orders').length, 0);
});

// ── v228.69 검사 고침 ──────────────────────────────────────────────────
test('검사 1: 폰 🆘 가 걸린 주문을 취소하고 판 것 → 코인이 안 돌아와도 장부를 닫음 (유령 보유 없음) · 확인 못 하면 ok:false', async () => {
  const H = await import('../../app/js/srvhost.js');
  const api = fakeApi(); const { e, sells } = engine({ api });
  const p = pos(); e.st.positions.push(p); await e.tlTick(Date.now()); assert.equal(p.tl.id, 'L1');
  api.ords.L1.state = 'cancel'; api.free = 0; // 폰이 L1 취소 → 시장가 30개 (S1)
  api.ords.S1 = { uuid: 'S1', state: 'done', side: 'ask', executed_volume: '30', trades: [{ volume: '30', funds: '29700' }], paid_fee: '12' };
  const r = await H.extsellBook(e, p, { uuid: 'S1' });
  assert.equal(r.ok, true); assert.equal(e.st.positions.length, 0, '장부 닫힘'); assert.equal(sells.length, 0, '다시 안 팖');
  assert.equal(J.trades().at(-1).why, 'sos'); assert.equal(e.st.tlReg.length, 0); assert.ok(e.st.sosDone.includes('S1'));
  // 걸린 주문 상태를 확인 못 함 → ok:false (폰이 다시 보냄 · sosDone 에 안 넣음)
  const a2 = fakeApi({ stuck: true }); const z = engine({ api: a2 }); const q = pos(); z.e.st.positions.push(q); await z.e.tlTick(Date.now());
  a2.ords.S2 = { uuid: 'S2', state: 'done', side: 'ask', executed_volume: '30', trades: [{ volume: '30', funds: '29700' }], paid_fee: '12' };
  const r2 = await H.extsellBook(z.e, q, { uuid: 'S2' });
  assert.equal(r2.ok, false); assert.equal(z.e.st.positions.length, 1); assert.ok(!(z.e.st.sosDone || []).includes('S2')); assert.equal(z.sells.length, 0);
});

test('검사 2: 🤝 두 몫 코인은 안 검 (걸린 것은 취소) · 이미 팔린 지정가는 그 몫만 목표가로 기록 (두 몫에 안 나눔)', async () => {
  const { e, sells } = engine();
  const a = pos(), b = pos({ qty: 5, cost: 5002, via: 'meet', dk: undefined, scalp: false });
  e.st.positions.push(a); await e.tlTick(Date.now()); assert.equal(a.tl.id, 'L1');
  e.st.positions.push(b); assert.equal(e.tlOk(a), false);
  await e.tlTick(Date.now() + 5e3); assert.equal(a.tl, undefined, '두 번째 몫이 생기면 취소'); assert.ok(e.api.calls.some(c => c[0] === 'cancel' && c[1] === 'L1'));
  // 이미 걸려 있던 주문이 다 팔림 → 손절 신호: A 만 목표가 1021 · B 는 그대로
  const f = engine(); const A = pos(), B = pos({ qty: 5, cost: 5002, via: 'meet', dk: undefined, scalp: false });
  f.e.st.positions.push(A); await f.e.tlTick(Date.now()); f.e.st.positions.push(B);
  Object.assign(f.api.ords.L1, { state: 'done', executed_volume: '30', trades: [{ volume: '30', funds: '30630' }], paid_fee: '12' });
  await f.e.close(A, 'stop', 990);
  const t = J.trades().at(-1); assert.equal(t.why, 'target'); assert.equal(t.exit, 1021);
  assert.equal(f.sells.length, 0, '시장가 안 팖'); assert.deepEqual(f.e.st.positions.map(p => [p.id, p.qty]), [[B.id, 5]]);
});

test('검사 3: 48시간 넘게 걸린 목표가 매도도 서버 것 (끄기 취소 · 폰 🆘 ask)', async () => {
  const H = await import('../../app/js/srvhost.js');
  const old = Date.now() - 50 * 3600e3, iso = new Date(old).toISOString();
  const p = pos({ openedAt: old - 60e3, tl: { id: 'L5', m: M, px: 1021, qty: 30, at: old } });
  assert.ok(posOf(p, []).ask.some(x => x.u === 'L5'), '폰 🆘 가 취소할 주문'); assert.ok(!posOf({ ...p, tl: { ...p.tl, fin: 1 } }, []).ask.length);
  assert.deepEqual(posOf({ ...p, tl: { id: '?', px: 1021, qty: 30, at: old } }, []).ask, [{ at: old, p: 1021, v: 30 }]);
  let waits = [{ uuid: 'L5', market: M, side: 'ask', ord_type: 'limit', price: '1021', volume: '30', created_at: iso }]; const cx = [];
  const e = { cfg: { mode: 'live' }, st: { positions: [p], orderIntents: [], srvOrd: [], coinBase: { [M]: { at: old - 1e3, base: 0 } }, tlReg: [{ u: 'L5', m: M, pid: p.id, px: 1021, q: 30, at: old }] },
    api: { orders: async ({ market }) => waits.filter(o => o.market === market), cancel: async u => { cx.push(u); waits = waits.filter(o => o.uuid !== u); } } };
  const r = await H.offCancel(e, { markets: [M] });
  assert.equal(r.ok, true); assert.deepEqual(cx, ['L5']);
  // 기록 없이 보유의 p.tl 만 있어도
  waits = [{ uuid: 'L6', market: M, side: 'ask', price: '1021', volume: '30', created_at: iso }]; e.st.tlReg = []; p.tl.id = 'L6';
  assert.equal((await H.offCancel(e, { markets: [M] })).ok, true); assert.deepEqual(cx, ['L5', 'L6']);
});

test('검사 4: 더 사기 전 취소한 코인이 잔고에 풀릴 때까지 기다림 · 안 풀리면 이번엔 안 삼 (nofill)', async () => {
  const mk = o => { const api = fakeApi(o); api.buyMarketKRW = async (m, krw) => { api.calls.push(['buy', m, krw]); return { uuid: 'B1' }; }; api.ords.B1 = { uuid: 'B1', state: 'done', trades: [{ volume: '10', funds: '10000' }], paid_fee: '4' }; return api; };
  const run = async (o, frees) => {
    const api = mk(o), p = pos({ tl: { id: 'L1', m: M, px: 1021, qty: 30, at: Date.now() } }), st = { positions: [p], orderIntents: [], coinBase: {}, tlReg: [] };
    api.ords.L1 = { uuid: 'L1', state: 'wait', side: 'ask', price: '1021', volume: '30', executed_volume: '0', trades: [] };
    let k = 0; const a0 = api.accounts; api.accounts = async () => { api.free = frees[Math.min(k++, frees.length - 1)]; api.calls.push(['acc', api.free]); return a0(); };
    const b = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.1, capitalKRW: 1e6 }, { state: () => st, save() {} }); b._tlSleep = async () => {};
    return { api, p, st, b };
  };
  const x = await run({}, [0, 0, 30]);
  await x.b.buy(x.st, M, 10000, 1000, { posId: x.p.id });
  const ib = x.api.calls.findIndex(c => c[0] === 'buy'), ia = x.api.calls.findIndex(c => c[0] === 'acc' && c[1] === 30);
  assert.ok(ia >= 0 && ib > ia, '풀린 뒤에 삼');
  const y = await run({}, [0]);
  await assert.rejects(y.b.buy(y.st, M, 10000, 1000, { posId: y.p.id }), e => e.nofill === true);
  assert.equal(y.api.calls.filter(c => c[0] === 'buy').length, 0); assert.equal(y.p.tl, undefined);
});

test('검사 2-1: 같은 코인을 사는 중(새 몫 · 취소 확인부터 사기 끝까지) · 결과 모르는 주문 · 다른 주문이 도는 중엔 새로 안 검 (잔고 맞추기 안 어긋남)', async () => {
  const api = fakeApi(); api.buyMarketKRW = async (m, krw) => { api.calls.push(['buy', m, krw]); return { uuid: 'B1' }; }; api.ords.B1 = { uuid: 'B1', state: 'done', trades: [{ volume: '10', funds: '10000' }], paid_fee: '4' };
  const { e } = engine({ api });
  const p = pos({ tl: { id: 'L0', m: M, px: 1021, qty: 30, at: Date.now() - 120e3 }, tlAt: Date.now() - 120e3 }); e.st.positions.push(p); e._tlBooted = 1;
  api.ords.L0 = { uuid: 'L0', state: 'wait', side: 'ask', price: '1021', volume: '30', executed_volume: '0', trades: [] };
  const st = e.st, b = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.1, capitalKRW: 1e6 }, { state: () => st, save() {} }); b._tlSleep = async () => {};
  let during = -1;
  b.preBuy = async () => { await e.tlManage(Date.now()); during = api.calls.filter(c => c[0] === 'lim').length; return ''; }; // 호가 기다리는 사이 5초 점검
  await b.buy(st, M, 10000, 1000, {}); // 새 몫 (p 는 더 사는 중 아님)
  assert.equal(p.tl, undefined, '사기 전 취소'); assert.equal(during, 0, '사는 사이 다시 안 검');
  await e.tlManage(Date.now()); assert.equal(api.calls.filter(c => c[0] === 'lim').length, 1, '다 산 뒤엔 다시 검');
  // 결과 모르는 주문 · 다른 주문이 도는 중
  const u = engine(); const q = pos(); u.e.st.positions.push(q); u.e._tlBooted = 1; u.e.st.orderIntents = [{ id: 'i1', side: 'bid', market: M }];
  await u.e.tlManage(Date.now()); assert.equal(u.api.calls.filter(c => c[0] === 'lim').length, 0);
  u.e.st.orderIntents = []; u.e.broker.busy = () => true; await u.e.tlManage(Date.now()); assert.equal(u.api.calls.filter(c => c[0] === 'lim').length, 0);
  u.e.broker.busy = () => false; await u.e.tlManage(Date.now()); assert.equal(u.api.calls.filter(c => c[0] === 'lim').length, 1);
});

test('검사 2-2: 💾 잔고 비교 중에 새로 걸릴 수 있는 보유 · 취소했지만 아직 안 풀린 코인도 빼서 기준량을 안 낮춤', async () => {
  const now = Date.now();
  const api = fakeApi({ free: 70, locked: 0 }); // 대표님 40 + 앱 30
  const { e } = engine({ api });
  const p = pos(); e.st.positions.push(p); e.st.coinBase = { [M]: { base: 40, at: now - 60e3, alertAt: 0 } };
  const t0 = e.api.ticker; e.api.ticker = async ms => { api.free = 40; api.locked = 30; return t0(ms); }; // 비교하는 사이 걸림
  e.prices = {}; await e.balanceCheck(now);
  assert.equal(e.st.coinBase[M].base, 40, '실전 중 걸 수 있는 보유 코인은 비교에서 뺌');
  const g = engine({ api: fakeApi({ free: 40, locked: 30 }), live: false }); const q = pos({ tl: { id: 'L1', m: M, px: 1021, qty: 30, at: now, fin: 1, st: 'cancel', fv: 0 } }); g.e.st.positions.push(q);
  g.e.st.coinBase = { [M]: { base: 40, at: now - 60e3, alertAt: 0 } }; await g.e.balanceCheck(now);
  assert.equal(g.e.st.coinBase[M].base, 40, '취소 확인 뒤 아직 안 풀림');
});

test('검사 2-3: 다시 켜짐 · 방금 보낸 결과 모르는 주문 기록은 지우지 않고 30초 뒤 다시 맞춤 (늦게 보이는 고아도 취소)', async () => {
  const now = Date.now(), api = fakeApi();
  const { e } = engine({ api }); e._tlNowF = () => now;
  e.st.tlReg = [{ u: '?', m: M, pid: 'gone', px: 1021, q: 30, at: now - 5e3 }];
  assert.equal(await e.tlBoot(), false); assert.equal(e.st.tlReg.length, 1, '기록 남김');
  api.wait = [{ uuid: 'LZ', side: 'ask', price: '1021', volume: '30', created_at: new Date(now - 5e3).toISOString() }]; api.ords.LZ = { ...api.wait[0], state: 'wait', executed_volume: '0', trades: [] };
  e._tlNowF = () => now + 40e3; assert.equal(await e.tlBoot(), true);
  assert.deepEqual(api.calls.filter(c => c[0] === 'cancel').map(c => c[1]), ['LZ'], '늦게 보인 고아 취소'); assert.equal(e.st.tlReg.length, 0);
});

// 🧱🔁 v228.265
const openN = async (e, n) => { for (let i = 0; i < n; i++) { const m = `KRW-T${i}`; e.prices[m] = 1000; e.st.positions.push(pos({ id: 't' + i, market: m, name: 'T' + i })); } await e.tlTick(1e12); };
test('v228.265 체결 확인: 걸린 주문 8개도 돌아가며 모두 봄 (앞 3개만 계속 X) · 한 번에 3개까지 · 목표에 닿은 것 먼저 · 닿은 게 많아도 나머지가 안 굶음', async () => {
  const { e, api } = engine(); await openN(e, 8); const seen = new Map();
  for (let k = 1; k <= 3; k++) { api.calls.length = 0; await e.tlTick(1e12 + k * 5e3); const o = api.calls.filter(c => c[0] === 'order'); assert.ok(o.length <= 3); for (const c of o) seen.set(c[1], 1); }
  assert.equal(seen.size, 8, '15초 안에 모두');
  const g = engine(); await openN(g.e, 8); for (let k = 1; k <= 3; k++) await g.e.tlTick(1e12 + k * 5e3);
  const last = g.e.st.positions.toSorted((a, b) => b.tl.pt - a.tl.pt)[0]; g.e.prices[last.market] = 1021; g.api.calls.length = 0; await g.e.tlTick(1e12 + 20e3);
  assert.ok(g.api.calls.some(c => c[0] === 'order' && c[1] === last.tl.id), '목표에 닿은 것 먼저');
  const h = engine(); await openN(h.e, 8); for (let i = 0; i < 4; i++) h.e.prices[`KRW-T${i}`] = 1021; const s2 = new Set();
  for (let k = 1; k <= 12; k++) { h.api.calls.length = 0; await h.e.tlTick(1e12 + k * 5e3); for (const c of h.api.calls) if (c[0] === 'order') s2.add(c[1]); }
  assert.equal(s2.size, 8, '굶는 주문 없음');
});
const part = (x, v) => Object.assign(x, { executed_volume: String(v), trades: [{ volume: String(v), funds: String(v * 1021) }], paid_fee: '1' });
test('v228.265 일부 체결: 남은 양이 5,000원 밑이면 취소 안 하고 기다려 마저 팜 · 5,000원 위면 예전처럼 · 손절은 바로 취소', async () => {
  const T0 = 1e12, run = async v => { const r = engine({ api: fakeApi({ free: 30 - v }) }), p = pos(); r.e.st.positions.push(p); r.e._tlNowF = () => T0 + 60e3; await r.e.tlTick(T0); part(r.api.ords[p.tl.id], v); for (const s of [5, 10, 15, 20]) await r.e.tlTick(T0 + s * 1e3); return { ...r, p }; };
  const a = await run(27); assert.ok(!a.api.calls.some(c => c[0] === 'cancel')); assert.equal(a.e.st.positions.length, 1); assert.equal(a.sells.length, 0);
  a.e.prices[M] = 1021; await a.e.close(a.p, 'target', 1021); assert.ok(!a.api.calls.some(c => c[0] === 'cancel'), '목표가 신호가 와도 취소 안 함'); assert.ok(!a.e.closing?.size);
  Object.assign(part(a.api.ords[a.p.tl.id], 30), { state: 'done' }); await a.e.tlTick(T0 + 30e3); assert.equal(a.e.st.positions.length, 0); assert.equal(J.trades().at(-1).why, 'target'); assert.equal(a.sells.length, 0);
  const b = await run(15); assert.ok(b.api.calls.some(c => c[0] === 'cancel')); assert.deepEqual(b.sells.map(s => s.qty), [15]); assert.equal(b.e.st.positions.length, 0);
  const c = await run(27); await c.e.close(c.p, 'stop', 985); assert.ok(c.api.calls.some(x => x[0] === 'cancel')); assert.equal(c.e.st.positions.length, 0);
});
test('v228.265 목표가 신호로 기다리는 사이 처음 일부 체결을 알아도 조각은 안 남김', async () => {
  const { e, api, sells } = engine(), p = pos(); e.st.positions.push(p); await e.tlTick(Date.now()); part(api.ords[p.tl.id], 27); e.prices[M] = 1021;
  await e.close(p, 'target', 1021); assert.ok(!api.calls.some(c => c[0] === 'cancel')); assert.equal(sells.length, 0); assert.equal(e.st.positions.length, 1); assert.ok(!e.closing.size);
});
test('v228.265 장부 비교: 걸린 매도로 이미 팔린 것을 아는 양은 빼고 봄 (가짜 경보 없음) · 진짜 모자라면 그대로', async () => {
  const { lotShort } = await import('../../app/js/lotbal.js'), acc = [{ currency: 'XRP', balance: '0', locked: '3' }];
  assert.equal(lotShort([pos({ tl: { px: 1021, pv: 27 } })], acc, { [M]: 1000 }).length, 0); assert.equal(lotShort([pos()], acc, { [M]: 1000 }).length, 1);
});
test('v228.265 빗썸 시세 실패를 바이낸스 실패로 안 적음', async () => {
  const { e } = engine(), f0 = globalThis.fetch, logs = []; e.log = t => logs.push(t); e.st.watch = { coins: [{ m: M }] };
  globalThis.fetch = async () => ({ ok: true, json: async () => [{ symbol: 'BTCUSDT', price: '60000' }, { symbol: 'XRPUSDT', price: '1' }] });
  e.bn = { markets: new Set(['BTC', 'XRP']), marketsAt: Date.now(), push() {} }; e.api.ticker = async () => { throw new Error('빗썸 오류 500'); };
  try { await assert.rejects(e.binancePoll(Date.now(), false), x => x.quiet === true && /빗썸 오류 500/.test(x.message)); } finally { globalThis.fetch = f0; }
  assert.ok(logs.some(t => /빗썸 시세를 못 받아/.test(t))); assert.ok(!logs.some(t => /바이낸스 시세 못 받음/.test(t)));
});

test('v228.265 조각이 걸려 있는 동안: 손익은 팔린 값으로 · 서버 대조·건강 검사 가짜 경보 없음 · 목표가 말 되풀이 없음 · 손절은 그대로', async () => {
  const { auditCompare } = await import('../../app/js/srvhost.js'), { balanceItem } = await import('../../app/js/health.js');
  const { e, api, said } = engine({ api: fakeApi({ free: 3 }) }), p = pos({ tl: { id: 'L9', m: M, px: 1021, qty: 30, at: Date.now(), pv: 27, pAt: Date.now() } }); e.st.positions.push(p); api.ords.L9 = part({ uuid: 'L9', state: 'wait', price: '1021', volume: '30' }, 27);
  const acc = [{ currency: 'XRP', balance: '0', locked: '3' }], P = { prices: { [M]: 1000 } };
  assert.ok(auditCompare([p], acc, P).ok); assert.equal(balanceItem([p], acc, P).coins, undefined); assert.ok(!auditCompare([{ ...p, tl: null }], acc, P).ok); assert.ok(balanceItem([{ ...p, tl: null }], acc, P).coins);
  e.prices[M] = 990; assert.ok(Math.abs(e.unrealized() - ((27 * 1021 + 3 * 990) * 0.9996 - p.cost)) < 1e-6);
  e.prices[M] = 1021; const n = said.length; for (let i = 0; i < 3; i++) { await e.fastCheck(p, 1021); await e.exitAct(p, 'target', 1021); await e.exitAct(p, 'partial', 1021); } assert.equal(said.length, n); assert.equal(api.calls.filter(c => c[0] === 'cancel').length, 0);
  e.prices[M] = 980; await e.fastCheck(p, 980); assert.ok(api.calls.some(c => c[0] === 'cancel'), '손절은 바로'); assert.equal(e.st.positions.length, 0);
});
