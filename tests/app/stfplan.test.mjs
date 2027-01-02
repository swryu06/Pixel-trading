// 🧠 v228.76 1층 직원 모델 (stfPlan): 토론·리스크 Haiku 깊게 (⚡ v228.84 high · 16000 · 예전 아주 깊게) · 기찬·영민 깊게 · 하준·민재·헌재·재윤 코드 · 옮기기 한 번 · 자동 복귀 · ⚙ 끔 = 예전
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/dainplan.js');
const F = await import('../../app/js/stf.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const { LLM } = await import('../../app/js/llm.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

// ── 회의 (진짜 llm.js · 가짜 fetch: 실제로 보내는 요청 몸통을 봄) ──────────────────────
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0 });
const ANS = {
  NOVA: () => ({ summary: '뉴스', mood: '', news: [], items: [] }),
  VIBE: () => ({ regime: 'risk_on', summary: '좋음', evidence: [], items: [] }),
  BULL: () => ({ conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] }),
  BEAR: () => ({ conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] }),
  AGGR: () => HV('approve'), CONS: () => HV('approve'), NEUT: () => HV('approve'),
  ACE: () => ({ decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '밀리면', risk_codes: [], risk_evidence: '', summary: '산다' }),
};
// 진짜 LLM 위에 얇은 줄 세우기: 한 번에 한 요청 → 가짜 fetch(create)가 지금 누구 요청인지 앎
function realLLM({ fail = {} } = {}) {
  const sent = [], costs = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', agentModels: { ...S.DEFAULT_SETTINGS.agentModels }, onCost: (usd, tok, who) => costs.push(who) });
  l.netWaits = [];
  let cur = '', chain = Promise.resolve();
  l.client = { beta: { messages: { create: async (b, o) => {
    sent.push({ who: cur, b: JSON.parse(JSON.stringify(b)), o });
    if (fail[cur]?.(b)) throw Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' });
    const j = (ANS[cur] || (() => { throw new Error('부르면 안 되는 직원: ' + cur); }))();
    return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(j) }], usage: { input_tokens: 100, output_tokens: 50 } };
  } } } };
  const ask0 = l.ask.bind(l);
  l.ask = q => { const p = chain.then(() => { cur = q.who; return ask0(q); }); chain = p.catch(() => {}); return p; };
  return { l, sent, costs };
}
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const P2 = () => [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 50)];

test('📨 실제 요청 몸통: 강혁·동헌·태오·민호·서진 Haiku 보통(medium · adaptive · 8000) · 기찬·영민 보통(medium · adaptive · 8000) · budget_tokens·temperature 없음', async () => {
  mem.clear(); A.novaFailReset?.();
  const { l, sent, costs } = realLLM();
  const r = await A.runResearch(l, ctx(P2()), io());
  const by = w => sent.filter(x => x.who === w);
  for (const w of ['BULL', 'BEAR', 'AGGR', 'CONS', 'NEUT', 'NOVA', 'VIBE']) assert.ok(by(w).length >= 1, `${w} 불림: ${sent.map(x => x.who).join(',')}`);
  for (const w of ['BULL', 'BEAR', 'AGGR', 'CONS', 'NEUT']) for (const { b } of by(w)) {
    assert.equal(b.model, 'claude-haiku-5-5', w); assert.equal(b.output_config.effort, 'medium', w); assert.deepEqual(b.thinking, { type: 'adaptive' }, w); assert.equal(b.max_tokens, 8000, w);
  }
  for (const w of ['NOVA', 'VIBE']) for (const { b } of by(w)) { assert.equal(b.model, 'claude-haiku-5-5', w); assert.equal(b.output_config.effort, 'medium', w); assert.deepEqual(b.thinking, { type: 'adaptive' }, w); assert.equal(b.max_tokens, 8000, w); }
  for (const { o } of by('VIBE')) { assert.equal(o.timeout, 30e3); assert.equal(o.maxRetries, 0); } // ⏱ v228.85 영민 30초
  for (const { o } of by('NOVA')) { assert.ok([30e3, 40e3, 60e3].includes(o.timeout), String(o.timeout)); assert.equal(o.maxRetries, 0); } // 기찬 30초 (RSS 가 없어 웹 검색 길이면 40초 · 전체 검색 60초)
  for (const { b, who } of sent) { assert.equal(b.temperature, undefined, who); assert.equal(b.thinking?.budget_tokens, undefined, who); assert.ok(!JSON.stringify(b).includes('budget_tokens'), who); }
  // 강혁·동헌은 같은 칸 (캐시)
  assert.deepEqual([by('BULL')[0].b.output_config.effort, by('BULL')[0].b.max_tokens, by('BULL')[0].b.model], [by('BEAR')[0].b.output_config.effort, by('BEAR')[0].b.max_tokens, by('BEAR')[0].b.model]);
  // 리스크 시간 초과: ⏱ v228.85 태오·민호 30초 · 서진 40초 (SDK 재시도 없음) · 토론 40초
  assert.equal(by('AGGR')[0].o.timeout, 30e3); assert.equal(by('CONS')[0].o.timeout, 30e3); assert.equal(by('NEUT')[0].o.timeout, 40e3); assert.equal(by('BULL')[0].o.timeout, 40e3); assert.equal(by('BEAR')[0].o.timeout, 40e3); assert.equal(by('NEUT')[0].o.maxRetries, 0);
  // 🔢 코드 직원: AI 요청 0 · 비용 기록 0
  for (const w of ['TARO', 'DIANA', 'LEVI', 'TAPE']) { assert.equal(by(w).length, 0, w); assert.ok(!costs.includes(w), w + ' 비용'); }
  assert.ok(r.board?.length, '점수판');
  for (const b of r.board) assert.ok('TB' in b.parts || 'TC' in b.parts, '민재 차트 칸 = 코드');
});

