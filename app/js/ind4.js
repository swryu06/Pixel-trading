// 📊 v228.70 유진 새 지표 4개 (대표님: "📊 없는 지표 4개 추가" · 코드 · AI 0원 · 새 요청 0 · 받아 둔 봉·체결만)
//  vw 🌅 VWAP 회복: 오늘(한국 0시부터) VWAP · 굴러가는 60분 VWAP 아래에 15분↑ 있다가 닫힌 1분봉이 위로 마감 + 거래 ≥ 앞 20봉 평균 × 1.3
//  cvd 🧮 누적 체결 차이 다이버전스: 5·15·30분 (매수 − 매도 체결 원) · 값은 제자리/내림(≤ +0.1%) 인데 차이가 자기 기록 대비 z ≥ 2
//  orb 🌄 시간대 범위 돌파: 한국 0시 첫 60분 범위 · 09/16/22시 첫 30분 범위 → 닫힌 1분봉이 위로 마감 + 거래 ≥ 1.5배 (범위 끝 3시간 안)
//  fp 👣 풋프린트 불균형: 최근 1·3분 체결을 호가 단위 칸으로 → 매수/매도 ≥ 3:1 칸이 3칸↑ 연달아 (지금 값 근처·위) · 또는 지지(매수벽) 매도 흡수
//  → 신호마다 그림자 먼저 (바로 사기 · 데스크 손절·목표 · 비용 뺌) → 40줄↑ · 평균 > 0 · t ≥ 2 · 🧪 통과 뒤에만 가족 표 (vw·orb → A · cvd·fp → B)
//     표는 deskConf(가족 합의) · 기대 관문 · codeBuy · 브로커를 그대로 지남 (관문 안 풂) · ⚙ ind4 'off' 면 계산·표·그림자 모두 없음
//  숫자 값(tv: vwD·vwM·vwS·cvz·cvS·cvP·orW·orA·fpN·fpR·fpD)은 모든 데스크 줄에 붙음 → 🧠 점수(deskscore)가 일반 특징으로 씀 (I4_FEAT · i4FeatX)
//  미래 안 봄: 봉은 now 까지 닫힌 것만 (deskPrep) · 체결은 t ≤ now 만 · z 기록은 지금 값 넣기 전 것만
import { flowProof } from './desktechx.js';

export const I4 = Object.freeze({
  vw: { below: 15, volX: 1.3, slopeN: 10 },
  cvd: { wins: [5, 15, 30], z: 2, pxMax: 0.1, histMin: 30, keep: 360 },
  orb: { day: 60, sess: 30, anchors: [9 * 60, 16 * 60, 22 * 60], volX: 1.5, hours: 3, fill: 0.8 },
  fp: { wins: [1, 3], ratio: 3, stack: 3, near: 2, minK: 0.5, supPct: 0.3 },
  flowMs: 5e3, barMs: 2 * 60e3, sigMs: 5 * 60e3, openMax: 60, keep: 800, memoMs: 60e3,
});
export const I4_KEYS = Object.freeze(['vw', 'cvd', 'orb', 'fp']);
// 가족 · 표 (같은 표는 한 표: vw = 🌅 자리 'vw' · orb = 🌄 자리 'or' · cvd = 🧮 기술 'cv')
export const I4_FAM = Object.freeze({
  vw: Object.freeze({ ko: 'VWAP 회복', emoji: '🌅', fam: 'A', vote: 'vw' }),
  cvd: Object.freeze({ ko: '누적 체결 차이', emoji: '🧮', fam: 'B', vote: 'cv' }),
  orb: Object.freeze({ ko: '시간대 범위 돌파', emoji: '🌄', fam: 'A', vote: 'or' }),
  fp: Object.freeze({ ko: '풋프린트 불균형', emoji: '👣', fam: 'B', vote: 'fp' }),
});
export const I4_TV = Object.freeze(['vwD', 'vwM', 'vwS', 'cvz', 'cvS', 'cvP', 'orW', 'orA', 'fpN', 'fpR', 'fpD']);
// 🧠 점수 특징 (배포 합치기 때 deskscore FEAT 뒤에 붙임): 신호 한 칸씩 + 숫자 값·있음 표시
export const I4_FEAT = Object.freeze([...I4_KEYS.map(k => Object.freeze([`i_${k}`, `📊 ${I4_FAM[k].ko}`])), ...I4_TV.flatMap(k => [Object.freeze([k, '📊 새 지표']), Object.freeze([`${k}_`, '📊 새 지표'])])]);
const CLIP = Object.freeze({ vwD: 5, vwM: 240, vwS: 2, cvz: 6, cvS: 1, cvP: 3, orW: 10, orA: 600, fpN: 10, fpR: 20, fpD: 3 });
export function i4FeatX(r = {}) {
  const on = new Set(String(r?.i4 || '').split(',').filter(Boolean)), tv = r?.tv || {}, x = [];
  for (const k of I4_KEYS) x.push(on.has(k) ? 1 : 0);
  for (const k of I4_TV) { const v = +tv[k]; if (fin(v) && tv[k] !== null) { const c = CLIP[k]; x.push(+(Math.max(-c, Math.min(c, v)) / c).toFixed(4), 1); } else x.push(0, 0); }
  return x;
}
export const ind4ModeOf = cfg => (cfg?.ind4 === 'off' ? 'off' : 'on');

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// 그 KST 날 0시 (UTC 분) · desktech·setups2 와 같은 규칙
export const kstD0 = tMin => Math.floor((tMin + 540) / 1440) * 1440 - 540;

