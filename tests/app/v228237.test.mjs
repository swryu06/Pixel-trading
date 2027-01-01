// 🧮 v228.237 회의 직원 코드 전환 · 🐢 유진 터틀 연습 · 👔 승우 중간·한도 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), M = await import('../../app/js/meetcode.js'), T = await import('../../app/js/yjturtle.js'), Z = await import('../../app/js/zenoff.js'), F = await import('../../app/js/acefab.js'), SB = await import('../../app/js/smallbuy.js'), R = await import('../../app/js/risk.js'), L = await import('../../app/js/zlab.js'), { SCALP } = await import('../../app/js/sim.js');
const C = M.MEET_CONFIG;
test('설정 묶음: 얼려 둠 · 기본 켬 · 최소 손절 폭은 sim.js 와 같음', () => {
  assert.ok(Object.isFrozen(C) && Object.isFrozen(C.bull)); assert.equal(S.DEFAULT_SETTINGS.meetCode, 'on'); assert.equal(C.plan.minStopPct, SCALP.stopMin); assert.equal(M.mcOn({}), false); assert.equal(M.mcOn({ meetCode: 'on' }), true);
});
test('강혁: +0.8% 이상 중 가장 낮은 목표 · 없으면 null', () => {
  const r = M.calc_bull_target({ px: 1000, mx: { h15: [1003, 1015], h60: [1030], atr: 5, vt: 1012, s1: 1, s5: 1, s15: 0 }, vol: 1.6, buy1: 60 });
  assert.equal(r.target, 1009); assert.equal(r.by, 'ATR×1.8'); assert.equal(r.score, 4);
  assert.equal(M.calc_bull_target({ px: 1000, mx: { h15: [1003], atr: 1 } }).target, null);
});
const ob = (px, k, at) => ({ a: Array.from({ length: 10 }, (_, i) => [px + 1 + i, i === at ? k : 1e6]), b: Array.from({ length: 10 }, (_, i) => [px - i, 1e6]) });
test('동헌: 매도벽 · 지지선 · 윗꼬리', () => {
  const r = M.calc_bear_risk({ px: 1000, mx: { sup: 998, w1: 60, w5: 10 }, ob: ob(1000, 1e7, 4) });
  assert.equal(r.wall.price, 1005); assert.ok(r.wall.x >= 2.5); assert.deepEqual(r.flags, ['wall', 'support', 'wick']); assert.equal(r.level, 'mid');
  assert.equal(M.calc_bear_risk({ px: 1000, mx: {}, ob: null }).level, 'none');
});
test('다인: 벽 1칸 아래 목표 · 손절 최대 −1.2% · 넓히지 않음 · 손익비 낮으면 6,000원', () => {
  const base = { stop_price: 980, target_price: 1030 }, r = M.build_trade_plan({ px: 1000, base, bull: { target: 1020, by: 'x' }, bear: { wall: { price: 1015, x: 3 }, support: 995 }, orderKRW: 12000 });
  assert.ok(r.target < 1015 && r.target >= 1013); assert.ok(r.stop <= 995 && r.stop >= 988); assert.equal(r.split, true); assert.equal(r.minOnly, false);
  const w = M.build_trade_plan({ px: 1000, base, bull: {}, bear: {} }); assert.ok(w.sp <= 1.2 + 1e-9);
  const n = M.build_trade_plan({ px: 1000, base: { stop_price: 992, target_price: 1030 }, bull: { target: 1008.5 }, bear: {} }); assert.equal(n.minOnly, true);
});
const B = { score: 5.2, buy: 5, defect: '', btcUp: true, btc1h: 0.1, cool: false, lossRun: 0, dayLeft: 0.9, rs1h: 2, rs4h: 0, vol: 2.5, buy1: 65, rr: 1.3, s60: 0 };
test('태오: 필수 전부 + 강화 2개면 ×1.5 · 하나라도 모자라면 ×1 · 모르면 안 늘림', () => {
  assert.equal(M.calc_aggressive_boost(B).k, 1.5);
  for (const o of [{ score: 4.9 }, { buy: 4 }, { defect: 'x' }, { btcUp: null }, { btc1h: -0.3 }, { cool: true }, { lossRun: 2 }, { dayLeft: 0.4 }, { dayLeft: null }, { rs1h: 1, vol: 1 }]) assert.equal(M.calc_aggressive_boost({ ...B, ...o }).k, 1, JSON.stringify(o));
});
test('서진: 결함 3종만 기각 · 낮은 경고 ×0.5 · 중간·민호 반대 6,000원', () => {
  const o = { news: 0, spread: 0.05, bids: 1e8, orderKRW: 1e5, bear: { level: 'none', why: [] }, plan: { minOnly: false } }, v = x => M.decide_risk_verdict({ ...o, ...x });
  assert.equal(v({}).verdict, 'PASS'); assert.equal(v({ news: -2 }).verdict, 'REJECT'); assert.equal(v({ hv: '해킹' }).verdict, 'REJECT'); assert.equal(v({ spread: 0.25 }).verdict, 'REJECT'); assert.equal(v({ bids: 1.9e5 }).verdict, 'REJECT');
  assert.equal(v({ bear: { level: 'low', why: [], wall: { distPct: 0.4, x: 3 } } }).verdict, 'REJECT');
  const a = v({ bear: { level: 'low', why: ['x'] } }); assert.deepEqual([a.verdict, a.k, a.minOnly], ['REDUCE', 0.5, false]);
  for (const x of [{ bear: { level: 'mid', why: [] } }, { cons: { no: 1 } }, { plan: { minOnly: true, why: [] } }]) assert.equal(v(x).minOnly, true);
});
test('민재·재윤·헌재 점수: 범위 · 과열 감점 · 자료 없으면 0', () => {
  assert.equal(M.calc_chart_score({ e1: 1, e5: 1, e15: 1, e60: 1, rsi: 55, bb: 0.7, volX: 2, r5: 0.5 }).score, 1.5); assert.ok(M.calc_chart_score({ e5: 1, rsi: 80, bb: 1.1 }).score < 0); assert.equal(M.calc_chart_score({}).score, 0);
  assert.equal(M.calc_money_flow_score({ rank: 3, bidX: 2, buy1: 62, spread: 0.05 }).score, 2); assert.ok(M.calc_money_flow_score({ rank: 200, spread: 0.3, buy1: 38 }).score <= -2);
  assert.equal(M.calc_futures_ref_score(null).score, 0); assert.ok(M.calc_futures_ref_score({ fund: 0.12, oi: -4, ret: 1 }).score <= -1.5); assert.equal(M.calc_futures_ref_score({ fund: -0.02, oi: 4, ret: 1 }).score, 1);
});
test('주문 크기: 코드 목표는 위로 안 올림 · ×1.5 도 한도 안 · 6,000원 표시', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.02, riskPerTradePct: 2, maxPositionPct: 40, minSizePct: 50 }, a = o => R.sizePlan({ price: 1000, plan: { stop_price: 990, target_price: 1009, mct: 1, ...o }, atrPct: 0.5, cfg, equity: 7e5, cash: 7e5, scalp: true, ...(o.up15 ? { guardMult: 1.5 } : {}) });
  assert.equal(a({}).targetPct, 0.9); assert.ok(!a({}).reject); assert.ok(a({ up15: 1 }).krw <= 280000); assert.match(a({ target_price: 1000.5 }).reject, /거의 닿아/);
  assert.equal(SB.sbWeak({ ai: { mc6: 1 }, meetTotal: 6 }), true); assert.equal(SB.sbWeak({ via: 'wait', pick: { nc6: 2 }, meetTotal: 6 }), true); assert.equal(SB.sbWeak({ via: 'wait', pick: { nc6: 1 }, meetTotal: 6 }), false);
});
test('👔 승우: Haiku 중간 · 결재 한도 없음 (끄면 예전 한도)', () => {
  const p = F.ahPick({ cs: 3 }, {}, { aceOnly: 'hk' }); assert.equal(p.arm, 'hk'); assert.equal(p.effort, 'medium'); assert.equal(F.ahPick({ cs: 3 }, {}, { aceOnly: 'mix' }).arm, 'sn');
  assert.equal(S.DEFAULT_SETTINGS.aceNoCap, 'on'); mem.clear(); const now = Date.now(); for (let i = 0; i < 205; i++) Z.capTake(now, 'm', { aceNoCap: 'on' });
  assert.equal(Z.capOk(Z.capRead(now, { aceNoCap: 'on' }), false), true); assert.equal(Z.capOk(Z.capRead(now, { aceNoCap: 'off' }), false), false);
});
test('영민 6시간 캐시 · 실패하면 지난 것 · 기찬 최종 후보', async () => {
  mem.clear(); M._mcReset(); const st = {}, ctx = { snap: { picks: [{ market: 'KRW-A' }] }, reuse: { get: k => st[k], set: (k, v) => { st[k] = v; } } }; let n = 0; const fr = async () => { n++; return { regime: 'neutral', summary: 's', items: [] }; }, t = 1e12;
  await M.vibeOnce(ctx, fr, t); const b = await M.vibeOnce(ctx, fr, t + 5 * 3600e3); assert.equal(n, 1); assert.equal(b.reused, true); assert.equal(b.items[0].score, 0); await M.vibeOnce(ctx, fr, t + 6.1 * 3600e3); assert.equal(n, 2);
  const c = await M.vibeOnce(ctx, async () => { throw new Error('x'); }, t + 13 * 3600e3); assert.equal(c.reused, true);
  assert.deepEqual(M.newsFinals([{ p: { market: 'a' }, code: 1 }, { p: { market: 'b' }, code: 3 }, { p: { market: 'c' }, code: 2 }], 2), ['b', 'c']); assert.equal(M.newsFinals(null, 2), null);
});
test('승우 코드 결재 비교: 1시간 뒤 채점', () => {
  mem.clear(); const t = Date.now(); M.aceShadow({ m: 'KRW-A', px: 100, live: false, code: true, size: 1 }, t); const e = { cfg: { feePct: 0.04, slippagePct: 0.02 }, polls: [{ at: t + 61 * 60e3, px: { 'KRW-A': 101 } }] };
  M.aceTick(e, t + 61 * 60e3); assert.deepEqual(M.aceBook(), { rows: [[t, 'KRW-A', 0, 1, 0.88]], pend: [] });
});
test('🐢 터틀: BTC 일봉 · 신호 · 상위 20% · 추적 손절은 저가 먼저', () => {
  const D = 86400e3, H = 3600e3, now = 100 * D; assert.equal(T.tuBtc(Array.from({ length: 25 }, (_, i) => ({ at: (75 + i) * D, c: 100 + i })), now), true); assert.equal(T.tuBtc([], now), null);
  const h0 = 1000 * H, Bs = Array.from({ length: 24 }, (_, i) => ({ at: h0 - (24 - i) * H, o: 100, h: 101, l: 99, c: 100, v: 10 })); assert.equal(T.tuBar(Bs, h0).hit, false);
  Bs[23] = { ...Bs[23], c: 103, h: 103, v: 30 }; const x = T.tuBar(Bs, h0); assert.equal(x.hit, true); assert.ok(x.r4 > 2.9); assert.equal(T.tuBar(Bs, h0 + H), null, '봉이 비면 모름');
  const Q = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`KRW-${i}`, { hit: true, r4: i }])); assert.deepEqual(T.tuPick(Q).sort(), ['KRW-16', 'KRW-17', 'KRW-18', 'KRW-19']);
  const q = 15 * 60e3, p = { m: 'A', t: 0, e: 100, pk: 100, s: 0 }; const s = T.tuStep(p, [{ at: 0, o: 100, h: 110, l: 99, c: 109 }, { at: q, o: 109, h: 109, l: 108, c: 108 }], 3 * q); assert.equal(s.done.px, 110 * 0.985);
  assert.equal(T.tuStep(p, [{ at: 0, o: 100, h: 110, l: 98, c: 109 }], 2 * q).done.px, 98.5);
});
test('무덤칸 4개 · 실험칸 카드', () => {
  for (const id of ['t5bb', 't5pull', 't5tur', 't5vwap']) assert.ok(L.GRAVE.some(g => g.id === id && g.why));
  assert.match(L.turHtml({ rows: [[1, 'a', 1, 2]], open: [] }), /터틀/); assert.match(L.aceHtml({ rows: [[1, 'a', 1, 1, 0.5]], pend: [] }), /같은 답 1\/1/); assert.match(L.mcHtml([]), /다음 회의부터/);
  const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'); for (const f of ['meetcode', 'yjturtle']) assert.ok(sw.includes(`'js/${f}.js'`));
});
// ── 가짜 회의 끝까지 ─────
const A = await import('../../app/js/agents.js');
const pick = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (over = {}, cons = 'approve') => {
  mem.clear(); M._mcReset(); const P = [pick(over)], calls = [], reqs = [], said = [];
  const ans = { CONS: { verdict: cons, reasons: '민호', risk_codes: cons === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 1, premortem: '급락', hard: '' }, ACE: { verdict: 'approve', confidence: 80, size: 1, stop: 0, target: 0, reason: 'r', premortem: 'p', risk_codes: [], risk_evidence: '', summary: '삼' }, VIBE: { regime: 'risk_on', summary: 'v', evidence: [], items: [] } };
  const llm = { ready: true, ask: async q => { calls.push(q.who); reqs.push(q); return { json: structuredClone(ans[q.who] || { summary: '', items: P.map(p => ({ market: p.market, score: 2, view: '', evidence: [] })), mood: '', tags: [] }), text: '', model: q.model }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', meetCode: 'on', aceSign: 'haiku', minhoCode: 'haiku' /* 예전 AI 민호 길 (되돌리기) · 코드 민호는 v228267 */, mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: { TARO: { n: 0, w: 1 } }, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, today: '2026-12-31', minutesLeft: 300, needConf: 50, zenOff: true, newsFetch: async () => { throw new Error('x'); }, communityFetch: async () => { throw new Error('x'); }, tapeRead: async () => ({ summary: '체결', items: [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }], data: { 'KRW-AAA': P[0].tape } }) };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] });
  return { r, calls, reqs, said, ctx };
};
test('회의 끝까지: AI 는 기찬·영민·민호·승우만 · 계획은 코드 · 근거 기록이 남음', async () => {
  const { r, calls, reqs, said } = await run();
  assert.equal(r.decision, 'BUY', JSON.stringify([r.decision, r.reason, r.board, said.slice(-6)])); for (const w of ['TARO', 'DIANA', 'LEVI', 'BULL', 'BEAR', 'INSP', 'AGGR', 'NEUT', 'ZEN']) assert.ok(!calls.includes(w), calls.join(','));
  assert.equal(calls.filter(w => w === 'CONS').length, 1); const a = reqs.find(q => q.who === 'ACE'); assert.equal(a.effort, 'low'); assert.equal(a.noThink, true); assert.equal(a.user.split('\n').length, 5); if (process.env.MC_SHOW) console.log(a.user, a.system.length); assert.equal(r.plan.mct, 1); assert.ok(r.plan.target_price > 1007 && r.plan.stop_price >= 988);
  for (const w of ['BULL', 'BEAR', 'INSP', 'AGGR', 'NEUT', 'CONS']) assert.ok(said.some(x => x[0] === w), w);
  const L1 = M.mcLog(); assert.ok(L1.some(x => x.fn === 'scores')); const m = L1.find(x => x.fn === 'meet'); assert.ok(m.out.decide_risk_verdict.why.length); assert.equal(M.aceBook().pend.length, 1); if (process.env.MC_SHOW) console.log(JSON.stringify(m, null, 1));
});
test('민호 반대 → 막지 않고 6,000원 · 진짜 결함이면 승우를 안 부름', async () => {
  const b = await run({}, 'reject'); assert.equal(b.r.decision, 'BUY'); assert.equal(b.r.ai.mc6, 1); assert.ok(b.r.ace.size_multiplier <= 0.5);
  const x = await run({ obk: { a: [[1001, 2e6], [1002, 2e6], [1003, 9e7], [1004, 2e6], [1005, 2e6], [1006, 2e6], [1007, 2e6], [1008, 2e6]], b: [[1000, 3e7], [999, 3e7], [998, 3e7]], sp: 0.1 } });
  assert.equal(x.r.decision, 'HOLD'); assert.equal(x.r.reason, 'risk'); assert.ok(!x.calls.includes('ACE')); assert.match(x.r.riskWhy, /매도벽/);
});
test('기찬: 최종 후보 기사만 AI · 다른 후보의 큰 악재는 AI 없이도 막음', async () => {
  const { hardVeto } = await import('../../app/js/setups.js'), P = ['A', 'B'].map(x => ({ ...pick({}), market: `KRW-${x}`, name: `코인${x}` })), now = Date.now(); let n = 0, u = '';
  const llm = { ask: async q => { n++; u = q.user; return { json: { summary: 's', mood: '', tags: [], items: [{ market: 'KRW-A', score: 1, view: 'v', evidence: [] }] } }; } }, bad = { market: 'KRW-B', news: { title: '코인B 해킹 피해 발생', src: 't', pub: now } };
  const mk = f => ({ cfg: { ...S.DEFAULT_SETTINGS, style: 'scalp', novaLate: 'off' } /* 예전 길 */, snap: { picks: P }, today: '2026-12-31', newsF: ['KRW-A'], newsFocus: f, newsFetch: async () => { throw new Error('x'); } });
  const a = await A.nova(llm, mk([bad])); assert.equal(n, 0); assert.ok(hardVeto('KRW-B', a, '코인B')); assert.equal(hardVeto('KRW-A', a, '코인A'), '');
  let sv = null; const c1 = { ...mk([bad, { market: 'KRW-A', news: { title: '코인A 대형 협력', src: 't', pub: now } }]), saveNews: x => { sv = x; } }, b = await A.nova(llm, c1); assert.equal(n, 1); assert.doesNotMatch(u, /해킹/); assert.equal(b.items.find(i => i.market === 'KRW-A').score, 1); assert.ok(hardVeto('KRW-B', b, '코인B'));
  const r = await A.nova(llm, { ...c1, newsCache: sv }); assert.equal(n, 1); assert.equal(r.items.find(i => i.market === 'KRW-A').score, 1);
});
