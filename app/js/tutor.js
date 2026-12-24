// 🎯 직원별 맞춤 과외 (코드 계산 · AI 0원, 지시문 바뀌는 쪽에 짧은 줄만 더함)
//  회의 점수판 기록(TEAM)으로 직원마다 "이런 상황에서 +1점 이상 준 코인이 같은 회의 후보 평균보다 꾸준히 덜 올랐다"는 약점 하나를 찾아
//  그 직원 회의 지시문에 한 줄로 알려 줌. 확실히 잘 맞는 상황이 있으면 한 줄 더 (직원마다 최대 2줄). 무게·순위는 말하지 않음
//  결과 = "우리 매도 규칙대로 팔았으면"(xr, 비용 뺌)에서 같은 회의 후보 평균을 뺀 값 (📐 점수 공식 학습 learnRows 와 같은 방식 → 시장 전체 흐름 뺌)
//  상황은 회의 때 남긴 숫자(rk)와 회의 시각으로만 정함. 값이 없는 후보는 그 상황을 '모름'으로 보고 어느 쪽에도 안 셈
//  🎲 우연 거르기 (직원 6명 × 상황 10개 × 방향 2개 = 120번 시험을 늘 함께 봄):
//   · 그 상황에서 +1점 이상 준 후보 20건 이상 · 서로 다른 회의 15번 이상 · 서로 다른 코인 판 10개 이상 (나머지 쪽도 같은 기준)
//   · 표준오차는 회의로 묶고 코인 판(같은 코인이 60분 안에 또 후보)으로도 묶음: 같은 회의 후보는 잡음을 나눠 갖고,
//     15분 뒤 회의에 같은 코인이 또 나오면 상황·결과가 거의 같아서, 줄마다 따로 세면 t 가 몇 배로 부풀려짐
//   · Bonferroni: 120번 시험 합쳐 5% → 한쪽 꼬리 0.05/120, t 분포 자유도 = 묶음 수(회의·코인 판 중 적은 것) − 1
//     → 필요한 |t| 는 묶음이 많으면 약 3.4, 15개면 약 4.2 (리뷰 수칙의 2.5보다 엄격: 수칙은 승우가 고른 줄 하나, 여기선 120줄을 다 훑음)
//   · 나머지와 차이 0.3%p 이상 · 그 상황 평균 자체가 −0.1%p 이하(약점)/+0.1%p 이상(잘함) · 시간 순 앞 절반·뒤 절반 모두 같은 방향 (절반마다 회의 4번씩 이상)
//   → 무작위 기록(진짜 차이 없음): 한 번 계산에 직원 1명이 가짜 과외를 받는 비율 2/360 (테스트 기준 2% 이하 · tests/app/tutor.test.mjs)
//     계속 쌓이는 무작위 기록 모의 시험(저장소 밖 · 하루 회의 24번 × 30일 × 24번): 가짜 과외가 새로 시작하는 건 직원 1명·하루 약 0.3%,
//     아래 유지 기준 때문에 한 번 시작하면 오래 가서 가짜 과외가 보이는 날은 직원 1명당 약 1~1.8% (유지 기준이 없을 땐 0.4~0.8% · 대신 진짜 약점이 켜졌다 꺼졌다 함)
import { preds } from './journal.js';
import { load, save, isEvidenceTeam } from './store.js';
import { AG, lastMeets } from './scorelearn.js';

export const TUTOR = { last: 800, hi: 1, minN: 20, minM: 15, minE: 10, minGap: 0.3, minAvg: 0.1, alpha: 0.05, tests: 120, halfM: 4, epMin: 60, sdFloor: 0.1, memoMin: 10, keepT: 2.5, keepGap: 0.15, rejoinH: 24 };
export const TUTOR_KEY = 'tutor'; // 폰 저장: { TARO: { s: 'r15', since: ms, end?: ms } } (영어·숫자만, 아주 작음)