// ── (a) VWAP 회복 ─────────────────────────────────────────────────────────
// 오늘 VWAP (닫힌 1분봉마다): 한국 0시부터 · 1분봉 앞부분은 5분봉으로 채움 (거래대금 무게 = 거래량 × 대표값)
//  S5·S1: deskCols 열 (t 는 UTC 분 · v 는 원) → Float64Array (S1.n · 오늘 전 봉은 NaN)
export function sessVwap(S5, S1) {
  const n = S1?.n || 0, out = new Float64Array(n).fill(NaN); if (!n) return out;
  const d0 = kstD0(S1.t[n - 1]), t1s = Math.max(d0, Math.ceil(S1.t[0] / 5) * 5);
  let sv = 0, sq = 0; // sv: 원 합 · sq: 수량 합 (원 ÷ 대표값)
  const add = (h, l, c, v) => { const tp = (h + l + c) / 3; if (v > 0 && tp > 0) { sv += v; sq += v / tp; } };
  if (S5?.n) for (let j = 0; j < S5.n; j++) { const t = S5.t[j]; if (t >= d0 && t + 5 <= t1s) add(S5.h[j], S5.l[j], S5.c[j], S5.v[j]); }
  for (let i = 0; i < n; i++) { const t = S1.t[i]; if (t < t1s) continue; add(S1.h[i], S1.l[i], S1.c[i], S1.v[i]); if (sq > 0) out[i] = sv / sq; }
  return out;
}
// 마지막 닫힌 1분봉: { sig, src('s' 오늘 · 'r' 60분), vx, D(ATR), M(분 아래), S(10분 기울기 %), vw }
export function vwFeat(S5, S1, I1, o = I4.vw) {
  const n = S1?.n || 0; if (n < 22 || !I1) return null;
  const sv = sessVwap(S5, S1), rv = I1.vw, i = n - 1, c = S1.c, va = I1.va?.[i], vx = va > 0 ? S1.v[i] / va : 0, atr = I1.atr?.[i];
  const run = A => { if (!A || !fin(A[i])) return null; let k = 0; for (let j = i - 1; j >= 0 && fin(A[j]) && c[j] < A[j]; j--) k++; return { up: c[i] > A[i], k }; };
  const s = run(sv), r = run(rv), hitS = s && s.up && s.k >= o.below, hitR = r && r.up && r.k >= o.below, vOk = vx >= o.volX;
  const use = hitS ? 's' : hitR ? 'r' : fin(sv[i]) ? 's' : fin(rv?.[i]) ? 'r' : null; if (!use) return null;
  const A = use === 's' ? sv : rv, x = use === 's' ? s : r, j = i - o.slopeN;
  return { sig: !!((hitS || hitR) && vOk), src: use, vx: r2(vx), vw: A[i], D: atr > 0 ? r2((c[i] - A[i]) / atr) : null, M: x.k, S: j >= 0 && fin(A[j]) && A[j] > 0 ? r3((A[i] / A[j] - 1) * 100) : null, t: S1.t[i] };
}

