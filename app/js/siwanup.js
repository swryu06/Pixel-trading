// 🎲 v228.x 시완 업그레이드 (대표님 결정 1·2 · 🎲 시완 성적표: 흔들림 예측은 잘 맞고 · 장면 예측 승률은 거꾸로)
//  🚧 흔들림 거르기 (⚙ shakeGate 'live' 기본 · 'off'):
//   회의 후보 중 시완 '20분 안 흔들림 손절 확률'(채점 기록과 같은 값 · 보정 전) ≥ 35% 인 코인은 토론·다인·리스크 위원회·승우를 안 부르고 다음 후보로
//   (🚦 어차피 못 사는 후보와 같은 길 · 심사 자리·승우 한도·AI 비용을 안 씀 · 훑는 코인 수는 그대로 · 채점 줄도 그대로)
//   예외 (그대로 회의): 💪 압도적 합의 (×1 길) · 🪑 증명된 출처 자리 (seatq 바꾼 자리 q · 증명된 출신) · 사요 ≥ 5
//   늘 확인: 채점 끝난 줄(30분 뒤 · 앞을 안 봄)로 35%↑ 칸 최근 100건(40건↑) 실제 20분 안 손절 비율 < 30% → 3일 쉼 (그 뒤 줄로 다시 봄)
//   거른 후보는 기록 (shakeGateLog) → 같은 스캔 채점 줄의 20·30분 뒤 (비용 뺌) '샀다면' → 🎲 카드 '🚧 흔들림 거름 오늘 n · 거른 후보 샀다면 평균 x% (n)'
//  📈 장면 기대 수익 예측 (⚙ sceneEv 'auto' 기본 · 'shadow' 기록만 · 'off' 끔):
//   비슷한 장면 순간들의 비용 뺀 결과를 최근일수록 무겁게 (반감기 5일) 평균 → 채점 치우침 보정 → 그 예측 승률 칸 실제 평균 쪽으로 당김 (k 30)
//   그림자: 채점 줄(ep · 60분 '규칙대로 팔았으면' anNet)을 예측 순서대로 4칸 → 칸 평균이 위로 갈수록 크고(줄지 않음) 맨 위 칸 평균 > 0 · 40건↑ · t > 1
//    (또는 48시간 지나 맨 위 칸 25건↑ · 평균 > 0 · 순서 맞음) → 실전
//   실전: 승률 대신 이 예측이 장면 신호 (순위 knnTie · 점수판 knnEdge · 장면 문 sceneFor · 🛡 막기 칸) · 🛡 나쁜 칸(10건↑ 평균 < 0)은 가점 없음 · 감점은 그대로
//    AI 자료 similarScenes 엔 실전일 때만 evPred (아니면 자료 그대로 · 해시 그대로)
//   ↩ 실전 맨 위 칸 최근 40건(20건↑) 평균 < 0 → 그림자로 (그 뒤 줄만 다시 셈)
//  가벼운 모듈 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 새 요청·새 시계 없음 · 서버 → 폰 1.5KB 안
import { load, save } from './store.js';
import { simcal, anCalib, AN_CAL } from './journal.js';
import { sgBands, sgMode, SG, stat } from './candscene.js';
import { s4Pre } from './strong4.js';
import { sqSources, sqStats } from './seatq.js';

