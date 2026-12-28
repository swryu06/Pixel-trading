// 🎲 v172 시완 개선 (코드 · AI 0원): 세 가지 모두 "그림자로 재고 → 증명되면 켬" · 증명 전엔 아무것도 안 바뀜
//  ① 손절 위험 낮은 후보 우대 (⚙ simLow): 점수판 후보마다 시완의 "20분 안 흔들림 손절 확률"(보정한 값 · pn)을 남김
//     → 흔들림 낮음(0~20%) · 중간(20~35%) · 높음(35%↑) × 기준 바로 아래(기준−0.5 ~ 기준) · 기준 위 칸으로 '규칙대로 팔았으면'(xr · 비용 뺌)을 날짜별로 잼
//     낮음+바로 아래 칸이 + 로 증명되고(8일↑ · 20묶음↑ · 날짜 t ≥ 기준) 같은 날 중간·높음+바로 아래 칸보다 나으면 그 후보도 회의에 올림
//     (보통 회의 · 승우 결재 그대로 · 크기 ×0.5 · 1순위로만 · 대기 작전 안 세움)
//  ② 장면 찾기 다시 (⚙ scene2 · scene2.js): 예전·새 장면 예측을 스캔마다 순위 3칸으로 나눠 실제 결과(60분 규칙 · 비용 뺌)를 날짜별로 잼
//     순위 증명 = 칸마다 30묶음↑·8일↑ · 위 칸 − 아래 칸 ≥ 0.2%p · 아래 ≤ 가운데 ≤ 위 · 같은 날 (위 − 아래) 날짜 t ≥ 기준
//     → sceneProven() (v171 의 장면 점수 문이 부를 수 있음) · 새 것이 증명되고 ⚙ 자동일 때만 점수판 장면 점수가 새 것으로
//  ③ 시완 후보 다시 줄 세우기 (⚙ simPick): 스캔한 코인마다 재정렬 점수 = 흔들림 낮음 + 아직 덜 움직임(15분 움직임 ÷ ATR) + (증명된) 장면 점수
//     회의 후보에 없는 상위 3개 = "시완 추천 후보" → 안 고른 나머지 · 실제 회의 후보와 같은 날 비교
//     안 고른 나머지보다 확실히 낫고(날짜 t ≥ 기준) 회의 후보만큼은 되면 스캔마다 최대 2개를 회의 후보에 더함 (점수판·기준·토론·승우 그대로)
//  증명 방식은 v169 scorebar.js 와 같음: 같은 코인 60분 안은 첫 번만 · 닫힌 날만 · 날마다 한 번 · 이미 센 날은 다시 안 읽음(high-water)
//   · 날짜 평균의 t · 한쪽 기준 t = max(2, t(p 0.003, 날짜−1)) · 2번 연속 확인 → 켬 · 켠 뒤 새 날짜(최근 20일)로 나빠지면 2번 연속 → 끔
//  켜고 끌 때마다 시완이 한 줄로 알림 (⚙ 그림자면 기록 줄만)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, storeIssue, isEvidenceTeam } from './store.js';
import { preds, drainXn } from './journal.js';
import { clusterRows } from './numbers.js';
import { dayT, pairOf, barCrit, kstDay, dayAdd, teamByDay, BAR, DAILY_CV, cvReset } from './scorebar.js';
import { sceneProven, scene2Mode, SC2_STATE } from './scene2.js';
import { isScalp } from './sim.js';
import { riskCrit, probFail, probText, FAM } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 · 켜진 뒤 시험 기간

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));

export const UP_KEY = SC2_STATE; // 폰 저장 'simUp'
// minDays·minN: 판단 최소 날짜·묶음 · bandN: 장면 칸마다 최소 묶음 · gap: 위−아래 최소 %p · looks: 연속 확인 · waitH: 날짜 닫기(채점 끝 16시간 + 1)
// lowMax·midMax: 흔들림 칸 경계 % · nearW: 기준 바로 아래 폭 · K: 시완 추천 후보 수 · add: 스캔마다 더하는 최대 · half: 크기
export const UP = { keep: 180, minDays: 8, minN: 20, bandN: 30, gap: 0.2, looks: 2, pairMin: 4, waitH: 17, clusterMin: BAR.clusterMin, lo: BAR.lo, hi: BAR.hi,
  lowMax: 20, midMax: 35, nearW: 0.5, K: 3, add: 2, half: 0.5, hist: 40, closeWin: 20, stickyMin: 30, vPt: 1 };
