// 🔍 v226.19 다인 강화 (코드 · AI 0원) — 증명 계산은 순수 함수 · 상태는 폰 저장 작은 객체 하나씩
//  ① 📏 임시 규칙 7개 하나씩 채점 (inspRule): 정식 규칙 전(🧮 임시 규칙) 회의 줄마다 그 규칙이 맞았는지(ip.pr · 꺼진 규칙도 셈)를 남김
//     → 규칙이 막음을 정한 후보(ip.pd · 꺼진 뒤엔 다시 넣으면 막았을 후보 ip.po · 회의실이 살 후보만)를 샀다면(xr · 규칙대로 팔았으면 · 비용 뺌)이 확실히 + 면 '이긴 후보를 막는 규칙' → ⚙ 자동이면 그 규칙만 끔
//     · 엄격: 묶음 20↑ · 날짜 5↑ · 날짜 평균 t ≥ 📋 묶음 기준(riskCrit · 규칙 7칸으로 나눔) · 앞뒤 절반 + · 운 거르기(가장 좋은 코인·날 빼도 +)
//     · 되돌림: 끈 뒤 시험 기간(새 날짜 5~20일 평균 + 아님) · 전체 평균 ≤ 0 이거나 t < 1 이면 다시 켬 · ⚙ 그림자·끔이면 늘 다 켜짐 (영구로 안 풂)
//  ② 🌫 회색 구간 ×0.5 (inspGray): 다인 차이(안 사기 − 사기)가 문턱 근처(± 0.15)인 후보 → 막지도 다 사지도 않고 ×0.5 로 샀다면
//     · 문턱 바로 아래로 통과(회의실이 삼): ×0.5 → 결과 변화 −0.5 × xr · 문턱 바로 위로 막힘(회의실이 살 후보 · 🎲 표본 감사로 앎): ×0.5 로 삼 → +0.5 × xr
//     · 두 쪽 따로 같은 엄격한 증명 · 켠 뒤 시험 기간 (묶음 30↑ · 날짜 5↑ · t ≥ 📋 기준 · 앞뒤 절반 + · 운 거르기) · 그 전엔 기록만 · ⚙ 기본 그림자
//  ydProof: 위 둘과 🎯 유진 1시간 교체가 같이 쓰는 증명 (날짜 칸 평균의 t)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, isEvidenceTeam } from './store.js';
import { clusterRows, nbOf, REPLAY } from './numbers.js';
import { riskCrit, probWin, probFail } from './famcrit.js';

const fin = Number.isFinite;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const r3 = v => (v == null || !fin(+v) ? null : +(+v).toFixed(3)), r2 = v => (v == null || !fin(+v) ? null : +(+v).toFixed(2));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const kday = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
export const YD_MODES = ['auto', 'shadow', 'off'];
export const ydMode = (cfg, k) => (cfg?.inspectPanel === 'off' ? 'off' : YD_MODES.includes(cfg?.[k]) ? cfg[k] : 'shadow'); // ⚙ 기본 그림자 · 🔍 v228.103 다인 감사(⚙ inspectPanel)가 꺼지면 📏·🌫 도 끔 (채점·기록·실전 다 안 함)

