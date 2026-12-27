// 🛑 v228.47 유진 신호별 손절 위치 학습 (코드 · AI 0원 · ⚙ yjStop 'auto' 기본 = 그림자 → 증명 뒤 실전 · 'shadow' 기록만 · 'off' 끔)
//  기록: 데스크 신호(그림자 줄 = 실전 매수도 같은 줄)마다 값 길을 따라가며
//   · MAE(목표 닿기 전·30분 안 가장 깊게 빠진 %) · 손절 칸(0.4%..2.5% · 0.1 간격)마다 "이 손절이었다면" 결과(비용·미끄러짐 뺀 %)
//   · 같은 길에서 실제(기본) 손절 결과 · 학습 손절 결과 (본전 0.6R·목표·30분 청산은 그대로)
//   → 기본 손절에 걸린 뒤 다시 올라 본전·목표에 닿았는지도 넓은 칸 결과에 그대로 남음
//  학습: 신호 종류(진입 가족 A·E·AE) 별 · 코인 → 종류 쪽으로 줄임 (k=10) · 칸마다 평균 결과가 가장 큰 손절 s*
//   · 아래는 지금 최소 폭(max(0.3, 호가 차이×2, 비용) · 0.4 이상) · 위는 그 신호의 손절 상한(1.2% · 📏 넓은 손절 상한) — 절대 안 넘음
//   · 학습 손절이 기본보다 넓으면 deskTry 가 크기를 (기본+비용)÷(학습+비용) 로 줄임 (한 번에 잃는 돈 그대로 · 좁으면 그대로 = 덜 잃음)
//   · 아래는 SCALP.stopMin(0.5) 도 넘음 (risk.js 가 스캘핑 손절을 0.5 아래로 안 내림)
//  증명: 학습 손절이 기본과 다른 신호 30묶음↑ (코인 30분 묶음) · (학습 − 기본) 평균 > 0 · t > 1 → 새 데스크 매수만 학습 손절 (가진 보유는 그대로)
//  되돌리기: 실전(학습 손절로 산) 최근 20번 (학습 − 기본) 합 < 0 → 3일 기본 손절 (말 한 번) → 3일 뒤 그 뒤 거래부터 다시 셈
//  하루 손실·킬·전량 매도·유의·브레이커 매도 · 따라 올리기·본전+ 는 하나도 안 바뀜
//  📏 다른 가지의 mfetgt.js(MFE/MAE 기록)가 들어오면 그 MAE 를 같이 쓰도록 (지금은 없음 → 여기서 가볍게 따로 셈)
import { load, save } from './store.js';
import { SCALP } from './sim.js';
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

export const YS = Object.freeze({
  key: 'deskStop', lo: 0.4, hi: 2.5, step: 0.1, k: 10, kMin: 20, keep: 600, openMax: 120,
  proofN: 30, tMin: 1, revN: 20, restMs: 3 * 86400e3, maxMin: 30, beR: 0.6, slip: 0.1, makerMs: 20e3, gapMs: 30 * 60e3, memoMs: 30e3, diff: 0.05, gapSkip: 2 * 60e3,
});
export const YS_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const yjStopOf = cfg => (YS_MODES.includes(cfg?.yjStop) ? cfg.yjStop : 'auto');
// 손절 칸: 0.4, 0.5, … 2.5
export const YS_GRID = Object.freeze(Array.from({ length: Math.round((YS.hi - YS.lo) / YS.step) + 1 }, (_, i) => r2(YS.lo + i * YS.step)));
// 신호 종류: 진입 가족 (A 📐 자리 · E 눌림 반등 · 둘 다 AE) · 모르면 X
export function sigKind(f) {
  const s = typeof f === 'string' ? f : Object.keys(f || {}).filter(k => f[k]).join('');
  const k = (s.includes('A') ? 'A' : '') + (s.includes('E') ? 'E' : '');
  return k || 'X';
}