const num = v => (v == null || v === '' || typeof v === 'boolean' || !Number.isFinite(+v) ? null : +v);
const by = (v, f) => (v == null ? null : f(v));
export const kstHour = at => (new Date(at).getUTCHours() + 9) % 24;
// 상황 목록: id(저장용 영어) · ko(지시문) · tag(카드용 짧은 이름) · when(코인이 아니라 회의 때 시장 상황) · f(후보 줄 → true/false/null=모름)
export const SITS = [
  { id: 'r15', ko: '15분에 이미 1% 넘게 오른 코인', tag: '15분 +1%↑', f: r => by(num(r.rk?.r15), v => v >= 1) },
  { id: 'top', ko: '1시간 범위 꼭대기(80% 이상)에 있는 코인', tag: '1시간 꼭대기', f: r => by(num(r.rk?.pos), v => v >= 80) },
  { id: 'bot', ko: '1시간 범위 바닥(20% 이하)에 있는 코인', tag: '1시간 바닥', f: r => by(num(r.rk?.pos), v => v <= 20) },
  { id: 'vhi', ko: '거래대금이 평소 3배 넘게 터진 코인', tag: '거래대금 3배↑', f: r => by(num(r.rk?.valX), v => v >= 3) },
  { id: 'vlo', ko: '거래대금이 평소보다 적은 코인', tag: '거래대금 평소 이하', f: r => by(num(r.rk?.valX), v => v < 1) },
  { id: 'buy', ko: '체결이 시장가 매수로 65% 넘게 쏠린 코인', tag: '매수 쏠림 65%↑', f: r => by(num(r.rk?.buy), v => v >= 65) },
  { id: 'rsi', ko: '5분봉 RSI 70 이상인 코인', tag: 'RSI 70↑', f: r => by(num(r.rk?.rsi), v => v >= 70) },
  { id: 'ema', ko: '5분봉 EMA20 아래에 있는 코인', tag: 'EMA20 아래', f: r => (typeof r.rk?.ema === 'boolean' ? !r.rk.ema : null) },
  { id: 'btc', ko: '비트코인이 15분에 0.3% 넘게 빠졌을 때', tag: '비트 15분 −0.3%↓', when: true, f: r => by(num(r.rk?.btc), v => v <= -0.3) },
  { id: 'night', ko: '밤(한국 0~7시)에', tag: '밤 0~7시', when: true, f: r => kstHour(r.at) < 7 },
];
export const sitOf = id => SITS.find(s => s.id === id) || null;

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
// 회의 점수판 기록 → 같은 회의(같은 시각) 후보 2개 이상만 · y = 규칙대로 팔았으면(xr) − 그 회의 후보 평균 (learnRows 와 같은 줄 고르기)
//  ep: 같은 코인이 60분 안에 다시 후보로 나오면 같은 '판' (1시간 채점 구간이 겹쳐 결과가 같이 움직임 → 한 덩어리로 셈)
export function tutorRows(list = preds()) {
  const ps = lastMeets(list.filter(p => isEvidenceTeam(p) && p.parts && Number.isFinite(p.xr) && Number.isFinite(p.total)), TUTOR.last); // 🧪 v226.15 맨 앞 회의 반쯤 잘리면 뺌
  const g = new Map();
  for (const p of ps) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  const last = new Map(), rows = []; let nEp = 0;
  for (const [at, arr] of [...g].sort((a, b) => (a[0] > b[0]) - (a[0] < b[0]))) {
    const T = Date.parse(at), eps = arr.map(p => {
      const k = p.market || `?${nEp}`, l = last.get(k), ep = l && T - l.T <= TUTOR.epMin * 60e3 ? l.ep : ++nEp;
      last.set(k, { T, ep });
      return ep;
    });
    if (arr.length < 2) continue;
    const my = mean(arr.map(p => p.xr));
    arr.forEach((p, i) => rows.push({ at, ep: eps[i], y: p.xr - my, parts: p.parts, rk: p.rk || null }));
  }
  return rows;
}
const hiOf = (r, a) => { const v = num(r.parts?.[a]); return v != null && v >= TUTOR.hi; };
// 표준오차: 회의로 묶은 것과 코인 판(ep)으로 묶은 것을 둘 다 봄 (두 방향 묶음, 큰 쪽 이상)
//  · 같은 회의 후보는 회의 평균을 뺐으니 서로 반대로 움직임 (그 상황 후보와 나머지 후보가 한 회의에 같이 있으면 차이가 부풀려 보임)
//  · 같은 코인이 15분 뒤 회의에 또 나오면 상황도 결과도 거의 같음 (따로 세면 표본이 몇 배로 부풀려짐)
//  값이 다 같아도 폭주 안 하게 표준편차 하한 0.1%p
export function clusterT(R) {
  const I = R.filter(r => r.v), O = R.filter(r => !r.v);
  if (I.length < 2 || O.length < 2) return null;
  const a = mean(I.map(r => r.y)), b = mean(O.map(r => r.y));
  const inf = r => (r.v ? (r.y - a) / I.length : -(r.y - b) / O.length);
  const V = key => {
    const g = new Map();
    for (const r of R) { const k = key(r); g.set(k, (g.get(k) || 0) + inf(r)); }
    if (g.size < 2) return Infinity;
    let s = 0; for (const x of g.values()) s += x * x;
    return s * g.size / (g.size - 1);
  };
  const vm = V(r => r.at), ve = V(r => r.ep), vr = V(r => `${r.at}|${r.ep}`);
  const v = Math.max(vm + ve - vr, vm, ve, TUTOR.sdFloor ** 2 * (1 / I.length + 1 / O.length));
  return +((a - b) / Math.sqrt(v)).toFixed(2);
}
const r2 = v => (v == null || !Number.isFinite(v) ? null : +v.toFixed(2));
const cnt = (R, k) => new Set(R.map(r => r[k])).size;
// t 분포 꼬리 확률 P(T > t) (불완전 베타 함수, 연분수) · 그 꼬리가 p 가 되는 t (이분법)
function lgam(x) {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgam(1 - x);
  x -= 1; let a = c[0]; const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function betacf(a, b, x) {
  const tiny = 1e-300, fix = v => (Math.abs(v) < tiny ? tiny : v);
  let c = 1, d = 1 / fix(1 - (a + b) * x / (a + 1)), h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((a - 1 + m2) * (a + m2));
    d = 1 / fix(1 + aa * d); c = fix(1 + aa / c); h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + 1 + m2));
    d = 1 / fix(1 + aa * d); c = fix(1 + aa / c); const del = d * c; h *= del;
    if (Math.abs(del - 1) < 3e-14) break;
  }
  return h;
}
function ibeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgam(a + b) - lgam(a) - lgam(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
export function tTail(t, df) {
  if (!(df >= 1) || !Number.isFinite(t)) return null;
  const q = 0.5 * ibeta(df / (df + t * t), df / 2, 0.5);
  return t >= 0 ? q : 1 - q;
}
export function tNeed(df, p = TUTOR.alpha / TUTOR.tests) {
  if (!(df >= 1)) return null;
  let lo = 0, hi = 60;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (tTail(mid, df) > p) lo = mid; else hi = mid; }
  return +hi.toFixed(2);
}
// 자유도: 그 상황 쪽·나머지 쪽의 회의 수·코인 판 수 중 가장 적은 것 − 1 (묶음 표준오차는 묶음 수만큼만 믿을 만함)
export const dfOf = c => Math.min(c.m, c.e, c.mOut, c.eOut) - 1;
// 한 직원 · 한 상황 통계 (H: 그 직원이 +1점 이상 준 줄). 상황을 모르는 줄은 뺌
export function tutorCell(H, S) {
  const R = [];
  for (const r of H) { const v = S.f(r); if (v != null) R.push({ ...r, v: !!v }); }
  const I = R.filter(r => r.v), O = R.filter(r => !r.v);
  const avg = I.length ? mean(I.map(r => r.y)) : null, rest = O.length ? mean(O.map(r => r.y)) : null;
  // 시간 순 앞 절반·뒤 절반 (이 직원·이 상황을 아는 회의들을 시각 순으로 반씩). 절반마다 그 상황 회의·나머지 회의 halfM 번 이상
  const ms = [...new Set(R.map(r => r.at))].sort(), cut = ms[ms.length >> 1];
  const half = early => {
    const h = R.filter(r => (r.at < cut) === early), a = h.filter(r => r.v), b = h.filter(r => !r.v);
    return cnt(a, 'at') >= TUTOR.halfM && cnt(b, 'at') >= TUTOR.halfM ? r2(mean(a.map(r => r.y)) - mean(b.map(r => r.y))) : null;
  };
  return { id: S.id, n: I.length, m: cnt(I, 'at'), e: cnt(I, 'ep'), nOut: O.length, mOut: cnt(O, 'at'), eOut: cnt(O, 'ep'),
    avg: r2(avg), rest: r2(rest), gap: avg != null && rest != null ? r2(avg - rest) : null, t: clusterT(R), g1: ms.length ? half(true) : null, g2: ms.length ? half(false) : null };
}
// 표본 기준 (그 상황 쪽과 나머지 쪽 모두): 20건 · 회의 15번 · 코인 판 10개
export const enough = c => !!c && c.n >= TUTOR.minN && c.m >= TUTOR.minM && c.e >= TUTOR.minE && c.nOut >= TUTOR.minN && c.mOut >= TUTOR.minM && c.eOut >= TUTOR.minE;
// 🔁 이미 과외 중인 약점은 느슨한 기준으로 계속 (📐·📏 처럼 "켤 땐 엄격, 끌 땐 느슨"): 10분마다 엄격한 기준으로 다시 재면
//  경계 근처에서 켜졌다 꺼졌다 하고(꺼질 때마다 '과외 뒤' 기록이 새로 시작), 직원이 과외대로 그 상황 + 점수를 줄이면 표본이 줄어 꺼짐 → 다시 버릇이 돌아오는 고리
//  · 그 상황 평균 < 0 이고 나머지보다 낮음 (나머지 쪽 표본은 여전히 기준 이상)
//  · 그리고 ① 그 상황 표본이 기준(20건·회의 15번·코인 10개) 아래로 줄었거나(= 과외를 따름) ② 차이 −0.15%p 이하 · t −2.5 이하 (리뷰 수칙 기준 · 앞뒤 절반은 안 봄)
export function tutorKeep(c) {
  if (!c || c.avg == null || c.gap == null || !(c.avg < 0) || !(c.gap < 0)) return false;
  if (c.nOut < TUTOR.minN || c.mOut < TUTOR.minM || c.eOut < TUTOR.minE) return false;
  if (c.n < TUTOR.minN || c.m < TUTOR.minM || c.e < TUTOR.minE) return true;
  return c.gap <= -TUTOR.keepGap && c.t != null && c.t <= -TUTOR.keepT;
}
// 통과 검사: sign −1 = 약점, +1 = 잘 맞는 상황
export function tutorPass(c, sign) {
  if (!enough(c) || c.gap == null || c.t == null || c.avg == null) return false;
  if (sign * c.gap < TUTOR.minGap || sign * c.avg < TUTOR.minAvg || !(sign * c.t >= tNeed(dfOf(c)))) return false;
  return c.g1 != null && c.g2 != null && Math.sign(c.g1) === sign && Math.sign(c.g2) === sign;
}
const pp = v => `${(+v).toFixed(2)}`.replace(/^(\d)/, '+$1');
const who = S => (S.when ? `${S.ko} 당신이 +1점 이상 준 코인은` : `당신이 '${S.ko}'에 +1점 이상 줬을 때 그 코인은`);
// 지시문 줄 (RANK_RULE 의 절대 평가 지시와 맞게: 순위가 아니라 "+ 점수는 근거가 분명할 때만")
export const weakLine = c => { const S = sitOf(c.id); return `🎯 맞춤 과외: ${who(S)} 같은 회의 후보 평균보다 ${Math.abs(c.avg).toFixed(2)}%p 덜 올랐어요 (${c.n}건 · 우리 매도 규칙대로 팔았으면, 비용 뺌). ${S.when ? '이럴 땐' : '이런 코인엔'} 근거가 분명히 더 강할 때만 + 점수를 주세요.`; };
export const goodLine = c => { const S = sitOf(c.id); return `🎯 잘 맞는 상황: ${who(S)} 같은 회의 후보 평균보다 ${pp(c.avg)}%p로 잘 맞혔어요 (${c.n}건 · 같은 기준). 그 판단은 유지하세요.`; };

