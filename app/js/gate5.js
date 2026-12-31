// 🔓 v228.44 매수 관문 고침 (대표님 "1, 2, 3, 4, 6 ㄱㄱ" · 코드 · AI 0원 · 손절·하루 손실·멈춤·브레이커·보유 수·하루 300번·예산은 그대로)
//  ① 회의 건너뛰기 창 = 실제 회의 간격 × 3 (engine everyMin) · 📐 코드 매수는 회의 중·다른 코인 결재 대기에도 삼 (codelane clNo)
//  ② 🎯 유진 비용 한 번만: 기대(en)는 이미 비용을 뺀 값 → 문턱 = 왕복 비용 × 0.3 (나쁜 시간 × 0.6 · ⑤ 되돌림이면 × 0.45)
//     적중 추정은 데스크 전체 그림자 적중률(ev:0 포함 · 30줄↑ · 아니면 본전 승률) 쪽으로 k=8
//     예전 문턱이면 못 샀을 매수(dk.evx)만 첫 20번 ×0.5 · 묶음 15개↑ t < −1 또는 최근 15번 합 < 0 → 3일 예전 문턱(×1.0) · 말 한 번 · ⚙ deskEvNet
//  ③ 🤖 걸러진 후보(코드 점수 ≤ 기준)는 🗣 심사 자리(3개)를 안 씀 · 앞 5개(걸러진 것 빼고) 중 코드 점수 1 넘는 후보 먼저 (AI 심사는 여전히 최대 3개)
//  ④ 🎚 확신도: 📐 기대 < 0 칸은 빼고 셈 (앞 관문에서 이미 봄 · 자리 없는 후보와 같게) · 문턱 바로 아래(문턱−6~−1) → ×0.5 '🎚 확신도 구제'
//     매수 유형 쉼(15번↑ t < −1.5 → 하루) 그대로 · 최근 15번 합 < 0 → 3일 끔 · ⚙ cgRescue
//  ⑥ 🎯 유진 재시도: '다른 데스크 매수 중'·잠깐 막힘·지정가 안 사짐이면 60초 뒤 같은 신호 한 번 더 (5분 신호 안 · 값 오름은 ↩ 재진입 몫)
//     단계별 매수 기대 다시 세기는 신호 때 목표 %를 그대로 씀 (보유 목표도 산 값 × (1 + 목표 %)) · ⚙ deskRty
import { load, save } from './store.js';
import { clusterStat } from './allin.js';

