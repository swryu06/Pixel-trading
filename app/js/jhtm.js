// ⏳ v228.48 지훈 팔기 전 타임머신 (코드 · AI 0원 · AI 를 오히려 줄임) — 엔진에 고리만 닮 (engine.js · broker.js · exitx.js 는 그대로)
//  · 매도 회의를 열기 직전 (+ 보유 감시 중 코인마다 60초에 한 번): 지금 가격에서 15분 뒤를 1,000번 굴림 (timemachine.js 그대로)
//    목표 = 지금 목표가까지 (닿았거나 더 들고 가는 중이면 처음 목표 폭) · 손절 = 지금 손절선까지 · 봉은 tmgate 와 같은 곳 (80ms 안 · 없으면 건너뜀)
//  · 결과 { pt, ps, ev } 는 보유에 적고 (pos.jhTm) 지훈 회의 자료 · 말풍선 상세에 한 줄 ("⏳ 15분: 목표 먼저 x% · 손절 먼저 y%")
//  · 그림자 제안: 기대 ≥ +0.1% → 'hold' (회의 안 열고 들고 감) · 기대 ≤ −0.15% → 'sell' (손절선을 지금가 −0.3% 까지 올림 · 시장가 매도는 절대 안 함)
//    뒤에 실제 1분봉 15분으로 채점 (그랬다면 − 실제 · 손절로 나가면 미끄럼 뺌)
//  · 실전 (⚙ jhTm 'auto' · 지금 모드에서 채점 40개↑ 평균 > 0 · t > 1): hold → 이번 회의 안 엶 (60초 뒤 다시 봄 · 센 신호는 3번까지) · sell → 손절선 올림
//    손절·하루 손실·킬·정리·유의·브레이커 같은 센 매도는 회의를 안 거치므로 손대지 않음 · 손절선은 올리기만
//    되돌림: 실전 동안 한 일 최근 20개 합계 < 0 → 그림자 · 3일 동안 다시 증명 안 함
//  · 저장: pt.jhTmLog (제안 줄) · pt.jhTmSt (모드마다 증명 상태) · 💾 백업 LEVER_KEYS
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음에 다시)
import { load, save } from './store.js';
import * as J from './journal.js';
import { tmRun, seedOf } from './timemachine.js';
import { tmPrep, tmWarm } from './tmgate.js';
import { statOf } from './randbase.js';
import { colsOf } from './setups.js';
import { normCandles } from './ta.js';
import { isDeskPos } from './risk.js';
import { kindOf, suCoded, SU_HARD } from './sellmeet.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
const r4 = x => Math.round(x * 1e4) / 1e4;
export const JH = Object.freeze({ key: 'jhTmLog', stKey: 'jhTmSt', keep: 400, hMin: 15, paths: 1000, everyMs: 60e3, freshMs: 10e3, noteMs: 5 * 60e3, holdEv: 0.1, sellEv: -0.15, raisePct: 0.3, tpMin: 0.3, minN: 40, tMin: 1, revN: 20, revMs: 3 * 86400e3, maxSkip: 3, lagMs: 60e3, maxAgeMs: 190 * 60e3, gradePerMin: 2, watchPerTick: 4, proofMs: 10 * 60e3, pMinN: 5 });
export const JH_MODES = ['auto', 'shadow', 'off'];
export const jhModeOf = cfg => (JH_MODES.includes(cfg?.jhTm) ? cfg.jhTm : 'auto');
const mdOf = m => (m === 'live' ? 'live' : 'dry');
const slotOk = x => x && typeof x === 'object' && !Array.isArray(x);
// 증명 상태는 모드마다 따로 (모의 증명이 실전을 켜지 않게)
export const jhSt = () => { try { const s = load(JH.stKey, null); return slotOk(s) ? { dry: slotOk(s.dry) ? s.dry : {}, live: slotOk(s.live) ? s.live : {} } : { dry: {}, live: {} }; } catch { return { dry: {}, live: {} }; } };
export const jhSlot = (cfg, st = jhSt()) => (slotOk(st?.[mdOf(cfg?.mode)]) ? st[mdOf(cfg?.mode)] : {});
export const jhRows = () => { try { const l = load(JH.key, []); return Array.isArray(l) ? l : []; } catch { return []; } };
export const jhActOn = (cfg, st = jhSt()) => jhModeOf(cfg) === 'auto' && jhSlot(cfg, st).on === true;
function jhAdd(row) { try { const l = jhRows(); l.push(row); if (l.length > JH.keep) l.splice(0, l.length - JH.keep); save(JH.key, l); } catch { /* 기록만 */ } }
// 같은 보유·같은 신호 종류 15분 안 줄이 이미 있나 (겹치는 15분 창을 여러 번 세지 않게)
export const jhRecent = (rows, pid, kind, now) => (rows || []).some(r => r?.pid === pid && r.k === kind && now - r.at >= 0 && now - r.at < JH.hMin * 60e3);
// 보유·종류마다 15분에 첫 줄만 (pid 없으면 그대로) · 증명·되돌림이 한 판에 휘둘리지 않게
export function jhDedup(rows) {
  const last = new Map(), out = [];
  for (const r of rows || []) {
    if (r?.pid == null) { out.push(r); continue; }
    const key = `${r.pid}|${r.k}`, t = last.get(key);
    if (t != null && r.at - t < JH.hMin * 60e3) continue;
    last.set(key, r.at); out.push(r);
  }
  return out;
}
function jhPatch(id, f) { try { const l = jhRows(), r = l.findLast(x => x.id === id); if (r) { f(r); save(JH.key, l); } } catch { /* 기록만 */ } }

