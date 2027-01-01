// v228.240 ⚡ 승우 빠른 결재 · 🚫 유진 연속 손실 코인 30분
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), F = await import('../../app/js/acefast.js'), D = await import('../../app/js/desk.js'), P = await import('../../app/js/dainplan.js'), V = await import('../../app/js/acevo.js');
const ah = { arm: 'hk', model: 'claude-haiku-5-5', key: 'x' }, pick = { market: 'KRW-A', name: '에이', ticker: { price: 1000 }, sf: { ret5m: 0.4, ret15m: 0.6, ret60m: 1, value5mVsAvg: 2.5, m5: { rsi14: 58 } }, tape: { buyPct1: 66, paceX: 1.6 }, book: { spreadPct: 0.1 } };
const plan = { stop_price: 990, target_price: 1018 };
test('켜짐 조건: Haiku 전용일 때만', () => {
  assert.equal(S.DEFAULT_SETTINGS.aceFast, 'on'); assert.equal(F.afsOn({ aceFast: 'on', aceOnly: 'hk' }, ah), true); assert.equal(F.afsOn({ aceFast: 'on', aceOnly: 'mix' }, { arm: 'sn' }), false); assert.equal(F.afsOn({ aceFast: 'off', aceOnly: 'hk' }, ah), false); assert.equal(F.afsOn({ aceFast: 'on', aceOnly: 'hk' }, null), false);
});
test('입력은 늘 5줄 · 줄바꿈 섞인 글도 한 줄로 · 짧음', () => {
  const t = F.fastLines({ pick, total: 2.3, need: 2, bull: '좋다\n아주'.repeat(200), bear: '나쁘다', plan, views: { AGGR: { approve: true }, CONS: { approve: false, risk_codes: ['sell_pressure'] } }, hk: { verdict: 'modify', size: 0.5 }, bar: { need: 65, min: 50 }, btc15: -0.1, extra: 'x\ny' });
  assert.equal(t.split('\n').length, 5); assert.ok(t.length < 1000, t.length); assert.match(t, /손절 -1% · 목표 \+1\.8% · 손익비 1\.8 · 크기 ×0\.5/); assert.match(t, /민호 반대\(체결 매도 쏠림\)/); assert.match(t, /66%.*1\.6배/);
  assert.equal(F.fastLines({}).split('\n').length, 5); assert.doesNotMatch(F.fastLines({}), /NaN|undefined|null/);
  assert.ok(F.fastSys({ small: true, cond: true }).length < 1100);
});
test('요청: 생각 끔 · 낮음 · 짧은 답 · 이유가 근거로 · 시간 기록', async () => {
  mem.clear(); const q = []; const r = await F.fastAsk({ ask: async x => { q.push(x); return { json: { verdict: 'reject', confidence: 30, size: 0.25, risk_codes: ['sell_pressure'], reason: '1분 매수 체결 35%라 매도 우세' }, usd: 0.0002, model: x.model }; } }, F.fastReq({ pick, plan }), ah);
  assert.equal(q[0].noThink, true); assert.equal(q[0].effort, 'low'); assert.ok(q[0].maxTokens <= 500 && q[0].timeoutMs <= 12e3); assert.equal(q[0].fast, undefined); assert.equal(q[0].model, 'claude-haiku-5-5');
  assert.equal(r.ah, 'x'); assert.equal(r.json.summary, r.json.reason); assert.ok(V.avConcrete(r.json, ['sell_pressure']), '진짜 위험 기각은 그대로 막힘'); assert.equal(F.fastStat().n, 1); assert.match(F.fastTx({}), /1번 0\.29원/);
  const v = P.aceVerdictOf(F.fastFill({ verdict: 'modify', confidence: 70, size: 0.5, risk_codes: [], reason: 'RSI 58' }), plan, 1000, true); assert.equal(v.size, 0.5); assert.equal(v.plan.stop_price, 990); assert.equal(v.plan.target_price, 1018);
});
test('늦거나 잘리면 한 번만 더 · 또 실패면 던짐 · 다른 오류는 바로 던짐', async () => {
  let n = 0; const T = () => Object.assign(new Error('Request timed out.'), { usd: 0.1 });
  const r = await F.fastAsk({ ask: async () => { if (!n++) throw T(); return { json: { reason: 'a' }, usd: 0.2 }; } }, {}, ah); assert.equal(n, 2); assert.ok(Math.abs(r.usd - 0.3) < 1e-9);
  n = 0; await assert.rejects(F.fastAsk({ ask: async () => { n++; throw T(); } }, {}, ah), e => Math.abs(e.usd - 0.2) < 1e-9); assert.equal(n, 2);
  n = 0; await assert.rejects(F.fastAsk({ ask: async () => { n++; throw new Error('키 없음'); } }, {}, ah)); assert.equal(n, 1);
});
test('🚫 유진 전담 코인: 오늘 3번 연속 손절 → 30분만 쉼 · 1번 손절은 15분 그대로', () => {
  const now = Date.parse('2026-12-31T12:00:00+09:00'), t = m => ({ via: 'desk', market: 'KRW-A', pct: -0.5, at: new Date(now - m * 60e3).toISOString() });
  const L = [t(120), t(60), t(20)]; const r = D.coinRest(L, 'KRW-A', now); assert.equal(r.kind, 'day'); assert.equal(r.until, now + 10 * 60e3); assert.match(r.why, /30분/); assert.equal(D.coinRest(L, 'KRW-A', now + 11 * 60e3), null); assert.equal(D.coinRest([t(16)], 'KRW-A', now), null); assert.equal(D.coinRest([t(10)], 'KRW-A', now).kind, 'cool');
});
// ── 빠른 결재로 회의 끝까지 ─────
const M = await import('../../app/js/meetcode.js');
const A = await import('../../app/js/agents.js');
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (ace = {}, cons = 'approve', over = {}) => {
  mem.clear(); M._mcReset(); const P = [pickR(over)], calls = [], reqs = [], said = [];
  const ans = { CONS: { verdict: cons, reasons: '민호', risk_codes: cons === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 1, premortem: '급락', hard: '' }, ACE: { verdict: 'approve', confidence: 80, size: 1, stop: 0, target: 0, reason: 'r', premortem: 'p', risk_codes: [], risk_evidence: '', summary: '삼', ...ace }, VIBE: { regime: 'risk_on', summary: 'v', evidence: [], items: [] } };
  const llm = { ready: true, ask: async q => { calls.push(q.who); reqs.push(q); return { json: structuredClone(ans[q.who] || { summary: '', items: P.map(p => ({ market: p.market, score: 2, view: '', evidence: [] })), mood: '', tags: [] }), text: '', model: q.model }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', meetCode: 'on', aceSign: 'haiku', mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: { TARO: { n: 0, w: 1 } }, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, today: '2026-12-31', minutesLeft: 300, needConf: 50, zenOff: true, newsFetch: async () => { throw new Error('x'); }, communityFetch: async () => { throw new Error('x'); }, tapeRead: async () => ({ summary: '체결', items: [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }], data: { 'KRW-AAA': P[0].tape } }) };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] });
  return { r, calls, reqs, said, ctx };
};
test('회의 끝까지: 숫자 있는 위험 기각은 관망 · 근거 없는 기각은 작게 · 작게 사기는 작게', async () => {
  const a = await run({ verdict: 'reject', confidence: 20, size: 0, risk_codes: ['sell_pressure'], reason: '1분 매수 체결 35%라 매도 우세', summary: '' }); assert.equal(a.r.decision, 'HOLD');
  const b = await run({ verdict: 'reject', confidence: 20, size: 0, risk_codes: [], reason: '느낌이 안 좋음', summary: '' }); assert.equal(b.r.decision, 'BUY', JSON.stringify([b.r.reason, b.said.slice(-4)])); assert.ok(b.r.ace.size_multiplier <= 0.5, b.r.ace.size_multiplier);
  const c = await run({ verdict: 'small_buy', confidence: 60, size: 0.3, reason: 'RSI 58' }); assert.equal(c.r.decision, 'BUY'); assert.ok(c.r.ace.size_multiplier <= 0.5, c.r.ace.size_multiplier);
});
test('파일 목록', () => { assert.ok(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8').includes("'js/acefast.js'")); });
