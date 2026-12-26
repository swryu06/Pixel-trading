// 🧹 v228.69 오래된 그림자 정리 (코드 · AI 0원 · ⚙ prune 'on' 기본 | 'off')
//  🗂 v217 정리 목록(prune.js · 보여 주기만 · 손으로 끄기)은 그대로 두고, 그 위에 '자동으로 끄기'를 따로 얹음 (pruneReg 모양 그대로 · 끈 장치는 Holm K 에 남김)
//  명부: 📋 장치 현황판 줄(levers) + 📏 지훈 학습 목표가 + ⚙ 🧪 자동 증명 칸 중 'auto'·'shadow' (진행을 못 읽는 칸은 명부에만 · 후보 안 됨)
//   장치마다 처음 본 날(그림자·대기로 · 실전이면 지움) · 날마다 묶음 수 기록 · 증명됨? · 묶음 n/필요
//  정리 후보: 그림자(실전 아님) 30일↑ + (묶음이 필요한 수를 채웠는데 평균 ≤ 0 · 또는 14일 동안 묶음이 20% 미만으로 늚)
//   · 끄는 칸이 있는 장치만 (🗂 OFF 표 + 📏) · 안전 장치는 절대 안 끔 (NEVER · 덜 사게 하는 · 보유 감시 · 방식 · 규칙 줄)
//  후보로 3일 보인 뒤 → ⚙ 그 칸만 끔 (전 값 기억 · '되돌리기' 버튼) · 대화 한 줄 + 텔레그램 한 줄 · 대표님이 '유지' 누르면 빼 둠 (기억)
//  결정은 서버 화면(또는 혼자 도는 폰)에서만 · 서버 보기 폰은 목록만 보고 버튼은 ackAudit 터널 ('KRW-ZZSPK..' 유지 · 'KRW-ZZSPU..' 되돌리기)
import { load, save, DEFAULT_SETTINGS, settings as sGet, saveSettings as sSet, srvView, roWatch } from './store.js';
import { leverSync } from './levers.js';
import { OFF, PR, pruneMark } from './prune.js';
import { FIELDS } from './settingsui.js';
import { mtLoad, mtMode, tStat as mtStat, MT } from './mfetgt.js';
import { tgSend } from './notify.js';
import { blLoad, blProof, blStage, BL } from './btclead.js'; // 🔗 v228.69 정리 명부 한 줄

