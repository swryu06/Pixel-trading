// 🎯🔭 v228.51 시완 통과 순서 · 더 넓게 훑기 (대표님 "1,2" · 코드 · AI 0원 · 심사는 여전히 회의당 최대 3개)
//  ① 🎯 통과 순서: 회의 후보(🗣 합의·점수 순위 · 바닥·🤖 1점 이하 처리는 그대로)마다
//     P(승우 매수까지 통과) = 작은 로지스틱 (다인 거절 예측 기록 dprLog + 이 장치 기록 · 최근 반감기 2일 · 승우 Haiku 줄 30개↑면 그 줄만)
//     × max(0, 기대 순수익) (🎯 기대 수익 · 📐 자리 기대 · 🔎 장면 기대 · 없으면 점수판 xr 보정) + 작은 탐색 몫
//     → 높은 순으로 줄 세워 심사 3자리를 줌 (자격은 안 바꿈 · 순서만)
//  ② 🔭 넓게 훑기: 1단계 점수 다음 순위 30개(깊게 볼 자리 밖) 중 스캔마다 10개씩 돌려 봉만 받아 봄 (받은 시세 · 같은 빗썸 · 요청 한도 그대로)
//     → 회의 후보 수(10)는 그대로, ①과 같은 점수로 가장 낮은 후보를 바꿈 (고른 코인·부른 코인은 안 바꿈 · 들고 있는·대기·막힌·경고 코인은 안 넣음)
//  🕯 그림자 먼저: 회의마다 지금 순서·새 순서가 심사 3자리에 보낼 후보를 적고 → 승우 결과(심사한 후보) · 점수판 xr(규칙대로 팔았으면 · 비용 뺌)로 채점
//  ✅ 증명(⚙ 자동): 순서가 다른 정기 회의 40번↑ · 예측 통과율(새 > 지금) · 실제 통과율(심사한 후보 중 새 순서 3자리 안 > 지금) · 짝 비교 xr t > −0.5
//     ② 는 ①이 실전일 때 + 넓게 훑기 그림자 40번↑ (바꿀 후보 xr − 바뀔 후보 xr 짝 t > −0.5)
//  ↩ 되돌리기: 실전 뒤 회의 20번의 실제 산 거래 합 < 0 이고 같은 회의 지금 순서 추정보다 나쁘면 3일 그림자로
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { dprLog, dprFeat, dprLab } from './dainpred.js';
import { preds, trades, simcal } from './journal.js';
import { exitWalk } from './analog.js';
import { protectTrades, coinHits } from './risk.js';

