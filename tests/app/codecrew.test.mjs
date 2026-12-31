// 🔢 코드 직원: 재윤 · 헌재 · 민재(그림자) · 성안 · 리스크 팀
import test from 'node:test';
import assert from 'node:assert/strict';
import { dianaItem, leviItem, taroItem, blitzPlan, blitzWait, riskFind, riskTeamCode } from '../../app/js/codecrew.js';
import { koNames, nameOf } from '../../app/js/names.js';

const P = (o = {}) => ({ market: 'KRW-A', name: '에이', ticker: { price: 1000, chg24h: 1 }, f: { atrPct: 1 }, ...o });

const SOK = { ok: true, why: '순위 맞힘' }; // 🧭 v171 장면 순위 증명됨 (장면 근거를 쓰는 예전 시험)

test('재윤(수급): 돈 몰림 +, 호가 차이 · 돈 빠짐 · 김프 과열 − (호가 쏠림은 하준이 봄)', () => {
  assert.equal(dianaItem(P({ book: { imbalance: 0.4, spreadPct: 0.05 }, sf: { value5mVsAvg: 2.5, ret5m: 0.4 } })).score, 1);
  assert.equal(dianaItem(P({ book: { imbalance: -0.5, spreadPct: 0.4 }, sf: { value5mVsAvg: 3, ret5m: -0.5 } })).score, -1.5);
  const k = dianaItem(P({ kimchi: 4, sf: { value5mVsAvg: 1, ret5m: 0 } }), 1);
  assert.equal(k.score, -0.5); assert.match(k.evidence[0], /김프 4%/);
  assert.equal(dianaItem(P()).score, 0);
});

test('헌재(파생): 롱 과열 −, 숏 과열·테이커 매수 +, 선물 없으면 0', () => {
  assert.equal(leviItem(P()).score, 0);
  assert.equal(leviItem(P({ deriv: { fundingPct: 0.12, longShortRatio: 3 } })).score, -2);
  assert.equal(leviItem(P({ deriv: { fundingPct: -0.05, takerBuySell4h: 1.2 } })).score, 1);
  assert.equal(leviItem(P({ deriv: { fundingPct: 0.01 } })).score, 0);
});

test('민재 코드 그림자: 힘·거래대금 +, 과열·꼭대기·하락 추세 −', () => {
  const up = taroItem(P({ sf: { ret15m: 0.6, ret5m: 0.3, upBars10m: 7, value5mVsAvg: 2, posIn60mRangePct: 70, m5: { aboveEma20: true, macdHist: 1, rsi14: 60 } } }));
  assert.equal(up.score, 2);
  const top = taroItem(P({ f: { trend1h: 'down' }, sf: { ret15m: 2, ret5m: 1, upBars10m: 3, value5mVsAvg: 1, posIn60mRangePct: 98, m5: { aboveEma20: false, macdHist: -1, rsi14: 80 } } }));
  assert.equal(top.score, -2);
  assert.equal(nameOf('TARO_CODE'), '민재(코드)');
  assert.equal(koNames('TARO_CODE · TARO'), '민재(코드) · 민재');
});

test('성안(계획): 시완 손절 · 박스 돌파면 박스 상단 아래 · 목표 손절×1.7 이상', () => {
  let p = blitzPlan(P({ sim: { stopPct: 0.8, targetPct: 1.2 } }), true);
  assert.deepEqual([p.stop_price, p.target_price, p.size_pct], [992, 1013.6, 100]);
  p = blitzPlan(P({ sim: { stopPct: 0.6, targetPct: 1.2, breakout: { boxHi: 991 } } }), true); // 박스 상단 991 → 손절 0.5%대 아래
  assert.equal(p.stop_price, 989.018); assert.match(p.rationale, /박스 상단/);
  p = blitzPlan(P({ sim: { stopPct: 3 } }), true); // 손절은 1.2%까지만
  assert.equal(p.stop_price, 988);
  p = blitzPlan(P({ f: { atrPct: 1 } }), false);
  assert.deepEqual([p.stop_price, p.target_price], [985, 1030]);
});

