// ✂ v226.26 스캘핑도 나눠 사기 (코드 · AI 0원 · 그림자 먼저 → 증명되면 실전) · 🐘 v187 큰 코인 나눠 사기(bigdca.js)를 ⚡ 스캘핑 자동 매수로 넓힘
//  대표님이 고름: "✂ 스캘핑도 나눠 사기"
//  무엇: 스캘핑 자동 매수 중 한 번에 다 사던 길만 → 반(1/2)만 지금 사고(시장가 그대로), 나머지 반은 20분 안에 눌렸다 버틸 때만 삼
//   눌림 자리 = 첫 값 × (1 − d) · d = max(0.3%, 5분 ATR × 0.5) · 단 d < 손절 폭 × 0.6 (못 맞추면 한 번에 삼)
//   버팀 = 눌린 뒤 5분봉이 자리 위로 마감 또는 1분봉 저점이 높아짐 (닫힌 봉만) + 그 값이 아직 자리 근처(첫 값 × (1 − d/2) 아래) · 손절선 위
//          + (실전만) 매수 호가가 무너지지 않음 (1~5호가 매수 금액 ≥ 매도 금액 × 0.5 · 살 금액 × 2 이상)
//   오르면 반만 들고 감 (따라 사지 않음) · 합계는 한 번에 샀을 금액을 절대 안 넘음 · 손절선은 안 내림 (처음 손절선 그대로)
//   더 산 뒤: 평균 값으로 목표 다시 · 🪤 비상 손절선은 ✂ 나머지와 같은 안전 규칙(splitHard) · 새 평균에서 손절선까지가 손실 한도를 넘으면 안 삼
//  길 (넣음): 🤝 보통 회의 자동 결재 · ⚡ 빠른 돌파 · ⚡ 차트 신호 · 📐 코드 매수 · 🔁 재진입 · 🟢 매매법 코드 · ⏳ 한 봉 더 · 🔥 급등 사냥 · ⚡ 선행
//   (뺌): 🎯 데스크 · 🐘 큰 코인(자기 나눠 사기) · 📢 업비트 상장 · 🆕 신규 상장 · 📦 그리드 · 🚩 선발대 · ➕ 추가 · ⭐ 고득점 ✂(이미 나눠 삼) · 🧪 맛보기
//         · 직접 주문 · 사람이 누른 결재 · 💱 매수호가 대기 주문 · 반이 빗썸 최소 주문(5,000원 × 1.1)보다 작으면 한 번에
//  그림자 (짝 비교): 넣는 길의 매수마다 보유 끝에 '한 번에'(실제)와 '나눠서'(같은 1분봉으로 되짚음 · 같은 비용 · 같은 매도: 실제 판 값 · 평균이 낮아져 새 목표에 먼저 닿으면 그 값)
//   둘 다 '한 번에 금액(S)'의 % (안 산 반은 0) · 실전으로 나눠 산 보유는 반대로 실제가 '나눠서', '한 번에'를 되짚음
//   🔧 고침 3: 실전으로 나머지까지 산 보유의 '한 번에'는 판 뒤 30분 더 본 1분봉으로 자기 목표(첫 값 × (1 + tp))·처음 손절선까지 되짚음 (그림자와 같은 규칙 · 그 전엔 증명에 안 섞임)
//   ⚠ 솔직히: 그림자 되짚기는 호가(매수 벽)를 못 봄 · 매도 규칙은 실제 판 값으로 맞춤 (본전선 차이는 안 셈)
//  증명 (📋 더 사게 하는 장치 · fam · 칸 1): 닫힌 한국 날짜 · 날짜 평균(나눠서 − 한 번에) · 10일↑ · 40건↑ · 평균 > 0 · t ≥ 📋 묶음 기준
//   · 🧪 운 거르기 (가장 좋은 날 빼도 + · 가장 좋은 코인 빼도 + · 앞뒤 절반 둘 다 +) · 최악 거래가 한 번에보다 나쁘지 않음 · 새 날짜로 2번 연속
//   켠 뒤 처음 20일 시험 기간 (probFail) · 증명 풀리면 닫음 (cut) · ⚙ scalpSplit: auto(기본 · 증명되면 실전) / off / on(증명 없이 실전)
//  안전: 두 번 안 삼 (코인마다 하나 · 매수 잠금 · 다른 더 사기·매도 중이면 안 삼) · 20분 지나면 끝 (앱이 꺼졌다 켜져도 지난 자리로 안 삼 · 확인 봉이 2분 넘게 지났으면 안 삼)
//   · 결과를 모르는 주문은 posId 로 같은 보유에 합침 (v222) · 일지·손익·AI 점수는 한 거래 · 그림자 채점은 매매에 안 닿음 (오류도 안 던짐)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, roWatch } from './store.js';
import { riskCrit, heldCrit, famK, probFail, FAM } from './famcrit.js';
import { dayT, kstDay, barCrit } from './scorebar.js';
import { MIN_ORDER_KRW, roundTripPct, splitHard } from './risk.js';
import { capOf, stopCapOf } from './setups.js';
import { normCandles } from './ta.js';
import { barStart } from './upgate.js';
import { noteFill } from './slippage.js';

export const SSP = Object.freeze({
  half: 0.5, dMin: 0.3, dAtr: 0.5, dStop: 0.6, dFloor: 0.1, atrOfStop: 1.5, // 자리 (첫 값에서 −%) · ATR 모르면 손절 ÷ 1.5
  waitMin: 20, safety: 1.1, chaseK: 0.5, freshMs: 120e3, pollMs: 15e3,     // 20분 · 최소 주문 × 1.1 · 아직 자리 근처 · 확인 봉 2분 안 · 1분봉 보는 간격
  bookK: 0.5, bookX: 2,                                                    // 매수 금액 ≥ 매도 × 0.5 · ≥ 살 금액 × 2
  minDays: 10, minN: 40, looks: 2, hist: 30, keep: 1500, worstTol: 0.05, sayMin: 10,
  stopGapK: 0.4,                                                           // 🔧 고침 5: 나머지 반 체결 값은 손절선보다 d × 0.4 % 넘게 위
  oneMin: 30, pendN: 5,                                                     // 🔧 고침 3: 실전 나머지까지 산 보유 → 판 뒤 30분 더 보고 '한 번에'를 자기 목표·손절선으로 되짚음
});
export const SSP_V = 1;
export const SSP_KEY = 'sspState', SSP_LOG = 'sspLog';
export const SSP_MODES = ['auto', 'off', 'on'];
export const sspMode = cfg => (SSP_MODES.includes(cfg?.scalpSplit) ? cfg.scalpSplit : 'auto');
// 넣는 길 (via) · 빼는 길
export const SSP_LANES = Object.freeze(['meet', 'fast', 'chartSig', 'codeLane', 'reentry', 's2code', 'nearMiss', 'hunt', 'lead']);
export const SSP_SKIP = Object.freeze({ desk: '🎯 데스크', big: '🐘 큰 코인 (자기 나눠 사기)', upListing: '📢 업비트 상장', newlist: '🆕 신규 상장', grid: '📦 그리드', scout: '🚩 선발대' });
const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(+v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(+v) ? null : rnd(v, 3));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const MIN = 60e3, FIVE = 5 * MIN;

