// 🎯 v212 전담 코인 데스크 · 유진(DESK) (코드 · AI 0원 · 빗썸 공개 시세·호가·체결만)
//  ① 코인 고르기 (한국 09:00 · 6시간마다): 24시간 거래대금 상위 30 · 호가 차이 ≤ 0.1% · 유의·스테이블 아님
//     → 우리 증거(데스크 그림자+실전 비용 뺀 결과 + 받아 둔 5분봉 자리 시험 기대값)를 풀 평균 쪽으로 줄여(k=20줄) 순위 → 15개 (🎯 v226.24 · 예전 10)
//     · 버티기: 지키던 코인은 도전 코인이 표준오차 1배 넘게 나을 때만 바뀜 · 대표님 📌 고정 코인은 늘 포함 (⚙ deskCoins 도 고정)
//  ② 코인 성격 (6시간마다 · 한 코인씩 쉬어 가며): ATR%(5분) · 30분 보통 폭 · 이 코인에 잘 맞는 자리(📐 자리 기대 · 전체 코인 쪽으로 줄인 값)
//     · 시간대(한국 시) · 손절/목표 배수(손절 0.8/1.0/1.2 ATR × 목표 1.5/2/2.5 ATR)를 앞학습·뒤시험(🧪 v207)으로 고름 — 통과 못 하면 기본(1.0·2.0)
//  ③ 실시간: 데스크 코인은 보유 다음 순서로 시세·체결 구독 · 호가는 웹소켓 앞 10개 밖이면 3초마다 한 번에 조회 (메시지마다 무거운 일 없음 · 넣기만)
//  ④ 신호 가족 (닫힌 1분·5분봉 + 실시간 · 코인마다 1초에 한 번만 판단)
//     A 📐 자리(setups 34개 · 이 코인 기대 > 0) · B 체결 쏠림(60초 매수 체결 비율 ≥ 이 코인 p80 · 거래대금 몰림) · C 호가(위 5호가 매수 우위 ≥ p75 · 또는 버티는 매수벽 + 위 매도벽 없음)
//     D 추세(15분 EMA20>EMA50 · 또는 5분 저점 높아짐) · E 눌림 반등(VWAP −1.5σ 닿음 · 또는 지지/매수벽 + 1분 RSI<25 + 반등 봉) · F BTC 5분 > −0.5%
//     → 삼: (A 또는 E) 그리고 (B 또는 C) 그리고 (D 또는 E) 그리고 F · 기대(목표×맞을 확률 − 손절×틀릴 확률 − 비용) ≥ 왕복 비용 × 1.5 (나쁜 시간대면 × 2)
//     🎯 v226.31 완화 (원래 규칙 못 넘은 신호만 · deskloose.js): 셋 중 둘 + F · B p70 · C p65 · E −1.2σ·RSI<30 · D 5분 종가 > EMA20
//        → 🟢 실전 코인에서만 크기 ×0.5 (pos.dk.loose) · 그림자는 v.lrows 따로 (원래 증명·교체·성적표에 안 섞임) · 최근 실전 완화 15번 합 < 0 이면 자동으로 끔 (⚙ deskLoose)
//  ⑤ 주문: 공통 코드 매수 길(codeBuy via 'desk') → block·잠금·주문 직전 확인·오토 모드 횟수·호가 관문·벽 관문·손절 폭 상한 1.2% 그대로
//     · 매수호가 지정가 20초 → 하나도 안 사지면 안 삼 · 조금 사졌으면 나머지는 시장가로 마저 삼 (A·B·C 모두 + 호가 차이 1호가면 지금 방식)
//     · 20초 동안 코드 매수 자리(codeIn·매수 잠금)를 잡음 → 그 사이 회의 결재·선발대 매수는 기다리고 ⚡ 빠른 돌파는 안 삼
//     · 빗썸 유의 목록을 2분마다 읽어 둠 · 못 읽었거나(10분↑) 유의 종목이면 안 삼 · 다인 감사를 기다렸으면 지금 매도호가가 0.3% 넘게 움직였을 때 안 삼
//  ⑥ 손절: 구조(5분 저점·매수벽) 아래 · 최소 폭 max(0.3%, 호가 차이×2, 비용) · 1.2% 넘으면 안 삼
//     📏 (deskwide.js · ⚙ deskWide): 1.2% 넘으면 상한 clamp(1.2, 2.5×ATR5m%, 2.5) · 손실 한도 안 → 크기 ×(1.2÷손절%) (잃는 돈 그대로 · dk.wide · 그림자 wd 는 증명에 안 셈)
//        최근 넓은 손절 15번 합 < 0 → 3일 1.2% 고정 · 목표 = 성격 배수 × ATR · 0.6R 에서 본전 · 30분까지
//     · 이긴 뒤엔 다음 신호에 다시 · 진 뒤 15분 쉼 · 오늘 연속 3번 지면 30분 쉼 · 최근 실전 15번 합계 < 0 이면 3일 쉼
//  ⑦ 증명: 코인마다 그림자 먼저 (매수호가 아래로 체결이 찍혀야 지정가 체결 · 손절·본전·시간 청산은 미끄러짐 포함)
//     → 그 코인이 데스크에 들어온 뒤(고르기에 쓴 줄 말고) 줄만 · 30분 안 겹치는 줄은 한 묶음 → 30묶음↑ · 평균 > 0 · t ≥ 2
//     · 그 코인 🧪 운 거르기 통과 · 데스크 전체 🧪 '안 됨' 아님 → 🟢 실전
//     · 실전 첫 20번은 크기 ×0.5 · 데스크 동시 보유 5개 (⚙ deskMaxOpen · 예전 3) · 전체 보유 수·하루 손실은 같이 씀 · ⚙ deskMode 'auto'|'shadow'|'off'
//  (⑦ 현재: 🔧 v212 대표님 결정으로 손해 아닌 코인은 바로 🟢 실전 · 확실히 손해인 코인·데스크 전체 ⛔ 만 그림자 → coinProof)
//  🟡 v228.30 시험 매수 (desktrial.js · ⚙ deskTrial): 🟢 아닌 코인도 그 코인 기록이 손해 쪽 아님(묶음 15↑ · t ≤ −1 아님 · ⛔ 아님) + 고르기와 같은 줄인 점수(k=20) > 0
//     → 원래 규칙 신호만 ×0.5 실전 (pos.dk.trial · 데스크 하루 6번) · 최근 시험 15번 합 < 0 → 3일 쉼 (채팅 · 작동 불빛 · 📋) · 🟢 코인은 그대로
//  손절·하루 손실·브레이커·거부권·잠금·block 은 하나도 안 풂 (모든 매수가 codeNo → codeBuy → lastNoOf → broker.preBuy 를 지남)
import { refLive, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, roWatch } from './store.js';
import { statA, aggSum, verdict } from './robust.js';
import { liveSetup, suState, evStat, SU_IDS, SU_KO, capOf, suCapOf, stopCapOf, coinArr, colsOf } from './setups.js';
import { isStable, coinPick, warnNote } from './market.js';
import { normCandles } from './ta.js';
import { roundTripPct } from './risk.js';
import { wideOn, widen, wideCheck, markWide, estKrw } from './yjfinal.js'; // 🏁 v228.209
import { costOf } from './slippage.js';
import { wallsNow, wallEntry, wallStopPx, tickOf, wallFeed } from './wall.js';
import { bookPut, bookNow } from './book.js';
import * as J from './journal.js';
import * as AL from './allin.js'; // 🚀 거래량 늘리기 (④ 쉼 맛보기 · ⑤ 기대 관문)
import { deskPrep, deskScan, btDeskTech, DT_BAR, DT_SHADOW, DT_BY, DT_VOTE } from './desktech.js'; // 🎯 v212 유진 차트·체결 기술
import { DP, flowLiveDk, topenTrim } from './deskplus.js'; // 🔥🌒⚡ v213 유진 강화
import { DL, deskLooseOf, looseConf, looseGate, looseSay, looseSizeK, looseTick } from './deskloose.js'; // 🎯 v226.31 사는 조건 완화 (원래 규칙 못 넘은 신호만)
import { TRL, deskTrialOf, trialElig, ownStat, trialTick, trialCapNo, trialSizeK, trialSay } from './desktrial.js'; // 🟡 유진 시험 매수 (증명 전 · 손해 아닌 코인 ×0.5)
import { RE, deskReOf, reUpMiss, reMake, reCheck, reSay, BT, btCtx, btCredit, btRows, btStat, btCost, btTick, btDue } from './deskre.js'; // ↩📚 v228.38 놓친 신호 눌림 재진입 · 90일 봉으로 증명 미리 채우기
import { DW, deskWideOf, wideCap, wideK, wideTick, wideCapNo } from './deskwide.js'; // 📏 유진 손절 폭 상한 ATR 맞춤 (넓으면 크기 줄임)
import { G5, deskEvNetOf, deskRtyOf, deskPrior, evNetState, evxSizeK, evPick, rtyOk } from './gate5.js'; // 🔓 v228.44 ② 비용 한 번만 · ⑥ 60초 재시도
import { drTag, drLive, drDk, drRow, drNow } from './deskrg.js'; // 📉 v228.53 시장 상황별 신호 고르기 (그림자 → 증명 후 반만·쉼)
import { methods as ysMethods } from './deskstop.js'; // 🛑 v228.47 신호별 손절 위치 학습 (그림자 → 증명 뒤 새 매수만)
import { DX, techPool, techEv, techSlim, techOk, bestTech, barFams, voteMatch, flowProof, flowRows, dnStep, dnText } from './desktechx.js';
import { methods as yjUpMethods, yjInstall } from './deskup.js'; // 👀⚡🔧 v228.45 업비트 먼저 오름 · 체결 몰림 · 기준 자동 조정 (그림자 → 증명)
import { methods as yjLadMethods } from './deskladder.js'; // 🪜 v228.45 나눠 사기 (그림자 → 증명)
import { methods as daMethods } from './deskadd.js'; // ➕ v228.62 보유 코인 추가 매수 (수익 중일 때만 · 1번)
import { I4, methods as i4Methods, i4Install } from './ind4.js'; // 📊 v228.70 새 지표 4개 (VWAP 회복 · 누적 체결 차이 · 시간대 범위 돌파 · 풋프린트)
import { methods as scMethods, scSf, scTag } from './deskscore.js'; // 🧠 v228.70 유진 점수 하나로 (예전 관문이 안 산 신호 · 점수 > 기준이면 실전)
import { FM, SL, deskFamOf, famFastOf, famKeyOf, famRows, famProof, famOwnNo, famTick, famElig, famSizeK, famKo, slotTick, slotCap, yjmLines } from './deskfam.js'; // 🟢📦 v228.68 신호 종류 증명 (안 증명된 코인도 ×0.5) · 유진 자리 5 → 10

export const DK = Object.freeze({
  n: 15, /* 🎯 v226.24 감시 코인 10 → 15 (매수 기준 그대로 · 신호 볼 코인만 늘림) */ pool: 30, spMax: 0.1, k: 20, selH: 6, nineMin: 9 * 60, profH: 6, btEff: 60, sd0: 1,
  flowMs: 60e3, flowKeep: 6 * 60e3, sampMs: 10e3, sampKeep: 360, sampMin: 30, p80: 0.8, p75: 0.75, brDef: 0.62, imbDef: 0.2, burstK: 1.5, imbMin: 0.1, brMin: 0.55,
  evalMs: 1000, bookMs: 3000, bookTop: 5, sigMs: 5 * 60e3, sayMs: 5 * 60e3, pxDrift: 0.3, aMs: 6 * 60e3,
  netK: 1.5, badHourK: 2, makerMs: 20e3, rpN: 2, rpMs: 10e3, stepDrift: 0.15, /* 🎯 v225 단계별 매수 */ maxMin: 30, beR: 0.6, minDist: 0.3, slip0: 0.1,
  sinceKeepMs: 30 * 86400e3, /* 🔧 v226.16 빠진 코인 기록 남기는 기간 */ coolMs: 15 * 60e3, stopsDay: 3, /* v228: 2→3 대표님 요청 */ lossMs: 30 * 60e3, liveN: 15, liveMin: 5, restMs: 3 * 86400e3,
  minRows: 30, poolWinMs: 14 * 86400e3, /* 🎯 v228.26 데스크 전체 ⛔ 는 최근 14일로만 */ tMin: 2, halfN: 20, half: 0.5, maxOpen: 10, /* 📦 v228.68 데스크 동시 보유 5 → 10 (⚙ deskMaxOpen 1~20 · 전체 보유 수·하루 손실은 같이 씀 · 6번째↑ 자리 20번 손해면 3일 5개) */ maxDay: 40,
  clusterMs: 30 * 60e3, m1Ms: 2 * 60e3, dMs: 6 * 60e3, warnMs: 2 * 60e3, warnMax: 10 * 60e3, saveMs: 30e3, profNear: 0.25, // 🔧 v212 검사
  cvt: Object.freeze({ minN: 30, minIs: 18, minOos: 9 }),
  stops: Object.freeze([0.8, 1.0, 1.2]), tgts: Object.freeze([1.5, 2, 2.5]), s0: 1.0, t0: 2.0, hold: 6, warm: 60,
  key: 'deskLog', stKey: 'deskSt', keep: 1500, dayKeep: 14, openMax: 90, /* 🎯 v226.24 고침 3: 열린 신호 그림자 상한 = 코인 15 × 6 (5분에 하나 · 30분까지 · 예전 10 × 6 = 60) */
  incN: 3, incMin: 30, bookPer: 12, barReq: 6, /* 🎯 v226.24 고침 2: 봉 받기 한 번에 6요청 (코인 15개 · 이어 받기는 약 5개라 LTE 거의 그대로) */ // 🎯 v226.24 봉은 처음만 200개 · 그 뒤엔 지난 봉 뒤 + 3개만 받아 합침 (LTE 줄임) · 3초 호가 조회는 한 번에 12코인 (가장 낡은 것부터)
});
// 🔓 v228.60 다른 매수 잠금에만 막힌 유진 매수: 풀릴 때까지 기다림 (0.5초마다 · 최대 45초 · 신호 5분 안 · 기다리는 동안 잠금 안 잡음)
export const BW = Object.freeze({ maxMs: 45e3, stepMs: 500, minMs: 500, busy: /^(다른 데스크 매수 중|다른 코드 매수 중|다른 빠른 매수 중|회의·선발대 매수 주문이 도는 중)$/ });
export const DESK_MODES = ['auto', 'shadow', 'off'];
export const deskModeOf = cfg => (DESK_MODES.includes(cfg?.deskMode) ? cfg.deskMode : 'auto');
export const deskMaxOf = cfg => { const n = Math.round(+cfg?.deskMaxOpen); return n >= 1 && n <= SL.max ? n : DK.maxOpen; }; // 📦 v228.68 1~20
export const DESK_ENTRY = ['step', 'maker']; // 🎯 v225 'step' 지정가 → 재호가 → 조건부 시장가 · 'maker' 예전 (지정가 20초 → 안 사지면 안 삼)
export const deskEntryOf = cfg => (DESK_ENTRY.includes(cfg?.deskEntry) ? cfg.deskEntry : 'step');
export const ENT_KO = Object.freeze({ mk: '지정가', rp: '재호가', mt: '시장가 따라 사기' });
// 🎯 v225 보유 dk 에 붙일 산 방식 (마지막 단계) + 🔧 v225 검사: 지정가(처음·재호가)로 사진 몫 esh · 예전 방식(maker)도 지정가로 다 사졌으면 mk · 일부면 mt
export function entTag(f) {
  const mk = f?.mk; if (!mk) return {};
  const sh = Number.isFinite(+mk.share) ? +mk.share : null, ent = mk.ent || (sh == null ? null : sh >= 1 ? 'mk' : 'mt');
  return { ...(ent ? { ent } : {}), ...(sh != null && sh < 1 ? { esh: sh } : {}) };
}
// 🎯 v225 시장가 따라 사기 전 기대 다시 세기 (같은 데스크 기대 공식) · 실제 보유와 같은 모양 (entGeo · entRebase 와 한 규칙)
//  🔧 v225 검사: 손절 폭은 늘 정한 % (산 값 기준 · 손실 한도·크기 계산 그대로 · 넓히지 않음) · 신호보다 비싸면 목표는 신호 때 값 (남은 폭만) · 싸면 정한 목표 %
//  돌려줌 { no: '' | 이유, en, need, s, tg } · 구조 손절 자리 아래면 안 삼
export const entGeo = ({ ask, entry, stopPct, tg }) => ({ s: stopPct, t: ask > entry ? (entry * (1 + tg / 100) / ask - 1) * 100 : tg });
// 🔓 v228.44 검사: 다시 세기 문턱 — 완화(evx·×0.5·표시)로 산 것만 새 문턱 · 아니면 예전 문턱 (need0)
export const stepNeed = x => (x?.evx ? x.need : x?.need0 ?? x?.need);
export function stepEv({ ask, entry, stopPct, tg, rt, need, cap = 1.2, prof = null, rows = [], evx = false, beR = DK.beR, pr = null, keepTg = false } = {}) { // 🔓 v228.44 ⑥ keepTg: 신호 때 목표 % 그대로 (보유도 entRebase keep) // 🔧 v228.31 검사: evx = 🚀⑤ 관문과 같은 기대(본전·30분 청산 · expNetX) · 적중 추정엔 ev:0 그림자 뺌
  if (!(ask > 0 && entry > 0 && stopPct > 0 && tg > 0)) return { no: '기대 모름' };
  const sL = entry * (1 - stopPct / 100), g = entGeo({ ask, entry, stopPct, tg }), s = r3(g.s), t = r3(keepTg && g.t > 0.1 ? tg : g.t); // ⑥ 신호 때 목표 값을 넘었으면 keepTg 여도 안 삼 (남은 폭으로 봄)
  if (ask <= sL) return { no: '구조 손절 자리 아래로 내려감', s, tg: t };
  if (!(t > 0.1)) return { no: '목표까지 남은 폭 없음', s, tg: t }; // entRebase 가 목표를 신호 값으로 두는 폭 (> 0.1%)과 같게
  if (s > cap + 1e-9) return { no: `손절 폭 −${s}% > ${cap}%`, s, tg: t };
  const p = hitEst(prof, (rows || []).filter(r => r?.ev !== 0), s, t, pr), en = evx ? AL.expNetX(p, s, t, rt, rows, beR) : expNet(p, s, t, rt);
  return { no: en >= need ? '' : `다시 센 기대 ${en}% < ${need}%`, en, need, s, tg: t };
}
// 🎯 v225 보유에 붙일 산 방식 · 비싸게 사졌으면 목표를 신호 때 값으로 (stepEv 와 같은 entGeo 규칙)
//  🔧 v225 검사: 손절은 안 바꿈 (산 값 × (1 − 정한 %) = 크기·하루 손실 한도를 정한 폭 · 구조 자리보다 늘 위라 넓어지지 않음)
export function entRebase(f, { entry, stopPct, tg, keep = false } = {}) {
  if (keep) return {}; // 🔓 v228.44 ⑥ 신호 때 목표 % 그대로 (stepEv keepTg 와 같은 모양)
  const ent = f?.mk?.ent, avg = +f?.avg;
  if (!ent || !(avg > 0) || !(entry > 0) || !(stopPct > 0) || !(avg > entry)) return {};
  const target = entry * (1 + tg / 100);
  return target > avg * 1.001 ? { target } : {};
}
// 🎯 v225 산 방식별 성적: [{ k, ko, n, win, sum }]
export function entStats(trades = [], mode = null) {
  const tr = trades.filter(t => t.via === 'desk' && !t.hot && !t.gone && !t.dk?.loose /* 🎯 v226.31 고침 1: 완화 매수는 산 방식 성적에 안 섞음 */ && (mode == null || t.mode === mode) && t.dk?.ent && Number.isFinite(t.pct));
  return Object.keys(ENT_KO).map(k => { const x = tr.filter(t => t.dk.ent === k); return { k, ko: ENT_KO[k], n: x.length, win: x.length ? x.filter(t => t.pnl > 0).length / x.length : null, sum: r2(x.reduce((a, t) => a + t.pct, 0)) }; });
}
export const FAM_KO = Object.freeze({ A: '📐 자리', B: '체결 쏠림', C: '호가 매수 우위', D: '추세 위', E: '눌림 반등', F: 'BTC 괜찮음', G: '⚡ 선행 신호' }); // ⚡ v213 G: 선행 신호 길이 증명됐을 때만

const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();
const quant = (xs, q) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const med = xs => quant(xs, 0.5);
const nm = m => String(m || '').replace(/^KRW-/, '');
const kstIso = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19); // 빗썸 'to' (한국 시각)

// ── ① 코인 고르기 ─────────────────────────────────────────────────────────
// 다음 고르기 때인가: 처음 · 6시간 지남 · 한국 09:00 을 넘음
export function selDue(selAt, now = Date.now()) {
  if (!(selAt > 0)) return true;
  if (now - selAt >= DK.selH * 3600e3) return true;
  const d0 = Date.parse(kstDay(now) + 'T00:00:00+09:00'), nine = d0 + DK.nineMin * 60e3;
  return now >= nine && selAt < nine;
}
// 풀: tickers [{market, acc_trade_price_24h}] · warn: 유의·상폐 코인 Set · spreads { m: % } → 거래대금 상위 30 중 호가 차이 ≤ 0.1%
export function deskPool(tickers, { warn = new Set(), spreads = {}, n = DK.pool, spMax = DK.spMax } = {}) {
  const ok = (tickers || []).filter(t => /^KRW-[A-Z0-9]{1,15}$/.test(t?.market || '') && !isStable(t.market) && !warn.has(t.market) && +t.acc_trade_price_24h > 0);
  const top = ok.sort((a, b) => +b.acc_trade_price_24h - +a.acc_trade_price_24h).slice(0, n).map(t => t.market);
  return top.filter(m => fin(spreads[m]) && spreads[m] <= spMax + 1e-9);
}
// 코인 증거: 데스크 결과(그림자 net · 실전 pct) + 받아 둔 5분봉 자리 시험(전체 자리 합 · 최대 60줄 무게)
export function coinEvidence(m, rows = [], trades = [], st = null) {
  const xs = [...rows.filter(r => r.m === m && fin(r.net) && r.ev !== 0 /* 🔧 v228.31 검사: 관문 전 그림자는 고르기 증거에 안 섞음 */ && !r.wd /* 📏 넓은 손절 그림자도 안 섞음 */).map(r => r.net), ...trades.filter(t => t.via === 'desk' && !t.hot && !t.recon && !t.dk?.loose /* 🎯 v226.31 완화 매수는 고르기 증거에 안 섞음 */ && !t.dk?.wide /* 📏 넓은 손절 실전도 (손절 폭이 달라 pct 척도가 다름) */ && t.market === m && fin(t.pct) && !t.gone).map(t => t.pct)];
  const d = statA(aggSum(xs.map(x => [1, x, x * x])));
  let bn = 0, bs = 0;
  try { for (const id of SU_IDS) { const a = coinArr(st, m, id); if (a[0] > 0) { bn += a[0]; bs += a[2]; } } } catch { bn = 0; bs = 0; }
  const w = bn > 0 ? Math.min(1, DK.btEff / bn) : 0, n = d.n + bn * w, sum = (d.n ? d.m * d.n : 0) + bs * w;
  const sd = d.n >= 5 && d.se > 0 ? d.se * Math.sqrt(d.n) : DK.sd0;
  return { m, n: r2(n), mean: n > 0 ? r3(sum / n) : null, sd: r3(sd), dn: d.n, bn };
}
// 줄인 점수: (n·평균 + k·풀 평균) ÷ (n + k) · 표준오차 = sd ÷ √(n + k)
export function deskShrink(ev, pm = 0, k = DK.k) {
  const n = ev?.n > 0 && fin(ev?.mean) ? ev.n : 0, mean = n ? ev.mean : 0, sd = fin(ev?.sd) && ev.sd > 0 ? ev.sd : DK.sd0;
  return { m: ev?.m, s: r3((n * mean + k * pm) / (n + k)), se: r3(sd / Math.sqrt(n + k)), n };
}
export function poolMean(evs = []) { const xs = evs.filter(e => e?.n > 0 && fin(e.mean)).map(e => e.mean); return xs.length ? r3(xs.reduce((a, b) => a + b, 0) / xs.length) : 0; }
// 고르기 (버티기): cands [{m, s, se}] · inc 지키던 코인 · pins 고정 → { coins, out:[빠진], in:[들어온] }
export function deskPick(cands = [], inc = [], pins = [], n = DK.n) {
  const by = new Map(cands.map(c => [c.m, c])), rank = [...cands].sort((a, b) => b.s - a.s || (a.m < b.m ? -1 : 1));
  const pin = [...new Set(pins)].slice(0, n), kept = inc.filter(m => by.has(m) && !pin.includes(m));
  let keep = [...kept].sort((a, b) => by.get(b).s - by.get(a).s).slice(0, Math.max(0, n - pin.length));
  for (const c of rank) { if (pin.length + keep.length >= n) break; if (!pin.includes(c.m) && !keep.includes(c.m)) keep.push(c.m); }
  // 도전: 밖에서 가장 나은 코인이 안에서 가장 약한 코인보다 표준오차 1배 넘게 나으면 바꿈 (반복)
  for (let g = 0; g < n; g++) {
    const outside = rank.filter(c => !pin.includes(c.m) && !keep.includes(c.m));
    if (!outside.length || !keep.length) break;
    const ch = outside[0], weak = keep.map(m => by.get(m)).sort((a, b) => a.s - b.s)[0], se = Math.sqrt((ch.se || 0) ** 2 + (weak.se || 0) ** 2);
    if (ch.s - weak.s > se + 1e-9) keep = keep.map(m => (m === weak.m ? ch.m : m)); else break;
  }
  const coins = [...pin, ...keep].slice(0, n);
  return { coins, out: inc.filter(m => !coins.includes(m)), in: coins.filter(m => !inc.includes(m)) };
}

