// 🔥 v228.234 하준: BTC 약할 때 6,000원 + 실험칸 '1시간봉 마감 2분 전 돌파' 기록 (AI 0원)
//  ① BTC 약함 = 지금 값이 20시간 평균 아래 + 1시간 전보다 −0.2%↓ → 하준 새 매수는 막지 않고 6,000원 (codebuy.js 가 물어봄 · 모르면 평소 크기)
//     10분봉을 5분마다 미리 받아 둠 → 살 때는 기다리지 않음 ⚙ huntBtcSmall 'on' | 'off'
//  ② 기록만: 거래대금 상위 40개가 매시 58분쯤 앞 12시간 고점 위 + 이번 시간 거래량이 앞 12시간 평균 1.5배↑ 면 산 것으로 침
//     33분 뒤 1분봉으로 채점: 하준 규칙(손절 앞 6봉 저점 0.6~1.2% · 목표 2.5배 · 0.6배 가면 본전 · 30분 · 한 봉에 둘 다면 손절)
import { load, save, roWatch } from './store.js';
import { tkCost } from './techlanes.js';
import { isStable } from './market.js';
import { dwBars } from './yjdipwait.js';
export const HB = Object.freeze({ key: 'huntHourSt', unit: 10, ma: 120, r1: 0.2, getMs: 5 * 60e3, oldMs: 16 * 60e3, topN: 40, prev: 12, volX: 1.5, from: 57.75, to: 58.9, gapMs: 3000, maxPick: 8, wait: 33, mm: 30, tR: 2.5, beR: 0.6, slMin: 0.6, slMax: 1.2, keep: 400, pend: 60, dropMs: 3 * 3600e3 });
const fin = Number.isFinite, H1 = 3600e3, BTC = 'KRW-BTC', r3 = x => Math.round(x * 1e3) / 1e3, arr = v => (Array.isArray(v) ? v : []);
const sorted = xs => dwBars(xs).filter(b => fin(b.at) && b.c > 0).sort((a, b) => a.at - b.at);

// ── ① BTC 상태 (순수) → 'weak' | 'strong' | 'mid' | null(모름)
export function btcState(B, px, now) {
  const X = arr(B).filter(b => b.at <= now), L = X.slice(-HB.ma), t = now - H1, u = HB.unit * 60e3, p = X.find(b => b.at <= t && t < b.at + u);
  if (!(px > 0) || L.length < HB.ma || !p || now - X.at(-1).at > u + HB.oldMs) return null;
  const avg = L.reduce((a, b) => a + b.c, 0) / L.length, was = p.o + (p.c - p.o) * (t - p.at) / u, r = (px / was - 1) * 100;
  return px < avg && r <= -HB.r1 ? 'weak' : px > avg && r >= HB.r1 ? 'strong' : 'mid';
}
export const huntSmallOn = cfg => cfg?.huntBtcSmall === 'on';
export function btcNow(eng, now = Date.now()) {
  const S = eng?.__hb; if (!S?.btc || now - S.btcAt > HB.oldMs) return null;
  const q = arr(eng.polls).at(-1), live = q && now - q.at <= 90e3 ? +q.px?.[BTC] : 0; return btcState(S.btc, live > 0 ? live : now - S.btcAt <= 180e3 ? S.btc.at(-1)?.c : 0, now);
}
export function huntWeak(eng, via, now = Date.now()) { try { return via === 'hunt' && huntSmallOn(eng?.cfg) && btcNow(eng, now) === 'weak'; } catch { return false; } }

