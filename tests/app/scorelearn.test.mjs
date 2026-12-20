// 📐 점수 채점(규칙대로 팔았으면) + 점수 공식 자동 학습
import test from 'node:test';
import assert from 'node:assert/strict';
import { learnWeights, teamWeights, xrBands, ridge, KEYS, learnRows } from '../../app/js/scorelearn.js';
import { scorePredictions } from '../../app/js/journal.js';
import { save, load } from '../../app/js/store.js';

// 회의마다 후보 3개: 하준(TAPE) 점수만 실제 수익과 맞고, 민재(TARO) 점수는 잡음. 지금 공식 total 은 둘을 똑같이 더함
function fake(nMeet, seed = 5) {
  let s = seed; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 - 0.5; };
  const out = [];
  for (let m = 0; m < nMeet; m++) {
    const at = new Date(Date.parse('2026-12-01T00:00:00Z') + m * 15 * 60e3).toISOString(), mkt = r() * 2;
    for (let j = 0; j < 3; j++) {
      const tape = Math.round(r() * 6), taro = Math.round(r() * 6);
      out.push({ src: 'TEAM', at, market: 'KRW-' + j, total: tape + taro, need: 2, parts: { TAPE: tape, TARO: taro, Q: 0 }, xr: mkt + 0.3 * tape + r() * 1.5 });
    }
  }
  return out;
}

test('📐 능선 회귀: 맞는 특징만 계수가 큼', () => {
  const rows = Array.from({ length: 200 }, (_, i) => { const x = KEYS.map((_, j) => Math.sin(i * (j + 1) * 1.3)); return { x, y: 2 * x[5] }; });
  const b = ridge(rows, 0.01);
  assert.ok(Math.abs(b[5] - 2) < 0.05, String(b)); assert.ok(Math.abs(b[0]) < 0.05);
});

test('📐 학습: 같은 회의 안에서 비교(시장 흐름 뺌) → 하준 무게↑ 민재↓ · 시험 통과하면 섞어 씀 · 적으면 안 씀', async () => {
  const few = learnWeights(fake(20));
  assert.equal(few.apply, false); assert.match(few.why, /120/);
  const L = learnWeights(fake(150));
  assert.equal(L.n, 450); assert.ok(L.apply, L.why);
  assert.ok(L.rNew > L.rOld, `${L.rNew} > ${L.rOld}`);
  assert.ok(L.learned.TAPE > L.learned.TARO, JSON.stringify(L.learned));
  const ag = { TAPE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 } };
  const { rankSkill: rs } = await import('../../app/js/scorelearn.js');
  const w = teamWeights({}, ag, L, rs(fake(150)));
  assert.ok(w.TAPE.w > w.TARO.w);
  assert.equal(w.TAPE.w, +((1 - L.mix) * 1 + L.mix * L.learned.TAPE).toFixed(2));
  assert.equal(teamWeights({ scoreLearn: false }, ag, L).TAPE.w, 1);
  assert.equal(teamWeights({}, ag, few).Q.w, 0.5); assert.equal(teamWeights({}, ag, few).KNN.w, 0);
  // 혼자인 회의는 비교 불가라 뺌
  assert.equal(learnRows([{ src: 'TEAM', at: 'a', parts: {}, xr: 1, total: 1 }]).length, 0);
  const xb = xrBands(fake(150));
  assert.equal(xb.n, 450); assert.ok(xb.rIn > 0);
});

