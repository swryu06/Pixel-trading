// 🎯 v212 전담 데스크(유진) 기술 2: 공통 마무리(finish) + 체결·호가 기술 5가지 (코드 · AI 0원 · 사기만(롱) · 순수 함수)
//  체결(trades)·호가(book) 배열을 받아 now 까지만 봄 (미래 체결·호가 안 씀) → 1년 시험(봉)으로는 못 잼 → 🌒 그림자 전용
//  🧮 CVD 상승 다이버전스 · 🧽 매도 흡수 · 🐋 고래 매수 따라가기 (체결) · 🌊 OFI 연속 매수 압력 (Cont·Kukanov·Stoikov 2014) · ⚖ 호가 5단 쏠림 전환 (호가)
//  체결 한 건: { at(ms), price, vol, ab:'BID'(시장가 매수)|'ASK' } 또는 flow.js 기록 [at, 원, 매수1/0, 가격]
//  호가 한 장: { at, units:[{ ask_price, bid_price, ask_size, bid_size } 또는 { ap, bp, as, bs }] } (앞 5단만 씀)
const fin = Number.isFinite;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3), r4 = x => +(+x).toFixed(4);

// 공통 규칙: 손절은 구조 (산 값보다 아래여야 함 · 손절 ≥ 산 값이면 null · 0.5% 보다 가까우면 0.5% 로 벌림(= 앱 단타 SCALP.stopMin) · 1.2% 보다 멀면 안 삼) · 목표 1R 미만이면 1.5R · 3% 위로는 안 잡음
//  비용: 수수료 0.04%/한쪽 + 미끄러짐 0.05%/한쪽 → 왕복 0.18% (기본 · 1년 시험엔 코인별 costOf 를 넘길 수 있음) · 손절 청산엔 미끄러짐 0.05% 더 · 보유 최대 30분
export const DK = Object.freeze({ stopMax: 1.2, stopMin: 0.5, tgtMinR: 1, tgtR: 1.5, tgtMax: 3, fee: 0.04, slip: 0.05, stopSlip: 0.05, holdMin: 30 });
export const DK_COST = r3(2 * (DK.fee + DK.slip));

// 기술 결과 하나 만들기 (안 되면 null)
export function finish(def, entry, stop, target, strength, why, extra = null) {
  if (!def || !(entry > 0) || !fin(stop) || !(stop < entry)) return null; // 구조가 틀린 신호(손절 ≥ 산 값)는 숨기지 않고 버림
  const floor = entry * (1 - DK.stopMin / 100);
  if (stop > floor) stop = floor;
  if (!(stop > 0 && stop < entry)) return null;
  const stopPct = (entry - stop) / entry * 100;
  if (stopPct > DK.stopMax + 1e-9) return null;
  const R = entry - stop;
  let tg = fin(target) && target >= entry + DK.tgtMinR * R ? target : entry + DK.tgtR * R;
  tg = Math.min(tg, entry * (1 + DK.tgtMax / 100));
  return {
    id: def.id, emoji: def.emoji, ko: def.ko, family: def.family, tf: def.tf, entry, stop, target: tg,
    stopPct: r3(stopPct), targetPct: r3((tg / entry - 1) * 100), rr: r2((tg - entry) / R), strength: r2(clamp(strength, 0, 1)), why,
    ...(extra || {}),
  };
}

