// 🛡 v229 리스크 위원회 = TradingAgents 역할 그대로: 태오(RISKY) → 민호(SAFE) → 서진(NEUTRAL · 결론) · 👔 승우 = 포트폴리오 매니저 (승인 · 수정승인 · 기각)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/dainplan.js');
const { NAMES } = await import('../../app/js/names.js');

// ── 순수 함수 ───────────────────────────────────────────────────────────────
const PLAN = { stop_price: 970, target_price: 1060, kn: { a: 1 }, planSrc: 'BLITZ', calc: [] };
const ap = { verdict: 'approve' }, rj = codes => ({ verdict: 'reject', risk_codes: codes });

test('🛡 riskCommittee: 서진 판정이 위원회 결론 · 서진 고침만 반영 (태오·민호 고침은 안 씀)', () => {
  const a = D.riskCommittee({ AGGR: rj(['sell_pressure']), CONS: rj(['chasing_top']), NEUT: ap }, PLAN, 1000, false);
  assert.equal(a.verdict, 'approve', '안전 이유 없는 반대 둘이어도 서진 승인이면 승인'); assert.equal(a.plan, PLAN); assert.deepEqual(a.rejects, ['AGGR', 'CONS']); assert.equal(a.by, 'NEUT');
  const r = D.riskCommittee({ AGGR: ap, CONS: ap, NEUT: rj(['downtrend']) }, PLAN, 1000, false);
  assert.equal(r.verdict, 'reject'); assert.equal(r.plan, PLAN);
  const m = D.riskCommittee({ AGGR: { verdict: 'modify', stop: 990, size: 0.3 }, CONS: { verdict: 'modify', size: 0.25 }, NEUT: { verdict: 'modify', stop: 980, target: 1040, size: 0.7 } }, PLAN, 1000, false);
  assert.equal(m.verdict, 'modify'); assert.equal(m.plan.stop_price, 980); assert.equal(m.plan.target_price, 1040); assert.equal(m.size, 0.7, '태오·민호 크기는 결론에 안 씀');
  assert.equal(m.plan.kn, undefined); assert.equal(m.plan.planSrc, 'INSP');
  const loose = D.riskCommittee({ AGGR: ap, CONS: ap, NEUT: { verdict: 'modify', stop: 950, target: 1100 } }, PLAN, 1000, false);
  assert.equal(loose.plan.stop_price, 970, '서진도 손절 넓히기 못 함'); assert.equal(loose.plan.target_price, 1060, '목표 올리기 못 함'); assert.equal(loose.verdict, 'approve'); assert.ok(loose.dropped.length >= 2);
  assert.equal(D.riskCommittee({ AGGR: ap, CONS: ap, NEUT: null }, PLAN, 1000, false).verdict, 'reject', '서진 결론 없으면 기각 (안전 쪽)');
});

test('🛡 민호가 안전(유동성·뉴스·손절 폭) 때문에 반대 → 서진은 조건 없는 승인 못 함 (크기 ×0.5 · 민호 고침 반영) · 다른 반대는 서진 승인 그대로', () => {
  for (const c of [rj(['thin_book']), rj(['no_volume']), rj(['notice']), { verdict: 'reject', risk_codes: [], hard: 'stop_width', stop: 985 }]) {
    const k = D.riskCommittee({ AGGR: ap, CONS: c, NEUT: ap }, PLAN, 1000, false);
    assert.equal(k.verdict, 'modify', JSON.stringify(c)); assert.ok(k.size <= D.DP.hardSize); assert.equal(k.forced, 1); assert.ok(k.hard);
  }
  const sw = D.riskCommittee({ AGGR: ap, CONS: { verdict: 'reject', risk_codes: [], hard: 'stop_width', stop: 985, size: 0.3 }, NEUT: ap }, PLAN, 1000, false);
  assert.equal(sw.plan.stop_price, 985, '민호 손절 상향 반영'); assert.equal(sw.size, 0.3);
  assert.equal(D.hardOf(rj(['sell_pressure'])), ''); assert.equal(D.hardOf({ verdict: 'modify', hard: 'news' }), '', '반대일 때만');
  const soft = D.riskCommittee({ AGGR: ap, CONS: rj(['sell_pressure']), NEUT: ap }, PLAN, 1000, false);
  assert.equal(soft.verdict, 'approve'); assert.equal(soft.forced, undefined);
  assert.equal(D.riskCommittee({ AGGR: ap, CONS: rj(['notice']), NEUT: rj(['notice']) }, PLAN, 1000, false).verdict, 'reject');
  assert.equal(D.riskVerdictOf({ verdict: 'reject', hard: 'news' }).hard, 'news'); assert.equal(D.riskVerdictOf({ verdict: 'reject', hard: 'zz' }).hard, undefined);
});

