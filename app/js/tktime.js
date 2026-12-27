// 🎯 v228.121 유진 시간 손절 줄이기 (📐 기술 길 · 순수 함수 · 의존은 tickfix 만 · risk.js tkExit 가 ttEnd 를 씀)
//  사고 (18:41~20:18): 기술 길 18번 3승 15패 · 15패 중 11번이 '시간 손절' (−0.03~−0.57%) · 진짜 손절은 4번
//   v228.111 뒤 목표를 +1.0~1.5% 로 올려 정해진 시간 안에 못 닿음 → 시간 끝에 작은 손해 + 왕복 비용 0.18%
//  ① 목표 가깝게: 묶음마다 목표 상한 (되돌림·지지·호가 0.5 · 추세·돌파 0.7 · 다른 시장 0.6)
//     목표 ≥ 손절 × 1 · ≥ 왕복 비용 + 0.25% · ≥ 호가 3칸 (손절은 그대로 · 예전 '목표 ≥ 손절 × 2' 바닥은 이 길에선 안 씀)
//     시간 끝에 비용 뺀 손익 ≥ +0.2% → '⏱ 시간 익절' (이긴 거래로 적음 · 손절 아님)
//  ② 코인 맞춤 목표: 목표 = min(묶음 상한, max(0.5%, 최근 움직임 × 0.8)) · 움직임 = 최근 45개 1분봉의 15분 (고가 − 저가) ÷ 종가 가운데값
//     조용한 코인은 짧게 · 바쁜 코인은 상한까지 · 움직임 × 0.8 > 1.0% 일 때만 1.0% 까지 (추가 요청 0 · tkPrep 봉)
//  ④ 시간 끝 → 본전 지정가: 비용 뺀 손익 < +0.2% 면 바로 시장가로 안 팔고 산 값 × (1 + 왕복 비용) + 1호가(올림)에 지정가 매도
//     (걸린 목표가 지정가는 tplimit 가 먼저 취소·확인 뒤 새 값으로 · 두 번 안 팖) · 10분 기다림 · 손절선은 그대로 (닿으면 취소 뒤 시장가)
//     10분 안 팔리면 취소 뒤 시장가 · 다시 켜져도 pos.tk.be 로 이어감 · '⏱→본전 지정가'
//  ⑤ 확인 매수: 돌파 아닌 기술은 신호 뒤 다음 1분봉이 양봉(종가 > 시가 · 종가 ≥ 신호 값 × 0.999)으로 닫히면 삼 (지정가 그대로)
//     음봉 · 신호보다 +0.4% 넘게 달아남(추격) · 2봉 지남 → 안 삼 · 예전(신호 때 삼)은 같은 신호로 그림자 비교
//  항목마다 자동 되돌리기: 같은 신호로 '새 방식' vs '예전 방식' 그림자 짝 (달라진 거래만) 최근 15번 평균 < 0 · t < −1 → 그 항목만 3일 끔 (그 뒤 다시 켬)
import { tickOf, tickPct } from './tickfix.js';

const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
const up2 = x => Math.ceil(x * 100 - 1e-9) / 100;