test('📐 채점: 65분 뒤 5분봉으로 규칙대로 팔았으면 (손절·목표·20분 점검·비용)', async () => {
  const at = '2026-12-19T03:00:00.000Z', t0 = Date.parse(at);
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  save('preds', [
    { src: 'TEAM', at, market: 'KRW-A', price: 100, horizonH: 1, total: 3, need: 2, parts: { TAPE: 3 }, sp: 1, tp: 2, rt: 0.2, xr: null, ret: 1, hit: true },
    { src: 'TEAM', at, market: 'KRW-B', price: 100, horizonH: 1, total: 1, need: 2, parts: { TAPE: 1 }, sp: 1, tp: 2, rt: 0.2, xr: null, ret: 1, hit: true },
  ]);
  const api = { candles: async m => Array.from({ length: 13 }, (_, i) => ({ candle_date_time_kst: kst(t0 + i * 300e3), opening_price: 100, high_price: m === 'KRW-A' && i === 2 ? 102.1 : 100.3, low_price: m === 'KRW-B' && i === 1 ? 98.9 : 99.8, trade_price: 100.2 })) };
  const n = await scorePredictions(api, { feePct: 0.04, slippagePct: 0.05 }, t0 + 70 * 60e3);
  assert.equal(n, 2);
  const ps = load('preds');
  assert.equal(ps[0].xr, 1.8); // 목표 +2 − 비용 0.2
  assert.equal(ps[1].xr, -1.2); // 손절 −1 − 0.2
});

// 🎓 직원 순위 실력 · 발언권 관문 · 🏃 이미 오른 정도
import { rankSkill, rankGate, chaseAdj, fxOf, fxCenter, CHASE_MAX, RANK, FX } from '../../app/js/scorelearn.js';
// 하준(TAPE)은 맞히고, 영민(VIBE)은 이미 오른 코인(15분 상승)에 점수를 줌 → 실제로는 덜 오름, 민재(TARO)는 잡음
function chase(nMeet, seed = 9) {
  let s = seed; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 - 0.5; };
  const out = [];
  for (let m = 0; m < nMeet; m++) {
    const at = new Date(Date.parse('2026-12-01T00:00:00Z') + m * 15 * 60e3).toISOString(), mkt = r() * 2;
    for (let j = 0; j < 3; j++) {
      const r15 = (r() + 0.5) * 3, tape = Math.round(r() * 6), taro = Math.round(r() * 6), vibe = Math.round(r15 - 1.5);
      out.push({ src: 'TEAM', at, market: 'KRW-' + j, total: tape + taro + vibe, need: 2, parts: { TAPE: tape, TARO: taro, VIBE: vibe, Q: 0 }, rk: { r15, pos: 50 + r15 * 10, valX: 1.5 }, xr: mkt + 0.3 * tape - 0.5 * r15 + r() * 1.2 });
    }
  }
  return out;
}

test('🎓 순위 실력: 같은 회의 비교로 하준 ✓ · 영민(이미 오른 코인 추격) ⛔ · 이미 오른 정도 상관 −', () => {
  const R = rankSkill(chase(150));
  assert.equal(R.TAPE.status, 'ok', JSON.stringify(R.TAPE));
  assert.ok(R.VIBE.ic < 0 && R.VIBE.n >= RANK.minN); assert.equal(R.VIBE.status, 'mute');
  assert.ok(R.R15.ic < 0, JSON.stringify(R.R15));
  assert.equal(R.Q.status, 'few'); // 직원 아닌 건 관문 대상 아님
  assert.equal(rankSkill(chase(20)).VIBE.status, 'few'); // 적으면 판단 안 함
});

test('🎓 발언권 관문: 정지 0 · 축소 ≤0.5 · 빠진 몫은 나머지에게 (합계 그대로, 최대 ×2) · 아무도 없으면 그대로', () => {
  const out = { TAPE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 }, VIBE: { n: 20, w: 1 }, DIANA: { n: 2, w: 1.5 } };
  const g = rankGate(structuredClone(out), { TAPE: { status: 'ok' }, TARO: { status: 'low' }, VIBE: { status: 'mute' }, DIANA: { status: 'few' } });
  assert.equal(g.VIBE.w, 0); assert.equal(g.TARO.w, 0.5);
  assert.equal(g.TAPE.w, 1.75); assert.equal(g.DIANA.w, 1.75); // 합계 4 − 축소 0.5 = 3.5 를 남은 두 명(1+1)이 나눔 (DIANA 는 8건 미만이라 원래 1)
  assert.ok(Math.abs(g.TAPE.w + g.TARO.w + g.VIBE.w + g.DIANA.w - 4) < 0.02);
  const none = rankGate(structuredClone(out), { TAPE: { status: 'mute' }, TARO: { status: 'mute' }, VIBE: { status: 'mute' }, DIANA: { status: 'mute' } });
  assert.deepEqual(none, out);
  const big = rankGate({ TAPE: { n: 20, w: 1 }, VIBE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 } }, { VIBE: { status: 'mute' }, TARO: { status: 'mute' } });
  assert.equal(big.TAPE.w, RANK.cap);
});

