// 📡 지훈(WATCH, 보유 감시): ⚡스캘핑 보유 코인을 혼자 지켜보다가 매매 신호가 오면 리스크팀 원탁에서 태오(AGGR)·서진(NEUT)·민호(CONS)와 매도 회의.
//  손절·60분·반납 정리·유의 종목은 회의 없이 즉시 (몇 초가 손실을 키움). 회의는 위험을 줄이는 쪽으로만 정할 수 있음:
//  손절선을 내리거나 60분을 넘기거나 더 사는 것은 못 함.
import { SCALP } from './sim.js';
export const SELL = {
  cooldownMin: 3,     // 같은 코인 회의 간격 (분)
  timeoutMs: 20000,   // 회의가 이보다 길면 코드 규칙대로 (AI 한 번 호출, 생각 끔이라 보통 몇 초)
  softEverySec: 20,   // 약한 신호 확인 간격 (초)
  dumpPct: 0.5, dumpVol: 3,    // 1분봉 -0.5% 이상 + 거래대금 평소 3배
  btcDropPct: 0.7, btcWinMin: 5, // 비트코인 5분 사이 -0.7%
  bookImb: -0.5,      // 호가 매도 물량이 매수의 3배 ((매수-매도)/(합) ≤ -0.5)
  givebackMin: 0.6,   // 최고 수익이 +0.6% 이상이었는데 절반 넘게 반납
  runLockPct: 0.3, runTrailPct: 0.3, // 목표가에서 더 들고 가기: 손절선을 목표가 -0.3%로 잠그고 최고가 -0.3% 추적
  moreMin: 5, moreStopPct: 0.5,      // 20분 점검 미달인데 더 보기: 5분 한 번만, 손절선을 현재가 -0.5%까지 올림
  weakStopPct: 0.3,   // 약한 신호에서 '팔기'가 막히면 손절선을 현재가 -0.3%까지만 올림
  weakMinN: 5, weakGoodMax: 50, // 지훈의 '판 결정' 채점이 5건 이상인데 잘한 비율이 50% 미만이면 약한 신호에선 안 팖
  repMinPct: 0.15,    // 🔁 같은 약한 신호 반복: 지난 회의 가격에서 이만큼(%)도 안 움직였으면 (처음 손절 폭의 1/4이 더 크면 그것) 회의 안 함
};
// 약한 신호 (가격이 실제로 무너진 게 아님): 호가 쏠림 · 수익 반납. 급락·BTC 급락·업비트 선행 하락은 강한 신호
export const weakSoft = sig => typeof sig === 'string' && (/호가가 매도 쪽/.test(sig) || /수익 절반 넘게 반납/.test(sig));
// 채점 결과로 약한 신호 팔기 막기 여부 (sellMeetStats 결과)
// 🏃 '더 들고 가기'가 5건 넘게 채점됐는데 잘한 비율이 50% 미만이면, 목표가·20분 점검에선 더 들고 가지 않고 팖
export const RAN_FIX = { minN: 5, goodMax: 50 };
export const keptTooLong = st => !!st?.ran && st.ran.n >= RAN_FIX.minN && st.ran.good != null && st.ran.good < RAN_FIX.goodMax;
export const sellTooEarly = st => !!st?.sold && st.sold.n >= SELL.weakMinN && st.sold.good != null && st.sold.good < SELL.weakGoodMax;
// 신호별로 고를 수 있는 결정 (첫 번째가 회의가 안 될 때의 코드 규칙)
export const CHOICES = {
  target: ['SELL_ALL', 'SELL_HALF', 'LET_RUN'],
  scalptime: ['SELL_ALL', 'SELL_HALF', 'HOLD_MORE'],
  soft: ['HOLD', 'SELL_ALL', 'SELL_HALF', 'RAISE_STOP'],
};
export const DECISION_LABEL = { SELL_ALL: '전부 팔기', SELL_HALF: '절반 팔기', LET_RUN: '더 들고 가기 (번 돈 잠금)', HOLD_MORE: '5분 더 보기 (손절선 올림)', RAISE_STOP: '손절선 올리기', HOLD: '그대로' };
// 🔧 v199 📐 자리로 산 보유는 자리 1년 시험이 검증한 매도 규칙 그대로 (목표가 = 익절 · 20분 점검 미달 = 정리 · 회의 없음)
//  AI 매도 회의는 센 일(1분 급락 · 비트코인 급락 · 업비트/바이낸스 먼저 하락)에만 · 호가 쏠림·수익 반납 같은 약한 신호는 안 봄 (시험에 없는 행동) · 큰 악재·손절·서킷은 예전 그대로
export const SU_HARD = Object.freeze(['dump', 'btc', 'lead']);
export const suCoded = (pos, cfg = {}) => !!pos?.su && !!pos.scalp && !pos.big4 && pos.mode !== 'hand' && cfg.suExit !== 'meet';
export const kindOf = sig => sig === 'target' || sig === 'scalptime' ? sig : 'soft';

