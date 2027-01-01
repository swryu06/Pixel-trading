// 👀 시세 감시: 급변 · 업비트 선행/공지 · 박스 돌파 · BTC 감시 (Engine 메서드 묶음)
// 행동은 engine.js 안에 있을 때와 똑같음: Object.assign(Engine.prototype, …) 로 붙임
import { nameOf } from './names.js';
import { bithumbFor } from './bithumb.js';
import { AI } from './ai.js';
import { isCreditErr } from './llm.js';
import { snapshot, coinPick, isStable, warnRead } from './market.js';
import { simReport, scalpReport } from './simtalk.js';
import { runReview, activeRules } from './review.js';
import { runResearch, reflect, reflectReq, scoreNeed, recheckWait, runSellMeeting, waitBase, pct100, riskKo, EXTRA } from './agents.js';
import { SELL, CHOICES, DECISION_LABEL, kindOf, softSignal, normalize, ACT_SELLS, sellTooEarly, weakSoft } from './sellmeet.js';
import { bookImbalance } from './ta.js';
import { phase, toHM, addExtra, endExtra } from './schedule.js';
import { entryBlock, sizePlan, checkExit, roundTripPct, protectBlock, coinProtect, coinHits, protectTrades } from './risk.js';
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
import { needConfirm, confirmStep, logConfirm, confirmOff, confirmDue, scoreConfirm, saveConfirmScore, CONFIRM, beTune, beSims, beSimFor, saveBeSim, BE, kstTo } from './entry.js';
import { upGateCheck, logUpGate, dueUpGate, scoreUpGateOne, reasonTag, spreadMaxOf } from './upgate.js';
import { WIDE, surveyPick, surveySpreads, wideLists, chunked, wideOff, wideOffWhy } from './upgate.js'; // 📡 넓힌 감시
import { scalpFeatures } from './ta.js';
import { duelOf, logDuel, duelDue, scoreDuel, saveDuel } from './duel.js';
import { MIN_HOLD_MIN, PROBE_MULT, ADD, TIMING, REFLECT_POLL_MS, BOUNCE, bounceNeed, bounceStep, CREDIT, CALM, calmOf, NO_AGAIN_MIN, recentlyNo, waitPlan, timingOnly, HOT, LATE, BO_BAD_MULT, SCOUT, BTC_GUARD, BREAKER_WORD, CAUSE_WORD, uid, scalpMult, MODE_LABEL, EXIT_LABEL, unchanged } from './engine-rules.js';

