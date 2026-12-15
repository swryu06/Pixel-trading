// 거래 일지 · 예측 채점 · 교훈 메모리
import { load, save, append } from './store.js';

export const trades = () => load('journal', []);
export const preds = () => load('preds', []);
export const lessons = () => load('lessons', []);

export function logTrade(t) { append('journal', t, 1000); }
export function addLesson(l) { append('lessons', l, 200); }

export function recordPrediction(p) { append('preds', { ...p, ret: null, hit: null }, 1500); }

// 비슷한 상황의 교훈 3개: 같은 코인 우선, 그다음 태그가 겹치는 것
export function recall(market, tags = []) {
  const all = lessons();
  const sc = l => (l.market === market ? 2 : 0) + (l.tags || []).filter(t => tags.includes(t)).length;
  return all.map((l, i) => ({ l, s: sc(l), i })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || b.i - a.i).slice(0, 3).map(x => x.l);
}

const kstDate = s => new Date(s.replace(' ', 'T') + '+09:00');

// horizonH 시간이 지난 예측을 실제 가격으로 채점
export async function scorePredictions(api, cfg, now = Date.now()) {
  const ps = preds();
  const due = ps.filter(p => p.ret == null && now - Date.parse(p.at) >= p.horizonH * 3600e3);
  if (!due.length) return 0;
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const byM = {};
  for (const p of due) (byM[p.market] ||= []).push(p);
  let n = 0;
  for (const [m, list] of Object.entries(byM)) {
    let cs;
    try { cs = await api.candles(m, 60, 200); } catch { continue; }
    for (const p of list) {
      const t = Date.parse(p.at) + p.horizonH * 3600e3;
      const c = cs.find(k => kstDate(k.candle_date_time_kst).getTime() >= t - 3600e3 + 1);
      if (!c) { if (now - t > 8 * 86400e3) { p.ret = 0; p.hit = null; p.expired = true; } continue; }
      p.ret = +((+c.trade_price / p.price - 1) * 100).toFixed(2);
      p.hit = p.verdict === 'BUY' ? p.ret > rt : p.verdict === 'AVOID' ? p.ret < 0 : null;
      n++;
    }
  }
  save('preds', ps);
  return n;
}

export function stats(mode) {
  const ts = trades().filter(t => t.mode === mode);
  const wins = ts.filter(t => t.pnl > 0), loss = ts.filter(t => t.pnl <= 0);
  const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -loss.reduce((s, t) => s + t.pnl, 0);
  let eq = 0, peak = 0, mdd = 0;
  for (const t of ts) { eq += t.pnl; peak = Math.max(peak, eq); mdd = Math.min(mdd, eq - peak); }
  const ps = preds().filter(p => p.ret != null && !p.expired);
  const avg = a => a.length ? +(a.reduce((s, p) => s + p.ret, 0) / a.length).toFixed(2) : null;
  const buys = ps.filter(p => p.verdict === 'BUY'), avoid = ps.filter(p => p.verdict === 'AVOID');
  const bucket = (lo, hi) => { const b = buys.filter(p => p.conf >= lo && p.conf < hi); return { n: b.length, hit: b.length ? Math.round(b.filter(p => p.hit).length / b.length * 100) : null }; };
  return {
    n: ts.length, winRate: ts.length ? Math.round(wins.length / ts.length * 100) : null,
    pnl: Math.round(gw - gl), pf: gl ? +(gw / gl).toFixed(2) : (gw ? Infinity : null), mdd: Math.round(mdd),
    preds: ps.length, avgAll: avg(ps), avgBuy: avg(buys), avgAvoid: avg(avoid),
    calib: { low: bucket(0, 65), mid: bucket(65, 80), high: bucket(80, 101) },
  };
}
