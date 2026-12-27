// 🧮 v228.92 B1 규리 · 증명 심판 (코드 · AI 0원 · 되돌리기는 절대 안 막음 · ⚙ refGate 'on' 기본 | 'off' 예전 그대로)
//  그림자 → 실전으로 자동으로 바뀌는 모든 장치가, 바뀌기 바로 전에 refOk(장치, 근거) 를 부름 → 통과해야 실전
//  근거 x: { rows: [{ m 코인, at 시각, v 값 %, k 열쇠 }] · t · df (장치 자기 단위: 날짜·묶음) · h: [앞, 뒤 절반 평균] · days · coins }
//  규칙 4개 (근거가 없는 규칙은 'n/a' 로 건너뜀 · 이유에 적음):
//   (a) 여러 장치 동시 시험: 지금 시험 중인 장치 수 K 만큼 기준을 올림 (본페로니 · 한쪽 p = RF.a ÷ K)
//       기준 t = max(RF.tMin, t(RF.a/K, 자유도)) · K = 📋 장치 현황판의 그림자·대기·꺼짐(다시 증명) 줄 수와
//       심판이 최근 3일 보류한 장치 수 중 큰 쪽 (levers.js leverSync 10분마다 setRefK) · 정하기 전엔 RF.kDef
//       예: K 10 · 자유도 29 → t ≥ 2.46 · K 25 → t ≥ 2.85 (📋 v176 전체 기준을 쓰는 장치는 그 기준과 둘 다 넘어야 함)
//   (b) 최근 운: 시각 순 앞 절반 · 뒤 절반 평균 모두 > 0 · 한국 날짜 2일↑ (하루치로만 증명 안 됨)
//   (c) 겹침: 다른 장치가 이미 통과에 쓴 같은 거래(코인·시각 열쇠)는 빼고 다시 셈 · 60% 넘게 겹치면 보류
//   (d) 코인 수: 서로 다른 코인 8개↑ · 한 코인이 절반 넘으면 보류 (코인 하나로 증명 안 됨 · 코인별 장치는 이 규칙 빼고)
//  보류 → 그 장치는 그림자 그대로 · "🧮 심판: 조금 더 지켜보기 (이유)" · 10분 뒤 다시 봄 · 통과 → 실전 허락
//  [D] 매번 다시 셈하는 장치(refLive): 통과하면 증명이 깨질 때까지 기억 (깜빡이지 않게) · 처음 켤 때(30분 안) 이미 실전이던 것은 그대로 둠
//  무장(rfArm)은 앱(main.js)이 함 · 무장 전(시험·예전 화면)·⚙ 끔 = 예전 그대로 (심판 없음)
import { load, save } from './store.js';
import { setLabStatus, labKst, labStats, LAB_OFF } from './lab.js';
// Student t 기준값 (numbers.js 와 같은 셈 · 여기서 다시 둠: numbers.js → journal.js → 장치들 → 이 파일로 도는 불러오기 고리를 피함)
function lgamma(x) {
  const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1; let a = 0.99999999999980993; const t = x + 7.5;
  for (let i = 0; i < 8; i++) a += g[i] / (x + i + 1);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function betacf(a, b, x) {
  const TINY = 1e-300; let c = 1, d = 1 - (a + b) * x / (a + 1); if (Math.abs(d) < TINY) d = TINY; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break;
  }
  return h;
}
function ibeta(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
const tTail = (t, df) => (!(t > 0) ? (t < 0 ? 1 - tTail(-t, df) : 0.5) : 0.5 * ibeta(df / 2, 0.5, df / (df + t * t)));
const tMemo = new Map();
function tCrit(p, df) {
  if (!(df >= 1) || !(p > 0 && p < 0.5)) return null;
  const k = `${p}|${df}`; if (tMemo.has(k)) return tMemo.get(k);
  let lo = 0, hi = 1000;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (tTail(mid, df) > p) lo = mid; else hi = mid; }
  const v = +((lo + hi) / 2).toFixed(3); tMemo.set(k, v); return v;
}

