// 🛡 v176 검사: 보호 장치 자동 풀기 증명 (코드 · AI 0원). 풀면 막던 매수가 다시 생겨서 "더 사게 하는 장치"라 📋 전체 기준으로 묶음
//  예전: 최근 유령 60건 t > 0 이면 15분마다 바로 풂 (운으로 열리기 가장 쉬운 문)
//  지금: 유령을 한국 날짜로 묶은 날짜 평균 · 날짜 minDays↑ · 유령 minN↑ · 평균 + · t ≥ riskCrit(날짜, 자기 기준, 규칙 4개) · 새 날짜로 2번 연속 → 풂
//   · 풀린 뒤: 예전처럼 최근 유령 t < 0 이면 다시 켬 + 시험 기간 (풀린 뒤 처음 20일 날짜 평균이 + 아니면 다시 켬)
//   · 다시 켠 뒤엔 그 뒤 유령으로만 다시 증명 (같은 자료로 또 풀리지 않게)
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)
import { riskCrit, probFail, probWin } from './famcrit.js';
import { tCrit } from './numbers.js';
import { setProtStep } from './journal.js';

export const PROTG = { minDays: 8, minN: 30, p: 0.003, tMin: 2, looks: 2, m: 4 };
const fin = Number.isFinite;
export const kstDayOf = ms => (fin(+ms) ? new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
export const protBase = B => Math.max(PROTG.tMin, (B >= 2 ? tCrit(PROTG.p, B - 1) : null) ?? 99);
const r2 = v => (v == null || !fin(+v) ? null : +(+v).toFixed(2));
// 날짜 평균 → { B 날짜, n 유령, mean(날짜 평균의 평균), t }
export function protDays(gs) {
  const by = new Map();
  for (const g of gs || []) { if (!fin(g?.pct)) continue; const d = kstDayOf(g.at); if (!d) continue; const o = by.get(d) || []; o.push(g.pct); by.set(d, o); }
  const ms = [...by.values()].map(xs => xs.reduce((s, x) => s + x, 0) / xs.length), B = ms.length, n = [...by.values()].reduce((s, xs) => s + xs.length, 0);
  const mean = B ? ms.reduce((s, x) => s + x, 0) / B : null, v = B > 1 ? ms.reduce((s, x) => s + (x - mean) ** 2, 0) / (B - 1) : 0;
  return { B, n, mean, t: B > 1 && v > 0 ? mean / Math.sqrt(v / B) : null };
}
// 규칙 하나 (순수): s0 저장값 · gs 이 규칙·이 모드의 채점된 유령 (시각 순) · xs 최근 PROT.recent 건 % → { s, change: null | { off, why } }
export function protStep(s0, gs, xs, now = Date.now(), tOf = null, minN = PROTG.minN) {
  const s = { off: false, up: 0, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, today = kstDayOf(now);
  let change = null;
  if (s.off) {
    const post = probWin((gs || []).filter(g => g.at > (s.at || 0)), g => kstDayOf(g.at)), P = protDays(post);
    s.pB = P.B; s.pm = r2(P.mean);
    if (xs.length >= minN && tOf && tOf(xs) < 0) change = { off: false, why: 't' };
    else if (probFail(P.B, P.mean)) change = { off: false, why: 'prob' };
  } else {
    if (s.seen === today) return { s, change: null }; // 하루 한 번만 봄 (15분마다 다시 봐서 운으로 넘던 것)
    const D = protDays((gs || []).filter(g => g.at > (s.from || 0))), crit = riskCrit(D.B, protBase, PROTG.m);
    const ok = D.B >= PROTG.minDays && D.n >= minN && D.mean > 0 && D.t != null && D.t >= crit;
    s.seen = today; s.up = ok ? (s.up || 0) + 1 : 0;
    s.chk = { day: today, B: D.B, n: D.n, m: r2(D.mean), t: r2(D.t), crit: r2(crit), ok };
    if (s.up >= PROTG.looks && refOk('protRel', { t: D.t, df: D.B - 1, n: D.n, days: D.B }, { ko: '🛡 보호 장치 풀기', now })) change = { off: true, why: 'proof' };
  }
  if (change) Object.assign(s, { off: change.off, at: now, up: 0, ...(change.off ? {} : { from: now }) });
  return { s, change };
}
setProtStep(protStep); // journal.protState 가 이 증명을 씀 (engine → levers → 여기)
