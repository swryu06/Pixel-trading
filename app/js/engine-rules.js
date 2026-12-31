// 사무실 운영 규칙 숫자 · 작은 계산 (engine.js 와 메서드 묶음이 함께 씀)
import { nameOf } from './names.js';
import { bithumbFor } from './bithumb.js';
import { AI } from './ai.js';
import { isCreditErr } from './llm.js';
import { snapshot, coinPick, isStable } from './market.js';
import { simReport, scalpReport } from './simtalk.js';
import { runReview, activeRules } from './review.js';
import { runResearch, reflect, reflectReq, scoreNeed, recheckWait, runSellMeeting, waitBase, pct100, riskKo, EXTRA } from './agents.js';
import { SELL, CHOICES, DECISION_LABEL, kindOf, softSignal, normalize, ACT_SELLS, sellTooEarly, weakSoft } from './sellmeet.js';
import { bookImbalance } from './ta.js';
import { phase, toHM, addExtra, endExtra } from './schedule.js';
import { entryBlock, sizePlan, checkExit, roundTripPct, protectBlock, coinProtect } from './risk.js';
import { Broker } from './broker.js';
import { SCALP, isScalp, breakoutNow, HOT_MULT } from './sim.js';
import { normCandles } from './ta.js';
import { readTape, fakeBreakout } from './tape.js';
import { UPBIT, UpbitLead, upGet, parseNotices, KIND_WORD, marketEvents } from './upbit.js';
import * as J from './journal.js';
import * as S from './store.js';
import { CircuitBreaker, openQuestion, waitsOnHuman } from '../vendor/upstream.mjs';
import { registerSecrets } from './redact.js';
import { gateState, applyGate } from './meetgate.js';
import { needConfirm, confirmStep, logConfirm, confirmOff, confirmDue, scoreConfirm, saveConfirmScore, CONFIRM, beTune, beSims, beSimFor, saveBeSim, BE, kstTo } from './entry.js';
import { upGateCheck, logUpGate, dueUpGate, scoreUpGateOne, reasonTag } from './upgate.js';
import { scalpFeatures } from './ta.js';
import { duelOf, logDuel, duelDue, scoreDuel, saveDuel } from './duel.js';
export const MIN_HOLD_MIN = 30; // 이보다 짧게 들고 가야 하면 회의 안 함 (기본 '반납 60분 전 신규 금지 · 30분 전 정리'와 같은 선)
export const PROBE_MULT = 0.25; // 맛보기 매수 크기 (평소 대비)
// ➕ 가진 코인 추가 매수: 회의가 다시 BUY 면 더 삼. 물타기(손실 중 추가)는 안 함. 한 코인 합계는 maxPositionPct 안
export const ADD = { maxDipPct: 0.2, half: 0.5 };
// ⏱ 타이밍 맛보기: 점수가 압도적인데 보류 이유가 타이밍(바로 위 저항·꼭대기 추격)뿐이면 기다리지 말고 맛보기 크기로 지금 일부
export const TIMING = new Set(['resistance', 'chasing_top']);
// 성안이 대기 작전에 적은 손절·목표를 실제 체결가 기준 비율로 옮김 (말이 안 되면 null → 시뮬 손절·목표)
export const REFLECT_POLL_MS = 3 * 60e3;
// 🪃 눌림 반등 확인: 기다리던 가격에 닿으면 표시 → 바닥(가장 낮은 가격)에서 max(0.15%, ATR×0.3) 오르면 삼.
//  닿은 뒤 10분 안에 반등이 없거나, 진입가 아래로 ATR×1.5 넘게 밀리면(떨어지는 칼) 접음. 진입가보다 0.3% 넘게 올라가 버리면 추격 안 함
export const BOUNCE = { minPct: 0.15, atrX: 0.3, maxMin: 10, maxAbovePct: 0.3 };
export const bounceNeed = w => +Math.max(BOUNCE.minPct, BOUNCE.atrX * (w.atrPct || 0.4)).toFixed(2);
export function bounceStep(w, p, now = Date.now()) {
  if (!w.touch) {
    if (p > w.entry) return 'wait';
    if (p < w.entry * (1 - 1.5 * (w.atrPct || 0.4) / 100)) return 'knife';
    w.touch = { at: now, low: p };
    return 'touch';
  }
  w.touch.low = Math.min(w.touch.low, p);
  if (w.touch.low < w.entry * (1 - 1.5 * (w.atrPct || 0.4) / 100)) return 'knife';
  if (p >= w.touch.low * (1 + bounceNeed(w) / 100)) return p > w.entry * (1 + BOUNCE.maxAbovePct / 100) ? 'late' : 'buy';
  if (now - w.touch.at > BOUNCE.maxMin * 60e3) return 'timeout';
  return 'wait';
}
// 💤 조용한 시장 (코드 판단, AI 0원): 최근 1시간 BTC가 0.5% 안에서만 움직였고 지난 회의에 기준 넘는 후보가 없었음
//  → 정기 회의 간격 2배, 헌재·영민 분석 재사용 60분. 급등 감지(앞당긴 회의)·지금 분석 버튼은 그대로
// 💳 충전금 부족이면 회의를 쉬고, 30분마다 한 번만 다시 시도 (충전되면 바로 정상). '지금 분석'은 언제든 바로 시도
export const CREDIT = { retryMin: 30 };
export const CALM = { btcRangePct: 0.5, needMin: 50, every: 2, reuseMin: 60 };
export function calmOf(btcHist, lastMeet, now = Date.now()) {
  const h = (btcHist || []).filter(([t]) => now - t <= 60 * 60e3);
  if (!h.length || now - h[0][0] < CALM.needMin * 60e3) return null;
  const ps = h.map(x => x[1]), range = (Math.max(...ps) / Math.min(...ps) - 1) * 100;
  if (range >= CALM.btcRangePct) return null;
  if (lastMeet && (lastMeet.decision === 'BUY' || (lastMeet.top != null && lastMeet.need != null && lastMeet.top >= lastMeet.need))) return null;
  return { range: +range.toFixed(2) };
}
// 🔁 같은 코인 연속 회의 막기: 30분 안에 회의에서 사지 않기로 한 코인이 가격이 max(0.5%, ATR 절반) 안이면 후보에서 뺌
export const NO_AGAIN_MIN = 30;
// 🔧 v199 📐 자리 표시 (자리 · 신호 봉): 새 자리가 생기면 '다시 안 보기'·'변화 없음'으로 건너뛰지 않음
export const suKey = su => (su?.id ? `${su.id}@${su.bar ?? ''}` : null);
export function recentlyNo(rec, p, now = Date.now()) {
  const r = rec?.[p.market];
  if (!r || r.pass || now - r.at > NO_AGAIN_MIN * 60e3 || !(r.px > 0)) return false; // 점수가 기준을 넘었던 코인은 다시 봄
  const k = suKey(p.su); if (k && k !== (r.su ?? null)) return false; // 🔧 v199 그 뒤 새 📐 자리가 생김 → 다시 봄
  return Math.abs(p.ticker.price / r.px - 1) * 100 < Math.max(0.5, (p.f?.atrPct || r.atr || 1) / 2);
}
export function waitPlan(w, px) {
  const e = w?.entry, s = w?.plan?.stop_price, g = w?.plan?.target_price;
  if (!(e > 0 && px > 0 && s > 0 && g > 0)) return null;
  const sp = (1 - s / e) * 100, tp = (g / e - 1) * 100;
  if (!(sp >= 0.1 && sp <= 3 && tp >= sp)) return null;
  // 🔧 v226.16 검사: 사전 검토에서 성안이 다시 세운 코드 계획이면 kn·planSrc·rt 그대로 (배수 학습 · 도착 때 서진이 다시 계획할 수 있게)
  return { stop_price: px * (1 - sp / 100), target_price: px * (1 + tp / 100), ...(w.plan.kn ? { kn: w.plan.kn, planSrc: w.plan.planSrc, rt: w.plan.rt ?? null } : {}) };
}
export function timingOnly(r) {
  if (!r?.strong || r.decision === 'BUY') return false;
  if (r.reason === 'zen' && r.zen?.dain) return false; // 📝 v229 검토: 다인 계획 관망·대기는 리스크 팀·승우를 안 거쳤으니 ⏱ 맛보기 매수 안 함 (대기 작전으로만)
  const j = r.reason === 'zen' ? r.zen : r.reason === 'ace' ? r.ace : null;
  const v = r.reason === 'zen' ? j?.verdict : j?.decision;
  const codes = j?.risk_codes || [];
  return v === 'HOLD' && codes.length > 0 && codes.every(c => TIMING.has(c));
}
// ⚡ 스캘핑 감시: 1분 시세를 75분 보관, 20분 넘게 쌓이면 최근 1시간 거래대금을 씀, 박스 돌파 확인은 1분에 5개까지
export const HOT = { keepMin: 75, minMin: 20, checks: 5 };
// ⏱ 늦은 신호 금지: 회의가 본 가격에서 10분 넘게 지났거나 1% 넘게 움직였으면 사지 않음 (올랐으면 회의 가격까지 눌림 대기)
export const LATE = { maxMin: 10, maxMovePct: 1, waitMin: 20 };
// ⏳ 대기 작전 최대 개수. 넘치면 ⏱ 회의 중 오른 코인 대기(dw)부터 접음 (AI 작전을 밀어내지 않게)
export const WAIT_MAX = 3;
export function trimWaits(list, max = WAIT_MAX) { const l = [...list]; while (l.length > max) { const i = l.findIndex(w => w.dw); l.splice(i >= 0 ? i : 0, 1); } return l; }
export const BO_BAD_MULT = 0.5;
// 📉 BTC 급락 필터 (⚡스캘핑): 1분 시세 기준 BTC가 15분 사이 -0.7% 이하면 새로 안 삼. 급락이 시작되면 보유 코인 손절선을 남은 거리의 절반만큼 당김
// 🚩 선발대 매수 (⚡스캘핑·자동 매수일 때): 회의 점수가 기준+1.5 이상 + 하준 체결이 사는 쪽(시장가 매수 70%↑, 속도 1.5배↑)이면
//  토론 전에 평소 크기의 1/4을 먼저 삼. 회의 결과: 매수 → 나머지를 채움 · 회피 → 바로 팖 · 그 밖 → 1/4만 스캘핑 규칙대로
export const SCOUT = { buyPct: 70, paceX: 1.5, size: 0.25, maxMovePct: 1 };
export const BTC_GUARD = { dropPct: -0.7, winMin: 15, minSpanMin: 10, tighten: 0.5 }; // 지난 약 3일 박스 돌파 성적이 마이너스면 돌파 매수 크기 절반

