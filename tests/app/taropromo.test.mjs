// 📈 민재 코드 승격: 같은 회의 짝 비교(AI 민재 vs 민재 코드) · 2시간 칸 t · 앞뒤 절반 · 승격/되돌리기 · 점수판 차트 칸 · 3번에 1번 AI 비교 · 오염 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { taroPairs, taroEvidence, taroDecide, taroPromoNow, taroCtx, shadowTurn, taroCard, taroMap, taroScale, taroShift, taroWeights, PROMO, PROMO_KEY, TARO_RULE } from '../../app/js/taropromo.js';
import { learnRows, rankSkill, calibFit, teamWeights, agreeOf, ALL, AG, FX, CALIB } from '../../app/js/scorelearn.js';
import { agentStats } from '../../app/js/journal.js';
import { save, load, DEFAULT_SETTINGS } from '../../app/js/store.js';
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
import { runResearch } from '../../app/js/agents.js';

const SCALP_CFG = { ...DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, wgtKeep: 'off', stfPlan: 'off', style: 'scalp' };
// 가짜 짝 기록: 회의마다 후보 3개 · y(xr) = 0.3 × 실제 신호 + 잡음 · AI·코드 점수는 신호를 q 만큼 봄 (flip: 뒤 절반은 코드가 거꾸로)
//  다른 직원 점수·후보 품질(Q)은 따로 뽑은 잡음 (🚦 기준 지키기가 보는 점수판 합계용 · AI·코드·결과 숫자는 그대로) · codeAdd: 코드 점수 수준을 통째로 올림
const rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
function world({ meets = 60, gapMin = 40, seed = 1, aiQ = 0, codeQ = 0.85, codeX = 1, codeAdd = 0, flip = false, start = Date.parse('2026-11-01T00:00:00Z'), noTC = false }) {
  const U = rng(seed), V = rng(seed + 2000);
  const nm = R => () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(2 * Math.PI * R()), N = nm(U), M = nm(V), half = x => Math.round(Math.max(-2, Math.min(2, x)) * 2) / 2;
  const out = [];
  for (let m = 0; m < meets; m++) {
    const at = new Date(start + m * gapMin * 60e3).toISOString(), mkt = N() * 0.5, q = flip && m >= meets / 2 ? -codeQ : codeQ;
    for (let j = 0; j < 3; j++) {
      const sig = N(), a = half(1.5 * (aiQ * sig + (1 - Math.abs(aiQ)) * N())), c = Math.min(2, half(1.5 * (q * sig + (1 - Math.abs(q)) * N())) * codeX + codeAdd);
      const rest = { DIANA: half(M()), NOVA: half(M()), LEVI: half(0.5 * M()), VIBE: half(0.7 * M()), TAPE: half(M()), Q: +(2 * V()).toFixed(2) };
      out.push({ src: 'TEAM', at, market: 'KRW-' + j, total: 1, need: 1, parts: { TARO: a, ...(noTC ? {} : { TC: c }), ...rest }, xr: +(mkt + 0.3 * sig + 0.4 * N()).toFixed(3) });
    }
  }
  return out;
}
const T0 = Date.parse('2026-11-01T00:00:00Z');

test('📈 짝 만들기: 같은 회의 후보 2개 이상 · AI 점수(parts.TARO)와 코드 점수(TC, 예전 줄은 민재(코드) 예측 줄) 둘 다 · AI 안 부른 회의·재회의·채점 전은 뺌', () => {
  const row = (at, m, parts, xr = 0.1) => ({ src: 'TEAM', at, market: m, total: 1, need: 1, parts, xr });
  const list = [
    row('A', 'KRW-1', { TARO: 1, TC: 0.5 }, 0.3), row('A', 'KRW-2', { TARO: -1, TC: -0.5 }, -0.2), row('A', 'KRW-3', { TARO: 0, TC: 0 }, 0),
    row('B', 'KRW-1', { TARO: 2 }, 0.5), row('B', 'KRW-2', { TARO: 0 }, 0.1), row('B', 'KRW-3', { TARO: -2 }, -0.4), // 예전 줄: TC 없음 → 민재(코드) 예측 줄로
    { src: 'TARO_CODE', at: 'B', market: 'KRW-1', score: 1.5 }, { src: 'TARO_CODE', at: 'B', market: 'KRW-3', score: -1 }, // KRW-2 는 코드 줄 없음 → 빠짐
    row('C', 'KRW-1', { TC: 1, DIANA: 1 }), row('C', 'KRW-2', { TC: -1, DIANA: 0 }), // 승격 중 AI 안 부른 회의 (TARO 없음)
    row('D', 'KRW-1', { TARO: 2, TC: 2 }), // 재회의 (후보 1개)
    row('E', 'KRW-1', { TARO: 1, TC: 1 }, null), row('E', 'KRW-2', { TARO: 0, TC: 0 }, null), // 아직 채점 전
    row('F', 'KRW-1', { TARO: 1, TC: 1 }), row('F', 'KRW-2', { DIANA: 2, TC: -1 }), // 한 명만 짝 → 회의 안 됨
    { src: 'TARO', at: 'A', market: 'KRW-1', score: 1 }, // AI 예측 줄은 짝에 안 씀 (점수판 기록이 기준)
  ];
  const P = taroPairs(list);
  assert.deepEqual(P.map(g => g.at), ['A', 'B']);
  assert.deepEqual(P[0].rows.map(r => [r.a, r.c, r.y]), [[1, 0.5, 0.3], [-1, -0.5, -0.2], [0, 0, 0]]);
  assert.deepEqual(P[1].rows.map(r => [r.m, r.a, r.c]), [['KRW-1', 2, 1.5], ['KRW-3', -2, -1]], '예전 줄은 회의 시각+코인으로 민재(코드) 줄에 붙임');
  assert.equal(taroEvidence(list).n, 2);
});

