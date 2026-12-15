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
