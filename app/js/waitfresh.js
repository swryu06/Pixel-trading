// ⏳ v203 대기 작전 갱신 (코드 · AI 0원 · 빗썸 공개 5분봉 1번)
//  눌림·돌파 대기 작전이 안 채워지고 시간이 끝나면 바로 접지 않고 한 번 더 봄:
//   지금 5분봉으로 📐 자리 다시 판단 → 자리가 있고 기대 수익 ≥ 문턱이면 지금 구조로 기다릴 값을 다시 정하고 같은 시간만큼 연장 (작전마다 최대 2번)
//   아니면 이유를 남기고 접음 (예전처럼)
//  결재받은 가격 작전(approved) · ⏱ 회의 중 오른 코인 기다리기(dw) · 닿은 뒤 반등 보는 중(touch)은 안 건드림
//  손절·목표 % 는 작전 그대로 (기다릴 값만 옮김) · ⚙ waitRefresh: 끄면 예전 그대로
import { normCandles } from './ta.js';
import { colsOf, prep, liveSetup, suState, suWorth, evFloor, capOf, stopCapOf, suOn, SU_KO } from './setups.js';
import { roundTripPct } from './risk.js';
import { BOUNCE, bounceStep } from './engine-rules.js'; // ⏳🎯 v228.26 회의 중 대기 작전 지켜보기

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
  // 회의·결재·매수가 도는 중에도 (엔진 틱 · 기다리지 않음): 대기 작전 시세 한 번 → 닿음·바닥·돌파만 적음
  async waitTrack(now = Date.now()) {
    const ws = (this.st?.waits || []).filter(w => w?.market && waitLive(w, now) && (w.kind === 'breakout' || w.dw || this.cfg?.dipWait !== false || (this.cfg?.dipGo !== false && this.cfg?.dipShadow !== false))); // ⏳ 눌림 대기 꺼짐이면 checkWaits 가 접을 작전은 안 봄
    if (!ws.length || this.wtIn) return null;
    this.wtIn = true;
    try {
      const ts = await this.api.ticker([...new Set(ws.map(w => w.market))]);
      const px = Object.fromEntries((ts || []).map(t => [t.market, +t.trade_price]));
      let n = 0;
      for (const w of ws) {
        if (!(this.st.waits || []).includes(w)) continue; // 그사이 한가한 점검이 접었거나 샀음
        const k = waitWatch(w, px[w.market], now, this.cfg?.dipBounce !== false);
        if (!k) continue;
        n++;
        if (k !== '바닥') this.log?.(`⏳ ${w.name || w.market}: 회의 중 ${k} (${(+px[w.market]).toLocaleString()}원) → 작전 그대로 두고 회의 끝나면 재확인`, 'SIM');
      }
      if (n) this.save?.();
      return n;
    } catch { return null; } finally { this.wtIn = false; }
  },
  // 주문 직전 현금 확인 (회의 결재 매수): '' 이면 그대로 · 줄였으면 p.krw 를 바꾸고 '' · 못 사면 이유
  async cashFit(p) {
    if (!p || !(p.krw > 0) || typeof this.broker?.cashKRW !== 'function') return '';
    let cash; try { cash = await this.broker.cashKRW(this.st); } catch { return ''; } // 못 읽으면 예전처럼 (거래소가 거절하면 nofill)
    if (!fin(cash) || cash >= p.krw) return '';
    const k = Math.floor(cash * WK.cashPad);
    if (k < WK.minKRW) return `남은 현금 ${Math.max(0, Math.round(cash)).toLocaleString()}원 (다른 매수가 먼저 씀)`;
    this.ui?.say?.('GUARD', `💰 ${p.name || p.market}: 회의 사이 다른 매수가 현금을 써서 ${p.krw.toLocaleString()}원 → ${k.toLocaleString()}원으로 줄여 삽니다.`);
    p.krw = k;
    return '';
  },
};

// ⏳🎯 v228.26 유진 매수 가뭄 고침 (대표님: "유진이 3일째 매수가 없어 · 거래량 늘려 · 총동원") · AI 0원
//  ① 대기 작전 지켜보기 (waitTrack): 예전엔 회의·결재·매수가 도는 동안 대기 작전(st.waits)을 아예 안 봐서
//     그사이 닿은 가격(눌림 바닥·돌파)을 놓치고, 시간이 끝난 줄도 모름 → 회의 중에도 시세 한 번(공개 API)으로 닿음·바닥만 적어 둠
//     · 사지 않음 · AI 안 부름 · 작전을 지우지 않음 (시간 끝·갱신·접기·재확인·매수는 예전처럼 한가할 때 checkWaits 가)
//     · 회의 중 닿은 작전(w.hit)은 닿은 뒤 BOUNCE.maxMin 분 동안 시간 끝으로 안 접음 → 회의가 끝나면 그 자리에서 재확인
//       (한가한 checkWaitsNow 가 지금 값으로 한 번 보면 w.hit 를 지움 → 연장은 한 번뿐 · 시간 끝난 뒤 새로 넘은 건 안 삼)
//     · 눌림: bounceStep 그대로 (닿음 w.touch · 바닥 w.touch.low) · 닿기 전에 칼처럼 뚫으면 바닥을 적어 둠(한가할 때 '칼'로 접힘)
//  ② 주문 직전 현금 (cashFit): 회의가 정한 금액(p.krw)이 회의가 도는 사이 코드 길 매수로 줄어든 현금보다 크면
//     남은 현금 안으로 줄임 (5,000원 아래면 안 삼) · 손절·한도·잠금은 그대로 (block 이 보유 수·하루 횟수·하루 손실을 이미 다시 봄)

export const WK = Object.freeze({ hitKeepMs: BOUNCE.maxMin * 60e3, cashPad: 0.995, minKRW: 5000 });

// 지금 시간이 끝난 작전인가 (닿은 뒤 기다리는 중·회의 중 닿음은 안 끝남)
export function waitLive(w, now = Date.now()) {
  if (!w) return false;
  if (!(now > w.expiresAt)) return true;
  if (w.touch && now - w.touch.at <= BOUNCE.maxMin * 60e3) return true;
  return !!(w.hit && now - w.hit.at <= WK.hitKeepMs);
}

// 한 작전을 지금 값으로 지켜봄 (바뀌었으면 '닿음'·'바닥'·'돌파' 같은 짧은 말 · 아니면 '')
export function waitWatch(w, p, now = Date.now(), dipBounce = true) {
  if (!w || !(p > 0) || !(w.entry > 0) || !waitLive(w, now)) return '';
  if (w.kind === 'breakout') {
    if (p >= w.entry && !w.hit) { w.hit = { at: now, p }; return '돌파'; }
    return '';
  }
  if (!dipBounce) { if (p <= w.entry && !w.hit) { w.hit = { at: now, p }; return '닿음'; } return ''; }
  const had = !!w.touch, low0 = w.touch?.low, bt = bounceStep(w, p, now);
  if (bt === 'knife' && !w.touch) w.touch = { at: now, low: p }; // 한가할 때 '칼'로 접히게 바닥을 남김
  if (['buy', 'late', 'knife', 'timeout'].includes(bt) && !w.hit) { w.hit = { at: now, p, bt }; return bt; }
  if (!had && w.touch) return '닿음';
  return fin(low0) && w.touch?.low < low0 ? '바닥' : '';
}
