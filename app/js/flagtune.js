// 🔧 v228.46 리스크팀 깃발 기준 자동 조정 (AI 0원 · 그림자 → 증명 → 적용 · 손해면 3일 기본값)
//  큰 위험 깃발(SERIOUS: 매도 쏠림·호가 얇음·꼭대기 추격·하락 추세·BTC 급락) 뒤의 숫자 기준만 봄
//  · 배우기: 채점된 회의 후보(TEAM · rk · xr = 규칙대로 팔았으면 비용 뺀 %) 중 기준 ±25% 띠 안
//     걸린 쪽(막힌 후보) 평균 > 안 걸린 쪽 평균이고 + 면 풀어 줌 · 안 걸린 쪽 평균이 − 면 조임
//     깃발마다 새 채점 10줄마다 한 칸(기본값의 5%) · 띠 안 40줄 이상 · 범위 [0.8×기본, 1.3×기본] ∩ 실제 한계 (KNOBS.RISK · 1시간 범위·RSI ≤ 99)
//     BTC 급락은 조이기만 (기본보다 안 풀림) · 멈춤·브레이커·하루 손실·유의 코인은 여기서 안 건드림
//  · 그림자: 조정한 기준은 따로 둠 (회의는 기본 기준 그대로) · 그 뒤 후보마다 '그때 조정 기준이었다면' 막음/통과를 채점
//  · 증명: 조정·기본 판정이 다른 후보 30줄 이상 · 조정 판정 합이 + · t > 1 → ⚙ 'auto' 면 실제 회의에 씀
//  · 적용 뒤: 판정이 다른 최근 20줄 합 < 0 → 기본값으로 되돌리고 3일 쉼
import { load, save, isEvidenceTeam } from './store.js';
import { riskRows, knobs, knobDefaults, setRiskLive, SERIOUS, KNOBS } from './codecrew.js';
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)

export const FT = Object.freeze({ key: 'flagTune', band: 0.25, every: 10, minN: 40, minSide: 8, step: 0.05, lo: 0.8, hi: 1.3, recent: 400, proofN: 30, proofT: 1, actN: 20, lockMs: 3 * 86400e3, keepHist: 80, keepLog: 30, runMs: 15 * 60e3 });
const fin = Number.isFinite;
// 기준마다: 깃발 · 짧은 이름 · 단위 · s(+1: 값 ≥ 기준이면 걸림 · −1: 값 ≤ 기준이면 걸림) · 이 기준이 보는 값(rk → 숫자) · tight(조이기만)
export const FT_KEYS = Object.freeze({
  chase15: { code: 'chasing_top', ko: '꼭대기 추격 15분', u: '%', s: 1, get: x => (x.sc ? x.r15 : null) },
  rsiHot: { code: 'chasing_top', ko: '꼭대기 추격 RSI', u: '', s: 1, max: 99, get: x => (x.sc ? x.rsi : null) },
  posTop: { code: 'chasing_top', ko: '꼭대기 추격 1시간 범위', u: '%', s: 1, def: 95, max: 99, get: x => (x.sc && x.r5 >= 1 ? x.pos : null) },
  r1hTop: { code: 'chasing_top', ko: '꼭대기 추격 1시간', u: '%', s: 1, def: 5, get: x => (!x.sc ? x.r1h : null) },
  sell: { code: 'sell_pressure', ko: '매도 쏠림', u: '%', s: -1, get: x => x.buy },
  spread: { code: 'thin_book', ko: '호가 얇음', u: '%', s: 1, get: x => x.spread },
  down60: { code: 'downtrend', ko: '하락 추세 1시간', u: '%', s: 1, get: x => (x.sc && x.ema === false && fin(x.r60) ? -x.r60 : null) },
  btc: { code: 'btc_drop', ko: 'BTC 급락 15분', u: '%', s: 1, tight: true, get: x => (fin(x.btc) ? -x.btc : null) },
});
export const ftDefaults = () => { const K = knobDefaults('RISK'); return Object.fromEntries(Object.entries(FT_KEYS).map(([k, c]) => [k, c.def ?? K[k]])); };
const rnd = (v, d) => +v.toFixed(Math.abs(d) < 2 ? 3 : 2);
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
export const tStat = xs => { if (xs.length < 2) return 0; const m = mean(xs), v = xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1); return v > 1e-12 ? +(m / Math.sqrt(v / xs.length)).toFixed(2) : m > 0 ? 99 : m < 0 ? -99 : 0; };

