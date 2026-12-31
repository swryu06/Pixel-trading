// ⚡ 빠른 돌파 그림자 매수 → 확인되면 작게 바로 매수 (Engine 메서드 묶음 · ⚙ fastLane · 규칙·통계는 fastlane.js)
//  감지는 이미 받는 시세로만 (요청 0) · 후보 하나만 확인: 15초에 호가 1번 + 체결 1번 · 채점: 5분마다 1분봉 최대 3번
//  켜졌을 때만 🚩 선발대와 같은 매수 길(block·🧭 entryOff·sizePlan·현금·하루 손실·broker·breaker)로 작게 삼
import { FAST, fastCands, fastPlan, logFast, fastMark, fastDue, fastLog, scoreFast, fastLink, fastGate } from './fastlane.js';
import { bookImbalance, normCandles } from './ta.js';
import { tapeOf, TAPE } from './tape.js';
import { sizePlan, roundTripPct } from './risk.js';
import { isScalp } from './sim.js';
import { isStable } from './market.js';
import { spreadMaxOf } from './upgate.js';
import { sprGate, SPR, beTuneFor, bePlusPos, kstTo } from './entry.js';
import { autCheck, costBias } from './autopsy.js';
import { uid, styleFields } from './engine-rules.js';
import * as J from './journal.js';
import { rdBlocked, rdNow, capOf, suOn } from './setups.js'; // 🧨 v196 진짜 하락 30분 · 🛑 손실 한도
import { noteFill } from './slippage.js'; // 🔬 v200 체결 기록
import { lastNoOf } from './codebuy.js'; // 🔧 v209 주문 직전 마지막 확인

const modeOf = cfg => (cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? 'hand' : 'dry');
// 크기: 평소 계획(sizePlan, ×1)의 1/4 그대로 (🚫 최소 매수 크기 바닥은 안 씀 — 검증 전 빠른 길이라 작게) · 빗썸 최소 5,000원
export function fastSize(sz, P = FAST) {
  if (sz.reject && !/최소 크기/.test(sz.reject)) return sz;
  const krw = Math.floor(sz.krw * P.size), out = { ...sz, krw, sizeK: P.size, maxLossKRW: Math.round(sz.maxLossKRW * P.size) };
  delete out.reject; delete out.raisedFrom;
  if (krw < 5000) out.reject = `주문 금액 ${krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`;
  return out;
}
export const AP_HOLD_MS = 180e3; // 회의·🚩 선발대가 이 코인 매수를 시작한 뒤 3분은 빠른 길이 같은 코인을 안 삼 (approve·scout 가 apM 을 남김)
export const LOCK_WAIT_MS = 60e3; // ⚡ 매수 잠금: 다른 매수 길이 빠른 매수 주문이 끝나길 기다리는 최대 시간
// 박스 최고 ×1.001~×1.006 안인가 (감지는 1분 시세 · 확인은 받은 매도호가로 한 번 더: 그새 더 올랐거나 박스 아래로 내려왔으면 아님)
export const inBand = (px, hi, P = FAST) => px >= hi * P.upLo && px <= hi * P.upHi;
// 체결 목록에서 가장 최근 체결가 (📏 미끄러짐 기준: 다른 매수 길처럼 '직전 체결가')
const lastTrade = ts => { let b = null; for (const k of ts || []) if (+k.trade_price > 0 && (!b || +k.timestamp > +b.timestamp)) b = k; return b ? +b.trade_price : null; };

