// 🗣 숫자 토론: 강혁·동헌이 서로 안 보고 한 번씩 · 숫자표 + 분석 직원 결과만 (합계·문턱·⭐·교훈·상대 발언 없음)
//  숫자 주장은 코드가 숫자표로 검산(✅·❌·⚪) · 도현은 표시 그대로 받음 · dc 기록 · ⚙ 끄면 예전 토론 그대로(지시문 글자 하나까지) · 검산이 망가져도 회의는 그대로
//  · 🗣 숫자 토론 성적(순수): 도현 dc × 점수판 xr 짝 · 60분 묶기 · ✅/❌/⚪ · 숫자별(8번↑) · 하루 묶음 t · 카드 · 📸·📋 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const J = await import('../../app/js/journal.js');
const A = await import('../../app/js/agents.js');
const N = await import('../../app/js/numbers.js');
const D = await import('../../app/js/debatestats.js');
const { kitRows } = await import('../../app/js/kit.js');
const { jobRows, JOBS } = await import('../../app/js/jobs.js');
const { runResearch } = A;
const { DEFAULT_SETTINGS } = S;
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

// ── 예전 토론 지시문 지문 (⚙ 숫자 토론 끔 = 이 커밋 전 코드가 만든 지시문과 글자 하나까지 같아야 함) ──
//  아래 OPK·oldLLM·octx·oio 로 숫자 토론을 넣기 전 코드에서 뽑은 sha256 앞 16자 (강혁·동헌 2라운드 · 도현 · 승우)
const OLD_HASHES = [ /* 🌧 v228.194 도현·승우: 시장 전체 약세 코드 글 (대표님) */ /* 🛡 v228.16 동료 명단 직책만 바뀜 (태오 공격형 리스크 · 서진 중립 · 위원회 결론 · 민호 보수형 리스크 · 승우 최종 승인) */'BULL:bc6efbc6ab105046:15d62784f49ff9e6:5b081d5898767cf1', 'BEAR:0cd384d0a01fd3c3:15d62784f49ff9e6:5b081d5898767cf1', 'BULL:bc6efbc6ab105046:15d62784f49ff9e6:13e4c1ea0dcff7f3', 'BEAR:0cd384d0a01fd3c3:15d62784f49ff9e6:13e4c1ea0dcff7f3', 'ZEN:3ab25e20a2273e3c:e3b0c44298fc1c14:dc0f30b95b8b87cc', 'ACE:79fb937674ab26a7:e3b0c44298fc1c14:8e9f9c90fa97a92d' /* 🔓 v228.x A안 3·4: 승우 system 에 OPP_RULE · ACE_TIMING · user 매수 기준 문구 (예전 3db0cf419cb06a25:…:9a6abf2a2aae511d) */ /* 🎚 승우 user 에 이번 매수 기준 한 줄 (system 은 그대로) */ /* 🧠 v226.34 승우 ✂ 짧은 답 규칙 (BRIEF.ACE) · 🔧 v228.7 summary 에 확신 숫자 안 씀 */]; // 🩹 v226.15 자료 읽는 법에 chgToday 한 줄 + 회의 자료 chg24h → chgToday (24시간 아님) · 강혁·동헌 지시문은 그대로 // 🎯 v214 승우 지시문에 HOLD 확신 뜻(ACE_CONF) 한 줄 (ACE_CONF 를 빈칸으로 두면 예전 dc37fead0cd266ba 그대로)
const OPK = () => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q: 0.5, sim: null, book: { spreadPct: 0.05 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, kimchi: 1.1 });
function oldLLM() {
  const calls = [];
  const script = {
    ZEN: [{ verdict: 'BUY', conviction: 75, bull_best: 'b', bear_best: 'r', risk_codes: [], risk_evidence: '', thesis: 't', key_evidence: [], invalidation: 'i', summary: '판정' }],
    BLITZ: [{ stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' }],
    ACE: [{ decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '산다' }],
  };
  return { calls, async ask(a) {
    calls.push(a);
    const items = [{ market: 'KRW-AAA', score: 1.5, view: `${a.who} 보기`, evidence: [`${a.who} 근거 1`] }];
    let j;
    if (a.who === 'VIBE') j = { regime: 'risk_on', summary: '분위기 좋음', evidence: ['시장 근거'], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(a.who)) j = { summary: a.who, mood: '', news: [], items: a.who === 'NOVA' ? [] : items };
    else if (a.who === 'BULL' || a.who === 'BEAR') return { text: `${a.who} 발언 ${calls.filter(c => c.who === a.who).length}`, json: null };
    else j = script[a.who].shift();
    return { json: j, text: JSON.stringify(j) };
  } };
}
const octx = o => ({
  cfg: { ...DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, aceAggr: 'off' /* 🔥 v228.x 승우 공격 원칙 끔 = 예전 지시문 */, aceMiss: 'off' /* 🧪 v228.x 지난 실수 줄 끔 = 예전 자료 */, wMeet: 'shadow', oppCost: 'shadow', scalpCrit: 'shadow' /* 🚩 v228.x 정찰 실전 전 (예전 'auto' 증명 전 = 그림자) = 예전 시험 */, stfPlan: 'off', codeCrew: false, style: 'scalp', relayUrl: '', relayIP: '', riskTeam: false, maxReview: 1, debateRounds: 2, ...o }, snap: { picks: [OPK()], market: { btcKimchi: 0.9 } }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, btc15: 0.1, needConf: 65,
  agentLessons: a => [{ date: '2026-12-01', market: 'KRW-AAA', outcome: '손실', text: `${a} 교훈` }], agentRules: () => [],
  newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
});
const oio = () => ({ say() {}, busy() {}, note() {}, recall: () => [{ date: '2026-12-02', market: 'KRW-AAA', outcome: '이익', text: '지난 교훈' }] });
const H = s => createHash('sha256').update(String(s ?? '')).digest('hex').slice(0, 16);
// 📏 v206: 모든 직원 고정 지시문의 숫자 줄이 수치 근거 줄(NG_PRE)로 바뀜 → 그 줄만 빼고 예전과 글자 하나까지 같은지
//  🔧 v206 검토: 예전 '숫자 지어내지 마세요' 줄과 합침 → 합친 줄을 예전 줄로 되돌려 비교
const { NG_PRE } = await import('../../app/js/numground.js');
const OLD_NG = '주어진 데이터에 없는 숫자는 지어내지 마세요. 근거를 말할 때는 [T1], [N2] 같은 근거 ID를 붙이세요. 데이터가 부족하면 부족하다고 말하세요.';
const noNg = s => String(s ?? '').split(NG_PRE).join(OLD_NG).replace(/\u2063S\d\u2063/g, '\u2063D\u2063'); // 💾 v225.5 dynS(가끔 바뀌는 줄) = dyn + 얼마나 드문지 표시 (보내는 글은 같음)
const promptHashes = calls => calls.filter(c => ['BULL', 'BEAR', 'ZEN', 'ACE'].includes(c.who)).map(c => [c.who, H(noNg(c.system)), H(c.shared), H(c.user)].join(':'));

test('⚙ 숫자 토론 끔 = 예전 토론: 강혁·동헌·도현·승우 지시문이 글자 하나까지 그대로 (라운드 2번 · 교훈 · 상대 발언 · dc 없음)', async () => {
  mem.clear();
  assert.equal(DEFAULT_SETTINGS.debateNumeric, true);
  const llm = oldLLM();
  const r = await runResearch(llm, octx({ debateNumeric: false }), oio());
  assert.deepEqual(promptHashes(llm.calls), OLD_HASHES);
  assert.equal(r.dc, undefined);
  assert.equal(llm.calls.filter(c => c.who === 'BULL').length, 2);
  assert.ok(!llm.calls.some(c => c.schema === A.NUM_DEBATE_SCHEMA));
});

// ── 숫자 토론 (기본 켬) ──
const SENT = { lesson: 'LESSON-SENT-q1', rule: 'RULE-SENT-q2', recall: 'RECALL-SENT-q3', bull: 'BULL-SAYS-q4', bear: 'BEAR-SAYS-q5', bullT: 'BULL-TEXT-q6', bearT: 'BEAR-TEXT-q7' };
function numLLM({ bull, bear, zen } = {}) {
  const calls = [];
  const script = {
    ZEN: [zen || { verdict: 'BUY', conviction: 70, bull_best: 'b', bear_best: 'r', risk_codes: [], risk_evidence: '', thesis: 't', key_evidence: [], invalidation: 'i', summary: '판정' }],
    BLITZ: [{ stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' }],
    ACE: [{ decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '산다' }],
  };
  const none = { metric: 'none', op: '>=', thr: 0 };
  return { calls, async ask(a) {
    calls.push(a);
    const it = (view, ev) => [{ market: 'KRW-AAA', score: 1.5, view, evidence: [`${ev} 1`] }];
    let j;
    if (a.who === 'VIBE') j = { regime: 'risk_on', summary: 'VIBE-SUM', evidence: ['VIBE-MKT-EV'], items: it('VIBE-VIEW', 'VIBE-EV') };
    else if (a.who === 'TARO') j = { summary: 'TARO', items: it('TARO-VIEW', 'TARO-EV') };
    else if (a.who === 'DIANA') j = { summary: 'DIANA', items: it('DIANA-VIEW', 'DIANA-EV') };
    else if (a.who === 'LEVI') j = { summary: 'LEVI', items: it('LEVI-VIEW', 'LEVI-EV') };
    else if (a.who === 'NOVA') j = { summary: 'NOVA', mood: '', news: [], items: [] };
    else if (a.who === 'BULL') j = bull ?? { conclusion: SENT.bull, text: SENT.bullT, claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }, { metric: 'buy', op: '>=', thr: 70, and: none }, { metric: 'fund', op: '<=', thr: 0, and: none }, { metric: 'rsi', op: '<=', thr: 99, and: none }] };
    else if (a.who === 'BEAR') j = bear ?? { conclusion: SENT.bear, text: SENT.bearT, claims: [{ metric: 'pos', op: '>=', thr: '60', and: { metric: 'rsi', op: '>=', thr: 60 } }, { metric: 'buy', op: '<=', thr: 50, and: none }] };
    else j = script[a.who].shift();
    let text = ''; try { text = JSON.stringify(j); } catch { /* 고장 난 주장 (검산 오류 시험) */ }
    return { json: j, text };
  } };
}
const nctx = (o = {}, x = {}) => {
  const seen = [];
  return {
    seen,
    cfg: { ...DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, aceAggr: 'off' /* 🔥 v228.x 승우 공격 원칙 끔 = 예전 지시문 */, aceMiss: 'off' /* 🧪 v228.x 지난 실수 줄 끔 = 예전 자료 */, stfPlan: 'off', codeCrew: false, style: 'scalp', relayUrl: '', relayIP: '', riskTeam: false, maxReview: 1, debateRounds: 2, closeRound: true, strongFast: false, ...o },
    snap: { picks: [OPK()], market: { btcKimchi: 0.9 } }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-20', btc15: 0.1, needConf: 65, strongOn: true, reMin: m => (m === 'KRW-AAA' ? 37 : null),
    weights: { TARO: { n: 20, w: 1.3457 } }, // 점수판 합계를 눈에 띄는 숫자로
    agentLessons: a => { seen.push(a); return [{ date: '2026-12-01', market: 'KRW-AAA', outcome: '손실', text: `${SENT.lesson} ${a}` }]; },
    agentRules: a => [{ text: `${SENT.rule} ${a}`, label: 'x', check: 'y' }],
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    ...x,
  };
};
const nio = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [{ date: '2026-12-02', market: 'KRW-AAA', outcome: '이익', text: SENT.recall }] }; };
const all = c => `${c.lead || ''}\n${c.system}\n${c.shared || ''}\n${c.user}`;