export const RF = Object.freeze({
  key: 'refSt', a: 0.1, tMin: 2, minCoins: 8, topMax: 0.5, ovMax: 0.6, memoMs: 10 * 60e3, keepLanes: 60, keepKeys: 300, keepLat: 300,
  kDef: 10, kMax: 40, holdDays: 3, initMs: 30 * 60e3, keepLog: 30, loopMs: 60e3, minDays: 2,
});
export const RF_SAY = '🧮 심판: 조금 더 지켜보기';
const fin = Number.isFinite, r2 = x => (fin(+x) ? +(+x).toFixed(2) : null), r3 = x => (fin(+x) ? +(+x).toFixed(3) : null);
export const rfMode = cfg => (cfg?.refGate === 'off' ? 'off' : 'on');

// ── 무장 (앱이 설정 읽는 함수를 줌) · 무장 전 = 예전 그대로
let armed = null;
export function rfArm(getCfg) { armed = typeof getCfg === 'function' ? getCfg : null; return !!armed; }
export function rfOn() { if (!armed) return false; let c = {}; try { c = armed() || {}; } catch { c = {}; } return rfMode(c) === 'on'; }

// ── K (지금 시험 중인 장치 수)
let kv = null;
export function setRefK(k) { kv = k != null && fin(+k) ? Math.max(1, Math.min(RF.kMax, Math.round(+k))) : null; return refK(); }
export function refK(v = null) {
  const held = (() => { try { const s = v || rfLoad(), now = Date.now(); return Object.values(s.v || {}).filter(x => x && !x.ok && now - (+x.at || 0) <= RF.holdDays * 864e5).length; } catch { return 0; } })();
  return Math.max(1, Math.min(RF.kMax, Math.max(kv ?? RF.kDef, held)));
}
// 📋 장치 현황판 줄 → 시험 중 장치 수 (그림자 · 대기 · 다시 증명)
export const refKOf = rows => (rows || []).filter(r => r && ['shadow', 'wait', 'closed'].includes(r.state)).length;
export function refCrit(df, K = refK()) {
  if (!(df >= 1)) return 99;
  const c = tCrit(RF.a / Math.max(1, K), Math.round(df));
  return +Math.max(RF.tMin, c ?? 99).toFixed(2);
}

// ── 저장 (작게: 장치 60개 · 열쇠 장치마다 300 · 오늘 통과·보류 이름)
export function rfLoad() {
  try { const v = load(RF.key, null); if (v && typeof v === 'object') return { v: v.v && typeof v.v === 'object' ? v.v : {}, keys: v.keys && typeof v.keys === 'object' ? v.keys : {}, lat: v.lat && typeof v.lat === 'object' ? v.lat : {}, day: String(v.day || ''), dp: Array.isArray(v.dp) ? v.dp : [], dh: Array.isArray(v.dh) ? v.dh : [], log: Array.isArray(v.log) ? v.log : [], init: +v.init || 0 }; } catch { /* 새로 */ }
  return { v: {}, keys: {}, lat: {}, day: '', dp: [], dh: [], log: [], init: 0 };
}
function rfSave(s) {
  try {
    const ids = Object.keys(s.v); if (ids.length > RF.keepLanes) for (const k of ids.sort((a, b) => (+s.v[a].at || 0) - (+s.v[b].at || 0)).slice(0, ids.length - RF.keepLanes)) delete s.v[k];
    for (const k of Object.keys(s.keys)) if (!s.v[k]?.ok) delete s.keys[k]; else if (s.keys[k].length > RF.keepKeys) s.keys[k] = s.keys[k].slice(-RF.keepKeys);
    const ls = Object.keys(s.lat); if (ls.length > RF.keepLat) for (const k of ls.slice(0, ls.length - RF.keepLat)) delete s.lat[k];
    if (s.log.length > RF.keepLog) s.log.splice(0, s.log.length - RF.keepLog);
    save(RF.key, s);
  } catch { /* 기록만 */ }
  return s;
}
export const rfReset = () => { kv = null; memo.clear(); };

// ── 근거 다듬기: rows [{ m 코인, at 시각, v 값(%), k 열쇠? }] → 쓸 수 있는 줄만
const atMs = a => (typeof a === 'number' ? a : Date.parse(a));
export const refKey = r => String(r.k ?? `${r.m || '?'}|${atMs(r.at) || 0}`);
export function refRows(rows) {
  return (Array.isArray(rows) ? rows : []).filter(r => r && fin(+r.v)).map(r => ({ m: r.m ? String(r.m) : '', at: fin(atMs(r.at)) ? atMs(r.at) : 0, v: +r.v, k: refKey(r) }));
}
// 열쇠 글자에서 코인 (beSim 'ISO시각KRW-XXX' 같은 것)
export const coinOfKey = k => (String(k).match(/KRW-[A-Z0-9]+/) || [''])[0];

