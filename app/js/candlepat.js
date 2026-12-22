// 🕯 v196 캔들 패턴 (technicalindicators v3.1.0 · MIT · app/vendor/candles.mjs) → 📐 자리 확인 가점·감점
//  봉 i 까지 마지막 5봉만 넘김 (미래 봉 없음) · 오름 패턴은 지지 근처일 때만 · 내림 패턴은 저항 근처일 때만 셈
//  가점: 1년 시험(5분봉 90일)에서 그 패턴 조건부 성적이 비용 뺀 뒤 +이고 기준선보다 나으며 30번↑ (전체 코인 합) 일 때만
//    무게 = min(0.15, max(0.03, (평균 − max(0, 기준선 평균)) × 0.5)) · 아니면 0
//  감점: 저항 근처 내림 패턴 → 기대 수익 −0.1%p (감점은 증명 없이 늘 · 덜 사게만 함)
import { PATTERNS } from '../vendor/candles.mjs';

export const CP = Object.freeze({ minN: 30, wMin: 0.03, wMax: 0.15, wK: 0.5, bearPen: 0.1, nearA: 0.5 });
export const BULL = Object.freeze(['bullishengulfingpattern', 'bullishharami', 'bullishharamicross', 'morningstar', 'morningdojistar', 'piercingline', 'threewhitesoldiers',
  'bullishhammerstick', 'bullishinvertedhammerstick', 'hammerpattern', 'hammerpatternunconfirmed', 'tweezerbottom', 'dragonflydoji', 'bullishmarubozu', 'abandonedbaby', 'downsidetasukigap']);
export const BEAR = Object.freeze(['bearishengulfingpattern', 'bearishharami', 'bearishharamicross', 'eveningstar', 'eveningdojistar', 'darkcloudcover', 'threeblackcrows',
  'hangingman', 'hangingmanunconfirmed', 'shootingstar', 'shootingstarunconfirmed', 'tweezertop', 'gravestonedoji', 'bearishmarubozu', 'bearishhammerstick', 'bearishinvertedhammerstick']);
export const NEUTRAL = Object.freeze(['doji', 'bullishspinningtop', 'bearishspinningtop']);
export const CP_KO = Object.freeze({
  bullishengulfingpattern: '상승 장악형', bullishharami: '상승 잉태형', bullishharamicross: '상승 십자 잉태형', morningstar: '샛별형', morningdojistar: '십자 샛별형', piercingline: '관통형',
  threewhitesoldiers: '적삼병', bullishhammerstick: '망치(양)', bullishinvertedhammerstick: '역망치(양)', hammerpattern: '망치형(확인)', hammerpatternunconfirmed: '망치형', tweezerbottom: '집게 바닥',
  dragonflydoji: '잠자리 도지', bullishmarubozu: '장대 양봉', abandonedbaby: '버려진 아기', downsidetasukigap: '하락 타스키 갭',
  bearishengulfingpattern: '하락 장악형', bearishharami: '하락 잉태형', bearishharamicross: '하락 십자 잉태형', eveningstar: '석별형', eveningdojistar: '십자 석별형', darkcloudcover: '먹구름형',
  threeblackcrows: '흑삼병', hangingman: '교수형(확인)', hangingmanunconfirmed: '교수형', shootingstar: '유성형(확인)', shootingstarunconfirmed: '유성형', tweezertop: '집게 천장',
  gravestonedoji: '비석 도지', bearishmarubozu: '장대 음봉', bearishhammerstick: '망치(음)', bearishinvertedhammerstick: '역망치(음)',
  doji: '도지', bullishspinningtop: '팽이(양)', bearishspinningtop: '팽이(음)',
});
// 봉 i 에서 맞은 패턴 이름 (오름·내림 따로) · 봉 5개 미만이면 빈 것
export function patternsAt(S, i) {
  const out = { bull: [], bear: [] };
  if (!(i >= 4)) return out;
  const sl = a => Array.from(a.subarray ? a.subarray(i - 4, i + 1) : a.slice(i - 4, i + 1));
  const base = { open: sl(S.o), high: sl(S.h), low: sl(S.l), close: sl(S.c) };
  const run = name => { try { return !!PATTERNS[name]?.({ open: base.open.slice(), high: base.high.slice(), low: base.low.slice(), close: base.close.slice() }); } catch { return false; } }; // 패턴마다 필요한 봉 수만큼 끝에서 씀
  for (const n of BULL) if (run(n)) out.bull.push(n);
  for (const n of BEAR) if (run(n)) out.bear.push(n);
  return out;
}
// 패턴 무게표: 시험 성적 { [name]: [n, 이긴 수, 합, 이익 합, 손실 합] } (전체 코인 합) · 기준선 평균 bm → { name: w }
export function patWeights(stats = {}, bm = 0) {
  const out = {};
  for (const n of BULL) {
    const a = stats[n]; if (!a || !(a[0] >= CP.minN)) continue;
    const m = a[2] / a[0], edge = m - Math.max(0, Number.isFinite(bm) ? bm : 0);
    if (m > 0 && edge > 0) out[n] = +Math.min(CP.wMax, Math.max(CP.wMin, edge * CP.wK)).toFixed(3);
  }
  return out;
}
