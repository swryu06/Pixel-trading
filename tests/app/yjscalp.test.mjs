// 🎯 v228.133 유진 스캘핑 3종: 💱 지정가 먼저 · 🔥 불붙은 코인 집중 · 👥 성적표 ⚡ 스캘핑 칸
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const M = await import('../../app/js/tkmaker.js');
const H = await import('../../app/js/tkhot.js');
const TR = await import('../../app/js/techrun.js');
const TL = await import('../../app/js/techlanes.js');
const RC = await import('../../app/js/routecard.js');
const RF = await import('../../app/js/labrf.js');
const UI = await import('../../app/js/settingsui.js');
const BK = await import('../../app/js/backup.js');
const { Broker } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T00:00:30Z'), MIN = 60e3;
const fresh = () => { mem.clear(); M.mkReset(); TR.tkReset(); RF.rfReset(); RF.rfArm(null); };
const B = o => new TextEncoder().encode(JSON.stringify(o)).length;

// ── 💱 순수 ─────────────────────────────────────────────────────────────
test('💱 값 고르기 · 모드 · 묶음 (돌파·추세 빼고)', () => {
  assert.deepEqual(M.mkPrice(1000, 1001, 1), { p: 1000, inside: 0 });
  assert.deepEqual(M.mkPrice(1000, 1002, 1), { p: 1000, inside: 0 }, '2칸이면 매수호가');
  assert.deepEqual(M.mkPrice(1000, 1003, 1), { p: 1001, inside: 1 }, '3칸↑ → 한 칸 위');
  assert.equal(M.mkMode({}), 'auto'); assert.equal(M.mkMode({ tkMaker: 'x' }), 'auto'); assert.equal(M.mkMode({ tkMaker: 'off' }), 'off');
  assert.equal(M.mkSec({}), 20); assert.equal(M.mkSec({ tkMakerSec: 15 }), 15); assert.equal(M.mkSec({ tkMakerSec: 7 }), 20);
  for (const f of ['dip', 'sup', 'book', 'mkt']) assert.ok(M.mkFam(f), f);
  for (const f of ['brk', 'trend']) assert.equal(M.mkFam(f), false, f);
});

test('💱 그림자 사졌나: 신호 뒤 T초 체결만 (전 거래 안 셈) · 목록이 못 닿으면 모름', () => {
  const a = T0, p = 1000;
  assert.equal(M.mkFillOf([{ t: a - 5e3, p: 990 }, { t: a + 3e3, p: 1001 }], a, 20, p), 0, '신호 전 싼 거래는 안 셈');
  assert.equal(M.mkFillOf([{ t: a - 5e3, p: 1001 }, { t: a + 3e3, p: 999 }], a, 20, p), 1);
  assert.equal(M.mkFillOf([{ t: a - 5e3, p: 1001 }, { t: a + 3e3, p: 1000 }], a, 20, p), 0, '매수호가 그 값 거래는 줄 뒤라 안 사짐');
  assert.equal(M.mkFillOf([{ t: a - 5e3, p: 1001 }, { t: a + 3e3, p: 1001 }], a, 20, 1001, 1), 1, '한 칸 위면 그 값도 사짐');
  assert.equal(M.mkFillOf([{ t: a - 5e3, p: 1001 }, { t: a + 25e3, p: 990 }], a, 20, p), 0, 'T초 뒤 거래는 안 셈');
  assert.equal(M.mkFillOf([{ t: a + 2e3, p: 1001 }, { t: a + 4e3, p: 1002 }], a, 20, p), null, '목록이 신호 때까지 못 닿음 → 모름');
  assert.equal(M.mkFillOf([], a, 20, p), null);
});

