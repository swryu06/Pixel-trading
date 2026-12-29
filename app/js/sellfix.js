// 🔒📡 v228.179 번 돈 지키기 (대표님: "블레스가 +500원 가까이 갔는데 −40원으로 끝났어, 익절 미리 했으면")
//  1) 이익 잠금 (모든 자동 보유 · ✋ 직접 주문만 빼고) — ⚙ profitLock 'shadow'(기본: 기록 → 증명되면 자동 실전) | 'live' | 'off'
//     최고 수익(비용 빼기 전) ≥ 0.45% → 손절선 ≥ 산 값 + 왕복 비용 + 0.10% · 최고가가 목표 거리 70% 넘음 → 최고 수익 50% 따라 올림
//     올리기만 · 다른 장치 선과 큰 쪽 · 지금 값 − 0.05% − 1호가 위로는 안 올림 · 산 값 밑으로는 안 둠
//     그림자 채점 30건 이상 · 5일 이상 · 합 > 0 · 짝 t > 1.5 → 자동 실전 (증명) · 실전 잠금 20번 합 −1%↓ → 3일 느슨하게 (0.55% · 80%)
//  2) 📡 급락 알림 + 잠금선 위 수익 → 회의 없이 바로 팖 (잠금이 실전일 때만)
//  3) 매도 회의 실패(잘림·시간 초과·오류) → 코드 판단 (항상 실전 · 고침): 센 하락 + 수익 ≥ 비용+0.15% → 팖 · 수익 중 → 손절선 본전+비용+0.1% · 손실 → 규칙대로
//  4) 일지에 최고·최저 시각(peakAt · troughAt · minPct) · 판 뒤 20분 값(post20 · p20) 적음 (잠금 채점용)
//  5) 🪜 길마다 크기 사다리 (실전 · 모든 매수 길 · 회의 포함): 증명 전 15,000원 · 30번+합>0 30,000 · 60번+t>2 50,000 · 100번+최근30 합>0 100,000 · 최근 15번 합<0 한 칸 내림
//     나쁜 길(최근 30번 합<0 · t<−1) → 그림자(연습 기록만 · 실전 주문 안 함) → 연습 15번 이상 · 최근 30번 합>0 → 15,000원으로 다시 (그 뒤 거래만 셈)
//  6) 🚫 유진 코드 길이 수익으로 판 코인은 30분 동안 코드 길로 다시 안 삼 (회의 길은 그대로)
//  7) 🎯 v228.193 유진이 산 코인은 유진이 팖 (대표님): 유진 코인(🎯 데스크 · 📐 기술)의 이익 잠금은 유진 기록(y:1)만으로 따로 증명 → 그때 유진이 직접 올림 (그 전엔 비교 기록만)
//     유진 실전 잠금 최근 20번 합 −1%↓ → 다시 비교만 · ⚙ profitLock '실전'을 대표님이 직접 고르면 예전처럼 바로 · 🧪 새 규칙으로 산 보유(tk.lb)는 그 규칙대로만
//     손절 · 유의 종목 · 급락/BTC 보호 · 전체 정리는 누가 샀든 그대로
//  엔진 본문은 안 바꿈 (main.js 가 sfInstall(engine) 로 고리만)
import { load, save } from './store.js';
import { roundTripPct, plLimit } from './risk.js';
import { plWalk } from './poslock.js';
import { noFill } from './broker.js';
import * as J from './journal.js';

export const SF = Object.freeze({
  key: 'sellFixSt', a: 0.45, lockPct: 0.10, t: 0.7, trail: 0.5, // 잠금 시작(최고 수익 %) · 잠금 위치(비용 위 %) · 따라 올림 시작(목표 거리 비율) · 최고 수익 중 지킬 몫
  aL: 0.55, tL: 0.8, bufPct: 0.05, // 느슨하게 (3일) · 지금 값 아래 여유
  revN: 20, revPct: 1, offDays: 3, keep: 200, waitMin: 2, maxAgeMin: 190, everyMs: 60e3,
  fbProfit: 0.15, fbStopPct: 0.1, fbCap: 0.1, // 회의 실패 코드 판단: 팔기 문턱(비용 위 %) · 손절선(비용 위 %) · 지금 값 아래 여유 %
  proN: 30, proDays: 5, proT: 1.5, p20Min: 20, // 그림자 → 실전 증명 · 판 뒤 20분 값
});
export const SF_HARD = Object.freeze(['dump', 'btc', 'lead']); // 센 하락 신호 (sellmeet.js softSig type)
const fin = Number.isFinite, r8 = x => +(+x).toFixed(8), f0 = n => Math.round(n).toLocaleString('ko-KR');
const tick = p => (p >= 2e6 ? 1000 : p >= 1e6 ? 500 : p >= 5e5 ? 100 : p >= 1e5 ? 50 : p >= 1e4 ? 10 : p >= 1e3 ? 1 : p >= 100 ? 0.1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001);

