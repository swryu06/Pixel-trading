// 📐 v202 코드 전용 매수 차선: 📐 차트 자리 성적을 믿을 수 있고(신뢰 관문) 비용 뺀 기대가 크게 좋으면 AI 회의 없이 작게 바로 삼 (⚙ codeLane)
//  조건 (모두 · 하나라도 아니면 안 삼)
//   · 📐 자리 성적 믿음(trusted) · 비용 뺀 기대 ≥ max(💪 매수 강도 기대 문턱(완화 없이) × 2, +0.1%) · 🧨 진짜 하락·🛑 손절 너무 멂 없음
//   · 🎚 확신도 코드 칸(📐 기대·승률·세기 · 차트 방향)만으로 3칸↑ · 문턱(💪 매수 강도 · 완화 없이) 이상
//   · 큰 악재 뉴스 없음 (기찬 정리 · 📰 뉴스 신호 악재 16시간) · 호가 차이 ≤ 박스 돌파 문턱 · 📏 호가÷손절 막기
//   · 막힘 전부 그대로: 새 매수 멈춤·서킷 브레이커·쉬는 시간·하루 한도(횟수·손실·동시 보유)·🛡 보호 장치·업비트 공지·🔁 판 지 60분·회의·결재·다른 매수 중
//   · 1시간 6번 · 같은 코인 60분 · 🧭 이 매수 유형 성적 나쁘면 자동 쉼 (codeLane)
//  크기: 평소 계획 × 0.5 (이 길로 산 거래 20번↑ 이고 합계가 0 이상이 되면 ×1) · 손절·목표 = 그 자리의 1년 시험 계획 (🪤 종가 확인 손절·🛟 본전 앞당김 그대로)
import { liveSetup, suOn, suState, suReady, SU_KO, capOf, stopCapOf, rdBlocked, hardVeto } from './setups.js';
import { confOf, cgReady } from './confgate.js';
import { bsKnobs } from './buystr.js';
import { sizePlan, roundTripPct } from './risk.js';
import { bookImbalance, normCandles } from './ta.js';
import { spreadMaxOf } from './upgate.js';
import { sprGate, SPR, beTuneFor, bePlusPos } from './entry.js';
import { isScalp } from './sim.js';
import { isStable } from './market.js';
import { uid, styleFields } from './engine-rules.js';
import * as J from './journal.js';
import * as S from './store.js';

export const CL = Object.freeze({ evK: 2, evMin: 0.1, perHour: 6, coinMin: 60, size0: 0.5, warmN: 20, scanMs: 90e3, scanN: 6, freshMs: 120e3, pxDrift: 0.3, badH: 16, key: 'clLog', keep: 300 });
export const CL_MODES = ['on', 'off'];
export const clOn = cfg => !!cfg && cfg.codeLane !== 'off' && suOn(cfg);
const fin = Number.isFinite;
const r3 = x => Math.round(x * 1000) / 1000;
const pc = x => `${x > 0 ? '+' : ''}${x}%`;