// 목표·손절 거리 (%) · 손절선이 지금가 위·바로 밑이면 null
export function jhDist(pos, px) {
  if (!(px > 0) || !(pos?.stop > 0) || !(pos.target > 0)) return null;
  const sp = (1 - pos.stop / px) * 100; if (!(sp > 0.02)) return null;
  let tp = (pos.target / px - 1) * 100;
  if (!(tp >= 0.05) || pos.ran) tp = Math.max(JH.tpMin, pos.entry > 0 ? (pos.target / pos.entry - 1) * 100 : 0); // 목표에 닿음 · 더 들고 감 → 처음 목표 폭
  return { tp: r4(tp), sp: r4(sp) };
}
export const jhSug = ev => (!fin(ev) ? '' : ev >= JH.holdEv ? 'hold' : ev <= JH.sellEv ? 'sell' : '');
export const jhLine = t => (t && fin(t.pt) && fin(t.ps) ? `⏳ 15분: 목표 먼저 ${Math.round(t.pt)}% · 손절 먼저 ${Math.round(t.ps)}%` : '');
const SUG_KO = { hold: '들고 감 (회의 안 엶)', sell: '손절선 올림 (−0.3%)' };
const halfRt = (cfg, m) => { try { return J.roundTrip(cfg || {}, m) / 2; } catch { return 0.09; } }; // 들고 가면 나중에 파는 미끄럼 몫 (보수적)

// 굴리기 → pos.jhTm (봉이 없으면 null · 뒤에서 데움)
export async function jhCalc(eng, pos, px, now = Date.now()) {
  const d = jhDist(pos, px); if (!d) return null;
  const t0 = globalThis.performance?.now?.() ?? Date.now();
  const P = await tmPrep(eng, pos.market, now);
  if (!P) { try { tmWarm(eng, pos.market, now); } catch { /* 다음에 */ } return null; }
  const tm = tmRun(P, { tp: d.tp, sp: d.sp, hMin: JH.hMin, seed: seedOf(`${pos.id}|${Math.floor(now / 60e3)}`), rt: halfRt(eng.cfg, pos.market), nowMin: Math.floor(now / 60e3), paths: JH.paths });
  if (!tm) return null;
  const x = { at: now, px, tp: d.tp, sp: d.sp, pt: tm.pt, ps: tm.ps, pn: tm.pn, ev: tm.ev, sug: jhSug(tm.ev), ms: r3((globalThis.performance?.now?.() ?? Date.now()) - t0) };
  x.line = jhLine(x);
  pos.jhTm = x;
  return x;
}

