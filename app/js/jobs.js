// 📋 직무표: 직원마다 맡은 일 · 알아서 도는 장치(상태 · 숫자) · 오늘 한 일 · 성적 한 줄 (AI 0원, 보여 주기만)
//  장치 상태는 📸 한 장 요약 🆕 새 장치 표(kit.js kitRows)와 같은 계산을 그대로 씀 → 두 화면 상태가 늘 같음
//  오늘 한 일은 이미 쌓이는 기록(문턱·빠른 돌파·급등·뉴스·작전·추격·기다림·부검·보호·복기·회의·매도 회의·기준 조정)에서
//  오늘(한국 날짜) 것만 셈. 매매 코드엔 카운터를 안 더함. 직원 하나·장치 하나가 망가져도 나머지는 그대로 ('—')
import * as S from './store.js';
import * as J from './journal.js';
import { nameOf } from './names.js';
import { ylJobRow } from './yjlearn.js'; // 🎯 v228.111 유진 손절 공부
import { kitRows, lastChief } from './kit.js';
import { upGateLog, upGateStats } from './upgate.js';
import { roundTripPct } from './risk.js';
import { fastLog } from './fastlane.js';
import { surgeLog } from './surgediag.js';
import { waitLog } from './waitscore.js';
import { chaseLog, driftLog } from './entry.js';
import { autLog, ghosts, PROT_GHOST } from './autopsy.js';
import { reviewState, rules as allRules } from './review.js';
import { tuneState, knobTable } from './tune.js';
import { scoreNeed } from './agents.js';
import { REG_KO } from './scorebar.js'; // 📏 실제 기준 = 기본 + 🛑 브레이크
import { newNumsDev } from './newnums.js'; // 📊 새 숫자 (기록만)
import { linkOf } from './links.js'; // 🔌 v170: 자료를 못 받는 장치는 '데이터 못 받음'으로
import { studyLine } from './sucardx.js'; // 📚 v208 매매법 공부
import { suOn } from './setups.js';
import { DK, dsLoad, dkLoad, coinProof, deskModeOf } from './desk.js'; // 🎯 v212 전담 데스크 (유진)
import { huntModeOf, huLoad, huntBoardText, huntBaseModeOf, huntBaseText } from './hunt.js'; // 🔥 v219 하준 급등 사냥
import { huntDipModeOf, huntDipText } from './huntdip.js'; // 🔥↘ v228.128 첫 눌림 반등
import { huntTaroModeOf, huntTaroText } from './huntaro.js'; // 📈 v225.2 급등 매수 코드 민재
import { swapModeOf, swapText, swLoad } from './deskswap.js'; // 🎯 v226.19 유진 1시간 교체
import { sqhModeOf, sqhText, sqhLoad } from './sqzhist.js'; // 🗜 v226.29 유진 히스토그램 매매
import { ydMode, grayState, GRAY } from './inspplus.js'; // 🔍 v226.19 다인 규칙 채점 · 회색 ×0.5
import { ruleLines } from './inspect.js';
import { ftState } from './fabtier.js'; // 🧠 v226.34 승우 생각 깊이 오늘 수
const mdKo = md => (md === 'off' ? '⚙ 끔' : md === 'shadow' ? '그림자만' : '✓ 자동');

