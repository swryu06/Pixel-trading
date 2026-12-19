// 사무실 운영: 시간표 확인 → 보유 감시 → 분석 → 제안 → 대표님 승인 → 주문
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
import { entryBlock, sizePlan, checkExit, roundTripPct, protectBlock, coinProtect } from './risk.js';
import { Broker } from './broker.js';
import { SCALP, isScalp, breakoutNow, HOT_MULT } from './sim.js';
import { normCandles } from './ta.js';
import { readTape, fakeBreakout } from './tape.js';
import { UPBIT, UpbitLead, upGet, parseNotices, KIND_WORD, marketEvents } from './upbit.js';
import * as J from './journal.js';
import * as S from './store.js';
import { CircuitBreaker, openQuestion, waitsOnHuman } from '../vendor/upstream.mjs';
import { registerSecrets } from './redact.js';
import { gateState, applyGate } from './meetgate.js';
import { needConfirm, confirmStep, logConfirm, confirmOff, confirmDue, scoreConfirm, saveConfirmScore, CONFIRM, beTune, beSims, beSimFor, saveBeSim, BE, kstTo } from './entry.js';
import { upGateCheck, logUpGate, dueUpGate, scoreUpGateOne, reasonTag } from './upgate.js';
import { scalpFeatures } from './ta.js';
import { duelOf, logDuel, duelDue, scoreDuel, saveDuel } from './duel.js';
export const MIN_HOLD_MIN = 30; // 이보다 짧게 들고 가야 하면 회의 안 함 (기본 '반납 60분 전 신규 금지 · 30분 전 정리'와 같은 선)
export const PROBE_MULT = 0.25; // 맛보기 매수 크기 (평소 대비)
// ➕ 가진 코인 추가 매수: 회의가 다시 BUY 면 더 삼. 물타기(손실 중 추가)는 안 함. 한 코인 합계는 maxPositionPct 안
export const ADD = { maxDipPct: 0.2, half: 0.5 };
// ⏱ 타이밍 맛보기: 점수가 압도적인데 보류 이유가 타이밍(바로 위 저항·꼭대기 추격)뿐이면 기다리지 말고 맛보기 크기로 지금 일부
export const TIMING = new Set(['resistance', 'chasing_top']);
// 성안이 대기 작전에 적은 손절·목표를 실제 체결가 기준 비율로 옮김 (말이 안 되면 null → 시뮬 손절·목표)
export const REFLECT_POLL_MS = 3 * 60e3;
// 🪃 눌림 반등 확인: 기다리던 가격에 닿으면 표시 → 바닥(가장 낮은 가격)에서 max(0.15%, ATR×0.3) 오르면 삼.
//  닿은 뒤 10분 안에 반등이 없거나, 진입가 아래로 ATR×1.5 넘게 밀리면(떨어지는 칼) 접음. 진입가보다 0.3% 넘게 올라가 버리면 추격 안 함
export const BOUNCE = { minPct: 0.15, atrX: 0.3, maxMin: 10, maxAbovePct: 0.3 };
export const bounceNeed = w => +Math.max(BOUNCE.minPct, BOUNCE.atrX * (w.atrPct || 0.4)).toFixed(2);
export function bounceStep(w, p, now = Date.now()) {
  if (!w.touch) {
    if (p > w.entry) return 'wait';
    if (p < w.entry * (1 - 1.5 * (w.atrPct || 0.4) / 100)) return 'knife';
    w.touch = { at: now, low: p };
    return 'touch';
  }
  w.touch.low = Math.min(w.touch.low, p);
  if (w.touch.low < w.entry * (1 - 1.5 * (w.atrPct || 0.4) / 100)) return 'knife';
  if (p >= w.touch.low * (1 + bounceNeed(w) / 100)) return p > w.entry * (1 + BOUNCE.maxAbovePct / 100) ? 'late' : 'buy';
  if (now - w.touch.at > BOUNCE.maxMin * 60e3) return 'timeout';
  return 'wait';
}
// 💤 조용한 시장 (코드 판단, AI 0원): 최근 1시간 BTC가 0.5% 안에서만 움직였고 지난 회의에 기준 넘는 후보가 없었음
//  → 정기 회의 간격 2배, 헌재·영민 분석 재사용 60분. 급등 감지(앞당긴 회의)·지금 분석 버튼은 그대로
// 💳 충전금 부족이면 회의를 쉬고, 30분마다 한 번만 다시 시도 (충전되면 바로 정상). '지금 분석'은 언제든 바로 시도
export const CREDIT = { retryMin: 30 };
export const CALM = { btcRangePct: 0.5, needMin: 50, every: 2, reuseMin: 60 };
export function calmOf(btcHist, lastMeet, now = Date.now()) {
  const h = (btcHist || []).filter(([t]) => now - t <= 60 * 60e3);
  if (!h.length || now - h[0][0] < CALM.needMin * 60e3) return null;
  const ps = h.map(x => x[1]), range = (Math.max(...ps) / Math.min(...ps) - 1) * 100;
  if (range >= CALM.btcRangePct) return null;
  if (lastMeet && (lastMeet.decision === 'BUY' || (lastMeet.top != null && lastMeet.need != null && lastMeet.top >= lastMeet.need))) return null;
  return { range: +range.toFixed(2) };
}
// 🔁 같은 코인 연속 회의 막기: 30분 안에 회의에서 사지 않기로 한 코인이 가격이 max(0.5%, ATR 절반) 안이면 후보에서 뺌
export const NO_AGAIN_MIN = 30;
export function recentlyNo(rec, p, now = Date.now()) {
  const r = rec?.[p.market];
  if (!r || now - r.at > NO_AGAIN_MIN * 60e3 || !(r.px > 0)) return false;
  return Math.abs(p.ticker.price / r.px - 1) * 100 < Math.max(0.5, (p.f?.atrPct || r.atr || 1) / 2);
}
export function waitPlan(w, px) {
  const e = w?.entry, s = w?.plan?.stop_price, g = w?.plan?.target_price;
  if (!(e > 0 && px > 0 && s > 0 && g > 0)) return null;
  const sp = (1 - s / e) * 100, tp = (g / e - 1) * 100;
  if (!(sp >= 0.1 && sp <= 3 && tp >= sp)) return null;
  return { stop_price: px * (1 - sp / 100), target_price: px * (1 + tp / 100) };
}
export function timingOnly(r) {
  if (!r?.strong || r.decision === 'BUY') return false;
  const j = r.reason === 'zen' ? r.zen : r.reason === 'ace' ? r.ace : null;
  const v = r.reason === 'zen' ? j?.verdict : j?.decision;
  const codes = j?.risk_codes || [];
  return v === 'HOLD' && codes.length > 0 && codes.every(c => TIMING.has(c));
}
// ⚡ 스캘핑 감시: 1분 시세를 75분 보관, 20분 넘게 쌓이면 최근 1시간 거래대금을 씀, 박스 돌파 확인은 1분에 5개까지
export const HOT = { keepMin: 75, minMin: 20, checks: 5 };
// ⏱ 늦은 신호 금지: 회의가 본 가격에서 10분 넘게 지났거나 1% 넘게 움직였으면 사지 않음 (올랐으면 회의 가격까지 눌림 대기)
export const LATE = { maxMin: 10, maxMovePct: 1, waitMin: 20 };
export const BO_BAD_MULT = 0.5;
// 📉 BTC 급락 필터 (⚡스캘핑): 1분 시세 기준 BTC가 15분 사이 -0.7% 이하면 새로 안 삼. 급락이 시작되면 보유 코인 손절선을 남은 거리의 절반만큼 당김
// 🚩 선발대 매수 (⚡스캘핑·자동 매수일 때): 회의 점수가 기준+1.5 이상 + 하준 체결이 사는 쪽(시장가 매수 70%↑, 속도 1.5배↑)이면
//  토론 전에 평소 크기의 1/4을 먼저 삼. 회의 결과: 매수 → 나머지를 채움 · 회피 → 바로 팖 · 그 밖 → 1/4만 스캘핑 규칙대로
export const SCOUT = { buyPct: 70, paceX: 1.5, size: 0.25, maxMovePct: 1 };
export const BTC_GUARD = { dropPct: -0.7, winMin: 15, minSpanMin: 10, tighten: 0.5 }; // 지난 약 3일 박스 돌파 성적이 마이너스면 돌파 매수 크기 절반

// Munder Difflin 서킷 브레이커 단계 → 회사 행동
//  steering(주의): 분석 간격 2배 · constrained(제한): 신규 매수 중단 · stopped(정지, 설정 시): 긴급정지
const BREAKER_WORD = { healthy: '정상', steering: '주의', constrained: '매수 중단', stopped: '정지' };
const CAUSE_WORD = { repeat_loop: '같은 주문이 반복 거절됨', spend: 'AI 비용 한도 초과', no_progress: '진척 없음', other: '오류가 연달아 남' };

const uid = () => Math.random().toString(36).slice(2, 10);
// ⚡ 스캘핑 크기 배수: 변동성 날씨(맑음 1 · 흐림 0.75 · 폭풍 0.5) × 급등 후보(24시간 상위가 아님) 0.5 × 돌파 성적이 마이너스인 돌파 매수 0.5
export function scalpMult(pick) {
  const why = [];
  const w = pick?.sim?.weather;
  let m = w?.mult ?? 1;
  if (w && w.mult < 1) why.push(`변동성 ${w.word}(최근 1시간 흔들림이 지난 ${Math.round(w.hours / 24 * 10) / 10}일 중 상위 ${100 - w.pctile}%)`);
  if (pick?.hot) { m *= HOT_MULT; why.push('거래대금 상위 20위 밖 급등 코인'); }
  const bo = pick?.sim?.breakout, st = pick?.boStats;
  if (bo && !bo.late && st?.enough && st.avg < 0) { m *= BO_BAD_MULT; why.push(`최근 박스 돌파 성적 ${st.avg}% (${st.n}번)`); }
  return { mult: m, why };
}

export const MODE_LABEL = { dry: '가상', live: '실전', hand: '직접' };
export const EXIT_LABEL = { stop: '손절', target: '익절', partial: '절반 익절', trailstop: '추적 익절', time: '시간 손절', warning: '유의 종목 정리', upwarning: '업비트 공지 정리', scoutavoid: '선발대 회수 (회의 회피)', cutoff: '반납 전 정리', manual: '수동 매도', autoend: '오토 종료 정리', scalptime: '20분 점검 정리', scalpmax: '60분 정리', meetsell: '매도 회의 정리', meethalf: '매도 회의 절반' };

// 지난 회의 뒤로 바뀐 게 없나: 같은 후보, 가격이 각각 max(0.5%, ATR 절반) 안, 사지 않기로 했던 회의, 분석 간격 3번 안
export function unchanged(prev, snap, everyMin, now = Date.now()) {
  if (!prev || prev.decision === 'BUY' || !snap.picks?.length || now - prev.at > 3 * everyMin * 60e3) return false;
  const was = new Map(prev.picks.map(p => [p.m, p]));
  if (snap.picks.length !== prev.picks.length || snap.picks.some(p => !was.has(p.market))) return false;
  return snap.picks.every(p => { const w = was.get(p.market); return Math.abs(p.ticker.price / w.px - 1) * 100 < Math.max(0.5, (p.f?.atrPct || w.atr || 1) / 2); });
}

export class Engine {
  constructor(ui) {
    this.ui = ui; this.busy = false; this.timer = null; this.prices = {};
    this.usage = { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 };
    this.breaker = new CircuitBreaker(() => ({
      enabled: true, hardStop: !!this.cfg.breakerHardStop,
      errorStormLimit: 3, repeatedToolLimit: 3, tokenVelocityPerMin: 400_000,
      costCapUsd: this.cfg.aiDailyBudgetKRW / this.cfg.usdKrw,
    }));
    this.reload();
  }
  get brakeLevel() { return this.breaker.levelFor('FIRM'); }
  fail(e) { this.breaker.recordError('FIRM'); return e; }
  reload() {
    this.cfg = S.settings();
    this.st = S.state();
    this.api = bithumbFor(this.cfg);
    this.llm = new AI({ claudeKey: this.cfg.claudeKey, model: this.cfg.model, agentModels: { ...S.DEFAULT_SETTINGS.agentModels, ...this.cfg.agentModels }, seenStore: { load: () => S.load('cacheSeen', {}), save: m => S.save('cacheSeen', m) }, onCost: (usd, u, who) => {
      this.creditBack(); // AI 호출이 됐으면 충전된 것
      this.st.day.aiKRW += usd * this.cfg.usdKrw;
      J.addCost(this.ph().kst.date, who, usd * this.cfg.usdKrw);
      J.addCache(this.ph().kst.date, who, u, usd * this.cfg.usdKrw, usd);
      for (const [k, f] of [['input', 'input_tokens'], ['output', 'output_tokens'], ['cacheRead', 'cache_read_input_tokens'], ['cacheCreation', 'cache_creation_input_tokens']]) this.usage[k] += u?.[f] || 0;
      this.save();
    } });
    registerSecrets([this.cfg.bithumbKey, this.cfg.bithumbSecret, this.cfg.claudeKey, this.cfg.relayKey]);
    this.broker = new Broker(this.api, this.cfg);
  }
  save() { S.saveState(this.st); this.ui.render(this); }
  ph() { return phase(this.cfg.schedule); }
  // 임시 근무: 정규 시간이 아니어도 폰을 쓸 수 있을 때
  startExtra(untilHM) {
    this.cfg.schedule = addExtra(this.cfg.schedule, untilHM); S.save('settings', this.cfg);
    this.ui.say('ACE', `임시 근무 시작! ${toHM(this.ph().end)}까지 일합니다. 반납 ${this.cfg.schedule.flattenMin}분 전에 모두 팝니다.`);
    this.ui.render(this);
  }
  // ── 오토 모드: 결재 없이 자동 매수. 손절·한도 같은 코드 안전장치는 그대로.
  get autoOn() { return !!this.st.auto?.on; }
  startAuto({ coins = [], maxBuys = null, untilMs = null, minConf = this.cfg.minConfidence, sellAtEnd = false }) {
    if (this.st.kill) throw new Error('긴급정지 중에는 오토 모드를 켤 수 없습니다');
    if (!this.llm.ready) throw new Error('설정에서 Claude 키를 먼저 넣어 주세요');
    if (this.cfg.mode === 'hand') throw new Error('직접 주문 모드에서는 대표님이 빗썸 앱에서 주문하셔야 해서 오토 모드를 쓸 수 없습니다');
    if (untilMs && untilMs <= Date.now()) throw new Error('종료 시각이 지금보다 늦어야 합니다');
    // 쉬는 시간인데 종료 시각을 정했으면 그때까지 임시 근무도 같이 켬
    if (this.ph().phase === 'off' && untilMs) {
      const hm = new Date(untilMs).toLocaleTimeString('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      const sameDay = new Date(untilMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }) === this.ph().kst.date;
      this.cfg.schedule = addExtra(this.cfg.schedule, sameDay ? hm : '23:59'); S.save('settings', this.cfg);
    }
    this.st.auto = { on: true, coins: coins.map(c => c.toUpperCase()), maxBuys, bought: 0, untilMs, minConf, sellAtEnd: !!(untilMs && sellAtEnd), startedAt: Date.now() };
    this.st.lastCycle = 0; // 바로 분석 시작
    this.save();
    const lim = maxBuys ? `${maxBuys}번` : `하루 한도(${this.cfg.maxTradesPerDay}번)까지`;
    const end = untilMs ? `, ${new Date(untilMs).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}에 종료${this.st.auto.sellAtEnd ? '하고 보유 코인을 모두 팝니다' : ''}` : '';
    this.ui.say('ACE', `⚡ 오토 모드 시작! ${coins.length ? coins.join('·') : '전체 후보'} 대상, 확신 ${minConf} 이상이면 결재 없이 삽니다. 매수 ${lim}${end}.`);
    this.ui.render(this);
  }
  stopAuto(why = '대표님이 멈춤') {
    if (!this.st.auto?.on) return;
    const sell = why === '종료 시각' && this.st.auto.sellAtEnd;
    this.st.auto.on = false; this.st.auto.endedAt = Date.now(); this.st.auto.why = why; this.save();
    this.ui.say('ACE', sell ? `오토 모드를 끝냅니다 (${why}). 약속대로 보유 코인을 모두 팝니다.` : `오토 모드를 끝냅니다 (${why}). 보유 코인은 손절·익절·정리 규칙대로 계속 관리합니다.`);
    this.ui.autoStopped?.(why, sell);
    this.ui.render(this);
    return sell;
  }
  // 보유 코인 전부 시장가로 팔기 (오토 종료 정리). 결재 대기 카드도 닫음. 다 팔았으면 true
  async sellAll(why = 'autoend') {
    if (this.st.pending) this.closeAsk(null, '오토 종료');
    const ps = [...this.st.positions];
    if (ps.length) {
      const ts = await this.api.ticker(ps.map(p => p.market)).catch(() => []);
      for (const t of ts) this.prices[t.market] = +t.trade_price;
      for (const pos of ps) await this.close(pos, why, this.prices[pos.market] || pos.entry).catch(e => this.log(`${pos.name} 정리 실패: ${e.message}`));
    }
    const left = this.st.positions.length;
    this.ui.say('WATCH', left ? `⚠ ${left}개를 아직 못 팔았습니다. 손절·익절 감시는 계속합니다.` : ps.length ? `오토 종료: ${ps.length}개 모두 정리했습니다. 오늘 일은 여기까지예요.` : '오토 종료: 보유 코인이 없어 정리할 게 없습니다.');
    this.ui.autoDone?.(left === 0);
    return left === 0;
  }
  stopExtra() {
    this.cfg.schedule = endExtra(this.cfg.schedule); S.save('settings', this.cfg);
    this.ui.say('ACE', '임시 근무를 끝냅니다. 보유 코인이 있으면 바로 정리합니다.');
    this.ui.render(this);
  }
  log(text, who = 'SYS') { this.ui.log(who, text); }

  equity() {
    const cash = this.st.cash ?? this.cfg.capitalKRW;
    const held = this.st.positions.reduce((s, p) => s + p.qty * (this.prices[p.market] || p.entry), 0);
    return this.cfg.mode !== 'dry' ? this.cfg.capitalKRW + this.unrealized() + this.st.day.realized : cash + held;
  }
  unrealized() { return this.st.positions.reduce((s, p) => s + (p.qty * (this.prices[p.market] || p.entry) * (1 - this.cfg.feePct / 100) - p.cost), 0); }

  rollDay() {
    const d = this.ph().kst.date;
    if (this.st.day.date !== d) {
      this.st.day = { date: d, trades: 0, realized: 0, aiKRW: 0, startEquity: this.equity(), blocked: '' };
      this.save();
    }
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick().catch(e => this.log(`오류: ${this.fail(e).message}`)), 5000);
    this.tick().catch(e => this.log(`오류: ${this.fail(e).message}`));
    this.lastScore = Date.now();
    this.scoreNow(true);
  }
  // 예측 채점은 한 번에 하나만 (설정 저장으로 엔진이 다시 켜질 때 두 번 채점·두 번 알림 나던 것 방지)
  scoreNow(say) {
    if (this.scoring) return this.scoring;
    this.scoring = J.scorePredictions(this.api, this.cfg).then(n => { if (n && say) this.log(`예측 ${n}건을 실제 가격으로 채점했습니다`); this.checkPromotions(); })
      .catch(() => {}).finally(() => { this.scoring = null; });
    return this.scoring;
  }
  // 직급이 오르면 축하, 내려가면 알림
  checkPromotions() {
    const now = J.levels(), before = S.load('levels', {});
    for (const [a, x] of Object.entries(now)) {
      const b = before[a]?.lv || 1;
      if (x.lv > b) { this.ui.say(a, `🎉 ${J.TITLES[x.lv]}(으)로 승진했습니다! 최근 적중률 ${x.hit}% (${x.n}건)`); this.ui.fx('win'); }
      else if (x.lv < b) this.ui.say(a, `${J.TITLES[x.lv]}(으)로 내려갔습니다… 최근 적중률 ${x.hit}%. 더 신중하게 보겠습니다.`);
    }
    S.save('levels', now);
    this.ui.levels?.(now);
  }
  stop() { clearInterval(this.timer); this.timer = null; }