test('👔 aceVerdictOf: 승인 · 수정승인(코드가 조임) · 기각 · 예전 모양 · 말이 안 되면 null', () => {
  const ok = D.aceVerdictOf({ verdict: 'approve', size: 0, reason: '좋음' }, PLAN, 1000, false, null, 1);
  assert.equal(ok.verdict, 'approve'); assert.equal(ok.size, 1); assert.equal(ok.plan, PLAN); assert.deepEqual(ok.changes, []);
  const md = D.aceVerdictOf({ verdict: 'modify', size: 0.6, stop: 992, target: 1030, reason: '줄임' }, PLAN, 1000, false, null, 1);
  assert.equal(md.verdict, 'modify'); assert.equal(md.size, 0.6); assert.equal(md.plan.stop_price, 992); assert.equal(md.plan.target_price, 1030);
  assert.deepEqual(md.changes, ['크기 ×0.6', '손절 −0.8%', '목표 +3%']); assert.match(md.plan.calc.at(-1), /승우 수정승인/);
  // 조임: 크기는 cap 위로 못 감 · 손절 넓히기·범위 밖 · 목표 올리기·바닥 아래 → 버림
  const cl = D.aceVerdictOf({ verdict: 'modify', size: 1.8, stop: 900, target: 1200 }, PLAN, 1000, false, null, 0.7);
  assert.equal(cl.size, 0.7); assert.equal(cl.plan, PLAN); assert.equal(cl.verdict, 'approve', '고친 게 없으면 승인'); assert.equal(cl.asked, 'modify'); assert.ok(cl.dropped.length === 2);
  const tight = D.aceVerdictOf({ verdict: 'modify', stop: 998, target: 1001 }, PLAN, 1000, false, null, 1);
  assert.equal(tight.plan.stop_price, 970, '스윙 최소 손절 폭 0.6% 안은 안 받음'); assert.equal(tight.plan.target_price, 1060, '바닥 아래 목표 안 받음');
  const nj = D.aceVerdictOf({ verdict: 'reject', reason: '위험' }, PLAN, 1000, false, null, 1);
  assert.equal(nj.verdict, 'reject'); assert.equal(nj.plan, PLAN);
  assert.equal(D.aceVerdictOf({ decision: 'BUY', size_multiplier: 0.5 }, PLAN, 1000, false, null, 1).size, 0.5);
  assert.equal(D.aceVerdictOf({ decision: 'HOLD' }, PLAN, 1000, false, null, 1).verdict, 'reject');
  // 태오가 ×1 위를 권해 한도가 1.2 여도 승인만으로는 ×1 · ×1.2 는 승우가 직접 적어야 (수정승인)
  assert.equal(D.aceVerdictOf({ verdict: 'approve' }, PLAN, 1000, false, null, 1.2).size, 1);
  const up = D.aceVerdictOf({ verdict: 'approve', size: 1.2 }, PLAN, 1000, false, null, 1.2); assert.equal(up.size, 1.2); assert.equal(up.verdict, 'modify');
  for (const j of [null, {}, { verdict: 'maybe' }, 'x']) assert.equal(D.aceVerdictOf(j, PLAN, 1000, false, null, 1), null);
  // 한 줄
  assert.match(D.aceSayLine(md, { decision: 'BUY', confidence: 72, size_multiplier: 0.6 }), /^✏️ 승우 수정승인: 크기 ×0\.6 · 손절 −0\.8%/);
  assert.match(D.aceSayLine(ok, { decision: 'BUY', confidence: 72, size_multiplier: 1 }), /^✅ 승우 승인: 좋음/);
  assert.match(D.aceSayLine(nj, { decision: 'HOLD', confidence: 20 }), /^❌ 승우 기각: 위험/);
  assert.match(D.aceSayLine(ok, { decision: 'HOLD', confidence: 40 }, '확신 40% < 기준 65'), /^❌ 승우 기각: 확신 40%/);
});