export function ysLoad() { try { const v = load(YS.key, null); if (v && typeof v === 'object' && Array.isArray(v.rows)) { v.open = Array.isArray(v.open) ? v.open : []; v.st = v.st && typeof v.st === 'object' ? v.st : {}; return v; } } catch { /* 처음 */ } return { rows: [], open: [], st: {} }; }
export function ysSave(v) { try { v.rows = (v.rows || []).slice(-YS.keep); v.open = (v.open || []).slice(-YS.openMax); save(YS.key, v); } catch { /* 기록만 */ } return v; }

// ── 값 길 따라가기 (순수) ─────────────────────────────────────────────
// 새 추적: { at, m, k, bid, ask, mk, s0, sL, tg, rt, act, st:'wait' }
export function ysNew({ at, m, f, bid, ask, mk = 0, s0, sL = null, tg, rt = 0.2, act = 0 } = {}) {
  if (!(bid > 0 && ask > 0 && s0 > 0 && tg > 0)) return null;
  return { at, m, k: sigKind(f), bid, ask, mk: mk ? 1 : 0, s0: r3(s0), ...(sL > 0 ? { sL: r3(sL) } : {}), tg: r3(tg), rt: r3(rt), ...(act ? { act: 1 } : {}), st: 'wait' };
}
const levels = o => [...YS_GRID, o.s0, ...(o.sL > 0 ? [o.sL] : [])];
// 한 걸음: tick { px, lo, hi, now } · 끝나면 st 'done' (g: 칸 결과 · a: 기본 손절 결과 · l: 학습 손절 결과 · mae)
export function ysStep(o, { px, lo = px, hi = px, now = Date.now() } = {}) {
  if (!o || o.st === 'done') return o;
  if (o.st === 'wait') {
    if (o.mk) { o.e = o.ask; o.oAt = o.at; }
    else if (fin(lo) && lo < o.bid) { o.e = o.bid; o.oAt = now; } // 그림자와 같은 체결 규칙
    else if (now - o.at >= YS.makerMs) { o.st = 'done'; o.fill = 0; return o; }
    else return o;
    o.st = 'open'; o.fill = 1; o.mae = 0; const L = levels(o); o.n = L.map(() => null); o.b = L.map(() => 0);
    return o; // 사진 그 순간은 안 봄 (다음 걸음부터 · shStep 과 같음)
  }
  const e = o.e, L = levels(o), tp = e * (1 + o.tg / 100), sl = 1 - YS.slip / 100, net = x => r3((x / e - 1) * 100 - o.rt);
  if (!o.hit && fin(lo)) o.mae = Math.max(o.mae || 0, r3((1 - lo / e) * 100)); // 목표 닿기 전까지만
  const tOut = now - o.oAt >= YS.maxMin * 60e3;
  for (let i = 0; i < L.length; i++) {
    if (o.n[i] != null) continue;
    const s = L[i], sp = o.b[i] ? Math.max(e * (1 - s / 100), e * (1 + o.rt / 100)) : e * (1 - s / 100);
    if (fin(lo) && lo <= sp) { o.n[i] = net(sp * sl); continue; }
    if (fin(hi) && hi >= tp) { o.n[i] = net(tp); continue; }
    if (!o.b[i] && fin(hi) && hi >= e * (1 + YS.beR * s / 100)) o.b[i] = 1;
    if (tOut) o.n[i] = net(px * sl);
  }
  if (fin(hi) && hi >= tp) o.hit = 1;
  if (o.n.every(x => x != null)) o.st = 'done';
  return o;
}
// 끝난 추적 → 기록 줄 { t, m, k, s0, sL, a, l, g, mae, act, lv }
export function ysRow(o) {
  if (!o || o.st !== 'done' || !o.fill || !Array.isArray(o.n)) return null;
  const G = YS_GRID.length, g = o.n.slice(0, G).map(r2);
  return { t: o.at, m: o.m, k: o.k, s0: o.s0, a: r2(o.n[G]), ...(o.sL > 0 ? { sL: o.sL, l: r2(o.n[G + 1]) } : {}), g, mae: r2(o.mae || 0), ...(o.act ? { act: 1 } : {}), ...(o.lv ? { lv: 1 } : {}) };
}