// Munder Difflin 서킷 브레이커 단계 → 회사 행동
//  steering(주의): 분석 간격 2배 · constrained(제한): 신규 매수 중단 · stopped(정지, 설정 시): 새 매수 멈춤(kill)
export const BREAKER_WORD = { healthy: '정상', steering: '주의', constrained: '매수 중단', stopped: '정지' };
export const CAUSE_WORD = { repeat_loop: '같은 주문이 반복 거절됨', spend: 'AI 비용 한도 초과', no_progress: '진척 없음', other: '오류가 연달아 남' };

export const uid = () => Math.random().toString(36).slice(2, 10);
// ⚡ 스캘핑 크기 배수: 변동성 날씨(맑음 1 · 흐림 0.75 · 폭풍 0.5) × 급등 후보(24시간 상위가 아님) 0.5 × 돌파 성적이 마이너스인 돌파 매수 0.5
export const SCORE_SIZE = { below: 0.5 }; // 📊 ⭐ 미만 점수면 이 배수
export function scalpMult(pick) {
  const why = [];
  const w = pick?.sim?.weather;
  let m = w?.mult ?? 1;
  if (w && w.mult < 1) why.push(`변동성 ${w.word}(최근 1시간 흔들림이 지난 ${Math.round(w.hours / 24 * 10) / 10}일 중 상위 ${100 - w.pctile}%)`);
  if (pick?.hot) { m *= HOT_MULT; why.push('거래대금 상위 20위 밖 급등 코인'); }
  const bo = pick?.sim?.breakout, st = pick?.boStats;
  if (bo && !bo.late && st?.enough && st.avg < 0) { m *= BO_BAD_MULT; why.push(`최근 박스 돌파 성적 ${st.avg}% (${st.n}번)`); }
  return { mult: m, why };
}