// 날짜 묶음 장치(📋 v176 *Step · 하루 칸만 저장): 검사 줄(chk) → 근거 (t·날짜 수·건수 · 절반은 있으면)
export function refDay(c = {}) {
  const P = [c, c.R, c.S, c.L].find(p => p && fin(+p.t) && p.t !== null) || {};
  const B = fin(+P.B) ? +P.B : fin(+c.B) ? +c.B : fin(+c.D) ? +c.D : null;
  return { t: fin(+P.t) && P.t !== null ? +P.t : null, df: B != null ? B - 1 : null, n: fin(+P.n) ? +P.n : fin(+c.n) ? +c.n : null, days: B, ...(c.h1 != null && c.h2 != null ? { h: [c.h1, c.h2] } : {}) };
}
// ── 판정 (순수) · x: { rows?, n?, t?, df?, h?: [앞 절반, 뒤 절반], days?, coins?: 배열|수 } · o: { K, others: { 장치: 열쇠[] }, coin: false(코인별 장치), minCoins }
export function refJudge(x = {}, o = {}) {
  const K = o.K ?? refK(), why = [], na = [];
  let rows = refRows(x.rows), ov = 0;
  // (c) 겹침
  if (rows.length) {
    const other = new Set(); for (const [id, ks] of Object.entries(o.others || {})) if (id !== o.id) for (const k of ks || []) other.add(String(k));
    if (other.size) {
      const keep = rows.filter(r => !other.has(r.k));
      ov = (rows.length - keep.length) / rows.length;
      if (ov > RF.ovMax) why.push(`다른 장치 증명과 ${Math.round(ov * 100)}% 겹침`);
      rows = keep;
    }
  } else na.push('c');
  const S = rows.length ? labStats(rows.map(r => r.v)) : null;
  const n = S ? S.n : fin(+x.n) ? Math.round(+x.n) : 0;
  // 장치가 자기 t(날짜·묶음 단위)를 주면 그것을 씀 (줄 t 는 같은 날 줄끼리 묶여 부풀 수 있음) · 겹친 몫만큼 √ 로 줄임
  const own = x.t != null && fin(+x.t);
  const t = own ? +x.t * Math.sqrt(Math.max(0, 1 - ov)) : S ? S.t : null;
  const df = own && fin(+x.df) ? +x.df : S ? S.n - 1 : fin(+x.df) ? +x.df : n - 1;
  // (a) 여러 장치 동시 시험
  let crit = null;
  if (t != null && df >= 1) { crit = refCrit(df, K); if (!(t >= crit)) why.push(`장치 ${K}개 동시 시험 → t ${crit}↑ 필요 (지금 ${r2(t)})`); }
  else na.push('a');
  // (b) 최근 운
  let h = null, days = null;
  if (rows.length >= 4 && rows.some(r => r.at > 0)) {
    const a = [...rows].sort((p, q) => p.at - q.at), k = Math.floor(a.length / 2);
    h = [labStats(a.slice(0, k).map(r => r.v)).mean, labStats(a.slice(k).map(r => r.v)).mean];
    days = new Set(a.filter(r => r.at > 0).map(r => labKst(r.at).day)).size;
  } else if (Array.isArray(x.h) && x.h.length === 2 && x.h.every(v => v != null && fin(+v))) h = x.h.map(Number);
  if (days == null && fin(+x.days)) days = +x.days;
  if (h) { if (!(h[0] > 0)) why.push(`앞 절반 평균 ${r3(h[0])}% (최근 운일 수 있음)`); else if (!(h[1] > 0)) why.push(`뒤 절반 평균 ${r3(h[1])}%`); }
  else na.push('b');
  if (days != null && days < RF.minDays) why.push(`하루치 근거뿐 (${days}일)`);
  // (d) 코인 수
  let coins = null, top = null;
  if (o.coin !== false) {
    if (rows.length && rows.some(r => r.m)) {
      const c = {}; for (const r of rows) if (r.m) c[r.m] = (c[r.m] || 0) + 1;
      coins = Object.keys(c).length; top = Math.max(...Object.values(c)) / rows.length;
    } else if (Array.isArray(x.coins)) coins = new Set(x.coins.filter(Boolean)).size;
    else if (fin(+x.coins)) coins = Math.round(+x.coins);
    const need = o.minCoins ?? RF.minCoins;
    if (coins != null) { if (coins < need) why.push(`코인 ${coins}개뿐 (${need}개↑)`); else if (top != null && top > RF.topMax) why.push(`한 코인이 ${Math.round(top * 100)}%`); }
    else na.push('d');
  } else na.push('d');
  return { ok: !why.length, why, na, n, t: r2(t), crit, K, h: h ? h.map(r3) : null, days, coins, top: top == null ? null : r2(top), ov: r2(ov), keys: rows.map(r => r.k) };
}