export const SP = Object.freeze({ key: 'shPrune', ageDays: 30, growDays: 14, grow: 0.2, showDays: 3, keepH: 24, everyMs: 10 * 60e3 });
export const SP_MODES = ['on', 'off'];
export const spModeOf = cfg => (cfg?.prune === 'off' ? 'off' : 'on');
const DAY = 864e5, fin = Number.isFinite;
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => (fin(ms) && ms > 0 ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/') : '—');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = x => (fin(+x) ? +(+x).toFixed(2) : null);

// 절대 안 끄는 ⚙ 칸 (안전 · 손절선 올리기 · 덜 사게 하는 · 위험 알림) + ⚙ 🛡 안전장치 묶음 전부
export const NEVER_LIST = Object.freeze([
  'riskPerTradePct', 'partialTakePct', 'timeStopMin', 'dailyLossPct', 'maxTradesPerDay', 'breakerHardStop', 'protect', 'autoBak', 'btcGuard', 'breadth', 'feeGate', 'macroOn', 'macroList', 'fakeDropStop', 'maxLossPct', 'buyStrength', 'confGate', 'depthCap', 'posLock',
  'deskLock', 'yjStop', 'jhUp', 'jhCal', 'jhFlow', 'wickConfirm', 'targetLock', 'bePlus', 'fastStop', 'holdWeak', 'limitSell', 'staleMin', 'jhTm',
  'passBrake', 'hourGate', 'feeLearn', 'kimpLever', 'consensusSplit', 'inspectPanel', 'inspTerr', 'inspTerrCap', 'dangerSize', 'sprSkip', 'chaseWait', 'driftWait', 'ghostCost', 'autopsy', 're60', 'dainPred', 'lowCut', 'aceVeto', 'flagTune', 'slipAuto', 'upbit', 'newsWatch', 'softGate', 'confirmEntry',
  'replayChk', 'prune',
  'keyChk', 'srvHealth', // 🔐🩺 v228.69 키 점검 · 서버 건강 (위험 알림 · 절대 안 끔)
]);
export const NEVER = new Set([...NEVER_LIST, ...Object.keys(FIELDS).filter(k => FIELDS[k][0] === 'safe')]);
const NEVER_KIND = new Set(['buy-less', 'exit', 'info']);
// 장치 → 끄는 칸 [설정, 끈 값] (🗂 OFF 표 + 📏)
export const SW = Object.freeze({ ...OFF, mfeTgt: ['mfeTgt', 'off'], btcLead: ['btcLead', 'off'], deskTl: ['deskTl', 'off'], brkClose: ['brkClose', 'off'], runTl: ['runTl', 'off'] }); // 📐✅📈 v228.75 추세선 묶음도 정리 명부 (터널 번호는 뒤에만) // 🔗 v228.69 비트코인 따라잡기 (그림자 오래 · 증명 쪽 아님 → 정리 후보 · 뒤에만 더함)
// 터널 번호 (서버·폰 같은 순서 · 뒤에만 더함)
export const SP_IDS = Object.freeze(Object.keys(SW));
export const spCode = (op, key) => { const i = SP_IDS.indexOf(key); return i < 0 || !['K', 'U'].includes(op) ? '' : `KRW-ZZSP${op}${String(i).padStart(2, '0')}`; };
export const isSpM = m => typeof m === 'string' && /^KRW-ZZSP[KU]\d{2}$/.test(m);
export const spDecode = m => (isSpM(m) ? { op: m[8], key: SP_IDS[+m.slice(9)] || '' } : null);
// 안전 장치인가 (줄 · 칸)
export const spNever = (r = {}, k = '') => NEVER.has(k) || NEVER.has(r.key) || NEVER_KIND.has(r.kind) || !!r.rule;

// 📏 지훈 학습 목표가 한 줄 (📋 장치 줄 모양)
export function mfeRow(cfg = {}, v = mtLoad()) {
  try {
    const m = mtMode(cfg), lns = v.st?.lns || {}, by = new Map();
    for (const r of v.sh || []) { const k = String(r.ln || '?'); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
    const live = Object.values(lns).some(s => s?.live);
    let best = { n: 0, mean: null };
    for (const xs of by.values()) { const s = mtStat(xs.filter(r => !r.act).map(r => r.dl)); if (s.n > best.n) best = s; }
    return { key: 'mfeTgt', ko: '📏 지훈 학습 목표가', kind: 'exit-tgt', mode: m === 'off' ? 'off' : m, state: m === 'off' ? 'off' : m === 'shadow' ? 'shadow' : live ? 'open' : 'wait', ev: { n: best.n, minN: MT.proofN, mean: best.mean, dir: 1 }, at: null };
  } catch { return null; }
}
// 📐✅📈 v228.73 추세선 묶음 세 줄 (저장 'tline' 만 읽음 · tline.js 를 안 불러옴 = 데스크 안 끌어옴)
const TLN = Object.freeze({ bcN: 40, rnN: 30, sigN: 30 });
const tlnSt = L => { const d = (Array.isArray(L) ? L : []).map(r => +r?.d).filter(fin); const n = d.length; return { n, mean: n ? r2(d.reduce((a, x) => a + x, 0) / n) : null }; };
export function tlnRows(cfg = {}, now = Date.now(), v = null) {
  try {
    const t = v || load('tline', null) || {}, off = t.off && typeof t.off === 'object' ? t.off : {}, out = [];
    const md = k => { const x = cfg?.[k] ?? DEFAULT_SETTINGS[k]; return x === 'off' ? 'off' : x === 'shadow' ? 'shadow' : 'on'; };
    const st = (k, o) => (md(k) === 'off' ? 'off' : md(k) === 'shadow' || +o > now ? 'shadow' : 'open');
    const dl = md('deskTl'); out.push({ key: 'deskTl', ko: '📐 유진 추세선 돌파', kind: 'buy', mode: dl, state: dl === 'off' ? 'off' : 'open', ev: { n: Math.max(0, +t.n || 0), minN: TLN.sigN, mean: null, dir: 1 }, at: null });
    const bs = tlnSt(t.br); out.push({ key: 'brkClose', ko: '✅ 돌파 마감 확인', kind: 'buy', mode: md('brkClose'), state: st('brkClose', off.bc), ev: { n: bs.n, minN: TLN.bcN, mean: bs.mean, dir: 1 }, at: null });
    const rs = tlnSt(t.rr); out.push({ key: 'runTl', ko: '📈 남은 몫 추세선 매도', kind: 'exit-tgt', mode: md('runTl'), state: st('runTl', off.rn), ev: { n: rs.n, minN: TLN.rnN, mean: rs.mean, dir: 1 }, at: null });
    return out;
  } catch { return []; }
}
// 🔗 v228.69 비트코인 따라잡기 한 줄 (📋 장치 줄 모양 · 그림자 줄 n/30 · 평균)
export function blRow(cfg = {}, g = null) {
  try {
    const v = g || blLoad(), st = blStage(cfg, v), pf = blProof(v.rows);
    return { key: 'btcLead', ko: '🔗 비트코인 따라잡기', kind: 'lane', mode: st === 'off' ? 'off' : cfg?.btcLead === 'shadow' ? 'shadow' : 'auto', state: st === 'off' ? 'off' : st === 'live' ? 'open' : 'shadow', ev: { n: pf.n, minN: BL.proofN, mean: pf.mean, dir: 1 }, at: null };
  } catch { return null; }
}
// 명부: 장치 줄 + 📏 + ⚙ 🧪 'auto'·'shadow' 칸 (진행 못 읽음 · 후보 안 됨)
export function spRegistry(cfg = {}, now = Date.now(), rows = null) {
  let rs = rows; if (!rs) { try { rs = leverSync(cfg, now).rows || []; } catch { rs = []; } }
  const out = [...rs.filter(r => r?.key)], mf = mfeRow(cfg); if (mf && !out.some(r => r.key === 'mfeTgt')) out.push(mf); const bl = blRow(cfg); if (bl && !out.some(r => r.key === 'btcLead')) out.push(bl); for (const r of tlnRows(cfg, now)) if (!out.some(x => x.key === r.key)) out.push(r); // 📐✅📈 v228.75
  const have = new Set(out.map(r => SW[r.key]?.[0]).filter(Boolean));
  for (const [k, f] of Object.entries(FIELDS)) {
    if (f[0] !== 'proof' || have.has(k) || out.some(r => r.key === k)) continue;
    const v = cfg?.[k] ?? DEFAULT_SETTINGS[k];
    if (v === 'auto' || v === 'shadow') out.push({ key: k, ko: f[1], kind: 'set', mode: v, state: v === 'shadow' ? 'shadow' : 'wait', ev: { n: 0, minN: 0 }, at: null, set: 1 });
  }
  return out;
}

// ── 판정 (순수 · v 를 고침) ─────────────────────────────────────────────
const LIVE = new Set(['open', 'blk', 'base']);
export function spEval(rows = [], cfg = {}, v = {}, now = Date.now(), reg = {}) {
  v.f ||= {}; v.keep ||= {}; v.prev ||= {};
  const d = kday(now), d14 = kday(now - SP.growDays * DAY), items = [];
  for (const r of rows || []) {
    if (!r?.key) continue;
    const sw = SW[r.key] && Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, SW[r.key][0]) ? { k: SW[r.key][0], v: SW[r.key][1] } : null;
    const k = sw?.k || (r.set ? r.key : ''), cur = k ? cfg?.[k] ?? DEFAULT_SETTINGS[k] : undefined;
    const never = spNever(r, k), e = r.ev || {}, n = +e.n || 0, need = +e.minN || 0, dir = e.dir === -1 ? -1 : 1, mean = fin(+e.mean) ? +e.mean : null;
    const acting = LIVE.has(r.state) || (sw && cur === 'on'), off = r.mode === 'off' || r.state === 'off' || (sw && cur === sw.v);
    const f = (v.f[r.key] ||= {});
    if (acting || off) { delete f.t0; delete f.since; f.s = 1; } // 실전·끔 → 다시 그림자로 오면 그날부터 셈
    else if (!fin(f.t0)) {
      const g = f.s ? null : reg?.[r.key]; // 🗂 v217 처음 본 날은 맨 처음 한 번만 이어받음 (실전·끔 뒤엔 안 받음)
      f.t0 = fin(+g?.t0) && +g.t0 < now ? +g.t0 : now; if (fin(+g?.nAt) && !f.h?.length) f.h = [[kday(+g.nAt), +g.n || 0]];
    }
    if (fin(f.t0)) f.s = 1;
    const h = (f.h || []).filter(x => Array.isArray(x) && x[0] < d); if (need > 0) h.push([d, n]); if (h.length) f.h = h.slice(-SP.keepH); else delete f.h; // 진행을 못 읽는 칸은 날짜 기록 안 함 (저장소 아낌)
    const age = fin(f.t0) ? Math.floor((now - f.t0) / DAY) : 0, old = [...h].reverse().find(x => x[0] <= d14);
    const bad = need > 0 && n >= need && (mean == null || mean * dir <= 0), slow = need > 0 && !!old && n - old[1] < SP.grow * Math.max(1, old[1]);
    const kept = !!v.keep[r.key], pruned = !!v.prev[r.key];
    const cand = !never && !!sw && !acting && !off && !kept && need > 0 && fin(f.t0) && age >= SP.ageDays && (bad || slow);
    if (cand && spModeOf(cfg) === 'on') f.since ||= now; else delete f.since; // ⚙ 끔 동안은 3일 시계 안 감 (켜면 그때부터 3일)
    const why = cand ? (bad ? `묶음 ${n}/${need} 찼는데 평균 ${mean == null ? '—' : r2(mean)} (증명 쪽 아님)` : `${SP.growDays}일 동안 묶음 ${old[1]}→${n} (20% 미만)`) : '';
    items.push({ key: r.key, ko: r.ko || r.key, k, off: sw?.v, cur, kind: r.kind, state: r.state, proven: LIVE.has(r.state), n, need, mean, t0: f.t0 ?? null, age, cand, why, since: f.since ?? null, dueAt: f.since ? f.since + SP.showDays * DAY : null, kept, pruned, never, sw: !!sw });
  }
  return items;
}
// 화면용 요약 (서버 → 폰 같은 모양)
export function spView(items = [], v = {}, now = Date.now(), cfg = {}) {
  const ko = k => items.find(x => x.key === k)?.ko || k;
  return {
    at: now, md: spModeOf(cfg), n: items.length,
    c: items.filter(x => x.cand).map(x => [x.key, x.ko, x.why, x.since, x.dueAt, x.age]),
    off: Object.entries(v.prev || {}).map(([k, p]) => [k, p.ko || ko(k), p.at, p.why || '']),
    keep: Object.keys(v.keep || {}).map(k => [k, ko(k)]),
  };
}
export const spLoad = () => { try { const v = load(SP.key, null); return v && typeof v === 'object' ? v : { v: 1, f: {}, keep: {}, prev: {} }; } catch { return { v: 1, f: {}, keep: {}, prev: {} }; } };
export const spSave = v => { try { save(SP.key, v); } catch { /* 기록만 */ } return v; };
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };

// ── 행동 (서버 · 혼자 도는 폰) ─────────────────────────────────────────
// 끄기: ⚙ 그 칸만 · 전 값 기억 · 🗂 pruneReg.off (Holm K 에 남김) · 대화 + 텔레그램 한 줄
export function spOff(eng, it, v, now = Date.now(), { settings = sGet, saveSettings = sSet, tg = tgSend } = {}) {
  if (!it?.cand || !it.sw || spNever({ key: it.key, kind: it.kind }, it.k)) return false;
  const c0 = settings() || {}, prev = c0[it.k] ?? DEFAULT_SETTINGS[it.k];
  if (prev === it.off) return false;
  saveSettings({ ...c0, [it.k]: it.off });
  if (eng?.cfg) eng.cfg[it.k] = it.off;
  v.prev[it.key] = { k: it.k, v: prev, at: now, why: it.why, ko: it.ko };
  if (v.f[it.key]) { delete v.f[it.key].since; delete v.f[it.key].t0; }
  try { pruneMark(it.key, now); } catch { /* K 는 다음 동기화 */ }
  try { leverSync(eng?.cfg || {}, now, true); } catch { /* 다음 10분 */ }
  eng?.ui?.say?.('CHIEF', `🧹 그림자 정리: ${it.ko} 를 ⚙ 에서 껐어요 (그림자 ${it.age}일 · ${it.why}) · 📋 🧹 카드에서 '되돌리기'로 원래대로`);
  try { tg(`🧹 그림자 정리: ${it.ko} 끔 · ${it.why}`, `sp:${it.key}:${kday(now)}`, eng?.cfg); } catch { /* 알림만 */ }
  return true;
}
// 유지: 정리 후보에서 빼 둠 (기억)
export function spKeep(eng, key, now = Date.now(), v = spLoad()) {
  if (!SP_IDS.includes(key) && !v.f?.[key]) return { ok: false, msg: '모르는 장치' };
  v.keep ||= {}; v.keep[key] = now; if (v.f?.[key]) delete v.f[key].since;
  spSave(v); return { ok: true, msg: '유지 (자동으로 안 끔)' };
}
// 되돌리기: 기억한 전 값으로 · 유지로 둠 (바로 다시 안 끔)
export function spUndo(eng, key, now = Date.now(), v = spLoad(), { settings = sGet, saveSettings = sSet } = {}) {
  const p = v.prev?.[key]; if (!p || !p.k) return { ok: false, msg: '되돌릴 기록이 없어요' };
  const c0 = settings() || {};
  saveSettings({ ...c0, [p.k]: p.v });
  if (eng?.cfg) eng.cfg[p.k] = p.v;
  delete v.prev[key]; v.keep ||= {}; v.keep[key] = now;
  try { const g = load(PR.key, {}) || {}; if (g[key]?.off) { delete g[key].off; save(PR.key, g); } } catch { /* 표시만 */ }
  try { leverSync(eng?.cfg || {}, now, true); } catch { /* 다음 10분 */ }
  spSave(v);
  eng?.ui?.say?.('CHIEF', `🧹 ${p.ko || key} 를 원래대로 (${p.v}) 되돌렸어요 · 유지로 둠 (자동으로 다시 안 끔)`);
  return { ok: true, msg: '되돌렸어요' };
}
// 서버 터널 (ackAudit 'KRW-ZZSP[K|U]nn') → 폰이 받는 답
export function spTunnel(eng, m, now = Date.now()) {
  const x = spDecode(m); if (!x?.key) return { ok: true, msg: '', run: { sp: 1, err: 'bad' } };
  try {
    const r = x.op === 'K' ? spKeep(eng, x.key, now) : spUndo(eng, x.key, now);
    try { spTick(eng, now, { force: true }); } catch { /* 다음 10분 */ }
    return { ok: true, msg: r.msg, run: { sp: 1, ...(r.ok ? {} : { err: r.msg }) } };
  } catch { return { ok: true, msg: '', run: { sp: 1, err: 'fail' } }; }
}
// 10분마다: 명부 · 후보 · 3일 지난 것 끄기
export function spTick(eng, now = Date.now(), { force = false, rows = null, ...io } = {}) {
  try {
    if (!eng || quiet()) return null;
    if (!force && now - (eng.__spAt || 0) < SP.everyMs) return null;
    eng.__spAt = now;
    const cfg = eng.cfg || {}, v = spLoad();
    let reg = {}; try { reg = load(PR.key, {}) || {}; } catch { reg = {}; }
    const items = spEval(spRegistry(cfg, now, rows), cfg, v, now, reg);
    if (spModeOf(cfg) === 'on') for (const it of items) if (it.cand && fin(it.dueAt) && now >= it.dueAt) { if (spOff(eng, it, v, now, io)) { it.cand = false; it.pruned = true; } }
    v.view = spView(items, v, now, cfg);
    spSave(v);
    return v.view;
  } catch { return null; }
}
export function spInstall(eng) {
  if (!eng || eng.__spOn || typeof eng.tick !== 'function') return false;
  eng.__spOn = true;
  const t0 = eng.tick;
  eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { spTick(this); } catch { /* 정리만 */ } } };
  return true;
}

