// 🎲 v172 시완 "장면 찾기 다시" (코드 · AI 0원 · 폰에서 계산)
//  예전 장면 찾기(analog.js buildScenes/analogOf)는 그대로 두고, 새 장면 찾기를 옆에서 같이 계산 (그림자).
//  ① 기록: 이미 받은 5분봉에서 "결과가 끝난" 장면만 골라 폰에 쌓음 (봉을 더 받지 않음 · 코인마다 60분에 1개)
//     한 줄 = [시각(분), 코인, 특징 12개(×10 정수), 결과(손절 폭 단위 R ×1000 정수)] · 14일 · 최대 3000줄 (오래된 것부터 버림)
//     처음 본 코인(또는 6시간 넘게 안 본 코인)은 처음 본 때 뒤 장면만 (급등해서 뽑힌 코인의 지난 급등을 거꾸로 배우지 않게)
//     결과 = 그 장면에서 샀다면 우리 매도 규칙(손절·목표·+1R 본전·20분 점검·60분 정리)으로 판 수익 ÷ 그때 손절 폭 (비용 전)
//  ② 특징: 예전 것(15분·1시간 수익 · RSI · 거래대금 · 1시간 범위 위치 · 20EMA 거리 · 최근 흔들림) + ATR 대비 15분 움직임 +
//     시장 분위기 (비트코인 15분·1시간·4시간 수익 · 같이 본 코인 중 15분에 오른 비율)
//  ③ 미래 보기 없음: 묻는 때보다 결과 창(봉 + 60분)이 먼저 끝난 장면만 씀
//  ④ 예측: 가장 비슷한 40개(같은 코인은 조금 더 가깝게) → 지금 손절 폭으로 환산한 평균 − 비용 = 기대 수익 · 승률 · 전체 평균과 차이(edge)
//  어느 쪽이 실제로 순위를 맞히는지는 simup.js 가 날짜별로 검사 → sceneProven() 이 'new' 일 때만 점수판 장면 점수에 새 것을 씀
import { load, save, SHRINK_FLOOR, room } from './store.js';
import { scalpPlan } from './sim.js';
import { exitWalk } from './analog.js';

export const SC2 = { seenKey: 'scene2Seen', fresh: 360, key: 'scene2', get keep() { return room(3000, 8000); }, /* 💽 v180 큰 저장소면 8000 */ days: 14, every: 12, warm: 60, H: 12, k: 40, minN: 20, same: 0.7, rt0: 0.18, vol: 48, nf: 12 };
export const SC2_STATE = 'simUp'; // 증명 상태 (simup.js 가 씀 · 여기선 읽기만)
export const SC2_MODES = ['auto', 'shadow', 'off'];
export const scene2Mode = cfg => (SC2_MODES.includes(cfg?.scene2) ? cfg.scene2 : 'auto');
const W2 = [1, 1, 0.8, 0.8, 0.8, 0.8, 0.6, 0.8, 0.6, 0.5, 0.5, 0.6];
const clip = (x, a, b) => (Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : 0);
const tOf = t => Date.parse(String(t) + '+09:00'); // 빗썸 5분봉 시각(한국) → ms
const symOf = m => String(m || '').replace(/^KRW-/, '');

// 증명된 장면 찾기: 'new' (⚙ 자동 + 새 것 증명) · 'old' (예전 것 증명) · null (둘 다 아님)
//  v171 의 장면 점수 문(서진 · KNN 가중치)이 이걸 보면 됨. 새 것이 증명돼도 ⚙ 그림자·끔이면 점수판엔 예전 것 → 예전 것 증명 여부로
export function sceneProven(cfg = null, st = null) {
  let s = st;
  if (!s) { try { s = load(SC2_STATE, null); } catch { s = null; } }
  const sc = s && typeof s === 'object' ? s.sc || {} : {};
  if (scene2Mode(cfg) === 'auto' && sc.new?.on === true) return 'new';
  if (scene2Mode(cfg) !== 'off' && sc.old?.on === true) return 'old'; // 🔧 v176 검사: ⚙ 끔이면 예전 것 증명도 안 씀 (끔이면 검사도 멈춰 끌 수 없음)
  return null;
}

