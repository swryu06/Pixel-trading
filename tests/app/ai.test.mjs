// AI 창구: Claude 키가 있어야 일하고, 요청은 그대로 Claude로 갑니다
import test from 'node:test';
import assert from 'node:assert/strict';
import { AI } from '../../app/js/ai.js';

test('키가 없으면 준비 안 됨, 있으면 Claude로 보냄', async () => {
  assert.equal(new AI({}).ready, false);
  await assert.rejects(new AI({}).ask({}), /Claude 키/);
  const ai = new AI({ claudeKey: 'sk-test' });
  assert.equal(ai.ready, true);
  const seen = [];
  ai.claude = { ask: async o => { seen.push(o.tier || 'decide'); return { text: 'c' }; } };
  await ai.ask({ tier: 'collect' }); await ai.ask({ tier: 'debate' }); await ai.ask({});
  assert.deepEqual(seen, ['collect', 'debate', 'decide']);
});

test('직원별 모델: 설정된 직원은 그 모델, 없는 직원(판정·최종)은 기본 모델', async () => {
  const { LLM } = await import('../../app/js/llm.js');
  const used = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-5', agentModels: { NOVA: 'claude-sonnet-5-5', LEVI: 'claude-haiku-5-5', TARO: 'bogus' } });
  l.client = { beta: { messages: { create: async r => { used.push(r.model); return { content: [{ type: 'text', text: '{}' }], usage: {}, stop_reason: 'end_turn' }; } } } };
  for (const o of [{ tier: 'collect', who: 'NOVA' }, { tier: 'collect', who: 'LEVI' }, { tier: 'collect', who: 'TARO' }, { tier: 'debate', who: 'LEVI' }, { who: 'ZEN' }, {}, { who: 'NOVA', model: 'claude-haiku-5-5' }]) await l.ask({ system: 's', user: 'u', ...o });
  assert.deepEqual(used, ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-opus-5-5', 'claude-opus-5-5', 'claude-haiku-5-5']);
});

test('📶 연결 끊김은 쉬었다가 다시 시도, 응답 받은 오류는 바로 실패', async () => {
  const { withNetRetry, isNetErr } = await import('../../app/js/llm.js');
  let n = 0;
  const net = Object.assign(new Error('Connection error.'), { name: 'APIConnectionError' });
  assert.equal(await withNetRetry(async () => { if (n++ < 2) throw net; return 'ok'; }, [1, 1]), 'ok');
  n = 0;
  await assert.rejects(withNetRetry(async () => { n++; throw net; }, [1, 1]), /Connection/); assert.equal(n, 3);
  n = 0;
  await assert.rejects(withNetRetry(async () => { n++; throw Object.assign(new Error('bad'), { status: 400 }); }, [1, 1]), /bad/); assert.equal(n, 1);
  assert.equal(isNetErr(Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' })), true);
});
