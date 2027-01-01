// 📐 v228.111 유진 기술 길 손익비 고침 · 호가 단위 걸러내기 · 목표 지정가 (17:20 스타크넷 사고: 목표 +0.5% / 손절 −0.45% → 비용 빼면 승률 62~65% 넘어야 본전)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const TF = await import('../../app/js/tickfix.js');
const W = await import('../../app/js/wall.js');
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const R = await import('../../app/js/risk.js');
const T = await import('../../app/js/tplimit.js');
const HR = await import('../../app/js/labhr.js');
const J = await import('../../app/js/journal.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { TK, FAM } = TL;
const T0 = Date.parse('2026-12-20T00:00:00Z');
const units = (px, step, n = 6) => Array.from({ length: n }, (_, i) => ({ ask_price: px + step * (i + 1), bid_price: px - step * i, ask_size: 100, bid_size: 100 }));

test('① 손익비: 모든 묶음 목표 ≥ 손절 × 2 · 시간 25~45분 · 비용 빼도 본전 승률이 예전보다 낮음', () => {
  assert.deepEqual([FAM.dip.sl, FAM.dip.tg, FAM.sup.sl, FAM.sup.tg, FAM.book.sl, FAM.book.tg], [0.5, 1.0, 0.5, 1.0, 0.5, 1.0]);
  assert.deepEqual([FAM.trend.sl, FAM.trend.tg, FAM.brk.sl, FAM.brk.tg, FAM.mkt.sl, FAM.mkt.tg], [0.6, 1.3, 0.6, 1.3, 0.5, 1.1]);
  const be = (tg, sl, c = 0.09 * 2) => (sl + c) / (tg + sl); // 본전 승률 (지정가 목표 · 시장가 손절 대략)
  for (const F of Object.values(FAM)) { assert.ok(F.tg >= 2 * F.sl - 1e-9, F.ko); assert.ok(F.mm >= 25 && F.mm <= 45, F.ko); assert.ok(be(F.tg, F.sl) < 0.5, `${F.ko} 본전 승률 < 50%`); }
  assert.ok(be(0.5, 0.45) > 0.6, '예전 되돌림은 60%↑ 이겨야 본전');
});

test('① 자동 맞춤도 목표 ≥ 손절 × 2 (반올림 뒤) · 손절 0.3%↑ · 예전엔 고르는 줄이 주석 안이라 맞춤이 안 됐음 → 이제 됨', () => {
  // 손절이 거의 안 닿고 목표 근처까지 자주 가는 그림자 → 좁은 손절·큰 목표가 끌리지만 2배 규칙 안에서만
  const rows = Array.from({ length: 60 }, (_, i) => ({ i: 'vwap', v: 'B', s: 1, f: 1, a: T0 + i * 60e3, m: 'A', d: 0.1, x: i % 3 ? 0.9 : 0.3, n: i % 4 ? -0.2 : -0.7, e: 0.1 }));
  const t = TL.tkTune(rows, 'vwap');
  assert.equal(t.tuned, true, JSON.stringify(t));
  assert.ok(t.tg >= 2 * t.sl - 1e-9, JSON.stringify(t)); assert.ok(t.sl >= TK.slMin - 1e-9);
  for (const id of ['rsi', 'ema', 'box', 'wall', 'upb']) { const x = TL.tkTune(rows.map(r => ({ ...r, i: id, x: r.x * 3, n: r.n / 3 })), id); assert.ok(x.tg >= 2 * x.sl - 1e-9, `${id} ${JSON.stringify(x)}`); }
  // 호가 단위 손해 줄(k)은 맞춤에서 뺌
  assert.equal(TL.tkTune(rows.map(r => ({ ...r, k: 1 })), 'vwap').tuned, false);
  assert.match(read('app/js/techlanes.js'), /const m = ev\(tg, sl\); if \(m > best\.m \+ 1e-9\) best = \{ tg, sl, m \};/);
});

test('② 호가 단위: 표는 wall.js 그대로 (tickfix.js 로 옮김) · 한 칸 > 0.1% 코인 안 삼 · 손절·목표 각각 3칸↑', () => {
  assert.equal(W.tickOf, TF.tickOf); assert.equal(TF.tickOf(87), 0.01); assert.equal(TF.tickOf(1500), 1); assert.equal(TF.tickOf(10000), 10);
  // 표로는 87원 코인 한 칸 0.0115% → 됨 (사고 기록의 87·86원은 정수로 반올림해 보인 값)
  assert.equal(TL.tkTickNo(87, { sl: 0.5, tg: 1 }), '');
  // 호가 목록이 1원 칸이면 (사고 때 말한 그대로) → 한 칸 1.15% → 안 삼
  assert.equal(TF.bookTick(units(87, 1)), 1); assert.equal(TF.bookTick(units(87, 0.01)), 0.01); assert.equal(TF.bookTick([{ ask_price: 1 }]), 0);
  assert.match(TL.tkTickNo(87, { sl: 0.5, tg: 1 }, TF.bookTick(units(87, 1))), /^tick: 호가 한 칸 1\.149% > 0\.1%/);
  // 3칸 규칙 (한 칸 0.08% → 3칸 0.24%)
  assert.equal(TF.tickNo(2000, 0.3, 1, 1.6), '');
  assert.match(TF.tickNo(2000, 0.2, 1, 1.6), /^tick: 손절 −0\.2% < 호가 3칸 0\.24%/);
  assert.match(TF.tickNo(2000, 0.5, 0.2, 1.6), /^tick: 목표 \+0\.2% < 호가 3칸/);
  assert.equal(TF.tickNo(2000, 0.2, 1, 1.6, { maxPct: Infinity, minTicks: 2 }), '');
});

function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: { 'KRW-STRK': '스타크넷' },
    api: { candles: async () => [], orderbook: async () => [], ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), polls: [], tick: async () => 'tick', close: async () => 'closed', tlOk: () => 'orig', log: t => calls.push(['log', t]),
    ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} }, broker: { live: false },
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); onBuy?.(); return { pos: { id: 'n' } }; },
  };
  return { eng, calls };
}
test('② 87원 코인 (호가 1원 칸): 📐 VWAP 아래 되돌림 신호가 와도 안 삼 · 이유 tick · 오늘 센 수 · 카드', async () => {
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng(), g = TR.tkLoad();
  const ob = { bid: 87, ask: 88, sp: 0.1, at: T0, depth: 1e8, tk: TF.bookTick(units(87, 1)) };
  const Rt = { U: ['KRW-STRK'], ob: { 'KRW-STRK': ob }, famAt: {}, coinAt: {}, B: {} };
  const r = await TR.tkTry(eng, g, Rt, { id: 'vwap', m: 'KRW-STRK', at: T0, e: 87, c: 87, why: 'VWAP −1σ 아래 0.61% → 되돌림' }, T0 + 1000);
  assert.equal(r.no, 'tick'); assert.match(r.why, /호가 한 칸/);
  assert.equal(calls.filter(c => c[0] === 'buy').length, 0, '안 삼');
  assert.equal(eng.st.day.tkTick, 1); assert.equal(eng.st.day.tkTickBy.vwap, 1); assert.match(Rt.why.vwap, /^tick/);
  // 같은 값 · 칸이 0.01원 이면 삼 (codeBuy 에 본 칸 넘김 · 보유에 산 때 호가 단위)
  const r2 = await TR.tkTry(eng, g, { ...Rt, famAt: {}, ob: { 'KRW-STRK': { ...ob, ask: 87.01, sp: 0.01, tk: 0.01 } } }, { id: 'vwap', m: 'KRW-STRK', at: T0, e: 87, c: 87, why: 'x' }, T0 + 2000);
  assert.ok(r2.pos); const a = calls.find(c => c[0] === 'buy')[1]; assert.equal(a.tick, 0.01);
  assert.equal(a.stopPct, 0.5); assert.equal(a.targetPct, 0.5); // 🎯 v228.121 ① 목표 가깝게 assert.equal(a.extra({ cost: 10000, avg: 87 }).tk.tkT, 0.01);
  // 카드: 묶음마다 손절/목표 · 오늘 거른 수
  const v = TR.tkView(eng, T0 + 3000); assert.equal(v.k.n, 1); assert.equal(v.k.by.vwap, 1);
  const h = TL.tkHtml(TL.tkIn(TL.tkSlim(v)), s => String(s));
  assert.match(h, /오늘 호가 단위로 거른 신호 <b>1건<\/b>/); assert.match(h, /📉 되돌림 <small>기본 손절 −0\.5% · 목표 \+1% · 30분 · 오늘 호가 단위 거름 1/);
});