// ── 체결·호가 정리 ─────────────────────────────────────────────────────────
// → [{ at, px, krw, buy }] (at ≤ now · 시간 순)
export function normTrades(trades, now = Infinity) {
  const out = [];
  for (const t of trades || []) {
    let at, px, krw, buy;
    if (Array.isArray(t)) { at = +t[0]; krw = +t[1]; buy = !!t[2]; px = +t[3]; }
    else if (t && typeof t === 'object') {
      at = +(t.at ?? t.ts ?? t.timestamp); px = +(t.price ?? t.px ?? t.trade_price); const vol = +(t.vol ?? t.volume ?? t.trade_volume);
      krw = fin(+t.krw) ? +t.krw : px * vol; const ab = t.ab ?? t.ask_bid ?? t.side; buy = ab === 'BID' || ab === 'buy' || ab === 1 || ab === true;
    } else continue;
    if (fin(at) && at <= now && px > 0 && krw > 0) out.push({ at, px, krw, buy });
  }
  out.sort((a, b) => a.at - b.at);
  return out;
}
// → [{ at, bid, ask, bq, aq(1호가 수량), b5, a5(앞 5단 원) }] (at ≤ now · 시간 순)
export function normBook(snaps, now = Infinity) {
  const out = [];
  for (const s of snaps || []) {
    const at = +(s?.at ?? s?.ts), us = Array.isArray(s?.units) ? s.units : null;
    if (!fin(at) || at > now || !us || !us.length) continue;
    const u0 = us[0], bid = +(u0.bid_price ?? u0.bp), ask = +(u0.ask_price ?? u0.ap), bq = +(u0.bid_size ?? u0.bs), aq = +(u0.ask_size ?? u0.as);
    if (!(bid > 0 && ask > 0 && ask >= bid) || !fin(bq) || !fin(aq)) continue;
    let b5 = 0, a5 = 0;
    for (let k = 0; k < Math.min(5, us.length); k++) { const u = us[k]; const bp = +(u.bid_price ?? u.bp), bs = +(u.bid_size ?? u.bs), ap = +(u.ask_price ?? u.ap), as = +(u.ask_size ?? u.as); if (bp > 0 && bs > 0) b5 += bp * bs; if (ap > 0 && as > 0) a5 += ap * as; }
    out.push({ at, bid, ask, bq: Math.max(0, bq), aq: Math.max(0, aq), b5, a5 });
  }
  out.sort((a, b) => a.at - b.at);
  return out;
}
const lastAt = xs => (xs?.length ? Math.max(...xs.map(x => +(Array.isArray(x) ? x[0] : (x?.at ?? x?.ts ?? x?.timestamp))).filter(fin)) : NaN);

export const DT2 = Object.freeze({
  cv: { winMin: 10, minSpanMin: 5, recentMin: 3, lowGap: 0.05, bounce: 0.1, minN: 30, stopBuf: 0.1 }, // 🧮 CVD
  ab: { winMs: 60e3, baseMs: 5 * 60e3, sellX: 3, share: 0.65, minKRW: 5e6, hold: 0.05, stopBuf: 0.15 }, // 🧽 흡수
  wp: { lookMs: 120e3, medMs: 10 * 60e3, x: 10, minKRW: 2e7, afterMs: 15e3, share: 0.6, dip: 0.15, stopBuf: 0.2 }, // 🐋 고래
  of: { winMs: 10e3, wins: 3, minSnaps: 6, norm: 0.5, spMax: 0.3, lowMs: 60e3, stopBuf: 0.1 }, // 🌊 OFI
  bi: { lastMs: 20e3, earlyMs: 60e3, early: 0, now: 0.3, avg: 0.35, minLast: 3, minEarly: 3, spMax: 0.3, stopBuf: 0.15 }, // ⚖ 호가 쏠림
});