// 직원별 과외 계산 (rows 는 tutorRows 결과) · act: 지금 과외 중인 약점 { TARO: 'r15' } (끝난 건 빼고)
//  과외 중인 약점이 엄격한 기준을 넘거나 느슨한 유지 기준(tutorKeep)을 넘으면 그대로 (다른 상황 t 가 더 커도 안 바꿈: 비슷한 상황끼리 왔다 갔다 안 하게)
export function tutorOf(rows, act = {}) {
  const res = {};
  for (const a of AG) {
    const H = rows.filter(r => hiOf(r, a));
    const cells = SITS.map(S => tutorCell(H, S));
    const pick = sign => cells.filter(c => tutorPass(c, sign)).sort((x, y) => sign * (y.t - x.t))[0] || null;
    const ac = act?.[a] ? cells.find(c => c.id === act[a]) : null;
    const keep = ac && (tutorPass(ac, -1) ? ac : tutorKeep(ac) ? { ...ac, kept: true } : null);
    const weak = keep || pick(-1), good = pick(1);
    // 카드용: 아직 기준은 못 넘었지만 가장 가까운 약점 (표본 기준은 넘은 것만)
    const near = weak ? null : cells.filter(c => enough(c) && c.t != null && c.t < 0 && c.avg < 0).sort((x, y) => x.t - y.t)[0] || null;
    res[a] = { n: H.length, weak, good, near, lines: [...(weak ? [weakLine(weak)] : []), ...(good ? [goodLine(good)] : [])] };
  }
  return res;
}
let memo = { at: 0, v: null };
// 지금 과외 중인 약점 (폰 저장값에서 끝나지 않은 것만)
export const activeOf = st => Object.fromEntries(Object.entries(st || {}).filter(([, t]) => t?.s && !t.end).map(([a, t]) => [a, t.s]));
// 직원별 과외 계산 (자료를 안 주면 폰 기록·폰 저장 과외 상태로 · 10분 기억). st: 과외 상태 (자료를 주면 기본은 없음)
export function tutorTips(list = null, now = Date.now(), st = null) {
  const useMemo = !list;
  if (useMemo && memo.v && now - memo.at < TUTOR.memoMin * 60e3) return memo.v;
  const rows = tutorRows(list || preds());
  const v = { n: rows.length, meets: new Set(rows.map(r => r.at)).size, by: tutorOf(rows, activeOf(st ?? (list ? {} : tutorState()))) };
  if (useMemo) memo = { at: now, v };
  return v;
}
export function _resetTutor() { memo = { at: 0, v: null }; }
// 회의 자료(ctx.tutor)용: 꺼져 있거나 기록을 못 읽으면 null (회의는 그대로)
//  과외 시작·바뀜·끝 기록은 여기서만 (실제로 회의 지시문에 넣을 때. 기록 탭 카드만 볼 땐 안 바꿈)
export function tutorCtx(on = true, now = Date.now()) {
  if (!on) return null;
  try { const v = tutorTips(null, now); trackTutor(v, now); return v; } catch { return null; }
}