// ── ① 계획 (순수) ────────────────────────────────────────────────────────
// 자리 d (%): max(0.3, 0.5 × 5분 ATR) · 손절 폭 × 0.6 보다 작게 (그 위면 깎음) · 0.1% 아래로 깎이면 null (한 번에)
export function sspD(stopPct, atrPct = null) {
  const s = +stopPct;
  if (!(s > 0)) return null;
  const a = fin(+atrPct) && +atrPct > 0 ? +atrPct : s / SSP.atrOfStop, cap = SSP.dStop * s;
  let d = Math.max(SSP.dMin, SSP.dAtr * a);
  if (!(d < cap)) d = cap - 0.01;
  d = Math.floor(d * 100 + 1e-9) / 100;
  return d >= SSP.dFloor && d < cap ? d : null;
}
// 나눠 살 수 있나 (순수): o = { lane, via, scalp, auto, hand, scout, add, big, split, probe, maker, krw, stopPct, atrPct } → { ok, why } 또는 { ok, S, k1, rest, d }
export function sspPlan(o = {}) {
  const lane = o.lane || o.via || 'meet', via = o.via || lane;
  const no = why => ({ ok: false, why });
  if (SSP_SKIP[lane] || SSP_SKIP[via]) return no(SSP_SKIP[lane] || SSP_SKIP[via]);
  if (!SSP_LANES.includes(lane)) return no(`넣지 않는 길 (${lane})`);
  if (!o.scalp) return no('스캘핑 아님');
  if (!o.auto || o.hand) return no('자동 매수 아님');
  if (o.scout || o.add) return no('🚩·➕ 더 사기');
  if (o.big) return no(SSP_SKIP.big);
  if (o.split) return no('⭐ 이미 나눠 삼');
  if (o.probe) return no('🧪 맛보기');
  if (o.maker) return no('💱 매수호가 대기 주문');
  const S = Math.floor(+o.krw || 0), k1 = Math.floor(S * SSP.half), rest = S - k1;
  if (k1 < MIN_ORDER_KRW * SSP.safety || rest < MIN_ORDER_KRW * SSP.safety) return no(`반(${k1.toLocaleString()}원)이 최소 주문보다 작음 → 한 번에`);
  const d = sspD(o.stopPct, o.atrPct);
  if (d == null) return no('손절이 너무 가까움 → 한 번에');
  return { ok: true, lane, S, k1, rest, d, stopPct: r3(+o.stopPct) };
}
// 산 뒤 보유에 붙임 (순수): live = 실전으로 반만 샀음 · 아니면 그림자 (채점용만)
export function sspInit(plan, f, { live = false, tp = null, at = Date.now() } = {}) {
  const e0 = +f?.avg;
  if (!plan?.ok || !(e0 > 0)) return null;
  return { v: SSP_V, live: live ? 1 : 0, lane: plan.lane, S: plan.S, k1: live ? Math.round(+f.cost || plan.k1) : plan.S, rest: live ? plan.rest : 0, d: plan.d, e0, trig: e0 * (1 - plan.d / 100), sp: plan.stopPct, ...(fin(+tp) ? { tp: r3(+tp) } : {}), at, until: at + SSP.waitMin * MIN, st: live ? 'wait' : 'shadow' };
}

// ── ② 버팀 판정 (순수 · 실전·그림자 같은 규칙) ───────────────────────────
// bars: 1분봉 (닫힌 것만 · 순서 무관) · o = { at(산 때), trig, stop, e0, d, until }
//  산 봉(산 때가 걸친 봉)은 안 봄 · 손절선 닿으면 { stop: 끝 시각 } · 눌린 뒤 (5분봉이 자리 위 마감 | 1분 저점 높아짐) + 그 봉 종가가 자리 근처 · 손절선 위 → { t: 봉 끝, px: 종가, low }
//  20분(until) 넘어 끝나는 봉은 안 봄 · 아니면 { touch: 눌렸나 } (null 아님)
//  🔧 v226.26 고침 4: o.last = 가장 늦은 버팀 신호 (실전 · 첫 신호를 놓쳐도 20분 안 새 신호면 삼) · 그림자는 첫 신호 그대로 (증명 안 바뀜)
export function sspHold(bars, o = {}) {
  const e0 = +o.e0, trig = +o.trig, stop = +o.stop, d = +o.d;
  if (!Array.isArray(bars) || !(e0 > 0) || !(trig > 0) || !fin(stop) || !(d > 0)) return null;
  const near = e0 * (1 - d * SSP.chaseK / 100), until = fin(+o.until) ? +o.until : +o.at + SSP.waitMin * MIN;
  const bs = bars.map(b => ({ s: barStart(b), low: +b.low, high: +b.high, close: +b.close })).filter(b => fin(b.s) && b.s >= +o.at && fin(b.low) && fin(b.close)).sort((a, b) => a.s - b.s);
  // 🔧 v226.26 고침 6: o.stops = [[때, 손절선]] (그림자 · 산 뒤 올라간 손절선 기록) → 봉 끝 때의 손절선으로 실전과 같은 규칙
  //  (손절 닿음은 지금까지 가장 낮은 값 · 자리 d 가 손절 폭 × 0.6 이상이거나 자리가 손절선 아래면 거기서 끝 'be' · 종가는 손절선보다 d × 0.4 % 넘게 위)
  const stops = Array.isArray(o.stops) ? o.stops.filter(x => fin(+x?.[0]) && +x[1] > 0) : [];
  const stopAt = t => stops.reduce((m, x) => (+x[0] <= t && +x[1] > m ? +x[1] : m), stop);
  let touch = -1, low = Infinity, mn = Infinity, got = null;
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i], end = b.s + MIN, sc = stopAt(end);
    if (end > until) break;
    mn = Math.min(mn, b.low);
    if (mn <= sc) return { stop: end };
    if (!(trig > sc) || !(d < SSP.dStop * (1 - sc / e0) * 100)) return { touch: touch >= 0, be: end };
    if (touch < 0 && b.low <= trig) touch = i;
    if (touch < 0) continue;
    low = Math.min(low, b.low);
    const hl = i > touch && b.low > bs[i - 1].low && bs[i - 1].s === b.s - MIN; // 1분 저점이 높아짐 (이어진 봉)
    const c5 = end % FIVE === 0 && b.close >= trig;                              // 5분봉이 자리 위로 마감 (이 봉이 5분봉의 마지막 1분)
    if ((hl || c5) && b.close <= near && (b.close / sc - 1) * 100 >= d * SSP.stopGapK) { got = { t: end, px: b.close, low, why: c5 ? '5분봉 마감' : '1분 저점↑' }; if (!o.last) return got; }
  }
  return got || { touch: touch >= 0 };
}
// 호가가 무너지지 않았나 (순수): 1~5호가 매수 금액 ≥ 매도 금액 × 0.5 · ≥ 살 금액 × 2 (모르면 false → 이번엔 안 삼)
export function sspBookOk(ob, krw) {
  const us = Array.isArray(ob?.orderbook_units) ? ob.orderbook_units.slice(0, 5) : [];
  if (!us.length) return false;
  let bid = 0, ask = 0;
  for (const u of us) { bid += (+u.bid_price || 0) * (+u.bid_size || 0); ask += (+u.ask_price || 0) * (+u.ask_size || 0); }
  return bid > 0 && ask > 0 && bid >= ask * SSP.bookK && bid >= (+krw || 0) * SSP.bookX;
}
// 새 평균에서 손절선까지 (순수 · %) · cost·qty = 지금 보유 · krw/px = 더 살 것
export function sspAvgAfter(pos, krw, px, feePct = 0) {
  const q = krw * (1 - feePct / 100) / px, qty = pos.qty + q, cost = pos.cost + krw, avg = (pos.entry * pos.qty + px * q) / qty;
  return { avg, qty, cost, stopPct: (1 - pos.stop / avg) * 100 };
}

