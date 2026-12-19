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

test('📐 학습: 같은 회의 안에서 비교(시장 흐름 뺌) → 하준 무게↑ 민재↓ · 시험 통과하면 섞어 씀 · 적으면 안 씀', () => {
  const few = learnWeights(fake(20));
  assert.equal(few.apply, false); assert.match(few.why, /120/);
  const L = learnWeights(fake(150));
  assert.equal(L.n, 450); assert.ok(L.apply, L.why);
  assert.ok(L.rNew > L.rOld, `${L.rNew} > ${L.rOld}`);
  assert.ok(L.learned.TAPE > L.learned.TARO, JSON.stringify(L.learned));
  const ag = { TAPE: { n: 20, w: 1 }, TARO: { n: 20, w: 1 } };
  const w = teamWeights({}, ag, L);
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