// 장치: kit 줄이 있으면 그 상태 그대로, 없으면 여기서 계산 → [상태, 숫자]
const DEV = {
  upgate: { label: '🚧 시완 문턱', f: (c, x) => {
    if (c.upGate === false) return ['⚙ 끔', ''];
    const rt = roundTripPct(c), u = ['upbit', 'binance', 'breakout'].map(k => upGateStats(undefined, rt, k));
    const p = u.reduce((a, s) => a + s.pass.n, 0), b = u.reduce((a, s) => a + s.block.n, 0);
    return ['✓ 켬', `채점 통과 ${p} · 막음 ${b}`];
  } },
  wide: { label: '📡 넓힌 감시', kit: 'wide' },
  fast: { label: '⚡ 빠른 돌파', kit: 'fast' },
  surge: { label: '🎯 놓친 급등', kit: 'surge' },
  taroPromote: { label: '📈 민재 코드 승격', kit: 'taroPromote' },
  study: { label: '📚 매매법 공부', f: c => [suOn(c) ? '✓ 켬' : '⚙ 끔', studyLine()] }, // 📚 v208 1년 시험으로 자리 성적 · 증명된 것만 직원 수첩·살 때
  taroLearn: { label: '🔧 민재 코드 학습', kit: 'taroLearn' },
  numdebate: { label: '🗣 숫자 토론', kit: 'numdebate' }, // 강혁·동헌 숫자 근거 · 코드 검산 ✅ 비율
  desk: { label: '🎯 전담 코인 데스크', f: c => { const md = deskModeOf(c), ds = dsLoad(), v = dkLoad(), live = ds.coins.filter(m => coinProof(v.rows, m, null, ds.since?.[m] || 0).live).length; /* 🔧 v226.16 데스크 화면·수빈 보고와 같은 셈 (들어온 뒤 줄) */ return [md === 'off' ? '⚙ 끔' : md === 'shadow' ? '그림자만' : '✓ 켬', `코인 ${ds.coins.length} · 🟢 실전 ${live} · 그림자 ${v.rows.filter(r => Number.isFinite(r.net)).length}줄`]; } }, // 🎯 v212
  numcheck: { label: '🧮 숫자 재검사', kit: 'numcheck' }, // 점수판 기록으로 어느 숫자·직원 점수가 결과를 갈랐나 (읽기만)
  insp: { label: '🔍 감사관 다인', kit: 'insp' },
  yjLearn: { label: '🎯 유진 손절 공부 · 🧭 혼자 복기', f: c => ylJobRow(c) }, // 🎯 v228.111
  deskSwap: { label: '🎯 유진 1시간 교체', f: c => [mdKo(swapModeOf(c)), swapText(c, swLoad()).replace(/^🎯 유진 1시간 교체: /, '')] }, // 🎯 v226.19
  sqzHist: { label: '🗜 유진 히스토그램 매매', f: c => [{ auto: '자동', off: '⚙ 끔', on: '바로 실전' }[sqhModeOf(c)], sqhText(c, sqhLoad()).replace(/^🎯 유진 · 🗜 히스토그램: /, '')] }, // 🗜 v226.29
  inspRule: { label: '📏 다인 규칙 하나씩', f: c => { const L = ruleLines(c); return [mdKo(ydMode(c, 'inspRule')), L.map(x => `${x.ko} ${x.n}건 ${x.mean == null ? '—' : `${x.mean > 0 ? '+' : ''}${x.mean}%`}${x.off ? ' 꺼짐' : x.would ? ' 끌 후보' : ''}`).join(' · ')]; } }, // 📏 v226.19 규칙마다 막은 후보 '샀다면'
  inspGray: { label: '🌫 다인 회색 ×0.5', f: c => { const g = grayState(), k = g.chk || {}; return [mdKo(ydMode(c, 'inspGray')), `${g.on ? '켜짐 · ' : k.ok ? '증명됨 · ' : ''}${k.n ?? 0}/${GRAY.minN}건 · ${k.B ?? 0}/${GRAY.minDays}일 · 평균 ${k.mean ?? '—'}%p · t ${k.t ?? '—'}/${k.crit ?? '—'}`]; } }, // 🌫 v226.19 // 다인: 코드 검사원 4명 판정 · 거부권 증명 · 증명되면 승우 결재 전에 감사
  rescue: { label: '🔍 구조 매수', kit: 'rescue' }, // 도현: 문턱 아래 후보 '살 만함' 판정 · 증명되면 삼
  short: { label: '🩳 그림자 숏', kit: 'short' }, // 동헌: 빌려 팔았다면 (기록만 · 숏 안 침)
  meetgate: { label: '🚪 회의 문턱', kit: 'meetgate' },
  vpflow: { label: '📊 매물대·MFI·OBV (기록만)', f: c => newNumsDev('vp', c) }, // 회의 때 받은 5분봉으로 계산 (요청 0)
  fut5: { label: '📊 선물 5분 (기록만)', f: c => newNumsDev('fut', c) }, // 미결제약정 5·30분 · 시장가 매수÷매도 · 롱숏
  mcap: { label: '📊 시총·유통량 (기록만)', f: c => newNumsDev('cap', c) }, // CoinGecko 6시간마다
  news: { label: '📰 뉴스 신호', kit: 'news' },
  big: { label: '🐘 큰 코인 4시간', kit: 'big' }, // 시완: 큰 코인 4시간 길 (그림자 → 증명되면 회의)
  theme: { label: '🧩 테마 동반 상승', kit: 'theme' }, // 영민: 테마 동반 상승 (그림자 → 증명되면 회의)
  hunt: { label: '🔥 급등 사냥', f: c => { const md = huntModeOf(c); return [md === 'off' ? '⚙ 끔' : md === 'shadow' ? '그림자만' : '✓ 켬', huntBoardText(c, huLoad(), J.trades()).replace(/^🔥 급등 사냥(\(하준\))?: /, '')]; } }, // 🔥 v219
  huntDip: { label: '🔥↘ 첫 눌림 반등', f: c => { const md = huntDipModeOf(c); return [md === 'off' ? '⚙ 끔' : md === 'shadow' ? '그림자만' : '✓ 켬 (증명되면 실전)', huntDipText(c, huLoad()).replace(/^🔥↘ 첫 눌림: /, '')]; } }, // 🔥↘ v228.128
  huntBase: { label: '🔥 급등 전 기준', f: c => { const md = huntBaseModeOf(c); return [md === 'off' ? '⚙ 끔' : md === 'shadow' ? '그림자만' : '✓ 켬 (증명되면)', huntBaseText(c, huLoad())]; } }, // 🔧 v226.16 하준 급등 전 1분봉 기준
  huntTaro: { label: '📈 급등 코드 민재', f: c => { const md = huntTaroModeOf(c); return [md === 'off' ? '⚙ 끔' : md === 'shadow' ? '그림자만' : '✓ 켬', huntTaroText(c, huLoad()).replace(/^📈 민재 차트 (관문: )?/, '')]; } }, // 📈 v225.2 🔥 급등은 코드 민재 (그림자 → 증명 → 관문)
  upticks: { label: '🧾 업비트 체결 쏠림', kit: 'upticks' }, // 하준: 업비트 선행 체결 (기록·그림자)
  need: { label: '🌡 시장 분위기 → 기준 점수', f: () => {
    const lr = S.load('lastResult', null), rg = lr?.regime;
    if (!rg) return ['대기', '아직 회의 전'];
    if (lr.pre) return ['분위기 판정 전', '코드 점수만 (AI 회의 안 엶)']; // 📏 코드 점검만 한 회의: 가짜 분위기·기준을 안 보임
    const base = Number.isFinite(lr.needBase) ? lr.needBase : scoreNeed(rg), need = Number.isFinite(lr.need) ? lr.need : base;
    return [REG_KO[rg] || '중립', `토론 기준 점수 +${need}${need > base ? ` (기본 ${base} + 🛑 ${+(need - base).toFixed(2)})` : ''}`];
  } },
  barcheck: { label: '📏 기준 점수 검사', kit: 'barcheck' }, // 분위기별 기준 점수가 돈이 됐나 (읽기만)
  passbrake: { label: '🛑 통과 구간 브레이크', kit: 'passbrake' }, // 통과 후보가 여러 날 손해면 기준 +0.5 (올리기만)
  grayzone: { label: '🌫 회색 구간', kit: 'grayzone' }, // v171: 기준 바로 아래 0.3점 '샀다면' (증명되면 회의 · ×0.5)
  burst: { label: '🔁 같은 몰림 한 번만', kit: 'burst' }, // v171: 같은 5분 몰림 + 점수는 한 명만 합계에
  talk: { label: '🗣 복기 대화', kit: 'talk' }, // v171: 손실·놓친 급등 복기 → 숫자 교훈 (증명된 것만 도현·승우)
  scenegate: { label: '🧭 장면 순위 증명', kit: 'scenegate' }, // v171: 장면 예측이 순위를 맞힐 때만 서진 근거·점수판 무게
  simlow: { label: '🎲 손절 위험 낮은 후보 우대', kit: 'simlow' }, // 🎲 v172 시완: 기준 바로 아래 · 흔들림 낮음 (그림자 → 증명되면 회의에)
  scene2: { label: '🎲 새 장면 찾기', kit: 'scene2' }, // 🎲 v172 시완: 순위 증명되면 점수판 장면 점수
  simpick: { label: '🎲 시완 추천 후보', kit: 'simpick' }, // 🎲 v172 시완: 증명되면 회의 후보 끝 자리에
  makerbuy: { label: '💱 매수호가 대기', kit: 'makerbuy' }, // v173: 매수호가에 걸었다면 (증명되면 보통 회의 매수만)
  hourgate: { label: '🕒 시간대 쉼', kit: 'hourgate' }, // v173: 증명된 나쁜 3시간 칸엔 새 매수만 쉼
  kimp: { label: '🌏 김프 신호', kit: 'kimp' }, // 🌏 v175 재윤: 급등 벌점 · 바이낸스 먼저 가점 (그림자 → 증명되면)
  macro: { label: '📅 큰 경제 일정 쉬기', kit: 'macro' }, // 📅 v175: FOMC·CPI 전후 새 매수 쉼
  feelearn: { label: '💸 비용 문턱 학습', kit: 'feelearn' }, // 💸 v175 성안: 거래 규모별 (올리기만)
  widescan: { label: '🔭 전체 코인 1단계 훑기', kit: 'widescan' }, // 🔭 v175 시완: 전체 시세 → 상위 30개
  evgate: { label: '🎯 기대 수익 관문', kit: 'evgate' }, // 🎯 v179 도현: 점수 → 비용 뺀 기대 수익 (증명되면 기준 아래도 회의 · 기대 − 는 보류)
  combo: { label: '✖ 잘 맞는 조합 ×1.5', kit: 'combo' }, // ✖ v175 승우: 엄격한 증명 뒤 (하루 3번 · 한도 안)
  wait: { label: '⏳ 대기 작전', kit: 'wait' },
  chase: { label: '🪝 추격 대기', kit: 'chase' },
  drift: { label: '⏱ 오른 코인 기다리기', kit: 'drift' },
  beplus: { label: '🛟 BE+ 본전선', kit: 'beplus' },
  sellmeet: { label: '📡 매도 회의', f: c => {
    if (c.sellMeet === false) return ['⚙ 끔', ''];
    const s = J.sellMeetStats();
    return ['✓ 켬', s.n ? `${s.n}번 · 잘한 결정 ${s.all.good ?? '—'}%` : '아직 없음'];
  } },
  check20: { label: '⏲ 20분 점검', f: (c, x) => {
    const e = J.exitStats(x.md).find(r => r.why === 'scalptime');
    return [c.style === 'swing' ? '쉼 (스캘핑 아님)' : '✓ 켬', e ? `정리 ${e.n}건 평균 ${e.avg > 0 ? '+' : ''}${e.avg}%` : '정리 0건'];
  } },
  autopsy: { label: '🔬 부검 규칙', kit: 'autopsy' },
  protect: { label: '🛡 보호 장치', kit: 'protect' },
  spr: { label: '📏 호가÷손절', kit: 'spr' },
  review: { label: '📚 수칙 결재', f: c => {
    const n = allRules().filter(r => r.status === 'active').length;
    return [c.review === false ? '⚙ 끔' : '✓ 켬', `적용 수칙 ${n}개`];
  } },
  acemodel: { label: '🤖 최종 결정 모델', kit: 'acemodel' },
  acetier: { label: '🧠 생각 깊이 (점수별)', kit: 'acetier' }, // 🧠 v226.34 점수대 성적 (부른 수 · 매수율 · 승률 · 평균 손익 · 1번 비용)
  chief: { label: '🧑‍💼 실장 보고', kit: 'chief' },
};
// 🔧 코드 자동 조정 (tune.js): 직원마다 바뀐 기준 수
const tuneDev = who => ({ label: '🔧 코드 자동 조정', f: c => {
  const g = knobTable().find(t => t.who === who), ch = g ? g.rows.filter(r => r.v !== r.def).length : 0;
  return [c.autoTune === false ? '⚙ 끔' : c.codeCrew === false ? '⚙ 끔 (코드 직원 꺼짐)' : '✓ 켬', g ? `기준 ${g.rows.length}개 중 바뀐 것 ${ch}개` : '']; // 엔진(tuneMaybe)은 코드 직원·자동 조정 둘 다 켜야 돔
} });

