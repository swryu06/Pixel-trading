// 🧑‍💼🛡 v228.13 주문 방식 고르기 (코드 · AI 0원 · ⚙ execPick 기본 켬 · 끄면 예전 그대로)
//  코드 승우: 모든 매수를 어떻게 넣을지 (빗썸 호가: 호가 차이 · 1~3호가 물량 대비 주문 크기 · 급함)
//    바로 사기(mkt): 급한 매수(돌파·빠른 길·상장 등) · 호가 차이 1칸 이하이고 1호가 물량 넉넉 · 가진 코인 더 사기(사는 동안 손절이 미뤄지므로 오래 안 기다림)
//    지정가 기다리기(lim): 매수 1호가(차이 3칸↑이면 한 칸 위) 지정가 T초(20~60, 차이가 넓을수록 길게) → 남은 돈은 값이 +0.3% 넘게 안 올랐을 때만 시장가 (넘으면 산 만큼만 · 기록)
//    나눠 사기(split): 주문이 1~3호가 물량보다 크면 2~3번 (3초 간격 · 조각마다 같은 규칙 · 첫 값보다 +0.3% 넘게 오르면 멈춤)
//    유진 데스크 단계별(desk) · 증명된 매수호가 대기(maker)는 예전 길 그대로 (v173 증명 기록 그대로)
//  지훈: 모든 매도를 어떻게 넣을지
//    손절·급락·강제 정리·브레이커·악재·손해 난 시간 손절: 늘 바로 시장가 (절대 안 미룸)
//    익절·절반 익절·수익 난 정리: 매도 1호가 −1칸 지정가 T초(20) → 못 팔면 취소·시장가 · 기다리는 사이 손절선 가까이 내려오면 바로 시장가
//    추적 익절(trailstop): 본전 위일 때만 10초 · 손절선 −0.15% (본전 밑으론 안 감) 닿으면 바로 시장가
//  어떤 오류도 매매로 안 던짐 (고르지 못하면 예전 길) · 체결가 vs 의도한 값 기록 (방식별 'execStat')
import { load, save } from './store.js';
import { tickOf } from './wall.js';
import { bookTick } from './tickfix.js';
import { tickAt, stdTick } from './tickat.js'; // 🎯 v228.115
import { roundTripPct } from './risk.js';
import { bookNow } from './book.js';
import { limitPx } from './exitx.js';

export const EP = Object.freeze({
  runCap: 0.3, limTmin: 20, limTmax: 60, limTstep: 10, sellT: 20, trailT: 10, trailPad: 0.15,
  splitMax: 3, splitMinKRW: 10000, splitGapMs: 3000, splitT: 15, depthK: 1.5, mktDepthK: 3, wideTicks: 3,
  fastMs: 3000, paperStepMs: 1000, paperPrints: 2, key: 'execStat', keepRows: 200,
});
// 급한 매수 길 (돌파·빠른 길·상장·추격) → 바로 사기
export const URGENT_VIA = new Set(['fast', 'wbreak', 'upListing', 'newlist', 'listing', 'hunt', 'lead', 'instant', 'chartSig', 'codeLane']);
// 지정가로 팔아도 되는 매도 (수익일 때만) · 나머지는 늘 바로 시장가
export const TP_WHY = new Set(['target', 'partial', 'scalptime', 'meethalf', 'meetsell', 'time', 'scalpmax', 'stale']);
const SELL_KO = { stop: '손절', bestop: '본전 손절', trailstop: '추적 익절', target: '익절', partial: '절반 익절', scalptime: '20분 점검 정리', scalpmax: '60분 정리', time: '시간 손절', meetsell: '매도 회의 정리', meethalf: '매도 회의 절반', stale: '제자리 정리', warning: '유의 종목 정리', upwarning: '업비트 공지 정리', cutoff: '반납 전 정리', manual: '수동 매도', autoend: '오토 종료 정리', srvoff: '서버 끄기 정리', sos: '긴급 정리', scoutavoid: '선발대 회수', sqzh: '🗜 막대 2봉 줄어 정리', sqzhmax: '🗜 120분 정리' };
const fin = Number.isFinite;
const dec = t => Math.max(0, -Math.floor(Math.log10(t) + 1e-9));
// 호가 단위로 자름 (아래로)
export const tickFloor = p => { const t = tickOf(p); return +(Math.floor(p / t + 1e-9) * t).toFixed(dec(t)); };
export const urgentOf = (plan = {}) => !!(plan?.urg || plan?.x?.scoutBuy || URGENT_VIA.has(plan?.via));

