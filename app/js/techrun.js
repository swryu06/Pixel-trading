// 📐 v228.108 유진 차트 기술별 매수 길 — 엔진 고리 (🎯 유진 몫만 · techlanes.js 순수 함수 · engine.js·broker.js·notify.js 안 바꿈)
//  틱마다(기다리지 않음): ① 코인 고르기 (전체 시세 eng.polls 거래대금 위 40개 · 5분마다 · 요청 0) · 호가 묶음 1분에 1번 (10개씩 · 호가 차이 0.15%↑ 코인은 안 삼)
//   ② 1분봉: 한 틱에 4코인까지 이어 받기 (유진 데스크가 받은 1분봉은 그대로 씀 · 새 요청 0) · 새 닫힌 봉이면 봉 기술 18개
//   ③ 호가(매수벽) · 체결(틱에 1코인 · 1분봉이 거래 2배↑ 양봉인 코인만) · 업비트 먼저 오름 (eng.up · 요청 0)
//   ④ 신호마다 그림자 A·B 채점 대기 → 봉이 오면 채점 · 실전(⚙ techLanes 'live')이면 codeBuy 한 길 (via 'tk:<id>' · 🎯 유진이 말함)
//   ⑤ (B) 나눠 사기: 1~3분 안에 +0.15%↑ · 닫힌 1분봉 양봉 · 손절 안 닿음이면 나머지 반 (같은 보유에 · 손절선 그대로)
//   ⑥ 판 거래 → 실전 줄 · 5분마다 기술 상태 (증명 ×0.5·×1 · 3일 끄기 · 다시 켜기 · 방식 바꾸기) · 켜짐·꺼짐만 텔레그램 한 줄
//  처음 받은 봉 200개로 지난 신호를 되짚어 그림자 줄(과거 · 무게 ×0.5)을 바로 채움 (저장 안 함 · 켤 때마다 다시)
import { TK, FAM, TECH, TECH_BY, BAR_IDS, tkVia, tkIdOf, tkKo, tkModeOf, tkCost, kstHour, kstDay, tkPrep, tkBarAll, wallOf, flowOf, tkSim, tkTune, tkBadHours, tkSt0, tkK, tkStepKo, tkJudge, tkGuardNo, tkSum, tkIn, tkSlim, rowPack, rowUnpack, tkProof, tkTickNo, tkTickBad, tkMarkTick } from './techlanes.js';
import { bookTick, tickReal } from './tickfix.js'; // 📐 v228.111 호가 단위
import { TB, isBrk, BRK_IDS, tkRtScan, tkRtPlan, tkRtCount, tkCmp, slipLoad, slipSave, slipScan, slipOf, slipOwn, slipK, thinNo, slipList, tkTgCap } from './tkbrk.js'; // 📐 v228.117 돌파 되돌림 · 실제 밀림 · 목표 상한
import { offNo, surgeNo, coolAt, rotAcc, flowProbe, hourSwing, nightSmall } from './yjguard.js'; // 🛟 v228.204
import { ybCool, ybResting, ybMark } from './yjbuy.js'; // 🚀 v228.220
import { mgIds, mgTag, mgKrw, mgDup } from './multisig.js'; // 🔗 v228.263
import { RE } from './reentry.js';
import { ttOn, ttKo, TT, yaOn, yaSoft, slRestOn } from './twotier.js'; // 🚦 v228.258
import { yfGate, wideOn, widen, wideCheck, markWide, focusNow, focusK, halfK, markHalf } from './yjfinal.js'; // 🏁 v228.209
import { isRt, isBook, RT_IDS, tkBkRef, tkAtrPct, tkVolCap, tkVolPlan, tkSurgeSlip } from './tkbrk.js'; // 📐 v228.121 호가 묶음 되돌림 · 흔들림 검사 · 급등 밀림
import { capOf as lossCapOf } from './setups.js'; // 📐 v228.121 흔들림으로 넓힌 손절도 ⚙ 손실 한도 안 (codeBuy 엔 원래 손절을 넘기므로 여기서 봄)
import { deskCols, prepTf } from './desktech.js';
import { normCandles } from './ta.js';
import { isStable } from './market.js';
import { isTkPos } from './risk.js';
import { tlPrice } from './tplimit.js';
import { lastNoOf, laneHeld } from './codebuy.js';
import { refOk } from './labrf.js';
import { tgSend } from './notify.js';
import * as J from './journal.js';
import { load, save, roWatch } from './store.js';
import { ttReset, ttArm, ttCfResolve, ttNo, ttQueue, ttResolve, ttTick, ttTag, ttPlanFor, ttMark, ttOnTrade, ttViewOf } from './tktimerun.js'; // 🎯 v228.121 시간 손절 줄이기
import { twInstall, twSeen, twBuyK, twBought, twTk, twOpen, twTick, twClosed, twJudge, twView } from './tkwinrun.js'; // 🎯 유진 겹침 보너스 · 이긴 매매 키우기
import { mkLoad, mkInstall, mkSeen, mkStep, mkJudge, mkUse, mkSec, mkPrice, mkBegin, mkEndCur, mkCur, mkAfter, mkPaperFill, mkView, mkLine, MK } from './tkmaker.js'; // 💱 v228.133 유진 지정가 먼저
import { HF, hfStats, hfPick, hfBudget, hfBusy, hfRt, hfOn, hfCount, hfView, hfLine } from './tkhot.js'; // 🔥 v228.133 불붙은 코인 집중
import { rrMode, rrPlan, rrQueue, rrResolve, rrJudge, rrLive, rrEv, rrView, rrReset } from './tkrr.js'; // 🔧 점검 ⑤ 목표 1.5배 (그림자 먼저)
import { tgMode, tgFit, tgCount, tgQueue, tgResolve, tgView, tgReset } from './tktgsl.js'; // 🎯 v228.x 목표 ≥ 손절 (대표님 결정 3)
import { cboMode, cboLoad, cboPlan, cboLive, cboK, cboFeat, cboSkip, cboQueue, cboResolve, cboJudge, cboClosed, cboView, cboReset } from './yjcombo.js'; // 🧪 v228.193 1,500가지 시험 (모의 비교 → 증명 → 실전)
import { exMode, exHit, exKo, exMinStop, exCapOf, exQueue, exResolve, exJudge, exLive, exEv, exView, exReset } from './tkexh.js'; // 🌋 극단 몰림 거르기 (그림자 먼저) · 🛑 손절 최소 폭 (바로 실전)

const fin = Number.isFinite;
try { for (const T of TECH) J.ENTRY_LABEL[tkVia(T.id)] = `${TK.lane} · ${T.ko}`; } catch { /* 이름표 */ }

// ── 저장 (상태 · 실전·그림자 줄 · 과거 되짚기 줄은 안 저장) ─────────────
let G = null;
export function tkLoad() {
  if (G) return G;
  let st = {}, rows = [];
  let rt = [], old = [];
  try { const v = load(TK.key, {}); st = v && typeof v === 'object' && v.st ? v.st : {}; rt = Array.isArray(v?.rt) ? v.rt.filter(e => Array.isArray(e) && isRt(e[0])) : []; } catch { st = {}; }
  try { const v = load(TK.logKey, []); rows = (Array.isArray(v) ? v : []).map(rowUnpack).filter(r => r && TECH_BY[r.i]); } catch { rows = []; }
  try { const v = load(TB.oldKey, []); old = (Array.isArray(v) ? v : []).map(rowUnpack).filter(r => r && isRt(r.i)); } catch { old = []; } // 📐 v228.117 돌파: 예전(신호 때 삼) 그림자 줄 (성적·증명엔 안 씀 · 비교만)
  G = { st, rows, past: [], at: 0, rt, old, oldPast: [] };
  return G;
}
export function tkReset() { G = null; try { ttReset(); } catch { /* 🎯 v228.121 */ } try { rrReset(); } catch { /* 🔧 ⑤ */ } try { exReset(); } catch { /* 🌋 */ } try { tgReset(); } catch { /* 🎯 목표≥손절 */ } try { cboReset(); } catch { /* 🧪 */ } }
const ro = () => { try { return roWatch(); } catch { return false; } };
export function tkSave(g = tkLoad()) {
  if (ro()) return;
  // 기술마다 그림자 120줄 · 실전 50줄만
  const keep = []; for (const T of TECH) { const rs = g.rows.filter(r => r.i === T.id); keep.push(...rs.filter(r => r.s).slice(-TK.keepRows), ...rs.filter(r => !r.s).slice(-TK.keepLive)); }
  g.rows = keep.sort((a, b) => a.a - b.a);
  const ko = []; for (const id of RT_IDS) ko.push(...(g.old || []).filter(r => r.i === id).slice(-TK.keepRows)); g.old = ko.sort((a, b) => a.a - b.a);
  g.rt = (g.rt || []).slice(-400);
  try { save(TK.key, { st: g.st, rt: g.rt }); save(TK.logKey, g.rows.map(rowPack)); save(TB.oldKey, g.old.map(rowPack)); } catch { /* 기록만 */ }
}
const allRows = g => (g.past.length ? [...g.past, ...g.rows] : g.rows);
const allOld = g => [...(g.oldPast || []), ...(g.old || [])];
// 📐 v228.117 실제 밀림: 거래 일지의 실전 손절류 매도(손절선 대비 overStop) → 코인·전체 EWMA (새 거래만 · 바뀌면 저장)
export function tkSlipScan(trades = null) {
  let d = slipLoad(); try { if (slipScan(d, trades || J.trades()) > 0) slipSave(d); } catch { /* 다음에 */ }
  return d;
}
const stOf = (g, id) => ({ ...tkSt0(), ...(g.st[id] || {}) });

// ── 엔진에 붙이기 ──────────────────────────────────────────────────────
export function tkInstall(eng, o = {}) {
  if (!eng || eng.__tkOn || typeof eng.tick !== 'function') return false;
  eng.__tkOn = true;
  const t0 = eng.tick, on = o.on || (() => true);
  eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { if (on() && !this.roOn) tkTick(this).catch(() => {}); } catch { /* 다음 틱 */ } } };
  // 판 거래 → 실전 줄 (close 뒤 · 보유가 없어졌으면)
  const c0 = eng.close;
  if (typeof c0 === 'function') eng.close = async function (pos, ...a) { try { if (isTkPos(pos)) ttMark(pos); } catch { /* 🎯 v228.121 이름표 */ } let had = false; try { had = isTkPos(pos) && (this.st?.positions || []).some(p => p.id === pos.id); } catch { had = false; } const r = await c0.call(this, pos, ...a); try { if (had && !(this.st?.positions || []).some(p => p.id === pos.id)) tkClosed(this, pos); } catch { /* 기록만 */ } return r; }; // 🔧 검사: 이 close 가 실제로 정리했을 때만 (겹친 점검이 늦게 와도 실전 줄 두 번 안 적음)
  { const a0 = eng.addCum; if (typeof a0 === 'function') eng.addCum = function (t, ...a) { try { ttOnTrade(t); } catch { /* 🎯 v228.121 ⏱ 시간 익절 · 본전 지정가 이름 */ } return a0.call(this, t, ...a); }; }
  // 🎯 목표가 미리 걸기(tplimit) · 📐 v228.111: 기술 길 보유는 (A)·(B) 모두 산 뒤 바로 목표에 지정가 매도를 걸어 둠 (tplimit 자기 증명과 상관없이 · 실전만)
  //  (A) 목표가에 전량 · (B) 나눠 팔기 자리(목표의 60%)에 나눠 팔 양 ('partial' → 엔진이 반 팔고 손절선을 본전+비용으로) · 나머지 반을 사면 새 양으로 다시 걺
  //  다른 매도(손절·시간·정리…) 전엔 installTpLimit 의 close 가 늘 먼저 취소 · 일부 체결은 그 양만 '목표' 로 적고 보유 양을 줄임 · 다시 켜짐은 tlBoot 그대로
  //  tplimit 자기 증명·되돌림 성적에선 기술 길 줄(ln 'tk:…')을 뺌 (tplimit.js)
  const ok0 = eng.tlOk, act0 = eng.tlActing, see0 = eng.tlSeeOne, want0 = eng.tlWant;
  if (typeof ok0 === 'function') {
    const real = e => (typeof act0 === 'function' ? !!act0.call(e) : true);
    // 다른 보유: tplimit 이 증명돼 실전일 때만 걺 (그림자 채점 tlSeeOne 은 예전 그대로)
    eng.tlOk = function (p) { if (isTkPos(p)) return tkTlOk(this, p); if (!this.__tlSee && !real(this)) return false; return ok0.call(this, p); };
    eng.tlActing = function () { if (typeof act0 === 'function' && act0.call(this)) return true; return this.cfg?.mode === 'live' && (this.st?.positions || []).some(p => isTkPos(p) && p.mode === 'live' && !p.srv); };
    if (typeof see0 === 'function') eng.tlSeeOne = function (...a) { this.__tlSee = 1; try { return see0.apply(this, a); } finally { this.__tlSee = 0; } };
    if (typeof want0 === 'function') eng.tlWant = function (p) { return isTkPos(p) ? tkTlWant(p, this.cfg) : want0.call(this, p); };
  }
  try { twInstall(eng); } catch { /* 🎯 W 말만 */ }
  try { mkInstall(eng); } catch { /* 💱 v228.133 못 달면 예전 그대로 */ }
  return true;
}
// 📐 v228.111 기술 길 보유에 목표가 지정가를 걸 수 있나 (산 뒤 · 나눠 팔기 전 · 더 사는 중·정리 중 아님 · 같은 코인 한 몫)
export function tkTlOk(eng, p) {
  if (!isTkPos(p) || p.mode !== 'live' || p.srv || p.partialDone || p.closedWhy || p.adding || p.sellAgain || p.locked || p.tk?.wt || !(+p.target > 0) || !(+p.qty > 0) || !(+p.entry > 0)) return false;
  return !((eng?.lotsOf?.(p.market, p.mode) || []).length > 1);
}
// 걸 값·양·이유: (B) 나눠 팔기면 목표의 60% 자리에 나눠 팔 양 ('partial') · 아니면 목표가에 전량 ('target')
export function tkTlWant(p, cfg = {}) {
  const k = p.tk || {}, pt = +cfg?.partialTakePct;
  if (+k.be?.px > 0) return { px: tlPrice(+k.be.px, p.market), qty: +p.qty, why: 'target' }; // 🎯 v228.121 ④ 시간 끝 → 본전 지정가 (걸린 목표가는 tplimit 가 먼저 취소·확인)
  if (k.ss && pt > 0 && pt < 100) {
    const e0 = +k.e0 > 0 ? +k.e0 : +p.entry, half = e0 + (k.at ?? TK.splitAt) * (+p.target - e0);
    const q = Math.floor(+p.qty * pt / 100 * 1e8) / 1e8;
    if (q * half < 6000 || (+p.qty - q) * half < 6000) return { px: tlPrice(half, p.market), qty: +p.qty, why: 'target' }; // 엔진과 같게: 나눠 팔 양이 최소 주문보다 작으면 그 자리에서 전부
    return { px: tlPrice(half, p.market), qty: q, why: 'partial' };
  }
  return { px: tlPrice(+p.target, p.market), qty: +p.qty, why: 'target' };
}

