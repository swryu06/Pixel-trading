// 🔁 v203 익절 뒤 재진입 + 코드 매수 길 (코드 · AI 0원 · 빗썸 공개 봉·호가만)
//  익절(목표가 · 추적 익절 · 절반 익절 뒤 나머지 · 올린 손절선에서 + 로 판 것)로 끝난 코인을 60분 동안 지켜봄
//   → 추세가 이어지면 (지금 값 ≥ 판 값 − 0.3 × 5분 ATR · 5분 EMA9 오름 + 종가가 EMA 위 · 마지막 5분 거래대금 ≥ 평소 0.7배 · 🧨 진짜 하락 아님 · 📐 자리 기대 수익이 − 아님)
//   → 회의 없이 코드가 확인 + 평소 매수 관문(block · 🧭 쉬는 중 · 현금 · 하루 손실 · 손실 한도) → 크기 ×0.5 로 다시 삼
//   · 같은 코인 하루 2번까지 · 매수 종류 'reentry' (🧭 매수 종류별 성적이 나쁘면 따로 쉼: journal.entryOff)
//  ⚙ reentry: 끄면 안 함 · 직접 주문 모드는 안 함
//  codeBuy: 🔁 재진입 · 🆕 신규 상장이 같이 쓰는 작은 매수 길 → 🔀 v204 합침: codebuy.js 한 길 (📢 상장 공지 · 📦 박스 매매와 같이 · 막힘은 두 판 것을 전부)
import { normCandles, bookImbalance } from './ta.js';
import { roundTripPct } from './risk.js';
import { isScalp } from './sim.js';
import * as J from './journal.js';
import { colsOf, prep, liveSetup, suState, rdBlocked, rdNow, capOf, stopCapOf, suOn, suWorth, evFloor } from './setups.js';
import { THIN, thinFloor, depthOf } from './thincoin.js';
import { LST, lstWatching } from './listing.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2);
export const RE = Object.freeze({ winMin: 60, atrK: 0.3, upK: 1, volK: 0.7, maxDay: 2, size: 0.5, everySec: 30, coinSec: 120, spMax: 0.3, why: ['target', 'trailstop', 'partial'], codeDay: 4, codeOpen: 2, depthK: 5 });
// 🔧 v203 검사: 코드 매수 길(🔁·🆕) 전체 하루 횟수 · 동시 보유 상한 (⚡ 빠른 돌파처럼)
export const CODE_VIA = Object.freeze(['reentry', 'newlist']);
try { Object.assign(J.ENTRY_LABEL, { reentry: '🔁 익절 뒤 재진입', newlist: '🆕 신규 상장' }); } catch { /* 이름표 */ }
export const reOn = cfg => cfg?.reentry !== false && isScalp(cfg) && cfg?.mode !== 'hand';
const kday = now => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

// 익절로 끝났나 (재진입 감시 걸기)
export function reArmable(pos, trade) {
  if (!pos?.scalp || pos.big4 || trade?.gone || !(trade?.pct > 0)) return false;
  const w = trade.restWhy || trade.why;
  return RE.why.includes(w) || !!pos.partialDone || (w === 'stop' && (pos.checked || pos.stop > pos.entry));
}
// 추세가 이어지나: bars = 5분봉 (닫힌 봉만 봄) · price = 지금 값 · exitPx = 판 값
export function reCond(bars, { price, exitPx, now = Date.now() } = {}) {
  const S = colsOf(bars, 5, now);
  if (S.n < 30) return { ok: false, why: '5분봉 모자람' };
  const I = prep(S), i = S.n - 1, A = I.atr[i], e = I.e9;
  if (!(A > 0) || !(price > 0) || !(exitPx > 0)) return { ok: false, why: '값 없음' };
  const floor = exitPx - RE.atrK * A, atrPct = A / S.c[i] * 100;
  if (price < floor) return { ok: false, why: `판 값 − 0.3 ATR (${Math.round(floor).toLocaleString()}원) 아래`, atrPct };
  const ceil = exitPx + RE.upK * A; // 🔧 v203 검사: 익절 뒤 이미 많이 오른 꼭대기는 안 삼
  if (price > ceil) return { ok: false, why: `판 값 + ${RE.upK} ATR (${Math.round(ceil).toLocaleString()}원) 위 · 추격`, atrPct };
  if (!(e[i] > e[i - 1] && S.c[i] > e[i])) return { ok: false, why: '5분 EMA 오름 아님', atrPct };
  if (!(S.v[i] >= RE.volK * I.va[i])) return { ok: false, why: `거래대금 평소 ${RE.volK}배 미만`, atrPct };
  return { ok: true, why: '추세 이어짐', atrPct: r2(atrPct) };
}
// 오늘 이 코인 재진입 수
export const reCount = (st, m, now = Date.now()) => (st?.reDay?.d === kday(now) ? st.reDay.n?.[m] || 0 : 0);
export function reBump(st, m, now = Date.now()) { const d = kday(now); if (st.reDay?.d !== d) st.reDay = { d, n: {} }; st.reDay.n[m] = (st.reDay.n[m] || 0) + 1; }
export function reUnbump(st, m, now = Date.now()) { const d = st?.reDay; if (d?.d === kday(now) && d.n?.[m] > 0) d.n[m] -= 1; } // 🔧 v209
// 크기: 평소 계획 × k (찔끔 바닥 안 씀) · 빗썸 최소 5,000원 · 🔀 v204 합침: codebuy.js 하나만 씀
export { codeSize } from './codebuy.js';
// 회의 매수 크기 배수 (propose 에서): 🪙 거래대금 하위 코인 ×0.5 · 🆕 신규 상장 ×0.5
//  🔧 v203 검사: 꼬리표가 없는 pick(대기 작전이 채워질 때 coinPick 으로 새로 만든 것)도 거래대금·감시 목록으로 다시 확인
export function v203Mult(pick, cfg = null, watch = null) {
  const v = +pick?.ticker?.value24hKRW, m = pick?.market;
  if (pick?.thin || (cfg && Number.isFinite(v) && v > 0 && v < thinFloor(cfg))) return { m: THIN.size, why: `🪙 거래대금 하위 코인 ×${THIN.size}` };
  if (pick?.listing || (m && (watch || []).includes(m))) return { m: LST.size, why: `🆕 신규 상장 ×${LST.size}` };
  return null;
}

