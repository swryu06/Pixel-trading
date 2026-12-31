// 코드 안전장치. AI가 무엇을 말해도 여기를 넘을 수 없습니다.
import { SCALP, scalpTrail } from './sim.js';
import { ownExit } from './tp3.js'; // 📈📦 v204
import { aiTrueOut } from './aitrue.js'; // 💸 v228.41 진짜 하루 AI 상한
import { tickWiden } from './tickfix.js'; // 📐 v228.111 손절 호가 3칸↑
import { ttEnd } from './tktime.js'; // 🎯 v228.121 시간 끝: 시간 익절 · 본전 지정가
import { yxHold, yhOn } from './yjhold.js'; // ⏳ v228.209 유진 만기 예외
import { twExit } from './tkwin.js'; // 🎯 이긴 매매 키우기 (W · 묶음이 증명돼 실전일 때 산 보유만)
export const MIN_ORDER_KRW = 5000;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function roundTripPct(cfg) { return (cfg.feePct + cfg.slippagePct) * 2; }

// 🤝 v228.32 동시 보유 수 = 코인 수 (같은 코인의 코드 몫·회의 몫은 한 자리 · 코인을 모르는 줄은 따로 셈)
export const openSlots = (ps = []) => new Set((ps || []).map((p, i) => p?.market || `#${i}`)).size;
// 신규 진입을 막는 이유 (없으면 '')
export function entryBlock({ ph, st, cfg, equity, unrealized = 0, market }) {
  if (st.kill) return '⏸ 새 매수 멈춤 중 (보유 손절·정리는 계속)';
  if (ph.phase !== 'trade') return ph.phase === 'off' ? '폰 사용 시간이 아님' : '반납 시간이 가까워 신규 진입 금지';
  if (st.day.trades >= cfg.maxTradesPerDay) return `오늘 매수 ${cfg.maxTradesPerDay}회를 다 씀`;
  if (openSlots(st.positions) >= cfg.maxOpen) return `동시 보유 ${cfg.maxOpen}개 한도`; // 🤝 v228.32 같은 코인 두 몫(코드·회의)은 한 자리
  if (market && st.positions.some(p => p.market === market)) return '이미 보유 중인 코인';
  const base = st.day.startEquity || equity;
  if (st.day.blocked) return st.day.blocked;
  if ((st.day.realized + unrealized) <= -base * cfg.dailyLossPct / 100) return `오늘 손실 한도 -${cfg.dailyLossPct}% 도달`;
  return ''; // 🔧 v199 AI 예산은 여기서 안 봄 (⚡ 빠른 돌파·🚩 선발대 같은 코드 매수는 AI 0원) → AI 회의를 열 때만 aiMeetOut
}
// 🔧 v199 AI 예산: 다 쓰면 AI 회의(매수 회의·재확인)만 안 엶 · 코드 매수·손절·매도는 그대로 (매도 회의는 코드 규칙으로)
//  복기·잡담·보고·교훈(곁 일)은 하루 예산의 AI_SIDE.k 까지만 (회의 몫을 지킴) · 서킷 브레이커 비용 한도는 예산 × AI_SIDE.brake (넘으면 고장으로 봄)
export const AI_SIDE = Object.freeze({ k: 0.25, brake: 1.5 }); // 🔧 v199 검토: 브레이커 ×2 → ×1.5 (예산 밑에서 시작한 회의 한 번 넘침은 덮고, 새는 고장은 덜 씀)
export function aiMeetOut(day = {}, cfg = {}) {
  const b = +cfg.aiDailyBudgetKRW || 0;
  if ((+day.aiKRW || 0) >= b) return `오늘 AI 비용 한도 ${b.toLocaleString()}원 도달 (AI 회의만 쉼 · 코드 매수·손절·매도는 그대로)`;
  return aiTrueOut(day, cfg); // 💸 v228.41 초기화해도 실제 사용액이 상한을 넘으면 오늘은 끝
}
export function aiSideOut(day = {}, cfg = {}) {
  const b = +cfg.aiDailyBudgetKRW || 0, cap = Math.round(b * AI_SIDE.k);
  if ((+day.aiKRW || 0) >= b) return '오늘 AI 예산 다 씀';
  { const t = aiTrueOut(day, cfg); if (t) return t; } // 💸 v228.41
  return (+day.aiSide || 0) >= cap ? `복기·보고 몫(하루 예산의 ${Math.round(AI_SIDE.k * 100)}% · ${cap.toLocaleString()}원) 다 씀` : '';
}

// 🚫 찔끔 매수 바닥(원): 평소 크기(손실 한도로 정한 크기·한 종목 한도 중 작은 쪽) × minSizePct
//  🔧 v199 동시 보유 수에 맞춤: 바닥은 max(POS_MIN_KRW, 자본 ÷ 동시 보유 수) 보다 높지 않음 → 현금이 줄어도 ⚙ maxOpen 개까지 작게 삼
//   POS_MIN_KRW 2만 원: 빗썸 최소 주문 5천 원 × 2 (절반 익절 뒤 남은 절반도 손실 뒤 5천 원↑) · 매도 점검 AI 비용(몇 원~십몇 원)이 0.1%를 안 넘는 크기
//   수수료·미끄러짐은 % 라 크기와 상관없음 · 이보다 작게는 안 삼
export const POS_MIN_KRW = 20000;
export const fitKRW = (cfg, equity) => Math.max(POS_MIN_KRW, (+equity || 0) / Math.max(1, Math.floor(+cfg?.maxOpen || 1)));
export function floorKRW({ cfg, equity, stopPct, dayLossLeftKRW = Infinity }) {
  const riskKRW = Math.min(equity * cfg.riskPerTradePct / 100, dayLossLeftKRW);
  const normal = Math.min(riskKRW / ((stopPct + roundTripPct(cfg)) / 100), equity * cfg.maxPositionPct / 100);
  return Math.min(Math.max(0, normal) * clamp((cfg.minSizePct ?? 50) / 100, 0, 1), fitKRW(cfg, equity));
}
// ⚙ 화면 글: 한 번에 사는 크기 · 동시 보유 수에 맞춘 바닥 · 하루 매수 횟수가 동시 보유 수보다 적으면 알림
export function fitNote(cfg = {}, equity = 0) {
  const eq = +equity || +cfg.capitalKRW || 0; if (!(eq > 0)) return '';
  const cap = Math.round(eq * (+cfg.maxPositionPct || 0) / 100), fit = Math.round(fitKRW(cfg, eq)), w = n => n.toLocaleString();
  return `한 번에 최대 ${w(cap)}원 · 현금이 모자라면 ${w(fit)}원까지 줄여 삼 (동시 보유 ${cfg.maxOpen}개 · 최소 ${w(POS_MIN_KRW)}원)` + (+cfg.maxTradesPerDay < +cfg.maxOpen ? ` · ⚠ 하루 매수 ${cfg.maxTradesPerDay}회 < 동시 보유 ${cfg.maxOpen}개` : '');
}
// 💸 회의 전 현금 점검용: 어떤 계획이든 사려면 필요한 최소 현금(원, ×0.995 전). 손절을 가장 넓게 잡을 때 평소 크기가 가장 작음
//  held: 이미 들고 있는 코인(🚩 선발대 채우기·➕ 추가 매수)이면 들고 있는 금액만큼 바닥에서 뺌
export function cashNeed({ cfg, equity, dayLossLeftKRW = Infinity, scalp = false, held = 0 }) {
  return Math.max(MIN_ORDER_KRW, floorKRW({ cfg, equity, stopPct: scalp ? SCALP.stopMax : 5, dayLossLeftKRW }) - held);
}

