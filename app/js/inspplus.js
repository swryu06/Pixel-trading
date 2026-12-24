// 🔍 v226.19 다인 강화 (코드 · AI 0원) — 증명 계산은 순수 함수 · 상태는 폰 저장 작은 객체 하나씩
//  ① 📏 임시 규칙 7개 하나씩 채점 (inspRule): 정식 규칙 전(🧮 임시 규칙) 회의 줄마다 그 규칙이 맞았는지(ip.pr · 꺼진 규칙도 셈)를 남김
//     → 규칙이 맞은 후보를 샀다면(xr · 규칙대로 팔았으면 · 비용 뺌)이 확실히 + 면 '이긴 후보를 막는 규칙' → ⚙ 자동이면 그 규칙만 끔
//     · 엄격: 묶음 20↑ · 날짜 5↑ · 날짜 평균 t ≥ 📋 묶음 기준(riskCrit · 규칙 7칸으로 나눔) · 앞뒤 절반 + · 운 거르기(가장 좋은 코인·날 빼도 +)
//     · 되돌림: 꺼진 뒤에도 '맞았나'는 계속 기록 → 다시 볼 때 평균 ≤ 0 이거나 t < 1 이면 다시 켬 · ⚙ 그림자·끔이면 늘 다 켜짐 (영구로 안 풂)
//  ② 🌫 회색 구간 ×0.5 (inspGray): 다인 차이(안 사기 − 사기)가 문턱 근처(± 0.15)인 후보 → 막지도 다 사지도 않고 ×0.5 로 샀다면
//     · 문턱 바로 아래로 통과(회의실이 삼): ×0.5 → 결과 변화 −0.5 × xr · 문턱 바로 위로 막힘(회의실이 살 후보 · 🎲 표본 감사로 앎): ×0.5 로 삼 → +0.5 × xr
//     · 같은 엄격한 증명 (묶음 30↑ · 날짜 5↑ · t ≥ 📋 기준 · 앞뒤 절반 + · 운 거르기) · 그 전엔 기록만 · ⚙ 기본 그림자
//  ydProof: 위 둘과 🎯 유진 1시간 교체가 같이 쓰는 증명 (날짜 칸 평균의 t)
import { load, save, isEvidenceTeam } from './store.js';
import { clusterRows, nbOf, REPLAY } from './numbers.js';
import { riskCrit } from './famcrit.js';

const fin = Number.isFinite;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const r3 = v => (v == null || !fin(+v) ? null : +(+v).toFixed(3)), r2 = v => (v == null || !fin(+v) ? null : +(+v).toFixed(2));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const kday = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
export const YD_MODES = ['auto', 'shadow', 'off'];
export const ydMode = (cfg, k) => (YD_MODES.includes(cfg?.[k]) ? cfg[k] : 'shadow'); // ⚙ 기본 그림자