// 직원마다 직무 한 줄 + 맡은 장치 (화면 순서 = 사무실 직원 카드 순서)
export const JOBS = {
  SIM: { job: '회의 전 신호 거르기 · 시뮬 · 급등 진단 · 숫자 재검사 · 🎲 손절 위험 낮은 후보 · 새 장면 찾기 · 추천 후보', devices: ['upgate', 'wide', 'fast', 'surge', 'meetgate', 'numcheck', 'simlow', 'scene2', 'simpick', 'widescan', 'big'] },
  NOVA: { job: '뉴스·공지 찾기 · 뉴스 신호 채점', devices: ['news'] },
  TARO: { job: '차트 분석 · 코드 점수 (AI보다 잘 고르면 승격) · 매물대·MFI·OBV 기록 · 🔥 급등은 코드 민재(그림자→증명)', devices: ['taroPromote', 'taroLearn', 'tune:TARO_CODE', 'huntTaro', 'vpflow', 'study'] },
  DIANA: { job: '호가·거래대금·김프 (코드 계산) · 🔁 같은 몰림 한 번만 · 🌏 김프 신호', devices: ['tune:DIANA', 'burst', 'kimp'] },
  VIBE: { job: '시장 분위기 → 매수 기준 점수 · 📏 기준 점수 검사 · 🛑 통과 구간 브레이크 · 🌫 회색 구간 · 시총·유통량 기록 · 테마 동반 상승', devices: ['need', 'barcheck', 'passbrake', 'grayzone', 'mcap', 'theme'] },
  LEVI: { job: '펀딩비·미결제약정 (코드 계산) · 5분 선물 숫자 기록', devices: ['tune:LEVI', 'fut5'] },
  TAPE: { job: '🔥 급등 찾기(1분마다) + 체결·호가 확인 · 🎯 실시간 급변·체결 강도 즉시 회의 → 하준이 늘 ×0.5 · 체결·호가창 읽기 · 업비트 체결 쏠림 · 🔁 같은 몰림 한 번만', devices: ['hunt', 'huntDip', 'huntBase', 'tune:TAPE', 'upticks', 'burst'] },
  BULL: { job: '살 이유 정리 (강세 토론 · 숫자 근거, 코드가 검산)', devices: ['numdebate'] },
  BEAR: { job: '사면 안 될 이유 (숫자 근거, 코드가 검산) · 손실 부검 · 보호 · 🩳 그림자 숏 (기록만)', devices: ['numdebate', 'autopsy', 'protect', 'short'] },
  ZEN: { job: '🧑‍⚖️ 판정 단계 빼기(v191 · 기본)면 매수 심사에선 쉼 (끄면 토론 판정) · 🔍 구조 매수 판정 · 🎯 기대 수익 관문 (누가 회의에 오를지)', devices: ['rescue', 'evgate'] },
  BLITZ: { job: '손절·목표·진입 계획 · 매수 주문 · ⏱ 타이밍 그림자 (승우 매수 뒤 · 기록만) · 대기 작전 · 💱 매수호가 대기 · 💸 비용 문턱 학습', devices: ['wait', 'chase', 'drift', 'beplus', 'tune:BLITZ', 'makerbuy', 'feelearn'] },
  DESK: { job: `전담 코인 ${DK.n}개만 쉬지 않고 봄 · 자리·체결·호가·추세·눌림·BTC 신호가 겹치면 그림자 먼저 → 증명된 코인만 공통 코드 매수 길로 (AI 0원)`, devices: ['desk', 'deskSwap', 'sqzHist', 'yjLearn'] }, // 🎯 v212 코드 직원
  BGRD: { job: '📝 스캘핑 계획 (들어갈 가격·손절 가격) + 🛡 주문 전 검사 (코드 · AI 0원): 급락·단기 힘 · 호가 차이 · 매수 잔량 · 매도벽 · 큰 악재 · 차트 방향 · 흔들림 · 쉬는 시간 · 미끄러짐 → 통과하면 승우가 확정 · 매도 회의: 정체·꺾임·강제 청산 판단', devices: [] }, // v228.279 블리츠가드
  AGGR: { job: '크게 갈 이유 (리스크팀)', devices: ['spr', 'tune:RISK'] },
  NEUT: { job: '기회와 위험 저울질 (리스크팀) · 🧭 장면 근거는 순위 증명 뒤에만', devices: ['spr', 'scenegate', 'tune:RISK'] },
  CONS: { job: '실패할 경로 찾기 (리스크팀) · 🕒 나쁜 시간대 쉼 · 📅 큰 경제 일정 쉬기', devices: ['spr', 'tune:RISK', 'hourgate', 'macro'] },
  WATCH: { job: '모든 보유 코인 감시 · 매도 · 매도 회의 · 20분 점검 · 👀 매도 공부 (판 탓)', devices: ['sellmeet', 'check20', 'yjLearn'] },
  INSP: { job: '감사 · 📝 계획 (코드 · 토론 손절·목표 반영): 코드 계산표 + 강혁·동헌 가격 제안 → 손절은 좁히기만 · 목표는 낮추기만 (바닥 아래로는 안 감 · AI 0원 · ⚙ 다인 AI 계획 켜면 예전 AI 계획) → 🛡 리스크 팀 Haiku 검토 → 승우 · 감사관 · 🔍 검사원 4명 (🚀💰🏔🎭) · 증명되면 토론 전에 거름 (🎲 4개 중 1개는 회의 끝까지 기록만) · 🧑‍⚖️ 판정 단계 빼기면 토론 뒤 증명 없이 거름 (사기가 아니면 멈춤)', devices: ['insp', 'inspRule', 'inspGray', 'wait', 'chase', 'drift', 'beplus', 'tune:BLITZ', 'makerbuy', 'feelearn'] }, // 🔍 코드 직원 (AI 0원) · 검사원 다음 승우
  ACE: { job: '최종 결정 (📝 다인 계획 + 🛡 리스크 팀 세 의견을 보고 · 하루 한도(기본 80 · ⚙) · 넘으면 다인 확실만) · 수칙 결재 · ✖ 잘 맞는 조합 ×1.5', devices: ['review', 'acemodel', 'acetier', 'combo'] }, // 🧠 v226.34 acetier
  CHIEF: { job: '하루 한 번 숫자로 일일 보고 · 🗣 복기 대화 진행', devices: ['chief', 'talk'] },
};
// 🔍 v228.103 ⚙ 다인 감사 끔(기본)이면 다인은 계획만: 직무 글에서 검사원·감사를 뺌 (⚙에서 다시 켜면 예전 글)
export const INSP_OFF_JOB = '📝 계획만 (감사 꺼짐 · 코드 · 토론 손절·목표 반영): 코드 계산표 + 강혁·동헌 가격 제안 → 손절은 좁히기만 · 목표는 낮추기만 (바닥 아래로는 안 감 · AI 0원 · ⚙ 다인 AI 계획 켜면 예전 AI 계획) → 🛡 리스크 팀 Haiku 검토 → 승우 · 🔍 검사원 4명은 쉼 (⚙ 다인 감사 · 겹치는 💪·🎯·🪝·🛡 장치가 대신)';
export const jobOf = (k, cfg) => (k === 'INSP' && cfg?.inspectPanel === 'off' ? INSP_OFF_JOB : JOBS[k]?.job);
export const JOB_KEYS = Object.keys(JOBS);
export const devOf = id => id.startsWith('tune:') ? tuneDev(id.slice(5)) : DEV[id];

