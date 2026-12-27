// 📊 v190 차트 특징 (시완 SIM 옆 · 코드 · AI 0원 · 그림자 → 증명 → 켬)
//  ① 여러 봉 방향 맞음 (mtf): 15분 · 1시간 · 4시간(1시간 닫힌 봉 4개씩 묶음 · 다 찬 묶음만) 봉마다 방향 +1 / 0 / −1 → 합 −3 ~ +3
//     방향: 봉 51개↑ = EMA20 > EMA50 이고 종가 > EMA20 → +1 (반대면 −1) · 봉 21~50개(4시간) = 종가 > EMA20 이고 EMA20 오름 → +1 (반대 −1) · 나머지 0
//  ② 자동 지지·저항 (sr): 1시간 닫힌 봉의 고점·저점 꼭지 (양옆 piv 개 봉보다 높음/낮음 · 오른쪽 piv 개 봉이 이미 닫혀 확인된 꼭지만 → 미래 엿보기 없음)
//     꼭지끼리 0.5 ATR 안이면 한 줄로 묶음 → 지금 값(마지막 닫힌 1시간 봉 종가) 위 가장 가까운 저항까지 r · 아래 지지까지 s (1시간 ATR14 단위)
//     nearR: r ≤ 0.5 (바로 위 저항) · nearS: s ≤ 0.5 (바로 아래 지지)
//  봉: 스캔이 이미 받은 15분봉·1시간봉 (market.js · 요청 0) · 회의 후보 점수판 줄에 mtf · sr { r, s } 기록 (그림자 · 돈·AI 0)
//  증명 (📋 v176 · 칸 3: up 오름 맞음 · nR 저항 근처 · nS 지지 근처): AI 직원이 본 TEAM 줄 · 닫힌 한국 날짜 · 같은 코인 60분 안은 한 번
//   날짜마다 (표시 줄 평균 xr − 나머지 평균 xr) → 8일↑ · 표시 줄 20개↑ · 날짜 t ≥ 기준 (up·nS: 📋 전체 기준 riskCrit · nR: 📏 barCrit, 아래쪽)
//   · up·nS 는 표시 줄 평균도 + · 새 날짜로 2번 연속 → 켬 · 증명이 풀리면 끔 (그 뒤 날짜로만 다시) · 켠 뒤 시험 기간 (probFail)
//  켜지면 (⚙ chartFeat 자동): 점수 합계 조정 (CF.adj): 오름 맞음 +0.3 · 저항 근처 −0.3 · 지지 근처 +0.2 (증명된 칸만) · 점수판 줄 cfA
//   ⚙ 그림자: 기록·증명만 · ⚙ 끔: 기록도 안 함 (예전 그대로)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, storeIssue, isEvidenceTeam } from './store.js';
import { preds } from './journal.js';
import { clusterRows } from './numbers.js';
import { dayT, kstDay, dayAdd, barCrit, BAR } from './scorebar.js';
import { riskCrit, heldCrit, famK, probFail } from './famcrit.js';
import { emaSeries, closedBars } from './biglane.js';
import { barStart } from './upgate.js';

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// adj: 켜졌을 때 합계 조정 (한 곳에서만) · near: '근처' 폭 (ATR) · cl: 꼭지 묶는 폭 (ATR) · piv: 꼭지 양옆 봉 수
export const CF = Object.freeze({
  e1: 20, e2: 50, piv: 3, atrN: 14, cl: 0.5, near: 0.5,
  adj: Object.freeze({ up: 0.3, nR: -0.3, nS: 0.2 }),
  minDays: BAR.minDays, minN: BAR.minN, looks: 2, clusterMin: BAR.clusterMin, lo: BAR.lo, hi: BAR.hi, waitH: 2, everyMin: 10, hist: 20,
});
export const CF_KEYS = Object.freeze(['up', 'nR', 'nS']);
export const CF_KO = Object.freeze({ up: '여러 봉 오름 맞음', nR: '바로 위 저항', nS: '바로 아래 지지' });
const DIR = { up: 1, nR: -1, nS: 1 }; // 증명 방향 (+: 표시 줄이 더 나음 · −: 더 나쁨)
export const CF_MODES = ['auto', 'shadow', 'off'];
export const cfMode = cfg => (CF_MODES.includes(cfg?.chartFeat) ? cfg.chartFeat : 'auto');
export const STATE_KEY = 'cfState';

