// Gemini(자료 수집) + Claude(토론·결정) 나눠 쓰기를 가짜 응답으로 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { Gemini, AI, pickGeminiModel } from '../../app/js/ai.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const ok = body => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
const err = (status, body) => ({ ok: false, status, text: async () => JSON.stringify(body) });

test('모델 자동 선택: 최신 Flash-Lite 우선, 없으면 최신 Flash', () => {
  assert.equal(pickGeminiModel(['models/gemini-3-flash-lite', 'models/gemini-3.5-flash-lite', 'models/gemini-3.5-flash', 'models/gemini-2.5-flash']), 'gemini-3.5-flash-lite');
  assert.equal(pickGeminiModel(['models/gemini-3-flash', 'models/gemini-3.5-flash', 'models/gemini-3.5-pro']), 'gemini-3.5-flash');
});

test('"더 이상 못 씀, models/X 를 쓰세요"(404) → X로 바꿔 다시 요청', async () => {
  const used = [];
  const g = new Gemini({ apiKey: 'k', model: 'gemini-2.5-flash', gapSec: 0, store: mem(), fetchImpl: async url => {
    const m = url.match(/models\/([\w.-]+):/)[1]; used.push(m);
    if (m === 'gemini-2.5-flash') return err(404, { error: { message: 'This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite for the latest features and improvements.' } });
    return ok({ candidates: [{ content: { parts: [{ text: '출근 완료' }] } }] });
  } });
  const r = await g.ask({ system: 's', user: 'u' });
  assert.equal(r.text, '출근 완료'); assert.equal(r.model, 'gemini-3.5-flash-lite'); assert.deepEqual(used, ['gemini-2.5-flash', 'gemini-3.5-flash-lite']);
});

test('무료 등급에서 뉴스 검색이 막히면 그날 검색만 Claude, 다른 수집은 Gemini', async () => {
  let gem = 0;
  const g = new Gemini({ apiKey: 'k', model: 'gemini-3.5-flash-lite', gapSec: 0, store: mem(), fetchImpl: async (url, init) => {
    gem++;
    if (JSON.parse(init.body).tools) return err(429, { error: { message: 'Quota exceeded for metric: generativelanguage.googleapis.com/search_grounding_request, limit: 0' } });
    return ok({ candidates: [{ content: { parts: [{ text: 'g' }] } }] });
  } });
  const notes = [];
  const ai = new AI({ gemini: g, onNote: t => notes.push(t) });
  ai.claude = { ask: async () => ({ text: 'c' }) };
  const web = [{ type: 'web_search_20260318', name: 'web_search' }];
  assert.equal((await ai.ask({ tier: 'collect', system: 's', user: 'u', tools: web })).text, 'c');
  assert.equal((await ai.ask({ tier: 'collect', system: 's', user: 'u', tools: web })).text, 'c');
  assert.equal((await ai.ask({ tier: 'collect', system: 's', user: 'u' })).text, 'g');
  assert.equal(gem, 2); assert.ok(!g.exhausted); assert.match(notes[0], /뉴스/);
});