// 빗썸 호가 목록(orderbook_units) 또는 1호가({bid, ask, askSz}) → { bid, ask, tick, spT(칸), sp(%), d1, d3(원) } · 깨졌으면 null
export function bookOf(src) {
  try {
    const us = Array.isArray(src) ? src : Array.isArray(src?.orderbook_units) ? src.orderbook_units : null;
    let bid, ask, d1 = 0, d3 = 0;
    if (us) {
      bid = +us[0]?.bid_price; ask = +us[0]?.ask_price;
      for (let i = 0; i < Math.min(3, us.length); i++) { const p = +us[i]?.ask_price, s = +us[i]?.ask_size; if (p > 0 && s > 0) { d3 += p * s; if (!i) d1 = p * s; } }
    } else if (src && typeof src === 'object') {
      bid = +src.bid; ask = +src.ask; d1 = fin(+src.depth) ? +src.depth : ask * (+src.askSz || 0); d3 = fin(+src.d3) ? +src.d3 : d1;
    }
    if (!(bid > 0) || !(ask >= bid)) return null;
    const tick = Math.max(tickOf(bid), tickAt(src?.market, bid), us && stdTick(bookTick(us)) ? bookTick(us) : 0), spT = Math.round((ask - bid) / tick); // 🎯 v228.115 표·배운 칸·호가 목록 칸 사이 중 넓은 칸
    return { bid, ask, tick, spT, sp: +((ask - bid) / ((ask + bid) / 2) * 100).toFixed(4), d1: Math.round(d1), d3: Math.round(d3) };
  } catch { return null; }
}

// 🧑‍💼 코드 승우: 매수 방식 → { sty: 'mkt'|'lim'|'split'|'desk'|'maker', T, px, inside, n, why, ask, bid } | null (모르면 예전 길)
export function pickBuy({ krw, ob, plan = {}, held = false, urgent = false, noSplit = false } = {}) {
  if (plan?.maker?.step) return { sty: 'desk', why: '데스크 단계별' };
  if (plan?.maker) return { sty: 'maker', why: '증명된 매수호가 대기' };
  const b = ob && fin(ob.spT) ? ob : bookOf(ob);
  if (!b || !(krw > 0)) return null;
  const base = { ask: b.ask, bid: b.bid };
  if (held) return { sty: 'mkt', why: '가진 코인 더 사기 (사는 동안 손절이 밀려 바로)', thin: b.d1 < krw, ...base };
  if (!noSplit && b.d3 > 0 && krw > EP.depthK * b.d3) {
    const n = Math.min(EP.splitMax, Math.max(2, Math.ceil(krw / b.d3)), Math.floor(krw / EP.splitMinKRW));
    if (n >= 2) { const s = pickBuy({ krw: krw / n, ob: b, plan, urgent, noSplit: true }); return { sty: 'split', n, why: '호가 얇음 (주문이 1~3호가보다 큼)', first: s, T: s?.T || 0, ...base }; }
  }
  if (urgent) return { sty: 'mkt', why: '돌파 급함', thin: b.d1 < krw, ...base };
  if (b.spT <= 1 && b.d1 >= EP.mktDepthK * krw) return { sty: 'mkt', why: '호가 촘촘', thin: false, ...base };
  const inside = b.spT >= EP.wideTicks, px = inside ? +(b.bid + b.tick).toFixed(dec(b.tick)) : b.bid;
  const T = Math.max(EP.limTmin, Math.min(EP.limTmax, EP.limTmin + EP.limTstep * Math.max(0, b.spT - 2)));
  return { sty: 'lim', T, px, inside, why: b.spT >= 2 ? '호가 벌어짐' : '호가 얇음', ...base };
}

// 🛡 지훈: 매도 방식 → { sty: 'mkt'|'lim', T, cut, why }
export function pickSell({ why, pos = {}, px = 0, cfg = {} } = {}) {
  const ko = SELL_KO[why] || why || '매도';
  const be = pos.entry > 0 ? pos.entry * (1 + roundTripPct({ feePct: +cfg.feePct || 0.04, slippagePct: +cfg.slippagePct || 0 }) / 100) : 0;
  const prof = be > 0 && px >= be;
  if (why === 'trailstop' && prof && px >= be * 1.001) {
    const cut = Math.max(be, (+pos.stop || 0) * (1 - EP.trailPad / 100));
    if (px > cut * 1.001) return { sty: 'lim', T: EP.trailT, cut, why: ko }; // 🔧 v228.13 검사: 이미 비상선(손절선 −0.15%)·본전 가까이면 바로 시장가
  }
  if (why === 'trailstop') return { sty: 'mkt', why: ko };
  if (TP_WHY.has(why) && (prof || ((why === 'target' || why === 'partial') && !(be > 0)))) return { sty: 'lim', T: EP.sellT, cut: 0, why: ko };
  return { sty: 'mkt', why: ko };
}