export const TT = Object.freeze({
  cap: Object.freeze({ dip: 0.5, sup: 0.5, book: 0.5, trend: 0.7, brk: 0.7, mkt: 0.6 }), // ① 묶음 목표 상한 %
  floor: 0.5, hi: 1.0, mvK: 0.8, mvWin: 15, mvN: 31, // ② 0.5% 바닥 · 1.0% (움직임 × 0.8 > 1.0 일 때만) · 15분 창 · 창 31개 (봉 45개)
  slK: 1, costAdd: 0.25, ticks: 3, // 목표 ≥ 손절 × 1 · 왕복 비용 + 0.25% · 호가 3칸
  splitAt: 0.6, splitPad: 0.01, // (B) 나눠 팔기 자리(목표의 60%)가 본전+비용 선보다 위 (tkTune 검사와 같음) (비용이 큰 설정에서 반 팔자마자 남은 반이 손절되지 않게 · techlanes TK.splitAt 과 같음)
  take: 0.2, // 시간 끝 비용 뺀 +0.2%↑ → 시간 익절
  beMin: 10, beMs: 10 * 60e3, // ④ 본전 지정가 10분
  cfBars: 2, cfMin: 0.999, chase: 0.4, // ⑤ 확인 봉 2개까지 · 종가 ≥ 신호 × 0.999 · +0.4% 넘게 달아나면 안 삼
  items: Object.freeze([1, 2, 4, 5]), offN: 15, offT: -1, offMs: 3 * 864e5, keepPr: 60, keepEv: 800,
  key: 'tkTimeSt',
});
export const TT_KO = Object.freeze({ 1: '① 목표 가깝게', 2: '② 코인 맞춤 목표', 4: '④ 시간 끝 본전 지정가', 5: '⑤ 확인 매수' });
// 일지 이름표 (main.js 가 EXIT_LABEL 에 더함 · 매도 주문 이유는 'time'·'target' 그대로 · 기록만 바꿈)
export const TT_LABEL = Object.freeze({ tktake: '⏱ 시간 익절', tkbe: '⏱→본전 지정가' });
export const rtPct = (cfg = {}) => 2 * ((fin(+cfg.feePct) ? +cfg.feePct : 0.04) + (fin(+cfg.slippagePct) ? +cfg.slippagePct : 0.05));
const rtOfCost = c => 2 * ((fin(+c?.fee) ? +c.fee : 0.04) + (fin(+c?.slip) ? +c.slip : 0.05));

// ── ② 최근 움직임 % (S: 1분봉 열 · i 까지) → 15분 (고가 − 저가) ÷ 종가 의 가운데값 · 봉이 모자라면 null
export function ttMove(S, i = S?.n - 1) {
  if (!S || !(S.n > 0) || !(i >= TT.mvWin - 1)) return null;
  const xs = [];
  for (let e = Math.max(TT.mvWin - 1, i - TT.mvN + 1); e <= i; e++) {
    let H = -Infinity, L = Infinity; for (let k = e - TT.mvWin + 1; k <= e; k++) { if (S.h[k] > H) H = S.h[k]; if (S.l[k] < L) L = S.l[k]; }
    if (S.c[e] > 0 && H >= L) xs.push((H - L) / S.c[e] * 100);
  }
  if (xs.length < 10) return null;
  xs.sort((a, b) => a - b); const n = xs.length;
  return r3(n % 2 ? xs[n >> 1] : (xs[n / 2 - 1] + xs[n / 2]) / 2);
}
// ── ①② 목표 % : o { fam, sl, tg0(예전 목표), mv(움직임 %), px, seen(호가 칸 사이), rt(왕복 비용 %), f1, f2 }
export function ttTarget(o = {}) {
  const tg0 = +o.tg0, sl = +o.sl; if (!o.f1 && !o.f2) return tg0;
  const cap = o.f1 ? (TT.cap[o.fam] ?? 0.6) : (fin(tg0) && tg0 > 0 ? tg0 : (TT.cap[o.fam] ?? 0.6));
  let tg = cap;
  if (o.f2 && fin(+o.mv) && +o.mv > 0) { const w = TT.mvK * +o.mv; tg = o.f1 && w > TT.hi ? TT.hi : Math.min(cap, Math.max(TT.floor, w)); }
  const rt = fin(+o.rt) ? +o.rt : 0.18;
  tg = Math.max(tg, sl > 0 ? sl * TT.slK : 0, rt + TT.costAdd, (rt + TT.splitPad) / TT.splitAt);
  if (+o.px > 0) { const tp = tickPct(+o.px, +o.seen || 0); if (fin(tp)) tg = Math.max(tg, TT.ticks * tp); }
  return up2(tg);
}
// ── ④ 본전 지정가 값: 산 값 × (1 + 왕복 비용) + 1호가 → 호가 칸으로 올림
export function ttBePx(entry, rt = 0.18, seen = 0) {
  entry = +entry; if (!(entry > 0)) return 0;
  const raw = entry * (1 + (+rt || 0) / 100), tk = Math.max(tickOf(raw), +seen > 0 ? +seen : 0), d = tk >= 1 ? 0 : Math.min(10, Math.ceil(-Math.log10(tk) - 1e-9));
  return +(Math.ceil((raw + tk) / tk - 1e-9) * tk).toFixed(d);
}
// ── ①④ 시간 끝 (risk.js tkExit 가 시간이 다 됐을 때 부름) → 'time'(시장가) | 'target'(본전 값에 닿음 · 걸린 지정가 없을 때) | ''(본전 지정가 기다림)
//  pos.tk.tt: 산 때 켜진 항목 { i1, i2, be, i5 } · 없으면 예전 그대로 'time'
export function ttEnd(pos, price, cfg = {}, now = Date.now()) {
  const k = pos?.tk || {}, t = k.tt;
  if (!t || typeof t !== 'object' || !(+pos.entry > 0) || !(price > 0)) return 'time';
  const rt = rtPct(cfg), net = (price / +pos.entry - 1) * 100 - rt;
  if (k.be && typeof k.be === 'object') {
    if (now - (+k.be.at || 0) >= TT.beMs) return 'time'; // 10분 지남 → 취소 뒤 시장가 (tplimit close 가 먼저 취소)
    if (!pos.tl && +k.be.px > 0 && price >= +k.be.px) return 'target'; // 걸린 지정가가 없을 때 (모의 · 못 건 때): 본전 값에 닿음 → 팖
    return '';
  }
  if (net >= TT.take) { if (t.i1) t.tk = 1; return 'time'; } // 시간 익절 (기록 이름만 바뀜)
  if (!t.be || pos.partialDone || pos.closedWhy || pos.locked) return 'time';
  k.be = { at: now, px: ttBePx(+pos.entry, rt, +k.tkT || 0), n0: r3(net) };
  return '';
}
// 판 거래 이름 바꾸기 (일지에 쓰기 전) · mk: { i1, tk(시간 익절로 정함), be(본전 지정가 중), bp(본전 값), tg(목표가) } → 새 이유 또는 ''
export function ttRelabel(t, mk) {
  if (!t || !mk) return '';
  if (t.why === 'time' && mk.i1 && +t.pct > 0 && (mk.tk || +t.pct >= TT.take)) return 'tktake';
  if (t.why === 'target' && mk.be && !(+mk.tg > 0 && +t.exit >= +mk.tg * 0.999)) return 'tkbe';
  return '';
}

