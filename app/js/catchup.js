// 📵 v200 앱 꺼짐 보호: 아이폰은 뒤로 가면 앱을 멈춤 → 다시 켜지면(화면 보임 · pageshow · focus · 5초 점검이 1분 넘게 밀림) 다른 일보다 먼저
//  ① 보유 코인 조회 가격(REST) 받기 · 실시간은 같이 다시 연결 ② 꺼진 동안 봉으로 되짚기 (engine.catchUp)
//   · 🪤 📐 종가 확인 손절: 5분봉(조회)으로 꺼진 동안 손절선 아래로 '마감'한 봉이 있었나 · 비상 손절선은 닿았으면 바로 · 꼬리만이면 들고 감
//   · 보통 손절선: 최저가가 닿았으면 바로 · 🐘 목표가 → 계획대로
//   · 추적·본전: 꺼진 동안 최고가로 최고점을 먼저 올리고(보수적) 손절선을 다시 계산 → 그 뒤 봉 최저가나 지금 값이 선 아래면 바로 팖
//  ③ 5초 점검과 같은 규칙(시간 손절 · 60분 정리 · 목표가 · 반납 정리)을 지금 값으로 바로 · 대화에 '📵 앱 꺼짐 n분 → 다시 점검: …' 한 줄
import * as S from './store.js';
import { checkExit, beLine, BE_ARM, beTrig, roundTripPct } from './risk.js';
import { scalpTrail } from './sim.js';

export const GAP = Object.freeze({ minMs: 60e3, barMs: 300e3 });
const tOf = k => Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00');

// 🪤 꺼진 동안 닫힌 5분봉 중 종가가 손절선 이하인 봉이 있었나 (true/false) · 봉이 없으면 null (예전 1분봉 방식으로)
export function gapCloseBelow(pos, bars5, fromMs, now = Date.now()) {
  if (!Array.isArray(bars5) || !bars5.length) return null;
  const ks = bars5.filter(k => { const t = tOf(k); return Number.isFinite(t) && t >= fromMs - GAP.barMs && t + GAP.barMs <= now; });
  if (!ks.length) return null;
  return ks.some(k => +k.trade_price <= pos.stop);
}

// 추적·본전: 꺼진 동안 최고가로 최고점·손절선을 먼저 올림 (pos 를 고침) · 돌려줌 { kind: 'trail'|'be'|'', why: 'trailstop'|'stop'|'', hi, stop }
//  seen: 꺼진 동안 봉 (시간순 아님도 됨) · px: 지금 값
export function gapTrail(pos, seen, px, cfg) {
  if (!pos || !Array.isArray(seen) || !seen.length) return { kind: '', why: '' };
  const bars = [...seen].filter(k => +k.high_price > 0).sort((a, b) => tOf(a) - tOf(b));
  if (!bars.length) return { kind: '', why: '' };
  let hiI = 0; bars.forEach((k, i) => { if (+k.high_price > +bars[hiI].high_price) hiI = i; });
  const hi = +bars[hiI].high_price, after = bars.slice(hiI + 1).map(k => +k.low_price).filter(v => v > 0), lowAfter = after.length ? Math.min(...after) : Infinity;
  if (!(pos.maxPx >= hi)) pos.maxPx = hi;
  let kind = '';
  if (pos.big4) { // 🐘 +be% 를 넘었었으면 계획 본전(+bt%)으로
    const b = pos.big4, bev = pos.entry * (1 + (Number.isFinite(+b.bt) ? +b.bt : roundTripPct(cfg)) / 100), trig = pos.entry * (1 + (Number.isFinite(+b.be) ? +b.be : 0.6) / 100);
    if (hi >= trig && pos.stop < bev) { pos.stop = bev; pos.beDone = true; kind = 'be'; }
  } else if ((pos.partialDone && !pos.scalp) || (pos.scalp && pos.checked)) {
    pos.peak = Math.max(pos.peak || 0, hi);
    const tp = pos.trailPct || (pos.scalp ? scalpTrail((pos.entry - pos.initStop) / pos.entry * 100) : 1.5);
    const ts = pos.peak * (1 - tp / 100);
    if (ts > pos.stop) { pos.stop = ts; kind = 'trail'; }
  } else if (!pos.partialDone && pos.entry > 0 && pos.initStop > 0) {
    const { be, plus } = beLine(pos, cfg);
    const trig = pos.scalp ? Math.max(beTrig(pos, cfg), plus ? be * BE_ARM : 0) : pos.entry + (pos.entry - pos.initStop);
    if (hi >= trig && pos.stop < be) { pos.stop = be; if (pos.scalp) pos.beDone = true; kind = 'be'; }
  }
  if (!kind) return { kind: '', why: '', hi };
  if (Number.isFinite(pos.stopHi) && pos.stopHi < pos.stop) pos.stopHi = pos.stop; // 🛑 올리기만
  const hit = px <= pos.stop || lowAfter <= pos.stop;
  return { kind, why: hit ? (kind === 'trail' || pos.checked || pos.partialDone ? 'trailstop' : 'stop') : '', hi, stop: pos.stop };
}

