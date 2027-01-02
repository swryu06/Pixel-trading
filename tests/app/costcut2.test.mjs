import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const { LLM, dyn, splitSystem, costUSD, batchSubmit, batchFetch } = await import('../../app/js/llm.js');
const { cj, taroData, reflectReq, REFLECT_MODEL } = await import('../../app/js/agents.js');

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('💾 바뀌는 부분(dyn)은 사용자 메시지 앞으로, 고정 지시문은 두 번째부터 1시간 캐시 표시', () => {
  const llm = new LLM({ model: 'claude-opus-5-5' });
  const sys = t => '고정 규칙 A\n' + dyn(`남은 시간 ${t}분`) + '\n고정 규칙 B';
  const a = llm.build(sys(30), '자료', 0);
  assert.equal(a.system[0].text, '고정 규칙 A\n고정 규칙 B');
  assert.equal(a.system[0].cache_control, undefined);                 // 처음은 표시 안 함 (한 번만 쓰면 저장 값만 손해)
  assert.match(a.messages[0].content, /^\[지금 상황\]\n남은 시간 30분\n\n자료$/);
  const b = llm.build(sys(29), '자료2', 60e3);
  assert.equal(b.system[0].text, a.system[0].text);                   // 남은 시간이 바뀌어도 지시문은 그대로
  assert.deepEqual(b.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  const c = llm.build(sys(1), 'x', 60e3 + 56 * 60e3);                 // 55분 넘게 안 쓰면 다시 처음부터
  assert.equal(c.system[0].cache_control, undefined);
  assert.equal(llm.build('다른 직원', 'x', 0).system[0].cache_control, undefined);
  assert.deepEqual(splitSystem('a' + dyn('') + 'b'), { stat: 'ab', moved: [] });
});

test('💾 비용 계산: Opus·Sonnet 5.5 캐시 읽기 5%, 1시간 저장 2배, Batch 반값', () => {
  const base = costUSD('claude-sonnet-5-5', { input_tokens: 1e6 });
  assert.equal(base, 2);
  assert.equal(costUSD('claude-sonnet-5-5', { cache_read_input_tokens: 1e6 }), 0.1);
  assert.ok(Math.abs(costUSD('claude-haiku-5-5', { cache_read_input_tokens: 1e5 }) - 0.001) < 1e-12);
  assert.ok(Math.abs(costUSD('claude-haiku-5-5', { cache_read_input_tokens: 1e6 }) - 0.05) < 1e-12, '🐇 v170: Haiku 는 한 요청 입력이 10만 토큰을 넘으면 5배 (캐시 읽기도)');
  assert.equal(costUSD('claude-sonnet-5-5', { cache_creation_input_tokens: 1e6, cache_creation: { ephemeral_1h_input_tokens: 1e6, ephemeral_5m_input_tokens: 0 } }), 4);
  assert.equal(costUSD('claude-sonnet-5-5', { input_tokens: 1e6, output_tokens: 1e6 }, true), 6);
});

test('📉 숫자 자료 짧게: 소수 유효숫자 6자리, 빈 값 빼기, 정수는 그대로', () => {
  assert.equal(cj({ a: 140567644.97316334, b: 0.000123456789, c: null, d: 140000000, e: [1.23456789, null], f: 83.5 }), '{"a":140568000,"b":0.000123457,"d":140000000,"e":[1.23457,null],"f":83.5}');
});

test('📉 민재 자료: 지표 정의 문장은 코인마다 반복하지 않고 한 번만', () => {
  const ind = [{ label: 'RSI(14)', definition: '긴 정의', latest: { r: 50 } }, { label: 'ATR(14)', definition: 'ATR 정의', latest: { a: 1 } }];
  const p = m => ({ market: m, name: m, ticker: { price: 1 }, f: { rsi14: 50, indicators: ind }, risk: null });
  const { picks, defs } = taroData([p('A'), p('B'), p('C')]);
  assert.deepEqual(defs, [['ATR(14)', 'ATR 정의'], ['RSI(14)', '긴 정의']]);
  assert.ok(picks.every(x => x.indicators.every(i => !('definition' in i) && i.label)));
});

test('📦 교훈 쓰기: Sonnet + Batch 요청 · 결과 받기', async () => {
  assert.equal(REFLECT_MODEL, 'claude-sonnet-5-6');
  const q = reflectReq({ market: 'KRW-A', pct: -0.5, sit: ['surge'] });
  assert.equal(q.model, 'claude-sonnet-5-6'); assert.ok(q.schema.properties.lesson);
  const sent = [];
  const llm = new LLM({ model: 'claude-opus-5-5' });
  llm.client = { messages: { batches: {
    create: async b => { sent.push(b); return { id: 'mb1' }; },
    retrieve: async () => ({ processing_status: 'ended' }),
    results: async function* () { yield { custom_id: 'r1', result: { type: 'succeeded', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 1e6, output_tokens: 0 }, content: [{ type: 'text', text: '{"lesson":"교훈"}' }] } } }; yield { custom_id: 'r2', result: { type: 'errored' } }; },
  } } };
  assert.equal(await batchSubmit(llm, [{ id: 'r1', ...q }]), 'mb1');
  const p = sent[0].requests[0];
  assert.equal(p.custom_id, 'r1'); assert.equal(p.params.model, 'claude-sonnet-5-6'); assert.equal(p.params.output_config.effort, 'low');
  assert.ok(p.params.output_config.format.schema.properties.lesson);
  const res = await batchFetch(llm, 'mb1');
  assert.deepEqual(res.map(r => [r.id, r.json, r.usd]), [['r1', { lesson: '교훈' }, 1], ['r2', null, 0]]);
});