// ── ② 코인 성격 (봉 i 의 판단은 0..i 봉만 · 결과는 i+1 봉 시가부터) ─────────
function emaA(c, n, N) { const out = new Float64Array(n), k = 2 / (N + 1); let e = c[0]; for (let i = 0; i < n; i++) { e = i ? c[i] * k + e * (1 - k) : c[0]; out[i] = e; } return out; }
function rsiA(c, n, N = 14) {
  const out = new Float64Array(n).fill(50); let ag = 0, al = 0;
  for (let i = 1; i < n; i++) {
    const d = c[i] - c[i - 1], g = d > 0 ? d : 0, l = d < 0 ? -d : 0;
    if (i <= N) { ag += g / N; al += l / N; } else { ag = (ag * (N - 1) + g) / N; al = (al * (N - 1) + l) / N; }
    out[i] = i < N ? 50 : al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  }
  return out;
}
function atrPctA(S, N = 14) {
  const { n, h, l, c } = S, out = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a = i < N ? (a * i + tr) / (i + 1) : (a * (N - 1) + tr) / N; out[i] = c[i] > 0 ? a / c[i] * 100 : 0; }
  return out;
}
// 데스크 같은 자리 (눌림: RSI<30 양봉 · 추세: EMA20>EMA50 · 종가>EMA20 · 저점 두 번 높아짐) · 봉 i 까지만
export function deskFlags(S) {
  const { n, o, l, c } = S, f = new Uint8Array(n); if (n < DK.warm) return f;
  const e20 = emaA(c, n, 20), e50 = emaA(c, n, 50), rs = rsiA(c, n);
  for (let i = DK.warm; i < n; i++) f[i] = (rs[i] < 30 && c[i] > o[i]) || (e20[i] > e50[i] && c[i] > e20[i] && l[i] > l[i - 1] && l[i - 1] > l[i - 2]) ? 1 : 0;
  return f;
}
// 한 번 사 봄: 봉 k 시가에 삼 · 손절 먼저(같은 봉이면 손절) · 0.6R 넘으면 다음 봉부터 본전(비용) · hold 봉 뒤 종가
export function simTrade(S, k, sPct, tPct, rt = 0.2, hold = DK.hold) {
  if (!(k < S.n) || !(sPct > 0) || !(tPct > 0)) return null;
  const e = S.o[k]; let stop = e * (1 - sPct / 100), be = false; const tgt = e * (1 + tPct / 100), arm = e * (1 + DK.beR * sPct / 100);
  let j = k, px = null, win = 0;
  for (; j < Math.min(S.n, k + hold); j++) {
    if (S.l[j] <= stop) { px = stop; break; }
    if (S.h[j] >= tgt) { px = tgt; win = 1; break; }
    if (!be && S.h[j] >= arm) { be = true; stop = Math.max(stop, e * (1 + rt / 100)); }
  }
  if (px == null) { j = Math.min(S.n, k + hold) - 1; if (j - k + 1 < hold) return null; px = S.c[j]; } // 끝까지 못 본 거래는 안 셈
  return { net: r3((px / e - 1) * 100 - rt), win, end: j };
}
// 칸 하나 채점 줄 [{t, net, win, h}] (겹치지 않게)
export function gridRows(S, flags, atr, sK, tK, rt, cap = 1.2) {
  const out = [];
  for (let i = DK.warm; i + 1 < S.n; i++) {
    if (!flags[i]) continue;
    const a = atr[i]; if (!(a > 0)) continue;
    const s = clamp(sK * a, Math.max(DK.minDist, rt), cap), t = tK * a, x = simTrade(S, i + 1, s, t, rt);
    if (!x) break;
    out.push({ t: S.t[i + 1] * 60e3, net: x.net, win: x.win, h: kstHour(S.t[i + 1] * 60e3) });
    i = x.end;
  }
  return out;
}
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
// 성격 계산 (pause: 칸마다 쉼) → { atrPct, range30, sK, tK, rb, why, p, pn, bad:[시간], n }
export async function deskProfile(S, { rt = 0.2, cap = 1.2, pause = null } = {}) {
  const out = { atrPct: null, range30: null, sK: DK.s0, tK: DK.t0, rb: 'few', why: '봉 부족', p: null, pn: 0, bad: [], n: S?.n || 0 };
  if (!S || S.n < DK.warm + 50) return out;
  const atr = atrPctA(S), L = Math.min(S.n, 288 * 7);
  out.atrPct = r3(mean(Array.from(atr.subarray(S.n - Math.min(S.n, 288)))));
  const rg = []; for (let i = S.n - L; i + 6 <= S.n; i += 6) { let hi = 0, lo = Infinity; for (let j = i; j < i + 6; j++) { hi = Math.max(hi, S.h[j]); lo = Math.min(lo, S.l[j]); } if (S.c[i] > 0) rg.push((hi - lo) / S.c[i] * 100); }
  out.range30 = rg.length ? r3(med(rg)) : null;
  const flags = deskFlags(S), cells = {};
  for (const s of DK.stops) for (const t of DK.tgts) { cells[`${s}|${t}`] = gridRows(S, flags, atr, s, t, rt, cap); if (pause) await pause(); }
  // 앞학습: 시간 순 앞 70% 로만 고름 · 그 칸을 🧪 앞학습·뒤시험 + 이웃값으로 판정
  const all = cells[`${DK.s0}|${DK.t0}`]; if (!all.length) { out.why = '자리 없음'; return out; }
  const cut = all[Math.max(0, Math.floor(all.length * 0.7) - 1)].t;
  out.cut = cut; // 📚 v228.38 검사: 고른 앞 70% 끝 (봉 증명이 고른 자료 다시 안 씀)
  let best = null;
  for (const [key, rows] of Object.entries(cells)) { const is = rows.filter(r => r.t <= cut); if (is.length < 20) continue; const m = mean(is.map(r => r.net)); if (!best || m > best.m) best = { key, m }; }
  let use = `${DK.s0}|${DK.t0}`;
  if (best) {
    const [s, t] = best.key.split('|').map(Number), si = DK.stops.indexOf(s), ti = DK.tgts.indexOf(t);
    const nb = [[si - 1, ti], [si + 1, ti], [si, ti - 1], [si, ti + 1]].filter(([a, b]) => DK.stops[a] != null && DK.tgts[b] != null).map(([a, b]) => mean(cells[`${DK.stops[a]}|${DK.tgts[b]}`].map(r => r.net))).filter(fin);
    while (nb.length < 4 && nb.length) nb.push(nb[0]); // 모서리 칸: 이웃이 적으면 있는 것으로 채워 4개
    const rows = cells[best.key], v = verdict(rows.map(r => ({ t: r.t, net: r.net })), { nb, center: mean(rows.map(r => r.net)) });
    out.rb = v.st; out.why = v.why;
    if (v.ok) { out.sK = s; out.tK = t; use = best.key; }
  }
  const R = cells[use], O = R.filter(r => r.t > cut); out.n = R.length;
  out.pn = O.length; out.p = O.length ? r3(O.filter(r => r.win).length / O.length) : null; // 🔧 v212 검사: 맞을 확률은 고르기에 안 쓴 뒤 30% 로만
  // 시간대: 시간마다 평균을 전체 평균 쪽으로 줄여(k=20) 0.1%p 넘게 나쁘면 '나쁜 시간'
  const gm = mean(R.map(r => r.net)) || 0, byH = Array.from({ length: 24 }, () => []);
  for (const r of R) byH[r.h].push(r.net);
  out.bad = byH.map((xs, h) => (xs.length >= 10 && (xs.reduce((a, b) => a + b, 0) + DK.k * gm) / (xs.length + DK.k) < gm - 0.1 ? h : -1)).filter(h => h >= 0);
  return out;
}
// 이 코인에 잘 맞는 자리 (📐 자리 기대 · 전체 코인 쪽으로 줄인 값 · 믿을 만한 것만) 위 3개
export function bestSetups(m, st = suState()) {
  const out = [];
  for (const id of SU_IDS) { let e = null; try { e = evStat(st, m, id); } catch { e = null; } if (e?.trusted && e.m > 0) out.push({ id, ev: e.m }); }
  return out.sort((a, b) => b.ev - a.ev).slice(0, 3);
}

// ── ④ 신호 가족 (순수) ────────────────────────────────────────────────────
// 체결 기록 [{t, v(원), b(1 매수 체결 · 0 매도 · −1 모름)}] → 60초 { br, val }
export function flowStat(buf = [], now = Date.now(), win = DK.flowMs) {
  let tot = 0, buy = 0, kn = 0;
  for (let i = buf.length - 1; i >= 0; i--) { const x = buf[i]; if (now - x.t > win) break; if (x.t > now) continue; tot += x.v; if (x.b >= 0) { kn += x.v; if (x.b === 1) buy += x.v; } }
  return { val: Math.round(tot), br: kn > 0 ? r3(buy / kn) : null };
}
// 위 5호가 매수 우위 (−1~+1)
export function imbOf(units, top = DK.bookTop) {
  let B = 0, A = 0;
  for (const u of (units || []).slice(0, top)) { const bp = +(u?.bid_price ?? u?.bp), bs = +(u?.bid_size ?? u?.bs), ap = +(u?.ask_price ?? u?.ap), as = +(u?.ask_size ?? u?.as); if (bp > 0 && bs > 0) B += bp * bs; if (ap > 0 && as > 0) A += ap * as; }
  return B + A > 0 ? r3((B - A) / (B + A)) : null;
}
export const famB = (fs, samp = {}, q = DK.p80) => { // 🎯 v226.31 q: 완화 p70 (기본 p80 그대로)
  const brs = (samp.br || []).filter(fin), vals = (samp.val || []).filter(x => x > 0);
  const p80 = brs.length >= DK.sampMin ? quant(brs, q) : DK.brDef, base = vals.length >= DK.sampMin ? med(vals) : null;
  const brOk = fin(fs?.br) && fs.br >= Math.max(p80, DK.brMin), burst = base != null ? fs.val >= DK.burstK * base : fs?.val > 0;
  return { ok: !!(brOk && burst && fs.val > 0), p80: r3(p80), why: !brOk ? `매수 체결 ${fs?.br ?? '—'} < ${r2(Math.max(p80, DK.brMin))}` : !burst ? '거래대금 몰림 아님' : '' };
};
// C: 매수 우위 ≥ p75 · 또는 버티는 매수벽(0.6% 안) · 둘 다 위 매도벽이 있으면 안 됨 (wallEntry 막기)
export const famC = (imb, samp = [], W = null, px = 0, q = DK.p75) => { // 🎯 v226.31 q: 완화 p65 (기본 p75 그대로)
  const xs = samp.filter(fin), p75 = xs.length >= DK.sampMin ? quant(xs, q) : DK.imbDef;
  const wE = W?.fresh && px > 0 ? wallEntry(W, px, {}) : null;
  if (wE?.block) return { ok: false, why: '🧱 위 매도벽', p75: r3(p75), wall: 0 };
  const imbOk = fin(imb) && imb >= Math.max(p75, DK.imbMin), wall = wE?.w || 0;
  return { ok: imbOk || wall > 0, imbOk, wall, p75: r3(p75), why: imbOk || wall ? '' : `매수 우위 ${imb ?? '—'} < ${r2(Math.max(p75, DK.imbMin))}` };
};
// D: 15분 EMA20>EMA50 · 또는 5분 저점이 두 번 높아짐 (닫힌 봉)
export function famD(S15, S5) {
  let up15 = false;
  if (S15?.n >= 50) { const e20 = emaA(S15.c, S15.n, 20), e50 = emaA(S15.c, S15.n, 50); up15 = e20[S15.n - 1] > e50[S15.n - 1]; }
  let hl = false;
  if (S5?.n >= 9) { const lo = a => Math.min(...Array.from(S5.l.subarray(a, a + 3))), n = S5.n; hl = lo(n - 3) > lo(n - 6) && lo(n - 6) > lo(n - 9); }
  // 🎯 v226.31 완화 D 만 씀: 마지막 닫힌 5분봉 종가 > 5분 EMA20 (원래 ok 는 그대로)
  let e5 = false;
  if (S5?.n >= 20) { const e = emaA(S5.c, S5.n, 20); e5 = S5.c[S5.n - 1] > e[S5.n - 1]; }
  return { ok: up15 || hl, up15, hl, e5 };
}
// 1분봉 VWAP·표준편차 (최근 120봉 · 거래대금 무게) · RSI · 반등 봉
export function m1Stat(S1) {
  if (!S1 || S1.n < 30) return null;
  const n = S1.n, a = Math.max(0, n - 120); let pv = 0, vv = 0;
  const tp = i => (S1.h[i] + S1.l[i] + S1.c[i]) / 3, vol = i => (S1.v[i] > 0 && tp(i) > 0 ? S1.v[i] / tp(i) : 0);
  for (let i = a; i < n; i++) { pv += tp(i) * vol(i); vv += vol(i); }
  if (!(vv > 0)) return null;
  const vw = pv / vv; let s2 = 0; for (let i = a; i < n; i++) s2 += vol(i) * (tp(i) - vw) ** 2;
  const sd = Math.sqrt(s2 / vv), rs = rsiA(S1.c, n), i = n - 1;
  const body = Math.abs(S1.c[i] - S1.o[i]), lw = Math.min(S1.o[i], S1.c[i]) - S1.l[i];
  const rev = (S1.c[i] > S1.o[i] && S1.c[i] > S1.c[i - 1]) || (lw >= 2 * body && lw > 0);
  let lo60 = Infinity; for (let j = Math.max(0, n - 60); j < n; j++) lo60 = Math.min(lo60, S1.l[j]);
  return { vw, sd, rsiMin: Math.min(rs[i], rs[i - 1], rs[i - 2]), rev, lo60, last: S1.c[i] };
}
// E: VWAP −1.5σ 닿음 · 또는 지지(1시간 저점)/매수벽 0.3% 안 + RSI<25 + 반등 봉
export function famE(ms, px, low = px, wallP = 0, k = 1.5, rsiMax = 25) { // 🎯 v226.31 완화: k 1.2σ · RSI < 30 (기본 그대로)
  if (!ms || !(px > 0)) return { ok: false, why: '1분봉 없음' };
  const touch = fin(ms.vw) && ms.sd > 0 && Math.min(low, px) <= ms.vw - k * ms.sd;
  const sup = (ms.lo60 > 0 && px <= ms.lo60 * 1.003 && px >= ms.lo60 * 0.997) || (wallP > 0 && px >= wallP && px <= wallP * 1.003);
  const ok = (touch || sup) && ms.rsiMin < rsiMax && ms.rev;
  return { ok, touch, sup, why: ok ? '' : !(touch || sup) ? '눌림 자리 아님' : !(ms.rsiMin < rsiMax) ? `1분 RSI ${r2(ms.rsiMin)} ≥ ${rsiMax}` : '반등 봉 아님' };
}
export const famF = btc5 => ({ ok: fin(btc5) ? btc5 > -0.5 : false, why: fin(btc5) ? (btc5 > -0.5 ? '' : `BTC 5분 ${r2(btc5)}%`) : 'BTC 모름' });
// 합의 규칙: (A 또는 E) 그리고 (B 또는 C) 그리고 (D 또는 E) 그리고 F · 가족 2개↑
//  fv (v212): 가족마다 근거 표 목록 → 같은 표(DT_VOTE · 📐 자리 id)는 한 표로 (가족 ↔ 표 짝짓기) · 없으면 켜진 가족 수
//  ⚡ v213 G(선행 신호 · 선행 길이 증명된 뒤만 켜짐): 다른 거래소에 먼저 들어온 매수 흐름 → 가족 하나로 셈 · 흐름 자리(B·C)도 채움
//     (A·E 규칙 · D·E 규칙 · F · 기대 ≥ 비용×1.5 · 모든 관문은 그대로 · 증명 전·다시 그림자면 G 는 늘 꺼짐)
export function deskConf(f = {}, fv = null) {
  const on = ['A', 'B', 'C', 'D', 'E', 'G'].filter(k => f[k]);
  const n = fv ? voteMatch(Object.fromEntries(on.map(k => [k, (fv[k] || []).length ? fv[k] : [k]]))) : on.length;
  if (!f.F) return { ok: false, n, why: 'BTC 5분 약함' };
  if (!(f.A || f.E)) return { ok: false, n, why: '자리·눌림 없음 (A·E)' };
  if (!(f.B || f.C || f.G)) return { ok: false, n, why: f.G === undefined ? '체결·호가 없음 (B·C)' : '체결·호가·선행 없음 (B·C·G)' };
  if (!(f.D || f.E)) return { ok: false, n, why: '추세·눌림 없음 (D·E)' };
  if (n < 2) return { ok: false, n, why: '가족 2개 미만' };
  return { ok: true, n, why: '' };
}
// 손절: 구조(매수벽 아래 · 5분 저점 아래) 중 가까운 것 · 최소 폭 위로 · 상한 넘으면 안 삼
export function deskStop({ px, atrPct, sK = DK.s0, swingLow = 0, wallP = 0, sp = 0, rt = 0.2, cap = 1.2 } = {}) {
  if (!(px > 0)) return { no: '가격 모름' };
  const minD = Math.max(DK.minDist, 2 * (sp || 0), rt || 0), c = [];
  if (wallP > 0 && wallP < px) c.push(wallStopPx(wallP, px, atrPct, sK * (atrPct || 0)));
  if (swingLow > 0 && swingLow < px) c.push(swingLow - Math.max(tickOf(swingLow), swingLow * 0.0005));
  const s = c.length ? Math.max(...c) : px * (1 - sK * (atrPct > 0 ? atrPct : 0.5) / 100);
  let d = (px - s) / px * 100;
  if (d < minD) d = minD;
  if (d > cap + 1e-9) return { no: `손절 자리 멂 −${r2(d)}% > ${cap}%`, far: r2(d) };
  return { stopPct: r3(d), src: c.length ? (wallP > 0 && s === c[0] ? 'wall' : 'swing') : 'atr' };
}
// 맞을 확률 추정: 성격 칸 승률 + 데스크 그림자 승률을 공정 확률(손절÷(손절+목표)) 쪽으로 k=20 줄임
//  🔓 v228.44 ② pr = { p, k }: 줄일 곳을 데스크 전체 그림자 적중률로 (p 없으면 본전 승률) · k=8
export function hitEst(prof, rows = [], stopPct, tgtPct, pr = null) {
  const b0 = stopPct / (stopPct + tgtPct), p0 = pr && fin(pr.p) ? pr.p : b0, K = pr && pr.k > 0 ? pr.k : DK.k, pn = prof?.pn > 0 && fin(prof?.p) ? prof.pn : 0, R = rows.filter(r => fin(r.net) && r.fill);
  const w = (pn ? prof.p * pn : 0) + R.filter(r => r.win).length, n = pn + R.length;
  return r3((w + K * p0) / (n + K));
}
export function expNet(p, stopPct, tgtPct, rt) { return r3(tgtPct * p - stopPct * (1 - p) - rt); }

