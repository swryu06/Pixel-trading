// 📝 v229 다인 계획 + 🛡 리스크 팀 Haiku(깊게 생각) + 🧱 코드 바닥 · 도현 없앰 · 성안은 다인에 합침
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/dainplan.js');
const { LLM } = await import('../../app/js/llm.js');
const { SCALP } = await import('../../app/js/sim.js');
const { ZO } = await import('../../app/js/zenoff.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const BASE = { stop_price: 985, target_price: 1030, size_pct: 100, code: true, kn: { stopX: 1, tgtX: 1 }, planSrc: 'BLITZ', rt: 0.2, calc: ['성안 코드'], summary: '성안 계획', rationale: '코드' };

test('📝 dainPlanOf: 매수는 지금 값 · 손절·목표 범위 안으로 조임 · 크기 0.25~1 · 다인 몫(INSP)', () => {
  const r = D.dainPlanOf({ decision: 'BUY', confidence: 72, entry: 1010, stop: 900, target: 1500, size: 2 }, BASE, 1000, false);
  assert.equal(r.ok, true); assert.equal(r.decision, 'BUY'); assert.equal(r.conf, 72); assert.equal(r.entry, 1000, '위로 쫓지 않음');
  assert.equal(r.plan.stop_price, 950, '손절 10% → 최대 5%'); assert.equal(r.sp, 5);
  assert.equal(r.plan.target_price, 1150, '목표 50% → 최대 15%');
  assert.equal(r.size, 0.25, '1 넘는 크기는 % 로 읽음 (2 → 2% → 바닥 ×0.25 · 조심 쪽)'); assert.equal(r.plan.size_pct, 25);
  assert.equal(r.plan.by, 'INSP'); assert.equal(r.plan.planSrc, 'INSP'); assert.equal(r.plan.kn, undefined, '다인이 고친 숫자로 성안 배수를 배우지 않음');
  assert.ok(r.fixes.length >= 3); assert.match(r.plan.calc.at(-1), /📝 다인: BUY/);
  // 성안 숫자 그대로면 성안 몫 그대로 (배수 학습 · 서진 다시 계획)
  const same = D.dainPlanOf({ decision: 'BUY', confidence: 0.66, stop: 985, target: 1030, size: 0.5 }, BASE, 1000, false);
  assert.equal(same.conf, 66); assert.equal(same.plan.planSrc, 'BLITZ'); assert.deepEqual(same.plan.kn, BASE.kn); assert.equal(same.size, 0.5);
  // 스캘핑 범위
  const sc = D.dainPlanOf({ decision: 'BUY', confidence: 70, stop: 999, target: 1001, size: 0.1 }, BASE, 1000, true, 0.2);
  assert.equal(sc.sp, SCALP.stopMin); assert.ok(sc.tp >= SCALP.stopMin * SCALP.targetMult - 1e-9 && sc.tp >= 0.6 - 1e-9, JSON.stringify(sc)); assert.equal(sc.size, 0.25);
});

test('📝 dainPlanOf: 말이 안 되면 성안 코드 계획 · 결정 없으면 ok=false · 대기 가격은 지금 값 아래 범위 안만', () => {
  const bad = D.dainPlanOf({ decision: 'BUY', confidence: 70, stop: 1100, target: 900 }, BASE, 1000, false);
  assert.equal(bad.ok, true); assert.equal(bad.src, 'BLITZ'); assert.equal(bad.plan.stop_price, 985); assert.equal(bad.plan.target_price, 1030); assert.equal(bad.plan.planSrc, 'BLITZ');
  for (const j of [null, {}, { decision: 'SELL' }, 'x']) { const r = D.dainPlanOf(j, BASE, 1000, false); assert.equal(r.ok, false); assert.equal(r.plan, BASE); }
  assert.equal(D.dainPlanOf({ decision: 'BUY' }, BASE, 0, false).ok, false, '현재가 없음');
  const w = D.dainPlanOf({ decision: 'WAIT', confidence: 60, entry: 990, stop: 975, target: 1020 }, BASE, 1000, false);
  assert.equal(w.entry, 990); assert.ok(w.plan.stop_price < 990 && w.plan.target_price > 990);
  const far = D.dainPlanOf({ decision: 'WAIT', confidence: 60, entry: 1000 * (1 - (ZO.pctMax + 1) / 100), stop: 900, target: 1100 }, BASE, 1000, false);
  assert.equal(far.entry, null, '너무 먼 대기 가격 → 코드 대기 작전'); assert.ok(far.fixes.some(x => /대기 가격/.test(x)));
  const above = D.dainPlanOf({ decision: 'WAIT', entry: 1005, stop: 990, target: 1030 }, BASE, 1000, false); assert.equal(above.entry, null);
});

test('🛡 riskVerdictOf: 모양 검사 · 모르는 위험 코드 버림 · 말이 안 되면 null', () => {
  assert.equal(D.riskVerdictOf(null), null); assert.equal(D.riskVerdictOf({ verdict: 'maybe' }), null);
  const v = D.riskVerdictOf({ verdict: 'modify', reasons: 'x'.repeat(400), risk_codes: ['sell_pressure', 'zzz', 'sell_pressure', 3], stop: '990', target: -1, size: 50 }, ['sell_pressure']);
  assert.equal(v.verdict, 'modify'); assert.equal(v.reasons.length, 300); assert.deepEqual(v.risk_codes, ['sell_pressure']);
  assert.equal(v.stop, 990); assert.equal(v.target, null); assert.equal(v.size, 0.5);
});

test('🛡 riskCombine: 둘 이상 반대 → 반대 · 고침은 가장 조심스러운 쪽만 (손절 좁히기 · 목표 낮추기(바닥 위) · 크기 줄이기) · 말 안 되는 고침은 버림', () => {
  const plan = { stop_price: 970, target_price: 1060, kn: { a: 1 }, planSrc: 'BLITZ', calc: [] };
  const ap = { verdict: 'approve' }, rj = { verdict: 'reject', risk_codes: ['x'] };
  assert.equal(D.riskCombine({ AGGR: rj, NEUT: rj, CONS: ap }, plan, 1000, false).verdict, 'reject');
  assert.deepEqual(D.riskCombine({ AGGR: rj, NEUT: rj, CONS: ap }, plan, 1000, false).rejects, ['AGGR', 'NEUT']);
  const one = D.riskCombine({ AGGR: rj, NEUT: ap, CONS: ap }, plan, 1000, false);
  assert.equal(one.verdict, 'approve'); assert.equal(one.plan, plan, '안 고치면 같은 계획');
  const m = D.riskCombine({
    AGGR: { verdict: 'modify', stop: 960, size: 0.9 }, // 손절 넓히기 → 버림
    NEUT: { verdict: 'modify', stop: 980, target: 1040, size: 0.6 },
    CONS: { verdict: 'modify', stop: 1010, target: 1001, size: 0.4 }, // 진입 위 손절 · 바닥 아래 목표 → 버림 (크기는 씀)
  }, plan, 1000, false);
  assert.equal(m.verdict, 'modify'); assert.equal(m.plan.stop_price, 980); assert.equal(m.plan.target_price, 1040); assert.equal(m.size, 0.4);
  assert.equal(m.plan.planSrc, 'INSP'); assert.equal(m.plan.kn, undefined);
  // 손절을 바닥(스윙 0.6%) 안까지 좁히면 버림
  const tight = D.riskCombine({ AGGR: { verdict: 'modify', stop: 998 }, NEUT: ap, CONS: ap }, plan, 1000, false);
  assert.equal(tight.plan.stop_price, 970);
});

test('🧱 codeFloorOf: 서진 hard · 코드 반대 둘 이상 → 막음 · 아니면 빈 글', () => {
  assert.equal(D.codeFloorOf(null), '');
  assert.equal(D.codeFloorOf({ AGGR: { approve: true }, NEUT: { approve: false }, CONS: { approve: true } }), '');
  assert.match(D.codeFloorOf({ AGGR: { approve: true }, NEUT: { approve: false }, CONS: { approve: false } }), /2명 반대/);
  assert.match(D.codeFloorOf({ AGGR: { approve: true }, NEUT: { approve: true, rrNo: 'hard', view: 'v' }, CONS: { approve: true } }), /손익 비율/);
});

test('⏱💸 withTimeout · budgetOut', async () => {
  await assert.rejects(D.withTimeout(new Promise(() => {}), 20), e => e.timeout === true);
  assert.equal(await D.withTimeout(Promise.resolve(3), 50), 3);
  assert.equal(D.budgetOut({ aiKRW: 100 }, { aiDailyBudgetKRW: 100 }), true);
  assert.equal(D.budgetOut({ aiKRW: 99 }, { aiDailyBudgetKRW: 100 }), false);
  assert.equal(D.budgetOut({ aiKRW: 1e9 }, { aiDailyBudgetKRW: 0 }), false, '예산 0 = 안 막음');
});

// ── 회의 (가짜 AI) ──────────────────────────────────────────────────────────
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0 });
const DAIN = { decision: 'BUY', confidence: 74, entry: 1000, stop: 980, target: 1045, size: 0.8, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: '다인 계획' };
function fakeLLM(script, picks, opt = {}) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q; calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (opt[who]) return opt[who](q);
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      q.onCost?.(0.001, {}, who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, dainAi: true /* 🧯 v228.25 AI 다인 계획 길 시험 */, codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '밀리면', risk_codes: [], risk_evidence: '', summary: '산다' };