// ── 관문 (장치가 실전으로 가기 바로 전에 부름) · 통과 true · 보류 false
//  id: 장치 이름 · x: 근거 (객체 또는 함수 · 함수면 다시 볼 때만 부름) · o: { coin: false · minCoins · now }
const memo = new Map();
export function refOk(id, x = {}, o = {}) {
  if (!rfOn()) return true;
  const now = o.now ?? Date.now(), m = memo.get(id);
  if (m && now - m.at < RF.memoMs && now >= m.at) return m.ok;
  let r;
  try {
    const s = rfLoad(), xx = typeof x === 'function' ? x() : x;
    r = refJudge(xx || {}, { ...o, id, K: refK(s), others: s.keys });
    rfNote(s, id, r, now, o.ko);
    rfSave(s);
  } catch { r = { ok: true }; } // 심판이 고장나면 예전 그대로 (매매를 멈추지 않음)
  memo.set(id, { at: now, ok: r.ok });
  if (memo.size > RF.keepLanes * 2) memo.delete(memo.keys().next().value);
  return r.ok;
}
function rfNote(s, id, r, now, ko) {
  const d = labKst(now).day;
  if (s.day !== d) { s.day = d; s.dp = []; s.dh = []; }
  if (!s.init) s.init = now;
  const prev = s.v[id];
  s.v[id] = { at: now, ok: r.ok ? 1 : 0, why: r.why.slice(0, 3).map(w => String(w).slice(0, 50)), na: r.na, n: r.n, t: r.t, crit: r.crit, K: r.K, coins: r.coins, ...(ko ? { ko: String(ko).replace(/[<>\n\r]/g, '').slice(0, 24) } : {}) };
  if (r.ok) { s.keys[id] = (r.keys || []).slice(-RF.keepKeys); if (!s.dp.includes(id)) s.dp.push(id); s.dh = s.dh.filter(x => x !== id); }
  else if (!s.dp.includes(id) && !s.dh.includes(id)) s.dh.push(id);
  if (!prev || prev.ok !== s.v[id].ok) s.log.push([now, id, r.ok ? 1 : 0, (r.why[0] || '').slice(0, 40)]);
  s.dp = s.dp.slice(-60); s.dh = s.dh.slice(-60);
}
// 한 줄 (장치 화면 문장용)
export function refWhy(id) { try { const v = rfLoad().v[id]; return v && !v.ok ? `${RF_SAY} (${(v.why || []).join(' · ') || '근거 부족'})` : ''; } catch { return ''; } }

// ── [D] 매번 다시 셈하는 장치: live = 장치 자기 증명 결과 · x 근거(함수 권장) → 실제로 실전으로 쓸지
//  live 가 false 면 기억을 지움 (되돌리기는 그대로) · 통과 기억 · 처음 켠 뒤 30분 안에 이미 실전이던 것은 그대로 (갑자기 끄지 않음)
export function refLive(id, live, x = {}, o = {}) {
  if (!rfOn()) return !!live;
  try {
    const now = o.now ?? Date.now();
    let s = null;
    const S = () => (s ||= rfLoad());
    if (!live) { if (latM.get(id) !== 0) { latM.set(id, 0); const v = S(); if (v.lat[id]) { delete v.lat[id]; rfSave(v); } } return false; }
    if (latM.get(id) === 1) return true;
    const v = S();
    if (v.lat[id]) { latM.set(id, 1); return true; }
    if (!v.init) { v.init = now; rfSave(v); }
    if (now - v.init < RF.initMs && !(id in v.v)) { v.lat[id] = 1; latM.set(id, 1); v.v[id] = { at: now, ok: 1, why: ['이미 실전이던 것 (심판 전)'], na: [], n: 0, t: null, crit: null, K: refK(v), coins: null }; rfSave(v); return true; }
    const ok = refOk(id, x, o);
    if (ok) { const w = rfLoad(); w.lat[id] = 1; rfSave(w); latM.set(id, 1); }
    return ok;
  } catch { return !!live; }
}
const latM = new Map();
export const rfLatReset = () => latM.clear();