// ── (c) 시간대 범위 돌파 ────────────────────────────────────────────────────
// 범위 [a, a+len) 고저: 1분봉이 덮으면 1분 · 아니면 5분 (80%↑ 봉 있어야)
function rangeOf(S5, S1, a, len, fill) {
  const pick = (S, u) => { if (!S?.n || S.t[0] > a) return null; let H = -Infinity, L = Infinity, k = 0; for (let j = 0; j < S.n; j++) { const t = S.t[j]; if (t < a) continue; if (t >= a + len) break; k++; if (S.h[j] > H) H = S.h[j]; if (S.l[j] < L) L = S.l[j]; } return k >= Math.ceil(len / u * fill) ? { H, L, a, e: a + len } : null; };
  return pick(S1, 1) || pick(S5, 5);
}
// 마지막 닫힌 1분봉이 범위 고점 위로 처음 마감 + 거래 ≥ 1.5배 · 범위 끝 3시간 안 → { sig, H, L, W(폭 %), A(범위 끝 뒤 분), vx, k }
export function orbFeat(S5, S1, I1, o = I4.orb) {
  const n = S1?.n || 0; if (n < 22 || !I1) return null;
  const i = n - 1, t = S1.t[i], d0 = kstD0(t), va = I1.va?.[i], vx = va > 0 ? S1.v[i] / va : 0, R = [];
  // 어제 범위도 봄 (22시 범위는 22:30에 끝나 다음 날 01:30까지 돌파 창) · 어제 것은 창 안일 때만
  for (const b of [d0, d0 - 1440]) for (const [a, len, k] of [[b, o.day, 'd'], ...o.anchors.map(h => [b + h, o.sess, `s${h / 60}`])]) if (t >= a + len && (b === d0 || t - (a + len) <= o.hours * 60)) { const x = rangeOf(S5, S1, a, len, o.fill); if (x) R.push({ ...x, k }); }
  if (!R.length) return null;
  let hit = null;
  for (const x of R) if (t - x.e <= o.hours * 60 && S1.c[i] > x.H && i > 0 && S1.c[i - 1] <= x.H && vx >= o.volX && (!hit || x.e > hit.e)) hit = x;
  const z = hit || R.reduce((a, b) => (b.e > a.e ? b : a));
  return { sig: !!hit, k: z.k, H: z.H, L: z.L, W: z.L > 0 ? r3((z.H / z.L - 1) * 100) : null, A: t + 1 - z.e, vx: r2(vx), t };
}

// ── (b) 누적 체결 차이 (CVD) ────────────────────────────────────────────────
// 체결 기록 [{t, v(원), b(1 매수 · 0 매도 · −1 모름), p}] 뒤에서 한 번 훑기 → 창마다 { d(원 차이), tot, p0, p1 } · 기록이 창을 못 덮으면 null
export function cvdWins(fl = [], now = Date.now(), wins = I4.cvd.wins) {
  const W = wins.map(w => w * 60e3), max = Math.max(...W), out = W.map(() => ({ d: 0, tot: 0, p0: NaN, p1: NaN }));
  if (!fl.length || !(fl[0].t <= now - Math.min(...W))) return wins.map(() => null); // 가장 짧은 창도 못 덮음
  for (let i = fl.length - 1; i >= 0; i--) {
    const x = fl[i]; if (x.t > now) continue; const age = now - x.t; if (age > max) break;
    const dv = x.b === 1 ? x.v : x.b === 0 ? -x.v : 0;
    for (let k = 0; k < W.length; k++) if (age <= W[k]) { const o = out[k]; o.d += dv; o.tot += x.v; if (!fin(o.p1)) o.p1 = x.p; o.p0 = x.p; }
  }
  return out.map((o, k) => (fl[0].t <= now - W[k] && o.tot > 0 ? o : null));
}
const zOf = (x, hs) => { let n = 0, s1 = 0, s2 = 0; for (const v of hs || []) if (fin(v)) { n++; s1 += v; s2 += v * v; } if (n < I4.cvd.histMin) return null; const m = s1 / n, sd = Math.sqrt(Math.max(0, (s2 - s1 * s1 / n) / (n - 1))); return sd > 0 ? (x - m) / sd : null; }; // 자기 기록 대비 z
// hist: { 5: [], 15: [], 30: [] } (지금 값 넣기 전 기록) → { sig, z, S(5분 차이 ÷ 거래대금), P(값 %), w, d }
export function cvdFeat(fl, now, hist = {}, o = I4.cvd) {
  const W = cvdWins(fl, now, o.wins); let best = null, any = null;
  W.forEach((x, k) => {
    if (!x) return; const w = o.wins[k], P = x.p0 > 0 ? (x.p1 / x.p0 - 1) * 100 : null, z = zOf(x.d, hist[w]);
    const e = { w, d: x.d, z: fin(z) ? r2(z) : null, P: fin(P) ? r3(P) : null };
    if (!any || (fin(e.z) && (!fin(any.z) || e.z > any.z))) any = e;
    if (fin(z) && z >= o.z && fin(P) && P <= o.pxMax && (!best || z > best.z)) best = e;
  });
  if (!any) return null;
  const x5 = W[0], S = x5 && x5.tot > 0 ? r3(x5.d / x5.tot) : null, e = best || any;
  return { sig: !!best, w: e.w, z: e.z, P: e.P, S, d: W.map(x => (x ? x.d : null)) };
}