let WT_MISS = false; export const wtMissed = () => WT_MISS; // 🧱 v228.232 바로 앞 크기 계산이 '매도벽 아래 목표 모자람' 으로 안 샀나 (막힌 이유 나누기용 · 매매 안 바뀜)
// AI 계획 → 실제 주문 크기 (손절까지 가도 자본의 riskPerTradePct 만 잃게)
// scalp: ⚡ 스캘핑이면 atrPct 는 5분봉 ATR, 손절 폭은 SCALP.stopMin~stopMax 안
// held: 이미 들고 있는 금액 (🚩·➕ 더 사기). 찔끔 바닥은 들고 있는 것과 합쳐서 봄
// floorMult: 찔끔 바닥에 곱하는 값 (🔧 v178 🌫 회색 구간 = 0.5 → 바닥도 절반이라 회색 매수가 정말 보통 매수보다 작음 · 기본 1)
export function sizePlan({ price, plan, atrPct, cfg, equity, cash, guardMult = 1, dayLossLeftKRW = Infinity, scalp = false, held = 0, floorMult = 1 }) {
  const rt = roundTripPct(cfg);
  let stopPct = plan.stop_price > 0 && plan.stop_price < price ? (price - plan.stop_price) / price * 100 : 1.5 * atrPct;
  stopPct = scalp ? clamp(stopPct || SCALP.stopMax, SCALP.stopMin, SCALP.stopMax) : clamp(stopPct, Math.max(0.6, atrPct || 0), 5);
  const s0 = stopPct; { const w = tickWiden(price, stopPct); if (w.wid && w.stopPct <= (scalp ? SCALP.stopMax : 5) + 1e-9) stopPct = w.stopPct; } // 📐 v228.111 손절이 호가 3칸보다 좁으면 3칸으로 (크기는 아래 byRisk 가 손절에 맞춰 줄여 손절까지 잃는 돈 그대로) · 회의 매수 포함 · 넓힌 값이 손절 상한(스캘핑 1.2% · 5%)을 넘으면 안 넓힘
  let targetPct = plan.target_price > price ? (plan.target_price - price) / price * 100 : 0;
  targetPct = scalp ? clamp(targetPct, Math.max(stopPct * SCALP.targetMult, rt * 3), Math.max(SCALP.targetMax, stopPct * SCALP.targetMult)) // ⚡ 60분 안에 닿을 만한 곳까지만
    : Math.max(targetPct, stopPct * 1.5, rt * 3);
  // 🧱 v228.224 매도벽 아래로 낮춘 목표 (plan.wt · wallhold.js): 벽 위로 다시 안 올림 · 지금 값으로 +0.6%·손익비 1.5배가 깨졌으면 안 삼
  let wtNo = '', mcNo = '';
  if (plan.wt?.tg > 0) {
    targetPct = Math.min(plan.target_price > 0 ? plan.target_price : plan.wt.tg, plan.wt.tg) / price * 100 - 100;
    if (!(targetPct >= 0.6 - 1e-9 && targetPct >= stopPct * 1.5 - 1e-9)) wtNo = `매도벽 아래 목표 +${targetPct.toFixed(2)}% · 손절 −${stopPct.toFixed(2)}% → 최소 조건(+0.6% · 손익비 1.5배)에 모자람`;
  }
  // 🧮 v228.237 회의 코드 계획 (plan.mct · meetcode.js): 강혁·다인이 정한 목표 그대로 (위로 안 올림) · 지금 값이 목표에 거의 닿았으면 안 삼
  if (plan.mct && scalp) { targetPct = plan.target_price > 0 ? (plan.target_price / price - 1) * 100 : 0; if (!(targetPct > rt + 1e-9)) { mcNo = `값이 목표에 거의 닿아 남은 폭 ${targetPct.toFixed(2)}%`; targetPct = Math.max(targetPct, 0); } }
  const riskKRW = Math.min(equity * cfg.riskPerTradePct / 100, dayLossLeftKRW);
  const byRisk = riskKRW / ((stopPct + rt) / 100);
  const byCap = equity * cfg.maxPositionPct / 100;
  // 🚫 찔끔 매수 방지: 계획·리스크·맛보기·급등 코인·변동성 배수가 곱해져 평소의 몇 %로 쪼그라드는 걸 막음.
  //  아무리 줄여도 평소 크기의 minSizePct%(기본 50%) 밑으로는 안 내림. 평소 크기 자체가 손실 한도(riskPerTradePct)로
  //  정해지므로, 이렇게 올려도 손절 때 손실은 한 번 한도의 절반 이하. 막아야 할 거래는 크기 말고 위험 코드로 막음
  // 🚀 guardMult 는 태오가 ×1 넘게 권하고 승우가 받아들였을 때만 1.2까지 (그때 한 번 손실 한도·한 종목 한도도 같은 비율로 넘음)
  //  🚀 v228.219 태오 ×1.5 (plan.up15): 다른 줄이기를 채우는 데까지만 · 평소 크기(한 번 손실 한도·한 종목 한도)는 절대 안 넘음
  const rawK0 = clamp((plan.size_pct || 100) / 100, 0.25, 1) * clamp(guardMult, 0, plan.up15 ? 1.5 : 1.2), rawK = plan.up15 ? Math.min(1, rawK0) : rawK0;
  const fm = Number.isFinite(+floorMult) ? clamp(+floorMult, 0, 1) : 1;
  const floorK = clamp((cfg.minSizePct ?? 50) / 100, 0, 1) * fm;
  const sizeK = rawK > 0 ? Math.max(rawK, floorK) : 0;
  const base = stopPct > s0 + 1e-12 ? Math.min(riskKRW / ((s0 + rt) / 100), byCap) * (s0 + rt) / (stopPct + rt) : Math.min(byRisk, byCap); // 📐 v228.111 넓힌 손절: 손절까지 잃는 돈(원)이 넓히기 전과 같게
  const krw0 = Math.floor(Math.min(base * sizeK, cash * 0.995));
  // 🪙 v228.215 회의 매수(plan.minFit)만: 줄이기가 겹쳐 최소 금액 아래면 최소 금액으로 (평소 크기 base·현금이 되는 때만 → 손실 한도·한 코인 한도 안)
  const mf = +plan.minFit || 0, up = mf > 0 && rawK > 0 && krw0 < mf && base >= mf && cash * 0.995 >= mf, krw = up ? mf : krw0;
  const out = {
    krw, sizeK: +(up ? krw / base : sizeK).toFixed(2), ...(up ? { minUp: krw0 } : rawK > 0 && rawK < floorK ? { raisedFrom: +rawK.toFixed(2) } : {}), stopPct: +stopPct.toFixed(2), targetPct: +targetPct.toFixed(2),
    stop: price * (1 - stopPct / 100), target: price * (1 + targetPct / 100),
    maxLossKRW: Math.round(krw * (stopPct + rt) / 100),
  };
  if (krw < MIN_ORDER_KRW) out.reject = `주문 금액 ${krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`;
  // 🚫 현금이 모자라 최소 크기(평소의 minSizePct%)도 못 채우면 찔끔 사지 않음 (작은 포지션도 매도 회의 비용은 같음)
  else if (sizeK > 0) {
    const floor = floorKRW({ cfg, equity, stopPct, dayLossLeftKRW }) * fm;
    if (cash * 0.995 + held < floor) out.reject = `현금 ${Math.floor(cash).toLocaleString()}원으로는 최소 크기 ${Math.ceil(floor - held).toLocaleString()}원(평소의 ${Math.round(floorK * 100)}%)을 못 채워 사지 않음 (찔끔 매수 방지)`;
  }
  WT_MISS = !!wtNo && !out.reject; if (WT_MISS) out.reject = wtNo; else if (mcNo && !out.reject) out.reject = mcNo;
  return out;
}

