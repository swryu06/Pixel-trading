// 🔍 구조 매수 (코드 · AI 0원 · 그림자 먼저 → 증명되면 문턱 아래 후보 중 일부만 삼 · ⚙ rescueBuy)
//  왜: 점수판 문턱 아래 후보는 회의(토론)에 안 올라가는데, "규칙대로 팔았으면"(xr, 비용 뺌 · 누가 샀든 상관없는 값) 평균은 +였음
//  ① 규칙: 🧮 숫자 재검사와 같은 calibrate() 로 '문턱 아래 후보끼리' 따로 맞춤 (끝 구간·조합 · n ≥ 30 · |t| ≥ 3 · 2구간 숫자는 규칙 하나 · 앞뒤 절반 · 원래 값 방향)
//     문턱 아래 묶음(같은 코인 60분 안은 1건)이 needN(150 · v226.23 부터 🧮 90 과 따로)개 모이면 한 번 자동으로 맞추고 고정 (버전 rv · 되돌리거나 '다시 맞추기' 전엔 안 바뀜)
//  ② 판정 (기록 때 · 코드 · 기다림 없음): 문턱 아래 점수판 줄마다 이득 쪽 규칙이 하나 이상 맞고 손해 쪽 규칙은 하나도 안 맞으면 '살 만함'(v 1)
//     세기 s = 맞은 이득 쪽 규칙 세기(🔍 다인 ruleStr)를 센 것부터 1 · ½ · ¼ … 더함
//     TEAM 줄에 rs (점수판 기록 자리 아끼기): 살 만함 { v: 1, rv, s, f(센 규칙 3개) } · 아님 { v: 0, rv }
//  ③ 증명 (하루 한 번 · 한국 날짜가 바뀐 뒤 첫 회의): 이 버전 rv 의 '살 만함' 줄 (실전에서 살 수 있는 줄만) · 같은 코인 60분 묶음 · 값 = xr (비용 뺌 · 산다면 그대로 손익)
//     묶음 30개↑ · 날짜 8일↑ (🔍 다인 감사와 같은 날짜 기준 · 점수판 기록 자리 약 9~10일 안 · 날짜가 적으면 t 기준이 저절로 높아짐)
//     · 날짜별 평균 t ≥ 기준(한쪽 p 0.01 ÷ (1 + 못 넘은 확인 수) · 자유도 날짜−1) · 날짜 순 앞뒤 절반 + · 안 자른 평균 +
//     · 같은 날 나머지 문턱 아래보다 나음 (날짜별 차이 t ≥ 기준 p 0.05 · 8일↑) · 2번 연속 → 실전
//     (버전 rv 는 기록에 남은 가장 큰 버전 + 1: 저장값을 잃어도 옛 규칙 줄이 새 규칙 증명에 안 섞임)
//  ④ 실전 (⚙ 자동 · ⚡스캘핑 · 자동 매수 모드): 회의가 끝난 뒤 '살 만함' 후보 하나를 회의 매수와 같은 길(propose: 모든 막기·크기 바닥·
//     부검·수수료·호가·추격 대기)로 '🔍 구조' 유형으로 삼 · 1시간 2번까지 · 🤖 오토 모드 매수 횟수·고른 코인 그대로 ·
//     보유·결재 대기·대기 작전 코인 · 🔍 다인이 '사기'가 아니라고 본 줄은 안 삼
//     되돌리기: 최근 14일 실전 줄 날짜 평균 < 0 이고 t ≤ −1 → 그림자로 (새 버전 rv · 규칙도 지금 기록으로 다시)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)
import { load, save, isEvidenceTeam } from './store.js';
import { preds, trades, entryOff, recordPrediction } from './journal.js';
import { rowNums, applyRules, numStats, calibrate, ruleKo, clusterRows, REPLAY, CAL, nbOf } from './numbers.js';
import { ruleStr, kstDay, tCrit, PROOF, krwPerPct } from './inspect.js';
import { isScalp } from './sim.js';
import { isStable } from './market.js';
import { grayOf } from './scorebar.js';
import { riskCrit, probFail, probWin } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 · 켜진 뒤 시험 기간

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
// 날짜 칸 값들 → 평균 · t (칸 2개부터 · 흩어짐 0 이면 ±99) — 🔍 다인 감사 증명과 같은 계산
const dayT = ds => { const B = ds.length, m = B ? mean(ds) : null, se = B >= 2 ? sd(ds) / Math.sqrt(B) : null; return { B, m, t: m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0 }; };
const byDay = rows => { const m = new Map(); for (const r of rows || []) { const d = kstDay(r.t), a = m.get(d); if (a) a.push(r.w); else m.set(d, [r.w]); } return m; };