// ── ② 1시간봉 마감 직전 (순수) ──
export const hbLoad = () => { let v; try { v = load(HB.key, null); } catch { v = null; } return { rows: arr(v?.rows), pend: arr(v?.pend) }; };
// 이번 시간 앞 12개 1시간봉 → { ph 고점, va 평균 거래량 } | null
export function hbPrev(B, h0) { const X = arr(B).filter(b => b.at < h0 && b.at >= h0 - HB.prev * H1); if (X.length < HB.prev) return null; const va = X.reduce((s, b) => s + b.v, 0) / X.length; return va > 0 ? { ph: Math.max(...X.map(b => b.h)), va } : null; }
export function hbSim(B, t, e, cost) {
  const k = B.findIndex(b => b.at <= t && t < b.at + 60e3), end = k + HB.mm; if (k < 6 || !(e > 0) || B.length <= end) return null;
  const sl = Math.min(HB.slMax, Math.max(HB.slMin, (e / Math.min(...B.slice(k - 6, k).map(b => b.l)) - 1) * 100)), c = 2 * (cost.fee + cost.slip); let st = e * (1 - sl / 100), be = false;
  for (let j = k + 1; j <= end; j++) {
    if (B[j].l <= st) return be ? 0 : r3(-sl - c);
    if (B[j].h >= e * (1 + HB.tR * sl / 100)) return r3(HB.tR * sl - c);
    if (!be && B[j].h >= e * (1 + HB.beR * sl / 100)) { be = true; st = e * (1 + c / 100); if (B[j].c <= st) return 0; }
  }
  return r3((B[end].c / e - 1) * 100 - c);
}

// ── 엔진 옆에서 (새 요청: BTC 5분에 1번 · 1시간봉 한 시간에 40번쯤 · 실패해도 매매 그대로) ──
const off = e => roWatch() || !!e?.roOn;
export async function hbTick(eng, now = Date.now()) {
  if (off(eng) || !eng?.api?.candles || eng.cfg?.huntMode === 'off') return; const S = (eng.__hb ||= { btcAt: 0, btcTry: 0, h: 0, prev: {}, tried: {}, at: 0, picked: 0 });
  if (S.busy) return; S.busy = true;
  try {
    if (now - S.btcAt >= HB.getMs && now - S.btcTry >= 30e3) { S.btcTry = now; const B = sorted(await eng.api.candles(BTC, HB.unit, 140)); if (B.length >= HB.ma) { S.btc = B; S.btcAt = now; } return; }
    const h0 = Math.floor(now / H1) * H1, mn = (now - h0) / 60e3; if (S.h !== h0) { S.h = h0; S.prev = {}; S.tried = {}; }
    if (mn >= HB.from && mn <= HB.to && S.picked !== h0) {
      S.picked = h0; const q = arr(eng.polls).at(-1); if (!q || now - q.at > 90e3) return;
      const C = Object.keys(S.prev).filter(m => +q.px?.[m] > S.prev[m].ph).slice(0, HB.maxPick), b = btcNow(eng, now);
      for (const m of C) {
        const t = Date.now(), x = sorted(await eng.api.candles(m, 60, 2)).find(a => a.at === h0), P = S.prev[m]; if (!x || !(x.c > P.ph) || !(x.v >= HB.volX * P.va) || off(eng)) continue;
        const s = hbLoad(); save(HB.key, { rows: s.rows, pend: [...s.pend, { t: Math.max(now, t), m, e: x.c, b }].slice(-HB.pend) });
      }
      return;
    }
    if (now - S.at < HB.gapMs) return; S.at = now;
    const p = hbLoad().pend.find(x => now >= x.t + HB.wait * 60e3);
    if (p) {
      let d = null; try { d = hbSim(sorted(await eng.api.candles(p.m, 1, 200)), p.t, p.e, tkCost(eng.cfg)); } catch { d = null; }
      if (d == null && now - p.t < HB.dropMs) { S.at = now + 60e3; return; } if (off(eng)) return;
      const s = hbLoad(); save(HB.key, { rows: (d == null ? s.rows : [...s.rows, [p.t, p.m, d, p.b]]).slice(-HB.keep), pend: s.pend.filter(x => !(x.t === p.t && x.m === p.m)) }); return;
    }
    if (mn < 5 || mn >= 57) return;
    const T = eng.huntStats?.(now), m = Object.values(T || {}).filter(x => x.rank <= HB.topN && x.m !== BTC && !S.tried[x.m] && !isStable(x.m) && !eng.deskWarnNo?.(x.m, now)).sort((a, b) => a.rank - b.rank)[0]?.m; if (!m) return;
    S.tried[m] = 1; const P = hbPrev(sorted(await eng.api.candles(m, 60, HB.prev + 3)), h0); if (P) S.prev[m] = P;
  } catch { /* 기록만 */ } finally { S.busy = false; }
}
export function hbInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__hbIn) return; P.__hbIn = 1; const t0 = P.tick;
  if (typeof t0 === 'function') P.tick = function (...a) { try { hbTick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); };
}