export const methods = {
  // tick 에서 (⚡스캘핑 · ⚙ fastLane 켬 · 직접 주문 아님): 5분마다 채점(기다리지 않음) · 15초마다 감시 한 번 (겹치면 건너뜀)
  async fastTick(now = Date.now()) {
    if (this.cfg.fastLane === false || !isScalp(this.cfg) || this.cfg.mode === 'hand') return null;
    if (!this.fastScoring && now - (this.fastScored || 0) > 5 * 60e3) {
      this.fastScored = now; this.fastScoring = true;
      this.fastScore(now).catch(() => {}).finally(() => { this.fastScoring = false; });
    }
    if (this.fastRun || now - (this.fastAt || 0) < FAST.everySec * 1e3) return null;
    this.fastAt = now; this.fastRun = true;
    try { return await this.fastScan(now); } finally { this.fastRun = false; }
  },
  // 1분 시세보다 새 빗썸 가격 (📈 업비트·🌏 바이낸스 15초 감시가 같이 받은 빗썸 시세, 30초 안)
  fastPx(m, now = Date.now()) {
    let best = null;
    for (const L of [this.up, this.bn]) { const x = L?.h?.at?.(-1); if (x && now - x.at <= 30e3 && x.bt?.[m] > 0 && (!best || x.at > best.at)) best = { at: x.at, px: x.bt[m] }; }
    const p = this.polls?.at?.(-1);
    return best && (!p || best.at > p.at) ? best.px : null;
  },
  // 🔁 re60 (판 지 60분 안 다시 사기) 부검 규칙이 켜져 있으면 그대로
  fastRe(m) {
    if (this.cfg.autopsy === false || this.cfg.re60 === false) return false;
    try { return autCheck({ ent: this.reOf(m), sit: [] }).ids.includes('re60'); } catch { return false; }
  },
  // ⚡ 매수 잠금: 다른 매수 길(회의 결재 approve · 🚩 선발대 scout · ✂ 나머지 splitFill)을 감쌈. 도는 동안(buyN)은 빠른 돌파가 어떤 코인도 안 삼
  //  → 두 길이 같은 순간 사서 동시 보유·하루 매수 횟수·하루 손실 한도를 함께 넘지 않게 (예전엔 회의 매수끼리는 busy·결재 대기로 한 줄로 섰음)
  async buyLock(fn) { this.buyN = (this.buyN || 0) + 1; try { return await fn(); } finally { this.buyN -= 1; } },
  // 빠른 매수 주문이 도는 중이면 끝날 때까지(최대 60초) 기다림 → 끝났으면 true. 그 매수가 보유 수·하루 횟수에 들어간 뒤 block 이 다시 보게 (다른 길이 block 전에 부름)
  async fastDone() { for (const t0 = Date.now(); this.fastIn && Date.now() - t0 < LOCK_WAIT_MS;) await new Promise(r => setTimeout(r, 50)); return !this.fastIn; },
  // 감시 한 번: 후보(요청 0) → 막힌 코인·쿨다운 뺌 → 하나만 호가·체결 확인 → 그림자 기록 → 켜졌으면 작게 삼
  async fastScan(now = Date.now()) {
    const cs = fastCands(this.polls || [], now, m => this.fastPx(m, now));
    if (!cs.length) return null;
    const btc = this.btc15(now);
    if (btc != null && btc <= FAST.btcMin) return null; // BTC 15분 −0.3% 이하면 돌파를 믿지 않음
    const log = fastLog(), chk = (this.fastChk ||= {}), ph = this.ph();
    const c = cs.find(x => !isStable(x.m) && !(chk[x.m] > now - FAST.recheckMin * 60e3)
      && !log.some(e => e.m === x.m && now - e.at < FAST.coolMin * 60e3) // 같은 코인 30분에 한 번
      && !this.st.positions.some(p => p.market === x.m) && !this.block(ph, x.m, null, true, true) && !this.fastRe(x.m));
    if (!c) return null;
    chk[c.m] = now;
    for (const k of Object.keys(chk)) if (chk[k] < now - 3600e3) delete chk[k];
    const rt = roundTripPct(this.cfg);
    const ob = await this.api.orderbook([c.m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0];
    let sp = bookImbalance(ob?.[0])?.spreadPct;
    if (!Number.isFinite(sp)) { const w = this.wideSv; sp = w && now - w.at <= 10 * 60e3 ? w.list?.find(x => x.m === c.m)?.sp : null; } // 호가를 못 받으면 📡 조사 값
    if (!Number.isFinite(sp) || sp > spreadMaxOf(undefined, rt, 'breakout').max) return null; // 🚧 박스 돌파 문턱의 지금 호가 기준
    const px = +u?.ask_price > 0 ? +u.ask_price : +(c.px * (1 + sp / 200)).toPrecision(8); // 호가를 못 받으면 시세 + 호가 절반 (채점이 호가 절반을 이미 낸 값으로 봄)
    if (!inBand(px, c.hi)) return null; // 매도호가로 다시 봐도 박스 위 +0.1~0.6% 안 (그새 더 올라 늦었거나 박스 아래로 내려온 돌파는 아님 · 2분 뒤 다시)
    const plan = fastPlan(px, c.hi, this.cfg);
    const g = sprGate(this.cfg, now), r = sp / plan.stopPct;
    if (g.on && r > SPR.min && r > g.cut) return null; // 📏 호가÷손절 막기
    let buy = null, last = null;
    try { const ts = await this.api.ticks(c.m, TAPE.count); buy = tapeOf(ts, null, now).buyPct1 ?? null; last = lastTrade(ts); } catch { buy = null; } // 못 받으면 모름(null)으로 기록하고 이 조건은 건너뜀
    if (buy != null && buy < FAST.buyPct) return null;
    const e = logFast({ at: now, m: c.m, px: +px, hi: c.hi, valX: c.valX, buy, sp: +sp.toFixed(3), stopPct: plan.stopPct, targetPct: plan.targetPct, btc });
    try { this.fnLaneHit?.('fast', 'sig'); } catch { /* 📉 v202 깔때기: ⚡ 신호 수 (기록만) */ }
    const name = this.names?.[c.m] || c.m.slice(4), gate = fastGate(this.cfg, now);
    this.log(`⚡ ${name} 박스 돌파 +${c.up}% · 거래대금 ${c.valX}배${buy != null ? ` · 매수 ${buy}%` : ''} → 그림자 기록 (65분 뒤 채점)${gate.on ? '' : ` · ${gate.s === 'cand' ? '확인 중' : '그림자만'}`}`);
    if (!gate.on) return { ghost: e };
    return { ghost: e, buy: await this.fastBuy({ ...c, last }, e, now) };
  },
  // 빠른 매수를 못 하는 이유 ('' 이면 됨). 같은 코인을 회의·선발대와 같이 사지 않게: 결재 대기·방금 매수 시작(apM)·사는 중(fastIn)·보유
  fastNo(m, now = Date.now()) {
    if (!isScalp(this.cfg) || this.cfg.mode === 'hand') return '직접 주문 모드는 안 씀';
    if (!(this.autoOn || this.scalpAuto)) return '자동 매수가 아님';
    if (this.fastIn) return '다른 빠른 매수 중';
    if (this.buyN > 0) return '회의·선발대 매수 주문이 도는 중'; // ⚡ 매수 잠금: 다른 코인이어도 (보유 수·하루 횟수를 같이 넘지 않게)
    const au = this.autoOn ? this.st.auto : null; // 🤖 오토 모드: 매수 횟수·고른 코인을 그대로 지킴 (정기 분석과 같은 한도)
    if (au?.maxBuys && au.bought >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (au?.coins?.length && !au.coins.includes(m.replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    if (this.st.positions.some(p => p.market === m)) return '이미 보유';
    if ((this.openAll?.() || this.st.positions || []).filter(p => p.via === 'fast').length >= FAST.maxOpen) return `빠른 돌파 보유는 ${FAST.maxOpen}개까지`;
    if ((this.st.day.fast || 0) >= FAST.maxDay) return `오늘 빠른 매수 ${FAST.maxDay}번을 다 씀`;
    if (this.st.pending?.market === m) return '이 코인 결재·매수 대기 중';
    if (this.apM?.m === m && now - this.apM.at < AP_HOLD_MS) return '회의가 방금 이 코인을 사기 시작함';
    return (this.blockOrd ? this.blockOrd(this.ph(), m) : this.block(this.ph(), m)) || ''; // 🔧 v228.31 검사: 실제 매수 시도 → 🌊 유령
  },
  // 🧨 v196 검사: 빠른 돌파 직전 그 코인 5분봉(닫힌 봉)으로 진짜 하락만 봄 (빗썸 공개 봉 1번 · AI 0원 · 못 받으면 예전처럼 통과)
  async fastRd(m, now = Date.now()) {
    try { return rdNow(normCandles(await this.api.candles(m, 5, 200)), m, now); } catch { return 0; }
  },
  // 켜졌을 때 작게 바로 삼 (🚩 선발대와 같은 길 · 크기 ×0.25 · 손절·목표는 그림자와 같은 미리 정한 계획)
  async fastBuy(c, e, now = Date.now()) {
    const name = this.names?.[c.m] || c.m.slice(4);
    const no = this.fastNo(c.m, now);
    if (no) { this.log(`⚡ ${name}: 빠른 매수 안 함 (${no})`); return null; }
    if (this.cfg.chartScalp !== 'off' && rdBlocked(c.m, now)) { this.log(`⚡ ${name}: 빠른 매수 안 함 (🧨 진짜 하락 30분)`); return null; } // 🧨 v196
    if (suOn(this.cfg) && this.fastRd) { const u = await this.fastRd(c.m, now); if (u > now) { this.log(`⚡ ${name}: 빠른 매수 안 함 (🧨 진짜 하락 30분 · 방금 5분봉 확인)`); return null; } } // 🔧 v196 검사: 스캔이 안 본 코인도 5분봉으로 한 번 봄
    const off = J.entryOff(this.cfg, 'fast', now, () => ({ market: c.m, price: e.px, stopPct: e.stopPct, targetPct: e.targetPct, mode: this.cfg.mode }));
    if (off) {
      if (now - (this.fastOffSaid || 0) > 3600e3) { this.fastOffSaid = now; this.ui.say('BLITZ', `⚡ ${name}: 빠른 돌파 조건은 맞지만 빠른 매수가 ${off.why}라 쉬는 중이에요 (그림자 기록은 계속).`); }
      return null;
    }
    this.fastIn = c.m; // 이 사이 회의·선발대가 같은 코인을 사지 않게 (block 이 막음)
    try {
      const cash = await this.broker.cashKRW(this.st);
      const base = this.st.day.startEquity || this.equity();
      const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.dayUnreal();
      const px = e.px;
      const sz = fastSize(sizePlan({ price: px, plan: { stop_price: px * (1 - e.stopPct / 100), target_price: px * (1 + e.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: 1, dayLossLeftKRW: lossLeft, scalp: true }), { ...FAST, size: this.laneK?.('fast', FAST.size) ?? FAST.size }); // 🎓 v211 졸업 (×0.25 → ×0.5 한 칸만)
      if (sz.reject) { this.log(`⚡ ${name}: 빠른 매수 안 함 (${sz.reject})`); return null; }
      if (sz.stopPct > capOf(this.cfg) + 1e-9) { this.log(`⚡ ${name}: 빠른 매수 안 함 (🛑 손절 −${sz.stopPct}% > 손실 한도 ${capOf(this.cfg)}%)`); return null; } // 🔧 v196 검사
      if (this.st.positions.some(p => p.market === c.m) || this.st.pending?.market === c.m || (this.apM?.m === c.m && Date.now() - this.apM.at < AP_HOLD_MS) || this.buyN > 0) return null; // 기다린 사이 다른 길이 샀거나 사기 시작함
      { const ln = lastNoOf(this, c.m, 'fastIn'); if (ln) { this.log(`⚡ ${name}: 빠른 매수 안 함 (주문 직전: ${ln})`); return null; } } // 🔧 v209 5분봉·현금을 기다린 사이 보유 수·브레이커·하루 손실이 바뀌었을 수 있음
      (this.dayNow?.() || this.st.day).trades += 1; this.st.day.fast = (this.st.day.fast || 0) + 1;
      if (this.autoOn) this.st.auto.bought += 1; // 🤖 오토 모드 매수 횟수에 셈 (회의 매수와 같음)
      this.save();
      this.breaker.recordToolUse('FIRM', 'order', { market: c.m, side: 'bid' });
      const ssp = this.sspPlanBuy?.({ lane: 'fast', scalp: true, auto: true, krw: sz.krw, stopPct: sz.stopPct }) || null; // ✂ v226.26 스캘핑 나눠 사기 · 실전이면 반만
      this.ui.say('BLITZ', `⚡ ${name}: 박스 돌파 + 거래대금 ${c.valX}배 — 기록상 빠른 매수가 비용 빼고 플러스라 작게 바로 삽니다 (${(ssp?.live ? ssp.k1 : sz.krw).toLocaleString()}원, 손절 −${sz.stopPct}%)${this.sspSayKo?.(ssp) || ''}.`); // 🔧 v226.26 고침 1: 실제로 사는 금액 · ✂ 말
      const f = await this.broker.buy(this.st, c.m, ssp?.live ? ssp.k1 : sz.krw, px, { stopPct: sz.stopPct, targetPct: sz.targetPct, scalp: true, name, via: 'fast' }); // 🔧 v222 검사: 결과 모를 때도 ⚡ 길로 셈
      noteFill(c.m, 'buy', c.last > 0 ? c.last : c.px, f); // 📏 다른 매수 길과 같은 기준: 직전 체결가 (매도호가 기준이면 미끄러짐이 0 근처로 적게 배워짐)
      const stop = f.avg * (1 - sz.stopPct / 100), target = f.avg * (1 + sz.targetPct / 100), id = uid();
      const meas = J.fillMeas({ planPx: c.px, spM: e.sp, ob: f.ob, avg: f.avg, stopPct: sz.stopPct }); // 📏 측정만
      const style = this.exitPickFor?.({ name }, null) || null; // 📐 매도 방식 자동 선택 (⚙ exitPick)
      this.st.positions.push({ id, ...(meas ? { meas } : {}), beR: beTuneFor(this.cfg).r, ...bePlusPos(this.cfg, J.trades()), auto: true, scalp: true, market: c.m, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, via: 'fast', fl: 1, thesis: `⚡ 빠른 돌파: 박스 위 +${c.up}% · 거래대금 ${c.valX}배${e.buy != null ? ` · 시장가 매수 ${e.buy}%` : ''}`, regime: null, sit: [], lessonIds: [], ...styleFields(style), ...(style ? { xp: 1 } : {}) });
      if (ssp) { const np = this.st.positions.find(p => p.id === id); if (np) this.sspAttach?.(np, ssp, f, sz.targetPct); } // ✂ v226.26
      this.prices[c.m] = f.avg; this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 v196 🔧 검사: ⚡ 빠른 돌파도 삼 → 가뭄 끝 */ }
      fastMark(e.at, e.m, { live: 1 });
      this.ui.fx('buy');
      this.ui.popup?.({ kind: 'buy', tag: 'fast', name, krw: f.cost, stopPct: +((1 - stop / f.avg) * 100).toFixed(2), targetPct: +((target / f.avg - 1) * 100).toFixed(2) });
      return { id, krw: f.cost };
    } catch (err) {
      if (err?.nofill) { this.st.day.fast = Math.max(0, (this.st.day.fast || 0) - 1); if (this.autoOn && this.st.auto.bought > 0) this.st.auto.bought -= 1; this.tradeBack?.(); } // 🔧 v199 안 사졌으면 횟수 돌려줌
      if (err?.bookSkip) { this.save(); this.log(`⚡ ${name}: ${err.message}`); return null; } // 📖 v200 넓은 호가로 안 삼 (실패 아님 · 횟수는 위 nofill 이 돌려줌)
      this.ui.say('GUARD', `⚡ 빠른 매수 실패: ${this.fail(err).message}`); return null;
    }
    finally { this.fastIn = null; }
  },
  // 65분 지난 그림자 채점 (5분마다 최대 3개 · 같은 재시뮬·실제 비용·👻 보정) → 켜기 시험 한 걸음 · 상태가 바뀌면 한 줄
  async fastScore(now = Date.now()) {
    const old = fastLog().filter(e => e.net == null && !e.x && now - e.at > FAST.scoreMaxMin * 60e3); // 16시간 넘게 못 한 것(앱이 오래 꺼져 있었음)은 닫음 → 카드 '대기'에서 빠짐
    for (const e of old) fastMark(e.at, e.m, { x: 1 });
    const due = fastDue(now).slice(0, FAST.perScore);
    if (!due.length) return null;
    const rt = roundTripPct(this.cfg), md = modeOf(this.cfg), ts = J.trades().filter(t => (t.mode || 'dry') === md);
    const rtOf = (m, sp) => J.roundTrip(this.cfg, m, sp);
    const dB = costBias(ts, rt, { fee2: 2 * this.cfg.feePct, rtOf });
    for (const e of due) {
      try {
        const s = scoreFast(e, normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3)))), rt, rtOf, dB);
        if (!s) throw new Error('봉 모자람');
        fastMark(e.at, e.m, { ...s, ...fastLink(e, ts, this.st.positions) });
      } catch { fastMark(e.at, e.m, (e.tries || 0) >= 1 ? { x: 1 } : { tries: (e.tries || 0) + 1 }); }
    }
    const g = fastGate(this.cfg, now, undefined, { step: true }), T = g.T, sg = v => (v > 0 ? '+' : '') + v;
    if (g.changed === 'cand') this.log(`⚡ 빠른 돌파 그림자 ${T.n}묶음 평균 ${sg(T.mean)}% · 12시간 칸 ${T.m}개 t ${T.t} 통과 → 새 신호 ${FAST.confN}묶음·${FAST.confH}시간으로 한 번 더 확인합니다`);
    if (g.changed === 'fail') this.log(`⚡ 빠른 돌파 확인 실패: 새 묶음 평균 ${sg(g.nm)}% → 그림자만 (확인 전 기록은 빼고 다시 셈 · 다음 문턱을 올림)`);
    if (g.changed === 'on') this.ui.say('SIM', `⚡ 빠른 돌파 매수를 켭니다: 그림자 ${T.n}묶음이 비용 빼고 평균 ${sg(T.mean)}% (t ${T.t}) · 확인 묶음도 평균 ${sg(g.nm)}%. 이제 신호가 오면 작게 바로 삽니다.`);
    if (g.changed === 'off') this.ui.say('SIM', `⚡ 빠른 돌파 매수를 끕니다: 최근 ${g.h?.n}묶음 평균 ${sg(g.h?.mean)}% · t ${g.h?.t}. 그림자 기록만 계속합니다.`);
    return g;
  },
};
