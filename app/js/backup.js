// 💾 백업 · 불러오기
//  폰 안에만 있는 기록(거래 일지 · 직원 성적 · 📚 수칙 · 그림자 채점 · 설정)을 파일 하나로.
//  빗썸·Claude 키와 전달 서버 비밀번호는 절대 넣지 않음. 불러올 때는 지금 폰의 키를 그대로 둠.
//  보유 코인·대기 주문 같은 "지금 상태"(state)는 백업에 넣지 않음 (옛 보유 코인이 되살아나면 위험).
import { gcFixS, m6FixS, cbFixS, predShrink, DEFAULT_SETTINGS, swap226Fix, fabTierFix, desk5Fix, desk10Fix, aceCapFix, stfFix, stfHiFix, wkFixS, blFixS, ubFixS, rlFixS, dmFixS, lmFixS, mrFixS, mr2FixS, ipFixS, sbFixS, ggFixS, mbFixS, tkFixS, ylFixS, amFixS, vsFixS, dwFixS, m3FixS, sqFixS, abFixS, csFixS, swFixS, bbFixS, beOffFixS, mfFixS, s4FixS, hdFixS, mkFixS, rrFixS, exFixS, wfFixS, dgFixS, upFixS, clFixS, agFixS, alFixS, tdFixS, mtFixS, skFixS } from './store.js';
export const BACKUP_APP = 'pixel-trading-backup';
export const LIVE_CTL_KEYS = Object.freeze(['stockLive', 'stockLiveAdopt', 'stockAiResume']); // 🔒 v228.174 검토: 토스 실전 단추 칸 (백업에서 안 불러옴)
export const SECRET_KEYS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat', 'fenceTok']; // ☁️ v228 fenceTok: 서버 안의 앱만 갖는 주문 표 (어디에도 안 보냄) // ✈️ v216 텔레그램 봇 토큰·채팅 ID 도 안 넣음
// 🐞 v226.14 이 폰 값 그대로 두는 설정 (불러와도 안 바뀜): 가상/실전 모드 · 전달 서버 주소 · 서버 보기 · 자본 · AI 하루 예산 · 오늘 임시 근무(schedule.extra)
//  SAFE_DEF: 이 폰에 값이 없으면 백업 값도 안 씀 (기본값으로 · 가상·서버 안 봄) · 나머지는 이 폰에 없을 때만 백업 값
export const KEEP_LOCAL = ['mode', 'relayIP', 'srvMode', 'capitalKRW', 'aiDailyBudgetKRW'];
const SAFE_DEF = new Set(['mode', 'relayIP', 'srvMode']);
// 🐞 v226.14 재검사: 자본·AI 예산은 이 폰이 이미 쓰던 폰일 때만 이 폰 값 (빗썸 키가 있거나 기본값에서 바꿈) · 새 폰·초기화한 폰은 첫 켜짐에 저장된 기본값 대신 백업 값
const SETUP_ONLY = new Set(['capitalKRW', 'aiDailyBudgetKRW']);
const setUp = (cur, k) => !!(cur.bithumbKey || cur.bithumbSecret) || cur[k] !== DEFAULT_SETTINGS[k];
// 지금 상태 · 금방 다시 생기는 캐시 · 이 폰 저장소 기록(quotaLog: 꽉 차서 줄인 횟수)은 뺌
export const SKIP = new Set(['tgSent', 'tgStat', 'state', 'lastTick', 'console', 'cacheSeen', 'cacheGaps', 'newsCache', 'reuse', 'chartSel', 'lastResult', 'bkDay', 'quotaLog', 'mcap', 'errlog', 'errdays', 'fold', 'idbAsk', 'setupStats', 'buyStr', 'setupStatsTF', 'srvHost', 'srvRun', 'updReq', 'srvOn', 'srvSeq', 'srvChip', 'sosLog', 'dataUse', 'devId', 'robust']); // 🆕 v226.11 updReq: 이 폰 새로고침 요청 // ☁️ v226 서버 표시·근무 상태는 그 기계 것 (폰에 옮기면 안 됨) // 🌵 v196 buyStr: 오늘 가뭄 완화 상태 (날짜가 바뀌면 처음으로) // 📐 v195 setupStats: 차트 자리 성적 (받아 둔 차트로 다시 셈) // 💽 v180 idbAsk: 이 폰에 '오래 보관' 물어봤는지 // 📊 mcap: 시총 캐시 (다시 받으면 됨) · 🧯 errlog·errdays · 📂 fold: 이 폰 화면용
// 🐞 v228.16 이 기계 표시(큰 저장소 지운 목록·씀 · 서버 보유·장부·임대·대화 위치·새 앱 기억·안내)는 백업에 안 넣고 불러와도 안 씀 (SKIP 과 따로: 서버 보기 허용 목록(SKIP 사본)은 그대로)
export const DEV_ONLY = new Set(['idbGone', 'idbUsed', 'srvPos', 'srvDay', 'srvRecs', 'srvLease', 'srvCnt', 'srvConAt', 'srvAutoUpd', 'srvGuide', 'stockAiSt']); // 📈💰 v228.170 stockAiSt: 이 폰 오늘 아이(주식 AI) 비용 계량 (지금 상태 · 옛 백업이 오늘 쓴 돈을 0으로 되돌려 예산을 넘지 않게)
// 🛡 v170: 깨진 원본 사본('<key>.bad')은 백업에 안 넣음 (설정 사본엔 키가 들어 있을 수 있음)
const isBadCopy = name => /\.bad2?$/.test(name); // '.bad2': 두 번째 사고 원본
// 불러올 때 모양 검사 (깨진 값으로 덮어쓰지 않음)
const SHAPE = { journal: Array.isArray, preds: Array.isArray, stockLog: Array.isArray, stockProofSt: v => !!v && typeof v === 'object' && !Array.isArray(v), stockMock: v => !!v && typeof v === 'object' && !Array.isArray(v) && (v.v === 1 || (v.v === 2 && !!v.w && typeof v.w === 'object')) && Array.isArray(v.trades), stockLive: v => !!v && typeof v === 'object' && !Array.isArray(v) && v.v === 2 && !!v.w && typeof v.w === 'object' && Array.isArray(v.trades), settings: v => !!v && typeof v === 'object' && !Array.isArray(v) };
const PREFIX = 'pt.';