test('④ 호가 단위 손해 줄(k): 자동 끄기·증명에서 뺌 · 그 줄 때문에만 꺼졌으면 되돌림 · 카드에 따로', () => {
  const bad = (i, k = 0) => ({ i: 'vwap', v: 'B', s: 0, p: 0, f: 1, a: T0 + i * 60e3, m: `C${i % 7}`, d: -0.7 + (i % 3) * 0.01, ...(k ? { k: 1 } : {}) });
  // 15번 나쁜 실전이 모두 k → 안 끔
  const rowsK = Array.from({ length: 15 }, (_, i) => bad(i, 1));
  assert.equal(TL.tkJudge({}, rowsK, 'vwap', T0 + 1e6).st.off, 0);
  const rows = Array.from({ length: 15 }, (_, i) => bad(i));
  assert.ok(TL.tkJudge({}, rows, 'vwap', T0 + 1e6).st.off > 0, 'k 없으면 예전처럼 끔');
  // 이미 꺼짐 (k 줄 섞인 15번 때문에) → k 빼면 8번뿐 → 되돌림 (한 번만 봄)
  const mix = Array.from({ length: 15 }, (_, i) => bad(i, i % 2 === 0));
  const st0 = { lv: 0, off: T0 + 3 * 864e5, offAt: T0 + 20 * 60e3, offN: 1, v: 'B', onAt: T0 + 20 * 60e3 };
  const j = TL.tkJudge(st0, mix, 'vwap', T0 + 30 * 60e3);
  assert.equal(j.st.off, 0); assert.equal(j.st.offN, 0); assert.equal(j.ev[0].kind, 'on'); assert.match(j.ev[0].why, /호가 단위 손해 8건/);
  // k 없이 정말 나빠서 꺼진 것은 그대로
  const j2 = TL.tkJudge(st0, rows, 'vwap', T0 + 30 * 60e3); assert.ok(j2.st.off > 0); assert.equal(j2.st.kc, st0.offAt);
  assert.ok(TL.tkJudge(j2.st, mix, 'vwap', T0 + 31 * 60e3).st.off > 0, '꺼질 때마다 한 번만 봄');
  // 저장 왕복 · 일지로 표시 (산 값 · 처음 손절·목표 %)
  assert.equal(TL.rowUnpack(TL.rowPack(bad(1, 1))).k, 1); assert.equal(TL.rowUnpack(TL.rowPack(bad(1))).k, undefined);
  const live = [{ i: 'vwap', v: 'B', s: 0, f: 1, a: T0, m: 'STRK', d: -0.68 }, { i: 'vwap', v: 'B', s: 0, f: 1, a: T0 + 9e5, m: 'BTC', d: 0.3 }];
  const trades = [{ via: 'tk:vwap', market: 'KRW-STRK', opened: new Date(T0 + 20e3).toISOString(), at: new Date(T0 + 140e3).toISOString(), entry: 87, stopPct0: 0.45, targetPct0: 0.5, tkT: 1 },
    { via: 'tk:vwap', market: 'KRW-BTC', opened: new Date(T0 + 9e5).toISOString(), at: new Date(T0 + 1e6).toISOString(), entry: 1.4e8, stopPct0: 0.5, targetPct0: 1 }];
  assert.equal(TL.tkMarkTick(live, trades), 1); assert.equal(live[0].k, 1); assert.equal(live[1].k, undefined);
  assert.equal(TL.tkTickBad(87, 0.45, 0.5), 0, '표로는 87원 0.01원 칸 → 손해 자리 아님'); assert.equal(TL.tkTickBad(87, 0.45, 0.5, 1), 1);
  // 카드: 성적 제외 줄
  const v = TL.tkSum({}, {}, [...live, ...rows], [], T0 + 2e6, null, null, { n: 2, by: { vwap: 2 } });
  assert.equal(v.k.exN, 1); assert.deepEqual(v.k.ex[0].slice(0, 3), ['vwap', 'STRK', -0.68]);
  assert.equal(v.t.find(r => r[0] === 'vwap')[3], 16, '7일 n 에서 k 뺌');
  assert.match(TL.tkHtml(v, s => s), /호가 단위 손해 1건 \(성적 제외\): VWAP 아래 되돌림 STRK −0\.68%/);
});