// 🔧 v226.26 고침 6: 주문 직전 다시 (broker.buy 가 호가 관문·잔고를 기다린 사이 📵·앱 멈춤으로 20분이 지나거나 값이 띠를 벗어나면 안 삼)
//  g = { until, maxPx(첫 값 × (1 − d/2)), gapK(d × 0.4 %) } · px = 신선한 값(15초 안 · 모르면 0) · stop = 지금 손절선 → '' | 안 사는 이유
export const sspGuard = s => ({ until: +s.until, maxPx: +s.e0 * (1 - s.d * SSP.chaseK / 100), gapK: +s.d * SSP.stopGapK });
export function sspOrderNo(g, px, stop, now = Date.now()) {
  if (!g) return '';
  if (!(now < +g.until)) return '✂ 나머지 반 20분이 지남';
  if (!(+px > 0)) return '✂ 지금 값을 모름';
  if (+px > +g.maxPx) return '✂ 값이 올라 자리 근처가 아님 (따라 안 삼)';
  if (!(+stop > 0) || (+px / +stop - 1) * 100 < (+g.gapK || 0)) return '✂ 손절선에 너무 가까움';
  return '';
}

// ── ③ 짝 채점 (순수) ─────────────────────────────────────────────────────
// x = { ssp, pct(실제 수익률 · 비용 뺌 · 처음 금액 기준), pnl(원), entry(지금 평균), stop(처음 손절선), rt(왕복 비용 % = 2 × (수수료 + 미끄러짐)), slip(미끄러짐 % · 한 번), bars(1분봉 · 그림자만), exitAt, outAt(처음 일부 판 때 · 없으면 없음) }
//  🔧 v226.26 고침 1: 그림자 두 번째 몫도 시장가로 산 것처럼 1분봉 종가 × (1 + 미끄러짐) 에 삼 (첫 몫 e0 는 실제 체결이라 이미 들어 있음) · 목표에 판 값은 미끄러짐 한 번만
//  → { one, split, nl, q } (둘 다 S 의 % · 비용 뺌) · 모르면 null
export function sspScore(x = {}) {
  const sp = x.ssp, rt = fin(+x.rt) ? +x.rt : 0, pct = +x.pct;
  if (!sp || !(sp.e0 > 0) || !(sp.S > 0) || !fin(pct)) return null;
  if (sp.live) { // 실제가 나눠서 → 한 번에를 되짚음 (같은 판 값)
    const avg = +x.entry > 0 ? +x.entry : sp.e0, X = avg * (1 + (pct + rt) / 100), filled = sp.st === 'done';
    const split = fin(+x.pnl) ? +x.pnl / sp.S * 100 : (filled ? pct : pct * (sp.k1 / sp.S));
    return { one: r3((X / sp.e0 - 1) * 100 - rt), split: r3(split), nl: filled ? 2 : 1, ...(filled && sp.q > 0 ? { q: sp.q } : {}) };
  }
  const slip = fin(+x.slip) && +x.slip > 0 ? +x.slip : 0, fee2 = rt - 2 * slip; // 왕복 수수료만 (%)
  const X = sp.e0 * (1 + (pct + fee2) / 100), half = SSP.half; // 실제 판 체결가 (미끄러짐 들어 있음)
  const t0 = Math.min(...(Array.isArray(x.bars) ? x.bars : []).map(barStart).filter(fin));
  if (!fin(t0) || t0 > sp.at + 2 * MIN) return null; // 산 때 둘레 1분봉이 없음 (너무 오래 들고 있었음 등) → 모름
  const cut = Math.min(fin(+x.exitAt) ? +x.exitAt : Infinity, fin(+x.outAt) ? +x.outAt : Infinity); // 🔧 v226.26 고침 5: 일부를 먼저 판 때(회의 절반·분할 익절·일부 체결)까지만 · 실전도 그때 나머지 반을 끝냄 (exit)
  const h = sspHold(x.bars, { at: sp.at, trig: sp.trig, stop: +x.stop > 0 ? +x.stop : sp.e0 * (1 - (sp.sp || 1) / 100), e0: sp.e0, d: sp.d, until: Math.min(sp.until, cut), stops: sp.stops }); // 🔧 고침 6: 올라간 손절선 (실전과 같은 규칙)
  if (h == null) return null;
  if (!h.t) return { one: r3(pct), split: r3(half * pct), nl: 1 };
  const q = h.px, qf = q * (1 + slip / 100), avg = 2 / (1 / sp.e0 + 1 / qf); // 같은 금액 두 번 → 평균 = 조화 평균 (두 번째도 시장가 미끄러짐)
  let Xs = X;
  if (fin(+sp.tp) && sp.tp > 0) { // 평균이 낮아져 새 목표에 먼저 닿으면 그 값에 다 팖 (🔧 고침 2: 나눠서에 나쁠 때만이 아니라 닿으면 늘 · 한 번에가 그 뒤 떨어져 판 경우도)
    const T = avg * (1 + sp.tp / 100);
    if ((x.bars || []).some(b => { const s = barStart(b); return s >= h.t && (!fin(cut) || s + MIN <= cut) && +b.high >= T; })) Xs = T * (1 - slip / 100); // 판 체결 = 목표 × (1 − 미끄러짐)
  }
  const leg = p => (Xs / p - 1) * 100 - fee2;
  return { one: r3(pct), split: r3(half * leg(sp.e0) + (1 - half) * leg(qf)), nl: 2, q };
}

// 🔧 v226.26 고침 3: 실전으로 나머지까지 산 보유 → '한 번에'를 그림자와 같은 규칙으로 되짚음
//  (예전: 한 번에도 나눠서가 낮아진 새 목표에 판 값에 판 것으로 셈 → 그 뒤 한 번에 목표까지 오른 길을 못 봐서 실전 줄이 나눠서 쪽으로 기움)
//  p = { from(나머지 산 때), at(판 때), e0, O(한 번에 목표 = 첫 값 × (1 + tp)), stop(처음 손절선), slip, fee2, one(둘 다 안 닿으면: 같은 판 값) }
//  bars = 닫힌 1분봉 · from ~ 판 뒤 30분 · 손절선 먼저 → 손절선 · 목표 → 목표 × (1 − 미끄러짐) · 아니면 p.one · 봉이 못 덮으면 null
export function sspOneAfter(bars, p = {}) {
  const e0 = +p.e0, O = +p.O, stop = +p.stop, from = +p.from, until = +p.at + SSP.oneMin * MIN;
  const slip = fin(+p.slip) && +p.slip > 0 ? +p.slip : 0, fee2 = fin(+p.fee2) ? +p.fee2 : 0;
  if (!(e0 > 0) || !(O > 0) || !fin(stop) || !fin(from) || !fin(until) || !fin(+p.one)) return null;
  const bs = (Array.isArray(bars) ? bars : []).map(b => ({ s: barStart(b), low: +b.low, high: +b.high })).filter(b => fin(b.s) && b.s + MIN > from && b.s + MIN <= until && fin(b.low) && fin(b.high)).sort((a, b) => a.s - b.s);
  if (!bs.length || bs[0].s > from + 2 * MIN || bs.at(-1).s + MIN < until - 2 * MIN) return null;
  const leg = X => r3((X * (1 - slip / 100) / e0 - 1) * 100 - fee2);
  for (const b of bs) { if (b.low <= stop) return leg(stop); if (b.high >= O) return leg(O); }
  return r3(+p.one);
}
// 기다리는 줄 (pend) 을 끝냄: one 을 채우고 pend 를 지움 · 못 찾으면 false
export function sspPendSet(row, patch) {
  try {
    const a = sspLog(), i = a.findIndex(e => e?.pend && e.at === row.at && e.m === row.m);
    if (i < 0) return false;
    const { pend, ...rest } = a[i]; a[i] = { ...rest, ...patch }; save(SSP_LOG, a); return true;
  } catch { return false; }
}

