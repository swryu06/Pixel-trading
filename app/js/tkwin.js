// 🎯 유진 겹침 보너스 · 이긴 매매 키우기 — 순수 함수 (가져오는 것 없음 · risk.js·techlanes.js 가 바로 써도 고리 없음)
//  ① 겹침: 서로 다른 묶음 기술 2개↑ 가 같은 코인에 2분 안 신호(각자 걸러짐 통과 · 되돌림은 확인된 때) → '겹침' 매수
//     그림자: 겹침·단독 결과 기록 → 증명(겹침 20건↑ · 단독보다 t > 1.5 · 앞뒤 절반 +) → 실전 크기 ×1.5 (다른 키움과 합쳐도 ×1.5 까지)
//     실전 겹침 15건이 단독보다 나쁨(t < −1) → 3일 그림자
//  ③ W(이긴 매매 키우기): +0.5R → 손절선 본전+왕복 비용 · 목표의 80% → 걸린 목표 지정가 취소 · 최고가 아래 따라 팔기
//     (폭 = max(손절 % × 0.5, 1분 ATR % × 2)) · 시간 한도 그대로 · 손절선은 절대 안 내림
//     산 뒤 실제 값 길(15초)로 W 와 지금 방식(A·B)을 같이 흉내 → 묶음마다 증명 → 그 묶음만 실전 · 실전 15건 나쁨 → 3일
//     (B) 나눠 팔기와 같이: 나눠 판 뒤면 W 는 남은 반에만
const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const TW = Object.freeze({
  key: 'tkWinLog',
  cbMs: 120e3, cbK: 1.5, cbN: 20, cbT: 1.5, cbOffN: 15, cbOffT: -1, offMs: 3 * 864e5, seenMs: 10 * 60e3,
  wBe: 0.5, wSw: 0.8, wTrSl: 0.5, wTrAtr: 2, wN: 20, wT: 1.5, wOffN: 15, wOffT: -1,
  sampleMs: 15e3, keep: 400, maxSamples: 400,
});
export const TW_FAMS = Object.freeze(['dip', 'trend', 'brk', 'sup', 'book', 'mkt']);

// ── 통계 (순수) ───────────────────────────────────────────────────────
export function twStat(xs) {
  const a = (xs || []).filter(fin), n = a.length; if (!n) return { n: 0, mean: null, sd: null, t: null };
  const m = a.reduce((s, x) => s + x, 0) / n, v = n > 1 ? a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) : 0, sd = Math.sqrt(v);
  return { n, mean: r3(m), sd, t: n > 1 && sd > 0 ? r3(m / (sd / Math.sqrt(n))) : n > 1 && m !== 0 ? (m > 0 ? 99 : -99) : null };
}
// 두 무리 평균 차이 t (Welch)
export function twWelch(a, b) {
  const A = twStat(a), B = twStat(b); if (A.n < 2 || B.n < 2) return { d: null, t: null, nA: A.n, nB: B.n, mA: A.mean, mB: B.mean };
  const se = Math.sqrt(A.sd ** 2 / A.n + B.sd ** 2 / B.n), d = A.mean - B.mean;
  return { d: r3(d), t: se > 0 ? r3(d / se) : d > 0 ? 99 : d < 0 ? -99 : 0, nA: A.n, nB: B.n, mA: A.mean, mB: B.mean };
}
const halves = xs => { const k = Math.floor(xs.length / 2); return [twStat(xs.slice(0, k)).mean, twStat(xs.slice(k)).mean]; };