// 1분봉 열 (분 번호 t)
const bars = (t0, rows) => ({ n: rows.length, t: rows.map((_, i) => t0 + i), h: rows.map(r => r[0]), l: rows.map(r => r[1]), c: rows.map(r => r[2]) });
test('💱 그림자 채점: 다음 1분봉부터 (미래 안 봄) · 지정가판 − 시장가판 · 안 사지면 0 − 시장가판', async () => {
  fresh();
  const cfg = {}, now = T0 + 5e3, s = { id: 'rsi', m: 'KRW-A', at: T0, j0t: Math.floor(T0 / MIN) }, ob = { bid: 1000, ask: 1002, at: T0, tk: 1 }, plan = { tg: 1, sl: 0.5, mm: 3 };
  const r = M.mkSeen(cfg, s, 'dip', ob, plan, now);
  assert.ok(r); assert.equal(r.a, now); assert.equal(r.j0t, Math.floor(now / MIN) + 1, '채점은 지금 다음 1분봉부터'); assert.equal(r.p, 1000); assert.equal(r.k, 1002);
  assert.equal(M.mkSeen(cfg, s, 'dip', ob, plan, now), null, '같은 신호 두 번 안 적음');
  assert.equal(M.mkSeen(cfg, { ...s, id: 'ema' }, 'trend', ob, plan, now), null, '추세는 안 적음');
  assert.equal(M.mkSeen({ tkMaker: 'off' }, { ...s, id: 'bb' }, 'dip', ob, plan, now), null, '끔');
  assert.equal(M.mkSeen(cfg, { ...s, id: 'bb' }, 'dip', { ...ob, at: T0 - 5 * MIN }, plan, now), null, '낡은 호가');
  const r2 = M.mkSeen(cfg, { ...s, id: 'bb', m: 'KRW-B' }, 'dip', ob, plan, now);
  let tq = 0; const eng = { api: { ticks: async m => { tq++; return m === 'KRW-A' ? [{ timestamp: now - 3e3, trade_price: 1001 }, { timestamp: now + 4e3, trade_price: 999 }] : [{ timestamp: now - 3e3, trade_price: 1001 }, { timestamp: now + 4e3, trade_price: 1001 }]; } } };
  await M.mkStep(eng, () => null, now + 10e3); assert.equal(r.f, undefined, 'T초 전엔 안 봄'); assert.equal(tq, 0);
  await M.mkStep(eng, () => null, now + 22e3); assert.equal(r.f, 1);
  await M.mkStep(eng, () => null, now + 23e3); assert.equal(r2.f, 0);
  // 앞 봉(신호 분)은 엄청 낮아도 안 씀 · 다음 봉부터: 시장가 1002×1.0005 · 지정가 1000 · 목표 +1%
  const t0 = r.j0t - 1, Sb = bars(t0, [[1003, 900, 1000], [1004, 999, 1003], [1006, 1001, 1005], [1011, 1004, 1010]]);
  const getS = () => Sb;
  await M.mkStep(eng, getS, now + 30e3);
  assert.equal(r.r, 1); assert.ok(r.mk > r.mt, '지정가판이 낫다'); assert.equal(r.d, Math.round((r.mk - r.mt) * 1e3) / 1e3);
  assert.equal(r.mk, M.mkOut({ ...Sb, n: 4 }, 1, 1000, plan)); assert.equal(r.mt, M.mkOut(Sb, 1, 1002 * 1.0005, plan));
  assert.equal(r2.r, 1); assert.equal(r2.mk, 0); assert.equal(r2.d, Math.round(-r2.mt * 1e3) / 1e3, '안 사지면 0 − 시장가판');
  // 봉이 모자라면 기다림
  const r3 = M.mkSeen(cfg, { ...s, id: 'vwap' }, 'dip', ob, { tg: 1, sl: 0.5, mm: 30 }, now); r3.f = 1;
  await M.mkStep(eng, getS, now + 31e3); assert.equal(r3.r, undefined);
  await M.mkStep(eng, getS, now + 80 * MIN); assert.equal(r3.x, 1, '늦은 줄은 끝냄 (증명에서 뺌)');
  // 체결 조회 한도: 1분 4번
  const st = M.mkLoad(); st.B = []; let ok = 0; for (let i = 0; i < 6; i++) ok += M.mkBudget(st, now) ? 1 : 0; assert.equal(ok, 4); assert.equal(M.mkBudget(st, now + 61e3), true);
});

// ── 💱 증명 · 되돌림 ─────────────────────────────────────────────────────
const shadowRows = (n, d = i => 0.05 + (i % 3) * 0.02, coins = 9) => Array.from({ length: n }, (_, i) => ({ a: T0 + i * 3 * 3600e3, m: `KRW-C${i % coins}`, i: 'rsi', p: 1000, k: 1002, tg: 1, sl: 0.5, mm: 30, j0t: 0, T: 20, f: 1, r: 1, d: d(i) }));
test('💱 증명: 30줄 · 평균 > 0 · t > 1.5 · 🧮 심판(tk:maker) → 실전 · 실전 20번 평균 < 0 → 되돌림 (다시 증명)', () => {
  fresh();
  const st = M.mkLoad(); st.rows.push(...shadowRows(29));
  const said = [];
  assert.equal(M.mkJudge({}, T0 + 4 * 864e5, st, t => said.push(t)), 'shadow', '29줄');
  st.rows.push(...shadowRows(1));
  // 심판 무장: 코인 3개뿐이면 보류
  fresh(); const s2 = M.mkLoad(); s2.rows.push(...shadowRows(40, undefined, 3)); RF.rfArm(() => ({ refGate: 'on' }));
  assert.equal(M.mkJudge({}, T0 + 5 * 864e5, s2), 'shadow', '🧮 심판 보류 (코인 3개)'); assert.equal(s2.live, 0);
  assert.match(RF.refWhy('tk:maker'), /코인 3개/);
  RF.rfArm(null);
  fresh(); const s3 = M.mkLoad(); s3.rows.push(...shadowRows(30));
  assert.equal(M.mkProof(s3).ok, true);
  assert.equal(M.mkJudge({ tkMaker: 'shadow' }, T0 + 5 * 864e5, s3), 'shadow', '⚙ 기록만이면 실전 안 감');
  const now = T0 + 5 * 864e5;
  assert.equal(M.mkJudge({}, now, s3, t => said.push(t)), 'live'); assert.equal(s3.live, 1); assert.ok(M.mkUse({}, 'dip', s3)); assert.equal(M.mkUse({}, 'brk', s3), false); assert.equal(M.mkUse({ tkMaker: 'shadow' }, 'dip', s3), false);
  assert.match(said.at(-1), /증명됨/);
  // 실전 줄 19번 손해 → 그대로 · 20번 → 되돌림
  for (let i = 0; i < 19; i++) s3.rows.push({ a: now + (i + 1) * MIN, m: 'KRW-A', i: 'rsi', L: 1, q: 0, sv: 0, k: 1002, p: 1000, tg: 1, sl: 0.5, mm: 30, j0t: 0, T: 20, r: 1, d: -0.1 });
  assert.equal(M.mkJudge({}, now + 30 * MIN, s3), 'live');
  s3.rows.push({ a: now + 21 * MIN, m: 'KRW-A', i: 'rsi', L: 1, q: 0, k: 1002, r: 1, d: -0.1 });
  assert.equal(M.mkJudge({}, now + 31 * MIN, s3, t => said.push(t)), 'shadow'); assert.equal(s3.live, 0); assert.equal(s3.from, now + 31 * MIN);
  assert.equal(M.mkProof(s3).n, 0, '되돌린 뒤 새 그림자 줄로 다시 증명'); assert.match(said.at(-1), /되돌림/);
  // 저장 → 다시 읽기
  M.mkReset(); const back = M.mkLoad(); assert.equal(back.live, 0); assert.equal(back.from, now + 31 * MIN);
});