test('📈 회의 안 표준 점수: 늘 ±2 를 주는 쪽이 크기로 이기지 못함 (점수 ×4 는 같은 실력)', () => {
  const base = world({ meets: 60, aiQ: 0.6, codeQ: 0.6, seed: 3 });
  const loud = base.map(p => ({ ...p, parts: { ...p.parts, TC: p.parts.TARO * 4 } })); // 코드 = AI 순서 그대로 ×4
  const ev = taroEvidence(loud);
  assert.ok(ev.meets.every(x => Math.abs(x.d) < 1e-9), JSON.stringify(ev.meets.slice(0, 3)));
  assert.equal(ev.sd.code, +(ev.sd.ai * 4).toFixed(3));
  assert.ok(Math.abs(ev.mean) < 1e-9 && ev.ic.ai === ev.ic.code, JSON.stringify([ev.mean, ev.ic]));
  assert.equal(taroDecide(ev).on, false, '같은 실력이면 승격 안 함');
  // 늘 ±2 로 크게 말하지만 덜 맞히는 코드 vs 작게 말하지만 잘 맞히는 AI → 코드가 짐
  const big = world({ meets: 60, aiQ: 0.85, codeQ: 0.2, codeX: 1, seed: 4 }).map(p => ({ ...p, parts: { ...p.parts, TARO: p.parts.TARO / 4, TC: Math.sign(p.parts.TC) * 2 } }));
  const eb = taroEvidence(big);
  assert.ok(eb.mean < 0, String(eb.mean)); assert.equal(taroDecide(eb).on, false);
});

test('📈 2시간 칸 묶음 · t · 앞뒤 절반 · 최소 건수(짝 회의 60 · 칸 20)', () => {
  const ok = taroEvidence(world({ meets: 60, gapMin: 40, seed: 7 }));
  assert.equal(ok.n, 60); assert.equal(ok.blocks, 20, '40분 간격 60회의 = 2시간 칸 20개');
  assert.ok(ok.mean > 0 && ok.t >= PROMO.t && ok.h1 > 0 && ok.h2 > 0, JSON.stringify(ok));
  const st = taroDecide(ok, null, 123);
  assert.equal(st.on, true, st.why); assert.equal(st.since, 123); assert.match(st.why, /코드가 더 잘 고름/);
  // 칸 묶음: 같은 2시간 칸 회의는 평균 하나 (회의 수 ≠ 칸 수)
  const dense = taroEvidence(world({ meets: 60, gapMin: 20, seed: 7 }));
  assert.equal(dense.n, 60); assert.equal(dense.blocks, 10);
  const bins = new Set(dense.meets.map(x => Math.floor(Date.parse(x.at) / (PROMO.blockH * 3600e3))));
  assert.equal(bins.size, dense.blocks);
  const sd = taroDecide(dense); assert.equal(sd.on, false); assert.match(sd.why, /2시간 칸 10\/20개/);
  // 59회의는 아직
  const few = taroDecide(taroEvidence(world({ meets: 59, gapMin: 40, seed: 7 })));
  assert.equal(few.on, false); assert.match(few.why, /짝 회의 59\/60번/);
  // 앞 절반은 코드가 낫고 뒤 절반은 거꾸로 → 뒤 절반 − → 승격 안 함
  const fl = taroEvidence(world({ meets: 80, gapMin: 40, seed: 7, flip: true }));
  assert.ok(fl.h1 > 0 && fl.h2 < 0, JSON.stringify(fl));
  assert.equal(taroDecide(fl).on, false);
  // 코드가 AI보다 못하면 (AI가 신호를 봄)
  const worse = taroDecide(taroEvidence(world({ meets: 60, gapMin: 40, aiQ: 0.85, codeQ: 0, seed: 7 })));
  assert.equal(worse.on, false); assert.match(worse.why, /코드가 AI보다 낫지 않음/);
});

test('📈 승격 뒤 되돌리기는 확실할 때만: 전체 평균 ≤ 0 · 또는 승격 뒤 칸 10개↑에서 t ≤ −1', () => {
  const prev = { on: true, since: 5 };
  const ev = (o = {}) => ({ n: 100, blocks: 30, mean: 0.02, t: 0.6, h1: -0.1, h2: 0.1, ...o });
  const keep = taroDecide(ev(), prev, 99);
  assert.equal(keep.on, true, 't < 2 · 절반 − 여도 평균 + 면 유지'); assert.equal(keep.since, 5);
  const off = taroDecide(ev({ mean: -0.001, t: -0.1 }), prev, 99);
  assert.equal(off.on, false); assert.equal(off.since, 99); assert.match(off.why, /AI 점수로 되돌림/);
  assert.equal(taroDecide(ev({ mean: 0 }), prev, 99).on, false, '평균 0 이면 되돌림');
  assert.equal(taroDecide(ev({ mean: null, n: 0, blocks: 0, t: null }), prev, 99).on, false, '짝 자료가 없어지면 AI');
  assert.equal(taroDecide(ev({ post: { n: 40, blocks: 12, mean: -0.03, t: -1.2 } }), prev, 99).on, false, '승격 뒤 칸 12개 t −1.2');
  assert.equal(taroDecide(ev({ post: { n: 20, blocks: 8, mean: -0.03, t: -1.5 } }), prev, 99).on, true, '승격 뒤 칸이 적으면 전체로만');
  assert.equal(taroDecide(ev({ post: { n: 40, blocks: 12, mean: -0.01, t: -0.9 } }), prev, 99).on, true);
  // since 뒤 회의만 post 로
  const list = [...world({ meets: 60, seed: 7 }), ...world({ meets: 30, seed: 8, start: T0 + 60 * 40 * 60e3, flip: false, codeQ: -0.85 })];
  const e2 = taroEvidence(list, T0 + 60 * 40 * 60e3);
  assert.equal(e2.post.n, 30); assert.equal(e2.post.blocks, 10); assert.ok(e2.post.t <= -1, JSON.stringify(e2.post));
  assert.ok(e2.mean > 0, '전체는 아직 +');
  assert.equal(taroDecide(e2, { on: true, since: T0 + 60 * 40 * 60e3 }, 1).on, false, '승격 뒤 코드가 거꾸로면 전체가 + 여도 되돌림');
});