// ── 저장 ─────────────────────────────────────────────────────────────
const blank = () => ({ tuned: {}, seen: {}, seenAt: {}, hist: [], act: null, lock: 0, since: 0, log: [] });
let CACHE = null, CACHE_AT = 0;
export function ftState() { try { const s = load(FT.key, null); return s && typeof s === 'object' && s.tuned && typeof s.tuned === 'object' ? { ...blank(), ...s } : blank(); } catch { return blank(); } }
export function ftSave(s) { try { save(FT.key, s); } catch { /* 기록만 */ } CACHE = s; CACHE_AT = Date.now(); }
const cached = (now = Date.now()) => { if (!CACHE || now - CACHE_AT > 30e3) { CACHE = ftState(); CACHE_AT = now; } return CACHE; };

// ⚙ flagTune: 'auto'(그림자 → 증명되면 적용) · 'shadow'(그림자만) · 'off'(끔)
let MODE = 'auto';
export const ftMode = cfg => (cfg?.flagTune === 'off' ? 'off' : cfg?.flagTune === 'shadow' ? 'shadow' : 'auto');
export const ftSync = cfg => { MODE = ftMode(cfg); return MODE; };

// ── 채점 줄 ───────────────────────────────────────────────────────────
export const ftRows = (preds, recent = FT.recent) => (preds || []).filter(p => isEvidenceTeam(p) && p.rk && fin(p.xr) && !p.expired).slice(-recent);
const atOf = r => (typeof r.at === 'number' ? r.at : Date.parse(r.at) || 0);
// 큰 위험 깃발이 하나라도 걸리면 '막힘' (민호 보수형 반대와 같음)
export const blockedBy = (x, K) => riskRows(x, K).some(c => c.on && SERIOUS.includes(c.code));
// 기본·조정 기준 (조정은 기본 위에 덮음 · BTC 급락은 기본보다 안 풀림)
export function ftK(base, tuned = {}) {
  const K = { ...base }, D = ftDefaults();
  for (const [k, v] of Object.entries(tuned || {})) if (FT_KEYS[k] && fin(v)) K[k] = fin(D[k]) ? ftClamp(k, v, D[k]) : v; // 🐞 v228.46 검사: 저장된 값도 범위 안
  if (fin(tuned?.btc) && fin(base.btc)) K.btc = Math.min(base.btc, tuned.btc);
  return K;
}

// 기준 하나: 띠(기준 ±25%) 안 후보를 걸린 쪽 · 안 걸린 쪽으로 → 방향 (+1 풀기 · −1 조이기 · 0 그대로)
export function ftBand(rows, key, T) {
  const c = FT_KEYS[key], w = Math.abs(T) * FT.band, on = [], off = [];
  for (const r of rows) {
    const v = c.get(r.rk || {});
    if (!fin(v) || Math.abs(v - T) > w) continue;
    ((c.s > 0 ? v >= T : v <= T) ? on : off).push(r.xr);
  }
  const B = on.length ? +mean(on).toFixed(3) : null, P = off.length ? +mean(off).toFixed(3) : null;
  const loosen = on.length >= FT.minSide && off.length >= FT.minSide && B > P && B > 0;
  const tighten = !loosen && off.length >= FT.minSide && P < 0;
  return { n: on.length + off.length, nB: on.length, nP: off.length, B, P, dir: on.length + off.length < FT.minN ? 0 : loosen ? 1 : tighten ? -1 : 0 };
}
// 🐞 v228.46 검사: 범위 = [0.8×, 1.3×] 와 실제 한계(KNOBS.RISK min·max · 1시간 범위·RSI ≤ 99) 중 좁은 쪽
//  (안 그러면 1시간 범위 123.5% · RSI 97.5 처럼 깃발이 사실상 꺼짐)
export function ftRange(key, def = ftDefaults()[key]) {
  const c = FT_KEYS[key], R = KNOBS.RISK[key];
  let lo = def * FT.lo, hi = c?.tight ? def : def * FT.hi;
  if (fin(R?.min)) lo = Math.max(lo, R.min);
  if (fin(R?.max)) hi = Math.min(hi, R.max);
  if (fin(c?.max)) hi = Math.min(hi, c.max);
  return [lo, Math.max(lo, hi)];
}
export const ftClamp = (key, v, def = ftDefaults()[key]) => { const [lo, hi] = ftRange(key, def); return rnd(Math.max(lo, Math.min(hi, v)), def); };
// 한 칸 움직인 새 기준 (범위 안 · 조이기만인 기준은 풀지 않음)
export function ftStep(key, T, dir, def = ftDefaults()[key]) {
  const c = FT_KEYS[key]; if (!dir || !c || !fin(def)) return T;
  if (c.tight && dir > 0) return T;
  return ftClamp(key, T + dir * c.s * def * FT.step, def);
}

