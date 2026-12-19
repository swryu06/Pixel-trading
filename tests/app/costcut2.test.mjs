import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const { LLM, dyn, splitSystem, costUSD, batchSubmit, batchFetch } = await import('../../app/js/llm.js');
const { cj, taroData, reflectReq, REFLECT_MODEL } = await import('../../app/js/agents.js');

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
  assert.ok(Math.abs(costUSD('claude-haiku-5-5', { cache_read_input_tokens: 1e6 }) - 0.01) < 1e-12);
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
  assert.equal(REFLECT_MODEL, 'claude-sonnet-5-5');
  const q = reflectReq({ market: 'KRW-A', pct: -0.5, sit: ['surge'] });
  assert.equal(q.model, 'claude-sonnet-5-5'); assert.ok(q.schema.properties.lesson);
  const sent = [];
  const llm = new LLM({ model: 'claude-opus-5-5' });
  llm.client = { messages: { batches: {
    create: async b => { sent.push(b); return { id: 'mb1' }; },
    retrieve: async () => ({ processing_status: 'ended' }),
    results: async function* () { yield { custom_id: 'r1', result: { type: 'succeeded', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 1e6, output_tokens: 0 }, content: [{ type: 'text', text: '{"lesson":"교훈"}' }] } } }; yield { custom_id: 'r2', result: { type: 'errored' } }; },
  } } };
  assert.equal(await batchSubmit(llm, [{ id: 'r1', ...q }]), 'mb1');
  const p = sent[0].requests[0];
  assert.equal(p.custom_id, 'r1'); assert.equal(p.params.model, 'claude-sonnet-5-5'); assert.equal(p.params.output_config.effort, 'low');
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
  assert.equal(DEFAULT_SETTINGS.agentModels.CONS, 'claude-sonnet-5-5', '민호(보수)는 그대로');
  if (!globalThis.localStorage) return;
  localStorage.setItem('pt.settings', JSON.stringify({ agentModels: { AGGR: 'claude-sonnet-5-5', NEUT: 'claude-opus-5-5', CONS: 'claude-sonnet-5-5' } }));
  riskHaiku();
  const v = JSON.parse(localStorage.getItem('pt.settings'));
  assert.equal(v.agentModels.AGGR, 'claude-haiku-5-5'); assert.equal(v.agentModels.NEUT, 'claude-opus-5-5'); assert.equal(v.agentModels.CONS, 'claude-sonnet-5-5');
  v.agentModels.AGGR = 'claude-sonnet-5-5'; localStorage.setItem('pt.settings', JSON.stringify(v));
  riskHaiku();
  assert.equal(JSON.parse(localStorage.getItem('pt.settings')).agentModels.AGGR, 'claude-sonnet-5-5', '한 번만');
});
