// 🔁 v203 익절 뒤 재진입 + 코드 매수 길 (코드 · AI 0원 · 빗썸 공개 봉·호가만)
//  익절(목표가 · 추적 익절 · 절반 익절 뒤 나머지 · 올린 손절선에서 + 로 판 것)로 끝난 코인을 60분 동안 지켜봄
//   → 추세가 이어지면 (지금 값 ≥ 판 값 − 0.3 × 5분 ATR · 5분 EMA9 오름 + 종가가 EMA 위 · 마지막 5분 거래대금 ≥ 평소 0.7배 · 🧨 진짜 하락 아님 · 📐 자리 기대 수익이 − 아님)
//   → 회의 없이 코드가 확인 + 평소 매수 관문(block · 🧭 쉬는 중 · 현금 · 하루 손실 · 손실 한도) → 크기 ×0.5 로 다시 삼
//   · 같은 코인 하루 2번까지 · 매수 종류 'reentry' (🧭 매수 종류별 성적이 나쁘면 따로 쉼: journal.entryOff)
//  ⚙ reentry: 끄면 안 함 · 직접 주문 모드는 안 함
//  codeBuy: 🔁 재진입 · 🆕 신규 상장이 같이 쓰는 작은 매수 길 (⚡ 빠른 돌파와 같은 순서: 잠금 · 관문 · sizePlan · 브레이커 · broker)
import { normCandles, bookImbalance } from './ta.js';
import { sizePlan, roundTripPct } from './risk.js';
import { isScalp } from './sim.js';
import { beTuneFor, bePlusPos } from './entry.js';
import { uid, styleFields } from './engine-rules.js';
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
// 크기: 평소 계획 × k (찔끔 바닥 안 씀) · 빗썸 최소 5,000원
export function codeSize(sz, k) {
  if (sz.reject && !/최소 크기/.test(sz.reject)) return sz;
  const krw = Math.floor(sz.krw * k), out = { ...sz, krw, sizeK: k, maxLossKRW: Math.round(sz.maxLossKRW * k) };
  delete out.reject; delete out.raisedFrom;
  if (krw < 5000) out.reject = `주문 금액 ${krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`;
  return out;
}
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
  // 코드 매수 길을 못 쓰는 이유 ('' 이면 됨) · ⚡ 빠른 돌파와 같은 잠금
  codeNo(m, now = Date.now()) {
    if (!isScalp(this.cfg) || this.cfg.mode === 'hand') return '직접 주문 모드는 안 씀';
    if (!(this.autoOn || this.scalpAuto)) return '자동 매수가 아님';
    if (this.fastIn) return '다른 빠른 매수 중';
    if (this.buyN > 0) return '다른 매수 주문이 도는 중';
    if (this.busy) return '회의 중';
    const au = this.autoOn ? this.st.auto : null;
    if (au?.maxBuys && au.bought >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (au?.coins?.length && !au.coins.includes(m.replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    if (this.cfg.coinMode === 'only' && !(this.cfg.favorites || []).includes(m.replace(/^KRW-/, ''))) return '⚙ 고른 코인만 모드에서 고른 코인이 아님'; // 🔧 v203 검사
    if ((this.st.day?.code || 0) >= RE.codeDay) return `오늘 코드 매수(🔁·🆕) ${RE.codeDay}번을 다 씀`;
    if ((this.st.positions || []).filter(p => CODE_VIA.includes(p.via)).length >= RE.codeOpen) return `코드 매수(🔁·🆕) 보유는 ${RE.codeOpen}개까지`;
    if (this.st.positions.some(p => p.market === m)) return '이미 보유';
    if (this.st.pending) return '결재·매수 대기 중';
    if (this.apM?.m === m && now - this.apM.at < 180e3) return '회의가 방금 이 코인을 사기 시작함';
    return this.block(this.ph(), m) || '';
  },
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
      if (this.codeNo(x.m, now)) return null;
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
      return await this.codeBuy({ m: x.m, name: x.name, px, last: +bars.at(-1)?.close, depth: depthOf(ob?.[0]), stopPct: r2(p.stopPct), targetPct: r2(p.targetPct), size: RE.size, via: 'reentry', tag: 'reentry', spread: sp, su: su.id,
        thesis: `🔁 익절 뒤 재진입: ${Math.round((now - x.at) / 60e3)}분 전 +${x.pct}% 로 팜 · 판 값 ${Math.round(x.px).toLocaleString()}원 근처 유지 · 5분 EMA 오름 · 거래대금 괜찮음` }, now, () => reBump(this.st, x.m, now));
    } catch (e) { this.log?.(`🔁 재진입 확인 실패: ${e.message}`); return null; } finally { this.reRun = false; }
  },
  // 코드 매수 (작게) · c: { m, name, px, stopPct, targetPct, size, via, tag, thesis, spread, su } · onBuy: 산 뒤 한 번
  async codeBuy(c, now = Date.now(), onBuy = null) {
    const no = this.codeNo(c.m, now);
    if (no) { this.log?.(`${c.tag === 'listing' ? '🆕' : '🔁'} ${c.name}: 매수 안 함 (${no})`); return null; }
    if (!(c.px > 0) || !(c.stopPct > 0) || !(c.targetPct > 0)) return null;
    const off = J.entryOff(this.cfg, c.via, now, () => ({ market: c.m, price: c.px, stopPct: c.stopPct, targetPct: c.targetPct, mode: this.cfg.mode }));
    if (off) { this.log?.(`🧭 ${c.name}: ${c.via === 'reentry' ? '익절 뒤 재진입' : '신규 상장'} 매수가 ${off.why}라 쉬는 중`); return null; }
    if (c.stopPct > capOf(this.cfg) + 1e-9) { this.log?.(`${c.name}: 매수 안 함 (🛑 손절 −${c.stopPct}% > 손실 한도 ${capOf(this.cfg)}%)`); return null; }
    this.fastIn = c.m; // 이 사이 회의·선발대·빠른 돌파가 같은 코인·같은 순간에 사지 않게 (block · fastNo 가 막음)
    try {
      const cash = await this.broker.cashKRW(this.st);
      const base = this.st.day.startEquity || this.equity();
      const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
      const sz = codeSize(sizePlan({ price: c.px, plan: { stop_price: c.px * (1 - c.stopPct / 100), target_price: c.px * (1 + c.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: 1, dayLossLeftKRW: lossLeft, scalp: true }), c.size);
      if (sz.reject) { this.log?.(`${c.name}: 매수 안 함 (${sz.reject})`); return null; }
      if (sz.stopPct > capOf(this.cfg) + 1e-9) return null;
      if (fin(c.depth) && !(c.depth >= RE.depthK * sz.krw)) { this.log?.(`${c.name}: 매수 안 함 (1~3호가 깊이 ${Math.round(c.depth).toLocaleString()}원 < 살 금액 × ${RE.depthK})`); return null; } // 🔧 v203 검사: 사기 직전 깊이
      if (this.st.positions.some(p => p.market === c.m) || this.st.pending || this.buyN > 0) return null; // 기다린 사이 다른 길이 샀음
      this.st.day.trades += 1; this.st.day.code = (this.st.day.code || 0) + 1;
      if (this.autoOn) this.st.auto.bought += 1;
      onBuy?.();
      this.save();
      this.breaker.recordToolUse('FIRM', 'order', { market: c.m, side: 'bid' });
      const head = c.tag === 'listing' ? '🆕 신규 상장' : '🔁 익절 뒤 재진입';
      this.ui.say('BLITZ', `${head} ${c.name}: 회의 없이 코드 확인 → 작게 삽니다 (${sz.krw.toLocaleString()}원 · ×${c.size} · 손절 −${sz.stopPct}% · 목표 +${sz.targetPct}%).`);
      const f = await this.broker.buy(this.st, c.m, sz.krw, c.px, { stopPct: sz.stopPct, targetPct: sz.targetPct, scalp: true, name: c.name });
      if (f.uuid) J.recordSlip(c.m, 'buy', c.last > 0 ? c.last : c.px, f.avg); // 📏 🔧 v203 검사: ⚡ 빠른 돌파와 같은 기준 (직전 체결가)
      const stop = f.avg * (1 - sz.stopPct / 100), target = f.avg * (1 + sz.targetPct / 100), id = uid();
      let meas = null; try { meas = J.fillMeas({ planPx: c.px, spM: c.spread, ob: f.ob, avg: f.avg, stopPct: sz.stopPct }); } catch { meas = null; } // 📏 측정만
      const style = this.exitPickFor?.({ name: c.name }, null) || null;
      this.st.positions.push({ id, ...(meas ? { meas } : {}), beR: beTuneFor(this.cfg).r, ...bePlusPos(this.cfg, J.trades()), auto: true, scalp: true, market: c.m, name: c.name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, via: c.via, tag: c.tag, thesis: c.thesis || head, regime: null, sit: [], lessonIds: [], ...(c.su ? { su: c.su } : {}), ...(fin(c.spread) ? { sp0: +c.spread.toFixed(3) } : {}), ...styleFields(style), ...(style ? { xp: 1 } : {}) });
      this.prices[c.m] = f.avg; this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 가뭄 끝 */ }
      this.ui.fx?.('buy');
      this.ui.popup?.({ kind: 'buy', tag: c.via, name: c.name, krw: f.cost, stopPct: +((1 - stop / f.avg) * 100).toFixed(2), targetPct: +((target / f.avg - 1) * 100).toFixed(2) });
      return { id, krw: f.cost };
    } catch (err) { this.ui.say('GUARD', `${c.name} 코드 매수 실패: ${this.fail ? this.fail(err).message : err.message}`); return null; }
    finally { this.fastIn = null; }
  },
  // tick 에서 (⚡ 스캘핑): 1분봉 차트 · 재진입 · 신규 상장 (회의 중·결재 대기 중엔 매수 확인 안 함)
  async v203Tick(now = Date.now()) {
    try { this.tfTick?.(now)?.catch?.(() => {}); } catch { /* 1분봉 차트 */ }
    if (this.busy || this.st.pending || this.buyN > 0 || this.fastIn) return null;
    const r = await this.reTick(now).catch(() => null);
    if (r) return r;
    return await this.lstTick?.(now)?.catch?.(() => null) ?? null;
  },
};