// 🧭 v172 합침: 두 증명을 따로 (v171 장면 문이 "지금 쓰는 예측"의 증명만 보게)
//  new: ⚙ 자동 + 새 장면 예측 순위 증명 (sim.knn 이 새 것(v2)일 때만 그 예측을 축복) · old: 예전 장면 예측 순위 증명 (날짜 칸 · 예전 예측에만)
export function sceneProofs(cfg = null, st = null) {
  let s = st;
  if (!s) { try { s = load(SC2_STATE, null); } catch { s = null; } }
  const sc = s && typeof s === 'object' ? s.sc || {} : {};
  return { new: scene2Mode(cfg) === 'auto' && sc.new?.on === true, old: scene2Mode(cfg) !== 'off' && sc.old?.on === true }; // 🔧 v176 검사: ⚙ 끔 → 둘 다 안 씀
}

// ── 특징 ────────────────────────────────────────────────────────────────
function atrAt(b, i) {
  let s = 0;
  for (let k = i - 13; k <= i; k++) { const pc = b[k - 1].close; s += Math.max(b[k].high - b[k].low, Math.abs(b[k].high - pc), Math.abs(b[k].low - pc)); }
  return s / 14 / b[i].close * 100;
}
// 시장 분위기 지도: 시각(ms) → 비트코인 [15분, 1시간, 4시간 수익 %] · 같이 본 코인 중 15분에 오른 비율
export function moodMaps(series, btcBars) {
  const btc = new Map(), d = (btcBars || []).slice(0, -1);
  for (let i = 3; i < d.length; i++) {
    const c = d[i].close, r = k => (i >= k && d[i - k].close > 0 ? (c / d[i - k].close - 1) * 100 : NaN);
    btc.set(tOf(d[i].t), [r(3), r(12), r(48)]);
  }
  const up = new Map();
  for (const { bars } of series || []) {
    const b = (bars || []).slice(0, -1);
    for (let i = 3; i < b.length; i++) { const t = tOf(b[i].t), a = up.get(t) || [0, 0]; a[0] += b[i].close > b[i - 3].close ? 1 : 0; a[1]++; up.set(t, a); }
  }
  const br = new Map();
  for (const [t, [u, n]] of up) if (n >= 5) br.set(t, u / n);
  return { btc, br };
}
// 봉 하나(i = 마감된 봉) 특징 12개
export function feat2(b, i, ema, mood) {
  const c = b[i].close;
  let s = 0, s2 = 0, n = 0;
  for (let k = i - SC2.vol + 1; k <= i; k++) { const r = Math.log(b[k].close / b[k - 1].close) * 100; s += r; s2 += r * r; n++; }
  const vol = Math.max(0.05, Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)));
  let v12 = 0; for (let k = i - 11; k <= i; k++) { const r = Math.log(b[k].close / b[k - 1].close) * 100; v12 += r * r; }
  v12 = Math.sqrt(v12 / 12);
  let up = 0, dn = 0; for (let k = i - 13; k <= i; k++) { const d = b[k].close - b[k - 1].close; if (d > 0) up += d; else dn -= d; }
  const rsi = up + dn > 0 ? up / (up + dn) * 100 : 50;
  let av = 0; for (let k = i - 20; k < i; k++) av += b[k].value || 0;
  av /= 20;
  let hi = -Infinity, lo = Infinity; for (let k = i - 11; k <= i; k++) { hi = Math.max(hi, b[k].high); lo = Math.min(lo, b[k].low); }
  const r3 = (c / b[i - 3].close - 1) * 100, r12 = (c / b[i - 12].close - 1) * 100, atr = atrAt(b, i), t = tOf(b[i].t);
  const bt = mood?.btc?.get(t) || [], br = mood?.br?.get(t);
  return [
    clip(r3 / (vol * Math.sqrt(3)), -4, 4),
    clip(r12 / (vol * Math.sqrt(12)), -4, 4),
    clip((rsi - 50) / 15, -4, 4),
    av > 0 ? clip(Math.log(((b[i].value || 0) + 1) / av), -2, 3) : 0,
    hi > lo ? ((c - lo) / (hi - lo) - 0.5) * 2 : 0,
    clip((c / ema - 1) * 100 / vol, -4, 4),
    clip(Math.log(Math.max(v12, 0.01) / vol), -2, 2),
    atr > 0 ? clip(r3 / atr, -4, 4) : 0, // 📏 ATR 대비 15분 움직임
    clip(bt[1] / 0.5, -4, 4), // 비트코인 1시간
    clip(bt[0] / 0.25, -4, 4), // 비트코인 15분
    clip(bt[2] / 1, -4, 4), // 비트코인 4시간 (분위기)
    Number.isFinite(br) ? clip((br - 0.5) * 4, -2, 2) : 0, // 같이 본 코인 중 15분에 오른 비율
  ];
}