export const MODE_LABEL = { dry: '가상', live: '실전', hand: '직접' };
export const EXIT_LABEL = { stop: '손절', target: '익절', partial: '절반 익절', trailstop: '추적 익절', time: '시간 손절', warning: '유의 종목 정리', upwarning: '업비트 공지 정리', scoutavoid: '선발대 회수 (회의 회피)', cutoff: '반납 전 정리', manual: '수동 매도', autoend: '오토 종료 정리', srvoff: '☁️ 서버 끄기 정리', scalptime: '20분 점검 정리', scalpmax: '60분 정리', meetsell: '매도 회의 정리', meethalf: '매도 회의 절반', gone: '수동 정리', bestop: '본전 손절', stale: '😴 제자리 정리', sqzh: '🗜 히스토그램 2봉 줄어 정리', sqzhmax: '🗜 120분 정리', lotmerge: '🤝 같은 코인 몫과 같이 정리' }; // bestop: 🚪 성적 카드 줄 이름만 (본전으로 올린 손절선에서 판 손절, 기록은 why 'stop' + be:1)

// 지난 회의 뒤로 바뀐 게 없나: 같은 후보, 가격이 각각 max(0.5%, ATR 절반) 안, 사지 않기로 했던 회의, 분석 간격 3번 안
//  VETO(후보가 다 회의 전 코드 점검에 걸림)는 아님: BTC·체결·호가처럼 몇 분이면 풀리는 조건이라 매번 다시 봄 (AI 0원)
//  🔟 v175 후보 10개: 앞 UNCH_TOP(3)개(예전 기본 후보 수)만 비교 · 뒤쪽 후보 순서가 섞여도 같은 회의로 봄 (앞 3개가 같은 코인·같은 가격일 때만)
export const UNCH_TOP = 3;
// 🔧 v178: '변화 없음' 비교용으로 남기는 후보 = unchanged() 가 보는 것과 같은 목록 (🔁 다시 안 보기 · 🚪 문턱 · 💸 현금으로 빼기 전)
//  예전엔 뺀 뒤 목록을 남겨, 뺀 코인 때문에 다음 정기 분석이 늘 '바뀜'으로 보여 같은 회의가 15분마다 다시 열림 (AI 비용)
export const meetPicks = picks => (picks || []).map(p => ({ m: p.market, px: p.ticker.price, atr: p.f?.atrPct, ...(suKey(p.su) ? { su: suKey(p.su) } : {}) }));
export function unchanged(prev, snap, everyMin, now = Date.now(), top = UNCH_TOP) {
  if (!prev || prev.decision === 'BUY' || prev.decision === 'VETO' || !snap.picks?.length || now - prev.at > 3 * everyMin * 60e3) return false;
  const a = snap.picks.slice(0, top), b = (prev.picks || []).slice(0, top), was = new Map(b.map(p => [p.m, p]));
  if (a.length !== b.length || a.some(p => !was.has(p.market))) return false;
  if (snap.picks.some(p => { const k = suKey(p.su); return k && k !== (prev.picks || []).find(w => w.m === p.market)?.su; })) return false; // 🔧 v199 새 📐 자리가 생김 (뒤쪽 후보 포함) → 회의
  return a.every(p => { const w = was.get(p.market); return Math.abs(p.ticker.price / w.px - 1) * 100 < Math.max(0.5, (p.f?.atrPct || w.atr || 1) / 2); });
}