test('🔢 민재 코드: 엔진이 승격 taroUse 를 줘도 AI 비교 회의 안 부름 · 노트 "AI 0원" · TARO_CODE 무게 · 스캘핑도', async () => {
  mem.clear();
  let turns = 0;
  const { l, sent, costs } = realLLM(), o = io();
  const c = ctx(P2(), { style: 'scalp' }, { taroUse: { code: true, every: 3, map: null, turn: () => { turns++; return true; } }, weights: { TARO: { n: 20, w: 0.7 } } });
  await A.runResearch(l, c, o);
  assert.equal(turns, 0, 'turn 안 부름'); assert.ok(!sent.some(x => x.who === 'TARO')); assert.ok(!costs.includes('TARO'));
  assert.ok(o.said.some(([a, t]) => a === 'TARO' && /1층 모델 · AI 0원/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'TARO')));
  // 승격 없이: stfTaroUse 가 TARO_CODE 무게를 채움
  const c2 = ctx(P2(), {}, { weights: { TARO: { n: 12, w: 0.8 } } });
  const tu = A.stfTaroUse(c2);
  assert.equal(tu.code, true); assert.equal(tu.turn(), false); assert.equal(tu.stf, 1);
  assert.ok(c2.weights.TARO_CODE && Number.isFinite(c2.weights.TARO_CODE.w));
});

test('⏱ 보통(1층 모델)이 시간 초과 → 태오는 코드 판정 (한 번만) · 서진은 20초로 딱 한 번 더 → 또 실패면 위원회 기각 (⏱ v228.85)', async () => {
  mem.clear();
  const { l, sent } = realLLM({ fail: { NEUT: () => true, AGGR: () => true } }), o = io();
  await A.runResearch(l, ctx(P2()), o);
  const n = sent.filter(x => x.who === 'NEUT'), ag = sent.filter(x => x.who === 'AGGR');
  assert.ok(n.length >= 1 && ag.length >= 1);
  assert.equal(n.length, 2 * sent.filter(x => x.who === 'CONS').length, '서진: 후보마다 딱 두 번 (40초 + 20초 · 더 안 돎)');
  assert.deepEqual(n.map(x => x.o.timeout), n.map((_, i) => (i % 2 ? 20e3 : 40e3)));
  assert.equal(ag.length, sent.filter(x => x.who === 'CONS').length, '태오: 후보마다 한 번만');
  for (const { b } of [...n, ...ag]) { assert.equal(b.output_config.effort, 'medium'); assert.equal(b.max_tokens, 8000); }
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /한 번 더 봅니다 \(20초\)/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'NEUT')));
  assert.ok(!o.said.some(([a, t]) => a !== 'NEUT' && /한 번 더 봅니다/.test(t)), '태오·민호는 다시 안 물음');
  assert.ok(o.said.some(([a, t]) => a === 'AGGR' && /코드 계산/.test(t)), '태오는 코드 판정');
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /위원회 결론: 기각/.test(t)), '서진 실패 → 위원회 기각');
  assert.ok(F.stfTimeout({ timeout: true }) && F.stfTimeout(new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)')) && !F.stfTimeout({ status: 500, message: 'x' }));
});

