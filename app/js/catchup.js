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
//  🔧 v200 검사: 봉(최대 200개 ≈ 1000분)이 꺼진 시각까지 못 닿으면 '아래 마감 없음' 대신 null → 예전 방식(긴 봉)도 같이 봄
export function gapCloseBelow(pos, bars5, fromMs, now = Date.now()) {
  if (!Array.isArray(bars5) || !bars5.length) return null;
  const ks = bars5.filter(k => { const t = tOf(k); return Number.isFinite(t) && t >= fromMs - GAP.barMs && t + GAP.barMs <= now; });
  if (!ks.length) return null;
  if (ks.some(k => +k.trade_price <= pos.stop)) return true;
  return Math.min(...ks.map(tOf)) <= fromMs ? false : null;
}
// 추적·본전에 쓸 봉: 꺼진 뒤(그리고 산 뒤)에 시작한 봉만 (꺼지기 전·사기 전 꼬리로 최고점을 올리지 않게 · 보수적)
export const gapBars = (seen, fromMs, openedAt = 0) => (seen || []).filter(k => tOf(k) >= Math.max(fromMs, +openedAt || 0));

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

// 📈📦 v200·v204 합침: 자기 계획으로만 파는 보유 (📈 분할 익절 3단계 pos.tp3 · 📦 박스 매매 pos.grid) — 꺼진 동안을 그 계획으로 되짚음 (예전 절반 익절·추적 대신)
//  · 📦 꺼진 동안 위쪽 선(grid.sell)을 찍었으면 계획대로 지금 전부 팖 ('target')
//  · 📈 한 단계(T1)만 있는 계획이 T2 를 찍었으면 지금 팖 ('target') · T1 을 넘었었으면 손절선을 본전+ 로 · T2 를 넘었거나 추적 단계면 최고가에서 tr% 추적선
//    (몫 팔기 tp1·tp2 는 지난 가격으로 못 하니 안 함 · 지금 값이 단계 위면 5초 점검 규칙이 바로 팖) → 그 뒤 최저가나 지금 값이 선 아래면 바로 ('trailstop')
//  · 시간(최대 보유)은 gapFirst 의 checkExit 가 지금 값으로 · 돌려줌 { kind: ''|'be'|'trail'|'grid'|'t2', why: ''|'target'|'trailstop', hi }
export function gapOwn(pos, seen, px, rt) {
  if (!pos || (!pos.tp3 && !pos.grid)) return { kind: '', why: '' };
  const bars = (Array.isArray(seen) ? [...seen] : []).filter(k => +k.high_price > 0).sort((a, b) => tOf(a) - tOf(b));
  if (!bars.length || !(pos.entry > 0)) return { kind: '', why: '' };
  let hiI = 0; bars.forEach((k, i) => { if (+k.high_price > +bars[hiI].high_price) hiI = i; });
  const hi = +bars[hiI].high_price, after = bars.slice(hiI + 1).map(k => +k.low_price).filter(v => v > 0), lowAfter = after.length ? Math.min(...after) : Infinity;
  if (!(pos.maxPx >= hi)) pos.maxPx = hi;
  if (pos.grid) return pos.grid.sell > 0 && hi >= pos.grid.sell ? { kind: 'grid', why: 'target', hi } : { kind: '', why: '', hi };
  const t = pos.tp3, up = (hi / pos.entry - 1) * 100;
  pos.peak = Math.max(pos.peak || 0, hi);
  if (t.n === 1 && up >= t.t2 - 1e-9) return { kind: 't2', why: 'target', hi };
  let kind = '';
  if (up >= t.t1 - 1e-9) { const be = pos.entry * (1 + Math.max(Number.isFinite(pos.beLvl) ? pos.beLvl : 0, rt) / 100); if (be > pos.stop) { pos.stop = be; kind = 'be'; } }
  if (up >= t.t2 - 1e-9 || (t.s || 0) >= 2 || ((t.s || 0) === 1 && t.n === 2)) { const ts = pos.peak * (1 - (+t.tr || 1.5) / 100); if (ts > pos.stop) { pos.stop = ts; kind = 'trail'; } }
  if (!kind) return { kind: '', why: '', hi };
  if (Number.isFinite(pos.stopHi) && pos.stopHi < pos.stop) pos.stopHi = pos.stop; // 🛑 올리기만
  return { kind, why: px <= pos.stop || lowAfter <= pos.stop ? 'trailstop' : '', hi, stop: pos.stop };
}

export const gapLine = (min, rows) => `📵 앱 꺼짐 ${min}분 → 다시 점검: ${rows.length ? rows.join(' · ') : '보유 없음'}`;