const keysOf = ls => Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter(k => k && k.startsWith(PREFIX));

export function makeBackup(ls = globalThis.localStorage, now = Date.now()) {
  const data = {};
  for (const k of keysOf(ls)) {
    const name = k.slice(PREFIX.length);
    if (SKIP.has(name) || DEV_ONLY.has(name) || isBadCopy(name)) continue;
    let v = ls.getItem(k);
    if (name === 'settings') {
      try { const o = JSON.parse(v); for (const s of SECRET_KEYS) delete o[s]; v = JSON.stringify(o); } catch { continue; }
    }
    data[name] = v;
  }
  return { app: BACKUP_APP, v: 1, at: new Date(now).toISOString(), data };
}

// 🔧 v178 증명 장치 상태 (기록(preds·journal·makerLog)에서 하루 요약·켜짐을 쌓아 가는 것): 백업에 없으면(그 장치가 생기기 전 백업) 불러올 때 지움 → 새로 시작
//  지우지 않으면 '마지막으로 요약한 날'·켜진 상태가 방금 되돌린 기록보다 앞을 가리켜, 그 날들은 다시 요약되지 않고
//  ×1.5 · 벌점 같은 켜진 장치를 끌 증거(그 뒤 거래·줄)가 사라짐. 지운 장치는 다음 10분 점검에서 되돌린 기록으로 처음부터 다시 증명 (증명 전엔 예전대로)
//   v169 scoreDaily · scoreBar(🛑 브레이크 · 🌫 회색 · ⭐ 끄기) · v172 simUp(🎲 시완 개선) · v173 makerDaily · makerBar(매수호가 대기) · hourDaily · hourBar(🕒 시간대)
//   v175 combo175(✖ 조합) · kimp175(🌏 김프) · feeLearn175(💸 비용 문턱)
//   v176 protOff(🛡 보호 장치 풀기 증명 · 유령 기록에서) · newsGate(📰 뉴스 관문 증명 · 기사 기록에서)
//   v179 evDaily(🎯 날짜별 요약 · 마지막 날) · evGate(🎯 열림·증명) · evModel(🎯 배운 모델: 지우면 다음 점검에서 되돌린 기록으로 다시 배움)
//   v180 tnDaily(🏆 날짜별 선수 요약) · tnState(🏆 우승·증명 · 🤝 의견 갈림 조심 · ⚖ 무게) · cnModel(🤝 합의 모델: 지우면 다음 점검에서 다시 배움)
//   v182 cnbDaily(🤝 합의 가점 날짜별 요약) · cnbState(🤝 합의 가점 증명·켬) · v190 cfState(📊 차트 특징 증명·켬)
//   v186 bigLog(🐘 큰 코인 4시간 그림자 기록) · bigState(🐘 증명·켬) · v187 bigDca(🐘 나눠 사기 증명·켬)
//   v225.7 dvState(🗣📏 토론 근거별 무게 증명·켬 · 되돌림)
//   v226.26 sspState(✂ 스캘핑 나눠 사기 증명·켬) · sspLog(✂ 짝 비교 기록)
//   v226.12 voteState(🗳⚖ 다수결 크기·갈리면 AI로 증명·켬 · 🔧 v226.19 묶음에서 넣음) · v226.19 deskSwap(🎯 1시간 교체 기록·켬) · inspRuleOff(📏 다인 규칙 끄기) · inspGray(🌫 다인 회색 ×0.5)
//   v226.29 sqzHistLog(🗜 유진 히스토그램 그림자 기록·증명·켬 · 데스크 기록과 따로)
//   v228.41 slipReal(📏 실제 미끄러짐 코인별·전체 최근 30건)
//   v228.46 dcState(🔄 토론 기여도 판정 · 토론 영향 k · 요약)
export const LEVER_KEYS = ['meetOneLog', /* 🪑 v228.277 */ 'meetLineLog', /* 📏 v228.275 */ 'swingLog', /* 🌊 v228.273 */ 'confScoreLog', /* 🎯 v228.271 */ 'levLabLog', /* 🎚 v228.269 */ 'riskExpLog', /* 🛡 v228.254 */ 'talkFixSt', /* 🗣 v228.253 */ 'aceSignLog', /* 👔 v228.251 */ 'courtTune', /* ⚖ v228.242 */ 'yjBuyLog', /* 📒 v228.220 */ 'buyMoreSt', /* 🚀 v228.219 */ 'tgtUpSt', /* 🎯 v228.218 */ 'yjFinSt', /* 🏁 v228.209 */ 'riskWhyF', 'yjRepSt', 'apLoopSt', /* 🔁 v228.207 */ 'yjWallF', /* 📓 v228.206 */ 'yjFlowF', /* 🛟 v228.204 */ 'sfxState', 'sfxDaily', 'sfxModel', /* 🧭 v228.202 */ 'riskEaseSt', /* 🛡 v228.199 */ 'repLearnSt', /* 📑 v228.196 */ 'dynSizeSt', 'exitEvSt', /* 📉⚖ v228.195 */ 'yjComboSt', /* 🧪 v228.193 */ 'probeGuardSt', 'tideBarSt', 'meetTwoSt', 'zcSt', 'sigCandSt', 'tkTgSlSt', 'upShadowSt', 'upShadowLog', 'dangolSt', 'shakeGateSt', 'shakeGateLog', 'sceneEvSt', 'candFixSt', 'wfSt', 'dvaSt', 'aceAggrSt', 'aceLearnSt', 'abMeetSt', 'abMeetLog', 'abGateDay', 'seatSwapSt', 'scoreBonusSt', 'dainPassSt', 'yjContraSt' /* 🎯 v228.178 유진 반박 점수 (단계·신호 기록) */, 'strong4St', 'meet3St', 'meet3Log', 'meetFloorSt', 'meetFloorDay', 'dupWaitSt', 'dupWaitLog', 'scoreDaily', 'scoreBar', 'simUp', 'makerDaily', 'makerBar', 'hourDaily', 'hourBar', 'combo175', 'kimp175', 'feeLearn175', 'protOff', 'newsGate', 'evDaily', 'evGate', 'evModel', 'tnDaily', 'tnState', 'cnModel', 'cnbDaily', 'cnbState', 'bigLog', 'bigState', 'bigDca', 'cfState', 'dvState', 'voteState', 'deskSwap', 'inspRuleOff', 'inspGray', 'sspState', 'sspLog', 'lowCutSt', 'dprSt', 'dprLog', 'acevoSt', 'acevoLog', 'dainHkSt', 'dainHkLog', 'newsGateCn', 'sqzHistLog', 'slipReal', 'newsCalSt', 'regimeSt', 'rbLog', 'rbSt', 'tmLog', 'tmSt', 'gate5', 'mfeTgtLog', 'softGate', 'flagTune', 'depthLog', 'jhSt', 'jhUpLog', 'jhFlowLog', 'jhCalLog', 'dcState', 'deskStop', 'deskRes', 'aceHkSt', 'aceHkLog', 'jhTmLog', 'jhTmSt', 'simPassSt', 'simPassLog', 'deskRgSt', 'deskLockLog', 'deskAdd', 'aceCondSt', 'aceCondLog', 'aceFlowSt', 'aceFlowLog', 'aceNoteSt', 'aceNoteLog', 'posLock', 'replayLog', 'shPrune', 'tpLimitLog', 'deskScoreSt', 'keyChkSt', 'srvHl', 'monthRepSt', 'btcLeadSt', 'exitWho', 'tline', 'tyStopSt', 'mixaSt', 'holdBook', 'rsSoftSt', 'wgtSt', 'learnMoreSt', 'barLowSt', 'dainMixSt', 'sgBook', 'sgPickSt', 'sgDeskSt', 'yjGate', 'tgtFitLog', 'ubSt', 'refSt', 'rlSt', 'mixreSt', 'seatOrgSt', 'gridGuardSt', 'mbSt', 'mbBook', 'techLaneSt', 'techLaneLog', 'aceMoreSt', 'aceMoreBook', 'tkSlip', 'techLaneOld', 'yjlSt', 'yjlLog', 'tkWinLog', 'tkMakerSt', 'tkRrSt', 'tkExhSt', 'stockProofSt', 'stockMock', 'stockLive', 'stockKr' /* 🇰🇷 v228.183 국내 4칸 장부 (칸 현금·수량·장부 기록 · 키 없음) */, 'sellFixSt', 'laneLadSt']; // 🔑 v228.174 stockLive (토스 실전 장부 · 키 없음 · 수량·평단·주문 번호만) // 📈 v228.173 stockMock v2 (30:50:20 지갑 장부 · v1 장부도 받아 옮김) // 📈 v228.172 stockMock (주식 모의 장부 · 서버 모드 켤 때 서버로 옮김 · 백업에 없으면 처음부터) // 📈📏 v228.170 stockProofSt (주식팀 증명 기준 지문·시작일 · 백업에 없으면 처음부터 다시) // 📐 v228.117 tkSlip (코인별 실제 손절 밀림 EWMA) · techLaneOld (돌파 예전 방식 그림자 비교 줄) // 👔 v228.111 aceMoreSt (항목마다 3일 연습·하루 수) · aceMoreBook (연습 줄·채점) // 📐 v228.108 techLaneSt (기술마다 크기·3일 끔·방식) · techLaneLog (기술마다 그림자·실전 줄) // 🛠 v228.106 seatOrgSt (AI 자리 출신 💪·🚪 3일 기록만) · gridGuardSt (그리드 지키기 연습·실전·3일 쉼) // 🤝 v228.100 mixreSt (합의·재정리 직원별 연습·실전·3일 쉼) // 🛡 v228.99 rlSt (리스크팀 규칙 공부 규칙마다 연습·실전·3일 쉼·잘 막음) // 🚪 v228.97 ubSt (회의 막힘 풀기) // 🤝 v228.102 dainMixSt (다인 코드+하이쿠 같이 연습·실전·3일 쉼) // 📉 v228.98 barLowSt (기준 점수 반만 내리기 · 자동 복귀) // 🧮 v228.92 refSt (증명 심판 장치별 판정·통과 기억·겹침 열쇠) // 🔭🧱 v228.89 holdBook (관망 성적표 7일 줄) · rsSoftSt (저항 완화 연습·실전·3일 쉼) // 🤝 v228.84 mixaSt (민재·재윤·헌재 Haiku 해석 직원별 연습·실전·3일 쉼) // 📍 v228.82 tyStopSt (태윤 손절 위치 그림자 줄·증명·실전 기록·3일 되돌림) // 🔗🧑‍⚖ v228.69 btcLeadSt (비트코인 따라잡기 배운 값·그림자 줄·3일 쉼) · exitWho (놓친 이익 채점 줄) // 🔐🩺📅 v228.69 keyChkSt (키 점검 결과 · 키 값 없음) · srvHl (서버 건강 알림 시각) · monthRepSt (월간 표 보낸 달) // 🧠 v228.70 deskScoreSt (유진 점수 모델·되돌림) // 🎯 v228.69 tpLimitLog (목표가 미리 걸기 그림자·실전 기록) // ⏳📊📝 v228.67 aceCond·aceFlow·aceNote (승우 조건부 · 체결 힘 · 오답노트) // ⏩🧹 v228.69 replayLog (과거 기록 검사 결과) · shPrune (그림자 정리 명부·유지·되돌릴 값) // 🔒 v228.66 posLock (보유 이익 잠금 채점·배운 칸·3일 그림자) // 🔒 v228.64 deskLockLog // ➕ v228.65 deskAdd (유진 추가 매수 기록·3일 쉼) // 🎯 v228.62 simPassSt · simPassLog // 📉 v228.53 deskRgSt // ⏳ v228.48 jhTmLog · jhTmSt (지훈 팔기 전 타임머신 제안·증명) // 👔 v228.59 aceHkSt · aceHkLog // 🛑 v228.47 deskStop (유진 신호별 손절 위치 학습 · 증명·되돌림) // 🔄 v228.46 dcState · 📡 v228.53 jhSt · jhUpLog · jhFlowLog · jhCalLog // 📰🧭 v228.46 newsCalSt · regimeSt // 📏 v228.41 slipReal · 📝 v228.39 dainHkSt · dainHkLog · 🗳 v226.12 · 🎯🔍 v226.19 · ✂ v226.26 · 🤖 v228.4 lowCutSt (1점 이하 기준 0.5로 낮춤 · 오늘 아낀 수) · ⚡ v226.35 newsGateCn 코인니스 관문 (코인니스 기록에서 다시 증명) · 🗜 v226.29 sqzHistLog // 📏 v228.45 mfeTgtLog · 🎲⏳ v228.45 rbLog · rbSt · tmLog · tmSt · 🔓 v228.44 gate5 // 🛡 v228.46 flagTune · depthLog · 🟠🏜 v228.43 softGate // 🎯 v228.50 deskRes // 📐✅📈 v228.70 tline (추세선 돌파 신호 수·마감 확인 짝·남은 몫 짝·3일 되돌림)
// 🛡 v178 불러오기 순서 · 자리: 중요한 것(설정 · 거래 일지)부터 쓰고, 큰 학습 기록(예측 · 장면 · 자산 곡선 · 이때 샀다면)은 맨 뒤에
//  · 쓰기 전에 전체 크기를 먼저 셈 → 폰 자리(약 5MiB)를 넘으면 큰 학습 기록을 최근 것만 남기도록 미리 줄임
//  · 다시 받으면 되는 캐시(대화·뉴스·시총)는 먼저 비움 (불러온 뒤 다시 시작하면 다시 쌓임)
//  · 쓰다 꽉 차면 그 기록만 더 줄여 다시 · 그래도 안 되면 못 쓴 기록으로 알림 (조용히 반만 불러오지 않음)
export const RESTORE_FIRST = ['settings', 'journal'];
export const RESTORE_LAST = ['preds', 'scene2', 'eqsnap', 'iftrail']; // 이 순서로 맨 뒤 (줄일 수 있는 배열)
export const RESTORE_CLEAR = ['console', 'newsCache', 'mcap'];
export const RESTORE_QUOTA = 5 * 1024 * 1024 * 0.92; // 폰 자리의 92% 까지만 (쓰는 동안 다른 기록이 조금 늘 자리)
export const RESTORE_KO = { settings: '설정', journal: '거래 일지', preds: '예측 채점', scene2: '장면 기록', eqsnap: '자산 곡선', iftrail: '이때 샀다면' };
const bytesOf = s => (/[^\u0000-\u00ff]/.test(s) ? 2 : 1) * s.length; // 아이폰 WebKit (store.js strBytes 와 같음)
const order = name => (RESTORE_FIRST.includes(name) ? RESTORE_FIRST.indexOf(name) : RESTORE_LAST.includes(name) ? 100 + RESTORE_LAST.indexOf(name) : 10);
// 배열 값(JSON)을 최근 keep 개만 → 글
const tail = (val, keep) => { try { const a = JSON.parse(val); return Array.isArray(a) ? JSON.stringify(a.slice(-Math.max(0, keep))) : null; } catch { return null; } };
// 🔧 v178 예측(preds)은 최근 것만 자르지 않고 store.js 와 같은 순서로 줄임: AI 밖 점수판 줄 → 직원 줄 → 점수판 (점수판 근거를 가장 오래 지킴)
const predCut = (val, keep) => { try { const a = JSON.parse(val); if (!Array.isArray(a)) return null; const k = Math.max(0, keep), b = predShrink(a, k); return JSON.stringify(b.length > k ? b.slice(-k) : b); } catch { return null; } }; // 바닥(점수판 800 등)에 걸려 덜 줄면 나머지는 최근 것만
const lenOf = val => { try { const a = JSON.parse(val); return Array.isArray(a) ? a.length : null; } catch { return null; } };

