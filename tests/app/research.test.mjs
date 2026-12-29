// 2순위 재심사 · 눌림 대기 (가짜 AI로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { runResearch, waitOf, passes } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
let SC = null;
let PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];

function fakeLLM(script) {
  const calls = [];
  return {
    calls,
    async ask({ who, schema }) {
      calls.push(who);
      const items = PICKS.map((p, i) => ({ market: p.market, score: (SC || [2, 1.75, 1.5])[i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
      else j = script[who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const ctx = extra => ({
  cfg: { ...DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, barLow: 'off', stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '' }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const ZEN = (verdict, timing = false) => ({ verdict, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: verdict === 'BUY' ? [] : [timing ? 'chasing_top' : 'sell_pressure'] });
const WAITP = price => ({ wait_price: price, stop_price: price * 0.99, target_price: price * 1.02, rationale: '지지선', summary: `${price} 눌림 대기` });
const PLAN = { stop_price: 1900, target_price: 2100, size_pct: 50, rationale: '', summary: '' };
const GUARD = { aggressive: '', neutral: '', conservative: '', premortem: '부검', approve: true, size_multiplier: 1, summary: '' };

test('1순위가 ZEN에서 멈추면 2순위를 같은 기준으로 심사하고, 1순위는 눌림 대기로 남김', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('HOLD', true), ZEN('BUY')], BLITZ: [WAITP(990), PLAN], GUARD: [GUARD], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }] });
  const o = io();
  const r = await runResearch(llm, ctx(), o);
  assert.equal(r.market, 'KRW-BBB');
  assert.equal(r.decision, 'BUY');
  assert.equal(r.others.length, 1);
  assert.equal(r.others[0].market, 'KRW-AAA');
  assert.equal(r.waits.length, 1);
  assert.equal(r.waits[0].entry, 990);
  assert.equal(r.waits[0].by, 'BLITZ');   // 도현은 판정만, 가격은 성안
  assert.equal(r.waits[0].plan.stop_price, 990 * 0.99);
  assert.ok(o.said.some(([, t]) => /2순위 비비/.test(t)));
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 2);
});

test('1순위가 통과하면 2순위는 심사하지 않음 (AI 비용 그대로)', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }] });
  const r = await runResearch(llm, ctx(), io());
  assert.equal(r.market, 'KRW-AAA');
  assert.equal(r.others.length, 0);
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1);
});

test('도현이 회피하거나 타이밍이 아닌 이유로 관망하면 성안을 부르지 않음 (대기 작전 없음)', async () => {
  for (const z of [ZEN('AVOID'), ZEN('HOLD')]) {
    const llm = fakeLLM({ ZEN: [z] });
    const c = ctx(); c.cfg.maxReview = 1;
    const r = await runResearch(llm, c, io());
    assert.equal(r.waits.length, 0);
    assert.ok(!llm.calls.includes('BLITZ'), llm.calls.join(','));
  }
});

test('성안이 가격 없음(0)을 주면 대기 작전 없이 관망', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('HOLD', true)], BLITZ: [WAITP(0)] });
  const c = ctx(); c.cfg.maxReview = 1;
  const r = await runResearch(llm, c, io());
  assert.equal(r.decision, 'HOLD');
  assert.equal(r.waits.length, 0);
  assert.equal(llm.calls.filter(x => x === 'BLITZ').length, 1);
});

test('최대 심사 수 1이면 1순위만', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('AVOID')] });
  const c = ctx(); c.cfg.maxReview = 1;
  const r = await runResearch(llm, c, io());
  assert.equal(r.decision, 'AVOID');
  assert.equal(r.waits.length, 0);
});

test('waitOf: 현재가보다 낮고 한 시간 안에 닿을 만한 거리만', () => {
  const out = { market: 'KRW-AAA', name: '에이', pick: PICKS[0], analysts: {}, debate: [] };
  assert.equal(waitOf(0, out, 'ZEN'), null);
  assert.equal(waitOf(1000, out, 'ZEN'), null);      // 지금 가격
  assert.equal(waitOf(1010, out, 'ZEN'), null);      // 더 비쌈
  assert.equal(waitOf(900, out, 'ZEN'), null);       // -10%: 너무 멂 (ATR 1% → 최대 3%)
  assert.equal(waitOf(999, out, 'ZEN'), null);       // -0.1%: 너무 가까움
  const w = waitOf(985, out, 'ACE', 0);
  assert.equal(w.dropPct, 1.5);
  assert.equal(w.expiresAt, 60 * 60e3);
});

