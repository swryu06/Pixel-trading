// ⚙ v177 설정 화면 정리: index.html 의 설정 칸(이름·값·기본값·저장 방식)은 그대로 두고,
//  화면에서만 7개 묶음(접기)으로 옮기고 · 짧은 이름 + 회색 한 줄 · 기본값과 다르면 '바뀜' 점 · 찾기 · 저장 안 한 변경 수를 보여 줌.
//  저장·불러오기는 예전처럼 main.js(fillForm · onsubmit)가 form.elements 로 함 → 칸을 어디로 옮겨도 그대로 동작.
import { DEFAULT_SETTINGS } from './store.js';
import { STF_AM } from './stf.js'; // 🧠 v228.76 1층 모델 칸
import { MACRO_2027 } from './macro.js';

export const GROUPS = [
  { id: 'main', t: '⭐ 자주 쓰는 설정' },
  { id: 'conn', t: '🔑 연결' },
  { id: 'base', t: '💰 기본' },
  { id: 'safe', t: '🛡 안전장치' },
  { id: 'crew', t: '👥 직원·AI' },
  { id: 'proof', t: '🧪 자동 증명 장치', note: '증명되기 전엔 아무것도 안 바뀌어요. 기록(그림자)으로 먼저 채점하고, 여러 날 확실할 때만 켜져요.' },
  { id: 'rules', t: '🔧 세부 매매 규칙' },
  { id: 'tg', t: '✈️ 텔레그램 알림', note: '매수·매도·위험을 텔레그램으로. 봇 토큰·채팅 ID 는 이 폰에만 저장 (백업에 안 넣음).' },
  { id: 'backup', t: '💾 백업' },
];
// 🧹 v228.272 설정 정리: 아래 칸만 ⭐ 로 모으고 · ADV 묶음은 🔧 고급 안으로 (칸 이름·값·저장은 그대로 · 찾기는 고급 안까지)
export const MAIN = ['mode', 'capitalKRW', 'maxPositionPct', 'maxOpen', 'maxTradesPerDay', 'dailyLossPct', 'riskPerTradePct', 'aiDailyBudgetKRW', 'minConfidence', 'analysisEveryMin', 'deskMode', 'huntMode', 'office3d', 'sound', 'autoSleepMin'];
export const ADV = ['base', 'safe', 'crew', 'proof', 'rules'];
export const groupIn = n => (MAIN.includes(n) ? 'main' : FIELDS[n]?.[0] || 'rules');
const AMS = { ACE: '승우 · 최종 결정', ZEN: '📝 다인 계획 AI (기본 끔)', NOVA: '기찬 · 뉴스', TARO: '민재 · 차트', DIANA: '재윤 · 수급', VIBE: '영민 · 심리', LEVI: '헌재 · 파생', BULL: '강혁 · 매수론', BEAR: '동헌 · 반대론', BLITZ: '옛 계획 칸 (안 씀)', AGGR: '태오 · 리스크', NEUT: '서진 · 리스크', CONS: '민호 · 리스크' }; // 🐞 v228.16 다인 계획 이름 · 옛 계획 칸(BLITZ)은 index.html 에서 숨김 (화면 줄 안 만듦) · 👥 v228.89 없어진 직원 이름은 안 보임
// 👥 v228.89 직원 모델 칸 회색 한 줄 (agents.js 그대로: 토론은 1층 칸이 아니면 DP Haiku · 리스크는 Haiku 위원회 → 칸 모델은 코드 직원·위원회가 꺼진 옛 길만)
const AMH = { BULL: '토론은 늘 Haiku (AI 비용) · 칸 모델은 안 씀', BEAR: '토론은 늘 Haiku (AI 비용) · 칸 모델은 안 씀', AGGR: '회의는 Haiku 위원회 (AI 비용) · 칸 모델은 옛 길', NEUT: '회의는 Haiku 위원회 (AI 비용) · 칸 모델은 옛 길', CONS: '회의는 Haiku 위원회 (AI 비용) · 칸 모델은 옛 길', ZEN: "'다인 AI 계획' 켤 때만 · AI 비용" };
// 칸 이름 → [묶음, 짧은 이름, 회색 한 줄] (순서 = 화면 순서)
export const FIELDS = {
  // 🔑 연결
  claudeKey: ['conn', 'Claude API Key', 'AI 직원이 쓰는 키 · 이 폰에만 저장'],
  bithumbKey: ['conn', '빗썸 Access Key', '자동 주문(실전)에만 필요 · 이 폰에만 저장'],
  bithumbSecret: ['conn', '빗썸 Secret Key', '출금 권한은 꼭 끄세요'],
  relayKey: ['conn', '서버 비밀번호', '자동 생성 · 설치 스크립트에 들어 있어요'],
  relayIP: ['conn', '서버 고정 IP', 'AWS 전달 서버 주소 (예: 3.38.120.15)'],
  vdCap: ['conn', '📶 기록 받기 한도', '서버 기록을 폰이 하루 받는 양'],
  srvMode: ['conn', '☁️ 서버 보기', '서버가 매매 · 이 폰은 보기·조종만 (근무·텔레그램 쉼)'],
  // 💰 기본
  mode: ['base', '거래 방식', '가상 · 직접 주문(알림) · 자동 주문(실전)'],
  style: ['base', '보유 스타일', '20분 스캘핑 또는 몇 시간 단타'],
  capitalKRW: ['base', '맡길 돈 (원)', '이 앱이 쓰는 전체 금액 · 가상 시작 잔고'],
  maxPositionPct: ['base', '한 코인 최대 비중 %', '한 번에 사는 금액의 상한'],
  maxOpen: ['base', '동시 보유 최대', '한 번에 들고 있을 코인 수'],
  aiDailyBudgetKRW: ['base', 'AI 하루 한도 (원)', '넘으면 그날 AI 회의를 쉬어요'],
  stockMock: ['base', '📈 주식 모의매매', 'v1.0 30:50:20 · 마감 뒤 코드로만 · 모의만'], // 📈 v228.172 · v228.173
  stockMockCapUSD: ['base', '📈 주식 모의 시작 돈 ($)', '첫 입금 · 처음 살 때까지만 바뀜'], // 📈 v228.172
  stockSwingMode: ['base', '🎯 주식 스윙 종목', 'NVDL 100% 또는 NVDL/TSLL 반반'], // 📈 v228.173
  stockLockMode: ['base', '🔒 주식 수익 확정', '레버리지 80%↑ → 70% 까지 VOO 로'], // 📈 v228.173
  stockDcaDay: ['base', '🔁 주식 자동 적립 날', '매달 그날 뒤 첫 마감 확인에 한 번 (1~28)'], // 📈 v228.173
  stockDcaUSD: ['base', '🔁 주식 자동 적립 금액 ($)', '0 = 끔 · 수동 입금은 카드 💵'], // 📈 v228.173
  yjStock: ['base', '📈 유진 주식 두뇌', '스캔 (거르기·지표 · 주문 없음) · 데이터 점검만 · 끔'], // 📈 v228.184 · v228.186 스캔
  yjPaper: ['base', '📒 유진 주식 모의 매매', '진짜 돈 아님 · 국장 10거래일 보유'], // 📒 v228.187
  yjStockWatch: ['base', '📈 유진 주식 관찰 종목 수', '시장마다 1~20 (기본 20)'], // 📈 v228.184
  krTeam: ['base', '🇰🇷 국내 3칸', '50:30:20 · 실전(조건 안 맞으면 그림자) · 그림자 · 끔'], // 🇰🇷 v228.183
  stockSumAt: ['base', '🧠 아침 요약 시각', 'KST HH:MM (기본 18:00) · off = 끔'], // 🔑 v228.174
  stockLiveDcaUSD: ['base', '🔁 실전 자동 적립 ($)', '0 = 끔 · 실전 입금은 카드 이번 달 적립'], // 🔑 v228.174
  stockLimOrdPct: ['base', '🧠 한 건 한도 %', 'max($바닥, 전체 %) · 넘어도 자동 · 보고만'], // 🔑 v228.174
  stockLimDayPct: ['base', '🧠 하루 한도 %', 'max($바닥, 전체 %) · 넘어도 자동 · 보고만'], // 🔑 v228.174
  stockLimOrdUSD: ['base', '🧠 한 건 한도 바닥 ($)', '기본 $300'], // 🔑 v228.174
  stockLimDayUSD: ['base', '🧠 하루 한도 바닥 ($)', '기본 $1,000'], // 🔑 v228.174
  always: ['base', '시간 제한 없음', '켜면 24시간 일해요 (아래 시간표 무시)'],
  wdS: ['base', '평일 시작', '한국 시간'],
  wdE: ['base', '평일 끝', '한국 시간'],
  weS: ['base', '주말 시작', '한국 시간'],
  weE: ['base', '주말 끝', '한국 시간'],
  noEntryMin: ['base', '끝나기 전 새 매수 금지 (분)', '근무 끝나기 몇 분 전부터 안 사요'],
  flattenMin: ['base', '끝나기 전 전량 정리 (분)', '근무 끝나기 몇 분 전 모두 팔아요'],
  holidays: ['base', '휴일 (주말 시간표)', '쉼표로 · 예: 2026-12-25'],
  coinMode: ['base', '분석할 코인 방식', '자동(거래대금 상위 + 고른 코인) · 고른 코인만'],
  favorites: ['base', '고른 코인', '쉼표로 · 예: PEPE, ONDO'],
  sound: ['base', '효과음', '켜기 · 무음에서도 켜기 · 끄기'],
  office3d: ['base', '🏢 사무실 화면', '3D · 귀여운 픽셀 테마 · 예전 픽셀 중 고르기'], // 🎨 v228.206
  lab3d: ['base', '🧪 B1 픽셀 랩스 3D', '연구소 3D · 끄면 직원 칩 목록'],
  fx3d: ['base', '🏆 3D 결과 연출', '3D 사무실 결과를 🪧 나무 간판·반응·조명으로 · 끄면 픽셀 팝업'],
  groupReview: ['base', '🗣 단체 복기', '밤 10시 넘어 오늘 매매 복기 (AI 0원 · 그림만)'],
  reportCarry: ['base', '📄 보고서 들고 가기', '영향 큰 직원 1~2명이 회의실로 보고서 (그림만)'],
  autoSleepMin: ['base', '🌙 자동 절전', '몇 분 안 만지면 절전 화면 (매매는 그대로) · 결재 창이 뜨면 안 함'],
  // 🛡 안전장치
  riskPerTradePct: ['safe', '손절 때 잃는 돈 %', '한 번 손절에 자본의 몇 %'],
  partialTakePct: ['safe', '목표가에서 먼저 팔 비율 %', '0이면 목표가에서 전량'],
  timeStopMin: ['safe', '시간 손절 (분)', '오래 안 오르면 정리 · 0=끔'],
  dailyLossPct: ['safe', '하루 손실 한도 %', '넘으면 그날 새 매수 멈춤'],
  maxTradesPerDay: ['safe', '하루 최대 매수 횟수', '하루에 새로 사는 횟수 상한'],
  breakerHardStop: ['safe', '브레이크 마지막 단계', '손실이 이어지면 어디까지 멈출지'],
  protect: ['safe', '보호 장치', '연속 손실·손실 난 코인이면 잠깐 쉼'],
  autoBak: ['safe', '💾 자동 백업 (매일 · 키 안 넣음)', '매일·새 버전 전·되돌리기 전 · 💾 백업에서 보기'],
  btcGuard: ['safe', 'BTC 급락 필터', 'BTC 15분 −0.7%면 코드 매수 쉼 (회의는 50일 평균을 봄)'],
  breadth: ['safe', '시장 폭 필터', '5분 새 오른 코인 30% 미만이면 안 삼'],
  feeGate: ['safe', '수수료 못 넘는 매수 막기', '목표 − 왕복 비용이 0.1% 안 되면 안 삼'],
  macroOn: ['safe', '경제 일정 전후 쉼', 'FOMC·CPI 30분 전 ~ 60분 뒤 새 매수만 쉼'],
  macroList: ['safe', '경제 일정 날짜', '한 줄에 하나: YYYY-MM-DD HH:MM 이름'],
  // 👥 직원·AI
  model: ['crew', '기본 AI 모델', '직원 칸이 없는 AI 일 · 🔌 AI 연결 확인'],
  ...Object.fromEntries(Object.entries(AMS).map(([k, v]) => ['am-' + k, ['crew', v, AMH[k] || '이 직원의 AI 모델 · 비쌀수록 AI 비용 ↑']])), // 🐞 v228.16 · 👥 v228.89 실제 쓰는지는 위 👥 표 · 안 쓰면 회색
  codeCrew: ['crew', '코드 직원', '재윤·헌재·대기 가격 코드 · 리스크 팀은 회의 Haiku'],
  autoTune: ['crew', '코드 직원 자동 조정', '거래 3번마다 기준 숫자 조정'],
  riskTeam: ['crew', '리스크 팀', '태오 → 민호 → 서진 차례로 · 서진 결론 → 승우 최종 승인'],
  inspectPanel: ['crew', '감사관 다인 (다인 감사)', '꺼짐 권장: 다른 장치와 겹침'], // 🔍 v228.103 기본 끔
  debateRounds: ['crew', '토론 라운드', '1~3번'],
  debateNumeric: ['crew', '숫자 토론', '강혁·동헌이 숫자 근거로 한 번씩'],
  dainAi: ['crew', '📝 다인 AI 계획 (끔 · 켜면 비용)', '끔: 코드 0원 (위원회·승우 호출↑ 가능) / 켬: 예전 AI'],
  dainHk: ['crew', '🧠 다인 Haiku 계획', '그림자: 20번 비교 → 나으면 자동 전환 · 하루 1천원'],
  stfPlan: ['crew', '🧠 1층 모델 (하이쿠·코드)', '토론·리스크·기찬·영민 보통 (30~40초)·나머지 코드'],
  aceOnly: ['crew', '👔 승우 하이쿠로만', '켬: 점수와 상관없이 Haiku (1번 약 12원)'], // v228.208
  aceFab: ['crew', '💸 승우 손해면 Fable 로', '끔: 싼 모델 계속 (비용 줄이기)'], // 💸 v228.203
  aceHk: ['crew', '👔 승우 Haiku+Sonnet 결재', '기본은 늘 Haiku 중간'],
  aceFlow: ['crew', '📊 승우 체결 힘 먼저', '자료 맨 앞 체결 숫자 · 나빠지면 3일 뺌'],
  inspTerr: ['crew', '⛔ 다인 입뺀은 형편없는 코인만', '위험 2개↑·유의만 막음 · 나머지 ⚠ 경고 ×0.5'],
  dainPass: ['crew', '🏅 다인 통과 (반대 강도)', '반대는 크기만 줄임 · 확인된 결함만 멈춤'], // 🏅 v228.175
  yjContra: ['proof', '🎯 유진 반박 점수', '반박 1개 ×0.75 · 2개 ×0.5 · 3개 안 삼 (증명 뒤)'], // 🎯 v228.178
  inspTerrCap: ['crew', '⛔ 다인 입뺀 비율 한도 %', '최근 50개 중 넘으면 위험 3개↑·유의만'],
  aceCap: ['crew', '🧑‍⚖️ 승우 하루 결재 한도', '넘으면 다인 확실 후보만 승우에게 · 1번 약 15~20원'],
  odReuse: ['crew', '♻ 20분 거르기', '켜면 20분 안 같은 코인 토론 생략 (AI 아낌)'],
  openDebate: ['crew', '🗣 토론 항상 열기', '점수 관문은 참고 · 앞 3개 토론 · 코드 점수 너무 낮으면 안 엶'],
  chartScalp: ['crew', '📐 차트 단타', '차트 자리 1년 성적으로 후보·점수·토론 · 뉴스는 큰 악재만 막음'],
  fakeDropStop: ['safe', '🪤 종가 확인 손절', '📐 자리 보유: 꼬리만 빠지면 안 팖 · 비상 손절선은 바로'],
  maxLossPct: ['safe', '🛑 한 번 손실 한도 %', '구조 손절이 더 멀면 안 삼 · 비우거나 0 = 매수 강도 따라'],
  buyStrength: ['safe', '💪 매수 강도', '신중·보통·공격 · 3시간 못 사면 한 단계 자동 완화'],
  confGate: ['safe', '🎚 확신도 관문', '자동 매수: 확신도 < 문턱(매수 강도 60/50/45)이면 안 삼'],
  candidates: ['crew', '후보 코인 수', 'AI 직원은 그중 최대 5개만 봐요'],
  analysisEveryMin: ['crew', '분석 간격 (분)', '정기 회의 간격'],
  reuseMin: ['crew', '파생·심리 분석 재사용 (분)', '같은 후보면 다시 안 부름 · 0=끔'],
  social: ['crew', '커뮤니티 글 (영민)', '해외 커뮤니티 글 수·분위기'],
  sellMeet: ['crew', '매도 회의 (지훈)', '보유 코인을 팔지 회의'],
  chiefReport: ['crew', '실장 일일 보고 (수빈)', '하루 한 번 숫자로 보고'],
  research: ['crew', '🔬 수빈 전략 연구', '밤에 규칙 후보 → 90일 시험 → 그림자 → 증명되면 📐 자리'],
  review: ['crew', '복기 회의', '거래 3개마다 승우가 수칙을 고쳐요'],
  reviewTalkCap: ['crew', '복기 대화 하루 한도 (원)', '0이면 끔'],
  tradeReflect: ['crew', '거래마다 교훈 한 줄', '예전 방식 · 복기 회의로 대체됨'],
  // 🧪 자동 증명 장치
  grayZone: ['proof', '회색 구간', '기준 바로 아래 0.3점 · 증명되면 작게 회의'],
  burstOnce: ['proof', '같은 매수 몰림 한 번만', '같은 5분 몰림은 점수 한 번만 셈'],
  simLow: ['proof', '손절 위험 낮은 후보 우대', '증명되면 회의에 올림 (크기 ×0.5)'],
  scene2: ['proof', '새 장면 찾기', '순위를 맞힌다고 증명되면 새 점수로'],
  simPick: ['proof', '시완 추천 후보', '증명되면 스캔마다 최대 2개 더'],
  makerBuy: ['proof', '매수호가 대기 지정가', '증명되면 보통 매수만 걸고 기다림'],
  evGate: ['proof', '기대 수익 관문', '증명되면 점수 대신 비용 뺀 기대 수익으로 회의 후보'],
  tourney: ['proof', '알고리즘 토너먼트', '고르는 방식 4가지 중 증명된 우승 방식으로 회의 후보'],
  bigLane: ['proof', '큰 코인 4시간 길', 'BTC·ETH 등 11개 4시간 보유 · 증명되면 그 신호에 회의'],
  bigDca: ['proof', '큰 코인 나눠 사기', '🐘 반 먼저 · 내리면 나눠 더 · 증명되면'],
  scalpSplit: ['proof', '✂ 스캘핑 나눠 사기', '반 먼저 · 20분 안 눌렸다 버티면 나머지 반 · 증명되면'],
  chartFeat: ['proof', '차트 특징', '여러 봉 방향 · 지지·저항 · 증명된 칸만 점수 ±0.2~0.3'],
  cnBonus: ['proof', '합의 가점', '분석 직원 5/6↑ 산다 · 합의 기대 + 면 +0.3 · 증명되면'],
  voteSize: ['proof', '🗳 다수결 크기', '찬성 많으면 ×1.15 · 적으면 ×0.7 · 기본 실전'],
  voteEsc: ['proof', '⚖ 갈리면 AI로', '승우 AI로만이라 안 씀 (코드 판정 켤 때만)'],
  consensusSplit: ['proof', '의견 갈림 조심', '분석 직원 의견이 크게 갈린 후보가 나쁘다고 증명되면 ×0.5'],
  hourGate: ['proof', '나쁜 시간대 새 매수 쉼', '3시간 칸 성적이 확실히 나쁘면 쉼'],
  kimpLever: ['proof', '김프 신호', '김프 급등은 빼고 바이낸스 선행은 앞으로'],
  feeLearn: ['proof', '비용 문턱 자동 학습', '손해로 증명되면 문턱을 올림 (올리기만)'],
  combo15: ['proof', '잘 맞는 조합 ×1.5', '엄격한 증명 뒤 그 조합만 크게'],
  passBrake: ['proof', '통과 구간 브레이크', '손해로 증명되면 기준 +0.5 (최대 +1)'],
  rescueBuy: ['proof', '구조 매수', '문턱 아래 후보 · 증명되면 평소 절차로 삼'],
  themeLane: ['proof', '테마 동반 상승', '증명되면 덜 오른 같은 테마 코인 회의'],
  scoreLearn: ['proof', '점수 공식 자동 학습', '시험 통과할 때만 직원 점수 비중 조정'],
  rankGate: ['proof', '직원 순위 실력 관문', '못 맞히는 직원은 점수 발언권 축소'],
  newsCal: ['proof', '📰 뉴스 종류별 실제 영향', '상장·해킹 등 종류별 결과로 기찬 점수 ×0.5~1.5'],
  regimeW: ['proof', '🧭 시장 상황별 가중치', '추세·횡보·급변마다 직원 무게 ×0.5~1.5'],
  meetUnblock: ['proof', '🚪 회의 막힘 풀기', '자동: 강한 코인은 하락분 빼고 · 나쁘면 3일 되돌림'],
  gridGuard: ['proof', '🛠 그리드 지키기', '자동: 내리는 중·호가 넓으면 미룸 · 증명 뒤'], // 🛠 v228.106
  wgtKeep: ['proof', '⚖️ 직원 무게 합계 유지', '자동: 합계 그대로 · 최소 ×0.8 · 나쁘면 3일 되돌림'],
  learnMore: ['proof', '📐 학습 공식 다른 직원에게도', '자동: 재윤·헌재·하준 확인 뒤 실전'],
  barLow: ['proof', '📉 기준 점수 반만 내리기', '자동: 0.75·1.25·1.75 · 나쁘면 3일 되돌림'],
  aceCode: ['proof', '승우 코드 판정', '기본 끔 (승우 AI 로만) · 켜면 시험 통과 시 분명한 경우는 코드가'],
  dainMix: ['proof', '🤝 다인 코드+하이쿠 같이', '비슷하면 중간값 · 다르면 다시 정리'],
  mixA: ['proof', '🤝 민재·재윤·헌재 Haiku 해석', '코드 숫자를 Haiku가 해석 · 증명되면 실전'],
  mixRe: ['proof', '🤝 코드+하이쿠 합의·재정리', '바로 실전 · 짝 12번 나빠지면 연습으로 자동 복귀'], // 🤝 v228.100 · ✅ v228.106 바로 실전
  strongPick: ['proof', '💪 강한 코인 AI 자리', '혼자 강한 순서로 AI 자리 · 증명되면 실전'],
  deskStrong: ['proof', '💪 유진 강한 코인 완화', 'BTC 5분만 막힌 강한 코인 · 증명되면 실전'],
  resistSoft: ['proof', '🧱 저항 완화 연습', '약한 저항은 안 막아 봄 · 증명되면 실전'],
  riskLearn: ['proof', '🛡 리스크팀 규칙 공부', '막은 코인 성적 → 증명된 판단 규칙만 아슬로'],
  moreBuys: ['proof', '🛒 매수 횟수 늘리기', '막는 곳을 증명된 만큼 최대 3단계 풀기'],
  meetFloor: ['proof', '🛎 회의 매수 바닥', '90분 못 사면 ×0.3 · 손해면 하루 쉼'],
  tideBar: ['proof', '🌊 상승장 회의 기준 완화', '시장 같이 오르면 기준 −0.5 · 손해면 3일 끔'],
  strongBuy: ['proof', '💪 압도적 합의 매수', '사요 4↑·안 사요 1↓·4점↑ 다인 관망이어도 ×1'], // 💪 v228.x
  baseBySize: ['proof', '🤝 합의 바탕 크기별', '대형·그 외 바탕 따로 · 모자라면 절반'], // 🤝 v228.x
  baseBySrc: ['proof', '🤝 합의 바탕 출처별', '자리 출처별 30일 바탕 · 모자라면 크기별'], // 🔓 v228.x
  hideBase: ['proof', '🙈 승우에겐 바탕 숨김', 'AI 에게는 직원 몫 합만 · 관문은 그대로'], // 🔓 v228.x
  wMeet: ['proof', '⚖ 가중 회의 점수', '직원 무게 합으로 ×1·×0.5·×0.3 · 증명되면 실전'], // 🔓 v228.x B안
  oppCost: ['proof', '⏱ 기회비용', '60분 못 사면 정찰 문턱 −0.025 · 증명되면 실전'],
  scalpCrit: ['proof', '⚡ 스캘핑 기준', '확신도 칸을 1·5분으로 · 증명되면 실전'],
  candFix: ['proof', '🔎 후보 고르기 고침', '돌파 가점은 성적 + 일 때만 · 오른 코인 감점 · 실전'], // 🔎 v228.x
  scoreCenter: ['proof', '⚖ 직원 점수 영점', '직원마다 3일 점수 평균을 0 으로 · 손해면 3일 쉼'], // ⚖ v228.x
  sigCand: ['proof', '🎯 신호 후보', '10분 안 신호 코인에 회의 후보 최대 4자리 · 못하면 3일 쉼'], // 🎯 v228.x
  meetTwo: ['proof', '👯 한 회의에서 2개 사기', '다른 테마 코인 하나 더 ×0.5 · 손해면 3일 쉼'], // 👯 v228.x
  shakeGate: ['proof', '🚧 흔들림 거르기', '흔들림 35%↑ 후보는 회의 안 올림 · 안 맞으면 3일 쉼'], // 🚧 v228.x
  sceneEv: ['proof', '📈 장면 기대 수익 예측', '최근일수록 무겁게 · 증명되면 승률 대신'], // 📈 v228.x
  sceneGuard: ['proof', '🛡 장면 예측 거꾸로 구간 막기', '안 맞는 예측 구간은 점수·순위·크기를 안 올림'], // 🛡 v228.x
  scoutExit: ['proof', '🚩 정찰 청산', '정찰 매수 25분 · 손절 0.5~0.8% · +0.4% 본전'],
  wFloor: ['proof', '⚖ 직원 무게 바닥', '점수판 무게가 바닥 아래면 바닥값 · 손해면 3일 쉼'], // ⚖ v228.x
  wFloorX: ['rules', '⚖ 무게 바닥 값', '직원 무게 바닥 0.3~1 (기본 0.7)'],
  upShadow: ['rules', '🏯 업비트 그림자', '빗썸 실제 거래를 업비트였다면 (기록만)'], // 🏯 v228.x
  upFeePct: ['rules', '🏯 업비트 수수료 %', '한쪽 0~1 (기본 0.05)'],
  dangol: ['proof', '🎯 유진 단골 10', '단골 코인 회의 앞으로 · 맞춤 손절·눌림'], // 🎯 v228.x
  devil: ['proof', '🗣 사는 쪽 의견', '승우 관망 때 Haiku 근거 듣고 다시 · 사면 ×0.5'], // 🗣 v228.x
  aceAggr: ['proof', '🔥 승우 공격 성향', '관망도 비용 · 확신 기준 50 · 이유 없는 관망은 작게 사기 ×0.3'], // 🔥🪙 v228.x
  aceMiss: ['proof', '🧪 승우 지난 실수', '최근 3일 관망 30분 ±1%↑ 최대 3줄을 승우에게'], // 🧪 v228.x
  aceTune: ['proof', '📈 승우 확신도 자동', '하루 한 번 · 관망 나으면 −5 · 산 것 손해면 +5'], // 📈 v228.x
  scoreBonus: ['proof', '🏅 압도적 점수 가산점', '3.5점↑ +0.3 · 3점↑ +0.2 · 손해면 3일 쉼'], // 🏅 v228.x
  dupWait: ['proof', '⏳⏳ 작전 겹치면 ×1.5', '같은 코인 작전 두 번 · 손해면 3일 쉼'],
  dainSoft: ['proof', '📝 다인 약한 관망 ×0.5', '짧은 흐름 이유뿐이면 승우에게 · 손해면 3일 쉼'], // 👔 v228.x
  waitReal: ['proof', '🎯 작전 현실화', '먼 돌파 작전을 30분 움직임 안으로 당김'], // 👔 v228.x
  yjSeat: ['proof', '🎯→👔 유진 신호 회의 자리', '유진 신호·🔥 집중 코인에게 AI 자리 1~2개'], // 👔 v228.x
  seatSwap: ['proof', '🪑 보통 자리 바꾸기', '보통 AI 자리를 증명된 출처 후보로'], // 🪑 v228.x
  aceMore: ['proof', '👔 승우 매수 늘리기 7가지', '관망·애매한 매수를 작게 · 손해면 3일 연습'],
  aceCond: ['proof', '⏳ 승우 조건부 승인', '조건 닿으면 ×0.5 실전 · 20건 손해면 3일 연습'],
  aceNote: ['proof', '📝 승우 놓친 수익 오답노트', 'A/B 회의 40번씩 → 나으면 모든 회의'],
  taroPromote: ['proof', '민재 코드 승격', '코드가 확실히 나을 때만 차트 점수를 코드로'],
  fastLane: ['proof', '빠른 돌파 매수', '그림자로 확인되면 작게 바로 삼'],
  newsWatch: ['proof', '뉴스 신호', '호재 기사가 증명되면 바로 회의'],
  newsCoinness: ['proof', '코인니스 속보', '먼저 기록만 · 코인니스만의 증명이 되면 회의'],
  wideWatch: ['proof', '선행 신호 감시 넓히기', '호가 좁은 코인까지 · 손해면 3일 쉼'],
  exitPick: ['proof', '매도 방식 자동 선택', '기록상 확실히 나은 방식만'],
  strongExit: ['proof', '고득점 매도 방식 자동', '⭐ 매수는 기록상 가장 나은 방식'],
  waitTune: ['proof', '대기 가격 자동 조정', '절반 깊이가 확실히 나을 때만'],
  chaseWait: ['proof', '추격 매수는 눌림 기다리기', '기록이 나쁠 때만 5분 기다림'],
  driftWait: ['proof', '회의 중 오른 코인 기다리기', '기록이 나쁠 때만'],
  sprSkip: ['proof', '호가 차이 큰 코인 안 사기', '기록이 나쁠 때만'],
  bePlus: ['proof', '정직한 본전선 (BE+)', '그림자 채점이 좋을 때만 올림'],
  ghostCost: ['proof', '유령 실제 비용 채점', '막힌 매수를 실제 왕복 비용으로 채점'],
  tmMode: ['proof', '⏳ 타임머신', '사기 전 1000번 굴림 · 증명되면 나쁜 자리 거름'],
  jhTm: ['proof', '⏳ 지훈 팔기 전 타임머신', '회의 전 15분 1,000번 굴림 · 증명되면 회의 줄임'],
  entryAuto: ['proof', '지는 매수 유형 자동 끄기', '최근 15번 평균 마이너스면 3일 쉼'],
  confCalib: ['proof', '확신 기준 자동 보정', '거래 30건부터 실제 결과로 ±5'],
  slipLearn: ['proof', '미끄러짐 학습 (실전)', '실제 체결 기록으로 비용 계산'],
  slipAuto: ['proof', '📏 실제 미끄러짐 비용 보정', '실제 밀림이 가정보다 크면 비용을 올려 봄'],
  autopsy: ['proof', '손실 부검 규칙', '백테스트 통과한 규칙만 적용'],
  autT: ['proof', '부검 규칙 정직한 시험', '막힌 거래 vs 남긴 거래 t ≥ 2'],
  yearTest: ['proof', '📈 1년 시험', '1년 차트 받기 · 비슷한 장면 · 부검 이중 시험'],
  re60: ['proof', '판 코인 60분 재매수 막기', '시험 통과할 때만'],
  zenWhy: ['proof', '틀리는 관망 이유 막기', '자주 틀린 이유는 안 씀'],
  zenXr: ['proof', '관망 이유 막기 기준', '규칙대로 팔았으면 남았나로 판단'],
  meetGate: ['proof', '회의 문턱', '이미 많이 오른 후보는 항상 회의에서 뺌'],
  gateNet: ['proof', '회의 문턱 기준', '규칙대로 팔았으면 남았나로 판단'],
  sellFix: ['proof', '매도 회의 자동 교정', '더 들고 가기가 안 맞으면 그냥 팖'],
  agreeSize: ['proof', '직원 의견 일치도 크기', '기록상 지는 일치도면 절반'],
  confirmEntry: ['proof', '확인 매수', '꼭대기 위험이면 1분봉 확인 뒤 (손해면 쉼)'],
  fut5: ['proof', '헌재 5분 선물 숫자', '기록만 (매매 그대로)'],
  mcap: ['proof', '시총·유통량', '기록만 (매매 그대로)'],
  // 🔧 세부 매매 규칙
  minConfidence: ['rules', '최종 확신도 기준', '이 이상이어야 매수 제안'],
  probeBand: ['rules', '맛보기 범위', '기준보다 이만큼 낮으면 작게 · 0=끔'],
  minSizePct: ['rules', '최소 매수 크기 %', '평소의 몇 % 밑으로는 안 삼 · 0=끔'],
  approvalTimeoutMin: ['rules', '승인 대기 시간 (분)', '결재를 기다리는 시간'],
  feePct: ['rules', '빗썸 수수료 %', '쿠폰·등급에 따라 달라요'],
  simGate: ['rules', 'SIM 시뮬 관문', '승산 있을 때만 회의 (AI 0원)'],
  simMinWin: ['rules', 'SIM 최소 승률 %', '수수료 빼고 이익일 확률'],
  teamCheck: ['rules', '팀 눈높이 검사', '팀이 늘 거절하는 모양은 미리 뺌'],
  nearFill: ['rules', '아깝게 탈락 채우기', '🟡로 3개까지 채움'],
  maxReview: ['rules', '최대 심사 수', '1순위가 떨어지면 다음 순위도 심사'],
  waitEntry: ['rules', '눌림 대기', '좋은데 비싸면 낮은 가격을 기다림'],
  dipWait: ['rules', '눌림 대기 작전', '🟢 눌림 대기 바로 실전이 켜져 있으면 그림자도 실전 · 끔은 그대로'],
  restProbe: ['rules', '🧪 쉼 맛보기', '쉬는 동안 ×0.5 · 하루 2~3번 · 손해면 3일 끔'],
  deskEvLoose: ['rules', '🎯 유진 기대 관문 ×1.0', '실전 20번↑ t < −1.5 면 ×1.5 로'],
  waitKeep: ['rules', '⏳ 잠깐 막힘엔 대기 유지', '멈춤·브레이커·깨진 저장만 접음'],
  waitGo: ['rules', '🟢 조건 닿으면 그냥 삼', '같은 코인 다른 작전은 정리 · 눌림 닿으면 바로'],
  dipGo: ['rules', '🟢 눌림 대기 바로 실전', '평소 크기 · 끄면 그림자 → ×0.5'],
  brdBand: ['rules', '🌊 시장 폭 20~30% 유령', '증명되면 기준 20% · 손해면 30%'],
  softGate: ['proof', '🟠 쉼 시간엔 절반 크기로', '시간대·일정·김프 쉼 ×0.5 · 손해면 3일 막음'],
  drought: ['proof', '🏜 가뭄 모드', '2시간 매수 0 → 기준 −0.1씩 (최대 −0.3)'],
  depthCap: ['safe', '🌊 호가 깊이 충격 한도', '실전 매수 충격 0.1%↑면 크기 줄임 · 얇으면 안 삼'],
  limitBuy: ['rules', '지정가 먼저 매수 (실전)', '5초 지정가, 남으면 시장가'],
  execPick: ['rules', '🧑‍💼🛡 주문 방식 고르기', '승우: 바로/지정가/나눠 사기 · 지훈: 손절 바로, 익절 지정가'],
  splitBuy: ['rules', '고득점 나눠 사기', '70% 먼저, 10분 버티면 30% 더'],
  targetLock: ['rules', '목표가 닿으면 먼저 잠금', '손절선을 목표가 −0.3%로'],
  fastStop: ['rules', '손절선 빠른 감시', '보유 코인 1.5초마다'],
  livePrice: ['rules', '보유 코인 실시간 시세', '빗썸이 가격을 바로 밀어 줌'],
  instantMeet: ['rules', '🎯 즉시 회의', '좋은 신호면 정기 간격 안 기다리고 바로 회의'],
  multiJudge: ['rules', '🧾 여러 코인 결재', '1등이 통과해도 다음 후보를 같은 관문으로'],
  codeLane: ['rules', '📐 코드 전용 매수', '믿을 만한 자리 · 기대 2배면 AI 없이 작게'],
  staleExit: ['rules', '😴 제자리 정리', '오래 안 움직이는 보유를 빨리 정리'],
  deskMode: ['proof', '🎯 전담 코인 데스크', '유진이 코인 15개만 계속 봄 · 바로 실전 (확실히 손해인 코인만 뺌)'],
  tkOffSig: ['proof', '⛔ 유진 지는 신호 끄기', '5개 신호는 실제로 안 삼 (연습만)'], // 🛟 v228.204
  meetSmall: ['proof', '🪙 회의 AI 반대·확신도 낮음 크기', '6,000원만 삼 · 안 막음'], // 🪙 v228.232
  huntBtcSmall: ['proof', '🔥 하준 BTC 약할 때 크기', '6,000원만 삼 · 안 막음'], // 🔥 v228.234
  talkFix: ['crew', '🗣 토론팀 새 규칙', '동헌 감점 완화 · 강혁 목표 고침'], // 🗣 v228.253
  meetOne: ['rules', '🪑 새 회의', '신호 · 4명 찬반 · 승우 · 안전검사'], meetKrw: ['rules', '💰 회의 주문 금액', '관문 통과 전엔 15,000원 고정'], gichanAi: ['rules', '📰 기찬 AI', '애매한 기사만 AI 로'],
  meetLine: ['rules', '📏 회의 매수 4단계', '관문 한 번 · 팀 점수 합계 · 15,000원 고정'],
  siwanGate: ['rules', '🔎 정기회의 시완 검문', '시완 점수 상위 20% 코인만 정기회의에'], confScore: ['proof', '🎯 새 확신 점수', '기록만 · 매수와 금액에 안 씀'], cardVote: ['rules', '🎴 직원 카드 투표', '직원 6명 카드로 투표 · 끄면 예전 투표'], swingC: ['rules', '🌊 스윙 실전 (C안)', '20일 최고가 돌파 · 6,000원 · 켜면 가상 기록은 꺼짐'], swingLab: ['proof', '🌊 스윙 가상 기록', '가상 매매만 · 진짜 주문 없음'], levLab: ['proof', '🎚 레버리지 실험', '실험실 기록만 · 진짜 주문 없음'], slRest: ['proof', '😴 유진 손절 뒤 쉼', '손절한 코인은 30분 동안 다시 안 삼'], yjAlways: ['proof', '🔁 유진 상시 가동', '꺼 둔 신호도 안 막고 6,000원 (손절 쉼은 따로)'], minhoCode: ['crew', '🛡 민호', '코드: 위험 개수로 금액 정함 (AI 0원)'], fastTrack: ['crew', '🏎 시완 신호 패스트트랙', '소액은 기다리지 않고 바로 삼'], // v228.260
  twoTier: ['crew', '🚦 거절 2단계', '큰 위험 4개만 막고 나머지는 6,000원'], // 🚦 v228.258
  meetEase: ['crew', '🙋 회의 매수 늘리기', '찬성 2명도 6,000원 · 통과할 후보 먼저 심사'], // 🙋 v228.257
  ksVote: ['crew', '🗳 찬성 새 규칙', '헌재 0점 거절 · 재윤·하준 1표 (코드 결재)'], // 🗳 v228.252
  aceSign: ['crew', '👔 승우 최종 결재', '코드 관문 3개 (AI 0원) · Haiku 로 되돌리기'], // 👔 v228.251
  meetCode: ['crew', '🧮 회의 직원 코드 전환', 'AI 는 기찬·영민만 · 나머지는 코드'], aceFast: ['crew', '⚡ 승우 빠른 결재', '생각 끔 · 5줄 입력 · 한 줄 답'], aceNoCap: ['crew', '♾ 승우 결재 한도 없음', '횟수 상관없이 승우가 봄'], // 🧮♾ v228.237
  yjNight: ['proof', '🌙 유진 새벽 매수 크기', '0~3시 새 매수는 6,000원 · 안 막음'], // 🌙 v228.231
  tkRot: ['proof', '🔄 유진 감시 코인 기준', '최근 1시간 거래대금 위 40개'],
  tkBtcTight: ['proof', '🛟 BTC 급락 때 유진 보호', '보유분 손절선을 절반만큼 올림'],
  tkSurge: ['proof', '🚀 유진 급등 추격 막기', '5분 +2%나 15분 +4% 오른 코인은 안 삼'],
  tkFlow55: ['proof', '🏁 유진 매수 관문', '1시간 거래대금 40위 + 매수 체결 55%↑'], // 🏁 v228.209
  yjWide: ['proof', '↔ 유진 목표·손절 넓히기', '폭 ×1.25·금액 ×0.8 · 크게 잃으면 자동 복구'],
  yjHalf: ['proof', '⬆ 유진 매수 크기 ×0.5', '첫 단계 ×0.25→×0.5 · 나쁘면 자동 복구'],
  yjHold: ['proof', '⏳ 유진 만기 예외', '본전 위 + 추세면 120분까지 따라감'],
  yjBlack: ['proof', '🚫 유진 연패 코인 쉼', '3번 이어 지면 30분 쉼'],
  yjFocus: ['proof', '🎯 유진 집중 15개', '나머지 코인은 금액 절반'],
  techLanes: ['proof', '📐 유진 기술별 매수 길', '기술 하나 = 매수 길 하나 · 지정가 · ×0.25 바로 실전'], // 📐 v228.108
  yjLearn: ['proof', '🎯 유진 손절 공부', '손절 원인 → 증명된 것만 안 사기·반만 · 🧭 혼자 복기'], // 🎯 v228.111
  huntMode: ['proof', '🔥 급등 사냥 (하준)', '하준이 급등을 찾고 체결로 확인 · 늘 ×0.5 · 보유 2개'],
  debateReasonW: ['proof', '🗣 토론 근거별 무게', '증명된 근거만 ×0·×1.25 (📏 재기용 · 매수 그대로)'],
  debW: ['proof', '🔄 토론 기여도 채점', '토론이 바꾼 결정 채점 · 강혁 매수 손해면 크기 줄임'],
  riskPlan: ['proof', '📝🛡 리스크 팀 계획서', '리스크 팀이 계획서 숫자를 고침 · 증명되면 주문에'],
  tkMaker: ['proof', '💱 유진 지정가 먼저', '되돌림·지지·호가 기술 · 증명되면 지정가만'], // 💱 v228.133
  tkMakerSec: ['proof', '💱 지정가 기다리는 초', '유진 지정가 먼저가 기다리는 초 (기본 20)'], // 💱 v228.133
  yjCombo: ['proof', '🧪 유진 1,500가지 시험', '앞기간서 고르고 뒷기간서 확인 → 모의 → 증명되면 실전'], // 🧪 v228.193
  dynSize: ['proof', '📉 승우 매수 금액 조절', '연속 손실·오늘 손실·비트코인 흔들리면 줄여 삼 (줄이기만)'], // 📉 v228.195
  jhSplit: ['proof', '✂ 지훈 50% 분할 익절', '10,500원↑ 산 것은 목표가에서 반 팔고 나머지는 본절·추적'], // ✂ v228.239
  exitEv: ['proof', '⚖ 지훈 파는 방법 고르기', '전부 · 절반 · 5분 더 비교 → 나은 게 확실하면 실전'], // ⚖ v228.195
  meetRep: ['proof', '📑 회의 리포트 · 코드 자습', '회의를 저장 · 여러 번 맞은 교훈만 실전 회의에 (AI 0원)'], // 📑 v228.196
  tkRR: ['proof', '📐 유진 목표 1.5배', '비용 뺀 목표 ≥ 손절×1.5 · 그림자→증명→실전'], // 🔧 점검 ⑤
  tkExh: ['proof', '🌋 극단 몰림 거르기', '매수95%·×10 → 두 번째 눌림 · 그림자→실전'], // 🌋
  huntDip: ['proof', '🔥↘ 급등 첫 눌림 (하준)', '급등 뒤 첫 눌림 반등만 · 그림자 → 증명되면 ×0.5'], // 🔥↘ v228.128
  tgtUp: ['proof', '🎯 태오 목표 올리기', '최대 1.3배 · 연습 → 증명되면 목표만 올림'], // v228.218
  yhMore: ['proof', '🚀 유진·하준 더 사기', '쿨다운 예외 · 돌파·봉 중간 ×0.25 · 끄면 예전'], // v228.220
  buyMore: ['proof', '🚀 회의 매수 더 사기', 'AI 반대는 막지 않고 ×0.5 · 끄면 예전'], // v228.219
  aggr15: ['proof', '🚀 태오 ×1.5', '5점↑·찬성 5명↑·결함 없음 · 한도 안'],
  neutCap: ['proof', '🛡 서진 기각은 확인된 결함만', '그 밖은 ×0.5 주의로 승우에게'], // v228.216
  conf50: ['proof', '🎚 확신도 문턱 50까지만', '더 높아져도 50 · 안전망 날은 60 그대로'], // v228.214
  mixTpl: ['proof', '💸 해석·재정리 코드로', 'AI 0원 · 코드 점수 그대로 · 끄면 예전 Haiku'], // v228.213
  huntTight: ['proof', '🔒 하준 매수 조건 강화', '고점·윗꼬리·BTC·30건·2번 연속 · 끄면 예전'], // v228.211
  huntBase: ['proof', '🔥 급등 전 기준 (하준)', '급등 전 1분봉으로 평소 계산 · 그림자 → 증명 뒤 켜면 실전'],
  huntTaro: ['proof', '📈 급등 매수 코드 민재', '하준이 살 때 민재 차트 점수 · 그림자 → 증명되면 낮은 점수는 안 삼'],
  mfeTgt: ['proof', '📏 지훈 학습 목표가', '코인별 오르는 폭 그림자 → 증명되면 목표만'],
  tgtFit: ['proof', '🎯 목표가 맞추기', '실제 오름 폭 연습 → 증명되면 새 매수 목표만'],
  deskSwap: ['proof', '🎯 유진 1시간 교체', '1시간마다 확실히 나은 후보로 · 기본 자동 (증명되면 교체)'],
  sqzHist: ['proof', '🗜 유진 히스토그램 매매', '막대 2봉 오름·풀림·1시간 위 → 삼 · 유진 데스크 켜져야 돎'],
  inspRule: ['proof', '📏 다인 규칙 하나씩 채점', '이긴 후보 막는 임시 규칙만 끔 · 다인 감사 끄면 쉼'],
  inspGray: ['proof', '🌫 다인 회색 구간 ×0.5', '문턱 근처 후보 ×0.5 · 다인 감사 끄면 쉼'],
  deskLock: ['proof', '🔒 유진 이익 잠금', '목표 70%↑면 번 것 반 지킴 · 증명 뒤 실전'],
  tpLimit: ['proof', '🎯 목표가 미리 매도 걸기', '목표가 지정가 미리 · 다른 매도 전 취소'],
  yjStop: ['proof', '🛑 유진 손절 위치 학습', '신호별 손절 그림자 → 증명 뒤 새 매수만'],
  deskWide: ['proof', '📏 유진 손절 폭 ATR 맞춤', '1.2%↑면 2.5×ATR까지 · 크기 줄임 · 손해면 3일 1.2%'],
  deskTrial: ['proof', '🟡 유진 시험 매수', '증명 전 코인 ×0.5 · 하루 6번 · 15번 손해면 3일 쉼'],
  deskFam: ['proof', '🟢 유진 신호 종류 증명', '증명된 종류는 안 증명 코인도 ×0.5'], // 🟢 v228.68
  famFast: ['proof', '🎯 유진 신호 빨리 실전', '15묶음·코인 4개·t>1 이면 실전 · 손해면 3일 그림자'], // 🎯 v228.x
  tkTgSl: ['proof', '🎯 유진 기술 목표 ≥ 손절', '목표 < 손절이면 손절 좁힘 · 안 되면 안 삼'], // 🎯 v228.x
  deskRe: ['proof', '↩ 유진 눌림 재진입', '값 올라 놓친 신호 10분 · 눌리면 한 번 다시'],
  yjUp: ['proof', '👀 유진 업비트 먼저 오름', '업비트 30초 먼저 오름 · 그림자 → 증명 후 실전'],
  yjFlow: ['proof', '⚡ 유진 체결 몰림', '30초 매수 70%·거래대금 ×3 · 증명 후 실전'],
  yjTune: ['proof', '🔧 유진 신호 기준 자동 조정', '줄 10개마다 한 칸 · 기본 70~150% 안'],
  yjLadder: ['proof', '🪜 유진 나눠 사기', '반 지금 · 반 조금 아래 60초 · 증명 후 실전'],
  deskEvNet: ['proof', '🔓 유진 비용 한 번만', '문턱 비용×0.3 · 첫 20번 반 · 손해면 3일 예전'],
  cgRescue: ['proof', '🎚 확신도 구제 ×0.5', '문턱 바로 아래(−6 안) 반 크기 · 손해면 3일 끔'],
  posLock: ['safe', '🔒 보유 이익 잠금', '본전 보호 · 목표 70% 넘으면 절반 지킴'], // 🔒 v228.66
  profitLock: ['safe', '🔒📡 번 돈 지키기', '+0.45%면 본전+비용 잠금 · 그림자 → 증명되면 실전'], // 🔒📡 v228.179
  labMj: ['safe', '👀 B1 무진 관제실장', '1분 사고 점검·자가 진단 · 돈 계산 틀리면 매수 멈춤'], // 👀 v228.79
  labCw: ['crew', '🧾 B1 채원 성적 분석', '장치별 손익 · 🐒 원숭이 대결 · 보고만 (AI 0원)'], // 🧾 v228.79
  probeGuard: ['proof', '🧪 맛보기 성적표', '최근 30번 손해면 맛보기 그림자 → 연습 합>0 이면 다시 실전'], // 🧪 v228.181
  labEh: ['crew', '🔬 B1 은호 연구소장', '놓친 급등 · Haiku 실험 하루 300원 · 💡 수첩'], // 🔬 v228.79
  labIa: ['crew', '📏 B1 이안 체결·속도', '미끄러짐·속도·주문 실패 원인 · 비용만 올림'], // 📏 v228.82
  labHr: ['crew', '🧯 B1 하람 사고 보고', '큰 손실 2분 안 원인 보고 · Haiku 하루 50원'], // 🧯 v228.82
  labTy: ['proof', '📍 B1 태윤 손절 위치', '꼬리 털림 아래로 손절 · 증명 뒤 · 같은 원 손실'], // 📍 v228.82
  labSy: ['crew', '🗂 B1 소율 살림', '주간 설정 점검 · 저장 70%↑ 오래된 기록 요약'], // 🗂 v228.82
  labQa: ['crew', '🩺 B1 보미 매매 품질', '가장 새는 곳 3개 · 은호 실험 · 아침 한 줄'], // 🩺 v228.92
  labMeet: ['crew', '🏛 B1 연구실 회의실', '📌 게시판 · Haiku 회의 하루 60원↓'], // 🏛 v228.103
  labMemo: ['proof', '📌 연구소 메모 게시판', '회의 뒤 메모 3개 · 그림자→심판→실전'], // 📌 v228.125
  refGate: ['proof', '🧮 B1 규리 증명 심판', '실전 전에 증명 다시 보기 · 되돌리기는 안 막음'], // 🧮 v228.92
  keyChk: ['safe', '🔐 빗썸 키 자동 점검', '읽기만 · 만료·인증 위험이면 새 매수 멈춤'], // 🔐 v228.69
  srvHealth: ['safe', '🩺 서버 건강 알림', '메모리·틱 지연·저장 · 넘으면 텔레그램'], // 🩺 v228.69
  replayChk: ['proof', '⏩ 과거 기록 검사', '14일 봉 다시 걸기 · 증명 기준만 조금'], // ⏩ v228.69
  prune: ['proof', '🧹 오래된 그림자 정리', '30일↑ 증명 쪽 아님 → 3일 뒤 끔'], // 🧹 v228.69
  deskAdd: ['proof', '➕ 유진 보유 코인 추가 매수', '수익 중일 때만 1번 · ×0.5 · 손절 안 내림'], // ➕ v228.62
  deskScore: ['crew', '🧠 유진 점수 매수', '점수 기대 > 기준이면 삼 · 손해면 3일 끔'], // 🧠 v228.70
  deskRty: ['proof', '🔁 유진 60초 재시도', '잠깐 막힘·주문 놓침 → 같은 신호 한 번 더'],
  deskBt: ['proof', '📚 유진 90일 봉 증명', '봉 줄 반 무게 · 기준 절반까지 · 손해면 3일 끔'],
  deskRg: ['proof', '📉 유진 상황별 신호', '추세·횡보·급변에서 지는 신호 반만·쉼'],
  ind4: ['proof', '📊 유진 새 지표 4개', 'VWAP·체결 차이·범위 돌파·풋프린트 (증명 뒤 표)'],
  deskLoose: ['proof', '🎯 유진 사는 조건 완화', '완화 매수는 반만 · 15번 합계 마이너스면 원래대로'],
  lowCut: ['proof', '🤖 1점 이하 AI 안 부름', '코드 점수 ≤1 후보는 코드가 관망 · 잘 오르면 0.5점'],
  dainPred: ['proof', '🔮 다인 거절 예측 거르기', '비슷한 후보 90%↑ 거절이면 토론 생략'],
  simPass: ['proof', '🎯 시완 통과 순서·넓게 훑기', '승우가 살 만한 후보 먼저 · 증명 뒤 · 손해면 3일'],
  flagTune: ['proof', '🔧 리스크 깃발 기준 조정', '그림자로 배우다 증명되면 씀 · 손해면 3일 기본'],
  jhUp: ['proof', '👀 지훈 업비트 먼저 보기', '업비트가 먼저 빠지면 증명 뒤 손절선 올림'],
  jhCal: ['proof', '📊 지훈 결정 성적 보정', '채점 나쁜 결정 → 손절선 올림 (그림자 먼저)'],
  jhFlow: ['proof', '⚡ 지훈 체결 흐름', '매도 쏠림+거래 급증 → 증명 뒤 손절선 올림'],
  reScore: ['proof', '🧭 회의 점수 다시 맞추기', '맞은 직원 점수만 · 확실히 나으면 실전'], // 🧭 v228.202
  riskEase: ['proof', '🛡 리스크팀 기각 줄이기', '타이밍 위험뿐이면 ×0.5로 승우에게 · 손해면 3일 쉼'], // 🛡 v228.199
  aceVeto: ['proof', '👔 승우 거절권만', '근거 없는 기각은 ×0.5 매수 · 15번 손해면 3일 쉼'],
  deskEntry: ['rules', '🎯 유진 매수 방식', '단계별: 지정가 → 재호가 → 조건 맞으면 시장가 · 예전: 지정가만'],
  deskMaxOpen: ['rules', '🎯 데스크 동시 보유', '기본 10 · 6번째↑ 손해면 3일 5개'],
  deskTl: ['rules', '📐 유진 추세선 돌파', '하락선 위 마감 + 거래량 ×1.5 · 데스크 관문 그대로'], // 📐 v228.70
  brkClose: ['rules', '✅ 돌파 마감 확인', '1분봉이 선 위로 마감해야 삼 · 손해면 3일 예전'], // ✅ v228.70
  runTl: ['rules', '📈 남은 몫 추세선 매도', '오르는 선 아래 마감이면 팖 · 손절 안 내림'], // 📈 v228.70
  exitHold: ['rules', '⏱ 60분 정리 예외 (v211)', '증명되면 손절선 ≥ 본전일 때 120분까지 · 끄면 늘 60분'],
  wickConfirm: ['rules', '🪤 올린 손절 5분봉 확인 (v211)', '증명되면 올린 선은 5분봉 마감으로 · 비상선은 바로'],
  limitSell: ['rules', '💸 지정가 먼저 매도 (v211)', '증명되면 급하지 않은 매도만 5초 지정가'],
  btcLead: ['proof', '🔗 비트코인 따라잡기', 'BTC 급등 뒤 늦게 따라오는 코인 · 증명 뒤 실전'], // 🔗 v228.69
  leadLane: ['rules', '⚡ 선행 신호 코드 매수 (v211)', '업비트·바이낸스가 먼저 뛴 코인 · 그림자 → 증명 → 실전'],
  staleMin: ['rules', '😴 제자리 분', '자동이면 성적으로 30~60분'],
  realtimeWs: ['rules', '⚡ 실시간 시세', '웹소켓 체결마다 손절·익절 점검 · 끊기면 조회'],
  scoreSize: ['rules', '점수별 크기', '⭐ 미만 점수면 절반'],
  dangerSize: ['rules', '바로 손절 패턴 절반 크기', '산 직후 손절되던 상황이면 절반'],
  upbit: ['rules', '업비트 선행·공지', '상장 공지 회의 · 유의 공지 정리'],
  binance: ['rules', '바이낸스 선행', '바이낸스가 먼저 오르면 바로 회의'],
  upGate: ['rules', '시완 문턱', '선행 신호 회의 전에 나쁜 신호 거름'],
  reMeet: ['rules', '고득점 재회의', '⭐ 점수인데 애매하면 한 번 더'],
  preCheck: ['rules', 'AI 전 코드 점수 확인', '기준 못 넘으면 AI 회의 안 함'],
  analog: ['rules', '시완 비슷한 장면', '과거 비슷한 순간 승률을 회의에'],
  squeeze: ['rules', '스퀴즈 해제 가점', '압축 풀린 코인 +0.5'],
  zenCheck: ['rules', '관망 이유 코드 검산', '숫자와 정반대인 이유는 뺌'],
  strongBonus: ['rules', '⭐ 압도적 점수 가산점', '⭐ 전용 기능 전체 스위치'],
  strongFast: ['rules', '⭐ 빠른 길', '⭐ 점수면 토론·판정 생략'],
  scout: ['rules', '선발대 매수', '압도적 신호면 회의 전에 일부 먼저'],
  timingProbe: ['rules', '타이밍 맛보기', '압도적 점수면 일부 지금'],
  wideScan: ['rules', '전체 코인 1단계 훑기', '시세로 훑고 상위 30개만 깊게'],
  wideMinEok: ['rules', '1단계 거래대금 문턱 (억 원)', '하루 거래대금 기준'],
  // ✈️ v216 텔레그램 알림
  tgOn: ['tg', '✈️ 텔레그램 알림', '토큰·채팅 ID 를 넣어야 켜져요'],
  tgToken: ['tg', '봇 토큰', 'BotFather 에서 받은 토큰 · 이 폰에만'],
  tgChat: ['tg', '채팅 ID', "봇에게 말 건 뒤 '채팅 찾기'"],
  tgBuy: ['tg', '🟢 매수 알림', '모든 매수 (✋ 직접 포함)'],
  tgSell: ['tg', '🔴 매도 알림', '절반 매도 포함'],
  tgRisk: ['tg', '⚠ 위험 알림', '하루 손실 한도 · 브레이크 · 새 매수 멈춤 · 손절 안 됨'],
  tgDaily: ['tg', '📊 하루 요약', '자정 지나 어제 것 · 지금 모드만'],
  tgMiss: ['tg', '✗ 유진 못 삼 알림', '사려다 못 산 이유 · 같은 것 10분 1번 · 하루 60'], // 🎯 v228.50
  monthRep: ['tg', '📅 월간 손익표 보내기', '매달 1일 09:05 지난달 표 (CSV)'], // 📅 v228.69
};
// '바뀜' 표시 안 함 (키·주소는 원래 비어 있는 값)
const NODIFF = new Set(['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayIP', 'relayKey', 'tgToken', 'tgChat']);
// 거래 방식 · 맡길 돈은 사람마다 원래 다른 값 → '바뀜' 수에 안 셈 · '기본값으로' 버튼 없음 (한 번 잘못 눌러 실전 금액·방식이 바뀌지 않게)
export const NORESET = new Set(['mode', 'capitalKRW']);
// 돈·크기 칸은 '기본값으로' 누를 때 한 번 더 물어봄
const ASK = new Set(['maxPositionPct', 'riskPerTradePct', 'dailyLossPct', 'aiDailyBudgetKRW', 'maxOpen']);
const SCHED = ['noEntryMin', 'flattenMin'];