  brakeTick() {
    const sample = { agentId: 'FIRM', sessionId: this.st.day.date, ts: Date.now(), ...this.usage, model: this.cfg.model, usd: this.st.day.aiKRW / this.cfg.usdKrw };
    const [d] = this.breaker.tick([{ agentId: 'FIRM', sample, progressing: true }], Date.now());
    if (d.changed) {
      const why = d.state.cause ? CAUSE_WORD[d.state.cause] : '신호가 가라앉음';
      this.ui.say('GUARD', `서킷 브레이커 ${BREAKER_WORD[d.state.level]} 단계 (${why})`);
      if (d.state.level === 'stopped' && !this.st.kill) { this.st.kill = true; this.save(); }
    }
    this.st.brake = d.state.level;
  }

  // 📦 교훈 쓰기: Batch(반값)로 보내 두고 몇 분 뒤 받아 기록. Batch가 안 되면(연결 등) 바로 호출
  async reflectLater(trade, info) {
    if (this.cfg.reflectBatch !== false && this.llm.batchSubmit) {
      try {
        const batchId = await this.llm.batchSubmit([{ id: 'r' + Date.now().toString(36), ...reflectReq(trade) }]);
        S.append('reflectQ', { batchId, at: Date.now(), info });
        return 'batch';
      } catch { /* 바로 호출로 */ }
    }
    this.applyReflect(await reflect(this.llm, trade), info);
    return 'now';
  }
  applyReflect(r, info) {
    if (!r?.lesson) return;
    const tags = [...new Set([...(info.sit || []), info.regime].filter(Boolean))];
    J.addLesson({ date: info.date, market: info.market, outcome: info.outcome, text: r.lesson, tags: [...new Set([...tags, ...(r.tags || [])])] });
    this.ui.say('ZEN', `교훈 메모: ${r.lesson}`);
    for (const x of r.agents || []) if (x.note) J.addLesson({ date: info.date, market: info.market, outcome: info.outcome, text: x.note, agent: x.agent, tags });
  }
  // 3분마다 Batch 결과 확인 (26시간 넘게 안 오면 버림)
  async pollReflect(now = Date.now()) {
    const q = S.load('reflectQ', []);
    if (!q.length || !this.llm.ready || now - (this.reflectPolled || 0) < REFLECT_POLL_MS) return;
    this.reflectPolled = now;
    const keep = [];
    for (const it of q) {
      let res = null;
      try { res = await this.llm.batchFetch(it.batchId); } catch { res = null; }
      if (!res) { if (now - it.at < 26 * 3600e3) keep.push(it); continue; }
      for (const x of res) {
        if (x.usd) this.llm.onCost(x.usd, x.usage || {}, 'ZEN');
        if (x.json) this.applyReflect(x.json, it.info);
      }
    }
    S.save('reflectQ', keep);
  }

  async tick() {
    this.rollDay();
    this.pollReflect().catch(() => {});
    if (Date.now() - (this.reviewPolled || 0) > 5 * 60e3) { this.reviewPolled = Date.now(); this.reviewMaybe().catch(() => {}); } // 📚 거래가 뜸해도 2시간 지나면 남은 거래로 복기
    if (S.storeIssue.quota > (this.quotaSeen || 0)) { this.quotaSeen = S.storeIssue.quota; if (!this.quotaSaid) { this.quotaSaid = true; this.log('💾 폰 저장 공간이 꽉 차서 오래된 SIM 채점·예측·대화 기록을 줄였습니다. 거래 일지·보유 코인은 그대로입니다.'); } }
    this.brakeTick();
    const ph = this.ph();
    // 화면이 꺼졌다 켜지면(아이폰은 꺼진 동안 앱이 멈춤) 그 사이를 되짚어 봄
    const prevTick = S.load('lastTick', 0), nowMs = Date.now();
    S.save('lastTick', nowMs);
    const gapMs = prevTick ? nowMs - prevTick : 0;
    // 빗썸 상태 점검 (30초마다, 공개 시세라 키·비용 없음)
    if (nowMs - (this.lastHealth || 0) > 30e3) { this.lastHealth = nowMs; await this.health(); }
    // 근무 시간이 끝나면 오늘 결산 (하루 한 번)
    if (this.lastPhase && this.lastPhase !== 'off' && ph.phase === 'off' && this.st.recapShown !== ph.kst.date) {
      this.st.recapShown = ph.kst.date; this.save(); this.ui.recap?.();
    }
    this.lastPhase = ph.phase;
    // 30분마다 예측 채점 → 직원 승진 확인
    if (Date.now() - (this.lastScore || 0) > 30 * 60e3) {
      this.lastScore = Date.now();
      this.scoreNow(false);
      J.scoreSellMeets(this.api).catch(() => {});
      J.scoreSimScalp(this.api).catch(() => {});
    }
    // 1) 보유 감시 (긴급정지·한도와 무관하게 항상)
    if (this.st.positions.length) {
      let ts;
      try { ts = await this.api.ticker([...new Set([...this.st.positions.map(p => p.market), 'KRW-BTC'])]); this.apiFails = 0; }
      catch (e) { this.apiBad(e.message); throw e; }
      if (gapMs > 60e3) await this.catchUp(prevTick, gapMs, ts);
      for (const t of ts) this.prices[t.market] = +t.trade_price;
      if (this.prices['KRW-BTC']) { (this.btcHist ||= []).push([nowMs, this.prices['KRW-BTC']]); this.btcHist = this.btcHist.filter(([t]) => nowMs - t <= 60 * 60e3); }
      for (const pos of [...this.st.positions]) {
        const px = this.prices[pos.market]; if (!px) continue;
        if (!(pos.maxPx >= px)) pos.maxPx = px;
        const wasPartial = pos.partialDone, wasChecked = pos.checked, wasBe = pos.beDone;
        // 🔁 팔기로 했는데 실패·일부만 팔린 포지션: 10초 뒤 같은 이유로 다시 (자동 매도만)
        if (pos.sellAgain && pos.mode !== 'hand' && !this.closing?.has(pos.id) && nowMs - pos.sellAgain.at >= 10e3) { const w = pos.sellAgain.why; delete pos.sellAgain; await this.close(pos, w, px); continue; }
        const why = checkExit(pos, px, ph, this.cfg);
        // 📡 보유 코인은 모두 지훈 담당: 약한 신호 감시·매도 회의(스캘핑이 아닌 보유도). ⚡스캘핑 목표가·20분 점검은 매도 회의, 손절·60분·반납 정리는 즉시
        if (pos.scalp && (why === 'target' || why === 'scalptime')) { this.sellMeeting(pos, why, px).catch(e => this.log(`매도 회의 오류: ${e.message}`)); continue; }
        if (pos.scalp && ['stop', 'scalpmax', 'cutoff'].includes(why) && !this.closing?.has(pos.id)) this.ui.say('WATCH', `🚨 ${pos.name} ${why === 'stop' ? (pos.checked || pos.partialDone ? '추적 손절선' : '손절선') : EXIT_LABEL[why]}! 회의 없이 바로 팝니다.`);
        if (!why && !this.sellBusy?.has(pos.id)) this.softWatch(pos, px).catch(() => {});
        if (why === 'trail') {
          if (pos.scalp && pos.checked && !wasChecked) this.ui.say('WATCH', `⚡ ${pos.name} ${SCALP.checkMin}분 점검: ${((px / pos.entry - 1) * 100).toFixed(2)}% 수익이라 계속 들고 갑니다. 최고가에서 ${pos.trailPct.toFixed(1)}% 빠지면 팝니다 (최대 ${SCALP.maxMin}분).`);
          else if (pos.scalp && !pos.checked && !wasBe) { pos.beDone = true; this.ui.say('WATCH', `${pos.name} 수익이 손절 폭만큼 났습니다. 손절선을 본전으로 올립니다.`); }
          else if (!pos.scalp && !wasPartial) this.ui.say('WATCH', `${pos.name} 수익이 손절 폭만큼 났습니다. 손절선을 본전으로 올립니다.`);
          this.save();
        } else if (why && pos.mode === 'hand') this.askSell(pos, why === 'partial' ? 'target' : why === 'stop' && (wasPartial || pos.checked) ? 'trailstop' : why, px);
        else if (why === 'partial') await this.close(pos, 'partial', px, this.cfg.partialTakePct / 100);
        else if (why) await this.close(pos, why === 'stop' && (wasPartial || pos.checked) ? 'trailstop' : why, px);
      }
      // 보유 코인이 빗썸 유의 종목으로 지정되면 바로 정리 (1분마다, AI 비용 없음)
      if (Date.now() - (this.lastWarnCheck || 0) > 60e3) {
        this.lastWarnCheck = Date.now();
        const warned = new Set(((await this.api.warnings().catch(() => [])) || []).map(w => w.market));
        for (const pos of [...this.st.positions]) if (warned.has(pos.market)) {
          this.ui.say('WATCH', `🚨 ${pos.name}이 빗썸 유의 종목으로 지정됐습니다. 바로 팝니다.`);
          if (pos.mode === 'hand') this.askSell(pos, 'warning', this.prices[pos.market] || pos.entry);
          else await this.close(pos, 'warning', this.prices[pos.market] || pos.entry);
        }
      }
    }
    // 오토 모드 종료 조건
    const au = this.st.auto;
    if (au?.on) {
      if (au.untilMs && Date.now() >= au.untilMs) { if (this.stopAuto('종료 시각')) await this.sellAll('autoend'); }
      else if (this.st.kill) this.stopAuto('긴급정지');
      else if (au.maxBuys && au.bought >= au.maxBuys && !this.st.positions.length) this.stopAuto(`매수 ${au.maxBuys}번 완료`);
    }
    // 2) 승인 대기 만료 (Munder Difflin humanAsk: 답도 취소도 없으면 열린 질문)
    const pd = this.st.pending;
    if (pd && openQuestion(pd) && (Date.now() > pd.expiresAt || ph.phase !== 'trade')) {
      this.closeAsk(null, ph.phase !== 'trade' ? '매매 시간이 끝남' : '시간 초과');
      this.ui.say('ACE', `${pd.name} 제안이 승인 시간 안에 처리되지 않아 취소했습니다.`);
    }
    if (this.st.pending?.confirm && Date.now() - (this.lastConfirm || 0) >= CONFIRM.everySec * 1e3) { this.lastConfirm = Date.now(); await this.checkConfirm().catch(e => this.log(`확인 매수 확인 실패: ${e.message}`)); }
    if (Date.now() - (this.lastShadow || 0) > 5 * 60e3) { this.lastShadow = Date.now(); this.shadowScore().catch(() => {}); }
    // 3) 정기 분석 (브레이커 '주의' 단계면 간격 2배)
    const scalp = isScalp(this.cfg);
    const calm = this.cfg.calmSlow !== false ? calmOf(this.btcHist, this.st.lastMeet) : null;
    if (!!calm !== !!this.calmSaid) { this.calmSaid = !!calm; this.ui.say('SIM', calm ? `💤 시장이 조용해요 (최근 1시간 BTC ${calm.range}% 안). 정기 회의를 ${this.everyMin() * CALM.every}분마다로 늦춥니다. 급등이 보이면 바로 엽니다.` : `🔔 시장이 다시 움직여요. 정기 회의를 ${this.everyMin()}분마다로 돌립니다.`); }
    const every = this.everyMin() * (this.brakeLevel === 'steering' ? 2 : 1) * (calm ? CALM.every : 1);
    const due = Date.now() - this.st.lastCycle >= every * 60e3;
    const free = ph.phase === 'trade' && !this.busy && !this.st.pending && !this.st.kill;
    if (free && due) await this.cycle();
    else if (free && this.st.waits?.length && Date.now() - (this.lastWaitCheck || 0) > (scalp ? 8e3 : 60e3)) { // ⚡ 스캘핑 작전은 몇 초마다
      this.lastWaitCheck = Date.now();
      await this.checkWaits().catch(e => this.ui.say('GUARD', `눌림 대기 확인 중 문제: ${e.message}`));
    }
    // ⚡ 스캘핑: 1분마다 원화 코인 전체 시세 (공개 API, 0원) → 최근 1시간 거래대금 + 박스 돌파 감시
    if (scalp && Date.now() - (this.lastPoll || 0) > 60e3) { this.lastPoll = Date.now(); await this.pollAll().catch(() => {}); }
    // 📢 업비트 공지 (1분마다) · 📈 업비트 선행 (⚡스캘핑, 15초마다). 공개 자료, AI 0원
    if (this.cfg.upbit !== false) {
      const now = Date.now();
      if (now - (this.lastNotice || 0) > UPBIT.noticeEverySec * 1e3) { this.lastNotice = now; await this.upbitNotices(now).catch(() => this.upbitEvents(now).catch(() => {})); } // 공지가 막히면 공식 마켓 목록으로
      if (scalp && (free || this.st.positions.length) && now - (this.lastUp || 0) > UPBIT.everySec * 1e3) { this.lastUp = now; await this.upbitPoll(now).catch(() => {}); }
      const ev = scalp && free && !this.busy && !this.st.pending ? this.upbitEarly(now) : null;
      if (ev && (ev.kind !== 'upbit' || await this.upbitGate(ev, now))) await this.earlyMeet(ev);
    }
    if (scalp && free && !this.busy && !this.st.pending && !due && Date.now() - (this.lastSurgeCheck || 0) > 60e3) {
      this.lastSurgeCheck = Date.now();
      const bo = await this.breakouts().catch(() => null);
      if (bo) await this.earlyMeet({ kind: 'breakout', focus: [bo], who: 'SIM', text: `⚡ ${bo.name} 1시간 박스 돌파! 박스 위 +${bo.breakout.upPct}%, 거래대금 평소의 ${bo.breakout.volX}배. 정기 분석 전이지만 이 코인부터 바로 회의합니다.` });
    } else if (!scalp && free && !this.busy && !this.st.pending && !due && Date.now() - (this.lastSurgeCheck || 0) > 60e3) {
      this.lastSurgeCheck = Date.now();
      const s = await this.surge().catch(() => null);
      if (s) { this.st.lastEarly = Date.now(); this.meetWhy = s; this.meetKind = 'surge'; this.ui.say('SIM', `⚡ ${s}! 정기 분석 전이지만 바로 확인합니다.`); this.ui.fx?.('buy'); this.surging = true; try { await this.cycle(); } finally { this.surging = false; } }
    }
    this.ui.render(this);
  }