// ── ③ 목표 지정가 (진짜 Engine · tplimit 고리 · 가짜 빗썸) ─────────────────
const M = 'KRW-XRP';
function fakeApi(o = {}) {
  const calls = [], ords = {}; let n = 0;
  const api = {
    calls, ords, free: o.free ?? 30,
    sellLimit: async (m, px, q) => { calls.push(['lim', m, px, q]); const u = `L${++n}`; ords[u] = { uuid: u, state: 'wait', side: 'ask', price: String(px), volume: String(q), executed_volume: '0', trades: [] }; return { uuid: u }; },
    cancel: async u => { calls.push(['cancel', u]); const x = ords[u]; if (x && x.state === 'wait') { x.state = 'cancel'; if (o.onCancel) o.onCancel(x); } },
    order: async u => { calls.push(['order', u]); const x = ords[u]; if (!x) throw new Error('없음'); return { ...x }; },
    orders: async ({ state }) => { calls.push(['orders', state]); return []; },
    accounts: async () => [{ currency: 'XRP', balance: String(api.free), locked: '0' }, { currency: 'KRW', balance: '1000000', locked: '0' }],
    ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })),
  };
  return api;
}
function engine(o = {}) {
  const said = [], sells = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', feePct: 0.04, slippagePct: 0.1, capitalKRW: 1e6, tpLimit: 'auto', mfeTgt: 'off', deskLock: 'off', partialTakePct: 50, techLanes: 'live', ...o.cfg });
  e.st.kill = false; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.tlReg = []; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = o.api || fakeApi();
  e.broker = { cashKRW: async () => 1e6, leftover: () => [], busy: () => false, seq: () => 0, sell: async (st, p, pr, why) => { sells.push({ id: p.id, qty: p.qty, why }); return { proceeds: p.qty * pr * 0.9996, avg: pr, fee: p.qty * pr * 0.0004, qty: p.qty }; } };
  e._tlSleep = async () => {};
  e._tlV = { v: 1, rows: [], st: {} }; // 🎯 tplimit 자기 증명 전 (그림자)
  e.prices = { [M]: 1000 };
  TR.tkInstall(e, { on: () => false });
  return { e, said, sells, api: e.api };
}
const tkPos = (o = {}) => ({ id: 'p' + Math.random().toString(36).slice(2, 7), market: M, name: '리플', qty: 30, entry: 1000, cost: 30012, stop: 995, initStop: 995, target: 1010, openedAt: Date.now() - 30e3, mode: 'live', scalp: false, via: 'tk:vwap', tk: { id: 'vwap', fam: 'dip', v: 'A', mm: 30, ss: 0, tr: 0.35, at: 0.6, e0: 1000, k: 30012, lv: 0 }, ...o });