// 약한 신호 (코드가 20초마다, AI 0원). 하나라도 있으면 { text: 문장, type: lead·dump·btc·book·giveback }, 없으면 null
//  c1: 1분봉 (최신 먼저, 빗썸 원본) · book: bookImbalance 결과 · btcHist: [[ms, 가격]] · now
export function softSig({ pos, px, c1 = [], book = null, btcHist = [], now = Date.now(), upDrop = null }) {
  const S = (type, text) => ({ type, text });
  if (upDrop) return S('lead', `${upDrop.src || '업비트'}가 1분 사이 먼저 ${upDrop.up1m}% 빠짐 (빗썸은 ${upDrop.bt1m > 0 ? '+' : ''}${upDrop.bt1m}%)`);
  const k = c1[0];
  if (k) {
    const o = +k.opening_price, c = +k.trade_price;
    const vals = c1.slice(1, 21).map(x => +x.candle_acc_trade_price).filter(x => x > 0);
    const avg = vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0;
    const chg = o > 0 ? (c / o - 1) * 100 : 0, vr = avg > 0 ? +k.candle_acc_trade_price / avg : 0;
    if (chg <= -SELL.dumpPct && vr >= SELL.dumpVol) return S('dump', `1분 만에 ${chg.toFixed(2)}% 급락 (거래대금 평소의 ${vr.toFixed(1)}배)`);
  }
  const past = btcHist.find(([t]) => now - t <= SELL.btcWinMin * 60e3 + 15e3 && now - t >= (SELL.btcWinMin - 1) * 60e3);
  const btcNow = btcHist.at(-1)?.[1];
  if (past && btcNow) { const d = (btcNow / past[1] - 1) * 100; if (d <= -SELL.btcDropPct) return S('btc', `비트코인 ${SELL.btcWinMin}분 사이 ${d.toFixed(2)}% 급락`); }
  if (book?.imbalance != null && book.imbalance <= SELL.bookImb) return S('book', `호가가 매도 쪽으로 크게 쏠림 (쏠림 ${book.imbalance})`);
  const maxGain = pos.maxPx ? (pos.maxPx / pos.entry - 1) * 100 : 0, gain = (px / pos.entry - 1) * 100;
  if (maxGain >= SELL.givebackMin && gain <= maxGain / 2) return S('giveback', `최고 +${maxGain.toFixed(2)}%에서 +${gain.toFixed(2)}%로 수익 절반 넘게 반납`);
  return null;
}
export const softSignal = a => softSig(a)?.text || null; // 문장만 (예전 그대로)
// 🔁 같은 약한 신호 반복이면 AI 회의 안 열고 지난 결정(그대로·손절선만 올림) 유지: pos.soft = 지난 회의 { type, px, stop, at, act, code? }
//  같은 종류(호가 쏠림↔수익 반납은 같은 약한 신호로 봄, 더 약한 신호도) · 가격이 ±max(0.15%, 처음 손절 폭/4) 안 · 손절선 그대로일 때만.
//  급락·BTC 급락·선행 하락처럼 더 센(다른 강한) 신호 · 가격이 더 움직임 · 손절선이 바뀜 · 손실 부검 규칙(code) 상황이 바뀜 → 다시 회의
export const SOFT_RANK = { book: 1, giveback: 1, dump: 2, btc: 2, lead: 2 };
export function softRepeat(pos, type, px, code = false) {
  const s = pos?.soft;
  if (!s || !(s.px > 0) || !(px > 0) || !!s.code !== !!code) return false;
  const r0 = SOFT_RANK[s.type] || 0, r1 = SOFT_RANK[type] || 0;
  if (!r1 || r1 > r0 || (r1 === 2 && type !== s.type)) return false;
  const R = pos.entry > 0 && pos.initStop > 0 ? (1 - pos.initStop / pos.entry) * 100 : 0;
  return Math.abs(px / s.px - 1) * 100 < Math.max(SELL.repMinPct, R / 4) && Math.abs((pos.stop || 0) - (s.stop || 0)) <= Math.abs(s.stop || 0) * 1e-9;
}
// 📏 판 결정 채점용: 안 팔고 들고 갔다면 걸었을 규칙 (목표가 → 더 들고 가기 · 20분 점검 → 5분 더 보기 · 약한 신호 → 그대로)
//  돌려줌: backtest.simTrade 에 넣을 회의 때 상태 { e(산 값), sp, tp, rt, beR, bl?(🛟 BE+ 본전선 %), mx, from } | null (들고 갈 수 없었음 · 스캘핑 아님)
//  o.ride: 🏃 '목표가에서 더 들고 가기' 방식이 켜진 포지션 → 안 팔았다면 목표가에서도 코드가 더 들고 갔을 것 (from.ride)
export function holdAlt(sig, pos, px, rtPct = 0, now = Date.now(), o = {}) {
  if (!pos?.scalp || !(pos.entry > 0) || !(pos.initStop > 0) || !(pos.target > 0) || !(px > 0)) return null;
  const kind = kindOf(sig), k = kind === 'soft' ? { act: 'hold' } : normalize({ decision: kind === 'target' ? 'LET_RUN' : 'HOLD_MORE' }, sig, pos, px);
  if (!['run', 'more', 'hold'].includes(k.act)) return null;
  const age = (now - pos.openedAt) / 60e3, run = k.act === 'run', r4 = x => +(+x).toFixed(4);
  const ext = k.act === 'more' ? age + SELL.moreMin : pos.extendUntil > now ? (pos.extendUntil - pos.openedAt) / 60e3 : 0;
  return { e: pos.entry, sp: r4((1 - pos.initStop / pos.entry) * 100), tp: r4((pos.target / pos.entry - 1) * 100), rt: rtPct, beR: pos.beR ?? 1, ...(pos.beLvl > 0 ? { bl: pos.beLvl } : {}), mx: pos.maxMin || SCALP.maxMin,
    from: { stop: r4(k.stop ?? pos.stop), checked: run || !!pos.checked, peak: run ? px : pos.peak || 0, trail: run ? SELL.runTrailPct : pos.trailPct || 0, age: r4(age), noTarget: run || !!pos.ran, ext: ext ? r4(ext) : 0, keep: pos.keepPct ?? SCALP.keepPct, ...(o.ride && !run && !pos.ran ? { ride: 1 } : {}) } };
}

