// 🧯 v228.25 다인 계획 AI 기본 끔 → 코드 계획 (AI 0원)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
test('🧯 다인 AI 계획 기본 끔 · 끄면 llm 안 부르고 성안 코드 계획', () => {
  assert.equal(S.DEFAULT_SETTINGS.dainAi, false);
  const a = readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');
  const i = a.indexOf("ctx.cfg?.dainAi !== true) return fb(") /* 📝 v228.39 앞에 '!hk && ' (Haiku 길만 지나감) */, j = a.indexOf("io.busy('INSP', true);", i), k = a.indexOf('llm.ask', i);
  assert.ok(i > 0 && j > i && k > j, '꺼져 있으면 AI 부르기 전에 코드 계획으로');
});