export const gapLine = (min, rows) => `📵 앱 꺼짐 ${min}분 → 다시 점검: ${rows.length ? rows.join(' · ') : '보유 없음'}`;

export const methods = {
  // 화면 다시 봄 · pageshow · focus (main.js): 실시간 다시 연결 + 바로 점검 (틱이 꺼진 동안을 먼저 봄)
  resume(src = '') {
    if (!this.timer) return null;
    this.rtWake?.();
    this.resumeSrc = src;
    return this.tick().catch(e => this.log?.(`오류: ${e.message}`));
  },
  // 틱 맨 앞: 꺼진 동안이 1분 넘으면 다른 일보다 먼저 보유 점검 · 성공해야 lastTick 을 넘김 (실패하면 다음 틱이 다시)
  async gapFirst(now = Date.now()) {
    if (!this.st.positions.length) return false;
    const prev = S.load('lastTick', 0), gap = prev ? now - prev : 0;
    if (!(gap > GAP.minMs)) return false;
    this.gapBusy = true;
    try {
      this.rtWake?.(); // 실시간은 같이 다시 연결 (기다리지 않음)
      const want = [...new Set(this.st.positions.map(p => p.market))];
      let ts;
      try { ts = await this.api.ticker(want); } catch (e) { this.apiBad?.(e.message); return false; }
      const t0 = Date.now();
      for (const t of ts || []) this.pxRest?.(t.market, +t.trade_price, t0);
      this.gapRows = [];
      await this.catchUp(prev, gap, ts || []);
      // 5초 점검과 같은 규칙을 지금 값으로 바로 (시간 손절 · 60분 정리 · 목표가 · 반납 정리)
      const ph = this.ph();
      for (const pos of [...this.st.positions]) {
        const px = this.prices[pos.market] || +(ts || []).find(t => t.market === pos.market)?.trade_price;
        if (!(px > 0) || this.closing?.has(pos.id)) continue;
        if (!(pos.maxPx >= px)) pos.maxPx = px;
        const was = { p: pos.partialDone, c: pos.checked, b: pos.beDone };
        const why = checkExit(pos, px, ph, this.cfg);
        if (why && why !== 'trail') this.gapRow(pos, why);
        if (why) await this.exitAct(pos, why, px, was);
      }
      const min = Math.round(gap / 60e3), rows = this.gapRows.length ? this.gapRows : this.st.positions.map(p => `${p.name || p.market.slice(4)} 그대로`);
      const line = gapLine(min, rows);
      this.ui.say('WATCH', line); this.log?.(line);
      S.save('lastTick', Date.now());
      return true;
    } finally { this.gapBusy = false; this.gapRows = null; }
  },
  gapRow(pos, what) { const W = { stop: '손절', trailstop: '추적 손절', target: '목표가', partial: '절반 익절', time: '시간 손절', scalptime: '20분 점검', scalpmax: '시간 정리', cutoff: '반납 정리', hold: '꼬리만 → 들고 감', be: '본전선 올림', trail: '추적선 올림' }; if (this.gapRows) this.gapRows.push(`${pos.name || pos.market.slice(4)} ${W[what] || what}`); },
};