// 회의 결정 → 실제로 할 일 (규칙 밖이면 안전한 쪽으로 고침)
//  돌려줌: { act: 'sell'|'half'|'stop'|'run'|'more'|'hold', stop?, note? }
export function normalize(dec, sig, pos, px, opt = {}) {
  const kind = kindOf(sig), allowed = CHOICES[kind];
  const d = dec && allowed.includes(dec.decision) ? dec.decision : allowed[0];
  const fix = note => ({ ...(kind === 'soft' ? { act: 'hold' } : { act: 'sell' }), note });
  // 🧷 지훈이 너무 일찍 판다는 채점이면, 약한 신호에선 팔지 않고 손절선만 올림
  if (opt.holdWeak && kind === 'soft' && weakSoft(sig) && (d === 'SELL_ALL' || d === 'SELL_HALF')) {
    const s = Math.max(pos.stop, px * (1 - SELL.weakStopPct / 100));
    const note = '최근 채점상 약한 신호에 판 뒤 더 오른 경우가 많아 팔지 않고 손절선만 올림', want = d === 'SELL_ALL' ? 'sell' : 'half'; // want: 원래 뜻 (판 결정 채점에 셈 → 막힌 채로 굳지 않게)
    return s > pos.stop && s < px * 0.999 ? { act: 'stop', stop: s, note, want } : { act: 'hold', note, want };
  }
  if (opt.sellKept && (d === 'LET_RUN' || d === 'HOLD_MORE')) return { act: 'sell', want: d === 'LET_RUN' ? 'run' : 'more', note: `최근 채점상 '더 들고 가기'가 잘 안 맞아(${RAN_FIX.goodMax}% 미만) 그냥 팖` };
  switch (d) {
    case 'SELL_ALL': return { act: 'sell' };
    case 'SELL_HALF': return { act: 'half' };
    case 'RAISE_STOP': {
      const s = Number(dec.stop_price);
      if (!(s > pos.stop && s < px * 0.999)) return { act: 'hold', note: '손절선 값이 규칙(지금 손절선보다 위, 현재가보다 아래) 밖이라 그대로 둠' };
      return { act: 'stop', stop: s };
    }
    case 'LET_RUN': {
      const want = Number(dec?.stop_price) > 0 && Number(dec.stop_price) < px * 0.999 ? Number(dec.stop_price) : 0;
      const stop = Math.max(pos.stop, pos.target * (1 - SELL.runLockPct / 100), want);
      if (stop >= px * 0.999) return fix('번 돈을 잠글 손절선이 현재가보다 높아져 그냥 팜');
      return { act: 'run', stop };
    }
    case 'HOLD_MORE': {
      if (pos.extendUntil) return fix('이미 한 번 더 봤음');
      return { act: 'more', stop: Math.max(pos.stop, px * (1 - SELL.moreStopPct / 100)) };
    }
    default: return { act: 'hold' };
  }
}
export const ACT_SELLS = new Set(['sell', 'half']);
