// 📡 보유 감시 → 매도 회의 · 매도 확인 (Engine 메서드 묶음)
// 행동은 engine.js 안에 있을 때와 똑같음: Object.assign(Engine.prototype, …) 로 붙임
import { nameOf } from './names.js';
import { bithumbFor, row0 } from './bithumb.js';
import { AI } from './ai.js';
import { isCreditErr } from './llm.js';
import { snapshot, coinPick, isStable } from './market.js';
import { simReport, scalpReport } from './simtalk.js';
import { runReview, activeRules } from './review.js';
import { runResearch, reflect, reflectReq, scoreNeed, recheckWait, runSellMeeting, waitBase, pct100, riskKo, EXTRA } from './agents.js';
import { SELL, CHOICES, DECISION_LABEL, kindOf, suCoded, SU_HARD, softSig, softRepeat, holdAlt, normalize, ACT_SELLS, sellTooEarly, weakSoft, keptTooLong } from './sellmeet.js';
import { bookImbalance } from './ta.js';
import { phase, toHM, addExtra, endExtra } from './schedule.js';
import { entryBlock, sizePlan, checkExit, roundTripPct, protectBlock, coinProtect } from './risk.js';
import { beLine, isDeskPos } from './risk.js'; // 🛟 BE+ · 🎯 v222 데스크
import { exitPickNow, rideOff, PICK } from './scorelearn.js'; // 📐 모든 매수 매도 방식 · 🏃 더 들고 가기 쉼
import { STYLE_KO } from './analog.js';
import { Broker } from './broker.js';
import { SCALP, isScalp, breakoutNow, HOT_MULT } from './sim.js';
import { normCandles } from './ta.js';
import { readTape, fakeBreakout } from './tape.js';
import { UPBIT, UpbitLead, upGet, parseNotices, KIND_WORD, marketEvents } from './upbit.js';
import { BINANCE, BinanceLead, bnSymbols, bnPrices, toKRW } from './binance.js';
import * as J from './journal.js';
import { autCheck } from './autopsy.js';
import * as S from './store.js';
import { CircuitBreaker, openQuestion, waitsOnHuman } from '../vendor/upstream.mjs';
import { registerSecrets } from './redact.js';
import { tgRisk } from './notify.js'; // ✈️ v216
import { gateState, applyGate } from './meetgate.js';
import { needConfirm, confirmStep, logConfirm, confirmOff, confirmDue, scoreConfirm, saveConfirmScore, CONFIRM, beTune, beSims, beSimFor, saveBeSim, BE, kstTo } from './entry.js';
import { upGateCheck, logUpGate, dueUpGate, scoreUpGateOne, reasonTag } from './upgate.js';
import { scalpFeatures } from './ta.js';
import { duelOf, logDuel, duelDue, scoreDuel, saveDuel } from './duel.js';
import { MIN_HOLD_MIN, PROBE_MULT, ADD, TIMING, REFLECT_POLL_MS, BOUNCE, bounceNeed, bounceStep, CREDIT, CALM, calmOf, NO_AGAIN_MIN, recentlyNo, waitPlan, timingOnly, HOT, LATE, BO_BAD_MULT, SCOUT, BTC_GUARD, BREAKER_WORD, CAUSE_WORD, uid, scalpMult, MODE_LABEL, EXIT_LABEL, unchanged } from './engine-rules.js';
import { tSuf } from './shortid.js'; // 🧾 v226.11 검사: 손절 매도 안 됨 알림에도 매매 번호

// 🚨 손절류 매도가 안 될 때 (실전): 처음 신호 뒤 30초 넘거나 3번 실패하면 크게 알림, 팔릴 때까지 60초마다 다시
export const STOPFAIL = { afterSec: 30, tries: 3, everySec: 60 };
export const STOP_EXITS = new Set(['stop', 'trailstop', 'scalpmax', 'cutoff', 'warning', 'upwarning', 'autoend', 'srvoff', 'time']);