test('🏷 이름표: 태오 공격형 리스크 · 민호 보수형 리스크 · 서진 중립 · 위원회 결론 · 승우 최종 승인', () => {
  assert.deepEqual(NAMES.AGGR, ['태오', '공격형 리스크']); assert.deepEqual(NAMES.CONS, ['민호', '보수형 리스크']);
  assert.deepEqual(NAMES.NEUT, ['서진', '중립 · 위원회 결론']); assert.deepEqual(NAMES.ACE, ['승우', '최종 승인 (승인·수정·기각)']);
  assert.deepEqual(D.RISK_SEQ, ['AGGR', 'CONS', 'NEUT']);
  assert.deepEqual(D.ROLE_TAG, { AGGR: '태오 (공격형)', CONS: '민호 (보수형)', NEUT: '서진 (중립 · 최종)' });
});

// ── 회의 (가짜 AI) ──────────────────────────────────────────────────────────
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = (v, why = '') => ({ verdict: v, reasons: `${why || v} 이유 (근거 T1)`, risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0 });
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
  cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, dainAi: true, ...cfg }, // 📝 v228.20 이 시험들은 다인 AI 계획 숫자(DAIN)로 위원회·승우를 봄 (코드 다인은 dainplan.test)
  snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const ACEV = (verdict, o = {}) => ({ verdict, confidence: 80, size: 0, stop: 0, target: 0, reason: `돌파 거래대금 2.2배 · 손익 비율 2.2 (근거 D2) ${verdict}`, premortem: '980 깨지면', risk_codes: verdict === 'reject' ? ['sell_pressure'] : [], risk_evidence: verdict === 'reject' ? 'T1 매수 40%' : '', summary: `거래대금 2.2배 근거 D2 · ${verdict}`, ...o });
const P1 = () => [pick('KRW-AAA', '에이', 1000)];
const buyLine = said => said.filter(([a, t]) => a === 'ACE' && /^(✅|✏️) 승우/.test(t));

