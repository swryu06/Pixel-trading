// 🗜 v226.29 스퀴즈 모멘텀 히스토그램 매매 · 🎯 유진(DESK) 담당 (코드 · AI 0원 · ⚙ sqzHist 'auto' 기본 · 'off' · 'on')
//  유진 데스크와 완전히 따로 도는 새 길: 유진의 데스크 감시 코인 15개(DK.n)만 · 데스크가 이미 받아 둔 5분봉(this.dkBars · 닫힌 봉만)을 씀 → LTE +0
//   · 그림자 기록·성적·증명·켬 상태는 따로 저장(SQH.key) · 데스크 점수판·증명·⛔·교체에 절대 안 섞임
//   · 실전 보유는 via 'sqzh' + pos.sqh (isDeskPos 아님 → deskExit 안 씀) · 데스크 동시 보유(deskMaxOpen)·하루 횟수(st.day.desk)를 안 씀 (자기 몫 따로)
//  ① 신호 (닫힌 5분봉 i · 미래 봉 안 씀): 스퀴즈 모멘텀(sim.js squeezeSeries · LazyBear · 차트 🗜 칸과 같은 계산) 막대가 2봉 연속 오름
//     (mom[i] > mom[i−1] > mom[i−2]) · 최근 3봉 안에 압축(볼린저 ⊂ 켈트너)이 풀림 · 지금은 다시 압축 아님 · 닫힌 1시간 방향 위(setups.js htfDir · 5분봉으로 만든 1시간)
//     · 손절 = 구조(앞 6봉 최저) 아래 · 폭 max(0.6%, 구조 거리) · 1.2% 넘으면 안 함
//  ② 사기 = 다음 봉 시가 (그림자는 다음 봉 시가 + 미끄러짐 · 실전은 그 봉이 닫힌 바로 뒤 지금 값)
//  ③ 팔기: 손절(닿으면 · 시가가 아래로 열리면 시가) → 막대가 2봉 연속 줄면(mom[j] < mom[j−1] < mom[j−2]) 다음 봉 시가 → 120분이면 그 봉 종가
//     · 수수료·미끄러짐 양쪽 (그림자 = 실전과 같은 비용)
//  ④ 증명 (그림자 먼저): 신호마다 기록 (같은 코인은 앞 거래가 끝난 뒤 · 코인+봉 시각으로 한 번만 · 화면 꺼졌다 켜져도 다음 틱에 닫힌 봉으로 이어서)
//     → 30건↑ · 5일↑ · 날짜 평균 t ≥ 자기 기준(riskCrit · K+1 · 📋 묶음 K 엔 안 셈 · 고침 2) · 앞뒤 절반 + · 🧪 운 거르기(가장 좋은 날·코인 빼도 +) [안 산 것(0)과 비교]
//     · 그리고 같은 풀림의 ⚡ 🗜 스퀴즈 풀림 길(chartsig.js 진짜 규칙: sqzFired → 계획 planAt(박스 손절·한도 넘으면 안 삼) · 꼭대기 거르기 topCheck
//       → 다음 봉 시가 → walkPlan 12봉(본전·추적·손절) − 왕복 비용 · 안 산 풀림은 0) 결과와 짝 비교 평균 > 0 → 증명됨 (고침 1)
//     · 그림자는 계속 본 코인만 이어서 셈 (고침 1): 유진 목록에서 빠졌다 돌아온 코인 · ⚙ 끔/직접 주문/데스크 꺼짐 뒤 · 12시간↑ 못 본 뒤엔 지금부터 (지난 봉 한꺼번에 안 채움)
//     · ⚙ 자동 + 증명됨 → 🟢 실전 (공통 코드 매수 길 codeBuy via 'sqzh': codeIn·block·브레이커·하루 손실·전체 보유 수·성적 쉼 그대로)
//     · 켠 뒤 시험 기간(새 날짜 5~20일) 평균이 + 가 아니면 다시 그림자
//  ⑤ 실전 크기: 첫 20번 ×0.5 · 그 뒤 최근 20번 합계 ≥ 0 이면 ×1 · 동시 보유 2개 · 하루 8번 (모두 유진 데스크 몫과 따로)
//  말: 그림자는 말 안 함 (콘솔 한 줄만) · 실전 사고팔 때만 '🎯 유진 · 🗜 히스토그램' (DESK)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 꺼진 그대로 · 다음 날 다시)
import { load, save } from './store.js';
import { squeezeSeries, sqzFired } from './sim.js';
import { CS, planAt, walkPlan, topCheck, colsToBars } from './chartsig.js'; // 🔧 고침 1: ⚡ 🗜 풀림 길 짝 = 그 길의 진짜 규칙
import { htfDir, colsOf } from './setups.js';
import { normCandles } from './ta.js';
import { ydProof, kday } from './inspplus.js';
import { probWin, probFail, probPassed, famK, FAM } from './famcrit.js';
// 🔧 고침 2: 🗜 는 📋 묶음 K 밖 (유진 기존 매매·다른 장치 기준을 안 바꿈) · 자기 증명 기준은 K+1 (묶음에 들어간 것과 같은 엄격함 · 최대 FAM.all+1)
export const sqhK = () => Math.min(FAM.all, famK()) + 1;
import { isSqzhPos } from './risk.js';
import { bookNow } from './book.js';
import * as J from './journal.js';
import { replayAdj, rpMinN, rpT } from './rpadj.js'; // ⏩ v228.69 과거 기록 검사

