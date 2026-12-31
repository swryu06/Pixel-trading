// ⚖ 편향 없는 판정: 반대하려면 데이터로 확인된 위험 코드 필수 · 토론은 양쪽 동시 발언 · 공정 원칙 문구
import test from 'node:test';
import assert from 'node:assert/strict';
import { runResearch, enforceRisk, riskKo, RISKS } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000)];
function fakeLLM(script) {
  const calls = [];
  return {
    calls,
    async ask(a) {
      calls.push(a);
      const { who } = a;
      const items = PICKS.map(p => ({ market: p.market, score: 2, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL' || who === 'BEAR') return { text: `${who}-발언-${calls.filter(c => c.who === who).length}`, json: null };
      else j = script[who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const ctx = () => ({
  cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, debateRounds: 2 }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const ZEN = (verdict, risk_codes = []) => ({ verdict, conviction: 75, bull_best: '', bear_best: '', risk_codes, risk_evidence: '', thesis: '', key_evidence: [], invalidation: '', wait_price: 0, summary: '판정' });
const PLAN = { stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' };
const GUARD = (approve, risk_codes = [], m = 1) => ({ aggressive: '', neutral: '', conservative: '', premortem: '', approve, risk_codes, risk_evidence: '', size_multiplier: m, summary: '' });
const ACE = (decision, risk_codes = []) => ({ decision, confidence: 70, size_multiplier: 1, premortem: '', risk_codes, risk_evidence: '', wait_price: 0, summary: '' });

test('enforceRisk: 위험 코드 없는 HOLD/AVOID 는 낮은 확신의 BUY 로, 있으면 그대로', () => {
  const o = io();
  const a = enforceRisk({ verdict: 'HOLD', conviction: 80, wait_price: 990, risk_codes: [] }, 'verdict', o, 'ZEN');
  assert.equal(a.verdict, 'BUY'); assert.equal(a.forced, 'HOLD'); assert.equal(a.conviction, 55); assert.equal(a.wait_price, 0);
  assert.ok(o.said.some(([w, t]) => w === 'ZEN' && /근거 없는 반대/.test(t)));
  const b = enforceRisk({ verdict: 'AVOID', conviction: 40, risk_codes: ['made_up', 'downtrend', 'downtrend'] }, 'verdict', io(), 'ZEN');
  assert.equal(b.verdict, 'AVOID'); assert.deepEqual(b.risk_codes, ['downtrend']); assert.equal(b.forced, undefined);
  const c = enforceRisk({ verdict: 'AVOID', conviction: 40, risk_codes: ['made_up'] }, 'verdict', io(), 'ZEN');
  assert.equal(c.verdict, 'BUY'); assert.equal(c.conviction, 40);            // 원래 낮은 확신은 올리지 않음
  const d = enforceRisk({ decision: 'HOLD', confidence: 70, risk_codes: [] }, 'decision', io(), 'ACE');
  assert.equal(d.decision, 'BUY'); assert.equal(d.confidence, 55);         // 🔧 v214 검사: 승우도 상한 55 (HOLD 80 → BUY 80 으로 기준을 넘지 않게)
  assert.equal(enforceRisk({ decision: 'HOLD', confidence: 30, risk_codes: [] }, 'decision', io(), 'ACE').confidence, 30); // 낮은 확신은 올리지 않음
  assert.equal(enforceRisk({ decision: 'HOLD', risk_codes: [] }, 'decision', io(), 'ACE').confidence, 55);
  assert.equal(enforceRisk({ verdict: 'BUY', risk_codes: ['downtrend'] }, 'verdict', io(), 'ZEN').risk_codes.length, 0);
  assert.equal(riskKo(['btc_drop', 'x']), RISKS.btc_drop);
});

test('토론(⚙ 숫자 토론 끔 = 예전 토론): 1라운드는 양쪽이 서로 못 본 채 동시에, 2라운드는 둘 다 1라운드만 봄', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD(true)], ACE: [ACE('BUY')] });
  const c = ctx(); c.cfg.debateNumeric = false; // 🗣 숫자 토론(기본)은 라운드 없이 한 번씩 → debate-numeric.test
  await runResearch(llm, c, io());
  const d = llm.calls.filter(c => c.who === 'BULL' || c.who === 'BEAR');
  assert.equal(d.length, 4);
  const [b1, e1] = [d.find(c => c.who === 'BULL'), d.find(c => c.who === 'BEAR')];
  assert.ok(!/BEAR-발언/.test(b1.user) && !/BULL-발언/.test(e1.user));
  assert.ok(/동시에 첫 주장/.test(b1.user));
  const [b2, e2] = d.filter(c => c.user.includes('BULL-발언-1'));
  assert.ok(b2 && e2 && b2.user.includes('BEAR-발언-1') && e2.user.includes('BEAR-발언-1'));
  assert.ok(!d.some(c => /발언-2/.test(c.user)));                          // 같은 라운드 상대 발언은 안 봄
  const zen = llm.calls.find(c => c.who === 'ZEN'), ace = llm.calls.find(c => c.who === 'ACE');
  assert.ok(/공정 판정 원칙/.test(zen.system) && /공정 판정 원칙/.test(ace.system));
  assert.ok(zen.schema.properties.risk_codes && zen.schema.properties.bull_best && ace.schema.properties.risk_codes);
});

test('ZEN 이 위험 코드 없이 HOLD → 매수로 바뀌어 다음 단계로 감', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('HOLD')], BLITZ: [PLAN], GUARD: [GUARD(true)], ACE: [ACE('BUY')] });
  const r = await runResearch(llm, ctx(), io());
  assert.equal(r.zen.verdict, 'BUY'); assert.equal(r.zen.forced, 'HOLD'); assert.ok(r.zen.conviction <= 55);
  assert.equal(r.decision, 'BUY');
});

test('ZEN 이 위험 코드를 대면 AVOID 유지 (⚙ 다인 통과 끔 · v228.218 기본은 확인된 결함만 멈춤)', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('AVOID', ['sell_pressure'])] });
  const c = ctx(); c.cfg.dainPass = 'off';
  const r = await runResearch(llm, c, io());
  assert.equal(r.decision, 'AVOID');
});