test('⚙ 끔 = 예전 모델: 토론·리스크 Haiku 보통(medium · ⚡ v228.87 DP 칸도) · 기찬·영민 얕게(low · 생각 없음) · 민재 AI(설정 모델)', async () => {
  mem.clear();
  const { l, sent } = realLLM();
  ANS.TARO = () => ({ summary: '차트', items: [] });
  try {
    await A.runResearch(l, ctx(P2(), { stfPlan: 'off' }), io());
  } finally { delete ANS.TARO; }
  const by = w => sent.filter(x => x.who === w);
  for (const w of ['BULL', 'BEAR', 'AGGR', 'CONS', 'NEUT']) for (const { b } of by(w)) { assert.equal(b.output_config.effort, 'medium', w); assert.equal(b.max_tokens, D.DP.maxTokens, w); }
  for (const w of ['NOVA', 'VIBE']) for (const { b } of by(w)) { assert.equal(b.output_config.effort, 'low', w); assert.equal(b.thinking, undefined, w); }
  assert.equal(by('TARO').length, 1, '민재 AI'); assert.equal(by('TARO')[0].b.model, S.DEFAULT_SETTINGS.agentModels.TARO);
  assert.equal(by('DIANA').length + by('LEVI').length, 0, '재윤·헌재는 ⚙ 코드 직원(켬) 그대로');
});

test('📦 옮기기 한 번 (stfV1): 저장된 모델 → Haiku · 예전 값 stfPrev · stfPlan on · 알림 · 기준 시각 · 두 번째는 안 함 · 백업도', () => {
  mem.clear();
  const old = { agentModels: { BULL: 'claude-sonnet-5-6', BEAR: 'claude-sonnet-5-6', CONS: 'claude-opus-5-6', AGGR: 'claude-haiku-5-5', NOVA: 'claude-haiku-5-5', TARO: 'claude-sonnet-5-6' }, codeCrew: false };
  localStorage.setItem('pt.settings', JSON.stringify(old));
  assert.equal(S.stfMigrate(localStorage, 1000), true);
  const v = JSON.parse(localStorage.getItem('pt.settings'));
  for (const k of S.STF_KEYS) assert.equal(v.agentModels[k], 'claude-haiku-5-5', k);
  assert.equal(v.agentModels.TARO, 'claude-sonnet-5-6', '민재 모델 값은 둠 (끔·복귀 때 씀)');
  assert.equal(v.stfPlan, 'on'); assert.equal(v.stfSay, 1); assert.equal(v.stfV1, 1);
  assert.equal(v.stfPrev.agentModels.CONS, 'claude-opus-5-6'); assert.equal(v.stfPrev.codeCrew, false);
  assert.equal(JSON.parse(localStorage.getItem('pt.stfSt')).at, 1000);
  // 두 번째: 그대로
  v.agentModels.BULL = 'claude-opus-5-6'; localStorage.setItem('pt.settings', JSON.stringify(v));
  assert.equal(S.stfMigrate(localStorage, 2000), false);
  assert.equal(JSON.parse(localStorage.getItem('pt.settings')).agentModels.BULL, 'claude-opus-5-6');
  assert.equal(JSON.parse(localStorage.getItem('pt.stfSt')).at, 1000);
  // 새 폰 기본값: 옮기기 필요 없음 · 기본 모델 Haiku
  assert.equal(S.DEFAULT_SETTINGS.stfV1, 1); assert.equal(S.DEFAULT_SETTINGS.stfPlan, 'on');
  for (const k of ['BULL', 'BEAR', 'CONS', 'AGGR', 'NEUT', 'NOVA', 'VIBE']) assert.equal(S.DEFAULT_SETTINGS.agentModels[k], 'claude-haiku-5-5', k);
  assert.equal(S.MODEL56.to.BULL, 'claude-sonnet-5-6', 'model56 옮기기는 그때 결정(Sonnet 5.6) 그대로');
  // 백업 불러오기(옛 백업)도 같은 규칙
  assert.match(read('app/js/backup.js'), /stfV1 >= 1\)\) stfFix\(o\)/);
  const o = S.stfFix({ agentModels: { BEAR: 'claude-sonnet-5-5' } });
  assert.equal(o.agentModels.BEAR, 'claude-haiku-5-5'); assert.equal(o.stfV1, 1);
  void B;
});