export const SQH = Object.freeze({
  via: 'sqzh', key: 'sqzHistLog', keep: 600, /* 🔧 고침 2: 1500 → 600줄 (약 70KB · 폰 저장소 5MB 를 덜 씀 · 증명엔 충분) */ look: 3, swingN: 6, minStop: 0.6, cap: 1.2, maxMin: 120, bar: 5,
  minN: 30, minDays: 5, halfN: 20, half: 0.5, maxOpen: 2, maxDay: 8, freshMs: 2 * 60e3, orphanReq: 3, orphanN: 200, incN: 3,
  baseHold: CS.hold[5], // ⚡ 🗜 스퀴즈 풀림 길 비교: chartsig 5분봉 계획 12봉 (고침 1 · 예전 sim.squeezeStats 6봉 종가는 그 길이 아님)
  catchMs: 12 * 3600e3, staleMs: 10 * 60e3, // 고침 1: 12시간↑ 못 봤으면 지난 봉 안 채움 · 데스크 5분봉이 10분↑ 낡으면 보유·열린 그림자 코인은 직접 받음
});
export const SQH_MODES = ['auto', 'off', 'on'];
export const sqhModeOf = cfg => (SQH_MODES.includes(cfg?.sqzHist) ? cfg.sqzHist : 'auto');
export const SQH_KO = '🎯 유진 · 🗜 히스토그램';
// 120분 정리 말 (sqzhMaxHold · 5초 점검 exitAct 'sqzhmax' 둘 다 DESK 가 · 고침 1)
// 🔧 고침 3: 120분 말은 보유마다 한 번만 (두 길 · 매도 실패로 다시 팔아도) → 말해야 하면 true 를 돌려주고 표시
export const sqhMaxSay = pos => { if (!pos?.sqh || pos.sqh.mx) return false; pos.sqh.mx = 1; return true; };
export const sqhMaxLine = pos => `${SQH_KO}: ${pos?.name || String(pos?.market || '').replace(/^KRW-/, '')} ${pos?.sqh?.maxMin || 120}분이 지나 정리합니다.`;
const fin = Number.isFinite;
const r3 = x => (fin(+x) ? +(+x).toFixed(3) : null);
const nm = m => String(m || '').replace(/^KRW-/, '');
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// 봉 열(colsOf) → 스퀴즈 계산 입력 · 1시간 방향 (봉 i 값은 0..i 봉만 씀)
export function sqhPrep(S) {
  if (!S?.n) return null;
  const bars = new Array(S.n);
  for (let i = 0; i < S.n; i++) bars[i] = { open: S.o[i], high: S.h[i], low: S.l[i], close: S.c[i] };
  return { S, ss: squeezeSeries(bars), h1: htfDir(S, 60) };
}
const momOf = (P, i) => (i >= 0 && P.ss[i] && fin(P.ss[i].mom) ? P.ss[i].mom : null);
export const histUp2 = (P, i) => { const a = momOf(P, i), b = momOf(P, i - 1), c = momOf(P, i - 2); return a != null && b != null && c != null && a > b && b > c; };
export const histDn2 = (P, i) => { const a = momOf(P, i), b = momOf(P, i - 1), c = momOf(P, i - 2); return a != null && b != null && c != null && a < b && b < c; };
// 최근 look 봉 안에 압축이 풀린 봉 (가장 최근) · 없으면 −1
export function relBar(P, i, look = SQH.look) {
  for (let j = i; j > i - look && j >= 1; j--) if (P.ss[j] && !P.ss[j].on && P.ss[j - 1]?.on) return j;
  return -1;
}
// 봉 i 신호: { ok, why, rel, stopPct }
export function sqhSig(P, i, K = SQH) {
  if (!P || !(i >= 2) || i >= P.S.n) return { ok: false, why: '봉 모자람' };
  if (!histUp2(P, i)) return { ok: false, why: '막대 2봉 연속 오름 아님' };
  if (!P.ss[i] || P.ss[i].on) return { ok: false, why: '아직 압축 중' };
  const rel = relBar(P, i, K.look); if (rel < 0) return { ok: false, why: `최근 ${K.look}봉 안 풀림 없음` };
  if (P.h1[i] !== 1) return { ok: false, why: '1시간 방향 위 아님', rel };
  let lo = Infinity; for (let j = Math.max(0, i - K.swingN + 1); j <= i; j++) lo = Math.min(lo, P.S.l[j]);
  const c = P.S.c[i], dist = c > 0 && lo > 0 && lo < c ? (c - lo) / c * 100 : 0, stopPct = r3(Math.max(K.minStop, dist));
  if (stopPct > K.cap + 1e-9) return { ok: false, why: `손절 폭 −${stopPct}% > ${K.cap}%`, rel, stopPct };
  return { ok: true, why: '', rel, stopPct };
}
// 그림자 거래 (신호 봉 i → 다음 봉 시가에 삼): 끝났으면 { done, e, x, en, ex, net, why } · 봉이 모자라면 { done: false }
//  cost { fee, slip } (% · 한쪽) · 손절 먼저 → 120분 → 막대 2봉 줄면 다음 봉 시가
export function sqhSim(P, i, stopPct, cost = { fee: 0.04, slip: 0.05 }, K = SQH) {
  const { S } = P, e = i + 1; if (e >= S.n) return { done: false };
  const s = (cost.slip || 0) / 100, en = S.o[e] * (1 + s), sp = en * (1 - stopPct / 100), out = (x, j, why) => ({ done: true, e, x: j, en, ex: x, net: r3((x / en - 1) * 100 - 2 * (cost.fee || 0)), why });
  for (let j = e; j < S.n; j++) {
    if (S.l[j] <= sp) return out(Math.min(S.o[j], sp) * (1 - s), j, 'stop');
    if ((S.t[j] + K.bar - S.t[e]) >= K.maxMin) return out(S.c[j] * (1 - s), j, 'max');
    if (j >= e + 1 && histDn2(P, j)) { if (j + 1 >= S.n) return { done: false }; return out(S.o[j + 1] * (1 - s), j + 1, 'hist'); }
  }
  return { done: false };
}
// ⚡ 🗜 스퀴즈 풀림 길이 같은 풀림(rel)에 냈을 결과 (그 길이 안 샀으면 0 · 봉이 모자라면 null)
//  🔧 고침 1: chartsig sigBacktest 와 같은 규칙 — 계획 planAt(다음 봉 시가 · 왕복 비용 rt · 손절 한도 cap · far 면 안 삼)
//   → 꼭대기 거르기 topCheck(안 통과면 안 삼) → walkPlan 으로 12봉 걸음 − rt · cost.cap = 엔진 csCap (없으면 1.2)
export function sqhBase(P, rel, cost = { fee: 0.04, slip: 0.05 }, K = SQH) {
  if (!(rel >= 0) || !sqzFired(P.ss, rel)) return 0;
  const { S } = P, e = rel + 1, hold = K.baseHold; if (rel + hold >= S.n) return null;
  const done = (P.done ||= colsToBars(S)), rt = 2 * ((+cost.fee || 0) + (+cost.slip || 0)), cap = +cost.cap > 0 ? +cost.cap : K.cap, ent = done[e].open;
  const p = planAt(done, rel, ent, rt, cap, 5, CS);
  if (!p || p.far) return 0; // 그 길도 안 삼
  if (!topCheck(done, rel, 5, CS).ok) return 0; // 꼭대기라 그 길은 안 삼
  return r3(walkPlan(ent, done.slice(e, e + hold), p, rt).r - rt);
}
// 고침 1: 계속 본 코인만 이어서 셈 · 빠졌다 돌아온 코인 · 쉰 뒤(⚙ 끔·직접 주문·데스크 꺼짐 = v.pz) · catchMs↑ 못 본 뒤엔 지금부터 (c.last 지움 → sqhStep 이 '처음 본 코인'처럼)
//  all: 이번에 보는 코인 (유진 목록 + 열린 그림자 + 보유) · 돌려줌: 고쳤으면 true
export function sqhWatch(v, all, now = Date.now(), K = SQH) {
  v.c ||= {}; let ch = false;
  const pause = !!v.pz || (fin(v.tk) && now - v.tk > K.catchMs);
  for (const [m, c] of Object.entries(v.c)) {
    if (!c || typeof c !== 'object') continue;
    if (!all.includes(m)) { if (!c.out) { c.out = now; ch = true; } continue; }
    if (c.out || pause) { if (c.last) delete c.last; delete c.out; ch = true; }
  }
  if (v.pz) { delete v.pz; ch = true; }
  v.tk = now;
  return ch;
}
const sqhDeskOff = cfg => cfg?.deskMode === 'off' || cfg?.mode === 'hand'; // 유진 데스크 꺼짐 (데스크 5분봉이 안 들어옴)
const idxOf = (S, t) => { let lo = 0, hi = S.n - 1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (S.t[mid] === t) return mid; if (S.t[mid] < t) lo = mid + 1; else hi = mid - 1; } return -1; };

