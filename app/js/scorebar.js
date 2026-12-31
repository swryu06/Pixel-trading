// 📏 v169 점수 정직하게 (코드 · AI 0원)
//  ① 계산 보기 (calcLines): 회의 화면 결과(lastResult.calc)에 남긴 직원별 계산으로 '최근 분석 후보' 줄을 누르면 점수 계산을 펼침.
//     표시만 (점수판 기록 TEAM 줄엔 안 남김 · 매매 안 바뀜)
//  ⑥ 하루 요약 (폰 저장 'scoreDaily' · 180일): 한국 날짜가 닫히면(그날 채점이 다 끝났거나, 늦어도 날 끝 + 16시간) 그날 점수판(TEAM) 줄을
//     분위기(위험 선호·중립·위험 회피) × 점수대 칸으로 한 번 요약. 칸마다 [묶음 수 · 합 · 제곱합]
//     (값 = "규칙대로 팔았으면" xr · 비용 뺌 · −2~+2.5로 자름 · 같은 코인 60분 안 재회의는 첫 번만 · 묶음은 그날 줄 전부에서 먼저 → 칸끼리 더해도 됨)
//     점수대 = 합계 − 기본 문턱(needBase · 🧮 nbOf) 0.5점 칸 + 합계 절대값 칸 · 회의 수 · 같은 기준이었다면(1.25·1.5·1.75) 통과 수 · 영민 점수 · 같은 회의 안 기준 위−아래
//     하루를 두 번 세지 않게: 마지막으로 요약한 날(last)보다 뒤 날짜만 · 날짜 순 · 아직 안 닫힌 날에서 멈춤 (다음 틱에 다시).
//     처음 켤 때는 기록에 남은 가장 오래된 날을 건너뜀 (보관 정리로 앞부분이 잘렸을 수 있음) · 그 뒤 닫힌 날을 한 번에 채움.
//     요약 안 된 날(오늘 · 아직 채점 중인 날)은 화면(② 검사)에만 기록 줄에서 바로 계산해 더함 (rolling)
//  ② 기준 점수 검사 (읽기만 · 매매 안 바뀜): 분위기마다 점수대별 묶음 수 · 날짜 수 · 날짜별 평균 · 날짜 t
//     + "위험 회피 때 기준을 2점으로 올린 게 돈이 됐나" (위험 회피 날 합계 1~2점 = 기준 2점이 막은 후보) · 영민 점수 두 번 깎임 확인
//  ③ 🛑 통과 구간 브레이크 (⚙ passBrake: auto 기본 / shadow / off): 하루 한 번(닫힌 날만) 분위기마다 통과 구간(기준 ~ 기준+1.5)을 검사
//     기준을 올리기만 함(더 깐깐하게) · 올리기: 마지막으로 바꾼 뒤 날짜 8일↑ · 묶음 20개↑ · 날짜 평균 < 0 (현금보다 못함)
//       · 날짜 t ≤ −max(2, t기준(한쪽 p 0.003 · 자유도 날짜−1)) · 같은 날 바로 아래(기준 −0.5~기준)보다 낫지 않음 · 2번 연속 → +0.5 (최대 +1)
//       (t ≤ −2 그대로면 날마다 겹친 창을 다시 보는 탓에 아무 차이 없는 세계에서도 180일에 15~48%가 우연히 올라감 → 날짜 수로 기준을 높임)
//     내리기 (되돌리기 늦게 · hysteresis): 올린 뒤 새 날짜 8일↑ · 묶음 20개↑ · 올린 기준의 통과 구간 날짜 평균 ≥ 0
//       · 한 단계 낮춘 기준의 통과 구간도 ≥ 0 (내리자마자 다시 올리는 왕복 막기) · 2번 연속 → −0.5
//     바꿀 때마다 날짜·숫자를 기록하고 영민이 말함 · 실제 기준 = 기본 문턱 + 브레이크 (점수판 줄에 need · needBase 둘 다)
//  ⭐ 두 번째 끄기 (⚙ passBrake auto 일 때만 적용): 예전 끄기 규칙(scoreBands)은 그대로 + ⭐ 묶음(기본 문턱 +1.5↑ · 모든 분위기)의
//     날짜 평균이 8일↑·20묶음↑에서 ≤ 0 이면 끔. 한 번 꺼지면(어느 규칙으로든) 다시 켜기는 더 깐깐하게: 꺼진 뒤 새 날짜로
//     ⭐ 묶음 날짜 평균 > 0 (8일↑ · 20묶음↑) + 예전 규칙도 켜짐 → ⭐를 끄기는 예전보다 쉬워지기만 함
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, storeIssue, isEvidenceTeam } from './store.js';
import { preds, STRONG } from './journal.js';
import { tCrit, nbOf, clusterRows, REPLAY } from './numbers.js';
import { riskCrit, heldCrit, famK } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준
import { nameOf } from './names.js';
import { barTable, regOfNb } from './barlow.js'; // 📉 v228.98 지금 기본 기준표

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0; // −0 → 0
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
// 날짜 칸 값들 → { B, m, t } (칸 2개부터 · 흩어짐 0 이면 ±99) — 🔍 감사관 다인·구조 매수와 같은 계산
export const dayT = ds => { const B = ds.length, m = B ? mean(ds) : null, se = B >= 2 ? sd(ds) / Math.sqrt(B) : null; return { B, m, t: m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0 }; };
export const kstDay = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
const dayEnd = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + 86400e3; // 한국 날짜 d 가 끝나는 때 (ms)
export const dayAdd = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);

export const DAILY_KEY = 'scoreDaily'; // 폰 저장: [{ d, r: { 분위기: { c: { 칸: [n, Σ, Σ²] }, m: [회의, 실제 기준 통과, 1.25, 1.5, 1.75], v: [n, Σ영민], w: [회의, Σ, Σ²] } } }] 날짜 순
export const BAR_KEY = 'scoreBar'; // 폰 저장: { v, last(요약한 마지막 날), chk(하루 확인한 날), br: { 분위기: 브레이크 }, star, hist }
// keep: 하루 요약 보관 일수 · waitH: 채점 전 줄이 남은 날을 기다리는 시간 (XR.maxAgeH 16시간: 그 뒤엔 봉이 없어 채점 안 됨)
// minDays·minN: 판단 최소 날짜·묶음 · p·tMin: 브레이크 t 기준 · looks: 연속 확인 · step·cap: 한 번에 올리는 폭·최대 · passW: 통과 구간 너비(⭐ 기준)
// nearW: 바로 아래 칸 너비 · flat: 같은 기준이었다면 · hist: 바뀐 기록 수 · everyMin: 엔진 확인 주기 · starWin: ⭐ 두 번째 끄기 창(최근 날짜)
export const BAR = { keep: 180, waitH: 16, clusterMin: REPLAY.clusterMin, lo: REPLAY.lo, hi: REPLAY.hi, minDays: 8, minN: 20, p: 0.003, tMin: 2, looks: 2, step: 0.5, cap: 1, passW: STRONG.margin, nearW: 0.5, flat: [1.25, 1.5, 1.75], hist: 40, everyMin: 10, starWin: 30 };
// 🌫 v171 회색 구간: 실제 기준(need · 🛑 브레이크 포함) 바로 아래 [need − 0.3, need) 후보를 '샀다면'으로 기록 (점수판 줄 gz:1 · 돈·AI 0)
//  하루 요약 칸 'gz' (점수대 칸과 따로) · 증명 = 8일↑ · 20묶음↑ · 날짜 평균 > 0 · 날짜 t ≥ 브레이크와 같은 기준(barCrit) · 2번 연속
//  ⚙ grayZone auto(기본): 증명된 분위기만 회색 후보를 회의에 넣고 크기 ×0.5 · 증명이 한 번이라도 풀리면 바로 닫음 / shadow 기록·계산만 / off 기록도 안 함
//  🛑 브레이크가 기준을 올린 분위기(⚙ 자동 · add > 0)는 닫아 둠 (그 점수대는 브레이크가 손해로 증명한 곳) · 증명은 기본 기준 아래 줄만 ('gz' 칸)
//  닫기: 전체 기록 증명이 풀리거나 · 연 뒤 새 날짜 closeDays일↑ 평균이 + 가 아니면 (연 뒤 성적만 따로 봄)
export const GRAY = { w: 0.3, size: 0.5, looks: 2, cell: 'gz', closeDays: 3 };
export const GRAY_MODES = ['auto', 'shadow', 'off'];
export const grayMode = cfg => (GRAY_MODES.includes(cfg?.grayZone) ? cfg.grayZone : 'auto');
export const inGray = (total, need) => fin(total) && fin(need) && total < need && total >= rnd(need - GRAY.w, 2) - 1e-9;
export const REGS = ['risk_on', 'neutral', 'risk_off'];
export const REG_KO = { risk_on: '위험 선호', neutral: '중립', risk_off: '위험 회피' };
export const BASE_NEED = { risk_on: 1, neutral: 1.5, risk_off: 2 }; // 예전 기본 기준 (⚙ barLow 끔) · 📉 v228.98 지금 쓰는 표는 barTable() (agents.js scoreNeed 와 같음)
export const regOfNeed = nb => regOfNb(nb); // 📉 v228.98 예전 1·1.5·2 · 낮춘 0.75·1.25·1.75 둘 다 (줄의 needBase = 그 회의 실제 기본 기준 · 점수대는 그 기준에서 잼)
export const BAR_MODES = ['auto', 'shadow', 'off'];
export const barMode = cfg => (BAR_MODES.includes(cfg?.passBrake) ? cfg.passBrake : 'auto');
export const MODE_KO = { auto: '자동', shadow: '그림자 (기록만)', off: '꺼짐' };