// 말 한 줄
export function buyLine(name, pk) {
  const n = name ? `${name} ` : '';
  if (pk.sty === 'mkt') return `🧑‍💼 승우: ${n}${pk.why} → 바로 사기`;
  if (pk.sty === 'lim') return `🧑‍💼 승우: ${n}${pk.why} → 매수 1호가에 지정가${pk.inside ? ' (호가 넓어 한 칸 위)' : ''} (${pk.T}초 뒤 +${EP.runCap}% 안이면 남은 돈 시장가)`;
  if (pk.sty === 'split') return `🧑‍💼 승우: ${n}${pk.why} → ${pk.n}번 나눠 사기`;
  return '';
}
export function sellLine(name, sk) {
  const n = name ? `${name} ` : '';
  return sk.sty === 'lim' ? `🛡 지훈: ${n}${sk.why} → 지정가로 팔기 (${sk.T}초 뒤 시장가)` : `🛡 지훈: ${n}${sk.why} → 바로 팔기`;
}

// ── 기록 (방식별 · 의도한 값 대비 체결 %: 매수 = 평균/의도 − 1 · 매도 = 1 − 평균/의도 · 작을수록 아낌) ─────
export function exLoad() { try { const v = load(EP.key, null); return v && typeof v === 'object' && !Array.isArray(v) ? { s: v.s && typeof v.s === 'object' ? v.s : {}, rows: Array.isArray(v.rows) ? v.rows : [] } : { s: {}, rows: [] }; } catch { return { s: {}, rows: [] }; } }
export function exNote(side, sty, ref, avg, { share = null, skip = 0, m = '' } = {}) {
  try {
    if (!sty || !(ref > 0) || !(avg > 0)) return null;
    const pct = +((side === 'buy' ? avg / ref - 1 : 1 - avg / ref) * 100).toFixed(4);
    const v = exLoad(), k = `${side}:${sty}`, s = (v.s[k] ||= { n: 0, sum: 0, fill: 0, skip: 0 });
    s.n++; s.sum = +(s.sum + pct).toFixed(4); if (fin(share)) s.fill = +(s.fill + share).toFixed(3); if (skip) s.skip++;
    v.rows = [...v.rows, { t: Date.now(), m, k, pct, ...(fin(share) ? { sh: share } : {}), ...(skip ? { skip: 1 } : {}) }].slice(-EP.keepRows);
    save(EP.key, v);
    return pct;
  } catch { return null; }
}
export function exBoardText() {
  const v = exLoad(), ks = Object.keys(v.s);
  if (!ks.length) return '🧑‍💼🛡 주문 방식: 아직 기록 없음';
  const KO = { mkt: '바로', lim: '지정가', split: '나눠' };
  return `🧑‍💼🛡 주문 방식 (의도한 값 대비 · −면 아낌): ${ks.map(k => { const [sd, st] = k.split(':'), s = v.s[k]; return `${sd === 'buy' ? '매수' : '매도'} ${KO[st] || st} ${s.n}번 평균 ${(s.sum / s.n).toFixed(3)}%${s.skip ? ` · 남은 돈 안 삼 ${s.skip}` : ''}`; }).join(' · ')}`;
}

