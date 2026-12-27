// 🔥 v228.133 유진 불붙은 코인 집중 (코드 · AI 0원 · 매수 관문은 그대로 · 자주 보기만)
//  전체 시세(eng.polls · 1분마다 · 요청 0)로 최근 5분 거래대금이 자기 1시간 평균(5분당)의 3배↑ · 5분 3천만 원↑ 인 코인 위 3개
//  → 20분 동안 🎯 유진 기술 길이 15초마다 봄 (호가 · 체결 · 1분봉은 닫히자마자 먼저) · 보통은 호가 1분 · 체결은 거래 2배 봉만
//  요청 한도 지킴: 집중 요청은 1분에 HF.reqMin 번까지 · 빗썸 쉼(429 등)·주문 도는 중이면 건너뜀 · 최대 3코인
//  찾은 신호는 집중/보통으로 따로 셈 (오늘 · 유진 카드 '🔥 집중: A·B·C')
import { isStable } from './market.js';
import { linkResting, linkOf } from './links.js';

const fin = Number.isFinite;
export const HF = Object.freeze({ max: 3, x: 3, minRec: 3e7, recMin: 5, baseMin: 30, holdMs: 20 * 60e3, every: 15e3, pickMs: 60e3, reqMin: 12, flowGap: 15e3 });

// polls [{ at, acc: { m: 오늘 누적 거래대금 } }] → { m: { rec 최근 5분 원, base 예전 5분당 평균 원, x } } (자료가 모자라면 null)
export function hfStats(polls = [], now = Date.now(), P = HF) {
  const h = (polls || []).filter(p => p && fin(p.at) && p.acc && p.at <= now + 1e3 && now - p.at <= 75 * 60e3).sort((a, b) => a.at - b.at);
  if (h.length < 3) return null;
  const last = h.at(-1); if (now - last.at > 3 * 60e3) return null;
  const cut = last.at - P.recMin * 60e3, out = {};
  for (const m of Object.keys(last.acc)) {
    let rec = 0, rMin = 0, old = 0, oMin = 0;
    for (let i = 1; i < h.length; i++) {
      const a = +h[i].acc?.[m], b = +h[i - 1].acc?.[m]; if (!fin(a) || !fin(b)) continue;
      const dt = (h[i].at - h[i - 1].at) / 60e3; if (!(dt > 0) || dt > 5) continue;
      const v = a >= b ? a - b : a; // 하루 기준 시각에 0 으로 돌아감
      if (h[i].at > cut) { rec += v; rMin += dt; } else { old += v; oMin += dt; }
    }
    if (!(rMin >= 2) || !(oMin >= P.baseMin)) continue;
    const base = old / oMin * P.recMin, r5 = rec / rMin * P.recMin;
    out[m] = { m, rec: Math.round(r5), base: Math.round(base), x: base > 0 ? Math.round(r5 / base * 100) / 100 : null };
  }
  return out;
}
// 집중 목록 고치기 (순수): 20분 지난 건 뺌 · 남은 자리에 새 코인 (배수 큰 순 · 3배↑ · 5분 3천만 원↑ · 스테이블·쉬는 코인 아님)
export function hfPick(stats, cur = [], now = Date.now(), { no = () => '' } = {}, P = HF) {
  const keep = (cur || []).filter(c => c && now - c.at < P.holdMs && now >= c.at);
  if (!stats) return keep;
  const has = new Set(keep.map(c => c.m));
  const add = Object.values(stats).filter(s => /^KRW-/.test(s.m) && !isStable(s.m) && !has.has(s.m) && fin(s.x) && s.x >= P.x && s.rec >= P.minRec && !no(s.m))
    .sort((a, b) => b.x - a.x || (a.m < b.m ? -1 : 1));
  for (const s of add) { if (keep.length >= P.max) break; keep.push({ m: s.m, at: now, x: s.x, rec: s.rec }); }
  return keep.slice(0, P.max);
}
// 요청 한도 (집중 몫만 · 1분 창)
export function hfBudget(B, now = Date.now(), n = 1, P = HF) {
  B.ts = (B.ts || []).filter(t => now - t < 60e3 && t <= now);
  if (B.ts.length + n > P.reqMin) return false;
  for (let i = 0; i < n; i++) B.ts.push(now);
  return true;
}
// 지금 집중 요청을 보내도 되나 ('' = 됨)
export function hfBusy(eng, now = Date.now()) {
  try { if (linkResting('bithumb', now)) return '빗썸 쉼'; const L = linkOf('bithumb'); if (L.status === 429 || L.status === 418) return '요청 한도'; } catch { /* 모름 → 그대로 */ }
  if (eng?.down) return '빗썸 응답 이상';
  if (eng?.codeIn || eng?.fastIn || eng?.clIn || eng?.csIn || eng?.buyN > 0) return '주문 도는 중';
  return '';
}
export const hfRt = () => ({ c: [], pickAt: 0, B: { ts: [] }, at: {}, fl: {}, skip: 0, why: '' });
export const hfOn = (R, m, now = Date.now()) => !!(R?.hf?.c || []).some(c => c.m === m && now - c.at < HF.holdMs);
// 오늘 신호 셈 (집중 / 보통) · eng.st.day 에 (날이 바뀌면 엔진이 새 day)
export function hfCount(eng, R, m, now = Date.now()) {
  const d = eng?.st?.day; if (!d) return;
  if (hfOn(R, m, now)) d.tkFzF = (+d.tkFzF || 0) + 1; else d.tkFzN = (+d.tkFzN || 0) + 1;
}
// 카드 칸 (서버 → 폰 작게): { c: ['A','B'], f 집중 신호, n 보통 신호 }
export function hfView(eng, now = Date.now()) {
  const R = eng?.__tk, d = eng?.st?.day || {};
  const c = (R?.hf?.c || []).filter(x => now - x.at < HF.holdMs).map(x => String(x.m).replace(/^KRW-/, ''));
  const f = +d.tkFzF || 0, n = +d.tkFzN || 0;
  return c.length || f ? { c, f, n } : null;
}
export function hfIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nz = v => (fin(+v) && +v > 0 ? Math.round(+v) : 0);
  const c = (Array.isArray(x.c) ? x.c : []).map(s => String(s).replace(/[^A-Z0-9]/gi, '').slice(0, 10)).filter(Boolean).slice(0, HF.max);
  return { c, f: nz(x.f), n: nz(x.n) };
}
export function hfLine(z, esc = s => String(s)) {
  if (!z || (!z.c?.length && !z.f)) return '';
  return `${z.c.length ? `🔥 집중: ${esc(z.c.join('·'))}` : '🔥 집중 없음'} · 오늘 신호 집중 ${z.f} / 보통 ${z.n}`;
}
