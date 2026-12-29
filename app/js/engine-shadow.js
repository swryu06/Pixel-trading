// 🧪 문턱 · 확인 매수 · 그림자 채점 · 복기 회의 (Engine 메서드 묶음)
// 행동은 engine.js 안에 있을 때와 똑같음: Object.assign(Engine.prototype, …) 로 붙임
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
import { entryBlock, sizePlan, checkExit, roundTripPct, protectBlock, coinProtect, aiSideOut } from './risk.js';
import { Broker } from './broker.js';
import { SCALP, isScalp, breakoutNow, HOT_MULT } from './sim.js';
import { normCandles } from './ta.js';
import { readTape, fakeBreakout } from './tape.js';
import { UPBIT, UpbitLead, upGet, parseNotices, KIND_WORD, marketEvents } from './upbit.js';
import { BINANCE, BinanceLead, bnSymbols, bnPrices, toKRW } from './binance.js';
import * as J from './journal.js';
import * as S from './store.js';
import { CircuitBreaker, openQuestion, waitsOnHuman } from '../vendor/upstream.mjs';
import { registerSecrets } from './redact.js';
import { gateState, applyGate } from './meetgate.js';
import { needConfirm, confirmStep, logConfirm, confirmOff, confirmDue, scoreConfirm, saveConfirmScore, CONFIRM, beTune, beSims, beSimFor, saveBeSim, beDone, BE, kstTo } from './entry.js';
import { beTuneFor, bePlusGate, PAIR_GRADE } from './entry.js'; // 🛟 BE+ 정직한 본전선
import { SPR, sprGate, driftGate, driftCheck, logDrift, driftDue, scoreDrift, saveDriftScore } from './entry.js'; // 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기
import { CHASE, chaseTags, chaseCode, chaseDepth, chaseSure, chaseGate, logChase, chaseDue, scoreChase, saveChaseScore } from './entry.js'; // 🪝 추격 매수 → 눌림 대기
import { addGhost, SPR_GHOST, costBias } from './autopsy.js';
import { upGateCheck, logUpGate, dueUpGate, scoreUpGateOne, reasonTag, gateLimits, UG_GRADE } from './upgate.js';
import { ubDaily } from './upticks.js'; // 🧾 업비트 체결 쏠림 (그림자 U 증명 · 카드에만)
import { scalpFeatures } from './ta.js';
import { runTune, exitSims, exitSimFor, saveExitSim, knOf, WHO_KO } from './tune.js';
import { duelOf, logDuel, duelDue, scoreDuel, saveDuel } from './duel.js';
import { WS, waitDue, waitTo, scoreWait, saveWaitScore, waitTune } from './waitscore.js'; // ⏳ 대기 작전 채점 + 깊이 자동 조정
import { MIN_HOLD_MIN, PROBE_MULT, ADD, TIMING, REFLECT_POLL_MS, BOUNCE, bounceNeed, bounceStep, CREDIT, CALM, calmOf, NO_AGAIN_MIN, recentlyNo, waitPlan, timingOnly, HOT, LATE, BO_BAD_MULT, SCOUT, BTC_GUARD, BREAKER_WORD, CAUSE_WORD, uid, scalpMult, MODE_LABEL, EXIT_LABEL, unchanged, WAIT_MAX } from './engine-rules.js';