export const SP = Object.freeze({
  key: 'simPassSt', log: 'simPassLog', keep: 250, keepW: 200,
  half: 2 * 86400e3, hkMin: 30, minRows: 40, iters: 160, lr: 0.4, l2: 0.02,
  top: 3, ex: 0.02, pBase: 0.25,
  proofN: 40, tMin: -0.5, realMin: 8, outMin: 3, joinMin: 15, gradeMin: 70, doneMin: 180,
  actN: 20, offDays: 3, chkMin: 10, memoMs: 10 * 60e3,
  wideBand: 30, wideX: 10, swapMax: 3, wideN: 40, anMin: 60, dueMax: 3, wCover: 0.9,
});
const fin = Number.isFinite, r3 = x => Math.round(x * 1000) / 1000, r2 = x => Math.round(x * 100) / 100;
const KF = ['g', 'r30', 'pos', 'vw', 'sp', 'by', 'hs', 'hc'], KS = ['r30', 'pos', 'vw', 'hs', 'hc']; // 회의 · 훑기(점수 여유·호가·체결 모름)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SP_MODES = ['auto', 'shadow', 'off'];
export const spMode = cfg => (SP_MODES.includes(cfg?.simPass) ? cfg.simPass : 'auto');
export const spState = () => { try { const s = load(SP.key, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
const putSt = s => { try { save(SP.key, s); } catch { /* 기록만 */ } return s; };
export const spLog = () => { try { const a = load(SP.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const putLog = a => { try { const m = a.filter(r => r?.k !== 'w').slice(-SP.keep), w = a.filter(r => r?.k === 'w').slice(-SP.keepW); save(SP.log, [...m, ...w].sort((x, y) => x.at - y.at)); } catch { /* 기록만 */ } };
// 실전 순서를 쓰나 (⚙ 자동 + 증명 + 쉬는 중 아님)
export const spLive = (cfg, st = spState(), now = Date.now()) => spMode(cfg) === 'auto' && st.on === true && !(fin(st.offUntil) && now < st.offUntil);
export const spWideLive = (cfg, st = spState(), now = Date.now()) => spLive(cfg, st, now) && st.w === true;
// 승우 Haiku 줄 (acehk 꼬리표가 있으면)
export const isHk = x => !!x && (x.hk === 1 || x.hk === true || x.ace === 'hk' || x.ace?.ace === 'hk' || x.ace?.hk === 1);

// ── 특징 ────────────────────────────────────────────────────────────────
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();
// dprFeat 모양 → 학습 칸 (시각은 원형)
export function spVec(f = {}) {
  const o = {}; for (const k of ['g', 'r30', 'pos', 'vw', 'sp', 'by']) if (fin(f?.[k])) o[k] = +f[k];
  if (fin(f?.hr)) { o.hs = Math.sin(f.hr / 24 * 2 * Math.PI); o.hc = Math.cos(f.hr / 24 * 2 * Math.PI); }
  return o;
}
// 훑기 단계 특징 (받은 5분봉만 · 1분봉 요청 없음): 30분 등락 · 1시간 위치(0~100) · 1시간 VWAP 대비
export function spScanFeat(c5 = [], at = Date.now()) {
  const b = (c5 || []).filter(k => k && k.close > 0), n = b.length; if (n < 13) return { hr: kstHour(at) };
  const px = b[n - 1].close, h = b.slice(-12), hi = Math.max(...h.map(k => k.high)), lo = Math.min(...h.map(k => k.low));
  const vol = h.reduce((s, k) => s + (+k.volume || 0), 0), vw = vol > 0 ? h.reduce((s, k) => s + (k.high + k.low + k.close) / 3 * (+k.volume || 0), 0) / vol : null;
  const p6 = b[n - 7]?.close;
  return { r30: p6 > 0 ? r2((px / p6 - 1) * 100) : null, pos: hi > lo ? Math.round((px - lo) / (hi - lo) * 100) : null, vw: vw > 0 ? r2((px / vw - 1) * 100) : null, hr: kstHour(at) };
}

// ── 🎯 통과 확률: 작은 로지스틱 (가중 · L2) ─────────────────────────────
// 배울 줄: [{ at, f(dprFeat), y(1 통과), hk? }] · 다인 기록 + 이 장치 회의 결과 (같은 코인 3분 안은 한 줄)
export function spRows(dl = dprLog(), sl = spLog()) {
  const out = [], seen = new Map();
  for (const r of dl || []) {
    if (!r || r.s || !r.f || !r.m || !(r.y === 0 || r.y === 1) || !fin(r.at)) continue;
    out.push({ at: r.at, m: r.m, f: r.f, y: 1 - dprLab(r), ...(isHk(r) ? { hk: 1 } : {}) });
    (seen.get(r.m) || seen.set(r.m, []).get(r.m)).push(r.at);
  }
  for (const r of sl || []) {
    if (r?.k !== 'm' || !r.r) continue;
    for (const [m, y] of Object.entries(r.r)) {
      const f = r.f?.[m]; if (!f || !(y === 0 || y === 1)) continue;
      if ((seen.get(m) || []).some(t => Math.abs(t - r.at) < 3 * 60e3)) continue;
      out.push({ at: r.at, m, f, y, ...(r.hk ? { hk: 1 } : {}) });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
// 학습: keys 칸 · 반감기 가중 · Haiku 줄 30개↑면 그 줄만 → { w, b, mu, sd, keys, n, base, hk } (모자라면 null · base 만)
export function spTrain(rows, keys = KF, now = Date.now()) {
  let R = (rows || []).filter(r => r && r.f && (r.y === 0 || r.y === 1));
  const hkR = R.filter(r => r.hk); let hk = 0;
  if (hkR.length >= Math.max(SP.hkMin, SP.minRows)) { R = hkR; hk = 1; } // 🔧 v228.51 검사: Haiku 줄만으로 무게를 맞출 수 있을 때만 (30~39줄이면 P 가 모두 같아짐)
  const W = R.map(r => Math.pow(0.5, Math.max(0, now - r.at) / SP.half)), sw = W.reduce((s, x) => s + x, 0);
  const base = sw > 0 ? (R.reduce((s, r, i) => s + W[i] * r.y, 0) + SP.pBase * 2) / (sw + 2) : SP.pBase;
  if (R.length < SP.minRows || !(sw > 0)) return { base: r3(base), n: R.length, hk, w: null };
  const X = R.map(r => spVec(r.f)), mu = {}, sd = {};
  for (const k of keys) {
    let s = 0, c = 0; X.forEach((x, i) => { if (fin(x[k])) { s += W[i] * x[k]; c += W[i]; } }); mu[k] = c > 0 ? s / c : 0;
    let v = 0; X.forEach((x, i) => { if (fin(x[k])) v += W[i] * (x[k] - mu[k]) ** 2; }); sd[k] = c > 0 && v > 0 ? Math.sqrt(v / c) : 1;
  }
  const Z = X.map(x => keys.map(k => (fin(x[k]) ? (x[k] - mu[k]) / sd[k] : 0)));
  const w = keys.map(() => 0); let b = Math.log(base / (1 - base));
  for (let it = 0; it < SP.iters; it++) {
    const gw = keys.map(() => 0); let gb = 0;
    for (let i = 0; i < Z.length; i++) {
      let s = b; for (let j = 0; j < w.length; j++) s += w[j] * Z[i][j];
      const e = (1 / (1 + Math.exp(-s)) - R[i].y) * W[i]; gb += e; for (let j = 0; j < w.length; j++) gw[j] += e * Z[i][j];
    }
    b -= SP.lr * gb / sw; for (let j = 0; j < w.length; j++) w[j] -= SP.lr * (gw[j] / sw + SP.l2 * w[j]);
  }
  return { w, b, mu, sd, keys, n: R.length, base: r3(base), hk };
}
export function spProb(model, f) {
  if (!model) return SP.pBase;
  if (!model.w) return model.base;
  const x = spVec(f); let s = model.b;
  model.keys.forEach((k, j) => { if (fin(x[k])) s += model.w[j] * (x[k] - model.mu[k]) / model.sd[k]; });
  return 1 / (1 + Math.exp(-s));
}
let mMemo = null; // 10분 기억 (회의마다 다시 배우지 않게)
export function spModels(now = Date.now(), force = false) {
  if (!force && mMemo && now - mMemo.at < SP.memoMs && now >= mMemo.at) return mMemo;
  let rows = []; try { rows = spRows(); } catch { rows = []; }
  mMemo = { at: now, full: spTrain(rows, KF, now), scan: spTrain(rows, KS, now), coin: rows.reduce((o, r) => ((o[r.m] = (o[r.m] || 0) + 1), o), {}) };
  return mMemo;
}
export const _resetSp = () => { mMemo = null; xrMemo = null; evMemo = null; rot = 0; barsOf = null; };

// ── 기대 순수익 (비용 뺀 % · 있는 모델 순서) ───────────────────────────
// 점수판 xr 보정: 최근 TEAM 줄 xr ~ a + b × 점수 여유 (30줄↑ · 아니면 null)
let xrMemo = null;
export function xrCal(list = null, now = Date.now()) {
  if (!list && xrMemo && now - xrMemo.at < SP.memoMs && now >= xrMemo.at) return xrMemo.c;
  let L = list; if (!L) { try { L = preds(); } catch { L = []; } }
  const P = (L || []).filter(p => p?.src === 'TEAM' && !p.expired && fin(p.xr) && fin(+p.total) && fin(+p.need)).slice(-300);
  let c = null;
  if (P.length >= 30) {
    const xs = P.map(p => (fin(+p.cfT) ? +p.cfT : +p.total) - +p.need), ys = P.map(p => p.xr), mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
    const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0), sxy = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0), sl = sxx > 0 ? sxy / sxx : 0;
    c = { a: r3(my - sl * mx), b: r3(sl), mx: r3(mx), n: P.length };
  }
  if (!list) xrMemo = { at: now, c };
  return c;
}
export function spNet(b, pick, cal = xrCal(), g = null) {
  for (const v of [b?.ev, b?.su?.ev, pick?.su?.ev, (pick?.sim?.knn?.gd || pick?.sim?.knn?.gw) && +pick.sim.knn.ev > 0 ? null : pick?.sim?.knn?.ev /* 🛡 v228.x 거꾸로 구간의 + 값은 안 씀 */]) if (v != null && fin(+v)) return +v;
  if (!cal) return null;
  return r3(cal.a + cal.b * (fin(g) ? g : cal.mx));
}
// 점수 = P × max(0, E) + 탐색 (P 비례 · 드물게 본 코인일수록 조금 더)
export function spScore(p, e, nCoin = 0) { const pp = fin(p) ? p : SP.pBase; return r3(pp * Math.max(0, fin(e) ? e : 0) + SP.ex * pp * (1 + 1 / Math.sqrt(1 + (nCoin || 0)))); }

// ── ① 회의 순서 ─────────────────────────────────────────────────────────
// ranked: 🗣 심사 후보 (odPick 뒤 앞 5개 · 🤖 처리 그대로) · isCut: 🤖 걸러질 후보(자리 안 씀) · grp(b): 묶음 (코드 점수 1 넘는 후보 0 먼저 · 묶음 안에서만 바꿈)
//  feat(b) → dprFeat · pickOf(b) → 스캔 후보 → { cands(쓸 순서), rec(그림자 줄) } · 정기 회의만 (긴급·수동은 예전 순서) · 후보 묶음은 안 바꿈 (순서만)
export function spMeet({ ranked = [], isCut = () => false, grp = () => 0, feat = () => ({}), pickOf = () => null, cfg = {}, via = 'meet', now = Date.now(), top = SP.top, hk = false } = {}) {
  const cur = ranked;
  if (spMode(cfg) === 'off' || via !== 'meet' || ranked.length < 2) return { cands: cur, rec: null };
  const M = spModels(now), cal = xrCal(null, now), P = {}, E = {}, S = {}, F = {};
  for (const b of ranked) {
    const f = feat(b) || {}; F[b.market] = f;
    P[b.market] = r3(spProb(M.full, f)); E[b.market] = spNet(b, pickOf(b), cal, f.g);
    S[b.market] = spScore(P[b.market], E[b.market], M.coin?.[b.market] || 0);
  }
  const G = b => { try { return +grp(b) || 0; } catch { return 0; } };
  const nw = ranked.map((b, i) => [b, i]).sort((x, y) => G(x[0]) - G(y[0]) || S[y[0].market] - S[x[0].market] || x[1] - y[1]).map(x => x[0]);
  const slots = cs => cs.filter(b => !isCut(b)).slice(0, top).map(b => b.market);
  const c3 = slots(cur), n3 = slots(nw), live = spLive(cfg, spState(), now);
  const keep = new Set([...c3, ...n3]);
  const rec = { k: 'm', at: now, cur: c3, nw: n3, live: live ? 1 : 0, p: pick(P, keep), e: pick(E, keep), f: pick(F, keep), ...(hk ? { hk: 1 } : {}) };
  try { const a = spLog(); a.push(rec); putLog(a); } catch { /* 기록만 */ }
  return { cands: live ? nw : cur, rec, live };
}
const pick = (o, keep) => Object.fromEntries(Object.entries(o).filter(([k]) => keep.has(k)));
// 심사 결과 (승우까지 통과 1 · 아니면 0) → 가장 최근 회의 줄 (30분 안 · 그 후보가 3자리 안일 때)
export function spSeen(market, pass, { now = Date.now(), hk = false } = {}) {
  try {
    const a = spLog();
    for (let i = a.length - 1; i >= 0; i--) {
      const r = a[i]; if (r?.k !== 'm') continue; if (now - r.at > 30 * 60e3) break;
      if (![...(r.cur || []), ...(r.nw || [])].includes(market)) continue;
      r.r = { ...(r.r || {}), [market]: pass ? 1 : 0 }; if (hk) r.hk = 1; putLog(a); return true;
    }
  } catch { /* 기록만 */ }
  return false;
}

// ── ② 넓게 훑기 ─────────────────────────────────────────────────────────
let rot = 0, barsOf = null;
export const spBars = fn => { barsOf = typeof fn === 'function' ? fn : null; }; export const spBarsOf = m => barsOf?.(m) || null; // market.js 가 5분봉 기억(hist5)을 읽는 함수를 넘김 (그림자 채점 · 요청 0)
// 이번 스캔에 더 볼 코인: 1단계 점수 순 깊게 볼 자리 밖 다음 30개 중 10개씩 돌아가며 (들고 있는·대기·막힌·🆕 신규 감시 코인 뺌)
// 🔧 v228.51 검사: 바꿔 넣은 코인 중 65분 지나도 채점 못 한 것은 최대 3개 먼저 (5분봉 기억을 새로 받아 오른 코인만 채점되는 쏠림 막기)
export function spWideList(w1, pool = [], cfg = {}, sp = null, { skip = [], log = null, now = Date.now() } = {}) {
  if (spMode(cfg) === 'off' || !w1?.list?.length || !sp) return [];
  const inP = new Set(pool), held = new Set(sp.held || []), blk = new Set(sp.blk || []), sk = new Set(skip || []);
  const okM = m => !inP.has(m) && !held.has(m) && !blk.has(m) && !sk.has(m);
  const all = w1.list.map(x => x.market).filter(okM), band = all.slice(0, SP.wideBand);
  const allS = new Set(all), due = [];
  for (const r of log || spLog()) {
    if (r?.k !== 'w' || now - r.at < (SP.anMin + 5) * 60e3 || now - r.at > 16 * 3600e3) continue;
    for (const x of r.x || []) if (x.xn === undefined && allS.has(x.m) && !due.includes(x.m)) due.push(x.m);
  }
  const out = due.slice(0, SP.dueMax);
  if (!band.length) return out;
  const n = Math.min(SP.wideX, band.length);
  for (let i = 0; i < n; i++) out.push(band[(rot + i) % band.length]);
  rot = (rot + n) % Math.max(1, band.length);
  return [...new Set(out)];
}
const scanScore = (M, cal, s, at) => { const f = spScanFeat(s.c5, at), p = spProb(M.scan, f), e = spNet(null, s, cal, null); return { f, pp: r3(p), e, s: spScore(p, e, M.coin?.[s.market] || 0) }; };
// 회의 후보 (picks) ↔ 더 본 코인 (xs): 가장 낮은 후보를 더 높은 코인으로 (최대 3개 · 고른·부른 코인은 그대로) → 실전이면 바꾼 목록 · 그림자면 원래 목록
export function spWide(picks = [], xs = [], cfg = {}, { now = Date.now(), log = () => {} } = {}) {
  if (spMode(cfg) === 'off' || !xs.length || !picks.length) return picks;
  const M = spModels(now), cal = xrCal(null, now), inP = new Set(picks.map(p => p.market));
  const P = picks.map(p => ({ p, ...scanScore(M, cal, p, now) })), X = xs.filter(s => !inP.has(s.market)).map(s => ({ p: s, ...scanScore(M, cal, s, now) })).sort((a, b) => b.s - a.s);
  const low = P.filter(x => !x.p.fav && !x.p.focus).sort((a, b) => a.s - b.s), sw = [];
  for (const x of X) { if (sw.length >= SP.swapMax) break; const o = low[sw.length]; if (!o || !(x.s > o.s + 1e-9)) break; sw.push([x, o]); }
  if (!sw.length) return picks;
  const live = spWideLive(cfg, spState(), now);
  const rec = { k: 'w', at: now, live: live ? 1 : 0, x: sw.map(([x]) => ({ m: x.p.market, s: x.s, px: x.p.sim?.price || x.p.f?.price, st: x.p.sim?.stopPct, tg: x.p.sim?.targetPct, rt: x.p.sim?.rtPct || 0 })), o: sw.map(([, o]) => ({ m: o.p.market, s: o.s })) };
  try { const a = spLog(); a.push(rec); putLog(a); } catch { /* 기록만 */ }
  if (!live) return picks;
  const out = picks.slice(); for (const [x, o] of sw) { const i = out.indexOf(o.p); if (i >= 0) { x.p.spx = 1; out[i] = x.p; } }
  try { log(`🔭 넓게 훑기: ${sw.map(([x, o]) => `${x.p.name || x.p.market} → ${o.p.name || o.p.market} 자리`).join(' · ')} (통과 가능성 × 기대 순수익)`); } catch { /* 말만 */ }
  return out;
}

// ── 🕯 채점 ─────────────────────────────────────────────────────────────
function teamIdx(list) {
  const by = new Map();
  for (const p of list || []) if (p?.src === 'TEAM' && !p.expired && fin(p.xr) && p.market) { const t = Date.parse(p.at); if (fin(t)) (by.get(p.market) || by.set(p.market, []).get(p.market)).push([t, p.xr]); }
  return by;
}
const near = (idx, m, at, mins) => { let best = null, bd = Infinity; for (const [t, v] of idx.get(m) || []) { const d = Math.abs(t - at); if (d <= mins * 60e3 && d < bd) { bd = d; best = v; } } return best; };
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export function pairT(ds) { const n = ds.length; if (n < 2) return null; const m = mean(ds), v = ds.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? r2(m / Math.sqrt(v / n)) : m > 0 ? 99 : m < 0 ? -99 : 0; }
// 차례로 심사 · 통과하면 멈춤 → 기대 매수 수 · 기대 값 (심사한 후보는 실제 결과)
export function seqEv(ms, p = {}, r = {}, xr = {}) {
  let left = 1, buy = 0, val = 0;
  for (const m of ms) { const q = r[m] === 1 ? 1 : r[m] === 0 ? 0 : fin(p[m]) ? p[m] : SP.pBase; buy += left * q; if (fin(xr[m])) val += left * q * xr[m]; left *= 1 - q; }
  return { buy: r3(buy), val: r3(val) };
}
// 이 회의에서 실제로 산 거래 (같은 코인 · 회의 뒤 30분 안 연 거래 · 비용 뺀 %)
function boughtSum(rec, T) {
  let s = 0, n = 0;
  for (const m of Object.keys(rec.r || {}).filter(m => rec.r[m] === 1)) {
    const t = (T || []).find(x => x?.market === m && fin(x.pct) && !x.gone && (Date.parse(x.opened || x.at) || 0) >= rec.at - 60e3 && (Date.parse(x.opened || x.at) || 0) <= rec.at + 30 * 60e3);
    if (t) { s += t.pct; n++; }
  }
  return { s: r2(s), n };
}
let evMemo = null;
export function spEval({ log = spLog(), list = null, trs = null, now = Date.now(), from = 0 } = {}) {
  let L = list; if (!L) { try { L = preds(); } catch { L = []; } }
  const idx = teamIdx(L), M = (log || []).filter(r => r?.k === 'm' && r.at >= from && now - r.at >= SP.gradeMin * 60e3);
  const diff = M.filter(r => JSON.stringify(r.cur || []) !== JSON.stringify(r.nw || []));
  const ds = [], pn = [], pc = []; let inN = 0, outN = 0, nP = 0, nN = 0, cP = 0, cN = 0;
  for (const r of diff) {
    const xr = m => near(idx, m, r.at, SP.joinMin), xc = (r.cur || []).map(xr).filter(fin), xn = (r.nw || []).map(xr).filter(fin);
    if (xc.length && xn.length) ds.push(mean(xn) - mean(xc));
    pn.push(seqEv(r.nw || [], r.p).buy); pc.push(seqEv(r.cur || [], r.p).buy);
    // 실제 통과율: 그림자 줄은 심사한 후보 = 지금 순서 · 그중 새 순서 3자리 안 → 새 순서 (실전 줄은 반대)
    const own = r.live ? r.nw || [] : r.cur || [], other = r.live ? r.cur || [] : r.nw || [];
    for (const [m, y] of Object.entries(r.r || {})) {
      if (!own.includes(m)) continue;
      if (r.live) { nN++; nP += y; } else { cN++; cP += y; }
      if (other.includes(m)) { inN++; if (r.live) { cN++; cP += y; } else { nN++; nP += y; } } else if (!r.live) outN++;
    }
  }
  const live = diff.some(r => r.live);
  const rn = nN ? nP / nN : null, rc = cN ? cP / cN : null;
  const mpn = mean(pn), mpc = mean(pc), t = pairT(ds), md = mean(ds);
  const proven = diff.length >= SP.proofN && ds.length >= SP.proofN / 2 && mpn > mpc && (live || (inN >= SP.realMin && outN >= SP.outMin)) && rn != null && rc != null && rn > rc && fin(t) && t > SP.tMin;
  // ② 넓게 훑기: 바꿀 코인 xr(5분봉 기억) − 바뀔 후보 xn(시완 기록)
  const W = (log || []).filter(r => r?.k === 'w' && r.at >= from && now - r.at >= SP.gradeMin * 60e3), wd = [];
  let sc = []; try { sc = simcal(); } catch { sc = []; }
  const scI = new Map(); for (const s of sc || []) if (s?.market && fin(s.xn)) { const t = Date.parse(s.at); if (fin(t)) (scI.get(s.market) || scI.set(s.market, []).get(s.market)).push([t, s.xn]); }
  let xAll = 0, xOk = 0; // 🔧 v228.51 검사: 채점 못 한 코인(16시간 넘어 null · 아직 없음)은 빠진 것으로 셈 → 90% 넘게 채점돼야 증명
  for (const r of W) {
    for (const x of r.x || []) { xAll++; if (fin(x.xn)) xOk++; }
    const xa = (r.x || []).map(x => (fin(x.xn) ? x.xn : null)).filter(fin), oa = (r.o || []).map(o => near(scI, o.m, r.at, 10)).filter(fin);
    if (xa.length && oa.length) wd.push(mean(xa) - mean(oa));
  }
  const wc = xAll ? xOk / xAll : 0, wt = pairT(wd), wProven = wd.length >= SP.wideN && wc >= SP.wCover && fin(wt) && wt > SP.tMin;
  return { n: diff.length, all: M.length, ds: ds.length, md: md == null ? null : r3(md), t, pn: mpn == null ? null : r3(mpn), pc: mpc == null ? null : r3(mpc), rn: rn == null ? null : r3(rn), rc: rc == null ? null : r3(rc), inN, outN, proven, wn: wd.length, wmd: wd.length ? r3(mean(wd)) : null, wc: r3(wc), wt, wProven, trs };
}
// 넓게 훑기 코인 채점: 5분봉 기억에서 산 뒤 60분 (규칙대로 팔았으면 · 비용 뺌 · 시완 xn 과 같은 계산)
export function spGradeWide(log = spLog(), now = Date.now()) {
  if (!barsOf) return 0;
  let n = 0;
  for (const r of log) {
    if (r?.k !== 'w' || now - r.at < (SP.anMin + 5) * 60e3) continue;
    for (const x of r.x || []) {
      if (x.xn !== undefined || !(x.px > 0) || !(x.st > 0) || !(x.tg > 0)) continue;
      let bars = null; try { bars = barsOf(x.m); } catch { bars = null; }
      const tm = k => Date.parse(String(k.t).slice(0, 19) + '+09:00'), w = (bars || []).filter(k => { const t = tm(k); return t >= r.at && t < r.at + SP.anMin * 60e3; });
      if (w.length >= SP.anMin / 5 - 1) { x.xn = r3(exitWalk(x.px, w, x.st, x.tg, { rt: x.rt || 0 }) - (x.rt || 0)); n++; }
      else if (now - r.at > 16 * 3600e3) x.xn = null;
    }
  }
  return n;
}

// ── ✅ 증명 · 실전 · ↩ 되돌리기 (10분에 한 번 · 회의 때) ─────────────────
export function spTick(cfg, { now = Date.now(), list = null, trs = null } = {}) {
  if (spMode(cfg) === 'off') return null;
  const st = spState();
  if (fin(st.chk) && now - st.chk < SP.chkMin * 60e3 && now >= st.chk) return null;
  const log = spLog(); try { if (spGradeWide(log, now)) putLog(log); } catch { /* 채점만 */ }
  if (fin(st.offUntil) && now < st.offUntil) { putSt({ ...st, chk: now }); return null; }
  let g = null; try { g = spEval({ log, list, now }); } catch { g = null; }
  evMemo = { at: now, g };
  const nx = { ...st, chk: now, ...(g ? { g: { n: g.n, rn: g.rn, rc: g.rc, t: g.t, md: g.md, wn: g.wn, wt: g.wt } } : {}) };
  if (st.on === true) {
    // ↩ 실전 회의 20번 (끝난 것): 산 거래 합 < 0 이고 지금 순서 추정(차례로 심사 기대값)보다 나쁘면 3일 그림자
    let T = trs; if (!T) { try { T = trades(); } catch { T = []; } }
    let L = list; if (!L) { try { L = preds(); } catch { L = []; } }
    const idx = teamIdx(L), A = log.filter(r => r?.k === 'm' && r.live && r.at >= (st.onAt || 0) && now - r.at >= SP.doneMin * 60e3 && JSON.stringify(r.cur) !== JSON.stringify(r.nw)).slice(-SP.actN);
    if (A.length >= SP.actN) {
      const act = r2(A.reduce((s, r) => s + boughtSum(r, T).s, 0));
      const est = r2(A.reduce((s, r) => s + seqEv(r.cur || [], r.p, {}, Object.fromEntries((r.cur || []).map(m => [m, near(idx, m, r.at, SP.joinMin)]))).val, 0));
      if (act < 0 && act < est) {
        const until = now + SP.offDays * 86400e3;
        putSt({ ...nx, on: false, w: false, offUntil: until, offAt: now, why: `실전 ${A.length}번 산 거래 합 ${act}% < 0 · 지금 순서 추정 ${est}%` });
        return { say: `🎯 시완 통과 순서: 새 순서로 바꾼 뒤 회의 ${A.length}번 산 거래 합 ${act}% (지금 순서였으면 약 ${est}%) → ${SP.offDays}일 그림자로 되돌립니다 (자동 되돌리기)` };
      }
    }
    if (!st.w && g?.wProven && refOk('simPassW', { t: g.wt, df: (g.wn || 0) - 1, n: g.wn }, { ko: '🔭 넓게 훑기', now })) { putSt({ ...nx, w: true, wAt: now }); return { say: `🔭 넓게 훑기 증명 (${g.wn}번 · 바꾼 코인 평균 ${g.wmd > 0 ? '+' : ''}${g.wmd}%p · t ${g.wt}) → 회의 후보 낮은 자리를 더 나은 코인으로 바꿉니다` }; }
    putSt(nx); return null;
  }
  if (spMode(cfg) === 'auto' && g?.proven && refOk('simPass', { t: g.t, df: (g.n || 0) - 1, n: g.n }, { ko: '🎯 시완 통과 순서', now })) { // 🧮 v228.92 심판 보류 → 그림자 그대로 (회의 단위 · 코인·절반 규칙 n/a)
    putSt({ ...nx, on: true, onAt: now, w: false, said: 1 });
    return { say: `🎯 시완 통과 순서 증명: 순서가 다른 회의 ${g.n}번 · 예측 매수 ${g.pn} vs ${g.pc} · 실제 통과율 ${Math.round(g.rn * 100)}% vs ${Math.round(g.rc * 100)}% · xr 차이 ${g.md > 0 ? '+' : ''}${g.md}%p (t ${g.t}) → 오늘부터 새 순서로 심사 3자리를 정합니다` };
  }
  putSt(nx); return null;
}

// ── 엔진에 붙이기 (engine.js 맨 끝 한 줄) : 훑기 자료에 들고 있는·대기·막힌 코인 ─────
export function installSp(Engine) {
  const P = Engine?.prototype; if (!P || P.spInst) return;
  try { import('./acecond.js').then(m => m.acInstall(Engine)).catch(() => {}); } catch { /* ⏳ v228.67 승우 조건부 승인 (같은 설치 자리 · engine.js 안 바꿈 · 돌아가며 읽는 고리를 피해 나중에 읽음) · 없어도 통과 순서는 그대로 */ }
  try { import('./strong.js').then(m => m.sgInstall(Engine)).catch(() => {}); } catch { /* 💪🎯 v228.91 혼자 강한 코인 · 유진 막힘 이유 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./seatsplit.js').then(m => m.ssInstall(Engine)).catch(() => {}); } catch { /* 🔬 v228.120 AI 자리 쪼개 보기 (회의 끝 기록만 · engine.js 안 바꿈) */ }
  try { import('./labmemo.js').then(m => m.lmInstallProto(Engine)).catch(() => {}); } catch { /* 📌 v228.125 연구소 메모 (회의 끝 맞은 메모 기록만 · engine.js 안 바꿈) */ }
  try { import('./morebuy.js').then(m => m.mbInstall(Engine)).catch(() => {}); } catch { /* 🛒 v228.106 매수 횟수 늘리기 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./acemore.js').then(m => m.amInstall(Engine)).catch(() => {}); } catch { /* 👔 v228.111 승우 매수 늘리기 6가지 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./amwait.js').then(m => m.wnInstall(Engine)).catch(() => {}); } catch { /* ⏳ v228.127 막힌 이유 (회의 매수가 막히면 GUARD 말 한 줄을 합의 카드 '왜 안 샀나'에 · engine.js 안 바꿈 · 매매 그대로) */ }
  try { import('./acedain.js').then(m => m.adInstall(Engine)).catch(() => {}); } catch { /* 📝 v228.126 다인·승우 더 사기 6가지 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./seatq.js').then(m => m.sqInstall(Engine)).catch(() => {}); } catch { /* 🪑 v228.x 보통 자리 바꾸기: 회의 자료에 빼야 하는 코인 (보유·쉬는 코인) · engine.js 안 바꿈 */ }
  try { import('./meet3.js').then(m => m.m3Install(Engine)).catch(() => {}); } catch { /* 👔 v228.x 회의 매수 늘리기 3가지 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./dainpass.js').then(m => m.dpInstall(Engine)).catch(() => {}); } catch { /* 🏅 v228.175 고득점 다인 통과: 주문 직전 ×0.5 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./strong4.js').then(m => m.s4Install(Engine)).catch(() => {}); } catch { /* 💪 v228.x 압도적 합의는 다인 관망이어도 삼 (조심 관문만 넘겨 ×1 · 같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./sigcand.js').then(m => m.scInstall(Engine)).catch(() => {}); } catch { /* 🎯 v228.x 신호 후보 (1단계 자료에 신호 종류 · 자동 쉼 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./scorezc.js').then(m => m.zcInstall(Engine)).catch(() => {}); } catch { /* ⚖ v228.x 점수 영점 (자동 쉼 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./meettwo.js').then(m => m.mtInstall(Engine)).catch(() => {}); } catch { /* 👯 v228.x 한 회의에서 2개 사기 (2번째는 1번째 산 뒤에만 · 하루 12번 · 자동 쉼 · 같은 설치 자리) · 없어도 매매 그대로 */ }
  try { import('./wfloor.js').then(m => m.wfInstall(Engine)).catch(() => {}); } catch { /* ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 (크기 ×0.5 · 키운 배수 빼기 · 자동 쉼 · 같은 설치 자리) · 없어도 매매 그대로 */ }
  try { import('./acelearn.js').then(m => m.alInstall(Engine)).catch(() => {}); } catch { /* 🧪📈 v228.x 승우 확신도 자동 (회의 자료 앞 하루 한 번 · 오토 기준 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./aceaggr.js').then(m => m.agInstall(Engine)).catch(() => {}); } catch { /* 🔥🪙 v228.x 승우 작게 사기 전환 (크기 ×0.3 · 키운 배수 빼기 · 같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./abmeet.js').then(m => m.abInstall(Engine)).catch(() => {}); } catch { /* 🔓 v228.x B안 ⚖ 가중 회의 점수 · ⏱ 기회비용 · ⚡ 스캘핑 기준 · 🚩 정찰 청산 · 🔎 관문 현황 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./meetfloor.js').then(m => m.mfInstall(Engine)).catch(() => {}); } catch { /* 🛎 v228.x 회의 매수 바닥 (90분 못 사면 조심 관문만 넘겨 ×0.3 · 같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./waitgo.js').then(m => m.wgInstall(Engine)).catch(() => {}); } catch { /* 🟢 v228.x 👔 조건 닿으면 그냥 삼 (산 뒤 같은 코인 다른 작전 정리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./dupwait.js').then(m => m.dwInstall(Engine)).catch(() => {}); } catch { /* ⏳⏳ v228.137 같은 코인 작전 겹치면 ×1.5 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./tidebar.js').then(m => m.tdInstall(Engine)).catch(() => {}); } catch { /* 🌊 v228.x 상승장 회의 기준 완화 (1분 시세로 판정 · 꼬리표 · ×0.5 · 자동 복귀 · 같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./memfix.js').then(m => m.mxInstall(Engine)).catch(() => {}); } catch { /* 🚑 v228.147 잠깐 조회 실패는 브레이커에 안 셈 · 겹친 점검 건너뜀 · 오류 폭풍 정지는 20분 건강하면 풀림 (engine.js 안 바꿈) */ }
  try { import('./minbuy.js').then(m => m.mbInstall(Engine)).catch(() => {}); } catch { /* 🪙 v228.215 회의 매수 최소 6,000원 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./tgtup.js').then(m => m.tuInstall(Engine)).catch(() => {}); } catch { /* 🎯 v228.218 태오 목표 올리기 (연습 → 증명되면 목표만 · 같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./upshadow.js').then(m => m.upsInstall(Engine)).catch(() => {}); } catch { /* 🏯 v228.x 업비트 그림자 (빗썸 실제 체결마다 업비트 호가 1번 · 기록만 · engine.js·broker.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./dangol.js').then(m => m.dgInstall(Engine)).catch(() => {}); } catch { /* 🎯 v228.x 유진 단골 10 (회의 앞으로 · 코인 맞춤 손절·눌림 · 같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  try { import('./buymore.js').then(m => m.bmInstall(Engine)).catch(() => {}); } catch { /* 🚀 v228.219 회의 매수 더 사기 (같은 설치 자리 · engine.js 안 바꿈) */ }
  try { import('./waitbuy.js').then(m => m.wbInstall(Engine)).catch(() => {}); } catch { /* ⏳⭐ v228.236 1등이 기다려도 다음 코인 매수 (engine.js 안 바꿈) */ }
  try { import('./smallbuy.js').then(m => m.sbInstall(Engine)).catch(() => {}); } catch { /* 🪙 v228.232 AI 반대·확신도 낮음 매수 6,000원 (engine.js 안 바꿈) */ }
  try { import('./fasttrack.js').then(m => m.ftInstall(Engine)).catch(() => {}); } catch { /* 🏎 v228.260 시완 신호 패스트트랙 (engine.js 안 바꿈) */ }
  try { import('./addbuy.js').then(m => m.abInstall(Engine)).catch(() => {}); } catch { /* ➕ v228.263 가진 코인 6,000원 추가 매수 (engine.js 안 바꿈) */ }
  try { import('./tgwho.js').then(m => m.twInstall()).catch(() => {}); } catch { /* 👤 v228.261 텔레그램 매수 알림에 직원 이름 */ }
  try { import('./lotbal.js').then(m => m.lbInstall(Engine)).catch(() => {}); } catch { /* 🤝 v228.225 3갈래 이름표 · 합계 ≤ 빗썸 잔고 확인 (engine.js 안 바꿈) */ }
  try { import('./zlabrec.js').then(m => m.zlInstall(Engine)).catch(() => {}); } catch { /* 🧪 v228.228 실험실 기록 (읽기만 · engine.js 안 바꿈) */ }
  try { import('./yjdipwait.js').then(m => m.dwInstall(Engine)).catch(() => {}); import('./yjquit.js').then(m => m.quInstall(Engine)).catch(() => {}); import('./yjspeed.js').then(m => m.spInstall(Engine)).catch(() => {}); import('./huntbtc.js').then(m => m.hbInstall(Engine)).catch(() => {}); import('./yjhold4.js').then(m => m.h4hInstall(Engine)).catch(() => {}); } catch { /* ⏳⏱ v228.230 급락 기다리기 · 20분 조기 정리 연습 (기록만 · 매매 그대로) */ }
  try { import('./jhclose.js').then(m => m.hcInstall(Engine)).catch(() => {}); } catch { /* ⏰ v228.227 1시간봉 마감 직전 참고 (기록만 · engine.js 안 바꿈) */ }
  try { Promise.all([import('./heat4h.js'), import('./broker.js')]).then(([m, b]) => m.h4Install(Engine, b.Broker)).catch(() => {}); } catch { /* 🌡 v228.227 4시간봉 과열 (engine.js·broker.js 안 바꿈) */ }
  try { import('./meetcode.js').then(m => m.mcInstall(Engine)).catch(() => {}); import('./acesign.js').then(m => m.ksInstall(Engine)).catch(() => {}); import('./swing.js').then(m => m.swInstall(Engine)).catch(() => {}); import('./swlive.js').then(m => m.swcInstall(Engine)).catch(() => {}); /* 🌊 v228.288 */ import('./meetline.js').then(m => { m.mlInstall(Engine); return import('./meetone.js').then(o => o.moInstall(Engine)); }).catch(() => {}); /* 🪑 v228.277 */ /* 📏 v228.275 */ /* 🌊 v228.273 */ import('./talkfix.js').then(m => m.tfInstall(Engine)).catch(() => {}); import('./riskexp.js').then(m => { m.reInstall(Engine); return import('./minho.js').then(h => h.mnInstall(Engine, { tag: m.reTag })); }).catch(() => {}); /* 🛡 v228.267 민호 코드 금액 */ import('./meetsw.js').then(m => m.swInstall(Engine)).catch(() => {}); /* 🔎 v228.270 정기회의 시완 검문 */ import('./confscore.js').then(m => m.csInstall(Engine)).catch(() => {}); /* 🎯 v228.271 새 확신 점수 (기록만) */ import('./levlab.js').then(m => m.lvInstall(Engine)).catch(() => {}); /* 🎚 v228.269 레버리지 실험 (기록만) */ import('./yjturtle.js').then(m => m.tuInstall5(Engine)).catch(() => {}); import('./yjfvg.js').then(m => m.fvInstall(Engine)).catch(() => {}); import('./yjlane3.js').then(m => m.l3Install(Engine)).catch(() => {}); } catch { /* 🧮🐢 v228.237 회의 코드 · 유진 터틀 연습 (engine.js 안 바꿈) */ }
  try { import('./wallhold.js').then(m => m.whInstall(Engine)).catch(() => {}); } catch { /* 🧱 v228.224 매도벽 20초 확인 (engine.js 안 바꿈) */ }
  try { import('./blockcount.js').then(m => m.bcInstall(Engine)).catch(() => {}); } catch { /* 🚧 v228.223 막힌 매수 세기 (기록만 · engine.js 안 바꿈) */ }
  try { import('./tline.js').then(m => m.tlInstall(Engine)).catch(() => {}); } catch { /* 📐✅📈 v228.70 추세선 묶음 (같은 설치 자리 · engine.js 안 바꿈) · 없어도 매매 그대로 */ }
  const w0 = P.v175Wide;
  P.spInst = 1;
  P.v175Wide = function (...a) {
    const w = typeof w0 === 'function' ? w0.apply(this, a) : null;
    try {
      if (spMode(this.cfg) === 'off') return w;
      const st = this.st || {}, now = Date.now(), ub = st.upBlock || {};
      const held = [...(st.positions || []).map(p => p.market), st.pending?.market, ...(st.waits || []).map(x => x.market)].filter(Boolean);
      let blk = Object.keys(ub).filter(m => ub[m] > now);
      if (this.cfg?.protect !== false) { try { const done = protectTrades(trades(), this.cfg), off = this.protOff?.() || {}, ms = [...new Set(done.map(t => t.market))]; blk = [...blk, ...ms.filter(m => coinHits(done, m, now).some(h => !off[h.rule]))]; } catch { /* 막기만 */ } }
      return { ...(w || {}), sp: { held, blk } };
    } catch { return w; }
  };
}

// ── 📋 장치 현황판 · ☁️ 서버 ─────────────────────────────────────────────
export function spSum(cfg, now = Date.now()) {
  const st = spState(), g = st.g || evMemo?.g || null;
  return { mode: spMode(cfg), on: spLive(cfg, st, now), w: spWideLive(cfg, st, now), n: g?.n || 0, rn: g?.rn ?? null, rc: g?.rc ?? null, t: g?.t ?? null, md: g?.md ?? null, wn: g?.wn || 0, ...(fin(st.offUntil) && now < st.offUntil ? { off: st.offUntil } : {}) };
}
export function spIn(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : null);
  return { mode: SP_MODES.includes(x.mode) ? x.mode : 'auto', on: !!x.on, w: !!x.w, n: Math.max(0, Math.round(n(x.n) || 0)), rn: n(x.rn), rc: n(x.rc), t: n(x.t), md: n(x.md), wn: Math.max(0, Math.round(n(x.wn) || 0)), ...(n(x.off) > 0 ? { off: n(x.off) } : {}) };
}
const pc = v => (fin(v) ? `${Math.round(v * 100)}%` : '—');
export function spLine(x) {
  if (!x) return '';
  if (x.mode === 'off') return '🎯 시완 통과 순서: ⚙ 끔 (예전 순서 · 넓게 훑기 안 함)';
  const head = x.on ? `실전 (새 순서${x.w ? ' · 🔭 넓게 훑기' : ''})` : `그림자 ${Math.min(x.n, SP.proofN)}/${SP.proofN}`;
  const off = x.off ? ` · ↩ 3일 그림자 ~${new Date(x.off + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}` : '';
  return `🎯 시완 통과 순서: ${head} · 새 순서 통과율 ${pc(x.rn)} vs 지금 ${pc(x.rc)}${fin(x.md) ? ` · xr 차이 ${x.md > 0 ? '+' : ''}${x.md}%p` : ''}${x.mode === 'shadow' ? ' · ⚙ 그림자만' : ''} · 🔭 넓게 훑기 그림자 ${x.wn}/${SP.wideN}${off}`;
}
export const spHtml = x => { try { const t = spLine(x); return t ? `<p class="note simpass">${esc(t)}</p>` : ''; } catch { return ''; } };