// 🔧 v209 꺼진 동안 손절선 확인에 쓸 최저가: 꺼진 뒤(그리고 산 뒤)에 시작한 봉만 + 걸친 봉(꺼지기 직전에 시작)은 그 뒤 부분만
//  (꺼지기 전·사기 전·손절선을 올리기 전 꼬리로 지금 손절선을 판정하지 않게) · 걸친 부분: 1분봉이면 1분 안이라 지금 값에 맡김,
//  긴 봉이면 1분봉을 다시 받아 그 부분만 · 못 받거나 다 못 덮으면 예전처럼 걸친 봉 최저가 (손절은 약하게 안 함) · Infinity = 볼 봉 없음
export function stopBars(seen, fromMs, openedAt, unit) {
  const after = Math.max(fromMs, +openedAt || 0), U = unit * 60e3;
  const full = gapBars(seen, fromMs, openedAt), strad = (seen || []).filter(k => { const t = tOf(k); return t < after && t + U > after; });
  return { after, full, strad, end: strad.length ? Math.max(...strad.map(k => tOf(k) + U)) : 0 };
}
const lowOf = ks => ks.length ? Math.min(...ks.map(k => +k.low_price).filter(v => v > 0)) : Infinity;
export const methods = {
  async gapStopLo(pos, seen, fromMs, unit) {
    const { after, full, strad, end } = stopBars(seen, fromMs, pos.openedAt, unit);
    let lo = lowOf(full);
    if (!strad.length) return lo;
    if (unit <= 1) { // 🔧 v209 다시 고침: 걸친 1분봉은 5초 점검이 그 분에 본 최저가(pos.seenLo)보다 더 낮을 때만 (꺼진 뒤 생긴 꼬리 → 손절 약하게 안 함)
      const sl = pos.seenLo;
      for (const k of strad) {
        const t = tOf(k), l = +k.low_price; if (!(l > 0)) continue;
        if (+pos.openedAt > t) continue; // 이 분 안에 산 보유: 사기 전 꼬리와 못 가름 → 지금 값에 맡김
        if (!(sl && sl.b === t && sl.lo > 0) || l < sl.lo) lo = Math.min(lo, l); // 본 것보다 낮음 = 안 본 사이(꺼진 뒤) 생김 · 본 기록이 없으면 예전처럼
      }
      return lo;
    }
    let l1 = null;
    try { // 1분봉으로 [after, end) (최대 2번 받음)
      let to = end, got = []; const kt = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
      for (let i = 0; i < 2 && to > after + 60e3; i++) {
        const cs = await this.api.candles(pos.market, 1, 200, kt(to));
        const ts = (cs || []).map(tOf).filter(Number.isFinite);
        if (!ts.length) break;
        got = got.concat((cs || []).filter(k => { const t = tOf(k); return t >= after && t < end; }));
        const t0 = Math.min(...ts); if (!(t0 < to)) break; to = t0;
      }
      if (to <= after + 60e3) l1 = lowOf(got); // 다 덮었을 때만 (1분 안 걸친 봉은 지금 값에 맡김)
    } catch { l1 = null; }
    return Math.min(lo, l1 ?? lowOf(strad));
  },
  // 화면 다시 봄 · pageshow · focus (main.js): 실시간 다시 연결 + 바로 점검 (틱이 꺼진 동안을 먼저 봄)
  //  🔧 v200 검사: 화면 보임·pageshow·focus 가 한꺼번에 와도 2초 안엔 한 번만 · focus·pageshow 는 밀린 게 없으면(1분 안) 5초 점검에 맡김
  resume(src = '', now = Date.now()) {
    if (!this.timer) return null;
    this.rtWake?.();
    if (now - (this.resumeAt || 0) < 2000) return null;
    const prev = S.load('lastTick', 0);
    if (src !== 'visible' && prev && now - prev <= GAP.minMs) return null;
    this.resumeAt = now; this.resumeSrc = src;
    return this.tick().catch(e => this.log?.(`오류: ${e.message}`));
  },
  // 틱 맨 앞: 꺼진 동안이 1분 넘으면 다른 일보다 먼저 보유 점검 · 성공해야 lastTick 을 넘김 (조회 실패면 'fail' → 틱도 lastTick 을 안 넘김 · 다음 틱이 다시)
  async gapFirst(now = Date.now()) {
    if (!this.st.positions.length) return false;
    const prev = S.load('lastTick', 0), gap = prev ? now - prev : 0;
    if (!(gap > GAP.minMs)) return false;
    this.gapBusy = true;
    try {
      this.rtWake?.(); // 실시간은 같이 다시 연결 (기다리지 않음)
      const want = [...new Set(this.st.positions.map(p => p.market))];
      let ts;
      try { ts = await this.api.ticker(want); } catch (e) { this.apiBad?.(e.message); return 'fail'; }
      const t0 = Date.now();
      for (const t of ts || []) this.pxRest?.(t.market, +t.trade_price, t0);
      this.gapRows = [];
      await this.catchUp(prev, gap, ts || []);
      // 5초 점검과 같은 규칙을 지금 값으로 바로 (시간 손절 · 60분 정리 · 목표가 · 반납 정리)
      const ph = this.ph();
      for (const pos of [...this.st.positions]) {
        const px = +(ts || []).find(t => t.market === pos.market)?.trade_price || (this.rtLive?.()?.fresh?.(pos.market) ? this.prices[pos.market] : 0); // 🔧 v200 검사: 조회에 없으면(거래 정지 등) 꺼지기 전 값은 안 씀 (실시간이 신선할 때만)
        if (!(px > 0)) { this.gapRow(pos, '지금 값 없음 → 다음 점검'); continue; }
        if (this.closing?.has(pos.id)) continue;
        if (pos.stl || pos.stlNext) { delete pos.stl; delete pos.stlNext; } // 😴 v202 제자리 정리: 꺼진 동안은 못 봤으니 기준을 새로 (꺼지기 전 시계로 팔지 않게)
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
  gapRow(pos, what) { const W = { stop: '손절', trailstop: '추적 손절', target: '목표가', partial: '절반 익절', time: '시간 손절', scalptime: '20분 점검', scalpmax: '시간 정리', cutoff: '반납 정리', hold: '꼬리만 → 들고 감', be: '본전선 올림', trail: '추적선 올림', tp1: '📈 1단계 익절', tp2: '📈 2단계 익절', stale: '😴 제자리 정리' }; if (this.gapRows) this.gapRows.push(`${pos.name || pos.market.slice(4)} ${W[what] || what}`); },
};
