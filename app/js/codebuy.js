// 📢📦 v204 코드 매수 공통 길 (AI 0원): 📢 업비트 상장 공지 매매 · 📦 박스권 그리드가 같이 씀
//  ⚡ 빠른 돌파(engine-fast.js fastBuy)와 같은 안전 길: block(브레이커·하루 손실·보유 수·하루 횟수·🛡·🕒·📅) · 🧭 매수 유형 성적 쉼 · 현금 · 하루 손실 남은 돈 · 손실 한도
//  · 크기 = 평소 계획(sizePlan) × sizeK (0.5) · 빗썸 최소 5,000원 · 같은 코인을 다른 길과 같이 사지 않게 (보유·결재·⚡ 사는 중·매수 잠금)
//  · 보유는 own(정한 계획으로만 팖: 매도 회의·약한 신호 회의 없음) · 손절은 늘 risk.checkExit 가 먼저
import { sizePlan } from './risk.js';
import { uid } from './engine-rules.js';
import { capOf, rdBlocked, suOn } from './setups.js';
import * as J from './journal.js';

// 크기: 평소 계획 × k (빗썸 최소 5,000원 아래면 안 삼)
export function codeSize(sz, k = 0.5) {
  if (sz.reject && !/최소 크기/.test(sz.reject)) return sz;
  const krw = Math.floor(sz.krw * k), out = { ...sz, krw, sizeK: k, maxLossKRW: Math.round(sz.maxLossKRW * k) };
  delete out.reject; delete out.raisedFrom;
  if (krw < 5000) out.reject = `주문 금액 ${krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`;
  return out;
}

