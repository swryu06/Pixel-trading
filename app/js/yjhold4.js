// 🕓 v228.238 유진 '4시간 들고 가기' 연습 (기록만 · 진짜 매도는 그대로 · AI 0원)
//  유진이 판 거래(yjlLog)마다 산 지 4시간 뒤에 빗썸 1분봉을 받아 같은 거래를 세 방식으로 다시 셈 (40초에 하나 · 지난 거래도 채움)
//   ① 고정 익절(원래 목표·원래 손절)  ② 고정 익절(원래 목표 · 손절 1.0%)  ③ 추적(손절 1.0% · +1.0% 닿으면 +0.2% 잠그고 고점 −0.4%)
//   ②와 ③은 손절·시간이 같아서 그 차이가 '추적 스탑만의 효과' · 한 봉 안에서는 늘 저가를 먼저 봄 (나쁜 쪽)
import { load, save, roWatch } from './store.js';
import { tkCost } from './techlanes.js';
import { dwBars } from './yjdipwait.js';
export const H4H = Object.freeze({ key: 'yjHold4St', maxMin: 240, stop: 1, arm: 1, lock: 0.2, trail: 0.4, everyMs: 40e3, tries: 3, pages: 3, gapMin: 30 });
const M = 60e3, r3 = x => Math.round(x * 1e3) / 1e3, arr = v => (Array.isArray(v) ? v : []), pos = v => Number.isFinite(+v) && +v > 0;
export const h4hLoad = () => { let v; try { v = load(H4H.key, null); } catch { v = null; } return v?.r && typeof v.r === 'object' && !Array.isArray(v.r) ? v.r : {}; };
export const h4hEnd = n => n.a + H4H.maxMin * M;
// 순수: 1분봉으로 한 방식 굴리기 → 비용 뺀 % | null (끝까지 못 봄) · o = { sl, tg?, tr? }
export function h4hWalk(n, B, o, c2) {
  const e = +n.e, m0 = Math.floor(n.a / M) * M, L = h4hEnd(n), g = v => (v / e - 1) * 100; let st = -o.sl, pk = 0, last = null;
  for (const b of B) {
    if (b.at <= m0) continue; if (b.at + M > L) break;
    if (g(b.l) <= st) return r3(Math.min(st, g(b.o)) - c2);
    if (o.tg && g(b.h) >= o.tg) return r3(o.tg - c2);
    pk = Math.max(pk, g(b.h)); if (o.tr && pk >= H4H.arm) st = Math.max(st, H4H.lock, pk - o.tr);
    last = b;
  }
  return last && L - last.at <= H4H.gapMin * M ? r3(g(last.c) - c2) : null;
}
// 거래 하나 → [고정(원래 손절), 고정(손절 1.0%), 추적] | null
export function h4hRow(n, B, { fee, slip }) {
  if (!pos(n?.e) || !pos(n.sl) || !pos(n.tg) || !B.length || B[0].at > n.a + H4H.gapMin * M) return null;
  const c2 = 2 * fee + slip, X = [{ sl: +n.sl, tg: +n.tg }, { sl: H4H.stop, tg: +n.tg }, { sl: H4H.stop, tr: H4H.trail }].map(o => h4hWalk(n, B, o, c2));
  return X.some(x => x == null) ? null : X;
}
export const h4hPairs = (notes, R) => arr(notes).filter(n => Array.isArray(R[n?.id]) && n.d != null && Number.isFinite(+n.d)).map(n => ({ d: +n.d, x: R[n.id] }));
const Q = { at: 0, busy: false, bad: {} }; export const h4hReset = () => { Q.at = 0; Q.busy = false; Q.bad = {}; };
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00', off = eng => roWatch() || !!eng?.roOn;
export async function h4hTick(eng, now = Date.now()) {
  if (Q.busy || now - Q.at < H4H.everyMs || off(eng) || !eng?.api?.candles) return false; Q.at = now;
  const R = h4hLoad(), n = arr(load('yjlLog', [])).filter(x => x?.id && R[x.id] === undefined && x.a > 0 && now - h4hEnd(x) > 2 * M).at(-1); if (!n) return false; // 새 거래부터
  let row = 0; // 0 = 못 셈
  if (pos(n.e) && pos(n.sl) && pos(n.tg)) {
    Q.busy = true;
    try {
      const by = new Map(); let to = Math.floor(h4hEnd(n) / M) * M + M;
      for (let i = 0; i < H4H.pages && to > n.a; i++) { const p = dwBars(await eng.api.candles(`KRW-${String(n.m).replace(/^KRW-/, '')}`, 1, 200, kst(to))); if (!p.length) break; for (const b of p) by.set(b.at, b); const t = Math.min(...p.map(b => b.at)); if (!(t < to)) break; to = t; }
      row = h4hRow(n, [...by.values()].sort((a, b) => a.at - b.at), tkCost(eng.cfg));
    } catch { row = null; } finally { Q.busy = false; }
    if (!row) { Q.bad[n.id] = (Q.bad[n.id] || 0) + 1; if (Q.bad[n.id] < H4H.tries) return false; row = 0; }
  }
  if (off(eng)) return false;
  const ids = new Set(arr(load('yjlLog', [])).map(x => x.id)), r = Object.fromEntries(Object.entries(h4hLoad()).filter(([k]) => ids.has(k))); r[n.id] = row; save(H4H.key, { r }); return true;
}
export function h4hInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__h4h || typeof P.tick !== 'function') return; P.__h4h = 1;
  const t0 = P.tick; P.tick = Object.assign(function (...a) { try { h4hTick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); }, t0);
}