export const sfMode = cfg => (cfg?.profitLock === 'live' || cfg?.profitLock === 'off' ? cfg.profitLock : 'shadow'); // ⚙ 고른 값 (기본 그림자)
// 실제로 도는 방식: 그림자 + 증명됨(v.pro) → 실전
const isYj = via => via === 'desk' || (typeof via === 'string' && via.startsWith('tk:'));
export const sfYj = pos => isYj(pos?.via);
// 이 보유에 실제로 도는 방식 (🎯 유진 코인은 유진 증명 proY · 🧪 새 규칙 보유는 끔)
export const sfEffPos = (cfg, pos, now = Date.now()) => { const m = sfMode(cfg); if (pos?.tk?.lb) return 'off'; const c = thLoad(now); return m !== 'shadow' ? m : (sfYj(pos) ? c.proY : c.pro) > 0 ? 'live' : 'shadow'; };
export const sfEff = (cfg, v = sfLoad()) => { const m = sfMode(cfg); return m === 'shadow' && +v.pro > 0 ? 'live' : m; };
export function sfLoad() {
  try { const v = load(SF.key, null); if (v && typeof v === 'object') return { q: Array.isArray(v.q) ? v.q : [], rows: Array.isArray(v.rows) ? v.rows : [], loose: +v.loose || 0, lAt: +v.lAt || 0, n: +v.n || 0, dump: +v.dump || 0, fb: +v.fb || 0, pro: +v.pro || 0, proY: +v.proY || 0, yAt: +v.yAt || 0, p20: Array.isArray(v.p20) ? v.p20 : [] }; } catch { /* 새로 */ }
  return { q: [], rows: [], loose: 0, lAt: 0, n: 0, dump: 0, fb: 0, pro: 0, proY: 0, yAt: 0, p20: [] };
}
export function sfSave(v) {
  try { if (v.rows.length > SF.keep) v.rows.splice(0, v.rows.length - SF.keep); if (v.q.length > 60) v.q.splice(0, v.q.length - 60); if (v.p20?.length > 60) v.p20.splice(0, v.p20.length - 60); save(SF.key, v); } catch { /* 기록만 */ }
  return v;
}
// 지금 문턱 (느슨하게 3일이면 0.55% · 80%)
let thC = { at: 0, th: null, pro: 0, proY: 0 };
const thLoad = now => { if (!thC.th || now - thC.at > 10e3 || now < thC.at) { const v = sfLoad(); thC = { at: now, th: sfTh(now, v), pro: v.pro, proY: v.proY }; } return thC; }; // 5초 점검·실시간마다 저장소를 읽지 않게 (10초)
export const sfThNow = (now = Date.now()) => thLoad(now).th;
export const sfEffNow = (cfg, now = Date.now()) => sfEff(cfg, { pro: thLoad(now).pro });
export const sfThReset = () => { thC = { at: 0, th: null, pro: 0, proY: 0 }; };
export const sfTh = (now = Date.now(), v = sfLoad()) => (v.loose > now ? { a: SF.aL, t: SF.tL, loose: true } : { a: SF.a, t: SF.t, loose: false });
export const sfOk = pos => !!pos && pos.entry > 0 && pos.mode !== 'hand' && !(pos.qty <= 0);

// 최고가 (지금 평균 단가로 산 뒤 것만 · 평균이 바뀌면 새로)
export function sfTrack(pos, price) {
  const s = (pos.sf ||= {}), e = +pos.entry;
  if (s.e == null) { s.e = e; s.mx = Math.max(+pos.maxPx || 0, price); return s.mx; }
  if (Math.abs(+s.e - e) > e * 1e-9) { pos.sf = { e, mx: price }; return price; }
  s.mx = Math.max(+s.mx || 0, price);
  return s.mx;
}
// 지금 잠금이 원하는 선 (0 = 아직) · k: 'lock' | 'trail'
export function sfLevel(pos, price, cfg, th = sfTh(), mx = Math.max(+pos.sf?.mx || 0, +pos.maxPx || 0, price)) {
  const e = +pos.entry, rt = roundTripPct(cfg), pk = (mx / e - 1) * 100, T = +pos.target > e ? (+pos.target / e - 1) * 100 : 0;
  const lock = pk >= th.a - 1e-9 ? e * (1 + (rt + SF.lockPct) / 100) : 0;
  const trail = T > 0 && pk >= th.t * T - 1e-9 ? e + SF.trail * (mx - e) : 0;
  const want = Math.max(lock, trail), cap = price * (1 - SF.bufPct / 100) - tick(price);
  return { want, k: trail > lock ? 'trail' : 'lock', cap, lockPx: lock, pk, s: Math.min(want, cap) };
}
// 한 걸음 (빠른 감시 · 5초 점검): 올렸으면 'lock' | 'trail' · 그림자면 pos.sf.sh 에 적기만 · 손절선은 절대 안 내림
export function sfStep(pos, price, cfg, now = Date.now(), th = sfThNow(now)) {
  const md = sfEffPos(cfg, pos, now);
  if (md === 'off' || !(price > 0) || !sfOk(pos)) return '';
  const mx = sfTrack(pos, price), L = sfLevel(pos, price, cfg, th, mx);
  if (!(L.want > 0)) return '';
  const s = L.s, cur = +pos.stop || 0;
  if (!(s >= +pos.entry - 1e-9) || !(s > cur * (1 + 1e-9))) return ''; // 산 값 밑으로는 안 둠 · 올리기만
  const sf = pos.sf;
  if (md === 'shadow') { // 그림자: 올린 때·값을 차례로 (채점은 그 시각부터 그 선)
    if (!sf.sh) sf.sh = { s: r8(s), t: now, b: cur, p: [[now, r8(s)]] };
    else if (s > sf.sh.s) { sf.sh.s = r8(s); (sf.sh.p ||= []).push([now, r8(s)]); if (sf.sh.p.length > 20) sf.sh.p.splice(1, 1); }
    return '';
  }
  if (!sf.t1) { sf.t1 = now; sf.b0 = cur; }
  pos.stop = r8(s); if (!(pos.stopHi >= pos.stop)) pos.stopHi = pos.stop;
  Object.assign(sf, { s: pos.stop, k: L.k, at: now, lv: 1, n: (+sf.n || 0) + 1 });
  return L.k;
}
export function sfLine(pos, k, px) {
  const W = sfYj(pos) ? '🎯 유진' : '지훈';
  const g = ((pos.stop / pos.entry - 1) * 100).toFixed(2), pk = ((+pos.sf?.mx / pos.entry - 1) * 100).toFixed(2);
  return k === 'trail'
    ? `📈 ${W}: ${pos.name || pos.market} 목표까지 ${Math.round(SF.t * 100)}% 넘게 올라 최고 수익(+${pk}%)의 절반을 따라 지킵니다 → 손절선 ${f0(pos.stop)}원 (산 값 +${g}% · 지금 ${f0(px)}원 · 내리지 않음)`
    : `🔒 ${W}: ${pos.name || pos.market} 최고 +${pk}% 찍어서 번 돈 잠금 → 손절선 ${f0(pos.stop)}원 (산 값 +${g}% = 비용 빼고 본전 위 · 지금 ${f0(px)}원 · 내리지 않음)`;
}