// ── 💱 실전 주문 (진짜 브로커 · 가짜 빗썸) ─────────────────────────────
function fakeApi({ fill = 0, state = 'cancel', ob = true } = {}) {
  const calls = [], ords = {}; let n = 0, cx = new Set();
  const api = {
    calls,
    accounts: async () => [{ currency: 'KRW', balance: '1000000' }],
    orderbook: async () => { if (!ob) throw new Error('호가 못 읽음'); return [{ orderbook_units: [{ bid_price: 1000, ask_price: 1002 }] }]; },
    buyLimit: async (m, price, vol) => { const u = 'L' + ++n; calls.push(['limit', price, vol]); ords[u] = { price, vol }; return { uuid: u }; },
    buyMarketKRW: async (m, krw) => { calls.push(['market', krw]); ords.M = { price: 1003, vol: krw / 1003 }; return { uuid: 'M' }; },
    order: async u => { const o = ords[u]; const st = u === 'M' ? 'done' : state === 'wait' && !cx.has(u) ? 'wait' : 'cancel'; const v = u === 'M' ? o.vol : fill * o.vol; return { state: st, price: String(o.price), trades: v ? [{ volume: String(v), funds: String(v * o.price) }] : [], paid_fee: '0' }; },
    cancel: async u => { calls.push(['cancel', u]); cx.add(u); },
  };
  return api;
}
function liveEng(api, cfg0 = {}) {
  const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, ...cfg0 }, st = { positions: [] };
  const eng = { cfg, st, api, log: () => {}, orderNo: () => '' };
  eng.broker = new Broker(api, cfg, { state: () => st, save: () => {} });
  eng.broker.preOrder = (m, plan) => eng.orderNo(m, plan);
  M.mkInstall(eng);
  return eng;
}
const MKP = { maker: { T: 20, skip: true, inside: false, yj: 1 }, maxMove: 0.3 };
test('💱 실전: 조금 사지면 산 만큼만 (매도호가·시장가로 안 쫓음) · 주문 id 저장 → 끝나면 지움', { timeout: 20000 }, async () => {
  fresh();
  const api = fakeApi({ fill: 0.4 }), eng = liveEng(api);
  assert.equal(M.mkInstall(eng), false, '한 번만');
  M.mkBegin(eng, { m: 'KRW-A', p: 1000 });
  assert.deepEqual(M.mkLoad().pend.m, 'KRW-A');
  const f = await eng.broker.buy(eng.st, 'KRW-A', 100000, 1000, MKP);
  assert.deepEqual(api.calls.map(c => c[0]), ['limit'], '지정가 하나만');
  assert.equal(api.calls[0][1], 1000);
  const c = M.mkCur(); assert.equal(c.uuid, 'L1'); assert.ok(c.vol > 0); assert.equal(M.mkLoad().pend.uuid, 'L1', '걸린 주문 id 저장');
  assert.ok(Math.abs(f.qty - 0.4 * c.vol) < 1e-6, '산 만큼만'); assert.equal(f.mk.cut, 'last');
  M.mkEndCur(); assert.equal(M.mkCur(), null); assert.equal(M.mkLoad().pend, null);
  // 예전 방식(yj 아님)은 남은 돈을 매도호가 지정가로 마저 삼 (비교)
  const api2 = fakeApi({ fill: 0.4 }), e2 = liveEng(api2);
  await e2.broker.buy(e2.st, 'KRW-A', 100000, 1000, { maker: { T: 20, skip: true } });
  assert.deepEqual(api2.calls.map(x => x[0]).slice(0, 2), ['limit', 'limit'], '예전: 남은 돈을 매도호가로 쫓음');
});
test('💱 실전: 하나도 안 사지면 안 삼 · 호가를 못 읽어도 시장가로 안 쫓음 · 다 사지면 그대로', { timeout: 20000 }, async () => {
  fresh();
  const api = fakeApi({ fill: 0 }), eng = liveEng(api);
  M.mkBegin(eng, { m: 'KRW-A', p: 1000 });
  await assert.rejects(eng.broker.buy(eng.st, 'KRW-A', 100000, 1000, MKP), e => e.makerMiss === true);
  assert.deepEqual(api.calls.map(c => c[0]), ['limit']); M.mkEndCur();
  const a2 = fakeApi({ ob: false }), e2 = liveEng(a2);
  M.mkBegin(e2, { m: 'KRW-A', p: 1000 });
  await assert.rejects(e2.broker.buy(e2.st, 'KRW-A', 100000, 1000, MKP), e => e.nofill === true && e.makerMiss === true);
  assert.ok(!a2.calls.some(c => c[0] === 'market'), '시장가 없음'); M.mkEndCur();
  const a3 = fakeApi({ fill: 1 }), e3 = liveEng(a3);
  M.mkBegin(e3, { m: 'KRW-A', p: 1000 });
  const f = await e3.broker.buy(e3.st, 'KRW-A', 100000, 1000, MKP); assert.deepEqual(a3.calls.map(c => c[0]), ['limit']); assert.ok(Math.abs(f.qty - M.mkCur().vol) < 1e-9); M.mkEndCur();
  // 다른 코인 주문은 그대로
  const a4 = fakeApi(), e4 = liveEng(a4); M.mkBegin(e4, { m: 'KRW-A', p: 1000 });
  await e4.broker.buy(e4.st, 'KRW-B', 100000, 1000, {}); assert.ok(a4.calls.some(c => c[0] === 'market' || c[0] === 'limit')); M.mkEndCur();
});
test('💱 실전: 새 매수 멈춤이면 기다리는 중에도 걸린 주문 취소 (취소 확인 · 산 만큼만)', { timeout: 20000 }, async () => {
  fresh();
  const api = fakeApi({ fill: 0.5, state: 'wait' }), eng = liveEng(api);
  M.mkBegin(eng, { m: 'KRW-A', p: 1000 }); eng.st.kill = true;
  const t = Date.now();
  const f = await eng.broker.buy(eng.st, 'KRW-A', 100000, 1000, MKP);
  assert.ok(Date.now() - t < 8000, '20초 안 기다림');
  assert.ok(api.calls.some(c => c[0] === 'cancel' && c[1] === 'L1'));
  assert.equal(api.calls.filter(c => c[0] === 'limit').length, 1); assert.ok(f.qty > 0);
  M.mkEndCur();
});
test('💱 다시 켜짐: 저장된 걸린 주문 취소 확인 · id 없으면 그 코인·그 값 주문만 · 확인 못 하면 다음에', async () => {
  fresh();
  const at = Date.now();
  S.save('tkMakerSt', { rows: [], e: [], pend: { m: 'KRW-A', p: 1000, at, uuid: 'X' } }); M.mkReset();
  const calls = [], api = { cancel: async u => calls.push(['cancel', u]), order: async () => ({ state: 'cancel' }) };
  const eng = { cfg: { mode: 'live' }, st: {}, api, broker: { live: true, api }, log: () => {} };
  assert.equal(await M.mkBoot(eng, { sleep: async () => {} }), 'ok'); assert.deepEqual(calls, [['cancel', 'X']]); assert.equal(M.mkLoad().pend, null);
  assert.equal(M.mkLoad().e.at(-1)[2], 4, '성적표엔 안 셈 (결과 모름 줄)');
  S.save('tkMakerSt', { rows: [], e: [], pend: { m: 'KRW-A', p: 1000, at } }); M.mkReset(); calls.length = 0;
  api.orders = async () => [{ uuid: 'Y', side: 'bid', price: '1000', created_at: new Date(at).toISOString() }, { uuid: 'Z', side: 'bid', price: '1500', created_at: new Date(at).toISOString() }, { uuid: 'W', side: 'ask', price: '1000', created_at: new Date(at).toISOString() }];
  assert.equal(await M.mkBoot(eng, { sleep: async () => {} }), 'ok'); assert.deepEqual(calls, [['cancel', 'Y']]);
  S.save('tkMakerSt', { rows: [], e: [], pend: { m: 'KRW-A', p: 1000, at, uuid: 'Q' } }); M.mkReset();
  api.order = async () => ({ state: 'wait' });
  assert.equal(await M.mkBoot(eng, { sleep: async () => {} }), 'retry'); assert.equal(M.mkLoad().pend.uuid, 'Q', '확인 못 하면 기록 남김');
  // 모의는 걸린 주문이 없으니 바로 지움
  M.mkReset(); assert.equal(await M.mkBoot({ broker: { live: false } }), 'ok');
});