test('📝🛡 회의: 도현 안 부름 → 다인 계획 → 태오·민호·서진 Haiku(깊게 생각 · 차례로) → 승우가 다인 계획과 세 의견을 받음 · 각자 줄', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000)];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], NEUT: [{ ...HV('modify'), stop: 985, size: 0.6 }], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  assert.ok(!llm.calls.includes('ZEN') && !llm.calls.includes('BLITZ'), llm.calls.join(','));
  const iI = llm.calls.indexOf('INSP'), iA = llm.calls.indexOf('ACE');
  for (const w of D.RISK_WHO) { const i = llm.calls.indexOf(w); assert.ok(i > iI && i < iA, `${w} 는 다인 뒤 · 승우 앞: ${llm.calls.join(',')}`); }
  for (const q of llm.reqs.filter(x => D.RISK_WHO.includes(x.who))) {
    assert.equal(q.model, 'claude-haiku-5-5'); assert.equal(q.think, 'adaptive'); assert.equal(q.effort, 'high'); assert.ok(q.timeoutMs > 0);
    assert.match(q.user, /다인 계획/);
  }
  const ins = llm.reqs.find(q => q.who === 'INSP'); assert.equal(ins.effort, 'medium'); assert.equal(ins.model, S.DEFAULT_SETTINGS.agentModels?.ZEN || 'claude-sonnet-5-6', '도현 모델 그대로');
  assert.match(ins.user, /성안 코드 계산표|성안 코드/);
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.match(ace.user, /📝 다인 계획/); assert.match(ace.user, /리스크 위원회 결론\(서진\): 조건부 승인/);
  assert.match(ace.system, /다인이 정했고 리스크 팀이 검토/); { const t = ace.system.split('\n').filter(l => !/도현\(ZEN, 판정\)/.test(l)).join('\n') + ace.user.split('토론:')[1]; assert.ok(!/도현/.test(t), t.match(/.{0,80}도현.{0,80}/)?.[0]); } // 공용 동료 명단(캐시) 줄만 빼고
  assert.equal(r.decision, 'BUY');
  assert.equal(r.plan.stop_price, 985, '서진이 좁힌 손절'); assert.equal(r.plan.target_price, 1045);
  assert.ok(r.ace.size_multiplier <= 0.6 + 1e-9, '크기는 리스크 팀 고침 이하');
  for (const w of D.RISK_WHO) assert.ok(o.said.some(([a]) => a === w), `${w} 자기 줄`);
  assert.ok(o.said.some(([a, t]) => a === 'INSP' && /다인/.test(t)));
});