// 🧮 CVD 상승 다이버전스: 최근 10분 체결 · 앞 7분 최저가보다 최근 3분 최저가가 0.05%↑ 낮은데 그 순간 누적 체결 차(CVD)는 더 높음 → 바닥에서 0.1%↑ 튐 · 최근 60초 매수 우위
//  flow.js 링은 3000건만 남아 거래 많은 코인은 10분을 못 덮음 → 덮은 만큼(5분↑)을 창으로 쓰고 '최근' 은 그 창의 30%
export function detCV(def, T, now) {
  const P = DT2.cv, first = T.length ? T[0].at : NaN, span = Math.min(P.winMin * 60e3, now - first + 60e3);
  if (!(span >= P.minSpanMin * 60e3)) return null;
  const w0 = now - span, rc = now - span * P.recentMin / P.winMin;
  const xs = T.filter(x => x.at > w0);
  if (xs.length < P.minN) return null;
  let cvd = 0, eLo = Infinity, eC = 0, rLo = Infinity, rC = 0, rAt = 0, d60 = 0;
  for (const x of xs) {
    cvd += x.buy ? x.krw : -x.krw;
    if (x.at <= rc) { if (x.px < eLo) { eLo = x.px; eC = cvd; } }
    else if (x.px < rLo) { rLo = x.px; rC = cvd; rAt = x.at; }
    if (x.at > now - 60e3) d60 += x.buy ? x.krw : -x.krw;
  }
  const last = xs.at(-1).px;
  if (!(fin(eLo) && fin(rLo)) || !(rLo < eLo * (1 - P.lowGap / 100)) || !(rC > eC) || !(last >= rLo * (1 + P.bounce / 100)) || !(d60 > 0)) return null;
  let neck = -Infinity; for (const x of xs) if (x.at <= rAt && x.at > w0) neck = Math.max(neck, x.px);
  const tot = xs.reduce((s, x) => s + x.krw, 0), gap = (rC - eC) / tot;
  return finish(def, last, rLo * (1 - P.stopBuf / 100), neck, 0.45 + clamp(gap, 0, 0.3) + (d60 > 0.1 * tot ? 0.1 : 0),
    `가격 저점 ${r2((rLo / eLo - 1) * 100)}% 낮게 · CVD 는 ${Math.round((rC - eC) / 1e4) / 100}백만 원 높게 · 바닥에서 +${r2((last / rLo - 1) * 100)}%`);
}
// 🧽 매도 흡수: 최근 60초 시장가 매도가 평소(앞 5분 1분 평균)의 3배↑ · 매도 비중 65%↑ · 5백만 원↑ 인데 값이 0.05%↓ 밖에 안 빠짐 · 앞 5분 저점 지킴
export function detAB(def, T, now) {
  const P = DT2.ab, w = T.filter(x => x.at > now - P.winMs), b = T.filter(x => x.at <= now - P.winMs && x.at > now - P.winMs - P.baseMs);
  if (w.length < 5 || b.length < 5 || b[0].at > now - P.winMs - P.baseMs + 60e3) return null;
  const sell = w.reduce((s, x) => s + (x.buy ? 0 : x.krw), 0), tot = w.reduce((s, x) => s + x.krw, 0), base = b.reduce((s, x) => s + (x.buy ? 0 : x.krw), 0) / (P.baseMs / 60e3);
  const first = w[0].px, last = w.at(-1).px; let lo = Infinity, bLo = Infinity, bHi = -Infinity;
  for (const x of w) lo = Math.min(lo, x.px); for (const x of b) { bLo = Math.min(bLo, x.px); bHi = Math.max(bHi, x.px); }
  const sx = base > 0 ? sell / base : Infinity;
  if (!(sell >= P.minKRW && sx >= P.sellX && sell / tot >= P.share && last >= first * (1 - P.hold / 100) && lo >= bLo * (1 - P.hold / 100))) return null;
  return finish(def, last, Math.min(lo, bLo) * (1 - P.stopBuf / 100), bHi, 0.45 + clamp((sx - 3) * 0.03, 0, 0.2) + (last >= first ? 0.1 : 0),
    `60초 시장가 매도 ${Math.round(sell / 1e6)}백만 원(평소 ${fin(sx) ? r2(sx) : '∞'}배 · 비중 ${Math.round(sell / tot * 100)}%) 인데 값 ${r2((last / first - 1) * 100)}% · 저점 지킴`);
}
// 🐋 고래 매수 따라가기: 최근 2분 안 시장가 매수 한 건이 10분 중간값의 10배↑ · 2천만 원↑ → 15초↑ 지나도 그 값 위 · 뒤 체결 매수 60%↑ · 0.15%↓ 안 빠짐
export function detWP(def, T, now) {
  const P = DT2.wp, med = T.filter(x => x.at > now - P.medMs).map(x => x.krw).sort((a, b) => a - b);
  if (med.length < 20) return null;
  const m = med[Math.floor(med.length / 2)];
  let wi = -1; for (let k = T.length - 1; k >= 0 && T[k].at > now - P.lookMs; k--) if (T[k].buy && T[k].krw >= Math.max(P.x * m, P.minKRW) && now - T[k].at >= P.afterMs) { wi = k; break; }
  if (wi < 0) return null;
  const W = T[wi], after = T.slice(wi + 1);
  if (after.length < 3) return null;
  const buy = after.reduce((s, x) => s + (x.buy ? x.krw : 0), 0), tot = after.reduce((s, x) => s + x.krw, 0), lo = Math.min(...after.map(x => x.px)), last = after.at(-1).px;
  if (!(buy / tot >= P.share && last >= W.px && lo >= W.px * (1 - P.dip / 100))) return null;
  return finish(def, last, Math.min(lo, W.px) * (1 - P.stopBuf / 100), null, 0.45 + clamp(W.krw / m / 100, 0, 0.2) + (buy / tot >= 0.75 ? 0.1 : 0),
    `${Math.round((now - W.at) / 1e3)}초 전 시장가 매수 ${Math.round(W.krw / 1e6)}백만 원(중간값 ${Math.round(W.krw / m)}배) · 뒤 매수 ${Math.round(buy / tot * 100)}% · 그 값 위`);
}
// 🌊 OFI 연속 매수 압력 (Cont·Kukanov·Stoikov 2014 · 1호가 주문 흐름 불균형): 최근 30초를 10초 셋으로 → 셋 다 OFI > 0 · 합 / 평균 1호가 수량 ≥ 0.5 · 가운데값 안 내림 · 스프레드 0.3%↓
export function ofiOf(B) {
  const e = new Float64Array(B.length);
  for (let k = 1; k < B.length; k++) {
    const p = B[k - 1], q = B[k];
    e[k] = (q.bid >= p.bid ? q.bq : 0) - (q.bid <= p.bid ? p.bq : 0) - (q.ask <= p.ask ? q.aq : 0) + (q.ask >= p.ask ? p.aq : 0);
  }
  return e;
}
export function detOF(def, B, now) {
  const P = DT2.of, t0 = now - P.wins * P.winMs, k0 = B.findIndex(x => x.at > t0);
  if (k0 < 1 || B.length - k0 < P.minSnaps || t0 - B[k0 - 1].at > P.winMs) return null; // 기준 호가가 창 시작보다 너무 낡으면 안 씀
  const e = ofiOf(B), sums = new Float64Array(P.wins); let dep = 0, dn = 0;
  for (let k = k0; k < B.length; k++) { const w = Math.min(P.wins - 1, Math.floor((B[k].at - t0 - 1) / P.winMs)); sums[w] += e[k]; dep += (B[k].bq + B[k].aq) / 2; dn++; }
  const tot = sums.reduce((s, x) => s + x, 0), nrm = dep > 0 ? tot / (dep / dn) : 0, L = B.at(-1), F = B[k0 - 1], mid = (L.bid + L.ask) / 2, sp = (L.ask - L.bid) / mid * 100;
  if (![...sums].every(x => x > 0) || !(nrm >= P.norm) || !(mid >= (F.bid + F.ask) / 2) || !(sp <= P.spMax)) return null;
  let lo = Infinity; for (const x of B) if (x.at > now - P.lowMs) lo = Math.min(lo, x.bid);
  return finish(def, L.ask, lo * (1 - P.stopBuf / 100), null, 0.45 + clamp((nrm - 0.5) * 0.1, 0, 0.25) + (sp <= 0.1 ? 0.1 : 0),
    `10초 ${P.wins}칸 OFI 모두 + (합 = 평균 1호가 수량의 ${r2(nrm)}배) · 스프레드 ${r3(sp)}%`);
}
// ⚖ 호가 5단 쏠림 전환: 앞 5단 (매수 − 매도)/(합) · 60~20초 전 평균 ≤ 0 → 최근 20초 호가 3장↑ 모두 ≥ +0.3 · 평균 ≥ +0.35 · 가운데값 안 내림 · 스프레드 0.3%↓
export function detBI(def, B, now) {
  const P = DT2.bi, im = x => (x.b5 + x.a5 > 0 ? (x.b5 - x.a5) / (x.b5 + x.a5) : 0);
  const last = B.filter(x => x.at > now - P.lastMs), early = B.filter(x => x.at <= now - P.lastMs && x.at > now - P.earlyMs);
  if (last.length < P.minLast || early.length < P.minEarly) return null;
  const eAvg = early.reduce((s, x) => s + im(x), 0) / early.length, lAvg = last.reduce((s, x) => s + im(x), 0) / last.length, lMin = Math.min(...last.map(im));
  const L = last.at(-1), mid = (L.bid + L.ask) / 2, sp = (L.ask - L.bid) / mid * 100, eMid = early.reduce((s, x) => s + (x.bid + x.ask) / 2, 0) / early.length;
  if (!(eAvg <= P.early && lMin >= P.now && lAvg >= P.avg && mid >= eMid * (1 - 0.0005) && sp <= P.spMax)) return null;
  let lo = Infinity; for (const x of B) if (x.at > now - P.earlyMs) lo = Math.min(lo, x.bid);
  return finish(def, L.ask, lo * (1 - P.stopBuf / 100), null, 0.45 + clamp((lAvg - eAvg) * 0.2, 0, 0.25) + (lAvg >= 0.5 ? 0.1 : 0),
    `앞 5단 쏠림 ${r2(eAvg)} → ${r2(lAvg)} (최근 ${last.length}장 모두 +${r2(P.now)}↑) · 스프레드 ${r3(sp)}%`);
}