test('🎓 teamWeights: 학습 전엔 관문, 끄면 그대로 · 직원에게 줄 성적(rank) 붙임', () => {
  const list = chase(150), R = rankSkill(list), ag = { TAPE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 }, VIBE: { n: 20, w: 1 } };
  const noLearn = { apply: false };
  const w = teamWeights({}, structuredClone(ag), noLearn, R);
  assert.equal(w.VIBE.w, 0); assert.ok(w.TAPE.w > 1); assert.equal(w.TAPE.rank.status, 'ok');
  assert.equal(teamWeights({ rankGate: false }, structuredClone(ag), noLearn, R).VIBE.w, 1);
});

test('🏃 학습: 이미 오른 정도에 음수 무게(평균 기준) · 직원 무게는 0까지 내려감 · 보정 점수는 평균 후보 0', () => {
  const list = chase(220), L = learnWeights(list);
  assert.ok(L.apply, L.why);
  assert.ok(L.learned.R15 < 0, JSON.stringify(L.learned));
  assert.ok(L.learned.TAPE > L.learned.TARO);
  const ag = { TAPE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 }, VIBE: { n: 20, w: 1 } };
  const w = teamWeights({}, ag, L, rankSkill(list));
  assert.ok(w.R15.w < 0 && Number.isFinite(w.R15.mu));
  // 보정은 이번 회의 후보 평균 기준 (학습도 같은 회의 비교로 배움) → 후보들 합 0, 시장 전체가 빠져도 다 같이 가산점 없음
  const ks = [{ r15: 3, pos: 80, valX: 1.5 }, { r15: 0.2, pos: 52, valX: 1.5 }], ctr = fxCenter(ks);
  const adj = ks.map(k => chaseAdj(k, w, ctr));
  assert.ok(adj[0] < 0 && adj[1] > 0, JSON.stringify(adj)); assert.ok(Math.abs(adj[0] + adj[1]) < 0.02);
  const dip = [{ r15: -2, pos: 10, valX: 1 }, { r15: -5, pos: 0, valX: 1 }], cd = fxCenter(dip);
  assert.ok(Math.abs(chaseAdj(dip[0], w, cd) + chaseAdj(dip[1], w, cd)) < 0.02, '같이 빠지는 시장: 보정 합 0');
  assert.equal(chaseAdj(ks[0], w, fxCenter([ks[0]])), 0); // 후보 1개 회의는 비교할 게 없어 0
  assert.equal(chaseAdj(ks[0], w), 0); // 회의 평균 없으면 0
  const far = [{ r15: 5, pos: 100, valX: 8 }, { r15: -5, pos: 0, valX: 0.2 }], cf = fxCenter(far);
  for (const k of far) assert.ok(Math.abs(chaseAdj(k, w, cf)) <= CHASE_MAX + 1e-9);
  assert.ok(CHASE_MAX < 1); // 가장 낮은 기준(1점)을 혼자 못 넘김
  assert.equal(chaseAdj({ r15: 3 }, { TAPE: { w: 1 } }, ctr), 0); // 학습 무게 없으면 0
  assert.deepEqual(Object.keys(fxOf({})), FX); assert.equal(fxOf({}).R15, null);
});