// 💪 기대 문턱 · 확신도 문턱 (🌵 가뭄 완화는 안 씀 · 이 길은 늘 엄하게)
export function clKnobs(cfg = {}) {
  let k = null; try { k = bsKnobs(cfg, { relax: false }); } catch { k = null; }
  const floor = fin(k?.ev) ? k.ev : 0.15, conf = fin(k?.conf) ? k.conf : 60;
  return { floor, need: r3(Math.max(CL.evK * floor, CL.evMin)), conf };
}
// 자리 하나 판정 (돈 안 씀 · 순수 함수) → { ok, why, cf }
export function clCheck(s, { need, conf, cap, mtf = null, spread = null, spMax = null, bad = '' } = {}) {
  if (!s?.id) return { ok: false, why: '📐 자리 없음' };
  if (s.trusted !== true) return { ok: false, why: '📐 성적 아직 못 믿음' };
  if (!fin(s.ev) || s.ev < need - 1e-9) return { ok: false, why: `기대 ${fin(s.ev) ? pc(s.ev) : '없음'} < ${pc(need)}` };
  if (s.rd) return { ok: false, why: '🧨 진짜 하락' };
  if (s.far?.length) return { ok: false, why: '🛑 손절이 너무 멂' };
  if (!(s.stopPct > 0) || !(s.targetPct > 0)) return { ok: false, why: '계획 없음' };
  if (fin(cap) && s.stopPct > cap + 1e-9) return { ok: false, why: `🛑 손절 −${s.stopPct}% > 한도 ${cap}%` };
  const cf = confOf({ su: s, mtf });
  if (!cgReady(cf)) return { ok: false, why: '🎚 확신도 칸 모자람', cf };
  if (cf.v < conf) return { ok: false, why: `🎚 확신도 ${cf.v} < ${conf}`, cf };
  if (bad) return { ok: false, why: `🚫 ${bad}`, cf };
  if (spread != null || spMax != null) { if (!fin(spread)) return { ok: false, why: '호가 모름', cf }; if (fin(spMax) && spread > spMax) return { ok: false, why: `호가 차이 ${spread.toFixed(2)}% > ${spMax}%`, cf }; }
  return { ok: true, why: '', cf };
}
// 크기 배수: 이 길로 산 거래(지금 모드) 20번↑ · 합계 % ≥ 0 이면 1 · 아니면 0.5
export function clSizeK(trades = [], mode = 'dry') {
  const xs = (trades || []).filter(t => t?.via === 'codeLane' && !t.gone && (t.mode || 'dry') === (mode === 'live' ? 'live' : 'dry') && fin(t.pct));
  return xs.length >= CL.warmN && xs.reduce((s, t) => s + t.pct, 0) >= 0 ? 1 : CL.size0;
}
// 1시간 6번 · 같은 코인 60분
export function clRate(log = [], m = '', now = Date.now()) {
  const buys = log.filter(e => e.buy);
  if (buys.filter(e => now - e.at < 3600e3).length >= CL.perHour) return `1시간 ${CL.perHour}번 다 씀`;
  if (m && buys.some(e => e.m === m && now - e.at < CL.coinMin * 60e3)) return `같은 코인 ${CL.coinMin}분 안`;
  return '';
}
export const clLog = () => { try { const l = S.load(CL.key, []); return Array.isArray(l) ? l : []; } catch { return []; } };
// 큰 악재: 기찬 정리(뉴스 캐시) · 📰 뉴스 신호 기록의 악재 (16시간 안)
export function clBad(m, name = '', news = null, nlog = [], now = Date.now()) {
  let hv = ''; try { hv = hardVeto(m, news, name); } catch { hv = ''; }
  if (hv) return hv;
  const b = (nlog || []).find(e => e?.m === m && (e.k === 'bad' || e.kind === 'bad' || e.s === '악재') && now - (e.at || 0) <= CL.badH * 3600e3);
  return b ? `악재 기사: ${String(b.t || '').slice(0, 30)}` : '';
}
export function clText(cfg = {}, log = clLog(), now = Date.now()) {
  if (!clOn(cfg)) return `📐 코드 매수: 꺼짐${cfg?.codeLane === 'off' ? ' (설정)' : ' (차트 단타 아님)'}`;
  const day = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), t = log.filter(e => day(e.at) === day(now));
  const k = clKnobs(cfg), why = {};
  for (const e of t) if (!e.buy && e.why) why[e.why.replace(/[\d.+−-]+%?/g, '').trim()] = (why[e.why.replace(/[\d.+−-]+%?/g, '').trim()] || 0) + 1;
  const top = Object.entries(why).sort((a, b) => b[1] - a[1])[0];
  return `📐 코드 매수 (오늘): 본 자리 ${t.length} → 매수 ${t.filter(e => e.buy).length} · 기대 문턱 ${pc(k.need)} · 확신도 ${k.conf}↑ · 1시간 ${CL.perHour}번${top ? ` · 주로 안 삼: ${top[0]}` : ''}`;
}

