// 화면 이름: AI가 동료를 영어 키로 불러도 한국 이름으로 · 확신도 0~1 → 0~100
import test from 'node:test';
import assert from 'node:assert/strict';
import { koNames, rosterKo, NAMES } from '../../app/js/names.js';
import { pct100 } from '../../app/js/agents.js';

test('영어 키 → 한국 이름 (붙은 조사·괄호도), 다른 영어는 그대로', () => {
  assert.equal(koNames("BEAR 승입니다. BULL의 '시장보다 강하다'는 주장"), "동헌 승입니다. 강혁의 '시장보다 강하다'는 주장");
  assert.equal(koNames('ZEN·ACE·GUARD(리스크)·[SIM]·TAPE'), '다인·승우·리스크팀(리스크)·[시완]·하준');
  assert.equal(koNames('BTC 베타 0.98[T1] BULLISH ACES BUY AVOID'), 'BTC 베타 0.98[T1] BULLISH ACES BUY AVOID');
  assert.equal(koNames(null), null);
  assert.match(rosterKo(), /강혁\(BULL, 강세\)/);
  assert.match(rosterKo(), /승우\(ACE, 최종 승인 \(승인·수정·기각\)\)/); // 👔 v229 승우가 최종 승인 (승인·수정·기각) (예전 준혁 · 대표 · 최종 결정)
  assert.equal(Object.keys(NAMES).length, 22); // 🛡 v228.279 블리츠가드 도윤 · 🎯 v212 유진 // + 민재(코드) 그림자 + 🧑‍💼 실장 수빈 + 🔍 감사관 다인
  assert.doesNotMatch(rosterKo(), /CHIEF|수빈/); // 실장은 회의 동료 명단에 안 들어감 (회의 지시문 그대로)
  assert.doesNotMatch(rosterKo(), /INSP|다인|감사/); // 🔍 다인도 안 들어감 (증명 전 AI 지시문은 예전 그대로)
  assert.equal(koNames('INSP 감사'), '다인 감사'); assert.deepEqual(NAMES.INSP, ['다인', '감사 · 계획 (코드)']);
});

test('확신도: 0.66 → 66, 72 → 72, 범위 밖은 자름', () => {
  assert.equal(Math.round(pct100(0.66)), 66);
  assert.equal(pct100(72), 72);
  assert.equal(pct100(150), 100);
  assert.equal(pct100(-3), 0);
  assert.equal(pct100(1), 1); // 🩹 v226.15 정수 1 은 1% (0~1 소수만 ×100)
});