// 📈 과외 효과 추적: 약점 과외가 시작·바뀜·끝날 때만 저장. 같은 약점이 끝난 뒤 rejoinH(24)시간 안에 다시 잡히면 이어 붙임(처음 시작 시각 그대로),
//  그보다 늦으면 새로 시작 (그사이엔 과외를 안 받았으니)
export const tutorState = () => load(TUTOR_KEY, {});
export function trackTutor(v, now = Date.now(), st = tutorState()) {
  const out = {}; let changed = false;
  for (const a of AG) {
    const cur = v?.by?.[a]?.weak?.id || null, old = st?.[a];
    if (cur && old?.s === cur && !old.end) out[a] = old;
    else if (cur && old?.s === cur && Number.isFinite(old.since) && now - old.end <= TUTOR.rejoinH * 3600e3) { out[a] = { s: cur, since: old.since }; changed = true; }
    else if (cur) { out[a] = { s: cur, since: now }; changed = true; }
    else if (old) { out[a] = old.end ? old : { ...old, end: now }; if (!old.end) changed = true; }
  }
  if (changed) save(TUTOR_KEY, out);
  return out;
}
// 과외 뒤(since~end) 같은 상황에서 그 직원이 +1점 이상 준 후보: 같은 회의 후보 평균 대비 평균 · 건수
export function tutorAfter(a, tr, rows) {
  const S = sitOf(tr?.s);
  if (!S || !Number.isFinite(tr.since)) return null;
  const H = rows.filter(r => hiOf(r, a) && Date.parse(r.at) > tr.since && (!tr.end || Date.parse(r.at) <= tr.end) && S.f(r) === true);
  return { n: H.length, m: cnt(H, 'at'), avg: H.length ? r2(mean(H.map(r => r.y))) : null };
}
// 🎓 카드 줄 (직원마다): 지금 과외 · 잘 맞는 상황 · 과외 뒤 같은 상황 결과. code: 지시문을 안 받는 코드 직원
const md = ms => { const d = new Date(ms + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
export function tutorCard(v, st, rows, code = new Set()) {
  return AG.map(a => {
    const r = v?.by?.[a] || { n: 0 }, tr = st?.[a], out = [];
    if (r.weak) out.push(`🎯 ${sitOf(r.weak.id).tag}에 +1점↑ 준 코인: 회의 평균보다 ${pp(r.weak.avg)}%p (${r.weak.n}건 · 회의 ${r.weak.m}번 · t ${r.weak.t})${r.weak.kept ? ` · 과외 중이라 유지 기준(t −${TUTOR.keepT} 또는 표본 줄어듦)으로 계속` : ''}`);
    else out.push(`과외할 약점 없음 (+1점 이상 ${r.n}건)${r.near ? ` · 가장 가까운 곳 ${sitOf(r.near.id).tag} ${pp(r.near.avg)}%p (t ${r.near.t}, 기준 −${tNeed(dfOf(r.near))})` : ''}`);
    if (r.good) out.push(`✓ 잘 맞는 상황 ${sitOf(r.good.id).tag}: ${pp(r.good.avg)}%p (${r.good.n}건)`);
    const af = tr ? tutorAfter(a, tr, rows) : null;
    // 상황 이름은 늘 붙임 · 저장된 과외가 지금 보이는 과외와 다르면(카드만 다시 계산됐거나 과외가 꺼진 채) '지난 과외'
    const tag = tr && sitOf(tr.s)?.tag, head = !af ? '' : tr.end ? `지난 과외(${tag}, ${md(tr.end)} 끝남) 동안` : r.weak?.id === tr.s ? `과외 뒤(${tag}, ${md(tr.since)}부터)` : `지난 과외(${tag}, ${md(tr.since)}부터) 뒤`;
    if (af) out.push(`${head} 같은 상황: ${af.n ? `평균 ${pp(af.avg)}%p (${af.n}건)` : '아직 없음'}`);
    if (code.has(a) && (r.weak || r.good || tr)) out.push('코드 직원이라 지시문은 안 받음 (참고)');
    return { a, lines: out };
  });
}