// needN: 자동으로 맞출 문턱 아래 묶음 수 (150 · v226.23 🧮 CAL.needN 이 90 으로 줄어도 매수 쪽이라 그대로) · minN/minDays/looks: 증명 (minDays = 🔍 PROOF.minDays 8) · perHour: 1시간 실전 매수 · rev*: 되돌리기
//  sMax·decay: 세기 · fTop: 판정에 남길 규칙 수 · fRec: 점수판 줄에 기록할 규칙 수 (🔍 다인 ip.f 와 같은 3개)
//  vsP: '나머지 문턱 아래보다 나음'도 날짜별 t 로 (한쪽 p 0.05 · 비교한 날 minDays↑) · 그냥 평균 > 0 이면 시장 전체가 오른 날이 쌓인 것과 못 가름
//  p 는 실패한 확인마다 낮춤: p ÷ (1 + 실패 수 f) — 날마다 9~10일 창을 다시 보니(90% 겹침) 같은 기준이면 몇 주 안에 우연 통과가 쌓임
export const RESCUE = { needN: 150, minN: 30, minDays: PROOF.minDays, p: PROOF.p, vsP: 0.05, looks: PROOF.looks, perHour: 2, revDays: PROOF.revDays, revT: PROOF.revT, revB: PROOF.revB, sMax: 1.5, decay: 0.5, fTop: 6, fRec: 3, krw: PROOF.krw, hist: 12, buyKeep: 10 };
// 실패한 확인 f 번 뒤 기준 p (f 0 → 0.01 · 1 → 0.005 · 9 → 0.001 …)
export const rescueP = (f = 0) => RESCUE.p / (1 + (fin(+f) && f > 0 ? Math.floor(f) : 0));
export const RESCUE_KEY = 'rescue'; // 폰 저장: { rv, at, n, rules, mode, since, looks, f(실패한 확인 수), day, last, rev, hist, buys } (작은 객체 하나 · 규칙 24개까지)
export const RESCUE_MODES = ['auto', 'shadow', 'off'];
const modeOf = cfg => (RESCUE_MODES.includes(cfg?.rescueBuy) ? cfg.rescueBuy : 'auto');
const lazy = l => { let v, done = false; return () => (done ? v : (done = true, v = typeof l === 'function' ? l() : l)); };
const histAdd = (st, e) => { st.hist = [e, ...(Array.isArray(st.hist) ? st.hist : [])].slice(0, RESCUE.hist); };

// ── 상태 ──────────────────────────────────────────────────────────────────
export const rescueState = () => { try { const s = load(RESCUE_KEY, null); return s && typeof s === 'object' && fin(s.rv) && Array.isArray(s.rules) ? s : null; } catch { return null; } };
// 📏 v169 문턱 아래 = 기본 문턱(needBase) 아래 (🧮 nbOf): 🛑 브레이크로 막힌 후보(기본 문턱 이상 · 올린 기준 미만)는 구조 매수 후보가 아님
const below = p => fin(p?.total) && nbOf(p) != null && p.total < nbOf(p);
// 문턱 아래 · 채점된(xr) 점수판 줄 묶음 수 (가볍게: 규칙 맞추기 전 매 회의 확인용)
export function belowCount(list = []) {
  const rows = [];
  for (const p of list || []) { if (!isEvidenceTeam(p) || !fin(p.xr) || p.expired || !below(p)) continue; const t = Date.parse(p.at); if (fin(t)) rows.push({ t, m: p.market }); }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin).length;
}
// 문턱 아래 후보끼리 규칙 맞추기 (순수 · 같은 입력이면 같은 결과) → { rv, at, n, rules }
export function rescueCal(list = [], now = Date.now(), rv = 1) {
  const st = numStats(list, now), cal = calibrate(st, { pool: 'below', now, pv: rv });
  return { rv, at: now, n: st.n?.below ?? 0, rules: cal.rules.map(r => ({ ...r, ...(r.and ? { and: { ...r.and } } : {}) })) };
}
// 기록에 남은 가장 큰 버전 (rs.rv) — 저장값을 잃어도(폰 저장소가 꽉 차 지워짐 등) 옛 버전 줄이 새 규칙 증명에 섞이지 않게
export const maxRv = (list = []) => { let m = 0; for (const p of list || []) { const v = p?.rs?.rv; if (fin(v) && v > m) m = v; } return m; };
function newRv(prev, list, now, k, why) {
  const c = rescueCal(list, now, Math.max(prev?.rv || 0, maxRv(list)) + 1);
  const st = { ...c, mode: 'shadow', since: null, looks: 0, f: 0, day: kstDay(now), last: null, rev: k === 'revert' ? now : prev?.rev ?? null, hist: prev?.hist || [], buys: prev?.buys || [] };
  histAdd(st, { at: now, k, rv: st.rv, why: why(st) });
  return st;
}
// 지금 상태: 있으면 그대로 (고정) · 없고 문턱 아래 묶음이 needN(150)개↑면 한 번 자동으로 맞춰 저장 · list: 배열 또는 함수(필요할 때만 읽음)
export function rescueSync(list = preds, now = Date.now()) {
  const cur = rescueState();
  if (cur) return cur;
  const L = lazy(list);
  if (belowCount(L()) < RESCUE.needN) return null;
  const st = newRv(null, L(), now, 'new', s => `문턱 아래 ${s.n}묶음으로 규칙 ${s.rules.length}개 맞춤 (그림자부터)`);
  save(RESCUE_KEY, st);
  return st;
}