test('📦 Batch가 안 되면 바로 호출로 교훈을 씀 · Batch면 큐에 넣었다가 받아서 기록', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  const S = await import('../../app/js/store.js'); const J = await import('../../app/js/journal.js');
  S.save('lessons', []); S.save('reflectQ', []);
  const info = { date: 'd', market: 'KRW-A', outcome: '손실', sit: ['surge'], regime: 'risk_on' };
  e.llm = { ready: true, onCost: () => {}, batchSubmit: async () => { throw new Error('CORS'); }, ask: async () => ({ json: { lesson: '바로 쓴 교훈', agents: [{ agent: 'WATCH', note: '늦게 팔았음' }] } }) };
  assert.equal(await e.reflectLater({ pct: -1 }, info), 'now');
  assert.deepEqual(J.lessons().map(l => [l.text, l.agent || '', l.tags.join(',')]), [['바로 쓴 교훈', '', 'surge,risk_on'], ['늦게 팔았음', 'WATCH', 'surge,risk_on']]);
  let cost = 0, ready = false;
  e.llm = { ready: true, onCost: u => { cost += u; }, batchSubmit: async () => 'mb9', batchFetch: async () => ready ? [{ id: 'x', json: { lesson: 'Batch 교훈' }, usd: 0.002, usage: {} }] : null };
  assert.equal(await e.reflectLater({ pct: 1 }, { ...info, outcome: '수익' }), 'batch');
  assert.equal(S.load('reflectQ', []).length, 1);
  await e.pollReflect(1e15 - 1); assert.equal(S.load('reflectQ', []).length, 0);   // 26시간 넘게 안 오면 버림
  S.save('reflectQ', [{ batchId: 'mb9', at: Date.now(), info }]);
  e.reflectPolled = 0; await e.pollReflect();
  assert.equal(S.load('reflectQ', []).length, 1);                                   // 아직 안 끝남
  ready = true; e.reflectPolled = 0; await e.pollReflect();
  assert.equal(S.load('reflectQ', []).length, 0);
  assert.equal(J.lessons().at(-1).text, 'Batch 교훈'); assert.equal(cost, 0.002);
});