test('③ (A) 산 뒤 목표가에 지정가 매도 (tplimit 증명 전이어도 기술 길만) → 손절 전 꼭 취소 확인 뒤 시장가', async () => {
  mem.clear();
  const { e, api, sells } = engine();
  const p = tkPos(), d = { ...tkPos({ via: 'desk', tk: undefined, dk: { s: 1 }, scalp: true }), market: 'KRW-ETH' }; e.st.positions.push(p, d); e.prices['KRW-ETH'] = 1000;
  await e.tlTick(Date.now());
  assert.deepEqual(api.calls.filter(c => c[0] === 'lim'), [['lim', M, 1010, 30]], '기술 길만 · 데스크 보유는 tplimit 증명 전이라 안 검');
  assert.equal(p.tl.id, 'L1'); assert.equal(d.tl, undefined); assert.equal(e.tlOk(d), false); assert.equal(e.tlActing(), true);
  // 그림자 채점은 데스크 보유도 예전처럼 봄
  e.tlSeeOne(d, 1000); assert.ok(d.tls, '그림자는 그대로');
  await e.close(p, 'stop', 995);
  const i = api.calls.findIndex(c => c[0] === 'cancel'); assert.ok(i >= 0, '취소 먼저');
  assert.deepEqual(sells.map(s => [s.qty, s.why]), [[30, 'stop']]);
  assert.equal(e.st.positions.filter(x => x.id === p.id).length, 0); assert.equal(e.st.tlReg.length, 0);
});