// 판 보유 → 실전 줄
const DONE = new Set(); // 🔧 검사: 적은 보유 id (같은 보유 두 번 안 적음)
export function tkClosed(eng, pos, now = Date.now()) {
  const id = tkIdOf(pos.via); if (!id || DONE.has(pos.id)) return null;
  const g = tkLoad(); let t = null;
  try { const ts = J.trades(); for (let k = ts.length - 1, n = 0; k >= 0 && n < 50; k--, n++) if (ts[k]?.pid === pos.id) { t = ts[k]; break; } } catch { t = null; }
  if (!t || t.gone) return null;
  const k = +pos.tk?.k > 0 ? +pos.tk.k : +pos.origCost || +pos.cost || 0, d = k > 0 && fin(+t.pnl) ? +t.pnl / k * 100 : +t.pct;
  const e0 = +pos.tk?.e0 > 0 ? +pos.tk.e0 : +pos.entry, kb = e0 > 0 && (+pos.initStop > 0 || +pos.target > 0) ? tkTickBad(e0, +pos.initStop > 0 ? (1 - pos.initStop / e0) * 100 : 0, +pos.target > 0 ? (pos.target / e0 - 1) * 100 : 0, +pos.tk?.tkT || 0) : 0; // 📐 v228.111 호가 단위 손해 자리 → 성적 제외
  const r = { i: id, v: pos.tk?.v === 'A' ? 'A' : 'B', s: 0, p: 0, f: 1, ad: pos.tk?.ad ? 1 : 0, ...(kb ? { k: 1 } : {}), a: +pos.openedAt || now, m: String(pos.market).replace(/^KRW-/, ''), d: Math.round(d * 1e3) / 1e3, ...(fin(+t.maxPct) ? { x: +t.maxPct } : {}), h: kstHour(+pos.openedAt || now) };
  g.rows.push(r); DONE.add(pos.id); if (DONE.size > 500) DONE.delete(DONE.values().next().value);
  const R = (eng.__tk ||= tkRt());
  try { cboClosed(pos, r); } catch { /* 🧪 실전 성적만 */ }
  if (!pos.tk?.lb) twClosed(eng, R, pos, r); // 🎯 겹침·단독 결과 · W 따라가기 끝 표시
  if (/stop/.test(String(t.restWhy || t.why || '')) && !(+t.pct >= 0)) R.coinAt[pos.market] = now + TK.coinCoolMs; // 🏁 v228.209 번 거래(따라 팔기·본전 위)는 안 쉼
  if (+t.pct > 0) { for (const f of Object.keys(FAM)) delete R.famAt[`${f}|${pos.market}`]; } // 🏁 익절 뒤엔 다른 신호로 바로 다시 살 수 있음 (같은 신호는 신호 쉼 10분)
  try { tkSlipScan(); } catch { /* 📐 v228.117 밀림 기록만 */ }
  tkSave(g);
  return r;
}

// 엔진 쪽 런타임 (저장 안 함)
export const tkRt = () => ({ U: [], uAt: 0, B: {}, ob: {}, obAt: 0, sims: [], cool: {}, famAt: {}, coinAt: {}, wall: {}, flAt: {}, lastBuy: 0, judgeAt: 0, seeded: new Set(), sig: [], pend: [] }); // 📐 v228.117 pend: 돌파 되돌림 대기

export async function tkTick(eng, now = Date.now()) {
  if (eng.__tkBusy) return null;
  const md = tkModeOf(eng.cfg); if (md === 'off' || !eng.api?.candles) return null;
  try { if (eng.ph?.().phase === 'off') return null; } catch { /* 시간 모름 */ }
  eng.__tkBusy = true;
  try { return await tkRun(eng, now); } finally { eng.__tkBusy = false; }
}

export async function tkRun(eng, now = Date.now()) {
  const g = tkLoad(), R = (eng.__tk ||= tkRt()), cost = tkCost(eng.cfg);
  // ① 코인 고르기 (5분마다 · 전체 시세)
  if (now - R.uAt > 5 * 60e3 || !R.U.length) {
    const P = (eng.polls || []).at(-1);
    if (P?.acc) { R.U = Object.entries(rotAcc(eng.cfg, eng.polls, P.acc, now)).filter(([m, v]) => /^KRW-/.test(m) && !isStable(m) && v > 0 && P.px?.[m] > 0).sort((a, b) => b[1] - a[1]).slice(0, TK.universe).map(([m]) => m); R.uAt = now; }
    let mkM = []; try { mkM = mkLoad().rows.filter(r => !r.r && !r.x).map(r => r.m); } catch { mkM = []; } // 💱 채점 기다리는 줄의 코인 봉도 남김
    const keep = new Set([...R.U, ...(R.hf?.c || []).map(c => c.m), ...mkM, ...R.sims.map(q => q.m), ...(R.pend || []).map(p => p.m), ...(R.cfp || []).map(p => p.m), ...(R.ttq || []).map(q => q.m), ...(R.rrq || []).map(q => q.m), ...(R.exq || []).map(q => q.m), ...(R.cbq || []).map(q => q.m), ...(eng.st?.positions || []).filter(isTkPos).map(p => p.market)]);
    for (const m of Object.keys(R.B)) if (!keep.has(m)) delete R.B[m]; // 빠진 코인 봉은 버림 (되짚기는 한 번만 · 과거 줄 겹침 없음)
  }
  if (!R.U.length) return null;
  // 🔥 v228.133 불붙은 코인 집중: 1분마다 고르기 (요청 0) · 고른 코인은 코인 목록에 넣음
  try { hfSel(eng, R, now); } catch { /* 집중만 */ }
  const FZ = (R.hf?.c || []).map(c => c.m);
  // 호가 묶음 (1분에 1번 · 10개씩)
  if (now - R.obAt >= 60e3 && eng.api.orderbook) {
    R.obAt = now;
    for (let k = 0; k < R.U.length; k += 10) {
      let obs = null; try { obs = await eng.api.orderbook(R.U.slice(k, k + 10)); } catch { obs = null; }
      obApply(g, R, obs, now, cost);
    }
    for (const m of FZ) (R.hf.at ||= {})[m] = now;
  } else if (FZ.length && eng.api.orderbook) { // 🔥 집중 코인은 15초마다 호가 (요청 한도 · 바쁘면 건너뜀)
    const dueF = FZ.filter(m => now - (R.hf.at?.[m] || 0) >= HF.every);
    if (dueF.length) { const busy = hfBusy(eng, now); if (busy || !hfBudget(R.hf.B, now)) { R.hf.skip++; R.hf.why = busy || '요청 한도'; } else { for (const m of dueF) R.hf.at[m] = now; let obs = null; try { obs = await eng.api.orderbook(dueF); } catch { obs = null; } obApply(g, R, obs, now, cost); } }
  }
  // ② 1분봉 (🔥 집중 코인 먼저)
  let req = 0;
  const due = m => { const b = R.B[m]; return !b || (Math.floor(now / 60e3) > Math.floor(b.at / 60e3) && now - Math.floor(now / 60e3) * 60e3 > 3e3); };
  for (const m of FZ.length ? [...FZ.filter(m => R.U.includes(m)), ...R.U.filter(m => !FZ.includes(m))] : R.U) {
    if (!due(m)) continue;
    const dk = eng.dkBars?.[m]?.[1];
    let bars = null;
    if (dk?.bars?.length && Math.floor(dk.at / 60e3) === Math.floor(now / 60e3) && now - Math.floor(now / 60e3) * 60e3 > 3e3) bars = dk.bars;
    else {
      if (req >= TK.barReq) continue;
      req++;
      const old = R.B[m]?.bars || [], lastMs = old.length ? Date.parse(String(old.at(-1).t).slice(0, 19) + '+09:00') : NaN;
      const cnt = old.length >= 60 && fin(lastMs) && now >= lastMs ? Math.min(200, Math.ceil((now - lastMs) / 60e3) + 3) : 200;
      try {
        const nb = normCandles((await eng.api.candles(m, 1, cnt)) || []);
        if (cnt < 200) { const by = new Map(); for (const b of [...old, ...nb]) if (b?.t) by.set(b.t, b); bars = [...by.values()].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)).slice(-200); } else bars = nb;
      } catch { R.B[m] = { ...(R.B[m] || { bars: [] }), at: now }; continue; }
    }
    onBars(eng, g, R, m, bars, now, cost);
  }
  // ③ 체결 (틱에 1코인) · 업비트 먼저 오름 · 🔥 집중 코인은 15초마다 (거래 2배 봉 조건 없이 · 요청 한도 안)
  if (eng.api.ticks) {
    let cand = R.U.find(m => { const P = R.B[m]?.P; if (!P || now - (R.flAt[m] || 0) < 60e3) return false; const { S, I } = P, i = S.n - 1; return i > 20 && S.v[i] >= 2 * (I.va[i] || Infinity) && S.c[i] > S.o[i]; });
    if (!cand && FZ.length) { const f = FZ.filter(m => now - (R.flAt[m] || 0) >= HF.flowGap).sort((a, b) => (R.flAt[a] || 0) - (R.flAt[b] || 0))[0]; if (f && !hfBusy(eng, now) && hfBudget(R.hf.B, now)) cand = f; }
    if (cand) {
      R.flAt[cand] = now;
      try { const ts = (await eng.api.ticks(cand, 200)) || [], x = flowOf(ts.map(k => ({ t: +k.timestamp, p: +k.trade_price, v: +k.trade_price * +k.trade_volume, buy: k.ask_bid === 'BID' })), now); if (x) tkBkArm(g, R, { id: 'flow', m: cand, at: now, e: R.ob[cand]?.bid || +ts[0]?.trade_price, why: x.why, sv: Math.max(+x.x || 0, svOf(R, cand)), ...(+x.bp > 0 ? { bp: +x.bp, fx: +x.x || 0 } : {}) }, now, cost); } catch { /* 다음 */ } // 📐 v228.121 신호 때 안 삼 → 되돌림 대기
    }
  }
  try { const U = new Set(R.U); for (const x of eng.up?.leads?.(now) || []) if (U.has(x.market)) addSig(R, { id: 'upb', m: x.market, at: now, e: R.ob[x.market]?.bid || eng.prices?.[x.market], why: `업비트 1분 +${x.up1m}% · 빗썸 ${x.bt1m}%` }); } catch { /* 업비트 없음 */ }
  { const L = (R.pend || []).filter(p => now > (p.t0 + TB.bars + 10) * 60e3); if (L.length) { R.pend = R.pend.filter(p => !L.includes(p)); for (const p of L) (g.rt ||= []).push([p.id, 'exp', Math.round(p.at / 60e3)]); } } // 📐 v228.117 봉을 못 받은 되돌림 대기는 놓침으로
  try { exResolve(R, now, cost, { planOf: (q, lo, e) => exPlanOf(eng, g, R, q, lo, e, now, cost), onDecide: (q, d, t) => exDecide(eng, R, q, d, t) }); } catch { /* 🌋 두 번째 눌림 판정·짝 채점 (다음 틱) */ }
  // 순간 신호 → 그림자 대기
  for (const s of R.sig.splice(0)) {
    if (!(s.e > 0)) continue;
    if (s.ex2) { R.live = [...(R.live || []), s].slice(-20); continue; } // 🌋 두 번째 눌림 실전 신호 (그림자 줄·짝은 첫 되돌림 때 이미 셈)
    try { exSeen(eng, g, R, s, now, cost); } catch { /* 🌋 극단 몰림 그림자 (기록만) */ }
    queueSims(g, R, s, s.j0t ?? Math.floor(s.at / 60e3) + 1, now, cost); twSeen(R, s, TECH_BY[s.id]?.fam, now); if (s.live !== false) R.live = [...(R.live || []), s].slice(-20);
    try { rrSeen(eng, g, R, s, now, cost); } catch { /* 🔧 점검 ⑤ 1.5배 그림자 (기록만) */ }
    try { cboSeen(eng, g, R, s, now, cost); } catch { /* 🧪 모의 비교 (기록만) */ }
    try { hfCount(eng, R, s.m, now); if (s.live !== false && now - s.at <= TK.freshMs) mkSeen(eng.cfg, s, TECH_BY[s.id]?.fam, R.ob[s.m], tkPlanOf(g, s, R.ob[s.m], cost, now, R.B[s.m]?.S), now); } catch { /* 🔥💱 v228.133 기록만 */ }
  }
  try { twTick(eng, R, now); } catch { /* 🎯 W 그림자 값 길 */ }
  // 채점
  resolveSims(g, R, now, cost);
  try { ttResolve(R, now, cost); ttTick(eng, R, now, isTkPos); } catch { /* 🎯 v228.121 짝 채점 · 본전 지정가 말 (다음 틱) */ }
  try { rrResolve(R, now, cost); } catch { /* 🔧 점검 ⑤ 1.5배 짝 채점 (다음 틱) */ }
  try { tgResolve(R, now, cost); } catch { /* 🎯 목표<손절 건너뛴 신호 '샀다면' (다음 틱) */ }
  try { cboResolve(R, now, cost); } catch { /* 🧪 모의 비교 채점 (다음 틱) */ }
  // ⑤ 나눠 사기 나머지 반
  if (tkModeOf(eng.cfg) === 'live') { try { await tkAdds(eng, R, now); } catch { /* 다음 틱 */ } }
  try { await mkStep(eng, m => R.B[m]?.S, now, cost); } catch { /* 💱 v228.133 채점 (다음 틱) */ }
  // ⑥ 상태 (5분마다)
  if (now - R.judgeAt > 5 * 60e3) { R.judgeAt = now; try { cboJudge(eng.cfg, now, undefined, t => eng.ui?.say?.('DESK', t)); } catch { /* 🧪 */ } tkJudgeAll(eng, g, now); try { mkJudge(eng.cfg, now, undefined, t => eng.ui?.say?.('DESK', t)); } catch { /* 💱 */ } try { rrJudge(eng.cfg, now, undefined, t => eng.ui?.say?.('DESK', t)); } catch { /* 🔧 ⑤ */ } try { exJudge(eng.cfg, now, undefined, t => eng.ui?.say?.('DESK', t)); } catch { /* 🌋 */ } }
  // ④ 실전 매수 (한 틱 1번 · 30초 간격)
  if (tkModeOf(eng.cfg) === 'live' && now - R.lastBuy >= TK.buyGapMs) {
    const L = (R.live || []).filter(s => now - s.at <= TK.freshMs); R.live = L;
    try { const F = focusNow(eng, J.trades(), R.U, now); if (F) L.sort((a, b) => F.set.has(b.m) - F.set.has(a.m)); } catch { /* 예전 순서 */ } // 🏁 v228.209 집중 코인 먼저
    const sent = new Set(); // 🔗 v228.263 주문을 낸 코인의 다른 신호는 그 주문에 합쳐짐
    for (const s of L) { if (sent.has(s.m)) continue; const r = await tkTry(eng, g, R, s, now); if (s.od) { sent.add(s.m); R.live = R.live.filter(x => x.m !== s.m); } if (r) { R.live = R.live.filter(x => x !== s); if (r.pos || r.miss) { R.lastBuy = now; break; } } }
  }
  return true;
}