test('💤 조용한 시장: 1시간 BTC 0.5% 안 + 지난 회의에 기준 넘는 후보 없음', async () => {
  const { calmOf } = await import('../../app/js/engine.js');
  const now = 100 * 60e3, hist = (range, span = 60) => Array.from({ length: span + 1 }, (_, i) => [now - (span - i) * 60e3, 1e8 * (1 + (i % 2 ? range / 100 : 0))]);
  assert.deepEqual(calmOf(hist(0.3), { decision: 'HOLD', top: 1, need: 1.5 }, now), { range: 0.3 });
  assert.equal(calmOf(hist(0.8), null, now), null);                                   // BTC가 움직임
  assert.equal(calmOf(hist(0.3, 30), null, now), null);                               // 기록이 50분 안 됨 (앱을 막 켬)
  assert.equal(calmOf(hist(0.3), { decision: 'HOLD', top: 2, need: 1.5 }, now), null); // 지난 회의에 기준 넘는 후보
  assert.equal(calmOf(hist(0.3), { decision: 'BUY' }, now), null);
});

test('🔁 30분 안에 안 사기로 한 코인이 가격 그대로면 다시 토론 안 함', async () => {
  const { recentlyNo } = await import('../../app/js/engine.js');
  const rec = { 'KRW-A': { at: 0, px: 1000, atr: 0.4 } };
  const p = px => ({ market: 'KRW-A', ticker: { price: px }, f: { atrPct: 0.4 } });
  assert.equal(recentlyNo(rec, p(1003), 10 * 60e3), true);
  assert.equal(recentlyNo(rec, p(1006), 10 * 60e3), false);   // 0.5% 넘게 움직임
  assert.equal(recentlyNo(rec, p(1003), 31 * 60e3), false);   // 30분 지남
  assert.equal(recentlyNo(rec, { ...p(1000), market: 'KRW-B' }, 0), false);
});

test('♻ 조용한 시장이면 재사용 60분 (ctx.reuseMin 이 설정보다 우선)', async () => {
  const { reuseOr } = await import('../../app/js/agents.js');
  const store = { LEVI: { at: 0, markets: ['KRW-A'], r: { summary: 's', items: [] } } };
  const ctx = { cfg: { reuseMin: 30 }, snap: { picks: [{ market: 'KRW-A' }] }, reuse: { get: w => store[w], set: () => {} } };
  const fresh = async () => ({ summary: 'new', items: [] });
  assert.equal((await reuseOr(ctx, 'LEVI', fresh, 45 * 60e3)).summary, 'new');
  assert.equal((await reuseOr({ ...ctx, reuseMin: 60 }, 'LEVI', fresh, 45 * 60e3)).reused, true);
});

test('🤝 회의 자료 공유 캐시: 자료가 지시문 맨 앞 + 5분 캐시, 지시문 1시간 캐시는 안 붙임', async () => {
  const { LLM } = await import('../../app/js/llm.js');
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' });
  const b1 = l.build('지시문 A', '토론', 1000, '자료 X');
  assert.equal(b1.system.length, 2);
  assert.match(b1.system[0].text, /자료 X/);
  assert.deepEqual(b1.system[0].cache_control, { type: 'ephemeral' });
  assert.equal(b1.system[1].cache_control, undefined);
  assert.equal(b1.messages[0].content, '토론');
  // 자료 없는 호출은 예전 그대로 (두 번째부터 1시간 캐시)
  l.build('지시문 B', 'u', 1000); const b2 = l.build('지시문 B', 'u', 2000);
  assert.equal(b2.system.length, 1); assert.equal(b2.system[0].cache_control.ttl, '1h');
});

test('💾 직원별 캐시 적중률', async () => {
  const J = await import('../../app/js/journal.js');
  const { save } = await import('../../app/js/store.js');
  save('aicache', {});
  J.addCache('2026-12-19', 'BEAR', { input_tokens: 200, cache_read_input_tokens: 800 });
  J.addCache('2026-12-19', 'BULL', { input_tokens: 100, cache_creation_input_tokens: 900 });
  const c = J.cacheByAgent('2026-12-13');
  assert.equal(c.BEAR.pct, 80); assert.equal(c.BULL.pct, 0); assert.equal(c.BEAR.n, 1);
});