// ── 증명 (순수): xs [{ t, v (비용 뺀 % · 바꿨을 때 − 예전), g (코인) }] → 날짜 칸 평균들의 t · 앞뒤 절반 · 운 거르기
//  운 거르기: 합이 가장 큰 코인과 날짜를 뺀 나머지 평균도 + 여야 (한 코인·하루 대박으로 켜지지 않게)
export function ydProof(xs = [], { minN = 30, minDays = 5, m = 1, base = 2, K } = {}) { // 🗜 v226.29 고침 2: K 를 주면 그 K 로 (없으면 예전처럼 📋 K)
  const X = (xs || []).filter(x => x && fin(x.t) && fin(x.v)), days = new Map(), gs = new Map();
  for (const x of X) { const d = kday(x.t); (days.get(d) || days.set(d, []).get(d)).push(x.v); const g = x.g ?? ''; gs.set(g, (gs.get(g) || 0) + x.v); }
  const ks = [...days.keys()].sort(), dm = ks.map(d => mean(days.get(d))), B = dm.length;
  const M = B ? mean(dm) : null, se = B >= 2 ? sd(dm) / Math.sqrt(B) : null;
  const t = M == null || B < 2 ? null : se > 0 ? clamp(M / se, -99, 99) : M > 0 ? 99 : M < 0 ? -99 : 0;
  const crit = riskCrit(B, base, m, K), h = Math.floor(B / 2), h1 = B >= 2 ? mean(dm.slice(0, h)) : null, h2 = B >= 2 ? mean(dm.slice(h)) : null;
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
//  🔧 v226.19 검사: 규칙이 '맞은' 후보 전부가 아니라 그 규칙이 막음을 '정한' 후보만 셈
//   · 켜진 규칙: 다인 '안 사기'(N) + 그 규칙을 빼면 통과였음(ip.pd) · 꺼진 규칙: '사기'(B) + 그 규칙이 있었으면 막았음(ip.po)
//   · 회의실이 살 후보(ip.a · 🎲 표본 au 포함)만 · 승우 판단 모름(x) 은 뺌
export const RULE = { key: 'inspRuleOff', minN: 20, minDays: 5, backT: 1 };
export const ruleHit = (ip, id) => !!ip && ip.a === 1 && ip.x !== 1 && ((ip.v === 'N' && Array.isArray(ip.pd) && ip.pd.includes(id)) || (ip.v === 'B' && Array.isArray(ip.po) && ip.po.includes(id)));
// ids: 미리 정한 규칙 id 들 · offAt { id: 끈 때 } → { id: { ...ydProof(막음을 정한 후보 샀다면), miss: 나머지 회의실 매수 후보 평균, d, pB·pM: 끈 뒤 시험 기간 날짜 수·평균 } }
export function ruleScores(list = [], ids = [], offAt = {}) {
  const rows = teamRows(list, p => p.ip.tmp === 1 && p.ip.a === 1 && p.ip.x !== 1), out = {};
  for (const id of ids) {
    const hit = rows.filter(r => ruleHit(r.p.ip, id)), miss = rows.filter(r => !ruleHit(r.p.ip, id));
    const xs = hit.map(r => ({ t: r.t, v: cut(r.p.xr), g: r.m }));
    const s = ydProof(xs, { minN: RULE.minN, minDays: RULE.minDays, m: ids.length || 1 });
    const mm = miss.length ? mean(miss.map(r => cut(r.p.xr))) : null;
    const at = offAt?.[id], post = fin(at) ? probWin(xs.filter(x => x.t >= at), x => kday(x.t)) : [];
    out[id] = { ...s, miss: r3(mm), d: s.mean != null && mm != null ? r3(s.mean - mm) : null, ok: s.ok && (mm == null || s.mean > mm), pB: new Set(post.map(x => kday(x.t))).size, pM: r3(mean(post.map(x => x.v))) };
  }
  return out;
}
export const ruleState = () => { try { const s = load(RULE.key, null); return s && typeof s === 'object' ? s : { off: {}, day: '' }; } catch { return { off: {}, day: '' }; } };
// 하루 한 번: 점수로 끌 규칙·다시 켤 규칙 → { st, ch: [{ id, k: 'off'|'on'|'would' }] } (⚙ 자동일 때만 실제로 끔 · 그림자는 'would')
//  🔧 v226.19 검사: 끈 뒤 시험 기간(새 날짜 5~20일 평균이 + 가 아니면 다시 켬 · 📋 probFail) · ⚙ 그림자·끔이면 꺼 둔 기록도 지움 (나중에 자동으로 바꾸면 새로 증명 · 새 시험 기간)
export function ruleDaily(cfg = {}, list = [], ids = [], now = Date.now(), force = false) {
  const md = ydMode(cfg, 'inspRule'), st0 = ruleState(), today = kday(now);
  if (md !== 'auto' && Object.keys(st0.off || {}).length) { st0.off = {}; try { save(RULE.key, st0); } catch { /* 다음에 */ } }
  if (md === 'off') return { st: st0, ch: [], md };
  if (!force && st0.day === today) return { st: st0, ch: [], md };
  const off = { ...(st0.off || {}) }, ch = [];
  const sc = ruleScores(list, ids, Object.fromEntries(Object.entries(off).map(([k, v]) => [k, +v?.at])));
  for (const id of ids) {
    const s = sc[id];
    if (off[id]) { if (!(s.mean > 0) || !(s.t >= RULE.backT) || probFail(s.pB, s.pM)) { delete off[id]; ch.push({ id, k: 'on', s }); } }
    else if (s.ok) { if (md === 'auto' && refOk(`inspRule:${id}`, refDay(s), { ko: `🔍 임시 규칙 ${id} 끄기`, now })) { off[id] = { at: now, n: s.n, mean: s.mean, t: s.t }; ch.push({ id, k: 'off', s }); } else ch.push({ id, k: 'would', s }); }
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
  return teamRows(list, p => p.ip.a === 1 && p.ip.x !== 1 && !!grayOf(p.ip, gap, gapTmp)).map(r => { const k = grayOf(r.p.ip, gap, gapTmp); return { t: r.t, g: r.m, k, v: (k === 'p' ? -1 : 1) * (1 - GRAY.x) * cut(r.p.xr), ...(r.p?.market ? { mk: r.p.market } : {}) }; });
}
// 🔧 v226.19 검사: 두 쪽을 따로 증명 ('p' 통과 ×0.5 = 덜 삼 · 'b' 막힘 ×0.5 = 더 삼 · 한쪽 성적으로 다른 쪽이 켜지지 않게)
//  → { ...'b' 증명 (📋 더 사게 하는 장치 · 기존 칸 이름 그대로), p: 'p' 증명, nP, nB }
export const grayStats = (list, gap, gapTmp) => {
  const xs = grayRows(list, gap, gapTmp), P = xs.filter(x => x.k === 'p'), B = xs.filter(x => x.k === 'b'), o = { minN: GRAY.minN, minDays: GRAY.minDays };
  return { ...ydProof(B, o), p: ydProof(P, o), nP: P.length, nB: B.length, xs };
};
// st: on·at ('b' 막힘 ×0.5) · onP·atP ('p' 통과 ×0.5) · chk ('b' 숫자 + nP·nB) · chkP
export const grayState = () => { try { const s = load(GRAY.key, null); return s && typeof s === 'object' ? s : { on: false, day: '' }; } catch { return { on: false, day: '' }; } };
const gChk = g => ({ n: g.n, B: g.B, mean: g.mean, t: g.t, crit: g.crit, luck: g.luck, ok: g.ok });
// 하루 한 번: ⚙ 자동일 때만 증명되면 켬 (그림자면 기록만 · 켜 둔 것도 끔 → 자동으로 바꾸면 그날 새로 켜고 새 시험 기간)
//  끄기: 켠 뒤 시험 기간(새 날짜 5~20일 평균이 + 아님 · 📋 probFail) · 전체 평균 ≤ 0 → ch [{ k: 'b'|'p', c: 'on'|'off' }]
export function grayDaily(cfg = {}, list = [], gap = 0.25, gapTmp = 0.5, now = Date.now(), force = false) {
  const md = ydMode(cfg, 'inspGray'), st0 = grayState(), today = kday(now);
  if (md === 'off' || (!force && st0.day === today)) return { st: st0, ch: [] };
  const g = grayStats(list, gap, gapTmp), ch = [];
  const one = (k, on0, at0, s) => {
    let on = md === 'auto' && !!on0, at = on ? at0 ?? null : null;
    if (!on && md === 'auto' && s.ok && (k !== 'b' || refOk(`inspGray:${k}`, { ...refDay(s), rows: g.xs.filter(x => x.k === k).map(x => ({ m: x.mk, at: x.t, v: x.v })) }, { ko: `🔍 다인 회색 ${k}`, now }))) { on = true; at = now; ch.push({ k, c: 'on', s }); }
    else if (on) {
      const post = probWin(g.xs.filter(x => x.k === k && x.t >= (at || 0)), x => kday(x.t)), B = new Set(post.map(x => kday(x.t))).size;
      if (probFail(B, mean(post.map(x => x.v))) || !(s.mean > 0)) { on = false; at = null; ch.push({ k, c: 'off', s }); }
    }
    return [on, at];
  };
  const [on, at] = one('b', st0.on, st0.at, g), [onP, atP] = one('p', st0.onP, st0.atP, g.p);
  const st = { on, at, onP, atP, day: today, chk: { ...gChk(g), nP: g.nP, nB: g.nB }, chkP: gChk(g.p) };
  try { save(GRAY.key, st); } catch { /* 다음에 */ }
  return { st, ch };
}
// 지금 실전으로 쓰는 쪽 (⚙ 자동 + 그쪽이 증명됨) → { b, p }
export const grayLiveK = cfg => { if (ydMode(cfg, 'inspGray') !== 'auto') return { b: false, p: false }; const s = grayState(); return { b: s.on === true, p: s.onP === true }; };
export const grayLive = cfg => { const k = grayLiveK(cfg); return k.b || k.p; };
// 이 판정에 실전 ×0.5 를 쓰나 → 'p' | 'b' | ''
export const grayHalf = (cfg, ip, gap, gapTmp) => { const k = grayOf(ip, gap, gapTmp); return k && grayLiveK(cfg)[k] ? k : ''; };