test('passes: 확신이 맛보기 폭 안이면 제안 가능', () => {
  const c = ctx();
  assert.equal(passes({ decision: 'BUY', ace: { confidence: 56 } }, c), true);   // 65-10
  assert.equal(passes({ decision: 'BUY', ace: { confidence: 54 } }, c), false);
  assert.equal(passes({ decision: 'HOLD', ace: { confidence: 90 } }, c), false);
});

test('3순위까지: 1·2순위가 떨어지면 3순위 심사, AI 예산이 30% 이하로 남으면 3순위는 안 봄', async () => {
  PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
  try {
    const ace = { decision: 'BUY', confidence: 70, wait_price: 0, summary: '산다' };
    let llm = fakeLLM({ ZEN: [ZEN('HOLD'), ZEN('AVOID'), ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] });
    let c = ctx(); c.snap.picks = PICKS; c.cfg.maxReview = 3;
    const r = await runResearch(llm, c, io());
    assert.equal(r.market, 'KRW-CCC'); assert.equal(r.decision, 'BUY'); assert.equal(r.others.length, 2);
    // 📋 후보별 결과 한 줄 (최근 분석 후보 카드)
    assert.match(r.notes['KRW-AAA'], /^다인 관망/); assert.match(r.notes['KRW-BBB'], /^다인 회피/); assert.match(r.notes['KRW-CCC'], /✅ 승우 매수/);
    // 예산 거의 씀 → 2순위까지만
    llm = fakeLLM({ ZEN: [ZEN('HOLD'), ZEN('AVOID'), ZEN('BUY')] });
    c = ctx({ day: { trades: 0, realized: 0, aiKRW: 8000 } }); c.snap.picks = PICKS; c.cfg.maxReview = 3;
    const o = io();
    const r2 = await runResearch(llm, c, o);
    assert.equal(llm.calls.filter(x => x === 'ZEN').length, 2);
    assert.notEqual(r2.decision, 'BUY');
    assert.ok(o.said.some(([, t]) => /3순위 씨씨도 기준을 넘었지만 오늘 AI 예산이 20%만/.test(t)));
    assert.match(r2.notes['KRW-CCC'], /^심사 안 함: 오늘 AI 예산/);
    // 최대 심사 수 2
    llm = fakeLLM({ ZEN: [ZEN('HOLD'), ZEN('AVOID')] });
    c = ctx(); c.snap.picks = PICKS; c.cfg.maxReview = 2;
    await runResearch(llm, c, io());
    assert.equal(llm.calls.filter(x => x === 'ZEN').length, 2);
  } finally { PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)]; }
});

test('reviewStop: 15분 넘으면 멈춤', async () => {
  const { reviewStop } = await import('../../app/js/agents.js');
  const c = ctx();
  assert.equal(reviewStop(1, c, 5 * 60e3), '');
  assert.match(reviewStop(1, c, 16 * 60e3), /16분째/);
  assert.equal(reviewStop(1, { ...c, day: { aiKRW: 9000 } }, 0), '', '2순위는 예산과 무관');
});

