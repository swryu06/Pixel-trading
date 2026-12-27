// 🗂 v228.82 B1 소율 · 살림 (코드 · AI 0원 · ⚙ 설정은 절대 안 바꿈)
//  ① 주간 설정 점검 (일요일 04:10 한국): ⚙ 설정 정의(DEFAULT_SETTINGS · FIELDS)로 알 수 있는 규칙만
//     · 서로 부딪히는 조합 (예: 한 번에 다 손절되면 하루 손실 한도를 넘음 · 텔레그램 켬인데 토큰 비어 있음 — 값은 안 적음)
//     · 값 모양이 기본과 다름 (숫자 칸에 숫자가 아님)
//     · 일 안 하는 증명 장치: 🧹 그림자 정리 명부에서 30일↑ 그림자인데 묶음이 0 · 또는 30일 동안 안 늚
//       → 🧹 정리 후보·정리로 끈 장치는 여기서 또 안 셈 (🧹 shprune 이 자동으로 끔 · 소율은 보고만)
//  ② 저장 공간 (30분마다): 폰 저장(localStorage) · 큰 저장소(IndexedDB) 중 하나라도 70% 넘으면
//     · 먼저 💾 자동 백업 사본 (못 만들면 안 줄임) → 오래된 그림자·기록 줄만 줄임 (아래 SY_LOGS · 증명 상태 LEVER_KEYS 는 절대 안 건드림)
//     · 줄 지우기 전 그 줄들을 달(한국)별 요약 { n · 합 · 제곱합 } 으로 'labSyArc' 에 남김
//     · 증명 창 안의 줄은 안 지움: 기록마다 지킬 날(30~45일) 안 + 최근 300줄은 늘 남김
//     · 🧩 themeLog 는 안 줄임 (테마 증명이 지금 판 모든 줄을 읽음 · 날짜 창 없음)
//  ③ 📋 판 한 줄 · 텔레그램은 실제로 줄였을 때만
import { load, save, DEFAULT_SETTINGS, storeUsage, spill as storeSpill, bigCopy, bigOn, SHRINK, NEWEST_FIRST } from './store.js';
import { tgSend } from './notify.js';
import { FIELDS } from './settingsui.js';
import { LEVER_KEYS } from './backup.js';
import { spRegistry, spEval, spLoad } from './shprune.js';
import { setLabStatus, labAt, labKst, LAB_OFF } from './lab.js';