// 📐 호가 묶음 응답 → R.ob · 🧱 매수벽 신호 (1분 묶음 · 🔥 집중 15초 같이 씀)
function obApply(g, R, obs, now, cost) {
  for (const ob of Array.isArray(obs) ? obs : []) {
    const u = ob?.orderbook_units || [], b = +u[0]?.bid_price, a = +u[0]?.ask_price; if (!(b > 0 && a >= b)) continue;
    const m = ob.market, sp = (a - b) / ((a + b) / 2) * 100, w = wallOf(u), was = R.wall[m];
    R.ob[m] = { bid: b, ask: a, sp, at: now, depth: u.slice(0, 3).reduce((s, x) => s + (+x.ask_price || 0) * (+x.ask_size || 0), 0), bd: u.slice(0, 3).reduce((s, x) => s + (+x.bid_price || 0) * (+x.bid_size || 0), 0), tk: bookTick(u) }; // 📐 v228.111 tk: 호가 목록에서 본 칸 사이 · 📐 v228.117 bd: 매수 1~3호가 합(원 · 얇은 호가)
    if (w.wall && was === false) tkBkArm(g, R, { id: 'wall', m, at: now, e: b, why: w.why, sv: svOf(R, m) }, now, cost); // 📐 v228.121 신호 때 안 삼 → 되돌림 대기
    R.wall[m] = !!w.wall;
  }
}
// 🔥 v228.133 집중 코인 고르기 (1분마다 · 전체 시세 · 요청 0) · 고른 코인은 코인 목록(R.U) 끝에 붙임 (빠질 때까지 봉·호가를 받음)
export function hfSel(eng, R, now = Date.now()) {
  R.hf ||= hfRt();
  if (now - R.hf.pickAt >= HF.pickMs) {
    R.hf.pickAt = now;
    const was = new Set(R.hf.c.map(c => c.m));
    R.hf.c = hfPick(hfStats(eng.polls || [], now), R.hf.c, now, { no: m => (eng.st?.upBlock?.[m] > now ? '유의' : '') });
    const add = R.hf.c.filter(c => !was.has(c.m));
    if (add.length) { try { eng.log?.(`🔥 유진 집중: ${add.map(c => `${c.m.slice(4)} ×${c.x}`).join(' · ')} (20분 동안 15초마다)`); } catch { /* 기록만 */ } }
  }
  for (const c of R.hf.c) if (!R.U.includes(c.m)) R.U.push(c.m);
  return R.hf.c;
}
function addSig(R, s) {
  const k = `${s.id}|${s.m}`; if (R.cool[k] && s.at - R.cool[k] < TK.sigCoolMs) return false;
  R.cool[k] = s.at;
  if (!isBrk(s.id)) { try { if (ttArm(R, s)) return true; } catch { /* 🎯 v228.121 ⑤ 확인 매수 (못 걸면 예전처럼 바로) */ } }
  R.sig.push(s); return true;
}
// 🔧 점검 ⑤ 예상 밀림 (실전과 같은 셈: 코인 손절 밀림 기록 · 급등이면 더)
const rrXs = (R, s) => { try { return tkSurgeSlip(slipOf(slipLoad(), s.m), s.sv) || 0; } catch { return 0; } };
// 🔧 점검 ⑤ 1.5배 그림자: 실전과 같은 계획(맞춤 → 되돌림 → 흔들림 검사 → 목표) vs 1.5배 계획 (넓힌 목표 · 안 삼) · 다른 것만 짝 대기
function rrSeen(eng, g, R, s, now, cost) {
  if (cboLive(eng.cfg, s.id)) return false; // 🧪 새 규칙으로 사는 기술은 목표가 이미 정해짐
  if (rrMode(eng.cfg) === 'off' || s.live === false || now - s.at > TK.freshMs || !(s.e > 0) || (isRt(s.id) && !s.rt)) return false; // 🔧 점검 검토: 실전이 안 사는 신호(돌파·호가 신호 봉)는 짝에서 뺌
  const T = TECH_BY[s.id], ob = R.ob[s.m]; if (!T || !(+ob?.bid > 0)) return false;
  const rt = 2 * (cost.fee + cost.slip), L = livePlan(eng, g, R, s, ob, now, cost); if (L.no) return false;
  const plan = L.plan;
  const rr = rrPlan(rrOf(plan), { fam: T.fam, rt, xs: rrXs(R, s) }); if (!rr.skip && !rr.w) return false;
  return rrQueue(R, { m: s.m, a: s.at, e: s.e, j0t: s.j0t ?? Math.floor(s.at / 60e3) + 1, id: s.id, cur: { tg: plan.tg, sl: plan.sl, mm: plan.mm }, rr: rr.skip ? null : { tg: rr.tg, sl: plan.sl, mm: plan.mm }, L: rrLive(eng.cfg) ? 1 : 0 }, now);
}
// 🛑 손절 최소 폭: 왕복 비용(J.roundTrip · 모르면 ⚙ 수수료·미끄러짐) × 2 · 크기 셈은 흔들림 검사와 같은 왕복
function minStop(eng, s, plan, T, ob, cost, now, Sb) {
  const rtc = 2 * (cost.fee + cost.slip); let rq = rtc;
  try { const x = +J.roundTrip(eng.cfg || {}, s.m, 0); if (fin(x) && x > 0) rq = x; } catch { /* ⚙ 값 */ }
  const px = +ob?.bid > 0 ? +ob.bid : +s.e;
  return exMinStop(plan, { rt: rq, rtK: rtc, px, seen: ob?.tk, cap: exCapOf(T?.fam, plan?.tt),
    retg: p => (p.tt ? ttPlanFor(+p.tt.tg0 > 0 ? { ...p, tg: +p.tt.tg0 } : p, T?.fam, px, ob?.tk, Sb, cost, now) : { tg: tkTgCap(Math.max(+p.tg || 0, TB.rr * p.sl), p.sl, px, ob?.tk) }) }); // 목표 다시 맞춤 (🎯 ①② · 아니면 상한 규칙)
}
// 실전 계획 한 곳 (tkTry · 그림자 짝이 같이 씀): 맞춤 → 되돌림 → 목표 상한 → 흔들림 검사 → 🛑 손절 최소 폭
//  → { plan, vp, ms, no('' | 이유), kind('' | 'vol' | 'mw') }
//  🧪 v228.193 lab: 1,500가지 시험에서 증명된 새 숫자 (없으면 실전 중인 것 · null 이면 지금 규칙) → 같은 검사(되돌림·흔들림·손절 최소 폭·한도)를 거침
export function livePlan(eng, g, R, s, ob, now = Date.now(), cost = tkCost(eng?.cfg), lab = cboLive(eng?.cfg, s.id)) {
  if (lab) return { ...cboLab(eng, R, s, ob, cost, lab), lab };
  const T = TECH_BY[s.id], Sb = R.B?.[s.m]?.S, rtc = 2 * (cost.fee + cost.slip), pl1 = tkPlanOf(g, s, ob, cost, now, Sb);
  const vp = tkVolPlan(pl1, tkAtrPct(Sb), Math.min(tkVolCap(FAM[T?.fam]?.sl), lossCap(eng?.cfg)), rtc, +ob?.bid, ob?.tk);
  if (vp.no) return { plan: vp.plan, vp, ms: null, no: vp.no, kind: 'vol' };
  let plan = vp.plan; if (plan.vw && pl1.tt) { try { plan = ttPlanFor(plan, T?.fam, +ob.bid, ob.tk, Sb, cost, now); } catch { /* 넓힌 손절 그대로 */ } } // 🎯 v228.121 ① 넓힌 손절에도 가까운 목표 (손절 × 1↑)
  let ms = null; try { ms = minStop(eng, s, plan, T, ob, cost, now, Sb); } catch { ms = null; }
  if (ms?.no) return { plan, vp, ms, no: ms.no, kind: 'mw' };
  if (ms?.w && +ms.plan.sl > lossCap(eng?.cfg) + 1e-9) { const no = `mw: 손절 최소 폭 −${Math.round(ms.plan.sl * 100) / 100}% > 손실 한도 ${lossCap(eng?.cfg)}%`; return { plan, vp, ms, no, kind: 'mw' }; } // 🔧 검토: 넓힌 손절도 한도 안 (codeBuy 는 원래 손절로 한도를 봄)
  if (ms?.w) plan = ms.plan;
  return { plan, vp, ms, no: '', kind: '' };
}
function cboLab(eng, R, s, ob, cost, c) {
  let rq = 0; try { rq = +J.roundTrip(eng?.cfg || {}, s.m, 0) || 0; } catch { rq = 0; }
  return cboPlan(c, { fam: TECH_BY[s.id]?.fam, rt: s.rt, px: +ob?.bid > 0 ? +ob.bid : +s.e, seen: ob?.tk, atr: tkAtrPct(R.B?.[s.m]?.S), cap: lossCap(eng?.cfg), cost, rq });
}
// 🧪 실시간 모의 비교: 같은 신호에 지금 규칙 vs 새 규칙 (둘 다 실전과 같은 계획·호가 검사 · 안 사면 0)
function cboSeen(eng, g, R, s, now, cost) {
  const c = cboMode(eng.cfg) === 'off' ? null : cboLoad().c[s.id], L = cboLive(eng.cfg, s.id); if (!c && !L) return false;
  const f = cboFeat(eng, R, s, now); // 산 순간 숫자는 신호 때 한 번 (tkTry 도 같은 값)
  if (!c || s.live === false || now - s.at > TK.freshMs || !(s.e > 0) || (isRt(s.id) && !s.rt)) return false;
  const ob = R.ob[s.m]; if (!(+ob?.bid > 0)) return false;
  const o1 = { ...ob, bid: s.e }, one = x => {
    if (x && cboSkip(x, f)) return null;
    const P = livePlan(eng, g, R, s, o1, now, cost, x); if (P.no) return null; let plan = P.plan;
    if (!x && rrLive(eng.cfg)) { const rr = rrPlan(rrOf(plan), { fam: TECH_BY[s.id].fam, rt: 2 * (cost.fee + cost.slip), xs: rrXs(R, s) }); if (rr.skip) return null; if (rr.w) plan = { ...plan, tg: rr.tg }; }
    if (tgMode(eng.cfg) === 'live') { let rq = 0; try { rq = +J.roundTrip(eng.cfg || {}, s.m, 0) || 0; } catch { rq = 0; } const tf = tgFit(plan, { rt: rq || 2 * (cost.fee + cost.slip), min: TK.slMin }); if (tf.act === 'skip') return null; if (tf.act === 'tight') plan = tf.plan; }
    return tkTickNo(s.e, plan, ob.tk) ? null : { plan: { tg: plan.tg, sl: plan.sl, mm: plan.mm }, v: x ? x.v : stOf(g, s.id).v };
  };
  return cboQueue(R, { m: s.m, a: s.at, e: s.e, j0t: s.j0t ?? Math.floor(s.at / 60e3) + 1, id: s.id, cid: c.id, cur: one(L), lab: one(c), xs: rrXs(R, s) }, now);
}
// 🔧 점검 ⑤ 1.5배 판단: 손절 최소 폭으로 넓힌 손절도 '넓힌 손절' (목표 상한 검사)
const rrOf = p => (p?.mw && !p.vw ? { ...p, vw: 1 } : p);
// 🌋 극단 몰림 그림자: 첫 되돌림 신호 (매수 95%↑ · 금액 ×10↑) → 지금(첫 되돌림에 삼) 계획을 짝 대기에 걸어 둠 (두 번째 눌림 판정은 exResolve)
function exSeen(eng, g, R, s, now, cost) {
  if (exMode(eng.cfg) === 'off' || !s.rt || s.ex2 || !exHit(s) || s.live === false || now - s.at > TK.freshMs || !(s.e > 0)) return false;
  const ob = R.ob[s.m]; if (!TECH_BY[s.id]) return false;
  const L = livePlan(eng, g, R, s, { ...(ob || {}), bid: +ob?.bid > 0 ? +ob.bid : s.e }, now, cost); if (L.no) return false;
  return exQueue(R, { m: s.m, id: s.id, a: s.at, t0: Number.isFinite(+s.t0) ? +s.t0 : Math.floor(s.at / 60e3) - 1, line: s.rt.line, i1t: (s.j0t ?? Math.floor(s.at / 60e3)) - 1, e1: s.e, cur: { tg: L.plan.tg, sl: L.plan.sl, mm: L.plan.mm }, tick: tickReal(s.rt.line, ob?.tk), L: exLive(eng.cfg) ? 1 : 0, why: s.why, sv: s.sv, bp: s.bp, fx: s.fx }, now);
}
// 🌋 두 번째 눌림 자리 계획 (그 봉 마감 값 · 되돌림 저가 · 같은 기준선)
function exPlanOf(eng, g, R, q, lo, e, now, cost) {
  const ob = R.ob[q.m] || {}, s = { id: q.id, m: q.m, at: now, e, c: e, rt: { line: q.line, lo } };
  const L = livePlan(eng, g, R, s, { ...ob, bid: e }, now, cost);
  return L.no ? null : L.plan;
}
// 🌋 결정 (한 번): 실전 거르기였으면 두 번째 눌림 신호를 냄 (90초 안 · 그 봉이 막 닫힘) · 없으면 안 삼
function exDecide(eng, R, q, d, now) {
  if (!q.L || !q.flt) return; // 🔧 검토: 실전에서 첫 되돌림을 정말 안 산 신호만 (짝 건 뒤 되돌림·설정이 바뀌어 첫 되돌림에 샀으면 두 번째로 또 사지 않음)
  if (d.k === 'buy' && now - d.j0t * 60e3 <= TK.freshMs) {
    R.sig.push({ id: q.id, m: q.m, at: d.j0t * 60e3, e: d.e, c: d.e, why: `${q.why || ''} → 🌋 두 번째 눌림 확인`, j0t: d.j0t, rt: { line: q.line, lo: d.lo }, ...(q.sv > 0 ? { sv: q.sv } : {}), bp: q.bp, fx: q.fx, ex2: 1 });
    try { eng.log?.(`🌋 ${nm(eng, q.m)}: 두 번째 눌림 확인 → 매수 신호`); } catch { /* 기록만 */ }
  } else if (d.k !== 'buy') {
    try { exEv('s', now); eng.log?.(`🌋 ${nm(eng, q.m)}: 두 번째 눌림 없음 (${d.k === 'fail' ? '기준선 아래 마감' : '15분 지남'}) → 안 삼`); } catch { /* 기록만 */ }
  }
}
function queueSims(g, R, s, j0t, now, cost, o = 0) {
  const pl0 = tuneOf(g, s.id, cost, now), plan = ttPl(s.rt ? tkRtPlan(pl0, s.rt, s.e, R.ob[s.m]?.tk) : pl0, s, R, cost, now), k = tkTickNo(s.e, plan, R.ob[s.m]?.tk) ? 1 : 0; // 📐 v228.111 호가 단위로 실전이 안 살 자리 → 그림자 줄도 성적 제외(k) · 📐 v228.117 되돌림 자리는 그 손절·목표
  if (!o) { try { ttQueue(R, { ...s, j0t }, plan, now); } catch { /* 🎯 v228.121 짝 채점 */ } }
  for (const v of ['A', 'B']) R.sims.push({ id: s.id, v, m: s.m, a: s.at, e: s.e, j0t, plan, p: 0, k, ...(o ? { o: 1 } : {}), ...(s.rt ? { q: 1 } : {}), exp: now + (plan.mm + 30) * 60e3 });
}
// 🎯 v228.121 ①② 목표 가깝게 · 코인 맞춤 (돌파 비교 줄 · 모르는 기술은 그대로)
const ttPl = (plan, s, R, cost, now) => { try { return ttPlanFor(plan, TECH_BY[s.id]?.fam, +s.e || +R.ob[s.m]?.bid, R.ob[s.m]?.tk, R.B[s.m]?.S, cost, now); } catch { return plan; } };
// 목표·손절 맞춤은 기술마다 5분에 한 번만 계산 (그리드 계산이 무거움)
export function tuneOf(g, id, cost, now = Date.now()) {
  const c = (g.tune ||= {})[id]; if (c && now - c.at < 5 * 60e3 && now >= c.at) return c.plan;
  const plan = tkTune(allRows(g), id, cost); g.tune[id] = { at: now, plan }; return plan;
}
// 새 봉 → 열 · 지표 · 처음이면 지난 신호 되짚기 · 새 닫힌 봉이면 봉 기술
export function tkOnBars(eng, g, R, m, bars, now, cost) { return onBars(eng, g, R, m, bars, now, cost); }
function onBars(eng, g, R, m, bars, now, cost) {
  const S = deskCols(bars, 1, now), prev = R.B[m];
  R.B[m] = { bars, at: now, S, P: null };
  if (S.n < TK.warm + 2) return;
  const P = tkPrep(S, prepTf(S, { vw: true })); R.B[m].P = P;
  const i = S.n - 1, coin = m;
  if (!R.seeded.has(m)) { // 지난 봉 되짚기 (과거 · 무게 ×0.5 · 그 자리에서 채점)
    R.seeded.add(m);
    const cd = {};
    for (let k = TK.warm; k < i; k++) for (const x of tkBarAll(P, k)) {
      if (cd[x.id] != null && k - cd[x.id] < TK.sigCoolMs / 60e3) continue; cd[x.id] = k;
      const plan = tuneOf(g, x.id, cost, now);
      const tk = tkTickNo(S.c[k], plan, R.ob[m]?.tk) ? { k: 1 } : {}; // 📐 v228.111
      const brk = isBrk(x.id) && x.line > 0;
      for (const v of ['A', 'B']) { const r = tkSim(S, k + 1, S.c[k], plan, v, cost); if (r) pushRow(g, { i: x.id, v, s: 1, p: 1, a: S.t[k] * 60e3 + 60e3, m: coin.replace(/^KRW-/, ''), ...tk, ...(brk ? { o: 1 } : {}), ...simRow(r) }); } // 📐 v228.117 돌파는 예전(신호 때) 줄 = 비교만
      if (brk) { // 📐 v228.117 되돌림 확인 뒤 산 자리로 채점
        const q = tkRtScan(S, k, x.line, tickReal(S.c[k], R.ob[m]?.tk));
        if (q.k === 'buy' && q.j < i) { const pr = tkRtPlan(plan, { line: x.line, lo: q.lo }, S.c[q.j], R.ob[m]?.tk), tq = tkTickNo(S.c[q.j], pr, R.ob[m]?.tk) ? { k: 1 } : {}; for (const v of ['A', 'B']) { const r = tkSim(S, q.j + 1, S.c[q.j], pr, v, cost); if (r) pushRow(g, { i: x.id, v, s: 1, p: 1, q: 1, a: S.t[q.j] * 60e3 + 60e3, m: coin.replace(/^KRW-/, ''), ...tq, ...simRow(r) }); } }
      }
    }
  }
  if (prev?.S?.n && prev.S.t[prev.S.n - 1] >= S.t[i]) return; // 새 닫힌 봉 없음
  try { ttCfResolve(R, m, S, now, p => ttPl(tuneOf(g, p.id, cost, now), p, R, cost, now)); } catch { /* 🎯 v228.121 ⑤ 확인 봉 */ }
  tkRtResolve(g, R, m, S, now); // 📐 v228.117 걸어 둔 돌파 되돌림 대기 (늦게 받은 봉이어도 결과는 셈)
  const at = (S.t[i] + 1) * 60e3;
  if (now - at > TK.freshMs) return; // 늦게 받은 봉 (다시 켜짐 등) → 실전 신호 아님 (되짚기가 그림자로 셈)
  for (const x of tkBarAll(P, i)) {
    const s = { id: x.id, m, at, e: S.c[i], why: x.why, c: S.c[i], j0t: S.t[i] + 1, sv: P.I.va?.[i] > 0 ? S.v[i] / P.I.va[i] : 0 }; // 📐 v228.121 sv: 신호 봉 거래 배수 (급등 밀림)
    if (isBrk(x.id) && x.line > 0) { tkRtArm(g, R, s, x.line, S.t[i], now, cost); continue; } // 📐 v228.117 돌파 신호 봉에선 안 삼 → 되돌림 대기
    if (!addSig(R, s)) continue;
  }
}
// 📐 v228.117 돌파 신호 → 되돌림 대기 걸기 (신호 쉼 10분 그대로) · 예전(신호 때 삼) 방식은 그림자 비교 줄만
export function tkRtArm(g, R, s, line, t0, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }) {
  const k = `${s.id}|${s.m}`; if (R.cool[k] && s.at - R.cool[k] < TK.sigCoolMs) return false;
  R.cool[k] = s.at;
  (R.pend ||= []).push({ id: s.id, m: s.m, at: s.at, t0, line, why: s.why, e: s.e, ...(s.sv > 0 ? { sv: s.sv } : {}), ...(+s.bp > 0 ? { bp: +s.bp, fx: +s.fx || 0 } : {}), ...(isBook(s.id) ? { bk: 1 } : {}) }); // 🌋 bp·fx: 체결 신호가 센 매수 비율·금액 배수
  queueSims(g, R, s, s.j0t ?? t0 + 1, now, cost, 1);
  return true;
}
// 📐 v228.121 호가 묶음(wall · flow) 신호 → 되돌림 대기 (기준선은 신호 분 봉이 닫히면 그 몸통 가운데 · tkBkRef) · 예전(신호 때 삼)은 그림자 비교만
export function tkBkArm(g, R, s, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }) {
  if (!(s?.e > 0)) return false;
  return tkRtArm(g, R, s, 0, Math.floor(s.at / 60e3), now, cost);
}
// 마지막 닫힌 1분봉 거래 배수 (호가 신호의 급등 판단)
const lossCap = cfg => { let c = NaN; try { c = +lossCapOf(cfg); } catch { c = NaN; } return Number.isFinite(c) && c > 0 ? c : Infinity; };
const svOf = (R, m) => { const P = R.B[m]?.P; if (!P) return 0; const i = P.S.n - 1, a = P.I.va?.[i]; return a > 0 ? P.S.v[i] / a : 0; };
// 걸어 둔 되돌림 대기 하나씩: 성공 → 매수 신호 (그 봉 마감 값 · 되돌림 저가 · 돌파선) · 놓침·실패 → 기록 (📐 카드)
export function tkRtResolve(g, R, m, S, now = Date.now()) {
  const keep = [], out = [];
  for (const p of R.pend || []) {
    if (p.m !== m) { keep.push(p); continue; }
    let i0 = -1; for (let k = S.n - 1; k >= 0 && S.t[k] >= p.t0; k--) if (S.t[k] === p.t0) { i0 = k; break; }
    if (p.bk && i0 < 0 && S.n && S.t[S.n - 1] > p.t0) for (let k = S.n - 1; k >= 0; k--) if (S.t[k] < p.t0) { i0 = k; break; } // 📐 v228.121 신호 분에 거래가 없으면 그 앞 봉
    if (p.bk && !(p.line > 0) && i0 >= 0) p.line = tkBkRef(S, i0); // 📐 v228.121 호가 묶음 기준선: 신호 봉 몸통 가운데
    const late = now > (p.t0 + TB.bars + 3) * 60e3;
    const r = i0 >= 0 && p.line > 0 ? tkRtScan(S, i0, p.line, tickReal(p.line, R.ob[m]?.tk), p.bk ? S.c[i0] : 0) : { k: '' }; // 📐 v228.121 호가 묶음 달아남 = 신호 봉 마감 +0.6%
    const kind = r.k || (late ? 'exp' : '');
    if (!kind) { keep.push(p); continue; }
    (g.rt ||= []).push([p.id, kind, Math.round(p.at / 60e3)]);
    out.push({ ...p, k: kind });
    if (kind === 'buy') R.sig.push({ id: p.id, m, at: (S.t[r.j] + 1) * 60e3, e: S.c[r.j], c: S.c[r.j], why: `${p.why} → ${p.bk ? '신호 봉 가운데' : '돌파선'} 되돌림 확인`, j0t: S.t[r.j] + 1, rt: { line: p.line, lo: r.lo }, ...(p.sv > 0 ? { sv: p.sv } : {}), ...(+p.bp > 0 ? { bp: p.bp, fx: p.fx, t0: p.t0 } : {}) });
  }
  R.pend = keep; if (out.length) g.rtCh = 1;
  return out;
}
const simRow = r => (r.fill ? { f: 1, d: r.d, x: r.x, n: r.n, e: r.e, ad: r.add ? 1 : 0 } : { f: 0 });
function pushRow(g, r) {
  r.h = kstHour(r.a);
  if (r.o) { delete r.o; (r.p ? (g.oldPast ||= []) : (g.old ||= [])).push(r); if (g.oldPast?.length > 1500) g.oldPast.splice(0, g.oldPast.length - 1500); return; } // 📐 v228.117 예전(신호 때 삼) 돌파 비교 줄은 따로 (성적·증명·맞춤엔 안 씀)
  (r.p ? g.past : g.rows).push(r); if (g.past.length > 3000) g.past.splice(0, g.past.length - 3000);
}
function resolveSims(g, R, now, cost) {
  let ch = false; const keep = [];
  for (const q of R.sims) {
    const S = R.B[q.m]?.S; let r = null;
    if (S?.n) { let j0 = -1; for (let k = S.n - 1; k >= 0 && S.t[k] >= q.j0t; k--) j0 = k; r = j0 >= 0 && S.t[j0] === q.j0t ? tkSim(S, j0, q.e, q.plan, q.v, cost) : j0 >= 0 ? { fill: 0 } : null; }
    if (r) { pushRow(g, { i: q.id, v: q.v, s: 1, p: q.p, a: q.a, m: q.m.replace(/^KRW-/, ''), ...(q.k ? { k: 1 } : {}), ...(q.o ? { o: 1 } : {}), ...(q.q ? { q: 1 } : {}), ...simRow(r) }); ch = true; continue; }
    if (now < q.exp) keep.push(q);
  }
  R.sims = keep;
  if ((ch || g.rtCh) && now - (g.at || 0) > 30e3) { g.at = now; g.rtCh = 0; tkSave(g); }
}