test('🛡 차례: 태오 → 민호 → 서진 · 서진 지시문에만 앞 두 사람 의견 · 각자 역할 이름표 · 서진 결론 적용 · 시간 제한', async () => {
  mem.clear();
  const P = P1();
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve', '태오목소리')], CONS: [{ ...HV('modify', '민호목소리'), size: 0.4 }], NEUT: [{ ...HV('modify', '서진목소리'), stop: 985, size: 0.6 }], ACE: [ACEV('approve')] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  const seq = llm.calls.filter(w => D.RISK_WHO.includes(w));
  assert.deepEqual(seq, ['AGGR', 'CONS', 'NEUT']);
  const q = w => llm.reqs.find(x => x.who === w);
  assert.doesNotMatch(q('AGGR').user, /앞 사람 의견/);
  assert.doesNotMatch(q('CONS').user + q('CONS').shared, /태오목소리|앞 사람 의견/, 'v228.218 민호는 태오 의견을 안 봄'); assert.doesNotMatch(q('CONS').user, /서진목소리/);
  assert.match(q('NEUT').user, /태오 \(공격형\): 찬성 — 태오목소리/); assert.match(q('NEUT').user, /민호 \(보수형\): 고쳐서 찬성 \(크기→×0\.4\) — 민호목소리/);
  assert.match(q('AGGR').system, /기회비용/); assert.match(q('CONS').system, /최악의 시나리오/); assert.match(q('NEUT').system, /위원회 결론/);
  assert.deepEqual(q('CONS').schema, q('AGGR').schema, 'v228.218 셋 다 같은 양식 (hard 는 민호 것만 씀)'); assert.ok(q('CONS').schema.properties.hard);
  assert.equal(q('AGGR').timeoutMs, D.DP.sideTimeoutMs); assert.equal(q('CONS').timeoutMs, D.DP.sideTimeoutMs); assert.equal(q('NEUT').timeoutMs, D.DP.timeoutMs);
  for (const w of D.RISK_WHO) { assert.equal(q(w).model, 'claude-haiku-5-5'); assert.equal(q(w).think, 'adaptive'); assert.equal(q(w).effort, 'medium'); } // ⚡ v228.87 보통
  assert.ok(o.said.some(([a, t]) => a === 'AGGR' && t.startsWith('태오 (공격형): ')));
  assert.ok(o.said.some(([a, t]) => a === 'CONS' && t.startsWith('민호 (보수형): ')));
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && t.startsWith('서진 (중립 · 최종): ') && /위원회 결론: 조건부 승인/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'NEUT')));
  // 서진 결론 (민호 크기 0.4 는 결론에 안 씀)
  assert.equal(r.plan.stop_price, 985); assert.ok(!Object.keys(r.guard.team).includes('hk'), 'hk 는 숨은 칸 (기록에 안 남음)');
  assert.ok(Math.abs(r.ace.size_multiplier - 0.6) < 1e-9, `${r.ace.size_multiplier}`);
  // 승우가 받음: 다인 계획 + 세 줄 + 위원회 결론 · 승인 양식
  const ace = q('ACE');
  assert.match(ace.user, /태오 \(공격형\)[^]*민호 \(보수형\)[^]*서진 \(중립 · 최종\)[^]*위원회 결론 \(서진\): 조건부 승인/);
  assert.match(ace.user, /📝 다인 계획/);
  assert.deepEqual(ace.schema.properties.verdict.enum, ['approve', 'modify', 'reject']); assert.ok(ace.schema.properties.size && ace.schema.properties.stop && ace.schema.properties.target && ace.schema.properties.reason);
  assert.match(ace.system, /수정승인/);
  assert.equal(r.decision, 'BUY'); assert.equal(r.ace.verdict, 'approve');
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^✅ 승우 승인: /.test(t)));
});

test('👔 승우 수정승인: 크기·손절·목표를 코드가 조여 실제 계획으로 · 넓히기·한도 위는 버림', async () => {
  mem.clear();
  let P = P1();
  let llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('modify', { size: 0.6, stop: 992, target: 1030 })] }, P), o = io();
  let r = await A.runResearch(llm, ctx(P), o);
  assert.equal(r.decision, 'BUY'); assert.equal(r.ace.verdict, 'modify');
  assert.equal(r.plan.stop_price, 992); assert.equal(r.plan.target_price, 1030); assert.equal(r.ace.size_multiplier, 0.6);
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^✏️ 승우 수정승인: 크기 ×0\.6 · 손절 −0\.8% · 목표 \+3%/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'ACE')));
  // 넓히기 · 크기 ×1 위 → 버림 (승인으로)
  mem.clear(); P = P1();
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [{ ...HV('modify'), size: 0.7 }], ACE: [ACEV('modify', { size: 1.5, stop: 900, target: 1300 })] }, P); o = io();
  r = await A.runResearch(llm, ctx(P), o);
  assert.equal(r.plan.stop_price, 980); assert.equal(r.plan.target_price, 1045); assert.ok(r.ace.size_multiplier <= 0.7 + 1e-9, `${r.ace.size_multiplier}`);
  assert.equal(r.ace.verdict, 'approve');
});

