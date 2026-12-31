// 🔟 v226.7: AI 직원 5자리 = 🎯 부른 코인 → 코드 점수(best) 순 · 📐 자리 기대(su.ev) 순 뺌 (차트 단타도 차트 단타 아닌 때와 같은 규칙)
//  근거: 1년 백테스트에서 비용 빼면 모든 자리 −0.26~−0.41% (기준 −0.389%) · 회의 1시간 채점 대부분 − · 실거래 없음 → 자리 기대 순은 근거 못 됨
//  자리 점수는 코드 점수 안(SUW × 자리 칸)에 그대로 · 점수·관문·토론 바닥·매수는 안 바뀜
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const A = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const ev = p => p?.su?.ev, mk = arr => arr.map(p => p.market);

test('🔟 ETH 같은 경우: 코드 점수 가장 높은데 자리 기대 낮은 코인이 AI 자리를 얻음 (자리 기대 높고 점수 낮은 코인보다)', () => {
  const eth = { market: 'KRW-ETH', su: { id: 'pb', ev: 0.02 } };
  const hi = Array.from({ length: 5 }, (_, i) => ({ market: `KRW-H${i}`, su: { id: 'bo', ev: 0.6 - i / 20 } }));
  const ps = [...hi, eth];
  const rows = [...hi.map((p, i) => ({ p, best: 2 + i / 10 })), { p: eth, best: 4 }];
  const got = A.aiPicksOf(ps, rows, 1, 5, ev);
  assert.ok(got.includes(eth), 'ETH (best 4 · ev 0.02) 들어감');
  assert.ok(!got.includes(hi[0]), '자리 기대 가장 높은(0.6) 대신 코드 점수 가장 낮은(2) 후보가 빠짐');
  assert.deepEqual(mk(got), ['KRW-H1', 'KRW-H2', 'KRW-H3', 'KRW-H4', 'KRW-ETH'], '원래 순서로 돌려줌');
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 1, 1, ev)), ['KRW-ETH'], '1자리면 코드 점수 1등');
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 1, 5, ev)), mk(A.aiPicksOf(ps, rows, 1, 5)), '차트 단타(5번째 인자)든 아니든 같은 규칙');
});

test('🔟 부른 코인은 여전히 맨 앞 (기준에 닿을 때만) · 못 닿는 후보는 빠짐', () => {
  const ps = Array.from({ length: 7 }, (_, i) => ({ market: `KRW-${i}`, su: { id: 'pb', ev: 0.9 - i / 10 } }));
  ps[6].focus = true;
  const rows = ps.map((p, i) => ({ p, best: 10 - i })); // 부른 코인(6)이 가장 낮음 (4점)
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 4, 5, ev)), ['KRW-0', 'KRW-1', 'KRW-2', 'KRW-3', 'KRW-6'], '부른 코인 먼저 · 나머지 코드 점수 순');
  assert.ok(!A.aiPicksOf(ps, rows, 5, 5, ev).includes(ps[6]), '기준에 못 닿는 부른 코인은 자리 안 뺏음');
  const r2 = ps.map((p, i) => ({ p, best: i === 1 ? 0 : 10 - i }));
  assert.ok(!A.aiPicksOf(ps, r2, 1, 5, ev).includes(ps[1]), '기준에 못 닿으면 자리 기대 높아도 빠짐');
});

test('🔟 코드 점검 없음(rows null): 예전 순서 그대로 (부른 코인 → 🎲 시완 추천 → 원래 순서) · 자리 기대 안 봄', () => {
  const ps = [{ market: 'a', su: { ev: 0.1 } }, { market: 'b', su: { ev: 0.9 } }, { market: 'c', sim: { ri: 1 } }, { market: 'd', focus: true }, { market: 'e', su: { ev: 2 } }];
  assert.deepEqual(mk(A.aiPicksOf(ps, null, null, 3, ev)), ['a', 'c', 'd'], 'd(부른)·c(시완 추천)·a(맨 앞) · 자리 기대 높은 b·e 는 밖');
  assert.deepEqual(mk(A.aiPicksOf(ps, null, null, 3, ev)), mk(A.aiPicksOf(ps, null, null, 3)));
});

test('🔟 연결: runResearch 는 자리 기대를 넘기지 않음 · README', () => {
  const ag = read('app/js/agents.js');
  assert.match(ag, /aiPicksOf\(all, kPreRows, kPreMin, AI_PICKS\);/);
  assert.doesNotMatch(ag, /aiPicksOf\([^)]*su\?\.ev/);
  assert.match(read('app/README.md'), /v226\.7/);
});

test('🔟 rows 있음 + 🎲 시완 추천: 차트 단타 아닌 때와 같은 규칙 (부른 코인 → 코드 점수 → 시완 추천은 동점만) · 기준에 닿을 때만', () => {
  const S = Array.from({ length: 6 }, (_, i) => ({ market: `KRW-S${i}`, su: { id: 'bo', ev: 0.5 } }));
  const R = { market: 'KRW-RI', sim: { ri: 1 } }; // 자리 없음 · 점수 가장 낮음
  const ps = [...S, R];
  const rows = [...S.map((p, i) => ({ p, best: 10 - i })), { p: R, best: 3 }];
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 3, 5, ev)), ['KRW-S0', 'KRW-S1', 'KRW-S2', 'KRW-S3', 'KRW-S4'], '점수 낮은 시완 추천은 코드 점수 순에서 밀림');
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 3, 5, ev)), mk(A.aiPicksOf(ps, rows, 3, 5)), '차트 단타든 아니든 같음');
  assert.ok(!A.aiPicksOf(ps, rows, 4, 5, ev).includes(R), '기준(4)에 못 닿는 시완 추천은 자리 안 뺏음');
  S[5].focus = true;
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 3, 2, ev)), ['KRW-S0', 'KRW-S5'], '부른 코인 먼저 → 코드 점수');
  delete S[5].focus;
  const T = rows.map(r => ({ ...r, best: 5 })); assert.ok(A.aiPicksOf(ps, T, 3, 1).includes(R), '동점이면 시완 추천 먼저');
});

test('🔟 코드 점수 같으면 rows 순서 그대로 (안정 정렬 · 자리 기대 안 봄)', () => {
  const ps = Array.from({ length: 4 }, (_, i) => ({ market: `KRW-T${i}`, su: { id: 'pb', ev: i / 10 } }));
  const rows = [2, 0, 3, 1].map(i => ({ p: ps[i], best: 5 }));
  assert.deepEqual(mk(A.aiPicksOf(ps, rows, 1, 2, ev)), ['KRW-T0', 'KRW-T2'], 'rows 앞 2개(T2·T0) · 원래 순서로 돌려줌');
});