const fin = Number.isFinite;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const objSt = k => { try { const s = load(k, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };

// ── 🚧 흔들림 거르기 ────────────────────────────────────────────────
export const SH = Object.freeze({ st: 'shakeGateSt', log: 'shakeGateLog', cut: 35, buyN: 5, last: 100, minN: 40, floor: 30, restMs: 3 * 86400e3, keep: 300, days: 7, dedupMs: 30 * 60e3, joinMs: 15 * 60e3, rtDef: 0.2, memoMs: 10 * 60e3 });
export const shMode = cfg => (cfg?.shakeGate === 'off' ? 'off' : 'live');
export const shState = () => objSt(SH.st);
const restOn = (s, now) => !!s?.rest && fin(+s.rest.until) && now < +s.rest.until;
export const shPhase = (cfg, now = Date.now(), s = shState()) => (shMode(cfg) === 'off' ? 'off' : restOn(s, now) ? 'rest' : 'live');
// 시완 흔들림 확률 (채점 줄 pNoise 와 같은 줄·같은 값: 추천 손절 줄 → 없으면 손절 이상 첫 줄 · 보정 전 값)
export function shakeP(sim) {
  const rows = sim?.stopMap?.rows; if (!Array.isArray(rows) || !rows.length) return null;
  const r = rows.find(x => x.stop === sim.stopMap.recommend) || rows.find(x => x.stop >= sim.stopPct) || null;
  const v = r ? (r.pNoiseRaw ?? r.pNoise20) : null;
  return fin(+v) ? +v : null;
}
// 채점 끝난 줄로 35%↑ 칸 (앞을 안 봄 · 30분 뒤 채점된 줄만)
export function shCal(rows = simcal(), from = 0) {
  const x = (rows || []).filter(r => r && !r.expired && r.ret30 != null && fin(r.pNoise) && r.hit20 != null && r.pNoise >= SH.cut && (Date.parse(r.at) || 0) >= from).slice(-SH.last);
  const n = x.length;
  return { n, pred: n ? Math.round(mean(x.map(r => r.pNoise))) : null, real: n ? Math.round(x.filter(r => r.hit20).length / n * 100) : null };
}
let stepAt = 0;
// 늘 확인 (회의마다 · 10분 기억): 35%↑ 칸 실제가 30% 아래로 → 3일 쉼
export function shStep(cfg, now = Date.now(), o = {}) {
  if (shMode(cfg) === 'off') return shState();
  if (!o.force && now - stepAt < SH.memoMs && stepAt <= now) return shState();
  stepAt = now;
  const s = shState();
  if (restOn(s, now)) return s;
  const c = shCal(o.rows || simcal(), +s.ck || 0);
  if (c.n >= SH.minN && c.real < SH.floor) { const v = { ...s, rest: { until: now + SH.restMs, at: now, n: c.n, real: c.real, pred: c.pred }, ck: now, rv: (+s.rv || 0) + 1 }; try { save(SH.st, v); } catch { /* 기록만 */ } return v; }
  return s;
}
export const _shReset = () => { stepAt = 0; };
// 예외: 💪 압도적 합의 · 🪑 증명된 출처 자리 · 사요 ≥ 5
export function shExempt(cfg, row, M, now = Date.now()) {
  try { if (+row?.cnK >= SH.buyN) return 'buy5'; } catch { /* 다음 */ }
  try { if (s4Pre(cfg, row, now)) return 's4'; } catch { /* 다음 */ }
  try {
    const m = row?.market; if (!m || !M) return '';
    if (M.q && typeof M.q === 'object' && M.q[m]) return 'seat';
    const o = M.o && typeof M.o === 'object' ? M.o[m] : null;
    if (o && o !== 'n' && sqSources(sqStats(now)).some(x => x.k === o)) return 'seat';
  } catch { /* 예외 아님 */ }
  return '';
}
// 회의 후보 하나 (agents 심사 앞): 거를까 → { p } | null
export function shGate({ cfg, row, pick, M = null, now = Date.now() } = {}) {
  try {
    if (shPhase(cfg, now) !== 'live') return null;
    const p = shakeP(pick?.sim);
    if (!fin(p) || p < SH.cut) return null;
    if (shExempt(cfg, row, M, now)) return null;
    return { p };
  } catch { return null; }
}
export const shLog = () => { try { const a = load(SH.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
// 거른 후보 기록 (같은 코인 30분 안 한 번만)
export function shRec(m, p, now = Date.now()) {
  try {
    const a = shLog();
    if (a.some(x => x.m === m && now - x.t < SH.dedupMs && x.t <= now)) return false;
    a.push({ t: now, m, p: Math.round(p) });
    save(SH.log, a.slice(-SH.keep));
    return true;
  } catch { return false; }
}
// 거른 후보 '샀다면' (같은 스캔 채점 줄 · 그 뒤 20·30분 종가 − 비용)
export function shWhatIf(log = shLog(), rows = simcal(), now = Date.now()) {
  const from = now - SH.days * 86400e3, by = new Map();
  for (const r of rows || []) { if (!r || r.expired || r.ret30 == null) continue; (by.get(r.market) || by.set(r.market, []).get(r.market)).push(r); }
  const a30 = [], a20 = [];
  for (const x of log || []) {
    if (!(x.t >= from)) continue;
    const c = (by.get(x.m) || []).filter(r => { const t = Date.parse(r.at); return t <= x.t && x.t - t <= SH.joinMs; }).at(-1);
    if (!c) continue;
    const rt = fin(c.rt) ? c.rt : SH.rtDef;
    if (fin(c.ret30)) a30.push(c.ret30 - rt);
    if (fin(c.r20)) a20.push(c.r20 - rt);
  }
  return { n: a30.length, m30: r3(mean(a30)), n20: a20.length, m20: r3(mean(a20)) };
}

// ── 📈 장면 기대 수익 예측 ───────────────────────────────────────────
export const EV = Object.freeze({ st: 'sceneEvSt', hlDays: 5, k: 30, bands: 4, proofN: 40, proofT: 1, fastMs: 48 * 3600e3, fastN: 25, revN: 40, revMin: 20, minRows: 8, memoMs: 10 * 60e3 });
export const EV_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const evMode = cfg => (EV_MODES.includes(cfg?.sceneEv) ? cfg.sceneEv : 'auto');
export const evState = () => objSt(EV.st);
const putEv = s => { try { save(EV.st, s); } catch { /* 기록만 */ } return s; };
export const evLive = (cfg, st = evState()) => evMode(cfg) === 'auto' && st.on === true;
export const evPhase = (cfg, st = evState()) => (evMode(cfg) === 'off' ? 'off' : evLive(cfg, st) ? 'live' : 'shadow');
// 예측 (순수): 최근일수록 무거운 평균(ew · analog) + 채점 치우침 → 그 승률 칸 실제 평균 쪽으로 (ne/(ne+k))
export function evPred(knn, G = null, cal = null) {
  if (!knn?.n) return null;
  const raw0 = fin(knn.ew) ? knn.ew : knn.ev; if (!fin(raw0)) return null;
  const raw = raw0 + (cal && fin(cal.evBias) && fin(cal.w) ? cal.evBias * cal.w : 0);
  const ne = fin(knn.ne) && knn.ne > 0 ? knn.ne : knn.n;
  const b = (G?.bands || []).find(x => knn.pWin >= x.a && knn.pWin < x.b);
  const all = (G?.bands || []).filter(x => x.n > 0 && fin(x.avg)), allN = all.reduce((s, x) => s + x.n, 0);
  const prior = b && b.n >= SG.minN && fin(b.avg) ? b.avg : allN >= SG.minN ? all.reduce((s, x) => s + x.avg * x.n, 0) / allN : null;
  if (prior == null) return r3(raw);
  const w = ne / (ne + EV.k);
  return r3(w * raw + (1 - w) * prior);
}
// 예측 순서대로 4칸 (같은 건수) → [{ lo, hi, n, pred, real, t }]
export function evBands(rows, nb = EV.bands) {
  const x = (rows || []).filter(r => fin(r?.ep) && fin(r?.anNet)).slice().sort((a, b) => a.ep - b.ep);
  if (x.length < EV.minRows) return [];
  const out = [];
  for (let i = 0; i < nb; i++) {
    const g = x.slice(Math.floor(i * x.length / nb), Math.floor((i + 1) * x.length / nb)); if (!g.length) continue;
    const S = stat(g.map(r => r.anNet));
    out.push({ lo: g[0].ep, hi: g.at(-1).ep, n: g.length, pred: r3(mean(g.map(r => r.ep))), real: S.m, t: S.t });
  }
  return out;
}
// 그림자 증명 진행 (📋 증명판): 지금 증명 기간 줄의 맨 위 칸
export function evTop(rows = simcal(), st = evState()) { try { return evBands(evRows(rows, +st.from || 0)).at(-1) || null; } catch { return null; } }
export const evMono = bs => bs.length >= 2 && bs.every((b, i) => !i || b.real >= bs[i - 1].real);
// 고정 칸 (실전 때 잡은 경계) 으로 나눔 → 🛡 막기 칸
export function evCutBands(rows, cuts) {
  const c = Array.isArray(cuts) ? cuts.filter(fin) : []; if (!c.length) return [];
  const x = (rows || []).filter(r => fin(r?.ep) && fin(r?.anNet));
  const edges = [-Infinity, ...c, Infinity];
  return edges.slice(0, -1).map((a, i) => { const g = x.filter(r => r.ep >= a && r.ep < edges[i + 1]), S = stat(g.map(r => r.anNet)); return { a, b: edges[i + 1], n: g.length, avg: S.m, blk: g.length >= SG.minN && S.m < 0 }; });
}
const evRows = (rows, from = 0) => (rows || []).filter(r => r && fin(r.ep) && fin(r.anNet) && (Date.parse(r.at) || 0) >= from);
let evMemo = null;
function evCtx(now) {
  if (evMemo && now - evMemo.at < EV.memoMs && evMemo.at <= now) return evMemo.v;
  let v;
  try { const rows = simcal(), st = evState(); v = { G: sgBands(), cal: anCalib(), cb: st.on && Array.isArray(st.cuts) ? evCutBands(evRows(rows).slice(-AN_CAL.last), st.cuts) : [] }; } catch { v = { G: null, cal: null, cb: [] }; }
  evMemo = { at: now, v };
  return v;
}
export const _evReset = () => { evMemo = null; evStepAt = 0; };
// 장면 예측에 ep (기록·채점) · 실전이면 eL 과 🛡 막기 칸을 이 예측으로 (승률 칸 꼬리표 대신)
export function evMark(knn, cfg, o = {}) {
  try {
    if (!knn?.n || knn.v2 || evMode(cfg) === 'off') return knn;
    const C = o.C || evCtx(o.now ?? Date.now());
    const ep = evPred(knn, C.G, C.cal); if (!fin(ep)) return knn;
    if (!(o.live ?? evLive(cfg))) return { ...knn, ep };
    const { gd, ...k } = knn;
    const b = sgMode(cfg) === 'off' ? null : (C.cb || []).find(x => ep >= x.a && ep < x.b);
    return { ...k, ep, eL: 1, ...(gd ? { gw: gd } : {}) /* 🛡 승률 칸 막기는 gw 로 남김 (예전 승률·평균을 쓰는 곳은 그대로 막힘) */, ...(b?.blk ? { gd: { b: `📈 ${sg(b.a === -Infinity ? null : b.a)}~${sg(b.b === Infinity ? null : b.b)}%`, inv: 0 } } : {}) };
  } catch { return knn; }
}
let evStepAt = 0;
// 증명 · 되돌림 (스캔마다 · 10분 기억)
export function evStep(cfg, now = Date.now(), o = {}) {
  if (evMode(cfg) === 'off') return evState();
  if (!o.force && now - evStepAt < EV.memoMs && evStepAt <= now) return evState();
  evStepAt = now;
  const st = { ...evState() };
  if (!fin(st.from)) { st.from = now; return putEv(st); }
  const rows = o.rows || simcal();
  if (!st.on) {
    if (evMode(cfg) !== 'auto') return st;
    const bs = evBands(evRows(rows, st.from)), top = bs.at(-1);
    if (!top || bs.length < EV.bands) return st;
    const mono = evMono(bs);
    const ok = mono && top.real > 0 && ((top.n >= EV.proofN && top.t > EV.proofT) || (now - st.from >= EV.fastMs && top.n >= EV.fastN));
    if (ok) { evMemo = null; return putEv({ ...st, on: true, at: now, cuts: bs.slice(1).map(b => b.lo), pf: [top.n, top.real, top.t] }); }
    return st;
  }
  const cut = Array.isArray(st.cuts) ? st.cuts.at(-1) : null;
  const S = stat(evRows(rows, st.at || 0).filter(r => fin(cut) && r.ep >= cut).slice(-EV.revN).map(r => r.anNet));
  if (S.n >= EV.revMin && S.m < 0) { evMemo = null; return putEv({ ...st, on: false, from: now, rev: now, rv: [S.n, S.m] }); }
  return st;
}

// ── 카드 · 폰 조각 ─────────────────────────────────────────────────
export const SW = Object.freeze({ slimMax: 1500, sumMs: 30e3 });
let sumMemo = null;
export function swSum(cfg = {}, now = Date.now(), o = {}) {
  if (!o.fresh && !o.rows && sumMemo && now - sumMemo.at < SW.sumMs && sumMemo.at <= now) return sumMemo.v;
  let v = null;
  try {
    const rows = o.rows || simcal(), log = o.log || shLog(), s = o.sh || shState(), st = o.st || evState();
    const c = shCal(rows), w = shWhatIf(log, rows, now), today = kd(now);
    const bs = evBands(evRows(rows).slice(-AN_CAL.last)), ph = evPhase(cfg, st);
    const P = st.on ? null : (() => { const b = evBands(evRows(rows, st.from || 0)).at(-1); return b ? [b.n, b.real, b.t] : null; })();
    v = { g: shPhase(cfg, now, s), c: [c.n, c.pred, c.real], d: log.filter(x => kd(x.t) === today).length, w: [w.n, w.m30, w.m20], ...(s.rest ? { ru: s.rest.until } : {}),
      e: ph, b: bs.map(b => [b.n, b.pred, b.real]), ...(P ? { pf: P } : {}), ...(st.rev ? { rv: 1 } : {}) };
  } catch { v = null; }
  if (!o.rows) sumMemo = { at: now, v };
  return v;
}
export const _swReset = () => { sumMemo = null; };
export function swIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || !fin(+v) ? null : +v), arr = (a, k) => (Array.isArray(a) ? a.slice(0, k).map(nn) : []);
  const v = { g: ['live', 'rest', 'off'].includes(x.g) ? x.g : 'live', c: arr(x.c, 3), d: Math.max(0, Math.round(nn(x.d) || 0)), w: arr(x.w, 3), ...(nn(x.ru) ? { ru: nn(x.ru) } : {}),
    e: ['live', 'shadow', 'off'].includes(x.e) ? x.e : 'shadow', b: (Array.isArray(x.b) ? x.b : []).slice(0, EV.bands).map(r => arr(r, 3)), ...(Array.isArray(x.pf) ? { pf: arr(x.pf, 3) } : {}), ...(x.rv ? { rv: 1 } : {}) };
  return JSON.stringify(v).length <= SW.slimMax ? v : { ...v, b: [] };
}
const PH_KO = { live: '실전', shadow: '그림자', off: '끔', rest: '쉼' };
export function swCard(v) {
  if (!v) return '';
  const [cn, cp, cr] = v.c || [], [wn, w30, w20] = v.w || [];
  const sh = v.g === 'off' ? '🚧 흔들림 거르기: ⚙ 끔'
    : `🚧 흔들림 거름 오늘 ${v.d} · 거른 후보 샀다면 평균 ${sg(w30)}% (${wn || 0})${fin(w20) ? ` · 20분 ${sg(w20)}%` : ''} · 20분 안 손절 ${SH.cut}%↑ 후보는 회의 안 올림 (💪·🪑·사요 ${SH.buyN}↑ 빼고)`
      + `<br>🚧 확인: ${SH.cut}%↑ 칸 최근 ${cn || 0}건 예측 ${cp ?? '—'}% · 실제 ${cr ?? '—'}%${v.g === 'rest' ? ` · <b>쉼</b> (실제 ${SH.floor}% 아래 → 3일${v.ru ? ` · ${new Date(v.ru + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')}까지` : ''})` : ` (${SH.minN}건↑ 실제 < ${SH.floor}% 면 3일 쉼)`}`;
  const tb = (v.b || []).length ? `<table class="sb"><tr><th>📈 장면 기대 수익 예측</th><th>건수</th><th>예측</th><th>실제</th></tr>${v.b.map((b, i) => `<tr><td>${i + 1}칸${i === v.b.length - 1 ? ' (위)' : ''}</td><td>${b[0] ?? 0}</td><td>${sg(b[1])}%</td><td>${sg(b[2])}%</td></tr>`).join('')}</table>` : '';
  const ev = v.e === 'off' ? '📈 장면 기대 수익 예측: ⚙ 끔'
    : `📈 장면 기대 수익 예측 (최근일수록 무겁게 · 칸 평균 쪽으로 당김 · 비용 뺌 60분): <b>${PH_KO[v.e]}</b>${v.e === 'live' ? ' · 장면 신호를 승률 대신 이걸로' : v.pf ? ` · 맨 위 칸 ${v.pf[0]}건 ${sg(v.pf[1])}%${v.pf[2] != null ? ` t ${v.pf[2]}` : ''} → ${EV.proofN}건↑ + · t > ${EV.proofT} · 칸 순서 맞으면 실전` : ' · 채점 쌓는 중'}${v.rv ? ' · ↩ 한 번 되돌림' : ''}`;
  return `<p class="note">${sh}<br>${ev}</p>${tb}`;
}