// 보유 포지션 점검. 돌려주는 값:
//  cutoff(반납 정리) · stop(손절/추적 손절) · target(전량 익절) · partial(절반 익절 후 추적)
//  time(시간 손절: 오래 들고 있어도 안 움직임) · trail(손절선을 올림, 매도 아님) · ''(그대로)
// 🛑 v196 손절선은 올리기만 (내려가면 지금까지 가장 높았던 선으로 되돌림) · stopHi = 그 선
export function ratchet(pos) {
  if (!pos || !(pos.stop > 0)) return pos?.stop;
  if (Number.isFinite(pos.stopHi) && pos.stop < pos.stopHi) pos.stop = pos.stopHi;
  pos.stopHi = pos.stop;
  return pos.stop;
}
// 🪤 v196 종가 확인 손절 (📐 차트 자리로 산 보유 · ⚙ fakeDropStop 'on' 기본):
//  처음 손절선(pos.fd.s0)에 있는 동안만 · 5분봉(시계 5분 단위)이 손절선 아래로 '마감'하면 손절 (꼬리만 빠진 건 무시 · wk 로 셈)
//  비상 손절선 pos.fd.hard = max(손절 − 0.5×(산 값 − 손절), 산 값 × (1 − 손실 한도)) 에 닿으면 바로 손절 · 손절선을 올렸으면(본전·추적·잠금) 예전처럼 바로
//  봉 마감 값 = 그 5분 안에서 마지막으로 본 가격 · 한 번 마감 확인되면 팔 때까지 계속 'stop' (fd.cc)
export const FD = Object.freeze({ barMs: 300e3, hardK: 0.5, rtFreshMs: 5000, rtWaitMs: 5000 }); // ⚡ v197: 실시간 체결이 5초 안에 왔으면 경계 뒤 5초까지 실시간 5분봉 마감을 기다림
export const fdHard = (entry, stop, capPct) => Math.max(stop - FD.hardK * (entry - stop), entry * (1 - capPct / 100));
// ✂ 나눠 사기로 평균 단가가 오르면: 비상 손절선을 새 평균 기준 손실 한도 위로만 올림 (내리지 않음)
export const splitHard = (pos, capPct) => Math.max(pos?.fd?.hard || 0, (pos?.entry || 0) * (1 - capPct / 100));
export const fdActive = (pos, cfg) => cfg?.fakeDropStop !== 'off' && !!pos?.fd && pos.fd.hard > 0 && !pos.fd.off && pos.stop <= pos.fd.s0 + 1e-9 && !pos.checked && !pos.partialDone && !pos.locked && !pos.beDone && !pos.ran;
// ⏱🪤💸 v211B 매도 쪽 실전 스위치 (exitx.js 가 증명을 보고 켬 · 기본 꺼짐 = 예전 그대로)
//  hold: ⏱ 60분 정리 예외 · wick: 🪤 본전·추적 손절 5분봉 마감 확인 · limit: 💸 지정가 먼저 매도
export const XL = { hold: false, wick: false, limit: false };
export const XH = Object.freeze({ maxMin: 120, pad: 0.15 });
// ⏱ 60분 정리 예외 대상: ⚡스캘핑 · 직접 주문·잠금·🐘·📦 아님 · 손절선이 본전선(산 값 × (1 + 왕복 비용)) 이상
export const xhOk = (pos, cfg) => !!pos?.scalp && !isDeskPos(pos) && pos.mode !== 'hand' && !pos.locked && !pos.big4 && !pos.grid && cfg?.exitHold !== 'off' && pos.entry > 0 && pos.stop >= pos.entry * (1 + roundTripPct(cfg) / 100) - 1e-9;
// 🪤 v211B 본전·추적 손절선(처음 손절선보다 올린 선)도 5분봉 마감 확인 · 비상선 = 손절선 −0.15% (처음 손절선 밑으로는 안 내려감) 에 닿으면 바로
//  직접 주문·잠금·🐘·📦 보유는 안 함 · 처음 손절선이면 예전 🪤(fdActive) 그대로
export const wcActive = (pos, cfg) => XL.wick && cfg?.wickConfirm !== 'off' && !!pos && !isDeskPos(pos) && !isTkPos(pos) && pos.mode !== 'hand' && !pos.locked && !pos.big4 && !pos.grid && pos.initStop > 0 && pos.stop > pos.initStop * (1 + 1e-9) && !fdActive(pos, cfg);
export const wcHard = pos => Math.max(pos.stop * (1 - XH.pad / 100), pos.initStop || 0);
// 돌려줌: '' (그대로) · 'stop' (예전 손절) · 'hard' (비상 손절) · 'close' (5분봉 마감 확인)
export function stopHit(pos, price, cfg, now = Date.now()) {
  ratchet(pos);
  if (!(pos?.stop > 0) || !(price > 0)) return '';
  if (fdActive(pos, cfg)) return barStep(pos, pos.fd, price, now, pos.fd.hard);
  if (wcActive(pos, cfg)) {
    const w = (pos.wc ||= {}); w.hard = wcHard(pos);
    const r = barStep(pos, w, price, now, w.hard);
    if (!w.d0 && (w.dip || r)) { w.d0 = pos.stop; w.t0 = now; } // 처음 닿은 선 (실전 채점: 닿자마자 팔았다면)
    return r;
  }
  return price <= pos.stop ? 'stop' : '';
}
// 5분봉 마감 확인 한 걸음 (fd: 🪤 처음 손절 · wc: 🪤 v211B 올린 손절)
function barStep(pos, fd, price, now, hard) {
  const b = Math.floor(now / FD.barMs);
  if (price <= hard) { fd.p = 'hard'; return 'hard'; }
  if (fd.cc) return 'close';
  if (fd.b != null && b > fd.b) { // 지난 5분봉이 닫힘
    // ⚡ v197 검사: 실시간 체결을 받는 중이면 폰 시계로 바로 닫지 않고 실시간 5분봉(거래소 시각 · 그 봉의 진짜 마지막 체결)을 기다림 (fdBarClose)
    //  경계 + 5초가 지나도 안 오면(끊김·체결 없음) 예전처럼 본 가격으로 · 비상 손절선은 위에서 늘 바로
    if (fd.rt > 0 && now - fd.rt <= FD.rtFreshMs && now < (fd.b + 1) * FD.barMs + FD.rtWaitMs) return '';
    if (fd.lp > 0 && fd.lp <= pos.stop) { fd.cc = 1; fd.p = 'close'; return 'close'; }
    if (fd.dip) { fd.wk = (fd.wk || 0) + 1; fd.dip = 0; } // 🪤 꼬리만 빠졌다가 손절선 위로 마감 → 안 팖
  }
  if (fd.b == null || b > fd.b) fd.b = b;
  fd.lp = price; if (price <= pos.stop) fd.dip = 1;
  return '';
}
// ⚡ v197 실시간 5분봉 k(종가 c · 최저 l)로 🪤 마감 판단 → 'close' | '' · 그 앞 봉이 아직 판단 전이면 먼저 예전 방식으로
//  판단한 뒤 다음 봉(k+1)으로 넘기고 지금 가격 px 로 시작 (폰 시계가 느려 stopHit 이 늦게 경계를 넘어도 이 봉을 다시 판단하지 않음)
//  fd: 판단 상태 (기본 pos.fd · 🪤 v211B 올린 손절은 pos.wc)
export function fdBarClose(pos, k, c, l, px, fd = pos?.fd) {
  if (!fd || !(c > 0)) return '';
  if (fd.cc) return 'close';
  if (fd.b != null && fd.b > k) return '';
  const hit = () => { fd.cc = 1; fd.p = 'close'; return 'close'; };
  if (fd.b != null && fd.b < k) { // 앞 봉 (앱이 멈췄다 돌아온 직후 등)
    if (fd.lp > 0 && fd.lp <= pos.stop) return hit();
    if (fd.dip) fd.wk = (fd.wk || 0) + 1;
    fd.dip = 0;
  }
  if (c <= pos.stop) return hit();
  if (l <= pos.stop || (fd.b === k && fd.dip)) fd.wk = (fd.wk || 0) + 1; // 🪤 꼬리만 빠졌다가 손절선 위로 마감 → 안 팖
  const p = px > 0 ? px : c;
  fd.b = k + 1; fd.lp = p; fd.dip = p <= pos.stop ? 1 : 0;
  return '';
}
// 🎯 v222 유진 전담 데스크 실전 보유 = 증명한 그림자(desk.js shStep)와 같은 매도: 손절(닿으면 바로) → 목표가면 바로 익절 → 0.6R 넘으면 본전(비용) → 30분이면 정리
//  20분 점검·매도 회의·매도 방식 고르기·60분 예외·제자리 정리 없음 · 손절선은 올리기만 · 🔥 급등(하준) 보유는 예전 그대로
// 📈 v228.70 일부 익절 뒤 남은 몫 (📈 3단계 T1 지남 · 절반 익절 뒤 · 직접 주문 아님) · tline.js 와 같은 규칙
export const isRunner = p => !!p && p.mode !== 'hand' && (!!p.partialDone || (+p.tp3?.s >= 1 && +p.tp3?.n >= 2));
export const isDeskPos = p => !!p && p.via === 'desk' && !!p.dk && !p.dk.hot && p.mode !== 'hand';
export function deskExit(pos, price, cfg, now = Date.now()) {
  if (!(price > 0) || !(pos.entry > 0)) return '';
  if (pos.target > 0 && price >= pos.target) return 'target';
  if (now - pos.openedAt >= (pos.maxMin || 30) * 60e3) { const h = yxHold(pos, price, cfg, now, roundTripPct(cfg)); return h ? (h === 'up' ? 'trail' : '') : 'scalpmax'; } // ⏳ v228.209
  const R = pos.entry - (pos.initStop || pos.stop), be = pos.entry * (1 + roundTripPct(cfg) / 100);
  if (R > 0 && price >= pos.entry + (pos.beR ?? 0.6) * R && pos.stop < be && be < price) { pos.stop = be; return 'trail'; }
  return '';
}
// 🗜 v226.29 유진 히스토그램 실전 보유 (sqzhist.js · 데스크 보유와 따로 · isDeskPos 아님): 손절은 위 stopHit 그대로 · 막대 2봉 줄면 sqzhist 가 봉 마감에 팖
//  여기선 120분 정리만 (목표가·본전·추적·시간 손절·매도 회의 없음 · 그림자와 같은 계획)
export const isSqzhPos = p => !!p && p.via === 'sqzh' && !!p.sqh && p.mode !== 'hand';
export const sqzhExit = (pos, cfg, now = Date.now()) => (pos.sqh?.hx ? 'sqzh' : now - pos.openedAt >= (pos.sqh?.maxMin || 120) * 60e3 ? 'sqzhmax' : ''); // 🔧 고침 2: 막대 2봉 줄어 팔기로 정했으면(sqh.hx) 팔릴 때까지 5초마다 다시
// 📐 v228.108 유진 기술별 매수 길 보유 (pos.tk { id, v, mm, ss(나눠 팔기), tr(따라 팔기 %) } · via 'tk:…'): 손절은 위 stopHit 그대로
//  나눠 팔기: 목표의 60% 에서 반 ('partial' → 엔진이 반 팔고 손절선을 본전+비용으로) → 남은 반은 최고가에서 tr% 따라 팖 · 아니면 목표가에 전부 · mm 분이면 정리
//  매도 회의·20분 점검·약한 신호 회의 없음 (own · 정한 계획대로)
export const isTkPos = p => !!p && !!p.tk && typeof p.via === 'string' && p.via.startsWith('tk:') && p.mode !== 'hand';
export function tkExit(pos, price, cfg, now = Date.now()) {
  const k = pos.tk || {};
  if (!(price > 0) || !(pos.entry > 0)) return '';
  let up = false;
  if (now - pos.openedAt >= (+k.mm > 0 ? +k.mm : 15) * 60e3) { const h = yxHold(pos, price, cfg, now, roundTripPct(cfg)); if (!h) return ttEnd(pos, price, cfg, now); up = h === 'up'; } // ⏳ v228.209 본전 위 + 추세면 120분까지 · 🎯 v228.121 (pos.tk.tt 없으면 예전 그대로 'time')
  if (k.w) { const w = twExit(pos, price, cfg); if (w != null) return w || (up ? 'trail' : ''); } // 🎯 W: +0.5R 본전+비용 · 목표 80% → 목표 지정가 취소 · 따라 팔기 (나눠 판 뒤면 남은 반만)
  const split = k.ss && cfg?.partialTakePct > 0 && cfg.partialTakePct < 100;
  if (pos.partialDone) {
    pos.peak = Math.max(pos.peak || price, price);
    const ts = pos.peak * (1 - (+k.tr > 0 ? +k.tr : 0.3) / 100);
    if (ts > pos.stop) { pos.stop = ts; return 'trail'; }
    return up ? 'trail' : '';
  }
  if (split && pos.target > 0) { const e0 = +k.e0 > 0 ? +k.e0 : pos.entry, half = e0 + (k.at ?? 0.6) * (pos.target - e0); return price >= half ? 'partial' : up ? 'trail' : ''; }
  return pos.target > 0 && price >= pos.target ? 'target' : up ? 'trail' : '';
}
// 🔒 v228.66 보유 이익 잠금: 예전 규칙(exitRules)을 먼저 보고, 팔 이유가 없을 때만 손절선을 올림 (내리지 않음 · 팔지 않음)
//  올렸으면 'trail' (엔진은 손절선만 저장 · poslock.js 가 한 줄 말함)
export function checkExit(pos, price, ph, cfg, now = Date.now()) {
  const w = exitRules(pos, price, ph, cfg, now);
  if (w && w !== 'trail') return w;
  let up = false; try { up = plStep(pos, price, cfg, now); } catch { up = false; } // 잠금 오류는 매매 그대로
  if (up && !w) pos.pl.only = 1; else if (pos.pl?.only) delete pos.pl.only; // only: 잠금만 올림 (엔진 말은 poslock.js)
  return w || (up ? 'trail' : '');
}
export function exitRules(pos, price, ph, cfg, now = Date.now()) {
  if (ph.phase === 'flatten' || ph.phase === 'off') return 'cutoff';
  if (stopHit(pos, price, cfg, now)) return 'stop';
  if (pos.tlr?.hx && isRunner(pos)) return 'trailstop'; // 📈 v228.70 남은 몫: 봉이 오르는 추세선 아래로 마감 (tline.js 가 표시 · 손절선은 안 건드림)
  if (isDeskPos(pos)) return deskExit(pos, price, cfg, now); // 🎯 v222
  if (isSqzhPos(pos)) return sqzhExit(pos, cfg, now); // 🗜 v226.29
  if (isTkPos(pos)) return tkExit(pos, price, cfg, now); // 📐 v228.108 유진 기술별 매수 길 (목표·나눠 팔기·따라 팔기·시간 · 손절은 위 stopHit)
  if (pos.tp3 || pos.grid) { const w = ownExit(pos, price, roundTripPct(cfg), now); if (w != null) return w; } // 📈📦 v204 분할 익절 3단계 · 박스 매매 (손절 다음)
  if (pos.big4) return big4Exit(pos, price, cfg, now); // 🐘 v186 큰 코인 4시간 계획 보유만 (다른 보유는 그대로)
  if (pos.scalp) return scalpExit(pos, price, cfg, now);
  const R = pos.entry - pos.initStop;
  if (pos.partialDone) {
    // 절반 판 뒤: 최고가에서 trailPct 만큼 떨어지면 나머지를 팜
    pos.peak = Math.max(pos.peak || price, price);
    const ts = pos.peak * (1 - (pos.trailPct || 1.5) / 100);
    if (ts > pos.stop) { pos.stop = ts; return 'trail'; }
    return '';
  }
  if (price >= pos.target) return (cfg.partialTakePct > 0 && cfg.partialTakePct < 100) ? 'partial' : 'target';
  if (price >= pos.entry + R) {
    const be = pos.entry * (1 + roundTripPct(cfg) / 100);
    if (pos.stop < be) { pos.stop = be; return 'trail'; }
  }
  // 시간 손절: 정해진 시간이 지났는데 0.5R도 못 갔으면 정리 (돈이 묶이는 것 방지)
  if (cfg.timeStopMin > 0 && now - pos.openedAt >= cfg.timeStopMin * 60e3 && price < pos.entry + 0.5 * R) return 'time';
  return '';
}