// 회의가 정말 열리나 (sellMeeting 앞부분과 같은 조건 · 코드 규칙 매도·데스크·자리·더 들고 가기는 손대지 않음)
export function jhWillMeet(eng, pos, sig, px, pre = {}) {
  if (!pos?.id || !(px > 0) || eng?.sellBusy?.has(pos.id) || eng?.closing?.has(pos.id) || isDeskPos(pos)) return false;
  const cfg = eng.cfg || {}, kind = kindOf(sig), hard = kind !== 'soft';
  if (sig === 'target' && !pos.ran && pos.cs && eng.csAtTarget) return false;
  if (sig === 'target' && !pos.ran && !suCoded(pos, cfg) && eng.rideOn?.(pos)) return false;
  if (suCoded(pos, cfg) && (hard || !SU_HARD.includes(pre?.type))) return false;
  if (!eng.sellMeetOn?.() || (hard && pos.met?.[sig])) return false;
  if (!hard && eng.lossLock?.(pos, eng.prices?.[pos.market] || px)) return false; // 손실 부검 규칙이 코드로 그대로 둠
  return true;
}
// 실전으로 손대도 되나 (직접 주문 · 킬 · 브레이커면 기록만 · 유의 종목·손절은 회의 없이 바로 팔림)
const actOk = (eng, pos) => { const b = (() => { try { return eng.brakeLevel; } catch { return ''; } })(); return eng.cfg?.mode !== 'hand' && pos.mode !== 'hand' && !eng.st?.kill && b !== 'constrained' && b !== 'stopped'; };

// 회의 직전 → { skip? (돌려줄 값), row? }
export async function jhPre(eng, pos, sig, px, pre = {}, now = Date.now()) {
  const cfg = eng?.cfg || {}; if (jhModeOf(cfg) === 'off' || cfg.mode === 'hand' || pos?.mode === 'hand' || !jhWillMeet(eng, pos, sig, px, pre)) return null; // 직접 주문: 'sell' 은 묻기만 → 채점 안 맞음 · 기록 안 함
  const kind = kindOf(sig), hard = kind !== 'soft', act = jhActOn(cfg) && actOk(eng, pos);
  const sk = pos.jhSkip?.[kind];
  if (act && sk && now - sk.at < JH.everyMs) return { skip: { act: 'hold', code: true, jh: 1 } }; // 60초 안 같은 신호 → 다시 안 굴리고 그대로
  let x = pos.jhTm;
  if (!(x && now - x.at < JH.freshMs && Math.abs(x.px / px - 1) < 0.001)) x = await jhCalc(eng, pos, px, now);
  if (!x) return null;
  const sug = x.sug;
  if (!sug) { if (pos.jhSkip) delete pos.jhSkip[kind]; return null; }
  const row = { id: `${pos.id}|${now}`, pid: pos.id, m: pos.market, at: now, md: mdOf(cfg.mode), k: kind, px, tp: x.tp, sp: x.sp, pt: x.pt, ps: x.ps, ev: x.ev, sug };
  const log = !jhRecent(jhRows(), pos.id, kind, now); // 15분 안 같은 보유·종류 줄 있으면 안 적음
  const name = pos.name || String(pos.market).slice(4), sg = v => (v > 0 ? '+' : '') + v;
  if (sug === 'hold' && act && (!hard || (sk?.n || 0) < JH.maxSkip)) {
    if (sig === 'target' && cfg.targetLock !== false && pos.target > 0) { const lk = r4(Math.min(px, pos.target) * (1 - JH.raisePct / 100)); if (lk > (pos.stop || 0) && lk < px) { pos.stop = lk; pos.locked = true; } } // 회의처럼 잠금 표시 (꼬리 기다림·더 들고 가기 안 탐) // 🔒 목표가: 번 돈 잠금 (올리기만 · 회의 때와 같게)
    (pos.jhSkip ||= {})[kind] = { at: now, n: (sk?.n || 0) + 1 };
    row.act = 1; row.a = 'skip'; row.sp2 = r4((1 - pos.stop / px) * 100);
    if (log) jhAdd(row);
    if ((sk?.n || 0) === 0) eng.ui?.say?.('WATCH', `⏳ ${name}: 15분 뒤를 1,000번 굴려 보니 목표 먼저 ${Math.round(x.pt)}% · 손절 먼저 ${Math.round(x.ps)}% (기대 ${sg(x.ev)}%) → 매도 회의 안 열고 들고 가요 (1분 뒤 다시 봄 · AI 아낌).`);
    try { eng.watchNote?.(pos, px, '⏳ 들고 감 (회의 안 엶)', [`신호: ${typeof sig === 'string' && sig.length > 12 ? sig : sig === 'target' ? '목표가 도달' : sig === 'scalptime' ? '20분 점검' : sig}`, `${x.line} · 기대 ${sg(x.ev)}% → 증명된 타임머신이 들고 가자고 함`, '손절선·센 매도(손절·하루 손실·유의·브레이커)는 그대로 · 1분 뒤 다시 봄']); pos.noteDone = now; } catch { /* 말풍선만 */ }
    try { eng.save?.(); } catch { /* 다음 저장 */ }
    return log ? { skip: { act: 'hold', code: true, jh: 1 }, row } : { skip: { act: 'hold', code: true, jh: 1 } };
  }
  if (pos.jhSkip) delete pos.jhSkip[kind];
  if (sug === 'sell' && act) {
    const s = r4(Math.max(pos.stop || 0, px * (1 - JH.raisePct / 100)));
    if (s > (pos.stop || 0) && s < px * 0.999) { pos.stop = s; row.act = 1; eng.ui?.say?.('WATCH', `⏳ ${name}: 15분 굴림 기대 ${sg(x.ev)}% (손절 먼저 ${Math.round(x.ps)}%) → 손절선을 ${Math.round(s).toLocaleString()}원(지금가 −${JH.raisePct}%)으로 올려요 (파는 건 회의가 정함).`); try { eng.save?.(); } catch { /* 다음 저장 */ } }
  }
  if (!log) return null;
  jhAdd(row);
  return { row };
}
// 회의 뒤: 실제로 한 일 · 손절 거리 기록
export function jhPost(eng, row, a) {
  const cur = (eng?.st?.positions || []).find(p => p.id === row.pid);
  const act = a?.act || (a == null ? 'none' : 'hold');
  jhPatch(row.id, r => { r.a = cur ? act : act === 'none' ? 'gone' : act; r.sp2 = cur?.stop > 0 ? r4((1 - cur.stop / row.px) * 100) : r.sp; });
  if (cur?.jhSkip) delete cur.jhSkip[row.k];
}