test('💾 캐시 기억 유지: 앱이 다시 켜져도 두 번째 호출부터 1시간 캐시 · 📤 출력 비중', async () => {
  const { LLM, fingerprint } = await import('../../app/js/llm.js');
  let mem = {};
  const store = { load: () => mem, save: m => { mem = JSON.parse(JSON.stringify(m)); } };
  new LLM({ apiKey: '', model: 'claude-sonnet-5-5', seenStore: store }).build('지시문 C', 'u', 1000);
  assert.ok(!Object.keys(mem).some(k => k.includes('지시문')), '지시문 전체는 저장 안 함');
  const again = new LLM({ apiKey: '', model: 'claude-sonnet-5-5', seenStore: store }).build('지시문 C', 'u', 2000);
  assert.equal(again.system[0].cache_control.ttl, '1h');
  assert.notEqual(fingerprint('a'), fingerprint('b'));
  const J = await import('../../app/js/journal.js');
  const { save } = await import('../../app/js/store.js');
  save('aicache', {});
  J.addCache('2026-12-19', 'ZEN', { input_tokens: 1000, outUSD: 0.03 }, 50, 0.04);
  assert.equal(J.cacheByAgent('2026-12-13').ZEN.outPct, 75);
});

test('💸 태오·서진 기본 Haiku: 예전 기본값(Sonnet)이면 한 번만 바꾸고, 직접 고른 Opus 는 둠', async () => {
  const { riskHaiku, DEFAULT_SETTINGS } = await import('../../app/js/store.js');
  assert.equal(DEFAULT_SETTINGS.agentModels.AGGR, 'claude-haiku-5-5');
  assert.equal(DEFAULT_SETTINGS.agentModels.CONS, 'claude-haiku-5-5', '🧠 v228.76 민호(보수)도 Haiku (1층 모델)');
  if (!globalThis.localStorage) return;
  localStorage.setItem('pt.settings', JSON.stringify({ agentModels: { AGGR: 'claude-sonnet-5-5', NEUT: 'claude-opus-5-5', CONS: 'claude-sonnet-5-5' } }));
  riskHaiku();
  const v = JSON.parse(localStorage.getItem('pt.settings'));
  assert.equal(v.agentModels.AGGR, 'claude-haiku-5-5'); assert.equal(v.agentModels.NEUT, 'claude-opus-5-5'); assert.equal(v.agentModels.CONS, 'claude-sonnet-5-5');
  v.agentModels.AGGR = 'claude-sonnet-5-5'; localStorage.setItem('pt.settings', JSON.stringify(v));
  riskHaiku();
  assert.equal(JSON.parse(localStorage.getItem('pt.settings')).agentModels.AGGR, 'claude-sonnet-5-5', '한 번만');
});

