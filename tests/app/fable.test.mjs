// 🧠 승우(최종 결정) → Fable 5.2: 값·캐시 값, 생각 깊이 한 단계 낮춤, 못 쓰면 Opus 로 대신, ⚙ 선택칸
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LLM, PRICES, cacheReadX, costUSD, FABLE_STEP, fableUnavailable, thinkOff } from '../../app/js/llm.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const ok = text => ({ content: [{ type: 'text', text }], usage: { input_tokens: 1000, output_tokens: 100 }, stop_reason: 'end_turn' });
const mk = (create, agentModels = { ACE: 'claude-fable-5-2' }) => {
  const cost = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-5', agentModels, onCost: (usd, tok, who) => cost.push({ usd, who }) });
  l.netWaits = [];
  l.client = { beta: { messages: { create } } };
  return { l, cost };
};

test('Fable 5.2 값: 입력 $8 · 출력 $40 · 캐시 읽기 $0.20', () => {
  assert.deepEqual(PRICES['claude-fable-5-2'], [8, 40]);
  assert.equal(cacheReadX('claude-fable-5-2'), 0.025);
  assert.equal(cacheReadX('claude-opus-5-5'), 0.05);
  assert.equal(cacheReadX('claude-haiku-5-5'), 0.1);
  const usd = costUSD('claude-fable-5-2', { input_tokens: 1e6, output_tokens: 1e6, cache_read_input_tokens: 1e6 });
  assert.ok(Math.abs(usd - (8 + 40 + 0.2)) < 1e-9, String(usd));
  assert.deepEqual(thinkOff('claude-fable-5-2'), {}, 'Fable 은 생각을 끄는 설정을 절대 안 보냄 (400)');
});

test('기본 설정: 🧠 v226.34 승우 Fable 5.2 (v226.17~v226.27 은 Opus 5.6), 나머지 일은 기본 모델 그대로', () => {
  assert.equal(DEFAULT_SETTINGS.agentModels.ACE, 'claude-fable-5-2');
  assert.equal(DEFAULT_SETTINGS.model, 'claude-opus-5-6');
  assert.equal(DEFAULT_SETTINGS.agentModels.ZEN, 'claude-sonnet-5-6');
});

test('승우 요청은 Fable 로, 생각 깊이 한 단계 낮춤 (high→medium) · 대체 모델 설정 유지', async () => {
  const seen = [];
  const { l, cost } = mk(async r => { seen.push(r); return ok('{}'); });
  await l.ask({ system: 's', user: 'u', effort: 'high', who: 'ACE' });
  await l.ask({ system: 's', user: 'u', effort: 'medium', who: 'ACE' });
  await l.ask({ system: 's', user: 'u', effort: 'high', who: 'WATCH' });
  assert.equal(seen[0].model, 'claude-fable-5-2');
  assert.equal(seen[0].output_config.effort, 'medium');
  assert.equal(seen[1].output_config.effort, 'medium', 'medium 은 그대로');
  assert.equal(seen[0].thinking, undefined, '생각 설정을 안 보냄');
  assert.deepEqual(seen[0].betas, ['server-side-fallback-2026-07-01']);
  assert.equal(seen[0].fallbacks, 'default');
  assert.equal(seen[2].model, 'claude-opus-5-5', '다른 직원은 기본 모델');
  assert.equal(seen[2].output_config.effort, 'high', '다른 직원 깊이는 안 바꿈');
  assert.equal(cost[0].who, 'ACE');
  assert.ok(Math.abs(cost[0].usd - (1000 * 8 + 100 * 40) / 1e6) < 1e-12, 'Fable 값으로 계산');
  assert.deepEqual(FABLE_STEP, { max: 'high', xhigh: 'high', high: 'medium' });
});

test('이 키로 Fable 을 못 쓰면(400 데이터 보관 등) 같은 요청을 Opus 로 한 번 더, 이번 실행 동안 Opus', async () => {
  const seen = [];
  const { l } = mk(async r => {
    seen.push({ model: r.model, effort: r.output_config.effort });
    if (r.model === 'claude-fable-5-2') throw Object.assign(new Error('400 {"type":"error","error":{"type":"invalid_request_error","message":"claude-fable-5-2 requires 30-day data retention"}}'), { status: 400 });
    return ok('{"a":1}');
  });
  const r = await l.ask({ system: 's', user: 'u', effort: 'high', who: 'ACE', schema: { type: 'object' } });
  assert.deepEqual(r.json, { a: 1 });
  assert.deepEqual(seen, [{ model: 'claude-fable-5-2', effort: 'medium' }, { model: 'claude-opus-5-6', effort: 'high' }], 'Opus(🧠 v226.17 5.6)로는 원래 깊이');
  assert.ok(l.fableBad, '표시용 기록');
  await l.ask({ system: 's', user: 'u', effort: 'high', who: 'ACE' });
  assert.deepEqual(seen[2], { model: 'claude-opus-5-6', effort: 'high' }, '다음부터는 바로 Opus');
});

test('Fable 과 상관없는 400(충전금 부족 등)은 Opus 로 돌리지 않고 그대로 실패', async () => {
  let n = 0;
  const { l } = mk(async () => { n++; throw Object.assign(new Error('400 Your credit balance is too low to access the Anthropic API'), { status: 400 }); });
  // "access" 가 들어 있어도 충전금 문구는 제외돼야 함
  assert.equal(fableUnavailable({ status: 400, message: 'Your credit balance is too low to access the Anthropic API' }), false);
  await assert.rejects(l.ask({ system: 's', user: 'u', who: 'ACE' }), /credit balance/);
  assert.equal(n, 1);
  assert.equal(l.fableBad, undefined);
  assert.equal(fableUnavailable({ status: 500, message: 'fable overloaded' }), false, '5xx 는 SDK 재시도 몫');
  assert.equal(fableUnavailable({ status: 404, message: 'model: claude-fable-5-2 not found' }), true);
  assert.equal(fableUnavailable({ status: 403, message: 'permission_error: no access to this model' }), true);
});

test('⚙ 화면: 승우 선택칸(Fable·Opus·Sonnet)과 저장 목록에 ACE', () => {
  const html = fs.readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  const m = html.match(/<select name="am-ACE">([\s\S]*?)<\/select>/);
  assert.ok(m, '승우 선택칸');
  assert.deepEqual([...m[1].matchAll(/value="([^"]+)"/g)].map(x => x[1]), ['hk', 'claude-fable-5-2', 'claude-opus-5-6', 'claude-opus-5-5', 'claude-sonnet-5-6', 'claude-sonnet-5-5']); // 👔 v228.68 Haiku 칸 맨 앞 // 🧠 v226.34 Fable 기본 (v226.17 Opus 5.6 기본 · Fable 남김)
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const AM = \['ACE', 'ZEN',/);
  assert.match(main, /fableBad/, '못 쓰면 💸 카드에 알림');
});