// ── 학습 ───────────────────────────────────────────────────────────
// 칸 i 의 손절 아래·위: lo = max(0.4, 스캘핑 최소 0.5, 최소 폭) 위로 올림 · cap 안
//  🔧 v228.47 검사: risk.js 가 데스크(스캘핑) 손절을 SCALP.stopMin(0.5) 아래로 못 내림 → 0.4 로 채점·표시하지 않음
export function ysRange(minD = 0, cap = 1.2) {
  const lo = Math.max(YS.lo, SCALP.stopMin, +minD || 0), c = Math.min(+cap || 0, YS.hi);
  return YS_GRID.map((s, i) => (s >= lo - 1e-9 && s <= c + 1e-9 ? i : -1)).filter(i => i >= 0);
}
// 신호 종류 k · 코인 m 의 학습 손절 → { s, est, n, nc, pS(MAE ≥ s 비율) } | null (종류 기록 20줄 미만 · 칸 없음)
export function ysLearn(rows = [], { m, k, minD = 0, cap = 1.2 } = {}) {
  const R = (rows || []).filter(r => r && r.k === k && Array.isArray(r.g) && r.g.length === YS_GRID.length);
  if (R.length < YS.kMin) return null;
  const I = ysRange(minD, cap); if (!I.length) return null;
  const C = R.filter(r => r.m === m), K = YS.k;
  let best = null;
  for (const i of I) {
    const xs = R.map(r => r.g[i]).filter(fin); if (!xs.length) continue;
    const mk = xs.reduce((a, b) => a + b, 0) / xs.length, cs = C.map(r => r.g[i]).filter(fin);
    const est = (cs.reduce((a, b) => a + b, 0) + K * mk) / (cs.length + K);
    if (!best || est > best.est + 1e-9) best = { s: YS_GRID[i], est: r3(est), n: R.length, nc: cs.length, pS: r2(R.filter(r => fin(r.mae) && r.mae >= YS_GRID[i] - 1e-9).length / R.length) };
  }
  return best;
}
// 코인 30분 묶음 평균 (같은 길 겹침 운 거르기)
function clusters(X) {
  const by = new Map();
  for (const x of [...X].sort((a, b) => a.t - b.t)) (by.get(x.m) || by.set(x.m, []).get(x.m)).push(x);
  const out = [];
  for (const L of by.values()) { let c = null; for (const x of L) { if (!c || x.t - c.t >= YS.gapMs) { c = { t: x.t, s: 0, n: 0 }; out.push(c); } c.s += x.d; c.n++; } }
  return out.map(c => c.s / c.n);
}
const tStat = xs => { const n = xs.length; if (!n) return { n: 0, m: 0, t: 0 }; const m = xs.reduce((a, b) => a + b, 0) / n; if (n < 2) return { n, m: r3(m), t: 0 }; const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1), se = Math.sqrt(v / n); return { n, m: r3(m), t: se > 0 ? r2(m / se) : (m > 0 ? 99 : m < 0 ? -99 : 0) }; };
// 증명: 학습 손절이 그 신호 때 정해졌고(앞 기록만으로) 기본과 다른 줄 → (학습 − 기본) 묶음 30↑ · 평균 > 0 · t > 1
export function ysProof(rows = []) {
  const X = (rows || []).filter(r => r && r.sL > 0 && fin(r.l) && fin(r.a) && Math.abs(r.sL - r.s0) >= YS.diff).map(r => ({ t: r.t, m: r.m, d: r.l - r.a }));
  const st = tStat(clusters(X));
  return { ...st, ok: st.n >= YS.proofN && st.m > 0 && st.t > YS.tMin };
}
// 되돌리기: 학습 손절로 산(act·lv) 최근 20번 (학습 − 기본) 합 < 0
export function ysRecent(rows = [], from = 0) {
  const X = (rows || []).filter(r => r && r.act && r.lv && fin(r.l) && fin(r.a) && r.t >= (from || 0)).sort((a, b) => a.t - b.t).slice(-YS.revN);
  const sum = r2(X.reduce((a, r) => a + (r.l - r.a), 0));
  return { n: X.length, sum, off: X.length >= YS.revN && sum < 0 };
}
export const ysOffSay = sum => `🎯 유진 🛑 학습 손절로 산 최근 ${YS.revN}번이 기본 손절보다 ${Math.abs(sum)}%p 못해서 3일 동안 기본 손절로 돌아갑니다 (자동 되돌리기)`;
export const ysBackSay = () => '🎯 유진 🛑 학습 손절 3일 쉼 끝 · 새 매수부터 다시 학습 손절 (증명 그대로)';
export const ysOnSay = p => `🎯 유진 🛑 신호별 손절 위치 증명 (${p.n}묶음 · 학습−기본 평균 +${p.m}% · t ${p.t}) → 새 매수부터 학습 손절 (손절 상한·크기 규칙 그대로)`;