// ── (d) 풋프린트 불균형 ──────────────────────────────────────────────────────
// 최근 1·3분 체결을 호가 단위 칸으로 → 매수/매도 ≥ 3:1 칸이 3칸↑ 연달아 (꼭대기가 지금 값 − 2칸 위) · 또는 지지 흡수
//  tick: 호가 단위 · absB: 🔬 매도 흡수(deskdeep tradeFeat) · supP: 지지(매수벽) 값 → { sig, N, R, D(지금 값 − 쌓인 칸 바닥 %), abs }
export function fpFeat(fl = [], now = Date.now(), px = 0, tick = 0, { absB = false, supP = 0 } = {}, o = I4.fp) {
  if (!(px > 0) || !(tick > 0) || !fl.length) return null;
  const max = Math.max(...o.wins) * 60e3; if (!(fl[0].t <= now - Math.min(...o.wins) * 60e3)) return null; // 1분도 못 덮으면 모름
  const Ms = o.wins.map(() => new Map());
  for (let i = fl.length - 1; i >= 0; i--) {
    const x = fl[i]; if (x.t > now) continue; const age = now - x.t; if (age > max) break; if (!(x.p > 0) || x.b < 0) continue;
    const L = Math.round(x.p / tick);
    o.wins.forEach((w, k) => { if (age <= w * 60e3) { const M = Ms[k], e = M.get(L) || M.set(L, { b: 0, s: 0 }).get(L); if (x.b === 1) e.b += x.v; else e.s += x.v; } });
  }
  const top = Math.round(px / tick); let best = null;
  for (const M of Ms) {
    if (M.size < o.stack) continue;
    let tot = 0; for (const e of M.values()) tot += e.b + e.s; const minV = o.minK * tot / M.size;
    const ks = [...M.keys()].sort((a, b) => a - b); let run = [];
    const close = () => { if (run.length >= o.stack && run.at(-1) >= top - o.near) { const R = run.reduce((a, L) => { const e = M.get(L); return a + Math.min(20, e.s > 0 ? e.b / e.s : 20); }, 0) / run.length; const c = { N: run.length, R: r2(R), lo: run[0] }; if (!best || c.N > best.N || (c.N === best.N && c.R > best.R)) best = c; } run = []; };
    for (const L of ks) { const e = M.get(L), ok = e.b >= o.ratio * e.s && e.b >= minV && e.b > 0; if (ok && (!run.length || L === run.at(-1) + 1)) run.push(L); else { close(); if (ok) run.push(L); } }
    close();
  }
  const abs = !!(absB && supP > 0 && px >= supP && (px / supP - 1) * 100 <= o.supPct);
  if (!best) return { sig: abs, N: 0, R: null, D: null, abs };
  return { sig: true, N: best.N, R: best.R, D: r3((px - best.lo * tick) / px * 100), abs };
}