export const UP_MODES = ['auto', 'shadow', 'off'];
const modeOf = v => (UP_MODES.includes(v) ? v : 'auto');
export const lowMode = cfg => modeOf(cfg?.simLow);
export const pickMode = cfg => modeOf(cfg?.simPick);
export { scene2Mode, sceneProven };
export const MODE_KO = { auto: '자동', shadow: '그림자', off: '끔' };
const dayEnd = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + 86400e3;
export const upState = () => { try { const s = load(UP_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };

// ── 흔들림 손절 확률 · 재정렬 점수 ────────────────────────────────────────
// 시완이 고른 손절에 가장 가까운 줄의 "20분 안 흔들림 손절 확률" (보정한 값 · numbers.js noise20 과 같은 줄)
export function shakeOf(sim) {
  const sp = +sim?.stopPct, rows = (sim?.stopMap?.rows || []).filter(r => fin(r?.stop) && fin(r?.pNoise20));
  if (!(sp > 0) || !rows.length) return null;
  return rows.reduce((a, r) => (Math.abs(r.stop - sp) < Math.abs(a.stop - sp) ? r : a)).pNoise20;
}
export const pnBand = pn => (!fin(pn) ? null : pn < UP.lowMax ? 'lo' : pn < UP.midMax ? 'mi' : 'hi');
export const BAND_KO = { lo: `낮음 0~${UP.lowMax}%`, mi: `중간 ${UP.lowMax}~${UP.midMax}%`, hi: `높음 ${UP.midMax}%↑` };
// 점수판 줄에 남길 것 (엔진 recTeam): { pn }
export const teamTag = pick => { const pn = shakeOf(pick?.sim); return fin(pn) ? { pn } : {}; };
// 15분 움직임 ÷ ATR (5분봉 · 마지막은 진행 중이라 현재가)
export function moveOf(c5, atr) {
  if (!Array.isArray(c5) || c5.length < 4 || !(atr > 0)) return null;
  const a = c5.at(-1)?.close, b = c5.at(-4)?.close;
  return a > 0 && b > 0 ? +((a / b - 1) * 100 / atr).toFixed(3) : null;
}
// 재정렬 점수: 흔들림 낮을수록 + · 덜 움직였을수록 + · (증명된 장면 찾기면) 장면 차이 +
export function rerank({ pn, mv, edge = null }) {
  if (!fin(pn) || !fin(mv)) return null;
  return +(-(pn / 100) * 2 - clamp(mv, -2, 3) * 0.3 + (fin(edge) ? clamp(edge, -1, 1) : 0)).toFixed(3);
}
// 증명된 장면 예측의 차이 (새 것이면 k2, 예전 것이면 knn) · 아니면 null
//  ※ ② 날짜 칸 증명(sceneProven)만 봄 · v171 sceneRank 는 일부러 안 봄 (agents.js sceneFor 의 장면 문보다 엄격 → 증명 안 된 + 차이가 안 들어감)
export function provenEdge(sim, cfg, st = null) {
  const v = sceneProven(cfg, st), k = v === 'new' ? sim?.k2 : v === 'old' ? (sim?.knnOld || sim?.knn) : null;
  if (!k?.n) return null;
  const e = (k.calN ? k.evCal : k.ev) - k.baseEv;
  return fin(e) ? (k.gd || k.gw ? Math.min(0, e) : e) : null; /* 📈 v228.x gw */ // 🛡 v228.x 거꾸로 구간은 가점만 0
}
// ③ 스캔마다 (market.js): 재정렬 점수(sim.rr) · 시완 추천 후보(sim.rc) · ⚙ 자동 + 증명이면 최대 2개를 회의 후보에 (sim.ri)
//  더한 코인은 30분 동안 그대로 (추천 상위 3개에서 빠지면 바로 뺌) → 스캔마다 후보가 바뀌어 '안 바뀐 회의 건너뛰기'가 깨지지 않게
//  회의 후보 수(⚙ candidates)는 그대로: 끝 자리(가장 낮은 후보)를 바꿈 · 원래 후보는 적어도 1개 남김
let riMemo = new Map(); // 코인 → 더하기 시작한 시각(ms)
export const _resetPick = () => { riMemo = new Map(); };
export function simPick(scored, picks, cfg = {}, st = upState(), now = Date.now()) {
  const mode = pickMode(cfg);
  if (mode === 'off' || !isScalp(cfg)) { riMemo.clear(); return picks; }
  const base = picks || [], inP = new Set(base.map(p => p.market));
  for (const s of scored || []) {
    if (!s.sim?.scalp) continue;
    const rr = rerank({ pn: shakeOf(s.sim), mv: moveOf(s.c5, s.sim.atr5), edge: provenEdge(s.sim, cfg, st) });
    if (fin(rr)) s.sim.rr = rr;
  }
  const rc = (scored || []).filter(s => fin(s.sim?.rr) && !inP.has(s.market)).sort((a, b) => b.sim.rr - a.sim.rr).slice(0, UP.K);
  rc.forEach(s => { s.sim.rc = 1; });
  if (mode !== 'auto' || st?.pk?.on !== true) { riMemo.clear(); return picks; }
  const cap = Math.max(base.length, fin(+cfg.candidates) && +cfg.candidates > 0 ? Math.floor(+cfg.candidates) : base.length);
  const keepN = Math.max(Math.min(base.length, 1), Math.min(base.length, cap - UP.add)), room = Math.max(0, cap - keepN);
  const stay = rc.filter(s => riMemo.has(s.market) && now - riMemo.get(s.market) < UP.stickyMin * 60e3 && now >= riMemo.get(s.market));
  const add = [...stay, ...rc.filter(s => !stay.includes(s))].slice(0, Math.min(UP.add, room));
  const next = new Map();
  for (const s of add) { s.sim.ri = 1; next.set(s.market, riMemo.has(s.market) && stay.includes(s) ? riMemo.get(s.market) : now); }
  riMemo = next;
  return add.length ? [...base.slice(0, cap - add.length), ...add] : picks;
}
// ① 회의(agents.js)가 묻는 것: 이 점수판 후보를 기준 바로 아래지만 회의에 올리나
export function lowLet(cfg, b, need, snap, st = upState()) {
  if (lowMode(cfg) !== 'auto' || st?.lo?.on !== true || !isScalp(cfg)) return false;
  if (!b || !fin(b.total) || !fin(need) || b.pre) return false;
  if (!(b.total < need && b.total >= need - UP.nearW)) return false;
  const p = (snap?.picks || []).find(x => x.market === b.market);
  return pnBand(shakeOf(p?.sim)) === 'lo';
}

// ── 날짜 요약 ────────────────────────────────────────────────────────────
const add3 = (o, k, w) => { const c = o[k] || (o[k] = [0, 0, 0]); c[0]++; c[1] = rnd(c[1] + w, 4); c[2] = rnd(c[2] + w * w, 4); };
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.c && typeof x.c === 'object';
// ① 한 날짜의 점수판 줄 → 칸 { 'lo_n': [n, Σ, Σ²], ... } (같은 코인 60분 안은 첫 번만 · 묶음은 그날 줄 전부에서 먼저)
export function lowCell(p) {
  const b = pnBand(p?.pn), need = fin(p?.need) ? p.need : fin(p?.needBase) ? p.needBase : null;
  if (!b || need == null || !fin(p.total)) return null;
  const pos = p.total >= need ? 'a' : p.total >= need - UP.nearW ? 'n' : null;
  return pos ? `${b}_${pos}` : null;
}
export function summarizeLow(rows = []) {
  const xs = [];
  for (const p of rows || []) {
    if (!isEvidenceTeam(p) || !fin(p.xr) || p.expired || !fin(p.total)) continue; // 🔧 v178: ai0(회의가 못 사는 줄 · lrOk 도 안 씀)는 빼서 증명 = 실제로 살 수 있는 후보
    const t = Date.parse(p.at); if (!fin(t)) continue;
    xs.push({ t, m: p.market, p });
  }
  xs.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  const c = {};
  for (const x of clusterRows(xs, UP.clusterMin)) { const k = lowCell(x.p); if (k) add3(c, k, clamp(x.p.xr, UP.lo, UP.hi)); }
  return c;
}
// 닫힌 날만 한 번씩 (scorebar rollDaily 와 같은 규칙: 마지막으로 요약한 날 뒤만 · 날짜 순 · 채점 중인 날에서 멈춤 · 처음엔 가장 오래된 날 건너뜀)
export function rollLow(list, days = [], last = null, now = Date.now()) {
  const today = kstDay(now), by = teamByDay(list), ks = [...by.keys()].sort();
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [] };
    L = ks[0] < today ? ks[0] : dayAdd(today, -1);
    if (out.length && out.at(-1).d > L) L = out.at(-1).d;
  }
  const added = [];
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    const rows = by.get(d), end = dayEnd(d);
    if (now < end || (rows.some(p => p.xr === null && !p.expired) && now < end + BAR.waitH * 3600e3)) { stop = d; break; }
    const c = summarizeLow(rows);
    if (Object.keys(c).length && !out.some(x => x.d >= d)) { out.push({ d, c }); added.push(d); }
    L = d;
  }
  if (!stop) { const y = dayAdd(today, -1); if (y > L) L = y; }
  return { days: out.slice(-UP.keep), last: L, added };
}
// ②③ 시완 채점(simcal)에서 '규칙대로 팔았으면'(xn)이 막 채워진 줄 → 칸 (한 줄은 채점될 때 딱 한 번 옴: journal drainXn)
export function calCells(r) {
  const out = [r.rc ? 'rc' : r.picked ? 'pk' : 'np'];
  if (Array.isArray(r.kb)) { if (r.kb[0] >= 1 && r.kb[0] <= 3) out.push(`o${r.kb[0]}`); if (r.kb[1] >= 1 && r.kb[1] <= 3) out.push(`n${r.kb[1]}`); }
  return out;
}
// 더하기 (st.cal 을 바꿈): 닫힌 날(hw 이하)에 늦게 온 줄은 버림 · 같은 칸·같은 코인 60분 안은 첫 번만
export function calAdd(cal0, items, now = Date.now()) {
  const cal = { hw: null, acc: {}, days: [], cl: {}, ...(cal0 && typeof cal0 === 'object' ? cal0 : {}) };
  if (!cal.acc || typeof cal.acc !== 'object') cal.acc = {};
  if (!cal.cl || typeof cal.cl !== 'object') cal.cl = {};
  let n = 0;
  const xs = (items || []).map(r => ({ r, t: Date.parse(r?.at) })).filter(x => fin(x.t) && fin(x.r.xn)).sort((a, b) => a.t - b.t);
  for (const { r, t } of xs) {
    const d = kstDay(t);
    if (cal.hw && d <= cal.hw) continue;
    const tm = Math.floor(t / 60e3), m = String(r.market || '');
    for (const k of calCells(r)) {
      const key = `${k}|${m}`, t0 = cal.cl[key];
      if (fin(t0) && tm - t0 < UP.clusterMin && tm >= t0) continue;
      cal.cl[key] = tm;
      // 장면 순위 칸(o·n)은 비용 빼기 전 값 (코인마다 비용이 달라 비용만으로 위·아래가 갈리지 않게) · 나머지는 비용 뺀 값
      const g = /^[on]\d$/.test(k) ? r.xn + (fin(+r.rt) ? +r.rt : 0) : r.xn;
      add3(cal.acc[d] ||= {}, k, clamp(g, UP.lo, UP.hi)); n++;
    }
  }
  const lim = Math.floor(now / 60e3) - 6 * 60; // 6시간 지난 묶음 기억은 지움
  for (const [k, v] of Object.entries(cal.cl)) if (!(v >= lim)) delete cal.cl[k];
  return { cal, n };
}
// 날짜 닫기: 날 끝 + 17시간 (그 뒤엔 채점이 안 옴) → days 로 옮기고 hw 올림
export function calClose(cal, now = Date.now()) {
  const closed = [];
  for (const d of Object.keys(cal.acc || {}).sort()) {
    if (now < dayEnd(d) + UP.waitH * 3600e3) break;
    const c = cal.acc[d]; delete cal.acc[d];
    if (cal.hw && d <= cal.hw) continue;
    if (c && Object.keys(c).length) { cal.days = [...(cal.days || []).filter(goodRec), { d, c }].slice(-UP.keep); closed.push(d); }
    cal.hw = d;
  }
  return closed;
}