test('💾 배운 미끄러짐이 체결마다 바뀌어도 고정 지시문(1시간 캐시)은 그대로, 배운 값은 [지금 상황]으로', async () => {
  const { preamble } = await import('../../app/js/agents.js');
  const { DEFAULT_SETTINGS, save } = await import('../../app/js/store.js');
  const ctx = { cfg: { ...DEFAULT_SETTINGS, mode: 'live', style: 'scalp', feePct: 0.04, slippagePct: 0.05 }, window: '21:00', minutesLeft: 60 };
  const fills = pct => Array.from({ length: 6 }, (_, i) => ({ market: 'KRW-A', side: 'buy', pct, at: i }));
  save('slips', fills(0.01)); const a = splitSystem(preamble('ACE', ctx));
  save('slips', fills(0.12)); const b = splitSystem(preamble('ACE', ctx));
  save('slips', fills(0.2)); const c = splitSystem(preamble('ACE', ctx));
  assert.equal(b.stat, a.stat); assert.equal(c.stat, a.stat);           // 배운 값만 다른 두 설정 → 고정 지시문 같음
  assert.match(a.stat, /왕복 수수료는 약 0\.18% 입니다/);              // 고정 지시문은 설정값 (0.04+0.05)×2
  assert.ok(!a.moved.some(t => /배운 왕복/.test(t)), '배운 값이 설정값 이하면 안 붙임');
  assert.ok(b.moved.some(t => /배운 왕복 비용.*약 0\.32%/.test(t)));    // (0.04+0.12)×2
  assert.ok(c.moved.some(t => /약 0\.48%/.test(t)));
  const llm = new LLM({ model: 'claude-opus-5-5' });
  save('slips', fills(0.12)); llm.build(preamble('ACE', ctx), 'u', 0);
  save('slips', fills(0.2)); assert.deepEqual(llm.build(preamble('ACE', ctx), 'u', 60e3).system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  save('slips', []);
});

test('🚫 현금이 최소 크기(평소의 50%)도 못 채우면 찔끔 사지 않음 · 가진 코인은 들고 있는 만큼 덜 필요 · 회의 전 최소 현금', async () => {
  const { sizePlan, cashNeed, floorKRW } = await import('../../app/js/risk.js');
  const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 0.7, maxPositionPct: 30, minSizePct: 50 };
  const base = { price: 1000, plan: { stop_price: 990, target_price: 1020, size_pct: 100 }, atrPct: 0.5, cfg, equity: 1e6, scalp: true };
  assert.equal(Math.round(floorKRW({ cfg, equity: 1e6, stopPct: 1 })), 150000);  // 평소 30만(한 종목 한도) × 50%
  assert.match(sizePlan({ ...base, cash: 20000 }).reject, /찔끔 매수 방지/);       // 예전엔 19,900원어치를 샀음
  assert.equal(sizePlan({ ...base, cash: 160000 }).reject, undefined);
  assert.equal(sizePlan({ ...base, cash: 160000 }).krw, Math.floor(160000 * 0.995));
  const top = sizePlan({ ...base, cash: 20000, held: 140000 });                     // 🚩 선발대 채우기: 합쳐서 바닥 넘음
  assert.equal(top.reject, undefined); assert.equal(top.krw, 19900);
  assert.match(sizePlan({ ...base, cash: 3000, held: 1e6 }).reject, /최소 주문/);
  assert.equal(Math.round(cashNeed({ cfg, equity: 1e6, scalp: true })), 150000);   // 손절 1.2%(가장 넓음)로도 15만
  assert.equal(cashNeed({ cfg, equity: 1e6, scalp: true, held: 149000 }), 5000);
  assert.equal(cashNeed({ cfg: { ...cfg, minSizePct: 0 }, equity: 1e6, scalp: true }), 5000);
  assert.equal(cashNeed({ cfg, equity: 1e6, scalp: true, dayLossLeftKRW: 0 }), 5000); // 손실 여유 0이면 최소 주문만 (그 뒤는 block 이 막음)
});