// 증명: since 뒤 채점 줄마다 '그때 조정 기준'(hist) vs 기본 → 판정이 다른 줄만 (조정이 통과시킨 줄 = +xr · 조정이 막은 줄 = −xr)
const histAt = (hist, at) => { let h = null; for (const x of hist || []) if (x.at <= at) h = x; else break; return h; };
export function ftDiff(rows, base, tunedAt) {
  const g = [];
  for (const r of rows) {
    const t = tunedAt(atOf(r)); if (!t || !Object.keys(t).length) continue;
    const b0 = blockedBy(r.rk, base), b1 = blockedBy(r.rk, ftK(base, t));
    if (b0 !== b1) g.push(b1 ? -r.xr : r.xr);
  }
  const sum = g.length ? +g.reduce((a, b) => a + b, 0).toFixed(3) : 0;
  return { n: g.length, sum, t: tStat(g), g };
}
export const ftProof = (preds, st = ftState(), base = knobs('RISK')) => (st.since ? ftDiff(ftRows(preds, 1e9).filter(r => atOf(r) >= st.since), base, at => histAt(st.hist, at)?.t) : { n: 0, sum: 0, t: 0, g: [] });

// 실제 회의가 쓰는 기준 (⚙ auto + 증명됨 + 쉼 아님일 때만 조정값)
export function ftLive(base, st = cached(), mode = MODE, now = Date.now()) {
  if (mode !== 'auto' || !st?.act || (st.lock && now < st.lock)) return null;
  const K = ftK(base, st.act.t), o = {};
  for (const k of Object.keys(FT_KEYS)) if (fin(st.act.t?.[k])) o[k] = K[k];
  return Object.keys(o).length ? o : null;
}
setRiskLive(K => ftLive(K)); // 이 모듈을 읽으면 riskChecks 가 증명된 기준을 씀 (안 읽으면 예전 그대로)