// ── ① 겹침 ───────────────────────────────────────────────────────────
//  seen: [{ id, fam, m, at }] (걸러짐 통과한 신호 · 되돌림은 확인된 때) · s: 지금 사려는 신호
//  → 다른 묶음 기술 목록 (2분 안 · 같은 코인) · 같은 묶음끼리는 안 셈
export function twComboOf(seen, s, fam, cbMs = TW.cbMs) {
  const out = new Map();
  for (const x of seen || []) {
    if (!x || x.m !== s.m || x.fam === fam || !x.fam || x.used) continue;
    if (Math.abs((+x.at || 0) - (+s.at || 0)) > cbMs) continue;
    if (!out.has(x.fam)) out.set(x.fam, x.id);
  }
  return [...out.values()];
}
// 크기 배수: 겹침 실전이면 ×1.5 · 다른 키움(other ≥ 1)과 합쳐도 ×1.5 까지
export function twCbK(combo, live, other = 1) {
  if (!combo || !live) return 1;
  const o = fin(+other) && +other > 1 ? +other : 1;
  return Math.max(1, Math.min(TW.cbK, TW.cbK / o));
}
// 겹침 상태 판단: rows [{ c: 겹침?, d %, m, a, l: 실전 ×1.5 로 샀나 }] → { st, ev } · ref(proof) → 심판 통과?
export function twCbJudge(st0, rows, now = Date.now(), ref = () => true) {
  const s = { mode: 'shadow', from: 0, until: 0, ...(st0 || {}) }, ev = [];
  const ok = (rows || []).filter(r => r && fin(+r.d) && !r.k);
  if (s.mode === 'live') {
    const lc = ok.filter(r => r.c && r.l && r.a >= (s.liveAt || 0)).sort((a, b) => a.a - b.a).slice(-TW.cbOffN);
    if (lc.length >= TW.cbOffN) {
      const sg = ok.filter(r => !r.c && r.a >= (s.liveAt || 0)).map(r => r.d), W = twWelch(lc.map(r => r.d), sg);
      if (W.t != null && W.t < TW.cbOffT) { Object.assign(s, { mode: 'shadow', until: now + TW.offMs, from: now, offAt: now }); ev.push({ kind: 'off', why: `실전 겹침 ${lc.length}건 평균 ${W.mA}% vs 단독 ${W.mB}% · t ${W.t}` }); }
    }
    return { st: s, ev };
  }
  if (now < (+s.until || 0)) return { st: s, ev };
  const P = twCbProof(ok, s.from || 0);
  if (P.ok && ref(P)) { Object.assign(s, { mode: 'live', liveAt: now }); ev.push({ kind: 'on', why: `겹침 ${P.n}건 평균 ${P.mC}% vs 단독 ${P.mS}% · t ${P.t} → ×${TW.cbK}` }); }
  return { st: s, ev };
}
export function twCbProof(rows, from = 0) {
  const R = (rows || []).filter(r => r && fin(+r.d) && !r.k && r.a >= from).sort((a, b) => a.a - b.a);
  const C = R.filter(r => r.c), S = R.filter(r => !r.c), W = twWelch(C.map(r => r.d), S.map(r => r.d));
  const ms = W.mB ?? 0, dif = C.map(r => r.d - ms), h = halves(dif);
  const ok = C.length >= TW.cbN && S.length >= 2 && W.t != null && W.t > TW.cbT && h[0] > 0 && h[1] > 0;
  return { ok, n: C.length, nS: S.length, mC: W.mA, mS: W.mB, t: W.t, h, rows: C.map((r, i) => ({ k: `cb|${r.m}|${r.a}`, v: dif[i], at: r.a, m: r.m })) };
}