// ── 실전 매수 하나 ───────────────────────────────────────────────────────
const nm = (eng, m) => eng.names?.[m] || String(m).slice(4);
export function tkNo(eng, g, R, s, now = Date.now(), soft = null) { // soft: 🚦 v228.258 [] 를 주면 경계 조건은 막지 않고 이유만 담음 (6,000원)
  const T = TECH_BY[s.id], st = stOf(g, s.id), al = !!soft && yaOn(eng.cfg); // 🔁 v228.260 유진 상시 가동
  if (st.off) if (al) soft.push('off3'); else return '3일 꺼짐 (연습만)';
  if (eng.cfg?.mode === 'hand') return '직접 주문 모드';
  if (eng.st?.kill) return '새 매수 멈춤';
  if (eng.btcCrash) return 'BTC 급락 중';
  if (eng.cfg?.coinMode === 'only' && !(eng.cfg.favorites || []).includes(String(s.m).replace(/^KRW-/, ''))) return '⚙ 고른 코인만 모드에서 고른 코인이 아님'; // 🔧 검사: tk: 길은 codeNo 의 엄한 쪽이 아니라 여기서 봄
  { const w = offNo(eng.cfg, s.id); if (w && al) soft.push('off'); else if (w) return w; } // 🛟 v228.204 ①
  const bad = tkBadHours(allRows(g), s.id, st.v); if (bad.includes(kstHour(now))) if (soft) soft.push('hour'); else return `이 기술은 지금 시간(${kstHour(now)}시) 성적이 나빠 쉼`;
  const ob = R.ob[s.m]; if (!ob || now - ob.at > 120e3) return '호가 모름'; if (soft && ob.sp > TK.spMax && ob.sp < TT.spMax) soft.push('spread'); else if (ob.sp > TK.spMax) return `호가 차이 ${ob.sp.toFixed(2)}% > ${TK.spMax}%`;
  const open = (eng.openAll?.() || eng.st?.positions || []).filter(p => tkIdOf(p.via));
  const hps = eng.openAll?.() || eng.st?.positions || [], held = new Set(hps.map(p => p.market).filter(m => laneHeld(hps, m, tkVia(s.id), eng.cfg?.mode)?.no)); // 🤝 v228.225 회의·하준만 가진 코인은 안 막음
  const dy = eng.st?.day || {}, day = { n: +dy.tkN || 0, by: dy.tkBy || {} };
  const go = { id: s.id, m: s.m, now, open, day, famAt: R.famAt, coinAt: ybCool(eng, s.m, J.trades(), now) /* 🚀 v228.220 쿨다운 예외 */ ? {} : coolAt(R.coinAt, J.trades(), s.m, now, TK.coinCoolMs) /* 🛟 v228.204 ② 다시 켜도 유지 */, held }, gn = tkGuardNo(al ? { ...go, famAt: {}, coinAt: slRestOn(eng.cfg) ? go.coinAt : {} /* 😴 v228.268 */ } : go); if (gn) return gn; if (al && tkGuardNo(go)) soft.push('cool');
  try { if (eng.st?.upBlock?.[s.m] > now) return '업비트 유의·거래지원 종료 공지'; } catch { /* 그대로 */ }
  try { const w = eng.deskWarnNo?.(s.m, now); if (w) return w; } catch { /* 그대로 */ }
  try { const w = eng.macroBlock?.(now); if (w) return w; } catch { /* 그대로 */ }
  try { const w = eng.hourPaused?.(now); if (w) return w; } catch { /* 그대로 */ }
  try { const w = eng.deskRestNo?.(J.trades(), s.m, now); if (w && al) soft.push('rest'); else if (w) return w; } catch { /* 그대로 */ }
  { const w = surgeNo(eng.cfg, R, s, now); if (w && soft) soft.push('surge'); else if (w) return w; } // 🚀 v228.205 급등 추격 막기 (맨 끝: 다른 이유가 없을 때만 셈)
  return T ? '' : '모르는 기술';
}
// 모의: 지정가 T초 뒤 최근 체결에 건 값 아래 거래가 찍혔어야 사짐 (보수적 · 체결 1번 조회)
export async function tkPaperFill(eng, m, bid, t0, T = TK.makerT, sleep = ms => new Promise(r => setTimeout(r, ms))) {
  await sleep(T * 1e3);
  try { const ts = (await eng.api.ticks(m, 100)) || []; return ts.some(k => +k.timestamp >= t0 && +k.trade_price > 0 && +k.trade_price < bid); } catch { return false; }
}
export async function tkTry(eng, g, R, s, now = Date.now()) {
  if (typeof eng.codeBuy !== 'function') return null;
  try { await eng.deskWarnLoad?.(now); } catch { /* 유의 목록 */ }
  const sm = ttOn(eng.cfg) ? [] : null, no = tkNo(eng, g, R, s, now, sm), T = TECH_BY[s.id], ya = !!sm && yaOn(eng.cfg); // 🔁 v228.260
  if (no) { R.why = { ...(R.why || {}), [s.id]: no }; return { no }; }
  if (isRt(s.id) && !s.rt) { const w = isBook(s.id) ? '호가·체결 신호 때는 안 삼 (되돌림 확인 뒤)' : '돌파는 신호 봉에서 안 삼 (되돌림 확인 뒤)'; /* 📐 v228.121 호가 묶음도 */ R.why = { ...(R.why || {}), [s.id]: w }; return { no: w }; } // 📐 v228.117
  if (s.rt && !(+R.ob[s.m]?.bid > s.rt.line * TB.failK && !(+s.rt.lo > +R.ob[s.m].bid))) { const w = '되돌림 뒤 값이 돌파선·되돌림 저가 아래로 내려감'; R.why = { ...(R.why || {}), [s.id]: w }; return { no: w }; } // 📐 검토: 확인 봉 뒤 무너진 자리는 안 삼 (손절선이 이미 지난 값)
  { const w = ttNo(s, R.ob[s.m]); if (w) { R.why = { ...(R.why || {}), [s.id]: w }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: ${w}`); } catch { /* 기록만 */ } return { no: w }; } } // 🎯 v228.121 ⑤
  if (exHit(s) && !s.ex2 && exLive(eng.cfg)) { // 🌋 증명된 뒤: 극단 몰림(매수 95%↑ · 금액 ×10↑) 첫 되돌림은 안 삼 → 두 번째 눌림 기다림 (exResolve 가 다시 냄)
    const w = exKo(s, nm(eng, s.m)); R.why = { ...(R.why || {}), [s.id]: w };
    for (const q of R.exq || []) if (q.m === s.m && q.a === s.at && !q.dec) q.flt = 1; // 이 신호를 실전에서 걸렀음 → 두 번째 눌림 신호를 낼 수 있음 (exDecide)
    try { exEv('f', now); eng.ui?.say?.('DESK', w); eng.log?.(w); } catch { /* 말만 */ }
    return { no: 'exh', why: w };
  }
  // 📐 v228.117 되돌림 자리 손절 · 목표 상한 → 📐 v228.121 흔들림 검사 (손절 < 1분 ATR × 2 → 넓히고 크기 줄임 · 한도 넘으면 'vol') → 🛑 손절 최소 폭 (왕복 × 2 · 'mw')
  const LP = livePlan(eng, g, R, s, R.ob[s.m], now, tkCost(eng.cfg)), vp = LP.vp, msK = LP.ms?.w ? LP.ms.k : 1, lab = LP.lab || null;
  let plan = LP.plan;
  if (lab) { const w = cboSkip(lab, cboFeat(eng, R, s, now)); if (w) { const t = `🧪 새 규칙: ${w}`; R.why = { ...(R.why || {}), [s.id]: t }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: 안 삼 (${t})`); } catch { /* 기록만 */ } return { no: 'cbo', why: t }; } }
  if (LP.kind === 'mw') {
    R.why = { ...(R.why || {}), [s.id]: LP.no }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: 안 삼 (${LP.no})`); } catch { /* 기록만 */ }
    return { no: 'mw', why: LP.no };
  }
  if (vp.no) {
    const d = eng.st?.day; if (d) { d.tkVol = (+d.tkVol || 0) + 1; d.tkVolBy = { ...(d.tkVolBy || {}), [s.id]: (+d.tkVolBy?.[s.id] || 0) + 1 }; }
    R.why = { ...(R.why || {}), [s.id]: vp.no }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: 안 삼 (${vp.no})`); } catch { /* 기록만 */ }
    return { no: 'vol', why: vp.no };
  }
  let rrW = 0; if (!lab && rrLive(eng.cfg)) { // 🔧 점검 ⑤ 증명된 뒤: 비용 뺀 목표 ≥ 손절 × 1.5 (모자라면 목표 넓힘 · 상한 넘거나 넓힌 손절 > 목표 상한이면 안 삼)
    const c0 = tkCost(eng.cfg), rr = rrPlan(rrOf(plan), { fam: T?.fam, rt: 2 * (c0.fee + c0.slip), xs: rrXs(R, s) });
    if (rr.skip && ya) sm.push('tgsl'); else if (rr.skip) { const w = `📐 목표 1.5배: ${rr.skip}`; R.why = { ...(R.why || {}), [s.id]: w }; try { rrEv('s', now); eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: 안 삼 (${w})`); } catch { /* 기록만 */ } return { no: 'rr', why: w }; }
    if (rr.w) { plan = { ...plan, tg: rr.tg }; rrW = 1; }
  }
  if (tgMode(eng.cfg) === 'live') { // 🎯 v228.x 목표 ≥ 손절 (대표님 결정 3): 목표 < 손절이면 손절을 max(목표, 왕복×2, 0.5%) 로 좁힘 (원래보다 좁을 때만) · 안 되면 안 삼
    let rq = 0; try { rq = +J.roundTrip(eng.cfg || {}, s.m, 0); } catch { rq = 0; } const c1 = tkCost(eng.cfg); if (!(fin(rq) && rq > 0)) rq = 2 * (c1.fee + c1.slip);
    const tf = tgFit(plan, { rt: rq, min: TK.slMin });
    if (tf.act === 'skip' && ya) sm.push('tgsl'); else if (tf.act === 'skip') {
      R.why = { ...(R.why || {}), [s.id]: tf.why };
      try { tgCount(1, now); tgQueue(R, { m: s.m, a: now, e: +R.ob[s.m]?.bid || s.e, j0t: Math.floor(now / 60e3) + 1, plan: { tg: plan.tg, sl: plan.sl, mm: plan.mm } }, now); eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: 안 삼 (${tf.why})`); eng.ui?.say?.('DESK', `🎯 유진 · 📐 ${T?.ko || s.id} ${nm(eng, s.m)}: ${tf.why}`); } catch { /* 기록만 */ }
      return { no: 'tgsl', why: tf.why };
    }
    if (tf.act === 'tight') { plan = tf.plan; try { tgCount(0, now); } catch { /* 셈만 */ } }
  }
  { // 📐 v228.111 호가 단위: 한 칸 > 0.1% 코인 · 손절·목표가 호가 3칸 안 되는 자리는 안 삼 ('tick' · 오늘 센 수는 📐 카드에)
    const tn = tkTickNo(R.ob[s.m].bid, plan, R.ob[s.m].tk);
    if (tn && ya) sm.push('tick'); else if (tn) {
      const d = eng.st?.day; if (d) { d.tkTick = (+d.tkTick || 0) + 1; d.tkTickBy = { ...(d.tkTickBy || {}), [s.id]: (+d.tkTickBy?.[s.id] || 0) + 1 }; }
      R.why = { ...(R.why || {}), [s.id]: tn }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${nm(eng, s.m)}: 안 삼 (${tn})`); } catch { /* 기록만 */ }
      return { no: 'tick', why: tn };
    }
  }
  const cx = ybResting(R, J.trades(), s.m, now); // 🚀 v228.220 손절 뒤 쉬는 중인데 예외로 온 신호 → 첫 단계 ×0.25 로
  const st = cx ? { ...stOf(g, s.id), lv: 0 } : stOf(g, s.id), v = lab ? lab.v : st.v, ob = R.ob[s.m], name = nm(eng, s.m), cs = tkCost(eng.cfg), rtc = 2 * (cs.fee + cs.slip), swg = hourSwing(R.B?.[s.m]);
  // 📐 v228.117 실제 밀림: 이 코인 손절 체결이 손절선보다 아래로 밀린 EWMA → 크기 줄임 (손절은 안 넓힘) · 얇은 호가면 안 삼 ('thin')
  //  📐 v228.121 급등(신호 봉 거래 ×5↑) → 예상 밀림 max(기록, 0.25%) (크기만) · 흔들림으로 넓힌 손절은 크기 × vp.k (codeBuy 엔 원래 손절을 넘겨 크기 계산이 두 번 줄이지 않게 · 실제 손절선은 extra 가 넓힌 값)
  const hk = halfK(eng, J.trades(), st.lv, !!(cx || lab)); // ⬆ v228.256 첫 단계 ×0.25 → ×0.5 (성적 나쁘면 1)
  const cbx = lab ? { cb: false, with: [], k: 1 } : twBuyK(R, s, T.fam), lbK = lab ? cboK(s.id) : 1; // 🧪 새 규칙은 절반부터 (겹침 키우기 없음)
  // 🎯 겹침: 다른 묶음 기술 2분 안 같은 코인 → 증명 뒤 ×1.5 (다른 키움과 합쳐 ×1.5 까지)
  // 🏁 v228.209 ⑤ 집중 밖·많이 출렁이는 코인 ×0.5 · ② 목표·손절 ×1.25 (금액 ×0.8 → 잃는 돈 그대로 · 한도 넘거나 최소 주문 밑이 되면 예전 폭)
  const sl0 = +plan.sl0 > 0 ? +plan.sl0 : plan.sl, fw = { k: 1, wd: null, fo: 1 };
  try {
    const e0 = tkEst(eng, { ...plan, sl: sl0 }, tkK(st) * hk * (v === 'B' ? TK.half : 1) * vp.k * msK * cbx.k * lbK * slipK(plan.sl, tkSurgeSlip(slipOf(slipLoad(), s.m), s.sv), rtc), rtc);
    fw.fo = fw.k = focusK(focusNow(eng, J.trades(), R.U, now), s.m, swg, e0);
    if (!lab && !wideCheck(eng, J.trades()) && wideOn(eng.cfg)) { const w = widen(plan.tg, plan.sl, lossCap(eng.cfg)); if (w && !(e0 * fw.k * w.k < 5500)) { fw.wd = { tg: plan.tg, sl: plan.sl }; fw.k *= w.k; plan = { ...plan, tg: w.tg, sl: w.sl }; } }
  } catch { /* 예전 크기·폭 */ }
  const sd = slipLoad(), xs0 = slipOf(sd, s.m), xs = tkSurgeSlip(xs0, s.sv), sk0 = tkK(st) * hk * (v === 'B' ? TK.half : 1) * vp.k * msK * cbx.k * lbK * fw.k, sizeK = Math.round(sk0 * slipK(plan.sl, xs, rtc) * 1e6) / 1e6;
  { const th = thinNo(ob.bd, Math.min(sm?.length ? TT.krw : Infinity, tkEst(eng, { ...plan, sl: sl0 }, sk0, rtc)), slipOwn(sd, s.m) ? xs0 : 0); if (th && ya && ob.bd >= 2 * TT.krw) sm.push('thin'); /* 매수 잔량이 내 주문 2배도 안 되면 못 팔 수 있어 안 삼 */ else if (th) {
    const d = eng.st?.day; if (d) { d.tkThin = (+d.tkThin || 0) + 1; d.tkThinBy = { ...(d.tkThinBy || {}), [s.id]: (+d.tkThinBy?.[s.id] || 0) + 1 }; }
    R.why = { ...(R.why || {}), [s.id]: th }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${name}: 안 삼 (${th})`); } catch { /* 기록만 */ }
    return { no: 'thin', why: th };
  } }
  { let cn = ''; try { cn = eng.codeNo?.(s.m, now, tkVia(s.id)) || ''; } catch (e) { cn = `확인 실패: ${e?.message || e}`; } if (cn) { R.why = { ...(R.why || {}), [s.id]: cn }; return { no: cn }; } } // 🔧 검사: 못 살 때 '매수 걸기' 말 안 함
  if (ya) for (const k of yaSoft(eng, s.m, tkVia(s.id), now)) if (!sm.includes(k)) sm.push(k); // 🔁 손절 뒤 쉼 · 진짜 하락
  const yfg = await yfGate(eng, s.m, J.trades(), now).catch(() => (eng.cfg?.tkFlow55 === 'on' ? { no: '관문 확인 실패' } : { no: '' })); // 🏁 v228.209 ①④
  if (yfg.no && sm && (ya || (yfg.k && yfg.k !== 'black'))) sm.push(yfg.k || 'unk'); // 🚦🔁
  else if (yfg.no) { R.why = { ...(R.why || {}), [s.id]: yfg.no }; try { eng.log?.(`📐 ${T?.ko || s.id} · ${name}: 안 삼 (${yfg.no})`); } catch { /* 기록만 */ } return { no: yfg.no }; }
  const tt = sm?.length ? sm.join(',') : ''; if (tt) { try { eng.log?.(`📐 ${T?.ko || s.id} · ${name}: 🚦 ${ttKo(tt)} → 막지 않고 6,000원`); } catch { /* 기록만 */ } }
  const bid = ob.bid, paper = !eng.broker?.live, t0 = Date.now(), tkT = tickReal(ob.bid, ob.tk), inside = ob.ask - ob.bid > 2 * tkT;
  // 💱 v228.133 지정가 먼저 (증명된 뒤 · 되돌림·지지·호가·다른 시장만): ⚙ 초 · 안 사지면 안 삼 · 조금 사지면 산 만큼만 · 시장가로 안 쫓음
  let mkOn = false; try { mkOn = mkUse(eng.cfg, T.fam) && !mkCur() && eng.cfg?.limitBuy !== false; } catch { mkOn = false; } // ⚙ 지정가 먼저 매수 끔이면 예전 (지정가를 안 거니 다 못 삼이 됨)
  const mkT = mkOn ? mkSec(eng.cfg) : TK.makerT, mkP = mkOn ? mkPrice(bid, ob.ask, tkT) : null;
  const slTx = Math.round(plan.sl * 1e3) / 1e3; // 🛑 손절 최소 폭은 호가 칸에 맞춘 값 (말은 소수 셋째 자리)
  const xsKo = (xs > 0 ? ` · ${xs > xs0 ? '급등 ' : ''}예상 밀림 ${xs}% → 크기 ×${Math.round(slipK(plan.sl, xs, rtc) * 100) / 100}` : '') + (plan.vw ? ` · 흔들림 ${vp.atr}% → 손절 −${sl0}→−${slTx}% · 크기 ×${Math.round(vp.k * 100) / 100}` : '') + (plan.mw ? ` · 🛑 손절 최소 폭 −${slTx}% (왕복 × 2) · 크기 ×${Math.round(msK * 100) / 100}` : '') + (fw.wd ? ' · ↔ 폭 ×1.25·금액 ×0.8' : '') + (fw.fo < 1 ? ` · 집중 밖 ×${Math.round(fw.fo * 100) / 100}` : '') + (plan.tgs ? ` · 🎯 목표≥손절: 손절 −${Math.round(plan.tgs * 100) / 100}→−${slTx}%` : '');
  const mg = mgIds(R, s, eng.cfg), mgN = mg.length, msK0 = mgKrw(mgN, { bd: ob.bd, ad: ob.depth, k: RE.depthK }); // 🔗 v228.263 겹친 신호 → 한 주문 9,000·12,000원
  let k0 = null; const ttg = lab ? { lb: lab.id } : ttTag(now); // 🧪 lb: 새 규칙으로 산 보유 → 그 손절·목표·시간으로만 팖
  // 🎯 v228.121 산 때 켜진 항목 (시간 끝 판단)
  const tr = Math.round(Math.max(0.25, plan.sl * 0.7) * 100) / 100;
  const onBuy = () => {
    const d = eng.st.day; d.tkN = (+d.tkN || 0) + 1; d.tkBy = { ...(d.tkBy || {}), [s.id]: (+d.tkBy?.[s.id] || 0) + 1 };
    if (plan.vw) d.tkVw = (+d.tkVw || 0) + 1; // 📐 v228.121 오늘 흔들림으로 손절 넓혀 삼
    if (plan.mw) d.tkMw = (+d.tkMw || 0) + 1; // 🛑 오늘 손절 최소 폭으로 넓혀 삼
    const fk = `${T.fam}|${s.m}`, f0 = R.famAt[fk]; R.famAt[fk] = now;
    return () => { if (plan.vw && d.tkVw > 0) d.tkVw -= 1; if (plan.mw && d.tkMw > 0) d.tkMw -= 1; d.tkN = Math.max(0, (+d.tkN || 0) - 1); if (d.tkBy?.[s.id] > 0) d.tkBy[s.id] -= 1; if (f0 == null) delete R.famAt[fk]; else R.famAt[fk] = f0; };
  };
  try { eng.ui?.deskSig?.(s.m); eng.ui?.say?.('DESK', `🎯 유진 · 📐 ${T.ko} → ${name} ${mkOn ? `💱 지정가 ${mkT}초만` : '지정가'} 매수 걸기 (${lab ? `🧪 새 규칙 ×${lbK} · ` : ''}${hk > 1 ? '×0.5' : tkStepKo(st)}${mgN > 1 ? ` · 🔗 신호 ${mgN}개 겹침(${mg.map(id => TECH_BY[id]?.ko || id).join('+')}) ${msK0.toLocaleString()}원${tt ? '' : '↑'}` : tt ? ' · 🚦 6,000원' : ''}${v === 'B' && !tt && !nightSmall(eng.cfg, tkVia(s.id), now) ? ' · 반 먼저' : ''} · 목표 +${plan.tg}% · 손절 −${slTx}% · ${plan.mm}분${xsKo} · ${s.why})`); } catch { /* 화면·말 */ }
  if (mkOn) mkBegin(eng, { m: s.m, p: mkP?.p || bid, ask: ob.ask });
  s.od = 1; const dup = mgDup(R, s, now); let r = null; const fp = flowProbe(eng, s.m, undefined, swg, yfg.b); // 🛟 v228.204 ④ 기록만 (안 기다림)
  try { r = await eng.codeBuy({
    m: s.m, name, px: bid, last: s.c || bid, yf: 1, ...(mg.length > 1 ? { ms: mgTag(mgN), msK: msK0 } : {}), ...(dup ? { dup: 1 } : {}), ...(tt ? { sm: 1, ai: { tt } } : {}), ...(lab ? { lab: 1 } : {}), stopPct: sl0, targetPct: plan.tg, sizeK, /* 📐 v228.121 크기 계산은 원래 손절 (넓힌 몫은 sizeK 에 이미) */ via: tkVia(s.id), tag: '📐', who: 'DESK', scalp: false, noUp: 1, ...(v === 'B' ? { splitX: 1 / TK.half } : {}), slAct: plan.sl, /* 🔧 점검 검토: 마지막 한도는 나머지 반 포함 · 실제(넓힌) 손절로 */ ...(cbx.k > 1 ? { upK: cbx.k } : {}), /* 🧭 v228.128 겹침으로 이미 키움 → 유진 ⬆ 키우기와 합쳐 ×1.5 까지 */ /* 🔧 검사: 🧱 벽 손절로 크기를 키우지 않음 (×0.25 · 나눠 사기 몫 그대로) */
    depth: ob.depth || undefined, spread: ob.sp, maxMove: TK.maxMove, tick: ob.tk || undefined,
    maker: mkOn ? { T: mkT, skip: true, inside: !!mkP?.inside, yj: 1, ...(paper ? { paperFill: () => mkPaperFill(eng, s.m, mkP?.p || bid, mkP?.inside, t0, mkT) } : {}) } : { T: TK.makerT, skip: true, inside, ...(paper ? { paperFill: () => tkPaperFill(eng, s.m, bid, t0) } : {}) },
    thesis: `${TK.lane} · ${T.ko}${xs > 0 ? ` · 예상 밀림 ${xs}%` : ''}${plan.vw ? ` · 흔들림 손절 −${slTx}%` : ''}${plan.mw && !plan.vw ? ` · 손절 최소 폭 −${slTx}%` : ''}: ${s.why}`, // 📐 v228.117 예상 밀림은 이유 앞쪽에 (🧯 하람 시간표 '이유' 80자 안에 보임 · labhr.js 는 안 바꿈)
    extra: (f = {}) => { if (k0 == null) k0 = +f.cost || 0; const e0 = +f.avg > 0 ? +f.avg : bid; return { stop: e0 * (1 - plan.sl / 100), initStop: e0 * (1 - plan.sl / 100), target: e0 * (1 + plan.tg / 100), /* 기술 계획 그대로 (스윙 크기 계산의 손절 0.6%↑·목표 1.5R 대신) */ tk: { id: s.id, fam: T.fam, v, mm: plan.mm, ss: v === 'B' ? 1 : 0, tr, at: TK.splitAt, e0, k: Math.round(v === 'B' ? 2 * k0 : k0), lv: st.lv, ...(hk > 1 && !tt ? { h5: 1 } : {}), tkT, ...(xs > 0 ? { xs } : {}), ...(xs > xs0 ? { sx: 1 } : {}), ...(plan.vw ? { vw: sl0 } : {}), ...(plan.mw ? { mw: sl0 } : {}), ...(s.ex2 ? { ex: 1 } : {}), ...(s.rt ? { rt: 1 } : {}), ...(lab ? {} : twTk(T.fam, cbx, R.B[s.m]?.S, rtc)), ...ttg, ...(s.cf ? { cf: 1 } : {}), ...(rrW ? { rr: 1 } : {}) } }; }, // 📐 v228.111 tkT: 산 때 호가 단위(원) · 📐 v228.117 xs: 예상 밀림 % · rt: 되돌림 확인 뒤 삼
  }, now, onBuy); }
  finally {
    const cur = mkOn ? mkCur() : null, vol = cur?.vol || 0; if (mkOn) mkEndCur();
    try { // 💱 v228.133 실전 줄 · 👥 성적표 칸 (미체결 · 실제 슬리피지) · 못 삼이면 달아났나 (지금 값 > 건 값 +0.3%)
      let run = 0; if (r?.miss) { let px = +eng.prices?.[s.m] || 0; try { const [o] = (await eng.api.orderbook?.(s.m)) || []; const a = +o?.orderbook_units?.[0]?.bid_price; if (a > 0) px = a; } catch { /* 시세로 */ } run = px > 0 && px > (mkP?.p || bid) * (1 + MK.run / 100) ? 1 : 0; }
      const x = mkAfter({ r, via: tkVia(s.id), px: bid, ask: ob.ask, plan: { tg: plan.tg, sl: plan.sl, mm: plan.mm }, j0t: Math.floor(Date.now() / 60e3) + 1, live: mkOn, m: s.m, id: s.id, run, vol, T: mkT, slip: cs.slip, md: eng.cfg?.mode });
      if (mkOn && r?.miss) eng.ui?.say?.('DESK', `💱 ${T.ko} · ${name}: 지정가 ${mkT}초에 안 사져 취소 확인 → ${run ? '못 삼·달아남 (+0.3%↑)' : '못 삼'} (시장가로 안 쫓음)`);
      else if (mkOn && x?.kind === 3) eng.ui?.say?.('DESK', `💱 ${T.ko} · ${name}: 지정가 조금 사짐 (${Math.round(x.q * 100)}%) → 산 만큼만 보유 (남은 돈은 안 쫓음)`);
    } catch { /* 기록만 */ }
  }
  if (r?.pos) ybMark(eng, r.pos.id, cx ? 'cool' : hk > 1 ? 's1' : `s${Math.min(2, Math.max(0, +st.lv || 0))}`, s.m); // 📒 v228.220
  if (r?.pos) { try { fp.mark(r.pos.id, ob.bd / ((+r.krw || +r.pos.cost || 0) * (v === 'B' ? 2 : 1))); if (hk > 1 && !tt) markHalf(r.pos.id); if (fw.wd) markWide(r.pos.id, fw.wd.tg, fw.wd.sl); } catch { /* 기록만 */ } twBought(R, s.m); if (!lab) twOpen(eng, R, r.pos, now); if (rrW) { try { rrEv('w', now); } catch { /* 셈만 */ } } if (s.ex2) { try { exEv('b', now); } catch { /* 셈만 */ } } }
  if (r?.pos) { try { eng.ui?.say?.('DESK', `🎯 유진 · 📐 ${T.ko} ${name}${cbx.cb ? ` · 🤝 겹침(${cbx.with.map(id => TECH_BY[id]?.ko || id).join('·')})${cbx.k > 1 ? ` ×${cbx.k}` : ''}` : ''}: 지정가 체결 ${Math.round(+r.krw || 0).toLocaleString()}원 → 목표 +${plan.tg}% · 손절 −${slTx}%${v === 'B' && !r.pos.tk?.adNo ? ' · 오르면 1~3분 안에 나머지 반' : ''}`); } catch { /* 말만 */ } }
  if (r?.miss) { pushRow(g, { i: s.id, v, s: 0, p: 0, f: 0, a: now, m: s.m.replace(/^KRW-/, '') }); tkSave(g); if (!mkOn) { try { eng.ui?.say?.('DESK', `📐 ${T.ko} · ${name}: 지정가 ${TK.makerT}초에 안 사져 취소 (미체결)`); } catch { /* 말만 */ } } }
  if (r?.no && !r.miss) R.why = { ...(R.why || {}), [s.id]: r.no };
  return r || null;
}

