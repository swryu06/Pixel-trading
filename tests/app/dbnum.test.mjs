// 📊 v228.22 토론 말풍선에 검산된 숫자 근거 (✅ 만 · 최대 2개)
import test from 'node:test';
import assert from 'node:assert/strict';
import { numSay } from '../../app/js/agents.js';
test('📊 numSay: ✅ 숫자만 최대 2개 · 괄호 설명 뺌 · 없으면 결론 그대로 · 망가져도 결론', () => {
  const s = { conclusion: '거래대금이 붙어 살 만함', claims: [
    { metric: 'valX', op: '>=', thr: 2, ok: 'ok', v: 3.12 },
    { metric: 'r5', op: '>=', thr: 1, ok: 'wrong', v: 0.4 },
    { metric: 'trend', op: '>=', thr: 1, ok: 'ok', v: 1 },
    { metric: 'r15', op: '>=', thr: 1, ok: 'ok', v: 2 },
  ] };
  assert.equal(numSay(s), '거래대금이 붙어 살 만함 (📊 5분 거래대금 3.12배 · 1시간 추세 1)');
  assert.equal(numSay({ conclusion: '약함', claims: [{ metric: 'r5', ok: 'wrong', v: 1 }] }), '약함');
  assert.equal(numSay({ conclusion: 'x', claims: null }), 'x');
  assert.equal(numSay({ conclusion: 'y', claims: [{ metric: 'r5', ok: 'ok', v: 1.5, and: { metric: 'valX' }, v2: 2 }] }), 'y (📊 5분 등락 1.5% · 5분 거래대금 2배)');
});

// ⏳ v228.22 대기 카드: 끝난 대기는 안 보임 · 반등 확인 중 표시
import { waitWhenKo } from '../../app/js/chart.js';
import { readFileSync } from 'node:fs';
test('⏳ 대기 카드: 시간 안 · 반등 확인 중 · 끝난 대기는 카드에서 뺌 (liveWaits)', () => {
  const t0 = Date.parse('2026-12-26T00:14:00Z'); // 09:14 KST
  assert.equal(waitWhenKo({ expiresAt: t0 }, t0 - 60e3), '09:14까지');
  assert.equal(waitWhenKo({ expiresAt: t0, touch: { at: t0 - 2 * 60e3 } }, t0 + 60e3), '🪃 반등 확인 중 · 09:22까지');
  assert.equal(waitWhenKo({ expiresAt: t0, end: t0 + 5 * 60e3 }, t0 + 60e3), '🪃 반등 확인 중 · 09:19까지');
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const ws = liveWaits\(st\.waits, \{ held: \(st\.positions \|\| \[\]\)\.filter\(p => !isCodeLot\(p\)\) \}\);/); // 🤝 v228.126 코드 몫만 있는 코인의 대기는 보임
  assert.match(main, /판단 · \$\{waitWhen\(w\)\}<\/span>/);
});