export const methods = {
  // 🔧 v204 검사: 회의 결재·선발대·✂ 나머지가 코드 매수 주문이 끝나길 기다림 (그 매수가 보유 수·하루 횟수에 들어간 뒤 block 이 봄)
  async codeDone(ms = 60e3) { for (const t0 = Date.now(); this.codeIn && Date.now() - t0 < ms;) await new Promise(r => setTimeout(r, 50)); return !this.codeIn; },
  // 코드 매수를 못 하는 이유 ('' 이면 됨)
  codeNo(m, now = Date.now()) {
    if (this.cfg.mode === 'hand') return '직접 주문 모드는 안 씀';
    try { if (this.ph().phase !== 'trade') return '매매 시간 아님'; } catch { return '시간 확인 실패'; }
    if (this.st.kill) return '새 매수 멈춤';
    if (this.fastIn) return '다른 빠른 매수 중';
    if (this.codeIn) return '다른 코드 매수 중';
    if (this.buyN > 0) return '회의·선발대 매수 주문이 도는 중';
    if (this.st.positions.some(p => p.market === m)) return '이미 보유';
    if (this.cfg.chartScalp !== 'off' && rdBlocked(m, now)) return '🧨 진짜 하락 30분'; // 🔧 v204 검사: ⚡ 빠른 돌파와 같게
    if (this.st.pending?.market === m) return '이 코인 결재·매수 대기 중';
    if (this.apM?.m === m && now - this.apM.at < 180e3) return '회의가 방금 이 코인을 사기 시작함';
    const au = this.autoOn ? this.st.auto : null;
    if (au?.maxBuys && au.bought >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (au?.coins?.length && !au.coins.includes(m.replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    try { return this.block(this.ph(), m) || ''; } catch (e) { return `확인 실패: ${e.message}`; }
  },
  // o: { m, name, px(매도호가), stopPct, targetPct, sizeK, via, thesis, who, text, extra(보유에 붙일 것), ghost }
  async codeBuy(o, now = Date.now()) {
    const name = o.name || this.names?.[o.m] || o.m.slice(4);
    const no = this.codeNo(o.m, now);
    if (no) { this.log?.(`${o.tag || '🤖'} ${name}: 코드 매수 안 함 (${no})`); return { no }; }
    if (suOn(this.cfg) && typeof this.fastRd === 'function') { const u = await this.fastRd(o.m, now); if (u > now) { this.log?.(`${o.tag || '🤖'} ${name}: 코드 매수 안 함 (🧨 진짜 하락 30분 · 방금 5분봉 확인)`); return { no: '🧨 진짜 하락 30분' }; } } // 🔧 v204 검사
    if (this.codeIn || this.fastIn || this.buyN > 0) return { no: '그새 다른 길이 사기 시작함' };
    const off = J.entryOff(this.cfg, o.via, now, () => ({ market: o.m, price: o.px, stopPct: o.stopPct, targetPct: o.targetPct, mode: this.cfg.mode }));
    if (off) { this.log?.(`${o.tag || '🤖'} ${name}: ${J.ENTRY_LABEL[o.via] || o.via} 성적이 나빠 쉬는 중 (${off.why})`); return { no: `성적 쉼 (${off.why})` }; }
    this.codeIn = o.m;
    const lock = fn => (typeof this.buyLock === 'function' ? this.buyLock(fn) : fn()); // ⚡ 매수 잠금: 도는 동안 빠른 돌파는 안 삼
    try { return await lock(async () => {
      const cash = await this.broker.cashKRW(this.st);
      const base = this.st.day.startEquity || this.equity();
      const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + this.unrealized();
      const px = o.px;
      const sz = codeSize(sizePlan({ price: px, plan: { stop_price: px * (1 - o.stopPct / 100), target_price: px * (1 + o.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash, guardMult: 1, dayLossLeftKRW: lossLeft, scalp: false }), o.sizeK ?? 0.5);
      if (sz.reject) { this.log?.(`${o.tag || '🤖'} ${name}: 코드 매수 안 함 (${sz.reject})`); return { no: sz.reject }; }
      if (sz.stopPct > capOf(this.cfg) + 1e-9) { this.log?.(`${o.tag || '🤖'} ${name}: 코드 매수 안 함 (🛑 손절 −${sz.stopPct}% > 손실 한도 ${capOf(this.cfg)}%)`); return { no: '손실 한도' }; }
      if (o.maxKRW > 0 && sz.krw > o.maxKRW) sz.krw = Math.floor(o.maxKRW);
      if (sz.krw < 5000) return { no: '최소 주문' };
      if (this.st.positions.some(p => p.market === o.m) || this.st.pending?.market === o.m || this.buyN > 1 || this.fastIn) return { no: '그새 다른 길이 삼' };
      this.st.day.trades += 1;
      if (this.autoOn) this.st.auto.bought += 1;
      this.save();
      this.breaker?.recordToolUse?.('FIRM', 'order', { market: o.m, side: 'bid' });
      if (o.text) this.ui?.say?.(o.who || 'BLITZ', `${o.text} (${sz.krw.toLocaleString()}원 · 손절 −${sz.stopPct}%)`);
      const f = await this.broker.buy(this.st, o.m, sz.krw, px, { stopPct: sz.stopPct, targetPct: sz.targetPct, scalp: true, name });
      if (f.uuid) J.recordSlip(o.m, 'buy', o.last > 0 ? o.last : px, f.avg);
      const stop = f.avg * (1 - sz.stopPct / 100), target = f.avg * (1 + sz.targetPct / 100), id = uid();
      const ex = typeof o.extra === 'function' ? o.extra(f, stop) : o.extra || {};
      const pos = { id, auto: true, scalp: false, own: 1, market: o.m, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, via: o.via, thesis: o.thesis || '', regime: null, sit: [], lessonIds: [], ...ex };
      this.st.positions.push(pos);
      this.prices[o.m] = f.avg; this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 가뭄 끝 */ }
      this.ui?.fx?.('buy');
      this.ui?.popup?.({ kind: 'buy', tag: o.via, name, krw: f.cost, stopPct: +((1 - stop / f.avg) * 100).toFixed(2), targetPct: +((target / f.avg - 1) * 100).toFixed(2) });
      return { pos };
    }); } catch (err) { this.ui?.say?.('GUARD', `${o.tag || '🤖'} 코드 매수 실패: ${this.fail ? this.fail(err).message : err.message}`); return { no: err.message }; }
    finally { this.codeIn = null; }
  },
};