test('🛡 서진(위원회 결론) 기각 → 승우 안 부르고 관망 (reason risk)', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000)];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('reject')], NEUT: [HV('reject')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  assert.ok(!llm.calls.includes('ACE'), llm.calls.join(','));
  assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'risk'); assert.match(r.riskWhy, /반대/);
  assert.ok(o.said.some(([a, t]) => a === 'GUARD' && /반대/.test(t)));
  assert.match(A.verdictLine(r, ctx(P)), /리스크/);
});

test('🧱 코드 바닥: Haiku 셋이 다 찬성해도 코드 리스크 팀이 둘 이상 반대면 막음 (승우 안 부름)', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000, { ticker: { price: 1000, chg24h: 25, value24hKRW: 1e10 }, book: { imbalance: -0.6, spreadPct: 0.05 },
    sf: { price: 1000, ret5m: 2.5, ret15m: 5, ret30m: 7, ret60m: 9, posIn60mRangePct: 99, vsVwap60mPct: 4, value5mVsAvg: 6, upBars10m: 9, m5: { rsi14: 88, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 30, paceX: 1.3, depthRatio: 0.4 } })];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  assert.ok(D.RISK_WHO.every(w => llm.calls.includes(w)), llm.calls.join(','));
  assert.ok(!llm.calls.includes('ACE'), '승우 안 부름');
  assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'risk'); assert.match(r.riskWhy, /코드 바닥/);
});