// 칸의 기본값을 화면(form) 값 모양으로 — 모두 store.js DEFAULT_SETTINGS 에서 (main.js fillForm 과 같은 변환)
export function formDefault(name, D = DEFAULT_SETTINGS) {
  if (NODIFF.has(name)) return null;
  if (name.startsWith('am-') && D.stfPlan !== 'off' && Object.prototype.hasOwnProperty.call(STF_AM, name.slice(3))) return 'stf'; // 🧠 v228.76 1층 모델 칸
  if (name === 'am-ACE' && D.aceHk !== 'off') return 'hk'; // 👔 v228.68 승우 기본은 Haiku (aceHk 켬)
  if (name.startsWith('am-')) return D.agentModels?.[name.slice(3)] ?? null;
  const sch = D.schedule || {};
  switch (name) {
    case 'wdS': return sch.weekday?.[0] ?? null;
    case 'wdE': return sch.weekday?.[1] ?? null;
    case 'weS': return sch.weekend?.[0] ?? null;
    case 'weE': return sch.weekend?.[1] ?? null;
    case 'always': return String(!!sch.always);
    case 'holidays': return (sch.holidays || []).join(', ');
    case 'favorites': return (D.favorites || []).join(', ');
    case 'macroList': return typeof D.macroList === 'string' && D.macroList.trim() ? D.macroList : MACRO_2027;
    case 'wideMinEok': return D.wideMinKRW == null ? null : String(D.wideMinKRW / 1e8);
    case 'dipWait': return D.dipWait === true ? 'true' : D.dipWait === 'shadow' || D.dipShadow !== false ? 'shadow' : 'false'; // 🚀⑥ 기본 그림자 (main.js 와 같은 변환)
    case 'maxLossPct': return D.maxLossPct == null ? '' : String(D.maxLossPct); // 💪 v196 비움 = 매수 강도 따라감
  }
  if (SCHED.includes(name)) return sch[name] == null ? null : String(sch[name]);
  if (!(name in D)) return null;
  const v = D[name];
  return typeof v === 'object' ? null : String(v);
}
const same = (a, b) => {
  if (a === b) return true;
  const x = String(a ?? '').trim(), y = String(b ?? '').trim();
  if (x === y) return true;
  if (x !== '' && y !== '' && Number.isFinite(+x) && Number.isFinite(+y)) return +x === +y;
  return x.replace(/\s+/g, ' ') === y.replace(/\s+/g, ' ');
};
export const isChanged = (name, value, D) => { if (NORESET.has(name)) return false; const d = formDefault(name, D); return d != null && !same(value, d); };