// ── 엔진 메서드 (broker 의 pickBuy·pickSell·paperBuy·paperSell·exSay 고리) ───────────────────
const wait = ms => new Promise(r => setTimeout(r, ms));
export const methods = {
  epOn() { return this.cfg?.execPick !== false; },
  epBuy(m, krw, px, plan = {}, ob = null) {
    if (!this.epOn()) return null;
    const held = !!(plan?.posId && (this.st?.positions || []).some(p => p.id === plan.posId && p.market === m));
    return pickBuy({ krw, ob, plan, held, urgent: urgentOf(plan) });
  },
  epSell(pos, why, px) { return this.epOn() ? pickSell({ why, pos, px, cfg: this.cfg }) : null; },
  epSay(who, text) { try { if (text) this.ui?.say?.(who, text); } catch { /* 말만 */ } },
  epNow(m) { const b = bookNow(m); return { b, px: +this.pxFresh?.(m, 5e3) || 0 }; },
  // 🧪 모의 지정가 매수: 실시간 시세·호가가 신선할 때만 (아니면 null → 예전 바로 체결)
  //  지정가 값보다 낮은 체결이 2번 보이면 그 값에 사짐 · 의도한 값 +0.3% 넘게 오르면 안 삼 · T초 지나면 그때 매도호가에 (+ 미끄러짐)
  async epPaperBuy(m, krw, pk) {
    if (!this.epOn() || (pk?.sty !== 'lim' && pk?.sty !== 'split')) return null;
    const { b, px } = this.epNow(m);
    if (!b || !(px > 0)) return null;
    const sl = (+this.cfg.slippagePct || 0) / 100, cap = pk.ask * (1 + EP.runCap / 100), sleep = this._epSleep || wait;
    const one = async (q, T) => {
      if (q.sty !== 'lim') { const n = this.epNow(m); const a = n.b?.ask || n.px; if (!(a > 0)) return { miss: '시세 모름' }; if (a > cap) return { miss: `값이 +${((a / pk.ask - 1) * 100).toFixed(2)}% 올라 안 삼`, run: 1 }; return { px: a * (1 + sl), lq: 0 }; }
      let hit = 0;
      for (let t = 0; t < T * 1e3; t += EP.paperStepMs) {
        await sleep(EP.paperStepMs);
        const p = +this.pxFresh?.(m, 5e3) || 0;
        if (p > 0 && p < q.px) { if (++hit >= EP.paperPrints) return { px: q.px, lq: 1 }; }
        if (p > cap) return { miss: `기다리는 사이 +${((p / pk.ask - 1) * 100).toFixed(2)}% 올라 남은 돈 안 삼`, run: 1 };
      }
      const n = this.epNow(m), a = n.b?.ask || n.px;
      if (!(a > 0)) return { miss: '시세 모름' };
      if (a > cap) return { miss: `기다리는 사이 +${((a / pk.ask - 1) * 100).toFixed(2)}% 올라 남은 돈 안 삼`, run: 1 };
      return { px: a * (1 + sl), lq: 0 };
    };
    if (pk.sty === 'lim') { const g = await one(pk, pk.T); return g; }
    // 나눠 사기: 조각마다 같은 규칙 (모의는 조각 크기만큼 평균)
    const n = pk.n || 2, parts = [];
    for (let i = 0; i < n; i++) {
      if (i) await sleep(EP.splitGapMs);
      const cur = this.epNow(m).b;
      const q = i === 0 ? (pk.first || { sty: 'mkt' }) : pickBuy({ krw: krw / n, ob: cur || { bid: pk.bid, ask: pk.ask }, noSplit: true }) || { sty: 'mkt' };
      const g = await one(q.sty === 'lim' ? { ...q, px: q.px } : q, Math.min(q.T || EP.splitT, EP.splitT));
      if (g.miss) { if (!parts.length) return g; break; }
      parts.push(g);
    }
    const k = parts.length / n, avg = parts.length / parts.reduce((s, g) => s + 1 / g.px, 0); // 🐞 v228.16 조각마다 같은 돈 → 평균 단가 = 돈 합 ÷ 코인 합 (조화 평균 · 실전 _splitBuy 와 같음)
    return { px: avg, part: k, lq: parts.filter(g => g.lq).length / n, ...(k < 1 ? { run: 1 } : {}) };
  },
  // 🧪 모의 지정가 매도: 실시간 시세·호가가 신선할 때만 (아니면 null → 예전 바로 체결)
  //  지정가(매도 1호가 −1칸) 이상 체결이 2번 보이면 그 값 · 손절선 가까이(또는 cut) 내려오면 바로 그 값에 · T초 지나면 그 값에 (− 미끄러짐)
  async epPaperSell(pos, sk) {
    if (!this.epOn() || sk?.sty !== 'lim') return null;
    const m = pos.market, { b, px } = this.epNow(m);
    if (!b || !(px > 0)) return null;
    const L = limitPx(b.ask, b.bid), sl = (+this.cfg.slippagePct || 0) / 100, sleep = this._epSleep || wait;
    const cutAt = sk.cut > 0 ? sk.cut : (+pos.stop || 0) * 1.002;
    let hit = 0;
    for (let t = 0; t < sk.T * 1e3; t += EP.paperStepMs) {
      await sleep(EP.paperStepMs);
      const p = +this.pxFresh?.(m, 5e3) || 0;
      if (!(p > 0)) return { px: (this.prices?.[m] || L) * (1 - sl), cut: 'nopx' };
      if (cutAt > 0 && p <= cutAt) return { px: p * (1 - sl), cut: 'stop' };
      if (p >= L && ++hit >= EP.paperPrints) return { px: L, lq: 1 };
    }
    const p = +this.pxFresh?.(m, 5e3) || this.prices?.[m] || b.bid;
    return { px: p * (1 - sl), cut: 'time' };
  },
  epLines() { try { return [exBoardText()]; } catch { return []; } },
};