// ── 한 번 돌기 (엔진이 15분에 한 번 · 매도 뒤) ─────────────────────────────
//  돌려줌: 바뀐 것 [{ kind: 'step'|'act'|'revert', why }]
export function ftRun(preds, mode = MODE, now = Date.now(), base = knobs('RISK')) {
  mode = mode === 'off' || mode === 'shadow' ? mode : 'auto';
  if (mode === 'off') return [];
  const st = ftState(), out = [], at = new Date(now).toISOString(), D = ftDefaults();
  st.seenAt = st.seenAt && typeof st.seenAt === 'object' ? st.seenAt : {};
  const logIt = (kind, why) => { st.log.unshift({ at, kind, why }); out.push({ kind, why }); };
  if (st.lock && now < st.lock) return [];
  if (st.lock && now >= st.lock) st.lock = 0;
  const all = ftRows(preds, 1e9), rows = all.slice(-FT.recent);
  // 적용 중: 판정이 다른 최근 20줄 합 < 0 → 기본값 · 3일 쉼
  if (st.act) {
    const d = ftDiff(all.filter(r => atOf(r) >= st.act.at), base, () => st.act.t);
    st.act.n = d.n; st.act.sum = d.sum;
    if (d.n >= FT.actN) {
      const last = d.g.slice(-FT.actN), s = +last.reduce((a, b) => a + b, 0).toFixed(3);
      if (s < 0) {
        logIt('revert', `적용 뒤 판정이 다른 최근 ${FT.actN}줄 합 ${s}% < 0 → 기본 기준으로 되돌리고 3일 쉼`);
        Object.assign(st, { tuned: {}, hist: [], act: null, since: 0, lock: now + FT.lockMs });
      }
    }
  } else {
    // 그림자: 깃발마다 새 채점 10줄마다 한 칸
    let moved = false;
    for (const [k, c] of Object.entries(FT_KEYS)) {
      // 🐞 v228.46 검사: 줄 수가 아니라 시간으로 셈 (채점 줄 저장소가 꽉 차거나 줄면 줄 수가 안 늘어 멈췄음)
      const fresh = all.filter(r => fin(c.get(r.rk || {})) && atOf(r) > (st.seenAt[k] || 0));
      if (fresh.length < FT.every) continue;
      st.seenAt[k] = Math.max(...fresh.map(atOf));
      const T = fin(st.tuned[k]) ? st.tuned[k] : fin(base[k]) ? base[k] : D[k];
      const b = ftBand(rows, k, T); if (!b.dir) continue;
      const v = ftStep(k, T, b.dir, D[k]); if (v === T) continue;
      if (v === (fin(base[k]) ? base[k] : D[k])) delete st.tuned[k]; else st.tuned[k] = v;
      moved = true;
      logIt('step', `${c.ko} ${T}${c.u} → ${v}${c.u} (${b.dir > 0 ? '풀기' : '조이기'}: 띠 안 ${b.n}줄 · 걸린 ${b.nB}줄 평균 ${b.B ?? '—'}% · 안 걸린 ${b.nP}줄 ${b.P ?? '—'}%)`);
    }
    if (moved) { if (!st.since && Object.keys(st.tuned).length) st.since = now; st.hist.push({ at: now, t: { ...st.tuned } }); st.hist = st.hist.slice(-FT.keepHist); }
    if (!Object.keys(st.tuned).length && moved) { st.since = 0; st.hist = []; }
    // 증명 → 적용 (⚙ auto 만)
    const p = ftProof(preds, st, base);
    st.proof = { n: p.n, sum: p.sum, t: p.t };
    if (mode === 'auto' && Object.keys(st.tuned).length && p.n >= FT.proofN && p.sum > 0 && p.t > FT.proofT && refOk('flagTune', { t: p.t, df: p.n - 1, n: p.n }, { ko: '🚩 깃발 기준', now })) { // 🧮 v228.92 심판 보류 → 그림자 그대로
      st.act = { at: now, t: { ...st.tuned }, n: 0, sum: 0 };
      logIt('act', `조정 기준 증명: 판정이 다른 ${p.n}줄 합 +${p.sum}% (t ${p.t}) → 실제 회의에 씀`);
    }
  }
  st.lastAt = now; st.log = st.log.slice(0, FT.keepLog);
  ftSave(st);
  return out;
}

// ── 📋 장치 현황판 한 줄 ─────────────────────────────────────────────────
const md = ms => { const d = new Date(ms + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${d.getUTCHours()}시`; };
export function ftLine(cfg, preds = [], now = Date.now(), st = ftState()) {
  const m = ftMode(cfg), D = ftDefaults();
  if (m === 'off') return '🔧 깃발 기준: 끔 (기본 기준 그대로)';
  if (st.lock && now < st.lock) return `🔧 깃발 기준: 기본값 (적용 뒤 손해라 되돌림 · ${md(st.lock)}까지 쉼)`;
  const t = st.act ? st.act.t : st.tuned, ks = Object.keys(t || {}).filter(k => FT_KEYS[k] && fin(t[k]));
  if (!ks.length) return `🔧 깃발 기준: 기본값 그대로 (그림자 · 채점 후보 ${ftRows(preds, 1e9).length}줄로 배우는 중)`;
  const body = ks.map(k => `${FT_KEYS[k].ko} ${D[k]}${FT_KEYS[k].u}→${t[k]}${FT_KEYS[k].u}`).join(' · ');
  if (st.act) return `🔧 깃발 기준: ${body} (${m === 'auto' ? '적용 중' : '증명됨 · ⚙ 그림자만이라 안 씀'}${st.act.n ? ` · 적용 뒤 다른 판정 ${st.act.n}줄 ${st.act.sum > 0 ? '+' : ''}${st.act.sum}%` : ''})`;
  const p = st.proof || { n: 0, sum: 0, t: 0 };
  return `🔧 깃발 기준: ${body} (그림자 · 증명 ${Math.min(p.n, FT.proofN)}/${FT.proofN}줄 · 합 ${p.sum > 0 ? '+' : ''}${p.sum}% · t ${p.t})`;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const ftHtml = (cfg, preds, now = Date.now()) => { try { return `<p class="note flagtune">${esc(ftLine(cfg, preds, now))}</p>`; } catch { return ''; } };
