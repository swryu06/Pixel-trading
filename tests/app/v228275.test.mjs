// v228.275 📏 회의 매수 일직선 4단계 · 6,000원 고정 · 스윙 3% vs 1.2% · 승격 관문 · 설치 표시 겹침
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), L = await import('../../app/js/meetline.js'), A = await import('../../app/js/agents.js'), M = await import('../../app/js/meetcode.js'), W = await import('../../app/js/swing.js'), J = await import('../../app/js/journal.js');
S.DEFAULT_SETTINGS.meetOne = 'off'; // 🪑 v228.277 새 회의 전 4단계 길 시험
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 500));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), H = 3600e3;
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 }, cf: { mtf: 3 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (over = {}, cx = {}, ctx0 = {}) => {
  mem.clear(); M._mcReset(); const P = (Array.isArray(over) ? over : [over]).map(pickR), calls = [], said = [], score = cx.score ?? 2;
  const llm = { ready: true, ask: async q => { calls.push(q.who); return { json: q.who === 'VIBE' ? { regime: 'risk_on', summary: 'v', evidence: [], items: [] } : { summary: '', items: P.map(p => ({ market: p.market, score, view: '', evidence: [] })), mood: '', tags: [] }, text: '', model: q.model }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', meetCode: 'on', aceSign: 'code', ...cx, mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: { TARO: { n: 0, w: 1 } }, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, today: '2026-12-31', minutesLeft: 300, needConf: 99, zenOff: true, newsFetch: async () => { throw new Error('x'); }, communityFetch: async () => { throw new Error('x'); }, tapeRead: async () => ({ summary: '체결', items: P.map(p => ({ market: p.market, score, view: '', evidence: [] })) }), ...ctx0 };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] });
  return { r, calls, said, ctx, log: L.mlBook().rows };
};
test('관문: 네 줄만 · 경계 값', () => {
  const ok = { mtf: 2, pn: 34.9, imb: -0.29, total: 50, need: 50 }; assert.equal(L.mlGate(ok), '');
  assert.match(L.mlGate({ ...ok, mtf: 1 }), /차트 방향 1/); assert.match(L.mlGate({ ...ok, mtf: null }), /못 읽음/); assert.match(L.mlGate({ ...ok, pn: 35 }), /흔들림/); assert.match(L.mlGate({ ...ok, imb: -0.3 }), /쏠림/); assert.match(L.mlGate({ ...ok, total: 49 }), /팀 점수 49점/); assert.match(L.mlGate({ ...ok, total: null }), /팀 점수/);
  assert.equal(L.mlGate({ ...ok, pn: null, imb: null }), '');
});
test('켜짐 조건: 기본 켬 · 끔 · 직접 주문 · Haiku 결재면 예전 길', () => {
  const c = { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'live' }; assert.equal(S.DEFAULT_SETTINGS.meetLine, 'on'); assert.equal(L.mlOn(c), true); for (const o of [{ meetLine: 'off' }, { mode: 'hand' }, { aceSign: 'haiku' }, { style: 'swing' }]) assert.equal(L.mlOn({ ...c, ...o }), false);
});
test('회의 끝까지: 통과하면 매수 · 확신 기준(99)을 안 봄 · 토론·결재 AI 0번 · 한 줄 기록', async () => {
  const a = await run(); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.r.notes) + JSON.stringify(a.said.slice(-4))); assert.equal(a.r.ml, 1); assert.equal(A.passes(a.r, a.ctx), true); assert.match(A.verdictLine(a.r, a.ctx), /📏 매수/); for (const w of ['BULL', 'BEAR', 'ZEN', 'ACE', 'CONS', 'AGGR', 'NEUT', 'BLITZ']) assert.ok(!a.calls.includes(w), w);
  assert.ok(a.r.plan.sp >= 0.5 && a.r.plan.sp <= 1.2, String(a.r.plan.sp)); const x = a.log[0]; assert.deepEqual([x.m, x.ok, x.mtf, x.v.length, x.bn], ['KRW-AAA', 1, 3, 7, null]); for (const k of ['t', 'w', 'pn', 'imb', 'sp', 's', 'n', 'c', 'b', 'mh', 'px']) assert.ok(k in x, k);
});
test('회의 끝까지: 관문·절대 차단에 걸리면 안 삼 · 이유가 남음', async () => {
  const no = async (o, re, cx, c0) => { const a = await run(o, cx, c0); assert.notEqual(a.r.decision, 'BUY', String(re)); assert.match(a.log.at(-1)?.w || JSON.stringify(a.r.notes), re); return a; };
  const g = await no({ cf: { mtf: 1 } }, /차트 방향/); assert.equal(g.r.reason, 'line'); await no({ book: { imbalance: -0.5, spreadPct: 0.05 } }, /쏠림/); await no({ sf: { ...pickR().sf, ret5m: -3.5 } }, /급락/);
  await no({ book: { imbalance: 0.4, spreadPct: 0.3 } }, /호가 차이/); await no({ obk: { ...pickR().obk, b: [[1000, 1000]] } }, /잔량/); await no({}, /팀 점수/, {}, { bar: { risk_on: { add: 90 } } });
  assert.match(JSON.stringify((await run({}, {}, { bar: { risk_on: { add: 90 } } })).r.notes), /팀 점수/); const b = await run({}, { meetLine: 'off' }); assert.equal(b.r.ml, undefined); assert.equal(b.log.length, 0);
});
test('회의 끝까지: 못 사는 코인은 건너뜀 · 1등이 막히면 다음 코인 심사', async () => {
  const a = await run([{}, { market: 'KRW-BBB', name: '비' }], {}, { canBuy: p => ({ why: p.market === 'KRW-AAA' ? '보유 한도' : '' }) }); assert.equal(a.r.market, 'KRW-BBB'); assert.equal(a.r.decision, 'BUY'); assert.deepEqual(a.r.pskip.map(x => x.market), ['KRW-AAA']);
});
function eng(cfg = {}, st = {}) {
  const buys = [], says = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => says.push(t) : () => {}) }));
  Object.assign(e.cfg, { ...S.DEFAULT_SETTINGS, claudeKey: '', mode: 'live', style: 'scalp', scalpAuto: true, protect: false, capitalKRW: 7e5, maxPositionPct: 40, riskPerTradePct: 2, dailyLossPct: 15, maxOpen: 30, maxTradesPerDay: 300, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {}, ...st }); Object.assign(e.st.day, { realized: 0, trades: 0, startEquity: 7e5 }); e.equity = () => 7e5;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => 1e6, leftover: () => [], preBuy: e.broker?.preBuy, buy: async (s, m, krw, px, plan) => { const k = e.brdKrw ? e.brdKrw(m, krw, plan) : krw; buys.push(k); return { qty: k / px, avg: px, cost: k, fee: 0 }; } };
  e.api = { ticker: async m => [{ market: m, trade_price: 1000 }], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => [] }; return { e, buys, says };
}
const R = (o = {}) => ({ ml: 1, decision: 'BUY', market: 'KRW-AAA', name: '에이', pick: pickR(), plan: { sp: 0.9, tp: 1.8, size_pct: 100 }, zen: { thesis: 't', invalidation: 'i' }, ace: { decision: 'BUY', confidence: 12 }, via: 'meet', ...o });
test('진짜 엔진: 늘 15,000원 · 손절 상한 1.2% · 꼬리표', async () => {
  for (const sp of [0.3, 0.9, 1.2, 3]) { mem.clear(); const x = eng(); x.e.mlId = ''; const b0 = x.e.brdKrw; x.e.brdKrw = (m, k, p) => { b0?.call(x.e, m, k, p); return k / 2; }; assert.equal(await x.e.propose(R({ plan: { sp, tp: 1.8 } })), 'buy', x.says.join('|')); assert.deepEqual(x.buys, [15000], x.says.join('|')); const p = x.e.st.positions[0]; assert.equal(p.ai.ml, 1); assert.ok((1 - p.stop / p.entry) * 100 <= 1.2001); }
});
test('진짜 엔진: 우회로·안전장치', async () => {
  mem.clear(); let x = eng(); assert.equal(await x.e.propose(R({ ml: undefined })), 'block', '4단계를 안 거친 회의 매수'); assert.equal(await x.e.propose(R({ decision: 'HOLD' })), 'block'); assert.equal(await x.e.scout(pickR(), 90, 50), undefined); assert.deepEqual(x.buys, []);
  x = eng({}, { kill: true }); assert.equal(await x.e.propose(R()), 'block'); x = eng({ maxTradesPerDay: 0 }); x.e.st.day.trades = 999; x.e.cfg.maxTradesPerDay = 1; assert.equal(await x.e.propose(R()), 'block', x.says.join('|'));
  x = eng(); x.e.st.day.realized = -2e5; assert.equal(await x.e.propose(R()), 'block', '하루 손실 한도'); x = eng({ maxPositionPct: 0.5 }); assert.equal(await x.e.propose(R()), 'block'); assert.match(x.says.join('|'), /한 코인 한도/); x = eng(); x.e.broker.cashKRW = async () => 6010; assert.equal(await x.e.propose(R()), 'cash'); assert.deepEqual(x.buys, []);
});
test('다른 길의 주문 금액은 안 건드림', () => { const e = { brdKrw: (m, k) => k / 2, broker: {}, mlId: 'a' }; L.mlFix(e); L.mlFix(e); assert.equal(e.brdKrw('M', 6000, { posId: 'a' }), 6000); assert.equal(e.brdKrw('M', 6000, { posId: 'b' }), 3000); const t = { brdKrw: () => { throw new Error('쉼'); }, broker: {}, mlId: 'a' }; L.mlFix(t); assert.throws(() => t.brdKrw('M', 6000, { posId: 'a' }), /쉼/); });
test('승격 관문: 100건·14일·앞뒤·상위 2% · 스스로 안 늘림', () => {
  const mk = (n, d, y) => Array.from({ length: n }, (_, i) => ({ t: 1e12 + i * (d * 864e5 / (n - 1)), m: `KRW-C${i}`, ok: 1, y: y(i) })); assert.equal(L.mlProof(mk(100, 14, () => 0.2)).ok, true); assert.equal(L.mlProof(mk(99, 14, () => 0.2)).ok, false); assert.equal(L.mlProof(mk(100, 13, () => 0.2)).ok, false);
  const t = L.mlProof(mk(100, 20, i => (i === 10 || i === 80 ? 30 : -0.1))); assert.equal(t.per > 0, true); assert.equal(t.ok, false, '두 건이 끌어올림'); assert.equal(L.mlProof(mk(100, 20, i => (i < 50 ? 1 : -0.1))).ok, false); assert.equal(L.mlProof([]).ok, false); assert.doesNotMatch(read('app/js/meetline.js'), /big_meeting\s*=|mlProof\([^)]*\)\.ok\s*\?\s*[\d]/);
});
test('엔진별 × 바이낸스 집계 · 1시간 뒤 채점 · 화면', () => {
  mem.clear(); const T = [{ pid: 1, market: 'KRW-BTC', via: 'tk:a', pct: 1, mode: 'live' }, { pid: 2, market: 'KRW-BTC', via: 'meet', pct: -1, mode: 'live', ai: { ml: 1 } }, { pid: 2, market: 'KRW-BTC', via: 'meet', pct: 3, mode: 'live', ai: { ml: 1 } }, { pid: 3, market: 'KRW-ZZZ', via: 'meet', pct: -2, mode: 'live' }, { pid: 4, market: 'KRW-BTC', via: 'fast', pct: 9, mode: 'live' }, { pid: 5, market: 'KRW-BTC', via: 'meet', pct: 9, mode: 'dry' }], E = L.mlEngines(T, [{ m: 'KRW-BTC', s: 'done', r: 2 }, { m: 'KRW-BTC', s: 'open' }], ['BTC'], 'live');
  assert.deepEqual([E.yj.all.n, E.ml.all.n, E.ml.all.per, E.old.all.n, E.old.off.n, E.sw.on.per], [1, 1, 100, 1, 1, 200]); assert.equal(L.mlEngines(T, [], [], 'live').ml.unk, 1);
  const now = Date.now(), e = { cfg: { feePct: 0.04, slippagePct: 0.05 }, polls: [{ at: now, px: { 'KRW-A': 101 } }], bn: { markets: new Set(['A', ...Array.from({ length: 60 }, (_, i) => `X${i}`)]) } }; S.save(L.ML.key, { since: 1, rows: [{ t: now - H - 1e3, m: 'KRW-A', ok: 1, px: 100, bn: null, v: [] }, { t: now - 3 * H, m: 'KRW-B', ok: 1, px: 100, bn: null }], bn: [], bnAt: 0 });
  L.mlTick(e, now); const b = L.mlBook(); assert.deepEqual([b.rows[0].m, b.rows.find(r => r.m === 'KRW-A').y, b.rows.find(r => r.m === 'KRW-A').bn, b.rows.find(r => r.m === 'KRW-B').x, b.rows.find(r => r.m === 'KRW-B').bn], ['KRW-A', 0.82, 1, 1, 0].map((v, i) => (i ? v : b.rows[0].m))); assert.equal(L.bnTag('KRW-A'), 1);
  const h = L.mlCard({ ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'live' }); assert.match(h, /증액 잠금/); assert.match(h, /비상장/); assert.doesNotMatch(h, /undefined|NaN|null/);
});
test('스윙: 3%와 1.2% 짝 비교 셈', () => {
  const C = W.swCmp([{ s: 'done', r: 5, r12: -1.4, t12: 1 }, { s: 'done', r: -3.2, r12: -1.4, t12: 1 }, { s: 'done', r: 2, r12: 2 }, { s: 'done', r: 9 }]); assert.deepEqual([C.n, C.cut, C.back, C.s3.win, C.s12.win], [3, 2, 1, 67, 33]);
});
test('설치 표시가 겹치는 모듈이 없음 · 네 장치가 진짜로 붙음', () => {
  const own = new Map(); for (const f of readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js'))) for (const m of read('app/js/' + f).matchAll(/if \(!P \|\| P\.(\w+)[^\n]*?return;?\s*P\.\1 = 1/g)) own.set(m[1], [...(own.get(m[1]) || []), f]);
  assert.ok(own.size > 30, String(own.size)); assert.deepEqual([...own].filter(([, v]) => v.length > 1), []); const P = Engine.prototype; for (const k of ['__swIn', '__swgIn', '__mlIn', 'mbInst', 'mbMinInst']) assert.ok(P[k], k); assert.equal(typeof P.mbDeskF, 'function');
});
test('연결', () => { for (const [f, r] of [['app/index.html', /<select name="meetLine"><option value="on">/], ['app/js/main.js', /c\.meetLine = f\.elements\.meetLine/], ['app/js/settingsui.js', /meetLine: \['rules'/], ['app/js/proofboard.js', /'meetLine'/], ['app/js/backup.js', /'meetLineLog'/], ['app/js/store.js', /meetLineLog: '/], ['app/sw.js', /js\/meetline\.js/], ['app/js/zlab.js', /mlCard\(/]]) assert.match(read(f), r, f); assert.ok(J.OUTCOME_LABEL.line); });