export const methods = {
  // 📏 호가 차이 ÷ 손절 폭 (⚙ sprSkip): sz = 이 매수의 sizePlan · sp = 호가 차이 % (주문 직전에 읽었으면 그 값)
  //  돌려줌: null(끔·자료 없음) | { r, cut, on, skip?: { kind: 'spr', why } } — skip 이면 👻 유령(📏 따로 보관)을 남김
  sprCheck(pick, sz, { pre = false, sp = pick?.book?.spreadPct } = {}, now = Date.now()) {
    if (this.cfg.sprSkip === false || this.cfg.mode === 'hand' || !(sz?.stopPct > 0) || !(Number.isFinite(sp) && sp >= 0)) return null;
    const r = +(sp / sz.stopPct).toFixed(3);
    if (!(r > SPR.min)) return { r, cut: SPR.cut, on: false }; // 가장 낮은 기준보다 작으면 관문을 볼 필요 없음
    const g = sprGate(this.cfg, now), out = { r, cut: g.cut, on: g.on };
    if (!g.on || !(r > g.cut)) return out;
    // 🔬 회의 전 점검은 4번에 1번 회의로 보냄: AI가 사자고 하면 매수 직전(pre 아님)이 막고 'AI가 산다고 한' 유령을 남김 → 기준 조정은 그 유령으로만 (주문은 안 늘어남)
    if (pre && !((this.sprExplore = (this.sprExplore || 0) + 1) % 4)) return { ...out, explore: true };
    if (pick.market && pick.ticker?.price > 0 && sz.targetPct > 0) addGhost({ market: pick.market, price: pick.ticker.price, stopPct: sz.stopPct, targetPct: sz.targetPct, mode: this.cfg.mode, kind: 'entry', type: 'spr', sp: +sp.toFixed(3), r, ...(pre ? { pre: 1 } : {}) }, now, SPR_GHOST);
    return { ...out, skip: { kind: 'spr', why: `호가 차이 ${+sp.toFixed(3)}%가 손절 폭 ${sz.stopPct}%의 ${Math.round(r * 100)}% (기준 ${Math.round(g.cut * 100)}%)` } };
  },
  // ⏱ 회의 중 오른 코인 기다리기 (⚙ driftWait): 손절 폭의 0.3배 넘게 올랐거나 오른 만큼 더하면 추격 점검에 걸리면 회의 가격 대기 작전 (결재받은 가격, AI 0원)
  //  타이밍 맛보기·가진 코인 더 사기·대기 작전으로 사기는 예전 그대로. 짝(바로 샀다면 vs 기다린 결과)을 남겨 65분 뒤 채점. 돌려줌: 'driftwait' | null
  driftWait(res, px, now = Date.now()) {
    if (res.forceProbe || res.probe || res.dw || ['timing', 'wait', 'wbreak', 'rescue'].includes(res.via) || this.heldOf(res.market) || !driftGate(this.cfg, now).on) return null; // 대기 작전(눌림·돌파·⏱)은 제 추격 한도가 있음 · 🧪 맛보기는 예전 그대로
    const others = (this.st.waits || []).filter(w => w.market !== res.market);
    if (others.length >= (this.waitCap?.() ?? WAIT_MAX) && !others.some(w => w.dw)) return null; // 대기 자리(3개)가 AI 작전으로 차 있으면 밀어내지 않고 예전 그대로
    const p = res.pick, d = driftCheck(p, res.plan, px), g = d ? this.ghostOf(p, res.plan) : null;
    if (!d || !g) return null;
    const id = uid(), cw = this.chaseDrift(res, px, g, id, now), w0 = cw && cw.px < p.ticker.price ? cw.px : p.ticker.price; // 🪝 추격 대기와 겹치면 대기 하나 (더 낮은 값)
    logDrift({ at: now, id, m: res.market, px, px0: p.ticker.price, stopPct: g.stopPct, targetPct: g.targetPct, rt: J.roundTrip(this.cfg, res.market, res.spNow ?? p.book?.spreadPct), ...(w0 < p.ticker.price ? { ch: 1 } : {}) }); // ch: 🪝 값이 더 낮아 그 값에서 기다림 → ⏱ 판단에선 뺌 (🪝 짝이 잼)
    this.ui.say('GUARD', `⏱ ${res.name}: 회의하는 사이 +${d.move.toFixed(2)}% 올랐어요 (${d.why}). 쫓아 사지 않고 ${w0 < p.ticker.price ? `${(+w0.toPrecision(6)).toLocaleString()}원(🪝 이미 많이 오른 뒤라 ${cw.d}% 아래)에 오면 삽니다.` : `회의 가격으로 돌아오면 삽니다.${cw ? ` 🪝 추격 대기(${cw.d}% 아래)보다 낮아 이 값 하나로.` : ''}`}`);
    this.addWaits([{ ...waitBase({ ...res, guardMult: res.guard.size_multiplier }, w0, px, 'GUARD', now, true), dropPct: w0 < p.ticker.price ? +((px / w0 - 1) * 100).toFixed(2) : +d.move.toFixed(2), expiresAt: now + LATE.waitMin * 60e3, approved: true, dw: id, ...(res.rp ? { rp: res.rp } : {}) }]); // 📝🛡 v226.9 검사: 결재받은 계획서도 작전에
    return 'driftwait';
  },
  // 🪝 추격 매수 → 눌림 대기 (⚙ chaseWait): 이번 매수(pending)에 급등·VWAP 위·과열 태그가 있으면 바로 안 사고 손절 폭의 f배 아래에서 5분 (관문이 열렸을 때만)
  //  관문이 닫혀 있으면 예전 그대로(⏳ 확인 매수 켬이면 그것 · 아니면 바로 삼) + 그림자 짝. 대기 작전으로 온 매수(눌림·⏱)는 이미 기다렸으니 안 함 (대기 두 번 없음)
  //  🔬 부검 '조금 아래에서 사기'와 겹치면 더 깊은 값으로 한 번. 기다리는 동안 회의가 막히는 시간은 부검 눌림과 같은 최대 5분. 돌려줌: true(대기 시작)
  chaseStart(res, price, sz, autDip = 0, now = Date.now()) {
    const p = this.st.pending, tags = chaseTags(p?.sit);
    if (!p || !tags.length || this.cfg.chaseWait === false || ['wait', 'wbreak'].includes(res.via) || res.dw) return false; // 대기 작전(눌림·돌파·⏱)으로 온 매수는 이미 기다림
    const g = chaseGate(this.cfg, now), f = g.f ?? CHASE.f0, d = chaseDepth(f, sz.stopPct), sure = chaseSure(res.pick, !!res.strong);
    logChase({ at: now, m: res.market, px0: price, stopPct: sz.stopPct, targetPct: sz.targetPct, rt: J.roundTrip(this.cfg, res.market, res.spNow ?? res.pick.book?.spreadPct), f, d, tags: chaseCode(tags), ...(sure ? { sure } : {}), outcome: g.on ? 'wait' : 'shadow' });
    if (!g.on) { this.log(`🪝 추격 매수 대기 안 씀 (${g.why}) → 예전 그대로`); return false; }
    const dd = Math.max(d, autDip || 0), px = price * (1 - dd / 100);
    p.dip = { since: now, d: dd, px, until: now + CHASE.waitMin * 60e3, chase: 1, f, ...(autDip ? { aut: autDip } : {}) };
    this.save();
    this.ui.say('SIM', `🪝 ${res.name}: 이미 많이 오른 뒤라 바로 안 사고 ${dd}% 아래 ${(+px.toPrecision(6)).toLocaleString()}원에 오면 삽니다 (${CHASE.waitMin}분).${autDip ? ` 🔬 부검 규칙(${autDip}%)과 겹쳐 더 깊은 값 하나로.` : ''}`);
    return true;
  },
  // 🪝 ⏱ 회의 중 오른 코인 대기와 겹칠 때: 짝은 남기고(⏱ 작전 id 로 이음) 켜졌으면 추격 대기 값 { px, d, f } (아니면 null → ⏱ 그대로)
  chaseDrift(res, px, g, id, now = Date.now()) {
    const tags = chaseTags(J.sitTags(res.pick));
    if (!tags.length || this.cfg.chaseWait === false || !(this.autoOn || this.scalpAuto)) return null;
    const gt = chaseGate(this.cfg, now), f = gt.f ?? CHASE.f0, d = chaseDepth(f, g.stopPct), sure = chaseSure(res.pick, !!res.strong);
    logChase({ at: now, m: res.market, px0: px, stopPct: g.stopPct, targetPct: g.targetPct, rt: J.roundTrip(this.cfg, res.market, res.spNow ?? res.pick.book?.spreadPct), f, d, tags: chaseCode(tags), ...(sure ? { sure } : {}), outcome: gt.on ? 'wait' : 'shadow', dw: id });
    return gt.on ? { px: px * (1 - d / 100), d, f } : null;
  },
  // ⏳ 확인 매수: 10초마다 1분봉·시세로 사거나 취소
  async checkConfirm(now = Date.now()) {
    const p = this.st.pending, c = p?.confirm;
    if (!c) return null;
    const [r1, ts] = await Promise.all([this.api.candles(p.market, 1, 6), this.api.ticker(p.market)]);
    const price = +(Array.isArray(ts) ? ts[0] : null)?.trade_price; // 🧯 v228.133
    if (!price) return null;
    const s = confirmStep(c, normCandles(r1), price, now);
    if (!s.act) return null;
    logConfirm({ at: c.since, m: p.market, name: p.name, px0: c.px0, stopPct: p.stopPct, targetPct: p.targetPct, outcome: s.act, buyAt: now, buyPx: price, why: s.why });
    if (s.act === 'cancel') {
      this.closeAsk(null, '확인 매수 취소');
      if (!p.meet) J.addOutcome('confirm'); // 회의에서 바로 온 대기는 closeAsk 가 셈
      this.ui.say('SIM', `⏳ ${p.name} 확인 매수 취소: ${s.why}. 사지 않습니다 (바로 샀다면 어땠을지 1시간 뒤 채점).`);
      return 'cancel';
    }
    delete p.confirm; p.cfw = 1; p.price = price; this.save(); // cfw: 확인 대기로 삼 (💱 매수호가 대기 안 씀)
    this.ui.say('SIM', `⏳ ${p.name} 확인됐어요 (${s.why}). 삽니다.`);
    await this.approve(this.autoOn ? '자동 승인 (오토 모드)' : '자동 승인 (스캘핑)');
    return 'buy';
  },
  // 그림자 채점 (5분마다, 공개 1분봉 · 0원): 확인 매수 vs 바로 샀다면 · 본전 보호 0.5R~1R
  async shadowScore(now = Date.now()) {
    const rt = roundTripPct(this.cfg);
    await this.upGateScore(now).catch(() => {});
    try { ubDaily(undefined, rt, now); } catch { /* 🧾 체결 쏠림 U 증명 확인 (하루 한 번 · 카드에만) */ }
    await this.surgeScore(now).catch(() => {}); // 🔧 v228.181 앞으로: 아래 1분봉 채점 하나가 실패해도(던짐) 🎯 놓친 급등 나누기는 돔 (예전엔 뒤라서 같이 멈춤 → 🔬 은호 놓친 이유 '확인 중')
    for (const e of confirmDue(now).slice(0, PAIR_GRADE.perRun)) { // 🧪 v228.92 3 → 5
      const bars = normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3))));
      saveConfirmScore(e.at, e.m, scoreConfirm(e, bars, rt));
    }
    const dd = driftDue(now).slice(0, PAIR_GRADE.perRun), cd = chaseDue(now).slice(0, PAIR_GRADE.perRun), md = this.cfg.mode === 'live' ? 'live' : this.cfg.mode === 'hand' ? 'hand' : 'dry';
    const dB = dd.length || cd.length ? costBias(J.trades().filter(t => (t.mode || 'dry') === md), rt, { fee2: 2 * this.cfg.feePct, rtOf: (m, sp) => J.roundTrip(this.cfg, m, sp) }) : 0; // 👻 유령과 같은 재시뮬 보정
    for (const e of dd) { // ⏱ 기다린 결과 vs 오른 값에 바로 샀다면 (같은 1분봉)
      const bars = normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3))));
      saveDriftScore(e.at, e.m, scoreDrift(e, bars, rt, dB));
    }
    for (const e of cd) { // 🪝 바로 샀다면 vs 깊이마다 기다렸다면 (같은 1분봉 · 같은 재시뮬 · 같은 보정)
      const bars = normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3))));
      saveChaseScore(e.at, e.m, scoreChase(e, bars, rt, dB));
    }
    await this.waitScore(now, rt, dB, dd.length || cd.length); // ⏳ 대기 작전 짝 채점
    await this.zoScore?.(now).catch(() => {}); // 🧑‍⚖️ v191 ⏱ 성안 타이밍 그림자 채점 (1분봉 최대 2번)
    try { this.zoNotice?.(now); } catch { /* 📣 하루 한 번 (자동으로 안 바꿈) */ } // 🎯 놓친 급등 나누기 · 그때 샀다면 (측정만 · 1분봉 최대 3번)
    for (const d of duelDue(now).slice(0, 3)) {
      const cache = {}, to = kstTo(Math.min(now, d.at + 130 * 60e3));
      for (const m of new Set([d.top, d.ai].filter(Boolean))) cache[m] = normCandles(await this.api.candles(m, 1, 200, to));
      saveDuel(d.at, scoreDuel(d, m => cache[m], rt), now);
    }
    // 🔧 성안 자동 조정 자료: 끝난 거래마다 손절·목표 배수 9가지를 1분봉으로 다시 돌림 (성안 코드 계획 그대로 산 거래만: 계획 때 배수 kn 이 있고 손절·목표가 계획과 같음)
    const haveX = exitSims();
    //  본전 보호처럼 산 뒤 60분치 1분봉이 다 생긴 뒤에 (일찍 끝난 거래가 'x'로 버려지고 오래 간 거래만 남던 것) · 예전 일정의 'x'는 16시간 안이면 다시 · 새 실패는 { x: 1 }로 끝
    const todoX = J.trades().filter(t => t.opened && t.mode !== 'hand' && knOf(t) && (!haveX[t.at + t.market] || haveX[t.at + t.market] === 'x') && now - Date.parse(t.opened) >= (SCALP.maxMin + 2) * 60e3 && now - Date.parse(t.opened) <= BE.maxAgeMin * 60e3).slice(-3);
    for (const t of todoX) {
      const bars = normCandles(await this.api.candles(t.market, 1, 200, kstTo(Math.min(now, Date.parse(t.opened) + 130 * 60e3))));
      saveExitSim(t.at + t.market, exitSimFor(t, bars, rt, beTuneFor(this.cfg).r) || { x: 1 });
    }
    // 🛟 본전 보호 재시뮬: 산 뒤 60분치 1분봉이 다 생긴 뒤에 (일찍 끝난 거래를 몇 분치 봉으로 계산하거나 'x'로 버리지 않게)
    const have = beSims(), tl = J.trades(), bo = this.cfg.bePlus !== false ? { ov: J.stopOvX(this.cfg, tl), bl: J.beLevel(this.cfg, tl), slip: this.cfg.slippagePct } : {}; // 🛟 BE+ 켬: 손절 매도가 밀린 만큼(ov) · 지금 선 vs BE+ 선 짝(bl)
    const todo = tl.filter(t => t.opened && t.mode !== 'hand' && t.stopPct0 && !beDone(have[t.at + t.market]) && now - Date.parse(t.at) > 2 * 60e3 && now - Date.parse(t.opened) >= (SCALP.maxMin + 2) * 60e3 && now - Date.parse(t.opened) <= BE.maxAgeMin * 60e3).slice(-PAIR_GRADE.perRun); // 🧪 v228.92 3 → 5 (🛟 은 예전처럼 최근 거래부터 · 결과와 무관한 순서 · 확인·⏱·🪝·🔓 는 오래된 것부터)
    for (const t of todo) {
      const bars = normCandles(await this.api.candles(t.market, 1, 200, kstTo(Math.min(now, Date.parse(t.opened) + 130 * 60e3))));
      saveBeSim(t.at + t.market, beSimFor(t, bars, rt, bo) || 'x');
    }
    // 🛟 BE+ 관문: 새 짝·새 거래마다 다시 봄 (본전 손절 실전 확인이 나쁘면 여기서 3일 쉼 시작) · 켜짐/꺼짐이 바뀌면 한 줄
    const bg = bePlusGate(this.cfg, tl, beSims(), now);
    if (this.bpOn != null && bg.on !== this.bpOn) this.ui.say('SIM', `🛟 정직한 본전선(BE+) ${bg.on ? '켬' : '끔'}: ${bg.why}`);
    this.bpOn = bg.on;
  },
  // ⏳ 대기 작전 짝 채점 (끝나고 65분 뒤 · 3개씩): 바로 샀다면 vs 절반·끝까지 기다렸다면 (같은 1분봉 · 🪝 짝과 같은 재시뮬·실제 비용·보정)
  //  하나가 실패해도 나머지 채점은 계속 · ⏳ 깊이 자동 조정이 켜지거나 꺼지면 한 줄
  async waitScore(now, rt, dB, haveB) {
    const wd = waitDue(now).slice(0, WS.perRun);
    if (!wd.length) return 0;
    const md = this.cfg.mode === 'live' ? 'live' : this.cfg.mode === 'hand' ? 'hand' : 'dry';
    const bias = haveB ? dB : costBias(J.trades().filter(t => (t.mode || 'dry') === md), rt, { fee2: 2 * this.cfg.feePct, rtOf: (m, sp) => J.roundTrip(this.cfg, m, sp) });
    let n = 0;
    for (const e of wd) {
      try { saveWaitScore(e.id, scoreWait(e, normCandles(await this.api.candles(e.m, 1, 200, kstTo(waitTo(e, now)))), rt, bias), now); n++; } catch { /* 다음에 다시 (16시간 안) */ }
    }
    const g = waitTune(this.cfg, undefined, now);
    if (this.wtOn != null && g.on !== this.wtOn) this.ui.say('SIM', `⏳ 대기 가격 자동 조정 ${g.on ? '켬: 회의 눌림 작전을 절반 깊이로' : '끔: 끝까지 기다림'} (${g.why})`);
    this.wtOn = g.on;
    return n;
  },
  // 🚧 업비트 선행 문턱 (시완, 0원): 회의 전에 늦었거나 질 확률 높은 신호는 거름. 통과·막힘 모두 30분 뒤 채점
  async upbitGate(ev, now = Date.now()) {
    if (this.cfg.upGate === false) return true;
    const f = ev.focus[0], m = f.market;
    try {
      if (ev.kind === 'upbit') this.ubtKick?.(m, now); // 🧾 업비트 체결 쏠림: 받기 시작만 (기다리지 않음 · 기록용)
      const [r1, r5, ob, fake] = await Promise.all([this.api.candles(m, 1, 120), this.api.candles(m, 5, 40), this.api.orderbook([m]).catch(() => []), fakeBreakout(this.api, m, now)]);
      const c1 = normCandles(r1), c5 = normCandles(r5);
      const bn = ev.kind === 'binance', src = bn ? this.bn : this.up;
      const g = upGateCheck({ lead: f.lead, fade: src?.fade(m, now), sf: scalpFeatures(c1, c5, now), c1, book: bookImbalance((ob || [])[0]), fake, rtPct: roundTripPct(this.cfg), kind: ev.kind, lim: gateLimits(undefined, roundTripPct(this.cfg), ev.kind) });
      const px = c1.at(-1)?.close || null;
      const ub = this.ubtRowOf?.(m, now) || null; // 🧾 업비트 체결 쏠림 (30초 안 값 · 없으면 도착할 때 채움) — 문턱 판단엔 안 씀
      logUpGate({ at: now, kind: ev.kind, m, name: f.name, px, ok: g.ok, tags: g.why.map(reasonTag), why: g.why, info: g.info, ...(f.w ? { w: 1 } : {}), ...(ub ? { ub } : {}) }); // 📡 w: 넓힌 감시에서만 본 코인
      if (!ub) this.ubtLate?.(now, m);
      if (g.ok) { f.gate = g.info; return true; }
      const msg = `🚧 ${f.name} ${bn ? '바이낸스' : '업비트'} 신호, 문턱에서 막았어요: ${g.why.join(' · ')}. 회의 안 엽니다 (30분 뒤 맞았는지 채점).`;
      if (now - (this.upGateSaid || 0) > 5 * 60e3) { this.upGateSaid = now; this.ui.say('SIM', msg); } else this.log(msg);
      return false;
    } catch (e) { this.log(`${ev.kind === 'binance' ? '바이낸스' : '업비트'} 문턱 확인 실패(${e.message}) → 그대로 회의`); return true; }
  },
  // 🚧 박스 돌파 회의도 같은 문턱 (과열 RSI 75 · 노이즈 손절 · 호가·매도벽). 가짜 돌파는 위에서 하준이 이미 거름
  async boGate(c, now = Date.now()) {
    try {
      const [r1, r5, ob] = await Promise.all([this.api.candles(c.m, 1, 120), this.api.candles(c.m, 5, 40), this.api.orderbook([c.m]).catch(() => [])]);
      const c1 = normCandles(r1), c5 = normCandles(r5);
      const g = upGateCheck({ kind: 'breakout', sf: scalpFeatures(c1, c5, now), c1, book: bookImbalance((ob || [])[0]), rtPct: roundTripPct(this.cfg), lim: gateLimits(undefined, roundTripPct(this.cfg), 'breakout') });
      logUpGate({ at: now, kind: 'breakout', m: c.m, name: c.name, px: c1.at(-1)?.close || null, ok: g.ok, tags: g.why.map(reasonTag), why: g.why, info: g.info });
      if (g.ok) return true;
      const msg = `🚧 ${c.name} 박스 돌파, 문턱에서 막았어요: ${g.why.join(' · ')}. 회의 안 엽니다 (30분 뒤 맞았는지 채점).`;
      if (now - (this.upGateSaid || 0) > 5 * 60e3) { this.upGateSaid = now; this.ui.say('SIM', msg); } else this.log(msg);
      return false;
    } catch (e) { this.log(`박스 돌파 문턱 확인 실패(${e.message}) → 그대로 회의`); return true; }
  },
  async upGateScore(now = Date.now()) {
    let n = 0;
    for (const e of dueUpGate(now).slice(0, UG_GRADE.perRun)) { // 🧪 v228.92 5 → 12 (표본 더 빨리 · 기준 그대로) // 정확히 30분 뒤 1분봉 (폰이 꺼져 있었어도 그 시각으로)
      const bars = normCandles(await this.api.candles(e.m, 1, 20, kstTo(Math.min(now, e.at + 40 * 60e3))));
      if (scoreUpGateOne(e.at, e.m, bars, now)) n++;
    }
    return n;
  },
  // 📚 매도 복기 회의: 지난 복기 뒤 새 거래가 3개 이상(또는 마지막 거래 뒤 2시간)이면 승우가 전체 누적 통계로 직원 수칙을 고침 (AI 1번)
  // 🔧 거래 3번마다 코드 직원 기준 숫자 자동 조정 (AI 0원)
  tuneMaybe(now = Date.now()) {
    if (this.cfg.codeCrew === false || this.cfg.autoTune === false) return null;
    const ch = runTune(J.preds(), J.trades().filter(t => t.mode !== 'hand').length, now);
    if (ch?.length) this.ui.say('SIM', `🔧 코드 직원 자동 조정: ${ch.map(c => `${WHO_KO[c.who] || c.who} ${c.why}`).join(' / ')}`);
    return ch;
  },
  async reviewMaybe(now = Date.now()) {
    if (this.cfg.review === false || this.reviewing || !this.llm.ready || this.st.credit || aiSideOut(this.st.day, this.cfg)) return null; // 🔧 v199 곁 일 몫
    this.reviewing = true;
    try {
      const r = await runReview(this.llm, { today: this.ph().kst.date, now });
      if (!r) return null;
      if (r.skipped) { this.log(`📚 복기: 새 거래 ${r.n}건 · ${r.summary}`, 'ACE'); return r; } // 💤 승우 안 부름: 채팅엔 안 띄움
      const KO = { add: '✅ 적용', watch: '👀 관찰 중', drop: '🗑 내림', reject: '✗ 버림' };
      const lines = [...r.applied.map(([k, x, why]) => `${KO[k]} ${nameOf(x.agent)}: ${x.text}${why && k !== 'drop' ? ` (${why})` : ''}`), ...r.dropped.map(x => `🗑 ${nameOf(x.agent)}: ${x.text} (${x.droppedWhy})`)];
      this.ui.say('ACE', `📚 복기 회의 (거래 ${r.n}건 + 전체 누적 기록): ${r.summary}${lines.length ? '\n' + lines.join('\n') : ' 수칙은 그대로.'}`);
      return r;
    } catch (e) { if (isCreditErr(e)) this.creditOut(); throw e; }
    finally { this.reviewing = false; }
  },
};