// 🐘 v186 큰 코인 4시간 계획 (pos.big4 { sl, tp, be, bt, maxMin }): 목표가 → 계획대로 익절 (매도 회의 없음) · 240분 → 'time' 정리
//  +be% (0.6) 넘으면 손절선을 본전(+bt% = 그때 왕복 비용)으로 한 번 올림 ('trail') · 20분 점검·추적·약한 신호 회의 없음 (그림자로 증명한 계획 그대로)
export function big4Exit(pos, price, cfg, now = Date.now()) {
  const b = pos.big4 || {};
  if (price >= pos.target) return 'target';
  if (now - pos.openedAt >= (b.maxMin || 240) * 60e3) return 'time';
  const be = pos.entry * (1 + (Number.isFinite(+b.bt) ? +b.bt : roundTripPct(cfg)) / 100);
  if (price >= pos.entry * (1 + (Number.isFinite(+b.be) ? +b.be : 0.6) / 100) && pos.stop < be && be < price) { pos.stop = be; return 'trail'; }
  return '';
}

// ── 보호 장치 (freqtrade Protections 방식을 우리 일지에 맞게 옮김) ─────────────
// trades: 끝난 거래 일지 [{at(ISO, 판 시각), market, name, pnl, why}]. 매수 문턱은 건드리지 않고, 나쁜 흐름일 때만 쉬게 함
export const PROTECT = {
  streakN: 3, streakWinMin: 90, streakPauseMin: 60,   // 90분 안에 손실 3번 (v228: 2→3 대표님 요청) → 마지막 손실 뒤 60분 신규 매수 쉼
  coinCoolMin: 120,                                  // 손실 난 코인은 120분 동안 다시 안 삼
  coinDays: 7, coinMinTrades: 2, coinMaxRestH: 22,   // 최근 7일 같은 코인 2번 이상 거래해서 합계 손실이면 그 코인 쉼 · 그 코인 마지막 거래 뒤 최대 22시간 (🔧 점검: 손실 크기만큼 4~22시간)
  ddHours: 72, ddMult: 2,                            // 최근 72시간 실현 손실이 하루 한도의 2배를 넘으면 신규 매수 쉼
  lossX: 0.5,                                        // '손실' = 처음 손절 폭의 절반보다 더 잃은 거래 (본전·20분 점검 정리 같은 작은 손실은 안 셈)
  // 🔧 점검: 같은 코인을 2분 안에 판 줄(코드 몫 + 회의 몫이 같이 손절)은 손실 한 번 (손익 합침) — 연속 손실·코인 쉼 셀 때
  mergeMs: 120e3,
  // 🔧 점검: 7일 코인 쉼은 합계 손실 ≥ 자본 × 0.05% · 진짜 손실(−0.2%↓) 2번↑ 일 때만 · 쉬는 시간은 손실 크기만큼 (자본 0.05% → 4시간 ~ 0.5%↑ → 22시간)
  coinNetPct: 0.05, coinNetMinKRW: 1000, coinRealPct: 0.2, coinRealN: 2, coinRestMinH: 4, coinRestFullPct: 0.5,
};
export const PROTECT_RULES = ['streak', 'cool', 'week', 'dd'];
const at = t => Date.parse(t.at);
const modeOf = m => (m === 'live' || m === 'hand' ? m : 'dry');
// 지금 모드 거래만 (가상·직접 주문 거래가 실전을 막지 않게)
let EQ = 0; // 🔧 점검: 코인 쉼 문턱용 자본 (protectTrades·protectHits 가 cfg 로 적어 둠 · 모르면 1,000원 문턱)
export const protectTrades = (trades, cfg) => { if (+cfg?.capitalKRW > 0) EQ = +cfg.capitalKRW; return (trades || []).filter(t => modeOf(t.mode) === modeOf(cfg?.mode)); };
// 🔧 점검: 같은 코인을 P.mergeMs(2분) 안에 판 줄은 한 사건으로 (그 사건 첫 줄부터 2분 · 사슬로 안 늘어남) (손익 합침 · 손실 = 줄 하나라도 손실이고 합계 < 0 · real = 그 손실이 −coinRealPct%↓) → [{ at, market, name, pnl, loss, real, n }]
export function lossEvents(done, P = PROTECT) {
  const xs = (done || []).filter(t => !t.gone && Number.isFinite(at(t))).sort((a, b) => at(a) - at(b)), last = new Map(), out = [];
  for (const t of xs) {
    const k = t.market || '', e = last.get(k), ms = P.mergeMs ?? 0;
    const real = Number.isFinite(+t.pct) ? +t.pct <= -(P.coinRealPct ?? 0.2) : (t.pnl || 0) < 0;
    if (k && e && at(t) - e.t0 <= ms) { e.at = at(t); e.pnl += t.pnl || 0; e.l1 = e.l1 || isLoss(t, P); e.r1 = e.r1 || real; e.n++; }
    else { const x = { at: at(t), t0: at(t), market: t.market, name: t.name, pnl: t.pnl || 0, l1: isLoss(t, P), r1: real, n: 1 }; out.push(x); if (k) last.set(k, x); }
  }
  for (const e of out) { e.loss = e.n > 1 ? e.l1 && e.pnl < 0 : e.l1; e.real = e.r1 && e.l1 && e.pnl < 0; delete e.l1; delete e.r1; delete e.t0; }
  return out;
}
// 진짜 손실: 처음 손절 폭(stopPct0)이 있으면 pct < −lossX × 손절 폭, 없으면(예전 기록) 손익 < 0. 🧹 수동 정리는 안 셈
export const isLoss = (t, P = PROTECT) => !t.gone && (t.stopPct0 > 0 && Number.isFinite(t.pct) ? t.pct < -P.lossX * t.stopPct0 : t.pnl < 0);
// 걸린 규칙 전부 [{ rule: streak|dd|cool|week, why }] (시장 전체 규칙 먼저, market 이 있으면 그 코인 규칙)
export function protectHits(trades, cfg, market = '', now = Date.now(), P = PROTECT) {
  if (cfg.protect === false) return [];
  const done = protectTrades(trades, cfg).filter(t => Number.isFinite(at(t)) && at(t) <= now), out = [];
  // 1) 연속 손실 쉬기 (🔧 점검: 같은 코인 2분 안 손절 줄들은 한 번)
  const recent = lossEvents(done, P).filter(e => e.loss && now - e.at <= P.streakWinMin * 60e3);
  if (recent.length >= P.streakN) {
    const until = Math.max(...recent.map(e => e.at)) + P.streakPauseMin * 60e3;
    if (now < until) out.push({ rule: 'streak', why: `🛡 보호: ${P.streakWinMin}분 안에 손실 ${recent.length}번이라 ${Math.ceil((until - now) / 60e3)}분 쉽니다` });
  }
  // 2) 최근 손실 누적 (며칠에 걸친 낙폭, 🧹 수동 정리 포함 실제 돈)
  const ddKRW = done.filter(t => now - at(t) <= P.ddHours * 3600e3).reduce((s, t) => s + (t.pnl || 0), 0);
  const ddLim = (cfg.capitalKRW || 0) * (cfg.dailyLossPct || 2) * P.ddMult / 100;
  if (ddLim > 0 && ddKRW <= -ddLim) out.push({ rule: 'dd', why: `🛡 보호: 최근 ${P.ddHours / 24}일 실현 손익 ${Math.round(ddKRW).toLocaleString()}원 (하루 한도의 ${P.ddMult}배 넘음)이라 신규 매수를 쉽니다` });
  return market ? out.concat(coinHits(done, market, now, P, +cfg.capitalKRW || 0)) : out;
}
// off: 👻 유령 성적으로 자동으로 풀린 규칙 { streak: true, ... } → 막지 않음
export function protectBlock(trades, cfg, market = '', now = Date.now(), P = PROTECT, off = {}) {
  return protectHits(trades, cfg, market, now, P).find(h => !off[h.rule])?.why || '';
}
// 코인별: 손실 직후 재진입 금지 · 자주 잃는 코인 쉬기 (done: 지금 모드 끝난 거래)
export function coinHits(done, market, now = Date.now(), P = PROTECT, eq = 0) {
  const mine = done.filter(t => t.market === market && !t.gone && Number.isFinite(at(t)) && at(t) <= now), out = [];
  const ev = lossEvents(mine, P); // 🔧 점검: 2분 안 같은 코인 줄은 한 사건
  const lastLoss = ev.filter(e => e.loss).map(e => e.at).sort((a, b) => b - a)[0];
  if (lastLoss && now - lastLoss < P.coinCoolMin * 60e3) out.push({ rule: 'cool', why: `🛡 보호: ${mine[0].name || market}은 ${Math.round((now - lastLoss) / 60e3)}분 전에 손실이 나서 ${P.coinCoolMin}분 동안 다시 사지 않습니다` });
  const week = ev.filter(e => now - e.at <= P.coinDays * 86400e3);
  const net = week.reduce((s, e) => s + e.pnl, 0);
  // 🔧 점검: 작은 합계 손실(−14원 같은)로 22시간 쉬던 것 → 합계 손실 ≥ 자본 × coinNetPct% (자본 모르면 coinNetMinKRW) · 진짜 손실(−coinRealPct%↓) coinRealN 번↑
  const E = +eq > 0 ? +eq : EQ, need = E > 0 ? E * (P.coinNetPct ?? 0.05) / 100 : (P.coinNetMinKRW ?? 1000), realN = week.filter(e => e.real).length;
  // 쉬는 시간 = 손실 크기만큼 (need → coinRestMinH · 자본 coinRestFullPct% → coinMaxRestH) · 쉬는 코인은 새 거래가 없어 합계가 안 바뀜 → 그 코인 마지막 거래 뒤 그 시간이면 다시 봄
  const lossPct = E > 0 ? -net / E * 100 : (-net >= need ? P.coinNetPct ?? 0.05 : 0), lo = P.coinNetPct ?? 0.05, hi = Math.max(lo + 1e-9, P.coinRestFullPct ?? 0.5);
  const restH = clamp((P.coinRestMinH ?? 4) + (P.coinMaxRestH - (P.coinRestMinH ?? 4)) * (lossPct - lo) / (hi - lo), Math.min(P.coinRestMinH ?? 4, P.coinMaxRestH), P.coinMaxRestH);
  const end = week.length ? Math.max(...week.map(e => e.at)) + restH * 3600e3 : 0;
  if (week.length >= P.coinMinTrades && net < 0 && -net >= need && realN >= (P.coinRealN ?? 1) && now < end) out.push({ rule: 'week', why: `🛡 보호: ${mine[0].name || market}은 최근 ${P.coinDays}일 ${week.length}번 거래 합계 ${Math.round(net).toLocaleString()}원 손실이라 ${Math.ceil((end - now) / 3600e3)}시간 쉽니다` });
  return out;
}
export function coinProtect(done, market, now = Date.now(), P = PROTECT, off = {}, eq = 0) {
  return coinHits(done, market, now, P, eq).find(h => !off[h.rule])?.why || '';
}