// ── ③ W ───────────────────────────────────────────────────────────────
// 따라 팔기 폭 % = max(손절 % × 0.5, 1분 ATR % × 2)
export const twTrail = (slPct, atrPct) => r3(Math.max(TW.wTrSl * (+slPct || 0), TW.wTrAtr * (fin(+atrPct) ? +atrPct : 0)));
// 1분 ATR % (닫힌 봉 14개) · S: deskCols 열
export function twAtr(S, N = 14) {
  if (!S?.n || S.n < 2) return null;
  const n = S.n, k0 = Math.max(1, n - N); let s = 0, c = 0;
  for (let i = k0; i < n; i++) { const pc = S.c[i - 1], tr = Math.max(S.h[i] - S.l[i], Math.abs(S.h[i] - pc), Math.abs(S.l[i] - pc)); if (fin(tr) && S.c[i] > 0) { s += tr / S.c[i] * 100; c++; } }
  return c ? r3(s / c) : null;
}
// 한 걸음 (실전 twExit 와 그림자 흉내가 같은 함수) · st: { stop, peak, wt, pd } · P: { e0, s0, tg, split, at, rc, trW }
//  손절 닿음·시간은 부르는 쪽이 먼저 봄 · 돌려줌: 'partial' (나눠 팔기) · '' (손절선만 올렸을 수 있음)
export function twStep(st, px, P) {
  st.peak = Math.max(+st.peak || px, px);
  const be = P.e0 * (1 + P.rc / 100);
  if (P.split && !st.pd) { const half = P.e0 + P.at * (P.tg - P.e0); if (px >= half) { st.pd = 1; st.stop = Math.max(st.stop, be); return 'partial'; } }
  if (!st.wt && px >= P.e0 + TW.wSw * (P.tg - P.e0)) st.wt = 1;
  if (px >= P.e0 + TW.wBe * (P.e0 - P.s0) && be < px) st.stop = Math.max(st.stop, be); // 본전+비용 선이 지금 값 위면 안 올림 (바로 손해 매도 방지)
  if (st.wt) st.stop = Math.max(st.stop, st.peak * (1 - P.trW / 100));
  return '';
}
// 보유 → W 계획 (모르면 null → 예전 규칙 그대로)
export function twPlanOf(pos, cfg = {}) {
  const k = pos?.tk || {}, e0 = +k.e0 > 0 ? +k.e0 : +pos?.entry, s0 = +pos?.initStop, tg = +pos?.target;
  if (!(e0 > 0 && s0 > 0 && s0 < e0 && tg > e0)) return null;
  const pt = +cfg?.partialTakePct, split = !!k.ss && pt > 0 && pt < 100;
  return { e0, s0, tg, split, pt: split ? pt / 100 : 0, at: fin(+k.at) ? +k.at : 0.6, rc: fin(+k.rc) && +k.rc >= 0 ? +k.rc : 0.18, trW: twTrail((1 - s0 / e0) * 100, k.atr), tr: +k.tr > 0 ? +k.tr : 0.3, mm: +k.mm > 0 ? +k.mm : 15 };
}
// 실전 (risk.js tkExit 고리 · pos.tk.w 일 때만) · 손절선은 올리기만 · 'trail' 이면 엔진이 손절선 저장 (말은 tkwinrun 이 한 줄만)
//  목표 80% 넘으면 k.wt → tkTlOk 가 false → tplimit 이 걸린 목표 지정가를 먼저 취소 (취소 중 체결은 '목표' 그대로)
export function twExit(pos, price, cfg = {}) {
  const P = twPlanOf(pos, cfg); if (!P || !(price > 0)) return null;
  const k = pos.tk, st = { stop: +pos.stop || P.s0, peak: +k.wp || price, wt: !!k.wt, pd: !!pos.partialDone };
  const a = twStep(st, price, P);
  k.wp = st.peak;
  const sw = st.wt && !k.wt; if (sw) { k.wt = 1; k.wq = 'sw'; }
  if (a === 'partial') return 'partial'; // 엔진이 반 팔고 손절선을 본전+비용으로
  if (st.stop > (+pos.stop || 0) * (1 + 1e-12)) { const be = !(pos.stop >= P.e0); pos.stop = st.stop; if (!k.wq) k.wq = be ? 'be' : 'tr'; return 'trail'; }
  if (sw) return 'trail'; // 따라 팔기로 바뀜은 바로 저장 (다시 켜져도 목표 지정가를 다시 안 걺)
  return '';
}
// 지금 방식(A·B) 흉내 (risk.js tkExit 그대로 · 같은 값 길) → 비용 뺀 % · null 이면 아직 안 끝남
//  path: [[ms, 값]] (산 뒤 · 순서대로) · end: 시간 한도까지 길이 다 왔나
export function twSimBase(path, P, at, end = true) {
  let stop = P.s0, pd = 0, peak = 0, got = 0, rest = 1;
  const fin2 = px => r3(got + rest * (px / P.e0 - 1) * 100 - P.rc);
  for (const [t, px] of path) {
    if (px <= stop) return { d: fin2(px), why: pd ? 'trailstop' : 'stop', t };
    if (t - at >= P.mm * 60e3) return { d: fin2(px), why: 'time', t };
    if (P.split) {
      if (pd) { peak = Math.max(peak || px, px); const ts = peak * (1 - P.tr / 100); if (ts > stop) stop = ts; continue; }
      const half = P.e0 + P.at * (P.tg - P.e0);
      if (px >= half) { got += P.pt * (px / P.e0 - 1) * 100; rest = 1 - P.pt; pd = 1; stop = Math.max(stop, P.e0 * (1 + P.rc / 100)); peak = px; }
      continue;
    }
    if (px >= P.tg) return { d: fin2(P.tg), why: 'target', t };
  }
  return end && path.length ? { d: fin2(path.at(-1)[1]), why: 'time', t: path.at(-1)[0] } : null;
}
// W 흉내 (twStep 그대로)
export function twSimW(path, P, at, end = true) {
  const st = { stop: P.s0, peak: 0, wt: 0, pd: 0 }; let got = 0, rest = 1;
  const fin2 = px => r3(got + rest * (px / P.e0 - 1) * 100 - P.rc);
  for (const [t, px] of path) {
    if (px <= st.stop) return { d: fin2(px), why: st.wt || st.stop >= P.e0 ? 'trail' : 'stop', t, wt: st.wt };
    if (t - at >= P.mm * 60e3) return { d: fin2(px), why: 'time', t, wt: st.wt };
    if (twStep(st, px, P) === 'partial') { got += P.pt * (px / P.e0 - 1) * 100; rest = 1 - P.pt; }
  }
  return end && path.length ? { d: fin2(path.at(-1)[1]), why: 'time', t: path.at(-1)[0], wt: st.wt } : null;
}
// 묶음 W 상태: rows [{ f 묶음, b 지금 방식 %, w W %, a, m, l: 실전 W 였나 }] → { st, ev }
export function twWJudge(st0, rows, fam, now = Date.now(), ref = () => true) {
  const s = { mode: 'shadow', from: 0, until: 0, ...(st0 || {}) }, ev = [];
  const ok = (rows || []).filter(r => r && r.f === fam && fin(+r.b) && fin(+r.w));
  if (s.mode === 'live') {
    const L = ok.filter(r => r.l && r.a >= (s.liveAt || 0)).sort((a, b) => a.a - b.a).slice(-TW.wOffN);
    if (L.length >= TW.wOffN) { const S = twStat(L.map(r => r.w - r.b)); if (S.t != null && S.t < TW.wOffT) { Object.assign(s, { mode: 'shadow', until: now + TW.offMs, from: now, offAt: now }); ev.push({ fam, kind: 'off', why: `실전 W ${L.length}건 차이 평균 ${S.mean}%p · t ${S.t}` }); } }
    return { st: s, ev };
  }
  if (now < (+s.until || 0)) return { st: s, ev };
  const P = twWProof(ok, s.from || 0);
  if (P.ok && ref(P)) { Object.assign(s, { mode: 'live', liveAt: now }); ev.push({ fam, kind: 'on', why: `연습 ${P.n}건 차이 평균 +${P.mean}%p · t ${P.t}` }); }
  return { st: s, ev };
}
export function twWProof(rows, from = 0) {
  const R = (rows || []).filter(r => r && fin(+r.b) && fin(+r.w) && r.a >= from).sort((a, b) => a.a - b.a), dif = R.map(r => r.w - r.b), S = twStat(dif), h = halves(dif);
  const ok = S.n >= TW.wN && S.mean > 0 && S.t != null && S.t > TW.wT && h[0] > 0 && h[1] > 0;
  return { ok, n: S.n, mean: S.mean, t: S.t, h, rows: R.map((r, i) => ({ k: `w|${r.m}|${r.a}`, v: dif[i], at: r.a, m: r.m })) };
}