// ── 기록 (폰 저장 · 한 번 읽어 메모리에) ──────────────────────────────────
let memo = null; // { rows: [{ t, m, f: Float64Array, y }] }
let seenMemo = null; // { 코인: [처음 본 분, 마지막 본 분] }
const goodRow = a => Array.isArray(a) && a.length === SC2.nf + 3 && Number.isFinite(a[0]) && typeof a[1] === 'string' && a.slice(2).every(Number.isFinite);
const dec = a => ({ t: a[0], m: a[1], f: Float64Array.from(a.slice(2, 2 + SC2.nf), v => v / 10), y: a[2 + SC2.nf] / 1000 });
const enc = r => [r.t, r.m, ...Array.from(r.f, v => Math.round(v * 10)), Math.round(r.y * 1000)];
export function sceneRows() {
  if (memo) return memo.rows;
  let raw = [];
  try { const a = load(SC2.key, []); raw = Array.isArray(a) ? a.filter(goodRow) : []; } catch { raw = []; }
  memo = { rows: raw.map(dec) };
  return memo.rows;
}
export const _resetScene2 = () => { memo = null; seenMemo = null; };
// 저장: 폰이 꽉 차 줄여 저장했으면 메모리도 같은 줄로 (다음 스캔에 다시 다 쓰며 다른 기록을 깎지 않게) · 폰에 못 쓰면 바닥 줄 수까지만 메모리에
export function sceneSave(rows) {
  let kept = rows;
  try {
    const v = save(SC2.key, rows.map(enc));
    if (Array.isArray(v)) { if (v.length < rows.length) kept = rows.slice(rows.length - v.length); }
    else kept = rows.slice(-SHRINK_FLOOR.scene2);
  } catch { kept = rows.slice(-SHRINK_FLOOR.scene2); }
  memo = { rows: kept };
  return kept;
}
// 코인을 처음 본 때 (폰 저장 · 작음): 스캔마다 마지막 본 때를 갱신 · 6시간 넘게 안 보였으면 처음부터 다시 · 14일 안 본 코인은 지움
export function sceneSeen(series, nowMs = Date.now()) {
  if (!seenMemo) { try { const o = load(SC2.seenKey, {}); seenMemo = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { seenMemo = {}; } }
  const now = Math.floor(nowMs / 60e3), out = {};
  let ch = false;
  for (const [m, v] of Object.entries(seenMemo)) { if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]) && now - v[1] <= SC2.days * 1440) out[m] = v; else ch = true; }
  for (const { market } of series || []) {
    const m = symOf(market), v = out[m];
    if (!m) continue;
    if (!(v && now - v[1] <= SC2.fresh && now >= v[1])) { out[m] = [now, now]; ch = true; }
    else if (now - v[1] >= 10) { out[m] = [v[0], now]; ch = true; } // 10분마다만 갱신 (저장 줄이기)
  }
  seenMemo = out;
  if (ch) try { save(SC2.seenKey, out); } catch { /* 메모리로 */ }
  return Object.fromEntries(Object.entries(out).map(([m, v]) => [m, v[0]]));
}
// 숫자 정밀도를 저장 모양과 같게 (메모리 값 = 다시 읽은 값)
const norm = f => Float64Array.from(f, v => Math.round(v * 10) / 10);

