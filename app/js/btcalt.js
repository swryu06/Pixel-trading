// 🚀 v204 BTC 급등 → 알트 묶음 (그림자만 · 실전 안 삼 · AI 0원)
//  ① 알트마다 BTC 에 얼마나 같이 움직이나(베타)·한 박자 늦게 따라오나(지연)를 5분봉으로 잼 (지수 가중 · 반감 15일 ≈ 30일 기록)
//     2분마다 2개 코인씩 5분봉 200개 (BTC 는 5분에 한 번) · 이미 본 봉은 다시 안 셈
//  ② BTC 가 1분 시세로 5분 +0.8%↑ 이면 (30분에 한 번): 베타 1↑ 알트 중 아직 덜 따라온(기대 − 실제 ≥ 0.3%) 2개를 '반 크기로 샀다면' 기록
//  ③ 65분 뒤 1분봉으로 실전 스캘핑 계획(손절 · 목표 · 20분 점검 · 추적 · 60분)대로 채점 (왕복 비용 뺌)
//  ④ 증명: 채점 30줄↑ · 평균 > 0 · 평균 > 표준오차(1 SE) → 📋 기록에 '제안' (실전은 대표님이 정함 · 자동으로 안 켬)
import { normCandles } from './ta.js';
import { roundTripPct } from './risk.js';
import { SCALP, scalpPlan, scalpTrail, isScalp } from './sim.js';
import { isStable } from './market.js';
import { kstTo } from './entry.js';
import * as S from './store.js';
import { verdict } from './robust.js'; // 🧪 v207 운 거르기

export const BA = Object.freeze({ halfDays: 15, barMs: 5 * 60e3, btcPct: 0.8, winMs: 5 * 60e3, coolMs: 30 * 60e3, minBeta: 1, minGap: 0.3, top: 2, minBars: 100, size: 0.5,
  updMs: 120e3, updN: 2, gradeMin: 65, perGrade: 3, minN: 30, keepRows: 300, key: 'btcAlt' });
export const baOn = cfg => !!cfg && cfg.btcAlt !== 'off' && isScalp(cfg);
const fin = Number.isFinite;
const r3 = x => Math.round(x * 1000) / 1000;
const r2 = x => Math.round(x * 100) / 100;

