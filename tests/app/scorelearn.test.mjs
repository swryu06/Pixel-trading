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
  assert.ok(L.rNew > L.rRef, `${L.rNew} > ${L.rRef}`);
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
  assert.ok(L.rUse < L.rRef + 0.03, `실제로 쓸 공식 ${L.rUse} vs 기본 ${L.rRef}`);
  assert.equal(L.apply, false); assert.match(L.why, new RegExp(`실제로 쓸 공식\\(섞은 뒤\\) 상관 ${L.rUse}`));
  // 맞히는 직원이 있으면 섞은 공식도 나아져 통과 · 카드에 그 값
  const G = learnWeights(fake(150));
  assert.ok(G.apply && G.rUse > G.rRef && G.rUse <= G.rNew + 0.05, JSON.stringify([G.rUse, G.rRef, G.rNew]));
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

// v158 🔁 학습 시험 기준 = "기본 공식"(학습 안 쓸 때 도는 공식: 직원 성적표 무게 + 🎓 관문 · 차트 ×0.5 · 이미 오른 정도 없음)을
//  시험 줄의 원래 점수(parts)로 다시 매긴 것. 예전엔 그때 실제로 돈 점수(total)와 비교 → 학습 공식이 돌던 기간이 시험에 들어오면
//  자기 자신과 비교하게 돼 꺼졌다가, 기본 공식이 돌면 다시 켜지기를 반복함
import { LEARN, LEARN_KEY, _resetLearn } from '../../app/js/scorelearn.js';
test('🔁 학습 시험 기준: 그때 돈 점수(total)가 아니라 기본 공식 · total 은 카드 참고(rLive)만', () => {
  const base = fake(150), ran = base.map(p => ({ ...p, total: 2 * p.parts.TAPE })); // 하준 위주 공식이 이미 돌던 기록
  const t0 = LEARN.tPass; LEARN.tPass = 0; // 이 시험은 비교 기준만 봄 (🧪 회의 묶음 t 관문은 따로 시험)
  let A, B; try { A = learnWeights(base); B = learnWeights(ran); } finally { LEARN.tPass = t0; }
  assert.equal(B.rRef, A.rRef, '기준은 total 과 상관없음');
  assert.ok(A.apply && B.apply, B.why);
  assert.ok(B.rLive > A.rLive, JSON.stringify([A.rLive, B.rLive]));
  assert.ok(!(B.rUse > B.rLive + LEARN.margin), `예전 식(그때 돈 점수 기준)이면 꺼졌을 것: ${B.rUse} vs ${B.rLive}`);
  assert.equal(B.te, 135); // 최근 30% (45회의 × 3)
});
test('🔁 한 번 통과하면 기본 공식보다 낮아질 때까지 계속 · 낮아지면 끔', () => {
  const m0 = LEARN.margin; LEARN.margin = 1; // 새로 켜지는 건 막고 "계속 쓰기"만 봄
  try {
    const off = learnWeights(fake(150), Date.now(), null, false), on = learnWeights(fake(150), Date.now(), null, true);
    assert.ok(off.rUse >= off.rRef, JSON.stringify([off.rUse, off.rRef]));
    assert.equal(off.apply, false); assert.match(off.why, /확실히 낫지 않아 기본 공식 유지/);
    assert.equal(on.apply, true); assert.equal(on.kept, true); assert.match(on.why, /쓰던 중이라 계속/);
    const ag = { TAPE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 } };
    assert.equal(teamWeights({}, ag, on, rankSkill(fake(150))).TAPE.learned, on.learned.TAPE); // 계속 쓰는 동안 학습 무게
  } finally { LEARN.margin = m0; }
  const bad = learnWeights(contra(200), Date.now(), null, true); // 쓰던 중이어도 기본 공식(민재 정지)보다 낮음
  assert.ok(bad.rUse < bad.rRef, JSON.stringify([bad.rUse, bad.rRef]));
  assert.equal(bad.apply, false); assert.equal(bad.kept, false); assert.match(bad.why, /기본 공식으로 돌아감/);
  assert.equal(learnWeights(fake(20), Date.now(), null, true).apply, false); // 자료가 모자라면 끔
});
test('🔁 쓰는 중인지 폰에 저장 → 앱 다시 켜도 이어감 · 바뀔 때만 저장', () => {
  const prev = load('preds', []), prevOn = load(LEARN_KEY, null), m0 = LEARN.margin;
  try {
    save('preds', contra(200)); save(LEARN_KEY, { on: true, at: 1 }); _resetLearn();
    const a = learnWeights(null, Date.now());
    assert.equal(a.was, true); assert.equal(a.apply, false);
    assert.equal(load(LEARN_KEY, {}).on, false, '꺼짐 저장');
    LEARN.margin = 1; save('preds', fake(150)); save(LEARN_KEY, { on: true, at: 5 }); _resetLearn();
    const b = learnWeights(null, Date.now());
    assert.equal(b.kept, true); assert.deepEqual(load(LEARN_KEY, {}), { on: true, at: 5 }, '그대로면 다시 안 씀');
    save(LEARN_KEY, { on: false }); _resetLearn();
    assert.equal(learnWeights(null, Date.now()).apply, false, '저장값이 꺼짐이면 같은 자료라도 안 켬');
    assert.equal(learnWeights(fake(150), Date.now(), null).was, false, '자료를 넘기면 저장값 안 봄');
  } finally { LEARN.margin = m0; save('preds', prev); save(LEARN_KEY, prevOn); _resetLearn(); }
});
// 실제처럼 돌려 봄: 회의마다 후보 3개를 그때 무게(teamWeights)로 점수 매기고, 4회의 뒤 결과가 채점돼 다음 학습에 들어감
//  하준·다이애나·차트가 맞히고, 이미 오른 코인은 덜 오르는 세상 (이미 오른 정도는 학습만 잡을 수 있음) → 학습이 진짜로 나음
function loopWorld(nMeet, seed, mode) {
  let s = seed >>> 0; const U = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const N = () => Math.sqrt(-2 * Math.log(U() || 1e-9)) * Math.cos(2 * Math.PI * U()), half = x => Math.round(Math.max(-2, Math.min(2, x)) * 2) / 2;
  const AGS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'], ag = Object.fromEntries(AGS.map(a => [a, { n: 40, w: 1 }]));
  const list = [], pend = []; let on = false, L = null, R = null, flips = 0, onN = 0, seen = 0, oldOff = 0;
  for (let m = 0; m < nMeet; m++) {
    const at = new Date(Date.parse('2026-11-01T00:00:00Z') + m * 20 * 60e3).toISOString();
    while (pend.length && pend[0].m <= m - 4) { const p = pend.shift(); p.row.xr = p.y; }
    if (m % 3 === 0) { // 10분 기억처럼 몇 회의마다 다시 시험
      L = learnWeights(list, 0, ag, mode === 'new' ? on : false); R = rankSkill(list);
      if (mode === 'old') L = { ...L, apply: L.rUse != null && L.rUse >= LEARN.minR && L.rUse > (L.rLive ?? 0) + LEARN.margin }; // 예전 식: 그때 돈 점수와 비교
      if (m >= 300) { seen++; if (L.apply !== on) flips++; if (L.apply) { onN++; if (!(L.rUse > (L.rLive ?? 0) + LEARN.margin)) oldOff++; } }
      on = L.apply;
    }
    const W = teamWeights({}, ag, L, R), Wa = a => (W[a]?.n >= 8 ? W[a].w : 1), mkt = N() * 0.5, mood = half(N()), cs = [];
    for (let j = 0; j < 3; j++) {
      const r15 = 0.4 + N() * 0.9, pos = Math.max(0, Math.min(100, 55 + r15 * 15 + N() * 20)), valX = Math.exp(0.3 + N() * 0.6);
      const parts = { TARO: half(0.7 * r15 + N() * 0.8), DIANA: half(N()), NOVA: U() < 0.15 ? half(N()) : 0, LEVI: half(N() * 0.6), VIBE: U() < 0.2 ? half(N()) : mood, TAPE: half(N() * 1.1), Q: +(0.5 + N() * 0.8).toFixed(2) };
      cs.push({ parts, rk: { r15: +r15.toFixed(2), pos: Math.round(pos), valX: +valX.toFixed(2) }, y: mkt + 0.10 * parts.TAPE + 0.07 * parts.DIANA + 0.05 * parts.Q - 0.15 * r15 - 0.4 * pos / 100 - 0.15 * Math.log2(valX) + N() * 0.75 });
    }
    const ctr = fxCenter(cs.map(c => c.rk));
    cs.forEach((c, j) => {
      const total = +(AGS.reduce((t, a) => t + Wa(a) * c.parts[a], 0) + c.parts.Q * (W.Q?.w ?? 0.5) + chaseAdj(c.rk, W, ctr)).toFixed(2);
      const row = { src: 'TEAM', at, market: 'KRW-' + j, total, need: 1, parts: c.parts, rk: c.rk, xr: null };
      list.push(row); pend.push({ m, row, y: c.y });
    });
    if (list.length > 500) list.splice(0, list.length - 500);
  }
  return { flips, onPct: Math.round(onN / seen * 100), oldOff };
}
test('🔁 학습이 진짜로 나은 세상: 켜졌다 꺼졌다 안 함 (예전 식은 자기 자신과 비교해 자주 꺼짐)', () => {
  const nu = loopWorld(600, 7, 'new'), old = loopWorld(600, 7, 'old');
  assert.ok(nu.oldOff > 0, '학습 공식이 도는 동안 예전 식이면 꺼졌을 시험이 있음');
  assert.ok(nu.flips <= 4 && nu.onPct >= 80, JSON.stringify(nu));
  assert.ok(old.flips >= 3 * Math.max(1, nu.flips) && old.onPct < nu.onPct, JSON.stringify({ nu, old }));
});