// ⚡ 스캘핑 보유 점검 (5초마다): 목표가 전량 익절 · +1R 본전 · 20분 점검(수익 keepPct 이상이면 계속, 아니면 정리)
//  · 점검 뒤 최고가 추적 · 60분이면 정리. 손절은 위에서 언제든.
//  돌려주는 값: target · scalptime(20분 점검 정리) · scalpmax(60분 정리) · trail(손절선 올림/점검 통과) · ''
//  ran: 매도 회의가 목표가에서 "더 들고 가기"로 정함 → 목표가는 더 안 봄 · extendUntil: "5분 더 보기"
// 🛟 BE+ (정직한 본전선): pos.beLvl(%)이 왕복 비용보다 높으면 본전선 = 산 값 × (1 + beLvl%) — 손절 매도가 실제로 밀리는 만큼 올린 선.
//  이때만 선보다 BE_ARM 배 위에서 검 (걸자마자 팔리지 않게). pos.beLvl 이 없으면 예전 그대로 (왕복 비용 선, 추가 조건 없음)
export const BE_ARM = 1.0015;
export const beLine = (pos, cfg) => { const rt = roundTripPct(cfg), plus = pos.beLvl > rt + 1e-6; return { be: pos.entry * (1 + (plus ? pos.beLvl : rt) / 100), plus }; };
// 🛟 v196 본전 올리는 값: 보통 = 산 값 + R × beR(기록으로 0.5~1) · 📐 자리 보유(pos.beSoon) = 산 값 × (1 + max(0.6R, 왕복 비용×2.5)%) 와 보통 중 낮은 쪽
export const BE_SOON = Object.freeze({ r: 0.6, costK: 2.5 });
export function beTrig(pos, cfg) {
  const R = pos.entry - pos.initStop, base = pos.entry + R * (pos.beR ?? 1);
  if (!pos.beSoon) return base;
  const rPct = R / pos.entry * 100, soon = pos.entry * (1 + Math.max(BE_SOON.r * rPct, BE_SOON.costK * roundTripPct(cfg)) / 100);
  return Math.min(base, soon);
}
export function scalpExit(pos, price, cfg, now = Date.now()) {
  if (price >= pos.target && !pos.ran) return 'target';
  const age = now - pos.openedAt, { be, plus } = beLine(pos, cfg), arm = plus ? be * BE_ARM : be;
  if (age >= (pos.maxMin || SCALP.maxMin) * 60e3) { // ⭐ 고득점 매수는 방식에 따라 90분 (pos.maxMin)
    if (yhOn(pos, cfg)) { const h = yxHold(pos, price, cfg, now, roundTripPct(cfg)); return h ? (h === 'up' ? 'trail' : '') : 'scalpmax'; } // ⏳ v228.209 유진이 산 코인은 추세 조건까지
    // ⏱ v211B 60분 정리 예외 (증명된 뒤만 · XL.hold): 손절선이 본전선 이상이면 추적 손절로 120분까지 · 아니면 예전처럼 정리
    if (!(XL.hold && age < XH.maxMin * 60e3 && xhOk(pos, cfg))) return 'scalpmax';
    if (!pos.xh) pos.xh = { at: now, px: price };
    if (!pos.checked) { pos.checked = true; pos.peak = price; pos.trailPct = pos.trailPct || scalpTrail((pos.entry - pos.initStop) / pos.entry * 100); }
  }
  if (pos.checked) {
    pos.peak = Math.max(pos.peak || price, price);
    const ts = pos.peak * (1 - (pos.trailPct || scalpTrail((pos.entry - pos.initStop) / pos.entry * 100)) / 100);
    if (ts > pos.stop) { pos.stop = ts; return 'trail'; }
    return '';
  }
  if (age >= SCALP.checkMin * 60e3 && !(pos.extendUntil && now < pos.extendUntil)) {
    if (price < pos.entry * (1 + (pos.keepPct ?? SCALP.keepPct) / 100)) return 'scalptime'; // ⭐ 점검 완화 방식이면 pos.keepPct = −0.1
    pos.checked = true; pos.peak = price;
    pos.trailPct = scalpTrail((pos.entry - pos.initStop) / pos.entry * 100);
    pos.stop = Math.max(pos.stop, price >= arm ? be : pos.stop, price * (1 - pos.trailPct / 100)); // 비용 전 수익이면 본전선은 아직 (걸면 바로 팔림)
    return 'trail';
  }
  if (price >= Math.max(beTrig(pos, cfg), plus ? arm : 0) && pos.stop < be) { pos.stop = be; return 'trail'; } // 🛟 본전 보호 시점 (기록으로 0.5R~1R 자동 · 📐 자리 보유는 앞당김)
  return '';
}