// 한 코인 처리 (순수 · 기록 v 를 고침): 열린 그림자 끝내기 → 지난번 뒤 새 닫힌 봉마다 신호 (같은 코인은 앞 거래 끝난 봉 뒤만 · 봉 시각으로 한 번만)
//  돌려줌 { changed, fresh: 마지막 봉 신호(실전 후보) | null, done: [끝난 줄] }
export function sqhStep(v, m, P, cost, now = Date.now(), K = SQH) {
  const S = P?.S, out = { changed: false, fresh: null, done: [] };
  if (!S?.n) return out;
  v.c ||= {}; v.open ||= []; v.rows ||= [];
  if (!v.c[m]?.last) { v.c[m] = { ...(v.c[m] || {}), last: S.t[S.n - 1], busy: v.c[m]?.busy || 0 }; out.changed = true; } // 처음 본 코인은 지금부터 (지난 봉을 한꺼번에 기록하지 않음)
  const c = v.c[m];
  const settle = o => {
    const i = idxOf(S, o.t); if (i < 0) { if (S.t[0] > o.t) { o.gone = 1; out.changed = true; } return; } // 봉이 밀려나 못 찾으면 셈에서 뺌
    if (!o.x) { // 🔧 고침 3: 그림자 거래가 끝난 봉은 바로 적음 (o.x) → 같은 코인 다음 신호를 ⚡ 🗜 비교 길(12봉) 끝날 때까지 막지 않음
      const r = sqhSim(P, i, o.sp, cost, K); if (!r.done) return;
      Object.assign(o, { x: S.t[r.x], net: r.net, why: r.why, hold: (S.t[r.x] - S.t[r.e]) + K.bar });
      c.busy = Math.max(c.busy || 0, o.x); out.changed = true;
    }
    const b = sqhBase(P, o.rel != null ? idxOf(S, o.rel) : -1, cost, K); if (b === null) return; // 비교 길 결과는 나온 뒤 줄로 (거래 결과는 위에서 이미 정함)
    const row = { t: o.t * 60e3, m, net: o.net, b, d: r3(o.net - b), why: o.why, sp: o.sp, hold: o.hold, ...(o.live ? { live: 1 } : {}) };
    v.rows.push(row); out.done.push(row); o.done = 1; out.changed = true;
  };
  for (const o of v.open.filter(x => x.m === m)) settle(o);
  v.open = v.open.filter(o => !o.done && !o.gone);
  let k = S.n; while (k > 0 && S.t[k - 1] > c.last) k--; // 지난번 본 봉 뒤 첫 봉 (봉이 밀려났으면 처음부터 · 빈 봉이 있어도 그 뒤부터)
  for (let i = Math.max(k, 2); i < S.n; i++) {
    c.last = S.t[i]; out.changed = true;
    if (v.open.some(o => o.m === m && !o.x) || S.t[i] <= (c.busy || 0)) continue; // 같은 코인 거래가 열려 있음(아직 안 끝남 · 고침 3) · 끝난 봉까지는 새로 안 셈
    const g = sqhSig(P, i, K); if (!g.ok) continue;
    const o = { m, t: S.t[i], rel: S.t[g.rel], sp: g.stopPct, at: now };
    v.open.push(o);
    if (i === S.n - 1 && now - (S.t[i] + K.bar) * 60e3 <= K.freshMs) out.fresh = { ...o, px: S.c[i] }; // 방금 닫힌 봉 신호만 실전 후보
    settle(o); v.open = v.open.filter(x => !x.done && !x.gone);
  }
  if (S.n) c.last = Math.max(c.last || 0, S.t[S.n - 1]);
  return out;
}
// 증명: 안 산 것(0)과 · ⚡ 🗜 풀림 길과 짝 → { n, B, mean, t, crit, luck, h1, h2, ok, pm(짝 평균), pt(짝 t), pn }
export function sqhProof(rows = [], K = SQH, a = replayAdj('sqzHist')) { // ⏩ v228.69 a: 과거 기록 검사 조정 (좋음 → 최소 수 반 · 나쁨 → t 기준 +0.5 · 실전 증명은 그대로)
  const R = rows.filter(r => r && fin(r.net) && fin(r.t)), minN = rpMinN(K.minN, a);
  const k1 = sqhK(); // 🔧 고침 2: 📋 묶음 K 에 안 들어감 (유진 1시간 교체 등 다른 장치 기준 그대로) · 자기 기준은 묶음에 하나 더한 것처럼 (K+1) 엄격
  const g = ydProof(R.map(r => ({ t: r.t, v: r.net, g: r.m })), { minN, minDays: K.minDays, K: k1 });
  const q = ydProof(R.filter(r => fin(r.d)).map(r => ({ t: r.t, v: r.d, g: r.m })), { minN, minDays: K.minDays, K: k1 });
  const tOk = !(a?.tAdd > 0) || (fin(g.t) && g.t >= rpT(g.crit, a));
  return { ...g, pm: q.mean, pt: q.t, pn: q.n, ok: !!(g.ok && q.mean > 0 && tOk), ...(a?.vd ? { rp: a.vd } : {}) };
}
export const sqhLoad = () => { try { const v = load(SQH.key, null); return v && typeof v === 'object' && Array.isArray(v.rows) ? v : { rows: [], open: [], c: {}, on: false, day: '' }; } catch { return { rows: [], open: [], c: {}, on: false, day: '' }; } };
export const sqhSave = v => { try { v.rows = v.rows.slice(-SQH.keep); v.open = (v.open || []).slice(-60); save(SQH.key, v); } catch { /* 기록만 */ } return v; };
// 하루 한 번 (켬 · 시험 기간 끔) · ⚙ 'on' 은 증명 안 기다림 · 'off' 면 켜 둔 것도 끔
export function sqhDaily(v, now = Date.now(), md = 'auto') {
  const today = kday(now);
  if (md !== 'auto' && v.on) { v.on = false; v.at = null; }
  if (v.day === today) return '';
  v.day = today;
  // 🔧 고침 3: 시험 기간에 실패해 끈 뒤(v.cut)엔 끈 뒤 새 기록만으로 다시 증명 (다른 장치처럼 · 예전 좋은 기록으로 다음 날 바로 다시 켜지 않게)
  const g = sqhProof(fin(v.cut) ? v.rows.filter(r => r && r.t > v.cut) : v.rows);
  v.chk = { n: g.n, B: g.B, mean: g.mean, t: g.t, crit: g.crit, luck: g.luck, pm: g.pm, pt: g.pt, ok: g.ok, ...(fin(v.cut) ? { cut: v.cut } : {}) };
  if (!v.on && g.ok && md === 'auto' && refOk('sqzHist', () => ({ ...refDay(g), rows: (fin(v.cut) ? v.rows.filter(r => r && r.t > v.cut) : v.rows).filter(r => r && fin(r.net)).map(r => ({ m: r.m, at: r.t, v: r.net })) }), { ko: '🗜 스퀴즈 기록', now })) { v.on = true; v.at = now; return 'on'; }
  if (v.on) {
    const post = probWin(v.rows.filter(r => fin(r.net) && r.t >= (v.at || 0)), r => kday(r.t)), B = new Set(post.map(r => kday(r.t))).size, m = mean(post.map(r => r.net));
    v.post = { B, m: r3(m) };
    if (probFail(B, m) || (B > 20 && !(g.mean > 0))) { v.on = false; v.was = now; v.cut = now; v.chk = { n: 0, B: 0, mean: null, t: null, crit: g.crit, luck: null, pm: null, pt: null, ok: false, cut: now }; return 'off'; }
  }
  return '';
}
export const sqhLive = (cfg, v = sqhLoad()) => { const md = sqhModeOf(cfg); return md === 'on' || (md === 'auto' && v.on === true); };
export const sqhPostOk = (v = sqhLoad()) => !!v.on && probPassed(v.post?.B, v.post?.m);
// 실전 크기: 첫 20번 ×0.5 · 그 뒤 최근 20번 합계 ≥ 0 이면 ×1
export function sqhSizeK(trades = [], mode = null, K = SQH) {
  const tr = trades.filter(t => t?.via === K.via && !t.gone && fin(t.pct) && (!mode || t.mode === mode));
  if (tr.length < K.halfN) return K.half;
  return tr.slice(-K.halfN).reduce((a, t) => a + t.pct, 0) >= 0 ? 1 : K.half;
}
export function sqhText(cfg = {}, v = sqhLoad()) {
  const md = sqhModeOf(cfg), c = v.chk || sqhProof(v.rows);
  if (md === 'off') return `${SQH_KO}: ⚙ 끔`;
  if (sqhDeskOff(cfg)) return `${SQH_KO}: 유진 데스크 꺼짐 → 쉼 (보유만 끝까지 봄) · ${c.n ?? 0}/${SQH.minN}건`; // 고침 1
  const sg = x => (x == null ? '—' : `${x > 0 ? '+' : ''}${x}`);
  return `${SQH_KO}: ${sqhLive(cfg, v) ? (md === 'on' ? '⚙ 바로 실전' : '✓ 실전') : c.ok ? '증명됨 (내일 확인 때 켬)' : fin(v.cut) && v.was ? '시험 기간 실패 → 다시 그림자 (끈 뒤 새 기록으로 다시 증명)' : '그림자 기록 중'} · ${c.n ?? 0}/${SQH.minN}건 · ${c.B ?? 0}/${SQH.minDays}일 · 평균 ${sg(c.mean)}% · t ${c.t ?? '—'}/${c.crit ?? '—'} · 🗜 풀림 길 대비 ${sg(c.pm)}%p`;
}