// ── 줄 값 · 문장 ──────────────────────────────────────────────────────────
// 네 지표 → 데스크 줄 tv 에 붙일 숫자 (있는 것만 · 짧게)
export function i4Tv(b = null, fl = null) {
  const o = {}, put = (k, v, f = r2) => { if (fin(v)) o[k] = f(v); };
  if (b?.vw) { put('vwD', b.vw.D); put('vwM', b.vw.M, x => x); put('vwS', b.vw.S, r3); }
  if (fl?.cvd) { put('cvz', fl.cvd.z); put('cvS', fl.cvd.S, r3); put('cvP', fl.cvd.P, r3); }
  if (b?.orb) { put('orW', b.orb.W, r3); put('orA', b.orb.A, x => x); }
  if (fl?.fp) { put('fpN', fl.fp.N, x => x); put('fpR', fl.fp.R); put('fpD', fl.fp.D, r3); }
  return Object.keys(o).length ? o : null;
}
// 콘솔·결정 카드 한 줄: '📊 VWAP 회복 · 60분 아래 → 위 마감 · 거래 1.6배'
export function i4Say(k, x = {}) {
  if (k === 'vw') return `📊 VWAP 회복 · ${x.M}분 아래 → 위 마감 · 거래 ${x.vx}배${x.src === 'r' ? ' (60분 VWAP)' : ''}`;
  if (k === 'cvd') return `📊 누적 체결 차이 · ${x.w}분 z ${x.z} · 값 ${x.P > 0 ? '+' : ''}${x.P}%`;
  if (k === 'orb') return `📊 시간대 범위 돌파 · ${x.k === 'd' ? '0시 첫 60분' : `${String(x.k).slice(1)}시 첫 30분`} 고점 위 마감 · 폭 ${x.W}% · 거래 ${x.vx}배`;
  if (k === 'fp') return x.N ? `📊 풋프린트 · 매수 ${x.R}배 칸 ${x.N}개 연달아` : '📊 풋프린트 · 지지에서 매도 흡수';
  return '';
}
// 이 신호의 지금 값 (b: 봉 값 · fl: 체결 값)
export const i4Pick = (k, b, fl) => (k === 'vw' || k === 'orb' ? b?.[k] : fl?.[k]) || null;