// ☁️ v228.89 서버 보기 저장 diff (저장 줄 '저장 안 한 변경 N개'와 저장 때 보내는 칸이 같은 diff)
//  c: 화면 → 설정 · srv: 서버 설정 · base: 채운 직후 화면 → 설정 (서버 값과 모양만 다른 칸은 대표님이 고친 게 아님) · skip: 안 보내는 칸 (키 등)
export function patchOf(c, srv, base = null, skip = new Set()) {
  const patch = {};
  for (const [k, v] of Object.entries(c || {})) {
    if (skip.has(k)) continue;
    const j = JSON.stringify(v);
    if (j === JSON.stringify(srv?.[k])) continue;
    if (base && j === JSON.stringify(base[k])) continue;
    patch[k] = v;
  }
  return patch;
}

// ── 화면 (브라우저에서만)
// 📁 v181: 묶음 열림은 이 탭에 있는 동안만 기억 (앱을 켜거나 다른 탭에 갔다 오면 전부 접힘 · 폰에 저장 안 함)
export const OPEN_KEY = 'pt.sui'; // 예전(v177~v180) 저장 자리 — 켤 때 지움
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// pending: () => 저장 안 한 변경 수 (☁️ 서버 보기: 저장 때 서버로 보낼 칸 수 · 아니면 null = 화면 칸 비교)
// crew: () => 👥 지금 실제 방식 표 HTML · use: () => { 칸 이름: { why, other } } 지금 매수 회의에 안 쓰는 칸 (회색)
export function setupSettingsUI({ form, status, pending, crew, use } = {}) {
  const f = form || document.querySelector('#settings');
  if (!f || f.dataset.sui) return null;
  f.dataset.sui = '1';
  const doc = f.ownerDocument, mk = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const ctl = n => f.elements[n];
  try { localStorage.removeItem(OPEN_KEY); } catch { /* 없음 */ }
  let mem = {}; // 대표님이 이 탭에서 연 묶음 (탭 들어올 때 비움)
  // ① 위: 요약 · 찾기 · 상태 줄
  const top = mk('div', 'px card sui-top');
  top.innerHTML = `<div class="sui-status" id="sui-status"></div>
    <div class="sui-tools"><button type="button" id="sui-changed" class="sui-chg"></button>
    <input id="sui-q" type="search" enterkeyhint="search" placeholder="🔎 설정 찾기" aria-label="설정 찾기" autocomplete="off" spellcheck="false"></div>
    <p class="note sui-empty hide" id="sui-empty">찾는 설정이 없어요.</p>`;
  f.parentNode.insertBefore(top, f);
  // ② 묶음
  const G = {};
  for (const g of GROUPS) {
    const d = mk('details', 'px sgrp'); d.id = 'sg-' + g.id; d.dataset.g = g.id;
    d.innerHTML = `<summary><span class="sg-t">${esc(g.t)}</span><span class="sg-n"></span></summary>`;
    const body = mk('div', 'sg-body'); d.appendChild(body);
    if (g.note) body.appendChild(mk('p', 'note sg-note', esc(g.note)));
    G[g.id] = { d, body, items: [] };
  }
  // ③ 칸마다 한 줄 (label 안 글자 → 짧은 이름, 원래 글은 찾기용)
  const rows = {};
  for (const el of [...f.elements]) {
    const n = el.name; if (!n || rows[n]) continue;
    const L = el.closest('label');
    if (!L || !f.contains(L)) continue;
    if (L.hidden) continue; // 🐞 v228.16 숨긴 칸(성안 모델)은 줄·회색 글·기본값 버튼을 안 만듦 (빈 줄이 보이던 것)
    const meta = FIELDS[n] || [null, null, null];
    const orig = [...L.childNodes].filter(x => x !== el && !(x.contains && x.contains(el))).map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim();
    for (const x of [...L.childNodes]) if (x !== el) L.removeChild(x);
    const short = meta[1] || orig.replace(/\s*\(.*$/, '') || n;
    const hint = meta[2] != null && meta[2] !== '' ? meta[2] : (meta[1] ? '' : (orig.match(/\((.*)\)/)?.[1] || ''));
    L.insertBefore(mk('span', 'sl', `${esc(short)} <i class="sdot hide" title="기본값과 달라요">● 바뀜</i>`), el);
    const row = mk('div', 'srow'); row.dataset.name = n;
    const opts = el.tagName === 'SELECT' ? [...el.options].map(o => `${o.textContent} ${o.value}`).join(' ') : '';
    row.dataset.q = `${short} ${hint} ${orig} ${n} ${opts}`.replace(/\s+/g, ' ').toLowerCase();
    L.parentNode.insertBefore(row, L); row.appendChild(L);
    const h = mk('div', 'shint');
    h.innerHTML = `<span>${esc(hint)}</span>` + (formDefault(n) != null && !NORESET.has(n) ? `<button type="button" class="sdef hide" data-def="${esc(n)}">기본값으로</button>` : '');
    row.appendChild(h);
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', short);
    rows[n] = row;
  }
  // ④ 순서대로 묶음에 넣기: 칸 줄 · fieldset(칸이 들어 있으면 그 칸 묶음) · 나머지(설명 등)는 바로 앞 칸을 따라감
  const flat = [];
  for (const c of [...f.children]) {
    if (c.classList.contains('two')) flat.push(...[...c.children]); else flat.push(c);
  }
  const groupOf = groupIn;
  const itemOf = new Map(); let lastRow = null, lastG = 'conn', submitRow = null, disc = null;
  const follow = [];
  for (const node of flat) {
    if (node.tagName === 'H2') { node.remove(); continue; }
    if (node.tagName === 'SPAN' && !node.textContent.trim() && !node.children.length) { node.remove(); continue; }
    if (node.querySelector?.('button[type=submit]')) { submitRow = node; continue; }
    if (node.tagName === 'P' && /수익을 보장하지/.test(node.textContent)) { disc = node; continue; }
    let names = [];
    if (node.classList?.contains('srow')) names = [node.dataset.name];
    else names = [...(node.querySelectorAll?.('[name]') || [])].map(x => x.name).filter(Boolean);
    if (names.length) {
      const key = names.find(x => FIELDS[x]) || names[0];
      const it = { node, key, g: groupOf(key), fol: [] };
      itemOf.set(node, it); G[it.g].items.push(it); lastRow = it; lastG = it.g;
      continue;
    }
    // 설명 · 버튼 줄 · 결과 칸
    const txt = node.textContent || '';
    let to = lastRow;
    if (node.querySelector?.('#t-public, #t-check, #t-order') || node.id === 't-out') to = { conn: true };
    else if (/^최대 심사 수:/.test(txt.trim()) && rows.maxReview) to = itemOf.get(rows.maxReview) || lastRow;
    else if (/^팀 눈높이 검사:/.test(txt.trim()) && rows.teamCheck) to = itemOf.get(rows.teamCheck) || lastRow;
    if (to?.conn) { follow.push(node); continue; }
    if (node.classList?.contains('note') && node.tagName === 'P') { const w = mk('details', 'smore'); w.innerHTML = '<summary>자세히</summary>'; node.replaceWith(w); w.appendChild(node); node.removeAttribute('hidden'); (to ? to.fol : G[lastG].items).push(to ? w : { node: w, g: lastG, fol: [] }); continue; }
    if (to) to.fol.push(node); else G[lastG].items.push({ node, g: lastG, fol: [] });
  }
  const rank = Object.keys(FIELDS);
  const pos = it => { const k = MAIN.indexOf(it.key); if (it.g === 'main' && k >= 0) return k; const i = rank.indexOf(it.key); return i < 0 ? 1e9 : i; };
  // 묶음 순서: 칸은 FIELDS 순서, 따라온 설명은 그 칸 바로 뒤
  for (const g of GROUPS) {
    const { body, items } = G[g.id];
    items.sort((a, b) => pos(a) - pos(b));
    for (const it of items) { body.appendChild(it.node); for (const x of it.fol) { x.classList?.add('sfol'); body.appendChild(x); } }
  }
  for (const x of follow) { x.classList.add('sfol'); G.conn.body.appendChild(x); }
  // 🧪 전부 기본값(자동)으로
  // 👥 v228.89 지금 실제 방식 표 (👥 직원·AI 묶음 맨 위 · 설정·상태로 계산)
  const crewBox = mk('div', 'sui-crewnow hide'); crewBox.id = 'sui-crewnow';
  G.crew.body.insertBefore(crewBox, G.crew.body.firstChild);
  const crewPaint = () => { let h = ''; try { h = crew?.() || ''; } catch { h = ''; } crewBox.innerHTML = h; crewBox.classList.toggle('hide', !h); };
  const proofBtn = mk('div', 'btnrow sfol', '<button type="button" id="sui-proof-reset">🧪 전부 기본값(자동)으로</button>');
  G.proof.body.insertBefore(proofBtn, G.proof.body.children[1] || null);
  // 붙이기: 💾 백업 말고는 form 안 (저장 그대로), 💾 백업은 form 뒤 카드를 그대로 옮겨 담음
  const adv = mk('details', 'px sadv', '<summary><span class="sg-t">🔧 고급</span><span class="sg-n"></span></summary><div class="sadv-body"></div>'); adv.id = 'sg-adv';
  for (const g of GROUPS) if (g.id !== 'backup' && !ADV.includes(g.id)) f.appendChild(G[g.id].d);
  f.appendChild(adv); for (const id of ADV) adv.lastChild.appendChild(G[id].d); // ✈️ v216 묶음이 늘어도 💾 백업만 form 밖
  const bk = doc.querySelector('#bk-save')?.closest('.card');
  if (bk && bk.parentNode) {
    bk.parentNode.insertBefore(G.backup.d, bk);
    for (const c of [...bk.children]) { if (c.tagName === 'H2') continue; G.backup.body.appendChild(c); }
    bk.remove();
  } else f.parentNode.insertBefore(G.backup.d, f.nextSibling);
  // 가상 매매 초기화는 💾 백업 묶음으로 (form 밖이어도 id 로 동작)
  const rd = doc.querySelector('#reset-dry');
  if (rd) { const r = mk('div', 'btnrow'); r.appendChild(rd); G.backup.body.appendChild(r); }
  // 💾 묶음은 칸(.srow)이 없어서 찾기용 글을 따로 붙임
  for (const c of G.backup.body.children) c.dataset.q = `백업 복원 내보내기 가져오기 설정 파일 가상 매매 초기화 잔고 ${c.textContent || ''}`.replace(/\s+/g, ' ').toLowerCase();
  // ⑤ 아래 고정 저장 줄
  const bar = mk('div', 'sui-bar');
  bar.innerHTML = '<div class="sui-dirty" id="sui-dirty">바뀐 것 없음</div><div class="sui-msg" id="sui-msg"></div>';
  if (submitRow) { submitRow.classList.add('sui-save'); bar.appendChild(submitRow); }
  f.appendChild(bar);
  if (disc) { disc.classList.add('sui-disc'); f.appendChild(disc); }
  // 남은 빈 .two 정리
  for (const t of [...f.querySelectorAll(':scope > .two')]) if (!t.querySelector('[name], button, pre')) t.remove(); else G.rules.body.appendChild(t);
  // 저장 결과 줄(#t-out)은 🔑 묶음 안에 있어도 아래 줄에 한 번 더 보여 줌
  // 아래 근무 버튼 줄(footer) 바로 위에 붙게: 그 높이를 재서 맞춤
  const foot = doc.querySelector('footer.bar');
  const fitBar = () => { const h = foot?.offsetHeight; if (!h) return; bar.style.bottom = h + 6 + 'px'; }; // ⬇ 아래 줄은 화면 맨 아래에 붙어 있음 → 그 높이 바로 위
  if (foot && typeof ResizeObserver !== 'undefined') new ResizeObserver(fitBar).observe(foot);
  doc.defaultView?.addEventListener?.('resize', fitBar);
  const tout = doc.querySelector('#t-out'), msg = bar.querySelector('#sui-msg');
  if (tout && typeof MutationObserver !== 'undefined') new MutationObserver(() => { msg.textContent = (tout.textContent || '').split('\n')[0].slice(0, 80); }).observe(tout, { childList: true, characterData: true, subtree: true });

  // ── 상태
  let snap = {}, onlyChanged = false, query = '', lastDirty = 0;
  const val = n => ctl(n)?.value ?? '';
  const names = () => [...new Set([...f.elements].filter(e => !e.closest?.('label')?.hidden).map(e => e.name).filter(Boolean))]; // 🐞 v228.16 숨긴 칸은 '바뀜' 수에 안 셈
  const changedNames = () => names().filter(n => isChanged(n, val(n)));
  // 저장 안 한 변경 수: ☁️ 서버 보기면 저장 때 보낼 칸 수 (같은 diff) · 아니면 화면 칸 비교
  const formDirty = () => names().filter(n => n in snap && !same(snap[n], val(n))).length;
  const dirtyNow = () => { let p = null; try { p = pending?.(); } catch { p = null; } return Number.isFinite(p) ? p : formDirty(); };
  // 지금 매수 회의에 안 쓰는 칸: 회색 + 작은 글 (고칠 수는 있음)
  function idlePaint() {
    let u = {}; try { u = use?.() || {}; } catch { u = {}; }
    for (const [n, row] of Object.entries(rows)) {
      const x = u[n]; row.classList.toggle('sui-idle', !!x);
      let t = row.querySelector('.sidle');
      if (!x) { t?.remove(); continue; }
      if (!t) { t = mk('div', 'sidle'); row.appendChild(t); }
      t.textContent = `${x.why}${x.other ? ` · ${x.other}` : ''}`;
    }
  }
  // 🔑 자동으로 여는 때: Claude 키가 없을 때 · 실전(자동 주문)인데 빗썸 키·서버 주소가 없을 때 (가상·직접 주문은 Claude 키만)
  const missing = () => ['claudeKey', ...(val('mode') === 'live' ? ['bithumbKey', 'bithumbSecret', 'relayIP'] : [])].some(n => ctl(n) && !String(val(n)).trim());
  const macroWarn = () => (doc.querySelector('#macroWarn')?.textContent || '').trim();
  // 대표님이 직접 연 것·닫은 것만 기억 (찾기·자동으로 연 것은 기억 안 함)
  for (const g of GROUPS) G[g.id].d.querySelector('summary').addEventListener('click', () => setTimeout(() => {
    if (filtering()) return;
    mem[g.id] = G[g.id].d.open ? 1 : 0;
  }, 0));
  adv.querySelector('summary').addEventListener('click', () => setTimeout(() => { if (!filtering()) mem.adv = adv.open ? 1 : 0; }, 0));
  const filtering = () => onlyChanged || !!query;
  function restoreOpen() {
    // 📁 v181: 처음엔 전부 접힘 (🔑 키 없음 · 📅 일정 경고는 묶음 이름 옆 글자로 알림)
    for (const g of GROUPS) G[g.id].d.open = mem[g.id] === 1;
    adv.open = mem.adv === 1; adv.classList.remove('sui-off');
  }
  function marks() {
    const ch = new Set(changedNames());
    for (const [n, row] of Object.entries(rows)) {
      const c = ch.has(n);
      row.classList.toggle('chg', c);
      row.querySelector('.sdot')?.classList.toggle('hide', !c);
      row.querySelector('.sdef')?.classList.toggle('hide', !c);
    }
    for (const g of GROUPS) {
      const n = [...ch].filter(x => groupIn(x) === g.id).length;
      G[g.id].d.querySelector('.sg-n').textContent = [g.id === 'conn' && missing() ? '🔑 키 필요' : '', g.id === 'safe' && macroWarn() ? '⚠ 일정' : '', n ? `바뀜 ${n}` : ''].filter(Boolean).join(' · ');
    }
    { const n = [...ch].filter(x => ADV.includes(groupIn(x))).length; adv.querySelector('.sg-n').textContent = [macroWarn() ? '⚠ 일정' : '', n ? `바뀜 ${n}` : ''].filter(Boolean).join(' · '); }
    top.querySelector('#sui-changed').textContent = onlyChanged ? `✕ 전체 보기 (기본값과 다른 설정 ${ch.size}개)` : `● 기본값과 다른 설정 ${ch.size}개`;
    top.querySelector('#sui-changed').classList.toggle('on', onlyChanged);
    const dirty = dirtyNow();
    idlePaint();
    bar.querySelector('#sui-dirty').textContent = dirty ? `저장 안 한 변경 ${dirty}개` : '바뀐 것 없음';
    bar.classList.toggle('dirty', !!dirty);
    lastDirty = dirty;
    return ch;
  }
  function applyFilter() {
    const ch = marks();
    const q = query.trim().toLowerCase();
    let any = 0;
    for (const g of GROUPS) {
      const { d, body } = G[g.id]; let gHit = 0;
      // 묶음 이름이 맞으면 (예: '백업' · '안전') 그 묶음 전체
      const gq = !!q && !onlyChanged && g.t.toLowerCase().includes(q);
      const hit = row => gq || ((!onlyChanged || ch.has(row.dataset.name)) && (!q || row.dataset.q.includes(q)));
      for (const node of body.children) {
        if (!filtering()) { node.classList.remove('sui-off'); continue; }
        let show = false;
        if (node.classList.contains('srow')) show = hit(node);
        else if (gq) { show = true; for (const r of node.querySelectorAll('.srow')) r.classList.remove('sui-off'); }
        else if (node.dataset.q && !node.querySelector('.srow')) show = !onlyChanged && !!q && node.dataset.q.includes(q);
        else {
          const rs = [...node.querySelectorAll('.srow')];
          if (rs.length) { for (const r of rs) r.classList.toggle('sui-off', !hit(r)); show = rs.some(hit) || (onlyChanged && !q && node.querySelector('[name=coinMode]') && ch.has('coinMode')); }
        }
        node.classList.toggle('sui-off', !show); if (show) gHit++;
      }
      if (!filtering()) { for (const r of body.querySelectorAll('.srow.sui-off')) r.classList.remove('sui-off'); d.classList.remove('sui-off'); continue; }
      d.classList.toggle('sui-off', !gHit); if (gHit) { d.open = true; any++; }
    }
    if (filtering()) { const hit = ADV.some(id => !G[id].d.classList.contains('sui-off')); adv.classList.toggle('sui-off', !hit); adv.open = hit; }
    top.querySelector('#sui-empty').classList.toggle('hide', !filtering() || !!any);
    if (!filtering()) restoreOpen();
  }
  function statusLine() {
    const s = (() => { try { return status?.() || {}; } catch { return {}; } })();
    const mode = { live: '🔴 실전 (자동 주문)', hand: '🟡 직접 주문 (알림)', dry: '🟢 가상' }[s.mode || val('mode')] || (s.mode || val('mode'));
    const won = x => Math.round(+x || 0).toLocaleString('ko-KR');
    // 자동 매수: 🤖 오토 모드 또는 ⚡ 스캘핑(가상·실전은 결재 없이 바로 삼) — 둘 다 아니면 끔
    const buy = s.auto ? '🤖 오토 모드' : s.scalp ? '⚡ 바로 삼 (스캘핑)' : '끔 (결재·알림)';
    const mw = macroWarn();
    top.querySelector('#sui-status').innerHTML = `<span>모드 <b>${esc(mode)}</b></span><span>자동 매수 <b>${esc(buy)}</b></span><span>오늘 AI <b>${won(s.ai)}원</b> / ${won(s.budget ?? val('aiDailyBudgetKRW'))}원</span>` + (mw ? `<span class="sui-warn">${esc(mw)}</span>` : '');
  }
  // 다시 고치기 시작하면 '저장했습니다.' 는 지움 ('저장 안 한 변경 n개' 와 엇갈리지 않게)
  const edited = () => { marks(); if (lastDirty > 0) msg.textContent = ''; };
  // 🐞 v228.272 숫자 칸이 규칙에 안 맞으면 브라우저가 저장을 막는데, 접힌 칸이면 아무 말도 없었음 → 그 칸을 펴고 이름을 알려 줌
  let badAt = 0;
  f.addEventListener('invalid', ev => {
    const el = ev.target; for (let p = el.parentElement; p && p !== f; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
    if (Date.now() - badAt < 300) return; badAt = Date.now(); // 여러 칸이면 첫 칸만
    msg.textContent = `⚠ 저장 안 됨: '${FIELDS[el.name]?.[1] || el.name}' 값을 확인해 주세요`;
  }, true);
  f.addEventListener('input', edited);
  f.addEventListener('change', edited);
  f.addEventListener('click', ev => {
    const b = ev.target.closest?.('.sdef'); if (b) { const n = b.dataset.def, d = formDefault(n); if (d != null && ctl(n)) { if (ASK.has(n) && !confirm(`'${FIELDS[n]?.[1] || n}' 를 기본값 ${d} 로 바꿀까요?\n저장을 눌러야 적용돼요.`)) return; ctl(n).value = d; ctl(n).dispatchEvent(new Event('change', { bubbles: true })); } applyFilter(); return; }
    if (ev.target.closest?.('[data-cm]')) setTimeout(marks, 0);
    if (ev.target.closest?.('#coin-chips')) setTimeout(marks, 0);
    if (ev.target.id === 'sui-proof-reset') {
      const ns = Object.keys(FIELDS).filter(n => groupIn(n) === 'proof' && ctl(n) && isChanged(n, val(n)));
      if (!ns.length) { msg.textContent = '🧪 이미 모두 기본값이에요.'; return; }
      if (!confirm(`🧪 자동 증명 장치 ${ns.length}개를 기본값(자동)으로 되돌릴까요?\n저장을 눌러야 적용돼요.`)) return;
      for (const n of ns) ctl(n).value = formDefault(n);
      msg.textContent = `🧪 ${ns.length}개를 기본값으로 바꿨어요. 저장을 눌러 주세요.`;
      applyFilter();
    }
  });
  top.querySelector('#sui-changed').onclick = () => { onlyChanged = !onlyChanged; applyFilter(); };
  top.querySelector('#sui-q').addEventListener('input', e => { query = e.target.value; applyFilter(); });
  // iPhone '검색' 키: 키보드만 닫음 (설정 form 밖이라 저장은 안 됨)
  top.querySelector('#sui-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  restoreOpen();
  const api = {
    // main.js fillForm 끝 · 저장 뒤에 부름: 지금 값을 '저장된 값'으로
    loaded() { fitBar(); snap = Object.fromEntries(names().map(n => [n, val(n)])); if (!filtering()) restoreOpen(); statusLine(); crewPaint(); applyFilter(); },
    refresh() { statusLine(); crewPaint(); applyFilter(); },
    // 📁 v181 탭에 들어올 때: 묶음·속 접기 전부 닫고 찾기·'바뀐 것만'도 처음 보기로 (넣고 저장 안 한 값은 그대로)
    collapse() {
      mem = {}; query = ''; onlyChanged = false;
      const q = top.querySelector('#sui-q'); if (q) q.value = '';
      for (const d of f.querySelectorAll('details')) d.open = false;
      applyFilter();
    },
    dirty() { return dirtyNow(); }, // 저장 안 한 변경 수 (탭 바꿀 때 지우지 않으려고 · 저장 줄과 같은 수)
    groups: G, rows,
  };
  return api;
}

// 🐞 v226.14 ⚙ 숫자 칸 저장: 빈 칸은 예전 값 그대로 (예전엔 Number('') = 0 으로 저장 → 하루 손실 0% 면 매수 전부 막힘 등)
//  0 이하가 말이 안 되는 칸도 예전 값 · 범위 밖은 끝값으로 · get(k) → 칸 글 (없으면 null) · 돌려줌: 예전 값으로 둔 칸 수
export const NUM_POS = new Set(['dailyLossPct', 'capitalKRW', 'maxPositionPct', 'riskPerTradePct', 'maxTradesPerDay', 'analysisEveryMin', 'approvalTimeoutMin', 'debateRounds', 'candidates']);
export const NUM_MIN = { maxOpen: 1, feePct: 0.01, aiDailyBudgetKRW: 0, stockMockCapUSD: 100, stockDcaDay: 1, stockDcaUSD: 0, stockLiveDcaUSD: 0, stockLimOrdPct: 1, stockLimDayPct: 1, stockLimOrdUSD: 0, stockLimDayUSD: 0, timeStopMin: 0, partialTakePct: 0, reuseMin: 0, minConfidence: 0, minSizePct: 0, probeBand: 0, reviewTalkCap: 0, noEntryMin: 0, flattenMin: 0 };
export function numsSave(c, get, keys) {
  let kept = 0;
  for (const k of keys) {
    const raw = get(k);
    if (raw == null) continue;
    if (String(raw).trim() === '') { if (k !== 'maxLossPct') kept++; continue; } // 빈 칸: 예전 값 그대로 (maxLossPct 는 비우면 '매수 강도 따라감' · 따로 처리)
    let v = Number(raw);
    if (!Number.isFinite(v)) continue;
    if (NUM_POS.has(k) && !(v > 0)) { kept++; continue; }
    if (k in NUM_MIN && v < NUM_MIN[k]) v = NUM_MIN[k];
    if (k === 'maxOpen') v = Math.round(v);
    if (k === 'stockDcaDay') v = Math.min(28, Math.round(v)); // 📈 v228.173 자동 적립 날 1~28
    if (k === 'stockLimOrdPct' || k === 'stockLimDayPct') v = Math.min(100, v); // 🧠 v228.174 한도 % 1~100
    if (c.schedule && k in c.schedule) c.schedule[k] = v; else c[k] = v;
  }
  return kept;
}