export const methods = {
  // 🎯 즉시 회의 훑기가 받은 5분봉을 그대로 받음 (요청 0)
  clFeed(series, now = Date.now()) {
    try {
      if (!clOn(this.cfg) || !Array.isArray(series)) return 0;
      const rt = roundTripPct(this.cfg), st = suState(), cap = stopCapOf(this.cfg), buyCap = capOf(this.cfg, false);
      const q = (this.clQ ||= []);
      for (const { market: m, bars } of series) {
        if (!m || isStable(m)) continue;
        let s = null; try { s = liveSetup(bars, { rt, st, market: m, cap, buyCap }); } catch { s = null; }
        if (!s?.id || s.trusted !== true || !fin(s.ev)) continue;
        const i = q.findIndex(x => x.m === m); if (i >= 0) q.splice(i, 1);
        q.push({ m, s, at: now, px: s.price });
      }
      this.clQ = q.filter(x => now - x.at <= CL.freshMs).sort((a, b) => b.s.ev - a.s.ev).slice(0, 12);
      return this.clQ.length;
    } catch { return 0; }
  },
  // 즉시 회의가 꺼져 있으면 직접 훑음 (1분 반마다 6개 · 지난 스캔 코인)
  async clScan(now = Date.now()) {
    if (this.clScanning || now - (this.clScanAt || 0) < CL.scanMs) return 0;
    this.clScanning = true; this.clScanAt = now;
    try {
      const held = new Set(this.st.positions.map(p => p.market));
      const list = (this.st.watch?.coins || []).map(c => c.m).filter(m => m && m !== 'KRW-BTC' && !held.has(m));
      if (!list.length) return 0;
      const i0 = (this.clScanI || 0) % list.length, ms = [...list.slice(i0), ...list.slice(0, i0)].slice(0, CL.scanN); this.clScanI = i0 + ms.length;
      const series = [];
      for (const m of ms) { try { const bars = normCandles(await this.api.candles(m, 5, 200)); if (bars.length) series.push({ market: m, bars }); } catch { /* 그 코인만 */ } }
      return this.clFeed(series, now);
    } finally { this.clScanning = false; }
  },
  // 못 사는 이유 ('' 이면 됨) · 다른 매수 길과 같은 코인·같은 순간에 안 겹치게
  clNo(m, now = Date.now(), ph = this.ph()) {
    if (!clOn(this.cfg) || !isScalp(this.cfg) || this.cfg.mode === 'hand') return '쓰지 않음';
    if (!(this.autoOn || this.scalpAuto)) return '자동 매수가 아님';
    if (this.st.kill) return '새 매수 멈춤';
    if (['constrained', 'stopped'].includes(this.brakeLevel)) return '서킷 브레이커';
    if (this.busy) return '회의 중';
    if (this.fastIn || this.clIn) return '다른 빠른 매수 중';
    if (this.buyN > 0) return '다른 매수 주문이 도는 중';
    if (this.st.pending) return '결재·매수 대기 중';
    const au = this.autoOn ? this.st.auto : null;
    if (au?.maxBuys && au.bought >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (au?.coins?.length && !au.coins.includes(m.replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    if (this.st.positions.some(p => p.market === m)) return '이미 보유';
    if (this.apM?.m === m && now - this.apM.at < 180e3) return '회의가 방금 이 코인을 사기 시작함';
    if (rdBlocked(m, now)) return '🧨 진짜 하락 30분';
    if (this.fastRe?.(m)) return '🔁 판 지 60분 안';
    const r = clRate(clLog(), m, now); if (r) return r;
    return this.block(ph, m) || '';
  },
  clNote(e) { try { const l = clLog(); l.push(e); S.save(CL.key, l.slice(-CL.keep)); } catch { /* 기록만 */ } },
  // 틱마다 (⚡스캘핑): 훑기 → 신선한 자리 하나씩 점검 → 되면 삼
  async clTick(ph = this.ph(), now = Date.now()) {
    if (!clOn(this.cfg) || !isScalp(this.cfg) || this.cfg.mode === 'hand' || this.clRun) return null;
    let ready = false; try { ready = suReady(); } catch { ready = false; }
    if (!ready) return null;
    if (this.cfg.instantMeet === 'off') await this.clScan(now).catch(() => 0);
    const q = (this.clQ || []).filter(x => now - x.at <= CL.freshMs);
    if (!q.length) return null;
    const c = q.shift(); this.clQ = q; // 한 번에 하나만 (다음 틱에 다음 것)
    this.clRun = true;
    try { return await this.clTry(c, ph, now); } finally { this.clRun = false; }
  },
  async clTry(c, ph = this.ph(), now = Date.now()) {
    const m = c.m, s = c.s, name = this.names?.[m] || m.slice(4), k = clKnobs(this.cfg);
    const note = (why, extra = {}) => { this.clNote({ at: now, m, id: s.id, ev: s.ev, why, ...extra }); try { this.fnLaneHit?.('code', 'sig', why); } catch { /* 기록만 */ } return null; };
    const pre = clCheck(s, { need: k.need, conf: k.conf, cap: capOf(this.cfg) });
    if (!pre.ok) return note(pre.why);
    const no = this.clNo(m, now, ph); if (no) return note(no);
    // 지금 가격이 자리를 본 가격 ±0.3% 안 (늦었으면 안 삼)
    const px0 = this.fastPx?.(m, now) || this.prices?.[m] || null;
    if (fin(px0) && fin(c.px) && c.px > 0 && Math.abs(px0 / c.px - 1) * 100 > CL.pxDrift) return note('본 가격에서 벌써 움직임');
    let bad = clBad(m, name, S.load('newsCache', null), S.load('newsLog', null) || [], now);
    if (!bad) { const ws = await this.api.warnings?.().catch(() => null); if ((ws || []).some(w => w?.market === m)) bad = '빗썸 유의 종목'; }
    const rt = roundTripPct(this.cfg);
    const ob = await this.api.orderbook([m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0];
    const sp = bookImbalance(ob?.[0])?.spreadPct;
    const chk = clCheck(s, { need: k.need, conf: k.conf, cap: capOf(this.cfg), spread: fin(sp) ? sp : null, spMax: spreadMaxOf(undefined, rt, 'breakout').max, bad });
    if (!chk.ok) return note(chk.why);
    const g = sprGate(this.cfg, now), rr = sp / s.stopPct;
    if (g.on && rr > SPR.min && rr > g.cut) return note('📏 호가÷손절');
    const off = J.entryOff(this.cfg, 'codeLane', now, () => ({ market: m, price: +u?.ask_price || c.px, stopPct: s.stopPct, targetPct: s.targetPct, mode: this.cfg.mode }));
    if (off) { if (now - (this.clOffSaid || 0) > 3600e3) { this.clOffSaid = now; this.ui.say('SIM', `📐 코드 매수: ${name} 조건은 맞지만 이 매수 유형이 ${off.why}라 쉬는 중이에요.`); } return note('🧭 유형 쉼'); }
    try { this.fnLaneHit?.('code', 'pass'); } catch { /* 기록만 */ }
    return this.clBuy({ m, s, name, px: +u?.ask_price > 0 ? +u.ask_price : c.px, sp, cf: chk.cf, k }, now);
  },
  // ⚡ 매수 잠금(buyLock)으로 감쌈: 도는 동안 회의·빠른 돌파·선발대가 새로 안 삼 (보유 수·하루 횟수를 같이 넘지 않게)
  async clBuy(o, now = Date.now()) {
    if (this.clNo(o.m, now)) return null; // 호가 받는 사이 다른 길이 샀거나 막힘
    return this.buyLock(() => this.clBuyNow(o, now));
  },
  async clBuyNow({ m, s, name, px, sp, cf, k }, now = Date.now()) {
    if (this.block(this.ph(), m) || this.st.kill) return null;
    this.clIn = m;
    try {
      const cash = await this.broker.cashKRW(this.st);
      const base = this.st.day.startEquity || this.equity();
      const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
      const sz0 = sizePlan({ price: px, plan: { stop_price: px * (1 - s.stopPct / 100), target_price: px * (1 + s.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: 1, dayLossLeftKRW: lossLeft, scalp: true });
      if (sz0.reject) { this.clNote({ at: now, m, id: s.id, ev: s.ev, why: '💰 크기·현금' }); return null; }
      const sk = clSizeK(J.trades(), this.cfg.mode), krw = Math.floor(sz0.krw * sk);
      if (krw < 5000) { this.clNote({ at: now, m, id: s.id, ev: s.ev, why: '💰 최소 주문 미만' }); return null; }
      if (sz0.stopPct > capOf(this.cfg) + 1e-9) { this.clNote({ at: now, m, id: s.id, ev: s.ev, why: '🛑 손절 한도' }); return null; }
      if (this.st.positions.some(p => p.market === m) || this.st.pending || this.buyN > 1 || this.fastIn || this.busy) return null;
      this.st.day.trades += 1; this.st.day.code = (this.st.day.code || 0) + 1;
      if (this.autoOn) this.st.auto.bought += 1;
      this.save();
      this.clNote({ at: now, m, id: s.id, ev: s.ev, why: '', buy: 1, krw, sk });
      this.breaker.recordToolUse('FIRM', 'order', { market: m, side: 'bid' });
      this.ui.say('SIM', `📐 코드 매수: ${name} ${SU_KO[s.id] || s.id} · 기대 ${pc(s.ev)} (문턱 ${pc(k.need)}) · 확신도 ${cf?.v} · AI 회의 없이 ${krw.toLocaleString()}원${sk < 1 ? ` (×${sk} · 이 길 ${CL.warmN}번 전)` : ''} · 손절 −${sz0.stopPct}% · 목표 +${sz0.targetPct}%`);
      const f = await this.broker.buy(this.st, m, krw, px, { stopPct: sz0.stopPct, targetPct: sz0.targetPct, scalp: true, name });
      if (f.uuid) J.recordSlip(m, 'buy', px, f.avg);
      const stop = f.avg * (1 - sz0.stopPct / 100), target = f.avg * (1 + sz0.targetPct / 100), id = uid();
      const style = this.exitPickFor?.({ name }, null) || null;
      const pos = { id, beR: beTuneFor(this.cfg).r, ...bePlusPos(this.cfg, J.trades()), auto: true, scalp: true, market: m, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, via: 'codeLane', su: s.id, ...(fin(cf?.v) ? { cfv: cf.v } : {}), thesis: `📐 코드 매수: ${SU_KO[s.id] || s.id} 기대 ${pc(s.ev)} · 확신도 ${cf?.v ?? '-'} · 호가 ${fin(sp) ? sp.toFixed(2) : '?'}%`, regime: null, sit: [], lessonIds: [], ...styleFields(style), ...(style ? { xp: 1 } : {}) };
      Object.assign(pos, this.suExitFields?.(pos, f.avg, stop) || {}); // 🪤 종가 확인 손절 · 🛟 본전 앞당김 (자리 매수와 같음)
      this.st.positions.push(pos);
      this.prices[m] = f.avg; this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 가뭄 끝 */ }
      this.ui.fx?.('buy');
      this.ui.popup?.({ kind: 'buy', tag: 'code', name, krw: f.cost, stopPct: sz0.stopPct, targetPct: sz0.targetPct });
      return { id, krw: f.cost };
    } catch (err) { this.ui.say('GUARD', `📐 코드 매수 실패: ${this.fail(err).message}`); return null; }
    finally { this.clIn = null; }
  },
};