export const methods = {
  // 고침 1: 유진 데스크가 꺼져 있으면(⚙ deskMode 끔 · 직접 주문) 쉼 — 이 길은 데스크가 받아 둔 5분봉으로 돎 (보유 매도만 계속)
  sqzhOn() { try { return sqhModeOf(this.cfg) !== 'off' && this.cfg?.mode !== 'hand' && (typeof this.deskOn === 'function' ? !!this.deskOn() : true); } catch { return false; } },
  // 데스크 5분봉이 새것인가 (마지막 닫힌 봉이 staleMs 안에 닫힘)
  sqzhDkFresh(m, now = Date.now()) { const S = this.dkBars?.[m]?.[5]?.S; return !!S?.n && now - (S.t[S.n - 1] + SQH.bar) * 60e3 <= SQH.staleMs; },
  // 이 코인 5분봉 열: 데스크가 받아 둔 것 · 내 작은 캐시(교체로 빠졌거나 데스크 봉이 낡은 보유·열린 그림자) 중 더 새것
  sqzhCols(m) {
    const a = this.dkBars?.[m]?.[5]?.S, b = this.sqhB?.[m]?.S, la = a?.n ? a.t[a.n - 1] : -Infinity, lb = b?.n ? b.t[b.n - 1] : -Infinity;
    return lb > la ? b : a?.n ? a : null;
  },
  // 데스크 5분봉이 없거나 낡은(교체로 빠짐 · 데스크 꺼짐) 코인 중 내 보유·열린 그림자만 5분봉 이어 받기 (5분에 한 번 · 한 번에 3요청 · 처음 200개 · 그 뒤 + 3개)
  async sqzhOrphans(now = Date.now(), v = sqhLoad()) {
    if (!this.api?.candles || this.sqhOrBusy) return 0;
    const desk = new Set(Object.keys(this.dkBars || {}).filter(m => this.sqzhDkFresh(m, now))), need = new Set();
    for (const p of this.st?.positions || []) if (isSqzhPos(p) && !desk.has(p.market)) need.add(p.market);
    for (const o of v.open || []) if (!desk.has(o.m)) need.add(o.m);
    const B = (this.sqhB ||= {}); for (const k of Object.keys(B)) if (!need.has(k)) delete B[k];
    let req = 0; this.sqhOrBusy = true;
    try {
      for (const m of need) {
        const b = B[m]; if (b && Math.floor(now / 300e3) <= Math.floor(b.at / 300e3)) continue;
        if (req >= SQH.orphanReq) break; req++;
        try {
          const old = b?.bars || [], lastMs = old.length ? Date.parse(String(old.at(-1).t).slice(0, 19) + '+09:00') : NaN;
          const cnt = old.length >= 30 && fin(lastMs) ? Math.min(SQH.orphanN, Math.ceil((now - lastMs) / 300e3) + SQH.incN) : SQH.orphanN;
          const by = new Map(); for (const x of [...old, ...normCandles((await this.api.candles(m, 5, cnt)) || [])]) if (x?.t) by.set(x.t, x);
          const bars = [...by.values()].sort((a, c) => (a.t < c.t ? -1 : a.t > c.t ? 1 : 0)).slice(-SQH.orphanN * 2);
          B[m] = { at: now, bars, S: colsOf(bars, 5, now) };
        } catch { B[m] = { at: now, bars: b?.bars || [], S: b?.S || null }; }
      }
    } finally { this.sqhOrBusy = false; }
    return req;
  },
  // 엔진 틱마다 (기다리지 않음): 새 닫힌 5분봉이 있는 코인만 계산
  //  고침 1: 실전 보유(120분·막대 2봉 줄면 팖)는 ⚙ 끔·직접 주문·데스크 꺼짐이어도 끝까지 봄 · 쉬는 동안은 v.pz 로 표시 (다시 켜면 지난 봉 안 채움)
  sqzhTick(now = Date.now()) {
    if (this.roOn || this.sqhBusy) return null;
    const on = this.sqzhOn();
    this.sqhBusy = true;
    try {
      // 빠른 길: 새 닫힌 봉도 날짜 바뀜도 없으면 기록을 안 읽음 (120분 정리만 봄)
      let coins0 = []; if (on) { try { coins0 = [...(this.deskS?.().coins || [])]; } catch { coins0 = []; } }
      const held0 = (this.st?.positions || []).filter(isSqzhPos), seen0 = (this.sqhSeen ||= {}), heldM = new Set(held0.map(p => p.market));
      for (const p of held0) { try { this.sqzhMaxHold(p, now); } catch { /* 다음 틱 */ } }
      const openM = on ? this.sqhOpenM || [] : [];
      const watch = [...new Set([...coins0, ...openM, ...heldM])];
      // 보유·열린 그림자인데 데스크 봉이 없거나 낡았으면 직접 받음 · 유진 목록에 있는 코인은 데스크가 받음
      const orph = watch.filter(m => !this.sqzhDkFresh(m, now) && (heldM.has(m) || openM.includes(m) || !coins0.includes(m)));
      if (orph.length) this.sqzhOrphans(now, { open: orph.map(m => ({ m })) }).catch(() => null);
      if (!on) {
        if (!this.sqhPz) { this.sqhPz = 1; try { const v = sqhLoad(); if (!v.pz) { v.pz = now; sqhSave(v); } } catch { /* 표시만 */ } }
        for (const m of heldM) {
          const S = this.sqzhCols(m); if (!S?.n) continue;
          const lt = S.t[S.n - 1]; if (seen0[m] === lt) continue; seen0[m] = lt;
          let P = null; try { P = sqhPrep(S); } catch { P = null; } if (!P) continue;
          for (const p of held0.filter(x => x.market === m)) { try { this.sqzhExitBar(p, P, now); } catch { /* 다음 봉 */ } }
        }
        return null;
      }
      this.sqhPz = 0;
      const fresh = watch.some(m => { const S = this.sqzhCols(m); return S?.n && seen0[m] !== S.t[S.n - 1]; });
      if (!fresh && this.sqhDayK === kday(now)) return false;
      this.sqhDayK = kday(now);
      const v = sqhLoad(), md = sqhModeOf(this.cfg), day0 = v.day, on0 = v.on; let ch = false;
      const dch = sqhDaily(v, now, md); if (v.day !== day0 || v.on !== on0) ch = true; if (dch) { ch = true; try { this.ui?.say?.('DESK', dch === 'on' ? `${SQH_KO} 증명됨 (${v.chk.n}건 · 날짜 평균 +${v.chk.mean}% · t ${v.chk.t} · 풀림 길 대비 ${v.chk.pm > 0 ? '+' : ''}${v.chk.pm}%p) → 이제 실전으로 사요` : `${SQH_KO} 다시 그림자 (켠 뒤 성적이 + 가 아님)`); } catch { /* 말만 */ } }
      let cap = SQH.cap; try { const c0 = this.csCap?.(); if (c0 > 0) cap = c0; } catch { cap = SQH.cap; }
      const cost = { fee: +this.cfg?.feePct || 0.04, slip: +this.cfg?.slippagePct || 0.05, cap };
      let coins = []; try { coins = [...(this.deskS?.().coins || [])]; } catch { coins = []; }
      const held = (this.st?.positions || []).filter(isSqzhPos);
      const all = [...new Set([...coins, ...(v.open || []).map(o => o.m), ...held.map(p => p.market)])];
      if (sqhWatch(v, all, now)) ch = true; // 고침 1: 빠졌다 돌아온 코인 · 쉰 뒤엔 지금부터
      const live = sqhLive(this.cfg, v), seen = (this.sqhSeen ||= {});
      for (const m of all) {
        const S = this.sqzhCols(m); if (!S?.n) continue;
        const lt = S.t[S.n - 1]; if (seen[m] === lt) continue; seen[m] = lt;
        let P = null; try { P = sqhPrep(S); } catch { P = null; } if (!P) continue;
        for (const p of held.filter(x => x.market === m)) { try { this.sqzhExitBar(p, P, now); } catch { /* 다음 봉 */ } }
        let r; try { r = sqhStep(v, m, P, cost, now); } catch { continue; }
        if (r.changed) ch = true;
        for (const row of r.done) { try { this.log?.(`🗜 ${nm(m)} 히스토그램 그림자 ${row.net >= 0 ? '+' : ''}${row.net}% (${row.why === 'hist' ? '막대 2봉 줄어 팖' : row.why === 'stop' ? '손절' : '120분'} · 풀림 길 ${row.b >= 0 ? '+' : ''}${row.b}%)`); } catch { /* 콘솔만 (SYS · 고침 3: 유진 말로 안 나옴) */ } }
        if (r.fresh && live && coins.includes(m)) { const o = v.open.find(x => x.m === m && x.t === r.fresh.t); if (o) { o.live = 1; ch = true; } this.sqzhTry(m, r.fresh, now).catch(() => null); }
      }
      for (const k of Object.keys(seen)) if (!all.includes(k)) delete seen[k];
      for (const k of Object.keys(v.c || {})) if (!all.includes(k) && !((v.c[k]?.last || 0) * 60e3 > now - 30 * 86400e3)) { delete v.c[k]; ch = true; } // 30일 넘게 안 본 코인 칸 정리
      this.sqhOpenM = [...new Set((v.open || []).map(o => o.m))];
      if (ch) sqhSave(v);
      return true;
    } finally { this.sqhBusy = false; }
  },
  // 실전 막는 이유 ('' 이면 됨) · 유진 데스크 몫(보유 3 · 하루 40 · 코인 증명)과 따로
  sqzhNo(m, now = Date.now()) {
    if (!sqhLive(this.cfg)) return sqhModeOf(this.cfg) === 'off' ? '🗜 히스토그램 꺼짐' : '🗜 히스토그램 그림자만 (증명 전)';
    if (!this.sqzhOn()) return '🗜 히스토그램 쉼 (유진 데스크 꺼짐)'; // 고침 1
    let coins = []; try { coins = this.deskS?.().coins || []; } catch { coins = []; }
    if (!coins.includes(m)) return '유진 감시 코인 아님';
    const open = (this.openAll?.() || this.st.positions || []).filter(p => p?.via === SQH.via).length;
    if (open >= SQH.maxOpen) return `🗜 히스토그램 보유는 ${SQH.maxOpen}개까지`;
    if ((this.st.day?.sqzh || 0) >= SQH.maxDay) return `오늘 🗜 히스토그램 매수 ${SQH.maxDay}번을 다 씀`;
    const wn = this.deskWarnNo?.(m, now); if (wn) return wn; // 유의 종목 · 목록 못 읽음 (읽기만 · 데스크 상태 안 바꿈)
    return '';
  },
  async sqzhTry(m, x, now = Date.now()) {
    if (this.sqhBuying) return { no: '다른 🗜 매수 중' };
    const no = this.sqzhNo(m, now) || this.codeNo?.(m, now, SQH.via) || '';
    if (no) { this.log?.(`🗜 ${nm(m)}: 히스토그램 매수 안 함 (${no})`); return { no }; } // 고침 3: 콘솔만 (SYS)
    this.sqhBuying = true;
    try {
      const bk = bookNow(m), dk = this.dkBk?.[m], ask = +(bk?.ask ?? (dk && now - dk.at <= 6e3 ? dk.units?.[0]?.ask_price : NaN)), last = this.prices?.[m];
      const px = ask > 0 ? ask : last > 0 ? last : x.px; if (!(px > 0)) return { no: '값 모름' };
      let tr = []; try { tr = J.trades(); } catch { tr = []; }
      const sizeK = sqhSizeK(tr, this.cfg.mode), n = tr.filter(t => t?.via === SQH.via && (!this.cfg.mode || t.mode === this.cfg.mode)).length;
      return await this.codeBuy({ m, px, last, stopPct: x.sp, targetPct: Math.max(3, x.sp * 2), via: SQH.via, tag: '🗜', who: 'DESK', scalp: false, sizeK,
        text: `${SQH_KO}: ${nm(m)} 막대 2봉 연속 오름 · 스퀴즈 막 풀림 · 1시간 위 → 매수${sizeK < 1 ? ` (×${sizeK} · 실전 ${n + 1}/${SQH.halfN})` : ''}`,
        thesis: `${SQH_KO}: 막대 2봉 오름 · 풀림 ${SQH.look}봉 안 · 1시간 위 (팔기: 막대 2봉 줄면 · 손절 · ${SQH.maxMin}분)`,
        extra: { own: 1, sqh: { maxMin: SQH.maxMin, sig: x.t, rel: x.rel, sp: x.sp } } }, now); // 🔧 고침 1: own · 스캘핑 아님 (결과 모르던 매수를 잔고로 맞춰도 매도 회의·😴·목표가 회의 안 탐)
    } finally { this.sqhBuying = false; }
  },
  // 실전 보유: 산 뒤 닫힌 봉 중 막대가 2봉 연속 줄었으면 지금 팖 (꺼졌다 켜져도 그 사이 봉까지 봄)
  sqzhExitBar(pos, P, now = Date.now()) {
    if (!isSqzhPos(pos) || this.closing?.has(pos.id) || pos.mode === 'hand') return '';
    const S = P.S, b0 = Math.floor((pos.openedAt || now) / 300e3) * 5; // 산 때가 든 5분봉 (그림자의 '산 봉'과 같음)
    const from = Math.max(pos.sqh.lb || 0, b0);
    let hit = -1; for (let j = S.n - 1; j >= 0 && S.t[j] > from - 1e-9; j--) if (S.t[j] >= b0 + SQH.bar && histDn2(P, j)) { hit = j; break; } // 산 봉 다음 봉부터 (그림자: j ≥ e+1)
    pos.sqh.lb = S.t[S.n - 1] + 1e-6;
    if (pos.sqh.hx) return 'sqzh'; // 🔧 고침 2: 이미 팔기로 정함 → 5초 점검(risk.js sqzhExit)이 팔릴 때까지 다시 팖 (말은 한 번만)
    if (hit < 0) return '';
    pos.sqh.hx = S.t[hit]; // 🔧 고침 2: 팔기로 정한 봉을 보유에 적음 → 매도가 실패·일부만 팔려도 다음 막대와 상관없이 계속 다시 팖 (그림자와 같은 봉에 나감)
    try { this.save?.(); } catch { /* 다음 저장 */ }
    const px = this.prices?.[pos.market] || S.c[S.n - 1];
    try { this.ui?.say?.('DESK', `${SQH_KO}: ${pos.name || nm(pos.market)} 막대 2봉 연속 줄어 팝니다.`); } catch { /* 말만 */ }
    this.close(pos, 'sqzh', px).catch?.(e => this.log?.(`🗜 매도 오류: ${e?.message || e}`));
    return 'sqzh';
  },
  // 🔧 고침 3: 매도가 실패해 다시 팔기(sellAgain · 10초 뒤 5초 점검)를 기다리거나 파는 중이면 손대지 않음 · 120분 말은 한 번만 (pos.sqh.mx)
  sqzhMaxHold(pos, now = Date.now()) {
    if (!isSqzhPos(pos) || this.closing?.has(pos.id) || pos.mode === 'hand' || pos.sellAgain || this.sellBusy?.has?.(pos.id)) return '';
    if (now - (pos.openedAt || now) < (pos.sqh.maxMin || SQH.maxMin) * 60e3) return '';
    if ((pos.mode || this.cfg?.mode) !== 'live' && !(this.prices?.[pos.market] > 0)) return ''; // 🐞 v228.16 모의: 지금 값을 모르면 산 값(가짜 0%)으로 적지 않음 → 값이 오면 다음 점검에 (실전은 시장가라 그대로)
    if (this.tmGo?.(pos, 'sqzhmax', this.prices?.[pos.market] || 0)) return ''; // ⏱ v228.295 120분 정리도 매도 회의로
    if (sqhMaxSay(pos)) try { this.ui?.say?.('DESK', sqhMaxLine(pos)); } catch { /* 말만 */ }
    this.close(pos, 'sqzhmax', this.prices?.[pos.market] || pos.entry).catch?.(e => this.log?.(`🗜 매도 오류: ${e?.message || e}`));
    return 'sqzhmax';
  },
};