test('🔬💸 회의 전 코드 점검: 체결을 붙인 뒤 AI 부르기 전에 걸릴 후보를 뺌 · 다 걸리면 AI 0원', async () => {
  const { runResearch } = await import('../../app/js/agents.js');
  const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
  const calls = [], llm = { async ask({ who }) { calls.push(who); throw new Error('불리면 안 됨'); } };
  const pick = (m, q = -12) => ({ market: m, name: m.slice(4), ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf: { m5: { atrPct: 0.4 } }, q, sim: null, book: null });
  const seen = [];
  const ctx = (buyB, o = {}) => ({ cfg: { ...DEFAULT_SETTINGS, style: 'scalp', ...o }, snap: { picks: [pick('KRW-A'), pick('KRW-B')], market: {} }, weights: {},
    tapeRead: async () => ({ summary: '', items: [], data: { 'KRW-A': { buyPct: 40 }, 'KRW-B': { buyPct: buyB } } }),
    codeVeto: p => { seen.push([p.market, p.tape?.buyPct]); return p.tape?.buyPct < 55 ? { kind: 'autopsy', why: '부검 규칙: 시장가 매수 55% 미만이면 안 삼' } : null; } });
  const said = [], io = { say: (a, t) => said.push(t), busy() {}, note() {}, recall: () => [] };
  const c1 = ctx(80), r1 = await runResearch(llm, c1, io);
  assert.deepEqual(seen, [['KRW-A', 40], ['KRW-B', 80]]);                         // 체결이 붙은 뒤 점검 (매수 직전과 같은 숫자)
  assert.deepEqual(c1.snap.picks.map(p => p.market), ['KRW-B']);                  // 엔진 snap 에서도 빠짐
  assert.equal(r1.reason, 'precheck'); assert.deepEqual(r1.board.map(b => b.market), ['KRW-B']);
  assert.ok(said.some(t => /회의 전에 뺍니다: A\(부검 규칙/.test(t)));
  const r2 = await runResearch(llm, ctx(30, { preCheck: false }), io);              // 코드 점수 먼저 보기를 꺼도 체결은 먼저 받아 점검
  assert.equal(r2.reason, 'veto'); assert.equal(r2.decision, 'HOLD'); assert.deepEqual(r2.veto.map(v => [v.market, v.kind]), [['KRW-A', 'autopsy'], ['KRW-B', 'autopsy']]);
  assert.ok(said.some(t => /남은 후보가 없어 AI 회의를 열지 않아요/.test(t)));
  assert.equal(calls.length, 0, 'AI 0원');
});

async function vetoEngine() {
  const { Engine } = await import('../../app/js/engine.js');
  const S = await import('../../app/js/store.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, btcGuard: false, breadth: false, autopsy: true, feeGate: true, codeCrew: true, confirmEntry: false, splitBuy: false, scoreSize: false, agreeSize: false, dangerSize: false, capitalKRW: 1e6, maxOpen: 30, maxTradesPerDay: 50, maxPositionPct: 30, minSizePct: 50, probeBand: 0 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.upBlock = {}; e.st.recentNo = {}; e.st.reMeet = null; e.st.waits = [];
  e.st.day = { ...e.st.day, trades: 0, realized: 0, aiKRW: 0, startEquity: 1e6, blocked: '' };
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000 })) };
  S.save('autRules', { active: ['buy55'] }); S.save('outcomes', []);
  return { e, said, S };
}
const vPick = (m, buy, o = {}) => ({ market: m, name: m.slice(4), ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: buy }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, sf: { m5: { atrPct: 0.5 } }, f: { atrPct: 0.5 }, book: { spreadPct: 0.02 }, ...o });

test('🔬💸 preVeto: 부검 규칙·수수료(성안 코드 계획)를 매수 직전과 같은 식으로 · 가진 코인은 부검 제외 · 기억 안 함(다음 회의 때 다시 0원 점검)', async () => {
  const { e, S } = await vetoEngine();
  const { recentlyNo } = await import('../../app/js/engine.js');
  const a = vPick('KRW-A', 40);
  assert.deepEqual(e.preVeto(a), { kind: 'autopsy', why: '부검 규칙: 시장가 매수 55% 미만이면 안 삼' });
  assert.equal(e.st.recentNo['KRW-A'], undefined); assert.equal(recentlyNo(e.st.recentNo, a), false); // v154 리뷰: 다음 정기 분석에 다시 0원으로 점검 (BTC·체결이 풀리면 바로 회의)
  assert.equal(e.preVeto(vPick('KRW-B', 80)), null);
  e.st.positions = [{ id: 'h', market: 'KRW-C', name: 'C', mode: 'dry', qty: 100, entry: 1000, cost: 100000, stop: 990 }];
  assert.equal(e.preVeto(vPick('KRW-C', 40)), null, '가진 코인(➕·🚩)은 propose 처럼 부검 규칙 제외');
  const wide = vPick('KRW-D', 80, { book: { spreadPct: 3 } });                   // 왕복 비용 3.18% > 목표 최대 2.5%
  const v = e.preVeto(wide);
  assert.equal(v.kind, 'fee'); assert.match(v.why, /왕복 비용 3\.18%/);
  e.cfg.codeCrew = false; assert.equal(e.preVeto(vPick('KRW-E', 80, { book: { spreadPct: 3 } })), null, 'AI 성안이 계획을 세우면 회의 전엔 모름');
  e.cfg.codeCrew = true; e.cfg.autopsy = false; assert.equal(e.preVeto(vPick('KRW-F', 40)), null);
  S.save('autRules', { active: [] });
});