// 돌려줌: { ok, n, why, failed: [이름], cut: { 이름: [원래 건수, 남긴 건수] }, partial, reset(지운 증명 장치 상태 이름 · 있을 때만) }. 설정은 백업 값 위에 지금 폰의 키를 덮어씀
// 💽 v180 큰 저장소: ls 자리에 store.backupLS() (큰 기록은 메모리 → 큰 저장소로) · big(이름) = 폰 자리(5MB)를 안 쓰는 기록 → 크기 셈·줄이기에서 뺌
export function restoreBackup(obj, ls = globalThis.localStorage, { quota = RESTORE_QUOTA, big = () => false } = {}) {
  if (!obj || obj.app !== BACKUP_APP || typeof obj.data !== 'object' || !obj.data) return { ok: false, n: 0, why: '픽셀 트레이딩 백업 파일이 아닙니다', failed: [], cut: {}, partial: false };
  const items = []; let eraFix = null; // 🧠 v226.34
  for (const [name, v] of Object.entries(obj.data)) {
    if (SKIP.has(name) || DEV_ONLY.has(name) || typeof v !== 'string' || !/^[A-Za-z0-9_]+$/.test(name)) continue;
    let val = v;
    if (name === 'settings') {
      try {
        const o = JSON.parse(v), cur = JSON.parse(ls.getItem(PREFIX + 'settings') || '{}');
        for (const s of SECRET_KEYS) { delete o[s]; if (cur[s]) o[s] = cur[s]; }
        for (const k of LIVE_CTL_KEYS) { delete o[k]; if (Object.prototype.hasOwnProperty.call(cur, k)) o[k] = cur[k]; } // 🔒 v228.174 검토: 실전 켜기·장부 맞추기·다시 시작은 백업으로 안 바뀜 (켜기는 카드 두 번 확인으로만)
        for (const k of KEEP_LOCAL) { if (Object.prototype.hasOwnProperty.call(cur, k) && (!SETUP_ONLY.has(k) || setUp(cur, k) || !Object.prototype.hasOwnProperty.call(o, k))) o[k] = cur[k]; else if (SAFE_DEF.has(k)) delete o[k]; }
        // 🎯 v226.24 고침 3: v226.24 전 백업(swap226V 없음)은 폰 옮기기(store.js swap226)와 같은 규칙으로 옮김
        //  예전 기본 그림자·없음 → 자동 + 대화 알림 한 번(swap226Say) · 끔·자동은 그대로 · v226.24 뒤 백업은 고른 값 그대로 (고침 2처럼 조용히 그림자로 돌아가지 않게)
        delete o.swap226Say;
        if (!(o.swap226V >= 1)) swap226Fix(o);
        delete o.desk5Say; if (!(o.desk5V >= 1)) desk5Fix(o); // 🎯 유진 데스크 동시 보유 3 → 5 (폰 옮기기 store.js desk5 와 같은 규칙)
        delete o.desk10Say; if (!(o.desk10V >= 1)) desk10Fix(o); // 📦 v228.68 5 → 10 (store.js desk10 과 같은 규칙)
        if (!(o.aceCapV >= 1)) aceCapFix(o); // 🧑‍⚖️ v228.229 승우 결재 한도 200 (store.js aceCap200 과 같은 규칙)
        // 🧠 v226.34 v226.34 전 백업(fabTierV 없음)은 폰 옮기기(store.js fabTier)와 같은 규칙: Opus 5.6 기본값이면 Fable · 바뀌면 aceEra
        delete o.stfSay; if (!(o.stfV1 >= 1)) stfFix(o); if (!(o.gcV1 >= 1)) gcFixS(o); if (!(o.m6V1 >= 2)) m6FixS(o); if (!(o.cbV1 >= 1)) cbFixS(o); /* 🧪 v228.193 */ if (!(o.wkV1 >= 1)) wkFixS(o); if (!(o.blV1 >= 1)) blFixS(o); if (!(o.ubV1 >= 1)) ubFixS(o); if (!(o.rlV1 >= 1)) rlFixS(o); /* 🛡 v228.99 */ /* 🚪 v228.97 */ if (!(o.lmV1 >= 1)) lmFixS(o); if (!(o.dwV1 >= 1)) dwFixS(o); /* ⏳⏳ v228.137 */ if (!(o.m3V1 >= 1)) m3FixS(o); /* 👔 v228.x 회의 매수 늘리기 3가지 */ if (!(o.sqV1 >= 1)) sqFixS(o); /* 🪑 v228.x 보통 자리 바꾸기 */ if (!(o.abV1 >= 1)) abFixS(o); /* 🔓 v228.x A안 · 바탕 출처별 */ if (!(o.csV1 >= 1)) csFixS(o); /* 🔎🛡 v228.x 후보 고치기 · 장면 막기 */ if (!(o.swV1 >= 1)) swFixS(o); /* 🎲 v228.x 시완 업그레이드 */ if (!(o.bbV1 >= 1)) bbFixS(o); /* 🚩🎯 v228.x 정찰 실전 · 유진 빨리 · 목표≥손절 (abFixS 뒤) */ if (!(o.wfV1 >= 1)) wfFixS(o); if (!(o.agV1 >= 1)) agFixS(o); /* 🔥 v228.x */ if (!(o.alV1 >= 1)) alFixS(o); /* 🧪📈 v228.x */ if (!(o.tdV1 >= 1)) tdFixS(o); /* 🌊 v228.x */ if (!(o.dgV1 >= 1)) dgFixS(o); if (!(o.upV1 >= 1)) upFixS(o); /* 🏯 v228.x 업비트 그림자 */ if (!(o.clV1 >= 1)) clFixS(o); /* 🔎⚖🎯 v228.x 후보 실전 · 영점 · 신호 후보 (csFixS 뒤) */ if (!(o.mtV1 >= 1)) mtFixS(o); /* 👯 v228.x 한 회의에서 2개 사기 */ /* 🎯 v228.x 유진 단골 10 */ /* ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 */ if (!(o.beOffV1 >= 1)) beOffFixS(o); /* ✋ v228.x BE+ 끔 */ if (!(o.mfV1 >= 1)) mfFixS(o); if (!(o.sbV1 >= 1)) sbFixS(o); /* 🏅 v228.x 압도적 점수 가산점 */ /* 🛎 v228.x */ if (!(o.s4V1 >= 1)) s4FixS(o); /* 💪🤝 v228.x */ if (!(o.hdV1 >= 1)) hdFixS(o); /* 🔥↘ v228.128 */ if (!(o.mkV1 >= 1)) mkFixS(o); /* 💱 v228.133 */ if (!(o.rrV1 >= 1)) rrFixS(o); /* 🔧 점검 ⑤ */ if (!(o.exV1 >= 1)) exFixS(o); /* 🌋 */ /* 🏛 v228.103 */ if (!(o.dmV1 >= 1)) dmFixS(o); /* 🤝 v228.102 */ if (!(o.mrV1 >= 1)) mrFixS(o); /* 🤝 v228.104 합의·재정리 */ if (!(o.mrV2 >= 1)) mr2FixS(o); /* ✅ v228.106 합의·재정리 바로 실전 ('auto' → 'live') */ if (!(o.ipV2 >= 1)) ipFixS(o); /* 🔍 v228.105 다인 감사 끔 */ if (!(o.ggV1 >= 1)) ggFixS(o); /* 🛠 v228.107 그리드 지키기 */ if (!(o.mbV1 >= 1)) mbFixS(o); /* 🛒 v228.108 매수 횟수 늘리기 */ if (!(o.tkV1 >= 1)) tkFixS(o); /* 📐 v228.108 유진 기술 길 */ if (!(o.ylV1 >= 1)) ylFixS(o); /* 🎯 v228.111 유진 손절 공부 */ if (!(o.amV1 >= 1)) amFixS(o); if (!(o.vsV1 >= 1)) vsFixS(o); /* 🗳 v228.222 */ /* 👔 v228.111 승우 매수 늘리기 */ // ⚖️📐 v228.92 같은 규칙 (칸 없으면 'auto')
        // 🧠 v228.76 1층 모델 전 백업: 폰 옮기기(store.js stfMigrate)와 같은 규칙 (토론·리스크·기찬·영민 Haiku · stfPlan on)
        if (!(o.skV1 >= 1)) skFixS(o); /* 📈💰 v228.170 주식팀 아이 예산 (store.js skMigrate 와 같은 규칙) */
        if (!(o.stfV2 >= 1)) stfHiFix(o); // ⚡ v228.84 토론·리스크 깊이 정리 (store.js stfHiMigrate 와 같은 규칙)
        delete o.fabTierSay;
        if (!(o.fabTierV >= 1)) eraFix = fabTierFix(o); // 승우 모델이 바뀌면 aceEra 도 같이 씀 (백업의 옛 aceEra 대신 · 아래)
        if (o.schedule && typeof o.schedule === 'object') { o.schedule = { ...o.schedule, extra: Array.isArray(cur.schedule?.extra) ? cur.schedule.extra : [] }; } // 옛 임시 근무는 안 살림
        val = JSON.stringify(o);
      } catch { continue; }
    }
    let parsed;
    try { parsed = JSON.parse(val); } catch { continue; }
    if (name === 'idSeq') { // 🧾 v226.11 매매·회의 번호: 지금 폰 번호보다 작게 되돌리지 않음 (번호를 다시 쓰지 않게)
      let cur = null; try { cur = JSON.parse(ls.getItem(PREFIX + 'idSeq') || 'null'); } catch { cur = null; }
      const n = v => (Number.isInteger(+v) && +v > 0 ? +v : 0);
      parsed = { t: Math.max(n(parsed?.t), n(cur?.t)), m: Math.max(n(parsed?.m), n(cur?.m)) }; val = JSON.stringify(parsed);
    }
    if (SHAPE[name] && !SHAPE[name](parsed)) continue;
    items.push({ name, val });
  }
  if (eraFix && items.some(x => x.name === 'settings')) { const i = items.findIndex(x => x.name === 'aceEra'); if (i >= 0) items.splice(i, 1); items.push({ name: 'aceEra', val: JSON.stringify(eraFix), extra: 1 }); } // 🧠 v226.34 승우 Fable 로 옮긴 백업: 옛 aceEra 대신 바뀐 시각 (가운데 순서 · 불러온 수엔 안 셈)
  if (!items.length) return { ok: false, n: 0, why: '불러올 기록이 없습니다', failed: [], cut: {}, partial: false };
  items.sort((a, b) => order(a.name) - order(b.name));
  // 다시 받으면 되는 캐시 비우기
  for (const k of RESTORE_CLEAR) try { ls.removeItem?.(PREFIX + k); } catch { /* 그대로 */ }
  // 🔧 v178 백업에 없는 증명 장치 상태는 지움 (위 LEVER_KEYS 설명) · 자리도 미리 비워짐
  const reset = [];
  const trim = new Set(Array.isArray(obj.trim) ? obj.trim.filter(k => typeof k === 'string') : []); // 🔧 v228.18 💾 자동 백업이 크기 때문에 뺀 기록은 '없음'이 아님 → 지금 폰 값 그대로
  for (const k of LEVER_KEYS) if (!trim.has(k) && !Object.prototype.hasOwnProperty.call(obj.data, k)) try { if (ls.getItem(PREFIX + k) != null) { ls.removeItem(PREFIX + k); reset.push(k); } } catch { /* 그대로 */ }
  // 미리 크기 셈: 덮어쓰지 않는 폰 기록 + 불러올 기록
  const names = new Set(items.map(x => PREFIX + x.name));
  let other = 0;
  try { for (const k of keysOf(ls)) if (!names.has(k) && !big(k.slice(PREFIX.length))) other += bytesOf(k) + bytesOf(ls.getItem(k) || ''); } catch { other = 0; }
  const total = () => other + items.reduce((a, x) => a + (big(x.name) ? 0 : bytesOf(PREFIX + x.name) + bytesOf(x.val)), 0);
  const cut = {}, len0 = {};
  const shrink = x => { // 최근 80% 만 (한 번) → 줄였으면 true
    const n = lenOf(x.val); if (!(n > 1)) return false;
    len0[x.name] ??= n;
    const v = x.name === 'preds' ? predCut(x.val, Math.floor(n * 0.8)) : tail(x.val, Math.floor(n * 0.8)); if (v == null) return false;
    x.val = v; cut[x.name] = [len0[x.name], Math.floor(n * 0.8)]; return true;
  };
  const last = items.filter(x => RESTORE_LAST.includes(x.name) && !big(x.name));
  for (let guard = 0; total() > quota && guard < 200; guard++) { // 큰 것부터 줄임
    const big = [...last].sort((a, b) => bytesOf(b.val) - bytesOf(a.val)).find(x => (lenOf(x.val) || 0) > 1);
    if (!big || !shrink(big)) break;
  }
  // 쓰기 (중요한 것부터 · 하나씩 · 꽉 차면 줄일 수 있는 기록만 줄여 다시)
  let n = 0;
  const failed = [];
  const pending = new Set(items.map(x => x.name)), freed = new Set();
  // 자리 내기: 아직 안 쓴 큰 학습 기록의 폰 옛 값(어차피 백업 값으로 바뀜)을 먼저 비움 → 없으면 지금 기록을 줄임 (줄일 수 있는 것만)
  const free = x => { for (const k of RESTORE_LAST) if (k !== x.name && !big(k) && pending.has(k) && ls.getItem(PREFIX + k) != null) { try { ls.removeItem?.(PREFIX + k); freed.add(k); return true; } catch { return false; } } return RESTORE_LAST.includes(x.name) && !big(x.name) && shrink(x); };
  for (const x of items) {
    let done = false;
    for (let i = 0; i < 40 && !done; i++) {
      try { ls.setItem(PREFIX + x.name, x.val); done = true; } catch { if (!free(x)) break; }
    }
    pending.delete(x.name);
    if (x.extra) continue; // 🧠 v226.34 덧붙인 aceEra (백업에 없던 것) 는 셈에 안 넣음
    if (done) n++; else failed.push(x.name);
  }
  const partial = failed.length > 0 || Object.keys(cut).length > 0;
  const emptied = failed.filter(k => freed.has(k)); // 🔧 v178 자리 내느라 폰 옛 값을 비웠는데 백업 값도 못 쓴 기록 (폰에 남은 게 없음)
  return { ok: n > 0, n, why: n ? '' : '폰 저장 공간이 모자라 불러오지 못했습니다', failed, cut, partial, ...(reset.length ? { reset } : {}), ...(emptied.length ? { emptied } : {}) };
}
// 불러오기 결과 한 줄 (한국어 · 대표님께)
export function restoreMsg(r) {
  if (!r?.ok) return `✗ ${r?.why || '불러오지 못했습니다'}`;
  const ko = k => RESTORE_KO[k] || k;
  const parts = [`✓ 기록 ${r.n}종을 불러왔습니다. 가상/실전 모드·전달 서버는 이 폰 값 그대로예요 (자본·AI 예산도 이 폰에서 정해 뒀으면 그대로).`];
  const cut = Object.entries(r.cut || {});
  if (cut.length) parts.push(`⚠ 폰 저장 공간이 모자라 최근 것만 불러온 기록: ${cut.map(([k, [a, b]]) => `${ko(k)} ${a}→${b}건`).join(' · ')}.`);
  if (r.reset?.length) parts.push(`예전 백업이라 증명 장치 ${r.reset.length}개는 처음부터 다시 증명해요.`);
  const gone = new Set(r.emptied || []), kept = (r.failed || []).filter(k => !gone.has(k));
  if (kept.length) parts.push(`⚠ 공간이 모자라 못 불러온 기록: ${kept.map(ko).join(' · ')} (이 기록은 폰에 있던 것 그대로).`);
  if (gone.size) parts.push(`⚠ 공간이 모자라 못 불러온 기록: ${[...gone].map(ko).join(' · ')} (자리를 내느라 폰에 있던 것도 비워져, 이 기록은 처음부터 다시 쌓여요).`);
  return parts.join(' ');
}
