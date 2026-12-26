// 📓 v218 코인별 개인 노트 (유진 · 코드 · AI 0원 · 새 요청 0: 받아 둔 5분봉 90일 캐시 + 데스크 그림자·실전 결과)
//  코인마다 6시간에 한 번 (1분에 한 코인씩 나눠서): 닫힌 봉만 (지금 시각 뒤 봉은 안 씀)
//   · 잘 오르는/나쁜 시간 (한국 시 · 비용 뺀 데스크 결과 20줄↑면 그걸로 · 아니면 시간마다 평균 1시간 등락) · 시간마다 변동폭
//   · 하루 폭(중간값) · 하루 ATR14 · 지지/저항 자리(1시간 꼭지점 묶음 · 30일 안 3번↑ 닿음 · 반등/밀림 비율)
//   · BTC 베타·상관 (1시간 등락 30일) · 급등 뒤 되돌림 (15분 +2% 뒤 60분 안 중간 되돌림) · 보통 호가 차이
//  결정에는 그림자 → 증명 뒤만 (🔬 deskdeep: 나쁜 시간 피하기 · 지지 근처만 · BTC 약할 때 크기 ½ · 목표를 저항 아래로)
import { load, save } from './store.js';
import { normSpread } from './book.js';
import * as J from './journal.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const kstH = tMin => Math.floor((tMin + 540) / 60) % 24; // 봉 시작(분) → 한국 시
const kstD = tMin => Math.floor((tMin + 540) / 1440);

export const DN = Object.freeze({
  everyMs: 6 * 3600e3, days: 30, band: 0.4, touchMin: 3, swingK: 3, gapBars: 3, look: 6, moveK: 1,
  spike: 2, spikeBars: 3, fadeBars: 12, k: 10, resMin: 20, betaMin: 100, dayBars: 200, key: 'deskNote', keepMs: 7 * 86400e3,
});