// 📡 회의가 안 됐을 때 코드 판단 (같은 입력: 신호 종류 · 지금 값 · 손절선 · 비용)
//  → { act: 'sell' | 'stop' | 'hold', stop?, note, fb: 1 }
export function sfFallback(pos, px, type, cfg) {
  const e = +pos.entry, rt = roundTripPct(cfg), g = (px / e - 1) * 100;
  if (!(e > 0) || !(px > 0)) return { act: 'hold', note: '코드 판단: 값을 몰라 규칙대로', fb: 1 };
  if (SF_HARD.includes(type) && g >= rt + SF.fbProfit - 1e-9) return { act: 'sell', note: `코드 판단: 센 하락 신호 + 수익 ${g.toFixed(2)}% (비용 ${rt.toFixed(2)}% + ${SF.fbProfit}% 넘음) → 지금 팖`, fb: 1 };
  const be = e * (1 + rt / 100 + SF.fbStopPct / 100), cap = px * (1 - SF.fbCap / 100);
  if (g > 0) {
    const s = Math.min(be, cap);
    if (s > (+pos.stop || 0) * (1 + 1e-9) && s >= e - 1e-9) return { act: 'stop', stop: r8(s), note: `코드 판단: 수익 중(${g.toFixed(2)}%) → 손절선을 ${f0(s)}원으로 올려 본전(비용 포함) 지킴`, fb: 1 };
    return { act: 'hold', note: `코드 판단: 수익 중(${g.toFixed(2)}%)이지만 손절선이 이미 높거나 지금 값에 너무 가까워 그대로`, fb: 1 };
  }
  return { act: 'hold', note: `코드 판단: 손실 중(${g.toFixed(2)}%) → 손절·시간 규칙대로`, fb: 1 };
}