// ── ⑤ 확인 봉: 신호 뒤 첫 봉(분 j0t)부터 2봉 → { k: ''(아직) | 'buy' | 'red' | 'chase' | 'exp', j }
export function ttCfScan(S, j0t, sig) {
  if (!S || !(S.n > 0) || !(sig > 0)) return { k: 'exp', j: -1 };
  for (let j = 0; j < S.n; j++) {
    if (S.t[j] < j0t) continue;
    if (S.t[j] - j0t >= TT.cfBars) return { k: 'exp', j: j - 1 };
    const o = S.o[j], c = S.c[j];
    if (c > sig * (1 + TT.chase / 100)) return { k: 'chase', j };
    if (c < o) return { k: 'red', j };
    if (c > o && c >= sig * TT.cfMin) return { k: 'buy', j };
  }
  if (S.t[S.n - 1] >= j0t + TT.cfBars - 1) return { k: 'exp', j: S.n - 1 };
  return { k: '' };
}

// ── 그림자 채점 (한 번에 · 지정가 체결 규칙은 tkSim 과 같음) · o: { be(④), cost }
//  돌려줌: null(봉 모자람) | { fill: 0 } | { fill: 1, d(비용 뺀 %), why: stop|target|take|time|be }
export function ttSim(S, j0, e, plan, o = {}) {
  if (!(e > 0) || !(j0 >= 0) || !plan) return { fill: 0 };
  if (j0 >= S.n) return null;
  if (!(S.l[j0] < e)) return { fill: 0 };
  const c0 = o.cost || { fee: 0.04, slip: 0.05 }, fee = c0.fee / 100, slip = c0.slip / 100, rt = rtOfCost(c0);
  const mm = Math.max(1, Math.round(+plan.mm || 30)), end = j0 + mm - 1;
  const tgPx = e * (1 + plan.tg / 100), sl0 = e * (1 - plan.sl / 100);
  const out = (px, mk, why) => ({ fill: 1, d: r3((px * (mk ? 1 : 1 - slip) * (1 - fee) / (e * (1 + fee)) - 1) * 100), why });
  let bePx = 0;
  for (let k = j0; ; k++) {
    if (k >= S.n) return null;
    if (S.l[k] <= sl0) return out(sl0, false, 'stop');
    if (k <= end) {
      if (k > j0 && S.h[k] > tgPx) return out(tgPx, true, 'target');
      if (k === end) {
        const net = (S.c[k] / e - 1) * 100 - rt;
        if (!o.be || net >= TT.take) return out(S.c[k], false, net >= TT.take ? 'take' : 'time');
        bePx = ttBePx(e, rt);
      }
      continue;
    }
    if (S.h[k] > bePx) return out(bePx, true, 'be');
    if (k >= end + TT.beMin) return out(S.c[k], false, 'time');
  }
}