// 이미 받은 봉에서 결과가 끝난 장면 더하기 (순수 · rows 새 배열) · nowMs 기준 14일·6000줄로 자름
//  first { 코인: 처음 본 분 }: 있으면 그 뒤 장면만 (없으면 받은 봉 전부 · 테스트용)
export function sceneAdd(rows, series, btcBars, nowMs = Date.now(), mood = moodMaps(series, btcBars), first = null) {
  const out = (rows || []).slice(), last = new Map();
  for (const r of out) if (!(last.get(r.m) >= r.t)) last.set(r.m, r.t);
  const gap = SC2.every * 5;
  for (const { market, bars } of series || []) {
    const m = symOf(market), b = (bars || []).slice(0, -1);
    if (b.length < SC2.warm + SC2.H + 2) continue;
    let ema = b[0].close; const a = 2 / 21, lastT = last.get(m) ?? -Infinity;
    let L = lastT;
    if (first && Number.isFinite(first[m])) L = Math.max(L, first[m] - gap);
    for (let i = 1; i < b.length - SC2.H; i++) {
      ema = b[i].close * a + ema * (1 - a);
      if (i < SC2.warm) continue;
      const t = Math.floor(tOf(b[i].t) / 60e3);
      if (!Number.isFinite(t) || t < L + gap) continue;
      if (tOf(b[i + SC2.H].t) - tOf(b[i].t) !== SC2.H * 5 * 60e3) continue; // 봉이 빠진 구간은 결과를 모름
      const atr = atrAt(b, i);
      if (!(atr > 0)) continue;
      const { stopPct, targetPct } = scalpPlan(atr, SC2.rt0);
      const r = exitWalk(b[i].close, b.slice(i + 1, i + 1 + SC2.H), stopPct, targetPct, { rt: SC2.rt0 });
      const y = Math.round(r / stopPct * 1000) / 1000;
      if (!Number.isFinite(y)) continue;
      out.push({ t, m, f: norm(feat2(b, i, ema, mood)), y });
      L = t;
    }
  }
  const min0 = Math.floor(nowMs / 60e3) - SC2.days * 1440;
  return out.filter(r => r.t >= min0).sort((x, y) => x.t - y.t).slice(-SC2.keep);
}
// 지금 장면 (마감된 마지막 봉) 특징
export function sceneNow(bars, mood) {
  const b = (bars || []).slice(0, -1);
  if (b.length < SC2.warm + 2) return null;
  let ema = b[0].close; const a = 2 / 21;
  for (let i = 1; i < b.length; i++) ema = b[i].close * a + ema * (1 - a);
  const i = b.length - 1, atr = atrAt(b, i);
  return { f: norm(feat2(b, i, ema, mood)), atr, t: tOf(b[i].t) + 5 * 60e3 };
}
// 가장 비슷한 k개 → 지금 손절·비용으로 승률·기대 수익 (미래 보기 없음: 결과 창이 nowMs 전에 끝난 장면만)
export function sceneQuery(rows, q, market, { stopPct, rtPct = 0 } = {}, nowMs = Date.now()) {
  if (!q?.f || !(stopPct > 0)) return null;
  const m = symOf(market), endOk = Math.floor(nowMs / 60e3) - (SC2.H * 5 + 5);
  const K = SC2.k, bd = new Float64Array(K).fill(Infinity), by = new Float64Array(K), bm = new Array(K);
  let cnt = 0, sy = 0, sn = 0, worst = 0;
  for (const r of rows || []) {
    if (r.t > endOk) continue;
    sy += r.y; sn++;
    const f = r.f, mul = r.m === m ? SC2.same : 1, cut = cnt >= K ? bd[worst] / mul : Infinity; let d = 0;
    for (let j = 0; j < SC2.nf; j++) { const x = q.f[j] - f[j]; d += W2[j] * x * x; if (d >= cut) break; }
    if (d >= cut) continue; // 이미 k개 중 가장 먼 것보다 멂
    d *= mul;
    if (cnt < K) { bd[cnt] = d; by[cnt] = r.y; bm[cnt] = r.m; cnt++; if (cnt === K) worst = argmax(bd); }
    else if (d < bd[worst]) { bd[worst] = d; by[worst] = r.y; bm[worst] = r.m; worst = argmax(bd); }
  }
  if (cnt < SC2.minN) return null;
  let s = 0, w = 0;
  for (let j = 0; j < cnt; j++) { const v = by[j] * stopPct - rtPct; s += v; if (v > 0) w++; }
  const ev = s / cnt, baseEv = sy / sn * stopPct - rtPct;
  return { n: cnt, pWin: Math.round(w / cnt * 100), ev: +ev.toFixed(3), baseEv: +baseEv.toFixed(3), edge: +(ev - baseEv).toFixed(3), coins: new Set(bm.slice(0, cnt)).size, pool: sn, v2: 1 };
}
function argmax(a) { let k = 0; for (let j = 1; j < a.length; j++) if (a[j] > a[k]) k = j; return k; }

