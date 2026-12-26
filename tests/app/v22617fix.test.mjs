// 🔧 v226.17 검사 고침: 400 에 생각·대체 모델 둘 다 · Sonnet 5.6 생각 끄기 · Batch 5.6 · 승우 모델 바꿈 기록 · 칩 ⚠ · 새 설치
import test from 'node:test';
import assert from 'node:assert/strict';
import { LLM, batchSubmit, batchFetch, paramsRejected, fbOn } from '../../app/js/llm.js';
import * as S from '../../app/js/store.js';
import { kitRows } from '../../app/js/kit.js';

const ok = (text, extra = {}) => ({ content: [{ type: 'text', text }], usage: { input_tokens: 1000, output_tokens: 100 }, stop_reason: 'end_turn', ...extra });
const mk = (create, agentModels = { ACE: 'claude-opus-5-6', ZEN: 'claude-sonnet-5-6' }) => {
  const warn = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', agentModels, onCost: () => {}, onWarn: (say, why) => warn.push({ say, why }) });
  l.netWaits = []; l.client = { beta: { messages: { create } } };
  return { l, warn };
};
const err = (status, message) => Object.assign(new Error(`${status} ${message}`), { status });
const BOTH = 'invalid_request_error: "fallbacks are not supported when thinking is enabled"';

test('400 에 thinking·fallbacks 둘 다 나와도 실제로 보낸 칸을 빼고 다시 (회의 안 멈춤)', async () => {
  assert.deepEqual(paramsRejected(err(400, BOTH)), ['thinking', 'fallbacks']);
  // Opus 5.6 생각 끄기 요청: thinking 은 안 보냄 → fallbacks 를 뺌
  const seen = [];
  const { l } = mk(async r => { seen.push({ th: r.thinking?.type || null, fb: r.fallbacks || null }); if (r.fallbacks) throw err(400, BOTH); return ok('{"a":1}'); });
  const r = await l.ask({ system: 's', user: 'u', who: 'ACE', noThink: true, schema: { type: 'object' } });
  assert.deepEqual(r.json, { a: 1 });
  assert.deepEqual(seen, [{ th: null, fb: 'default' }, { th: null, fb: null }]);
  // Sonnet 5.6 생각 끄기 요청: between_tools 보냄(대체 모델 없음) → 거절되면 thinking 빼고, 그 뒤엔 대체 모델 붙임 → 그것도 거절되면 빼고
  const s2 = [];
  const { l: l2 } = mk(async r => { s2.push({ th: r.thinking?.type || null, fb: r.fallbacks || null }); if (r.thinking || r.fallbacks) throw err(400, BOTH); return ok('{}'); });
  await l2.ask({ system: 's', user: 'u', who: 'ZEN', noThink: true, maxTokens: 800, effort: 'low' });
  assert.deepEqual(s2, [{ th: 'between_tools', fb: null }, { th: null, fb: 'default' }, { th: null, fb: null }]);
  await l2.ask({ system: 's', user: 'u', who: 'ZEN', noThink: true });
  assert.deepEqual(s2[3], { th: null, fb: null }, '이번 실행 동안 둘 다 안 보냄');
  assert.equal(fbOn('claude-sonnet-5-6', true), false); assert.equal(fbOn('claude-sonnet-5-6', false), true);
});

test('Sonnet 5.6 빠른 요청(매도 회의 등)에 생각 끄기(between_tools)를 보냄', async () => {
  const seen = [];
  const { l } = mk(async r => { seen.push(r); return ok('{}'); });
  await l.ask({ system: 's', user: 'u', model: 'claude-sonnet-5-6', noThink: true, maxTokens: 800, effort: 'low' });
  assert.deepEqual(seen[0].thinking, { type: 'between_tools' });
  assert.equal(seen[0].fallbacks, undefined);
});