// 지수 가중 합 갱신: st { sxx, sx0y, sx1y, sw, last, atr } · btc/alt 5분봉(오름차순 · t 같은 것끼리)
export function baUpdate(st, btc, alt, P = BA) {
  const s = { sxx: 0, sx0y: 0, sx1y: 0, sw: 0, last: '', ...(st || {}) };
  const bm = new Map(btc.map((b, i) => [b.t, i]));
  const lam = Math.pow(0.5, 1 / (P.halfDays * 288)); // 5분봉 하나마다 줄어드는 무게
  for (let i = 1; i < alt.length; i++) {
    const a = alt[i], ap = alt[i - 1]; if (!(a.t > s.last)) continue;
    const j = bm.get(a.t); if (j == null || j < 2 || bm.get(ap.t) !== j - 1) continue;
    const x0 = (btc[j].close / btc[j - 1].close - 1) * 100, x1 = (btc[j - 1].close / btc[j - 2].close - 1) * 100, y = (a.close / ap.close - 1) * 100;
    if (![x0, x1, y].every(fin)) continue;
    s.sxx = s.sxx * lam + x0 * x0; s.sx0y = s.sx0y * lam + x0 * y; s.sx1y = s.sx1y * lam + x1 * y; s.sw = s.sw * lam + 1; s.last = a.t;
  }
  const tr = alt.slice(-15).map(b => (b.high - b.low) / b.close * 100).filter(fin);
  if (tr.length) s.atr = r3(tr.reduce((x, y) => x + y, 0) / tr.length);
  return s;
}
export const baBeta = s => (s && s.sxx > 0 ? { beta: r2(s.sx0y / s.sxx), lag: r2(s.sx1y / s.sxx), n: Math.round(s.sw) } : null);
// BTC 5분 등락 (1분 전체 시세 기록)
export function btc5(polls, now = Date.now(), P = BA) {
  const last = polls?.at?.(-1); if (!last || now - last.at > 3 * 60e3 || !(last.px?.['KRW-BTC'] > 0)) return null;
  const prev = [...polls].reverse().find(x => last.at - x.at >= P.winMs - 30e3 && x.px?.['KRW-BTC'] > 0);
  if (!prev || last.at - prev.at > P.winMs + 90e3) return null;
  return { btc: r2((last.px['KRW-BTC'] / prev.px['KRW-BTC'] - 1) * 100), last, prev };
}
// 급등이면 덜 따라온 고베타 알트 2개 → [{ m, px, beta, lag, gap, alt5 }]
export function baPick(stats, w, P = BA) {
  if (!w || !(w.btc >= P.btcPct)) return [];
  const out = [];
  for (const [m, s] of Object.entries(stats || {})) {
    const b = baBeta(s); if (!b || b.n < P.minBars || b.beta < P.minBeta) continue;
    const p = w.last.px?.[m], q = w.prev.px?.[m]; if (!(p > 0) || !(q > 0)) continue;
    const alt5 = r2((p / q - 1) * 100), gap = r2(b.beta * w.btc - alt5);
    if (gap < P.minGap) continue;
    out.push({ m, px: p, beta: b.beta, lag: b.lag, gap, alt5, atr: s.atr ?? null, score: gap * (1 + Math.max(0, b.lag)) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, P.top);
}
// 1분봉 채점: 실전 스캘핑 계획대로 → 비용 뺀 %
export function baGrade(bars, entry, atrPct, rt, at) {
  const pl = scalpPlan(atrPct || 0.4, rt), stop = entry * (1 - pl.stopPct / 100), tgt = entry * (1 + pl.targetPct / 100);
  const xs = (bars || []).filter(b => Date.parse(b.t + '+09:00') >= at); // 🔧 v204 검사: 산 시각 뒤에 시작한 봉만 (산 전 가격이 섞이지 않게)
  if (xs.length < 20) return null;
  let peak = entry, checked = false, trail = null, out = null;
  for (let i = 0; i < xs.length; i++) {
    const b = xs[i], min = i + 1;
    if (b.low <= (trail ?? stop)) { out = trail ?? stop; break; }
    if (b.high >= tgt) { out = tgt; break; }
    peak = Math.max(peak, b.high);
    if (!checked && min >= SCALP.checkMin) { if (b.close < entry * (1 + SCALP.keepPct / 100)) { out = b.close; break; } checked = true; }
    if (checked) trail = Math.max(trail ?? stop, peak * (1 - scalpTrail(pl.stopPct) / 100));
    if (min >= SCALP.maxMin) { out = b.close; break; }
  }
  if (out == null) return null;
  return r3((out / entry - 1) * 100 - rt);
}
// 증명: { n, mean, se, ok }
export function baProof(rows, P = BA) {
  const xs = (rows || []).map(r => r.net).filter(fin), n = xs.length;
  if (!n) return { n: 0, mean: null, se: null, ok: false };
  const m = xs.reduce((s, x) => s + x, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : 0, se = n > 1 ? sd / Math.sqrt(n) : null;
  return { n, mean: r3(m), se: se == null ? null : r3(se), ok: n >= P.minN && m > 0 && se != null && m > se };
}
// 🧪 v207 운 거르기: 앞학습·뒤시험 + 이웃값(덜 따라온 폭 0.3% → 0.33·0.36% · 베타 1 → 1.1·1.2 로 같은 줄을 다시 골라 봄)
export function baRobust(rows, P = BA) {
  const g = (rows || []).filter(r => fin(r?.net) && fin(r?.at)), mean = xs => (xs.length ? xs.reduce((s, r) => s + r.net, 0) / xs.length : null);
  const sub = f => { const xs = g.filter(f); return { m: mean(xs), n: xs.length }; };
  const nb = [sub(r => r.gap >= P.minGap * 1.1), sub(r => r.gap >= P.minGap * 1.2), sub(r => r.beta >= P.minBeta * 1.1), sub(r => r.beta >= P.minBeta * 1.2)].filter(x => x.n >= 5);
  return verdict(g.map(r => ({ t: r.at, net: r.net })), { nb: nb.length >= 4 ? nb : null, center: mean(g), embargoMs: 65 * 60e3 });
}
export function baLoad() {
  let g; try { g = S.load(BA.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = { stats: {}, rows: [], said: 0 };
  g.stats ||= {}; g.rows = Array.isArray(g.rows) ? g.rows : [];
  return g;
}
export function baBoardText(g, cfg = {}) {
  if (!baOn(cfg)) return '🚀 BTC 급등 → 알트 묶음 (그림자): 꺼짐';
  const pf = baProof(g?.rows), rv = (() => { try { return baRobust(g?.rows); } catch { return null; } })(), wait = (g?.rows || []).filter(r => r.net == null && !r.x).length;
  return `🚀 BTC 급등 → 알트 묶음 (그림자만 · 실전 안 삼): 기록 ${(g?.rows || []).length}줄 (채점 ${pf.n} · 대기 ${wait}) · 베타 잰 코인 ${Object.keys(g?.stats || {}).length}개${pf.n ? ` · 평균 ${pf.mean > 0 ? '+' : ''}${pf.mean}% (±${pf.se ?? '—'})` : ''}${rv?.badge ? ` · ${rv.badge}` : ''}${pf.ok && rv?.st !== 'fail' ? ' · ✅ 증명됨 → 실전 켜기 제안 (대표님이 정함)' : ` · 증명 전 (${BA.minN}줄↑ · 평균 > 1 SE)`}`;
}

export const methods = {
  baG() { return (this.baSt ||= baLoad()); },
  baSave() { try { S.save(BA.key, this.baSt); } catch { /* 기록만 */ } },
  // tick 에서 (기다리지 않음): 베타 재기 · 급등 기록 · 채점
  baTick(now = Date.now()) {
    if (!baOn(this.cfg) || this.baBusy) return null;
    this.baBusy = true;
    return this.baRun(now).catch(() => null).finally(() => { this.baBusy = false; });
  },
  async baRun(now = Date.now()) {
    const g = this.baG();
    // ② 급등 기록 (요청 0)
    const w = btc5(this.polls, now);
    if (w && w.btc >= BA.btcPct && now - (this.baLast || 0) >= BA.coolMs) {
      const held = new Set(this.st.positions.map(p => p.market));
      const pk = baPick(Object.fromEntries(Object.entries(g.stats).filter(([m]) => !held.has(m))), w);
      if (pk.length) {
        this.baLast = now;
        for (const x of pk) g.rows.push({ at: now, m: x.m, px: x.px, btc: w.btc, beta: x.beta, lag: x.lag, gap: x.gap, atr: x.atr, k: BA.size, net: null });
        if (g.rows.length > BA.keepRows) g.rows.splice(0, g.rows.length - BA.keepRows);
        this.log?.(`🚀 BTC 5분 +${w.btc}% → 덜 따라온 고베타 알트 ${pk.map(x => `${this.names?.[x.m] || x.m.slice(4)}(베타 ${x.beta} · ${x.gap}% 뒤처짐)`).join(', ')} 반 크기로 샀다면 기록 (그림자만)`);
      }
    }
    // ① 베타 재기 (2분마다 2개)
    if (now - (this.baUpd || 0) >= BA.updMs) {
      this.baUpd = now;
      if (!this.baBtc || now - this.baBtc.at > 5 * 60e3) this.baBtc = { at: now, bars: normCandles(await this.api.candles('KRW-BTC', 5, 200)) };
      const list = [...new Set((this.st.watch?.coins || []).map(c => c.m))].filter(m => m && m !== 'KRW-BTC' && !isStable(m));
      const order = list.sort((a, b) => ((g.stats[a]?.at || 0) - (g.stats[b]?.at || 0))).slice(0, BA.updN);
      for (const m of order) { try { g.stats[m] = { ...baUpdate(g.stats[m], this.baBtc.bars, normCandles(await this.api.candles(m, 5, 200))), at: now }; } catch { /* 다음에 */ } }
      const keys = Object.keys(g.stats); if (keys.length > 120) for (const k of keys.sort((a, b) => g.stats[a].at - g.stats[b].at).slice(0, keys.length - 120)) delete g.stats[k];
    }
    // ③ 채점 (65분 지난 것 3개)
    const rt = roundTripPct(this.cfg);
    for (const r of g.rows.filter(r => r.net == null && !r.x && now - r.at >= BA.gradeMin * 60e3).slice(0, BA.perGrade)) {
      try { const v = baGrade(normCandles(await this.api.candles(r.m, 1, 200, kstTo(Math.min(now, r.at + 130 * 60e3)))).sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)), r.px, r.atr, rt, r.at); if (v == null) r.x = (r.x || 0) + 1; else r.net = v; } catch { r.x = (r.x || 0) + 1; }
    }
    const pf = baProof(g.rows); // 🧪 v207 아래 제안은 운 거르기(baRobust)에 걸리면 안 함
    if (pf.ok && !g.said && baRobust(g.rows).st !== 'fail') { g.said = now; this.ui?.say?.('SIM', `🚀 BTC 급등 → 알트 묶음 그림자 ${pf.n}줄이 비용 빼고 평균 +${pf.mean}% (1 SE ${pf.se}%) 로 증명됐어요. 실전으로 켤지는 대표님이 정해 주세요 (자동으로 안 켬).`); }
    this.baSave();
    return pf;
  },
};
