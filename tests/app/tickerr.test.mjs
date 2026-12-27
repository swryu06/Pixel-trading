// 🎯 v228.118 호가 단위 오류 고침 — 빗썸 실제 표 · 오류에서 배우기 · 바로 다시 걸기 · 호가 목록 칸 사이
//  서버 오류(실제): '솔라나 목표가 매도를 못 걸었어요 (빗썸 오류 400: 호가단위 호가단위를 잘못 입력하셨습니다. : 50)' ×6
//                    '비트웨이 … : 1' ×2  → 원인: tickOf 가 업비트 표(5만~10만 10원 · 100~1천 0.1원)였음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const TF = await import('../../app/js/tickfix.js');
const TA = await import('../../app/js/tickat.js');
const T = await import('../../app/js/tplimit.js');
const BT = await import('../../app/js/bithumb.js');
const AM = await import('../../app/js/acemore.js');
const EP = await import('../../app/js/execpick.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 빗썸 실제 원화 호가 단위 (2024~ · 오류 ': 50' · ': 1' 이 증거)
const REAL = p => (p >= 1e6 ? 1000 : p >= 5e5 ? 500 : p >= 1e5 ? 100 : p >= 5e4 ? 50 : p >= 1e4 ? 10 : p >= 5e3 ? 5 : p >= 100 ? 1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001);
const OLD = p => (p >= 2e6 ? 1000 : p >= 1e6 ? 500 : p >= 5e5 ? 100 : p >= 1e5 ? 50 : p >= 1e4 ? 10 : p >= 1e3 ? 1 : p >= 100 ? 0.1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001);
const onGrid = (px, t) => Math.abs(px / t - Math.round(px / t)) < 1e-6;
const ERR = t => Object.assign(new Error(`빗썸 오류 400: 호가단위 호가단위를 잘못 입력하셨습니다. : ${t}`), { status: 400, kind: 'api' });
// 예전 tlPrice (업비트 표) — 서버에서 난 오류 재현용
const oldPx = tg => { const t = OLD(tg); const d = Math.max(0, Math.ceil(-Math.log10(t) - 1e-9)); return +(Math.ceil(tg / t - 1e-9) * t).toFixed(d); };

test('재현: 예전 표로 만든 목표가 값은 빗썸이 거절 (솔라나 5만~10만 → 50 · 비트웨이 100~1천 → 1)', () => {
  const sol = oldPx(87312.4), bw = oldPx(312.34);
  assert.equal(sol, 87320); assert.ok(!onGrid(sol, REAL(sol)), '87,320 은 50원 칸이 아님 → ": 50"');
  assert.equal(bw, 312.4); assert.ok(!onGrid(bw, REAL(bw)), '312.4 는 1원 칸이 아님 → ": 1"');
  // 새 표: 처음부터 맞는 값
  assert.equal(T.tlPrice(87312.4), 87350); assert.equal(T.tlPrice(312.34) , 313);
});

test('표: 빗썸 실제 원화 호가 단위 (모든 칸 경계) · 새 칸은 예전 칸의 배수 · 0.1원 밑 거르기 표(tickFilt)는 그대로', () => {
  const cases = [[3e6, 1000], [1e6, 1000], [999999, 500], [5e5, 500], [499999, 100], [1e5, 100], [99999, 50], [5e4, 50], [49999, 10], [1e4, 10], [9999, 5], [5e3, 5], [4999, 1], [1e3, 1], [999, 1], [100, 1], [99.9, 0.01], [10, 0.01], [9.99, 0.001], [1, 0.001], [0.5, 0.0001], [0.02, 0.0001]];
  for (const [p, t] of cases) { assert.equal(TF.tickOf(p), t, `${p}`); assert.equal(AM.amTickSz(p), t, `aceMore ${p}`); }
  for (let i = 0; i < 2000; i++) { const p = 10 ** (Math.random() * 7 - 1); const n = TF.tickOf(p) / OLD(p); assert.ok(Math.abs(n - Math.round(n)) < 1e-9 && n >= 1, `${p}`); }
  assert.equal(TF.tickFilt(0.02), 1e-5); assert.equal(TF.tickFilt(0.0009), 1e-7); assert.equal(TF.tickFilt(150), 1);
});

test('오류 글 읽기: ": 50" · ": 1" · ": 0.01" · 다른 오류는 0', () => {
  assert.equal(TA.tickErr(ERR(50)), 50); assert.equal(TA.tickErr(ERR(1)), 1); assert.equal(TA.tickErr(ERR('0.01')), 0.01);
  assert.equal(TA.tickErr('빗썸 오류 400: invalid_price 호가 단위 : 500'), 500);
  assert.equal(TA.tickErr(new Error('빗썸 오류 400: 잔고 부족')), 0); assert.equal(TA.tickErr(null), 0); assert.equal(TA.tickErr(ERR('abc')), 0);
});

test('배우기 · tickAt = 표·배운 칸·호가 목록 중 넓은 칸 (같은 값 근처만 · 30일) · 값 맞추기 (팔기 위 · 사기 아래)', () => {
  TA.tickReset(); mem.clear();
  const now = Date.now();
  assert.equal(TA.tickAt('KRW-ZZ', 3000.4, now), 1);
  assert.equal(TA.tickLearn('KRW-ZZ', 5, 3001, now), true);
  assert.equal(TA.tickAt('KRW-ZZ', 3000.4, now), 5); assert.equal(TA.tickAt('KRW-ZZ', 2000, now), 5);
  assert.equal(TA.tickAt('KRW-ZZ', 1200, now), 1, '×½ 밖 → 표');
  assert.equal(TA.tickAt('KRW-ZZ', 3000, now + 31 * 864e5), 1, '30일 지나면 표');
  assert.equal(TA.tickAt('', 3000, now), 1); assert.equal(TA.tickAt('KRW-XX', 3000, now), 1);
  assert.deepEqual(Object.keys(JSON.parse(mem.get('pt.tickLearn') || '{}')), ['KRW-ZZ'], '저장됨');
  assert.equal(TA.tickLearn('KRW-ZZ', 500, 3000, now), false, '값의 5% 넘는 칸은 안 믿음');
  // 다시 읽어도 그대로 (저장)
  TA.tickReset(); assert.equal(TA.tickAt('KRW-ZZ', 3000.4, now), 5);
  // 호가 목록 칸 사이 (10분 · 1·5×10ⁿ 꼴만)
  const units = [0, 1, 2, 3, 4].map(i => ({ ask_price: 450 + i * 5, bid_price: 445 - i * 5 }));
  TA.tickSeenBook([{ market: 'KRW-BK', orderbook_units: units }], now);
  assert.equal(TA.tickAt('KRW-BK', 447, now), 5); assert.equal(TA.tickAt('KRW-BK', 447, now + 11 * 60e3), 1);
  TA.tickSeenBook([{ market: 'KRW-B3', orderbook_units: [0, 1, 2, 3, 4].map(i => ({ ask_price: 450 + i * 3, bid_price: 444 - i * 3 })) }], now);
  assert.equal(TA.tickAt('KRW-B3', 447, now), 1, '3원 칸은 이상한 값 → 안 씀');
  assert.equal(TA.pxTick(87312.4, 50), 87350); assert.equal(TA.pxTick(87312.4, 50, 'buy'), 87300); assert.equal(TA.pxTick(312.34, 1), 313); assert.equal(TA.pxTick(0.30000000000000004, 0.1), 0.3);
  // tlPrice: 코인을 주면 배운 칸으로 (목표 위로 0.25% 넘으면 0)
  assert.equal(T.tlPrice(3000.4, 'KRW-ZZ'), 3005); assert.equal(T.tlPrice(3000.4), 3001);
  TA.tickLearn('KRW-YY', 10, 3001, now); assert.equal(T.tlPrice(3008.2, 'KRW-YY'), 3010); assert.equal(T.tlPrice(3001.2, 'KRW-YY'), 0, '3010 은 +0.29% → 안 검');
  for (let i = 0; i < 300; i++) { const tg = 0.5 + Math.random() * 3e6, p = T.tlPrice(tg, 'KRW-RND'); if (p) { assert.ok(p >= tg && p / tg - 1 <= 0.0025 + 1e-12, `${tg} → ${p}`); assert.ok(onGrid(p, REAL(p)), `${p} 빗썸 칸`); } }
});

// 가짜 빗썸: 실제 칸(real)에 안 맞으면 400 ': t'
function fakeApi(real) {
  const calls = [], ords = {}; let n = 0;
  return {
    calls, ords,
    sellLimit: async (m, px, q) => { calls.push(['lim', m, px, q]); const t = real(px); if (!onGrid(px, t)) throw ERR(t); const u = `L${++n}`; ords[u] = { uuid: u, state: 'wait', side: 'ask', price: String(px), volume: String(q), executed_volume: '0', trades: [] }; return { uuid: u }; },
    cancel: async u => { calls.push(['cancel', u]); const x = ords[u]; if (x?.state === 'wait') x.state = 'cancel'; },
    order: async u => ({ ...ords[u] }),
    orders: async () => [],
    accounts: async () => [],
  };
}
function engine(api, M) {
  const logs = [];
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', feePct: 0.04, slippagePct: 0.1, capitalKRW: 1e6, tpLimit: 'auto', mfeTgt: 'off', deskLock: 'off' });
  e.st.kill = false; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.tlReg = []; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = api; e.log = s => logs.push(s);
  e.broker = { cashKRW: async () => 1e6, leftover: () => [], busy: () => false, seq: () => 0, sell: async () => ({}) };
  e._tlSleep = async () => {}; e._tlV = { v: 1, rows: [], st: { live: 1, liveAt: 1 } }; e.prices = { [M]: 1 };
  return { e, logs };
}
const pos = (M, name, entry, target, o = {}) => ({ id: 'p' + Math.random().toString(36).slice(2, 7), market: M, name, qty: 30, entry, cost: 30 * entry, stop: entry * 0.985, initStop: entry * 0.985, target, openedAt: Date.now() - 60e3, mode: 'live', scalp: true, via: 'desk', dk: { s: 1.5 }, ...o });

test('새 표: 솔라나·비트웨이 목표가가 처음부터 맞는 칸 → 거절 없음 (예전 표였으면 ": 50" · ": 1")', async () => {
  TA.tickReset(); mem.clear();
  for (const [M, nm, en, tg] of [['KRW-SOL', '솔라나', 86000, 87312.4], ['KRW-BWB', '비트웨이', 309, 312.34]]) {
    const api = fakeApi(REAL), { e, logs } = engine(api, M); const p = pos(M, nm, en, tg); e.st.positions.push(p);
    await e.tlManage(Date.now());
    assert.equal(api.calls.filter(c => c[0] === 'lim').length, 1, nm); assert.ok(p.tl?.id?.startsWith('L'), nm); assert.ok(onGrid(p.tl.px, REAL(p.tl.px)));
    assert.ok(!logs.some(l => /못 걸었어요/.test(l)), logs.join('\n'));
  }
});

test('빗썸이 표보다 넓은 칸을 요구하면: 오류에서 칸을 배우고 바로 한 번 더 (5분 안 기다림) · 콘솔 한 줄 · 다음부터 처음부터 맞는 값', async () => {
  TA.tickReset(); mem.clear();
  const M = 'KRW-NEW', real = px => (px >= 1000 && px < 5000 ? 5 : REAL(px)); // 표(1)보다 넓은 칸 (표가 또 바뀐 경우 대비)
  const api = fakeApi(real), { e, logs } = engine(api, M); const p = pos(M, '새코인', 2980, 3000.4); e.st.positions.push(p);
  await e.tlManage(Date.now());
  const lim = api.calls.filter(c => c[0] === 'lim');
  assert.deepEqual(lim.map(c => c[2]), [3001, 3005], '거절 → 배운 칸으로 바로 다시');
  assert.equal(p.tl.px, 3005); assert.ok(p.tl.id.startsWith('L')); assert.equal(p.tlNo, undefined, '5분 기다림 없음');
  assert.ok(logs.includes('🎯 새코인 호가 단위 5원 배움 → 다시 걸었어요'), logs.join('\n'));
  assert.ok(!logs.some(l => /못 걸었어요/.test(l)));
  assert.equal(e.st.tlReg.length, 1); assert.equal(e.st.tlReg[0].u, p.tl.id);
  assert.equal(JSON.parse(mem.get('pt.tickLearn'))[M].t, 5);
  // 다른 보유 (같은 코인 근처 값) → 처음부터 5원 칸
  assert.equal(T.tlPrice(3100.2, M), 3105);
});

test('다시 걸어도 안 되면 한 번만 (두 번째 거절은 평소처럼 5분 뒤) · 목표 위 0.25% 넘으면 다시 안 걸음', async () => {
  TA.tickReset(); mem.clear();
  const M = 'KRW-BAD', api = fakeApi(() => 7), { e, logs } = engine(api, M); const p = pos(M, '나쁜코인', 2980, 3000.4); e.st.positions.push(p);
  await e.tlManage(Date.now());
  assert.deepEqual(api.calls.filter(c => c[0] === 'lim').map(c => c[2]), [3001, 3003], '빗썸이 말한 칸(7)은 그대로 믿음 → 3003 (+0.09%)');
  assert.ok(p.tl?.id?.startsWith('L'));
  TA.tickReset(); mem.clear();
  const M2 = 'KRW-BAD2', a2 = fakeApi(() => 10), r2 = engine(a2, M2); const q = pos(M2, '먼코인', 2980, 3001.2); r2.e.st.positions.push(q);
  await r2.e.tlManage(Date.now());
  assert.deepEqual(a2.calls.filter(c => c[0] === 'lim').map(c => c[2]), [3002], '3010 은 +0.29% → 안 검');
  assert.equal(q.tl, undefined); assert.ok(q.tlNo > Date.now()); assert.ok(r2.logs.some(l => /목표가 매도를 못 걸었어요 \(빗썸 오류 400/.test(l)));
  // 다시 걸어도 거절 → 한 번만 시도 후 5분
  TA.tickReset(); mem.clear();
  let k = 0; const M3 = 'KRW-BAD3', a3 = fakeApi(() => 1); a3.sellLimit = async (m, px) => { a3.calls.push(['lim', m, px]); k++; throw ERR(5); };
  const r3 = engine(a3, M3); const w = pos(M3, '고집코인', 2980, 3000.4); r3.e.st.positions.push(w);
  await r3.e.tlManage(Date.now());
  assert.equal(k, 2); assert.equal(w.tl, undefined); assert.ok(w.tlNo > Date.now()); assert.equal(r3.e.st.tlReg.length, 0);
  assert.ok(!r3.logs.some(l => /배움 → 다시 걸었어요/.test(l)));
});

test('빗썸 주문 글: 지정가 거절에서 배움 (사기·팔기) · 값 글에 지수·찌꺼기 없음 · 호가 받으면 칸 사이 기록', async () => {
  TA.tickReset(); mem.clear();
  const b = new BT.Bithumb({ key: 'k', secret: 's' }); const bodies = [];
  b._do = async (method, path, o = {}) => { if (path === '/v1/orderbook') return [{ market: 'KRW-OB', orderbook_units: [0, 1, 2, 3, 4].map(i => ({ ask_price: 4500 + i * 5, bid_price: 4495 - i * 5 })) }]; bodies.push(o.body); throw ERR(5); };
  await assert.rejects(b.sellLimit('KRW-S1', 3001, 1), /호가단위/); assert.equal(TA.tickAt('KRW-S1', 3001), 5);
  await assert.rejects(b.buyLimit('KRW-B1', 2999, 1), /호가단위/); assert.equal(TA.tickAt('KRW-B1', 2999), 5);
  assert.equal(bodies[0].price, '3001');
  await b.orderbook(['KRW-OB']); assert.equal(TA.tickAt('KRW-OB', 4495), 5);
  assert.equal(BT.fmtPx(1e-7), '0.0000001'); assert.equal(BT.fmtPx(0.1 + 0.2), '0.3'); assert.equal(BT.fmtPx(87350), '87350'); assert.equal(BT.fmtPx(312.4), '312.4');
  // 승우 매수 방식: 호가 넓으면 한 칸 위 → 배운 칸·호가 목록 칸
  const bk = EP.bookOf({ market: 'KRW-S1', bid: 3000, ask: 3030 }); assert.equal(bk.tick, 5); assert.equal(bk.spT, 6);
});

test('연결: tplimit·techrun 은 코인 칸(tickAt)으로 · 고정 파일(engine·broker·exitx·notify·labhr)은 안 바뀜 · sw · README', () => {
  const tl = read('app/js/tplimit.js'), tr = read('app/js/techrun.js');
  assert.match(tl, /tlWant\(p\) \{ return \{ px: tlPrice\(p\.target, p\.market\)/);
  assert.equal((tr.match(/tlPrice\([^)]*, p\.market\)/g) || []).length, 4); // 🎯 v228.121 ④ 본전 지정가도 코인 칸으로
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  assert.ok(!/tickat/.test(read('app/js/broker.js'))); assert.ok(!/tickat/.test(read('app/js/exitx.js')));
  assert.ok(read('app/sw.js').includes("'js/tickat.js'"));
  assert.match(read('app/README.md'), /## v228\.\d+ 🎯 호가 단위 오류 고침 \(오류에서 배우기 · 바로 다시 걸기\)/);
});

test('검토: 오류 글 "1,000" · 얇은 호가 목록(빈 칸 많음)은 칸을 넓게 잘못 안 봄 (최대공약수) · 팔 이유 바뀌면 다시 안 걺', async () => {
  assert.equal(TA.tickErr('빗썸 오류 400: 호가단위를 잘못 입력하셨습니다. : 1,000'), 1000);
  assert.equal(TA.tickErr('빗썸 오류 400 (주문 12345): 호가단위를 잘못 입력하셨습니다. : 50'), 50, '주문 번호가 아니라 칸');
  TA.tickReset(); mem.clear();
  const now = Date.now();
  // 진짜 칸 50 · 목록엔 100 간격이 대부분 (가장 좁은 사이도 100) · 그래도 50 배수 값이 하나라도 있으면 50
  const ps = [87400, 87500, 87600, 87750, 87900, 88000], bs = [87300, 87200, 87100, 87000, 86900, 86800];
  const units = ps.map((a, i) => ({ ask_price: a, bid_price: bs[i] }));
  assert.equal(TA.bookGcd(units), 50); TA.tickSeenBook([{ market: 'KRW-SP', orderbook_units: units }], now);
  assert.equal(TA.tickAt('KRW-SP', 87310, now), 50); assert.equal(T.tlPrice(87312, 'KRW-SP'), 87350);
  // 모두 1000 배수인 얇은 목록 (표 50 의 10배 넘음) → 안 씀
  const u2 = [0, 1, 2, 3].map(i => ({ ask_price: 88000 + i * 1000, bid_price: 87000 - i * 1000 }));
  assert.equal(TA.bookGcd(u2), 0); TA.tickSeenBook([{ market: 'KRW-TH', orderbook_units: u2 }], now);
  assert.equal(TA.tickAt('KRW-TH', 87310, now), 50); assert.ok(T.tlPrice(87312, 'KRW-TH') > 0, '목표가 매도가 사라지지 않음');
  assert.equal(TA.bookGcd([{ ask_price: 1, bid_price: 1 }]), 0, '값이 적으면 모름');
  // 팔 이유가 바뀌면 (나눠 팔기 → 전부) 다른 값·양으로 섞어 다시 걸지 않음
  TA.tickReset(); mem.clear();
  const M = 'KRW-WHY', api = fakeApi(px => (px >= 1000 && px < 5000 ? 5 : REAL(px))), { e } = engine(api, M); const p = pos(M, '이유코인', 2980, 3000.4); e.st.positions.push(p);
  e.tlWant = () => ({ px: 3005, qty: +p.qty, why: 'target' });
  const r = await e.tlPlace(p, 3001, Date.now(), +p.qty / 2, 'partial');
  assert.equal(r, null); assert.equal(api.calls.filter(c => c[0] === 'lim').length, 1); assert.ok(p.tlNo > Date.now());
});