// ── 💱 tkTry 고리 ───────────────────────────────────────────────────────
function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {},
    api: { candles: async () => [], orderbook: async () => { calls.push('ob'); return o.ob || []; }, ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), polls: [], broker: { live: false },
    ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} },
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a, M.mkLoad().pend]); const u = onBuy?.(); if (o.miss) { u?.(); return { no: 'x', miss: true }; } return { pos: { id: 'n', entry: 2999, qty: 1 } }; },
  };
  return { eng, calls };
}
const Rt = () => ({ U: ['KRW-A'], ob: { 'KRW-A': { bid: 3000, ask: 3001.5, sp: 0.05, at: T0, depth: 1e8 } }, famAt: {}, coinAt: {}, B: {} });
test('💱 tkTry: 증명 뒤 되돌림 기술만 지정가 ⚙초 (yj) · 추세는 예전 30초 · 걸린 동안 기록 · 못 삼·달아남 기록 · 성적표 줄', async () => {
  fresh(); M.mkLoad().live = 1;
  const { eng, calls } = fakeEng({ cfg: { tkMakerSec: 15 } });
  const r = await TR.tkTry(eng, TR.tkLoad(), Rt(), { id: 'rsi', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'x' }, T0 + 1000);
  assert.ok(r.pos);
  const [, a, pend] = calls.find(c => c[0] === 'buy');
  assert.equal(a.maker.T, 15); assert.equal(a.maker.yj, 1); assert.equal(a.maker.skip, true); assert.equal(typeof a.maker.paperFill, 'function');
  assert.equal(pend.m, 'KRW-A', '걸린 동안 저장'); assert.equal(M.mkLoad().pend, null, '끝나면 지움'); assert.equal(M.mkCur(), null);
  assert.ok(calls.some(c => c[0] === 'say' && /💱 지정가 15초만/.test(c[2])));
  const e = M.mkLoad().e.at(-1); assert.equal(e[1], 'tk:rsi'); assert.equal(e[2], 0); assert.equal(e[3], -0.033, '실제 슬리피지 (산 값 ÷ 정한 값 − 1)');
  const L = M.mkLoad().rows.at(-1); assert.equal(L.L, 1); assert.equal(L.q, 1); assert.ok(L.sv > 0, '시장가판보다 아낌');
  // 추세 기술 → 예전
  const f2 = fakeEng(); await TR.tkTry(f2.eng, TR.tkLoad(), Rt(), { id: 'ema', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'x' }, T0 + 1000);
  const a2 = f2.calls.find(c => c[0] === 'buy')[1]; assert.equal(a2.maker.T, 30); assert.equal(a2.maker.yj, undefined); assert.equal(f2.calls.find(c => c[0] === 'buy')[2], null);
  // 못 삼 · 지금 매수호가가 +0.3% 넘게 → 달아남
  const f3 = fakeEng({ miss: true, ob: [{ orderbook_units: [{ bid_price: 3015, ask_price: 3016 }] }] });
  const r3 = await TR.tkTry(f3.eng, TR.tkLoad(), Rt(), { id: 'bb', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'x' }, T0 + 1000);
  assert.equal(r3.miss, true); assert.equal(M.mkLoad().e.at(-1)[2], 2); assert.ok(f3.calls.some(c => c[0] === 'say' && /못 삼·달아남/.test(c[2])));
  assert.equal(M.mkLoad().rows.at(-1).q, 0);
  const f4 = fakeEng({ miss: true, ob: [{ orderbook_units: [{ bid_price: 3001, ask_price: 3002 }] }] });
  await TR.tkTry(f4.eng, TR.tkLoad(), Rt(), { id: 'stoch', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'x' }, T0 + 1000);
  assert.equal(M.mkLoad().e.at(-1)[2], 1, '못 삼');
  // 증명 전이면 예전 그대로 (되돌림 기술도 30초) · 그래도 성적표 줄은 셈
  fresh(); const f5 = fakeEng(); await TR.tkTry(f5.eng, TR.tkLoad(), Rt(), { id: 'rsi', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'x' }, T0 + 1000);
  assert.equal(f5.calls.find(c => c[0] === 'buy')[1].maker.T, 30); assert.equal(M.mkLoad().e.length, 1); assert.equal(M.mkLoad().rows.length, 0, '실전 줄 없음');
});