const fin = Number.isFinite, r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
export const G5 = Object.freeze({
  key: 'gate5', logKeep: 30,
  ev: Object.freeze({ k: 0.3, hk: 8, minRows: 30, halfN: 20, half: 0.5, revN: 15, revT: -1, offDays: 3, oldK: 1.0, memoMs: 60e3 }),
  od: Object.freeze({ csHi: 1 }),
  cg: Object.freeze({ band: 6, half: 0.5, last: 15, offDays: 3, type: 'cg-rescue' }),
  rt: Object.freeze({ ms: 60e3 }),
});
export const deskEvNetOf = cfg => (cfg?.deskEvNet === 'off' ? 'off' : 'auto');
export const cgRescueOf = cfg => (cfg?.cgRescue === 'off' ? 'off' : 'auto');
export const deskRtyOf = cfg => (cfg?.deskRty === 'off' ? 'off' : 'auto');
export function g5Load() { try { const v = load(G5.key, null); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
export function g5Save(v) { try { if (Array.isArray(v.log)) v.log = v.log.slice(-G5.logKeep); save(G5.key, v); } catch { /* 기록만 */ } return v; }
const note = (v, k, t, now) => { (v.log ||= []).push({ at: now, k, t: String(t).slice(0, 160) }); };
const tAt = t => Date.parse(t?.opened || t?.at) || 0;

// ── ② 유진 기대 관문 ─────────────────────────────────────────────────────
// 데스크 전체 그림자 적중률 (ev:0 포함 · 넓은 손절 줄 뺌 · 체결된 줄만) → { p, n } · 30줄 미만이면 null (본전 승률로)
export function deskPrior(rows = []) {
  const R = (rows || []).filter(r => r && r.fill && fin(r.net) && !r.wd);
  if (R.length < G5.ev.minRows) return null;
  return { p: r3(R.filter(r => r.win).length / R.length), n: R.length };
}
export const isEvx = t => t?.via === 'desk' && t?.dk?.evx === 1;
// 새 문턱 상태: { on, why, say? } · ⚙ 끔 · 되돌림 3일 · 실전 evx 거래로 되돌림 판정 (되돌린 때 이후 거래만 다시 셈)
export function evNetState(cfg = {}, trades = [], now = Date.now(), v = g5Load()) {
  if (deskEvNetOf(cfg) === 'off') return { on: false, why: '⚙ 끔' };
  const ev = v.ev || {};
  if (ev.off > now) return { on: false, why: ev.why || '되돌림' };
  const T = (trades || []).filter(t => isEvx(t) && !t.gone && fin(t.pct) && (!cfg.mode || t.mode === cfg.mode) && tAt(t) > (ev.offAt || 0)).sort((a, b) => tAt(a) - tAt(b));
  const st = clusterStat(T.map(t => ({ t: tAt(t), net: t.pct }))), last = T.slice(-G5.ev.revN), sum = r2(last.reduce((s, t) => s + t.pct, 0));
  let why = '';
  if (T.length >= G5.ev.revN && st.n >= G5.ev.revN && fin(st.t) && st.t < G5.ev.revT) why = `묶음 ${st.n}개 t ${st.t} < ${G5.ev.revT}`;
  else if (last.length >= G5.ev.revN && sum < 0) why = `최근 ${last.length}번 합 ${sum}% < 0`;
  if (why) {
    v.ev = { off: now + G5.ev.offDays * 86400e3, offAt: now, why }; note(v, 'ev', `🎯 유진 비용 한 번만 → ${G5.ev.offDays}일 예전 문턱 (${why})`, now); g5Save(v);
    return { on: false, why, say: `🎯 유진 비용 한 번만: 그것 덕분에 산 매수 ${why} → ${G5.ev.offDays}일 예전 문턱(비용 ×${G5.ev.oldK})으로 되돌립니다 (자동 되돌리기)` };
  }
  return { on: true, why: `evx 실전 ${T.length}번${T.length ? ` · 합 ${r2(T.reduce((s, t) => s + t.pct, 0))}%` : ''}` };
}
// evx 매수 크기: 첫 20번 ×0.5 (닫힌 거래 + 보유)
export function evxSizeK(trades = [], open = [], mode = null) {
  const n = (trades || []).filter(t => isEvx(t) && !t.gone && (!mode || t.mode === mode)).length + (open || []).filter(p => isEvx(p) && (!mode || p.mode === mode)).length;
  return n < G5.ev.halfN ? G5.ev.half : 1;
}
// 관문 판단 (순수): old = { en, need } 예전 · nw = { en, need } 새 → { ok, en, need, evx }
export function evPick(old, nw) {
  if (!nw) return { ok: old.en >= old.need, en: old.en, need: old.need, evx: 0 };
  const ok = nw.en >= nw.need;
  return { ok, en: nw.en, need: nw.need, evx: ok && !(old.en >= old.need) ? 1 : 0 };
}

// ── ③ 🗣 심사 후보 고르기 ────────────────────────────────────────────────
//  ranked: 합의·점수 순위 · isCut: 🤖 걸러질 후보인가 · 걸러질 후보는 셈에 안 넣고 pool 개까지 · 코드 점수 > 1 후보 먼저 (모르는 점수는 제자리)
export function odPick(ranked = [], isCut = () => false, pool = 5, csOf = b => (fin(b?.cs) ? b.cs : null)) {
  const out = []; let n = 0;
  for (const b of ranked) { if (n >= pool) break; out.push(b); if (!isCut(b)) n++; }
  const low = b => { const c = csOf(b); return c != null && !(c > G5.od.csHi); };
  return [...out.filter(b => !low(b)), ...out.filter(low)];
}

// ── ④ 🎚 확신도 구제 ─────────────────────────────────────────────────────
//  cfc = [원래, 맞춘, 문턱, 눈금 씀, 구제 1] (일지에 남는 칸 · 5번째 칸이 1이면 구제 매수)
export const isCgr = t => Array.isArray(t?.cfc) && t.cfc[4] === 1;
export const cgBand = (gv, thr) => fin(gv) && fin(thr) && gv < thr && gv >= thr - G5.cg.band;
export function cgState(cfg = {}, trades = [], now = Date.now(), v = g5Load()) {
  if (cgRescueOf(cfg) === 'off') return { on: false, why: '⚙ 끔' };
  const c = v.cg || {};
  if (c.off > now) return { on: false, why: c.why || '쉼' };
  const T = (trades || []).filter(t => isCgr(t) && !t.gone && fin(t.pct) && t.mode !== 'hand' && (!cfg.mode || t.mode === cfg.mode) && tAt(t) > (c.offAt || 0)).sort((a, b) => tAt(a) - tAt(b)).slice(-G5.cg.last);
  const sum = r2(T.reduce((s, t) => s + t.pct, 0));
  if (T.length >= G5.cg.last && sum < 0) {
    const why = `최근 ${T.length}번 합 ${sum}% < 0`;
    v.cg = { off: now + G5.cg.offDays * 86400e3, offAt: now, why }; note(v, 'cg', `🎚 확신도 구제 ${G5.cg.offDays}일 끔 (${why})`, now); g5Save(v);
    return { on: false, why, say: `🎚 확신도 구제(문턱 바로 아래 ×0.5): ${why} → ${G5.cg.offDays}일 끕니다 (자동 되돌리기)` };
  }
  return { on: true, why: `구제 ${T.length}번 · 합 ${sum}%` };
}

// ── ⑥ 🎯 유진 재시도 ─────────────────────────────────────────────────────
//  잠깐 막힘(다른 매수 잠금)·주문/체결 놓침만 · 값 오름(↩ 재진입)·내림·기대·손절·한도·멈춤·쉼·유의·감사는 아님
export function rtyOk(no = '') {
  const w = String(no || '');
  if (!w || /올라|움직|내려|기대|손절|한도|멈춤|브레이커|쉼|유의|감사|주문 직전|최소|현금|크기|보유|오늘|하루|이미|증명|꺼짐|그림자|깊이|매매 시간/.test(w)) return false;
  return /다른 데스크 매수 중|다른 빠른 매수 중|다른 코드 매수 중|매수 주문이 도는 중|그새 다른 길이 사기 시작함|안 사짐|지정가 거절|호가 모름|시장가 거절|주문 안 됨/.test(w);
}

// 📋 한 줄 (설정·현황판)
export function g5Line(cfg = {}, now = Date.now(), v = g5Load()) {
  const ev = deskEvNetOf(cfg) === 'off' ? '⚙ 끔' : v.ev?.off > now ? `되돌림 (${v.ev.why})` : `×${G5.ev.k}`;
  const cg = cgRescueOf(cfg) === 'off' ? '⚙ 끔' : v.cg?.off > now ? `쉼 (${v.cg.why})` : '켬';
  return `🔓 유진 비용 ${ev} · 🎚 확신도 구제 ${cg} · 🎯 유진 재시도 ${deskRtyOf(cfg) === 'off' ? '⚙ 끔' : '켬'}`;
}
