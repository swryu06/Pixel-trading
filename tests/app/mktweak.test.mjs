// 🌧 v228.194 대표님 프롬프트 수정 3가지: 20~40분 · 시장 전체 약세 코드(다인·승우) · 틀린 숫자 2개↑ 신뢰도 0(승우)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const B = await import('../../app/js/breadth.js');
const A = await import('../../app/js/agents.js');
const MA = await import('../../app/js/mixa.js');
const MR = await import('../../app/js/mixre.js');
const DP = await import('../../app/js/dainpass.js');
const AG = await import('../../app/js/aceaggr.js');
const src = fs.readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');

test('민재·재윤·헌재: 20~40분 (첫 해석 · 다시 정리 둘 다)', () => {
  for (const who of ['TARO', 'DIANA', 'LEVI']) for (const p of [MA.mxPrompt(who, {}), MR.mrPrompt(who, {})]) { const s = p.system ?? p[0]?.system ?? JSON.stringify(p); assert.match(s, /앞으로 20~40분 안에/); assert.doesNotMatch(s, /1시간 안에/); }
});
test('시장 전체 약세: BTC 15분 −0.2%↓ 또는 시장 폭 35% 미만 · 모르면 약세 아님', () => {
  assert.equal(B.marketWeak(-0.2, 60).k, true); assert.equal(B.marketWeak(-0.1, 60).k, false); assert.equal(B.marketWeak(0.3, 34).k, true); assert.equal(B.marketWeak(0.3, 35).k, false);
  assert.equal(B.marketWeak(null, null).k, null); assert.equal(B.marketWeak(null, null).line, ''); assert.equal(B.marketWeak(null, 20).k, true);
  assert.match(B.marketWeak(-0.4, 31).line, /−?-0\.4% · 시장 폭 31%.*해당/); assert.match(B.marketWeak(0.1, 60).line, /아님/);
});
test('숫자와 안 맞는 market_weak 는 코드가 뺌 · 맞으면 그대로 · 다른 코드는 안 건드림', () => {
  B.breadthReset();
  assert.deepEqual(A.mwFix({ risk_codes: ['market_weak', 'downtrend'] }, { btc15: 0.1 }).risk_codes, ['downtrend']);
  assert.deepEqual(A.mwFix({ risk_codes: ['market_weak'] }, {}).risk_codes, []); assert.deepEqual(A.mwFix({ risk_codes: ['market_weak'] }, { btc15: -0.5 }).risk_codes, ['market_weak']);
  assert.equal(A.mwFix(null, {}), null);
  const now = Date.now(), px = k => Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`KRW-A${i}`, 100 * (k && i >= 30 ? 0.99 : k ? 1.01 : 1)]));
  B.pushBreadth(B.pushBreadth([], now - 5 * 60e3, px(0)), now, px(1)); assert.equal(B.breadthNow().pct, 30);
  assert.deepEqual(A.mwFix({ risk_codes: ['market_weak'] }, { btc15: 0.1 }).risk_codes, ['market_weak']); B.breadthReset();
});
test('다인·승우만 고를 수 있음 (리스크 팀 목록 그대로) · 관망 이유로 인정 · 승우만 ❌ 2개 규칙', () => {
  assert.ok(A.RISKS.market_weak && DP.DP_HARD.market_weak && AG.AG_CODES.includes('market_weak'));
  assert.equal((src.match(/enum: TEAM_KEYS/g) || []).length, 2); assert.match(src, /riskVerdictOf\(r\?\.json, TEAM_KEYS\)/);
  assert.ok(!/market_weak/.test(src.match(/const RISK_LIST = .*/)[0])); assert.match(src.match(/const RISK_RULE = .*/)[0], /market_weak=/);
  assert.equal((src.match(/\$\{mwUser\(ctx\)\}/g) || []).length, 4, '다인·도현·승우·승우 대기 결재');
  assert.match(A.NUM_ACE, /2개 이상 ❌\(틀림\)이면 그쪽 주장은 신뢰도 0/); assert.equal((src.match(/NUM_JUDGE \+ NUM_ACE/g) || []).length, 1); assert.doesNotMatch(A.NUM_JUDGE, /신뢰도 0/);
});