test('💸 회의 전 현금 점검: 최소 크기를 못 채우면 새 코인은 뺌 · 가진 코인은 들고 있는 만큼 덜 필요', async () => {
  const { e } = await vetoEngine();
  e.broker.cashKRW = async () => 20000; e.equity = () => 1e6;
  e.st.positions = [{ id: 'h', market: 'KRW-H', name: 'H', mode: 'dry', qty: 140, entry: 1000, cost: 140000, stop: 990 }];
  const r = await e.cashCut([vPick('KRW-A', 80), vPick('KRW-H', 80)]);
  assert.equal(r.cash, 20000); assert.equal(Math.round(r.need), 33333); // 🔧 v199 바닥 = min(평소 150,000, max(2만, 자본 ÷ 동시 보유 30))
  assert.deepEqual(r.cut.map(p => p.market), ['KRW-A']);
  e.broker.cashKRW = async () => 200000;
  assert.equal((await e.cashCut([vPick('KRW-A', 80)])).cut.length, 0);
});

test('↪ 1등이 매수 결론인데 코드 점검(부검)에만 걸리면, 심사를 통과한 ⭐ 후보를 평소 크기로 대신 삼 · 걸린 코인은 기억 안 함(회의 전 점검이 다시 봄)', async () => {
  const { e, said, S } = await vetoEngine();
  const r = (m, buy, o = {}) => ({ market: m, name: m.slice(4), decision: 'BUY', regime: 'risk_on', pick: vPick(m, buy), plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o });
  const meet = { regime: 'risk_on', picks: [] };
  const out = await e.buyStep(r('KRW-A', 40, { extras: [r('KRW-B', 80, { extra: true, sizeX: 0.7 })] }), meet);
  assert.equal(out, 'buy');
  assert.deepEqual(e.st.positions.map(p => p.market), ['KRW-B']);
  assert.ok(e.st.positions[0].cost > 250000, `⭐ 추가(×0.7)가 아니라 평소 크기: ${e.st.positions[0].cost}`);
  assert.deepEqual(S.load('outcomes', []).map(o => o.reason), ['autopsy', 'buy']);
  assert.deepEqual({ ...e.meetOut, at: 0 }, { at: 0, m: 'KRW-B', r: 'buy', m0: 'KRW-A', r0: 'autopsy' }, '🔍 v223 합의 카드: 산 코인 · 막힌 1등 따로');
  assert.equal(e.st.recentNo['KRW-A'], undefined);
  assert.ok(said.some(t => /A은 코드 점검에 걸려서.*B을 대신 삽니다/.test(t)));
  // ⭐ 후보가 없으면 예전처럼 1등 결과만
  const { e: e2 } = await vetoEngine();
  assert.equal(await e2.buyStep(r('KRW-A', 40), meet), 'autopsy'); assert.deepEqual({ ...e2.meetOut, at: 0 }, { at: 0, m: 'KRW-A', r: 'autopsy' });
  assert.equal(e2.st.positions.length, 0); assert.deepEqual(S.load('outcomes', []).map(o => o.reason), ['autopsy']);
  // AI가 관망이면 대신 사지 않음 (코드 점검이 아닌 결론)
  const { e: e3 } = await vetoEngine(); e3.cfg.wMeet = 'shadow'; // 🚩 v228.x ⚖ 정찰 실전(기본)의 구제 매수는 따로 (buyboost.test) · 여기선 ⭐ 대신 사기만 봄
  assert.equal(await e3.buyStep(r('KRW-A', 80, { decision: 'HOLD', reason: 'ace', extras: [r('KRW-B', 80, { extra: true, sizeX: 0.7 })] }), meet), 'ace');
  assert.equal(e3.st.positions.length, 0);
  S.save('autRules', { active: [] }); S.save('outcomes', []);
});