// 닫힌 5분봉만 · 최근 30일 (S: 열 · t 는 봉 시작 분) → 같은 모양 열
export function closed5(S, now = Date.now(), days = DN.days) {
  if (!S?.n) return null;
  const nowMin = now / 60e3, from = nowMin - days * 1440, u = S.u || 5; let a = 0, b = S.n;
  while (a < b && S.t[a] < from) a++;
  while (b > a && S.t[b - 1] + u > nowMin) b--;
  if (b <= a) return null;
  const sl = k => S[k].subarray ? S[k].subarray(a, b) : S[k].slice(a, b);
  return { n: b - a, t: sl('t'), o: sl('o'), h: sl('h'), l: sl('l'), c: sl('c'), v: sl('v'), u };
}
// 5분봉 → 1시간봉 (한 시간 10봉↑만 · 시작 분 기준)
export function to1h(S5) {
  const out = { t: [], o: [], h: [], l: [], c: [], v: [] };
  if (!S5?.n) return { n: 0, ...out, u: 60 };
  let k = null, cnt = 0, o = 0, h = 0, l = 0, c = 0, v = 0;
  const flush = () => { if (k != null && cnt >= 10) { out.t.push(k * 60); out.o.push(o); out.h.push(h); out.l.push(l); out.c.push(c); out.v.push(v); } };
  for (let i = 0; i < S5.n; i++) {
    const kk = Math.floor(S5.t[i] / 60);
    if (kk !== k) { flush(); k = kk; cnt = 0; o = S5.o[i]; h = S5.h[i]; l = S5.l[i]; v = 0; }
    cnt++; h = Math.max(h, S5.h[i]); l = Math.min(l, S5.l[i]); c = S5.c[i]; v += S5.v[i] || 0;
  }
  flush();
  return { n: out.t.length, ...out, u: 60 };
}
// 지지/저항 자리: 1시간 꼭지점(앞뒤 3봉) 묶음 → 닿은 횟수(따로 떨어진 닿음) ≥ 3 · 반등(위 +1% 먼저)/밀림 비율
export function zonesOf(H, last, P = DN) {
  if (!H?.n || !(last > 0)) return { sup: [], res: [] };
  const piv = [];
  for (let i = P.swingK; i + P.swingK < H.n; i++) {
    let lo = true, hi = true;
    for (let j = 1; j <= P.swingK; j++) { if (!(H.l[i] < H.l[i - j] && H.l[i] <= H.l[i + j])) lo = false; if (!(H.h[i] > H.h[i - j] && H.h[i] >= H.h[i + j])) hi = false; }
    if (lo) piv.push(H.l[i]); if (hi) piv.push(H.h[i]);
  }
  piv.sort((a, b) => a - b);
  const cl = []; for (const p of piv) { const c = cl.at(-1); if (c && p <= c.m * (1 + P.band / 100)) { c.s += p; c.k++; c.m = c.s / c.k; } else cl.push({ s: p, k: 1, m: p }); }
  const sup = [], res = [];
  for (const c of cl) {
    const z = c.m, lo = z * (1 - P.band / 100), hi = z * (1 + P.band / 100), isSup = z < last;
    let n = 0, good = 0, known = 0, lastJ = -1e9;
    for (let j = 0; j < H.n; j++) {
      if (!(H.l[j] <= hi && H.h[j] >= lo)) continue;
      if (j - lastJ <= P.gapBars) { lastJ = j; continue; }
      lastJ = j; n++;
      for (let q = j + 1; q < Math.min(H.n, j + 1 + P.look); q++) {
        const up = H.c[q] >= z * (1 + P.moveK / 100), dn = H.c[q] <= z * (1 - P.moveK / 100);
        if (up || dn) { known++; if (isSup ? up : dn) good++; break; }
      }
    }
    if (n < P.touchMin) continue;
    const zz = { p: +z.toPrecision(6), n, b: good, br: known ? r2(good / known) : null };
    (isSup ? sup : res).push(zz);
  }
  sup.sort((a, b) => b.p - a.p); res.sort((a, b) => a.p - b.p);
  return { sup: sup.slice(0, 3), res: res.slice(0, 3) };
}
// BTC 베타·상관 (1시간 등락 · 같은 시각만)
export function betaOf(H, B) {
  if (!H?.n || !B?.n) return null;
  const bm = new Map(); for (let i = 1; i < B.n; i++) if (B.t[i] - B.t[i - 1] === 60 && B.c[i - 1] > 0) bm.set(B.t[i], B.c[i] / B.c[i - 1] - 1);
  const xs = [], ys = [];
  for (let i = 1; i < H.n; i++) { if (H.t[i] - H.t[i - 1] !== 60 || !(H.c[i - 1] > 0)) continue; const b = bm.get(H.t[i]); if (b == null) continue; xs.push(b); ys.push(H.c[i] / H.c[i - 1] - 1); }
  if (xs.length < DN.betaMin) return { n: xs.length, beta: null, corr: null };
  const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return { n: xs.length, beta: sxx > 0 ? r2(sxy / sxx) : null, corr: sxx > 0 && syy > 0 ? r2(sxy / Math.sqrt(sxx * syy)) : null };
}
// 급등 뒤 되돌림: 15분(5분봉 3개) +2% ↑ → 다음 60분 저가까지 되돌린 % (겹치지 않게)
export function spikeFade(S5, P = DN) {
  const gs = [];
  if (!S5?.n) return { n: 0, give: null };
  for (let i = P.spikeBars; i + P.fadeBars < S5.n; i++) {
    const b = S5.c[i - P.spikeBars]; if (!(b > 0) || (S5.c[i] / b - 1) * 100 < P.spike) continue;
    let lo = Infinity; for (let j = i + 1; j <= i + P.fadeBars; j++) lo = Math.min(lo, S5.l[j]);
    gs.push(Math.max(0, (S5.c[i] - lo) / S5.c[i] * 100)); i += P.fadeBars;
  }
  return { n: gs.length, give: gs.length ? r2(med(gs)) : null };
}
// 노트 한 장 (순수): S5 = 닫힌 5분봉 30일 · btc5 = BTC 닫힌 5분봉 · res = [{t(ms), net}] 이 코인 비용 뺀 결과 · sp = 보통 호가 차이
export function noteOf(S5, { btc5 = null, res = [], sp = null, now = Date.now() } = {}) {
  const S = closed5(S5, now), out = { at: now, n: S?.n || 0, hr: null, best: null, worst: null, src: null, range: null, atr: null, sup: [], res: [], beta: null, corr: null, fade: null, fadeN: 0, sp: fin(sp) ? r3(sp) : null };
  if (!S || S.n < 288) return out;
  const H = to1h(S), last = S.c[S.n - 1];
  // 시간마다: 변동폭(5분 |등락| 평균 %) · 평균 1시간 등락 % · 결과(비용 뺀 · 전체 평균 쪽으로 k=10 줄임)
  const vol = Array.from({ length: 24 }, () => [0, 0]), ret = Array.from({ length: 24 }, () => [0, 0]), rr = Array.from({ length: 24 }, () => [0, 0]);
  for (let i = 0; i < S.n; i++) if (S.o[i] > 0) { const h = kstH(S.t[i]); vol[h][0] += Math.abs(S.c[i] / S.o[i] - 1) * 100; vol[h][1]++; }
  for (let i = 0; i < H.n; i++) if (H.o[i] > 0) { const h = kstH(H.t[i]); ret[h][0] += (H.c[i] / H.o[i] - 1) * 100; ret[h][1]++; }
  const R = (res || []).filter(r => fin(r?.net) && fin(r?.t) && r.t <= now && r.t >= now - DN.days * 86400e3);
  const gm = R.length ? mean(R.map(r => r.net)) : 0;
  for (const r of R) { const h = kstH(r.t / 60e3); rr[h][0] += r.net; rr[h][1]++; }
  const useR = R.length >= DN.resMin;
  out.src = useR ? 'r' : 'p';
  out.hr = Array.from({ length: 24 }, (_, h) => ({ v: vol[h][1] ? r3(vol[h][0] / vol[h][1]) : null, p: ret[h][1] ? r3(ret[h][0] / ret[h][1]) : null, n: rr[h][1], m: rr[h][1] ? r3((rr[h][0] + DN.k * gm) / (rr[h][1] + DN.k)) : null }));
  const sc = h => { const x = out.hr[(h + 24) % 24]; return useR ? (x.m ?? gm) : x.p; };
  let bh = null, bs = -Infinity, wh = null, ws = Infinity;
  for (let h = 0; h < 24; h++) { const a = sc(h), b = sc(h + 1); if (!fin(a) || !fin(b)) continue; const s = (a + b) / 2; if (s > bs) { bs = s; bh = h; } if (s < ws) { ws = s; wh = h; } }
  out.best = bh; out.worst = wh;
  // 하루 폭 · ATR14 (한국 날짜 · 200봉↑ 날만)
  const D = new Map(); for (let i = 0; i < S.n; i++) { const d = kstD(S.t[i]); let x = D.get(d); if (!x) D.set(d, (x = { o: S.o[i], h: S.h[i], l: S.l[i], c: S.c[i], k: 0 })); x.h = Math.max(x.h, S.h[i]); x.l = Math.min(x.l, S.l[i]); x.c = S.c[i]; x.k++; }
  const days = [...D.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]).filter(x => x.k >= DN.dayBars);
  if (days.length >= 3) {
    out.range = r2(med(days.map(x => (x.h - x.l) / x.o * 100)));
    const tr = []; for (let i = 1; i < days.length; i++) tr.push(Math.max(days[i].h - days[i].l, Math.abs(days[i].h - days[i - 1].c), Math.abs(days[i].l - days[i - 1].c)));
    const a = tr.slice(-14); out.atr = r2(mean(a) / days.at(-1).c * 100);
  }
  const z = zonesOf(H, last); out.sup = z.sup; out.res = z.res;
  const B = btc5 ? closed5(btc5, now) : null, bt = B ? betaOf(H, to1h(B)) : null; if (bt) { out.beta = bt.beta; out.corr = bt.corr; }
  const f = spikeFade(S); out.fade = f.give; out.fadeN = f.n;
  return out;
}
// 카드 한 줄: '잘 오르는 시간 14~16시 · 하루 폭 3.2% · 지지 1,234원(4번 반등) · BTC 따라감 0.8'
const won = p => (p >= 100 ? Math.round(p).toLocaleString() : (+p).toPrecision(4));
export function noteText(n) {
  if (!n || !n.n) return '노트 쓰기 전 (봉 모으는 중)';
  if (!n.hr) return `봉 부족 (${n.n}개)`;
  const out = [];
  if (n.best != null) out.push(`${n.src === 'r' ? '잘 되는' : '잘 오르는'} 시간 ${n.best}~${(n.best + 2) % 24}시`);
  if (n.worst != null) out.push(`조심 ${n.worst}~${(n.worst + 2) % 24}시`);
  if (fin(n.range)) out.push(`하루 폭 ${n.range}%`);
  if (fin(n.atr)) out.push(`ATR ${n.atr}%`);
  if (n.sup?.[0]) out.push(`지지 ${won(n.sup[0].p)}원(${n.sup[0].n}번 닿음 · ${n.sup[0].b}번 반등)`);
  if (n.res?.[0]) out.push(`저항 ${won(n.res[0].p)}원(${n.res[0].n}번)`);
  if (fin(n.beta)) out.push(`BTC 따라감 ${n.beta}${fin(n.corr) ? ` (상관 ${n.corr})` : ''}`);
  if (fin(n.fade)) out.push(`급등 뒤 되돌림 ${n.fade}% (${n.fadeN}번)`);
  if (fin(n.sp)) out.push(`호가 차이 ${n.sp}%`);
  return out.join(' · ');
}
// 지금 시간이 나쁜 시간(2시간 창)인가 · 근처 지지(0~0.5% 위) · BTC 약할 때 많이 따라가는가
export const noteBadHour = (n, hour) => !!n && n.worst != null && (hour === n.worst || hour === (n.worst + 1) % 24);
export const noteNearSup = (n, px, pct = 0.5) => !!(n?.sup || []).find(z => px >= z.p * (1 - 0.1 / 100) && px <= z.p * (1 + pct / 100));

