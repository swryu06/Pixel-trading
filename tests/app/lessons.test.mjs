import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const J = await import('../../app/js/journal.js');
const S = await import('../../app/js/store.js');
const reset = () => { S.save('lessons', []); S.save('lessonScore', {}); S.save('journal', []); };

test('상황 태그: 숫자로 급등·이격·과열·돌파·하락 추세', () => {
  assert.deepEqual(J.sitTags({ sf: { ret30m: 1.5, vsVwap60mPct: 1, m5: { rsi14: 70 } }, sim: { breakout: { late: false } }, f: { trend1h: 'down' } }), ['surge', 'far_vwap', 'overheat', 'breakout', 'trend_down_1h']);
  assert.deepEqual(J.sitTags({ sf: { ret30m: 0.2 }, sim: { breakout: { late: true } }, f: {} }), ['late_breakout']);
  assert.deepEqual(J.sitTags(null), []);
});

test('교훈 꺼내기: 분위기 태그만 같으면 안 꺼내고, 같은 코인이나 상황 태그가 겹치면 꺼냄', () => {
  reset();
  J.addLesson({ date: 'd', market: 'KRW-AAA', outcome: '손실', text: '분위기만', tags: ['risk_on', 'uptrend'] });
  J.addLesson({ date: 'd', market: 'KRW-BBB', outcome: '손실', text: '급등 추격', tags: ['surge', 'risk_on'] });
  J.addLesson({ date: 'd', market: 'KRW-CCC', outcome: '수익', text: '같은 코인', tags: [] });
  const got = J.recall('KRW-CCC', ['risk_on', 'uptrend', 'surge']).map(l => l.text);
  assert.deepEqual(got.sort(), ['급등 추격', '같은 코인'].sort());
  assert.ok(J.lessons().every(l => l.id));
});

test('직원 메모 "반복 확인"은 같은 결과·상황이 3번 쌓여야 (메모 수만으로 안 붙음)', () => {
  reset();
  for (const t of ['a', 'b', 'c']) J.addLesson({ date: 'd', market: 'KRW-A', outcome: '손실', text: t, agent: 'BLITZ', tags: ['t' + t] });
  assert.ok(J.agentLessons('BLITZ').every(l => l.support === 1));
  for (const t of ['x', 'y']) J.addLesson({ date: 'd', market: 'KRW-A', outcome: '손실', text: t, agent: 'BLITZ', tags: ['surge'] });
  J.addLesson({ date: 'd', market: 'KRW-A', outcome: '손실', text: 'z', agent: 'BLITZ', tags: ['surge', 'risk_on'] });
  assert.equal(J.agentLessons('BLITZ').at(-1).support, 3);
  J.addLesson({ date: 'd', market: 'KRW-A', outcome: '손실', text: '다른 사람', agent: 'WATCH', tags: ['surge'] });
  assert.equal(J.agentLessons('WATCH')[0].support, 1);
});

test('교훈 성적표: 5번 넘게 쓰였는데 평균 마이너스이고 전체 평균보다 나쁘면 은퇴', () => {
  reset();
  J.addLesson({ date: 'd', market: 'KRW-A', outcome: '손실', text: '나쁜 교훈', agent: 'ZEN', tags: [] });
  J.addLesson({ date: 'd', market: 'KRW-A', outcome: '수익', text: '좋은 교훈', agent: 'ZEN', tags: [] });
  const [bad, good] = J.lessons().map(J.lessonKey);
  for (const p of [0.5, 0.4, 0.3, 0.6, 0.2, 0.1]) S.append('journal', { pct: p });
  for (let i = 0; i < 4; i++) { J.scoreLessons([bad], -0.5); J.scoreLessons([good], 0.4); }
  assert.equal(J.agentLessons('ZEN').length, 2);           // 4번: 아직 판단 안 함
  J.scoreLessons([bad, bad], -0.5);                          // 같은 거래에 두 번 들어가도 한 번만 셈
  assert.equal(J.lessonScores()[bad].n, 5);
  assert.equal(J.lessonGrade(J.lessons()[0]).retired, true);
  assert.deepEqual(J.agentLessons('ZEN').map(l => l.text), ['좋은 교훈']);
});

test('시장이 나빠 전부 지는 때는 평균보다 나은 교훈을 은퇴시키지 않음', () => {
  reset();
  J.addLesson({ date: 'd', market: 'KRW-A', outcome: '손실', text: '덜 나쁨', tags: ['surge'] });
  for (let i = 0; i < 10; i++) S.append('journal', { pct: -1 });
  for (let i = 0; i < 6; i++) J.scoreLessons([J.lessonKey(J.lessons()[0])], -0.3);
  assert.equal(J.lessonGrade(J.lessons()[0]).retired, false);
  assert.equal(J.recall('KRW-Z', ['surge']).length, 1);
});