test('💸 예산 다 씀 · ⏱ 시간 초과 · 오류 → 그 사람만 코드 판정 (회의는 계속 · 다인은 성안 코드 계획)', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000)];
  // 예산 다 씀: 다인·리스크 팀 AI 안 부름 → 성안 코드 계획 · 코드 판정
  let llm = fakeLLM({ ACE: [{ ...BUY }] }, P), o = io();
  let r = await A.runResearch(llm, ctx(P, { aiDailyBudgetKRW: 100 }, { day: { trades: 0, realized: 0, aiKRW: 100 } }), o);
  assert.ok(!['INSP', ...D.RISK_WHO].some(w => llm.calls.includes(w)), llm.calls.join(','));
  assert.ok(D.RISK_WHO.every(w => o.said.some(([a, t]) => a === w && /예산/.test(t))), '각자 예산 줄');
  // 시간 초과(서진) · 오류(민호) → 그 사람만 코드
  mem.clear();
  const orig = D.DP.timeoutMs;
  o = io();
  const t0 = Date.now();
  const fast = { ...ctx(P) };
  // 시간 초과는 withTimeout 이 내는 표시(timeout) 오류로 흉내 (75초를 기다리지 않음 · withTimeout 자체는 위에서 시험)
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], ACE: [{ ...BUY }] }, P, {
    NEUT: () => { throw Object.assign(new Error('시간 초과'), { timeout: true }); },
    CONS: () => { throw new Error('통신'); },
  });
  r = await A.runResearch(llm, fast, o);
  assert.ok(Date.now() - t0 < 30e3); assert.equal(orig, D.DP.timeoutMs);
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /시간 초과/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'NEUT')));
  assert.ok(o.said.some(([a, t]) => a === 'CONS' && /AI 오류/.test(t)));
  // 🚀③ 서진(결론)은 오류·시간 초과면 짧게 한 번 더 → 또 실패면 위원회 기각 (안전 쪽)
  assert.equal(llm.calls.filter(w => w === 'NEUT').length, 2, '서진 한 번 더');
  assert.equal(llm.reqs.filter(q => q.who === 'NEUT')[1].timeoutMs, D.DP.retryMs, '두 번째는 짧게');
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /한 번 더 봅니다/.test(t)));
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /위원회 결론: 기각/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'NEUT')));
  assert.notEqual(r.decision, 'BUY');
  // 첫 번은 시간 초과 · 두 번째 답 → 그 답이 결론 (회의는 계속)
  mem.clear(); o = io(); let nN = 0;
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P, {
    NEUT: q => { nN++; if (nN === 1) throw Object.assign(new Error('시간 초과'), { timeout: true }); q.onCost?.(0.001, {}, 'NEUT'); return { json: HV('approve') }; },
  });
  r = await A.runResearch(llm, ctx(P), o);
  assert.equal(nN, 2); assert.ok(llm.calls.includes('ACE'), '회의는 계속'); assert.equal(r.decision, 'BUY');
  // 다인 AI 오류 → 성안 코드 계획
  mem.clear();
  llm = fakeLLM({ AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P, { INSP: () => { throw new Error('통신'); } });
  r = await A.runResearch(llm, ctx(P), io());
  assert.equal(r.decision, 'BUY'); assert.ok(r.plan.stop_price < 1000 && r.plan.target_price > 1000);
  assert.match(llm.reqs.find(q => q.who === 'ACE').user, /다인 계획을 못 세워 성안 코드 계획/);
});