// ── 오늘 통과·보류 · 장치별 마지막 판정 (화면 · 서버 → 폰)
export function rfDay(now = Date.now(), s = rfLoad()) { const d = labKst(now).day; return s.day === d ? { p: s.dp.length, h: s.dh.length } : { p: 0, h: 0 }; }
export function rfSum(cfg = {}, now = Date.now(), s = rfLoad()) {
  if (rfMode(cfg) === 'off') return { on: 0 };
  const D = rfDay(now, s), L = Object.entries(s.v).sort((a, b) => (+b[1].at || 0) - (+a[1].at || 0));
  return { on: 1, p: D.p, h: D.h, K: refK(s), crit: refCrit(29, refK(s)), hold: L.filter(([, v]) => !v.ok).slice(0, 3).map(([id, v]) => [String(v.ko || id).slice(0, 24), String(v.why?.[0] || '').slice(0, 40)]) };
}
export function rfIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const T = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n);
  return { on: 1, p: Math.max(0, Math.round(+x.p || 0)), h: Math.max(0, Math.round(+x.h || 0)), K: Math.max(1, Math.round(+x.K || 1)), crit: fin(+x.crit) ? +(+x.crit).toFixed(2) : null, hold: (Array.isArray(x.hold) ? x.hold : []).filter(Array.isArray).slice(0, 3).map(([a, b]) => [T(a, 24), T(b, 40)]) };
}
export function rfLines(x) {
  const v = rfIn(x); if (!v) return [];
  if (!v.on) return ['🧮 심판: 꺼짐 (예전처럼 증명만 보면 실전)'];
  return [`🧮 심판: 오늘 통과 ${v.p} · 보류 ${v.h} (시험 중 장치 ${v.K}개 → 30건이면 t ${v.crit ?? '—'}↑)${v.hold.length ? ` · ${v.hold.map(([a, b]) => `${a}: ${b}`).join(' · ')}` : ''}`];
}
export function rfHtml(x, esc = s => String(s)) { try { const L = rfLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }

// ── 자세히 묶음 (labdet)
export function rfDet(cfg = {}, now = Date.now(), s = rfLoad()) {
  if (rfMode(cfg) === 'off') return { on: 0 };
  const D = rfDay(now, s), L = Object.entries(s.v).sort((a, b) => (+b[1].at || 0) - (+a[1].at || 0)).slice(0, 12);
  return {
    on: 1, last: Math.max(0, ...Object.values(s.v).map(v => +v.at || 0)), p: D.p, h: D.h, K: refK(s), c: refCrit(29, refK(s)),
    L: L.map(([id, v]) => [String(v.ko || id).slice(0, 24), v.ok ? 1 : 0, +v.at || 0, (v.why || []).slice(0, 2).map(w => String(w).slice(0, 50)), fin(+v.n) ? +v.n : 0, fin(+v.t) ? +v.t : null, fin(+v.coins) ? +v.coins : null]),
  };
}

// ── 1분마다 상태 줄 (서버 페이지 · 서버 없는 폰)
export function rfTick(eng, { now = Date.now() } = {}) {
  const cfg = eng?.cfg || {};
  if (rfMode(cfg) === 'off') { setLabStatus('ref', 'off', LAB_OFF); return null; }
  const s = rfLoad(), D = rfDay(now, s);
  setLabStatus('ref', 'work', `🟢 근무 중 · 오늘 통과 ${D.p} · 보류 ${D.h} · 시험 ${refK(s)}개`);
  return D;
}
export function rfInstall(eng, { on = () => true, every = RF.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__rfOn) return false;
  eng.__rfOn = true;
  rfArm(() => eng.cfg || {});
  const go = () => { try { if (on()) rfTick(eng); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 15e3)?.unref?.();
  return true;
}