// ── 카드 (서버 → 폰 · 작게) ─────────────────────────────────────────────
//  x: { c: [겹침 n, 겹침 평균, 단독 평균, 상태], w: { 묶음: [연습 n, 차이 평균, 상태] } } · 상태: s 연습 · l 실전 · r 3일 쉼
export function twIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || v === '' || !fin(+v) ? null : +v), stOk = v => (['s', 'l', 'r'].includes(v) ? v : 's');
  const c = Array.isArray(x.c) ? [Math.max(0, Math.round(nn(x.c[0]) || 0)), nn(x.c[1]), nn(x.c[2]), stOk(x.c[3])] : [0, null, null, 's'];
  const w = {}; if (x.w && typeof x.w === 'object') for (const f of TW_FAMS) { const r = x.w[f]; if (Array.isArray(r)) w[f] = [Math.max(0, Math.round(nn(r[0]) || 0)), nn(r[1]), stOk(r[2])]; }
  return { c, w };
}
const ST = { s: '연습', l: '실전', r: '3일 쉼' };
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100) / 100)}`);
export function twLines(x, famKo = {}) {
  const v = twIn(x); if (!v) return [];
  const L = [`🤝 겹침: ${v.c[0]}건 · 평균 ${sg(v.c[1])}% · 단독 평균 ${sg(v.c[2])}% · ${ST[v.c[3]]}`];
  for (const f of TW_FAMS) { const r = v.w[f]; if (r) L.push(`${famKo[f] || f} W: 연습 ${r[0]} · 차이 ${sg(r[1])}%p · ${ST[r[2]]}`); }
  return L;
}
export function twHtml(x, esc = s => String(s), famKo = {}) {
  try { const L = twLines(x, famKo); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; }
}