// ── 🔥 불붙은 코인 집중 ──────────────────────────────────────────────────
// 1분마다 polls: base 원/분 → 마지막 5분 hot 원/분
function polls(now, spec, mins = 60) {
  const out = [], acc = {};
  for (let k = mins; k >= 0; k--) {
    const at = now - k * MIN, o = {};
    for (const [m, [base, hot]] of Object.entries(spec)) { acc[m] = (acc[m] || 0) + (k < 5 ? hot : base); o[m] = acc[m]; }
    out.push({ at, acc: o, px: Object.fromEntries(Object.keys(spec).map(m => [m, 1000])) });
  }
  return out;
}
test('🔥 고르기: 5분 거래대금 ≥ 1시간 평균 × 3 · 5분 3천만 원↑ · 최대 3 · 20분 · 스테이블 뺌', () => {
  const now = T0 + 2 * 3600e3;
  const P = polls(now, { 'KRW-A': [2e6, 1e7], 'KRW-B': [2e6, 4e6], 'KRW-C': [1e5, 1e6], 'KRW-D': [1e6, 2e7], 'KRW-E': [1e6, 1.5e7], 'KRW-F': [3e6, 1.2e7], 'KRW-USDT': [1e6, 9e7] });
  const st = H.hfStats(P, now);
  assert.equal(st['KRW-A'].x, 5); assert.equal(st['KRW-B'].x, 2);
  const pk = H.hfPick(st, [], now);
  assert.deepEqual(pk.map(c => c.m), ['KRW-D', 'KRW-E', 'KRW-A'], '배수 큰 순 · 3개 · C 는 거래 적음 · B 는 2배 · USDT 뺌');
  const keep = H.hfPick(st, [{ m: 'KRW-Z', at: now - 19 * MIN, x: 9 }], now); assert.deepEqual(keep.map(c => c.m), ['KRW-Z', 'KRW-D', 'KRW-E'], '20분 안은 그대로');
  assert.deepEqual(H.hfPick(st, [{ m: 'KRW-Z', at: now - 21 * MIN }], now).map(c => c.m), ['KRW-D', 'KRW-E', 'KRW-A'], '20분 지나면 뺌');
  assert.deepEqual(H.hfPick(st, [], now, { no: m => (m === 'KRW-D' ? '유의' : '') }).map(c => c.m), ['KRW-E', 'KRW-A', 'KRW-F']);
  assert.deepEqual(H.hfPick(H.hfStats(P.slice(-10), now), [], now), [], '30분 자료가 모자라면 안 고름');
  const Bd = {}; let n = 0; for (let i = 0; i < 20; i++) n += H.hfBudget(Bd, now) ? 1 : 0; assert.equal(n, H.HF.reqMin); assert.equal(H.hfBudget(Bd, now + 61e3), true);
  assert.equal(H.hfBusy({ codeIn: 'KRW-A' }), '주문 도는 중'); assert.equal(H.hfBusy({}), '');
});
test('🔥 tkRun: 집중 코인은 코인 목록에 · 15초마다 호가 (그 코인만) · 바쁘면 건너뜀 · 카드 🔥 집중 · 신호 집중/보통 셈', async () => {
  fresh();
  const now = T0 + 2 * 3600e3, spec = { 'KRW-A': [5e7, 5e7], 'KRW-H': [1e6, 2e7] };
  const ob = [];
  const eng = { cfg: { mode: 'dry', techLanes: 'shadow' }, st: { positions: [], day: {} }, prices: {}, names: {}, polls: polls(now, spec), ph: () => ({ phase: 'trade' }), log: () => {},
    api: { candles: async () => [], orderbook: async ms => { ob.push([...ms]); return []; }, ticks: async () => [] } };
  eng.__tk = TR.tkRt();
  await TR.tkRun(eng, now);
  assert.deepEqual(eng.__tk.hf.c.map(c => c.m), ['KRW-H']); assert.ok(eng.__tk.U.includes('KRW-H'));
  assert.equal(ob.length, 1, '1분 묶음 호가 (집중 코인 포함)'); assert.ok(ob[0].includes('KRW-H'));
  await TR.tkRun(eng, now + 5e3); assert.equal(ob.length, 1, '15초 전엔 안 봄');
  await TR.tkRun(eng, now + 16e3); assert.equal(ob.length, 2); assert.deepEqual(ob[1], ['KRW-H'], '집중 코인만');
  eng.codeIn = 'KRW-A'; await TR.tkRun(eng, now + 32e3); assert.equal(ob.length, 2, '주문 도는 중이면 건너뜀'); assert.ok(eng.__tk.hf.skip >= 1); delete eng.codeIn;
  await TR.tkRun(eng, now + 33e3); assert.equal(ob.length, 3);
  H.hfCount(eng, eng.__tk, 'KRW-H', now); H.hfCount(eng, eng.__tk, 'KRW-A', now); H.hfCount(eng, eng.__tk, 'KRW-A', now);
  assert.equal(eng.st.day.tkFzF, 1); assert.equal(eng.st.day.tkFzN, 2);
  const v = TR.tkView(eng, now); assert.deepEqual(v.fz, { c: ['H'], f: 1, n: 2 });
  const html = TR.tkStaffHtml(TL.tkIn(JSON.parse(JSON.stringify(TL.tkSlim(TL.tkIn(v))))), s => String(s).replace(/</g, '&lt;'));
  assert.match(html, /🔥 집중: H · 오늘 신호 집중 1 \/ 보통 2/); assert.match(html, /💱 지정가 먼저/);
  // 20분 지나면 빠짐
  await TR.tkRun(eng, now + 21 * MIN); assert.equal(eng.__tk.hf.c.some(c => c.m === 'KRW-H' && c.at === now), false);
});

