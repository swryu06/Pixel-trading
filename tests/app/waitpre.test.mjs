// 🛡 작전 사전 검토 (v157): 대기 작전을 세울 때도 리스크 팀(코드, AI 0원)이 그 가격의 계획을 미리 봄 · 문구는 승우(AI 대표) 결재
import test from 'node:test';
import assert from 'node:assert/strict';
import { preRisk, runResearch } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS, load, save } from '../../app/js/store.js';

const P = (o = {}) => ({ market: 'KRW-A', name: '에이', ticker: { price: 1000, chg24h: 1 }, f: { atrPct: 1 }, ...o });
const ctx = { cfg: { feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 0.5 }, btc15: 0, day: { realized: 0 } };
const W = (o = {}) => ({ market: 'KRW-A', name: '에이', kind: 'breakout', entry: 1005, plan: { stop_price: 999, target_price: 1017 }, ...o });
const top = (buyPct = 60, valX = 1) => P({ sf: { ret15m: 2.5, ret5m: 1.2, posIn60mRangePct: 97, value5mVsAvg: valX, ret60m: 3, m5: { aboveEma20: true, rsi14: 70, atrPct: 0.6 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct } });
const calm = () => P({ sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1.2, ret60m: 0.5, m5: { aboveEma20: true, rsi14: 55, atrPct: 0.6 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct: 60 }, sim: { stopPct: 0.6, targetPct: 1.2, atr5: 0.6 } });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🛡 꼭대기 추격만 걸린 작전은 세움 (그게 기다리는 이유라 도착 때 다시 봄)', () => {
  const r = preRisk(top(60), W(), ctx);
  assert.equal(r.ok, true, r.why);
  assert.equal(r.tally.CONS, 't', '민호의 꼭대기 추격 반대는 타이밍 위험으로');
  assert.equal(r.tally.AGGR, 'y');
  assert.deepEqual(r.codes.CONS, ['chasing_top']);
});

test('🛡 타이밍 + 다른 위험 하나: 타이밍을 빼고 다시 세면 반대가 하나뿐이라 세움 (위험 코드 목록만 보고 막던 것 수정)', () => {
  // 꼭대기 추격 + 매도 쏠림: 서진은 '걸림 2개'(하나가 꼭대기 추격)라 반대 → 타이밍 때문, 민호만 매도 쏠림으로 반대
  let r = preRisk(top(35), W(), ctx);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.tally, { AGGR: 'y', NEUT: 't', CONS: 'n' });
  assert.deepEqual(r.codes.CONS, ['sell_pressure']);
  // 꼭대기 추격 + 거래대금 없는 상승: 민호 반대는 꼭대기 추격(큰 위험)뿐, 서진도 걸림 2개 중 하나가 타이밍 → 둘 다 타이밍 때문
  r = preRisk(top(60, 0.5), W(), ctx);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.tally, { AGGR: 'y', NEUT: 't', CONS: 't' });
});

test('🛡 타이밍 말고 다른 위험 둘(매도 쏠림 + BTC 급락)로 둘 이상 반대면 작전을 안 세움', () => {
  const r = preRisk(top(35), W(), { ...ctx, btc15: -1.2 });
  assert.equal(r.ok, false);
  assert.match(r.why, /^서진·민호 반대: 체결 매도 쏠림, BTC 급락$/);
  assert.equal(r.tally.NEUT, 'n'); assert.equal(r.tally.CONS, 'n');
});

test('🛡 그 가격에서 계획 자체가 손익 비율이 안 맞으면 (기다려도 안 바뀜) 안 세움', () => {
  const r = preRisk(calm(), W({ plan: { stop_price: 1000, target_price: 1011 } }), ctx); // 손절 0.5% · 목표 0.6% (도착 때도 이 계획)
  assert.equal(r.ok, false);
  assert.equal(r.views.NEUT.rrNo, 'hard');
  assert.match(r.why, /^서진: 1,005원에 사도 손익 비율이 안 맞아요/);
});

test('🛡 성안(AI) 계획이 도착 때 안 쓰일 모양(목표가 손절보다 가까움)이면 도착 때처럼 그 가격의 코드 계획으로 검토', () => {
  // 손절 1% · 목표 0.3% → engine waitPlan 이 버리고 blitzPlan 을 씀. 사전 검토가 버려질 계획으로 막으면 안 됨
  const r = preRisk(calm(), W({ plan: { stop_price: 995, target_price: 1008 } }), ctx);
  assert.equal(r.ok, true, r.why);
  assert.ok(!r.views.NEUT.rrNo);
  assert.ok(r.views.NEUT.calc.some(x => /손절 −0\.6%/.test(x)), r.views.NEUT.calc.join('\n'));
});

test('🛡 성안(코드)이 손절·목표를 안 적은 작전은 그 가격의 코드 계획으로 검토 · 손익 비율은 작전 가격 기준', () => {
  const r = preRisk(calm(), W({ plan: undefined }), ctx);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.tally, { AGGR: 'y', NEUT: 'y', CONS: 'y' });
  assert.ok(r.views.NEUT.calc.some(x => /손절 −0\.6%/.test(x)), r.views.NEUT.calc.join('\n'));
});

