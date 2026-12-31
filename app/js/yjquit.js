// ⏱ v228.230 '20분 조기 정리' 연습 (기록만 · 진짜 매도는 하나도 안 바꿈 · AI 0원)
//  유진이 판 거래(yjlLog)마다 빗썸 진짜 1분봉을 한 번 받아 다시 셈 (20초에 하나 · 지난 거래도 채움):
//   산 지 20분까지 +0.2%도 못 오르고 거래량(최근 5분)이 사기 전 20분 평균의 절반 아래면 그때 판 것으로
//  🪦 같은 봉으로 '+0.35% 본절' 도 같이 셈 (무덤칸 성적용)
import { load, save, roWatch } from './store.js';
import { tkCost } from './techlanes.js';
import { dwBars } from './yjdipwait.js';
export const QT = Object.freeze({ key: 'yjQuitSt', min: 20, up: 0.2, vol: 0.5, volN: 5, preN: 20, everyMs: 20e3, tries: 3, beAt: 0.35, beTo: 0.15, maxMs: 175 * 60e3 });
const r3 = x => Math.round(x * 1e3) / 1e3, M = 60e3, arr = v => (Array.isArray(v) ? v : []);
export const quLoad = () => { let v; try { v = load(QT.key, null); } catch { v = null; } return v?.r && typeof v.r === 'object' && !Array.isArray(v.r) ? v.r : {}; };
// 거래 하나 → [20분에 팔았다면 %|null(그 전에 끝남), 20분까지 최고 %, 거래량 배수|null, 본절에 팔렸다면 %|null(그대로)] | null (봉 모자람)
export function quRow(n, B, { fee, slip }) {
  const e = +n.e, m0 = Math.floor(n.a / M) * M, T = n.a + QT.min * M, end = Math.floor(n.c / M) * M, c2 = 2 * fee + slip;
  if (!(e > 0) || !(n.c > n.a) || !B.length || B[0].at > m0) return null;
  const H = B.filter(b => b.at > m0 && b.at < end), g = v => (v / e - 1) * 100; // 산 분·판 분의 봉은 앞뒤를 몰라 안 셈
  let q = null, mx = null, vr = null, be = null, arm = false;
  if (n.c > T) {
    const P = B.filter(b => b.at > m0 && b.at + M <= T); if (!P.length) return null;
    const sum = (a, z) => B.filter(b => b.at >= a && b.at + M <= z).reduce((s, b) => s + (b.v || 0), 0), pre = B[0].at <= m0 - QT.preN * M ? sum(m0 - QT.preN * M, m0) / QT.preN : 0;
    q = r3(g(P.at(-1).c) - c2); mx = r3(g(Math.max(...P.map(b => b.h)))); vr = pre > 0 ? r3(sum(T - QT.volN * M - (T % M), T) / QT.volN / pre) : null;
  }
  for (const b of H) { if (arm && g(b.l) <= QT.beTo) { be = r3(QT.beTo - c2); break; } if (g(b.h) >= QT.beAt) arm = true; }
  if (be == null && arm && Number.isFinite(+n.ex) && n.ex != null && +n.ex < QT.beTo) be = r3(QT.beTo - c2);
  return [q, mx, vr, be];
}
export const quCut = (r, vol = true) => Array.isArray(r) && r[0] != null && r[1] < QT.up && (!vol || (r[2] != null && r[2] < QT.vol));
// 견줌: 같은 거래로 지금 vs 조기 정리 (cut: 바뀐 거래 수) → [지금 %, 바뀐 %] 줄
export function quPairs(notes, R, vol = true) { return arr(notes).filter(n => Array.isArray(R[n?.id]) && Number.isFinite(+n.d)).map(n => ({ d: +n.d, x: quCut(R[n.id], vol) ? R[n.id][0] : +n.d, cut: quCut(R[n.id], vol) ? 1 : 0 })); }

const Q = { at: 0, busy: false, bad: {} };
export const quReset = () => { Q.at = 0; Q.busy = false; Q.bad = {}; };
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00', off = eng => roWatch() || !!eng?.roOn;
export async function quTick(eng, now = Date.now()) {
  if (Q.busy || now - Q.at < QT.everyMs || off(eng) || !eng?.api?.candles) return false; Q.at = now;
  const N = arr(load('yjlLog', [])), R = quLoad(), n = N.filter(x => x?.id && R[x.id] === undefined && x.c > 0 && now - x.c > 2 * M).at(-1); if (!n) return false; // 새 거래부터
  let row = 0; // 0 = 못 셈 (너무 긴 보유·봉 없음)
  if (n.c - n.a < QT.maxMs) {
    Q.busy = true;
    try { row = quRow(n, dwBars(await eng.api.candles(`KRW-${String(n.m).replace(/^KRW-/, '')}`, 1, 200, kst(Math.floor(n.c / M) * M + M))), tkCost(eng.cfg)); } catch { row = null; } finally { Q.busy = false; }
    if (!row) { Q.bad[n.id] = (Q.bad[n.id] || 0) + 1; if (Q.bad[n.id] < QT.tries) return false; row = 0; }
  }
  if (off(eng)) return false;
  const ids = new Set(arr(load('yjlLog', [])).map(x => x.id)), r = Object.fromEntries(Object.entries(quLoad()).filter(([k]) => ids.has(k))); r[n.id] = row; save(QT.key, { r }); return true;
}
export function quInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__qu || typeof P.tick !== 'function') return; P.__qu = 1;
  const t0 = P.tick; P.tick = function (...a) { try { quTick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); };
}