test('🗣 눈가림: 강혁·동헌은 점수판 합계·문턱·⭐·지난 교훈·수칙·상대 발언을 못 봄 · 분석 직원 결과와 숫자표는 봄 · 라운드 2·경계선이어도 한 번씩', async () => {
  mem.clear();
  const llm = numLLM(), c = nctx(), o = nio();
  const r = await runResearch(llm, c, o);
  const tot = String(r.board[0].total);
  assert.ok(r.strong, '⭐ 후보 (합계가 문턱 +1.5 넘음)');
  assert.ok(/\.\d/.test(tot) && tot.length >= 3, `눈에 띄는 합계 ${tot}`);
  const deb = llm.calls.filter(x => x.who === 'BULL' || x.who === 'BEAR');
  assert.deepEqual(deb.map(x => x.who), ['BULL', 'BEAR']);                     // 한 번씩만 (debateRounds 2 · closeRound 무시)
  for (const x of deb) {
    const t = all(x), other = x.who === 'BULL' ? [SENT.bear, SENT.bearT] : [SENT.bull, SENT.bullT];
    for (const s of [tot, SENT.lesson, SENT.rule, SENT.recall, ...other]) assert.ok(!t.includes(s), `${x.who}: '${s}' 안 보여야`);
    assert.doesNotMatch(t, /⭐|기준\(|문턱|합계|점수판|\[자료 읽는 법\]/, x.who);
    // 분석 직원 결과(의견·근거 ID)와 영민 시장 분위기는 봄
    for (const s of ['민재(차트): TARO-VIEW', '[T1] TARO-EV', '재윤(수급·김프): DIANA-VIEW', 'DIANA-EV', '헌재(파생): LEVI-VIEW', 'LEVI-EV', '영민(시장 분위기): 위험 선호 · VIBE-SUM', 'VIBE-MKT-EV']) assert.ok(x.shared.includes(s), `${x.who}: '${s}' 보여야`);
    // 숫자표 (코드 계산) · 직원 점수 키 · 판 지 몇 분
    for (const s of ['[숫자표 읽는 법]', '대상: 에이 (KRW-AAA)', 'r15 (15분 등락, %): 1.1', 'buy (3분 체결 중 시장가 매수, %): 64', 'sc_TARO (민재 점수, 점): 1.5', 'reMin (이 코인 판 지, 분): 37', 'kgap (김프 − BTC 김프, %p): 0.2']) assert.ok(x.shared.includes(s), `${x.who}: 숫자표 '${s}'`);
    assert.equal(x.schema, A.NUM_DEBATE_SCHEMA); assert.equal(x.tier, 'debate'); assert.equal(x.effort, 'medium'); assert.equal(x.model, 'claude-haiku-5-5', '🧠 v228.30 토론팀 Haiku · ⚡ v228.87 보통'); assert.equal(x.think, 'adaptive');
  }
  assert.equal(deb[0].shared, deb[1].shared, '같은 회의 자료 (캐시 나눠 씀)');
  assert.ok(!c.seen.includes('BULL') && !c.seen.includes('BEAR'), '강혁·동헌에겐 교훈을 꺼내지도 않음 (교훈 채점에도 안 셈)');
  const sch = A.NUM_DEBATE_SCHEMA.properties.claims.items;
  assert.ok(sch.properties.metric.enum.includes('r15') && sch.properties.metric.enum.includes('sc_TAPE'));
  assert.ok(sch.properties.and.properties.metric.enum.includes('none'));
  // 도현은 예전 자료 그대로 (교훈 · ⭐ 규칙 포함) + 표시된 토론
  const zen = llm.calls.find(x => x.who === 'ZEN');
  assert.ok(zen.user.includes(SENT.recall) && zen.system.includes(SENT.lesson) && zen.system.includes('⭐'));
  assert.ok(zen.user.includes(SENT.bull) && zen.user.includes(SENT.bear));
});

test('🗣 기록만 숫자(v167 새 숫자 13개)는 토론에 안 넣음: 숫자표·주장 키에서 빠짐 · 그래도 댄 주장은 ⚪ 표에 없음 (도현 근거 아님) · 🧮 숫자표·검산엔 그대로', async () => {
  mem.clear();
  assert.deepEqual([...N.REC_ONLY], ['vpUp', 'vpGap', 'mfi', 'obvS', 'oi5', 'oi30', 'tk5', 'ls5', 'mcapB', 'floatPct', 'fdvX', 'ubBuy', 'ubPace', 'kpm', 'kp15', 'kp60', 'kpf']); // 🌏 v175 김프 4칸도 기록만
  for (const k of N.REC_ONLY) assert.equal(N.CAT[k].rec, true, k);
  assert.deepEqual([...N.DEBATE_KEYS], N.CATALOG.filter(d => !N.REC_ONLY.includes(d.key)).map(d => d.key));
  const en = A.NUM_DEBATE_SCHEMA.properties.claims.items.properties;
  assert.equal(en.metric.enum.length, N.CATALOG.length - N.REC_ONLY.length);
  for (const k of N.REC_ONLY) { assert.ok(!en.metric.enum.includes(k), k); assert.ok(!en.and.properties.metric.enum.includes(k), k); }
  assert.ok(en.metric.enum.includes('oi') && en.metric.enum.includes('sc_LEVI'), '예전 숫자는 그대로');
  const pk = { ...OPK(), vf: { vpUp: 12, vpGap: 1.5, mfi: 70, obvS: 0.4 }, d5: { oi5: 0.5, oi30: 2, tk5: 1.1, ls5: 1.9 }, mc: { mcB: 3000, flt: 80, fdvX: 1.2 }, ubt: { buy: 66, pace: 1.4 }, kp: { pm: 0.4, dm15: 1.2, dm60: 0.3, f: 1 } };
  const full = N.numTable(pk);
  for (const k of N.REC_ONLY) assert.ok(Number.isFinite(full[k]), `🧮 숫자표엔 그대로: ${k}`);
  assert.equal(N.verifyClaim({ metric: 'oi5', op: '>=', thr: 0.3 }, full).ok, 'ok', '🧮·🔍 검산엔 그대로');
  const dt = N.debateTable(full);
  assert.deepEqual(Object.keys(dt), [...N.DEBATE_KEYS]); assert.equal(N.verifyClaim({ metric: 'oi5', op: '>=', thr: 0.3 }, dt).ok, 'offlist');
  const none = { metric: 'none', op: '>=', thr: 0 };
  const llm = numLLM({ bull: { conclusion: SENT.bull, text: SENT.bullT, claims: [{ metric: 'oi5', op: '>=', thr: 0.3, and: none }, { metric: 'r15', op: '>=', thr: 1, and: { metric: 'mfi', op: '>=', thr: 50 } }, { metric: 'r15', op: '>=', thr: 1, and: none }] }, bear: { conclusion: SENT.bear, text: SENT.bearT, claims: [] } });
  const r = await runResearch(llm, nctx({}, { snap: { picks: [pk], market: { btcKimchi: 0.9 } } }), nio());
  const deb = llm.calls.filter(x => x.who === 'BULL' || x.who === 'BEAR');
  assert.deepEqual(deb.map(x => x.who), ['BULL', 'BEAR']);
  for (const x of deb) {
    for (const k of N.REC_ONLY) { assert.ok(!x.shared.includes(`${k} (`), `${x.who}: ${k}`); assert.ok(!new RegExp(`\\b${k}\\b`).test(x.shared), `${x.who}: ${k} (자료 없음 줄에도 없음)`); }
    assert.ok(x.shared.includes('r15 (15분 등락, %): 1.1'), x.who);
  }
  const zen = llm.calls.find(x => x.who === 'ZEN');
  assert.equal((zen.user.match(/⚪ 표에 없음/g) || []).length, 2, '새 숫자를 댄 주장 2개 (and 포함) → ⚪');
  assert.equal((zen.user.match(/✅/g) || []).length, 1, '예전 숫자 주장만 ✅');
  assert.ok(Array.isArray(r.dc) || r.dc == null);
});

test('🗣 검산: 값은 늘 코드 숫자표 · 틀린 숫자는 ❌ · 없는 숫자는 ⚪ · 도현·승우는 표시 그대로 받고 도현은 ✅만 · 말풍선 = 결론 · 노트 · dc', async () => {
  mem.clear();
  const llm = numLLM(), o = nio();
  const r = await runResearch(llm, nctx({ strongOn: false }), o);
  const zen = llm.calls.find(x => x.who === 'ZEN'), ace = llm.calls.find(x => x.who === 'ACE');
  assert.ok(zen.system.includes(A.NUM_JUDGE) && /✅ 표시된 주장만/.test(zen.system));
  assert.ok(ace.system.includes(A.NUM_JUDGE), '검산 표시 설명은 승우도 지시문(캐시되는 쪽)에 한 번만');
  for (const s of ['✅ 15분 등락 1% 이상 (실제 1.1%)', '❌ 틀림 3분 체결 중 시장가 매수 70% 이상 (실제 64%)', '⚪ 자료 없음 선물 펀딩비 0% 이하',
    '✅ 1시간 범위 위치 60% 이상 + 5분봉 RSI 60 이상 (실제 70% · 61)', '❌ 틀림 3분 체결 중 시장가 매수 50% 이하 (실제 64%)']) {
    assert.ok(zen.user.includes(s), `도현: ${s}`); assert.ok(ace.user.includes(s), `승우: ${s}`);
  }
  for (const c of [zen, ace]) { assert.doesNotMatch(c.user, /\[(r15|buy|fund|pos) (>=|<=)/, '[키 >= 값] 겹쳐 쓰기 없음'); assert.doesNotMatch(c.user, /🗣 숫자 토론: 강혁·동헌/, '설명 머리글은 토론 글에 안 붙임'); }
  assert.ok(!zen.user.includes('RSI 99 이하'), '한 사람 숫자 주장은 3개까지');
  assert.deepEqual(r.dc, [
    { w: 'B', k: 'r15', ok: 1 }, { w: 'B', k: 'buy', ok: 0 }, { w: 'B', k: 'fund', ok: -1 },
    { w: 'R', k: 'pos', a: 'rsi', ok: 1 }, { w: 'R', k: 'buy', ok: 0 },
  ]);
  assert.deepEqual(o.said.filter(([a]) => a === 'BULL' || a === 'BEAR').map(([a, t]) => [a, String(t).split(' (📊 ')[0]]), [['BULL', SENT.bull], ['BEAR', SENT.bear]]);
  const bn = o.notes.find(([a]) => a === 'BULL')[1];
  assert.equal(bn.summary, SENT.bull);
  const items = bn.sections[0].items;
  assert.ok(items.some(i => i.t === '근거' && i.body === SENT.bullT));
  assert.ok(items.some(i => i.t.startsWith('✅') && i.sub === '실제 1.1%'));
  assert.ok(items.some(i => i.t.startsWith('❌ 틀림') && i.sub === '실제 64%'));
  assert.ok(items.some(i => i.t.startsWith('⚪ 자료 없음') && i.sub === ''));
  assert.deepEqual(r.debate.map(h => h.who), ['BULL', 'BEAR']);
  assert.ok(r.debate[0].text.startsWith(SENT.bull) && r.debate[0].num.claims.length === 3); // 거래 일지 강혁 의견 = 결론 + 근거 + 표시
  assert.equal(r.decision, 'BUY');
  // 엔진: 도현 예측 기록에 dc (같은 at·코인) · 숫자표의 판 지 몇 분은 엔진 reOf
  const eng = read('js/engine.js');
  assert.match(eng, /\.\.\.\(Array\.isArray\(r\.dc\) \? \{ dc: r\.dc\.slice\(0, 6\) \} : \{\}\), src: 'ZEN'/);
  assert.match(eng, /reMin: m => \{ try \{ return this\.reOf\(m\)\.re \?\? null; \} catch \{ return null; \} \}/);
});

test('🗣 숫자 근거가 이상해도 회의는 그대로: 검산 중 오류 → ⚪ 검산 못 함 · JSON 못 받음 → 글 첫 줄이 결론 · 주장 없음', async () => {
  mem.clear();
  const boom = { op: '>=', thr: 1, and: { metric: 'none', op: '>=', thr: 0 } };
  Object.defineProperty(boom, 'metric', { enumerable: true, get() { throw new Error('검산기 고장'); } });
  const llm = numLLM({ bull: { conclusion: '사자', text: 't', claims: [boom, { metric: 'r15', op: '>=', thr: 1, and: { metric: 'none', op: '>=', thr: 0 } }] }, bear: null });
  llm.ask = (ask => async a => (a.who === 'BEAR' ? (llm.calls.push(a), { text: '사지 말자 한 줄\n둘째 줄', json: null }) : ask(a)))(llm.ask);
  const r = await runResearch(llm, nctx({ strongOn: false }), nio());
  const zen = llm.calls.find(x => x.who === 'ZEN');
  assert.ok(zen.user.includes('⚪ 검산 못 함 (읽지 못한 주장)'));
  assert.ok(zen.user.includes('✅ 15분 등락 1% 이상 (실제 1.1%)'), '다른 주장은 그대로 검산');
  assert.ok(zen.user.includes('BEAR(동헌 · 사지 말자): 사지 말자 한 줄'));
  assert.deepEqual(r.dc, [{ w: 'B', k: 'r15', ok: 1 }], '읽지 못한 주장은 기록에서 뺌');
  assert.equal(r.decision, 'BUY');
  // 숫자표 자체가 망가져도(값을 읽다 오류) 검산은 '검산 못 함'으로 · 예외는 밖으로 안 나감
  const bad = new Proxy({}, { has: () => { throw new Error('표 고장'); }, get: () => { throw new Error('표 고장'); } });
  const ck = A.checkClaims([{ metric: 'r15', op: '>=', thr: 1 }], bad);
  assert.equal(ck[0].ok, 'fail'); assert.equal(A.claimLine(ck[0]), '⚪ 검산 못 함 15분 등락 1% 이상');
  assert.deepEqual(A.checkClaims(null, {}), []);
  assert.deepEqual(A.numSide({ json: null, text: '' }), { conclusion: '(의견 없음)', text: '', claims: [] });
});

test('🗣 형식 있는 답을 못 읽어도(길어서 잘림) 회의는 안 멈춤: 형식 없이 한 번 더 → 글로 받음 · 돈·연결 오류는 예전처럼 위로', async () => {
  mem.clear();
  // llm.js 와 같은 규칙: 형식(schema)이 있는데 JSON 을 못 읽으면 던짐 · 형식이 없으면 글 그대로
  const cut = '{"conclusion":"사자 결론","text":"근거..."';
  const llm = numLLM();
  llm.ask = (ask => async a => {
    if (a.who === 'BULL') { llm.calls.push(a); if (a.schema) throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'); return { text: `사자 한 줄\n${cut}` }; }
    if (a.who === 'BEAR' && !a.schema) throw new Error('형식 없이 다시 물으면 안 됨');
    return ask(a);
  })(llm.ask);
  const r = await runResearch(llm, nctx({ strongOn: false }), nio());
  assert.equal(r.decision, 'BUY', '회의가 끝까지 감');
  const bull = llm.calls.filter(c => c.who === 'BULL');
  assert.equal(bull.length, 2); assert.equal(bull[0].schema, A.NUM_DEBATE_SCHEMA); assert.equal(bull[1].schema, undefined, '두 번째는 형식 없이');
  assert.equal(bull[1].system, bull[0].system); assert.equal(bull[1].shared, bull[0].shared); assert.equal(bull[1].tier, 'debate');
  assert.equal(llm.calls.filter(c => c.who === 'BEAR').length, 1, '동헌은 한 번 그대로');
  const zen = llm.calls.find(c => c.who === 'ZEN');
  assert.ok(zen.user.includes('BULL(강혁 · 사자): 사자 한 줄'), '글 첫 줄이 결론'); assert.ok(zen.user.includes('숫자 근거: 없음'));
  assert.deepEqual(r.dc.filter(d => d.w === 'B'), [], '강혁 숫자 주장 없음 (동헌 것만)');
  // 글 속에 온전한 JSON 이 있으면 그대로 읽음 (코드 블록 · 앞뒤 말)
  assert.deepEqual(A.numSide({ text: '```json\n{"conclusion":"사자","text":"t","claims":[{"metric":"r15","op":">=","thr":1}]}\n```' }), { conclusion: '사자', text: 't', claims: [{ metric: 'r15', op: '>=', thr: 1 }] });
  assert.deepEqual(A.numSide({ text: '{"a":' }), { conclusion: '{"a":', text: '{"a":', claims: [] });
  assert.deepEqual(A.numSide({ text: '사자 한 줄\n근거 {"K1": 3}' }), { conclusion: '사자 한 줄', text: '사자 한 줄\n근거 {"K1": 3}', claims: [] }, '우리 모양이 아닌 JSON 조각은 글 그대로');
  // 돈(크레딧) 오류는 예전처럼 회의를 멈춤 · ⏱ v228.85 연결 오류는 그 쪽만 '(답을 읽지 못함 · AI 오류)' → 회의는 계속 (다시 안 물음)
  for (const msg of ['credit balance is too low', '연결 실패']) {
    const bad = numLLM(); let n = 0;
    bad.ask = (ask => async a => { if (a.who === 'BULL') { n++; throw new Error(msg); } return ask(a); })(bad.ask);
    if (/credit/.test(msg)) await assert.rejects(runResearch(bad, nctx({ strongOn: false }), nio()), new RegExp(msg));
    else { const r2 = await runResearch(bad, nctx({ strongOn: false }), nio()); assert.equal(r2.decision, 'BUY', '회의는 계속'); assert.ok(bad.calls.find(c => c.who === 'ZEN').user.includes('답을 읽지 못함 · AI 오류')); }
    assert.equal(n, 1, `${msg}: 한 번만`);
  }
});

test('🗣 다른 직원 회의 흐름은 그대로: 빠른 길(⭐)은 토론 없음 · 숫자 주장 0개면 dc 는 빈 배열 · 승격 중엔 코드 민재 의견을 보여 줌', async () => {
  mem.clear();
  const fast = numLLM();
  const r0 = await runResearch(fast, nctx({ strongFast: true }), nio());
  assert.ok(!fast.calls.some(x => x.who === 'BULL' || x.who === 'BEAR')); assert.equal(r0.dc, undefined);
  const quiet = numLLM({ bull: { conclusion: '약함', text: '', claims: [] }, bear: { conclusion: '약함', text: '', claims: [] } });
  const r1 = await runResearch(quiet, nctx({ strongOn: false }), nio());
  assert.deepEqual(r1.dc, []);
  assert.match(quiet.calls.find(x => x.who === 'ZEN').user, /숫자 근거: 없음/);
  const tu = numLLM(); // 📈 민재 코드 승격 중 (AI 민재 안 부르는 회의): 점수판에 쓴 코드 점수의 의견·근거를 보여 줌
  await runResearch(tu, nctx({ strongOn: false }, { taroUse: { code: true, map: null, every: 3, turn: () => false } }), nio());
  assert.ok(!tu.calls.some(x => x.who === 'TARO'));
  assert.ok(tu.calls.find(x => x.who === 'BULL').shared.includes('민재(차트 · 코드 점수): 차트 코드 점수 (증명됨 · 점수판에 씀) · 근거: [T1] 15분 +1.1%'));
});

// ── 🗣 숫자 토론 성적 (순수) ──
const T0 = Date.parse('2026-12-10T01:00:00Z');
const at = ms => new Date(ms).toISOString();
function rows({ days = 4, perDay = 6, gap = 90 } = {}) {
  const out = [];
  let i = 0;
  for (let d = 0; d < days; d++) for (let k = 0; k < perDay; k++, i++) {
    const t = T0 + d * 86400e3 + k * gap * 60e3, m = `KRW-C${k}`;
    const bullOk = k % 2 === 0;                              // 강혁이 r15 ✅ 낸 회의: 결과 좋음
    const bearOk = k % 3 === 0;                              // 동헌이 pos ✅ 낸 회의: 결과 나쁨
    const xr = (bullOk ? 0.6 + 0.07 * d : -0.1) + (bearOk ? -0.5 - 0.03 * d : 0) + (d % 2 ? 0.05 : -0.05); // 날마다 차이가 조금씩 달라야 하루 묶음 t 가 나옴
    out.push({ src: 'TEAM', at: at(t), market: m, total: 3, need: 1, xr });
    out.push({ src: 'ZEN', at: at(t), market: m, verdict: 'BUY', dc: [
      ...(bullOk ? [{ w: 'B', k: 'r15', op: '>=', t: 1, ok: 1 }] : [{ w: 'B', k: 'r15', op: '>=', t: 1, ok: 0 }]),
      ...(bearOk ? [i % 2 ? { w: 'R', k: 'pos', a: 'rsi', ok: 1 } : { w: 'R', k: 'pos', op: '>=', t: 80, a: { k: 'rsi', op: '>=', t: 65 }, ok: 1 }] : []), // 새 모양(a: 키) · 예전 모양(a: { k, op, t }) 섞임
      { w: 'R', k: 'fund', op: '>=', t: 0.01, ok: -1 },
    ] });
  }
  return out;
}

test('🗣 성적: 도현 dc × 점수판 xr (같은 at·코인) · ✅/❌/⚪ · ✅ 낸 회의 vs 안 낸 회의 · 강혁 + 동헌 − 이면 맞음 · 숫자별 8번↑ · 하루 묶음 t', () => {
  const list = rows();
  const s = D.debateStats(list);
  assert.equal(s.all, 24); assert.equal(s.n, 24); assert.equal(s.pend, 0);
  const B = s.by.B, R = s.by.R;
  assert.equal(B.claims, 24); assert.equal(B.ok, 12); assert.equal(B.wrong, 12); assert.equal(B.none, 0); assert.equal(B.okPct, 50);
  assert.equal(R.claims, 24 + 8); assert.equal(R.ok, 8); assert.equal(R.none, 24);
  assert.equal(B.any.n, 12); assert.equal(B.any.nOut, 12); assert.ok(B.any.contrast > 0); assert.equal(B.any.right, true);
  assert.equal(B.any.days, 4); assert.ok(B.any.t > 2 && B.any.t <= 99, `하루 묶음 t ${B.any.t}`);
  const same = D.debateStats(list.map(p => (p.src === 'TEAM' ? { ...p, xr: +p.market.slice(5) % 2 === 0 ? 0.6 : -0.1 } : p)));
  assert.equal(same.by.B.any.t, null, '하루 차이가 다 같으면(흩어짐 0) t 없음');
  assert.equal(R.any.n, 8); assert.ok(R.any.contrast < 0); assert.equal(R.any.right, true, '동헌은 − 쪽이면 맞음');
  const m = k => R.metrics.find(x => x.k === k);
  assert.ok(m('pos') && m('rsi'), '두 숫자 함께 주장은 둘 다에 넣음');
  assert.equal(m('pos').n, 8); assert.equal(B.metrics[0].k, 'r15'); assert.equal(B.metrics[0].n, 12);
  assert.ok(!R.metrics.some(x => x.k === 'fund'), '⚪ 는 숫자별 성적에 안 넣음');
  // 8번 못 채운 숫자는 안 보임 · 하루 묶음은 3일부터
  const few = D.debateStats(rows({ days: 2 }));
  assert.equal(few.by.R.metrics.length, 0); assert.equal(few.by.B.any.t, null);
  // 강혁 ✅ 뒤 결과가 나쁘면 '틀림'
  const flip = list.map(p => (p.src === 'TEAM' ? { ...p, xr: -p.xr } : p));
  assert.equal(D.debateStats(flip).by.B.any.right, false);
});

test('🗣 성적: 60분 안 같은 코인 재회의는 첫 번만 · 채점 전·기한 지남·dc 없는 도현 기록은 채점에서 뺌 · 이상한 dc 줄은 무시', () => {
  const t = T0, list = [
    { src: 'TEAM', at: at(t), market: 'KRW-A', xr: 1 }, { src: 'ZEN', at: at(t), market: 'KRW-A', dc: [{ w: 'B', k: 'r15', op: '>=', t: 1, ok: 1 }] },
    { src: 'TEAM', at: at(t + 30 * 60e3), market: 'KRW-A', xr: -1 }, { src: 'ZEN', at: at(t + 30 * 60e3), market: 'KRW-A', dc: [{ w: 'B', k: 'r15', op: '>=', t: 1, ok: 1 }] },
    { src: 'TEAM', at: at(t + 61 * 60e3), market: 'KRW-A', xr: 0.5 }, { src: 'ZEN', at: at(t + 61 * 60e3), market: 'KRW-A', dc: [{ w: 'X', k: 'r15', ok: 1 }, { w: 'B', k: 'r15', ok: 5 }] },
    { src: 'TEAM', at: at(t + 2 * 3600e3), market: 'KRW-B', xr: null }, { src: 'ZEN', at: at(t + 2 * 3600e3), market: 'KRW-B', dc: [] },
    { src: 'TEAM', at: at(t + 3 * 3600e3), market: 'KRW-C', xr: 2, expired: true }, { src: 'ZEN', at: at(t + 3 * 3600e3), market: 'KRW-C', dc: [] },
    { src: 'TEAM', at: at(t + 4 * 3600e3), market: 'KRW-D', xr: 9 }, { src: 'ZEN', at: at(t + 4 * 3600e3), market: 'KRW-D', verdict: 'BUY' },
  ];
  const s = D.debateStats(list);
  assert.equal(s.all, 5); assert.equal(s.n, 2); assert.equal(s.pend, 1, '채점 대기는 xr 아직인 것만 (기한 지난 것은 아님)');
  assert.equal(s.by.B.claims, 2, '이상한 dc 줄(w·ok)은 안 셈');
  assert.equal(s.by.B.any.n, 1); assert.equal(s.by.B.any.mean, 1); assert.equal(s.by.B.any.meanOut, 0.5);
  assert.deepEqual(D.debateStats([]).by.B.metrics, []);
});

test('🗣 저장 · 카드 · 📸 한 장 요약 · 📋 직무표 · ⚙ · 화면 연결', () => {
  mem.clear();
  for (const p of rows()) J.recordPrediction(p);
  const ps = J.preds();
  assert.ok(ps.some(p => p.src === 'ZEN' && Array.isArray(p.dc) && p.dc.length));          // 예측 기록에 dc 가 그대로 남음
  const html = D.debateCard(ps, DEFAULT_SETTINGS);
  assert.match(html, /숫자 토론 24번/); assert.match(html, /강혁 \(사자\)/); assert.match(html, /동헌 \(사지 말자\)/);
  assert.match(html, /✅ 12 · ❌ 12 · ⚪ 0 \(✅ 50%\)/); assert.match(html, /맞음/); assert.match(html, /15분 등락/);
  assert.match(D.debateCard([], { debateNumeric: false }), /아직 숫자 토론 기록이 없어요/);
  assert.match(D.debateCard(ps, { debateNumeric: false }), /지금 꺼짐/);
  assert.doesNotMatch(D.debateCard([{ src: 'ZEN', at: at(T0), market: '<b>', dc: [{ w: 'B', k: '<script>', op: '>=', t: 1, ok: 1 }] }]), /<script>/);
  const cfg = { ...DEFAULT_SETTINGS };
  const kit = Object.fromEntries(kitRows(cfg).map(r => [r[3], r]));
  assert.equal(kit.numdebate[0], '🗣 숫자 토론'); assert.equal(kit.numdebate[1], '✓ 켬'); assert.match(kit.numdebate[2], /판정 24번 · 숫자 주장 56개 · ✅ 36%/);
  assert.equal(Object.fromEntries(kitRows({ ...cfg, debateNumeric: false }).map(r => [r[3], r])).numdebate[1], '⚙ 끔');
  const jr = jobRows(cfg, { today: '2026-12-20' });
  for (const k of ['BULL', 'BEAR']) {
    const d = jr.find(r => r.key === k).devices.find(v => v.id === 'numdebate');
    assert.equal(d.state, kit.numdebate[1]); assert.equal(d.num, kit.numdebate[2]);
    assert.match(JOBS[k].job, /숫자 근거/);
  }
  mem.clear();
  assert.equal(Object.fromEntries(kitRows(cfg).map(r => [r[3], r])).numdebate[2], '아직 기록 없음');
  // ⚙ · 카드 · 서비스 워커
  const idx = read('index.html'), main = read('js/main.js'), sw = read('sw.js');
  assert.match(idx, /<select name="debateNumeric"><option value="true">켬:[^<]+<\/option><option value="false">끔 \(예전 토론\)<\/option><\/select>/);
  assert.match(idx, /<h2>🗣 숫자 토론 성적<\/h2>.*<div id="debatecard"><\/div>/);
  assert.match(main, /f\.elements\.debateNumeric\.value = String\(c\.debateNumeric !== false\)/);
  assert.match(main, /c\.debateNumeric = f\.elements\.debateNumeric\.value !== 'false'/);
  assert.match(main, /renderDebate\(\); \/\/ 🗣/);
  assert.match(sw, /'js\/debatestats\.js'/); assert.match(sw, /const V = 'pt-v228.251'/);
});

test('🗣 숫자 토론 도우미: 직원 결과 줄 · 검산 표시 · dc 크기 제한', () => {
  const reps = [['TARO', { items: [{ market: 'KRW-A', view: '좋아요', evidence: ['e1', 'e2'], ids: ['T1', 'T2'] }] }, '차트'], ['DIANA', { items: [] }, '수급·김프'], ['LEVI', null, '파생']];
  const t = A.analystText(reps, 'KRW-A', { regime: 'risk_off', summary: '조심' }, [{ id: 'V9', text: '공포' }]);
  assert.equal(t, '- 민재(차트): 좋아요 · 근거: [T1] e1 / [T2] e2\n- 영민(시장 분위기): 위험 회피 · 조심 · 근거: [V9] 공포');
  const table = N.numTable(OPK(), { parts: { TARO: 2 } });
  const ck = A.checkClaims([{ metric: 'sc_TARO', op: '>=', thr: 1.5, and: { metric: 'none' } }, { metric: 'nope', op: '>=', thr: 1 }, { metric: 'r15', op: '>=', thr: 'abc' }], table);
  assert.deepEqual(ck.map(c => c.ok), ['ok', 'offlist', 'offlist']);
  assert.equal(A.claimLine(ck[0]), '✅ 민재 점수 1.5점 이상 (실제 2점)');
  assert.equal(A.claimKo(ck[0]), '민재 점수 1.5점 이상 [sc_TARO >= 1.5]', '노트 화면은 키도 같이');
  assert.equal(ck[0].and, undefined, "and.metric 'none' 은 조건 없음");
  const hist = [{ who: 'BULL', num: { claims: Array.from({ length: 5 }, () => ck[0]) } }, { who: 'BEAR', num: { claims: [...ck, ...Array.from({ length: 4 }, () => ck[0])] } }];
  const dc = A.dcOf(hist);
  assert.equal(dc.length, 2 * A.NUM_MAX); assert.ok(dc.every(d => d.k === 'sc_TARO'), '표에 없는 키·숫자 아닌 기준은 기록 안 함');
  assert.ok(JSON.stringify(dc).length < 400, '짧게');
});

test('⏱ v228.85 토론 한 쪽 40초: 늦거나 또 실패해도 회의는 안 멈춤 (그 쪽만 답을 읽지 못함) · 잘려서 글로 다시 물을 땐 25초 · 딱 한 번', async () => {
  mem.clear();
  // 숫자 토론: 강혁 시간 초과 → 동헌만으로 회의 계속
  const a = numLLM();
  a.ask = (ask => async q => { if (q.who === 'BULL') { a.calls.push(q); throw Object.assign(new Error('시간 초과 (45초)'), { timeout: true }); } return ask(q); })(a.ask);
  const r = await runResearch(a, nctx({ strongOn: false }), nio());
  assert.equal(r.decision, 'BUY', '회의는 끝까지');
  const b0 = a.calls.filter(c => c.who === 'BULL');
  assert.equal(b0.length, 1, '시간 초과는 다시 안 물음'); assert.equal(b0[0].timeoutMs, 40e3); assert.equal(b0[0].maxTokens, 8000); assert.equal(b0[0].retryMs, undefined, '요청에 retryMs 안 섞음');
  assert.ok(a.calls.find(c => c.who === 'ZEN').user.includes('답을 읽지 못함 · ⏱ 시간 초과'));
  // 잘림 → 글로 한 번 (25초) → 그것도 시간 초과 → 그 쪽만 빠짐
  const b = numLLM();
  b.ask = (ask => async q => { if (q.who === 'BEAR') { b.calls.push(q); if (q.schema) throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'); throw Object.assign(new Error('시간 초과'), { timeout: true }); } return ask(q); })(b.ask);
  const r2 = await runResearch(b, nctx({ strongOn: false }), nio());
  assert.equal(r2.decision, 'BUY');
  const be = b.calls.filter(c => c.who === 'BEAR');
  assert.equal(be.length, 2, '딱 두 번'); assert.equal(be[1].schema, undefined); assert.equal(be[1].timeoutMs, 25e3);
  // 예전 토론(숫자 토론 끔)도 같은 길: 동헌 오류 → 라운드마다 그 쪽만 빠지고 회의 계속
  const c = numLLM();
  c.ask = (ask => async q => { if (q.who === 'BEAR') { c.calls.push(q); throw new Error('연결 끊김'); } if (q.who === 'BULL' && !q.schema) { c.calls.push(q); return { text: '사자 한 줄' }; } return ask(q); })(c.ask);
  const r3 = await runResearch(c, nctx({ strongOn: false, debateNumeric: false }), nio());
  assert.equal(r3.decision, 'BUY');
  for (const q of c.calls.filter(x => x.who === 'BULL' || x.who === 'BEAR')) { assert.equal(q.timeoutMs, 40e3); assert.equal(q.maxTokens, 8000); assert.equal(q.effort, 'medium'); }
  assert.ok(c.calls.find(x => x.who === 'ZEN').user.includes('답을 읽지 못함 · AI 오류'));
});
