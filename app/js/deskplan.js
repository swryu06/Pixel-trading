// 🗺 v218 매일 아침 작전 (유진 · 코드 · AI 0원 · 새 요청 0: 데스크가 받아 둔 5분봉 600개 · 없으면 5분봉 캐시)
//  한국 09:00 (또는 그 뒤 처음 켤 때) 데스크 코인마다 오늘 작전: 어제(09시~09시) 고가·저가·종가 · 피벗 P/S1/R1/S2/R2
//   · 어제 VWAP · 거래량 매물대 POC·가치 구간(70% · 5분봉) · 📓 노트의 지지/저항 자리 · 코인이 바뀌면 그 코인만 다시
//  쓰임 (그림자 → 증명 뒤만 · 🔬 deskdeep 이 증명): A 가족 '계획 가격 도착' · 목표를 가까운 저항 아래로
//  🪤 미리 깔아 두는 지정가(계획 가격 매수)는 그림자만: 실제 주문은 절대 안 냄 (따로 대표님 승인 전까지)
//   · 계획 가격 아래로 체결이 찍히면 사진 것으로 · 그 뒤 데스크와 같은 손절·본전·목표·30분 청산 · 비용 뺀 결과 기록
import { load, save } from './store.js';
import { shStep, DK } from './desk.js';
import { costOf } from './slippage.js';
import { noteLoad } from './desknote.js';

const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const PL = Object.freeze({
  hour: 9, bins: 50, va: 0.7, near: 0.25, restMax: 3, restN: 3, restGap: 0.2, capMargin: 0.1, capMinK: 0.8,
  minBars: 200, sMin: 0.3, sMax: 1.2, key: 'deskPlan', keep: 400, restCap: 90,
});
export const PL_KO = Object.freeze({ H: '어제 고가', L: '어제 저가', C: '어제 종가', P: '피벗', S1: 'S1', R1: 'R1', S2: 'S2', R2: 'R2', VW: '어제 VWAP', POC: 'POC', VAL: '가치 아래', VAH: '가치 위', ZS: '📓 지지', ZR: '📓 저항' });

// 오늘 작전 날의 시작 (한국 09:00 · 09시 전이면 어제 09시)
export function planDay(now = Date.now()) {
  const k = now + 9 * 3600e3, d0 = Math.floor(k / 86400e3) * 86400e3 - 9 * 3600e3, nine = d0 + PL.hour * 3600e3;
  return now >= nine ? nine : nine - 86400e3;
}
const dayKey = d0 => new Date(d0 + 9 * 3600e3).toISOString().slice(0, 10);