// ── 항목 상태 · 자동 되돌리기 (순수) ───────────────────────────────────────
//  st: { it: { 1: { off(끝 ms · 0 켜짐), offAt, onAt, offN } … }, pr: { 1: [[분, 코인, 새 d, 예전 d]] … }, ev: [[분, 종류]] }
export const ttSt0 = () => ({ it: {}, pr: {}, ev: [], at: 0 });
export const ttItOn = (st, i, now = Date.now()) => !(+st?.it?.[i]?.off > now);
function stat(xs) {
  const n = xs.length; if (!n) return { n: 0, mean: null, t: null };
  const m = xs.reduce((a, x) => a + x, 0) / n; if (n < 2) return { n, mean: r3(m), t: null };
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
  return { n, mean: r3(m), t: sd > 1e-9 ? r2(m / (sd / Math.sqrt(n))) : (m > 0 ? 99 : m < 0 ? -99 : 0) };
}
// 이 항목 짝 (켜진 뒤 · 최근 15번 · 달라진 거래만) → { n, mean(새 − 예전 %p), t }
export function ttPairStat(st, i, since = null) {
  const s = st?.it?.[i] || {}, from = since == null ? +s.onAt || 0 : since;
  return stat((st?.pr?.[i] || []).filter(p => Array.isArray(p) && p[0] * 60e3 >= from && fin(p[2]) && fin(p[3])).slice(-TT.offN).map(p => p[2] - p[3]));
}
// 판단 → [{ i, kind: 'off'|'on', why }] (st 를 바꿈)
export function ttJudge(st, now = Date.now()) {
  const ev = []; st.it ||= {};
  for (const i of TT.items) {
    const s = (st.it[i] ||= { off: 0, offAt: 0, onAt: 0, offN: 0 });
    if (s.off) { if (now >= s.off) { s.off = 0; s.onAt = now; ev.push({ i, kind: 'on', why: '3일 지나 다시 켬' }); } continue; }
    const W = ttPairStat(st, i);
    if (W.n >= TT.offN && W.mean < 0 && W.t < TT.offT) { s.off = now + TT.offMs; s.offAt = now; s.offN = (+s.offN || 0) + 1; s.onAt = now; ev.push({ i, kind: 'off', why: `예전보다 최근 ${W.n}번 평균 ${W.mean}%p · t ${W.t}` }); }
  }
  return ev;
}
// 짝 하나 더하기 (달라진 거래만 · 항목마다 60개)
export function ttPairAdd(st, i, min, m, dNew, dOld) {
  if (!fin(dNew) || !fin(dOld) || Math.abs(dNew - dOld) < 1e-9) return false;
  const a = ((st.pr ||= {})[i] ||= []); a.push([min, m, r3(dNew), r3(dOld)]); if (a.length > TT.keepPr) a.splice(0, a.length - TT.keepPr);
  return true;
}
export function ttEvAdd(st, kind, now = Date.now()) {
  const a = (st.ev ||= []); a.push([Math.round(now / 60e3), kind]);
  const cut = Math.round((now - 7 * 864e5) / 60e3); while (a.length && (a.length > TT.keepEv || a[0][0] < cut)) a.shift();
}