test('🛡 리스크 팀: 태오·서진·민호가 각자 찬반·크기 → 승우가 듣고 매수·크기 결정 / 끄면 승우 혼자', async () => {
  const R = (v, m, extra = {}) => ({ view: v, key_risk: '위험', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: m, ...extra });
  const prompts = {};
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'BUY', confidence: 70, size_multiplier: 0.6, premortem: '거래대금이 꺼지면 실패', wait_price: 0, summary: '산다' }],
    AGGR: [R('크게 가자', 1)], NEUT: [R('보통', 0.7, { approve: false })], CONS: [R('작게', 3, { approve: false, risk_codes: ['thin_book'], risk_evidence: '[K1]', premortem: '호가가 얇아 밀림' })] });
  const ask = llm.ask.bind(llm);
  llm.ask = async a => { prompts[a.who] = a.system + a.user; return ask(a); };
  const o = io();
  const r = await runResearch(llm, ctx(), o);
  assert.ok(!llm.calls.includes('GUARD'));                                   // 리스크 매니저 호출 없음
  assert.deepEqual(['AGGR', 'NEUT', 'CONS'].map(w => llm.calls.indexOf(w) < llm.calls.indexOf('ACE')), [true, true, true]);
  assert.match(prompts.ACE, /태오\(공격형\): 찬성 \/ 크게 가자/);
  assert.match(prompts.ACE, /서진\(중립형\): 찬성/);                         // 위험 코드 없는 반대 → 찬성
  assert.match(prompts.ACE, /민호\(보수형\): 반대 \[thin_book\].* 권하는 크기 ×1 \/ 사전 부검: 호가가 얇아 밀림/); // 1 넘는 크기는 1로
  assert.match(prompts.AGGR, /공격형/); assert.match(prompts.CONS, /premortem/);
  assert.equal(r.decision, 'BUY'); assert.equal(r.guard.size_multiplier, 0.6); assert.equal(r.guard.premortem, '거래대금이 꺼지면 실패');
  assert.equal(r.guard.team.NEUT.forced, true);
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /보통.*위험 근거가 없어 찬성으로/.test(t)));
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /크기 ×0.6/.test(t)));
  const off = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }] });
  const p2 = {}; const a2 = off.ask.bind(off); off.ask = async a => { p2[a.who] = a.user; return a2(a); };
  const r2 = await runResearch(off, ctx({ cfg: { ...DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, barLow: 'off', stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', riskTeam: false } }), io());
  assert.ok(!off.calls.some(c => ['AGGR', 'NEUT', 'CONS', 'GUARD'].includes(c)));
  assert.match(p2.ACE, /리스크 팀 회의는 꺼져 있음/);
  assert.equal(r2.guard.size_multiplier, 1);                                  // 크기를 안 주면 1
});

test('⭐ 압도적 점수: 판정·리스크·최종에 "매수가 기본" 규칙, 확신 기준 −5 / 꺼져 있으면 그대로', async () => {
  const prompts = {};
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'BUY', confidence: 52, wait_price: 0, summary: '산다' }], AGGR: [null], NEUT: [null], CONS: [null] });
  const ask = llm.ask.bind(llm);
  llm.ask = async a => { prompts[a.who] = a.system + a.user; return ask(a); };
  const o = io();
  const r = await runResearch(llm, ctx({ strongOn: true, cfg: { ...DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, barLow: 'off', stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', riskTeam: false, strongFast: false } }), o);
  assert.equal(r.strong, true);
  assert.match(prompts.ZEN, /⭐ 이번 후보는 애널리스트 팀 점수 6점으로 기준\(1점\)/);
  assert.match(prompts.ACE, /이번엔 BUY 가 기본입니다\. HOLD 는/);
  assert.ok(o.said.some(([a, t]) => a === 'ZEN' && /⭐ 가산점/.test(t)));
  assert.equal(passes(r, { cfg: { probeBand: 10 }, needConf: 65 }), true); // 52 ≥ 65 − 5 − 10
  assert.equal(passes({ ...r, strong: false }, { cfg: { probeBand: 10 }, needConf: 65 }), false);
  const off = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }] });
  const p2 = {}; const a2 = off.ask.bind(off); off.ask = async a => { p2[a.who] = a.system; return a2(a); };
  const r2 = await runResearch(off, ctx({ strongOn: false, cfg: { ...DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, barLow: 'off', stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', riskTeam: false } }), io());
  assert.equal(r2.strong, false); assert.doesNotMatch(p2.ZEN, /⭐/);
});

test('⭐ 2등 추가 심사: 1등이 통과해도 2등이 ⭐ 점수면 같은 기준으로 심사 (최대 1개, 70%)', async () => {
  const ace = { decision: 'BUY', confidence: 70, summary: '산다' };
  SC = [3, 3];
  try {
    // 자리 여유 있음 → 2등도 심사해서 extras
    let llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], GUARD: [GUARD, GUARD], ACE: [ace, { ...ace }] });
    const o = io();
    let r = await runResearch(llm, ctx({ extraOk: () => true }), o);
    assert.ok(r.board[1].total >= 2 + 1.5, `2등 점수 ${r.board[1].total}`);
    assert.equal(r.market, 'KRW-AAA');
    assert.equal(r.extras.length, 1);
    assert.equal(r.extras[0].market, 'KRW-BBB');
    assert.equal(r.extras[0].sizeX, 0.7);
    assert.equal(r.others.length, 0);
    assert.match(r.notes['KRW-BBB'], /^⭐ 추가 심사: ✅ 승우 매수/);
    assert.ok(o.said.some(([, t]) => /추가 매수 후보/.test(t)));
    // 자리 없음 → 심사 안 함
    llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] });
    r = await runResearch(llm, ctx({ extraOk: () => false }), io());
    assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1);
    assert.equal(r.extras.length, 0);
    assert.match(r.notes['KRW-BBB'], /보유 자리·손실 여유 없음/);
    // extraOk 없음(수동 결재 모드) → 예전처럼
    llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] });
    r = await runResearch(llm, ctx(), io());
    assert.equal(r.notes['KRW-BBB'], '심사 안 함: 앞 순위가 통과');
    // 2등이 ⭐ 아님 → 심사 안 함
    SC = [3, 0.2];
    llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] });
    r = await runResearch(llm, ctx({ extraOk: () => true }), io());
    assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1);
    assert.equal(r.extras.length, 0);
  } finally { SC = null; }
});