// ── 👥 성적표 ⚡ 스캘핑 칸 ─────────────────────────────────────────────
const NOW = Date.parse('2026-12-27T06:00:00Z'), iso = h => new Date(NOW - h * 3600e3).toISOString();
const T = (via, pct, pnl, h = 1, o = {}) => ({ at: iso(h), via, pct, pnl, mode: 'dry', ...o });
test('👥 스캘핑 칸: 미체결률 · 실제 슬리피지 · 시간 손절 · 평균 보유 · 비용 뺀 순익 (7일)', () => {
  const tr = [T('tk:rsi', 0.5, 500, 1, { why: 'target', holdMin: 4, pid: 'p1' }), T('tk:bb', -0.3, -300, 2, { why: 'time', holdMin: 30, pid: 'p2' }), T('desk', 0.2, 200, 3, { why: 'stop', restWhy: 'scalptime', holdMin: 10, drift: 0.1 }),
    T('meet', 1, 1000, 4, { why: 'target', holdMin: 60, drift: 0.3 }), T('tk:rsi', 5, 9999, 24 * 9, { why: 'time' })];
  const ent = [[NOW - 3600e3, 'tk:rsi', 0, -0.05, 'p1'], [NOW - 2 * 3600e3, 'tk:bb', 3, 0.01, 'p2'], [NOW - 3 * 3600e3, 'tk:bb', 1, null, ''], [NOW - 4 * 3600e3, 'tk:x', 2, null, ''], [NOW - 9 * 864e5, 'tk:rsi', 1, null, ''], [NOW, 'tk', 4, null, ''], [NOW - 3600e3, 'tk:rsi', 1, null, '', 'live']]; // 실전 모드 줄은 가상 화면에서 안 셈
  const v = RC.rcView({ mode: 'dry' }, NOW, { trades: tr, ent });
  const sc = Object.fromEntries(v.sc.map(x => [x[0], x]));
  assert.deepEqual(sc.yj, ['yj', 50, 0.02, 67, 15, 400, 4], '유진: 시도 4 · 못 삼 2 · 슬리피지 (−0.05 · 0.01 · 데스크 0.1) · 시간 2/3 · 보유 (4+30+10)/3');
  assert.deepEqual(sc['yj.tk'], ['yj.tk', 50, -0.02, 50, 17, 200, 4]);
  assert.deepEqual(sc.sw, ['sw', null, 0.3, 0, 60, 1000, 0], '회의: 지정가 시도 없음 → —');
  const back = RC.rcIn(JSON.parse(JSON.stringify(RC.rcSlim(v))));
  assert.deepEqual(back.sc, v.sc, '서버 → 폰 같은 칸');
  const html = RC.rcCardHtml(back, s => String(s));
  assert.match(html, /⚡ 스캘핑 칸/); assert.match(html, /미체결률/); assert.match(html, /└ 📐 기술 길/); assert.match(html, /50%<br><small class="muted">4번/);
  assert.equal(RC.rcIn({ r: [], sc: [['<b>', 1], ['zz.tk', 1], ['yj', 'a', 2]] }).sc.length, 1, '모르는 열쇠는 거름');
  assert.equal(RC.rcScalpHtml({ sc: [] }), '');
});
test('👥 스캘핑 칸도 1.5KB 안 (큰 일지)', () => {
  const tr = []; const vias = ['desk', 'tk:a', 'meet', 'instant', 'early', 'box', 'rescue', 'big', 'timing', 'fast', 'lead', 'upbit', 'wait', 'wbreak', 'chartSig', 'codeLane', 'nearMiss', 'grid', 'newlist', 'upListing', 'reentry', 'recon', 'hunt', 'sqzh', 's2code'];
  for (let i = 0; i < 400; i++) tr.push(T(vias[i % vias.length], (i % 7) - 3.123, (i % 7 - 3) * 1234, (i % 200) * 1.5, { ai: { am: String(i % 8) }, why: i % 3 ? 'time' : 'stop', holdMin: i % 50, drift: (i % 5) / 10 }));
  const ent = Array.from({ length: 300 }, (_, i) => [NOW - i * 600e3, 'tk:rsi', i % 4, 0.01 * (i % 3), '']);
  const s = RC.rcSlim(RC.rcView({}, NOW, { trades: tr, ent }));
  assert.ok(B(s) <= RC.RC.max, B(s));
  const back = RC.rcIn(JSON.parse(JSON.stringify(s)));
  for (const id of RC.RC_MAIN) assert.ok(back.r.some(r => r[0] === id));
  for (const x of back.sc) assert.ok(back.r.some(r => r[0] === x[0].split('.')[0]), '남은 루트 칸만');
});