test('👔 승우 기각: 관망 · 매수 줄 없음 · (⚙ 승우 거절권만 끔) 위험 근거 없는 기각도 기각 그대로 · 기준 아래 확신이면 승인해도 기각', async () => {
  // 👔 v228.34 기본(자동)이면 근거 없는 기각·기준 아래 승인은 ×0.5 매수 (dingate.test) → 여기서는 ⚙ 끔일 때 예전 규칙 · 구체적 위험 기각은 자동에서도 그대로
  for (const [ans, cfg] of [[ACEV('reject'), {}], [ACEV('reject'), { aceVeto: 'off' }], [ACEV('reject', { risk_codes: [], risk_evidence: '' }), { aceVeto: 'off' }]]) {
    mem.clear(); const P = P1();
    const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ans] }, P), o = io();
    const r = await A.runResearch(llm, ctx(P, cfg), o);
    assert.equal(r.decision, 'HOLD'); assert.equal(r.ace.verdict, 'reject');
    assert.deepEqual(buyLine(o.said), []); assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^❌ 승우 기각: /.test(t)));
    assert.ok(!o.said.some(([a, t]) => a === 'ACE' && /⚖ 규칙/.test(t)), '근거 없는 기각을 매수로 바꾸지 않음');
  }
  mem.clear(); const P = P1();
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve', { confidence: 20 })] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P, { aceVeto: 'off' }), o);
  assert.equal(r.decision, 'HOLD'); assert.deepEqual(buyLine(o.said), []);
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^❌ 승우 기각: .*확신 20%/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'ACE')));
  // 이상한 답 → 기각 (안전 쪽)
  mem.clear(); const P2 = P1();
  const l2 = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [{ confidence: 90 }] }, P2), o2 = io();
  const r2 = await A.runResearch(l2, ctx(P2), o2);
  assert.equal(r2.decision, 'HOLD'); assert.deepEqual(buyLine(o2.said), []);
});

test('🛡 민호 안전 반대(뉴스) + 서진 승인 → 조건부 승인 (크기 ×0.5 까지) · 승우도 그 위로 못 감', async () => {
  mem.clear(); const P = P1();
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [{ ...HV('reject'), risk_codes: [], hard: 'news', premortem: '공지' }], NEUT: [HV('approve')], ACE: [ACEV('approve', { size: 1 })] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  assert.ok(llm.calls.includes('ACE'));
  assert.equal(r.guard.team.CONS.approve, false, '안전 반대는 근거 코드 없어도 반대 그대로');
  assert.match(llm.reqs.find(q => q.who === 'ACE').user, /위원회 결론 \(서진\): 조건부 승인[^\n]*민호가 뉴스·공지 때문에 반대/);
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /조건 없는 승인은 안 됨/.test(t)));
  assert.ok(r.ace.size_multiplier <= D.DP.hardSize + 1e-9, `${r.ace.size_multiplier}`);
});

test('🔧 민호 Haiku 반대가 얇은 호가 코드만(hard 칸 없음) → 그래도 안전 반대 (조건부 · 크기 ×0.5) · 찬성인데 hard 칸이면 안전 반대 아님', async () => {
  mem.clear(); const P = P1();
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [{ ...HV('reject'), risk_codes: ['thin_book'], premortem: '호가' }], NEUT: [HV('approve')], ACE: [ACEV('approve', { size: 1 })] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /조건 없는 승인은 안 됨/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'NEUT')));
  assert.ok(r.ace.size_multiplier <= D.DP.hardSize + 1e-9, `${r.ace.size_multiplier}`);
  mem.clear(); const P2 = P1();
  const llm2 = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [{ ...HV('approve'), hard: 'news' }], NEUT: [HV('approve')], ACE: [ACEV('approve')] }, P2), o2 = io();
  await A.runResearch(llm2, ctx(P2), o2);
  assert.ok(!o2.said.some(([a, t]) => a === 'CONS' && /안전 반대/.test(t)));
  assert.ok(!o2.said.some(([a, t]) => a === 'NEUT' && /조건 없는 승인은 안 됨/.test(t)));
});