test('extraBar: 위험 회피 날은 +2점', async () => {
  const { extraBar } = await import('../../app/js/agents.js');
  assert.equal(extraBar(2, 'risk_off'), 4);
  assert.equal(extraBar(1, 'risk_on'), 2.5);
});

test('💸 경계선 추가 토론은 기본 끔 (closeRound: true 면 한 판 더) · 최대 심사 기본 2', async () => {
  const { maxReview, CLOSE_MARGIN } = await import('../../app/js/agents.js');
  assert.equal(DEFAULT_SETTINGS.maxReview, 2); assert.equal(maxReview({}), 2);
  const ace = { decision: 'BUY', confidence: 70, summary: '산다' };
  SC = [0.4, 0.4];
  try {
    let llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] });
    const c0 = ctx(); c0.cfg.debateNumeric = false; // 예전 토론 (🗣 숫자 토론은 아래)
    const r = await runResearch(llm, c0, io());
    const { scoreNeed } = await import('../../app/js/agents.js');
    const need = scoreNeed('risk_on');
    assert.ok(r.board[0].total >= need && r.board[0].total < need + CLOSE_MARGIN, `경계선 후보 ${r.board[0].total} (기준 ${need})`);
    const bulls = () => llm.calls.filter(c => c === 'BULL').length;
    assert.equal(bulls(), DEFAULT_SETTINGS.debateRounds);
    llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] });
    const c = ctx(); c.cfg.closeRound = true; c.cfg.debateNumeric = false;
    const r2 = await runResearch(llm, c, io());
    assert.ok(r2.decision);
    assert.equal(bulls(), DEFAULT_SETTINGS.debateRounds + 1);
    llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ace] }); // 🗣 숫자 토론(기본): 경계선이어도 한 번씩
    const c3 = ctx(); c3.cfg.closeRound = true;
    assert.ok((await runResearch(llm, c3, io())).decision);
    assert.equal(bulls(), 1);
  } finally { SC = null; }
});

test('💾 회의 자료 캐시: 같은 설정끼리만 (강혁·동헌, 같은 모델의 태오·서진). 성안·민호는 자료를 메시지로 (저장값 낭비 없음)', async () => {
  const R = { view: 'v', key_risk: 'k', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1 };
  const run = async models => {
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }], AGGR: [R], NEUT: [R], CONS: [R] });
    if (models) llm.models = w => models[w];
    const got = {}; const ask = llm.ask.bind(llm);
    llm.ask = async a => { got[a.who] = { shared: !!a.shared, hasData: /대상: /.test((a.shared || '') + a.user) }; return ask(a); };
    await runResearch(llm, ctx(), io());
    return got;
  };
  const g = await run(null);
  assert.deepEqual(['BULL', 'BEAR', 'AGGR', 'NEUT'].map(w => g[w].shared), [true, true, true, true]);
  assert.deepEqual(['BLITZ', 'CONS'].map(w => g[w].shared), [false, false]);
  assert.ok(['BULL', 'BEAR', 'BLITZ', 'AGGR', 'NEUT', 'CONS'].every(w => g[w].hasData)); // 자료는 그대로 받음
  const h = await run({ AGGR: 'claude-haiku-5-5', NEUT: 'claude-sonnet-5-5' }); // 모델이 다르면 서로 못 읽음 → 나눠 쓰지 않음
  assert.deepEqual(['AGGR', 'NEUT'].map(w => h[w].shared), [false, false]);
  assert.ok(h.AGGR.hasData && h.NEUT.hasData);
});