// ── 보여 주기 ─────────────────────────────────────────────────────────
export const spOut = (v = spLoad()) => spIn(v.view);
export function spIn(x) {
  try {
    if (!x || typeof x !== 'object') return null;
    const s = (a, n = 60) => String(a ?? '').slice(0, n), num = a => (fin(+a) ? +a : null), ok = k => typeof k === 'string' && /^[A-Za-z0-9]{1,24}$/.test(k);
    return {
      at: num(x.at) || 0, md: x.md === 'off' ? 'off' : 'on', n: num(x.n) || 0,
      c: (Array.isArray(x.c) ? x.c : []).filter(a => Array.isArray(a) && ok(a[0])).slice(0, 20).map(a => [a[0], s(a[1], 30), s(a[2], 60), num(a[3]), num(a[4]), num(a[5])]),
      off: (Array.isArray(x.off) ? x.off : []).filter(a => Array.isArray(a) && ok(a[0])).slice(0, 20).map(a => [a[0], s(a[1], 30), num(a[2]), s(a[3], 60)]),
      keep: (Array.isArray(x.keep) ? x.keep : []).filter(a => Array.isArray(a) && ok(a[0])).slice(0, 40).map(a => [a[0], s(a[1], 30)]),
    };
  } catch { return null; }
}
export function spLine(view) {
  if (!view) return '🧹 그림자 정리: 아직 안 셈';
  if (view.md === 'off') return '🧹 그림자 정리: ⚙ 끔';
  return `🧹 그림자 정리: 명부 ${view.n}개 · 정리 후보 ${view.c.length} · 정리로 끔 ${view.off.length} · 유지 ${view.keep.length}`;
}
export function spHtml(view, now = Date.now()) {
  if (!view) return '';
  const left = due => { const d = Math.ceil((due - now) / DAY); return d > 0 ? `${d}일 뒤 자동으로 끔` : '곧 자동으로 끔'; };
  const c = view.c.map(([k, ko, why, since, due, age]) => `<div class="lv lv-wait"><div class="lvh"><b>${esc(ko)}</b><span class="lvc">정리 후보</span></div><div class="lvb">그림자 ${age ?? '—'}일 · ${esc(why)} · ${md(since)}부터 보임 · ${view.md === 'off' ? '⚙ 끔이라 자동으로 안 끔' : left(due)}</div><div class="lve"><button type="button" class="btn" data-sp-keep="${esc(k)}">유지</button></div></div>`).join('');
  const off = view.off.map(([k, ko, at, why]) => `<div class="lv lv-off"><div class="lvh"><b>${esc(ko)}</b><span class="lvc">정리로 끔</span></div><div class="lvb">${md(at)} 끔${why ? ` · ${esc(why)}` : ''}</div><div class="lve"><button type="button" class="btn" data-sp-undo="${esc(k)}">되돌리기</button></div></div>`).join('');
  const keep = view.keep.length ? `<small class="muted">유지: ${view.keep.map(a => esc(a[1])).join(' · ')}</small>` : '';
  return `<details class="pr" id="shpline"><summary><b>🧹 정리 후보 ${view.c.length}개</b> <small class="muted">${esc(spLine(view))} · 그림자 30일↑ · 묶음 다 찼는데 평균 ≤ 0 이거나 14일 동안 20% 미만으로 늚 → 3일 보인 뒤 그 ⚙ 칸만 끔 · 안전 장치는 안 끔</small></summary><div class="lvlist">${c}${off}</div>${keep}</details>`;
}
// 화면 버튼: 서버 보기면 ackAudit 터널 · 아니면 여기서
export function setupSp({ engine, viewer = () => null, rerender = () => {}, doc = globalThis.document } = {}) {
  doc?.addEventListener?.('click', e => {
    const b = e.target?.closest?.('[data-sp-keep],[data-sp-undo]'); if (!b) return;
    e.preventDefault();
    try {
      const keep = b.hasAttribute?.('data-sp-keep'), key = b.getAttribute(keep ? 'data-sp-keep' : 'data-sp-undo'), vw = viewer();
      if (vw?.on) {
        const m = spCode(keep ? 'K' : 'U', key); if (!m) return;
        Promise.resolve(vw.link.cmd('ackAudit', { m })).then(x => { if (x?.run?.sp && !x.run.err) engine.ui?.say?.('CHIEF', `🧹 서버: ${x.msg || '됐어요'}`); }).catch(() => {}).finally(() => rerender());
        return;
      }
      const r = keep ? spKeep(engine, key) : spUndo(engine, key);
      try { spTick(engine, Date.now(), { force: true }); } catch { /* 다음 10분 */ }
      if (r.ok && keep) engine.ui?.say?.('CHIEF', `🧹 ${key} 는 유지 (자동으로 안 끔)`);
      rerender();
    } catch { /* 화면 */ }
  });
}
