// Gemini(자료 수집) + Claude(토론·결정) 나눠 쓰기를 가짜 응답으로 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { Gemini, AI, pickGeminiModel } from '../../app/js/ai.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const ok = body => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
const err = (status, body) => ({ ok: false, status, text: async () => JSON.stringify(body) });

test('모델 자동 선택: 2.5 Flash 우선, 없으면 가장 새 Flash', () => {
  assert.equal(pickGeminiModel(['models/gemini-3-flash', 'models/gemini-2.5-flash', 'models/gemini-2.5-pro']), 'gemini-2.5-flash');
  assert.equal(pickGeminiModel(['models/gemini-3-flash', 'models/gemini-3.5-flash', 'models/gemini-3.5-pro']), 'gemini-3.5-flash');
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