// sellMeeting · watchNote 에 한 겹 (엔진 인스턴스 · 이미 씌웠으면 그대로)
export function jhWrap(eng) {
  if (!eng) return false; let did = false;
  const f = eng.sellMeeting;
  if (typeof f === 'function' && !f.__jh) {
    const w = async function (pos, sig, px, pre = {}) {
      const B = (this.__jhBusy ||= new Set());
      if (pos?.id && B.has(pos.id)) return null; // 같은 보유를 굴리는 중 → 그 쪽이 회의를 엶
      let g = null;
      if (pos?.id) B.add(pos.id);
      try { g = await jhPre(this, pos, sig, px, pre || {}); } catch { g = null; } finally { if (pos?.id) B.delete(pos.id); }
      if (g?.skip) return g.skip;
      const a = await f.call(this, pos, sig, px, pre);
      try { if (g?.row) jhPost(this, g.row, a); } catch { /* 기록만 */ }
      return a;
    };
    w.__jh = true; eng.sellMeeting = w; did = true;
  }
  const n = eng.watchNote;
  if (typeof n === 'function' && !n.__jh) {
    const v = function (pos, px, head, why = [], extra = []) {
      let add = [];
      try { const t = pos?.jhTm; if (t?.line && Date.now() - t.at < JH.noteMs) add = [{ h: '⏳ 15분 타임머신 (1,000번)', items: [{ t: t.line }, { t: `기대 ${t.ev > 0 ? '+' : ''}${t.ev}% · 목표 +${t.tp}% · 손절 −${t.sp}%${t.sug ? ` · 제안: ${SUG_KO[t.sug]}${jhActOn(this.cfg) ? '' : ' (그림자)'}` : ''}` }] }]; } catch { add = []; }
      return n.call(this, pos, px, head, why, [...(Array.isArray(extra) ? extra : []), ...add]);
    };
    v.__jh = true; eng.watchNote = v; did = true;
  }
  return did;
}
export function jhInstall(eng) {
  if (!eng || eng.__jhOn) return false; eng.__jhOn = true;
  jhWrap(eng);
  return true;
}

