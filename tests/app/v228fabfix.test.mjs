// 🔧 v228.5 고침: 깊이 칸(system 메시지)을 못 받는 모델(예: Opus 5.6)이 "role 'system' is not supported" 로 거절해도
//  5.6 못 씀(→ 5.5 로 내림 · 경고)으로 보지 않고 깊이 칸만 빼고 다시 · 승우 전후 값(예전 Opus 결재 vs Fable 깊이별)을 화면에 보임
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
globalThis.fetch = async () => ({ ok: false, status: 404, headers: { get: () => null }, json: async () => ({}), text: async () => '' });
const L = await import('../../app/js/llm.js');
const F = await import('../../app/js/fabtier.js');
const S = await import('../../app/js/store.js');
const read = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const SYS_ERR = "role 'system' is not supported on this model";
const err = (status, message) => Object.assign(new Error(message), { status });
const mk = ACE => {
  const store = {}, st = k => ({ load: () => store[k] || {}, save: m => { store[k] = m; } });
  const l = new L.LLM({ apiKey: '', model: 'claude-opus-5-6', agentModels: { ACE }, seenStore: st('seen'), gapStore: st('gaps') });
  const sent = [];
  l.client = { beta: { messages: { create: async b => {
    const sys = b.messages.some(m => m.role === 'system');
    sent.push([b.model, sys, b.output_config.effort]);
    if (b.model === 'claude-fable-5-2') throw err(400, 'claude-fable-5-2 is not available for this organization (zero data retention)');
    if (sys && b.model === 'claude-opus-5-6') throw err(400, SYS_ERR);
    return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: '{"decision":"HOLD"}' }], usage: { input_tokens: 10, output_tokens: 10 } };
  } } } };
  l.netWaits = [];
  return { l, sent };
};
const ask = (l, cs) => F.ftAsk(l, { system: 'sys', user: 'u', schema: { type: 'object' }, effort: 'high', who: 'ACE', aceCache: true }, F.ftPick({ cs }));

test("paramsRejected: role 'system' 거절은 깊이 칸 탓 (effortMsg)", () => {
  assert.deepEqual(L.paramsRejected(err(400, SYS_ERR)), ['effortMsg']);
  assert.deepEqual(L.paramsRejected(err(400, 'messages.2: system role is not supported for this model')), ['effortMsg']);
  assert.deepEqual(L.paramsRejected(err(400, 'model not found')), [], '상관없는 400 은 그대로');
});

test('승우 Opus 5.6 + 깊이 칸 거절 → 깊이 칸만 빼고 5.6 그대로 · 5.6 못 씀 표시 없음', async () => {
  const { l, sent } = mk('claude-opus-5-6');
  const r = await ask(l, 1.2);
  assert.equal(r.model, 'claude-opus-5-6');
  assert.deepEqual(sent, [['claude-opus-5-6', true, 'high'], ['claude-opus-5-6', false, 'low']], '두 번째는 깊이를 맨 위 effort 로');
  assert.equal(l.modelFor('ZEN', undefined, 'claude-opus-5-6'), 'claude-opus-5-6', '다른 Opus 5.6 직원은 5.5 로 안 내려감');
  assert.ok(l.dropped('claude-opus-5-6').has('effortMsg'), '이번 실행 동안 그 모델엔 깊이 칸 안 보냄');
  await ask(l, 2.7);
  assert.deepEqual(sent.at(-1), ['claude-opus-5-6', false, 'high'], '다음 요청은 바로 맨 위 effort (깊이 그대로)');
});

test('승우 Fable 못 씀(fableBad) → Opus 5.6 대신 · 깊이 칸 거절돼도 5.5 로 안 내려감', async () => {
  const { l, sent } = mk('claude-fable-5-2');
  const r = await ask(l, 2);
  assert.equal(r.model, 'claude-opus-5-6');
  assert.ok(l.fableBad);
  assert.deepEqual(sent.map(x => x[0]), ['claude-fable-5-2', 'claude-opus-5-6', 'claude-opus-5-6']);
  assert.deepEqual(sent.at(-1), ['claude-opus-5-6', false, 'medium']);
  assert.equal(l.modelFor('ZEN', undefined, 'claude-opus-5-6'), 'claude-opus-5-6');
});

test('진짜 5.6 못 씀(404)은 예전처럼 5.5 로', async () => {
  const store = {}, st = k => ({ load: () => store[k] || {}, save: m => { store[k] = m; } });
  const l = new L.LLM({ apiKey: '', model: 'claude-opus-5-6', agentModels: { ACE: 'claude-opus-5-6' }, seenStore: st('seen'), gapStore: st('gaps') });
  const sent = [];
  l.client = { beta: { messages: { create: async b => { sent.push(b.model); if (b.model === 'claude-opus-5-6') throw err(404, 'model: claude-opus-5-6 not found'); return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: '{}' }], usage: { input_tokens: 1, output_tokens: 1 } }; } } } };
  l.netWaits = [];
  const r = await ask(l, 2);
  assert.equal(r.model, 'claude-opus-5-5');
  assert.deepEqual(sent, ['claude-opus-5-6', 'claude-opus-5-5']);
});

test('💸 승우 전후 값: 예전 Opus 결재 ≈ 70원 vs Fable 깊이별 · Opus 5.6 은 반값 · 옮김 알림·⚙·장치 글에 보임', () => {
  assert.deepEqual(F.FT_KRW_OPUS, { low: 45, medium: 70, high: 115, old: 70 });
  for (const k of ['low', 'medium', 'high']) assert.ok(Math.abs(F.FT_KRW_OPUS[k] * 2 - F.FT_KRW[k]) <= 5, k); // Opus 5.6 $4/$20 = Fable $8/$40 의 절반
  assert.equal(F.FT_KRW_OPUS.old, F.FT_KRW_OPUS.medium, '예전 Opus high ≈ Fable 보통 만큼 생각 → Opus 값으로는 보통 칸');
  assert.match(F.ftCostCompare(), /예전 Opus 결재 1번 ≈ 70원 → Fable 얕게 90 · 보통 140 · 깊게 230원 \(Opus 5\.6 으로 두면 같은 점수별 깊이로 45 · 70 · 115원/);
  assert.match(F.ftRule({ v: 1, days: {} }), /예전 Opus 결재 1번 ≈ 70원/);
  assert.match(S.FAB226.say, /예전 Opus 결재 1번 ≈ 70원 → Fable 얕게 90 · 보통 140 · 깊게 230원 \(보통이 약 2배\) · 값을 낮추려면 ⚙ 승우를 Opus 5\.6 으로 \(같은 점수별 깊이 · 45 · 70 · 115원\)/);
  const m = read('app/index.html').match(/<select name="am-ACE">([\s\S]*?)<\/select>/);
  assert.match(m[1], /<option value="claude-opus-5-6">Opus 5\.6 \(같은 점수별 깊이 · Fable 의 약 절반 값: 얕게 약 45원 · 보통 약 70원 · 깊게 약 115원 · 예전 결재 약 70원\)<\/option>/);
  assert.equal([...m[1].matchAll(/value="([^"]+)"/g)][0][1], 'hk', '👔 v228.68 기본은 Haiku'); assert.ok([...m[1].matchAll(/value="([^"]+)"/g)].some(x => x[1] === 'claude-fable-5-2'), 'Fable 은 남음');
});
