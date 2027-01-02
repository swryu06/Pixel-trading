// v228.267 🛡 민호 = 코드: 위험 개수로 금액 · 주문 직전 한 곳에서 배율 → 하한 → 한도 · 꼬리표 따로 셈
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), H = await import('../../app/js/minho.js'), R = await import('../../app/js/riskexp.js'), K = await import('../../app/js/acesign.js'), A = await import('../../app/js/agents.js'), M = await import('../../app/js/meetcode.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 400));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), T = H.MN_TAG;
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (sign = 'code', cons = 'approve', over = {}, cx = { ksVote: 'off' }) => {
  mem.clear(); M._mcReset(); const P = [pickR(over)], calls = [], reqs = [], said = [];
  const ans = { CONS: { verdict: cons, reasons: '민호', risk_codes: cons === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 1, premortem: '급락', hard: '' }, ACE: { verdict: 'approve', confidence: 80, size: 1, stop: 0, target: 0, reason: 'r', premortem: 'p', risk_codes: [], risk_evidence: '', summary: '삼' }, VIBE: { regime: 'risk_on', summary: 'v', evidence: [], items: [] } };
  const llm = { ready: true, ask: async q => { calls.push(q.who); reqs.push(q); return { json: structuredClone(ans[q.who] || { summary: '', items: P.map(p => ({ market: p.market, score: 2, view: '', evidence: [] })), mood: '', tags: [] }), text: '', model: q.model }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', meetCode: 'on', aceSign: sign, ...cx, mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: { TARO: { n: 0, w: 1 } }, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, today: '2026-12-31', minutesLeft: 300, needConf: 50, zenOff: true, newsFetch: async () => { throw new Error('x'); }, communityFetch: async () => { throw new Error('x'); }, tapeRead: async () => ({ summary: '체결', items: [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }], data: { 'KRW-AAA': P[0].tape } }) };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] });
  return { r, calls, reqs, said, ctx };
};
const pd = (krw, mh, o = {}) => ({ id: 'p1', market: 'KRW-A', name: '에이', price: 100, krw, stopPct: 1, targetPct: 2, maxLossKRW: 1, ai: { ks: 1, mh: { t: '', n: 0, c: '', nw: 0, nc: 0, ...mh } }, ...o });
const fix = (krw, mh, cap = 1e6, o) => { const p = pd(krw, mh, o), no = H.mnFix(p, cap); return [no ? 0 : p.krw, p.ai.mh.t]; };
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('금액 표: 0개 그대로 · 태오 ×1.5 · 1개 ×0.7/보류 · 2개 6,000원 · 극단 0원', () => {
  assert.deepEqual(fix(6000, {}), [6000, T.ok]); assert.deepEqual(fix(6000, { u: 1 }), [9000, T.up]); assert.deepEqual(fix(6000, { n: 1 }), [0, T.hold]); assert.deepEqual(fix(7999, { n: 1 }), [0, T.hold]);
  assert.deepEqual(fix(20000, { n: 1 }), [14000, T.r07]); assert.deepEqual(fix(6000, { n: 2 }), [6000, T.r2]); assert.deepEqual(fix(50000, { n: 3 }), [6000, T.r2]); assert.deepEqual(fix(50000, { x: '급락' }), [0, T.block]);
});
test('최소 금액 하한은 minsell.js 와 같은 셈', async () => { const { msFloor } = await import('../../app/js/minsell.js'); for (let x = 0; x <= 60; x += 0.5) assert.equal(H.mnFloor(x), msFloor(x)); });
test('순서: 배율 → 최소 금액 하한 → 1회 한도 · 5,000원 아래로는 절대 안 나감', () => {
  assert.deepEqual(fix(8000, { n: 1 }), [6000, T.r07], '8,000×0.7=5,600 → 6,000'); assert.deepEqual(fix(6000, { u: 1 }, 7500), [7500, T.up]); assert.deepEqual(fix(6000, { u: 1 }, 0), [6000, T.ok], '한도를 못 읽으면 안 키움');
  for (let k = 6000; k < 60000; k += 501) for (const m of [{}, { u: 1 }, { n: 1 }, { n: 2 }, { n: 5 }]) for (const cap of [0, 7000, 20000, 1e6]) { const [v] = fix(k, m, cap); assert.ok(v === 0 || v >= 6000, [k, JSON.stringify(m), v].join()); assert.ok(v <= Math.max(k, cap)); }
  const p = pd(7000, { n: 2 }, { split: { rest: 3000 }, dca: { S: 20000 } }); H.mnFix(p, 1e6); assert.equal(p.krw, 6000); assert.equal(p.split, undefined); assert.equal(p.dca, undefined);
  assert.deepEqual(fix(6000, { u: 1 }, 1e6, { topUp: 'x' }), [6000, T.ok], '가진 코인 더 사기는 안 키움'); const h = pd(6000, { u: 1 }); h.ai.ksh = 1; H.mnFix(h, 1e6); assert.equal(h.krw, 6000, '연패 절반은 안 키움');
});
test('판정: 큰 위험만 셈 · 극단 수치 · 체결 몇 건은 안 봄 · 뉴스 경고는 기록만', () => {
  const j = o => H.mnJudge({ pick: { book: { spreadPct: 0.1 }, sf: { ret5m: 0 }, tape: { buyPct: 60, n: 50 }, ...o.pick }, ...o, });
  assert.equal(j({ codes: ['no_volume', 'resistance'] }).n, 0); assert.equal(j({ codes: ['chasing_top'] }).t, T.r07); assert.equal(j({ codes: ['chasing_top', 'downtrend'], boost: true }).t, T.r2); assert.equal(j({ boost: true }).t, T.up);
  const w = j({ codes: ['downtrend'], nw: true }); assert.deepEqual([w.n, w.nw, w.nc], [1, 1, 0]);
  assert.match(j({ spread: 0.25 }).x, /호가/); assert.match(j({ pick: { sf: { ret5m: -3 } } }).x, /급락/); assert.match(j({ btc15: -2 }).x, /비트코인/); assert.match(j({ pick: { tape: { buyPct: 10, n: 50 } } }).x, /체결/); assert.equal(j({ pick: { tape: { buyPct: 0, n: 4 } } }).x, undefined); assert.equal(j({ btc15: -1.9 }).x, undefined);
});
function eng(cfg = {}, cash = 1e6) {
  const buys = [], says = [], tools = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => says.push(t) : () => {}) }));
  Object.assign(e.cfg, { ...S.DEFAULT_SETTINGS, claudeKey: '', mode: 'live', style: 'scalp', protect: false, capitalKRW: 7e5, maxPositionPct: 40, riskPerTradePct: 2, dailyLossPct: 15, maxOpen: 30, maxTradesPerDay: 300, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { realized: 0, trades: 0, startEquity: 7e5 }); e.equity = () => 7e5;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } }); { const r = e.breaker.recordToolUse; e.breaker.recordToolUse = function (...a) { tools.push(a); return r.apply(this, a); }; }
  e.broker = { live: true, cashKRW: async () => cash, leftover: () => [], buy: async (st, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } }; e.api = { ticker: async m => [{ market: m, trade_price: 100 }], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => [] };
  e.sspPlanBuy = () => null; e.makerPre = () => null; e.gateGone = () => ''; return { e, buys, says, tools };
}
const go = async (krw, mh, { cfg, cash, plan, st } = {}) => { mem.clear(); const x = eng(cfg, cash); Object.assign(x.e.st, st || {}); x.e.st.pending = { ...pd(krw, mh), plan: plan || {}, scalp: true, via: 'meet', status: 'blocked', humanQA: [{ q: 'q', askedAt: '' }], planPx: 100, expiresAt: Date.now() + 1e6, createdAt: Date.now(), sit: [], lessonIds: [], views: {} }; await x.e.approve('자동 승인 (스캘핑)'); return x; };
test('진짜 엔진: 6,000원 줄이기 뒤에 배율 · 보류는 주문·횟수·브레이커 0', async () => {
  let x = await go(30000, { u: 1 }, { plan: { sm6: 1 } }); assert.deepEqual(x.buys, [9000], x.says.join('|')); assert.equal(x.e.st.positions[0].ai.mh.t, T.up); assert.equal(x.e.st.positions[0].ai.mh.b, 6000); assert.equal(x.tools.length, 1);
  x = await go(30000, { n: 1 }, { plan: { sm6: 1 } }); assert.deepEqual(x.buys, []); assert.equal(x.tools.length, 0, '브레이커에 안 셈'); assert.equal(x.e.st.day.trades, 0, '횟수에 안 셈'); assert.match(x.says.join('|'), /위험 1개/); assert.equal(x.e.mnAp, null); assert.equal(x.e.st.pending, null);
  x = await go(30000, { x: '5분에 -4% 급락' }); assert.deepEqual(x.buys, []); assert.equal(x.tools.length, 0);
  assert.deepEqual((await go(30000, { n: 1 })).buys, [21000]); assert.deepEqual((await go(30000, { n: 2 })).buys, [6000]); assert.deepEqual((await go(30000, {})).buys, [30000]);
  assert.deepEqual((await go(6000, { u: 1 }, { cash: 7000 })).buys, [6965], '현금 안'); assert.deepEqual((await go(270000, { u: 1 })).buys, [280000], '1회 한도(40%)에서 멈춤'); assert.deepEqual((await go(30000, { n: 1 }, { cfg: { minhoCode: 'haiku' } })).buys, [30000], '되돌리면 예전');
});
test('안전장치 그대로: 비상 정지면 배율과 상관없이 안 삼', async () => { const x = await go(6000, { u: 1 }, { st: { kill: true } }); assert.deepEqual(x.buys, []); });
test('회의 끝까지: 민호 AI 0번 · 꼬리표가 기록됨 · 되돌리면 1번', async () => {
  const a = await run(); assert.equal(a.calls.includes('CONS'), false, a.calls.join()); assert.equal(a.r.decision, 'BUY', a.r.ace.summary); assert.ok(a.r.ai.mh.t); const r = R.reBook().rows[0]; assert.equal(r.mh, a.r.ai.mh.t); assert.deepEqual([r.mn, r.nw, r.nc, r.ai, r.f], [a.r.ai.mh.n, 0, 0, null, 'code']); assert.equal(K.ksBook().rows[0].mh, r.mh);
  const b = await run('code', 'approve', {}, { minhoCode: 'haiku' }); assert.equal(b.calls.filter(w => w === 'CONS').length, 1); assert.equal(b.r.ai?.mh, undefined);
});
test('회의 끝까지: 위험 1개 + 6,000원이면 보류 · 2개면 6,000원 · 급락이면 차단 (AI 0번)', async () => {
  const P = pickR(), sell = { tape: { ...P.tape, buyPct: 35, buyPct1: 35, n: 50 } }, down = { sf: { ...P.sf, ret60m: -2, m5: { ...P.sf.m5, aboveEma20: false } } };
  const a = await run('code', 'approve', sell, { ksVote: 'on' }); assert.notEqual(a.r.decision, 'BUY'); assert.match(a.r.ace?.summary || '', /minho_1risk_hold/, JSON.stringify(a.said.slice(-3))); assert.equal(R.reBook().rows[0].mh, T.hold); assert.equal(K.ksBook().rows[0].ok, 0);
  const b = await run('code', 'approve', { ...sell, ...down }, { ksVote: 'on' }); assert.equal(R.reBook().rows[0].mh, T.r2); assert.equal(b.r.decision, 'BUY', b.r.ace?.summary); assert.equal(b.r.ai.mc6, 1); assert.equal(b.r.ai.mh.n, 2);
  const c = await run('code', 'approve', { sf: { ...P.sf, ret5m: -3.5 } }); assert.notEqual(c.r.decision, 'BUY'); assert.equal(c.r.reason, 'risk'); assert.match(c.r.riskWhy, /급락.*민호/); for (const x of [a, b, c]) assert.equal(x.calls.includes('CONS'), false);
});
test('대기 작전: 결재 때 정한 꼬리표가 주문까지 따라감', () => {
  class X { constructor() { this.cfg = { ...S.DEFAULT_SETTINGS, mode: 'live' }; } scalpGo(w, p) { return p; } propose(r) { return r; } } H.mnInstall(X); const x = new X(), mh = { t: T.r2, n: 2 };
  assert.equal(x.scalpGo({ approved: 1, mh }, { mh: 'old' }).mh, mh); assert.equal(x.scalpGo({}, { mh: 'old' }).mh, null); assert.equal(x.propose({ via: 'wait', pick: { mh } }).ai.mh, mh); assert.equal(x.propose({ via: 'meet', pick: { mh } }).ai, undefined);
});
test('꼬리표 따로 셈: 후보(1시간 뒤)와 진짜 거래 · 접어도 합계 같음 · 표', () => {
  mem.clear(); const tags = Object.values(T), rows = tags.flatMap((t, i) => [1, 2].map(k => ({ at: i, m: 'A', px: 1, ai: null, cd: 1, f: 'code', mh: t, nw: k === 1 ? 1 : 0, y: i + 1 }))), c = R.reSum({ since: 1, rows, tot: {} }).c; tags.forEach((t, i) => assert.deepEqual(c['mh:' + t], { n: 2, win: 100, per: (i + 1) * 100 })); assert.equal(c['mn:nw'].n, tags.length);
  const J = tags.map((t, i) => ({ mode: 'live', pct: i - 2, ai: { mh: { t } } })).concat([{ mode: 'live', pct: 9, ai: {} }, { mode: 'dry', pct: 9, ai: { mh: { t: T.up } } }]), s = H.mnStat(J, 'live'); assert.equal(Object.values(s).reduce((a, x) => a + x.n, 0), tags.length); assert.equal(s[T.up].n, 1);
  const h = H.mnHtml(c, J, 'live'); assert.match(h, /위험 1개 · 보류/); assert.doesNotMatch(h, /undefined|NaN/); const t0 = Date.now(); S.save(R.RE.key, { since: 1, rows: [{ at: t0, m: 'A', px: 1, mh: T.r07 }], tot: {} }); assert.equal(R.reTag('A', { mh: T.hold }, t0 + 1), true); assert.equal(R.reBook().rows[0].mh, T.hold); assert.equal(R.reTag('B', {}, t0), false);
});
test('연결', () => { assert.equal(S.DEFAULT_SETTINGS.minhoCode, 'code'); assert.equal(Engine.prototype.__mnIn, 1); for (const [f, r] of [['app/index.html', /<select name="minhoCode"><option value="code">/], ['app/js/main.js', /c\.minhoCode = f\.elements\.minhoCode/], ['app/js/settingsui.js', /minhoCode: \['crew'/], ['app/js/proofboard.js', /'minhoCode'/], ['app/sw.js', /js\/minho\.js/], ['app/js/zlab.js', /mnHtml\(reSum\(\)\.c/]]) assert.match(read(f), r, f); });