// v154: 학습 시험은 "실제로 쓸 공식"(자르기·크기 맞춤·지금 무게와 섞기) 그대로 최근 30%에서 잼
//  거꾸로 맞히는 직원(민재)은 회귀 계수가 크게 −라 회귀 상관은 높지만, 실제로 쓸 땐 0으로 잘리고 섞여 지금 공식과 같아짐 → 안 씀
function contra(nMeet, seed = 7) {
  let s = seed; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 - 0.5; };
  const out = [];
  for (let m = 0; m < nMeet; m++) {
    const at = new Date(Date.parse('2026-12-01T00:00:00Z') + m * 15 * 60e3).toISOString(), mkt = r() * 2;
    for (let j = 0; j < 3; j++) {
      const tape = Math.round(r() * 6), taro = Math.round(r() * 6);
      out.push({ src: 'TEAM', at, market: 'KRW-' + j, total: tape + taro, need: 2, parts: { TAPE: tape, TARO: taro, Q: 0 }, xr: mkt - 0.3 * taro + r() * 1.5 });
    }
  }
  return out;
}
test('📐 학습 시험: 실제로 쓸 공식(섞은 뒤) 상관으로 결정 · 카드에 그 값 · 회귀만 좋아 보이는 건 안 씀', () => {
  const L = learnWeights(contra(200));
  assert.ok(L.rNew > 0.5, `회귀만으로는 ${L.rNew}`);
  assert.ok(L.rUse < L.rOld + 0.03, `실제로 쓸 공식 ${L.rUse} vs 지금 ${L.rOld}`);
  assert.equal(L.apply, false); assert.match(L.why, new RegExp(`실제로 쓸 공식\\(섞은 뒤\\) 상관 ${L.rUse}`));
  // 맞히는 직원이 있으면 섞은 공식도 나아져 통과 · 카드에 그 값
  const G = learnWeights(fake(150));
  assert.ok(G.apply && G.rUse > G.rOld && G.rUse <= G.rNew + 0.05, JSON.stringify([G.rUse, G.rOld, G.rNew]));
  assert.match(G.why, new RegExp(`✓ .*상관 ${G.rUse} >`));
  // teamWeights 가 쓰는 무게 = 시험한 식과 같은 섞기
  const w = teamWeights({}, { TAPE: { n: 20, w: 1.2 }, TARO: { n: 20, w: 0.8 } }, G, rankSkill(fake(150)));
  assert.equal(w.TAPE.w, +Math.max(0, (1 - G.mix) * 1.2 + G.mix * G.learned.TAPE).toFixed(2));
});
test('🎓 발언권 정지는 상관이 −1/√건수 아래일 때만 (0 근처 거꾸로는 ▽ 축소)', () => {
  const R = rankSkill(fake(150)); // 민재(TARO)는 잡음: 상관이 0 살짝 아래
  assert.ok(R.TARO.ic <= 0 && R.TARO.ic > -1 / Math.sqrt(R.TARO.n), JSON.stringify(R.TARO));
  assert.equal(R.TARO.status, 'low');
  const C = rankSkill(contra(200)); // 확실히 거꾸로
  assert.ok(C.TARO.ic < -1 / Math.sqrt(C.TARO.n)); assert.equal(C.TARO.status, 'mute');
});

test('📐 v154 리뷰: 자료를 안 넘기면 10분 기억 (자료가 충분해도) · 넘기면 기억 안 씀', async () => {
  const { _resetLearn } = await import('../../app/js/scorelearn.js');
  const prev = load('preds', []);
  save('preds', fake(150)); _resetLearn();
  const now = Date.now(), a = learnWeights(null, now);
  assert.ok(a.n >= 120, String(a.why));
  assert.equal(learnWeights(null, now + 60e3), a, '10분 안엔 같은 값 (다시 계산 안 함)');
  assert.notEqual(learnWeights(null, now + 11 * 60e3), a);
  assert.notEqual(learnWeights(fake(150), now), a);
  save('preds', prev); _resetLearn();
});