// ── 그림자 증명 (체결·호가 기술과 같은 규칙: 40줄↑ · 평균 > 0 · t ≥ 2 · 🧪) ──
export const i4Proof = (rows = [], k) => flowProof(rows, k);
export const i4LiveSet = (rows = []) => new Set(I4_KEYS.filter(k => i4Proof(rows, k).live));
const dayI4 = (ds, now) => (((ds.days ||= {})[kstDay(now)] ||= { sig: 0, sh: 0, buy: 0 }).i4 ||= {});
// 📋 장치 현황판 한 줄: '📊 새 지표 4개: 오늘 신호 vw 3 · cvd 1 · orb 0 · fp 2 · 점수 기여 top vw'
export function i4Line(cfg = {}, ds = {}, rows = [], now = Date.now(), top = null) {
  if (ind4ModeOf(cfg) === 'off') return '📊 새 지표 4개: ⚙ 끔';
  const d = ds?.days?.[kstDay(now)]?.i4 || {};
  let tp = top; if (!tp) { const P = I4_KEYS.map(k => ({ k, p: i4Proof(rows, k) })).filter(x => x.p.n >= 5 && fin(x.p.m)).sort((a, b) => b.p.m - a.p.m)[0]; tp = P ? `${P.k} (그림자 ${P.p.m > 0 ? '+' : ''}${P.p.m}% · ${P.p.n}줄${P.p.live ? ' · 🟢 표' : ''})` : '—'; }
  return `📊 새 지표 4개: 오늘 신호 ${I4_KEYS.map(k => `${k} ${d[k] || 0}`).join(' · ')} · 점수 기여 top ${tp}`;
}
export const i4Ok = s => (typeof s === 'string' && s.startsWith('📊 새 지표 4개') && s.length <= 200 ? s : '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const i4Html = text => (i4Ok(text) ? `<p class="note ind4">${esc(text)}</p>` : '');
let lm = { at: 0, v: '' };
export const _resetI4Line = () => { lm = { at: 0, v: '' }; };
// 1분 메모 (☁️ 서버 stSlice 에서도 부름)
export function i4LineNow(cfg, dsFn, rowsFn, now = Date.now(), topFn = null) {
  if (lm.v && now - lm.at < I4.memoMs && now >= lm.at && lm.md === ind4ModeOf(cfg)) return lm.v;
  let v = ''; try { v = i4Line(cfg, dsFn() || {}, rowsFn() || [], now, topFn?.() || null); } catch { v = ''; }
  lm = { at: now, v, md: ind4ModeOf(cfg) }; return v;
}
// 유진 카드 한 줄: '📊 새 지표: 🌅 VWAP 회복 12/40 · …'
export function i4Chip(rows = []) {
  return I4_KEYS.map(k => { const p = i4Proof(rows, k), F = I4_FAM[k]; return `${F.emoji} ${F.ko} ${p.live ? '🟢 표' : `${Math.min(p.n, 40)}/40`}${fin(p.m) ? ` (${p.m > 0 ? '+' : ''}${p.m}%)` : ''}`; }).join(' · ');
}

// ── 엔진 메서드 (desk.js 가 i4Install 로 데스크 함수를 넘김 · 서로 부르는 고리 없음) ──
let H = null;
export const i4Install = h => { H = h; };
export const methods = {
  // 봉이 바뀔 때 (deskBarsChanged · 1분·5분): 닫힌 봉 값 (P = deskPrep 결과 다시 씀 · 새 계산은 오늘 VWAP·범위만)
  i4Bars(m, P, now = Date.now()) {
    const c = ((this.dkC ||= {})[m] ||= {});
    if (ind4ModeOf(this.cfg) === 'off' || !P?.S1?.n) { c.i4b = null; return null; }
    let vw = null, orb = null; try { vw = vwFeat(P.S5, P.S1, P.I1); } catch { vw = null; } try { orb = orbFeat(P.S5, P.S1, P.I1); } catch { orb = null; }
    return (c.i4b = { at: now, t: P.S1.t[P.S1.n - 1], vw, orb });
  },
  // 1초마다 (deskEval · 가족 합의 전): 체결 값은 5초에 한 번 · z 기록은 10초 표본 때 → { sig: {k: 값}, tv, keys }
  i4Now(m, now = Date.now(), { doSamp = false, px = 0, W = null } = {}) {
    const c = ((this.dkC ||= {})[m] ||= {});
    if (ind4ModeOf(this.cfg) === 'off') { c.i4 = null; return null; }
    const fl = this.dkFl?.[m] || [], h = (c.i4h ||= { 5: [], 15: [], 30: [] });
    if (doSamp || now - (c.i4fAt || 0) >= I4.flowMs) {
      c.i4fAt = now; let cvd = null, fp = null;
      try { cvd = cvdFeat(fl, now, h); } catch { cvd = null; }
      try { const tr = this.dpS?.[m]?.tr, sup = W?.fresh ? (W.bid || []).find(w => w.p <= px && w.p >= px * (1 - I4.fp.supPct / 100))?.p || 0 : 0; fp = fpFeat(fl, now, px, H?.tickOf?.(px) || 0, { absB: !!tr?.absB, supP: sup }); } catch { fp = null; }
      c.i4f = { at: now, cvd, fp };
      if (doSamp && cvd?.d) I4.cvd.wins.forEach((w, k) => { const d = cvd.d[k]; if (fin(d)) { h[w].push(d); if (h[w].length > I4.cvd.keep) h[w].splice(0, h[w].length - I4.cvd.keep); } }); // 지금 값은 z 를 센 뒤에 넣음
    }
    const b = c.i4b && now - c.i4b.at <= I4.barMs && (now - (c.i4b.t + 1) * 60e3) <= I4.barMs ? c.i4b : null, f = c.i4f && now - c.i4f.at <= 2 * I4.flowMs ? c.i4f : null;
    const sig = {}; for (const k of I4_KEYS) { const x = i4Pick(k, b, f); if (x?.sig) sig[k] = x; }
    const keys = Object.keys(sig);
    return (c.i4 = { at: now, sig, keys: keys.join(','), tv: i4Tv(b, f) });
  },
  // 증명된 신호 표 (1분 메모)
  i4Live(now = Date.now()) {
    const C = this.i4Pr; if (C && now - C.at < I4.memoMs && now >= C.at) return C.s;
    let s = new Set(); try { s = i4LiveSet(this.deskL().i4rows || []); } catch { s = new Set(); }
    this.i4Pr = { at: now, s }; return s;
  },
  // 가족 합의 전: 신호마다 그림자 (5분에 한 번) · 증명된 것만 가족 표 (deskConf 그대로 · 관문 안 풂)
  i4Add(m, now, f, fv, i4, { bid = 0, ask = 0, sp = 0 } = {}) {
    if (!i4 || ind4ModeOf(this.cfg) === 'off' || !i4.keys) return [];
    const c = ((this.dkC ||= {})[m] ||= {}), ca = (c.i4At ||= {}), v = this.deskL(), ds = this.deskS(), L = this.i4Live(now), used = [];
    for (const k of I4_KEYS) {
      if (!i4.sig[k]) continue;
      if (!(now - (ca[k] || 0) < I4.sigMs)) {
        ca[k] = now; const d = dayI4(ds, now); d[k] = (d[k] || 0) + 1; this.dkSaveLater?.();
        const pl = this.i4Plan(m, now, { bid, ask, sp });
        if (pl && (v.i4open ||= []).length < I4.openMax) { v.i4open.push({ at: now, m, id: k, bid: ask, ask, mk: 1, s: pl.s, tg: pl.tg, rt: pl.rt, st: 'wait', ...(i4.tv ? { tv: i4.tv } : {}) }); this.dkLogDirty = true; }
      }
      if (L.has(k)) { const F = I4_FAM[k]; f[F.fam] = true; (fv[F.fam] ||= []).push(F.vote); used.push(k); }
    }
    c.i4u = used;
    return used;
  },
  // 그림자 계획: 데스크 손절(구조·최소 폭·상한) · 목표 = 성격 배수 × ATR (deskEval 과 같은 규칙)
  i4Plan(m, now, { bid, ask, sp } = {}) {
    if (!H || !(bid > 0 && ask >= bid)) return null;
    const prof = this.deskS().prof?.[m] || {}, c = this.dkC?.[m] || {}, rt = H.costOf(m, this.cfg, { spreadPct: sp }), DK = H.DK;
    const sto = H.deskStop({ px: ask, atrPct: prof.atrPct, sK: prof.sK || DK.s0, swingLow: c.swing, wallP: 0, sp, rt, cap: H.capOf(this.cfg) }); if (sto.no) return null;
    const tg = r3((prof.tK || DK.t0) * (prof.atrPct > 0 ? prof.atrPct : sto.stopPct / (prof.sK || DK.s0)));
    return { s: sto.stopPct, tg, rt };
  },
  // 1초마다 그림자 걸음 (deskFast · 이번 초 lo·hi 지우기 전)
  i4Tick(Pq = {}, now = Date.now()) {
    const v = this.deskL(); if (!v.i4open?.length || !H) return 0;
    let ch = 0; const rt0 = 0.2;
    for (const sh of v.i4open) { const q = Pq[sh.m], px = this.prices?.[sh.m]; if (!(px > 0)) { if (now - sh.at > (H.DK.maxMin + 10) * 60e3) { sh.st = 'done'; sh.net = null; ch++; } continue; } const was = sh.st; H.shStep(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt ?? rt0 }); if (sh.st !== was) ch++; }
    const done = v.i4open.filter(s => s.st === 'done');
    if (done.length) { v.i4open = v.i4open.filter(s => s.st !== 'done'); v.i4rows ||= []; for (const s of done) if (fin(s.net)) v.i4rows.push({ t: s.at, m: s.m, id: s.id, net: s.net, win: s.win || 0, ...(s.tv ? { tv: s.tv } : {}) }); if (v.i4rows.length > I4.keep) v.i4rows.splice(0, v.i4rows.length - I4.keep); this.i4Pr = null; }
    if (ch) this.dkLogDirty = true;
    return ch;
  },
  // 콘솔·결정 카드 문장 (지금 켜진 신호 · 표가 된 것 먼저)
  i4Why(m) {
    const c = this.dkC?.[m], i4 = c?.i4; if (!i4?.keys) return '';
    const u = new Set(c.i4u || []), ks = Object.keys(i4.sig).sort((a, b) => (u.has(b) ? 1 : 0) - (u.has(a) ? 1 : 0));
    return ks.slice(0, 2).map(k => i4Say(k, i4.sig[k])).join(' · ');
  },
  // 줄 꼬리표: 지금 켜진 신호 키 ('vw,orb')
  i4Row(m, now = Date.now()) { const x = this.dkC?.[m]?.i4; return x?.keys && now - x.at <= 2e3 ? { i4: x.keys } : {}; },
};