test('📈 되돌린 뒤 다시 승격은 되돌린 뒤 짝 회의만으로 처음처럼 증명 (나빴던 승격 뒤 구간이 옛 좋은 자료에 묻혀 바로 다시 승격되지 않음)', () => {
  const prevKey = load(PROMO_KEY, null);
  try {
    const since = T0 + 60 * 40 * 60e3, end = since + 30 * 40 * 60e3;
    const list = [...world({ meets: 60, seed: 7 }), ...world({ meets: 30, seed: 8, start: since, codeQ: -0.85 })]; // 승격 뒤 30회의 코드가 거꾸로
    save(PROMO_KEY, { on: true, since });
    const d1 = taroPromoNow(SCALP_CFG, list, end);
    assert.equal(d1.on, false); assert.equal(d1.changed, true); assert.match(d1.why, /승격 뒤 코드가 더 못함/);
    assert.equal(load(PROMO_KEY, null).since, end, '되돌린 시각 저장');
    const d2 = taroPromoNow(SCALP_CFG, list, end + 60e3); // 1분 뒤 같은 자료 (예전엔 전체 시험만 봐서 바로 다시 승격)
    assert.equal(d2.on, false, d2.why); assert.equal(d2.changed, false); assert.match(d2.why, /되돌린 뒤 자료로 다시 증명 중: 짝 회의 0\/60번/);
    const more = [...list, ...world({ meets: 12, seed: 9, start: end + 120e3 })]; // 조금 더 쌓임: 전체 시험은 통과해도 (아래 확인)
    const d3 = taroPromoNow(SCALP_CFG, more, end + 13 * 40 * 60e3);
    assert.ok(d3.ev.n >= PROMO.minN && d3.ev.blocks >= PROMO.minM && d3.ev.t >= PROMO.t && d3.ev.h1 > 0 && d3.ev.h2 > 0, '전체 자료로는 통과: ' + JSON.stringify([d3.ev.n, d3.ev.t, d3.ev.h1, d3.ev.h2]));
    assert.equal(d3.on, false, d3.why); assert.match(d3.why, /짝 회의 12\/60번/);
    assert.match(taroCard(d3, SCALP_CFG), /AI 사용 \(\d\d-\d\d \d\d:\d\d 되돌림\)/);
    assert.match(taroCard(d3, SCALP_CFG), /되돌린 뒤 12번/);
    const fresh = [...list, ...world({ meets: 60, seed: 7, start: end + 120e3 })]; // 되돌린 뒤 자료만으로 다시 증명
    const d4 = taroPromoNow(SCALP_CFG, fresh, end + 61 * 40 * 60e3);
    assert.equal(d4.on, true, d4.why); assert.match(d4.why, /되돌린 뒤 짝 회의 60번/);
    assert.equal(taroDecide({ n: 0, blocks: 0, mean: null, t: null }, { on: false, since: 5 }).since, 5, '기다리는 동안 되돌린 시각 유지');
  } finally { save(PROMO_KEY, prevKey); }
});

test('📈 점수판 크기 맞춤: 코드 점수가 늘 +1 높아도(짝 증거는 같음) 점수판 차트 칸 평균은 AI 와 같음 · 순서 그대로', () => {
  const up = world({ meets: 80, seed: 7, codeAdd: 1 }), rows = taroPairs(up).flatMap(g => g.rows), ev = taroEvidence(up);
  const avg = a => a.reduce((t, x) => t + x, 0) / a.length;
  assert.ok(avg(rows.map(r => r.c)) - avg(rows.map(r => r.a)) > 0.7, '코드 원래 점수는 AI 보다 +0.7 넘게 높음');
  assert.equal(taroDecide(ev).on, true, '짝 증거는 수준을 못 봄 → 승격');
  assert.ok(Math.abs(avg(rows.map(r => taroScale(ev.map, r.c))) - avg(rows.map(r => r.a))) < 0.01, '맞춘 값 평균 = AI 평균');
  assert.ok(ev.map.every(([x, y], i) => !i || (x > ev.map[i - 1][0] && y >= ev.map[i - 1][1])), '순서 그대로 (작아지지 않음)');
  assert.ok(taroShift(rows, null) > PROMO.share, '원래 코드 점수 그대로면 기준 넘는 비율이 크게 바뀜');
  assert.ok(ev.shift <= PROMO.share, '맞춘 값이면 기준 그대로: ' + ev.shift);
  // 표 쓰기: 칸 사이는 직선 · 끝 밖은 끝 값 · 표 없으면 원래 점수 · 숫자 아니면 0
  const tab = [[-1, -2], [0, -0.5], [2, 1]];
  assert.deepEqual([-2, -1, -0.5, 0, 1, 2, 3].map(c => taroScale(tab, c)), [-2, -2, -1.25, -0.5, 0.25, 1, 1]);
  assert.equal(taroScale(null, 1.5), 1.5); assert.equal(taroScale(tab, 'x'), 0); assert.equal(taroScale(tab, null), 0);
  assert.deepEqual(taroMap([{ a: -1, c: 0 }, { a: 1, c: 2 }, { a: 2, c: 2 }]), [[0, -1], [2, 1.5]]);
  assert.equal(taroMap([]), null);
});

test('📈 🚦 기준 지키기: 기준(1·1.5·2·⭐) 넘는 비율이 5%p 넘게 바뀌면 승격 안 함 · 승격 중엔 10%p 넘어야 되돌림 (우연은 z 로 거름)', () => {
  const ok = { n: 80, blocks: 25, mean: 0.2, t: 3, h1: 0.2, h2: 0.2 };
  assert.equal(taroDecide({ ...ok, shift: PROMO.share }).on, true);
  const b = taroDecide({ ...ok, shift: PROMO.share + 1 });
  assert.equal(b.on, false); assert.match(b.why, /기준 넘는 후보 비율이 6%p 바뀜 \(5%p까지\)/);
  assert.equal(taroDecide({ ...ok, shift: 8 }, { on: true, since: 1 }).on, true, '승격 중엔 5%p 조금 넘어도 유지');
  const off = taroDecide({ ...ok, shift: PROMO.shareOff + 1 }, { on: true, since: 1 }, 9);
  assert.equal(off.on, false); assert.match(off.why, /기준 넘는 후보 비율이 11%p 바뀜/);
  assert.equal(PROMO.share, CALIB.shareMax);
  // 직접 계산: 다른 직원 0 · 무게 1 · 기준 1 → 코드가 늘 +1 이면 20줄 중 10줄이 새로 넘음 (50%p, z 3.2)
  const rows = [...Array(20)].map((_, i) => ({ a: i % 2 ? 1 : 0, c: 1, p: {} }));
  assert.equal(taroShift(rows, null), 50);
  assert.equal(taroShift(rows.slice(0, 4), null), 0, '한쪽만 넘는 줄이 적으면(우연) 0');
  // 무게: 다른 직원 점수 × 무게 + Q × 0.5(Q 무게) + 차트 × 민재(코드) 무게 (승격 때 쓸 무게 W 그대로)
  const rs = (c, p) => [...Array(16)].map(() => ({ a: 0, c, p }));
  assert.equal(taroShift(rs(0.25, {}), null), 0); assert.equal(taroShift(rs(0.25, {}), null, { TARO_CODE: { n: 10, w: 4 } }), 100, '차트 무게 4 → 0 vs 1 (기준 1)');
  assert.equal(taroShift(rs(0.25, {}), null, { TARO_CODE: { n: 3, w: 4 } }), 0, '8건 전 무게는 1');
  assert.equal(taroShift(rs(0.5, { Q: 1 }), null), 100, 'Q × 0.5: 0.5 vs 1'); assert.equal(taroShift(rs(0.5, { Q: 1 }), null, { Q: { w: 0 } }), 0);
  assert.equal(taroShift(rs(0.5, { DIANA: 1 }), null), 100, '재윤 1: 1 vs 1.5'); assert.equal(taroShift(rs(0.5, { DIANA: 1 }), null, { DIANA: { n: 10, w: 0 } }), 0);
  assert.equal(taroShift([...Array(16)].map(() => ({ a: 1, c: 1, p: { DIANA: 2 } })), null), 0, '같은 점수면 0');
});