export const methods = {
  // 📋 지훈 말풍선 상세: 지금 숫자 + 왜 그렇게 했는지 (사무실에서 지훈을 누르면 보임)
  watchNote(pos, px, head, why = [], extra = []) {
    const pct = (a, b) => +((a / b - 1) * 100).toFixed(2), sg = n => (n > 0 ? '+' : '') + n;
    const fmt = n => (+n).toLocaleString('ko-KR', { maximumFractionDigits: 4 });
    const held = Math.round((Date.now() - (pos.openedAt || Date.now())) / 60e3);
    const facts = [
      `산 가격 ${fmt(pos.entry)}원 → 지금 ${fmt(px)}원 (${sg(pct(px, pos.entry))}%)`,
      ...(pos.maxPx ? [`보유 중 최고 ${fmt(pos.maxPx)}원 (${sg(pct(pos.maxPx, pos.entry))}%)`] : []),
      `손절선 ${fmt(pos.stop)}원 (지금보다 ${pct(pos.stop, px)}%)${pos.checked || pos.partialDone || pos.beDone || pos.ran ? ' · 올린 손절선' : ''}`,
      `목표가 ${fmt(pos.target)}원 (지금보다 ${sg(pct(pos.target, px))}%)`,
      pos.scalp ? `보유 ${held}분 (점검 ${SCALP.checkMin}분 · 최대 ${pos.maxMin || SCALP.maxMin}분)${pos.checked ? ' · 점검 통과' : ''}` : `보유 ${held}분`,
      ...(pos.trailPct && (pos.checked || pos.ran) ? [`추적: 최고가에서 ${(+pos.trailPct).toFixed(1)}% 빠지면 팖`] : []),
    ];
    this.ui.note?.('WATCH', { summary: `${pos.name} · ${head}`, sections: [
      { h: `${pos.name} · ${head}`, items: why.filter(Boolean).map(t => typeof t === 'string' ? { t } : t) }, ...extra,
      { h: '📊 지금 숫자', items: facts.map(t => ({ t })) }, ...(pos.thesis ? [{ h: '산 이유', items: [{ t: pos.thesis }] }] : [])] });
  },
  async sellOrAsk(pos, why, px, fraction = 1) {
    if (pos.mode === 'hand') return this.askSell(pos, why === 'meethalf' ? 'meetsell' : why, px);
    return this.close(pos, why, px, fraction);
  },
  // 약한 신호 확인 (20초마다, 공개 시세라 0원): 1분봉 급락·비트코인 급락·호가 쏠림·수익 반납
  async softWatch(pos, px, now = Date.now()) {
    if (pos.own) return null; // 📢📦 v204 코드 매수 보유는 정한 계획으로만 팖 (AI 매도 회의 없음)
    if (isDeskPos(pos)) return null; // 🎯 v222 데스크도 (증명한 계획대로만)
    if (now - (pos.softAt || 0) < SELL.softEverySec * 1e3 || now - (pos.lastMeet || 0) < SELL.cooldownMin * 60e3) return null;
    pos.softAt = now;
    const [c1, obs] = await Promise.all([this.api.candles(pos.market, 1, 21).catch(() => []), this.api.orderbook([pos.market]).catch(() => [])]);
    const book = bookImbalance((obs || [])[0]);
    const s = softSig({ pos, px, c1, book, btcHist: this.btcHist || [], now, upDrop: (this.cfg.upbit !== false ? this.up?.drop(pos.market, now) : null) || (this.cfg.binance !== false && this.bn?.drop(pos.market, now) ? { ...this.bn.drop(pos.market, now), src: '바이낸스' } : null) });
    if (!s) return null;
    if (suCoded(pos, this.cfg) && !SU_HARD.includes(s.type)) return null; // 🔧 v199 📐 자리 보유: 약한 신호로는 회의 안 함
    // 🔁 지난 회의와 같은 신호 · 거의 같은 가격 · 같은 손절선이면 AI 회의 없이 지난 결정(그대로·손절선만 올림) 유지. 회의 간격도 그대로 (횟수만 셈)
    if (this.sellMeetOn() && softRepeat(pos, s.type, px, this.lossLock(pos, px))) { pos.lastMeet = now; pos.soft.n = (pos.soft.n || 0) + 1; J.bumpSellSkip('rep'); this.save(); return s.text; }
    await this.sellMeeting(pos, s.text, px, { c1, book, type: s.type });
    return s.text;
  },
  // 🔬 부검 규칙 '손실 중엔 매도 회의로 안 팖'이 켜져 있고 지금 손실(왕복 비용 포함) 중인가
  lossLock(pos, px) { return this.cfg.autopsy !== false && px < pos.entry * (1 + roundTripPct(this.cfg) / 100) && !!autCheck({}).noMeetLoss; },
  // 📐 모든 매수 매도 방식 자동 선택 (⚙ exitPick · ⚡스캘핑 · 직접 주문·추가 매수 아님): 같은 후보 짝 시험을 통과한 방식만, 아니면 null (기본 = 예전 그대로)
  exitPickFor(res, scoutPos) {
    if (this.cfg.exitPick === false || !isScalp(this.cfg) || this.cfg.mode === 'hand' || scoutPos) return null;
    const r = exitPickNow({ noTrail: this.cfg.sellFix !== false && keptTooLong(J.sellMeetStats()), off: { ride: !!rideOff() } });
    if (r.pick === 'base') return null;
    const s = r.st[r.pick], sg = v => (v > 0 ? '+' : '') + v;
    this.ui.say('WATCH', `📐 ${res.name}: 매도 방식을 '${STYLE_KO[r.pick]}'(으)로 합니다 (기록 ${PICK.blockH}시간 묶음 ${s.m}개${r.pick === 'ride' ? '·목표가 닿은 것' : ''}: 기본보다 평균 ${sg(s.mean)}%p, t ${s.t}).`);
    return r.pick;
  },
  // 🏃 '목표가에서 더 들고 가기' 방식(pos.exitStyle 'ride')이 목표가에 닿으면 AI 매도 회의 없이 코드가 LET_RUN 과 똑같이 (같은 normalize · keepPlan)
  //  ⚙ 끔 · 실제 거래가 나빠 쉼(rideOff) · '더 들고 가기' 채점 나쁨(🏃 매도 회의 자동 교정) · 직접 주문이면 false → 예전처럼 매도 회의
  rideOn(pos) { return pos?.exitStyle === 'ride' && !!pos.scalp && pos.mode !== 'hand' && this.cfg.exitPick !== false && !rideOff() && !(this.cfg.sellFix !== false && keptTooLong(J.sellMeetStats())); },
  async rideAtTarget(pos, px) {
    pos.met ||= {}; pos.met.target = true; pos.lastMeet = Date.now(); // 회의로 '더 들고 가기'를 정했을 때와 같은 표시 (같은 신호로 두 번 안 함 · 약한 신호 회의 간격)
    const a = normalize({ decision: 'LET_RUN' }, 'target', pos, px), fmt = n => Math.round(n).toLocaleString();
    if (a.act !== 'run') { // 잠글 손절선이 이미 현재가 근처 → 예전처럼 익절
      this.ui.say('WATCH', `${pos.name} 목표가(${fmt(pos.target)}원) 도달. ${a.note || ''} → 규칙대로 익절합니다.`);
      pos.noteDone = Date.now(); await this.sellOrAsk(pos, 'target', px); return a;
    }
    this.keepPlan(pos, a, px); pos.ride = 1;
    this.ui.say('WATCH', `🏃 ${pos.name}: 목표가 도달 — 기록상 더 들고 가는 게 나아서 번 돈을 잠그고 따라갑니다 (손절선 ${fmt(a.stop)}원).`);
    this.watchNote(pos, px, '더 들고 감 (번 돈 잠금)', [`신호: 목표가(${fmt(pos.target)}원) 도달`, `📐 매도 방식 '${STYLE_KO.ride}': 같은 후보 기록상 목표가에서 팔기보다 나아서 회의 없이 코드가 정함`, `손절선 ${fmt(a.stop)}원 · 최고가에서 ${SELL.runTrailPct}% 빠지면 팖 (최대 ${pos.maxMin || SCALP.maxMin}분)`]);
    pos.noteDone = Date.now(); this.save();
    return a;
  },
  // 매도 회의: sig 는 'target' · 'scalptime' · 약한 신호 문장
  async sellMeeting(pos, sig, px, pre = {}) {
    this.sellBusy ||= new Set();
    if (this.sellBusy.has(pos.id) || this.closing?.has(pos.id)) return null;
    if (isDeskPos(pos)) { if (sig === 'target') return this.close(pos, 'target', px); return null; } // 🎯 v222 데스크: 매도 회의 없음 (목표가 = 바로 익절)
    if (sig === 'target' && !pos.ran && pos.cs && this.csAtTarget) return this.csAtTarget(pos, px); // ⚡ v205 차트 신호 보유: 계획대로 따라가며 팖 (손절선 올리기만)
    if (sig === 'target' && !pos.ran && !suCoded(pos, this.cfg) && this.rideOn(pos)) return this.rideAtTarget(pos, px); // 🏃 회의 없이 코드가 더 들고 감 · 🔧 v199 검토: 📐 자리 보유는 1년 시험처럼 목표가에서 익절
    const kind = kindOf(sig), choices = CHOICES[kind], hard = kind !== 'soft';
    pos.met ||= {};
    const sigText = sig === 'target' ? `목표가(${Math.round(pos.target).toLocaleString()}원) 도달` : sig === 'scalptime' ? `${SCALP.checkMin}분 점검: ${SCALP.keepPct > 0 ? `+${SCALP.keepPct}% 미달` : '손실 중'}` : sig;
    // 🔧 v199 📐 자리로 산 보유: 목표가·20분 점검은 회의 없이 자리 시험과 같은 코드 규칙 · 약한 신호는 회의 안 함 (센 일만 회의)
    if (suCoded(pos, this.cfg) && (hard || !SU_HARD.includes(pre.type))) {
      if (!hard) return null;
      pos.xc = 'su';
      this.ui.say('WATCH', `📐 ${pos.name} ${sigText}. 자리 규칙대로 ${sig === 'target' ? '익절' : '정리'}합니다 (1년 시험과 같은 매도 · 매도 회의 없음).`);
      this.watchNote(pos, px, `📐 자리 규칙대로 ${sig === 'target' ? '익절' : '정리'}`, [`신호: ${sigText}`, '📐 자리로 산 보유는 자리 시험이 검증한 매도 규칙 그대로 (목표가 = 익절 · 20분 점검 미달 = 정리)']);
      pos.noteDone = Date.now(); await this.sellOrAsk(pos, sig, px);
      return null;
    }
    // 회의를 못 열면(꺼짐·AI 키·예산, 또는 같은 신호로 이미 회의함) 코드 규칙대로
    if (!this.sellMeetOn() || (hard && pos.met[sig])) {
      if (hard) { this.ui.say('WATCH', `${pos.name} ${sigText}. 규칙대로 ${sig === 'target' ? '익절' : '정리'}합니다.`); this.watchNote(pos, px, `규칙대로 ${sig === 'target' ? '익절' : '정리'}`, [`신호: ${sigText}`, `회의 없이 정한 이유: ${!this.sellMeetOn() ? '매도 회의가 꺼져 있거나 AI 예산·키·충전금 문제' : '같은 신호로 이미 회의를 했음'}`]); pos.noteDone = Date.now(); await this.sellOrAsk(pos, sig, px); }
      return null;
    }
    // 🔬 손실 중 약한 신호 + 부검 규칙: 회의해도 팔기는 '그대로'로 바뀌므로 AI 안 부르고 코드가 그대로 둠 (손절·시간 규칙에 맡김). 강한 신호(목표가·20분 점검)는 그대로 회의
    //  4번에 1번은 진짜 회의로 (규칙이 켜진 뒤에도 '회의가 팔자고 했나' 증거가 계속 쌓이게 · 팔자고 해도 아래에서 그대로 둠)
    if (!hard && this.lossLock(pos, this.prices[pos.market] || px) && (this.nmlExplore = (this.nmlExplore || 0) + 1) % 4) {
      const p0 = this.prices[pos.market] || px, first = !pos.nml;
      pos.nml ||= { at: Date.now(), px: p0, code: 1 }; // 부검 비교용: 회의했다면 팔았을 수 있는 값 (처음 막은 값, code: AI 없이 막음)
      pos.lastMeet = Date.now(); pos.soft = { type: pre.type || null, px: p0, stop: pos.stop, at: Date.now(), act: 'hold', code: 1 };
      S.append('sellmeets', { at: new Date().toISOString(), market: pos.market, name: pos.name, pid: pos.id, sig: kind, text: sigText, decision: null, act: 'hold', code: 1, px: p0, pnlPct: +((p0 / pos.entry - 1) * 100).toFixed(2), ret20: null, good: null });
      J.bumpSellSkip('code');
      if (first) this.ui.say('WATCH', `🔬 ${pos.name} ${sigText}. 손실 중이라 부검 규칙대로 회의 없이 그대로 둡니다 (손절·시간 규칙에 맡김).`);
      this.watchNote(pos, p0, '그대로 둠 (부검 규칙)', [`신호: ${sigText}`, '손실 중엔 매도 회의로 팔지 않는 부검 규칙이 켜져 있어 AI 회의 없이 그대로 둠 (손절·시간 규칙에 맡김)']);
      pos.noteDone = Date.now(); this.save();
      return { act: 'hold', code: true };
    }
    if (hard) pos.met[sig] = true;
    // 🔒 목표가에 닿으면 회의(AI 몇 초) 기다리는 동안 번 돈을 토하지 않게, 손절선부터 목표가 −0.3%로 올려 둠 (코드, 바로)
    if (sig === 'target' && this.cfg.targetLock !== false && pos.target > 0) {
      const lk = Math.round(Math.min(px, pos.target) * (1 - SELL.runLockPct / 100) * 1e4) / 1e4;
      if (lk > (pos.stop || 0) && lk < px) { pos.stop = lk; pos.locked = true; this.ui.say('WATCH', `🔒 ${pos.name} 목표가 도달: 회의하는 동안 번 돈을 지키려고 손절선을 ${Math.round(lk).toLocaleString()}원(목표가 −${SELL.runLockPct}%)으로 먼저 올렸어요.`); }
    }
    pos.lastMeet = Date.now(); this.sellBusy.add(pos.id); this.save();
    this.ui.sellMeet?.(true);
    const ph = this.ph();
    const gain = +((px / pos.entry - 1) * 100).toFixed(2);
    this.ui.say('WATCH', `📡 ${pos.name} ${sigText} (지금 ${gain >= 0 ? '+' : ''}${gain}%). 리스크팀 원탁으로 갑니다. 태오·서진·민호, 빠르게 정합시다!`);
    let dec = null, data = null, failWhy = '';
    try {
      // 1분봉·호가를 동시에 (이미 받은 게 있으면 그대로)
      const [c1, book] = await Promise.all([
        pre.c1 || this.api.candles(pos.market, 1, 21).catch(() => []),
        pre.book !== undefined ? pre.book : this.api.orderbook([pos.market]).then(o => bookImbalance((o || [])[0]), () => null),
      ]);
      const hist = this.btcHist || [], b0 = hist.find(([t]) => Date.now() - t <= 5 * 60e3)?.[1], b1 = hist.at(-1)?.[1];
      data = {
        coin: `${pos.name} (${pos.market})`, signal: sigText, price: px, entry: pos.entry, pnlPct: gain,
        maxPct: pos.maxPx ? +((pos.maxPx / pos.entry - 1) * 100).toFixed(2) : gain, heldMin: Math.round((Date.now() - pos.openedAt) / 60e3),
        stop: Math.round(pos.stop * 1e4) / 1e4, target: Math.round(pos.target * 1e4) / 1e4, checked20m: !!pos.checked,
        thesis: pos.thesis || '', invalidation: pos.invalidation || '',
        last10x1m: (c1 || []).slice(0, 10).map(k => ({ t: String(k.candle_date_time_kst).slice(11, 16), close: +k.trade_price, chgPct: +((+k.trade_price / +k.opening_price - 1) * 100).toFixed(2), valueKRW: Math.round(+k.candle_acc_trade_price) })),
        book, btc5mPct: b0 && b1 ? +((b1 / b0 - 1) * 100).toFixed(2) : null,
        ...(pos.jhTm?.line && Date.now() - pos.jhTm.at < 120e3 ? { timeMachine: pos.jhTm.line } : {}), // ⏳ v228.48 jhtm.js: 15분 1,000번 굴림 (방금 · 짧게)
      };
      // 🧪 매도 회의에서 보여 준 교훈도 이 거래 결과로 채점 (지훈·태오·서진·민호 개인 메모 + 같은 코인·상황 교훈)
      const seenL = ls => { pos.lessonIds = [...new Set([...(pos.lessonIds || []), ...ls.map(J.lessonKey)])]; return ls; };
      const common = seenL(J.recall(pos.market, pos.sit || []));
      { const ss = J.sellMeetStats(); if (ss.sold.n || ss.kept.n) data.record = `지훈 매도 회의 최근 채점 (실제 경로: 판 결정은 규칙대로 들고 갔다면과, 들고 간 결정은 실제로 판 값과 회의 가격 비교. 그 뒤 평균 = 들고 간 쪽 − 판 쪽): 판 결정 ${ss.sold.n}건 · 그 뒤 평균 ${ss.sold.avg ?? '-'}% · 잘함 ${ss.sold.good ?? '-'}% / 들고 간 결정 ${ss.kept.n}건 · 그 뒤 평균 ${ss.kept.avg ?? '-'}% · 잘함 ${ss.kept.good ?? '-'}%${sellTooEarly(ss) && weakSoft(sig) ? ' → 약한 신호(호가 쏠림·수익 반납)에선 팔기 대신 손절선 올리기를 쓰세요 (코드도 팔기를 막음)' : ''}`; }
      if (common.length) data.lessons = common.map(l => `[${(l.support || 1) >= J.LESSON_FIRM ? '반복 확인' : '참고'}] ${l.outcome}: ${l.text}`);
      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: J.agentStats(), agentLessons: a => seenL(J.agentLessons(a)), agentRules: a => activeRules(a) };
      const io = { say: (a, t) => this.ui.say(a, t), busy: (a, on) => this.ui.busy(a, on) };
      dec = await Promise.race([runSellMeeting(this.llm, ctx, data, choices, io), new Promise((_, no) => setTimeout(() => no(new Error('회의가 너무 길어짐')), SELL.timeoutMs))]);
    } catch (e) {
      if (isCreditErr(e)) this.creditOut();
      failWhy = isCreditErr(e) ? '💳 API 충전금 부족' : String(e?.message || e || '오류');
      if (hard || typeof this.sfFallback !== 'function') this.ui.say('WATCH', `회의가 안 됐어요 (${failWhy}). 규칙대로 ${hard ? (sig === 'target' ? '익절합니다' : '정리합니다') : '그대로 지켜봅니다'}.`); // 🔒📡 v228.179 약한 신호 회의 실패 → 아래 코드 판단 (sellfix.js)
    } finally {
      this.sellBusy.delete(pos.id);
      if (!this.sellBusy.size) this.ui.sellMeet?.(false);
    }
    const cur = this.st.positions.find(p => p.id === pos.id);
    const nowPx = this.prices[pos.market] || px;
    let a = cur ? normalize(dec, sig, cur, nowPx, { holdWeak: this.cfg.holdWeak !== false && sellTooEarly(J.sellMeetStats()), sellKept: this.cfg.sellFix !== false && keptTooLong(J.sellMeetStats()) }) : { act: 'gone' };
    if (cur && !dec && !hard && failWhy && typeof this.sfFallback === 'function') try { a = this.sfFallback(cur, nowPx, pre.type || null, failWhy) || a; } catch { /* 🔒📡 v228.179 코드 판단 실패 → 예전처럼 그대로 */ }
    // 🔬 부검 규칙: 손실 중엔 약한 신호 매도 회의로 안 팖 (백테스트상 규칙대로 들고 간 쪽이 나았을 때만)
    if (cur && !hard && (a.act === 'sell' || a.act === 'half') && this.cfg.autopsy !== false && nowPx < cur.entry * (1 + roundTripPct(this.cfg) / 100) && autCheck({}).noMeetLoss) {
      if (!cur.nml || cur.nml.code) cur.nml = { at: Date.now(), px: nowPx, ...(a.act === 'half' ? { half: 1 } : {}) }; // 부검 비교용: 회의대로 팔았다면 (처음 막은 값 · 코드가 그대로 둔 값보다 우선)
      a = { act: 'hold', want: a.act, note: '🔬 손실 부검 규칙: 손실 중엔 회의로 팔지 않고 손절·시간 규칙에 맡김 (지난 거래 백테스트 통과)' };
    }
    if (cur) try { a = this.jhCalHook?.(a, { dec, sig, kind, cur, px: nowPx, data }) || a; } catch { /* 📊 v228.45 보정 실패 → 원래 결정 그대로 */ }
    // 📏 pid: 실제 경로 채점용 (들고 간 결정은 그 포지션이 실제로 판 값 · 판 결정은 alt: 안 팔았다면 걸었을 규칙으로 1분봉 재시뮬)
    const alt = cur && ACT_SELLS.has(a.act) ? holdAlt(sig, cur, nowPx, roundTripPct(this.cfg), Date.now(), { ride: this.rideOn(cur) }) : null; // 🏃 ride 방식이면 안 팔았다면 목표가에서도 더 들고 감
    S.append('sellmeets', { at: new Date().toISOString(), market: pos.market, name: pos.name, pid: pos.id, sig: kind, text: sigText, decision: dec?.decision || null, act: a.act, ...(a.want ? { want: a.want } : {}), px: nowPx, pnlPct: +((nowPx / pos.entry - 1) * 100).toFixed(2), ...(alt ? { alt } : {}), ...(a.jx ? { jx: a.jx } : {}), ...(a.fb ? { fb: 1 } : {}), ...(a.jc ? { jc: a.jc } : {}), ret20: null, good: null }); // 📊 v228.45 jx 칸 맥락 · jc 보정
    if (!cur) { this.ui.say('WATCH', `${pos.name}은 회의 중에 이미 정리됐습니다.`); return a; }
    if (dec) this.ui.say('WATCH', `${dec.summary} (결정: ${DECISION_LABEL[dec.decision] || dec.decision}${a.note ? ` → ${a.note}` : ''})`);
    {
      const last = (data?.last10x1m || []).slice(0, 3).map(k => `${k.t} ${k.chgPct > 0 ? '+' : ''}${k.chgPct}% (${Math.round(k.valueKRW / 1e4).toLocaleString()}만원)`).join(' · ');
      const ACT_KO = { sell: '전부 팖', half: '절반 팖', stop: '손절선만 올림', run: '더 들고 감 (번 돈 잠금)', more: `${SELL.moreMin}분 더 봄`, hold: '그대로 둠' };
      this.watchNote(cur, nowPx, ACT_KO[a.act] || (dec ? DECISION_LABEL[dec.decision] : '그대로 둠'), [
        `신호: ${sigText}`, dec ? `결정: ${DECISION_LABEL[dec.decision] || dec.decision}` : a.fb ? `회의가 안 돼서 ${a.note}` : `회의가 안 돼서 규칙대로: ${hard ? '정리' : '그대로 지켜봄'}`,
        !a.fb && a.note && `코드 보정: ${a.note}`, dec?.summary && { t: '지훈 한마디', body: dec.summary },
        a.stop && { t: '새 손절선', body: `${Math.round(a.stop).toLocaleString()}원` }],
        [...(dec ? [{ h: '🗣 리스크팀 원탁 회의 의견', items: [{ t: '태오 (더 들고 갈 이유)', body: dec.aggr || '-' }, { t: '서진 (남은 기대 vs 위험)', body: dec.neut || '-' }, { t: '민호 (잃을 수 있는 것)', body: dec.guard || '-' }] }] : []),
          ...(data ? [{ h: '📈 회의 때 본 숫자', items: [{ t: `회의 때 가격 ${(+data.price).toLocaleString()}원 · 수익 ${data.pnlPct}% · 최고 ${data.maxPct}%` }, { t: `BTC 5분 ${data.btc5mPct ?? '?'}%` }, ...(data.book ? [{ t: `호가 쏠림 ${data.book.imbalance ?? '?'} · 호가 차이 ${data.book.spreadPct ?? '?'}%` }] : []), ...(last ? [{ t: `최근 1분봉: ${last}` }] : [])] }] : [])]);
      cur.noteDone = Date.now();
    }
    const fmt = n => Math.round(n).toLocaleString();
    if (a.act === 'sell') await this.sellOrAsk(cur, hard && !dec ? sig : 'meetsell', nowPx);
    else if (a.act === 'half') { cur.halfSig = kind; await this.sellOrAsk(cur, 'meethalf', nowPx, 0.5); delete cur.halfSig; } // 나머지 계획은 close() 가 신호 보고 정함
    else if (a.act === 'stop') { cur.stop = Math.max(cur.stop || 0, a.stop); /* 🛑 v196 올리기만 */ this.ui.say('WATCH', `${cur.name} 손절선을 ${fmt(a.stop)}원으로 올렸습니다.`); }
    else if (a.act === 'run') {
      this.keepPlan(cur, a, nowPx);
      this.ui.say('WATCH', `🎯 ${cur.name}${tSuf(cur)} 더 들고 갑니다. 손절선 ${fmt(a.stop)}원으로 번 돈을 잠갔고, 최고가에서 ${SELL.runTrailPct}% 빠지면 팝니다 (최대 ${SCALP.maxMin}분).`);
    } else if (a.act === 'more') {
      this.keepPlan(cur, a, nowPx);
      this.ui.say('WATCH', `${cur.name} ${SELL.moreMin}분만 더 봅니다. 손절선은 ${fmt(a.stop)}원으로 올렸어요. 그때도 +${SCALP.keepPct}% 못 가면 바로 팝니다.`);
    }
    // 🔁 약한 신호 회의 결과(그대로·손절선만 올림)를 기억: 같은 신호가 거의 같은 가격으로 또 오면 AI 안 부름 (판 결정 뒤·회의 실패는 기억 안 함)
    if (kind === 'soft' && dec) { if (a.act === 'hold' || a.act === 'stop') cur.soft = { type: pre.type || null, px: nowPx, stop: cur.stop, at: Date.now(), act: a.act }; else delete cur.soft; }
    this.save();
    return a;
  },
  // 🏃 남은 양 계획: 'run' 더 들고 가기(번 돈 잠금 + 최고가 추적) · 'more' 5분 더 보기. 회의 결정과 '절반 팔기' 뒤 나머지에 같이 씀
  keepPlan(pos, a, px) {
    if (a.act === 'run') Object.assign(pos, { ran: true, checked: true, peak: px, trailPct: SELL.runTrailPct, stop: Math.max(pos.stop || 0, a.stop || 0) }); // 🛑 v196 손절선은 올리기만
    else if (a.act === 'more') Object.assign(pos, { extendUntil: Date.now() + SELL.moreMin * 60e3, stop: Math.max(pos.stop || 0, a.stop || 0) });
  },
  // 직접 주문 모드: 팔 때가 되면 알림 (같은 사유는 3분마다 다시 울림)
  askSell(pos, why, px) {
    const a = pos.sellAsk;
    if (a && a.why === why && Date.now() - a.at < 3 * 60e3) return;
    pos.sellAsk = { why, px, at: Date.now() }; this.save();
    const label = EXIT_LABEL[why] || why;
    this.ui.say('WATCH', `🚨 ${pos.name}${tSuf(pos)} ${label} 시점입니다! 빗썸 앱에서 지금 시장가로 전량 팔아 주시고 '팔았어요'를 눌러 주세요. (현재 ${Math.round(px).toLocaleString()}원)`);
    this.ui.alert('trade'); // 🔧 v226.15 '팔았어요' 칸이 있는 트레이딩 탭으로
  },
  // 직접 주문 모드: 대표님이 빗썸 앱에서 판 가격으로 기록
  async confirmSold(id, px) {
    const pos = this.st.positions.find(p => p.id === id); if (!pos) return;
    if (!(px > 0)) throw new Error('판 가격을 넣어 주세요');
    await this.close(pos, pos.sellAsk?.why || 'manual', px);
  },
  async sellNow(id) {
    const pos = this.st.positions.find(p => p.id === id); if (!pos) return;
    // 🔧 v226.15 시세 요청이 실패해도 마지막 시세로 팖 (시장가 매도라 값은 기록용) · 그것도 없으면 이유를 알림
    let px = 0; try { px = +row0(await this.api.ticker(pos.market))?.trade_price || 0; } catch (e) { px = this.prices?.[pos.market] > 0 ? this.prices[pos.market] : 0; if (!(px > 0)) throw new Error(`시세를 못 받음 (${String(e?.message || e).slice(0, 40)})`); }
    if (!(px > 0)) px = this.prices?.[pos.market] > 0 ? this.prices[pos.market] : 0;
    if (!(px > 0)) throw new Error('시세를 못 받음');
    await this.close(pos, 'manual', px);
  },
  // 🚨 손절류 매도 시작 기록 (실전만): 처음 팔기로 한 시각 → 안 팔리면 exitWatch 가 크게 알림
  exitTrack(pos, why, now = Date.now()) {
    if ((pos.mode || this.cfg.mode) !== 'live' || !STOP_EXITS.has(why) || pos.exitFail) return;
    pos.exitFail = { why, since: now, n: 0, err: '' };
  },
  exitFailed(pos, e, now = Date.now()) {
    const x = pos.exitFail; if (!x) return;
    x.n++; x.err = String(e?.message || e || '').slice(0, 70);
    this.exitWatch(now);
  },
  // 30초 넘게 안 팔렸거나 3번 실패: 소리·진동·사무실 탭 + 🌙 절전 화면 깨움 + 빨간 줄. 팔리거나 계좌에서 없어질 때까지 60초마다 다시
  exitWatch(now = Date.now()) {
    for (const pos of this.st.positions || []) {
      const x = pos.exitFail;
      // 앱이 더는 팔려는 중이 아님 (매도 중·다시 팔기·더 사는 중 아님): 다른 매도(회의 절반 등)가 돌 때 닿았던 신호 → 지움 (거짓 알림·📏 신호→체결 초 부풀림 방지)
      if (x && !this.closing?.has(pos.id) && !pos.sellAgain && !pos.adding) { delete pos.exitFail; continue; }
      if (!x || !(now - x.since >= STOPFAIL.afterSec * 1e3 || x.n >= STOPFAIL.tries) || now - (x.alarmAt || 0) < STOPFAIL.everySec * 1e3) continue;
      x.alarmAt = now; this.save();
      this.ui.say('WATCH', this.exitFailLine(pos, now));
      this.ui.alert?.(); this.ui.wake?.();
      try { tgRisk(this.exitFailLine(pos, now), `x:${pos.id}:${Math.floor(now / 600e3)}`, this.cfg); } catch { /* ✈️ v216 큰 오류: 손절 매도가 안 됨 (10분에 한 번) */ }
    }
  },
  exitFailLine(pos, now = Date.now()) {
    const x = pos.exitFail; if (!x) return '';
    const s = Math.max(0, Math.round((now - x.since) / 1e3)), t = s < 120 ? `${s}초` : `${Math.floor(s / 60)}분`;
    const q = (Math.floor(pos.qty * 1e8) / 1e8).toLocaleString('ko-KR', { maximumFractionDigits: 8 });
    return `🚨 ${pos.name}${tSuf(pos)} ${EXIT_LABEL[x.why] || x.why} 매도가 ${t}째 안 돼요 (${x.n ? `${x.n}번 실패: ${x.err}` : '빗썸 응답 기다리는 중'}) · 빗썸 앱에서 직접 파세요: ${pos.market.slice(4)} ${q}개 시장가`;
  },
  // 📏 손절류 매도 측정 (판단엔 안 씀): 신호 → 체결 초(lagS, 실전) · 손절선보다 얼마나 아래서 팔렸나(overStop %, +면 아래)
  exitMeas(pos, why, avg, now = Date.now()) {
    const m = {};
    if (pos.exitFail && STOP_EXITS.has(why)) m.lagS = +((now - pos.exitFail.since) / 1e3).toFixed(1);
    if ((why === 'stop' || why === 'trailstop') && pos.stop > 0 && avg > 0) m.overStop = +((1 - avg / pos.stop) * 100).toFixed(2);
    return m;
  },
  // 🛟 거래 기록용 (작게): be:1 = 본전으로 올린 손절선(점검 전)에서 판 '본전 손절' · bl = BE+ 본전선 % (켜졌던 포지션만) · beR(1R 아닐 때만, 그림자 짝용)
  //  손절선이 다른 이유(📉 BTC·🧷 약한 신호·🔒 목표가)로 본전선보다 더 올라가 있었으면 본전 손절이 아님
  beFields(pos, tw) {
    const be = tw === 'stop' && pos.beDone && !pos.checked && pos.stop > 0 && Math.abs(pos.stop / beLine(pos, this.cfg).be - 1) < 1e-6;
    return { ...(be ? { be: 1 } : {}), ...(pos.beLvl > 0 ? { bl: pos.beLvl } : {}), ...(pos.beR != null && pos.beR !== 1 ? { beR: pos.beR } : {}) };
  },
  // 🧹 계좌에 이미 없는 포지션(빗썸 앱에서 직접 판 것): 학습용 정보는 빼고 손익만 '수동 정리'로 기록
  goneTrade(t, f) {
    const { at, pid, market, name, entry, exit, pnl, pct, holdMin, mode, auto, opened } = t;
    return { at, pid, ...(t.no ? { no: t.no } : {}), ...(t.mno ? { mno: t.mno } : {}), market, name, entry, exit, pnl, pct, why: 'gone', holdMin, mode, auto, opened, gone: true, ...(f?.dust ? { dust: true } : {}) }; // 🧾 v226.11 번호도
  },
};
