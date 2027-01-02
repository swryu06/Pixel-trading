// v228.263 🔗 유진 겹친 신호 한 주문 · 🧯 브레이커 오탐 · ➕ 가진 코인 6,000원 추가 매수
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), W = await import('../../app/js/twotier.js'), G = await import('../../app/js/multisig.js'), T = await import('../../app/js/techrun.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 400));
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'on', meetEase: 'on', meetSmall: 'on', twoTier: 'on', yjAlways: 'on', fastTrack: 'on', mode: 'live' }, M = 'KRW-A';
function eng(cfg = {}) {
  const eq = 1e6, buys = [], says = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => says.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: eq, maxPositionPct: 10, yjNight: 'off', tkFlow55: 'off', ...ON, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: eq, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 });
  e.equity = () => eq; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => eq, leftover: () => [], buy: async (st, m, krw, px) => { buys.push(krw); if (e.miss) throw Object.assign(new Error('안 삼'), { nofill: true, bookSkip: true }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [{ trade_price: e.px || 1e6 }], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => [] }; e.sspPlanBuy = () => null; e.makerPre = () => null; e.orders = 0; const r0 = e.breaker.recordToolUse.bind(e.breaker); e.breaker.recordToolUse = (...a) => { if (a[1] === 'order') e.orders++; return r0(...a); };
  return { e, buys, says };
}
const sig = (id, m = M, at = Date.now()) => ({ id, m, at, e: 1e6, c: 1e6, why: 'x' });
const rt = (now, ids = [], o = {}) => ({ U: [M], ob: { [M]: { at: now, sp: 0.05, bid: 1e6, ask: 1000500, bd: 1e9, depth: 1e9, tk: 0.01, ...o } }, famAt: {}, coinAt: {}, B: {}, tw: { seen: ids.map(id => ({ id, m: M, fam: 'f', at: now })), T: new Map() } });
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🔗 겹침 수·금액·꼬리표 (순수)', () => {
  const n = Date.now(), R = rt(n, ['macd', 'ichi', 'rsi', 'macd']); assert.equal(G.mgIds(R, sig('macd', M, n), ON).length, 3); assert.equal(G.mgIds(R, sig('macd', M, n), { ...ON, twoTier: 'off' }).length, 1); assert.equal(G.mgIds(R, sig('macd', M, n + 61e3), ON).length, 1); assert.equal(G.mgIds(R, sig('macd', 'KRW-B', n), ON).length, 1);
  R.tw.seen[1].used = 1; assert.equal(G.mgIds(R, sig('macd', M, n), ON).length, 2);
  assert.deepEqual([1, 2, 3, 5].map(x => G.mgKrw(x)), [6000, 9000, 12000, 12000]); assert.deepEqual([G.mgKrw(3, { bd: 2e4 }), G.mgKrw(3, { bd: 1e4 })], [9000, 6000]); assert.deepEqual([1, 2, 4].map(G.mgTag), ['', 'multi_signal_2', 'multi_signal_3']);
});
test('🔗 유진 실제 길: 1개는 6,000원 · 2개 9,000원 · 3개 12,000원 · 꼬리표 · 호가 얇으면 작게 · 하루 손실·비상 정지는 그대로', async () => {
  const go = async (ids, o = {}, f = () => {}) => { mem.clear(); const now = Date.now(), { e, buys } = eng({ tkOff: '' }); f(e); const R = rt(now, ids, { sp: 0.2, ...o }); const r = await T.tkTry(e, T.tkLoad(), R, sig('rsi', M, now), now); return { r, b: buys[0], ms: r?.pos?.ai?.ms, tag: r?.pos?.ai?.tag }; }; // sp 0.2: 소액 통과(6,000원) 자리
  let x = await go(['rsi']); assert.equal(x.b, 6000, JSON.stringify(x.r)); assert.equal(x.ms, undefined);
  x = await go(['rsi', 'macd']); assert.deepEqual([x.b, x.ms, x.tag], [9000, 'multi_signal_2', 'eugene_6k_always']);
  x = await go(['rsi', 'macd', 'ichi']); assert.deepEqual([x.b, x.ms], [12000, 'multi_signal_3']);
  x = await go(['rsi', 'macd', 'ichi'], { bd: 2e4 }); assert.equal(x.b, 9000);
  x = await go(['rsi', 'macd', 'ichi'], {}, e => { e.st.kill = true; }); assert.equal(x.b, undefined);
  x = await go(['rsi', 'macd', 'ichi'], {}, e => { e.st.day.startEquity = 1e6; e.st.day.realized = -3e5; }); assert.equal(x.b, undefined);
});
test('🔗 codeBuy: 평소 크기가 더 크면 안 건드림 · 한 코인 한도를 안 넘음', async () => {
  const o = { m: M, name: 'A', px: 1000, stopPct: 0.8, targetPct: 1.5, sizeK: 0.5, scalp: false, via: 'tk:rsi', yf: 1 }; mem.clear();
  const a = eng(); await a.e.codeBuy({ ...o }, Date.now()); const b = eng(); await b.e.codeBuy({ ...o, msK: 12000, ms: 'multi_signal_3' }, Date.now()); assert.ok(a.buys[0] > 12000); assert.equal(b.buys[0], a.buys[0]);
  const d = eng(); const rd = await d.e.codeBuy({ ...o, sizeK: 0.02, msK: 9000, ms: 'multi_signal_2' }, Date.now()); assert.equal(d.buys[0], 9000, JSON.stringify(rd)); const f = eng(); assert.match((await f.e.codeBuy({ ...o, sizeK: 0.02 }, Date.now())).no, /최소 주문/); // 신호 1개는 예전 그대로
  const c = eng({ maxPositionPct: 0.8 }); await c.e.codeBuy({ ...o, sm: 1, ai: { tt: 'off' }, msK: 12000 }, Date.now()); assert.equal(c.buys[0], 8000);
});
test('🧯 같은 코인 다른 신호 셋이 안 사져도 브레이커는 1번만 셈 · 같은 신호 되풀이는 예전처럼 셈', async () => {
  mem.clear(); const now = Date.now(), { e } = eng(); e.miss = 1; const R = rt(now, [], { sp: 0.2 });
  for (const id of ['rsi', 'macd', 'ichi']) await T.tkTry(e, T.tkLoad(), R, sig(id, M, now), now); assert.equal(e.orders, 1);
  e.brakeTick(); assert.equal(e.brakeLevel, 'healthy');
  const q = eng(); q.e.miss = 1; for (let i = 0; i < 3; i++) await T.tkTry(q.e, T.tkLoad(), R, sig('rsi', M, now), now); assert.equal(q.e.orders, 3); q.e.brakeTick(); assert.equal(q.e.brakeLevel, 'steering');
});
// ── ➕ ──
const hold = (e, o = {}) => { const p = { id: 'h1', market: M, name: 'A', mode: 'live', via: 'meet', scalp: true, auto: true, qty: 100, entry: 100, cost: 1e4, stop: 99, initStop: 99, target: 102, openedAt: Date.now() - 6e5, ai: { ks: 1 }, ...o }; e.st.positions.push(p); return p; };
test('➕ 조건: 본전 근처·수익 중만 · 1번만 · 물타기·나눠 사는 중·한도·끔·유진 보유는 막음', () => {
  const c = (px, o = {}, cfg = {}) => { const { e } = eng(cfg); hold(e, o); return e.ab6(M, px); };
  assert.ok(c(100.2).ok); assert.ok(c(99.9).ok); assert.match(c(99.8).no, /손실 중 -0\.20%/); assert.match(c(101, { abN: 1 }).no, /1번을 이미/); assert.match(c(101, { dca: { S: 1 } }).no, /나눠/); assert.match(c(101, { sellAgain: {} }).no, /파는 중/); assert.match(c(101, {}, { maxPositionPct: 1.2 }).no, /한도/); assert.equal(c(101, {}, { fastTrack: 'off' }).ok, undefined); assert.equal(c(101, { via: 'tk:rsi' }).ok, undefined); assert.match(c(0).no, /값을 못/);
});
test('➕ 결재: 가진 코인이 조건에 맞으면 승인(add) · 아니면 이유와 함께 거절', async () => {
  const sign = held => K.ksSign({ cfg: ON, hk: { verdict: 'approve', mc: { verdict: 'PASS', k: 1, why: [] } }, pick: { market: M, ticker: { price: 100 }, sf: {}, sim: { pass: true } }, row: { cnK: 3, parts: { DIANA: 1, LEVI: 1, NOVA: 1 } }, score: 4.35, need: 1.25, conf: 50, J: { F: { spread: 0.05 } } }, { bad: () => [], held: async () => held, full: () => false });
  const a = await sign({ dup: true, add: 1, n: 0, names: [] }); assert.equal(a.a.decision, 'BUY'); assert.equal(a.tt, 'add'); assert.match(a.a.summary, /가진 코인 추가 매수.*6,000원/);
  const b = await sign({ dup: true, n: 0, names: [], no: '손실 중 -1.00%' }); assert.equal(b.a.decision, 'HOLD'); assert.match(b.a.summary, /이미 가진 코인 \(손실 중/);
  const { e } = eng(); hold(e); e.pxFresh = () => 100.3; assert.equal((await K.sameHeld(M, { eng: e, barsOf: () => [] })).add, 1); e.pxFresh = () => 98; assert.match((await K.sameHeld(M, { eng: e, barsOf: () => [] })).no, /손실 중/);
});
const pend = () => ({ id: 'p9', topUp: 'h1', market: M, name: 'A', krw: 50000, price: 100.3, stopPct: 1, targetPct: 1.5, scalp: true, plan: { sm6: 1 }, ai: { ks: 1, tt: 'add', mc6: 1, tag: 'fasttrack_6k' }, via: 'meet', question: 'q', status: 'open', createdAt: Date.now(), expiresAt: Date.now() + 6e5, maxLossKRW: 1 });
test('➕ 회의 제안부터 주문까지: 6,000원만 더 삼 · 합쳐짐 · 손절선 안 내림 · 꼬리표 · 두 번째는 막음', async () => {
  mem.clear(); const { e, buys, says } = eng(); const p = hold(e, { stop: 99.9, stopHi: 99.9 }); e.px = 100.3; e.st.auto = { on: true, bought: 0, coins: [] }; e.pxFresh = () => 100.3; e.prices[M] = 100.3; e.v196Pre = () => '';
  const res = () => ({ market: M, name: 'A', decision: 'BUY', pick: { market: M, name: 'A', ticker: { price: 100.3 }, f: { atrPct: 1 }, sf: { m5: { atrPct: 0.3 } }, sim: { pass: true }, book: { spreadPct: 0.05 }, seenAt: Date.now() }, plan: { stop_price: 99.3, target_price: 102.3, size_pct: 100 }, guard: { size_multiplier: 0.5 }, ace: { decision: 'BUY', confidence: 90, size_multiplier: 0.5, ks: 1, code: true }, zen: { verdict: 'BUY', thesis: 't', key_evidence: [], risk_codes: [] }, ai: { ks: 1, tt: 'add', mc6: 1 }, board: [], debate: [], analysts: {}, meetTotal: 4.35, regime: 'x', via: 'meet' });
  const out = await e.propose(res()); assert.equal(buys.length, 1, `${out} ${says.join('\n')}`); assert.equal(buys[0], 6000); assert.equal(e.st.positions.length, 1); const q = e.st.positions[0]; assert.equal(Math.round(q.cost), 16000); assert.ok(q.stop >= 99.9); assert.equal(q.ai.ab, 'add_buy_6k'); assert.equal(q.ai.abx.e0, 100); assert.ok(Math.abs(q.ai.abx.a - 100.3) < 1e-6); assert.equal(q.ai.ks, 1); void p;
  assert.match(e.ab6(M, 101).no, /1번을 이미/); await e.propose(res()); void pend;
});
test('➕ 주문 직전 값이 산 값 아래로 내려갔으면 안 삼 · 하나도 안 사졌으면 1번을 돌려줌', async () => {
  const a = eng(); hold(a.e); a.e.pxFresh = () => 99.5; a.e.st.pending = pend(); await a.e.approveNow('자동 승인'); assert.equal(a.buys.length, 0); assert.equal(a.e.st.pending, null);
  const b = eng(); const p = hold(b.e); b.e.px = 100.3; b.e.pxFresh = () => 100.3; b.e.miss = 1; b.e.st.pending = pend(); await b.e.approveNow('자동 승인'); assert.equal(p.abN, undefined); assert.equal(p.ai.ab, undefined); assert.equal(p.cost, 1e4);
});
test('따로 집계: 겹침 2·3개 · 추가 몫 vs 첫 매수 몫', () => {
  const t = o => ({ mode: 'live', at: new Date().toISOString(), ...o }), J = [t({ pct: 1, via: 'tk:rsi', ai: { ms: 'multi_signal_2' } }), t({ pct: -1, via: 'tk:rsi', ai: { ms: 'multi_signal_3' } }), t({ pct: 0.9, entry: 101, exit: 102.01, ai: { ab: 'add_buy_6k', abx: { a: 102, e0: 100 } } })], z = W.msStat(J, 'live');
  assert.deepEqual([z.m2.per, z.m3.per, z.add.n], [100, -100, 1]); assert.ok(Math.abs(z.add.per + 9) < 1, z.add.per); assert.ok(Math.abs(z.first.per - 191) < 1.5, z.first.per);
  mem.clear(); S.save('twoTierSt', { since: 1, tg0: 1 }); assert.match(W.ttLine(ON, J), /신호 2개 겹침.*신호 3개↑ 겹침.*가진 코인 추가.*첫 매수/);
});