export const methods = {
  v203Mult(pick) { try { let w = []; try { w = this.cfg?.newListing !== false ? lstWatching() : []; } catch { w = []; } return v203Mult(pick, this.cfg, w); } catch { return null; } },
  // 매도 마무리에서: 익절로 끝난 거래 → 60분 재진입 감시
  reArm(pos, trade, now = Date.now()) {
    if (!reOn(this.cfg) || !reArmable(pos, trade)) return false;
    const L = (this.st.reArm || []).filter(x => now - x.at < RE.winMin * 60e3 && x.m !== pos.market);
    L.push({ m: pos.market, name: pos.name, px: trade.exit || pos.entry, at: now, pct: trade.pct, why: trade.restWhy || trade.why });
    this.st.reArm = L.slice(-6); this.save?.();
    return true;
  },
  // 🔀 v204 합침: codeNo · codeBuy 는 codebuy.js 한 길 (🔁·🆕 막힘 전부 + 📢📦 막힘 전부)
  // 30초마다 감시 코인 하나 (코인마다 2분에 한 번): 5분봉 1번 + 호가 1번
  async reTick(now = Date.now()) {
    if (!reOn(this.cfg) || this.reRun || now - (this.reAt || 0) < RE.everySec * 1e3) return null;
    const L = (this.st.reArm || []).filter(x => now - x.at < RE.winMin * 60e3);
    if (L.length !== (this.st.reArm || []).length) { this.st.reArm = L; this.save?.(); }
    const chk = (this.reChk ||= {});
    const x = L.find(r => !(now - (chk[r.m] || 0) < RE.coinSec * 1e3) && reCount(this.st, r.m, now) < RE.maxDay && !this.st.positions.some(p => p.market === r.m));
    if (!x) return null;
    this.reAt = now; this.reRun = true; chk[x.m] = now;
    try {
      if (this.codeNo(x.m, now, 'reentry')) return null;
      if (this.cfg.chartScalp !== 'off' && rdBlocked(x.m, now)) return null;
      const bars = normCandles(await this.api.candles(x.m, 5, 200));
      if (suOn(this.cfg) && rdNow(bars, x.m, now) > now) return null; // 🧨
      const ob = await this.api.orderbook([x.m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0], sp = bookImbalance(ob?.[0])?.spreadPct;
      const px = +u?.ask_price > 0 ? +u.ask_price : +bars.at(-1)?.close;
      if (!(fin(sp) && sp <= RE.spMax)) return null;
      const c = reCond(bars, { price: px, exitPx: x.px, now });
      if (!c.ok) return null;
      const rt = roundTripPct(this.cfg);
      let su = null; try { su = suOn(this.cfg) ? liveSetup(bars, { at: now, rt, st: suState(), market: x.m, cap: stopCapOf(this.cfg), buyCap: capOf(this.cfg) }) : null; } catch { su = null; }
      if (!su || su.rd || !suWorth(su, evFloor())) return null; // 📐 🔧 v203 검사: 믿을 만한 자리 + 기대 수익 ≥ 문턱일 때만 (자리 없음·성적 없음이면 안 삼)
      const p = { stopPct: su.stopPct, targetPct: su.targetPct };
      const r = await this.codeBuy({ m: x.m, name: x.name, px, last: +bars.at(-1)?.close, depth: depthOf(ob?.[0]), stopPct: r2(p.stopPct), targetPct: r2(p.targetPct), size: this.laneK?.('reentry', RE.size) ?? RE.size, via: 'reentry', tag: 'reentry', spread: sp, su: su.id,
        thesis: `🔁 익절 뒤 재진입: ${Math.round((now - x.at) / 60e3)}분 전 +${x.pct}% 로 팜 · 판 값 ${Math.round(x.px).toLocaleString()}원 근처 유지 · 5분 EMA 오름 · 거래대금 괜찮음` }, now, () => { reBump(this.st, x.m, now); return () => reUnbump(this.st, x.m, now); }); // 🔧 v209 안 사졌으면(nofill) 코인별 횟수 되돌림
      return r?.pos ? r : null; // 🔀 v204 codeBuy 는 { pos } | { no }
    } catch (e) { this.log?.(`🔁 재진입 확인 실패: ${e.message}`); return null; } finally { this.reRun = false; }
  },
  // tick 에서 (⚡ 스캘핑): 1분봉 차트 · 재진입 · 신규 상장 (회의 중·결재 대기 중엔 매수 확인 안 함)
  async v203Tick(now = Date.now()) {
    try { this.tfTick?.(now)?.catch?.(() => {}); } catch { /* 1분봉 차트 */ }
    if (this.busy || this.st.pending || this.buyN > 0 || this.fastIn || this.codeIn || this.clIn || this.csIn) return null;
    const r = await this.reTick(now).catch(() => null);
    if (r) return r;
    return await this.lstTick?.(now)?.catch?.(() => null) ?? null;
  },
};
