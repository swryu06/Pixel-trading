// 🌏 v175 공용 증명 도구 (코드 · AI 0원): v169 scorebar · v172 simup 과 같은 규칙
//  점수판(TEAM) 줄 → 닫힌 한국 날짜마다 칸 [묶음 수 · 합 · 제곱합] (같은 코인 60분 안은 첫 번만 · 값 = "규칙대로 팔았으면" xr · 비용 뺌 · −2~+2.5로 자름)
//  하루를 두 번 세지 않음 (마지막으로 요약한 날 last 뒤만 · 채점 중인 날에서 멈춤 · 처음엔 가장 오래된 날 건너뜀 = high-water)
import { clusterRows } from './numbers.js';
import { isEvidenceTeam } from './store.js';
import { dayT, pairOf, barCrit, kstDay, dayAdd, teamByDay, BAR } from './scorebar.js';
import { poolC, leverStep } from './simup.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export { dayT, pairOf, barCrit, kstDay, dayAdd, poolC, leverStep, BAR };
const dayEnd = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + 86400e3;
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.c && typeof x.c === 'object';
const add3 = (o, k, w) => { const c = o[k] || (o[k] = [0, 0, 0]); c[0]++; c[1] = rnd(c[1] + w, 4); c[2] = rnd(c[2] + w * w, 4); };

// 한 날짜 줄 → 칸 (cellFn(줄) → 칸 이름 배열 · 없으면 [])
//  🔧 v178: AI 직원이 안 본 줄(ai0)은 묶기 전에 뺌 (cellFn.ai0 이 true 인 증명만 씀: 🌏 김프 = 회의 전 10개 후보 전부에 씀 · 점수와 무관)
export function summarizeRows(rows, cellFn) {
  const xs = [], keep0 = cellFn?.ai0 === true;
  for (const p of rows || []) {
    if (!(keep0 ? p?.src === 'TEAM' : isEvidenceTeam(p)) || !fin(p.xr) || p.expired) continue;
    const t = Date.parse(p.at); if (!fin(t)) continue;
    xs.push({ t, m: p.market, p });
  }
  xs.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  const c = {};
  for (const x of clusterRows(xs, BAR.clusterMin)) { let ks = []; try { ks = cellFn(x.p) || []; } catch { ks = []; } for (const k of ks) if (k) add3(c, k, clamp(x.p.xr, BAR.lo, BAR.hi)); }
  return c;
}
// 닫힌 날만 한 번씩 (순수) → { days, last, added }
export function rollRows(list, days = [], last = null, now = Date.now(), cellFn = () => [], keep = 180) {
  const today = kstDay(now), by = teamByDay(list), ks = [...by.keys()].sort();
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [] };
    L = ks[0] < today ? ks[0] : dayAdd(today, -1);
    if (out.length && out.at(-1).d > L) L = out.at(-1).d;
  }
  const added = [];
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    const rows = by.get(d), end = dayEnd(d);
    if (now < end || (rows.some(p => p.xr === null && !p.expired) && now < end + BAR.waitH * 3600e3)) { stop = d; break; }
    const c = summarizeRows(rows, cellFn);
    if (Object.keys(c).length && !out.some(x => x.d >= d)) { out.push({ d, c }); added.push(d); }
    L = d;
  }
  if (!stop) { const y = dayAdd(today, -1); if (y > L) L = y; }
  return { days: out.slice(-keep), last: L, added };
}
// 화면용: 모두 닫힌 것처럼 (검사엔 안 씀)
export const liveRows = (list, days, last, now, cellFn) => rollRows(list, days, last, now + 400 * 86400e3, cellFn).days;
// 한 칸이 + 로 증명됐나 / 두 칸 같은 날 짝 차이
export function plusTest(days, cells, { minDays = 8, minN = 20 } = {}, from = null) {
  const P = poolC(days, cells, from), enough = P.B >= minDays && P.n >= minN, crit = rnd(barCrit(P.B), 2);
  return { P, enough, crit, ok: enough && P.mean > 0 && P.t != null && P.t >= crit, bad: enough && !(P.mean > 0) };
}
export const pk = p => ({ n: p.n, B: p.B, mean: p.mean, t: p.t });
// 앞뒤 절반 (날짜 평균의 앞 절반 · 뒤 절반 평균): 한쪽 날짜에만 몰린 우연을 거름 (v168 감사관과 같은 생각)
export function halves(P) {
  const ms = (P?.days || []).map(x => x.m).filter(fin), h = Math.floor(ms.length / 2), avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  return ms.length >= 2 ? [rnd(avg(ms.slice(0, h)), 3), rnd(avg(ms.slice(h)), 3)] : [null, null];
}