// 회의에서: ⚡스캘핑이고 엔진이 실제로 걸어 둘 작전만 사전 검토 (몇 시간 단타 · 눌림 대기 끔이면 안 함 · 막힌 기록도 안 남김)
async function meet(cfg, blitz, pk = calm()) {
  const said = [];
  const script = { ZEN: [{ verdict: 'HOLD', conviction: 70, risk_codes: ['resistance'], risk_evidence: '', thesis: '', key_evidence: [], invalidation: '', summary: '판정' }], BLITZ: [blitz] };
  const llm = { async ask({ who }) {
    if (who === 'BULL' || who === 'BEAR') return { text: 'x', json: null };
    const j = who === 'VIBE' ? { regime: 'risk_on', summary: '', evidence: [] } : ['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who) ? { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : [{ market: 'KRW-A', score: 2, view: '', evidence: [] }] } : script[who].shift();
    return { json: j, text: JSON.stringify(j) };
  } };
  const c = { cfg: { ...DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, stfPlan: 'off', codeCrew: false, relayUrl: '', maxReview: 1, debateRounds: 1, preCheck: false, ...cfg }, snap: { picks: [{ ...pk, ticker: { ...pk.ticker, value24hKRW: 1e10 }, q: 0 }], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0, btc15: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-19', weights: {}, agentLessons: () => [], needConf: 65, newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) };
  const r = await runResearch(llm, c, { say: (a, t) => said.push(`${a}: ${t}`), busy() {}, note() {}, recall: () => [] });
  return { r, pre: said.filter(t => /작전 사전 검토/.test(t)), said };
}
test('🛡 회의: ⚡스캘핑 돌파 작전은 사전 검토 · 몇 시간 단타 눌림 · 눌림 대기 끔(기본)의 눌림은 안 함', async () => {
  save('outcomes', []);
  let m = await meet({ style: 'scalp' }, { wait_price: 0, breakout_price: 1005, stop_price: 999, target_price: 1017, rationale: '', summary: '돌파' });
  assert.equal(m.r.waits[0].kind, 'breakout'); assert.deepEqual(m.r.waits[0].pre, { AGGR: 'y', NEUT: 'y', CONS: 'y' }); assert.equal(m.pre.length, 3);
  // 몇 시간 단타: 도착 때 리스크 팀 검토가 없어(시뮬 + 승우 재확인 + 대표님 결재 카드) '도착 때 다시'가 거짓 → 사전 검토 안 함
  m = await meet({ style: 'swing', dipWait: true }, { wait_price: 990, stop_price: 980, target_price: 1010, rationale: '', summary: '눌림' });
  assert.equal(m.r.waits.length, 1); assert.equal(m.r.waits[0].pre, undefined); assert.equal(m.pre.length, 0);
  // ⚡ 눌림인데 눌림 대기 끔(기본): 엔진이 어차피 버리니 사전 검토·'작전 사전 반대' 기록 없음 (매도 쏠림 + BTC 급락이라 검토했다면 막혔을 장면)
  m = await meet({ style: 'scalp', dipWait: false, dipGo: false /* 🟢 v228.x dipGo 기본 켬이면 눌림도 실전이라 사전 검토함 → 예전 끔 길 */ }, { wait_price: 995, breakout_price: 0, stop_price: 990, target_price: 1005, rationale: '', summary: '눌림' }, { ...top(35), sim: { stopPct: 0.6, targetPct: 1.2 } });
  assert.equal(m.pre.length, 0); assert.equal(m.r.waits.length, 1);
  assert.ok(!load('outcomes', []).some(o => o.reason === 'waitpre'));
});

test('📢 작전 안내: 승우(AI 대표) 결재 · 대표님은 누를 것 없음 · 사전 검토 결과 · 직접 주문 모드는 알림', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { style: 'scalp', waitEntry: true, mode: 'dry' });
  e.st.waits = [];
  const now = Date.now();
  const w = { market: 'KRW-STRK', name: '스타크넷', kind: 'breakout', entry: 60.5, upPct: 0.28, dropPct: 0, setAt: now, expiresAt: now + 30 * 60e3, by: 'BLITZ', pre: { AGGR: 'y', NEUT: 'y', CONS: 't' } };
  e.addWaits([w]);
  assert.match(said.at(-1), /승우\(AI 대표\) 결재를 받고 자동으로 삽니다 \(대표님은 누를 것 없음\) · 🛡 작전 사전 검토 찬성·찬성·도착 때 다시/);
  assert.ok(!said.some(x => /승우 대표 결재/.test(x)));
  // ✋ 직접 주문 모드: 승우 결재 뒤 대표님이 빗썸 앱에서 주문해야 함 → '누를 것 없음'이라고 하면 안 됨
  e.cfg.mode = 'hand';
  e.addWaits([{ ...w }]);
  assert.match(said.at(-1), /승우\(AI 대표\) 결재를 받고 대표님께 주문 알림을 드립니다/);
  assert.doesNotMatch(said.at(-1), /누를 것 없음/);
});

test('🛡 작전 사전 검토가 막은 코인은 ⏱ 타이밍 맛보기로도 안 삼 (리스크 팀 반대를 맛보기가 건너뛰지 않게)', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { style: 'scalp', timingProbe: true });
  e.st.positions = []; e.st.reMeet = null;
  const r = (m, o = {}) => ({ market: m, name: m, strong: true, decision: 'HOLD', reason: 'zen', zen: { verdict: 'HOLD', risk_codes: ['chasing_top'] }, ...o });
  assert.equal(e.timingPick(r('KRW-A'))?.market, 'KRW-A', '예전처럼 타이밍 보류면 맛보기');
  assert.equal(e.timingPick(r('KRW-A', { preNo: '서진·민호 반대: 매도 쏠림' })), null, '사전 검토가 막았으면 안 삼');
  assert.equal(e.timingPick({ ...r('KRW-A', { preNo: 'x' }), others: [r('KRW-B')] })?.market, 'KRW-B', '다른 후보는 그대로');
});