test('💰 비용: 다인·태오·서진·민호 각자 이름으로 (onCost who) · 리스크 팀 모델은 ⚙ 과 상관없이 Haiku', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000)];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P);
  await A.runResearch(llm, ctx(P, { agentModels: { ...S.DEFAULT_SETTINGS.agentModels, AGGR: 'claude-opus-5-6', NEUT: 'claude-opus-5-6', CONS: 'claude-opus-5-6' } }), io());
  for (const w of ['INSP', ...D.RISK_WHO]) { const q = llm.reqs.find(x => x.who === w); assert.ok(q, w); }
  for (const w of D.RISK_WHO) assert.equal(llm.reqs.find(x => x.who === w).model, 'claude-haiku-5-5');
  // 실제 LLM 은 who 로 비용을 나눠 셈
  const seen = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', onCost: (usd, tok, who) => seen.push(who), onWarn: () => {} });
  l.netWaits = []; l.client = { beta: { messages: { create: async () => ({ content: [{ type: 'text', text: '{"verdict":"approve"}' }], usage: { input_tokens: 10, output_tokens: 5 }, stop_reason: 'end_turn' }) } } };
  for (const w of D.RISK_WHO) await l.ask({ system: 's', user: 'u', who: w, model: D.DP.haiku, think: 'adaptive', effort: 'high' });
  assert.deepEqual(seen, D.RISK_WHO);
});

test('🧠 llm.js: think adaptive → thinking {type:adaptive} + effort high · 400 이면 thinking 빼고 다시 (경고 한 줄)', async () => {
  const seen = [], warn = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', onCost: () => {}, onWarn: (say, why) => warn.push(say) });
  l.netWaits = [];
  l.client = { beta: { messages: { create: async r => { seen.push(r); if (r.thinking && seen.length === 1) throw Object.assign(new Error('400 invalid_request_error: thinking: adaptive is not supported'), { status: 400 }); return { content: [{ type: 'text', text: '{"a":1}' }], usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'end_turn' }; } } } };
  const r = await l.ask({ system: 's', user: 'u', who: 'NEUT', model: 'claude-haiku-5-5', think: 'adaptive', effort: 'high', maxTokens: 10000, schema: { type: 'object' } });
  assert.deepEqual(r.json, { a: 1 });
  assert.deepEqual(seen[0].thinking, { type: 'adaptive' }); assert.equal(seen[0].output_config?.effort, 'high'); assert.equal(seen[0].model, 'claude-haiku-5-5');
  assert.equal(seen[1].thinking, undefined, '두 번째는 thinking 뺌');
  assert.ok(warn.some(t => /깊게 생각/.test(t)));
  // think 없으면 예전처럼 thinking 안 보냄
  const s2 = [];
  const l2 = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', onCost: () => {} });
  l2.netWaits = []; l2.client = { beta: { messages: { create: async q => { s2.push(q); return { content: [{ type: 'text', text: '{}' }], usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'end_turn' }; } } } };
  await l2.ask({ system: 's', user: 'u', who: 'ACE', model: 'claude-haiku-5-5' });
  assert.equal(s2[0].thinking, undefined);
});