export function noteLoad() { try { const v = load(DN.key, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } }
export function noteSave(v, keep = [], now = Date.now()) { try { for (const k of Object.keys(v)) if (!keep.includes(k) && !(now - (v[k]?.at || 0) < DN.keepMs)) delete v[k]; save(DN.key, v); } catch { /* 기록만 */ } return v; }

const sleep0 = () => new Promise(r => setTimeout(r, 0));
export const methods = {
  noteAll() { return (this.dpN ||= noteLoad()); },
  noteGet(m) { return this.noteAll()[m] || null; },
  // 1분에 한 코인 (6시간마다 · 받아 둔 5분봉 캐시 · 없으면 데스크 5분봉 600개)
  async noteTick(now = Date.now()) {
    if (this.dpNBusy || now - (this.dpNAt || 0) < 60e3) return null;
    const all = this.deskAll ? this.deskAll() : this.deskS().coins, N = this.noteAll();
    const m = all.find(c => !(now - (N[c]?.at || 0) < DN.everyMs) && !(now - (this.dpNTry?.[c] || 0) < 30 * 60e3)); if (!m) return null;
    this.dpNAt = now; this.dpNBusy = true; (this.dpNTry ||= {})[m] = now;
    try {
      const cc = this.yrCache, get5 = async c => { let S = null; try { S = cc?.load ? await cc.load(c, 5, now, false) : null; } catch { S = null; } return S?.n ? S : this.dkBars?.[c]?.[5]?.S || null; };
      const S = await get5(m); await sleep0();
      if (!this.dpNBtc || now - this.dpNBtc.at > 30 * 60e3) this.dpNBtc = { at: now, S: await get5('KRW-BTC') };
      let tr = []; try { tr = J.trades(); } catch { tr = []; }
      const res = [...(this.deskL().rows || []).filter(r => r.m === m && fin(r.net) && r.ev !== 0 /* 🔧 v228.31 */).map(r => ({ t: r.t, net: r.net })), ...tr.filter(t => t?.via === 'desk' && t.market === m && !t.gone && !t.dk?.loose /* 🎯 v226.31 */ && fin(t.pct)).map(t => ({ t: Date.parse(t.at), net: t.pct }))];
      let sp = null; try { sp = normSpread(m); } catch { sp = null; }
      await sleep0();
      const n = noteOf(S, { btc5: this.dpNBtc.S, res, sp, now });
      N[m] = n;
      if (!this.deskRO?.()) noteSave(N, all, now);
      return m;
    } finally { this.dpNBusy = false; }
  },
};