// ── 증명 (순수): xs [{ t, v (비용 뺀 % · 바꿨을 때 − 예전), g (코인) }] → 날짜 칸 평균들의 t · 앞뒤 절반 · 운 거르기
//  운 거르기: 합이 가장 큰 코인과 날짜를 뺀 나머지 평균도 + 여야 (한 코인·하루 대박으로 켜지지 않게)
export function ydProof(xs = [], { minN = 30, minDays = 5, m = 1, base = 2 } = {}) {
  const X = (xs || []).filter(x => x && fin(x.t) && fin(x.v)), days = new Map(), gs = new Map();
  for (const x of X) { const d = kday(x.t); (days.get(d) || days.set(d, []).get(d)).push(x.v); const g = x.g ?? ''; gs.set(g, (gs.get(g) || 0) + x.v); }
  const ks = [...days.keys()].sort(), dm = ks.map(d => mean(days.get(d))), B = dm.length;
  const M = B ? mean(dm) : null, se = B >= 2 ? sd(dm) / Math.sqrt(B) : null;
  const t = M == null || B < 2 ? null : se > 0 ? clamp(M / se, -99, 99) : M > 0 ? 99 : M < 0 ? -99 : 0;
  const crit = riskCrit(B, base, m), h = Math.floor(B / 2), h1 = B >= 2 ? mean(dm.slice(0, h)) : null, h2 = B >= 2 ? mean(dm.slice(h)) : null;
  const bestD = B ? ks[dm.indexOf(Math.max(...dm))] : null, bestG = gs.size ? [...gs.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
  const rest = X.filter(x => kday(x.t) !== bestD && (x.g ?? '') !== bestG).map(x => x.v), luck = rest.length ? mean(rest) : null;
  const ok = X.length >= minN && B >= minDays && t != null && t >= crit && h1 > 0 && h2 > 0 && M > 0 && luck > 0;
  return { n: X.length, B, mean: r3(M), t: r2(t), crit: r2(crit), h1: r3(h1), h2: r3(h2), luck: r3(luck), ok, minN, minDays };
}

// 문턱 위 · 채점된 TEAM 줄 (같은 코인 60분 안 재회의는 첫 번만)
function teamRows(list = [], filt) {
  const rows = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !p.ip || p.expired || !fin(p.xr) || !fin(p.total) || nbOf(p) == null || p.total < nbOf(p)) continue;
    const t = Date.parse(p.at); if (!fin(t) || !filt(p)) continue;
    rows.push({ t, m: p.market, p });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin);
}
const cut = x => clamp(x, REPLAY.lo, REPLAY.hi);

// ── ① 📏 규칙 하나씩 채점 ─────────────────────────────────────────────────────
export const RULE = { key: 'inspRuleOff', minN: 20, minDays: 5, backT: 1 };
// ids: 미리 정한 규칙 id 들 → { id: { hit: ydProof(맞은 후보 샀다면), miss: 안 맞은 후보 평균, d: 맞음 − 안 맞음 } }
export function ruleScores(list = [], ids = []) {
  const rows = teamRows(list, p => p.ip.tmp === 1 && Array.isArray(p.ip.pr)), out = {};
  for (const id of ids) {
    const hit = rows.filter(r => r.p.ip.pr.includes(id)), miss = rows.filter(r => !r.p.ip.pr.includes(id));
    const s = ydProof(hit.map(r => ({ t: r.t, v: cut(r.p.xr), g: r.m })), { minN: RULE.minN, minDays: RULE.minDays, m: ids.length || 1 });
    const mm = miss.length ? mean(miss.map(r => cut(r.p.xr))) : null;
    out[id] = { ...s, miss: r3(mm), d: s.mean != null && mm != null ? r3(s.mean - mm) : null, ok: s.ok && (mm == null || s.mean > mm) };
  }
  return out;
}
export const ruleState = () => { try { const s = load(RULE.key, null); return s && typeof s === 'object' ? s : { off: {}, day: '' }; } catch { return { off: {}, day: '' }; } };
// 하루 한 번: 점수로 끌 규칙·다시 켤 규칙 → { st, ch: [{ id, k: 'off'|'on'|'would' }] } (⚙ 자동일 때만 실제로 끔 · 그림자는 'would')
export function ruleDaily(cfg = {}, list = [], ids = [], now = Date.now(), force = false) {
  const md = ydMode(cfg, 'inspRule'), st0 = ruleState(), today = kday(now);
  if (md === 'off') return { st: st0, ch: [], md };
  if (!force && st0.day === today) return { st: st0, ch: [], md };
  const sc = ruleScores(list, ids), off = { ...(st0.off || {}) }, ch = [];
  for (const id of ids) {
    const s = sc[id];
    if (off[id]) { if (!(s.mean > 0) || !(s.t >= RULE.backT)) { delete off[id]; ch.push({ id, k: 'on', s }); } }
    else if (s.ok) { if (md === 'auto') { off[id] = { at: now, n: s.n, mean: s.mean, t: s.t }; ch.push({ id, k: 'off', s }); } else ch.push({ id, k: 'would', s }); }
  }
  const st = { off, day: today, sc: Object.fromEntries(ids.map(id => [id, { n: sc[id].n, B: sc[id].B, mean: sc[id].mean, t: sc[id].t, crit: sc[id].crit, d: sc[id].d, ok: sc[id].ok }])) };
  try { save(RULE.key, st); } catch { /* 다음에 */ }
  return { st, ch, md };
}
// 지금 꺼진 규칙 id (⚙ 자동일 때만 · 그림자·끔이면 빈 Set = 다 켜짐)
export const ruleOffIds = cfg => (ydMode(cfg, 'inspRule') === 'auto' ? new Set(Object.keys(ruleState().off || {})) : new Set());