test('🪝 대기 작전 결재도 같은 길: Haiku 셋 → 코드 바닥 → 승우 · 서진 기각이면 승우 없이 접음 · 고친 계획을 돌려줌', async () => {
  mem.clear();
  const p = pick('KRW-AAA', '에이', 1006);
  const w = { market: 'KRW-AAA', name: '에이', entry: 1006, ref: 1000, kind: 'breakout', setAt: Date.now() - 60e3, zen: { thesis: '논리', invalidation: '무효', key_evidence: [] }, bull: '', bear: '', views: {} };
  const plan = { stop_price: 1000, target_price: 1020, size_pct: 100, planSrc: 'INSP', calc: [] };
  let llm = fakeLLM({ AGGR: [HV('approve')], NEUT: [{ ...HV('modify'), size: 0.5 }], CONS: [HV('approve')], ACE: [{ ...BUY }] }, [p]); // 🛡 위원회 크기는 서진 결론
  let r = await A.waitReview(llm, ctx([p], { style: 'scalp' }), w, p, plan, io());
  assert.ok(D.RISK_WHO.every(x => llm.calls.includes(x)) && llm.calls.at(-1) === 'ACE', llm.calls.join(','));
  for (const q of llm.reqs.filter(x => D.RISK_WHO.includes(x.who))) { assert.equal(q.model, 'claude-haiku-5-5'); assert.equal(q.think, 'adaptive'); assert.equal(q.effort, 'high'); }
  assert.match(llm.reqs.find(q => q.who === 'ACE').user, /다인/);
  assert.equal(r.decision, 'BUY'); assert.ok(r.size_multiplier <= 0.5 + 1e-9); assert.ok(r.plan);
  // 🛡 v229 위원회: 서진이 결론 → 태오·민호가 (안전 이유 없이) 반대해도 서진 승인이면 승우에게 감 · 서진 기각이면 승우 없이 접음
  llm = fakeLLM({ AGGR: [HV('reject')], NEUT: [HV('approve')], CONS: [HV('reject')], ACE: [{ ...BUY }] }, [p]);
  r = await A.waitReview(llm, ctx([p], { style: 'scalp' }), w, p, plan, io());
  assert.ok(llm.calls.includes('ACE'), llm.calls.join(','));
  llm = fakeLLM({ AGGR: [HV('approve')], NEUT: [HV('reject')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, [p]);
  r = await A.waitReview(llm, ctx([p], { style: 'scalp' }), w, p, plan, io());
  assert.ok(!llm.calls.includes('ACE')); assert.equal(r.decision, 'HOLD'); assert.match(r.riskWhy, /기각/);
});

test('🏢 화면·설정: 도현 ⚙ 칸 없음 · 토론 기록 탭 · 서버 보기 이름 · 사무실 · 서비스 워커', () => {
  const N = read('app/js/names.js');
  assert.match(N, /DEBATE_WHO = Object\.freeze\(new Set\(\[[^\]]*'ACE'[^\]]*'INSP'[^\]]*'AGGR'[^\]]*'NEUT'[^\]]*'CONS'/);
  assert.doesNotMatch(read('app/index.html'), /name="zenOff"/);
  assert.match(read('app/js/srvview.js'), /dispWho/);
  assert.match(read('app/js/office.js'), /BLITZ/);
  assert.ok(read('app/sw.js').includes("'js/dainplan.js'"));
  assert.match(read('app/js/engine.js'), /zenOff: true/);
});