// 판 때 채점 줄 (잠금이 판 것 · 그림자 잠금이 있던 것)
export function sfQueue(pos, trade, cfg, now = Date.now(), v = sfLoad()) {
  const sf = pos?.sf;
  if (!sf || !(pos.entry > 0) || !(+trade?.exit > 0)) return null;
  const x = +trade.exit, lim = plLimit(pos, cfg), o = +pos.openedAt || now;
  const base = { pid: String(pos.id || ''), m: pos.market, e: +pos.entry, x, o, c: now, end: lim > 0 ? Math.max(o + lim * 60e3, now) : now + 60 * 60e3, tg: +pos.target || 0, rt: roundTripPct(cfg), ...(sfYj(pos) ? { y: 1 } : {}) };
  let it = null;
  if (sf.lv && sf.s > 0 && x <= sf.s * 1.003 && fin(+sf.b0)) it = { ...base, lv: 1, s: +sf.s, b0: +sf.b0 }; // 잠금선에서 팔림
  else if (sf.sh?.s > 0) it = { ...base, lv: 0, s: +sf.sh.s, st: +sf.sh.t, p: Array.isArray(sf.sh.p) && sf.sh.p.length ? sf.sh.p : [[+sf.sh.t, +sf.sh.s]] };
  if (!it) return null;
  v.q.push(it); sfSave(v);
  return it;
}
const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);
// 한 줄 채점: d = (잠금으로 판 값 − 잠금 없었다면) / 산 값 % (+ 면 잠금이 나음)
export function sfGrade(it, bars) {
  if (it.lv) { // 실전: 판 뒤 원래 손절선·목표·시간 한도로 들고 갔다면
    const w = plWalk(bars, { e: it.e, from: it.c, stop: it.b0, tg: it.tg, end: it.end, rt: it.rt, lock: null });
    if (!w) return null;
    return { pid: it.pid, m: it.m, at: it.c, lv: 1, x: it.x, w: r8(w.px), why: w.why, ...(it.y ? { y: 1 } : {}), d: +(((it.x - w.px) / it.e) * 100).toFixed(3) };
  }
  // 그림자: 잠금선을 원한 때부터 (올린 때마다 그 선) 실제로 판 때까지 닿았으면 그 값에 팔았을 것 · 안 닿았으면 같음 (0)
  const P = (Array.isArray(it.p) && it.p.length ? it.p : [[it.st, it.s]]).map(([t, s]) => [+t, +s]).sort((a, b) => a[0] - b[0]);
  let lp = it.x;
  for (const k of bars) {
    if (k.t < P[0][0]) continue;
    if (k.t >= it.c) break;
    let st = 0; for (const [t, s] of P) if (t <= k.t && s > st) st = s; // 봉이 시작되기 전에 올린 선만 (그 봉 저가가 올리기 전일 수 있어서)
    if (st > 0 && k.l <= st) { lp = Math.min(st, k.o); break; }
  }
  return { pid: it.pid, m: it.m, at: it.c, lv: 0, x: it.x, w: r8(lp), ...(it.y ? { y: 1 } : {}), d: +(((lp - it.x) / it.e) * 100).toFixed(3) };
}
// 자가 점검: 마지막 느슨하게 뒤 실전 잠금 20번 합 < −1% → 3일 느슨하게
export function sfReview(v, now = Date.now()) {
  if (v.loose > now) return null;
  const last = v.rows.filter(r => r.lv && !r.y && +r.at > (v.lAt || 0)).slice(-SF.revN);
  if (last.length < SF.revN) return null;
  const sum = +last.reduce((a, r) => a + (+r.d || 0), 0).toFixed(2);
  if (!(sum < -SF.revPct)) return null;
  v.loose = now + SF.offDays * 86400e3; v.lAt = now;
  return { sum, n: last.length };
}
// 그림자 → 실전 증명: 그림자 채점 30건 이상 · 5일 이상에 걸침 · 합 > 0 · 짝 t > 1.5 (잠금 판 값 − 실제 판 값)
export function tStat(xs) {
  const a = xs.filter(fin), n = a.length; if (!n) return { n: 0, sum: 0, t: 0 };
  const sum = a.reduce((x, y) => x + y, 0), m = sum / n, sd = n > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (n - 1)) : 0;
  return { n, sum: +sum.toFixed(3), t: sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : (m > 0 ? 9 : m < 0 ? -9 : 0) };
}
// 🎯 유진 잠금 실전 최근 20번 합 < −1% → 다시 비교 기록만 (그 뒤 줄로 다시 증명)
export function sfReviewY(v, now = Date.now()) {
  if (!(v.proY > 0)) return null;
  const last = v.rows.filter(r => r.lv && r.y && +r.at > v.proY).slice(-SF.revN); if (last.length < SF.revN) return null;
  const sum = +last.reduce((a, r) => a + (+r.d || 0), 0).toFixed(2); if (!(sum < -SF.revPct)) return null;
  v.proY = 0; v.yAt = now; return { sum, n: last.length };
}
// y: 🎯 유진 코인 줄만 (1) · 나머지 줄만 (0)
export function sfProve(v, now = Date.now(), y = 0) {
  if (+(y ? v.proY : v.pro) > 0) return null;
  const sh = v.rows.filter(r => !r.lv && fin(+r.d) && !!r.y === !!y && (!y || +r.at > (v.yAt || 0)));
  if (sh.length < SF.proN) return null;
  const ats = sh.map(r => +r.at).filter(fin), span = (Math.max(...ats) - Math.min(...ats)) / 86400e3;
  const st = tStat(sh.map(r => +r.d));
  if (span < SF.proDays || !(st.sum > 0) || !(st.t > SF.proT)) return null;
  if (y) v.proY = now; else v.pro = now;
  return { ...st, days: +span.toFixed(1) };
}
// 판 뒤 20분 값 → 일지 줄에 붙임 (post20 · p20 = 판 값 대비 %)
export function sfP20Patch(pid, at, px, x) {
  const arr = J.trades(); const t = arr.findLast?.(r => String(r?.pid) === String(pid) && r?.at === at) ?? [...arr].reverse().find(r => String(r?.pid) === String(pid) && r?.at === at);
  if (!t) return false;
  t.post20 = r8(px); if (x > 0) t.p20 = +((px / x - 1) * 100).toFixed(2);
  save('journal', arr); return true;
}
export async function sfTick(eng, now = Date.now()) {
  if (eng.__sfBusy || now - (eng.__sfAt || 0) < SF.everyMs) return null;
  eng.__sfAt = now; eng.__sfBusy = true;
  try {
    let v = sfLoad();
    if (!eng.api?.candles) return null;
    for (const it of v.q.filter(x => now >= Math.max(x.end, x.c) + SF.waitMin * 60e3).slice(0, 2)) {
      let row = null;
      if (now - it.o <= SF.maxAgeMin * 60e3) { try { row = sfGrade(it, barsOf(await eng.api.candles(it.m, 1, 200))); } catch { row = null; } }
      v = sfLoad();
      v.q = v.q.filter(x => !(x.pid === it.pid && x.c === it.c));
      if (row) v.rows.push(row);
      sfSave(v);
    }
    // 판 뒤 20분 값 (1분봉 · 끝난 지 3시간 안)
    for (const it of sfLoad().p20.filter(x => now >= x.due + 60e3).slice(0, 3)) {
      let px = 0;
      if (now - it.due < 180 * 60e3) { try { const b = barsOf(await eng.api.candles(it.m, 1, 200)).filter(k => k.t <= it.due); px = b.length ? b.at(-1).c : 0; } catch { px = 0; } }
      try { if (px > 0) sfP20Patch(it.pid, it.at, px, it.x); } catch { /* 일지 그대로 */ }
      v = sfLoad(); v.p20 = v.p20.filter(x => !(x.pid === it.pid && x.at === it.at)); sfSave(v);
    }
    v = sfLoad();
    const pr = sfMode(eng.cfg) === 'shadow' ? sfProve(v, now) : null;
    if (pr) { sfSave(v); sfThReset(); eng.ui?.say?.('GUARD', `🔒 이익 잠금 증명됨: 그림자 ${pr.n}건 (${pr.days}일) 잠금이 실제보다 합 +${pr.sum}% (t ${pr.t}) → 이제 실전으로 손절선을 올립니다.`); }
    const py = sfMode(eng.cfg) === 'shadow' ? sfProve(v, now, 1) : null;
    if (py) { sfSave(v); sfThReset(); eng.ui?.say?.('DESK', `🔒 🎯 유진: 제가 산 코인의 이익 잠금이 증명됐어요 (${py.n}건 · ${py.days}일 · 합 +${py.sum}% · t ${py.t}) → 이제 제가 직접 손절선을 올립니다.`); }
    const ry = sfReviewY(v, now);
    if (ry) { sfSave(v); sfThReset(); eng.ui?.say?.('DESK', `🔒 🎯 유진: 이익 잠금 실전 최근 ${ry.n}번 합 ${ry.sum}% → 다시 비교 기록만 합니다.`); }
    const rv = sfReview(v, now);
    if (rv) { sfSave(v); sfThReset(); eng.ui?.say?.('GUARD', `🔒 이익 잠금 자가 점검: 잠금으로 판 최근 ${rv.n}번이 원래 계획대로 들고 갔을 때보다 합 ${rv.sum}% 나빠서 ${SF.offDays}일 느슨하게 합니다 (잠금 시작 +${SF.aL}% · 따라 올림 목표 ${Math.round(SF.tL * 100)}%).`); }
    try { await ldTick(eng, now); } catch { /* 사다리 다음 분 */ }
    return rv;
  } finally { eng.__sfBusy = false; }
}
// 📋 한 줄
export function sfSum(cfg, now = Date.now(), v = sfLoad()) {
  const md = sfEff(cfg, v), th = sfTh(now, v), live = v.rows.filter(r => r.lv), l20 = live.slice(-SF.revN), sh = v.rows.filter(r => !r.lv), yj = sh.filter(r => r.y && +r.at > (v.yAt || 0)).length;
  const s = a => +a.reduce((x, r) => x + (+r.d || 0), 0).toFixed(2);
  return `🔒 이익 잠금 ${md === 'live' ? (sfMode(cfg) === 'shadow' ? '실전 (그림자에서 증명됨)' : '실전') : md === 'shadow' ? `그림자 (증명: ${SF.proN}건·${SF.proDays}일·합>0·t>${SF.proT} → 자동 실전)` : '끔'} · 시작 +${th.a}% · 따라 올림 목표 ${Math.round(th.t * 100)}%${th.loose ? ' (3일 느슨하게)' : ''} · 잠금으로 판 채점 ${live.length}건 (최근 ${l20.length}건 합 ${s(l20)}%)${sh.length ? ` · 그림자 ${sh.length}건 합 ${s(sh)}%` : ''} · 🎯 유진 코인은 유진이: ${sfMode(cfg) === 'off' ? '끔' : sfMode(cfg) === 'live' || v.proY > 0 ? '실전' : `비교 ${yj}/${SF.proN}`} · 📡 급락 바로 팖 ${v.dump}번 · 회의 실패 코드 판단 ${v.fb}번`;
}
const bump = k => { try { const v = sfLoad(); v[k] = (+v[k] || 0) + 1; sfSave(v); } catch { /* 셈만 */ } };