export const SY = Object.freeze({
  key: 'labSySt', arc: 'labSyArc', weekHm: 4 * 60 + 10, weekDow: 0, loopMs: 60e3, storeMs: 30 * 60e3, hi: 70, deadDays: 30, minKeep: 300, keepIss: 12,
  top: 8, emerg: 90, emCut: 0.2, emKeep: 50, // 💽 v228.140 top: 카드에 큰 기록 8개 · emerg: 백업 사본을 못 만들어도 폰 저장소가 90%↑면 화면용 기록 오래된 20%만 (50줄은 남김)
});
// 줄여도 되는 기록 (그림자·화면용 · 날짜 칸 · 지킬 날) — LEVER_KEYS(증명 상태)는 아래서 한 번 더 뺌
export const SY_LOGS = Object.freeze([
  { k: 'meetings', days: 30 }, { k: 'asks', days: 30 }, { k: 'sellmeets', days: 45 }, { k: 'makerLog', days: 45 }, // 🔧 Wave 2 검사: themeLog 는 뺌 (🧩 테마 증명이 지금 판 줄을 날짜 제한 없이 읽음)
].filter(x => !LEVER_KEYS.includes(x.k)));
const fin = Number.isFinite;
export const syMode = cfg => (cfg?.labSy === 'off' ? 'off' : 'on');
export function syLoad() { try { const v = load(SY.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const sySave = v => { try { save(SY.key, v); } catch { /* 기록만 */ } return v; };
const has = k => Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, k);
const val = (c, k) => (c && c[k] !== undefined ? c[k] : DEFAULT_SETTINGS[k]);

// ── ① 부딪히는 조합 (설정 정의에 있는 칸만 · 순수)
export const SY_RULES = Object.freeze([
  { id: 'riskDay', keys: ['riskPerTradePct', 'maxOpen', 'dailyLossPct'], hit: c => +val(c, 'riskPerTradePct') * +val(c, 'maxOpen') > +val(c, 'dailyLossPct'), t: c => `한 번에 다 손절되면 (${val(c, 'riskPerTradePct')}% × ${val(c, 'maxOpen')}개) 하루 손실 한도 ${val(c, 'dailyLossPct')}% 를 넘음` },
  { id: 'posAll', keys: ['maxPositionPct', 'maxOpen'], hit: c => +val(c, 'maxPositionPct') * +val(c, 'maxOpen') > 100, t: c => `코인 한도 ${val(c, 'maxPositionPct')}% × ${val(c, 'maxOpen')}개 > 자산 100% (현금이 먼저 바닥)` },
  { id: 'liveBak', keys: ['mode', 'autoBak'], hit: c => val(c, 'mode') === 'live' && val(c, 'autoBak') === false, t: () => '실전인데 💾 자동 백업 꺼짐' },
  { id: 'tgEmpty', keys: ['tgOn', 'tgToken', 'tgChat'], hit: c => val(c, 'tgOn') !== false && (!val(c, 'tgToken') || !val(c, 'tgChat')), t: () => '텔레그램 켬인데 토큰·채팅 ID 가 비어 있음 (알림이 안 감)' },
  { id: 'hrTg', keys: ['labHr', 'tgOn'], hit: c => val(c, 'labHr') !== 'off' && val(c, 'tgOn') === false, t: () => '🧯 하람 사고 보고가 켜졌는데 텔레그램 꺼짐 (기록 탭 카드에서만 봄)' },
  { id: 'slipOff', keys: ['slipAuto', 'labIa'], hit: c => val(c, 'slipAuto') === 'off' && val(c, 'labIa') === 'off', t: () => '📏 실제 미끄러짐 보정 둘 다 끔 (비용을 가정값으로만 셈)' },
  { id: 'tradesDay', keys: ['maxTradesPerDay', 'maxOpen'], hit: c => +val(c, 'maxTradesPerDay') > 0 && +val(c, 'maxTradesPerDay') < +val(c, 'maxOpen'), t: c => `하루 매수 ${val(c, 'maxTradesPerDay')}번 < 동시 보유 ${val(c, 'maxOpen')}개 (보유 칸을 못 채움)` },
  { id: 'feeZero', keys: ['feePct'], hit: c => !(+val(c, 'feePct') > 0), t: () => '수수료 0% (비용을 너무 싸게 셈)' },
].filter(r => r.keys.every(has)));
export function syConflicts(cfg = {}) {
  const out = [];
  for (const r of SY_RULES) { try { if (r.hit(cfg)) out.push({ id: r.id, t: r.t(cfg).slice(0, 80) }); } catch { /* 다음 규칙 */ } }
  // 값 모양: 숫자 칸에 숫자 아님 · 켬/끔 칸에 글자 아님 (키 칸은 안 봄 · 값 안 적음)
  for (const k of Object.keys(FIELDS)) {
    if (!has(k) || cfg?.[k] === undefined || /key|secret|token|chat|relay/i.test(k)) continue;
    const d = DEFAULT_SETTINGS[k], c = cfg[k];
    if (typeof d === 'number' && !fin(+c)) out.push({ id: `num:${k}`, t: `${FIELDS[k][1]}: 숫자 칸인데 숫자가 아님` });
    else if (typeof d === 'string' && typeof c !== 'string' && typeof c !== 'boolean') out.push({ id: `str:${k}`, t: `${FIELDS[k][1]}: 값 모양이 이상함` });
  }
  return out;
}
// 일 안 하는 증명 장치 (🧹 명부 · 사본으로만 셈 · 🧹 후보·끈 것은 따로 셈)
export function syDead(cfg = {}, now = Date.now(), { rows = null, sp = null } = {}) {
  let items = [];
  try {
    const v = JSON.parse(JSON.stringify(sp || spLoad())), rs = rows || spRegistry(cfg, now);
    items = spEval(rs, cfg, v, now, {}).map(it => ({ ...it, h: v.f?.[it.key]?.h || [] }));
  } catch { items = []; }
  const d30 = new Date(now - SY.deadDays * 864e5 + 9 * 3600e3).toISOString().slice(0, 10);
  const dead = [], dup = [];
  for (const it of items) {
    if (it.proven || it.never || it.kept || it.age < SY.deadDays) continue;
    const old = [...(it.h || [])].reverse().find(x => x[0] <= d30), still = it.n === 0 || (old && +old[1] === it.n);
    if (!still) continue;
    if (it.cand || it.pruned) { dup.push(it.key); continue; }
    dead.push({ key: it.key, ko: String(it.ko || it.key).slice(0, 30), age: it.age, n: it.n });
  }
  return { dead, dup };
}
export function syReview(cfg = {}, now = Date.now(), opt = {}) {
  const c = syConflicts(cfg), d = syDead(cfg, now, opt);
  return { at: now, c: c.slice(0, SY.keepIss), dead: d.dead.slice(0, SY.keepIss), dup: d.dup.length };
}

// ── ② 저장 공간
export function syUse(u = null) {
  let s = u; if (!s) { try { s = storeUsage(); } catch { s = null; } }
  const ls = fin(+s?.pct) ? +s.pct : 0, e = s?.big?.est, idb = e && +e.quota > 0 ? Math.round(+e.usage / +e.quota * 100) : 0;
  // 💽 v228.140 폰 저장소에서 가장 큰 기록 8개 [이름, KB] (카드 표)
  const top = (Array.isArray(s?.keys) ? s.keys : []).filter(x => x && fin(+x.bytes)).sort((a, b) => b.bytes - a.bytes).slice(0, SY.top).map(x => [String(x.k).slice(0, 24), Math.round(+x.bytes / 1024)]);
  return { ls, idb, hi: Math.max(ls, idb), top };
}
// 💥 비상 줄이기 (순수): 백업 사본을 어디에도 못 만들었고 폰 저장소가 SY.emerg%↑ 일 때만 · 화면용 기록(대화·회의·결재·매도 회의·실장 보고 + SY_LOGS)의 가장 오래된 20%만
//  설정·보유·대기 주문·거래 일지·키·증명 상태(LEVER_KEYS)는 절대 안 건드림 → 100% 로 가서 보유 기록을 못 쓰는 일을 막음
export const SY_EMERG = Object.freeze([...new Set([...SHRINK, ...SY_LOGS.map(x => x.k)])].filter(k => !LEVER_KEYS.includes(k) && !['state', 'settings', 'journal', 'preds'].includes(k)));
export function syEmerg(rows, key) {
  const a = Array.isArray(rows) ? rows : [];
  if (a.length <= SY.emKeep) return { keep: a, cut: 0 };
  const n = Math.min(a.length - SY.emKeep, Math.max(1, Math.floor(a.length * SY.emCut)));
  return { keep: NEWEST_FIRST.has(key) ? a.slice(0, a.length - n) : a.slice(n), cut: n };
}
const atOf = x => { const a = x?.at ?? x?.t ?? x?.ts; const n = typeof a === 'number' ? a : Date.parse(a); return fin(n) ? n : NaN; };
const valOf = x => { for (const f of ['ret', 'r', 'pnl', 'pnlPct', 'ret30', 'pct', 'x']) if (x && fin(+x[f]) && x[f] !== null && x[f] !== '') return +x[f]; return null; };
// 한 기록 줄이기 (순수): 지킬 날 안 + 최근 minKeep 줄은 남김 → { keep, arc: { 'YYYY-MM': { n, s, ss, k } }, cut }
export function syCompact(rows, days, now = Date.now(), minKeep = SY.minKeep) {
  const a = Array.isArray(rows) ? rows : [], from = now - days * 864e5, keep = [], arc = {};
  let cut = 0;
  a.forEach((x, i) => {
    const t = atOf(x);
    if (i >= a.length - minKeep || !fin(t) || t >= from) { keep.push(x); return; }
    const b = new Date(t + 9 * 3600e3).toISOString().slice(0, 7), g = (arc[b] ||= { n: 0, s: 0, ss: 0, k: 0 }), v = valOf(x);
    g.n++; if (v != null) { g.k++; g.s += v; g.ss += v * v; }
    cut++;
  });
  return { keep, arc, cut };
}
export async function syStore(eng, { now = Date.now(), use = syUse, bak = async () => null, logs = SY_LOGS, spill = storeSpill, copy = bigCopy, big = bigOn } = {}) {
  let u = use();
  if (u.hi <= SY.hi) return { u, acted: 0 };
  // 💽 v228.140 ⓪ 폰 저장소가 넘었으면 먼저 남은 큰 기록을 큰 저장소로 옮김 (지우지 않음 · 다시 읽어 같을 때만 폰에서 지움) → 그래도 넘으면 아래 줄이기
  let mv = [];
  if (u.ls > SY.hi) { try { const r = await spill(); mv = Array.isArray(r?.moved) ? r.moved : []; } catch { mv = []; } if (mv.length) { const u2 = use(); if (u2.hi <= SY.hi) return { u, acted: 0, mv, after: u2 }; u = { ...u2, was: u.hi }; } }
  // ① 백업 사본: 💾 자동 백업(큰 저장소 'ptbak') → 안 되면 (주문·회의 중 · 다른 일 중) 줄일 기록만 큰 저장소 '__bak:sy' 에 (폰 저장소엔 절대 안 씀)
  let snap = null, bk = '';
  try { snap = await bak(); } catch { snap = null; }
  if (snap) bk = 'idb';
  else { try { snap = await copy([...new Set([...logs.map(x => x.k), ...SY_EMERG])], 'sy', now); } catch { snap = null; } if (snap) bk = 'idb'; }
  if (!snap) {
    // ② 큰 저장소도 못 씀 + 폰 저장소 SY.emerg%↑: 화면용 기록 오래된 줄만 조금 (100% 가 되어 보유 기록을 못 쓰는 일을 막음)
    if (u.ls < SY.emerg || big()) return { u, acted: 0, mv, why: '💾 백업 사본을 못 만들어 안 줄임' };
    let cut = 0; const by = [];
    for (const k of SY_EMERG) {
      let rows; try { rows = load(k, null); } catch { rows = null; }
      const r = syEmerg(rows, k); if (!r.cut) continue;
      try { save(k, r.keep); cut += r.cut; by.push([k, r.cut]); } catch { /* 다음 기록 */ }
    }
    return { u, acted: cut ? 1 : 0, cut, by, mv, bk: 'none', emerg: 1, after: use(), ...(cut ? {} : { why: '💾 백업 사본을 못 만들어 안 줄임' }) };
  }
  const A = (() => { try { const v = load(SY.arc, null); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
  let cut = 0; const by = [];
  for (const L of logs) {
    if (LEVER_KEYS.includes(L.k)) continue; // 증명 상태는 절대 안 건드림
    let rows; try { rows = load(L.k, null); } catch { rows = null; }
    if (!Array.isArray(rows) || rows.length <= SY.minKeep) continue;
    const r = syCompact(rows, L.days, now); if (!r.cut) continue;
    const g = (A[L.k] ||= {});
    for (const [b, x] of Object.entries(r.arc)) { const o = (g[b] ||= { n: 0, s: 0, ss: 0, k: 0 }); o.n += x.n; o.k += x.k; o.s = +(o.s + x.s).toFixed(6); o.ss = +(o.ss + x.ss).toFixed(6); }
    try { save(L.k, r.keep); cut += r.cut; by.push([L.k, r.cut]); } catch { /* 다음 기록 */ }
  }
  if (cut) { try { save(SY.arc, A); } catch { /* 요약만 */ } }
  return { u, acted: cut ? 1 : 0, cut, by, mv, bk, after: use() };
}

// ── 글
const sText = r => r.emerg ? `🗂 소율 살림: 폰 저장 ${r.u.ls}% · 백업 사본을 못 만들어 💥 비상으로 화면용 기록 오래된 ${r.cut}줄만 지움 (${r.by.map(([k, n]) => `${k} ${n}`).join(' · ')})${r.after ? ` → ${r.after.ls}%` : ''} · 설정·보유·일지·증명은 그대로` : `🗂 소율 살림: 저장 ${r.u.hi}% (폰 ${r.u.ls}% · 큰 저장소 ${r.u.idb}%) > ${SY.hi}% → 💾 백업(💽 큰 저장소) 뒤 오래된 기록 ${r.cut}줄을 달별 요약으로 줄임 (${r.by.map(([k, n]) => `${k} ${n}`).join(' · ')})${r.after ? ` → ${r.after.hi}%` : ''} · 증명 상태·증명 창 안 줄은 그대로`;

// ── 1분마다 (서버 페이지 · 서버 없는 폰)
export async function syTick(eng, { now = Date.now(), send = tgSend, use = syUse, bak = async () => null, rows = null, sp = null } = {}) {
  const cfg = eng?.cfg || {};
  if (syMode(cfg) === 'off') { setLabStatus('cfg', 'off', LAB_OFF); return null; }
  if (eng.__syBusy) return null;
  eng.__syBusy = true;
  try {
    let v = syLoad();
    const wk = labAt(now, SY.weekHm, v.wk || '', SY.weekDow);
    if (wk || !v.rev) { v.wk = wk || v.wk || ''; v.rev = syReview(cfg, now, { rows, sp }); sySave(v); }
    if (now - (+v.stAt || 0) >= SY.storeMs) {
      v.stAt = now; sySave(v);
      const r = await syStore(eng, { now, use, bak });
      v = syLoad(); v.use = { at: now, ...(r.after || r.u) };
      if (r.mv?.length) v.mv = { at: now, n: r.mv.length, ks: r.mv.slice(0, 6) }; // 🧺 큰 저장소로 옮긴 기록
      if (r.acted) { v.act = { at: now, cut: r.cut, by: r.by.slice(0, 6), hi: r.u.hi, after: r.after?.hi ?? null, bk: r.bk || '', ...(r.emerg ? { em: 1 } : {}) }; delete v.skip; try { send(sText(r), `sy:st:${labKst(now).day}:${now}`, cfg); } catch { /* 알림만 */ } }
      else if (r.why) v.skip = { at: now, why: r.why };
      else if (r.mv?.length) delete v.skip;
      sySave(v);
    }
    sySt(cfg, v);
    return v;
  } finally { eng.__syBusy = false; }
}
const sySt = (cfg, v) => setLabStatus('cfg', 'work', `🟢 근무 중 · 부딪힘 ${v.rev?.c?.length || 0} · 쉬는 장치 ${v.rev?.dead?.length || 0}${v.use ? ` · 저장 ${v.use.hi}%` : ''}`);
export function syInstall(eng, { on = () => true, bak = async () => null, every = SY.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__syOn) return false;
  eng.__syOn = true;
  const go = () => { try { if (on() && !eng.roOn) syTick(eng, { bak }).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 50e3)?.unref?.();
  return true;
}

// ── 📋 요약 (서버 → 폰)
const hhmm = t => new Date(+t + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
export function sySum(cfg = {}, v = syLoad()) {
  if (syMode(cfg) === 'off') return { on: 0 };
  return { on: 1, at: +v.rev?.at || 0, c: (v.rev?.c || []).slice(0, 6).map(x => String(x.t).slice(0, 80)), d: (v.rev?.dead || []).slice(0, 6).map(x => [String(x.ko).slice(0, 30), +x.age || 0]), dup: +v.rev?.dup || 0, u: v.use ? [+v.use.ls || 0, +v.use.idb || 0] : null, act: v.act ? [+v.act.at || 0, +v.act.cut || 0] : null };
}
export function syIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const s = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n);
  return { on: 1, at: +x.at || 0, c: (Array.isArray(x.c) ? x.c : []).slice(0, 6).map(a => s(a, 80)), d: (Array.isArray(x.d) ? x.d : []).filter(Array.isArray).slice(0, 6).map(([k, a]) => [s(k, 30), Math.round(+a || 0)]), dup: Math.round(+x.dup || 0), u: Array.isArray(x.u) ? [Math.round(+x.u[0] || 0), Math.round(+x.u[1] || 0)] : null, act: Array.isArray(x.act) ? [+x.act[0] || 0, Math.round(+x.act[1] || 0)] : null };
}
export function syLines(x) {
  const v = syIn(x); if (!v) return [];
  if (!v.on) return ['🗂 소율 살림: 꺼짐'];
  const L = [`🗂 소율 설정 점검${v.at ? ` (${hhmm(v.at)})` : ''}: 부딪히는 조합 ${v.c.length}${v.c.length ? ` · ${v.c[0]}` : ''} · 30일 쉬는 증명 장치 ${v.d.length}${v.d.length ? ` (${v.d.slice(0, 3).map(([k]) => k).join(' · ')})` : ''}${v.dup ? ` · 🧹 정리 후보에 이미 ${v.dup}` : ''} (보고만 · 설정 안 바꿈)`];
  L.push(`💽 저장 ${v.u ? `폰 ${v.u[0]}% · 큰 저장소 ${v.u[1]}%` : '아직 안 셈'} (${SY.hi}% 넘으면 백업 뒤 오래된 기록만 요약으로 줄임)${v.act ? ` · 마지막 줄임 ${hhmm(v.act[0])} ${v.act[1]}줄` : ''}`);
  return L;
}
export function syHtml(x, esc = s => String(s)) { try { const L = syLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