// 상태 갱신 (순수 · v.st 바꿈) → { act, ch, say, md, why, proof, off }
export function ysTickState(v, cfg = {}, now = Date.now()) {
  const md = yjStopOf(cfg), S = (v.st ||= {}); let ch = false, say = '';
  if (S.off && now >= (+S.off.until || 0)) { S.was = S.off; delete S.off; S.from = now; ch = true; if (md === 'auto') say = ysBackSay(); }
  const p = ysProof(v.rows);
  if (p.ok && !S.on && refOk('deskStop', () => ({ t: p.t, df: p.n - 1, n: p.n, rows: (v.rows || []).filter(r => r && r.sL > 0 && fin(r.l) && fin(r.a) && Math.abs(r.sL - r.s0) >= YS.diff).map(r => ({ m: r.m, at: r.t, v: r.l - r.a })) }), { ko: '🛑 유진 학습 손절', now })) { S.on = { at: now, n: p.n, m: p.m, t: p.t }; ch = true; if (md === 'auto' && !say) say = ysOnSay(p); }
  if (md === 'auto' && S.on && !S.off) {
    const r = ysRecent(v.rows, S.from || 0);
    if (r.off) { S.off = { at: now, until: now + YS.restMs, sum: r.sum, n: r.n }; ch = true; say = ysOffSay(r.sum); }
  }
  const act = md === 'auto' && !!S.on && !S.off;
  const why = md === 'off' ? '⚙ 끔' : md === 'shadow' ? '⚙ 그림자만' : S.off ? `되돌림 → ${kstDay(+S.off.until || now).slice(5)} 까지 기본 손절` : S.on ? '실전 (새 매수만)' : `그림자 (증명 ${p.n}/${YS.proofN}묶음 · 평균 ${p.m}% · t ${p.t})`;
  return { act, ch, say, md, why, proof: p, off: S.off || null };
}
// 보유 카드 한 줄: dk.ys { s: 학습 %, s0: 기본 %, a: 적용 }
export function ysNote(p) {
  const y = p?.dk?.ys; if (!(y?.s > 0 && y?.s0 > 0)) return '';
  return y.a ? `🛑 학습 손절 −${r2(y.s)}% 적용 (기본 −${r2(y.s0)}%)` : `🛑 학습 손절 −${r2(y.s)}% (지금 −${r2(y.s0)}%)`;
}