// ── 화면 (서버 → 폰 작게) ─────────────────────────────────────────────
//  v: { it: { 1: [켜짐 1|0, 꺼진 끝 분, n, 평균, t] … }, c: { tk, be, bef, bet, bes, cf, cfr, cfc, cfx } (7일), tg: [최근 목표 평균, 건] }
const EVK = ['tk', 'be', 'bef', 'bet', 'bes', 'cf', 'cfr', 'cfc', 'cfx'];
export function ttView(st, now = Date.now(), tg = null) {
  const it = {}; for (const i of TT.items) { const s = st?.it?.[i] || {}, W = ttPairStat(st, i); it[i] = [ttItOn(st, i, now) ? 1 : 0, +s.off > now ? Math.round(s.off / 60e3) : 0, W.n, W.mean, W.t]; }
  const c = Object.fromEntries(EVK.map(k => [k, 0])), wk = (now - 7 * 864e5) / 60e3;
  for (const e of st?.ev || []) if (Array.isArray(e) && e[0] >= wk && c[e[1]] != null) c[e[1]]++;
  return { it, c, ...(Array.isArray(tg) && tg[1] > 0 ? { tg } : {}) };
}
export function ttIn(x) {
  if (!x || typeof x !== 'object' || !x.it || typeof x.it !== 'object') return null;
  const nn = v => (v == null || v === '' || !fin(+v) ? null : +v), nz = v => Math.max(0, Math.round(nn(v) || 0));
  const it = {}; for (const i of TT.items) { const r = Array.isArray(x.it[i]) ? x.it[i] : []; it[i] = [r[0] === 0 ? 0 : 1, nz(r[1]), nz(r[2]), nn(r[3]), nn(r[4])]; }
  const c = Object.fromEntries(EVK.map(k => [k, nz(x.c?.[k])]));
  const tg = Array.isArray(x.tg) && nn(x.tg[0]) != null && nz(x.tg[1]) > 0 ? [nn(x.tg[0]), nz(x.tg[1])] : null;
  return { it, c, ...(tg ? { tg } : {}) };
}
const sgp = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(r3(v))}`);
const hm = min => { const d = new Date(min * 60e3 + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
export function ttHtml(v, esc = s => String(s)) {
  if (!v) return '';
  const st = i => { const r = v.it[i] || [1, 0, 0, null, null]; return `${r[0] ? '켜짐' : `꺼짐 (~${hm(r[1])})`} · 예전과 비교 ${r[2]}번${r[2] ? ` 평균 ${sgp(r[3])}%p · t ${r[4] ?? '—'}` : ''}`; };
  const c = v.c || {};
  const L = [
    `${TT_KO[1]}: 되돌림·지지·호가 +${TT.cap.dip}% · 추세·돌파 +${TT.cap.trend}% · 다른 시장 +${TT.cap.mkt}% (손절 × 1 · 비용 + ${TT.costAdd}% · 호가 ${TT.ticks}칸↑) · ⏱ 시간 익절 ${c.tk}건 · ${st(1)}`,
    `${TT_KO[2]}: 최근 15분 움직임 × ${TT.mvK} (+${TT.floor}%~상한 · 크면 +${TT.hi}%)${v.tg ? ` · 최근 목표 평균 +${v.tg[0]}% (${v.tg[1]}건)` : ''} · ${st(2)}`,
    `${TT_KO[4]}: 걸음 ${c.be} · 체결 ${c.bef} · 10분 끝 ${c.bet} · 손절 ${c.bes} · ${st(4)}`,
    `${TT_KO[5]}: ✅ 확인 매수: ${c.cf} · 걸러짐 ${c.cfr + c.cfc + c.cfx} (음봉 ${c.cfr} · 추격 ${c.cfc} · 2봉 ${c.cfx}) · ${st(5)}`,
  ];
  return `<p class="note">🎯 시간 손절 줄이기 (7일 · 예전보다 15번 나쁘면 그 항목만 3일 끔)<br>${L.map(esc).join('<br>')}</p>`;
}