// 🔧 v229 검토: 태오 Haiku 가 찬성이 아니면 ×1 위 권유 없음 (승우도 ×1 위로 못 감) · 찬성이면 코드 태오 ×1 위 그대로
test('🔥 태오 Haiku 반대 → 태오 크기 ×1 까지 · 승우가 ×1.2 를 말해도 ×1 · 찬성이면 코드 태오 ×1 위 그대로', async () => {
  const P = () => [pick('KRW-AAA', '에이', 1000, { sf: { price: 1000, ret5m: 0.3, ret15m: 0.8, ret30m: 1.2, ret60m: 1.5, posIn60mRangePct: 60, vsVwap60mPct: 0.4, value5mVsAvg: 3, upBars10m: 7, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 75, paceX: 1.8, depthRatio: 1.5 } })];
  mem.clear();
  { const p = P(), llm = fakeLLM({ INSP: [{ ...DAIN, size: 1 }], AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, p);
    const r = await A.runResearch(llm, ctx(p), io()); assert.ok(r.guard.team.AGGR.size_multiplier > 1, '시험 장면: 코드 태오가 ×1 위를 권함'); }
  mem.clear();
  const p = P(), llm = fakeLLM({ INSP: [{ ...DAIN, size: 1 }], AGGR: [HV('reject')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY, size_multiplier: 1.2 }] }, p);
  const r = await A.runResearch(llm, ctx(p), io());
  assert.equal(r.guard.team.AGGR.approve, false);
  assert.ok(r.guard.team.AGGR.size_multiplier <= 1, `태오 반대면 ×1 까지: ${r.guard.team.AGGR.size_multiplier}`);
  assert.ok(!(r.ace?.size_multiplier > 1), `승우 크기 ×1 까지: ${r.ace?.size_multiplier}`);
  const ace = llm.reqs.find(q => q.who === 'ACE'); if (ace) assert.ok(!/×1\.[1-9]/.test(ace.user + ace.system), '승우에게 ×1 위 권유 안 보임');
});

// 🔧 v229 검토: 다인 계획 관망·대기(reason zen · dain)는 ⏱ 타이밍 맛보기 매수로 안 감 (리스크 팀·코드 바닥·승우를 안 거쳤음)
test('⏱ timingOnly: 다인 계획 관망·대기는 맛보기 안 함 · 예전 도현 관망은 그대로', async () => {
  const R = await import('../../app/js/engine-rules.js');
  const z = { verdict: 'HOLD', risk_codes: ['chasing_top'] };
  assert.equal(R.timingOnly({ strong: true, decision: 'HOLD', reason: 'zen', zen: { ...z } }), true);
  assert.equal(R.timingOnly({ strong: true, decision: 'HOLD', reason: 'zen', zen: { ...z, dain: 1, zo: 1 } }), false);
  assert.equal(R.timingOnly({ strong: true, decision: 'HOLD', reason: 'zen', zen: { ...z, dain: 1, zo: 1, wait: 1 } }), false);
  assert.equal(R.timingOnly({ strong: true, decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', risk_codes: ['chasing_top'] }, zen: { verdict: 'BUY', dain: 1 } }), true, '승우 관망(리스크 팀 거침)은 그대로');
  // 라벨: reason risk · 다인 관망
  const F = await import('../../app/js/funnel.js'), W = await import('../../app/js/whynot.js'), Jn = await import('../../app/js/journal.js');
  assert.ok(Jn.OUTCOME_LABEL.risk);
  assert.deepEqual(F.resultDrop({ reason: 'risk', guard: { team: { AGGR: { approve: true }, NEUT: { approve: true }, CONS: { approve: true } } } }, false), { st: 'risk', why: '🧱 코드 안전장치' });
  assert.equal(F.resultDrop({ reason: 'zen', zen: { dain: 1, verdict: 'HOLD' } }, false).why, '다인 관망');
  assert.match(W.whyRes({ reason: 'risk', guard: { team: { AGGR: { approve: false }, NEUT: { approve: false } } } }).w, /리스크 팀 2명 반대/);
  assert.match(W.whyRes({ reason: 'zen', zen: { dain: 1, wait: 1, verdict: 'HOLD' } }).w, /^다인 🪝 대기/);
});

test('🔕 다인 관망은 도현 거절 팝업 안 띄움 · 유진 일 글 살아 있음', () => {
  assert.match(read('app/js/engine.js'), /res\.reason === 'zen' && res\.zen && !res\.zen\.skipped && !res\.zen\.dain\) this\.ui\.popup\?\.\(zenNope/);
  assert.match(read('app/js/main.js'), /INSP: '[^']+', DESK: '🎯 전담 코인 15개 보는 중',/);
});