test('리스크 팀원이 위험 없이 반대하면 찬성으로, 위험 대면 반대 그대로 · 결정은 승우', async () => {
  const V = (approve, risk_codes = [], m = 0.5) => ({ view: 'v', key_risk: 'k', approve, risk_codes, risk_evidence: '', size_multiplier: m, premortem: 'p' });
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], AGGR: [V(true, [], 1)], NEUT: [V(false)], CONS: [V(false, ['thin_book'], 0.3)], ACE: [{ ...ACE('BUY'), size_multiplier: 0.5, premortem: '' }] });
  const c = ctx(); c.cfg.riskTeam = true;
  const r = await runResearch(llm, c, io());
  assert.equal(r.guard.team.NEUT.approve, true); assert.equal(r.guard.team.NEUT.forced, true);
  assert.equal(r.guard.team.CONS.approve, false); assert.deepEqual(r.guard.team.CONS.risk_codes, ['thin_book']);
  assert.equal(r.decision, 'BUY'); assert.equal(r.guard.size_multiplier, 0.5);
  assert.equal(r.guard.premortem, 'p');                                     // 승우가 비우면 민호 사전 부검
  assert.ok(!llm.calls.some(x => x.who === 'GUARD'));
});

test('ACE 가 위험 없이 HOLD → BUY (확신 기준은 그대로 적용)', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD(true)], ACE: [ACE('HOLD')] });
  const r = await runResearch(llm, ctx(), io());
  assert.equal(r.ace.decision, 'BUY'); assert.equal(r.ace.forced, 'HOLD');
});

test('🩹 가중치가 숫자가 아니어도(NaN) 회의가 멈추지 않고 점수판이 남음', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('AVOID', ['sell_pressure'])] });
  const c = { ...ctx(), weights: { TARO: { n: 20, w: NaN }, Q: { w: 'x' } } }; c.cfg.dainPass = 'off';
  const o = io();
  const r = await runResearch(llm, c, o);
  assert.ok(Array.isArray(r.board) && r.board.length === 1 && Number.isFinite(r.board[0].total));
  assert.ok(o.said.some(([w, t]) => w === 'SIM' && /숫자가 아닌 값/.test(t) && /가중치/.test(t)));
  assert.equal(r.decision, 'AVOID');
});