// 작전 (순수): S5 = 5분봉 열 (t 봉 시작 분) · 어제 = [오늘 09시 − 24시간, 오늘 09시) 닫힌 봉만 · zones = 📓 { sup, res }
export function planOf(S5, now = Date.now(), zones = null) {
  const d0 = planDay(now), a = (d0 - 86400e3) / 60e3, b = d0 / 60e3;
  if (!S5?.n) return null;
  const idx = []; for (let i = 0; i < S5.n; i++) if (S5.t[i] >= a && S5.t[i] + (S5.u || 5) <= b && S5.h[i] > 0 && S5.l[i] > 0) idx.push(i);
  if (idx.length < PL.minBars) return null;
  if (S5.t[idx.at(-1)] + (S5.u || 5) !== b) return null; // 🔧 v218 검사: 어제 마지막 봉(08:55)이 아직 없으면 안 만듦 (5분 뒤 다시)
  let H = -Infinity, L = Infinity, pv = 0, qq = 0; const O = S5.o[idx[0]], C = S5.c[idx.at(-1)];
  for (const i of idx) { H = Math.max(H, S5.h[i]); L = Math.min(L, S5.l[i]); const tp = (S5.h[i] + S5.l[i] + S5.c[i]) / 3, q = tp > 0 ? (S5.v[i] || 0) / tp : 0; pv += tp * q; qq += q; }
  const P = (H + L + C) / 3, out = { day: dayKey(d0), d0, at: now, O, H, L, C, P, S1: 2 * P - H, R1: 2 * P - L, S2: P - (H - L), R2: P + (H - L), VW: qq > 0 ? pv / qq : null, POC: null, VAL: null, VAH: null };
  // 매물대: 50칸 · 봉 거래량을 고가~저가 칸에 고르게
  if (H > L) {
    const B = PL.bins, w = (H - L) / B, vp = new Float64Array(B);
    for (const i of idx) {
      const tp = (S5.h[i] + S5.l[i] + S5.c[i]) / 3, q = tp > 0 ? (S5.v[i] || 0) / tp : 0; if (!(q > 0)) continue;
      const k0 = clamp(Math.floor((S5.l[i] - L) / w), 0, B - 1), k1 = clamp(Math.floor((S5.h[i] - L) / w), 0, B - 1);
      for (let k = k0; k <= k1; k++) vp[k] += q / (k1 - k0 + 1);
    }
    let poc = 0; for (let k = 1; k < B; k++) if (vp[k] > vp[poc]) poc = k;
    const tot = vp.reduce((s, x) => s + x, 0);
    if (tot > 0) {
      let lo = poc, hi = poc, acc = vp[poc];
      while (acc < PL.va * tot && (lo > 0 || hi < B - 1)) { const dn = lo > 0 ? vp[lo - 1] : -1, up = hi < B - 1 ? vp[hi + 1] : -1; if (up >= dn) acc += vp[++hi]; else acc += vp[--lo]; }
      out.POC = L + (poc + 0.5) * w; out.VAL = L + lo * w; out.VAH = L + (hi + 1) * w;
    }
  }
  const lv = [];
  for (const k of ['H', 'L', 'C', 'P', 'S1', 'R1', 'S2', 'R2', 'VW', 'POC', 'VAL', 'VAH']) if (out[k] > 0) lv.push({ k, p: +(+out[k]).toPrecision(7) });
  for (const z of zones?.sup || []) if (z?.p > 0) lv.push({ k: 'ZS', p: z.p, n: z.n });
  for (const z of zones?.res || []) if (z?.p > 0) lv.push({ k: 'ZR', p: z.p, n: z.n });
  out.lv = lv.sort((x, y) => x.p - y.p);
  for (const k of ['O', 'H', 'L', 'C', 'P', 'S1', 'R1', 'S2', 'R2', 'VW', 'POC', 'VAL', 'VAH']) if (fin(out[k])) out[k] = +(+out[k]).toPrecision(7);
  return out;
}
// 계획 가격 도착: 지지 쪽 자리(어제 고가·저항 말고) 바로 위 0~0.25% → { k, p } | null
const SUPK = new Set(['L', 'C', 'P', 'S1', 'S2', 'VW', 'POC', 'VAL', 'ZS']);
export function planSpot(plan, px, near = PL.near) {
  if (!plan?.lv || !(px > 0)) return null;
  let best = null; for (const x of plan.lv) if (SUPK.has(x.k) && px >= x.p && px <= x.p * (1 + near / 100) && (!best || x.p > best.p)) best = x;
  return best;
}
// 목표를 가까운 저항 아래로: 저항(위 자리)이 목표 안에 있으면 저항 −0.1% 까지 · 너무 짧아지면(손절×0.8 · 비용×1.5 아래) 안 바꿈 → 새 목표 % | null
export function planCap(plan, entry, tg, s, rt = 0.2) {
  if (!plan?.lv || !(entry > 0) || !(tg > 0)) return null;
  const up = plan.lv.filter(x => x.p > entry * 1.0005 && (x.p / entry - 1) * 100 < tg).sort((a, b) => a.p - b.p)[0];
  if (!up) return null;
  const t2 = r3((up.p * (1 - PL.capMargin / 100) / entry - 1) * 100);
  if (!(t2 >= Math.max((s || 0) * PL.capMinK, rt * 1.5))) return null;
  return t2 < tg ? { tg: t2, k: up.k, p: up.p } : null;
}
// 미리 깔 지정가 (그림자): 지금 값 아래 3% 안 지지 자리 · 서로 0.2%↑ 떨어진 것 · 가까운 3개
export function restLevels(plan, px, P = PL) {
  if (!plan?.lv || !(px > 0)) return [];
  const xs = plan.lv.filter(x => SUPK.has(x.k) && x.p < px * (1 - 0.05 / 100) && x.p >= px * (1 - P.restMax / 100)).sort((a, b) => b.p - a.p), out = [];
  for (const x of xs) { if (out.some(y => Math.abs(y.p / x.p - 1) * 100 < P.restGap)) continue; out.push(x); if (out.length >= P.restN) break; }
  return out;
}
// 그림자 지정가 한 걸음 (순수): r { st:'rest'|'open'|'done', p, s, tg } · lo = 이번 초 가장 낮은 체결 · 그 뒤는 데스크 그림자와 같은 shStep
export function restStep(r, { px, lo = px, hi = px, now = Date.now(), rt = 0.2 } = {}) {
  if (!r || r.st === 'done') return r;
  if (r.st === 'rest') {
    // 🔧 v218 검사: 데스크처럼 계획 가격 '아래로' 체결이 찍혀야 사짐 (닿기만 하면 안 셈)
    if (fin(lo) && lo < r.p) { r.st = 'open'; r.e = r.p; r.oAt = now; r.fill = 1; r.sp = r.e * (1 - r.s / 100); r.tp = r.e * (1 + r.tg / 100); r.arm = r.e * (1 + DK.beR * r.s / 100); }
    return r; // 사진 그 초에는 손절·목표를 안 봄
  }
  return shStep(r, { px, lo, hi, now, rt });
}
export function planStats(rows = []) {
  const R = (rows || []).filter(r => fin(r?.net)), n = R.length;
  return { n, m: n ? r3(R.reduce((a, r) => a + r.net, 0) / n) : null, w: n ? r3(R.filter(r => r.win).length / n) : null };
}
export function plLoad() { try { const v = load(PL.key, null); return v && typeof v === 'object' && v.p ? v : { p: {}, rest: [], rows: [], cnt: {} }; } catch { return { p: {}, rest: [], rows: [], cnt: {} }; } }
export function plSave(v) { try { v.rows = (v.rows || []).slice(-PL.keep); v.rest = (v.rest || []).slice(-PL.restCap); save(PL.key, v); } catch { /* 기록만 */ } return v; }