test('성안(대기 작전): 바로 위 저항 → 1시간 고점 위 돌파, 꼭대기 추격 → VWAP 눌림', () => {
  const pk = P({ sf: { hi60m: 1005, vsVwap60mPct: 0.6, m5: { atrPct: 0.4 } } });
  assert.equal(blitzWait(pk, ['resistance'], true).breakout_price, 1006);
  const w = blitzWait(pk, ['chasing_top'], true);
  assert.equal(w.breakout_price, 0); assert.equal(w.wait_price, 994.036); assert.match(w.rationale, /VWAP/);
  // VWAP가 너무 멀면 ATR 1.5배 아래
  assert.equal(blitzWait(P({ sf: { hi60m: 1000, vsVwap60mPct: 5, m5: { atrPct: 0.4 } } }), ['chasing_top'], true).wait_price, 994);
});

test('리스크 팀(코드): 같은 점검표를 보되 각자 다른 곳을 봐서 의견이 갈림', () => {
  // 위험 0개인 조용한 장면: 예전엔 셋 다 ×1 → 이제 태오(상승 힘)·서진(손익 비율)·민호(손실 요인)가 각자 다름
  const calm = P({ sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1.2, ret60m: 0.5, m5: { aboveEma20: true, rsi14: 55, atrPct: 0.8 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct: 60 } });
  const env = { plan: { stop_price: 994, target_price: 1012 }, rt: 0.18, btc15: -0.6, dayRealized: -3000, riskKRW: 5000 };
  const c = riskTeamCode(calm, true, false, env);
  assert.deepEqual(Object.values(c).map(v => v.approve), [true, true, true]);
  assert.deepEqual([c.AGGR.size_multiplier, c.NEUT.size_multiplier, c.CONS.size_multiplier], [0.9, 0.6, 0.4]);
  assert.ok(new Set(Object.values(c).map(v => v.view)).size === 3, '말도 셋 다 다름');
  assert.ok(c.AGGR.calc.some(x => /상승 힘 합계 1점/.test(x)));
  assert.ok(c.NEUT.calc.some(x => /\(1.2 − 0.18\) ÷ \(0.6 \+ 0.18\) = 1.31 : 1/.test(x)));
  assert.ok(c.CONS.calc.some(x => /BTC 15분 -0.6% .* → −0.15/.test(x)));
  assert.ok(c.CONS.calc.some(x => /△ 아슬 · BTC 15분/.test(x)), '아슬아슬도 표에 보임');
  // 🚀 위험 0 + 상승 힘 강함 → 태오도 ×1 까지 (v228.218)
  const hot = P({ sf: { ret15m: 0.6, ret5m: 0.3, posIn60mRangePct: 70, value5mVsAvg: 2.4, ret60m: 1, m5: { aboveEma20: true, rsi14: 62 } }, book: { imbalance: 0.35, spreadPct: 0.05 }, tape: { buyPct: 72 }, sim: { breakout: { upPct: 0.3, volX: 2, late: false } } });
  const h = riskTeamCode(hot, true, false, { plan: { stop_price: 994, target_price: 1020 }, rt: 0.18 });
  assert.equal(h.AGGR.size_multiplier, 1); assert.equal(h.NEUT.size_multiplier, 1); assert.equal(h.CONS.size_multiplier, 1);
  // 손익 비율이 1 밑이면 서진은 반대
  assert.equal(riskTeamCode(hot, true, false, { plan: { stop_price: 990, target_price: 1008 }, rt: 0.18 }).NEUT.approve, false);
  // 위험이 걸리면: 태오는 버티고, 서진·민호는 반대
  const bad = P({ sf: { ret15m: 2.5, ret5m: 1.2, posIn60mRangePct: 97, value5mVsAvg: 1, ret60m: 3, m5: { aboveEma20: true, rsi14: 70 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct: 35 } });
  assert.deepEqual(riskFind(bad, true).map(x => x.code), ['sell_pressure', 'chasing_top']);
  const t = riskTeamCode(bad, true);
  assert.deepEqual([t.AGGR.approve, t.NEUT.approve, t.CONS.approve], [true, false, false]);
  assert.deepEqual(t.CONS.risk_codes, ['sell_pressure', 'chasing_top']);
  assert.ok(t.AGGR.size_multiplier > t.NEUT.size_multiplier && t.NEUT.size_multiplier > t.CONS.size_multiplier);
  assert.match(t.CONS.premortem, /시장가 매수 35%/);
  // BTC 15분 −1% 이하면 공통 점검표에 BTC 급락이 걸림
  assert.ok(riskFind(calm, true, { btc15: -1.2 }).some(x => x.code === 'btc_drop'));
  // ⭐ 압도적 점수면 민호도 반대 대신 크기만 줄임
  assert.equal(riskTeamCode(bad, true, true).CONS.approve, true);
});

test('서진(손익 비율 v154): 최소 손절 계획(0.5%·0.85%)은 기대 수익이 플러스면 반대 안 함 · 확실히 나쁜 계획은 그대로 반대', () => {
  const calm = P({ sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1.2, ret60m: 0.5, m5: { aboveEma20: true, rsi14: 55, atrPct: 0.4 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct: 60 } });
  const plan = { stop_price: 995, target_price: 1008.5 }; // 성안 최소 손절 계획: 손절 0.5% · 목표 0.5×1.7 = 0.85%
  const sim = (ev, base = -0.18) => ({ knn: { n: 60, ev, calN: 0, baseEv: -0.2 }, stopMap: { rows: [{ stop: 0.5, target: 0.85, ev: base }, { stop: 0.7, target: 1.19, ev: -0.1 }] } });
  // 왕복 0.18이면 비율 0.99, 수수료 관문과 같은 비용(호가 차이 0.05 포함 0.23)이면 0.85 → 둘 다 0.8~1 구간
  for (const [rt, rr] of [[0.18, 0.99], [0.23, 0.85]]) {
    const ok = riskTeamCode({ ...calm, sim: sim(0.12) }, true, false, { plan, rt, scene: SOK }).NEUT;
    assert.equal(ok.approve, true, ok.view);
    assert.match(ok.view, new RegExp(`손익 비율 ${rr} : 1로 1이 조금 안 되지만`));
    assert.ok(ok.calc.some(x => /비슷한 장면\(비용 뺀 평균\)을 봄: 60번 \+0.12% \(🧭 순위 맞힘\) → 플러스라 찬성/.test(x)), ok.calc.join('\n'));
    assert.equal(ok.size_multiplier, 0.5); // 비율이 1 밑이라 크기는 작게
    // 비슷한 장면이 마이너스·0이면 반대 (v154 리뷰: 장면 근거가 없으면 ×0.5로 찬성)
    const neg = riskTeamCode({ ...calm, sim: sim(-0.05, 0.3) }, true, false, { plan, rt, scene: SOK }).NEUT; // 거리표가 플러스여도 비슷한 장면이 우선
    assert.equal(neg.approve, false); assert.match(neg.risk_evidence, /기대 수익 -0.05%/);
    assert.equal(riskTeamCode({ ...calm, sim: sim(0) }, true, false, { plan, rt, scene: SOK }).NEUT.approve, false);
    const none = riskTeamCode(calm, true, false, { plan, rt, scene: SOK }).NEUT;
    assert.equal(none.approve, true, none.view); assert.equal(none.size_multiplier, 0.5);
  }
  // 3일 거리표 줄은 '아무 때나 샀다면'이라 근거로 안 씀 (마이너스여도 반대 안 함)
  const noKnn = ev => ({ stopMap: { rows: [{ stop: 0.5, target: 0.85, ev }, { stop: 0.7, target: 1.19, ev: -0.3 }] } });
  assert.equal(riskTeamCode({ ...calm, sim: noKnn(0.04) }, true, false, { plan, rt: 0.23 }).NEUT.approve, true);
  assert.equal(riskTeamCode({ ...calm, sim: noKnn(-0.2) }, true, false, { plan, rt: 0.23 }).NEUT.approve, true);
  // 확실히 나쁜 계획(비율 0.8 미만)은 근거가 플러스여도 반대
  const bad = riskTeamCode({ ...calm, sim: sim(0.3) }, true, false, { plan: { stop_price: 995, target_price: 1007 }, rt: 0.18 }).NEUT; // (0.7−0.18)÷(0.5+0.18) = 0.76
  assert.equal(bad.approve, false); assert.match(bad.risk_evidence, /손익 비율 0.76:1/);
  assert.equal(riskTeamCode({ ...calm, sim: sim(0.3) }, true, false, { plan, rt: 0.3, scene: SOK }).NEUT.approve, false); // 비용 0.3이면 0.69
  // 비율 1 이상은 예전과 같음 (기대 수익을 안 봄)
  const fine = riskTeamCode({ ...calm, sim: sim(-0.3) }, true, false, { plan: { stop_price: 994, target_price: 1012 }, rt: 0.18 }).NEUT;
  assert.equal(fine.approve, true); assert.ok(!fine.calc.some(x => /비용 뺀 평균\)을 봄/.test(x)));
});

