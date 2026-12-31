// 📋 v176 증명 전체 기준 (코드 · AI 0원): 여러 장치가 같이 증명을 보면 "하나라도 운으로 켜질" 확률이 커짐 → 더 사게 하는 장치끼리 유의수준을 나눔
//  왜: 장치 하나는 180일 동안 날마다 다시 봐도 운으로 켜질 확률이 약 2~5% (차이 없는 세계 모의). 그런 장치가 12개면 하나라도 켜질 확률 약 30%
//  방법 (Holm 방식 나누기): 더 사게 하는 장치(매수↑ · 크기↑)는 기준 t = max(자기 기준, t(한쪽 p FAM.a ÷ K ÷ m, 날짜 − 1))
//   · K = ⚙ 끔이 아닌 더 사게 하는 장치 수 (그림자도 셈: 그림자에서 증명된 것은 ⚙ 자동으로 바꾸면 바로 켜지니까) − 켜진 뒤 시험 기간을 넘긴 장치 수 (Holm: 이미 증명된 것은 빠짐) · 최소 1
//   · m = 장치 안에서 따로 증명하는 칸 수 (회색 구간 분위기 3개 · 조합 3개 · 장면 예전/새 2개 …): 장치 몫을 다시 나눔
//   · 덜 사게 하는 장치(🛑 브레이크 · 🕒 시간대 쉼 · 💸 비용 문턱 · 🔺 김프 벌점 · 🔍 다인)는 그대로 (운으로 켜져도 거래가 조금 줄 뿐)
//  시험 기간 (probation): 더 사게 하는 장치가 켜진 뒤 새 날짜 5~20일 동안 그 뒤 성적 평균이 + 가 아니면 바로 끔
//  (🎯🔍 v226.19 유진 1시간 교체 · 다인 규칙 끄기 · 다인 회색 ×0.5 → 23개 · ✂ v226.26 스캘핑 나눠 사기 → 24개 · ⚡ v226.35 코인니스 속보 → 25개 · 많을수록 장치마다 더 엄격)
//  FAM.a 0.006 은 모의로 고름 (tests/app/levers.test.mjs): 17개(🛡 보호 장치 풀기 · 🔧 v176 검사 · 🎯 v179 기대 수익 관문 · 🏆 v180 토너먼트 · 🤝 v182 합의 가점 · 🐘 v186 큰 코인 4시간 · 🐘 v187 큰 코인 나눠 사기 · 📊 v190 차트 특징 · 🗳 v226.12 다수결 크기 포함 → 20개) 다 켬 · 차이 없는 세계 180일 → 하나라도 켜질 확률 ≈ 8% (≤ 10%)
//  K 는 엔진이 10분마다 levers.js leverSync 로 정함 · 정하기 전엔 가장 엄격한 값(전부 = FAM.all)
import { tCrit } from './numbers.js';

export const FAM = { a: 0.006, all: 25, tMin: 2, probMin: 5, probMax: 20 };
let famKv = null, famAt = 0;
export const famK = () => (Number.isFinite(famKv) && famKv >= 1 ? famKv : FAM.all);
export const famInfo = () => ({ K: famK(), at: famAt, set: famKv != null });
export function setFamK(K, now = Date.now()) { famKv = K != null && Number.isFinite(+K) ? Math.max(1, Math.min(FAM.all, Math.round(+K))) : null; famAt = now; return famK(); }
// 장치 하나 몫의 한쪽 p (m: 장치 안 칸 수)
export const famP = (K = famK(), m = 1) => FAM.a / Math.max(1, K) / Math.max(1, m);
// 더 사게 하는 장치의 t 기준: base = 자기 기준 (숫자 또는 B → 숫자) · B = 날짜(또는 칸) 수 · K · m
export function riskCrit(B, base = FAM.tMin, m = 1, K = famK()) {
  const b = typeof base === 'function' ? base(B) : base;
  const f = B >= 2 ? tCrit(famP(K, m), B - 1) : null;
  return Math.max(Number.isFinite(+b) ? +b : 99, f ?? 0, FAM.tMin); // 날짜 2개 미만이면 자기 기준 그대로 (t 가 없어 어차피 못 넘음)
}
// 시험 기간으로 끌 때 한 줄
export const probText = (name, B, m) => `📋 ${name} 끔 (켠 뒤 시험 기간): 켠 뒤 새 날짜 ${B}일 평균 ${m == null ? '—' : `${m > 0 ? '+' : m < 0 ? '−' : ''}${Math.abs(+(+m).toFixed(2))}`}% → 예전대로 (다시 증명하면 켜요)`;
// 시험 기간: 켜진 뒤 새 날짜 B 일 · 그 뒤 평균 mean → 끌까? (5~20일 안에서만 · 그 뒤엔 장치 자기 끄기 규칙)
export const probFail = (B, mean) => Number.isFinite(+B) && B >= FAM.probMin && B <= FAM.probMax && !(mean > 0);
// 🔧 v176 검사: 시험 기간 창 = 켠 뒤 처음 FAM.probMax 개 날짜만 (앱이 오래 꺼져 있다 켜져도 그 20일은 꼭 한 번 봄 · 날짜가 20을 넘어 시험을 건너뛰던 것)
//  xs 항목 · dayOf(항목) → 'YYYY-MM-DD' · 20일 다 채우고 평균 + 면 통과 (probPassed: 📋 K 에서 빠질 수 있음)
export function probWin(xs, dayOf) {
  const ds = new Set([...new Set((xs || []).map(dayOf).filter(Boolean))].sort().slice(0, FAM.probMax));
  return (xs || []).filter(x => ds.has(dayOf(x)));
}
export const probPassed = (B, mean) => Number.isFinite(+B) && B >= FAM.probMax && mean > 0;
// 🔧 v176 검사: 켜진 동안 끄기 검사 기준은 켤 때 K(k)로 고정 (다른 장치를 ⚙ 로 바꿔 K 가 바뀌어도 자기 근거로만 꺼짐)
//  k 없음 = v176 전에 켜진 것 → 그때 기준(자기 기준 base) 그대로
export const heldCrit = (B, base, m = 1, k = null) => (Number.isFinite(+k) && +k >= 1 ? riskCrit(B, base, m, +k) : Math.max(Number.isFinite(+(typeof base === 'function' ? base(B) : base)) ? +(typeof base === 'function' ? base(B) : base) : 99, FAM.tMin));