const T = (i, pct, at, o = {}) => ({ mode: 'live', mno: i + 1, market: 'KRW-A' + i, pct, opened: new Date(at).toISOString(), at: new Date(at + 600e3).toISOString(), ...o });
test('↩ 자동 복귀 (⚡ v228.87 묶음마다 · 깊게로): 보통 바꾼 뒤 20건↑ · 평균 < 전 평균 · t < −1 → 그 묶음만 3일 깊게 (v228.86 값) → 3일 뒤 다시 보통 (그 뒤 거래만) · 한 번에 한 묶음', () => {
  mem.clear();
  const at = Date.parse('2026-12-20T00:00:00Z'), cfg = { stfPlan: 'on' };
  localStorage.setItem('pt.stfSt', JSON.stringify({ at: at - 90 * DAY, med: at }));
  const before = Array.from({ length: 40 }, (_, i) => T(i, i % 2 ? 1.2 : 0.4, at - (50 - i) * 3600e3));
  const bad = (n, from = at, k = 100) => Array.from({ length: n }, (_, i) => T(k + i, i % 2 ? -0.9 : -0.1, from + (i + 1) * 3600e3));
  const desk = Array.from({ length: 30 }, (_, i) => T(300 + i, -5, at + i * 60e3, { via: 'desk' }));
  // 19건: 아직
  assert.equal(F.stfTick(cfg, [...before, ...bad(19), ...desk], at + DAY), null);
  for (const g of ['dbt', 'risk', 'ana']) assert.equal(F.stfOpt(cfg, g, 'NEUT', at + DAY).effort, 'medium', g);
  // 20건: 토론 묶음부터 (한 번에 하나) → 3일 깊게 = v228.86 값 (high · 8000 · 같은 시간)
  const now = at + 2 * DAY, t = F.stfTick(cfg, [...before, ...bad(20), ...desk], now);
  assert.equal(t.say.length, 1); assert.match(t.say[0], /토론 묶음.*보통으로 바꾼 뒤.*20건.*3일 깊게/);
  assert.deepEqual(F.stfOpt(cfg, 'dbt', '', now + 1), { model: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, retryMs: 25e3 });
  assert.equal(F.stfOpt(cfg, 'risk', 'NEUT', now + 1).effort, 'medium'); assert.equal(F.stfAna(cfg, 8000, now + 1).effort, 'medium');
  for (const g of ['dbt', 'risk', 'ana']) assert.ok(F.stfLive(cfg, g, now + 1), g + ' 길은 그대로 (깊이만)');
  assert.match(F.stfLine(cfg, [], now + 1), /↩ 토론 깊게로 쉬는 중/);
  assert.equal(F.stfTick(cfg, [...before, ...bad(20)], now + 1), null, '쉬는 중엔 조용');
  // 더 나쁜 거래가 쌓여도 쉬는 동안엔 다른 묶음 판정 안 함
  const bad2 = bad(30, now, 400);
  assert.equal(F.stfTick(cfg, [...before, ...bad(20), ...bad2], now + 1.5 * DAY), null);
  assert.equal(F.stfOpt(cfg, 'risk', 'NEUT', now + 1.5 * DAY).effort, 'medium'); assert.equal(F.stfAna(cfg, 0, now + 1.5 * DAY).effort, 'medium');
  // 3일 뒤: 토론 다시 보통 · 그 뒤 거래만 (쉬는 동안 거래 bad2 는 안 셈)
  const back = now + 3 * DAY + 1, t2 = F.stfTick(cfg, [...before, ...bad(20), ...bad2], back);
  assert.equal(t2.say.length, 1); assert.match(t2.say[0], /토론 묶음 3일 깊게 끝.*다시 보통/);
  assert.equal(F.stfOpt(cfg, 'dbt', '', back).effort, 'medium');
  assert.equal(F.stfTick(cfg, [...before, ...bad(20), ...bad2], back + 1), null, '그 뒤 거래만 셈');
  // 그 뒤 또 나쁜 20건: 이번엔 리스크 (마지막에 쉰 토론은 맨 뒤) → 리스크만 3일 깊게 (태오·민호 30초 · 서진 40초 그대로)
  const bad3 = bad(20, back, 600), t3 = F.stfTick(cfg, [...before, ...bad(20), ...bad2, ...bad3], back + 30 * 3600e3);
  assert.match(t3.say[0], /리스크 묶음.*3일 깊게/);
  for (const [w, ms] of [['AGGR', 30e3], ['CONS', 30e3], ['NEUT', 40e3]]) assert.deepEqual(F.stfOpt(cfg, 'risk', w, back + 31 * 3600e3), { model: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 8000, timeoutMs: ms, retryMs: 20e3 });
  assert.equal(F.stfOpt(cfg, 'dbt', '', back + 31 * 3600e3).effort, 'medium');
  // 분석 묶음: 깊게 = 기찬·영민 v228.86 값 (8000 · 30초 · 웹 40/60초)
  mem.clear(); localStorage.setItem('pt.stfSt', JSON.stringify({ at: at - 90 * DAY, med: at, last: 'risk' }));
  const t4 = F.stfTick(cfg, [...before, ...bad(20)], now);
  assert.match(t4.say[0], /분석 묶음.*3일 깊게/, '토론·리스크 다음 차례 = 분석 (last 뒤부터)');
  assert.deepEqual(F.stfAna(cfg, 8000, now + 1), { model: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 8000, timeoutMs: 30e3 });
  assert.equal(F.stfAna(cfg, 0, now + 1, undefined, true).timeoutMs, 40e3); assert.equal(F.stfAna(cfg, 0, now + 1, undefined, 'full').timeoutMs, 60e3);
  // 좋으면 안 쉼 · 꺼짐이면 점검 안 함
  mem.clear(); localStorage.setItem('pt.stfSt', JSON.stringify({ at, med: at }));
  const good = Array.from({ length: 25 }, (_, i) => T(200 + i, 1.5, at + (i + 1) * 3600e3));
  assert.equal(F.stfTick(cfg, [...before, ...good], at + 3 * DAY), null);
  assert.equal(F.stfTick({ stfPlan: 'off' }, [...before, ...bad(30)], at + 3 * DAY), null);
  assert.equal(F.stfOpt({ stfPlan: 'off' }, 'dbt'), null); assert.deepEqual(F.stfAna({ stfPlan: 'off' }, 8000), {});
  // Welch t
  const c = F.stfCompare([...before, ...bad(20)], at, at);
  assert.equal(c.n, 20); assert.equal(c.bn, 40); assert.ok(c.t < -1); assert.ok(F.stfWorse(c));
  assert.equal(F.stfWorse({ ...c, n: 19 }), false); assert.equal(F.stfWorse({ ...c, t: -0.9 }), false);
});