test('🔁 v154 리뷰: 회의 전 0원으로 다시 보는 코드 점검(부검·코드 계획 수수료)은 기억 안 함 · 다 걸린 회의(VETO)는 "변화 없음"으로 안 셈', async () => {
  const { e, S } = await vetoEngine();
  const { recentlyNo, unchanged } = await import('../../app/js/engine.js');
  S.save('autRules', { active: ['btc02'] });
  const ps = ['KRW-A', 'KRW-B'].map(m => vPick(m, 80)), t0 = Date.now();
  e.btc15 = () => -0.25;                                                          // 회의 때 BTC 15분 −0.25% → 부검 규칙(btc02)에 걸림
  assert.deepEqual(ps.map(p => e.preVeto(p)?.kind), ['autopsy', 'autopsy']);
  assert.deepEqual(e.st.recentNo, {}, '30분 기억 안 남김');
  e.btc15 = () => 0.15;                                                           // 3분 뒤 BTC 회복 → 다음 정기 분석에 가격 그대로여도 다시 회의 후보
  assert.deepEqual(ps.map(p => recentlyNo(e.st.recentNo, p, t0 + 15 * 60e3)), [false, false]);
  assert.deepEqual(ps.map(p => e.preVeto(p)), [null, null]);
  // 다 걸린 회의: 'VETO'는 같은 후보·같은 가격이어도 '변화 없음'이 아님 (예전 'HOLD'는 분석 간격 3번 = 최대 135분 동안 회의를 건너뜀)
  const met = ps.map(p => ({ m: p.market, px: p.ticker.price, atr: p.f.atrPct }));
  for (const min of [15, 44, 134]) {
    assert.equal(unchanged({ at: t0, decision: 'VETO', top: null, picks: met }, { picks: ps }, 45, t0 + min * 60e3), false, `+${min}분`);
    assert.equal(unchanged({ at: t0, decision: 'HOLD', top: null, picks: met }, { picks: ps }, 45, t0 + min * 60e3), true, 'AI 회의 관망은 그대로 건너뜀');
  }
  const src = (await import('node:fs')).readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /res\.reason === 'veto'[^\n]*\n\s*this\.st\.lastMeet = \{ at: Date\.now\(\), decision: 'VETO'/, '다 걸린 회의는 VETO로 기록');
  // 매수 직전 수수료: 코드 계획(성안)이면 회의 전 점검이 다시 보니 기억 안 함 · AI 계획이면 예전처럼 30분 기억 (AI 비용 아낌)
  S.save('autRules', { active: [] });
  const r = m => ({ market: m, name: m.slice(4), decision: 'BUY', regime: 'risk_on', pick: vPick(m, 80, { book: { spreadPct: 3 } }), plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} });
  assert.equal(await e.propose(r('KRW-C')), 'fee');
  assert.equal(e.st.recentNo['KRW-C'], undefined);
  e.cfg.codeCrew = false;
  assert.equal(await e.propose(r('KRW-D')), 'fee');
  assert.equal(e.st.recentNo['KRW-D'].code, 'fee'); assert.equal(recentlyNo(e.st.recentNo, r('KRW-D').pick), true);
  assert.equal(e.st.positions.length, 0);
  S.save('outcomes', []);
});

test('🔬👻 v154 리뷰: 부검 규칙에 걸린 후보도 4번에 1번은 회의로 · AI가 사자고 하면 매수 직전이 그대로 막고 규칙 시험용 유령(pre 없음)을 남김', async () => {
  const { e, S } = await vetoEngine();
  S.save('autGhost', []);
  const ps = ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E'].map(m => vPick(m, 40));
  assert.deepEqual(ps.map(p => e.preVeto(p)?.kind ?? null), ['autopsy', 'autopsy', 'autopsy', null, 'autopsy']);
  assert.deepEqual(S.load('autGhost', []).map(g => [g.market, g.pre]), [['KRW-A', 1], ['KRW-B', 1], ['KRW-C', 1], ['KRW-E', 1]], '회의로 보낸 후보는 pre 유령 안 남김');
  const res = { market: 'KRW-D', name: 'D', decision: 'BUY', regime: 'risk_on', pick: ps[3], plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} };
  assert.equal(await e.propose(res), 'autopsy', '주문은 안 늘어남');
  assert.equal(e.st.positions.length, 0); assert.equal(e.st.pending, null);
  const g = S.load('autGhost', []).at(-1);
  assert.deepEqual([g.market, g.kind, g.pre, g.ids], ['KRW-D', 'skip', undefined, ['buy55']]);
  S.save('autRules', { active: [] }); S.save('autGhost', []);
});