// 칸: 합계 − 기본 문턱 (0.5점 간격 · 브레이크 0·+0.5·+1 의 통과 구간·바로 아래를 칸 합으로 만들 수 있게)
export const CELLS = [['f', -Infinity, -0.5], ['n', -0.5, 0], ['p0', 0, 0.5], ['p1', 0.5, 1], ['p2', 1, 1.5], ['s0', 1.5, 2], ['s1', 2, 2.5], ['s2', 2.5, Infinity]];
// 합계 절대값 칸 (같은 기준이었다면 · 위험 회피 날 1~2점)
export const ABS = [['a100', 1, 1.25], ['a125', 1.25, 1.5], ['a150', 1.5, 1.75], ['a175', 1.75, 2], ['a200', 2, Infinity]];
const cellIn = (cs, v) => { if (!fin(v)) return null; for (const [id, lo, hi] of cs) if (v >= lo && v < hi) return id; return null; };
export const relCell = rel => cellIn(CELLS, rel);
export const absCell = tot => cellIn(ABS, tot);
// [lo, hi) 안에 통째로 든 칸들 (기준 + b 에서 본 통과 구간 · 바로 아래)
export const cellsIn = (lo, hi) => CELLS.filter(([, a, z]) => a >= lo - 1e-9 && z <= hi + 1e-9).map(c => c[0]);
export const RBANDS = [
  { id: 'far', ko: '기준 −0.5 아래', cells: cellsIn(-Infinity, -0.5) },
  { id: 'near', ko: '기준 −0.5~0', cells: cellsIn(-0.5, 0) },
  { id: 'pass', ko: '통과 (기준~+1.5)', cells: cellsIn(0, 1.5) },
  { id: 'star', ko: '⭐ (기준 +1.5↑)', cells: cellsIn(1.5, Infinity) },
];
export const ABANDS = [{ id: 'a1', ko: '합계 1~1.5', cells: ['a100', 'a125'] }, { id: 'a15', ko: '합계 1.5~2', cells: ['a150', 'a175'] }, { id: 'a2', ko: '합계 2↑', cells: ['a200'] }];
const STAR_CELLS = cellsIn(STRONG.margin, Infinity);