// ── 🔒 v228.66 보유 이익 잠금 (데스크·직접 주문·🐘·📦·🗜·코드 계획(own) 보유는 제 규칙대로 · 그 밖 모든 보유)
//  a 본전 보호: 최고가 ≥ 산 값 + max(1R, 왕복 비용 × 2.5) → 손절선 ≥ 본전선(비용 포함 · BE+ 면 그 선)
//  b 목표 잠금: 최고가가 목표까지 거리의 x(0.7) 넘음 → 손절선 ≥ 산 값 + 최고 수익 × y(0.5) (본전선 밑으로는 안 잡음) · 최고가 따라 올라감
//  c 막판 본전: 시간 한도 10분 전부터 (한도 전까지) 수익 ≥ 왕복 비용이면 손절선 ≥ 본전선
//  모두 올리기만 · 지금 값 − 1호가 − 0.05% 위로는 안 올림 (호가 차이로 바로 팔리지 않게) · 다른 장치가 올린 선과는 큰 쪽 · 지금 값이 본전선 + 버퍼 아래면 그때는 안 올림
export const PL = Object.freeze({ beR: 1, costK: 2.5, x: 0.7, y: 0.5, lateMin: 10, bufPct: 0.05 });
// poslock.js 가 바꿈: x·y = 배운 값 · b·c = 'on' | 'shadow' (최근 20번 손해면 3일 그림자)
export const PLX = { x: PL.x, y: PL.y, b: 'on', c: 'on' };
const plTick = p => (p >= 2e6 ? 1000 : p >= 1e6 ? 500 : p >= 5e5 ? 100 : p >= 1e5 ? 50 : p >= 1e4 ? 10 : p >= 1e3 ? 1 : p >= 100 ? 0.1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001);
export const plMode = cfg => (cfg?.posLock === 'on' || cfg?.posLock === 'shadow' ? cfg.posLock : 'off');
export const plOk = (pos, cfg) => plMode(cfg) !== 'off' && !!pos && pos.entry > 0 && pos.mode !== 'hand' && pos.via !== 'desk' && !pos.dk && !isDeskPos(pos) && !isSqzhPos(pos) && !pos.grid && !pos.big4 && !pos.own && !pos.tp3?.own && !(pos.tp3?.s >= 1); // 📈 T1 뒤엔 3단계 계획이 손절선을 맡음
// 시간 한도(분): ⚡ 스캘핑 = 보유 한도 · 그 밖 = 시간 손절 (없으면 0)
export const plLimit = (pos, cfg) => (pos.scalp ? +pos.maxMin || SCALP.maxMin : +pos.tp3?.maxMin || (cfg?.timeStopMin > 0 ? +cfg.timeStopMin : 0));
// 지금 각 잠금이 원하는 선 (0 = 아직) · 바닥 확인용 숫자도
export function plLevels(pos, price, cfg, now = Date.now(), x = PLX.x, y = PLX.y) {
  const e = +pos.entry, s0 = pos.initStop > 0 ? +pos.initStop : +pos.stop, R = Math.max(0, e - s0), rt = roundTripPct(cfg);
  const be = beLine(pos, cfg).be, mx = plPeak(pos, price), T = +pos.target || 0, lim = plLimit(pos, cfg);
  const a = mx >= e + Math.max(PL.beR * R, e * PL.costK * rt / 100) - 1e-9 ? be : 0;
  const b = T > e && mx >= e + x * (T - e) - 1e-9 ? Math.max(be, e + y * (mx - e)) : 0;
  const age = now - pos.openedAt, c = lim > 0 && age >= (lim - PL.lateMin) * 60e3 && age < lim * 60e3 && price >= e * (1 + rt / 100) ? be : 0;
  const cap = price * (1 - PL.bufPct / 100) - plTick(price);
  return { a, b, c, be, mx, cap };
}
// 🔧 v228.66 검사 1: 최고가는 '지금 평균 단가로 산 뒤' 것만 (✂ 나머지 반·➕ 추가 매수로 평균이 바뀌면 예전 최고가 버림)
//  plE = 최고가를 셀 때의 산 값 · plMx = 그 뒤 최고가 · plM0 = 바뀔 때의 maxPx (엔진 maxPx 는 안 내려가니 이보다 높을 때만 새 최고가로 씀)
const plSame = pos => pos.plE != null && Math.abs(+pos.plE - +pos.entry) <= +pos.entry * 1e-9;
export const plPeak = (pos, price) => (plSame(pos) ? Math.max(+pos.plMx || 0, price, +pos.maxPx > (+pos.plM0 || 0) ? +pos.maxPx : 0) : Math.max(+pos.maxPx || 0, price));
export function plTrack(pos, price) {
  const e = +pos.entry;
  if (pos.plE == null) { pos.plE = e; pos.plMx = Math.max(+pos.maxPx || 0, price); return; } // 처음 봄: 엔진 최고가 그대로
  if (!plSame(pos)) { // 평균이 바뀜 → 최고가·잠금 기록 새로 (오늘 셈 표시만 남김)
    pos.plE = e; pos.plM0 = Math.max(+pos.maxPx || 0, +pos.plMx || 0); pos.plMx = price;
    if (pos.pl) { if (pos.pl.cnt) pos.pl = { cnt: 1 }; else delete pos.pl; }
    return;
  }
  pos.plMx = plPeak(pos, price);
}
// 🔧 v228.66 검사 2: '안 잠갔다면' 다시 걷기용 보유 모습 (예전 규칙 exitRules 가 보는 것만 · 작게)
const PL_SN = ['entry', 'initStop', 'stop', 'stopHi', 'target', 'openedAt', 'scalp', 'maxMin', 'checked', 'peak', 'trailPct', 'ran', 'extendUntil', 'keepPct', 'beR', 'beSoon', 'beLvl', 'partialDone', 'xh', 'mode', 'via', 'locked', 'tp3'];
export function plSnap(pos, stop = pos.stop) {
  const o = {};
  for (const k of PL_SN) if (pos[k] != null) o[k] = typeof pos[k] === 'object' ? JSON.parse(JSON.stringify(pos[k])) : pos[k];
  o.stop = +stop; o.stopHi = +stop;
  return o;
}
// 한 걸음: 손절선을 올렸으면 true · 그림자 몫은 pos.pl.sh 에 적기만
export function plStep(pos, price, cfg, now = Date.now()) {
  if (!(price > 0) || !plOk(pos, cfg)) return false;
  plTrack(pos, price);
  const L = plLevels(pos, price, cfg, now), md = plMode(cfg), on = { a: md === 'on', b: md === 'on' && PLX.b === 'on', c: md === 'on' && PLX.c === 'on' };
  const cur = +pos.stop || 0; let best = 0, k = '';
  if (L.cap < L.be) return false; // 지금 값이 본전선 + 버퍼 아래면 안 올림 (걸자마자 팔리지 않게 · 다시 오르면 그때)
  for (const p of ['a', 'c', 'b']) {
    if (!(L[p] > 0)) continue;
    const s = Math.min(L[p], L.cap);
    if (!on[p]) { if (s > cur + 1e-9) { const pl = (pos.pl ||= {}), sh = (pl.sh ||= {}); if (!sh[p]) sh[p] = { s: +s.toFixed(8), t: now, b: cur, sn: plSnap(pos, cur) }; else if (s > sh[p].s) sh[p].s = +s.toFixed(8); } continue; }
    if (s >= best) { best = s; k = p; }
  }
  if (!(best > cur * (1 + 1e-9))) return false;
  const pl = (pos.pl ||= {});
  if (!pl.t1) { pl.t1 = now; pl.base = cur; pl.sn = plSnap(pos, cur); } // sn: 잠그기 직전 모습 (채점 때 예전 규칙으로 다시 걸음)
  pos.stop = +best.toFixed(8); if (!(pos.stopHi >= pos.stop)) pos.stopHi = pos.stop;
  Object.assign(pl, { k, s: pos.stop, at: now, ...(k === 'b' ? { x: PLX.x, y: PLX.y } : {}), n: (pl.n || 0) + 1, ['k' + k]: 1, fresh: 1, ...(pl['t' + k] ? {} : { ['t' + k]: now, ['b' + k]: cur }) });
  return true;
}
// 보유 카드 한 줄 (폰 보기는 서버가 준 pl.k · pl.s)
export function plNote(p, cfg = {}) {
  const k = p?.pl?.k; if (!k || !(p.entry > 0) || !(p.stop > 0)) return '';
  if (k === 'b') { const g = (p.stop / p.entry - 1) * 100 - roundTripPct({ feePct: cfg.feePct ?? 0.04, slippagePct: cfg.slippagePct ?? 0.05 }); return `🔒 이익 잠금 +${Math.max(0, g).toFixed(2)}% (목표 ${Math.round((+p.pl.x || PLX.x) * 100)}% 넘음)`; }
  return k === 'c' ? '🔒 막판 본전' : '🔒 본전 보호';
}