// 🗣 v170 쉬운 말 상태 (word): '⚙ 끔'(대표님이 끔) · '자동으로 쉼 (이유)'(성적·조건으로 앱이 쉬게 함) · '데이터 못 받음 (언제부터)'
//  state 는 📸 한 장 요약과 똑같이 그대로 두고, 📋 직무표·실장 보고만 word 를 씀
export const DEV_SRC = { news: ['feeds'], upticks: ['upbit:ticks'], fut5: ['bnf'], mcap: ['cg'], theme: ['cg'], wide: ['upbit:tickerW', 'binance'] };
const hmOf = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
export function devWord(id, state, now = Date.now()) {
  const st = String(state ?? '—');
  if (/^⚙/.test(st)) return st === '⚙ 끔' ? '⚙ 끔 (설정)' : st; // 대표님이 끈 것은 데이터 상태와 상관없이 그대로
  const bad = (DEV_SRC[id] || []).map(linkOf).filter(x => x.until > now || (x.fail > x.ok && x.n >= 2)).sort((a, b) => (a.since || a.fail) - (b.since || b.fail))[0];
  if (bad) return `데이터 못 받음 (${hmOf(bad.since || bad.fail)}부터)`;
  if (/⛔/.test(st)) { const why = st.replace(/⛔\s*/, '').replace(/^쉼\s*/, '').trim(); return `자동으로 쉼 (${why || '최근 성적이 나빠 잠시'})`; }
  if (st === '꺼짐') return '자동으로 쉼 (기록이 아직 켤 만큼 아님)';
  return st;
}