// ── 판정 (순수) ──────────────────────────────────────────────────────────────
// nums = 🧮 숫자표 (rowNums: 맞출 때와 같은 값) · st = 규칙 → { v: 1 살 만함 | 0, rv, s(이득 쪽 세기), c(손해 쪽 세기), f(맞은 규칙 id · 이득 쪽 먼저) }
export function rescueVerdict(nums, st) {
  if (!st || !Array.isArray(st.rules)) return null;
  const { pro, con } = applyRules(st, nums || {});
  const str = a => Math.min(RESCUE.sMax, a.map(r => ruleStr(r)).sort((x, y) => y - x).reduce((t, s, i) => t + s * RESCUE.decay ** i, 0));
  const by = a => a.slice().sort((x, y) => ruleStr(y) - ruleStr(x) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)).map(r => r.id);
  const f = [...by(pro), ...by(con)].slice(0, RESCUE.fTop);
  return { v: pro.length && !con.length ? 1 : 0, rv: st.rv, s: r2(str(pro)), ...(con.length ? { c: r2(str(con)) } : {}), ...(f.length ? { f } : {}) };
}
// 점수판 한 줄 (기록하려는 모양 그대로) → rs (문턱 아래만 · 아니면 null)
export const rescueRow = (row, st) => (row?.src === 'TEAM' && below(row) && st ? rescueVerdict(rowNums(row), st) : null);
// 기록용 rs (점수판 자리 아끼기 · 줄 약 +25~70자): 살 만함 → { v: 1, rv, s, f(센 규칙 fRec개) } · 아님 → { v: 0, rv } ('나머지 문턱 아래' 비교 · 오늘 판정 수에만 씀)
export const rsSlim = rs => (!rs || typeof rs !== 'object' ? rs : rs.v === 1 ? { v: 1, rv: rs.rv, s: rs.s, ...(rs.f?.length ? { f: rs.f.slice(0, RESCUE.fRec) } : {}) } : { v: 0, rv: rs.rv });