// ── ⑦ 그림자 한 걸음 (순수): sh { at, bid, ask, mk(0 지정가 · 1 바로), s, tg, st:'wait'|'open'|'done' } · tick { px, lo, hi, now, rt, slip }
export function shStep(sh, { px, lo = px, hi = px, now = Date.now(), rt = 0.2, slip = DK.slip0 } = {}) {
  if (!sh || sh.st === 'done') return sh;
  if (sh.st === 'wait') {
    if (sh.mk) { sh.st = 'open'; sh.e = sh.ask; sh.oAt = sh.at; sh.fill = 1; }
    else if (fin(lo) && lo < sh.bid) { sh.st = 'open'; sh.e = sh.bid; sh.oAt = now; sh.fill = 1; } // 매수호가 아래로 체결이 찍혀야 내 주문도 사짐
    else if (now - sh.at >= DK.makerMs) { sh.st = 'done'; sh.fill = 0; sh.net = null; sh.why = '안 사짐'; return sh; }
    else return sh;
    sh.sp = sh.e * (1 - sh.s / 100); sh.tp = sh.e * (1 + sh.tg / 100); sh.arm = sh.e * (1 + DK.beR * sh.s / 100);
    return sh; // 사진 그 순간 체결로 바로 손절·목표를 보지 않음 (다음 걸음부터)
  }
  const done = (x, why) => { sh.st = 'done'; sh.x = x; sh.why = why; sh.net = r3((x / sh.e - 1) * 100 - rt); sh.win = why === 'target' ? 1 : 0; sh.end = now; return sh; };
  if (fin(lo) && lo <= sh.sp) return done(sh.sp * (1 - slip / 100), sh.be ? 'be' : 'stop'); // 🔧 v212 검사: 본전도 시장가 (미끄러짐)
  if (fin(hi) && hi >= sh.tp) return done(sh.tp, 'target');
  if (!sh.be && fin(hi) && hi >= sh.arm) { sh.be = 1; sh.sp = Math.max(sh.sp, sh.e * (1 + rt / 100)); }
  if (now - sh.oAt >= DK.maxMin * 60e3) return done(px * (1 - slip / 100), 'time'); // 🔧 v212 검사: 시간 청산은 시장가 (미끄러짐)
  return sh;
}
// 🔧 v212 검사: 겹치는 줄 묶기 (한 코인 · 30분 안에 시작한 줄은 한 묶음 · 묶음 평균)
export function deskClusters(R = [], gap = DK.clusterMs) {
  const out = []; let c = null;
  for (const r of [...R].sort((a, b) => a.t - b.t)) { if (!c || r.t - c.t >= gap) { c = { t: r.t, sum: 0, k: 0 }; out.push(c); } c.sum += r.net; c.k++; }
  return out.map(x => ({ t: x.t, net: x.sum / x.k, k: x.k }));
}
// 코인 상태 (🔧 v212 대표님: "유진이 사게해 · 절반으로 성적 쌓자"): 바로 🟢 실전 (첫 20번 ×0.5)
//  빼는 건 확실히 손해일 때만: 그 코인이 들어온 뒤 30분 묶음 30개↑ · 평균 + 표준오차 < 0 (t ≤ −1) · 또는 데스크 전체가 같은 규칙으로 확실히 손해 (🎯 v228.26 deskPooled · 증명 못 함 ≠ 손해)
//  (예전 증명 길 '그림자 30 · t ≥ 2 · 🧪 통과'는 대표님 결정으로 씀 안 함 · 손절·한도·잠금·관문·쉼은 그대로)
// 🎯 v228.26 유진 매수 가뭄 고침 (대표님: "유진이 3일째 매수가 없어 · 거래량 늘려"): 데스크 전체 🧪 는 '증명 못 함'(wfTest 'fail' = 뒤 구간 t < 1 등)으로 모든 코인을 끄지 않음
//  전체로 끄는 건 코인 하나와 같은 규칙: 최근 14일 · 코인별 30분 묶음을 합쳐 30묶음↑ · 평균 < 0 · t ≤ −1 (확실히 손해) 일 때만 st 'fail' · 아니면 'ok'(증명 안 됐어도 실전)
export function deskPooled(rows = [], o = {}) {
  const R = (rows || []).filter(r => r && fin(r.net) && fin(r.t) && r.ev !== 0 /* 🚀⑤ */ && !r.wd /* 📏 */), win = o.winMs ?? DK.poolWinMs;
  const end = fin(o.now) ? o.now : R.reduce((a, r) => Math.max(a, r.t), 0), by = new Map();
  for (const r of R) if (!(r.t < end - win)) (by.get(r.m) || by.set(r.m, []).get(r.m)).push(r);
  const C = []; for (const L of by.values()) C.push(...deskClusters(L));
  const st = statA(aggSum(C.map(c => [1, c.net, c.net * c.net])));
  if (st.n >= DK.minRows && fin(st.t) && st.t <= -1 && st.m < 0) return { st: 'fail', n: st.n, m: st.m, t: st.t, why: `최근 14일 ${st.n}묶음 평균 ${st.m}% (확실히 손해)` };
  return { st: 'ok', n: st.n, m: st.m, t: st.t, why: st.n ? `최근 14일 ${st.n}묶음 평균 ${st.m}% (증명 안 됐어도 실전)` : '기록 쌓는 중' };
}
// 📚 v228.38 bt: btCtx 결과 (봉 증명 · 절반 무게) → 데스크 전체 ⛔ 로만 꺼진 코인을 살림 (코인 자기 ⛔·진짜 손해는 그대로)
export function coinProof(rows = [], m, pooled = null, since = 0, bt = null) {
  const R = rows.filter(r => r.m === m && fin(r.net) && fin(r.t) && r.ev !== 0 /* 🚀⑤ 기대 관문 전 그림자는 증명에 안 셈 */ && !r.wd /* 📏 넓은 손절 그림자도 안 셈 (예전 1.2% 기준 그대로) */ && !(r.t <= (since || 0))), C = deskClusters(R), st = statA(aggSum(C.map(r => [1, r.net, r.net * r.net])));
  if (st.n >= DK.minRows && fin(st.t) && st.t <= -1) return { live: false, n: st.n, m: st.m, t: st.t, why: `⛔ 기록 ${st.n}묶음 평균 ${st.m}% (확실히 손해)` };
  const v = pooled || deskPooled(rows);
  if (v.st === 'fail') {
    if (bt) { const c = btCredit({ own: st, bt, pm: bt.pm, minRows: DK.minRows, liveSum: bt.liveSum }); if (c.ok) return { live: true, bt: 1, nb: c.nb, n: st.n, m: st.m, t: st.t, why: `🟢 실전 · ${c.why}` }; }
    return { live: false, n: st.n, m: st.m, t: st.t, why: `⛔ 데스크 전체 🧪 ${v.why}` };
  }
  return { live: true, n: st.n, m: st.m, t: st.t, why: st.n ? `🟢 실전 · 기록 ${st.n}묶음 평균 ${st.m}%` : '🟢 실전 (기록 쌓는 중)' };
}
// 🟡 시험 자격 (🟢 실전 아닌 코인만 씀): 그 코인 since 뒤 30분 묶음 (coinProof 와 같은 줄) · 고르기와 같은 줄인 점수 (coinEvidence → deskShrink · 풀 평균 ds.pm · k=20)
export function trialCoin({ rows = [], trades = [], ds = {}, m, st = null } = {}) {
  const R = rows.filter(r => r.m === m && fin(r.net) && fin(r.t) && !r.wd /* 📏 */ && !(r.t <= (ds.since?.[m] || 0))), own = ownStat(deskClusters(R));
  let sh = null; try { sh = deskShrink(coinEvidence(m, rows, trades, st), fin(ds.pm) ? ds.pm : 0); } catch { sh = null; }
  return { ...trialElig({ own, sh, banned: deskBanOf(ds, rows, m) }), n: own.n, t: own.t, s: sh?.s ?? null };
}
// ⛔ 뺀 코인 (목록에서 빠졌다 다시 들어와도 남음): 저장된 ds.ban · 또는 전체 기록(since 없이)이 ⛔ → 이유 '' 이면 아님
//  🔧 v226.19 묶음: ⛔ helper 하나 (deskswap 이 다시 내보냄) · ds.ban 도 빠진 지 DK.sinceKeepMs(30일) 지나면 since 와 같이 지움 (deskSince)
export function deskBanOf(ds = {}, rows = [], m) {
  const b = ds?.ban?.[m]; if (b) return b.why || '⛔';
  try { const p = coinProof(rows, m, null, 0); if (!p.live && p.n >= DK.minRows && fin(p.t) && p.t <= -1) return p.why; } catch { /* 모름 */ }
  return '';
}
// 지금 ⛔ 인 데스크 코인을 ds.ban 에 남김 (since 뒤 기록 기준 · 바뀌었으면 true)
export function deskBanKeep(ds, rows = [], now = Date.now()) {
  let ch = false;
  for (const m of ds?.coins || []) {
    if (ds.ban?.[m]) continue;
    try { const p = coinProof(rows, m, null, ds.since?.[m] || 0); if (!p.live && p.n >= DK.minRows && fin(p.t) && p.t <= -1) { (ds.ban ||= {})[m] = { t: now, why: p.why }; ch = true; } } catch { /* 다음 */ }
  }
  return ch;
}
// 쉼 (🔥 v219 예전 급등 거래 t.hot 은 안 셈 · 하준 몫): 진 뒤 15분 · 오늘 연속 3번 짐 → 30분 · 최근 실전 15번(5번↑) 합계 < 0 → 3일 · 없으면 null
export function coinRest(trades = [], m, now = Date.now(), mode = null) {
  const T = trades.filter(t => t?.via === 'desk' && !t.hot && t.market === m && !t.gone && fin(t.pct) && (!mode || t.mode === mode)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!T.length) return null;
  const last = T.at(-1), la = Date.parse(last.at);
  // 🚀④ 진 뒤 15분 · 오늘 연속 3번 → 30분 쉼은 그대로 (3일 쉼과 같이 걸리면 also 로 남김 → 맛보기가 이 쉼을 못 넘음)
  const D = T.filter(t => kstDay(Date.parse(t.at)) === kstDay(now));
  const short = D.length >= DK.stopsDay && D.slice(-DK.stopsDay).every(t => t.pct < 0) && now - la < DK.lossMs ? { until: la + DK.lossMs, why: `오늘 연속 ${DK.stopsDay}번 손절 → 30분 쉼`, kind: 'day' } /* 🚫 v228.240 오늘 끝까지 → 30분 (대표님) */
    : last.pct < 0 && now - la < DK.coolMs ? { until: la + DK.coolMs, why: '손절 뒤 15분 쉼', kind: 'cool' } : null;
  // 🚀④ 3일 쉼은 원래 매수만 셈 (완화 매수 t.dk.loose 는 안 셈 · 완화는 자기 되돌리기가 따로 있음) · 3일 쉼 동안엔 🧪 맛보기 ×0.5 (deskRestNo)
  const X = T.filter(t => !t.dk?.loose), L = X.slice(-DK.liveN), sum = L.reduce((a, t) => a + t.pct, 0), lx = L.length ? Date.parse(L.at(-1).at) : 0;
  if (L.length >= DK.liveMin && sum < 0 && now < lx + DK.restMs) return { until: lx + DK.restMs, why: `최근 실전 ${L.length}번 합계 ${r2(sum)}% → 3일 쉼`, kind: '3d', ...(short ? { also: short } : {}) };
  return short;
}
// 🔧 v212 크기: 첫 20번 ×0.5 → 그 뒤 최근 20번(비용 뺀 %) 합계 ≥ 0 이면 ×1 · 아니면 ×0.5 그대로
//  🎯 v226.31 고침 1: 원래 규칙 매수만 셈 (완화 매수 t.dk.loose 는 졸업·크기에 안 섞음 · 완화 매수 크기는 이 값 × 0.5)
export function deskSizeK(trades = [], m, mode = null) {
  const T = trades.filter(t => t?.via === 'desk' && !t.hot && !t.dk?.loose && t.market === m && !t.gone && fin(t.pct) && (!mode || t.mode === mode));
  if (T.length < DK.halfN) return DK.half;
  return T.slice(-DK.halfN).reduce((a, t) => a + t.pct, 0) >= 0 ? 1 : DK.half;
}
// 이 코인 실전 몇 번째 (크기 ×0.5)
export const liveCount = (trades = [], m, mode = null) => trades.filter(t => t?.via === 'desk' && !t.hot && !t.dk?.loose /* 🎯 v226.31 고침 1 */ && t.market === m && !t.gone && (!mode || t.mode === mode)).length;

// ── 저장 ──────────────────────────────────────────────────────────────────
export function dkLoad() { try { const v = load(DK.key, null); return v && Array.isArray(v.rows) ? v : { rows: [], open: [] }; } catch { return { rows: [], open: [] }; } }
// 🔧 v228.31 검사: 🚀⑤ 관문 전 그림자(ev:0)는 따로 셈 → 진짜 그림자(열린 90 · 끝난 1500) 자리를 안 뺏음 (순서는 그대로)
export function evSplitCap(arr = [], n, n0) {
  const a = Array.isArray(arr) ? arr : [], real = a.filter(x => x?.ev !== 0), z = a.filter(x => x?.ev === 0);
  if (real.length <= n && z.length <= n0) return a;
  const keep = new Set([...real.slice(-n), ...z.slice(-n0)]); return a.filter(x => keep.has(x));
}
export function dkSave(v) { try { v.rows = evSplitCap(v.rows, DK.keep, AL.AI.ev.rowKeep); v.open = evSplitCap(v.open || [], DK.openMax, AL.AI.ev.openMax); if (v.trows) v.trows = v.trows.slice(-DX.ftKeep); if (v.topen) v.topen = topenTrim(v.topen); if (v.lrows) v.lrows = v.lrows.slice(-DK.keep); if (v.lopen) v.lopen = v.lopen.slice(-DK.openMax); if (v.i4rows) v.i4rows = v.i4rows.slice(-I4.keep); if (v.i4open) v.i4open = v.i4open.slice(-I4.openMax); /* 📊 v228.70 */ /* 🎯 v226.31 완화 그림자 */ save(DK.key, v); } catch { /* 기록만 */ } return v; }
export function dsLoad() { try { const v = load(DK.stKey, null); return v && typeof v === 'object' && Array.isArray(v.coins) ? v : { coins: [], pins: [], prof: {}, cand: [], days: {}, selAt: 0, hist: [] }; } catch { return { coins: [], pins: [], prof: {}, cand: [], days: {}, selAt: 0, hist: [] }; } }
export function dsSave(v) {
  try {
    const ks = Object.keys(v.days || {}).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - DK.dayKeep))) delete v.days[k];
    v.hist = (v.hist || []).slice(-20); save(DK.stKey, v);
  } catch { /* 기록만 */ }
  return v;
}
const dayBump = (ds, k, now = Date.now(), by = 1) => { const d = ((ds.days ||= {})[kstDay(now)] ||= { sig: 0, sh: 0, buy: 0 }); d[k] = (d[k] || 0) + by; };

// 화면 줄 (📋 현황판)
export function deskBoardText(cfg = {}, ds = dsLoad(), v = dkLoad(), trades = []) {
  const md = deskModeOf(cfg);
  if (md === 'off') return '🎯 전담 데스크(유진): ⚙ 끔';
  const now = Date.now(), pooled = deskPooled(v.rows), P = ds.coins.map(m => coinProof(v.rows, m, pooled, ds.since?.[m] || 0, btCtx({ cfg, ds, m, now, trades }))), live = P.filter(p => p.live).length, btN = P.filter(p => p.bt).length, today = ds.days?.[kstDay(Date.now())] || {};
  const tt = trades.filter(t => t.via === 'desk' && !t.hot && kstDay(Date.parse(t.at)) === kstDay(Date.now()) && !t.gone);
  return `🎯 전담 데스크(유진): 코인 ${ds.coins.length}개 (🟢 실전 ${live}${btN ? ` · bt ${btN}` : ''}) · 오늘 신호 ${today.sig || 0} · 그림자 ${today.sh || 0} · 실전 ${tt.length}번 ${tt.length ? `${r2(tt.reduce((a, t) => a + (t.pct || 0), 0))}%` : ''}${md === 'shadow' ? ' · ⚙ 그림자만' : ''}`.trim();
}