test('③ 걸린 매도가 일부만 팔린 채 손절: 팔린 양은 목표로 적고 보유 양을 줄인 뒤 남은 양만 손절', async () => {
  mem.clear();
  const api = fakeApi({ free: 20, onCancel: x => Object.assign(x, { executed_volume: '10', trades: [{ volume: '10', funds: '10100' }], paid_fee: '4' }) });
  const { e, sells } = engine({ api });
  const p = tkPos(); e.st.positions.push(p); await e.tlTick(Date.now());
  await e.close(p, 'stop', 995);
  assert.deepEqual(sells.map(s => [s.qty, s.why]), [[20, 'stop']], '남은 20개만 시장가');
  const t = J.trades().at(-1); assert.ok(Math.abs(t.pnl - Math.round(10100 - 4 + 20 * 995 * 0.9996 - 30012)) <= 1, `${t.pnl}`);
});

test('③ (B) 나눠 팔기 자리(목표 60%)에 반을 미리 걸고 → 체결되면 나눠 팔기로 적고 남은 반은 그대로 (본전+비용 손절)', async () => {
  mem.clear();
  const { e, api, sells } = engine();
  const p = tkPos({ tk: { id: 'vwap', fam: 'dip', v: 'B', mm: 30, ss: 1, tr: 0.35, at: 0.6, e0: 1000, k: 60024, lv: 0 } });
  e.st.positions.push(p); await e.tlTick(Date.now());
  assert.deepEqual(api.calls.filter(c => c[0] === 'lim'), [['lim', M, 1006, 15]]); assert.equal(p.tl.why, 'partial');
  // 반 다 팔림 → 다음 점검이 확인
  Object.assign(api.ords.L1, { state: 'done', executed_volume: '15', trades: [{ volume: '15', funds: '15090' }], paid_fee: '6' });
  await e.tlTick(Date.now() + 10e3);
  const q = e.st.positions.find(x => x.id === p.id);
  assert.ok(q, '남은 반은 계속 보유'); assert.equal(q.qty, 15); assert.equal(q.partialDone, true); assert.equal(q.tl, undefined);
  assert.ok(q.stop >= 1000 * (1 + R.roundTripPct(e.cfg) / 100) - 1e-9, '손절선 본전+비용');
  assert.equal(sells.length, 0, '시장가로 또 안 팖');
  assert.equal(e.tlOk(q), false, '나눠 판 뒤엔 안 검 (따라 팔기)');
  // 나눠 팔기 신호가 먼저 와도 (값이 1006 근처) 걸린 지정가가 받을 틈 → 체결이면 또 안 팖
  const { e: e2, api: a2, sells: s2 } = engine({ api: fakeApi({ onCancel: x => Object.assign(x, { state: 'done', executed_volume: '15', trades: [{ volume: '15', funds: '15090' }] }) }) });
  const p2 = tkPos({ tk: { ...p.tk } }); e2.st.positions.push(p2); await e2.tlTick(Date.now());
  await e2.close(p2, 'partial', 1006, 0.5);
  assert.equal(s2.length, 0); assert.equal(e2.st.positions[0].qty, 15); assert.equal(e2.st.positions[0].partialDone, true); assert.ok(a2.calls.some(c => c[0] === 'cancel'));
});

test('③ (B) 나머지 반을 사면 늘어난 양으로 다시 걺 · 작은 보유는 그 자리 전량 (엔진과 같게) · tplimit 증명·되돌림에서 tk 줄 뺌', async () => {
  const p = tkPos({ qty: 30, tk: { v: 'B', ss: 1, at: 0.6, e0: 1000 } });
  assert.deepEqual(TR.tkTlWant(p, { partialTakePct: 50 }), { px: 1006, qty: 15, why: 'partial' });
  assert.deepEqual(TR.tkTlWant({ ...p, qty: 60 }, { partialTakePct: 50 }), { px: 1006, qty: 30, why: 'partial' });
  assert.deepEqual(TR.tkTlWant({ ...p, qty: 8 }, { partialTakePct: 50 }), { px: 1006, qty: 8, why: 'target' });
  assert.deepEqual(TR.tkTlWant(tkPos(), { partialTakePct: 50 }), { px: 1010, qty: 30, why: 'target' });
  assert.deepEqual(TR.tkTlWant(p, { partialTakePct: 0 }), { px: 1010, qty: 30, why: 'target' });
  assert.match(read('app/js/techrun.js'), /cur\.tlAt = 0;/);
  // tplimit 자기 성적: tk 줄은 뺌
  const sh = Array.from({ length: 30 }, (_, i) => ({ at: i, m: 'A', ln: 'tk:vwap', act: 0, fill: 1, d: 0.3 + (i % 3) * 0.01 }));
  assert.equal(T.tlShadow(sh).length, 0);
  const v = { rows: [...Array.from({ length: 20 }, (_, i) => ({ at: 10 + i, act: 1, ln: 'tk:rsi', dl: -1 }))], st: { live: 1, liveAt: 1 } };
  assert.equal(T.tlProof(v, 'auto', 100), null, 'tk 실전 줄로는 안 되돌림');
});

