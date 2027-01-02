import { EASE_AT } from './smallbuy.js'; // 🆕 v228.232
import { Office, AGENTS, nameOf, roleOf, avatar } from './office.js';
import { mfeLine, mfeBoard } from './mfetgt.js'; // 📏 v228.45 보유 카드 학습 목표 줄 · v228.64 장치 현황판 길별 줄
import { tlLine, tlBoard } from './tplimit.js'; // 🎯 v228.69 목표가 미리 걸기 (보유 카드 · 장치 현황판)
import { dlLine, dlBoard } from './desklock.js'; // 🔒 v228.64 유진 이익 잠금 (보유 카드 · 장치 현황판)
import { yjmHtml } from './deskfam.js'; // 🟢📦 v228.68 유진 신호 종류 증명 · 자리 (장치 현황판 두 줄)
import { autoSleepDue } from './office3d.js';
import { frameMode } from './office3d.js'; // 🏆 v226.13 결과 연출 줄 (절전·숨김이면 멈춤)
import { FxQueue, fxOf, reactPlan, fxRoute, VisGate, VIS_FNS } from './fx3d.js'; // 🏆 v226.13 3D 결과 연출 · 🎬 v226.28 팝업 뒤 회의 연출
import { faceVer, faceShots, glInfo } from './office3d.js'; // 🧑 v221 직원 카드 얼굴
import { cwInstall, cwSum, cwHtml } from './labcw.js'; import { mjInstall, mjSum, mjHtml, mjIdle } from './labmj.js'; import { ehInstall, ehSum, ehHtml, ehFindMark } from './labeh.js'; // 🧪 v228.79 B1 1차 출근 (🧾 채원 · 👀 무진 · 🔬 은호)
import { iaInstall, iaWrapBroker, iaSum, iaHtml, iaMode } from './labia.js'; import { hrInstall, hrSum, hrHtml, hrCardHtml } from './labhr.js'; import { tyInstall, tySum, tyHtml } from './labty.js'; import { syInstall, sySum, syHtml } from './labsy.js'; // 🧪 v228.82 B1 2차 출근 (📏 이안 · 🧯 하람 · 📍 태윤 · 🗂 소율)
import { apInstall, apHtml } from './labap.js'; import { rfInstall, rfSum, rfHtml } from './labrf.js'; import { qaInstall, qaSum, qaHtml, qaBad } from './labqa.js'; // 🧮🩺 v228.92 B1 3차 출근 (규리 증명 심판 · 보미 매매 품질)
import { bmInstall, bmSum, bmIn, bmHtml, bmHeadText, bmMeetNow } from './labmeet.js'; // 🏛 v228.103 B1 연구실 회의실 (📌 공용 게시판 · 🗣 연구 회의 · ☁️ 폰은 서버 lbm)
import { stkGuardBind } from './stockguard.js'; // 📈 v228.170 주식팀 모의 보호 (증명 기준·아이 예산·분리 · 저장만 연결 · 요청·거래 없음)
import { stkLogBind } from './stockcore.js'; // 📈 v228.168 주식팀 모의 장부 (stockLog · 저장만 연결 · 요청·거래 없음)
import { makeStockMock, v1Cfg } from './stockmock.js'; // 📈 v228.172 주식 모의매매 (야후 일봉 · S2 200일선 · 모의만 · 한 기계만 씀) · 🔑 v228.174 실전은 서버 앱만 (토스 runner 길)
import { MN, mnLoad, mnLine } from './manuals.js'; import { v1Need } from './stockmock.js'; import { MQ, mqPull, makeStkSource, marksOf } from './stkchart.js'; // 📈 v228.182 작은 차트 창에 미국 주식 (엔진 일봉 → 없으면 전달 서버 /yahoo/chart · 30분 기억)
import { aiCfg, aiLimitLine, AI_HARD_LINE } from './stockinspect.js'; // 🧠 v228.174 아이 (주문 검사 · 요약 · 코드만)
import { setLiveView, LIVE_SRV_KEYS, SL_OFF_ASK, OFF_KEYS, offWatchStep, slPend } from './stocklivectl.js'; // 🔴 v228.176 주식 실전 칸은 서버 것 · 폰 카드는 서버 상태 · 서버 모드 끄기 확인 · 뜻밖의 꺼짐 알림
import { stkVisitPing } from './stkvisit.js'; // 📡 v228.174 지훈 주식 매도 때 B1 들름 (그림만)
import { STK_STAFF, stkSheetHtml, stkStaff } from './stockseats.js'; // 📈 v228.167 주식팀 자리 (태민 · 아이 · 모의 준비 · 거래·요청·AI 없음) · v228.169 B1 픽셀 랩스 안 구석
import { makeBotPoll, botCardHtml } from './krbotview.js'; // 🐍 v228.189 파이썬봇 로봇청소기 (보기만)
import { mountLab } from './labui.js'; // 🧪 v228.76 B1 픽셀 랩스 (서버 페이지면 숨김)
import { ldOut, ldHtml } from './labdet.js'; // 🧪 v228.83 B1 직원 자세히 보기 (지금 하는 일 · 발견한 것 · ☁️ 서버면 서버 값)
import { loadFaces, saveFaces, wantFaces, missingFaces, paintFace } from './faces.js';
import { koNames, dispWho, logPassOf, foldHtml } from './names.js';
import { rvParse } from './rvroom.js'; // 📚 v228.41 복기 결과 → 복기·매도실 화이트보드 (그림만)
import { upGet, parseNotices, _resetUpbit, marketEvents } from './upbit.js';
// 조사 노트 안의 글도 영어 키 → 한국 이름 (url 은 그대로)
const koDeep = v => typeof v === 'string' ? koNames(v) : Array.isArray(v) ? v.map(koDeep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'url' ? x : koDeep(x)])) : v;
import { Engine, EXIT_LABEL, MODE_LABEL } from './engine.js'; import { lvInstall } from './lvhold.js';
import { jhInstall, jhMode, jhSheetHtml } from './jhwatch.js'; // 📡 v228.45 지훈 업그레이드 (엔진에 기록 훅만 붙임 · engine.js 그대로)
jhInstall(Engine.prototype);
const ML = m => MODE_LABEL[m] || '가상';
import { ROSTER, socialLine, riskKo } from './agents.js';
import { social, _resetSocial, relayVersion } from './social.js';
import { PHASE_LABEL, toHM, kstDay } from './schedule.js';
import * as S from './store.js';
import * as J from './journal.js';
import * as XB from './scorelearn.js';
import { aceStats, aceGate, ACE_CODE } from './acecode.js';
import { WARN56 } from './llm.js'; // 🧠 v226.17 5.6 못 씀 알림 글
import { STYLE_KO } from './analog.js';
import { lotLabel, isCodeLot } from './lots.js'; // 🤝 v228.32 같은 코인 코드 몫 · 회의 몫 표시
import { redact } from './redact.js';
import { bnStat, bnLine } from './binance.js'; // 🌍 v228.89 바이낸스 시세 받은 기록 (카드 줄)
import { linkWake, linkOf } from './links.js'; // 🔌 v170 연결 상태 · 빠른 복구
import { setupOwner, killHtml, downMsg, maxPromptCell, onePageOwnerHtml } from './owner.js'; // 👔 v170 대표 화면 정리 (불빛 · 🔔 · 접기 · 관망 이유 · 💾 상자)
import { setupDash } from './dash.js'; // 📱 v174 화면: 보유 코인 카드 · 자산 곡선 · 손익 달력 · 이때 샀다면 (보여 주기만)
import { installErrLog, errTap } from './errlog.js'; // 🧯 v170 숨은 오류 기록 (키는 지우고 · 최근 50개)
import { installErrBox, ebList, ebAdd, ebFromErrlog, ebFromLog, ebSetSecrets, ebSetKnownIp, setupEbBox } from './errbox.js'; // 🧯 v228.19 서버 오류함 (오류·경고 200줄 · 48시간)
installErrLog();
try { errTap((k, m, w, t) => { const x = ebFromErrlog(k, m, w); ebAdd(x.k, x.s, x.m, t); }); installErrBox(); } catch { /* 🧯 오류함만 */ }
import { bithumbFor, relayBase, row0 } from './bithumb.js';
import { runReboundTest } from './rebound.js';
import { orderTest, Broker } from './broker.js'; // 📏 v228.82 Broker: 이안 체결·속도 고리 (바깥에서 감쌈 · broker.js 그대로)
import { sellTooEarly, keptTooLong } from './sellmeet.js';
import { bithumbCheck } from './bcheck.js';
import { gatherNews, CN_MODES } from './news.js';
import { INSTALL_SH } from './relay-script.js';
import { openGuide, closeGuide } from './srvguide.js';
import { tgFormFill, tgFormSave, tgSetup, tgDeps, tgMute, tgSend, tgMuted } from './notify.js'; // ✈️ v216 텔레그램 알림 · 📈 v228.172 주식 모의 하루 한 줄 (tgSend · 쓰는 기계 = 텔레그램 보내는 기계)
import { reviewState, rules as allRules, newTrades, REVIEW } from './review.js';
import { tutorTips, tutorState, tutorRows, tutorCard, TUTOR } from './tutor.js';
import { scoreDiagCard } from './scorediag.js'; // 📉 v214 점수 진단 카드
import { cnGaugeCard } from './cngauge.js'; // 📏 v223 합의 몫 눈금 점검 카드
import { ngpLoad } from './ngproof.js'; // 📉 v214 📏 깎기 실전 여부
import { ngToday, NG } from './numground.js'; // 📏 v206 직원 카드 수치 근거 비율
import { upGateStats, TAG_KO, spreadMaxOf, gateLimits, UPGATE, noiseRelOf, noiseRelLine } from './upgate.js'; // 🔓 v228.89 노이즈 풀기
import { wideOff, wideOffWhy, WIDE } from './upgate.js'; // 📡 넓힌 선행 감시
import { confirmStats, confirmOff, beTune, CONFIRM } from './entry.js';
import { chaseStats, chaseGate, CHASE } from './entry.js'; // 🪝 추격 매수 → 눌림 대기
import { waitStats, waitTune, WS } from './waitscore.js'; // ⏳ 대기 작전 채점 + 깊이 자동 조정
import { newsCard, newsGate } from './newswatch.js'; // 📰 뉴스 신호
import { beTuneFor, bePlusGate } from './entry.js'; // 🛟 BE+ 정직한 본전선
import { sprGate, driftGate, driftStats, DRIFT, SPR } from './entry.js'; // 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기
import { duelStats } from './duel.js';
import { knobTable, tuneState, TUNE, WHO_KO, exitTable, resetTune } from './tune.js';
import { lastBacktest, saveBacktest, btTrades, runGrid, openedOf, kstTo as btTo } from './backtest.js';
import { makeBackup, restoreBackup, restoreMsg, SECRET_KEYS } from './backup.js';
import { numsSave } from './settingsui.js'; // 🐞 v226.14 ⚙ 숫자 칸 빈 칸은 예전 값
import { roundTripPct, fitNote } from './risk.js'; // 🔧 v199 fitNote
import { normCandles } from './ta.js';
import { floorTheme, cardFace } from './floorskin.js'; // 🖥 v228.282 전광판 픽셀 테마 (화면만)
import { s4Book } from './shadow4.js';
import { ChartView, chartCoins, chipTag, UNITS, IND, IND_DEF, waitWhenKo } from './chart.js';
import { waitBuyOf, waitCard, wbTrack, wbChip, drawWb, tickWb, wbStale, planOf } from './waitshow.js'; // ⏳ v228.52 대기 매수 표시 (보기만)
import { simViewOf, drawSimChart, simViewLines } from './simview.js';
import { autLog, autRules, ledger, CAUSE_KO, AUT, ghostStat, HONEST } from './autopsy.js';
import { gateState, GATE } from './meetgate.js'; // 🚪 회의 문턱 줄
import { FAST, fastLog, fastStats, fastGate } from './fastlane.js'; // ⚡ 빠른 돌파
import { surgeStats, tagKo, CAT, SD, sdDrops } from './surgediag.js'; // 🎯 놓친 급등 진단 (측정만)
import { taroPromoNow, taroCard } from './taropromo.js'; // 📈 민재 코드 승격 카드
import { numCard, recalibrate, calMsg } from './numbers.js'; // 🧮 숫자 재검사 카드 (읽기만)
import { inspCard, inspRecal } from './inspect.js'; // 🔍 감사관 다인 카드
import { talkCard, TALK_WHO } from './talk.js'; // 🗣 v171 복기 대화 카드
const costName = w => (w === TALK_WHO ? '🗣 복기 대화' : w === 'CHIEF_RS' ? '🔬 수빈 연구' : w === 'CHIEF_SN' ? '🛡 수빈 안전망 보고' : w === 'INSP_REFL' ? '📝 다인 교훈' : w === 'ACE_REV' ? '🧑‍💼 승우 복기' : w === 'ACE_DV' ? '🗣 반대 의견' : w === 'INSPH' ? '🧠 다인 Haiku 계획' : w === 'LAB_EH' ? '🔬 은호 연구 (B1)' : w === 'LAB_HR' ? '🧯 하람 사고 보고 (B1)' : w === 'LABM' ? '🏛 연구실 회의 (B1)' : w === 'YJM' ? '🧭 유진·지훈 회의' : w === 'ZEN' ? '다인 (옛 판정)' : w === 'BLITZ' ? '다인 (옛 계획)' : nameOf(w)); // 🧹 v228.133 옛 도현·성안 몫 (다인 줄과 안 겹치게) // 🧾 v228.20 다인 교훈·승우 복기는 장부를 따로 // 💸 비용표 이름 (복기 대화는 직원이 아님)
import { newNumsCard } from './newnums.js'; // 📊 새 숫자 카드 (읽기만)
import { themeCard } from './themelane.js'; // 🧩 테마 동반 상승 카드
import { csNote } from './cheapsh.js'; // 🧪 v204 싼 모델 그림자 (💸 AI 비용표 한 줄)
import { ubCard } from './upticks.js'; // 🧾 업비트 체결 쏠림 (🚧 카드 업비트 칸)
import { capOf } from './inspterr.js'; // ⛔ v228.16 다인 입뺀 비율 한도
import { zoCard, auditNote, auditLog, aceCapOf } from './zenoff.js'; // 🧑‍⚖️ v191 다인 성적표 (도현 비교 · 읽기만)
import { debateCard } from './debatestats.js'; // 🗣 숫자 토론 성적 카드 (읽기만)
import { dvCard, DVW_MODES } from './debval.js'; // 🗣📏 v225.7 토론 가치 · 근거별 무게
import { dcCard, dcHtml, DCW_MODES } from './debcon.js'; // 🔄 v228.46 토론 기여도 (기록 탭 카드 · 장치 현황판 한 줄)
import { rpBoardText, RP_MODES } from './rplan.js'; // 📝🛡 v226.9 리스크 팀 계획서
import { ogCard } from './opendebate.js'; // 🚪 v188 옛 점수 관문 그림자 비교 (읽기만)
import { rescueCard, rescueRecal, RESCUE_MODES } from './rescue.js'; // 🔍 구조 매수 카드
import { calcLines, boardHead, boardRows, aiSplit, barCard, starGate, BAR_MODES, GRAY_MODES } from './scorebar.js'; // 📏 v169 계산 보기 · 기준 점수 검사 · 🛑 통과 구간 브레이크
import { simUpCard, UP_MODES } from './simup.js'; // 🎲 v172 시완 개선 카드
import { makerCard, MAKER_MODES } from './maker.js'; // 💱 v173 매수호가 대기 지정가 카드
import { hourCard, hourPauseNow, HOUR_MODES } from './hourgate.js'; // 🕒 v173 시간대 성적 카드 · 쉼 칩
import { v175Card, v175FormLoad, v175FormSave, kpCalc, macroChipNow } from './v175.js'; // 🌏 v175 김프 · 📅 경제 일정 · 💸 비용 문턱 · 🔭 훑기 · ✖ 조합
import { slipBoardText } from './slippage.js'; // 🔬 v200 실제 슬리피지 한 줄
import { aiTrueNote, trueCapKRW, aiTrueOf } from './aitrue.js'; // 💸 v228.41 진짜 하루 AI 상한
import { slipRealText } from './slipreal.js'; // 📏 v228.41 실제 미끄러짐
import { rtBoardText } from './realtime.js'; // ⚡ v197 실시간 시세 현황 한 줄
import { imBoardText } from './instant.js'; // 🎯 v198 즉시 회의 현황 한 줄
import { fnCard, fnBoardText } from './funnel.js'; // 📉 v202 매수 깔때기
import { allinHtml } from './allin.js'; // 🚀 거래량 늘리기 (장치 현황판 · 깔때기)
import { spSum, spHtml } from './simpass.js'; // 🎯🔭 v228.51 시완 통과 순서 · 넓게 훑기 (장치 현황판 한 줄)
import { sgHtml } from './softgate.js'; // 🟠🏜 v228.43 쉼 절반 매수 · 가뭄 모드 (장치 현황판 두 줄 · ☁️ 서버 모드면 서버 값)
import { clText } from './codelane.js'; // 📐 v202 코드 매수 한 줄
import { huntCardHtml } from './hunt.js'; // 🔥 v219 하준 급등 사냥 카드
import { deskCardHtml, deskLogHtml, deskLightHtml } from './deskui.js'; // 🎯 v212 전담 데스크 (유진 카드 · 📋 전담 일지)
import { daNote, daSum, daHtml } from './deskadd.js'; // ➕ v228.62 보유 카드 한 줄 · 📋 현황판 한 줄
import { ysNote } from './deskstop.js'; // 🛑 v228.47 보유 카드 학습 손절 한 줄
import { staleText } from './stale.js'; // 😴 v202 제자리 정리 한 줄
import { mjMax } from './multibuy.js'; // 🧾 v202
import { leverCard, dnChip } from './levers.js';
import { ftRule } from './fabtier.js'; // 🧠 v226.34 승우 점수별 생각 깊이 (💸 카드 한 줄)
import { lcHtml } from './lowcut.js'; // 🤖 v226.32 1점 이하 코드 판정 한 줄 (장치 현황판)
import { jhInstall as jhTmInstall, jhTick, jhHtml } from './jhtm.js'; // ⏳ v228.48 지훈 팔기 전 타임머신 (매도 회의 고리 · 현황판)
import { sfInstall, sfSum, ldSum } from './sellfix.js'; // 🔒📡 v228.179 번 돈 지키기 (이익 잠금 · 급락 바로 팖 · 회의 실패 코드 판단)
import { plInstall, plSum, plHtml } from './poslock.js'; // 🔒 v228.66 보유 이익 잠금 (고리 · 📋 한 줄)
import { tlArm, tlSumOf, tlHtml, tlChart } from './tline.js'; // 📐✅📈 v228.70 추세선 묶음 (고리 · 📋 세 줄 · 차트 선)
import { kcInstall, kcSum, kcHtml } from './keychk.js'; // 🔐 v228.69 키 권한 자동 점검 (읽기만)
import { shInstall, shSum, shHtml } from './srvhealth.js'; // 🩺 v228.69 서버 건강
import { rcViewC, rcIn, rcSlim, rcCardHtml, rcWire } from './routecard.js'; // 👥 v228.119 루트별 매수 성적표
import { ssViewC, ssCardHtml } from './seatsplit.js'; // 🔬 v228.120 AI 자리 쪼개 보기
import { lmInstall, lmInstallOuter, lmTickInstall, lmViewC, lmIn as lmoIn, lmCardHtml, lmRvHtml } from './labmemo.js'; // 📌 v228.125 연구소 메모 게시판
import { yjlInstall, ylView, ylIn, ylSlim, ylCardHtml, ylSheetHtml, ylRvHtml, ylStaffHtml, ylLever } from './yjlearn.js'; // 🎯🧭 v228.111 유진 손절 공부 + 유진 혼자 복기
import { TT_LABEL } from './tktime.js'; import { tkInstall, tkView, tkStaffHtml } from './techrun.js'; import { tkHtml, tkLever, tkIn } from './techlanes.js'; // 📐 v228.108 유진 차트 기술별 매수 길 (기술 하나 = 매수 길 하나 · 지정가 · ×0.25 바로 실전)
import { blInstall, blSum, blLoad, blHtml } from './btclead.js'; // 🔗 v228.69 비트코인 따라잡기 (그림자 → 증명 → 작게 실전)
import { ewInstall, ewSumC, ewCardHtml } from './exitwho.js'; // 🧑‍⚖ v228.69 누가 팔았나 (기록만)
import { edInstall, edSumC, edCardHtml, edLine } from './entrydip.js'; // 🩺 v228.89 매수 직후 진단 (기록만)
import { mrInstall, mrTick, mrBuild, mrDownload, mrCardHtml, kstYm } from './monthrep.js'; // 📅 v228.69 월간 손익표
import { rpInstall, rpLoad as rckLoad, rpOut as rckOut, rpHtml as rckHtml } from './replay.js'; // ⏩ v228.69 과거 기록으로 빨리 증명 (고리 · 📋)
import { pbInstall, pbNow, pbHtml, pbLine } from './proofboard.js'; // 🧪 v228.92 연습 중인 길 한눈에 (서버가 10분마다 · 폰은 보기만)
import { spInstall, spLoad as shpLoad, spIn as shpIn, spHtml as shpHtml, setupSp } from './shprune.js'; // 🧹 v228.69 오래된 그림자 정리 (고리 · 📋 · 버튼)
import { drInstall, drSum, drHtml } from './deskres.js'; // 🎯 v228.50 유진 결과 한 줄 · 못 삼 텔레그램 (고리 · 현황판 한 줄)
import { ftHtml } from './flagtune.js'; import { dcHtml as depthHtml } from './depthcap.js'; // 🛡 v228.46 리스크팀 현황판 두 줄
import { dzInstall } from './dynsize.js'; import { xeInstall } from './exitev.js'; import { jsInstall } from './jhsplit.js'; import { msInstall } from './minsell.js'; import { wsInstall } from './walletchk.js'; import { acInstall } from './assetchk.js'; import { ngHook } from './novagate.js'; // 📉⚖ v228.195
import { yjSayInstall } from './yjsay.js'; // 🎯 v228.199
import { sfxInstall, sfxCard, sfxMode, SFX_MODES } from './rescore.js'; // 🧭 v228.202
import { ybInstall, ybSum, ybIn, ybCard } from './yjbuy.js'; import { yfInstall, yfCard } from './yjfinal.js'; import { ykTick, ykPull } from './yjkeep.js'; // 🏁 v228.209
import { ygInstall2, ygCard2 } from './yjguard.js'; // 🛟 v228.204
import { rwCard } from './riskwhy.js'; import { bcRows } from './blockcount.js'; import { bcCoin, bcCoinLine } from './blockfmt.js'; import { tuCard, tuSum, tuIn, TU_MODES } from './tgtup.js'; import { yrInstall, yjRepCard } from './yjrep.js'; import { prInstall, prCard } from './yjprac.js'; // 📓 v228.206 연습 기록만
import { ssBuild, ssMemo, ssCard } from './stkscore.js'; import { yscCard } from './yjscore.js'; // 🏫 v228.201
import { reInstall, reMode } from './riskease.js'; // 🛡 v228.199
import { mrpInstall, mrpCard, mrpRows, mrpMode, repFiles, zipOf } from './meetrep.js'; // 📑 v228.196
import { tmInstall, tmTick, tmPop, tmHtml, tmLine } from './tmgate.js'; // ⏳🎲 v228.45 타임머신 · 무작위 비교 (매수 길 고리 · 현황판 · 매수 카드)
import { mxHtml, mxCard } from './mixa.js'; // 🤝 v228.84 코드+Haiku 해석 (📋 줄 · 카드)
import { mtOn, mtHtml, mtCard as mcCard } from './mixcode.js'; // 💸 v228.213 해석·재정리 코드 템플릿
import { mrRows } from './mixre.js'; // 🤝 v228.100 합의·재정리 (🤝 카드 두 번째 줄)
import { sgSlim as skSlim, sgHtml as skHtml, sgCard as skCard } from './strong.js'; // 💪🎯 v228.91 혼자 강한 코인 · 유진 막힘 이유 (📋 줄 · 카드)
const skView = () => { try { return S.srvView() ? engine.st?.sk || null : skSlim(engine, engine.cfg, Date.now(), { trades: J.trades() }); } catch { return null; } };
import { s4Card, s4Sum, s4In } from './strong4.js'; // 💪 v228.x 압도적 합의 매수 한 줄 (🛎 깔때기 카드 아래)
import { mfCard, mfLine, mfSum, mfIn } from './meetfloor.js'; // 🛎 v228.x 회의 매수 바닥 · 깔때기
import { abCard, abSum, abIn, abFunnel } from './abmeet.js'; // 🔎 v228.x 회의 관문 현황 · B안 상태
import { dgSum, dgIn, dgCard } from './dangol.js'; // 🎯 v228.x 유진 단골 10 (카드)
import { upsSum, upsIn, upsCard } from './upshadow.js'; // 🏯 v228.x 업비트 그림자 (카드)
import { csSum, csIn, csCard as cssCard } from './candscene.js'; import { swSum, swIn, swCard } from './siwanup.js'; // 🚧📈 v228.x 흔들림 거르기 · 장면 기대 수익 (🎲 카드) // 🔎🛡 v228.x 후보 고치기 · 장면 막기 (🎲 카드)
import { zcSum, zcIn, zcDiagLine } from './scorezc.js'; // ⚖ v228.x 점수 영점 (📉 점수 진단 한 줄)
import { mtSum, mtIn, mtCard } from './meettwo.js'; // 👯 v228.x 한 회의에서 2개 사기 (관문 현황 카드 줄)
import { wfSum, wfIn, wfCard, wfDiagLine } from './wfloor.js';
import { agSum, agIn, agCard } from './aceaggr.js'; import { alSlim, alIn, alCard, alSync } from './acelearn.js'; /* 🧪📈 v228.x 승우 결재 성적표 (카드) · 확신도 자동 되돌림 */ /* 🔥🪙 v228.x 승우 공격 · 작게 사기 전환 (관문 현황 카드 줄) */ // ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 (관문 현황 카드 줄 · 점수 진단 한 줄)
import { tdSum, tdIn, tdCard } from './tidebar.js'; // 🌊 v228.x 상승장 회의 기준 완화 (🔎 관문 현황 카드 줄)
import { dpLine, dpSum, dpIn } from './dainpass.js'; // 🏅 v228.175 고득점 다인 통과 (점수 가산 줄 아래 한 줄)
import { sbLine, sbSum, sbIn } from './scorebonus.js'; // 🏅 v228.x 압도적 점수 가산점 (합의 카드 아래 한 줄)
import { lcCard } from './lowconf.js'; // 🎚 v228.x 확신도로 막힌 매수 성적표
import { hbHtml, hbCard, rlSumNow } from './holdbook.js'; import { rlHtml, rlCard } from './risklearn.js'; // 🛡 v228.99 리스크팀 규칙 성적 // 🔭🧱 v228.89 관망 성적표 · 저항 완화 연습 (📋 줄 · 카드)
import { tfLine, tfCard, tfSlim } from './tgtfit.js'; // 🎯 v228.91 목표가 맞추기 (📋 줄 · 기록 카드 · ☁️ 서버 값)
import { dxHtml } from './dainmix.js'; // 🤝 v228.102 다인 코드+하이쿠 같이 한 줄
import { dhHtml, dhDeps } from './dainhk.js'; // 📝 v228.39 다인 Haiku 그림자 한 줄 · 브레이커 단계
import { i4Html, i4LineNow } from './ind4.js'; // 📊 v228.70 새 지표 4개 (📋 한 줄 · ☁️ 서버 보기면 서버 것)
import { drHtml as drgHtml, drLineNow } from './deskrg.js';
import { scHtml, scLineNow } from './deskscore.js'; // 🧠 v228.70 유진 점수 (장치 현황판 한 줄 · ☁️ 서버 보기면 서버 것) // 📉 v228.53 유진 상황별 신호 (장치 현황판 한 줄 · ☁️ 서버 보기면 서버 것)
import { ncHtml } from './newscat.js'; import { rgHtml, rgChip } from './regime.js'; // 📰🧭 v228.46 장치 현황판 두 줄 · 🧭 상황 칩
import { ehwInstall } from './ehwhy.js'; // 🔧 v228.181 🔬 은호 놓친 이유 '확인 중' 고침 (labeh.js 는 그대로 · 밖에서)
import { pgInstall, pgLine } from './probeguard.js'; // 🧪 v228.181 맛보기 성적표 · 나쁘면 그림자
import { dprHtml } from './dainpred.js'; import { avHtml } from './acevo.js'; // 🔮👔 v228.34 장치 현황판 두 줄
import { auBoard } from './aceup.js'; // ⏳📊📝 v228.67 승우 승인률 (현황판 세 줄)
import { stfHtml, stfOn, stfLive, STF_SAY, STF_AM } from './stf.js';
import { mbHtml, mbCard, mbSum, mbIn } from './morebuy.js'; // 🛒 v228.106 매수 횟수 늘리기 (📋 줄 · 카드)
import { adCard, adSum, adIn } from './acedain.js'; // 📝 v228.126 다인·승우 더 사기 (👔 카드 안 칸)
import { awOf, awHtml, awLines, awChip } from './amwait.js'; // ⏳ v228.127 👔 승우 조건 주문도 대기 목록·차트에 (보기만)
import { m3Card, m3Sum, m3In, wrTag } from './meet3.js'; // 👔 v228.x 회의 매수 늘리기 3가지 (카드 · 대기 목록 '🎯 조정')
import { dwTag, dwLine, dwSum, dwIn } from './dupwait.js'; // ⏳⏳ v228.137 작전 겹치면 ×1.5 (대기 목록 줄 · 한 줄 요약)
import { amHtml, amCard, amSum, amIn } from './acemore.js'; // 👔 v228.111 승우 매수 늘리기 6가지 (📋 줄 · 카드)
import { blHtml as brlHtml, blSlim as brlSlim, blIn as brlIn, blSync } from './barlow.js'; // 📉 v228.98 기준 점수 반만 내리기 (📋 줄 · 설정)
import { ggHtml, ggSlim, ggIn } from './gridguard.js'; // 🛠 v228.106 📋 그리드 지키기 줄
import { ubHtml, ubSlim, ubIn } from './unblock.js'; // 🚪 v228.97 📋 회의 막힘 풀기 줄
import { wkHtml, wkSlim, wkIn, holdMed } from './wgtkeep.js'; import { lmHtml, lmIn } from './learnmore.js'; // ⚖️📐 v228.92 📋 줄 // 🧠 v228.76 1층 직원 모델 (현황판 한 줄 · ⚙ 모델 칸)
import { ahHtml, ahCard, ahUse } from './acefab.js'; // 👔 v228.46 승우 Haiku 한 줄 (현황판 · 승우 카드)
import { VS_MODES, VZ_MODES, vsCardHtml } from './votesize.js'; // 🗳⚖ v226.12 // 📋 v176 장치 현황판 · 📋 v183 D-n 칩
import { setupHealth, healthHtml, setHealthLive } from './health.js'; // 🩺 v217 하루 정합성 점검 (보고만)
import { setupHw, hwNeeds } from './hwatch.js'; // 🩺 v228.133 고장 나면 바로 알리기 (시세 연결 · AI 키 → 🔔 · 빨간 띠)
import { setupZlab } from './zlab.js'; // 🧪 v228.228 실험실 탭
import { optInstall } from './courtopt.js'; import { mlInstall } from './yjml.js'; import { setupCourt } from './courtui.js'; import { hrInstall as ctInstall, hrAct as ctAct } from './courttune.js'; // ⚖ v228.235 · v228.242 규칙 고치기
import { setupPrune, pruneHtml } from './prune.js'; // 🗂 v217 안 쓰는 기능 정리 목록
import { saveLine } from './v183.js'; // 🚦📰 v183 아낀 AI 호출 (💸 카드 한 줄)
import { evCard, evCalc, EV_MODES } from './evgate.js';
import { wrongCard } from './wrongnote.js'; // 📕 v189 틀린 수정 오답노트
import { yrCard } from './yeartest.js'; // 📈 v189 1년 시험
import { suCard } from './setups.js'; // 📐 v195 차트 자리 성적
import { csCard, csLog, csEvents } from './chartsig.js'; // ⚡ v205 차트 신호
import { BS_LEVELS, bsKnobs, bsLine, tuneLine } from './buystr.js'; // 💪 v196 매수 강도
import { suSubs, suSubBody, suSubData, suChartPts, drawSuChart } from './sucardx.js'; // 📐 v196 자리마다 작은 카드 (펼칠 때만)
import { bigCard, BIG_MODES, bigWaitsOf, bigFreshN, bigSeen, BIG, bigMode } from './biglane.js'; // 🐘 v186 큰 코인 4시간 길 (카드 · ⚙)
import { liveWaits, liveBig } from './waitlive.js'; // 📈 v228.14 끝난 대기는 차트 칩·선 없음
import { dcaCard, DCA_MODES } from './bigdca.js'; // 🐘 v187 큰 코인 나눠 사기 (카드 · ⚙)
import { sspCard, SSP_MODES } from './scalpsplit.js'; // ✂ v226.26 스캘핑 나눠 사기 (카드 · ⚙)
import { cnbCalc, CNB_MODES } from './cnbonus.js'; // 🤝 v182 합의 가점 (계산 보기 한 줄 · ⚙)
import { CF_MODES } from './chartfeat.js'; // 📊 v190 차트 특징 (⚙)
import { tnCard, TN_MODES } from './tourney.js'; // 🏆 v180 알고리즘 토너먼트 카드
import { SPLIT_MODES } from './consensus.js'; // 🤝 v180 의견 갈림 조심 ⚙ // 🎯 v179 기대 수익 관문 카드 · 계산 보기 한 줄
import { shortCard } from './shortshadow.js'; // 🩳 그림자 숏 (기록만)
import { taroLearnInfo } from './tarolearn.js'; // 🔧 코드 민재 학습 칸
import { kitRows, onePageData } from './kit.js'; // 📸 한 장 요약 숫자 (🧑‍💼 실장 보고와 같이 씀)
import { jobRows } from './jobs.js'; // 📋 직무표
import { setupCnCard } from './cncard.js'; // 🤝 v197 합의 카드 (마지막 회의 후보 전부)
import { setupFloor } from './floor.js'; // 🎨 v194 사무실 탭 위쪽 (승인 시안: 코인 알약 · 시세 · 작은 차트 · 진행 · 6단계 · 발언)
import { chiefLog } from './chief.js';
import { mountV201 } from './fulltest.js'; // 🔬📊🛡 v201 수빈 연구 · 90일 전체 시험 · 안전망 카드 // 🧑‍💼 실장 일일 보고
import { dueDay, grState, dailyTick, manualReview, makePlayer, grCard, scriptHead } from './groupreview.js'; // 🗣 v220 단체 복기 회의 + 🎬 다시 보기 (코드만 · AI 0원)
import { acPack, acUnpack, awPack, awUnpack, costView } from './acsum.js'; // 💾 v228.20 서버 → 폰 캐시 통계 요약 · 🧾 v228.26 비용(원) 요약
import { thinDraw } from './loadshed.js'; // 🪶 v228.276
import { isSrvHost, makeSrvHost, restoreRun, makeEmit, srvIdle } from './srvhost.js'; // ☁️ v226 서버 쪽 고리 (서버에서 24시간) · ☁️ v228 proto 2 (사건 보내기)
import { makeAutoBak, abLine, abRow, AB, AB_MSG, kstDay as abDay, kstHM as abHM, lastTradeAt as abLastTrade } from './autobak.js'; // 💾 v228.17 자동 백업
import { findLocal, mergeLocal, mergeInto, rcCall, pullRecRows, mFind, mMerge, recRow, dayCheck, REC_KEYS, RC_MSG } from './recrecover.js'; // 🧾 v228.x 잃은 기록 찾기
import { secretVals as rcVals } from './migrate.js';
import { makeViewer, VMSG } from './viewer.js'; // ☁️ v228 서버 모드: 보기만 폰 (실시간 · 버튼은 서버로)
import { makeDataUse, dataLine } from './datause.js'; // 📶 v228 데이터 사용량
import { loadOn, SM_MSG, fenceNow, offCost, offCostText, SRV_INSTALL_CMD } from './srvmode.js'; // ☁️ v228 서버 모드 켜기·끄기
import { viewOn, srvUrl, localStartGate, mountSrvView, phoneGuardStep, FORCE_ASK, srvToss, srvTossCheck } from './srvview.js'; // ☁️ v226 폰 서버 보기 · 두 군데 매매 막기
import { sidInit, sidFind, tTag, mTag, sidHtml, sidPfx } from './shortid.js'; // 🧾 v226.11 매매·회의 번호
import { APP_V, UPD, makeUpdater, bannerHtml, verOf, verCmp, updBusy, reqTake, doneText, resumeWant } from './update.js'; // 🆕 v226.11 새 버전 알림 띠
import { stuAdd, stuSync, stuShort, stuCard, stuWire, isStudy, isShort } from './yjstudy.js'; // 📚 v228.212 유진 공부 성적표 (기록·보기만)
import { makeYjsData, yjsKvOpen, yjsCardHtml } from './yjsdata.js'; // 📈 v228.184 유진 주식 두뇌 2단계 (데이터 점검만 · 주문 없음 · 서버 앱만)
import { yjsMode } from './yjsdata.js';
import { makeYjsSwing } from './yjswing.js'; // 📒 v228.190 유진 주식 확정 규칙: 10일 보유 모의 (진짜 주문 없음)
import { makeYjsPaper, yjpMode } from './yjspaper.js'; // 📒 v228.187 유진 주식 모의 매매 (진짜 주문 없음)
import { makeYjsScan } from './yjsscan.js'; // 📈 v228.186 3단계 스캐너·지표 (거르기·보기만 · 주문 없음)
import { setupSettingsUI } from './settingsui.js'; import { patchOf } from './settingsui.js'; import { crewHtml, crewState, selUse, goneOf } from './crewnow.js'; // 👥 v228.89 // ⚙ v177 설정 화면 정리 (묶음·접기·찾기·바뀐 것만 보기 · 칸 이름·값은 그대로)
// 💽 v180 큰 저장소(IndexedDB)의 기록을 메모리로 다 읽은 뒤에 시작 (엔진·회의보다 먼저 · 못 열면 폰 4초 · 서버 20초 뒤 예전대로 폰 저장소 · 5초 뒤부터 다시 열어 봄)
await S.ready();
window.__S = S; // 시험용 (기록 읽기 · 쓰기 바로 하기)
// 🧾 v226.11 매매·회의 번호: 기록 속 가장 큰 번호를 바닥으로 · 번호 없는 예전 기록에 한 번만 번호 (다른 칸은 그대로) · 🪟 보기만 창은 안 씀
try {
  const tr = J.trades(), st0 = S.state(), ms0 = S.load('meetings', []);
  const bad = S.storeIssue.bad;
  const got = sidInit({ trades: bad.journal ? [] : tr, positions: bad.state ? [] : st0.positions || [], meetings: Array.isArray(ms0) ? ms0 : [] });
  if (got.t) { if (!bad.journal && tr.some(t => t?.no)) S.save('journal', tr); if (!bad.state && !isSrvHost() && (st0.positions || []).some(p => p?.no)) S.saveState(st0); } // ☁️ v228: 서버 페이지는 열 때 상태를 다시 저장하지 않음 (runner 가 사본과 savedAt 으로 비교 · 번호는 다음 저장 때)
  if (got.m) S.save('meetings', ms0);
} catch (e) { console.error(e); }

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const won = n => Number.isFinite(n) ? Math.round(n).toLocaleString('ko-KR') : '—';
const price = n => !Number.isFinite(n) ? '—' : n >= 100 ? Math.round(n).toLocaleString('ko-KR') : n.toPrecision(4);
const signCls = n => n > 0 ? 'up' : n < 0 ? 'dn' : '';
let owner = null; // 👔 v170: setupOwner 가 채움 (render 가 매초 tick)
let dash = null; // 📱 v174: setupDash 가 채움 (render 가 매초 tick)
let floor = null; // 🎨 v194
const SRV_HOST = isSrvHost(); // ☁️ v226 이 페이지가 서버에서 도는 앱 (소리·3D 끔 · 근무 상태 되살림)
// 📶 v228 전달 서버·빗썸 공개 시세 요청 바이트 (스트림·명령은 srvlink 가 셈)
//  🔧 v228b 검사: 엔진·빗썸 연결이 fetch 를 묶기 전에 감쌈 (전엔 맨 끝이라 다시 켤 때까지 엔진 요청을 못 셈) · 크기를 모르면(조각 전송) 사본으로 잼
const meter = { du: null, base: () => '' };
if (!SRV_HOST && typeof globalThis.fetch === 'function') {
  const f0 = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (u, init) => {
    const p = f0(u, init);
    try {
      const du = meter.du; if (!du) return p;
      const url = typeof u === 'string' ? u : u?.url || '', rb = meter.base();
      const kind = rb && url.startsWith(rb) && !url.startsWith(rb + '/srv/') && !url.startsWith(rb + '/pt/') ? 'o' : /^https:\/\/api\.bithumb\.com\//.test(url) ? 'p' : '';
      if (kind) {
        p.then(r => {
          const req = typeof init?.body === 'string' ? init.body.length : 0, cl = +r.headers.get('content-length') || 0;
          if (cl > 0) { du.req(kind, req, cl); return; }
          try { r.clone().arrayBuffer().then(b => du.req(kind, req, b.byteLength), () => du.req(kind, req, 0)); } catch { du.req(kind, req, 0); }
        }, () => {});
      }
    } catch { /* 세기만 */ }
    return p;
  };
}
if (SRV_HOST) sidPfx(true); // 🧾 v226.11 검사: 서버 앱의 매매·회의 번호는 '☁T-12' (폰 번호와 따로 셈)
let cncard = null; // 🤝 v197
let ebBox = null; // 🧯 v228.19
const floorCoin = c => { try { floor?.coin?.(c?.name); } catch { /* 🎨 v194 화면만: 이번 회의 코인 */ } };

// ── 사운드 (8비트 삐뽀)
let actx = null;
function soundMode() { try { return S.settings().sound || 'on'; } catch { return 'on'; } }
function beep(notes, vol = 0.06) {
  const mode = soundMode(); if (mode === 'off' || SRV_HOST) return; // ☁️ v226 서버는 소리 없음
  try {
    // 'always'면 아이폰 무음 스위치를 켜 둬도 소리가 납니다 (사파리 17+)
    if (navigator.audioSession) navigator.audioSession.type = mode === 'always' ? 'playback' : 'ambient';
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    let t = actx.currentTime;
    for (const [f, d] of notes) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(vol * 0.2, t + d);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d); t += d + 0.02;
    }
  } catch { /* 소리 없이 진행 */ }
}
// 직원마다 목소리 높이가 다른 '삐삐삐' 말소리
const VOICE = { SIM: 1047, LEVI: 698, NOVA: 880, TARO: 660, DIANA: 990, VIBE: 740, BULL: 392, BEAR: 330, ZEN: 523, BLITZ: 784, GUARD: 440, ACE: 494, CHIEF: 932, INSP: 587, DESK: 622, BGRD: 830 };
const talkSfx = who => { const f = VOICE[who] || 600; beep([[f, .04], [f * 1.12, .04], [f, .05]], 0.025); };
const SFX = { paper: [[1568, .02], [1319, .02], [1047, .03]], work: [[523, .05], [784, .05]], open: [[988, .04], [1319, .06]], close: [[1319, .04], [988, .05]], tap: [[1175, .03]], alert: [[880, .1], [660, .1], [880, .1], [660, .1]], buy: [[523, .08], [659, .08], [784, .12]], win: [[523, .08], [659, .08], [784, .08], [1047, .2]], lose: [[392, .15], [330, .15], [262, .3]] };

// ── 콘솔 기록
const logs = S.load('console', []);
let filter = 'all';
// 🔧 v226.15 대화 한 줄마다 1MB 기록 전체를 읽고·재고·다시 쓰던 것 → 화면 기록(logs)에 바로 넣고 저장은 2초에 한 번 묶어서
//  (화면을 닫거나 숨기면 바로 저장) · 화면은 새 줄만 붙임 (펼친 긴 메시지가 새 줄 때문에 접히지 않게)
let logPend = [], logTimer = null;
function flushLog() {
  if (logTimer) { clearTimeout(logTimer); logTimer = null; }
  if (!logPend.length) return;
  const items = logPend; logPend = []; const srt = logSort; logSort = false;
  try { const kept = S.appendMany('console', items, srt ? (a => a.sort((x, y) => (+x?.t || 0) - (+y?.t || 0))) : undefined); logs.splice(0, logs.length, ...kept); } catch { /* 저장 실패: 화면 기록은 그대로 */ }
  if (srt) renderLog(); // ☁️ v228.3 끊긴 동안 회의 줄을 제 시각 자리에 넣었으면 다시 그림
}
window.__ptFlushLog = flushLog; // 시험용: 묶어 둔 대화를 바로 저장
try { addEventListener('pagehide', flushLog); document.addEventListener('visibilitychange', () => { if (document.hidden) flushLog(); }); } catch { /* 저장은 2초 묶음으로 */ }
// ☁️ v228.3 at: 서버에서 그 말이 나온 시각 (끊긴 동안 회의 줄) → 그 시각 자리에 · 같은 직원의 같은 말이 3분 안에 이미 있으면 안 넣음 · 화면은 묶어서 한 번 그림
let logSort = false;
function pushLog(who, text, at = null) {
  const timed = at != null && Number.isFinite(+at) && +at > 0;
  const tx = redact(text), t = timed ? Math.min(+at, Date.now()) : Date.now();
  if (timed && logs.slice(-800).some(l => l && l.who === who && l.text === tx && Math.abs((+l.t || 0) - t) < 180e3)) return false;
  if (!timed) { try { let vo = false; try { vo = !!viewer?.on; } catch { vo = false; } if (!vo) { const x = ebFromLog(who, tx); if (x) ebAdd(x.k, x.s, tx); } } catch { /* 🧯 v228.19 오류함만 (서버 모드 폰은 서버 글이라 안 셈) */ } }
  const item = { who, text: tx, t };
  logs.push(item); logPend.push(item); if (logs.length > 5000) logs.splice(0, logs.length - 5000); // 저장이 계속 실패해도 화면 기록은 한도 안
  if (timed) { logSort = true; logs.sort((x, y) => (+x?.t || 0) - (+y?.t || 0)); logTimer ||= setTimeout(flushLog, 2000); return true; }
  logTimer ||= setTimeout(flushLog, 2000);
  renderLog(item);
  return true;
}
const txtHtml = text => foldHtml(text, esc); // 🔧 v228.18 펼치면 전체 글만 한 번 (names.js)
const LOG_ROWS = 120;
const logPass = l => logPassOf(filter, l.who); // ☁️ v228.7 토론 탭에 승우 결재도 (names.js)
const logKey = l => { const x = String(l.text ?? l.gr ?? ''); return esc(`${l.t}|${l.who}|${x.length}|${x.slice(0, 24)}`); }; // 🔧 v228.21 같은 ms·같은 사람 줄(🗂 머리·멈춘 이유·▶)이 키를 나눠 갖지 않게 (펼침 하나가 여럿을 펼치던 것)
function logRow(l) {
  const w = dw(l.who), a = AGENTS[w]; // 🔧 v192 도현 빼기면 도현 몫 말은 다인 이름·직책·색으로 (기록 키는 그대로)
  const time = new Date(l.t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' });
  if (l.gr) return `<div class="msg grv" data-k="${logKey(l)}" style="--c:${a ? (isDark(a.shirt) ? a.acc : a.shirt) : '#888'}"><span class="who" data-who="${esc(w)}">${esc(nameOf(w))}</span><span class="role">단체 복기 · <span class="t">${time}</span></span><div class="txt"><details class="more"><summary>${esc(l.gr)} <small class="muted">＋</small></summary><div class="grtx">${esc(l.text).replace(/\n/g, '<br>')}</div>${l.grAt ? `<button type="button" class="grplay" data-grat="${+l.grAt}">🎬 다시 보기</button>` : ''}</details></div></div>`; // 🗣 v220 접힌 카드
  return l.who === 'SYS'
    ? `<div class="msg sys" data-k="${logKey(l)}"><span class="who">SYS</span><span class="t">${time}</span><div class="txt muted">${esc(l.text)}</div></div>`
    : `<div class="msg" data-k="${logKey(l)}" style="--c:${a ? (isDark(a.shirt) ? a.acc : a.shirt) : '#888'}"><span class="who" data-who="${esc(w)}">${esc(nameOf(w))}</span><span class="role">${esc(rosterUi(w) || (w === 'GUARD' ? '코드 안전장치' : ''))} · <span class="t">${time}</span></span><div class="txt">${txtHtml(koNames(l.text))}</div></div>`;
}
// add: 방금 들어온 한 줄 (같은 거르기로 그려져 있으면 그 줄만 붙임) · 없으면 전체 (펼쳐 둔 줄은 다시 펼침)
function renderLog(add = null) {
  const box = $('#log'); if (!box) return;
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  // 🔧 v228.140 위 줄을 읽는 중이면(맨 아래 아님) 새 줄이 와도 화면이 움직이지 않게: 보던 줄을 기억했다가 같은 자리로 되돌림
  let anc = null;
  if (!atBottom) { try { const top = box.getBoundingClientRect().top; for (const el of box.querySelectorAll(':scope > .msg[data-k]')) { const r = el.getBoundingClientRect(); if (r.bottom > top + 1) { anc = { k: el.dataset.k, d: r.top - top }; break; } } } catch { anc = null; } }
  if (add && box.dataset.f === filter && box.querySelector(':scope > .msg')) {
    if (!logPass(add)) return;
    box.insertAdjacentHTML('beforeend', logRow(add));
    const ms = box.querySelectorAll(':scope > .msg'); for (let i = 0; i < ms.length - LOG_ROWS; i++) ms[i].remove();
  } else {
    const open = new Set([...box.querySelectorAll('.msg[data-k] details[open]')].map(d => d.closest('.msg')?.dataset.k));
    box.innerHTML = logs.filter(logPass).slice(-LOG_ROWS).map(logRow).join('') || '<p class="empty">아직 대화가 없습니다. 근무 시작을 눌러 주세요.</p>';
    if (open.size) for (const el of box.querySelectorAll('.msg[data-k]')) if (open.has(el.dataset.k)) el.querySelector('details')?.setAttribute('open', '');
    box.dataset.f = filter;
  }
  if (atBottom) box.scrollTop = box.scrollHeight;
  else if (anc) { try { const el = [...box.querySelectorAll(':scope > .msg[data-k]')].find(x => x.dataset.k === anc.k); if (el) box.scrollTop += (el.getBoundingClientRect().top - box.getBoundingClientRect().top) - anc.d; } catch { /* 화면만 */ } }
  box.onclick ||= e => { const g = e.target?.closest?.('.grplay[data-grat]'); if (g) { grReplay(+g.dataset.grat); return; } const el = e.target?.closest?.('.who[data-who]'); if (el && NOTE_OK(el.dataset.who)) openSheet(el.dataset.who); }; // 🔧 v192 이름을 누르면 그 직원 노트 (다인: 판정 이유 · 한 번만 걸음)
}
// 🔧 v192 화면 이름 한 곳 (names.js dispWho) · 엔진 전엔 그대로
function dw(k) { try { const w = dispWho(k, engine?.cfg); return w === 'INSP' && goneNow().includes('INSP') ? 'BGRD' : w; } catch { return k; } } // 📝 v228.294 다인이 빠지면 도윤 이름으로
const NOTE_OK = k => !!k && k !== 'SYS' && k !== 'GUARD';
function isDark(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) < 110; }

// ── 사무실 + 엔진
const office = new Office($('#office'), $('#overlay'));
let lastResult = S.load('lastResult', null);
const calcOpen = new Set(); // 📏 계산 보기를 펼친 후보 (화면을 다시 그려도 유지 · 새 회의면 접음)
const totalSteps = () => 5 + 2 * (engine?.cfg.debateNumeric !== false ? 1 : engine?.cfg.debateRounds || 1) + 4; // 🗣 숫자 토론은 한 번씩

// 일하는 동안 머리 위에 뜨는 말풍선
const WORK = {
  SIM: '🎲 1만 번 시뮬 돌리는 중',
  NOVA: '📰 빗썸·업비트 공지랑 오늘 뉴스 찾는 중', TARO: '📈 차트·시세 모으는 중', DIANA: '💰 호가·거래대금·김프 보는 중',
  VIBE: '🗣 시장 분위기·커뮤니티 심리 보는 중', LEVI: '📊 펀딩비·미결제약정 보는 중', BULL: '🐂 살 이유 정리하는 중', BEAR: '🐻 사면 안 될 이유 찾는 중', ZEN: '⚖ 토론 심판 보는 중',
  BLITZ: '⚡ 손절·목표가 계산 중', GUARD: '🛡 위험 검토 중', ACE: '👑 최종 판단 중', WATCH: '📡 팔지 말지 정하는 중',
  TAPE: '🧾 체결·호가창 보는 중', AGGR: '🔥 크게 들어갈 이유 찾는 중', NEUT: '⚖ 기회와 위험 저울질 중', CONS: '🧊 실패할 경로 찾는 중',
  CHIEF: '🧑‍💼 일일 보고 쓰는 중', INSP: '📝 감사·매매 계획 세우는 중', DESK: '🎯 전담 코인 15개 보는 중', BGRD: '🛡 스캘핑 주문 검사 중', // 📝 v229
};
// 직원별 조사 노트 (말풍선을 누르면 보임)
const notes = S.load('notes', {});
office.setLevels(S.load('levels', {}));
office.hasNote = k => !!notes[k] || CREW.includes(k); // 말풍선이 뜬 직원을 한 번 더 누르면 📋 직무 · 오늘 한 일 (+ 조사 노트)
office.onOpen = k => openSheet(k);
office.bubbleText = (k, text) => (isStudy(k, text) ? stuShort(text) : text); // 📚 v228.212 유진 공부 말풍선은 한 줄 요약 (대화 기록은 전체 글)
office.onBubble = (k, text) => { if (!isShort(text)) return false; showTab('record'); const c = owner?.openOnly?.('yjstudy'); setTimeout(() => { try { (c || $('#yjstudy'))?.scrollIntoView?.({ block: 'start' }); } catch { /* 화면만 */ } }, 50); return true; }; // 📚 v228.212 유진 공부 말풍선 → 성적표
office.onToss = () => beep(SFX.paper, 0.02);
office.onBoard = () => openSimChart();
// 🏢 v193 3D 사무실 (⚙ office3d · 기본 켬): WebGL 이 없거나 만들다 실패하면 예전 픽셀 사무실 그대로
//  소프트웨어 렌더러(느림·배터리)도 픽셀로 · 시험용 강제 켜기: localStorage 'pt.o3d' = 'force'
let o3dBusy = false, o3dFailed = false;
const SKINS = ['room', 'floor'], skinV = v => (SKINS.includes(v) ? v : '3d'); function skinOf() { try { const c = S.settings(); return c.office3d === false ? '3d' : skinV(c.officeSkin); } catch { return '3d'; } } /* 🖥 v228.282 floor = 전광판 픽셀 */ function flOn() { return !SRV_HOST && skinOf() === 'floor'; }
function pxOn() { return skinOf() !== '3d'; } // 🎨 v228.206 귀여운 픽셀 테마 (WebGL 필요 없음)
function pxHeld() { return (engine?.st?.positions || []).filter(p => p && p.mode !== 'hand').map(p => (p.via === 'desk' || p.via === 'sqzh' || String(p.via || '').startsWith('tk:') ? 'DESK' : 'ACE')); } // 산 사람 이름표 빨강 (그림만)
async function sync3d() {
  let want = true; try { want = S.settings().office3d !== false; } catch { /* 기본 켬 */ }
  if (!want || SRV_HOST) { office.drop3d(); return; } // 픽셀 테마일 때도 office3d 칸은 켬으로 저장
  const skin = skinOf(), room = pxOn(); if (office.r3 && (office.r3.skin || '3d') !== skin) office.drop3d(); // 🎨 v228.206 화면을 바꾸면 지금 그림을 내리고 새로
  if (office.r3 || o3dBusy || (o3dFailed && !room)) return;
  o3dBusy = true;
  try {
    if (skin === 'floor') { const m = await import('./floorskin.js'); if (skinOf() === 'floor') office.use3d(m.createFloor(office, $('#office').parentNode, { nameOf, roleOf, open: openSheet, held: pxHeld, verdict: flVerdict, stock: STK_STAFF, onStk: openStk, onBoard: () => openSimChart() })); return; }
    if (room) {
      const m = await import('./officepx.js');
      if (pxOn()) office.use3d(m.createPx(office, $('#office').parentNode, { onLab: id => lab?.show?.(id), onStk: openStk, held: pxHeld }));
      return;
    }
    const force = (() => { try { return localStorage.getItem('pt.o3d') === 'force'; } catch { return false; } })();
    const m = await import('./office3d.js');
    const r = await m.create3d(office, $('#office').parentNode, { force });
    let still = true; try { still = S.settings().office3d !== false; } catch { /* 그대로 */ }
    if (r && still && !pxOn()) office.use3d(r); else r?.destroy();
  } catch (e) { o3dFailed = true; console.warn('3D 사무실을 못 켜서 픽셀 사무실로 봅니다', e); office.drop3d(); }
  finally { o3dBusy = false; if (!o3dFailed && !SRV_HOST && skinOf() !== (office.r3?.skin || '3d') && (office.r3 || pxOn())) setTimeout(sync3d, 0); } // 불러오는 사이 화면을 바꿨으면 한 번 더
}
let o3dLost = 0;
// 🖥 v228.282 전광판 픽셀 테마: 색 · 직원 카드 얼굴 · 차트 색 (화면만)
const crewAv = (cv, k) => (flOn() && cardFace(cv, k)) || avatar(cv, k);
function flApply() { const on = flOn(); if (on === flWas) return; flWas = on; try { floorTheme(on); } catch (e) { console.warn('전광판 색을 못 바꿈', e); } chart?.retheme?.(); if (on) court?.pixel?.(); document.querySelectorAll('#crew .ac').forEach(b => crewAv(b.querySelector('canvas'), b.dataset.k)); }
function flVerdict() { // 승우 옆 판정판: 아래 결론 줄과 같은 값 · 투표는 15분 안 회의만
  const t = q => $(q)?.textContent?.trim() || '', side = t('#v-side') || '대기', r = s4Book().rows.findLast?.(x => x.k === 'j'), ok = r && Date.now() - r.t < 15 * 60e3 && Array.isArray(r.v), V = ok ? r.v.slice(0, 3) : [];
  return { coin: t('#st-coin') || '전체 코인', side, cls: /long|buy/.test($('#v-side')?.className || '') ? 'buy' : '', rows: [['진입', t('#v-entry')], ['손절', t('#v-stop')], ['목표', t('#v-target')]], ...(ok ? { yes: V.filter(x => x === 1).length, no: V.filter(x => x === -1).length, sum: `${r.s} (${String(r.m).replace('KRW-', '')})` } : {}) };
}
office.r3fail = e => {
  console.warn('3D 사무실 그리기 오류 → 픽셀 사무실', e); office.drop3d();
  if (e?.lost && o3dLost++ < 3) setTimeout(sync3d, 3000); // GPU 를 잠깐 뺏긴 것: 3번까지 다시 켜 봄
  else o3dFailed = true;
};
let flWas = flOn(); try { if (flWas || document.documentElement.classList.contains('fl')) floorTheme(flWas); } catch { /* 밝은 색 그대로 */ }
sync3d();
if (SRV_HOST) office.paused = true; // ☁️ v226 서버: 사무실 그림 멈춤 (매매·감시는 그대로)
// 📈 회의실 차트표: 시완 예측 차트 (회의 후보 → 보유 → 비트코인). 빗썸 공개 차트만 받음, AI 0원
let simSel = null;
async function openSimChart(market) {
  const coins = awChip(wbChip(chartCoins(engine.st, lastResult, null, 7, chartBig()), curWb()), awNow(), 7); // ⏳ v228.52 · ☁️ v228.7 후보·대기 작전이 SIM 칩에 밀려 잘리지 않게 (SIM 이 남는 칸만)
  const m = market || (coins.some(c => c.market === simSel) ? simSel : coins[0]?.market) || 'KRW-BTC';
  simSel = m;
  const name = coins.find(c => c.market === m)?.name || m.replace('KRW-', '');
  const plan = (lastResult?.board || []).find(b => b.market === m)?.plan || null;
  showCard(`<header><b id="sheet-name">📈 ${esc(nameOf('SIM'))} 예측 차트</b><span>${esc(name)} · 5분봉</span><button data-x aria-label="닫기">✕</button></header>`
    + `<div class="chips" id="sv-coins">${coins.map(c => `<button data-m="${esc(c.market)}" class="${c.market === m ? 'on' : ''}">${esc(c.name)}${chipTag(c) ? ` <small>${esc(chipTag(c))}</small>` : ''}</button>`).join('')}</div>`
    + `<div id="sv-box" class="svbox"><canvas id="sv-cv"></canvas></div><ul id="sv-lines" class="svlines"><li>차트 불러오는 중…</li></ul>`, '#8fd0ff');
  $('#sv-coins').querySelectorAll('button').forEach(b => b.onclick = () => openSimChart(b.dataset.m));
  try {
    const v = await simViewOf(engine.api, m, roundTripPct(engine.cfg), plan);
    if (simSel !== m || !$('#sv-cv')) return; // 그새 다른 코인을 눌렀거나 닫음
    const w = Math.max(240, Math.min(540, $('#sv-box').clientWidth || 320));
    drawSimChart($('#sv-cv'), v, { w, h: Math.round(w * 0.62), dpr: Math.min(3, window.devicePixelRatio || 1) });
    $('#sv-lines').innerHTML = simViewLines(v).map(t => `<li>${esc(t)}</li>`).join('');
  } catch (e) { if ($('#sv-lines')) $('#sv-lines').innerHTML = `<li>차트를 못 받았어요: ${esc(e.message)}</li>`; }
}
window.__openSimChart = openSimChart; // 테스트용
window.__openNote = k => openSheet(k); // 테스트용
function openSheet(k) {
  k = dw(k); // 🔧 v192 도현 빼기면 도현 노트 자리는 다인
  // 🔧 v192 다인: 최근 감사 판정 이유 (최근 10개 · 새것 먼저 · 저장 'inspLog') · 아직 없으면 예전 노트
  const al = k === 'INSP' ? auditLog() : [];
  const n = al.length ? { ...auditNote(al), at: al[0].at } : koDeep(notes[k]), a = AGENTS[k], card = $('#sheet-card');
  const c = a ? (isDark(a.shirt) ? a.acc : a.shirt) : '#b5653a';
  card.style.setProperty('--c', c);
  const t = n ? new Date(n.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' }) : '';
  const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';
  card.innerHTML = `<header><b id="sheet-name">${esc(nameOf(k))}</b><span>${esc(rosterUi(k) || '')}${t ? ' · ' + t + ' 조사' : ''}</span><button id="sheet-x" aria-label="닫기">✕</button></header>`
    + jobSheetHtml(k) + (k === 'CHIEF' ? `<h4>🧑‍💼 최근 보고</h4>${chiefHtml(false)}` : '') + (k === 'DESK' ? `<h4>🎯 전담 코인</h4>${deskHtml()}${tkStaffHtml(tkNowView(), esc)}${ylStaffHtml(ylNowView(), esc)}${yjsHtml() /* 📈 v228.184 주식 두뇌 (데이터 점검 · 주문 없음) */}` : '') + (k === 'WATCH' ? ylStaffHtml(ylNowView(), esc) : '') + (k === 'WATCH' ? deskLightHtml(watchLt(), esc) + jhSheetHtml(engine.cfg, esc) : '') /* 📡 v226.30 지훈 작동 불빛 · 📡 v228.45 업그레이드 상태 */ + (k === 'TAPE' ? `<h4>🔥 급등 사냥</h4>${huntHtml()}` : '')
    + (k === 'CHIEF' || k === 'DESK' ? '' : !n ? `<p class="none">아직 조사한 자료가 없어요. 근무를 시작하면 여기에 정리됩니다.</p>`
      : `${n.sid ? `<p class="sid">🧾 ${esc(n.sid)}</p>` : ''}<p class="sum">${esc(n.summary || '')}</p>` + (n.sections || []).map(sec => `<h4>${esc(sec.h)}</h4>` + (sec.items?.length
        ? `<ul>${sec.items.map(i => `<li>${esc(i.t || '')}${i.sub ? `<small>${esc(i.sub)}</small>` : ''}${i.body ? `<p>${esc(i.body)}</p>` : ''}${safeUrl(i.url) ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">원문 보기 ↗</a>` : ''}</li>`).join('')}</ul>`
        : '<p class="none">없음</p>')).join(''));
  $('#sheet').classList.remove('hide');
  $('#sheet-x').onclick = closeSheet;
  if (k === 'DESK') deskPinWire(card);
  if (k === 'DESK' || k === 'WATCH') ylWire(card); // 🎯 v228.111 📊 성적표 · 🧭 마지막 복기
  if (k === 'DESK') { try { card.querySelector('a[href="#tkcard"]')?.addEventListener('click', ev => { ev.preventDefault(); closeSheet(); showTab('record'); setTimeout(() => { try { document.getElementById('tkcard')?.scrollIntoView({ block: 'start' }); } catch { /* 화면만 */ } }, 50); }); } catch { /* 📐 v228.108 유진 카드 → 기록 탭 📐 카드 */ } }
  beep(SFX.open, 0.03);
}
// 🎮 매수·매도 확정 결과를 사무실 화면에 픽셀 게임처럼 (여러 개면 차례로)
const popQ = [];
function pxPop(o) { popQ.push(o); if (popQ.length === 1) popNext(); }
function popNext() {
  const o = popQ[0]; if (!o) return;
  const box = $('#overlay'); if (!box) { popQ.length = 0; return; }
  const sign = v => (v > 0 ? '+' : '') + v;
  const win = o.kind !== 'buy' && o.kind !== 'nope' && o.kind !== 'hold' && o.pnl >= 0;
  const [big, color] = o.kind === 'nope' ? ['✋ PASS', '#9aa4b2'] : o.kind === 'hold' ? ['⏸ HOLD', '#9aa4b2'] : o.kind === 'buy' ? [o.tag === 'scout' ? '🚩 GO!' : o.tag === 'fast' ? '⚡ GO!' : o.tag === 'add' ? '➕ MORE!' : 'BUY!', '#5ad1ff']
    : o.kind === 'part' ? ['💰 BONUS!', '#ffd23f'] : win ? ['WIN!', '#ff5a5a'] : ['LOSE…', '#6b8cff'];
  const sub = o.kind === 'nope' ? `${nameOf(dw('ZEN'))} ${o.verdict}${o.conf != null ? ` · 확신 ${o.conf}` : ''}${o.why ? ` · ${o.why}` : ''}${o.score ? ` · ${o.score}` : ''}` : o.kind === 'hold' ? `${o.by || nameOf('ACE')} 관망${o.conf != null ? ` · 확신 ${o.conf}%` : ''}${o.why ? ` · ${o.why}` : ''}` : o.kind === 'buy' ? `${won(o.krw)}원 · 손절 −${o.stopPct}% · 목표 +${o.targetPct}%${o.tm ? ` · ${tmLine(o.tm)}` : ''}${Number.isFinite(o.dc) ? ` · 🌊 충격 ${o.dc}%` : ''}`
    : `${o.pct != null ? sign(o.pct) + '% · ' : ''}${sign(won(o.pnl))}원${o.why ? ` · ${o.why}` : ''}`;
  const el = document.createElement('div');
  el.className = 'pxpop'; el.style.setProperty('--pc', color);
  el.innerHTML = `${win || o.kind === 'part' ? '<span class="st a">★</span><span class="st b">✦</span><span class="st c">✦</span><span class="st d">★</span>' : ''}<div class="big">${big}</div><div class="nm">${esc(o.name)}</div><div class="sub">${esc(sub)}</div>`;
  box.appendChild(el);
  setTimeout(() => { el.remove(); popQ.shift(); popNext(); }, 3900);
}
window.__pxPop = pxPop; // 테스트용
// 🏆 v226.13 결과 연출 길잡이: 3D 사무실 + ⚙ '3D 결과 연출' 켬이면 3D (🪧 나무 간판·반응·조명) · 아니면 예전 픽셀 팝업
//  pxPop 과 같은 내용을 받음 (서버 모드가 보내는 결과도 이걸 부르면 됨) · 한 번에 하나 · 절전·숨김이면 마지막 하나만 기다림
const fxSet = () => { try { return S.settings().fx3d !== false; } catch { return true; } };
const fxCalm = () => { try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const fxq = new FxQueue({
  mode: () => frameMode({ paused: office.paused, hidden: typeof document !== 'undefined' && document.hidden }),
  play: o => {
    const r3 = office.r3; if (fxRoute({ r3, on: fxSet() }) !== '3d') { pxPop(o); return 0; } // 그새 3D 가 꺼짐 → 픽셀 팝업 줄로
    const calm = fxCalm(), zen = nameOf(dw('ZEN')), info = fxOf(o, { zen });
    r3.fx(o, { reduced: calm, zen }); // 🪧 PASS 알약에 도현(빼기면 다인) 이름
    if (!calm) office.react(reactPlan(info.fx, { zen: dw('ZEN'), meet: Object.entries(office.people).filter(([, p]) => p.atMeet || p.atSell).map(([k]) => k), has: k => !!office.people[k] }));
    const sr = $('#fx-sr'); if (sr) sr.textContent = info.sr; // 화면 읽기용 한 줄
    return undefined;
  },
});
// 🧭 3D 가 꺼지면(오류·GPU 뺏김·⚙ 끔) 줄에 남은 것을 먼저 픽셀 팝업으로 → 순서 그대로 · 3D 간판·알약도 바로 치움
function fxFlush() { fxq.flush(pxPop); try { office.r3?.fxClear?.(); } catch { /* 그림만 */ } }
function fxPop(o) { if (fxRoute({ r3: office.r3, on: fxSet() }) === '3d') { fxq.push(o); return; } if (fxq.length || fxq.busy) fxFlush(); pxPop(o); }
document.addEventListener?.('visibilitychange', () => fxq.kick());
window.__fxPop = fxPop; window.__fxq = fxq; // 테스트용
// 🎬 v226.28 결과 팝업(픽셀·3D)이 보이는 동안 사무실 연출은 줄 서서 팝업 끝난 뒤 (최대 팝업 길이 · 엔진·주문·AI·대화 기록은 안 기다림)
const vis = new VisGate({ busy: () => popQ.length > 0 || (fxq.busy && !fxq.waiting) });
//  사무실 그림 함수만 감쌈 (팝업이 없으면 예전과 똑같이 바로 부름 · 돌려주는 값·오류 그대로 · 대화 기록·결과·알림·주문·AI 는 그대로 바로)
for (const k of VIS_FNS) { const f = office[k]; if (typeof f === 'function') office[k] = (...a) => vis.run(() => f.apply(office, a)); }
window.__vis = vis; // 테스트용

// 📸 한 장 요약: 캡처 한 장으로 핵심 숫자 전부
// 🧪 출구 규칙 백테스트: 지난 스캘핑 매수 시점들에 손절·목표·본전 보호·20분 점검 조합을 1분봉으로 다시 돌림 (AI 0원)
const BT = { minN: 15, max: 120 };
let btBusy = false;
// 🛟 BE+ 정직한 본전선 상태 (🛟 카드 아래): 손절 매도 밀림 중앙값 → BE+ 선 · 그림자 짝 · 실전 본전 손절
// 🪝 추격 매수 대기 카드: 짝(바로 샀다면 vs 깊이마다 기다렸다면, 못 사면 0) · 지금 깊이 · 켜짐/쉼/근거 없음
// 📰 뉴스 신호 카드: 기록만/켜짐 · 호재 묶음 성적 · 최근 기사 10건
function renderNews() { const el = $('#newscard'); if (el) el.innerHTML = newsCard({ cfg: engine.cfg, names: engine.names || {} }); }
// 🧩 테마 동반 상승 카드: 테마 목록 · 오늘 신호 · 채점 평균·승률 · t vs 기준 · 상태 (망가져도 다른 카드는 그대로)
function renderTheme() { const el = $('#themecard'); if (!el) return; try { el.innerHTML = themeCard({ cfg: engine.cfg, names: engine.names || {} }); } catch (e) { el.innerHTML = `<p class="empty">테마 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
function chaseHtml(c = engine.cfg) {
  const g = chaseGate(c), s = chaseStats(), cv = v => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%');
  const dt = ms => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', hourCycle: 'h23' });
  const state = g.on ? `✓ 켜짐: 손절 폭 ×${g.f} 아래에서 ${CHASE.waitMin}분 · ${esc(g.why)}` : g.off?.until ? `⛔ ${dt(g.off.until)}까지 쉼 (예전대로): ${esc(g.why)}` : g.none ? `근거 없음 (예전대로): ${esc(g.why)}` : `꺼짐 (예전대로): ${esc(g.why)}`;
  const tb = s.n ? `<table class="sb"><tr><th>깊이</th><th>바로 샀다면</th><th>기다렸다면</th><th>차이</th><th>체결</th></tr>${s.rows.map(r => `<tr${g.on && r.f === g.f ? ' style="font-weight:bold"' : ''}><td>손절×${r.f}</td><td class="${signCls(s.now)}">${cv(s.now)}</td><td class="${signCls(r.w)}">${cv(r.w)}</td><td class="${signCls(r.d)}">${cv(r.d)}</td><td>${r.fill}%</td></tr>`).join('')}</table>`
    : `<p class="empty">아직 채점된 추격 매수가 없습니다${s.wait ? ` (채점 대기 ${s.wait}건)` : ''}. 75분 뒤 채점해요.</p>`;
  return tb + `<p class="note">추격 매수 ${s.n + s.wait}건 (채점 ${s.n}): 기다려서 삼 ${s.buy} · 안 와서 안 삼 ${s.miss} · 그림자 ${s.shadow}<br>${state}</p>`;
}
function waitHtml(c = engine.cfg) { // ⏳ 대기 작전 채점 카드: 몇 건 · 가격 옴/안 옴 · 눌림(바로·절반·끝까지·실제) · 돌파(바로·넘으면) 평균 (비용 뺌) · 지금 깊이 + 이유
  const s = waitStats(), g = waitTune(c), cv = v => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%'), td = v => `<td class="${signCls(v)}">${cv(v)}</td>`;
  const dep = `<b>${g.on ? '절반 깊이' : '끝까지 (예전대로)'}</b> · ${esc(g.why)}`;
  if (!s.n) return `<p class="empty">아직 대기 작전 기록이 없습니다. 작전이 끝나고 ${WS.scoreMin}분 뒤 채점해요.</p><p class="note">지금 깊이: ${dep}</p>`;
  const tb = (s.dip.n ? `<table class="sb"><tr><th>눌림 ${s.dip.n}건</th><th>바로</th><th>절반</th><th>끝까지</th><th>실제</th></tr><tr><td>평균</td>${td(s.dip.now)}${td(s.dip.half)}${td(s.dip.full)}${td(s.dip.real)}</tr></table>` : '')
    + (s.bo.n ? `<table class="sb"><tr><th>돌파 ${s.bo.n}건</th><th>바로</th><th>넘으면</th><th>실제</th></tr><tr><td>평균</td>${td(s.bo.now)}${td(s.bo.full)}${td(s.bo.real)}</tr></table>` : '')
    || `<p class="empty">아직 채점된 작전이 없습니다${s.wait ? ` (채점 대기 ${s.wait}건)` : ''}.</p>`;
  return tb + `<p class="note">작전 ${s.n}건: 가격 옴 ${s.came} (산 것 ${s.buy}) · 안 옴 ${s.exp} · 칼날·반등 없음·추격 ${s.cut}${s.open ? ` · 진행 중 ${s.open}` : ''}${s.wait ? ` · 채점 대기 ${s.wait}` : ''}${s.link ? ` · ⏱ 작전 ${s.link}건은 ⏱ 짝으로 채점` : ''}<br>바로는 참고만 (회의가 기다리라 한 작전을 바로 사기로는 안 바꿈)<br>지금 깊이: ${dep}</p>`;
}
// ⚡ 빠른 돌파 카드: 그림자(묶음) 평균 · 12시간 칸 t · 앞뒤 · 실제 빠른 매수 · 일반 길 비교 · 상태(그림자만/확인 중/켜짐/쉬는 중) + 이유
function fastHtml(c = engine.cfg) {
  if (c.fastLane === false) return '<p class="note">⚙에서 꺼짐: 감시도 기록도 안 합니다 (예전대로).</p>';
  const md = c.mode === 'live' ? 'live' : c.mode === 'hand' ? 'hand' : 'dry', g = fastGate(c), s = fastStats(fastLog(), J.trades(), md), T = s.T;
  const cv = v => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%'), off = S.load('entryOff', {}).fast;
  const dt = ms => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', hourCycle: 'h23' });
  const state = g.on && off?.until > Date.now() ? `⛔ 쉬는 중: 실제 빠른 매수가 ${esc(off.why)}라 ${dt(off.until)}까지 (그림자는 계속)`
    : g.s === 'on' ? `✓ 켜짐: ${esc(g.why)}` : g.s === 'cand' ? `🔎 확인 중: ${esc(g.why)}` : g.s === 'off' ? `꺼짐: ${esc(g.why)}` : `👻 그림자만: ${esc(g.why)}`;
  if (!s.n) return `<p class="empty">아직 빠른 돌파 신호가 없습니다. 박스 위로 막 넘고 거래대금이 ${FAST.valX}배↑인 코인이 나오면 그림자로 기록하고 ${FAST.scoreMin}분 뒤 채점해요.</p><p class="note">${state}</p>`;
  const nb = s.nb.n ? `<br>일반 길(회의 등)도 15분 안에 산 ${s.nb.n}건: 실제 ${cv(s.nb.avg)} · 같은 신호 그림자 ${cv(s.nb.ghost)}` : '';
  return `<div class="grid3"><div><span>그림자 (비용 뺌)</span><b class="${signCls(T.mean)}">${cv(T.mean)}</b><span>${s.sc}건 · ${T.n}묶음 · 승률 ${s.win ?? '—'}%</span></div><div><span>12시간 칸 t</span><b>${T.t ?? '—'}</b><span>칸 ${T.m}개 · 앞 ${cv(T.h1)} · 뒤 ${cv(T.h2)}</span></div><div><span>실제 빠른 매수</span><b class="${signCls(s.live.avg)}">${cv(s.live.avg)}</b><span>${s.live.n}건</span></div></div>`
    + `<p class="note">신호 ${s.n}건 (채점 ${s.sc}${s.wait ? ` · 대기 ${s.wait}` : ''}) · 빠른 길로 산 신호 ${s.buys}${nb}<br>${state}</p>`;
}
function surgeHtml() { // 🎯 놓친 급등 카드: 곳마다 건수 · 비율 · 그때 샀다면(비용 뺌) · 실제(산 것) + 한 줄 + 바닥에서(불가능 · 참고) → { head, body }
  const s = surgeStats(), cv = v => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%'), td = v => `<td class="${signCls(v)}">${cv(v)}</td>`;
  const head = s.n ? `(최근 ${s.n}건)` : '';
  if (!s.n) return { head, body: `<p class="empty">아직 나눈 급등이 없습니다. 5분 저점보다 ${SD.upPct}%↑ 오른 코인을 기록하고 ${SD.scoreMin}분 뒤 어디서 놓쳤는지 나눠요.${s.wait ? ` (기록 ${s.wait}건 · 나누기 대기)` : ''}</p>` };
  const tg = r => r.tags.map(([g, n]) => `${esc(tagKo(r.c, g, riskKo))} ${n}`).join(' · ') + (r.fd != null ? `${r.tags.length ? ' · ' : ''}평균 ${r.fd}분 늦게` : '');
  const tb = `<table class="sb"><tr><th>어디서</th><th>건</th><th>비율</th><th>그때 샀다면</th><th>실제</th></tr>${s.rows.map(r => `<tr><td>${CAT[r.c]}${r.tags.length || r.fd != null ? `<br><small>${tg(r)}</small>` : ''}</td><td>${r.n}</td><td>${r.share}%</td>${td(r.net)}<td class="${signCls(r.real)}">${r.rN ? `${cv(r.real)}<br><small>${r.rN}건</small>` : r.bN ? `<small>보유 중 ${r.bN}</small>` : '—'}</td></tr>`).join('')}</table>`;
  const a = s.all, top = s.top;
  const say = top ? `급등 ${s.n}건 중 가장 많이 놓친 곳은 '${CAT[top.c]}'(${top.share}%)예요${top.tags[0] ? ` · 주로 ${esc(tagKo(top.c, top.tags[0][0], riskKo))}` : ''}.` : `급등 ${s.n}건 모두 샀어요.`;
  const verdict = !a.n ? '' : a.net > 0 && a.t >= 2 && a.h1 > 0 && a.h2 > 0 ? ' → 감지한 순간 사도 비용 빼고 남았어요' : a.net <= 0 ? ' → 감지한 순간 사도 비용을 못 넘어요 (빨리 사기만으론 안 됨)' : ' → 아직 확실하지 않아요';
  return { head, body: tb + `<p class="note">${say}<br>그때(처음 +${SD.upPct}% 본 1분 시세) 매도호가로 ⚡ 계획대로 샀다면 ${a.n}건 평균 ${cv(a.net)} (비용 뺌) · 3시간 칸 ${a.m}개 t ${a.t ?? '—'} · 앞 ${cv(a.h1)} · 뒤 ${cv(a.h2)}${verdict}<br>바닥(5분 저점)에서 샀다면 ${cv(s.floor.net)} — 지나고 나서야 아는 값이라 실제로는 불가능 (참고만)<br>측정만: 매매는 안 바뀜${s.wait ? ` · 나누기 대기 ${s.wait}건` : ''}${sdDrops() ? ` · 급등이 몰려 못 적음 ${sdDrops()}건 (24시간)` : ''}</p>` };
}
function wideLine(kk) { // 📡 🚧 카드: 소스마다 감시 개수 · 넓힌 코인 · 넓힌 감시 신호 결과 (아래 표와 같은 계산: 30분 뒤 − 호가 · 호가·비용 빼고 남은 비율)
  if (kk !== 'upbit' && kk !== 'binance') return '';
  if (engine.cfg[kk] === false) return `<p class="note">📡 ${kk === 'upbit' ? '업비트' : '바이낸스'} 선행 꺼짐 (⚙)</p>`;
  const sv = !!S.srvView?.(), vw = sv ? engine.st?.wnView : null; // 🌍 v228.89 ☁️ 서버 보기면 서버의 감시 상태 · 시세 기록 (예전엔 폰 엔진 값이라 늘 '아직 안 받음')
  const c = engine.cfg, rt = roundTripPct(c), wn = sv ? vw?.wide?.[kk] : engine.wideNow?.[kk], ws = upGateStats(undefined, rt, kk, { w: 1 }), pc = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  const bl = kk === 'binance' ? bnLine(sv ? vw?.bs : bnStat(), Date.now(), sv) : '', bs = bl ? `<br>${esc(bl)}` : '';
  const res = ws.pass.n || ws.block.n ? ` · 넓힌 감시 통과 ${ws.pass.n}건 30분 뒤 ${pc(ws.pass.avg)} (호가·비용 빼고 남음 ${ws.pass.up ?? '—'}%) · 막음 ${ws.block.n}건 ${pc(ws.block.avg)} · 아래 표는 예전 목록 신호만` : ` · 넓힌 감시 신호 아직 없음${ws.wait ? ` (채점 대기 ${ws.wait}건)` : ''}`;
  if (c.wideWatch === false) return `<p class="note">📡 감시 ${wn?.n ?? '—'}개 · 넓히기 꺼짐 (⚙)${bs}</p>`;
  if (c.upGate === false) return `<p class="note">📡 감시 ${wn?.n ?? '—'}개 · 🚧 문턱이 꺼져 있어 안 넓힘 (⚙)${bs}</p>`;
  const off = wideOff(Date.now(), rt);
  if (off) return `<p class="note">📡 감시 ${wn?.n ?? '—'}개 · ⛔ ${esc(wideOffWhy(off))} → ${new Date(off.until).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}까지 예전 목록${res}${bs}</p>`;
  if (!wn) return `<p class="note">📡 감시: ${bl ? '감시 목록을 아직 못 만들었어요' : `${sv ? '서버가 ' : ''}아직 시세를 안 받았어요 (⚡스캘핑 근무 중 15초마다)`}${res}${bs}</p>`;
  if (!wn.on) return `<p class="note">📡 감시 ${wn.n}개 (넓히기 준비 중: 1분 시세 20분 뒤 · ${WIDE.surveyMin}분마다 호가 조사)${res}${bs}</p>`;
  return `<p class="note">📡 감시 ${wn.n}개 (넓힘 +${wn.k}개, 호가 ${wn.lim}% 이하)${res}${bs}</p>`;
}
function wideTrades(mode) { // 📡 🧭 카드 한 줄: 넓힌 감시 신호로 연 회의에서 산 거래 (w:1)
  const ts = J.trades().filter(t => t.w && t.mode === mode && !t.gone);
  if (!ts.length) return '';
  const avg = +(ts.reduce((s, t) => s + (t.pct || 0), 0) / ts.length).toFixed(2), win = Math.round(ts.filter(t => t.pnl > 0).length / ts.length * 100);
  return `<p class="note">📡 넓힌 감시 신호로 산 거래 ${ts.length}건 · 승률 ${win}% · 평균 ${avg > 0 ? '+' : ''}${avg}% (위 업비트·바이낸스 선행에 포함)</p>`;
}
function bePlusHtml(c = engine.cfg) {
  const tl = J.trades(), o = J.stopOver(c, tl), bl = J.beLevel(c, tl, o), g = bePlusGate(c, tl), p2 = x => (+x).toFixed(2), sg = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  return `<h3>🛟 정직한 본전선 (BE+): ${c.bePlus === false ? '⚙ 끔' : g.on ? '켬' : '그림자'}</h3><p class="note">손절 매도 ${o.n}건 밀림 중앙값 ${o.med ?? '—'}% → 본전선 +${p2(bl)}% (예전 +${p2(roundTripPct(c))}%)`
    + `${g.n ? `<br>그림자 ${g.n}건 승률 ${g.all.winC}% → ${g.all.winP}% · 평균 차이 ${sg(+g.all.d.toFixed(3))}` : ''}${g.liveN ? `<br>BE+ 본전 손절 ${g.liveN}건 중간값 ${sg(g.liveMed)} · 평균 ${sg(g.liveAvg)}` : ''}<br>${esc(g.why)}</p>`;
}
// 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기: 켜짐/꺼짐 이유 · 막힌 유령(실제 비용) · 기다림 vs 바로 짝
function gateLines(c = engine.cfg) {
  const g = sprGate(c), d = driftGate(c), ds = driftStats(), sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%');
  return `<p class="note">📏 호가÷손절 막기: <b>${g.on ? `켬 · ${g.cut} 넘으면 안 삼` : g.cut >= SPR.max ? '꺼짐 (기준 끝까지 올라감)' : '꺼짐'}</b> · ${esc(g.why || '')}${g.gN ? `<br>회의가 고른 뒤 막힌 ${g.gN}건 샀다면 평균 ${sg(g.gAvg)} · 승률 ${g.gWin}% (실제 호가 비용)` : ''}`
    + `<br>⏱ 오른 코인 기다리기: <b>${d.on ? '켬' : '꺼짐'}</b> · ${esc(d.why || '')}${ds.n || ds.wait ? `<br>짝 ${ds.n}/${DRIFT.minN}건 · 기다림 ${sg(ds.mine)} vs 바로 ${sg(ds.now)} (차이 ${sg(ds.diff)}p) · 산 것 ${ds.buys} · 채점 대기 ${ds.wait}` : ''}</p>`;
}
const btName = r => `손절 ×${r.stopX} · 목표 ×${r.tgtX} · 본전 ${r.beR}R · 20분 점검 ${r.check ? '켬' : '끔'}`;
// 👻 규칙을 켠 뒤 막은 매수: 몇 건 · 샀다면 평균 (1시간 뒤 1분봉으로 채점된 것)
const ghostKo = (id, st) => { const g = ghostStat(id, st); return g.n ? `<br><small>켠 뒤 막음 ${g.n}건${g.scored ? ` · 샀다면 평균 ${g.avg > 0 ? '+' : ''}${g.avg}% (${g.scored}건 채점)` : ''}</small>` : ''; };
// 📈 v189 🧪 이중 시험 · 📕 30일 쉼 (규칙 칸 아래 한 줄)
const yrKo = x => { const y = x.yr, sg = v => (v > 0 ? '+' : '') + v; const a = !y ? '' : y.st === 'pass' ? `📈 1년 시험 ✓ (${y.n}번${y.free ? ' (이 규칙 칸은 안 거름)' : ''} · 거래당 ${sg(y.gain)}%p · 앞 ${sg(y.g1)} · 뒤 ${sg(y.g2)}${y.t != null ? ` · 남긴 ${sg(y.km)} vs 막힌 ${sg(y.bm)} t ${y.t}` : ''})` : y.st === 'fail' ? `📈 1년 시험 ✗ ${y.why}` : y.st === 'na' ? '📈 1년 차트로 못 잼 (최근 거래 시험만)' : `📈 1년 시험 대기${y.why ? ` (${y.why})` : ''}`;
  const b = x.cool ? `📕 틀린 수정이라 ${new Date(x.cool + 9 * 3600e3).toISOString().slice(5, 10)}까지 쉼` : '';
  return a || b ? `<br><small class="muted">${esc([a, b].filter(Boolean).join(' · '))}</small>` : ''; };
// 🔬 손실 부검 장부 + 방지 규칙 백테스트 표
function renderAutopsy() {
  const el = $('#autcard'); if (!el) return;
  const rows = Object.values(autLog()), loss = rows.filter(r => r.main), st = autRules(), led = ledger(rows);
  const sg = v => (v > 0 ? '+' : '') + v;
  if (!rows.length) { el.innerHTML = '<p class="empty">아직 부검한 거래가 없어요. 거래가 끝나고 35분 뒤부터 10분마다 몇 건씩 자동으로 해요.</p>'; return; }
  const tests = st.tests || [], on = st.active || [];
  el.innerHTML = `<p class="note">부검 ${rows.length}건 · 손실 ${loss.length}건${rows.some(r => r.failed) ? ` · 1분봉 못 받음 ${rows.filter(r => r.failed).length}건` : ''}</p>`
    + (led.length ? `<table class="sb"><tr><th>손실 원인</th><th>건수</th><th>손실</th><th>비중</th></tr>${led.map(g => `<tr${st.top?.includes(g.c) ? ' style="font-weight:bold"' : ''}><td>${esc(CAUSE_KO[g.c] || g.c)}</td><td>${g.n}</td><td class="dn">${g.krw.toLocaleString()}원</td><td>${g.share}%</td></tr>`).join('')}</table>` : '<p class="empty">아직 손실 거래가 없어요.</p>')
    + (tests.length ? `<p class="note">손실 큰 원인 ${st.top.map(c => esc(CAUSE_KO[c] || c)).join(' · ')}을 막는 규칙 백테스트 (최근 거래 ${AUT.last}건까지, 수수료 포함)${(st.skip || []).length ? `<br>↪ ${st.skip.map(c => esc(CAUSE_KO[c] || c)).join(' · ')}: 막는 규칙이 전부 손해라 지금 방식이 더 나아요 → 건너뛰고 다음 원인을 시험해요` : ''}:</p><table class="sb"><tr><th>규칙</th><th>막힘</th><th>거래당</th><th>결과</th></tr>${tests.map(x => `<tr><td>${esc(x.ko)}${x.bias ? `<br><small>재시뮬 보정 ${x.bias > 0 ? '−' : '+'}${Math.abs(x.bias)}%p (실제 체결과 차이)</small>` : ''}</td><td>${x.blocked}/${x.n}${x.fill != null ? `<br><small>지정가 체결 ${x.fill}%</small>` : ''}${x.missed ? `<br><small>${x.c === 'meet' ? `회의가 나았던 거래 ${x.missed}건` : `수익 ${x.missed}건 놓침`}</small>` : ''}</td><td class="${x.gain > 0 ? 'up' : x.gain < 0 ? 'dn' : ''}">${sg(x.gain)}%p<br><small>앞 ${sg(x.g1)} · 뒤 ${sg(x.g2)}</small>${x.rnd != null ? `<br><small>🎲 무작위로 같은 만큼 막으면 ${sg(x.rnd)}%p</small>` : ''}${x.hon ? `<br><small>🧪 승률 남긴 ${x.kw ?? '—'}% vs 막힌 ${x.bw ?? '—'}% · 평균 ${sg(x.km)} vs ${sg(x.bm)} · t ${x.t ?? '—'}</small>` : ''}</td><td>${on.includes(x.id) ? (engine.cfg.autopsy === false ? '통과 (⚙에서 꺼짐)' : '✅ 적용 중') + (x.hold ? '<br><small>기준엔 조금 못 미쳐도 아직 이득이라 유지</small>' : '') + (x.flag ? `<br><small>⚠ 정직한 시험 미달 (t &lt; ${HONEST.keepT}): 같은 자리를 통과 규칙이 차지하거나 남긴 거래 평균이 0 이상이면 내림${x.id === 're60' ? ' · 막힌 거래가 남긴 거래만큼 괜찮아도 내림' : ''}</small>` : '') + ghostKo(x.id, st) : x.pass ? (x.wait ? `⏳ ${esc(x.wait)}` : '통과 (같은 원인 다른 규칙 적용)') : esc(x.why)}${yrKo(x)}</td></tr>`).join('')}</table>${tests.some(x => x.rnd != null) ? '<p class="note">🎲 거래 평균이 마이너스면 아무 거래나 막아도 막은 비율만큼 나아 보여요. 거래당 값이 무작위보다 커야 나쁜 거래를 골라 막는 규칙이에요.</p>' : ''}` : `<p class="note">원인별 손실이 ${AUT.minLoss}건 넘게 쌓이면 방지 규칙을 백테스트해요.</p>`)
    + `<p class="note">원인 기준: BTC 보유 중 −0.4% 이하 · 20분 안 손절 뒤 30분 안에 산 값 위로 회복 · 돌파인데 +0.3%도 못 감 · 1시간 꼭대기 85%·15분 +1.5%·RSI 70 · 호가 차이 0.15% · 시간 정리 · 손절 뒤에도 회복 없음 · 매도 회의 정리. 여러 개면 이 순서로 하나만.${tests.some(x => x.id === 're60') ? '<br>🔁 판 지 60분 안 다시 사기는 원인과 따로 매번 시험해요 (지난 거래 일지로 바로 확인).' : ''}${tests.some(x => x.hon) ? `<br>🧪 막기 규칙은 남긴 거래가 막힌 거래보다 t ≥ ${HONEST.passT}로 낫고(같은 코인 3시간 안 거래는 한 묶음) 앞·뒤 절반 모두 나아야 해요. 처음 통과하면 새 거래 ${HONEST.oosN}건으로 한 번 더 확인하고 켜요.` : ''}</p>`;
}
// 🛡 보호 장치 성적: 규칙마다 막은 횟수 · 막은 순간 샀다면(👻 유령, 비용 뺌) 평균 · 자동으로 풀렸나
function renderProtect() {
  const el = $('#protcard'); if (!el) return;
  const rows = J.protStats(engine.cfg.mode), cav = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%', P = J.PROT;
  const when = at => new Date(at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
  const state = x => engine.cfg.protect === false ? '⚙에서 꺼짐' : x.off && engine.cfg.protectAuto !== false ? `🔓 자동으로 풀림${x.at ? ` <small class="muted">${when(x.at)}</small>` : ''}` : x.n >= P.minN ? (x.avg > 0 ? '✓ 켜짐 (풀기는 날짜 증명 2번 · 📋 현황판)' : '✓ 켜짐 (막는 게 나음)') : `켜짐 · 채점 ${x.n}/${P.minN}`;
  el.innerHTML = `<table class="sb"><tr><th>규칙</th><th>막음</th><th>샀다면 (비용 뺌)</th><th>상태</th></tr>${rows.map(x => `<tr><td>${esc(x.label)}</td><td>${x.blocked}</td><td class="${signCls(x.avg)}">${cav(x.avg)}<br><small class="muted">${x.n}건${x.t != null ? ` · t ${x.t}` : ''}${x.wait ? ` · 채점 대기 ${x.wait}` : ''}</small></td><td>${state(x)}</td></tr>`).join('')}</table>`
    + `<p class="note">막음 = 연속 손실·며칠 낙폭은 건너뛴 정기 분석, 쿨다운·자주 잃는 코인은 회의 후보에서 뺀 횟수. '손실'은 처음 손절 폭의 절반보다 더 잃은 거래만 (본전·20분 점검 정리 같은 작은 손실은 안 셈). 자주 잃는 코인은 그 코인 마지막 거래 뒤 최대 24시간만 쉬어요. 샀다면 평균이 마이너스면 규칙이 돈을 아끼는 중이에요.</p>`;
}
function renderBacktest() {
  const el = $('#btcard'); if (!el) return;
  const b = lastBacktest(), cav = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  if (!b) { el.innerHTML = `<p class="empty">아직 돌려 본 적이 없습니다. 끝난 스캘핑 거래 ${BT.minN}건부터 돌릴 수 있어요.</p>`; return; }
  const when = new Date(b.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
  const top = b.rows.slice(0, 5), gap = b.base && b.actual.avg != null ? +(b.base.avg - b.actual.avg).toFixed(2) : null;
  el.innerHTML = `<p class="note">${when} · 거래 ${b.n}건 (1분봉 · 수수료 포함)</p><table class="sb"><tr><th>조합</th><th>평균</th><th>승률</th></tr>`
    + [...top, ...(b.base && !top.includes(b.base) ? [b.base] : [])].map(r => `<tr${r.key === b.base?.key ? ' style="font-weight:bold"' : ''}><td>${r.key === b.base?.key ? '📌 지금 규칙 · ' : ''}${btName(r)}</td><td class="${signCls(r.avg)}">${cav(r.avg)}</td><td>${r.win ?? '—'}%</td></tr>`).join('') + '</table>'
    + `<p class="note">정확도 확인: 지금 규칙 다시 돌린 값 ${cav(b.base?.avg)} vs 실제 결과 ${cav(b.actual.avg)}${gap != null ? (Math.abs(gap) <= 0.3 ? ' → ✓ 거의 같아요 (믿을 만함)' : ` → 차이 ${cav(gap)} (실제 체결 미끄러짐·회의 중 매도 때문, 참고만)`) : ''}<br>${b.rows[0] && b.base && b.rows[0].avg - b.base.avg >= 0.1 ? `💡 1등 조합이 지금보다 거래당 ${cav(+(b.rows[0].avg - b.base.avg).toFixed(2))}. 30건 넘게 쌓이고 계속 1등이면 바꿔 볼 만해요 (자동으로 바꾸지 않음).` : '✓ 지금 규칙이 1등과 큰 차이 없어요.'}</p>`;
}
async function runBacktest() {
  if (btBusy) return;
  const mode = engine.cfg.mode === 'live' ? 'live' : 'dry';
  const ts = btTrades(J.trades().filter(t => (t.mode || 'dry') === mode)).slice(-BT.max);
  const btn = $('#bt-run');
  if (ts.length < BT.minN) { btn.textContent = `거래 ${ts.length}/${BT.minN}건 · 아직 부족해요`; return; }
  btBusy = true; const bars = {};
  try {
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i]; btn.textContent = `🧪 1분봉 받는 중 ${i + 1}/${ts.length}`;
      try { bars[t.at + t.market] = normCandles(await engine.api.candles(t.market, 1, 200, btTo(openedOf(t) + 130 * 60e3))); } catch {}
      await new Promise(r => setTimeout(r, 120));
    }
    const r = runGrid(ts, t => bars[t.at + t.market], roundTripPct(engine.cfg), undefined, beTuneFor(engine.cfg).r);
    if (r.n) saveBacktest(r);
    btn.textContent = r.n ? '🧪 다시 돌리기' : '1분봉을 못 받았어요. 잠시 뒤 다시';
    renderBacktest();
  } finally { btBusy = false; }
}
// 🆕 한 장 요약에 새 장치 한 줄씩: [장치, 상태, 핵심 숫자] (계산은 kit.js · 줄마다 try)
const jobCtx = () => ({ edView: S.srvView?.() ? engine.st?.edView : undefined /* 🩺 v228.89 */, rlView: S.srvView?.() ? engine.st?.rl : undefined /* 🛡 v228.99 */, mbView: S.srvView?.() ? engine.st?.mb : undefined /* 🛒 v228.106 */, wideNow: engine.wideNow, fableBad: engine.llm?.claude?.fableBad, down56: [...(engine.llm?.claude?.bad56 || [])], today: engine.ph().kst.date });
const newKitRows = (c = engine.cfg) => kitRows(c, jobCtx()).map(r => r.slice(0, 3));
// 📋 직무표: 직원마다 직무 · 장치 상태 · 오늘 한 일 · 성적 (AI 0원). 직원 하나가 망가져도 나머지는 그대로
function jobList() { try { return jobRows(engine.cfg, jobCtx()).filter(r => !(zoUi() && (r.key === 'ZEN' || r.key === 'BLITZ'))); } catch { return []; } } // 🧑‍⚖️ v191 도현 빼기면 직무표에서 뺌 · 📝 v229 성안도 (다인에 합침)
function jobSheetHtml(k) {
  try {
    const r = jobList().find(x => x.key === k); if (!r) return '';
    return `<h4>📋 직무</h4><p class="sum">${esc(r.job)}</p>`
      + (r.devices.length ? `<table class="sb"><tr><th>장치</th><th>상태</th><th>숫자</th></tr>${r.devices.map(d => `<tr><td>${esc(d.label)}</td><td><b>${esc(d.word || d.state)}</b></td><td>${esc(d.num)}</td></tr>`).join('')}</table>` : '<p class="note">알아서 도는 장치 없음 (회의에서 일함)</p>')
      + `<h4>오늘 한 일</h4><ul>${r.today.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="note">성적: ${esc(r.grade)}</p>`;
  } catch { return '<p class="none">—</p>'; }
}
function renderJobs() {
  const el = $('#jobscard'); if (!el) return;
  const rows = jobList();
  el.innerHTML = rows.length ? `<table class="sb jobs"><tr><th>직원</th><th>장치 · 오늘 한 일 · 성적</th></tr>${rows.map(r => `<tr data-job="${esc(r.key)}"><td><b>${esc(r.name)}</b><br><small class="muted">${esc(r.job)}</small></td><td>${r.devices.length ? `<small>${r.devices.map(d => `${esc(d.label)} <b>${esc(d.word || d.state)}</b>`).join('<br>')}</small><br>` : ''}${r.today.map(esc).join(' · ')}<br><small class="muted">${esc(r.grade)}</small></td></tr>`).join('')}</table>`
    + '<p class="note">장치 상태는 📸 한 장 요약과 같은 계산 · 오늘 한 일은 오늘(한국 시간) 기록만 셈 · 직원을 누르면 자세히 보여요.</p>' : '<p class="empty">—</p>';
  el.querySelectorAll('[data-job]').forEach(tr => tr.onclick = () => openSheet(tr.dataset.job));
}
// 🧑‍💼 실장 일일 보고 카드 (최근 보고 + 지금 보고 받기)
let chiefRun = false, chiefMsg = '';
function chiefHtml(withBtn = true) {
  const r = chiefLog()[0], off = engine.cfg.chiefReport === false;
  const btn = withBtn ? `<div class="btnrow"><button type="button" id="chief-run"${chiefRun ? ' disabled' : ''}>${chiefRun ? '🧑‍💼 보고 쓰는 중…' : '🧑‍💼 지금 보고 받기'}</button></div>${chiefMsg ? `<p class="note">${esc(chiefMsg)}</p>` : ''}` : '';
  if (!r) return `<p class="empty">아직 보고가 없어요. 근무 시간 첫 분석 때 하루 한 번 자동으로 받아요${off ? ' (⚙에서 꺼짐)' : ''}.</p>` + btn;
  const when = Number.isFinite(r.at) ? new Date(r.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' }) : '';
  const who = x => `<b>${esc(nameOf(dw(x.who)))}</b> ${esc(x.why)}`, sec = (h, xs, f = esc) => xs?.length ? `<h3>${h}</h3><ul>${xs.map(x => `<li>${f(x)}</li>`).join('')}</ul>` : '';
  return `<p class="note">${esc(r.date)} ${esc(when)} · AI ${won(r.krw)}원${r.ask ? ' · 지금 보고' : ''}</p><ol class="chief">${(r.lines || []).map(l => `<li>${esc(l)}</li>`).join('') || '<li>—</li>'}</ol>`
    + sec('👍 잘한 직원', r.good, who) + sec('👎 부진한 직원', r.weak, who) + sec('🔄 바뀐 것', r.changed) + sec('⚠ 경보', r.alerts)
    + (r.proposals?.length ? `<h3>📝 개선 제안서 (글로만 · 설정은 안 바뀜)</h3>${r.proposals.map(p => `<div class="row"><span><b>${esc(nameOf(dw(p.who)))}</b>: ${esc(p.what)}<br><small class="muted">왜: ${esc(p.why)} · 근거: ${esc(p.evidence)}</small></span></div>`).join('')}` : '')
    + btn;
}
// 🎯 v212 유진 카드 (📌 고정 단추 → engine.deskPin)
const DK_ST = { g: ['일하는 중', 'work'], y: ['대기', 'idle'], r: ['멈춤', 'idle'] }; // 🔧 v224 검사: 유진 카드 상태 = 불빛
// ☁️ v228.1 서버 모드: 이 폰은 근무를 안 켬(서버가 매매) → 유진·지훈 불빛은 서버 상태로 (가짜 🔴 '근무 전' 방지)
function srvLt(who) {
  let V = null; try { V = viewer?.on ? viewer.V : null; } catch { V = null; } // viewer 가 아직 없으면(켜지는 중) 이 폰 것
  if (!V) return null;
  const run = V.M?.run || {}, n = (V.M?.pos || []).length, nm = who === 'DESK' ? '유진' : '지훈';
  if (V.lostAt || !(V.M?.snapAt || V.M?.cachedAt)) return { k: 'y', t: `🟡 ${nm}: ☁️ 서버 연결 확인 중` };
  if (!run.on) return { k: 'r', t: `🔴 ${nm}: ☁️ 서버 근무 전` };
  if (who === 'DESK') return run.kill ? { k: 'y', t: '🟡 유진: ☁️ 서버 · 새 매수 멈춤' } : { k: 'g', t: '🟢 유진: ☁️ 서버에서 일하는 중' };
  return n ? { k: 'g', t: `🟢 지훈: ☁️ 서버가 보유 ${n}개 감시 중` } : { k: 'y', t: '🟡 지훈: ☁️ 서버 · 보유 코인 없음' };
}
function deskLt() { try { const l = srvLt('DESK') || engine.deskLightNow?.() || null; office.deskLight = l?.k || ''; return l; } catch { return null; } } // 🟢 v224 유진 작동 불빛
function watchLt() { try { const l = srvLt('WATCH') || engine.watchLightNow?.() || null; office.watchLight = l?.k || ''; return l; } catch { return null; } } // 📡 v226.30 지훈 작동 불빛 (보유 감시 🟢 · 보유 없음 🟡 · 멈춤/가격 끊김 🔴)
function deskHtml() { try { return deskCardHtml({ cfg: engine.cfg, ...(engine.deskS && !engine.deskRO?.() ? { ds: engine.deskS() } : {}) /* 🔧 v224 검사: 보기만 창은 매번 저장소에서 읽음 */, trades: J.trades(), names: engine.names || {}, esc, light: deskLt(), cap: (() => { try { return engine.deskMaxNow?.() ?? null; } catch { return null; } })() /* 📦 자리 쉼이면 카드도 5 */ }); } catch (e) { return `<p class="empty">전담 데스크 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
function huntHtml() { try { return huntCardHtml({ cfg: engine.cfg, hs: engine.huntS?.(), trades: J.trades(), names: engine.names || {}, esc }); } catch (e) { return `<p class="empty">급등 사냥 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } // 🔥 v219
function deskPinWire(box) { box?.querySelectorAll?.('[data-dkpin]').forEach(b => { b.onclick = () => { try { engine.deskPin?.(b.dataset.dkpin, b.dataset.on === '1'); } catch { /* 화면만 */ } openSheet('DESK'); }; }); }
function renderChief() { const el = $('#chiefcard'); if (el) el.innerHTML = chiefHtml(); }
function openOnePage() {
  const d = onePageData(engine.cfg, jobCtx()), { mode, s, nets, es, ex, ag, ugs, cs, bt, bd, rl, cw } = d;
  const cv = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  const row = (...c) => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`;
  const head = (...c) => `<tr>${c.map(x => `<th>${x}</th>`).join('')}</tr>`;
  const jobs = jobList();
  const html = `<div class="recap onepage"><header><b>📸 한 장 요약</b><span>${ML(mode)} · ${esc(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '))}</span><button data-x aria-label="닫기">✕</button></header>
    <h4>성적</h4><table>${head('거래', '승률', 'PF', '평균 이김', '평균 짐', '누적')}${row(s.n, (s.winRate ?? '—') + '%', s.pf === Infinity ? '∞' : s.pf ?? '—', cv(d.avgWin), cv(d.avgLoss), won(s.pnl))}</table>
    <h4>💰 진짜 손익 (AI 비용 뺌)</h4><table>${head('', '매매', 'AI', '순손익')}${nets.map(x => row(x.label, won(x.pnl), '−' + won(x.ai), `<b>${won(x.net)}</b>`)).join('')}</table>
    <h4>🧭 매수 유형</h4><table>${head('', '건', '승률', '평균', '상태')}${es.slice(0, 7).map(x => row(esc(x.label), x.n, x.win + '%', cv(x.avg), x.offUntil ? '⛔쉼' : '')).join('') || row('없음')}</table>
    <h4>🚪 매도 이유</h4><table>${head('', '건', '승률', '평균', '보유')}${ex.slice(0, 7).map(x => row(esc(EXIT_LABEL[x.why] || x.why), x.n, x.win + '%', cv(x.avg), x.hold + '분')).join('') || row('없음')}</table>
    <h4>🚧 시완 문턱 (30분 뒤)</h4><table>${head('', '통과', '막음', '대기')}${ugs.map(([k, u]) => row({ upbit: '업비트', binance: '바이낸스' }[k] || '박스 돌파', `${cv(u.pass.avg)} (${u.pass.n})`, `${cv(u.block.avg)} (${u.block.n})`, u.wait)).join('')}</table>
    <h4>⏳ 확인 매수 · 🛟 본전 보호</h4><table>${row('확인 매수 vs 바로', `${cv(cs.mine)} vs ${cv(cs.now)}`, `${cs.n}건 · 취소 ${cs.cancels}`)}${row('본전 보호', `${bt.r}R`, `${bt.n}건`)}</table>
    <h4>⭐ 점수 믿을 만한가</h4><table>${row('기준 미달 / 통과 / ⭐', `${cv(bd.weak.avg)} / ${cv(bd.pass.avg)} / ${cv(bd.strong.avg)}`, `${bd.n}건 · ${{ few: '표본 부족', good: '✓', flat: '△', bad: '✗' }[bd.trust] || ''}`)}</table>
    <h4>🆕 새 장치 (상태 · 숫자)</h4><table class="kit">${head('', '상태', '숫자')}${d.kit.map(([a, b, c]) => row(esc(a), esc(b), esc(c))).join('')}</table>
    ${onePageOwnerHtml({ cfg: engine.cfg, down: engine.down, credit: engine.st.credit, today: engine.ph().kst.date })}
    <h4>📋 직무표 (오늘 한 일)</h4><table class="jobs">${jobs.map(r => row(esc(r.name), esc(r.today.slice(0, 2).join(' · ')), esc(r.grade))).join('') || row('—')}</table>
    <h4>직원 적중 (가중치)</h4><table>${Object.entries(ag).map(([a, x]) => row(esc(nameOf(a)), (x.muteHit ?? '—') + '%', x.muteN + '건', '×' + x.w)).join('')}</table>
    <h4>📚 적용 중 수칙 ${rl.length}개</h4>${rl.length ? `<table>${rl.slice(0, 8).map(r => row(`${esc(nameOf(r.agent))}: ${esc(koNames(r.text))}`)).join('')}</table>` : '<p class="note">아직 없음</p>'}
    <h4>💸 AI 비용 7일 상위</h4><table>${cw.map(([w, k]) => row(esc(costName(w)), won(Math.round(k)) + '원')).join('') || row('없음')}</table></div>`;
  showCard(html);
}

// 💾 백업 파일 저장 · 불러오기
// 💽 v180 큰 저장소에 다 쓴 뒤 다시 시작 · 🔧 못 썼으면 다시 시작하지 않음 (메모리에만 있는 불러온 기록이 사라지지 않게)
const reloadSafe = async () => {
  let ok = false; try { ok = await S.flush(); } catch { ok = false; }
  if (!ok) { bkMsg('💽 큰 저장소에 못 썼어요 · 다시 시도 (앱을 끄지 마세요)'); try { alert('💽 큰 저장소에 못 썼어요. 앱을 끄지 말고 잠시 뒤 다시 시도해 주세요.'); } catch { /* 알림 창 없음 */ } return false; }
  location.reload(); return true;
};
const bkMsg = t => { const el = $('#bk-msg'); if (el) el.textContent = t; const el2 = $('#bk-day'); if (el2) el2.textContent = t; };
const bkDone = () => S.save('bkDay', engine.ph().kst.date);
// 백업 글 → 파일 (공유 창 · 안 되면 내려받기) → 'share' · 'dl' · '' (취소)
async function bkFile(b, name) { return blobFile(new Blob([JSON.stringify(b)], { type: 'application/json' }), name); }
async function blobFile(blob, name) { // 📑 v228.196 (백업 · 회의 리포트가 같이 씀)
  const file = typeof File === 'function' ? new File([blob], name, { type: blob.type }) : null;
  try {
    if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return 'share'; }
  } catch (e) { if (e?.name === 'AbortError') return ''; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'dl';
}
// 📑 v228.196 회의 리포트 받기 (서버 모드 폰은 서버가 보낸 기록 · 키 값은 *** 로 지움)
async function mrpFile(kind) {
  const rows = mrpRows(); if (!rows.length) return;
  const fs = repFiles(kind === 'last' ? rows.slice(-1) : rows, J.trades(), SECRET_KEYS.map(k => engine.cfg?.[k]).filter(v => typeof v === 'string'));
  if (kind === 'last') { const [n, t] = fs.at(-1); await blobFile(new Blob([t], { type: 'text/markdown;charset=utf-8' }), n.split('/').slice(1).join('_')); }
  else await blobFile(new Blob([zipOf(fs)], { type: 'application/zip' }), `pixel-reports-${engine.ph().kst.date}.zip`);
}
async function saveBackup() {
  const b = makeBackup(S.backupLS()), name = `pixel-trading-backup-${kstDay(b.at)}.json`;
  const how = await bkFile(b, name); if (!how) return;
  bkDone();
  if (how === 'share') { bkMsg(`✓ ${name} (기록 ${Object.keys(b.data).length}종)`); return; }
  bkMsg(`✓ ${name} 저장 (기록 ${Object.keys(b.data).length}종). '파일' 앱이나 iCloud에 보관하세요.${viewer?.on ? ` · ☁️ ${VMSG.exportNote}` : ''}`);
}
// 💾 v228.17 자동 백업 (autobak.js) · 실행기는 아래 (서버 모드 폰 · 서버 페이지가 정해진 뒤)
let autoBak = null;
// 🔧 v228.18 되돌리기 전은 넉넉히 기다림 (하던 매일 사본이 끝나길 9초 · 큰 기록 gzip) · 못 만들면 부르는 쪽이 대표님께 물음
const abBefore = async kind => { try { return await Promise.race([Promise.resolve(autoBak?.before(kind)), new Promise(r => setTimeout(() => r(null), kind === 'rst' ? 90e3 : 8000))]); } catch { return null; } };
const AB_NOPRE = '💾 되돌리기 전 사본을 못 만들었어요. 그래도 되돌릴까요? (지금 기록은 따로 안 남아요 · 먼저 💾 백업 파일 저장을 권해요)';
// 되돌리기 전 사본 → (못 만들면 물음) → 주문·회의가 그사이 시작됐는지 다시 봄 → true 면 되돌려도 됨
async function abPreRestore(say) {
  const pre = await abBefore('rst');
  if (!pre && !confirm(AB_NOPRE)) { say('되돌리기를 멈췄어요 (기록은 그대로)'); return false; }
  if (updBusy(engine) || !srvIdle(engine)) { say(AB_MSG.busy); return false; } // 기다리는 사이 엔진이 주문을 시작했을 수 있음 (update.js 처럼 한 번 더)
  return true;
}
function abPaint() {
  const el = $('#ab-box'); if (!el || !autoBak) return;
  const s = autoBak.status(), sm = !!viewer?.on, now = Date.now();
  const rows = s.list.slice(0, 17).map(m => `<div class="ab-row" data-id="${esc(m.id)}"><span>${esc(abRow(m, now))}</span> <button type="button" class="mini" data-ab="dl">파일로 받기</button>${sm ? '' : ' <button type="button" class="mini" data-ab="rs">이걸로 되돌리기</button>'}</div>`).join('');
  const h = `<p class="note ab-line"><b>${esc(abLine(s, { now, srvMode: sm }))}</b></p>${sm ? `<p class="note">☁️ ${esc(AB_MSG.srvRestore)}</p>` : ''}<div class="ab-list">${rows || '<p class="empty">아직 없어요 (하루 한 번 저절로 만들어요)</p>'}</div><p class="note" id="ab-msg"></p>`;
  const msg = $('#ab-msg')?.textContent || '';
  if (el.innerHTML !== h) { el.innerHTML = h; if (msg) $('#ab-msg').textContent = msg; }
}
async function abClick(ev) {
  const b = ev.target.closest?.('[data-ab]'); if (!b || !autoBak) return;
  const id = b.closest('[data-id]')?.dataset.id, m = autoBak.status().list.find(x => x.id === id), say = t => { const e = $('#ab-msg'); if (e) e.textContent = t; };
  if (!m) { say(AB_MSG.gone); return; }
  const when = `${abDay(m.at)} ${abHM(m.at)}`;
  if (b.dataset.ab === 'dl') {
    const obj = await autoBak.getObj(id); if (!obj) { say(AB_MSG.gone); return; }
    const name = `pixel-trading-backup-${abDay(m.at)}-${abHM(m.at).replace(':', '')}-auto.json`;
    if (await bkFile(obj, name)) say(`✓ ${name} (기록 ${Object.keys(obj.data || {}).length}종)`);
    return;
  }
  if (b.dataset.ab === 'rs') {
    if (viewer?.on) { say(AB_MSG.srvRestore); return; } // ☁️ 서버 기록은 서버가 진짜 (폰에서 되돌리지 않음)
    if (S.bigRO()) { say('💽 다른 창에서 이 앱이 켜져 있어 이 창에선 되돌릴 수 없어요'); return; }
    if (updBusy(engine) || !srvIdle(engine)) { say(AB_MSG.busy); return; }
    if (!confirm(AB_MSG.ask(when))) return;
    const obj = await autoBak.getObj(id); if (!obj) { say(AB_MSG.gone); return; }
    say('💾 지금 기록을 먼저 남기는 중…');
    if (!(await abPreRestore(say))) return;
    applyRestore(obj, say);
  }
}
try { $('#ab-box')?.addEventListener('click', e => { abClick(e).catch(err => { const el = $('#ab-msg'); if (el) el.textContent = `✗ ${err?.message || err}`; }); }); } catch { /* 화면만 */ }
// 🧾 v228.x 잃은 기록 찾기 (⚙ 💾 백업 안 · 자동 백업 목록 위): 남은 사본(이 폰 자동 백업 · 서버에서 받은 사본 · ☁️ 서버 모드면 서버 사본·보관본)에서
//  지금 기록에 없는 거래·교훈·결과만 찾아 합침 (없는 줄만 · 🧾 복구 표시 · 몇 번 눌러도 한 번만) · 보유·주문·설정·키는 안 건드림
const rcS = { list: [], busy: false, note: '' };
const rcSay = t => { const e = $('#rc-msg'); if (e) e.textContent = t; };
function rcPaint() {
  const el = $('#rc-list'); if (!el) return;
  const pend = viewer?.recsPending ? RC_MSG.pend : '';
  let dc = null; try { dc = dayCheck(JSON.parse(localStorage.getItem('pt.srvDay') || 'null'), J.trades()); } catch { dc = null; }
  const rows = rcS.list.filter(x => x.miss > 0 || x.missing?.aicost > 0).map(x => `<label class="ab-row"><input type="checkbox" data-rc="${x.local ? 'L' : 'S'}${esc(x.id)}" checked> ${esc(recRow(x, { where: x.local ? '이 폰 ' : '서버 ' }))}</label>`).join('');
  const none = rcS.list.length && !rows ? `<p class="note">${esc(RC_MSG.none)}</p>` : '';
  el.innerHTML = `${pend ? `<p class="note">${esc(pend)}</p>` : ''}${dc && dc.t > dc.have ? `<p class="note">서버 오늘 장부 ${esc(dc.d.slice(5))}: 매수 ${dc.t}번 · 이 기록 ${dc.have}건</p>` : ''}${rows}${none}${rcS.note ? `<p class="note">${esc(rcS.note)}</p>` : ''}`;
  const m = $('#rc-merge'), d = $('#rc-dl'); if (m) m.disabled = !rows || rcS.busy; if (d) d.disabled = !rows || rcS.busy;
}
async function rcFind() {
  rcS.busy = true; rcS.note = ''; rcSay('🧾 찾는 중… (사본이 많으면 30초쯤)'); rcPaint();
  try {
    const vals = rcVals(engine.cfg);
    let srv = [];
    if (viewer?.on && viewer.link) { try { const r = await rcCall(viewer.link, mFind()); srv = (Array.isArray(r.list) ? r.list : []).map(x => ({ ...x, local: false })); } catch (e) { rcS.note = e?.old ? RC_MSG.old : `서버 사본을 못 봤어요 (${String(e?.message || e).slice(0, 40)}) · 이 폰 사본만 봤어요`; } }
    const local = await findLocal({ S, ab: autoBak, vals });
    rcS.list = [...srv, ...local];
    const n = rcS.list.reduce((a, x) => a + (x.missing?.journal || 0), 0);
    rcSay(n ? `🧾 빠진 거래가 남은 사본 ${rcS.list.filter(x => x.miss > 0).length}개 (같은 거래가 여러 사본에 있을 수 있어요 · 합치면 한 번만 들어가요)` : RC_MSG.none);
  } finally { rcS.busy = false; rcPaint(); }
}
const rcPicked = () => [...document.querySelectorAll('#rc-list input[data-rc]:checked')].map(i => ({ local: i.dataset.rc[0] === 'L', id: i.dataset.rc.slice(1) }));
async function rcMerge() {
  const pick = rcPicked(); if (!pick.length) { rcSay('합칠 사본을 골라 주세요'); return; }
  const n = Math.max(...pick.map(p => rcS.list.find(x => x.id === p.id && !!x.local === p.local)?.miss || 0), 0);
  if (!confirm(RC_MSG.ask1(n)) || !confirm(RC_MSG.ask2)) return;
  rcS.busy = true; rcPaint(); rcSay('🧾 합치는 중…');
  const vals = rcVals(engine.cfg), got = { journal: 0, lessons: 0, outcomes: 0, aicost: 0 }, add = r => { for (const k of Object.keys(got)) got[k] += +r?.n?.[k] || 0; };
  try {
    const srvPick = pick.filter(p => !p.local);
    if (srvPick.length && viewer?.on && viewer.link) {
      for (const p of srvPick) { const r = await rcCall(viewer.link, mMerge(p.id)); if (r.err) throw new Error(r.err); add(r); }
      // 서버가 합친 줄(복구 표시)을 이 폰 기록에도 (기록 탭 달력 · 서버 모드를 꺼도 남게)
      for (const k of REC_KEYS) { try { const rows = await pullRecRows(viewer.link, k); mergeInto(S, { [k]: rows }, { vals }); } catch (e) { rcS.note = `서버에 합친 줄을 이 폰으로 못 받았어요 (${k}) · 다시 찾기→합치기`; } }
    }
    for (const p of pick.filter(x => x.local)) add(await mergeLocal({ S, ab: autoBak, id: p.id, vals }));
    try { viewer?.jReset?.(); } catch { /* 화면만 */ }
    rcSay(`✓ 🧾 합쳤어요: 거래 ${got.journal} · 교훈 ${got.lessons} · 결과 ${got.outcomes}${got.aicost ? ` · AI 비용 ${got.aicost}일` : ''} (다시 눌러도 두 번 안 들어가요)`);
    pushLog('SYS', `🧾 잃은 기록 합침: 거래 ${got.journal}건`);
    try { render(); } catch { /* 화면만 */ }
  } catch (e) { rcSay(`✗ 합치기 멈춤: ${String(e?.message || e).slice(0, 60)}${String(e?.message) === 'busy' ? ` · ${RC_MSG.busy}` : ''}`); }
  finally { rcS.busy = false; }
  await rcFind().catch(() => {});
}
async function rcDl() {
  const pick = rcPicked().filter(p => p.local); if (!pick.length) { rcSay('파일로 받기는 이 폰 사본만 돼요 (서버 사본은 💾 자동 백업 목록의 \'서버에서 받음\' 줄)'); return; }
  for (const p of pick) { const m = autoBak?.status().list.find(x => x.id === p.id); const obj = m && await autoBak.getObj(p.id); if (!obj) continue; const name = `pixel-trading-backup-${abDay(m.at)}-${abHM(m.at).replace(':', '')}-${m.kind}.json`; if (await bkFile(obj, name)) rcSay(`✓ ${name}`); }
}
try {
  $('#rc-find')?.addEventListener('click', () => { rcFind().catch(e => rcSay(`✗ ${e?.message || e}`)); });
  $('#rc-merge')?.addEventListener('click', () => { rcMerge().catch(e => rcSay(`✗ ${e?.message || e}`)); });
  $('#rc-dl')?.addEventListener('click', () => { rcDl().catch(e => rcSay(`✗ ${e?.message || e}`)); });
} catch { /* 화면만 */ }
async function loadBackup(file) {
  if (viewer?.on) { bkMsg(VMSG.importBlock); return; } // ☁️ v228 서버 모드: 서버 기록이 진짜
  if (S.bigRO()) { bkMsg('💽 다른 창에서 이 앱이 켜져 있어 이 창에선 불러올 수 없어요 · 다른 창을 닫으면 이 창이 이어받아요 (잠시 뒤 다시)'); return; } // 🔧 v180 재검사: 읽기만 하는 창은 큰 기록을 못 써 불러온 기록이 사라짐
  if (updBusy(engine) || !srvIdle(engine)) { bkMsg(AB_MSG.busy); return; } // 🔧 v228.18 주문·회의 중엔 불러오지 않음
  let obj; try { obj = JSON.parse(await file.text()); } catch { $('#bk-msg').textContent = '✗ 파일을 읽지 못했습니다.'; return; }
  if (obj?.app && !confirm(`${kstDay(obj.at) || String(obj.at || '').slice(0, 10)} 백업으로 기록을 덮어씁니다. 지금 보유 코인·키·가상/실전 모드·전달 서버는 그대로 둡니다. 계속할까요?`)) return;
  if (obj?.app) { $('#bk-msg').textContent = '💾 지금 기록을 먼저 남기는 중…'; if (!(await abPreRestore(t => { $('#bk-msg').textContent = t; }))) return; } // 💾 v228.17 되돌리기 전 자동 백업 (지금 기록) · 🔧 v228.18 못 만들면 물음 · 주문 다시 봄
  applyRestore(obj, t => { $('#bk-msg').textContent = t; });
}
// 백업 글로 기록 덮어쓰기 → 다시 시작 (📂 불러오기 · 💾 자동 백업 '이걸로 되돌리기' 같이 씀)
function applyRestore(obj, say) {
  let r;
  try { r = restoreBackup(obj, S.backupLS(), { big: S.isBigKey }); } catch (e) { r = { ok: false, n: 0, why: `불러오다 멈췄습니다 (${e?.message || e}) · 앱을 다시 켭니다`, failed: [], cut: {}, partial: true, threw: true }; }
  const msg = restoreMsg(r);
  say(msg);
  if (!r.ok && !r.threw) return; // 아무것도 안 바뀜
  // 🛡 v178 일부만 불러왔으면 대표님이 꼭 보시게 알림 창 → 다시 시작 (켜 둔 엔진이 옛 기록을 다시 덮어쓰지 않게 늘 다시 시작)
  if (r.partial || r.threw) { try { alert(`${msg}\n\n확인을 누르면 앱을 다시 시작합니다.`); } catch { /* 알림 창 없음 */ } reloadSafe(); return; }
  say(`${msg} 다시 시작합니다…`);
  setTimeout(() => reloadSafe(), 800);
}

function showCard(html, color = '#b5653a') {
  const card = $('#sheet-card'); card.style.setProperty('--c', color);
  card.innerHTML = html; $('#sheet').classList.remove('hide');
  card.querySelector('[data-x]')?.addEventListener('click', closeSheet);
  beep(SFX.open, 0.03);
}
function closeSheet() { $('#sheet').classList.add('hide'); beep(SFX.close, 0.03); }
$('#recap-btn').onclick = () => openRecap();
$('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };

// 📚 v228.41 매도 회의 화이트보드: 지금 회의 중인 보유 (엔진이 이미 가진 값만 읽음 · 새 요청 없음)
//  · 회의가 겹치면 가장 늦게 시작한 회의 코인 (sellBusy 넣은 순서) · 그 회의가 끝나면 남은 회의 코인으로 (sellTick 이 2초마다 다시 부름)
//  · ☁️ 서버 보기 폰은 sellBusy 가 비어 있음 → 보유가 하나면 그 코인 (여럿이면 코인 없이 '매도 회의'만)
function sellInfo() {
  const ids = engine?.sellBusy, ps = engine?.st?.positions || [];
  let pos = null;
  if (ids?.size) for (const id of [...ids].reverse()) { pos = ps.find(p => p.id === id); if (pos) break; }
  else { const own = ps.filter(p => p.mode !== 'hand'); if (own.length === 1) pos = own[0]; }
  if (!pos) return null;
  return { name: pos.name || String(pos.market || '').slice(4), entry: +pos.entry || 0, px: +engine.prices?.[pos.market] || +pos.entry || 0, get: () => engine?.prices?.[pos.market] };
}
const ui = {
  log: (who, text) => pushLog(who === 'SYS' ? 'SYS' : who, text),
  say: (who, text) => { text = koNames(text); office.say(who, redact(text)); pushLog(who, text); talkSfx(dw(who)); try { if (!viewer?.on && isStudy(who, text)) stuAdd(who, redact(text)); } catch { /* 📚 v228.212 유진 공부 기록만 */ } if (who === 'ACE' && /^📚 복기 회의/.test(text)) try { office.reviewBoard?.(rvParse(text), text); } catch { /* 📚 v228.41 그림만 */ } },
  busy: (who, on) => { office.setBusy(who, on, on ? WORK[who] : ''); if (on) beep(SFX.work, 0.02); },
  note: (who, n) => { notes[who] = { ...koDeep(n), at: Date.now() }; S.save('notes', notes); },
  stage: (name, step, at) => { // at: 🔄 v228.20 회의 시작 시각 (서버 모드 폰의 snap 에서만)
    if (step < 0) office.endMeeting(); // 회의 끝 → 회의실 인원 자리로
    const nm = dw(name); // 🔧 v192
    $('#stage-name').textContent = step < 0 ? '대기 중' : name ? `${nameOf(nm)} ${rosterUi(nm) ? '· ' + rosterUi(nm) : ''}` : '분석 중';
    $('#stage-fill').style.width = step < 0 ? '0' : `${Math.min(100, Math.round(step / totalSteps() * 100))}%`;
    try { floor?.stage(name, step, at); } catch { /* 🎨 v194 화면만 */ }
    try { cncard?.stage(name, step, at); } catch { /* 🔄 v228.19 합의 카드 머리 '회의 중 · 단계' (그림만) */ }
  },
  // 📏 계산 보기용: calc(직원별 계산) · need(실제 기준) · needBase(기본 기준) · bar(🛑 브레이크) · vr(영민 판단 재사용) · pre(코드 점수만 · 분위기 판정 전)
  // ☁️ v228.7 sat: 서버 시각 (서버 모드 폰 · 점수판 위 8줄만) · 차트 탭이면 새 후보 칩 바로
  result: res => { calcOpen.clear(); const sat = +res?.sat > 0 ? +res.sat : 0; lastResult = { at: sat || Date.now(), ...(sat ? { sat } : {}), decision: res.decision, market: res.market, name: res.name, ...((pl => pl ? { pl } : {})((() => { try { return planOf(res); } catch { return null; } })())) /* ⏳ v228.52 BUY 진입·손절·목표 */, board: Array.isArray(res.board) ? res.board : undefined, regime: res.regime, notes: res.notes || null, ...(res.calc ? { calc: res.calc } : {}), ...(Number.isFinite(res.need) ? { need: res.need } : {}), ...(Number.isFinite(res.needBase) ? { needBase: res.needBase } : {}), ...(res.bar ? { bar: res.bar } : {}), ...(res.vr ? { vr: res.vr } : {}), ...(res.kp ? { kp: res.kp } : {}), ...(res.evg ? { evg: res.evg } : {}), ...(res.pre || res.reason === 'precheck' ? { pre: res.pre || {} } : {}) }; S.save('lastResult', lastResult); renderVerdict(); try { if ($('#tab-chart')?.classList.contains('on')) renderChart().catch(() => {}); } catch { /* 차트만 */ } },
  // 🔧 v226.15 알림: 🌙 절전 화면을 닫고(결재·매도 지시·악재가 검은 화면 뒤에 숨지 않게) · 판 가격 입력 중이거나 '지금 매도' 중이면 탭을 안 바꿈 (🔔 칩으로)
  //  tab: 볼 곳 (결재·매수 추천 = 사무실 · ✋ 직접 매도 지시 = 트레이딩)
  alert: (tab = 'office') => {
    try { exitSleep(); } catch { /* 절전 화면 없음 */ }
    guideAway();
    office.alert(); beep(SFX.alert); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    const busy = document.activeElement?.matches?.('#positions input') || selling.size > 0;
    if (!busy) showTab(tab);
  },
  fx: kind => { const go = () => { office.burst(kind === 'surge' ? 'buy' : kind); beep(SFX[kind] || SFX.buy); }; if (kind === 'surge') vis.run(go); else go(); if (kind === 'buy') try { floor?.bought(); } catch { /* 화면만 */ } }, // 🔧 v212.1 'surge' = 급등 알림 (매수 아님) · 🎬 v226.28 앞당긴 회의 시작 반짝은 팝업 뒤
  popup: o => fxPop(o), // 🏆 v226.13 3D 사무실이면 3D 연출 · 아니면 예전 픽셀 팝업
  deskSig: () => { office.deskSig = Date.now(); }, // 🎯 v212 유진 모니터 벽 깜빡
  toss: (from, to) => office.toss(from, to),
  gather: (froms, to, inf) => { office.gather(froms, to); try { office.carry?.(inf); } catch { /* 📄 v226.18 그림만 */ } },
  render: e => draw(e),
  recap: d => openRecap(d || undefined), // 🕛 v226.10 근무가 있던 날짜로
  levels: l => office.setLevels(l),
  sellMeet: on => { office.sellMeeting(on); try { office.sellBoard?.(on ? sellInfo : null); } catch { /* 📚 v228.41 화이트보드만 */ } },
  consensusAll: d => { try { cncard?.set(d); } catch { /* 🤝 v197 그림만 */ } },
  meetEnd: o => { try { cncard?.end(+o?.at || 0); } catch { /* 🔄 v228.19 '✔ 끝' */ } try { if (o && S.srvView?.()) J.seeOutcome(+o.at || Date.now(), String(o.r ?? o.reason ?? '')); } catch { /* ☁️ v228.5 판정 상자 줄만 */ } try { const ko = r => J.OUTCOME_LABEL?.[r]?.[0] || ''; cncard?.out(o ? { ...o, r: o.r ?? o.reason, ko: o.ko || ko(o.r ?? o.reason), ...(o.m0 ? { ko0: o.ko0 || ko(o.r0) } : {}), ...(Array.isArray(o.x) ? { x: o.x.map(y => ({ ...y, ko: y.ko || ko(y.r) })) } : {}) } : null); /* ⏳ v228.127 막힌 이유: 엔진 GUARD 말(o.ko)이 있으면 그것 */ } catch { /* 🔍 v223 그림만 · 이름 없는 결과 코드는 카드가 '이유 기록 없음 (코드)' */ } },
  consensus: c => office.consensus?.(c) ?? floorCoin(c), // 🤝 v180 합의실: 분석 직원 6명 숫자 표지판 + 합의 카드 (회의실) // 📡 매도 회의: 지훈이 리스크팀 원탁으로 (태오·서진·민호와)
};
lvInstall(Engine); // 🎖 v228.283
const engine = new Engine(ui);
{ const f = () => mnLoad().then(a => { if (!viewer?.on) for (const x of a) if (x.who !== 'CONS' || engine.cfg.minhoCode === 'haiku') ui.say(x.who, mnLine(x)); }).catch(() => { /* 지난 글 그대로 */ }); setTimeout(f, 3e3); setInterval(f, MN.everyMs); } // 📖 v228.255 기찬·영민·민호 매뉴얼 (manuals/*.md · 뒤에서만 확인)
try { dhDeps({ brake: () => engine.brakeLevel || 'healthy' }); } catch { /* 📝 v228.39 다인 Haiku 그림자: 브레이커가 걸리면 안 부름 */ }
try { const p0 = ui.popup, pw = function (o, ...a) { try { tmPop(engine, o); } catch { /* 카드 한 줄만 */ } return p0.call(this, o, ...a); }; if (p0.__fwd) pw.__fwd = p0.__fwd; ui.popup = pw; } catch { /* ⏳ v228.45 매수 카드 '목표 먼저 · 손절 먼저' (서버 모드면 이 내용이 폰으로) */ }
try { jhTmInstall(engine); setInterval(() => { if (engine.timer && !engine.roOn) jhTick(engine).catch(() => { /* 다음 번 */ }); }, 20e3); } catch { /* ⏳ v228.48 지훈 타임머신: 고리를 못 달면 예전 그대로 매도 회의 */ }
try { tmInstall(engine); setInterval(() => { if (engine.timer && !engine.roOn) tmTick(engine).catch(() => { /* 다음 분 */ }); }, 60e3); } catch { /* ⏳🎲 v228.45 타임머신·무작위 비교: 고리를 못 달면 예전 그대로 매수 */ }
try { drInstall(engine); } catch { /* 🎯 v228.50 유진 결과 한 줄: 고리를 못 달면 예전 그대로 (매매는 안 바뀜) */ }
try { plInstall(engine); } catch { /* 🔒 v228.66 고리를 못 달면 잠금은 그대로 (risk.js) · 말·채점만 빠짐 */ }
try { sfInstall(engine); } catch { /* 🔒📡 v228.179 고리를 못 달면 예전 그대로 (잠금·급락 팔기 없음 · 회의 실패는 그대로 지켜봄) */ }
try { tlArm(engine); } catch { /* 📐✅📈 v228.70 고리 (🔒 잠금 고리 위에 감쌈 · 못 달면 틱에서 다시) */ }
try { mrInstall(engine); } catch { /* 📅 v228.69 판 때 수량·금액만 (없으면 표가 어림) */ }
try { prInstall(engine, { on: () => !S.srvView() }); } catch { /* 📓 v228.206 기록만 */ }
try { ygInstall2(engine, { on: () => !S.srvView() }); } catch { /* 🛟 v228.204 ⑤ (🧑‍⚖ 누가 팔았나 앞 · 못 달면 예전 그대로) */ }
try { ewInstall(engine, { grade: () => !S.srvView() }); } catch { /* 🧑‍⚖ v228.69 누가 팔았나 (기록만 · 못 달면 이유만으로 셈) */ }
try { edInstall(engine, { grade: () => !S.srvView() }); } catch { /* 🩺 v228.89 매수 직후 진단 (기록만 · 폰 보기 모드는 서버 값) */ }
try { tkInstall(engine, { on: () => !S.srvView() }); } catch { /* 📐 v228.108 유진 기술별 매수 길 (서버 페이지 · 서버 없는 폰) · 못 달면 예전 그대로 */ }
try { lmInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); lmTickInstall(engine, { on: () => !S.srvView() }); } catch { /* 📌 v228.125 연구소 메모: 유진 크기 안쪽 고리 (유진 공부 고리 아래) · 1분 틱 · 못 달면 메모 없이 예전 그대로 */ }
try { Object.assign(EXIT_LABEL, TT_LABEL); } catch { /* 🎯 v228.121 ⏱ 시간 익절 · ⏱→본전 지정가 이름표 */ }
try { yjlInstall(engine, { on: () => !S.srvView(), onReview: s => ylReview(s) }); } catch { /* 🎯🧭 v228.111 유진 손절 공부 (tkInstall 뒤 · 못 달면 예전 그대로) */ }
try { lmInstallOuter(engine); } catch { /* 📌 v228.125 바깥 고리: 유진 공부 전 원래 크기 (×0.5~×1.5 기준) */ }
try { blInstall(engine, { on: () => !S.srvView() }); } catch { /* 🔗 v228.69 비트코인 따라잡기 (서버 페이지 · 서버 없는 폰) */ }
try { pgInstall(engine, { on: () => !S.srvView() }); } catch { /* 🧪 v228.181 맛보기 성적표 고리 (못 달면 매수 때만 판정) */ }
try { ehwInstall(engine, { on: () => !S.srvView() }); } catch { /* 🔧 v228.181 은호 놓친 이유 채우기 (못 달면 예전처럼 진단 기록만) */ }
try { cwInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); ehInstall(engine, { on: () => !S.srvView(), srv: SRV_HOST, trades: () => J.trades(), bad: () => { let b = []; try { b = cwSum(engine.cfg, J.trades(), Date.now()).bad || []; } catch { b = []; } try { b = [...b, ...qaBad(engine.cfg)]; } catch { /* 🩺 v228.92 보미 고칠 거리 (규칙 없는 것) */ } return b; } }); if (SRV_HOST) mjInstall(engine, { ver: APP_V, trades: () => J.trades(), errs: () => { try { return S.load('errlog', []); } catch { return []; } }, box: () => { try { return ebList(); } catch { return []; } } }); else mjIdle(); } catch { /* 🧪 v228.79 B1 채원·은호 (서버 페이지 · 서버 없는 폰) · 무진 (서버 페이지만) · 못 달면 연구소만 쉼 (매매 그대로) */ }
try { iaWrapBroker(Broker.prototype, { on: () => iaMode(engine.cfg) !== 'off' }); iaInstall(engine, { on: () => !S.srvView() }); hrInstall(engine, { on: () => !S.srvView(), trades: () => J.trades(), errs: () => { try { return S.load('errlog', []); } catch { return []; } } }); tyInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); syInstall(engine, { on: () => !S.srvView(), bak: async () => (autoBak ? autoBak.take('sy') : null) }); } catch { /* 🧪 v228.82 B1 이안·하람·태윤·소율 (서버 페이지 · 서버 없는 폰) · 못 달면 연구소만 쉼 (매매 그대로) */ }
try { yfInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); } catch { /* 🏁 v228.209 */ }
try { ybInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); } catch { /* 📒 v228.220 */ }
try { yrInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); } catch { /* 📋 v228.207 100번 보고 (알림만) */ }
try { ctInstall(engine, { on: () => !S.srvView(), srv: SRV_HOST, trades: () => J.trades() }); } catch { /* ⚖ v228.242 청문회 */ }
try { optInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); mlInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); } catch { /* 🧮🤖 v228.245 비교 엔진 · 유진 ML (기록만) */ }
try { apInstall(engine, { on: () => !S.srvView(), srv: SRV_HOST, preds: () => J.preds(), trades: () => J.trades() }); } catch { /* 🔁 v228.207 승인 루프 (서버 페이지만) */ }
try { rfInstall(engine, { on: () => !S.srvView() }); qaInstall(engine, { on: () => !S.srvView() }); } catch { /* 🧮🩺 v228.92 B1 규리·보미 (서버 페이지 · 서버 없는 폰) · 못 달면 심판 없이 예전 그대로 */ }
try { bmInstall(engine, { on: () => !S.srvView() }); } catch { /* 🏛 v228.103 B1 연구실 회의실 (서버 페이지 · 서버 없는 폰) · 못 달면 게시판 없이 예전 그대로 */ }
try { kcInstall(engine, { on: () => !S.srvView() }); } catch { /* 🔐 v228.69 키 점검 (서버 페이지 · 서버 없는 폰 · 보기만 폰은 키 없음) */ }
try { dzInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); } catch { /* 📉 v228.195 매수 금액 조절 (sfInstall 사다리 바깥 고리 · 못 달면 예전 크기) */ }
try { xeInstall(engine, { on: () => !S.srvView(), trades: () => J.trades() }); } catch { /* ⚖ v228.195 파는 방법 고르기 (못 달면 예전 그대로) */ }
try { jsInstall(engine, { on: () => !S.srvView() }); } catch { /* ✂ v228.239 지훈 분할 익절 (⚖ 바깥 고리 · 못 달면 예전 그대로) */ }
try { msInstall(engine, { on: () => !S.srvView() }); } catch { /* 🧱 v228.240 못 파는 코인 막기 */ }
try { wsInstall(engine, { on: () => !S.srvView() }); acInstall(engine, { on: () => !S.srvView() }); ngHook(() => engine.polls || []); } catch { /* 🔄 v228.243 지갑 5분 맞추기 · 📰 기찬 급변 확인용 시세 */ }
try { sfxInstall(engine, { on: () => !S.srvView() }); } catch { /* 🧭 v228.202 */ }
try { reInstall(engine, { trades: () => J.trades(), on: () => !S.srvView() }); } catch { /* 🛡 v228.199 */ }
try { mrpInstall(engine, { on: () => !S.srvView(), secrets: () => SECRET_KEYS.map(k => engine.cfg?.[k]).filter(v => typeof v === 'string') }); } catch { /* 📑 v228.196 회의 리포트 · 코드 자습 (못 달면 예전 회의 그대로) */ }
{ let su = null, suAt = 0; try { shInstall(engine, { send: () => SRV_HOST, get: () => { const t = Date.now(); if (t - suAt > 300e3) { suAt = t; try { su = S.storeUsage(); } catch { su = null; } } let errs = null; try { errs = ebList(); } catch { errs = null; } return { usage: su, errs, bxOk: (() => { try { return linkOf('bithumb').ok; } catch { return 0; } })() }; } }); } catch { /* 🩺 v228.69 재기만 */ } }
setInterval(() => { try { if ((SRV_HOST || !S.srvView()) && !engine.roOn) mrTick({ cfg: engine.cfg, trades: J.trades() }).catch(() => {}); } catch { /* 📅 v228.69 다음 분 */ } }, 60e3);
try { rpInstall(engine, { idle: () => srvIdle(engine) }); spInstall(engine); pbInstall(engine); /* 🧪 v228.92 */ } catch { /* ⏩🧹 v228.69 고리를 못 달면 검사·정리만 빠짐 (증명 관문·설정 그대로) */ }
try { ebSetSecrets(() => { ebSetKnownIp(String(engine.cfg?.relayIP || '')); return SECRET_KEYS.map(k => engine.cfg?.[k]).filter(v => typeof v === 'string'); }); ebAdd('i', 'start', `앱 시작 ${APP_V}${SRV_HOST ? ' (☁️ 서버 페이지)' : ''}`); } catch { /* 🧯 v228.19 오류함만 · v228.20 설정 키 값을 그대로 (6글자 이상은 ebClean 이 지움 · 짧은 텔레그램 채팅 번호도) */ }
try { if (engine.cfg?.model56Say) { ui.say('ACE', S.MODEL56.say); const c = S.settings(); delete c.model56Say; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.model56Say; } } catch { /* 🧠 v226.17 알림만 (한 번) */ }
try { if (engine.cfg?.fabTierSay) { ui.say('ACE', S.FAB226.say); const c = S.settings(); delete c.fabTierSay; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.fabTierSay; } } catch { /* 🧠 v226.34 승우 Fable 옮김 알림만 (한 번) */ }
try { if (engine.cfg?.swap226Say) { ui.say('DESK', S.SWAP226_SAY); const c = S.settings(); delete c.swap226Say; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.swap226Say; } } catch { /* 🎯 v226.24 고침: 1시간 교체 자동으로 옮김 알림만 (한 번) */ }
try { if (engine.cfg?.stfSay) { ui.say('ZEN', STF_SAY); const c = S.settings(); delete c.stfSay; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.stfSay; } } catch { /* 🧠 v228.76 알림만 (한 번) */ }
try { if (engine.cfg?.desk10Say) { ui.say('DESK', S.DESK10_SAY); const c = S.settings(); delete c.desk10Say; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.desk10Say; } } catch { /* 📦 v228.68 데스크 동시 보유 5 → 10 알림만 (한 번) */ }
try { blSync(engine.cfg); } catch { /* 📉 v228.98 처음 기준표 (회의 시작 때 다시 정함) */ }
try { if (engine.cfg?.desk5Say) { ui.say('DESK', S.DESK5_SAY); const c = S.settings(); delete c.desk5Say; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.desk5Say; } } catch { /* 🎯 데스크 동시 보유 3 → 5 알림만 (한 번) */ }
try { if (engine.cfg?.lossNullSay) { ui.say('GUARD', '🛑 손실 한도 칸에 남아 있던 1.5%(예전 기본값)를 비워 💪 매수 강도를 따라가게 했어요. 직접 1.5%로 정하신 거면 ⚙ 손실 한도에 다시 적어 주세요.'); const c = S.settings(); delete c.lossNullSay; S.saveSettings(c); engine.cfg = { ...engine.cfg }; delete engine.cfg.lossNullSay; } } catch { /* 🔧 v199 알림만 */ }
let hw = null; try { hw = setupHw({ engine, view: () => S.srvView(), say: (a, t) => ui.say(a, t) }); setHealthLive(() => hw?.items() || []); } catch { hw = null; } // 🩺 v228.133 (못 달면 예전 그대로)
function openHw() { const xs = (hw?.items() || []).filter(x => x.lv !== 'ok'); showCard(`<div class="recap"><header><b>🩺 고장 알림</b><button data-x aria-label="닫기">✕</button></header>${xs.length ? xs.map(x => `<p><b>${x.lv === 'bad' ? '⛔' : '⚠'} ${esc(x.ko)}</b><br>${esc(x.why)}${x.fix ? `<br>👉 ${esc(x.fix)}` : ''}</p>`).join('') : '<p>지금은 다시 괜찮아요.</p>'}<p class="note">고쳐지면 🔔 와 빨간 띠는 저절로 사라져요.</p></div>`); }
owner = setupOwner({ engine, $, showTab: n => showTab(n), showCard: h => showCard(h), openRecap: () => openRecap(), autoDay: () => autoBak?.status().day || '', hw: () => hwNeeds(hw?.items() || []), openHealth: () => openHw() }); // 👔 v170 · 🩺 v228.133 hw
try { dash = setupDash({ engine }); } catch { dash = null; } // 📱 v174 (실패해도 앱은 그대로)
// 🎨 v194 사무실 탭 위쪽 (승인 시안) · 🔔 대표님 할 일이 있으면 그것 · 없으면 📋 직무표 · 발언 카드를 누르면 🖥 AGENT CONSOLE
function openConsole() { const c = $('#console'); if (!c) return; c.scrollIntoView({ behavior: 'smooth', block: 'start' }); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
function openBell() {
  const b = $('#bell'); if (b && !b.classList.contains('hide')) { b.click(); return; }
  // 🔧 v221.1 할 일이 없으면 📋 직무표 대신 🔔 최근 알림 (매수·매도·위험)
  const hot = /매수|매도|손절|체결|🚨|⛔|멈춤|한도|브레이크|정지|유의|악재|AI 오류|빗썸 (?:오류|응답|연결)|키 (?:확인|거절)|충전금|🩺/; // 🩺 v228.133 고장 알림도
  const rows = logs.filter(l => l && hot.test(String(l.text || ''))).slice(-20).reverse();
  const tm = t => { try { return new Date((+t || 0) + 9 * 3600e3).toISOString().slice(11, 16); } catch { return ''; } };
  const list = rows.length ? rows.map(l => `<li><small class="muted">${esc(tm(l.t))} · ${esc(nameOf(l.who) || l.who || '')}</small><br>${esc(koNames(String(l.text || '')).slice(0, 160))}</li>`).join('') : '<li class="muted">최근 알림이 없어요.</li>';
  showCard(`<header><b id="sheet-name">🔔 알림</b><span>${(() => { const n = (owner?.needs?.() || []).length; return n ? `대표님 할 일 ${n}개` : '대표님 할 일 없음'; })()} · 최근 ${rows.length}개</span><button data-x aria-label="닫기">✕</button></header><ul class="bell-list" style="list-style:none;padding:0;margin:0;display:grid;gap:8px;max-height:60vh;overflow:auto">${list}</ul><p style="margin-top:10px"><button type="button" class="chip" id="bell-jobs">📋 직무표 보기</button></p>`);
  $('#bell-jobs')?.addEventListener('click', () => { closeSheet(); showTab('record'); const card = owner?.openOnly?.('jobscard'); try { (card || $('#jobscard'))?.scrollIntoView?.({ block: 'start' }); } catch { /* 화면만 */ } });
}
try { cncard = setupCnCard({ $, S }); } catch { cncard = null; } // 🤝 v197
try { floor = setupFloor({ engine, office, $, logs, getLast: () => lastResult, openConsole, onBell: openBell, stk: stkChartIn() }); } catch (e) { floor = null; console.warn('사무실 위쪽 카드를 못 켬', e); }
// ☰ 메뉴 창: 탭 이동 · 실전/모의 · 매매 시간 · AI 비용 · 🔌 · 🔔 · 🌙 절전 (예전 머리 칩)
const menu = $('#menusheet');
function closeMenu() { menu.classList.add('hide'); }
$('#b-menu').onclick = () => { menu.classList.remove('hide'); beep(SFX.open, 0.03); };
menu.onclick = e => { if (e.target === menu || e.target.closest('[data-x]')) return closeMenu(); const g = e.target.closest('[data-go]'); if (g) { closeMenu(); showTab(g.dataset.go); } if (e.target.closest('.chip')) setTimeout(closeMenu, 0); };
// 버전 알약: 받아 둔 앱 버전 (서비스 워커 캐시 이름)
// 🆕 v226.11 지금 도는 코드의 버전 (🔧 검사: 캐시 이름이 아니라 코드에 박은 APP_V · 새 코드가 예전 워커 아래서 돌 때도 맞음)
const curVer = APP_V;
{ const el = $('#ver'); if (el) el.textContent = APP_V; const e2 = $('#ver2'); if (e2) e2.textContent = '· ' + APP_V; } // 🏷 v228 좁은 화면 + 서버 칩이면 버전은 PIXEL TRADING 줄에
office.setZenOff(zoUi()); // 🧑‍⚖️ v191 도현 자리 없앰 (⚙ zenOff 켬)
office.carryOff = engine.cfg?.reportCarry === false; // 📄 v226.18 보고서 들고 가기 (⚙ 끔)
window.__engine = engine; window.__office = office; window.__owner = owner; // 테스트용

// ── 화면 그리기
// 🪶 v228.276 서버 페이지는 10초에 한 번만 (보는 사람 없음) · 한 번 그리는 동안 같은 기록은 한 번만 읽음
var drawer; // 켜는 도중 먼저 불려도 되게 (const 면 오류)
function draw(e) { drawer ||= thinDraw(x => S.shared(() => render(x)), { on: () => isSrvHost() }); return drawer(e); }
function render(e = engine) {
  const ph = e.ph(), st = e.st, cfg = e.cfg;
  if (!e.timer && !srvLt('DESK')) office.deskLight = office.watchLight = 'r'; // 🔧 v224 검사: 근무 전이면 사무실 점도 빨강 (📡 v226.30 지훈도)
  if (!$('#sleep').classList.contains('hide')) drawSleep(); // 절전 화면도 바로 갱신
  const m = $('#mode'); m.textContent = { live: '💰 실전', hand: '✋ 직접' }[cfg.mode] || '🧪 가상'; m.className = 'chip' + (cfg.mode !== 'dry' ? ' live' : '');
  const p = $('#phase'); p.className = 'chip ' + ph.phase;
  const roW = S.storeIssue.bigHold === 'ro'; { const rc = $('#rochip'); if (rc && rc.hidden === roW) rc.hidden = !roW; } // 🔧 v183 🪟 다른 창이 주인: 이 창은 보기만
  { const mc = $('#macrochip'), t = macroChipNow(cfg); if (mc) { mc.hidden = !t; if (mc.textContent !== t) mc.textContent = t; } } // 📅 v175 큰 경제 일정 전후 새 매수 쉼
  { const rc = $('#rgchip'); if (rc) { let t = ''; try { t = cfg.regimeW === 'off' ? '' : S.srvView() ? (st.rgView || '') : rgChip(); } catch { t = ''; } rc.hidden = !t; if (rc.textContent !== t) rc.textContent = t; } } // 🧭 v228.46 시장 상황 칩 (☁️ 서버 보기면 서버 것)
  p.textContent = ph.always ? '♾ 매매 시간 · 시간 제한 없음' : ph.phase === 'off' ? `${PHASE_LABEL.off}` : `${ph.extra ? '임시 근무 · ' : ''}${PHASE_LABEL[ph.phase]} · 반납까지 ${Math.floor(ph.minutesLeft / 60)}:${String(ph.minutesLeft % 60).padStart(2, '0')}`;
  const brake = e.brakeLevel;
  $('#aicost').textContent = `AI 오늘 ${won(st.day.aiKRW)}원 / ${won(cfg.aiDailyBudgetKRW)}` + ((t => t ? ` (${t})` : '')(aiTrueNote(st.day))) /* 💸 v228.41 초기화로 칸이 작을 때 */ + (brake !== 'healthy' ? ` · 브레이커 ${{ steering: '주의', constrained: '매수 중단', stopped: '정지' }[brake]}` : '');
  $('#aicost').className = 'chip ' + (brake === 'healthy' ? 'dim' : 'flatten');
  $('#b-kill').classList.toggle('on', st.kill); { const k = killHtml(st.kill, st.killWhy); if ($('#b-kill').innerHTML !== k) $('#b-kill').innerHTML = k; } // ⏸ v170 이름: 새 매수 멈춤 (안쪽 이름 kill 그대로)
  const au = st.auto?.on ? st.auto : null;
  $('#b-auto').classList.toggle('on', !!au);
  const fa = !au && st.auto?.flatAt; // 🐞 v226.14 재검사: 멈춤으로 끝난 오토의 '종료 시각에 전부 팔기' 약속도 보이게
  $('#b-auto').textContent = au ? `⚡ 오토 ${au.bought}/${au.maxBuys || '∞'}` : fa ? `⚡ 오토 끝 · ${new Date(fa).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} 전부 팖` : '⚡ 오토';
  $('#b-start').classList.toggle('running', !!e.timer); $('#b-start').textContent = e.timer ? '● 근무 중' : '▶ 근무 시작';
  const hp = (() => { try { return hourPauseNow(cfg); } catch { return null; } })(); // 🕒 v173 증명된 나쁜 시간대
  { const hc = $('#hourchip'); if (hc) { hc.textContent = hp ? hp.chip || hp.why : ''; hc.title = hp ? hp.why : ''; hc.classList.toggle('hide', !hp); } } // 칩은 짧게 (머리 줄이 늘지 않게 · 긴 문장은 아래 줄)
  if (!S.srvView()) $('#bar-msg').textContent = roW ? '🪟 다른 창이 매매 중 · 이 창은 보기만 (새 매수·주문·보유 저장 안 함 · 다른 창을 닫으면 이어받아요)'
    : !e.timer ? '근무 시작을 누르면 화면이 꺼지지 않고 직원들이 일합니다'
    : e.down ? downMsg(e.down) // 🚧 v170
    : e.busy ? '직원들이 분석 중입니다…'
    : ph.phase === 'off' ? '지금은 쉬는 시간입니다. 폰을 쓸 수 있으면 위에서 임시 근무를 시작하세요.'
    : S.badKeys().length ? `💾 저장 기록이 깨져 새로 안 삼 · 위 💾 상자에서 고쳐 주세요 (${S.badEffect()})`
    : st.kill ? '⏸ 새 매수 멈춤 중 · 보유 손절·정리는 계속 (아래 버튼으로 다시)'
    : hp ? `${hp.why} · 보유 감시·손절·매도는 계속`
    : st.credit ? '💳 API 충전금 부족 · 충전하면 자동으로 다시 시작 (30분마다 확인 · 지금 분석은 바로 시도)'
    : st.pending?.dip ? `${st.pending.dip.chase ? '🪝' : '🔬'} ${st.pending.name} ${(+st.pending.dip.px.toPrecision(6)).toLocaleString()}원 오면 매수 (결재 아님 · 5분 안 오면 취소)`
    : st.pending?.confirm ? `⏳ ${st.pending.name} 확인 매수 중 (결재 아님 · 자동으로 사거나 취소)`
    : st.pending && !(e.autoOn || e.scalpAuto) ? '대표님 결재를 기다리고 있습니다!'
    : st.pending ? `⚡ ${st.pending.name} 바로 사는 중…`
    : `${au ? '⚡ 오토 모드 · ' : cfg.style !== 'swing' ? '⚡ 스캘핑 · ' : ''}다음 분석까지 약 ${Math.max(0, Math.ceil((st.lastCycle + e.everyMin() * 60e3 - Date.now()) / 60e3))}분${st.waits?.length ? ` · 작전 ${st.waits.length}개 감시 중` : ''}`;
  renderApproval(st.pending, cfg);
  renderExtra(ph, cfg, st);
  renderTrade(e);
  if (office.setZenOff(zoUi())) renderJobs(); // 🧑‍⚖️ v191 다른 창에서 ⚙ 바꿔도 맞춤
  goneSync();
  renderCrew();
  try { floor?.render(); } catch { /* 🎨 v194 화면만 */ }
  try { cncard?.render(); } catch { /* 🤝 v197 'n분 전' */ }
  try { ebBox?.chip(); } catch { /* 🧯 v228.19 새 오류 칩 */ }
  try { dash?.tick(); } catch { /* 📱 v174 화면 보조 */ }
  { const el = $('#mfline'); if (el) { try { const t = mfLine(mfNow()); if (el.textContent !== t) el.textContent = t; el.hidden = !t; } catch { /* 🛎 v228.x 화면만 */ } } }
  owner?.tick(); // 🔌🔔 v170 불빛 · 대표님 할 일 · 관망 이유 · 💾 저장 보호 상자
  try { viewer?.paint(); } catch { /* ☁️ v228 화면만 */ }
}

// ── 직원 카드 (사무실 아래, 옆으로 넘김). 누르면 그 직원의 최근 판단
const CREW = ['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'TAPE', 'BULL', 'BEAR', 'ZEN', 'BLITZ', 'DESK', 'BGRD', 'AGGR', 'NEUT', 'CONS', 'WATCH', 'INSP', 'ACE', 'CHIEF']; // 🎯 v212 유진(전담 데스크)은 BLITZ 다음 // 🔍 다인(감사관) 다음 승우
// 🧑‍⚖️ v191 도현 빼기(⚙ zenOff 켬)면 사무실·직원 카드·직무표에서 도현을 뺌 (도현 말은 다인 말풍선으로 · 기록은 그대로)
function zoUi() { return true; } // 📝 v229 도현 빼기가 유일한 길 (⚙ 칸 없앰)
// 📝 v228.20 화면 직책: 다인 계획이 코드면 (⚙ dainAi 끔 · 기본) 그렇게 보여 줌 (AI 지시문 ROSTER 는 그대로)
const rosterUi = k => (k === 'INSP' && engine?.cfg?.inspectPanel === 'off' ? `계획만 (감사 꺼짐 · ${engine?.cfg?.dainAi === true ? 'AI 계획' : '코드 · 토론 손절·목표 반영'})` : k === 'INSP' && engine?.cfg?.dainAi !== true ? '감사관 · 매매 계획 (코드 · 토론 손절·목표 반영)' : ROSTER[k]); // 🔍 v228.103 ⚙ 다인 감사 끔(기본)이면 계획만
let goneC = { t: 0, v: [] };
function goneNow() { if (Date.now() - goneC.t > 5e3) goneC = { t: Date.now(), v: goneOf(viewOnNow() ? srvMerged() : engine.cfg) }; return goneC.v; } // 🧹 v228.284 (☁️ 서버 보기 폰은 서버 설정)
function goneSync() { if (office.setGone(goneNow()) && ['room', 'floor'].includes(office.r3?.skin)) { office.drop3d(); sync3d(); } } // 픽셀 화면은 켤 때 자리를 정하므로 다시 그림
const crewList = () => CREW.filter(k => !(zoUi() && (k === 'ZEN' || k === 'BLITZ')) && !goneNow().includes(k)); // 📝 v229 성안도 다인에 합침
const CREW_ST = { work: ['일하는 중', 'work'], talk: ['토론 중', 'talk'], walk: ['이동 중', 'walk'], idle: ['대기', 'idle'] };
let crewAt = 0, crewCost = {}, crewLv = {}, crewLvVer = -1, crewNg = {}; // 📏 v206 crewNg: 오늘 직원별 수치 근거 비율
// ⚡ v183 crewLvVer: 직급을 계산한 예측 기록 저장 횟수
// 🧑 v221 직원 카드 얼굴 = 지금 3D 사무실 캐릭터 (office3d person 을 머리·어깨만 찍은 사진 · 폰에 저장 · 모델이 바뀌면 다시 찍음)
//  ⚙ 3D 사무실 끔 · WebGL 없음 · 소프트웨어 렌더러(pt.o3d=force 아니면)면 예전 픽셀 얼굴
let faces = null, faceBusy = false, faceDead = false, faceGl = null, faceT = 0, faceTry = 0;
const o3dForce = () => { try { return localStorage.getItem('pt.o3d') === 'force'; } catch { return false; } };
const o3dOn = () => { if (SRV_HOST) return false; try { return S.settings().office3d !== false; } catch { return true; } };
// 🧪 v228.76 B1 픽셀 랩스 (사무실 바로 아래 카드): 3D 는 카드가 보일 때만 · 3D 사무실·lab3d 끄면 칩 목록 · ☁️ 서버 페이지면 숨김
const labOn = () => { if (!o3dOn() || pxOn()) return false; /* 🎨 픽셀 테마면 연구원도 사무실 안에 → 카드는 칩 목록 */ try { return S.settings().lab3d !== 'off'; } catch { return true; } };
let bmVC = { t: 0, v: null }; // 🏛 폰 혼자면 2초 기억 (3D 0.5초마다 · 머리 줄 10초마다 묻기 때문에 저장소를 매번 안 읽음)
function bmView() { const sv = !!S.srvView?.(), t = Date.now(); try { if (sv) return engine.st?.lbmView ?? null; if (t - bmVC.t < 2e3) return bmVC.v; bmVC = { t, v: bmIn(bmSum(engine.cfg, t)) }; return bmVC.v; } catch { return null; } } // 🏛 v228.103 회의실 (☁️ 폰은 서버 값)
function labDetail(id) { if (id === 'meet') { try { return bmHtml(bmView(), esc, Date.now()); } catch { return ''; } } const sv = !!S.srvView?.(), t = Date.now(); let d = null; try { d = sv ? engine.st?.ldView || null : ldOut(engine.cfg, { trades: J.trades(), now: t, cacheMs: 15e3 }); } catch { d = null; } return ldHtml(id, d, esc, t, { srv: sv, old: sv && !d && !!engine.st?.lbView }); } // 🧪 v228.83 말풍선 누르면 자세히 (폰 혼자면 15초 기억 · 큰 거래 기록도 5초마다 다시 안 셈) · 서버가 예전 버전이면 올려 달라고
// 📈 v228.167 주식팀 자리: 카드만 (거래·네트워크·AI·저장 없음 · 서버 페이지면 숨김)
// 🔑 v228 토스 키: 서버 상태의 참·거짓만 (서버 보기면 받은 상태 · 아니면 카드를 열 때 1분에 한 번 /srv/status) · 키 값은 폰에 없음
let stkToss = null, stkTossAt = 0;
function openStk(k) {
  const s = stkStaff(k), card = $('#sheet-card'); if (!s || !card) return;
  const tv = typeof srvView?.last?.toss === 'boolean' ? srvView.last.toss : stkToss;
  const show = v => {
    let mk = null; try { mk = stkMock ? stkMock.card(Date.now(), { viewer: stkViewer(), ...stkCardSrv() }) : null; } catch { mk = null; } // 📈 v228.172 모의 매매 줄 (☁️ 서버 모드 폰은 서버 장부 · 📈 v228.173 설정도 서버 것 · 🔴 v228.176 실전 상태도 서버 것)
    card.style.setProperty('--c', s.look.shirt); card.innerHTML = stkSheetHtml(k, Date.now(), esc, v, mk); $('#sheet-x').onclick = closeSheet;
    const again = () => show(v); // 📈 v228.173 v1.0 단추: 🚨 범위(스윙만·본진만·전부) · ▶ 다시 · 💵 입금 기록 · 🔒 수익 확정 실행
    for (const [id, sc, on] of [['stk-flat', 'all', true], ['stk-resume', 'all', false], ['stk-flat-core', 'core', true], ['stk-resume-core', 'core', false], ['stk-flat-swing', 'swing', true], ['stk-resume-swing', 'swing', false]]) { const b = $('#' + id); if (b) b.onclick = () => stkHalt(on, again, sc); }
    const db = $('#stk-dep'), lb = $('#stk-lock'); if (db) db.onclick = () => stkDep(again); if (lb) lb.onclick = () => stkLock(again);
    for (const [id, fn] of [['stk-toss-chk', stkTossChk], ['stk-live-on', stkLiveOnBtn], ['stk-live-off', stkLiveOffBtn], ['stk-live-adopt', stkLiveAdopt], ['stk-ai-resume', stkAiResume]]) { const b = $('#' + id); if (b) b.onclick = () => Promise.resolve(fn(again)).finally(() => { if (viewer?.on) for (const ms of [3e3, 8e3, 20e3]) setTimeout(() => { if (!$('#sheet').classList.contains('hide') && card.innerHTML.includes(s.name)) show(tv); }, ms); }); } // 🔴 v228.176 검토: 서버 모드 폰은 단추 뒤 서버 상태로 몇 번 다시 그림 // 🔑🧠 v228.174
  };
  show(tv); $('#sheet').classList.remove('hide'); beep(SFX.open, 0.03);
  if (viewer?.on) stkSrvPull().then(ch => { if (ch && !$('#sheet').classList.contains('hide') && card.innerHTML.includes(s.name)) show(tv); }, () => {}); // 🔴 v228.176 ⚙ 탭을 안 열어도 서버 설정
  if (!SRV_HOST && Date.now() - stkTossAt > 60e3 && srvUrl(engine.cfg, 'status')) { stkTossAt = Date.now(); srvToss(engine.cfg).then(v => { if (v === null) return; stkToss = v; if (v !== tv && !$('#sheet').classList.contains('hide') && card.innerHTML.includes(s.name)) show(v); }, () => {}); }
}
try { stkLogBind({ load: S.load, save: S.save }); } catch { /* 장부 연결만 (모의) */ }
// 📈 v228.172 주식 모의매매: 쓰는 기계는 하나 (코인 텔레그램과 같은 규칙 · 서버 모드면 서버 앱 · 아니면 폰 · 서버 보기 폰은 보기만)
let stkMock = null, stkTossC = { at: 0, v: null };
function stkViewer() { try { if (viewer?.on) return true; } catch { return false; } return !SRV_HOST && viewOn(engine.cfg); }
const stkWriter = () => { if (tgMuted() || stkViewer()) return false; try { if (S.roWatch() || engine.roOn) return false; } catch { return false; } return true; }; // 🐞 v228.172 검토 🪟 다른 창이 주인(보기만 창)이면 안 씀 (두 창이 같은 장부를 겹쳐 쓰지 않게)
async function stkTossKey() { // 🔑 서버 상태의 토스 키 참·거짓만 (값은 이 앱에 없음) · 10분 기억
  try { if (!SRV_HOST && typeof srvView?.last?.toss === 'boolean') return srvView.last.toss; } catch { /* 아래 */ }
  if (Date.now() - stkTossC.at < 10 * 60e3) return stkTossC.v;
  stkTossC = { at: Date.now(), v: null };
  try { stkTossC.v = await srvToss(engine.cfg); } catch { stkTossC.v = null; }
  return stkTossC.v;
}
try {
  stkMock = makeStockMock({ coinBlk: t => bcCoinLine(bcCoin(bcRows(), t)) /* 🚧 v228.223 */, io: { load: S.load, save: S.save }, cfg: () => engine.cfg || S.settings(), writer: stkWriter, base: () => relayBase(engine.cfg?.relayIP), relayKey: () => engine.cfg?.relayKey || '', tossKey: stkTossKey, tg: (t, key) => tgSend(t, key), tossRun: stkTossRun(), lateOk: () => !SRV_HOST && viewOn(engine.cfg) && stkTossC.at > 0 && stkTossC.v === null, onVisit: t => stkVisitPing(t), tgLate: (t, key) => { const m = tgMuted(); try { tgMute(false); return tgSend(t, key); } finally { tgMute(m); } } }); // 🔴 v228.177 폰 대체 요약은 이 폰 음소거와 따로 (서버가 꺼져 있을 때만 · 보낸 뒤 기록)
  setTimeout(() => { try { stkMock.start(); stkMock.step(); } catch { /* 📈 주식 모의는 코인 매매와 따로 */ } }, 8000);
} catch (e) { console.warn('📈 주식 모의', e); stkMock = null; }
// 📈 v228.182 작은 차트 창 주식: 일봉은 이 기계 주식 엔진 것 먼저 · 표시는 ☁️ 서버 상태 'sl' 의 mk (보기만 폰) · 아니면 이 기계 장부 (실전이면 실전 장부)
function stkChartIn() {
  const src = makeStkSource({ srv: () => S.load(MQ.key, null), note: () => { const v = String(viewer?.V?.M?.v || '').replace(/^pt-/, ''); return viewer?.on && v && v !== APP_V ? `서버 새 버전 기다리는 중 (지금 ${v})` : ''; }, local: s => stkMock?.barsOf?.(s) || null, base: () => relayBase(engine.cfg?.relayIP), key: () => engine.cfg?.relayKey || '' });
  const local = () => { const L = stkMock?.liveState?.(), live = engine.cfg?.stockLive === true && L?.live?.on; return (live ? L : stkMock?.state?.())?.trades || []; };
  return {
    bars: sym => src.get(sym), keep: () => { if (viewer?.on) S.load(MQ.key, null); }, // 🔄 v228.200 서버 값이 바뀌면 받게 (읽은 기록만 따라옴)
    marks: () => { try { const mk = engine.st?.slView?.mk; if (viewer?.on && Array.isArray(mk)) return mk; } catch { /* 아래 */ } try { return marksOf(local()); } catch { return []; } },
    need: () => { try { const st = stkMock?.state?.(); return v1Need(st?.v === 2 ? st : null, v1Cfg(engine.cfg || {})); } catch { return []; } },
  };
}
// 🔴 v228.176 서버 앱: 폰에 실전 상태 (stSlice 'sl') · 실전이 대표님 '실전 끄기' 말고 꺼지면 텔레그램 (30초마다)
// 📈 v228.184 유진 주식 두뇌 (서버 앱만 · 저장소 'pt-yjs' 따로 · 타이머 따로 · 무슨 오류든 이 칸 안에서 끝남 → 코인·미국 v1.0·국내 3칸 안 막음)
let yjsEng = null;
if (SRV_HOST) {
  try {
    const run = stkTossRun();
    if (run) { yjsEng = makeYjsData({ tossRun: run, cfg: () => engine.cfg || S.settings(), writer: stkWriter, kvOpen: yjsKvOpen, scan: makeYjsScan({ cfg: () => engine.cfg || S.settings() }), swing: makeYjsSwing({ cfg: () => engine.cfg || S.settings(), note: (t, k) => { try { tgSend(t, k); } catch { /* 알림만 */ } } }), paper: makeYjsPaper({ dayOn: () => false, cfg: () => engine.cfg || S.settings(), fx: () => { const L = stkMock?.liveState?.()?.live; return L?.fx > 0 ? { rate: +L.fx, at: +L.okAt || 0 } : null; }, note: (t, k) => { try { tgSend(t, k); } catch { /* 알림만 */ } } }) }); setTimeout(() => { try { yjsEng.start(); } catch { /* 주식 두뇌만 */ } }, 15000); }
  } catch (e) { console.warn('📈 유진 주식 두뇌', e); yjsEng = null; }
}
function yjsCardView() { try { return yjsEng?.view()?.swing || null; } catch { return null; } } // 📊 v228.209
function yjsHtml() { // 유진 카드 한 칸 (서버 앱: 이 엔진 · ☁️ 폰: 서버 상태 'sl' 의 yjs)
  try {
    if (yjsEng) return yjsCardHtml(yjsEng.view(), { esc, where: 'srv' });
    let v = null; try { if (viewer?.on) v = stkSvNow()?.yjs || null; } catch { v = null; }
    return yjsCardHtml(v, { esc, where: viewer?.on ? 'phone' : 'local' });
  } catch (e) { return `<p class="empty">📈 주식 두뇌 칸을 못 그렸어요: ${esc(String(e?.message || e).slice(0, 60))}</p>`; }
}
if (SRV_HOST && stkMock && yjsEng) { // 📈 폰 상태 'sl' 에 주식 두뇌 칸 (yjs · stocklivectl slIn 이 숫자·짧은 글만 남김)
  const lv0 = stkMock.liveView;
  stkMock.liveView = t => { const v = lv0(t); try { if (v && yjsEng) v.yjs = yjsEng.view(t); } catch { /* 주식 두뇌만 */ } return v; };
}
if (SRV_HOST && stkMock) { const lvS = stkMock.liveView, sc = ssMemo(S.load); stkMock.liveView = t => { const v = lvS(t); try { if (v) v.sc = sc(t); } catch { /* 성적표만 */ } return v; }; } // 📊 v228.209 주식 성적표
// 🐍 v228.189 파이썬봇 로봇청소기 (보여 주기만): 서버 앱이 상태 쪽지를 읽어 'sl' 의 bot 으로 · 폰은 받은 값
const krbot = SRV_HOST ? makeBotPoll() : null;
if (krbot && stkMock) { krbot.start(); const lv1 = stkMock.liveView; stkMock.liveView = t => { const v = lv1(t); if (v) v.bot = krbot.view(); return v; }; }
function botNow() { try { if (krbot) return krbot.view(); if (!viewer?.on) return null; const sv = engine.st?.slView; return sv ? sv.bot || { st: 'old' } : null; } catch { return null; } }
function openBot() { const card = $('#sheet-card'); if (!card) return; card.style.setProperty('--c', '#3aa58a'); card.innerHTML = botCardHtml(botNow(), { esc }); $('#sheet-x').onclick = closeSheet; $('#sheet').classList.remove('hide'); beep(SFX.open, 0.03); }
if (SRV_HOST && stkMock) {
  try { setLiveView(t => stkMock.liveView(t)); } catch { /* 보여 주기만 */ }
  const offTick = () => {
    try {
      const c = S.settings(), seen = S.load(OFF_KEYS.seen, null), r = offWatchStep({ cur: c?.stockLive === true, seen, ownAt: +S.load(OFF_KEYS.own, 0) || 0, now: Date.now() });
      if (r.seen.on || !!seen?.on !== r.seen.on) S.save(OFF_KEYS.seen, r.seen);
      if (r.msg) { tgSend(r.msg, `stkoffx:${Date.now()}`); console.warn(r.msg); }
    } catch { /* 알림만 */ }
  };
  setTimeout(offTick, 20e3); setInterval(offTick, 30e3);
  const mqTick = () => { mqPull(stkTossRun(), { load: S.load, save: S.save }).catch(() => {}); }; setTimeout(mqTick, 45e3); setInterval(mqTick, MQ.everyMs); // 📈 v228.199 환율·국내 3종 시세 (조회만 · 폰 시세 줄)
}
// 🔴 v228.176 ☁️ 서버 모드 폰: 앱을 열면·1분마다 서버 설정의 실전 칸 (⚙ 탭을 안 열어도 카드가 서버 값)
if (!SRV_HOST) setInterval(() => { try { if (viewer?.on && !stkSrv) stkSrvPull().catch(() => {}); } catch { /* 보기만 */ } }, 15e3); // 한 번 받으면 그 뒤로는 카드 열 때·단추 뒤만 (실전 상태는 스트림 'sl')
// 🚨 현금 · ▶ 다시 시작 (모의만): 설정 칸으로 (전부 = 레버리지만 · v228.174 VOO 금고는 그대로 stockMockHalt · 본진만 stockHaltCore · 스윙만 stockHaltSwing) · ☁️ 서버 모드 폰은 그 칸만 서버로
const STK_HALT_KEY = { all: 'stockMockHalt', core: 'stockHaltCore', swing: 'stockHaltSwing' };
async function stkPatch(patch, okMsg) { // 📈 v228.173 주식 설정 몇 칸만 (서버 모드 폰은 서버로 · 아니면 이 폰) → true 면 저장됨
  if (viewer?.on && viewer.link) {
    const r = await viewer.link.cmd('settings', { patch });
    srvToast(r?.ok ? okMsg : `✗ ${r?.msg || '서버가 못 받았어요'}`);
    if (r?.ok) {
      if (LIVE_SRV_KEYS.some(k => Object.prototype.hasOwnProperty.call(patch, k))) stkPend = { p: { ...patch }, at: Date.now() };
      if (srvCfg) srvCfg = { ...srvCfg, ...patch };
      if (stkSrv) stkSrv = { ...stkSrv, ...patch };
      try { const mp = Object.fromEntries(Object.entries(patch).filter(([k]) => !/Req$/.test(k))); if (Object.keys(mp).length) { S.saveSettings({ ...S.settings(), ...mp }); engine.cfg = { ...engine.cfg, ...mp }; } } catch { /* 🔴 v228.176 카드 단추 값은 이 폰 설정에도 (나중에 폰 혼자 돌 때 서버와 안 엇갈림 · 폰은 주문 길 없음) */ }
      stkSrvPull(true).catch(() => {});
    }
    return false;
  }
  if (!SRV_HOST && viewOn(engine.cfg)) { srvToast('☁️ 서버 보기 중이라 서버 모드에서만 보낼 수 있어요'); return false; }
  const c = S.settings(); Object.assign(c, patch); S.saveSettings(c); engine.cfg = { ...engine.cfg, ...patch };
  return true;
}
async function stkHalt(on, redraw = () => {}, scope = 'all') {
  const what = { all: '레버리지 전부 (SPXL·TQQQ·NVDL·TSLL)', core: '⚔ 본진 SPXL·TQQQ 만', swing: '🎯 스윙 NVDL·TSLL 만' }[scope] || '레버리지'; // 🚨 v228.174 VOO 금고는 어떤 길로도 안 팖
  const ask = on ? `🚨 ${what} 현금으로 바꾸고 멈출까요?\n레버리지만 현금으로 · VOO 금고는 그대로\n(${stkLiveOn() ? '실전: 다음 장 시작 뒤 시장가 매도' : '모의: 장 중이면 지금 값, 아니면 다음 개장 값'})` : `▶ ${what} 다시 시작할까요?`;
  if (!confirm(ask)) return;
  if (on && scope === 'all' && !confirm('한 번 더 확인: 레버리지만 현금으로 · VOO 금고는 그대로 (SPXL·TQQQ·NVDL·TSLL 전부 팔고 멈춤). 정말 할까요?')) return; // 두 번 확인
  try {
    const key = STK_HALT_KEY[scope] || 'stockMockHalt';
    if (await stkPatch({ [key]: on }, on ? `🚨 서버 모의: ${what} 현금으로 바꿔요` : `▶ 서버 모의: ${what} 다시 시작해요`)) { await stkMock?.kick(); redraw(); }
  } catch (e) { console.warn('📈 현금', e); }
}
async function stkDep(redraw = () => {}) { // 💵 입금 기록 (모의 · 달러 · 같은 id 는 한 번만 · 30/50/20 으로 나눔) · 🔑 v228.174 실전이면 '이번 달 적립' (stockLiveDeps · 현금 변화로 짐작 안 함)
  const LIVE = stkLiveOn(), KEY = LIVE ? 'stockLiveDeps' : 'stockDeps';
  const raw = prompt(LIVE ? '💵 이번 달 적립 $ (실전 · 토스에 달러로 들어온 돈만)\n배당·판 돈은 입금이 아니에요 · 원화면 토스 앱에서 환전 먼저\n금고 30% VOO · 본진 50% SPXL/TQQQ · 스윙 20% NVDL' : '💵 입금한 금액 (달러, 모의)\n금고 30% VOO · 본진 50% SPXL/TQQQ · 스윙 20% NVDL 로 나눠요', '1000');
  if (raw == null) return;
  const usd = Math.round(Number(String(raw).replace(/[$,\s]/g, '')) * 100) / 100;
  if (!(usd > 0 && usd <= 1e7)) { alert('금액이 이상해요 (0 보다 크고 천만 달러 이하)'); return; }
  try {
    // 🐞 v228.173 검토: 서버 모드 폰은 서버의 지금 입금 목록을 먼저 다시 읽음 (오래된·빈 목록으로 덮으면 서버가 아직 장부에 안 넣은 입금이 사라짐)
    if (viewer?.on && viewer.link) {
      let fresh = null; try { const r = await viewer.link.get('settings'); if (r.j?.ok && r.j.s && typeof r.j.s === 'object') fresh = r.j.s; } catch { fresh = null; }
      if (!fresh) { srvToast('✗ 서버 설정을 못 읽어 입금을 안 보냈어요 (다시 눌러 주세요)'); return; }
      srvCfg = fresh;
    }
    const mine = viewer?.on ? (srvCfg?.[KEY] || []) : (S.settings()[KEY] || []);
    const list = [...(Array.isArray(mine) ? mine : []).slice(-23), { id: `m${Date.now().toString(36)}`, usd, at: Date.now() }];
    if (await stkPatch(LIVE ? { stockLiveDeps: list } : { stockDeps: list }, `💵 서버 ${LIVE ? '실전' : '모의'}: $${usd} 입금 기록`)) { await stkMock?.kick(); redraw(); }
  } catch (e) { console.warn('📈 입금', e); }
}
async function stkLock(redraw = () => {}) { // 🔒 수익 확정 실행 (알림 + 버튼 방식 · 마지막 마감 계획 · 다음 개장 시가)
  if (!confirm('🔒 수익 확정을 할까요?\n레버리지를 70% 까지 팔아 그 돈으로 VOO 를 사요 (다음 개장 시가 · 모의)')) return;
  try { if (await stkPatch({ stockLockReq: `r${Date.now().toString(36)}` }, '🔒 서버 모의: 수익 확정 보냄')) { await stkMock?.kick(); redraw(); } } catch (e) { console.warn('📈 수익 확정', e); }
}
// 🔑 v228.174 토스 실전 단추 (카드) · 주문은 서버 앱만 (폰은 설정 칸만 바꿈 · 키·토큰 없음)
function stkCfgNow() { return viewer?.on && (srvCfg || stkSrv) ? srvCfg || stkSrv : engine.cfg || S.settings(); }
function stkLiveOn() { try { const sv = viewer?.on ? stkSvNow() : null; if (sv) return sv.on === true; return stkCfgNow()?.stockLive === true; } catch { return false; } } // 🔴 v228.176 서버 모드 폰은 서버 상태
// 🔴 v228.176 ☁️ 서버 모드 폰: 서버 설정 (⚙ 탭을 안 열어도 · 실전 칸만 새로 · 1분에 한 번 · 단추 뒤엔 바로) → 바뀌었으면 true
let stkSrv = null, stkSrvAt = 0, stkChkMine = null, stkPend = null;
// 🔴 v228.176 검토: 카드 단추 직후엔 서버 상태(스트림 'sl')가 아직 옛 값 → 방금 누른 실전 켜기·끄기·장부 맞추기를 잠깐 덮어 보임 (서버 값이 따라오면 바로 서버 값 · 보여 주기만)
function stkSvNow(t = Date.now()) {
  const sv = engine.st?.slView || null;
  if (!sv || !stkPend) return sv;
  return slPend(sv, stkPend, t) || ((stkPend = null), sv);
}
async function stkSrvPull(force = false) {
  if (!viewer?.on || !viewer.link) return false;
  if (!force && Date.now() - stkSrvAt < 60e3) return false;
  stkSrvAt = Date.now();
  let s = null; try { const r = await viewer.link.get('settings'); s = r?.j?.ok && r.j.s && typeof r.j.s === 'object' ? r.j.s : null; } catch { s = null; }
  if (!s) return false;
  const was = JSON.stringify(LIVE_SRV_KEYS.map(k => (stkSrv || {})[k]));
  stkSrv = s;
  if (srvCfg) for (const k of LIVE_SRV_KEYS) { if (Object.prototype.hasOwnProperty.call(s, k)) srvCfg[k] = s[k]; } // ⚙ 화면 값은 안 건드림 (실전 칸은 ⚙ 에 없음)
  return was !== JSON.stringify(LIVE_SRV_KEYS.map(k => s[k]));
}
function stkCardSrv() {
  if (!viewer?.on) return {};
  const sc = srvCfg || stkSrv, sv = stkSvNow();
  if (sv) return { srv: sv, chk: stkChkMine, ...(sc ? { cfg: v1Cfg(sc), raw: sc } : {}) };
  return sc ? { cfg: v1Cfg(sc), raw: sc, need: '☁️ 서버 앱이 실전 처리 (서버 앱이 새 버전이 되면 켜는 단계가 여기 보여요 · 이 폰은 보기만)' } : { need: '☁️ 서버 상태를 받는 중 (이 폰 설정 아님)' };
}
function stkTossRun() { // 서버 앱 크롬에만 runner 가 __ptToss 를 넣어 줌 (폰·다른 창엔 없음 → 실전 길 자체가 없음)
  if (!SRV_HOST) return null;
  return async (op, arg) => { const f = globalThis.__ptToss; if (typeof f !== 'function') return { ok: false, why: '서버 토스 길 없음 (서버 업데이트)' }; const r = await f(String(op), JSON.stringify(arg ?? null)); try { return typeof r === 'string' ? JSON.parse(r) : r; } catch { return { ok: false, why: '토스 답 모양 이상' }; } };
}
async function stkTossChk(redraw = () => {}) {
  let r = null;
  if (SRV_HOST) r = await stkMock?.checkNow?.();
  else r = await srvTossCheck(engine.cfg);
  if (!SRV_HOST) stkChkMine = r ? { ok: !!r.ok, why: String(r.why || '').slice(0, 120), acct: { mask: String(r.acct?.mask || '').slice(0, 24) }, at: Date.now() } : { ok: false, why: '서버 답 없음', acct: { mask: '' }, at: Date.now() }; // 🔴 v228.176 카드 '토스 확인' 줄에도 (서버 상태보다 새것이면)
  const hold = (r?.hold || []).map(h => `${h.sym} ${+(+h.qty).toFixed(4)}주`).join(' · ') || '보유 없음';
  const svNote = (() => { const sv = viewer?.on ? stkSvNow() : null; return sv?.on && !sv.isLive ? `\n\n⏳ 서버 실전 켜는 중: ${sv.need || sv.err || '확인 중'}` : sv?.isLive ? '\n\n🔴 서버 실전 매매 중' : ''; })(); // 🔴 v228.176
  alert((r?.ok ? `🔑 토스 확인 ✅\n계좌 ${r.acct?.mask || '—'}${r.acct?.n > 1 ? ` (계좌 ${r.acct.n}개 · 첫 종합매매 계좌)` : ''}\n달러 $${Math.round(+r.usd || 0).toLocaleString('en-US')} · 원화 ₩${Math.round(+r.krw || 0).toLocaleString('ko-KR')}\n5종목 보유: ${hold}` : `🔑 토스 확인 ✗\n${r?.why || '서버 답 없음'}\n(서버 sudo pt-keys 토스 칸 · 토스 앱 권한 '조회+주문' · 허용 IP)`) + svNote);
  redraw();
}
async function stkLiveOnBtn(redraw = () => {}) {
  if (!confirm('🔴 실전 켜기 (1/2)\n토스 실제 계좌로 v1.0 규칙 주문을 자동으로 내요 (승인 단계 없음 · 낮에 폰을 못 봐도 됨).\n주문은 서버 앱만 · 출금·이체 길 없음. 계속할까요?')) return;
  const c = stkCfgNow(), A = aiCfg(c);
  if (!confirm(`🔴 실전 켜기 (2/2) 마지막 확인\n${aiLimitLine(0, A)}\n${AI_HARD_LINE}\n🚨 전부 현금 = 레버리지만 · VOO 금고는 그대로\n켜면: 토스 확인 ✅ → '토스 잔고로 장부 맞추기' 뒤부터 주문`)) return;
  try { if (await stkPatch({ stockLive: true }, '🔴 서버: 실전 켜기 받음 (장부 맞추기 뒤 시작)')) { await stkMock?.kick(); } } catch (e) { console.warn('📈 실전 켜기', e); }
  redraw();
}
async function stkLiveOffBtn(redraw = () => {}) {
  if (!confirm('🟢 실전 끄기\n바로 모의로 돌아가고, 이 앱이 낸 열린 주문만 취소해요 (보유 주식은 그대로).')) return;
  try { if (await stkPatch({ stockLive: false }, '🟢 서버: 실전 끔 → 모의')) await stkMock?.kick(); } catch (e) { console.warn('📈 실전 끄기', e); }
  redraw();
}
async function stkLiveAdopt(redraw = () => {}) {
  if (!confirm('🧾 토스 잔고로 장부 맞추기\n토스의 VOO·SPXL·TQQQ·NVDL·TSLL 수량·평단을 그 종목 지갑 칸으로, 달러는 30/50/20 으로 나눠 실전 장부를 새로 만들어요.\n그날 판단으로 다시 계획해요. 할까요?')) return;
  try { if (await stkPatch({ stockLiveAdopt: `a${Date.now().toString(36)}` }, '🧾 서버: 장부 맞추기 받음')) await stkMock?.kick(); } catch (e) { console.warn('📈 장부 맞추기', e); }
  redraw();
}
async function stkAiResume(redraw = () => {}) {
  if (!confirm('▶ 🧠 아이 주문 다시 시작\n멈춘 까닭이 풀렸는지 다시 확인하고, 풀렸으면 주문을 이어가요.')) return;
  try { if (await stkPatch({ stockAiResume: `r${Date.now().toString(36)}` }, '▶ 서버: 아이 다시 시작 받음')) await stkMock?.kick(); } catch (e) { console.warn('📈 다시 시작', e); }
  redraw();
}
try { stkGuardBind({ load: S.load, save: S.save }, () => S.settings()); } catch { /* 📈 v228.170 보호 연결만 (모의 · 타이머는 아직 안 켬) */ }
let lab = null; try { lab = mountLab($('#labcard'), { srv: SRV_HOST, on: labOn, gl: () => glInfo(), force: o3dForce, isPaused: () => office.paused, detail: labDetail, meet: () => bmMeetNow(bmView(), Date.now()), meetHead: () => bmHeadText(bmView()), stock: { staff: STK_STAFF, open: openStk }, bot: { now: botNow, open: openBot } }); } catch (e) { console.warn('B1 픽셀 랩스 카드', e); } // 📈 v228.169 태민 · 아이는 연구소 안 구석 (카드만)
function facesOn() { // WebGL 확인은 처음 찍을 때 한 번만 (시작 때는 안 함)
  if (!o3dOn() || faceDead) return false;
  if (!faceGl) faceGl = glInfo();
  return wantFaces({ on: true, ok: faceGl.ok, soft: faceGl.soft, force: o3dForce() });
}
function faceOf(k, on = o3dOn()) { // 저장된 사진은 이 폰에서 찍힌 것 → WebGL 확인 없이 바로 씀 · on: 카드 그릴 때 한 번만 읽은 ⚙ 값
  if (!on || faceDead || flOn()) return '';
  if (!faces) faces = loadFaces(faceVer());
  return faces[k] || '';
}
function queueFaces(on = o3dOn()) {
  if (faceBusy || faceT || faceTry >= 3 || faceDead || !on || flOn()) return;
  if (!faces) faces = loadFaces(faceVer());
  if (!missingFaces(CREW, faces).length) return;
  const go = () => { faceT = 0; if (!o3dOn()) return; if (!facesOn()) { faceDead = true; return; } const need = missingFaces(CREW, faces); if (need.length) shootFaces(need); };
  faceT = 1; // 시작은 화면이 다 뜬 뒤 쉬는 틈에 (시작이 안 느려짐)
  setTimeout(() => (globalThis.requestIdleCallback ? requestIdleCallback(go, { timeout: 4000 }) : go()), 2500);
}
async function shootFaces(need) {
  if (faceBusy) return; faceBusy = true; faceTry++;
  const ver = faceVer(); let got = 0;
  try {
    const n = await faceShots(need, { force: o3dForce(), gl: faceGl, stop: () => document.hidden || !facesOn(), each: (k, u) => { faces[k] = u; got++; const b = $(`#crew .ac[data-k="${k}"]`); if (b) paintFace(b, u); } });
    if (n == null) faceDead = true; // 못 찍는 폰 → 픽셀 얼굴 그대로
  } catch (e) { faceDead = true; console.warn('직원 얼굴을 못 찍어서 픽셀 얼굴로 봅니다', e); }
  finally { faceBusy = false; if (got) saveFaces(ver, faces); }
}
function renderCrew() {
  const box = $('#crew'); if (!box) return;
  const list = crewList(), key = list.join(',');
  if (!box.children.length || box.dataset.list !== key) {
    box.dataset.list = key;
    box.innerHTML = list.map(k => `<button type="button" class="ac" data-k="${k}"><span class="hd"><canvas width="24" height="32"></canvas><img class="face" alt="" hidden><span><b>${esc(nameOf(k))}</b><small>${esc(roleOf(k))}</small></span></span><span class="st"></span><small class="what"></small><small class="cost"></small><small class="lvl"></small></button>`).join('');
    box.querySelectorAll('.ac').forEach(b => { avatar(b.querySelector('canvas'), b.dataset.k); if (flOn()) crewAv(b.querySelector('canvas'), b.dataset.k); b.onclick = () => openSheet(b.dataset.k); });
  }
  const o3 = o3dOn(); // 🧑 ⚙ 3D 켬/끔은 카드 그릴 때 한 번만 읽음
  queueFaces(o3); // 🧑 v221 3D 얼굴 (빠진 얼굴만 · 쉬는 틈에 · 한 프레임에 한 명 · 3번까지)
  if (Date.now() - crewAt > 5000) { // 비용·직급은 5초마다만 다시 읽음
    crewAt = Date.now();
    { const sc = srvCostView(); crewCost = sc?.ok ? { ...sc.today } : Object.fromEntries(J.costByAgent(engine.ph().kst.date)); } // 🧾 v228.26 서버 모드 폰: 서버 오늘 비용 (폰 aicost 는 늦음)
    try { crewNg = ngToday(); } catch { crewNg = {}; }
    { const v = S.keyVer('preds'); if (v !== crewLvVer || !crewLv) { crewLvVer = v; crewLv = J.levels(); } } // ⚡ v183 예측 기록이 바뀐 때만 다시 풂 (5초마다 5MB 파싱 안 함)
  }
  for (const b of box.children) {
    const k = b.dataset.k, s = office.status(k), p = office.people[k], [label, cls] = CREW_ST[s];
    paintFace(b, faceOf(k, o3)); // 🧑 v221 없으면 픽셀 얼굴
    const lt0 = k === 'DESK' ? deskLt() : k === 'WATCH' ? watchLt() : null, lt = k === 'WATCH' && (p?.busy || p?.atSell) ? null : lt0; // 🟢 v224 유진 · 📡 v226.30 지훈 작동 불빛 (진짜 엔진 상태 · 지훈이 일하는/매도 회의 중일 때만 카드는 그 말 그대로 · 🔧 고침 1: 말풍선만으로는 안 가림)
    { const [lb, cl] = lt?.k ? (DK_ST[lt.k] || [label, cls]) : [label, cls], st = b.querySelector('.st'); if (st.textContent !== lb) { st.textContent = lb; st.className = 'st s-' + cl; } } // 🔧 v224 검사: 유진은 불빛과 같은 말
    const what = lt?.t ? lt.t : s === 'work' ? (WORK[k] || '').replace(/^\S+\s/, '') : p?.away ? office.awayText(k) : s === 'walk' ? (p?.atMeet ? '회의실로 가는 중' : '자리로 돌아가는 중') : p?.atMeet ? '회의실' : '자리에서 대기';
    { const w = b.querySelector('.what'); if (w.textContent !== what) w.textContent = what; const wc = lt ? `what dk-${lt.k}` : 'what'; if (w.className !== wc) w.className = wc; }
    b.querySelector('.cost').textContent = k === 'DESK' ? '코드 · AI 0원 · 🎯 전담' : k === 'INSP' ? (engine.cfg?.dainAi === true ? `감사 코드 · 계획 AI 오늘 ${won(Math.round((crewCost.INSP || 0) + (crewCost.ZEN || 0)))}원` : `감사·계획 코드 · AI 0원${(crewCost.INSP || 0) + (crewCost.ZEN || 0) > 0 ? ` (오늘 ${won(Math.round((crewCost.INSP || 0) + (crewCost.ZEN || 0)))}원)` : ''}`) + (crewCost.INSP_REFL > 0 ? ` · 📝 교훈 ${won(Math.round(crewCost.INSP_REFL))}원` : '') + (crewCost.INSPH > 0 ? ` · 🧠 Haiku 계획 ${won(Math.round(crewCost.INSPH))}원` : '') : `오늘 AI ${won(Math.round(crewCost[k] || 0))}원${k === 'ACE' && crewCost.ACE_REV > 0 ? ` · 복기 ${won(Math.round(crewCost.ACE_REV))}원` : ''}${k === 'ACE' && crewCost.ACE_DV > 0 ? ` · 🗣 사는 쪽 ${won(Math.round(crewCost.ACE_DV))}원` : ''}${k === 'ACE' && engine.cfg?.aceHk !== 'off' ? (() => { try { const c = ahCard(engine.cfg, J.trades(), Date.now(), S.srvView() ? engine.st.ah : null); return c ? ` · ${c}` : ''; } catch { return ''; } })() : ''}${crewNg[k]?.n >= NG.minN ? ` · 📏 수치 ${crewNg[k].pct}%` : ''}`; // 🔍 다인은 코드 직원
    const lv = crewLv[k]; b.querySelector('.lvl').textContent = lv ? `${lv.title}${'★'.repeat(Math.max(0, lv.lv - 1))} · 적중 ${lv.hit ?? '—'}%` : '';
  }
}

// 임시 근무: 정해진 시간이 아니어도 폰이 있을 때 바로 일을 시킴
function renderExtra(ph, cfg, st) {
  const box = $('#extra');
  const key = ph.phase === 'off' ? 'off' : ph.extra ? 'on' + ph.end + '/' + st.positions.length : '';
  if (box.dataset.k === key) return;
  box.dataset.k = key;
  if (!key) { box.classList.add('hide'); box.innerHTML = ''; return; }
  box.classList.remove('hide');
  const sc = cfg.schedule;
  if (key === 'off') {
    const def = Math.min(23 * 60 + 50, Math.ceil((ph.kst.min + 120) / 10) * 10);
    box.innerHTML = `
      <h3>📱 지금 폰 쓸 수 있나요?</h3>
      <p>정해진 시간이 아니어도, 반납 시각만 정하면 직원들이 바로 일합니다.</p>
      <div class="exrow"><label for="ex-until" class="muted">반납 시각</label><input type="time" id="ex-until" value="${toHM(def)}"><button id="ex-go">임시 근무 시작</button></div>
      <p class="muted" id="ex-note"></p>`;
    const note = () => {
      const v = $('#ex-until').value; if (!v) return;
      const [h, m] = v.split(':').map(Number), end = h * 60 + m, now = ph.kst.min;
      const buyEnd = end - sc.noEntryMin;
      $('#ex-note').textContent = end <= now ? '반납 시각이 지금보다 늦어야 합니다.'
        : buyEnd <= now ? `반납까지 ${sc.noEntryMin}분이 안 남아서 새로 사지는 않고 지켜보기만 합니다.`
        : `새로 사는 건 ${toHM(buyEnd)}까지, ${toHM(end - sc.flattenMin)}부터 전부 팝니다.`;
    };
    $('#ex-until').oninput = note; note();
    $('#ex-go').onclick = async () => {
      if (viewer?.on) { $('#ex-note').textContent = VMSG.viewOnly; return; } // ☁️ v228
      if (!engine.timer && !(await startGate($('#ex-note')))) return; // ☁️ v226
      try { engine.startExtra($('#ex-until').value); } catch (err) { $('#ex-note').textContent = err.message; return; }
      if (!engine.timer) { engine.start(); keepAwake(); }
      box.dataset.k = '';
    };
  } else {
    box.innerHTML = `
      <h3>📱 임시 근무 중 · ${toHM(ph.end)} 반납</h3>
      <p class="muted">새로 사는 건 ${toHM(ph.end - sc.noEntryMin)}까지, ${toHM(ph.end - sc.flattenMin)}부터 전부 팝니다.</p>
      <div class="exrow"><button class="end" id="ex-end">지금 끝내기${st.positions.length ? ' (보유 코인 바로 정리)' : ''}</button></div>`;
    $('#ex-end').onclick = () => { engine.stopExtra(); box.dataset.k = ''; };
  }
}

function renderApproval(p, cfg) {
  const box = $('#approval');
  if (!p) { box.classList.add('hide'); box.innerHTML = ''; box.dataset.id = ''; return; }
  const left = Math.max(0, Math.ceil((p.expiresAt - Date.now()) / 1000));
  if (box.dataset.id === p.id) { box.querySelector('.left').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; return; }
  box.dataset.id = p.id; box.classList.remove('hide');
  if (!p.dip && !p.confirm) guideAway(); // 📱 결재가 뜨면 설치 안내 창을 닫아 결재가 보이게
  box.innerHTML = `
    <h3>${p.dip?.chase ? '🪝 추격 매수 대기 (결재 아님)' : p.dip ? '🔬 조금 아래에서 사기 대기 (결재 아님)' : p.confirm ? '⏳ 확인 매수 중 (결재 아님)' : `📝 ${cfg.mode === 'hand' ? '매수 추천' : '결재 요청'}`} · ${esc(p.name)} 매수</h3>${p.dip ? `<p class="muted">${p.dip.chase ? '이미 많이 오른 뒤라' : '손실 부검 규칙:'} ${(+p.dip.px.toPrecision(6)).toLocaleString()}원(−${p.dip.d}%)에 오면 자동으로 사고, 5분 안 오면 취소합니다.</p>` : ''}${p.confirm ? '<p class="muted">꼭대기 위험이 있어 1분봉을 확인하고 자동으로 사거나 취소합니다. 누를 필요 없어요.</p>' : ''}
    <p>${esc(koNames(p.thesis))}</p>
    <div class="nums">
      <div><span>금액</span>${won(p.krw)}원</div>
      <div><span>손절</span><b class="dn">-${p.stopPct}%</b></div>
      <div><span>목표</span><b class="up">+${p.targetPct}%</b></div>
    </div>
    ${Number.isFinite(p.cfd?.v) ? `<p class="cfd">🎚 확신도 <b class="${(p.cfd.g ?? p.cfd.v) >= p.cfd.thr ? 'up' : 'dn'}">${p.cfd.g ?? p.cfd.v}</b> <small>(문턱 ${p.cfd.thr}${(p.cfd.g ?? p.cfd.v) < p.cfd.thr ? ' 아래 · 자동이면 안 샀을 후보' : ''})</small>${p.cfd.why ? `<br><small>${esc(p.cfd.why)}</small>` : ''}${p.cfd.cal ? `<br><small class="muted">🎯 눈금 ${p.cfd.cal.on ? '사용 중' : '그림자'}: 맞춘 값 ${p.cfd.cal.v}${Number.isFinite(p.cfd.cal.ev) ? ` · 이 점수대 실제 ${p.cfd.cal.ev > 0 ? '+' : ''}${p.cfd.cal.ev}% · 이긴 비율 ${p.cfd.cal.w}%` : ''}</small>` : ''}${p.cfd.line ? `<br><small class="muted">${esc(p.cfd.line)}</small>` : ''}</p>` : ''}
    <p class="muted">손절 시 최대 손실 약 ${won(p.maxLossKRW)}원 · 승우 매수 확신 ${p.conf}% · ${cfg.mode === 'live' ? '<b class="up">실제 주문</b>' : cfg.mode === 'hand' ? '<b class="up">빗썸 앱에서 직접 주문</b>' : '가상 주문'}</p>
    <details><summary>토론 요약 · 무효화 조건 · 사전 부검</summary>
      <p><b class="up">강혁(강세)</b> ${esc(koNames(p.reasons.bull))}</p><p><b class="dn">동헌(약세)</b> ${esc(koNames(p.reasons.bear))}</p>
      <p><b>무효화</b> ${esc(p.invalidation)}</p><p><b>실패한다면</b> ${esc(p.premortem)}</p>
      <p><b>핵심 근거</b> ${esc((p.evidence || []).join(' / '))}</p>
    </details>
    <p class="muted">남은 시간 <b class="left"></b></p>
    ${cfg.mode === 'hand' ? `<div class="hand"><p>① 빗썸 앱 → ${esc(p.market.slice(4))} → <b>시장가 매수 ${won(p.krw)}원</b><br>② 체결되면 아래 칸을 확인하고 '샀어요'</p>
      <div class="two"><label>평균 매수가<input id="ap-px" type="number" inputmode="decimal" step="any" value="${p.price}"></label><label>산 금액 (원)<input id="ap-krw" type="number" inputmode="numeric" value="${p.krw}"></label></div></div>` : ''}
    <div class="btns"><button class="ok" id="ap-yes">${cfg.mode === 'hand' ? '샀어요' : p.confirm || p.dip ? '지금 바로 사기' : '승인'}</button><button class="no" id="ap-no">${cfg.mode === 'hand' ? '안 살래요' : p.confirm || p.dip ? '취소' : '반려'}</button></div>`;
  box.querySelector('.left').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('#ap-yes').onclick = () => {
    const fill = cfg.mode === 'hand' ? { price: +$('#ap-px').value, krw: +$('#ap-krw').value } : null;
    $('#ap-yes').disabled = true;
    engine.approve('승인', fill).catch(err => { $('#ap-yes').disabled = false; ui.say('GUARD', `승인 처리 실패: ${err.message}`); });
  };
  $('#ap-no').onclick = () => engine.reject();
}

// ⏳ v228.52 대기 매수: 폰 직접 매매는 엔진 결재(st.pending.dip·confirm) · 서버 모드는 서버가 보낸 st.wbView
let wbLast = null, wbMiss = null, wbH = null;
const curWb = () => { try { return engine.st.wbView || waitBuyOf(engine.st); } catch { return null; } };
const wpx = v => !Number.isFinite(+v) ? '—' : +v >= 100 ? price(+v) : (+(+v).toPrecision(5)).toLocaleString('ko-KR');
function fitVerdict() { for (const id of ['#v-entry', '#v-stop', '#v-target']) $(id).classList.toggle('long', $(id).textContent.length > 9); }
function renderVerdict() {
  const side = $('#v-side'), r = lastResult;
  const pos = engine.st.positions[0];
  const wb = curWb(), held = engine.st.positions.map(x => x.market), busyM = engine.st.pending?.market || engine.st.pdView?.market || null;
  ({ last: wbLast, miss: wbMiss } = wbTrack(wbLast, wb, { now: Date.now(), held, busyM, miss: wbMiss })); // ⏳ v228.52 끝난 대기 → '✗ 안 옴' 잠깐 · 보유 중에도 늘 봄 (산 대기를 '안 옴'으로 안 보이게)
  if (pos) {
    side.textContent = 'LONG'; side.className = 'side long'; $('#v-entry').closest('.vbox')?.classList.remove('wait'); { const lb = $('#v-entry').previousElementSibling; if (lb) lb.textContent = '진입'; }
    $('#v-entry').textContent = price(pos.entry); $('#v-stop').textContent = price(pos.stop); $('#v-target').textContent = price(pos.target);
    fitVerdict(); return;
  }
  const vc = waitCard({ wb, miss: wbMiss, waits: engine.st.waits, lr: r, pd: engine.st.pdView, now: Date.now(), fmt: wpx });
  $('#v-entry').closest('.vbox')?.classList.toggle('wait', !!vc?.wait);
  { const lb = $('#v-entry').previousElementSibling; if (lb) lb.textContent = vc?.label || '진입'; }
  if (vc && (vc.wait || !engine.st.pending)) { side.textContent = vc.side; side.className = 'side ' + vc.cls; $('#v-entry').textContent = vc.entry; $('#v-stop').textContent = vc.stop; $('#v-target').textContent = vc.target; fitVerdict(); return; }
  const p = engine.st.pending;
  if (p) { side.textContent = 'LONG?'; side.className = 'side long'; $('#v-entry').textContent = price(p.price); $('#v-stop').textContent = price(p.stop); $('#v-target').textContent = price(p.target); fitVerdict(); return; }
  side.textContent = r ? (r.decision === 'AVOID' ? 'AVOID' : r.decision === 'BUY' ? 'BUY' : '관망') : '대기';
  side.className = 'side ' + (r ? (r.decision === 'AVOID' ? 'avoid' : 'hold') : '');
  $('#v-entry').textContent = '—'; $('#v-stop').textContent = '—'; $('#v-target').textContent = '—';
  fitVerdict();
}

const soldDraft = {};
const selling = new Set(); // 🔧 v226.15 '지금 매도'를 누른 보유 (끝나거나 실패할 때까지 버튼 '매도 중…')
// 💰 자산 칸: 실전은 빗썸 실제 계좌(원화 + 가진 코인 전부를 지금 가격으로, 1분마다), 못 읽으면 앱 몫(맡긴 돈 + 누적 손익 + 평가 손익)
function assetCells(e) {
  if (e.cfg.mode === 'dry') return [['자산(가상)', `<b>${won(e.equity())}</b>`], ['가상 현금', `<b>${won(e.st.cash ?? e.cfg.capitalKRW)}</b>`]];
  const a = e.acctFresh?.();
  if (a) return [[`빗썸 자산${a.est ? '*' : ''}`, `<b>${won(a.total)}</b>`], ['원화', `<b>${won(a.krw)}</b>`]];
  return [['자산(추정)', `<b>${won(e.appEquity())}</b>`], ['원화', `<b>${e.cfg.mode === 'live' ? '확인 중' : '—'}</b>`]];
}
// 📈 누적 칸 (날짜가 바뀌어도 안 돌아감): 이 모드로 지금까지 앱이 낸 손익 · 거래 수 · 승률 · 시작일
function cumCells(e) {
  const c = e.cumOf();
  const since = c.since ? new Date(Date.parse(c.since) + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/') : '—';
  return [['누적 손익', `<b class="${signCls(c.pnl)}">${won(c.pnl)}</b>`], ['누적 거래', `<b>${c.n}건${c.n ? ` · 승률 ${Math.round(c.win / c.n * 100)}%` : ''}</b>`], ['누적 시작', `<b>${since}</b>`]];
}
// 📱 좁은 아이폰: 띄어쓰기 없는 긴 숫자(빗썸 자산 1억↑ 등)는 칸 너비에 맞춰 글자를 줄임 (칸 밖으로 안 나가게)
const fitB = v => { const t = v.replace(/<[^>]*>/g, ''); return t.length >= 9 && !/\s/.test(t) ? v.replace('<b', `<b style="font-size:min(16px,calc(100cqi / ${(t.length * 0.6).toFixed(1)}))"`) : v; };
function renderTrade(e) {
  renderVerdict();
  try { const dn = $('#dn-chip'); if (dn) { const t = dnChip(e.cfg).text; if (dn.textContent !== t) dn.textContent = t; } } catch { /* 📋 v183 칩만 */ }
  const st = e.st, ur = e.unrealized();
  $('#today').innerHTML = [
    ['실현 손익', `<b class="${signCls(st.day.realized)}">${won(st.day.realized)}</b>`], ['평가 손익', `<b class="${signCls(ur)}">${won(ur)}</b>`], ['오늘 매수', `<b>${st.day.trades} / ${e.cfg.maxTradesPerDay}</b>`],
    ...assetCells(e), ['AI 비용', `<b>${won(st.day.aiKRW)}</b>${(t => t ? `<small class="muted"> ${t}</small>` : '')(aiTrueNote(st.day))}`], // 💸 v228.41
    ...cumCells(e),
  ].map(([k, v]) => `<div><span>${k}</span>${fitB(v)}</div>`).join('');
  const typing = document.activeElement?.matches?.('#positions input'); // 판 가격 입력 중이면 다시 그리지 않음
  // 🔧 v226.15 보유 칸: 줄 모양(코인·버튼·매도 중·빨간 줄)이 같으면 % 글자만 고침 (예전엔 1초마다 버튼까지 새로 그려 누른 게 자주 무시됨)
  const rows = st.positions.map(p => {
    const px = e.prices[p.market] || p.entry, pct = (px / p.entry - 1) * 100;
    const age = Math.floor((Date.now() - p.openedAt) / 60e3);
    const sc = p.scalp ? ` <span class="muted">${p.exitStyle ? `${p.exitStyle === 'ride' ? '📐' : '⭐'}${STYLE_KO[p.exitStyle]} ` : ''}${p.split ? '✂ ' : ''}⚡ ${p.checked ? `점검 통과 · ${(p.maxMin || 60) - age}분 안에 정리` : `${Math.max(0, 20 - age)}분 뒤 점검`}</span>` : '';
    const two = p.mode !== 'hand' && st.positions.some(q => q !== p && q.market === p.market && q.mode === p.mode); // 🤝 v228.32 같은 코인 코드 몫 · 회의 몫
    const info = `<b>${esc(p.name)}</b>${sidHtml(tTag(p.no), esc)} <span class="muted">${ML(p.mode)}${two ? ` · 🤝 ${lotLabel(p)}` : ''}</span>${sc}<br><span class="${signCls(pct)}">${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%</span> · 진입 ${price(p.entry)} · 손절 ${price(p.stop)} · 목표 ${price(p.target)}${[p.via === 'desk' ? ysNote(p) : '', daNote(p) /* ➕ v228.62 */, mfeLine(p), p.via === 'desk' ? dlLine(p) : '', tlLine(p) /* 🎯 v228.69 */].filter(Boolean).map(t => `<br><small class="muted">${esc(t)}</small>`).join('')}`; // 🛑 v228.47 학습 손절 · 📏 v228.45 학습 목표
    const id = esc(p.id);
    if (p.mode !== 'hand') { const sl = selling.has(p.id), fl = p.exitFail?.alarmAt ? `<p class="sellnow">${esc(e.exitFailLine(p))}</p>` : ''; return { id, rid: p.id, k: `s|${p.id}|${sl}|${!!fl}|${two}`, info: info + fl, html: `<div class="row"><div data-pi="${id}">${info}${fl}</div><button data-sell="${id}"${sl ? ' disabled' : ''}${two ? ' title="같은 코인 코드 몫·회의 몫을 같이 팝니다"' : ''}>${sl ? '매도 중…' : two ? '지금 매도 (두 몫)' : '지금 매도'}</button></div>` }; } // 🚨 손절류 매도가 안 됨: 빨간 줄
    const ask = p.sellAsk ? `<p class="sellnow">🚨 지금 빗썸 앱에서 전량 파세요 (${esc(EXIT_LABEL[p.sellAsk.why] || p.sellAsk.why)})</p>` : '';
    return { id, rid: p.id, k: `h|${p.id}|${!!ask}`, info: info + ask, html: `<div class="row hand"><div data-pi="${id}">${info}${ask}</div><div class="sold"><input data-soldpx="${id}" type="number" inputmode="decimal" step="any" placeholder="판 가격" aria-label="판 가격"><button data-sold="${id}">팔았어요</button></div></div>` };
  });
  const posEl = $('#positions'), pk = rows.map(x => x.k).join('\n');
  if (posEl.__k === pk && rows.length) { for (const x of rows) { const d = posEl.querySelector(`[data-pi="${CSS.escape(x.rid)}"]`); if (d && d.__h !== x.info) { d.innerHTML = x.info; d.__h = x.info; } } }
  else if (!typing) { posEl.innerHTML = rows.map(x => x.html).join('') || '<p class="empty">보유 코인 없음</p>'; posEl.__k = pk; }
  if (!typing) posEl.querySelectorAll('[data-soldpx]').forEach(i => { const p = st.positions.find(x => x.id === i.dataset.soldpx); if (!p) return; i.value = soldDraft[p.id] ?? (e.prices[p.market] || p.entry); i.oninput ||= () => { soldDraft[p.id] = i.value; }; }); // 판 가격 칸: 매초 지금 가격 (줄을 다시 안 그려도)
  posEl.onclick ||= ev => { // 한 번만 (줄을 새로 그려도 그대로)
    const b = ev.target?.closest?.('button[data-sell],button[data-sold]'); if (!b || b.disabled) return;
    if (b.dataset.sell) {
      const id = b.dataset.sell; if (selling.has(id)) return;
      selling.add(id); b.disabled = true; b.textContent = '매도 중…';
      Promise.resolve().then(() => engine.sellNow(id)).catch(err => ui.say('GUARD', `지금 매도 실패: ${err?.message || err} · 다시 누르거나 빗썸 앱에서 직접 파세요`)).finally(() => { selling.delete(id); posEl.__k = null; try { render(); } catch { /* 다음 초에 */ } }); // 🔧 v226.15 실패하면 말함 (예전엔 조용히 실패)
      return;
    }
    const px = +document.querySelector(`[data-soldpx="${CSS.escape(b.dataset.sold)}"]`)?.value;
    b.disabled = true; delete soldDraft[b.dataset.sold];
    engine.confirmSold(b.dataset.sold, px).catch(err => { b.disabled = false; ui.say('GUARD', err.message); });
  };
  const r = lastResult;
  const ws = liveWaits(st.waits, { held: (st.positions || []).filter(p => !isCodeLot(p)) }); // 🤝 v228.126 코드 몫만 있는 코인의 대기는 살아 있음 (회의 몫으로 삼) // ⏳ v228.22 대표님 '버그': 끝난 대기(시각 지남 · 이미 산 코인)는 카드에서도 뺌 (차트와 같은 셈 · 서버 st 가 묵어도 폰 시각으로)
  const waitWhen = w => waitWhenKo(w, Date.now());
  let dx = null; try { dx = dwNow(); } catch { dx = null; } const dwPh = dx?.ph || 'live'; // ⏳⏳ v228.137
  const awH = awHtml(awNow(), Date.now(), esc); // ⏳ v228.127 👔 승우 조건 주문 (보기만)
  $('#waits').innerHTML = ws.length || awH ? ws.map(w => `<div class="row"><span>${w.kind === 'breakout' ? '⚡ 돌파' : w.scalp ? '⚡ 눌림' : '⏳'} ${esc(w.name)}${dwTag(w, dwPh) ? ` <b class="dwx">${esc(dwTag(w, dwPh).trim())}</b>` : ''}${wrTag(w) ? ` <small class="wrj">${esc(wrTag(w))}</small>` : ''} <span class="muted">${esc(nameOf(dw(w.by)))} 판단 · ${waitWhen(w)}</span></span><b>${w.entry.toLocaleString()}원 <small class="muted">(${w.kind === 'breakout' ? '+' + w.upPct : '-' + w.dropPct}%)</small></b></div>`).join('') + awH : '<p class="empty">기다리는 코인 없음. "좋은데 지금은 비싸다"는 판정이 나오면 여기서 더 낮은 가격을 기다립니다.</p>';
  if (dx && (dx.ph === 'rest' || dx.n > 0 || ws.some(w => w.dwx))) $('#waits').insertAdjacentHTML('beforeend', `<p class="note dwx">${esc(dwLine(dx))}</p>`); // ⏳⏳ v228.137
  // 📏 줄을 누르면 점수 계산 펼침 (표시만) · 코드 점검만 한 회의는 '코드 점수만 · 분위기 판정 전'
  $('#board').innerHTML = r && r.board ? `<p class="note">${new Date(r.at).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} · ${esc(boardHead(r))}${r.board.length ? ' · <small class="muted">줄을 누르면 점수 계산</small>' : ''}</p>` + boardRows(r.board).map(b => b.hd ? `<p class="note boardout">${esc(b.hd)}</p>` : `<div class="row calcrow" data-calc="${esc(b.market)}" role="button" tabindex="0" aria-expanded="${calcOpen.has(b.market)}"><span>${calcOpen.has(b.market) ? '▾' : '▸'} ${esc(b.name)} <span class="muted">${esc(b.market)}</span>${r.notes?.[b.market] ? `<br><small class="muted">${esc(r.notes[b.market])}</small>` : ''}${aiSplit(b) ? `<br><small class="muted">${esc(aiSplit(b))}</small>` : ''}</span><b class="${signCls(b.total)}">${b.total > 0 ? '+' : ''}${b.total}점</b></div>${calcOpen.has(b.market) ? `<div class="calc note">${[...calcLines(r, b.market).map(esc), ...kpCalc(r, b.market).map(esc), ...evCalc(r, b.market).map(esc), ...cnbCalc(r, b.market).map(esc)].join('<br>')}</div>` : ''}`).join('') : '<p class="empty">아직 분석 전</p>';
  const ts = J.trades().slice(-10).reverse();
  $('#recent').innerHTML = ts.map(t => `<div class="row"><span>${esc(t.name)}${sidHtml(tTag(t.no), esc)} · ${esc(EXIT_LABEL[t.why] || t.why)} <span class="muted">${ML(t.mode)} ${t.holdMin}분</span></span><b class="${signCls(t.pnl)}">${t.pct > 0 ? '+' : ''}${t.pct}% (${won(t.pnl)})</b></div>`).join('') || '<p class="empty">아직 거래 없음</p>';
}

// 오늘 결산 카드
function openRecap(date = engine.ph().kst.date) {
  const r = J.dayRecap(date, engine.cfg.mode), lv = J.levels();
  const mvp = r.mvp ? `${nameOf(r.mvp.a)} (${lv[r.mvp.a]?.title || ''}) · 오늘 적중 ${r.mvp.hit}% (${r.mvp.n}건)` : '아직 채점된 예측이 부족해요';
  showCard(`<div class="recap"><header><b>📋 ${esc(date)} 결산</b><span>${ML(engine.cfg.mode)}</span><button data-x aria-label="닫기">✕</button></header>
    <p class="big ${signCls(r.pnl)}">${r.pnl > 0 ? '+' : ''}${won(r.pnl)}원</p>
    <div class="grid3"><div><span>거래</span><b>${r.n}회</b></div><div><span>이긴 거래</span><b>${r.wins}회</b></div><div><span>AI 비용</span><b>${won(engine.st.day.date === date ? engine.st.day.aiKRW : J.dayCost(date))}원</b></div></div>
    <div class="mvp">🏆 오늘의 MVP: ${esc(mvp)}</div>
    ${S.load('bkDay', '') !== date && (autoBak?.status().day || '') !== date ? `<p class="note">💾 오늘 기록을 아직 백업 안 했어요 (키·비밀번호는 안 들어감). <button type="button" class="mini" id="bk-today">지금 백업</button> <span id="bk-day"></span></p>` : ''}
    ${r.best ? `<p>최고 거래: ${esc(r.best.name)} ${r.best.pct > 0 ? '+' : ''}${r.best.pct}% (${EXIT_LABEL[r.best.why] || ''})</p>` : ''}
    <ul>${r.trades.map(t => `<li>${esc(t.name)}${sidHtml(tTag(t.no), esc)} · ${esc(EXIT_LABEL[t.why] || t.why)}<small>${t.pct > 0 ? '+' : ''}${t.pct}% · ${won(t.pnl)}원 · ${t.holdMin}분</small></li>`).join('') || '<li>오늘 거래 없음<small>관망도 실력입니다</small></li>'}</ul></div>`);
  const bt = $('#bk-today'); if (bt) bt.onclick = () => saveBackup();
}
// 회의 다시 보기: 지난 회의를 말풍선으로 재생
let replayT = null;
// 🔧 v226.15 다시 보기와 🗣 단체 복기 장면이 겹치지 않게: 다시 보기를 틀면 복기 장면을 멈추고, 복기 장면은 다시 보기가 끝난 뒤에
function stopReplay() { if (replayT) { clearInterval(replayT); replayT = null; if (!engine.busy) ui.stage('', -1); } } // 🔄 v228.20 진짜 회의 중이면 회의 표시를 끄지 않음
function replay(m) {
  clearInterval(replayT); replayT = null; showTab('office');
  try { grPlayer?.stop(); } catch { /* 복기 장면 없음 */ }
  if (engine.busy) { office.say(dw('ZEN'), '지금은 회의 중이라 다시 보기는 회의가 끝난 뒤에 할게요.'); return; }
  office.clearBubbles();
  let i = 0;
  const next = () => {
    if (i >= m.lines.length || engine.busy) { clearInterval(replayT); replayT = null; if (!engine.busy) ui.stage('', -1); return; } // 🔄 v228.20 진짜 회의가 시작됐으면 그 회의(합의 카드 '회의 중')를 끝내지 않음 · 단계 글은 엔진이 곧 덮음
    const l = m.lines[i++];
    office.say(dw(l.who), koNames(l.text)); talkSfx(dw(l.who));
    $('#stage-name').textContent = `▶ 회의 다시 보기${m.no ? ' ' + mTag(m.no) : ''} ${i}/${m.lines.length}`;
    $('#stage-fill').style.width = `${Math.round(i / m.lines.length * 100)}%`;
  };
  next(); replayT = setInterval(next, 3200);
}
// 🔎 비슷한 장면 예측 vs 60분 뒤 실제 (같은 손절·목표·20분 점검 규칙, 비용 뺀 값)
function anCardHtml(a) {
  if (!a?.n) return '<p class="note">🔎 비슷한 장면 예측: 아직 채점 전이에요 (예측하고 65분쯤 뒤부터 쌓임).</p>';
  const p = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  return `<table class="sb"><tr><th>🔎 장면 예측 승률</th><th>건수</th><th>예측</th><th>실제</th><th>실제 평균</th></tr>${a.bands.map(b => `<tr><td>${b.band}</td><td>${b.n}</td><td>${b.pred ?? '—'}%</td><td>${b.real ?? '—'}%</td><td class="${signCls(b.avg)}">${p(b.avg)}</td></tr>`).join('')}</table>
<p class="note">🔎 예측 평균이 실제보다 ${a.evBias > 0 ? '낮게' : '높게'} 나와요 (평균 ${p(a.evBias)}p 차이, ${a.n}건). 지금 예측에 ${Math.round(a.w * 100)}% 반영해서 당겨요. 높은 구간의 실제 평균이 낮은 구간보다 꾸준히 높아야 시완 장면 찾기가 쓸모 있어요.</p>`;
}
// 📐 점수대별 "규칙대로 팔았으면" (손절·20분 점검·60분 정리·비용) + 점수 공식 학습 상태
// 📐 모든 매수 매도 방식 · 🏃 목표가에서 더 들고 가기: 지금 고른 방식 · 방식별 켜짐/꺼짐 이유 (카드)
function exitPickView() {
  const c = engine.cfg, ro = XB.rideOff(), r = XB.exitPick(undefined, { noTrail: c.sellFix !== false && keptTooLong(J.sellMeetStats()), was: S.load('exitPick', null)?.pick || null, off: { ride: !!ro } });
  const why = k => {
    const s = r.st[k];
    if (c.exitPick === false) return '꺼짐 (⚙)';
    if (r.pick === k) return r.held ? '켜짐 (유지: 아직 +)' : '켜짐';
    if (s.block === 'kept') return "꺼짐 ('더 들고 가기' 채점 나쁨)";
    if (s.block === 'off') return `꺼짐 (실제 거래 나빠 ${XB.RIDE.offDays}일 쉼)`;
    if (s.m < XB.PICK.minM) return `꺼짐 (기록 ${XB.PICK.blockH}시간 묶음 ${s.m}/${XB.PICK.minM}개)`;
    if (!(s.mean >= XB.STYLE.margin)) return '꺼짐 (이득 부족)';
    if (!(s.t >= XB.PICK.t)) return `꺼짐 (t < ${XB.PICK.t})`;
    if (!(s.h1 > 0 && s.h2 > 0)) return '꺼짐 (앞·뒤 절반 중 하나 −)';
    return `꺼짐 ('${STYLE_KO[r.pick]}'이 더 나음)`;
  };
  return { r, why };
}
const sgn = v => v == null ? '—' : (v > 0 ? '+' : '') + v;
function rideLine() {
  const rw = XB.rideWhy(); if (!rw.n) return '';
  const { r, why } = exitPickView();
  return `<br>🏃 목표가에서 더 들고 갔으면: 목표가 ${rw.n}건 평균 ${sgn(rw.ride)}%${rw.up != null ? `~${sgn(rw.up)}%` : ''} (지금 ${sgn(rw.rule)}%) · t ${r.st.ride.t ?? '—'} · ${esc(why('ride'))}<br><small class="muted">5분봉 안 순서를 몰라 범위로 셈 · 고르기는 낮은 쪽으로</small>`;
}
function exitPickLine() {
  const { r, why } = exitPickView();
  if (!r.n && !r.nRide) return '📐 모든 매수 매도 방식: 아직 계산 전 (기준 넘은 후보 95분 뒤부터)';
  const best = XB.PICK.keys.reduce((a, k) => (r.st[k].t ?? -99) > (r.st[a].t ?? -99) ? k : a);
  return `📐 모든 매수 매도 방식 (기본보다, ${XB.PICK.blockH}시간 묶음): ${XB.PICK.keys.map(k => `${STYLE_KO[k]}${k === 'ride' ? '(목표가 닿은 것)' : ''} ${sgn(r.st[k].mean)}%p·t ${r.st[k].t ?? '—'}·${r.st[k].m}묶음`).join(' · ')} → ${r.pick === 'base' ? '기본' : `<b>${STYLE_KO[r.pick]}</b>`} · ${esc(why(r.pick === 'base' ? best : r.pick))}`;
}
function xrHtml() {
  const x = XB.xrBands(), L = XB.learnWeights(null, Date.now(), null, null, undefined, XB.learnY(engine.cfg)), p = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  if (!x.n) return '<p class="note">📐 규칙대로 팔았으면: 아직 채점 전이에요 (새 회의부터 65분 뒤 쌓임).</p>';
  const c = (k, nm) => `<div><span>${nm}</span><b class="${signCls(x[k].avg)}">${p(x[k].avg)}</b><span>${x[k].n}건 · 이김 ${x[k].win ?? '—'}%</span></div>`;
  const lw = L.learned ? Object.entries(L.learned).map(([k, w]) => XB.FX_KO[k] ? `🏃${XB.FX_KO[k]} ${w > 0 ? '+' : ''}${w}` : `${k === 'Q' ? '차트점수' : k === 'KNN' ? '시완장면' : k === 'SETUP' ? '📐차트자리' : nameOf(k)} ×${w}`).join(' · ') : '';
  const xw = XB.xrWhy();
  const diag = xw.n ? `<h3>🔍 출구 규칙 진단 (어디서 팔렸나)</h3><table class="sb"><tr><th>판 곳</th><th>건수</th><th>규칙대로</th><th>그냥 1시간</th></tr>${xw.rows.map(r => `<tr><td>${esc(XB.XW_KO[r.k])}${r.min ? ` <small class="muted">평균 ${r.min}분</small>` : ''}</td><td>${r.n}</td><td class="${signCls(r.rule)}">${p(r.rule)}</td><td class="${signCls(r.hold)}">${p(r.hold)}</td></tr>`).join('')}</table>
<p class="note">전체 ${xw.n}건: 규칙대로 ${p(xw.rule)} vs 그냥 1시간 들고 있기 ${p(xw.hold)} (둘 다 비용 뺌)${xw.cut != null ? ` · 일찍 판 ${xw.earlyN}건 중 들고 있었으면 나았던 비율 ${xw.cut}%` : ''}${xw.x0 != null ? `<br><small class="muted">점검: 회의 뒤 첫 5분봉 시가가 회의 가격보다 평균 ${p(xw.x0)} (크게 −면 채점 가격이 어긋난 것)</small>` : ''}<br>${{ few: `20건부터 판단해요 (지금 ${xw.n}건).`, rules: '⚠ 그냥 들고 있는 게 0.15%p 넘게 나아요. 손절이 너무 좁거나 20분 점검이 너무 빡빡해 오를 코인을 털어내고 있을 수 있어요.', ok: '✓ 규칙이 그냥 들고 있기보다 나쁘지 않아요.' }[xw.verdict]}${rideLine()}</p>` : '<p class="note">🔍 출구 규칙 진단: 새 회의부터 65분 뒤 쌓여요.</p>';
  return `<h3>📐 우리 규칙대로 팔았으면 (비용 뺌)</h3><div class="grid3">${c('weak', '기준 미달')}${c('pass', '기준~+1.5')}${c('strong', '+1.5 이상 ⭐')}</div>${diag}
<p class="note">같은 회의 후보끼리 비교한 점수↔수익 상관 ${x.rIn ?? '—'} (시장 전체 흐름 뺌 · ${x.pairs}건)<br>${(() => { const se = XB.strongExit(undefined, { noTrail: engine.cfg.sellFix !== false && keptTooLong(J.sellMeetStats()) }); return se.n ? `⭐ 고득점 매도 방식 (${se.n}건 계산): ${Object.entries(se.avg).map(([k, v]) => `${STYLE_KO[k]} ${p(v)}`).join(' · ')} → ${engine.cfg.strongExit === false ? '⚙에서 꺼짐' : se.ready ? `<b>${STYLE_KO[se.pick]}</b> 사용` : `${se.n}/${XB.STYLE.minN}건 모이면 자동 선택 (그 전엔 기본)`}` : `⭐ 고득점 매도 방식: 아직 계산 전 (고득점 후보 95분 뒤부터)`; })()}<br>${exitPickLine()}<br>📐 점수 공식 학습: ${esc(engine.cfg.scoreLearn === false ? '⚙에서 꺼짐' : L.why)}${L.rLive != null ? `<br><small class="muted">🔁 실제로 돌던 점수 상관 ${L.rLive} (같은 최근 ${L.te}건 · 그때 쓰던 공식 그대로, 판단엔 안 씀) · 기본 공식 = 직원 성적표 무게 + 🎓 관문 · 차트 ×0.5</small>` : ''}${lw ?`<br><small class="muted">학습 가중치: ${esc(lw)}</small>` : ''}<br>${calibLine(L)}<br>${aceLine()}<br>${agreeLine()}</p>`;
}
// 📏 직원별 점수 환산표: 같은 회의 후보끼리 점수 칸(-2~+2)별 실제 결과로 환산 · 시험 통과하면 회의에 씀 (📐 학습 공식도 환산 점수로 배움)
function calibLine(L) {
  const C = XB.calibWeights(), sg = v => (v > 0 ? '+' : '') + v;
  if (C.n < XB.CALIB.minN) return `📏 점수 환산표: ${esc(C.why)} (같은 회의 후보 비교가 쌓이면 시험)`;
  const use = C.apply, st = C.why + (use && L.calOn && L.apply && engine.cfg.scoreLearn !== false ? ' · 📐 학습 무게도 이 점수에' : '');
  const on = XB.AG.filter(a => C.T?.[a]?.tab), off = XB.AG.filter(a => C.T?.[a] && !C.T[a].tab && C.T[a].n);
  const rows = on.map(a => esc(`${nameOf(a)} ${C.T[a].tab.map(sg).join(' ')} (${C.T[a].n}건)`)).join('<br>');
  const keep = off.map(a => `${nameOf(a)}(${C.T[a].why === 'neg' ? '거꾸로·0 근처' : '0 아닌 점수 적음'})`).join(' · ');
  return `📏 점수 환산표: ${esc(st)}${on.length ? `<br><small class="muted">점수 ${XB.LV.map(sg).join(' ')} →${use ? ` (쓸 땐 ${Math.round(C.mix * 100)}%만 섞음)` : ''}<br>${rows}</small>` : ''}${keep ? `<br><small class="muted">원래 점수 그대로: ${esc(keep)}</small>` : ''}`;
}
// 🎓 직원 순위 실력: 같은 회의 후보끼리, 그 직원이 높게 준 코인이 실제로(규칙대로 팔았으면·비용 뺌) 더 올랐나 + 지금 점수 무게
function rankHtml() {
  const y = XB.learnY(engine.cfg), R = XB.rankSkill(undefined, y), W = XB.teamWeights(engine.cfg, undefined, undefined, R), L = XB.learnWeights(null, Date.now(), null, null, undefined, y); // ⏱ v228.92 회의와 같은 결과 칸
  const ks = [...XB.AG, 'Q', 'KNN'];
  if (!XB.ALL.some(k => R[k]?.n)) return '<p class="note">🎓 직원 순위 실력: 같은 회의 후보 비교가 쌓이면 보여요 (회의 65분 뒤부터).</p>';
  const nm = k => k === 'Q' ? '차트점수' : k === 'KNN' ? '시완장면' : nameOf(k), ic = v => v == null ? '—' : (v > 0 ? '+' : '') + v;
  const learned = L.apply && engine.cfg.scoreLearn !== false;
  const st = k => { const r = R[k]; if (!XB.AG.includes(k)) return '참고'; if (learned) return '📐 학습 공식'; if (engine.cfg.rankGate === false) return '관문 꺼짐'; return { mute: '⛔ 발언권 정지', low: '▽ 축소', ok: '✓ 정상', few: `채점 ${r?.n || 0}/${XB.RANK.minN}` }[r?.status || 'few']; };
  const wOf = k => k === 'Q' || k === 'KNN' ? W[k]?.w ?? 0 : (W[k]?.n >= 8 ? W[k].w : 1);
  const fx = XB.FX.filter(k => R[k]?.n).map(k => `${XB.FX_KO[k]} ${ic(R[k].ic)}${W[k]?.w ? ` → 감점 무게 ${W[k].w}` : ''}`).join(' · ');
  return `<h3>🎓 직원 순위 실력 (같은 회의 후보끼리 · 규칙대로 팔았으면)</h3><table class="sb"><tr><th>직원</th><th>상관</th><th>건수</th><th>지금 무게</th><th>상태</th></tr>${ks.filter(k => R[k]).map(k => `<tr><td>${esc(nm(k))}</td><td class="${signCls(R[k].ic)}">${ic(R[k].ic)}</td><td>${R[k].n}</td><td>×${wOf(k)}</td><td>${st(k)}</td></tr>`).join('')}</table>
<p class="note">상관: 같은 회의 후보 중 그 직원이 높게 준 코인이 실제로 더 올랐나 (+ 잘 맞힘 · − 거꾸로 · 시장 전체 흐름은 뺌). ${XB.RANK.minN}건 넘게 쌓였는데 상관이 −1/√건수 아래(우연으론 보기 힘든 거꾸로)면 ⛔ 발언권 정지(무게 0), (건수로 줄인) 상관이 ${XB.RANK.low} 미만이면 ▽ 최대 ×0.5. 빠진 몫은 나머지 직원에게 나눠 줘서 점수 기준(1·1.5·2점)은 그대로예요. 점수 공식 학습이 시험을 통과하면 학습 무게를 써요. 직원들은 자기 상관을 회의 때 보고 고쳐요.${fx ? `<br>🏃 이미 오른 정도 상관: ${esc(fx)} (−면 많이 오른 후보일수록 실제로 덜 올랐다는 뜻 · 학습이 통과하면 그만큼 감점)` : ''}</p>`;
}
// 🎯 직원별 맞춤 과외 (🎓 카드 아래): 지금 과외 중인 약점(또는 없음) · 잘 맞는 상황 · 과외 뒤 같은 상황 결과 (AI 0원)
function tutorHtml() {
  const v = tutorTips();
  if (!v.n) return '';
  const sA = stfLive(engine.cfg, 'ana'), code = new Set(['TAPE', ...(engine.cfg.codeCrew !== false || sA ? ['DIANA', 'LEVI'] : []), ...(sA ? ['TARO'] : [])]); // 지시문을 안 받는 코드 직원 · 🧠 v228.76 1층 모델이면 재윤·헌재·민재도
  const rows = tutorCard(v, tutorState(), tutorRows(), code);
  return `<h3>🎯 직원별 맞춤 과외 (같은 회의 후보끼리 · 규칙대로 팔았으면)</h3><table class="sb"><tr><th>직원</th><th>과외</th></tr>${rows.map(r => `<tr><td style="white-space:nowrap">${esc(nameOf(r.a))}</td><td>${r.lines.map(esc).join('<br>')}</td></tr>`).join('')}</table>
<p class="note">직원이 +1점 이상 준 코인이 어떤 상황(15분 급등·1시간 꼭대기/바닥·거래대금·매수 쏠림·RSI·EMA20·비트 하락·밤)에서 같은 회의 후보 평균보다 꾸준히 덜 올랐는지 찾아, 그 직원 회의 지시문에 한 줄 넣어요 (무게·순위는 안 알려 줌 · AI 비용 0원). 우연을 거르려고 그 상황 ${TUTOR.minN}건·회의 ${TUTOR.minM}번·코인 ${TUTOR.minE}개 이상, 직원 6명 × 상황 10개 × 2방향 = ${TUTOR.tests}번 시험을 합쳐 ${Math.round(TUTOR.alpha * 100)}% 기준(묶음 수에 따라 t 약 3.4~4.9), 앞뒤 절반 같은 방향일 때만이에요. 한 번 시작한 과외는 느슨한 기준(t −${TUTOR.keepT} · 차이 −${TUTOR.keepGap}%p, 또는 직원이 따라서 그 상황 표본이 줄어듦)으로 계속하고, 끝난 뒤 ${TUTOR.rejoinH}시간 안에 다시 잡히면 이어 붙여요. 확실히 잘 맞는 상황도 같은 기준으로 한 줄 알려 줘요.</p>`;
}
// 🤖 승우 코드 판정 그림자 시험
// 💾 캐시가 거의 안 먹는 직원 (호출 5번 넘었는데 적중 20% 미만)
//  💾 v225.4 하루 몇 번만 부르는 직원(수빈 일일 보고처럼 하루 1~2번)은 빼기: 부르는 간격이 캐시 수명(최대 1시간)보다 길어
//  지시문을 아무리 고정해도 읽을 캐시가 없음 → ⚠ 대신 📅 (캐시 % 숫자 자체는 맞음)
const CACHE_LOW = { minN: 5, pct: 20, perDay: 3 };
// 💾 v228.20 서버 모드 폰이면 서버가 보낸 캐시 요약 ({cache, cacheT, ok, d}) · 아니면 null (이 기기 aicache 그대로)
function srvCacheView() { let V = null; try { V = viewer?.on ? viewer.V : null; } catch { V = null; } return V ? acUnpack(V.M?.ac) : null; }
// 🧾 v228.26 서버 모드 폰이면 서버가 보낸 비용(원) 요약 ({ok, d, t, today, rows}) · ok:false 면 old(서버 상태는 받았는데 요약이 없음 = 예전 서버) · 아니면 null
function srvCostView() { let V = null; try { V = viewer?.on ? viewer.V : null; } catch { V = null; } if (!V) return null; const u = awUnpack(V.M?.aw); return u.ok ? u : { ...u, old: !!(+V.M?.snapAt > 0) }; }
const cacheSparse = c => !!c && c.days > 0 && c.n / c.days < CACHE_LOW.perDay && !c.wr; // 캐시를 저장은 하는데 못 읽으면 진짜 고장일 수 있으니 ⚠ 그대로
const cacheLow = c => !!c && c.n > CACHE_LOW.minN && c.pct != null && c.pct < CACHE_LOW.pct && !cacheSparse(c);
const cacheShort = c => !!c && (c.mk0 || 0) >= 5 && c.mk0 === c.mk && !c.read && !c.wr; // 💾 v228.15 캐시 표시는 했는데 5번 넘게 저장·읽기 0 = 앞부분이 모델 최소 길이보다 짧음
// ✋ 거절 채점: 관망·회피 따로 (각 20건부터 경고) + 관망 이유별 성적
const VKO = { HOLD: '관망', AVOID: '회피' };
function zenNoHtml() {
  const z = J.zenNoStats(engine.cfg), w = J.zenWhy(engine.cfg), cav = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  if (!z.n) return '✋ 거절 채점 전';
  const line = v => { const x = z[v]; return x.n ? `${VKO[v]} ${x.n}건 맞음 <b>${x.right}%</b>${x.missN ? ` (놓친 것 ${x.missN}건 평균 +${x.missAvg}%)` : ''}${x.n < J.ZEN_NO.warnN ? ` · ${J.ZEN_NO.warnN}건부터 판단` : x.right < J.ZEN_NO.warnRight ? ' → ⚠ 너무 많이 거절' : ' ✓'}` : `${VKO[v]} 0건`; };
  const off = engine.cfg.zenWhy === false;
  if (w.xr) { // 🎯 규칙대로 팔았으면(xr)으로만 막음 · 1시간 뒤(ret)는 보여 주기만
    const st = r => off ? '⚙ 꺼짐' : r.block ? `⛔ 안 씀${r.after ? `<br><small>막은 뒤 ${r.after}건 ${cav(r.afterAvg)}${r.tn ? ` · 산 것 ${r.tn}건 ${cav(r.tAvg)}` : ''}</small>` : ''}` : r.xn < J.ZEN_WHY.minN ? `${r.xn}/${J.ZEN_WHY.minN}건` : '✓ 씀';
    return `✋ 거절이 맞았나 (비용 ${z.rt}%만큼도 못 올랐으면 맞음): ${line('HOLD')} · ${line('AVOID')}</p>`
      + `<h4>✋ 관망 이유별 성적</h4>` + (w.rows.length ? `<table class="sb"><tr><th>이유</th><th>1시간 뒤</th><th>규칙대로 팔았으면</th><th>상태</th></tr>${w.rows.map(r => `<tr><td>${esc(riskKo([r.k]) || r.k)}</td><td class="${signCls(r.avg)}">${cav(r.avg)}<br><small>${r.n}건 · 오름 ${r.up ?? '—'}%</small></td><td class="${signCls(r.xAvg)}">${cav(r.xAvg)}<br><small>${r.xn}건 · 남음 ${r.xUp ?? '—'}%${r.xt != null ? ` · t ${r.xt}` : ''}</small></td><td>${st(r)}</td></tr>`).join('')}</table>` : '<p class="note">아직 이유가 기록된 관망 채점이 없어요.</p>')
      + `<p class="note">막기는 '규칙대로 팔았으면'(손절·목표·점검, 비용 뺌)만 봐요: ${J.ZEN_WHY.minN}건 넘게 · 절반 넘게 남음 · 평균 + · t ≥ ${J.ZEN_WHY.tMin} (같은 코인을 ${J.ZEN_WHY.epMin}분 안 간격으로 거듭 관망한 건 1건). 막은 판정이나 그 때문에 산 거래가 ${J.ZEN_WHY.revertN}건 넘게 평균 마이너스면 풀어요. 1시간 뒤 가격은 참고만.${w.noXr ? ` 규칙 채점 없는 관망 ${w.noXr}건은 빠짐.` : ''}`;
  }
  return `✋ 거절이 맞았나 (비용 ${z.rt}%만큼도 못 올랐으면 맞음): ${line('HOLD')} · ${line('AVOID')}</p>`
    + `<h4>✋ 관망 이유별 성적</h4>` + (w.rows.length ? `<table class="sb"><tr><th>이유</th><th>건수</th><th>관망 뒤 평균</th><th>비용보다 오름</th><th>상태</th></tr>${w.rows.map(r => `<tr><td>${esc(riskKo([r.k]) || r.k)}</td><td>${r.n}</td><td class="${signCls(r.avg)}">${cav(r.avg)}</td><td>${r.up}%</td><td>${off ? '⚙ 꺼짐' : r.block ? `⛔ 안 씀${r.after ? ` (막은 뒤 ${r.after}건 ${cav(r.afterAvg)})` : ''}` : r.n < J.ZEN_WHY.minN ? `${r.n}/${J.ZEN_WHY.minN}건` : '✓ 씀'}</td></tr>`).join('')}</table>` : '<p class="note">아직 이유가 기록된 관망 채점이 없어요 (이번 업데이트부터 기록).</p>')
    + `<p class="note">한 이유가 ${J.ZEN_WHY.minN}건 넘게 쌓였는데 관망 뒤 ${J.ZEN_WHY.upMax}% 넘게 비용보다 올랐으면, 그 이유로는 관망 못 해요. 막은 뒤 그 때문에 산 게 ${J.ZEN_WHY.revertN}건 넘게 평균 마이너스면 다시 풀어요.${w.noCode ? ` 이유 기록 전 관망 ${w.noCode}건은 빠짐.` : ''}`;
}
function agreeLine() {
  const a = XB.agreeStats();
  if (engine.cfg.agreeSize === false) return '🤝 직원 의견 일치도: ⚙에서 꺼짐';
  if (!a.n) return '🤝 직원 의견 일치도: 아직 채점된 후보가 없어요';
  const p = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  return `🤝 직원 의견 일치도 (기준 넘은 후보 ${a.n}건, 규칙대로 팔았으면): ${a.bands.map(b => `${b.band} ${b.n}건 ${p(b.avg)}${b.bad ? ' ⛔ 크기 절반' : b.n < XB.AGREE.minN ? ` (${XB.AGREE.minN}건부터)` : ''}`).join(' · ')} · 전체 ${p(a.all)}`;
}
function aceLine() {
  const a = aceStats(), side = [['wait', '대기 작전 결재'], ['fast', '⭐ 빠른 길']].map(([v, ko]) => [aceStats(undefined, v), ko]).filter(([s]) => s.n).map(([s, ko]) => `${ko} ${s.n}건 일치 ${s.agree}%`).join(' · ');
  if (engine.cfg.aceCode !== true) return `🤖 승우 코드 판정: 꺼짐 · 승우는 AI 로만 결재 (코드 판정은 비교 기록만: 매수 ${a.buy.n}건 일치 ${a.buy.agree ?? '—'}% · 보류 ${a.hold.n}건 일치 ${a.hold.agree ?? '—'}%${a.era ? ' · 승우 모델 바뀐 뒤부터 셈' : ''})`;
  const old = a.old ? ` · 예전 기록 ${a.old}건은 기준을 몰라 뺌` : '';
  if (!a.n) return `🤖 승우 코드 판정: 아직 분명한 경우가 없어 비교 전${old}`;
  const gOn = k => { try { return aceGate(S.load('aceShadow', []), k).on; } catch { return false; } }; // 🔧 v226.16 검사: 실제 켜짐(유지 35번 · 빨리 끄기)과 같게
  const g = (s, ko, k) => `${ko} ${s.n}건 일치 ${s.agree ?? '—'}%${gOn(k) ? ' <b>사용 중</b>' : ''}`;
  return `🤖 승우 코드 판정 (실제로 살 것이 같은지 비교): ${g(a.buy, '매수', 'BUY')} · ${g(a.hold, '보류', 'HOLD')} → 종류마다 ${ACE_CODE.minN}건·일치 ${ACE_CODE.agree}% 넘으면 그 종류만 사용 (5번 중 1번은 승우가 검산 · 코드로 대신 ${a.skipped}번)${old}${side ? ` · 비교만 하고 늘 승우: ${side}` : ''}`;
}
// 🚪 회의 문턱 한 줄: 켜졌나 · 무엇으로 판단 · 쫓는 후보 vs 나머지 (규칙대로 팔았으면, 문턱 전에 기록)
function meetGateHtml(c = engine.cfg) {
  if (c.meetGate === false) return '<p class="note">🚪 회의 문턱: ⚙ 끔</p>'; if (engine.moOn?.()) return '<p class="note">🚪 회의 문턱: 새 회의에서는 안 써요 (이미 많이 오른 코인은 회의가 코인마다 막아요)</p>';
  const net = c.gateNet !== false, g = gateState(J.simcal(), undefined, { net, rt: roundTripPct(c) }), p = g.prem, sg = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  const gap = net && p ? `<br>쫓는 후보 ${sg(p.a1)} (${p.n1}건) vs 나머지 ${sg(p.a0)} (${p.n0}건)${p.t != null ? ` · t ${p.t}` : ''} → ${p.ok === false ? '못하지 않아 <b>안 뺌</b>' : p.ok ? '못해서 뺌' : `양쪽 ${GATE.premN}건부터 판단 (그 전엔 뺌)`}` : '';
  return `<p class="note">🚪 추격 매수 차단: <b>항상 켬</b> · 30분 +${GATE.ret30Max}% · 1시간 VWAP +${GATE.vwapMax}% · RSI ${GATE.rsiMax} (📐 차트 자리는 예외)<br>🚪 하락 추세 문턱: <b>${g.on ? (g.cut === false ? '켬 · 안 뺌' : '켬') : '꺼짐'}</b> · ${esc(g.why)}${gap}</p>`;
}
// ⚡ 스캘핑 시완 성적표: 30분 뒤 수익 · 흔들림 손절 예측 vs 실제
const csHtml = () => { try { return cssCard(S.srvView?.() ? engine.st?.cs || null : csIn(csSum(engine.cfg, Date.now()))); } catch (e) { return `<p class="empty">🔎 후보 고치기 줄을 못 그렸어요: ${esc(e.message)}</p>`; } }; // 🔎🛡 v228.x (☁️ 서버 보기면 서버 값)
const swHtml = () => { try { return swCard(S.srvView?.() ? engine.st?.sw || null : swIn(swSum(engine.cfg, Date.now()))); } catch (e) { return `<p class="empty">🚧 흔들림 거르기 줄을 못 그렸어요: ${esc(e.message)}</p>`; } }; // 🚧📈 v228.x (☁️ 서버 보기면 서버 값)
const simUpHtml = () => { try { return simUpCard(engine.cfg, J.preds(), Date.now()); } catch (e) { return `<p class="empty">🎲 시완 개선 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }; // 🎲 v172 (채점 기록이 없어도 켜짐·꺼짐은 보임)
function scalpSimCard(c, pct) {
  if (!c.n) return `<p class="empty">아직 채점된 기록이 없습니다. 스캘핑 분석이 돌고 35분쯤 지나면 쌓입니다.</p>${csHtml()}${swHtml()}${simUpHtml()}`;
  const cell = (h, g) => `<div><span>${h}</span><b class="${signCls(g.avg)}">${pct(g.avg)}</b><span>${g.n}건 · 오른 비율 ${g.upRate ?? '—'}%</span></div>`;
  const ok = c.bands.filter(b => b.n >= 20);
  const off = ok.filter(b => Math.abs(b.real - b.pred) > 15);
  const verdict = !ok.length ? `흔들림 예측을 판단하려면 구간마다 20건 이상 필요해요 (지금 ${c.n}건).`
    : off.length ? `✗ 흔들림 예측이 ${off.map(b => `${b.band} 구간(예측 ${b.pred}% · 실제 ${b.real}%)`).join(', ')}에서 15%p 넘게 빗나가요. 실제가 높으면 추천 손절이 너무 좁다는 뜻이에요.`
    : '✓ 흔들림 손절 예측이 실제와 15%p 안으로 맞아요. 추천 손절을 믿어도 됩니다.';
  const few = g => (g.n < 30 ? `<span class="muted">표본 부족 (${g.n}/30건 · 판단 안 함)</span>` : ''); // 🎲 v172: 30건 전엔 결론 내지 않음
  return `<div class="grid3">${cell('회의 후보 → 30분 뒤', c.picked)}${cell('안 고른 코인 → 30분 뒤', c.other)}${cell('박스 돌파 → 30분 뒤', c.bo)}</div>${c.bo.n < 30 ? `<p class="note">📦 박스 돌파: ${few(c.bo)}</p>` : ''}
<table class="sb"><tr><th>흔들림 예측</th><th>건수</th><th>예측</th><th>실제 (20분 안 손절)</th></tr>${c.bands.map(b => `<tr><td>${b.band}</td><td>${b.n}</td><td>${b.pred ?? '—'}%</td><td>${b.real ?? '—'}%</td></tr>`).join('')}</table>
${anCardHtml(c.an)}${csHtml()}${swHtml()}${meetGateHtml()}<p class="note">${verdict}<br>추천 손절이 30분 안에 걸린 비율 ${c.stopHit30 ?? '—'}%<br>${(() => { const f = J.noiseFactor(); return f.x !== 1 ? `🎯 보정 ×${f.x} 적용 중: 시완 예측이 실제보다 ${f.x < 1 ? '겁이 많아' : '낙관적이라'} 추천 손절을 고를 때 흔들림 확률에 ×${f.x}를 곱합니다 (최근 ${f.n}건 기준, 표의 예측은 보정 전).` : `🎯 흔들림 보정: 채점 ${f.n}/${J.NOISE_CAL.minN}건 (모이면 자동 보정)`; })()}</p>${simUpHtml()}`;
}
// 💾 저장 공간 한 줄 (📏 카드): 키별 바이트 vs 약 5MB · 꽉 차서 줄인 횟수 (폰에 남음) · 메모리에만 있는 기록
function storeLine() {
  const u = S.storeUsage(), sz = b => b >= 1048576 ? `${(b / 1048576).toFixed(2)}MB` : `${Math.round(b / 1024)}KB`, cuts = u.cut + u.learn;
  const when = u.last ? new Date(u.last).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
  return `<p class="note${u.stateFail || u.pct >= 90 ? ' dn' : ''}">💾 저장 공간 ${sz(u.total)} / ${sz(u.quota)} (${u.pct}%): ${u.keys.filter(x => x.bytes >= 10240).slice(0, 10).map(x => `${esc(x.k)} ${sz(x.bytes)}`).join(' · ')}`
    + `<br>${bigLine(u, sz)}`
    + `<br>꽉 차서 줄인 횟수 ${cuts ? `${cuts}번 (대화·회의 ${u.cut} · 예측·SIM ${u.learn}${when ? ` · 마지막 ${when} ${esc(u.lastKey || '')}` : ''})` : '0번'}${u.mem.length ? ` · ⚠ 폰에 못 쓰고 메모리에만: ${esc(u.mem.join(', '))}` : ''}${u.stateFail ? '<br>🚨 보유 기록을 폰에 저장 못 함: 새로 안 삽니다 (앱을 끄지 마세요)' : ''}</p>`;
}
// 💽 v180 큰 저장소 한 줄
function bigLine(u, sz) {
  const b = u.big || {};
  if (b.mode === 'idb') {
    const est = b.est?.quota ? ` · 폰이 준 자리 ${sz(b.est.usage)} / ${sz(b.est.quota)}` : '';
    const top = b.keys.filter(x => x.bytes >= 10240).slice(0, 6).map(x => `${esc(x.k)} ${sz(x.bytes)}`).join(' · ');
    const mo = u.memOnly.filter(k => S.IDB_KEYS.includes(k));
    if (b.ro) return '💽 다른 창에서 켜져 있어요 · 이 창은 큰 기록을 읽기만 하고 저장하지 않아요 (증명 날짜 닫기도 쉼) · 다른 창을 닫으면 이 창이 이어받아 저장해요';
    return `💽 큰 저장소 켜짐: 기록 ${b.keys.length}종 ${sz(b.total)}${est}${top ? ` (${top})` : ''} · 예측은 약 두 달 보관${b.persisted === true ? ' · 오래 보관 허락됨' : b.persisted === false ? ' · 오래 보관은 폰이 정함' : ''}${mo.length ? `<br>🚨 큰 저장소에 못 쓴 기록: ${esc(mo.join(', '))} (켜 둔 동안은 메모리에 있음)` : ''}`;
  }
  if (b.mode === 'ls') return `💽 큰 저장소를 못 써서 예전처럼 폰 저장소(5MB)만 씁니다${b.why ? ` (${esc(b.why)})` : ''} · 기록은 그대로, 보관 기간만 짧아요${b.hold ? '<br>⏸ 큰 저장소가 다시 열릴 때까지 증명 날짜 닫기는 쉬어요 (일부 기록으로 닫지 않게) · 앱을 다시 켜 보세요' : ''}`;
  return '💽 큰 저장소 여는 중…';
}
// 📈 민재 AI vs 코드 카드 (기록 탭): 같은 회의 짝 비교 상태 · 숫자 · 규칙 한 줄
function renderTaroPromo() { const el = $('#taropromo'); if (el) el.innerHTML = taroCard(taroPromoNow(engine.cfg), engine.cfg, taroLearnInfo()); const mx = $('#mixacard'); if (mx) { try { mx.innerHTML = mtOn(engine.cfg) ? mcCard(engine.cfg, S.srvView() ? engine.st.mx?.v : S.load('mixaLast', null)?.v) : mxCard(engine.cfg, Date.now(), S.srvView() ? engine.st.mx : null, mrRows(engine.cfg, Date.now(), S.srvView() ? engine.st.mr : null)); } catch (e) { mx.innerHTML = `<p class="empty">${esc(e.message)}</p>`; } } } // + 🔧 코드 민재 학습 · 🤝 v228.84 코드+Haiku 해석 카드
// 🧮 숫자 재검사 카드 (기록 탭): 기록이 그대로면 다시 안 셈(캐시) · 실패해도 다른 카드는 그대로
let numMsg = '';
function renderNum() { const el = $('#numcard'); if (!el) return; try { el.innerHTML = numCard(J.preds(), Date.now(), numMsg); } catch (e) { el.innerHTML = `<p class="empty">숫자 재검사를 못 그렸어요: ${esc(e.message)}</p>`; } }
// 🔍 감사관 다인 카드 (기록 탭): 실패해도 다른 카드는 그대로
let inspMsg = '';
// 🗣 v171 복기 대화 카드 (기록 탭 · 읽기만): 실패해도 다른 카드는 그대로
// 🗣 v220 단체 복기 카드 (기록 탭) · 버튼은 한 번만 걸음
function renderGr() {
  const el = $('#grcard'); if (!el) return;
  try { el.innerHTML = grCard(engine.cfg); } catch (e) { el.innerHTML = `<p class="empty">단체 복기 카드를 못 그렸어요: ${esc(e.message)}</p>`; }
  if (el.dataset.on) return; el.dataset.on = '1';
  el.addEventListener('click', ev => {
    const b = ev.target?.closest?.('button'); if (!b) return;
    if (b.id === 'gr-stop') { grPend = null; grPlayer?.stop(); return; }
    if (b.id === 'gr-now') { grNow(); return; }
    if (b.dataset.grat != null) grReplay(+b.dataset.grat); // 날짜 대신 만든 때(at)로 찾음 (목록이 바뀌어도 맞는 날)
  });
}
function renderTalk() { const el = $('#talkcard'); if (!el) return; try { el.innerHTML = talkCard(engine.cfg); } catch (e) { el.innerHTML = `<p class="empty">복기 대화 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
function renderInsp() { const el = $('#inspcard'); if (!el) return; try { el.closest('.card')?.classList.toggle('hide', engine.cfg?.inspectPanel === 'off'); } catch { /* 🔍 v228.103 감사 끄면 카드 숨김 */ } try { el.innerHTML = inspCard(J.preds(), engine.cfg, Date.now(), inspMsg); } catch (e) { el.innerHTML = `<p class="empty">감사관 다인 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
// 📊 새 숫자 카드 (기록 탭 · 읽기만): 실패해도 다른 카드는 그대로
function renderNums2() { const el = $('#nums2card'); if (!el) return; try { el.innerHTML = newNumsCard(engine.cfg, J.preds(), Date.now()); } catch (e) { el.innerHTML = `<p class="empty">새 숫자 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
// 🔍 구조 매수 · 🩳 그림자 숏 카드 (기록 탭): 실패해도 다른 카드는 그대로
let rescueMsg = '';
function renderRescue() { const el = $('#rescuecard'); if (!el) return; try { el.innerHTML = rescueCard(J.preds(), engine.cfg, Date.now(), rescueMsg, J.trades()); } catch (e) { el.innerHTML = `<p class="empty">구조 매수 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
function renderShort() { const el = $('#shortcard'); if (!el) return; try { el.innerHTML = shortCard(J.preds()); } catch (e) { el.innerHTML = `<p class="empty">그림자 숏 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
// 🗣 숫자 토론 성적 카드 (기록 탭 · 읽기만): 실패해도 다른 카드는 그대로
// 📏 기준 점수 검사 · 🛑 통과 구간 브레이크 · 💾 하루 요약 (기록 탭 · 읽기만): 실패해도 다른 카드는 그대로
function renderV173() { // 💱 · 🕒 v173 카드 (하나가 망가져도 나머지 그대로)
  for (const [id, f, nm] of [['#makercard', () => makerCard(engine.cfg, Date.now()), '매수호가 대기'], ['#hourcard', () => hourCard(engine.cfg, Date.now()), '시간대 성적']]) { const el = $(id); if (!el) continue; try { el.innerHTML = f(); } catch (e) { el.innerHTML = `<p class="empty">${nm} 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
}
function rpBoardHtml() { try { return `<p class="note" id="rpline">${esc(rpBoardText(engine.cfg))}</p>`; } catch { return ''; } } // 📝🛡 v226.9
function slipBoardHtml() { let a = ''; try { a = `<p class="note" id="slipreal">${esc(slipRealText(engine.cfg))}</p>`; } catch { a = ''; } try { return `<p class="note" id="slipline">${esc(slipBoardText(engine.cfg, undefined, S.load('bookStats', {}) || {}))}</p>` + a; } catch { return a; } } // 🔬📖 v200
function rtBoardHtml() { try { return `<p class="note" id="rtline">${esc(rtBoardText(engine.rtInfo?.(), engine.cfg, S.load('rtStats', {}) || {}))}</p>`; } catch { return ''; } } // ⚡ v197
function imBoardHtml() { try { return `<p class="note" id="imline">${esc(imBoardText(engine.imG?.() || null, engine.cfg, engine.imInfo?.() || {}))}</p>`; } catch { return ''; } } // 🎯 v198
function v202Lines() { try { return [fnBoardText(engine.fnS?.()), clText(engine.cfg), staleText(engine.cfg)].map(t => `<p class="note">${esc(t)}</p>`).join(''); } catch { return ''; } } // 📉📐😴 v202
function v204Html() { try { return [...(engine.v204Lines?.() || []), ...(engine.v206Lines?.() || [])].map(t => `<p class="note">${esc(t)}</p>`).join(''); } catch { return ''; } } // 📢📦🚀⏱🧪 v204
function v217Html() { let h = ''; try { h += healthHtml(); } catch { /* 화면 */ } try { h += pruneHtml(engine.cfg, Date.now()); } catch { /* 화면 */ } return h; } // 🩺🗂 v217
function i4Board() { try { return i4Html(S.srvView?.() ? engine.st?.i4View : i4LineNow(engine.cfg, () => engine.deskS?.() || {}, () => engine.deskL?.()?.i4rows || [], Date.now())); } catch { return ''; } } // 📊 v228.70
function dscBoard() { try { return scHtml(S.srvView?.() ? engine.st?.dscView : scLineNow(engine.cfg, () => J.trades(), engine, Date.now())); } catch { return ''; } } // 🧠 v228.70
function drgBoard() { try { return drgHtml(S.srvView?.() ? engine.st?.drgView : drLineNow(engine.cfg, () => engine.deskL?.()?.rows || [], Date.now())); } catch { return ''; } } // 📉 v228.53
function spBoard() { try { const x = S.srvView?.() ? engine.st?.spView : spSum(engine.cfg, Date.now()); return x ? spHtml(x) : ''; } catch { return ''; } } // 🎯 v228.51 시완 통과 순서 (☁️ 서버 모드면 서버 값)
function sgBoard() { try { const t = Date.now(), x = S.srvView?.() ? engine.st?.sgView : engine.softSum?.(t); return x ? sgHtml(x, t, esc) : ''; } catch { return ''; } } // 🟠🏜 v228.43
function tlnBoard() { try { const x = S.srvView?.() ? engine.st?.tlView : tlSumOf(engine, Date.now()); return x ? tlHtml(x, esc) : ''; } catch { return ''; } } // 📐✅📈 v228.70 추세선 묶음 세 줄
function dlkBoard() { try { const x = S.srvView?.() ? engine.st?.dlkView : [dlBoard(engine.cfg, engine.dlV ? engine.dlV() : undefined, Date.now()), mfeBoard(engine.cfg, engine.mfeV ? engine.mfeV() : undefined, Date.now()), tlBoard(engine.cfg, engine.tlV ? engine.tlV() : undefined, Date.now())].join('\n'); return x ? `<p class="note">${String(x).split('\n').map(esc).join('<br>')}</p>` : ''; } catch { return ''; } } // 🔒📏 v228.64 유진 이익 잠금 · 길별 학습 목표 (☁️ 서버 모드면 서버 값)
const tfNow = () => (S.srvView?.() ? engine.st?.tf : tfSlim(engine.cfg, engine.tgfV ? engine.tgfV() : undefined, Date.now())); // 🎯 v228.91 목표가 맞추기 (☁️ 서버 모드면 서버 값)
function tfBoard() { try { const t = tfLine(tfNow()); return t ? `<p class="note" id="tfline">${esc(t)}</p>` : ''; } catch { return ''; } }
function ylNowView() { try { return S.srvView?.() ? engine.st?.ylView || null : ylIn(ylSlim(ylView(engine.cfg, Date.now(), { trades: J.trades(), tkV: tkNowView() }), 64000)); } catch { return null; } } // 🎯 v228.111 (☁️ 서버 보기면 서버 값)
function ylBoard() { try { const t = ylLever(ylNowView()); return t ? `<p class="note">${esc(t)} (🎯 기록 탭 카드)</p>` : ''; } catch { return ''; } }
// 📊 유진 매수법 성적표 · 🧭 마지막 복기 (시트 · 보기만)
function lmNow() { try { return S.srvView?.() ? engine.st?.lmoView || null : lmoIn(lmViewC(engine.cfg, Date.now())); } catch { return null; } } // 📌 v228.125 (☁️ 서버 보기면 서버 값)
setInterval(() => { try { office.lmV = lmNow(); } catch { /* 3D 코르크 판만 */ } }, 5e3); // 📌 3D 코르크 판 · 🔬 은호 붙이러 옴
function ylOpen(kind) {
  const card = $('#sheet-card'); if (!card) return;
  const v = ylNowView();
  card.style.setProperty('--c', '#b5653a');
  card.innerHTML = `<header><b id="sheet-name">${kind === 'rv' ? '🧭 유진 혼자 복기' : '📊 🎯 유진 매수법 성적표'}</b><span>${kind === 'rv' ? '손절마다 자기 자리에서' : '유진 매수 길 전부 · 7일'}</span><button id="sheet-x" aria-label="닫기">✕</button></header>` + (kind === 'rv' ? ylRvHtml(v, esc) + lmRvHtml(lmNow(), esc) : ylSheetHtml(v, esc)); // 📌 v228.125 연구소 메모 게시판도
  $('#sheet').classList.remove('hide'); $('#sheet-x').onclick = closeSheet;
}
function ylWire(el) { if (!el || el.dataset.ylOn) return; el.dataset.ylOn = '1'; el.addEventListener('click', ev => { const b = ev.target?.closest?.('[data-yl]'); if (!b) return; ev.preventDefault(); ylOpen(b.dataset.yl); }); }
window.__ylOpen = ylOpen; // 시험용
function tkNowView() { try { return S.srvView?.() ? engine.st?.tkView || null : tkIn(tkView(engine)); } catch { return null; } } // 📐 v228.108 (☁️ 서버 보기면 서버 값)
function tkBoard() { try { const t = tkLever(tkNowView()); return t ? `<p class="note">${esc(t)} (📐 기록 탭 카드)</p>` : ''; } catch { return ''; } }
function edBoard() { try { const t = edLine(S.srvView?.() ? engine.st?.edView : edSumC(engine.cfg)); return t ? `<p class="note" id="edline">${esc(t)}</p>` : ''; } catch { return ''; } } // 🩺 v228.89 매수 직후 진단 (☁️ 서버 모드면 서버 값)
function blBoard() { try { const x = S.srvView?.() ? engine.st?.blView : blSum(engine.cfg, engine.__blG || blLoad(), J.trades()); return x ? blHtml(x, esc) : ''; } catch { return ''; } } // 🔗 v228.69 비트코인 따라잡기
function labBoard() { try { const sv = S.srvView?.(), x = sv ? engine.st?.lbView : null, t = Date.now(); if (sv && !x) return ''; return cwHtml(sv ? x.cw : cwSum(engine.cfg, J.trades(), t), esc) + mjHtml(sv ? x.mj : mjSum(engine.cfg), esc) + ehHtml(sv ? x.eh : ehSum(engine.cfg, undefined, t), esc) + apHtml(esc); } catch { return ''; } } // 🧪 v228.79 B1 채원·무진·은호 (☁️ 서버 모드면 서버 값)
function lab3Board() { try { const sv = S.srvView?.(), x = sv ? engine.st?.lb3View : null, t = Date.now(); if (sv && !x) return ''; return rfHtml(sv ? x.rf : rfSum(engine.cfg, t), esc) + qaHtml(sv ? x.qa : qaSum(engine.cfg), esc); } catch { return ''; } } // 🧮🩺 v228.92 B1 규리·보미 (☁️ 서버 모드면 서버 값)
function lab2Board() { try { const sv = S.srvView?.(), x = sv ? engine.st?.lb2View : null, t = Date.now(); if (sv && !x) return ''; return iaHtml(sv ? x.ia : iaSum(engine.cfg, t), esc) + hrHtml(sv ? x.hr : hrSum(engine.cfg), esc) + tyHtml(sv ? x.ty : tySum(engine.cfg, undefined, t), esc) + syHtml(sv ? x.sy : sySum(engine.cfg), esc); } catch { return ''; } } // 🧪 v228.82 B1 이안·하람·태윤·소율 (☁️ 서버 모드면 서버 값)
function kcBoard() { try { return kcHtml(S.srvView?.() ? engine.st?.kcView : kcSum(engine.cfg), esc); } catch { return ''; } } // 🔐 v228.69 키 점검
function shBoard() { try { const os = S.srvView?.() ? (() => { try { return srvView?.last?.mem || null; } catch { return null; } })() : null; return shHtml(S.srvView?.() ? engine.st?.shView : shSum(), engine.cfg, os, esc); } catch { return ''; } } // 🩺 v228.69 서버 건강 (폰은 서버 기계 메모리도)
function replayBoard() { try { const x = S.srvView?.() ? engine.st?.rckView : rckOut(rckLoad(), !!engine._rpJ); return x ? rckHtml(x, engine.cfg) : ''; } catch { return ''; } } // ⏩ v228.69 과거 기록 검사 (☁️ 서버 모드면 서버 값)
function shpBoard() { try { const x = S.srvView?.() ? engine.st?.shpView : shpIn(shpLoad().view); return x ? shpHtml(x, Date.now()) : ''; } catch { return ''; } } // 🧹 v228.69 그림자 정리 (☁️ 서버 모드면 서버 값)
function pgBoard() { try { const t = S.srvView?.() ? engine.st?.pg : pgLine(engine.cfg, Date.now()); return t ? `<p class="note">${esc(String(t))}</p>` : ''; } catch { return ''; } } // 🧪 v228.181 맛보기 성적표 (☁️ 서버면 서버 값)
function plBoard() { try { const x = S.srvView?.() ? engine.st?.plView : plSum(Date.now(), undefined, engine.st?.day); return (x ? plHtml(x, engine.cfg, esc) : '') + (() => { try { return (S.srvView?.() ? engine.st?.sfxView || [] : [sfSum(engine.cfg), ldSum()]).map(x => `<div class="muted">${esc(x)}</div>`).join(''); } catch { return ''; } })(); } catch { return ''; } } // 🔒 v228.66 보유 이익 잠금 · 🔒📡 v228.179 번 돈 지키기 한 줄
const DMX_OPTS = Array.from({ length: 20 }, (_, i) => i + 1); // 📦 v228.68 ⚙ 데스크 동시 보유 고르는 값 (1~20)
function yjmBoard() { try { return yjmHtml(S.srvView?.() ? engine.st?.yjmView : engine.deskYjmLine?.(Date.now()), esc); } catch { return ''; } } // 🟢📦 v228.68 (☁️ 서버 모드면 서버 값)
function daBoard() { try { const x = S.srvView?.() ? engine.st?.daView : daSum(Date.now(), undefined, engine.cfg?.mode, J.trades(), engine.cfg ? (engine.cfg.feePct + engine.cfg.slippagePct) * 2 : 0.18); return x ? daHtml(x, engine.cfg, esc) : ''; } catch { return ''; } } // ➕ v228.62 유진 추가 매수
function drBoard() { try { const x = S.srvView?.() ? engine.st?.drView : drSum(Date.now()); return x ? drHtml(x, esc) : ''; } catch { return ''; } } // 🎯 v228.50 유진 오늘 결정·체결·못 삼
function auBoardH() { try { const x = S.srvView?.() ? engine.st?.auView : auBoard(engine.cfg, J.preds(), J.trades(), Date.now()); return x ? `<p class="note aceup">${String(x).split('\n').map(esc).join('<br>')}</p>` : ''; } catch { return ''; } } // ⏳📊📝 v228.67 승우 승인률 세 줄 (☁️ 서버 보기면 서버 것)
// ⚖️ v228.92 📋 직원 무게 합계 유지 줄 (☁️ 서버 보기면 서버 값)
let wkNx = { at: 0, n: null }; const wkNxNow = (now = Date.now()) => { const n = XB.learnYN(); if (n != null) return n; if (now - wkNx.at > 60e3 || now < wkNx.at) wkNx = { at: now, n: XB.x30N(J.preds()) }; return wkNx.n; }; // 1분 기억 (그릴 때마다 다시 안 셈)
function wkBoard() { try { const c = engine.cfg, sv = S.srvView(); const s = sv ? wkIn(engine.st.wk) : wkIn(wkSlim(c, J.trades(), Date.now(), undefined, { y: XB.learnY(c), nx: wkNxNow(), hm: holdMed(J.trades()) })); return wkHtml(c, s || {}); } catch { return ''; } }
function brlBoard() { try { const c = engine.cfg, sv = S.srvView(); return brlHtml(c, (sv ? brlIn(engine.st.brl) : brlIn(brlSlim(c, J.trades(), Date.now()))) || {}); } catch { return ''; } } // 📉 v228.98 📋 기준 점수 반만 내리기 줄 (☁️ 서버 보기면 서버 값)
function ggBoard() { try { const c = engine.cfg, s = S.srvView() ? ggIn(engine.st.gg) : ggIn(ggSlim(c, J.trades().filter(t => (t.mode || 'dry') === (c.mode || 'dry')), Date.now())); return ggHtml(c, s); } catch { return ''; } } // 🛠 v228.106 (☁️ 서버 보기면 서버 값)
function ubBoard() { try { const c = engine.cfg, s = S.srvView() ? ubIn(engine.st.ub) : ubIn(ubSlim(c, J.trades(), Date.now())); return ubHtml(c, s || {}); } catch { return ''; } } // 🚪 v228.97 (☁️ 서버 보기면 서버 값)
const stuUi = { more: {}, open: new Set() };
function stuDraw() { const el = $('#yjstudy'); if (!el) return; try { el.innerHTML = stuCard(engine.cfg, pbView0(), { esc, ui: stuUi, srv: S.srvView() }); stuWire(el, stuUi, stuDraw); } catch (e) { el.innerHTML = `<p class="empty">유진 공부 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } // 📚 v228.212
setTimeout(() => { const f = () => { try { if (!viewer?.on) stuSync(logs); } catch { /* 기록만 */ } }; f(); setInterval(f, 60e3); }, 20e3); // 켠 뒤 20초 (서버 보기인지 정해진 다음)
function pbView0() { try { return pbNow(engine.cfg, Date.now(), S.srvView() ? engine.st?.pbView || null : undefined); } catch { return null; } } // 🧪 v228.92 서버 보기면 서버 값
const mbNow = () => { try { return S.srvView?.() ? engine.st?.mb || null : mbIn(mbSum(engine.cfg, Date.now(), { trades: J.trades(), positions: engine.st?.positions })); } catch { return null; } }; // 🛒 v228.106 (☁️ 서버 보기면 서버 값)
const adNow = () => { try { return S.srvView?.() ? engine.st?.ad || null : adIn(adSum(engine.cfg, Date.now(), { trades: J.trades() })); } catch { return null; } }; // 📝 v228.126 (☁️ 서버 보기면 서버 값)
function awNow() { try { return S.srvView?.() ? (engine.st?.awView || []) : awOf(engine); } catch { return []; } } // ⏳ v228.127 👔 승우 조건 주문 줄 (☁️ 서버 보기면 서버 값)
const upsNow = () => { try { return S.srvView?.() ? upsIn(engine.st?.ups) : upsSum(engine.cfg, Date.now()); } catch { return null; } }; // 🏯 v228.x (☁️ 서버 보기면 서버 값)
const dgNow = () => { try { return S.srvView?.() ? dgIn(engine.st?.dg) : dgSum(engine.cfg, Date.now(), { trades: J.trades() }); } catch { return null; } }; // 🎯 v228.x (☁️ 서버 보기면 서버 값)
const mtNow = () => { try { return S.srvView?.() ? mtIn(engine.st?.mt) : mtSum(engine.cfg, Date.now(), { trades: J.trades() }); } catch { return null; } }; // 👯 v228.x (☁️ 서버 보기면 서버 값)
const alNow = () => { try { return S.srvView?.() ? alIn(engine.st?.al) : alSlim(engine.cfg, Date.now()); } catch { return null; } }; // 📈 v228.x (☁️ 서버 보기면 서버 값 · 30초 기억)
const agNow = () => { try { return S.srvView?.() ? agIn(engine.st?.ag) : agSum(engine.cfg, Date.now(), { trades: J.trades() }); } catch { return null; } }; // 🔥 v228.x (☁️ 서버 보기면 서버 값)
const wfNow = () => { try { return S.srvView?.() ? wfIn(engine.st?.wf) : wfSum(engine.cfg, Date.now(), { trades: J.trades() }); } catch { return null; } }; // ⚖🗣 v228.x (☁️ 서버 보기면 서버 값)
const tdNowV = () => { try { return S.srvView?.() ? tdIn(engine.st?.td) : tdSum(engine.cfg, Date.now(), { trades: J.trades() }); } catch { return null; } }; // 🌊 v228.x (☁️ 서버 보기면 서버 값)
const abNow = () => { try { return S.srvView?.() ? engine.st?.ab || null : abIn(abSum(engine.cfg, Date.now(), { trades: J.trades() })); } catch { return null; } }; // 🔎 v228.x (☁️ 서버 보기면 서버 값 · 30초 기억)
let mfC = { t: 0, v: null }; // 🛎 v228.x 사무실 한 줄은 10초 기억 (일지·작전 기록을 매번 안 읽음) · ☁️ 서버 보기면 서버 값
let dpC = { t: 0, v: null }; // 🏅 v228.175 고득점 다인 통과 한 줄 (10초 기억)
let sbC = { t: 0, v: null }; // 🏅 v228.x 점수 가산 한 줄 (10초 기억)
const mfNow = (fresh = false) => { try { if (S.srvView?.()) return engine.st?.mf || null; const t = Date.now(); if (!fresh && t - mfC.t < 10e3) return mfC.v; mfC = { t, v: mfIn(mfSum(engine.cfg, t, { trades: J.trades(), positions: engine.st?.positions || [] })) }; return mfC.v; } catch { return null; } };
const s4Now = () => { try { return S.srvView?.() ? engine.st?.s4 || null : s4In(s4Sum(engine.cfg, Date.now(), { trades: J.trades() })); } catch { return null; } }; // 💪 v228.x (☁️ 서버 보기면 서버 값)
const dwNow = () => { try { return S.srvView?.() ? engine.st?.dwx || null : dwIn(dwSum(engine.cfg, Date.now(), { trades: J.trades() })); } catch { return null; } }; // ⏳⏳ v228.137 (☁️ 서버 보기면 서버 값)
const amNow = () => { try { return S.srvView?.() ? engine.st?.am || null : amIn(amSum(engine.cfg, Date.now(), { trades: J.trades(), watches: (engine.amOn || []).filter(x => !x.done) })); } catch { return null; } }; // 👔 v228.111 (☁️ 서버 보기면 서버 값)
const rlNow = () => { try { return S.srvView?.() ? engine.st?.rl || null : rlSumNow(engine.cfg, Date.now(), J.trades()); } catch { return null; } }; // 🛡 v228.99 (☁️ 서버 보기면 서버 값)
function renderLevers() { const el = $('#leverscard'); if (!el) return; try { el.innerHTML = `<p class="lvs"><small>${esc(pbLine(pbView0()))} (🧪 기록 탭 맨 위)</small></p>` + v217Html() + leverCard(engine.cfg, Date.now()) + rtBoardHtml() + imBoardHtml() + v204Html() + v202Lines() + slipBoardHtml() + rpBoardHtml() + vsCardHtml(engine.cfg, Date.now()) + lcHtml(engine.cfg, J.preds(), Date.now()) /* 🤖 v226.32 1점 이하 코드 판정 */ + dcHtml(engine.cfg, J.preds(), Date.now(), dcSv()) /* 🔄 v228.46 토론 기여 */ + dprHtml(engine.cfg, J.preds(), Date.now()) + avHtml(engine.cfg, J.trades(), Date.now()) /* 🔮👔 v228.34 */ + pgBoard() /* 🧪 v228.181 */ + ahHtml(engine.cfg, J.trades(), Date.now(), S.srvView() ? engine.st.ah : null) /* 👔 v228.46 */ + auBoardH() /* ⏳📊📝 v228.67 */ + stfHtml(engine.cfg, J.trades(), Date.now(), S.srvView() ? engine.st.sf : null) /* 🧠 v228.76 */ + wkBoard() + ubBoard() + lmHtml(engine.cfg, S.srvView() ? lmIn(engine.st.lm) || {} : null) /* ⚖️📐 v228.92 */ + brlBoard() /* 📉 v228.99 */ + ggBoard() /* 🛠 v228.106 */ + (mtOn(engine.cfg) ? mtHtml(engine.cfg) : mxHtml(engine.cfg, Date.now(), S.srvView() ? engine.st.mx : null)) /* 🤝 v228.84 */ + hbHtml(engine.cfg, Date.now(), S.srvView() ? engine.st.hb : null, S.srvView()) /* 🔭🧱 v228.89 */ + rlHtml(rlNow()) + mbHtml(mbNow()) + amHtml(amNow()) /* 👔 v228.111 */ /* 🛡 v228.99 */ + skHtml(skView()) /* 💪🎯 v228.91 */ + dhHtml(engine.cfg, Date.now()) /* 📝 v228.39 */ + dxHtml(engine.cfg, Date.now(), S.srvView() ? engine.st.dx : null) /* 🤝 v228.102 */ + ncHtml(engine.cfg, Date.now()) + rgHtml(engine.cfg, Date.now()) /* 📰🧭 v228.46 */ + drgBoard() /* 📉 v228.53 */ + i4Board() /* 📊 v228.70 */ + dscBoard() /* 🧠 v228.70 */ + tmHtml(engine.cfg, Date.now(), esc) /* ⏳🎲 v228.45 */ + ftHtml(engine.cfg, J.preds(), Date.now()) + depthHtml(engine.cfg, Date.now()) /* 🛡 v228.46 🔧🌊 */ + tlnBoard() /* 📐✅📈 v228.70 */ + jhHtml(engine.cfg, Date.now(), esc) /* ⏳ v228.48 */ + kcBoard() + shBoard() /* 🔐🩺 v228.69 */ + labBoard() /* 🧪 v228.79 */ + lab2Board() /* 🧪 v228.82 */ + lab3Board() /* 🧮🩺 v228.92 */ + blBoard() /* 🔗 v228.69 */ + tkBoard() /* 📐 v228.108 */ + ylBoard() /* 🎯 v228.111 */ + edBoard() /* 🩺 v228.89 */ + tfBoard() /* 🎯 v228.91 */ + allinHtml(engine.cfg, Date.now(), esc) /* 🚀 거래량 늘리기 */ + yjmBoard() /* 🟢📦 v228.68 */ + replayBoard() + shpBoard() /* ⏩🧹 v228.69 */ + sgBoard() + drBoard() + spBoard() + dlkBoard() + daBoard() + plBoard(); } catch (e) { el.innerHTML = `<p class="empty">장치 현황판을 못 그렸어요: ${esc(e.message)}</p>`; } } // 📋 v176
function renderV175() { const el = $('#v175card'); if (!el) return; try { el.innerHTML = v175Card(engine.cfg, J.preds(), J.trades(), Date.now()); } catch (e) { el.innerHTML = `<p class="empty">v175 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } // 🌏 v175
function renderBar() { const el = $('#barcard'); if (!el) return; try { el.innerHTML = barCard(J.preds(), engine.cfg, Date.now()); } catch (e) { el.innerHTML = `<p class="empty">기준 점수 검사 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
const dcSv = () => { try { return S.srvView?.() && engine.st?.dcb ? engine.st.dcb : null; } catch { return null; } }; // ☁️ 서버 보기 폰: 서버가 보낸 요약
function renderDebcon() { const el = $('#debconcard'); if (!el) return; try { el.innerHTML = dcCard(J.preds(), engine.cfg, Date.now(), dcSv()); } catch (e) { el.innerHTML = `<p class="empty">🔄 토론 기여도를 못 그렸어요: ${esc(e.message)}</p>`; } } // 🔄 v228.46
function renderDebate() { const el = $('#debatecard'); if (el) { try { const ps = J.preds(); let dv = ''; try { dv = dvCard(ps, engine.cfg); } catch (e) { dv = `<p class="empty">📏 토론 가치를 못 그렸어요: ${esc(e.message)}</p>`; } el.innerHTML = debateCard(ps, engine.cfg) + dv; } catch (e) { el.innerHTML = `<p class="empty">숫자 토론 성적을 못 그렸어요: ${esc(e.message)}</p>`; } }
  const og = $('#ogcard'); if (og) { try { og.innerHTML = ogCard(J.preds(), J.trades(), engine.cfg); } catch (e) { og.innerHTML = `<p class="empty">옛 점수 관문 그림자 비교를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🚪 v188
// ⚡ v183: 기록 탭 한 번 그릴 때 예측·거래 일지(약 5MB)를 카드마다 다시 풀지 않고 한 번만 (S.shared · 읽기 전용 계산)
function renderRecord() { return S.shared(renderRecord0); }
function renderRecord0() {
  try { vdLine(); } catch { /* ☁️ v228.6 서버 기록 보기 줄 (켜지는 중엔 viewer 가 아직 없음) */ }
  const hz = `${engine.horizonH()}시간`; // 채점 시점: 스캘핑 1시간 · 일반 4시간
  document.querySelectorAll('.hz').forEach(x => { x.textContent = hz; });
  const lv = J.levels(), ag = J.agentStats();
  $('#scoreboard').innerHTML = `<table class="sb"><tr><th>직원</th><th>직급</th><th>적중</th><th>건수</th><th>가중치</th></tr>${Object.entries(lv).map(([a, x]) => `<tr><td>${esc(nameOf(a))}</td><td class="lv">${esc(x.title)}${'★'.repeat(Math.max(0, x.lv - 1))}</td><td>${x.hit ?? '—'}%</td><td>${x.n}</td><td>${ag[a] ? '×' + ag[a].w : '—'}</td></tr>`).join('')}</table>`;
  const os = J.outcomeStats(Date.now() - 7 * 86400e3), on = os.reduce((t, x) => t + x[1], 0);
  const cv = J.conversion(Date.now() - 7 * 86400e3);
  const cvLine = cv.n ? `<p class="note">📈 회의 → 매수 전환율 <b>${cv.rate}%</b> (AI 회의 ${cv.n}번 중 매수·맛보기 ${cv.buys}번)${cv.teamBuy != null || cv.teamHold != null ? `<br>팀 눈높이 점수 평균: 매수된 회의 ${cv.teamBuy ?? '—'} · 관망 회의 ${cv.teamHold ?? '—'} · 1시간 하락 추세 비율 ${cv.downBuy ?? '—'}% / ${cv.downHold ?? '—'}%` : ''}${cv.n >= 10 && cv.rate < 40 ? '<br>💡 전환율이 낮아요. ⚙ 팀 눈높이 검사가 켜져 있는지 보고, 관망 회의의 점수가 낮으면 기준을 올리면 비용이 줄어요.' : ''}</p>` : '';
  const outTb = (rows, n) => `<table class="sb"><tr><th>멈춘 곳</th><th>횟수</th><th>비중</th></tr>${rows.map(([k, x]) => `<tr><td>${esc(koNames(J.OUTCOME_LABEL[k]?.[0] || k))}<br><small class="muted">${esc(koNames(J.OUTCOME_LABEL[k]?.[1] || ''))}</small></td><td>${x}</td><td>${Math.round(x / n * 100)}%</td></tr>`).join('')}</table>`;
  const easeOs = J.outcomeStats(EASE_AT), easeN = easeOs.reduce((t, x) => t + x[1], 0), easeCv = J.conversion(EASE_AT); // 🆕 v228.232 회의 완화 뒤만
  const easeHtml = `<h3>🆕 완화 뒤만 (12/31 15:39부터)</h3>${easeN ? `<p class="note">회의 → 매수 전환율 <b>${easeCv.rate ?? '—'}%</b> (AI 회의 ${easeCv.n}번 중 ${easeCv.buys}번)</p>${outTb(easeOs, easeN)}` : '<p class="empty">아직 기록이 없어요. 다음 회의부터 쌓여요.</p>'}<h3>최근 7일 전체</h3>`;
  $('#outcomes').innerHTML = easeHtml + cvLine + (on ? outTb(os, on) : '<p class="empty">아직 기록이 없습니다. 근무를 시작하면 쌓입니다.</p>');
  renderRebound();
  const sc = J.simCard(), pct = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  const verdict = sc.pass.n >= 20 && sc.fail.n >= 20 ? (sc.pass.avg > sc.fail.avg ? '✓ 통과 코인이 더 올랐어요. SIM이 제 역할을 하고 있어요.' : '✗ 통과 코인이 더 낫지 않아요. 기준(최소 승률)을 다시 봐야 해요.') : `판단하려면 양쪽 20건 이상 필요해요 (지금 ${sc.pass.n} / ${sc.fail.n}건).`;
  if (engine.cfg.style === 'scalp') { $('#simcard').innerHTML = scalpSimCard(J.simScalpCard(), pct); $('#simcard-note').textContent = '⚡ 스캘핑: 시완은 관문이 아니라 참고 자료입니다. 회의마다 본 코인의 추천 손절이 30분 안에 실제로 걸렸는지, "20분 안 흔들림 손절 확률" 예측이 실제와 맞는지, 박스 돌파 뒤 30분 수익을 채점합니다.'; }
  else { $('#simcard').innerHTML = `<div class="grid3"><div><span>통과 → 4시간 뒤</span><b class="${signCls(sc.pass.avg)}">${pct(sc.pass.avg)}</b><span>${sc.pass.n}건 · 오른 비율 ${sc.pass.upRate ?? '—'}%</span></div><div><span>탈락 → 4시간 뒤</span><b class="${signCls(sc.fail.avg)}">${pct(sc.fail.avg)}</b><span>${sc.fail.n}건 · 오른 비율 ${sc.fail.upRate ?? '—'}%</span></div><div><span>차이</span><b>${sc.pass.avg != null && sc.fail.avg != null ? pct(+(sc.pass.avg - sc.fail.avg).toFixed(2)) : '—'}</b></div></div><p class="note">${verdict}</p>`; $('#simcard-note').textContent = '시완이 통과시킨 코인과 떨어뜨린 코인이 4시간 뒤 실제로 얼마나 움직였는지 비교합니다. 통과 쪽이 꾸준히 더 높아야 시완이 쓸모 있는 겁니다.'; }
  const sm = J.sellMeetStats(), DL = { sell: '전부 팔기', half: '절반 팔기', stop: '손절선 올림', run: '더 들고 감', more: '5분 더 봄', hold: '그대로', gone: '회의 중 정리됨' };
  const recent = J.sellMeets().slice(-6).reverse(), sk = J.sellSkips(), mv = m => Number.isFinite(m.rp) ? m.rp : m.ret20;
  $('#sellcard').innerHTML = sm.n || sk.rep || sk.code ? `<div class="grid3"><div><span>잘한 결정</span><b>${sm.all.good ?? '—'}%</b><span>${sm.scored}/${sm.n}건 채점${sm.real ? ` · 실제 경로 ${sm.real}건` : ''}</span></div><div><span>판 결정 (들고 갔다면)</span><b class="${signCls(-(sm.sold.avg ?? 0))}">${pct(sm.sold.avg)}</b><span>${sm.sold.n}건 · 잘함 ${sm.sold.good ?? '—'}%</span></div><div><span>들고 간 결정 (실제로 판 값)</span><b class="${signCls(sm.kept.avg)}">${pct(sm.kept.avg)}</b><span>${sm.kept.n}건 · 잘함 ${sm.kept.good ?? '—'}%</span></div></div>`
    + (engine.cfg.holdWeak !== false && sellTooEarly(sm) ? `<p class="note">🧷 판 결정이 잘한 비율 ${sm.sold.good}%로 낮아서, 약한 신호(호가 쏠림·수익 반납)에서는 팔지 않고 손절선만 올리는 중입니다. 급락·BTC 급락·목표가·20분 점검은 그대로.</p>` : '')
    + (sk.rep || sk.code ? `<p class="note">AI 회의 생략 (AI 0원): 🔁 같은 신호 반복 ${sk.rep || 0}번 · 🔬 손실 중 부검 규칙 ${sk.code || 0}번</p>` : '')
    + recent.map(m => `<div class="row"><span>${esc(m.name)} <small class="muted">${esc(koNames(m.text))}</small></span><b>${esc(DL[m.act] || m.act)}${m.code ? ' <small class="muted">🔬 코드</small>' : m.good != null ? ` <small class="${m.good ? 'up' : 'dn'}">${m.good ? '✓' : '✗'} ${pct(mv(m))}</small>` : m.ret20 != null ? ` <small class="muted">${pct(m.ret20)}</small>` : ''}</b></div>`).join('')
    : '<p class="empty">아직 매도 회의가 없습니다. 스캘핑으로 산 코인이 목표가·20분 점검·급락 신호를 만나면 열립니다.</p>';
  const today = engine.ph().kst.date, wk = new Date(Date.parse(today) - 6 * 86400e3).toISOString().slice(0, 10);
  const srvW = srvCostView(), { ct, cw, src: cSrc } = costView(srvW, { ct: () => J.costByAgent(today), cw: () => J.costByAgent(wk) }), swOk = cSrc === 'srv', tw = cw.reduce((s, x) => s + x[1], 0), swL = swOk ? '(서버)' : '', srvAc = srvCacheView(), { cache, cacheT } = srvAc || { cache: J.cacheByAgent(wk), cacheT: J.cacheByAgent(today) }, svL = srvAc ? '(서버)' : ''; // 💾 v228.20 서버 모드 폰: 캐시 칸은 서버가 보낸 요약 (폰 aicache 는 동기화 안 됨) // 🔧 v226.27 오늘 캐시 %도 (7일 % 는 고친 뒤에도 며칠 늦게 따라옴)
  $('#aicost-card').innerHTML = cw.length ? `<table class="sb"><tr><th>직원</th><th>오늘${swL}</th><th>최근 7일${swL}</th><th>비중</th><th>💾 캐시${svL}</th><th>📤 출력${svL}</th><th>📏 최대${svL}</th></tr>${cw.map(([w, k]) => `<tr><td>${esc(costName(w))}</td><td>${won(Math.round((ct.find(x => x[0] === w) || [, 0])[1]))}원</td><td>${won(Math.round(k))}원</td><td>${Math.round(k / tw * 100)}%</td><td>${cacheLow(cache[w]) ? '⚠ ' : cacheSparse(cache[w]) && cache[w].pct != null && cache[w].pct < CACHE_LOW.pct ? '📅 ' : ''}${cache[w]?.pct ?? '—'}${cache[w]?.pct != null ? '%' : ''}${cacheT[w]?.pct != null && cacheT[w].pct !== cache[w]?.pct ? ` <small class="muted">오늘 ${cacheT[w].pct}%</small>` : ''}${cache[w]?.wrPct ? ` <small class="muted">저장 ${cache[w].wrPct}%${cache[w].h1Pct ? ` (1시간 ${cache[w].h1Pct}%)` : ''}</small>` : ''}${cacheT[w]?.sv ? ` <small class="muted">${cacheT[w].sv > 0 ? '아낌' : '저장 웃돈'} ≈${won(Math.round(Math.abs(cacheT[w].sv)))}원</small>` : ''}${cacheShort(cache[w]) ? ' <small class="muted">✂ 짧아서 캐시 안 됨</small>' : ''}</td><td>${cache[w]?.outPct ?? '—'}${cache[w]?.outPct != null ? '%' : ''}</td><td>${maxPromptCell(cache[w])}</td></tr>`).join('')}${swOk ? `<tr class="aw-sum"><td><b>합계</b></td><td><b>${won(engine.st.day.aiKRW)}원</b></td><td><b>${won(Math.round(tw))}원</b></td><td>100%</td><td></td><td></td><td></td></tr>` : ''}</table><p class="note">${srvAc ? `☁️ (서버) 칸은 서버가 보낸 값이에요${srvAc.ok ? (srvAc.d ? ` (서버 ${esc(srvAc.d)} 기준)` : '') : ' · 캐시 통계는 아직 못 받음 (서버와 이어지면 와요)'}. ` : ''}${swOk ? `오늘·최근 7일 원 금액과 직원 줄도 서버 기록${srvW.d ? ` (서버 ${esc(srvW.d)})` : ''} · 오늘 합계는 메뉴 'AI 오늘' 칩과 같은 값. ` : srvW ? `<b>${srvW.old ? '☁️ 서버 앱이 예전 버전이라 원 금액·직원 줄은 이 폰 기록이에요 (늦거나 빠질 수 있음 · 서버 앱을 새로 받으면 서버 값으로 바뀜)' : '☁️ 서버 비용 요약을 아직 못 받아 원 금액·직원 줄은 잠깐 이 폰 기록이에요 (서버와 이어지면 바뀜)'}.</b> ` : ''}${engine.llm?.claude?.fableBad ? '<b>⚠ 이 API 키로 Fable 5.2 를 못 써서 승우는 Opus 로 대신하는 중이에요 (앱을 다시 열면 다시 시도).</b> ' : ''}${engine.llm?.claude?.bad56?.size ? `<b>${esc(WARN56)} (이번 실행 동안 · 앱을 다시 열면 다시 시도).</b> ` : ''}🧠 승우는 AI(${esc((() => { try { return ahUse(engine.cfg) ? '1.5점 아래 claude-haiku-5-5 매우 깊게 · 이상 claude-sonnet-5-6 보통' : engine.llm?.models?.('ACE') || ''; } catch { return ''; } })())})로만 결재해요${engine.cfg.aceCode === true ? ' (⚙ 코드 판정 켜짐: 분명한 경우 코드가 대신할 수 있음)' : ''}. ${esc((() => { try { return ftRule(undefined, Date.now(), aceCapOf(engine.cfg)); } catch { return ''; } })())}. 최근 7일 합계 ${won(Math.round(tw))}원. ${esc((() => { try { return csNote(undefined, { NOVA: engine.llm?.models?.('NOVA'), VIBE: engine.llm?.models?.('VIBE') }); } catch { return ''; } })())} <b>${esc((() => { try { return saveLine(); } catch { return ''; } })())}</b> 기찬(뉴스)에는 뉴스 검색 비용이 들어 있어요. 💾 캐시: 읽은 자료 중 캐시로 싸게(5~10% 값) 읽은 비율(최근 7일 · 오늘은 따로). 높을수록 아낌. 📅 는 하루 ${CACHE_LOW.perDay}번 안 되게 부르는 직원(수빈 일일 보고 등): 부르는 간격이 캐시 수명(최대 1시간)보다 길어 0%가 정상이에요. 📤 출력: 그 직원 비용 중 답·생각(출력) 값의 비율. 높으면 생각을 길게 하는 중. 💾 아낌: 오늘 캐시로 아낀 값(캐시를 안 썼을 때 대비 · 저장 웃돈을 뺀 추정)${(sv => sv ? ` · 오늘 합계 ≈${won(Math.round(sv))}원` : '')(Object.values(cacheT).reduce((s, o) => s + (o.sv || 0), 0))}. 📏 최대: 7일 동안 한 번에 보낸 가장 긴 입력(토큰). Haiku 는 10만(100K)을 넘으면 그 요청 값이 5배라 ⚠. 저장 (1시간 N%): 캐시 저장 중 1시간짜리(저장 값 2배 · 5분짜리는 1.25배) 비율. 📝 다인 교훈 · 🧑‍💼 승우 복기는 회의 비용과 따로 적어요 (하루 합계·예산엔 그대로 들어감).${(l => l.length ? `<br>⚠ 캐시가 거의 안 먹는 직원: <b>${esc(l.join(', '))}</b> (호출 ${CACHE_LOW.minN}번 넘게 ${CACHE_LOW.pct}% 미만 · 매번 다른 자료가 앞쪽에 있어 캐시가 깨지는 중일 수 있음 → 이 화면 캡처 주시면 고칠게요)` : '')(Object.entries(cache).filter(([, c]) => cacheLow(c)).map(([w]) => costName(w)))}</p>` : '<p class="empty">아직 AI 비용 기록이 없습니다.</p>';
  const ms = S.load('meetings', []).slice(-10).reverse();
  $('#meetings').innerHTML = ms.map((m, i) => `<button type="button" class="mt" data-m="${i}"><b>▶ ${esc(m.name || '회의')}${sidHtml(mTag(m.no), esc)} · ${esc({ BUY: '매수', HOLD: '관망', AVOID: '회피' }[m.decision] || m.decision || '')}</b><span>${new Date(m.at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} · ${m.lines.length}마디</span></button>`).join('') || '<p class="empty">아직 회의 기록이 없습니다.</p>';
  $('#meetings').querySelectorAll('[data-m]').forEach(b => b.onclick = () => replay(ms[+b.dataset.m]));
  { const el = $('#mrpcard'); if (el) { try { el.innerHTML = mrpCard(engine.cfg, esc, S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">리포트를 못 그렸어요: ${esc(e.message)}</p>`; } if (!el.dataset.on) { el.dataset.on = '1'; el.addEventListener('click', ev => { const b = ev.target?.closest?.('[data-mrp]'); if (b) mrpFile(b.dataset.mrp).catch(e => alert(`파일을 못 만들었어요: ${e.message}`)); }); } } } // 📑 v228.196 회의 리포트
  const mode = engine.cfg.mode, s = J.stats(mode);
  const pf = s.pf === Infinity ? '∞' : s.pf ?? '—';
  $('#stats').innerHTML = `<div class="grid3">
    <div><span>${ML(mode)} 거래</span><b>${s.n}회</b></div><div><span>승률</span><b>${s.winRate ?? '—'}%</b></div><div><span>손익비 PF</span><b>${pf}</b></div>
    <div><span>누적 손익</span><b class="${signCls(s.pnl)}">${won(s.pnl)}</b></div><div><span>최대 낙폭</span><b class="dn">${won(s.mdd)}</b></div><div><span>채점된 예측</span><b>${s.preds}</b></div></div>
    ${(nets => `<table class="sb"><tr><th>💰 진짜 손익</th><th>매매</th><th>AI 비용</th><th>순손익</th></tr>${nets.map(x => `<tr><td>${x.label}</td><td class="${signCls(x.pnl)}">${won(x.pnl)}</td><td class="dn">−${won(x.ai)}</td><td class="${signCls(x.net)}"><b>${won(x.net)}</b></td></tr>`).join('')}</table><p class="note">매매 손익(수수료 포함)에서 AI 비용까지 뺀 값입니다. AI 비용은 모든 모드 합계${mode !== 'live' ? ' (실전·가상 구분 없음)' : ''}.</p>`)(J.netPnl(mode, engine.ph().kst.date))}
    <p class="note">실전 전 점검: 가상 거래 30회 이상 ${s.n >= 30 ? '✓' : '✗'} · PF 1.2 이상 ${s.pf >= 1.2 ? '✓' : '✗'} · 누적 플러스 ${s.pnl > 0 ? '✓' : '✗'} · BUY 뒤 평균이 전체 평균보다 나음 ${s.avgBuy != null && s.avgAll != null && s.avgBuy > s.avgAll ? '✓' : '✗'}</p>`;
  const c = s.calib;
  $('#calib').innerHTML = `<div class="grid3"><div><span>확신 65 미만</span><b>${c.low.hit ?? '—'}%</b><span>${c.low.n}건</span></div><div><span>65~79</span><b>${c.mid.hit ?? '—'}%</b><span>${c.mid.n}건</span></div><div><span>80 이상</span><b>${c.high.hit ?? '—'}%</b><span>${c.high.n}건</span></div></div>
    <p class="note">${hz} 뒤 평균 수익률: BUY 의견 ${s.avgBuy ?? '—'}% · AVOID 의견 ${s.avgAvoid ?? '—'}% · 전체 후보 ${s.avgAll ?? '—'}%</p>`;
  const cc = J.confCalib(engine.cfg), cb = cc.buckets, cav = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
  $('#calib').innerHTML += `<p class="note">🎯 실제 거래 기준 (${ML(mode)} ${cc.n}건, 수수료 포함 평균): 기준 아래(맛보기) ${cav(cb.probe.avg)} · ${cc.base}~${cc.base + 9} ${cav(cb.mid.avg)} · ${cc.base + 10} 이상 ${cav(cb.high.avg)}<br>지금 매수 기준: <b>${cc.need}</b>${cc.adj ? ` (설정 ${cc.base}에서 ${cc.adj > 0 ? '+' : ''}${cc.adj})` : ''} · ${esc(cc.why)}</p>`;
  const zc = J.zenCard(engine.cfg), zr = (k, nm) => `<div><span>${nm}</span><b class="${signCls(zc[k].avg)}">${cav(zc[k].avg)}</b><span>${zc[k].n}건 · 비용보다 오름 ${zc[k].up ?? '—'}%</span></div>`;
  $('#zencard').innerHTML = zc.n ? `<div class="grid3">${zr('BUY', '매수 판정 뒤')}${zr('HOLD', '관망 판정 뒤')}${zr('AVOID', '회피 판정 뒤')}</div><p class="note">같은 회의 후보 전체 평균 ${cav(zc.all.avg)} (${zc.all.n}건) · 판정 ${zc.n}번 중 매수 아님 ${zc.noBuy}%${zc.forced.n ? `<br>⚖ 근거 없는 반대 → 매수로 바뀐 판정 ${zc.forced.n}건: 평균 ${cav(zc.forced.avg)}, 비용보다 오른 비율 ${zc.forced.up}%` : ''}<br>${esc(zc.verdict)}<br>${zenNoHtml()}</p>` : '<p class="empty">아직 채점된 판정이 없습니다. 회의 뒤 스캘핑은 1시간, 그 외는 4시간이 지나면 채점됩니다.</p>';
  const cs = confirmStats(), cof = confirmOff(), bt = beTuneFor(engine.cfg);
  $('#confirmcard').innerHTML = `<h3>⏳ 확인 매수</h3>` + (cs.n ? `<div class="grid3"><div><span>확인 매수 결과</span><b class="${signCls(cs.mine)}">${cav(cs.mine)}</b><span>${cs.n}건 (산 것 ${cs.buys} · 취소 ${cs.cancels})</span></div><div><span>바로 샀다면</span><b class="${signCls(cs.now)}">${cav(cs.now)}</b><span>같은 규칙</span></div><div><span>차이</span><b class="${signCls(cs.diff)}">${cav(cs.diff)}</b><span>취소해서 피한 손실 ${cs.cancelSaved}건</span></div></div>` : `<p class="empty">아직 채점된 확인 매수가 없습니다${cs.wait ? ` (채점 대기 ${cs.wait}건)` : ''}.</p>`)
    + `<p class="note">${cof?.until ? `⛔ ${esc(cof.why)} → ${new Date(cof.until).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', hourCycle: 'h23' })}까지 바로 사기` : cs.n < CONFIRM.minN ? `채점 ${cs.n}/${CONFIRM.minN}건 · 힘이 확실해서 확인 없이 산 것 ${cs.skipped}건` : cs.diff >= 0 ? '✓ 확인 매수가 바로 사기보다 나아요.' : '다음 판단 때 쉼'}</p>`
    + `<h3>🛟 본전 보호 시점: 지금 ${bt.r}R</h3><table class="sb"><tr><th>시점</th><th>평균</th><th>승률</th></tr>${bt.rows.map(x => `<tr${x.r === bt.r ? ' style="font-weight:bold"' : ''}><td>${x.r}R${x.r === 1 ? ' (예전)' : ''}</td><td class="${signCls(x.avg)}">${bt.n ? cav(x.avg) : '—'}</td><td>${bt.n ? x.win + '%' : '—'}</td></tr>`).join('')}</table><p class="note">${esc(bt.why)} (최근 ${bt.n}건을 1분봉으로 다시 돌린 값)</p>` + bePlusHtml();
  $('#chasecard').innerHTML = chaseHtml(); // 🪝
  $('#waitscorecard').innerHTML = waitHtml(); // ⏳ 대기 작전 채점
  $('#fastcard').innerHTML = fastHtml(); // ⚡ 빠른 돌파
  { const sh = surgeHtml(); $('#surgecard').innerHTML = sh.body; $('#surgen').textContent = sh.head; } // 🎯 놓친 급등
  const ts0 = tuneState(), tradeN = J.trades().filter(t => t.mode !== 'hand').length, left = Math.max(0, TUNE.every - (tradeN - (ts0.lastN || 0)));
  $('#tunecard').innerHTML = knobTable(ts0).map(g => `<h3>${esc(g.name)}</h3><table class="sb"><tr><th>기준</th><th>지금</th><th>처음</th></tr>${g.rows.map(r => `<tr${r.v !== r.def ? ' style="font-weight:bold"' : ''}><td>${esc(r.label)}</td><td>${r.v}${r.v !== r.def ? ' 🔧' : ''}</td><td class="muted">${r.def}</td></tr>`).join('')}</table>`).join('')
    + (ts0.last?.length ? `<p class="note">마지막 확인 ${esc(new Date(Date.parse(ts0.lastAt) + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))}<br>${ts0.last.map(x => `${esc(WHO_KO[x.who] || x.who)}: ${esc(x.why)}`).join('<br>')}</p>` : '')
    + (ts0.log?.length ? `<h3>바뀐 기록</h3>${ts0.log.slice(0, 8).map(l => `<div class="row"><span>${l.revert ? '↩' : '🔧'} ${esc(WHO_KO[l.who] || l.who)}</span><small>${esc(l.why)} <span class="muted">${esc(new Date(Date.parse(l.at) + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))}</span></small></div>`).join('')}` : '')
    + `<p class="note">다음 확인까지 거래 ${left}번 · 코드 손절·목표 다시 돌린 거래 ${exitTable().n}건${engine.cfg.autoTune === false ? ' · ⚙에서 꺼져 있음' : ''}</p><div class="btnrow"><button type="button" id="tune-reset">처음 기준으로 되돌리기</button></div>`;
  $('#tune-reset').onclick = () => { if (confirm('코드 직원 기준 숫자를 모두 처음 값으로 되돌릴까요?')) { resetTune(); renderRecord(); } };
  const dv = duelStats(), dc = (v, w, nm, sub) => `<div><span>${nm}</span><b class="${signCls(v)}">${cav(v)}</b><span>${sub}${w != null ? ` · 승률 ${w}%` : ''}</span></div>`;
  const tv = dv.team, won0 = n => Math.round(n || 0).toLocaleString();
  const teamHtml = tv.n ? `<h3>🏢 지금 팀 vs 코드 결재 팀 (회의 ${tv.n}번)</h3><div class="grid3">${dc(tv.teamSum, tv.teamWin, '👥 지금 팀 합계', `산 회의 ${tv.teamBuys}번`)}${dc(tv.codeSum, tv.codeWin, '🔢 코드 결재 팀 합계', `산 회의 ${tv.codeBuys}번`)}<div><span>아꼈을 AI 비용</span><b>${won0(tv.cost.sum)}원</b><span>회의당 ${won0(tv.cost.avg)}원</span></div></div>`
    + (tv.plan.n ? `<p class="note">📐 같은 코인 손절·목표만 비교 (${tv.plan.n}건): 코드 계획 ${cav(tv.plan.team)} vs 시완 계획(코드) ${cav(tv.plan.code)}</p>` : '')
    + `<p class="note">${tv.n >= 20 ? (tv.codeSum >= tv.teamSum ? '✓ 코드 결재 팀이 지금 팀보다 같거나 나아요. 토론·판정·계획·리스크·최종을 코드로 바꿔도 될 만해요.' : '△ 지금 팀이 코드 결재 팀보다 나아요. AI 토론이 값을 하고 있어요.') : '회의 20번부터 판단해요.'} 합계 = 회의마다 산 거래의 % (안 샀으면 0)를 더한 값.</p>` : '';
  $('#duelcard').innerHTML = teamHtml + (dv.bought.n || dv.skipped.n ? `<h3>AI가 산 회의 ${dv.bought.n}번</h3><div class="grid3">${dc(dv.bought.ai, dv.bought.aiWin, '🤖 AI가 고른 코인', '실제 고른 것')}${dc(dv.bought.code, dv.bought.codeWin, '🔢 코드 1등이었다면', '같은 출구 규칙')}<div><span>둘이 다를 때</span><b>${dv.bought.aiBetter}:${dv.bought.codeBetter}</b><span>AI 승:코드 승 (같은 코인 ${dv.bought.same})</span></div></div>`
    + `<h3>AI가 안 산 회의 중 코드 1등이 기준 넘음 ${dv.skipped.n}번</h3><div class="grid3">${dc(dv.skipped.code, dv.skipped.codeWin, '🔢 코드 1등을 샀다면', '1시간 안')}${dc(0, null, '💤 안 삼 (현금)', '그대로 둠')}<div><span>채점 대기</span><b>${dv.wait}</b><span>회의</span></div></div>`
    + `<p class="note">${dv.bought.n >= 20 ? (dv.bought.ai >= dv.bought.code ? '✓ AI가 코드 1등보다 잘 고르고 있어요.' : '△ 코드 1등을 그냥 샀으면 더 나았어요. AI 고르기를 다시 볼 때예요.') : 'AI가 산 회의 20번부터 판단해요.'}${dv.skipped.n >= 20 ? (dv.skipped.code > 0 ? ' · AI가 거른 코드 1등이 평균 이득이었어요 (너무 깐깐할 수 있음).' : ' · ✓ AI가 거른 코드 1등은 평균 손해였어요 (잘 거름).') : ''}</p>`
    : `<p class="empty">아직 채점된 회의가 없습니다${dv.wait ? ` (채점 대기 ${dv.wait}회의)` : ''}. 회의 1시간 뒤 채점됩니다.</p>`);
  renderBacktest(); renderAutopsy(); renderProtect();
  { const el = $('#wrongcard'); if (el) { try { el.innerHTML = wrongCard(Date.now(), undefined, esc); } catch (e) { el.innerHTML = `<p class="empty">틀린 수정 오답노트를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📕 v189
  { const el = $('#funnelcard'); if (el) { try { el.innerHTML = fnCard(engine.fnS?.(), Date.now(), esc, `<p class="note">${esc(clText(engine.cfg))}</p><p class="note">${esc(staleText(engine.cfg))}</p>` + allinHtml(engine.cfg, Date.now(), esc) /* 🚀 */); } catch (e) { el.innerHTML = `<p class="empty">매수 깔때기를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📉 v202
  { const el = $('#sucard'); if (el) { try { el.innerHTML = suCard(engine.cfg, J.trades(), J.preds(), undefined, esc); } catch (e) { el.innerHTML = `<p class="empty">차트 자리 성적을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📐 v195
  { const el = $('#susubs'); if (el && !el.querySelector('details[open]')) { try { el.innerHTML = suSubs(undefined, esc, J.trades(), engine.cfg?.mode); } catch { el.innerHTML = ''; } } if (el && !el.dataset.on) { el.dataset.on = '1'; el.addEventListener('toggle', ev => suSubOpen(ev.target), true); } } // 📐 v196 펼친 카드가 있으면 다시 안 그림
  { const el = $('#cscard'); if (el) { try { el.innerHTML = csCard(engine.cfg, J.trades(), csLog(), undefined, esc); } catch (e) { el.innerHTML = `<p class="empty">차트 신호 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // ⚡ v205
  { const el = $('#yrcard'); if (el) { try { el.innerHTML = yrCard(engine.cfg, Date.now(), engine.yrCache?.idx ? engine.yrCache.usage() : null, undefined, esc); } catch (e) { el.innerHTML = `<p class="empty">1년 시험 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📈 v189
  renderJobs(); renderChief(); // 📋 · 🧑‍💼
  { const el = $('#desklog'); if (el) { try { el.innerHTML = deskLogHtml({ cfg: engine.cfg, trades: J.trades(), esc }); } catch (e) { el.innerHTML = `<p class="empty">전담 일지를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎯 v212
  try { mountV201(engine, esc, $); } catch { /* 🔬📊🛡 v201 */ }
  renderNews(); // 📰
  renderTheme(); // 🧩
  renderTaroPromo(); // 📈
  renderNum(); // 🧮
  renderInsp(); // 🔍
  renderTalk(); // 🗣 v171
  renderGr(); // 🗣 v220
  renderNums2(); // 📊
  renderRescue(); renderShort(); // 🔍 구조 매수 · 🩳 그림자 숏
  renderBar(); // 📏 기준 점수 검사 · 🛑 통과 구간 브레이크
  renderV173(); // 💱 · 🕒
  renderV175(); // 🌏📅💸🔭✖ v175
  renderLevers(); // 📋 v176
  { const el = $('#rccard'); if (el) { try { el.innerHTML = rcCardHtml(S.srvView() ? engine.st?.rcView : rcIn(rcSlim(rcViewC(engine.cfg, Date.now(), { trades: J.trades() }), 64000)), esc); rcWire(el); } catch (e) { el.innerHTML = `<p class="empty">루트별 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 👥 v228.119
  { const el = $('#lmcard'); if (el) { try { el.innerHTML = lmCardHtml(lmNow(), esc); } catch (e) { el.innerHTML = `<p class="empty">연구소 메모를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📌 v228.125
  { const el = $('#sscard'); if (el) { try { el.innerHTML = ssCardHtml(S.srvView() ? engine.st?.ssView : ssViewC(Date.now()), esc); } catch (e) { el.innerHTML = `<p class="empty">AI 자리 쪼개 보기를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🔬 v228.120
  { const el = $('#sfxcard'); if (el) { try { el.innerHTML = sfxCard(engine.cfg, esc, S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">점수 다시 맞추기를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🧭 v228.202
  { const el = $('#stkscore'); if (el) { try { const sv = viewer?.on ? stkSvNow() : null; el.innerHTML = ssCard(viewer?.on ? sv?.sc || null : ssBuild(S.load), viewer?.on ? sv?.yjs?.swing || null : yjsCardView(), esc); } catch (e) { el.innerHTML = `<p class="empty">주식 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📊 v228.209
  { const el = $('#tgtup'); if (el) { try { el.innerHTML = tuCard(S.srvView?.() ? engine.st?.tu || null : tuIn(tuSum(engine.cfg)), esc); } catch (e) { el.innerHTML = `<p class="empty">목표 올리기 연습을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎯 v228.218
  { const el = $('#riskwhy'); if (el) { try { el.innerHTML = rwCard(J.preds(), engine.cfg, esc); } catch (e) { el.innerHTML = `<p class="empty">막은 이유를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🧱 v228.208
  { const el = $('#yjguard'); if (el) { try { el.innerHTML = yfCard(engine.cfg, J.trades(), esc) + ybCard(S.srvView?.() ? engine.st?.yb || null : ybIn(ybSum(engine.cfg, J.trades()))) + ygCard2(engine.cfg, J.trades()) + yjRepCard(J.trades(), esc) + prCard(J.trades(), engine.cfg.mode); } catch (e) { el.innerHTML = `<p class="empty">유진 안전 보완을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🛟 v228.204
  { const el = $('#yjscore'); if (el) { try { let sw = null; try { sw = (yjsEng ? yjsEng.view() : viewer?.on ? stkSvNow()?.yjs : null)?.swing || null; } catch { sw = null; } el.innerHTML = yscCard(engine.cfg, J.trades(), pbView0(), { esc, srv: S.srvView(), sw }); } catch (e) { el.innerHTML = `<p class="empty">유진 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🏫 v228.201
  stuDraw(); // 📚 v228.212
  { const el = $('#yjlcard'); if (el) { try { el.innerHTML = ylCardHtml(ylNowView(), esc); ylWire(el); } catch (e) { el.innerHTML = `<p class="empty">유진 손절 공부를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎯 v228.111
  { const el = $('#tkcard'); if (el) { try { el.innerHTML = tkHtml(tkNowView(), esc); } catch (e) { el.innerHTML = `<p class="empty">기술별 매수 길을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📐 v228.108
  { const el = $('#pbcard'); if (el) { try { el.innerHTML = pbHtml(pbView0(), Date.now()); } catch (e) { el.innerHTML = `<p class="empty">연습 중인 길을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🧪 v228.92
  { const el = $('#hrcard'); if (el) { try { const sv = S.srvView(); el.innerHTML = hrCardHtml(sv ? engine.st?.lb2View?.hr : hrSum(engine.cfg), esc); } catch (e) { el.innerHTML = `<p class="empty">사고 보고를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🧯 v228.82 하람 사고 보고 (최근 30개)
  { const el = $('#edcard'); if (el) { try { el.innerHTML = edCardHtml(S.srvView() ? engine.st?.edView : edSumC(engine.cfg), esc); } catch (e) { el.innerHTML = `<p class="empty">매수 직후 진단을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🩺 v228.89 매수 직후 진단
  { const el = $('#xwcard'); if (el) { try { el.innerHTML = ewCardHtml(S.srvView() ? engine.st?.xwView : ewSumC(engine.cfg), esc); } catch (e) { el.innerHTML = `<p class="empty">누가 팔았나를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🧑‍⚖ v228.69 누가 팔았나
  { const el = $('#mrcard'); if (el) { try { el.innerHTML = mrCardHtml(J.trades(), engine.cfg, Date.now(), esc); } catch (e) { el.innerHTML = `<p class="empty">월간 손익표를 못 그렸어요: ${esc(e.message)}</p>`; } if (!el.dataset.on) { el.dataset.on = '1'; el.addEventListener('click', ev => { const b = ev.target?.closest?.('#mr-now,#mr-pick'); if (!b) return; try { const ym = b.id === 'mr-now' ? kstYm(Date.now()) : String($('#mr-month')?.value || ''); if (!/^\d{4}-\d{2}$/.test(ym)) return; mrDownload(document, mrBuild(J.trades(), ym, { mode: engine.cfg.mode === 'dry' || !engine.cfg.mode ? 'dry' : 'live', fee: +engine.cfg.feePct || 0.04, cfg: engine.cfg }), engine.cfg); } catch (e2) { alert(`표를 못 만들었어요: ${e2.message}`); } }); } } } // 📅 v228.69 월간 손익표
  { const el = $('#upscard'); if (el) { try { el.innerHTML = upsCard(upsNow()); } catch (e) { el.innerHTML = `<p class="empty">업비트 그림자 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🏯 v228.x
  { const el = $('#dgcard'); if (el) { try { el.innerHTML = dgCard(dgNow()); } catch (e) { el.innerHTML = `<p class="empty">유진 단골 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎯 v228.x
  { const el = $('#sgcard'); if (el) { try { el.innerHTML = skCard(skView(), S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">강한 코인 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 💪🎯 v228.91
  { const el = $('#mbcard'); if (el) { try { el.innerHTML = mbCard(mbNow(), S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">매수 늘리기 표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🛒 v228.106
  { const el = $('#amcard'); if (el) { try { el.innerHTML = amCard(amNow(), S.srvView()) + adCard(adNow(), S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">승우 매수 늘리기 표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 👔 v228.111
  { const el = $('#rlcard'); if (el) { try { el.innerHTML = rlCard(rlNow(), S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">리스크팀 규칙 성적을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🛡 v228.99
  { const el = $('#m3card'); if (el) { try { el.innerHTML = m3Card(S.srvView() ? engine.st.m3 || null : m3In(m3Sum(engine.cfg, Date.now(), { trades: J.trades() })), esc); } catch (e) { el.innerHTML = `<p class="empty">회의 매수 늘리기 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 👔 v228.x
  { const el = $('#sbrow'); if (el) { try { const t = Date.now(); if (S.srvView?.() || t - sbC.t > 10e3) sbC = { t, v: S.srvView?.() ? engine.st?.sb || null : sbIn(sbSum(engine.cfg, t, { trades: J.trades() })) }; const h = esc(sbLine(sbC.v)); if (el.innerHTML !== h) el.innerHTML = h; } catch { /* 한 줄만 */ } } } // 🏅 v228.x
  { const el = $('#dprow'); if (el) { try { const t = Date.now(); if (S.srvView?.() || t - dpC.t > 10e3) dpC = { t, v: S.srvView?.() ? engine.st?.dp || null : dpIn(dpSum(engine.cfg, t, { trades: J.trades() })) }; const h = esc(dpLine(dpC.v)); if (el.innerHTML !== h) el.innerHTML = h; } catch { /* 한 줄만 */ } } } // 🏅 v228.175
  { const el = $('#mfcard'); if (el) { try { const ab0 = abNow(); el.innerHTML = mfCard(mfNow(true)) + s4Card(s4Now()) + (ab0 ? `<p class="note">${esc(abFunnel(ab0))}</p>` : ''); } catch (e) { el.innerHTML = `<p class="empty">회의 매수 깔때기를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🛎 v228.x
  { const el = $('#alcard'); if (el) { try { el.innerHTML = alCard(alNow(), esc); } catch (e) { el.innerHTML = `<p class="empty">승우 결재 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📈 v228.x
  { const el = $('#abcard'); if (el) { try { el.innerHTML = abCard(abNow()) + wfCard(wfNow()) + agCard(agNow()) + tdCard(tdNowV()) + mtCard(mtNow()); } catch (e) { el.innerHTML = `<p class="empty">회의 관문 현황을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🔎 v228.x
  { const el = $('#lccard'); if (el) { try { el.innerHTML = lcCard(engine.cfg, Date.now(), S.srvView() ? engine.st.lcb : null, S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">확신도 막힌 매수 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎚 v228.x
  { const el = $('#hbcard'); if (el) { try { el.innerHTML = hbCard(engine.cfg, Date.now(), S.srvView() ? engine.st.hb : null, S.srvView()); } catch (e) { el.innerHTML = `<p class="empty">관망 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🔭🧱 v228.89
  { const el = $('#tfcard'); if (el) { try { el.innerHTML = tfCard(tfNow(), esc); } catch (e) { el.innerHTML = `<p class="empty">목표가 맞추기를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎯 v228.91
  { const el = $('#diagcard'); if (el) { try { el.innerHTML = scoreDiagCard(J.preds(), { esc, nameOf, ngLive: (() => { try { return ngpLoad().live; } catch { return false; } })(), wfLine: wr => wfDiagLine(wr, engine.cfg, nameOf), zcLine: () => zcDiagLine(S.srvView?.() ? zcIn(engine.st?.zc) : zcSum(engine.cfg, Date.now(), { trades: J.trades() }), nameOf) }); } catch (e) { el.innerHTML = `<p class="empty">점수 진단을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📉 v214
  { const el = $('#cngcard'); if (el) { try { el.innerHTML = cnGaugeCard(J.preds(), { cfg: engine.cfg, esc, nameOf }); } catch (e) { el.innerHTML = `<p class="empty">합의 몫 눈금 점검을 못 그렸어요: ${esc(e.message)}</p>`; } } } // 📏 v223
  { const el = $('#evcard'); if (el) { try { el.innerHTML = evCard(engine.cfg, Date.now()); } catch (e) { el.innerHTML = `<p class="empty">기대 수익 관문 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🎯 v179
  { const el = $('#bigcard'); if (el) { try { el.innerHTML = bigCard({ cfg: engine.cfg, names: engine.names || {}, req: engine.bigReqN?.() || 0 }) + dcaCard({ cfg: engine.cfg }) + sspCard({ cfg: engine.cfg }); } catch (e) { el.innerHTML = `<p class="empty">큰 코인 4시간 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🐘 v186
  { const el = $('#tncard'); if (el) { try { el.innerHTML = tnCard(engine.cfg, Date.now()); } catch (e) { el.innerHTML = `<p class="empty">알고리즘 토너먼트 카드를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🏆 v180
  renderDebate(); // 🗣
  renderDebcon(); // 🔄 v228.46
  { const el = $('#zocard'); if (el) { try { el.innerHTML = zoCard(J.preds(), engine.cfg); } catch (e) { el.innerHTML = `<p class="empty">다인 성적표를 못 그렸어요: ${esc(e.message)}</p>`; } } } // 🧑‍⚖️ v191
  const gwOf = kk => (S.srvView() && engine.st?.gwView?.[kk]) || { sp: spreadMaxOf(undefined, roundTripPct(engine.cfg), kk).why, why: gateLimits(undefined, roundTripPct(engine.cfg), kk).why }; // 🔓 v228.89 ☁️ 서버 보기면 서버 문턱의 기준 문장
  const ugAll = ['upbit', 'binance', 'breakout'].map(k => [k, upGateStats(undefined, roundTripPct(engine.cfg), k)]), ugc = (x, nm) => `<div><span>${nm}</span><b class="${signCls(x.avg)}">${cav(x.avg)}</b><span>${x.n}건 · 호가·비용 빼고 남음 ${x.up ?? '—'}%${x.raw != null && x.raw !== x.avg ? ` · 체결가로는 ${cav(x.raw)}` : ''}</span></div>`;
  $('#upgatecard').innerHTML = ugAll.map(([kk, ug]) => `<h3>${{ upbit: '📈 업비트 선행', binance: '🌏 바이낸스 선행' }[kk] || '⚡ 박스 돌파'}</h3>` + wideLine(kk) + (kk === 'upbit' ? (() => { try { return ubCard(undefined, roundTripPct(engine.cfg), engine.cfg); } catch { return ''; } })() : '') + (ug.pass.n + ug.block.n ? `<div class="grid3">${ugc(ug.pass, '통과 → 30분 뒤')}${ugc(ug.block, '막음 → 30분 뒤')}<div><span>채점 대기</span><b>${ug.wait}</b><span>건</span></div></div>`
    + (ug.reasons.length ? `<table class="sb"><tr><th>막은 이유</th><th>횟수</th><th>30분 뒤 (호가 뺌)</th></tr>${ug.reasons.map(x => `<tr><td>${esc(TAG_KO[x.k] || x.k)}</td><td>${x.n}</td><td class="${signCls(x.avg)}">${cav(x.avg)}</td></tr>`).join('')}</table>` : '')
    + `<p class="note">${ug.pass.n >= 10 && ug.block.n >= 10 ? (ug.block.avg < ug.pass.avg ? '✓ 막은 신호가 더 덜 올랐어요. 문턱이 제 역할을 해요.' : '△ 막은 신호가 오히려 더 올랐어요. 문턱이 좋은 신호를 놓치고 있을 수 있어요.') : '통과·막음 각각 10건부터 판단해요.'}<br>💱 호가 차이 기준: ${esc(gwOf(kk).sp)}<br>🔓 결과로 풀린 기준: ${(w => w.length ? esc(w.join(' · ')) : '아직 없음 (그 이유 하나로만 막힌 신호가 15건 넘게 쌓이고, 비용 빼고도 플러스면 한 칸씩 풀림)')(gwOf(kk).why)}${kk === 'binance' ? (() => { try { const l = noiseRelLine(S.srvView() ? engine.st?.nrView : noiseRelOf(undefined, roundTripPct(engine.cfg), 'binance')); return l ? `<br>${esc(l)}` : ''; } catch { return ''; } })() : ''}</p>`
    : `<p class="empty">아직 채점된 신호가 없습니다${ug.wait ? ` (채점 대기 ${ug.wait}건)` : ''}.</p>`)).join('');
  const rv = reviewState(), rl = allRules().filter(r => r.status !== 'dropped'), last = rv.log?.find(x => !x.skipped), skip = rv.log?.[0]?.skipped ? rv.log[0] : null, waitN = newTrades(rv).length; // 💤 skip: 승우 안 부르고 건너뛴 복기
  const RK = { add: '✅', watch: '👀', drop: '🗑', reject: '✗' };
  $('#reviewcard').innerHTML = (last ? `<p><b>마지막 복기</b> <small class="muted">${esc(new Date(Date.parse(last.at) + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))} · 거래 ${last.n}건</small><br>${esc(koNames(last.summary))}</p>${[...last.applied, ...last.dropped.map(x => ({ ...x, k: 'drop' }))].map(x => `<div class="row"><span>${RK[x.k] || ''} ${esc(nameOf(x.agent))}</span><small>${esc(koNames(x.text))}${x.why ? ` <span class="muted">(${esc(koNames(x.why))})</span>` : ''}</small></div>`).join('')}` : `<p class="empty">아직 복기 회의 전입니다.</p>`)
    + (skip ? `<p class="note">💤 ${esc(new Date(Date.parse(skip.at) + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))} · 새 거래 ${skip.n}건: ${esc(skip.summary)}</p>` : '')
    + (rl.length ? `<h3>직원 수칙</h3>${rl.map(r => `<div class="row"><span>${r.status === 'active' ? '✅' : '👀'} ${esc(nameOf(r.agent))}</span><small>${esc(koNames(r.text))} <span class="muted">(${esc(koNames(r.label))} · ${esc(koNames(r.check || ''))})</span></small></div>`).join('')}` : '')
    + `<p class="note">다음 복기까지 새 거래 ${waitN}/${REVIEW.every}건${engine.cfg.review === false ? ' · ⚙에서 꺼져 있음' : ''}.</p>`;
  const bd = J.scoreBands(engine.cfg), br = (k, nm) => `<div><span>${nm}</span><b class="${signCls(bd[k].avg)}">${cav(bd[k].avg)}</b><span>${bd[k].n}건 · 비용보다 오름 ${bd[k].up ?? '—'}%</span></div>`;
  $('#bandcard').innerHTML = bd.n ? `<div class="grid3">${br('weak', '기준 미달')}${br('pass', `기준~+${J.STRONG.margin}`)}${br('strong', `+${J.STRONG.margin} 이상 ⭐`)}</div><p class="note">${{ few: `🎯 점수를 믿을 만한지는 기준 위·아래 각각 20건부터 판단해요 (지금 ${bd.above.n} / ${bd.weak.n}건).`,
    good: `🎯 ✓ 기준을 넘은 후보가 미달보다 ${cav(bd.gap)} 더 올랐어요. 토론 전 점수를 믿을 만해요.`,
    flat: `🎯 △ 기준을 넘어도 미달과 결과가 비슷해요 (차이 ${cav(bd.gap)}). 점수만으로는 못 가려내니 토론·판정이 중요해요.`,
    bad: `🎯 ✗ 기준을 넘은 후보가 오히려 덜 올랐어요 (차이 ${cav(bd.gap)}). 아래 🎓 직원 순위 실력에서 누가 거꾸로 맞히는지 보세요 (이 표는 시점이 섞여 시장 흐름도 섞여 있어요).` }[bd.trust]}${bd.r != null ? `<br>점수↔수익 상관 ${bd.r} (0이면 무관, 코인에선 0.1만 넘어도 쓸 만한 편) · 채점 ${bd.n}건` : ''}<br>${J.starLines(engine.cfg, bd).map(esc).join('<br>')}${(() => { try { return !bd.off && engine.cfg.strongBonus !== false && !starGate(engine.cfg, true) ? `<br>${esc('⭐ 가산점 꺼짐 잠금 (📏 두 번째 검사 · 기록 탭 📏 기준 점수 검사 카드) → ⭐ 전용 기능도 쉼')}` : ''; } catch { return ''; } })()}</p>${xrHtml()}${rankHtml()}${tutorHtml()}` : '<p class="empty">아직 점수가 기록된 회의가 채점되지 않았습니다 (스캘핑은 회의 1시간 뒤 채점).</p>';
  const hc = J.hodlCompare(engine.hodlEq(), engine.prices['KRW-BTC'] || engine.st.watch?.btc);
  $('#hodlcard').innerHTML = hc ? `<div class="grid3"><div><span>내 자산</span><b class="${signCls(hc.myPct)}">${cav(hc.myPct)}</b><span>${won(hc.eq0)} → ${won(hc.eqNow)}</span></div><div><span>비트코인만</span><b class="${signCls(hc.btcPct)}">${cav(hc.btcPct)}</b><span>지금이면 ${won(hc.hodl)}</span></div><div><span>차이</span><b class="${signCls(hc.diff)}">${won(hc.diff)}</b><span>${hc.diff >= 0 ? '스캘핑이 이김' : '존버가 이김'}</span></div></div><p class="note">기준: ${esc(new Date(Date.parse(hc.since) + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '))} (${esc(ML(hc.mode))})</p>` : '<p class="empty">첫 분석 때 기준을 잡아요.</p>';
  const qs = J.quickStops(mode);
  $('#quickcard').innerHTML = qs.all.n ? `<p class="note">전체 ${qs.all.n}건 중 10분 안 손절 ${qs.all.q}건 (${qs.all.rate}%)</p><table class="sb"><tr><th>살 때 상황</th><th>건수</th><th>10분 안 손절</th><th>평균</th></tr>${qs.rows.map(r => `<tr><td>${r.danger ? '⚠ ' : ''}${esc(r.label)}</td><td>${r.n}</td><td>${r.rate ?? '—'}%</td><td class="${signCls(r.avg)}">${cav(r.avg)}</td></tr>`).join('')}</table>${qs.danger.length ? `<p class="note">⚠ 이 상황에서 살 땐 절반 크기${engine.cfg.dangerSize === false ? ' (⚙에서 꺼짐)' : ''}</p>` : ''}` : '<p class="empty">아직 거래가 없습니다.</p>';
  const es = J.entryStats(mode), autoOn = engine.cfg.entryAuto !== false;
  $('#entrycard').innerHTML = (es.length ? `<table class="sb"><tr><th>유형</th><th>횟수</th><th>승률</th><th>평균</th><th>합계</th></tr>${es.map(x => `<tr><td>${esc(x.label)}<br><small class="muted">${x.offUntil ? `⛔ ${new Date(x.offUntil).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', hourCycle: 'h23' })}까지 쉼${x.ghostN ? ` (쉬는 동안 막힌 ${x.ghostN}건, 샀다면 평균 ${x.ghostAvg > 0 ? '+' : ''}${x.ghostAvg}%)` : ''} <button type="button" class="mini" data-entry-on="${esc(x.k)}">다시 켜기</button>` : !x.auto ? '끄지 않음' : !autoOn ? '자동 끄기 꺼짐' : x.judgedN < J.ENTRY.minN ? `채점 ${x.judgedN}/${J.ENTRY.minN}` : !(x.judgedT < J.ENTRY.offT) ? '✓ 유지' : '다음 판단 때 쉼'}</small></td><td>${x.n}</td><td>${x.win}%</td><td class="${signCls(x.avg)}">${cav(x.avg)}</td><td class="${signCls(x.pnl)}">${won(x.pnl)}</td></tr>`).join('')}</table>` : '<p class="empty">아직 거래가 없습니다. 이제부터 사는 거래마다 유형이 기록됩니다.</p>') + wideTrades(mode); // 📡
  const ex = J.exitStats(mode);
  $('#exitcard').innerHTML = ex.length ? `<table class="sb"><tr><th>이유</th><th>횟수</th><th>승률</th><th>평균</th><th>합계</th></tr>${ex.map(x => `<tr><td>${esc(EXIT_LABEL[x.why] || x.why)}<br><small class="muted">평균 ${x.hold}분 보유</small></td><td>${x.n}</td><td>${x.win}%</td><td class="${signCls(x.avg)}">${cav(x.avg)}</td><td class="${signCls(x.pnl)}">${won(x.pnl)}</td></tr>`).join('')}</table>${(() => { const c = ex.find(x => x.why === 'scalptime'); return c && c.n >= 8 && c.avg < 0 ? `<p class="note">💡 20분 점검 정리가 ${c.n}번 평균 ${c.avg}%예요. 작은 손실이 쌓이고 있으니 점검 기준(지금은 손실일 때만 정리)이나 점검 시간을 바꿔 볼 때예요.</p>` : ''; })()}${(() => { const b = ex.find(x => x.why === 'bestop'); return b && b.n >= 5 && b.avg < 0 ? `<p class="note">🛟 본전 손절 ${b.n}번 평균 ${b.avg}%: 손절 매도가 밀려 '본전'이 작은 손실이 돼요. ⚙ 정직한 본전선(BE+)이 그림자 채점 뒤 고쳐요.</p>` : ''; })()}` : '<p class="empty">아직 거래가 없습니다.</p>';
  const sl = J.slipStats(), sp3 = v => (v > 0 ? '+' : '') + v + '%';
  $('#slipcard').innerHTML = sl.all ? `<div class="grid3"><div><span>전체 평균</span><b>${sp3(sl.all.avg)}</b><span>${sl.all.n}건 · 최악 ${sp3(sl.all.worst)}</span></div><div><span>살 때</span><b>${sl.buy ? sp3(sl.buy.avg) : '—'}</b><span>${sl.buy?.n || 0}건</span></div><div><span>팔 때</span><b>${sl.sell ? sp3(sl.sell.avg) : '—'}</b><span>${sl.sell?.n || 0}건</span></div></div>`
    + sl.coins.map(c => `<div class="row"><span>${esc(c.m.replace('KRW-', ''))} <small class="muted">${c.n}건</small></span><b>${sp3(c.avg)} <small class="muted">계산엔 ${J.slipPct({ ...engine.cfg, mode: 'live' }, c.m)}%</small></b></div>`).join('')
    + `<p class="note">손절로 팔 때는 손절선 가격과 비교하므로 급락 때 크게 나올 수 있어요. 유리하게 체결된 건 0으로 쳐서 보수적으로 계산합니다.</p>`
    : `<p class="empty">아직 실전 체결 기록이 없습니다. 5건이 쌓일 때까지는 설정값 ${engine.cfg.slippagePct}% + 호가 차이로 계산합니다.</p>`;
  const mst = J.measureStats(mode), mr = (label, g) => `<tr><td>${label}</td><td>${g.n}</td><td class="${signCls(g.avg)}">${cav(g.avg)}</td></tr>`, [m1, m2] = J.MEAS.spCut, mc = J.MEAS.driftCut;
  $('#measbox').classList.toggle('hide', !mst.show); // 📏 새 기록이 있는 거래가 10건 넘을 때만
  $('#meascard').innerHTML = mst.show ? `<table class="sb"><tr><th>호가 차이 ÷ 손절 폭</th><th>건수</th><th>평균</th></tr>${mr(`${m1} 미만`, mst.sp[0])}${mr(`${m1}~${m2}`, mst.sp[1])}${mr(`${m2} 넘음`, mst.sp[2])}</table>`
    + `<table class="sb"><tr><th>회의 가격 → 산 값 ÷ 손절 폭</th><th>건수</th><th>평균</th></tr>${mr(`많이 내려서 삼 (−${mc}배 이하)`, mst.drift[0])}${mr(`비슷 (±${mc}배 안)`, mst.drift[1])}${mr(`많이 올라서 삼 (+${mc}배 이상)`, mst.drift[2])}</table>`
    + `<p class="note">추적 손절 · 더 들고 가기로 판 ${mst.give.n}건: 최고가에서 판 값까지 반납 (산 값 대비) — 빠른 감시 최고가 기준 ${mst.give.ws ?? '—'}% · 5초 점검 최고가 기준 ${mst.give.tick ?? '—'}%. 거래 ${mst.n}건 기준 · 평균은 수수료 포함.</p>`
    + (mst.stops.n ? `<p class="note">🚨 손절류 매도 ${mst.stops.n}건: 신호 → 체결 평균 ${mst.stops.lag ?? '—'}초 (최대 ${mst.stops.lagMax ?? '—'}초 · ${J.MEAS.slowS}초 넘은 것 ${mst.stops.slow}건) · 손절선보다 평균 ${mst.stops.over ?? '—'}% 아래서 팔림 (최악 ${mst.stops.overMax ?? '—'}%)</p>` : '') : '';
  $('#meascard').insertAdjacentHTML('beforeend', gateLines()); // 📏 · ⏱ 지금 켜졌나 · 유령 · 짝 채점
  $('#meascard').insertAdjacentHTML('beforeend', storeLine()); $('#measbox').classList.remove('hide'); // 💾 저장 공간 줄은 늘 보임 (스크린숏으로 확인)
  const allL = J.lessons(), ls = allL.slice(-15).reverse();
  const lsc = J.lessonScores(), lbase = J.tradeAvg();
  $('#lessons').innerHTML = ls.map(l => {
    const n = J.lessonSupport(l, allL.filter(o => (o.agent || null) === (l.agent || null))), g = J.lessonGrade(l, lsc, lbase);
    const sc = g.retired ? ` · <b style="color:#e66">🪦 은퇴 (${g.n}번 적용 · 평균 ${g.avg}%)</b>` : g.n ? ` · 🧪 ${g.n}번 적용 · 평균 ${g.avg >= 0 ? '+' : ''}${g.avg}%` : '';
    return `<div class="row"${g.retired ? ' style="opacity:.55"' : ''}><span><b>${l.agent ? esc(nameOf(l.agent)) + ' · ' : ''}${esc(l.market.replace('KRW-', ''))}</b> <span class="muted">${esc(l.date)} · ${esc(l.outcome)} · ${n >= J.LESSON_FIRM ? `반복 확인 ${n}회` : '참고(한두 번)'}${sc}</span><br>${esc(koNames(l.text))}</span></div>`;
  }).join('') || '<p class="empty">아직 교훈이 없습니다.</p>';
}

// 🧪 반등 전략 테스트 결과
const RB_VERDICT = { few: '표본이 15건보다 적어 판단할 수 없어요. 며칠 뒤 다시 돌려 보세요.', promising: '✓ 가능성 있어요: 평균이 플러스이고, 앞·뒤 절반 모두 플러스이고, 아무 때나 산 것보다 나아요. 실제로 넣기 전에 며칠 더 테스트해 봐요.', no: '✗ 지금 규칙으로는 효과가 없어요. 실전에 넣지 않는 게 맞아요.' };
function renderRebound() {
  const r = S.load('rebound', null), el = $('#rebound'); if (!el) return;
  if (!r) { el.innerHTML = '<p class="empty">아직 테스트하지 않았습니다.</p>'; return; }
  const p = v => (v > 0 ? '+' : '') + v + '%';
  const box = (h, s) => `<h3>${h}</h3><div class="grid3"><div><span>거래</span><b>${s.n}회</b><span>승률 ${s.winRate}%</span></div><div><span>1회 평균</span><b class="${signCls(s.avgPct)}">${p(s.avgPct)}</b><span>아무 때나 ${p(s.baseAvg)}</span></div><div><span>합계</span><b class="${signCls(s.sumPct)}">${p(s.sumPct)}</b><span>최대 낙폭 ${p(s.maxDDPct)}</span></div></div><p class="note">앞 절반 ${p(s.firstAvg)} · 뒤 절반 ${p(s.secondAvg)} · 목표 ${s.why.target} / 손절 ${s.why.stop} / 시간 ${s.why.time} / 반납 ${s.why.cutoff}<br>${RB_VERDICT[s.verdict]}</p>`;
  el.innerHTML = `<p class="note">${esc(r.from.slice(5, 16).replace('T', ' '))} ~ ${esc(r.to.slice(5, 16).replace('T', ' '))} · 코인 ${r.coins}개 · ${new Date(r.at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} 테스트</p>`
    + box('근무 시간에만 (실제로 쓸 수 있는 것)', r.inHours) + box('하루 종일 (표본 늘려 보기)', r.allDay)
    + (r.byCoin.length ? `<p class="note">코인별(하루 종일): ${r.byCoin.slice(0, 8).map(x => `${esc(x.name)} ${x.n}회 ${p(x.avgPct)}`).join(' · ')}</p>` : '');
}
$('#rb-run')?.addEventListener('click', async e => {
  const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
  try {
    const r = await runReboundTest(bithumbFor(S.settings(), {}), engine.cfg, { onProgress: (i, n, name) => { b.textContent = `테스트 중… ${i + 1}/${n} ${name}`; } });
    S.save('rebound', r); renderRebound();
  } catch (err) { $('#rebound').innerHTML = `<p class="empty">테스트 실패: ${esc(err.message)}</p>`; }
  finally { b.disabled = false; b.textContent = '최근 10일로 테스트 (1~2분)'; }
});

// ── 탭
function showTab(name) {
  const prev = document.querySelector('.tab.on')?.id?.slice(4) || ''; // 📁 v181 들어오는 탭만 접음 (같은 탭 다시 그리기는 그대로)
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + name));
  if (document.body) document.body.dataset.tab = name; // 🎨 v194 사무실 탭은 시안처럼 코인 알약 · 다른 탭은 탭 알약 줄
  if (name !== prev && name === 'record') owner?.collapseAll?.();
  if (name !== prev && name === 'settings') sui?.collapse?.();
  if (name === 'record') renderRecord();
  if (name === 'settings') { if (sui?.dirty?.()) sui.refresh(); else if (viewOnNow()) srvFill(); else fillForm(); } // ⚙ v177 저장 안 한 변경이 있으면 지우지 않고 상태 줄만 새로 · 🐞 v228.89 서버 보기면 서버 설정으로 채움 (이 폰 설정으로 채우면 서버와 다른 칸이 '바뀜'으로 세어져 저장 때 서버로 감)
  if (name === 'trade') renderTrade(engine);
  if (name === 'chart') renderChart(true);
  if (name === 'lab') { if (viewer?.on && !srvCfg) srvFillForm().then(() => zlab?.render()).catch(() => {}); zlab?.render(); } // 🧪 v228.228
  if (name === 'court') court?.render(); // ⚖ v228.235
}
// ⚖ v228.235 청문회 (보기만 · 거래 일지를 읽기만 함)
let court = null;
async function courtAct(a, id) { // ⚖ v228.242 서버 모드면 버튼만 서버로 보냄 (판결·적용은 서버가)
  if (viewer?.on) { const r = await viewer.link.cmd('settings', { patch: { courtReq: { a, id, at: Date.now() } } }); return { line: r?.ok ? '서버에 보냈어요. 1~2분 뒤 결과가 여기 떠요.' : r?.msg || '서버가 못 받았어요' }; }
  return ctAct(a, id, { trades: J.trades(), cfg: engine.cfg });
}
try { court = setupCourt({ el: $('#tab-court'), flat: flOn, force3d: /[?&]3d=1/.test(location.search), cfgOf: () => (viewer?.on && srvCfg ? { ...engine.cfg, ...srvCfg } : engine.cfg), trades: () => J.trades(), act: courtAct }); } catch { /* ⚖ 화면만 */ }
// 🧪 v228.228 실험실 (보기·연습만): 설정은 연습 값(shadow·off)만 바꿈 · 서버 보기면 서버로 보냄
let zlab = null;
async function zlabPatch(patch) {
  if (Object.values(patch).some(v => v !== 'shadow' && v !== 'off')) return { ok: false, msg: '연습 값만 바꿀 수 있어요' };
  if (viewer?.on) { if (!srvCfg) return { ok: false, msg: '서버 설정을 아직 못 읽었어요' }; const r = await viewer.link.cmd('settings', { patch }); if (!r?.ok) return r || { ok: false }; srvCfg = { ...srvCfg, ...patch }; }
  S.saveSettings({ ...S.settings(), ...patch }); engine.cfg = { ...engine.cfg, ...patch }; return { ok: true };
}
try { zlab = setupZlab({ el: $('#tab-lab'), engine, cfgOf: () => (viewer?.on && srvCfg ? { ...engine.cfg, ...srvCfg } : engine.cfg), trades: () => J.trades(), patch: zlabPatch, names: () => engine.names || {}, cap: () => { const e = +engine.equity?.(), p = +engine.cfg.maxPositionPct; return e > 0 && p > 0 ? e * p / 100 : Infinity; }, say: t => ui.say('SIM', t) }); } catch { /* 🧪 화면만 */ }

// ── 차트
const chart = new ChartView($('#ch-chart'), $('#ch-info'));
window.__chart = chart; // 테스트용 (📍 v174 표시 누르기 검사)
let chSel = S.load('chartSel', { market: '', unit: 5 }), chT = null, chLive = null, chBusy = false, chAgain = false;
// 📈 v228.9 🐘 큰 코인 눌림·반등 대기 (차트 칩·선): 서버 모드 폰은 서버가 보낸 st.bw · 이 폰이 매매하면 스캔이 받아 둔 봉 (요청 0)
//  서버가 예전 버전이라 bw 를 안 보내거나 이 폰 스캔이 멈춰 봉이 없으면: 차트 탭을 보는 동안만 BTC·ETH·XRP·SOL 봉을 15분에 한 번 받음 (요청 8번)
let bigFetchAt = 0;
const BIG_FB = ['KRW-BTC', 'KRW-ETH', 'KRW-XRP', 'KRW-SOL'];
//  📈 v228.14 '대기 끝났으면 없애줘': 서버가 보낸 목록이 있으면(빈 목록도) 그것만 · 보유 코인·40분 넘게 묵은 것(at)은 뺌 · 이 폰 것은 ⚙ 큰 코인 길 끔·보유면 없음
function chartBig() {
  let on = false; try { on = !!viewer?.on; } catch { on = false; } // viewer 가 아직 없으면(켜지는 중) 이 폰 것
  const t = Date.now(), held = engine.st.positions || [];
  const sv = on && Array.isArray(engine.st.bw) ? engine.st.bw : null;
  if (sv) return liveBig(sv, { now: t, held });
  const loc = bigWaitsOf(t, { held, cfg: engine.cfg });
  if (loc.length || bigFreshN(t) || bigMode(engine.cfg) === 'off') return loc;
  if (t - bigFetchAt > 15 * 60e3 && $('#tab-chart')?.classList.contains('on')) {
    bigFetchAt = t;
    (async () => { let n = 0; for (const m of BIG_FB) { try { const c60 = normCandles(await engine.api.candles(m, 60, BIG.n60)), c15 = normCandles(await engine.api.candles(m, 15, BIG.n15)); bigSeen(m, c15, c60, Date.now()); n++; } catch { /* 다음 15분 */ } } if (n) renderChart().catch(() => {}); })();
  }
  return loc;
}
async function renderChart(fresh = false) {
  clearTimeout(chT); clearInterval(chLive);
  if (!$('#tab-chart').classList.contains('on')) return;
  const bigw = chartBig(), wbc = curWb(), coins = awChip(wbChip(chartCoins(engine.st, lastResult, chSel.market ? chSel : null, Infinity, bigw), wbc), awNow(), Infinity, chSel.market); // ⏳ v228.52 칩 '대기 매수'
  if (!coins.some(c => c.market === chSel.market)) chSel.market = coins[0].market;
  chSel.name = coins.find(c => c.market === chSel.market)?.name || '';
  $('#ch-coins').innerHTML = coins.map(c => `<button data-m="${esc(c.market)}" class="${c.market === chSel.market ? 'on' : ''}">${esc(c.name)}${chipTag(c) ? ` <small>${esc(chipTag(c))}</small>` : ''}</button>`).join('');
  $('#ch-units').innerHTML = UNITS.map(([u, t]) => `<button data-u="${u}" class="${u === chSel.unit ? 'on' : ''}">${t}</button>`).join('') + '<button data-fit="1" title="보기 초기화">↺ 맞춤</button>';
  chSel.ind = { ...IND_DEF, ...(chSel.ind || {}) }; chart.ind = { ...chSel.ind };
  $('#ch-ind').innerHTML = IND.map(([k, t]) => `<button data-i="${k}" class="${chSel.ind[k] ? 'on' : ''}">${t}</button>`).join('');
  $('#ch-ind').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.i; chSel.ind[k] = !chSel.ind[k]; b.classList.toggle('on', chSel.ind[k]); S.save('chartSel', chSel); chart.setInd(chSel.ind); });
  $('#ch-coins').querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.m === chSel.market) return; chSel.market = b.dataset.m; S.save('chartSel', chSel); chart.clear(); renderChart(true); });
  $('#ch-units').querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.fit) return chart.fit(); if (+b.dataset.u === chSel.unit) return; chSel.unit = +b.dataset.u; S.save('chartSel', chSel); chart.clear(); renderChart(true); });
  // 🐞 받는 중에 코인을 바꾸면 끝난 뒤 바로 한 번 더 받음 (예전엔 15초 동안 빈 차트·엉뚱한 코인)
  if (chBusy) { chAgain = true; return; }
  chBusy = true;
  const m = chSel.market, pos = engine.st.positions.find(p => p.market === m), mine = engine.st.positions.filter(p => p.market === m && p.mode !== 'hand'); // 🤝 v228.32 같은 코인 두 몫이면 몫마다 선
  wbH = null;
  try { await chart.load(engine.api, m, chSel.unit, pos, { aw: pos ? [] : awLines(awNow(), m), lots: mine.length > 1 ? mine.map(p => ({ pos: p, tag: lotLabel(p) })) : null, waits: pos ? [] : liveWaits(engine.st.waits, { held: engine.st.positions || [] }).filter(w => w.market === m), bigw: pos ? [] : bigw.filter(b => b.m === m), trades: J.trades(), preds: J.preds().filter(p => p.market === m && (p.src === 'TEAM' || p.src === 'ZEN' || p.src === 'ACE')), csEv: (() => { try { return csEvents(csLog(), m, chSel.unit); } catch { return []; } })(), tl: (() => { try { return tlChart(m, S.srvView?.() ? engine.st?.tlView : tlSumOf(engine, Date.now())); } catch { return null; } })() /* 📐📈 v228.70 추세선 */ }) && (wbH = !pos && wbc?.m === m && chSel.market === m ? drawWb(chart, wbc, { fmt: wpx }) : null); } // 📍 v174 회의 ● 이유 · ⏳ v228.52 대기 매수 선
  catch (err) { $('#ch-info').textContent = `차트를 받지 못했습니다: ${err.message}`; }
  finally { chBusy = false; }
  if (chAgain) { chAgain = false; return renderChart(true); }
  chT = setTimeout(renderChart, 15000);
  // ⚡ 5초마다 마지막 봉만 지금 가격으로 (새 봉 시각이 되면 전체 다시 받기)
  chLive = setInterval(async () => {
    if (!$('#tab-chart').classList.contains('on') || chBusy || document.hidden) return;
    try {
      if (wbStale(wbH, curWb(), (engine.st.positions || []).some(p => p.market === chSel.market) ? null : chSel.market, Date.now())) { wbH = null; return renderChart(); } // ⏳ v228.52 샀거나·취소·새 대기 → 바로 다시 그림
      if (wbH && !tickWb(wbH, Date.now(), wpx)) { wbH = null; return renderChart(); } // ⏳ v228.52 남은 시간 · 끝나면 선 지움
      const t = row0(await engine.api.ticker(chSel.market)); // 🧯 v228.133
      if (t && !chart.live(t.market, +t.trade_price)) renderChart();
    } catch { /* 다음 번에 */ }
  }, 5000);
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
// 📋 v183 D-n 칩: 기록 탭으로 가서 (v181 대로 전부 접은 뒤) 📋 현황판만 펼침
function openLevers() {
  showTab('record');
  const card = owner?.openOnly?.('leverscard');
  try { card?.scrollIntoView?.({ block: 'start' }); } catch { /* 화면만 */ }
  return !!card;
}
$('#dn-chip')?.addEventListener('click', () => openLevers());
window.__openLevers = openLevers; // 테스트용
$('#onepage-btn').onclick = () => openOnePage();
$('#bt-run').onclick = () => runBacktest();
// 🧑‍💼 지금 보고 받기: 같은 예산·키 확인 · 10분에 한 번 · 도는 동안 버튼 잠금
$('#numcard')?.addEventListener('click', ev => { // 🧮 다시 맞추기 (매매는 안 바뀜)
  if (!ev.target.closest('#num-recal')) return;
  if (!confirm('지금까지 기록으로 🧮 규칙을 다시 맞출까요? (🔍 감사관 다인도 새 버전이 되어 그림자부터 다시 증명해요)')) return;
  try { const c = recalibrate(); numMsg = c ? `✓ 다시 맞췄어요: ${calMsg(c)}` : '기록이 아직 모자라 그대로 뒀어요.'; } catch (e) { numMsg = `다시 맞추기 실패: ${e.message}`; }
  renderNum(); renderInsp(); // 🔍 새 🧮 규칙 → 다인 감사 새 버전
});
$('#inspcard')?.addEventListener('click', ev => { // 🔍 다시 맞추기 (새 버전 → 그림자부터 다시 증명)
  if (!ev.target.closest('#insp-recal')) return;
  if (!confirm('🔍 감사관 다인을 지금 기록으로 다시 맞출까요? (새 버전이 되고 그림자부터 다시 증명해요)')) return;
  try { inspMsg = inspRecal(J.preds()).msg; } catch (e) { inspMsg = `다시 맞추기 실패: ${e.message}`; }
  renderInsp(); renderNum();
});
// 📏 계산 보기: '최근 분석 후보' 줄을 누르면 그 후보의 점수 계산을 펼치고 다시 누르면 접음 (표시만)
const calcToggle = ev => {
  const row = ev.target?.closest?.('[data-calc]'); if (!row) return;
  if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
  ev.preventDefault?.();
  const m = row.dataset.calc; if (calcOpen.has(m)) calcOpen.delete(m); else calcOpen.add(m);
  renderTrade(engine);
};
$('#board')?.addEventListener('click', calcToggle);
$('#board')?.addEventListener('keydown', calcToggle);
$('#rescuecard')?.addEventListener('click', ev => { // 🔍 구조 규칙 다시 맞추기 (새 버전 → 그림자부터 다시 증명)
  if (!ev.target.closest('#rescue-recal')) return;
  if (!confirm('🔍 구조 매수 규칙을 지금 기록으로 다시 맞출까요? (새 버전이 되고 그림자부터 다시 증명해요)')) return;
  try { rescueMsg = rescueRecal(J.preds()).msg; } catch (e) { rescueMsg = `다시 맞추기 실패: ${e.message}`; }
  renderRescue();
});
$('#chiefcard')?.addEventListener('click', async ev => {
  if (!ev.target.closest('#chief-run') || chiefRun) return;
  chiefRun = true; chiefMsg = ''; renderChief();
  try { const r = await engine.chiefMaybe(engine.ph(), { force: true }); chiefMsg = r?.skip ? `지금은 못 받아요: ${r.skip}` : r?.error ? `보고 실패: ${r.error}` : '✓ 새 보고를 받았어요.'; }
  catch (e) { chiefMsg = `보고 실패: ${e.message}`; }
  finally { chiefRun = false; renderChief(); }
});
$('#aut-run').onclick = async () => {
  const btn = $('#aut-run'); btn.textContent = '🔬 1분봉 받는 중…';
  try { const r = await engine.autopsyMaybe({ max: 40 }); btn.textContent = r ? `🔬 다시 (이번에 ${r.done}건 부검)` : '🔬 이미 도는 중이에요'; } catch (e) { btn.textContent = `🔬 실패: ${e.message}`; }
  renderAutopsy();
};
// 🧹 v228.38 서버가 옛 버전이면 오늘 AI 비용이 안 지워짐 → 서버가 새 버전이 될 때까지 30초마다 다시 보냄 (같은 날 · 최대 40번)
const AI0_KEY = 'pt.ai0Want';
let ai0Busy = false;
function ai0Send(show = false) {
  let w = null; try { w = JSON.parse(localStorage.getItem(AI0_KEY) || 'null'); } catch { w = null; }
  if (!w || !viewer?.on || ai0Busy) return;
  if (w.d !== (engine.st.day?.date || '') || w.n >= 40) { try { localStorage.removeItem(AI0_KEY); } catch { /* 그대로 */ } return; }
  ai0Busy = true; w.n++; try { localStorage.setItem(AI0_KEY, JSON.stringify(w)); } catch { /* 그대로 */ }
  const msg = t => { if (show || t.startsWith('✓')) { const el = $('#stats-reset-msg'); if (el) el.textContent = t; } };
  viewer.link.cmd('ackAudit', { m: 'KRW-ZZSRST' }).then(x => {
    const r = x?.run || {};
    if (r.sr && !r.err && 'ai0' in r) { try { localStorage.removeItem(AI0_KEY); } catch { /* 그대로 */ } try { if (engine.st.day) { engine.st.day.aiTrue = aiTrueOf(engine.st.day); engine.st.day.aiKRW = +r.ai0 || 0; } /* 💸 지우기 전에 진짜 사용액 박아 둠 */ viewer?.resetDayAi?.(); } catch { /* 칸만 */ } msg('✓ 서버도 직원 AI 비용 기록 · 오늘 AI 비용을 0원으로 지웠어요 (하루 예산 30,000원도 지금부터).'); }
    else if (r.sr && !r.err) msg('⏳ 서버가 아직 옛 버전이라 오늘 AI 비용은 그대로예요 · 서버가 새 버전이 되면 저절로 다시 지워요.');
    else msg(`✗ 서버 초기화 실패${r.err ? ` (${r.err})` : ''} · 30초 뒤 다시 해 봐요.`);
  }).catch(() => msg('✗ 서버 연결이 안 돼요 · 30초 뒤 다시 해 봐요.')).finally(() => { ai0Busy = false; });
}
setInterval(() => { try { ai0Send(false); } catch { /* 다음 번 */ } }, 30e3);
$('#stats-reset').onclick = () => {
  if (!confirm(`직원별 AI 비용 기록과 오늘 AI 비용을 0원으로 지울까요?\n(적중률 · 매매 기록 · 교훈 · 수칙 · 설정 · 보유 코인은 그대로 · 하루 AI 예산은 지금부터 다시 셈 · 💸 진짜 하루 상한 ${Math.round(trueCapKRW(engine.cfg)).toLocaleString()}원은 그대로)`)) return;
  J.resetCostLog(); // 🧹 v228.33 직원 AI 비용만 (적중률은 그대로)
  try { if (engine.st.day) { engine.st.day.aiTrue = aiTrueOf(engine.st.day); engine.st.day.aiKRW = 0; engine.save?.(); } viewer?.resetDayAi?.(); /* 💸 v228.41 지우기 전에 진짜 사용액(aiTrue) 박아 둠 */ } catch { /* 칸만 */ } // 🧹 v228.34 대표님 '초기화하면 0원': 오늘 AI 비용(맨 위 칸·AI 오늘 칩·하루 예산 셈)도 0 부터
  if (viewer?.on) { // 서버 모드: 비용 카드는 서버 값 → 서버 기록도 지움
    $('#stats-reset-msg').textContent = '⏳ 서버 기록 지우는 중…';
    try { localStorage.setItem(AI0_KEY, JSON.stringify({ d: engine.st.day?.date || '', n: 0 })); } catch { /* 한 번만 */ }
    ai0Send(true);
    return;
  }
  $('#stats-reset-msg').textContent = '✓ 직원 AI 비용 기록을 지웠어요. 오늘 AI 비용도 0원부터 다시 세요 (하루 예산 30,000원도 지금부터).';
  renderRecord();
};
$('#bk-save').onclick = () => saveBackup().catch(e => { $('#bk-msg').textContent = `✗ ${e.message}`; });
$('#bk-load').onclick = () => $('#bk-file').click();
$('#bk-file').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) loadBackup(f).catch(err => { $('#bk-msg').textContent = `✗ 불러오기 실패: ${err?.message || err}`; }); };
$('#entrycard').addEventListener('click', ev => { const k = ev.target.closest('[data-entry-on]')?.dataset.entryOn; if (!k) return; J.entryOn(k); engine.log(`🧭 ${J.ENTRY_LABEL[k] || k} 매수를 다시 켰어요. 지금부터 새로 채점합니다.`); renderRecord(); });
document.querySelectorAll('.filters button').forEach(b => b.onclick = () => { filter = b.dataset.f; document.querySelectorAll('.filters button').forEach(x => x.classList.toggle('on', x === b)); renderLog(); });

// ── 설정
const AM = ['ACE', 'ZEN', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'BULL', 'BEAR', 'BLITZ', 'AGGR', 'NEUT', 'CONS'];
const NUMS = ['maxLossPct', 'reuseMin', 'timeStopMin', 'partialTakePct', 'capitalKRW', 'maxPositionPct', 'riskPerTradePct', 'dailyLossPct', 'maxTradesPerDay', 'maxOpen', 'minConfidence', 'probeBand', 'minSizePct', 'analysisEveryMin', 'aiDailyBudgetKRW', 'stockMockCapUSD', 'stockDcaDay', 'stockDcaUSD', 'stockLiveDcaUSD', 'stockLimOrdPct', 'stockLimDayPct', 'stockLimOrdUSD', 'stockLimDayUSD', 'reviewTalkCap', 'debateRounds', 'candidates', 'simMinWin', 'approvalTimeoutMin', 'feePct', 'noEntryMin', 'flattenMin'];
const sui = (() => { try { return setupSettingsUI({ form: $('#settings'), status: () => ({ mode: engine.cfg.mode, auto: !!engine.st.auto?.on, scalp: !!engine.scalpAuto, ai: engine.st.day?.aiKRW, budget: engine.cfg.aiDailyBudgetKRW }), pending: () => { try { return srvPending(); } catch { return null; } }, crew: () => crewNowHtml(), use: () => crewIdle() }); } catch (e) { console.error(e); return null; } })(); // ⚙ v177 · 👥 v228.89 지금 실제 방식 표 · 회색 칸 · ☁️ 저장 줄 = 저장 diff
function fillForm(over = null) {
  const c = over || S.settings(), f = $('#settings'); // ☁️ v228 over: 서버 설정 + 이 폰 키 (서버 모드)
  if (!c.relayKey) { c.relayKey = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); S.saveSettings(c); }
  loadScript(c.relayKey);
  for (const k of ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayIP', 'relayKey', 'model', 'mode', 'style', ...NUMS]) if (f.elements[k]) f.elements[k].value = k in c ? c[k] : c.schedule[k];
  f.elements.breakerHardStop.value = String(!!c.breakerHardStop);
  f.elements.simGate.value = String(c.simGate !== false);
  for (const k of ['sprSkip', 'driftWait']) f.elements[k].value = String(c[k] !== false); // 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기
  f.elements.chaseWait.value = String(c.chaseWait !== false); // 🪝 추격 매수는 눌림 기다리기
  f.elements.waitTune.value = String(c.waitTune !== false); // ⏳ 대기 가격 자동 조정
  f.elements.wideWatch.value = String(c.wideWatch !== false); // 📡 선행 신호 감시 넓히기
  f.elements.fastLane.value = String(c.fastLane !== false); // ⚡ 빠른 돌파 매수
  f.elements.newsWatch.value = String(c.newsWatch !== false); // 📰 뉴스 신호
  if (f.elements.newsCoinness) f.elements.newsCoinness.value = c.newsCoinness === 'shadow' ? 'on' : CN_MODES.includes(c.newsCoinness) ? c.newsCoinness : 'auto'; // ⚡ v226.35
  f.elements.fut5.value = String(c.fut5 !== false); f.elements.mcap.value = String(c.mcap !== false); // 📊 새 숫자 (기록만)
  f.elements.themeLane.value = ['auto', 'shadow', 'off'].includes(c.themeLane) ? c.themeLane : 'auto'; // 🧩 테마 동반 상승
  f.elements.chiefReport.value = String(c.chiefReport !== false); // 🧑‍💼 실장 일일 보고
  if (f.elements.research) f.elements.research.value = c.research === 'off' ? 'off' : 'on'; // 🔬 v201
  f.elements.bePlus.value = String(c.bePlus !== false); // 🛟 BE+
  f.elements.ghostCost.value = String(c.ghostCost !== false); // 👻 유령 실제 비용
  f.elements.exitPick.value = String(c.exitPick !== false); // 📐 모든 매수 매도 방식
  f.elements.taroPromote.value = String(c.taroPromote !== false); // 📈 민재 코드 승격
  f.elements.inspectPanel.value = ['auto', 'shadow', 'off'].includes(c.inspectPanel) ? c.inspectPanel : 'off'; // 🔍 감사관 다인
  if (f.elements.rescueBuy) f.elements.rescueBuy.value = RESCUE_MODES.includes(c.rescueBuy) ? c.rescueBuy : 'auto'; // 🔍 구조 매수
  if (f.elements.passBrake) f.elements.passBrake.value = BAR_MODES.includes(c.passBrake) ? c.passBrake : 'auto'; // 🛑 통과 구간 브레이크
  if (f.elements.grayZone) f.elements.grayZone.value = GRAY_MODES.includes(c.grayZone) ? c.grayZone : 'auto'; // 🌫 v171 회색 구간
  if (f.elements.makerBuy) f.elements.makerBuy.value = MAKER_MODES.includes(c.makerBuy) ? c.makerBuy : 'auto'; // 💱 v173
  if (f.elements.hourGate) f.elements.hourGate.value = HOUR_MODES.includes(c.hourGate) ? c.hourGate : 'auto'; // 🕒 v173
  for (const k of ['softGate', 'drought']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'auto'; // 🟠🏜 v228.43
  if (f.elements.evGate) f.elements.evGate.value = EV_MODES.includes(c.evGate) ? c.evGate : 'auto'; // 🎯 v179
  for (const k of ['newsCal', 'regimeW']) if (f.elements[k]) f.elements[k].value = ['shadow', 'off'].includes(c[k]) ? c[k] : 'auto'; // 📰🧭 v228.46
  if (f.elements.gridGuard) f.elements.gridGuard.value = ['shadow', 'off'].includes(c.gridGuard) ? c.gridGuard : 'auto'; // 🛠 v228.106
  if (f.elements.meetUnblock) f.elements.meetUnblock.value = ['auto', 'on'].includes(c.meetUnblock) ? c.meetUnblock : 'off'; // 🚪 v228.97 (칸 없는 옛 설정 = 끔 · 옮기기가 'auto' 를 적음)
  for (const k of ['wgtKeep', 'learnMore']) if (f.elements[k]) f.elements[k].value = ['on', 'off'].includes(c[k]) ? c[k] : c[k] === 'auto' ? 'auto' : 'off'; // ⚖️📐 v228.92 (칸 없는 옛 설정 = 끔 · 옮기기가 'auto' 를 적음)
  if (f.elements.barLow) f.elements.barLow.value = ['auto', 'on', 'off'].includes(c.barLow) ? c.barLow : 'off'; // 📉 v228.98 (칸 없는 옛 설정 = 끔 · 옮기기가 'auto' 를 적음)
  if (f.elements.tourney) f.elements.tourney.value = TN_MODES.includes(c.tourney) ? c.tourney : 'auto'; // 🏆 v180
  if (f.elements.cnBonus) f.elements.cnBonus.value = CNB_MODES.includes(c.cnBonus) ? c.cnBonus : 'auto'; // 🤝 v182
  if (f.elements.chartFeat) f.elements.chartFeat.value = CF_MODES.includes(c.chartFeat) ? c.chartFeat : 'auto'; // 📊 v190
  if (f.elements.bigLane) f.elements.bigLane.value = BIG_MODES.includes(c.bigLane) ? c.bigLane : 'auto'; // 🐘 v186
  if (f.elements.bigDca) f.elements.bigDca.value = DCA_MODES.includes(c.bigDca) ? c.bigDca : 'auto'; // 🐘 v187
  if (f.elements.scalpSplit) f.elements.scalpSplit.value = SSP_MODES.includes(c.scalpSplit) ? c.scalpSplit : 'auto'; // ✂ v226.26
  if (f.elements.voteSize) f.elements.voteSize.value = VZ_MODES.includes(c.voteSize) ? c.voteSize : 'shadow'; // 🗳 v226.12
  if (f.elements.voteEsc) f.elements.voteEsc.value = VS_MODES.includes(c.voteEsc) ? c.voteEsc : 'shadow'; // ⚖ v226.12
  if (f.elements.lowCut) f.elements.lowCut.value = c.lowCut === 'off' ? 'off' : 'auto'; // 🤖 v226.32
  if (f.elements.dainPred) f.elements.dainPred.value = c.dainPred === 'off' ? 'off' : 'auto'; // 🔮 v228.34
  if (f.elements.aceVeto) f.elements.aceVeto.value = c.aceVeto === 'off' ? 'off' : 'auto'; // 👔 v228.34
  if (f.elements.simPass) f.elements.simPass.value = ['shadow', 'off'].includes(c.simPass) ? c.simPass : 'auto'; // 🎯 v228.51
  if (f.elements.flagTune) f.elements.flagTune.value = ['shadow', 'off'].includes(c.flagTune) ? c.flagTune : 'auto'; // 🔧 v228.46
  if (f.elements.depthCap) f.elements.depthCap.value = c.depthCap === 'off' ? 'off' : 'on'; // 🌊 v228.46
  for (const k of ['jhUp', 'jhCal', 'jhFlow']) if (f.elements[k]) f.elements[k].value = jhMode(c, k); // 📡 v228.45
  if (f.elements.consensusSplit) f.elements.consensusSplit.value = SPLIT_MODES.includes(c.consensusSplit) ? c.consensusSplit : 'auto'; // 🤝 v180
  if (f.elements.burstOnce) f.elements.burstOnce.value = String(c.burstOnce !== false); // 🔁 v171 같은 몰림 한 번만
  for (const k of ['simLow', 'scene2', 'simPick']) if (f.elements[k]) f.elements[k].value = UP_MODES.includes(c[k]) ? c[k] : 'auto'; // 🎲 v172 시완 개선
  v175FormLoad(f, c); // 🌏📅💸🔭✖ v175
  f.elements.debateNumeric.value = String(c.debateNumeric !== false); // 🗣 숫자 토론
  if (f.elements.stockMock) f.elements.stockMock.value = String(c.stockMock !== false); // 📈 v228.172 주식 모의
  if (f.elements.stockSwingMode) f.elements.stockSwingMode.value = c.stockSwingMode === 'half' ? 'half' : 'nvdl'; // 📈 v228.173
  if (f.elements.stockLockMode) f.elements.stockLockMode.value = c.stockLockMode === 'manual' ? 'manual' : 'auto'; // 📈 v228.173
  if (f.elements.stockSumAt) f.elements.stockSumAt.value = typeof c.stockSumAt === 'string' ? c.stockSumAt : '18:00'; // 🧠 v228.174
  if (f.elements.krTeam) f.elements.krTeam.value = ['shadow', 'off'].includes(c.krTeam) ? c.krTeam : 'live'; // 🇰🇷 v228.183 국내 3칸
  if (f.elements.yjStock) f.elements.yjStock.value = yjsMode(c); // 📈 v228.184 유진 주식 두뇌 · v228.186 스캔 (기본)
  if (f.elements.yjPaper) f.elements.yjPaper.value = yjpMode(c); // 📒 v228.187 유진 주식 모의 매매
  if (f.elements.yjStockWatch) f.elements.yjStockWatch.value = String(Math.min(20, Math.max(1, Math.round(+c.yjStockWatch || 20))));
  if (f.elements.odReuse) f.elements.odReuse.value = String(c.odReuse === true); // ♻ v228.20
  if (f.elements.openDebate) f.elements.openDebate.value = String(c.openDebate !== false); // 🗣 v188 토론 항상 열기
  if (f.elements.zenOff) f.elements.zenOff.value = String(c.zenOff !== false); // 🧑‍⚖️ v191 도현 빼기
  if (f.elements.inspTerr) f.elements.inspTerr.value = String(c.inspTerr !== false); // ⛔ v228.16
  if (f.elements.dainPass) f.elements.dainPass.value = c.dainPass === 'off' ? 'off' : 'live'; // 🏅 v228.175
  if (f.elements.yjContra) f.elements.yjContra.value = ['shadow', 'off'].includes(c.yjContra) ? c.yjContra : 'auto'; // 🎯 v228.178
  if (f.elements.dainAi) f.elements.dainAi.value = String(c.dainAi === true); // 📝 v228.20 다인 AI 계획 (기본 끔 · 코드)
  if (f.elements.dainHk) f.elements.dainHk.value = ['on', 'off'].includes(c.dainHk) ? c.dainHk : 'shadow'; // 📝 v228.39
  if (f.elements.dainMix) f.elements.dainMix.value = ['shadow', 'off'].includes(c.dainMix) ? c.dainMix : 'auto'; // 🤝 v228.102
  if (f.elements.aceOnly) f.elements.aceOnly.value = c.aceOnly === 'mix' ? 'mix' : 'hk'; // 👔 v228.208
  if (f.elements.aceFab) f.elements.aceFab.value = c.aceFab === 'on' ? 'on' : 'off'; // 💸 v228.203
  if (f.elements.aceHk) f.elements.aceHk.value = c.aceHk === 'off' ? 'off' : 'on'; // 👔 v228.46
  if (f.elements.stfPlan) f.elements.stfPlan.value = c.stfPlan === 'off' ? 'off' : 'on'; // 🧠 v228.76
  if (f.elements.mixA) f.elements.mixA.value = ['shadow', 'off'].includes(c.mixA) ? c.mixA : 'auto'; // 🤝 v228.84
  if (f.elements.riskLearn) f.elements.riskLearn.value = ['shadow', 'off'].includes(c.riskLearn) ? c.riskLearn : 'auto'; // 🛡 v228.99
  if (f.elements.moreBuys) f.elements.moreBuys.value = ['shadow', 'off'].includes(c.moreBuys) ? c.moreBuys : 'auto'; // 🛒 v228.106
  if (f.elements.dupWait) f.elements.dupWait.value = c.dupWait === 'off' ? 'off' : 'live'; // ⏳⏳ v228.137
  for (const k of ['dainSoft', 'waitReal', 'yjSeat']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // 👔 v228.x 회의 매수 늘리기 3가지
  if (f.elements.seatSwap) f.elements.seatSwap.value = c.seatSwap === 'off' ? 'off' : 'live'; // 🪑 v228.x
  if (f.elements.meetFloor) f.elements.meetFloor.value = c.meetFloor === 'off' ? 'off' : 'live'; // 🛎 v228.x
  if (f.elements.tideBar) f.elements.tideBar.value = c.tideBar === 'off' ? 'off' : 'live'; // 🌊 v228.x
  for (const k of ['strongBuy', 'baseBySize']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // 💪🤝 v228.x
  for (const k of ['baseBySrc', 'hideBase']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // 🔓 v228.x 바탕 출처별 · 승우엔 바탕 숨김
  for (const k of ['wMeet', 'oppCost', 'scalpCrit']) if (f.elements[k]) f.elements[k].value = ['auto', 'shadow', 'off'].includes(c[k]) ? c[k] : 'scout'; // 🔓 v228.x B안 · 🚩 정찰 실전 기본
  if (f.elements.scoutExit) f.elements.scoutExit.value = c.scoutExit === 'off' ? 'off' : 'live'; // 🔓 v228.x B4
  if (f.elements.candFix) f.elements.candFix.value = ['auto', 'shadow', 'off'].includes(c.candFix) ? c.candFix : 'live'; // 🔎 v228.x
  for (const k of ['scoreCenter', 'sigCand']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // ⚖🎯 v228.x
  if (f.elements.meetTwo) f.elements.meetTwo.value = c.meetTwo === 'off' ? 'off' : 'live'; // 👯 v228.x
  if (f.elements.sceneGuard) f.elements.sceneGuard.value = c.sceneGuard === 'off' ? 'off' : 'live'; // 🛡 v228.x
  if (f.elements.shakeGate) f.elements.shakeGate.value = c.shakeGate === 'off' ? 'off' : 'live'; // 🚧 v228.x
  if (f.elements.sceneEv) f.elements.sceneEv.value = ['shadow', 'off'].includes(c.sceneEv) ? c.sceneEv : 'auto'; // 📈 v228.x
  for (const k of ['wFloor', 'devil']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // ⚖🗣 v228.x
  if (f.elements.aceAggr) f.elements.aceAggr.value = c.aceAggr === 'off' ? 'off' : 'live'; // 🔥 v228.x
  for (const k of ['aceMiss', 'aceTune']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // 🧪📈 v228.x
  if (f.elements.dangol) f.elements.dangol.value = c.dangol === 'off' ? 'off' : 'live'; // 🎯 v228.x 유진 단골 10
  if (f.elements.upShadow) f.elements.upShadow.value = c.upShadow === 'off' ? 'off' : 'on'; // 🏯 v228.x 업비트 그림자
  if (f.elements.upFeePct) f.elements.upFeePct.value = c.upFeePct != null && c.upFeePct !== '' && Number.isFinite(+c.upFeePct) && +c.upFeePct >= 0 && +c.upFeePct <= 1 ? +c.upFeePct : 0.05;
  if (f.elements.wFloorX) f.elements.wFloorX.value = Number.isFinite(+c.wFloorX) && +c.wFloorX >= 0.3 && +c.wFloorX <= 1 ? +c.wFloorX : 0.7;
  if (f.elements.scoreBonus) f.elements.scoreBonus.value = c.scoreBonus === 'off' ? 'off' : 'live'; // 🏅 v228.x
  if (f.elements.aceMore) f.elements.aceMore.value = ['shadow', 'off'].includes(c.aceMore) ? c.aceMore : 'live'; // 👔 v228.111
  if (f.elements.mixRe) f.elements.mixRe.value = ['auto', 'shadow', 'off'].includes(c.mixRe) ? c.mixRe : 'live'; // 🤝 v228.100 · ✅ v228.106 기본 'live'
  if (f.elements.resistSoft) f.elements.resistSoft.value = ['off', 'on'].includes(c.resistSoft) ? c.resistSoft : 'auto'; // 🧱 v228.89
  for (const k of ['strongPick', 'deskStrong']) if (f.elements[k]) f.elements[k].value = ['off', 'on'].includes(c[k]) ? c[k] : 'auto'; // 💪 v228.91
  if (f.elements.aceCond) f.elements.aceCond.value = ['shadow', 'off'].includes(c.aceCond) ? c.aceCond : 'auto'; // ⏳ v228.67
  if (f.elements.aceFlow) f.elements.aceFlow.value = c.aceFlow === 'off' ? 'off' : 'on'; // 📊 v228.67
  if (f.elements.aceNote) f.elements.aceNote.value = c.aceNote === 'off' ? 'off' : 'auto'; // 📝 v228.67
  if (f.elements.tmMode) f.elements.tmMode.value = ['act', 'off'].includes(c.tmMode) ? c.tmMode : 'shadow'; // ⏳ v228.45
  if (f.elements.jhTm) f.elements.jhTm.value = ['shadow', 'off'].includes(c.jhTm) ? c.jhTm : 'auto'; // ⏳ v228.48
  if (f.elements.tgMiss) f.elements.tgMiss.value = c.tgMiss === 'off' ? 'off' : 'on'; // 🎯 v228.50 못 삼 알림
  if (f.elements.deskAdd) f.elements.deskAdd.value = c.deskAdd === 'off' ? 'off' : 'on'; // ➕ v228.62 보유 코인 추가 매수
  if (f.elements.posLock) f.elements.posLock.value = ['on', 'shadow', 'off'].includes(c.posLock) ? c.posLock : 'on'; // 🔒 v228.66 보유 이익 잠금
  if (f.elements.profitLock) f.elements.profitLock.value = ['live', 'shadow', 'off'].includes(c.profitLock) ? c.profitLock : 'shadow'; // 🔒📡 v228.179 번 돈 지키기
  if (f.elements.deskTl) f.elements.deskTl.value = c.deskTl === 'off' ? 'off' : 'on'; // 📐 v228.70 추세선 돌파
  if (f.elements.brkClose) f.elements.brkClose.value = ['on', 'shadow', 'off'].includes(c.brkClose) ? c.brkClose : 'on'; // ✅ v228.70 돌파 마감 확인
  if (f.elements.runTl) f.elements.runTl.value = ['on', 'shadow', 'off'].includes(c.runTl) ? c.runTl : 'on'; // 📈 v228.70 남은 몫 추세선 매도
  for (const k of ['keyChk', 'srvHealth', 'monthRep']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; // 🔐🩺📅 v228.69
  if (f.elements.probeGuard) f.elements.probeGuard.value = c.probeGuard === 'off' ? 'off' : 'auto'; // 🧪 v228.181 맛보기 성적표
  for (const k of ['labCw', 'labMj', 'labEh']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; // 🧪 v228.79 B1 채원·무진·은호
  for (const k of ['labIa', 'labHr', 'labSy']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; if (f.elements.labTy) f.elements.labTy.value = ['auto', 'shadow', 'off'].includes(c.labTy) ? c.labTy : 'auto'; // 🧪 v228.82 B1 이안·하람·소율 · 📍 태윤
  for (const k of ['labQa', 'refGate']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; // 🩺🧮 v228.92 B1 보미 · 규리
  if (f.elements.labMemo) f.elements.labMemo.value = ['auto', 'shadow', 'off'].includes(c.labMemo) ? c.labMemo : 'auto'; // 📌 v228.125 연구소 메모 게시판
  if (f.elements.labMeet) f.elements.labMeet.value = ['on', 'board', 'off'].includes(c.labMeet) ? c.labMeet : 'on'; // 🏛 v228.103 B1 연구실 회의실
  if (f.elements.meetSmall) f.elements.meetSmall.value = c.meetSmall === 'off' ? 'off' : 'on'; // 🪙 v228.232
  if (f.elements.huntBtcSmall) f.elements.huntBtcSmall.value = c.huntBtcSmall === 'off' ? 'off' : 'on'; // 🔥 v228.234
  if (f.elements.meetCode) f.elements.meetCode.value = c.meetCode === 'off' ? 'off' : 'on'; if (f.elements.meetOne) { f.elements.meetOne.value = c.meetOne === 'off' ? 'off' : 'on'; f.elements.gichanAi.value = c.gichanAi === 'on' ? 'on' : 'off'; f.elements.meetKrw.value = String(c.meetKrw || 15000); if (!f.elements.meetKrw.value) f.elements.meetKrw.value = '6000'; } if (f.elements.meetLine) f.elements.meetLine.value = c.meetLine === 'off' ? 'off' : 'on'; if (f.elements.siwanGate) f.elements.siwanGate.value = c.siwanGate === 'off' ? 'off' : 'on'; if (f.elements.confScore) f.elements.confScore.value = c.confScore === 'off' ? 'off' : 'shadow'; if (f.elements.cardVote) f.elements.cardVote.value = c.cardVote === 'off' ? 'off' : 'on'; if (f.elements.swingC) f.elements.swingC.value = c.swingC === 'off' ? 'off' : 'on'; if (f.elements.swingLab) f.elements.swingLab.value = c.swingLab === 'off' ? 'off' : 'shadow'; if (f.elements.levLab) f.elements.levLab.value = c.levLab === 'off' ? 'off' : 'on'; if (f.elements.slRest) f.elements.slRest.value = c.slRest === 'off' ? 'off' : 'on'; if (f.elements.minhoCode) f.elements.minhoCode.value = c.minhoCode === 'haiku' ? 'haiku' : 'code'; if (f.elements.aceSign) f.elements.aceSign.value = c.aceSign === 'haiku' ? 'haiku' : 'code'; if (f.elements.twoTier) f.elements.twoTier.value = c.twoTier === 'off' ? 'off' : 'on'; for (const k of ['yjAlways', 'fastTrack']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; if (f.elements.meetEase) f.elements.meetEase.value = c.meetEase === 'off' ? 'off' : 'on'; if (f.elements.ksVote) f.elements.ksVote.value = c.ksVote === 'off' ? 'off' : 'on'; if (f.elements.talkFix) f.elements.talkFix.value = c.talkFix === 'off' ? 'off' : 'on'; if (f.elements.aceFast) f.elements.aceFast.value = c.aceFast === 'off' ? 'off' : 'on'; if (f.elements.aceNoCap) f.elements.aceNoCap.value = c.aceNoCap === 'off' ? 'off' : 'on'; // 🧮♾ v228.237
  if (f.elements.yjNight) f.elements.yjNight.value = c.yjNight === 'off' ? 'off' : 'on'; // 🌙 v228.231
  if (f.elements.tkOffSig) f.elements.tkOffSig.value = c.tkOffSig === 'off' ? 'off' : 'on';
  if (f.elements.tkRot) f.elements.tkRot.value = c.tkRot === 'day' ? 'day' : 'h1';
  for (const k of ['yhMore', 'buyMore', 'aggr15', 'neutCap', 'conf50', 'mixTpl', 'huntTight', 'tkFlow55', 'yjWide', 'yjHalf', 'yjHold', 'yjBlack', 'yjFocus']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; // 🏁 v228.209
  if (f.elements.tkSurge) f.elements.tkSurge.value = ['shadow', 'off'].includes(c.tkSurge) ? c.tkSurge : 'on'; // 🚀 v228.205
  if (f.elements.tkBtcTight) f.elements.tkBtcTight.value = c.tkBtcTight === 'off' ? 'off' : 'on'; // 🛟 v228.204
  if (f.elements.techLanes) f.elements.techLanes.value = ['live', 'shadow', 'off'].includes(c.techLanes) ? c.techLanes : 'live'; // 📐 v228.108
  if (f.elements.yjLearn) f.elements.yjLearn.value = ['auto', 'shadow', 'off'].includes(c.yjLearn) ? c.yjLearn : 'auto'; // 🎯 v228.111
  if (f.elements.btcLead) f.elements.btcLead.value = ['auto', 'shadow', 'off'].includes(c.btcLead) ? c.btcLead : 'auto'; // 🔗 v228.69
  if (f.elements.replayChk) f.elements.replayChk.value = c.replayChk === 'off' ? 'off' : 'on'; // ⏩ v228.69 과거 기록 검사
  if (f.elements.prune) f.elements.prune.value = c.prune === 'off' ? 'off' : 'on'; // 🧹 v228.69 오래된 그림자 정리
  if (f.elements.inspTerrCap) f.elements.inspTerrCap.value = String(Math.round(capOf(c) * 100));
  if (f.elements.aceCap) f.elements.aceCap.value = String(aceCapOf(c)); // 🧑‍⚖️ v226.33 승우 하루 결재 한도
  if (f.elements.chartScalp) f.elements.chartScalp.value = c.chartScalp === 'off' ? 'off' : 'on'; // 📐 v195
  if (f.elements.realtimeWs) f.elements.realtimeWs.value = c.realtimeWs === 'off' ? 'off' : 'on'; // ⚡ v197
  if (f.elements.instantMeet) f.elements.instantMeet.value = c.instantMeet === 'off' ? 'off' : 'on'; // 🎯 v198
  if (f.elements.multiJudge) f.elements.multiJudge.value = String(mjMax(c)); // 🧾 v202
  if (f.elements.deskMode) f.elements.deskMode.value = ['auto', 'shadow', 'off'].includes(c.deskMode) ? c.deskMode : 'auto'; // 🎯 v212
  if (f.elements.huntMode) f.elements.huntMode.value = ['auto', 'shadow', 'off'].includes(c.huntMode) ? c.huntMode : 'auto'; // 🔥 v219
  if (f.elements.debateReasonW) f.elements.debateReasonW.value = DVW_MODES.includes(c.debateReasonW) ? c.debateReasonW : 'auto'; // 🗣📏 v225.7
  if (f.elements.debW) f.elements.debW.value = DCW_MODES.includes(c.debW) ? c.debW : 'auto'; // 🔄 v228.46
  if (f.elements.tgtUp) f.elements.tgtUp.value = TU_MODES.includes(c.tgtUp) ? c.tgtUp : 'auto'; // 🎯 v228.218
  if (f.elements.riskPlan) f.elements.riskPlan.value = RP_MODES.includes(c.riskPlan) ? c.riskPlan : 'shadow'; // 📝🛡 v226.9
  if (f.elements.tkMaker) f.elements.tkMaker.value = ['auto', 'shadow', 'off'].includes(c.tkMaker) ? c.tkMaker : 'auto'; // 💱 v228.133
  if (f.elements.tkMakerSec) f.elements.tkMakerSec.value = String([10, 15, 20, 30].includes(+c.tkMakerSec) ? +c.tkMakerSec : 20); // 💱 v228.133
  if (f.elements.yjCombo) f.elements.yjCombo.value = ['auto', 'shadow', 'off'].includes(c.yjCombo) ? c.yjCombo : 'auto'; // 🧪 v228.193
  if (f.elements.dynSize) f.elements.dynSize.value = c.dynSize === 'off' ? 'off' : 'on'; if (f.elements.jhSplit) f.elements.jhSplit.value = c.jhSplit === 'off' ? 'off' : 'on'; if (f.elements.exitEv) f.elements.exitEv.value = ['auto', 'shadow', 'off'].includes(c.exitEv) ? c.exitEv : 'auto'; // 📉⚖ v228.195
  if (f.elements.meetRep) f.elements.meetRep.value = mrpMode(c); // 📑 v228.196
  if (f.elements.reScore) f.elements.reScore.value = sfxMode(c); // 🧭 v228.202
  if (f.elements.riskEase) f.elements.riskEase.value = reMode(c); // 🛡 v228.199
  if (f.elements.tkRR) f.elements.tkRR.value = ['auto', 'shadow', 'off'].includes(c.tkRR) ? c.tkRR : 'auto'; // 🔧 점검 ⑤
  if (f.elements.tkExh) f.elements.tkExh.value = ['auto', 'shadow', 'off'].includes(c.tkExh) ? c.tkExh : 'auto'; // 🌋
  if (f.elements.huntDip) f.elements.huntDip.value = ['auto', 'shadow', 'off'].includes(c.huntDip) ? c.huntDip : 'auto'; // 🔥↘ v228.128
  if (f.elements.huntBase) f.elements.huntBase.value = ['shadow', 'auto', 'off'].includes(c.huntBase) ? c.huntBase : 'shadow'; // 🔧 v226.16
  if (f.elements.huntTaro) f.elements.huntTaro.value = ['auto', 'shadow', 'off'].includes(c.huntTaro) ? c.huntTaro : 'auto'; // 📈 v225.2
  if (f.elements.sqzHist) f.elements.sqzHist.value = ['auto', 'off', 'on'].includes(c.sqzHist) ? c.sqzHist : 'auto'; // 🗜 v226.29
  if (f.elements.mfeTgt) f.elements.mfeTgt.value = ['auto', 'shadow', 'off'].includes(c.mfeTgt) ? c.mfeTgt : 'auto'; // 📏 v228.45
  if (f.elements.tgtFit) f.elements.tgtFit.value = ['auto', 'off', 'on'].includes(c.tgtFit) ? c.tgtFit : 'auto'; // 🎯 v228.91
  for (const k of ['deskSwap', 'inspRule', 'inspGray']) if (f.elements[k]) f.elements[k].value = ['auto', 'shadow', 'off'].includes(c[k]) ? c[k] : k === 'deskSwap' ? 'auto' : 'shadow'; // 🎯🔍 v226.19 (기본 그림자 · 🎯 v226.24 1시간 교체는 기본 자동)
  if (f.elements.deskEntry) f.elements.deskEntry.value = c.deskEntry === 'maker' ? 'maker' : 'step'; // 🎯 v225
  if (f.elements.deskFam) f.elements.deskFam.value = c.deskFam === 'off' ? 'off' : 'on'; // 🟢 v228.68 유진 신호 종류 증명
  for (const k of ['famFast', 'tkTgSl']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'live'; // 🎯 v228.x 유진 빨리 실전 · 목표≥손절
  if (f.elements.deskTrial) f.elements.deskTrial.value = c.deskTrial === 'off' ? 'off' : 'auto'; // 🟡 유진 시험 매수
  if (f.elements.deskRe) f.elements.deskRe.value = c.deskRe === 'off' ? 'off' : 'auto'; // ↩ v228.38 눌림 재진입
  if (f.elements.deskBt) f.elements.deskBt.value = c.deskBt === 'off' ? 'off' : 'auto'; // 📚 v228.38 봉 증명
  for (const k of ['yjUp', 'yjFlow', 'yjTune', 'yjLadder']) if (f.elements[k]) f.elements[k].value = ['auto', 'shadow', 'off'].includes(c[k]) ? c[k] : 'auto'; // 👀⚡🔧🪜 v228.45 유진 업그레이드
  for (const k of ['deskEvNet', 'cgRescue', 'deskRty']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'auto'; // 🔓 v228.44
  if (f.elements.deskScore) f.elements.deskScore.value = c.deskScore === 'off' ? 'off' : 'on'; // 🧠 v228.70
  if (f.elements.deskLock) f.elements.deskLock.value = ['auto', 'shadow', 'off'].includes(c.deskLock) ? c.deskLock : 'auto'; // 🔒 v228.64 유진 이익 잠금
  if (f.elements.tpLimit) f.elements.tpLimit.value = ['auto', 'shadow', 'off'].includes(c.tpLimit) ? c.tpLimit : 'auto'; // 🎯 v228.69 목표가 미리 걸기
  if (f.elements.yjStop) f.elements.yjStop.value = ['auto', 'shadow', 'off'].includes(c.yjStop) ? c.yjStop : 'auto'; // 🛑 v228.47 유진 손절 위치 학습
  if (f.elements.deskWide) f.elements.deskWide.value = c.deskWide === 'off' ? 'off' : 'auto'; // 📏 유진 손절 폭 ATR 맞춤
  if (f.elements.deskRg) f.elements.deskRg.value = ['auto', 'shadow', 'off'].includes(c.deskRg) ? c.deskRg : 'auto'; // 📉 v228.53
  if (f.elements.ind4) f.elements.ind4.value = c.ind4 === 'off' ? 'off' : 'on'; // 📊 v228.70
  if (f.elements.deskLoose) f.elements.deskLoose.value = ['auto', 'on', 'off'].includes(c.deskLoose) ? c.deskLoose : 'auto'; // 🎯 v226.31
  if (f.elements.deskMaxOpen) f.elements.deskMaxOpen.value = String(DMX_OPTS.includes(+c.deskMaxOpen) ? +c.deskMaxOpen : 10); // 🎯 v212 · 📦 v228.68 기본 10 (예전 5)
  for (const k of ['codeLane', 'staleExit', 'exitHold', 'wickConfirm', 'limitSell', 'leadLane']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; // 📐😴 v202
  if (f.elements.slipAuto) f.elements.slipAuto.value = c.slipAuto === 'off' ? 'off' : 'auto'; // 📏 v228.41
  if (f.elements.staleMin) f.elements.staleMin.value = [30, 45, 60].includes(+c.staleMin) ? String(+c.staleMin) : 'auto'; // 😴 v202
  for (const k of ['fakeDropStop', 'confGate']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; // 🪤🎚 v196
  if (f.elements.buyStrength) f.elements.buyStrength.value = BS_LEVELS.includes(c.buyStrength) ? c.buyStrength : 'normal'; // 💪 v196 매수 강도
  if (f.elements.maxLossPct && !(+c.maxLossPct > 0)) f.elements.maxLossPct.value = ''; // 💪 비우면 매수 강도 따라감
  { const n = document.getElementById('bs-note'); if (n) try { const k = bsKnobs(c), tl = tuneLine(k); let fn = ''; try { fn = fitNote(c, engine.equity?.() || c.capitalKRW); } catch { fn = ''; } n.textContent = `지금: ${bsLine(k)}${tl ? ` · 📐 ${tl}` : ''} · 🌵 오토에서 후보가 있는데 3시간 못 사면 한 단계 낮춤 (산 뒤·연속 손실 2번·날짜 바뀜에 되돌림) · 큰 악재·하루 손실 브레이크·진짜 하락·손절은 안 낮춤${fn ? ` · 📦 ${fn}` : ''}`; } catch { /* 글만 */ } } // 💪 v196 지금 숫자 · 자동 맞춤
  for (const k of ['zenXr', 'gateNet', 'autT', 're60']) f.elements[k].value = String(c[k] !== false);
  if (f.elements.yearTest) f.elements.yearTest.value = String(c.yearTest !== false); // 📈 v189 1년 시험 // 🎯 ✋·🚪 규칙대로 팔았으면 · 🧪 부검 정직한 시험 · 🔁 60분 재매수
  f.elements.teamCheck.value = String(c.teamCheck !== false); f.elements.nearFill.value = String(!!c.nearFill);
  f.elements.maxReview.value = String(c.secondLook === false ? 1 : (c.maxReview ?? 2)); f.elements.waitEntry.value = String(c.waitEntry !== false); f.elements.protect.value = String(c.protect !== false); f.elements.sellMeet.value = String(c.sellMeet !== false); f.elements.social.value = String(c.social !== false); f.elements.riskTeam.value = String(c.riskTeam !== false); f.elements.upbit.value = String(c.upbit !== false); for (const k of ['autopsy', 'squeeze', 'breadth', 'agreeSize', 'livePrice', 'targetLock', 'zenCheck', 'zenWhy', 'feeGate', 'fastStop', 'limitBuy', 'execPick', 'sellFix', 'reMeet', 'preCheck', 'dangerSize', 'splitBuy', 'strongExit', 'scoreLearn', 'rankGate', 'analog', 'scoreSize', 'binance', 'btcGuard', 'confCalib', 'slipLearn', 'strongBonus', 'scout', 'entryAuto', 'meetGate', 'timingProbe', 'strongFast', 'review', 'upGate', 'confirmEntry', 'codeCrew', 'autoTune']) f.elements[k].value = String(c[k] !== false); f.elements.aceCode.value = String(c.aceCode === true); /* 🧠 v226.17 승우 코드 판정은 직접 켜야 켜짐 */ f.elements.dipWait.value = c.dipWait === true ? 'true' : (c.dipWait === 'shadow' || c.dipShadow !== false) ? 'shadow' : 'false'; /* 🚀⑥ */ for (const k of ['restProbe', 'deskEvLoose', 'waitKeep', 'brdBand', 'waitGo', 'dipGo']) if (f.elements[k]) f.elements[k].value = String(c[k] !== false); /* 🚀 */ f.elements.tradeReflect.value = String(c.tradeReflect === true);
  for (const a of AM) f.elements['am-' + a].value = c.agentModels?.[a] || S.DEFAULT_SETTINGS.agentModels[a];
  if (stfOn(c)) for (const a of Object.keys(STF_AM)) if (f.elements['am-' + a]) f.elements['am-' + a].value = 'stf'; // 🧠 v228.76 1층 모델 칸 (stfPlan 과 같이 움직임)
  if (f.elements['am-ACE'] && c.aceHk !== 'off') f.elements['am-ACE'].value = 'hk'; // 👔 v228.68 승우 Haiku 도 모델 고르기에 (aceHk 와 같이 움직임)
  f.elements.always.value = String(!!c.schedule.always);
  f.elements.wdS.value = c.schedule.weekday[0]; f.elements.wdE.value = c.schedule.weekday[1];
  f.elements.weS.value = c.schedule.weekend[0]; f.elements.weE.value = c.schedule.weekend[1];
  f.elements.holidays.value = (c.schedule.holidays || []).join(', ');
  f.elements.favorites.value = c.favorites.join(', ');
  f.elements.coinMode.value = c.coinMode || 'auto';
  f.elements.sound.value = c.sound || 'on';
  if (f.elements.office3d) f.elements.office3d.value = c.office3d !== false && skinV(c.officeSkin) !== '3d' ? c.officeSkin : String(c.office3d !== false); // 🏢 v193
  if (f.elements.lab3d) f.elements.lab3d.value = c.lab3d === 'off' ? 'off' : 'on'; // 🧪 v228.76
  if (f.elements.vdCap) f.elements.vdCap.value = [0, 25, 50, 100].includes(+c.vdCap) ? String(+c.vdCap) : '0'; // 📶 v228.50
  if (f.elements.srvMode) f.elements.srvMode.value = c.srvMode === 'view' ? 'view' : 'off'; // ☁️ v226 서버 보기
  if (f.elements.autoBak) f.elements.autoBak.value = String(c.autoBak !== false); // 💾 v228.17
  if (f.elements.groupReview) f.elements.groupReview.value = String(c.groupReview !== false); // 🗣 v220
  if (f.elements.fx3d) f.elements.fx3d.value = String(c.fx3d !== false); // 🏆 v226.13
  if (f.elements.reportCarry) f.elements.reportCarry.value = String(c.reportCarry !== false); // 📄 v226.18
  if (f.elements.autoSleepMin) f.elements.autoSleepMin.value = String([5, 10, 30].includes(+c.autoSleepMin) ? +c.autoSleepMin : 0); // 🌙 v193
  tgFormFill(f, c); // ✈️ v216
  drawCoins();
  sui?.loaded(); // ⚙ v177 바뀜 점 · 저장 안 한 변경 수
}
// 분석할 코인 고르기
const POPULAR = ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE', 'ADA', 'TRX', 'LINK', 'SUI', 'AVAX', 'XLM', 'HBAR', 'BCH', 'DOT', 'NEAR', 'APT', 'ONDO', 'SHIB', 'PEPE', 'UNI'];
const favList = () => $('#settings').elements.favorites.value.split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
function drawCoins() {
  const f = $('#settings'), fav = favList(), mode = f.elements.coinMode.value || 'auto';
  document.querySelectorAll('[data-cm]').forEach(b => b.classList.toggle('on', b.dataset.cm === mode));
  $('#coin-chips').innerHTML = [...new Set([...POPULAR, ...fav])].map(c => `<button type="button" data-coin="${esc(c)}" class="${fav.includes(c) ? 'on' : ''}">${esc(c)}</button>`).join('');
}
$('#coin-chips').onclick = e => {
  const c = e.target.dataset?.coin; if (!c) return;
  const fav = favList(), i = fav.indexOf(c);
  if (i >= 0) fav.splice(i, 1); else fav.push(c);
  $('#settings').elements.favorites.value = fav.join(', '); drawCoins(); beep(SFX.tap, 0.03);
};
document.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { $('#settings').elements.coinMode.value = b.dataset.cm; drawCoins(); beep(SFX.tap, 0.03); });
$('#settings').elements.favorites.addEventListener('change', drawCoins);
// 저장된 모델 칸 (☁️ 서버 보기면 서버 설정 · 아니면 이 폰) — 칸을 되돌릴 때 씀
function amSaved() { try { return (viewOnNow() ? srvMerged() : S.settings()).agentModels || {}; } catch { return S.settings().agentModels || {}; } }
// 👔 v228.68 승우 모델 칸 ↔ Haiku 결재 칸 같이 움직임 (Haiku 고르면 켬 · 다른 모델 고르면 끔)
{ const f = $('#settings'), am = f.elements['am-ACE'], hk = f.elements.aceHk;
  if (am && hk) { am.addEventListener('change', () => { hk.value = am.value === 'hk' ? 'on' : 'off'; }); hk.addEventListener('change', () => { if (hk.value === 'on') am.value = 'hk'; else if (am.value === 'hk') { const v = amSaved()?.ACE; am.value = v && !['hk', 'stf'].includes(v) ? v : S.DEFAULT_SETTINGS.agentModels.ACE; } }); } }
// 🧠 v228.76 1층 모델 칸 ↔ ⚙ stfPlan 같이 움직임 ('1층 모델' 고르면 켬 · 그 칸들 중 하나라도 다른 모델 고르면 끔 → 나머지 칸은 저장된 모델로)
{ const f = $('#settings'), sp = f.elements.stfPlan, K = Object.keys(STF_AM).filter(a => f.elements['am-' + a]);
  const stored = a => { const v = amSaved()?.[a]; return v && v !== 'stf' ? v : S.DEFAULT_SETTINGS.agentModels[a]; };
  const all = on => { for (const a of K) { const el = f.elements['am-' + a]; if (on) el.value = 'stf'; else if (el.value === 'stf') el.value = stored(a); } };
  if (sp) { sp.addEventListener('change', () => all(sp.value !== 'off')); for (const a of K) f.elements['am-' + a].addEventListener('change', ev => { if (ev.target.value === 'stf') { sp.value = 'on'; all(true); } else if (sp.value !== 'off') { sp.value = 'off'; all(false); } }); } }
// 👥 v228.89 ⚙ 지금 실제 방식 표: 지금 도는 설정(☁️ 서버 보기면 서버 설정) + 지금 상태(☁️ 서버 값 st.sf·mx·ah·dh)
function viewOnNow() { try { return !!viewer?.on && !!srvCfg; } catch { return false; } } // 처음 채울 때는 아직 서버 설정 전
function crewNowHtml() {
  let vw = false; try { vw = !!viewer?.on; } catch { vw = false; }
  const st = engine.st || {};
  return crewHtml(viewOnNow() ? srvMerged() : engine.cfg, crewState(vw ? { sf: st.sf, mx: st.mx, ah: st.ah, dh: st.dh, tp: st.tp, sk: st.sk, lm: st.lm } : null));
}
// 회색 칸: 화면 값 그대로 저장하면 될 설정으로 판정 (고치는 동안 바로 따라감)
function crewIdle() { const f = $('#settings'); const c = formToCfg(f, viewOnNow() ? srvMerged() : null).c; return selUse(c, Object.fromEntries([...f.elements].filter(e => /^am-/.test(e.name)).map(e => [e.name, e.value]))); }
// ⚙ v228.89 화면 칸 → 저장할 설정 (부작용 없음 · 검사·저장은 onsubmit) · base: 이 폰 설정 (☁️ 서버 보기면 서버 설정 + 이 폰 키)
//  저장 줄 '저장 안 한 변경 N개'(서버 보기)도 이걸로 셈 → 저장 때 보내는 칸과 같은 diff
function formToCfg(f, base = null) {
  const B = base || S.settings(), c = structuredClone(B);
  for (const k of ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayIP', 'model', 'mode']) c[k] = f.elements[k].value.trim();
  c.style = f.elements.style.value === 'swing' ? 'swing' : 'scalp';
  c.agentModels = Object.fromEntries(AM.map(a => [a, ['hk', 'stf'].includes(f.elements['am-' + a].value) ? (B.agentModels?.[a] && !['hk', 'stf'].includes(B.agentModels[a]) ? B.agentModels[a] : S.DEFAULT_SETTINGS.agentModels[a]) : f.elements['am-' + a].value])); // 🐞 v228.89 되돌릴 모델은 base 에서 (서버 보기면 서버 설정 · 예전엔 이 폰 설정이 서버로 감) // 🧠 v228.76 'stf' 도 (stfPlan 으로 · 모델 칸엔 저장된 값 그대로) // 👔 v228.68 'hk' 는 aceHk 로 (모델 칸엔 Fable 그대로 · 되돌릴 때 씀)
  c.breakerHardStop = f.elements.breakerHardStop.value === 'true';
  c.simGate = f.elements.simGate.value !== 'false';
  for (const k of ['sprSkip', 'driftWait']) c[k] = f.elements[k].value !== 'false'; // 📏 · ⏱
  c.chaseWait = f.elements.chaseWait.value !== 'false'; // 🪝
  c.waitTune = f.elements.waitTune.value !== 'false'; // ⏳
  c.wideWatch = f.elements.wideWatch.value !== 'false'; // 📡
  c.fastLane = f.elements.fastLane.value !== 'false'; // ⚡
  c.newsWatch = f.elements.newsWatch.value !== 'false'; // 📰
  if (f.elements.newsCoinness) { const v = f.elements.newsCoinness.value; c.newsCoinness = CN_MODES.includes(v) ? v : 'auto'; } // ⚡ v226.35
  c.fut5 = f.elements.fut5.value !== 'false'; c.mcap = f.elements.mcap.value !== 'false'; // 📊
  { const v = f.elements.themeLane.value; c.themeLane = ['auto', 'shadow', 'off'].includes(v) ? v : 'auto'; } // 🧩
  c.chiefReport = f.elements.chiefReport.value !== 'false'; // 🧑‍💼
  if (f.elements.research) c.research = f.elements.research.value === 'off' ? 'off' : 'on'; // 🔬 v201
  c.bePlus = f.elements.bePlus.value !== 'false'; // 🛟 BE+
  c.ghostCost = f.elements.ghostCost.value !== 'false'; // 👻 유령 실제 비용
  c.exitPick = f.elements.exitPick.value !== 'false'; // 📐 모든 매수 매도 방식
  c.taroPromote = f.elements.taroPromote.value !== 'false'; // 📈 민재 코드 승격
  { const v = f.elements.inspectPanel.value; c.inspectPanel = ['auto', 'shadow', 'off'].includes(v) ? v : 'off'; } // 🔍 감사관 다인
  if (f.elements.rescueBuy) { const v = f.elements.rescueBuy.value; c.rescueBuy = RESCUE_MODES.includes(v) ? v : 'auto'; } // 🔍 구조 매수
  if (f.elements.passBrake) { const v = f.elements.passBrake.value; c.passBrake = BAR_MODES.includes(v) ? v : 'auto'; } // 🛑 통과 구간 브레이크
  if (f.elements.grayZone) { const v = f.elements.grayZone.value; c.grayZone = GRAY_MODES.includes(v) ? v : 'auto'; } // 🌫 v171 회색 구간
  if (f.elements.makerBuy) { const v = f.elements.makerBuy.value; c.makerBuy = MAKER_MODES.includes(v) ? v : 'auto'; } // 💱 v173
  if (f.elements.hourGate) { const v = f.elements.hourGate.value; c.hourGate = HOUR_MODES.includes(v) ? v : 'auto'; } // 🕒 v173
  for (const k of ['softGate', 'drought']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'auto'; // 🟠🏜 v228.43
  if (f.elements.evGate) { const v = f.elements.evGate.value; c.evGate = EV_MODES.includes(v) ? v : 'auto'; } // 🎯 v179
  for (const k of ['newsCal', 'regimeW']) if (f.elements[k]) { const v = f.elements[k].value; c[k] = ['shadow', 'off'].includes(v) ? v : 'auto'; } // 📰🧭 v228.46
  if (f.elements.gridGuard) c.gridGuard = ['shadow', 'off'].includes(f.elements.gridGuard.value) ? f.elements.gridGuard.value : 'auto'; // 🛠 v228.106
  if (f.elements.meetUnblock) { const v = f.elements.meetUnblock.value; c.meetUnblock = ['on', 'off'].includes(v) ? v : 'auto'; } // 🚪 v228.97
  for (const k of ['wgtKeep', 'learnMore']) if (f.elements[k]) { const v = f.elements[k].value; c[k] = ['on', 'off'].includes(v) ? v : 'auto'; } // ⚖️📐 v228.92
  if (f.elements.barLow) { const v = f.elements.barLow.value; c.barLow = ['on', 'off'].includes(v) ? v : 'auto'; } // 📉 v228.98 (기준표는 저장 뒤 blSync · formToCfg 는 미리 보기에도 쓰여 여기선 안 바꿈)
  if (f.elements.tourney) { const v = f.elements.tourney.value; c.tourney = TN_MODES.includes(v) ? v : 'auto'; } // 🏆 v180
  if (f.elements.cnBonus) { const v = f.elements.cnBonus.value; c.cnBonus = CNB_MODES.includes(v) ? v : 'auto'; } // 🤝 v182
  if (f.elements.chartFeat) { const v = f.elements.chartFeat.value; c.chartFeat = CF_MODES.includes(v) ? v : 'auto'; } // 📊 v190
  if (f.elements.bigLane) { const v = f.elements.bigLane.value; c.bigLane = BIG_MODES.includes(v) ? v : 'auto'; } // 🐘 v186
  if (f.elements.bigDca) { const v = f.elements.bigDca.value; c.bigDca = DCA_MODES.includes(v) ? v : 'auto'; } // 🐘 v187
  if (f.elements.scalpSplit) { const v = f.elements.scalpSplit.value; c.scalpSplit = SSP_MODES.includes(v) ? v : 'auto'; } // ✂ v226.26
  if (f.elements.voteSize) { const v = f.elements.voteSize.value; c.voteSize = VZ_MODES.includes(v) ? v : 'shadow'; } // 🗳 v226.12
  if (f.elements.voteEsc) { const v = f.elements.voteEsc.value; c.voteEsc = VS_MODES.includes(v) ? v : 'shadow'; } // ⚖ v226.12
  if (f.elements.lowCut) c.lowCut = f.elements.lowCut.value === 'off' ? 'off' : 'auto'; // 🤖 v226.32
  if (f.elements.dainPred) c.dainPred = f.elements.dainPred.value === 'off' ? 'off' : 'auto'; // 🔮 v228.34
  if (f.elements.aceVeto) c.aceVeto = f.elements.aceVeto.value === 'off' ? 'off' : 'auto'; // 👔 v228.34
  if (f.elements.simPass) c.simPass = ['shadow', 'off'].includes(f.elements.simPass.value) ? f.elements.simPass.value : 'auto'; // 🎯 v228.51
  if (f.elements.flagTune) c.flagTune = ['shadow', 'off'].includes(f.elements.flagTune.value) ? f.elements.flagTune.value : 'auto'; // 🔧 v228.46
  if (f.elements.depthCap) c.depthCap = f.elements.depthCap.value === 'off' ? 'off' : 'on'; // 🌊 v228.46
  for (const k of ['jhUp', 'jhCal', 'jhFlow']) if (f.elements[k]) c[k] = jhMode({ [k]: f.elements[k].value }, k); // 📡 v228.45
  if (f.elements.consensusSplit) { const v = f.elements.consensusSplit.value; c.consensusSplit = SPLIT_MODES.includes(v) ? v : 'auto'; } // 🤝 v180
  if (f.elements.burstOnce) c.burstOnce = f.elements.burstOnce.value !== 'false'; // 🔁 v171 같은 몰림 한 번만
  for (const k of ['simLow', 'scene2', 'simPick']) if (f.elements[k]) { const v = f.elements[k].value; c[k] = UP_MODES.includes(v) ? v : 'auto'; } // 🎲 v172 시완 개선
  v175FormSave(f, c); // 🌏📅💸🔭✖ v175
  c.debateNumeric = f.elements.debateNumeric.value !== 'false'; // 🗣 숫자 토론
  if (f.elements.stockMock) c.stockMock = f.elements.stockMock.value !== 'false'; // 📈 v228.172 주식 모의
  if (f.elements.stockSwingMode) c.stockSwingMode = f.elements.stockSwingMode.value === 'half' ? 'half' : 'nvdl'; // 📈 v228.173
  if (f.elements.stockLockMode) c.stockLockMode = f.elements.stockLockMode.value === 'manual' ? 'manual' : 'auto'; // 📈 v228.173
  if (f.elements.krTeam) c.krTeam = ['shadow', 'off'].includes(f.elements.krTeam.value) ? f.elements.krTeam.value : 'live'; // 🇰🇷 v228.183 국내 3칸
  if (f.elements.yjStock) c.yjStock = yjsMode({ yjStock: f.elements.yjStock.value }); // 📈 v228.184 유진 주식 두뇌 · v228.186 스캔 (기본)
  if (f.elements.yjPaper) c.yjPaper = f.elements.yjPaper.value === 'stop' ? 'stop' : 'on'; // 📒 v228.187
  if (f.elements.yjStockWatch) { const n = Math.round(+f.elements.yjStockWatch.value); c.yjStockWatch = n >= 1 ? Math.min(20, n) : 20; }
  if (f.elements.stockSumAt) { const v = String(f.elements.stockSumAt.value || '').trim().toLowerCase(); if (v === 'off' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) c.stockSumAt = v; } // 🧠 v228.174 아이 요약 시각 (틀린 값은 예전 그대로)
  if (f.elements.odReuse) c.odReuse = f.elements.odReuse.value === 'true'; // ♻ v228.20
  if (f.elements.openDebate) c.openDebate = f.elements.openDebate.value !== 'false'; // 🗣 v188 토론 항상 열기
  if (f.elements.zenOff) c.zenOff = f.elements.zenOff.value !== 'false'; // 🧑‍⚖️ v191 도현 빼기
  if (f.elements.inspTerr) c.inspTerr = f.elements.inspTerr.value !== 'false'; // ⛔ v228.16
  if (f.elements.dainPass) c.dainPass = f.elements.dainPass.value === 'off' ? 'off' : 'live'; // 🏅 v228.175
  if (f.elements.yjContra) c.yjContra = ['shadow', 'off'].includes(f.elements.yjContra.value) ? f.elements.yjContra.value : 'auto'; // 🎯 v228.178
  if (f.elements.dainAi) c.dainAi = f.elements.dainAi.value === 'true'; // 📝 v228.20
  if (f.elements.dainHk) c.dainHk = ['on', 'off'].includes(f.elements.dainHk.value) ? f.elements.dainHk.value : 'shadow'; // 📝 v228.39
  if (f.elements.dainMix) c.dainMix = ['shadow', 'off'].includes(f.elements.dainMix.value) ? f.elements.dainMix.value : 'auto'; // 🤝 v228.102
  if (f.elements.aceOnly) c.aceOnly = f.elements.aceOnly.value === 'mix' ? 'mix' : 'hk'; // 👔 v228.208
  if (f.elements.aceFab) c.aceFab = f.elements.aceFab.value === 'on' ? 'on' : 'off'; // 💸 v228.203
  if (f.elements.aceHk) c.aceHk = f.elements.aceHk.value === 'off' ? 'off' : 'on'; // 👔 v228.46
  if (f.elements.stfPlan) c.stfPlan = f.elements.stfPlan.value === 'off' ? 'off' : 'on'; // 🧠 v228.76
  if (f.elements.mixA) c.mixA = ['shadow', 'off'].includes(f.elements.mixA.value) ? f.elements.mixA.value : 'auto'; // 🤝 v228.84
  if (f.elements.riskLearn) c.riskLearn = ['shadow', 'off'].includes(f.elements.riskLearn.value) ? f.elements.riskLearn.value : 'auto'; // 🛡 v228.99
  if (f.elements.moreBuys) c.moreBuys = ['shadow', 'off'].includes(f.elements.moreBuys.value) ? f.elements.moreBuys.value : 'auto'; // 🛒 v228.106
  if (f.elements.dupWait) c.dupWait = f.elements.dupWait.value === 'off' ? 'off' : 'live'; // ⏳⏳ v228.137
  for (const k of ['dainSoft', 'waitReal', 'yjSeat']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // 👔 v228.x 회의 매수 늘리기 3가지
  if (f.elements.seatSwap) c.seatSwap = f.elements.seatSwap.value === 'off' ? 'off' : 'live'; // 🪑 v228.x
  if (f.elements.meetFloor) c.meetFloor = f.elements.meetFloor.value === 'off' ? 'off' : 'live'; // 🛎 v228.x
  if (f.elements.tideBar) c.tideBar = f.elements.tideBar.value === 'off' ? 'off' : 'live'; // 🌊 v228.x
  for (const k of ['strongBuy', 'baseBySize']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // 💪🤝 v228.x
  for (const k of ['baseBySrc', 'hideBase']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // 🔓 v228.x 바탕 출처별 · 승우엔 바탕 숨김
  for (const k of ['wMeet', 'oppCost', 'scalpCrit']) if (f.elements[k]) c[k] = ['auto', 'shadow', 'off'].includes(f.elements[k].value) ? f.elements[k].value : 'scout'; // 🔓 v228.x B안 · 🚩 정찰 실전 기본
  if (f.elements.scoutExit) c.scoutExit = f.elements.scoutExit.value === 'off' ? 'off' : 'live'; // 🔓 v228.x B4
  if (f.elements.candFix) c.candFix = ['auto', 'shadow', 'off'].includes(f.elements.candFix.value) ? f.elements.candFix.value : 'live'; // 🔎 v228.x
  for (const k of ['scoreCenter', 'sigCand']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // ⚖🎯 v228.x
  if (f.elements.meetTwo) c.meetTwo = f.elements.meetTwo.value === 'off' ? 'off' : 'live'; // 👯 v228.x
  if (f.elements.sceneGuard) c.sceneGuard = f.elements.sceneGuard.value === 'off' ? 'off' : 'live'; // 🛡 v228.x
  if (f.elements.shakeGate) c.shakeGate = f.elements.shakeGate.value === 'off' ? 'off' : 'live'; // 🚧 v228.x
  if (f.elements.sceneEv) c.sceneEv = ['shadow', 'off'].includes(f.elements.sceneEv.value) ? f.elements.sceneEv.value : 'auto'; // 📈 v228.x
  for (const k of ['wFloor', 'devil']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // ⚖🗣 v228.x
  if (f.elements.aceAggr) c.aceAggr = f.elements.aceAggr.value === 'off' ? 'off' : 'live'; // 🔥 v228.x
  for (const k of ['aceMiss', 'aceTune']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // 🧪📈 v228.x
  if (f.elements.dangol) c.dangol = f.elements.dangol.value === 'off' ? 'off' : 'live'; // 🎯 v228.x 유진 단골 10
  if (f.elements.upShadow) c.upShadow = f.elements.upShadow.value === 'off' ? 'off' : 'on'; // 🏯 v228.x 업비트 그림자
  if (f.elements.upFeePct) { const v = f.elements.upFeePct.value, x = +v; c.upFeePct = v !== '' && Number.isFinite(x) && x >= 0 && x <= 1 ? x : 0.05; }
  if (f.elements.wFloorX) { const x = +f.elements.wFloorX.value; c.wFloorX = Number.isFinite(x) && x >= 0.3 && x <= 1 ? x : 0.7; }
  if (f.elements.scoreBonus) c.scoreBonus = f.elements.scoreBonus.value === 'off' ? 'off' : 'live'; // 🏅 v228.x
  if (f.elements.aceMore) c.aceMore = ['shadow', 'off'].includes(f.elements.aceMore.value) ? f.elements.aceMore.value : 'live'; // 👔 v228.111
  if (f.elements.mixRe) c.mixRe = ['auto', 'shadow', 'off'].includes(f.elements.mixRe.value) ? f.elements.mixRe.value : 'live'; // 🤝 v228.100 · ✅ v228.106 기본 'live'
  if (f.elements.resistSoft) c.resistSoft = ['off', 'on'].includes(f.elements.resistSoft.value) ? f.elements.resistSoft.value : 'auto'; // 🧱 v228.89
  for (const k of ['strongPick', 'deskStrong']) if (f.elements[k]) c[k] = ['off', 'on'].includes(f.elements[k].value) ? f.elements[k].value : 'auto'; // 💪 v228.91
  if (f.elements.aceCond) c.aceCond = ['shadow', 'off'].includes(f.elements.aceCond.value) ? f.elements.aceCond.value : 'auto'; // ⏳ v228.67
  if (f.elements.aceFlow) c.aceFlow = f.elements.aceFlow.value === 'off' ? 'off' : 'on'; // 📊 v228.67
  if (f.elements.aceNote) c.aceNote = f.elements.aceNote.value === 'off' ? 'off' : 'auto'; // 📝 v228.67
  if (f.elements.tmMode) c.tmMode = ['act', 'off'].includes(f.elements.tmMode.value) ? f.elements.tmMode.value : 'shadow'; // ⏳ v228.45
  if (f.elements.jhTm) c.jhTm = ['shadow', 'off'].includes(f.elements.jhTm.value) ? f.elements.jhTm.value : 'auto'; // ⏳ v228.48
  if (f.elements.tgMiss) c.tgMiss = f.elements.tgMiss.value === 'off' ? 'off' : 'on'; // 🎯 v228.50 못 삼 알림
  if (f.elements.deskAdd) c.deskAdd = f.elements.deskAdd.value === 'off' ? 'off' : 'on'; // ➕ v228.62 보유 코인 추가 매수
  if (f.elements.posLock) c.posLock = ['on', 'shadow', 'off'].includes(f.elements.posLock.value) ? f.elements.posLock.value : 'on'; // 🔒 v228.66 보유 이익 잠금
  if (f.elements.profitLock) c.profitLock = ['live', 'shadow', 'off'].includes(f.elements.profitLock.value) ? f.elements.profitLock.value : 'shadow'; // 🔒📡 v228.179 번 돈 지키기
  if (f.elements.deskTl) c.deskTl = f.elements.deskTl.value === 'off' ? 'off' : 'on'; // 📐 v228.70 추세선 돌파
  if (f.elements.brkClose) c.brkClose = ['on', 'shadow', 'off'].includes(f.elements.brkClose.value) ? f.elements.brkClose.value : 'on'; // ✅ v228.70 돌파 마감 확인
  if (f.elements.runTl) c.runTl = ['on', 'shadow', 'off'].includes(f.elements.runTl.value) ? f.elements.runTl.value : 'on'; // 📈 v228.70 남은 몫 추세선 매도
  for (const k of ['keyChk', 'srvHealth', 'monthRep']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; // 🔐🩺📅 v228.69
  if (f.elements.probeGuard) c.probeGuard = f.elements.probeGuard.value === 'off' ? 'off' : 'auto'; // 🧪 v228.181 맛보기 성적표
  for (const k of ['labCw', 'labMj', 'labEh']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; // 🧪 v228.79 B1 채원·무진·은호
  for (const k of ['labIa', 'labHr', 'labSy']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; if (f.elements.labTy) c.labTy = ['auto', 'shadow', 'off'].includes(f.elements.labTy.value) ? f.elements.labTy.value : 'auto'; // 🧪 v228.82 B1 이안·하람·소율 · 📍 태윤
  for (const k of ['labQa', 'refGate']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; // 🩺🧮 v228.92 B1 보미 · 규리
  if (f.elements.labMemo) c.labMemo = ['auto', 'shadow', 'off'].includes(f.elements.labMemo.value) ? f.elements.labMemo.value : 'auto'; // 📌 v228.125
  if (f.elements.labMeet) c.labMeet = ['on', 'board', 'off'].includes(f.elements.labMeet.value) ? f.elements.labMeet.value : 'on'; // 🏛 v228.103 B1 연구실 회의실
  if (f.elements.meetSmall) c.meetSmall = f.elements.meetSmall.value === 'off' ? 'off' : 'on'; // 🪙 v228.232
  if (f.elements.huntBtcSmall) c.huntBtcSmall = f.elements.huntBtcSmall.value === 'off' ? 'off' : 'on'; // 🔥 v228.234
  if (f.elements.meetCode) c.meetCode = f.elements.meetCode.value === 'off' ? 'off' : 'on'; if (f.elements.meetOne) { c.meetOne = f.elements.meetOne.value === 'off' ? 'off' : 'on'; c.gichanAi = f.elements.gichanAi.value === 'on' ? 'on' : 'off'; c.meetKrw = f.elements.meetKrw.value || '15000'; } if (f.elements.meetLine) c.meetLine = f.elements.meetLine.value === 'off' ? 'off' : 'on'; if (f.elements.siwanGate) c.siwanGate = f.elements.siwanGate.value === 'off' ? 'off' : 'on'; if (f.elements.confScore) c.confScore = f.elements.confScore.value === 'off' ? 'off' : 'shadow'; if (f.elements.cardVote) c.cardVote = f.elements.cardVote.value === 'off' ? 'off' : 'on'; if (f.elements.swingC) c.swingC = f.elements.swingC.value === 'off' ? 'off' : 'on'; if (f.elements.swingLab) c.swingLab = f.elements.swingLab.value === 'off' ? 'off' : 'shadow'; if (f.elements.levLab) c.levLab = f.elements.levLab.value === 'off' ? 'off' : 'on'; if (f.elements.slRest) c.slRest = f.elements.slRest.value === 'off' ? 'off' : 'on'; if (f.elements.minhoCode) c.minhoCode = f.elements.minhoCode.value === 'haiku' ? 'haiku' : 'code'; if (f.elements.aceSign) c.aceSign = f.elements.aceSign.value === 'haiku' ? 'haiku' : 'code'; if (f.elements.twoTier) c.twoTier = f.elements.twoTier.value === 'off' ? 'off' : 'on'; for (const k of ['yjAlways', 'fastTrack']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; if (f.elements.meetEase) c.meetEase = f.elements.meetEase.value === 'off' ? 'off' : 'on'; if (f.elements.ksVote) c.ksVote = f.elements.ksVote.value === 'off' ? 'off' : 'on'; if (f.elements.talkFix) c.talkFix = f.elements.talkFix.value === 'off' ? 'off' : 'on'; if (f.elements.aceFast) c.aceFast = f.elements.aceFast.value === 'off' ? 'off' : 'on'; if (f.elements.aceNoCap) c.aceNoCap = f.elements.aceNoCap.value === 'off' ? 'off' : 'on'; // 🧮♾ v228.237
  if (f.elements.yjNight) c.yjNight = f.elements.yjNight.value === 'off' ? 'off' : 'on'; // 🌙 v228.231
  if (f.elements.tkOffSig) c.tkOffSig = f.elements.tkOffSig.value === 'off' ? 'off' : 'on';
  if (f.elements.tkRot) c.tkRot = f.elements.tkRot.value === 'day' ? 'day' : 'h1';
  for (const k of ['yhMore', 'buyMore', 'aggr15', 'neutCap', 'conf50', 'mixTpl', 'huntTight', 'tkFlow55', 'yjWide', 'yjHalf', 'yjHold', 'yjBlack', 'yjFocus']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; // 🏁 v228.209
  if (f.elements.tkSurge) c.tkSurge = ['shadow', 'off'].includes(f.elements.tkSurge.value) ? f.elements.tkSurge.value : 'on'; // 🚀 v228.205
  if (f.elements.tkBtcTight) c.tkBtcTight = f.elements.tkBtcTight.value === 'off' ? 'off' : 'on'; // 🛟 v228.204
  if (f.elements.techLanes) c.techLanes = ['live', 'shadow', 'off'].includes(f.elements.techLanes.value) ? f.elements.techLanes.value : 'live'; // 📐 v228.108
  if (f.elements.yjLearn) c.yjLearn = ['auto', 'shadow', 'off'].includes(f.elements.yjLearn.value) ? f.elements.yjLearn.value : 'auto'; // 🎯 v228.111
  if (f.elements.btcLead) c.btcLead = ['auto', 'shadow', 'off'].includes(f.elements.btcLead.value) ? f.elements.btcLead.value : 'auto'; // 🔗 v228.69
  if (f.elements.replayChk) c.replayChk = f.elements.replayChk.value === 'off' ? 'off' : 'on'; // ⏩ v228.69 과거 기록 검사
  if (f.elements.prune) c.prune = f.elements.prune.value === 'off' ? 'off' : 'on'; // 🧹 v228.69 오래된 그림자 정리
  if (f.elements.inspTerrCap) { const raw = String(f.elements.inspTerrCap.value ?? '').trim(), v = +raw; if (raw !== '' && Number.isFinite(v)) c.inspTerrCap = Math.round(capOf({ inspTerrCap: Math.min(100, Math.max(5, v)) }) * 100); } // 🐞 v228.16 빈칸이면 그대로 · 5~100 밖이면 가까운 끝 (예전: 말없이 25)
  if (f.elements.aceCap) c.aceCap = aceCapOf({ aceCap: f.elements.aceCap.value }); // 🧑‍⚖️ v226.33 20~200 · 비우면 80
  if (f.elements.chartScalp) c.chartScalp = f.elements.chartScalp.value === 'off' ? 'off' : 'on'; // 📐 v195
  if (f.elements.realtimeWs) c.realtimeWs = f.elements.realtimeWs.value === 'off' ? 'off' : 'on'; // ⚡ v197
  if (f.elements.instantMeet) c.instantMeet = f.elements.instantMeet.value === 'off' ? 'off' : 'on'; // 🎯 v198
  if (f.elements.multiJudge) c.multiJudge = mjMax({ multiJudge: f.elements.multiJudge.value }); // 🧾 v202
  if (f.elements.deskMode) c.deskMode = ['auto', 'shadow', 'off'].includes(f.elements.deskMode.value) ? f.elements.deskMode.value : 'auto'; // 🎯 v212
  if (f.elements.huntMode) c.huntMode = ['auto', 'shadow', 'off'].includes(f.elements.huntMode.value) ? f.elements.huntMode.value : 'auto'; // 🔥 v219
  if (f.elements.debateReasonW) { const v = f.elements.debateReasonW.value; c.debateReasonW = DVW_MODES.includes(v) ? v : 'auto'; } // 🗣📏 v225.7
  if (f.elements.debW) { const v = f.elements.debW.value; c.debW = DCW_MODES.includes(v) ? v : 'auto'; } // 🔄 v228.46
  if (f.elements.tgtUp) { const v = f.elements.tgtUp.value; c.tgtUp = TU_MODES.includes(v) ? v : 'auto'; } // 🎯 v228.218
  if (f.elements.riskPlan) { const v = f.elements.riskPlan.value; c.riskPlan = RP_MODES.includes(v) ? v : 'shadow'; } // 📝🛡 v226.9
  if (f.elements.tkMaker) c.tkMaker = ['auto', 'shadow', 'off'].includes(f.elements.tkMaker.value) ? f.elements.tkMaker.value : 'auto'; // 💱 v228.133
  if (f.elements.tkMakerSec) c.tkMakerSec = [10, 15, 20, 30].includes(+f.elements.tkMakerSec.value) ? +f.elements.tkMakerSec.value : 20; // 💱 v228.133
  if (f.elements.yjCombo) c.yjCombo = ['auto', 'shadow', 'off'].includes(f.elements.yjCombo.value) ? f.elements.yjCombo.value : 'auto'; // 🧪 v228.193
  if (f.elements.dynSize) c.dynSize = f.elements.dynSize.value === 'off' ? 'off' : 'on'; if (f.elements.jhSplit) c.jhSplit = f.elements.jhSplit.value === 'off' ? 'off' : 'on'; if (f.elements.exitEv) c.exitEv = ['auto', 'shadow', 'off'].includes(f.elements.exitEv.value) ? f.elements.exitEv.value : 'auto'; // 📉⚖ v228.195
  if (f.elements.reScore) { const v = f.elements.reScore.value; c.reScore = SFX_MODES.includes(v) ? v : 'auto'; } // 🧭 v228.202
  if (f.elements.riskEase) c.riskEase = f.elements.riskEase.value === 'off' ? 'off' : 'auto'; // 🛡 v228.199
  if (f.elements.meetRep) c.meetRep = ['on', 'save', 'off'].includes(f.elements.meetRep.value) ? f.elements.meetRep.value : 'on'; // 📑 v228.196
  if (f.elements.tkRR) c.tkRR = ['auto', 'shadow', 'off'].includes(f.elements.tkRR.value) ? f.elements.tkRR.value : 'auto'; // 🔧 점검 ⑤
  if (f.elements.tkExh) c.tkExh = ['auto', 'shadow', 'off'].includes(f.elements.tkExh.value) ? f.elements.tkExh.value : 'auto'; // 🌋
  if (f.elements.huntDip) c.huntDip = ['auto', 'shadow', 'off'].includes(f.elements.huntDip.value) ? f.elements.huntDip.value : 'auto'; // 🔥↘ v228.128
  if (f.elements.huntBase) c.huntBase = ['shadow', 'auto', 'off'].includes(f.elements.huntBase.value) ? f.elements.huntBase.value : 'shadow'; // 🔧 v226.16
  if (f.elements.huntTaro) c.huntTaro = ['auto', 'shadow', 'off'].includes(f.elements.huntTaro.value) ? f.elements.huntTaro.value : 'auto'; // 📈 v225.2
  if (f.elements.sqzHist) c.sqzHist = ['auto', 'off', 'on'].includes(f.elements.sqzHist.value) ? f.elements.sqzHist.value : 'auto'; // 🗜 v226.29
  if (f.elements.mfeTgt) c.mfeTgt = ['auto', 'shadow', 'off'].includes(f.elements.mfeTgt.value) ? f.elements.mfeTgt.value : 'auto'; // 📏 v228.45
  if (f.elements.tgtFit) c.tgtFit = ['auto', 'off', 'on'].includes(f.elements.tgtFit.value) ? f.elements.tgtFit.value : 'auto'; // 🎯 v228.91
  for (const k of ['deskSwap', 'inspRule', 'inspGray']) if (f.elements[k]) c[k] = ['auto', 'shadow', 'off'].includes(f.elements[k].value) ? f.elements[k].value : k === 'deskSwap' ? 'auto' : 'shadow'; // 🎯🔍 v226.19 · 🎯 v226.24
  if (f.elements.deskEntry) c.deskEntry = f.elements.deskEntry.value === 'maker' ? 'maker' : 'step'; // 🎯 v225
  if (f.elements.deskFam) c.deskFam = f.elements.deskFam.value === 'off' ? 'off' : 'on'; // 🟢 v228.68 유진 신호 종류 증명
  for (const k of ['famFast', 'tkTgSl']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'live'; // 🎯 v228.x 유진 빨리 실전 · 목표≥손절
  if (f.elements.deskTrial) c.deskTrial = f.elements.deskTrial.value === 'off' ? 'off' : 'auto'; // 🟡 유진 시험 매수
  if (f.elements.deskRe) c.deskRe = f.elements.deskRe.value === 'off' ? 'off' : 'auto'; // ↩ v228.38 눌림 재진입
  if (f.elements.deskBt) c.deskBt = f.elements.deskBt.value === 'off' ? 'off' : 'auto'; // 📚 v228.38 봉 증명
  for (const k of ['yjUp', 'yjFlow', 'yjTune', 'yjLadder']) if (f.elements[k]) c[k] = ['auto', 'shadow', 'off'].includes(f.elements[k].value) ? f.elements[k].value : 'auto'; // 👀⚡🔧🪜 v228.45 유진 업그레이드
  for (const k of ['deskEvNet', 'cgRescue', 'deskRty']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'auto'; // 🔓 v228.44
  if (f.elements.deskScore) c.deskScore = f.elements.deskScore.value === 'off' ? 'off' : 'on'; // 🧠 v228.70
  if (f.elements.deskLock) c.deskLock = ['auto', 'shadow', 'off'].includes(f.elements.deskLock.value) ? f.elements.deskLock.value : 'auto'; // 🔒 v228.64 유진 이익 잠금
  if (f.elements.tpLimit) c.tpLimit = ['auto', 'shadow', 'off'].includes(f.elements.tpLimit.value) ? f.elements.tpLimit.value : 'auto'; // 🎯 v228.69 목표가 미리 걸기
  if (f.elements.yjStop) c.yjStop = ['auto', 'shadow', 'off'].includes(f.elements.yjStop.value) ? f.elements.yjStop.value : 'auto'; // 🛑 v228.47 유진 손절 위치 학습
  if (f.elements.deskWide) c.deskWide = f.elements.deskWide.value === 'off' ? 'off' : 'auto'; // 📏 유진 손절 폭 ATR 맞춤
  if (f.elements.deskRg) c.deskRg = ['auto', 'shadow', 'off'].includes(f.elements.deskRg.value) ? f.elements.deskRg.value : 'auto'; // 📉 v228.53
  if (f.elements.ind4) c.ind4 = f.elements.ind4.value === 'off' ? 'off' : 'on'; // 📊 v228.70
  if (f.elements.deskLoose) { const pv = ['auto', 'on', 'off'].includes(c.deskLoose) ? c.deskLoose : 'auto'; c.deskLoose = ['auto', 'on', 'off'].includes(f.elements.deskLoose.value) ? f.elements.deskLoose.value : 'auto'; if (c.deskLoose !== pv) c.deskLooseAt = Date.now(); } // 🎯 v226.31 · 고침 2: 바꾼 때 적음 (자동 되돌리기 뒤 '자동' 다시 고르면 엔진이 안 돌 때 바꿔도 다시 켬)
  if (f.elements.deskMaxOpen) c.deskMaxOpen = DMX_OPTS.includes(+f.elements.deskMaxOpen.value) ? +f.elements.deskMaxOpen.value : 10; // 🎯 v212 · 📦 v228.68 기본 10
  for (const k of ['codeLane', 'staleExit', 'exitHold', 'wickConfirm', 'limitSell', 'leadLane']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; // 📐😴 v202
  if (f.elements.slipAuto) c.slipAuto = f.elements.slipAuto.value === 'off' ? 'off' : 'auto'; // 📏 v228.41
  if (f.elements.staleMin) c.staleMin = [30, 45, 60].includes(+f.elements.staleMin.value) ? +f.elements.staleMin.value : 'auto'; // 😴 v202
  for (const k of ['fakeDropStop', 'confGate']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; // 🪤🎚 v196
  if (f.elements.buyStrength) c.buyStrength = BS_LEVELS.includes(f.elements.buyStrength.value) ? f.elements.buyStrength.value : 'normal'; // 💪 v196 매수 강도
  for (const k of ['zenXr', 'gateNet', 'autT', 're60']) c[k] = f.elements[k].value !== 'false';
  if (f.elements.yearTest) c.yearTest = f.elements.yearTest.value !== 'false'; // 📈 v189 1년 시험 // 🎯 · 🧪 · 🔁
  c.teamCheck = f.elements.teamCheck.value !== 'false'; c.nearFill = f.elements.nearFill.value === 'true';
  c.maxReview = +f.elements.maxReview.value; delete c.secondLook; c.waitEntry = f.elements.waitEntry.value !== 'false'; c.protect = f.elements.protect.value !== 'false'; c.sellMeet = f.elements.sellMeet.value !== 'false'; c.social = f.elements.social.value !== 'false'; c.riskTeam = f.elements.riskTeam.value !== 'false'; c.upbit = f.elements.upbit.value !== 'false'; for (const k of ['autopsy', 'squeeze', 'breadth', 'agreeSize', 'livePrice', 'targetLock', 'zenCheck', 'zenWhy', 'feeGate', 'aceCode', 'fastStop', 'limitBuy', 'execPick', 'sellFix', 'reMeet', 'preCheck', 'dangerSize', 'splitBuy', 'strongExit', 'scoreLearn', 'rankGate', 'analog', 'scoreSize', 'binance', 'btcGuard', 'confCalib', 'slipLearn', 'strongBonus', 'scout', 'entryAuto', 'meetGate', 'timingProbe', 'strongFast', 'review', 'upGate', 'confirmEntry', 'codeCrew', 'autoTune']) c[k] = f.elements[k].value !== 'false'; { const dv = f.elements.dipWait.value; c.dipWait = dv === 'true' ? true : dv === 'shadow' ? 'shadow' : false; c.dipShadow = dv !== 'false'; } /* 🚀⑥ */ for (const k of ['restProbe', 'deskEvLoose', 'waitKeep', 'brdBand', 'waitGo', 'dipGo']) if (f.elements[k]) c[k] = f.elements[k].value !== 'false'; /* 🚀 */ c.tradeReflect = f.elements.tradeReflect.value === 'true';
  c.coinMode = f.elements.coinMode.value === 'only' ? 'only' : 'auto';
  c.sound = f.elements.sound.value;
  if (f.elements.office3d) { c.office3d = f.elements.office3d.value !== 'false'; c.officeSkin = skinV(f.elements.office3d.value); } // 🏢 v193 3D 사무실
  if (f.elements.lab3d) c.lab3d = f.elements.lab3d.value === 'off' ? 'off' : 'on'; // 🧪 v228.76 B1 픽셀 랩스 3D
  if (f.elements.vdCap) c.vdCap = [0, 25, 50, 100].includes(+f.elements.vdCap.value) ? +f.elements.vdCap.value : 0; // 📶 v228.50
  if (f.elements.srvMode) c.srvMode = f.elements.srvMode.value === 'view' ? 'view' : 'off'; // ☁️ v226 서버 보기
  if (f.elements.autoBak) c.autoBak = f.elements.autoBak.value !== 'false'; // 💾 v228.17 자동 백업
  if (f.elements.groupReview) c.groupReview = f.elements.groupReview.value !== 'false'; // 🗣 v220 단체 복기
  if (f.elements.fx3d) c.fx3d = f.elements.fx3d.value !== 'false'; // 🏆 v226.13 3D 결과 연출 (끄면 바로 치움은 저장 때 onsubmit)
  if (f.elements.reportCarry) c.reportCarry = f.elements.reportCarry.value !== 'false'; // 📄 v226.18 보고서 들고 가기
  if (f.elements.autoSleepMin) c.autoSleepMin = [5, 10, 30].includes(+f.elements.autoSleepMin.value) ? +f.elements.autoSleepMin.value : 0; // 🌙 v193 자동 절전
  tgFormSave(f, c); // ✈️ v216 텔레그램 알림 (토큰·채팅 ID 는 이 폰 설정에만)
  const numKept = numsSave(c, k => f.elements[k]?.value ?? null, NUMS); // 🐞 v226.14 빈 칸·0 이하는 예전 값 그대로 · 범위는 끝값으로
  if (f.elements.maxLossPct) c.maxLossPct = String(f.elements.maxLossPct.value).trim() !== '' && +f.elements.maxLossPct.value > 0 ? +f.elements.maxLossPct.value : null; // 💪 v196 비우면 매수 강도 따라감
  if (f.elements.maxLossPct) c.maxLossOwned = c.maxLossPct != null; // 🔧 v199 대표님이 직접 적은 값 표시 (예전 기본값 1.5 정리에서 안 건드림)
  c.schedule.always = f.elements.always.value === 'true';
  c.schedule.weekday = [f.elements.wdS.value || '18:00', f.elements.wdE.value || '21:00'];
  c.schedule.weekend = [f.elements.weS.value || '08:30', f.elements.weE.value || '21:00'];
  c.schedule.holidays = f.elements.holidays.value.split(/[,\s]+/).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
  c.favorites = f.elements.favorites.value.split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  alSync(c, B.minConfidence); // 📈 v228.x 🔥·자동을 끄면 자동으로 바꾼 확신 기준 되돌림 (같은 저장에서 직접 바꿨으면 그대로 · 🔧 검토: agSync 앞 → 자동 전 값 55 같은 것도 제대로)
  S.agSync(c, B.aceAggr, B.minConfidence); // 🔥 v228.x 켬/끔을 바꾸면 확신 기준도 같이 (끔 50 → 60 · 켬 60 → 50)
  c.debateRounds = Math.min(3, Math.max(1, c.debateRounds)); c.candidates = Math.min(10, Math.max(1, c.candidates)); c.simMinWin = Math.min(80, Math.max(20, c.simMinWin || 50)); // 🔟 v175 후보 최대 10
  return { c, numKept };
}
// 🎨 v228.206 사무실 화면은 고르는 순간 이 폰에만 바로 (저장 단추·서버 필요 없음 · 다른 칸은 안 건드림)
$('#settings').elements.office3d?.addEventListener('change', e => {
  const v = e.target.value, look = { office3d: v !== 'false', officeSkin: skinV(v) };
  S.saveSettings({ ...S.settings(), ...look }); engine.cfg = { ...engine.cfg, ...look };
  flApply(); o3dFailed = false; sync3d(); lab?.sync(); faceDead = false; render();
  $('#t-out').textContent = `✓ 사무실 화면: ${v === 'room' ? '귀여운 픽셀 테마' : v === 'floor' ? '전광판 픽셀 테마' : v === 'false' ? '예전 픽셀' : '3D'}`;
});
$('#settings').onsubmit = ev => {
  ev.preventDefault();
  const f = ev.target, { c, numKept } = formToCfg(f, viewer?.on && srvCfg ? srvMerged() : null); // ⚙ v228.89 칸 → 설정은 formToCfg 하나로 (☁️ 서버 보기면 서버 설정 위에)
  if (c.relayIP && !relayBase(c.relayIP)) { $('#t-out').textContent = '서버 고정 IP는 1.2.3.4 같은 숫자 형식으로 넣어 주세요.'; return; }
  if (f.elements.fx3d) { c.fx3d = f.elements.fx3d.value !== 'false'; if (!c.fx3d) fxFlush(); } // 🏆 v226.13 3D 결과 연출 (끄면 바로 치움 · 값은 formToCfg 와 같음)
  if (c.coinMode === 'only' && !c.favorites.length) { $('#t-out').textContent = '"고른 코인만"이면 코인을 하나 이상 골라 주세요.'; return; }
  const wasLive = engine.cfg.mode === 'live';
  if (c.mode !== engine.cfg.mode && engine.st.positions.length) { $('#t-out').textContent = '보유 중인 코인을 모두 판 뒤에 가상↔실전을 바꿀 수 있습니다.'; return; }
  if (c.mode !== engine.cfg.mode && engine.st.auto?.on) { $('#t-out').textContent = '오토 모드를 멈춘 뒤에 가상↔실전을 바꿀 수 있습니다.'; return; }
  if (c.mode === 'live' && !wasLive && !c.bithumbKey) { $('#t-out').textContent = '자동 주문은 빗썸 키가 필요합니다.'; return; }
  if (c.mode === 'live' && !wasLive && !c.relayIP) { $('#t-out').textContent = '자동 주문은 AWS 전달 서버(고정 IP)가 필요합니다. 아래 "AWS 전달 서버"를 먼저 설정하세요.'; return; }
  if (!SRV_HOST && viewOn(c) && !viewOn(engine.cfg) && (engine.st.positions.length || engine.st.orderIntents?.length)) { $('#t-out').textContent = '보유 중인 코인을 모두 판 뒤에 ☁️ 서버 보기로 바꿀 수 있습니다 (서버는 이 폰 코인을 모름).'; return; } // ☁️ v226
  if (viewer?.on) { srvSaveSettings(c); return; } // ☁️ v228 서버 모드: 바뀐 칸만 서버로 (먼저 화면 · 서버 답으로 확정)
  S.saveSettings(c);
  const running = !!engine.timer; engine.stop(); engine.reload();
  try { blSync(engine.cfg); } catch { /* 📉 v228.98 저장한 설정으로 기준표 (다음 회의가 다시 정함) */ }
  const viewNow = !SRV_HOST && viewOn(engine.cfg); // ☁️ v226 서버 보기로 바꾸면 이 폰 근무는 끔
  if (running && !viewNow) engine.start(); else if (running) { letSleep(); ui.say('GUARD', '☁️ 서버 보기로 바꿔서 이 폰 근무를 껐어요. 서버에서 매매합니다.'); }
  tgMute(viewNow); try { srvView?.sync(); } catch { /* 화면만 */ }
  if (office.setZenOff(zoUi())) renderJobs(); // 🧑‍⚖️ v191 도현 자리 다시 배치 (직원 카드는 render 에서)
  office.carryOff = engine.cfg?.reportCarry === false; // 📄 v226.18
  flApply(); o3dFailed = false; sync3d(); // 🏢 v193 3D 사무실 켬/끔
  lab?.sync(); // 🧪 v228.76
  faceDead = false; faceTry = 0; // 🧑 v221 직원 얼굴도 다시 (켬/끔 따라감)
  fillForm(); // ⚙ v177 저장한 값(고쳐진 값 · 범위 맞춘 값)을 화면에 다시 채움 (fillForm 끝에서 바뀜 점·저장 안 한 변경 수도 새로)
  $('#t-out').textContent = '저장했습니다.' + (numKept ? ` 빈 칸·0 이하 ${numKept}개는 예전 값 그대로예요.` : '') + (c.mode === 'live' && !wasLive ? ' ⚠ 이제부터 승인하면 실제 주문이 나갑니다.' : '');
  try { tgUi?.line(); } catch { /* ✈️ */ }
  render();
};
// ✈️ v216 텔레그램: 보낼 때 엔진의 지금 설정 · ⚙ 버튼(채팅 찾기·시험 보내기) · 1분마다 하루 요약 확인
tgDeps({ cfg: () => engine.cfg });
try { $('#tg-find')?.addEventListener('click', () => ehFindMark(), true); } catch { /* 🔬 은호 수첩: 채팅 찾기 동안 쉼 */ }
const tgUi = (() => { try { return tgSetup({ form: $('#settings'), out: $('#tg-out'), cfg: () => engine.cfg, trades: () => J.trades() }); } catch (e) { console.error(e); return null; } })();
$('#reset-dry').onclick = () => {
  if (engine.cfg.mode !== 'dry') { $('#t-out').textContent = '가상 모드에서만 초기화할 수 있습니다.'; return; }
  if (engine.st.positions.length) { $('#t-out').textContent = '보유 코인이 있어 초기화하지 않았습니다.'; return; }
  engine.resetDry(); $('#t-out').textContent = '가상 잔고와 가상 거래 기록을 초기화했습니다.';
};
const formApi = () => { const f = $('#settings'); return { key: f.elements.bithumbKey.value.trim(), secret: f.elements.bithumbSecret.value.trim() }; };
const formCfg = () => { const f = $('#settings'); return { relayIP: f.elements.relayIP.value.trim(), relayKey: S.settings().relayKey }; };
// AWS 설치 스크립트: 미리 받아 두어야 버튼을 누르자마자 복사됨 (사파리는 누른 순간에만 복사 허용)
let scriptText = '';
function loadScript(key) {
  scriptText = INSTALL_SH.replace('__RELAY_KEY__', key);
  $('#relay-script').value = scriptText;
}
// 사파리: 누른 순간에 바로 복사해야 함. 안 되면 칸을 보여 주고 전체 선택
function copyText(text, ta) {
  ta.classList.remove('hide'); ta.value = text;
  ta.removeAttribute('readonly'); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* 없음 */ }
  ta.setAttribute('readonly', ''); ta.blur();
  return ok;
}
$('#relay-copy').onclick = () => {
  const out = $('#relay-out'), ta = $('#relay-script');
  if (!scriptText) loadScript(S.settings().relayKey);
  let ok = copyText(scriptText, ta);
  if (!ok && navigator.clipboard?.writeText) navigator.clipboard.writeText(scriptText).then(() => { out.textContent = '✓ 복사했습니다. AWS의 Add launch script 칸에 붙여 넣으세요.'; }).catch(() => {});
  out.textContent = ok ? '✓ 복사했습니다. AWS의 Add launch script 칸에 붙여 넣으세요.' : '아래 칸을 길게 눌러 "전체 선택" → "복사" 하세요.';
  beep(SFX.tap, 0.03);
};
$('#relay-test').onclick = async () => {
  const out = $('#relay-out'), c = formCfg(), base = relayBase(c.relayIP);
  if (!base) { out.textContent = '서버 고정 IP를 먼저 넣어 주세요 (예: 3.38.1.2).'; return; }
  out.textContent = '서버 확인 중…';
  try {
    const h = await fetch(base + '/health', { cache: 'no-store', signal: AbortSignal.timeout(15000) }).then(r => r.text()).catch(e => `ERR ${e.name}`);
    if (h.trim() !== 'ok') { out.textContent = `✗ 서버(${base})에 닿지 않습니다${h.includes('Timeout') ? ' (15초 동안 응답 없음)' : ''}.\n· 서버를 만든 지 5분이 안 됐으면 조금 기다리세요 (설치·인증서 발급 중)\n· AWS 방화벽(네트워킹)에 HTTPS 443, HTTP 80이 열려 있는지\n· 고정 IP를 서버에 붙였는지 확인하세요`; return; }
    const t = row0(await bithumbFor(c, {}).ticker('KRW-BTC')); // 🧯 v228.133
    out.textContent = `✓ 서버 연결 성공 · 빗썸 시세 받음 (비트코인 ${won(+t?.trade_price || 0)}원)\n이제 빗썸 API 키를 이 IP(${c.relayIP})로 발급해서 위 칸에 넣고 '잔고 확인'을 눌러 보세요.`;
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};
export const NEWS_UPDATE_CMD = 'sudo curl -fsSL https://swryu06.github.io/Pixel-trading/relay/Caddyfile -o /opt/pt-relay/Caddyfile && sudo systemctl restart pt-relay && echo 업데이트완료';
$('#news-cmd').onclick = () => {
  const out = $('#news-out'), ta = $('#relay-script');
  const ok = copyText(NEWS_UPDATE_CMD, ta);
  if (!ok) navigator.clipboard?.writeText?.(NEWS_UPDATE_CMD).catch(() => {});
  out.textContent = (ok ? '✓ 복사했습니다. ' : '') + 'SSH 화면에 붙여 넣고 Enter → "업데이트완료"가 나오면 끝입니다.\n' + NEWS_UPDATE_CMD;
  beep(SFX.tap, 0.03);
};
// 🔧 v228 설치 리허설: 서버 모드 설치 한 줄 + 다음 순서 (README 에만 있었음)
if ($('#srv-cmd')) $('#srv-cmd').onclick = () => {
  const out = $('#srv-cmd-out'), ta = $('#relay-script');
  const ok = copyText(SRV_INSTALL_CMD, ta);
  if (!ok) navigator.clipboard?.writeText?.(SRV_INSTALL_CMD).catch(() => {});
  out.textContent = (ok ? '✓ 복사했습니다. ' : '') + '브라우저 SSH 에 붙여 넣고 Enter (몇 분) → ✅ 가 나오면:\n1. sudo pt-keys (빗썸 키 · 글자는 안 보여요)\n2. 1~2분 뒤 sudo pt-srv-status\n3. 여기 ⚙ ☁️ 서버 모드 켜기\n' + SRV_INSTALL_CMD;
  beep(SFX.tap, 0.03);
};
$('#news-test').onclick = async () => {
  const out = $('#news-out'), c = { ...S.settings(), ...formCfg() };
  out.textContent = '뉴스 받는 중…';
  try {
    const g = await gatherNews(c, [{ name: '비트코인', market: 'KRW-BTC' }]);
    if (g.noRelay) { out.textContent = '서버 고정 IP를 먼저 넣어 주세요.'; return; }
    const ok = g.status.filter(s => s.ok).length;
    out.textContent = `${ok ? '✓' : '✗'} 뉴스 출처 ${ok}/${g.status.length}개 연결 · 최근 기사 ${g.articles.length}건\n` + g.status.map(s => `${s.ok ? '✓' : '✗'} ${s.name}: ${s.ok ? s.n + '건' : s.err}`).join('\n')
      + (g.articles[0] ? `\n최신: ${g.articles[0].title} (${g.articles[0].source})` : '') + (ok ? '' : '\n→ "서버 업데이트 명령 복사"로 서버를 먼저 업데이트하세요.');
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};
$('#social-test').onclick = async () => {
  const out = $('#social-out'), c = { ...S.settings(), ...formCfg() };
  out.textContent = '커뮤니티 글 받는 중… (최대 20초)';
  try {
    _resetSocial();
    const [g, ver] = await Promise.all([social([{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }], c), relayVersion(c)]);
    const VER = { new: '✓ 서버 설정: 최신 (커뮤니티 경로 있음)', old: '✗ 서버 설정: 예전 버전 → 업데이트가 아직 안 됐어요', down: '✗ 서버에 연결 안 됨', none: '서버 고정 IP 없음 (폰에서 바로만 시도)' };
    const ok = g.status.filter(s => s.ok).length;
    const HOW = { direct: '폰에서 바로', relay: '서버 거쳐서' };
    let txt = `${ok ? '✓' : '✗'} 커뮤니티 출처 ${ok}/${g.status.length}개 연결 (비트코인으로 시험)\n${VER[ver]}\n`
      + g.status.map(s => `${s.ok ? '✓' : '✗'} ${s.name}: ${s.ok ? HOW[s.how] || '받음' : s.err}`).join('\n')
      + (socialLine(g.coins['KRW-BTC']) ? '\n지금: ' + socialLine(g.coins['KRW-BTC']) : '')
      + (g.status.some(s => !s.ok && /서버|막힘|HTTP/.test(s.err)) ? '\n→ 막힌 곳은 서버 업데이트 뒤 다시 확인해 보세요. 그래도 ✗면 그 출처가 막은 것이라 영민이 나머지로만 봅니다.' : '');
    // 📈 업비트 시세·공지
    _resetUpbit();
    const HOW2 = { direct: '폰에서 바로', relay: '서버 거쳐서' };
    const [ut, un] = await Promise.all([upGet('ticker', ['KRW-BTC'], c).then(r => `✓ 업비트 시세: ${HOW2[r.how]} (비트코인 ${won(+r.j?.[0]?.trade_price || 0)}원)`, e => `✗ 업비트 시세: ${e.message}`),
      upGet('notices', null, c).then(r => { const ns = parseNotices(r.j); return `✓ 업비트 공지: ${HOW2[r.how]} (상장·유의·종료 공지 ${ns.length}건${ns[0] ? `, 최근: ${ns[0].title}` : ''})`; }, e => upGet('markets', null, c).then(r => { const ev = marketEvents(r.j); return `△ 업비트 공지 주소는 막힘 (${e.message})\n✓ 대신 공식 마켓 정보로 봅니다: ${HOW2[r.how]} (원화 마켓 ${ev.krw.size}개${ev.warn ? `, 유의 종목 ${ev.warn.size}개` : ' · 서버 경로라 유의 종목 표시는 없음, 새 상장만'})`; }, e2 => `✗ 업비트 공지: ${e.message}\n✗ 공식 마켓 정보도 못 받음: ${e2.message}`))]);
    out.textContent = txt + `\n${ut}\n${un}`;
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};
$('#t-public').onclick = async () => {
  const out = $('#t-out'); out.textContent = '빗썸 시세 확인 중…';
  try {
    const api = bithumbFor(formCfg(), {});
    const [ms, t] = await Promise.all([api.markets(), api.ticker('KRW-BTC')]);
    out.textContent = `✓ 빗썸 시세 연결 성공\n원화 마켓 ${ms.filter(m => m.market.startsWith('KRW-')).length}개 · 비트코인 ${won(+row0(t)?.trade_price || 0)}원`;
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};
$('#t-check').onclick = async () => {
  const out = $('#t-out'); out.textContent = '빗썸 API를 하나씩 불러 보는 중… (주문 없음)';
  try {
    const k = formApi();
    const r = await bithumbCheck(bithumbFor(formCfg(), k), { hasKeys: !!(k.key && k.secret) });
    out.textContent = redact(r.text);
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};
$('#t-order').onclick = async e => {
  const out = $('#t-out'), b = e.currentTarget;
  if (b.disabled) return;
  if (!confirm('빗썸에서 실제로 리플(XRP) 6,000원어치를 시장가로 사고 2초 뒤 전량 팝니다.\n수수료·호가 차이로 보통 수십 원이 듭니다. 앱의 거래 기록·한도에는 들어가지 않습니다.\n\n진행할까요?')) return;
  b.disabled = true; out.textContent = '주문 테스트 중…';
  const lines = [];
  try {
    const api = bithumbFor(formCfg(), formApi());
    const r = await orderTest(api, { log: t => { lines.push(t); out.textContent = lines.join('\n'); } });
    lines.push(`④ 매도 체결: ${r.sell.qty} 개, 평균 ${Math.round(r.sell.avg).toLocaleString()}원`, `✓ 매수·매도 모두 됩니다! ${r.pnl >= 0 ? `테스트 손익 +${won(r.pnl)}원` : `테스트 비용 ${won(-r.pnl)}원`} (수수료 ${won(Math.round(r.buy.fee + r.sell.fee))}원 포함)`);
    out.textContent = lines.join('\n');
    pushLog('BLITZ', `🔧 주문 테스트 성공: XRP 6,000원 매수 → 매도, 손익 ${won(r.pnl)}원`);
  } catch (err) { lines.push('✗ ' + redact(err.message)); out.textContent = lines.join('\n'); }
  finally { b.disabled = false; }
};
$('#t-private').onclick = async () => {
  const out = $('#t-out'); out.textContent = '잔고 확인 중…';
  try {
    const api = bithumbFor(formCfg(), formApi());
    const acc = await api.accounts();
    out.textContent = '✓ 빗썸 계좌 연결 성공\n' + acc.filter(x => +x.balance > 0 || +x.locked > 0).map(x => `${x.currency} ${x.currency === 'KRW' ? won(+x.balance) : x.balance}`).join('\n');
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};
$('#t-claude').onclick = async () => {
  const out = $('#t-out'); out.textContent = 'AI 연결 확인 중…';
  try {
    const f = $('#settings'), lines = [];
    const ck = f.elements.claudeKey.value.trim();
    if (!ck) { out.textContent = '✗ Claude 키를 넣어 주세요.'; return; }
    const q = { system: '짧게 답합니다.', user: '연결 확인입니다. "출근 완료"라고만 답하세요.', effort: 'low', maxTokens: 300 };
    try {
      const { LLM } = await import('./llm.js');
      const r = await new LLM({ apiKey: ck, model: f.elements.model.value }).ask(q);
      lines.push(`✓ Claude: ${r.text} (비용 약 ${(r.usd * engine.cfg.usdKrw).toFixed(1)}원)`);
    } catch (e) { lines.push('✗ Claude: ' + redact(e.message)); }
    out.textContent = lines.join('\n');
  } catch (e) { out.textContent = '✗ ' + redact(e.message); }
};

// ── 근무 시작 · 화면 켜두기
//  ① 화면 켜두기(Wake Lock): 절전 모드 등으로 풀리면 바로·20초마다 다시 걺
//  ② 보조: 소리 없는 아주 작은 영상을 반복 재생 (아이폰은 영상이 재생 중이면 화면을 잘 안 끔). 근무 시작 버튼을 누를 때 같이 켬
let wake = null, awakeVid = null, awakeWarnAt = 0;
function vidOn() {
  try {
    if (!awakeVid) {
      awakeVid = document.createElement('video');
      awakeVid.muted = true; awakeVid.loop = true; awakeVid.playsInline = true;
      for (const a of ['muted', 'playsinline', 'webkit-playsinline']) awakeVid.setAttribute(a, '');
      awakeVid.src = 'keepawake.mp4';
      awakeVid.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
      document.body.appendChild(awakeVid);
    }
    if (awakeVid.paused) awakeVid.play()?.catch?.(() => {});
  } catch { /* 영상 재생 못 함 */ }
}
function letSleep() { try { wake?.release?.(); } catch { /* 이미 풀림 */ } wake = null; awakeVid?.pause(); }
async function keepAwake() {
  if (document.visibilityState !== 'visible') return;
  vidOn(); // 버튼 누른 순간(await 전)에 재생을 시작해야 아이폰이 허용함
  if (wake && !wake.released) return;
  if (!('wakeLock' in navigator)) return;
  try {
    wake = await navigator.wakeLock.request('screen');
    wake.addEventListener('release', () => { if (document.visibilityState === 'visible') setTimeout(keepAwake, 1000); }); // 📱 v228.109 앱이 보이는 동안은 늘 (☁️ 서버 보기 포함)
  } catch {
    wake = null;
    if (awakeVid?.paused !== false && Date.now() - awakeWarnAt > 30 * 60e3) { awakeWarnAt = Date.now(); ui.say('WATCH', '🔋 화면 꺼짐 방지가 막혔어요 (절전 모드일 수 있음). 충전기를 꽂고, 설정 > 디스플레이 및 밝기 > 자동 잠금을 \'안 함\'으로 해 주세요.'); }
  }
}
setInterval(() => { keepAwake(); }, 20e3); // 📱 v228.109 앱이 켜져 보이는 동안은 (폰 근무·☁️ 서버 보기 모두) 20초마다 확인해서 풀렸으면 다시 걺
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); }); // 📱 v228.109 돌아오면 바로 화면 켜둠
{ const kaTap = () => keepAwake(); document.addEventListener('touchend', kaTap, true); document.addEventListener('click', kaTap, true); } // 📱 v228.109 아이폰: 손길마다 다시 (영상·잠금 허용 조건)
// ☁️ v226 이 폰에서 근무를 켜도 되나: 서버 보기 중이면 막음 · 실전이면 서버가 실전 매매 중인지 2초 안에 확인 (답이 애매하면 대표님께 묻고 켬)
const needGate = () => !SRV_HOST && (viewOn(engine.cfg) || (engine.cfg.mode === 'live' && !!srvUrl(engine.cfg, 'status')));
async function startGate(out, ask = true) { // ask false: 묻는 창 없이 (새 버전 적용 뒤 이어 켜기 · 애매하면 안 켬)
  if (!needGate()) return true;
  const g = await localStartGate({ cfg: engine.cfg, srvHost: SRV_HOST });
  if (g.ok) return true;
  if (g.unsure && !ask) { ui.say('GUARD', '☁️ 서버 확인이 애매해서 근무를 다시 켜지 않았어요 · ▶ 근무 시작을 눌러 주세요'); render(); return false; }
  if (g.unsure && confirm(FORCE_ASK)) { ui.say('GUARD', '☁️ 서버 확인 없이 이 폰에서 켭니다 (대표님 확인)'); return true; } // 서버 답이 애매할 때만 묻고 켬
  if (out) out.textContent = g.msg;
  ui.say('GUARD', g.msg); render();
  return false;
}
$('#b-start').onclick = async () => {
  beep([[660, .05], [880, .08]]);
  if (viewer?.on) { viewer.B.start(); return; } // ☁️ v228 서버로
  if (!engine.timer && viewer && !viewer.localOk()) return; // 🔧 v228b 검사: 서버 모드가 다른 곳에서 꺼짐 · 받은 기록 저장 실패 → 대표님 확인 뒤에만
  if (engine.timer) { engine.stop(); letSleep(); ui.say('ACE', '오늘 근무를 멈춥니다. 보유 코인 감시도 멈추니 주의해 주세요.'); render(); return; }
  const ka = keepAwake(); // 누른 순간 (아이폰 화면 켜둠)
  if (!(await startGate())) { letSleep(); return; }
  if (engine.timer) return; // 확인하는 사이 이미 켜짐
  await ka;
  engine.start();
  ui.say('ACE', { live: '실전 근무 시작합니다. 결재 요청이 오면 확인 부탁드립니다.', hand: '근무 시작합니다. 살 때·팔 때 알려 드리면 빗썸 앱에서 주문해 주세요. 화면은 켜 두세요.' }[engine.cfg.mode] || '가상 매매로 근무 시작합니다.');
  render();
};
try { setupHealth({ engine, rerender: () => renderLevers() }); setupPrune({ engine, settings: () => S.settings(), saveSettings: c => S.saveSettings(c), rerender: () => renderLevers() }); setupSp({ engine, viewer: () => viewer, rerender: () => renderLevers() }); /* 🧹 v228.69 유지·되돌리기 (☁️ 서버 보기면 서버로) */ } catch { /* 🩺🗂 v217 화면만 */ }
$('#b-now').onclick = async () => { if (viewer?.on) { viewer.B.now(); return; } if (!engine.timer && viewer && !viewer.localOk()) return; if (!engine.timer) { if (!(await startGate())) return; if (!engine.timer) { engine.start(); keepAwake(); } } engine.cycle(true); };
$('#b-kill').onclick = () => { if (viewer?.on) { viewer.B.kill(); return; } engine.toggleKill(); };

// ── 🌙 절전 화면: 검은 화면 + 사무실 그리기 멈춤 (매매·감시·분석은 그대로). 두 번 탭하면 돌아옴
let sleepT = null, sleepBy = '', lastTap = 0, lastTouch = Date.now(); // lastTouch: 🌙 v193 자동 절전
function enterSleep(by = 'manual') {
  sleepBy = by;
  $('#sleep').classList.remove('hide'); office.paused = true;
  drawSleep(); clearInterval(sleepT); sleepT = setInterval(drawSleep, 5000);
}
function exitSleep() {
  if ($('#sleep').classList.contains('hide')) return;
  $('#sleep').classList.add('hide'); office.paused = false; fxq.kick(); lab?.kick(); clearInterval(sleepT); sleepT = null; lastTouch = Date.now(); render(); // 🌙 깨면(알람·오토 끝 포함) 자동 절전 시간 처음부터
}
function drawSleep() {
  const st = engine.st, au = st.auto?.on ? st.auto : null, box = $('#sleep-box');
  const left = au?.untilMs ? Math.max(0, au.untilMs - Date.now()) : null;
  const pos = st.positions.map(p => { const px = engine.prices[p.market] || p.entry, pct = (px / p.entry - 1) * 100; return `<div>${esc(p.name)} <b class="${pct >= 0 ? 'up' : 'dn'}">${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%</b></div>`; }).join('');
  box.innerHTML = `<div class="clk">${kstHM(Date.now())}</div>`
    + `<div>${au ? `⚡ 오토 ${au.bought}/${au.maxBuys || '∞'}${left != null ? ` · ${Math.floor(left / 3600e3)}:${String(Math.floor(left / 60e3) % 60).padStart(2, '0')} 뒤 종료${au.sellAtEnd ? '·전량 매도' : ''}` : ''}` : engine.timer ? '● 근무 중' : '근무 멈춤'}</div>`
    + `<div>오늘 ${won(st.day.realized)} · 보유 ${st.positions.length}개</div>${pos}`
    + st.positions.filter(p => p.exitFail?.alarmAt).map(p => `<div class="xf">${esc(engine.exitFailLine(p))}</div>`).join('') // 🚨 안 팔리는 손절류 매도
    + st.positions.filter(p => p.sellAsk).map(p => `<div class="xf">🚨 지금 빗썸 앱에서 ${esc(p.name)} 전량 매도</div>`).join('') // 🔧 v226.15 ✋ 직접 매도 지시
    + (st.pending ? `<div class="xf">📝 결재 대기: ${esc(st.pending.name || st.pending.market || '')}</div>` : '') // 🔧 v226.15 결재 요청
    + `<div class="hint">두 번 탭하면 돌아갑니다</div>`;
  // 화면에 잔상이 남지 않게 1분마다 자리를 조금씩 옮김
  const m = Math.floor(Date.now() / 60e3);
  box.style.transform = `translate(${(m * 37) % 60 - 30}px, ${(m * 53) % 160 - 80}px)`;
}
$('#sleep').addEventListener('click', () => { const t = Date.now(); if (t - lastTap < 400) exitSleep(); lastTap = t; });
$('#b-sleep').onclick = () => enterSleep('manual');
// 🌙 v193 자동 절전 (⚙ autoSleepMin 분 · 0=끔): 그동안 화면을 안 만지면 절전 화면 (매매·감시는 그대로) · 결재 창이 떠 있으면 절대 안 함
for (const ev of ['pointerdown', 'touchstart', 'keydown', 'wheel']) document.addEventListener(ev, () => { lastTouch = Date.now(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) lastTouch = Date.now(); }); // 폰을 다시 켜고 보는 중엔 바로 절전 안 함
setInterval(() => {
  let min = 0; try { min = +S.settings().autoSleepMin || 0; } catch { /* 끔 */ }
  const approval = !$('#approval').classList.contains('hide');
  if (approval) lastTouch = Date.now(); // 결재 창이 떠 있던 동안은 안 만진 시간으로 안 셈 (창이 저절로 닫혀도 바로 절전 안 함)
  if (autoSleepDue({ min, idleMs: Date.now() - lastTouch, sleeping: !$('#sleep').classList.contains('hide'), approval })) enterSleep('idle');
}, 15000);
ui.autoStopped = () => exitSleep(); // 오토가 끝나거나 새 매수 멈춤이 되면 절전 화면도 닫음
ui.wake = () => { guideAway(); exitSleep(); }; // 🚨 손절류 매도가 안 되면 절전 화면을 닫고 사무실로
// 오토 종료 정리까지 끝나면: 근무를 멈추고 화면 꺼짐 방지를 풀어 아이폰이 스스로 잠기게 (배터리)
ui.autoDone = allSold => {
  if (!allSold) return;
  engine.stop(); letSleep();
  exitSleep(); render();
};

// ── 오토 모드 창
const AUTO_COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'LINK', 'SUI', 'ADA', 'AVAX', 'TRX', 'ONDO', 'PEPE'];
const autoPick = { coins: null, maxBuys: null, end: 'none', endHM: '', minConf: null, agree: false, sellEnd: true, sleep: true };
const kstHM = ms => new Date(ms).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function untilFromPick() {
  if (autoPick.end === '2h') return Date.now() + 2 * 3600e3;
  if (autoPick.end === '6h') return Date.now() + 6 * 3600e3;
  if (autoPick.end === 'at' && autoPick.endHM) {
    const [h, m] = autoPick.endHM.split(':').map(Number), k = engine.ph().kst;
    let ms = Date.now() + ((h * 60 + m) - k.min) * 60e3; if (ms <= Date.now()) ms += 24 * 3600e3;
    return Math.floor(ms / 60e3) * 60e3;
  }
  return null;
}
function drawAuto() {
  const cfg = engine.cfg, st = engine.st, au = st.auto?.on ? st.auto : null, card = $('#auto-card');
  autoPick.coins ??= [...cfg.favorites];
  autoPick.minConf ??= Math.max(cfg.minConfidence, 70);
  const chip = (attr, v, label, on) => `<button type="button" data-${attr}="${esc(v)}" class="${on ? 'on' : ''}">${esc(label)}</button>`;
  const head = `<header><p class="sub">결재 없이 자동 매수</p><button id="auto-x" aria-label="닫기">✕</button></header><h3 id="auto-h">⚡ 오토 모드</h3>`;
  if (au) {
    card.innerHTML = head + `
      <div class="stat"><div><span>자동 매수</span>${au.bought} / ${au.maxBuys || '한도까지'}</div><div><span>종료</span>${au.untilMs ? kstHM(au.untilMs) + (au.sellAtEnd ? ' · 전량 매도' : '') : '없음'}</div><div><span>최소 확신</span>${au.minConf}</div></div>
      <p class="fixed">대상: ${esc(au.coins.length ? au.coins.join(' · ') : '전체 후보')}</p>
      <p class="fixed muted">시작 ${kstHM(au.startedAt)} · 보유 ${st.positions.length}개 · ${cfg.mode === 'live' ? '<b class="up">실제 돈</b>' : '가상'}</p>
      <div class="go"><button class="stop" id="auto-stop">오토 멈추기</button><button id="auto-sleep">🌙 절전</button><button id="auto-close">닫기</button></div>
      <p class="foot">멈춰도 보유 코인은 손절·익절·반납 정리 규칙대로 계속 관리합니다.</p>`;
    $('#auto-stop').onclick = () => { engine.stopAuto(); drawAuto(); beep(SFX.close, 0.03); };
    $('#auto-sleep').onclick = () => { closeAuto(); enterSleep('auto'); };
  } else {
    const coins = [...new Set([...AUTO_COINS, ...autoPick.coins])], fa = st.auto?.flatAt;
    card.innerHTML = head + (fa ? `<p class="fixed">⏰ ${kstHM(fa)}에 보유 코인 모두 팔기 약속이 남아 있어요. <button type="button" id="auto-unflat">약속 취소</button></p>` : '') + `
      <div class="arow"><b>코인</b><div class="chips">${coins.map(c => chip('ac', c, c, autoPick.coins.includes(c))).join('')}</div></div>
      <div class="arow"><b>횟수</b><div class="chips">${[1, 3, 5, 10].map(n => chip('an', n, n + '회', autoPick.maxBuys === n)).join('')}${chip('an', 0, '제한 없음', !autoPick.maxBuys)}</div></div>
      <div class="arow"><b>종료 시각</b><div class="chips">${chip('ae', 'none', '없음', autoPick.end === 'none')}${chip('ae', '2h', '2시간 뒤', autoPick.end === '2h')}${chip('ae', '6h', '6시간 뒤', autoPick.end === '6h')}${chip('ae', 'at', '시각 지정', autoPick.end === 'at')}${autoPick.end === 'at' ? `<input type="time" id="auto-at" value="${esc(autoPick.endHM)}" aria-label="종료 시각">` : ''}</div></div>
      ${autoPick.end !== 'none' ? `<div class="arow"><b>끝나면</b><div class="chips">${chip('as', '1', '보유 코인 모두 팔기', autoPick.sellEnd)}${chip('as', '0', '규칙대로 계속 관리', !autoPick.sellEnd)}</div></div>` : ''}
      <div class="arow"><b>화면</b><div class="chips">${chip('az', '1', '🌙 절전 화면으로', autoPick.sleep)}${chip('az', '0', '사무실 그대로', !autoPick.sleep)}</div></div>
      <div class="arow"><b>최소 확신</b><div class="chips">${[cfg.minConfidence, 70, 80, 90].filter((v, i, a) => a.indexOf(v) === i && v >= cfg.minConfidence).sort((a, b) => a - b).map(v => chip('am', v, v + ' 이상', autoPick.minConf === v)).join('')}</div></div>
      <div class="arow"><b>손절</b><p class="fixed">항상 켜짐 · 추가 매수(물타기) 없음 · 하루 손실 -${cfg.dailyLossPct}%에서 멈춤</p></div>
      ${cfg.mode === 'live' ? `<label class="warn"><input type="checkbox" id="auto-agree" ${autoPick.agree ? 'checked' : ''}><span>실전 모드입니다. 결재 없이 <b>실제 돈</b>으로 자동 매수하는 것에 동의합니다.</span></label>` : ''}
      <p class="err" id="auto-err"></p>
      <div class="go"><button class="start" id="auto-go">시작</button><button id="auto-close">닫기</button></div>
      <p class="foot">고른 코인만 분석 → 확신이 기준 이상이면 자동 매수 → 손절·익절·반납 정리 → 끝나면 바로 다시 분석합니다. 언제든 멈출 수 있습니다. 앱 화면이 켜져 있는 동안에만 일합니다.${engine.ph().phase === 'off' ? '<br>지금은 쉬는 시간입니다. 종료 시각을 정하면 그때까지 임시 근무로 바로 시작합니다.' : ''}</p>`;
    card.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => { const c = b.dataset.ac, i = autoPick.coins.indexOf(c); i >= 0 ? autoPick.coins.splice(i, 1) : autoPick.coins.push(c); drawAuto(); beep(SFX.tap, 0.03); });
    card.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { autoPick.maxBuys = +b.dataset.an || null; drawAuto(); beep(SFX.tap, 0.03); });
    card.querySelectorAll('[data-ae]').forEach(b => b.onclick = () => { autoPick.end = b.dataset.ae; if (autoPick.end === 'at' && !autoPick.endHM) autoPick.endHM = toHM(Math.min(23 * 60 + 50, Math.ceil((engine.ph().kst.min + 120) / 10) * 10)); drawAuto(); beep(SFX.tap, 0.03); });
    card.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { autoPick.sellEnd = b.dataset.as === '1'; drawAuto(); beep(SFX.tap, 0.03); });
    card.querySelectorAll('[data-az]').forEach(b => b.onclick = () => { autoPick.sleep = b.dataset.az === '1'; drawAuto(); beep(SFX.tap, 0.03); });
    card.querySelectorAll('[data-am]').forEach(b => b.onclick = () => { autoPick.minConf = +b.dataset.am; drawAuto(); beep(SFX.tap, 0.03); });
    if ($('#auto-unflat')) $('#auto-unflat').onclick = () => { engine.cancelFlat(); drawAuto(); render(); beep(SFX.tap, 0.03); }; // 🐞 v226.14 재검사
    if ($('#auto-at')) $('#auto-at').onchange = e => { autoPick.endHM = e.target.value; };
    if ($('#auto-agree')) $('#auto-agree').onchange = e => { autoPick.agree = e.target.checked; };
    $('#auto-go').onclick = async () => {
      const err = $('#auto-err');
      if (!autoPick.coins.length) { err.textContent = '코인을 하나 이상 골라 주세요.'; return; }
      if (cfg.mode === 'hand') { err.textContent = '직접 주문 모드에서는 오토 모드를 쓸 수 없습니다 (주문을 대표님이 하셔야 해서요).'; return; }
      if (cfg.mode === 'live' && !autoPick.agree) { err.textContent = '실전 모드는 동의 체크가 필요합니다.'; return; }
      if (viewer?.on) { autoPick.agree = false; closeAuto(); viewer.B.auto({ coins: autoPick.coins, maxBuys: autoPick.maxBuys, untilMs: untilFromPick(), minConf: autoPick.minConf, sellAtEnd: autoPick.sellEnd }); return; } // ☁️ v228 서버 오토
      if (!engine.timer && viewer && !viewer.localOk()) return; // 🔧 v228b 검사
      if (!engine.timer && !(await startGate(err))) return; // ☁️ v226 서버 보기 · 서버가 실전 매매 중
      try { engine.startAuto({ coins: autoPick.coins, maxBuys: autoPick.maxBuys, untilMs: untilFromPick(), minConf: autoPick.minConf, sellAtEnd: autoPick.sellEnd }); }
      catch (e) { err.textContent = e.message; return; }
      autoPick.agree = false;
      if (!engine.timer) { engine.start(); keepAwake(); }
      beep(SFX.buy, 0.04); closeAuto();
      if (autoPick.sleep) enterSleep('auto');
    };
  }
  $('#auto-x').onclick = closeAuto; $('#auto-close').onclick = closeAuto;
}
function closeAuto() { $('#autosheet').classList.add('hide'); }
$('#b-auto').onclick = () => { if (viewer?.on && viewer.V.M.run?.auto) { viewer.B.autoOff(); return; } drawAuto(); $('#autosheet').classList.remove('hide'); beep(SFX.open, 0.03); };
$('#autosheet').onclick = e => { if (e.target.id === 'autosheet') closeAuto(); };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') linkWake(); // 🔌 v170: 화면을 다시 보면 짧은 쉼(업비트·바이낸스·커뮤니티)은 끝내고 바로 다시
  if (document.visibilityState === 'visible' && engine.timer) { keepAwake(); engine.rtWake?.(); if (engine.resume) engine.resume('visible'); else engine.tick().catch(() => {}); engine.settleIntents?.().catch(() => {}); } // 💾 화면이 꺼진 사이 걸린 주문(💱 매수호가 대기 등)이 남았으면 바로 확인
});
window.addEventListener('pageshow', () => { if (engine.timer) { keepAwake(); engine.resume?.('pageshow'); } }); // 📵 v200 앱 꺼짐 보호: 돌아오면 보유 먼저 점검
window.addEventListener('focus', () => { if (engine.timer) engine.resume?.('focus'); });
window.addEventListener('online', () => { linkWake(); if (engine.timer) { engine.rtWake?.(); } if (engine.timer) engine.tick().catch(() => {}); }); // 🔌 인터넷이 돌아오면 바로 (거절 4xx·429 쉼은 그대로)

// 전광판 시세
async function ticker() {
  try {
    const ts = await engine.api.ticker(['KRW-BTC', 'KRW-ETH', 'KRW-XRP', 'KRW-SOL']);
    office.ticker = ts.map(t => `${t.market.slice(4)} ${Math.round(t.trade_price).toLocaleString('en-US')} ${t.signed_change_rate >= 0 ? '^' : 'v'}${Math.abs(t.signed_change_rate * 100).toFixed(1)}%`).join('   ');
  } catch { office.ticker = 'PIXEL TRADING FIRM   BITHUMB KRW'; }
}
ticker(); setInterval(ticker, 20000);
setInterval(() => draw(), 1000);
$('#phase').onclick = () => { const x = $('#extra'); if (!x.classList.contains('hide')) x.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

if (!engine.cfg.claudeKey && !SRV_HOST) { // ☁️ v226 서버는 키 안내 안 띄움
  setTimeout(() => ui.say('ACE', '대표님, 처음 오셨네요! ⚙ 설정에서 Claude 키를 넣고 연결 확인을 눌러 주세요. 처음에는 가상 매매로 시작합니다.'), 800);
}
renderLog(); render();
// 코인을 가진 채로(또는 주문 도중에) 앱이 닫혔다면, 열자마자 감시를 시작합니다 (반납 시간이면 바로 정리 · 결과를 모르는 주문은 잔고로 맞춤)
const srvOn0 = SRV_HOST ? { on: false } : loadOn(); // ☁️ v228 지난번에 서버 모드였나 (그러면 펜스를 먼저 확인하고 정함)
// 🔧 v228b 검사: 전달 서버를 쓰는 폰은 늘 펜스를 먼저 봄 (서버 모드인데 이 폰이 먼저 엔진·회의·AI 를 켜지 않게 · 확인은 몇 초 안에 끝남 · 전달 서버가 죽었으면 어차피 주문 못 함)
const srvWait = !SRV_HOST && !!engine.cfg.relayIP;
function bootLocal() { // v226.8 그대로: 보유·주문이 남았으면 바로 감시
if (engine.st.positions.length || (engine.cfg.mode === 'live' && engine.st.orderIntents?.length)) {
  const go = hold => { if (engine.timer) return; if (hold && !engine.st.kill) engine.toggleKill({ by: 'boot', why: '서버 확인이 안 됨 (폰 켜기)' }); engine.start(); ui.say('GUARD', engine.st.positions.length ? '보유 코인이 있어 감시를 바로 시작합니다.' : '주문 도중에 앱이 꺼졌어요. 잔고를 확인하고 감시를 시작합니다.'); if (hold) ui.say('GUARD', '☁️ 서버 보기 중이거나 서버 확인이 안 돼서, 새 매수는 멈추고 보유 감시만 합니다.'); };
  // ☁️ v226 보유 감시는 늘 함 (손절을 아무도 안 보면 안 됨) · 서버 보기 중·서버 실전 매매 중·확인 안 됨이면 새 매수만 멈춤
  if (!needGate()) go(false); else localStartGate({ cfg: engine.cfg, srvHost: SRV_HOST }).then(g => go(!g.ok), () => go(true));
}
}
// 🔧 v228 z4회차: 서버 프로그램 srv-5.1(proto 2 · __ptEmit) 페이지는 여기서 엔진을 켜지 않음 → runner 가 mode(true) · 사본 되살리기 · 🆘 맞추기 뒤에 켬
//  (전엔 열리자마자 엔진이 켜져 낡은 기록을 savedAt '지금' 으로 다시 저장 → 크롬이 기록을 잃었나 비교가 늘 '아님' · 유령 보유를 팖)
const srvProto2 = SRV_HOST && typeof globalThis.__ptEmit === 'function';
if (!srvWait && !srvProto2) bootLocal();
// ☁️ v226 서버 쪽 고리 (globalThis.ptSrv · ptBeat) · 서버면 지난 근무·오토·새 매수 멈춤 되살림 · 폰이면 ☁️ 서버 카드
// ☁️ v228 서버 프로그램 srv-5.1 는 페이지를 열기 전에 __ptEmit 을 넣음 → proto 2 (펜스가 켜졌다고 알려 줄 때까지 매매 안 함 · 사무실 그림을 폰으로)
const srvEmit = SRV_HOST && typeof globalThis.__ptEmit === 'function' ? makeEmit({ secrets: () => SECRET_KEYS.map(k => engine.cfg?.[k]) }) : null;
const srvHost = (() => { try { return makeSrvHost({ engine, S, ver: () => $('#ver')?.textContent || '', logs: () => logs, trades: () => J.trades(), desk: srvDesk, acSum: () => { const td = engine.ph().kst.date, wk = new Date(Date.parse(td) - 6 * 86400e3).toISOString().slice(0, 10); return acPack(J.cacheByAgent(wk), J.cacheByAgent(td), td); }, awSum: () => { const td = engine.ph().kst.date, wk = new Date(Date.parse(td) - 6 * 86400e3).toISOString().slice(0, 10); return awPack(J.costByAgent(td), J.costByAgent(wk), td, engine.st?.day?.aiKRW); }, render: () => render(), log: t => pushLog('SYS', t), emit: srvEmit, ui, onMode: on => tgMute(!on), bak: () => autoBak }); } catch (e) { console.error(e); return null; } })();
if (SRV_HOST && srvHost) {
  globalThis.ptSrv = srvHost.api; globalThis.ptBeat ||= Date.now();
  if (srvHost.legacy) { try { restoreRun(engine, null, { log: t => pushLog('SYS', t) }); } catch (e) { console.error(e); } } // 예전 서버 프로그램 (srv-4 이하)
  else tgMute(true); // proto 2: 서버 모드가 켜져야 텔레그램
  setInterval(() => srvHost.save(), 5000);
}
try { yjSayInstall(engine, ui); } catch { /* 🎯 v228.199 유진이 판 말은 유진 (못 달면 예전 이름) */ }
let srvView = null;
if (!SRV_HOST) { try { srvView = mountSrvView({ cfg: () => engine.cfg, esc, appV: APP_V, busy: () => { try { return !!(viewer?.offing || viewer?.waiting); } catch { return true; } }, log: t => pushLog('SYS', t) }); } catch (e) { console.error(e); } } // 🆕 v228.10 서버 앱 저절로 새로 받기 (폰이 끄는 중이면 안 함)
// ☁️ v226 이 폰이 실전으로 사는 동안 15초마다: 서버가 실전으로 사면 이 폰 새 매수 멈춤 · 아니면 서버에 '폰 실전 중' 알림 (서버는 새로 안 삼)
if (!SRV_HOST) {
  const gm = { leased: false }; let gBusy = false;
  setInterval(async () => {
    if (gBusy) return; gBusy = true;
    try { await phoneGuardStep({ cfg: engine.cfg, running: !!engine.timer, killed: !!engine.st.kill, pause: () => { if (!engine.st.kill) engine.toggleKill({ by: 'guard', why: '폰 지킴이' }); render(); }, say: t => ui.say('GUARD', t), mem: gm }); } catch { /* 다음에 */ } finally { gBusy = false; }
  }, 15e3);
}
if (!SRV_HOST || srvHost?.legacy) tgMute(!SRV_HOST && viewOn(engine.cfg)); // ✈️ 서버 보기 중엔 이 폰 텔레그램 쉼 (서버가 보냄)
// ── ☁️ v228 서버 모드 (폰): 펜스가 켜져 있으면 보기만 · 버튼은 서버로 · 📶 데이터 사용량
const du = SRV_HOST ? null : (() => { try { return makeDataUse(); } catch { return null; } })();
const devTab = (() => { try { let d = localStorage.getItem('pt.devId'); if (!d || !/^[0-9a-f]{16}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('pt.devId', d); } return (d + '-' + Math.random().toString(36).slice(2, 8)).slice(0, 40); } catch { return 'phone-' + Math.random().toString(36).slice(2, 8); } })();
// 📱 결재·🚨 알람이 뜨면 서버 설치 안내 창(맨 위 겹친 창)을 닫음 → 아래에 숨지 않게
function guideAway() { try { if (closeGuide(document)) srvToast('🚨 알림이 와서 설치 안내를 닫았어요. 다시 열면 이어서 해요.'); } catch { /* 화면만 */ } }
function srvToast(t) { const el = $('#srv-toast'); if (!el || !t) return; el.textContent = t; el.classList.remove('hide'); clearTimeout(srvToast.t); srvToast.t = setTimeout(() => el.classList.add('hide'), 3500); }
let srv5 = false; // 전달 서버가 srv-5.1 (서버 모드를 아는 버전)
const viewer = SRV_HOST ? null : (() => { try {
  return makeViewer({ engine, ui, esc, appV: APP_V, reload: () => { try { flushLog(); } catch { /* 그래도 */ } setTimeout(() => location.reload(), 300); }, lastRes: () => lastResult, render: () => render(), onViewData: () => { if ($('#tab-record')?.classList.contains('on')) renderRecord(); else vdLine(); }, onOutcome: lo => J.seeOutcome(+lo.at, String(lo.r || '')), pushLog, logAt: (w, t, at) => pushLog(String(w || 'SYS'), koNames(String(t ?? '')), at), toast: srvToast, tgMute, du, dev: devTab, keepAwake,
    onLeave: ({ flat = false, resume = false, msg = '' } = {}) => {
      // 서버 모드 끝 → 이 폰이 매매 (v226.8 그대로) · 전부 팔고 끈 뒤(flat)는 보유 0 · 근무 켬 · 오토 끔 (D1) · 팔지 않고 꺼진 뒤 이어서(resume)
      try { engine.reload(); } catch (e) { console.error(e); }
      if (flat || resume || engine.st.positions.length) { if (!engine.timer) { engine.start(); keepAwake(); } }
      if (flat) ui.say('GUARD', msg || SM_MSG.offDoneFlat(0, []));
      render(); srvModeBox();
    } });
} catch (e) { console.error(e); return null; } })();
if (viewer) setInterval(() => { try { if (!document.hidden) ykTick(viewer, S).catch(() => 0); } catch { /* 다음 분 */ } }, 60e3); // 🧳 v228.209 유진 연습 기록을 이 폰에도 (12시간마다)
// 💾 v228.17 자동 백업 실행기: 엔진이 도는 기기(폰 · 서버 안의 앱)는 하루 한 번 사본 · ☁️ 서버 모드 폰은 서버 사본을 하루 한 번 받음 (주문·회의 중엔 안 함)
try {
  let abLT = { at: 0, v: 0 }; // 🔧 v228.18 마지막 거래 시각 (1분 보관 · 근무 뒤 사본·🔔 알림용)
  autoBak = makeAutoBak({ S, cfg: () => engine.cfg, lastTrade: () => { const t = Date.now(); if (t - abLT.at > 60e3) abLT = { at: t, v: abLastTrade(J.trades()) }; return abLT.v; }, busy: () => updBusy(engine) || (srvIdle(engine) ? '' : '주문'), phase: () => engine.ph().phase, ver: () => APP_V,
    srv: () => (viewer?.on && viewer.link ? { link: viewer.link } : null), srvBusy: () => { try { return !!(viewer?.offing || viewer?.waiting); } catch { return true; } },
    log: t => pushLog('SYS', t), onChange: () => abPaint() });
  autoBak.load().then(() => abPaint()).catch(() => {});
  window.__ptAB = autoBak; // 시험용
  setTimeout(() => { autoBak.tick().finally(() => abPaint()); }, 20e3);
  setInterval(() => { autoBak.tick().finally(() => abPaint()); }, AB.tickMs);
} catch (e) { console.error(e); autoBak = null; }
// ⚙ 탭을 열면: 서버 모드 상자 · 서버 모드면 서버 설정으로 (showTab 은 v226.8 그대로 두고 감쌈)
{ const st0 = showTab; showTab = name => { st0(name); try { if (viewer?.on) viewer.vd?.kick('tab', 300); } catch { /* 화면만 */ } if (name === 'settings') { try { abPaint(); rcPaint(); } catch { /* 화면만 */ } try { srvModeBox(); if (viewer?.on && !sui?.dirty?.()) srvFillForm(); } catch (e) { console.error(e); } } }; }
window.__ptViewer = viewer; // 시험용 (☁️ 서버 보기 ⚙ 채우기·저장 시험)
try { const ch = $('#srv-chip'); if (ch && viewer) ch.onclick = () => { showTab('settings'); setTimeout(() => { try { $('#srv-mode-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* 화면만 */ } }, 50); }; } catch { /* 화면만 */ } // 🔧 v228b 칩을 누르면 서버 카드
// ☁️ v228.6 기록 탭 맨 위: 서버 기록 보기 한 줄 + 🔄 (서버 모드에서만)
function vdLine() {
  const el = $('#vd-line'); if (!el) return;
  const t = viewer?.on ? viewer.vd?.line?.() || '' : '';
  el.classList.toggle('hide', !t);
  const h = t ? `<span>${esc(t)}</span> <button type="button" data-vd="pull" title="서버 기록 지금 받기">🔄</button>` : '';
  if (el.innerHTML !== h) el.innerHTML = h;
}
try { $('#vd-line')?.addEventListener('click', e => { if (e.target?.closest?.('[data-vd="pull"]') && viewer?.on) { viewer.vd?.kick('manual', 0); srvToast('☁️ 서버 기록을 받는 중이에요'); } }); } catch { /* 화면만 */ }
if (viewer) viewer.onEnter = () => { try { engine.stop(); } catch { /* 그대로 */ } letSleep(); ui.say('GUARD', VMSG.enter); render(); srvModeBox(); };
// 켤 때: 전달 서버 버전 → 펜스 → 이 폰 역할 (서버 모드였던 폰은 정해질 때까지 근무를 켜지 않음 · 보유 감시는 서버가)
async function srvBoot() {
  if (!viewer) { if (srvWait) bootLocal(); return; }
  let ver = 'old';
  try { ver = engine.cfg.relayIP ? ((await relayVersion(engine.cfg)) === 'new' ? 'srv-5.1' : 'old') : 'none'; } catch { ver = 'old'; }
  srv5 = ver === 'srv-5.1';
  if (srv5 && engine.cfg.srvMode === 'view') { try { const c = S.settings(); c.srvMode = 'off'; S.saveSettings(c); engine.cfg = { ...engine.cfg, srvMode: 'off' }; } catch { /* 그대로 */ } } // v226 '서버 보기'는 v228 서버 모드로 바뀜
  let r = 'normal';
  const srvFlag = !!(srvOn0.on || srvOn0.offing || srvOn0.stale || srvOn0.arming); // 🔧 v228 r3회차: 켜기 답을 잃은 채 꺼졌던 폰(arming)도 // 지난번에 서버 모드였던 폰: 전달 서버가 안 보여도 펜스부터
  try { r = await viewer.boot({ ver: srvFlag && ver !== 'srv-5.1' ? 'srv-5.1' : ver }); } catch (e) { console.error(e); }
  if ((r === 'normal' || r === 'owner' || r === 'arming') && srvWait) bootLocal(); // arming: 팔기만 (보유 감시·손절은 이 폰 · 새 매수는 막음) · 뒤에서 펜스 확인
  if ((r === 'viewer' || r === 'checking') && engine.timer) engine.stop(); // checking: 끄기 뒤 서버 확인 중 (보기만 · 서버가 '쉼 · 보유 0' 이면 이 폰이 주인)
  srvBoot.done = true; srvModeBox(); render();
}
srvBoot();
// 화면이 다시 보이면: 이 폰이 매매 중이어도 펜스 확인 (다른 폰이 서버 모드를 켰으면 보기만으로)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && viewer && !viewer.on && srv5) fenceNowCheck(); });
// 🔧 v228 guide: 켤 때 예전 전달 서버였는데 그사이 서버 설치(srv-install)를 했으면 → 다시 열거나 안내 창을 닫을 때 버전을 다시 봄
//  새 버전이면 srv5 → ⚙ ☁️ 서버 모드 켜기 단추가 보임 + 펜스 확인 (켤 때 srv-5.1 이었던 것과 같게) · 서버 모드 상태는 안 바꿈
const SRV_NOVER = '☁️ 서버가 지금 답이 없거나 예전 버전이에요 → 라이트세일 브라우저 SSH 에서 아래 「서버 모드 설치 명령 복사」 명령 (또는 sudo pt-srv-status) · 끝나면 몇 초 뒤 ☁️ 서버 모드 켜기 단추가 나와요';
async function srvReprobe() {
  if (!viewer || !srvBoot.done || srv5 || viewer.on || !engine.cfg.relayIP || srvReprobe.busy) return; // 켤 때 확인(srvBoot)이 끝난 뒤에만
  srvReprobe.busy = true;
  try { if ((await relayVersion(engine.cfg)) === 'new' && !srv5) { srv5 = true; srvModeBox(); fenceNowCheck(); } } catch { /* 다음에 */ } finally { srvReprobe.busy = false; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') srvReprobe(); });
async function fenceNowCheck() {
  try { if ((await fenceNow(engine.cfg, { du })) === 'on' && !viewer.on && !S.storeIssue.switchHold) { viewer.enter('?'); render(); } } catch { /* 다음에 */ }
}
meter.du = du; meter.base = () => relayBase(engine.cfg.relayIP) || ''; // 📶 위에서 감싼 fetch 가 이제 셈
// ⚙ 서버 모드 상자: 켜기 · 끄기 · 학습 기록 같이 · 진행 · 📶
function srvModeBox() {
  const box = $('#srv-mode-box'); if (!box || !viewer) return;
  const on = viewer.on, show = srv5 || on || !!engine.cfg.relayIP; // 🔧 v228.152 전달 서버가 답이 없거나 예전 버전이어도 상자는 보임 (켜기 단추가 '사라진' 것처럼 안 보이게 · 이유를 적음)
  box.classList.toggle('hide', !show);
  const lg = document.querySelector('#settings [name="srvMode"]')?.closest('label'); if (lg) lg.classList.toggle('hide', srv5 || on); // v226 서버 보기는 예전 서버에서만
  if (!show) return;
  const busy = !!srvModeBox.busy;
  const est = on ? 0 : viewer.estimate(true);
  const offing = on && !!viewer.offing, wz = !on && viewer.waiting, hb = !on && viewer.heldBlock; // 🔧 z1: 서버가 남긴 코인 카드가 있으면 켜기 숨김
  $('#srv-mode-state').textContent = offing ? (viewer.V.offProg || '☁️ 서버가 전부 팔고 끄는 중…') : on ? '☁️ 서버 모드 켜짐 · 서버가 매매해요 · 이 폰은 보기·조종만' : wz ? `⏳ ${wz.msg || SM_MSG.waitZero(engine.st.positions.length)}` : hb ? VMSG.onHeld : '☁️ 서버 모드 꺼짐 · 이 폰이 매매해요';
  $('#srv-on').classList.toggle('hide', on || !!wz || !!hb || !srv5); $('#srv-off').classList.toggle('hide', !on);
  if (!srv5 && !on) { $('#srv-mode-state').textContent = SRV_NOVER; try { srvReprobe(); } catch { /* 다음에 */ } } // 🔧 v228.152 5초마다 다시 봄 (설치·재시작이 끝나면 켜기 단추가 나옴)
  const wc = $('#srv-wait-cancel'); if (wc) { wc.classList.toggle('hide', !wz); wc.disabled = !!wz?.busy; }
  $('#srv-on').disabled = busy; $('#srv-off').disabled = busy || offing;
  const lb = $('#srv-full-l'); if (lb) { lb.classList.toggle('hide', on); if (!on) lb.lastChild.textContent = ` 학습 기록까지 옮기기 (약 ${(est / 1048576).toFixed(1)}MB · 데이터 사용)`; } // 끌 때는 서버가 전부 팔고 기록(일지)만 덧붙임
  if (on && viewer.V.offMsg) { const o = $('#srv-mode-out'); if (o && !busy) o.textContent = viewer.V.offMsg; }
  try { $('#du-line').textContent = du ? dataLine(du.get()) : ''; } catch { /* 화면만 */ }
}
setInterval(() => { if (document.body?.dataset.tab === 'settings') { srvModeBox(); try { ebBox?.render(); } catch { /* 🧯 화면만 */ } } }, 5000);
// 🧯 v228.19 서버 오류함 (서버 모드면 서버 것 · 아니면 이 폰 것) · 🧯 칩을 누르면 여기로
try {
  ebBox = setupEbBox({ $, getViewer: () => viewer, appV: APP_V, onChip: () => { showTab('settings'); setTimeout(() => { try { const b = $('#eb-box'); for (let e = b?.parentElement; e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; const d = $('#eb-det'); if (d) d.open = true; b?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* 화면만 */ } }, 80); } }); // 🐞 v228.113 🧯 칩: 설정 탭이 묶음을 다 접어서 오류 상자가 안 보이던 것 → 감싼 묶음을 펼친 뒤 이동
  ebBox.render(); ebBox.chip();
} catch (e) { ebBox = null; console.warn('오류함을 못 켬', e); }
// 📱 서버 설치 안내: 앱 안 겹친 창으로 (앱 페이지를 떠나지 않아 매매·손절 감시가 안 멈춤)
document.addEventListener('click', e => { const g = e.target?.closest?.('[data-srv-guide]'); if (!g) return; e.preventDefault(); try { openGuide(document, { onClose: srvReprobe, onTouch: () => { lastTouch = Date.now(); } }); } catch (err) { console.error(err); } });
const srvProg = (t, a = 0, b = 0) => { const el = $('#srv-mode-out'); if (el) el.textContent = b ? `${t} ${(a / 1048576).toFixed(1)}/${(b / 1048576).toFixed(1)}MB` : t; };
if ($('#srv-on')) $('#srv-on').onclick = async () => {
  if (!viewer || viewer.on || srvModeBox.busy) return;
  const n0 = engine.st.positions.length + (engine.st.orderIntents?.length || 0);
  if (n0 && !engine.timer) { srvProg(`✗ ${SM_MSG.waitStopped(n0)}`); return; } // 🔧 v228 z5회차: 근무가 꺼져 있으면 손절을 아무도 안 봄 → 기다리지 않음
  if (!confirm(`☁️ 서버 모드를 켤까요?\n${SM_MSG.onLabel}\n(기록만 서버로 옮겨요 · 코인은 안 넘겨요 · 키는 안 보내요)${n0 ? `\n\n지금 보유 ${n0}개 → ${SM_MSG.waitZero(n0)}` : ''}`)) return;
  srvModeBox.busy = true; srvModeBox();
  try { const r = await viewer.turnOn({ full: $('#srv-full')?.checked !== false, onProgress: srvProg }); srvProg(r.waiting ? `⏳ ${r.msg || ''}` : `${r.ok ? '✓' : '✗'} ${r.msg || ''}${r.warn ? ` · ${r.warn}` : ''}${!r.ok && [SM_MSG.noSrv, SM_MSG.keys, SM_MSG.old].includes(r.msg) ? ' → 아래 📱 서버 설치 안내' : ''}`); if (r.ok) ui.say('GUARD', SM_MSG.onDone); }
  catch (e) { srvProg(`✗ ${redact(String(e?.message || e))}`); }
  finally { srvModeBox.busy = false; srvModeBox(); render(); }
};
if ($('#srv-wait-cancel')) $('#srv-wait-cancel').onclick = () => { if (!viewer) return; const r = viewer.cancelWait(); srvProg(`${r.ok ? '✓' : '✗'} ${r.msg || ''}`); srvModeBox(); render(); };
if ($('#srv-off')) $('#srv-off').onclick = async () => {
  if (!viewer || !viewer.on || srvModeBox.busy) return;
  if (viewer.offing) { srvProg(SM_MSG.offBusy); return; }
  // ☁️ 끄기 = 서버가 보유를 전부 팔고 끔 (대표님 결정) · 보유가 있으면 목록·예상 금액을 보이고 한 번 더 확인
  // 🔧 v228 2회차: 서버 상태(snap)를 받기 전엔 보유 수를 몰라 '보유 0개' 로 묻지 않음
  if (!viewer.V.M.snapAt) { srvProg('☁️ 서버 상태를 받는 중이에요 · 잠시 뒤 다시 눌러 주세요'); return; }
  { // 🔴 v228.176 서버 주식 실전이 켜져 있으면 한 번 더 확인 (끄면 서버 주식 실전 주문이 멈춤 · 다시 켜면 서버 값 그대로)
    let lv = engine.st?.slView ? engine.st.slView.on === true || stkSvNow()?.on === true : null; // 🔴 검토: 방금 누른 '실전 켜기'(서버 상태가 아직 안 옴)도 켜짐으로
    if (lv === null) { await stkSrvPull(true).catch(() => false); const sc = srvCfg || stkSrv; lv = sc ? sc.stockLive === true : false; }
    if (lv && !confirm(SL_OFF_ASK)) return;
  }
  const pos = viewer.V.M.pos || [];
  const est = pos.reduce((a, p) => a + (+p.q || 0) * (+engine.prices?.[p.m] || +p.e || 0), 0);
  // 🔧 v228 빠진 것 (D4): 예상 수수료·미끄러짐 (빗썸 호가 2.5초 · 못 읽으면 어림 · 끄기를 막지 않음)
  let costTxt = '';
  if (pos.length) {
    srvModeBox.busy = true; srvProg('☁️ 호가 읽는 중…');
    const books = {};
    try { const r = await Promise.race([engine.api?.orderbook?.(pos.map(p => p.m)), new Promise(res => setTimeout(() => res(null), 2500))]); for (const o of Array.isArray(r) ? r : []) if (o?.market) books[o.market] = o.orderbook_units; } catch { /* 어림으로 */ }
    finally { srvModeBox.busy = false; srvProg(''); }
    try { costTxt = offCostText(offCost(pos, { prices: engine.prices || {}, feePct: engine.cfg?.feePct ?? 0.04, slipPct: engine.cfg?.slippagePct ?? 0.05, books })); } catch { costTxt = ''; }
  }
  const list = pos.map(p => `· ${p.n || String(p.m).replace(/^KRW-/, '')} 약 ${Math.round((+p.q || 0) * (+engine.prices?.[p.m] || +p.e || 0)).toLocaleString()}원`).join('\n');
  if (!confirm(`☁️ ${SM_MSG.offAsk}\n${pos.length ? `보유 ${pos.length}개 · 약 ${Math.round(est).toLocaleString()}원 (시장가라 조금 싸게 팔릴 수 있어요)\n${list}\n${costTxt ? `${costTxt}\n` : ''}` : '보유 0개\n'}${SM_MSG.offLabel}`)) return;
  if (pos.length && !confirm(`${SM_MSG.offAsk2}\n보유 ${pos.length}개 · 약 ${Math.round(est).toLocaleString()}원${costTxt ? `\n${costTxt.split('\n')[0]}` : ''}`)) return;
  srvModeBox.busy = true; srvModeBox();
  try { srvProg('🧳 유진 연습 기록을 이 폰에 받는 중 (최대 15초)'); await ykPull(viewer, S).catch(() => 0); } catch { /* 못 받아도 끄기는 그대로 */ } // 🧳 v228.209
  try { const r = await viewer.turnOff(); srvProg(`${r.ok ? '…' : '✗'} ${r.msg || ''}`); }
  catch (e) { srvProg(`✗ ${redact(String(e?.message || e))}`); }
  finally { srvModeBox.busy = false; srvModeBox(); render(); }
};
// ⚙ 서버 모드일 때 설정: 서버 설정 + 이 폰 키 · 저장 = 바뀐 칸만 서버로
//  🐞 v228.89 저장 줄 엇갈림 고침: 예전엔 서버 저장 뒤(성공·'바뀐 칸이 없어요' 둘 다) 화면을 다시 안 채워 '저장 안 한 변경 N개'가 그대로 남았음
//   (저장 줄은 화면 칸끼리 비교 · 저장은 설정끼리 비교 → 둘이 다른 diff · N>0 이면 탭을 바꿔도 서버 설정을 다시 안 읽어 계속 남음)
//   → 저장 줄도 srvPatchOf (저장 때 보내는 칸과 같은 diff) · 저장 뒤엔 늘 서버 값으로 다시 채움
let srvCfg = null, srvBase = null; // srvBase: 채운 직후 화면 → 설정 (서버 값과 모양만 다른 칸은 '바뀜' 아님)
const SRV_SKIP = new Set([...SECRET_KEYS, 'relayIP', 'relayKey', 'srvMode', ...LIVE_SRV_KEYS]); // 🔴 v228.176 주식 실전 칸은 ⚙ 저장 diff 로 안 보냄 (카드 단추로만)
function srvMerged() { const mine = S.settings(), cfg = srvCfg || {}; const keep = Object.fromEntries([...SECRET_KEYS, 'relayIP', 'relayKey', 'office3d', 'officeSkin'].map(k => [k, mine[k]])); return { ...mine, ...cfg, ...keep, schedule: { ...mine.schedule, ...(cfg.schedule || {}) } }; }
// 칸 수: 🎯 deskLooseAt 는 deskLoose 와 같이 따라가는 시각이라 안 셈 (한 칸 바꾸면 1개)
const srvN = p => Object.keys(p).filter(k => k !== 'deskLooseAt').length;
function srvPatchOf(c) { return srvCfg ? patchOf(c, srvCfg, srvBase, new Set([...SRV_SKIP, 'office3d', 'officeSkin']) /* 🎨 사무실 화면은 이 폰에만 */) : {}; } // settingsui.js patchOf (저장 줄과 저장이 같은 diff)
// 저장 줄 '저장 안 한 변경 N개' (서버 보기만 · 아니면 null = 화면 칸 비교)
function srvPending() { if (!viewer?.on || !srvCfg) return null; return srvN(srvPatchOf(formToCfg($('#settings'), srvMerged()).c)); }
function srvFill() { const f = $('#settings'); srvBase = null; fillForm(srvMerged()); try { srvBase = formToCfg(f, srvMerged()).c; } catch { srvBase = null; } sui?.refresh?.(); }
async function srvFillForm() {
  try { const r = await viewer.link.get('settings'); if (r.j?.ok && r.j.s && typeof r.j.s === 'object') { srvCfg = r.j.s; srvFill(); } }
  catch { $('#t-out').textContent = '서버 설정을 못 읽었어요 (이 폰 설정을 보여 줘요)'; }
}
async function srvSaveSettings(c) {
  if (!srvCfg) { $('#t-out').textContent = '서버 설정을 아직 못 읽었어요 · 다시 읽는 중 (이 폰 설정을 통째로 보내지 않아요)'; srvFillForm(); return; } // 🔧 v228b 검사
  const base = srvCfg, patch = srvPatchOf(c);
  if (!srvN(patch)) { srvFill(); $('#t-out').textContent = '바뀐 칸이 없어요 (화면을 저장된 값으로).'; return; } // 🐞 v228.89 화면도 저장된 값으로 (저장 줄 0)
  $('#t-out').textContent = `☁️ 서버로 ${srvN(patch)}칸 보내는 중…`;
  const r = await viewer.link.cmd('settings', { patch });
  if (r?.ok) { srvCfg = { ...base, ...patch }; const mine = S.settings(); S.saveSettings({ ...mine, ...patch }); engine.cfg = { ...engine.cfg, ...patch }; srvFill(); $('#t-out').textContent = `✓ 서버에 저장했어요 (${srvN(patch)}칸)`; } // 🐞 v228.89 저장한 값으로 다시 채움 (저장 줄 0)
  else { $('#t-out').textContent = `✗ ${r?.msg || '서버가 못 받았어요'} · 서버 설정으로 되돌려요`; srvFillForm(); }
  render();
}
function srvDesk() {
  const cfg = engine.cfg, md = cfg.deskMode || 'auto';
  if (md === 'off') return { light: '⚪', text: '전담 데스크 꺼짐' };
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const tr = J.trades().filter(t => t.via === 'desk' && t.mode === cfg.mode && String(t.at || '').length && new Date(Date.parse(t.at) + 9 * 3600e3).toISOString().slice(0, 10) === today);
  const held = engine.st.positions.filter(p => p.via === 'desk').length;
  const light = md === 'shadow' ? '🟡' : engine.timer ? '🟢' : '🟡';
  return { light, text: `${md === 'shadow' ? '그림자만' : engine.timer ? '일하는 중' : '쉼'} · 보유 ${held} · 오늘 ${tr.length}번` };
}
// ⬇ 아래 동작 줄: 화면 맨 아래에 붙임 · 그 높이만큼 본문 아래 여백(--barh) · iPhone 글자판 뜨면 숨김 (떠서 내용 가리지 않게)
(() => {
  const foot = document.querySelector('footer.bar'), root = document.documentElement, vv = window.visualViewport;
  if (!foot) return;
  const isField = el => !!el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]), textarea, select, [contenteditable=""], [contenteditable=true]');
  const fit = () => {
    const kbd = isField(document.activeElement) || (vv ? vv.height * (vv.scale || 1) < window.innerHeight * 0.75 || (vv.scale || 1) > 1.05 : false); // 손가락으로 확대한 동안도 숨김 (iOS 고정 줄이 화면 가운데에 뜸)
    document.body.classList.toggle('kbd', kbd);
    const h = foot.offsetHeight; if (h) root.style.setProperty('--barh', h + 'px');
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(foot);
  addEventListener('resize', fit); vv?.addEventListener?.('resize', fit);
  document.addEventListener('focusin', fit);
  document.addEventListener('focusout', () => setTimeout(() => { fit(); window.scrollTo(window.scrollX, window.scrollY); }, 60)); // iOS: 글자판 닫힌 뒤 고정 줄 자리 다시 잡기
  fit();
})();
// 🗣 v220 단체 복기 회의: 1분마다 '오늘(밤 10시 뒤)·놓친 어제' 확인 → 대본(코드만) → 접힌 카드 + 회의실 장면 (그림만 · 매매 안 건드림)
//  · 장면은 진짜 회의(토론·매도 회의)만 비켜 줌 (그냥 훑기 engine.busy 는 안 막음) · 못 보여 줬으면 30분 동안 1분마다 다시 해 봄
//  · 보기만 창(다른 창이 매매 중)·안 보이는 창은 안 함 (그날 몫을 안 씀)
const grPlayer = makePlayer(office, { hold: () => office.reviewBusy() });
let grPend = null; // 아직 끝까지 못 보여 준 밤 복기 { s, until }
function grPost(s) {
  flushLog(); // 🔧 v226.15 묶어 둔 대화 먼저 저장 (순서 그대로)
  const kept = S.append('console', { who: 'CHIEF', text: redact((s.lines || []).map(x => `${nameOf(x.k)}: ${x.t}`).join('\n')), t: Date.now(), gr: scriptHead(s), grAt: s.at });
  logs.splice(0, logs.length, ...kept); renderLog();
}
function grReplay(at) { const s = grState().list.find(x => x.at === at); if (!s) { pushLog('SYS', '🎬 그 복기는 없어요 (새 복기로 바뀌었거나 오래돼서 지워짐).'); return; } grPend = null; showTab('office'); stopReplay(); grPlayer.play(s); }
function grNow() {
  try {
    if (S.roWatch() || engine.roOn) { pushLog('SYS', '🪟 이 창은 보기만 해요. 지금 복기는 매매하는 창에서 해 주세요.'); return; }
    const r = manualReview({ trades: J.trades(), preds: J.preds(), aut: autLog(), cfg: engine.cfg });
    if (r.wait) { pushLog('SYS', `🗣 지금 복기는 10분에 한 번이에요 (${r.wait}분 뒤).`); renderGr(); return; }
    grPost(r.s); renderGr(); showTab('office'); if (r.s.n) { grPend = null; stopReplay(); grPlayer.play(r.s); }
  } catch (e) { pushLog('SYS', `🗣 복기 오류: ${e.message}`); }
}
function grTry() {
  const p = grPend; if (!p) return;
  if (Date.now() > p.until) { grPend = null; return; } // 30분 지나면 포기 (기록 카드는 남음)
  if (grPlayer.playing || replayT) return; // 다른 장면(다시 보기 등)이 도는 중
  grPlayer.play(p.s).then(ok => { if (ok && grPend === p) grPend = null; }, () => {});
}
function grTick() {
  try {
    if (S.roWatch() || engine.roOn || document.hidden) return; // 🪟 보기만 창 · 안 보이는 창은 안 함
    if ($('#gr-now')?.disabled) renderGr(); // '(N분 뒤)' 버튼 다시 켜기
    grTry();
    if (engine.cfg.groupReview === false || !dueDay(grState(), Date.now())) return;
    const s = dailyTick({ trades: J.trades(), preds: J.preds(), aut: autLog(), cfg: engine.cfg });
    if (!s) return;
    grPost(s); renderGr();
    if (s.n) { grPend = { s, until: Date.now() + 30 * 60e3 }; grTry(); } // 매매 없는 날은 한 줄만
  } catch (e) { console.error(e); }
}
window.__ptGr = { player: grPlayer, tick: grTick, now: grNow }; // 시험·화면 사진용
// 🧭 v228.111 유진 복기 · v228.198 혼자: 손절 뒤 (10분에 한 번) 자기 자리에서 말풍선 (회의실 안 감 · 그림만 · 매매 안 건드림)
//  · 회의·단체 복기·다시 보기 중이면 시작 안 하고 10분 동안 기다림 (기록 카드는 남음) · 말하는 중에 회의가 시작되면 그만
let ylPend = null, ylTalk = 0;
const ylBusy = () => document.hidden || grPlayer.playing || !!replayT || !!office.reviewBusy?.();
function ylSolo(s) { clearTimeout(ylTalk); let i = 0; const step = () => { ylTalk = 0; const x = s.lines[i++]; if (!x || ylBusy()) return; office.say('DESK', x.t); if (i < s.lines.length) ylTalk = setTimeout(step, 4500); }; step(); }
function ylTry() {
  const p = ylPend; if (!p) return;
  if (Date.now() > p.until) { ylPend = null; return; }
  if (S.roWatch() || engine.roOn || ylBusy()) return;
  ylPend = null; ylSolo(p.s);
}
function ylReview(s) {
  try {
    if (!s?.lines?.length) return;
    flushLog();
    const kept = S.append('console', { who: 'DESK', text: redact(s.lines.map(x => `${nameOf(x.k)}: ${x.t}`).join('\n')), t: Date.now(), gr: `🧭 유진 혼자 복기 · ${String(s.lines[0]?.t || '').replace(/^🧭 혼자 복기 · /, '').slice(0, 40)}` });
    logs.splice(0, logs.length, ...kept); renderLog();
    ylPend = { s, until: Date.now() + 10 * 60e3 }; ylTry();
  } catch (e) { console.error(e); }
}
setInterval(ylTry, 30e3);
office.onRoom = k => { if (k === 'RVR') ylOpen('rv'); }; // 🧭 복기·매도실을 누르면 유진의 마지막 복기
window.__ptYl = { solo: ylSolo, review: ylReview }; // 시험용
setTimeout(grTick, 15e3); setInterval(grTick, 60e3);
window.__ptUp = true; document.getElementById('pt-boot')?.remove(); // 🛟 index.html 시작 감시에 "다 켜졌음" 알림 (늦게 켜졌으면 빨간 안내 닫기)
// 🧾 v226.11 번호 찾기 (기록 탭): T-12 → 거래(보유 중이면 보유) · M-5 → 회의 (누르면 다시 보기)
function sidSearch() {
  const q = $('#sid-q')?.value || '', out = $('#sid-out'); if (!out) return;
  if (!q.trim()) { out.innerHTML = ''; return; }
  const ms = S.load('meetings', []), hits = sidFind(q, { trades: J.trades(), positions: engine.st.positions || [], meetings: ms });
  if (!hits) { out.innerHTML = '<p class="empty">T-12 · M-5 처럼 넣어 주세요</p>'; return; }
  const when = at => new Date(typeof at === 'number' ? at : Date.parse(at) || 0).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  out.innerHTML = hits.map(h => {
    const x = h.x;
    if (h.kind === 'm') return `<button type="button" class="mt" data-sidm="${ms.indexOf(x)}"><b>▶ ${esc(mTag(x.no))} ${esc(x.name || '회의')} · ${esc({ BUY: '매수', HOLD: '관망', AVOID: '회피' }[x.decision] || x.decision || '')}</b><span>${when(x.at)} · ${(x.lines || []).length}마디</span></button>`;
    if (h.open) return `<div class="row"><span>${esc(tTag(x.no))} ${esc(x.name || x.market)} <small class="muted">보유 중 · ${ML(x.mode)}</small></span><b>${price(x.entry)}</b></div>`;
    return `<div class="row"><span>${esc(tTag(x.no))} ${esc(x.name || x.market)} · ${esc(EXIT_LABEL[x.why] || x.why || '')}${x.mno ? ` <small class="sid">${esc(mTag(x.mno))}</small>` : ''} <small class="muted">${when(x.at)} · ${x.holdMin ?? '—'}분</small></span><b class="${signCls(x.pnl)}">${x.pct > 0 ? '+' : ''}${x.pct}%</b></div>`;
  }).join('') || '<p class="empty">그 번호는 없어요 (오래된 기록은 정리됐을 수 있어요)</p>';
  out.querySelectorAll('[data-sidm]').forEach(b => b.onclick = () => { const m = ms[+b.dataset.sidm]; if (m) replay(m); });
}
$('#sid-q')?.addEventListener('input', sidSearch);
// 🆕 v226.11 새 버전 알림 띠: 새 서비스 워커가 자리 잡으면 위에 '🆕 vX 준비됨 · 지금 적용' (눌러야만 · 주문·회의 중이면 끝난 뒤)
const updBox = $('#upd');
const upd = makeUpdater({
  engine, ls: (() => { try { return localStorage; } catch { return null; } })(),
  cur: () => curVer,
  info: () => ({ run: !!engine.timer, sleep: !$('#sleep')?.classList.contains('hide') }),
  flush: async () => { try { if (!S.roWatch() && !engine.roOn) S.saveState(engine.st); } catch { /* 그대로 */ } try { await S.flush(true); } catch { /* 그대로 */ } },
  // 🔧 검사: 새로고침 바로 앞에서 근무 멈춤 (새 화면이 오는 몇 초 사이 주문·회의가 시작돼 끊기지 않게) · 상태 한 번 더 저장
  halt: () => { try { engine.haltForReload?.() || engine.stop(); } catch { /* 그대로 */ } try { if (!S.roWatch() && !engine.roOn) S.saveState(engine.st); } catch { /* 그대로 */ } },
  reload: () => location.reload(),
  pre: () => abBefore('upd'), // 💾 v228.17 새 버전 전 자동 백업
  onChange: st => { if (!updBox) return; const h = bannerHtml(st, esc); updBox.innerHTML = h; updBox.classList.toggle('hide', !h); updBox.classList.toggle('mini', !!(h && st.mini && st.state === 'wait')); },
});
window.__ptUpd = { upd, verOf, updBusy }; // 시험용
updBox?.addEventListener('click', ev => {
  const b = ev.target.closest?.('[data-upd]'); if (!b) return;
  const k = b.dataset.upd;
  if (k === 'go') { const r = upd.apply(); if (r === 'wait') pushLog('SYS', '🆕 주문·회의가 끝나면 새 버전을 적용할게요'); }
  else if (k === 'cancel') upd.cancel();
  else if (k === 'min') upd.mini(true);
  else if (k === 'open') upd.mini(false);
  else upd.hide();
});
// 서버에 있는 sw.js 버전 (캐시 없이)
async function swVer() { try { return verOf(await (await fetch('sw.js', { cache: 'no-store' })).text()); } catch { return ''; } }
async function updCheck(reg) {
  try {
    await reg?.update?.();
    const w = reg?.installing || reg?.waiting;
    if (w && w.state !== 'activated') { w.addEventListener('statechange', () => { if (w.state === 'activated') swVer().then(v => v && upd.found(v)); }); return; }
    if (navigator.serviceWorker.controller) { const v = await swVer(); if (v && verCmp(v, curVer) > 0 && reg?.active && !reg.installing && !reg.waiting) upd.found(v); } // 이미 새 워커가 자리 잡음 (예전 화면만 남음)
  } catch { /* 다음에 */ }
}
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // updateViaCache 'none': sw.js 자체도 캐시 없이 확인. 화면을 다시 볼 때 + 보이는 동안 10분마다
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(reg); });
    setInterval(() => { if (document.visibilityState === 'visible') updCheck(reg); }, UPD.checkMs);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'activated') swVer().then(v => v && upd.found(v)); }); });
  }).catch(() => {});
  // 새 버전이 설치되면 띠로 알려 줌 (근무 중 자동 새로고침은 하지 않음: 대표님이 눌러야 적용)
  let hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadCtrl) swVer().then(v => { if (v && verCmp(v, curVer) > 0 && upd.found(v)) pushLog('SYS', `🆕 새 버전${v ? ' ' + v : ''}을 받았어요. 위 띠의 '지금 적용'을 누르면 바로 바뀌어요 (주문·회의 중이면 끝난 뒤).`); });
    hadCtrl = true;
  });
}
// 🆕 다시 켜진 뒤: '✓ vX 적용됨' · 근무 중이었으면 그대로 이어서 (보유가 있으면 위에서 이미 감시 시작 · 화면 켜짐 다시 걺)
{
  const req = (() => { try { return reqTake(localStorage); } catch { return null; } })();
  if (req) {
    const say = () => { const t = doneText(req, curVer); upd.done(t); pushLog('SYS', `🆕 ${t}`); setTimeout(() => { if (upd.get().state === 'done') upd.hide(); }, UPD.doneShowMs); };
    setTimeout(say, 1500); // 버전 글자(#ver)를 다시 읽은 뒤
    const back = async () => {
      if (resumeWant(req, !!engine.timer)) { // 🔧 검사: 🪟 보기만 창도 켜져 있었으면 그대로 (켤 때 버튼과 같음 · 주문은 엔진이 안 함)
        if (await startGate(null, false)) { if (!engine.timer) { engine.start(); ui.say('ACE', '🆕 새 버전으로 근무를 이어서 합니다.'); } }
      }
      if (engine.timer) {
        keepAwake();
        const once = () => { keepAwake(); document.removeEventListener('touchend', once, true); document.removeEventListener('click', once, true); }; // 아이폰: 첫 손길에 화면 켜짐 다시 (영상 재생 허용)
        document.addEventListener('touchend', once, true); document.addEventListener('click', once, true);
      }
      if (req.sleep) enterSleep('manual');
      render();
    };
    back().catch(e => console.error(e));
  }
}
// 📐 v196 자리 작은 카드: 펼칠 때만 규칙표·칸을 쓰고 받아 둔 차트로 시험을 다시 돌려 점을 그림 (읽기만 · AI 0원)
async function suSubOpen(d) {
  if (!d?.open || !d.matches?.('details.su-sub') || d.dataset.done) return;
  d.dataset.done = '1';
  const id = d.dataset.su, body = d.querySelector('.su-body'), opt = { cfg: engine.cfg, trades: J.trades(), esc };
  try { body.innerHTML = suSubBody(id, opt); } catch (e) { body.innerHTML = `<p class="empty">못 그렸어요: ${esc(e.message)}</p>`; return; }
  try { const r = await suSubData(engine.yrCache, id, engine.cfg); body.innerHTML = suSubBody(id, { ...opt, ms: r.ms, coin: r.S ? r.m : '' }); drawSuChart(body.querySelector('canvas'), suChartPts(r.S, r.list)); } catch { drawSuChart(body.querySelector('canvas'), null); }
}
// 🖥 v228.249 PC 화면은 맨 끝에 (다른 카드가 제자리에 붙은 뒤 옮김)
if (!SRV_HOST) import('./pc.js').then(m => m.initPc()).catch(e => console.warn('PC 화면을 못 켜서 폰 화면으로 봅니다', e)); // 🖥 v228.249 PC(넓은 창+마우스)에서만