// 체결·호가 기술 (registry 는 desktech.js DT)
export const FLOW_TECH = Object.freeze([
  { id: 'cv', emoji: '🧮', ko: 'CVD 상승 다이버전스', family: 'B', tf: 'flow', needs: ['trades'], rule: '최근 3분 저점이 앞 7분 저점보다 낮은데 CVD 는 높음 → 바닥서 0.1%↑ 튐 · 60초 매수 우위', src: '주문 흐름 다이버전스 (누적 체결 차)', fn: detCV, bt: false, shadow: true },
  { id: 'ab', emoji: '🧽', ko: '매도 흡수', family: 'B', tf: 'flow', needs: ['trades'], rule: '60초 시장가 매도 평소 3배↑·비중 65%↑ 인데 값 −0.05% 안쪽 · 앞 5분 저점 지킴', src: '흡수 (호가 받쳐 줌)', fn: detAB, bt: false, shadow: true },
  { id: 'wp', emoji: '🐋', ko: '고래 매수 따라가기', family: 'B', tf: 'flow', needs: ['trades'], rule: '2분 안 시장가 매수 1건이 중간값 10배↑·2천만 원↑ → 15초↑ 그 값 위·뒤 매수 60%↑', src: '큰 체결 뒤따름', fn: detWP, bt: false, shadow: true },
  { id: 'of', emoji: '🌊', ko: 'OFI 연속 매수 압력', family: 'C', tf: 'book', needs: ['book'], rule: '1호가 주문 흐름 불균형 10초×3칸 모두 + · 합 ≥ 평균 1호가 수량 0.5배 · 스프레드 0.3%↓', src: 'Cont·Kukanov·Stoikov (2014) OFI', fn: detOF, bt: false, shadow: true },
  { id: 'bi', emoji: '⚖', ko: '호가 5단 쏠림 전환', family: 'C', tf: 'book', needs: ['book'], rule: '앞 5단 (매수−매도)/합 이 60~20초 전 ≤0 → 최근 20초 모두 +0.3↑ · 평균 +0.35↑', src: '호가 불균형 (Cao·Hansch·Wang 2009 · Cartea 등)', fn: detBI, bt: false, shadow: true },
]);
// 체결·호가 기술 하나 (ctx: { trades, book, now }) · now 없으면 받은 것 중 가장 늦은 시각
export function detectFlow(def, ctx = {}) {
  const ts = [lastAt(ctx.trades), lastAt(ctx.book)].filter(fin), now = fin(+ctx.now) ? +ctx.now : ts.length ? Math.max(...ts) : NaN;
  if (!fin(now)) return null;
  if (def.tf === 'flow') { const T = normTrades(ctx.trades, now); return T.length ? def.fn(def, T, now) : null; }
  const B = normBook(ctx.book, now); return B.length ? def.fn(def, B, now) : null;
}