test('⚙ 설정 4곳 · 모델 칸 stf · 📋 한 줄 · 서버 → 폰', () => {
  const html = read('app/index.html'), main = read('app/js/main.js');
  assert.match(html, /<select name="stfPlan"><option value="on">/);
  for (const k of Object.keys(F.STF_AM)) { assert.match(html, new RegExp(`<select name="am-${k}"><option value="stf">`), k); assert.equal(U.formDefault('am-' + k), 'stf', k); }
  assert.equal(U.formDefault('am-ZEN'), S.DEFAULT_SETTINGS.agentModels.ZEN);
  assert.equal(U.formDefault('am-TARO', { ...S.DEFAULT_SETTINGS, stfPlan: 'off' }), S.DEFAULT_SETTINGS.agentModels.TARO);
  const [g, label, hint] = U.FIELDS.stfPlan; assert.equal(g, 'crew'); assert.ok([...label].length <= 24 && [...hint].length <= 40, `${label} ${hint}`);
  assert.match(main, /f\.elements\.stfPlan\.value = c\.stfPlan === 'off'/); assert.match(main, /c\.stfPlan = f\.elements\.stfPlan\.value === 'off'/);
  assert.match(main, /\['hk', 'stf'\]\.includes/);
  assert.match(F.stfLine({ stfPlan: 'on' }, []), /^🧠 1층 모델: 토론·리스크·기찬·영민 Haiku 보통 \(8000 토큰 · 30~40초\) · 하준·민재·헌재·재윤 코드/);
  assert.match(F.stfLine({ stfPlan: 'off' }, []), /끔/); assert.match(F.stfLine({}, []), /끔/, '칸 없는 옛 설정 조각 = 예전 길');
  const sv = F.stfIn({ rest: { ana: Date.now() + DAY, risk: Date.now() + DAY, bad: 1 }, n: 3, mean: -0.2 });
  assert.deepEqual(Object.keys(sv.rest), ['risk', 'ana'], '⚡ v228.87 셋 다 받음 (모르는 칸은 버림)'); assert.match(F.stfLine({ stfPlan: 'on' }, [], Date.now(), sv), /분석 깊게로 쉬는 중/); assert.match(F.stfLine({ stfPlan: 'on' }, [], Date.now(), sv), /리스크 깊게로 쉬는 중/);
  assert.match(read('app/js/srvhost.js'), /sf: \(\(\) => \{ try \{ return stfSlim/); assert.match(read('app/js/viewer.js'), /st\.sf = stfIn\(M\.sf\)/);
  assert.match(read('app/js/kit.js'), /add\('stf', '🧠 1층 모델'/);
});

test('📏 환산표: 1층 모델 중엔 기찬·영민은 원래 점수 (얕게 답으로 배운 표를 안 씀) · 끄면 예전처럼', () => {
  const src = read('app/js/agents.js');
  assert.match(src, /: stfA && \(a === 'NOVA' \|\| a === 'VIBE' \|\| /);
  assert.match(src, /const ccA = cc \|\| stfA/);
  // 🔧 v228.76 검사: codeCrew 끈 대표님 → 재윤·헌재가 AI → 코드 · AI 답으로 배운 표를 안 씀
  assert.match(src, /\(!cc && \(a === 'DIANA' \|\| a === 'LEVI'\)\)\) \? null : ctx\.calib/);
});

test('📏 환산표 (검사): 기찬·영민 표는 1층 모델로 바꾸기 전 회의 줄로만 맞춤 · 바꾼 적 없으면 예전 그대로', async () => {
  const L = await import('../../app/js/scorelearn.js');
  const at = Date.parse('2026-12-20T00:00:00Z');
  // 회의 40개: 앞 20개(바꾸기 전)는 NOVA 점수가 결과와 같은 방향 · 뒤 20개(바꾼 뒤)는 거꾸로 (새 모델 답이 다름)
  const groups = Array.from({ length: 40 }, (_, k) => {
    const pre = k < 20, gat = new Date(at + (k - 20) * 3600e3 + (pre ? 0 : 60e3)).toISOString();
    const rows = Array.from({ length: 6 }, (_, i) => { const sc = [-2, -1, 0, 1, 2, 1][i], y = (pre ? 1 : -1) * sc * 0.5 + (i % 2 ? 0.05 : -0.05);
      const r = L.ALL ? L.ALL.map(a => (a === 'NOVA' || a === 'TARO' || a === 'VIBE' ? sc : 0)) : null; return { x: r.slice(), y, r }; });
    return { at: gat, rows };
  });
  const full = L.calibFit(groups), pre = L.calibFit(groups.slice(0, 20)), mixed = L.calibFitStf(groups, at);
  assert.deepEqual(mixed.NOVA, pre.NOVA); assert.deepEqual(mixed.VIBE, pre.VIBE);
  assert.notDeepEqual(full.NOVA, pre.NOVA, '섞으면 표가 흔들림');
  assert.deepEqual(mixed.TARO, full.TARO, '다른 직원은 그대로');
  assert.deepEqual(L.calibFitStf(groups, null), full, '바꾼 적 없음 = 예전 그대로');
  const none = L.calibFitStf(groups.slice(20), at); assert.equal(none.NOVA.tab, null); assert.equal(none.VIBE.tab, null);
  assert.match(read('app/js/scorelearn.js'), /T: calibFitStf\(groups\)/); assert.match(read('app/js/scorelearn.js'), /Tt = calibFitStf\(trG\)/);
});

test('🧪 e2e.cjs 는 예전 모델 흐름을 봄 (stfPlan off · stfV1 이미 옮김) → 민재·헌재 AI 요청이 그대로', () => {
  assert.match(read('tests/app/e2e.cjs'), /codeCrew: false, stfPlan: 'off', stfV1: 1/);
});

test('📖 README 맨 위 v228.76 · 서비스 워커 pt-v228.279', () => {
  const rd = read('app/README.md');
  assert.ok(rd.includes('\n## v228.80 🧠 1층 직원 모델 정리 (토론·리스크 Haiku 아주 깊게 · 기찬·영민 깊게 · 하준·민재·헌재·재윤 코드)'));
  assert.match(read('app/sw.js'), /pt-v228\.279/); assert.match(read('app/sw.js'), /'js\/stf\.js'/);
  // 고정 파일은 안 건드림
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  assert.ok(!/stfPlan|from '\.\/stf\.js'/.test(read('app/js/engine.js')), 'engine.js 그대로'); assert.ok(!read('app/js/broker.js').includes('stfPlan'));
});