// ── 증명 · 되돌리기 (순수) ───────────────────────────────────────────────────
// 실전에서 살 수 있는 줄 (rescueNo 의 고정 조건: 🔍 다인 '사기'이거나 판정 없음 · 손절·목표 있음 · 스테이블 아님) — 증명·비교가 실제로 살 줄로만 되게
export const rescueBuyable = p => !(p?.ip && p.ip.v !== 'B') && p?.sp > 0 && p?.tp > 0 && !isStable(p?.market);
// 이 버전 '살 만함'(v 1 · v 0 이면 '나머지 문턱 아래') · 문턱 아래 · 채점된 줄 → 같은 코인 60분 묶음 · w = −2~+2.5% 로 자른 xr
export function rescueRows(list = [], rv = null, filt = null, v = 1) {
  const rows = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !p.rs || p.rs.v !== v || (rv != null && p.rs.rv !== rv) || p.expired || !below(p) || !fin(p.xr)) continue;
    const t = Date.parse(p.at); if (!fin(t) || (filt && !filt(p))) continue;
    rows.push({ t, m: p.market, p, y: p.xr, w: clamp(p.xr, REPLAY.lo, REPLAY.hi) });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin);
}
// 증명 (순수): rows = rescueRows (이 버전 '살 만함' 묶음) · 값 = +xr (자른 것 w · 안 자른 것 y · 비용 뺀 "규칙대로 팔았으면" = 사면 그대로 손익이라 한쪽 검정)
//  ref = 같은 버전 '살 만함 아님' 묶음 (rescueRows(…, 0)) — 규칙이 실제로 갈랐나 보려고 (시장 전체가 오른 날만 모인 것 거르기)
//  한국 날짜마다 평균 → t · 기준 = 한쪽 p 0.01 ÷ (1 + 실패한 확인 f) (자유도 날짜−1 · 🔍 다인 감사·🧩 테마와 같은 관문) · 날짜 순 앞·뒤 절반 (🔍 다인 감사와 같음)
//  통과: 묶음 30↑ · 날짜 8↑ · t ≥ 기준 · 앞·뒤 절반 + · 안 자른 평균 + · 묶음 평균 + ·
//   두 쪽이 다 있는 날(8일↑)의 (살 만함 − 나머지) 날짜 평균 > 0 이고 t ≥ 기준(한쪽 p 0.05) — 규칙이 실제로 갈랐나 (같은 날끼리라 시장 전체 흐름은 빠짐)
//  fam (📋 v176): 실전으로 가는 증명(proofOf)만 true → 전체 기준 (riskCrit · 더 사게 하는 장치끼리 나눔)
export function rescueProof(rows = [], ref = [], krw = RESCUE.krw, f = 0, fam = false) {
  const days = byDay(rows), ks = [...days.keys()].sort(), dm = ks.map(d => mean(days.get(d))), p = rescueP(f);
  const c = dayT(dm), B = c.B, crit = B >= 2 ? (fam ? riskCrit(B, tCrit(p, B - 1)) : tCrit(p, B - 1)) : null, h = Math.floor(B / 2); // 📋 v176 전체 기준
  const h1 = B >= 2 ? mean(dm.slice(0, h)) : null, h2 = B >= 2 ? mean(dm.slice(h)) : null;
  const n = rows.length, avg = n ? mean(rows.map(r => r.w)) : null, raw = n ? mean(rows.map(r => r.y)) : null;
  const rd = byDay(ref), both = ks.filter(d => rd.has(d)), vs = dayT(both.map(d => mean(days.get(d)) - mean(rd.get(d))));
  const vsCrit = vs.B >= 2 ? tCrit(RESCUE.vsP, vs.B - 1) : null, vsOk = vs.B >= RESCUE.minDays && vs.t != null && vsCrit != null && vs.t >= vsCrit && vs.m > 0;
  const k = fin(+krw) && krw > 0 ? +krw : RESCUE.krw;
  const ok = n >= RESCUE.minN && B >= RESCUE.minDays && c.t != null && crit != null && c.t >= crit && h1 > 0 && h2 > 0 && raw > 0 && avg > 0 && vsOk;
  return { n, B, day: r3(c.m), t: r2(c.t), crit, p, f: fin(+f) && f > 0 ? Math.floor(f) : 0, h1: r3(h1), h2: r3(h2), raw: r3(raw), mean: r3(avg), krw: avg == null ? null : Math.round(avg * k), k, nRef: (ref || []).length, vsB: vs.B, vs: r3(vs.m), vsT: r2(vs.t), vsCrit, vsOk, ok };
}
// 증명 숫자 (살 수 있는 줄만 · 살 만함 vs 나머지 문턱 아래) · f: 실패한 확인 수 · krw: 1%p 원 (🔍 다인 감사와 같은 krwPerPct)
const proofOf = (list, rv, f = 0, krw = RESCUE.krw) => rescueProof(rescueRows(list, rv, rescueBuyable), rescueRows(list, rv, rescueBuyable, 0), krw, f, true); // 📋 v176 전체 기준
// 확인할 만큼 모였나 (묶음 · 날짜) — 모였는데 못 넘으면 실패한 확인으로 셈
const enough = g => g.n >= RESCUE.minN && g.B >= RESCUE.minDays;
export function rescueRevert(list, st, now = Date.now()) {
  const from = kstDay(now - (RESCUE.revDays - 1) * 86400e3);
  const s = rescueProof(rescueRows(list, st?.rv, p => rescueBuyable(p) && Date.parse(p.at) >= (st?.since ?? 0) && kstDay(Date.parse(p.at)) >= from));
  return { ...s, bad: s.B >= RESCUE.revB && s.day < 0 && s.t != null && s.t <= RESCUE.revT };
}
// 하루 한 번: 그림자면 증명(2번 연속 → 실전) · 실전이면 되돌리기 확인 · ⚙ 끔이면 아무것도 안 함
export function rescueDaily(cfg = {}, list = preds, now = Date.now()) {
  if (modeOf(cfg) === 'off') return null;
  const L = lazy(list);
  let st = rescueSync(L, now);
  if (!st) return null;
  const today = kstDay(now);
  if (st.day === today) return st;
  st = { ...st, day: today };
  if (st.mode === 'live') {
    const rv = rescueRevert(L(), st, now);
    st.last = { n: rv.n, B: rv.B, day: rv.day, t: rv.t, at: now, rev: 1 };
    const pa = rescueProof(probWin(rescueRows(L(), st.rv, p => rescueBuyable(p) && Date.parse(p.at) >= (st.since ?? 0)), r => kstDay(r.t))); st.last.pB = pa.B; st.last.pd = pa.day; // 🔧 v176 검사: 켠 뒤 처음 20일만 // 📋 v176 켠 뒤 시험 기간 (새 날짜 5~20일 평균 + 아니면 되돌림)
    if (rv.bad) st = newRv(st, L(), now, 'revert', s => `실전 최근 ${RESCUE.revDays}일 ${rv.n}묶음 날짜 평균 ${rv.day}% · t ${rv.t} → 그림자로 되돌림 (규칙 ${s.rules.length}개로 v${s.rv} 다시 증명)`);
    else if (probFail(pa.B, pa.day)) st = newRv(st, L(), now, 'revert', s => `📋 켠 뒤 시험 기간: 실전 ${pa.B}일 ${pa.n}묶음 날짜 평균 ${pa.day}% → 그림자로 되돌림 (규칙 ${s.rules.length}개로 v${s.rv} 다시 증명)`);
  } else {
    const g = proofOf(L(), st.rv, st.f || 0);
    st.looks = g.ok ? (st.looks || 0) + 1 : 0;
    if (!g.ok && enough(g)) st.f = (st.f || 0) + 1; // 모였는데 못 넘음 → 다음 확인부터 기준을 올림
    st.last = { n: g.n, B: g.B, day: g.day, mean: g.mean, t: g.t, crit: g.crit, vs: g.vs, vsT: g.vsT, ok: g.ok, at: now };
    if (st.looks >= RESCUE.looks && refOk('rescue', refDay(g), { ko: '🛟 문턱 아래 구제', now })) { st.mode = 'live'; st.since = now; histAdd(st, { at: now, k: 'live', rv: st.rv, why: `증명됨: ${g.n}묶음 · ${g.B}일 · 평균 ${g.mean}% · t ${g.t} ≥ ${g.crit} · 앞뒤 절반 + · 같은 날 나머지보다 ${g.vs}%p (t ${g.vsT} ≥ ${g.vsCrit}) · ${RESCUE.looks}번 연속 → 실전` }); }
  }
  save(RESCUE_KEY, st);
  return st;
}
// 🔍 다시 맞추기 (카드 버튼): 문턱 아래 묶음이 needN(150)개↑면 지금 기록으로 규칙 새로 · 새 버전 · 그림자부터
export function rescueRecal(list = preds(), now = Date.now()) {
  const n = belowCount(list);
  if (n < RESCUE.needN) return { ok: false, msg: `문턱 아래 묶음 ${n}/${RESCUE.needN}개라 아직 못 맞춰요.` };
  const st = newRv(rescueState(), list, now, 'recal', s => `다시 맞추기: 문턱 아래 ${s.n}묶음 · 규칙 ${s.rules.length}개`);
  save(RESCUE_KEY, st);
  return { ok: true, st, msg: `✓ 새 버전 v${st.rv} (규칙 ${st.rules.length}개): 그림자부터 다시 증명해요.` };
}
// 실전으로 살 수 있나 (⚙ 자동 · ⚡스캘핑)
export const rescueLive = cfg => modeOf(cfg) === 'auto' && isScalp(cfg || {});

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 회의·매매로 안 던짐 ──
export const methods = {
  // 회의 기록 직전 한 번: 하루 확인 + 점수판 줄을 기록하는 함수 (문턱 아래 줄에 rs 를 붙여 recordPrediction) · 못 하면 null → 예전 그대로
  rescueRec(res, snap, now = Date.now()) {
    try {
      this.rsNow = null;
      if (modeOf(this.cfg) === 'off') return null;
      const st = rescueDaily(this.cfg, preds, now);
      if (!st) return null;
      // 🛡 v171: 회의가 이미 판단한 코인 (회색 구간·재회의 포함) · 열린 회색 구간 → 구조 매수로 회의를 건너뛰지 않게 (실전 매수만 막음 · 기록은 그대로)
      const met = new Set([res?.market, ...(res?.others || []).map(r => r?.market), ...(res?.extras || []).map(r => r?.market), ...(res?.odSkip || []), ...(res?.lcut || []).map(x => x?.market)].filter(Boolean)); // 🗣 v188 ♻ 재사용으로 토론 생략한 코인도 회의 몫 · 🤖 v226.32 고침 2: 코드가 관망으로 정한 1점 이하 후보도 (구조 매수가 바로 사지 않게)
      const gOpen = (() => { try { return grayOf(this.cfg)[res?.regime] === true; } catch { return false; } })();
      // 🎲 v172 합치기: 손절 위험 낮은 후보(lr)도 회의 몫 (회의가 못 본 줄 · 후보 수 제한·reviewStop 이어도 구조 매수가 토론·×0.5·대기 금지를 건너뛰지 않게) · 🛑 브레이크면 lr 자체가 없음
      const lrNeed = !res?.bar && fin(res?.need) ? res.need : null;
      const lrOf = row => { if (lrNeed == null) return false; try { return !!this.simLowLet?.(row, lrNeed, snap); } catch { return false; } };
      const got = { at: now, rv: st.rv, rows: [], met, gOpen };
      this.rsNow = got;
      return row => {
        let r = row;
        try {
          const rs = rescueRow(row, st);
          if (rs) { r = { ...row, rs: rsSlim(rs) }; got.rows.push({ m: row.market, rs, ip: row.ip || null, sp: row.sp, tp: row.tp, total: row.total, need: nbOf(row), ...(fin(row.t0) ? { t0: row.t0 } : {}), ...(row.gz ? { gz: 1 } : {}), ...(met.has(row.market) ? { met: 1 } : {}), ...(gOpen ? { go: 1 } : {}), ...(lrOf(row) ? { lr: 1 } : {}), ...(row.ai0 ? { ai0: 1 } : {}), ...(row.cbA ? { cbA: 1 } : {}) }); } // 📏 문턱 = 기본 문턱 · 🔧 v183 cbA: 🤝 합의 가점으로 넘은 후보 (회의 몫)
        } catch { r = row; }
        recordPrediction(r);
      };
    } catch { this.rsNow = null; return null; }
  },
  // 🔍 구조 매수를 못 하는 이유 ('' 이면 됨) · x = rescueRec 이 모은 줄 하나
  rescueNo(x, st, now = Date.now()) {
    if (!rescueLive(this.cfg)) return '⚙ 자동이 아님';
    if (!st || st.mode !== 'live') return '아직 그림자';
    if (this.cfg.mode === 'hand' || !(this.autoOn || this.scalpAuto)) return '자동 매수 모드가 아님';
    const au = this.autoOn ? this.st.auto : null; // 🤖 오토 모드: 매수 횟수·고른 코인을 그대로 지킴 (회의가 방금 마지막 1번을 썼으면 여기서 멈춤 · ⚡ fastNo 와 같음)
    if (au?.maxBuys && au.bought >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (au?.coins?.length && !au.coins.includes(String(x?.m || '').replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    if (!x?.rs || x.rs.v !== 1 || x.rs.rv !== st.rv) return '살 만함 판정 아님';
    if (x.ip && x.ip.v !== 'B') return '🔍 다인이 안 사기·대기로 봄';
    if (fin(x.t0) && fin(x.need) && x.t0 >= x.need) return '🔁 몰림 빼기 전 합계는 문턱 위 (회의 몫)'; // 증명은 예전 합계 문턱 아래 줄로 했음
    if (x.met) return '이번 회의가 이미 판단함';
    if (x.gz && x.go) return '🌫 열린 회색 구간 후보 (회의 몫)';
    if (x.lr) return '🎲 손절 위험 낮은 후보 (회의 몫)';
    if (x.cbA) return '🤝 합의 가점 후보 (회의 몫)'; // 🔧 v183: 토론·시험 기간 ×0.5 를 건너뛰지 않게
    if (x.ai0) return '🔟 AI 직원이 안 본 후보 (코드 점수만)';
    if (!(x.sp > 0 && x.tp > 0)) return '손절·목표 없음';
    if (isStable(x.m)) return '스테이블 코인';
    if (this.st.pending) return '다른 결재·매수 대기 중';
    if (this.st.positions.some(p => p.market === x.m) && !this.lotCodeOnly?.(x.m)) return '이미 보유'; // 🤝 v228.126 코드 몫만 있으면 따로 회의 몫 (propose 가 한도·막힘)
    if ((this.st.waits || []).some(w => w.market === x.m && !w.sh)) return '이 코인 대기 작전 중'; // 🔧 v228.31 검사: 👻 그림자 눌림(주문 없음)은 구조 매수를 안 막음
    const n = (st.buys || []).filter(t => now - t < 3600e3).length;
    if (n >= RESCUE.perHour) return `1시간 ${RESCUE.perHour}번을 다 씀`;
    return '';
  },
  // 회의 결론대로 산 뒤 (buyStep 다음): 증명됐고 ⚙ 자동이면 '살 만함' 후보 하나를 회의 매수와 같은 길로 · 돌려줌: propose 결과 | null
  async rescueStep(res, snap, now = Date.now()) {
    let got = null;
    try {
      got = this.rsNow; this.rsNow = null;
      if (!got?.rows?.length || !rescueLive(this.cfg)) return null;
      const st = rescueState();
      if (!st || st.mode !== 'live') return null;
      const cand = got.rows.filter(x => x.rs?.v === 1).sort((a, b) => (b.rs.s || 0) - (a.rs.s || 0) || (b.total - b.need) - (a.total - a.need)); // 센 것 → 문턱에 가까운 것
      let x = null, why = '';
      for (const c of cand) { why = this.rescueNo(c, st, now); if (!why) { x = c; break; } }
      if (!x) { if (cand.length && why) this.log?.(`🔍 구조 매수 안 함 (${why})`); return null; }
      const pick = snap?.picks?.find(p => p.market === x.m);
      const px = +pick?.ticker?.price;
      if (!pick || !(px > 0)) return null;
      const plan = { stop_price: px * (1 - x.sp / 100), target_price: px * (1 + x.tp / 100) };
      const off = entryOff(this.cfg, 'rescue', now, () => this.ghostOf?.(pick, plan) || null); // 🧭 유형 성적이 확실히 나쁘면 쉼
      if (off) { if (now - (this.rescueOffSaid || 0) > 3600e3) { this.rescueOffSaid = now; this.ui.say('ZEN', `🔍 구조 매수: 조건은 맞지만 '🔍 구조' 매수가 ${off.why}라 쉬는 중이에요 (그림자 기록은 계속).`); } return 'entryoff'; }
      const ids = (x.rs.f || []).filter(id => st.rules.some(r => r.id === id && r.side === 'pro')).slice(0, 2);
      const rk = ids.map(id => ruleKo(st.rules.find(r => r.id === id))).join(' · ');
      this.ui.say('ZEN', `🔍 구조 매수: ${pick.name || x.m} 점수 ${x.total}점은 문턱(${x.need}) 아래지만, 문턱 아래 후보 규칙 v${st.rv}에서 이득 쪽(${rk || '—'})이 맞고 손해 쪽은 없어요. 기록상 증명된 규칙이라 평소 매수 절차(모든 막기·크기 바닥 그대로)로 넘깁니다.`);
      const r = {
        market: x.m, name: pick.name || x.m.replace(/^KRW-/, ''), pick, regime: res?.regime, decision: 'BUY', board: res?.board || [],
        plan, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: this.needConf(), noCal: true },
        zen: { thesis: `🔍 구조 매수 (규칙 v${st.rv}): ${rk || (x.rs.f || []).join(', ')}`, invalidation: '', key_evidence: [] },
        debate: [], analysts: {}, via: 'rescue', lessonIds: res?.lessonIds || [], ...(x.ip ? { ip: x.ip } : {}),
      };
      const tag = (await this.propose(r)) || 'buy';
      if (tag === 'buy' || tag === 'probe') { const s2 = rescueState(); if (s2 && s2.rv === st.rv) { s2.buys = [...(s2.buys || []), now].slice(-RESCUE.buyKeep); save(RESCUE_KEY, s2); } }
      return tag;
    } catch { return null; }
  },
};

// ── 📸 · 📋 한 줄 ──────────────────────────────────────────────────────────
const tradeStats = (cfg, list = null) => {
  const md = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'hand' ? 'hand' : 'dry';
  const ts = (list || trades()).filter(t => t?.via === 'rescue' && (t.mode || 'dry') === md && !t.gone);
  const pnl = ts.reduce((s, t) => s + (fin(t.pnl) ? t.pnl : 0), 0), pcts = ts.map(t => t.pct).filter(fin);
  return { n: ts.length, win: ts.length ? Math.round(ts.filter(t => t.pnl > 0).length / ts.length * 100) : null, pnl: Math.round(pnl), avg: pcts.length ? r2(mean(pcts)) : null };
};
export function rescueSummary(cfg = {}, list = preds(), now = Date.now()) {
  if (modeOf(cfg) === 'off') return { off: true };
  const st = rescueSync(list, now);
  if (!st) return { st: null, n: belowCount(list) };
  return { st, g: proofOf(list, st.rv, st.f || 0), act: st.mode === 'live' && rescueLive(cfg) };
}
export function rescueKit(cfg = {}, list = preds(), now = Date.now()) {
  const s = rescueSummary(cfg, list, now);
  if (s.off) return ['⚙ 끔', ''];
  if (!s.st) return ['모으는 중', `문턱 아래 ${s.n}/${RESCUE.needN}묶음`];
  const st = s.st, g = s.g;
  const state = st.mode === 'live' ? (s.act ? '✓ 실전' : modeOf(cfg) === 'shadow' ? '증명됨 (⚙ 그림자)' : '증명됨 (⚡스캘핑에서만)') : '👻 그림자';
  return [state, `v${st.rv} · ${g.n}/${RESCUE.minN}묶음 · ${g.B}/${RESCUE.minDays}일 · t ${g.t ?? '—'}`];
}

// ── 기록 탭 카드 '🔍 구조 매수' ──────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}`);
const kst = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '—');
const won = n => (n == null ? '—' : `${n > 0 ? '+' : ''}${Math.round(n).toLocaleString()}원`);
// list: 예측 기록 · cfg: 설정 · tl: 거래 일지 (없으면 읽음) · msg: '다시 맞추기' 뒤 한 줄
export function rescueCard(list = preds(), cfg = {}, now = Date.now(), msg = '', tl = null) {
  const note = msg ? `<p class="note">${esc(msg)}</p>` : '';
  const how = `<p class="note">문턱 아래 후보끼리 따로 맞춘 고정 규칙에서 이득 쪽이 맞고 손해 쪽이 하나도 안 맞으면 '살 만함'. 기록만 하다가(그림자) "규칙대로 팔았으면"(비용 뺌) 평균이 +로 증명되면(${RESCUE.minN}묶음 · ${RESCUE.minDays}일 · t 기준 · 앞뒤 절반 · 같은 날 나머지 문턱 아래보다 나음도 t 기준 · ${RESCUE.looks}번 연속 · 못 넘은 확인마다 기준이 올라감) ⚡스캘핑 자동에서 회의 매수와 같은 절차로 삽니다 (1시간 ${RESCUE.perHour}번까지 · 오토 모드 횟수·고른 코인 그대로 · 크기 바닥 그대로 · AI 0원).</p>`;
  if (modeOf(cfg) === 'off') return `<p><b>⚙ 꺼짐</b> · 판정도 기록도 안 해요 (예전 그대로).</p>${how}${note}`;
  const st = rescueSync(list, now);
  if (!st) return `<p><b>기록 모으는 중</b> · 문턱 아래 묶음 ${belowCount(list)}/${RESCUE.needN}개 (같은 코인 60분 안은 1개). 모이면 규칙을 한 번 맞추고 고정해요.</p>${how}${note}`;
  const live = st.mode === 'live', act = live && rescueLive(cfg);
  const days = st.at ? Math.max(1, Math.round((now - st.at) / 86400e3)) : 0;
  const state = live ? `✓ 실전 (${kst(st.since)}부터)${act ? '' : modeOf(cfg) === 'shadow' ? ' · ⚙ 그림자라 실제로는 안 삼' : ' · ⚡스캘핑에서만 삼'}` : `👻 그림자 ${days}일째${st.rev ? ` (${kst(st.rev)} 되돌림 뒤 다시 증명 중)` : ''}`;
  const pro = st.rules.filter(r => r.side === 'pro'), con = st.rules.filter(r => r.side === 'con');
  const head = `<p><b>${esc(state)}</b> · v${st.rv} (${kst(st.at)} 맞춤 · 그때 문턱 아래 ${st.n ?? '—'}묶음) · 규칙 ${st.rules.length}개 (이득 쪽 ${pro.length} · 손해 쪽 ${con.length})<br><small class="muted">다음 확인: 한국 날짜가 바뀐 뒤 첫 회의 · ${live ? `최근 ${RESCUE.revDays}일 실전 줄 평균이 손해이고 t ≤ ${RESCUE.revT}이면 그림자로 되돌려요` : `${RESCUE.minN}묶음·${RESCUE.minDays}일 넘고 t가 기준을 ${RESCUE.looks}번 연속 넘으면 실전`}.</small></p>`;
  const ruleH = st.rules.length ? st.rules.slice(0, 8).map(r => `<div class="row"><span>${r.side === 'pro' ? '👍' : '👎'} ${esc(ruleKo(r))}</span><small>${r.n}건 · 나머지보다 ${sg(r.contrast)}%p · t ${r.t}</small></div>`).join('') + (st.rules.length > 8 ? `<p class="note">… 외 ${st.rules.length - 8}개</p>` : '')
    : '<p class="note">문턱 아래 후보에서 기준(t 3 · 앞뒤 절반 · 원래 값 방향)을 넘게 갈린 구간이 없어 규칙 0개예요 (살 만함 판정 없음).</p>';
  // 오늘 · 증명
  const today = kstDay(now), td = (list || []).filter(p => p?.src === 'TEAM' && p.rs?.rv === st.rv && kstDay(Date.parse(p.at)) === today);
  const todayH = `<p>오늘 문턱 아래 판정 ${td.length}건 · 살 만함 ${td.filter(p => p.rs.v === 1).length}건${td.some(p => p.rs.v === 1 && p.ip && p.ip.v !== 'B') ? ` (그중 🔍 다인 안 사기·대기 ${td.filter(p => p.rs.v === 1 && p.ip && p.ip.v !== 'B').length}건은 안 삼)` : ''}</p>`;
  const K = krwPerPct(cfg, tl), g = proofOf(list, st.rv, st.f || 0, K), ok = (b, t) => `${b ? '✓' : '✗'} ${t}`;
  const krw = g.krw;
  const proofH = `<div class="grid3"><div><span>살 만함 묶음</span><b>${g.n}/${RESCUE.minN}</b><span>날짜 ${g.B}/${RESCUE.minDays}일 · 줄 ${(list || []).filter(p => p?.src === 'TEAM' && p.rs?.v === 1 && p.rs.rv === st.rv && fin(p.xr)).length}건</span></div>`
    + `<div><span>규칙대로 팔았으면 (묶음 평균)</span><b class="${cls(g.mean)}">${g.mean == null ? '—' : `${sg(g.mean)}%`}</b><span>${krw == null ? '—' : `≈ ${sg(krw)}원/건`}</span></div>`
    + `<div><span>날짜별 t</span><b>${g.t ?? '—'}</b><span>기준 ${g.crit ?? '—'} (p ${+g.p.toFixed(4)}${g.f ? ` · 못 넘은 확인 ${g.f}번` : ''})</span></div></div>`
    + `<p class="note">${esc([ok(g.h1 > 0 && g.h2 > 0, `앞·뒤 절반(날짜 순) ${sg(g.h1)} · ${sg(g.h2)}`), ok(g.raw > 0, `안 자른 평균 ${sg(g.raw)}`), g.vsB >= 2 ? ok(g.vsOk, `같은 날 나머지 문턱 아래보다 ${sg(g.vs)}%p (${g.vsB}/${RESCUE.minDays}일 · t ${g.vsT ?? '—'} · 기준 ${g.vsCrit ?? '—'})`) : `— 같은 날 나머지 문턱 아래와 비교할 날 모자람 (${g.vsB}/${RESCUE.minDays}일)`, `연속 통과 ${live ? RESCUE.looks : st.looks || 0}/${RESCUE.looks}`].join(' · '))}<br>`
    + `값 = 문턱 아래 '살 만함' 후보를 회의 가격에 샀다면 "규칙대로 팔았으면"(손절·목표·20분 점검·60분, 비용 뺌) · 같은 코인 60분 안은 첫 번만 · 평균은 −2~+2.5%로 잘라서 · 1%p ≈ ${g.k.toLocaleString()}원 (같은 모드 최근 거래 · 모자라면 ${RESCUE.krw}원) · 이 버전(v${st.rv}) · 실전에서 살 수 있는 줄만 (🔍 다인 안 사기·대기 · 스테이블 · 손절·목표 없음 뺌).</p>`;
  const rvH = live ? (() => { const rv = rescueRevert(list, st, now); return `<p class="note">실전 최근 ${RESCUE.revDays}일: ${rv.n}묶음 · ${rv.B}일 · 날짜 평균 ${sg(rv.day)}% · t ${rv.t ?? '—'} (평균 < 0 이고 t ≤ ${RESCUE.revT} 이면 되돌림)</p>`; })() : '';
  // 실제 거래
  const ts = tradeStats(cfg, tl), buys = (st.buys || []).filter(t => now - t < 3600e3).length;
  const tradeH = `<div class="grid3"><div><span>실제 '🔍 구조' 거래</span><b>${ts.n}건</b><span>이긴 비율 ${ts.win ?? '—'}%</span></div><div><span>손익 합계</span><b class="${cls(ts.pnl)}">${ts.n ? won(ts.pnl) : '—'}</b><span>평균 ${ts.avg == null ? '—' : `${sg(ts.avg)}%`}</span></div><div><span>지난 1시간 매수</span><b>${buys}/${RESCUE.perHour}</b><span>번</span></div></div>`;
  const hist = (st.hist || []).slice(0, 5).map(h => `<div class="row"><span>${esc(kst(h.at))} v${h.rv}</span><small>${esc(h.why || h.k)}</small></div>`).join('');
  return head + how + `<h3>규칙 (문턱 아래 후보끼리)</h3>${ruleH}<h3>오늘</h3>${todayH}<h3>증명 (v${st.rv})</h3>${proofH}${rvH}<h3>실제 거래</h3>${tradeH}`
    + (hist ? `<h3>바뀐 기록</h3>${hist}` : '')
    + `<div class="btnrow"><button type="button" id="rescue-recal">🔍 구조 규칙 다시 맞추기</button></div><p class="note">다시 맞추기 = 문턱 아래 기록으로 규칙을 새로 맞추고 새 버전으로 그림자부터 다시 증명해요.</p>${note}`;
}
