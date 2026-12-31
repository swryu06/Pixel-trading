// ⏱ v228.227 시간봉 모아 보기 (빗썸 공개 봉 · 주문 없음 · AI 0원): 마감된 봉만 돌려주고, 새 봉이 마감될 때까지 다시 안 받음
import { normCandles } from './ta.js';
export const MT = Object.freeze({ padMs: 5e3, retryMs: 30e3, max: 240 });
const MEM = new Map();
export const mtMs = b => (Number.isFinite(b?.at) ? b.at : Date.parse(String(b?.t).slice(0, 19) + '+09:00'));
export const mtReset = () => MEM.clear();
// 순수: 마감된 봉 · 진행 중인 봉 나누기 (u 분)
export function mtSplit(bars, u, now = Date.now()) {
  const xs = (bars || []).map(b => ({ at: mtMs(b), o: +b.open, h: +b.high, l: +b.low, c: +b.close, v: +b.volume })).filter(b => b.at > 0 && b.c > 0).sort((a, b) => a.at - b.at);
  return { done: xs.filter(b => b.at + u * 60e3 <= now), cur: xs.find(b => b.at <= now && now < b.at + u * 60e3) || null };
}
export async function mtGet(api, m, u, n = 200, now = Date.now(), fresh = false) {
  const k = `${m}|${u}`, a = MEM.get(k);
  if (a && !fresh && now >= a.at && now < (a.err ? a.at + MT.retryMs : Math.max(a.next, a.at + MT.retryMs))) return a.v;
  let v = null, err = 0;
  try { v = mtSplit(normCandles((await api.candles(m, u, n)) || []), u, now); if (!v.done.length) { v = null; err = 1; } } catch { v = null; err = 1; }
  MEM.delete(k); MEM.set(k, { at: now, v, err, next: (Math.floor(now / (u * 60e3)) + 1) * u * 60e3 + MT.padMs });
  while (MEM.size > MT.max) MEM.delete(MEM.keys().next().value);
  return v;
}
// 기다림 상한 (매수 앞에서 부를 때: 늦으면 null)
export const mtSoon = (p, ms) => { let t; return Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => { t = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(t)); };
// 이평선 (chart.js 와 같은 식 · 화면 파일을 매매 쪽에 안 끌어오게 따로)
export function sma(xs, n) {
  const out = []; let sum = 0;
  xs.forEach((x, i) => { sum += x; if (i >= n) sum -= xs[i - n]; out.push(i >= n - 1 ? sum / n : null); });
  return out;
}
export function ema(xs, n) {
  const k = 2 / (n + 1), out = []; let e;
  for (const x of xs) { e = e === undefined ? x : x * k + e * (1 - k); out.push(e); }
  return out;
}