export const methods = {
  planAll() { return (this.dpP ||= plLoad()); },
  planGet(m, now = Date.now()) { const p = this.planAll().p?.[m]; return p && p.d0 === planDay(now) ? p : null; },
  planSpotOf(m, px, now = Date.now()) { return planSpot(this.planGet(m, now), px); },
  planCapOf(m, entry, tg, s, rt, now = Date.now()) { return planCap(this.planGet(m, now), entry, tg, s, rt); },
  // 5초 틱에서: 오늘 작전이 없는 데스크 코인 하나씩 (요청 0 · 받아 둔 5분봉)
  async planSlow(now = Date.now()) {
    const V = this.planAll(), d0 = planDay(now), all = this.deskAll ? this.deskAll() : this.deskS().coins;
    let ch = false;
    for (const m of Object.keys(V.p || {})) if (!all.includes(m) || V.p[m].d0 !== d0) { delete V.p[m]; ch = true; }
    // 지난 날 · 빠진 코인의 깔린 지정가는 거둠 (안 사진 것으로 셈)
    const keep = []; for (const r of V.rest || []) { if (r.st === 'rest' && (r.d0 !== d0 || !all.includes(r.m))) { ch = true; continue; } keep.push(r); } V.rest = keep;
    const m = all.find(c => !V.p[c] && !(now - (this.dpPTry?.[c] || 0) < 5 * 60e3));
    if (m) {
      (this.dpPTry ||= {})[m] = now;
      let S = this.dkBars?.[m]?.[5]?.S || null;
      if (!(S?.n >= PL.minBars)) { try { S = this.yrCache?.load ? await this.yrCache.load(m, 5, now, false) : S; } catch { /* 있는 것 */ } }
      let z = null; try { z = (this.noteGet ? this.noteGet(m) : noteLoad()[m]) || null; } catch { z = null; }
      const p = planOf(S, now, z);
      if (p) {
        V.p[m] = p; ch = true;
        const px = this.prices?.[m], pf = this.deskS().prof?.[m] || {}, atr = pf.atrPct > 0 ? pf.atrPct : 0.5;
        const s = r3(clamp((pf.sK || 1) * atr, PL.sMin, PL.sMax));
        if (px > 0) for (const x of restLevels(p, px)) {
          if ((V.rest || []).length >= PL.restCap) break; // 🔧 v218 검사: 상한 차면 더 안 깖 (기록 없이 버리지 않게 · 🎯 v226.24 고침: 60 → 90 = 코인 15 × 6)
          let tg = r3((pf.tK || 2) * atr); const cp = planCap(p, x.p, tg, s, costOf(m, this.cfg, { book: false })); if (cp) tg = cp.tg;
          V.rest.push({ m, k: x.k, p: x.p, at: now, d0, s, tg, st: 'rest', nw: 1 }); const c = ((V.cnt ||= {})[p.day] ||= { put: 0, fill: 0 }); c.put++;
        }
      }
    }
    for (const k of Object.keys(V.cnt || {}).sort().slice(0, -14)) delete V.cnt[k];
    if (ch && !this.deskRO?.()) plSave(V);
    return m || null;
  },
  // 1초 시계에서 (deskFast · dkPx 를 다음 초로 돌리기 전): 그림자 지정가 걸음 · 실제 주문 없음
  planTick(now = Date.now()) {
    const V = this.planAll(); if (!V.rest?.length) return 0;
    let ch = false;
    for (const r of V.rest) {
      if (r.nw) { delete r.nw; continue; } // 🔧 v218 검사: 깐 그 초는 안 봄 (깔기 전 체결로 사지지 않게)
      const px = this.prices?.[r.m]; if (!(px > 0)) continue;
      const q = this.dkPx?.[r.m], was = r.st;
      restStep(r, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: costOf(r.m, this.cfg, { book: false }) });
      if (r.st !== was) { ch = true; if (r.st === 'open') { const c = ((V.cnt ||= {})[new Date(r.d0 + 9 * 3600e3).toISOString().slice(0, 10)] ||= { put: 0, fill: 0 }); c.fill++; } }
    }
    const done = V.rest.filter(r => r.st === 'done');
    if (done.length) { V.rest = V.rest.filter(r => r.st !== 'done'); for (const r of done) if (fin(r.net)) V.rows.push({ t: r.oAt, m: r.m, k: r.k, net: r.net, win: r.win || 0 }); }
    if (ch) this.dpPDirty = true;
    if (this.dpPDirty && !this.deskRO?.() && now - (this.dpPSaved || 0) >= 30e3) { this.dpPSaved = now; this.dpPDirty = false; plSave(V); }
    return done.length;
  },
};