  // 급변 감지 (1분마다, 공개 시세라 0원): 지난 스캔 뒤 코인이 max(1.5%, 15분봉 ATR×2) 넘게 오르거나 비트코인이 1% 넘게 오르면
  // 정기 분석 간격 전이라도 회의를 엶. 너무 잦지 않게 지난 분석 10분 뒤부터, 앞당긴 회의끼리는 15분 간격.
  async surge(now = Date.now()) {
    const w = this.st.watch;
    if (!w?.coins?.length || this.down || this.block(this.ph())) return null;
    if (now - this.st.lastCycle < 10 * 60e3 || now - (this.st.lastEarly || 0) < 15 * 60e3) return null;
    const ms = [...new Set([...w.coins.map(c => c.m), 'KRW-BTC'])];
    const ts = [];
    for (let i = 0; i < ms.length; i += 100) ts.push(...await this.api.ticker(ms.slice(i, i + 100))); // 후보가 많아서 100개씩
    const px = Object.fromEntries(ts.map(t => [t.market, +t.trade_price]));
    const btcUp = w.btc && px['KRW-BTC'] ? (px['KRW-BTC'] / w.btc - 1) * 100 : 0;
    const jumps = w.coins.map(c => ({ ...c, up: px[c.m] ? (px[c.m] / c.px - 1) * 100 : 0 })).filter(c => c.up >= Math.max(1.5, c.atr * 2)).sort((a, b) => b.up - a.up);
    if (jumps.length) return `${jumps[0].name} ${(+jumps[0].up.toFixed(2))}% 급등 (${Math.round((now - w.at) / 60e3)}분 사이)`;
    if (btcUp >= 1) return `비트코인 ${btcUp.toFixed(2)}% 급등 (${Math.round((now - w.at) / 60e3)}분 사이)`;
    return null;
  }
  // ⚡ 1분 시세 기록: 누적 거래대금(acc_trade_price)의 1분 차이를 모아 최근 1시간 거래대금을 계산. 하루 기준 시각에 0으로 돌아가면 새 값을 그대로 더함
  // 정기 분석 전에 특정 코인부터 회의 (박스 돌파 · 업비트 선행 · 업비트 상장 공지)
  async earlyMeet({ focus, who, text, kind }) {
    const off = J.entryOff(this.cfg, kind);
    if (off) { // 🧭 이 유형 매수는 성적이 나빠 꺼져 있음 → 회의(AI 비용)도 안 엶
      this.st.lastEarly = Date.now();
      if (Date.now() - (this.offSaid?.[kind] || 0) > 3600e3) { (this.offSaid ||= {})[kind] = Date.now(); this.ui.say('SIM', `🧭 ${J.ENTRY_LABEL[kind]} 신호가 왔지만, 이 유형 매수는 ${off.why}라 ${new Date(off.until).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}까지 쉬는 중이에요. 회의를 열지 않습니다 (AI 0원).`); }
      return;
    }
    this.st.lastEarly = Date.now(); this.focus = focus; this.meetKind = kind; this.meetWhy = text.replace(/정기 분석 전이지만.*$/, '').replace(/^⚡\s*/, '').trim();
    this.ui.say(who, text); this.ui.fx?.('buy'); this.surging = true;
    try { await this.cycle(); } finally { this.surging = false; this.focus = []; }
  }
  // 빗썸 원화 코인 목록 (1시간마다)
  async krwMarkets(now = Date.now()) {
    if (!this.allM || now - this.allM.at > 3600e3) {
      const ms = await this.api.markets();
      const krw = ms.filter(m => m.market.startsWith('KRW-'));
      this.names = { ...Object.fromEntries(krw.map(m => [m.market, m.korean_name])), ...(this.names || {}) };
      this.allM = { at: now, list: krw.map(m => m.market).filter(m => !isStable(m)) };
    }
    return this.allM.list;
  }
  // 📈 업비트·빗썸 가격을 같이 받음: 지난 스캔 코인 + 보유 코인 (업비트에도 있는 것만)
  async upbitPoll(now = Date.now()) {
    const up = (this.up ||= new UpbitLead());
    if (!up.markets || now - up.marketsAt > 3600e3) {
      const { j } = await upGet('markets', null, this.cfg, { now });
      up.markets = new Set((j || []).map(m => m.market).filter(m => /^KRW-[A-Z0-9]{1,12}$/.test(m))); up.marketsAt = now;
    }
    const want = [...new Set([...this.st.positions.map(p => p.market), ...(this.st.watch?.coins || []).map(c => c.m), 'KRW-BTC'])].filter(m => up.markets.has(m)).slice(0, UPBIT.maxMarkets);
    if (!want.length) return 0;
    const [{ j }, bts] = await Promise.all([upGet('ticker', want, this.cfg, { now }), this.api.ticker(want)]);
    up.push(now, Object.fromEntries((j || []).map(t => [t.market, +t.trade_price])), Object.fromEntries((bts || []).map(t => [t.market, +t.trade_price])));
    return want.length;
  }
  // 📢 업비트 거래 공지: 새 상장이면 바로 회의, 유의·종료면 24시간 새로 안 사고 들고 있으면 바로 정리
  async upbitNotices(now = Date.now()) {
    const { j } = await upGet('notices', null, this.cfg, { now });
    const ns = parseNotices(j);
    this.upNotices = ns.slice(0, 30);
    const seen = new Set(this.st.upSeen || []), bm = new Set(await this.krwMarkets(now));
    const name = m => this.names?.[m] || m.slice(4);
    for (const n of ns) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      if (!n.at || now - n.at > UPBIT.freshMin * 60e3 || now < n.at - 5 * 60e3) continue; // 오래된 공지(앱을 처음 켰을 때 등)는 지나감
      for (const sym of n.syms) {
        const m = `KRW-${sym}`;
        if (!bm.has(m)) continue;
        if (n.kind === 'listing') {
          if ((this.listSeen ||= {})[m] > now - UPBIT.listingCooldownH * 3600e3) continue;
          this.listSeen[m] = now;
          (this.upListings ||= []).push({ market: m, name: name(m), title: n.title, at: n.at });
          continue;
        }
        (this.st.upBlock ||= {})[m] = now + UPBIT.blockH * 3600e3;
        this.ui.say('NOVA', `🚨 업비트 ${KIND_WORD[n.kind]} 공지: "${n.title}". 빗썸 ${name(m)}도 크게 흔들릴 수 있어 24시간 새로 사지 않습니다.`);
        for (const pos of this.st.positions.filter(p => p.market === m)) {
          const px = this.prices[m] || pos.entry;
          this.ui.say('WATCH', `🚨 ${pos.name} 업비트 ${KIND_WORD[n.kind]} 공지라 바로 팝니다.`);
          if (pos.mode === 'hand') this.askSell(pos, 'upwarning', px); else await this.close(pos, 'upwarning', px);
        }
      }
    }
    this.st.upSeen = [...seen].slice(-300); this.save();
    return ns.length;
  }
  // 📋 공지 대신 공식 마켓 목록 (공지 주소가 막혔을 때, 1분마다): 새로 유의 종목이 되면 공지와 똑같이 처리,
  //  새 원화 마켓이 생기면 거래 시작이라 상장 회의 대기열에. 첫 확인은 기준만 잡음 (이미 유의인 코인은 새로 안 삼)
  async upbitEvents(now = Date.now()) {
    const { j } = await upGet('markets', null, this.cfg, { now });
    const ev = marketEvents(j);
    if (!ev.krw.size) return null;
    const bm = new Set(await this.krwMarkets(now)), name = m => this.names?.[m] || m.slice(4);
    const prev = this.upEv;
    this.upEv = { krw: ev.krw, warn: ev.warn || prev?.warn || null };
    if (ev.warn) for (const m of ev.warn) if (bm.has(m)) {
      const fresh = prev?.warn && !prev.warn.has(m);
      if (!fresh) { (this.st.upBlock ||= {})[m] = Math.max(this.st.upBlock[m] || 0, now + 2 * 60e3); continue; } // 원래 유의인 코인: 계속 안 삼
      this.st.upBlock[m] = now + UPBIT.blockH * 3600e3;
      this.ui.say('NOVA', `🚨 업비트가 ${name(m)}을 유의 종목으로 지정했습니다 (공식 마켓 정보). 빗썸에서도 크게 흔들릴 수 있어 24시간 새로 사지 않습니다.`);
      for (const pos of this.st.positions.filter(p => p.market === m)) {
        const px = this.prices[m] || pos.entry;
        this.ui.say('WATCH', `🚨 ${pos.name} 업비트 유의 종목 지정이라 바로 팝니다.`);
        if (pos.mode === 'hand') this.askSell(pos, 'upwarning', px); else await this.close(pos, 'upwarning', px);
      }
    }
    if (prev?.krw) for (const m of ev.krw) if (!prev.krw.has(m) && bm.has(m) && !((this.listSeen ||= {})[m] > now - UPBIT.listingCooldownH * 3600e3)) {
      this.listSeen[m] = now;
      (this.upListings ||= []).push({ market: m, name: name(m), title: `업비트 ${name(m)} 원화 마켓 거래 시작`, at: now });
    }
    this.save();
    return ev;
  }
  // 앞당긴 회의를 열 일: 업비트 상장 공지(1분 간격) > 업비트 선행(지난 회의 3분·앞당긴 회의 5분 간격, 같은 코인 30분에 한 번)
  upbitEarly(now = Date.now()) {
    if (this.down || this.block(this.ph())) return null;
    const ls = this.upListings || [];
    while (ls.length && now - ls[0].at > UPBIT.freshMin * 60e3) ls.shift(); // 너무 지난 상장 공지는 버림
    if (ls.length && now - (this.st.lastEarly || 0) >= 60e3) {
      const l = ls.shift();
      return { kind: 'listing', focus: [{ market: l.market, name: l.name, listing: { title: l.title } }], who: 'NOVA', text: `📢 업비트 상장 공지: "${l.title}". 빗썸 ${l.name}이 같이 움직일 수 있어 바로 회의합니다 (이미 1% 넘게 올랐으면 쫓아 사지 않아요).` };
    }
    if (!this.up || now - this.st.lastCycle < 3 * 60e3 || now - (this.st.lastEarly || 0) < 5 * 60e3) return null;
    const seen = (this.leadSeen ||= {}), held = new Set(this.st.positions.map(p => p.market));
    const x = this.up.leads(now).find(l => l.market !== 'KRW-BTC' && !held.has(l.market) && !(now - (seen[l.market] || 0) < UPBIT.cooldownMin * 60e3) && !(this.st.upBlock?.[l.market] > now));
    if (!x) return null;
    seen[x.market] = now;
    const name = this.names?.[x.market] || x.market.slice(4);
    return { kind: 'upbit', focus: [{ market: x.market, name, lead: x }], who: 'DIANA', text: `📈 ${name}: 업비트가 1분 새 ${x.up1m > 0 ? '+' : ''}${x.up1m}% 먼저 올랐는데 빗썸은 ${x.bt1m > 0 ? '+' : ''}${x.bt1m}%예요. 두 거래소 가격 차이가 평소보다 ${(x.usualGapPct - x.gapPct).toFixed(2)}% 벌어져 바로 회의합니다.` };
  }
  // ⏳ 확인 매수: 10초마다 1분봉·시세로 사거나 취소
  async checkConfirm(now = Date.now()) {
    const p = this.st.pending, c = p?.confirm;
    if (!c) return null;
    const [r1, ts] = await Promise.all([this.api.candles(p.market, 1, 6), this.api.ticker(p.market)]);
    const price = +ts?.[0]?.trade_price;
    if (!price) return null;
    const s = confirmStep(c, normCandles(r1), price, now);
    if (!s.act) return null;
    logConfirm({ at: c.since, m: p.market, name: p.name, px0: c.px0, stopPct: p.stopPct, targetPct: p.targetPct, outcome: s.act, buyAt: now, buyPx: price, why: s.why });
    if (s.act === 'cancel') {
      this.closeAsk(null, '확인 매수 취소');
      J.addOutcome('confirm');
      this.ui.say('SIM', `⏳ ${p.name} 확인 매수 취소: ${s.why}. 사지 않습니다 (바로 샀다면 어땠을지 1시간 뒤 채점).`);
      return 'cancel';
    }
    delete p.confirm; p.price = price; this.save();
    this.ui.say('SIM', `⏳ ${p.name} 확인됐어요 (${s.why}). 삽니다.`);
    await this.approve(this.autoOn ? '자동 승인 (오토 모드)' : '자동 승인 (스캘핑)');
    return 'buy';
  }
  // 그림자 채점 (5분마다, 공개 1분봉 · 0원): 확인 매수 vs 바로 샀다면 · 본전 보호 0.5R~1R
  async shadowScore(now = Date.now()) {
    const rt = roundTripPct(this.cfg);
    await this.upGateScore(now).catch(() => {});
    for (const e of confirmDue(now).slice(0, 3)) {
      const bars = normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3))));
      saveConfirmScore(e.at, e.m, scoreConfirm(e, bars, rt));
    }
    for (const d of duelDue(now).slice(0, 3)) {
      const cache = {}, to = kstTo(Math.min(now, d.at + 130 * 60e3));
      for (const m of new Set([d.top, d.ai].filter(Boolean))) cache[m] = normCandles(await this.api.candles(m, 1, 200, to));
      saveDuel(d.at, scoreDuel(d, m => cache[m], rt), now);
    }
    const have = beSims();
    const todo = J.trades().filter(t => t.opened && t.mode !== 'hand' && t.stopPct0 && !have[t.at + t.market] && now - Date.parse(t.at) > 2 * 60e3 && now - Date.parse(t.opened) <= BE.maxAgeMin * 60e3).slice(-3);
    for (const t of todo) {
      const bars = normCandles(await this.api.candles(t.market, 1, 200, kstTo(Math.min(now, Date.parse(t.opened) + 130 * 60e3))));
      saveBeSim(t.at + t.market, beSimFor(t, bars, rt) || 'x');
    }
  }
  // 🚧 업비트 선행 문턱 (시완, 0원): 회의 전에 늦었거나 질 확률 높은 신호는 거름. 통과·막힘 모두 30분 뒤 채점
  async upbitGate(ev, now = Date.now()) {
    if (this.cfg.upGate === false) return true;
    const f = ev.focus[0], m = f.market;
    try {
      const [r1, r5, ob, fake] = await Promise.all([this.api.candles(m, 1, 120), this.api.candles(m, 5, 40), this.api.orderbook([m]).catch(() => []), fakeBreakout(this.api, m, now)]);
      const c1 = normCandles(r1), c5 = normCandles(r5);
      const g = upGateCheck({ lead: f.lead, fade: this.up?.fade(m, now), sf: scalpFeatures(c1, c5), c1, book: bookImbalance((ob || [])[0]), fake, rtPct: roundTripPct(this.cfg) });
      const px = c1.at(-1)?.close || null;
      logUpGate({ at: now, kind: 'upbit', m, name: f.name, px, ok: g.ok, tags: g.why.map(reasonTag), why: g.why, info: g.info });
      if (g.ok) { f.gate = g.info; return true; }
      const msg = `🚧 ${f.name} 업비트 신호, 문턱에서 막았어요: ${g.why.join(' · ')}. 회의 안 엽니다 (30분 뒤 맞았는지 채점).`;
      if (now - (this.upGateSaid || 0) > 5 * 60e3) { this.upGateSaid = now; this.ui.say('SIM', msg); } else this.log(msg);
      return false;
    } catch (e) { this.log(`업비트 문턱 확인 실패(${e.message}) → 그대로 회의`); return true; }
  }
  // 🚧 박스 돌파 회의도 같은 문턱 (과열 RSI 75 · 노이즈 손절 · 호가·매도벽). 가짜 돌파는 위에서 하준이 이미 거름
  async boGate(c, now = Date.now()) {
    try {
      const [r1, r5, ob] = await Promise.all([this.api.candles(c.m, 1, 120), this.api.candles(c.m, 5, 40), this.api.orderbook([c.m]).catch(() => [])]);
      const c1 = normCandles(r1), c5 = normCandles(r5);
      const g = upGateCheck({ kind: 'breakout', sf: scalpFeatures(c1, c5), c1, book: bookImbalance((ob || [])[0]), rtPct: roundTripPct(this.cfg) });
      logUpGate({ at: now, kind: 'breakout', m: c.m, name: c.name, px: c1.at(-1)?.close || null, ok: g.ok, tags: g.why.map(reasonTag), why: g.why, info: g.info });
      if (g.ok) return true;
      const msg = `🚧 ${c.name} 박스 돌파, 문턱에서 막았어요: ${g.why.join(' · ')}. 회의 안 엽니다 (30분 뒤 맞았는지 채점).`;
      if (now - (this.upGateSaid || 0) > 5 * 60e3) { this.upGateSaid = now; this.ui.say('SIM', msg); } else this.log(msg);
      return false;
    } catch (e) { this.log(`박스 돌파 문턱 확인 실패(${e.message}) → 그대로 회의`); return true; }
  }
  async upGateScore(now = Date.now()) {
    let n = 0;
    for (const e of dueUpGate(now).slice(0, 5)) { // 정확히 30분 뒤 1분봉 (폰이 꺼져 있었어도 그 시각으로)
      const bars = normCandles(await this.api.candles(e.m, 1, 20, kstTo(Math.min(now, e.at + 40 * 60e3))));
      if (scoreUpGateOne(e.at, e.m, bars, now)) n++;
    }
    return n;
  }
  // 회의 자료: 업비트 대비 지금 가격 · 1분 등락 · 최근 24시간 공지
  upbitInfo(m, now = Date.now()) {
    const sym = m.slice(4), x = this.up?.info(m, now) || null;
    const notices = (this.upNotices || []).filter(n => n.syms.includes(sym) && n.at && now - n.at < 24 * 3600e3).map(n => ({ kind: KIND_WORD[n.kind], title: n.title, minAgo: Math.round((now - n.at) / 60e3) }));
    const fo = (this.focus || []).find(f => f.market === m);
    if (!x && !notices.length && !fo?.lead && !fo?.listing) return null;
    return { note: '업비트 비교 (bithumbVsUpbitPct = 빗썸÷업비트−1, 평소보다 낮으면 빗썸이 덜 오른 것)', ...(x ? { upbit1mPct: x.up1m, bithumb1mPct: x.bt1m, bithumbVsUpbitPct: x.gapPct, usualPct: x.usualGapPct } : {}), ...(fo?.lead ? { leadSignal: true } : {}), ...(fo?.listing ? { listingNotice: fo.listing.title } : {}), ...(notices.length ? { notices } : {}) };
  }
  async pollAll(now = Date.now()) {
    await this.krwMarkets(now);
    const ts = [];
    for (let i = 0; i < this.allM.list.length; i += 100) ts.push(...await this.api.ticker(this.allM.list.slice(i, i + 100)));
    const acc = {}, px = {};
    for (const t of ts) { acc[t.market] = +t.acc_trade_price || 0; px[t.market] = +t.trade_price; }
    const h = (this.polls ||= []);
    h.push({ at: now, acc, px });
    while (h.length && now - h[0].at > HOT.keepMin * 60e3) h.shift();
    if (this.cfg.btcGuard !== false) this.btcWatch(now);
    return ts.length;
  }
  // BTC 최근 15분 등락(%) — 1분 시세 기록이 10분 이상 쌓여야 계산 (모르면 null)
  btc15(now = Date.now()) {
    const h = (this.polls || []).filter(p => p.px['KRW-BTC'] > 0 && now - p.at <= (BTC_GUARD.winMin + 0.5) * 60e3);
    if (h.length < 2 || h.at(-1).at - h[0].at < BTC_GUARD.minSpanMin * 60e3) return null;
    return +((h.at(-1).px['KRW-BTC'] / h[0].px['KRW-BTC'] - 1) * 100).toFixed(2);
  }
  // 급락 시작·끝 알림, 시작할 때 ⚡스캘핑 보유 코인 손절선을 남은 거리의 절반만큼 당김 (AI 0원)
  btcWatch(now = Date.now()) {
    const d = this.btc15(now);
    const crash = d != null && d <= BTC_GUARD.dropPct;
    if (crash && !this.btcCrash) {
      const px = this.polls.at(-1).px, moved = [];
      for (const pos of this.st.positions) {
        const p = px[pos.market];
        if (!pos.scalp || !(p > pos.stop)) continue;
        const ns = pos.stop + (p - pos.stop) * BTC_GUARD.tighten;
        if (ns > pos.stop) { pos.stop = ns; pos.btcTight = true; moved.push(`${pos.name} ${Math.round(ns).toLocaleString()}원`); }
      }
      this.save();
      this.ui.say('GUARD', `📉 BTC가 15분 사이 ${d.toFixed(2)}% 빠졌습니다. 회복할 때까지 새로 사지 않습니다.${moved.length ? ` 보유 코인 손절선을 당겼어요: ${moved.join(', ')}` : ''}`);
    } else if (!crash && this.btcCrash && d != null) this.ui.say('GUARD', `BTC 급락이 멈췄습니다 (15분 ${d >= 0 ? '+' : ''}${d.toFixed(2)}%). 다시 살 수 있어요.`);
    if (d != null) this.btcCrash = crash;
  }
  // {market: 최근 1시간 거래대금(원)}. 시세 기록이 HOT.minMin분 안 되면 null (아직 모름)
  hourValues(now = Date.now()) {
    const h = (this.polls || []).filter(p => now - p.at <= 61 * 60e3);
    if (h.length < 2 || h.at(-1).at - h[0].at < HOT.minMin * 60e3) return null;
    const span = (h.at(-1).at - h[0].at) / 60e3, out = {};
    for (const m of Object.keys(h.at(-1).acc)) {
      let v = 0;
      for (let i = 1; i < h.length; i++) {
        const a = h[i].acc[m], b = h[i - 1].acc[m];
        if (a == null || b == null) continue;
        v += a >= b ? a - b : a; // 기준 시각에 0으로 돌아감
      }
      out[m] = Math.round(v * Math.max(1, 60 / span)); // 기록이 1시간보다 짧으면 1시간으로 환산
    }
    return out;
  }
  // 박스 돌파 감시: 지난 스캔 코인 중 가격이 1시간 박스 위로 올라간 코인 + 최근 1시간 돈이 몰리며 10분 새 1% 넘게 오른 코인을
  // 새 5분봉으로 확인 (1분에 최대 HOT.checks개). 같은 코인은 30분에 한 번. 지난 회의 3분 뒤부터, 앞당긴 회의끼리 5분 간격
  async breakouts(now = Date.now()) {
    const w = this.st.watch, h = this.polls || [];
    if (!h.length || this.down || this.block(this.ph())) return null;
    if (now - this.st.lastCycle < 3 * 60e3 || now - (this.st.lastEarly || 0) < 5 * 60e3) return null;
    const px = h.at(-1).px, ago = h.find(p => now - p.at <= 11 * 60e3)?.px || {};
    const seen = (this.boSeen ||= {});
    const fresh = m => !(now - (seen[m] || 0) < 30 * 60e3);
    const inW = new Map((w?.coins || []).map(c => [c.m, c]));
    const cand = [...inW.values()].filter(c => c.hi && px[c.m] > c.hi && fresh(c.m)).map(c => ({ m: c.m, name: c.name, r: px[c.m] / c.hi }));
    const hv = this.hourValues(now);
    if (hv) {
      const hot = Object.entries(hv).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([m]) => m);
      for (const m of hot) if (!inW.has(m) && fresh(m) && ago[m] && px[m] / ago[m] >= 1.01) cand.push({ m, name: this.names?.[m] || m.slice(4), r: px[m] / ago[m] });
    }
    cand.sort((a, b) => b.r - a.r);
    for (const c of cand.slice(0, HOT.checks)) {
      const bars = normCandles(await this.api.candles(c.m, 5, 40));
      const bo = breakoutNow(bars, px[c.m]);
      if (!bo) continue;
      seen[c.m] = now;
      if (bo.late) { this.log(`${c.name} 박스 돌파는 이미 +${bo.upPct}% 지나쳐서 늦었습니다 (회의 안 함)`); continue; }
      const fake = await fakeBreakout(this.api, c.m, now); // 🧾 하준: 돌파 중인데 체결이 매도 쪽이면 가짜 돌파
      if (fake) { this.ui.say('TAPE', `${c.name} 박스는 넘었지만 최근 ${fake.n}건 체결 중 시장가 매수가 ${fake.buyPct}%뿐이에요. 사는 힘 없는 가짜 돌파로 보고 회의를 열지 않습니다.`); continue; }
      if (this.cfg.upGate !== false && !await this.boGate(c, now)) continue;
      return { market: c.m, name: c.name, breakout: bo, at: now };
    }
    return null;
  }
  // 빗썸 상태: 시세를 3번 연달아 못 받거나, 비트코인 마지막 체결이 5분 넘게 없으면 이상으로 봄
  async health() {
    try {
      const [b] = await this.api.ticker('KRW-BTC');
      this.apiFails = 0;
      let last = +b?.trade_timestamp || 0;
      if (last && last < 1e12) last *= 1000; // 초 단위로 오면 ms로
      const age = Date.now() - last;
      // 12시간 넘게 차이 나면 시각 형식이 다른 것으로 보고 무시 (잘못 판단해서 매수를 막지 않게)
      if (last && age > 5 * 60e3 && age < 12 * 3600e3) return this.setDown(`비트코인 체결이 ${Math.round(age / 60e3)}분째 없음, 점검 중일 수 있음`);
      if (b?.trade_price > 0) this.prices['KRW-BTC'] = +b.trade_price;
      this.setDown(null);
    } catch (e) { this.apiBad(e.message); }
  }
  apiBad(msg) {
    this.apiFails = (this.apiFails || 0) + 1;
    if (this.apiFails >= 3) this.setDown(`시세 응답 실패 ${this.apiFails}번: ${String(msg).slice(0, 60)}`);
  }
  setDown(why) {
    if (why && !this.down) { this.down = { since: Date.now(), why }; this.ui.say('GUARD', `🚧 빗썸 응답이 이상합니다 (${why}). 새로 사지 않고, 보유 코인 감시와 매도는 계속 시도합니다.`); this.ui.alert?.(); }
    else if (why) this.down.why = why;
    else if (this.down) { this.ui.say('GUARD', `빗썸이 정상으로 돌아왔습니다 (${Math.round((Date.now() - this.down.since) / 60e3)}분 만). 다시 일합니다.`); this.down = null; }
  }
  // 화면이 꺼져 있던 동안 손절선·목표가를 지났는지 1분봉으로 확인
  async catchUp(fromMs, gapMs, ts) {
    const min = Math.round(gapMs / 60e3);
    this.ui.say('WATCH', `화면이 ${min}분 꺼져 있었어요. 그동안 보유 코인 움직임을 확인합니다.`);
    for (const pos of [...this.st.positions]) {
      let cs;
      const unit = min <= 190 ? 1 : min <= 2900 ? 15 : 240; // 오래 꺼져 있었으면 더 긴 봉으로
      try { cs = await this.api.candles(pos.market, unit, Math.min(200, Math.ceil(min / unit) + 3)); } catch { continue; }
      const seen = cs.filter(k => Date.parse(k.candle_date_time_kst + '+09:00') >= fromMs - unit * 60e3);
      if (!seen.length) continue;
      const lo = Math.min(...seen.map(k => +k.low_price)), hi = Math.max(...seen.map(k => +k.high_price));
      const px = +(ts.find(t => t.market === pos.market)?.trade_price) || this.prices[pos.market] || pos.entry;
      const fmt = n => Math.round(n).toLocaleString();
      if (lo <= pos.stop) {
        this.ui.say('WATCH', `🚨 꺼진 동안 ${pos.name}이 손절선(${fmt(pos.stop)}원) 아래로 내려갔었습니다 (최저 ${fmt(lo)}원). 계획이 깨졌으니 규칙대로 지금 정리합니다.`);
        if (pos.mode === 'hand') this.askSell(pos, pos.partialDone ? 'trailstop' : 'stop', px);
        else await this.close(pos, pos.partialDone ? 'trailstop' : 'stop', px);
      } else if (hi >= pos.target && !pos.partialDone) {
        const be = pos.entry * (1 + roundTripPct(this.cfg) / 100);
        const raise = px > be * 1.002 && pos.stop < be;
        if (raise) { pos.stop = be; this.save(); }
        this.ui.say('WATCH', `꺼진 동안 ${pos.name}이 목표가(${fmt(pos.target)}원)를 찍고 내려왔습니다 (최고 ${fmt(hi)}원, 지금 ${fmt(px)}원).${raise ? ' 번 돈을 지키려고 손절선을 본전으로 올렸습니다.' : ''}`);
      }
    }
  }
  // skipPos: 선발대에 나머지를 채울 때 그 선발대는 '이미 보유'·'동시 보유 수'·'오늘 매수 횟수'에서 뺌
  block(ph, market, skipPos = null, sameTrade = true) {
    if (['constrained', 'stopped'].includes(this.brakeLevel)) return `서킷 브레이커 ${BREAKER_WORD[this.brakeLevel]} 단계`;
    if (this.down) return `빗썸 응답 이상 (${this.down.why})`;
    if (market && this.st.upBlock?.[market] > Date.now()) return '업비트 유의·거래지원 종료 공지 (24시간 새로 안 삼)';
    const bd = isScalp(this.cfg) && this.cfg.btcGuard !== false ? this.btc15() : null;
    if (bd != null && bd <= BTC_GUARD.dropPct) return `BTC가 15분 사이 ${bd.toFixed(2)}% 급락 중 (회복할 때까지 새로 안 삼)`;
    const st = skipPos ? { ...this.st, positions: this.st.positions.filter(p => p !== skipPos), day: { ...this.st.day, trades: this.st.day.trades - (sameTrade ? 1 : 0) } } : this.st;
    return entryBlock({ ph, st, cfg: this.cfg, equity: this.equity(), unrealized: this.unrealized(), market })
      || (ph.phase === 'trade' ? protectBlock(J.trades(), this.cfg, market) : '');
  }
  // 결재 카드 닫기: answer 가 있으면 답, 없으면 dismiss
  closeAsk(answer, note = '') {
    const card = this.st.pending; if (!card) return null;
    const q = openQuestion(card);
    if (q) { if (answer) { q.a = answer; q.answeredAt = new Date().toISOString(); } else { q.dismissedAt = new Date().toISOString(); q.note = note; } }
    card.status = 'done';
    S.append('asks', { at: q?.askedAt, market: card.market, name: card.name, krw: card.krw, conf: card.conf, q: q?.q, a: q?.a || null, dismissed: q?.dismissedAt ? note : null });
    this.st.pending = null; this.save();
    return card;
  }

  async cycle(manual = false) {
    if (this.busy) return;
    const why = manual ? '대표님이 지금 분석을 누름' : this.surging && this.meetWhy ? this.meetWhy : `정기 분석 (${this.everyMin()}분마다)`;
    this.via = manual ? 'manual' : this.surging && this.meetKind ? this.meetKind : 'meet'; // 🧭 이번 회의에서 사면 이 유형으로 기록
    this.meetWhy = ''; this.meetKind = '';
    const ph = this.ph();
    const au = this.st.auto;
    // 반납 정리까지 남은 보유 시간이 너무 짧으면 수수료를 넘길 수 없어 회의(AI 비용)를 열지 않음
    const holdLeft = ph.minutesLeft - this.cfg.schedule.flattenMin, minHold = isScalp(this.cfg) ? SCALP.minHoldMin : MIN_HOLD_MIN;
    const block = this.block(ph) || (au?.on && au.maxBuys && au.bought >= au.maxBuys ? `오토 모드 매수 ${au.maxBuys}번을 다 씀` : '')
      || (ph.phase === 'trade' && holdLeft < minHold ? `반납 정리까지 ${holdLeft}분뿐이라 들고 갈 시간이 부족 (최소 ${minHold}분)` : '');
    if (block) {
      if (manual) this.ui.say('GUARD', `지금은 분석하지 않습니다: ${block}`);
      this.st.lastCycle = Date.now(); this.save(); return;
    }
    if (!this.llm.ready) { this.ui.say('ACE', '설정에서 Claude 키를 넣어 주세요.'); return; }
    if (this.creditWait() && !manual) { this.st.lastCycle = Date.now(); this.save(); return; }
    this.busy = true; this.st.lastCycle = Date.now(); this.save();
    this.ui.stage('시장 스캔', 0);
    try {
      this.ui.busy('SIM', true);
      const scanCfg = this.autoOn && this.st.auto.coins.length ? { ...this.cfg, favorites: this.st.auto.coins, coinMode: 'only' } : this.cfg;
      const scalpNow = isScalp(this.cfg);
      const snap = await snapshot(this.api, scanCfg, m => this.log(m), { minutesLeft: ph.minutesLeft, ...(scalpNow ? { hourValue: this.hourValues(), focus: this.focus || [] } : {}) });
      this.names = snap.names;
      this.ui.busy('SIM', false);
      // 🛡 보호 장치: 최근 손실 난 코인은 회의 후보에서 미리 뺌 (AI 비용 아낌)
      if (this.cfg.protect !== false) {
        const done = J.trades();
        const cut = snap.picks.map(p => [p, coinProtect(done, p.market)]).filter(([, w]) => w);
        if (cut.length) { snap.picks = snap.picks.filter(p => !cut.some(([q]) => q === p)); cut.forEach(([, w]) => this.log(w)); }
      }
      const ub = this.st.upBlock || {};
      snap.picks = snap.picks.filter(p => !(ub[p.market] > Date.now())); // 업비트 유의·종료 공지 코인은 회의에서 뺌
      if (this.cfg.upbit !== false) for (const p of snap.picks) { const u = this.upbitInfo(p.market); if (u) p.upbit = u; }
      const sr = snap.scalpRef ? scalpReport(snap) : simReport(snap, this.cfg);
      if (sr) { this.ui.note?.('SIM', sr.note); this.ui.say('SIM', sr.text); }
      // 급변 감시용: 이번에 훑어본 코인 가격 (다음 정기 분석 전에 급등하면 회의를 앞당김)
      this.st.watch = { at: Date.now(), coins: (snap.sim || []).filter(s => s.price).map(s => ({ m: s.market, name: s.name, px: s.price, atr: s.atr || 1, ...(s.boxHi ? { hi: s.boxHi } : {}) })), btc: snap.market?.btcKRW || this.prices['KRW-BTC'] || null };
      const simAt = new Date().toISOString();
      // SIM 성적표: 통과(UP)와 탈락(SKIP)을 모두 기록해 4시간 뒤 비교 (탈락은 기대 수익 높은 8개까지만)
      if (snap.scalpRef) J.recordSimScalp(snap, simAt); // ⚡ 스캘핑: 시완 참고 자료(추천 손절·흔들림 확률)를 30분 뒤 실제 움직임으로 채점
      else for (const s of (snap.sim || []).filter(x => x.pass)) J.recordPrediction({ at: simAt, market: s.market, name: s.name, price: s.price, verdict: 'UP', conf: null, src: 'SIM', horizonH: this.horizonH() });
      if (!snap.scalpRef) for (const s of (snap.sim || []).filter(x => !x.pass && x.mc && x.price).slice(0, 8)) J.recordPrediction({ at: simAt, market: s.market, name: s.name, price: s.price, verdict: 'SKIP', conf: null, src: 'SIM', horizonH: this.horizonH() });
      // 지난 회의(사지 않음) 뒤로 후보·가격이 거의 그대로면 같은 결론이 나올 테니 회의를 건너뜀 (지금 분석 버튼은 항상 회의)
      const same = !manual && !this.surging && unchanged(this.st.lastMeet, snap, this.cfg.analysisEveryMin);
      if (same) {
        J.addOutcome('same');
        this.ui.say('SIM', `지난 회의(${Math.round((Date.now() - this.st.lastMeet.at) / 60e3)}분 전) 뒤로 후보와 가격이 거의 그대로라 같은 결론이 나올 거예요. 이번 회의는 건너뜁니다 (AI 0원). 가격이 움직이거나 새 후보가 생기면 바로 엽니다.`);
        return;
      }
      // 🔁 30분 안에 사지 않기로 한 코인이 가격도 그대로면 다시 토론하지 않음
      if (!manual && !this.surging && this.cfg.noAgain !== false && snap.picks.length) {
        const rec = this.st.recentNo || {}, drop = snap.picks.filter(p => recentlyNo(rec, p));
        if (drop.length) {
          snap.picks = snap.picks.filter(p => !drop.includes(p));
          this.ui.say('SIM', `🔁 ${drop.map(p => p.name).join(', ')}: ${NO_AGAIN_MIN}분 안에 회의에서 안 사기로 했고 가격도 그대로라 이번엔 뺍니다 (AI 아낌).`);
          if (!snap.picks.length) { J.addOutcome('same'); return; }
        }
      }
      // 🚪 회의 문턱 (⚡스캘핑 정기 회의만): 최근 회의 후보 성적이 마이너스면 쫓아 사는 후보는 빼고, 남는 게 없으면 회의 안 엶 (AI 0원)
      if (snap.scalpRef && snap.picks.length && !manual && !this.surging && this.cfg.meetGate !== false) {
        const gs = gateState(J.simcal());
        if (gs.on) {
          const { keep, cut } = applyGate(snap.picks);
          if (cut.length) this.ui.say('SIM', `🚪 회의 문턱: ${gs.why}라 쫓아 사는 후보는 뺍니다 — ${cut.map(([p, w]) => `${p.name}(${w})`).join(', ')}.${keep.length ? '' : ' 남은 후보가 없어 이번 정기 회의는 열지 않습니다 (AI 0원).'}`);
          snap.picks = keep;
          if (!keep.length) { J.addOutcome('gate'); return; }
        }
      }
      if (!snap.picks.length) {
        if (!snap.sim?.length) this.ui.say('TARO', '분석할 만한 코인을 찾지 못했습니다.');
        J.addOutcome(snap.sim?.length ? 'sim' : 'nocoin');
        S.append('meetings', { at: Date.now(), name: 'SIM 관문', decision: 'HOLD', lines: [{ who: 'SIM', text: sr?.text || '승산 있는 코인 없음' }] });
        return;
      }
      this.ui.toss?.('SIM', ['NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI']); // 📄 SIM 합격 → 애널리스트들에게 서류
      const opening = `📣 회의 시작 · 이유: ${why} · 후보: ${snap.picks.map(p => p.name).join(', ')}`;
      this.ui.say('TARO', opening);
      const ctx = {
        cfg: this.cfg, snap, needConf: this.needConf(), strongOn: J.strongOn(this.cfg), day: this.st.day, openCount: this.st.positions.length,
        window: toHM(ph.end), minutesLeft: ph.minutesLeft, today: ph.kst.date,
        weights: J.agentStats(), agentLessons: a => seen(J.agentLessons(a)), agentRules: a => activeRules(a),
        ...(this.cfg.calmSlow !== false && (this.cfg.reuseMin ?? 30) > 0 && calmOf(this.btcHist, this.st.lastMeet) ? { reuseMin: Math.max(this.cfg.reuseMin ?? 30, CALM.reuseMin) } : {}),
        newsCache: S.load('newsCache', null), saveNews: c => S.save('newsCache', c),
        reuse: { get: who => S.load('reuse', {})[who] || null, set: (who, r) => { const all = S.load('reuse', {}); all[who] = r; S.save('reuse', all); } },
        ...(snap.scalpRef ? { tapeRead: () => readTape(this.api, snap.picks) } : {}),
        ...(this.cfg.extraBuy !== false && this.cfg.mode !== 'hand' ? { extraOk: m => this.extraOk(1, m), extraWhy: m => this.extraWhy(m) } : {}),
        ...(snap.scalpRef && this.cfg.mode !== 'hand' && this.cfg.scout !== false ? { scout: (pick, total, need) => this.scout(pick, total, need) } : {}),
      };
      this.scoutId = null; this.stageWho = 'SIM';
      // 🧪 이번 회의에서 직원들에게 보여 준 교훈 (나중에 이 회의로 산 거래 결과로 교훈을 채점)
      const shown = new Set(), seen = ls => { for (const l of ls) shown.add(J.lessonKey(l)); return ls; };
      let step = 0;
      const lines = [{ who: 'TARO', text: opening }];
      this.meetingLines = lines;
      const io = {
        say: (a, t) => { lines.push({ who: a, text: t }); this.ui.say(a, t); this.ui.stage(a, ++step); },
        busy: (a, on) => { if (on) this.stageWho = a; this.ui.busy(a, on); },
        note: (a, n) => this.ui.note?.(a, n),
        gather: (froms, to) => this.ui.gather?.(froms, to),
        recall: (m, tags) => seen(J.recall(m, tags)),
      };
      const res = await runResearch(this.llm, ctx, io);
      res.lessonIds = [...shown];
      for (const x of [...(res.waits || []), ...(res.others || []), ...(res.extras || [])]) if (x) x.lessonIds = res.lessonIds;
      const top = res.board?.[0]?.total ?? null;
      this.st.lastMeet = { at: Date.now(), decision: res.decision, top, need: scoreNeed(res.regime), picks: snap.picks.map(p => ({ m: p.market, px: p.ticker.price, atr: p.f.atrPct })) };
      // ⚔ 그림자 대결 기록: AI가 고른 코인 vs 코드 1등 (1시간 뒤 같은 출구 규칙으로 채점, 0원)
      if (snap.scalpRef) { const bought = [res, ...(res.others || []), ...(res.extras || [])].find(r => r?.decision === 'BUY' && r.market); try { logDuel(duelOf(bought ? { ...res, decision: 'BUY', market: bought.market, name: bought.name, pick: bought.pick } : res, snap.picks, scoreNeed(res.regime))); } catch {} }
      // 🔁 토론까지 가서 사지 않은 코인 기록 (30분 동안 같은 가격이면 다시 토론 안 함)
      const now0 = Date.now(), rec = Object.fromEntries(Object.entries(this.st.recentNo || {}).filter(([, r]) => now0 - r.at <= NO_AGAIN_MIN * 60e3));
      for (const r of [res, ...(res.others || [])]) if (r?.market && r.pick && r.decision && r.decision !== 'BUY') rec[r.market] = { at: now0, px: r.pick.ticker.price, atr: r.pick.f?.atrPct ?? null };
      this.st.recentNo = rec;
      this.ui.result(res);
      S.append('meetings', { at: Date.now(), name: res.name || res.board?.[0]?.name || '', decision: res.decision, lines: lines.map(l => ({ who: l.who, text: String(l.text).slice(0, 600) })) });
      const at = new Date().toISOString();
      const need = scoreNeed(res.regime);
      for (const b of res.board) J.recordPrediction({ at, market: b.market, name: b.name, price: b.price, verdict: b.total >= need ? 'BUY' : b.total <= -need ? 'AVOID' : 'HOLD', conf: null, total: b.total, need, src: 'TEAM', horizonH: this.horizonH() });
      // 직원 성적표용: 애널리스트별 방향 예측
      const price = m => res.board.find(b => b.market === m)?.price;
      for (const [src, rep] of [['TARO', res.analysts.t], ['DIANA', res.analysts.d], ['NOVA', res.analysts.n], ['LEVI', res.analysts.l], ['VIBE', res.analysts.v], ['TAPE', res.analysts.k]])
        for (const it of rep?.reused ? [] : rep?.items || []) if (it.score && price(it.market)) J.recordPrediction({ at, market: it.market, name: it.market, price: price(it.market), verdict: it.score > 0 ? 'UP' : 'DOWN', conf: null, score: it.score, src, horizonH: this.horizonH() });
      for (const r of [res, ...(res.others || []), ...(res.extras || [])]) {
        if (r.zen && !r.zen.skipped) J.recordPrediction({ at, market: r.market, name: r.name, price: r.pick.ticker.price, verdict: r.zen.verdict, conf: r.zen.conviction, ...(r.zen.forced ? { forced: r.zen.forced } : {}), src: 'ZEN', horizonH: this.horizonH() });
        if (r.ace) J.recordPrediction({ at, market: r.market, name: r.name, price: r.pick.ticker.price, verdict: r.ace.decision, conf: r.ace.confidence, ...(r.ace.forced ? { forced: r.ace.forced } : {}), src: 'ACE', horizonH: this.horizonH() });
      }
      this.addWaits(res.waits || []); // 가진 코인도 작전 유지: 그 가격에 오면 ➕ 추가 매수 (손실 중이면 물타기라 안 함)
      const meet = { regime: res.regime, picks: snap.picks.map(p => ({ m: p.market, pWin: p.sim?.mc?.pWin, ev: p.sim?.mc?.ev, team: p.sim?.team?.score ?? p.q, near: !!p.sim?.near, trend1h: p.f?.trend1h, rsi: p.f?.rsi14 })) };
      await this.settleScout([res, ...(res.others || [])], res); // 회피면 먼저 회수 (다른 코인 매수 자리를 막지 않게)
      // ⏱ 타이밍 맛보기: 1순위가 아니어도, 점수가 압도적인데 타이밍 이유로만 보류한 후보가 있으면 일부 지금
      const tp = res.decision !== 'BUY' && isScalp(this.cfg) && this.cfg.timingProbe !== false
        ? [res, ...(res.others || [])].find(r => timingOnly(r) && !this.st.positions.some(p => p.market === r.market)) : null;
      const out = res.decision === 'BUY' ? (await this.propose(res)) || 'buy' : tp ? await this.timingProbe(tp) : res.reason || 'zen';
      J.addOutcome(out, meet);
      if (out === 'buy') for (const x of res.extras || []) await this.proposeExtra(x, meet);
      this.keepScout();
      this.breaker.recordToolUse('FIRM', 'cycle', { at: Date.now() }); // 한 바퀴 성공 = 진척
    } catch (e) {
      if (isCreditErr(e)) { this.creditOut(); return; }
      const who = this.stageWho && this.stageWho !== 'GUARD' ? this.stageWho : 'SIM'; // 오류는 문제가 난 단계의 직원 이름으로
      this.ui.say(who, `${nameOf(who)} 단계에서 문제가 생겨 이번 회의를 멈춥니다: ${this.fail(e).message}`);
    } finally {
      if (this.st.positions.some(p => p.scout)) { this.scoutId = null; this.keepScout(); } // 회의가 중간에 실패해도 선발대는 보통 포지션으로
      this.busy = false; this.ui.busy('SIM', false); this.ui.stage('', -1); this.save();
    }
  }

  everyMin() { return isScalp(this.cfg) ? Math.min(this.cfg.analysisEveryMin, SCALP.everyMin) : this.cfg.analysisEveryMin; } // ⚡ 스캘핑은 15분마다
  horizonH() { return isScalp(this.cfg) ? 1 : 4; } // 예측 채점 시점: 스캘핑은 1시간 뒤
  get scalpAuto() { return isScalp(this.cfg) && this.cfg.mode !== 'hand'; } // ⚡ 스캘핑은 결재 없이 바로 삼
  baseConf() { return J.confCalib(this.cfg).need; } // 🎯 거래 30건부터 실제 결과로 기준 보정
  needConf() { return this.autoOn ? Math.max(this.baseConf(), this.st.auto.minConf) : this.baseConf(); }

  // ⏳ 눌림 대기: "좋은데 지금은 비싸다"는 판정의 더 낮은 진입가를 1분마다 지켜봄 (AI 0원)
  addWaits(ws) {
    if (this.cfg.dipWait === false) { // ⏳ 눌림 대기 작전 꺼짐 (성적표 승률 20%) → 돌파 대기만
      const dips = ws.filter(w => w.kind !== 'breakout');
      if (dips.length) this.ui.say('SIM', `⏳ 눌림 대기 작전은 꺼져 있어(⚙) ${dips.map(w => w.name).join(', ')} 눌림 대기는 안 세웁니다.`);
      ws = ws.filter(w => w.kind === 'breakout');
    }
    if (this.cfg.waitEntry === false || !ws.length) return;
    const list = (this.st.waits || []).filter(w => !ws.some(n => n.market === w.market));
    for (const w of ws) {
      list.push(w);
      const mins = Math.round((w.expiresAt - w.setAt) / 60e3);
      if (w.kind === 'breakout') this.ui.say(w.by, `⚡ ${w.name} 작전: ${w.entry.toLocaleString()}원(지금보다 +${w.upPct}%)을 넘으면 바로 삽니다. ${mins}분 동안 지켜봅니다.`);
      else if (w.scalp) this.ui.say(w.by, `⚡ ${w.name} 작전: ${w.entry.toLocaleString()}원(지금보다 -${w.dropPct}%)까지 눌리면 바로 삽니다. ${mins}분 동안 지켜봅니다.`);
      else this.ui.say(w.by, `⏳ ${w.name}: 근거는 괜찮은데 지금은 비싸요. ${w.entry.toLocaleString()}원(지금보다 -${w.dropPct}%)까지 내려오면 다시 확인할게요. ${mins}분 동안 기다립니다.`);
    }
    this.st.waits = list.slice(-3); this.save();
  }
  async checkWaits(now = Date.now()) {
    const ph = this.ph();
    let ws = this.st.waits || [];
    const gone = ws.filter(w => now > w.expiresAt && !(w.touch && now - w.touch.at <= BOUNCE.maxMin * 60e3));
    for (const w of gone) this.ui.say('SIM', `⏳ ${w.name}: ${w.entry.toLocaleString()}원${w.kind === 'breakout' ? '을 넘지 않아' : '까지 안 내려와서'} 작전을 끝냅니다.`);
    ws = ws.filter(w => !gone.includes(w) && (this.cfg.dipWait !== false || w.kind === 'breakout')); // ⏳ 눌림 대기 꺼짐이면 남아 있던 것도 접음
    const blocked = this.block(ph);
    if (blocked) { if (ws.length) this.ui.say('SIM', `⏳ 눌림 대기 ${ws.length}개를 접습니다: ${blocked}`); this.st.waits = []; this.save(); return null; }
    this.st.waits = ws; this.save();
    if (!ws.length) return null;
    const ts = await this.api.ticker(ws.map(w => w.market));
    const px = Object.fromEntries(ts.map(t => [t.market, +t.trade_price]));
    for (const w of ws) {
      const p = px[w.market]; if (!p) continue;
      if (w.kind === 'breakout') {
        if (p < w.entry) continue;
        this.st.waits = this.st.waits.filter(x => x !== w); this.save();
        // 이미 너무 올라가 버렸으면 꼭대기 추격이라 접음
        if (p > w.entry * (1 + SCALP.chasePct / 100)) { this.ui.say('GUARD', `⚡ ${w.name}이 ${w.entry.toLocaleString()}원을 넘어 벌써 ${p.toLocaleString()}원이에요. 추격 매수는 위험해서 접습니다.`); J.addOutcome('waitchase'); continue; }
        return this.recheck(w, p);
      }
      // 🪃 눌림: 가격에 닿자마자 사지 않고, 닿은 뒤 바닥에서 다시 튀어 오르는 걸 보고 삼 (떨어지는 칼 잡기 방지)
      const bt = this.cfg.dipBounce !== false ? bounceStep(w, p, now) : (p <= w.entry ? 'buy' : 'wait');
      if (bt === 'wait') continue;
      if (bt === 'touch') { this.ui.say('SIM', `🪃 ${w.name} ${p.toLocaleString()}원, 기다리던 가격에 닿았어요. 바로 사지 않고 바닥에서 다시 오르는지(+${bounceNeed(w)}%) ${BOUNCE.maxMin}분 동안 봅니다.`); this.save(); continue; }
      this.st.waits = this.st.waits.filter(x => x !== w); this.save();
      if (bt === 'late') { this.ui.say('GUARD', `🪃 ${w.name}이 바닥 확인 전에 ${p.toLocaleString()}원까지 올라가 버렸어요. 쫓아 사지 않고 접습니다.`); J.addOutcome('waitchase'); continue; }
      if (bt === 'timeout') { this.ui.say('SIM', `🪃 ${w.name}: 가격에 닿은 뒤 ${BOUNCE.maxMin}분 동안 반등이 없어 접습니다.`); J.addOutcome('waitknife'); continue; }
      if (bt === 'buy' && w.touch) this.ui.say('SIM', `🪃 ${w.name} 바닥 ${w.touch.low.toLocaleString()}원에서 ${p.toLocaleString()}원으로 다시 올라요. 반등 확인!`);
      // 진입가를 한 번에 크게 뚫고 내려가면 받치는 힘이 없는 것 (떨어지는 칼)
      if (bt === 'knife' || p < w.entry * (1 - 1.5 * w.atrPct / 100)) { this.ui.say('GUARD', `⏳ ${w.name}이 ${w.entry.toLocaleString()}원을 뚫고 ${p.toLocaleString()}원까지 급하게 밀렸어요. 받치는 힘이 없어 보여 접습니다.`); J.addOutcome('waitknife'); continue; }
      return this.recheck(w, p);
    }
    return null;
  }
  async recheck(w, p) {
    const ph = this.ph();
    const wv = w.kind === 'breakout' ? 'wbreak' : 'wait', off = J.entryOff(this.cfg, wv);
    if (off) { this.ui.say('GUARD', `🧭 ${w.name} 기다리던 가격에 왔지만, ${J.ENTRY_LABEL[wv]}은 ${off.why}라 쉬는 중이에요. 접습니다.`); J.addOutcome('entryoff'); return 'entryoff'; }
    const block = this.block(ph, w.market);
    if (block) { this.ui.say('GUARD', `⏳ ${w.name} 눌림 가격에 왔지만 막혔어요: ${block}`); J.addOutcome('block'); return 'block'; }
    this.busy = true; this.ui.busy('ACE', true);
    try {
      this.ui.say('SIM', `⏳ ${w.name} ${p.toLocaleString()}원, 기다리던 가격(${w.entry.toLocaleString()}원)에 왔어요! 새 수치로 다시 시뮬합니다.`);
      const pick = await coinPick(this.api, this.cfg, w.market, w.name, ph.minutesLeft);
      if (!w.scalp && this.cfg.simGate !== false && (!pick.sim.pass || !pick.team.ok)) {
        this.ui.say('SIM', `${w.name}: 가격은 내려왔지만 지금 수치로는 ${!pick.sim.pass ? pick.sim.why || '시뮬 승산 없음' : '팀 기준 미달: ' + pick.team.why}이라 접습니다 (AI 0원).`);
        J.addOutcome('waitsim'); return 'waitsim';
      }
      if (w.scalp) return await this.scalpGo(w, pick);
      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: J.agentStats(), agentLessons: a => J.agentLessons(a), agentRules: a => activeRules(a) };
      const a = await recheckWait(this.llm, ctx, w, pick);
      this.ui.say('ACE', `${a.summary} (재확인: ${({ BUY: '매수', HOLD: '관망', AVOID: '회피' })[a.decision] || a.decision}, 확신 ${Math.round(pct100(a.confidence))}%)`);
      J.recordPrediction({ at: new Date().toISOString(), market: w.market, name: w.name, price: pick.ticker.price, verdict: a.decision, conf: a.confidence, src: 'ACE', horizonH: this.horizonH() });
      if (a.decision !== 'BUY') { J.addOutcome('waitno'); return 'waitno'; }
      const it = x => x ? { items: [x] } : { items: [] };
      const res = {
        market: w.market, name: w.name, pick, regime: w.regime, decision: 'BUY',
        plan: { stop_price: a.stop_price, target_price: a.target_price },
        guard: { size_multiplier: a.size_multiplier, premortem: a.premortem },
        ace: { decision: a.decision, confidence: a.confidence },
        zen: { thesis: w.zen?.thesis || '', invalidation: w.zen?.invalidation || '', key_evidence: w.zen?.key_evidence || [] },
        debate: [{ who: 'BULL', text: w.bull }, { who: 'BEAR', text: w.bear }],
        analysts: { t: it(w.views.t), d: it(w.views.d), n: it(w.views.n), l: it(w.views.l), v: it(w.views?.v) },
      };
      res.via = wv;
      const tag = (await this.propose(res)) || 'buy';
      J.addOutcome(tag === 'buy' || tag === 'probe' ? 'wait' + tag : tag);
      return tag;
    } finally { this.busy = false; this.ui.busy('ACE', false); this.save(); }
  }

  // ⚡ 스캘핑 작전 실행: 회의에서 정한 조건에 왔고 지금 수치로도 시뮬 통과 → AI 다시 안 부르고 바로 삼
  async scalpGo(w, pick) {
    const px = pick.ticker.price;
    this.ui.say('BLITZ', `⚡ ${w.name} 작전 조건 도착 (${px.toLocaleString()}원)! 시뮬도 통과라 바로 삽니다.`);
    const it = x => x ? { items: [x] } : { items: [] };
    const res = {
      market: w.market, name: w.name, pick, regime: w.regime, decision: 'BUY',
      plan: waitPlan(w, px) || { stop_price: px * (1 - pick.sim.stopPct / 100), target_price: px * (1 + pick.sim.targetPct / 100) },
      // ZEN 판정만 거친 작전은 리스크 검토를 안 거쳤으니 절반 크기, ACE까지 거친 작전은 GUARD가 정한 크기
      guard: { size_multiplier: w.guardMult ?? 0.5, premortem: '' },
      ace: { decision: 'BUY', confidence: Math.max(w.conf ?? 0, this.needConf()) },
      zen: { thesis: w.zen?.thesis || '', invalidation: w.zen?.invalidation || '', key_evidence: w.zen?.key_evidence || [] },
      debate: [{ who: 'BULL', text: w.bull }, { who: 'BEAR', text: w.bear }],
      analysts: { t: it(w.views.t), d: it(w.views.d), n: it(w.views.n), l: it(w.views.l), v: it(w.views?.v) },
      via: w.kind === 'breakout' ? 'wbreak' : 'wait', lessonIds: w.lessonIds || [],
    };
    const tag = (await this.propose(res)) || 'buy';
    J.addOutcome(tag === 'buy' || tag === 'probe' ? 'wait' + tag : tag);
    return tag;
  }

  // ⭐ 2등 추가 매수: 바로 사는 모드에서만, 보유 자리 1개 이상 + 하루 손실 여유(1회 위험 금액 이상)가 남아 있을 때
  // more: 아직 안 산 매수가 몇 건 더 있는지 (회의 중엔 1등 몫 1)
  // ⭐ 추가 매수 가능? 안 되면 이유(문자), 되면 ''. win: 이번 회의 1등 코인(아직 안 산 상태면 그 몫 1자리·1회를 미리 셈)
  //  1등이 이미 들고 있는 코인(🚩 선발대가 먼저 샀거나 ➕ 가진 코인 추가)이면 자리를 또 세지 않음. 선발대 채우기는 거래 횟수도 안 늘어남
  extraWhy(win = null, pending = true) {
    if (this.cfg.extraBuy === false || this.cfg.mode === 'hand' || !(this.autoOn || this.scalpAuto)) return '오토 모드가 아님';
    const held = pending && !!win && this.st.positions.some(p => p.market === win);
    const scouted = held && this.st.positions.some(p => p.market === win && p.scout);
    const slots = this.st.positions.length + (pending && !held ? 1 : 0) + 1;
    if (slots > this.cfg.maxOpen) return `동시 보유 한도(${this.cfg.maxOpen}개)`;
    const trades = this.st.day.trades + (pending && !scouted ? 1 : 0) + 1;
    if (trades > this.cfg.maxTradesPerDay) return `오늘 매수 한도(${this.cfg.maxTradesPerDay}회, 지금 ${this.st.day.trades}회)`;
    const eq = this.equity(), base = this.st.day.startEquity || eq;
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
    if (lossLeft < eq * this.cfg.riskPerTradePct / 100) return `오늘 손실 여유 부족(남은 ${Math.max(0, Math.round(lossLeft)).toLocaleString()}원 < 한 번 손절 ${Math.round(eq * this.cfg.riskPerTradePct / 100).toLocaleString()}원)`;
    return '';
  }
  extraOk(more = 1, win = null) { return !this.extraWhy(win, more > 0); }
  async proposeExtra(x, meet) {
    const why = this.extraWhy(null, false);
    if (why) { this.ui.say('GUARD', `⭐ ${x.name} 추가 매수는 ${why} 때문에 건너뜁니다.`); return; }
    this.ui.say('GUARD', `⭐ ${x.name}도 심사를 통과했습니다. 추가 매수라 평소의 ${Math.round(EXTRA.size * 100)}% 크기로 삽니다.`);
    J.addOutcome((await this.propose({ ...x, via: x.via || this.via || 'meet' })) || 'buy', meet);
  }

  async propose(res) {
    const ph = this.ph();
    const price = res.pick.ticker.price;
    const need = this.needConf() - (res.strong ? J.STRONG.confRelief : 0); // ⭐ 압도적 점수면 확신 기준 −5
    // 맛보기 매수: ACE가 사자는데 확신이 기준보다 조금(probeBand 이내) 낮으면 평소의 1/4 금액 (🚫 찔끔 방지 최소 크기가 있으면 그만큼)
    const probe = !!res.forceProbe || (res.ace.confidence < need && this.cfg.probeBand > 0 && res.ace.confidence >= need - this.cfg.probeBand);
    const probeOff = probe && !res.forceProbe && J.entryOff(this.cfg, 'probe');
    if (probeOff) { this.ui.say('GUARD', `확신 ${res.ace.confidence}이 기준 ${need}에 조금 못 미쳐요. 🧪 맛보기 매수는 ${probeOff.why}라 쉬는 중이라 사지 않습니다.`); return 'conf'; }
    if (res.ace.confidence < need && !probe) { this.ui.say('GUARD', `최종 확신 ${res.ace.confidence}이 기준 ${need}${res.strong ? '(⭐ 가산점 −5 반영)' : ''}보다 낮아 ${this.autoOn ? '사지 않습니다' : '제안하지 않습니다'}.`); return 'conf'; }
    // 🚩 선발대 채우기 · ➕ 가진 코인 추가 매수 (직접 주문 모드로 산 건 제외)
    const scoutPos = this.st.positions.find(p => p.market === res.market && p.mode === this.cfg.mode && p.mode !== 'hand');
    if (scoutPos && !scoutPos.scout && price < scoutPos.entry * (1 - ADD.maxDipPct / 100)) { this.ui.say('GUARD', `➕ ${res.name}: 이미 들고 있는데 지금 손실 중(${((price / scoutPos.entry - 1) * 100).toFixed(2)}%)이라 물타기는 하지 않습니다.`); return 'block'; }
    const block = this.block(ph, res.market, scoutPos, !!scoutPos?.scout);
    if (block) { this.ui.say('GUARD', `매수 제안을 막았습니다: ${block}`); return 'block'; }
    const cash = await this.broker.cashKRW(this.st);
    const base = this.st.day.startEquity || this.equity();
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
    const scalp = isScalp(this.cfg);
    let mult = 1, multWhy = [];
    if (scalp) {
      const late = await this.lateCheck(res);
      if (late) return late;
      ({ mult, why: multWhy } = scalpMult(res.pick));
    }
    if (res.sizeX) { mult *= res.sizeX; multWhy.push(`⭐ 추가 매수 ×${res.sizeX}`); }
    const sz = sizePlan({ price, plan: res.plan, atrPct: scalp ? (res.pick.sf?.m5?.atrPct || res.pick.sim?.atr5 || 0.4) : res.pick.f.atrPct, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: res.guard.size_multiplier * (probe ? PROBE_MULT : 1) * mult, dayLossLeftKRW: lossLeft, scalp });
    if (multWhy.length && !sz.reject) this.ui.say('GUARD', `크기 조정 ×${+mult.toFixed(2)}: ${multWhy.join(', ')}`);
    if (sz.raisedFrom && !sz.reject) this.ui.say('GUARD', `🚫 찔끔 매수 방지: 줄이는 조건이 겹쳐 평소의 ${Math.round(sz.raisedFrom * 100)}%까지 작아졌지만, 최소 ${Math.round(sz.sizeK * 100)}%로 삽니다 (손절 때 손실 약 ${sz.maxLossKRW.toLocaleString()}원).`);
    if (sz.reject) { this.ui.say('GUARD', sz.reject); return 'size'; }
    if (scoutPos) {
      // 🚩 선발대면 계획 크기에서 선발대만큼 빼고 나머지. 이미 계획만큼 샀어도 회의가 BUY 면 계획의 절반을 더 (➕ 신호가 좋으니 추가)
      // ➕ 원래 들고 있던 코인이면 이번 계획 크기만큼 더. 어느 쪽이든 한 코인 합계는 maxPositionPct 안
      let add = scoutPos.scout ? Math.floor(sz.krw - scoutPos.cost) : sz.krw;
      if (add < 5000) add = Math.floor(sz.krw * ADD.half);
      const room = Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100 - scoutPos.cost);
      add = Math.min(add, room);
      if (add < 5000) { this.ui.say('GUARD', `➕ ${res.name}: 이미 ${Math.round(scoutPos.cost).toLocaleString()}원어치를 들고 있어 한 코인 한도(자본의 ${this.cfg.maxPositionPct}%)까지 남은 게 없습니다. 더 사지 않습니다.`); if (scoutPos.scout) { scoutPos.scout = false; this.save(); } return probe ? 'probe' : 'buy'; }
      sz.krw = add; sz.maxLossKRW = Math.round(add * (sz.stopPct + roundTripPct(this.cfg)) / 100);
    }
    this.st.pending = {
      id: uid(), market: res.market, name: res.name, price, ...sz, conf: res.ace.confidence, probe,
      gap: (b => b ? +(b.total - scoreNeed(res.regime)).toFixed(2) : null)(res.board?.find(b => b.market === res.market)), fast: !!res.zen?.skipped, // 📚 복기용: 후보 점수 여유 · ⭐ 빠른 길
      thesis: res.zen.thesis, invalidation: res.zen.invalidation, premortem: res.guard.premortem,
      reasons: { bull: res.debate.filter(d => d.who === 'BULL').map(d => d.text).pop(), bear: res.debate.filter(d => d.who === 'BEAR').map(d => d.text).pop() },
      evidence: res.zen.key_evidence, plan: res.plan, regime: res.regime,
      views: Object.fromEntries([['TARO', res.analysts.t], ['DIANA', res.analysts.d], ['NOVA', res.analysts.n], ['LEVI', res.analysts.l], ['VIBE', res.analysts.v], ['TAPE', res.analysts.k]].map(([a, r]) => { const it = (r?.items || []).find(i => i.market === res.market); return [a, it ? `${it.score}점 ${it.view}` : '']; }).map(([a, x]) => a === 'VIBE' ? [a, `${res.regime}${x ? ' · ' + x : ''}`] : [a, x]).concat([ ['BULL', res.debate.filter(d => d.who === 'BULL').map(d => d.text).pop() || ''], ['BEAR', res.debate.filter(d => d.who === 'BEAR').map(d => d.text).pop() || '']])),
      sit: J.sitTags(res.pick), lessonIds: res.lessonIds || [],
      createdAt: Date.now(), expiresAt: Date.now() + this.cfg.approvalTimeoutMin * 60e3, scalp, via: res.via || this.via || 'meet', ...(scoutPos ? { topUp: scoutPos.id } : {}),
      status: 'blocked', humanQA: [{ q: `${res.extra ? '⭐ 추가 ' : ''}${probe ? '🧪 맛보기 ' : ''}${res.name} ${sz.krw.toLocaleString()}원 매수 (손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%)`, askedAt: new Date().toISOString() }],
    };
    this.save();
    const tag = probe ? 'probe' : 'buy';
    if (probe && !res.forceProbe) this.ui.say('GUARD', `확신 ${res.ace.confidence}은 기준 ${need}에 조금 못 미쳐서 🧪 맛보기로 평소의 ${Math.round(sz.sizeK * 100)}% 금액만 제안합니다.`);
    if ((this.autoOn || this.scalpAuto) && scalp && !scoutPos && this.cfg.confirmEntry !== false && this.cfg.mode !== 'hand') { // ⏳ 확인 매수
      const nc = needConfirm(res.pick, { strong: !!res.strong, sit: this.st.pending.sit });
      const off = nc && !nc.skip ? confirmOff() : null;
      if (nc && !nc.skip && !off) {
        this.st.pending.confirm = { since: Date.now(), px0: price, cancelPct: +Math.max(CONFIRM.cancelMin, sz.stopPct * CONFIRM.cancelR).toFixed(2) };
        this.save();
        const KO = { surge: '방금 급등', far_vwap: '평균 가격보다 많이 위', overheat: '과열' };
        this.ui.say('SIM', `⏳ ${res.name}: 매수 결정이지만 꼭대기 위험(${nc.risky.map(x => KO[x]).join(' · ')})이 있어 최대 ${CONFIRM.maxMin}분 확인하고 삽니다. 1분봉이 버티면 사고, ${this.st.pending.confirm.cancelPct}% 밀리면 취소.`);
        return tag;
      }
      if (nc?.skip) this.log(`⏳ 꼭대기 위험이 있지만 ${nc.skip}이라 확인 없이 바로 삽니다.`);
      else if (off) this.log(`⏳ 확인 매수는 ${off.why}라 쉬는 중 → 바로 삽니다.`);
    }
    if (this.autoOn || this.scalpAuto) {
      this.ui.say('ACE', `⚡ ${this.autoOn ? '오토 모드' : '스캘핑'}: ${res.name} ${sz.krw.toLocaleString()}원 ${scoutPos ? (scoutPos.scout ? '(🚩 선발대에 이어 더) ' : '(➕ 가진 코인에 추가) ') : ''}바로 삽니다. 손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%${scalp ? `, ${SCALP.checkMin}분 점검` : ''}.`);
      await this.approve(this.autoOn ? '자동 승인 (오토 모드)' : '자동 승인 (스캘핑)'); return tag;
    }
    if (this.cfg.mode === 'hand') {
      this.ui.say('ACE', `대표님, ${res.name} 매수 추천입니다. 빗썸 앱에서 ${sz.krw.toLocaleString()}원 시장가로 사 주시고 '샀어요'를 눌러 주세요. 손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%.`);
      this.ui.alert(); return tag;
    }
    this.ui.say('ACE', `대표님, ${res.name} 매수 결재 부탁드립니다. ${sz.krw.toLocaleString()}원, 손절 -${sz.stopPct}%, 목표 +${sz.targetPct}%.`);
    this.ui.alert();
    return tag;
  }

  // ⏱ 타이밍 맛보기 실행: 지금 맛보기 크기로 사고, 작전(돌파·눌림) 가격에 오면 ➕ 추가 매수로 나머지
  async timingProbe(r) {
    const off = J.entryOff(this.cfg, 'timing');
    if (off) { this.ui.say('GUARD', `⏱ ${r.name}: 타이밍 맛보기는 ${off.why}라 쉬는 중이에요. 작전 가격만 기다립니다.`); return 'entryoff'; }
    const j = r.reason === 'zen' ? r.zen : r.ace, pick = r.pick, px = pick.ticker.price;
    const s = pick.sim || {}, stopPct = s.stopPct || SCALP.stopMax, targetPct = s.targetPct || stopPct * SCALP.targetMult;
    this.ui.say('BLITZ', `⏱ ${r.name}: 점수가 압도적인데 ${nameOf(r.reason === 'zen' ? 'ZEN' : 'ACE')}의 보류 이유가 타이밍(${riskKo(j.risk_codes)})뿐이라, 기다리지 않고 맛보기 크기로 지금 일부 삽니다.${r.wait ? ` ${Number(r.wait.entry).toLocaleString()}원${r.wait.kind === 'breakout' ? '을 넘으면' : '까지 오면'} 나머지를 더 삽니다.` : ''}`);
    const res = {
      market: r.market, name: r.name, pick, regime: r.regime, decision: 'BUY', strong: true, forceProbe: true,
      plan: r.plan || { stop_price: px * (1 - stopPct / 100), target_price: px * (1 + targetPct / 100) },
      guard: { size_multiplier: r.guard?.size_multiplier ?? 1, premortem: r.guard?.premortem || '' },
      ace: { decision: 'BUY', confidence: this.needConf() },
      zen: { thesis: r.zen?.thesis || '', invalidation: r.zen?.invalidation || '', key_evidence: r.zen?.key_evidence || [] },
      debate: r.debate || [], analysts: r.analysts || {}, via: 'timing', lessonIds: r.lessonIds || [],
    };
    const tag = (await this.propose(res)) || 'probe';
    return tag === 'probe' || tag === 'buy' ? 'timing' : tag;
  }
  // 🚩 선발대 매수: 회의 도중(토론 전) 조건이 다 맞으면 1/4 먼저. 회의 한 번에 한 코인만
  async scout(pick, total, need, now = Date.now()) {
    if (this.scoutId || !isScalp(this.cfg) || this.cfg.mode === 'hand' || this.cfg.scout === false) return null;
    const t = pick.tape, name = pick.name;
    if (!t || !(t.buyPct >= SCOUT.buyPct) || !(t.paceX >= SCOUT.paceX)) return null; // 체결이 사는 쪽으로 강하지 않으면 평소대로 회의만
    const off = J.entryOff(this.cfg, 'scout');
    if (off) { this.ui.say('BLITZ', `🚩 ${name} 선발대 조건은 맞지만, 선발대 매수는 ${off.why}라 쉬는 중이에요. 회의 결과만 따릅니다.`); return null; }
    if (this.st.positions.some(p => p.market === pick.market)) { this.ui.say('BLITZ', `🚩 ${name}은 이미 들고 있어 선발대는 안 보냅니다. 회의가 다시 매수로 결론 나면 ➕ 추가 매수합니다.`); return null; }
    const ph = this.ph(), b = this.block(ph, pick.market);
    if (b) { this.ui.say('GUARD', `🚩 ${name} 선발대 조건은 맞지만 지금은 살 수 없습니다: ${b}`); return null; }
    if (pick.seenAt && now - pick.seenAt > LATE.maxMin * 60e3) return null;
    const [tk] = await this.api.ticker(pick.market).catch(() => []);
    const px = +tk?.trade_price;
    if (!(px > 0)) return null;
    const move = (px / pick.ticker.price - 1) * 100;
    if (Math.abs(move) > SCOUT.maxMovePct) { this.ui.say('GUARD', `🚩 ${name}: 점수는 압도적이지만 이미 ${move.toFixed(2)}% 움직여 선발대는 보내지 않습니다. 회의 결과를 기다립니다.`); return null; }
    const s = pick.sim || {}, stopPct = s.stopPct || SCALP.stopMax, targetPct = s.targetPct || stopPct * SCALP.targetMult;
    const { mult, why } = scalpMult(pick);
    const cash = await this.broker.cashKRW(this.st);
    const base = this.st.day.startEquity || this.equity();
    const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
    const sz = sizePlan({ price: px, plan: { stop_price: px * (1 - stopPct / 100), target_price: px * (1 + targetPct / 100), size_pct: 100 }, atrPct: s.atr5 || 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: SCOUT.size * mult, dayLossLeftKRW: lossLeft, scalp: true });
    if (sz.reject) return null;
    this.st.day.trades += 1; this.save();
    this.breaker.recordToolUse('FIRM', 'order', { market: pick.market, side: 'bid' });
    try {
      const f = await this.broker.buy(this.st, pick.market, sz.krw, px);
      if (f.uuid) J.recordSlip(pick.market, 'buy', px, f.avg);
      const stop = f.avg * (1 - sz.stopPct / 100), target = f.avg * (1 + sz.targetPct / 100), id = uid();
      this.st.positions.push({ id, auto: true, scout: true, scalp: true, market: pick.market, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, scoutBuy: true, via: this.via || 'meet', thesis: `🚩 선발대: 회의 점수 ${total}(기준 ${need}) · 시장가 매수 ${t.buyPct}% · 체결 속도 ${t.paceX}배`, regime: null });
      this.scoutId = id; this.prices[pick.market] = px; this.save();
      this.ui.say('BLITZ', `🚩 선발대! ${name} 점수 ${total}점(기준 ${need}) · 시장가 매수 ${t.buyPct}% · 체결 속도 ${t.paceX}배라 회의 전에 ${Math.round(f.cost).toLocaleString()}원(평소의 ${Math.round(sz.sizeK * 100)}%${why.length ? ', ' + why.join(', ') : ''})을 먼저 샀습니다. 손절 ${Math.round(stop).toLocaleString()} · 목표 ${Math.round(target).toLocaleString()}. 회의 결과로 나머지를 정합니다.`);
      this.ui.fx('buy');
      this.ui.popup?.({ kind: 'buy', tag: 'scout', name, krw: f.cost, stopPct: +((1 - stop / f.avg) * 100).toFixed(2), targetPct: +((target / f.avg - 1) * 100).toFixed(2) });
      return { id, krw: f.cost };
    } catch (e) { this.ui.say('GUARD', `🚩 선발대 매수 실패: ${this.fail(e).message}`); return null; }
  }
  // 회의가 끝나면 선발대 정리: 매수로 채웠으면 끝 · 회피면 바로 팖 · 그 밖은 1/4만 스캘핑 규칙대로
  async settleScout(results, main) {
    const id = this.scoutId; this.scoutId = null;
    const pos = id && this.st.positions.find(p => p.id === id);
    if (!pos || !pos.scout) return;
    const r = results.find(x => x?.market === pos.market);
    if (r === main && main.decision === 'BUY') return; // 나머지 채우기는 propose 가 (못 채우면 keepScout)
    if (r && (r.decision === 'AVOID' || r.zen?.verdict === 'AVOID')) {
      pos.scout = false; this.save();
      const [t] = await this.api.ticker(pos.market).catch(() => []);
      this.ui.say('WATCH', `🚩 ${pos.name}: 회의가 회피로 결론 나서 선발대를 바로 회수합니다.`);
      await this.close(pos, 'scoutavoid', +t?.trade_price || pos.entry);
    }
  }
  // 채우지도 회수하지도 않은 선발대는 1/4만 보통 스캘핑 포지션으로
  keepScout() {
    for (const pos of this.st.positions.filter(p => p.scout)) {
      pos.scout = false;
      this.ui.say('WATCH', `🚩 ${pos.name}: 회의에서 더 사지 않기로 해서 선발대만 손절·목표·${SCALP.checkMin}분 점검 규칙대로 지켜봅니다.`);
    }
    this.save();
  }
  // ⏱ 늦은 신호 검사 (스캘핑): 회의가 본 가격에서 10분 넘게 지났거나 지금 가격이 1% 넘게 움직였으면 사지 않음.
  // 올라서 늦었으면 회의가 본 가격까지 내려오는지 20분 지켜봄 (AI 0원)
  async lateCheck(res, now = Date.now()) {
    const p = res.pick, seen = p.seenAt;
    if (seen && now - seen > LATE.maxMin * 60e3) { this.ui.say('GUARD', `⏱ ${res.name}: 회의가 본 가격이 ${Math.round((now - seen) / 60e3)}분 전 것이라 늦은 신호입니다. 사지 않습니다.`); return 'late'; }
    const [t] = await this.api.ticker(res.market).catch(() => []);
    const px = +t?.trade_price;
    if (!(px > 0)) return null;
    const move = (px / p.ticker.price - 1) * 100;
    if (Math.abs(move) <= LATE.maxMovePct) return null;
    if (move > 0 && this.cfg.waitEntry !== false) {
      this.ui.say('GUARD', `⏱ ${res.name}: 회의하는 사이 +${move.toFixed(2)}% 올라 버렸어요. 쫓아 사지 않고, 회의가 본 가격으로 돌아오는지 지켜봅니다.`);
      this.addWaits([{ ...waitBase({ ...res, guardMult: res.guard.size_multiplier }, p.ticker.price, px, 'GUARD', now, true), dropPct: +move.toFixed(2), expiresAt: now + LATE.waitMin * 60e3 }]);
      return 'latewait';
    }
    this.ui.say('GUARD', `⏱ ${res.name}: 회의하는 사이 ${move.toFixed(2)}% 움직여 계획이 맞지 않습니다. 사지 않습니다.`);
    return 'late';
  }

  // fill: 직접 주문 모드에서 대표님이 빗썸 앱에서 실제로 산 값 { price, krw }
  async approve(answer = '승인', fill = null) {
    if (!this.st.pending || !waitsOnHuman(this.st.pending)) return;
    if (this.cfg.mode === 'hand' && !(fill?.price > 0 && fill?.krw >= 5000)) throw new Error('산 가격과 금액(5,000원 이상)을 넣어 주세요');
    const p = this.closeAsk(answer);
    const ph = this.ph();
    const scoutPos = p.topUp ? this.st.positions.find(x => x.id === p.topUp) : null;
    if (p.topUp && !scoutPos) { this.ui.say('GUARD', `🚩 ${p.name}은 그사이 이미 정리돼서 더 사지 않습니다.`); return; }
    const wasScout = !!scoutPos?.scout;
    const block = this.block(ph, p.market, scoutPos, wasScout);
    if (block) { this.ui.say('GUARD', `승인하셨지만 지금은 살 수 없습니다: ${block}`); return; }
    const hand = this.cfg.mode === 'hand';
    const [t] = hand ? [{ trade_price: fill.price }] : await this.api.ticker(p.market);
    const now = +t.trade_price;
    const move = Math.abs(now / p.price - 1) * 100;
    if (!hand && move > this.cfg.approvalMaxMovePct) { this.ui.say('GUARD', `기다리는 사이 가격이 ${move.toFixed(2)}% 움직여 계획이 맞지 않습니다. 취소합니다.`); return; }
    if (!wasScout) this.st.day.trades += 1; this.save(); // 주문을 내면 체결과 무관하게 1회 (선발대 채우기는 선발대와 합쳐 1회, 가진 코인 추가 매수는 1회)
    this.breaker.recordToolUse('FIRM', 'order', { market: p.market, side: 'bid' });
    try {
      const f = hand ? { qty: fill.krw * (1 - this.cfg.feePct / 100) / fill.price, avg: fill.price, cost: fill.krw } : await this.broker.buy(this.st, p.market, p.krw, now);
      if (f.uuid) J.recordSlip(p.market, 'buy', now, f.avg); // 실제 체결가 vs 주문 직전 시세
      const stop = f.avg * (1 - p.stopPct / 100), target = f.avg * (1 + p.targetPct / 100);
      if (scoutPos) { // 🚩 선발대와 합쳐 한 포지션으로 (평균 단가·새 계획의 손절·목표, 20분 점검은 지금부터)
        const qty = scoutPos.qty + f.qty, entry = (scoutPos.entry * scoutPos.qty + f.avg * f.qty) / qty;
        const st2 = Math.max(entry * (1 - p.stopPct / 100), wasScout ? 0 : Math.min(scoutPos.stop, entry * 0.999)); // ➕ 추가 매수면 올려 둔 손절선은 지킴 (평균 단가 위로는 안 감)
        Object.assign(scoutPos, { qty, entry, cost: scoutPos.cost + f.cost, origCost: (scoutPos.origCost || scoutPos.cost) + f.cost, origQty: (scoutPos.origQty || scoutPos.qty) + f.qty, stop: st2, initStop: Math.min(st2, entry * (1 - p.stopPct / 100)), target: entry * (1 + p.targetPct / 100), openedAt: Date.now(), scout: false, met: {}, ran: false, extendUntil: 0, beDone: false, lastMeet: 0, conf: p.conf, probe: !!p.probe, thesis: p.thesis, invalidation: p.invalidation, regime: p.regime, views: p.views, gap: p.gap ?? null, fast: !!p.fast, sit: p.sit || scoutPos.sit || [], lessonIds: [...new Set([...(scoutPos.lessonIds || []), ...(p.lessonIds || [])])], checked: false, peak: null });
        this.prices[p.market] = now; this.save();
        this.ui.say('BLITZ', `${wasScout ? '🚩' : '➕'} ${p.name} ${wasScout ? '선발대에 이어' : '가진 코인에'} ${f.qty.toFixed(6)}개를 더 샀습니다. 합계 평균 ${Math.round(entry).toLocaleString()}원 · 손절 ${Math.round(st2).toLocaleString()} · 목표 ${Math.round(scoutPos.target).toLocaleString()} · ${SCALP.checkMin}분 점검`);
        this.ui.fx('buy');
        this.ui.popup?.({ kind: 'buy', tag: wasScout ? 'scout' : 'add', name: p.name, krw: f.cost, stopPct: p.stopPct, targetPct: p.targetPct });
        return;
      }
      if (this.autoOn && answer !== '승인') this.st.auto.bought += 1;
      this.st.positions.push({ id: p.id, ...(p.scalp ? { beR: beTune().r } : {}), auto: answer !== '승인', scalp: !!p.scalp, market: p.market, name: p.name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: p.conf, probe: !!p.probe, via: p.via || 'meet', thesis: p.thesis, invalidation: p.invalidation, regime: p.regime, views: p.views, gap: p.gap ?? null, fast: !!p.fast, sit: p.sit || [], lessonIds: p.lessonIds || [] });
      this.prices[p.market] = now;
      this.save();
      this.ui.say('BLITZ', `${p.name} ${f.qty.toFixed(6)}개를 평균 ${Math.round(f.avg).toLocaleString()}원에 샀습니다. 손절 ${Math.round(stop).toLocaleString()} · 목표 ${Math.round(target).toLocaleString()}${p.scalp ? ` · ${SCALP.checkMin}분 점검` : ''}`);
      this.ui.fx('buy');
      this.ui.popup?.({ kind: 'buy', name: p.name, krw: f.cost, stopPct: p.stopPct, targetPct: p.targetPct });
      if (hand) this.ui.say('GUARD', `앱 화면을 켜 두시면 제가 계속 감시하다가 팔 때 알려 드립니다. 앱을 닫을 땐 빗썸 앱 예약 주문으로 손절가 ${Math.round(stop).toLocaleString()}원을 걸어 두시면 안전합니다.`);
    } catch (e) { this.ui.say('GUARD', `매수 실패: ${this.fail(e).message}`); }
  }
  reject() { if (!this.st.pending || !waitsOnHuman(this.st.pending)) return; const p = this.closeAsk('반려'); this.ui.say('ACE', `알겠습니다. ${p.name}은 넘어가겠습니다.`); }

  async close(pos, why, px, fraction = 1) {
    // 같은 포지션을 두 번 팔지 않게 (5초마다 도는 점검이 겹칠 수 있음)
    this.closing ||= new Set();
    if (this.closing.has(pos.id)) return;
    this.closing.add(pos.id);
    this.breaker.recordToolUse('FIRM', 'order', { market: pos.market, side: 'ask' });
    try {
      // 절반 익절인데 남는 양이 최소 주문보다 작으면 그냥 전량 익절
      if (fraction < 1 && (pos.qty * (1 - fraction) * px < 6000 || pos.qty * fraction * px < 6000)) { fraction = 1; why = why === 'meethalf' ? 'meetsell' : 'target'; }
      const want = fraction < 1 ? pos.qty * fraction : pos.qty;
      const f = pos.mode === 'hand'
        ? { proceeds: want * px * (1 - this.cfg.feePct / 100), avg: px, fee: want * px * this.cfg.feePct / 100, qty: want }
        : await this.broker.sell(this.st, { ...pos, qty: want }, px);
      if (!f.gone && !(f.qty > 0)) throw new Error('매도가 체결되지 않았습니다');
      if (f.uuid) J.recordSlip(pos.market, 'sell', px, f.avg, Date.now(), why);
      pos.origCost ||= pos.cost; pos.origQty ||= pos.qty;
      // 절반 익절, 또는 일부만 팔림: 남은 양은 계속 들고 감시
      if (!f.gone && f.qty < pos.qty * 0.999) {
        const part = f.qty / pos.qty, partCost = pos.cost * part, partPnl = f.proceeds - partCost;
        pos.qty -= f.qty; pos.cost -= partCost; pos.partPnl = (pos.partPnl || 0) + partPnl; this.st.day.realized += partPnl;
        if (why === 'partial') {
          pos.partialDone = true; pos.peak = px;
          pos.trailPct = Math.min(3, Math.max(0.8, (pos.entry - pos.initStop) / pos.entry * 100));
          pos.stop = Math.max(pos.stop, pos.entry * (1 + roundTripPct(this.cfg) / 100));
          this.ui.say('BLITZ', `🎯 ${pos.name} 목표가 도달! ${(part * 100).toFixed(0)}% 먼저 팔아 ${Math.round(partPnl).toLocaleString()}원 챙겼습니다. 나머지는 최고가에서 ${pos.trailPct.toFixed(1)}% 빠지면 팝니다.`);
          this.ui.fx('win');
          this.ui.popup?.({ kind: 'part', name: pos.name, pnl: Math.round(partPnl), why: `${(part * 100).toFixed(0)}% 먼저 익절` });
        } else if (why === 'meethalf') {
          // 매도 회의 절반: 나머지는 본전 위 손절선 (지금 본전보다 높을 때)
          pos.halfDone = true;
          const be = pos.entry * (1 + roundTripPct(this.cfg) / 100);
          if (px > be * 1.001) pos.stop = Math.max(pos.stop, be);
          this.ui.say('WATCH', `${pos.name} 절반 팔았습니다 (${Math.round(partPnl).toLocaleString()}원). 나머지는 손절선 ${Math.round(pos.stop).toLocaleString()}원으로 지켜봅니다.`);
        } else { pos.sellAgain = { why, at: Date.now() }; this.ui.say('WATCH', `${pos.name} 일부(${(part * 100).toFixed(0)}%)만 팔렸습니다. 남은 양은 바로 다시 팝니다.`); }
        this.save();
        return;
      }
      this.st.positions = this.st.positions.filter(p => p.id !== pos.id);
      if (f.dust) this.ui.say('WATCH', `${pos.name} 남은 양이 5,000원 미만이라 빗썸에서 팔 수 없어 기록만 정리했습니다.`);
      const pnl = (f.gone ? 0 : f.proceeds - pos.cost * (f.qty / pos.qty || 1)) + (pos.partPnl || 0);
      const lastPnl = pnl - (pos.partPnl || 0);
      this.st.day.realized += lastPnl;
      const au = this.st.auto;
      if (this.autoOn && !(au.maxBuys && au.bought >= au.maxBuys)) this.st.lastCycle = 0; // 오토 모드: 끝나면 바로 다시 분석
      this.save();
      const label = EXIT_LABEL[why] || why;
      const pct = pnl / (pos.origCost || pos.cost) * 100; // 수수료·절반 익절까지 합친 실제 수익률
      this.ui.say('BLITZ', f.gone ? `${pos.name}은 이미 계좌에 없어서 기록만 정리했습니다.` : `${label}: ${pos.name} ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% (${Math.round(pnl).toLocaleString()}원, 수수료 포함)`);
      this.ui.fx(pnl >= 0 ? 'win' : 'lose');
      if (!f.gone) this.ui.popup?.({ kind: 'sell', name: pos.name, pct: +pct.toFixed(2), pnl: Math.round(pnl), why: label });
      const trade = { at: new Date().toISOString(), market: pos.market, name: pos.name, entry: pos.entry, exit: f.avg, pnl: Math.round(pnl), pct: +pct.toFixed(2), why, holdMin: Math.round((Date.now() - pos.openedAt) / 60e3), conf: pos.conf, probe: !!pos.probe, thesis: pos.thesis, invalidation: pos.invalidation, regime: pos.regime, mode: pos.mode, auto: !!pos.auto, views: pos.views, ...(pos.via ? { via: pos.via } : {}), ...(pos.scoutBuy ? { scout: true } : {}), ...(Number.isFinite(pos.gap) ? { gap: pos.gap } : {}), ...(pos.fast ? { fast: true } : {}),
        sit: pos.sit || [], maxPct: pos.maxPx ? +((pos.maxPx / pos.entry - 1) * 100).toFixed(2) : null,
        opened: new Date(pos.openedAt).toISOString(), stopPct0: pos.initStop ? +((1 - pos.initStop / pos.entry) * 100).toFixed(2) : null, targetPct0: pos.target ? +((pos.target / pos.entry - 1) * 100).toFixed(2) : null };
      if (!f.gone) { J.logTrade(trade); J.scoreLessons(pos.lessonIds, trade.pct); }
      if (!f.gone) this.reviewMaybe().catch(e => this.log(`복기 회의 오류: ${e.message}`)); // 📚 새 거래가 쌓였으면 승우 복기 회의
      if (!f.gone && this.cfg.tradeReflect === true && this.llm.ready && this.st.day.aiKRW < this.cfg.aiDailyBudgetKRW) { // 거래마다 교훈 한 줄 (예전 방식, 기본 끔: 복기 회의로 대체)
        this.reflectLater(trade, { date: this.ph().kst.date, market: pos.market, outcome: pnl >= 0 ? '수익' : '손실', sit: pos.sit || [], regime: pos.regime || null }).catch(() => {});
      }
    } catch (e) {
      // 🔁 다시 시도: 손절처럼 매번 다시 걸리는 이유가 아니어도(회의 매도·유의 공지 등) 10초 뒤 같은 이유로 다시 팖
      if (fraction >= 1) { pos.sellAgain = { why, at: Date.now() }; this.save(); }
      this.ui.say('WATCH', `${pos.name} 매도 실패: ${this.fail(e).message}. 다시 시도합니다.`);
    }
    finally { this.closing.delete(pos.id); }
  }
  // 📚 매도 복기 회의: 지난 복기 뒤 새 거래가 3개 이상(또는 마지막 거래 뒤 2시간)이면 승우가 전체 누적 통계로 직원 수칙을 고침 (AI 1번)
  async reviewMaybe(now = Date.now()) {
    if (this.cfg.review === false || this.reviewing || !this.llm.ready || this.st.credit || this.st.day.aiKRW >= this.cfg.aiDailyBudgetKRW) return null;
    this.reviewing = true;
    try {
      const r = await runReview(this.llm, { today: this.ph().kst.date, now });
      if (!r) return null;
      const KO = { add: '✅ 적용', watch: '👀 관찰 중', drop: '🗑 내림', reject: '✗ 버림' };
      const lines = [...r.applied.map(([k, x, why]) => `${KO[k]} ${nameOf(x.agent)}: ${x.text}${why && k !== 'drop' ? ` (${why})` : ''}`), ...r.dropped.map(x => `🗑 ${nameOf(x.agent)}: ${x.text} (${x.droppedWhy})`)];
      this.ui.say('ACE', `📚 복기 회의 (거래 ${r.n}건 + 전체 누적 기록): ${r.summary}${lines.length ? '\n' + lines.join('\n') : ' 수칙은 그대로.'}`);
      return r;
    } catch (e) { if (isCreditErr(e)) this.creditOut(); throw e; }
    finally { this.reviewing = false; }
  }
  // ── 📡 보유 감시 (지훈 WATCH) ─────────────────────────
  sellMeetOn() { return this.cfg.sellMeet !== false && this.llm.ready && !this.st.credit && this.st.day.aiKRW < this.cfg.aiDailyBudgetKRW; }
  // 💳 충전금 부족: 알림은 처음 한 번만, 그 뒤엔 조용히 쉬다가 30분마다 한 번 다시 시도
  creditOut() {
    const first = !this.st.credit;
    this.st.credit = { at: Date.now(), since: this.st.credit?.since || Date.now() };
    if (first) {
      this.ui.say('ACE', '💳 Anthropic API 충전금이 다 떨어졌어요. console.anthropic.com → Plans & Billing 에서 충전해 주세요. 충전될 때까지 회의를 쉬고 30분마다 한 번씩 다시 시도합니다 (지금 분석을 누르면 바로 시도). 보유 코인 손절·익절은 코드가 계속 지킵니다.');
      this.ui.alert?.();
    }
    this.save();
  }
  creditWait(now = Date.now()) { return !!this.st.credit && now - this.st.credit.at < CREDIT.retryMin * 60e3; }
  creditBack() {
    if (!this.st.credit) return;
    delete this.st.credit;
    this.ui.say('ACE', '💳 충전 확인! AI 회의를 다시 시작합니다.');
  }
  async sellOrAsk(pos, why, px, fraction = 1) {
    if (pos.mode === 'hand') return this.askSell(pos, why === 'meethalf' ? 'meetsell' : why, px);
    return this.close(pos, why, px, fraction);
  }
  // 약한 신호 확인 (20초마다, 공개 시세라 0원): 1분봉 급락·비트코인 급락·호가 쏠림·수익 반납
  async softWatch(pos, px, now = Date.now()) {
    if (now - (pos.softAt || 0) < SELL.softEverySec * 1e3 || now - (pos.lastMeet || 0) < SELL.cooldownMin * 60e3) return null;
    pos.softAt = now;
    const [c1, obs] = await Promise.all([this.api.candles(pos.market, 1, 21).catch(() => []), this.api.orderbook([pos.market]).catch(() => [])]);
    const sig = softSignal({ pos, px, c1, book: bookImbalance((obs || [])[0]), btcHist: this.btcHist || [], now, upDrop: this.cfg.upbit !== false ? this.up?.drop(pos.market, now) : null });
    if (sig) await this.sellMeeting(pos, sig, px, { c1, book: bookImbalance((obs || [])[0]) });
    return sig;
  }
  // 매도 회의: sig 는 'target' · 'scalptime' · 약한 신호 문장
  async sellMeeting(pos, sig, px, pre = {}) {
    this.sellBusy ||= new Set();
    if (this.sellBusy.has(pos.id) || this.closing?.has(pos.id)) return null;
    const kind = kindOf(sig), choices = CHOICES[kind], hard = kind !== 'soft';
    pos.met ||= {};
    const sigText = sig === 'target' ? `목표가(${Math.round(pos.target).toLocaleString()}원) 도달` : sig === 'scalptime' ? `${SCALP.checkMin}분 점검: ${SCALP.keepPct > 0 ? `+${SCALP.keepPct}% 미달` : '손실 중'}` : sig;
    // 회의를 못 열면(꺼짐·AI 키·예산, 또는 같은 신호로 이미 회의함) 코드 규칙대로
    if (!this.sellMeetOn() || (hard && pos.met[sig])) {
      if (hard) { this.ui.say('WATCH', `${pos.name} ${sigText}. 규칙대로 ${sig === 'target' ? '익절' : '정리'}합니다.`); await this.sellOrAsk(pos, sig, px); }
      return null;
    }
    if (hard) pos.met[sig] = true;
    pos.lastMeet = Date.now(); this.sellBusy.add(pos.id); this.save();
    this.ui.sellMeet?.(true);
    const ph = this.ph();
    const gain = +((px / pos.entry - 1) * 100).toFixed(2);
    this.ui.say('WATCH', `📡 ${pos.name} ${sigText} (지금 ${gain >= 0 ? '+' : ''}${gain}%). 성안·태오·민호, 회의실로! 빠르게 정합시다.`);
    let dec = null;
    try {
      // 1분봉·호가를 동시에 (이미 받은 게 있으면 그대로)
      const [c1, book] = await Promise.all([
        pre.c1 || this.api.candles(pos.market, 1, 21).catch(() => []),
        pre.book !== undefined ? pre.book : this.api.orderbook([pos.market]).then(o => bookImbalance((o || [])[0]), () => null),
      ]);
      const hist = this.btcHist || [], b0 = hist.find(([t]) => Date.now() - t <= 5 * 60e3)?.[1], b1 = hist.at(-1)?.[1];
      const data = {
        coin: `${pos.name} (${pos.market})`, signal: sigText, price: px, entry: pos.entry, pnlPct: gain,
        maxPct: pos.maxPx ? +((pos.maxPx / pos.entry - 1) * 100).toFixed(2) : gain, heldMin: Math.round((Date.now() - pos.openedAt) / 60e3),
        stop: Math.round(pos.stop * 1e4) / 1e4, target: Math.round(pos.target * 1e4) / 1e4, checked20m: !!pos.checked,
        thesis: pos.thesis || '', invalidation: pos.invalidation || '',
        last10x1m: (c1 || []).slice(0, 10).map(k => ({ t: String(k.candle_date_time_kst).slice(11, 16), close: +k.trade_price, chgPct: +((+k.trade_price / +k.opening_price - 1) * 100).toFixed(2), valueKRW: Math.round(+k.candle_acc_trade_price) })),
        book, btc5mPct: b0 && b1 ? +((b1 / b0 - 1) * 100).toFixed(2) : null,
      };
      // 🧪 매도 회의에서 보여 준 교훈도 이 거래 결과로 채점 (지훈·성안·태오·민호 개인 메모 + 같은 코인·상황 교훈)
      const seenL = ls => { pos.lessonIds = [...new Set([...(pos.lessonIds || []), ...ls.map(J.lessonKey)])]; return ls; };
      const common = seenL(J.recall(pos.market, pos.sit || []));
      { const ss = J.sellMeetStats(); if (ss.sold.n || ss.kept.n) data.record = `지훈 매도 회의 최근 채점 (결정 20분 뒤 가격): 판 결정 ${ss.sold.n}건 · 그 뒤 평균 ${ss.sold.avg ?? '-'}% · 잘함 ${ss.sold.good ?? '-'}% / 들고 간 결정 ${ss.kept.n}건 · 그 뒤 평균 ${ss.kept.avg ?? '-'}% · 잘함 ${ss.kept.good ?? '-'}%${sellTooEarly(ss) && weakSoft(sig) ? ' → 약한 신호(호가 쏠림·수익 반납)에선 팔기 대신 손절선 올리기를 쓰세요 (코드도 팔기를 막음)' : ''}`; }
      if (common.length) data.lessons = common.map(l => `[${(l.support || 1) >= J.LESSON_FIRM ? '반복 확인' : '참고'}] ${l.outcome}: ${l.text}`);
      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: J.agentStats(), agentLessons: a => seenL(J.agentLessons(a)), agentRules: a => activeRules(a) };
      const io = { say: (a, t) => this.ui.say(a, t), busy: (a, on) => this.ui.busy(a, on) };
      dec = await Promise.race([runSellMeeting(this.llm, ctx, data, choices, io), new Promise((_, no) => setTimeout(() => no(new Error('회의가 너무 길어짐')), SELL.timeoutMs))]);
    } catch (e) {
      if (isCreditErr(e)) this.creditOut();
      this.ui.say('WATCH', `회의가 안 됐어요 (${isCreditErr(e) ? '💳 API 충전금 부족' : e.message}). 규칙대로 ${hard ? (sig === 'target' ? '익절합니다' : '정리합니다') : '그대로 지켜봅니다'}.`);
    } finally {
      this.sellBusy.delete(pos.id);
      if (!this.sellBusy.size) this.ui.sellMeet?.(false);
    }
    const cur = this.st.positions.find(p => p.id === pos.id);
    const nowPx = this.prices[pos.market] || px;
    const a = cur ? normalize(dec, sig, cur, nowPx, { holdWeak: this.cfg.holdWeak !== false && sellTooEarly(J.sellMeetStats()) }) : { act: 'gone' };
    S.append('sellmeets', { at: new Date().toISOString(), market: pos.market, name: pos.name, sig: kind, text: sigText, decision: dec?.decision || null, act: a.act, px: nowPx, pnlPct: +((nowPx / pos.entry - 1) * 100).toFixed(2), ret20: null, good: null });
    if (!cur) { this.ui.say('WATCH', `${pos.name}은 회의 중에 이미 정리됐습니다.`); return a; }
    if (dec) this.ui.say('WATCH', `${dec.summary} (결정: ${DECISION_LABEL[dec.decision] || dec.decision}${a.note ? ` → ${a.note}` : ''})`);
    const fmt = n => Math.round(n).toLocaleString();
    if (a.act === 'sell') await this.sellOrAsk(cur, hard && !dec ? sig : 'meetsell', nowPx);
    else if (a.act === 'half') await this.sellOrAsk(cur, 'meethalf', nowPx, 0.5);
    else if (a.act === 'stop') { cur.stop = a.stop; this.ui.say('WATCH', `${cur.name} 손절선을 ${fmt(a.stop)}원으로 올렸습니다.`); }
    else if (a.act === 'run') {
      Object.assign(cur, { ran: true, checked: true, peak: nowPx, trailPct: SELL.runTrailPct, stop: a.stop });
      this.ui.say('WATCH', `🎯 ${cur.name} 더 들고 갑니다. 손절선 ${fmt(a.stop)}원으로 번 돈을 잠갔고, 최고가에서 ${SELL.runTrailPct}% 빠지면 팝니다 (최대 ${SCALP.maxMin}분).`);
    } else if (a.act === 'more') {
      Object.assign(cur, { extendUntil: Date.now() + SELL.moreMin * 60e3, stop: a.stop });
      this.ui.say('WATCH', `${cur.name} ${SELL.moreMin}분만 더 봅니다. 손절선은 ${fmt(a.stop)}원으로 올렸어요. 그때도 +${SCALP.keepPct}% 못 가면 바로 팝니다.`);
    }
    this.save();
    return a;
  }

  // 직접 주문 모드: 팔 때가 되면 알림 (같은 사유는 3분마다 다시 울림)
  askSell(pos, why, px) {
    const a = pos.sellAsk;
    if (a && a.why === why && Date.now() - a.at < 3 * 60e3) return;
    pos.sellAsk = { why, px, at: Date.now() }; this.save();
    const label = EXIT_LABEL[why] || why;
    this.ui.say('WATCH', `🚨 ${pos.name} ${label} 시점입니다! 빗썸 앱에서 지금 시장가로 전량 팔아 주시고 '팔았어요'를 눌러 주세요. (현재 ${Math.round(px).toLocaleString()}원)`);
    this.ui.alert();
  }
  // 직접 주문 모드: 대표님이 빗썸 앱에서 판 가격으로 기록
  async confirmSold(id, px) {
    const pos = this.st.positions.find(p => p.id === id); if (!pos) return;
    if (!(px > 0)) throw new Error('판 가격을 넣어 주세요');
    await this.close(pos, pos.sellAsk?.why || 'manual', px);
  }
  async sellNow(id) {
    const pos = this.st.positions.find(p => p.id === id); if (!pos) return;
    const [t] = await this.api.ticker(pos.market);
    await this.close(pos, 'manual', +t.trade_price);
  }
  toggleKill() { this.st.kill = !this.st.kill; this.save(); this.ui.say('GUARD', this.st.kill ? '긴급정지! 신규 매수를 멈춥니다. 보유분 손절·정리는 계속 지킵니다.' : '긴급정지를 풀었습니다.'); }
  resetDry() { this.st = structuredClone(S.DEFAULT_STATE); S.save('journal', J.trades().filter(t => t.mode !== 'dry')); this.save(); }
}
export { roundTripPct };