// ── ② 🌫 회색 구간 ×0.5 ──────────────────────────────────────────────────────
export const GRAY = { key: 'inspGray', band: 0.15, x: 0.5, minN: 30, minDays: 5 };
// 이 판정이 회색 구간인가: 'p' 문턱 바로 아래로 통과 · 'b' 문턱 바로 위로 안 사기 (🪝 대기는 아님) · null
export function grayOf(ip, gap, gapTmp) {
  if (!ip || !fin(+ip.P) || !fin(+ip.C) || !(+ip.C > 0)) return null;
  const d = (+ip.C - +ip.P) - (ip.tmp ? gapTmp : gap);
  if (ip.v === 'B' && d < 0 && d >= -GRAY.band - 1e-9) return 'p';
  if (ip.v === 'N' && d >= -1e-9 && d < GRAY.band - 1e-9) return 'b';
  return null;
}
// 회의실이 살 후보(ip.a) 중 회색 구간 줄 → 바꿨을 때 결과 변화 (통과 ×0.5: −½xr · 막힘 ×0.5: +½xr)
export function grayRows(list = [], gap = 0.25, gapTmp = 0.5) {
  return teamRows(list, p => p.ip.a === 1 && p.ip.x !== 1 && !!grayOf(p.ip, gap, gapTmp)).map(r => { const k = grayOf(r.p.ip, gap, gapTmp); return { t: r.t, g: r.m, k, v: (k === 'p' ? -1 : 1) * (1 - GRAY.x) * cut(r.p.xr) }; });
}
export const grayStats = (list, gap, gapTmp) => { const xs = grayRows(list, gap, gapTmp); return { ...ydProof(xs, { minN: GRAY.minN, minDays: GRAY.minDays }), nP: xs.filter(x => x.k === 'p').length, nB: xs.filter(x => x.k === 'b').length }; };
export const grayState = () => { try { const s = load(GRAY.key, null); return s && typeof s === 'object' ? s : { on: false, day: '' }; } catch { return { on: false, day: '' }; } };
// 하루 한 번: 증명되면 켬 (⚙ 자동일 때만 실제로 씀) · 켠 뒤 다시 봐서 평균 ≤ 0 이면 끔
export function grayDaily(cfg = {}, list = [], gap = 0.25, gapTmp = 0.5, now = Date.now(), force = false) {
  const md = ydMode(cfg, 'inspGray'), st0 = grayState(), today = kday(now);
  if (md === 'off' || (!force && st0.day === today)) return { st: st0, ch: '' };
  const g = grayStats(list, gap, gapTmp);
  let on = !!st0.on, ch = '';
  if (!on && g.ok) { on = true; ch = 'on'; } else if (on && !(g.mean > 0)) { on = false; ch = 'off'; }
  const st = { on, day: today, at: ch === 'on' ? now : st0.at ?? null, chk: { n: g.n, B: g.B, mean: g.mean, t: g.t, crit: g.crit, nP: g.nP, nB: g.nB, ok: g.ok } };
  try { save(GRAY.key, st); } catch { /* 다음에 */ }
  return { st, ch };
}
// 지금 실전으로 ×0.5 를 쓰나 (⚙ 자동 + 증명됨)
export const grayLive = cfg => ydMode(cfg, 'inspGray') === 'auto' && grayState().on === true;