// ── 묶음 통계 · 검사 ─────────────────────────────────────────────────────
// days [{ d, c: { 칸: [n, Σ, Σ²] } }] · cells 칸 · from 이 날 뒤(초과)만 → { n, B, mean(날짜 평균), t, days }
export function poolC(days, cells, from = null) {
  const ds = []; let n = 0;
  for (const x of days || []) {
    if (from && !(x.d > from)) continue;
    let dn = 0, dsum = 0;
    for (const id of cells) { const v = x.c?.[id]; if (Array.isArray(v) && v[0] > 0 && fin(v[1])) { dn += v[0]; dsum += v[1]; } }
    if (dn > 0) { ds.push({ d: x.d, n: dn, m: dsum / dn }); n += dn; }
  }
  const st = dayT(ds.map(x => x.m));
  return { n, B: st.B, mean: r3(st.m), t: r2(st.t), days: ds };
}
const pk = p => ({ n: p.n, B: p.B, mean: p.mean, t: p.t });
// ① 낮음+바로 아래가 + 이고 같은 날 중간·높음+바로 아래보다 나은가
export function lowTest(days, from = null) {
  const L = poolC(days, ['lo_n'], from), O = poolC(days, ['mi_n', 'hi_n'], from), vs = pairOf(L, O);
  const enough = L.B >= UP.minDays && L.n >= UP.minN, crit = r2(riskCrit(L.B, barCrit)); // 📋 v176 전체 기준
  const better = vs.B >= UP.pairMin && vs.mean > 0;
  const ok = enough && L.mean > 0 && L.t != null && L.t >= crit && better;
  const bad = enough && (L.mean <= 0 || (vs.B >= UP.pairMin && vs.mean <= 0));
  return { ok, bad, chk: { B: L.B, n: L.n, m: L.mean, t: L.t, crit, vs: vs.mean, vsB: vs.B } };
}
// ② 예측 순위 3칸 (ver 'o' 예전 · 'n' 새)
export function sceneTest(days, ver, from = null) {
  const b = [1, 2, 3].map(k => poolC(days, [`${ver}${k}`], from)), d = pairOf(b[2], b[0]);
  const enough = b.every(x => x.n >= UP.bandN && x.B >= UP.minDays), crit = r2(riskCrit(d.B, barCrit, 2)); // 📋 v176 예전·새 2개 · 전체 기준
  const spread = b[2].mean != null && b[0].mean != null ? r3(b[2].mean - b[0].mean) : null;
  const mono = b.every(x => x.mean != null) && b[0].mean <= b[1].mean && b[1].mean <= b[2].mean;
  const ok = enough && spread >= UP.gap && mono && d.B >= UP.minDays && d.t != null && d.t >= crit;
  const bad = enough && (d.mean == null || d.mean <= 0);
  return { ok, bad, chk: { bands: b.map(pk), spread, mono, B: d.B, m: d.mean, t: d.t, crit } };
}
// ③ 시완 추천 후보 vs 안 고른 나머지 · 회의 후보 (같은 날 짝)
export function pickTest(days, from = null) {
  const R = poolC(days, ['rc'], from), N = poolC(days, ['np'], from), P = poolC(days, ['pk'], from), vN = pairOf(R, N), vP = pairOf(R, P);
  const enough = R.B >= UP.minDays && R.n >= UP.minN, crit = r2(riskCrit(vN.B, barCrit)), critR = r2(riskCrit(R.B, barCrit)); // 📋 v176 전체 기준
  // 켜기: 추천 자체가 비용 빼고 + (t ≥ 기준 · ① 과 같은 규칙) · 안 고른 나머지보다 나음 (t ≥ 기준) · 회의 후보보다도 나음 (8일↑ · t ≥ 1)
  const ok = enough && R.mean > 0 && R.t != null && R.t >= critR && vN.B >= UP.minDays && vN.mean > 0 && vN.t != null && vN.t >= crit
    && vP.B >= UP.minDays && vP.mean > 0 && vP.t != null && vP.t >= UP.vPt;
  const bad = enough && (R.mean == null || R.mean <= 0 || vN.mean == null || vN.mean <= 0 || (vP.B >= UP.pairMin && vP.mean < 0));
  return { ok, bad, chk: { R: pk(R), N: pk(N), P: pk(P), vN: vN.mean, vNB: vN.B, vNt: vN.t, vP: vP.mean, vPB: vP.B, vPt: vP.t, crit, critR } };
}
// 하루 한 번 (새로 닫힌 날이 있을 때만): 꺼져 있으면 ok 2번 연속 → 켬 · 켜져 있으면 켠 뒤 새 날짜로 bad 2번 연속 → 끔
//  post (📋 v176 · 더 사게 하는 장치만): 켠 뒤 날짜 → { B, mean } · 켠 뒤 새 날짜 5~20일 평균이 + 가 아니면 바로 끔 (시험 기간 · famcrit.probFail)
export function leverStep(st0, days, test, now = Date.now(), post = null, rid = '') {
  const st = { on: false, up: 0, dn: 0, seen: null, from: null, ...(st0 && typeof st0 === 'object' ? st0 : {}) };
  const ld = (days || []).at(-1)?.d;
  if (!ld || (st.seen && ld <= st.seen)) return { st, change: null };
  st.seen = ld;
  // 켜져 있으면 켠 뒤 날짜 중 최근 closeWin 일로 끄기 검사 (빨리 끄는 쪽이 안전) · 꺼져 있으면 마지막으로 바꾼 뒤 날짜 전부로 켜기 검사
  const T = st.on ? test((days || []).filter(x => !st.from || x.d > st.from).slice(-UP.closeWin), null) : test(days, st.from);
  st.chk = { day: kstDay(now), ok: !!T.ok, bad: !!T.bad, ...T.chk };
  let change = null;
  if (!st.on) { st.dn = 0; st.up = T.ok ? (st.up || 0) + 1 : 0; if (st.up >= UP.looks && (!rid || refOk(rid, refDay(T.chk), { ko: rid, now }))) change = { kind: 'open', ...T.chk }; } // 🧮 v228.92 심판 보류 → 꺼진 그대로 (다음 날 다시)
  else {
    st.up = 0; st.dn = T.bad ? (st.dn || 0) + 1 : 0;
    let pr = null; try { pr = post ? post((days || []).filter(x => !st.from || x.d > st.from).slice(0, FAM.probMax)) : null; } catch { pr = null; } // 🔧 v176 검사: 켠 뒤 처음 20일만 (오래 꺼졌다 켜져도 시험을 건너뛰지 않게)
    if (pr) st.chk.post = { B: pr.B, m: pr.mean };
    if (pr && probFail(pr.B, pr.mean)) change = { kind: 'close', why: 'prob', ...T.chk, pB: pr.B, pm: pr.mean };
    else if (st.dn >= UP.looks) change = { kind: 'close', ...T.chk };
  }
  if (change) Object.assign(st, { on: change.kind === 'open', from: ld, up: 0, dn: 0, at: now });
  return { st, change };
}