// 기록 한 줄의 시각 (ms 숫자 · ISO 글자 모두)
const msOf = x => { const v = x?.at ?? x?.t1 ?? x?.t; return typeof v === 'number' ? v : Date.parse(v); };
export const kstDay = ms => Number.isFinite(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '';
const arr = v => Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [];
const todayOf = (list, day) => arr(list).filter(x => kstDay(msOf(x)) === day);
const pct = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';

// 오늘 한 일: 직원마다 오늘 기록에서 짧은 줄 몇 개
function todayLines(k, day, x) {
  const L = [], add = (n, t) => { if (n > 0) L.push(t); };
  const ms = arr(S.load('meetings', [])), meets = todayOf(ms, day).filter(m => (m.lines || []).some(l => l?.who === k)).length;
  const cut = ms.length >= (S.RETENTION.meetings?.max || 30) && kstDay(msOf(ms[0])) === day; // 회의 기록은 최근 30번만: 가장 오래된 것도 오늘이면 앞 회의가 지워졌을 수 있음 → 'N번+'
  const outs = reason => todayOf(S.load('outcomes', []), day).filter(o => o.reason === reason).length;
  if (k === 'SIM') {
    const ug = todayOf(upGateLog(), day);
    add(ug.length, `🚧 신호 ${ug.length}건 거름 (통과 ${ug.filter(e => e.ok).length} · 막음 ${ug.filter(e => !e.ok).length})`);
    const f = todayOf(fastLog(), day).length; add(f, `⚡ 빠른 돌파 신호 ${f}건 기록`);
    const sg = todayOf(surgeLog(), day).length; add(sg, `🎯 급등 ${sg}건 기록`);
    const g = outs('gate'); add(g, `🚪 문턱으로 회의 ${g}번 안 엶`);
    const runs = new Set([...todayOf(J.simcal(), day), ...todayOf(J.preds(), day).filter(q => q.src === 'SIM')].map(r => String(r.at))).size;
    add(runs, `🎲 시뮬 ${runs}번 돌림`);
  }
  if (k === 'NOVA') { const n = todayOf(S.load('newsLog', []), day); add(n.length, `📰 기사 ${n.length}건 기록 (호재 ${n.filter(e => e.s === '호재').length})`); const c = todayOf(S.load('newsLogCn', []), day); add(c.length, `⚡ 코인니스 속보 ${c.length}건 기록`); }
  if (k === 'VIBE') { const t = todayOf(S.load('themeLog', []), day).length; add(t, `🧩 테마 동반 상승 ${t}건 기록`); }
  if (k === 'TAPE') { const u = todayOf(upGateLog(), day).filter(e => e.ub).length; add(u, `🧾 업비트 체결 쏠림 ${u}건 적음`); const h = huLoad().days?.[day] || {}; add(h.found || 0, `🔥 급등 ${h.found || 0}개 찾음`); add((h.ok || 0) + (h.rej || 0) + (h.buy || 0), `🔥 급등 확인 ${h.ok || 0} · 안 삼 ${h.rej || 0} · 산 것 ${h.buy || 0}`); }
  if (['TARO', 'DIANA', 'LEVI', 'TAPE', 'VIBE'].includes(k)) { const p = todayOf(J.preds(), day).filter(q => q.src === k).length; add(p, `예측 ${p}건 남김`); }
  const tk = { TARO: 'TARO_CODE', AGGR: 'RISK', NEUT: 'RISK', CONS: 'RISK' }[k] || k;
  const tl = todayOf(tuneState().log, day).filter(l => l.who === tk).length; add(tl, `🔧 기준 ${tl}번 바꿈`);
  if (k === 'BLITZ' || k === 'INSP') { // 📝 v229 성안 몫은 다인 카드에도
    const w = todayOf(waitLog(), day).length; add(w, `⏳ 대기 작전 ${w}건`);
    const ch = todayOf(chaseLog(), day).length; add(ch, `🪝 추격 대기 ${ch}건`);
    const dr = todayOf(driftLog(), day).length; add(dr, `⏱ 오른 코인 기다림 ${dr}건`);
    const t = todayOf(J.trades(), day).filter(q => q.mode === x.md).length; add(t, `매매 ${t}건 마감`);
  }
  if (k === 'WATCH') {
    const sm = todayOf(J.sellMeets(), day).length; add(sm, `📡 매도 회의 ${sm}번`);
    const c = todayOf(J.trades(), day).filter(q => q.why === 'scalptime').length; add(c, `⏲ 20분 점검 정리 ${c}건`);
  }
  if (k === 'BEAR') {
    const a = todayOf(autLog(), day).length; add(a, `🔬 부검 ${a}건`);
    const pg = todayOf(ghosts(PROT_GHOST), day).length; add(pg, `🛡 막은 순간 ${pg}번 기록`);
  }
  if (['AGGR', 'NEUT', 'CONS'].includes(k)) { const s = outs('spr'); add(s, `📏 호가 커서 안 삼 ${s}번`); }
  if (k === 'ACE') {
    const rv = todayOf(reviewState().log, day), real = rv.filter(r => !r.skipped).length; add(real, `📚 복기 ${real}번`); // 건너뛴 복기는 한 줄로 합쳐 저장돼 횟수를 모름 → 안 셈
    const b = outs('buy') + outs('probe'); add(b, `매수 결정 ${b}번`);
    try { const t = ftState().days?.[day] || {}, n = k => (Array.isArray(t[k]) ? +t[k][0] || 0 : 0), all = ['c', 'l', 'm', 'h', 'x'].reduce((a, k) => a + n(k), 0); add(all, `🧠 생각 깊이 얕게 ${n('l') + n('c')} · 보통 ${n('m') + n('x')} · 깊게 ${n('h')}`); } catch { /* 화면만 */ } // 🧠 v226.34
  }
  if (k === 'INSP') {
    const ip = todayOf(J.preds(), day).filter(q => q.src === 'TEAM' && q.ip); add(ip.length, `🔍 ${ip.length}건 감사 (안 사기 ${ip.filter(q => q.ip.v === 'N').length} · 🪝 대기 ${ip.filter(q => q.ip.v === 'W').length})`);
    const pre = ip.filter(q => q.ip.x === 1 || q.ip.au === 1).length; add(pre, `승우 결재 전에 거름 ${pre}건 (🎲 표본 감사 ${ip.filter(q => q.ip.au === 1).length})`);
    const o = outs('insp'); add(o, `🔍 감사로 안 삼 ${o}번 (거부 · 🪝 대기 가격 안 옴)`); // 'insp' 결과 = 거부 + 다인 🪝 대기가 5분 안에 안 와서 접은 것
  }
  if (k === 'ZEN') { const rs = todayOf(J.preds(), day).filter(q => q.src === 'TEAM' && q.rs); add(rs.length, `🔍 구조 판정 ${rs.length}건 (살 만함 ${rs.filter(q => q.rs.v === 1).length})`); }
  if (k === 'BEAR') { const sx = todayOf(J.preds(), day).filter(q => q.src === 'TEAM' && q.sx && Number.isFinite(q.sx.r)); add(sx.length, `🩳 그림자 숏 ${sx.length}건 채점 (기록만)`); }
  if (k === 'DESK') { const d = dsLoad().days?.[day] || {}; add(d.sig || 0, `🎯 신호 ${d.sig} · 그림자 ${d.sh || 0} · 실전 매수 ${d.buy || 0}`); }
  if (k === 'CHIEF') { const r = lastChief(); L.push(r?.date === day ? '🧑‍💼 오늘 보고 올림' : '🧑‍💼 오늘 보고 아직'); }
  add(meets, cut ? `회의 ${meets}번+ 참석 (최근 ${ms.length}번만 기록)` : `회의 ${meets}번 참석`);
  return L.length ? L : ['오늘 기록 없음'];
}

// 성적 한 줄
function gradeOf(k, x) {
  const lv = x.lv[k], ag = x.ag[k];
  if (k === 'SIM') {
    const g = (t, u) => u.pass.n + u.block.n ? `${t} 통과 ${pct(u.pass.avg)}(${u.pass.n}) vs 막음 ${pct(u.block.avg)}(${u.block.n})` : '';
    const us = [upGateStats(undefined, x.rt, 'breakout'), upGateStats(undefined, x.rt, 'upbit')], n = us.reduce((a, u) => a + u.pass.n + u.block.n, 0);
    if (!n) return '문턱 채점 전 (표본 부족)';
    return `문턱 30분 뒤 · ${[g('박스', us[0]), g('업비트', us[1])].filter(Boolean).join(' · ')}${n < 8 ? ' · 표본 부족' : ''}`;
  }
  if (k === 'BLITZ' || k === 'ACE') { const s = J.stats(x.md); const base = s.n ? `거래 ${s.n} · 승률 ${s.winRate ?? '—'}% · PF ${s.pf === Infinity ? '∞' : s.pf ?? '—'}` : '거래 0건 (표본 부족)'; return k === 'ACE' && lv?.n ? `${base} · 적중 ${lv.hit ?? '—'}% (${lv.n}건)` : base; }
  if (k === 'WATCH') { const s = J.sellMeetStats(); return s.scored ? `매도 회의 잘한 결정 ${s.all.good ?? '—'}% (${s.scored}건 채점)` : '매도 회의 채점 전 (표본 부족)'; }
  if (k === 'BEAR') { const st = x.aut; return `부검 규칙 적용 ${(st.active || []).length}개`; }
  if (k === 'DESK') { const t = J.trades().filter(q => q.via === 'desk' && q.mode === x.md && !q.gone); return t.length ? `실전 ${t.length}번 · 승률 ${Math.round(t.filter(q => q.pnl > 0).length / t.length * 100)}% · 합계 ${(t.reduce((a, q) => a + (q.pct || 0), 0)).toFixed(2)}%` : '실전 0번 (그림자 증명 중)'; }
  if (k === 'CHIEF') { const n = arr(S.load('chiefLog', [])).length; return n ? `보고 ${n}일치 보관` : '아직 보고 없음'; }
  if (k === 'INSP') { const r = x.kitMap?.insp; return r ? `${r[1]}${r[2] ? ` · ${r[2]}` : ''}` : '채점 기록 없음'; } // 🔍 성적 = 거부권 증명 상태 (📸 줄과 같음)
  if (lv && lv.n) return `${lv.title} · 적중 ${lv.hit ?? '—'}% (${lv.n}건)${lv.n < 8 ? ' · 표본 부족' : ''}`;
  if (ag && ag.muteN) return `적중 ${ag.muteHit ?? '—'}% (${ag.muteN}건)`;
  return '채점 기록 없음';
}

// 직원마다 한 줄씩: { key, name, job, devices:[{id, label, state, num}], today:[...], grade }
//  ctx: { wideNow, fableBad, today } (kit.js 와 같음) · 직원·장치마다 try → 실패하면 '—'
export function jobRows(cfg, ctx = {}, now = Date.now()) {
  const day = ctx.today || kstDay(now), c = cfg || {};
  let kit = [];
  try { kit = kitRows(c, { ...ctx, today: day }); } catch { kit = []; }
  const kitMap = Object.fromEntries(kit.map(r => [r[3], r]));
  const x = { md: c.mode === 'live' ? 'live' : c.mode === 'hand' ? 'hand' : 'dry', lv: {}, ag: {}, aut: { active: [] }, rt: 0, kitMap };
  try { x.lv = J.levels(); } catch { /* 빈 값 */ }
  try { x.ag = J.agentStats(); } catch { /* 빈 값 */ }
  try { x.aut = S.load('autRules', { active: [] }) || { active: [] }; } catch { /* 빈 값 */ }
  try { x.rt = roundTripPct(c); } catch { /* 0 */ }
  return JOB_KEYS.map(k => {
    const j = JOBS[k];
    const row = { key: k, name: nameOf(k), job: jobOf(k, c) || j.job, devices: [], today: ['—'], grade: '—' };
    try {
      row.devices = j.devices.map(id => {
        const d = devOf(id);
        try {
          if (!d) return { id, label: id, state: '—', num: '' };
          const r = d.kit ? kitMap[d.kit] : null;
          const [state, num] = d.kit ? (r ? [r[1], r[2]] : ['—', '']) : d.f(c, x);
          const st = String(state ?? '—') || '—';
          return { id, label: d.label, state: st, word: devWord(id, st, now), num: String(num ?? '') };
        } catch { return { id, label: d?.label || id, state: '—', num: '' }; }
      });
    } catch { row.devices = []; }
    try { row.today = todayLines(k, day, x); } catch { row.today = ['—']; }
    try { row.grade = gradeOf(k, x) || '—'; } catch { row.grade = '—'; }
    return row;
  });
}