// ── 채점 ──────────────────────────────────────────────
// 1분봉 열 S 로 r.px 에서 15분: 손절(sp%)·목표(r.tp%)·시간 끝 → % (손절로 나가면 미끄럼 slip 뺌) | null (봉 모자람)
export function jhPath(S, r, sp, slip = 0) {
  if (!S?.n || !(r?.px > 0) || !(sp > 0)) return null;
  const a = Math.ceil(r.at / 60e3), u = S.u > 0 ? S.u : 1, end = a + JH.hMin, up = r.px * (1 + r.tp / 100), dn = r.px * (1 - sp / 100);
  let last = null, seen = 0;
  for (let i = 0; i < S.n; i++) {
    const t = S.t[i]; if (t < a) continue; if (t >= end) break;
    seen++; if (S.l[i] <= dn) return -sp - slip; if (S.h[i] >= up) return r.tp; last = S.c[i]; // 둘 다면 손절 먼저 (보수적)
  }
  if (!seen || !(S.t[S.n - 1] + u >= end)) return null;
  return (last / r.px - 1) * 100;
}
// 회의가 판 몫 (그림자 hold 줄 · 같은 모드·같은 신호 종류) → 0~1 · 모자라면 센 신호 1 · 약한 신호 0
const soldK = a => (a === 'sell' || a === 'gone' ? 1 : a === 'half' ? 0.5 : 0);
export function jhPSell(rows, md, kind) {
  const xs = (rows || []).filter(r => r?.sug === 'hold' && !r.act && r.md === md && r.k === kind && r.a && r.a !== 'none');
  return xs.length >= JH.pMinN ? r3(xs.reduce((s, r) => s + soldK(r.a), 0) / xs.length) : kind === 'soft' ? 0 : 1;
}
// 한 줄 채점 (순수) → 이득 % (코드 제안대로 했다면 − 실제) | null
//  hold: 회의 없이 들고 감 − 회의 결과 (판 몫은 0 · 남은 몫은 회의 뒤 손절선으로) · 실전으로 건너뛴 줄은 회의가 팔았을 몫(pS) × 들고 간 결과
//  sell: 남은 몫 × (손절선 −0.3% 로 올림 − 안 올림)
export function jhGrade(S, r, slip = 0, pS = 1) {
  if (!r?.sug) return null;
  const sp0 = r.sp, sp2 = r.sp2 > 0 ? r.sp2 : sp0, keep = 1 - soldK(r.a);
  if (r.sug === 'hold') {
    if (r.a === 'skip') { const C = jhPath(S, r, sp2, slip); return C == null ? null : r3(pS * C); }
    const C = jhPath(S, r, sp0, slip); if (C == null) return null;
    if (!keep) return r3(C);
    const B = jhPath(S, r, sp2, slip); return B == null ? null : r3(C - keep * B);
  }
  if (!keep) return 0;
  const C = jhPath(S, r, Math.min(sp2, JH.raisePct), slip), B = jhPath(S, r, r.act ? sp0 : sp2, slip);
  return C == null || B == null ? null : r3(keep * (C - B));
}
// 증명 (순수) → { s, changed: ''|'on'|'off', why, n, st }
export function jhProof(rows, mode, st0 = {}, now = Date.now()) {
  const s = { ...(st0 || {}) }, md = mdOf(mode); let changed = '', why = '';
  if (!s.on) {
    const xs = jhDedup((rows || []).filter(r => r?.md === md && !r.act && fin(r.o) && r.at >= (s.revAt || 0))), st = statOf(xs.map(r => r.o));
    if (now >= (s.offUntil || 0) && st.n >= JH.minN && st.m > 0 && st.t > JH.tMin && refOk(`jhTm:${md}`, () => ({ rows: xs.map(r => ({ m: r.m, at: r.at, v: r.o })) }), { ko: '⏳ 지훈 타임머신', now })) { s.on = true; s.at = now; s.why = why = `⏳ 지훈 타임머신 증명: 제안 ${st.n}개 평균 이득 +${st.m}% (t ${st.t}) → 실전 (기대 +0.1%↑ 회의 안 엶 · −0.15%↓ 손절선 올림)`; changed = 'on'; }
    s.chk = { n: st.n, m: st.m, t: st.t, at: now };
    return { s, changed, why, n: st.n, st };
  }
  const xs = jhDedup((rows || []).filter(r => r?.md === md && r.act && fin(r.o) && r.at >= (s.at || 0))), last = xs.slice(-JH.revN), sum = r3(last.reduce((a, r) => a + r.o, 0)), st = statOf(last.map(r => r.o));
  if (last.length >= JH.revN && sum < 0) { s.on = false; s.revAt = now; s.offUntil = now + JH.revMs; s.why = why = `⏳ 지훈 타임머신 되돌림: 실전 ${last.length}번 이득 합계 ${sum}% → 그림자 (3일 뒤부터 다시 증명)`; changed = 'off'; }
  s.chk = { n: xs.length, m: st.m, t: st.t, sum, at: now };
  return { s, changed, why, n: xs.length, st };
}