// ── 엔진 틱 ──────────────────────────────────────────────────────────────
// 10분마다 + 시완 채점 직후: ②③ 새 채점 줄 더하기 · 날짜 닫기 · ① 점수판 하루 요약 · 세 가지 검사 → 바뀐 것 [{ lv, kind, mode, ... }]
export function simUpTick(cfg = {}, now = Date.now(), { list = null, items = null } = {}) {
  const st = upState(), changes = [], hist = c => { st.hist = [{ at: now, day: kstDay(now), ...c }, ...(st.hist || [])].slice(0, UP.hist); };
  const lm = lowMode(cfg), sm = scene2Mode(cfg), pm = pickMode(cfg);
  st.v = 1;
  // ②③ 시완 채점
  const got = items || drainXn();
  if (sm !== 'off' || pm !== 'off') {
    const { cal } = calAdd(st.cal, got, now);
    calClose(cal, now);
    st.cal = cal;
    const days = cal.days || [];
    if (sm !== 'off') {
      st.sc = st.sc && typeof st.sc === 'object' ? st.sc : {};
      if (st.orv !== 2) { // 🔧 v226.15 예전 장면 찾기 매도 규칙이 바뀜(본전선에 비용) → 예전 것 증명은 그 뒤 날짜로 처음부터
        if (st.sc.old && typeof st.sc.old === 'object') st.sc.old = { on: false, up: 0, dn: 0, seen: st.sc.old.seen ?? null, from: dayAdd(kstDay(now), -1) };
        st.orv = 2;
      }
      for (const ver of ['new', 'old']) {
        const v = ver === 'new' ? 'n' : 'o', { st: s, change } = leverStep(st.sc[ver], days, (ds, from) => sceneTest(ds, v, from), now, ds => pairOf(poolC(ds, [`${v}3`]), poolC(ds, [`${v}1`])), `🎬 시완 장면 ${ver}`);
        st.sc[ver] = s;
        if (change) { const c = { lv: 'sc', ver, mode: sm, ...change }; changes.push(c); hist(c); }
      }
    }
    if (pm !== 'off') {
      // 장면 증명이 바뀌면(③ 재정렬 점수에 들어가는 장면 차이가 바뀜) 예전 규칙으로 모은 증거는 안 씀: 연속 확인을 0으로 · 오늘부터 다시 셈
      const pv = sceneProven(cfg, st) || null;
      if (st.pk && typeof st.pk === 'object' && (st.pk.pv ?? null) !== pv) st.pk = { ...st.pk, up: 0, dn: 0, from: dayAdd(kstDay(now), -1) };
      st.pk = { ...(st.pk && typeof st.pk === 'object' ? st.pk : {}), pv };
      const { st: s, change } = leverStep(st.pk, days, pickTest, now, ds => poolC(ds, ['rc']), '🎯 시완 추천');
      st.pk = s;
      if (change) { const c = { lv: 'pk', mode: pm, ...change }; changes.push(c); hist(c); }
    }
  }
  // ① 점수판 (🛡 기록이 깨진 동안은 날짜를 닫지 않음)
  if (lm !== 'off' && (list || !(storeIssue.bad?.preds || storeIssue.bigHold))) {
    let lo = st.lo && typeof st.lo === 'object' ? st.lo : {};
    const PL = list || preds();
    if (st.lcv !== DAILY_CV) { const c = cvReset(lo.days, lo.last, PL); lo = { ...lo, days: c.days, last: c.last }; st.lcv = DAILY_CV; } // 🔧 v178 ai0 섞인 날 한 번 다시 요약 (scorebar DAILY_CV)
    const R = rollLow(PL, lo.days, lo.last, now);
    const { st: s, change } = leverStep({ ...lo, days: undefined, last: undefined }, R.days, lowTest, now, ds => poolC(ds, ['lo_n']), '🛡 시완 손절 위험 낮음');
    st.lo = { ...s, days: R.days, last: R.last };
    if (change) { const c = { lv: 'lo', mode: lm, ...change }; changes.push(c); hist(c); }
  }
  save(UP_KEY, st);
  return { changes, st };
}
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
// 켜고 끌 때 시완 한 줄
export function upText(c) {
  if (c.why === 'prob') return probText(c.lv === 'lo' ? '🎲 손절 위험 낮은 후보 우대' : c.lv === 'sc' ? `🎲 ${c.ver === 'new' ? '새' : '예전'} 장면 찾기 순위` : '🎲 시완 추천 후보', c.pB, c.pm); // 📋 v176
  const on = c.kind === 'open';
  if (c.lv === 'lo') return on ? `🎲 손절 위험 낮은 후보 우대 켬: 기준 바로 아래 · 흔들림 낮은 후보를 샀다면 ${c.B}일간 ${sgn(c.m)}% (t ${sgn(c.t)} ≥ ${c.crit} · 중간·높음보다 ${sgn(c.vs)}%p) → 회의에 올려요 (크기 ×${UP.half})`
    : `🎲 손절 위험 낮은 후보 우대 끔: 켠 뒤 ${c.B}일간 ${sgn(c.m)}% (중간·높음보다 ${sgn(c.vs)}%p) → 예전처럼 기준 넘은 후보만`;
  if (c.lv === 'sc') return on ? `🎲 ${c.ver === 'new' ? '새' : '예전'} 장면 찾기 순위 증명: 위 칸 − 아래 칸 ${sgn(c.spread)}%p (${c.B}일 · t ${sgn(c.t)} ≥ ${c.crit})${c.ver === 'new' ? ' → 점수판 장면 점수를 새 것으로' : ''}`
    : `🎲 ${c.ver === 'new' ? '새' : '예전'} 장면 찾기 순위 증명 풀림: 켠 뒤 위 − 아래 ${sgn(c.m)}%p (${c.B}일)${c.ver === 'new' ? ' → 점수판 장면 점수는 예전 것으로' : ''}`;
  return on ? `🎲 시완 추천 후보 켬: 안 고른 코인보다 ${sgn(c.vN)}%p (${c.vNB}일 · t ${sgn(c.vNt)} ≥ ${c.crit}) · 회의 후보보다 ${sgn(c.vP)}%p → 스캔마다 최대 ${UP.add}개를 회의 후보에 더해요`
    : `🎲 시완 추천 후보 끔: 켠 뒤 안 고른 코인보다 ${sgn(c.vN)}%p · 회의 후보보다 ${sgn(c.vP)}%p → 더하지 않아요`;
}

