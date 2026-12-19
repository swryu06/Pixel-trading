// 🔢 코드 직원: 재윤 · 헌재 · 민재(그림자) · 성안 · 리스크 팀
import test from 'node:test';
import assert from 'node:assert/strict';
import { dianaItem, leviItem, taroItem, blitzPlan, blitzWait, riskFind, riskTeamCode } from '../../app/js/codecrew.js';
import { koNames, nameOf } from '../../app/js/names.js';

const P = (o = {}) => ({ market: 'KRW-A', name: '에이', ticker: { price: 1000, chg24h: 1 }, f: { atrPct: 1 }, ...o });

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
  // 🚀 위험 0 + 상승 힘 강함 → 태오만 ×1.2
  const hot = P({ sf: { ret15m: 0.6, ret5m: 0.3, posIn60mRangePct: 70, value5mVsAvg: 2.4, ret60m: 1, m5: { aboveEma20: true, rsi14: 62 } }, book: { imbalance: 0.35, spreadPct: 0.05 }, tape: { buyPct: 72 }, sim: { breakout: { upPct: 0.3, volX: 2, late: false } } });
  const h = riskTeamCode(hot, true, false, { plan: { stop_price: 994, target_price: 1020 }, rt: 0.18 });
  assert.equal(h.AGGR.size_multiplier, 1.2); assert.equal(h.NEUT.size_multiplier, 1); assert.equal(h.CONS.size_multiplier, 1);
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