// 20초마다 (엔진이 돌 때만): 보유 감시 굴림 (코인마다 60초에 한 번) · 채점 (1분에 2줄) · 증명 10분마다
export async function jhTick(eng, now = Date.now()) {
  if (!eng || eng.__jhTickBusy) return; eng.__jhTickBusy = true;
  try {
    const cfg = eng.cfg || {}; if (jhModeOf(cfg) === 'off') return;
    let k = 0;
    for (const pos of eng.st?.positions || []) {
      if (k >= JH.watchPerTick) break;
      if (!pos?.id || isDeskPos(pos) || pos.own || pos.big4 || eng.closing?.has(pos.id) || eng.sellBusy?.has(pos.id) || (pos.jhTm && now - pos.jhTm.at < JH.everyMs)) continue;
      const px = eng.prices?.[pos.market]; if (!(px > 0)) continue;
      k++; try { await jhCalc(eng, pos, px, now); } catch { /* 다음에 */ }
    }
    const w = (eng.__jhGq ||= { min: 0, n: 0 }), mi = Math.floor(now / 60e3); if (w.min !== mi) { w.min = mi; w.n = 0; }
    const rows = jhRows(), due = rows.filter(r => r.sug && !('o' in r) && now >= r.at + JH.hMin * 60e3 + JH.lagMs).slice(0, Math.max(0, JH.gradePerMin - w.n));
    for (const r of due) {
      if (!('a' in r)) { if (now - r.at >= JH.maxAgeMs) jhPatch(r.id, x => { x.o = null; }); continue; } // 회의 결과를 못 적음 → 채점 안 함
      w.n++;
      let o = null;
      if (now - r.at < JH.maxAgeMs && eng.api?.candles) {
        try { const S = colsOf(normCandles((await eng.api.candles(r.m, 1, 200)) || []), 1, now); o = jhGrade(S, r, halfRt(cfg, r.m), r.sug === 'hold' && r.a === 'skip' ? jhPSell(rows, r.md, r.k) : 1); } catch { o = null; }
      }
      if (o == null && now - r.at < JH.maxAgeMs) continue; // 다음에 다시
      jhPatch(r.id, x => { x.o = o == null ? null : r3(o); });
    }
    if (jhModeOf(cfg) === 'auto' && !(now - (eng.__jhPf || 0) < JH.proofMs)) {
      eng.__jhPf = now;
      const all = jhSt(), md = mdOf(cfg.mode), p = jhProof(jhRows(), cfg.mode, all[md], now); all[md] = p.s; save(JH.stKey, all);
      if (p.changed) { eng.ui?.say?.('WATCH', p.why); eng.log?.(p.why); }
    }
  } finally { eng.__jhTickBusy = false; }
}
// 📋 장치 현황판 줄
export function jhHtml(cfg = {}, now = Date.now(), esc = s => String(s)) {
  try {
    const m = jhModeOf(cfg), all = jhSt(), s = jhSlot(cfg, all), md = mdOf(cfg.mode), mine = jhRows().filter(r => r.md === md);
    const st = m === 'off' ? '끔' : jhActOn(cfg, all) ? '실전 (증명됨)' : m === 'shadow' ? '그림자 (⚙ 기록만)' : now < (s.offUntil || 0) ? '그림자 (되돌림 3일)' : '그림자';
    const nh = mine.filter(r => r.sug === 'hold').length, ns = mine.filter(r => r.sug === 'sell').length, na = mine.filter(r => r.act).length, c = s.chk || {};
    const last = mine.at(-1), lt = last ? ` · 마지막 ${esc(String(last.m).slice(4))} ${jhLine(last)} · 기대 ${last.ev}% → ${last.sug === 'hold' ? '들고 감' : '손절선 올림'}${last.act ? ' (실전)' : ''}` : '';
    return `<p class="note">⏳ 지훈 팔기 전 타임머신 ${st}: 제안 들고 감 ${nh} · 손절선 올림 ${ns} · 실전 ${na} · 증명 ${s.on ? `실전 ${c.n ?? 0}번 합계 ${c.sum ?? 0}%` : `${c.n ?? 0}/${JH.minN} 평균 ${c.m ?? '—'}% (t ${c.t ?? '—'})`}${lt}</p>`;
  } catch { return ''; }
}