// ── 엔진 쪽 (desk.js methods 에 섞음 · engine.js 안 바꿈) ──────────────────
export const methods = {
  ysV() { return (this.ysVv ||= ysLoad()); },
  ysSaveLater(now = Date.now(), force = false) { if (!force && now - (this.ysSavedAt || 0) < 10e3) { this.ysDirty = true; return; } this.ysSavedAt = now; this.ysDirty = false; ysSave(this.ysV()); },
  // 30초 메모 · 말 한 번 · fresh 면 메모 안 씀
  ysLive(now = Date.now(), fresh = false) {
    if (!fresh && this.ysLz && now - this.ysLz.at < YS.memoMs && now >= this.ysLz.at) return this.ysLz.v;
    const v = this.ysV(), z = ysTickState(v, this.cfg || {}, now);
    if (z.ch) this.ysSaveLater(now, true);
    if (z.say) { try { this.ui?.say?.('DESK', z.say); } catch { /* 말만 */ } }
    this.ysLz = { at: now, v: z };
    return z;
  },
  // 신호 때: 학습 손절 계획 { k, s0, sL, act } (기본 손절 s0 · 최소 폭 minD · 상한 cap)
  ysPlan(m, now = Date.now(), { f, s0, cap = 1.2, minD = 0 } = {}) {
    if (yjStopOf(this.cfg) === 'off' || !(s0 > 0)) return null;
    const k = sigKind(f), L = ysLearn(this.ysV().rows, { m, k, minD, cap }), z = this.ysLive(now);
    const sL = L && L.s <= cap + 1e-9 ? L.s : null;
    return { k, s0, ...(sL ? { sL, est: L.est } : {}), act: !!(sL && z.act && Math.abs(sL - s0) >= YS.diff) };
  },
  // 새 신호 그림자와 같이 추적 시작
  ysOpen(o, now = Date.now()) {
    if (yjStopOf(this.cfg) === 'off') return null;
    const x = ysNew(o); if (!x) return null;
    const v = this.ysV(); v.open = (v.open || []).filter(q => !(q.m === x.m && q.st === 'wait')); v.open.push(x);
    if (v.open.length > YS.openMax) v.open.splice(0, v.open.length - YS.openMax);
    this.ysSaveLater(now); return x;
  },
  // 실제로 샀으면 표시 (되돌리기 셈)
  ysBought(m, at) {
    const v = this.ysV(), o = (v.open || []).find(q => q.m === m && q.at === at); if (o) { o.lv = 1; this.ysSaveLater(Date.now(), true); return true; }
    const r = (v.rows || []).find(q => q.m === m && q.t === at); if (r) { r.lv = 1; this.ysSaveLater(Date.now(), true); return true; }
    return false;
  },
  // 1초마다 (deskFast): Pq { m: {lo, hi} }
  ysTick(Pq = {}, now = Date.now()) {
    if (yjStopOf(this.cfg) === 'off' && !this.ysVv) return 0;
    const v = this.ysV(); if (!v.open?.length) { if (this.ysDirty) this.ysSaveLater(now); return 0; }
    let done = 0;
    for (const o of v.open) {
      const px = this.prices?.[o.m], q = Pq[o.m];
      if (o.lt && now - o.lt > YS.gapSkip) { o.st = 'done'; o.fill = 0; continue; } // 앱이 쉬었던 길은 버림 (빈 구간을 아는 척 안 함)
      if (!(px > 0)) { if (now - o.at > (YS.maxMin + 10) * 60e3) { o.st = 'done'; o.fill = 0; } continue; }
      o.lt = now; ysStep(o, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now });
    }
    const fin0 = v.open.filter(o => o.st === 'done');
    if (fin0.length) { v.open = v.open.filter(o => o.st !== 'done'); for (const o of fin0) { const r = ysRow(o); if (r) { v.rows.push(r); done++; } } this.ysSaveLater(now, done > 0); if (done) this.ysLz = null; }
    else if (this.ysDirty) this.ysSaveLater(now);
    return done;
  },
};
