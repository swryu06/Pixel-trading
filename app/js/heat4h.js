// 🌡 v228.227 4시간봉 고점 과열 (마감된 봉만 · AI 0원): RSI14 80↑ + 그 봉 거래량 < 직전 봉
//  지훈: 80↑ → 이익 중인 보유의 추적 폭 30% 좁힘 (손절선은 올리기만) · 90↑ → 절반 익절 + 추적 (나눈 한쪽이 6,000원 아래거나 제 계획대로만 파는 유진·코드 보유면 추적만)
//  나머지 반을 아직 더 살 보유는 다 사거나 그만둔 뒤에 (손절선을 올리면 나머지 반 계산이 어긋남)
//  새 매수: 막지 않음 · 금액 ×0.8 (6,000원 아래로는 안 줄임 · 나중에 혼자 팔 수 있게) · 봉을 못 읽으면 예전 그대로
import { mtGet, mtSoon } from './mtf.js';
import { rsiSeries } from './biglane.js';
import { roundTripPct } from './risk.js';
import { scalpTrail } from './sim.js';
import { roWatch } from './store.js';
export const H4 = Object.freeze({ u: 240, n: 200, rsiN: 14, need: 60, warm: 80, hot: 90, tight: 0.7, half: 0.5, minKRW: 6000, buyK: 0.8, floor: 6000, waitMs: 800, everyMs: 5e3 });
// 순수: 마감된 4시간봉 → { lv: 0|1|2, rsi, vr, bar }
export function h4Sig(done) {
  if ((done || []).length < H4.need) return null;
  const a = done.at(-1), b = done.at(-2), rsi = rsiSeries(done.map(x => x.c), H4.rsiN).at(-1);
  const fall = a.v > 0 && b.v > 0 && a.v < b.v;
  return { lv: !fall || !(rsi >= H4.warm) ? 0 : rsi >= H4.hot ? 2 : 1, rsi: Math.round(rsi * 10) / 10, vr: b.v > 0 ? Math.round(a.v / b.v * 100) : null, bar: a.at };
}
const fresh = (s, now) => (s && now - s.bar < 2 * H4.u * 60e3 + 60e3 ? s : null); // 다음 봉이 마감될 때까지만
export async function h4Of(api, m, now = Date.now()) { const b = await mtGet(api, m, H4.u, H4.n, now); return fresh(h4Sig(b?.done), now); }
const more = p => !!(p.split || p.dca || p.ssp?.st === 'wait' || p.lad?.rest > 0 || (p.tk?.v === 'B' && !p.tk.ad && !p.tk.adNo)); // 더 살 몫이 남음
export const h4Ok = p => !!p && p.mode !== 'hand' && !p.srv && !p.grid && !p.hodl && !p.big4 && !p.adding && !p.sellAgain && !more(p) && +p.entry > 0 && +p.qty > 0;
const slPct = p => Math.max(0.1, (p.entry - (p.initStop || p.stop)) / p.entry * 100);
// 순수: 이 보유에 할 일 → { half, stop } | null
export function h4Plan(p, s, px, cfg = {}) {
  if (!s?.lv || !h4Ok(p) || !(px > p.entry * (1 + roundTripPct(cfg) / 100))) return null; // 이익 중(비용 뺀)일 때만
  const t = p.h4?.bar === s.bar && p.h4.t > 0 ? p.h4.t : (+p.trailPct > 0 ? +p.trailPct : scalpTrail(slPct(p))) * H4.tight;
  const peak = Math.max(+p.peak || 0, +p.maxPx || 0, px), st = peak * (1 - t / 100), v = p.qty * px;
  const half = s.lv === 2 && !p.own && p.via !== 'desk' && !p.tl && p.h4?.bar !== s.bar && !p.partialDone && !p.halfDone && !p.tp3 && v * H4.half >= H4.minKRW;
  return { half, t, stop: st > (p.stop || 0) ? Math.min(st, px * 0.999) : 0 };
}
export async function h4Tick(eng, now = Date.now()) {
  if (roWatch() || eng.roOn || !eng.api?.candles || eng.h4Busy || now - (eng.h4At || 0) < H4.everyMs) return 0;
  eng.h4At = now; eng.h4Busy = 1; let n = 0;
  try {
    for (const m of new Set((eng.st?.positions || []).filter(h4Ok).map(p => p.market))) {
      const s = await h4Of(eng.api, m, now); if (!s?.lv) continue;
      for (const p of (eng.st.positions || []).filter(x => x.market === m && !eng.closing?.has?.(x.id))) {
        const px = +eng.prices?.[m], d = h4Plan(p, s, px, eng.cfg); if (!d) continue;
        const first = p.h4?.bar !== s.bar; p.h4 = { bar: s.bar, lv: s.lv, t: d.t };
        if (d.stop > (p.stop || 0)) p.stop = Math.round(d.stop * 1e4) / 1e4; // 올리기만
        if (first) {
          n++; eng.ui?.say?.('WATCH', `🌡 ${p.name || m.slice(4)}: 4시간봉 과열 (RSI ${s.rsi} · 거래량 직전의 ${s.vr}%) → ${d.half ? '절반 익절하고 나머지는 ' : ''}최고가에서 ${d.t.toFixed(1)}% 빠지면 팔게 좁혔어요.`);
          eng.save?.();
          if (d.half) { await eng.close(p, 'partial', px, H4.half); if (p.partialDone && p.trailPct > d.t) { p.trailPct = d.t; eng.save?.(); } }
        }
      }
    }
  } finally { eng.h4Busy = 0; }
  return n;
}
export const h4Krw = (krw, s) => (s?.lv && krw > H4.floor ? Math.max(H4.floor, Math.floor(krw * H4.buyK)) : krw);
export function h4Install(Engine, Broker) {
  const P = Engine?.prototype, B = Broker?.prototype;
  if (P && !P.__h4 && P.tick) { P.__h4 = 1; const t0 = P.tick; P.tick = function (...a) { try { h4Tick(this).catch(() => {}); } catch { /* 보조만 */ } return t0.apply(this, a); }; }
  if (B && !B.__h4 && B.buy) {
    B.__h4 = 1; const b0 = B.buy;
    B.buy = async function (st, m, krw, px, plan = {}) {
      let k = krw;
      try {
        const own = plan?.posId && (this._st(st)?.positions || []).some(p => p.id === plan.posId); // 더 사기·나머지 반은 그대로 (새 매수만)
        if (!own) { const s = await mtSoon(h4Of(this.api, m), H4.waitMs); k = h4Krw(krw, s); if (k < krw) this._exSay?.('GUARD', `🌡 ${m.slice(4)}: 4시간봉 과열 (RSI ${s.rsi} · 거래량 감소) → 막지 않고 ${Math.round(krw).toLocaleString()}원 → ${k.toLocaleString()}원만 삽니다.`); }
      } catch { k = krw; }
      return b0.call(this, st, m, k, px, plan);
    };
  }
}