// ── ⑥ 하루 요약 ──────────────────────────────────────────────────────────
const add3 = (o, k, w) => { if (!k) return; const c = o[k] || (o[k] = [0, 0, 0]); c[0]++; c[1] += w; c[2] += w * w; };
// 한 날짜의 점수판 줄 → 분위기별 요약 (순수 · 같은 입력이면 같은 결과)
export function summarizeDay(rows = []) {
  const r = {}, R = g => (r[g] ||= {}), meets = new Map(), xs = [];
  for (const p of rows || []) {
    if (!isEvidenceTeam(p) || !fin(p.total)) continue; // 🔧 v178: AI 직원이 안 본 줄(ai0)은 빼고 (점수 공식이 다르고 회의·매수 못 함)
    const nb = nbOf(p), g = regOfNeed(nb), t = Date.parse(p.at);
    if (!g || !fin(t)) continue;
    const vb = p.parts?.VIBE; if (fin(vb)) { const o = R(g); o.v ||= [0, 0]; o.v[0]++; o.v[1] += vb; }
    if (p.sv === 171) { const o = R(g); o.b ||= [0, 0]; o.b[0]++; if (fin(p.t0) && p.t0 !== p.total) o.b[1]++; } // 🔁 v171 합계(같은 몰림 한 번만) 줄 수 · 그중 합계가 바뀐 줄 (예전 합계 줄과 섞인 날을 카드에 표시)
    const k = String(p.at), m = meets.get(k), need = fin(p.need) ? p.need : nb;
    if (!m || p.total > m.total) meets.set(k, { g, total: p.total, need });
    if (fin(p.xr) && !p.expired) xs.push({ t, m: p.market, at: k, g, rel: rnd(p.total - nb, 3), tot: p.total, w: clamp(p.xr, BAR.lo, BAR.hi), ...(p.gz && !(fin(p.need) && Math.abs(p.need - nb) > 1e-6) ? { gz: 1 } : {}) }); // 🌫 gz 칸 = 기본 기준 바로 아래 줄만 (🛑 브레이크로 올린 기준 아래 줄은 다른 점수대라 안 섞음)
  }
  for (const m of meets.values()) { const o = R(m.g); o.m ||= [0, 0, 0, 0, 0]; o.m[0]++; if (m.total >= m.need) o.m[1]++; BAR.flat.forEach((f, i) => { if (m.total >= f) o.m[2 + i]++; }); }
  xs.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  for (const x of clusterRows(xs, BAR.clusterMin)) { const o = R(x.g); o.c ||= {}; add3(o.c, relCell(x.rel), x.w); add3(o.c, absCell(x.tot), x.w); if (x.gz) add3(o.c, GRAY.cell, x.w); } // 🌫 v171 회색 구간은 따로 칸 'gz' (점수대 칸 합에는 안 들어감 → 두 번 안 셈)
  // 같은 회의 안: 기본 문턱 위 평균 − 아래 평균 (두 쪽이 다 있는 회의만 · 묶기 전 줄)
  const byM = new Map();
  for (const x of xs) { const a = byM.get(x.at) || { g: x.g, up: [], dn: [] }; (x.rel >= 0 ? a.up : a.dn).push(x.w); byM.set(x.at, a); }
  for (const a of byM.values()) if (a.up.length && a.dn.length) { const o = R(a.g), d = mean(a.up) - mean(a.dn); o.w ||= [0, 0, 0]; o.w[0]++; o.w[1] += d; o.w[2] += d * d; }
  for (const o of Object.values(r)) {
    if (o.c) for (const c of Object.values(o.c)) { c[1] = rnd(c[1], 4); c[2] = rnd(c[2], 4); }
    if (o.w) { o.w[1] = rnd(o.w[1], 4); o.w[2] = rnd(o.w[2], 4); }
    if (o.v) o.v[1] = rnd(o.v[1], 3);
  }
  return r;
}
export function teamByDay(list) {
  const m = new Map();
  for (const p of list || []) { if (p?.src !== 'TEAM') continue; const t = Date.parse(p.at); if (!fin(t)) continue; const d = kstDay(t), a = m.get(d); if (a) a.push(p); else m.set(d, [p]); }
  return m;
}
const pendingRow = p => p.xr === null && !p.expired; // 매도 계획이 있고 아직 "규칙대로 팔았으면" 채점 전
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.r && typeof x.r === 'object';
// 하루 요약 채우기 (순수): days 저장된 요약 · last 마지막으로 요약한 날 → { days, last, added, stop }
export function rollDaily(list, days = [], last = null, now = Date.now()) {
  const today = kstDay(now), by = teamByDay(list), ks = [...by.keys()].sort();
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [], stop: null };
    L = ks[0] < today ? ks[0] : dayAdd(today, -1); // 가장 오래된 날은 앞부분이 잘렸을 수 있어 건너뜀 (그날이 오늘이면 어제까지 닫힌 것으로)
    if (out.length && out.at(-1).d > L) L = out.at(-1).d; // 저장된 요약이 더 뒤까지 있으면 그 뒤부터 (두 번 안 셈)
  }
  const added = [];
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    const rows = by.get(d), end = dayEnd(d);
    if (now < end || (rows.some(pendingRow) && now < end + BAR.waitH * 3600e3)) { stop = d; break; } // 아직 채점 중 → 여기서 멈춤
    const r = summarizeDay(rows);
    if (Object.keys(r).length && !out.some(x => x.d >= d)) { out.push({ d, r }); added.push(d); }
    L = d;
  }
  if (!stop) { const y = dayAdd(today, -1); if (y > L) L = y; } // 기록 없는 날까지 닫힘
  return { days: out.slice(-BAR.keep), last: L, added, stop };
}
// 🔧 v178 칸 규칙 버전: v175~v177 에 닫힌 날 요약엔 AI 직원이 안 본 줄(ai0)이 섞여 있음 → 한 번, 아직 예측 기록으로 다시 만들 수 있는 날을 지우고 다시 요약
//  (예측 기록의 가장 오래된 날은 앞부분이 잘렸을 수 있어 그날까지는 그대로 두고, 그 뒤 날만 다시 · 마지막으로 요약한 날도 그날로 되돌림)
export const DAILY_CV = 178;
export function cvReset(days, last, list) {
  const ks = [...teamByDay(list).keys()].sort();
  if (!ks.length) return { days: days || [], last };
  const k0 = ks[0];
  return { days: (days || []).filter(x => x?.d <= k0), last: typeof last === 'string' && last > k0 ? k0 : last };
}
export const dailyLoad = () => { try { const a = load(DAILY_KEY, []); return Array.isArray(a) ? a.filter(goodRec) : []; } catch { return []; } };
export const barState = () => { try { const s = load(BAR_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 화면용: 저장된 요약 + 아직 요약 안 된 날(오늘 · 채점 중)을 기록 줄에서 바로 (roll: true)
export function dailyAll(list, days = dailyLoad(), last = barState().last) {
  const by = teamByDay(list), L = typeof last === 'string' ? last : null;
  const base = days.filter(x => !L || x.d <= L);
  const roll = [...by.keys()].filter(d => (L ? d > L : !base.some(x => x.d >= d))).sort().map(d => ({ d, r: summarizeDay(by.get(d)), roll: true }));
  return [...base, ...roll];
}

// ── 묶음 통계 ────────────────────────────────────────────────────────────
// recs 요약 · g 분위기 (null = 전부) · cells 칸 · from 이 날 뒤(초과)만 · win 최근 날짜 수 → { n, B, mean(날짜 평균), t, cm(묶음 평균), days }
export function poolOf(recs, g, cells, from = null, win = 0) {
  let rs = (recs || []).filter(x => !from || x.d > from);
  if (win > 0) rs = rs.slice(-win);
  const ds = []; let n = 0, s = 0;
  for (const x of rs) {
    let dn = 0, dsum = 0;
    for (const gg of g ? [g] : REGS) {
      const c = x.r?.[gg]?.c; if (!c) continue;
      for (const id of cells) { const v = c[id]; if (Array.isArray(v) && v[0] > 0 && fin(v[1])) { dn += v[0]; dsum += v[1]; } }
    }
    if (dn > 0) { ds.push({ d: x.d, n: dn, m: dsum / dn }); n += dn; s += dsum; }
  }
  const st = dayT(ds.map(x => x.m));
  return { n, B: st.B, mean: r3(st.m), t: r2(st.t), cm: n ? r3(s / n) : null, days: ds };
}
// 같은 날 짝 차이 (a − b · 두 쪽이 다 있는 날만)
export function pairOf(a, b) {
  const mb = new Map((b?.days || []).map(x => [x.d, x.m]));
  const st = dayT((a?.days || []).filter(x => mb.has(x.d)).map(x => x.m - mb.get(x.d)));
  return { B: st.B, mean: r3(st.m), t: r2(st.t) };
}
// 분위기 하나의 회의·영민·같은 회의 안 차이 합
export function metaOf(recs, g) {
  const m = [0, 0, 0, 0, 0], v = [0, 0], wd = [];
  for (const x of recs || []) {
    const o = x.r?.[g]; if (!o) continue;
    if (Array.isArray(o.m)) o.m.forEach((k, i) => { if (fin(k)) m[i] += k; });
    if (Array.isArray(o.v) && fin(o.v[0]) && fin(o.v[1])) { v[0] += o.v[0]; v[1] += o.v[1]; }
    if (Array.isArray(o.w) && o.w[0] > 0 && fin(o.w[1])) wd.push(o.w[1] / o.w[0]);
  }
  const w = dayT(wd);
  return { meet: m[0], pass: m[1], flat: m.slice(2), vn: v[0], vibe: v[0] ? r2(v[1] / v[0]) : null, wB: w.B, wMean: r3(w.m), wT: r2(w.t) };
}

// ── ③ 🛑 통과 구간 브레이크 ───────────────────────────────────────────────
export const barCrit = B => Math.max(BAR.tMin, (B >= 2 ? tCrit(BAR.p, B - 1) : null) ?? 99);
// 통과 구간 검사 (순수): b 지금 올린 폭 · from 마지막으로 바꾼 날 (그 뒤 날짜만)
export function passTest(recs, g, b = 0, from = null) {
  const pass = poolOf(recs, g, cellsIn(b, b + BAR.passW), from), near = poolOf(recs, g, cellsIn(b - BAR.nearW, b), from), vs = pairOf(pass, near);
  const enough = pass.B >= BAR.minDays && pass.n >= BAR.minN, crit = r2(barCrit(pass.B));
  const better = vs.B >= 2 && vs.mean > 0; // 같은 날 바로 아래보다 나으면 점수가 순서는 맞힘 → 기준 탓이 아님
  const bad = enough && pass.mean < 0 && pass.t != null && pass.t <= -crit && !better;
  let lower = null;
  if (b > 0) {
    const lo = poolOf(recs, g, cellsIn(b - BAR.step, b - BAR.step + BAR.passW), from);
    lower = { ok: enough && pass.mean >= 0 && lo.B >= BAR.minDays && lo.n >= BAR.minN && lo.mean >= 0, B: lo.B, n: lo.n, mean: lo.mean };
  }
  return { pass, near, vs, enough, crit, bad, lower };
}
const lastDay = recs => (recs?.length ? recs.at(-1).d : null);
// 하루 한 번 (순수): 브레이크 하나 → { st, change }
//  새로 요약된 날(이 분위기 · 마지막 확인 뒤)이 없으면 확인으로 안 셈 (같은 자료로 '2번 연속'이 안 되게)
export function brakeStep(st0, recs, g, now = Date.now()) {
  const st = { b: 0, from: null, up: 0, dn: 0, seen: null, chk: null, ...(st0 && typeof st0 === 'object' ? st0 : {}) };
  if (!fin(st.b) || st.b < 0) st.b = 0;
  const ld = lastDay(recs);
  const fresh = (recs || []).some(x => (!st.seen || x.d > st.seen) && (!st.from || x.d > st.from) && x.r?.[g]);
  if (!ld || !fresh) return { st, change: null };
  st.seen = ld;
  const T = passTest(recs, g, st.b, st.from);
  if (T.bad) { st.up = Math.min(BAR.looks, (st.up || 0) + 1); st.dn = 0; } else { st.up = 0; st.dn = T.lower?.ok ? Math.min(BAR.looks, (st.dn || 0) + 1) : 0; }
  st.chk = { day: kstDay(now), B: T.pass.B, n: T.pass.n, m: T.pass.mean, t: T.pass.t, crit: T.crit, vs: T.vs.mean, vsB: T.vs.B, bad: T.bad, ...(T.lower ? { lo: T.lower.ok, loB: T.lower.B, loM: T.lower.mean } : {}) };
  let change = null;
  if (st.up >= BAR.looks && st.b < BAR.cap) change = { g, kind: 'up', from: st.b, to: rnd(Math.min(BAR.cap, st.b + BAR.step), 2), B: T.pass.B, n: T.pass.n, m: T.pass.mean, t: T.pass.t, crit: T.crit };
  else if (st.dn >= BAR.looks && st.b > 0) change = { g, kind: 'down', from: st.b, to: rnd(Math.max(0, st.b - BAR.step), 2), B: T.pass.B, n: T.pass.n, m: T.pass.mean, t: T.pass.t, loM: T.lower?.mean ?? null };
  if (change) Object.assign(st, { b: change.to, from: ld, up: 0, dn: 0, at: now });
  return { st, change };
}
// 🌫 회색 구간 검사 (순수): 분위기 하나 · 모든 날짜
//  held (🔧 v176 검사): 열린 동안은 열 때 K 로 고정한 기준 (undefined = 지금 K · null = v176 전에 열림 → 예전 기준)
export function grayTest(recs, g, held = undefined) {
  const P = poolOf(recs, g, [GRAY.cell]), crit = r2(held === undefined ? riskCrit(P.B, barCrit, REGS.length) : heldCrit(P.B, barCrit, REGS.length, held)), enough = P.B >= BAR.minDays && P.n >= BAR.minN;
  return { n: P.n, B: P.B, mean: P.mean, t: P.t, cm: P.cm, crit, enough, ok: enough && P.mean > 0 && P.t != null && P.t >= crit };
}
// 🌫 하루 한 번 (순수): 열기 = 증명 2번 연속 · 닫기 = 증명이 한 번이라도 풀림 또는 연 뒤 새 날짜 성적이 + 가 아님 · 이 분위기 새 회색 기록이 없으면 확인으로 안 셈
//  braked: 🛑 브레이크가 이 분위기 기준을 실제로 올림 → 바로 닫고 증명 횟수 0 (브레이크가 풀린 뒤 새로 2번)
export function grayStep(s0, recs, g, now = Date.now(), braked = false) {
  const s = { open: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = lastDay(recs);
  if (braked) {
    const was = s.open === true; Object.assign(s, { open: false, up: 0, ...(ld ? { seen: ld } : {}) });
    return { s, change: was ? { g, kind: 'gclose', why: 'brake' } : null };
  }
  const fresh = (recs || []).some(x => (!s.seen || x.d > s.seen) && x.r?.[g]?.c?.[GRAY.cell]);
  if (!ld || !fresh) return { s, change: null };
  s.seen = ld;
  const T = grayTest(recs, g, s.open ? (s.k ?? null) : undefined);
  s.chk = { day: kstDay(now), B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, ok: T.ok };
  let change = null;
  if (!s.open) { s.up = T.ok ? Math.min(GRAY.looks, (s.up || 0) + 1) : 0; if (s.up >= GRAY.looks && refOk(`gray:${g}`, refDay(T), { ko: `🌫 회색 구간 ${g}`, now })) change = { g, kind: 'gopen', B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit }; }
  else {
    const A = poolOf(recs, g, [GRAY.cell], typeof s.from === 'string' ? s.from : null); // 연 뒤 새 날짜만
    s.chk.aB = A.B; s.chk.aM = A.mean;
    if (!T.ok) change = { g, kind: 'gclose', B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit };
    else if (typeof s.from === 'string' && A.B >= GRAY.closeDays && !(A.mean > 0)) change = { g, kind: 'gclose', why: 'after', B: A.B, n: A.n, m: A.mean, t: A.t, crit: T.crit };
  }
  if (change) Object.assign(s, { open: change.kind === 'gopen', up: 0, at: now, from: change.kind === 'gopen' ? ld : null, k: change.kind === 'gopen' ? famK() : null });
  return { s, change };
}
// 회의에 넘기는 열린 회색 구간: { 분위기: true } (⚙ 자동 · 증명돼 열린 분위기만 · 그림자·끔이면 {})
//  🛑 브레이크가 실제로 기준을 올린 분위기는 빼요 (하루 확인 전이라도)
export function grayOf(cfg, st = barState()) {
  if (grayMode(cfg) !== 'auto') return {};
  const bk = brakeOf(cfg, st);
  return Object.fromEntries(REGS.filter(g => st.gray?.[g]?.open === true && !(bk[g]?.add > 0)).map(g => [g, true]));
}
// ⭐ 하루 한 번 (순수): oldOn 예전 규칙(scoreBands) 켜짐? → { s, change }
export function starStep(s0, recs, oldOn = true, now = Date.now()) {
  const s = { off: false, from: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = lastDay(recs);
  const P = poolOf(recs, null, STAR_CELLS, s.from, s.off ? 0 : BAR.starWin);
  s.chk = { day: kstDay(now), B: P.B, n: P.n, m: P.mean, t: P.t };
  const enough = P.B >= BAR.minDays && P.n >= BAR.minN;
  let change = null;
  if (!s.off) {
    if (oldOn === false) change = { kind: 'off', why: 'old' };
    else if (enough && P.mean <= 0) change = { kind: 'off', why: 'xr', B: P.B, n: P.n, m: P.mean };
  } else if (oldOn !== false && enough && P.mean > 0) change = { kind: 'on', B: P.B, n: P.n, m: P.mean };
  if (change) Object.assign(s, { off: change.kind === 'off', why: change.why || null, from: ld, at: now });
  return { s, change };
}
// ⭐ 지금 켜짐? (회의·크기·선발대 등 ⭐ 전용 기능이 다 이걸 봄 · engine.starOn)
//  ⚙ 가산점 끔 → 꺼짐 · ⚙ passBrake 그림자·끔 → 예전 규칙 그대로 · 자동 → 예전 규칙이 켜짐 + 두 번째 끄기에 안 걸림
export function starGate(cfg, oldOn, st = barState()) {
  if (cfg?.strongBonus === false) return false;
  if (barMode(cfg) !== 'auto') return !!oldOn;
  return !!oldOn && !st?.star?.off;
}
// 예전 규칙이 ⭐를 끈 순간 잠금 (다시 켜기는 새 날짜 증명 뒤) · 이미 잠겼으면 안 씀
export function starLatch(cfg, now = Date.now(), why = 'old') {
  if (barMode(cfg) === 'off') return false;
  const st = barState();
  if (st.star?.off) return false;
  const recs = dailyLoad();
  st.star = { ...(st.star || {}), off: true, why, from: lastDay(recs), at: now };
  st.hist = [{ at: now, day: kstDay(now), g: 'star', kind: 'off', why, mode: barMode(cfg) }, ...(st.hist || [])].slice(0, BAR.hist);
  save(BAR_KEY, st);
  return true;
}
// 회의에 넘기는 올린 기준: { 분위기: { add(실제로 더함 · 그림자면 0), sh(계산한 폭), why } }
export function brakeOf(cfg, st = barState()) {
  const mode = barMode(cfg), out = {};
  if (mode === 'off') return out;
  for (const g of REGS) {
    const b = Math.min(BAR.cap, st.br?.[g]?.b); // 백업 복원 등으로 이상한 값이 와도 최대 +1
    if (!(fin(b) && b > 0)) continue;
    const h = (st.hist || []).find(x => x.g === g && x.kind === 'up');
    out[g] = { add: mode === 'auto' ? b : 0, sh: b, why: h ? `통과 후보가 ${h.B}일간 ${sgn(h.m)}%` : '통과 구간 성적이 손해' };
  }
  return out;
}
// 엔진 틱 (10분마다 · 실패해도 매매와 무관): 하루 요약 채우기 → 어제까지 다 채웠으면 하루 한 번 브레이크·⭐ 확인
//  oldOn: () => 예전 ⭐ 규칙 (필요할 때만 계산) · 돌려줌: { added, changes, star, wait } | null (오늘 확인 끝)
export function barTick(cfg, now = Date.now(), { list = null, oldOn = null } = {}) {
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null; // 🛡 v170 점수판 기록이 깨진 동안은 요약·확인 안 함 (빈/일부 기록으로 날짜를 닫으면 고친 뒤에도 영영 빠짐)
  const st = barState(), today = kstDay(now);
  if (st.chk === today && st.v === 1 && st.cv === DAILY_CV) return null;
  const L = list || preds();
  let days = dailyLoad(), redo = false;
  if (st.cv !== DAILY_CV) { const c = cvReset(days, st.last, L); redo = c.days.length !== days.length; days = c.days; st.last = c.last; st.cv = DAILY_CV; } // 🔧 v178 한 번 다시 요약
  const R = rollDaily(L, days, st.last, now);
  if (R.added.length || redo) save(DAILY_KEY, R.days);
  st.v = 1; st.last = R.last;
  if (!R.last || R.last < dayAdd(today, -1)) { save(BAR_KEY, st); return { added: R.added, changes: [], star: null, wait: true }; }
  const mode = barMode(cfg), changes = [];
  let star = null;
  if (mode !== 'off') {
    st.br = st.br && typeof st.br === 'object' ? st.br : {};
    for (const g of REGS) {
      const { st: s, change } = brakeStep(st.br[g], R.days, g, now);
      st.br[g] = s;
      if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: today, ...change, mode }, ...(st.hist || [])].slice(0, BAR.hist); }
    }
    // ⚙ 가산점 끔이면 ⭐ 검사·잠금을 아예 건너뜀 (예전 규칙이 ⚙ 때문에 꺼진 걸 '성적 나빠서 꺼짐'으로 잠그면 ⚙을 다시 켜도 안 돌아옴)
    const so = cfg?.strongBonus === false ? { s: st.star, change: null } : (() => {
      let old = true; try { old = typeof oldOn === 'function' ? oldOn() !== false : oldOn !== false; } catch { old = true; }
      return starStep(st.star, R.days, old, now);
    })();
    if (so.s !== undefined) st.star = so.s;
    if (so.change) { star = { ...so.change, mode }; st.hist = [{ at: now, day: today, g: 'star', ...so.change, mode }, ...(st.hist || [])].slice(0, BAR.hist); }
  }
  const gm = grayMode(cfg); // 🌫 v171 회색 구간 (브레이크 ⚙과 따로)
  if (gm === 'off') delete st.gray; // ⚙ 끔 → 증명 기록도 지움 (다시 켜면 새로 2번 증명 · 몇 달 묵은 증명으로 바로 열리지 않게)
  else {
    st.gray = st.gray && typeof st.gray === 'object' ? st.gray : {};
    const bk = brakeOf(cfg, st);
    for (const g of REGS) {
      const { s, change } = grayStep(st.gray[g], R.days, g, now, bk[g]?.add > 0);
      st.gray[g] = s;
      if (change) { changes.push({ ...change, mode: gm }); st.hist = [{ at: now, day: today, ...change, mode: gm }, ...(st.hist || [])].slice(0, BAR.hist); }
    }
  }
  st.chk = today;
  save(BAR_KEY, st);
  return { added: R.added, changes, star, wait: false };
}
// 바뀐 기준 알림 글 (영민 · 대표님께)
export const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
export function changeText(c) {
  if (c.kind === 'gopen') return `🌫 ${REG_KO[c.g]} 회색 구간(기준 −${GRAY.w}~기준) ${c.mode && c.mode !== 'auto' ? '증명됨' : '열림'}: 샀다면 ${c.B}일간 ${sgn(c.m)}% (묶음 ${c.n}개 · t ${sgn(c.t)} ≥ ${c.crit} · ${GRAY.looks}번 연속) → ${c.mode && c.mode !== 'auto' ? '그림자: 회의엔 안 넣음' : `회의에 넣고 크기는 보통 통과 매수의 절반 (회색 ×${GRAY.size} × ⭐ 미만 ×0.5 = 평소의 ×0.25 · 찔끔 바닥도 절반)`}`;
  if (c.kind === 'gclose' && c.why === 'brake') return `🌫 ${REG_KO[c.g]} 회색 구간 닫힘: 🛑 브레이크가 기준을 올려서 (그 점수대는 손해로 증명됨) → 브레이크가 풀린 뒤 새로 ${GRAY.looks}번 증명해야 열려요`;
  if (c.kind === 'gclose' && c.why === 'after') return `🌫 ${REG_KO[c.g]} 회색 구간 닫힘: 연 뒤 ${c.B}일간 샀다면 ${sgn(c.m)}% (+ 가 아님) → 다시 기록만`;
  if (c.kind === 'gclose') return `🌫 ${REG_KO[c.g]} 회색 구간 닫힘: 샀다면 ${c.B}일간 ${sgn(c.m)}% (t ${sgn(c.t)} · 기준 ${c.crit}) → 증명이 풀려 다시 기록만`;
  const base = barTable()[c.g], from = rnd(base + c.from, 2), to = rnd(base + c.to, 2);
  return c.kind === 'up'
    ? `🛑 ${REG_KO[c.g]} 기준 ${from} → ${to} (통과 후보가 ${c.B}일간 ${sgn(c.m)}% · 묶음 ${c.n}개 · t ${sgn(c.t)} ≤ −${c.crit} · ${BAR.looks}번 연속)`
    : `🛑 ${REG_KO[c.g]} 기준 ${from} → ${to} (올린 기준의 통과 후보가 ${c.B}일간 ${sgn(c.m)}% · 한 단계 낮춰도 ${sgn(c.loM)}% · ${BAR.looks}번 연속 → 되돌림)`;
}
export function starText(c) {
  if (c.kind === 'on') return `⭐ 가산점 다시 켜짐: 꺼진 뒤 ⭐ 후보가 ${c.B}일간 ${sgn(c.m)}% (묶음 ${c.n}개 · 비용 뺌)`;
  return c.why === 'xr' ? `⭐ 가산점 꺼짐 (두 번째 검사): ⭐ 후보를 규칙대로 팔았으면 ${c.B}일간 ${sgn(c.m)}% (묶음 ${c.n}개 · 비용 뺌) → 다시 켜려면 새 날짜 ${BAR.minDays}일↑에서 + 이어야 해요`
    : `⭐ 가산점 꺼짐 (⭐ 점수대 성적) → 다시 켜려면 새 날짜 ${BAR.minDays}일↑·묶음 ${BAR.minN}개↑에서 ⭐ 후보 평균이 + 이어야 해요`;
}

// ── ② 기준 점수 검사 ─────────────────────────────────────────────────────
export function barCheck(list = preds(), now = Date.now(), days = dailyLoad(), st = barState()) {
  const recs = dailyAll(list, days, st.last), out = { days: days.length, roll: recs.filter(x => x.roll).length, last: st.last || null, regs: {} };
  for (const g of REGS) {
    const bands = RBANDS.map(b => ({ id: b.id, ko: b.ko, ...pick(poolOf(recs, g, b.cells)) }));
    const abs = ABANDS.map(b => ({ id: b.id, ko: b.ko, ...pick(poolOf(recs, g, b.cells)) }));
    const meta = metaOf(recs, g);
    if (!meta.meet && !bands.some(b => b.n)) continue;
    out.regs[g] = { bands, abs, meta };
  }
  // 위험 회피 날 합계 1~2점: 기준이 1점이었다면 통과 · 2점이라 막힌 후보
  const ro = poolOf(recs, 'risk_off', ['a100', 'a125', 'a150', 'a175']);
  out.q = { ...pick(ro), ...answerOf(ro) };
  // 영민 점수 두 번 깎임: 위험 회피 날 영민 점수가 다른 날보다 낮은가
  const vOf = g => out.regs[g]?.meta || { vn: 0, vibe: null };
  const vOff = vOf('risk_off'), others = ['risk_on', 'neutral'].map(vOf).filter(x => x.vn), vn = others.reduce((s, x) => s + x.vn, 0);
  const vOther = vn ? r2(others.reduce((s, x) => s + x.vibe * x.vn, 0) / vn) : null;
  out.vibe = { off: vOff.vibe, offN: vOff.vn, other: vOther, otherN: vn, dbl: vOff.vn >= BAR.minN && vn >= BAR.minN && vOff.vibe != null && vOther != null && vOff.vibe <= vOther - 0.3 };
  return out;
}
const pick = p => ({ n: p.n, B: p.B, mean: p.mean, t: p.t, cm: p.cm });
function answerOf(p) {
  if (p.n < BAR.minN || p.B < BAR.minDays) return { ans: 'wait', txt: `아직 판단 못 함 (위험 회피 날 합계 1~2점 후보 묶음 ${p.n}/${BAR.minN}개 · 날짜 ${p.B}/${BAR.minDays}일)` };
  const crit = barCrit(p.B);
  if (p.mean < 0 && p.t <= -crit) return { ans: 'yes', txt: `예: 기준 2점이 막은 후보(합계 1~2점)를 샀다면 날짜 평균 ${sgn(p.mean)}% (비용 뺌 · ${p.B}일 · t ${sgn(p.t)}) → 올린 기준이 손해를 막았어요` };
  if (p.mean > 0 && p.t >= crit) return { ans: 'no', txt: `아니요: 기준 2점이 막은 후보(합계 1~2점)가 날짜 평균 ${sgn(p.mean)}% (비용 뺌 · ${p.B}일 · t ${sgn(p.t)}) → 벌 기회를 막았어요 (기준을 낮추는 건 따로 증명 전엔 안 함)` };
  return { ans: 'flat', txt: `차이가 분명하지 않아요: 막은 후보 날짜 평균 ${sgn(p.mean)}% (${p.B}일 · t ${sgn(p.t)} · 기준 ±${r2(crit)})` };
}

// ── ① 계산 보기 ──────────────────────────────────────────────────────────
// r: 회의 화면 결과 (lastResult: board · calc · need · needBase · bar · regime · vr · pre) · market → 글 줄들 (이스케이프는 화면에서)
const nm = (v, d = 2) => (fin(+v) ? String(rnd(+v, d)).replace('-', '−') : '—');
export function calcLines(r, market) {
  const b = (r?.board || []).find(x => x?.market === market), c = r?.calc?.[market];
  if (!b) return ['이 후보 기록이 없어요'];
  if (!c || typeof c !== 'object') return [`합계 ${sgn(b.total)}점 · 계산 기록이 없는 회의예요 (v169 전 · 다음 회의부터 보여요)`];
  const L = [], s = (Array.isArray(c.s) ? c.s : []).filter(x => Array.isArray(x) && x.length >= 5 && typeof x[0] === 'string' && x.slice(1).every(v => fin(+v)));
  const nd = Array.isArray(c.nd) ? c.nd.filter(a => typeof a === 'string') : [];
  L.push(`직원 점수: 자료 있는 직원 ${s.length}명${nd.length ? ` (자료 없는 ${nd.map(nameOf).join('·')} 빼고)` : ''}`);
  const z = [];
  for (const [a, raw, w, cv, pts] of s) {
    if (!+raw && !+pts) { z.push(nameOf(a)); continue; }
    L.push(`· ${nameOf(a)} ${sgn(raw)}${rnd(cv, 3) !== rnd(raw, 3) ? ` → 📏 환산 ${sgn(cv)}` : ''} × 성적 가중치 ${nm(w)} = ${sgn(pts)}점`);
  }
  if (z.length) L.push(`· 0점: ${z.join('·')}`);
  if (Array.isArray(c.q) && fin(+c.q[0]) && fin(+c.q[1])) L.push(`차트 품질 점수 q ${nm(c.q[0])} × ${nm(c.q[1])} = ${sgn(c.q[0] * c.q[1])}점`);
  L.push(`이미 오른 정도 보정 ${fin(+c.ch) && +c.ch ? `${sgn(c.ch)}점` : '0점 (학습이 확인 전이거나 평균 후보)'}`);
  if (fin(+c.sq) && +c.sq) L.push(`🗜 스퀴즈 가점 ${sgn(c.sq)}점`);
  if (fin(+c.su)) L.push(`📐 차트 자리 ${+c.su ? `${sgn(c.su)}점` : '0점'}${typeof c.suId === 'string' ? ` (${c.suId})` : ' (자리 없음)'}`); // 📐 v195
  if (Array.isArray(c.kn) && fin(+c.kn[0]) && fin(+c.kn[1])) { const kx = c.kn[0] * c.kn[1], kz = typeof c.kz === 'string'; // 🧭 증명 전: 가점만 0 · 감점은 그대로
    L.push(`시완 장면 점수 ${sgn(c.kn[0])} × ${nm(c.kn[1])} = ${sgn(kz ? Math.min(0, kx) : kx)}점${kz ? ` (🧭 장면 순위 증명 전 → ${kx > 0 ? '가점은 0' : '감점만 씀'}: ${c.kz})` : ''}`); }
  // 🔁 v171 같은 매수 몰림: 2명 이상이 같은 5분 몰림으로 + 를 받으면 가장 큰 한 명만 셈
  if (Array.isArray(c.bd) && fin(+c.bd[0]) && +c.bd[0] > 0) L.push(`🔁 같은 몰림 중복 −${nm(c.bd[0])} (${typeof c.bd[1] === 'string' ? nameOf(c.bd[1]) : '—'}만 셈${Array.isArray(c.bd[2]) ? ` · ${c.bd[2].filter(a => typeof a === 'string').map(nameOf).join('·')} 몰림 몫 뺌` : ''})`);
  if (r?.pre) {
    const ai = fin(+c.ai) ? +c.ai : null, min = fin(+r.pre?.min) ? +r.pre.min : 1, best = ai == null ? null : rnd(b.total + ai, 2);
    if (fin(+c.g0) && +c.g0) L.push(`(가점 ${sgn(c.g0)}점은 💸 회의 전 점검에 안 셈 · 회의가 열리면 코드 점수 ${sgn(rnd(b.total + +c.g0, 2))}점)`); // 🔧 v226.22 고침 2
    L.push(`코드 점수 합${fin(+c.g0) && +c.g0 ? ' (가점 빼고)' : ''} ${sgn(b.total)}점${ai == null ? '' : ` + AI 직원이 평소 주는 높은 점수 ${sgn(ai)}점 = ${sgn(best)}점`}`);
    L.push(best == null ? '분위기 판정 전이라 기준은 아직 없어요' : `가장 낮은 기준 ${min}점${best < min ? `까지 ${sgn(rnd(best - min, 2))} → AI 회의 안 함 (AI 0원)` : '은 넘을 수 있어 AI 회의'}`);
    return L;
  }
  L.push(`합계 ${sgn(b.total)}점`);
  const base = fin(+r?.needBase) ? +r.needBase : barTable()[r?.regime] ?? null, need = fin(+r?.need) ? +r.need : base;
  if (need != null) {
    const d = rnd(b.total - need, 2), up = base != null ? rnd(need - base, 2) : 0;
    L.push(`기준 ${need}점${up > 0 ? ` (기본 ${base} + 🛑 브레이크 ${up})` : ''} → ${d < 0 ? `기준까지 ${sgn(d)}` : d === 0 ? '기준과 같음 (통과)' : `기준보다 ${sgn(d)}${d >= STRONG.margin ? ' (⭐)' : ''}`}`);
  }
  const ago = r?.vr?.ago != null && fin(+r.vr.ago) ? +r.vr.ago : null; // null → '아까' (재회의)
  L.push(`시장 분위기: ${REG_KO[r?.regime] || '모름'} (${nameOf('VIBE')}${r?.vr?.r ? ` · ♻ ${ago != null ? `${ago}분 전` : '아까'} 판단 재사용` : ''})`);
  return L;
}
// 🔟 v226.22 최근 분석 후보 순서: AI 직원이 본 줄 먼저 (점수 순) → '🔟 AI 직원 안 본 후보 n개' → 안 본 줄은 코드 점수 순
//  (예전엔 합계 순 한 줄이라, 위험 회피 날 AI 감점을 받은 코인이 내려가고 AI 안 본 코인이 위로 떠서 1~5등이 '후보 밖'처럼 보였음)
export function boardRows(board = []) {
  const xs = (board || []).filter(Boolean), seen = xs.filter(b => !b.ai0), out = xs.filter(b => b.ai0);
  if (!seen.length || !out.length) return xs;
  const cs = b => (Number.isFinite(b.cs) ? b.cs : b.total);
  return [...seen, { hd: `🔟 AI 직원(뉴스·차트·커뮤니티) 안 본 후보 ${out.length}개 · 코드 점수 순 · 회의·매수 안 함` }, ...out.slice().sort((a, b) => cs(b) - cs(a))];
}
// AI 직원이 본 줄: 코드 점수와 AI 직원 몫 (왜 내려갔는지 보이게) · 같으면 안 씀
export function aiSplit(b) {
  if (!b || b.ai0 || b.pre || !Number.isFinite(b.cs) || !Number.isFinite(b.total)) return '';
  const ai = +(b.total - b.cs).toFixed(2); if (!ai) return '';
  return `코드 ${b.cs}점 · AI 직원 ${ai > 0 ? '+' : ''}${ai}점`;
}

// 표 머리 (분위기·기준): 코드 점검만 한 회의는 '코드 점수만 · 분위기 판정 전'
export function boardHead(r) {
  if (!r) return '';
  if (r.pre) return '코드 점수만 · 분위기 판정 전';
  const base = fin(+r.needBase) ? +r.needBase : barTable()[r.regime] ?? null, need = fin(+r.need) ? +r.need : base;
  return `시장 분위기 ${REG_KO[r.regime] || ''}${need != null ? ` · 기준 ${need}점${base != null && need > base ? ` (🛑 +${rnd(need - base, 2)})` : ''}` : ''}${r.vr?.r ? ` · ♻ ${r.vr.ago != null && fin(+r.vr.ago) ? `${r.vr.ago}분 전` : '아까'} 판단` : ''}`;
}

// ── 카드 · 한 장 요약 ────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'down' : '');
// 저장값(백업 복원 가능)을 화면에 넣을 때: 숫자만 그대로, 아니면 '—' (innerHTML 안전)
const N = v => (v != null && v !== '' && fin(+v) ? String(+v) : '—');
const pct = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const kstT = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '—');
function bandTable(rows) {
  return `<table class="sb"><tr><th>점수대</th><th>묶음</th><th>날짜</th><th>날짜 평균</th><th>t</th></tr>${rows.map(b => `<tr><td>${esc(b.ko)}</td><td>${N(b.n)}</td><td>${N(b.B)}</td><td class="${cls(b.mean)}">${pct(b.mean)}</td><td>${+b.B >= BAR.minDays ? sgn(b.t) : '—'}</td></tr>`).join('')}</table>`;
}
export function barCard(list = preds(), cfg = {}, now = Date.now()) {
  const st = barState(), days = dailyLoad(), ck = barCheck(list, now, days, st), mode = barMode(cfg);
  const head = `<p><b>💾 하루 요약 ${N(days.length)}/${BAR.keep}일</b>${ck.last ? ` · 마지막 ${esc(ck.last)}` : ''}${ck.roll ? ` · 요약 전 ${N(ck.roll)}일은 기록에서 바로` : ''}<br><small class="muted">값 = 점수판 후보를 회의 가격에 샀다면 "규칙대로 팔았으면"(비용 뺌) · 같은 코인 60분 안은 첫 번만 · −2~+2.5%로 자름 · 날짜별 평균의 평균과 t (같은 날 후보는 같이 움직여서) · 점수대 = 합계 − 기본 기준(위험 선호 1 · 중립 1.5 · 위험 회피 2)</small></p>`;
  const regH = REGS.filter(g => ck.regs[g]).map(g => {
    const x = ck.regs[g], m = x.meta;
    const meet = m.meet ? `<p class="note">회의 ${N(m.meet)}번 · 1등이 실제 기준 통과 ${N(m.pass)}번 · 같은 기준이었다면 ${BAR.flat.map((f, i) => `${f}점 ${N(m.flat?.[i])}번`).join(' · ')} (그림자)${m.vibe != null ? ` · ${esc(nameOf('VIBE'))} 점수 평균 ${sgn(m.vibe)} (${N(m.vn)}건)` : ''}${m.wB ? ` · 같은 회의 안 기준 위 − 아래 ${pct(m.wMean)} (${N(m.wB)}일 · t ${sgn(m.wT)})` : ''}</p>` : '';
    return `<h3>${esc(REG_KO[g])} (기본 기준 ${barTable()[g]})</h3>${bandTable(x.bands)}${bandTable(x.abs)}${meet}`;
  }).join('') || '<p class="empty">아직 채점된 점수판 기록이 없어요 (회의 1시간 뒤 채점).</p>';
  const q = ck.q, v = ck.vibe;
  const ans = `<p class="note"><b>위험 회피 때 기준을 2점으로 올린 게 돈이 됐나?</b><br>${esc(q.txt)}</p>`;
  const vib = `<p class="note"><b>${esc(nameOf('VIBE'))} 점수 두 번 깎임?</b> 위험 회피 날 ${esc(nameOf('VIBE'))} 점수 평균 ${v.off != null ? sgn(v.off) : '—'} (${N(v.offN)}건) · 다른 날 ${v.other != null ? sgn(v.other) : '—'} (${N(v.otherN)}건) → ${v.offN < BAR.minN || v.otherN < BAR.minN ? `아직 판단 못 함 (${BAR.minN}건씩 필요)` : v.dbl ? '⚠ 위험 회피 날 점수도 0.3 넘게 낮아요: 기준을 올리고 점수도 깎는 두 번 셈일 수 있어요 (기록만 · 매매 안 바뀜)' : '두 번 깎임 신호 없음'}</p>`;
  // 🛑 브레이크
  const brH = REGS.map(g => {
    const b = st.br?.[g] || {}, lv = fin(b.b) ? b.b : 0, c = b.chk;
    const now0 = `${REG_KO[g]} 기준 ${barTable()[g]}${lv > 0 ? ` → <b>${rnd(barTable()[g] + lv, 2)}</b> (🛑 +${lv}${mode === 'shadow' ? ' · 그림자: 실제 기준은 그대로' : mode === 'off' ? ' · ⚙ 꺼짐: 안 씀' : ''})` : ' (그대로)'}`;
    const ck1 = c ? `${esc(c.day)} 확인: 통과 구간 ${N(c.B)}/${BAR.minDays}일 · 묶음 ${N(c.n)}/${BAR.minN} · 날짜 평균 ${pct(c.m)} · t ${sgn(c.t)} (${+c.B >= BAR.minDays ? `올림 기준 ≤ −${N(c.crit)}` : '올림 기준: 날짜 모자람'}) · 바로 아래보다 ${c.vsB >= 2 ? `${sgn(c.vs)}%p` : '비교할 날 모자람'}${c.bad ? ` · ✗ 손해 (${N(b.up || 0)}/${BAR.looks}번 연속)` : ''}${c.lo != null ? ` · 한 단계 낮춘 기준 ${pct(c.loM)} (${N(c.loB)}일)${c.lo ? ` · ✓ 되돌릴 만함 (${N(b.dn || 0)}/${BAR.looks})` : ''}` : ''}` : '아직 확인 전 (닫힌 날 요약이 생기면 하루 한 번)';
    return `<div class="row"><span>${now0}<br><small class="muted">${ck1}</small></span></div>`;
  }).join('');
  const sx = st.star || {}, sc = sx.chk;
  const starH = `<p class="note">⭐ 두 번째 끄기 검사 (${mode === 'auto' ? '적용' : '기록만'}): ${sx.off ? `<b>꺼짐 잠금</b> (${esc(kstT(sx.at))} · ${sx.why === 'xr' ? '⭐ 후보 날짜 평균 ≤ 0' : '예전 규칙이 끔'}) · 다시 켜기: 꺼진 뒤 새 날짜 ${BAR.minDays}일↑·묶음 ${BAR.minN}개↑에서 ⭐ 후보 평균 > 0` : '켜짐'}${sc ? ` · ${sx.off ? '꺼진 뒤' : `최근 ${BAR.starWin}일`} ⭐ 후보 ${N(sc.n)}묶음 · ${N(sc.B)}일 · 날짜 평균 ${pct(sc.m)}` : ''}</p>`;
  const hist = (st.hist || []).slice(0, 8).map(h => `<div class="row"><span>${esc(h.day || kstT(h.at))}</span><small>${esc(h.g === 'star' ? starText(h) : changeText(h))}${h.mode && h.mode !== 'auto' ? ' (그림자)' : ''}</small></div>`).join('');
  const how = `<p class="note">🛑 통과 구간 브레이크 (⚙ ${esc(MODE_KO[mode])}): 하루 한 번, 분위기마다 통과 구간(기준~기준+1.5) 후보를 샀다면의 날짜 평균이 현금(0)보다 못하고 우연이라 보기 어려울 만큼(${BAR.minDays}일↑ · ${BAR.minN}묶음↑ · t가 −${BAR.tMin}보다, 날짜가 적으면 더 낮아야 함) 나쁘며 바로 아래(기준−0.5~기준)보다도 낫지 않은 확인이 ${BAR.looks}번 연속이면 그 분위기 기준을 +${BAR.step} 올려요 (최대 +${BAR.cap}). 올린 기준의 통과 후보가 새 날짜 ${BAR.minDays}일↑에서 + 이고 한 단계 낮춰도 + 인 확인이 ${BAR.looks}번 연속일 때만 되돌려요. 기준을 낮추는 쪽으로는 안 움직여요 (기본 기준 아래로 안 감).</p>`;
  return head + `<h3>📏 기준 점수 검사 (읽기만)</h3>${ans}${vib}${burstNote(days)}${regH}<h3>🛑 통과 구간 브레이크</h3>${how}${brH}${starH}${grayCard(cfg, st, list, now, days)}` + (hist ? `<h3>바뀐 기록</h3>${hist}` : '');
}
// 🔁 v171 합계 버전 표시: 하루 요약에 같은 몰림 한 번만 센 합계 줄이 섞인 날 수 (그 전 날은 예전 합계)
function burstNote(days) {
  let d = 0, rows = 0, ch = 0;
  for (const x of days || []) { let any = false; for (const g of REGS) { const b = x.r?.[g]?.b; if (Array.isArray(b) && b[0] > 0) { any = true; rows += +b[0] || 0; ch += +b[1] || 0; } } if (any) d++; }
  return `<p class="note">🔁 합계 버전: v171부터 합계는 '같은 매수 몰림 한 번만' 센 값이에요 (점수판 줄 표시 sv). 하루 요약 ${N(days?.length || 0)}일 중 v171 합계가 든 날 ${N(d)}일 · 그 줄 ${N(rows)}개 중 중복을 뺀 줄 ${N(ch)}개. 그 전 날은 예전 합계라 점수대가 조금 높게 잡혔을 수 있어요.</p>`;
}
// 🌫 회색 구간 카드 줄 (분위기마다 · 저장된 요약 + 요약 전 날)
function grayCard(cfg, st, list, now, days) {
  const gm = grayMode(cfg), recs = dailyAll(list, days, st.last);
  const rows = REGS.map(g => {
    const T = grayTest(recs, g), s = st.gray?.[g] || {};
    const state = gm === 'off' ? '⚙ 끔' : s.open ? (gm === 'auto' ? '✓ 열림 (회의 · 보통 매수의 절반)' : '증명됨 (그림자: 안 열음)') : T.ok ? `증명 ${N(s.up || 0)}/${GRAY.looks}번` : '기록만';
    return `<tr><td>${esc(REG_KO[g])}</td><td>${N(T.n)}</td><td>${N(T.B)}</td><td class="${cls(T.mean)}">${pct(T.mean)}</td><td>${+T.B >= BAR.minDays ? `${sgn(T.t)} / ${N(T.crit)}` : '—'}</td><td>${esc(state)}</td></tr>`;
  }).join('');
  return `<h3>🌫 회색 구간 (기준 −${GRAY.w}~기준 · 샀다면)</h3><p class="note">실제 기준 바로 아래 ${GRAY.w}점 안 후보를 회의 가격에 샀다면 "규칙대로 팔았으면"(비용 뺌)으로 기록만 해요 (돈·AI 0원 · 점수대 표와 따로 셈). 분위기마다 ${BAR.minDays}일↑ · 묶음 ${BAR.minN}개↑ · 날짜 평균 + · t가 기준 이상이 ${GRAY.looks}번 연속이면 그 분위기 회색 후보를 회의에 넣고 크기는 보통 통과 매수의 절반 (평소의 ×0.25 · 찔끔 바닥도 ×${GRAY.size}) (⚙ ${esc(MODE_KO[gm])}). 증명이 풀리면 바로 닫아요. 증명 전엔 절대 안 사요.</p><table class="sb"><tr><th>분위기</th><th>묶음</th><th>날짜</th><th>날짜 평균</th><th>t / 기준</th><th>상태</th></tr>${rows}</table>`;
}
export function grayKit(cfg = {}, list = preds(), now = Date.now()) {
  const gm = grayMode(cfg);
  if (gm === 'off') return ['⚙ 끔', '기록 안 함'];
  const st = barState(), recs = dailyAll(list, dailyLoad(), st.last), open = REGS.filter(g => st.gray?.[g]?.open === true);
  const T = REGS.map(g => ({ g, ...grayTest(recs, g) })).sort((a, b) => b.n - a.n)[0];
  return [open.length ? `${gm === 'auto' ? '✓ 열림' : '증명됨 (그림자)'}: ${open.map(g => REG_KO[g]).join('·')}` : '기록만 (증명 전)', T?.n ? `${REG_KO[T.g]} ${N(T.n)}묶음 · ${N(T.B)}/${BAR.minDays}일 · ${pct(T.mean)}` : '아직 기록 없음'];
}
// 🔁 같은 몰림 한 번만: 최근 점수판 줄 (v171 합계) 중 중복을 뺀 줄
export function burstKit(cfg = {}, list = preds()) {
  if (cfg?.burstOnce === false) return ['⚙ 끔', '예전 합계 (중복 그대로)'];
  const rs = (list || []).filter(p => p?.src === 'TEAM' && p.sv === 171).slice(-300), ch = rs.filter(p => fin(p.t0) && p.t0 !== p.total);
  const avg = ch.length ? rnd(ch.reduce((t, p) => t + (p.t0 - p.total), 0) / ch.length, 2) : null;
  return ['✓ 켬', rs.length ? `최근 ${rs.length}줄 중 ${ch.length}줄 중복 뺌${avg != null ? ` (평균 −${avg}점)` : ''}` : '아직 v171 기록 없음'];
}
// 📸 한 장 요약 · 📋 직무표 줄 [상태, 숫자]
export function barKit(cfg = {}, list = preds(), now = Date.now()) {
  const ck = barCheck(list, now), q = ck.q;
  return [q.ans === 'wait' ? '모으는 중' : q.ans === 'yes' ? '✓ 기준 2점이 손해 막음' : q.ans === 'no' ? '✗ 기준 2점이 기회 막음' : '차이 불분명', `요약 ${ck.days}일 · 위험 회피 1~2점 묶음 ${q.n}/${BAR.minN} · ${q.B}/${BAR.minDays}일${q.mean != null ? ` · ${pct(q.mean)}` : ''}`];
}
export function brakeKit(cfg = {}) {
  const mode = barMode(cfg), st = barState();
  if (mode === 'off') return ['⚙ 끔', '기본 기준 그대로'];
  const up = REGS.filter(g => fin(st.br?.[g]?.b) && st.br[g].b > 0);
  const c = REGS.map(g => st.br?.[g]?.chk && { ...st.br[g].chk, g }).filter(Boolean).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : (a.m ?? 0) - (b.m ?? 0)))[0]; // 같은 날이면 가장 나쁜 분위기
  return [`${up.length ? up.map(g => `${REG_KO[g]} +${st.br[g].b}`).join(' · ') : '올린 기준 없음'}${mode === 'shadow' ? ' (그림자)' : ''}`, c ? `${c.day} 확인 · ${REG_KO[c.g]} 통과 구간 ${N(c.B)}일 ${pct(c.m)}` : '확인 전'];
}