// 엔진 고리 (엔진 본문은 그대로)
export function sfInstall(eng) {
  if (!eng || eng.__sfOn) return false;
  eng.__sfOn = true;
  // 1) 이익 잠금: 빠른 감시(fastCheck)·5초 점검 둘 다 checkExit 전에 wallHold 를 부름 → 그 뒤에 한 걸음
  const wh0 = eng.wallHold;
  eng.wallHold = function (pos, px, now = Date.now()) {
    let r = ''; try { r = typeof wh0 === 'function' && !pos?.tk?.lb /* 🧪 새 규칙으로 산 보유는 그 손절 그대로 */ ? wh0.call(this, pos, px, now) : ''; } finally {
      try { sfPk(pos, px, now); } catch { /* 기록만 */ }
      try {
        const k = sfStep(pos, px, this.cfg, now);
        if (k) { const sf = pos.sf, said = (sf.said ||= {}); if (!said[k]) { said[k] = 1; this.ui?.say?.(sfYj(pos) ? 'DESK' : 'WATCH', sfLine(pos, k, px)); if (k === 'lock') bump('n'); } this.save?.(); }
      } catch { /* 잠금 오류 → 손절선 그대로 */ }
    }
    return r;
  };
  // 🎯 유진 코인의 목표 도달 말은 유진이 (engine.js 는 안 바꿈 · 말하는 사람만)
  try {
    const u = eng.ui, s0 = u?.say;
    if (typeof s0 === 'function' && !s0.yjV) { const f = function (who, t, ...a) { return s0.call(this, who === 'WATCH' && /데스크 목표가/.test(String(t)) ? 'DESK' : who, t, ...a); }; f.yjV = 1; u.say = f; }
  } catch { /* 말만 */ }
  // 2) 📡 센 하락 알림 + 잠금선 위(수익) → 회의 없이 바로 팖
  const sm0 = eng.sellMeeting;
  if (typeof sm0 === 'function') eng.sellMeeting = async function (pos, sig, px, pre = {}) {
    try {
      if (sfEffNow(this.cfg) === 'live' && sig !== 'target' && sig !== 'scalptime' && SF_HARD.includes(pre?.type) && sfOk(pos) && !this.sellBusy?.has(pos.id) && !this.closing?.has(pos.id)) {
        const p = this.prices?.[pos.market] || px, lk = pos.entry * (1 + (roundTripPct(this.cfg) + SF.lockPct) / 100);
        if (p >= lk) {
          const g = ((p / pos.entry - 1) * 100).toFixed(2);
          pos.lastMeet = Date.now();
          this.ui?.say?.('WATCH', `📡 지훈: ${pos.name || pos.market} ${sig} · 지금 +${g}%로 잠금선(+${(roundTripPct(this.cfg) + SF.lockPct).toFixed(2)}%) 위라 회의 없이 바로 팝니다 (번 돈 지키기).`);
          try { this.watchNote?.(pos, p, '바로 팖 (번 돈 지키기)', [`신호: ${sig}`, `센 하락 신호 + 수익 ${g}% (잠금선 위) → 회의 기다리지 않고 팖`]); pos.noteDone = Date.now(); } catch { /* 메모만 */ }
          bump('dump');
          await this.sellOrAsk(pos, 'meetsell', p);
          return { act: 'sell', code: true, sf: 1 };
        }
      }
    } catch { /* 실패하면 예전처럼 회의 */ }
    return sm0.call(this, pos, sig, px, pre);
  };
  // 3) 회의 실패 코드 판단 (engine-sell.js 가 this.sfFallback 을 부름)
  eng.sfFallback = function (pos, px, type, why) {
    const a = sfFallback(pos, px, type, this.cfg);
    const ACT = { sell: '지금 팖', stop: `손절선 ${f0(a.stop || 0)}원으로 올림`, hold: '그대로 (규칙대로)' };
    this.ui?.say?.('WATCH', `📡 지훈: AI 회의 실패 (${why}) → ${a.note.replace(/^코드 판단: /, '코드 판단: ')} · ${ACT[a.act]}`);
    bump('fb');
    return a;
  };
  // 4) 판 때 채점 줄 · 1분마다 채점·자가 점검
  const w0 = eng.wallClose;
  eng.wallClose = function (pos, trade, ...a) {
    try { sfQueue(pos, trade, this.cfg); } catch { /* 채점 줄만 */ }
    try { sfMark(pos, trade); } catch { /* 일지 칸만 */ }
    try { ldClose(this, trade); } catch { /* 30분 금지만 */ }
    return typeof w0 === 'function' ? w0.call(this, pos, trade, ...a) : undefined;
  };
  // 5) 🪜 크기 사다리 · 🚫 30분 금지: 모든 매수 금액 맨 마지막(brdKrw 뒤 · 주문 바로 앞)에서
  const bk0 = eng.brdKrw;
  eng.brdKrw = function (m, krw, plan = {}) {
    const k = typeof bk0 === 'function' ? bk0.call(this, m, krw, plan) : krw;
    return ldKrw(this, m, k, plan || {});
  };
  // 🧱 주문 직전 관문이 금액을 키워도(증명된 벽 손절 크기 ↑) 사다리 한도 위로는 안 감
  const pg0 = eng.preBuyGate;
  if (typeof pg0 === 'function') eng.preBuyGate = async function (m, krw, px, plan, ...a) {
    const g = await pg0.call(this, m, krw, px, plan, ...a);
    try { const cap = +plan?.ldCap; if (cap > 0 && g && typeof g === 'object' && +g.krw > cap) return { ...g, krw: Math.max(cap, Math.min(+g.krw, krw)) }; } catch { /* 그대로 */ }
    return g;
  };
  const t0 = eng.tick;
  if (typeof t0 === 'function') eng.tick = async function (...a) {
    try { return await t0.apply(this, a); } finally { try { sfTick(this).catch(() => {}); } catch { /* 채점만 */ } }
  };
  return true;
}