// ── ① 여러 봉 방향 (순수) ──────────────────────────────────────────────────
// 봉 배열 (닫힌 봉만 · 오래된 것 → 최근) → +1 / 0 / −1 · 봉 모자람 → null
export function tfDir(bars) {
  const xs = (bars || []).map(b => +b.close).filter(fin);
  if (xs.length !== (bars || []).length || xs.length < CF.e1 + 1) return null;
  const px = xs.at(-1), e1 = emaSeries(xs, CF.e1);
  if (xs.length >= CF.e2 + 1) {
    const a = e1.at(-1), b = emaSeries(xs, CF.e2).at(-1);
    return a > b && px > a ? 1 : a < b && px < a ? -1 : 0;
  }
  const a = e1.at(-1), p = e1.at(-2);
  return px > a && a > p ? 1 : px < a && a < p ? -1 : 0;
}
// 1시간 닫힌 봉 → 4시간 봉 (한국 시각 0·4·8·12·16·20시 시작 · 4개가 다 있는 묶음만 = 다 닫힌 4시간 봉)
export function agg4h(c60) {
  const out = [], g = new Map();
  for (const b of c60 || []) {
    const t = barStart(b); if (!fin(t)) continue;
    const k = Math.floor((t + 9 * 3600e3) / (4 * 3600e3));
    if (!g.has(k)) { g.set(k, []); out.push(k); }
    g.get(k).push(b);
  }
  return out.map(k => g.get(k)).filter(a => a.length === 4).map(a => ({ t: a[0].t, open: a[0].open, high: Math.max(...a.map(b => b.high)), low: Math.min(...a.map(b => b.low)), close: a[3].close }));
}
// ── ② 지지·저항 (순수) ──────────────────────────────────────────────────────
export function atrAbs(cs, n = CF.atrN) {
  if (!cs || cs.length < n + 1) return null;
  let s = 0;
  for (let i = cs.length - n; i < cs.length; i++) { const pc = cs[i - 1].close; s += Math.max(cs[i].high - cs[i].low, Math.abs(cs[i].high - pc), Math.abs(cs[i].low - pc)); }
  return s / n;
}
// 확인된 꼭지만: i 의 오른쪽 piv 개 봉이 모두 있어야 (= 이미 닫힌 봉으로 확인됨)
export function pivots(cs, k = CF.piv) {
  const hi = [], lo = [];
  for (let i = k; i + k < (cs || []).length; i++) {
    let h = true, l = true;
    for (let j = i - k; j <= i + k && (h || l); j++) {
      if (j === i) continue;
      if (j < i ? cs[j].high >= cs[i].high : cs[j].high > cs[i].high) h = false;
      if (j < i ? cs[j].low <= cs[i].low : cs[j].low < cs[i].low) l = false;
    }
    if (h) hi.push(cs[i].high);
    if (l) lo.push(cs[i].low);
  }
  return { hi, lo };
}
// 값들 → 줄 (가까운 값끼리 w 안이면 한 줄 · 줄 값 = 평균)
export function levels(xs, w) {
  const v = (xs || []).filter(fin).sort((a, b) => a - b), out = [];
  let g = [];
  for (const x of v) { if (g.length && x - g[0] > w) { out.push(g.reduce((s, y) => s + y, 0) / g.length); g = []; } g.push(x); }
  if (g.length) out.push(g.reduce((s, y) => s + y, 0) / g.length);
  return out;
}
// 🧱 v228.89 줄마다 꼭지 수 (levels 와 같은 묶음 · 닿은 횟수) → [{ v, n }]
export function levelsN(xs, w) {
  const v = (xs || []).filter(fin).sort((a, b) => a - b), out = [];
  let g = [];
  const put = () => { if (g.length) out.push({ v: g.reduce((s, y) => s + y, 0) / g.length, n: g.length }); };
  for (const x of v) { if (g.length && x - g[0] > w) { put(); g = []; } g.push(x); }
  put();
  return out;
}
// 1시간 닫힌 봉 → { r, s } (ATR 단위 · 없으면 null) · 🧱 v228.89 rp: 위 저항까지 % · rn: 그 줄 꼭지 수 (닿은 횟수 · 저항이 없으면 null)
export function srOf(c60) {
  const atr = atrAbs(c60); if (!(atr > 0)) return null;
  const px = c60.at(-1).close, P = pivots(c60), L = levelsN([...P.hi, ...P.lo], CF.cl * atr);
  const up = L.filter(x => x.v > px), dn = L.filter(x => x.v < px);
  const R = up.length ? up.reduce((a, x) => (x.v < a.v ? x : a)) : null;
  // 🔧 ru: 줄 값 · 꼭지 수 (마지막 닫힌 봉 종가 − 2 ATR 위 · 가까운 것부터 5개) → 🧱 rsJudge 가 지금 가격으로 다시 잼 (닫힌 1시간 봉 종가는 최대 1시간 묵음)
  //  🔧 v228.92 종가 아래 줄이 5칸을 다 먹지 않게: 종가 − 2 ATR ~ 종가 줄 + 종가 위 가까운 5개 (지금 가격이 몇 줄 넘어도 그 위 줄을 봄)
  const ru = [...L.filter(x => x.v > px - 2 * atr && x.v <= px), ...up.slice().sort((a, b) => a.v - b.v).slice(0, 5)].sort((a, b) => a.v - b.v).map(x => [+x.v.toPrecision(8), x.n]);
  return { r: R ? r2((R.v - px) / atr) : null, s: dn.length ? r2((px - Math.max(...dn.map(x => x.v))) / atr) : null, rp: R && px > 0 ? r2((R.v / px - 1) * 100) : null, rn: R ? R.n : null, ru };
}
// ── 한 번에: 받은 봉 (만들어지는 봉 포함일 수 있음) + 결정 시각 at → { mtf, d:[15분,1시간,4시간], r, s } | null
//  at 에 닫힌 봉만 씀 → at 뒤 봉을 붙이거나 빼도 같은 값 (🔭 엿보기 검사 · 테스트)
export function cfOf(c15, c60, at = Date.now()) {
  try {
    const a = closedBars(c15, 15, at), b = closedBars(c60, 60, at);
    const d = [tfDir(a), tfDir(b), tfDir(agg4h(b))];
    const sr = b.length >= CF.atrN + 1 ? srOf(b) : null;
    const mtf = d.every(x => x != null) ? d[0] + d[1] + d[2] : null;
    if (mtf == null && !sr) return null;
    return { mtf, d, r: sr?.r ?? null, s: sr?.s ?? null, ...(sr ? { rk: 1, rp: sr.rp, rn: sr.rn, ru: sr.ru } : {}) }; // 🧱 v228.89 rk: 지지·저항을 잼 · rp·rn: 위 저항 % · 닿은 횟수
  } catch { return null; }
}
// 기록용 짧은 칸 (점수판 줄): mtf · sr { r, s }
export const cfRec = c => (c ? { ...(fin(c.mtf) ? { mtf: c.mtf } : {}), ...(fin(c.r) || fin(c.s) ? { sr: { r: fin(c.r) ? c.r : null, s: fin(c.s) ? c.s : null } } : {}) } : {});
// 표시 (기록 줄 또는 cfOf 결과)
export function cfFlags(p) {
  const mtf = fin(p?.mtf) ? p.mtf : null, r = fin(p?.sr?.r) ? p.sr.r : fin(p?.r) ? p.r : null, s = fin(p?.sr?.s) ? p.sr.s : fin(p?.s) ? p.s : null;
  return { has: mtf != null || r != null || s != null, up: mtf === 3, nR: r != null && r <= CF.near, nS: s != null && s <= CF.near, mtf, r, s, sr: r != null || s != null };
}
// 🔧 v190 검사: 칸마다 잴 수 있었던 줄만 비교 (up: mtf 있음 · nR·nS: 지지·저항 계산됨 (ATR 있음) · 한쪽 줄 없음은 '근처 아님'으로 셈)
export const cfKnown = (f, key) => (key === 'up' ? f?.mtf != null : !!f?.sr);
// 🔧 v190 검사: 점수판 기록 합계 = 차트 특징 조정 전 (🤝 cbT 처럼 · 다른 장치 근거가 CF 켜짐과 무관하게 같게) · 조정 합계는 cfT
export const preCnb = b => (b?.cbA && fin(b.cbT) ? b.cbT : b?.total);
// 🔧 v195 검사: 📐 차트 단타로 더해진 몫(suD)도 뺌 → 기록 total·판정·gap 은 예전 합계 (🎯 관문·🤝·🏆·⭐ 점수대 증명이 예전 식 그대로) · 실제 합계는 tSu
export const cfBase = b => { let t = preCnb(b); if (fin(b?.suD) && b.suD && fin(t)) t = rnd(t - b.suD, 2); return fin(b?.cfA) && b.cfA && fin(t) ? rnd(t - b.cfA, 2) : t; };
// 켜진 칸 → 합계 조정 (on: { up, nR, nS } true 인 칸만)
export function cfAdj(c, on) {
  if (!c || !on) return 0;
  const f = cfFlags(c); let a = 0;
  for (const k of CF_KEYS) if (on[k] && f[k]) a += CF.adj[k];
  return rnd(a, 2);
}
// 계산 보기 한 줄 · 사무실 말 (짧게)
export function cfLine(c) {
  const f = cfFlags(c); if (!f.has) return '';
  const pa = [];
  if (f.mtf != null) pa.push(`봉 방향 ${f.mtf > 0 ? '+' : ''}${f.mtf}${f.mtf === 3 ? ' (다 오름)' : f.mtf === -3 ? ' (다 내림)' : ''}`);
  if (f.r != null) pa.push(`저항 ${f.r} ATR 위${f.nR ? ' ⚠' : ''}`);
  if (f.s != null) pa.push(`지지 ${f.s} ATR 아래`);
  return `📊 ${pa.join(' · ')}`;
}