// 📐 v228.117 실전 계획: 맞춤 → (되돌림이면 그 자리 손절) → 목표 상한 · 호가 3칸↑
export function tkPlanOf(g, s, ob, cost, now = Date.now(), S = null) {
  const pl0 = tuneOf(g, s.id, cost, now), px = +ob?.bid > 0 ? +ob.bid : +s.e;
  const pl = s.rt ? tkRtPlan(pl0, s.rt, px, ob?.tk) : pl0;
  const p1 = { ...pl, tg: tkTgCap(pl.tg, pl.sl, px, ob?.tk) };
  try { return ttPlanFor(p1, TECH_BY[s.id]?.fam, px, ob?.tk, S, cost, now); } catch { return p1; } // 🎯 v228.121 ①② 목표 가깝게 · 코인 맞춤 (예전 '손절 × 2' 바닥 대신)
}
// 살 금액 어림 (얇은 호가 비교용): 평소 크기(손실 한도 ÷ (손절 + 왕복) · 한 종목 한도) × 기술 몫
export function tkEst(eng, plan, k, rt) {
  const c = eng?.cfg || {}; let eq = 0; try { eq = +eng?.equity?.() || 0; } catch { eq = 0; } if (!(eq > 0)) eq = +c.capitalKRW || 0;
  if (!(eq > 0) || !(plan?.sl > 0)) return 0;
  const byRisk = eq * (+c.riskPerTradePct || 0) / 100 / ((plan.sl + rt) / 100), byCap = eq * (+c.maxPositionPct || 100) / 100;
  return Math.floor(Math.min(byRisk > 0 ? byRisk : byCap, byCap) * k);
}