// ── ☁️ 서버 → 폰 · 설정 · 파일 ────────────────────────────────────────────
test('☁️ 서버 → 폰: 💱·🔥 칸이 tkSumC → tkIn 왕복 · 보기 폰은 계산 안 함', () => {
  fresh();
  const st = M.mkLoad(); st.rows.push(...shadowRows(12)); st.e.push([Date.now(), 'tk:rsi', 2, null, '']);
  const eng = { cfg: { mode: 'dry' }, st: { positions: [], day: { tkFzF: 3, tkFzN: 7 } }, __tk: { ...TR.tkRt(), hf: { ...H.hfRt(), c: [{ m: 'KRW-PEPE', at: Date.now() }] } } };
  const sl = JSON.parse(JSON.stringify(TR.tkSumC(eng)));
  assert.ok(B(sl) < 6000, B(sl));
  const v = TL.tkIn(sl);
  assert.deepEqual(v.fz, { c: ['PEPE'], f: 3, n: 7 }); assert.equal(v.mk.n, 12); assert.equal(v.mk.r, 1); assert.equal(v.mk.md, 'auto');
  assert.match(TL.tkHtml(v, s => String(s)), /🔥 집중: PEPE/);
  assert.equal(TL.tkIn({ t: [], mk: 'x', fz: 5 }).mk, undefined);
  const vw = read('app/js/viewer.js'), sh = read('app/js/srvhost.js');
  assert.match(vw, /tkIn\(M\.tk\)/); assert.match(vw, /rcIn\(M\.rc\)/); assert.match(sh, /tkSumC\(engine, now\)/); assert.match(sh, /rcSumC\(engine, now/);
  assert.doesNotMatch(vw, /tkmaker|tkhot/, '보기 폰은 계산 안 함');
  assert.match(M.mkLine(M.mkIn({ md: 'auto', on: 1, s: 20, ln: 3, lm: 0.02 })), /실전 20초/);
  assert.match(M.mkLine(M.mkIn({ md: 'off' })), /끔/);
});
test('⚙ 설정 4곳 · 옮기기 · 백업 · 서비스 워커 · README · 고정 파일 안 바꿈', () => {
  assert.equal(S.DEFAULT_SETTINGS.tkMaker, 'auto'); assert.equal(S.DEFAULT_SETTINGS.tkMakerSec, 20); assert.equal(S.DEFAULT_SETTINGS.mkV1, 1);
  for (const k of ['tkMaker', 'tkMakerSec']) { const [g, label, hint] = UI.FIELDS[k]; assert.equal(g, 'proof'); assert.ok([...label].length <= 24 && [...hint].length <= 40, k); }
  const html = read('app/index.html'), main = read('app/js/main.js');
  assert.match(html, /<select name="tkMaker"><option value="auto">/); assert.match(html, /<select name="tkMakerSec">.*<option value="20">20초 \(추천\)/);
  assert.match(main, /f\.elements\.tkMaker\.value = \[/); assert.match(main, /c\.tkMaker = \[/); assert.match(main, /f\.elements\.tkMakerSec\.value = String/); assert.match(main, /c\.tkMakerSec = \[/);
  assert.deepEqual(S.mkFixS({ tkMaker: 'zz', tkMakerSec: '15' }), { tkMaker: 'auto', tkMakerSec: 15, mkV1: 1 });
  assert.deepEqual(S.mkFixS({ tkMaker: 'off', tkMakerSec: 9 }), { tkMaker: 'off', tkMakerSec: 20, mkV1: 1 });
  const ls = new Map([['pt.settings', JSON.stringify({ mode: 'dry' })]]), L = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  assert.equal(S.mkMigrate(L), true); assert.equal(JSON.parse(ls.get('pt.settings')).tkMaker, 'auto'); assert.equal(S.mkMigrate(L), false);
  assert.match(read('app/js/backup.js'), /if \(!\(o\.hdV1 >= 1\)\) hdFixS\(o\);.*if \(!\(o\.mkV1 >= 1\)\) mkFixS\(o\);/);
  assert.ok(BK.LEVER_KEYS.includes('tkMakerSt'));
  const sw = read('app/sw.js'); for (const f of ['js/tkmaker.js', 'js/tkhot.js']) assert.ok(sw.includes(`'${f}'`), f);
  const rd = read('app/README.md'), first = rd.indexOf('\n## ');
  assert.ok(first > 0 && rd.includes('\n## v228.133 🎯 유진 스캘핑 3종 (지정가 먼저 · 불붙은 코인 집중 · 성적표 스캘핑 칸)')); // 🔧 점검 고치기가 그 위
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f of ['tkmaker.js', 'tkhot.js']) assert.doesNotMatch(read(`app/js/${f}`), /claude|opus|sonnet|haiku|fable/i, f);
});

// ── 🔎 검토 고침 (v228.133 뒤) ─────────────────────────────────────────
test('🔎 그림자 채점: 체결 목록이 신호 때까지 못 닿으면 사진 게 보여도 모름 (사진 줄만 남는 치우침 없음) · 모의는 그대로 사짐', () => {
  const a = T0, p = 1000;
  assert.equal(M.mkFillOf([{ t: a + 2e3, p: 1001 }, { t: a + 4e3, p: 999 }], a, 20, p, 0, true), null, '그림자: 모름');
  assert.equal(M.mkFillOf([{ t: a + 2e3, p: 1001 }, { t: a + 4e3, p: 999 }], a, 20, p), 1, '모의 체결: 사짐');
  assert.equal(M.mkFillOf([{ t: a - 2e3, p: 1001 }, { t: a + 4e3, p: 999 }], a, 20, p, 0, true), 1);
});
test('🔎 실전: 호가를 한 번 못 읽어 매도호가 지정가로 넘어가도 막음 (바로 사는 주문 없음)', { timeout: 20000 }, async () => {
  fresh();
  const api = fakeApi({ fill: 1 }), ob0 = api.orderbook; let k = 0;
  api.orderbook = async (...a) => { if (k++ === 0) throw new Error('한 번 못 읽음'); return ob0(...a); };
  const eng = liveEng(api);
  M.mkBegin(eng, { m: 'KRW-A', p: 1000, ask: 1002 });
  await assert.rejects(eng.broker.buy(eng.st, 'KRW-A', 100000, 1000, MKP), e => e.makerMiss === true);
  assert.deepEqual(api.calls.filter(c => c[0] !== 'cancel'), [], '매도호가 지정가·시장가 없음'); M.mkEndCur();
  // 보통(매수호가) 지정가는 그대로 · 보내기 전에 값 저장
  const a2 = fakeApi({ fill: 1 }), e2 = liveEng(a2); M.mkBegin(e2, { m: 'KRW-A', p: 999, ask: 1002 });
  await e2.broker.buy(e2.st, 'KRW-A', 100000, 1000, MKP); assert.deepEqual(a2.calls.map(c => c[0]), ['limit']); assert.equal(a2.calls[0][1], 1000); assert.equal(M.mkLoad().pend.p, 1000); M.mkEndCur();
});
test('🔎 실전 줄: 다 사져도 산 값으로 같은 계획 결과 (사진 뒤 내려간 것도 셈 · 되돌림이 늘 막히지 않게)', async () => {
  fresh(); const st = M.mkLoad(), now = T0, j0t = Math.floor(now / MIN) + 1;
  const n = 31, Sb = { n, t: Array.from({ length: n }, (_, i) => j0t + i), o: Array(n).fill(1000), h: Array(n).fill(1000), l: Array(n).fill(1000), c: Array(n).fill(1000) };
  Sb.l[0] = 990; // 바로 손절
  st.rows.push({ a: now, m: 'KRW-A', i: 'rsi', L: 1, q: 1, sv: 0.25, e: 1000, k: 1002, p: 1000, tg: 1, sl: 0.5, mm: 30, j0t, T: 20 });
  await M.mkStep({}, () => Sb, now + 40 * MIN);
  const r = st.rows.at(-1); assert.equal(r.r, 1); assert.equal(r.mk, M.mkOut(Sb, 0, 1000, r)); assert.equal(r.d, Math.round((r.mk - r.mt) * 1e3) / 1e3); assert.ok(r.d !== 0.25);
});
test('🔎 다시 켜짐 확인 중 새 주문이 걸리면 그 기록은 안 지움', async () => {
  fresh(); const at = Date.now();
  S.save('tkMakerSt', { rows: [], e: [], pend: { m: 'KRW-A', p: 1000, at, uuid: 'X' } }); M.mkReset();
  const api = { cancel: async () => { M.mkLoad().pend = { m: 'KRW-B', p: 5, at }; }, order: async () => ({ state: 'cancel' }) };
  const eng = { cfg: { mode: 'live' }, st: {}, api, broker: { live: true, api }, log: () => {} };
  assert.equal(await M.mkBoot(eng, { sleep: async () => {} }), 'ok'); assert.equal(M.mkLoad().pend.m, 'KRW-B');
});