test('📉 회의 자료 다이어트: 고정 설명문은 자료에서 빼고 한 번만 (토론은 캐시 자료 맨 앞, 나머지는 지시문) · 도현 생각 medium', async () => {
  const R = { view: 'v', key_risk: 'k', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1 };
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }], AGGR: [R], NEUT: [R], CONS: [R] });
  const got = {}; const ask = llm.ask.bind(llm);
  llm.ask = async a => { got[a.who] = a; return ask(a); };
  const saved = PICKS;
  PICKS = [{ ...pick('KRW-AAA', '에이', 1000), tape: { buyPct: 60 }, sim: { ref: true, stopPct: 0.7, targetPct: 1.4, stopMap: { rows: [{ stop: 0.7, target: 1.4, pWin: 40, pLoss: 30, pNoise20: 20, ev: -0.1 }] } } }, pick('KRW-BBB', '비비', 2000)];
  try { await runResearch(llm, ctx(), io()); } finally { PICKS = saved; }
  const guide = /\[자료 읽는 법\]/, numGuide = /\[숫자표 읽는 법\]/; // 🗣 숫자 토론(기본): 강혁·동헌은 숫자표 읽는 법을 캐시 자료 맨 앞에
  for (const w of ['BULL', 'BEAR']) { assert.match(got[w].shared, numGuide); assert.doesNotMatch(got[w].system, numGuide); assert.doesNotMatch(got[w].system + got[w].shared, guide); }
  for (const w of ['AGGR', 'NEUT']) { assert.match(got[w].shared, guide); assert.doesNotMatch(got[w].system, guide); }
  for (const w of ['ZEN', 'BLITZ', 'CONS', 'ACE']) { assert.match(got[w].system, guide); assert.doesNotMatch(got[w].user, guide); }
  assert.match(got.ZEN.user, /stopTable/);                                     // 숫자는 그대로
  assert.doesNotMatch(got.ZEN.user, /baselineNote|"note"/);                    // 설명문은 자료에서 빠짐
  assert.equal(got.ZEN.effort, 'medium'); assert.ok(['xhigh', 'medium'].includes(got.ACE.effort), got.ACE.effort); // 🔀 v228.79 승우 섞어 쓰기: 점수 < 1.5 Haiku (⚡ v228.87 xhigh · 예전 max) · ≥ 1.5 Sonnet 5.6 medium
});

test('⭐ 빠른 길: ⭐ 점수면 강혁·동헌·도현 없이 성안 계획 → 리스크 팀 → 승우 / 가산점이 꺼지면(검증 실패) 평소대로', async () => {
  const R = { view: 'v', key_risk: 'k', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1 };
  const llm = fakeLLM({ BLITZ: [PLAN], AGGR: [R], NEUT: [R], CONS: [R], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }] });
  const prompts = {}; const ask = llm.ask.bind(llm);
  llm.ask = async a => { prompts[a.who] = a.system + a.user; return ask(a); };
  const o = io();
  const r = await runResearch(llm, ctx({ strongOn: true }), o);
  assert.ok(!['BULL', 'BEAR', 'ZEN'].some(w => llm.calls.includes(w)));
  assert.ok(['BLITZ', 'AGGR', 'NEUT', 'CONS', 'ACE'].every(w => llm.calls.includes(w)));
  assert.equal(r.decision, 'BUY'); assert.equal(r.zen.skipped, true); assert.equal(r.debate.length, 0);
  assert.match(prompts.ACE, /토론·판정은 생략/);
  assert.ok(o.said.some(([a, t]) => a === 'ZEN' && /바로 갑니다/.test(t)));
  const slow = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], AGGR: [R], NEUT: [R], CONS: [R], ACE: [{ decision: 'BUY', confidence: 70, summary: '산다' }] });
  await runResearch(slow, ctx({ strongOn: false }), io());
  assert.ok(['BULL', 'BEAR', 'ZEN'].every(w => slow.calls.includes(w)));
});
