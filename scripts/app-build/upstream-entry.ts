// 아이폰 앱이 쓰는 원본 오픈소스 코드. 파일은 고치지 않고 그대로 묶습니다 (scripts/app-build/build.sh).
// TradingAgents (Apache-2.0) — 지표·리스크 계산
export { indicatorsOf, factsOf, crossingsOf, INDICATOR_NAMES } from '../../vendor/TradingAgents/src/compute/indicators.ts';
export { riskOf, relativeOf } from '../../vendor/TradingAgents/src/compute/risk.ts';
// Munder Difflin (MIT) — 비밀값 가리기, 서킷 브레이커, 결재 요청 판정, 보관 정리
export { redactSecrets } from '../../vendor/munder-difflin/src/shared/redactSecrets.ts';
export { CircuitBreaker } from '../../vendor/munder-difflin/src/main/breaker.ts';
export { openQuestion, askClosed, waitsOnHuman } from '../../vendor/munder-difflin/src/shared/humanAsk.ts';
export { planTrim } from '../../vendor/munder-difflin/src/shared/retention.ts';