// ── 증명 (순수) ─────────────────────────────────────────────────────────────
// 예측 기록 → 줄 [{ t, d, m, y, f }] (AI 직원이 본 TEAM 줄 · 채점됨 · 특징 있음 · before 날 전만)
export function cfRows(list = [], before = '9999-99-99') {
  const out = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || p.expired || !fin(p.xr)) continue;
    const f = cfFlags(p); if (!f.has) continue;
    const t = Date.parse(p.at); if (!fin(t) || typeof p.market !== 'string') continue;
    const d = kstDay(t); if (!(d < before)) continue;
    out.push({ t, d, m: p.market, y: clamp(p.xr, CF.lo, CF.hi), f });
  }
  return out.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
}
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
// 칸 하나: from 날 뒤만 · held: 켜진 동안 켤 때 K
export function cfProof(rows, key, from = null, held = undefined) {
  const R = (rows || []).filter(r => (!from || r.d > from) && cfKnown(r.f, key)), days = new Map();
  const A = clusterRows(R.filter(r => r.f[key]), CF.clusterMin), Bx = clusterRows(R.filter(r => !r.f[key]), CF.clusterMin);
  for (const r of A) { const x = days.get(r.d) || { a: [], b: [] }; x.a.push(r.y); days.set(r.d, x); }
  for (const r of Bx) { const x = days.get(r.d) || { a: [], b: [] }; x.b.push(r.y); days.set(r.d, x); }
  const ds = [...days.entries()].filter(([, x]) => x.a.length && x.b.length).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, x]) => avg(x.a) - avg(x.b));
  const T = dayT(ds), dir = DIR[key];
  const crit = r2(dir > 0 ? (held === undefined ? riskCrit(T.B, barCrit, CF_KEYS.length - 1) : heldCrit(T.B, barCrit, CF_KEYS.length - 1, held)) : barCrit(T.B));
  const mA = A.length ? avg(A.map(r => r.y)) : null, enough = T.B >= CF.minDays && A.length >= CF.minN;
  const ok = enough && T.t != null && T.m != null && dir * T.m > 0 && dir * T.t >= crit && (dir < 0 || mA > 0);
  return { key, B: T.B, n: A.length, m: r2(T.m), t: r2(T.t), crit, mA: r2(mA), ok };
}
// 하루 한 번 (순수): 칸마다 2번 연속 → 켬 · 켜진 동안 증명이 풀리거나 시험 기간 실패 → 끔 (cut 뒤 날짜로만 다시)
export function cfStep(s0, rows, today, now = Date.now()) {
  const s = { ...(s0 && typeof s0 === 'object' ? s0 : {}) }, changes = [];
  if (s.seen === today) return { s, changes };
  s.seen = today;
  for (const k of CF_KEYS) {
    const g = { on: false, up: 0, ...(s[k] || {}) };
    const P = cfProof(rows, k, g.cut || null, g.on && DIR[k] > 0 ? (g.k ?? null) : undefined);
    g.look = { day: today, B: P.B, n: P.n, m: P.m, t: P.t, crit: P.crit, ok: P.ok };
    if (!g.on) {
      g.up = P.ok ? Math.min(CF.looks, (g.up || 0) + 1) : 0;
      if (g.up >= CF.looks && (DIR[k] <= 0 || refOk(`cf:${k}`, refDay(P), { ko: `📊 차트 특징 ${k}`, now }))) { Object.assign(g, { on: true, up: 0, at: now, from: dayAdd(today, -1), k: DIR[k] > 0 ? famK() : null }); changes.push({ kind: 'on', key: k, ...P }); }
    } else {
      const W = cfProof(rows, k, g.from || null, g.k ?? null), pf = DIR[k] > 0 && probFail(W.B, W.mA);
      g.look.pB = W.B; g.look.pM = W.mA;
      if (!P.ok || pf) { Object.assign(g, { on: false, up: 0, at: now, cut: dayAdd(today, -1), k: null }); changes.push({ kind: 'off', key: k, why: pf ? 'probation' : 'proof', ...P }); }
    }
    s[k] = g;
  }
  return { s, changes };
}