// ── (B) 나눠 사기 나머지 반 ─────────────────────────────────────────────
export function tkAddNo(pos, px, S, now = Date.now()) {
  const k = pos?.tk; if (!k || k.v !== 'B' || k.ad || k.adNo) return 'skip';
  const age = now - pos.openedAt; if (age > TK.addMaxMs) return 'late';
  if (age < TK.addMinMs) return 'wait';
  if (pos.partialDone || pos.closedWhy) return 'skip';
  const e0 = +k.e0 > 0 ? +k.e0 : pos.entry;
  if (!(px >= e0 * (1 + TK.addUp / 100))) return 'wait'; // 산 값 아래(물타기)는 절대 안 삼 · +0.15%↑ 일 때만
  if (!(px > pos.stop)) return 'wait';
  if (!S?.n) return 'wait';
  const i = S.n - 1, t0 = Math.floor(pos.openedAt / 60e3);
  if (!(S.t[i] >= t0 && S.c[i] > S.o[i] && S.c[i] >= e0)) return 'wait'; // 산 뒤 닫힌 1분봉이 양봉
  return '';
}
async function tkAdds(eng, R, now) {
  for (const pos of (eng.st?.positions || []).filter(p => isTkPos(p) && p.tk.v === 'B' && !p.tk.ad && !p.tk.adNo)) {
    const w = tkAddNo(pos, +eng.prices?.[pos.market], R.B[pos.market]?.S, now);
    if (w === 'late' || w === 'skip') { pos.tk.adNo = 1; eng.save?.(); continue; }
    if (w) continue;
    await tkAddOne(eng, pos, now); return;
  }
}
export async function tkAddOne(eng, pos, now = Date.now()) {
  if (eng.codeIn || eng.csIn || eng.fastIn || eng.clIn || eng.buyN > 0 || eng.closing?.has?.(pos.id) || (pos.tl && (pos.tl.fin || +pos.tl.pv > 0))) return null; // 📐 v228.111 걸린 목표 지정가는 broker.buy 앞(buyGuard)이 먼저 취소 · 이미 일부 팔렸으면 안 더 삼
  let krw = Math.floor(+pos.tk.k - (+pos.origCost || +pos.cost));
  try { const rm = typeof eng.lotRoom === 'function' ? eng.lotRoom(pos) : Infinity; if (fin(rm)) krw = Math.min(krw, Math.floor(rm)); } catch { /* 한도 모르면 그대로 (codeBuy 가 합친 금액으로 이미 봄) */ } // 🔧 점검 검토: 나머지 반도 한 코인 한도 안 (그사이 다른 코드 몫·자본 줄어듦)
  if (!(krw >= 5000)) { pos.tk.adNo = 1; eng.save?.(); return null; }
  const ln = lastNoOf(eng, pos.market, 'codeIn', pos, true); if (ln) return null; // 🔧 점검: 나머지 반은 같은 매수 (하루 횟수 +1 로 안 봄)
  const px = +eng.prices?.[pos.market], name = pos.name || nm(eng, pos.market), T = TECH_BY[pos.tk.id];
  eng.codeIn = pos.market;
  const lock = fn => (typeof eng.buyLock === 'function' ? eng.buyLock(fn) : fn());
  try {
    return await lock(async () => {
      const cash = await eng.broker.cashKRW(eng.st); if (!(cash * 0.995 >= krw)) { pos.tk.adNo = 1; return null; }
      pos.tk.ad = 1; pos.adding = true; eng.save?.(); // 결과를 몰라도 다시 안 삼
      // 🔧 점검: 나머지 반은 새 매수가 아님 → 오늘 매수 횟수 안 셈 (회의 선발대 채우기와 같음)
      let f;
      try { f = await eng.broker.buy(eng.st, pos.market, krw, px, { posId: pos.id, stopPct: +((1 - pos.stop / pos.entry) * 100).toFixed(2), targetPct: +((pos.target / pos.entry - 1) * 100).toFixed(2), scalp: false, name, via: pos.via, maxMove: Math.min(TK.maxMove, TK.addUp), noUp: 1 }); } // 🔧 검사: 기다린 사이 −0.15% 넘게 빠지면 안 삼 (첫 체결가 아래로 안 삼)
      catch (e) { if (e?.nofill) { pos.tk.ad = 0; pos.tk.adNo = 1; } throw e; }
      finally { delete pos.adding; eng.save?.(); }
      const cur = eng.st.positions.find(p => p.id === pos.id);
      if (!cur) { eng.orphanBuy?.(pos, f, +((1 - pos.stop / pos.entry) * 100).toFixed(2), +((pos.target / pos.entry - 1) * 100).toFixed(2)); eng.save?.(); return null; }
      const qty = cur.qty + f.qty;
      Object.assign(cur, { entry: (cur.entry * cur.qty + f.avg * f.qty) / qty, qty, cost: cur.cost + f.cost, origCost: (cur.origCost || cur.cost) + f.cost, origQty: (cur.origQty || cur.qty) + f.qty }); // 손절선·목표가는 처음 값 그대로
      cur.tk = { ...cur.tk, ad: 1, adPx: f.avg }; cur.tlAt = 0; // 📐 v228.111 걸린 목표 지정가(buyGuard 가 취소함)를 늘어난 양으로 바로 다시 걺
      eng.save?.();
      try { eng.ui?.say?.('DESK', `🎯 유진 · 📐 ${T?.ko || ''} ${name}: 올라가는 게 확인돼 나머지 반 ${Math.round(f.cost).toLocaleString()}원 더 삼 (손절선 그대로 · 산 값 아래론 안 삼)`); eng.ui?.deskSig?.(pos.market); } catch { /* 말만 */ }
      return cur;
    });
  } catch (e) { eng.log?.(`📐 나머지 반 매수 실패: ${e?.message || e}`); return null; }
  finally { eng.codeIn = null; }
}