test('⑤ 다른 길: 회의 크기(sizePlan) 손절 3칸 보장 · 넓히면 크기 줄여 손절까지 잃는 돈 그대로 · 그리드 · codeBuy', () => {
  const w = TF.tickWiden(2000, 0.2, 1.6); assert.equal(w.wid, 1); assert.equal(w.stopPct, 0.24); assert.ok(Math.abs(w.k - 0.2 / 0.24) < 1e-9);
  assert.equal(TF.tickWiden(2000, 0.5, 1.6).wid, 0);
  // 표로는 회의 손절(0.5%↑)이 늘 3칸↑ → 크기 그대로
  const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 1, maxPositionPct: 100, minSizePct: 50 };
  const a = R.sizePlan({ price: 87, plan: { stop_price: 87 * 0.995, target_price: 87 * 1.01, size_pct: 100 }, atrPct: 0.4, cfg, equity: 1e6, cash: 1e6, scalp: true });
  assert.equal(a.stopPct, 0.5);
  assert.match(read('app/js/risk.js'), /tickWiden\(price, stopPct\)/); assert.match(read('app/js/risk.js'), /\(s0 \+ rt\) \/ \(stopPct \+ rt\)/);
  assert.match(read('app/js/codebuy.js'), /tickWiden\(px, sz\.stopPct, seen\)/); assert.match(read('app/js/codebuy.js'), /return \{ no: 'tick', why \}/);
  assert.match(read('app/js/grid.js'), /tickPct\(\+u\.ask_price, bookTick\(ob\?\.orderbook_units\)\) > TF\.maxPct/);
});

test('⑤ codeBuy: 손절이 호가 3칸보다 좁으면 넓히고 크기 줄임 (손절까지 잃는 돈 같음) · 못 줄이면 tick', async () => {
  mem.clear();
  const mk = () => { const buys = []; const e = new Engine(new Proxy({}, { get: () => () => {} })); Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, maxLossPct: 2.5 }); e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.realized = 0; e.st.day.trades = 0; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } }); e.block = () => ''; e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ krw, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } }; e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] }; return { e, buys }; };
  const o = { m: 'KRW-A', px: 1000, stopPct: 0.5, targetPct: 1.5, via: 'grid', tag: '📦' };
  let { e, buys } = mk(); let r = await e.codeBuy(o); assert.ok(r.pos, JSON.stringify(r)); const k0 = buys[0].krw, s0 = buys[0].plan.stopPct;
  ({ e, buys } = mk()); r = await e.codeBuy({ ...o, tick: 3 }); assert.ok(r.pos, JSON.stringify(r));
  const k1 = buys[0].krw, s1 = buys[0].plan.stopPct, rt = 0.18; assert.equal(s0, 0.6, '스윙 손절 0.6%'); assert.equal(s1, 0.9, '호가 3원 × 3칸'); assert.ok(k1 < k0, `${k0} ${k1}`);
  assert.ok(Math.abs(k1 * (s1 + rt) - k0 * (s0 + rt)) <= (s1 + rt) * 1.01, `${k1}×${s1} vs ${k0}×${s0}`);
  assert.ok(Math.abs(r.pos.stop - 1000 * 0.991) < 1e-6, String(r.pos.stop));
  ({ e, buys } = mk()); r = await e.codeBuy({ ...o, tick: 6 }); assert.equal(r.no, 'tick'); assert.equal(buys.length, 0, '목표 1.5% < 3칸 1.8%');
});