test('Gemini: JSON 스키마 요청, 키는 헤더로(주소에 안 남음), 구글 검색 결과는 출처로', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: init.body && JSON.parse(init.body) });
    if (url.includes('/models?')) return ok({ models: [{ name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] }] });
    const b = JSON.parse(init.body);
    if (b.tools) return ok({ candidates: [{ content: { parts: [{ text: '뉴스 정리 ```json\n{"items":[]}\n```' }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc', title: 'blockmedia.co.kr' } }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } });
    return ok({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: '{"regime":"neutral"}' }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 3 } });
  };
  const g = new Gemini({ apiKey: 'AIzaTESTKEY123', gapSec: 0, fetchImpl, store: mem() });
  const r = await g.ask({ system: 's', user: 'u', schema: { type: 'object', properties: { regime: { type: 'string' } } } });
  assert.deepEqual(r.json, { regime: 'neutral' }); assert.equal(r.model, 'gemini-2.5-flash'); assert.equal(r.tok.output_tokens, 8);
  const gen = calls.find(c => c.url.includes(':generateContent'));
  assert.ok(!gen.url.includes('AIza')); assert.equal(gen.init.headers['x-goog-api-key'], 'AIzaTESTKEY123');
  assert.equal(gen.body.generationConfig.responseMimeType, 'application/json');
  const s = await g.ask({ system: 's', user: 'u', tools: [{ type: 'web_search_20260318', name: 'web_search' }] });
  assert.equal(s.sources[0].title, 'blockmedia.co.kr');
  assert.deepEqual(calls.at(-1).body.tools, [{ google_search: {} }]);
});

test('Gemini 하루 한도 초과 → 그날은 Claude가 대신, 다음 요청은 Gemini를 건너뜀', async () => {
  let gemCalls = 0;
  const store = mem();
  const g = new Gemini({ apiKey: 'k', model: 'gemini-2.5-flash', gapSec: 0, store, fetchImpl: async () => { gemCalls++; return err(429, { error: { message: 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 20, GenerateRequestsPerDayPerProjectPerModel' } }); } });
  const notes = [];
  const ai = new AI({ gemini: g, onNote: t => notes.push(t) });
  ai.claude = { ask: async o => ({ text: 'claude:' + (o.tier || 'decide'), usd: 0.01 }) };
  assert.equal((await ai.ask({ system: 's', user: 'u', tier: 'collect' })).text, 'claude:collect');
  assert.equal((await ai.ask({ system: 's', user: 'u', tier: 'collect' })).text, 'claude:collect');
  assert.equal(gemCalls, 1); assert.equal(notes.length, 1); assert.match(notes[0], /무료 한도/);
  assert.equal((await ai.ask({ system: 's', user: 'u' })).text, 'claude:decide');
});

test('토론·결정은 Claude, 자료 수집만 Gemini', async () => {
  const used = [];
  const ai = new AI({ gemini: { exhausted: false, ask: async () => { used.push('gemini'); return { text: 'g', tok: {} }; } } });
  ai.claude = { ask: async () => { used.push('claude'); return { text: 'c' }; } };
  await ai.ask({ tier: 'collect' }); await ai.ask({ tier: 'debate' }); await ai.ask({});
  assert.deepEqual(used, ['gemini', 'claude', 'claude']);
});

test('Gemini 요청 사이 간격을 지킴 (무료 1분 5회)', async () => {
  const times = [];
  const g = new Gemini({ apiKey: 'k', model: 'm', gapSec: 0.2, store: mem(), fetchImpl: async () => { times.push(Date.now()); return ok({ candidates: [{ content: { parts: [{ text: 'x' }] } }] }); } });
  await Promise.all([g.ask({ system: 's', user: 'u' }), g.ask({ system: 's', user: 'u' }), g.ask({ system: 's', user: 'u' })]);
  assert.ok(times[1] - times[0] >= 190 && times[2] - times[1] >= 190);
});

test('Gemini 503(서버 혼잡) → 잠깐 쉬고 다시, 계속 안 되면 Claude가 대신', async () => {
  let n = 0;
  const reply = { candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }], usageMetadata: {} };
  const g = new Gemini({ apiKey: 'k', model: 'gemini-3.5-flash-lite', gapSec: 0, store: mem(), fetchImpl: async () => (++n < 3 ? err(503, { error: { message: 'The model is overloaded. high demand' } }) : ok(reply)) });
  g.busyWaitMs = 0;
  const r = await g.ask({ system: 's', user: 'u' });
  assert.equal(n, 3); assert.match(r.text, /"a"/);
  let m = 0;
  const g2 = new Gemini({ apiKey: 'k', model: 'gemini-3.5-flash-lite', gapSec: 0, store: mem(), fetchImpl: async () => { m++; return err(503, { error: { message: 'high demand' } }); } });
  g2.busyWaitMs = 0;
  const notes = [];
  const ai = new AI({ gemini: g2, onNote: t => notes.push(t) });
  ai.claude = { ask: async () => ({ text: 'claude' }) };
  assert.equal((await ai.ask({ system: 's', user: 'u', tier: 'collect' })).text, 'claude');
  assert.equal(m, 3); assert.match(notes[0], /붐벼서/);
  assert.equal(g2.exhausted, false);
});