// ── 상태 판단 (5분마다) ────────────────────────────────────────────────
export function tkJudgeAll(eng, g = tkLoad(), now = Date.now()) {
  let ch = false;
  try { if (tkMarkTick(g.rows, J.trades()) > 0) ch = true; } catch { /* 📐 v228.111 호가 단위 손해 줄 표시 (일지 못 읽으면 다음에) */ }
  try { tkSlipScan(); } catch { /* 📐 v228.117 실제 밀림 (다음에) */ }
  const rows = allRows(g);
  for (const T of TECH) {
    const { st, ev } = tkJudge(g.st[T.id], rows, T.id, now, (id, P) => { try { return refOk(`tk:${id}`, { rows: P.rows.map(r => ({ k: `${r.m}|${r.a}`, v: r.d, at: r.a, m: r.m })), t: P.t, n: P.n }, { now, ko: `📐 ${T.ko}`.slice(0, 24) }); } catch { return true; } });
    if (JSON.stringify(st) !== JSON.stringify(g.st[T.id] || null)) { g.st[T.id] = st; ch = true; }
    for (const e of ev) {
      const line = `📐 ${T.ko}: ${e.kind === 'off' ? '3일 끔 (연습만 계속)' : e.kind === 'on' ? '다시 켬 (×0.25)' : e.kind === 'up' ? `크기 올림 ${tkStepKo(st)}` : `방식 바꿈 → ${st.v === 'A' ? '한 번에' : '나눠 사기'}`} · ${e.why}`;
      try { eng.ui?.say?.('DESK', `🎯 유진 · ${line}`); } catch { /* 말만 */ }
      if (e.kind === 'off' || e.kind === 'on') { try { tgSend(`🎯 유진 ${line}`, `tk:${T.id}:${e.kind}:${kstDay(now)}`, eng.cfg); } catch { /* 알림만 */ } }
    }
  }
  if (ch) tkSave(g);
  try { twJudge(eng, now); } catch { /* 🎯 겹침·W 상태 */ }
  return g.st;
}