// ✂ 고득점 나눠 사기: 먼저 70%, afterMin 분 뒤 산 가격 위면 나머지
export const SPLIT = { first: 0.7, afterMin: 10, minKRW: 5000 };
// ⭐ 고득점 매수 매도 방식 → 포지션 값 (risk.scalpExit 이 읽음). trail 은 목표가를 안 봄(ran)
// 🏃 ride: 목표가에서 매도 회의 대신 코드가 '더 들고 가기' (engine-sell rideAtTarget). 실제로 들고 가기 시작하면 pos.ride = 1 → 거래 기록 ride·tgtPct
export const styleFields = st => st === 'long' ? { exitStyle: st, maxMin: 90 } : st === 'trail' ? { exitStyle: st, ran: true } : st === 'loose' ? { exitStyle: st, keepPct: -0.1 } : st === 'ride' ? { exitStyle: st } : {};

// 🔁 고득점 재회의: 3분 뒤 · 같은 코인 30분에 한 번 · 확신이 기준보다 15 넘게 낮으면 애매가 아님 · 10분 넘게 밀리면 접음
export const REMEET = { afterMin: 0, coolMin: 30, confGap: 15, staleMin: 10 };
// ⚠ 산 직후 바로 손절되는 패턴: 매수 때 상황 태그별로 "10분 안 손절" 비율이 전체보다 크게 높으면 그 태그로 살 때 크기 절반
export const DANGER = { quickMin: 10, minN: 8, gapPct: 15, mult: 0.5 };
// 🎯 손절선 근처 빠른 감시: 1.5초마다, 손절선 0.2% 위까지 온 포지션만 시세를 따로 봄
export const FAST_STOP = { ms: 1500, nearPct: 0.2 };