test('📈 승격 무게: 차트 칸 = 🎓 관문 없는 보통 직원 (AI 민재 정지·축소 몫을 받은 다른 직원 + 차트 무게가 겹치지 않음) · 📐 학습 공식 쉼', () => {
  const ag = Object.fromEntries([...AG, 'TARO_CODE'].map(k => [k, { n: 20, w: 1 }]));
  const R = (taro, nova = 'ok') => Object.fromEntries(AG.map(k => [k, { ic: 0.1, n: 300, s: 0.06, status: k === 'TARO' ? taro : k === 'NOVA' ? nova : 'ok' }]));
  const others = ['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'], sum = w => +others.reduce((t, k) => t + (w[k]?.n >= 8 ? w[k].w : 1), 0).toFixed(2);
  for (const [st, boosted] of [['mute', 6], ['low', 5.5]]) {
    const base = teamWeights(SCALP_CFG, ag, { apply: false }, R(st));
    assert.equal(sum(base), boosted, `AI 민재 ${st}: 다른 직원이 몫을 나눠 받음`);
    const pw = taroWeights(SCALP_CFG, ag, R(st));
    assert.equal(pw.TARO_CODE.w, 1); assert.equal(sum(pw), 5);
    assert.equal(+(sum(pw) + pw.TARO_CODE.w).toFixed(2), 6, `승격 중 직원 무게 합 6 (예전 ${boosted + 1})`);
    assert.deepEqual(pw.TARO.rank, R(st).TARO, '비교 회의 AI 민재 지시문용 순위 실력은 그대로');
  }
  // 다른 직원이 정지되면 그 몫은 차트 칸 포함 나머지에 평소처럼
  const pn = taroWeights(SCALP_CFG, ag, R('mute', 'mute'));
  assert.equal(pn.NOVA.w, 0); assert.equal(pn.TARO_CODE.w, 1.2); assert.equal(+(sum(pn) + pn.TARO_CODE.w).toFixed(2), 6);
  // 차트 칸 무게 = 민재(코드) 성적표 (8건 전엔 1)
  assert.equal(taroWeights(SCALP_CFG, { ...ag, TARO_CODE: { n: 20, w: 0.7 } }, R('ok')).TARO_CODE.w, 0.7);
  const few = taroWeights(SCALP_CFG, { ...ag, TARO_CODE: { n: 3, w: 1.4 } }, R('ok')).TARO_CODE; assert.ok(!(few.n >= 8), '8건 전 → 점수판 W() 가 1');
  assert.equal(taroWeights(SCALP_CFG, { DIANA: { n: 20, w: 1 } }, R('ok')).TARO_CODE.w, 1, '민재(코드) 성적표가 없어도 1');
  // 📐 학습 공식이 통과해 있어도 승격 무게엔 학습 무게·이미 오른 정도 보정이 없음
  const L = { apply: true, mix: 0.5, learned: Object.fromEntries([...ALL].map(k => [k, 0.5])), mu: {} };
  const lw = teamWeights(SCALP_CFG, ag, L, R('ok'));
  assert.ok(lw.DIANA.learned != null && FX.some(k => lw[k]), '학습 공식 무게 (비교용)');
  const pw = taroWeights(SCALP_CFG, ag, R('ok'));
  assert.ok(Object.values(pw).every(v => v?.learned == null) && !FX.some(k => pw[k]));
});

test('📈 점수판: 크기 표(map)가 있으면 차트 칸 = 맞춘 값 × 민재(코드) 무게 · TC 는 원래 점수 · TB 는 쓴 값 · 말풍선·노트에 둘 다', async () => {
  const map = [[-1.5, -1], [2, 0.5]], o = io();
  const r = await runResearch(fakeLLM(), mctx({ taroUse: { code: true, every: 3, map, turn: () => false } }), o);
  assert.equal(by(r, 'KRW-AAA').total, 0.3); // 코드 +2 → 0.5 × 0.6
  assert.equal(by(r, 'KRW-BBB').total, -0.6); // 코드 −1.5 → −1 × 0.6
  assert.equal(by(r, 'KRW-AAA').parts.TC, 2); assert.equal(by(r, 'KRW-AAA').parts.TB, 0.5); assert.equal(by(r, 'KRW-BBB').parts.TB, -1);
  assert.equal(r.analysts.tc.items.find(i => i.market === 'KRW-AAA').score, 2, '민재(코드) 예측 기록은 원래 점수');
  assert.ok(o.said.some(([a, t]) => a === 'TARO' && /에이 \+2점\(점수판 \+0\.5\)/.test(t)), JSON.stringify(o.said));
  const tn = o.notes.filter(([a]) => a === 'TARO').at(-1)[1];
  assert.ok(tn.sections.some(s => /점수판에 넣은 값/.test(s.h) && s.items.some(i => /에이 코드 \+2 → 점수판 \+0\.5점/.test(i.t))));
});