export const methods = {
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
  },
  // ⚡ 1분 시세 기록: 누적 거래대금(acc_trade_price)의 1분 차이를 모아 최근 1시간 거래대금을 계산. 하루 기준 시각에 0으로 돌아가면 새 값을 그대로 더함
  // 정기 분석 전에 특정 코인부터 회의 (박스 돌파 · 업비트 선행 · 업비트 상장 공지)
  async earlyMeet({ focus, who, text, kind, w }) {
    if (this.busy || this.waitIn || this.st.pending || this.buyN > 0) return false; // 🔧 v209 다시 고침: 회의·대기 확인·결재·매수가 도는 중이면 cycle 이 안 열리니 신호(imMark·lastEarly)도 안 씀 (같은 코인 20분 쿨다운을 헛되이 안 씀)
    const off = J.entryOff(this.cfg, kind);
    if (off) { // 🧭 이 유형 매수는 성적이 나빠 꺼져 있음 → 회의(AI 비용)도 안 엶
      this.st.lastEarly = Date.now();
      if (Date.now() - (this.offSaid?.[kind] || 0) > 3600e3) { (this.offSaid ||= {})[kind] = Date.now(); this.ui.say('SIM', `🧭 ${J.ENTRY_LABEL[kind]} 신호가 왔지만, 이 유형 매수는 ${off.why}라 ${new Date(off.until).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}까지 쉬는 중이에요. 회의를 열지 않습니다 (AI 0원).`); }
      return;
    }
    try { this.imMark?.((focus || []).map(f => f?.market)); } catch { /* 🔧 v198 검사: 앞당긴 회의 코인도 즉시 회의 같은 코인 지킴에 */ }
    this.st.lastEarly = Date.now(); this.focus = focus; this.meetKind = kind; this.meetW = w ? 1 : 0; this.meetWhy = text.replace(/정기 분석 전이지만.*$/, '').replace(/^⚡\s*/, '').trim();
    this.ui.say(who, text); this.ui.fx?.('surge'); this.surging = true; // 🔧 v212.1 알림 소리만 (매수 아님 → '성안 실행' 안 띄움)
    try { await this.cycle(); } finally { this.surging = false; this.focus = []; }
  },
  // 빗썸 원화 코인 목록 (1시간마다)
  async krwMarkets(now = Date.now()) {
    if (!this.allM || now - this.allM.at > 3600e3) {
      const ms = await this.api.markets();
      const krw = ms.filter(m => m.market.startsWith('KRW-'));
      this.names = { ...Object.fromEntries(krw.map(m => [m.market, m.korean_name])), ...(this.names || {}) };
      this.enNames = Object.fromEntries(krw.map(m => [m.market, m.english_name || ''])); // 📰 뉴스 신호 코인 찾기 (영어 이름)
      this.allM = { at: now, list: krw.map(m => m.market).filter(m => !isStable(m)), usdt: krw.some(m => m.market === 'KRW-USDT') }; // 🌏 v226.15 테더는 매매 목록엔 안 넣고 김프 계산용 시세만
    }
    return this.allM.list;
  },
  // 📈 업비트·빗썸 가격을 같이 받음: 지난 스캔 코인 + 보유 코인 (업비트에도 있는 것만)
  //  📡 넓힌 감시(wide: 회의·결재 대기 없을 때): 그 뒤에 호가 좁은 코인을 따로 받아 합침 (예전 목록 요청은 그대로 · 넓힌 쪽이 실패해도 예전 감시는 안 쉼)
  async upbitPoll(now = Date.now(), wide = true) {
    const up = (this.up ||= new UpbitLead());
    if (!up.markets || now - up.marketsAt > 3600e3) {
      const { j } = await upGet('markets', null, this.cfg, { now });
      up.markets = new Set((j || []).map(m => m.market).filter(m => /^KRW-[A-Z0-9]{1,12}$/.test(m))); up.marketsAt = now;
    }
    const full = [...new Set([...this.st.positions.map(p => p.market), ...(this.st.watch?.coins || []).map(c => c.m), 'KRW-BTC'])].filter(m => up.markets.has(m));
    const { base: want, extra } = this.wideFor('upbit', full, m => up.markets.has(m), UPBIT.maxMarkets, now, wide);
    if (!want.length) return 0;
    const bp = Promise.all([upGet('ticker', want, this.cfg, { now }), this.api.ticker(want)]); // 예전 목록 요청 먼저
    const xp = extra.length ? this.wideGet('upbit', extra, now) : null;
    const [{ j }, bts] = await bp;
    const upPx = Object.fromEntries((j || []).map(t => [t.market, +t.trade_price])), btPx = Object.fromEntries((bts || []).map(t => [t.market, +t.trade_price]));
    const x = this.wideDone('upbit', await xp, now);
    if (x) { Object.assign(upPx, x.px); Object.assign(btPx, x.bt); }
    up.push(now, upPx, btPx);
    this.imUpPush?.(now, j); // 🎯 v198 즉시 회의: 업비트 1분 등락 · 거래대금 (받은 것만 · 요청 0)
    return want.length + (x ? extra.length : 0);
  },
  // 📡 넓힌 감시 목록: 예전 목록(full, 상한 cap0 그대로) + 조사에서 호가 좁은 코인. 꺼짐·쉼·조사 없음/낡음·실패 뒤 30분이면 예전 그대로
  wideFor(src, full, has, cap0, now = Date.now(), on = true) {
    const sv = this.wideSv, ok = !!(on && this.cfg.wideWatch !== false && this.cfg.upGate !== false && sv && now - sv.at <= WIDE.staleMin * 60e3 && !(this.wideBack?.[src] > now)); // 🚧 문턱이 꺼져 있으면 넓힌 신호를 거를 곳·채점이 없어 예전 목록
    const r = ok ? wideLists(full, sv, sv.lim?.[src], has, cap0) : { base: full.slice(0, cap0), extra: [], wide: [] };
    (this.wideSet ||= {})[src] = new Set(r.wide);
    (this.wideNow ||= {})[src] = { n: r.base.length + r.extra.length, k: r.wide.length, lim: sv?.lim?.[src] ?? null, on: ok, at: now };
    return r;
  },
  // 📡 넓힌 코인 시세: 업비트(서버 경로 60개씩)·바이낸스 + 빗썸(100개씩) → { px, bt } | { err }
  async wideGet(src, ms, now = Date.now()) {
    try {
      const [a, b] = await Promise.all([src === 'upbit' ? chunked(ms, WIDE.upChunk, async c => (await upGet('tickerW', c, this.cfg, { now })).j) : bnPrices(ms, { now, soft: true }), chunked(ms, WIDE.tkChunk, c => this.api.ticker(c))]);
      const px = src === 'upbit' ? Object.fromEntries((a || []).map(t => [t.market, +t.trade_price])) : a || {};
      return { px, bt: Object.fromEntries((b || []).map(t => [t.market, +t.trade_price])) };
    } catch (e) { return { err: e }; }
  },
  // 예전 목록은 받았는데 넓힌 쪽만 실패한 횟수 (예전 목록까지 못 받으면 넓힌 탓이 아니라 안 셈): 3번 연속이면 그 소스 30분 예전 목록
  wideDone(src, x, now = Date.now()) {
    if (!x) return null;
    const f = (this.wideFails ||= {});
    if (!x.err) { f[src] = 0; return x; }
    if ((f[src] = (f[src] || 0) + 1) >= WIDE.failMax) {
      f[src] = 0; (this.wideBack ||= {})[src] = now + WIDE.backMin * 60e3;
      this.log(`📡 ${src === 'upbit' ? '업비트' : '바이낸스'} 넓힌 감시 시세를 ${WIDE.failMax}번 연속 못 받아 ${WIDE.backMin}분 예전 목록으로 봅니다 (${String(x.err?.message || x.err).slice(0, 60)})`);
    }
    return null;
  },
  // 📡 넓힌 감시 호가 조사 (⚡스캘핑 5분마다, 공개 시세 0원): 최근 1시간 거래대금 상위(시간당 3천만 원↑) 중 보유·지난 스캔·스테이블·유의·공지 막힘·🛡 코인 쉼을 뺀 150개
  //  호가를 30개씩 받아 문턱과 같은 계산으로 호가 차이 % · 그 종류 지금 문턱 기준(spreadMaxOf)도 같이. 1분 시세 20분 전이면 안 함 (예전 목록)
  async wideSurvey(now = Date.now()) {
    if (this.cfg.wideWatch === false || this.cfg.upGate === false) { this.wideSv = null; return null; } // 🚧 문턱 꺼짐: 넓히지 않음
    const rt = roundTripPct(this.cfg), off = wideOff(now, rt);
    if (off) {
      this.wideSv = null;
      if (this.wideOffSaid !== off.until) { this.wideOffSaid = off.until; this.ui.say('SIM', `📡 ${wideOffWhy(off)}라 ${new Date(off.until).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}까지 선행 신호 감시를 예전 목록(보유·지난 스캔 코인)으로 되돌립니다.`); }
      return null;
    }
    const hv = this.hourValues(now);
    if (!hv) return null;
    const ub = this.st.upBlock || {}, inBase = new Set([...this.st.positions.map(p => p.market), ...(this.st.watch?.coins || []).map(c => c.m)]);
    const wr = await warnRead(this.api); if (!wr.ok) return null; // 🚨 v226.15 유의 목록을 못 읽으면 이번 훑기는 안 함 (닫힘)
    const warned = wr.set;
    const done = this.cfg.protect !== false ? protectTrades(J.trades(), this.cfg) : null;
    const pick = surveyPick(hv, m => isStable(m) || inBase.has(m) || ub[m] > now || warned.has(m) || (done ? coinHits(done, m, now).length > 0 : false));
    const sp = pick.length ? await surveySpreads(this.api, pick.map(([m]) => m)) : {};
    const lim = { upbit: spreadMaxOf(undefined, rt, 'upbit').max, binance: spreadMaxOf(undefined, rt, 'binance').max };
    this.wideSv = { at: now, list: pick.filter(([m]) => Number.isFinite(sp[m])).map(([m, v]) => ({ m, sp: sp[m], v })), lim, n: pick.length };
    return this.wideSv;
  },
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
      if (!n.at || now < n.at - 5 * 60e3) continue;
      // 오래된 공지(앱을 처음 켰을 때 등)는 지나감 · 🐞 v226.14 단 유의·종료는 24시간 안이면 남은 시간만큼 막고, 들고 있는 코인은 팖 (화면이 꺼져 늦게 봐도)
      const old = now - n.at > UPBIT.freshMin * 60e3;
      if (old && (n.kind === 'listing' || now - n.at > UPBIT.blockH * 3600e3)) continue;
      for (const sym of n.syms) {
        const m = `KRW-${sym}`;
        if (!bm.has(m)) continue;
        if (n.kind === 'listing') {
          if ((this.listSeen ||= {})[m] > now - UPBIT.listingCooldownH * 3600e3) continue;
          this.listSeen[m] = now;
          (this.upListings ||= []).push({ market: m, name: name(m), title: n.title, at: n.at });
          continue;
        }
        if (!n.krw) { this.log?.(`📢 업비트 ${KIND_WORD[n.kind]} 공지 "${n.title}": ${n.mk.join('·')} 마켓만이라 빗썸 ${name(m)}은 그대로 (안 막고 안 팖)`); continue; } // 🔧 v209 검사: 원화 마켓(또는 코인 전체) 공지만
        const held = this.st.positions.filter(p => p.market === m);
        const ub = this.st.upBlock ||= {};
        ub[m] = Math.max(ub[m] || 0, (old ? n.at : now) + UPBIT.blockH * 3600e3);
        if (old && !held.length) continue; // 늦게 본 공지 · 안 든 코인: 조용히 남은 시간만 막음
        this.ui.say('NOVA', `🚨 업비트 ${KIND_WORD[n.kind]} 공지: "${n.title}". 빗썸 ${name(m)}도 크게 흔들릴 수 있어 ${old ? '공지 뒤 ' : ''}24시간 새로 사지 않습니다.`);
        for (const pos of held) {
          const px = this.prices[m] || pos.entry;
          this.ui.say('WATCH', `🚨 ${pos.name} 업비트 ${KIND_WORD[n.kind]} 공지라 바로 팝니다.`);
          if (pos.mode === 'hand') this.askSell(pos, 'upwarning', px);
          else if (this.closing?.has(pos.id) || pos.adding) { pos.sellAgain ||= { why: 'upwarning', at: 0 }; this.save(); } // 🐞 v226.14 다른 매도·더 사기 중: 끝나면 다시 팖 (공지는 한 번만 보므로)
          else await this.close(pos, 'upwarning', px);
        }
      }
    }
    try { this.ulKick?.(j, now); } catch { /* 📢 v204 상장 공지 매매 (실패해도 공지 처리 그대로 · 🔧 검사: tick 안 막음) */ }
    this.st.upSeen = [...seen].slice(-300); this.save();
    return ns.length;
  },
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
  },
  // 앞당긴 회의를 열 일: 업비트 상장 공지(1분 간격) > 업비트 선행(지난 회의 3분·앞당긴 회의 5분 간격, 같은 코인 30분에 한 번)
  upbitEarly(now = Date.now()) {
    if (this.down || this.block(this.ph())) return null;
    const ls = this.upListings || [];
    while (ls.length && now - ls[0].at > UPBIT.freshMin * 60e3) ls.shift(); // 너무 지난 상장 공지는 버림
    if (ls.length && now - (this.st.lastEarly || 0) >= 60e3) {
      const l = ls.shift();
      return { kind: 'listing', focus: [{ market: l.market, name: l.name, listing: { title: l.title } }], who: 'NOVA', text: `📢 업비트 상장 공지: "${l.title}". 빗썸 ${l.name}이 같이 움직일 수 있어 바로 회의합니다 (이미 1% 넘게 올랐으면 쫓아 사지 않아요).` };
    }
    const nw = this.newsEarly?.(now); if (nw) return nw; // 📰 뉴스 신호 (증명됐을 때만): 상장 공지 다음, 업비트 선행 앞
    const th = this.themeEarly?.(now); if (th) return th; // 🧩 테마 동반 상승 (증명됐을 때만 · ⚙ auto): 뉴스 신호 다음
    const bg = this.bigEarly?.(now); if (bg) return bg; // 🐘 v186 큰 코인 4시간 길 (증명됐을 때만 · ⚙ auto): 테마 다음
    if (!this.up || now - this.st.lastCycle < 3 * 60e3 || now - (this.st.lastEarly || 0) < 5 * 60e3) return null;
    const seen = (this.leadSeen ||= {}), held = new Set(this.st.positions.map(p => p.market)), ws = this.wideSet?.upbit;
    const x = this.up.leads(now).find(l => l.market !== 'KRW-BTC' && !held.has(l.market) && !(now - (seen[l.market] || 0) < UPBIT.cooldownMin * 60e3) && !(this.st.upBlock?.[l.market] > now) && !(ws?.has(l.market) && l.n < WIDE.warmN)); // 📡 넓혀서 생긴 코인은 기록 20번 뒤부터
    if (!x) return null;
    seen[x.market] = now;
    const name = this.names?.[x.market] || x.market.slice(4), w = ws?.has(x.market) ? { w: 1 } : {};
    return { kind: 'upbit', ...w, focus: [{ market: x.market, name, lead: x, ...w }], who: 'DIANA', text: `📈 ${name}: 업비트가 1분 새 ${x.up1m > 0 ? '+' : ''}${x.up1m}% 먼저 올랐는데 빗썸은 ${x.bt1m > 0 ? '+' : ''}${x.bt1m}%예요. 두 거래소 가격 차이가 평소보다 ${(x.usualGapPct - x.gapPct).toFixed(2)}% 벌어져 바로 회의합니다.${w.w ? ' (📡 넓힌 감시 코인)' : ''}` };
  },
  // 🌏 바이낸스·빗썸 가격을 같이 받음 (15초마다): 지난 스캔 코인 + 보유 코인 (바이낸스 USDT 마켓에 있는 것만) + BTC(원화 환산용)
  async binancePoll(now = Date.now(), wide = true) {
    const bn = (this.bn ||= new BinanceLead());
    if (!bn.markets || now - bn.marketsAt > BINANCE.symbolsEveryMin * 60e3) { bn.markets = await bnSymbols({ now }); bn.marketsAt = now; }
    const full = [...new Set(['KRW-BTC', ...this.st.positions.map(p => p.market), ...(this.st.watch?.coins || []).map(c => c.m)])].filter(m => bn.markets.has(m.slice(4)));
    const { base: want, extra } = this.wideFor('binance', full, m => bn.markets.has(m.slice(4)), BINANCE.maxMarkets, now, wide);
    if (want.length < 2 && !extra.length) return 0;
    const bp = bnPrices(want, { now }); // 예전 목록 요청 먼저
    const xp = extra.length ? this.wideGet('binance', extra, now) : null; // 📡 넓힌 코인은 따로 (실패해도 예전 감시는 안 쉼)
    let usd;
    try { usd = await bp; } catch (e) { if (!e.quiet) bn.marketsAt = 0; throw e; } // 기호 목록이 바뀌었을 수 있음 → 다음에 다시 받음
    let bts; // 🌏 v228.265 여기서 실패하면 바이낸스가 아니라 빗썸 시세 → 이름을 바르게 적음
    try { bts = await this.api.ticker(want); } catch (e) { if (!e.quiet && !/잠시 쉼/.test(e.message)) this.log(`🌏 빗썸 시세를 못 받아 바이낸스와 비교를 이번엔 쉼: ${e.message}`); throw Object.assign(new Error(e.message), { quiet: true }); }
    const krw = Object.fromEntries((bts || []).map(t => [t.market, +t.trade_price]));
    const x = this.wideDone('binance', await xp, now);
    if (x) { Object.assign(usd, x.px); Object.assign(krw, x.bt); }
    this.imBnPush?.(now, usd); // 🎯 v198 즉시 회의: 바이낸스 달러 가격 그대로 (BTC·ETH 먼저 움직임도 봄)
    const conv = toKRW(usd, krw['KRW-BTC']);
    if (!conv) return 0;
    bn.push(now, conv, krw);
    return want.length + (x ? extra.length : 0);
  },
  // 바이낸스가 먼저 오른 코인 → 앞당긴 회의 (업비트 선행과 같은 간격 · 같은 코인은 두 신호 합쳐 30분에 한 번)
  binanceEarly(now = Date.now()) {
    if (this.down || this.block(this.ph())) return null;
    if (!this.bn || now - this.st.lastCycle < 3 * 60e3 || now - (this.st.lastEarly || 0) < 5 * 60e3) return null;
    const seen = (this.leadSeen ||= {}), held = new Set(this.st.positions.map(p => p.market)), ws = this.wideSet?.binance;
    const x = this.bn.leads(now).find(l => l.market !== 'KRW-BTC' && !held.has(l.market) && !(now - (seen[l.market] || 0) < BINANCE.cooldownMin * 60e3) && !(this.st.upBlock?.[l.market] > now) && !(ws?.has(l.market) && l.n < WIDE.warmN)); // 📡 넓혀서 생긴 코인은 기록 20번 뒤부터
    if (!x) return null;
    seen[x.market] = now;
    const name = this.names?.[x.market] || x.market.slice(4), w = ws?.has(x.market) ? { w: 1 } : {};
    return { kind: 'binance', ...w, focus: [{ market: x.market, name, lead: x, ...w }], who: 'DIANA', text: `🌏 ${name}: 바이낸스가 1분 새 ${x.up1m > 0 ? '+' : ''}${x.up1m}% 먼저 올랐는데 빗썸은 ${x.bt1m > 0 ? '+' : ''}${x.bt1m}%예요. 두 거래소 가격 차이가 평소보다 ${(x.usualGapPct - x.gapPct).toFixed(2)}% 벌어져 바로 회의합니다.${w.w ? ' (📡 넓힌 감시 코인)' : ''}` };
  },
  // 회의 자료: 바이낸스 대비 (BTC 환산이라 김프는 빠진 값)
  binanceInfo(m, now = Date.now()) {
    const x = this.bn?.info(m, now) || null, fo = (this.focus || []).find(f => f.market === m && this.meetKind === 'binance');
    if (!x || x.n < 3 || !this.bn.sane(x)) return null;
    return { note: '바이낸스 비교 (BTC 환산이라 환율·김프는 빠짐. bithumbVsBinancePct 가 평소보다 낮으면 빗썸이 덜 오른 것)', binance1mPct: x.up1m, bithumb1mPct: x.bt1m, bithumbVsBinancePct: x.gapPct, usualPct: x.usualGapPct, ...(fo?.lead ? { leadSignal: true } : {}) };
  },
  upbitInfo(m, now = Date.now()) {
    const sym = m.slice(4), x = this.up?.info(m, now) || null;
    const notices = (this.upNotices || []).filter(n => n.syms.includes(sym) && n.at && now - n.at < 24 * 3600e3).map(n => ({ kind: KIND_WORD[n.kind], title: n.title, minAgo: Math.round((now - n.at) / 60e3) }));
    const fo = (this.focus || []).find(f => f.market === m);
    if (!x && !notices.length && !fo?.lead && !fo?.listing) return null;
    return { note: '업비트 비교 (bithumbVsUpbitPct = 빗썸÷업비트−1, 평소보다 낮으면 빗썸이 덜 오른 것)', ...(x ? { upbit1mPct: x.up1m, bithumb1mPct: x.bt1m, bithumbVsUpbitPct: x.gapPct, usualPct: x.usualGapPct } : {}), ...(fo?.lead ? { leadSignal: true } : {}), ...(fo?.listing ? { listingNotice: fo.listing.title } : {}), ...(notices.length ? { notices } : {}) };
  },
  async pollAll(now = Date.now()) {
    await this.krwMarkets(now);
    const ts = [];
    const L = this.allM.usdt ? [...this.allM.list, 'KRW-USDT'] : this.allM.list; // 🌏 v226.15 KRW-USDT 도 같이 받음 (예전엔 빠져서 김프가 한 번도 계산 안 됨)
    for (let i = 0; i < L.length; i += 100) ts.push(...await this.api.ticker(L.slice(i, i + 100)));
    const acc = {}, px = {}; let usdt = null;
    for (const t of ts) { if (t.market === 'KRW-USDT') { usdt = +t.trade_price || null; continue; } acc[t.market] = +t.acc_trade_price || 0; px[t.market] = +t.trade_price; } // 테더는 px 에 안 넣음 (매매·급등 감시 목록 그대로)
    const h = (this.polls ||= []);
    h.push({ at: now, acc, px, ...(usdt > 0 ? { usdt } : {}) });
    while (h.length && now - h[0].at > HOT.keepMin * 60e3) h.shift();
    if (this.cfg.btcGuard !== false) this.btcWatch(now);
    return ts.length;
  },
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
  },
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
  },
  // 박스 돌파 후보 (요청 0 · breakouts 의 앞부분 그대로): 지난 스캔 코인 중 박스 위 + 거래대금 상위 20개 중 10분 새 +1% (30분 안 확인한 코인 뺌) → 많이 오른 순
  //  🎯 놓친 급등 진단도 바쁜 동안 같은 후보를 기록에만 씀 (surgeBusy)
  boPre(now = Date.now()) {
    const w = this.st.watch, h = this.polls || [];
    if (!h.length) return [];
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
    return cand.sort((a, b) => b.r - a.r);
  },
  // 박스 돌파 감시: 지난 스캔 코인 중 가격이 1시간 박스 위로 올라간 코인 + 최근 1시간 돈이 몰리며 10분 새 1% 넘게 오른 코인을
  // 새 5분봉으로 확인 (1분에 최대 HOT.checks개). 같은 코인은 30분에 한 번. 지난 회의 3분 뒤부터, 앞당긴 회의끼리 5분 간격
  async breakouts(now = Date.now()) {
    const h = this.polls || [];
    if (!h.length || this.down || this.block(this.ph())) return null;
    if (now - this.st.lastCycle < 3 * 60e3 || now - (this.st.lastEarly || 0) < 5 * 60e3) return null;
    const px = h.at(-1).px, seen = (this.boSeen ||= {}), cand = this.boPre(now);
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
  },
};