test('🔧 검토: 0.1원 밑 코인은 표(0.0001)가 너무 거칠어 거르지 않음 (호가 목록이 넓으면 그걸로) · 회의 손절을 상한 넘게 안 넓힘 · tickOf(주문 값)는 그대로', () => {
  assert.equal(TF.tickOf(0.02), 0.0001, '주문 값 계산 표는 그대로'); assert.equal(TF.tickOf(0.5), 0.0001);
  assert.equal(TF.tickFilt(0.5), 0.0001); assert.equal(TF.tickFilt(0.02), 1e-5); assert.equal(TF.tickFilt(0.0009), 1e-7);
  assert.equal(TL.tkTickNo(0.02, { sl: 0.5, tg: 1 }), '', 'SHIB·PEPE 같은 값: 표만으론 안 거름');
  assert.equal(TL.tkTickNo(0.0009, { sl: 0.5, tg: 1 }), '');
  assert.match(TL.tkTickNo(0.02, { sl: 0.5, tg: 1 }, 0.0001), /^tick: 호가 한 칸/, '호가 목록이 0.0001 칸이면 거름');
  const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 1, maxPositionPct: 100, minSizePct: 50 };
  for (const price of [0.0009, 0.02, 0.05]) {
    const a = R.sizePlan({ price, plan: { stop_price: price * 0.995, target_price: price * 1.01, size_pct: 100 }, atrPct: 0.4, cfg, equity: 1e6, cash: 1e6, scalp: true });
    assert.equal(a.stopPct, 0.5, `${price}: 손절 ${a.stopPct}`);
  }
  assert.match(read('app/js/risk.js'), /w\.stopPct <= \(scalp \? SCALP\.stopMax : 5\)/);
});

test('🔧 검토: (B) 작은 보유라 나눠 팔기 자리에 전량(target)을 걸었어도 엔진 나눠 팔기 신호 때 걸린 지정가가 받을 틈 (취소 → 시장가 전에)', () => {
  assert.match(read('app/js/tplimit.js'), /const tgt = \(why === 'target' && fraction >= 1\) \|\| \(why === 'partial' && isTkPos\(real\)\);/); // v228.265 조건에 이름(tgt)만 붙임
  assert.match(read('app/js/tplimit.js'), /if \(tgt && real\.tl && !real\.tl\.fin\) \{ await this\.tlGrace\(real\)/);
});

test('⑥ 🧯 하람 사고 보고: 코드·기술 길(via) 거래는 확신 칸 없이 적음 → "확신 null" 안 뜸 (labhr.js 는 고정이라 그대로) · 회의 매수 확신은 그대로', () => {
  mem.clear();
  const t = { pid: 'x1', opened: '2026-12-27T08:20:00Z', at: '2026-12-27T08:22:00Z', name: '스타크넷', market: 'KRW-STRK', entry: 87, exit: 86.48, via: 'tk:vwap', conf: null, thesis: '🎯 유진 기술 · VWAP 아래 되돌림', stopPct0: 0.45, targetPct0: 0.5, why: 'stop', pct: -0.68, pnl: -85, holdMin: 2, mode: 'live' };
  assert.match(HR.hrTimeline(t)[0], /확신 null/, '예전 (고친 이유)');
  J.logTrade(t); J.logTrade({ ...t, pid: 'x2', via: undefined, conf: 72 }); J.logTrade({ ...t, pid: 'x3', via: undefined, conf: null });
  const ts = J.trades(), a = ts.find(x => x.pid === 'x1');
  assert.equal('conf' in a, false); assert.equal(t.conf, null, '넘긴 거래는 안 바꿈');
  assert.ok(!/확신/.test(HR.hrTimeline(a)[0]), HR.hrTimeline(a)[0]);
  assert.match(HR.hrTimeline(ts.find(x => x.pid === 'x2'))[0], /확신 72/);
  assert.equal(ts.find(x => x.pid === 'x3').conf, null, '회의 거래는 그대로');
});

test('⑦ README · SW · 고정 파일 안 바꿈', () => {
  const md = read('app/README.md'); assert.match(md, /## v228\.\d+ 📐 유진 기술 길 손익비 고침 · 호가 단위 걸러내기/);
  assert.match(read('app/sw.js'), /js\/tickfix\.js/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/tickfix|tkTlWant/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
});