test('📈 🤝 의견 일치도: 승격 중 회의는 차트 표 = 점수판에 쓴 값(TB) · 비교용 AI 점수(TARO)는 안 셈', async () => {
  const p = { DIANA: 1, NOVA: 1, LEVI: 1, VIBE: 1, TAPE: 1 };
  assert.equal(agreeOf({ ...p, TARO: -1.5 }), 83, '승격 전: AI 민재가 한 표');
  assert.equal(agreeOf({ ...p, TARO: -1.5, TB: 2 }), 100, '비교 회의: AI 점수 대신 점수판에 쓴 코드');
  assert.equal(agreeOf({ ...p, TB: -1 }), 83, 'AI 안 부른 회의도 차트 표 있음 (6표)');
  assert.equal(agreeOf({ DIANA: 1, NOVA: 1, TARO: 2, TB: 0 }), null, 'TB 0 이면 차트 표 없음 (AI 점수로 채우지 않음)');
  const r = await runResearch(fakeLLM(), mctx({ taroUse: { code: true, every: 3, turn: () => true } }), io()); // 비교 회의 (AI 는 −2)
  const pa = by(r, 'KRW-AAA').parts;
  assert.equal(pa.TARO, -2); assert.equal(pa.TB, 2);
  assert.equal(agreeOf({ ...pa, ...p }), 100, '점수판 차트(+2)로 셈 · AI −2 는 안 셈');
});

test('📈 폰 저장: 바뀔 때만 { on, since, n, blocks, t, mean, why } · since 유지 · ⚙ 끄면 늘 AI (증명 상태는 계속) · 스캘핑에서만', () => {
  const prevKey = load(PROMO_KEY, null);
  try {
    save(PROMO_KEY, null);
    const good = world({ meets: 60, seed: 7 });
    const a = taroPromoNow(SCALP_CFG, good, 1000);
    assert.equal(a.on, true); assert.equal(a.changed, true); assert.equal(a.use, true);
    const s1 = load(PROMO_KEY, null);
    assert.deepEqual(Object.keys(s1).sort(), ['blocks', 'mean', 'n', 'on', 'since', 't', 'why']);
    assert.equal(s1.on, true); assert.equal(s1.since, 1000); assert.equal(s1.n, 60); assert.equal(s1.blocks, 20);
    const b = taroPromoNow(SCALP_CFG, good, 5000);
    assert.equal(b.changed, false); assert.equal(b.since, 1000, '승격 시각 유지');
    assert.equal(taroPromoNow({ ...SCALP_CFG, taroPromote: false }, good, 6000).use, false, '⚙ 끔 → 늘 AI');
    assert.equal(load(PROMO_KEY, null).on, true, '⚙ 꺼도 증명 상태는 그대로');
    assert.equal(taroPromoNow({ ...SCALP_CFG, style: 'swing' }, good, 6000).use, false, '스윙은 다른 코드 점수라 안 씀');
    const bad = world({ meets: 60, seed: 7, aiQ: 0.85, codeQ: 0 });
    const c = taroPromoNow(SCALP_CFG, bad, 9000);
    assert.equal(c.on, false); assert.equal(c.changed, true);
    assert.equal(load(PROMO_KEY, null).on, false); assert.equal(load(PROMO_KEY, null).since, 9000);
  } finally { save(PROMO_KEY, prevKey); }
});

test('📈 3번에 1번 AI 비교 회의: 정해진 순서 · 엔진 상태(taroN)에 저장 · 승격 아니면 null 이고 순번 0', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(n => shadowTurn(n)), [1, 2, 3, 4, 5, 6].map(n => ({ n, ai: n % 3 === 0 })));
  assert.deepEqual(shadowTurn(undefined), { n: 1, ai: false });
  const prevKey = load(PROMO_KEY, null);
  try {
    save(PROMO_KEY, null);
    const st = {}, said = [], good = world({ meets: 60, seed: 7 });
    const u = taroCtx(SCALP_CFG, st, t => said.push(t), good, 1000);
    assert.equal(u.code, true); assert.equal(u.every, 3); assert.equal(u.since, 1000);
    assert.equal(said.length, 1); assert.match(said[0], /📈 민재 코드 승격/);
    assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => u.turn()), [false, false, true, false, false, true]);
    assert.equal(st.taroN, 6);
    const u2 = taroCtx(SCALP_CFG, st, t => said.push(t), good, 2000);
    assert.equal(u2.turn(), false); assert.equal(st.taroN, 7, '앱을 다시 켜도 이어서 셈');
    assert.equal(said.length, 1, '상태가 안 바뀌면 말 안 함');
    assert.equal(taroCtx({ ...SCALP_CFG, taroPromote: false }, st, null, good, 3000), null, '⚙ 끔 → AI');
    assert.equal(st.taroN, 0);
  } finally { save(PROMO_KEY, prevKey); }
});