test('서진(v154 리뷰): 성안이 세운 계획은 실제 비용(0.18~0.32%)에서도 후보와 상관없이 반대하지 않음 · 거리표 줄은 근거 아님 · 나쁜 계획·마이너스 장면은 반대', async () => {
  const { RISK_K } = await import('../../app/js/codecrew.js');
  const { FEE_GATE } = await import('../../app/js/engine.js');
  assert.equal(RISK_K.rrMinNet, FEE_GATE.minNet, '수수료 관문과 같은 최소 순수익');
  const pick = (stop, rt, sim = {}) => P({ sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1.2, ret60m: 0.5, m5: { aboveEma20: true, rsi14: 55, atrPct: 0.45 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct: 60 },
    sim: { scalp: true, stopPct: stop, targetPct: +Math.max(stop * 1.7, rt * 3).toFixed(2), atr5: 0.45, stopMap: { rows: [0.5, 0.7, 0.9, 1.2].map(s => ({ stop: s, target: +(s * 1.7).toFixed(2), ev: -rt })) }, ...sim } });
  // 손절 배수 1 · 1.25 (주인 설정), 시완 손절 0.5~1.2%, 비용 0.18~0.32% → 비슷한 장면이 없으면 모두 찬성 (비율 1 밑이면 ×0.5)
  for (const stopX of [1, 1.25]) for (const rt of [0.18, 0.23, 0.26, 0.3, 0.32]) for (const stop of [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2]) {
    const p = pick(stop, rt), plan = blitzPlan(p, true, { stopX, tgtX: 1 }), v = riskTeamCode(p, true, false, { plan, rt, scene: SOK }).NEUT;
    assert.equal(v.approve, true, `stopX ${stopX} · 비용 ${rt} · 손절 ${stop}: ${v.view}`);
    if (/1이 조금 안 되지만/.test(v.view)) { assert.equal(v.size_multiplier, 0.5); assert.ok(v.calc.some(x => /없음 → ×0.5로 찬성 · 3일 거리표 .* 판단엔 안 씀/.test(x)), v.calc.join('\n')); }
  }
  // 같은 계획이라도 후보의 비슷한 장면에 따라 갈림: 비용 0.3 · 손절 0.6 (비율 0.8 밑)
  const p0 = pick(0.6, 0.3), plan = blitzPlan(p0, true, { stopX: 1, tgtX: 1 });
  const vote = knn => riskTeamCode({ ...p0, sim: { ...p0.sim, knn } }, true, false, { plan, rt: 0.3, scene: SOK }).NEUT;
  assert.equal(vote({ n: 40, ev: 0.06, calN: 0 }).approve, true);
  const neg = vote({ n: 40, ev: -0.04, calN: 0 });
  assert.equal(neg.approve, false); assert.match(neg.risk_evidence, /비슷한 장면 기대 수익 -0.04%/);
  // 확실히 나쁜 계획: 성안 바닥(목표 max(손절×1.7, 비용×3))보다 나쁘고 0.8 미만이면 장면이 플러스여도 반대
  const good = { knn: { n: 40, ev: 0.3, calN: 0 } };
  const bad = riskTeamCode(pick(0.6, 0.3, good), true, false, { plan: { stop_price: 994, target_price: 1009 }, rt: 0.3 }).NEUT; // (0.9−0.3)÷(0.6+0.3) = 0.67 < 바닥 (1.02−0.3)÷0.9 = 0.8
  assert.equal(bad.approve, false); assert.match(bad.risk_evidence, /다인 바닥 0.8:1보다 나쁨/);
  assert.equal(riskTeamCode(pick(0.5, 0.18, good), true, false, { plan: { stop_price: 995, target_price: 1003 }, rt: 0.18 }).NEUT.approve, false); // 수수료 빼면 0.12% · 비율 0.18
  assert.equal(riskTeamCode(pick(0.5, 0.32, good), true, false, { plan: { stop_price: 995, target_price: 1004 }, rt: 0.32 }).NEUT.approve, false); // 수수료 빼면 0.08% (0.1% 미만)
});