// ── 화면 ──────────────────────────────────────────────────────────────
// 🧪 14일 봉 받는 진행 % (yjback 저장값만 읽음)
function cboRun() { try { const y = load('yjbSt', null); return y?.ph === 'run' && y.mode === 'lab' && y.list?.length ? Math.max(1, Math.min(99, Math.floor(y.i / y.list.length * 100))) : 0; } catch { return 0; } }
export function tkView(eng, now = Date.now()) {
  const g = tkLoad(); let tr = []; try { tr = J.trades(); } catch { tr = []; }
  const cost = tkCost(eng?.cfg || {});
  const dy = eng?.st?.day || {}, tick = { n: +dy.tkTick || 0, by: dy.tkTickBy || {} }; // 📐 v228.111 오늘 호가 단위로 거른 신호
  const v = tkSum(eng?.cfg || {}, g.st, allRows(g), tr, now, eng?.st?.day?.tkBy || null, id => tuneOf(g, id, cost, now), tick, tkBx(eng, g, now));
  try { v.tt = ttViewOf(eng, now, tr); } catch { /* 🎯 v228.121 */ }
  try { v.x = twView(now); } catch { /* 🎯 겹침·W 칸 */ }
  try { v.mk = mkView(eng?.cfg || {}, now); } catch { /* 💱 v228.133 */ }
  try { v.rr = rrView(eng?.cfg || {}, now); } catch { /* 🔧 점검 ⑤ */ }
  try { v.tg = tgView(eng?.cfg || {}, now); } catch { /* 🎯 목표≥손절 */ }
  try { v.lb = cboView(eng?.cfg || {}, now, cboRun()); } catch { /* 🧪 */ }
  try { v.ex = exView(eng?.cfg || {}, now); } catch { /* 🌋 */ }
  try { const z = hfView(eng, now); if (z) v.fz = z; } catch { /* 🔥 v228.133 */ }
  return v; // 🔧 검사: 맞춤은 5분 캐시 (서버 조각마다 21번 격자 계산 안 함)
}
// 📐 v228.117 카드 칸: 돌파 되돌림 (대기·성공·놓침·실패 · 7일) · 예전 vs 새 그림자 · 오늘 얇은 호가 · 코인별 실제 밀림
export function tkBx(eng, g = tkLoad(), now = Date.now()) {
  const wk = now - 7 * 864e5, rows = allRows(g), old = allOld(g), pend = eng?.__tk?.pend || [], rt = {}, cm = {};
  for (const id of RT_IDS) { // 📐 v228.121 호가 묶음도
    const c = tkRtCount(g.rt, id, wk), w = pend.filter(p => p.id === id).length;
    if (w || c.ok || c.miss || c.fail) rt[id] = [w, c.ok, c.miss, c.fail];
    const x = tkCmp(rows, old, id, stOf(g, id).v, wk); if (x[0] || x[3]) cm[id] = x;
  }
  const dy = eng?.st?.day || {};
  return { rt, cm, th: { n: +dy.tkThin || 0, by: dy.tkThinBy || {} }, sl: slipList(slipLoad()), vo: { n: +dy.tkVol || 0, by: dy.tkVolBy || {} }, vw: { n: +dy.tkVw || 0 }, mw: { n: +dy.tkMw || 0 } };
}
export const tkSumC = (eng, now = Date.now()) => tkSlim(tkIn(tkView(eng, now))); // ☁️ 서버 → 폰 (작게 · 폰 tkIn 이 다시 채움)
// 🎯 유진 카드 (오늘 기술 매수 · 손익 · 📐 카드로)
export function tkStaffHtml(v, esc = s => String(s)) {
  if (!v) return '';
  const top = v.t.filter(r => r[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 3).map(r => `${TECH_BY[r[0]]?.ko || r[0]} ${r[2]}`).join(' · ');
  const ex = [hfLine(v.fz, esc), esc(mkLine(v.mk))].filter(Boolean).join('<br>'); // 🔥💱 v228.133
  return `<h4>📐 기술별 매수 길</h4><p class="note">오늘 기술 매수 ${v.today.buy}건 · 판 ${v.today.n}건 · 손익 ${v.today.pnl >= 0 ? '+' : '−'}${Math.abs(v.today.pnl).toLocaleString()}원${top ? ` · ${esc(top)}` : ''} · <a href="#tkcard" data-tab="record">📐 기록 탭 카드 보기</a>${ex ? `<br>${ex}` : ''}</p>`;
}
// 🧪 연습 중인 길 (묶음마다 한 줄 · 가장 증명에 가까운 기술)
export function tkFamProgress(fam, cfg = {}) {
  const g = tkLoad(), rows = allRows(g), ts = TECH.filter(T => T.fam === fam);
  let best = null; for (const T of ts) { const s = stOf(g, T.id), P = tkProof(rows, T.id, s.v); if (!best || P.ne > best.ne) best = { ...P, T }; }
  return best ? { n: Math.round(best.ne), need: TK.proofN, d: best.days, dNeed: TK.proofDays, t: best.t, tNeed: TK.proofT, m: best.mean } : null;
}
export function tkFamState(fam, cfg = {}) {
  const md = tkModeOf(cfg); if (md === 'off') return 'off'; if (md === 'shadow') return 'shadow';
  const g = tkLoad(), ss = TECH.filter(T => T.fam === fam).map(T => stOf(g, T.id));
  return ss.some(s => !s.off) ? 'live' : 'rest';
}
export { FAM };