// ── 회의 점수판 (가짜 AI) ──
const pick = (m, name, sf) => ({ market: m, name, ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf, q: 0, sim: null, book: null });
const SF_UP = { m5: { atrPct: 0.4, rsi14: 55, aboveEma20: true, macdHist: 1 }, ret5m: 0.3, ret15m: 0.6, upBars10m: 7, value5mVsAvg: 2.2, posIn60mRangePct: 70 }; // 코드 +2
const SF_DN = { m5: { atrPct: 0.4, rsi14: 40, aboveEma20: false, macdHist: -1 }, ret5m: -0.2, ret15m: -0.6, upBars10m: 2, value5mVsAvg: 0.8, posIn60mRangePct: 30 }; // 코드 −1.5
const PICKS = () => [pick('KRW-AAA', '에이', SF_UP), pick('KRW-BBB', '비비', SF_DN)];
function fakeLLM(ai = { 'KRW-AAA': -2, 'KRW-BBB': 2 }) {
  const calls = [];
  return { calls, async ask({ who }) {
    calls.push(who);
    const items = Object.entries(ai).map(([market, score]) => ({ market, score, view: 'AI 차트', evidence: ['AI 근거 1'] }));
    if (who === 'VIBE') return { json: { regime: 'risk_off', summary: '조심', evidence: [], items: [] } };
    if (who === 'NOVA') { const j = { summary: '', mood: '', news: [], items: [] }; return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' }; }
    if (who === 'TARO') return { json: { summary: 'AI 민재', items } };
    if (who === 'DIANA' || who === 'LEVI') return { json: { summary: who, items: [] } };
    throw new Error('토론까지 가면 안 됨: ' + who);
  } };
}
const mctx = (extra = {}) => ({
  cfg: { ...SCALP_CFG, codeCrew: false }, snap: { picks: PICKS(), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', agentLessons: () => [], needConf: 65,
  weights: { TARO: { n: 10, w: 0.8 }, TARO_CODE: { n: 10, w: 0.6 } }, calib: { mix: 1, TARO: [-2, -1, 0, 1, 0.2] }, // 📏 AI 민재 환산표(+2 → 0.2): 코드엔 안 씀
  newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const by = (r, m) => r.board.find(b => b.market === m);

test('📈 점수판: 승격 전엔 AI 민재(환산·AI 무게) 그대로 + 코드 점수는 기록(TC)만', async () => {
  const llm = fakeLLM(), o = io(), r = await runResearch(llm, mctx(), o);
  assert.ok(llm.calls.includes('TARO'));
  assert.equal(r.reason, 'weak');
  assert.equal(by(r, 'KRW-AAA').total, -1.6); // AI −2 × 0.8
  assert.equal(by(r, 'KRW-BBB').total, 0.16); // AI +2 → 환산 0.2 × 0.8
  assert.equal(by(r, 'KRW-AAA').parts.TARO, -2); assert.equal(by(r, 'KRW-AAA').parts.TC, 2);
  assert.equal(by(r, 'KRW-BBB').parts.TC, -1.5); assert.ok(!('TARO_CODE' in by(r, 'KRW-AAA').parts));
  assert.equal(r.analysts.t.items.length, 2); assert.equal(r.analysts.tc.items.length, 2);
  assert.ok(o.said.some(([a, t]) => a === 'TARO' && t === 'AI 민재'));
  assert.ok(!o.said.some(([, t]) => /📈/.test(t)));
});

test('📈 점수판: 승격 중엔 차트 칸 = 코드 점수 × 민재(코드) 무게 (환산 없음) · AI 안 부름 · 기록엔 TARO 없음', async () => {
  let turns = 0;
  const llm = fakeLLM(), o = io(), r = await runResearch(llm, mctx({ taroUse: { code: true, every: 3, turn: () => { turns++; return false; } } }), o);
  assert.equal(turns, 1);
  assert.ok(!llm.calls.includes('TARO'), 'AI 민재 안 부름: ' + llm.calls.join(','));
  assert.equal(by(r, 'KRW-AAA').total, 1.2); // 코드 +2 × 0.6 (📏 AI 환산표 +2→0.2 는 코드에 안 씀)
  assert.equal(by(r, 'KRW-BBB').total, -0.9); // 코드 −1.5 × 0.6
  assert.deepEqual(r.board.map(b => b.market), ['KRW-AAA', 'KRW-BBB']);
  const pa = by(r, 'KRW-AAA').parts;
  assert.ok(!('TARO' in pa), 'AI 를 안 부른 회의엔 TARO 없음'); assert.equal(pa.TC, 2); assert.ok(!('TARO_CODE' in pa));
  assert.equal(pa.TB, 2, '점수판 차트 칸에 실제로 쓴 값 (크기 표가 없으면 원래 점수)');
  assert.equal(r.analysts.t.items.length, 0, '엔진이 민재(AI) 예측을 안 남김'); assert.equal(r.analysts.tc.items.length, 2, '민재(코드) 예측은 그대로');
  assert.ok(o.said.some(([a, t]) => a === 'TARO' && /📈 민재: 코드 점수 사용 중 \(실력 증명됨 · AI는 3번에 1번 비교용\): 에이 \+2점, 비비 -1\.5점/.test(t)), JSON.stringify(o.said));
  const tn = o.notes.filter(([a]) => a === 'TARO').at(-1)[1];
  assert.match(tn.sections[0].h, /차트 점수 \(코드, 증명됨\)/);
  assert.ok(r.evidence.some(e => e.id.startsWith('T') && /15분/.test(e.text)), '토론 차트 근거 = 코드 근거');
  assert.ok(!r.evidence.some(e => e.text === 'AI 근거'));
});

test('📈 승격 중 비교 회의(3번째): AI 민재를 불러 기록(TARO 예측 · parts.TARO)만 · 점수판 합계는 코드 그대로', async () => {
  const llm = fakeLLM(), o = io(), r = await runResearch(llm, mctx({ taroUse: { code: true, every: 3, turn: () => true } }), o);
  assert.ok(llm.calls.includes('TARO'));
  assert.equal(by(r, 'KRW-AAA').total, 1.2); assert.equal(by(r, 'KRW-BBB').total, -0.9);
  assert.equal(by(r, 'KRW-AAA').parts.TARO, -2, '비교 회의의 AI 점수는 진짜 AI 점수로 기록'); assert.equal(by(r, 'KRW-AAA').parts.TC, 2);
  assert.equal(r.analysts.t.items.length, 2, '엔진이 AI 민재 예측(src TARO)을 평소처럼 남김');
  assert.ok(o.said.some(([a, t]) => a === 'TARO' && /이번이 비교 회의/.test(t)));
  assert.ok(!o.said.some(([a, t]) => a === 'TARO' && t === 'AI 민재'), 'AI 말풍선은 안 띄움');
  const tn = o.notes.filter(([a]) => a === 'TARO').at(-1)[1];
  assert.ok(tn.sections.some(s => /AI 민재 점수 \(비교용 · 점수판엔 안 넣음\)/.test(s.h)));
  assert.ok(!r.evidence.some(e => e.text === 'AI 근거'), '비교용 AI 근거는 토론에 안 넣음');
  // 비교용 AI 가 실패해도 회의는 그대로
  const boom = fakeLLM(); const ask = boom.ask; boom.ask = async a => { if (a.who === 'TARO') throw new Error('끊김'); return ask(a); };
  const r2 = await runResearch(boom, mctx({ taroUse: { code: true, every: 3, turn: () => true } }), io());
  assert.equal(by(r2, 'KRW-AAA').total, 1.2); assert.ok(!('TARO' in by(r2, 'KRW-AAA').parts));
});

test('📈 재회의(아까 자료): AI 안 부르고 비교 순번도 안 셈 · 아까 AI 안 부른 회의면 되돌려진 뒤에도 기록에 TARO 없음', async () => {
  const r = await runResearch(fakeLLM(), mctx({ taroUse: { code: true, every: 3, turn: () => false } }), io());
  const a = r.analysts, only = x => (x ? { ...x, items: (x.items || []).filter(i => i.market === 'KRW-AAA') } : x);
  const prior = { t: only(a.t), d: only(a.d), n: only(a.n), l: only(a.l), v: { ...a.v, reused: true }, k: null };
  assert.ok(prior.t.none, '아까 AI 안 부른 표시가 재회의 자료에 남음');
  const one = () => ({ picks: [PICKS()[0]], market: {} });
  let turns = 0; const llm = fakeLLM();
  const r1 = await runResearch(llm, mctx({ snap: one(), prior, taroUse: { code: true, every: 3, turn: () => { turns++; return true; } } }), io());
  assert.equal(turns, 0); assert.ok(!llm.calls.includes('TARO'));
  assert.equal(by(r1, 'KRW-AAA').total, 1.2); assert.ok(!('TARO' in by(r1, 'KRW-AAA').parts));
  const r2 = await runResearch(fakeLLM(), mctx({ snap: one(), prior }), io()); // 그 사이 되돌려짐
  assert.ok(!('TARO' in by(r2, 'KRW-AAA').parts), '0점을 AI 점수로 안 남김'); assert.equal(by(r2, 'KRW-AAA').parts.TC, 2);
});

test('📈 회의 전 코드 점검(⚡스캘핑): 승격 중엔 차트를 코드 점수 그대로 (AI 최고점에서 민재 뺌) · 멈추면 비교 순번 안 셈', async () => {
  const prev = load('preds', []); save('preds', []);
  try {
    const flat = [-2, -1, 0, 0, 0]; // + 점수는 0 으로 → AI 직원 최고점·코드 직원이 합계를 못 올림
    const run = async (taroUse, picks) => {
      const calls = [], llm = { ask({ who }) { calls.push(who); return new Promise(() => {}); } };
      const c = mctx({ cfg: { ...SCALP_CFG }, snap: { picks, market: {} }, weights: { TARO_CODE: { n: 10, w: 1 } }, calib: { mix: 1, TARO: flat, NOVA: flat, VIBE: flat, DIANA: flat, LEVI: flat, TAPE: flat }, ...(taroUse ? { taroUse } : {}),
        tapeRead: async () => ({ summary: '', items: picks.map(p => ({ market: p.market, score: 0 })), data: {} }) });
      const r = await Promise.race([runResearch(llm, c, io()), new Promise(ok => setTimeout(() => ok({ pending: true }), 80))]);
      return { r, calls };
    };
    const a = await run(null, PICKS());
    assert.equal(a.r.reason, 'precheck', '승격 전: 민재 AI 최고점도 환산 0 → 멈춤'); assert.equal(a.calls.length, 0);
    let turns = 0;
    const b = await run({ code: true, every: 3, turn: () => { turns++; return false; } }, PICKS());
    assert.equal(b.r.pending, true, '코드 차트 +2 × 1 = 2 ≥ 1 → 회의 엶'); assert.ok(b.calls.includes('NOVA')); assert.ok(!b.calls.includes('TARO'));
    assert.equal(turns, 1);
    const c = await run({ code: true, every: 3, turn: () => { turns++; return true; } }, [pick('KRW-BBB', '비비', SF_DN), pick('KRW-CCC', '씨', SF_DN)]);
    assert.equal(c.r.reason, 'precheck', '코드 차트가 −면 멈춤'); assert.match(c.r.notes['KRW-BBB'], /코드 -1\.5점/);
    assert.equal(turns, 1, '회의 전에 멈추면 비교 순번은 안 셈');
    const m = await run({ code: true, every: 3, map: [[-1.5, -1.5], [2, 0.5]], turn: () => true }, PICKS()); // 코드 +2 → AI 크기로 0.5
    assert.equal(m.r.reason, 'precheck', '맞춘 값 0.5 × 1 < 1 → 멈춤 (원래 점수 +2 였으면 회의 엶)'); assert.match(m.r.notes['KRW-AAA'], /코드 0\.5점 /);
  } finally { save('preds', prev); }
});

test('📈 오염 없음: AI 안 부른 회의는 🎓 순위 실력 · 📐 학습 줄 · 📏 칸 수에서 민재(AI)를 빼고, 코드 점수를 AI 점수로 안 씀', () => {
  const ai = world({ meets: 120, gapMin: 20, seed: 11, aiQ: 0.7, codeQ: 0.1 }); // AI 를 부른 회의 (AI 가 신호를 봄)
  const pro = world({ meets: 120, gapMin: 20, seed: 12, aiQ: 0, codeQ: 0.9, start: T0 + 200 * 20 * 60e3 }).map(p => { const { TARO, ...rest } = p.parts; return { ...p, parts: rest }; }); // 승격 중 AI 안 부름
  const R = rankSkill([...ai, ...pro]), R0 = rankSkill(ai);
  assert.equal(R.TARO.ic, R0.TARO.ic, JSON.stringify([R.TARO, R0.TARO])); assert.equal(R.TARO.n, R0.TARO.n);
  const zero = rankSkill([...ai, ...pro.map(p => ({ ...p, parts: { ...p.parts, TARO: 0 } }))]); // 예전처럼 0점으로 셌다면
  assert.ok(Math.abs(zero.TARO.ic) < Math.abs(R0.TARO.ic), '0점으로 세면 상관이 묽어짐');
  const asAi = rankSkill([...ai, ...pro.map(p => ({ ...p, parts: { ...p.parts, TARO: p.parts.TC } }))]); // 코드 점수를 AI 칸에 넣었다면
  assert.notEqual(asAi.TARO.ic, R0.TARO.ic);
  const G = learnRows([...ai, ...pro]), j = ALL.indexOf('TARO'), proG = G.filter(g => Date.parse(g.at) >= T0 + 200 * 20 * 60e3);
  assert.equal(proG.length, 120);
  assert.ok(proG.every(g => g.rows.every(r => r.nt === 1 && r.x[j] === 0 && r.r[j] === 0)), '승격 중 줄: 민재 칸 0 · 표시');
  assert.ok(G.filter(g => !proG.includes(g)).every(g => g.rows.every(r => !r.nt)));
  const C = calibFit(G);
  assert.deepEqual(C.TARO.cnt, calibFit(learnRows(ai)).TARO.cnt, '📏 칸 수는 AI 를 부른 줄만');
  assert.notDeepEqual(calibFit(learnRows([...ai, ...pro.map(p => ({ ...p, parts: { ...p.parts, TARO: 0 } }))])).TARO.cnt, C.TARO.cnt);
  // 민재(AI) 성적표는 TARO 예측 줄만 (민재(코드) 줄은 따로)
  const ps = [...Array(10)].map((_, i) => ({ src: 'TARO_CODE', at: `c${i}`, market: 'KRW-1', verdict: 'UP', hit: true, ret: 1 }));
  const st = agentStats([...ps, { src: 'TARO', at: 'a', market: 'KRW-1', verdict: 'UP', hit: false, ret: -1 }], null);
  assert.equal(st.TARO.n, 1); assert.equal(st.TARO.hit, 0); assert.equal(st.TARO_CODE.n, 10);
});

test('📈 기록 탭 카드: 상태 · 짝 회의 · 칸 · 평균 · t · 앞뒤 절반 · 출처별 같은 회의 상관 · 규칙 한 줄', () => {
  const prevKey = load(PROMO_KEY, null);
  try {
    save(PROMO_KEY, null);
    const h0 = taroCard(taroPromoNow(SCALP_CFG, []), SCALP_CFG);
    assert.match(h0, /AI 사용/); assert.match(h0, /짝 회의 0\/60번/); assert.ok(h0.includes(TARO_RULE));
    const p = taroPromoNow(SCALP_CFG, world({ meets: 60, seed: 7 }), Date.parse('2026-12-20T03:00:00Z')), h = taroCard(p, SCALP_CFG);
    assert.match(h, /코드 사용 \(12-20 12:00부터\)/);
    for (const s of ['짝 회의', '60번', '2시간 칸 20개', `t ${p.ev.t}`, '앞 절반 · 뒤 절반', `AI ${p.ev.ic.ai > 0 ? '+' : ''}${p.ev.ic.ai}`, '같은 회의 상관', '3번에 1번 비교용']) assert.ok(h.includes(s), s);
    assert.match(taroCard(p, { ...SCALP_CFG, taroPromote: false }), /⚙ 꺼져 있어 AI 씀/);
    assert.match(h, /점수판엔 AI 점수 크기로 맞춰 넣음 \(예: 코드 \+2 → [+-]?[\d.]+\) · 기준 넘는 비율 변화 [\d.]+%p \(5%p까지\)/); assert.match(h, /📐 학습 공식은 쉬어요/);
    assert.match(TARO_RULE, /같은 회의 후보 중 실제로 더 오른 코인을 누가 더 잘 골랐나\. 코드가 60회의·t 2 이상·앞뒤 절반 모두 나을 때만 코드로 바꿔요/);
    assert.doesNotMatch(taroCard({ on: false, why: '<b>x</b>', ev: { n: 0, blocks: 0, ic: {} } }, SCALP_CFG), /<b>x<\/b>/, '글은 이스케이프');
  } finally { save(PROMO_KEY, prevKey); }
});

test('📈 엔진 회의 자료: ctx.taroUse = 증명 + ⚙ 켬 + ⚡스캘핑일 때만 · 순번은 엔진 상태(st.taroN)', async () => {
  const prev = load('preds', []), prevKey = load(PROMO_KEY, null);
  try {
    save('preds', world({ meets: 60, seed: 7 })); save(PROMO_KEY, null);
    const { Engine } = await import('../../app/js/engine.js');
    const logs = [], e = new Engine(new Proxy({}, { get: (_, k) => k === 'log' ? (who, t) => logs.push([who, t]) : () => {} }));
    Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
    e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
    const snap = { scalpRef: true, picks: [], market: {} }, c = e.meetCtx(snap, e.ph());
    assert.equal(c.taroUse?.code, true); assert.equal(load(PROMO_KEY, null).on, true);
    assert.ok(logs.some(([w, t]) => w === 'TARO' && /📈 민재 코드 승격/.test(t)), JSON.stringify(logs));
    c.taroUse.turn(); c.taroUse.turn(); assert.equal(e.st.taroN, 2);
    assert.equal(c.weights, c.taroUse.weights, '승격 중 회의 무게 = 승격 무게 (차트 칸 = 민재(코드) 보통 직원)');
    assert.ok(c.weights.TARO_CODE && Number.isFinite(c.weights.TARO_CODE.w) && !FX.some(k => c.weights[k]));
    assert.ok(Array.isArray(c.taroUse.map) && c.taroUse.map.length, '점수판 크기 표');
    e.cfg.taroPromote = false;
    const c2 = e.meetCtx(snap, e.ph());
    assert.equal(c2.taroUse, null, '⚙ 끔 → 예전처럼 AI'); assert.deepEqual(c2.weights, teamWeights(e.cfg), '예전 무게 (teamWeights)');
  } finally { save('preds', prev); save(PROMO_KEY, prevKey); }
});

test('📈 설정 연결: 기본 켬 · ⚙ 스위치 · 기록 탭 카드 · README · 서비스 워커', () => {
  assert.equal(DEFAULT_SETTINGS.taroPromote, true);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(html, /📈 민재 코드 승격 \(증명되면 코드 점수 사용\)<select name="taroPromote">/);
  assert.match(html, /<h2>📈 민재 AI vs 코드<\/h2>.*<div id="taropromo"><\/div>/);
  assert.match(main, /f\.elements\.taroPromote\.value = String\(c\.taroPromote !== false\)/);
  assert.match(main, /c\.taroPromote = f\.elements\.taroPromote\.value !== 'false'/);
  assert.match(main, /function renderTaroPromo\(\)/); assert.match(main, /renderTaroPromo\(\); \/\/ 📈/);
  assert.match(readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8'), /\*\*📈 민재 코드 승격\*\*/);
  assert.match(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /'js\/taropromo\.js'/);
});