test('⏱💸 태오·민호 시간 초과·예산 → 그 사람만 코드 판정 · 뒤 사람은 그 코드 판정을 받음 · 서진 시간 초과면 서진 코드 판정이 결론', async () => {
  mem.clear(); let P = P1();
  let llm = fakeLLM({ INSP: [{ ...DAIN }], NEUT: [HV('approve')], ACE: [ACEV('approve')] }, P, {
    AGGR: () => { throw Object.assign(new Error('시간 초과'), { timeout: true }); },
    CONS: () => { throw new Error('통신'); },
  }), o = io();
  let r = await A.runResearch(llm, ctx(P), o);
  assert.deepEqual(llm.calls.filter(w => D.RISK_WHO.includes(w)), ['AGGR', 'CONS', 'NEUT']);
  assert.ok(o.said.some(([a, t]) => a === 'AGGR' && /^태오 \(공격형\): .*시간 초과/.test(t)));
  assert.match(llm.reqs.find(q => q.who === 'NEUT').user, /태오 \(공격형\): (찬성|반대) \(코드 판정 · 시간 초과\)/);
  assert.match(llm.reqs.find(q => q.who === 'NEUT').user, /민호 \(보수형\): (찬성|반대) \(코드 판정 · AI 오류\)/);
  assert.equal(r.decision, 'BUY');
  // 🚀③ 서진 시간 초과 → 짧게 한 번 더 → 또 시간 초과면 위원회 기각 (예전: 서진 코드 판정이 결론)
  mem.clear(); P = P1();
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], ACE: [ACEV('approve')] }, P, { NEUT: () => { throw Object.assign(new Error('시간 초과'), { timeout: true }); } }); o = io();
  r = await A.runResearch(llm, ctx(P), o);
  assert.equal(llm.calls.filter(w => w === 'NEUT').length, 2);
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /시간 초과[^]*위원회 결론: 기각/.test(t)));
  assert.notEqual(r.decision, 'BUY');
  // 예산 다 씀 → 셋 다 코드 · 비용 0
  mem.clear(); P = P1();
  llm = fakeLLM({ ACE: [ACEV('approve')] }, P); o = io();
  r = await A.runResearch(llm, ctx(P, { aiDailyBudgetKRW: 100 }, { day: { trades: 0, realized: 0, aiKRW: 100 } }), o);
  assert.ok(!D.RISK_WHO.some(w => llm.calls.includes(w)));
  assert.ok(D.RISK_WHO.every(w => o.said.some(([a, t]) => a === w && t.startsWith(D.ROLE_TAG[w]) && /예산/.test(t))));
});

test('🧱 코드 바닥: 위원회가 승인해도 코드가 막으면 승우 없이 관망 (매수 줄 없음)', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000, { ticker: { price: 1000, chg24h: 25, value24hKRW: 1e10 }, book: { imbalance: -0.6, spreadPct: 0.05 },
    sf: { price: 1000, ret5m: 2.5, ret15m: 5, ret30m: 7, ret60m: 9, posIn60mRangePct: 99, vsVwap60mPct: 4, value5mVsAvg: 6, upBars10m: 9, m5: { rsi14: 88, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 30, paceX: 1.3, depthRatio: 0.4 } })];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve')] }, P), o = io();
  const r = await A.runResearch(llm, ctx(P), o);
  assert.ok(!llm.calls.includes('ACE'));
  assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'risk'); assert.match(r.riskWhy, /코드 바닥/);
  assert.deepEqual(buyLine(o.said), []);
});

test('🪝 대기 작전 결재: 승우 수정승인 숫자가 돌려주는 계획 · 기각이면 관망', async () => {
  const p = pick('KRW-AAA', '에이', 1006);
  const w = { market: 'KRW-AAA', name: '에이', entry: 1006, ref: 1000, kind: 'breakout', setAt: Date.now() - 60e3, zen: { thesis: '논리', invalidation: '무효', key_evidence: [] }, bull: '', bear: '', views: {} };
  const plan = { stop_price: 995, target_price: 1030, size_pct: 100, planSrc: 'INSP', calc: [] };
  mem.clear();
  let llm = fakeLLM({ AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('modify', { size: 0.5, stop: 998 })] }, [p]), o = io();
  let r = await A.waitReview(llm, ctx([p], { style: 'scalp' }), w, p, plan, o);
  assert.deepEqual(llm.calls, ['AGGR', 'CONS', 'NEUT', 'ACE']);
  assert.equal(r.decision, 'BUY'); assert.equal(r.plan.stop_price, 998); assert.equal(r.size_multiplier, 0.5);
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^✏️ 승우 수정승인: 크기 ×0\.5 · 손절/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'ACE')));
  mem.clear();
  llm = fakeLLM({ AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('reject')] }, [p]); o = io();
  r = await A.waitReview(llm, ctx([p], { style: 'scalp' }), w, p, plan, o);
  assert.equal(r.decision, 'HOLD'); assert.deepEqual(buyLine(o.said), []);
});