// ── 저장 · 틱 ──────────────────────────────────────────────────────────────
export const cfState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 켜진 칸 (⚙ 자동일 때만 실제로 씀) → { up, nR, nS } | null
export function cfOn(cfg, st = cfState()) {
  if (cfMode(cfg) !== 'auto') return null;
  const on = Object.fromEntries(CF_KEYS.map(k => [k, st?.[k]?.on === true]));
  return CF_KEYS.some(k => on[k]) ? on : null;
}
// 10분마다 (하루 한 번만 실제로 셈): 닫힌 날짜(어제까지 · 채점 2시간 기다림)로 증명
export function cfTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = cfMode(cfg), st = cfState(), today = kstDay(now);
  if (mode === 'off') { if (CF_KEYS.some(k => st[k]?.on || st[k]?.up)) { for (const k of CF_KEYS) st[k] = st[k]?.cut ? { cut: st[k].cut } : {}; save(STATE_KEY, st); } return null; } // ⚙ 끔 → 켬·증명 지움 (cut 은 남김)
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null; // 🛡 점수판 기록이 깨진 동안은 안 셈
  if (st.seen === today) return null;
  if (now < Date.parse(today + 'T00:00:00Z') - 9 * 3600e3 + CF.waitH * 3600e3) return null; // 어제 줄 채점 기다림
  const { s, changes } = cfStep(st, cfRows(list || preds(), today), today, now);
  if (changes.length) s.hist = [...changes.map(c => ({ at: now, day: today, kind: c.kind, key: c.key, B: c.B, n: c.n, m: c.m, t: c.t, mode })), ...(s.hist || [])].slice(0, CF.hist);
  save(STATE_KEY, s);
  return { changes: changes.map(c => ({ ...c, mode })) };
}
export const cfText = c => (c.kind === 'on'
  ? `📊 차트 특징 '${CF_KO[c.key]}' 증명${c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : ''}: ${c.B}일 · 표시 후보 ${c.n}개 · 날짜 차이 평균 ${c.m > 0 ? '+' : ''}${c.m}%p (t ${c.t} · 기준 ${c.crit}) → 점수 ${CF.adj[c.key] > 0 ? '+' : ''}${CF.adj[c.key]}`
  : `📊 차트 특징 '${CF_KO[c.key]}' 끔: ${c.why === 'probation' ? '켠 뒤 성적이 + 가 아님' : '증명 풀림'} (${c.B}일 · t ${c.t ?? '—'}) → 점수 조정 안 함`);

// ── 엔진 메서드 ──────────────────────────────────────────────────────────────
export const methods = {
  cfTick(now = Date.now()) {
    if (now - (this.cfPolled || 0) < CF.everyMin * 60e3) return null;
    this.cfPolled = now;
    let r = null;
    try { r = cfTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = cfText(c); if (c.mode === 'auto') this.ui.say('SIM', t); else this.log(t, 'SIM'); }
    return r;
  },
  // 회의 ctx.chartFeat: () → { rec(기록함), on(켜진 칸 | null) } | null (⚙ 끔)
  cfFor() { return () => { try { if (cfMode(this.cfg) === 'off') return null; return { rec: true, on: cfOn(this.cfg) }; } catch { return null; } }; },
};