// 엔진 스캔마다 (market.js snapshot · ⚡스캘핑): 기록 더하기 → 코인마다 새 예측(sim.k2) → 예전·새 예측 순위 칸(sim.kb) →
//  ⚙ 자동 + 새 것 증명이면 점수판 장면 점수(sim.knn)를 새 것으로 (예전 것은 sim.knnOld 로 남겨 같이 채점)
export function sceneStep(series, btcBars, scored, cfg = {}, nowMs = Date.now()) {
  const mode = scene2Mode(cfg);
  if (mode === 'off') return { n: 0 };
  const mood = moodMaps(series, btcBars);
  const prev = sceneRows();
  let rows = sceneAdd(prev, series, btcBars, nowMs, mood, sceneSeen(series, nowMs));
  if (rows.length !== prev.length || rows[0] !== prev[0] || rows.at(-1) !== prev.at(-1)) rows = sceneSave(rows); // 바뀐 게 있을 때만 저장
  const byM = new Map((series || []).map(x => [x.market, x.bars]));
  const use = mode === 'auto' && sceneProven(cfg) === 'new';
  for (const s of scored || []) {
    if (!s.sim?.scalp) continue;
    const q = sceneNow(byM.get(s.market), mood), k2 = q ? sceneQuery(rows, q, s.market, { stopPct: s.sim.stopPct, rtPct: s.sim.rtPct || 0 }, nowMs) : null;
    if (k2) s.sim.k2 = k2;
    if (use && k2) { s.sim.knnOld = s.sim.knn || null; s.sim.knn = k2; }
  }
  rankBands(scored);
  return { n: rows.length, use };
}
// 한 스캔 안에서 예측 순위로 3칸 (1 = 아래 1/3 · 3 = 위 1/3) · 예측이 3개 미만이면 0 → sim.kb = [예전, 새]
//  순위는 점수판이 실제로 쓰는 값 = 장면 차이(edge = 기대 수익 − 전체 평균)로 매김. 기대 수익(ev)엔 코인마다 비용이 들어 있어
//  ev 로 매기면 '비용 싼 코인이 위 칸'만으로도 순위를 맞힌 것처럼 보임 → edge 는 비용이 빠짐 · 같은 값은 같은 칸
export const edgeOld = s => { const k = s?.knnOld || (s?.knn?.v2 ? null : s?.knn); if (!k?.n) return NaN; const e = (k.calN ? k.evCal : k.ev) - k.baseEv; return Number.isFinite(e) ? e : NaN; };
export const edgeNew = s => (s?.k2?.n && Number.isFinite(s.k2.edge) ? s.k2.edge : NaN);
export function rankBands(scored) {
  const sims = (scored || []).map(s => s.sim).filter(s => s?.scalp);
  const band = (get, idx) => {
    const xs = sims.map(s => [s, get(s)]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[1] - b[1]);
    const n = xs.length, flat = n && xs[n - 1][1] - xs[0][1] < 1e-6;
    let i0 = 0;
    xs.forEach(([s, v], i) => { if (i && v - xs[i - 1][1] >= 1e-9) i0 = i; (s.kb ||= [0, 0])[idx] = n >= 3 && !flat ? 1 + Math.min(2, Math.floor(i0 * 3 / n)) : 0; });
  };
  for (const s of sims) s.kb = [0, 0];
  band(edgeOld, 0);
  band(edgeNew, 1);
  for (const s of sims) if (!s.kb[0] && !s.kb[1]) delete s.kb;
}