// ── ④ 날짜 · 증명 (순수) ─────────────────────────────────────────────────
// 🔧 v226.26 고침 4: 증명에 드는 줄 · 되짚지 못한 줄(fb)·기다리는 줄(pend)은 뺌
export const sspRowOk = e => fin(e?.at) && fin(e?.one) && fin(e?.split) && e.v === SSP_V && !e.fb && !e.pend;
// log 줄 { at, m, one, split, nl, live } · 닫힌 한국 날짜 → [{ d, xs, ss, os, ms }]
export function sspDays(log = [], now = Date.now()) {
  const today = kstDay(now), by = new Map();
  for (const e of (log || []).filter(sspRowOk)) {
    const d = kstDay(e.at); if (!(d < today)) continue;
    if (!by.has(d)) by.set(d, { d, xs: [], ss: [], os: [], ms: [] });
    const o = by.get(d); o.xs.push(e.split - e.one); o.ss.push(e.split); o.os.push(e.one); o.ms.push(e.m || '');
  }
  return [...by.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
}
export const sspCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, barCrit, 1) : heldCrit(B, barCrit, 1, held));
// 🧪 운 거르기: 가장 좋은 날 빼도 · 가장 좋은 코인 빼도 · 앞뒤 절반 둘 다 날짜 평균 +
export function sspLuck(R) {
  const dm = R.map(x => mean(x.xs));
  if (dm.length < 4) return { ok: false, why: '날짜 모자람' };
  const bi = dm.indexOf(Math.max(...dm)), noDay = mean(dm.filter((_, i) => i !== bi));
  const byM = {}; R.forEach(x => x.xs.forEach((v, i) => { const m = x.ms?.[i] || ''; (byM[m] ||= []).push(v); }));
  const top = Object.entries(byM).map(([m, v]) => [m, v.reduce((s, y) => s + y, 0)]).sort((a, b) => b[1] - a[1])[0]?.[0];
  const rest = R.map(x => x.xs.filter((_, i) => (x.ms?.[i] || '') !== top)).filter(a => a.length).map(mean), noCoin = rest.length ? mean(rest) : null;
  const h = Math.floor(dm.length / 2), a = mean(dm.slice(0, h)), b = mean(dm.slice(h));
  const ok = noDay > 0 && noCoin != null && noCoin > 0 && a > 0 && b > 0;
  return { ok, noDay: r3(noDay), noCoin: r3(noCoin), a: r3(a), b: r3(b), ...(ok ? {} : { why: !(noDay > 0) ? '가장 좋은 날 빼면 −' : !(noCoin > 0) ? '가장 좋은 코인 빼면 −' : '앞뒤 절반 중 하나가 −' }) };
}
export function sspProof(days, from = null, held = undefined) {
  const R = (days || []).filter(x => x && typeof x.d === 'string' && Array.isArray(x.xs) && x.xs.length && (!from || x.d > from));
  const dm = R.map(x => mean(x.xs)), n = R.reduce((a, x) => a + x.xs.length, 0), all = k => R.flatMap(x => x[k] || []);
  const T = dayT(dm), crit = r2(sspCrit(T.B, held)), enough = T.B >= SSP.minDays && n >= SSP.minN;
  const ss = all('ss'), os = all('os'), wS = ss.length ? Math.min(...ss) : null, wO = os.length ? Math.min(...os) : null;
  const worstOk = wS != null && wO != null && wS >= wO - SSP.worstTol, luck = enough ? sspLuck(R) : { ok: false, why: '모자람' };
  return { D: R.length, B: T.B, n, mean: r3(T.m), t: r2(T.t), crit, sM: r3(ss.length ? mean(ss) : null), oM: r3(os.length ? mean(os) : null), wS: r3(wS), wO: r3(wO), worstOk, luck, enough, ok: enough && T.m > 0 && T.t != null && T.t >= crit && worstOk && luck.ok };
}
// 하루 한 번 (새 닫힌 날짜): 2번 연속 → 열림 · 열린 동안 증명 풀림 → 닫음 · 시험 기간(켠 뒤 처음 20일) 평균 + 아님 → 닫음
export function sspStep(s0, days, now = Date.now()) {
  const s = { open: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = days?.length ? days.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  const T = sspProof(days, s.cut || null, s.open ? (s.k ?? null) : undefined);
  s.look = { day: kstDay(now), D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, sM: T.sM, oM: T.oM, wS: T.wS, wO: T.wO, luck: T.luck?.ok ? 1 : 0, ok: !!T.ok };
  let change = null;
  if (!s.open) {
    s.up = T.ok ? Math.min(SSP.looks, (s.up || 0) + 1) : 0;
    if (s.up >= SSP.looks && refOk('scalpSplit', refDay(T), { ko: '✂ 스캘핑 나눠 사기', now })) change = { kind: 'open', B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, sM: T.sM, oM: T.oM };
  } else {
    const after = (days || []).filter(x => (!s.from || x.d > s.from) && x.xs?.length).slice(0, FAM.probMax), W = sspProof(after, null, s.k ?? null);
    s.look.pB = W.D; s.look.pM = W.mean;
    if (!T.ok) change = { kind: 'close', why: 'proof', B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit };
    else if (probFail(W.D, W.mean)) change = { kind: 'close', why: 'probation', D: W.D, n: W.n, m: W.mean };
  }
  if (change?.kind === 'open') Object.assign(s, { open: true, up: 0, from: ld, at: now, k: famK() });
  else if (change?.kind === 'close') Object.assign(s, { open: false, up: 0, from: ld, cut: ld, at: now, k: null });
  return { s, change };
}
export const sspState = () => { try { const s = load(SSP_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const sspLog = () => { try { const a = load(SSP_LOG, []); return Array.isArray(a) ? a : []; } catch { return []; } };
export function sspAdd(row) { try { const a = sspLog(); a.push(row); save(SSP_LOG, a.slice(-SSP.keep)); return true; } catch { return false; } }
// 실전인가 (⚙ on = 증명 없이 · auto = 증명되면)
export const sspLiveOf = (cfg, g = sspState().g) => { const md = sspMode(cfg); return md === 'on' || (md === 'auto' && g?.open === true); };
// 10분마다: ⚙ 끔 → 열림 지움 (cut 남김) · 🪟 보기만 → 쉼
export function sspProofTick(cfg, now = Date.now(), { log = null } = {}) {
  const mode = sspMode(cfg), st = sspState();
  if (mode === 'off') { if (st.g?.open || st.g?.up) { st.g = st.g?.cut ? { cut: st.g.cut } : {}; save(SSP_KEY, st); } return null; }
  if (!log && roWatch()) return null;
  let changed = false;
  if (st.pv !== SSP_V) { if (st.pv != null) st.g = st.g?.cut ? { cut: st.g.cut } : {}; st.pv = SSP_V; changed = true; }
  const { s, change } = sspStep(st.g, sspDays(log || sspLog(), now), now), changes = [];
  if (s.seen !== st.g?.seen || change) { st.g = s; changed = true; }
  if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: kstDay(now), ...change, mode }, ...(st.hist || [])].slice(0, SSP.hist); }
  if (changed) save(SSP_KEY, st);
  return { changes };
}

// ── ⑤ 글 · 카드 ──────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const pc = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const scl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const won = v => Math.round(+v || 0).toLocaleString();
// 🔧 v226.26 고침 1: 값 (싼 코인도 0원으로 안 보이게) · 100원↑ 원 단위 · 아래는 유효 숫자 4개
export const sspPx = v => { const n = +v || 0; return Math.abs(n) >= 100 ? Math.round(n).toLocaleString() : String(+n.toPrecision(4)); };
// 🔧 v226.26 고침 1: 길마다 같은 ✂ 말 (먼저 반 · 나머지 대기) · 실전 아니면 ''
export const sspKo = ssp => (ssp?.live ? ` · ✂ 반 먼저 ${(+ssp.k1).toLocaleString()}원 (나머지 ${(+ssp.rest).toLocaleString()}원은 20분 안에 −${ssp.d}%까지 눌렸다 버티면 · 손절선 그대로)` : '');
export function sspText(c) {
  if (c.kind === 'open') return `✂ 스캘핑 나눠 사기 켬: ${c.B}일간 ${c.n}건 · 나눠서가 한 번에보다 평균 ${pc(c.m)} (t ${sgn(c.t)} ≥ ${c.crit}) · 최악 거래도 안 나쁨 · 운 거르기 통과 → 스캘핑 자동 매수는 반만 먼저, 눌렸다 버티면 나머지 반 (20분 안 · 합계는 한 번에 금액 이하 · 손절선 그대로)`;
  return `✂ 스캘핑 나눠 사기 끔: ${c.why === 'probation' ? `켠 뒤 ${c.D}일 차이 평균 ${pc(c.m)} (+ 가 아님)` : `증명 풀림 (${c.B ?? '—'}일 · 차이 ${pc(c.m)} · t ${sgn(c.t)} / ${c.crit})`} → 한 번에 사기 (그 뒤 날짜로만 다시)`;
}
export function sspStats(log = sspLog()) {
  const R = (log || []).filter(sspRowOk), side = k => { const xs = R.map(e => e[k]); return { m: xs.length ? r2(mean(xs)) : null, win: xs.length ? Math.round(xs.filter(x => x > 0).length / xs.length * 100) : null, worst: xs.length ? r2(Math.min(...xs)) : null }; };
  return { n: R.length, one: side('one'), split: side('split'), diff: R.length ? r2(mean(R.map(e => e.split - e.one))) : null, two: R.filter(e => e.nl === 2).length, live: R.filter(e => e.live).length };
}
export function sspStateKo(cfg, g = sspState().g) {
  const md = sspMode(cfg);
  return md === 'off' ? '⚙ 끔' : md === 'on' ? '⚙ 켬 (증명 없이 실전)' : g?.open ? '✓ 켜짐 (증명됨)' : '👻 그림자';
}
export function sspCard({ cfg = {}, log = sspLog() } = {}) {
  const md = sspMode(cfg), g = sspState().g || {}, l = g.look || {}, s = sspStats(log);
  const state = md === 'off' ? '⚙ 꺼짐: 스캘핑은 한 번에 사요 (기록도 안 함)' : md === 'on' ? '⚙ 켬: 증명 없이 스캘핑 자동 매수를 반만 먼저 사요 (그림자 비교는 계속)'
    : g.open ? '✓ 증명됨: 스캘핑 자동 매수는 반만 먼저 사고, 20분 안에 눌렸다 버티면 나머지 반' : '기록만 (그림자): 증명 전엔 한 번에 사요';
  const cell = (t, o) => `<div><span>${t}</span><b class="${scl(o.m)}">${pc(o.m)}</b><span>승률 ${o.win ?? '—'}% · 최악 ${pc(o.worst)}</span></div>`;
  const grid = `<div class="grid3">${cell('한 번에', s.one)}${cell('나눠서', s.split)}<div><span>차이 (나눠서 − 한 번에)</span><b class="${scl(s.diff)}">${pc(s.diff)}</b><span>날짜 ${l.B ?? 0}/${SSP.minDays} · 건 ${l.n ?? 0}/${SSP.minN} · t ${l.t ?? '—'}/${l.crit ?? '—'}</span></div></div>`;
  const looks = g.open ? '' : ` · 연속 통과 ${g.up || 0}/${SSP.looks}${g.cut ? ` · ${g.cut} 뒤 날짜로 다시 증명` : ''}`;
  const why = `반(50%) 먼저 · 20분 안에 −max(${SSP.dMin}%, 5분 ATR × ${SSP.dAtr}) 까지 눌렸다가 버티면(5분봉 마감 · 1분 저점↑ · 호가) 나머지 반. 오르면 반만 들고 가요. 손절선은 그대로, 합계는 한 번에 금액 이하. 한 번에보다 낫고 최악도 안 나쁘다고 증명될 때만 실전.`;
  return `<h3 class="sub">✂ 스캘핑 나눠 사기 (한 번에 vs 나눠서)</h3>${grid}<p class="note">${esc(state)} · 비교 ${s.n}건 (나머지까지 ${s.two}건 · 실전 ${s.live}건)${looks}<br>${esc(why)}</p>`;
}

// ── ⑥ 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 ──
const SSP_POLL = 10 * MIN;
const END_KO = { auto: '자동 매수가 꺼짐 (⚡ 스캘핑 아님 · 결재 모드)', add: '➕ 회의가 더 삼', time: '20분 안 눌림', stop: '손절선', be: '손절선이 올라감 (오름·🧱 벽 · 자리 폭 모자람)', fail: '주문 실패', cash: '현금·한도 모자람', gone: '나눠 사기가 꺼짐', exit: '파는 중', cap: '새 평균에서 손실 한도 넘음' };
export const methods = {
  sspLive() { try { return sspLiveOf(this.cfg); } catch { return false; } },
  sspSayKo(ssp) { try { return sspKo(ssp); } catch { return ''; } }, // 🔧 v226.26 고침 1: ⚡·📐 길 말에 붙임
  // 살 때: 나눠 살 수 있으면 { live, S, k1, rest, d, … } (live = 실전으로 반만) · 아니면 null (한 번에 · 그림자도 없음)
  sspPlanBuy(o = {}) {
    try {
      if (sspMode(this.cfg) === 'off' || this.cfg.mode === 'hand') return null;
      const p = sspPlan({ ...o, hand: o.hand || this.cfg.mode === 'hand' });
      return p.ok ? { ...p, live: this.sspLive() } : null;
    } catch { return null; }
  },
  sspAttach(pos, plan, f, tp = null) { try { const s = plan && pos ? sspInit(plan, f, { live: plan.live, tp: fin(+tp) ? tp : pos.target > 0 && pos.entry > 0 ? (pos.target / pos.entry - 1) * 100 : null }) : null; if (s) pos.ssp = s; return s; } catch { return null; } },
  sspProofNow(now = Date.now()) {
    if (now >= (this.sspPolled || 0) && now - (this.sspPolled || 0) < SSP_POLL) return null; // 🔧 v226.26 고침 2: 5초마다 전체 기록을 다시 읽지 않음 (📊 cfTick 처럼 10분마다)
    this.sspPolled = now;
    try { this.sspPendNow(now)?.catch?.(() => {}); } catch { /* 🔧 고침 3: 실전 줄 되짚기만 */ }
    let r = null;
    try { r = sspProofTick(this.cfg, now); } catch { return null; }
    // 🔧 v226.26 고침 3: 🐘 dcaProofNow 처럼 · ⚙ 켬이면 증명이 열리고 닫혀도 실제 매수는 그대로 나눠 삼 → 소리 내 말하지 않고 기록만 (틀린 '한 번에 사기' 말 안 함)
    for (const c of r?.changes || []) { try { const t = sspText(c); if (c.mode === 'auto') this.ui.say('BLITZ', t); else this.log?.(`${t} (⚙ 켬이라 실제 매수는 그대로 반씩 나눠 사요)`, 'BLITZ'); } catch { /* 말만 */ } }
    return r;
  },
  // 🔧 v226.26 고침 3: 판 뒤 30분 지난 실전 줄 (pend) → 1분봉으로 '한 번에'를 되짚어 채움 (한 번에 5줄 · 못 받으면 다음에 · 200분 넘게 지나면 같은 판 값으로)
  sspPendNow(now = Date.now()) {
    try {
      if (this.sspPendBusy) return null;
      const due = sspLog().filter(e => e?.pend && e.v === SSP_V && fin(e.at) && now >= e.at + (SSP.oneMin + 1) * MIN).slice(0, SSP.pendN);
      if (!due.length) return null;
      this.sspPendBusy = true;
      return Promise.all(due.map(e => {
        const n = Math.ceil((now - (+e.pend.from || e.at)) / MIN) + 3;
        const got = n > 200 || !this.api?.candles ? Promise.resolve(null)
          : Promise.resolve(this.api.candles(e.m, 1, n)).then(raw => sspOneAfter(normCandles(raw || []).filter(b => barStart(b) + MIN <= now), { ...e.pend, at: e.at }), () => undefined);
        // 🔧 v226.26 고침 4: 되짚지 못함 (200분 넘게 지남 · 1분봉이 못 덮음) → one 없이 fb 로 닫음 = 증명에 안 섞임 (예전: 나눠서 쪽으로 기운 같은 판 값을 채움)
        return got.then(one => (one === undefined ? false : sspPendSet(e, one == null ? { fb: 1 } : { one }))).catch(() => false);
      })).finally(() => { this.sspPendBusy = false; });
    } catch { this.sspPendBusy = false; return null; }
  },
  // 🔧 v226.26 고침 6: 그림자도 20분 안에 올라간 손절선(추적·🧱 벽·본전)을 기록 → 채점이 실전과 같은 손절선·'be' 끝·손절선 틈 규칙 (매매와 무관)
  sspShadow(pos, now = Date.now()) {
    try {
      const s = pos?.ssp;
      if (!s || s.live || s.st !== 'shadow' || !(now < s.until) || !(+pos.stop > 0)) return;
      const ss = s.stops || [], last = ss.length ? +ss[ss.length - 1][1] : 0;
      if (+pos.stop > Math.max(last, +pos.initStop || 0) + 1e-12 && ss.length < 40) s.stops = [...ss, [now, +pos.stop]];
    } catch { /* 채점만 */ }
  },
  sspEnd(pos, why, now = Date.now()) {
    const s = pos?.ssp;
    if (!s?.live || s.st !== 'wait') return;
    s.st = why; s.endAt = now; this.save?.();
    try {
      if (why === 'time') this.ui.say('WATCH', `✂ ${pos.name} ${sspWhyKo(s)} 반만 들고 가요 (${won(s.k1)}원 · 나머지 ${won(s.rest)}원은 안 삼)`);
      else if (why === 'be') this.ui.say('WATCH', `✂ ${pos.name} ${+pos.maxPx > s.e0 * (1 + s.d / 100) ? '올라서' : '손절선이 올라가'} 반만 들고 가요 (나머지 ${won(s.rest)}원은 안 삼)`); // 🔧 v226.26 고침 5: 오른 길(가장 흔한 이긴 길)도 말함
      else this.log?.(`✂ ${pos.name} 나머지 반 안 삼: ${END_KO[why] || why}`, 'BLITZ');
    } catch { /* 말만 */ }
  },
  // 감시 (5초 점검 · 실시간 시세): 실전 나눠 사기 대기 중 · 값이 자리 근처면 1분봉을 15초마다 봄 · 기다리지 않음
  sspWatch(pos, px, now = Date.now()) {
    try {
      const s = pos?.ssp;
      if (!s?.live || s.st !== 'wait' || pos.mode === 'hand' || roWatch() || this.roOn) return null;
      const gap = !(s.seen > 0) ? now - s.at > 2 * MIN : now - s.seen > 2 * MIN; // 🔧 고침 2: 📵 꺼져 못 본 틈 (그 사이 눌렸는지 모름 → 끝날 때 말이 다름)
      if (gap) s.gap = 1;
      if (now >= s.until) { this.sspEnd(pos, 'time', now); return null; }
      if (!(this.autoOn || this.scalpAuto)) { this.sspEnd(pos, 'auto', now); return null; } // 🔧 v226.26 고침 3: 자동 매수가 꺼짐 (⚡ → 스윙 · 결재 모드) → 다른 코드 길처럼 혼자 안 삼
      s.seen = now; if (gap || now - (s.seenSv || 0) > MIN) { s.seenSv = now; this.save?.(); }
      if (!(px > 0)) return null;
      if (px <= s.trig) s.touch = 1;
      if (px <= pos.stop) { this.sspEnd(pos, 'stop', now); return null; }
      if (!(s.trig > pos.stop) || !sspRoom(s, pos.stop)) { this.sspEnd(pos, 'be', now); return null; } // 🔧 v226.26 고침 5: 산 뒤 손절선이 올라감 (🧱 벽·본전·추적) → 자리 d 가 지금 손절 폭 × 0.6 보다 작아야 (아니면 거의 손절될 곳에서 삼)
      if (pos.partialDone || pos.halfDone || pos.sellAgain || this.closing?.has(pos.id) || this.sellBusy?.has(pos.id)) { this.sspEnd(pos, 'exit', now); return null; }
      if (px > s.e0 * (1 - s.d * SSP.chaseK / 100)) return null; // 자리 근처가 아님 (오르면 반만 · 따라 안 삼)
      const busy = (this.sspBusy ||= new Set());
      if (busy.has(pos.id) || pos.adding || this.dcaBusy?.has(pos.id) || this.st?.pending?.market === pos.market || now - (s.chk || 0) < SSP.pollMs) return null;
      s.chk = now; busy.add(pos.id);
      const go = typeof this.buyLock === 'function' ? fn => this.buyLock(fn) : fn => fn();
      return Promise.resolve().then(() => go(() => this.sspAddNow(pos, now))).catch(e => this.log?.(`✂ 나눠 사기 오류: ${e?.message || e}`, 'BLITZ')).finally(() => busy.delete(pos.id));
    } catch { return null; }
  },
  async sspAddNow(pos, now = Date.now()) {
    const s = pos?.ssp;
    if (!s?.live || s.st !== 'wait' || roWatch() || this.roOn || this.addBlocked?.(pos) || pos.sellAgain || pos.adding) return null;
    if (sspExiting(pos) || sspExiting(this.liveOf?.(pos))) { this.sspEnd(pos, 'exit', now); return null; } // 🔧 v226.26 고침 4: 회의가 이미 반·일부를 팖
    if (!this.sspLive()) { this.sspEnd(pos, 'gone', now); return null; }
    if (!(s.trig > pos.stop) || !sspRoom(s, pos.stop)) { this.sspEnd(pos, 'be', now); return null; } // 🔧 v226.26 고침 5: 지금 손절선으로 다시 (산 때 계획만이 아니라)
    if (!(this.autoOn || this.scalpAuto)) { this.sspEnd(pos, 'auto', now); return null; } // 🔧 v226.26 고침 3: codebuy·⚡·📐 길처럼 자동 매수가 꺼지면 안 삼
    if (Date.now() >= s.until) { this.sspEnd(pos, 'time'); return null; }
    if (!sspOnlyHalf(this.liveOf?.(pos) || pos, s)) { this.sspEnd(pos, 'add'); return null; } // 🔧 v226.26 고침 1: 첫 반 말고 다른 길이 더 샀음 (➕ 등) → 나머지는 안 삼 (합계 ≤ 한 번에)
    let bars = null;
    try { bars = normCandles(await this.api.candles(pos.market, 1, 30)); } catch { return null; } // 못 받으면 다음에 다시
    const t1 = Date.now(), closed = (bars || []).filter(b => barStart(b) + MIN <= t1);
    const h = sspHold(closed, { at: s.at, trig: s.trig, stop: pos.stop, e0: s.e0, d: s.d, until: s.until, last: true }); // 🔧 고침 4: 가장 늦은 버팀 (첫 신호를 📵 등으로 놓쳐도 새 신호면)
    if (h?.stop) { this.sspEnd(pos, 'stop'); return null; }
    if (h?.touch || h?.t) s.touch = 1; // 🔧 고침 2: 눌린 적 있음 (끝날 때 말)
    if (h?.t) s.held = 1; // 🔧 고침 4: 버틴 적 있음 (놓쳤으면 끝날 때 '안 버텨서' 아님)
    if (!h?.t || t1 - h.t > SSP.freshMs) return null; // 아직 안 버팀 · 지난 확인으로는 안 삼 (📵 꺼졌다 켜져도)
    if ((this.fastIn && !(await this.fastDone?.())) || (this.csIn && !(await this.csDone?.())) || (this.codeIn && !(await this.codeDone?.()))) return null; // 다른 길 주문이 끝나길
    const blk = this.block?.(this.ph(), pos.market, pos, true); // 같은 보유 (보유 수·하루 횟수 두 번 안 셈) · 브레이커·새 매수 멈춤·하루 손실
    if (blk) { s.blk = 1; const k = (this.sspSaid ||= {}); if (Date.now() - (k[pos.id] || 0) > SSP.sayMin * MIN) { k[pos.id] = Date.now(); this.log?.(`✂ ${pos.name} 나머지 반 막힘: ${blk}`, 'GUARD'); } return null; }
    const px = this.pxFresh?.(pos.market, 15e3) || this.prices?.[pos.market] || 0;
    if (!(px > pos.stop) || px > s.e0 * (1 - s.d * SSP.chaseK / 100)) return null; // 기다린 사이 값이 바뀜
    if ((px / pos.stop - 1) * 100 < s.d * SSP.stopGapK) return null; // 🔧 v226.26 고침 5: 손절선 바로 위면 이번엔 안 삼 (손절선과 d × 0.4 % 넘게 떨어져야)
    const cash = await this.broker.cashKRW(this.st), cur0 = this.liveOf?.(pos) || pos;
    const room = Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100 - cur0.cost);
    const krw = Math.floor(Math.min(s.rest, room, cash * 0.995));
    if (krw < MIN_ORDER_KRW) { this.sspEnd(pos, 'cash'); return null; }
    let ob = null; try { ob = (await this.api.orderbook([pos.market]))?.[0]; } catch { ob = null; }
    if (!sspBookOk(ob, krw)) { if (ob) s.thin = 1; return null; } // 매수 호가가 무너짐 (모르면 다음에) · 🔧 고침 2: 끝날 때 말
    const aft = sspAvgAfter(cur0, krw, px, this.cfg.feePct || 0);
    if (aft.stopPct > capOf(this.cfg) + 1e-9) { this.sspEnd(pos, 'cap'); return null; }
    if (Date.now() >= s.until) { this.sspEnd(pos, 'time'); return null; } // 🔧 v226.26 고침 2: 다른 길 주문·현금·호가를 기다린 사이 20분이 지남 → 안 삼
    if (Date.now() - h.t > SSP.freshMs) return null; // 🔧 고침 2: 기다린 사이 버팀 확인이 오래됨 → 다음 점검에서 새로
    if (S_stop(this, pos) || pos.adding || s.st !== 'wait' || this.st?.pending?.market === pos.market || !this.st.positions.some(p => p.id === pos.id)) return null;
    if (sspExiting(pos) || sspExiting(cur0)) { this.sspEnd(pos, 'exit'); if (cur0 !== pos) this.sspEnd(cur0, 'exit'); return null; } // 🔧 v226.26 고침 4: 기다린 사이 매도 회의가 반·일부를 팖 → 안 삼
    if (!sspOnlyHalf(cur0, s)) { this.sspEnd(cur0, 'add'); if (cur0 !== pos) this.sspEnd(pos, 'add'); return null; } // 🔧 v226.26 고침 1: 기다린 사이 다른 길이 더 삼 → 안 삼
    if (!(s.trig > cur0.stop) || !sspRoom(s, cur0.stop)) { this.sspEnd(cur0, 'be'); if (cur0 !== pos) this.sspEnd(pos, 'be'); return null; } // 🔧 v226.26 고침 5: 기다린 사이 손절선이 올라감 (🧱 벽 등) → 안 삼
    if ((px / cur0.stop - 1) * 100 < s.d * SSP.stopGapK) return null; // 🔧 고침 5: 손절선 바로 위 → 이번엔 안 삼
    this.breaker?.recordToolUse?.('FIRM', 'order', { market: pos.market, side: 'bid' });
    const tp = fin(+s.tp) ? +s.tp : (pos.target / pos.entry - 1) * 100, stopPct = (1 - pos.stop / px) * 100;
    pos.adding = true; // 사는 동안 손절이 나면 일부만 팔지 않고, 다 산 뒤 전부 팖
    // 🔧 v226.26 고침 1: 주문 보내기 전에 '사는 중(buy)' 으로 저장 · 앱이 주문 중에 꺼졌다 켜져도 'wait' 가 아니라 다시 안 삼 (결과는 💾 settleIntents 가 posId 로 합치고 done 으로)
    const sent = Date.now(); for (const o of new Set([s, cur0.ssp].filter(Boolean))) Object.assign(o, { st: 'buy', sent }); this.save();
    try {
      const f = await this.broker.buy(this.st, pos.market, krw, px, { posId: pos.id, stopPct, targetPct: tp, scalp: true, name: pos.name, ...(pos.via ? { via: pos.via } : {}), ssp: sspGuard(s) }); // 🔧 고침 6: 주문 직전(engine.orderNo)에 20분·값 띠 다시
      delete pos.adding;
      try { noteFill(pos.market, 'buy', px, f); } catch { /* 측정만 */ }
      const cur = this.liveOf(pos);
      if (!cur) { this.orphanBuy(pos, f, stopPct, tp); return null; }
      const qty = cur.qty + f.qty, entry = (cur.entry * cur.qty + f.avg * f.qty) / qty, cs = cur.ssp || s;
      Object.assign(cs, { st: 'done', q: f.avg, k2: Math.round(f.cost), at2: Date.now() });
      Object.assign(cur, { qty, entry, cost: cur.cost + f.cost, origCost: (cur.origCost || cur.cost) + f.cost, origQty: (cur.origQty || cur.qty) + f.qty, target: entry * (1 + tp / 100), ssp: cs }); // 손절선 그대로 · 목표는 평균으로
      if (cur.fd) cur.fd.hard = splitHard(cur, stopCapOf(this.cfg)); // ✂ 나머지와 같은 안전: 🪤 비상 손절선을 새 평균 × (1 − 손실 한도) 위로
      this.save();
      try { this.bsBuy?.(); } catch { /* 가뭄 끝 */ }
      const dip = (f.avg / s.e0 - 1) * 100;
      this.ui.say('BLITZ', `✂ ${cur.name} 나머지 반 ${dip < 0 ? '−' : '+'}${Math.abs(dip).toFixed(2)}%에서 샀어요 · 평균 ${sspPx(entry)}원 (${h.why} · 손절선 ${sspPx(cur.stop)} 그대로 · 목표 ${sspPx(cur.target)})`);
      this.ui.fx?.('buy');
      return f;
    } catch (e) {
      const cp = this.liveOf?.(pos) || pos, c = cp.ssp || s;
      if (e?.nofill && c.st === 'buy') c.st = 'wait'; // 결과를 아는 안 사짐 → 대기로 되돌림 (아래에서 끝내거나 다음에 다시)
      if (e?.bookSkip) c.thin = s.thin = 1; // 🔧 고침 2: 끝날 때 말 (호가가 얇아)
      if (e?.bookSkip && c.st === 'wait' && Date.now() < c.until) { this.save(); this.log?.(`✂ ${pos.name} 나머지: ${e.message}`, 'BLITZ'); return null; } // 넓은 호가 → 이번만 안 삼
      if (c.st === 'buy') { c.st = 'unk'; c.endAt = Date.now(); this.save(); } // 결과를 모름 → 다시는 안 삼 (사졌으면 💾 settleIntents 가 합치고 done)
      else this.sspEnd(cp.ssp ? cp : pos, e?.bookSkip ? 'time' : 'fail');
      if (!e?.bookSkip) this.ui.say('GUARD', `✂ ${pos.name} 나머지 반 실패 → 더 안 삼: ${this.fail ? this.fail(e).message : e?.message}`);
      return null;
    } finally { delete pos.adding; }
  },
  // 보유 끝: 짝 채점 줄 (기다리지 않음 · 그림자는 1분봉을 한 번 받음) · 실패해도 매매와 무관
  sspClose(pos, { pnl, pct, px } = {}, now = Date.now()) {
    try {
      const s = pos?.ssp;
      if (!s || s.x || pos.mode === 'hand' || sspMode(this.cfg) === 'off' || !fin(+pct)) return null; // x = ➕ 등으로 섞인 보유 → 짝 줄 안 씀 (증명에 안 섞임)
      if (s.live && s.st === 'wait') { s.st = 'exit'; }
      const rt = roundTripPct(this.cfg), base = { ssp: s, pct: +pct, pnl: +pnl, entry: pos.entry, stop: pos.initStop || pos.stop, rt, slip: +this.cfg.slippagePct || 0, exitAt: now, ...(fin(+pos.outs?.[0]?.[0]) ? { outAt: +pos.outs[0][0] } : {}) };
      const put = r => (r ? sspAdd({ v: SSP_V, at: now, m: pos.market, lane: s.lane, one: r.one, split: r.split, nl: r.nl, ...(s.live ? { live: 1 } : {}) }) : false);
      if (s.live) {
        const r = sspScore(base);
        // 🔧 v226.26 고침 3: 나머지까지 산 실전 → '한 번에'는 판 뒤 30분 더 보고 자기 목표·손절선으로 되짚음 (sspPendNow) · 그 전엔 증명에 안 들어감
        // 🔧 v226.26 고침 4: 되짚기는 나눠서가 자기의 낮아진 목표에 닿아 판 경우만 (판 값 < 한 번에 목표) · 시간·손절·본전·추적·회의 등 다른 매도는 한 번에도 같은 때 같은 규칙 → 같은 판 값 (그림자와 같음)
        if (r && r.nl === 2 && fin(+s.tp) && s.tp > 0 && sspTgtExit(pos, s, px)) return sspAdd({ v: SSP_V, at: now, m: pos.market, lane: s.lane, split: r.split, nl: 2, live: 1, pend: { from: s.at2 || s.at, e0: s.e0, O: s.e0 * (1 + s.tp / 100), stop: base.stop, slip: base.slip, fee2: rt - 2 * base.slip, one: r.one } });
        return put(r);
      }
      const n = Math.min(200, Math.ceil((now - s.at) / MIN) + 3);
      return Promise.resolve(this.api?.candles?.(pos.market, 1, n)).then(raw => put(sspScore({ ...base, bars: normCandles(raw || []).filter(b => barStart(b) + MIN <= now) }))).catch(() => false);
    } catch { return null; }
  },
};
// 🔧 v226.26 고침 1: 보유가 아직 첫 반뿐인가 (➕ 등 다른 더 사기가 섞이지 않음 · 다시 읽힌 보유도 같은 대기)
const sspOnlyHalf = (cur, s) => cur.cost <= s.k1 * 1.05 + 1 && !cur.ssp?.x && !sspExiting(cur) && (!cur.ssp || cur.ssp.st === 'wait');
// 🔧 v226.26 고침 4: 파는 중 (매도 회의 절반·분할 익절·남은 양 다시 팖) · sspWatch 와 같은 줄
// 🔧 v226.26 고침 5: 자리 d 가 지금 손절 폭(첫 값 기준) × 0.6 보다 작은가 (계획 때만이 아니라 손절선이 올라간 뒤에도)
const sspRoom = (s, stop) => +stop > 0 && s.d < SSP.dStop * (1 - stop / s.e0) * 100;
const sspExiting = p => !!(p && (p.partialDone || p.halfDone || p.sellAgain));
// 🔧 v226.26 고침 4: 나눠서가 자기의 낮아진 목표(평균 × (1 + tp))에 닿아 팔았나 · 판 값은 한 번에 목표 아래 → 이때만 '한 번에'를 판 뒤 30분 되짚음
const sspTgtExit = (pos, s, px) => {
  const O = s.e0 * (1 + s.tp / 100), X = +px > 0 ? +px : 0, T = +pos.target > 0 ? +pos.target : null;
  if (!(X > 0) || !(X < O)) return false;
  return pos.closedWhy === 'target' || (T != null && T < O && (+pos.maxPx >= T || X >= T));
};
// 🔧 v226.26 고침 2: 20분 끝 말 · 호가 얇음 > 🔧 고침 5: 막힘(새 매수 멈춤·브레이커·하루 한도) > 버틸 때 놓침 > 눌렸지만 안 버팀 > 📵 못 봄 > 안 눌림
const sspWhyKo = s => (s?.thin ? '호가가 얇아' : s?.blk ? '막혀서(새 매수 멈춤 등)' : s?.held ? '버틸 때를 놓쳐서' : s?.touch ? '눌렸지만 안 버텨서' : s?.gap ? '20분 동안 다 못 봐서(📵)' : '안 눌려서');
const S_stop = (eng, pos) => roWatch() || !!eng.roOn || !!eng.addBlocked?.(pos) || !!pos.sellAgain || !(eng.autoOn || eng.scalpAuto); // 🔧 고침 3: 기다린 사이 자동 매수가 꺼짐
