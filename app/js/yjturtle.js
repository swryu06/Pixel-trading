// 🐢 v228.237 유진 실험칸: 터틀 + 추적 손절 + 센 코인만 (기록만 · 주문 없음 · AI 0원 · 빗썸 시세)
//  매시간 1시간봉이 마감되면: BTC 어제까지 일봉 > 20일 평균일 때만 · 거래대금 상위 40개 중 4시간 상승률(BTC 뺀)이 상위 20% 인 코인이
//   앞 20시간 고점 위로 마감 + 거래량 앞 20시간 평균 2배↑ → 지금 값에 산 것으로 침 (같은 코인 겹쳐 안 삼)
//  파는 값: 최고가 −1.5% 와 앞 10시간 최저가 중 높은 쪽 (15분봉으로 확인 · 저가를 먼저 봄) · 최대 30일 · 왕복 비용 뺌
import { load, save, roWatch } from './store.js';
import { tkCost } from './techlanes.js';
import { isStable } from './market.js';
import { dwBars } from './yjdipwait.js';
export const TU5 = Object.freeze({ key: 'yjTurSt', topN: 40, hi: 20, lo: 10, volX: 2, rsH: 4, rsTop: 0.2, dma: 20, trail: 1.5, maxMs: 30 * 86400e3, gapMs: 2500, everyMs: 5 * 60e3, dropMs: 40 * 3600e3, lateMin: 15, keep: 400, open: 40 });
const H1 = 3600e3, Q = 15 * 60e3, D = 86400e3, BTC = 'KRW-BTC', arr = v => (Array.isArray(v) ? v : []), r3 = v => Math.round(v * 1e3) / 1e3, mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const bars = xs => dwBars(xs).filter(b => Number.isFinite(b.at) && b.c > 0).sort((a, b) => a.at - b.at);
export const tuLoad = () => { let v; try { v = load(TU5.key, null); } catch { v = null; } return { rows: arr(v?.rows), open: arr(v?.open) }; };
// 순수: BTC 일봉 상승장? (마감된 날만) → true | false | null(모름)
export function tuBtc(B, now) { const X = arr(B).filter(b => b.at + D <= now).slice(-TU5.dma); return X.length < TU5.dma ? null : X.at(-1).c > mean(X.map(b => b.c)); }
// 순수: 1시간봉들 (h0 = 지금 시간 시작) → { hit, r4, lo } | null
export function tuBar(B, h0) {
  const X = arr(B).filter(b => b.at < h0), x = X.at(-1); if (X.length < TU5.hi + 1 || x.at !== h0 - H1) return null;
  const P = X.slice(-TU5.hi - 1, -1), a = X.find(b => b.at === h0 - (TU5.rsH + 1) * H1), va = mean(P.map(b => b.v));
  return { hit: x.c > Math.max(...P.map(b => b.h)) && va > 0 && x.v >= TU5.volX * va, r4: a ? (x.c / a.c - 1) * 100 : null, lo: Math.min(...X.slice(-TU5.lo).map(b => b.l)) };
}
// 순수: 신호 + 상위 20% (BTC 는 모두에게 같게 빠지므로 순위는 그대로) → 코인들
export function tuPick(R, btc4 = 0) { const X = Object.entries(R).filter(([m, r]) => m !== BTC && r?.r4 != null), n = X.length; return n < 10 ? [] : X.filter(([, r]) => r.hit && X.filter(([, q]) => q.r4 - btc4 < r.r4 - btc4).length / n >= 1 - TU5.rsTop).map(([m]) => m); }
// 순수: 보유 한 개를 마감된 15분봉으로 진행 → { p, done: null | { px, t } }
export function tuStep(p, B, now) {
  const X = arr(B).filter(b => b.at + Q <= now); let q = { ...p };
  for (const b of X.filter(b => b.at >= q.s)) {
    const h = Math.floor(b.at / H1) * H1, L = X.filter(x => x.at >= h - TU5.lo * H1 && x.at < h).map(x => x.l), st = Math.max(q.pk * (1 - TU5.trail / 100), L.length >= TU5.lo * 4 - 4 ? Math.min(...L) : 0);
    if (b.l <= st) return { p: q, done: { px: Math.min(b.o, st), t: b.at + Q } };
    q = { ...q, pk: Math.max(q.pk, b.h), s: b.at + Q };
    if (b.at + Q - q.t >= TU5.maxMs) return { p: q, done: { px: b.c, t: b.at + Q } };
  }
  return { p: q, done: null };
}
const off = e => roWatch() || !!e?.roOn;
export async function tuTick(eng, now = Date.now()) {
  if (off(eng) || !eng?.api?.candles) return; const S = (eng.__tu5 ||= { h: 0, q: null, R: {}, at: 0, chk: {} }); if (S.busy || now - S.at < TU5.gapMs) return; S.busy = true; S.at = now;
  try {
    const h0 = Math.floor(now / H1) * H1, s = tuLoad(), live = arr(eng.polls).at(-1), okP = live && now - live.at <= 90e3;
    const p = s.open.find(x => now - (S.chk[x.m] || 0) >= TU5.everyMs);
    if (p) {
      S.chk[p.m] = now; if (now - p.s > TU5.dropMs) { save(TU5.key, { rows: s.rows, open: s.open.filter(x => x !== p) }); return; } // 오래 못 봐서 봉이 비면 버림
      const B = bars(await eng.api.candles(p.m, 15, 200)); if (!B.length || off(eng)) return;
      const r = tuStep(p, B, now), a = tuLoad(), c = tkCost(eng.cfg), rest = a.open.filter(x => !(x.m === p.m && x.t === p.t));
      save(TU5.key, r.done ? { rows: [...a.rows, [p.t, p.m, r3((r.done.px / p.e - 1) * 100 - 2 * (c.fee + c.slip)), r3((r.done.t - p.t) / H1)]].slice(-TU5.keep), open: rest } : { rows: a.rows, open: [...rest, r.p] }); return;
    }
    const mn = (now - h0) / 60e3; if (mn < 0.3 || mn > TU5.lateMin) return;
    if (S.h !== h0) {
      if (S.day !== Math.floor(now / D)) { S.up = tuBtc(bars(await eng.api.candles(BTC, 'day', TU5.dma + 5)), now); if (S.up == null) return; S.day = Math.floor(now / D); return; }
      S.h = h0; S.R = {}; S.q = S.up === false ? [] : [BTC, ...Object.values(eng.huntStats?.(now) || {}).filter(x => x.hour > 0 && x.m !== BTC && !isStable(x.m) && !eng.deskWarnNo?.(x.m, now)).sort((a, b) => b.hour - a.hour).slice(0, TU5.topN).map(x => x.m)]; return;
    }
    if (!S.q?.length) return;
    const m = S.q.shift(); try { S.R[m] = tuBar(bars(await eng.api.candles(m, 60, TU5.hi + 5)), h0); } catch { S.R[m] = null; }
    if (S.q.length || off(eng)) return;
    const a = tuLoad(), add = okP ? tuPick(S.R, S.R[BTC]?.r4 || 0).filter(x => !a.open.some(o => o.m === x)).map(x => ({ m: x, e: +live.px?.[x], lo: S.R[x].lo })).filter(x => x.e > 0 && x.lo < x.e).map(x => ({ t: now, m: x.m, e: x.e, pk: x.e, s: Math.ceil(now / Q) * Q })) : [];
    if (add.length) save(TU5.key, { rows: a.rows, open: [...a.open, ...add].slice(-TU5.open) });
  } catch { /* 기록만 */ } finally { S.busy = false; }
}
export function tuInstall5(Engine) {
  const P = Engine?.prototype; if (!P || P.__tu5In) return; P.__tu5In = 1; const t0 = P.tick;
  if (typeof t0 === 'function') P.tick = Object.assign(function (...a) { try { tuTick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); }, t0);
}
