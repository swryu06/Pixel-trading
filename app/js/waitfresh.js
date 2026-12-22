// ⏳ v203 대기 작전 갱신 (코드 · AI 0원 · 빗썸 공개 5분봉 1번)
//  눌림·돌파 대기 작전이 안 채워지고 시간이 끝나면 바로 접지 않고 한 번 더 봄:
//   지금 5분봉으로 📐 자리 다시 판단 → 자리가 있고 기대 수익 ≥ 문턱이면 지금 구조로 기다릴 값을 다시 정하고 같은 시간만큼 연장 (작전마다 최대 2번)
//   아니면 이유를 남기고 접음 (예전처럼)
//  결재받은 가격 작전(approved) · ⏱ 회의 중 오른 코인 기다리기(dw) · 닿은 뒤 반등 보는 중(touch)은 안 건드림
//  손절·목표 % 는 작전 그대로 (기다릴 값만 옮김) · ⚙ waitRefresh: 끄면 예전 그대로
import { normCandles } from './ta.js';
import { colsOf, prep, liveSetup, suState, suWorth, evFloor, capOf, stopCapOf, suOn, SU_KO } from './setups.js';
import { roundTripPct } from './risk.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2);
export const WF = Object.freeze({ max: 2, perRun: 3, stopGap: 0.3, minDrop: 0.15, hiN: 6, upMin: 0.1 });
export const wfOn = cfg => cfg?.waitRefresh !== false && cfg?.style === 'scalp' && suOn(cfg);
export const wfAble = w => !!w && w.scalp && !w.approved && !w.dw && !w.touch && (w.rf || 0) < WF.max;

// 새 기다릴 값: 눌림 = 지금 값 − min(예전 깊이, 자리 손절 절반) (자리 무효선 + 0.3% 위) · 돌파 = 최근 6봉 고가 + 0.1% (지금 값보다 위)
export function refreshEntry(w, su, bars, now = Date.now()) {
  const px = su?.price;
  if (!(px > 0)) return null;
  if (w.kind === 'breakout') {
    const S = colsOf(bars, 5, now); if (S.n < WF.hiN) return null;
    let hi = 0; for (let i = S.n - WF.hiN; i < S.n; i++) hi = Math.max(hi, S.h[i]);
    const e = Math.max(hi * (1 + WF.upMin / 100), px * (1 + WF.upMin / 100));
    return { entry: e, upPct: r2((e / px - 1) * 100) };
  }
  const d = Math.max(WF.minDrop, Math.min(fin(w.dropPct) && w.dropPct > 0 ? w.dropPct : su.stopPct / 2, (su.stopPct || 1) / 2));
  let e = px * (1 - d / 100);
  if (fin(su.stopPx) && su.stopPx > 0) e = Math.max(e, su.stopPx * (1 + WF.stopGap / 100));
  if (!(e < px)) return null;
  return { entry: e, dropPct: r2((1 - e / px) * 100) };
}
// 🔧 v203 검사: 값을 위로 쫓지 않음 — 새 기다릴 값 ≤ 처음 작전 값 (갱신해도 처음보다 비싸게 사지 않음)
export const e0Of = w => (w?.rf0?.entry > 0 ? w.rf0.entry : w?.entry);
export const noChase = (w, nx) => !!nx && nx.entry <= e0Of(w) * (1 + 1e-9);
// 작전 한 개 고치기 (안에서 바꿈): 기다릴 값 · 손절·목표 값 (같은 %) · 시간 연장 · 갱신 수
//  🔧 v203 검사: 연장 시간 = 처음 작전 시간 (rf0.dur · setAt 그대로라 갈수록 길어지던 것 고침)
export function applyRefresh(w, nx, now = Date.now(), atrPct = null) {
  if (!w.rf0) w.rf0 = { entry: w.entry, dur: Math.max(5 * 60e3, (w.expiresAt || now) - (w.setAt || now)) };
  const k = nx.entry / w.entry, dur = w.rf0.dur;
  if (w.plan) { if (w.plan.stop_price > 0) w.plan.stop_price *= k; if (w.plan.target_price > 0) w.plan.target_price *= k; }
  w.entry = +nx.entry.toPrecision(8);
  if (fin(nx.dropPct)) w.dropPct = nx.dropPct;
  if (fin(nx.upPct)) w.upPct = nx.upPct;
  if (fin(atrPct) && atrPct > 0) w.atrPct = r2(atrPct);
  w.expiresAt = now + dur; w.rf = (w.rf || 0) + 1; w.rfAt = now;
  return w;
}

export const methods = {
  // checkWaits 에서: 시간이 끝난 작전들 → 갱신한 작전 Set (나머지는 예전처럼 접음)
  async waitRefresh(gone, now = Date.now()) {
    const out = new Set();
    if (!wfOn(this.cfg) || !gone?.length) return out;
    const rt = roundTripPct(this.cfg), st = suState(), m0 = evFloor();
    for (const w of gone.filter(wfAble).slice(0, WF.perRun)) {
      try {
        const bars = normCandles(await this.api.candles(w.market, 5, 200));
        const su = liveSetup(bars, { at: now, rt, st, market: w.market, cap: stopCapOf(this.cfg), buyCap: capOf(this.cfg) });
        const why = !su ? '5분봉 모자람' : su.rd ? '🧨 진짜 하락' : !su.id ? '📐 자리 없음' : !suWorth(su, m0) ? `📐 기대 수익 ${fin(su.ev) ? su.ev + '%' : '성적 없음'} < 문턱 +${m0}%` : '';
        if (why) { this.log?.(`⏳ ${w.name}: 작전 갱신 안 함 (${why}) → 접음`); continue; }
        const nx = refreshEntry(w, su, bars, now);
        if (!nx) { this.log?.(`⏳ ${w.name}: 작전 갱신 안 함 (지금 구조로 기다릴 값을 못 정함) → 접음`); continue; }
        if (!noChase(w, nx)) { this.log?.(`⏳ ${w.name}: 작전 갱신 안 함 (새 값 ${Math.round(nx.entry).toLocaleString()}원 > 처음 작전 ${Math.round(e0Of(w)).toLocaleString()}원 · 위로 쫓지 않음) → 접음`); continue; }
        const old = w.entry, S = colsOf(bars, 5, now), I = S.n > 20 ? prep(S) : null, atrPct = I ? I.atr[S.n - 1] / S.c[S.n - 1] * 100 : null;
        applyRefresh(w, nx, now, atrPct);
        out.add(w);
        this.ui?.say?.('SIM', `⏳ ${w.name}: 작전 시간이 끝났지만 📐 ${SU_KO[su.id] || su.id} 기대 ${su.ev > 0 ? '+' : ''}${su.ev}% 라 아직 유효 → 기다릴 값 ${Math.round(old).toLocaleString()} → ${Math.round(w.entry).toLocaleString()}원으로 고쳐 한 번 더 기다려요 (${w.rf}/${WF.max}번째).`);
      } catch (e) { this.log?.(`⏳ ${w.name}: 작전 갱신 실패 (${e.message}) → 접음`); }
    }
    if (out.size) this.save?.();
    return out;
  },
};
