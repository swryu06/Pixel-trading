// 사무실 운영: 시간표 확인 → 보유 감시 → 분석 → 제안 → 대표님 승인 → 주문
import { nameOf } from './names.js';
import { bithumbFor } from './bithumb.js';
import { AI } from './ai.js';
import { isCreditErr } from './llm.js';
import { snapshot, coinPick, isStable, warnRead, warnBlock } from './market.js';
import { simReport, scalpReport } from './simtalk.js';
import { runReview, activeRules } from './review.js';
import { runResearch, reflect, reflectReq, scoreNeed, needOf, recheckWait, waitReview, runSellMeeting, waitBase, pct100, riskKo, EXTRA } from './agents.js';
import { accCached } from './opendebate.js'; // 🗣 v188 토론자 숫자 적중 (도현 한 줄)
import { SELL, CHOICES, DECISION_LABEL, kindOf, softSignal, normalize, ACT_SELLS, sellTooEarly, weakSoft, keptTooLong } from './sellmeet.js';
import { bookImbalance } from './ta.js';
import { phase, toHM, addExtra, endExtra } from './schedule.js';
import { entryBlock, sizePlan, checkExit, roundTripPct, protectBlock, coinProtect, cashNeed, protectHits, coinHits, protectTrades, aiMeetOut, aiSideOut, AI_SIDE } from './risk.js';
import { Broker, RECON, isOldIntent } from './broker.js';
import { SCALP, isScalp, breakoutNow, HOT_MULT } from './sim.js';
import { normCandles } from './ta.js';
import { readTape, fakeBreakout } from './tape.js';
import { UPBIT, UpbitLead, upGet, parseNotices, KIND_WORD, marketEvents } from './upbit.js';
import { BINANCE, BinanceLead, bnSymbols, bnPrices, toKRW } from './binance.js';
import { Realtime, RT, rtWanted, rtCodes, rtMax } from './realtime.js'; // ⚡ v197 실시간 시세 (빗썸 웹소켓 2.0 · 예전 live.js 대신)
import { errAdd } from './errlog.js';
import { FD, isDeskPos, isSqzhPos } from './risk.js'; // 🎯 v222 데스크 전용 매도
import { BREADTH, pushBreadth, breadthOf, breadthBlock } from './breadth.js';
import * as J from './journal.js';
import { entSnap, autCheck, autopsyRun, ruleKo, AUT, addGhost, reLast } from './autopsy.js';
import { riskInp as rkInp, blitzPlan } from './codecrew.js';
import * as S from './store.js';
import { CircuitBreaker, openQuestion, waitsOnHuman } from '../vendor/upstream.mjs';
import { registerSecrets } from './redact.js';
import { tgWatch, tgSell } from './notify.js'; // ✈️ v216 텔레그램 알림 (보내기만 · 매매엔 영향 없음)
import { waitWord } from './links.js'; // 🔌 연결 상태 · 빠른 복구 (v170)
import { gateState, applyGate, GATE } from './meetgate.js';
import { diagNoteW } from './scorediag.js'; // 📉 v214 점수 진단 (하루 무게 기록)
import { teamWeights, scoreCalib, strongExit, agreeOf, agreeBad, AGREE } from './scorelearn.js';
import { tutorCtx } from './tutor.js';
import { taroCtx } from './taropromo.js'; // 📈 민재 코드 승격
import { taroLearnUse } from './tarolearn.js'; // 🔧 민재 코드 강화: 📐 학습 공식
import { STYLE_KO } from './analog.js';
import { needConfirm, confirmStep, logConfirm, confirmOff, confirmDue, scoreConfirm, saveConfirmScore, CONFIRM, beTune, beSims, beSimFor, saveBeSim, BE, kstTo } from './entry.js';
import { beTuneFor, bePlusPos } from './entry.js'; // 🛟 BE+ 정직한 본전선
import { sprGate, driftFill } from './entry.js'; // 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기
import { CHASE, chaseSet, chaseRk } from './entry.js'; // 🪝 추격 매수 → 눌림 대기
import { waitNew, waitEnd, waitBuy, waitTag } from './waitscore.js'; // ⏳ 대기 작전 채점 + 깊이 자동 조정
import { beLine, BE_ARM, stopHit, fdActive, wcActive, fdHard, ratchet, splitHard, fdBarClose } from './risk.js'; // 🪤🛑 v196 종가 확인 손절 · 손절선 올리기만
import { upGateCheck, logUpGate, dueUpGate, scoreUpGateOne, reasonTag } from './upgate.js';
import { scalpFeatures } from './ta.js';
import { duelOf, logDuel, duelDue, scoreDuel, saveDuel, teamCostDiff } from './duel.js';
import { methods as watchMethods } from './engine-watch.js';
import { WIDE } from './upgate.js'; // 📡 넓힌 감시
import { methods as shadowMethods } from './engine-shadow.js';
import { methods as chiefMethods } from './chief.js'; // 🧑‍💼 실장 일일 보고 (매매와 무관)
import { methods as rsMethods } from './research.js'; // 🔬 v201 수빈 밤 연구
import { methods as snMethods } from './safetynet.js'; // 🛡 v201 안전망
import { methods as sellMethods } from './engine-sell.js';
import { methods as fastMethods } from './engine-fast.js'; // ⚡ 빠른 돌파 그림자 매수
import { methods as surgeMethods } from './surgediag.js'; // 🎯 놓친 급등 진단 (측정만)
import { methods as newsMethods } from './newswatch.js'; // 📰 뉴스 신호
import { numRk } from './numbers.js'; // 🧮 숫자 재검사 (점수판 기록에 숫자 더 남김)
import { mcapTick } from './mcap.js'; // 📊 시총·유통량 (6시간 캐시 · 기록만)
import { cgHold } from './community.js'; // 🦎 CoinGecko 공용 문: 켠 직후 60초는 배경 요청(시총·테마 목록) 안 함
import { methods as inspMethods } from './inspect.js'; // 🔍 감사관 다인 (그림자 → 증명되면 거부권)
import { methods as rescueMethods } from './rescue.js'; // 🔍 구조 매수 (문턱 아래 후보 · 그림자 → 증명되면 삼)
import { methods as themeMethods } from './themelane.js'; // 🧩 테마 동반 상승 (그림자 → 증명되면 회의만)
import { methods as ubtMethods } from './upticks.js'; // 🧾 업비트 체결 쏠림 (기록·그림자만)
import { methods as talkMethods } from './talk.js'; // 🗣 v171 매매 후 복기 대화 → 공유 기억 (그림자 → 증명된 것만 도현·승우에게)
import { sceneProofs } from './scene2.js';
import { methods as simUpMethods } from './simup.js'; // 🎲 v172 시완 개선 (그림자 → 증명되면 켬)
import { methods as v175Methods } from './v175.js'; // 🌏 v175 김프 · 📅 경제 일정 · 💸 비용 문턱 · 🔭 전체 코인 훑기 · ✖ 조합 ×1.5
import { comboKo, comboFit } from './combo.js'; // 🔧 v178 ✖ 조합 ×1 기록 글
import * as SB from './scorebar.js'; // 📏 v169 하루 요약 · 기준 점수 검사 · 🛑 통과 구간 브레이크 · ⭐ 두 번째 끄기
import { methods as makerMethods } from './maker.js'; // 💱 v173 매수호가 대기 지정가 (그림자 → 증명되면 보통 회의 매수만)
import { methods as hourMethods } from './hourgate.js'; // 🕒 v173 시간대 성적 → 증명된 나쁜 시간 새 매수 쉼
import { methods as vsMethods } from './votesize.js'; // 🗳⚖ v226.12 다수결 크기 · 갈리면 AI로 (그림자 먼저)
import { methods as leverMethods } from './levers.js'; // 📋 v176 장치 현황판 · 더 사게 하는 장치 수(K)
import './protgate.js'; // 🛡 v176 검사: 보호 장치 자동 풀기 증명 (journal.protState 에 끼움)
import { methods as evMethods } from './evgate.js';
import { methods as tnMethods } from './tourney.js';
import { methods as cnbMethods } from './cnbonus.js'; // 🤝 v182 합의 가점
import { methods as dvMethods } from './debval.js'; // 🗣📏 v225.7 토론 가치 · 근거별 무게 (그림자 → 증명 · 매매 안 바꿈)
import { methods as cfMethods, cfBase, preCnb } from './chartfeat.js'; // 📊 v190 차트 특징
import { methods as bigMethods, BIG_NOTE, bigSize } from './biglane.js';
import { methods as zoMethods } from './zenoff.js'; // 🧑‍⚖️ v191 도현 빼기
import { methods as suMethods, SU_KO, capOf, stopCapOf, rdBlocked, suWorth, setVetoNames } from './setups.js'; // 📐 v195 차트 단타 자리 (1년 성적 · 자리 코인)
import { methods as v196Methods } from './v196.js'; // 🧨🛑🎚 v196 매수 직전 점검 (진짜 하락 · 손절 너무 멂 · 확신도 관문)
import { methods as imMethods, imFront } from './instant.js'; // 🎯 v198 즉시 회의
import { methods as fnMethods, fnInstall } from './funnel.js'; // 📉 v202 매수 깔때기
import { methods as clMethods } from './codelane.js'; // 📐 v202 코드 전용 매수 차선
import { methods as stlMethods } from './stale.js'; // 😴 v202 제자리 정리
import { methods as mjMethods } from './multibuy.js'; // 🧾 v202 여러 코인 결재
import { methods as v204Methods } from './v204.js'; // 📢📦🚀⏱🧪📈⏳ v204
import { methods as rbMethods } from './rbcheck.js'; // 🧪 v207 운 거르기
import { noteFill, costOf } from './slippage.js'; // 🔬 v200 실제 슬리피지 (체결 기록 · 비용 한 곳)
import { methods as bookMethods } from './book.js'; // 📖 v200 실시간 호가 · 매수 관문
import { methods as xxMethods } from './exitx.js'; // ⏱🪤💸 v211B 매도 쪽 (그림자 → 증명)
import { methods as epMethods, EP as EPX } from './execpick.js'; // 🧑‍💼🛡 v228.13 주문 방식 고르기 (코드 승우 매수 · 지훈 매도)
import { methods as lotMethods, installLots, isCodeLot } from './lots.js'; // 🤝 v228.32 같은 코인 코드 몫 · 회의 몫
import { methods as rpMethods, rpLiveFor } from './rplan.js'; // 📝🛡 v226.9 성안 계획서 + 리스크 팀 숫자 고치기 (그림자 → 증명)
import { methods as wallMethods } from './wall.js'; // 🧱 v210 호가 벽 매매
import { methods as deskMethods } from './desk.js'; // 🎯 v212 전담 코인 데스크 (유진)
import { methods as wlMethods } from './wlight.js'; // 📡 v226.30 지훈 작동 불빛
import { methods as deskSwapMethods } from './deskswap.js'; // 🎯 v226.19 유진 1시간 교체
import { methods as sqzhMethods, sqhMaxLine, sqhMaxSay, SQH_KO } from './sqzhist.js'; // 🗜 v226.29 유진 히스토그램 매매 (데스크와 따로)
import { methods as deskPlusMethods } from './deskplus.js'; // 🌒⚡ v213 유진 강화 (후보 그림자 · 선행 가족)
import { methods as deskStudyMethods } from './deskstudy2.js'; // 🎓 v215 유진 공부 순환 (시험대 · 엿보기 없는 시험 · 오답노트)
import { methods as huntMethods, isHuntPos, HU } from './hunt.js'; // 🔥 v219 하준 급등 사냥
import { methods as deskDeepMethods } from './deskdeep.js'; // 🔬 v218 유진 깊은 감시
import { methods as deskNoteMethods } from './desknote.js'; // 📓 v218 코인 노트
import { methods as deskPlanMethods } from './deskplan.js'; // 🗺 v218 아침 작전 (그림자 지정가만)
import { methods as v211Methods } from './v211.js'; // 🟢🎓⚡📏 v211 매수 쪽
import { methods as gapMethods, gapCloseBelow, gapTrail, gapLine, gapBars, gapOwn } from './catchup.js'; // 📵 v200 앱 꺼짐 보호
import { methods as bsMethods, bsSet } from './buystr.js'; // 💪🌵📐 v196 매수 강도 · 가뭄 자동 완화 · 자동 맞춤
import { methods as v203Re } from './reentry.js'; import { methods as v203Wf } from './waitfresh.js'; import { methods as v203Tf } from './setupstf.js'; import { methods as v203Lst } from './listing.js'; // 📐🔁⏳🆕 v203
import { methods as v206Methods } from './v206.js'; // 🎯⏳🔍 v206 확신도 눈금 · 한 봉 더 보기 · 깎인 이유
import { methods as csMethods } from './chartsig.js'; // ⚡ v205 차트 신호 → 매매
import { methods as yrMethods } from './yeartest.js'; // 📈 v189 1년 시험 (차트 받기 · 비슷한 장면 · 이중 시험 · 엿보기 검사) // 🐘 v186 큰 코인 4시간 길
import { methods as dcaMethods, dcaInit } from './bigdca.js'; // 🐘 v187 큰 코인 나눠 사기
import { methods as sspMethods, sspOrderNo } from './scalpsplit.js'; // ✂ v226.26 스캘핑 나눠 사기 (그림자 먼저 · 증명되면 실전)
import { methods as v183Methods } from './v183.js'; // 🚦📰 v183 토론 전 살 수 있나 확인 · 기찬 뉴스 재사용 숫자
import { lcTick, lcCut } from './lowcut.js'; // 🤖 v226.32 코드 점수 1점 이하는 AI 안 부름 (기준 · 자동 낮추기)
import { ensureNo, nextNo, tSuf, mTag, tTag } from './shortid.js'; // 🧾 v226.11 매매·회의 짧은 번호 (T-12 · M-34)
import { SPLIT as CN_SPLIT } from './consensus.js'; // 🤝 v180 의견 갈림 조심 크기 // 🏆🤝 v180 알고리즘 토너먼트 · 합의실 (코드 · AI 0원) // 🎯 v179 기대 수익 관문 (점수 → 비용 뺀 기대 수익 · 그림자 → 엄격한 증명 뒤)
import { MIN_HOLD_MIN, PROBE_MULT, ADD, TIMING, REFLECT_POLL_MS, BOUNCE, bounceNeed, bounceStep, CREDIT, CALM, calmOf, NO_AGAIN_MIN, recentlyNo, waitPlan, timingOnly, HOT, LATE, BO_BAD_MULT, SCOUT, BTC_GUARD, BREAKER_WORD, CAUSE_WORD, uid, scalpMult, MODE_LABEL, EXIT_LABEL, unchanged, meetPicks, suKey, SCORE_SIZE, SPLIT, styleFields, REMEET, DANGER, FAST_STOP, trimWaits } from './engine-rules.js';
export * from './engine-rules.js';
export const SRV_VIEW_MSG = '☁️ 서버가 매매 중 · 버튼은 서버로 보내요'; // ☁️ v228

// ⏱ 몇 분짜리 신호(재윤 수급 · 하준 체결)는 ⚡스캘핑에서 20분 뒤로 채점 (실제 매매의 20분 점검과 같은 시점). 헌재(선물)·민재는 1시간
const SHORT_SRC = new Set(['DIANA', 'TAPE']), SHORT_H = 1 / 3;
// ⚡ v197 검사: 실시간으로 처리한 매도 이유 → 현황판 칸 (본전 위 손절도 '손절' · 목표·절반 익절만 '익절')
const rtKind = why => (why === 'stop' || why === 'trailstop' ? 'stop' : why === 'target' || why === 'partial' ? 'take' : why ? 'etc' : '');

// ✋ 도현 거절 팝업 내용
export function zenNope(res, remeet = false, st = null) {
  const z = res.zen || {}, rk = riskKo(z.risk_codes);
  return { kind: 'nope', name: res.name, ...(st?.n >= J.ZEN_NO.minN ? { score: `거절 맞음 ${st.right}% (${st.n}건)` } : {}), verdict: z.verdict === 'AVOID' ? '회피' : '관망', conf: Number.isFinite(+z.conviction) ? Math.round(+z.conviction) : null, why: [rk, remeet ? '🔁 바로 재회의' : ''].filter(Boolean).join(' · ') };
}
// ⏸ v226.22 승우 관망 HOLD 간판 (그림만 · 매매와 상관없음): 회의 최종 판정이 승우 '관망'인 후보 하나만
//  안 띄움: 통과한 회의(BUY) · 도현 PASS 가 뜨는 회의 · 다인(insp)·한도(zocap) 결론 · ⏱ 맛보기로 지금 사는 코인 · 같은 코인 10분 안
//  여러 후보를 심사한 회의는 승우가 마지막으로 관망한 후보 하나 (res.aceHold) · last: 코인 → 마지막으로 띄운 시각
//  🔧 v226.22 고침 3: 승우 매수지만 확신이 모자라 아무도 통과 못 한 회의(res.noPass · 안 삼)는 다른 후보의 관망 간판을 그대로 봄
//   AI 오류(error) 후보는 간판이 없고, 같은 회의 다른 후보가 승우 관망이면 그 후보 하나는 띄움 (오류가 진짜 관망을 가리지 않게)
// 🔧 v226.28 같은 코인 10분 안이라도 결론이 바뀌었으면 다시 띄움: 마지막으로 띄운 간판과 확신 confGap %p 이상 차이 · 이유(리스크 코드·짧은 이유)가 다름 (🔁 바로 재회의 결과가 안 보이던 것)
//  last: 코인 → { at, conf, why } (예전 숫자 시각도 읽음 · 같은 결론으로 봄) · holdMark 가 저장 (10분 지난 것 지움 · 최대 max 코인)
export const HOLD_SIGN = { gapMin: 10, why: 18, confGap: 10, max: 40 };
export function aceHoldPop(res, { last = {}, now = Date.now(), skip = null, who = '', remeet = null } = {}) { // 🔧 v226.22 고침 2: remeet = 바로 재회의할 코인 (PASS 처럼 '🔁 바로 재회의' 붙임)
  if (!res || (res.decision === 'BUY' && !res.noPass) || res.reason === 'insp' || res.reason === 'zocap' || (res.reason === 'zen' && res.zen && (!res.zen.skipped || res.zen.dain))) return null; // 🔧 고침 3: 다인·한도 결론은 다른 후보 관망도 안 띄움 (🐞 v228.16 ⭐ 빠른 길 다인 관망·대기도)
  const isH = r => r?.reason === 'ace' && r.decision === 'HOLD' && r.ace?.decision === 'HOLD' && !r.ace?.code && !!r.market; // 🔧 고침 1: 🤖 코드가 승우 대신 정한 관망(ace.code)은 '승우 관망' 간판 안 띄움
  const hs = [res, ...(res.others || [])].filter(isH); if (!hs.length) return null;
  const r = (res.aceHold && hs.find(x => x.market === res.aceHold)) || hs.at(-1);
  if (r.market === skip) return null;
  const a = r.ace, conf = Number.isFinite(+a.confidence) ? Math.round(+a.confidence) : null;
  const s0 = String(a.summary || '').split(/[.。!?\n]/)[0].trim(), why = riskKo(a.risk_codes) || (s0.length > HOLD_SIGN.why ? s0.slice(0, HOLD_SIGN.why - 1) + '…' : s0);
  const p = last?.[r.market], pv = p && typeof p === 'object' ? p : { at: +p || 0 }; // 예전(숫자 시각)은 같은 결론으로 봄
  if (now - (+pv.at || 0) < HOLD_SIGN.gapMin * 60e3 && !holdChanged(pv, conf, why)) return null; // 🔧 v226.28 같은 결론만 10분에 한 번
  const why2 = [why, remeet && r.market === remeet ? '🔁 바로 재회의' : ''].filter(Boolean).join(' · ');
  return { market: r.market, pop: { kind: 'hold', name: r.name, conf, ...(who ? { by: who } : {}), ...(why2 ? { why: why2 } : {}) } };
}
// 🔧 v226.28 결론이 바뀌었나: 확신 confGap %p 이상 차이(한쪽만 숫자도) · 이유가 다름 · 예전 숫자 기록(conf·why 없음)은 안 바뀐 것으로
export function holdChanged(p, conf, why) {
  if (!p || !('conf' in p || 'why' in p)) return false;
  const a = Number.isFinite(p.conf) ? p.conf : null, b = Number.isFinite(conf) ? conf : null;
  if ((a == null) !== (b == null) || (a != null && Math.abs(a - b) >= HOLD_SIGN.confGap)) return true;
  return String(p.why || '') !== String(why || '');
}
// 🔧 v226.28 띄운 간판 기억 (그림만 · 메모리): 10분 지난 코인은 지우고 최대 HOLD_SIGN.max 코인 (오래된 것부터)
export function holdMark(last, hp, now = Date.now()) {
  if (!last || !hp?.market) return last;
  const pw = hp.pop || {}; last[hp.market] = { at: now, conf: Number.isFinite(pw.conf) ? pw.conf : null, why: String(pw.why || '').replace(/(?:^| · )🔁 바로 재회의$/, '') }; // 이유는 '🔁 바로 재회의' 꼬리 빼고 (aceHoldPop 과 같은 말)
  const at = v => +(v && typeof v === 'object' ? v.at : v) || 0;
  for (const k of Object.keys(last)) if (now - at(last[k]) >= HOLD_SIGN.gapMin * 60e3) delete last[k];
  const ks = Object.keys(last).sort((x, y) => at(last[x]) - at(last[y]));
  while (ks.length > HOLD_SIGN.max) delete last[ks.shift()];
  return last;
}
// 💸 수수료 못 넘는 매수 막기: 목표 수익 − 왕복 비용(수수료·밀림·호가 차이)이 minNet% 안 되면 '이겨도 거의 안 남음'
export const FEE_GATE = { minNet: 0.1 };
// 💰 화면의 빗썸 실제 자산: 1분마다 읽고, 10분 넘게 못 읽으면 앱 몫 자산(추정)으로 보여 줌
export const ACCT = { ms: 60e3, freshMs: 10 * 60e3 };
export function feeGate(targetPct, rt, minNet = FEE_GATE.minNet) { // 💸 v175 minNet: 거래 규모별로 배운 문턱 (늘 0.1% 이상)
  if (!Number.isFinite(+targetPct) || !Number.isFinite(+rt)) return '';
  const mn = Number.isFinite(+minNet) && +minNet > FEE_GATE.minNet ? +minNet : FEE_GATE.minNet;
  const net = +(targetPct - rt).toFixed(2);
  return net < mn ? `목표 +${targetPct}%인데 왕복 비용이 ${rt}%라 맞혀도 ${net}%밖에 안 남아요 (최소 ${mn}%${mn > FEE_GATE.minNet ? ' · 💸 거래 규모별로 배운 문턱' : ''}). 사지 않습니다.` : '';
}
// 🔬 부검 규칙 '손절 한 칸 넓힘': 계획 손절 폭 ×wideX (최대 SCALP.stopMax). 넓힐 게 없으면 null
export function widePlan(plan, price) {
  if (!(plan?.stop_price > 0 && plan.stop_price < price)) return null;
  const sp = (price - plan.stop_price) / price * 100, w = Math.min(SCALP.stopMax, sp * AUT.wideX);
  return w > sp + 0.01 ? { plan: { ...plan, stop_price: price * (1 - w / 100) }, sp, w } : null;
}
// 🔬💸 코드 점검 거부 (부검 규칙·금액·수수료): AI가 사자고 해도 코드가 막은 것 → 30분 기억 · 1등이 걸리면 심사 통과한 ⭐ 후보가 대신
export const CODE_VETO = ['autopsy', 'size', 'fee', 'spr']; // 📏 spr: 호가÷손절 막기
// 🔧 v222 회의 ➕ 더 사기를 받아도 되는 보유: 회의로 산 길 (⚡ 빠른 돌파는 회의 유형으로 바꿔 셈) · 길 전용 매도 규칙이 붙은 보유는 안 됨
export const MEET_VIA = Object.freeze(['meet', 'manual', 'breakout', 'upbit', 'binance', 'listing', 'news', 'theme', 'big', 'remeet', 'instant', 'surge', 'wait', 'wbreak', 'probe', 'timing', 'rescue', 'fast']);
export const meetAddOk = p => !!p && MEET_VIA.includes(p.via || 'meet') && !p.own && !p.grid && !p.dk && !p.cs && !p.hu && !p.tp3?.own;

export class Engine {
  constructor(ui) {
    this.ui = ui; this.busy = false; this.timer = null; this.prices = {};
    this.usage = { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 };
    this.breaker = new CircuitBreaker(() => ({
      enabled: true, hardStop: !!this.cfg.breakerHardStop,
      errorStormLimit: 3, repeatedToolLimit: 3, tokenVelocityPerMin: 400_000,
      costCapUsd: this.capKRW() * AI_SIDE.brake / this.cfg.usdKrw, // 🔧 v199 예산을 다 써도 코드 매수는 계속 → 브레이커는 예산 × 1.5 (새는 고장)만 · 🐞 v226.14 그날 가장 큰 예산으로 (하루 중간에 낮춰도 이미 쓴 돈을 '새는 고장'으로 안 봄)
    }));
    this.reload();
    S.onTakeOver?.(() => { try { this.roTick(); this.ui.render?.(this); } catch { /* 다음 점검에서 */ } }); // 🔧 v183 검사: 이어받으면 바로 다시 읽음
  }
  get brakeLevel() { return this.breaker.levelFor('FIRM'); }
  // 🐞 v226.14 브레이커 비용 한도의 기준 예산: 오늘(st.day) 본 가장 큰 ⚙ AI 하루 예산 (날짜가 바뀌면 그때 예산부터)
  capKRW() { const b = +this.cfg?.aiDailyBudgetKRW || 0, d = this.st?.day; if (!d) return b; if (!(d.capKRW >= b)) d.capKRW = b; return d.capKRW; }
  fail(e) { if (!e?.bookSkip) this.breaker.recordError('FIRM'); return e; } // 📖 v200 넓은 호가로 안 산 건 오류로 안 셈
  reload() {
    this.cfg = S.settings();
    this.st = S.state();
    // 🧹 한 번만: 오늘 AI 사용액을 0으로 (사용자 요청, 버튼 없이). 표시는 pt.aiDayZero 로 남겨 다시 안 함
    if (!S.load('aiDayZero', null)) { this.st.day.aiKRW = 0; S.save('aiDayZero', { at: Date.now() }); S.saveState(this.st); }
    this.api = bithumbFor(this.cfg);
    this.llm = new AI({ claudeKey: this.cfg.claudeKey, model: this.cfg.model, agentModels: { ...S.DEFAULT_SETTINGS.agentModels, ...this.cfg.agentModels }, seenStore: { load: () => S.load('cacheSeen', {}), save: m => S.save('cacheSeen', m) }, gapStore: { load: () => S.load('cacheGaps', {}), save: m => S.save('cacheGaps', m) }, onWarn: (say, why) => { try { errAdd('error', `🧠 ${why}`, 'llm.js'); } catch { /* 기록만 */ } try { this.ui.say('ACE', say); } catch { /* 알림만 */ } }, onCost: (usd, u, who) => {
      this.creditBack(); // AI 호출이 됐으면 충전된 것
      this.rollDay(); // 🕛 v226.10 자정 넘어 끝난 회의: 어제 칸에 더했다가 다음 틱에 지워져 오늘 AI 예산에서 빠지던 것
      this.st.day.aiKRW += usd * this.cfg.usdKrw;
      if (u?.side) this.st.day.aiSide = (this.st.day.aiSide || 0) + usd * this.cfg.usdKrw; // 🔧 v199 곁 일 몫
      J.addCost(this.ph().kst.date, who, usd * this.cfg.usdKrw);
      J.addCache(this.ph().kst.date, who, u, usd * this.cfg.usdKrw, usd);
      for (const [k, f] of [['input', 'input_tokens'], ['output', 'output_tokens'], ['cacheRead', 'cache_read_input_tokens'], ['cacheCreation', 'cache_creation_input_tokens']]) this.usage[k] += u?.[f] || 0;
      this.save();
    } });
    registerSecrets([this.cfg.bithumbKey, this.cfg.bithumbSecret, this.cfg.claudeKey, this.cfg.relayKey, this.cfg.tgToken]); // ✈️ v216 봇 토큰도 화면·기록에서 지움
    // 💾 실전 주문 기록은 엔진의 지금 상태에 남김 (설정 저장으로 상태가 바뀌어도)
    this.broker = new Broker(this.api, this.cfg, { state: () => this.st, save: () => S.saveState(this.st) });
    this.broker.preOrder = (m, plan) => this.orderNo(m, plan); // 🔧 v222 주문 직전 마지막 확인 (호가·매수호가를 기다린 뒤에도)
    // 🧑‍💼🛡 v228.13 주문 방식 고르기 (⚙ execPick · 끄면 예전 길) · 말은 승우·지훈 줄로 (서버 화면도 같은 줄이 폰으로)
    Object.assign(this.broker, { pickBuy: (m, krw, px, plan, ob) => this.epBuy?.(m, krw, px, plan, ob), pickSell: (pos, why, px) => this.epSell?.(pos, why, px), paperBuy: (m, krw, pk) => this.epPaperBuy?.(m, krw, pk), paperSell: (pos, sk) => this.epPaperSell?.(pos, sk), exSay: (who, t) => this.epSay?.(who, t) });
    this.broker.preBuy = (m, krw, px, plan) => this.preBuyGate?.(m, krw, px, plan); // 🧱 v210 벽 관문도 (계획 손절·목표) // 📖 v200 매수 관문 (매도는 안 거침 · 가진 코인 더 사기는 안 기다림)
    { const b0 = this.broker.buy.bind(this.broker); this.broker.buy = (st, m, krw, px, plan = {}) => b0(st, m, this.brdKrw(m, krw, plan), px, plan); } // 🚀⑧ 시장 폭 20~30% 구간 매수 ×0.5 (broker.js 는 그대로)
    for (const p of this.st.positions || []) delete p.adding; // 더 사는 중에 앱이 꺼졌으면 표시가 남지 않게
  }
  save() { this.wallAttachAll(); this.sidStamp(); S.saveState(this.st); this.ui.render(this); try { tgWatch(this); } catch { /* ✈️ v216 새 보유·더 산 양 → 매수 알림 (줄에만 넣음) */ } }
  // 🧾 v226.11 새 보유에 짧은 번호 (저장 · 텔레그램 매수 알림 전에) · 🪟 보기만 창은 안 붙임
  sidStamp() { if (this.roOn) return; try { for (const p of this.st?.positions || []) if (p && !p.no && ensureNo(p, 't')) this.log(`🧾 ${p.name || String(p.market || '').replace('KRW-', '')} 보유 번호 ${tTag(p.no)}`); } catch { /* 번호는 매매에 영향 없음 */ } }
  tno(p) { try { if (p && !p.no && !this.roOn) ensureNo(p, 't'); } catch { /* 그대로 */ } return tSuf(p); }
  // 🧾 회의 번호 (회의 기록 · 말 · 승우 노트 · 이 회의로 산 보유)
  //  🔧 검사: 이 회의로 산 보유는 회의가 res.mno 로 직접 넘김 (시간 창으로 짐작하지 않음 → 다른 회의 번호가 붙지 않게)
  mNew() { let n = 0; try { n = this.roOn ? 0 : nextNo('m'); } catch { n = 0; } return n; }
  // 🧱 v210 검사: 포지션을 만들고 저장할 때 바로 벽 대기값을 붙임 (크기를 키웠으면 손절도 그 자리에서 벽 아래로)
  wallAttachAll() { try { const P = this.st?.wlPend; if (!P || !this.wallAttach) return; for (const p of this.st.positions || []) if (!p.wl && P[p.market]) this.wallAttach(p, this.prices?.[p.market] || p.entry); } catch { /* 빠른 감시가 다시 붙임 */ } }
  ph() { return phase(this.cfg.schedule); }
  // 임시 근무: 정규 시간이 아니어도 폰을 쓸 수 있을 때
  startExtra(untilHM) {
    this.cfg.schedule = addExtra(this.cfg.schedule, untilHM); S.save('settings', this.cfg);
    this.ui.say('ACE', `임시 근무 시작! ${toHM(this.ph().end)}까지 일합니다. 반납 ${this.cfg.schedule.flattenMin}분 전에 모두 팝니다.`);
    this.ui.render(this);
  }
  // ── 오토 모드: 결재 없이 자동 매수. 손절·한도 같은 코드 안전장치는 그대로.
  get autoOn() { return !!this.st.auto?.on; }
  startAuto({ coins = [], maxBuys = null, untilMs = null, minConf = this.cfg.minConfidence, sellAtEnd = false }) {
    if (this.st.kill) throw new Error('⏸ 새 매수 멈춤 중에는 오토 모드를 켤 수 없습니다 (보유 손절·정리는 계속)');
    if (!this.llm.ready) throw new Error('설정에서 Claude 키를 먼저 넣어 주세요');
    if (this.cfg.mode === 'hand') throw new Error('직접 주문 모드에서는 대표님이 빗썸 앱에서 주문하셔야 해서 오토 모드를 쓸 수 없습니다');
    if (untilMs && untilMs <= Date.now()) throw new Error('종료 시각이 지금보다 늦어야 합니다');
    // 쉬는 시간인데 종료 시각을 정했으면 그때까지 임시 근무도 같이 켬
    if (this.ph().phase === 'off' && untilMs) {
      const hm = new Date(untilMs).toLocaleTimeString('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      const sameDay = new Date(untilMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }) === this.ph().kst.date;
      this.cfg.schedule = addExtra(this.cfg.schedule, sameDay ? hm : '23:59'); S.save('settings', this.cfg);
    }
    this.st.auto = { on: true, coins: coins.map(c => c.toUpperCase()), maxBuys, bought: 0, untilMs, minConf, sellAtEnd: !!(untilMs && sellAtEnd), startedAt: Date.now() };
    this.st.lastCycle = 0; // 바로 분석 시작
    this.save();
    const lim = maxBuys ? `${maxBuys}번` : `하루 한도(${this.cfg.maxTradesPerDay}번)까지`;
    const end = untilMs ? `, ${new Date(untilMs).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}에 종료${this.st.auto.sellAtEnd ? '하고 보유 코인을 모두 팝니다' : ''}` : '';
    this.ui.say('ACE', `⚡ 오토 모드 시작! ${coins.length ? coins.join('·') : '전체 후보'} 대상, 확신 ${minConf} 이상이면 결재 없이 삽니다. 매수 ${lim}${end}.`);
    this.ui.render(this);
  }
  // 🐞 v226.14 재검사: 새 매수 멈춤으로 끝난 오토의 '종료 시각에 전부 팔기' 약속 취소 (대표님이 오토 멈춤 · 새 매수 다시 · 다시 산 코인까지 팔지 않게)
  cancelFlat() {
    const au = this.st.auto; if (!au?.flatAt || au.on) return false;
    delete au.flatAt; this.save();
    this.ui.say('ACE', '오토 종료 시각에 전부 팔기 약속을 취소했어요. 보유 코인은 규칙대로 관리합니다.');
    return true;
  }
  stopAuto(why = '대표님이 멈춤') {
    if (!this.st.auto?.on) { if (why === '대표님이 멈춤') this.cancelFlat(); return; }
    const sell = why === '종료 시각' && this.st.auto.sellAtEnd;
    // 🐞 v226.14 새 매수 멈춤(브레이커 정지 포함)으로 끝나도 '종료 시각에 전부 팔기' 약속은 지킴 (flatAt · tick 이 그때 팖)
    const flat = why === '새 매수 멈춤' && this.st.auto.sellAtEnd && this.st.auto.untilMs > Date.now() ? this.st.auto.untilMs : 0;
    this.st.auto.on = false; this.st.auto.endedAt = Date.now(); this.st.auto.why = why; if (flat) this.st.auto.flatAt = flat; this.save();
    const hm = flat ? new Date(flat).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
    this.ui.say('ACE', sell ? `오토 모드를 끝냅니다 (${why}). 약속대로 보유 코인을 모두 팝니다.` : flat ? `오토 모드를 끝냅니다 (${why}). 보유 코인은 규칙대로 관리하고, 약속대로 ${hm}에 모두 팝니다.` : `오토 모드를 끝냅니다 (${why}). 보유 코인은 손절·익절·정리 규칙대로 계속 관리합니다.`);
    this.ui.autoStopped?.(why, sell);
    this.ui.render(this);
    return sell;
  }
  // 오토 모드 종료 조건 (tick 마다) · 🐞 v226.14 새 매수 멈춤으로 먼저 끝났어도 약속한 종료 시각(flatAt)에 전부 팖
  async autoTick(now = Date.now()) {
    const au = this.st.auto;
    if (au?.on) {
      if (au.untilMs && now >= au.untilMs) { if (this.stopAuto('종료 시각')) await this.sellAll('autoend'); }
      else if (this.st.kill) this.stopAuto('새 매수 멈춤');
      else if (au.maxBuys && au.bought >= au.maxBuys && !this.st.positions.length) this.stopAuto(`매수 ${au.maxBuys}번 완료`);
    } else if (au?.flatAt && now >= au.flatAt) {
      delete au.flatAt; this.save();
      if (this.st.positions.length) { this.ui.say('ACE', '⏰ 오토 종료 시각이에요. 약속대로 보유 코인을 모두 팝니다.'); await this.sellAll('autoend'); }
    }
  }
  // 보유 코인 전부 시장가로 팔기 (오토 종료 정리). 결재 대기 카드도 닫음. 다 팔았으면 true
  async sellAll(why = 'autoend') {
    if (this.st.pending) this.closeAsk(null, '오토 종료');
    const ps = [...this.st.positions];
    if (ps.length) {
      const ts = await this.api.ticker(ps.map(p => p.market)).catch(() => []);
      for (const t of ts) this.prices[t.market] = +t.trade_price;
      for (const pos of ps) await this.close(pos, why, this.prices[pos.market] || pos.entry).catch(e => this.log(`${pos.name} 정리 실패: ${e.message}`));
    }
    const left = this.st.positions.length;
    this.ui.say('WATCH', left ? `⚠ ${left}개를 아직 못 팔았습니다. 손절·익절 감시는 계속합니다.` : ps.length ? `오토 종료: ${ps.length}개 모두 정리했습니다. 오늘 일은 여기까지예요.` : '오토 종료: 보유 코인이 없어 정리할 게 없습니다.');
    this.ui.autoDone?.(left === 0);
    return left === 0;
  }
  stopExtra() {
    this.cfg.schedule = endExtra(this.cfg.schedule); S.save('settings', this.cfg);
    this.ui.say('ACE', '임시 근무를 끝냅니다. 보유 코인이 있으면 바로 정리합니다.');
    this.ui.render(this);
  }
  log(text, who = 'SYS') { this.ui.log(who, text); }

  equity() {
    const cash = this.st.cash ?? this.cfg.capitalKRW;
    const held = this.st.positions.reduce((s, p) => s + p.qty * (this.prices[p.market] || p.entry), 0);
    return this.cfg.mode !== 'dry' ? this.cfg.capitalKRW + this.unrealized() + this.st.day.realized : cash + held;
  }
  unrealized() { return this.st.positions.reduce((s, p) => s + (p.qty * (this.prices[p.market] || p.entry) * (1 - this.cfg.feePct / 100) - p.cost), 0); }
  // 🔧 v199 오늘 손실용 평가 손익: 어젯밤 들고 넘어온 보유는 날짜가 바뀔 때 값(dayPre: 그때 평가 손익)부터 셈 · 그 보유를 판 몫(day.carry)도 오늘 실현에서 뺌
  //  (startEquity 가 이미 그 평가 손익을 담고 있어 예전엔 두 번 셌음) · 그때 시세를 몰랐으면 0 (예전처럼 다 셈)
  dayUnreal() {
    const d = this.st.day.date, pre = this.st.positions.reduce((s, p) => s + (p.dayPre?.d === d && Number.isFinite(p.dayPre.v) ? p.dayPre.v : 0), 0);
    return this.unrealized() - pre - (+this.st.day.carry || 0);
  }
  dayCarry(pos, frac = 1) {
    const x = pos?.dayPre; if (!x || x.d !== this.st.day.date || !Number.isFinite(x.v)) return;
    const k = Math.max(0, Math.min(1, frac)), mv = x.v * k;
    this.st.day.carry = (+this.st.day.carry || 0) + mv; x.v -= mv;
  }
  // 📈 누적 손익 (모드별, 날짜가 바뀌어도 안 돌아감): 거래 일지는 1000건만 남기므로 따로 더해 둠. 처음엔 일지에서 채움
  cumOf(mode = this.cfg.mode) {
    const c = this.st.cum || (this.st.cum = {});
    if (!c[mode]) {
      const ts = J.trades().filter(t => t.mode === mode && Number.isFinite(t.pnl));
      c[mode] = { pnl: ts.reduce((a, t) => a + t.pnl, 0), n: ts.length, win: ts.filter(t => t.pnl > 0).length, since: ts[0]?.at || null };
    }
    return c[mode];
  }
  addCum(t) {
    const c = this.cumOf(t.mode);
    if (!Number.isFinite(t.pnl)) return;
    c.pnl += t.pnl; c.n++; if (t.pnl > 0) c.win++; c.since ||= t.at;
    S.saveState(this.st); // 일지에 적기 전에 저장 (그 사이 앱이 꺼져도 누적에서 안 빠짐)
  }
  // 들고 있는 코인 평가 손익 + 절반 먼저 판 손익 (그 모드 것만). 절반 판 손익은 거래가 끝나야 누적에 들어가서 그전엔 여기서 셈
  openPnl(mode = this.cfg.mode) { return this.st.positions.filter(p => (p.mode || this.cfg.mode) === mode).reduce((s, p) => s + p.qty * (this.prices[p.market] || p.entry) * (1 - this.cfg.feePct / 100) - p.cost + (p.partPnl || 0), 0); }
  // 📈 앱 몫 자산: 맡긴 돈 + 앱 거래 손익 누적 + 들고 있는 코인 평가 손익 (가상은 가상 잔고 그대로). 화면·존버 비교용 (매매 크기는 equity())
  appEquity() { return this.cfg.mode === 'dry' ? this.equity() : this.cfg.capitalKRW + this.cumOf().pnl + this.openPnl(); }
  // 📊 존버 비교용 내 자산: 기준을 잡은 뒤 앱 거래 손익만 더함 → 입출금·직접 산 코인에 안 흔들림
  //  기준 때 들고 있던 코인 평가 손익(op0)은 그 거래가 끝나면 누적에 들어가므로 뺌 (두 번 세지 않게)
  hodlEq(h = S.load('hodl', null)) {
    if (!h) return this.equity();
    const m = h.mode || this.cfg.mode;
    if (m === 'dry') return this.cfg.mode === 'dry' ? this.equity() : this.st.cash ?? this.cfg.capitalKRW; // 가상 기준점인데 지금 실전이면 멈춰 둔 가상 잔고
    const c = this.cumOf(m);
    if (!Number.isFinite(h.cum0)) { // 예전 기준점: 기준 뒤 거래를 일지에서 빼서 그때의 누적을 거꾸로 구함
      const after = J.trades().filter(t => t.mode === m && t.at > h.at && Number.isFinite(t.pnl)).reduce((a, t) => a + t.pnl, 0);
      h.cum0 = c.pnl - after; S.save('hodl', h);
    }
    return h.eq + (c.pnl - h.cum0) + this.openPnl(m) - (h.op0 || 0);
  }
  // 📊 존버 비교 기준점: 지금 자산 · 비트코인 가격 (실전은 그때 누적 손익 · 들고 있던 코인 평가 손익도)
  hodlBase(btc, at = new Date().toISOString()) { return { at, eq: Math.round(this.appEquity()), btc, mode: this.cfg.mode, ...(this.cfg.mode !== 'dry' ? { cum0: this.cumOf().pnl, op0: Math.round(this.openPnl()) } : {}) }; }
  // 💰 빗썸 실제 자산 (실전, 1분마다, 화면용): 원화(주문에 묶인 것 포함) + 가진 코인 전부 × 지금 가격 (가격을 모르면 평균 매수가)
  //  대표님이 직접 산 코인도 포함한 계좌 전체. 매매 크기·손실 한도 계산엔 쓰지 않음
  async acctSnap(now = Date.now()) {
    if (this.cfg.mode !== 'live') return null;
    const acc = await this.api.accounts();
    if (!Array.isArray(acc)) return null;
    const amt = a => (+a.balance || 0) + (+a.locked || 0);
    const krw = amt(acc.find(a => a.currency === 'KRW') || {});
    const coins = acc.filter(a => a.currency && a.currency !== 'KRW' && amt(a) > 0).map(a => ({ m: `KRW-${a.currency}`, q: amt(a), avg: +a.avg_buy_price || 0 }));
    // 앱이 보유 감시 중인 코인 가격만 최신 (나머지 this.prices는 예전에 팔고 난 뒤 멈춘 값일 수 있어 다시 읽음)
    const watched = m => this.prices[m] > 0 && this.st.positions.some(p => p.market === m);
    const px = {}, need = coins.map(c => c.m).filter(m => !watched(m));
    const put = ts => { if (Array.isArray(ts)) for (const t of ts) if (+t?.trade_price > 0) px[t.market] = +t.trade_price; };
    if (need.length) {
      const all = await this.api.ticker(need).catch(() => null);
      if (Array.isArray(all)) put(all); else for (const m of need.slice(0, 20)) put(await this.api.ticker(m).catch(() => null)); // 상장 폐지 코인 하나 때문에 전부 못 읽지 않게
    }
    let coin = 0, est = 0;
    for (const c of coins) { const p = watched(c.m) ? this.prices[c.m] : px[c.m] || (this.prices[c.m] > 0 ? this.prices[c.m] : 0); if (p > 0) coin += c.q * p; else if (c.avg > 0) { coin += c.q * c.avg; est++; } else est++; }
    this.st.acct = { at: now, krw: Math.round(krw), coin: Math.round(coin), total: Math.round(krw + coin), n: coins.length, ...(est ? { est } : {}) };
    this.save();
    return this.st.acct;
  }
  acctFresh(now = Date.now()) { const a = this.st.acct; return this.cfg.mode === 'live' && a && now - a.at <= ACCT.freshMs ? a : null; }

  // 🕛 v226.10 오늘 칸 (한국 날짜): 숫자를 더하기 직전에도 날짜를 먼저 넘김 (자정 넘어 끝난 매수·매도·AI 비용이 어제 칸에 들어갔다 지워지던 것)
  dayNow() { this.rollDay(); return this.st.day; }
  rollDay() {
    const d = this.ph().kst.date;
    if (d && this.st.day?.date !== d) {
      this.st.day = { date: d, trades: 0, realized: 0, aiKRW: 0, startEquity: this.equity(), blocked: '' };
      for (const p of this.st.positions || []) { const px = this.prices[p.market]; if (px > 0) p.dayPre = { d, v: p.qty * px * (1 - this.cfg.feePct / 100) - p.cost }; else delete p.dayPre; } // 🔧 v199 오늘 손실은 여기부터
      this.save();
    }
  }

  start() {
    if (this.timer) return;
    try { cgHold(); } catch { /* 🦎 켠 직후 CoinGecko 배경 요청 쉬기 (못 해도 20초 간격은 그대로) */ }
    this.timer = setInterval(() => this.tick().catch(e => this.log(`오류: ${this.fail(e).message}`)), 5000);
    this.fastTimer = setInterval(() => this.fastStop().catch(() => {}), FAST_STOP.ms);
    this.settleIntents().catch(() => {}); // 💾 앱이 주문 중에 꺼졌으면 남은 주문 결과부터 맞춤
    this.tick().catch(e => this.log(`오류: ${this.fail(e).message}`));
    this.lastScore = Date.now();
    this.scoreNow(true);
  }
  // 예측 채점은 한 번에 하나만 (설정 저장으로 엔진이 다시 켜질 때 두 번 채점·두 번 알림 나던 것 방지)
  scoreNow(say) {
    if (this.scoring) return this.scoring;
    this.scoring = J.scorePredictions(this.api, this.cfg).then(n => { if (n && say) this.log(`예측 ${n}건을 실제 가격으로 채점했습니다`); this.checkPromotions(); })
      .catch(() => {}).finally(() => { this.scoring = null; });
    return this.scoring;
  }
  // 직급이 오르면 축하, 내려가면 알림
  checkPromotions() {
    const now = J.levels(), before = S.load('levels', {});
    for (const [a, x] of Object.entries(now)) {
      const b = before[a]?.lv || 1;
      if (x.lv > b) { this.ui.say(a, `🎉 ${J.TITLES[x.lv]}(으)로 승진했습니다! 최근 적중률 ${x.hit}% (${x.n}건)`); this.ui.fx('win'); }
      else if (x.lv < b) this.ui.say(a, `${J.TITLES[x.lv]}(으)로 내려갔습니다… 최근 적중률 ${x.hit}%. 더 신중하게 보겠습니다.`);
    }
    S.save('levels', now);
    this.ui.levels?.(now);
  }
  // 🆕 v226.11 검사: 새 버전 새로고침 바로 앞 · 근무 멈춤 + 0.3초 뒤 실시간 재확인도 지움 (새 화면이 오는 사이 주문이 시작되지 않게)
  haltForReload() { this.stop(); try { for (const k of Object.keys(this.rtLater || {})) { clearTimeout(this.rtLater[k]); delete this.rtLater[k]; } } catch { /* 그대로 */ } this.reloading = true; return true; }
  stop() { clearInterval(this.timer); clearInterval(this.fastTimer); this.timer = null; this.fastTimer = null; try { this.rt?.stop(); } catch { /* ⚡ v197 */ } }
  // 🎯 빠른 감시 (지훈): 자동 매매 보유 코인 전부를 1.5초마다 (실시간 시세가 살아 있는 코인은 조회 생략).
  //  손절선 닿으면 바로 팖 · ⚡스캘핑 목표가 닿으면 바로 매도 회의 (5초 감시를 기다리지 않음)
  async fastStop() {
    if (this.fastBusy || this.cfg.fastStop === false || this.roTick()) return; // 🔧 v183 🪟 보기만 창은 주문 안 함 (주인 창이 감시) · 이어받았으면 보유를 먼저 다시 읽음
    const ps = this.st.positions.filter(p => p.mode !== 'hand' && !this.closing?.has(p.id));
    if (!ps.length) return;
    this.rollDay(); // 🕛 v226.10
    this.fastBusy = true;
    try {
      // ⚡ v197: 실시간이 모두 신선(≤ 5초)하면 조회는 ×3 간격(4.5초)으로만 · 하나라도 낡으면 예전처럼 1.5초마다 전부
      const ms = [...new Set(ps.map(p => p.market))], rt = this.rtLive(), t0 = Date.now();
      const slow = rt && !this.rtForce && ms.every(m => rt.fresh(m)) && t0 - (this.fastRestAt || 0) < FAST_STOP.ms * RT.slowX;
      if (!slow) { this.fastRestAt = t0; const ts = await this.api.ticker(ms); for (const t of ts || []) if (+t.trade_price > 0) this.pxRest(t.market, +t.trade_price, t0); }
      for (const pos of ps) {
        const job = this.fastCheck(pos, this.prices[pos.market]);
        if (this.cfg.execPick === false) { await job; continue; }
        // 🛡 v228.13 지훈 지정가 익절(최대 20초)이 다른 코인 손절 감시를 막지 않게: 3초 넘으면 다음 코인으로 (그 매도는 closing 으로 겹치지 않고 계속)
        let tm; const slow = await Promise.race([job.then(() => 0), new Promise(r => { tm = setTimeout(() => r(1), EPX.fastMs); })]).finally(() => clearTimeout(tm));
        if (slow) job.catch(e => this.log(`빠른 감시 매도 오류: ${e?.message || e}`));
      }
    } finally { this.fastBusy = false; }
  }
  async fastCheck(pos, px) {
    if (px > 0) try { this.makerSee?.(pos.market, px); } catch { /* 💱 v173 그림자 기록만 */ }
    if (!(px > 0) || !this.st.positions.includes(pos) || this.closing?.has(pos.id)) return;
    try { this.wallHold?.(pos, px); } catch { /* 🧱 v210 벽 (올리기만 · 실패해도 손절 그대로) */ }
    if (!(pos.wsPeak >= px)) pos.wsPeak = px; // 📏 측정만: 실시간 시세·1.5초 조회로 본 최고가 (손절선·추적은 안 움직임, 저장은 다음 점검 때)
    const sh = stopHit(pos, px, this.cfg); // 🪤 v196 📐 자리 보유: 5분봉 마감 확인 · 비상 손절선은 바로 · 그 밖엔 예전 그대로
    if (!sh && pos.wc?.dip && !pos.wc.said && wcActive(pos, this.cfg)) { pos.wc.said = 1; this.ui.say('WATCH', `🪤 ${pos.name}: 올린 손절선(${Math.round(pos.stop).toLocaleString()}원) 아래로 빠졌지만 5분봉 마감을 보고 정해요 (비상선 ${Math.round(pos.wc.hard).toLocaleString()}원은 바로).`); } // 🪤 v211B
    if (!sh && pos.fd?.dip && !pos.fd.said) { pos.fd.said = 1; this.ui.say('WATCH', `🪤 ${pos.name}: 손절선(${Math.round(pos.stop).toLocaleString()}원) 아래로 빠졌지만 5분봉 마감을 보고 정해요 (가짜 하락일 수 있음 · 비상 손절선 ${Math.round(pos.fd.hard).toLocaleString()}원은 바로).`); }
    if (sh) {
      const trail = pos.checked || pos.partialDone || pos.locked;
      if (isSqzhPos(pos)) this.ui.say('DESK', `${SQH_KO}: ${pos.name}${tSuf(pos)} 손절선에 닿아 팝니다.`); // 🗜 v226.29 고침 3: 빠른 감시(1.5초·실시간)가 잡은 🗜 손절도 유진(DESK)이 (exitAct 와 같은 말)
      else this.ui.say('WATCH', `🎯 ${pos.name}${tSuf(pos)} ${sh === 'hard' ? '🪤 비상 손절선' : sh === 'close' ? '🪤 손절선 아래 5분봉 마감' : trail ? '추적 손절선' : '손절선'}(${Math.round(sh === 'hard' ? (pos.wc?.p === 'hard' ? pos.wc.hard : pos.fd?.hard || pos.stop) : pos.stop).toLocaleString()}원)${sh === 'close' ? ' 확인' : '에 닿았어요'} (빠른 감시). 바로 팝니다.`);
      await this.close(pos, trail ? 'trailstop' : 'stop', px);
      return trail ? 'trailstop' : 'stop'; // ⚡ v197: 팔려고 했음 (실시간 점검이 둘째 단계로 또 팔지 않게)
    }
    if (pos.big4 && pos.target > 0 && px >= pos.target) { // 🔧 v186 검사: 🐘 4시간 계획은 목표가면 매도 회의 없이 계획대로 바로 익절
      this.ui.say('WATCH', `🐘 ${pos.name} 4시간 계획 목표가 도달 (빠른 감시)! 계획대로 익절합니다.`);
      await this.close(pos, 'target', px);
      return 'target';
    }
    if (isDeskPos(pos) && pos.target > 0 && px >= pos.target) { // 🎯 v222 데스크: 목표가면 매도 회의 없이 바로 (그림자와 같게)
      this.ui.say('WATCH', `🎯 ${pos.name}${tSuf(pos)} 데스크 목표가 도달 (빠른 감시)! 계획대로 익절합니다.`);
      await this.close(pos, 'target', px);
      return 'target';
    }
    if (pos.dca) this.dcaWatch?.(pos, px)?.catch?.(() => {}); // 🐘 v187 나눠 사기 2·3차 (기다리지 않음 · 손절·목표 다음)
    if (pos.ssp?.live) this.sspWatch?.(pos, px)?.catch?.(() => {}); else if (pos.ssp) this.sspShadow?.(pos); // ✂ v226.26 · 🔧 고침 6: 그림자 손절선 기록 스캘핑 나머지 반 (기다리지 않음 · 손절·목표 다음)
    if (pos.scalp && !pos.big4 && pos.target > 0 && px >= pos.target && !pos.ran && !pos.met?.target && !this.sellBusy?.has(pos.id)) {
      if (!(pos.maxPx >= px)) pos.maxPx = px;
      this.sellMeeting(pos, 'target', px).catch(e => this.log(`매도 회의 오류: ${e.message}`));
      return 'meet';
    }
    return '';
  }
  // ⚡ 실시간 시세 한 건 (예전 이름 · 시험용): v197 onRtTick 으로
  onLive(m, px) { return this.onRtTick({ market: m, price: px, at: Date.now(), src: 'ws' }); }
  // ⚡ v197 조회 가격: 그 사이 실시간 체결이 더 새로 왔으면 덮지 않음 (한 가격 · 출처·시각 표시)
  //  🔧 v197 검사: '더 새로'는 실제로 받아들인 실시간 가격의 시각으로 (튄 체결은 가격이 아니라 조회가 확인함)
  pxRest(m, px, t0 = Date.now()) {
    if (!(px > 0)) return;
    const pa = this.pxAt?.[m];
    if (pa?.src === 'ws' && pa.at > t0) return;
    this.prices[m] = px; (this.pxAt ||= {})[m] = { src: 'rest', at: Date.now() };
    if (this.rtOdd?.[m]) delete this.rtOdd[m]; // 튄 체결은 조회 값이 대신함
  }
  // 🔧 v197 검사: 튄 체결 거르기 · 마지막 가격(조회·실시간, 60초 안)보다 15% 넘게 벗어난 체결은 바로 안 씀
  //  다음 체결이 그 근처(15% 안)로 오거나 조회가 확인하면 그때 씀 · 비상 손절선도 같은 확인을 거침
  rtSane(m, px, at = Date.now()) {
    const odd = (this.rtOdd ||= {}), ref = this.prices[m], pa = this.pxAt?.[m], lim = RT.jumpPct / 100;
    if (!(ref > 0) || !pa || at - pa.at > 60e3 || Math.abs(px / ref - 1) <= lim) { delete odd[m]; return true; }
    const o = odd[m];
    if (o && at - o.at <= 60e3 && Math.abs(px / o.px - 1) <= lim) { delete odd[m]; return true; } // 두 번째 체결이 확인
    odd[m] = { px, at };
    try { errAdd('warn', `⚡ 실시간 시세: ${m} 튄 체결 ${px} (마지막 ${ref}) · 확인 전까지 안 씀`, 'engine.js'); } catch { /* 기록만 */ }
    return false;
  }
  // ⚡ v197 실시간 시세 한 건: 같은 가격 기록에 넣고(출처 ws) · 보유 코인이면 바로 매도 점검 (같은 코인 0.3초에 한 번 · 한 번에 하나)
  //  false 면 안 쓴 체결 (튐 · 5분봉에도 안 넣음)
  onRtTick(t) {
    const m = t?.market, px = +t?.price;
    if (!m || !(px > 0)) return false;
    const now = Date.now();
    if (!this.rtSane(m, px, t.at || now)) return false;
    this.prices[m] = px; (this.pxAt ||= {})[m] = { src: 'ws', at: t.at || now };
    this.imRtPush?.(m, px, now); // 🎯 v198 실시간 급변 (기록만 · 판단은 5초 점검)
    this.imFlowPush?.(t, now); // 🌊 v204 체결 강도 (기록만)
    this.deskSee?.(t, now); // 🎯 v212 전담 데스크 체결 (넣기만)
    this.huntSee?.(t, now); // 🔥 v219 급등 사냥 체결 (넣기만)
    try { this.wallLow?.(m, px); } catch { /* 🧱 v210 검사: 벽 손절 닿음 판정 (모든 체결 · 계산만) */ }
    try { this.lsSee?.(m, px, t.ab, now); } catch { /* 💸 v211B 그림자 지정가 (계산만) */ }
    for (const p of this.st.positions) if (p.market === m && p.wc) p.wc.rt = now; // 🪤 v211B 올린 손절 5분봉 확인
    for (const p of this.st.positions) if (p.market === m && p.fd) p.fd.rt = now; // 🪤 실시간 5분봉 마감을 기다릴 수 있음 (risk.stopHit)
    if (this.cfg.fastStop === false || this.roTick()) return true; // 🔧 v183 🪟 보기만 창은 주문 안 함 · 이어받았으면 보유를 먼저 다시 읽음
    if (!this.st.positions.some(p => p.market === m && p.mode !== 'hand')) return true;
    const at = (this.liveAt ||= {}), later = (this.rtLater ||= {}), gap = now - (at[m] || 0);
    if (gap < RT.throttleMs) { // 🔧 v197 검사: 간격에 걸린 체결도 0.3초 뒤 마지막 가격으로 한 번 더 봄 (손절선 뚫은 체결을 놓치지 않게)
      if (!later[m]) later[m] = setTimeout(() => { delete later[m]; try { if (!this.st.positions.some(p => p.market === m && p.mode !== 'hand') || this.cfg.fastStop === false || this.roTick()) return; at[m] = Date.now(); this.wsExit(m, this.prices[m]).catch(e => this.rtErr(e)); } catch (e) { this.rtErr(e); } }, RT.throttleMs - gap);
      return true;
    }
    at[m] = now;
    this.wsExit(m, px).catch(e => this.rtErr(e));
    return true;
  }
  // ⚡ v197 실시간 매도 점검: 빠른 감시(손절 · 🪤 비상선 · 🪤 5분봉 마감 · 🐘 목표 · ⚡ 목표 회의) → 5초 점검과 같은 규칙(본전 · 추적 · 절반 익절 · 목표 · 시간)
  //  같은 코인은 한 번에 하나 (wsBusy) · 매도는 close 의 closing 잠금을 그대로 (두 번 안 팖) · ✋ 직접 주문 보유는 5초 점검이 물어봄
  //  🔧 v197 검사: 매도가 실패한 보유(sellAgain · 10초 안 실패)는 건너뜀 → 5초 점검의 10초 다시 팔기 · 1.5초 빠른 감시가 그대로 맡음
  //   빠른 감시가 팔려고 했으면(성공·실패 모두) 같은 점검에서 둘째 단계로 또 팔지 않음
  async wsExit(m, px) {
    const busy = (this.wsBusy ||= new Set());
    if (busy.has(m) || !(px > 0)) return 0;
    busy.add(m);
    let n = 0;
    try {
      const ph = this.ph(), fails = (this.sellFailAt ||= {});
      for (const pos of this.st.positions.filter(p => p.market === m && p.mode !== 'hand')) {
        if (!this.st.positions.includes(pos) || this.closing?.has(pos.id)) continue;
        if (pos.sellAgain || Date.now() - (fails[pos.id] || 0) < 10e3) continue;
        const q0 = pos.qty;
        let why = await this.fastCheck(pos, px);
        const tried = !!why;
        if (!tried && this.st.positions.includes(pos) && pos.qty === q0 && !this.closing?.has(pos.id) && !this.sellBusy?.has(pos.id) && !pos.sellAgain) {
          const was = { p: pos.partialDone, c: pos.checked, b: pos.beDone };
          if (!(pos.maxPx >= px)) pos.maxPx = px;
          why = checkExit(pos, px, ph, this.cfg);
          if (why && !(pos.scalp && !pos.big4 && (why === 'target' || why === 'scalptime'))) await this.exitAct(pos, why, px, was); // ⚡ 목표 회의는 빠른 감시가 · 20분 점검 회의는 5초 점검이
          else why = '';
          if (why === 'stop' && (was.p || pos.checked || pos.locked)) why = 'trailstop';
        }
        if (why && why !== 'trail' && why !== 'meet' && (!this.st.positions.includes(pos) || pos.qty < q0)) { n++; this.rtCount(rtKind(why)); } // 🔧 v197 검사: 이 점검이 판 것만 · 이유로 나눔
      }
    } finally { busy.delete(m); }
    return n;
  }
  // ⚡ v197 실시간 5분봉 마감 (한국 시각 경계 · 거래소 시각): 🪤 종가 확인 손절 보유는 그 봉의 진짜 마지막 체결로 마감 판단
  //  🔧 v197 검사: 판단은 risk.fdBarClose 한 곳 (앞 봉이 아직 판단 전이면 먼저 · 다음 봉으로 넘김 · 폰 시계가 느려도 덮지 않음)
  onRtBar(b) {
    try {
      if (!b?.m || !(b.c > 0) || this.roTick()) return 0;
      try { this.wallLow?.(b.m, b.l); } catch { /* 🧱 v210 검사: 봉 저가도 */ }
      const k = Math.floor(b.t0 / FD.barMs), px = this.prices[b.m];
      let n = 0, sell = 0;
      for (const pos of this.st.positions) {
        if (pos.market !== b.m || pos.mode === 'hand') continue;
        const fs = pos.fd && fdActive(pos, this.cfg) ? pos.fd : pos.wc && wcActive(pos, this.cfg) ? pos.wc : null; // 🪤 v211B 올린 손절도 (pos.wc)
        if (!fs || fs.cc) continue;
        if (fs.b != null && fs.b > k) continue; // 이미 다음 봉으로 넘어감 (조회가 먼저 봄)
        if (fdBarClose(pos, k, b.c, b.l, px, fs)) sell++;
        n++;
      }
      if (sell && this.cfg.fastStop !== false) this.wsExit(b.m, px || b.c).catch(e => this.rtErr(e));
      return n;
    } catch (e) { this.rtErr(e); return 0; }
  }
  rtLive() { return this.rt && this.cfg.fastStop !== false && rtWanted(this.cfg) && this.rt.state() === 'live' ? this.rt : null; }
  rtErr(e) { try { errAdd('error', `⚡ 실시간 시세: ${e?.message || e}`, 'engine.js'); } catch { /* 기록만 */ } }
  rtCount(kind) { if (!kind) return; try { const c = S.load('rtStats', {}) || {}; c[kind] = (c[kind] || 0) + 1; S.save('rtStats', c); } catch { /* 표시용 */ } }
  rtInfo() { try { return this.rt?.view() || null; } catch { return null; } }
  // 화면을 다시 봄 · 인터넷 돌아옴: 실시간은 바로 다시 연결 · 다음 점검은 조회 한 번 (늦추지 않음)
  rtWake() { this.rtForce = true; try { this.rt?.onVisible(); } catch (e) { this.rtErr(e); } }
  async breadthPoll(now = Date.now()) {
    const ms = await this.krwMarkets(now), px = {};
    for (let i = 0; i < ms.length; i += BREADTH.chunk) for (const t of (await this.api.ticker(ms.slice(i, i + BREADTH.chunk))) || []) if (+t.trade_price > 0) px[t.market] = +t.trade_price;
    if (Object.keys(px).length >= BREADTH.minN) this.brHist = pushBreadth(this.brHist, now, px);
    const b = breadthOf(this.brHist, now), was = this.brLow;
    this.brLow = !!breadthBlock(b);
    if (this.brLow !== !!was && b) this.ui.say('SIM', this.brLow ? `${breadthBlock(b)}. 회복할 때까지 새로 안 삽니다.` : `🌊 시장 폭 회복: 최근 ${BREADTH.winMin}분에 오른 코인 ${b.pct}%. 다시 삽니다.`);
    return b;
  }
  // ⚡ v197 실시간 시세 켜기·구독 목록 (보유 늘 · BTC · 결재·대기 작전 · 회의 후보 · 30개까지) · 어떤 오류도 조회 감시를 멈추지 않음
  liveSync() {
    try {
      if (!rtWanted(this.cfg) || !this.timer || S.roWatch()) { this.rt?.stop(); this.dkFx = new Set(); return; } // 🔧 v213 검사: 실시간 끄면 후보 호가 조회도 멈춤
      this.rt ||= new Realtime({ onTick: t => this.onRtTick(t), onBar: b => this.onRtBar(b), onBook: b => { try { this.onRtBook?.(b); } catch { /* 다음 */ } try { this.deskBook?.(b); } catch { /* 다음 */ } try { this.huntBook?.(b); } catch { /* 다음 */ } }, onError: msg => { try { errAdd('net', msg, 'realtime.js'); } catch { /* 기록만 */ } } });
      this.rt.start();
      const st = this.st;
      const dk = this.deskCodes?.() || [], cap = rtMax(dk.length); // 🎯 v226.24 고침: 데스크 코인 15개면 상한 35 (늘어난 5개만큼 · 후보 그림자 자리 예전 그대로)
      const base = { held: st.positions.map(p => p.market), pending: [st.pending?.market, ...(st.waits || []).map(w => w.market), ...(this.huntCodes?.() || []), ...dk].filter(Boolean), cands: (st.watch?.coins || []).map(c => c.m) }, c0 = rtCodes(base, cap);
      // 🌒 v213 유진 후보 그림자: 위 순서(보유 → BTC → 결재·대기 → 데스크 → 회의 후보) 다음 남은 자리에만 (상한 30 + 늘어난 데스크 코인 · 넘으면 15분마다 돌려 가며)
      let ex = []; try { ex = this.deskFlowCodes?.(cap - c0.length) || []; } catch { ex = []; }
      this.rt.want(ex.length ? rtCodes({ ...base, cands: [...base.cands, ...ex] }, cap) : c0);
    } catch (e) { this.rtErr(e); }
  }

  brakeTick() {
    const sample = { agentId: 'FIRM', sessionId: this.st.day.date, ts: Date.now(), ...this.usage, model: this.cfg.model, usd: this.st.day.aiKRW / this.cfg.usdKrw };
    const [d] = this.breaker.tick([{ agentId: 'FIRM', sample, progressing: true }], Date.now());
    if (d.changed) {
      const why = d.state.cause ? CAUSE_WORD[d.state.cause] : '신호가 가라앉음';
      this.brakeWhy = d.state.cause ? why : ''; // 🐞 v226.14 텔레그램 알림도 같은 이유로
      // 💬 v170: 실제로 할 일이 바뀔 때(action)와 '정지'만 대화에 (10분 안 오르내림·풀림 단계는 위 칩에만 · 대화창이 시끄럽지 않게)
      if (d.action !== 'none' || d.state.level === 'stopped') this.ui.say('GUARD', `서킷 브레이커 ${BREAKER_WORD[d.state.level]} 단계 (${why})`);
      if (d.state.level === 'stopped' && (!this.st.kill || this.st.killWhy?.by === 'drain')) { this.st.kill = true; this.st.killWhy = { by: 'breaker', why: `서킷 브레이커 (${why})`, at: Date.now() }; this.save(); this.ui.say('GUARD', `⏸ 새 매수 자동 멈춤: 서킷 브레이커 (${why}) · 보유 손절·정리는 계속`); try { this.ui.alert?.(); } catch { /* 알림만 */ } } // ⏸ v228.34 자동 멈춤은 이유를 남김 (st.killWhy · 폰 버튼 아래 · 텔레그램)
    }
    this.st.brake = d.state.level;
  }

  // 📦 교훈 쓰기: Batch(반값)로 보내 두고 몇 분 뒤 받아 기록. Batch가 안 되면(연결 등) 바로 호출
  async reflectLater(trade, info) {
    if (this.cfg.reflectBatch !== false && this.llm.batchSubmit) {
      try {
        const batchId = await this.llm.batchSubmit([{ id: 'r' + Date.now().toString(36), ...reflectReq(trade) }]);
        S.append('reflectQ', { batchId, at: Date.now(), info, trade }); // trade: Batch 가 실패하면 바로 호출로 다시 쓰기용
        return 'batch';
      } catch { /* 바로 호출로 */ }
    }
    this.applyReflect(await reflect(this.llm, trade), info);
    return 'now';
  }
  applyReflect(r, info) {
    if (!r?.lesson) return;
    const tags = [...new Set([...(info.sit || []), info.regime].filter(Boolean))];
    J.addLesson({ date: info.date, market: info.market, outcome: info.outcome, text: r.lesson, tags: [...new Set([...tags, ...(r.tags || [])])] });
    this.ui.say('ZEN', `교훈 메모: ${r.lesson}`);
    for (const x of r.agents || []) if (x.note) J.addLesson({ date: info.date, market: info.market, outcome: info.outcome, text: x.note, agent: x.agent, tags });
  }
  // 3분마다 Batch 결과 확인 (26시간 넘게 안 오면 버림)
  async pollReflect(now = Date.now()) {
    const q = S.load('reflectQ', []);
    if (!q.length || !this.llm.ready || now - (this.reflectPolled || 0) < REFLECT_POLL_MS) return;
    this.reflectPolled = now;
    const keep = [];
    for (const it of q) {
      let res = null;
      try { res = await this.llm.batchFetch(it.batchId); } catch { res = null; }
      if (!res) { if (now - it.at < 26 * 3600e3) keep.push(it); continue; }
      for (const x of res) {
        if (x.usd) this.llm.onCost(x.usd, { ...(x.usage || {}), side: 1 }, 'INSP_REFL'); // 📝 v229 교훈 쓰기 비용은 다인 몫 (도현 자리) · 🧾 v228.20 장부는 '📝 다인 교훈'으로 따로
        if (x.json) this.applyReflect(x.json, it.info);
        else if (x.err && it.trade) { // 🔧 v226.17 검사: Batch 실패(예: 5.6 을 못 씀) → 바로 호출로 (5.6 못 쓰면 거기서 5.5 · 알림)
          try { this.applyReflect(await reflect(this.llm, it.trade), it.info); } catch { /* 교훈 하나는 건너뜀 */ }
        }
      }
    }
    S.save('reflectQ', keep);
  }

  // 🔬 '조금 아래에서 사기' 대기: 실시간 시세(없으면 조회)가 대기 가격 이하면 삼, 5분 지나면 취소
  async checkDip(now = Date.now()) {
    const p = this.st.pending, d = p?.dip;
    if (!d) return null;
    const px = +(await this.api.ticker(p.market))?.[0]?.trade_price;
    if (px > 0 && px <= d.px) {
      p.px0 = p.price; p.t0 = d.since; p.dipD = d.d; if (d.chase && !(d.aut >= d.d)) p.ch = 1; delete p.dip; p.price = px; this.save(); // 🔬 부검 기준: 바로 샀다면(원래 값·시각) · ch: 🪝 추격 대기 값에 삼 (못 산 것은 유령이 없어 부검 눌림 시험에서 뺌)
      if (d.chase) chaseSet({ at: d.since, m: p.market }, 'buy'); // 🪝 짝: 기다려서 삼
      this.ui.say('SIM', `${d.chase ? '🪝' : '🔬'} ${p.name} ${px.toLocaleString()}원, 기다리던 가격에 왔어요. 삽니다.`);
      await this.approve(this.autoOn ? '자동 승인 (오토 모드)' : '자동 승인 (스캘핑)');
      return 'buy';
    }
    if (now > d.until) {
      // 👻 🪝 추격 대기가 🔬 부검 값보다 깊었으면 부검 값엔 왔을 수 있어 부검 시험용 '못 산 것'으로 안 남김 (같은 값이면 그 대기 그대로라 남김)
      if (this.cfg.mode !== 'hand' && (!d.chase || d.aut >= d.d)) addGhost({ kind: 'dipmiss', market: p.market, price: p.price, stopPct: p.stopPct, targetPct: p.targetPct, d: d.d, mode: this.cfg.mode }, d.since); // 👻 안 내려와서 못 산 것: 바로 샀다면 어땠나
      if (d.chase) { chaseSet({ at: d.since, m: p.market }, 'miss'); this.closeAsk(null, '추격 매수 대기 취소'); if (!p.meet) J.addOutcome(d.ip ? 'insp' : 'chasewait'); this.ui.say('SIM', `🪝 ${p.name}: ${CHASE.waitMin}분 동안 ${(+d.px.toPrecision(6)).toLocaleString()}원까지 안 내려와서 안 삽니다 (추격 매수 대기).`); return 'cancel'; }
      this.closeAsk(null, '눌림 매수 취소'); if (!p.meet) J.addOutcome('autdip'); this.ui.say('SIM', `🔬 ${p.name}: ${AUT.dipMin}분 동안 ${(+d.px.toPrecision(6)).toLocaleString()}원까지 안 내려와서 안 삽니다 (부검 규칙).`); return 'cancel'; }
    return null;
  }
  // 🔬 손실 부검: 매도 35분 지난 거래를 몇 개씩 1분봉으로 부검 → 방지 규칙 다시 백테스트 (AI 0원)
  async autopsyMaybe(opts = {}) {
    if (this.autBusy) return null;
    this.autBusy = true;
    try {
      const mode = this.cfg.mode === 'live' ? 'live' : this.cfg.mode === 'hand' ? 'hand' : 'dry';
      const cost = { fee2: 2 * this.cfg.feePct, rtOf: (m, sp) => J.roundTrip(this.cfg, m, sp) }; // 👻 유령을 그 코인 실제 왕복 비용으로 (📏 호가÷손절 유령은 늘 · 다른 유령은 ⚙ ghostCost)
      const r = await autopsyRun(this.api, J.trades().filter(t => (t.mode || 'dry') === mode), roundTripPct(this.cfg), { mode, ...opts, cost, honest: this.cfg.autT !== false, re60: this.cfg.re60 !== false, ghostCost: this.cfg.ghostCost !== false, yr: this.yrRules?.() || null }); // 📈 v189 🧪 이중 시험 (⚙ yearTest · 1년 차트 없으면 '대기' 표시만) // 🧪 ⚙ autT 정직한 시험 · 🔁 ⚙ re60 · 👻 ⚙ ghostCost
      const t = id => r.ev.tests.find(x => x.id === id);
      for (const id of r.added) this.ui.say('ACE', `🔬 손실 부검 규칙 적용: "${ruleKo(id)}" — 지난 거래 ${t(id)?.n}건 백테스트에서 거래당 +${t(id)?.gain}%p (막힌 수익 거래 ${t(id)?.missed}건까지 빼고, 앞·뒤 절반 모두 나아짐${t(id)?.t != null ? ` · 남긴 vs 막힌 t ${t(id).t}` : ''})`);
      for (const id of r.dropped) this.ui.say('ACE', `🔬 손실 부검 규칙 내림: "${ruleKo(id)}" — ${t(id) ? `새 기록으로 다시 시험하니 더는 안 맞아요${t(id).why ? ` (${t(id).why})` : ''}` : '⚙에서 꺼서 내려요'}`);
      if (r.wrong?.length) this.log(`📕 틀린 수정 오답노트: ${r.wrong.map(id => `"${ruleKo(id)}"`).join(', ')} — 30일 동안 다시 안 켬`, 'ACE');
      return r;
    } finally { this.autBusy = false; }
  }
  // 🔧 v183 🪟 다른 창이 큰 저장소 주인(ro) → 이 창은 보기만: 새 매수 · 주문(매도 포함) · 보유 저장 없음 · 보유는 주인 창이 쓴 값을 다시 읽어 보여 줌
  //  주인 창이 닫혀 이 창이 이어받으면(store takeOver) 보유를 폰에서 다시 읽고 예전처럼 매매 · navigator.locks 가 없는 폰은 ro 가 안 됨 (예전 그대로)
  roTick() {
    if (S.roWatch()) {
      if (!this.roOn) { this.roOn = true; this.ui.say('GUARD', '🪟 다른 창이 매매 중 · 이 창은 보기만 해요 (새 매수 · 주문 · 보유 저장 안 함). 다른 창을 닫으면 이 창이 이어받아요.'); this.ui.alert?.(); }
      try { this.st = S.state(); const c = S.settings(); if (JSON.stringify(c) !== JSON.stringify(this.cfg)) this.cfg = c; } catch { /* 보기만 */ } // 🔧 v183 검사: 화면도 주인 창 ⚙ 설정으로 (바뀐 때만 · 주문 키·api 는 이어받을 때 reload)
      return true;
    }
    if (this.roOn) {
      this.roOn = false;
      try { this.reload(); } catch { try { this.st = S.state(); for (const p of this.st.positions || []) delete p.adding; } catch { /* 그대로 */ } } // 🔧 v183 검사: 보유 + ⚙ 설정(모드·한도·키)도 주인 창이 쓴 값으로
      this.ui.say('GUARD', '🪟 다른 창이 닫혀 이 창이 이어받았어요. 보유 기록을 폰에서 다시 읽고 매매를 이어 가요.');
      this.settleIntents().catch(() => {});
    }
    return false;
  }
  // 보유 한 개의 매도 규칙 결과 처리 (5초 점검 · ⚡ v197 실시간 점검이 같이 씀): 매도 회의 · 본전/추적 손절선 · 절반 익절 · 정리
  async exitAct(pos, why, px, was = {}) {
    if (why === 'tp1' || why === 'tp2') return this.tp3Act?.(pos, why, px); // 📈 v204 분할 익절 3단계
    // 📡 보유 코인은 모두 지훈 담당: 약한 신호 감시·매도 회의(스캘핑이 아닌 보유도). ⚡스캘핑 목표가·20분 점검은 매도 회의, 손절·60분·반납 정리는 즉시
    if (isSqzhPos(pos) && why === 'sqzhmax' && !this.closing?.has(pos.id) && sqhMaxSay(pos)) this.ui.say('DESK', sqhMaxLine(pos)); // 🗜 v226.29 고침 1: 120분 정리도 유진(DESK)이 말함 (5초 점검이 먼저 잡아도)
    if (isSqzhPos(pos) && ['stop', 'trailstop', 'cutoff'].includes(why) && !this.closing?.has(pos.id)) this.ui.say('DESK', `${SQH_KO}: ${pos.name}${tSuf(pos)} ${why === 'cutoff' ? '반납 전 정리라' : '손절선에 닿아'} 팝니다.`); // 🗜 v226.29 고침 2: 손절·반납 정리도 유진(DESK)이 🗜 이름으로
    if (isDeskPos(pos) && why === 'target' && !this.closing?.has(pos.id)) this.ui.say('WATCH', `🎯 ${pos.name}${tSuf(pos)} 데스크 목표가 도달! 증명한 계획대로 바로 익절합니다.`); // 🎯 v222 매도 회의 없음
    if (pos.scalp && !pos.big4 && !isDeskPos(pos) && (why === 'target' || why === 'scalptime')) { this.sellMeeting(pos, why, px).catch(e => this.log(`매도 회의 오류: ${e.message}`)); return; }
    if (pos.scalp && (['stop', 'scalpmax', 'cutoff'].includes(why) || (pos.big4 && why === 'time')) && !this.closing?.has(pos.id)) this.ui.say('WATCH', `🚨 ${pos.name}${tSuf(pos)} ${why === 'stop' ? (pos.checked || pos.partialDone ? '추적 손절선' : pos.beDone && pos.big4 ? '본전 손절선' : '손절선') : pos.big4 && why === 'time' ? '🐘 4시간 정리' : EXIT_LABEL[why]}! 회의 없이 바로 팝니다.`);
    if (pos.big4 && why === 'target' && !this.closing?.has(pos.id)) this.ui.say('WATCH', `🐘 ${pos.name} 4시간 계획 목표가 도달! 계획대로 익절합니다.`); // 🐘 v186 4시간 계획은 매도 회의 없이 계획대로
    if (why === 'trail') {
      if (pos.big4) { if (!was.b) { pos.beDone = true; this.ui.say('WATCH', `🐘 ${pos.name} +${pos.big4.be ?? 0.6}% 넘어서 손절선을 본전(비용 포함)으로 올립니다 (4시간 계획).`); } this.save(); return; }
      if (pos.scalp && pos.checked && !was.c) { this.ui.say('WATCH', `⚡ ${pos.name} ${SCALP.checkMin}분 점검: ${((px / pos.entry - 1) * 100).toFixed(2)}% 수익이라 계속 들고 갑니다. 최고가에서 ${pos.trailPct.toFixed(1)}% 빠지면 팝니다 (최대 ${pos.maxMin || SCALP.maxMin}분).`); this.watchNote?.(pos, px, '계속 보유', [`${SCALP.checkMin}분 점검: 수익 ${((px / pos.entry - 1) * 100).toFixed(2)}%${SCALP.keepPct > 0 ? ` (기준 +${SCALP.keepPct}% 이상)` : ' (수익 중)'}이라 들고 감`, `이제 최고가에서 ${pos.trailPct.toFixed(1)}% 빠지면 팖 · 손절선 ${Math.round(pos.stop).toLocaleString()}원`]); }
      else if (pos.scalp && !pos.checked && !was.b) { pos.beDone = true; this.ui.say('WATCH', `${pos.name} 수익이 손절 폭만큼 났습니다. 손절선을 본전으로 올립니다.`); this.watchNote?.(pos, px, '손절선 본전으로', [`수익 ${((px / pos.entry - 1) * 100).toFixed(2)}%가 처음 손절 폭만큼 나서, 손해 안 보게 손절선을 본전 근처 ${Math.round(pos.stop).toLocaleString()}원으로 올림`]); }
      else if (!pos.scalp && !was.p) this.ui.say('WATCH', `${pos.name} 수익이 손절 폭만큼 났습니다. 손절선을 본전으로 올립니다.`);
      this.save();
    } else if (why && pos.mode === 'hand') this.askSell(pos, why === 'partial' ? 'target' : why === 'stop' && (was.p || pos.checked) ? 'trailstop' : why, px);
    else if (why === 'partial') await this.close(pos, 'partial', px, this.cfg.partialTakePct / 100);
    else if (why) await this.close(pos, why === 'stop' && (was.p || pos.checked || pos.locked) ? 'trailstop' : why, px);
  }
  async tick() {
    if (this.roTick()) { this.ui.render(this); return; } // 🔧 v183 🪟 보기만
    if (this.gapBusy) return; // 📵 v200 꺼진 동안 점검 중 (겹치지 않게)
    const gapFail = (await this.gapFirst?.()) === 'fail'; // 📵 v200 앱이 1분 넘게 멈췄다 돌아오면 다른 일보다 먼저 보유 점검 (조회 실패면 lastTick 을 안 넘김)
    this.rollDay();
    try { bsSet(this.cfg); } catch { /* 💪 v196 매수 강도: 설정을 안 넘기는 곳도 지금 설정으로 */ }
    this.pollReflect().catch(() => {});
    if (this.cfg.autopsy !== false && Date.now() - (this.autPolled || 0) > AUT.everyMin * 60e3) { this.autPolled = Date.now(); this.autopsyMaybe().catch(() => {}); }
    if (Date.now() - (this.reviewPolled || 0) > 5 * 60e3) { this.reviewPolled = Date.now(); this.reviewMaybe().catch(() => {}); this.talkMaybe().catch(() => {}); } // 📚 거래가 뜸해도 2시간 지나면 남은 거래로 복기
    if (S.storeIssue.quota > (this.quotaSeen || 0)) { this.quotaSeen = S.storeIssue.quota; if (!this.quotaSaid) { this.quotaSaid = true; this.log('💾 폰 저장 공간이 꽉 차서 오래된 대화·회의 기록부터 줄였습니다 (예측은 AI 밖 점수판 줄 → 직원 줄 → 점수판 순으로 · 점수판 800 · SIM 1000건 밑으로 안 줄임). 거래 일지·보유 코인은 그대로입니다 (📏 카드에 저장 공간).'); } }
    if (S.badKeys().length && Date.now() - (this.badSaid || 0) > 30 * 60e3) { this.badSaid = Date.now(); this.ui.say('GUARD', `🚨 폰에 저장된 기록이 깨져서 읽지 못했어요 (${S.badKeys().map(k => S.GUARD_LABEL[k] || k).join('·')}). 덮어쓰지 않고 그대로 두었고, 고칠 때까지 새로 사지 않습니다 (${S.badEffect()}). 화면 위 💾 상자에서 '복구 시도' 또는 '새로 시작'을 눌러 주세요.`); this.ui.alert?.(); } // 🛡 v170
    { const mo = S.memOnlyKeys().filter(k => k !== 'state'); if (mo.length && Date.now() - (this.memOnlySaid || 0) > 30 * 60e3) { this.memOnlySaid = Date.now(); this.ui.say('GUARD', `🚨 ${S.bigOn() && mo.some(k => S.IDB_KEYS.includes(k)) ? '💽 큰 저장소에' : '폰 저장 공간이 꽉 차'} ${mo.map(k => S.GUARD_LABEL[k] || k).join('·')} 기록을 폰에 쓰지 못했어요. 지금 앱을 켜 둔 동안만 새 기록이 남고, 폰에는 예전 기록이 그대로 있어요 (지우지 않음). 매매는 그대로입니다. 📏 카드에서 저장 공간을 확인하고 💾 백업을 받아 두세요.`); this.ui.alert?.(); } } // 🛡 v178
    if (S.storeIssue.bigHold && !this.bigHoldSaid) { this.bigHoldSaid = true; this.ui.say('GUARD', S.storeIssue.bigHold === 'ro' ? '💽 다른 창에서 이 앱이 켜져 있어요. 서로 기록을 지우지 않게 이 창은 큰 기록을 저장하지 않고, 증명 날짜 닫기도 쉬어요. 다른 창을 닫으면 이 창이 이어받아 저장해요.' : '💽 큰 저장소가 열리지 않아 예전 폰 저장소로 켰어요. 일부 기록으로 증명 날짜를 닫지 않게 증명은 쉬어요 (매매·보유 감시는 그대로). 뒤에서 다시 열어 보고, 열리면 저절로 풀려요.'); this.ui.alert?.(); } // 🔧 v180 검사
    if (S.storeIssue.stateFail && Date.now() - (this.stateFailSaid || 0) > 10 * 60e3) { this.stateFailSaid = Date.now(); this.ui.say('GUARD', '🚨 폰 저장 공간이 꽉 차 보유 코인 기록을 저장하지 못했어요. 앱을 다시 켜면 옛 기록이 읽혀 감시가 빠질 수 있어 새로 사지 않습니다 (보유 감시·매도는 계속). 앱을 끄지 말고 📏 카드에서 저장 공간을 확인해 주세요.'); this.ui.alert?.(); }
    this.brakeTick();
    this.leverTick?.(); // 📋 v176 증명 검사들 앞에서 K(더 사게 하는 장치 수)를 정함 (10분마다 · 실패하면 가장 엄격한 값)
    this.barTick(); // 📏 하루 요약 · 🛑 통과 구간 브레이크 (10분마다 · 하루 한 번 확인)
    this.simUpTick?.(); // 🎲 v172 시완 개선: 날짜별 칸 · 검사 (10분마다 · 실패해도 매매와 무관)
    try { this.makerTick?.(); this.hourTick?.(); } catch { /* 💱🕒 v173 기록·확인만: 실패해도 매매 그대로 */ }
    try { this.evTick?.(); } catch { /* 🎯 v179 배우기·증명만 (10분마다 · 6시간에 한 번 배움): 실패해도 매매 그대로 */ }
    try { this.cfTick?.(); } catch { /* 📊 v190 차트 특징 증명 (하루 한 번) */ }
    try { this.dvTick?.(); } catch { /* 🗣📏 v225.7 근거별 무게 판정만 (10분마다 · 채점 회의 +10번마다): 실패해도 매매 그대로 */ }
    try { this.vsTick?.(); } catch { /* 🗳⚖ v226.12 증명만 (하루 한 번) */ }
    try { this.sspProofNow?.(); } catch { /* ✂ v226.26 스캘핑 나눠 사기 증명만 (하루 한 번) */ }
    try { this.cnbTick?.(); } catch { /* 🤝 v182 합의 가점 날짜 닫기·증명만 (10분마다 · 하루 한 번): 실패해도 매매 그대로 */ }
    try { this.tnTick?.(); } catch { /* 🏆🤝 v180 토너먼트·합의실 배우기·증명만 (10분마다 · 6시간에 한 번 배움 · 밀린 날 3일씩): 실패해도 매매 그대로 */ }
    this.v175Tick?.(); // 🌏💸✖ v175 증명 검사 (10분마다 · 실패해도 매매와 무관)
    this.exitWatch?.(); // 🚨 안 팔리는 손절류 매도 알림 (60초마다 다시)
    const ph = this.ph();
    try { this.xxTick?.(); } catch { /* ⏱🪤💸 v211B 실전 스위치·그림자 채점 (1분마다 · 기다리지 않음) */ }
    try { this.rpTick?.(); } catch { /* 📝🛡 v226.9 계획서 실전 스위치·그림자 채점 (1분마다 · 기다리지 않음) */ }
    try { this.v204Tick?.(); } catch { /* 📢📦🚀⏱🧪 v204 (기다리지 않음 · 실패해도 매매 그대로) */ }
    // 화면이 꺼졌다 켜지면(아이폰은 꺼진 동안 앱이 멈춤) 그 사이를 되짚어 봄
    const prevTick = S.load('lastTick', 0), nowMs = Date.now();
    if (!gapFail) S.save('lastTick', nowMs); // 📵 v200 검사: 꺼진 동안 점검을 못 했으면 안 넘김 (아래 되짚기가 하면 그때 넘김)
    const gapMs = prevTick ? nowMs - prevTick : 0;
    // 빗썸 상태 점검 (30초마다, 공개 시세라 키·비용 없음)
    if (nowMs - (this.lastHealth || 0) > 30e3) { this.lastHealth = nowMs; await this.health(); }
    // 근무 시간이 끝나면 오늘 결산 (하루 한 번)
    //  🕛 v226.10 결산 날짜 = 근무가 있던 날 (화면이 꺼진 채 자정을 넘겨 돌아오면 새 날짜의 빈 결산이 뜨던 것)
    const workDay = this.lastPhaseDate || ph.kst.date;
    if (this.lastPhase && this.lastPhase !== 'off' && ph.phase === 'off' && this.st.recapShown !== workDay) {
      this.st.recapShown = workDay; this.save(); this.ui.recap?.(workDay);
    }
    this.lastPhase = ph.phase; this.lastPhaseDate = ph.kst.date;
    // 🧑‍💼 실장 일일 보고: 근무 시간 그날 첫 틱에 한 번 (기다리지 않음 · 어떤 오류도 매매로 안 넘어옴)
    if (ph.phase !== 'off') try { this.chiefMaybe?.(ph)?.catch?.(() => {}); } catch { /* 보고는 매매와 무관 */ }
    // 30분마다 예측 채점 → 직원 승진 확인
    if (Date.now() - (this.lastScore || 0) > 30 * 60e3) {
      this.lastScore = Date.now();
      this.scoreNow(false);
      J.scoreSellMeets(this.api, Date.now(), this.cfg).catch(() => {});
      J.scoreSimScalp(this.api).then(() => this.simUpTick?.(Date.now(), true)).catch(() => {}); // 🎲 방금 채점된 줄을 바로 날짜 칸에
    }
    // 📰 뉴스 신호 (⚡스캘핑 2분 · 그 외 5분마다, 기다리지 않음): 새 코인 기사 기록·채점 (AI 0원 · ⚙ newsWatch)
    // v170: 보유 시세 요청이 실패해 틱이 멈춰도 보유 코인 악재 알림은 나가도록 보유 감시보다 먼저 시작
    if (this.cfg.newsWatch !== false && !this.newsBusy) this.newsTick().catch(() => {});
    // 1) 보유 감시 (새 매수 멈춤(kill)·한도와 무관하게 항상)
    this.liveSync(); // ⚡ v197 실시간 시세 구독 목록 (보유가 없어도 BTC·후보)
    if (this.st.positions.length) {
      let ts;
      // ⚡ v197: 실시간이 보유·BTC 모두 신선(≤ 5초)하면 조회는 ×3 간격(15초)으로만 · 낡거나 끊기거나 화면이 꺼졌다 켜지면 바로 예전 5초
      const want = [...new Set([...this.st.positions.map(p => p.market), 'KRW-BTC'])], rt = this.rtLive(), t0 = Date.now();
      let wsOnly = false; // 🔧 v197 검사: 실시간 가격으로만 점검하면 조회 가격으로 다시 적지 않음 (출처·시각 그대로)
      if (rt && !this.rtForce && gapMs <= 60e3 && want.every(m => rt.fresh(m) && this.prices[m] > 0) && nowMs - (this.heldRestAt || 0) < 5000 * RT.slowX) { ts = want.map(m => ({ market: m, trade_price: this.prices[m] })); wsOnly = true; }
      else {
        try { ts = await this.api.ticker(want); this.apiFails = 0; this.heldRestAt = nowMs; this.rtForce = false; }
        catch (e) {
          this.apiBad(e.message);
          // 🐞 v226.14 조회가 막혀도 신선한 실시간 값(10초 안)이 있으면 '다시 팔기'는 계속 (시간·목표·유의 등 손절이 아닌 이유도)
          for (const pos of [...this.st.positions]) { const px = this.pxFresh(pos.market); if (px > 0) await this.sellAgainGo(pos, px, nowMs).catch(() => {}); }
          throw e;
        }
      }
      if (gapMs > 60e3) { await this.catchUp(prevTick, gapMs, ts); if (gapFail) S.save('lastTick', nowMs); }
      if (!wsOnly) for (const t of ts) this.pxRest(t.market, +t.trade_price, t0);
      if (this.prices['KRW-BTC']) { (this.btcHist ||= []).push([nowMs, this.prices['KRW-BTC']]); this.btcHist = this.btcHist.filter(([t]) => nowMs - t <= 60 * 60e3); }
      for (const pos of [...this.st.positions]) {
        const px = this.prices[pos.market]; if (!px) continue;
        if (!(pos.maxPx >= px)) pos.maxPx = px;
        { const b1 = Math.floor(nowMs / 60e3) * 60e3; if (pos.seenLo?.b !== b1) pos.seenLo = { b: b1, lo: px }; else if (px < pos.seenLo.lo) pos.seenLo.lo = px; } // 🔧 v209 이 분에 본 최저가 (📵 꺼진 동안 걸친 1분봉 판정)
        try { this.wallHold?.(pos, px, nowMs); } catch { /* 🧱 v210 벽 (올리기만) */ }
        const wasPartial = pos.partialDone, wasChecked = pos.checked, wasBe = pos.beDone;
        // 🔁 팔기로 했는데 실패·일부만 팔린 포지션: 10초 뒤 같은 이유로 다시 (자동 매도만)
        if (await this.sellAgainGo(pos, px, nowMs)) continue;
        if (pos.split && nowMs >= pos.split.at && !this.closing?.has(pos.id)) await this.splitFill(pos, px);
        const why = checkExit(pos, px, ph, this.cfg);
        if (!why && pos.dca) await this.dcaWatch?.(pos, px, nowMs); // 🐘 v187 나눠 사기 2·3차 (파는 중·손절이면 안 삼)
        if (pos.ssp && !pos.ssp.live) this.sspShadow?.(pos, nowMs); // 🔧 v226.26 고침 6: 그림자 손절선 기록 (채점만)
        if (pos.ssp?.live && pos.ssp.st === 'wait') { if (why && why !== 'trail') this.sspEnd?.(pos, 'exit', nowMs); else this.sspWatch?.(pos, px, nowMs)?.catch?.(() => {}); } // ✂ v226.26 나머지 반 (20분 지나면 끝 · 팔 이유가 있으면 끝 · 기다리지 않음) · 🔧 고침 5: 'trail' 은 손절선만 올림 (팔지 않음) → sspWatch 가 'be' 로 끝내고 말함
        if (!why && await this.staleExit?.(pos, px, nowMs, gapMs)) continue; // 😴 v202 제자리 정리 (팔 이유가 없을 때만 · 🐘·직접 주문 안 함)
        if (!why) { if (!pos.big4 && !this.sellBusy?.has(pos.id)) this.softWatch(pos, px).catch(() => {}); continue; } // 🐘 4시간 계획 보유는 약한 신호 매도 회의 안 함 (그림자로 증명한 계획 그대로)
        await this.exitAct(pos, why, px, { p: wasPartial, c: wasChecked, b: wasBe }); // ⚡ v197 실시간 점검과 같은 길
      }
      // 보유 코인이 빗썸 유의 종목으로 지정되면 바로 정리 (1분마다, AI 비용 없음)
      if (Date.now() - (this.lastWarnCheck || 0) > 60e3) {
        this.lastWarnCheck = Date.now();
        const warned = (await warnRead(this.api)).set; // 🚨 v226.15 못 받으면 30분 안 기억 (유의·투자유의)
        for (const pos of [...this.st.positions]) if (warned.has(pos.market)) {
          this.ui.say('WATCH', `🚨 ${pos.name}이 빗썸 유의 종목으로 지정됐습니다. 바로 팝니다.`);
          if (pos.mode === 'hand') this.askSell(pos, 'warning', this.prices[pos.market] || pos.entry);
          else await this.close(pos, 'warning', this.prices[pos.market] || pos.entry);
        }
      }
    }
    // 💾 실전: 1분마다 결과를 모르는 주문 정리 + 잔고와 앱 기록 비교 (알림만)
    if (this.cfg.mode === 'live' && Date.now() - (this.lastBalCheck || 0) > RECON.checkMs) { this.lastBalCheck = Date.now(); await this.balanceCheck().catch(() => {}); }
    if (this.cfg.mode === 'live' && Date.now() - (this.lastAcct || 0) > ACCT.ms) { this.lastAcct = Date.now(); await this.acctSnap().catch(() => {}); } // 💰 화면의 빗썸 자산
    // 오토 모드 종료 조건
    await this.autoTick();
    // 2) 승인 대기 만료 (Munder Difflin humanAsk: 답도 취소도 없으면 열린 질문)
    const pd = this.st.pending;
    if (pd && openQuestion(pd) && (Date.now() > pd.expiresAt || ph.phase !== 'trade')) {
      this.closeAsk(null, ph.phase !== 'trade' ? '매매 시간이 끝남' : '시간 초과');
      this.ui.say('ACE', `${pd.name} 제안이 승인 시간 안에 처리되지 않아 취소했습니다.`);
    }
    if (this.st.pending?.dip && Date.now() - (this.lastDip || 0) >= 3e3) { this.lastDip = Date.now(); await this.checkDip().catch(e => this.log(`눌림 매수 확인 실패: ${e.message}`)); }
    if (this.st.pending?.confirm && Date.now() - (this.lastConfirm || 0) >= CONFIRM.everySec * 1e3) { this.lastConfirm = Date.now(); await this.checkConfirm().catch(e => this.log(`확인 매수 확인 실패: ${e.message}`)); }
    if (Date.now() - (this.lastShadow || 0) > 5 * 60e3) { this.lastShadow = Date.now(); this.shadowScore().catch(() => {}); }
    // 3) 정기 분석 (브레이커 '주의' 단계면 간격 2배)
    const scalp = isScalp(this.cfg);
    const calm = this.cfg.calmSlow !== false ? calmOf(this.btcHist, this.st.lastMeet) : null;
    if (!!calm !== !!this.calmSaid) { this.calmSaid = !!calm; this.ui.say('SIM', calm ? `💤 시장이 조용해요 (최근 1시간 BTC ${calm.range}% 안). 정기 회의를 ${this.everyMin() * CALM.every}분마다로 늦춥니다. 급등이 보이면 바로 엽니다.` : `🔔 시장이 다시 움직여요. 정기 회의를 ${this.everyMin()}분마다로 돌립니다.`); }
    const every = this.everyMin() * (this.brakeLevel === 'steering' ? 2 : 1) * (calm ? CALM.every : 1);
    const due = Date.now() - this.st.lastCycle >= every * 60e3;
    const free = ph.phase === 'trade' && !this.busy && !this.st.pending && !this.st.kill && !(this.buyN > 0) && !this.waitIn; // 💱 매수(매수호가 대기 20~60초 포함)가 도는 동안은 새 회의·대기 작전 안 함 (보유 수·하루 횟수를 같이 넘지 않게)
    const meetFree = () => ph.phase === 'trade' && !this.busy && !this.st.pending && !this.st.kill && !(this.buyN > 0) && !this.waitIn, mf = () => free && meetFree(); // 🔧 v209 겹친 점검: 회의·대기 작전을 열기 직전에 다시 봄 (앞 점검이 기다리는 사이 다른 회의·매수가 시작됐을 수 있음)
    let imGo = null;
    if (scalp) { try { imGo = await this.imTick?.(ph, free, Date.now(), due); } catch (e) { this.log(`🎯 즉시 회의 확인 실패: ${e.message}`); } } // 🎯 v198 즉시 회의 (신호가 보이면 정기 간격을 기다리지 않음 · AI 0원으로 찾음)
    if (imGo) { this.ui.render(this); return; /* 방금 즉시 회의를 열었음 · 🔧 검사: 이번 점검은 여기까지 (free 가 회의 전 값이라 낡음 · 박스 돌파 등 다른 회의를 바로 열지 않음 · 다음 점검 5초 뒤) */ } else if (free && due) await this.cycle();
    else if (mf() && this.st.waits?.length && Date.now() - (this.lastWaitCheck || 0) > (scalp ? 8e3 : 60e3)) { // ⚡ 스캘핑 작전은 몇 초마다
      this.lastWaitCheck = Date.now();
      await this.checkWaits().catch(e => this.ui.say('GUARD', `눌림 대기 확인 중 문제: ${e.message}`));
    }
    if (ph.phase === 'trade' && !free && this.st.waits?.length && Date.now() - (this.lastWaitTrack || 0) > (scalp ? 8e3 : 60e3)) { this.lastWaitTrack = Date.now(); this.waitTrack?.()?.catch?.(() => {}); } // ⏳🎯 v228.26 회의·결재·매수 중에도 대기 작전 닿음·바닥만 적음 (AI 0원 · 사지 않음 · 지우지 않음)
    // ⚡ 스캘핑: 1분마다 원화 코인 전체 시세 (공개 API, 0원) → 최근 1시간 거래대금 + 박스 돌파 감시
    if (scalp && Date.now() - (this.lastPoll || 0) > 60e3) { this.lastPoll = Date.now(); const pn = await this.pollAll().catch(() => 0); this.surgeWatch(); if (pn > 0) this.kimpPollTick?.(); } // 🎯 새 1분 시세에서 급등 기록 (측정만 · 요청 0) · 🌏 v175 김프: 빗썸 시세를 방금 받았을 때만 바이낸스 한 번
    // 📡 넓힌 감시 호가 조사 (⚡스캘핑 5분마다, 공개 시세 0원 · 기다리지 않음): 호가 좁은 코인을 선행 감시 목록 뒤에 붙임 (⚙ wideWatch)
    if (scalp && free && this.cfg.wideWatch !== false && this.cfg.upGate !== false && (this.cfg.upbit !== false || this.cfg.binance !== false) && Date.now() - (this.lastWide || 0) > WIDE.surveyMin * 60e3) { this.lastWide = Date.now(); this.wideSurvey().catch(() => {}); }
    // 📊 시총·유통량 (6시간에 한 번 · CoinGecko 공용 문: 배경 요청 20초에 하나 · 켠 직후 60초 쉼 · 429면 모두 쉼 · 기다리지 않음 · 기록만 · ⚙ mcap)
    if (this.cfg.mcap !== false && !this.busy) { try { mcapTick({ keep: () => this.mcapKeep() }).catch(() => {}); } catch { /* 예전대로 */ } }
    // 🧩 테마 동반 상승 (⚡스캘핑 · ⚙ themeLane, 기다리지 않음): 테마 목록(CoinGecko 20초에 하나 · 하루 한 번) · 1분 시세에서 신호 기록·채점 (AI 0원)
    if (scalp && this.cfg.themeLane !== 'off' && !this.themeBusy) { try { this.themeTick().catch(() => {}); } catch { /* 예전대로 */ } }
    // 🐘 v186 큰 코인 4시간 길 (⚙ bigLane, 기다리지 않음): 큰 코인 신호 그림자 기록·245분 뒤 채점·증명 (AI 0원 · 🪟 보기만 창은 쉼)
    if (!this.bigBusy) { try { this.bigTick?.()?.catch?.(() => {}); } catch { /* 예전대로 */ } }
    if (!this.yrBusy) { try { this.yrTick?.()?.catch?.(() => {}); } catch { /* 📈 v189 1년 차트 받기 (기다리지 않음 · 읽기만 창·오프라인·⚙ 끔이면 안 함) */ } }
    if (!S.roWatch()) { try { this.allinTick(); } catch { /* 🚀 자동 되돌리기·올리기 (5분마다 · AI 0원) */ } }
    try { this.cgTick?.(); } catch { /* 🎚 v196 확신도 문턱 학습 (10분마다 · 40줄↑ · 20줄 늘 때마다) */ }
    if (!this.busy) { try { this.rbTick?.()?.catch?.(() => {}); } catch { /* 🧪 v207 운 거르기 검사 (6시간·하루 한 번 · 기다리지 않음) */ } }
    if (!this.suBusy && !this.busy) { try { this.suTick?.()?.catch?.(() => {}); } catch { /* 📐 v195 자리 1년 성적 (1분에 한 코인 · 6시간에 한 번 · 회의 중엔 쉼 · 기다리지 않음) */ } } // 🔧 v186 검사: ⚙ 끔이어도 부름 (끔 → 열림·증명 지움 · 기록·채점은 안 함)
    try { this.snTick?.(); if (!this.busy) this.rsTick?.()?.catch?.(() => {}); } catch { /* 🛡🔬 v201 안전망 (1분마다 · 매수 강도만 🛡 신중) · 수빈 밤 연구 (하루 한 번 · 기다리지 않음) */ }
    // 📢 업비트 공지 (1분마다) · 📈 업비트 선행 (⚡스캘핑, 15초마다). 공개 자료, AI 0원
    if (this.cfg.upbit !== false) {
      const now = Date.now();
      if (now - (this.lastNotice || 0) > UPBIT.noticeEverySec * 1e3) { this.lastNotice = now; await this.upbitNotices(now).catch(() => this.upbitEvents(now).catch(() => {})); } // 공지가 막히면 공식 마켓 목록으로
      if (scalp && (free || this.st.positions.length || this.imBusyPoll?.(ph)) && now - (this.lastUp || 0) > (this.imLeadMs?.(UPBIT.everySec * 1e3) ?? UPBIT.everySec * 1e3)) { this.lastUp = now; await this.upbitPoll(now, free).catch(() => {}); this.ubtTick?.(now); } // 🧾 업비트 체결 쏠림: 선행·회의 후보 체결 받기 시작만 (기다리지 않음 · 1분 3번)
      const ev = scalp && free && !this.busy && !this.st.pending ? this.upbitEarly(now) : null;
      if (ev && (ev.kind !== 'upbit' || await this.upbitGate(ev, now)) && mf()) await this.earlyMeet(ev);
    } else if (scalp && free && !this.busy && !this.st.pending && !this.down && !this.block(ph)) { const nw = this.newsEarly(Date.now()) || this.themeEarly?.(Date.now()) || this.bigEarly?.(Date.now()); if (nw && mf()) await this.earlyMeet(nw); } // 📰 업비트를 꺼도 뉴스 신호 · 🧩 테마 · 🐘 큰 코인 회의는 그대로
    // 🌊 시장 폭 (⚡스캘핑, 1분마다): 원화 코인 전체 시세 한 번에 (공개 API, AI 0원)
    if (scalp && this.cfg.breadth !== false && Date.now() - (this.lastBr || 0) > BREADTH.everySec * 1e3) { this.lastBr = Date.now(); await this.breadthPoll().catch(() => {}); }
    // 🌏 바이낸스 선행 (⚡스캘핑, 15초마다). 공개 시세, AI 0원. 회의 전 같은 시완 문턱을 거침
    if (scalp && this.cfg.binance !== false) {
      const now = Date.now();
      if ((free || this.st.positions.length || this.imBusyPoll?.(ph)) && now - (this.lastBn || 0) > (this.imLeadMs?.(BINANCE.everySec * 1e3) ?? BINANCE.everySec * 1e3)) { this.lastBn = now; await this.binancePoll(now, free).catch(e => { if (!e.quiet && !/잠시 쉼/.test(e.message)) this.log(`🌏 바이낸스 시세 못 받음 (${e.waitMs ? waitWord(e.waitMs) + ' 쉬고' : '잠시 뒤'} 다시): ${e.message}`); }); }
      const ev = free && !this.busy && !this.st.pending ? this.binanceEarly(now) : null;
      if (ev && await this.upbitGate(ev, now) && mf()) await this.earlyMeet(ev);
    }
    // ⚡ 빠른 돌파 그림자 (⚡스캘핑 · ⚙ fastLane): 이미 받은 시세로 감지(요청 0) · 후보 하나만 15초에 호가·체결 1번씩 · 기록이 비용을 넘으면 작게 바로 삼
    if (scalp && this.cfg.fastLane !== false) await this.fastTick().catch(() => {});
    if (scalp) { try { await this.clTick?.(ph); } catch { /* 📐 v202 코드 매수 (기다림 짧음 · 실패해도 매매 그대로) */ } }
    try { this.deskTick?.()?.catch?.(() => {}); } catch { /* 🎯 v212 전담 데스크 (기다리지 않음 · ⚙ deskMode) */ }
    try { this.huntTick?.()?.catch?.(() => {}); } catch { /* 🔥 v219 하준 급등 사냥 (기다리지 않음 · ⚙ huntMode) */ }
    try { this.sqzhTick?.(); } catch { /* 🗜 v226.29 유진 히스토그램 (데스크가 받아 둔 5분봉 · 새 봉일 때만 · ⚙ sqzHist) */ }
    try { this.fnTick?.(); this.staleScore?.()?.catch?.(() => {}); } catch { /* 📉😴 v202 기록·채점만 */ }
    if (scalp) await this.v203Tick?.()?.catch?.(() => {}); // 📐🔁🆕 v203 1분봉 차트 · 익절 뒤 재진입 · 신규 상장 (AI 0원)
    if (scalp) { try { this.v206Tick?.()?.catch?.(() => {}); } catch { /* ⏳ v206 한 봉 더 보기 (기다리지 않음 · 지켜보는 코인이 있을 때만) */ } }
    if (scalp && !this.csBusy) { try { this.csTick?.()?.catch?.(() => {}); } catch { /* ⚡ v205 차트 신호 (기다리지 않음 · 새 1분봉이 닫혔을 때만 · ⚙ chartSig) */ } }
    if (scalp) this.surgeBusy(); // 🎯 놓친 급등 진단: 회의 중·결재 대기·회의 간격·매수 막힘 동안 본 선행·돌파 후보를 작게 기록 (요청 0 · 매매 그대로)
    // 🔁 고득점 재회의: 점수가 압도적인데 결과가 애매했던 코인을 몇 분 뒤 새 자료로 한 번 더
    if (mf()) await this.dueReMeet();
    if (scalp && free && !this.busy && !this.st.pending && !due && Date.now() - (this.lastSurgeCheck || 0) > 60e3) {
      this.lastSurgeCheck = Date.now();
      const bo = await this.breakouts().catch(() => null);
      if (bo && mf()) await this.earlyMeet({ kind: 'breakout', focus: [bo], who: 'SIM', text: `⚡ ${bo.name} 1시간 박스 돌파! 박스 위 +${bo.breakout.upPct}%, 거래대금 평소의 ${bo.breakout.volX}배. 정기 분석 전이지만 이 코인부터 바로 회의합니다.` });
    } else if (!scalp && free && !this.busy && !this.st.pending && !due && Date.now() - (this.lastSurgeCheck || 0) > 60e3) {
      this.lastSurgeCheck = Date.now();
      const s = await this.surge().catch(() => null);
      if (s && mf()) { this.st.lastEarly = Date.now(); this.meetWhy = s; this.meetKind = 'surge'; this.ui.say('SIM', `⚡ ${s}! 정기 분석 전이지만 바로 확인합니다.`); this.ui.fx?.('surge'); this.surging = true; try { await this.cycle(); } finally { this.surging = false; } }
    }
    this.ui.render(this);
  }

  // BTC 최근 15분 등락(%) — 1분 시세 기록이 10분 이상 쌓여야 계산 (모르면 null)
  btc15(now = Date.now()) {
    const h = (this.polls || []).filter(p => p.px['KRW-BTC'] > 0 && now - p.at <= (BTC_GUARD.winMin + 0.5) * 60e3);
    if (h.length < 2 || h.at(-1).at - h[0].at < BTC_GUARD.minSpanMin * 60e3) return null;
    return +((h.at(-1).px['KRW-BTC'] / h[0].px['KRW-BTC'] - 1) * 100).toFixed(2);
  }
  // 빗썸 상태: 시세를 3번 연달아 못 받거나, 비트코인 마지막 체결이 5분 넘게 없으면 이상으로 봄
  async health() {
    try {
      const [b] = await this.api.ticker('KRW-BTC');
      this.apiFails = 0;
      let last = +b?.trade_timestamp || 0;
      if (last && last < 1e12) last *= 1000; // 초 단위로 오면 ms로
      const age = Date.now() - last;
      // 12시간 넘게 차이 나면 시각 형식이 다른 것으로 보고 무시 (잘못 판단해서 매수를 막지 않게)
      if (last && age > 5 * 60e3 && age < 12 * 3600e3) return this.setDown(`비트코인 체결이 ${Math.round(age / 60e3)}분째 없음, 점검 중일 수 있음`);
      if (b?.trade_price > 0) this.prices['KRW-BTC'] = +b.trade_price;
      this.setDown(null);
    } catch (e) { this.apiBad(e.message); }
  }
  apiBad(msg) {
    this.apiFails = (this.apiFails || 0) + 1;
    if (this.apiFails >= 3) this.setDown(`시세 응답 실패 ${this.apiFails}번: ${String(msg).slice(0, 60)}`);
  }
  setDown(why) {
    if (why && !this.down) { this.down = { since: Date.now(), why }; this.ui.say('GUARD', `🚧 빗썸 응답이 이상합니다 (${why}). 새로 사지 않고, 보유 코인 감시와 매도는 계속 시도합니다.`); this.ui.alert?.(); }
    else if (why) this.down.why = why;
    else if (this.down) { this.ui.say('GUARD', `빗썸이 정상으로 돌아왔습니다 (${Math.round((Date.now() - this.down.since) / 60e3)}분 만). 다시 일합니다.`); this.down = null; }
  }
  // 화면이 꺼져 있던 동안 손절선·목표가를 지났는지 1분봉으로 확인
  async catchUp(fromMs, gapMs, ts) {
    const min = Math.round(gapMs / 60e3), own = !this.gapRows; // 📵 v200: 바로 부르면(틱 밖) 이 함수가 한 줄을 냄
    if (own) this.gapRows = [];
    this.ui.say('WATCH', `📵 앱이 ${min}분 꺼져 있었어요. 다른 일보다 먼저 보유 ${this.st.positions.length}개를 다시 점검합니다 (조회 가격 · 꺼진 동안 봉 · 실시간 다시 연결).`);
    for (const pos of [...this.st.positions]) {
      let cs, gt, go;
      const unit = min <= 190 ? 1 : min <= 2900 ? 15 : 240; // 오래 꺼져 있었으면 더 긴 봉으로
      try { cs = await this.api.candles(pos.market, unit, Math.min(200, Math.ceil(min / unit) + 3)); } catch { this.gapRow?.(pos, '봉 못 받음 → 지금 값으로 점검'); continue; }
      const seen = cs.filter(k => Date.parse(k.candle_date_time_kst + '+09:00') >= fromMs - unit * 60e3);
      if (!seen.length) { this.gapRow?.(pos, '봉 없음 → 지금 값으로 점검'); continue; }
      const hi = Math.max(...seen.map(k => +k.high_price));
      const tpx = +(ts.find(t => t.market === pos.market)?.trade_price), px = tpx || this.prices[pos.market] || pos.entry;
      const lo = Math.min(this.gapStopLo ? await this.gapStopLo(pos, seen, fromMs, unit) : Math.min(...seen.map(k => +k.low_price)), tpx > 0 ? tpx : Infinity); // 🔧 v209 꺼진 뒤·산 뒤 봉만 + 방금 조회한 값 (꺼지기 전·사기 전·손절선 올리기 전 꼬리로 팔지 않게 · 옛 값으로는 안 팖)
      const stopWhy = pos.partialDone || pos.checked || pos.locked ? 'trailstop' : 'stop'; // 🔧 v209 5초 점검(exitAct)과 같은 이름
      const fmt = n => Math.round(n).toLocaleString();
      const fdOn = fdActive(pos, this.cfg) && lo <= pos.stop; // 🪤 v196 📐 자리 보유: 꺼진 동안 꼬리만 빠졌으면 안 팖 (비상 손절선 · 5분 단위 마감 · 지금 값이 손절선 아래면 팖)
      let c5 = null; if (fdOn && lo > pos.fd.hard && px > pos.stop) { try { c5 = await this.api.candles(pos.market, 5, Math.min(200, Math.ceil(min / 5) + 3)); } catch { c5 = null; } } // 📵 v200 5분봉(조회)으로 꺼진 동안 '마감' 확인
      const cb = fdOn ? gapCloseBelow(pos, c5, fromMs, Date.now()) : null; // null = 5분봉 없음 → 예전 1분봉 방식
      const fdBroke = fdOn && (lo <= pos.fd.hard || px <= pos.stop || cb === true || cb == null && cs.some(k => { const m0 = Math.round(Date.parse(k.candle_date_time_kst + '+09:00') / 60e3); return Date.parse(k.candle_date_time_kst + '+09:00') >= fromMs - unit * 60e3 && (unit >= 5 || (m0 + unit) % 5 === 0) && +k.trade_price <= pos.stop; }));
      if (fdOn && !fdBroke) { pos.fd.wk = (pos.fd.wk || 0) + 1; pos.fd.b = Math.floor(Date.now() / 300e3); pos.fd.lp = px; pos.fd.dip = 0; this.save(); /* 🔧 v196 검사: 들고 간다고 했으니 깨기 전 봉 기록은 지움 (바로 'close' 로 팔지 않게 · 꼬리 두 번 안 셈) */ this.ui.say('WATCH', `🪤 꺼진 동안 ${pos.name}이 손절선 아래로 꼬리만 빠졌어요 (최저 ${fmt(lo)}원 · 5분봉은 위에서 마감 · 비상 손절선 ${fmt(pos.fd.hard)}원 안 닿음). 들고 갑니다.`); this.gapRow?.(pos, 'hold'); }
      else if (lo <= pos.stop) {
        this.gapRow?.(pos, fdOn && lo <= pos.fd.hard ? '비상 손절' : fdOn ? '5분봉 마감 손절' : stopWhy);
        if (fdOn) pos.fd.p = lo <= pos.fd.hard ? 'hard' : 'close';
        if (pos.dca) this.dcaEnd?.(pos, 'gap'); // 🐘 v187 꺼진 동안 손절선 아래 → 나눠 사기 그만 (지난 자리로 안 삼)
        if (isSqzhPos(pos)) this.ui.say('DESK', `${SQH_KO}: 꺼진 동안 ${pos.name}${tSuf(pos)}이 손절선(${fmt(pos.stop)}원) 아래로 내려갔었습니다 (최저 ${fmt(lo)}원). 규칙대로 지금 정리합니다.`); // 🗜 v226.29 고침 2: 유진(DESK)이
        else this.ui.say('WATCH', `🚨 꺼진 동안 ${pos.name}${tSuf(pos)}이 손절선(${fmt(pos.stop)}원) 아래로 내려갔었습니다 (최저 ${fmt(lo)}원). 계획이 깨졌으니 규칙대로 지금 정리합니다.`);
        if (pos.mode === 'hand') this.askSell(pos, stopWhy, px);
        else await this.close(pos, stopWhy, px);
      } else if (isSqzhPos(pos)) { // 🗜 v226.29 히스토그램 보유: 목표·본전·추적 없음 (막대·120분은 sqzhist 가 다음 봉에)
        this.gapRow?.(pos, '그대로');
      } else if ((pos.tp3 || pos.grid) && (go = gapOwn(pos, gapBars(seen, fromMs, pos.openedAt), px, roundTripPct(this.cfg))).why) { // 📈📦 v200·v204 합침: 자기 계획 보유는 그 계획으로 되짚음
        this.save(); this.gapRow?.(pos, go.why);
        this.ui.say('WATCH', go.why === 'target' ? `${pos.grid ? '📦' : '📈'} 꺼진 동안 ${pos.name}이 계획의 ${pos.grid ? '위쪽 선' : '목표'}(${fmt(pos.grid ? pos.grid.sell : pos.entry * (1 + pos.tp3.t2 / 100))}원)을 찍었습니다 (최고 ${fmt(go.hi)}원, 지금 ${fmt(px)}원). 계획대로 지금 정리합니다.` : `🚨 꺼진 동안 ${pos.name}이 최고 ${fmt(go.hi)}원까지 가서 📈 분할 익절 계획의 손절선이 ${fmt(pos.stop)}원으로 올라갔는데, 그 뒤 그 선 아래로 내려왔습니다. 규칙대로 지금 정리합니다.`);
        if (pos.mode === 'hand') this.askSell(pos, go.why, px); else await this.close(pos, go.why, px);
      } else if (pos.tp3 || pos.grid) { // 📈📦 선만 올림 · 단계·시간은 5초 점검 규칙(checkExit → ownExit)이 지금 값으로
        if (go?.kind) this.save(); this.gapRow?.(pos, go?.kind === 'trail' ? 'trail' : go?.kind === 'be' ? 'be' : '그대로');
      } else if (pos.big4 && hi >= pos.target) { // 🔧 v186 검사: 🐘 4시간 계획은 목표가를 찍었으면 계획대로 정리 (그림자 되짚기와 같게)
        this.ui.say('WATCH', `🐘 꺼진 동안 ${pos.name}이 4시간 계획 목표가(${fmt(pos.target)}원)를 찍었습니다 (최고 ${fmt(hi)}원, 지금 ${fmt(px)}원). 계획대로 지금 정리합니다.`);
        this.gapRow?.(pos, 'target');
        if (pos.mode === 'hand') this.askSell(pos, 'target', px); else await this.close(pos, 'target', px);
      } else if (isDeskPos(pos) && hi >= pos.target) { // 🎯 v222 데스크: 꺼진 동안 목표가를 찍었으면 계획대로 정리 (그림자와 같게)
        this.ui.say('WATCH', `🎯 꺼진 동안 ${pos.name}이 데스크 목표가(${fmt(pos.target)}원)를 찍었습니다 (최고 ${fmt(hi)}원, 지금 ${fmt(px)}원). 계획대로 지금 정리합니다.`);
        this.gapRow?.(pos, 'target');
        await this.close(pos, 'target', px);
      } else if (!(!pos.scalp && hi >= pos.target && !pos.partialDone) && (gt = gapTrail(pos, gapBars(seen, fromMs, pos.openedAt), px, this.cfg)).why) { // 스윙이 목표가를 먼저 찍었으면 아래 목표가 길로 // 📵 v200 추적·본전: 꺼진 동안 최고가로 선을 먼저 올림 → 그 뒤 최저가·지금 값이 선 아래면 바로
        this.save(); this.gapRow?.(pos, gt.why);
        this.ui.say('WATCH', `🚨 꺼진 동안 ${pos.name}이 최고 ${fmt(gt.hi)}원까지 가서 ${gt.kind === 'trail' ? '추적 손절선' : '본전 손절선'}이 ${fmt(pos.stop)}원으로 올라갔는데, 그 뒤 그 선 아래로 내려왔습니다. 규칙대로 지금 정리합니다.`);
        if (pos.mode === 'hand') this.askSell(pos, gt.why, px); else await this.close(pos, gt.why, px);
      } else if (pos.big4) { // 🐘 +be% 를 넘었었으면 손절선을 계획의 본전(+bt%)으로
        const b = pos.big4, be = pos.entry * (1 + (Number.isFinite(+b.bt) ? +b.bt : roundTripPct(this.cfg)) / 100);
        if (hi >= pos.entry * (1 + (Number.isFinite(+b.be) ? +b.be : 0.6) / 100) && pos.stop < be && px > be) { pos.stop = be; pos.beDone = true; this.save(); this.ui.say('WATCH', `🐘 꺼진 동안 ${pos.name}이 +${b.be ?? 0.6}%를 넘었었어요 (최고 ${fmt(hi)}원). 손절선을 본전(비용 포함)으로 올립니다 (4시간 계획).`); }
        this.gapRow?.(pos, pos.beDone ? 'be' : '그대로');
      } else if (hi >= pos.target && !pos.partialDone) {
        const { be } = beLine(pos, this.cfg); // 🛟 BE+ 포지션이면 그 선
        const up = px > be * 1.002 && pos.stop < be;
        if (up) { pos.stop = be; if (pos.scalp && !pos.checked) pos.beDone = true; }
        const raise = up || gt?.kind === 'be'; // 🐞 v226.14 되짚기(gapTrail)가 이미 본전으로 올렸어도 올렸다고 말하고 저장
        if (up || gt?.kind) this.save();
        this.ui.say('WATCH', `꺼진 동안 ${pos.name}이 목표가(${fmt(pos.target)}원)를 찍고 내려왔습니다 (최고 ${fmt(hi)}원, 지금 ${fmt(px)}원).${raise ? ' 번 돈을 지키려고 손절선을 본전으로 올렸습니다.' : ''}`);
        if (!pos.scalp && !pos.big4 && this.st.positions.includes(pos) && !this.closing?.has(pos.id)) { const w = this.cfg.partialTakePct > 0 && this.cfg.partialTakePct < 100 ? 'partial' : 'target'; this.gapRow?.(pos, w); await this.exitAct(pos, w, px, { p: pos.partialDone, c: pos.checked, b: pos.beDone }); } // 📵 v200 스윙 보유: 꺼진 동안 목표가를 먼저 찍었으면 계획대로 지금 (익절·절반 익절)
        else this.gapRow?.(pos, raise ? 'be' : '목표가 찍고 내려옴');
      } else if (gt?.kind) this.gapRow?.(pos, gt.kind); // 📵 v200 선만 올림 (지금 값은 선 위)
      else this.gapRow?.(pos, '그대로');
    }
    if (own) { const rows = this.gapRows; this.gapRows = null; const line = gapLine(min, rows); this.ui.say('WATCH', line); this.log?.(line); }
  }
  // 🔧 v222 주문 직전 (broker.buy: 호가 관문·매수호가 대기 뒤 · 보내기 바로 앞): 기다리는 사이 바뀔 수 있는 것만 다시 → '' | 안 사는 이유
  //  새 매수 멈춤 · 서킷 브레이커 · 빗썸 이상 · 하루 손실 한도 · 오토 모드 한도 (plan.autoN: 이 매수를 아직 안 셌으면 1 · 코드 길은 이미 셈)
  //  더 막기만 함 (풀어 주는 것 없음) · 직접 주문 모드는 주문을 안 보냄
  orderNo(m, plan = {}) {
    if (this.cfg.mode === 'hand') return '';
    if (this.st.kill) return '새 매수 멈춤';
    if (this.brakeLevel === 'constrained' || this.brakeLevel === 'stopped') return `서킷 브레이커 ${BREAKER_WORD[this.brakeLevel]} 단계`;
    if (this.down) return `빗썸 응답 이상 (${this.down.why})`;
    if (this.st.day?.blocked) return this.st.day.blocked;
    const base = this.st.day?.startEquity || this.equity();
    if ((this.st.day?.realized || 0) + this.dayUnreal() <= -base * this.cfg.dailyLossPct / 100) return `오늘 손실 한도 -${this.cfg.dailyLossPct}% 도달`;
    if (plan.ssp) { const sp = this.st.positions?.find(p => p.id === plan.posId); const w = sspOrderNo(plan.ssp, this.pxFresh(m, 15e3), sp?.stop); if (w) return w; } // ✂ v226.26 고침 6: 나머지 반 · 기다린 사이 20분·값 띠·손절선 다시
    const au = this.st.auto;
    if (au?.on && au.maxBuys && (au.bought || 0) + (plan.autoN > 0 ? 1 : 0) > au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    return '';
  }
  // 🔧 v222 결과를 모르는 매수(앱이 다시 확인할 기록) 중 아직 보유가 안 된 것 → 보유처럼 셈 (동시 보유 수 · 길마다 보유 수)
  pendBids() {
    try {
      const ps = this.st.positions || [];
      return (this.broker?.leftover?.(this.st) || []).filter(x => x?.side === 'bid' && x.market && !ps.some(p => p.id === x.posId || p.market === x.market))
        .map(x => ({ id: `it:${x.id}`, market: x.market, via: x.via || 'recon', ...(x.x?.dk ? { dk: x.x.dk } : {}), intent: 1, mode: this.cfg.mode }));
    } catch { return []; }
  }
  openAll() { const p = this.pendBids(); return p.length ? [...(this.st.positions || []), ...p] : this.st.positions || []; }
  // skipPos: 선발대에 나머지를 채울 때 그 선발대는 '이미 보유'·'동시 보유 수'·'오늘 매수 횟수'에서 뺌
  block(ph, market, skipPos = null, sameTrade = true, noHour = false) { // noHour: 그림자·후보 고르기 (🕒 시간대 쉼은 실제 주문 길에서만 · 쉬는 시간에도 다른 방식 기록이 쌓이게)
    this.macroHit = null; // 📅 v175: 이번 block 에서 다시 정함 (앞 검사에서 먼저 막히면 지난 값이 남지 않게)
    this.protHit = null; // 🛡 막은 게 보호 장치면 { rule, why } (정기 분석이 건너뛴 이유 기록용)
    if (['constrained', 'stopped'].includes(this.brakeLevel)) return `서킷 브레이커 ${BREAKER_WORD[this.brakeLevel]} 단계`;
    if (this.down) return `빗썸 응답 이상 (${this.down.why})`;
    if (S.storeIssue.stateFail) return '💾 폰 저장 공간이 꽉 차 보유 기록을 저장 못 함 (새로 안 삼)';
    if (S.roWatch()) return '🪟 다른 창에서 매매 중 (이 창은 보기만)'; // 🔧 v183
    { const bad = S.badKeys(); if (bad.length) return `💾 폰에 저장된 기록이 깨져 읽히지 않음: ${bad.map(k => S.GUARD_LABEL[k] || k).join('·')} (새로 안 삼 · ${S.badEffect(bad)})`; } // 🛡 v170 저장 보호 (보유·설정이 깨지면 손절도 못 할 수 있어 그대로 알림)
    { const mw = this.macroBlock?.(); if (mw) return mw; } // 📅 v175 큰 경제 일정 전후 새 매수 쉼 (보유·손절·매도는 block 을 안 거침)
    if (market && this.fastIn === market) return '⚡ 빠른 돌파로 사는 중인 코인';
    if (market && this.codeIn === market) return '📢📦 코드 매수로 사는 중인 코인'; // v204
    if (market && this.csIn === market) return '⚡ 차트 신호로 사는 중인 코인'; // 🔧 v205 검사
    if (market && this.st.reMeet?.market === market) return '🔁 재회의 기다리는 중 (재회의 결론 전엔 이 코인 안 삼)';
    if (market && this.st.upBlock?.[market] > Date.now()) return '업비트 유의·거래지원 종료 공지 (24시간 새로 안 삼)';
    if (market) { const wb = warnBlock(market); if (wb) return wb; } // 🚨 v226.15 빗썸 유의·투자유의 (모든 매수 길) · 목록을 못 읽은 지 오래면 새로 안 삼
    if (market && !noHour) { const hp = this.hourPaused?.(); if (hp) return hp; } // 🕒 v173 증명된 나쁜 시간대: 새 매수만 쉼 (코인이 정해진 매수 길만 · 회의는 열려 기록이 쌓임)
    const bo = isScalp(this.cfg) && this.cfg.breadth !== false ? breadthOf(this.brHist) : null, br = breadthBlock(bo);
    if (br && !this.brdLet(bo, market)) return br; // 🚀⑧ 20~30% 구간: 증명 전엔 막고 유령만 · 증명 뒤엔 ×0.5 · 하루 10번
    const bd = isScalp(this.cfg) && this.cfg.btcGuard !== false ? this.btc15() : null;
    if (bd != null && bd <= BTC_GUARD.dropPct) return `BTC가 15분 사이 ${bd.toFixed(2)}% 급락 중 (회복할 때까지 새로 안 삼)`;
    const pend = this.pendBids?.() || [], st0 = pend.length ? { ...this.st, positions: [...this.st.positions, ...pend] } : this.st; // 🔧 v222 결과를 모르는 매수도 보유로 셈
    const st = skipPos ? { ...st0, positions: st0.positions.filter(p => p !== skipPos && !this.lotSib?.(p, skipPos)), day: { ...this.st.day, trades: this.st.day.trades - (sameTrade ? 1 : 0) } } : st0; // 🤝 v228.32 같은 코인 다른 몫도 뺌 (그 몫이 제 계획대로 ✂·🐘 더 사도 '이미 보유'로 안 막힘 · 같은 코인 한 자리)
    const eb = entryBlock({ ph, st, cfg: this.cfg, equity: this.equity(), unrealized: this.dayUnreal(), market });
    if (eb || ph.phase !== 'trade') return eb;
    this.protHit = this.protNow(market).find(h => !h.off) || null; // 지금 모드 거래만 · 👻 성적으로 풀린 규칙은 안 막음
    return this.protHit?.why || '';
  }
  // 🛡 보호 장치: 지금 걸리는 규칙 [{ rule, why, off }] (off: 막았던 순간 샀다면이 비용 빼고 플러스라 자동으로 풀림 → 막지 않고 유령만)
  protNow(market = '') {
    if (this.cfg.protect === false) return [];
    const off = this.protOff();
    return protectHits(J.trades(), this.cfg, market).map(h => ({ ...h, off: !!off[h.rule] }));
  }
  protOff() {
    const { off, changed } = J.protState(this.cfg);
    for (const c of changed) this.ui.say('GUARD', c.off ? `🛡 ${J.PROT_LABEL[c.rule]}: 막았던 순간 샀다면 최근 ${c.n}건 평균 +${c.avg}% (비용 뺌)라 이 규칙을 자동으로 풉니다. 풀린 동안에도 계속 채점해서 마이너스가 되면 다시 켭니다.` : `🛡 ${J.PROT_LABEL[c.rule]}: 풀어 둔 동안 '막았을' 순간 최근 ${c.n}건 평균 ${c.avg}%로 마이너스가 되어 다시 켭니다.`);
    return off;
  }
  // 🚀⑧ 시장 폭 20~30%: 증명 전엔 막고 그 코인 '샀다면' 유령(brdGhost · 같은 코인 30분에 한 번) · 증명돼 기준 20% 면 통과 (하루 10번 · 크기는 brdKrw 가 ×0.5)
  brdLet(bo, market = '', now = Date.now()) {
    if (!bo || !(bo.pct >= AL.AI.brd.lo && bo.pct < AL.AI.brd.hi) || this.cfg.brdBand === false) return false;
    let v = {}; try { v = AL.aiLoad(); } catch { v = {}; }
    if (AL.inBand(bo.pct, this.cfg, v)) return AL.brdDayN(v, now) < AL.AI.brd.day;
    if (market && this.brdOrd && this.cfg.mode !== 'hand') { const px = +this.prices?.[market]; if (px > 0) { try { addGhost({ kind: 'brd', type: 'brd', market, price: px, stopPct: AL.AI.brd.stopPct, targetPct: AL.AI.brd.targetPct, mode: this.cfg.mode, brd: bo.pct }, now, 'brdGhost'); } catch { /* 기록만 */ } } }
    return false;
  }
  // 🔧 v228.31 검사: 실제 매수 시도(회의 결과·결재·대기 도착·코드 길 신호)의 block 만 유령을 남김 (불빛·줄 고르기·회의 건너뛰기 확인은 안 남김)
  blockOrd(...a) { const o = this.brdOrd; this.brdOrd = true; try { return this.block(...a); } finally { this.brdOrd = o; } }
  // 🚀⑧ 주문 금액 (broker.buy 앞): 지금 시장 폭이 20~30% 구간이고 기준이 20% 로 내려가 있으면 ×0.5 (빗썸 최소 5천 원) · 이미 가진 코인 더 사기(posId)는 그대로
  brdKrw(m, krw, plan = {}) {
    try {
      if (!isScalp(this.cfg) || this.cfg.breadth === false || !(krw > 0)) return krw;
      const held = plan?.posId ? (this.st?.positions || []).find(p => p.id === plan.posId && p.market === m) : null; // 🔧 v228.31 검사: 회의 새 매수도 posId(결재 줄 id)를 실어 옴 → 이미 가진 보유일 때만 '더 사기'
      if (held) { // ✂ 나눠 사기 나머지 · ➕ 더 사기: 첫 매수가 20~30% 구간(×0.5)이었으면 더 사는 것도 ×0.5 (하루 횟수는 첫 매수로만 셈)
        if (this.cfg.brdBand === false || !AL.brdOf(held)) return krw;
        const k = Math.max(5000, Math.floor(krw * AL.AI.brd.k)); this.ui?.say?.('GUARD', `🌊 ${held.name || m}: 시장 폭 20~30% 구간에서 산 보유라 더 사기도 ×${AL.AI.brd.k} (${k.toLocaleString()}원)`); return k;
      }
      const bo = breadthOf(this.brHist); if (!bo || !breadthBlock(bo) || !AL.inBand(bo.pct, this.cfg)) return krw;
      AL.brdBuy(m);
      const k = Math.max(5000, Math.floor(krw * AL.AI.brd.k));
      this.ui?.say?.('GUARD', `🌊 시장 폭 ${bo.pct}% (20~30% 구간) → 크기 ×${AL.AI.brd.k} (${k.toLocaleString()}원)`);
      return k;
    } catch { return krw; }
  }
  // 🚀 자동 되돌리기·올리기 (5분마다 · 코드 · AI 0원): 쉼 맛보기 · 눌림 그림자 · 시장 폭 · 유진 기대 관문 (말은 채팅 · 기록은 📋 장치 현황판)
  allinTick(now = Date.now()) {
    if (now - (this.alAt || 0) < 5 * 60e3 || this.cfg.mode === 'hand') return [];
    this.alAt = now;
    const says = []; let tr = []; try { tr = J.trades().filter(t => t.mode === this.cfg.mode); } catch { tr = []; }
    try { says.push(...AL.probeTick(tr, now)); } catch { /* 다음 */ }
    try { const r = AL.dipTick(this.cfg, waitLog(), tr, now, AL.aiLoad(), waitClusters); if (r.say) says.push(r.say); } catch { /* 다음 */ }
    try { const r = AL.brdTick(this.cfg, S.load('brdGhost', []), tr, now); if (r.say) says.push(r.say); } catch { /* 다음 */ }
    try { const r = AL.deskNetK(this.cfg, tr, now); if (r.say) says.push(r.say); } catch { /* 다음 */ }
    for (const t of says) this.ui.say('GUARD', t);
    return says;
  }
  // 🛡 풀린 규칙 포함 규칙마다 15분에 한 번만 시세 1등 유령 (같은 코인·같은 규칙 유령은 addGhost 가 30분에 한 번)
  protDue(rule, now = Date.now()) { const m = (this.protAt ||= {}); if (now - (m[rule] || 0) < J.PROT.everyMin * 60e3) return false; m[rule] = now; return true; }
  // 🛡 연속 손실·며칠 낙폭 유령으로 살 코인: 회의라면 올라갔을 1등 (보유·공지·안 풀린 코인 규칙 빼고)
  protTop(picks) {
    const done = protectTrades(J.trades(), this.cfg), off = this.protOff(), ub = this.st.upBlock || {}, now = Date.now();
    return (picks || []).find(p => !this.st.positions.some(x => x.market === p.market) && !(ub[p.market] > now) && !coinHits(done, p.market, now).some(h => !off[h.rule])) || null;
  }
  // 🛡 연속 손실·며칠 낙폭이 정기 분석을 막음: 기록하고, 규칙마다 15분에 한 번 시세만 훑어(AI 0원) 1등 후보를 샀다면을 👻 유령으로
  async protSkip(ph, hit) {
    J.addOutcome('protect'); J.protCount(hit.rule, this.cfg.mode);
    if (this.cfg.mode === 'hand' || this.busy) return [];
    const due = this.protNow().filter(h => this.protDue(h.rule)); // 같이 걸린 시장 전체 규칙(풀린 것 포함)도 각자 유령
    if (!due.length) return [];
    this.busy = true;
    try {
      const scanCfg = this.autoOn && this.st.auto.coins?.length ? { ...this.cfg, favorites: this.st.auto.coins, coinMode: 'only' } : this.cfg;
      const snap = await snapshot(this.api, scanCfg, () => {}, { minutesLeft: ph.minutesLeft, ...(isScalp(this.cfg) ? { hourValue: this.hourValues(), focus: [] } : {}) });
      const top = this.protTop(snap.picks), g = top ? this.ghostOf(top) : null;
      return due.map(h => J.protGhost(g, h.rule, h.off)).filter(Boolean);
    } catch { return []; } finally { this.busy = false; }
  }
  // 결재 카드 닫기: answer 가 있으면 답, 없으면 dismiss
  closeAsk(answer, note = '') {
    const card = this.st.pending; if (!card) return null;
    const q = openQuestion(card);
    if (q) { if (answer) { q.a = answer; q.answeredAt = new Date().toISOString(); } else { q.dismissedAt = new Date().toISOString(); q.note = note; } }
    card.status = 'done';
    S.append('asks', { at: q?.askedAt, market: card.market, name: card.name, krw: card.krw, conf: card.conf, q: q?.q, a: q?.a || null, dismissed: q?.dismissedAt ? note : null });
    if (card.meet) J.addOutcome(answer ? (card.probe ? 'probe' : 'buy') : card.confirm ? 'confirm' : card.dip?.chase ? (card.dip.ip ? 'insp' : 'chasewait') : 'autdip', card.meet); // 눌림·확인 대기였던 회의 결과 (한 번만) · 🔍 다인 🪝 대기는 'insp'
    this.st.pending = null; this.save();
    return card;
  }

  // 🔧 v198 검사: 즉시 회의에서 신호 코인이 아닌 후보를 사면 보통 회의('meet')로 기록 (🧭 즉시 회의 성적에 안 섞임)
  viaFor(m) { const v = this.via || 'meet'; return v === 'instant' && !(this.focus || []).some(f => f?.market === m) ? 'meet' : v; }

  async cycle(manual = false) {
    if (this.busy) return;
    if (!manual && (this.waitIn || this.st.pending || this.buyN > 0)) return; // 🔧 v209 겹친 점검: 앞 점검의 대기 작전 확인·결재·매수가 도는 중이면 새 회의 안 엶 (free 가 기다리기 전 값일 수 있음)
    const why = manual ? '대표님이 지금 분석을 누름' : this.surging && this.meetWhy ? this.meetWhy : `정기 분석 (${this.everyMin()}분마다)`;
    this.via = manual ? 'manual' : this.surging && this.meetKind ? this.meetKind : 'meet'; // 🧭 이번 회의에서 사면 이 유형으로 기록
    this.viaW = !manual && this.surging && this.meetW ? 1 : 0; this.meetW = 0; // 📡 넓힌 감시 신호로 연 회의 → 산 거래에 w:1
    this.meetWhy = ''; this.meetKind = '';
    const ph = this.ph();
    const au = this.st.auto;
    // 반납 정리까지 남은 보유 시간이 너무 짧으면 수수료를 넘길 수 없어 회의(AI 비용)를 열지 않음
    const holdLeft = ph.minutesLeft - this.cfg.schedule.flattenMin, minHold = isScalp(this.cfg) ? SCALP.minHoldMin : MIN_HOLD_MIN;
    const block = this.block(ph) || (au?.on && au.maxBuys && au.bought >= au.maxBuys ? `오토 모드 매수 ${au.maxBuys}번을 다 씀` : '')
      || (ph.phase === 'trade' && holdLeft < minHold ? `반납 정리까지 ${holdLeft}분뿐이라 들고 갈 시간이 부족 (최소 ${minHold}분)` : '')
      || aiMeetOut(this.st.day, this.cfg); // 🔧 v199 AI 예산은 AI 회의만 막음
    if (block) {
      const hit = this.protHit && block === this.protHit.why ? this.protHit : null; // 🛡 연속 손실·며칠 낙폭이 막음
      if (manual) this.ui.say('GUARD', `지금은 분석하지 않습니다: ${block}`);
      this.st.lastCycle = Date.now(); this.save();
      if (hit) await this.protSkip(ph, hit);
      if (!hit && this.macroHit && ph.phase === 'trade') await this.macroSkip?.(ph); // 📅 쉬는 동안 '샀다면' 유령 (15분에 한 번 · AI 0원)
      try { this.bsTick?.(null, ph); } catch { /* 🌵 v196 막힌 동안은 가뭄으로 안 셈 */ }
      return;
    }
    if (!this.llm.ready) { this.ui.say('ACE', '설정에서 Claude 키를 넣어 주세요.'); return; }
    if (this.creditWait() && !manual) { this.st.lastCycle = Date.now(); this.save(); return; }
    this.busy = true; this.st.lastCycle = Date.now(); this.save();
    let bsSnap = null, bsC = false; // 🌵 v196 가뭄: 보호 장치·업비트 공지·💸 현금 점검 뒤 남은 후보로 셈 (회의 끝에 한 번)
    this.ui.stage('시장 스캔', 0);
    try {
      this.ui.busy('SIM', true);
      const scanCfg = this.autoOn && this.st.auto.coins.length ? { ...this.cfg, favorites: this.st.auto.coins, coinMode: 'only' } : this.cfg;
      const scalpNow = isScalp(this.cfg);
      const snap = await snapshot(this.api, scanCfg, m => this.log(m), { minutesLeft: ph.minutesLeft, ...(scalpNow ? { hourValue: this.hourValues(), focus: this.focus || [], wide: this.v175Wide?.() || null } : {}) });
      this.names = snap.names; try { setVetoNames(snap.names); } catch { /* 🔧 v226.16 큰 악재 긴 이름 우선 */ }
      this.fnScan?.(snap); // 📉 v202 깔때기: 훑기 후보 수
      try { this.yrSeen?.(snap.picks); } catch { /* 📈 v189 1년 비슷한 장면 계산할 후보 (기다리지 않음) */ }
      try { this.suSeen?.(snap.suList); } catch { /* 📐 v195 자리 보인 코인 → 1년 차트 받기 */ }
      if (snap.su) { try { const xs = (snap.picks || []).filter(p => p.su?.id); this.ui.say('SIM', xs.length ? `📐 차트 자리 후보: ${xs.slice(0, 4).map(p => `${p.name} ${SU_KO[p.su.id]}${Number.isFinite(p.su.ev) ? ` 기대 ${p.su.ev > 0 ? '+' : ''}${p.su.ev}%` : ''}`).join(' · ')}` : '📐 지금은 뚜렷한 단타 자리가 없어요 (고른 코인·합의만 회의)'); } catch { /* 표시만 */ } } // 🔧 v195 검사: 3D 사무실 말풍선·콘솔
      if (this.via === 'big') for (const p of snap.picks || []) if ((this.focus || []).some(f => f?.big && f.market === p.market)) p.bigNote = BIG_NOTE; // 🐘 v186 회의 직원이 보는 한 줄 (4시간 보유로 판단)
      this.ui.busy('SIM', false);
      // 🛡 보호 장치: 최근 손실 난 코인은 회의 후보에서 미리 뺌 (AI 비용 아낌, 지금 모드 거래만)
      //  걸린 코인은 👻 유령으로 '샀다면'을 채점 · 유령 성적으로 풀린 규칙은 빼지 않고 유령만 (다시 켤지 계속 봄)
      if (this.cfg.protect !== false) {
        const done = protectTrades(J.trades(), this.cfg), off = this.protOff(), cut = [];
        for (const p of snap.picks) {
          const hs = coinHits(done, p.market); if (!hs.length) continue;
          const g = this.ghostOf(p); for (const h of hs) J.protGhost(g, h.rule, !!off[h.rule]);
          const h = hs.find(x => !off[x.rule]);
          if (h) { cut.push(p); J.protCount(h.rule, this.cfg.mode); this.log(h.why); }
        }
        if (cut.length) snap.picks = snap.picks.filter(p => !cut.includes(p));
        // 풀린 연속 손실·며칠 낙폭이 '막았을' 회의: 1등 후보를 샀다면도 같은 방식으로 (15분에 한 번)
        if (ph.phase === 'trade' && this.cfg.mode !== 'hand') for (const h of this.protNow().filter(x => x.off)) if (this.protDue(h.rule)) { const top = this.protTop(snap.picks); if (top) J.protGhost(this.ghostOf(top), h.rule, true); }
      }
      const ub = this.st.upBlock || {};
      snap.picks = snap.picks.filter(p => !(ub[p.market] > Date.now())); // 업비트 유의·종료 공지 코인은 회의에서 뺌
      bsSnap = snap; bsC = snap.picks.length > 0; // 🌵 v196 🔧 검사: 빼고 남은 후보
      if (this.via === 'instant' && !(this.focus || []).some(f => snap.picks.some(p => p.market === f.market))) { // 🔧 v198 검사: 신호 코인이 후보 조건(호가·거래대금·오토 모드 고른 코인)에 못 들면 회의 안 엶 (가뭄으로도 안 셈)
        bsSnap = null; this.ui.say('SIM', `🎯 ${(this.focus || []).map(f => f.name).join(', ')}: 회의 후보 조건에 못 들어 즉시 회의를 접어요 (AI 0원).`); return;
      }
      if (this.via === 'instant') snap.picks = imFront(snap.picks, this.focus); // 🎯 v198 즉시 회의: 신호 코인을 맨 앞으로
      try { this.imMark?.(snap.picks.map(p => p.market)); } catch { /* 🔧 v198 검사: 이 회의가 본 후보는 즉시 회의 같은 코인 20분 지킴에 */ }
      this.v175Picks?.(snap); // 🌏 v175 김프 숫자 · (증명 + ⚙ 자동이면) 급등 벌점·바이낸스 먼저 가점
      if (this.cfg.upbit !== false) for (const p of snap.picks) { const u = this.upbitInfo(p.market); if (u) p.upbit = u; }
      if (this.cfg.upbit !== false) this.ubtPick?.(snap.picks); // 🧾 업비트 체결 쏠림: 받아 둔 값은 바로 · 없으면 받기 시작만 (도착하면 후보에 붙음 · 회의는 안 기다림)
      if (this.cfg.binance !== false) for (const p of snap.picks) { const b = this.binanceInfo(p.market); if (b) p.binance = b; }
      // 🔁 재회의는 그 코인 하나만, 시완 보고(전단계) 없이 바로 회의실로
      const remeet = this.via === 'remeet';
      if (remeet) {
        const fm = new Set((this.focus || []).map(f => f.market));
        snap.picks = snap.picks.filter(p => fm.has(p.market));
        if (!snap.picks.length) { this.ui.say('ZEN', '🔁 재회의할 코인 자료를 지금 못 받아서(보호 장치·공지·시세 문제) 재회의는 접습니다.'); this.reMeetPrior = null; return; }
      }
      const sr = remeet ? null : snap.scalpRef ? scalpReport(snap) : simReport(snap, this.cfg);
      { const ri = remeet ? [] : (snap.picks || []).filter(p => p.sim?.ri); if (ri.length) this.ui.say('SIM', `🎲 시완 추천 후보 ${ri.map(p => p.name).join(', ')}도 회의 후보에 넣어요 (흔들림 낮고 아직 덜 움직임 · 기록으로 증명됨 · 점수판·기준·승우는 그대로).`); }
      if (sr) { this.ui.note?.('SIM', sr.note); this.ui.say('SIM', sr.text); }
      // 급변 감시용: 이번에 훑어본 코인 가격 (다음 정기 분석 전에 급등하면 회의를 앞당김)
      this.st.watch = { at: Date.now(), coins: (snap.sim || []).filter(s => s.price).map(s => ({ m: s.market, name: s.name, px: s.price, atr: s.atr || 1, ...(s.boxHi ? { hi: s.boxHi } : {}) })), btc: snap.market?.btcKRW || this.prices['KRW-BTC'] || null };
      // 📊 존버 비교 기준점: 처음 한 번 (지금 자산 · 비트코인 가격). 기록 초기화 때 다시 잡음
      if (this.st.watch.btc && !S.load('hodl', null)) S.save('hodl', this.hodlBase(this.st.watch.btc));
      const simAt = new Date().toISOString();
      // SIM 성적표: 통과(UP)와 탈락(SKIP)을 모두 기록해 4시간 뒤 비교 (탈락은 기대 수익 높은 8개까지만)
      if (snap.scalpRef) J.recordSimScalp(snap, simAt, (su, px, rt) => this.suGradeOf?.(su, px, rt) || null); // 🔧 v199 자리 코인은 실제 계획으로도 채점 (ln) // ⚡ 스캘핑: 시완 참고 자료(추천 손절·흔들림 확률)를 30분 뒤 실제 움직임으로 채점
      else J.predBatch(() => { // ⚡ v178 한 번에 씀
        for (const s of (snap.sim || []).filter(x => x.pass)) J.recordPrediction({ at: simAt, market: s.market, name: s.name, price: s.price, verdict: 'UP', conf: null, src: 'SIM', horizonH: this.horizonH() });
        for (const s of (snap.sim || []).filter(x => !x.pass && x.mc && x.price).slice(0, 8)) J.recordPrediction({ at: simAt, market: s.market, name: s.name, price: s.price, verdict: 'SKIP', conf: null, src: 'SIM', horizonH: this.horizonH() });
      });
      // 지난 회의(사지 않음) 뒤로 후보·가격이 거의 그대로면 같은 결론이 나올 테니 회의를 건너뜀 (지금 분석 버튼은 항상 회의)
      // 지난 회의 점수가 기준을 넘었으면(못 산 건 판정·리스크 때문) 다시 회의. 단 지금 코드 규칙(한도·현금·시간 등)에 막히면 다시 열어도 못 사니 건너뜀
      const lm = this.st.lastMeet, lmPass = !!lm && Number.isFinite(lm.top) && lm.top >= lm.need;
      const met = meetPicks(snap.picks); // 🔧 v178: '변화 없음' 비교 = 아래에서 빼기 전 목록 (unchanged 가 보는 것과 같게)
      const same = !manual && !this.surging && unchanged(lm, snap, this.everyMin() /* 🔓 v228.44 ① 실제 회의 간격 × 3 */) && (!lmPass || !!this.block(ph, lm.topM || snap.picks[0]?.market));
      if (same) {
        J.addOutcome('same');
        this.ui.say('SIM', `지난 회의(${Math.round((Date.now() - this.st.lastMeet.at) / 60e3)}분 전) 뒤로 후보와 가격이 거의 그대로라 같은 결론이 나올 거예요. 이번 회의는 건너뜁니다 (AI 0원). 가격이 움직이거나 새 후보가 생기면 바로 엽니다.`);
        return;
      }
      // 🔁 30분 안에 사지 않기로 한 코인이 가격도 그대로면 다시 토론하지 않음
      if (!manual && !this.surging && this.cfg.noAgain !== false && snap.picks.length) {
        const rec = this.st.recentNo || {}, drop = snap.picks.filter(p => recentlyNo(rec, p));
        if (drop.length) {
          snap.picks = snap.picks.filter(p => !drop.includes(p));
          this.ui.say('SIM', `🔁 ${drop.map(p => p.name).join(', ')}: ${NO_AGAIN_MIN}분 안에 회의에서 안 사기로 했고 가격도 그대로라 이번엔 뺍니다 (AI 아낌).`);
          if (!snap.picks.length) { J.addOutcome('same'); return; }
        }
      }
      // 🚪 회의 문턱 (⚡스캘핑 정기 회의만): 최근 회의 후보 성적이 마이너스면 쫓아 사는 후보는 빼고, 남는 게 없으면 회의 안 엶 (AI 0원)
      if (snap.scalpRef && snap.picks.length && !manual && !this.surging && this.cfg.meetGate !== false) {
        const gs = gateState(J.simcal(), undefined, { net: this.cfg.gateNet !== false, rt: costOf('', this.cfg) }); // 🔬 v200 배운 슬리피지 // 🎯 ⚙ gateNet: 규칙대로 팔았으면(비용 뺌) + 쫓는 후보가 정말 못할 때만
        if (gs.on && gs.cut === false) this.log(gs.prem?.ok === false ? `🚪 회의 문턱: ${gs.why}지만 쫓는 후보가 나머지보다 못하지 않아요 (규칙대로 팔았으면 ${gs.prem.a1}% vs ${gs.prem.a0}%) → 빼지 않음` : `🚪 회의 문턱: ${gs.why}지만 쫓는 후보 기록이 모자라 (${gs.prem?.n1 ?? 0}/${GATE.premN}건) 빼지 않음 · 기록을 쌓는 중`);
        if (gs.on && gs.cut !== false) {
          const { keep, cut } = applyGate(snap.picks, undefined, p => this.suOn?.() && suWorth(p.su)); // 🔧 v199 기대 문턱 넘은 📐 자리는 안 뺌
          if (cut.length) this.ui.say('SIM', `🚪 회의 문턱: ${gs.why}라 쫓아 사는 후보는 뺍니다 — ${cut.map(([p, w]) => `${p.name}(${w})`).join(', ')}.${keep.length ? '' : ' 남은 후보가 없어 이번 정기 회의는 열지 않습니다 (AI 0원).'}`);
          snap.picks = keep;
          if (!keep.length) { J.addOutcome('gate'); return; }
        }
      }
      if (!snap.picks.length) {
        if (!snap.sim?.length) this.ui.say('TARO', '분석할 만한 코인을 찾지 못했습니다.');
        J.addOutcome(snap.sim?.length ? 'sim' : 'nocoin');
        S.append('meetings', { at: Date.now(), name: 'SIM 관문', decision: 'HOLD', lines: [{ who: 'SIM', text: sr?.text || '승산 있는 코인 없음' }] });
        return;
      }
      // 💸 회의 전 현금 점검 (AI 0원): 현금으로 최소 크기도 못 채우면 회의를 열어도 못 삼 → 안 엶 (가진 코인 추가 매수 후보만 남김)
      const cs = await this.cashCut(snap.picks);
      if (cs.cut.length) {
        snap.picks = snap.picks.filter(p => !cs.cut.includes(p));
        bsC = false; // 🌵 v196 🔧 검사: 💸 현금이 모자라 새 코인을 못 사는 회의는 가뭄으로 안 셈
        const f = n => Math.floor(n).toLocaleString();
        this.ui.say('GUARD', snap.picks.length ? `💸 현금 ${f(cs.cash)}원이라 새 코인은 못 사요. 가진 코인 추가 매수 후보만 봅니다.` : `💸 현금 ${f(cs.cash)}원으로는 최소 매수 ${f(cs.need)}원을 못 채워 회의를 열지 않아요 (AI 0원). 팔아서 현금이 생기면 다시 엽니다.`);
        if (!snap.picks.length) { J.addOutcome('cash'); return; }
      }
      this.ui.toss?.('SIM', ['NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI']); // 📄 SIM 합격 → 애널리스트들에게 서류
      const mno = this.mNew(); // 🧾 v226.11
      const opening = `📣 회의 시작 · 이유: ${why} · 후보: ${snap.picks.map(p => p.name).join(', ')}${mno ? ` · 🧾 ${mTag(mno)}` : ''}`;
      this.ui.say('TARO', opening);
      // 🧪 이번 회의에서 직원들에게 보여 준 교훈 (나중에 이 회의로 산 거래 결과로 교훈을 채점)
      const shown = new Set(), seen = ls => { for (const l of ls) shown.add(J.lessonKey(l)); return ls; };
      const ctx = this.meetCtx(snap, ph, seen);
      this.scoutId = null; this.stageWho = 'SIM';
      let step = 0;
      const lines = [{ who: 'TARO', text: opening }];
      this.meetingLines = lines;
      const io = {
        say: (a, t) => { lines.push({ who: a, text: t }); this.ui.say(a, t); this.ui.stage(a, ++step); },
        busy: (a, on) => this.stageBusy(a, on),
        note: (a, n) => this.ui.note?.(a, mno && n && typeof n === 'object' ? { ...n, sid: mTag(mno) } : n), // 🧾 노트에 회의 번호
        gather: (froms, to, inf) => this.ui.gather?.(froms, to, inf), // 📄 v226.18 inf: 회의 계산표 한 줄 (보고서 들고 가기 · 그림만)
        consensus: c => this.ui.consensus?.(c), // 🤝 v180 사무실: 분석 직원 6명 표지판 + 합의 카드
        consensusAll: d => this.ui.consensusAll?.(d), // 🤝 v197 합의 카드: 후보 전부
        recall: (m, tags) => seen(J.recall(m, tags)),
      };
      const cost0 = structuredClone(S.load('aicost', {})), costDay = Object.keys(cost0).sort().at(-1);
      this.fnPre?.(snap.picks.length); // 📉 v202 회의 전 점검을 지난 후보 수
      const res = await runResearch(this.llm, ctx, io);
      this.fnMeet?.(res);
      try { const er = [res, ...(res.others || []), ...(res.extras || [])].find(r => r?.reason === 'error'); if (er || res.anErr?.length) this.fail(new Error(er?.err || `${res.anErr.join('·')} AI 오류`)); } catch { /* 🩹 v226.15 회의는 끝까지 갔지만 AI 오류는 예전처럼 브레이커에 셈 */ }
      if (res.reason === 'veto') { // 🔬💸 후보가 다 코드 점검에 걸림: AI 회의 없이 끝. 'VETO'는 '변화 없음'으로 안 셈 (다음 정기 분석이 다시 0원으로 점검)
        this.st.lastMeet = { at: Date.now(), decision: 'VETO', top: null, topM: null, need: scoreNeed('risk_on'), picks: met };
        J.addOutcome(res.veto?.[0]?.kind || 'autopsy');
        S.append('meetings', { at: Date.now(), ...(mno ? { no: mno } : {}), name: '코드 점검', decision: 'HOLD', lines: lines.map(l => ({ who: l.who, text: String(l.text).slice(0, 600) })) });
        return;
      }
      if (!Array.isArray(res.board)) res.board = []; // 🩹 점수판이 비어 와도 회의 기록이 멈추지 않게
      res.lessonIds = [...shown];
      for (const x of [...(res.waits || []), ...(res.others || []), ...(res.extras || [])]) if (x) x.lessonIds = res.lessonIds;
      if (mno) { res.mno = mno; for (const x of [...(res.others || []), ...(res.extras || [])]) if (x) x.mno = mno; } // 🧾 이 회의로 사는 1등·추가 매수만 회의 번호 (대기 작전은 결재 때 따로)
      const b0 = res.board?.find(b => !b.ai0) || res.board?.[0], top = b0?.total ?? null; // 🔟 AI 직원이 안 본 후보(ai0)는 회의 1등이 아님
      this.st.lastMeet = { at: Date.now(), decision: res.decision, top, topM: b0?.market || null, need: needOf(res), picks: met }; // 📏 실제 기준 (🛑 브레이크 포함)
      // ⚔ 그림자 대결 기록: AI가 고른 코인 vs 코드 1등 (1시간 뒤 같은 출구 규칙으로 채점, 0원)
      if (snap.scalpRef) { const bought = [res, ...(res.others || []), ...(res.extras || [])].find(r => r?.decision === 'BUY' && r.market); try {
        const cost1 = S.load('aicost', {}), day = Object.keys(cost1).sort().at(-1);
        const tp = bought?.plan && bought.pick ? sizePlan({ price: bought.pick.ticker.price, plan: bought.plan, atrPct: bought.pick.sf?.m5?.atrPct || bought.pick.sim?.atr5 || 0.4, cfg: this.cfg, equity: 1e7, cash: 1e7, scalp: true }) : null;
        logDuel(duelOf(bought ? { ...res, decision: 'BUY', market: bought.market, name: bought.name, pick: bought.pick } : res, snap.picks, needOf(res), Date.now(), { teamPlan: tp, cost: teamCostDiff(day === costDay ? cost0 : {}, cost1, day) }));
      } catch {} }
      // 🔁 토론까지 가서 사지 않은 코인 기록 (30분 동안 같은 가격이면 다시 토론 안 함) · 🩹 v226.15 AI 오류로 심사 못 한 코인은 기록 안 함 (잠깐 오류로 30분 막히지 않게)
      const now0 = Date.now(), rec = Object.fromEntries(Object.entries(this.st.recentNo || {}).filter(([, r]) => now0 - r.at <= NO_AGAIN_MIN * 60e3));
      for (const r of [res, ...(res.others || [])]) if (r?.market && r.pick && r.decision && r.decision !== 'BUY' && r.reason !== 'error') rec[r.market] = { at: now0, px: r.pick.ticker.price, atr: r.pick.f?.atrPct ?? null, ...(suKey(r.pick.su) ? { su: suKey(r.pick.su) } : {}), pass: (res.board?.find(b => b.market === r.market)?.total ?? -99) >= needOf(res) };
      this.st.recentNo = rec;
      this.v175Res?.(res, snap); // 🌏 계산 보기에 김프 한 줄
      this.ui.result(res);
      S.append('meetings', { at: Date.now(), ...(mno ? { no: mno } : {}), name: res.name || res.board?.[0]?.name || '', decision: res.decision, lines: lines.map(l => ({ who: l.who, text: String(l.text).slice(0, 600) })) });
      const at = new Date().toISOString();
      const need = needOf(res), needBase = scoreNeed(res.regime); // 📏 실제 기준(🛑 브레이크 포함) · 기본 기준 둘 다 기록 (묶음·점수대는 기본 기준으로)
      const topM = res.board.filter(x => !x.pre && !x.ai0).reduce((a, x) => (!a || x.total > a.total ? x : a), null)?.market; // 📏 그림자: 1등이 같은 기준(1.25·1.5·1.75)이었다면 몇 개 통과 (fb)
      const fbOf = t => SB.BAR.flat.filter(f => t >= f).length;
      const reOf = this.reMemo(); // 🔁 판 지 몇 분: 거래 일지는 이 기록 단계에서 한 번만 읽음 (줄마다 다시 읽지 않게)
      const ipOf = this.inspPrep?.(res, snap, Date.now(), reOf) || (() => ({})); // 🔍 감사관 다인: 점수판 줄마다 검사 (회의 중 감사한 코인은 그 판정 객체 그대로) (코드 · 기다림 없음 · 실패하면 예전 기록 그대로)
      const recTeam = this.rescueRec?.(res, snap) || J.recordPrediction; // 🔍 구조 매수: 문턱 아래 줄에 rs 판정을 붙여 기록 (못 하면 예전 그대로)
      const gzOn = SB.grayMode(this.cfg) !== 'off', gzOpen = (() => { try { return SB.grayOf(this.cfg)[res.regime] === true; } catch { return false; } })(); // 열린 회색 구간 후보도 매도 방식(xv) 계산 // 🌫 v171 회색 구간 (실제 기준 바로 아래 0.3점) 줄 표시 gz:1 → 하루 요약 'gz' 칸 (기록만 · 돈·AI 0)
      const bigM = this.via === 'big' ? new Set((this.focus || []).filter(f => f?.big).map(f => f.market)) : null; // 🐘 v186 큰 코인 4시간 길로 연 회의의 그 코인 줄 (big:1 · 표시만)
      J.predBatch(() => { // ⚡ v178 이 회의의 예측 줄(점수판 · 직원 · 도현·승우)을 모아 한 번에 씀
      for (const b of res.board.filter(x => !x.pre)) { const tt = cfBase(b); recTeam({ at, market: b.market, name: b.name, price: b.price, verdict: tt >= need && !b.ai0 ? 'BUY' : tt <= -needBase ? 'AVOID' : 'HOLD', conf: null, total: tt, need, needBase, ...(b.market === topM ? { fb: fbOf(tt) } : {}), src: 'TEAM', horizonH: this.horizonH(), ...(b.ai0 ? { ai0: 1 } : {}), ...(b.hv ? { hv: 1 } : {}), ...(b.nw ? { nwarn: 1 } : {}), ...(b.cbn ? { cbn: 1, ...(b.cbA ? { cbA: 1, cbT: b.cbT, tB: b.total } : {}) } : {}), ...(b.sv === 171 ? { sv: 171 } : {}), ...(Number.isFinite(b.t0) && b.t0 !== tt ? { t0: b.t0 } : {}), ...(gzOn && !b.ai0 && SB.inGray(tt, need) ? { gz: 1 } : {}), ...this.simUpTeam?.(snap, b.market), ...this.v175Team?.(snap, b.market), ...(b.parts ? { parts: b.parts } : {}), ...(Number.isFinite(b.knn) ? { knn: b.knn } : {}), ...(Number.isFinite(b.ev) ? { ev: b.ev, ...(b.evW ? { evW: 1 } : {}), ...(b.evA ? { evA: b.evA } : {}) } : {}), ...(Number.isFinite(b.cn) ? { cn: b.cn, cnK: b.cnK, cnD: b.cnD } : {}), ...(b.pkA ? { pkA: b.pkA } : {}), ...(b.rk ? { rk: this.rkPlus(b, { ...b.rk, ...chaseRk(snap.picks.find(p => p.market === b.market)?.sf) }, snap, reOf) } : {}), ...(b.ti ? { ti: b.ti } : {}), ...(b.plan ? { ...b.plan, xr: null, ...(!b.ai0 && (b.total >= need || (gzOpen && SB.inGray(b.total, need))) ? { xv: null } : {}), ...(!b.ai0 && (b.evA === 'in' || b.pkA === 'in') ? { xv: null } : {}) } : {}), ...(bigM?.has(b.market) ? { big: 1 } : {}), ...this.yrTeam?.(b.market), ...(b.su?.id ? { su: b.su.id, ...(Number.isFinite(b.su.ev) ? { suEv: b.su.ev, md: this.cfg.mode } : {}) } : {}) /* 📐 v196 자동 맞춤: 모드 따로 */, ...(Number.isFinite(b.suD) && b.suD ? { sx: 1, tSu: +(tt + b.suD).toFixed(2) } : {}), ...(b.od ? { od: 1, og: b.og ? 1 : 0, ...(b.dj ? { dj: 1 } : {}) } : {}), ...(Number.isFinite(b.mtf) ? { mtf: b.mtf } : {}), ...(b.sr ? { sr: b.sr } : {}), ...(b.cfA ? { cfA: b.cfA, cfT: preCnb(b) } : {}), ...(b.lc ? { lc: 1, lcs: b.lcs } : {}), ...(b.lcA ? { lcA: 1 } : {}), ...ipOf(b) }); } // 🤝 v182 cbn: 가점이면 새로 넘었을 줄 (그림자 근거) · cbA·cbT: 실제로 가점 받음 · total·판정·gz 는 원래 합계 (다른 장치 근거가 가점 켜짐과 무관하게 같게) · tB: 가점 합계 · xv 는 가점으로 산 줄에도 // 🔍 ip: 다인 감사 판정 · 📐 xv: 기준 넘은 후보 전부 매도 방식 계산 (⭐만 쓰던 것 → 모든 매수 자동 선택) · 🔧 v178: ai0 줄엔 gz·xv 안 붙임 · 🔧 v190 검사: total·판정·gz·fb 는 📊 차트 특징 조정 전 합계 (cfBase) · cfT: 조정 합계
      // 직원 성적표용: 애널리스트별 방향 예측
      const price = m => res.board.find(b => b.market === m)?.price;
      for (const [src, rep] of [['TARO', res.analysts.t], ['DIANA', res.analysts.d], ['NOVA', res.analysts.n], ['LEVI', res.analysts.l], ['VIBE', res.analysts.v], ['TAPE', res.analysts.k], ['TARO_CODE', res.analysts.tc]])
        for (const it of rep?.reused ? [] : rep?.items || []) if ((it.score || it.inp) && price(it.market)) J.recordPrediction({ at, market: it.market, name: it.market, price: price(it.market), verdict: it.score > 0 ? 'UP' : it.score < 0 ? 'DOWN' : 'FLAT', conf: null, score: it.score, src, horizonH: SHORT_SRC.has(src) && isScalp(this.cfg) ? SHORT_H : this.horizonH(), ...(it.inp ? { inp: it.inp } : {}) }); // 🔢 코드 직원은 본 숫자(inp)도 남김 → 🔧 자동 조정이 기준만 바꿔 다시 채점 (0점도 'FLAT'으로)
      const dvOf = r => { try { const d = Array.isArray(r.dc) ? this.dvFor?.(res.board, r.market, r.dc.slice(0, 6)) : null; return d ? { dv: d } : {}; } catch { return {}; } }; // 🗣📏 v225.7 합의 토론 없이·넣음·근거 무게 (기록만)
      for (const r of [res, ...(res.others || []), ...(res.extras || [])]) {
        if (r.zo) J.recordPrediction({ at, market: r.market, name: r.name, price: r.pick?.ticker?.price ?? r.board?.find(b => b.market === r.market)?.price ?? null, verdict: 'DEB', conf: null, zo: 1, ia: r.zo.ia ?? null, ...(r.zo.s ? { s: 1 } : {}), ...(r.zo.cap ? { cap: 1 } : {}), ...(r.zo.b ? { b: 1 } : {}), ...(r.cf ? { cf: 1 } : {}) /* 🔄 v228.46 검사: 🎲 표본 감사 (기록만 · 토론 몫 아님) */, ...(Array.isArray(r.dc) ? { dc: r.dc.slice(0, 6) } : {}), src: 'DEB', ...dvOf(r), horizonH: this.horizonH() }); // 🧑‍⚖️ v191 도현 빼기: 다인 판정·확실·한도·매수 + 🗣 숫자 주장 검산 (도현 줄 대신 · 🗣 숫자 토론 성적이 같이 읽음)
        if (r.zen && !r.zen.skipped && !r.zen.zo) J.recordPrediction({ at, market: r.market, name: r.name, price: r.pick.ticker.price, verdict: r.zen.verdict, conf: r.zen.conviction, ...(r.zen.forced ? { forced: r.zen.forced } : {}), ...(r.zen.risk_codes?.length ? { codes: r.zen.risk_codes } : {}), ...(r.zen.zb ? { zb: r.zen.zb } : {}), ...(r.zen.zc ? { zc: r.zen.zc } : {}), ...(r.cf ? { cf: 1 } : {}) /* 🔄 v228.46 검사 */, ...(Array.isArray(r.dc) ? { dc: r.dc.slice(0, 6) } : {}), src: 'ZEN', ...dvOf(r), horizonH: this.horizonH() }); // 🗣 dc: 숫자 토론 주장 검산 (강혁 B · 동헌 R · ✅1 ❌0 ⚪-1)
        if (r.ace) J.recordPrediction({ at, market: r.market, name: r.name, price: r.pick.ticker.price, verdict: r.ace.decision, conf: r.ace.confidence, ...(r.ace.forced ? { forced: r.ace.forced } : {}), ...(r.ace.noCal ? { noCal: true } : {}), ...(r.ace.code ? { code: true } : {}), ...(r.ace.risk_codes?.length ? { codes: r.ace.risk_codes.slice(0, 6) } : {}), ...(Number.isFinite(r.ace.conf0) ? { c0: r.ace.conf0 } : {}), ...(Number.isFinite(r.ace.ngS) ? { ngS: r.ace.ngS } : {}), src: 'ACE', horizonH: this.horizonH() }); // 🤖 code: 승우 대신 코드가 정한 판정 (🔁 오답노트에서 뺌)
      }
      });
      // (대기 작전은 재회의 여부를 정한 뒤에 검): 재회의할 코인은 재회의 결론 전까지 작전도 안 걸음
      // 가진 코인도 작전 유지: 그 가격에 오면 ➕ 추가 매수 (손실 중이면 물타기라 안 함)
      const meet = { regime: res.regime, picks: snap.picks.map(p => ({ m: p.market, pWin: p.sim?.mc?.pWin, ev: p.sim?.mc?.ev, team: p.sim?.team?.score ?? p.q, near: !!p.sim?.near, trend1h: p.f?.trend1h, rsi: p.f?.rsi14 })) };
      await this.settleScout([res, ...(res.others || [])], res); // 회피면 먼저 회수 (다른 코인 매수 자리를 막지 않게)
      // ⏱ 타이밍 맛보기: 1순위가 아니어도, 점수가 압도적인데 타이밍 이유로만 보류한 후보가 있으면 일부 지금
      // 🔁 매수 결정이 아니면 재회의 여부부터 정함 → 재회의할 코인은 재회의 결론 전까지 절대 안 삼 (타이밍 맛보기·대기 작전도)
      if (res.decision !== 'BUY') this.planReMeet(res, res.reason || 'zen');
      // 🔍 증명된 다인이 막은 코인(안 사기 · 🪝 대기)엔 대기 작전도 안 걸음: 작전 도착 매수는 매수 직전 거부권을 안 거침 (회의가 이미 안 세우지만 한 번 더)
      const inspCut = new Set([res, ...(res.others || [])].filter(r => r?.market && this.inspHeld(r)).map(r => r.market));
      const ws0 = (res.waits || []).filter(w => w.market !== this.st.reMeet?.market), ws = ws0.filter(w => !inspCut.has(w.market));
      if (ws.length < ws0.length) this.ui.say('INSP', `🔍 ${ws0.filter(w => !ws.includes(w)).map(w => w.name).join(', ')}: 증명된 감사가 막은 코인이라 대기 작전은 안 걸어요.`);
      this.addWaits(ws);
      const rmM = this.st.reMeet?.market;
      const tp = this.timingPick(res, rmM);
      if (res.reason === 'zen' && res.zen && !res.zen.skipped && !res.zen.dain) this.ui.popup?.(zenNope(res, this.st.reMeet?.market === res.market, J.zenNoStats(this.cfg))); // ✋ 도현이 거절하면 결과 팝업
      else { try { const hp = aceHoldPop(res, { last: (this.holdAt ||= {}), now: Date.now(), skip: tp?.market || null, who: nameOf('ACE'), remeet: this.st.reMeet?.market || null }); if (hp) { holdMark(this.holdAt, hp, Date.now()); this.ui.popup?.(hp.pop); } } catch { /* ⏸ v226.22 그림만 */ } } // ⏸ 승우가 관망하면 HOLD 간판 (같은 코인 같은 결론은 10분에 한 번 · 🔧 v226.28 결론 바뀌면 다시)
      await this.buyStep(res, meet, tp);
      try { await this.rescueStep?.(res, snap); } catch { /* 🔍 구조 매수가 실패해도 회의는 그대로 */ }
      this.keepScout();
      this.breaker.recordToolUse('FIRM', 'cycle', { at: Date.now() }); // 한 바퀴 성공 = 진척
    } catch (e) {
      if (isCreditErr(e)) { this.creditOut(); return; }
      const who = this.stageWho && this.stageWho !== 'GUARD' ? this.stageWho : 'SIM'; // 오류는 문제가 난 단계의 직원 이름으로
      this.ui.say(who, `${nameOf(who)} 단계에서 문제가 생겨 이번 회의를 멈춥니다: ${this.fail(e).message}`);
    } finally {
      if (bsSnap) { try { this.bsTick?.(bsSnap, ph, Date.now(), bsC); } catch { /* 🌵 v196 가뭄 자동 완화 (후보 있는 회의가 3시간 이어졌는데 새 매수 없음 → 한 단계) */ } }
      try { this.fnEnd?.(J.lastOutcome()); } catch { /* 📉 v202 깔때기 기록만 */ }
      try { const mo = this.meetOut; this.meetOut = null; this.ui.meetEnd?.(mo || J.lastOutcome()); } catch { /* 🔍 v223 합의 카드 '왜 안 샀나' (그림만 · 이번 회의 buyStep 이 산다고 해 본 코인과 결과 · 없으면 마지막 결과만) */ }
      if (this.st.positions.some(p => p.scout)) { this.scoutId = null; this.keepScout(); } // 회의가 중간에 실패해도 선발대는 보통 포지션으로
      this.busy = false; this.ui.busy('SIM', false); this.ui.stage('', -1); this.save();
    }
  }

  // 🏢 회의(runResearch)에 넘기는 자료·도구. strongOn 은 늘 진짜 true/false (⭐ 가산점 스위치 하나로 ⭐ 전용 기능을 같이 켜고 끔)
  //  seen: 직원들에게 보여 준 교훈을 모으는 함수 (회의 뒤 교훈 채점용)
  // 🤖 v226.32 회의마다: 거른 후보 그림자 성적으로 1 → 0.5 자동 낮추기 점검(10분에 한 번 · 내리기만 · 시완이 한 번 알림) → 지금 기준 (⚙ 끔 → null)
  lowCutNow() { try { const r = lcTick(this.cfg, () => J.preds()); if (r?.say) this.ui.say('SIM', r.say); } catch { /* 기준 그대로 */ } try { return lcCut(this.cfg); } catch { return null; } }
  meetCtx(snap, ph, seen = ls => ls) { const o = this.meetCtx0(snap, ph, seen); try { diagNoteW(o.weights, snap?.market?.btcChg24h ?? null); } catch { /* 📉 v214 점수 진단 기록만 */ } return o; }
  meetCtx0(snap, ph, seen = ls => ls) {
    const tu = taroCtx(this.cfg, this.st, t => this.log(t, 'TARO')); // 📈 민재 코드 승격: 같은 회의 짝 비교로 증명 + ⚙ 켬 + ⚡스캘핑일 때만 (아니면 null → 예전처럼 AI) · AI 비교 회의 순번은 st.taroN
    return {
      ...(this.via === 'remeet' && this.reMeetPrior && snap.picks.length === 1 && snap.picks[0].market === this.reMeetPrior.market ? { prior: this.reMeetPrior.an } : {}),
      willReMeet: (m, total, need) => this.willReMeet(m, total, need),
      reMin: m => { try { return this.reOf(m).re ?? null; } catch { return null; } }, // 🗣 숫자 토론 숫자표: 이 코인 판 지 몇 분 (기록용 rkPlus 와 같은 값)
      evGate: this.evGateFor?.(snap) || null, // 🎯 v179 기대 수익 관문 (모델 없음·⚙ 끔·실패 → null = 예전 기준)
      consensus: this.cnFor?.() || null, // 🤝 v180 합의실 (분석 직원 6명 숫자 → k/6 · 합의 기대 · 갈림 · 도현·승우 한 줄만)
      voteInfo: () => { try { return this.vsInfo?.() || null; } catch { return null; } }, // 🗳⚖ v226.12 승우 note 한 줄 (그림자 · 적용)
      cnPrompt: () => { try { return !!this.cnPromptOn?.(); } catch { return false; } }, // 🔧 v180 검사: 합의 한 줄은 🤝 합의 투표가 토너먼트에서 증명돼 실전일 때만 도현·승우에게 (그 전엔 사무실 카드만)
      chartFeat: this.cfFor?.() || null, // 📊 v190 차트 특징 (⚙ 끔 → null · 증명 전엔 기록만)
      cnBonus: this.cnbFor?.() || null, // 🤝 v182 합의 가점 (⚙ 끔 → null · 증명 전엔 그림자 기록 cbn 만)
      evLive: (() => { try { return !!this.evLive?.(); } catch { return false; } })(), // 🔧 v183: 🎯 관문이 실전으로 열려 있음 (evGate 가 null 이어도 🏆 안 씀)
      pickGate: this.pickGateFor?.() || null, // 🏆 v180 토너먼트 우승 방식 (🎯 관문이 열려 있으면 안 씀 · 그림자·끔·실패 → null = 예전 기준)
      suGrade: (su, px, rt) => this.suGradeOf?.(su, px, rt) || null, // 🔧 v199 📐 자리 후보 채점 계획 (실제 매매와 같은 계획)
      simLow: (b, need) => this.simLowLet?.(b, need, snap) || false, // 🎲 v172 ① 손절 위험 낮은 기준 바로 아래 후보 (증명 + ⚙ 자동일 때만 true)
      openDebate: this.cfg.openDebate !== false, odMemo: (this.odMemo ||= {}), ...(this.via === 'remeet' ? { odNoReuse: true } : {}), debAcc: () => accCached(), yrLine: m => { try { return this.yrLine?.(m) || ''; } catch { return ''; } }, // 📈 v189 1년 비슷한 장면 (도현만 · n ≥ 20) // 🗣 v188 토론 항상 열기 · ♻ 20분 재사용 기억 (이 탭에서만) · 토론자 적중 (10분 기억)
      lowCut: this.lowCutNow(), // 🤖 v226.32 코드 점수(점수판 cs) 이 값 이하 회의 후보는 토론·승우 안 부름 (⚙ 끔 → null)
      canBuy: (p, o) => this.canBuy?.(p, o) || null, // 🚦 v183 토론 전에 '어차피 못 사는' 후보 (확실할 때만 · 헷갈리면 null)
      aiSaved: k => this.aiSaved?.(k), // 🚦📰 v183 아낀 AI 호출 수
      newsAll: () => this.newsAll?.() || null, // 📰 v183 기찬 재사용: 전체 코인 이름표
      codeVeto: p => this.preVeto(p), // 🔬💸 체결이 붙은 뒤, AI 부르기 전에 매수 직전과 같은 코드 점검
      zenOff: true, // 📝 v229 늘 도현 빼기 (다인 계획 → 리스크 팀 Haiku → 승우 · ⚙ 칸 없앰)
      insp: (b, o) => this.inspPre(b, snap, o), // 🔍 감사관 다인: 증명 전엔 리스크 팀 다음 · 승우 결재 전 (말만) · 🧭 v171 증명 뒤엔 토론 전에 (inspect.js · agents judge)
      gray: (() => { try { return SB.grayOf(this.cfg); } catch { return {}; } })(), // 🌫 v171 증명돼 열린 회색 구간 분위기 (⚙ 자동일 때만 · 아니면 {})
      scene: (() => { try { return J.sceneRank(); } catch { return { ok: false, why: '장면 채점 기록을 못 읽음' }; } })(), // 🧭 v171 장면 순위 증명 (서진 장면 근거 · 점수판 장면 무게)
      scene2: (() => { try { return sceneProofs(this.cfg); } catch { return {}; } })(), // 🧭 v172 합침: 🎲 새·예전 장면 증명 (agents sceneFor: 후보가 쓰는 예측의 증명만 · 새 예측 ← 새 증명 · 예전 예측 ← 예전 증명 또는 sceneRank)
      cfg: this.cfg, snap, needConf: this.needConf(), zenBlock: this.cfg.zenWhy === false ? [] : J.zenWhy(this.cfg).block, strongOn: this.starOn() === true, bar: this.barOf(), btc15: this.btc15(), day: this.st.day, openCount: this.st.positions.length,
      window: toHM(ph.end), minutesLeft: ph.minutesLeft, today: ph.kst.date,
      weights: tu?.weights || teamWeights(this.cfg), agentLessons: a => seen(J.agentLessons(a)), agentRules: a => activeRules(a), talkLines: this.talkLines(),
      calib: scoreCalib(), // 📏 직원별 점수 환산표 (시험 통과했을 때만, 아니면 null · 기본·학습 공식 둘 다 이 점수에 무게 · 10분 기억 · 직원에겐 안 알림)
      tutor: tutorCtx(isScalp(this.cfg) && this.cfg.tutor !== false), // 🎯 맞춤 과외 (⚡스캘핑 점수 직원 지시문 · 10분 기억 · AI 0원)
      taroLearn: taroLearnUse(), // 🔧 민재 코드 📐 학습 공식 (시험·확인 통과했을 때만 { w, mu, mix } · 아니면 null = 기본 규칙 · 10분 기억)
      taroUse: tu, // 📈 승격 중 무게(weights)는 차트 칸 = 민재(코드) 보통 직원 · 📐 학습 쉼 (taropromo taroWeights)
      ...(this.cfg.calmSlow !== false && (this.cfg.reuseMin ?? 30) > 0 && calmOf(this.btcHist, this.st.lastMeet) ? { reuseMin: Math.max(this.cfg.reuseMin ?? 30, CALM.reuseMin) } : {}),
      newsCache: S.load('newsCache', null), saveNews: c => S.save('newsCache', c),
      ...((this.focus || []).some(f => f.news) ? { newsFocus: this.focus.filter(f => f.news) } : {}), // 📰 뉴스 신호로 연 회의: 기찬이 그 기사를 꼭 봄
      reuse: { get: who => S.load('reuse', {})[who] || null, set: (who, r) => { const all = S.load('reuse', {}); all[who] = r; S.save('reuse', all); } },
      ...(snap.scalpRef ? { tapeRead: () => readTape(this.api, snap.picks) } : {}),
      ...(this.cfg.extraBuy !== false && this.cfg.mode !== 'hand' ? { extraOk: m => this.extraOk(1, m), extraWhy: m => this.extraWhy(m) } : {}),
      ...(this.cfg.mode !== 'hand' ? { multiWhy: ws => this.mjWhy?.(ws) ?? '안 씀' } : {}), // 🧾 v202 여러 코인 결재 (자리·하루 한도)
      ...(snap.scalpRef && this.cfg.mode !== 'hand' && this.cfg.scout !== false && this.via !== 'remeet' ? { scout: (pick, total, need) => this.scout(pick, total, need) } : {}),
    };
  }
  // 회의 단계 표시 + 오류 때 이름을 댈 직원 · 🔍 다인(코드 0원)은 자기 단계에서 오류를 안 던지므로 그 뒤 오류를 다인 탓으로 돌리지 않음
  stageBusy(a, on) { if (on && a !== 'INSP') this.stageWho = a; this.ui.busy(a, on); }
  everyMin() { const b = isScalp(this.cfg) ? Math.min(this.cfg.analysisEveryMin, SCALP.everyMin) : this.cfg.analysisEveryMin; return this.paceMin ? this.paceMin(b) : b; } // ⚡ 스캘핑은 15분마다 · ⏱ v204 바쁜 시간 회의 배분 (5~30분)
  horizonH() { return isScalp(this.cfg) ? 1 : 4; } // 예측 채점 시점: 스캘핑은 1시간 뒤
  get scalpAuto() { return isScalp(this.cfg) && this.cfg.mode !== 'hand'; } // ⚡ 스캘핑은 결재 없이 바로 삼
  // ⚡ 작전 안내 문구: 승우(AI 대표) 결재 뒤 실제로 어떻게 사는지 (propose 와 같은 갈림: 자동 · 직접 주문 알림 · 대표님 결재 카드)
  waitBuyWord() { return this.autoOn || this.scalpAuto ? '자동으로 삽니다 (대표님은 누를 것 없음)' : this.cfg.mode === 'hand' ? '대표님께 주문 알림을 드립니다 (빗썸 앱에서 직접 주문)' : '대표님께 결재를 올립니다'; }
  suBeR() { return beTuneFor(this.cfg).r; } // 🛟 v196 검사: 📐 1년 시험도 살 때와 같은 본전 시점
  baseConf() { return J.confCalib(this.cfg).need; } // 🎯 거래 30건부터 실제 결과로 기준 보정
  needConf() { return this.autoOn ? Math.max(this.baseConf(), this.st.auto.minConf) : this.baseConf(); }

  // ⏳ 눌림 대기: "좋은데 지금은 비싸다"는 판정의 더 낮은 진입가를 1분마다 지켜봄 (AI 0원)
  addWaits(ws) {
    const dm = AL.dipMode(this.cfg); // 🚀⑥ 'off' · 'shadow'(주문 없이 기록만) · 'auto'(그림자 증명 → 실전 ×0.5 · 하루 3번) · 'live'(⚙ 켬)
    if (dm === 'shadow' || dm === 'auto') { // 🔧 v228.31 검사: 결재받은 ⏱ '회의 중 오름' 눌림(approved · dw 없음)은 그림자·승격 눌림이 아님 → 예전(꺼짐)처럼 안 세움 (승격 뒤 결재 크기 그대로 사던 길 · 그림자 증거 섞임)
      const ap = ws.filter(w => w.kind !== 'breakout' && !w.dw && w.approved);
      if (ap.length) { this.ui.say('SIM', `⏳ 눌림 대기 작전은 ${dm === 'auto' ? '자동 실전(×0.5)' : '그림자'}라 결재받은 ${ap.map(w => w.name).join(', ')} 눌림 대기는 안 세웁니다.`); ws = ws.filter(w => !ap.includes(w)); }
      for (const w of ws) if (w.kind !== 'breakout' && !w.dw) { if (dm === 'auto' && w.scalp) w.dwl = 1; else w.sh = 1; }
    }
    if (dm === 'off') { // ⏳ 눌림 대기 작전 꺼짐 (성적표 승률 20%) → 돌파 대기만
      const dips = ws.filter(w => w.kind !== 'breakout' && !w.dw); // ⏱ 회의 중 오른 코인 기다리기(dw)는 결재받은 가격 대기라 그대로 (짝 채점으로 따로 꺼짐)
      if (dips.length) this.ui.say('SIM', `⏳ 눌림 대기 작전은 꺼져 있어(⚙) ${dips.map(w => w.name).join(', ')} 눌림 대기는 안 세웁니다.`);
      ws = ws.filter(w => w.kind === 'breakout' || w.dw);
    }
    if (this.cfg.waitEntry === false || !ws.length) return;
    const list = (this.st.waits || []).filter(w => !ws.some(n => n.market === w.market));
    for (const w of this.st.waits || []) if (!list.includes(w)) waitEnd(w.wl, 'repl'); // ⏳ 대기 작전 채점: 같은 코인 새 작전이 덮음
    const mt = ws.length > 1 ? Date.now() : 0; // ⏳ 같은 회의에서 함께 세운 작전 (채점 묶음)
    for (const w of ws) {
      waitNew(w, this.cfg, { mt }); // ⏳ 한 줄 기록 · ⚙ waitTune: 기록이 확인되면 회의 눌림 작전을 절반 깊이로
      list.push(w);
      const mins = Math.round((w.expiresAt - w.setAt) / 60e3);
      const go = w.sh ? '주문 없이 기록만 합니다 (👻 그림자 · 증명되면 실전 ×0.5)' : w.approved ? '바로 삽니다 (이미 결재받은 가격)' : `리스크 팀 검토 → 승우(AI 대표) 결재를 받고 ${this.waitBuyWord()}${w.pre ? ` · 🛡 작전 사전 검토 ${['AGGR', 'NEUT', 'CONS'].map(k => w.pre[k] === 'y' ? '찬성' : w.pre[k] === 't' ? '도착 때 다시' : '반대').join('·')}` : ''}`;
      if (w.kind === 'breakout') this.ui.say(w.by, `⚡ ${w.name} 작전: ${w.entry.toLocaleString()}원(지금보다 +${w.upPct}%)을 넘으면 ${go}. ${mins}분 동안 지켜봅니다.`);
      else if (w.scalp) this.ui.say(w.by, `⚡ ${w.name} 작전: ${w.entry.toLocaleString()}원(지금보다 -${w.dropPct}%${w.e0 ? ' · ⏳ 기록상 절반 깊이' : ''})까지 눌리면 ${go}. ${mins}분 동안 지켜봅니다.`);
      else this.ui.say(w.by, `⏳ ${w.name}: 근거는 괜찮은데 지금은 비싸요. ${w.entry.toLocaleString()}원(지금보다 -${w.dropPct}%)까지 내려오면 다시 확인할게요. ${mins}분 동안 기다립니다.`);
    }
    const kept = [...trimWaits(list.filter(w => !w.sh), this.waitCap?.()), ...trimWaits(list.filter(w => w.sh), this.waitCap?.())]; for (const w of list) if (!kept.includes(w)) waitEnd(w.wl, 'trim'); // ⏳ 🚀⑥ 그림자 눌림은 따로 셈 (실전 작전 자리를 안 뺏음)
    this.st.waits = kept; this.save(); // 3개 넘으면 오래된 것부터 (⏱ dw 먼저 · dw 가 없으면 예전과 같음)
  }
  // 🔧 v209 겹친 점검: 대기 작전 확인은 한 번에 하나 (도는 동안 waitIn → 다른 점검이 회의·대기 확인을 새로 안 엶)
  async checkWaits(now = Date.now()) {
    if (this.waitIn) return null;
    this.waitIn = true;
    try { return await this.checkWaitsNow(now); } finally { this.waitIn = false; }
  }
  async checkWaitsNow(now = Date.now()) {
    const ph = this.ph();
    let ws = this.st.waits || [];
    let gone = ws.filter(w => now > w.expiresAt && !(w.touch && now - w.touch.at <= BOUNCE.maxMin * 60e3) && !(w.hit && now - w.hit.at <= BOUNCE.maxMin * 60e3)); // ⏳🎯 v228.26 회의 중 닿은 작전(w.hit)은 회의가 끝난 뒤 재확인
    if (gone.length && !this.block(ph)) { // ⏳ v203 대기 작전 갱신 (실패하면 예전처럼 접음 · 막힘이면 갱신 요청 안 함)
      try { const rf = await this.waitRefresh?.(gone, now); if (rf?.size) gone = gone.filter(w => !rf.has(w)); } catch { /* 예전처럼 접음 */ }
      ws = this.st.waits || []; gone = gone.filter(w => ws.includes(w)); // 🔧 v203 검사: 기다린 사이 바뀐 목록을 다시 읽음 (새 작전 지우거나 지운 작전 되살리지 않게)
    }
    for (const w of gone) { this.ui.say('SIM', `⏳ ${w.name}: ${w.entry.toLocaleString()}원${w.kind === 'breakout' ? '을 넘지 않아' : '까지 안 내려와서'} 작전을 끝냅니다.`); waitEnd(w.wl, w.touch ? 'tmo' : 'exp', now); }
    const was = ws;
    { const dm = AL.dipMode(this.cfg); ws = ws.filter(w => !gone.includes(w) && (w.kind === 'breakout' || w.dw || dm === 'live' || (dm !== 'off' && w.sh) || (dm === 'auto' && w.dwl))); } // 🔧 v228.31 검사: 실전 → 그림자로 되돌리면 남아 있던 승격 눌림(dwl)도 바로 접음 // ⏳ 눌림 대기 꺼짐이면 남아 있던 것도 접음 (⏱ dw 는 그대로) · 🚀⑥ 그림자로 바꾸면 남아 있던 실전 눌림도 접음 (그림자·승격 눌림만 남음)
    for (const w of was) if (!ws.includes(w) && !gone.includes(w)) waitEnd(w.wl, 'dsw', now); // ⏳ 대기 작전 채점: 결과
    const blocked = this.block(ph);
    if (blocked) {
      // 🚀① 잠깐 막힘(시간대 쉼·BTC 급락·시장 폭·한도·반납 시간 등)이면 작전을 접지 않고 둠 (자기 끝 시각은 그대로) · 새 매수 멈춤·브레이커 제한/정지·깨진 저장만 접음 (⚙ waitKeep 끔 = 예전처럼 다 접음)
      const hard = this.cfg.waitKeep === false ? blocked : AL.waitHard({ kill: !!this.st.kill, brake: this.brakeLevel, bad: S.badKeys() });
      if (hard) { if (ws.length) this.ui.say('SIM', `⏳ 눌림 대기 ${ws.length}개를 접습니다: ${blocked}`); for (const w of ws) waitEnd(w.wl, 'blk', now); this.st.waits = []; this.waitHoldAt = 0; this.save(); return null; }
      if (ws.length && !this.waitHoldAt) { this.ui.say('SIM', `⏳ 대기 작전 ${ws.length}개는 잠깐 막힘(${blocked})이라 접지 않고 둡니다 (끝 시각은 그대로)`); J.addOutcome('waitHold'); }
      this.waitHoldAt = ws.length ? now : 0; this.st.waits = ws; this.save(); return null;
    }
    this.waitHoldAt = 0;
    this.st.waits = ws; this.save();
    if (!ws.length) return null;
    const ts = await this.api.ticker(ws.map(w => w.market));
    const px = Object.fromEntries(ts.map(t => [t.market, +t.trade_price]));
    if (this.busy || this.st.pending || this.buyN > 0) return null; // 🔧 v209 시세를 받는 사이 회의·결재·매수가 시작됨 → 작전은 그대로 두고 다음에
    for (const w of ws) {
      const p = px[w.market]; if (!p || !(this.st.waits || []).includes(w)) continue;
      if (w.rbAt && now - w.rbAt < AL.AI.rbMs) continue; // 🚀② 막혀 되돌린 작전은 5분 뒤 다시 봄
      if (w.hit) { delete w.hit; this.save(); } // ⏳🎯 v228.26 회의 중 닿음(w.hit)은 한가한 확인 한 번만 살림 (지금 값으로 다시 봤으니 지움 · 시간 끝 연장도 끝)
      if (w.kind === 'breakout') {
        if (p < w.entry) continue;
        this.st.waits = this.st.waits.filter(x => x !== w); this.save();
        // 이미 너무 올라가 버렸으면 꼭대기 추격이라 접음
        if (p > w.entry * (1 + SCALP.chasePct / 100)) { this.ui.say('GUARD', `⚡ ${w.name}이 ${w.entry.toLocaleString()}원을 넘어 벌써 ${p.toLocaleString()}원이에요. 추격 매수는 위험해서 접습니다.`); J.addOutcome('waitchase'); waitEnd(w.wl, 'late', now, p); continue; }
        { const r = await this.waitHit(w, p, now); if (r === 'shadow' || r === 'reblk') continue; return r; } // 🚀②⑥ 그림자·되돌림은 다른 작전도 계속 봄
      }
      // 🪃 눌림: 가격에 닿자마자 사지 않고, 닿은 뒤 바닥에서 다시 튀어 오르는 걸 보고 삼 (떨어지는 칼 잡기 방지)
      const bt = this.cfg.dipBounce !== false ? bounceStep(w, p, now) : (p <= w.entry ? 'buy' : 'wait');
      if (bt === 'wait') continue;
      if (bt === 'touch') { this.ui.say('SIM', `🪃 ${w.name} ${p.toLocaleString()}원, 기다리던 가격에 닿았어요. 바로 사지 않고 바닥에서 다시 오르는지(+${bounceNeed(w)}%) ${BOUNCE.maxMin}분 동안 봅니다.`); this.save(); continue; }
      this.st.waits = this.st.waits.filter(x => x !== w); this.save();
      if (bt === 'late') { this.ui.say('GUARD', `🪃 ${w.name}이 바닥 확인 전에 ${p.toLocaleString()}원까지 올라가 버렸어요. 쫓아 사지 않고 접습니다.`); J.addOutcome('waitchase'); waitEnd(w.wl, 'late', now, p); continue; }
      if (bt === 'timeout') { this.ui.say('SIM', `🪃 ${w.name}: 가격에 닿은 뒤 ${BOUNCE.maxMin}분 동안 반등이 없어 접습니다.`); J.addOutcome('waitknife'); waitEnd(w.wl, 'tmo', now, p); continue; }
      if (bt === 'buy' && w.touch) this.ui.say('SIM', `🪃 ${w.name} 바닥 ${w.touch.low.toLocaleString()}원에서 ${p.toLocaleString()}원으로 다시 올라요. 반등 확인!`);
      // 진입가를 한 번에 크게 뚫고 내려가면 받치는 힘이 없는 것 (떨어지는 칼)
      if (bt === 'knife' || p < w.entry * (1 - 1.5 * w.atrPct / 100)) { this.ui.say('GUARD', `⏳ ${w.name}이 ${w.entry.toLocaleString()}원을 뚫고 ${p.toLocaleString()}원까지 급하게 밀렸어요. 받치는 힘이 없어 보여 접습니다.`); J.addOutcome('waitknife'); waitEnd(w.wl, 'knife', now, p); continue; }
      { const r = await this.waitHit(w, p, now); if (r === 'shadow' || r === 'reblk') continue; return r; } // 🚀②⑥
    }
    return null;
  }
  // ⏳ 대기 작전 채점: 가격이 옴(먼저 남김: 재확인 안에서 바로 사면 approve 가 그 줄에 산 값을 붙임) → 재확인 결과 꼬리표 (실패해도 남김)
  async waitHit(w, p, now = Date.now()) {
    if (this.busy || this.st.pending || this.buyN > 0) { if (!(this.st.waits || []).includes(w)) { this.st.waits = [...(this.st.waits || []), w]; this.save(); } return 'busy'; } // ⏳🎯 v228.26 바쁘면 작전을 버리지 않고 줄에 되돌림 (채점 'fill' 도 안 남김 · 한가할 때 다시)
    if (w.sh) { waitEnd(w.wl, 'fill', now, p); waitTag(w.wl, 'shadow'); J.addOutcome('waitShadow'); this.ui.say('SIM', `⏳👻 ${w.name} ${p.toLocaleString()}원, 눌림 대기 가격에 왔어요 (그림자: 주문 없이 기록만 · 65분 뒤 채점)`); return 'shadow'; } // 🚀⑥
    if (w.dwl && AL.dipMode(this.cfg) !== 'auto') { waitEnd(w.wl, 'dsw', now, p); this.ui.say('SIM', `⏳ ${w.name}: 눌림 대기 자동 실전(×0.5)이 끝나 (그림자로 되돌림·⚙ 바뀜) 사지 않고 접습니다`); return 'shadow'; } // 🔧 v228.31 검사: 되돌린 뒤 남은 승격 눌림은 안 삼
    const pre = this.waitPre(w, p, now); if (pre) return pre; // 🚀② 막힘·유형 쉼을 'fill' 보다 먼저 봄
    if (w.dwl && !AL.dayCapOk(AL.aiLoad(), 'dip', AL.AI.dip.day, now)) { waitEnd(w.wl, 'fill', now, p); waitTag(w.wl, 'shadow'); J.addOutcome('waitShadow'); this.ui.say('SIM', `⏳ ${w.name}: 눌림 대기 실전 오늘 ${AL.AI.dip.day}번 다 써서 기록만 합니다`); return 'shadow'; }
    if (w.dwl) AL.dayCapUse('dip', now);
    let tag = 'err';
    waitEnd(w.wl, 'fill', now, p);
    try { return (tag = await this.recheck(w, p)); } finally { waitTag(w.wl, tag); }
  }
  // 🚀② 가격이 왔는데 막힘: 코인 막힘이면 작전을 줄에 되돌림 (끝 시각 전 · 3번까지 · 채점 줄은 안 끝냄) · 그 뒤엔 예전처럼 'blk' · 🧭 유형 쉼은 'off'
  waitPre(w, p, now = Date.now()) {
    const wv = w.kind === 'breakout' ? 'wbreak' : 'wait';
    let off = null; try { off = J.entryOff(this.cfg, wv, now, () => { const pl = waitPlan(w, p); return pl ? this.ghostOf({ market: w.market, ticker: { price: p } }, pl) : null; }); } catch { off = null; }
    if (off) { this.ui.say('GUARD', `🧭 ${w.name} 기다리던 가격에 왔지만, ${J.ENTRY_LABEL[wv]}은 ${off.why}라 쉬는 중이에요. 접습니다.`); J.addOutcome('entryoff'); waitEnd(w.wl, 'off', now, p, 'entryoff'); return 'entryoff'; }
    let block = ''; try { block = this.blockOrd(this.ph(), w.market); } catch (e) { block = `확인 실패: ${e.message}`; }
    if (!block) return null;
    if (this.cfg.waitKeep !== false && AL.reblk(w, now)) { if (!(this.st.waits || []).includes(w)) this.st.waits = [...(this.st.waits || []), w]; this.save(); this.ui.say('GUARD', `⏳ ${w.name} 기다리던 가격에 왔지만 막혔어요: ${block} → 접지 않고 다시 기다립니다 (${w.reblk}/${AL.AI.reblkMax})`); J.addOutcome('waitReblk'); return 'reblk'; }
    this.ui.say('GUARD', `⏳ ${w.name} 눌림 가격에 왔지만 막혔어요: ${block}`); J.addOutcome('block'); waitEnd(w.wl, 'blk', now, p, 'block'); return 'block';
  }
  async recheck(w, p) {
    const ph = this.ph();
    const wv = w.kind === 'breakout' ? 'wbreak' : 'wait', off = J.entryOff(this.cfg, wv, Date.now(), () => { const pl = waitPlan(w, p); return pl ? this.ghostOf({ market: w.market, ticker: { price: p } }, pl) : null; });
    if (off) { this.ui.say('GUARD', `🧭 ${w.name} 기다리던 가격에 왔지만, ${J.ENTRY_LABEL[wv]}은 ${off.why}라 쉬는 중이에요. 접습니다.`); J.addOutcome('entryoff'); return 'entryoff'; }
    const block = this.blockOrd(ph, w.market);
    if (block) { this.ui.say('GUARD', `⏳ ${w.name} 눌림 가격에 왔지만 막혔어요: ${block}`); J.addOutcome('block'); return 'block'; }
    if (this.busy || this.st.pending || this.buyN > 0) { this.ui.say('GUARD', `⏳ ${w.name}: 다른 회의·결재·매수가 도는 중이라 이번엔 접습니다.`); J.addOutcome('block'); return 'busy'; } // 🔧 v209 겹친 점검: 남의 회의 중에 busy 를 풀지 않게
    this.busy = true; this.ui.busy('ACE', true);
    try {
      this.ui.say('SIM', `⏳ ${w.name} ${p.toLocaleString()}원, 기다리던 가격(${w.entry.toLocaleString()}원)에 왔어요! 새 수치로 다시 시뮬합니다.`);
      const pick = await coinPick(this.api, this.cfg, w.market, w.name, ph.minutesLeft);
      if (!w.scalp && this.cfg.simGate !== false && (!pick.sim.pass || !pick.team.ok)) {
        this.ui.say('SIM', `${w.name}: 가격은 내려왔지만 지금 수치로는 ${!pick.sim.pass ? pick.sim.why || '시뮬 승산 없음' : '팀 기준 미달: ' + pick.team.why}이라 접습니다 (AI 0원).`);
        J.addOutcome('waitsim'); return 'waitsim';
      }
      if (w.scalp) return await this.scalpGo(w, pick);
      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: teamWeights(this.cfg), agentLessons: a => J.agentLessons(a), agentRules: a => activeRules(a), talkLines: this.talkLines() };
      { const ao = aiMeetOut(this.st.day, this.cfg); if (ao) { this.ui.say('GUARD', `⏳ ${w.name}: ${ao}이라 AI 재확인을 못 해 접습니다.`); J.addOutcome('block'); return 'block'; } } // 🔧 v199
      const a = await recheckWait(this.llm, ctx, w, pick);
      this.ui.say('ACE', `${a.summary} (재확인: ${({ BUY: '매수', HOLD: '관망', AVOID: '회피' })[a.decision] || a.decision}, 매수 확신 ${Math.round(pct100(a.confidence))}%)`);
      J.recordPrediction({ at: new Date().toISOString(), market: w.market, name: w.name, price: pick.ticker.price, verdict: a.decision, conf: a.confidence, src: 'ACE', horizonH: this.horizonH() });
      if (a.decision !== 'BUY') { J.addOutcome('waitno'); return 'waitno'; }
      const it = x => x ? { items: [x] } : { items: [] };
      const res = {
        market: w.market, name: w.name, pick, regime: w.regime, ...(Number.isFinite(w.need) ? { need: w.need } : {}), decision: 'BUY',
        plan: { stop_price: a.stop_price, target_price: a.target_price },
        guard: { size_multiplier: a.size_multiplier, premortem: a.premortem },
        ace: { decision: a.decision, confidence: a.confidence },
        zen: { thesis: w.zen?.thesis || '', invalidation: w.zen?.invalidation || '', key_evidence: w.zen?.key_evidence || [] },
        debate: [{ who: 'BULL', text: w.bull }, { who: 'BEAR', text: w.bear }],
        analysts: { t: it(w.views.t), d: it(w.views.d), n: it(w.views.n), l: it(w.views.l), v: it(w.views?.v) },
        ...(w.od ? { od: 1, og: w.og ? 1 : 0 } : {}), // 🗣 v188
        ...(w.cf0 ? { cf0: w.cf0 } : {}), // 🎚 v196 작전을 세운 회의의 확신도 칸
      };
      res.via = wv;
      const tag = (await this.propose(res)) || 'buy';
      J.addOutcome(tag === 'buy' || tag === 'probe' ? 'wait' + tag : tag);
      return tag;
    } finally { this.busy = false; this.ui.busy('ACE', false); this.save(); }
  }

  // ⚡ 스캘핑 작전 실행: 회의에서 정한 조건(눌림·돌파 가격)에 왔음
  //  규정대로 리스크 팀(태오·서진·민호) 검토 → 승우(대표) 결재를 받은 뒤 삼 (waitReview). 결재 크기·확신으로 주문
  //  회의에서 이미 승우가 매수 결재한 가격으로 돌아온 작전(⏱ 회의하는 사이 올라 버림 → approved)만 바로 삼
  async scalpGo(w, pick) {
    const px = pick.ticker.price;
    // 작전에 손절·목표가 없으면(🔢 코드 성안의 대기 작전은 늘 0) 회의와 같은 코드 성안 계획 (🔧 손절·목표 배수 · 박스 돌파 · kn 기록까지)
    //  (예전엔 시완 손절·목표를 그대로 써서 배수가 빠졌고, 손절 0.5%·목표 0.85%면 서진이 늘 반대했음)
    let plan = waitPlan(w, px) || blitzPlan(pick, true);
    // 확신이 기준보다 낮아 기준으로 채운 값이면 코드가 만든 숫자 → 확신 보정·채점에서 뺌 (noCal)
    const need0 = this.needConf(), low = !(Number(w.conf) >= need0);
    let rpW = null, wmno0 = 0, guard = { size_multiplier: w.guardMult ?? 0.5, premortem: '' }, ace = { decision: 'BUY', confidence: Math.max(w.conf ?? 0, need0), ...(low ? { noCal: true } : {}) };
    if (w.approved) rpW = w.rp?.o && w.rp.f ? w.rp : null; // 📝🛡 v226.9 검사: 회의에서 결재받은 작전도 계획서 채점 (예전엔 빠져 표본이 줄고 치우침)
    if (w.approved) this.ui.say('BLITZ', `⚡ ${w.name} 작전 조건 도착 (${px.toLocaleString()}원)! 회의에서 이미 리스크 팀 검토·승우 결재를 받은 가격이라 바로 삽니다.`);
    else {
      { const ao = aiMeetOut(this.st.day, this.cfg); if (ao) { this.ui.say('GUARD', `⚡ ${w.name}: ${ao}이라 AI 결재를 못 받아 접습니다.`); J.addOutcome('block'); return 'block'; } } // 🔧 v199
      const head = `⚡ ${w.name} 작전 조건 도착 (${px.toLocaleString()}원)! 규정대로 리스크 팀 검토 → 승우(AI 대표) 결재를 받고 ${this.waitBuyWord()}.`;
      const lines = [{ who: 'BLITZ', text: head }];
      this.ui.say('BLITZ', head);
      const wmno = this.mNew(); wmno0 = wmno; // 🧾 v226.11 대기 작전 결재도 회의 번호
      const io = { say: (a, t) => { lines.push({ who: a, text: t }); this.ui.say(a, t); }, busy: (a, on) => this.ui.busy(a, on), note: (a, n) => this.ui.note?.(a, wmno && n && typeof n === 'object' ? { ...n, sid: mTag(wmno) } : n) };
      const ph = this.ph();
      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: teamWeights(this.cfg), agentLessons: a => J.agentLessons(a), agentRules: a => activeRules(a), talkLines: this.talkLines(), needConf: this.needConf(), btc15: this.btc15(), day: this.st.day, openCount: this.st.positions.length, zenOff: true }; // 📝 v229 zenOff: 리스크 팀 Haiku + 코드 바닥
      let r = null;
      try { r = await waitReview(this.llm, ctx, w, pick, plan, io); }
      catch (e) { // 결재를 못 받으면 사지 않음 (충전금 부족이면 회의도 쉼)
        if (isCreditErr(e)) this.creditOut();
        else this.ui.say('BLITZ', `⚡ ${w.name}: 결재 중 문제가 생겨 작전을 접습니다: ${this.fail(e).message}`);
        J.addOutcome('waiterr'); return 'waiterr';
      }
      finally { S.append('meetings', { at: Date.now(), ...(wmno ? { no: wmno } : {}), name: `${w.name} 대기 작전 결재`, decision: r?.decision || 'HOLD', lines }); }
      J.recordPrediction({ at: new Date().toISOString(), market: w.market, name: w.name, price: px, verdict: r.decision, conf: r.confidence, src: 'ACE', horizonH: this.horizonH() });
      if (r.decision !== 'BUY') { this.ui.say('BLITZ', `⚡ ${w.name}: 승우(AI 대표) 결재가 안 나서 작전을 접습니다.`); J.addOutcome('waitno'); return 'waitno'; }
      if (r.plan?.stop_price > 0 && r.plan?.target_price > 0) plan = r.plan; // 🛡 v229 리스크 팀이 고친(좁힌) 계획 (서진 다시 계획 포함)
      else if (r.views?.NEUT?.replan) plan = r.views.NEUT.replan; // 🔧 v226.16 서진: 지금 비용으로 성안이 다시 세운 계획
      // 결재 받는 동안 가격이 또 움직였을 수 있음 → 추격 한도를 지금 가격으로 다시 확인 (돌파 +0.5%, 눌림 반등 한도)
      const [t2] = await this.api.ticker(w.market).catch(() => []);
      const p2 = +t2?.trade_price, lim = w.kind === 'breakout' ? w.entry * (1 + SCALP.chasePct / 100) : w.entry * (1 + BOUNCE.maxAbovePct / 100);
      if (p2 > lim) { this.ui.say('GUARD', `⚡ ${w.name}: 결재받는 사이 ${p2.toLocaleString()}원까지 올라 ${w.entry.toLocaleString()}원 작전의 추격 한도(+${w.kind === 'breakout' ? SCALP.chasePct : BOUNCE.maxAbovePct}%)를 넘었어요. 쫓아 사지 않고 접습니다.`); J.addOutcome('waitchase'); return 'waitchase'; }
      guard = { size_multiplier: r.size_multiplier, premortem: r.premortem || '', ...(r.views ? { team: r.views } : {}) };
      rpW = r.rp || null;
      ace = { decision: 'BUY', confidence: r.confidence, ...(/^[clmhx]$/.test(r.aT || '') ? { aT: r.aT } : {}) }; // 🧠 v226.34 대기 작전 결재 깊이도 거래로
    }
    if (w.dwl) guard.size_multiplier = +((+guard.size_multiplier || 1) * AL.AI.dip.k).toFixed(3); // 🚀⑥ 그림자에서 증명된 눌림 대기 실전 ×0.5 (🔧 v228.31 검사: 결재받은 길도)
    const it = x => x ? { items: [x] } : { items: [] };
    const res = {
      market: w.market, name: w.name, pick, regime: w.regime, ...(Number.isFinite(w.need) ? { need: w.need } : {}), decision: 'BUY',
      plan, guard, ace,
      zen: { thesis: w.zen?.thesis || '', invalidation: w.zen?.invalidation || '', key_evidence: w.zen?.key_evidence || [] },
      debate: [{ who: 'BULL', text: w.bull }, { who: 'BEAR', text: w.bear }],
      analysts: { t: it(w.views.t), d: it(w.views.d), n: it(w.views.n), l: it(w.views.l), v: it(w.views?.v) },
      via: w.kind === 'breakout' ? 'wbreak' : 'wait', lessonIds: w.lessonIds || [], ...(w.dw ? { dw: w.dw } : {}), ...(wmno0 ? { mno: wmno0 } : {}), // 🧾 결재 회의 번호 (이미 결재된 작전은 없음) // ⏱ dw: 회의 중 오른 코인 기다리기 작전 (짝 채점)
      // 📊 작전을 만든 회의 점수 · ⭐ 추가 매수 배수를 그대로 (바로 샀을 때와 같은 크기 규칙)
      ...(Number.isFinite(w.meetTotal) ? { meetTotal: w.meetTotal } : {}), ...(w.sizeX ? { sizeX: w.sizeX } : {}), ...(w.gray ? { gray: 1 } : {}), // 🌫 회색 구간 후보의 작전도 크기 ×0.5
      ...(Number.isFinite(w.cnD) ? { cnD: w.cnD, cnK: w.cnK } : {}), ...(w.parts ? { parts: w.parts } : {}), ...(w.od ? { od: 1, og: w.og ? 1 : 0 } : {}), ...(w.cf0 ? { cf0: w.cf0 } : {}), ...(Number.isFinite(w.cnV) ? { cnV: w.cnV } : {}), // 🗳 v226.12 // 🎚 v196 // 🗣 v188 od/og (관문 다시 봄 · ✖ 빼기 · 그림자 카드) // 🔧 v183 🤝 의견 갈림 ×0.5 · 직원 의견 일치도도 작전에 따라감
      ...(rpW ? { rp: rpW } : {}), // 📝🛡 v226.9 대기 작전 계획서 (승우 결재를 받은 작전만)
      ...(w.dwl ? { ai: { dw: 1 } } : {}), // 🚀⑥ 일지 꼬리표 (자동 되돌리기 채점)
    };
    const tag = (await this.propose(res)) || 'buy';
    J.addOutcome(tag === 'buy' || tag === 'probe' ? 'wait' + tag : tag);
    return tag;
  }

  // ⭐ 2등 추가 매수: 바로 사는 모드에서만, 보유 자리 1개 이상 + 하루 손실 여유(1회 위험 금액 이상)가 남아 있을 때
  // more: 아직 안 산 매수가 몇 건 더 있는지 (회의 중엔 1등 몫 1)
  // ⭐ 추가 매수 가능? 안 되면 이유(문자), 되면 ''. win: 이번 회의 1등 코인(아직 안 산 상태면 그 몫 1자리·1회를 미리 셈)
  //  1등이 이미 들고 있는 코인(🚩 선발대가 먼저 샀거나 ➕ 가진 코인 추가)이면 자리를 또 세지 않음. 선발대 채우기는 거래 횟수도 안 늘어남
  extraWhy(win = null, pending = true) {
    if (this.cfg.extraBuy === false || this.cfg.mode === 'hand' || !(this.autoOn || this.scalpAuto)) return '오토 모드가 아님';
    const held = pending && !!win && this.st.positions.some(p => p.market === win);
    const scouted = held && this.st.positions.some(p => p.market === win && p.scout);
    const slots = new Set(this.st.positions.map(p => p.market)).size + (pending && !held ? 1 : 0) + 1; // 🤝 v228.32 코인 수 (같은 코인 두 몫은 한 자리)
    if (slots > this.cfg.maxOpen) return `동시 보유 한도(${this.cfg.maxOpen}개)`;
    const trades = this.st.day.trades + (pending && !scouted ? 1 : 0) + 1;
    if (trades > this.cfg.maxTradesPerDay) return `오늘 매수 한도(${this.cfg.maxTradesPerDay}회, 지금 ${this.st.day.trades}회)`;
    { const aw = this.autoWhy(pending && !scouted ? 1 : 0); if (aw) return aw; } // 🤖 v209
    const eq = this.equity(), base = this.st.day.startEquity || eq;
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.dayUnreal();
    if (lossLeft < eq * this.cfg.riskPerTradePct / 100) return `오늘 손실 여유 부족(남은 ${Math.max(0, Math.round(lossLeft)).toLocaleString()}원 < 한 번 손절 ${Math.round(eq * this.cfg.riskPerTradePct / 100).toLocaleString()}원)`;
    return '';
  }
  extraOk(more = 1, win = null) { return !this.extraWhy(win, more > 0); }
  // 🤖 v209 오토 모드 한도: 매수 횟수(more: 아직 안 산 몫) · 고른 코인 → 안 되면 이유 ('' 이면 됨). 모든 자동 매수 길이 주문 직전에 봄
  autoWhy(more = 0, market = '') {
    const au = this.st.auto;
    if (!au?.on) return '';
    if (au.maxBuys && (au.bought || 0) + more >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (market && au.coins?.length && !au.coins.includes(String(market).replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    return '';
  }
  // 💰 회의 결론대로 사기: 1등(또는 ⏱ 타이밍 맛보기) → 샀으면 ⭐ 추가 매수. 회의 결과(outcomes)는 사는 시도마다 한 번씩
  //  ↪ 1등이 매수로 결론 났는데 코드 점검(부검 규칙·금액·수수료)에만 걸렸으면, 같은 회의에서 심사를 통과한 ⭐ 후보를 1등 대신 평소 크기로 (AI 추가 0원)
  async buyStep(res, meet, tp = null) {
    // 🔍 다인이 승우 결재 전에 거른 후보: 매수 직전 거부권(inspNo)처럼 같은 가격 30분은 다시 안 봄
    for (const r of [res, ...(res.others || [])]) if (r?.reason === 'insp') try { this.noAgain(r.pick, 'insp'); } catch { /* 기억 못 해도 그대로 */ }
    const out0 = res.decision === 'BUY' ? (await this.propose(res)) || 'buy' : tp ? await this.timingProbe(tp) : res.reason || 'zen';
    let out = out0, main = res, extras = res.extras || [];
    if (res.decision === 'BUY' && (CODE_VETO.includes(out0) || out0 === 'insp') && extras.length) { // 🔍 다인 매수 직전 거부도: 그 후보만 빼고 회의실이 고른 다음 후보는 그대로 (다인은 더 사게 하지 않음)
      J.addOutcome(out0, meet);
      const { extra, sizeX, ...x } = extras[0];
      main = { ...x, via: x.via || this.viaFor(x.market) }; extras = extras.slice(1);
      this.ui.say('GUARD', `↪ ${res.name}은 ${out0 === 'insp' ? '🔍 감사관 다인이 막아서' : '코드 점검에 걸려서'}, 같은 회의에서 심사를 통과한 ${main.name}을 대신 삽니다.`);
      out = (await this.propose(main)) || 'buy';
    }
    // 🔬⏳ 1등이 눌림·확인 대기면 지금 'buy'로 세지 않고, 사거나 취소될 때 한 번만 셈 (closeAsk)
    const pw = this.st.pending;
    if ((out === 'buy' || out === 'probe') && pw?.market === main.market && (pw.dip || pw.confirm)) { pw.meet = meet; this.save(); }
    else J.addOutcome(out, meet);
    const xs = [];
    if (out === 'buy') for (const x of extras) { const xo = await this.proposeExtra(x, meet); if (xo) xs.push({ m: x.market, r: xo }); }
    if (res.decision === 'BUY') this.planReMeet(res, out0);
    try { this.meetOut = { at: Date.now(), m: main.market, r: out, ...(main !== res ? { m0: res.market, r0: out0 } : {}), ...(xs.length ? { x: xs } : {}), ...(tp && res.decision !== 'BUY' ? { t: 1, m: tp.market } : {}) }; } catch { /* 🔍 v223 그림만 */ }
    return out;
  }
  // ⭐ 1등이 눌림·확인 대기 주문을 걸어 뒀으면 추가 매수가 그 주문을 덮어쓰지 않게 건너뜀 (매수로 안 셈)
  extraBusy(x) {
    const p = this.st.pending;
    if (!p || p.status === 'done') return false;
    this.ui.say('GUARD', `⭐ ${x.name} 추가 매수는 ${p.name} 주문이 아직 대기 중이라 건너뜁니다.`);
    return true;
  }
  async proposeExtra(x, meet) {
    if (this.extraBusy(x)) return;
    const why = x.mj ? this.mjWhy([]) : this.extraWhy(null, false); // 🧾 v202 여러 코인 결재: ⭐ 추가 매수 설정과 따로 (자리·하루 한도·손실 여유는 같이 셈)
    if (why) { this.ui.say('GUARD', `${x.mj ? '🧾' : '⭐'} ${x.name} 추가 매수는 ${why} 때문에 건너뜁니다.`); return 'block'; }
    this.ui.say('GUARD', x.mj ? `🧾 ${x.name}도 같은 회의 결재를 통과했습니다. 평소 크기로 삽니다.` : `⭐ ${x.name}도 심사를 통과했습니다. 추가 매수라 평소의 ${Math.round(EXTRA.size * 100)}% 크기로 삽니다.`);
    const out = await this.propose({ ...x, via: x.via || this.viaFor(x.market) });
    if (out !== 'busy') J.addOutcome(out || 'buy', meet);
    return out || 'buy'; // 🔍 v223 합의 카드에만 (그림)
  }

  // ⭐ 가산점 스위치 (하나뿐인 기준): ⚙ 가산점 켬 + ⭐ 점수대 성적이 플러스이고 기준 근처보다 나음(scoreBands, ⭐ 15건 전엔 켜 둠).
  //  꺼지면 ⭐ 전용 기능(빠른 길·확신 −5·전액 크기·2등 추가 매수·재회의·선발대·타이밍 맛보기)이 다 쉬고, ⭐ 성적이 돌아오면 자동으로 다시 켜짐.
  //  점수판 채점(TEAM 예측)은 사든 안 사든 계속 남아서 다시 켜질 근거가 쌓임
  //  📏 v169: ⚙ passBrake 자동이면 ⭐ 두 번째 끄기(⭐ 후보 날짜 평균 ≤ 0)도 봄 · 한 번 꺼지면 새 날짜 증명 뒤에만 다시 켬 (scorebar.js starGate)
  //   예전 규칙이 끄면 그 순간 잠금 (끄기는 예전보다 쉬워지기만 함)
  // 🔧 v183: 관문(🎯 · 🏆 · 🤝 가점)으로 들어온 기준 아래 후보인데, 매수 직전에 그 관문이 실전으로 안 열려 있으면 이유 ('' 이면 됨)
  gateGone(res) {
    const off = f => { try { return typeof f === 'function' && !f.call(this); } catch { return true; } };
    if (res?.pkIn && off(this.pickLive)) return '🏆 토너먼트 우승 방식이 회의 중에 꺼지거나 닫힘';
    if (res?.evIn && !res.pkIn && off(this.evLive)) return '🎯 기대 수익 관문이 회의 중에 꺼지거나 닫힘';
    if (res?.cbIn && off(this.cnbLive)) return '🤝 합의 가점이 회의 중에 꺼지거나 닫힘';
    if (res?.bigIn && off(this.bigLive)) return '🐘 큰 코인 4시간 길이 회의 중에 꺼지거나 닫힘';
    if (res?.od && res.og === 0 && this.cfg.openDebate === false) return '🗣 토론 항상 열기가 회의 중에 꺼짐'; // 🗣 v188 옛 관문이면 토론 안 갔을 후보
    return '';
  }
  starOn() {
    const old = J.strongOn(this.cfg);
    if (!old && this.cfg.strongBonus !== false) try { SB.starLatch(this.cfg); } catch { /* 잠금 기록 실패는 예전 규칙대로 */ }
    try { return SB.starGate(this.cfg, old); } catch { return old; }
  }
  // 🛑 통과 구간 브레이크: 회의에 넘기는 올린 기준 (⚙ 자동일 때만 add > 0 · 실패하면 기본 기준)
  barOf() { try { return SB.brakeOf(this.cfg); } catch { return {}; } }
  // 📏 하루 요약 · 하루 한 번 브레이크·⭐ 확인 (10분마다 · 오늘 확인을 마쳤으면 바로 끝 · 어떤 오류도 매매로 안 넘어옴)
  barTick(now = Date.now()) {
    if (now - (this.barPolled || 0) < SB.BAR.everyMin * 60e3) return null;
    this.barPolled = now;
    let r = null;
    try { r = SB.barTick(this.cfg, now, { oldOn: () => J.strongOn(this.cfg) }); } catch { return null; }
    for (const c of r?.changes || []) {
      const t = SB.changeText(c);
      if (c.mode === 'auto') this.ui.say('VIBE', t); else this.log(/^g/.test(c.kind) ? `${t}${c.kind === 'gopen' ? '' : ' (그림자)'}` : `${t} (그림자: 실제 기준은 그대로)`, 'VIBE'); // 🌫 회색 구간 그림자 문구는 changeText 가 직접
    }
    if (r?.star) { const t = SB.starText(r.star); if (r.star.mode === 'auto') this.ui.say('ZEN', t); else this.log(`${t} (그림자: 실제 ⭐는 예전 규칙대로)`, 'ZEN'); }
    return r;
  }
  // 🔁 예약해 둔 고득점 재회의를 때가 되면 엶. 너무 늦었거나 · 그사이 샀거나 · 그사이 ⭐ 가산점이 꺼졌으면 접음
  //  돌려줌: 'meet' (열었음) · 'stale' · 'held' · 'staroff' · null (예약 없음·아직·바쁨)
  async dueReMeet(now = Date.now()) {
    const rm = this.st.reMeet;
    if (!rm || now < rm.at || this.busy || this.st.pending) return null;
    this.st.reMeet = null; this.save();
    if (now - rm.at > REMEET.staleMin * 60e3) { this.log(`🔁 ${rm.name} 재회의는 시간이 너무 지나 접습니다.`); return 'stale'; }
    if (this.st.positions.some(p => p.market === rm.market)) { this.log(`🔁 ${rm.name}은 그사이 샀으니 재회의는 안 합니다.`); return 'held'; }
    if (!this.starOn()) { this.log(`🔁 ${rm.name} 재회의는 그사이 ⭐ 가산점이 꺼져 접습니다.`); return 'staroff'; }
    await this.earlyMeet({ kind: 'remeet', focus: [{ market: rm.market, name: rm.name }], who: 'ZEN', text: `🔁 ${rm.name}: 아까 점수 ${rm.total}점(기준 ${rm.need}점)으로 압도적이었는데 결론이 애매했어요(${rm.why}). 새 자료로 한 번 더 회의합니다.` });
    return 'meet';
  }
  // 🔁 고득점 재회의 예약: 회의 점수 기준 +1.5 이상인데 사지 않았고, 이유가 애매(판정 관망·확신 조금 부족·리스크 팀 크기만 줄임)하면
  //  REMEET.afterMin 분 뒤 그 코인만 한 번 더. 같은 코인은 REMEET.coolMin 분에 한 번, 재회의 결과로는 또 안 함 (⭐ 가산점 꺼지면 안 함)
  // 🔁 이 코인이 이번 회의 뒤 재회의 대상이 될 수 있나 (회의 중 대기 작전을 걸지 말지 정할 때)
  willReMeet(market, total, need) {
    if (!isScalp(this.cfg) || this.cfg.reMeet === false || this.via === 'remeet') return false;
    if (!(total >= need + J.STRONG.margin) || !this.starOn()) return false;
    return Date.now() - ((this.st.reMeetDone || {})[market] || 0) >= REMEET.coolMin * 60e3;
  }
  planReMeet(res, out) {
    if (!isScalp(this.cfg) || this.cfg.reMeet === false || this.via === 'remeet' || !res?.board?.length) return;
    if (['buy', 'probe', 'timing'].includes(out)) return;
    const b = res.board.find(x => !x.ai0) || res.board[0], need = needOf(res);
    if (b.od && (res.odSkip?.includes(b.market) || ![res, ...(res.others || [])].some(x => x?.market === b.market))) return; // 🗣 v188 토론 항상 열기: 심사 안 한(♻·순위 밖) 1등은 재회의 안 함 (다른 후보 판정으로 예약하지 않게)
    if (res.pskip?.some(x => x.market === b.market)) return; // 🚦 v183 토론 전에 거른 1등: 심사 안 했으니 재회의도 안 함 (다른 후보의 판정으로 예약하지 않게)
    if (res.lcut?.some(x => x.market === b.market)) return; // 🤖 v226.32 코드 점수 1점 이하라 AI 안 부른 1등도 재회의 안 함 (심사 안 했으니)
    if (!((Number.isFinite(b.suD) ? b.total - b.suD : b.total) >= need + J.STRONG.margin) || b.pre || b.ai0 || !this.starOn()) return; // 🔧 v195 검사: 📐 차트 단타 몫(suD) 빼고
    const r = [res, ...(res.others || [])].find(x => x?.market === b.market) || res;
    if (r.od && r.og === 0) return; // 🗣 v188 옛 관문 밖 후보는 ⭐ 재회의 없음 (⭐ 지름길 안 씀)
    if (this.inspHeld(r)) return; // 🔍 다인이 승우 결재 전에 거른 코인 · 증명된 '안 사기'·'🪝 대기' 코인은 재회의 안 함 (예전: 승우 매수 → 거부권이라 재회의 없음 · 관망 → 재회의 → 둘 중 적은 쪽)
    const zen = r.zen?.verdict, ace = r.ace;
    const why = out === 'conf' ? `매수 확신 ${ace?.confidence}%가 기준에 조금 못 미침`
      : zen === 'HOLD' ? (r.zen?.dain ? '다인 계획이 관망' : '도현 판정이 관망') : ace?.decision === 'HOLD' ? '승우 최종이 관망' : '';
    if (!why || zen === 'AVOID' || ace?.decision === 'AVOID') return;
    // 리스크 팀 둘 이상이 데이터로 반대한 보류는 애매한 게 아님 → 다시 회의 안 함 (AI 비용 아낌)
    if (ace?.decision === 'HOLD' && Object.values(r.guard?.team || {}).filter(v => v?.approve === false).length >= 2) return;
    if (out === 'conf' && ace?.confidence < this.needConf() - REMEET.confGap) return;
    const done = this.st.reMeetDone || {};
    if (Date.now() - (done[b.market] || 0) < REMEET.coolMin * 60e3) return;
    done[b.market] = Date.now(); this.st.reMeetDone = Object.fromEntries(Object.entries(done).filter(([, t]) => Date.now() - t < REMEET.coolMin * 60e3));
    this.st.reMeet = { market: b.market, name: b.name, total: b.total, need, why, at: Date.now() + REMEET.afterMin * 60e3 };
    // 재회의는 회의실만: 아까 애널리스트 자료(그 코인 것만)를 들고 감 (앱을 다시 열면 없음 → 그땐 전체 회의)
    const only = rep => ({ summary: '', ...(rep || {}), items: (rep?.items || []).filter(i => i.market === b.market), reused: true });
    const an = res.analysts || {};
    this.reMeetPrior = an.t && an.v ? { market: b.market, an: { t: only(an.t), d: only(an.d), n: only(an.n), l: only(an.l), v: { ...an.v, reused: true }, k: an.k ? only(an.k) : null } } : null;
    // 재회의할 코인에 걸어 둔 대기 작전(눌림·돌파 가격 오면 사기)은 취소: 재회의 결론만 따름
    const had = (this.st.waits || []).some(w => w.market === b.market);
    if (had) { for (const w of this.st.waits) if (w.market === b.market) waitEnd(w.wl, 'rm'); this.st.waits = this.st.waits.filter(w => w.market !== b.market); } // ⏳ 결과: 재회의로 취소
    this.save();
    this.ui.say('ZEN', `🔁 ${b.name} 점수 ${b.total}점이 압도적인데 결론이 애매해요(${why}). ${REMEET.afterMin ? `${REMEET.afterMin}분 뒤` : '바로'} 새 자료로 한 번 더 회의합니다.${had ? ' 걸어 둔 대기 작전은 취소하고 재회의 결론만 따릅니다.' : ''}`);
  }
  // ⭐ 고득점 매수인가: ⚡스캘핑 · 회의 점수 기준 +1.5 이상 · 맛보기·추가·선발대 채우기 아님
  highScore(res, probe, scoutPos) {
    if (!isScalp(this.cfg) || probe || scoutPos || res.sizeX || !res.board?.length) return false;
    const b = res.board.find(x => x.market === res.market);
    return !!b && Number.isFinite(b.total) && (Number.isFinite(b.suD) ? b.total - b.suD : b.total) >= needOf(res) + J.STRONG.margin; // 🔧 v195 검사: ⭐ 고득점은 📐 차트 단타 몫(suD) 빼고
  }
  // ✂ 나눠 사기 나머지: 10분 뒤 산 가격 위에서 버티면 더 사고(손절·목표·점검 시계는 그대로), 아니면 접음
  async splitFill(pos, px) { return this.buyLock(() => this.splitFillNow(pos, px)); } // ⚡ 매수 잠금 (engine-fast.js): 도는 동안 빠른 돌파는 안 삼
  async splitFillNow(pos, px) {
    const sp = pos.split; delete pos.split; this.save();
    if (!(px >= pos.entry)) { this.ui.say('BLITZ', `✂ ${pos.name}: ${SPLIT.afterMin}분 뒤 ${((px / pos.entry - 1) * 100).toFixed(2)}%로 산 가격 아래라 나머지는 안 삽니다 (손실이 작게 끝남).`); return; }
    if (px <= pos.stop) return;
    if (pos.fd && (px - pos.stop) / px * 100 > capOf(this.cfg) + 1e-9) { this.ui.say('GUARD', `✂ ${pos.name}: 나머지를 지금 값에 사면 손절선까지 손실 한도(${capOf(this.cfg)}%)를 넘어 안 삽니다.`); return; } // 🔧 v196 검사: 📐 자리 보유
    if (this.fastIn && !(await this.fastDone())) { this.ui.say('GUARD', `✂ ${pos.name}: ⚡ 빠른 돌파 매수 주문이 끝나지 않아 나머지는 안 삽니다.`); return; }
    if (this.codeIn && !(await this.codeDone())) { this.ui.say('GUARD', `✂ ${pos.name}: 📢📦 코드 매수 주문이 끝나지 않아 나머지는 안 삽니다.`); return; } // 🔧 v204 검사
    if (this.csIn && !(await this.csDone?.())) { this.ui.say('GUARD', `✂ ${pos.name}: ⚡ 차트 신호 매수 주문이 끝나지 않아 나머지는 안 삽니다.`); return; } // ⚡ v205
    const block = this.block(this.ph(), pos.market, pos, true);
    if (block) { this.ui.say('GUARD', `✂ ${pos.name} 나머지 매수는 막았습니다: ${block}`); return; }
    const cash = await this.broker.cashKRW(this.st);
    if (this.addBlocked(pos)) { this.ui.say('GUARD', `✂ ${pos.name}은 파는 중이라 나머지는 안 삽니다.`); return; }
    if (pos.adding || this.dcaBusy?.has(pos.id)) { this.ui.say('GUARD', `✂ ${pos.name}은 지금 다른 길로 더 사는 중(➕·🐘)이라 나머지는 안 삽니다.`); return; } // 🔧 v209 두 추가 매수가 함께 코인 한도를 넘지 않게 (남의 adding 표시도 안 지움)
    const room = Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100 - pos.cost); // 🔧 v209 기다린 뒤 지금 보유 금액으로
    const krw = Math.floor(Math.min(sp.rest, room, cash * 0.995));
    if (krw < SPLIT.minKRW) return;
    this.breaker.recordToolUse('FIRM', 'order', { market: pos.market, side: 'bid' });
    const targetPct = pos.target > 0 ? (pos.target / pos.entry - 1) * 100 : sp.stopPct * SCALP.targetMult;
    pos.adding = true; // 사는 동안 손절이 나면 일부만 팔지 않고, 다 산 뒤 전부 팖
    try {
      const f = await this.broker.buy(this.st, pos.market, krw, px, { posId: pos.id, stopPct: sp.stopPct, targetPct, scalp: !!pos.scalp, name: pos.name, via: pos.via });
      delete pos.adding;
      noteFill(pos.market, 'buy', px, f); // 🔬 v200 체결 기록 (예전 📏 포함)
      const cur = this.liveOf(pos);
      if (!cur) { this.orphanBuy(pos, f, sp.stopPct, targetPct); return; }
      pos = cur;
      const qty = pos.qty + f.qty, entry = (pos.entry * pos.qty + f.avg * f.qty) / qty;
      Object.assign(pos, { qty, entry, cost: pos.cost + f.cost, origCost: (pos.origCost || pos.cost) + f.cost, origQty: (pos.origQty || pos.qty) + f.qty, splitDone: true });
      if (pos.fd) pos.fd.hard = splitHard(pos, stopCapOf(this.cfg)); /* 🔧 v196 💪 손절 규칙은 고정 한도 (매수 강도·가뭄 완화 안 탐) */ // 🔧 v196 검사: 평균 단가가 올랐으니 🪤 비상 손절선도 새 평균 × (1 − 손실 한도) 위로 (한도보다 더 잃지 않게)
      this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 v196 🔧 검사: 나머지 매수도 삼 */ }
      this.ui.say('BLITZ', `✂ ${pos.name} ${SPLIT.afterMin}분 동안 버텨서 나머지 ${Math.round(f.cost).toLocaleString()}원을 더 샀습니다. 평균 ${Math.round(entry).toLocaleString()}원 · 손절선 ${Math.round(pos.stop).toLocaleString()}원 그대로.`);
      this.ui.fx('buy');
    } catch (e) { this.ui.say('GUARD', e?.bookSkip ? `✂ ${pos.name} 나머지: ${e.message}` : `✂ 나머지 매수 실패: ${this.fail(e).message}`); } // 📖 v200 넓은 호가로 안 삼 (실패 아님)
    finally { delete pos.adding; }
  }
  // ➕✂ 더 사기 전에: 파는 중(매도·매도 회의)이거나 이미 정리됐으면 사지 않음
  addBlocked(pos) { return this.closing?.has(pos.id) || this.sellBusy?.has(pos.id) || !this.st.positions.includes(pos); }
  // 사는 동안 설정 저장으로 상태가 다시 읽혔으면 같은 id 포지션에 합침. 없으면 null
  liveOf(pos) { return this.st.positions.includes(pos) ? pos : this.st.positions.find(x => x.id === pos.id) || null; }
  // 더 사는 사이 원래 포지션이 정리됐으면: 산 양을 새 포지션으로 기록하고 다음 점검에 바로 팖 (손절 없이 남지 않게)
  orphanBuy(pos, f, stopPct, targetPct) {
    // 🔧 v178: 정리용 포지션은 orphan 표시 · ✖ 조합(cb·cbx)은 안 옮김 (하루 ×1.5 횟수·연속 손실에 두 번 세지 않게)
    const stop = f.avg * (1 - stopPct / 100), why = pos.sellAgain?.why || pos.closedWhy || 'stop';
    this.st.positions.push({ id: uid(), auto: true, scalp: !!pos.scalp, market: pos.market, name: pos.name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target: f.avg * (1 + targetPct / 100), openedAt: Date.now(), mode: pos.mode || this.cfg.mode, conf: pos.conf ?? null, probe: false, via: pos.via || 'meet', thesis: pos.thesis, regime: pos.regime ?? null, sit: pos.sit || [], lessonIds: [], ...styleFields(pos.exitStyle), ...(pos.xp ? { xp: 1 } : {}), orphan: 1, sellAgain: { why, at: 0 } });
    this.save();
    this.ui.say('WATCH', `${pos.name} 더 사는 사이 원래 포지션이 정리돼서, 방금 산 ${Math.round(f.cost).toLocaleString()}원어치도 바로 팝니다.`);
  }
  // 💾 결과를 모르고 남은 실전 주문 정리 (앱이 주문 중에 꺼졌거나 확인이 실패): 매수는 늘어난 잔고만큼 포지션으로, 매도는 그 포지션을 다시 팖(먼저 잔고로 확인)
  async settleIntents() {
    if (this.cfg.mode !== 'live' || !this.broker.leftover || this.settling || S.roWatch() || this.roOn) return; // 🔧 v183 🪟 보기만 창은 안 맞춤 (이어받기는 roTick 이 다시 읽은 뒤 부름)
    this.settling = true;
    try {
      for (const it of this.broker.leftover(this.st)) {
        if (!(this.st.orderIntents || []).some(x => x.id === it.id)) continue; // 그사이 매도가 이미 확인한 기록
        if (it.side === 'ask') {
          const pos = this.st.positions.find(p => p.id === it.posId);
          if (!pos) this.broker.drop(this.st, it);
          else if (!pos.sellAgain) { // 절반 매도(회의 절반·절반 익절)였으면 다시 팔 때도 그 비율만
            const frac = pos.qty > 0 && it.qty < pos.qty * 0.999 ? it.qty / pos.qty : 1;
            pos.sellAgain = { why: it.reason || 'stop', at: 0, ...(frac < 1 ? { frac } : {}) }; this.save();
          }
          continue;
        }
        if (this.broker.busy?.() || this.closing?.size) continue; // 다른 주문·매도가 도는 중이면 잔고가 섞임 → 다음 확인 때
        const [t] = await this.api.ticker(it.market).catch(() => []), old = isOldIntent(it), s0 = this.broker.seq?.();
        let f;
        try { f = await this.broker.reconcileBuy(it, +t?.trade_price || it.price); } catch { continue; } // 다음에 다시
        if (this.broker.seq?.() !== s0 || this.broker.busy?.() || this.closing?.size) continue; // 확인하는 사이 주문이 났으면 결과는 버리고 기록은 남김
        this.broker.drop(this.st, it);
        const name = it.name || it.market.slice(4);
        if (!f && old) { this.ui.say('GUARD', `💾 ${name}: 결과를 모르던 지난 매수를 빗썸 주문 목록에서 찾지 못해 기록만 지웠어요. 그사이 잔고가 늘었다면 빗썸 앱에서 확인해 주세요 (앱은 팔지 않습니다).`); continue; }
        if (!f) { this.log(`💾 ${name}: 결과를 모르던 매수는 잔고를 보니 사지지 않았습니다`); continue; }
        const stopPct = it.stopPct > 0 ? it.stopPct : SCALP.stopMax, targetPct = it.targetPct > 0 ? it.targetPct : stopPct * SCALP.targetMult;
        const stop = f.avg * (1 - stopPct / 100), target = f.avg * (1 + targetPct / 100);
        // 🔧 v222 더 사기(➕·✂·🐘)였고 그 보유가 아직 있으면 새 보유를 만들지 않고 그 보유에 합침 (한 코인 한 보유 · 손절선은 안 내림)
        const host = it.posId ? this.st.positions.find(p => p.id === it.posId && p.market === it.market) : null;
        if (host) {
          const qty = host.qty + f.qty, entry = (host.entry * host.qty + f.avg * f.qty) / qty;
          Object.assign(host, { qty, entry, cost: host.cost + f.cost, origCost: (host.origCost || host.cost) + f.cost, origQty: (host.origQty || host.qty) + f.qty });
          if (host.ssp?.live && ['buy', 'unk'].includes(host.ssp.st)) { Object.assign(host.ssp, { st: 'done', q: f.avg, k2: Math.round(f.cost), at2: Date.now() }); if (host.ssp.tp > 0) host.target = entry * (1 + host.ssp.tp / 100); if (host.fd) host.fd.hard = splitHard(host, stopCapOf(this.cfg)); } // 🔧 v226.26 고침 1: ✂ 나머지 반이 결과를 모르던 주문이었음 → 다 삼 (다시 안 삼 · 손절선 그대로)
          else if (host.ssp?.live && host.ssp.st === 'wait') { this.sspEnd?.(host, 'add'); host.ssp.x = 1; } // 다른 더 사기가 합쳐짐 → ✂ 나머지는 안 삼 · 짝 줄 안 씀
          this.save();
          this.ui.say('WATCH', `💾 ${name}: 결과를 모르던 더 사기가 잔고에 있어요. 원래 보유에 ${Math.round(f.cost).toLocaleString()}원어치를 합칩니다 (손절선 ${Math.round(host.stop).toLocaleString()} 그대로).`);
          continue;
        }
        const x = it.x && typeof it.x === 'object' && !Array.isArray(it.x) ? it.x : {}; // 🔧 v222 길이 붙인 매도 규칙 (🎯 데스크 30분·본전 등) · 길 이름 · 표시
        this.st.positions.push({ ...x, id: uid(), auto: true, scalp: !!it.scalp, market: it.market, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: it.at > 0 && it.at <= Date.now() ? it.at : Date.now(), mode: 'live', conf: null, probe: false, thesis: '💾 결과를 모르던 매수를 잔고로 확인', regime: null, sit: [], lessonIds: [], via: it.via || 'recon', ...(it.via ? { recon: 1 } : {}), ...(it.tag ? { tag: it.tag } : {}) });
        this.save();
        this.ui.say('WATCH', `💾 ${name}: 결과를 모르던 매수가 잔고에 있어요. ${Math.round(f.cost).toLocaleString()}원어치를 손절 ${Math.round(stop).toLocaleString()} · 목표 ${Math.round(target).toLocaleString()}로 지킵니다.`);
      }
    } finally { this.settling = false; }
  }
  // 💾 잔고 비교 (실전, 1분마다): 최근 24시간 거래한 코인의 잔고가 앱 기록 + 원래 가진 양보다 5,000원어치 넘게 많으면 알림.
  //  자동 주문은 없음 (대표님이 직접 가진 코인은 절대 팔지 않음). 같은 코인은 1시간에 한 번
  async balanceCheck(now = Date.now()) {
    if (this.cfg.mode !== 'live') return;
    await this.settleIntents();
    const base = this.st.coinBase || {};
    for (const m of Object.keys(base)) if (now - base[m].at > 7 * 86400e3) delete base[m];
    const ms = Object.keys(base).filter(m => now - base[m].at <= RECON.tradedH * 3600e3);
    if (!ms.length) return;
    const need = ms.filter(m => !(this.prices[m] > 0));
    if (need.length) for (const t of (await this.api.ticker(need).catch(() => [])) || []) if (+t.trade_price > 0) this.prices[t.market] = +t.trade_price;
    const quiet = () => !this.closing?.size && !this.broker.busy?.();
    const seq = this.broker.seq?.();
    if (!quiet()) return;
    const acc = await this.api.accounts();
    if (!quiet() || this.broker.seq?.() !== seq) return; // 그사이 주문이 오갔으면 다음에
    for (const m of ms) {
      const px = this.prices[m], b = base[m];
      if (!(px > 0) || (this.st.orderIntents || []).some(x => x.market === m)) continue; // 결과를 모르는 주문이 있는 코인은 정리된 뒤에
      const have = +((acc || []).find(a => a.currency === m.slice(4))?.balance || 0);
      const own = have - this.st.positions.filter(p => p.market === m && p.mode === 'live').reduce((a, p) => a + p.qty, 0);
      if (own >= 0 && own < b.base) b.base = own; // 대표님이 직접 판 만큼 낮춤
      const extraKRW = (own - b.base) * px;
      if (extraKRW > RECON.alertKRW && now - (b.alertAt || 0) > RECON.alertMin * 60e3) {
        b.alertAt = now;
        this.ui.say('GUARD', `⚠ ${m.slice(4)} 잔고가 앱 기록보다 약 ${Math.round(extraKRW).toLocaleString()}원어치 많아요. 주문 결과를 놓쳤을 수 있으니 빗썸 앱에서 확인해 주세요. 직접 사신 거면 괜찮아요 (앱은 팔지 않습니다).`);
      }
    }
    this.st.coinBase = base; this.save();
  }

  // 🚩➕ 더 사기 대상: 같은 모드로 들고 있는 코인 (직접 주문 모드로 산 건 제외). propose·회의 전 점검이 같이 씀
  heldOf(market) { return this.st.positions.find(p => p.market === market && p.mode === this.cfg.mode && p.mode !== 'hand' && !isCodeLot(p)); } // 🤝 v228.32 코드 몫(CODE_LANES)은 회의가 ➕ 하지 않음 → 회의 승인은 따로 '회의 몫' (lots.js)
  // 🔬 매수 때 숫자 (부검 규칙 입력): 매수 직전(propose)과 회의 전 점검(preVeto)이 같은 값을 씀
  entOf(pick) { try { return { ...entSnap(rkInp(pick, isScalp(this.cfg), { btc15: this.btc15() }), pick), ...(this.cfg.re60 !== false ? this.reOf(pick.market) : {}) }; } catch { return null; } } // 기록용이라 실패해도 매수는 그대로
  mcapKeep() { try { const px = this.polls?.at?.(-1)?.px, ms = Object.keys(px || this.names || {}); return new Set(ms.filter(m => /^KRW-/.test(m)).map(m => m.slice(4))); } catch { return new Set(); } } // 📊 빗썸 원화 코인 기호 (시총 캐시를 짧게)
  // 🧮 숫자 재검사용: 점수판 기록 rk 에 아직 없는 숫자만 더 남김 (있는 키는 그대로 · 실패하면 예전 rk 그대로 · 매매와 무관)
  rkPlus(b, base, snap, reOf = null) { try { const p = snap?.picks?.find(x => x.market === b.market); return p ? { ...base, ...numRk(p, { btc15: base.btc ?? null, btcK: snap.market?.btcKimchi ?? null, reMin: (reOf || (m => this.reOf(m)))(b.market).re ?? null }, base) } : base; } catch { return base; } }
  // 🔁 이 코인을 이 모드에서 마지막으로 판 지 몇 분(re, 180분 넘으면 없음) · 판 이유(reWhy) · 수익(rePct) — 부검 규칙 re60 입력 · ts: 미리 읽은 이 모드 거래 (없으면 일지를 읽음)
  modeTrades() { const mode = this.cfg.mode === 'live' ? 'live' : this.cfg.mode === 'hand' ? 'hand' : 'dry'; return J.trades().filter(t => (t.mode || 'dry') === mode); }
  reOf(market, now = Date.now(), ts = null) { return reLast(ts || this.modeTrades(), market, now) || {}; }
  // 회의 기록 단계용: 거래 일지를 한 번만 읽고 코인마다 기억 (읽기 실패하면 예전처럼 매번 reOf)
  reMemo(now = Date.now()) {
    let ts = null; try { ts = this.modeTrades(); } catch { ts = null; }
    const m = new Map();
    return mk => { if (!m.has(mk)) { let v = {}; try { v = this.reOf(mk, now, ts) || {}; } catch { v = {}; } m.set(mk, v); } return m.get(mk); };
  }
  // 🔁 코드 점검(금액·AI 계획 수수료)에 걸린 코인: 30분 동안 같은 가격이면 회의에 다시 안 올림 (점수와 상관없이). 돌려줌: why
  //  부검 규칙·코드 계획 수수료는 다음 회의 전 점검(preVeto)이 AI 0원으로 다시 보니 기억 안 함
  //  (BTC 15분·체결·호가 차이처럼 몇 분이면 풀리는 조건인데 가격이 그대로라 30분 동안 후보에서 빠지던 것)
  noAgain(pick, why) {
    if (pick?.market && pick.ticker?.price > 0) this.st.recentNo = { ...(this.st.recentNo || {}), [pick.market]: { at: Date.now(), px: pick.ticker.price, atr: pick.f?.atrPct ?? null, ...(suKey(pick.su) ? { su: suKey(pick.su) } : {}), pass: false, code: why } };
    return why;
  }
  // 👻 막힌 매수(부검 규칙·유형 쉼) 기록용: 샀다면 쓸 손절·목표를 매수 직전과 같은 계산(sizePlan)으로. 계획이 없으면 코드 직원 계획
  ghostOf(pick, plan, wide = false) {
    const price = pick?.ticker?.price, scalp = isScalp(this.cfg);
    if (!(price > 0) || !pick.market || this.cfg.mode === 'hand') return null;
    try {
      let pl = plan || blitzPlan(pick, scalp);
      if (wide) pl = widePlan(pl, price)?.plan || pl;
      const sz = sizePlan({ price, plan: pl, atrPct: scalp ? (pick.sf?.m5?.atrPct || pick.sim?.atr5 || 0.4) : pick.f?.atrPct, cfg: this.cfg, equity: 1e7, cash: 1e7, scalp });
      return sz.stopPct > 0 && sz.targetPct > 0 ? { market: pick.market, price, stopPct: sz.stopPct, targetPct: sz.targetPct, mode: this.cfg.mode } : null;
    } catch { return null; }
  }
  // 🔬💸 회의 전 코드 점검 (AI 0원): 매수 직전(propose)과 같은 부검 규칙·수수료 관문에 어차피 걸릴 후보면 { kind, why } (기억 안 함 · 다음 회의 때 다시 0원으로 봄)
  //  체결(tape)이 붙은 뒤 runResearch 가 부름. 가진 코인(🚩·➕)은 propose 처럼 부검 규칙에서 뺌 · 수수료는 코드 직원 계획(성안)으로 계산
  preVeto(pick) {
    const held = this.heldOf(pick.market), price = pick.ticker.price, scalp = isScalp(this.cfg);
    const aut = this.cfg.autopsy !== false && !held, ent = aut ? this.entOf(pick) : null, sit = aut ? J.sitTags(pick) : null, ac = aut ? autCheck({ ent, sit }) : null;
    // 🔬 4번에 1번은 회의로 보냄: AI가 사자고 하면 매수 직전(propose)이 그대로 막고 'AI가 산다고 한' 유령을 남김 (규칙 시험 증거 · 주문은 안 늘어남)
    if (ac?.block && (this.autExplore = (this.autExplore || 0) + 1) % 4) {
      const g = this.ghostOf(pick, null, ac.wide); if (g) addGhost({ ...g, kind: 'skip', pre: 1, ent, sit, ids: ac.ids }); // 👻 카드용 (규칙 시험엔 안 씀)
      return { kind: 'autopsy', why: `부검 규칙: ${ac.block}` };
    }
    if (this.cfg.feeGate === false || this.cfg.codeCrew === false) return null; // AI 성안이 계획을 세우면 회의 전엔 모름
    try {
      const plan = blitzPlan(pick, scalp), wp = ac?.wide ? widePlan(plan, price) : null;
      const sz = sizePlan({ price, plan: wp?.plan || plan, atrPct: scalp ? (pick.sf?.m5?.atrPct || pick.sim?.atr5 || 0.4) : pick.f.atrPct, cfg: this.cfg, equity: 1e7, cash: 1e7, scalp });
      const rt = J.roundTrip(this.cfg, pick.market, pick.book?.spreadPct);
      if (feeGate(sz.targetPct, rt)) return { kind: 'fee', why: `수수료: 목표 +${sz.targetPct}% · 왕복 비용 ${rt}%` };
      const sk = held ? null : this.sprCheck(pick, sz, { pre: true })?.skip; // 📏 호가 차이 ÷ 손절 폭 (관문이 켜졌을 때만 · 👻 유령)
      if (sk) return sk;
    } catch { /* 계획을 못 세우면 회의에서 다시 봄 (매수 직전 점검은 그대로) */ }
    return null;
  }
  // 💸 회의 전 현금 점검 (AI 0원): 손절을 가장 넓게 잡아(평소 크기가 가장 작음) 봐도 지금 현금으로 최소 크기를 못 채우는 후보
  //  가진 코인(🚩·➕)은 들고 있는 금액만큼 덜 필요. 돌려줌: { cash, need, cut: [뺄 후보] }
  async cashCut(picks) {
    const cash = await this.broker.cashKRW(this.st), base = this.st.day.startEquity || this.equity();
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.dayUnreal();
    const need = held => cashNeed({ cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), dayLossLeftKRW: lossLeft, scalp: isScalp(this.cfg), held });
    return { cash, need: need(0), cut: picks.filter(p => cash * 0.995 < need(this.heldOf(p.market)?.cost || 0)) };
  }

  async propose(res) {
    if (res.extra && this.extraBusy(res)) return 'busy'; // ⭐ 추가 매수만: 대기 중인 1등 주문을 덮어쓰지 않음 (결재 대기 카드는 그대로)
    const ph = this.ph();
    const price = res.pick.ticker.price;
    const need = this.needConf() - (res.strong ? J.STRONG.confRelief : 0); // ⭐ 압도적 점수면 확신 기준 −5
    // 맛보기 매수: ACE가 사자는데 확신이 기준보다 조금(probeBand 이내) 낮으면 평소의 1/4 금액 (🚫 찔끔 방지 최소 크기가 있으면 그만큼)
    const probe = !!res.forceProbe || (res.ace.confidence < need && this.cfg.probeBand > 0 && res.ace.confidence >= need - this.cfg.probeBand);
    const probeOff = probe && !res.forceProbe && J.entryOff(this.cfg, 'probe', Date.now(), () => this.ghostOf(res.pick, res.plan));
    if (probeOff) { this.ui.say('GUARD', `매수 확신 ${res.ace.confidence}%가 기준 ${need}에 조금 못 미쳐요. 🧪 맛보기 매수는 ${probeOff.why}라 쉬는 중이라 사지 않습니다.`); return 'conf'; }
    if (res.ace.confidence < need && !probe) { this.ui.say('GUARD', `승우 매수 확신 ${res.ace.confidence}%가 기준 ${need}${res.strong ? '(⭐ 가산점 −5 반영)' : ''}보다 낮아 ${this.autoOn ? '사지 않습니다' : '제안하지 않습니다'}.`); return 'conf'; }
    // 🚩 선발대 채우기 · ➕ 가진 코인 추가 매수 (직접 주문 모드로 산 건 제외)
    const scoutPos = this.heldOf(res.market);
    const lotOf = !scoutPos && this.cfg.mode !== 'hand' ? this.codeLotOf(res.market) : null; // 🤝 v228.32 코드 몫만 있는 코인 → 회의 몫 (한 코인 한도 − 코드 몫)
    if (scoutPos && this.codeLotOf(res.market)) { this.ui.say('GUARD', `➕ ${res.name}: 코드 몫·회의 몫이 다 있어 회의가 더 사지 않습니다 (한 코인 한도).`); return 'block'; } // 🤝 v228.32
    if (scoutPos && isHuntPos(scoutPos)) { this.ui.say('GUARD', `➕ ${res.name}: 🔥 급등 사냥(하준) 보유라 회의가 더 사지 않습니다 (늘 ×${HU.half} · 성적 따로).`); return 'block'; } // 🔧 v219 검사
    if (scoutPos && !scoutPos.scout && !meetAddOk(scoutPos)) { this.ui.say('GUARD', `➕ ${res.name}: ${J.ENTRY_LABEL[scoutPos.via] || scoutPos.via || '코드 매수'} 보유라 회의가 더 사지 않습니다 (그 길의 매도 규칙·성적 따로).`); return 'block'; } // 🔧 v222 회의로 산 보유에만 ➕
    if (scoutPos && !scoutPos.scout && price < scoutPos.entry * (1 - ADD.maxDipPct / 100)) { this.ui.say('GUARD', `➕ ${res.name}: 이미 들고 있는데 지금 손실 중(${((price / scoutPos.entry - 1) * 100).toFixed(2)}%)이라 물타기는 하지 않습니다.`); return 'block'; }
    const block = this.blockOrd(ph, res.market, scoutPos || lotOf, !!scoutPos?.scout); // 🤝 v228.32 코드 몫은 '이미 보유'·보유 수에서 뺌 (같은 코인 한 자리 · 오늘 매수 횟수는 +1)
    if (block) { this.ui.say('GUARD', `매수 제안을 막았습니다: ${block}`); return 'block'; }
    { const aw = !scoutPos?.scout ? this.autoWhy(0, res.market) : ''; if (aw) { this.ui.say('GUARD', `${res.name}: ${aw}라 사지 않습니다.`); return 'block'; } } // 🤖 v209 ⭐·🧾 추가 매수 · 대기 작전도 오토 모드 한도 (🚩 선발대 채우기는 선발대와 합쳐 1번)
    this.bigTag?.(res, !!scoutPos); // 🐘 v186 큰 코인 4시간 길로 연 회의의 그 코인 (다른 길로 들어왔거나 가진 코인이면 안 붙음)
    { const gg = this.gateGone(res); if (gg) { this.ui.say('GUARD', `${res.name}: ${gg} → ${res.bigIn && !res.evIn && !res.cbIn && !res.pkIn ? '4시간 계획 후보라' : '기준 아래 후보라'} 사지 않습니다 (×1 로 사지 않음).`); return 'block'; } } // 🔧 v183 회의 중에 관문을 끄거나 관문이 닫힘
    { const v6 = this.v196Pre?.(res, price, scoutPos); if (v6) return v6; } // 🧨 진짜 하락 30분 · 🛑 손절이 너무 멀어 안 삼 · 🎚 확신도 관문 (v196.js · 덜 사게만)
    // 🔍 감사관 다인 실전 거부권 (증명됐을 때만 · ⚙ inspectPanel 자동 · 회의 결론에 붙은 판정만): '안 사기' → 안 삼 · '🪝 대기' → 아래 🪝 눌림 대기 (못 걸면 안 삼 · 돌파 대기 없음)
    //  v168: 증명되면 승우 결재 전에 먼저 거름(agents.js judge · inspPre) → 여기는 남은 경우의 뒷문 (🪝 대기 지키기 · 회의 뒤 상태가 바뀐 경우)
    const iv = this.inspVeto?.(res, (this.autoOn || this.scalpAuto) && isScalp(this.cfg) && !scoutPos && this.cfg.mode !== 'hand') || null;
    if (iv === 'N') return this.inspNo(res);
    const cash = await this.broker.cashKRW(this.st);
    const base = this.st.day.startEquity || this.equity();
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.dayUnreal();
    const scalp = isScalp(this.cfg);
    let mult = 1, multWhy = [], v3 = null;
    if (scalp) {
      res.probe = probe; // ⏱ 맛보기 크기 매수는 회의 가격 대기로 바꾸지 않음 (대기 작전은 확신을 기준으로 채워 평소 크기로 삼)
      const late = await this.lateCheck(res, Date.now(), { noWait: iv === 'W' }); // 🔍 🪝 대기 판정이면 회의 가격 대기(⏱·늦은 신호 대기)로 바꾸지 않음 → 아래 🪝 눌림 대기(회의 가격 × (1 − 깊이)) 또는 안 삼
      if (late) return late;
      ({ mult, why: multWhy } = scalpMult(res.pick));
      { const x = (v3 = this.v203Mult?.(res.pick) || null); if (x) { mult *= x.m; multWhy.push(x.why); } } // 🪙🆕 v203 거래대금 하위 · 신규 상장 ×0.5 (찔끔 바닥도 ×0.5: 아래 szIn)
    }
    if (res.sizeX) { mult *= res.sizeX; multWhy.push(`⭐ 추가 매수 ×${res.sizeX}`); }
    let s2X = 1; { const x = this.s2SizeX?.(res); if (x?.m > 0 && x.m < 1) { s2X = x.m; mult *= x.m; multWhy.push(x.why); } } // 🟢 v208 새 매매법 첫 20번 ×0.5 (찔끔 바닥도 같은 비율: 아래 szIn)
    const m0 = mult; // 🎲 v172: 점수별 크기(또는 🌫 회색 구간)로 이미 줄었으면 손절 위험 낮은 후보는 더 안 줄임 (×0.5 한 번) · 합침: 회색 구간과 lr 은 회의에서 한쪽만 붙음 (agents lrOk)
    if (res.gray) { mult *= SB.GRAY.size; multWhy.push(`🌫 회색 구간 후보 (기준 바로 아래 · 증명된 분위기) ×${SB.GRAY.size}`); }
    const ihX = res.insp?.half && !res.gray ? 0.5 : 1; if (ihX < 1) { mult *= ihX; multWhy.push(res.insp.half === 'w' ? `⚠ 다인 경고 (막지 않음) ×${ihX}` : `🔍 다인 회색 구간 (문턱 근처 · 증명됨) ×${ihX}`); } // 🌫 v226.19 · 🐞 v228.16 ⚠ 다인 경고 반 크기는 이유 글을 따로
    // 📊 점수별 크기: ⭐(기준 +1.5 이상)만 평소 크기, ⭐ 미만은 절반 (기록상 ⭐가 더 올랐을 때 만든 규칙)
    //  ⭐ 가산점이 꺼져 있으면(⭐ 점수대가 마이너스이거나 기준 근처보다 못함 · ⚙ 끔) ⭐도 절반 → 크기 차이 없음 (지금보다 커지는 일은 없음)
    //  대기 작전(⏱ 회의 중 올라 버려 기다린 재진입 · 눌림·돌파 작전)으로 살 때도 그 작전을 만든 회의 점수(meetTotal)로 똑같이
    const sb = res.board?.find(x => x.market === res.market) || (Number.isFinite(res.meetTotal) ? { total: res.meetTotal, ...(Number.isFinite(res.cnD) ? { cnD: res.cnD, cnK: res.cnK } : {}), ...(Number.isFinite(res.cnV) ? { cnV: res.cnV } : {}), ...(res.parts ? { parts: res.parts } : {}) } : null); // 🔧 v183 대기 작전: 만든 회의의 의견 갈림(cnD) · 직원 점수(parts)도 (🤝 ×0.5 가 작전에도 따라가게)
    let scoreCut = 1; // ✖ v175: 점수대 크기(⭐ 미만 ×0.5)로 줄인 몫만 조합 ×1.5 가 되돌릴 수 있음
    if (scalp && this.cfg.scoreSize !== false && !probe && !res.sizeX && sb && Number.isFinite(sb.total)) {
      const needS = needOf(res); // 📏 실제 기준 (🛑 브레이크 포함 · 작전은 만든 회의의 기준)
      if (sb.total < needS + J.STRONG.margin) { mult *= SCORE_SIZE.below; scoreCut = SCORE_SIZE.below; multWhy.push(`회의 점수 ${sb.total}점이 ⭐ 기준(${+(needS + J.STRONG.margin).toFixed(2)}점) 미만 ×${SCORE_SIZE.below}`); }
      else if (!this.starOn()) { mult *= SCORE_SIZE.below; scoreCut = SCORE_SIZE.below; multWhy.push(`⭐ 점수 ${sb.total}점이지만 ${this.cfg.strongBonus === false ? '⚙에서 가산점을 꺼서' : '⭐ 점수대 성적이 안 좋아 가산점 꺼짐 →'} 크기 차이 없이 ×${SCORE_SIZE.below}`); }
    }
    let evX = 1; // 🔧 v179 시험 기간 ×0.5 → 찔끔 바닥도 같은 비율 (바닥이 ×0.5 를 지워 보통 매수와 같은 크기가 되지 않게)
    if (res.evIn && !res.gray && !res.lr) { const ex = this.evSizeX?.() ?? 1; if (ex < 1) { evX = ex; mult *= ex; multWhy.push(`🎯 기대 수익 관문 시험 기간 (연 뒤 첫 날들) ×${ex}`); } } // 🎯 v179 관문으로 들어온 기준 아래 후보
    if (res.cbIn && !res.evIn && !res.gray && !res.lr && evX === 1) { const cx = this.cnbSizeX?.() ?? 1; if (cx < 1) { evX = cx; mult *= cx; multWhy.push(`🤝 합의 가점 시험 기간 (켠 뒤 첫 날들) ×${cx}`); } } // 🤝 v182 합의 가점으로 넘은 후보 (다른 길과 안 겹침)
    if (res.bigIn && !res.evIn && !res.cbIn && !res.gray && !res.lr && evX === 1) { const bx = this.bigSizeX?.() ?? 1; if (bx < 1) { evX = bx; mult *= bx; multWhy.push(`🐘 큰 코인 4시간 길 시험 기간 (켠 뒤 첫 날들) ×${bx}`); } } // 🐘 v186 (다른 길과 안 겹침 · 찔끔 바닥도 같은 비율)
    if (res.pkIn && res.evIn && !res.gray && !res.lr && evX === 1) { const px = this.pickSizeX?.() ?? 1; if (px < 1) { evX = px; mult *= px; multWhy.push(`🏆 토너먼트 우승 방식 시험 기간 (연 뒤 첫 날들) ×${px}`); } } // 🏆 v180 (관문은 한 번에 하나: 🎯 evSizeX 는 그때 1)
    let cnX = 1; // 🤝 v180 의견 갈림 조심 (증명 + ⚙ 자동일 때만): 분석 직원 의견이 크게 갈린 후보 ×0.5 · 찔끔 바닥도 같은 비율
    if (sb && !res.cbIn && Number.isFinite(sb.cnD) && sb.cnD >= CN_SPLIT.th && !probe && !res.gray && !res.lr && !res.evIn && Number.isFinite(sb.total) && sb.total >= needOf(res) && this.splitOn?.()) { cnX = CN_SPLIT.x; mult *= cnX; multWhy.push(`🤝 분석 직원 의견 갈림 높음 (${sb.cnK}/6 산다) ×${cnX}`); } // 🔧 v180 검사: 증명한 무리(기준 넘은 보통 회의 후보)만
    if (res.lr) { if (!(mult < m0)) { mult *= 0.5; multWhy.push('🎲 기준 바로 아래 · 손절 위험 낮은 후보 ×0.5'); } else multWhy.push('🎲 기준 바로 아래 · 손절 위험 낮은 후보 (×0.5는 위 점수별 크기에 이미 들어감)'); }
    // 🤝 직원 의견 일치도: 기록상 지는 일치도 구간이면 크기 절반
    if (scalp && this.cfg.agreeSize !== false && !probe && (res.board?.length || sb?.parts)) {
      const b = res.board?.find(x => x.market === res.market) || sb, a = agreeOf(b?.parts), bad = agreeBad(a); // 🔧 v183 대기 작전도 만든 회의 점수로
      if (bad) { mult *= AGREE.mult; multWhy.push(`🤝 직원 의견 일치도 ${a}% (기록상 ${bad.band} 구간 평균 ${bad.avg}%, ${bad.n}건) ×${AGREE.mult}`); }
    }
    // ⚠ 산 직후 바로 손절되던 상황(기록상 10분 안 손절 비율이 전체보다 15%p 넘게 높은 태그)이면 절반 크기
    if (scalp && this.cfg.dangerSize !== false && !probe) {
      const qs = J.quickStops(this.cfg.mode, DANGER), hit = J.sitTags(res.pick).filter(k => qs.danger.includes(k));
      if (hit.length) { mult *= DANGER.mult; multWhy.push(`⚠ 산 직후 바로 손절되던 상황(${hit.map(k => J.SIT_KO[k] || k).join(' · ')}) ×${DANGER.mult}`); }
    }
    // 🔬 손실 부검 규칙: 지난 거래 전체로 백테스트해서 통과한 것만 (막기 · 손절 한 칸 넓히기)
    let ent = this.entOf(res.pick), autDip = 0, plan0 = null;
    if (this.cfg.autopsy !== false && !scoutPos) {
      const sit = J.sitTags(res.pick), ac = autCheck({ ent, sit });
      autDip = ac.dip;
      if (ac.block) {
        const g = this.ghostOf(res.pick, res.plan, ac.wide); if (g) addGhost({ ...g, kind: 'skip', ent, sit, ids: ac.ids }); // 👻 규칙이 제 증거를 안 지우게
        this.ui.say('GUARD', `🔬 ${res.name}: 손실 부검 규칙에 걸려 안 삽니다 (${ac.block}). 지난 거래로 백테스트해서 통과한 규칙이에요.`); return 'autopsy'; // 기억 안 함: 다음 회의 전 점검이 다시 봄
      }
      const wp = ac.wide ? widePlan(res.plan, price) : null;
      if (wp) { plan0 = res.plan; res.plan = wp.plan; this.ui.say('GUARD', `🔬 ${res.name}: 흔들림 손절이 잦아 손절을 -${wp.sp.toFixed(2)}% → -${wp.w.toFixed(2)}%로 한 칸 넓혀요 (부검 규칙).`); }
    }
    // ✖ v175 잘 맞는 조합 ×1.5 (증명 + ⚙ 자동 · 하루 3번 · 최종 배수 ≤ 1 → 한도 위로 안 키움)
    //  다른 위험 줄이기(승우·태오 크기 · 위험 크기 scalpMult · 🌫 · 🎲 · 🤝 · ⚠ 등)가 걸렸으면 ×1 (따로 증명된 줄이기를 조합이 되돌리지 않게) · 점수대 몫(scoreCut)만 되돌림
    const riskShrink = (res.guard?.size_multiplier ?? 1) * (probe ? PROBE_MULT : 1) * (mult / scoreCut) < 1 - 1e-9 || !!res.cbIn || !!(res.gray || res.lr || res.via === 'rescue' || res.pick?.via === 'rescue' || res.evIn); // 🔀 합침: 🌫 회색 · 🎲 lr · 🔍 구조 매수는 조합 ×1.5 를 절대 안 씀 (그 길의 조합은 따로 증명되지 않음)
    const cx = scalp && !res.extra && !res.bigIn ? this.comboFor?.(res, sb, probe, scoutPos, scoreCut, riskShrink) : null;
    if (cx?.x > 1) { mult *= cx.x; multWhy.push(cx.why); } else if (cx?.why) this.log(cx.why, 'ACE');
    // 🔧 v178 🌫 회색 구간: 찔끔 바닥도 ×GRAY.size (바닥이 회색 ×0.5 를 지워 보통 통과 매수와 같은 크기가 되지 않게 → 실제로 보통 매수의 절반)
    //  🎯 v179 관문 시험 기간(evX < 1)도 같은 방식으로 바닥 ×evX
    // 📝🛡 v226.9 최종 계획서: 증명 + ⚙ 자동일 때만 손절·목표·진입 눌림·시간을 씀 (크기는 승우 크기 = 리스크 팀 가운데값이 이미 guard 에 · 두 번 안 줄임) (그림자면 rpLiveFor = null → 예전 그대로)
    const rpL = res.rp && !res.bigIn && !scoutPos && !plan0 ? rpLiveFor(res.rp, this.cfg, price, scalp) : null;
    if (rpL) { res.plan = { ...res.plan, ...rpL.plan }; if (rpL.dip > autDip) autDip = rpL.dip; res.rp = { ...res.rp, live: 1 }; this.ui.say('BLITZ', `📝 ${res.name}: 증명된 🛡 리스크 팀 최종 계획서로 주문해요 (손절 −${res.rp.f.stop}% · 목표 +${res.rp.f.target}% · ${res.rp.f.time}분${rpL.dip ? ` · ${rpL.dip}% 아래 지정가` : ''}).`); }
    if (res.bigIn && res.big4) { res.plan = { ...res.plan, stop_price: price * (1 - res.big4.sl / 100), target_price: price * (1 + res.big4.tp / 100) }; plan0 = null; } // 🐘 v186 4시간 계획 손절·목표 (🔬 넓히기 대신)
    const szIn = { price, plan: res.plan, atrPct: scalp ? (res.pick.sf?.m5?.atrPct || res.pick.sim?.atr5 || 0.4) : res.pick.f.atrPct, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: res.guard.size_multiplier * (probe ? PROBE_MULT : 1) * mult, dayLossLeftKRW: lossLeft, scalp, held: scoutPos?.cost || 0, ...(res.gray ? { floorMult: SB.GRAY.size } : evX < 1 ? { floorMult: evX } : {}), ...(cnX < 1 ? { floorMult: cnX * (res.gray ? SB.GRAY.size : evX < 1 ? evX : 1) } : {}) };
    if (v3?.m > 0 && v3.m < 1) szIn.floorMult = (szIn.floorMult ?? 1) * v3.m; // 🔧 v203 검사: 바닥이 ×0.5 를 지우지 않게
    if (s2X < 1) szIn.floorMult = (szIn.floorMult ?? 1) * s2X;
    if (ihX < 1) szIn.floorMult = (szIn.floorMult ?? 1) * ihX; // 🌫 v226.19 바닥이 다인 회색 ×0.5 를 지우지 않게 // 🟢 v208 바닥이 새 매매법 ×0.5 를 지우지 않게
    if (res.ace?.av && res.ace.avX > 0 && res.ace.avX < 1) szIn.floorMult = (szIn.floorMult ?? 1) * res.ace.avX; // 👔 v228.34 승우 거절권만 ×0.5 매수: 찔끔 바닥도 같은 비율 (바닥이 ×0.5 를 지우지 않게)
    const sz = sizePlan(szIn), sz0 = plan0 && !sz.reject ? sizePlan({ ...szIn, plan: plan0 }) : null; // 🔬 넓히기 전 손절·목표 (부검이 두 번 넓히지 않게)
    if (res.bigIn && res.big4 && !sz.reject) { Object.assign(sz, bigSize(sz, res.big4, roundTripPct(this.cfg), price)); if (sz.krw < 5000) sz.reject = `🐘 4시간 계획 손절(−${res.big4.sl}%)에 맞춘 금액 ${sz.krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`; } // 🐘 v186 넓은 손절이면 같은 손실 한도가 되게 금액을 줄임
    if (lotOf && !sz.reject) { const w = this.lotCapSz(sz, lotOf, res.name); if (w) return w; } // 🤝 v228.32 회의 몫 = 한 코인 한도 − 코드 몫 (혼자 팔 수 있는 6,000원 아래면 안 삼)
    const dca = res.bigIn && res.big4 && !sz.reject && !scoutPos && (this.autoOn || this.scalpAuto) && this.cfg.mode !== 'hand' ? this.dcaPlanBuy?.(sz.krw, res.big4) || null : null; // 🔧 v188 검사: 바로 사는 때만 (결재 카드는 한 번에 금액 그대로 · 승인 안 받은 2·3차 없음) // 🐘 v187 나눠 사기 (증명 + ⚙ 자동 + 🐘 실전): 1차 = 한 번에 금액(S)의 50%
    if (dca) { sz.krw = dca.k1; sz.maxLossKRW = Math.round(dca.k1 * (sz.stopPct + roundTripPct(this.cfg)) / 100); this.ui.say('SIM', `🐘 ${res.name}: 나눠 사기 (증명됨) → 먼저 ${dca.k1.toLocaleString()}원 (계획 ${dca.S.toLocaleString()}원의 반) · −${dca.d1}% 내리면 ${dca.k2.toLocaleString()}원 더${dca.l3 ? ` · −${dca.d2}% 면 나머지` : ''} (1시간 오름세일 때만 · 합계는 계획 이하 · 손절선 그대로)`); }
    // 🔧 v178 ✖ 조합: 바닥·계획 크기·현금 때문에 ×1.5 를 붙여도 금액이 같으면 ×1 (하루 3번·연속 손실·카드에 안 셈) · 그림자(cbe)도 실제로 붙었을 때만
    let cbx = 0, cbe = 0;
    if (cx?.key && !sz.reject) try {
      const fit = comboFit(cx, sz.krw, k => { const a = sizePlan({ ...szIn, guardMult: szIn.guardMult * k }); return a.reject ? 0 : a.krw; });
      cbx = fit.cbx || 0; cbe = fit.cbe || 0;
      if (fit.same) this.log(`✖ ${comboKo(cx.key)} ×1 (최소 크기와 같음)`, 'ACE');
    } catch { cbx = 0; cbe = 0; }
    // 🗳 v226.12 다수결 크기 (votesize.js · 승우가 BUY 한 보통 매수만 · 맛보기·추가·선발대·🐘 빼고): 그림자 = 금액 그대로 · 기록만 · 증명 + ⚙ 자동 = 실제로
    //  키울 때도 최종 배수 ≤ max(지금 배수, 1) · 손실 한도·한 종목 한도·현금은 sizePlan 그대로 (보유 수 그대로)
    let vsR = null;
    if (!sz.reject && !probe && !scoutPos && !res.bigIn && !res.extra && !res.sizeX && res.ace?.decision === 'BUY') {
      //  🔧 v226.12 검사: 키우기(×1.15·×1.2)는 따로 증명된 위험 줄이기(riskShrink: 승우·태오 크기 · 🌫 · 🎲 · 🎯🤝🐘🏆 시험 ×0.5 · ⚠ · 🤝 갈림 · 🔍 구조 · 관문 길)나 ✖ 조합이 붙었으면 안 함 (✖ 조합과 같음)
      //   한도: 최종 크기 ≤ 계획 크기 몫(size_pct)까지 채운 ×1 = 손실 한도·한 종목 한도 그대로 (sizePlan 은 guardMult > 1 이면 두 한도를 넘으므로 그 위로는 안 감)
      const vsNoUp = riskShrink || cx?.x > 1 || !!(res.gray || res.lr || res.evIn || res.cbIn || res.pkIn), planK = Math.min(1, Math.max(0.25, (res.plan?.size_pct || 100) / 100));
      vsR = this.vsFor?.(sb, sz.krw, k => { if (k > 1 && vsNoUp) return null; const gm = Math.min(szIn.guardMult * k, Math.max(szIn.guardMult, 1 / planK)), a = sizePlan({ ...szIn, guardMult: gm, ...(k < 1 ? { floorMult: (szIn.floorMult ?? 1) * k } : {}) }); return a.reject ? null : a; }) || null;
      if (vsR?.live && vsR.sz) { Object.assign(sz, vsR.sz); mult *= vsR.rec.r; multWhy.push(vsR.why); }
      if (vsR?.say) this.log?.(`${res.name}: ${vsR.say}`, 'ACE'); // 실제로 맞춘 배수 (한도·위험 줄이기 뒤)
    }
    if (lotOf && !sz.reject) this.lotCapSz(sz, lotOf, res.name, true); // 🤝 v228.32 🗳 키운 뒤에도 한도 안
    if (multWhy.length && !sz.reject) this.ui.say('GUARD', `크기 조정 ×${+mult.toFixed(2)}: ${multWhy.join(', ')}`);
    if (sz.raisedFrom && !sz.reject) this.ui.say('GUARD', `🚫 찔끔 매수 방지: 줄이는 조건이 겹쳐 평소의 ${Math.round(sz.raisedFrom * 100)}%까지 작아졌지만, 최소 ${Math.round(sz.sizeK * 100)}%로 삽니다 (손절 때 손실 약 ${sz.maxLossKRW.toLocaleString()}원).`);
    if (scalp && !res.bigIn && !sz.reject && sz.stopPct > capOf(this.cfg) + 1e-9) { this.ui.say('GUARD', `🛑 ${res.name}: 손절이 너무 멀어 안 삼 (손절 −${sz.stopPct}% > 손실 한도 ${capOf(this.cfg)}% · 넓히지 않음).`); return 'sufar'; } // 🛑 v196
    if (sz.reject) { this.ui.say('GUARD', sz.reject); return this.noAgain(res.pick, 'size'); }
    if (this.cfg.feeGate !== false) { const fg = feeGate(sz.targetPct, costOf(res.market, this.cfg, { spreadPct: res.pick.book?.spreadPct, krw: sz.krw }) /* 🔬📖 v200 배운 슬리피지 + 지금 호가·깊이 */, this.feeMinFor?.(res.pick)); if (fg) { this.ui.say('GUARD', `💸 ${res.name}: ${fg}`); return this.cfg.codeCrew === false ? this.noAgain(res.pick, 'fee') : 'fee'; } } // 코드 계획이면 회의 전 점검이 다시 봄
    const spc = scoutPos ? null : this.sprCheck(res.pick, sz, { sp: res.spNow ?? res.pick.book?.spreadPct }); // 📏 호가 차이 ÷ 손절 폭 (주문 직전에 읽은 호가 차이가 있으면 그 값)
    if (spc?.skip) { this.ui.say('GUARD', `📏 ${res.name}: ${spc.skip.why}라 사자마자 손절에 가까워 안 삽니다.`); return this.cfg.codeCrew === false || this.cfg.feeGate === false ? this.noAgain(res.pick, 'spr') : 'spr'; }
    if (scoutPos) {
      // 🚩 선발대면 계획 크기에서 선발대만큼 빼고 나머지. 이미 계획만큼 샀어도 회의가 BUY 면 계획의 절반을 더 (➕ 신호가 좋으니 추가)
      // ➕ 원래 들고 있던 코인이면 이번 계획 크기만큼 더. 어느 쪽이든 한 코인 합계는 maxPositionPct 안
      let add = scoutPos.scout ? Math.floor(sz.krw - scoutPos.cost) : sz.krw;
      if (add < 5000) add = Math.floor(sz.krw * ADD.half);
      const room = Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100 - scoutPos.cost);
      add = Math.min(add, room);
      if (add < 5000) { this.ui.say('GUARD', `➕ ${res.name}: 이미 ${Math.round(scoutPos.cost).toLocaleString()}원어치를 들고 있어 한 코인 한도(자본의 ${this.cfg.maxPositionPct}%)까지 남은 게 없습니다. 더 사지 않습니다.`); if (scoutPos.scout) { scoutPos.scout = false; this.save(); } return probe ? 'probe' : 'buy'; }
      sz.krw = add; sz.maxLossKRW = Math.round(add * (sz.stopPct + roundTripPct(this.cfg)) / 100);
    }
    // ⭐ 고득점(기준 +1.5 이상) 옵션: ✂ 나눠 사기(70% 먼저, 10분 뒤 산 값 위면 30% 더) · 매도 방식 자동 선택
    const hi = this.highScore(res, probe, scoutPos);
    let split = null, style = null;
    if (hi && !res.bigIn && this.cfg.splitBuy !== false && this.cfg.mode !== 'hand') {
      const first = Math.floor(sz.krw * SPLIT.first), rest = Math.floor(sz.krw - first);
      if (first >= SPLIT.minKRW && rest >= SPLIT.minKRW) {
        split = { rest, afterMin: SPLIT.afterMin };
        this.ui.say('BLITZ', `✂ ${res.name}: 점수가 높아 나눠 삽니다. 먼저 ${first.toLocaleString()}원, ${SPLIT.afterMin}분 뒤 산 가격 위에서 버티면 ${rest.toLocaleString()}원 더.`);
        sz.krw = first; sz.maxLossKRW = Math.round(first * (sz.stopPct + roundTripPct(this.cfg)) / 100);
      }
    }
    if (hi && !res.bigIn && this.cfg.strongExit !== false) {
      const se = strongExit(undefined, { noTrail: this.cfg.sellFix !== false && keptTooLong(J.sellMeetStats()) }); // 🏃 '더 들고 가기'가 안 맞는 중이면 '목표 없이 추적'은 안 고름
      if (se.pick !== 'base') { style = se.pick; this.ui.say('WATCH', `⭐ ${res.name}: 고득점 매수라 매도 방식을 '${STYLE_KO[style]}'로 합니다 (고득점 후보 ${se.n}건 계산: 기본 ${se.avg.base}% → ${STYLE_KO[style]} ${se.avg[style]}%).`); }
    }
    let xp = 0;
    if (!style && !res.bigIn) { style = this.exitPickFor?.(res, scoutPos) || null; xp = style ? 1 : 0; } // 🐘 4시간 계획 보유는 매도 방식 고르기 안 함 // 📐 모든 매수 매도 방식 자동 선택 (⚙ exitPick · engine-sell.js) · ⭐ 방식이 있으면 그대로 · xp: 이 선택으로 정한 방식
    if (res.extra && this.extraBusy(res)) return 'busy';
    this.st.pending = {
      id: uid(), ...(Number.isInteger(res.mno) && res.mno > 0 ? { mno: res.mno } : {}), market: res.market, name: res.name, price, planPx: price, ...(res.cfd ? { cfd: res.cfd } : {}) /* 🎚 v196 확신도 */, ...(Number.isFinite(res.pick.book?.spreadPct) ? { spM: res.pick.book.spreadPct } : {}), ...sz, conf: res.ace.confidence, ...(res.ace.noCal ? { noCal: true } : {}), probe, ...(split ? { split } : {}), ...(scalp && res.pick.sf?.m5?.atrPct > 0 ? { sspAtr: +res.pick.sf.m5.atrPct } : {}) /* ✂ v226.26 5분 ATR (나눠 사기 자리) */, ...(style ? { exitStyle: style } : {}), ...(xp ? { xp: 1 } : {}), ...(cx?.key ? { cb: cx.key, ...(cbx > 1 ? { cbx } : cbe > 1 ? { cbe } : {}) } : {}), ...(vsR?.rec ? { vs: vsR.rec } : {}), ...([0, 1, 2].includes(res.vsE) ? { vsE: res.vsE } : {}), ...(/^[clmhx]$/.test(res.ace?.aT || '') ? { aT: res.ace.aT } : {}), // 🗳⚖ v226.12 · 🧠 v226.34 승우 생각 깊이
      gap: (b => b ? +(cfBase(b) - needOf(res)).toFixed(2) : null)(res.board?.find(b => b.market === res.market)), fast: !!res.zen?.skipped, ...(res.cbIn ? { cbA: 1, cbIn: 1 } : {}), ...(res.evIn ? { evIn: 1 } : {}), ...(res.pkIn ? { pkIn: 1 } : {}), ...(res.bigIn ? { bigIn: 1, big4: res.big4 } : {}), ...(dca ? { dca } : {}), ...(res.od ? { od: 1, og: res.og ? 1 : 0 } : {}), // 🐘 v186 4시간 계획 · 승인 때 다시 봄 // 🔧 v183 검사: 승인 때도 관문 다시 봄 (gateGone) · 🔧 v183 🤝 가점으로 산 후보는 원래 합계로 (기준 아래 산 것이 '기준 근처 통과'로 안 보이게) · cbA 표시 // 📚 복기용: 후보 점수 여유 · ⭐ 빠른 길
      thesis: res.zen.thesis, invalidation: res.zen.invalidation, premortem: res.guard.premortem,
      reasons: { bull: res.debate.filter(d => d.who === 'BULL').map(d => d.text).pop(), bear: res.debate.filter(d => d.who === 'BEAR').map(d => d.text).pop() },
      evidence: res.zen.key_evidence, plan: res.plan, regime: res.regime, ...(res.rp && scalp && !res.bigIn && !scoutPos ? { rp: res.rp } : {}), // 📝🛡 v226.9 계획서 (보유 끝에 그림자 채점)
      views: Object.fromEntries([['TARO', res.analysts.t], ['DIANA', res.analysts.d], ['NOVA', res.analysts.n], ['LEVI', res.analysts.l], ['VIBE', res.analysts.v], ['TAPE', res.analysts.k], ['TARO_CODE', res.analysts.tc]].map(([a, r]) => { const it = (r?.items || []).find(i => i.market === res.market); return [a, it ? `${it.score}점 ${it.view}` : '']; }).map(([a, x]) => a === 'VIBE' ? [a, `${res.regime}${x ? ' · ' + x : ''}`] : [a, x]).concat([ ['BULL', res.debate.filter(d => d.who === 'BULL').map(d => d.text).pop() || ''], ['BEAR', res.debate.filter(d => d.who === 'BEAR').map(d => d.text).pop() || '']])),
      sit: J.sitTags(res.pick), lessonIds: res.lessonIds || [], ...(ent ? { ent } : {}), ...(sz0 && !sz0.reject && sz0.stopPct < sz.stopPct ? { sp0: sz0.stopPct, tp0: sz0.targetPct } : {}),
      createdAt: Date.now(), expiresAt: Date.now() + this.cfg.approvalTimeoutMin * 60e3, scalp, via: res.via || this.viaFor(res.market), ...(this.viaW && (res.via || this.via) === this.via ? { w: 1 } : {}), ...(scoutPos ? { topUp: scoutPos.id } : {}), ...(res.pick.seenAt > 0 ? { seenAt: res.pick.seenAt } : {}), ...(res.dw ? { dw: res.dw } : {}), ...(res.ai ? { ai: { ...res.ai } } : {}) /* 🚀 */, ...(res.zen?.zb?.length && res.zen.verdict === 'BUY' ? { zb: res.zen.zb } : {}), // ✋ zb: 막힌 관망 이유 때문에 매수로 바뀐 거래 (실제 결과로 막기를 풀지 판단)
      status: 'blocked', humanQA: [{ q: `${res.extra ? '⭐ 추가 ' : ''}${probe ? '🧪 맛보기 ' : ''}${res.name} ${sz.krw.toLocaleString()}원 매수 (손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%${Number.isFinite(res.cfd?.v) ? `, 확신도 ${res.cfd.v}` : ''})`, askedAt: new Date().toISOString() }],
    };
    if (lotOf && this.st.pending) { this.st.pending.lot = lotOf.id; this.st.pending.humanQA[0].q += ' · 🤝 회의 몫 (코드 몫과 따로)'; } // 🤝 v228.32
    this.save();
    const tag = probe ? 'probe' : 'buy';
    if (probe && !res.forceProbe) this.ui.say('GUARD', `매수 확신 ${res.ace.confidence}%는 기준 ${need}에 조금 못 미쳐서 🧪 맛보기로 평소의 ${Math.round(sz.sizeK * 100)}% 금액만 제안합니다.`);
    // 🪝 추격 매수 → 눌림 대기 (⚙ chaseWait): 급등·VWAP 위·과열이면 바로 안 사고 조금 아래에서 5분 (관문이 열렸을 때만 · 🔬 부검 눌림과 겹치면 깊은 값 하나)
    if ((this.autoOn || this.scalpAuto) && scalp && !scoutPos && !res.bigIn && this.cfg.mode !== 'hand' && this.chaseStart(res, price, sz, autDip)) { if (iv === 'W') this.log('🔍 감사관 다인 🪝 대기: 🪝 추격 대기와 같은 값 하나로'); return tag; }
    if (iv === 'W') { if (!res.bigIn && this.inspChase(res, price, sz, autDip)) return tag; this.st.pending = null; this.save(); return this.inspNo(res); } // 🔍 🪝 대기 (못 걸면 안 삼)
    // 🔬 부검 규칙 '조금 아래에서 사기': 바로 안 사고 d% 아래에 오면 삼 (5분 안 오면 안 삼). 백테스트 통과했을 때만
    if (autDip && !res.bigIn && (this.autoOn || this.scalpAuto) && scalp && !scoutPos && this.cfg.mode !== 'hand') {
      this.st.pending.dip = { since: Date.now(), d: autDip, px: price * (1 - autDip / 100), until: Date.now() + AUT.dipMin * 60e3 };
      this.save();
      this.ui.say('SIM', `🔬 ${res.name}: 부검 규칙대로 바로 안 사고 ${autDip}% 아래 ${(+this.st.pending.dip.px.toPrecision(6)).toLocaleString()}원에 오면 삽니다 (${AUT.dipMin}분 안 오면 안 삼).`);
      return tag;
    }
    if ((this.autoOn || this.scalpAuto) && scalp && !scoutPos && !res.bigIn && this.cfg.confirmEntry !== false && this.cfg.mode !== 'hand') { // ⏳ 확인 매수 (🐘 4시간 계획은 대기 없이)
      const nc = needConfirm(res.pick, { strong: !!res.strong, sit: this.st.pending.sit });
      const off = nc && !nc.skip ? confirmOff() : null;
      if (nc && !nc.skip && !off) {
        this.st.pending.confirm = { since: Date.now(), px0: price, cancelPct: +Math.max(CONFIRM.cancelMin, sz.stopPct * CONFIRM.cancelR).toFixed(2) };
        this.save();
        const KO = { surge: '방금 급등', far_vwap: '평균 가격보다 많이 위', overheat: '과열' };
        this.ui.say('SIM', `⏳ ${res.name}: 매수 결정이지만 꼭대기 위험(${nc.risky.map(x => KO[x]).join(' · ')})이 있어 최대 ${CONFIRM.maxMin}분 확인하고 삽니다. 1분봉이 버티면 사고, ${this.st.pending.confirm.cancelPct}% 밀리면 취소.`);
        return tag;
      }
      if (nc?.skip) this.log(`⏳ 꼭대기 위험이 있지만 ${nc.skip}이라 확인 없이 바로 삽니다.`);
      else if (off) this.log(`⏳ 확인 매수는 ${off.why}라 쉬는 중 → 바로 삽니다.`);
    }
    if (this.autoOn || this.scalpAuto) {
      this.ui.say('ACE', `⚡ ${this.autoOn ? '오토 모드' : '스캘핑'}: ${res.name} ${sz.krw.toLocaleString()}원 ${scoutPos ? (scoutPos.scout ? '(🚩 선발대에 이어 더) ' : '(➕ 가진 코인에 추가) ') : ''}바로 삽니다. 손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%${scalp ? `, ${SCALP.checkMin}분 점검` : ''}${Number.isFinite(res.cfd?.v) ? ` · 확신도 ${res.cfd.v} (문턱 ${res.cfd.thr})` : ''}.`);
      await this.approve(this.autoOn ? '자동 승인 (오토 모드)' : '자동 승인 (스캘핑)'); return tag;
    }
    if (this.cfg.mode === 'hand') {
      this.ui.say('ACE', `대표님, ${res.name} 매수 추천입니다. 빗썸 앱에서 ${sz.krw.toLocaleString()}원 시장가로 사 주시고 '샀어요'를 눌러 주세요. 손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%.`);
      this.ui.alert(); return tag;
    }
    this.ui.say('ACE', `대표님, ${res.name} 매수 결재 부탁드립니다. ${sz.krw.toLocaleString()}원, 손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%${Number.isFinite(res.cfd?.v) ? ` · 확신도 ${res.cfd.g ?? res.cfd.v}${(res.cfd.g ?? res.cfd.v) < res.cfd.thr ? ` (문턱 ${res.cfd.thr} 아래)` : ''}` : ''}.`);
    this.ui.alert();
    return tag;
  }

  // ⏱ 타이밍 맛보기 실행: 지금 맛보기 크기로 사고, 작전(돌파·눌림) 가격에 오면 ➕ 추가 매수로 나머지
  // ⏱ 타이밍 맛보기 대상: 매수 결정이 아닐 때, 점수가 압도적인데 타이밍 이유로만 보류한 후보 (재회의할 코인 · 가진 코인 · 🛡 작전 사전 검토가 막은 코인은 빼고)
  timingPick(res, rmM = this.st.reMeet?.market) {
    if (res.decision === 'BUY' || !isScalp(this.cfg) || this.cfg.timingProbe === false) return null;
    const all = [res, ...(res.others || [])];
    // 🔍 다인이 승우 결재 전에 거른 회의는 맛보기 안 함 (예전엔 그 후보를 승우가 사기로 하면 이 회의 결론이 '매수'라 맛보기가 없었음 → 더 사지 않게)
    //  다인 실전 '🪝 대기'·'안 사기' 후보도 지금 맛보기로 사지 않음 (맛보기는 매수 직전 거부권을 안 거침) · 도현에서 멈춘 후보도 기록 때 붙은 판정(r.ip)으로 봄
    if (all.some(r => r?.reason === 'insp')) return null;
    return all.find(r => r.market !== rmM && !r.preNo && !this.inspHeld(r) && timingOnly(r) && !this.st.positions.some(p => p.market === r.market)) || null;
  }
  // 🔍 증명된 다인이 이 후보를 막았나 (승우 결재 전에 거름 · 실전 '안 사기'·'🪝 대기' · 매수 직전 거부권이 막을 판정) → 맛보기·대기 작전·재회의 안 함
  //  매수 직전 거부권(inspVeto)과 같은 조건이라 그림자·⚙ 그림자·끔이면 늘 false (예전 그대로)
  inspHeld(r) {
    if (!r) return false;
    if (r.reason === 'insp' || (r.insp?.live && r.insp.act !== 'B')) return true;
    try { return !!this.inspVeto?.(r, false); } catch { return false; }
  }
  async timingProbe(r) {
    const off = J.entryOff(this.cfg, 'timing', Date.now(), () => this.ghostOf(r.pick, r.plan));
    if (off) { this.ui.say('GUARD', `⏱ ${r.name}: 타이밍 맛보기는 ${off.why}라 쉬는 중이에요. 작전 가격만 기다립니다.`); return 'entryoff'; }
    const j = r.reason === 'zen' ? r.zen : r.ace, pick = r.pick, px = pick.ticker.price;
    const s = pick.sim || {}, stopPct = s.stopPct || SCALP.stopMax, targetPct = s.targetPct || stopPct * SCALP.targetMult;
    this.ui.say('BLITZ', `⏱ ${r.name}: 점수가 압도적인데 ${r.reason === 'zen' ? (r.zen?.dain ? '다인' : nameOf('ZEN')) : nameOf('ACE')}의 보류 이유가 타이밍(${riskKo(j.risk_codes)})뿐이라, 기다리지 않고 맛보기 크기로 지금 일부 삽니다.${r.wait ? ` ${Number(r.wait.entry).toLocaleString()}원${r.wait.kind === 'breakout' ? '을 넘으면' : '까지 오면'} 나머지를 더 삽니다.` : ''}`);
    const res = {
      market: r.market, name: r.name, pick, regime: r.regime, ...(Number.isFinite(r.need) ? { need: r.need } : {}), decision: 'BUY', strong: true, forceProbe: true,
      plan: r.plan || { stop_price: px * (1 - stopPct / 100), target_price: px * (1 + targetPct / 100) },
      guard: { size_multiplier: r.guard?.size_multiplier ?? 1, premortem: r.guard?.premortem || '' },
      ace: { decision: 'BUY', confidence: this.needConf(), noCal: true }, // 확신은 코드가 채운 기준값 → 확신 보정·채점에서 뺌
      zen: { thesis: r.zen?.thesis || '', invalidation: r.zen?.invalidation || '', key_evidence: r.zen?.key_evidence || [] },
      debate: r.debate || [], analysts: r.analysts || {}, via: 'timing', lessonIds: r.lessonIds || [],
    };
    const tag = (await this.propose(res)) || 'probe';
    return tag === 'probe' || tag === 'buy' ? 'timing' : tag;
  }
  // 🚩 선발대 매수: 회의 도중(토론 전) 조건이 다 맞으면 1/4 먼저. 회의 한 번에 한 코인만
  async scout(pick, total, need, now = Date.now()) { return this.buyLock(() => this.scoutNow(pick, total, need, now)); } // ⚡ 매수 잠금 (engine-fast.js)
  async scoutNow(pick, total, need, now = Date.now()) {
    if (this.scoutId || !isScalp(this.cfg) || this.cfg.mode === 'hand' || this.cfg.scout === false) return null;
    if (!this.starOn()) return null; // ⭐ 가산점이 꺼져 있으면 선발대도 쉼 (회의가 이미 안 부르지만 한 번 더 막음)
    const t = pick.tape, name = pick.name;
    if (this.cfg.chartScalp !== 'off' && (rdBlocked(pick.market, now) || pick.su?.rd?.until > now)) return null; // 🧨 v196 진짜 하락 30분은 선발대도 안 삼
    if (!t || !(t.buyPct >= SCOUT.buyPct) || !(t.paceX >= SCOUT.paceX)) return null; // 체결이 사는 쪽으로 강하지 않으면 평소대로 회의만
    const off = J.entryOff(this.cfg, 'scout', Date.now(), () => this.ghostOf(pick));
    if (off) { this.ui.say('BLITZ', `🚩 ${name} 선발대 조건은 맞지만, 선발대 매수는 ${off.why}라 쉬는 중이에요. 회의 결과만 따릅니다.`); return null; }
    if (this.st.positions.some(p => p.market === pick.market)) { this.ui.say('BLITZ', `🚩 ${name}은 이미 들고 있어 선발대는 안 보냅니다. 회의가 다시 매수로 결론 나면 ➕ 추가 매수합니다.`); return null; }
    if (this.fastIn && !(await this.fastDone())) return null; // ⚡ 빠른 매수 주문이 끝난 뒤 block 이 그 매수까지 셈
    if (this.codeIn && !(await this.codeDone())) return null; // 🔧 v204 검사: 📢📦 코드 매수도 같게
    if (this.csIn && !(await this.csDone?.())) return null; // ⚡ v205 차트 신호 매수도 같게
    const ph = this.ph(), b = this.blockOrd(ph, pick.market);
    if (b) { this.ui.say('GUARD', `🚩 ${name} 선발대 조건은 맞지만 지금은 살 수 없습니다: ${b}`); return null; }
    this.apM = { m: pick.market, at: now }; // ⚡ 빠른 돌파가 같은 코인을 같이 사지 않게
    if (pick.seenAt && now - pick.seenAt > LATE.maxMin * 60e3) return null;
    const [tk] = await this.api.ticker(pick.market).catch(() => []);
    const px = +tk?.trade_price;
    if (!(px > 0)) return null;
    const move = (px / pick.ticker.price - 1) * 100;
    if (Math.abs(move) > SCOUT.maxMovePct) { this.ui.say('GUARD', `🚩 ${name}: 점수는 압도적이지만 이미 ${move.toFixed(2)}% 움직여 선발대는 보내지 않습니다. 회의 결과를 기다립니다.`); return null; }
    const s = pick.sim || {}, stopPct = s.stopPct || SCALP.stopMax, targetPct = s.targetPct || stopPct * SCALP.targetMult;
    const { mult, why } = scalpMult(pick);
    const cash = await this.broker.cashKRW(this.st);
    const base = this.st.day.startEquity || this.equity();
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.dayUnreal();
    const sz = sizePlan({ price: px, plan: { stop_price: px * (1 - stopPct / 100), target_price: px * (1 + targetPct / 100), size_pct: 100 }, atrPct: s.atr5 || 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: SCOUT.size * mult, dayLossLeftKRW: lossLeft, scalp: true });
    if (sz.reject) return null;
    if (sz.stopPct > capOf(this.cfg) + 1e-9) { this.ui.say('GUARD', `🚩 ${name}: 손절이 너무 멀어 선발대는 안 보냅니다 (−${sz.stopPct}% > 손실 한도 ${capOf(this.cfg)}%).`); return null; } // 🔧 v196 검사
    { const aw = this.autoWhy(0, pick.market); if (aw) { this.ui.say('GUARD', `🚩 ${name}: ${aw}라 선발대는 안 보냅니다.`); return null; } } // 🤖 v209
    const autoN = this.autoOn; // 🤖 v209 선발대도 오토 모드 매수 1번 (나머지 채우기와 합쳐 1번)
    this.dayNow().trades += 1; if (autoN) this.st.auto.bought = (this.st.auto.bought || 0) + 1; this.save();
    this.breaker.recordToolUse('FIRM', 'order', { market: pick.market, side: 'bid' });
    try {
      const f = await this.broker.buy(this.st, pick.market, sz.krw, px, { stopPct: sz.stopPct, targetPct: sz.targetPct, scalp: true, name, via: this.viaFor(pick.market), x: { scout: true, scoutBuy: true } }).catch(e => { if (e?.nofill && autoN && this.st.auto?.bought > 0) this.st.auto.bought -= 1; throw e; }); // 🤖 v209 안 사졌으면 오토 모드 횟수 돌려줌
      noteFill(pick.market, 'buy', px, f);
      const stop = f.avg * (1 - sz.stopPct / 100), target = f.avg * (1 + sz.targetPct / 100), id = uid();
      const meas = J.fillMeas({ planPx: pick.ticker.price, spM: pick.book?.spreadPct, ob: f.ob, avg: f.avg, stopPct: sz.stopPct }); // 📏 측정만
      this.st.positions.push({ id, ...(meas ? { meas } : {}), auto: true, scout: true, scalp: true, market: pick.market, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, scoutBuy: true, via: this.viaFor(pick.market), ...(this.viaW ? { w: 1 } : {}), thesis: `🚩 선발대: 회의 점수 ${total}(기준 ${need}) · 시장가 매수 ${t.buyPct}% · 체결 속도 ${t.paceX}배`, regime: null });
      this.scoutId = id; this.prices[pick.market] = px; this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 v196 🔧 검사: 🚩 선발대도 삼 */ }
      this.ui.say('BLITZ', `🚩 선발대! ${name} 점수 ${total}점(기준 ${need}) · 시장가 매수 ${t.buyPct}% · 체결 속도 ${t.paceX}배라 회의 전에 ${Math.round(f.cost).toLocaleString()}원(평소의 ${Math.round(sz.sizeK * 100)}%${why.length ? ', ' + why.join(', ') : ''})을 먼저 샀습니다. 손절 ${Math.round(stop).toLocaleString()} · 목표 ${Math.round(target).toLocaleString()}. 회의 결과로 나머지를 정합니다.`);
      this.ui.fx('buy');
      this.ui.popup?.({ kind: 'buy', tag: 'scout', name, krw: f.cost, stopPct: +((1 - stop / f.avg) * 100).toFixed(2), targetPct: +((target / f.avg - 1) * 100).toFixed(2) });
      return { id, krw: f.cost };
    } catch (e) { if (e?.nofill) this.tradeBack(); if (e?.bookSkip) { this.ui.say('GUARD', `🚩 선발대: ${e.message}`); return null; } this.ui.say('GUARD', `🚩 선발대 매수 실패: ${this.fail(e).message}`); return null; } // 🔧 v199 · 📖 v200 넓은 호가로 안 삼: 하루 횟수 돌려줌(nofill) · 오류로 안 셈
  }
  // 회의가 끝나면 선발대 정리: 매수로 채웠으면 끝 · 회피면 바로 팖 · 그 밖은 1/4만 스캘핑 규칙대로
  async settleScout(results, main) {
    const id = this.scoutId; this.scoutId = null;
    const pos = id && this.st.positions.find(p => p.id === id);
    if (!pos || !pos.scout) return;
    const r = results.find(x => x?.market === pos.market);
    if (r === main && main.decision === 'BUY') return; // 나머지 채우기는 propose 가 (못 채우면 keepScout)
    // 🧑‍⚖️ v191 도현 빼기 회의(r.zo)엔 도현 회피가 없음 → 승우 관망이 타이밍 말고 다른 위험을 댔으면 회피처럼 회수
    const zoRisk = !!r?.zo && r.ace?.decision === 'HOLD' && (r.ace.risk_codes || []).some(c => !['chasing_top', 'resistance'].includes(c));
    if (r && (r.decision === 'AVOID' || r.zen?.verdict === 'AVOID' || zoRisk)) {
      pos.scout = false; this.save();
      const [t] = await this.api.ticker(pos.market).catch(() => []);
      this.ui.say('WATCH', `🚩 ${pos.name}: ${zoRisk ? `승우가 ${riskKo(r.ace.risk_codes)} 위험으로 관망해서` : '회의가 회피로 결론 나서'} 선발대를 바로 회수합니다.`);
      await this.close(pos, 'scoutavoid', +t?.trade_price || pos.entry);
    }
  }
  // 채우지도 회수하지도 않은 선발대는 1/4만 보통 스캘핑 포지션으로
  keepScout() {
    for (const pos of this.st.positions.filter(p => p.scout)) {
      pos.scout = false;
      this.ui.say('WATCH', `🚩 ${pos.name}: 회의에서 더 사지 않기로 해서 선발대만 손절·목표·${SCALP.checkMin}분 점검 규칙대로 지켜봅니다.`);
    }
    this.save();
  }
  // ⏱ 늦은 신호 검사 (스캘핑): 회의가 본 가격에서 10분 넘게 지났거나 지금 가격이 1% 넘게 움직였으면 사지 않음.
  // 올라서 늦었으면 회의가 본 가격까지 내려오는지 20분 지켜봄 (AI 0원)
  //  o.noWait: 회의 가격 대기 작전으로 바꾸지 않음 (🔍 다인 🪝 대기: 눌림 값은 propose 가 따로 걸음) · 1% 넘게 오르면 그냥 안 삼
  async lateCheck(res, now = Date.now(), o = {}) {
    const p = res.pick, seen = p.seenAt;
    if (seen && now - seen > LATE.maxMin * 60e3) { this.ui.say('GUARD', `⏱ ${res.name}: 회의가 본 가격이 ${Math.round((now - seen) / 60e3)}분 전 것이라 늦은 신호입니다. 사지 않습니다.`); return 'late'; }
    const obOn = this.cfg.sprSkip !== false && this.cfg.mode !== 'hand' && sprGate(this.cfg, now).on; // 📏 호가÷손절 막기가 켜졌으면 주문 직전 호가 차이도 한 번 읽음
    const [[t] = [], ob] = await Promise.all([this.api.ticker(res.market).catch(() => []), obOn ? this.api.orderbook([res.market]).catch(() => null) : null]);
    const spNow = obOn ? bookImbalance(ob?.[0])?.spreadPct : null;
    if (Number.isFinite(spNow)) res.spNow = spNow;
    const px = +t?.trade_price;
    if (!(px > 0)) return null;
    const move = (px / p.ticker.price - 1) * 100;
    if (res.evIn) o = { ...o, noWait: true };
    if (res.bigIn) o = { ...o, noWait: true }; // 🐘 v186 4시간 계획 후보도 (작전엔 계획·시험 크기가 안 따라감)
    if (res.cbIn) o = { ...o, noWait: true }; // 🤝 v182 합의 가점으로 넘은 후보도 (작전엔 시험 기간 크기가 안 따라감) // 🎯 v179 관문으로 들어온 후보도 (작전엔 관문 크기가 안 따라감)
    if (res.lr) o = { ...o, noWait: true }; // 🎲 v172 손절 위험 낮은 후보 (기준 바로 아래 · ×0.5): 대기 작전으로 바꾸지 않음 (작전엔 ×0.5 가 안 따라감) → 조금 오르면 지금 사고, 많이 오르면 안 삼
    if (Math.abs(move) <= LATE.maxMovePct) return move > 0 && !o.noWait ? this.driftWait(res, px, now) : null; // ⏱ 손절 폭의 0.3배 넘게 올랐으면 회의 가격 대기 (켜졌을 때만)
    // ⏱ 타이밍 맛보기(도현·승우가 보류한 걸 맛보기로 사던 것)는 결재받은 매수가 아님 → 대기 작전으로 바꾸지 않고 접음 (원래 작전은 그대로, 오면 결재받고 삼)
    if (move > 0 && (res.forceProbe || res.via === 'timing' || res.via === 'rescue')) { this.ui.say('GUARD', `⏱ ${res.name}: 회의하는 사이 +${move.toFixed(2)}% 올라 버려 ${res.via === 'rescue' ? '🔍 구조 매수' : '맛보기'}는 접습니다.${(this.st.waits || []).some(w => w.market === res.market) ? ` 원래 작전 가격에 오면 승우(AI 대표) 결재를 받고 ${this.waitBuyWord()}.` : ''}`); return 'late'; }
    if (move > 0 && this.cfg.waitEntry !== false && !o.noWait) {
      this.ui.say('GUARD', `⏱ ${res.name}: 회의하는 사이 +${move.toFixed(2)}% 올라 버렸어요. 쫓아 사지 않고, 회의가 본 가격으로 돌아오는지 지켜봅니다.`);
      this.addWaits([{ ...waitBase({ ...res, guardMult: res.guard.size_multiplier }, p.ticker.price, px, 'GUARD', now, true), dropPct: +move.toFixed(2), expiresAt: now + LATE.waitMin * 60e3, approved: true, ...(res.rp ? { rp: res.rp } : {}) }]); // 📝🛡 v226.9 검사: 결재받은 계획서도 작전에
      return 'latewait';
    }
    this.ui.say('GUARD', `⏱ ${res.name}: 회의하는 사이 ${move.toFixed(2)}% 움직여 계획이 맞지 않습니다. 사지 않습니다.`);
    return 'late';
  }

  // fill: 직접 주문 모드에서 대표님이 빗썸 앱에서 실제로 산 값 { price, krw }
  async approve(answer = '승인', fill = null) { return this.buyLock(() => this.approveNow(answer, fill)); } // ⚡ 매수 잠금 (engine-fast.js): 도는 동안 빠른 돌파는 어떤 코인도 안 삼
  async approveNow(answer = '승인', fill = null) {
    if (!this.st.pending || !waitsOnHuman(this.st.pending)) return;
    if (this.cfg.mode === 'hand' && !(fill?.price > 0 && fill?.krw >= 5000)) throw new Error('산 가격과 금액(5,000원 이상)을 넣어 주세요');
    const p = this.closeAsk(answer);
    this.apM = { m: p.market, at: Date.now() }; // ⚡ 빠른 돌파가 같은 코인을 같이 사지 않게 (3분)
    if (this.fastIn && !(await this.fastDone())) { this.ui.say('GUARD', `⚡ 빠른 돌파 매수 주문이 끝나지 않아 ${p.name}은 이번엔 사지 않습니다.`); return; } // 그 매수가 보유 수·하루 횟수에 들어간 뒤 block 이 봄
    if (this.codeIn && !(await this.codeDone())) { this.ui.say('GUARD', `📢📦 코드 매수 주문이 끝나지 않아 ${p.name}은 이번엔 사지 않습니다.`); return; } // 🔧 v204 검사
    if (this.csIn && !(await this.csDone?.())) { this.ui.say('GUARD', `⚡ 차트 신호 매수 주문이 끝나지 않아 ${p.name}은 이번엔 사지 않습니다.`); return; } // ⚡ v205
    const ph = this.ph();
    let scoutPos = p.topUp ? this.st.positions.find(x => x.id === p.topUp) : null;
    if (p.topUp && !scoutPos) { this.ui.say('GUARD', `🚩 ${p.name}은 그사이 이미 정리돼서 더 사지 않습니다.`); return; }
    const lotOf = !scoutPos && this.cfg.mode !== 'hand' ? this.codeLotOf(p.market) : null; // 🤝 v228.32 지금 코드 몫이 있으면 (결재를 기다리는 사이 샀어도) 회의 몫으로
    if (lotOf && this.meetLotOf(p.market)) { this.ui.say('GUARD', `🤝 ${p.name}: 코드 몫·회의 몫이 이미 다 있어 더 사지 않습니다.`); return; } // 🤝 v228.32
    if (lotOf && this.lotGate(p, lotOf) === false) return; // 🤝 v228.32 한 코인 한도 − 코드 몫 < 5,000원 → 안 삼 (오늘 매수 횟수 안 셈)
    const wasScout = !!scoutPos?.scout;
    const block = this.blockOrd(ph, p.market, scoutPos || lotOf, wasScout); // 🤝 v228.32 코드 몫은 '이미 보유'·보유 수에서 뺌
    if (block) { this.ui.say('GUARD', `승인하셨지만 지금은 살 수 없습니다: ${block}`); return; }
    { const gg = this.gateGone(p); if (gg) { this.ui.say('GUARD', `승인하셨지만 ${p.name}: ${gg.replace('회의 중에', '기다리는 사이')} → 기준 아래 후보라 사지 않습니다.`); return; } } // 🔧 v183 검사: 승인을 기다리는 사이 관문이 꺼지거나 닫힘
    const hand = this.cfg.mode === 'hand';
    const [t] = hand ? [{ trade_price: fill.price }] : await this.api.ticker(p.market);
    const now = +t.trade_price;
    const move = Math.abs(now / p.price - 1) * 100;
    // ⏱ 오른 쪽은 ⚙ driftWait 가 lateCheck 에서 이미 대기로 돌림. 내린 쪽 취소 기준은 따로 재는 게 없어 예전 0.7% 그대로
    if (!hand && move > this.cfg.approvalMaxMovePct) { this.ui.say('GUARD', `기다리는 사이 가격이 ${move.toFixed(2)}% 움직여 계획이 맞지 않습니다. 취소합니다.`); return; }
    if (scoutPos && this.codeLotOf(p.market)) { this.ui.say('GUARD', `➕ ${p.name}: 코드 몫·회의 몫이 다 있어 회의가 더 사지 않습니다 (한 코인 한도).`); return; } // 🤝 v228.32
    if (scoutPos && !hand && this.addBlocked(scoutPos)) { this.ui.say('GUARD', `${wasScout ? '🚩' : '➕'} ${p.name}은 파는 중이라 더 사지 않습니다.`); return; }
    if (scoutPos && !hand && this.sspBusy?.has(scoutPos.id)) { this.ui.say('GUARD', `➕ ${p.name}은 지금 ✂ 나머지 반을 사는 중이라 이번엔 더 사지 않습니다.`); return; } // 🔧 v226.26 고침 1: ✂ 나머지 주문과 겹치지 않게
    if (scoutPos && !hand && (scoutPos.adding || this.dcaBusy?.has(scoutPos.id))) { this.ui.say('GUARD', `➕ ${p.name}은 지금 더 사는 중(🐘 나눠 사기)이라 이번엔 더 사지 않습니다.`); return; } // 🔧 v188 검사: 두 추가 매수가 함께 코인 한도를 넘지 않게
    const autoBuy = this.autoOn && answer !== '승인' && !hand && !wasScout; // 🤖 v209 오토 모드 매수 1번 (🚩 선발대 채우기는 선발대 때 셈)
    if (autoBuy) { const aw = this.autoWhy(0, p.market); if (aw) { this.ui.say('GUARD', `${p.name}: ${aw}라 사지 않습니다.`); return; } }
    if (p.dca && !scoutPos && !this.dcaLive?.()) { this.log(`🐘 ${p.name}: 기다리는 사이 나눠 사기가 꺼져 한 번에 삽니다 (${p.dca.S.toLocaleString()}원)`, 'SIM'); p.krw = p.dca.S; delete p.dca; } // 🐘 v187
    if (!hand && !scoutPos) { const cf = await this.cashFit?.(p); if (cf) { this.ui.say('GUARD', `${p.name}: ${cf}라 사지 않습니다.`); return; } } // 💰 v228.26 코드 길이 회의 중에도 사니 주문 직전 현금 다시 (보유 수·하루 횟수·손실은 위 block)
    if (!wasScout) this.dayNow().trades += 1; this.save(); // 주문을 내면 체결과 무관하게 1회 (선발대 채우기는 선발대와 합쳐 1회, 가진 코인 추가 매수는 1회)
    this.breaker.recordToolUse('FIRM', 'order', { market: p.market, side: 'bid' });
    if (scoutPos) scoutPos.adding = true; // 사는 동안 손절이 나면 일부만 팔지 않고, 다 산 뒤 전부 팖
    if (scoutPos?.ssp) { scoutPos.ssp.x = 1; this.sspEnd?.(scoutPos, 'add'); this.save(); } // 🔧 v226.26 고침 1: ➕·🚩 로 더 사면 ✂ 나머지 반은 끝 (합계 ≤ 한 번에) · 섞인 보유는 짝 줄 안 씀
    try {
      const mk = !hand && !scoutPos ? this.makerPre?.(p) : null; // 💱 v173 매수호가 대기: 그림자 기록 준비 · 증명된 방식이면 실전 주문에 (보통 회의 새 매수만)
      const ssp = !hand && !scoutPos ? this.sspPlanBuy?.({ lane: 'meet', via: p.via, scalp: !!p.scalp, auto: answer !== '승인', probe: !!p.probe, big: !!p.big4, split: !!p.split, maker: !!mk?.plan, krw: p.krw, stopPct: p.stopPct, atrPct: p.sspAtr }) || null : null; // ✂ v226.26 스캘핑 나눠 사기: 실전이면 반만 (그림자면 금액 그대로 · 짝 채점만)
      if (ssp?.live) this.ui.say('BLITZ', `✂ ${p.name}: 나눠 사요 → 먼저 ${ssp.k1.toLocaleString()}원 (계획 ${ssp.S.toLocaleString()}원의 반) · 20분 안에 −${ssp.d}%까지 눌렸다 버티면 나머지 ${ssp.rest.toLocaleString()}원 (손절선 그대로)`);
      const f = hand ? { qty: fill.krw * (1 - this.cfg.feePct / 100) / fill.price, avg: fill.price, cost: fill.krw } : await this.broker.buy(this.st, p.market, ssp?.live ? ssp.k1 : p.krw, now, { posId: scoutPos?.id || p.id, stopPct: p.stopPct, targetPct: p.targetPct, scalp: !!p.scalp, name: p.name, via: scoutPos?.via || p.via || 'meet', ...(autoBuy ? { autoN: 1 } : {}), ...(mk?.plan ? { maker: mk.plan } : {}) }); // 🔧 v222 주문 직전 오토 한도는 이 매수까지 셈
      if (scoutPos) delete scoutPos.adding;
      noteFill(p.market, 'buy', now, f); // 실제 체결가 vs 주문 직전 시세
      const stop = f.avg * (1 - p.stopPct / 100), target = f.avg * (1 + p.targetPct / 100);
      if (scoutPos && !this.liveOf(scoutPos)) { this.orphanBuy(scoutPos, f, p.stopPct, p.targetPct); return; }
      if (scoutPos) {
        scoutPos = this.liveOf(scoutPos); // 🚩 선발대와 합쳐 한 포지션으로 (평균 단가·새 계획의 손절·목표, 20분 점검은 지금부터)
        const qty = scoutPos.qty + f.qty, entry = (scoutPos.entry * scoutPos.qty + f.avg * f.qty) / qty;
        let st2 = Math.max(entry * (1 - p.stopPct / 100), wasScout ? 0 : Math.min(scoutPos.stop, entry * 0.999), wasScout ? 0 : Math.min(ratchet(scoutPos) || 0, entry * 0.999)); // ➕ 추가 매수면 올려 둔 손절선은 지킴 (평균 단가 위로는 안 감) · 🛑 v196 손절선은 안 내림 (지금 값 바로 아래까지) · 🔧 v196 검사: 🚩 선발대 채우기는 v195 그대로 (선발대 본전선을 큰 포지션에 물려주지 않음 · 이 뒤로는 stopHi 로 올리기만)
        if (scoutPos.wl?.live && scoutPos.wl.s > 0 && st2 < scoutPos.wl.s) st2 = scoutPos.wl.s; // 🧱 v210 검사: 벽 손절로 좁힌 보유는 채워도 벽 손절 아래로 안 넓힘
        if (p.via === 'instant' && scoutPos.via !== 'instant') this.imAddBuy?.(p.market); // 🔧 v198 검사: 즉시 회의가 가진 코인에 ➕ 더 산 것도 셈
        if (scoutPos.via === 'fast') { scoutPos.via = p.via || 'meet'; scoutPos.fl = 1; } // ⚡ 빠른 돌파 포지션에 회의가 ➕ 더 삼: 크기 대부분이 회의 몫 → 회의 유형으로 셈 (🧭 '빠른 돌파'·⚡ 카드 실제 성적엔 안 섞임 · fl 로 표시만)
        if (scoutPos.big4 && !p.big4) { delete scoutPos.big4; delete scoutPos.maxMin; delete scoutPos.dca; Object.assign(scoutPos, styleFields(scoutPos.exitStyle)); } // 🔧 v186 검사: 🐘 보유에 보통 회의가 ➕ 더 샀으면 4시간 계획을 지우고 보통 스캘핑 규칙으로
        Object.assign(scoutPos, { qty, entry, cost: scoutPos.cost + f.cost, origCost: (scoutPos.origCost || scoutPos.cost) + f.cost, origQty: (scoutPos.origQty || scoutPos.qty) + f.qty, stop: st2, stopHi: st2, fd: undefined, initStop: Math.min(st2, entry * (1 - p.stopPct / 100)), target: entry * (1 + p.targetPct / 100), openedAt: Date.now(), scout: false, met: {}, ran: false, ride: undefined, extendUntil: 0, beDone: false, lastMeet: 0, conf: p.conf, noCal: p.noCal || undefined, probe: !!p.probe, thesis: p.thesis, invalidation: p.invalidation, regime: p.regime, views: p.views, gap: p.gap ?? null, fast: !!p.fast, sit: p.sit || scoutPos.sit || [], ...(p.ent ? { ent: p.ent } : {}), lessonIds: [...new Set([...(scoutPos.lessonIds || []), ...(p.lessonIds || [])])], checked: false, peak: null, meas: undefined }); // 📏 평균 단가가 섞여 첫 체결 측정은 버림
        if (autoBuy) this.st.auto.bought += 1; // 🤖 v209 ➕ 가진 코인 추가 매수도 1번
        this.prices[p.market] = now; this.save();
        try { this.bsBuy?.(); } catch { /* 🌵 v196 🔧 검사: 🚩 선발대 채우기·➕ 추가 매수도 삼 */ }
        this.ui.say('BLITZ', `${wasScout ? '🚩' : '➕'} ${p.name} ${wasScout ? '선발대에 이어' : '가진 코인에'} ${f.qty.toFixed(6)}개를 더 샀습니다. 합계 평균 ${Math.round(entry).toLocaleString()}원 · 손절 ${Math.round(st2).toLocaleString()} · 목표 ${Math.round(scoutPos.target).toLocaleString()} · ${SCALP.checkMin}분 점검`);
        this.ui.fx('buy');
        this.ui.popup?.({ kind: 'buy', tag: wasScout ? 'scout' : 'add', name: p.name, krw: f.cost, stopPct: p.stopPct, targetPct: p.targetPct });
        return;
      }
      if (autoBuy) this.st.auto.bought += 1;
      try { this.bsBuy?.(); } catch { /* 🌵 v196 샀으니 가뭄 끝 (완화했으면 한 단계 되돌림) */ }
      const meas0 = J.fillMeas({ planPx: p.planPx, spM: p.spM, ob: f.ob, avg: f.avg, stopPct: p.stopPct }), lagS = p.seenAt > 0 ? Math.round((Date.now() - p.seenAt) / 1e3) : null; // 📏 측정만 (판단엔 안 씀)
      const meas = lagS != null && lagS >= 0 ? { ...(meas0 || {}), eLag: lagS } : meas0; // 📏 eLag: 회의가 가격을 본 시각 → 주문까지 초
      this.st.positions.push({ id: p.id, ...(p.mno ? { mno: p.mno } : {}), ...(meas ? { meas } : {}), ...(p.scalp ? { beR: beTuneFor(this.cfg).r, ...bePlusPos(this.cfg, J.trades()) } : {}), auto: answer !== '승인', scalp: !!p.scalp, market: p.market, name: p.name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: p.conf, ...(p.noCal ? { noCal: true } : {}), probe: !!p.probe, via: p.via || 'meet', ...(p.w ? { w: 1 } : {}), ...(p.ai ? { ai: { ...p.ai } } : {}) /* 🚀 */, thesis: p.thesis, invalidation: p.invalidation, regime: p.regime, views: p.views, gap: p.gap ?? null, fast: !!p.fast, sit: p.sit || [], lessonIds: p.lessonIds || [], ...(p.ent ? { ent: p.ent } : {}), ...(p.plan?.kn ? { kn: p.plan.kn, planSrc: p.plan.planSrc } : {}), ...(p.plan?.su ? { su: p.plan.su } : {}), ...(p.plan?.su ? this.suExitFields?.(p, f.avg, stop) || {} : {}) /* 🪤 v196 */, ...(Number.isFinite(p.cfd?.v) ? { cfv: p.cfd.v, ...(p.cfd.vv ? { cfw: p.cfd.vv } : {}), ...(p.cfd.cc ? { cfc: p.cfd.cc } : {}) } : {}), ...(p.px0 ? { px0: p.px0, t0: p.t0, ...(p.dipD ? { dipD: p.dipD } : {}), ...(p.ch ? { ch: 1 } : {}) } : {}), ...(p.sp0 ? { sp0: p.sp0, tp0: p.tp0 } : {}), ...styleFields(p.exitStyle), ...(p.xp && p.exitStyle ? { xp: 1 } : {}), ...(p.cb ? { cb: p.cb, ...(p.cbx ? { cbx: p.cbx } : p.cbe ? { cbe: p.cbe } : {}) } : {}), ...(p.vs ? { vs: { ...p.vs } } : {}), ...([0, 1, 2].includes(p.vsE) ? { vsE: p.vsE } : {}), ...(p.aT ? { aT: p.aT } : {}), ...(p.split ? { split: { rest: p.split.rest, at: Date.now() + p.split.afterMin * 60e3, stopPct: p.stopPct } } : {}), ...(p.zb ? { zb: p.zb } : {}), ...(p.cbA ? { cbA: 1 } : {}), ...(p.od ? { od: 1, og: p.og ? 1 : 0 } : {}), ...(p.big4 ? { big4: { ...p.big4 }, maxMin: p.big4.maxMin || 240 } : {}), ...(p.big4 && p.dca && !hand ? { dca: dcaInit(p.dca, f.avg, f.cost) } : {}) }); // 🐘 v186 이 보유만 4시간 계획으로 팖 · 🐘 v187 나눠 사기 계획 (1차만 삼)
      this.prices[p.market] = now;
      if (lotOf) { const np = this.st.positions.find(x => x.id === p.id); if (np) np.lotOf = lotOf.id; } // 🤝 v228.32 회의 몫 표시 (매도·성적은 몫마다 따로)
      if (ssp) { const np = this.st.positions.at(-1); if (np?.id === p.id) this.sspAttach?.(np, ssp, f, p.targetPct); } // ✂ v226.26 나눠 사기 계획 (실전: 나머지 반 대기 · 그림자: 짝 채점용)
      { const np = this.st.positions.at(-1); if (p.rp && np?.id === p.id) { np.rp = p.rp; if (p.rp.live && p.rp.f?.time > 0) np.maxMin = Math.min(np.maxMin || SCALP.maxMin, p.rp.f.time); } } // 📝🛡 v226.9 계획서 (실전이면 시간 한도)
      try { this.tp3Init?.(this.st.positions.at(-1)); } catch { /* 📈 v204 분할 익절 3단계 (스윙 보유만) */ }
      if (mk) this.makerStart?.(p, f, now, mk); // 💱 그림자: 산 뒤 그 코인 시세로 "매수호가에 걸었다면" (기록만)
      if (p.dw) driftFill(p.dw, Date.now(), now); // ⏱ 기다린 작전이 샀음 (짝 채점: 그 시각·시세)
      if (p.dw) chaseSet({ dw: p.dw }, 'buy'); // 🪝 ⏱ 대기와 합친 추격 대기가 샀음
      if (p.via === 'wait' || p.via === 'wbreak') waitBuy(p.market, Date.now(), now); // ⏳ 대기 작전으로 실제로 삼 (짝 채점 real)
      this.save();
      this.ui.say('BLITZ', `${p.name}${this.tno(this.st.positions.find(x => x.id === p.id))}${p.mno ? ` (${mTag(p.mno)})` : ''} ${f.qty.toFixed(6)}개를 평균 ${Math.round(f.avg).toLocaleString()}원에 샀습니다. 손절 ${Math.round(stop).toLocaleString()} · 목표 ${Math.round(target).toLocaleString()}${p.scalp ? ` · ${SCALP.checkMin}분 점검` : ''}`);
      this.ui.fx('buy');
      this.ui.popup?.({ kind: 'buy', name: p.name, krw: f.cost, stopPct: p.stopPct, targetPct: p.targetPct });
      if (hand) this.ui.say('GUARD', `앱 화면을 켜 두시면 제가 계속 감시하다가 팔 때 알려 드립니다. 앱을 닫을 땐 빗썸 앱 예약 주문으로 손절가 ${Math.round(stop).toLocaleString()}원을 걸어 두시면 안전합니다.`);
    } catch (e) {
      if (e?.nofill && !wasScout) this.tradeBack(); // 🔧 v199 하나도 안 사졌으면 오늘 매수 횟수를 돌려줌 (📖 v200 넓은 호가로 안 산 것도 nofill)
      if (e?.makerMiss) this.makerMissSay?.(p); else if (e?.bookSkip) this.ui.say('GUARD', e.message); else this.ui.say('GUARD', `매수 실패: ${this.fail(e).message}`);
    } // 💱 P2: 매수호가에 안 사지면 안 삼 (실패 아님) · 📖 v200 넓은 호가도 실패 아님
    finally { if (scoutPos) delete scoutPos.adding; }
  }
  // 🔧 v199 주문이 하나도 안 사짐(보내기 전 거절 · 0개 체결) → 오늘 매수 횟수 1 돌려줌 (결과를 모르는 주문은 그대로 셈)
  // 🔧 v222 💸 지정가 먼저 매도의 지금 값: 10초 안에 받은 값만 (낡으면 0 → 지정가를 바로 거두고 시장가)
  // 🔁 팔기로 했는데 실패·일부만 팔린 포지션: 10초 뒤 같은 이유로 다시 (자동 매도만) · 했으면 true · frac: 결과를 모르던 절반 매도는 절반만
  async sellAgainGo(pos, px, nowMs = Date.now()) {
    if (!pos.sellAgain || pos.mode === 'hand' || this.closing?.has(pos.id) || !(nowMs - pos.sellAgain.at >= 10e3) || !(px > 0)) return false;
    const sa = pos.sellAgain; delete pos.sellAgain;
    let saWhy = sa.why, saFr = sa.frac || 1;
    if (saFr < 1) { const sh = stopHit(pos, px, this.cfg); if (sh) { saWhy = pos.checked || pos.partialDone || pos.locked ? 'trailstop' : 'stop'; saFr = 1; } } // 🔧 v222 검사: 일부 매도를 다시 팔 때 손절선에 닿았으면 손절로 전부
    await this.close(pos, saWhy, px, saFr);
    return true;
  }
  pxFresh(m, ms = 10e3, now = Date.now()) { const pa = this.pxAt?.[m]; return pa && now - pa.at <= ms && this.prices?.[m] > 0 ? this.prices[m] : 0; }
  tradeBack() { if (this.st.day.trades > 0) { this.st.day.trades -= 1; this.save(); } }
  reject() { if (!this.st.pending || !waitsOnHuman(this.st.pending)) return; const p = this.closeAsk('반려'); this.ui.say('ACE', `알겠습니다. ${p.name}은 넘어가겠습니다.`); }

  async close(pos, why, px, fraction = 1) {
    if (S.roWatch() || this.roOn) { if (!S.roWatch()) this.roTick(); else this.log(`🪟 ${pos?.name || ''} 매도는 다른 창이 해요 (이 창은 보기만)`, 'GUARD'); return; } // 🔧 v183 · 이어받기 직전의 옛 보유로는 안 팖 (다시 읽은 보유로 다음 점검이 판단)
    // 같은 포지션을 두 번 팔지 않게 (5초마다 도는 점검이 겹칠 수 있음)
    this.closing ||= new Set();
    if (!this.st.positions.includes(pos) && !this.st.positions.some(p => p.id === pos.id)) return; // 이미 정리됨 (겹친 점검이 늦게 옴): 다시 팔거나 '수동 정리'로 두 번 적지 않게
    this.rollDay(); // 🕛 v226.10 자정 넘어 판 것은 오늘 칸에 (꺼진 동안 되짚기 매도 포함 · 판 몫의 어젯밤 평가 손익도 오늘 기준으로)
    this.exitTrack?.(pos, why); // 🚨 손절류 매도 시작 시각 (실전, 다른 매도가 도는 중이어도): 안 팔리면 30초 뒤 크게 알림
    if (this.closing.has(pos.id)) return;
    // ➕✂ 더 사는 중: 지금 일부만 팔지 않고, 다 산 뒤 다음 점검에서 합친 양을 전부 팖 (절반 익절은 다음 점검에 다시 판단)
    if (pos.adding) {
      if (fraction >= 1) { if (!pos.sellAgain) this.ui.say('WATCH', `${pos.name} 더 사는 중이라, 다 사면 전부 바로 팝니다.`); pos.sellAgain = { why, at: 0 }; this.save(); }
      return;
    }
    this.closing.add(pos.id);
    // 📋 지훈 말풍선 상세 (매도 회의가 방금 적었으면 그대로 둠)
    if (!(Date.now() - (pos.noteDone || 0) < 10e3)) {
      const held = Math.round((Date.now() - (pos.openedAt || Date.now())) / 60e3), f2 = n => Math.round(n).toLocaleString();
      const WHY = { stop: `지금 ${f2(px)}원이 ${pos.checked || pos.partialDone || pos.beDone ? '올린 ' : ''}손절선 ${f2(pos.stop)}원 이하로 내려옴 → 회의 없이 바로`, scalpmax: `보유 ${held}분이 최대 ${SCALP.maxMin}분에 닿음`, cutoff: '근무 끝(반납) 시각 전 정리 규칙', target: `지금 ${f2(px)}원이 목표가 ${f2(pos.target)}원 이상`, scalptime: `${SCALP.checkMin}분 점검에서 수익 기준 미달`, time: '오래 들고 있어도 안 움직여서 시간 손절', partial: '목표 도달: 절반 팔고 나머지는 추적', trailstop: `최고가에서 많이 빠져 추적 손절선 ${f2(pos.stop)}원 이하` };
      this.watchNote?.(pos, px, EXIT_LABEL[why] || why, [`이유: ${EXIT_LABEL[why] || why}`, WHY[why] || '', fraction < 1 ? `${Math.round(fraction * 100)}%만 팖` : '']);
    }
    this.breaker.recordToolUse('FIRM', 'order', { market: pos.market, side: 'ask' });
    try {
      // 절반 익절인데 남는 양이 최소 주문보다 작으면 그냥 전량 익절
      if (fraction < 1 && (pos.qty * (1 - fraction) * px < 6000 || pos.qty * fraction * px < 6000)) { fraction = 1; why = why === 'meethalf' ? 'meetsell' : 'target'; }
      const want = fraction < 1 ? pos.qty * fraction : pos.qty;
      let lsId = null; try { lsId = this.lsStart?.(pos, why, px) ?? null; } catch { /* 💸 v211B 그림자 지정가 (1호가 기록만) */ }
      let f = pos.mode === 'hand'
        ? { proceeds: want * px * (1 - this.cfg.feePct / 100), avg: px, fee: want * px * this.cfg.feePct / 100, qty: want }
        : await this.broker.sell(this.st, { ...pos, qty: want }, px, why, { whole: fraction >= 1, pxNow: m => this.pxFresh(m) }); // 🔧 v211 검사: 💸 호가가 신선하지 않을 때 지금 값 · 🔧 v222 10초 넘게 낡으면 0 (모르면 지정가를 바로 거둠)
      try { this.lsAfter?.(lsId, f); } catch { /* 💸 v211B 그림자 */ }
      if (!f.gone && !(f.qty > 0)) throw new Error('매도가 체결되지 않았습니다');
      if (!f.gone && !(f.proceeds > 0) && px > 0) { this.log(`⚠ ${pos.name} 매도 체결 금액을 못 읽어 지금 시세로 적어요 (−100%로 적지 않게)`); f = { ...f, proceeds: f.qty * px * (1 - this.cfg.feePct / 100), avg: px, est: 1 }; } // 🔧 v199 안전망
      if (f.recon && f.why) why = f.why; // 💾 결과를 모르던 매도를 잔고로 확인: 원래 이유로 기록
      noteFill(pos.market, 'sell', px, f, why);
      pos.origCost ||= pos.cost; pos.origQty ||= pos.qty;
      // 절반 익절, 또는 일부만 팔림: 남은 양은 계속 들고 감시
      if (!f.gone && f.qty < pos.qty * 0.999) {
        const part = f.qty / pos.qty, partCost = pos.cost * part, partPnl = f.proceeds - partCost;
        this.rollDay(); this.dayCarry(pos, part); // 🔧 v199 판 몫의 어젯밤 평가 손익 (🕛 v226.10 날짜 먼저)
        pos.qty -= f.qty; pos.cost -= partCost; pos.partPnl = (pos.partPnl || 0) + partPnl; this.dayNow().realized += partPnl;
        (pos.outs ||= []).push([Date.now(), +f.avg, +f.qty]); // 📏 나눠 판 기록 (매도 회의 실제 경로 채점: 들고 간 뒤 판 값 평균)
        if (why === 'partial' && pos.tp3) { pos.partialDone = true; this.ui.fx('win'); } // 🐞 v226.14 📈 분할 익절 단계: 말·선·추적은 tp3Act 가 (틀린 '최고가에서 X% 빠지면' 말 안 함) · 절반 익절 표시는 그대로 (추적 손절 이름·본전 말 안 겹치게)
        else if (why === 'partial') {
          pos.partialDone = true; pos.peak = px;
          pos.trailPct = Math.min(3, Math.max(0.8, (pos.entry - pos.initStop) / pos.entry * 100));
          pos.stop = Math.max(pos.stop, pos.entry * (1 + roundTripPct(this.cfg) / 100));
          this.ui.say('BLITZ', `🎯 ${pos.name}${this.tno(pos)} 목표가 도달! ${(part * 100).toFixed(0)}% 먼저 팔아 ${Math.round(partPnl).toLocaleString()}원 챙겼습니다. 나머지는 최고가에서 ${pos.trailPct.toFixed(1)}% 빠지면 팝니다.`);
          this.ui.fx('win');
          this.ui.popup?.({ kind: 'part', name: pos.name, pnl: Math.round(partPnl), why: `${(part * 100).toFixed(0)}% 먼저 익절` });
        } else if (why === 'meethalf') {
          // 매도 회의 절반: 나머지는 본전 위 손절선 (지금 본전보다 높을 때)
          //  목표가·20분 점검에서 판 거면 나머지는 '더 들고 가기'·'5분 더 보기'와 같은 계획 (안 그러면 같은 신호로 5초 뒤 나머지까지 팔림)
          pos.halfDone = true;
          const { be, plus } = beLine(pos, this.cfg), sig = pos.halfSig, f2 = n => Math.round(n).toLocaleString();
          delete pos.halfSig;
          if (px > be * (plus ? BE_ARM : 1.001)) pos.stop = Math.max(pos.stop, be);
          const k = sig === 'target' || sig === 'scalptime' ? normalize({ decision: sig === 'target' ? 'LET_RUN' : 'HOLD_MORE' }, sig, pos, px, { sellKept: this.cfg.sellFix !== false && keptTooLong(J.sellMeetStats()) }) : null;
          if (k?.act === 'run' || k?.act === 'more') this.keepPlan(pos, k, px);
          else if (k) pos.sellAgain = { why, at: 0 }; // 잠글 손절선이 현재가 위 · 이미 한 번 더 봄 · '더 들고 가기' 채점 나쁨 → 나머지도 다음 점검에 팖
          this.ui.say('WATCH', `${pos.name}${this.tno(pos)} 절반 팔았습니다 (${f2(partPnl)}원). 나머지는 ${k?.act === 'run' ? `더 들고 갑니다: 손절선 ${f2(pos.stop)}원으로 번 돈을 잠갔고, 최고가에서 ${SELL.runTrailPct}% 빠지면 팝니다` : k?.act === 'more' ? `${SELL.moreMin}분만 더 봅니다: 손절선 ${f2(pos.stop)}원. 그때도 +${SCALP.keepPct}% 못 가면 팝니다` : k ? '바로 팝니다' : `손절선 ${f2(pos.stop)}원으로 지켜봅니다`}.`);
        } else { pos.sellAgain = { why, at: Date.now() }; this.ui.say('WATCH', `${pos.name}${this.tno(pos)} 일부(${(part * 100).toFixed(0)}%)만 팔렸습니다. 남은 양은 바로 다시 팝니다.`); }
        try { tgSell(pos, { half: true, pct: partCost > 0 ? partPnl / partCost * 100 : 0, pnl: partPnl, why: EXIT_LABEL[why] || why, holdMin: (Date.now() - (pos.openedAt || Date.now())) / 60e3 }, this.cfg); } catch { /* ✈️ v216 절반·일부 매도 알림 */ }
        this.save();
        return;
      }
      this.st.positions = this.st.positions.filter(p => p.id !== pos.id); pos.closedWhy = why;
      if (f.dust) this.ui.say('WATCH', `${pos.name} 남은 양이 5,000원 미만이라 빗썸에서 팔 수 없어 기록만 정리했습니다.`);
      const pnl = (f.gone ? pos.qty * (f.avg || px) * (1 - this.cfg.feePct / 100) - pos.cost : f.proceeds - pos.cost * (f.qty / pos.qty || 1)) + (pos.partPnl || 0); // 🧹 계좌에 이미 없음: 지금 시세로 판 것으로 셈
      const lastPnl = pnl - (pos.partPnl || 0);
      this.dayNow().realized += lastPnl; this.dayCarry(pos);
      const au = this.st.auto;
      if (this.autoOn && !(au.maxBuys && au.bought >= au.maxBuys)) this.st.lastCycle = 0; // 오토 모드: 끝나면 바로 다시 분석
      this.save();
      const label = f.gone ? EXIT_LABEL.gone : EXIT_LABEL[why] || why;
      const pct = pnl / (pos.origCost || pos.cost) * 100; // 수수료·절반 익절까지 합친 실제 수익률
      if (pos.ssp) { try { this.sspClose?.(pos, { pnl, pct, px: f.avg || px }); } catch { /* ✂ v226.26 짝 채점만 (매매와 무관) */ } }
      this.ui.say('BLITZ', f.gone ? `🧹 ${pos.name}${this.tno(pos)} ${f.dust ? '찌꺼기 정리' : '이미 계좌에 없음 (빗썸 앱에서 직접 판 것으로 봄)'}: 지금 시세 ${Math.round(f.avg || px).toLocaleString()}원으로 '${label}' ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% (${Math.round(pnl).toLocaleString()}원) 기록했습니다.` : `${isSqzhPos(pos) && !String(label).includes('🗜') ? '🗜 ' : ''}${label}: ${pos.name}${this.tno(pos)} ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% (${Math.round(pnl).toLocaleString()}원, 수수료 포함)`);
      this.ui.fx(pnl >= 0 ? 'win' : 'lose');
      if (!f.gone) this.ui.popup?.({ kind: 'sell', name: pos.name, pct: +pct.toFixed(2), pnl: Math.round(pnl), why: label });
      if (!f.gone) { try { tgSell(pos, { pct, pnl, why: label, holdMin: (Date.now() - pos.openedAt) / 60e3 }, this.cfg); } catch { /* ✈️ v216 매도 알림 (줄에만 넣음) */ } }
      // 매도 회의로 절반 판 거래는 나머지가 규칙(손절·추적·시간)으로 끝나도 '매도 회의 절반'으로 기록 (부검이 회의 거래로 셈, 실제 마지막 이유는 restWhy)
      const tw = pos.halfDone && ['stop', 'trailstop', 'target', 'partial', 'scalptime', 'scalpmax', 'time'].includes(why) ? 'meethalf' : why;
      const trade = { at: new Date().toISOString(), pid: pos.id, ...(pos.no ? { no: pos.no } : {}), ...(pos.mno ? { mno: pos.mno } : {}), market: pos.market, name: pos.name, entry: pos.entry, exit: f.avg, pnl: Math.round(pnl), pct: +pct.toFixed(2), why: tw, ...(tw !== why ? { restWhy: why } : {}), holdMin: Math.round((Date.now() - pos.openedAt) / 60e3), conf: pos.conf, ...(pos.noCal ? { noCal: true } : {}), probe: !!pos.probe, thesis: pos.thesis, invalidation: pos.invalidation, regime: pos.regime, mode: pos.mode, auto: !!pos.auto, views: pos.views, ...(pos.via ? { via: pos.via } : {}), ...(pos.w ? { w: 1 } : {}), ...(pos.scoutBuy ? { scout: true } : {}), ...(Number.isFinite(pos.gap) ? { gap: pos.gap } : {}), ...(pos.fast ? { fast: true } : {}),
        sit: pos.sit || [], ...(pos.ent ? { ent: pos.ent } : {}), maxPct: pos.maxPx ? +((pos.maxPx / pos.entry - 1) * 100).toFixed(2) : null,
        opened: new Date(pos.openedAt).toISOString(), stopPct0: pos.initStop ? +((1 - pos.initStop / pos.entry) * 100).toFixed(2) : null, targetPct0: pos.target ? +((pos.target / pos.entry - 1) * 100).toFixed(2) : null, ...(pos.exitStyle ? { exitStyle: pos.exitStyle } : {}), ...(pos.xp ? { xp: 1 } : {}), ...(pos.cb ? { cb: pos.cb, ...(pos.cbx ? { cbx: pos.cbx } : pos.cbe ? { cbe: pos.cbe } : {}) } : {}), ...(pos.vs ? { vs: pos.vs } : {}), ...([0, 1, 2].includes(pos.vsE) ? { vsE: pos.vsE } : {}), ...(pos.aT ? { aT: pos.aT } : {}), ...(pos.orphan ? { orphan: 1 } : {}), ...(pos.recon ? { recon: 1 } : {}), ...(pos.splitDone ? { split: true } : {}), ...(pos.cbA ? { cbA: 1 } : {}), ...(pos.big4 ? { big: 1 } : {}), ...(pos.dca ? { dca: pos.dca.filled || 1 } : {}), ...(pos.ssp?.live ? { ssp: pos.ssp.st === 'done' ? 2 : 1 } : {}) /* ✂ v226.26 실전 나눠 사기: 1 = 반만 · 2 = 나머지까지 (한 거래) */,
        ...(pos.px0 ? { px0: pos.px0, t0: pos.t0, ...(pos.dipD ? { dipD: pos.dipD } : {}), ...(pos.ch ? { ch: 1 } : {}) } : {}), ...(pos.sp0 ? { sp0: pos.sp0, tp0: pos.tp0 } : {}), ...(pos.nml ? { nml: pos.nml } : {}), ...(pos.kn ? { kn: pos.kn, planSrc: pos.planSrc } : {}), ...(pos.su ? { su: pos.su } : {}), ...(pos.xc ? { xc: pos.xc } : {}), ...(pos.fd ? { fd: { ...(pos.fd.p ? { p: pos.fd.p } : {}), ...(pos.fd.wk ? { wk: pos.fd.wk } : {}) } } : {}), ...(pos.beSoon ? { bs: 1 } : {}), ...(Number.isFinite(pos.cfv) ? { cfv: pos.cfv, ...(pos.cfw ? { cfw: pos.cfw } : {}), ...(pos.cfc ? { cfc: pos.cfc } : {}) } : {}), ...(pos.nmv ? { nmv: pos.nmv } : {}), ...(pos.outs ? { outs: [...pos.outs, [Date.now(), +f.avg, +f.qty]] } : {}),
        ...(pos.meas || {}), ...(pos.wsPeak > 0 && pos.entry > 0 ? { wsPk: +((pos.wsPeak / pos.entry - 1) * 100).toFixed(2) } : {}), ...(pos.ran ? { ran: true } : {}), ...(pos.ride && pos.target > 0 && pos.entry > 0 ? { ride: 1, tgtPct: +((pos.target / pos.entry - 1) * 100).toFixed(3) } : {}), ...(pos.zb ? { zb: pos.zb } : {}), ...(pos.od ? { od: 1, og: pos.og ? 1 : 0 } : {}), ...(this.beFields?.(pos, tw) || {}) }; // 🔬 부검 기준 (눌림 전 값 · 넓히기 전 손절 · 회의가 팔려던 값) · 📏 측정 (체결 순간 호가 차이 · 회의→체결 차이 · 빠른 감시 최고가)
      if (pos.dk?.ent) trade.dk = { ent: pos.dk.ent }; // 🎯 v225 유진 산 방식 (지정가 · 재호가 · 시장가 따라 사기)
      if (pos.dk?.loose) trade.dk = { ...(trade.dk || {}), loose: 1, ...(pos.dk.lw ? { lw: pos.dk.lw } : {}) }; // 🎯 v226.31 유진 완화 매수 (일지 표시 · 자동 되돌리기 · 증명·고르기 증거에서 뺌)
      if (pos.dk?.trial) trade.dk = { ...(trade.dk || {}), trial: 1 }; // 🟡 유진 시험 매수 (증명 전 코인 ×0.5 · 자동 되돌리기 셈)
      if (pos.dk?.re || pos.dk?.bt) trade.dk = { ...(trade.dk || {}), ...(pos.dk.re ? { re: 1 } : {}), ...(pos.dk.bt ? { bt: 1 } : {}) }; // ↩📚 v228.38 눌림 재진입 · 봉 증명 (자동 되돌리기 셈)
      if (pos.dk?.wide) trade.dk = { ...(trade.dk || {}), wide: 1 }; // 📏 유진 넓은 손절 (ATR 맞춤 · 크기 ×1.2÷손절% · 자동 되돌리기 셈)
      if (pos.dk?.evx) trade.dk = { ...(trade.dk || {}), evx: 1 }; // 🔓 v228.44 ② 유진 새 문턱 덕분에만 산 매수 (첫 20번 ×0.5 · 자동 되돌리기 셈)
      if (pos.hu && pos.via === 'hunt') trade.hu = { ...(Number.isFinite(pos.hu.tc) ? { tc: pos.hu.tc } : {}), ...(Number.isFinite(pos.hu.tcB) ? { tcB: pos.hu.tcB } : {}), ...(Number.isFinite(pos.hu.tcL) ? { tcL: pos.hu.tcL } : {}), ...(pos.hu.tg ? { tg: pos.hu.tg } : {}), ...(pos.hu.tgv ? { tgv: pos.hu.tgv } : {}) }; // 📈 v225.2 급등 매수 민재 점수 · 관문 켜고 산 것 (v225.6: 점수 두 개 · tg = 'B' | 'L' · 예전 1)
      { const ai = { ...(pos.ai || {}), ...(AL.brdOf(pos) ? { brd: 1 } : {}) }; if (Object.keys(ai).length) trade.ai = ai; } // 🚀 거래량 늘리기 꼬리표 (rp 쉼 맛보기 · dw 눌림 실전 · brd 시장 폭 20~30%) → 자동 되돌리기
      if (pos.dk?.hot) trade.hot = 1; // 🔧 v213 검사: 🔥 급등 자리 실전 (v219: 하준 급등 사냥 성적·쉼·관문에 셈 · 데스크 쉼엔 안 셈)
      if (!f.gone) Object.assign(trade, this.exitMeas?.(pos, why, f.avg) || {}); // 📏 손절류 매도: 신호→체결 초 · 손절선보다 아래서 팔린 %
      if (!f.gone) { try { this.xxClose?.(pos, trade, why, f); } catch { /* ⏱🪤 v211B 그림자·실전 줄 */ } }
      if (!f.gone) { try { this.rpClose?.(pos, f, Date.now(), pct); } catch { /* 📝🛡 v226.9 계획서 그림자 대기 줄 */ } }
      if (!f.gone) { try { this.wallClose?.(pos, trade); } catch { /* 🧱 v210 그림자 채점 */ } this.addCum(trade); J.logTrade(trade); J.scoreLessons(pos.lessonIds, trade.pct, trade.mode || this.cfg.mode); try { this.reArm?.(pos, trade); } catch { /* 🔁 v203 익절 뒤 재진입 감시 */ } }
      else { const g = this.goneTrade(trade, f); this.addCum(g); J.logTrade(g); } // 🧹 '수동 정리': 오늘 손익·손실 한도·누적·일지는 맞게, 학습(부검·복기·유형 성적)엔 안 씀
      if (!f.gone && this.cfg.mode !== 'hand') { try { this.bsClose?.(trade.pct); } catch { /* 🌵 v196 연속 손실 2번이면 완화 한 단계 되돌림 */ } }
      if (!f.gone) this.reviewMaybe().catch(e => this.log(`복기 회의 오류: ${e.message}`));
      if (!f.gone && pct < 0) this.talkMaybe().catch(() => {}); // 🗣 손실 거래 → 복기 대화 (AI 1번 · 가장 싼 모델 · 하루 한도)
      if (!f.gone) try { this.tuneMaybe(); } catch (e) { this.log(`자동 조정 오류: ${e.message}`); } // 📚 새 거래가 쌓였으면 승우 복기 회의
      if (!f.gone && this.cfg.tradeReflect === true && this.llm.ready && !aiSideOut(this.st.day, this.cfg)) { // 거래마다 교훈 한 줄 (예전 방식, 기본 끔: 복기 회의로 대체)
        this.reflectLater(trade, { date: this.ph().kst.date, market: pos.market, outcome: pnl >= 0 ? '수익' : '손실', sit: pos.sit || [], regime: pos.regime || null }).catch(() => {});
      }
    } catch (e) {
      // 🔁 다시 시도: 손절처럼 매번 다시 걸리는 이유가 아니어도(회의 매도·유의 공지 등) 10초 뒤 같은 이유로 다시 팖
      if (fraction >= 1 || e?.lsOpen) { pos.sellAgain = { why, at: Date.now(), ...(fraction < 1 ? { frac: fraction } : {}) }; this.save(); } // 🔧 v222 💸 지정가가 걸려 있을 수 있는 일부 매도도 다시 (그래야 다음 매도가 걸린 주문부터 확인)
      (this.sellFailAt ||= {})[pos.id] = Date.now(); // ⚡ v197 검사: 실시간 점검은 10초 동안 이 보유를 다시 팔지 않음 (절반 매도 실패 포함)
      this.ui.say('WATCH', `${pos.name} 매도 실패: ${this.fail(e).message}. 다시 시도합니다.`);
      this.exitFailed?.(pos, e); // 🚨 손절류면 3번째 실패에 바로 알림
    }
    finally { this.closing.delete(pos.id); }
  }
  // ── 📡 보유 감시 (지훈 WATCH) ─────────────────────────
  sellMeetOn() { return this.cfg.sellMeet !== false && this.llm.ready && !this.st.credit && !aiMeetOut(this.st.day, this.cfg); } // 다 쓰면 코드 매도 규칙
  // 💳 충전금 부족: 알림은 처음 한 번만, 그 뒤엔 조용히 쉬다가 30분마다 한 번 다시 시도
  creditOut() {
    const first = !this.st.credit;
    this.st.credit = { at: Date.now(), since: this.st.credit?.since || Date.now() };
    if (first) {
      this.ui.say('ACE', '💳 Anthropic API 충전금이 다 떨어졌어요. console.anthropic.com → Plans & Billing 에서 충전해 주세요. 충전될 때까지 회의를 쉬고 30분마다 한 번씩 다시 시도합니다 (지금 분석을 누르면 바로 시도). 보유 코인 손절·익절은 코드가 계속 지킵니다.');
      this.ui.alert?.();
    }
    this.save();
  }
  creditWait(now = Date.now()) { return !!this.st.credit && now - this.st.credit.at < CREDIT.retryMin * 60e3; }
  creditBack() {
    if (!this.st.credit) return;
    delete this.st.credit;
    this.ui.say('ACE', '💳 충전 확인! AI 회의를 다시 시작합니다.');
  }
  // ⏸ v228.34 why: 누가 멈췄나 {by:'owner'|'drain'|'lease'|'guard'..., why} (없으면 대표님) → st.killWhy · 자동 멈춤이면 이유를 말함
  toggleKill(why = null) {
    this.st.kill = !this.st.kill;
    const w = why && typeof why === 'object' && typeof why.by === 'string' ? why : null;
    this.st.killWhy = this.st.kill ? { by: w?.by || 'owner', why: String(w?.why || '').slice(0, 80), at: Date.now(), ...(w?.auto ? { auto: true, ...(w.ac ? { ac: w.ac } : {}) } : {}) } : null;
    if (!this.st.kill) this.cancelFlat(); this.save();
    const auto = this.st.kill && this.st.killWhy.by !== 'owner';
    this.ui.say('GUARD', !this.st.kill ? '▶ 새 매수를 다시 합니다.' : auto ? `⏸ 새 매수 자동 멈춤: ${this.st.killWhy.why || this.st.killWhy.by} · 보유 손절·정리는 계속` : '⏸ 새 매수 멈춤! 새로 사지 않습니다. 보유 코인 손절·정리는 계속 지킵니다.');
    if (auto && this.st.killWhy.by !== 'drain') { try { this.ui.alert?.(); } catch { /* 알림만 */ } }
  }
  resetDry() {
    const cum = { ...this.st.cum }; delete cum.dry; // 실전·직접 누적은 그대로 (일지는 1000건만 남아 다시 채우면 줄어듦)
    this.st = structuredClone(S.DEFAULT_STATE); this.st.cum = cum;
    S.save('journal', J.trades().filter(t => t.mode !== 'dry'));
    if (S.load('hodl', null)?.mode === 'dry') S.save('hodl', null); // 📊 가상 기준점도 다시 잡음 (가상 잔고가 처음으로 돌아가서)
    this.save();
  }
}
Object.assign(Engine.prototype, watchMethods, shadowMethods, sellMethods, fastMethods, surgeMethods, newsMethods, chiefMethods, inspMethods, rescueMethods, themeMethods, ubtMethods, talkMethods, simUpMethods, v175Methods);
Object.assign(Engine.prototype, makerMethods, hourMethods); // 💱 v173 매수호가 대기 · 🕒 시간대 쉼
Object.assign(Engine.prototype, leverMethods); // 📋 v176
Object.assign(Engine.prototype, xxMethods); // ⏱🪤💸 v211B
Object.assign(Engine.prototype, rpMethods); // 📝🛡 v226.9
Object.assign(Engine.prototype, wallMethods); // 🧱 v210 호가 벽
Object.assign(Engine.prototype, deskMethods); // 🎯 v212 전담 데스크
Object.assign(Engine.prototype, wlMethods); // 📡 v226.30 지훈 작동 불빛
Object.assign(Engine.prototype, deskPlusMethods); // 🌒⚡ v213 유진 강화
Object.assign(Engine.prototype, deskSwapMethods); // 🎯 v226.19 유진 1시간 교체
Object.assign(Engine.prototype, sqzhMethods); // 🗜 v226.29 유진 히스토그램 매매
Object.assign(Engine.prototype, deskStudyMethods); // 🎓 v215 유진 공부 순환
Object.assign(Engine.prototype, huntMethods); // 🔥 v219 하준 급등 사냥
Object.assign(Engine.prototype, deskDeepMethods, deskNoteMethods, deskPlanMethods); // 🔬📓🗺 v218 유진 개인 트레이더
Object.assign(Engine.prototype, evMethods); // 🎯 v179 기대 수익 관문
Object.assign(Engine.prototype, tnMethods); // 🏆🤝 v180 토너먼트 · 합의실
Object.assign(Engine.prototype, cnbMethods); // 🤝 v182 합의 가점
Object.assign(Engine.prototype, vsMethods); // 🗳⚖ v226.12
Object.assign(Engine.prototype, dvMethods); // 🗣📏 v225.7 토론 가치 · 근거별 무게
Object.assign(Engine.prototype, cfMethods); // 📊 v190 차트 특징
Object.assign(Engine.prototype, bigMethods); // 🐘 v186 큰 코인 4시간 길
Object.assign(Engine.prototype, dcaMethods); // 🐘 v187 큰 코인 나눠 사기
Object.assign(Engine.prototype, sspMethods); // ✂ v226.26 스캘핑 나눠 사기
Object.assign(Engine.prototype, v183Methods);
Object.assign(Engine.prototype, zoMethods); // 🧑‍⚖️ v191 도현 빼기 (성안 타이밍 그림자 채점 · 📣 하루 한 번)
Object.assign(Engine.prototype, suMethods); // 📐 v195
Object.assign(Engine.prototype, v196Methods); // 🎚 v196
Object.assign(Engine.prototype, imMethods); // 🎯 v198 즉시 회의
Object.assign(Engine.prototype, fnMethods, clMethods, stlMethods, mjMethods); fnInstall(Engine.prototype); // 📉📐😴🧾 v202
Object.assign(Engine.prototype, v204Methods); // 📢📦🚀⏱🧪📈⏳ v204
Object.assign(Engine.prototype, rbMethods); // 🧪 v207 운 거르기
Object.assign(Engine.prototype, csMethods); // ⚡ v205 차트 신호
Object.assign(Engine.prototype, v206Methods); // 🎯⏳🔍 v206
Object.assign(Engine.prototype, bsMethods); // 💪 v196 매수 강도
Object.assign(Engine.prototype, rsMethods, snMethods); // 🔬🛡 v201
Object.assign(Engine.prototype, bookMethods, gapMethods); // 📖📵 v200
Object.assign(Engine.prototype, yrMethods); // 📈 v189 // 🚦📰 v183
Object.assign(Engine.prototype, v203Re, v203Wf, v203Tf, v203Lst); // 📐🔁⏳🆕 v203
Object.assign(Engine.prototype, v211Methods); // 🟢🎓⚡📏 v211
Object.assign(Engine.prototype, epMethods); // 🧑‍💼🛡 v228.13 주문 방식 고르기
export { roundTripPct };
// ☁️ v228 서버 모드 안전망 (본래 함수는 v226.8 그대로 · 앞에서 한 번만 확인)
//  · 서버가 매매 주인(S.srvView)이면 이 폰은 근무·회의·오토·새 매수 멈춤을 안 함 (버튼은 main.js 가 서버로 보냄)
//  · 서버 모드로 넘기는 몇 초(switchHold)는 새 회의만 안 엶 (손절 감시는 그대로)
for (const k of ['start', 'startAuto', 'toggleKill']) {
  const f0 = Engine.prototype[k];
  Engine.prototype[k] = function (...a) { if (S.srvView()) return this.ui.say('GUARD', SRV_VIEW_MSG); return f0.apply(this, a); };
}
{
  const c0 = Engine.prototype.cycle;
  Engine.prototype.cycle = async function (...a) {
    if (S.srvView()) { if (!this.busy) this.ui.say('GUARD', SRV_VIEW_MSG); return; }
    if (S.storeIssue.switchHold) return;
    return c0.apply(this, a);
  };
}
// 🔮👔 v228.34 (맨 끝에 붙임 · 위 본문은 그대로): 회의 자료에 이번 회의 종류·들고 있는 코인 (다인 거절 예측은 정기 회의·안 든 코인만) · 승우 거절권만으로 산 회의는 기록 (자동 되돌리기)
import { avMark } from './acevo.js';
{
  const m0 = Engine.prototype.meetCtx;
  Engine.prototype.meetCtx = function (...a) { const o = m0.apply(this, a); try { o.dpr = { via: this.via || 'meet', held: (this.st?.positions || []).map(p => p.market) }; } catch { /* 없으면 예측 안 씀 */ } return o; };
  const p0 = Engine.prototype.propose;
  Engine.prototype.propose = Object.assign(async function (res, ...a) { const o = await p0.call(this, res, ...a); try { if (res?.ace?.av && (o === 'buy' || o === 'probe')) avMark(res); } catch { /* 기록만 */ } return o; }, p0); // 표시(fnW 등) 그대로 → 📉 깔때기가 두 번 안 감쌈
}
// 🤝 v228.32 같은 코인 코드 몫 · 회의 몫 (몫마다 매도 · 찌꺼기는 같이 · 급한 정리는 둘 다)
Object.assign(Engine.prototype, lotMethods); installLots(Engine.prototype);
import { waitLog, waitClusters } from './waitscore.js'; // 🚀 거래량 늘리기 (위 줄들은 v226.8 비교 시험 때문에 그대로 · import 는 어디 있어도 먼저 읽힘)
import * as AL from './allin.js'; // 🚀 ① 대기 유지 · ② 막힌 대기 되돌림 · ④ 쉼 맛보기 · ⑤ 유진 기대 · ⑥ 눌림 그림자 · ⑧ 시장 폭 20~30%
// 💸 v228.41 진짜 하루 AI 상한 (맨 끝에 붙임 · 위 본문은 그대로): AI 창구에 문지기 · 비용이 날 때 st.day.aiTrue 에도 더함 (🧹 초기화로 안 줄어듦)
import { aiTrueAdd, aiTrueGate, aiTrueOf } from './aitrue.js';
{
  const r0 = Engine.prototype.reload;
  Engine.prototype.reload = function (...a) {
    const out = r0.apply(this, a);
    try {
      const llm = this.llm, c = llm?.claude;
      if (llm) llm.gate = () => aiTrueGate(this);
      if (this.st?.day) this.st.day.aiTrue = aiTrueOf(this.st.day); // 💸 업그레이드 날: 이미 쓴 aiKRW 를 먼저 박아 둠 (초기화가 예산을 다시 못 열게)
      if (llm && !llm.onCost?.aiTrue) { // 💸 llm.onCost(묶음 반성 비용)와 claude.onCost 둘 다 같은 감싼 함수로
        const oc = llm.onCost || c?.onCost || (() => {});
        const w = Object.assign((usd, u, who) => { oc(usd, u, who); try { aiTrueAdd(this.st?.day, (+usd || 0) * (+this.cfg?.usdKrw || 0)); } catch { /* 기록만 */ } }, { aiTrue: 1 });
        llm.onCost = w; if (c) c.onCost = w;
      } else if (c && !c.onCost?.aiTrue) c.onCost = llm.onCost;
    } catch { /* 없으면 예전 그대로 */ }
    return out;
  };
}
import './slipfill.js'; // 📏 v228.41 실전 체결마다 실제 미끄러짐 기록 (브로커를 바깥에서 감쌈)
// 🔄 v228.46 토론 기여도 채점 (맨 끝에 붙임 · 위 본문은 그대로): 근거별 무게 판정(10분마다) 때 같이 채점 · 자동 판정
import { methods as dcMethods } from './debcon.js';
Object.assign(Engine.prototype, dcMethods);
{
  const t0 = Engine.prototype.dvTick;
  Engine.prototype.dvTick = function (...a) { const r = t0.apply(this, a); try { this.dcTick?.(); } catch { /* 기록만 · 매매 그대로 */ } return r; };
}
// 🛡 v228.46 리스크팀 (맨 끝에 붙임 · 위 본문은 그대로): 🔧 깃발 기준 자동 조정 (그림자 → 증명 → 적용) · 🌊 호가 깊이 충격 (실전 매수 크기 줄이기)
import { ftSync, ftRun, FT } from './flagtune.js';
import { dcHookOf, dcPopWrap } from './depthcap.js';
{
  const r0 = Engine.prototype.reload;
  Engine.prototype.reload = function (...a) {
    const out = r0.apply(this, a);
    try { ftSync(this.cfg); if (this.broker) this.broker.dcHook = dcHookOf(this); dcPopWrap(this); } catch { /* 없으면 예전 그대로 */ }
    return out;
  };
  // 15분에 한 번 (매도 뒤 자동 조정 · 회의 돌 때) · 서버 보기 폰은 안 돎 (서버가 함)
  Engine.prototype.flagTuneMaybe = function (now = Date.now()) {
    try {
      ftSync(this.cfg);
      if (S.srvView() || now - (this.ftAt || 0) < FT.runMs) return null;
      this.ftAt = now;
      const ch = ftRun(J.preds(), this.cfg.flagTune, now);
      if (ch?.length) this.ui.say('SIM', `🔧 리스크팀 깃발 기준: ${ch.map(c => c.why).join(' / ')}`);
      return ch;
    } catch (e) { try { this.log(`깃발 기준 조정 오류: ${e.message}`); } catch { /* 기록만 */ } return null; }
  };
  const t0 = Engine.prototype.tuneMaybe;
  Engine.prototype.tuneMaybe = function (...a) { const out = t0.apply(this, a); this.flagTuneMaybe(); return out; };
  const c0 = Engine.prototype.cycle;
  Engine.prototype.cycle = async function (...a) { const out = await c0.apply(this, a); this.flagTuneMaybe(); return out; };
}
// 📏 v228.45 지훈 학습 목표가 (맨 끝에 붙임 · 위 본문은 그대로): 틱·빠른 감시 앞에서 보유 길(최고·최저) · 누적 기록 앞에서 MFE·MAE·그림자 채점 · 증명되면 새 매수 목표만
import { installMfe } from './mfetgt.js';
installMfe(Engine.prototype);
import { installSoft } from './softgate.js'; // 🟠🏜 v228.43 쉼 시간엔 절반 크기로 · 가뭄 모드 (맨 끝에 붙임 · 위 본문은 그대로)
installSoft(Engine);
import { installSp } from './simpass.js'; // 🎯🔭 v228.51 시완 통과 순서 · 넓게 훑기: 훑기 자료에 들고 있는·대기·막힌 코인 (맨 끝에 붙임 · 위 본문은 그대로)
installSp(Engine);