// ── 카드 · 📸 줄 ─────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'down' : '');
const N = v => (v != null && v !== '' && fin(+v) ? String(+v) : '—');
const pct = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const row = (ko, p) => `<tr><td>${esc(ko)}</td><td>${N(p.n)}</td><td>${N(p.B)}</td><td class="${cls(p.mean)}">${pct(p.mean)}</td><td>${+p.B >= 2 ? sgn(p.t) : '—'}</td></tr>`;
const head = first => `<tr><th>${esc(first)}</th><th>묶음</th><th>날짜</th><th>날짜 평균</th><th>t</th></tr>`;
const stLine = (s, mode) => mode === 'off' ? '⚙ 끔 (기록·검사 안 함 · 예전대로)' : `${s?.on ? `<b>켜짐</b>${mode !== 'auto' ? ' (⚙ 그림자: 실제론 안 씀)' : ''}` : '꺼짐 (증명 전 · 아무것도 안 바뀜)'}${s?.chk ? ` · ${esc(s.chk.day)} 확인${s.on ? (s.dn ? ` · 나빠짐 ${s.dn}/${UP.looks}` : '') : s.up ? ` · 통과 ${s.up}/${UP.looks}` : ''}` : ''}`;
// 오늘·아직 안 닫힌 날까지 화면에만 더함 (검사엔 안 씀)
function liveDays(st, list, now) {
  const lo = st.lo || {}, R = rollLow(list, lo.days, lo.last, now + 400 * 86400e3); // 화면용: 모두 닫힌 것처럼 (검사엔 안 씀)
  const cal = st.cal || {}, cd = [...(cal.days || []).filter(goodRec), ...Object.entries(cal.acc || {}).filter(([d]) => !cal.hw || d > cal.hw).map(([d, c]) => ({ d, c }))].sort((a, b) => (a.d < b.d ? -1 : 1));
  return { lo: R.days, cal: cd };
}
export function simUpCard(cfg = {}, list = preds(), now = Date.now(), st = upState()) {
  const L = liveDays(st, list, now), lm = lowMode(cfg), sm = scene2Mode(cfg), pm = pickMode(cfg);
  const note = `<small class="muted">값 = 그 후보를 샀다면 "규칙대로 팔았으면"(손절·목표·20분 점검·60분 · 비용 뺌 · −2~+2.5%로 자름) · 같은 코인 60분 안은 첫 번만 · 날짜별 평균의 평균과 t · 표는 오늘까지 보여 주지만 켜고 끄는 검사는 닫힌 날만</small>`;
  // ①
  const lowT = ['n', 'a'].map(pos => ['lo', 'mi', 'hi'].map(b => row(`${BAND_KO[b]} · ${pos === 'n' ? '기준 바로 아래' : '기준 위'}`, poolC(L.lo, [`${b}_${pos}`])))).flat().join('');
  const lo = `<h3>🎲 ① 손절 위험 낮은 후보 우대 (⚙ ${esc(MODE_KO[lm])})</h3><p class="note">${stLine(st.lo, lm)}<br>흔들림(20분 안 손절 확률) 낮은 후보가 기준 바로 아래(기준−${UP.nearW}~기준)에서도 돈이 되면, 그 후보도 회의에 올려요 (승우 결재 그대로 · 크기 ×${UP.half}). 켜는 조건: ${UP.minDays}일↑ · ${UP.minN}묶음↑ · 날짜 평균 + · t ≥ 기준 · 같은 날 중간·높음보다 나음 · ${UP.looks}번 연속</p><table class="sb">${head('흔들림 · 자리')}${lowT}</table>`;
  // ②
  const sb = v => [1, 2, 3].map(k => poolC(L.cal, [`${v}${k}`]));
  const o = sb('o'), n = sb('n'), BK = ['아래 1/3', '가운데', '위 1/3'];
  const nb = p => `${N(p.n)} · ${N(p.B)}일`;
  const scRows = [0, 1, 2].map(i => `<tr><td>${BK[i]}</td><td>${nb(o[i])}</td><td class="${cls(o[i].mean)}">${pct(o[i].mean)}</td><td>${nb(n[i])}</td><td class="${cls(n[i].mean)}">${pct(n[i].mean)}</td></tr>`).join('');
  const gapO = o[2].mean != null && o[0].mean != null ? r3(o[2].mean - o[0].mean) : null, gapN = n[2].mean != null && n[0].mean != null ? r3(n[2].mean - n[0].mean) : null;
  const pairT = (hi, lo) => { const d = pairOf(hi, lo); return d.B >= 2 && d.t != null ? `같은 날 ${d.B}일 · t ${sgn(d.t)} (기준 ${r2(barCrit(d.B))})` : '같은 날 짝 모으는 중'; };
  const pv = sceneProven(cfg, st);
  const sc = `<h3>🎲 ② 장면 찾기: 예전 vs 새 (⚙ ${esc(MODE_KO[sm])})</h3><p class="note">예전: 최근 약 3일 5분봉 · 새: 결과까지 끝난 장면 최대 ${14}일 · 비트코인·시장 분위기 · ATR로 맞춤 (미래 안 봄)<br>예전 ${stLine(st.sc?.old, 'auto')} · 새 ${stLine(st.sc?.new, sm)} · 지금 점수판 장면 점수: <b>${pv === 'new' ? '새 것' : '예전 것'}</b>${pv ? '' : ' (증명된 것 없음)'}</p>
<table class="sb"><tr><th>예측 순위 (스캔마다)</th><th>예전 묶음</th><th>예전 실제</th><th>새 묶음</th><th>새 실제</th></tr>${scRows}<tr><td>위 − 아래</td><td></td><td class="${cls(gapO)}">${gapO == null ? '—' : `${sgn(gapO)}%p`}</td><td></td><td class="${cls(gapN)}">${gapN == null ? '—' : `${sgn(gapN)}%p`}</td></tr></table>
<p class="note">위 − 아래: 예전 ${pairT(o[2], o[0])} · 새 ${pairT(n[2], n[0])}<br>순위 = 스캔마다 장면 차이(기대 수익 − 전체 평균) 순 · 칸 값은 비용 빼기 전 (코인마다 비용이 달라 비용만으로 순위가 맞아 보이지 않게)<br>순위를 맞힌다 = 위 칸 실제가 아래 칸보다 ${UP.gap}%p 넘게 높고 · 아래 ≤ 가운데 ≤ 위 · 칸마다 ${UP.bandN}묶음↑ · 같은 날 (위 − 아래) t ≥ 기준 · ${UP.looks}번 연속</p>`;
  // ③
  const R = poolC(L.cal, ['rc']), Nn = poolC(L.cal, ['np']), P = poolC(L.cal, ['pk']), vN = pairOf(R, Nn), vP = pairOf(R, P);
  const pkH = `<h3>🎲 ③ 시완 추천 후보 (⚙ ${esc(MODE_KO[pm])})</h3><p class="note">${stLine(st.pk, pm)}<br>회의 후보(급등을 쫓기 쉬움) 밖에서 흔들림 낮고 아직 덜 움직인 코인 ${UP.K}개를 시완이 고름. 켜지면 스캔마다 최대 ${UP.add}개를 회의 후보에 더해요 (점수판·기준·토론·승우는 그대로)</p><table class="sb">${head('후보')}${row(`시완 추천 (${UP.K}개)`, R)}${row('안 고른 나머지', Nn)}${row('회의 후보', P)}</table><p class="note">같은 날 짝: 추천 − 나머지 ${vN.B ? `${sgn(vN.mean)}%p (${vN.B}일 · t ${sgn(vN.t)})` : '—'} · 추천 − 회의 후보 ${vP.B ? `${sgn(vP.mean)}%p (${vP.B}일)` : '—'}</p>`;
  const hist = (st.hist || []).slice(0, 6).map(h => `<div class="row"><span>${esc(h.day)}</span><small>${esc(upText(h))}${h.mode && h.mode !== 'auto' ? ' (그림자)' : ''}</small></div>`).join('');
  return `<h3>🎲 v172 시완 개선</h3><p class="note">${note}</p>${lo}${sc}${pkH}${hist ? `<h3>켜고 끈 기록</h3>${hist}` : ''}`;
}
// 📸 한 장 요약 · 📋 직무표 줄 [상태, 숫자]
export function simUpKit(cfg = {}, which = 'lo', st = upState()) {
  const lvOf = { lo: [lowMode(cfg), st.lo], sc: [scene2Mode(cfg), st.sc?.new], pk: [pickMode(cfg), st.pk] }[which];
  if (!lvOf) return ['—', ''];
  const [mode, s] = lvOf, c = s?.chk;
  if (mode === 'off') return ['⚙ 끔', '예전대로'];
  const state = s?.on ? `✓ 켜짐${mode === 'shadow' ? ' (그림자)' : ''}` : '모으는 중 (증명 전)';
  if (which === 'sc') { const pv = sceneProven(cfg, st); return [state, `점수판 장면: ${pv === 'new' ? '새 것' : '예전 것'}${pv ? ' (증명)' : ''}${c ? ` · 위−아래 ${c.spread == null ? '—' : `${sgn(c.spread)}%p`} · ${N(c.B)}일` : ''}`]; }
  if (which === 'pk') return [state, c ? `추천 ${N(c.R?.n)}묶음 · ${N(c.R?.B)}일 · 나머지보다 ${c.vN == null ? '—' : `${sgn(c.vN)}%p`}` : '확인 전'];
  return [state, c ? `낮음·바로 아래 ${N(c.n)}묶음 · ${N(c.B)}/${UP.minDays}일 · ${pct(c.m)}` : '확인 전'];
}
// 🎲 엔진에 붙는 것 (engine.js Object.assign)
export const methods = {
  // 10분마다 + 시완 채점 직후 (force) · 바뀌면 시완 한 줄 (⚙ 그림자면 기록 줄만) · 어떤 오류도 매매로 안 넘어옴
  simUpTick(now = Date.now(), force = false) {
    if (!force && now - (this.simUpPolled || 0) < 10 * 60e3) return null;
    this.simUpPolled = now;
    let r = null;
    try { r = simUpTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = upText(c); if (c.mode === 'auto') this.ui.say('SIM', t); else this.log(`${t} (그림자: 실제론 안 바뀜)`, 'SIM'); }
    return r;
  },
  simUpTeam(snap, market) { try { return teamTag((snap?.picks || []).find(p => p.market === market)); } catch { return {}; } },
  // 회의 하나(snap)에 한 번만 폰에서 읽음 (점수판 줄마다 다시 읽지 않게)
  simLowLet(b, need, snap) {
    try {
      const memo = (this.simUpMemo ||= new WeakMap()), key = snap && typeof snap === 'object' ? snap : null;
      let st = key ? memo.get(key) : null;
      if (!st) { st = upState(); if (key) memo.set(key, st); }
      return lowLet(this.cfg, b, need, snap, st);
    } catch { return false; }
  },
};