test('Batch 교훈: 5.6 못 쓰는 게 알려졌으면 5.5 로 보냄 · 실패한 건 err 표시', async () => {
  const sent = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', onCost: () => {} });
  l.client = { messages: { batches: {
    create: async ({ requests }) => { sent.push(requests[0].params.model); return { id: 'b1' }; },
    retrieve: async () => ({ processing_status: 'ended' }),
    results: async () => (async function* () { yield { custom_id: 'r1', result: { type: 'errored', error: { type: 'error', error: { type: 'not_found_error', message: 'model' } } } }; })(),
  } } };
  await batchSubmit(l, [{ id: 'r1', system: 's', user: 'u', model: 'claude-sonnet-5-6' }]);
  l.bad56.add('claude-sonnet-5-6');
  await batchSubmit(l, [{ id: 'r2', system: 's', user: 'u', model: 'claude-sonnet-5-6' }]);
  assert.deepEqual(sent, ['claude-sonnet-5-6', 'claude-sonnet-5-5']);
  const out = await batchFetch(l, 'b1');
  assert.equal(out[0].json, null); assert.equal(out[0].err, 'not_found_error');
});

test('Batch 교훈이 실패하면 바로 호출로 다시 씀 (조용히 버리지 않음)', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const calls = [];
  const e = Object.create(Engine.prototype);
  e.ui = { say: () => {} }; e.cfg = {};
  e.llm = { ready: true, onCost: () => {}, batchFetch: async () => [{ id: 'r1', json: null, usd: 0, err: 'not_found_error' }],
    ask: async q => { calls.push(q.who); return { json: { lesson: '교훈 하나', tags: [] } }; } };
  const lessons = []; e.applyReflect = r => lessons.push(r.lesson);
  S.save('reflectQ', [{ batchId: 'b1', at: Date.now(), info: { date: 'd', market: 'KRW-X', outcome: 'win' }, trade: { market: 'KRW-X', pnlPct: 1 } }]);
  await e.pollReflect(Date.now() + 1e9);
  assert.deepEqual(calls, ['INSP']); assert.deepEqual(lessons, ['교훈 하나']); // 📝 v229 교훈 비용은 다인 몫
  assert.equal(S.load('reflectQ', []).length, 0);
});

test('⚙에서 승우 모델을 바꾸면 aceEra 기록 (다른 칸만 바꾸면 그대로)', () => {
  const was = S.load('settings', null);
  try {
    S.remove('aceEra');
    S.save('settings', { ...S.DEFAULT_SETTINGS, agentModels: { ...S.DEFAULT_SETTINGS.agentModels } });
    S.saveSettings({ ...S.settings(), mode: 'dry' });
    assert.equal(S.aceEraAt(), 0, '승우 모델 그대로면 안 남김');
    S.saveSettings({ ...S.settings(), agentModels: { ...S.DEFAULT_SETTINGS.agentModels, ACE: 'claude-opus-5-6' } }); // 🧠 v226.34 기본이 Fable → Opus 로 바꾸는 쪽으로 시험
    const e = S.load('aceEra', null);
    assert.ok(e.at > 0); assert.equal(e.from, 'claude-fable-5-2'); assert.equal(e.to, 'claude-opus-5-6');
  } finally { S.remove('aceEra'); if (was) S.save('settings', was); else S.remove('settings'); }
});

test('새 설치: 기본 설정에 model56V → 처음 저장 뒤에도 옮기기 안 함 (코드 판정 그대로)', () => {
  assert.equal(S.DEFAULT_SETTINGS.model56V, 1);
  const m = new Map([['pt.settings', JSON.stringify({ ...S.DEFAULT_SETTINGS, aceCode: true })]]);
  const ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  S.model56(ls, 1000);
  const w = JSON.parse(m.get('pt.settings'));
  assert.equal(w.aceCode, true); assert.equal(w.model56Say, undefined); assert.equal(m.has('pt.aceEra'), false);
});

test('칩: Sonnet 5.6 만 못 쓰면 승우(Opus 5.6) 칩에 ⚠ 안 붙임', () => {
  const c = { ...S.DEFAULT_SETTINGS, aceHk: 'off', agentModels: { ...S.DEFAULT_SETTINGS.agentModels, ACE: 'claude-opus-5-6' } }; // 🧠 v226.34 기본은 Fable · 이 시험은 Opus 5.6 을 고른 폰 · 👔 v228.46 Haiku 끔
  const chip = ctx => (kitRows(c, ctx).find(x => x[x.length - 1] === 'acemodel') || [])[1];
  assert.match(String(chip({ down56: [] })), /^Opus 5\.6/);
  assert.doesNotMatch(String(chip({ down56: ['claude-sonnet-5-6'] })), /⚠/);
  assert.match(String(chip({ down56: ['claude-opus-5-6'] })), /⚠ Opus 5\.5로 대신/);
});