// ── 🟢 v224 유진 작동 불빛 · 왜 아직 안 샀나 (보기만 · 셈만 더함 · 매수 판단은 하나도 안 바뀜) ──
export const FU_ST = Object.freeze(['sig', 'cf', 'ev', 'gate', 'buy']);
export const FU_KO = Object.freeze({ sig: '자리 신호', cf: '가족 합의 통과', ev: '기대≥비용 기준', gate: '관문 통과', buy: '실전 매수' });
// 🔧 v224 검사: 이유 묶음 이름 (숫자가 달라도 한 칸 · 원문은 마지막 거절에만)
export function fuKey(why = '') {
  const w = String(why);
  if (/^가족 부족/.test(w)) return w.replace(/[−-]?\d+(\.\d+)?%?/g, 'n').slice(0, 40);
  if (/^기대 .*<.*%/.test(w)) return '기대가 비용 기준보다 작음';
  if (/^값이 움직임/.test(w)) return '값이 움직임';
  if (/^이 코인 뺌/.test(w)) return '이 코인 뺌 (기록이 손해)';
  if (/^주문 길: /.test(w)) return `주문 길: ${w.slice(6).replace(/\s*\(.*$/, '').replace(/[−-]?\d+(\.\d+)?%?/g, 'n')}`.slice(0, 40);
  return w.replace(/\s*\(.*\)\s*$/, '').replace(/[−-]?\d+(\.\d+)?%?/g, 'n').slice(0, 40) || w.slice(0, 40);
}
// 오늘 칸에 셈 하나 (kind: FU_ST 중 하나 · why: 막힌 이유 · 이유 묶음은 12개까지 · 넘으면 '기타')
export function fuBump(ds, kind, why = '', m = '', now = Date.now()) {
  const d = ((ds.days ||= {})[kstDay(now)] ||= { sig: 0, sh: 0, buy: 0 }), f = (d.fu ||= { n: {}, w: {} });
  if (kind) { f.n[kind] = (f.n[kind] || 0) + 1; if (kind === 'sig') f.sigAt = now; }
  if (why) { let k = fuKey(why); if (!(k in f.w) && Object.keys(f.w).length >= 12) k = '기타'; f.w[k] = (f.w[k] || 0) + 1; f.last = { at: now, m: m || '', why: String(why).slice(0, 60) }; }
  return f;
}
// 작동 불빛: s = { now, running, ro, deskMode, mode, phase, beatAt, tickAt, coins, kill, brake, autoBuy, warnNo, proofFail, liveN, trialN, trialNo, wideNo, restN, dataFresh, capNo, codeNo }
//  → { k: 'g'|'y'|'r', t: '🟢 작동 중 · 코인 15 감시' }
export function deskLight(s = {}) {
  const now = s.now ?? Date.now(), n = s.coins || 0, age = s.beatAt > 0 ? now - s.beatAt : Infinity;
  const R = t => ({ k: 'r', t: `🔴 멈춤 · ${t}` }), Y = (w, t) => ({ k: 'y', t: `🟡 ${w} · ${t}` });
  if (!s.running) return R('근무 시작 전 (▶ 근무 시작을 눌러야 일함)');
  if (s.ro) return R('보기만 창 (다른 창이 매매 중)');
  if (s.deskMode === 'off') return R('⚙ 전담 데스크 꺼짐');
  if (s.mode === 'hand') return R('직접 주문 모드는 유진이 안 씀');
  if (s.phase === 'off') return Y('쉼', '근무 시간 아님');
  if (age > 120e3) return R(s.beatAt > 0 ? `유진이 ${Math.round(age / 60e3)}분째 안 돎 (화면이 꺼졌나요?)` : '아직 한 번도 안 돎');
  if (age > 30e3) return Y('준비 중', `마지막 확인 ${Math.round(age / 1e3)}초 전`);
  if (s.tickAt > 0 && now - s.tickAt > 120e3) return Y('준비 중', `5초 점검이 멈춤 (${Math.round((now - s.tickAt) / 60e3)}분째)`); // 🔧 v224 검사: 1초 판단만 돌고 코인·봉 갱신이 멈춤
  if (!n) return Y('준비 중', '코인 고르는 중');
  if (s.deskMode === 'shadow') return Y('그림자만', `코인 ${n} 감시 (⚙ 그림자만 · 실제로 안 삼)`);
  if (s.kill) return Y('쉼', '⏸ 새 매수 멈춤');
  if (s.brake) return Y('쉼', '서킷 브레이커 (매수 중단)');
  if (!s.autoBuy) return Y('그림자만', '자동 매수 아님 (⚡ 오토 또는 스캘핑을 켜야 삼)');
  if (s.phase && s.phase !== 'trade') return Y('쉼', '새 매수 시간 아님');
  if (s.warnNo) return Y('준비 중', `${s.warnNo} → 안 삼`);
  if (s.proofFail) return Y('그림자만', s.proofFail);
  if (s.liveN === 0 && !(s.trialN > 0)) return Y('그림자만', `코인 ${n}개 모두 뺌 (기록이 확실히 손해)${s.trialNo ? ` · ${s.trialNo}` : ''}`);
  if (s.restN - (s.probeN || 0) >= n) return Y('쉼', `코인 ${n}개 모두 쉬는 중`);
  if (s.capNo) return Y('쉼', s.capNo);
  if (s.codeNo) return Y('못 삼', s.codeNo); // 🔧 v224 검사: 코드 매수 관문이 코인 모두를 막음
  if (s.dataFresh === false) return Y('준비 중', '시세·호가가 안 들어옴');
  return { k: 'g', t: `🟢 작동 중 · 코인 ${n} 감시${fin(s.liveN) && s.liveN < n ? ` (실전 ${s.liveN}${s.trialN > 0 ? ` · 🟡 시험 ${s.trialN}` : ''})` : ''}${s.trialNo ? ` · ${s.trialNo}` : ''}${s.wideNo ? ` · ${s.wideNo}` : ''}${s.restN > 0 ? ` · 😴 쉼 ${s.restN}${s.probeN ? ` (🧪 맛보기 ${s.probeN})` : ''}` : ''}` }; // 🚀④ 쉼을 불빛에
}
// 왜 아직 안 샀나 (오늘): 깔때기 수 · 막힌 이유 위 3개 · 마지막 신호 · 마지막 거절
export function deskWhy(ds = {}, now = Date.now()) {
  const f = ds.days?.[kstDay(now)]?.fu || { n: {}, w: {} }, ago = t => (t > 0 ? `${Math.max(0, Math.round((now - t) / 60e3))}분 전` : '');
  return {
    n: Object.fromEntries(FU_ST.map(k => [k, f.n?.[k] || 0])),
    top: Object.entries(f.w || {}).sort((a, b) => b[1] - a[1]).slice(0, 3),
    sigAt: f.sigAt || 0, sigAgo: ago(f.sigAt), last: f.last ? { ...f.last, ago: ago(f.last.at) } : null,
  };
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
const sleep0 = () => new Promise(r => setTimeout(r, 0));
export const methods = {
  ...ysMethods, // 🛑 v228.47 ysPlan · ysOpen · ysTick · ysBought · ysLive
  deskOn() { return deskModeOf(this.cfg) !== 'off' && this.cfg?.mode !== 'hand'; },
  // 🟢 v224 유진 작동 불빛 (3초 메모 · 보기만 · 요청 0)
  deskLightNow(now = Date.now()) {
    if (this.dkLt && now - this.dkLt.at < 3000 && now >= this.dkLt.at) return this.dkLt.v;
    let v;
    try {
      const ds = this.deskS(), coins = ds.coins || [], rows = this.deskL().rows || [];
      let ph = null; try { ph = this.ph?.()?.phase ?? null; } catch { ph = null; }
      let tr = []; try { tr = J.trades(); } catch { tr = []; }
      const pooled = deskPooled(rows); // 🔧 v224 검사: 한 번만 계산 · 🎯 v228.26 확실히 손해일 때만 전체 ⛔
      const P = coins.map(m => coinProof(rows, m, pooled, ds.since?.[m] || 0, this.deskBtFor(m, now, tr))), liveN = P.filter(p => p.live).length;
      // 🟡 시험 매수: 🟢 아닌 코인 중 시험 되는 코인 수 · 시험 쉼(자동 되돌리기) 이유
      let trialN = 0, trialNo = '';
      if (liveN < coins.length && deskModeOf(this.cfg) === 'auto') { try { const z = this.deskTrialLive(now); if (!z.live) trialNo = z.md === 'off' ? '' : z.why; else { trialNo = trialCapNo(ds, now); /* 🟡 고침: 하루 6번 다 썼으면 그 이유를 불빛에 */ trialN = trialNo ? 0 : coins.filter((m, i) => !P[i].live && this.deskTrialOk(m, now).ok).length; } } catch { trialN = 0; } }
      let famN = 0; if (liveN < coins.length && deskModeOf(this.cfg) === 'auto' && deskFamOf(this.cfg) === 'on') { try { const z = this.deskFamState(now); famN = Object.keys(z.proof).filter(k => z.proof[k]?.ok && !z.off?.[k]).length; } catch { famN = 0; } } // 🟢 v228.68 열린 종류가 있으면 🟢 아닌 코인도 살 수 있음
      const pf = coins.length && !liveN && !trialN && !famN ? (P.find(p => /데스크 전체/.test(p.why))?.why || '') : '';
      const rests = coins.map(m => [m, coinRest(tr, m, now, this.cfg?.mode)]).filter(([, r]) => r), restN = rests.length;
      const probeN = rests.filter(([m, r]) => r.kind === '3d' && !r.also && AL.probeOk(this.cfg || {}, 'desk', m, now).ok).length; // 🚀④
      let dataAt = 0; for (const m of coins) dataAt = Math.max(dataAt, this.dkBk?.[m]?.at || 0, this.dkFl?.[m]?.at?.(-1)?.t || 0);
      const mx = this.deskMaxNow(now), held = (this.st?.positions || []).filter(p => p.via === 'desk' && !p.dk?.hot).length; // 📦 자리 쉼이면 5
      const capNo = held >= mx ? `유진 보유 ${mx}개 다 참` : (this.st?.day?.desk || 0) >= DK.maxDay ? `오늘 ${DK.maxDay}번 다 씀` : '';
      const wn = this.deskWarnNo('', now);
      let brake = false; try { brake = ['constrained', 'stopped'].includes(this.brakeLevel); } catch { brake = false; }
      const s = { now, running: !!this.timer, ro: this.deskRO(), deskMode: deskModeOf(this.cfg), mode: this.cfg?.mode, phase: ph, beatAt: Math.max(this.dkTickAt || 0, this.dkFastAt || 0), tickAt: this.dkTickAt || 0, coins: coins.length,
        kill: !!this.st?.kill, brake, autoBuy: !!(this.autoOn || this.scalpAuto), warnNo: /못 읽음/.test(wn) ? wn : '', proofFail: pf ? `${pf}${trialNo ? ` · ${trialNo}` : ''}` : '', liveN, trialN, trialNo, wideNo: (() => { try { const z = this.deskWideLive(now); return !z.live ? (z.md === 'auto' ? z.why : '') : wideCapNo(ds, now); } catch { return ''; } })() /* 📏 자동 되돌림 → 불빛에 */, restN, probeN, capNo, dataFresh: coins.length ? now - dataAt <= 60e3 : true };
      v = deskLight(s);
      if (v.k === 'g') { s.codeNo = this.deskCodeNo(coins, now); if (s.codeNo) v = deskLight(s); }
    } catch (e) { v = { k: 'y', t: `🟡 확인 못 함 · ${String(e?.message || e).slice(0, 40)}` }; }
    this.dkLt = { at: now, v };
    return v;
  },
  // 🔧 v224 검사: 코드 매수 관문(codeNo)이 코인 모두를 막으면 가장 많은 이유 ('' 이면 하나라도 됨 · 10초 메모 · 보기만)
  //  잠깐 막는 이유(이미 보유·다른 매수 중·회의 중·결재 대기)는 빼고 봄 · block 이 쓰는 macroHit·protHit 은 되돌림
  deskCodeNo(coins = [], now = Date.now()) {
    if (this.dkLtNo && now - this.dkLtNo.at < 10e3 && now >= this.dkLtNo.at) return this.dkLtNo.v;
    let v = '';
    if (coins.length && typeof this.codeNo === 'function') {
      const mh = this.macroHit, phh = this.protHit, cnt = {};
      let ok = false;
      try {
        for (const m of coins) {
          let w = ''; try { w = this.codeNo(m, now, 'desk', { trial: 1 }) || ''; /* 🟡 시험 되는 코인도 '됨' */ } catch (e) { w = `확인 실패: ${e?.message || e}`; }
          if (!w || /이미 보유|다른 .*중|회의 중|회의·선발대|결재·매수 대기|사는 중인 코인|회의가 방금|재회의/.test(w)) { ok = true; break; }
          cnt[w] = (cnt[w] || 0) + 1;
        }
      } finally { this.macroHit = mh; this.protHit = phh; }
      if (!ok) v = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    }
    this.dkLtNo = { at: now, v };
    return v;
  },
  deskBoard(now = Date.now()) { let tr = []; try { tr = J.trades().filter(t => t.mode === this.cfg?.mode); } catch { tr = []; } return deskBoardText(this.cfg, this.deskS(), this.deskL(), tr); },
  deskS() { return (this.dkS ||= dsLoad()); },
  deskL() { return (this.dkL ||= dkLoad()); },
  deskCoins() { try { return this.deskOn() ? (this.deskAll ? this.deskAll() : this.deskS().coins.slice()) : []; } catch { return []; } }, // 🔥 v213 급등 자리 포함
  // 실시간 구독에 넣을 코인 (보유 다음 · BTC 포함은 realtime 이)
  deskCodes() { return this.deskCoins(); },
  // 1년 차트 받을 목록에 (보유 다음)
  deskWant() { return this.deskCoins(); },
  // 실시간 체결 한 건: 넣기만 (계산 없음)
  deskSee(t, now = Date.now()) {
    try {
      const m = t?.market; if (!m) return;
      if (m === 'KRW-BTC') { const b = (this.dkBtc ||= []); if (!b.length || now - b.at(-1).t >= 5e3) { b.push({ t: now, p: +t.price }); if (b.length > 200) b.splice(0, 100); } }
      const set = (this.dkSet ||= new Set()); if (!set.has(m) && !this.dkFx?.has(m)) return; // 🌒 v213 후보도 (넣기만)
      const px = +t.price, vol = +t.vol || 0, f = ((this.dkFl ||= {})[m] ||= []);
      if (vol > 0) { f.push({ t: t.at || now, v: px * vol, b: t.ab === 'BID' ? 1 : t.ab === 'ASK' ? 0 : -1, p: px }); if (f.length > 3000) f.splice(0, 1500); }
      const x = ((this.dkPx ||= {})[m] ||= { lo: px, hi: px }); if (px < x.lo) x.lo = px; if (px > x.hi) x.hi = px;
    } catch { /* 기록만 */ }
  },
  // 실시간 호가 한 건 (넣기만)
  deskBook(b) { try { if ((this.dkSet ||= new Set()).has(b?.market) || this.dkFx?.has(b?.market)) { const at = b.at || Date.now(); (this.dkBk ||= {})[b.market] = { units: b.units, at }; this.deskBkH(b.market, b.units, at); } } catch { /* 기록만 */ } },
  // 🎯 v212 호가 흐름 기록 (🌊 OFI · ⚖ 쏠림 기술용 · 0.9초에 한 장 · 150장)
  deskBkH(m, units, at = Date.now()) { const h = ((this.dkBkH ||= {})[m] ||= []); if (h.length && at - h.at(-1).at < DX.bkGap) return; h.push({ at, units: (units || []).slice(0, 5) }); if (h.length > DX.bkKeep) h.splice(0, h.length - DX.bkKeep); },
  // 대표님 📌 고정 · 풀기
  //  🔧 v212 검사: 유의 목록을 못 읽었거나 유의·스테이블 코인 · 아는 호가 차이 > 0.1% 면 안 넣음
  deskPin(m, on = true, now = Date.now()) {
    const ds = this.deskS();
    if (on) {
      const no = this.deskWarnNo(m, now) || (isStable(m) ? '스테이블 코인' : '') || (() => { const b = bookNow(m, now); const a = +b?.ask, d = +b?.bid; return a > 0 && d > 0 && (a - d) / ((a + d) / 2) * 100 > DK.spMax + 1e-9 ? `호가 차이 > ${DK.spMax}%` : ''; })();
      if (no) { this.ui?.say?.('DESK', `📌 ${nm(m)} 고정 안 함 (${no})`); return ds.pins || []; }
    }
    ds.pins = (ds.pins || []).filter(x => x !== m); if (on) ds.pins.push(m);
    if (on && !ds.coins.includes(m)) { const out = ds.coins.slice(DK.n - 1); ds.coins = [m, ...ds.coins].slice(0, DK.n); this.deskSince(ds, [m], out, now); }
    this.deskSaveS(ds); this.dkSet = new Set(ds.coins); try { this.liveSync?.(); } catch { /* 다음 */ } return ds.pins;
  },
  // 🔧 v212 검사: 코인이 들어온 때(since · 증명은 그 뒤 줄로만) · 빠지면 지움 · 기술 목록 고정도 새로
  //  🔧 v226.16 빠져도 들어온 때(since)는 남김 → 다시 들어와도 예전 기록(⛔ 확실히 손해)이 그대로 (호가 한 번 넓어져 빠졌다 오면 바로 🟢 실전 되던 것)
  //   빠진 지 DK.sinceKeepMs(30일) 넘은 코인만 지움 (ds.gone = 빠진 때)
  deskSince(ds, ins = [], outs = [], now = Date.now()) {
    ds.since ||= {}; ds.tlock ||= {}; ds.gone ||= {};
    for (const m of ins) { if (!(ds.since[m] > 0)) ds.since[m] = now; delete ds.gone[m]; delete ds.tlock[m]; }
    for (const m of outs) { if (!(ds.gone[m] > 0)) ds.gone[m] = now; delete ds.tlock[m]; }
    for (const [m, at] of Object.entries(ds.gone)) if (now - at > DK.sinceKeepMs) { delete ds.gone[m]; if (!ds.coins?.includes(m)) { delete ds.since[m]; if (ds.ban) delete ds.ban[m]; } } // 🔧 v226.19 묶음: 저장된 ⛔(ds.ban)도 같은 수명
    if (this.deskGc) { this.deskGc(); return; } // 🔥🌒 v213 급등 자리·후보 그림자 코인은 남김
    for (const k of ['dkFl', 'dkC', 'dkBk', 'dkBkH', 'dkPx']) { const o = this[k]; if (o && typeof o === 'object') for (const x of Object.keys(o)) if (!ds.coins.includes(x)) delete o[x]; }
  },
  // 🔧 v212 검사: 빗썸 유의 목록 (2분마다 읽어 둠) → '' | 못 읽음 | 유의 종목
  deskWarnNo(m, now = Date.now()) {
    const w = this.dkWarn;
    if (!w || !(now - w.at <= DK.warnMax)) return '빗썸 유의 목록을 못 읽음';
    return w.set.has(m) ? '빗썸 유의 종목' : '';
  },
  async deskWarnLoad(now = Date.now(), force = false) {
    if (!force && this.dkWarn && now - this.dkWarn.at < DK.warnMs) return this.dkWarn;
    if (!this.api?.warnings) return this.dkWarn || null;
    let ws = null; try { ws = warnNote(await this.api.warnings(), now); } catch { ws = null; } // 🩹 v226.15 유의 기억도 갱신
    if (Array.isArray(ws)) this.dkWarn = { at: now, set: new Set(ws.map(w => w?.market).filter(Boolean)) };
    return this.dkWarn || null;
  },
  deskRO() { try { return !!this.roOn || roWatch(); } catch { return !!this.roOn; } },
  deskSaveS(ds = this.deskS()) { if (this.deskRO()) return ds; return dsSave(ds); },
  // 🔧 v212 검사: 데스크 기록은 묶어서 30초에 한 번 (큰 저장소) · 보기만 창은 안 씀
  deskLogSave(now = Date.now(), force = false) {
    if (this.deskRO()) { this.dkLogDirty = false; return false; }
    this.dkLogDirty = true;
    if (!force && now - (this.dkLogAt || 0) < DK.saveMs) return false;
    this.dkLogAt = now; this.dkLogDirty = false; dkSave(this.deskL()); return true;
  },
  deskPins() { const ds = this.deskS(), cf = Array.isArray(this.cfg?.deskCoins) ? this.cfg.deskCoins.map(c => (/^KRW-/.test(c) ? c : `KRW-${String(c).toUpperCase()}`)) : []; return [...new Set([...(ds.pins || []), ...cf])]; },
  // 🧠 v228.70 빈 데스크 자리 (점수 신호 순서용 · 진짜 막기는 deskNo)
  deskSlots() { return Math.max(0, deskMaxOf(this.cfg) - (this.openAll?.() || this.st?.positions || []).filter(p => p.via === 'desk' && !p.dk?.hot).length); },
  // codeNo 의 데스크 몫 ('' 이면 됨)
  deskNo(m, now = Date.now(), o = {}) {
    const md = deskModeOf(this.cfg);
    if (md !== 'auto') return md === 'off' ? '전담 데스크 꺼짐' : '전담 데스크 그림자만';
    { const all = this.deskAll ? this.deskAll() : null; if (all && !all.includes(m) && (all.length || this.dkFx?.has(m))) return '전담 코인 아님 (🌒 후보는 기록만)'; } // 🌒 v213 후보 코인은 절대 안 삼 (정규 15 · 🔥 만)
    { const mx = this.deskMaxNow(now); if (!o.add /* ➕ v228.62 가진 코인 더 사기는 보유 수 안 늘어남 */ && (this.openAll?.() || this.st.positions || []).filter(p => p.via === 'desk' && !p.dk?.hot).length >= mx) /* 🔥 v219 예전 급등 보유는 하준 몫 */ return `전담 데스크 보유는 ${mx}개까지${mx < deskMaxOf(this.cfg) ? ' (📦 6번째↑ 자리 손해 → 3일 5개)' : ''}`; }
    if ((this.st.day?.desk || 0) >= DK.maxDay) return `오늘 전담 데스크 매수 ${DK.maxDay}번을 다 씀`;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    { const rn = this.deskRestNo(tr, m, now); if (rn) return rn; } // 🚀④ 3일 쉼 → 🧪 맛보기 (하루 2번 · ×0.5)
    const p = coinProof(this.deskL().rows, m, null, this.deskS().since?.[m] || 0, this.deskBtFor(m, now, tr));
    if (o.sc) { const sb = this.scBanNo?.(m, now) || deskBanOf(this.deskS(), this.deskL().rows, m); if (sb) return `🧠 이 코인 뺌 (${sb})`; } // 🧠 v228.70 점수 매수: 코인 자기 기록 손해(⛔ 포함)면 안 삼
    const own = !p.live && p.n >= DK.minRows && fin(p.t) && p.t <= -1; // 코인 자기 ⛔ (데스크 전체 ⛔ 아님)
    if (!p.live && !(o.sc && !own)) { const z = o.trial ? this.deskTrialOk(m, now, true) : o.fam ? this.deskFamOk(m, o.fam, now, true) /* 🟢 v228.68 종류 증명: 주문 바로 전에 다시 봄 */ : null; if (!z?.ok) return `이 코인 뺌 (${p.why})${z?.why ? ` · ${o.fam && !o.trial ? '🟢 종류 증명 아님' : '🟡 시험 아님'}: ${z.why}` : ''}`; } // 🟡 시험 매수: 주문 바로 전에 자격·하루 6번·자동 되돌리기 다시 봄 · 🧠 점수 매수는 데스크 전체 ⛔ 만 넘음

    const wn = this.deskWarnNo(m, now); if (wn) return wn; // 🔧 v212 검사: 새로 유의 지정된 코인 · 목록을 못 읽으면 안 삼
    return '';
  },
  // 🚀④ 쉼 이유 ('' = 삼) · 3일 쉼이면 🧪 맛보기 (⚙ restProbe · 코인마다 하루 2번 · 맛보기 손해면 3일 끔) · 15분·오늘 쉼은 그대로
  deskRestNo(tr, m, now = Date.now()) {
    const r = coinRest(tr, m, now, this.cfg?.mode); if (!r) return '';
    if (r.also) return `😴 ${r.also.why}`;
    if (r.kind === '3d') { const pk = AL.probeOk(this.cfg || {}, 'desk', m, now); if (pk.ok) return ''; return `😴 ${r.why} (${pk.why})`; }
    return `😴 ${r.why}`;
  },
  // 틱마다 (5초 · 기다리지 않음): 고르기 · 성격 · 봉 · 1초 판단 시계
  async deskTick(now = Date.now()) {
    try { if (this.ph?.().phase === 'off') return null; } catch { /* 시간 모름: 그대로 */ } // 쉬는 시간엔 받기 안 함
    if (!this.deskOn() || this.roOn || this.dkBusyT) { if (!this.deskOn() && this.dkIv) { clearInterval(this.dkIv); this.dkIv = null; } return null; }
    this.dkBusyT = true; this.dkTickAt = now; // 🟢 v224 작동 불빛 (마지막으로 돈 때)
    try {
      const ds = this.deskS();
      this.dkSet = new Set(this.deskAll ? this.deskAll() : ds.coins);
      { const miss = [...this.dkSet].filter(m => !(ds.since?.[m] > 0)); if (miss.length) { this.deskSince(ds, miss, [], now); this.deskSaveS(ds); } } // 🔧 v212 검사: 들어온 때 모르는 코인은 지금부터 증명
      await this.deskWarnLoad(now).catch(() => null);
      if (!this.dkIv && typeof setInterval === 'function') { this.dkIv = setInterval(() => { try { if (!this.timer || !this.deskOn()) { clearInterval(this.dkIv); this.dkIv = null; return; } this.deskFast(); } catch { /* 다음 초 */ } }, DK.evalMs); this.dkIv?.unref?.(); }
      if ((selDue(ds.selAt, now) || (ds.coins?.length && ds.selN !== DK.n)) && now - (this.dkSelTry || 0) > 10 * 60e3) { /* 🎯 v226.24 코인 수가 바뀌면(10 → 15) 6시간 안 기다리고 한 번 다시 고름 (지키던 코인 그대로 · 빈자리만 채움) */ this.dkSelTry = now; await this.deskSelect(now).catch(() => null); }
      try { this.deskSwapTick?.(now); } catch { /* 🎯 v226.19 1시간 교체 (⚙ deskSwap · 🎯 v226.24 기본 자동) */ }
      await this.deskBars(now).catch(() => null);
      await this.deskBookPoll(now).catch(() => null);
      if (now - (this.dkProfAt || 0) > 60e3) { this.dkProfAt = now; this.deskProfTick(now).catch(() => null); }
      try { this.deskStudyTick?.(now); } catch { /* 🎓 v215 유진 공부 (쉴 때만 · 기다리지 않음) */ }
      try { this.scTick?.(now); } catch { /* 🧠 v228.70 유진 점수 6시간마다 다시 배움 (조각조각 · 기다리지 않음) */ }
      try { this.deepSlow?.(now); } catch { /* 🔬📓🗺 v218 1시간봉·노트·작전 (기다리지 않음) */ }
      try { const { s, change } = dnStep(ds.dn, this.deskL().rows, now); ds.dn = s; if (change) { this.deskSaveS(ds); this.ui?.say?.('INSP', dnText(change)); } } catch { /* 🔍 v212 다인 감사 증명 (실패: 그대로) */ }
      return this.dkSet.size;
    } finally { this.dkBusyT = false; }
  },
  // ① 고르기
  async deskSelect(now = Date.now()) {
    const ms = await this.krwMarkets(now), tk = [];
    for (let i = 0; i < ms.length; i += 40) for (const t of (await this.api.ticker(ms.slice(i, i + 40))) || []) tk.push(t);
    const W = await this.deskWarnLoad(now, true).catch(() => null);
    if (!W || W.at !== now) { this.log?.('🎯 전담 데스크: 빗썸 유의 목록을 못 읽어 코인 고르기를 미룸'); return null; } // 🔧 v212 검사: 못 읽으면 안 고름
    const warn = W.set;
    const top = tk.filter(t => /^KRW-/.test(t?.market || '') && !isStable(t.market) && !warn.has(t.market)).sort((a, b) => +b.acc_trade_price_24h - +a.acc_trade_price_24h).slice(0, DK.pool).map(t => t.market), spreads = {};
    for (let i = 0; i < top.length; i += 10) { try { for (const o of (await this.api.orderbook(top.slice(i, i + 10))) || []) { const u = o?.orderbook_units?.[0], a = +u?.ask_price, b = +u?.bid_price; if (a > 0 && b > 0) spreads[o.market] = (a - b) / ((a + b) / 2) * 100; } } catch { /* 그 묶음만 */ } }
    const pool = deskPool(tk, { warn, spreads });
    const ds = this.deskS(), v = this.deskL(); let tr = []; try { tr = J.trades().filter(t => t.mode === this.cfg.mode); } catch { tr = []; }
    const st = suState(), evs = pool.map(m => coinEvidence(m, v.rows, tr, st)), pm = poolMean(evs), cands = evs.map(e => deskShrink(e, pm));
    const pins = this.deskPins().filter(m => !warn.has(m) && !isStable(m));
    //  🔧 v226.19 검사: 🎯 1시간 교체와 서로 되돌리지 않게 — 교체로 들어온 지 6시간 안 된 코인은 지킴 · 교체로 뺀 지 24시간 안 된 코인은 안 데려옴 (deskswap SW.holdMs · SW.backMs)
    const swIn = (ds.hist || []).filter(h => h?.sw && now - h.at < 6 * 3600e3).flatMap(h => h.in || []).filter(m => ds.coins.includes(m) && !warn.has(m) && !pins.includes(m));
    const swBack = m => now - (ds.swOut?.[m] ?? -Infinity) < 24 * 3600e3;
    const pk = deskPick(cands.filter(c => !swBack(c.m)), ds.coins, [...pins, ...new Set(swIn)]);
    ds.coins = pk.coins; ds.cand = cands.sort((a, b) => b.s - a.s).slice(0, 15); ds.selAt = now; ds.pm = pm; ds.selN = DK.n;
    ds.pool = pool.slice(0, DK.pool); // 🌒 v213 후보 그림자 풀 (🔥 급등은 v219부터 하준 hunt.js)
    if (pk.in.length || pk.out.length) ds.hist.push({ at: now, in: pk.in, out: pk.out });
    this.deskSince(ds, pk.in, pk.out, now);
    this.deskSaveS(ds); this.dkSet = new Set(this.deskAll ? this.deskAll() : ds.coins);
    try { this.liveSync?.(); } catch { /* 다음 */ }
    if (pk.in.length || pk.out.length) this.ui?.say?.('DESK', `🎯 전담 코인 ${ds.coins.length}개: ${ds.coins.map(nm).join('·')}${pk.in.length ? ` (새로 ${pk.in.map(nm).join('·')}` : ''}${pk.out.length ? `${pk.in.length ? ' · ' : ' ('}뺌 ${pk.out.map(nm).join('·')}` : ''}${pk.in.length || pk.out.length ? ')' : ''}`);
    return pk;
  },
  // ② 성격 (1분에 한 코인 · 6시간마다 · 봉 계산은 칸마다 쉼)
  async deskProfTick(now = Date.now()) {
    if (this.dkProfBusy) return null;
    const ds = this.deskS(), all = ds.coins; // 🔥 v219 급등은 하준 (데스크는 정규 코인만)
    const m = all.find(c => !(now - (ds.prof?.[c]?.at || 0) < DK.profH * 3600e3)); if (!m) return null;
    this.dkProfBusy = true;
    try {
      let S = null; const cc = this.yrCache;
      try { S = cc?.load ? await cc.load(m, 5, now, false) : null; } catch { S = null; }
      if (!S?.n) { try { S = colsOf(normCandles((await this.api.candles(m, 5, 200)) || []), 5, now); } catch { S = null; } }
      const rt = costOf(m, this.cfg, { book: false }), cap = Math.min(capOf(this.cfg, false), suCapOf(this.cfg, false));
      const p = await deskProfile(S, { rt, cap, pause: sleep0 });
      // 🎯 v212 유진 봉 기술 14가지 시험 (받아 둔 5분봉 + 1분봉 600 · 그 코인 비용 뺌) → 코인별 기대 (줄이기는 판단 때 전체 코인 쪽으로)
      let tech = null;
      try {
        let m1 = []; try { m1 = normCandles((await this.api.candles(m, 1, 200)) || []); for (let k = 0; k < 2 && m1.length; k++) { const to = Date.parse(String(m1[0].t).slice(0, 19) + '+09:00'); if (!fin(to)) break; const more = normCandles((await this.api.candles(m, 1, 200, kstIso(to))) || []).filter(b => b?.t && b.t < m1[0].t); if (!more.length) break; m1 = [...more, ...m1]; await sleep0(); } } catch { /* 있는 만큼 */ }
        const m5 = S?.n ? S : (this.dkBars?.[m]?.[5]?.bars || null);
        await sleep0();
        m1 = m1.filter(b => Date.parse(String(b.t).slice(0, 19) + '+09:00') + 60e3 <= now); // 닫힌 1분봉만
        const bt = btDeskTech({ [m]: { m5, m1: m1.length ? m1 : null } }, { costFor: () => rt, rows: true }); // 🔧 v212 검사: 기술별 🧪 운 거르기
        tech = { at: now, ids: techSlim(bt) };
      } catch { tech = null; }
      try { await sleep0(); if (S?.n) this.deskBtCalc(m, S, p, now, rt); } catch { /* 📚 v228.38 봉 증명 (실패: 예전 값) */ }
      const ds2 = this.deskS(); (ds2.prof ||= {})[m] = { at: now, ...p, best: bestSetups(m) }; if (tech) (ds2.tech ||= {})[m] = tech;
      for (const k of Object.keys(ds2.tech || {})) if (!ds2.coins.includes(k) && now - (ds2.tech[k]?.at || 0) > 7 * 86400e3) delete ds2.tech[k];
      this.dkTE = null; this.deskSaveS(ds2);
      return m;
    } finally { this.dkProfBusy = false; }
  },
  // 봉 받기: 코인마다 1분봉(분마다) · 5분봉(5분마다) · 15분봉(15분마다) · 한 번에 최대 6요청(🎯 v226.24 고침 2 · 예전 4) · BTC 5분봉
  async deskBars(now = Date.now()) {
    const ds = this.deskS(), B = (this.dkBars ||= {}), all = this.deskAll ? this.deskAll() : ds.coins; let req = 0;
    const due = (m, u) => { const b = B[m]?.[u]; return !b || Math.floor(now / (u * 60e3)) > Math.floor(b.at / (u * 60e3)) && now - b.at > 3e3; };
    // 🎯 v226.24 고침 2: 코인 15개라 앞 코인부터 차례로 받으면 13~15번째 코인 봉이 늘 꼴찌(15분 경계 약 60초 늦음)
    //  → 받을 것만 모아 1분봉 먼저 · 같은 봉 길이면 가장 낡은 것부터 · 한 번에 DK.barReq(6)요청 (15분 경계 46요청 ≈ 8번 · 예전 10코인 때와 같은 약 40초)
    const jobs = [];
    for (const m of [...all, 'KRW-BTC']) for (const u of m === 'KRW-BTC' ? [5] : [1, 5, 15]) if (due(m, u)) jobs.push({ m, u, at: B[m]?.[u]?.at ?? -Infinity, i: jobs.length });
    jobs.sort((a, b) => a.u - b.u || a.at - b.at || a.i - b.i);
    for (const { m, u } of jobs) {
      if (req >= DK.barReq) return req;
      req++;
      try {
        // 🎯 v226.24 이어 받기: 받아 둔 봉이 30개↑이면 마지막 봉(만들어지는 중) 뒤 + 3개만 받아 합침 (코인 15개 · 1분봉 매분 200개 → 약 5개 · 같은 봉은 새 것)
        const old = B[m]?.[u]?.bars || [], lastMs = old.length ? Date.parse(String(old.at(-1).t).slice(0, 19) + '+09:00') : NaN;
        const cnt = old.length >= DK.incMin && fin(lastMs) && now >= lastMs ? Math.min(200, Math.ceil((now - lastMs) / (u * 60e3)) + DK.incN) : 200;
        let bars = normCandles((await this.api.candles(m, u, cnt)) || []);
        if (cnt < 200 && !bars.length) throw new Error('봉 없음'); // 이어 받기가 비면 못 받은 것으로 (낡은 봉 가족 버림)
        // 🎯 v212 5분봉은 600개↑ 모아 둠 (SMA200 쓰는 기술) · 처음엔 앞 봉을 두 번 더 받음 (그 뒤엔 새 봉만 합침)
        if (cnt < 200 || (u === 5 && m !== 'KRW-BTC')) {
          const by = new Map();
          for (const b of [...old, ...bars]) if (b?.t) by.set(b.t, b);
          bars = [...by.values()].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
          if (!(u === 5 && m !== 'KRW-BTC') && bars.length > 200) bars = bars.slice(-200); // 1분·15분·BTC 5분은 예전처럼 200개
        }
        if (u === 5 && m !== 'KRW-BTC') {
          for (let k = 0; k < 2 && bars.length && bars.length < DX.n5 && req < DK.barReq; k++) {
            req++; const to = Date.parse(String(bars[0].t).slice(0, 19) + '+09:00'); if (!fin(to)) break;
            const more = normCandles((await this.api.candles(m, 5, 200, kstIso(to))) || []).filter(b => b?.t && b.t < bars[0].t);
            if (!more.length) break; bars = [...more, ...bars];
          }
          if (bars.length > DX.n5 + 100) bars = bars.slice(-(DX.n5 + 100));
        }
        (B[m] ||= {})[u] = { at: now, bars }; B[m][u].S = colsOf(bars, u, now); this.deskBarsChanged?.(m, u, now);
      } catch { (B[m] ||= {})[u] = { at: now, bars: B[m]?.[u]?.bars || [], S: B[m]?.[u]?.S || null }; const c = this.dkC?.[m]; if (c) { if (u === 1) c.m1 = null; else c.D = null; } } // 🔧 v212 검사: 못 받으면 낡은 봉 가족은 버림
    }
    for (const m of Object.keys(B)) if (m !== 'KRW-BTC' && !all.includes(m)) delete B[m];
    return req;
  },
  // 봉이 새로 오면 봉 가족(A·D·E 바탕)만 다시 셈 (1초 판단은 이걸 씀)
  deskBarsChanged(m, u, now = Date.now()) {
    const B = this.dkBars?.[m] || {}, c = ((this.dkC ||= {})[m] ||= {});
    try {
      if (u === 5 && m !== 'KRW-BTC') {
        const rt = costOf(m, this.cfg, { book: false });
        let s = null; try { s = liveSetup(B[5]?.bars || [], { at: now, rt, st: suState(), market: m, cap: stopCapOf(this.cfg), buyCap: capOf(this.cfg, false) }); } catch { s = null; }
        const best = (s?.hits || []).filter(h => fin(h.ev) && h.ev > 0).sort((a, b) => b.ev - a.ev)[0];
        c.A = best && !s.rd ? { id: best.id, ev: best.ev, at: now, px: s.price } : null;
        const S5 = B[5]?.S; let lo = 0; if (S5?.n >= 6) { lo = Infinity; for (let j = S5.n - 6; j < S5.n; j++) lo = Math.min(lo, S5.l[j]); }
        c.swing = lo;
      }
      if (u === 5 || u === 15) { c.D = famD(B[15]?.S, B[5]?.S); c.DAt = now; }
      if (u === 1) { c.m1 = m1Stat(B[1]?.S); c.m1At = now; }
    } catch { /* 그 코인만 */ }
    // 🎯 v212 유진 봉 기술 14가지: 닫힌 봉만 (now) · 5분봉 600 + 1분봉 → 이 코인 기대 > 0 인 기술만 판단 때 가족으로 셈
    if (m !== 'KRW-BTC' && (u === 1 || u === 5)) {
      try { const P = deskPrep({ m5: B[5]?.bars || null, m1: B[1]?.bars || null, now }); c.T = { at: now, hits: deskScan({ P, now }, DT_BAR) }; try { this.i4Bars?.(m, P, now); } catch { /* 📊 v228.70 같은 P 다시 씀 */ } } catch { c.T = null; }
    }
  },
  // 🎯 v212 이 코인 기술 기대 (전체 코인 쪽으로 줄인 값 · 1분에 한 번 다시 셈)
  deskTechEv(m, now = Date.now()) {
    const ds = this.deskS(), mm = (this.dkTE ||= { at: 0, pool: null });
    if (!mm.pool || now - mm.at > 60e3) { mm.pool = techPool(ds.tech || {}); mm.at = now; mm.ev = {}; }
    return (mm.ev[m] ||= techEv(ds.tech || {}, m, mm.pool));
  },
  // 🎯 v212 체결·호가 기술 (5초에 한 번 · 코인마다): 증명된 기술만 B·C 가족 · 아니면 그림자 기록만
  //  🌒 v213 cand: 데스크 후보 (기록만 · 가족·주문 없음 · 줄에 dk 0)
  deskFlow(m, now = Date.now(), ask = 0, cand = false) {
    const c = ((this.dkC ||= {})[m] ||= {});
    if (now - (c.ftAt || 0) < DX.flowMs) return cand ? [] : c.F || [];
    c.ftAt = now;
    let hits = [];
    try { hits = deskScan({ trades: flowRows(this.dkFl?.[m] || []), book: this.dkBkH?.[m] || [], now }, DT_SHADOW); } catch { hits = []; }
    const v = this.deskL();
    const ft = (c.ft ||= {});
    for (const h of hits) {
      if (now - (ft[h.id] || 0) < DX.ftEvery) continue; ft[h.id] = now;
      const e = ask > 0 ? ask : cand ? 0 : h.entry; if (!(e > 0) || !(h.stopPct > 0) || !(h.targetPct > 0)) continue; // 🔧 v213 검사: 후보는 신선한 매도호가 없으면 줄 안 만듦
      (v.topen ||= []).push({ at: now, m, id: h.id, bid: e, ask: e, mk: 1, s: h.stopPct, tg: h.targetPct, rt: costOf(m, this.cfg, { book: false }), st: 'wait', dk: cand ? 0 : 1 });
      v.topen = topenTrim(v.topen); // 🔧 v213 검사: 데스크 DX.ftOpen(🎯 v226.24 120) · 후보 40 따로
      this.dkTDirty = true;
    }
    if (cand) { c.Fsh = hits.map(h => h.id); return []; }
    const live = (this.dkFL && now - this.dkFL.at < 60e3) ? this.dkFL.set : (this.dkFL = { at: now, set: flowLiveDk(v.trows || []) }).set; // 🔧 v213 검사: 데스크 코인 줄만 평균 > 0 도
    c.F = hits.filter(h => live.has(h.id)).map(h => ({ ...h, vote: DT_VOTE[h.id] || h.id }));
    c.Fsh = hits.map(h => h.id);
    return c.F;
  },
  // 호가: 웹소켓 호가가 없거나 낡은 데스크 코인은 3초마다 한 번에 조회 (벽 기록에도 넣음)
  async deskBookPoll(now = Date.now()) {
    if (now - (this.dkBookAt || 0) < DK.bookMs) return 0;
    this.dkBookAt = now;
    const ds = this.deskS(), need = (this.deskAll ? this.deskAll() : ds.coins).filter(m => !bookNow(m, now) || !(now - (this.dkBk?.[m]?.at || 0) <= 5e3));
    if (!need.length) return 0;
    need.sort((a, b) => (this.dkBk?.[a]?.at || 0) - (this.dkBk?.[b]?.at || 0)); // 🎯 v226.24 코인 15개: 가장 낡은 호가부터 12개 (뒤 코인이 늘 빠지지 않게)
    try {
      for (const o of (await this.api.orderbook(need.slice(0, DK.bookPer))) || []) {
        if (!o?.market) continue;
        (this.dkBk ||= {})[o.market] = { units: o.orderbook_units, at: now }; this.deskBkH(o.market, o.orderbook_units, now);
        if (!bookNow(o.market, now)) bookPut(o.market, o.orderbook_units, now, 'rest');
        try { if (this.cfg?.wallTrade !== 'off') wallFeed(o.market, o.orderbook_units, now); } catch { /* 보조 */ }
      }
    } catch { return 0; }
    return need.length;
  },
  // BTC 5분 등락 (실시간 기록 · 없으면 5분봉)
  deskBtc5(now = Date.now()) {
    const b = this.dkBtc || [], px = this.prices?.['KRW-BTC'];
    const old = b.find(x => now - x.t <= 5.5 * 60e3 && now - x.t >= 4.5 * 60e3);
    if (old && px > 0) return r3((px / old.p - 1) * 100);
    const S = this.dkBars?.['KRW-BTC']?.[5]?.S; if (S?.n >= 2) return r3((S.c[S.n - 1] / S.c[S.n - 2] - 1) * 100);
    return null;
  },
  // 1초마다: 그림자 걸음 · 코인마다 가족 판단 (무거운 계산 없음)
  deskFast(now = Date.now()) {
    if (this.deskRO()) return; // 🔧 v212 검사: 보기만 창 · 쉬는 시간엔 아무것도 안 함 (낡은 봉으로 그림자 줄을 안 만듦)
    try { if (this.ph?.().phase === 'off') return; } catch { /* 시간 모름: 그대로 */ }
    this.dkFastAt = now; // 🟢 v224 작동 불빛
    const ds = this.deskS(), v = this.deskL(), rt0 = roundTripPct(this.cfg || {}), Pq = this.dkPx || {};
    // 표본 (10초마다): 매수 체결 비율 · 거래대금 · 매수 우위 → p80·p75
    const doSamp = now - (this.dkSampAt || 0) >= DK.sampMs; if (doSamp) this.dkSampAt = now;
    // 그림자 걸음
    if (v.open?.length) {
      let ch = false;
      for (const sh of v.open) { const q = Pq[sh.m], px = this.prices?.[sh.m]; if (!(px > 0)) { if (now - sh.at > (DK.maxMin + 10) * 60e3) { sh.st = 'done'; sh.net = null; sh.why = '시세 끊김'; ch = true; } continue; } /* 시세를 못 받는 그림자는 40분 뒤 버림 (안 셈) */ const was = sh.st; shStep(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt ?? rt0 }); if (sh.st !== was) ch = true; }
      const fin0 = v.open.filter(s => s.st === 'done'); if (fin0.length) { v.open = v.open.filter(s => s.st !== 'done'); for (const s of fin0) v.rows.push({ t: s.at, m: s.m, net: s.net, fill: s.fill || 0, win: s.win || 0, why: s.why, f: s.f, mk: s.mk ? 1 : 0, ...(s.dn ? { dn: s.dn, dpv: s.dpv ?? null } : {}), ...(s.tk ? { tk: s.tk } : {}), ...(s.lg ? { lg: 1 } : {}), ...(s.hot ? { hot: 1 } : {}), ...(s.sx ? { sx: s.sx } : {}), ...(s.dp ? { dp: s.dp } : {}), ...(s.ev === 0 ? { ev: 0 } : {}), ...(s.wd ? { wd: 1 } : {}) /* 📏 끝난 줄에도 넓은 손절 표시 (증명·고르기·적중률에 안 셈) */, ...(s.tv ? { tv: s.tv } : {}) /* 🔧 v228.45 그때 기준 값 */, ...(s.i4 ? { i4: s.i4 } : {}) /* 📊 v228.70 */, ...(s.sf ? { sf: s.sf } : {}), ...(s.sc ? { sc: 1, sev: s.sev } : {}) /* 🧠 v228.70 그때 값 · 점수 매수 */, ...(s.sk ? { sk: s.sk } : {}), ...(s.tl ? { tl: s.tl } : {}) /* 📐 v228.70 추세선 돌파 가족 (sk 'tl' · 선 기울기·거리·거래량 배수) */, ...drRow(s) /* 📉 v228.53 상황·판정 */ }); ch = true; }
      if (ch) this.dkLogDirty = true;
    }
    // 🎯 v226.31 완화 그림자 걸음 (같은 shStep · 끝나면 v.lrows · 원래 v.rows 에 안 섞음)
    if (v.lopen?.length) {
      let ch = false;
      for (const sh of v.lopen) { const q = Pq[sh.m], px = this.prices?.[sh.m]; if (!(px > 0)) { if (now - sh.at > (DK.maxMin + 10) * 60e3) { sh.st = 'done'; sh.net = null; sh.why = '시세 끊김'; ch = true; } continue; } const was = sh.st; shStep(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt ?? rt0 }); if (sh.st !== was) ch = true; }
      const fin1 = v.lopen.filter(s => s.st === 'done'); if (fin1.length) { v.lopen = v.lopen.filter(s => s.st !== 'done'); v.lrows ||= []; for (const s of fin1) v.lrows.push({ t: s.at, m: s.m, net: s.net, fill: s.fill || 0, win: s.win || 0, why: s.why, f: s.f, mk: s.mk ? 1 : 0, lw: s.lw || '', ...(s.lv ? { lv: 1 } : {}), ...(s.wd ? { wd: 1 } : {}), ...(s.tv ? { tv: s.tv } : {}), ...(s.i4 ? { i4: s.i4 } : {}) /* 📊 v228.70 */, ...(s.sf ? { sf: s.sf } : {}), ...(s.sc ? { sc: 1, sev: s.sev } : {}) /* 🧠 */ }); ch = true; }
      if (ch) this.dkLogDirty = true;
    }
    try { this.deskLooseLive?.(now); } catch { /* 🎯 v226.31 자동 되돌리기 확인 (30초마다) */ }
    // 🎯 v212 체결·호가 기술 그림자 걸음 (바로 사기 · 산 값·손절·목표 그대로 · 비용 뺌)
    if (v.topen?.length || this.dkTDirty) {
      let ch = !!this.dkTDirty; this.dkTDirty = false;
      for (const sh of v.topen || []) { const q = Pq[sh.m], px0 = this.prices?.[sh.m], px = sh.dk === 0 && !(now - (this.pxAt?.[sh.m]?.at || 0) <= DP.staleMs) ? 0 : px0; if (!(px > 0)) { /* 🌒 v213 후보: 시세가 1분 넘게 낡으면 걸음 안 함 */ if (now - sh.at > (DK.maxMin + 10) * 60e3) { sh.st = 'done'; sh.net = null; ch = true; } continue; } const was = sh.st; shStep(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt ?? rt0 }); if (sh.st !== was) ch = true; }
      const done = (v.topen || []).filter(s => s.st === 'done');
      if (done.length) { v.topen = v.topen.filter(s => s.st !== 'done'); v.trows ||= []; for (const s of done) if (fin(s.net)) v.trows.push({ t: s.at, m: s.m, id: s.id, net: s.net, win: s.win || 0, dk: s.dk === 0 ? 0 : 1 }); this.dkFL = null; }
      if (ch) this.dkLogDirty = true;
    }
    if (this.dkLogDirty) this.deskLogSave(now);
    try { this.deskReTick(now); } catch { /* ↩ 놓친 신호 눌림 재진입 (기다리지 않음) */ }
    for (const m of (this.deskAll ? this.deskAll() : ds.coins)) { try { this.deskEval(m, now, doSamp); } catch { /* 그 코인만 */ } } // 🔥 v213 급등 자리 포함
    try { this.deskFxTick?.(now); } catch { /* 🌒 v213 후보 그림자 (기록만) */ }
    try { this.deepTick?.(now); } catch { /* 🔬 v218 깊은 호가·그림자 (기록만) */ }
    try { this.ysTick?.(Pq, now); } catch { /* 🛑 v228.47 손절 칸 값 길 (기록만) */ }
    try { this.i4Tick?.(Pq, now); } catch { /* 📊 v228.70 새 지표 그림자 걸음 */ }
    try { this.dlFast?.(Pq, now); } catch { /* 🔒 v228.64 이익 잠금 칸 값 길 (기록만) */ }
    try { this.yjTick?.(now); } catch { /* 👀⚡🔧🪜 v228.45 (이번 초 lo·hi 를 지우기 전에) */ }
    try { this.scFlush?.(now); } catch { /* 🧠 v228.70 이번 초 점수 신호: 점수 높은 것부터 빈 자리만큼 */ }
    for (const m of Object.keys(Pq)) { const px = this.prices?.[m]; if (px > 0) Pq[m] = { lo: px, hi: px }; } // 다음 초는 지금 값부터
  },
  // 한 코인 판단 (1초에 한 번) → 신호면 그림자 기록 · 증명된 코인이면 공통 길로 매수
  deskEval(m, now = Date.now(), doSamp = false) {
    const c = ((this.dkC ||= {})[m] ||= {}), px = this.prices?.[m]; if (!(px > 0)) { try { this.yjMark?.(m, now, 'data', 'data'); } catch { /* 🎯 v228.91 셈만 */ } return null; }
    const fs = flowStat(this.dkFl?.[m] || [], now), bk = this.dkBk?.[m], imb = bk && now - bk.at <= 6e3 ? imbOf(bk.units) : null, smp = (c.smp ||= { br: [], val: [], imb: [] });
    if (doSamp) { if (fin(fs.br)) smp.br.push(fs.br); if (fs.val > 0) smp.val.push(fs.val); if (fin(imb)) smp.imb.push(imb); for (const k of ['br', 'val', 'imb']) if (smp[k].length > DK.sampKeep) smp[k].splice(0, smp[k].length - DK.sampKeep); }
    if (now - (c.evAt || 0) < DK.evalMs - 50) return null; c.evAt = now;
    const W = wallsNow(m, now), b = bookNow(m, now) || (bk ? { bid: +bk.units?.[0]?.bid_price, ask: +bk.units?.[0]?.ask_price } : null);
    const bid = +b?.bid, ask = +b?.ask; if (!(bid > 0 && ask >= bid)) { try { this.yjMark?.(m, now, 'data', 'data'); } catch { /* 🎯 v228.91 셈만 */ } return null; }
    const sp = (ask - bid) / ((ask + bid) / 2) * 100;
    const thr = (k, kk, d) => { try { const x = this.yjThr?.(k, kk, now); return Number.isFinite(x) ? x : d; } catch { return d; } }; // 🔧 v228.45 자동 조정 기준 (⚙ yjTune auto 만 · 아니면 기본)
    const fB = famB(fs, smp, thr('B', 'q', DK.p80)), fC = famC(imb, smp.imb, W, ask, thr('C', 'q', DK.p75)), wallP = fC.wall || (W.fresh ? W.bid.find(w => w.p < ask && w.p >= ask * 0.994)?.p || 0 : 0);
    const A = c.A && now - c.A.at <= DK.aMs && Math.abs(ask / c.A.px - 1) * 100 <= DK.pxDrift ? c.A : null;
    const m1 = c.m1 && now - (c.m1At || 0) <= DK.m1Ms ? c.m1 : null, cD = c.D && now - (c.DAt || 0) <= DK.dMs ? c.D : null; // 🔧 v212 검사: 낡은 봉 가족은 안 셈
    const fE = famE(m1, px, Math.min(px, this.dkPx?.[m]?.lo ?? px), wallP, 1.5, thr('E', 'rsi', 25)), fF = famF(this.deskBtc5(now));
    const tv0 = tvOf(fs, smp, imb, m1); // 🔧 v228.45 줄마다 그때 값 (B·C 분위 · E RSI)
    let i4 = null; try { i4 = this.i4Now?.(m, now, { doSamp, px, W }) || null; } catch { i4 = null; } // 📊 v228.70 새 지표 4개 값 (봉은 봉 바뀔 때 · 체결은 5초마다)
    const tv = i4?.tv ? { ...(tv0 || {}), ...i4.tv } : tv0; // 📊 숫자 값은 모든 줄에 (🧠 점수 특징)
    // 🎯 v212 유진 기술: 봉 기술(이 코인 기대 > 0 · 막 닫힌 봉) → A·D·E · 증명된 체결·호가 기술 → B·C · 같은 표는 한 표
    let TF = { A: [], D: [], E: [] }, FL = [];
    try { TF = barFams(c.T?.hits || [], this.deskTechEv(m, now), now, ask, this.deskTechLock(m, now)); } catch { TF = { A: [], D: [], E: [] }; }
    try { FL = this.deskFlow(m, now, ask) || []; } catch { FL = []; }
    const fl = { B: FL.filter(h => DT_BY[h.id]?.family === 'B'), C: FL.filter(h => DT_BY[h.id]?.family === 'C') };
    // ⚡ v213 G: 선행 신호 (선행 길 증명 뒤만 가족 · 그 전엔 기록만)
    let LG = null; try { LG = this.deskLeadG?.(m, now) || null; } catch { LG = null; }
    if (LG?.fresh && !LG.ok && !(now - (c.lgAt || 0) < DK.sigMs)) { c.lgAt = now; dayBump(this.deskS(), 'lead', now); this.dkSaveLater(); }
    let f = { A: !!A || TF.A.length > 0, B: fB.ok || fl.B.length > 0, C: fC.ok || fl.C.length > 0, D: !!cD?.ok || TF.D.length > 0, E: fE.ok || TF.E.length > 0, F: fF.ok, G: !!(LG?.fresh && LG.ok) };
    let fv = { A: [...(A ? [A.id] : []), ...TF.A.map(h => h.vote)], B: [...(fB.ok ? ['B'] : []), ...fl.B.map(h => h.vote)], C: [...(fC.ok ? ['C'] : []), ...fl.C.map(h => h.vote)], D: [...(cD?.ok ? ['D'] : []), ...TF.D.map(h => h.vote)], E: [...(fE.ok ? ['E'] : []), ...TF.E.map(h => h.vote)], G: f.G ? ['G'] : [] };
    try { this.deepAdd?.(m, now, f, fv, { bid, ask, px, sp }); } catch { /* 🔬 v218 증명된 깊은 근거만 표 · 아니면 그림자 */ }
    try { this.i4Add?.(m, now, f, fv, i4, { bid, ask, sp }); } catch { /* 📊 v228.70 증명된 새 지표만 가족 표 (deskConf 그대로) · 아니면 그림자 */ }
    // 🎓 v215 유진 공부: 승급 변형 표 더하기 · 승급 필터·오답노트로 표 빼기 (관문은 하나도 안 풂)
    let sg = null; try { sg = this.deskStudyGate?.(m, now, { f, fv, TF, FL, c, ask, sp }) || null; } catch { sg = null; }
    const f0 = f; // 🎯 v226.31 고침 1: 공부 관문 전 가족 (관문이 뺀 가족은 완화로 다시 못 켬)
    if (sg) { f = sg.f; fv = sg.fv; }
    let cf = deskConf(f, fv); const cfRaw = cf.ok; // 🎯 v226.31 원래 규칙 결과 (완화는 이게 false 일 때만)
    if (cf.ok && sg?.no) cf = { ...cf, ok: false, why: sg.no };
    if (cf.ok && sg?.strict > 0 && cf.n < 2 + sg.strict) cf = { ...cf, ok: false, why: `🎓 반무게 필터: 가족 ${2 + sg.strict}개 필요` };
    const fu = (k, why = '') => { try { fuBump(this.deskS(), k, why, m, now); this.dkSaveLater(); } catch { /* 🟢 v224 셈만 */ } };
    // 🟢 v224 왜 안 샀나: 코인마다 5분 한 창 · 창마다 한 번씩만 셈 (A 또는 E 가 켜지면 신호) · 판단은 그대로
    if (c.fuSt === 'sig' && c.fuWhy && !(now - (c.fuAt || 0) < DK.sigMs)) { fu(null, `가족 부족: ${c.fuWhy}`); c.fuWhy = ''; c.fuSt = 'sigx'; } // 🔧 v224 검사: 창이 끝나면 바로 셈 (다음 신호를 안 기다림)
    if (f.A || f.E) {
      if (!(now - (c.fuAt || 0) < DK.sigMs)) { c.fuAt = now; c.fuSt = 'sig'; c.fuWhy = ''; fu('sig'); }
      if (c.fuSt === 'sig') { if (cf.ok) { c.fuSt = 'cf'; fu('cf'); } else c.fuWhy = cf.why; }
    }
    // 🎯 v226.31 완화: 원래 규칙(가족 합의)을 못 넘은 신호만 · 🎓 공부 관문(sg.no · 반무게)은 그대로 · 깔때기(fu)는 원래 신호만 셈
    let lx = null; const fO = f; // 🎯 v226.31 고침 1: 시장가(바로 사기)는 원래 가족으로만 정함
    if (!cf.ok && !cfRaw && !sg?.no) {
      let sbI = {}; try { sbI = (sg && this.deskSB?.()?.items) || {}; } catch { sbI = {}; }
      const lf = looseGate({ B: famB(fs, smp, DL.pB).ok, C: famC(imb, smp.imb, W, ask, DL.pC).ok, D: !!cD?.e5, E: famE(m1, px, Math.min(px, this.dkPx?.[m]?.lo ?? px), wallP, DL.eK, DL.eRsi).ok }, f0, sg, sbI); // 🎯 v226.31 고침 1: 🎓 관문(🌦 장세 등)이 뺀 가족은 완화로 못 켬
      const L = looseConf(f, fv, lf);
      if (L.ok && !(sg?.strict > 0 && L.n < 2 + sg.strict)) { lx = L; f = L.f; fv = L.fv; cf = { ok: true, n: L.n, why: '' }; }
    }
    // 💪 v228.91 유진 강한 코인 완화: 'BTC 5분 약함'(시장 전체 관문)에만 막힌 신호 + 코인이 혼자 강함 → 'sh' 그림자 매수 (아래 손절·기대 관문 그대로 계산 · 실전·깔때기·그림자 기록은 안 건드림) · 'live' 증명 뒤 그 관문만 풂 (나머지 관문 그대로)
    let sgF = null;
    if (!cf.ok && !f.F && !sg?.no) { try { const fT = { ...f, F: true }, c2 = deskConf(fT, fv); if (c2.ok && !(sg?.strict > 0 && c2.n < 2 + sg.strict)) { sgF = this.yjStrongF?.(m, now) || null; if (sgF) { try { this.yjMark?.(m, now, 'conf', null, { f, why: cf.why }); } catch { /* 셈만 */ } f = fT; cf = c2; } } } catch { sgF = null; } }
    // 🛒 v228.106 매수 횟수 늘리기 (morebuy.js): 'BTC 5분 약함'만 빠진 신호 → 증명된 단계만큼 문턱 −0.6·−0.7·−0.8% ('live') · 아니면 그림자 줄 ('sh' · 손절·기대 관문까지 계산) · 💪 완화가 먼저
    let mbF = null;
    if (!cf.ok && !f.F && !sg?.no && !sgF && this.mbDeskF) { try { const fT = { ...f, F: true }, c2 = deskConf(fT, fv); if (c2.ok && !(sg?.strict > 0 && c2.n < 2 + sg.strict)) { mbF = this.mbDeskF(m, now, this.deskBtc5(now)) || null; if (mbF) { try { this.yjMark?.(m, now, 'conf', null, { f, why: cf.why }); } catch { /* 셈만 */ } f = fT; cf = c2; } } } catch { mbF = null; } }
    const ygOn = sgF !== 'sh' && mbF !== 'sh'; // 🎯 v228.91 그림자 완화 길은 막힘 셈에 안 넣음 (실제로는 'BTC 5분'에 막힘)
    if (!cf.ok) { try { this.yjMark?.(m, now, 'conf', null, { f, why: cf.why, rg: !!sg?.used?.includes?.('f_rg') }); } catch { /* 🎯 v228.91 막힘 셈 */ } }
    if (!cf.ok) return null;
    const tks = [...TF.A, ...TF.D, ...TF.E, ...fl.B, ...fl.C, ...(sg?.hits || [])];
    // 계획 · 기대
    const prof = this.deskS().prof?.[m] || {}, rt = costOf(m, this.cfg, { spreadPct: sp }), cap0 = Math.min(capOf(this.cfg), suCapOf(this.cfg));
    const mkt = fO.A && fO.B && fO.C && ask - bid <= tickOf(bid) * 1.0001, entry = mkt ? ask : bid;
    let sto = deskStop({ px: entry, atrPct: prof.atrPct, sK: prof.sK || DK.s0, swingLow: c.swing, wallP, sp, rt, cap: cap0 }), cap = cap0, wide = 0;
    // 📏 손절 자리가 1.2% 보다 멀면: 상한을 그 코인 ATR 에 맞춤 (clamp(1.2, 2.5×ATR, 2.5) · 손실 한도 안) → 크기는 codeBuy 가 ×(1.2÷손절%) · ⚙ deskWide · 자동 되돌리기
    if (sto.no && sto.far > 0) { const wc = this.deskWideCap(prof.atrPct, now); if (wc > cap0 + 1e-9) { const s2 = deskStop({ px: entry, atrPct: prof.atrPct, sK: prof.sK || DK.s0, swingLow: c.swing, wallP, sp, rt, cap: wc }); if (!s2.no) { sto = s2; cap = wc; wide = s2.stopPct > cap0 + 1e-9 ? wc : 0; } } }
    let i4w = ''; try { i4w = this.i4Why?.(m) || ''; } catch { i4w = ''; } // 📊 v228.70
    const why0 = famWhy(f, A, fC, fE) + (tks.length ? ` · ${tks.slice(0, 3).map(h => `${h.emoji} ${h.ko}`).join(' · ')}` : '') + (i4w ? ` · ${i4w}` : '');
    const sig = !(now - ((lx ? c.lsigAt : c.sigAt) || 0) < DK.sigMs); // 같은 코인 신호(그림자 기록)는 5분에 한 번 (🎯 v226.31 완화는 따로 셈 · 원래 신호를 안 막음)
    const note = why => { if (lx) { if (sig && !(now - (c.lnoteAt || 0) < DK.sigMs)) { c.lnoteAt = now; dayBump(this.deskS(), 'lsig', now); this.dkSaveLater(); } return null; } /* 🎯 v226.31 완화: 깔때기·원래 신호 수 안 셈 */ if (c.fuSt === 'cf') { c.fuSt = 'cfx'; fu(null, why); } if (sig && !(now - (c.noteAt || 0) < DK.sigMs)) { c.noteAt = now; /* 기대가 모자란 신호는 깔때기에만 (5분에 한 번 · 진짜 신호는 안 막음) */ const ds = this.deskS(); dayBump(ds, 'sig', now); try { this.fnLaneHit?.('desk', 'sig'); this.fnLaneHit?.('desk', null, why); } catch { /* 기록만 */ } this.dkSaveLater(); } return null; };
    if (sto.no && mbF === 'sh') return null; // 🛒 v228.106 그림자 신호는 손절 자리가 없으면 안 적음
    if (sto.no) { if (sgF === 'sh') return null; try { this.yjMark?.(m, now, 'stop', 'stop'); } catch { /* 셈만 */ } return note(sto.no); }
    const tg = r3((prof.tK || DK.t0) * (prof.atrPct > 0 ? prof.atrPct : sto.stopPct / (prof.sK || DK.s0)));
    const sAtr = (prof.sK || DK.s0) * (prof.atrPct || 0), pNear = sAtr > 0 && Math.abs(sto.stopPct / sAtr - 1) <= DK.profNear; // 🔧 v212 검사: 성격 칸 승률은 손절 폭이 비슷할 때만
    // 🚀⑤ 기대: 본전(0.6R)·30분 시간 청산을 넣은 기대 · 비용 ×1.0 (나쁜 시간 ×2 그대로 · 실전 20번↑ t < −1.5 면 ×1.5 로 자동 되돌림 · ⚙ deskEvLoose 끔 = 예전)
    const rowsM = this.deskL().rows.filter(r => r.m === m && !r.wd /* 📏 넓은 손절 그림자는 적중률·기대에 안 섞음 (예전 1.2% 기준) */), evx = this.cfg?.deskEvLoose !== false;
    const rowsE = rowsM.filter(r => r.ev !== 0), p = hitEst(pNear ? prof : null, rowsE, sto.stopPct, tg), en0 = evx ? AL.expNetX(p, sto.stopPct, tg, rt, rowsM, DK.beR) : expNet(p, sto.stopPct, tg, rt), kOld = (prof.bad || []).includes(kstHour(now)) ? DK.badHourK : evx ? this.deskNetK(now) : DK.netK;
    // 🔓 v228.44 ② en 은 이미 비용 뺀 값 → 문턱 = 왕복 비용 × 예전 배수 × 0.3 (나쁜 시간 0.6) · 적중 추정은 데스크 전체 적중률 쪽으로 k=8 · 완화 신호(lx)는 예전 그대로
    const nk = evx && !lx ? this.deskEvNet(now) : null, hp = nk?.on ? { p: nk.pr?.p, k: G5.ev.hk } : null;
    const ep = evPick({ en: en0, need: r3(rt * kOld) }, hp ? { en: AL.expNetX(hitEst(pNear ? prof : null, rowsE, sto.stopPct, tg, hp), sto.stopPct, tg, rt, rowsM, DK.beR), need: r3(rt * kOld * G5.ev.k) } : null), en = ep.en, need = ep.need;
    let sf = null; try { sf = scSf({ sp, atr: prof.atrPct, s: sto.stopPct, tg, rt, gap: en - need, btc: this.deskBtc5(now) }); } catch { sf = null; } // 🧠 v228.70 그때 값 (점수 특징)
    // 🛒 v228.106 기대 관문: 기대(> 0)가 문턱보다 왕복 비용의 15·30·45% 안으로 모자람 + 그 단계 증명 → 'live' (그림자는 아래 기대 그림자 줄 ev:0 그대로)
    let mbE = null;
    if (!ep.ok && !lx && !sgF && !mbF && this.mbDeskEv) { try { mbE = this.mbDeskEv(m, now, { en, need, rt }) || null; } catch { mbE = null; } }
    if (!ep.ok && mbE !== 'live') {
      if (mbF) { if (ygOn) { try { this.yjMark?.(m, now, 'ev', 'ev'); } catch { /* 셈만 */ } } return mbF === 'sh' ? null : note(`기대 ${en}% < ${need}%`); } // 🛒 v228.106 푼 신호도 기대 관문 그대로
      if (sgF) { if (ygOn) { try { this.yjMark?.(m, now, 'ev', 'ev'); } catch { /* 셈만 */ } } return sgF === 'sh' ? null : note(`기대 ${en}% < ${need}%`); } // 💪 v228.91 완화 신호는 기대 관문 그대로 (점수 매수·기대 그림자 안 씀)
      try { this.yjMark?.(m, now, 'ev', 'ev'); } catch { /* 🎯 셈만 */ }
      const eo = { bid, ask, mkt, sto, tg, rt, f, tks, LG, sg, tv, sf };
      if (!lx) this.deskEvShadow(m, now, c, eo);
      if (!lx) {
        const esh = c.evShAt === now ? c.evSh : null; // 방금 적은 그림자 (5분 쉼이면 없음)
        // 🧠 v228.70 기대 관문에 막힌 원래 신호: 점수 기대가 그 문턱(need)과 점수 기준을 둘 다 넘으면 실전 (다시 걸기는 신호 때 기대보다 나빠질 때만 안 삼)
        if (deskModeOf(this.cfg) === 'auto') { try {
          // 🧠 v228.70 검사 고침 3: 점수 매수도 📉 장세 판정(rgD → drLive 쉼·반만) · 🔬📓🗺 증명된 깊은 거르기(no 안 삼 · half ×0.5) 그대로 (깊은 표시는 복사본에만 · 그림자 안 만듦)
          const er = esh || Object.assign(evRowOf(m, now, eo), this.i4Row?.(m, now)); if (!er.rgD) { try { drTag(this, er, now); } catch { /* 상황 표시만 */ } }
          let ex = null; try { ex = this.deepTag?.(m, { ...er }, now, { entry, ask, bid, px, rt, loose: 1 }) || null; } catch { ex = null; }
          if (!ex?.no) this.scTry?.(m, now, { kind: 'ev0', row: er, need, x: { at: now, name: this.names?.[m] || nm(m), why: why0, entry, ask, last: px, sp, stopPct: sto.stopPct, tg, mkt, rt, need: Math.min(need, en), need0: Math.min(r3(rt * kOld), en), cap, prof: pNear ? prof : null, su: A?.id || null, f, en, b, sh: er, sg, tk: tks.map(h => h.id), ...(wide ? { wide } : {}), ...(ex?.half ? { dsz: 0.5 } : {}), ...(ex?.tg > 0 && ex.tg < tg ? { tg: ex.tg } : {}) } }); } catch { /* 점수만 */ } }
      }
      return note(`기대 ${en}% < ${need}%`);
    }
    if (sgF === 'sh') { try { this.yjStrongRow?.(m, now, { ask, sp: sto.stopPct, tp: tg, rt, hs: sp / 2 }); } catch { /* 💪 기록만 */ } return null; }
    if (mbF === 'sh') { try { this.mbDeskRow?.(m, now, { ask, sp: sto.stopPct, tp: tg, rt, hs: sp / 2 }); } catch { /* 🛒 기록만 */ } return null; }
    if (lx) { try { this.yjMark?.(m, now, 'lx', 'lx'); } catch { /* 셈만 */ } }
    if (lx) return this.deskLooseSig(m, now, { lx, sig, c, f, A, fC, fE, tks, bid, ask, px, sp, entry, mkt, sto, tg, rt, need, cap, wide, prof, pNear, en, b, LG, sg, tv, sf });
    if (c.fuSt === 'cf') { c.fuSt = 'ev'; fu('ev'); }
    if (!sig) { try { this.yjMark?.(m, now, 'cool', 'cool'); } catch { /* 셈만 */ } } // 🎯 v228.91
    if (!sig) { if (c.fuSt === 'ev') { c.fuSt = 'evx'; fu(null, '같은 코인 5분 안 (그림자 쉼)'); } return null; }
    c.sigAt = now;
    // 🛑 v228.47 학습 손절 (신호 종류 × 코인 · 최소 폭 ~ 상한 안 · 증명 뒤에만 실제 손절로 · 관문 기대는 기본 손절 그대로)
    let ys = null; try { ys = this.ysPlan?.(m, now, { f, s0: sto.stopPct, cap, minD: Math.max(DK.minDist, 2 * (sp || 0), rt || 0) }) || null; } catch { ys = null; }
    // 🔓 v228.44 ⑥ 60초 재시도로 다시 난 같은 신호 (한 번만 · 첫 신호 5분 안): 그림자·깔때기·감사는 첫 신호 것 그대로 (두 번 안 셈)
    const rty = c.rty?.st === 'wait' && now - c.rty.sig <= DK.sigMs && deskRtyOf(this.cfg) !== 'off' ? c.rty : null; if (c.rty && !rty) c.rty = null; if (rty) rty.st = 'used';
    // 💪 v228.91 검사: 강한 코인 완화 실전 신호(sgF)는 그림자·공부 기록(코인 증명·종류 증명·나눠 사기·학습 손절·이익 잠금·감사·하루 신호 수)에 안 넣음 → 완화 길이 보통 매수를 증명해 주지 않음
    const sgX = !!sgF || !!mbF || !!mbE; // 🛒 v228.106 푼 신호도 그림자·공부 기록에 안 넣음 (푼 길이 보통 매수를 증명해 주지 않게)
    // 그림자 (늘 · 실전이어도 같이 적음)
    const v = this.deskL(), ds = this.deskS();
    let sh = rty?.sh || null, dx = rty ? rty.dx || null : null;
    if (!rty) {
      if (!sgX) v.open = (v.open || []).filter(s => !(s.m === m && s.st === 'wait' && !s.sk)); // 📐 v228.70 다른 가족(sk) 그림자는 안 지움
      sh = { ...(sgX ? { sgF: 1 } : {}), at: now, m, bid, ask, mk: mkt ? 1 : 0, s: sto.stopPct, tg, rt, st: 'wait', f: Object.keys(f).filter(k => f[k] && k !== 'F').join(''), ...(tks.length ? { tk: tks.map(h => h.id).join(',') } : {}), ...(LG?.fresh ? { lg: 1 } : {}), ...(sg?.tag ? { sx: sg.tag } : {}), ...this.i4Row?.(m, now), ...(wide ? { wd: 1 } : {}), ...(tv ? { tv } : {}) };
      try { drTag(this, sh, now); } catch { /* 📉 v228.53 상황 표시만 */ } if (sf) sh.sf = sf; // 🧠 v228.70 그때 값
      if (!sgX) v.open.push(sh);
      if (!sgX) { try { this.ladShadow?.(m, sh, now); } catch { /* 🪜 v228.45 나눠 사기 그림자 */ } }
      try { dx = this.deepTag?.(m, sh, now, { entry, ask, bid, px, rt, ...(sgX ? { loose: 1 } : {}) }) || null; } catch { dx = null; } // 🔬📓🗺 v218 거르기 표시 · 증명된 것만 실전 (💪 완화 신호는 깊은 그림자 안 만듦)
      if (!sgX) {
        this.deskLogSave(now); dayBump(ds, 'sig', now); dayBump(ds, 'sh', now); this.dkSaveLater();
        try { this.fnLaneHit?.('desk', 'sig'); this.fnLaneHit?.('desk', 'pass'); } catch { /* 기록만 */ }
      }
      try { this.ui?.deskSig?.(m); } catch { /* 화면 */ }
      if (!sgX) {
        try { if (ys) this.ysOpen?.({ at: now, m, f: sh.f, bid, ask, mk: mkt, s0: sto.stopPct, sL: ys.sL, tg, rt, act: ys.act }, now); } catch { /* 🛑 기록만 */ }
        try { this.dlOpen?.({ at: now, m, bid, ask, mk: mkt, s: sto.stopPct, tg, rt }, now); } catch { /* 🔒 v228.64 이익 잠금 그림자 (기록만) */ }
        this.deskAudit(m, sh, now).catch(() => null); // 🔍 v212 다인 감사 그림자 (기다리지 않음 · 판정만 그림자 줄에)
      }
    } else { try { dayBump(ds, 'rty', now); this.dkSaveLater(); } catch { /* 셈만 */ } }
    c.dxSig = { at: now, dx }; // ⑥ 재시도 때 같은 거르기 표시
    delete (this.dkRe ||= {})[m]; // ↩ 새 신호가 나면 예전 놓친 신호는 버림
    const pr = coinProof(v.rows, m, null, ds.since?.[m] || 0, this.deskBtFor(m, now)), name = this.names?.[m] || nm(m);
    let live = pr.live && deskModeOf(this.cfg) === 'auto', trial = null;
    if (!live && deskModeOf(this.cfg) === 'auto') { try { const z = this.deskTrialOk(m, now); if (z.ok) { live = true; trial = z; } } catch { trial = null; } } // 🟡 시험: 🟢 아닌 코인 · 손해 아님 · 줄인 점수 > 0 → ×0.5 실전
    let fam = null; if (!live && deskModeOf(this.cfg) === 'auto') { try { const z = this.deskFamOk(m, famKeyOf(f), now); if (z.ok) { live = true; fam = z; } } catch { fam = null; } } // 🟢 v228.68 종류 증명: 데스크 전체에서 증명된 종류 → ×0.5 실전
    if (!live) { try { this.yjMark?.(m, now, 'proof', deskModeOf(this.cfg) !== 'auto' ? 'time' : 'proof'); } catch { /* 🎯 셈만 (⚙ 그림자만 = 매수 모드 아님) */ } }
    if (!live) fu(null, deskModeOf(this.cfg) !== 'auto' ? '⚙ 그림자만' : `이 코인 뺌 (${pr.why})`);
    if (!live && now - (c.sayAt || 0) > DK.sayMs) { c.sayAt = now; this.ui?.say?.('DESK', `🎯 ${name}: ${why0} → 그림자 기록 (${pr.why})`); }
    if (live && dx?.no) { try { this.yjMark?.(m, now, 'deep', 'deep'); } catch { /* 🎯 셈만 */ } }
    if (live && dx?.no) { if (now - (c.dxAt || 0) > DK.sayMs) { c.dxAt = now; this.ui?.say?.('DESK', `🎯 ${name}: ${why0} → 안 삼 (${dx.no})`); } try { this.fnLaneHit?.('desk', null, dx.no); } catch { /* 기록만 */ } fu(null, dx.no); }
    else {
      const xp = { ...(sgF ? { sgF: 1 } : {}), at: now, name, why: why0, entry, ask, last: px, sp, stopPct: ys?.act ? ys.sL : sto.stopPct, ...(ys?.sL ? { ys: { s: ys.sL, s0: sto.stopPct, at: sh?.at ?? now, ...(ys.act ? { a: 1 } : {}) } } : {}), tg: dx?.tg > 0 && dx.tg < tg ? dx.tg : tg, mkt, rt, need, need0: r3(rt * kOld), cap, prof: pNear ? prof : null, ...(dx?.half ? { dsz: 0.5 } : {}), su: A?.id || null, ...(A?.px > 0 ? { lvl: A.px } : {}) /* ✅ v228.70 검사: 돌파 기준선 = 자리 봉 종가 */, f, en, b, sh, sg, tk: tks.map(h => h.id), ...(trial ? { trial: trial.why } : {}), ...(fam ? { fam: fam.k } : {}), ...(wide ? { wide } : {}), ...(pr.bt ? { bt: 1 } : {}), ...(ep.evx ? { evx: 1 } : {}), ...(hp ? { hp } : {}), ...(mbF === 'live' || mbE === 'live' ? { mb: this.mbLast?.m === m && this.mbLast.at === now ? `${this.mbLast.g}:${this.mbLast.k}` : mbF ? 'btc5' : 'ev' } : {}) /* 🛒 v228.106 푼 단계 (산 거래 짝) */, ...(mbE === 'live' ? { need: Math.min(need, en), need0: Math.min(r3(rt * kOld), en) } : {}) /* 🛒 풀린 기대 문턱 (다시 걸기·단계 매수 점검도 같은 값) */, ...(rty ? { rty: 1 } : {}) };
      if (live) this.deskTry(m, xp, now).catch(() => null);
      else if (deskModeOf(this.cfg) === 'auto' && !dx?.no && sh && !xp.sgF && !xp.mb /* 🛒 푼 신호는 점수 매수 길 안 씀 */ /* 💪 v228.91 검사: 완화 신호는 점수 매수 길 안 씀 */) { try { this.scTry?.(m, now, { kind: 'main', row: sh, need: 0, x: xp }); } catch { /* 🧠 v228.70 데스크 전체 ⛔ 로 꺼진 신호도 점수로 (코인 자기 ⛔ 는 deskNo 가 막음) */ } }
    }
    return { f, en, live, ...(trial ? { trial: 1 } : {}), ...(fam ? { fam: 1 } : {}) };
  },
  // 🚀⑤ 기대 관문에 막힌 원래 신호도 그림자 (ev:0 · 코인마다 5분에 한 번 · 열린 줄 45개까지) → 기대 관문이 맞는지 증거가 쌓임 (증명·⛔·적중 추정엔 안 씀)
  deskEvShadow(m, now, c, o = {}) {
    if (this.cfg?.deskEvLoose === false || now - (c.evShAt || 0) < DK.sigMs) return null; // 🧠 v228.70 고침: 1초 판단 시계(c.evAt)와 따로 셈 (같은 칸이라 이 그림자가 늘 막혔음)
    const v = this.deskL(); if ((v.open || []).filter(s => s.ev === 0).length >= AL.AI.ev.openMax) return null;
    c.evShAt = now;
    const sh = Object.assign(evRowOf(m, now, o), this.i4Row?.(m, now)); c.evSh = sh; // 📊 v228.70 새 지표 꼬리표
    (v.open ||= []).push(sh); this.dkLogDirty = true;
    try { dayBump(this.deskS(), 'evsh', now); this.dkSaveLater(); } catch { /* 셈만 */ }
    return sh;
  },
  // 🚀⑤ 비용 배수 (1분 메모 · 되돌림이면 말 한 번)
  deskNetK(now = Date.now()) {
    if (this.dkNk && now - this.dkNk.at < 60e3 && now >= this.dkNk.at) return this.dkNk.k;
    let r = { k: DK.netK }; try { r = AL.deskNetK(this.cfg || {}, J.trades().filter(t => !this.cfg?.mode || t.mode === this.cfg.mode), now); } catch { r = { k: DK.netK }; }
    if (r.say) this.ui?.say?.('DESK', r.say);
    this.dkNk = { at: now, k: r.k }; return r.k;
  },
  // 🔓 v228.44 ② 새 문턱 상태 + 데스크 전체 적중률 (1분 메모 · 되돌림이면 말 한 번) → { on, pr: { p, n } | null }
  deskEvNet(now = Date.now()) {
    if (this.dkEn && now - this.dkEn.at < G5.ev.memoMs && now >= this.dkEn.at) return this.dkEn.r;
    let r = { on: false }; try { const st = evNetState(this.cfg || {}, J.trades(), now); if (st.say) this.ui?.say?.('DESK', st.say); r = { on: !!st.on, why: st.why, pr: st.on ? deskPrior(this.deskL().rows) : null }; } catch { r = { on: false }; }
    this.dkEn = { at: now, r }; return r;
  },
  // 🔓 v228.44 ⑥ 잠깐 막힘·주문 놓침으로 못 산 신호 → 60초 뒤 같은 신호 한 번 더 (c.sigAt 를 되돌림 · 값 오름은 ↩ 재진입 몫 · 재시도·재진입·완화는 안 함)
  deskRtyNote(m, x = {}, r = null, now = Date.now()) {
    if (deskRtyOf(this.cfg) === 'off' || x?.re || x?.rty || x?.sc /* 🧠 점수 매수는 재시도 안 함 (점수가 5분마다 다시 봄) */ || r?.pos || !r?.no || !rtyOk(r.no)) return null;
    const c = this.dkC?.[m]; if (!c) return null;
    if (x?.loose) { // 🔓 v228.60 완화 신호도 잠깐 막힘·주문 놓침이면 60초 뒤 한 번 (따로 셈 c.lrty · 사는 길·관문은 그대로)
      if (c.lsigAt !== x.at || c.lrty?.sig === x.at) return null;
      c.lrty = { sig: x.at, at: now, st: 'wait', sh: x.sh || null };
      c.lsigAt = Math.min(c.lsigAt, now + G5.rt.ms - DK.sigMs);
      this.log?.(`🔁 ${x.name || nm(m)}: ${r.no} → 60초 뒤 같은 완화 신호 한 번 더`);
      return c.lrty;
    }
    if (c.sigAt !== x.at || c.rty?.sig === x.at) return null;
    c.rty = { sig: x.at, at: now, st: 'wait', sh: x.sh || null, dx: c.dxSig?.at === x.at ? c.dxSig.dx : null };
    c.sigAt = Math.min(c.sigAt, now + G5.rt.ms - DK.sigMs); // 60초 뒤 다시 신호 (첫 신호 5분 안에서만 재시도로 봄)
    this.log?.(`🔁 ${x.name || nm(m)}: ${r.no} → 60초 뒤 같은 신호 한 번 더`);
    return c.rty;
  },
  // 🎯 v226.31 완화 신호 (원래 규칙 못 넘음 · 기대 ≥ 비용 기준은 넘음): 그림자는 v.lopen → v.lrows 따로 · 🟢 실전 코인 + ⚙ 완화 켜짐이면 ×0.5 실전
  //  원래 신호의 그림자·증명·깔때기·5분 간격·다인 감사 그림자는 안 건드림 (완화 그림자는 말 없이 기록만)
  deskLooseSig(m, now, o = {}) {
    const { lx, sig, c, f, A, fC, fE, tks = [], bid, ask, px, sp, entry, mkt, sto, tg, rt, need, cap, wide = 0, prof, pNear, en, b, tv = null, sf = null } = o;
    if (!sig) return null;
    c.lsigAt = now;
    // 🔓 v228.60 60초 재시도로 다시 난 완화 신호 (한 번만 · 첫 신호 5분 안): 그림자는 첫 신호 것 그대로 (두 번 안 셈)
    const lr = c.lrty?.st === 'wait' && now - c.lrty.sig <= DK.sigMs && deskRtyOf(this.cfg) !== 'off' ? c.lrty : null; if (c.lrty && !lr) c.lrty = null; if (lr) lr.st = 'used';
    const v = this.deskL(), ds = this.deskS(), name = this.names?.[m] || nm(m);
    if (!lr) v.lopen = (v.lopen || []).filter(s => !(s.m === m && s.st === 'wait'));
    const pr = coinProof(v.rows, m, null, ds.since?.[m] || 0, this.deskBtFor(m, now)); // 원래 그림자로만 (완화 줄은 안 씀)
    let lz = { live: false, why: '' }; try { lz = this.deskLooseLive(now); } catch { lz = { live: false, why: '확인 실패' }; }
    const live = !!(pr.live && deskModeOf(this.cfg) === 'auto' && lz.live);
    const sh = { at: now, m, bid, ask, mk: mkt ? 1 : 0, s: sto.stopPct, tg, rt, st: 'wait', f: Object.keys(f).filter(k => f[k] && k !== 'F').join(''), lw: lx.tags.join('·'), ...this.i4Row?.(m, now), ...(live ? { lv: 1 } : {}), ...(wide ? { wd: 1 } : {}), ...(tks.length ? { tk: tks.map(h => h.id).join(',') } : {}), ...(tv ? { tv } : {}), ...(sf ? { sf } : {}) };
    if (!lr) v.lopen.push(sh);
    let dx = null; try { dx = this.deepTag?.(m, lr?.sh || sh, now, { entry, ask, bid, px, rt, loose: 1 }) || null; } catch { dx = null; } // 증명된 깊은 거르기는 그대로 (완화는 깊은 그림자 안 만듦)
    if (!lr) { this.dkLogDirty = true; dayBump(ds, 'lsig', now); dayBump(ds, 'lsh', now); this.dkSaveLater(); } // 저장은 다음 걸음 때 (원래 신호 저장 때를 안 밀어냄)
    let i4w = ''; try { i4w = this.i4Why?.(m) || ''; } catch { i4w = ''; } // 📊 v228.70
    const why0 = famWhy(f, A, fC, fE) + (tks.length ? ` · ${tks.slice(0, 3).map(h => `${h.emoji} ${h.ko}`).join(' · ')}` : '') + (i4w ? ` · ${i4w}` : '');
    const xl = { at: now, name, why: why0, entry, ask, last: px, sp, stopPct: sto.stopPct, tg: dx?.tg > 0 && dx.tg < tg ? dx.tg : tg, mkt, rt, need, cap, prof: pNear ? prof : null, ...(dx?.half ? { dsz: 0.5 } : {}), su: A?.id || null, ...(A?.px > 0 ? { lvl: A.px } : {}) /* ✅ v228.70 검사: 돌파 기준선 = 자리 봉 종가 */, f, en, b, sh: lr?.sh || sh, loose: lx.tags, tk: tks.map(h => h.id), ...(wide ? { wide } : {}), ...(pr.bt ? { bt: 1 } : {}), ...(lr ? { rty: 1 } : {}) };
    // 🧠 v228.70 완화 켜짐(되돌림 아님)인데 데스크 전체 ⛔ 로만 안 사는 신호 → 점수 (코인 자기 ⛔ 는 deskNo 가 막음)
    if (!live) { if (!lr && lz.live && !dx?.no && deskModeOf(this.cfg) === 'auto') { try { this.scTry?.(m, now, { kind: 'loose', row: sh, need: 0, x: xl }); } catch { /* 점수만 */ } } return { f, en, live, loose: 1 }; }
    if (dx?.no) { if (now - (c.dxAt || 0) > DK.sayMs) { c.dxAt = now; this.ui?.say?.('DESK', `🎯 ${name}: 완화 ${why0} → 안 삼 (${dx.no})`); } return { f, en, live: false, loose: 1 }; }
    this.deskTry(m, xl, now).catch(() => null);
    return { f, en, live, loose: 1 };
  },
  // 📏 넓은 손절 켜짐 (⚙ deskWide · 자동 되돌리기 3일 · 30초 메모 · fresh 면 메모 안 씀 · 끌 때·다시 켤 때 한 번 말함)
  deskWideLive(now = Date.now(), fresh = false) {
    const md = deskWideOf(this.cfg);
    if (!fresh && this.dkWz && now - this.dkWz.at < DW.tickMs && now >= this.dkWz.at && this.dkWz.md === md) return this.dkWz.v;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const ds = this.deskS(), r = wideTick(ds, this.cfg || {}, tr, now);
    if (r.ch) this.deskSaveS(ds);
    if (r.say) this.ui?.say?.('DESK', r.say);
    this.dkWz = { at: now, v: r, md };
    return r;
  },
  // 📏 지금 이 코인 손절 폭 상한 (넓은 손절 꺼졌으면 0 · 손실 한도 capOf 보다 넓히지 않음)
  deskWideCap(atrPct, now = Date.now()) {
    let z = null; try { z = this.deskWideLive(now); } catch { z = null; }
    if (!z?.live) return 0;
    try { if (wideCapNo(this.deskS(), now)) return 0; } catch { return 0; } // 📏 하루 6번 다 썼으면 예전 1.2%
    try { return wideCap(atrPct, capOf(this.cfg)); } catch { return 0; }
  },
  // 🟢 v228.68 종류 증명 (30초 메모 · fresh 면 다시 셈 · 자동 되돌리기 같이 · 끌 때 유진 한 줄)
  deskFamState(now = Date.now(), fresh = false) {
    const md = deskFamOf(this.cfg) + famFastOf(this.cfg); // 🎯 v228.x 빨리 실전 ⚙ 이 바뀌면 다시 셈
    if (!fresh && this.dkFm && now - this.dkFm.at < FM.memoMs && now >= this.dkFm.at && this.dkFm.md === md) return this.dkFm.v;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const v = this.deskL(), ds = this.deskS(), proof = famProof(famRows({ rows: v.rows || [], yj: v.yjRows || [], trades: tr, mode: this.cfg?.mode || null, now }), { fast: famFastOf(this.cfg) === 'live' });
    const r = famTick(ds, this.cfg || {}, tr, Object.keys(proof), now, proof);
    if (r.ch) this.deskSaveS(ds);
    for (const t of r.say) this.ui?.say?.('DESK', t);
    const out = { proof, off: { ...(ds.fam?.off || {}) } };
    this.dkFm = { at: now, v: out, md };
    return out;
  },
  // 🟢 이 코인·종류 지금 되나 (🟢 실전 아닌 코인에만 부름) → { ok, why, k } · ⛔ 뺀 코인·자기 기록 손해면 막음
  deskFamOk(m, k, now = Date.now(), fresh = false) {
    if (deskModeOf(this.cfg) !== 'auto') return { ok: false, why: '⚙ 그림자만', k };
    try {
      const z = this.deskFamState(now, fresh), ds = this.deskS(), rows = this.deskL().rows || [];
      const r = { ...famElig({ cfg: this.cfg || {}, proof: z.proof, k, off: z.off, ownNo: famOwnNo(rows, m, ds.since?.[m] || 0), banned: deskBanOf(ds, rows, m) }), k };
      const P = z.proof?.[k]; // 🧮 v228.92 증명 심판: 데스크 전체 종류 증명이 실전으로 쓰이기 전에 (종류마다 · 근거 묶음 수·t·코인 수)
      if (r.ok && !P?.fast && !refLive(`desk:fam:${k}`, !!P?.ok, () => ({ t: P?.t, n: P?.n, df: (P?.n || 0) - 1, coins: P?.coins }), { ko: `🎯 데스크 종류 ${k}`, now })) return { ok: false, why: refWhy(`desk:fam:${k}`) || RF_SAY, k }; // 🎯 v228.x 빨리 실전(대표님 결정 2)으로 연 종류는 심판 대신 더 엄한 되돌리기 (famTick: 최근 15번 손해면 3일 그림자)
      if (!P?.ok) refLive(`desk:fam:${k}`, false);
      return r;
    } catch (e) { return { ok: false, why: `확인 실패: ${e?.message || e}`, k }; }
  },
  // 🟢 👀·⚡ 처럼 deskTry 로 바로 오는 신호: 🟢 실전 아닌 코인이면 종류 증명 표시 (x 에 바로 씀 → 유진 결과 줄도 '(종류 증명)')
  deskFamMark(m, x, now = Date.now()) {
    if (!x || typeof x !== 'object' || x.fam || x.trial || x.loose || x.add || deskModeOf(this.cfg) !== 'auto') return null;
    const k = famKeyOf(x.f, x.sk); if (!k) return null;
    let live = true; try { live = !!coinProof(this.deskL().rows, m, null, this.deskS().since?.[m] || 0, this.deskBtFor(m, now)).live; } catch { live = true; }
    if (live) return null;
    const z = this.deskFamOk(m, k, now); if (z.ok) x.fam = k;
    return z;
  },
  // 📦 v228.68 지금 데스크 동시 보유 상한 (6번째↑ 자리 최근 20번 합 < 0 → 3일 5개 · 30초 메모 · 유진 한 줄)
  deskMaxNow(now = Date.now()) {
    const mx = deskMaxOf(this.cfg);
    if (!(mx > SL.base)) return mx;
    try {
      if (this.dkSl && now - this.dkSl.at < SL.memoMs && now >= this.dkSl.at) return slotCap(mx, this.dkSl.off);
      let tr = []; try { tr = J.trades(); } catch { tr = []; }
      const ds = this.deskS(), r = slotTick(ds, this.cfg || {}, tr, now);
      if (r.ch) this.deskSaveS(ds);
      if (r.say) this.ui?.say?.('DESK', r.say);
      this.dkSl = { at: now, off: r.off };
      return slotCap(mx, r.off);
    } catch { return Math.min(mx, SL.base); }
  },
  // 📋 장치 현황판 두 줄 (폰 · ☁️ 서버 stSlice 같은 글)
  deskYjmLine(now = Date.now()) {
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    let proof = {}; try { proof = this.deskFamState(now).proof; } catch { proof = {}; }
    const held = (this.st?.positions || []).filter(p => p.via === 'desk' && !p.dk?.hot).length;
    return yjmLines({ cfg: this.cfg || {}, proof, ds: this.deskS(), trades: tr, held, cap: this.deskMaxNow(now), now });
  },
  // 🟡 시험 매수 켜짐 (⚙ deskTrial · 자동 되돌리기 3일 · 30초 메모 · fresh 면 메모 안 씀 · 끌 때·다시 켤 때 한 번 말함)
  deskTrialLive(now = Date.now(), fresh = false) {
    const md = deskTrialOf(this.cfg);
    if (!fresh && this.dkTz && now - this.dkTz.at < TRL.tickMs && now >= this.dkTz.at && this.dkTz.md === md) return this.dkTz.v;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const ds = this.deskS(), r = trialTick(ds, this.cfg || {}, tr, now);
    if (r.ch) this.deskSaveS(ds);
    if (r.say) this.ui?.say?.('DESK', r.say);
    this.dkTz = { at: now, v: r, md };
    return r;
  },
  // 🟡 고침: 시험 하루 6번은 주문 내기 전에 셈 (결과 모르는 주문도 셈) · 안 사졌으면(nofill) 돌려줌 → codeBuy onBuy
  deskTrialBump(now = Date.now()) {
    const ds = this.deskS(); dayBump(ds, 'tbuy', now); this.deskSaveS(ds);
    return () => { const d = this.deskS(); const k = d.days?.[kstDay(now)]; if (k?.tbuy > 0) { k.tbuy -= 1; this.deskSaveS(d); } };
  },
  // 📏 넓은 손절 하루 6번도 주문 내기 전에 셈 · 안 사졌으면(nofill) 돌려줌
  deskWideBump(now = Date.now()) {
    const ds = this.deskS(); dayBump(ds, 'wbuy', now); this.deskSaveS(ds);
    return () => { const d = this.deskS(); const k = d.days?.[kstDay(now)]; if (k?.wbuy > 0) { k.wbuy -= 1; this.deskSaveS(d); } };
  },
  // 🟡 이 코인 지금 시험 매수 되나 (🟢 실전 아닌 코인에만 부름) → { ok, why }
  deskTrialOk(m, now = Date.now(), fresh = false) {
    if (deskModeOf(this.cfg) !== 'auto') return { ok: false, why: '⚙ 그림자만' };
    const z = this.deskTrialLive(now, fresh); if (!z.live) return { ok: false, why: z.why };
    const ds = this.deskS(), cap = trialCapNo(ds, now); if (cap) return { ok: false, why: cap };
    let tr = []; try { tr = J.trades().filter(t => t.mode === this.cfg?.mode); } catch { tr = []; } // 🟡 고침: 고르기와 같게 이 모드 거래만 (모의 이익이 실전 시험 점수에 안 섞임)
    let st = null; try { st = suState(); } catch { st = null; }
    return trialCoin({ rows: this.deskL().rows || [], trades: tr, ds, m, st });
  },
  // 📚 v228.38 이 코인 봉 증명 자료 (⚙ deskBt · 3일 끔 · 이 코인 실전이 손해면 null) · coinProof 5번째 값
  deskBtFor(m, now = Date.now(), tr = null) {
    try { this.deskBtLive(now); } catch { /* 되돌리기 확인 실패: 저장된 상태 그대로 */ }
    let T = tr; if (!Array.isArray(T)) { try { T = J.trades(); } catch { T = []; } }
    return btCtx({ cfg: this.cfg || {}, ds: this.deskS(), m, now, trades: T });
  },
  // 📚 봉 증명 자동 되돌리기 (봉 증명으로 산 최근 15번 손익 합 < 0 → 3일 끔 · 30초 메모 · 끌 때 한 번 말함)
  deskBtLive(now = Date.now()) {
    if (this.dkBz && now - this.dkBz.at < BT.tickMs && now >= this.dkBz.at) return this.dkBz.v;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const ds = this.deskS(), r = btTick(ds, this.cfg || {}, tr, now);
    if (r.ch) this.deskSaveS(ds);
    if (r.say) this.ui?.say?.('DESK', r.say);
    this.dkBz = { at: now, v: r };
    return r;
  },
  // 📚 봉 증명 다시 셈 (성격 계산 때 받은 5분봉 그대로 · 코인마다 6시간에 한 번 · 새 요청 0)
  deskBtCalc(m, S, p = {}, now = Date.now(), rt = 0) {
    const ds = this.deskS(); if (!btDue(ds, m, now)) return ds.bt?.[m] || null;
    // 🔧 v228.38 검사: 앞 70% 로 고른 손절/목표면 뒤 30% 줄만 셈 (고른 봉 다시 쓰면 좋아 보임) · 끝 모르면 기본 배수
    const tuned = (p.sK || DK.s0) !== DK.s0 || (p.tK || DK.t0) !== DK.t0, cut = tuned && fin(p.cut) ? p.cut : null;
    const sK = tuned && cut == null ? DK.s0 : p.sK || DK.s0, tK = tuned && cut == null ? DK.t0 : p.tK || DK.t0;
    const R0 = btRows(S, { sK, tK, rt: btCost(this.cfg || {}, rt), cap: Math.min(capOf(this.cfg, false), 1.2), end: now }), R = cut == null ? R0 : R0.filter(r => r.t > cut), st = btStat(R);
    (ds.bt ||= {})[m] = { at: now, n: st.n, m: st.m, sd: st.sd, rows: R.length };
    for (const k of Object.keys(ds.bt)) if (!ds.coins.includes(k) && now - (ds.bt[k]?.at || 0) > BT.keepMs) delete ds.bt[k];
    return ds.bt[m];
  },
  // 🎯 v226.31 완화 켜짐 (⚙ deskLoose · 자동 되돌리기 · 30초 메모 · 끌 때 한 번 말함)
  deskLooseLive(now = Date.now()) {
    const md = deskLooseOf(this.cfg);
    const la = this.cfg?.deskLooseAt || 0; // 🎯 고침 2: ⚙ 다시 저장하면 30초 메모 무시
    if (this.dkLz && now - this.dkLz.at < DL.tickMs && now >= this.dkLz.at && this.dkLz.md === md && this.dkLz.la === la) return this.dkLz.v;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const ds = this.deskS(), r = looseTick(ds, this.cfg || {}, tr, now);
    if (r.ch) this.deskSaveS(ds);
    if (r.say) this.ui?.say?.('DESK', r.say);
    this.dkLz = { at: now, v: r, md, la };
    return r;
  },
  // 🔍 v212 다인 감사 (회의와 같은 검사 · AI 0원): 코인 숫자(coinPick · 3분 메모) → inspDesk → 그림자 줄에 판정 (한 번에 하나)
  async deskAudit(m, sh = null, now = Date.now(), must = false) {
    if (this.cfg?.inspectPanel === 'off' || typeof this.inspDesk !== 'function') return null;
    if (this.dkAuN > 0 && !must) return null;
    this.dkAuN = (this.dkAuN || 0) + 1; // 🔧 v212 검사: 감사마다 따로 셈 (must 가 다른 감사의 표시를 풀지 않게)
    let fetched = false;
    try {
      const pc = (this.dkPick ||= {})[m];
      let pick = pc && now - pc.at < DX.auPickMs ? pc.pick : null;
      if (!pick) {
        let ml = 240; try { ml = this.ph?.()?.minutesLeft ?? 240; } catch { ml = 240; }
        pick = await coinPick(this.api, this.cfg, m, this.names?.[m] || nm(m), ml); fetched = true;
        for (const k of Object.keys(this.dkPick)) if (now - this.dkPick[k].at > DX.auPickMs) delete this.dkPick[k];
        this.dkPick[m] = { at: now, pick };
      }
      const r = this.inspDesk(pick, now);
      if (r && sh) {
        sh.dn = r.v; sh.dpv = r.pv;
        const v = this.deskL(), row = v.rows.find(x => x.t === sh.at && x.m === sh.m); if (row) { row.dn = r.v; row.dpv = r.pv; this.deskLogSave(now); }
      }
      return r && fetched ? { ...r, fetched } : r;
    } catch { return null; } finally { this.dkAuN = Math.max(0, (this.dkAuN || 1) - 1); }
  },
  dkSaveLater() { const now = Date.now(); if (now - (this.dkSavedAt || 0) >= 30e3) { this.dkSavedAt = now; this.deskSaveS(this.deskS()); } },
  // ↩ v228.38 실전 매수 + 값이 올라서만 못 산 신호는 10분 기억 (눌리면 한 번 다시)
  async deskTry(m, x, now = Date.now()) {
    try { this.deskFamMark(m, x, now); } catch { /* 🟢 표시만 */ }
    const r = await this.deskTry0(m, x, now);
    try { this.deskReNote(m, x, r); } catch { /* 기억만 */ }
    try { this.deskRtyNote(m, x, r); } catch { /* 🔓 v228.44 ⑥ 재시도 기억만 */ }
    return r;
  },
  // 🔓 v228.60 잠금(다른 매수 중)만 잠깐 빼고 관문 다시 ('' 이면 잠금만 막음) · 동기라 그사이 다른 길이 못 끼어듦 · 사는 건 그대로 잠금이 막음
  deskFreeNo(m, now = Date.now(), x = {}, ao = {}) { // ➕ ao = { add } (이미 보유 추가 매수면 그대로 넘김)
    const K = ['dkBuying', 'codeIn', 'csIn', 'fastIn', 'clIn', 'buyN'], v = K.map(k => this[k]);
    try { this.dkBuying = false; this.codeIn = null; this.csIn = null; this.fastIn = null; this.clIn = null; this.buyN = 0; return (this.roOn ? '🪟 보기만 창' : '') || this.deskNo(m, now, { trial: !!x.trial, ...(x.fam ? { fam: x.fam } : {}), ...(x.sc ? { sc: 1 } : {}), ...(ao || {}) }) || this.codeNo?.(m, now, 'desk', { ...(x.trial ? { trial: 1 } : {}), ...(x.fam ? { fam: x.fam } : {}), ...(x.sc ? { sc: 1 } : {}), ...(ao || {}) }) || ''; }
    catch (e) { return `확인 실패: ${e?.message || e}`; } finally { K.forEach((k, i) => { this[k] = v[i]; }); }
  },
  // ⏳ 기다림 계획 (⚙ deskRty 켬 · 코인마다 한 명 · 최대 45초 · 신호 5분 안) → { end } | null
  deskWaitPlan(m, x = {}, now = Date.now()) {
    if (deskRtyOf(this.cfg) === 'off' || !this.timer || this.reloading || (this.dkWait ||= new Set()).has(m)) return null; // 근무 멈춤이면 안 기다림
    const end = Math.min(now + (+this.dkWaitMs >= 0 ? +this.dkWaitMs : BW.maxMs), (+x.at || now) + DK.sigMs);
    if (!(end - now >= BW.minMs)) return null;
    try { this.ui?.say?.('DESK', `⏳ ${x.name || nm(m)}: 다른 매수 끝나면 바로 (최대 ${Math.round((end - now) / 1e3)}초)`); } catch { /* 말만 */ }
    return { end };
  },
  // 잠금이 풀리면 'go' · 진짜 이유가 생기면 그 이유 (멈춤·데스크 꺼짐·보유 등) · 시간이 다 되면 '' (잠금은 안 잡음 · 0.5초마다)
  async deskBusyWait(m, x, bw) {
    if (!bw) return '';
    const W = (this.dkWait ||= new Set()); if (W.has(m)) return ''; W.add(m);
    try {
      for (;;) {
        if (Date.now() >= bw.end) return '';
        await new Promise(r => setTimeout(r, Math.max(1, Math.min(+this.dkWaitStep > 0 ? +this.dkWaitStep : BW.stepMs, bw.end - Date.now()))));
        const t = Date.now();
        if (deskRtyOf(this.cfg) === 'off') return '';
        if (!this.timer || this.reloading) return '근무 멈춤'; // 기다리는 사이 멈춤·설정 재시작·보기만 전환 → 주문 안 함
        const real = this.deskFreeNo(m, t, x, bw.ao); if (real) return real;
        if (!(this.dkBuying || this.codeIn || this.csIn || this.fastIn || this.clIn || this.buyN > 0)) return 'go';
      }
    } finally { W.delete(m); }
  },
  // ↩ 놓친 신호 기억 (값이 올라서만 · 재진입은 다시 기억 안 함 · ⚙ deskRe 끔이면 안 함)
  deskReNote(m, x = {}, r = null, now = Date.now()) {
    if (deskReOf(this.cfg) === 'off' || x?.re || x?.sk /* 👀⚡ 새 신호 종류는 재진입 안 함 */ || x?.sc /* 🧠 점수 매수도 */ || r?.pos || !r?.no) return null;
    const q = this.deskBook(m, now);
    if (!reUpMiss(r.no, { ask: q?.ask, ref: x.ask > 0 ? x.ask : x.entry })) return null;
    const p = reMake(x, now); if (!p) return null;
    (this.dkRe ||= {})[m] = p;
    try { dayBump(this.deskS(), 'remiss', now); this.dkSaveLater(); } catch { /* 셈만 */ }
    this.log?.(`↩ ${x.name || nm(m)}: 값이 올라 놓친 신호 기억 (10분 · 신호 값 근처로 눌리면 한 번 다시)`);
    return p;
  },
  // 지금 호가 { bid, ask, imb } (웹소켓 · 3초 조회 · 6초 안 것만)
  deskBook(m, now = Date.now()) {
    const bk = this.dkBk?.[m], fresh = bk && now - bk.at <= 6e3, b = bookNow(m, now) || (fresh ? { bid: +bk.units?.[0]?.bid_price, ask: +bk.units?.[0]?.ask_price } : null);
    return b ? { bid: +b.bid, ask: +b.ask, imb: fresh ? imbOf(bk.units) : null } : null;
  },
  // ↩ 기억한 놓친 신호 살피기 (1초마다 · 한 번에 하나 · 사는 길은 deskTry 그대로)
  deskReTick(now = Date.now()) {
    const R = this.dkRe; if (!R) return null;
    for (const m of Object.keys(R)) {
      const p = R[m];
      if (deskReOf(this.cfg) === 'off' || deskModeOf(this.cfg) !== 'auto' || (this.dkSet && !this.dkSet.has(m))) { delete R[m]; continue; }
      if (now > p.exp) { delete R[m]; continue; }
      if (this.dkBuying) return null;
      const q = this.deskBook(m, now), fs = flowStat(this.dkFl?.[m] || [], now), x = p.x;
      let evNo = '';
      if (q?.ask > 0) { try { evNo = stepEv({ ask: q.ask, entry: x.entry, stopPct: x.ys?.a ? x.ys.s0 : x.stopPct /* 🛑 관문 기대는 기본 손절 */, tg: x.tg, rt: x.rt, need: stepNeed(x), cap: x.cap > 0 ? x.cap : 1.2, prof: x.prof || null, rows: this.deskL().rows.filter(r => r.m === m), evx: this.cfg?.deskEvLoose !== false, beR: DK.beR, pr: x.hp || null }).no || ''; } catch { evNo = '기대 모름'; } }
      const c = reCheck(p, { now, ask: q?.ask, bid: q?.bid, imb: q?.imb, br: fs.br, evNo });
      if (c.drop) { delete R[m]; continue; }
      if (!c.go) continue;
      delete R[m]; // 한 번만
      const sp = (q.ask - q.bid) / ((q.ask + q.bid) / 2) * 100;
      try { dayBump(this.deskS(), 'retry', now); this.dkSaveLater(); } catch { /* 셈만 */ }
      this.log?.(reSay(x.name || nm(m)));
      this.deskTry(m, { ...x, re: 1, at: now, ask: q.ask, last: this.prices?.[m] || q.ask, sp }, now).catch(() => null);
      return m;
    }
    return null;
  },
  async deskTry0(m, x, now = Date.now()) {
    const fu = (k, why = '') => { if (x.loose || x.sk /* 👀⚡ v228.45 새 신호 종류는 깔때기에 안 셈 */ || x.sc /* 🧠 v228.70 점수 매수도 */ || ((x.re || x.rty) && k !== 'buy')) return; /* 🔓 v228.44 ⑥ 재시도도 */ /* ↩ 재진입은 깔때기에 산 것만 셈 */ /* 🎯 v226.31 고침 1: 완화 매수는 깔때기·레인 성적에 안 셈 */ try { fuBump(this.deskS(), k, why, m, now); this.dkSaveLater(); } catch { /* 🟢 v224 셈만 */ } };
    const lane = (...a) => { if (!x.loose && !x.sk && !x.sc) this.fnLaneHit?.(...a); };
    // 🔓 v228.60 다른 매수 잠금에만 막히면: 잠금 없이 다른 관문 먼저 봄 (진짜 이유) → 다 되면 잠금 풀릴 때까지 기다렸다가 관문 전부 다시 (최대 45초 · 신호 5분 안)
    let bw = null, add = null; // ➕ v228.65 이미 보유 추가 매수 (기다린 뒤 다시 볼 때도 새로 셈)
    for (;;) {
      await this.deskWarnLoad(now).catch(() => null); // 🔧 v212 검사: 유의 목록 (2분 안에 읽은 것 · 🔓 다른 데스크 매수 중이어도 읽음: 진짜 이유를 봐야 해서)
      if (x.trial) { let pl = false; try { pl = !!coinProof(this.deskL().rows, m, null, this.deskS().since?.[m] || 0, this.deskBtFor(m, now)).live; } catch { pl = false; } if (pl) { x = { ...x }; delete x.trial; } } // 🟡 고침: 신호 뒤 🟢 가 됐으면 시험 아님 (시험 크기·표시·하루 6번 셈 안 함 · 🟢 길 그대로)
      if (x.fam) { let pl = false; try { pl = !!coinProof(this.deskL().rows, m, null, this.deskS().since?.[m] || 0, this.deskBtFor(m, now)).live; } catch { pl = false; } if (pl || x.trial) { x = { ...x }; delete x.fam; } } // 🟢 신호 뒤 🟢 실전이 됐으면 종류 증명 아님 (원래 길)
      const da = this.deskAddHeld?.(m, x, now) || null; // ➕ v228.62 이미 보유: 수익 중이면 한 번 더 (아니면 정직한 이유)
      if (da?.no) { fu(null, da.no); return { no: da.no }; }
      add = da?.pos || null; const ao = add ? { add } : {}; if (x.fam && !add) ao.fam = x.fam; /* 🟢 v228.68 종류 증명 (deskNo 가 주문 바로 전에 다시 봄) */
      let no = this.dkBuying ? '다른 데스크 매수 중' /* 기다린 사이 다른 데스크가 먼저 잡았어도 (await 뒤 다시 봄) */ : this.deskNo(m, now, { trial: !!x.trial, ...(x.sc ? { sc: 1 } : {}), ...ao }) || this.codeNo?.(m, now, 'desk', { ...(x.trial ? { trial: 1 } : {}), ...(x.sc ? { sc: 1 } : {}), ...ao }) || '';
      if (no && BW.busy.test(no)) {
        const real = this.deskFreeNo(m, now, x, ao); // 🔓 보유·한도·멈춤 등 진짜 이유가 있으면 그것 (잠금보다 먼저 · 사는 것은 그대로 막힘)
        if (real) no = real;
        else { bw ||= this.deskWaitPlan(m, x, now); if (bw) bw.ao = ao; const w = await this.deskBusyWait(m, x, bw); if (w === 'go') { now = Date.now(); bw.went = 1; continue; } if (w) no = w; }
      }
      if (no) { if (no !== '다른 데스크 매수 중') { try { lane('desk', null, no); } catch { /* 기록만 */ } } fu(null, no); return { no }; }
      break;
    }
    let rgz = {}; try { rgz = drLive(this, x, now) || {}; } catch { rgz = {}; } // 📉 v228.53 지는 상황 신호: 실전이면 쉼·반만 (그림자 판정 그대로)
    if (rgz.no) { try { lane('desk', null, rgz.no); } catch { /* 기록만 */ } fu(null, rgz.no); return { no: rgz.no }; }
    this.dkBuying = true;
    try {
      // 🔍 v212 다인 감사가 증명(실전)됐으면: 다인이 '안 사기'·'🪝 대기'면 안 삼 (못 보면 예전 그대로)
      let waited = false;
      if (this.cfg?.inspectPanel !== 'shadow' && this.deskS().dn?.live) { // 🧪 v228.228 ⚙ 다인 그림자면 증명돼도 안 막음 (연습만)
        const sh = x.sh, r = sh?.dn && now - sh.at <= DX.auFresh ? { v: sh.dn } : await this.deskAudit(m, sh || null, now, true);
        waited = !!r?.fetched;
        if (r && (r.v === 'N' || r.v === 'W')) { const why = `🔍 다인 감사: ${r.v === 'W' ? '🪝 대기' : '안 사기'}`; try { lane('desk', null, why); } catch { /* 기록만 */ } this.ui?.say?.('INSP', `🔍 ${x.name || nm(m)} 전담 데스크 매수 감사 → ${r.v === 'W' ? '🪝 대기' : '안 사기'} (증명된 감사 · 안 삼)`); fu(null, why); return { no: why }; }
      }
      // 🔧 v212 검사: 감사(네트워크)를 기다렸으면 지금 매도호가를 다시 봄 · 모르거나 0.3% 넘게 움직였으면 안 삼
      { const t1 = Date.now(), bk = bookNow(m, t1), dk = this.dkBk?.[m], a = +(bk?.ask ?? (dk && t1 - dk.at <= 6e3 ? dk.units?.[0]?.ask_price : NaN));
        const ref = x.ask > 0 ? x.ask : x.entry;
        if (waited && !(a > 0)) { fu(null, '감사 뒤 호가 모름'); return { no: '감사 뒤 호가 모름' }; }
        if (bw?.went && !(a > 0)) { fu(null, '기다린 뒤 호가 모름'); return { no: '기다린 뒤 호가 모름' }; } // 🔓 v228.60 기다렸으면 지금 값을 꼭 봄
        if (a > 0 && ref > 0 && Math.abs(a / ref - 1) * 100 > DK.pxDrift) { const why = `값이 움직임 (${r2((a / ref - 1) * 100)}%)`; try { lane('desk', null, why); } catch { /* 기록만 */ } fu(null, why); return { no: why }; }
        // 🔓 v228.60 기다렸으면 지금 매도호가로 기대 다시 셈 (관문과 같은 공식 · 모자라면 안 삼)
        if (bw?.went && Number.isFinite(+stepNeed(x))) { let en = ''; try { en = stepEv({ ask: a, entry: x.entry, stopPct: x.ys?.a ? x.ys.s0 : x.stopPct, tg: x.tg, rt: x.rt, need: stepNeed(x), cap: x.cap > 0 ? x.cap : 1.2, prof: x.prof || null, rows: this.deskL().rows.filter(r => r.m === m && !r.wd), evx: this.cfg?.deskEvLoose !== false, beR: DK.beR, pr: x.hp || null, keepTg: deskRtyOf(this.cfg) !== 'off' }).no || ''; } catch { en = '기대 모름'; } if (en) { try { lane('desk', null, en); } catch { /* 기록만 */ } fu(null, en); return { no: en }; } } }
      // 🎯 v226.31 고침 1: 완화 매수는 주문 바로 전에 자동 되돌리기를 다시 봄 (30초 메모 안 씀 · 방금 닫힌 거래까지)
      if (x.loose) { let lz = null; try { this.dkLz = null; lz = this.deskLooseLive(Date.now()); } catch { lz = null; } if (!lz?.live) return { no: lz?.why || '완화 꺼짐' }; }
      if (x.wide) { let wz = null; try { wz = this.deskWideLive(Date.now(), true); } catch { wz = null; } if (!wz?.live) { fu(null, wz?.why || '넓은 손절 꺼짐'); return { no: wz?.why || '넓은 손절 꺼짐' }; } const wn = wideCapNo(this.deskS(), Date.now()); if (wn) { fu(null, wn); return { no: wn }; } } // 📏 주문 바로 전에 자동 되돌리기·하루 6번 다시 봄
      fu('gate'); // 🟢 v224 관문(데스크·코드 매수 점검) 통과 → 주문 길로
      let tr = []; try { tr = J.trades(); } catch { tr = []; }
      const rp = (r0 => r0?.kind === '3d' && !r0.also)(coinRest(tr, m, now, this.cfg.mode)); // 🚀④ 3일 쉼 중 🧪 맛보기 (×0.5 · 일지 ai.rp)
      const n = liveCount(tr, m, this.cfg.mode), dsk = deskSizeK(tr, m, this.cfg.mode), sizeK0 = (x.sc ? this.scHalf?.(tr) ?? dsk : dsk) /* 🧠 v228.70 점수 매수 처음 30번 ×0.5 → 그 뒤 평소 */ * (x.dsz > 0 && x.dsz < 1 ? x.dsz : 1) * (rp ? AL.AI.probe.k : 1), sizeK1 = x.trial ? trialSizeK(x.dsz) * (rp ? AL.AI.probe.k : 1) /* 🟡 시험 ×0.5 (깊은 거르기 ×0.5 면 곱함) */ : x.loose ? looseSizeK(sizeK0) : x.fam ? famSizeK(sizeK0) /* 🟢 v228.68 종류 증명 ×0.5 (원래 크기 위에 곱함 · 안 키움) */ : sizeK0, sizeK2 = x.wide ? r3(sizeK1 * DW.half) /* 📏 새 실전 길 ×0.5 (그 위에 codeBuy 가 ×1.2÷손절%) */ : sizeK1;
      let evK = 1; if (x.evx) { try { evK = evxSizeK(tr, this.openAll?.() || this.st?.positions || [], this.cfg.mode); } catch { evK = G5.ev.half; } } const sizeK3a = evK < 1 ? r3(sizeK2 * evK) : sizeK2, sizeK3 = rgz.k > 0 && rgz.k < 1 ? r3(sizeK3a * rgz.k) : sizeK3a; /* 📉 v228.53 지는 상황 ×0.5 (줄이기만) */ // 🔓 v228.44 ② 새 문턱 덕분에만 산 매수 첫 20번 ×0.5 // 🎯 v226.31 완화 매수 ×0.5 (곱함 · 5,000원 아래면 codeBuy 가 안 삼) // 🔧 v212 첫 20번 ×0.5 · 그 뒤 최근 20번 합계 ≥ 0 이면 ×1 (🔥 v219 급등은 하준)
      // 🛑 v228.47 검사: 학습 손절이 기본보다 넓으면 크기 줄임 (데스크는 보통 최대 비중이 크기를 정해 risk.js 가 손절 폭으로 안 줄임 → 손절까지 잃는 돈 그대로)
      let ysK = x.ys?.a && !x.wide /* 📏 넓은 손절은 codeBuy 가 ×1.2÷손절% 로 이미 맞춤 */ && x.ys.s > x.ys.s0 ? Math.floor(Math.min(1, (x.ys.s0 + (+x.rt || 0)) / (x.ys.s + (+x.rt || 0))) * 1000) / 1000 : 1, sizeK = ysK < 1 ? Math.floor(sizeK3 * ysK * 1000) / 1000 : sizeK3;
      const depth = (() => { try { const u = this.dkBk?.[m]?.units || []; return u.slice(0, 3).reduce((a, q) => a + (+q.ask_price || 0) * (+q.ask_size || 0), 0) || undefined; } catch { return undefined; } })();
      let sn = null; if (!x.loose) try { sn = this.deskStudySnap?.(m, x, now) || null; } catch { sn = null; } // 🎯 v226.31 완화 매수는 공부 기록에 안 넣음 // 🎓 v215 오답노트용 산 때 표시
      let btp = false; try { btp = !x.trial && !!coinProof(this.deskL().rows, m, null, this.deskS().since?.[m] || 0, this.deskBtFor(m, now, tr)).bt; } catch { btp = false; } // 📚 봉 증명으로 🟢 된 코인 (자동 되돌리기 셈)
      const reK = (x.sc ? '🧠 ' : '') + (x.re ? '↩ 눌림 재진입 ' : x.sk ? `${x.sk === 'uplead' ? '👀' : x.sk === 'tl' ? '📐' : '⚡'} ` : ''); // 📐 v228.70 추세선 돌파
      let lad = null; if (!add) try { lad = this.ladPlanFor?.(m, x, now) || null; } catch { lad = null; } // 🪜 v228.45 나눠 사기 (증명된 뒤 · 지정가 신호만)
      let tn = ''; try { tn = this.yjTunedKinds?.(now) || ''; } catch { tn = ''; } // 🔧 바뀐 기준으로 산 거래 (자동 되돌리기 셈)
      const xs = !add && (this.openAll?.() || this.st?.positions || []).filter(p => p.via === 'desk' && !p.dk?.hot).length >= SL.base; // 📦 v228.68 6번째↑ 자리로 사는 거래 (자동 되돌리기 셈)
      const yai = { ...(x.sgF ? { sgF: 1 } : {}) /* 💪 v228.91 유진 강한 코인 완화 매수 (자동 되돌리기 셈) */, ...(x.sk ? { yk: x.sk } : {}), ...(tn ? { tn } : {}), ...(x.fam ? { fm: x.fam } : {}), ...(xs ? { xs: 1 } : {}) }; // 🟢📦 v228.68 일지 꼬리표 (pos.ai → trade.ai)
      // 🏁 v228.209 목표·손절 ×1.25 (금액 ×0.8 · 1.2% 안일 때만 · 📏 넓은 손절·더 사기·🪜·🔥 은 그대로)
      let yw = null; try { if (!add && !lad && !x.wide && !x.hot && !wideCheck(this, tr) && wideOn(this.cfg)) { const w = widen(x.tg, x.stopPct, Math.min(DW.base, capOf(this.cfg))); if (w && !(estKrw(this, x.stopPct, sizeK * w.k, roundTripPct(this.cfg)) < 5500)) { yw = { tg: x.tg, sl: x.stopPct }; x = { ...x, tg: w.tg, stopPct: w.sl }; sizeK = Math.floor(sizeK * w.k * 1000) / 1000; } } } catch { yw = null; }
      let r = null; try { r = await this.codeBuy({ m, name: x.name, px: x.entry, last: x.last, stopPct: x.stopPct, targetPct: x.tg, via: 'desk', tag: '🎯', who: 'DESK', ...(add ? { add } : {}), text: (add ? '➕ 보유 중 추가 매수 · ' : '') + reK + (x.trial ? trialSay(x.name || nm(m), x.why) : x.fam ? `🎯 ${x.name || nm(m)}: ${x.why} → 🟢 ${famKo(x.fam)} 종류 증명 매수 (×${sizeK1} · 아직 증명 전 코인)` : x.loose ? looseSay(x.name || nm(m), x.loose) /* 🎯 v226.31 고침 1: 짧게 (이유는 thesis) */ : `🎯 ${nm(m)}: ${x.why} → ${rp ? '🧪 쉼 맛보기 ' : ''}매수${sizeK1 < 1 ? ` (×${sizeK1} · 실전 ${n + 1}/${DK.halfN})` : ''}`) + (x.wide ? ` · 📏 손절 −${x.stopPct}% (ATR 맞춤) → 크기 ×${DW.half}×${wideK(x.stopPct)}` : '') + (x.ys?.a ? ` · 🛑 학습 손절 −${x.ys.s}% (기본 −${x.ys.s0}%)` : '') + (rgz.k ? ` · 📉 ${x.sh?.rg === 'v' ? '급변장' : x.sh?.rg === 't' ? '추세장' : '횡보장'}에서 지는 신호 ×${rgz.k}` : ''),
        sizeK, ...(x.trial ? { trial: 1 } : {}), ...(x.fam ? { fam: x.fam } : {}), ...(x.sc ? { sc: 1 } : {}) /* 🧠 codeNo → deskNo 점수 몫 */, ...(x.wide ? { wide: x.wide } : {}), ...(rp ? { ai: { rp: 1, lane: 'desk' } } : {}), ...(Object.keys(yai).length ? { ai: { ...(rp ? { rp: 1, lane: 'desk' } : {}), ...yai } } : {}) /* 👀⚡🔧 일지 꼬리표 yk·tn */, ...(lad ? { lad } : {}), su: x.su || undefined, spread: x.sp, depth, maxMove: DK.pxDrift, /* 🔧 v222 호가·매수호가를 기다린 뒤에도 ±0.3% */ ...(x.mkt ? {} : { maker: this.deskMaker(m, x) }), thesis: `🎯 전담 데스크${x.sk ? ` (${x.sk === 'uplead' ? '👀 업비트 먼저 오름' : x.sk === 'tl' ? '📐 추세선 돌파' : '⚡ 체결 몰림'})` : ''}${x.re ? ' (↩ 눌림 재진입)' : ''}${scTag(x.sc)}${btp ? ' (📚 bt 증명)' : ''}${x.trial ? ` (🟡 시험 ×${TRL.half} · ${x.trial})` : ''}${x.fam ? ` (🟢 종류 증명 ×${FM.half} · ${famKo(x.fam)})` : ''}${xs ? ' (📦 6번째↑ 자리)' : ''}${x.loose ? ' (완화 매수 ×0.5)' : ''}${x.evx ? ` (🔓 비용 한 번만${evK < 1 ? ` ×${evK}` : ''})` : ''}${x.rty ? ' (🔁 60초 재시도)' : ''}${x.wide ? ` (📏 넓은 손절 −${x.stopPct}% · 크기 ×${DW.half}×${wideK(x.stopPct)})` : ''}${x.ys?.a ? ` (🛑 학습 손절 −${x.ys.s}%${ysK < 1 ? ` · 크기 ×${ysK}` : ''})` : ''}: ${x.why} · 기대 ${x.en}%`,
        extra: (f = null) => ({ maxMin: DK.maxMin, beR: DK.beR, dk: { f: Object.keys(x.f).filter(k => x.f[k] && k !== 'F').join(''), en: x.en, ...(sn ? { sn } : {}), ...entTag(f), ...(x.loose ? { loose: 1, lw: x.loose.join('·') } : {}), ...(x.trial ? { trial: 1 } : {}), ...(x.fam ? { fam: 1, fk: x.fam } : {}), ...(xs ? { xs: 1 } : {}), ...(x.wide ? { wide: 1 } : {}), ...(x.re ? { re: 1 } : {}), ...(btp ? { bt: 1 } : {}), ...(x.evx ? { evx: 1 } : {}), ...(x.rty ? { rty: 1 } : {}), ...(x.sk ? { sk: x.sk } : {}), ...(x.sc ? { sc: 1, sev: x.sc.ev } : {}) /* 🧠 v228.70 */, ...(x.ys?.s > 0 ? { ys: { s: x.ys.s, s0: x.ys.s0, ...(x.ys.a ? { a: 1 } : {}) } } : {}) /* 🛑 v228.47 보유 카드 */, ...drDk(x, rgz) }, ...entRebase(f, { entry: x.entry, stopPct: x.stopPct, tg: x.tg, keep: deskRtyOf(this.cfg) !== 'off' }) }) }, now, x.trial || x.wide ? () => { const u1 = x.trial ? this.deskTrialBump(now) : null, u2 = x.wide ? this.deskWideBump(now) : null; return () => { u1?.(); u2?.(); }; } : null); } catch (e) { fu(null, '주문 오류'); throw e; } // 🔧 v224 검사: 오류도 셈 · 🎯 v225 산 방식 · 비싸게 사졌으면 목표는 신호 때 값
      if (r?.miss) { const ds = this.deskS(); if (x.loose) dayBump(ds, 'lmiss', Date.now()); else dayBump(ds, 'miss', Date.now()); /* 🔧 v225 검사: 안 산 게 정해진 때 (최대 ~1분 뒤) */ this.dkSaveLater(); try { lane('desk', null, String(r.no || '안 사짐').replace(/^.*\((.*)\)$/, '$1')); } catch { /* 기록만 */ } } // 🎯 v225 안 산 이유 셈
      if (r?.pos && yw && !r.add) { try { markWide(r.pos.id, yw.tg, yw.sl); } catch { /* 셈만 */ } }
      if (r?.pos && rp) { try { AL.probeUse('desk', m, now); } catch { /* 셈만 */ } } // 🚀④ 맛보기 하루 2번
      if (r?.pos && x.ys?.at && !r.add) { try { this.ysBought?.(m, x.ys.at); } catch { /* 🛑 기록만 */ } }
      if (r?.pos) { if (!r.add) try { this.deskStudyBuy?.(r.pos, sn); } catch { /* 🎓 기록만 */ } const ds = this.deskS(); dayBump(ds, x.loose ? 'lbuy' : 'buy', now); if (x.re) dayBump(ds, 'rebuy', now); if (x.fam && !r.add) dayBump(ds, 'fbuy', now); /* 🟢 오늘 종류 매수 */ if (x.sc) dayBump(ds, 'scbuy', now); this.deskSaveS(ds); try { lane('desk', 'buy'); } catch { /* 기록만 */ } fu('buy'); }
      else fu(null, r?.no ? `주문 길: ${r.no}` : '주문 안 됨 (지정가 안 사짐 등)');
      return r;
    } finally { this.dkBuying = false; }
  },
  // 🎯 v225 매수호가 대기 계획 (⚙ deskEntry 'step' 단계별 · 'maker' 예전) · 모의는 그림자와 같은 체결 규칙
  deskMaker(m, x) {
    const paper = !this.broker?.live, T = DK.makerMs / 1e3;
    if (deskEntryOf(this.cfg) === 'maker') return { T, skip: true, ...(paper ? { paperFill: () => this.deskPaperFill(m, x.entry) } : {}) };
    const ev = ask => stepEv({ ask, entry: x.entry, stopPct: x.ys?.a ? x.ys.s0 : x.stopPct /* 🛑 v228.47 관문 기대는 기본 손절 */, tg: x.tg, rt: x.rt, need: stepNeed(x), cap: x.cap > 0 ? x.cap : 1.2, prof: x.prof || null, rows: (() => { try { return this.deskL().rows.filter(r => r.m === m && !r.wd /* 📏 */); } catch { return []; } })(), evx: this.cfg?.deskEvLoose !== false, beR: DK.beR, pr: x.hp || null, keepTg: deskRtyOf(this.cfg) !== 'off' }).no; // 🔓 v228.44 ② 같은 적중 추정 · ⑥ 신호 때 목표 % // 🔧 v228.31 검사: 다시 걸기·시장가 따라 사기도 관문과 같은 기대 공식
    const pre = () => { const md = deskModeOf(this.cfg); if (md !== 'auto') return md === 'off' ? '전담 데스크 꺼짐' : '전담 데스크 그림자만'; return this.deskStepNo(m); }; // 🔧 v225 검사: 다시 걸기·시장가 전 길 관문
    return { T, skip: true, step: { ref: x.entry, rp: DK.rpN, rpT: DK.rpMs / 1e3, drift: DK.stepDrift, down: DK.pxDrift, ev, pre },
      ...(paper ? { paperFill: (bid = x.entry, ms = DK.makerMs) => this.deskPaperFill(m, bid, ms), book: () => { const b = bookNow(m), k = this.dkBk?.[m]; return b?.bid > 0 ? b : k && Date.now() - k.at <= 6e3 ? { bid: +k.units?.[0]?.bid_price, ask: +k.units?.[0]?.ask_price } : null; } } : {}) };
  },
  // 🔧 v225 검사: 단계별 매수 도중 다시 볼 관문 ('' 이면 됨) · 자기 매수(보유 수·하루 횟수·사는 중 잠금)는 이미 셈 → 세는 관문은 빼고 봄
  deskStepNo(m, now = Date.now()) {
    try {
      if (this.st?.kill) return '새 매수 멈춤';
      { const mw = this.macroBlock?.(); if (mw) return mw; }
      if (this.st?.upBlock?.[m] > now) return '업비트 유의·거래지원 종료 공지';
      if (this.st?.reMeet?.market === m) return '🔁 재회의 기다리는 중';
      { const hp = this.hourPaused?.(); if (hp) return hp; }
      let tr = []; try { tr = J.trades(); } catch { tr = []; }
      { const rn = this.deskRestNo(tr, m, now); if (rn) return rn; } // 🚀④
      return this.deskWarnNo(m, now) || '';
    } catch (e) { return `확인 실패: ${e?.message || e}`; }
  },
  // 🔧 v212 검사: 모의 모드 지정가 = 그림자와 같게 (20초 안에 매수호가 아래로 체결이 찍혀야 사짐)
  async deskPaperFill(m, bid, T = DK.makerMs, step = 500) {
    const t0 = Date.now();
    for (;;) {
      const f = this.dkFl?.[m] || [];
      for (let i = f.length - 1; i >= 0 && f[i].t >= t0; i--) if (f[i].p > 0 && f[i].p < bid) return true;
      if (Date.now() - t0 >= T) return false;
      await new Promise(r => setTimeout(r, step));
    }
  },
  // 🔧 v212 검사: 증명 때 기술 목록 고정 (since 뒤 처음 본 '가족으로 셀 기술' · 그 뒤엔 안 늘어남)
  deskTechLock(m, now = Date.now()) {
    const ds = this.deskS(), L = (ds.tlock ||= {});
    if (!L[m]) { const ev = this.deskTechEv(m, now), ids = Object.entries(ev || {}).filter(([, e]) => techOk(e)).map(([id]) => id); if (!Object.keys(ds.tech?.[m]?.ids || {}).length) return new Set(); L[m] = { at: now, ids }; this.dkSaveLater(); }
    return new Set(L[m].ids || []);
  },
};
// 🚀⑤ 기대 관문 전 그림자 줄 만들기 (🧠 v228.70 점수 특징 sf · 장세 rg 도 적음 · 그림자 쉼이면 점수만 이 모양으로 봄)
export function evRowOf(m, now, o = {}) {
  const { bid, ask, mkt, sto, tg, rt, f = {}, tks = [], LG = null, sg = null, tv = null, sf = null } = o;
  const sh = { at: now, m, bid, ask, mk: mkt ? 1 : 0, s: sto.stopPct, tg, rt, st: 'wait', f: Object.keys(f).filter(k => f[k] && k !== 'F').join(''), ev: 0, ...(tks.length ? { tk: tks.map(h => h.id).join(',') } : {}), ...(LG?.fresh ? { lg: 1 } : {}), ...(sg?.tag ? { sx: sg.tag } : {}), ...(tv ? { tv } : {}), ...(sf ? { sf } : {}) };
  try { const rg = drNow(now); if (rg) sh.rg = rg; } catch { /* 장세 모름 */ }
  return sh;
}
// 콘솔 한 줄: 'VWAP 눌림 + 매수벽 + 체결 쏠림'
export function famWhy(f, A, fC, fE) {
  const out = [];
  if (f.E) out.push(fE?.touch ? 'VWAP 눌림' : '지지 반등');
  if (f.A) out.push(`📐 ${SU_KO[A?.id] || '자리'}`);
  if (f.C) out.push(fC?.wall ? '매수벽' : '호가 매수 우위');
  if (f.B) out.push('체결 쏠림');
  if (f.D && !f.E) out.push('추세 위');
  if (f.G) out.push('⚡ 선행 신호');
  return out.join(' + ');
}
// 🔧 v228.45 줄마다 그때 값: B 매수 비율 분위 · C 매수 우위 분위 · E 1분 RSI (표본 30개↑ 일 때만)
export function tvOf(fs, smp = {}, imb = null, m1 = null) {
  const rank = (x, xs) => { const a = (xs || []).filter(fin); if (!fin(x) || a.length < DK.sampMin) return null; let k = 0; for (const y of a) if (y <= x) k++; return r3(k / a.length); };
  const o = {}, bq = rank(fs?.br, smp.br), cq = rank(imb, smp.imb);
  if (bq != null) o.Bq = bq; if (cq != null) o.Cq = cq; if (fin(m1?.rsiMin)) o.Ersi = r2(m1.rsiMin);
  return Object.keys(o).length ? o : null;
}
// 👀⚡🔧🪜 v228.45 새 모듈에 데스크 함수 넘김 (서로 부르는 고리 없이) · 엔진 메서드에 합침
yjInstall({ shStep, deskStop, hitEst, expNet, deskClusters, deskModeOf, tickOf, capOf: cfg => Math.min(capOf(cfg), suCapOf(cfg)), stopCapOf });
i4Install({ shStep, deskStop, DK, tickOf, costOf, capOf: cfg => Math.min(capOf(cfg), suCapOf(cfg)) }); // 📊 v228.70
Object.assign(methods, yjUpMethods, yjLadMethods, daMethods, scMethods, i4Methods); // ➕ v228.62 · 🧠 v228.70
