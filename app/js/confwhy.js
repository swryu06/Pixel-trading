// 🔍 v206 확신도가 깎인 이유 (보여 주기만 · 판단은 그대로)
//  칸마다 문턱에 대한 몫 = 무게 × (칸 점수 − 문턱) ÷ 무게 합 → 다 더하면 (확신도 − 문턱)
//  예: '🎚 62 (문턱 65): 승우 −8 · 합의 −5 · 자리 +6'
//  📋 현황판: 오늘 가장 많이 깎은 칸 (관문을 본 후보마다 가장 크게 깎은 칸 하나를 셈)
import { load, save } from './store.js';

const fin = Number.isFinite;
export const CW = Object.freeze({ key: 'cfWhy', top: 4, days: 7 });
export const CW_KO = Object.freeze({ ev: '기대', win: '승률', str: '자리', cons: '합의', dain: '다인', ace: '승우', ac2: '승우', mtf: '차트' });
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// c: { v, parts: [{ k, s, w }] } · thr → [{ k, ko, d }] (|d| 큰 순 · 반올림 0 은 뺌)
export function confWhy(c, thr) {
  const ps = (c?.parts || []).filter(p => p && fin(p.s) && fin(p.w) && p.w > 0);
  const W = ps.reduce((t, p) => t + p.w, 0);
  if (!(W > 0) || !fin(thr)) return [];
  return ps.map(p => ({ k: p.k, ko: CW_KO[p.k] || p.k, d: Math.round(p.w * (p.s * 100 - thr) / W * 10) / 10 }))
    .filter(x => Math.round(x.d) !== 0).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
}
const sg = d => (d > 0 ? `+${Math.round(d)}` : `−${Math.abs(Math.round(d))}`);
// c.cal: 🎯 눈금으로 옮긴 몫 (관문 값 − 원래 값) → '🎯 눈금 ±d' 칸 (칸 몫 합 = 머리 숫자 − 문턱)
export function whyLine(c, thr, top = CW.top) {
  if (!fin(c?.v) || !fin(thr)) return '';
  const xs = confWhy(c, thr).slice(0, top);
  if (fin(c.cal) && Math.round(c.cal) !== 0) xs.push({ k: 'cal', ko: '🎯 눈금', d: c.cal });
  xs.sort((a, b) => a.d - b.d);
  return `🎚 ${c.v} (문턱 ${thr})${xs.length ? `: ${xs.map(x => `${x.ko} ${sg(x.d)}`).join(' · ')}` : ''}`;
}
// 오늘 기록: 가장 크게 깎은 칸 하나 (깎은 칸이 없으면 안 셈)
export function whyNote(c, thr, now = Date.now()) {
  try {
    const neg = confWhy(c, thr).filter(x => x.d < 0).sort((a, b) => a.d - b.d)[0];
    if (!neg) return null;
    const s = load(CW.key, null), all = s && typeof s === 'object' ? s : {}, d = kday(now);
    const day = all[d] || { n: 0, k: {} }; day.n += 1; day.k[neg.ko] = (day.k[neg.ko] || 0) + 1;
    const keep = Object.keys(all).filter(x => x !== d).sort().slice(-(CW.days - 1));
    save(CW.key, { ...Object.fromEntries(keep.map(x => [x, all[x]])), [d]: day });
    return neg;
  } catch { return null; }
}
export function whyBoard(now = Date.now()) {
  try {
    const day = (load(CW.key, null) || {})[kday(now)];
    if (!day?.n) return '';
    const xs = Object.entries(day.k || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return `🔍 오늘 확신도를 가장 많이 깎은 칸 (${day.n}건): ${xs.map(([k, n]) => `${k} ${n}번`).join(' · ')}`;
  } catch { return ''; }
}