// 최고·최저 시각 (보유 중 · 모드와 상관없이 기록만)
export function sfPk(pos, px, now = Date.now()) {
  if (!(px > 0) || !(pos?.entry > 0)) return;
  const k = (pos.pkt ||= { mx: px, mxAt: now, mn: px, mnAt: now });
  if (px > k.mx) { k.mx = px; k.mxAt = now; }
  if (px < k.mn) { k.mn = px; k.mnAt = now; }
}
// 판 때 일지 칸 + 20분 뒤 값 줄
export function sfMark(pos, trade, now = Date.now()) {
  const k = pos?.pkt;
  if (k && pos.entry > 0) Object.assign(trade, { peakAt: new Date(k.mxAt).toISOString(), troughAt: new Date(k.mnAt).toISOString(), minPct: +((k.mn / pos.entry - 1) * 100).toFixed(2) });
  if (trade?.at && +trade.exit > 0 && pos?.market) { const v = sfLoad(); v.p20.push({ pid: String(trade.pid ?? pos.id ?? ''), at: trade.at, m: pos.market, x: +trade.exit, due: now + SF.p20Min * 60e3 }); sfSave(v); }
}

// ── 🪜 길마다 크기 사다리 · 나쁜 길 그림자 · 🚫 익절 코인 30분 금지 ──
export const LD = Object.freeze({
  key: 'laneLadSt', krw: Object.freeze([15000, 30000, 50000, 100000]), n1: 30, n2: 60, t2: 2, n3: 100, w: 30, dn: 15,
  badT: -1, badMin: 15, shMin: 15, banMs: 30 * 60e3, paperKeep: 300, gradeMin: 2, maxAgeMin: 190, mmDef: 60, mmMax: 180,
});
export const laneOf = via => String(via || 'meet');
export const isCodeLane = via => laneOf(via) !== 'meet'; // 🚫 30분 금지는 회의 길 빼고
// 회의(결재)로 산 거래: 회의 번호(mno)가 있거나 회의 유형 via (정기·직접·즉시·타이밍·급등 회의) → 30분 금지 안 검
const MEET_VIA = new Set(['meet', 'manual', 'instant', 'timing', 'surge']);
export const isMeetTrade = t => !!t?.mno || MEET_VIA.has(laneOf(t?.via));
export function ldLoad() {
  try { const v = load(LD.key, null); if (v && typeof v === 'object') return { lanes: v.lanes && typeof v.lanes === 'object' ? v.lanes : {}, paper: Array.isArray(v.paper) ? v.paper : [], ban: v.ban && typeof v.ban === 'object' ? v.ban : {} }; } catch { /* 새로 */ }
  return { lanes: {}, paper: [], ban: {} };
}
export function ldSave(v, now = Date.now()) {
  try { if (v.paper.length > LD.paperKeep) v.paper.splice(0, v.paper.length - LD.paperKeep); for (const m of Object.keys(v.ban)) if (!(v.ban[m] > now)) delete v.ban[m]; save(LD.key, v); } catch { /* 기록만 */ }
  return v;
}
const sumOf = xs => +xs.reduce((a, b) => a + b, 0).toFixed(3);
// 증명 단계 (0~3) · xs = 비용 뺀 % (오래된 → 새)
export function ldLevel(xs) {
  const n = xs.length, all = tStat(xs);
  let L = 0;
  if (n >= LD.n1 && all.sum > 0) L = 1;
  if (L >= 1 && n >= LD.n2 && all.t > LD.t2) L = 2;
  if (L >= 2 && n >= LD.n3 && sumOf(xs.slice(-LD.w)) > 0) L = 3;
  if (n >= LD.dn && sumOf(xs.slice(-LD.dn)) < 0) L = Math.max(0, L - 1);
  return L;
}
export function ldBad(xs) { const l = xs.slice(-LD.w); if (l.length < LD.badMin) return null; const st = tStat(l); return st.sum < 0 && st.t < LD.badT ? st : null; }
// 길의 실전 거래 (다시 살린 뒤 것만)
export function ldTrades(lane, trades, since = 0) {
  return trades.filter(t => t && !t.gone && t.mode === 'live' && fin(+t.pct) && laneOf(t.via) === lane && !(Date.parse(t.at) <= since)).map(t => +t.pct);
}
// 길 상태 정하기 (말할 것은 돌려줌) → { lv, krw, sh, say }
export function ldEval(lane, v, trades, now = Date.now()) {
  const L = (v.lanes[lane] ||= { lv: 0, sh: 0, pr: 0 });
  let say = '';
  if (L.sh) {
    const pp = v.paper.filter(r => r.lane === lane && fin(r.d) && r.at >= L.sh).map(r => r.d), l30 = pp.slice(-LD.w), s30 = sumOf(l30);
    if (pp.length >= LD.shMin && s30 > 0) { L.sh = 0; L.pr = now; L.lv = 0; say = `🎯 유진: ${lane} 길 연습 최근 ${l30.length}번 합 +${s30}% → 다시 실전 (1단계 ${f0(LD.krw[0])}원부터)`; }
    else return { lv: -1, krw: 0, sh: true, say: '', n: pp.length, s30 };
  }
  const xs = ldTrades(lane, trades, L.pr || 0), bad = ldBad(xs);
  if (bad) { L.sh = now; L.lv = -1; return { lv: -1, krw: 0, sh: true, say: `🎯 유진: ${lane} 길 최근 ${Math.min(xs.length, LD.w)}번 합 ${bad.sum}% (t ${bad.t}) → 그림자로 내림 (실전 주문 안 함 · 연습 기록으로 계속 공부 · 연습 최근 합 > 0 이면 ${f0(LD.krw[0])}원으로 다시)`, n: 0 }; }
  const lv = ldLevel(xs);
  if (lv !== L.lv && !say) say = `🎯 유진: ${lane} 길 크기 ${L.lv >= 0 ? f0(LD.krw[L.lv] || LD.krw[0]) : '그림자'} → ${f0(LD.krw[lv])}원 (실전 ${xs.length}번 · 합 ${sumOf(xs)}%)`;
  L.lv = lv;
  return { lv, krw: LD.krw[lv], sh: false, say, n: xs.length };
}
// 매수 금액 맨 마지막: 실전만 사다리 · 30분 금지는 모든 모드 (회의 길 빼고 · 더 사기 빼고)
export function ldKrw(eng, m, krw, plan = {}, now = Date.now()) {
  const via = laneOf(plan.via), add = plan.posId != null;
  let v = null;
  try {
    v = ldLoad();
    if (!add && isCodeLane(via) && v.ban[m] > now) throw noFill(Object.assign(new Error(`🚫 ${String(plan.name || m).replace(/^KRW-/, '')}: 수익으로 판 지 30분 안 → 유진 코드 길로 다시 안 삼 (${Math.ceil((v.ban[m] - now) / 60e3)}분 남음)`), { bookSkip: true, ldSkip: true }));
    if (eng?.cfg?.mode !== 'live' || !(krw > 0)) return krw;
    const r = ldEval(via, v, J.trades(), now);
    if (r.say) eng.ui?.say?.('DESK', r.say);
    if (r.sh) {
      if (!add) { const px = +eng.prices?.[m] || 0; if (px > 0 && +plan.stopPct > 0) v.paper.push({ lane: via, m, at: now, px, sp: +plan.stopPct, tp: +plan.targetPct || 0, mm: Math.min(LD.mmMax, +plan.x?.maxMin || LD.mmDef), d: null }); }
      ldSave(v, now);
      throw noFill(Object.assign(new Error(`🎯 ${via} 길 그림자 (최근 손해) → 실전 주문 대신 연습 기록`), { bookSkip: true, ldSkip: true, ldShadow: true }));
    }
    if (r.say) ldSave(v, now);
    try { plan.ldCap = Math.max(5000, r.krw); } catch { /* 위 한도 표시만 */ } // 주문 직전 관문(preBuyGate · 🧱 벽 크기 ↑)도 이 한도를 못 넘게
    return krw > r.krw ? Math.max(5000, r.krw) : krw; // 위 한도만 (더 키우지 않음 · 빗썸 최소 5천 원)
  } catch (e) { if (e?.ldSkip) throw e; return krw; }
}
// 판 때: 유진 코드 길 + 수익 → 30분 금지
export function ldClose(eng, trade, now = Date.now()) {
  if (!trade?.market || isMeetTrade(trade) || !(+trade.pct > 0)) return false;
  const v = ldLoad(); v.ban[trade.market] = now + LD.banMs; ldSave(v, now); return true;
}
// 연습 매수 채점 (1분봉: 손절 먼저 · 목표 · 시간 끝 종가) → 비용 뺀 %
export function ldGrade(r, bars, rt = 0.18) {
  const w = plWalk(bars, { e: r.px, from: r.at, stop: r.px * (1 - r.sp / 100), tg: r.tp > 0 ? r.px * (1 + r.tp / 100) : 0, end: r.at + r.mm * 60e3, rt, lock: null });
  return w ? +((w.px / r.px - 1) * 100 - rt).toFixed(3) : null;
}
export async function ldTick(eng, now = Date.now()) {
  let v = ldLoad();
  for (const r of v.paper.filter(x => x.d == null && !x.x && now >= x.at + (x.mm + LD.gradeMin) * 60e3).slice(0, 2)) {
    let d = null;
    if (now - r.at <= (r.mm + LD.maxAgeMin) * 60e3 && eng.api?.candles) { try { d = ldGrade(r, barsOf(await eng.api.candles(r.m, 1, 200)), roundTripPct(eng.cfg)); } catch { d = null; } }
    v = ldLoad(); const it = v.paper.find(x => x.at === r.at && x.m === r.m && x.lane === r.lane);
    if (it) { if (d == null) it.x = 1; else it.d = d; }
    ldSave(v, now);
  }
  if (eng.cfg?.mode !== 'live') return;
  v = ldLoad(); const T = J.trades(); let ch = false;
  for (const lane of new Set([...Object.keys(v.lanes), ...T.filter(t => t?.mode === 'live').map(t => laneOf(t.via))])) { const r = ldEval(lane, v, T, now); if (r.say) { ch = true; eng.ui?.say?.('DESK', r.say); } }
  if (ch || Object.keys(v.lanes).length) ldSave(v, now);
}
// 📋 한 줄
export function ldSum(now = Date.now(), v = ldLoad()) {
  const ls = Object.entries(v.lanes);
  if (!ls.length) return `🪜 길 크기 사다리: 아직 실전 매수 없음 (증명 전 ${f0(LD.krw[0])}원)`;
  const ban = Object.entries(v.ban).filter(([, t]) => t > now).length;
  return `🪜 길 크기 사다리: ` + ls.map(([k, L]) => `${k} ${L.sh ? '그림자' : f0(LD.krw[L.lv] || LD.krw[0])}`).join(' · ') + (ban ? ` · 🚫 30분 금지 ${ban}코인` : '');
}
