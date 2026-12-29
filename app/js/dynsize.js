// 📉 v228.195 승우 매수 금액 조절 (대표님 승인: 실전) — 줄이기만 함 ×0.25 ~ ×1.0 (키우지 않음)
//  세 가지를 곱함 (자료가 없으면 그 칸은 ×1):
//   ① 최근 성적: 연속 손실 2번 ×0.75 · 3번 ×0.6 · 4번↑ ×0.45 / 최근 20번(10번↑) 승률 40%↓ ×0.85 · 30%↓ ×0.7 → 둘 중 작은 쪽
//   ② 오늘 손익: 하루 손실 한도를 20% 쓴 뒤부터 줄어 80% 쓰면 ×0.4 (수익이면 ×1)
//   ③ 비트코인 흔들림: 최근 1시간 위아래 폭 0.8%↓ ×1 → 2.4%↑ ×0.5
//  바닥 6,000원: 5,000원 근처로 사면 조금만 내려도 빗썸에서 못 팖 → 6,000원 밑으로는 안 줄임 (원래 6,000원 밑이면 그대로)
//  실전 코인 매수에만 · 크기 사다리(sellfix.js) 다음 맨 마지막 · 하루 손실 한도 · 비상 정지 · 잠금은 그대로 (엔진 본문 안 바꿈)
//  ⚙ dynSize 'on'(기본) | 'off' · 저장 'dynSizeSt' (하루 셈 · 줄인 매수의 결과)
import { load, save } from './store.js';
import { lossEvents, protectTrades } from './risk.js';
import { kstDay } from './scorebar.js';
import * as J from './journal.js';

export const DZ = Object.freeze({
  key: 'dynSizeSt', min: 0.25, floor: 6000, winMs: 7 * 864e5, wrN: 20, wrMin: 10,
  streak: Object.freeze([1, 1, 0.75, 0.6, 0.45]), dayA: 0.2, dayB: 0.8, dayLo: 0.4,
  volA: 0.8, volB: 2.4, volLo: 0.5, volMinMs: 30 * 60e3, keep: 60, matchMs: 5 * 60e3, sayMs: 10 * 60e3,
});
const fin = Number.isFinite, f0 = n => Math.round(n).toLocaleString('ko-KR'), r2 = x => Math.round(x * 100) / 100;
export const dzOn = cfg => cfg?.dynSize !== 'off';
const lin = (x, a, b, lo) => (x <= a ? 1 : x >= b ? lo : 1 - (1 - lo) * (x - a) / (b - a));

// ① 최근 성적 (실전 코인 거래 · 7일 안 · 같은 코인 나눠 판 줄은 한 번으로)
export function dzRecent(trades, cfg, now = Date.now()) {
  const T = protectTrades(trades, cfg).filter(t => t && !t.gone && fin(+t.pnl) && now - Date.parse(t.at) <= DZ.winMs && Date.parse(t.at) <= now).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const E = lossEvents(T); let c = 0;
  for (let i = E.length - 1; i >= 0 && E[i].pnl < 0; i--) c++;
  const L = E.slice(-DZ.wrN), wr = L.length >= DZ.wrMin ? L.filter(e => e.pnl > 0).length / L.length * 100 : null;
  const k = DZ.streak[Math.min(c, DZ.streak.length - 1)], w = wr == null ? 1 : wr < 30 ? 0.7 : wr < 40 ? 0.85 : 1;
  return { k: Math.min(k, w), streak: c, wr: wr == null ? null : Math.round(wr), n: L.length };
}
// ② 오늘 손익이 하루 한도를 얼마나 썼나 (0~1)
export function dzDay(pnl, limit) { const u = fin(pnl) && limit > 0 ? Math.max(0, -pnl / limit) : 0; return { k: lin(u, DZ.dayA, DZ.dayB, DZ.dayLo), used: u }; }
// ③ 비트코인 1시간 폭
export function dzVol(hist, now = Date.now()) {
  const h = (hist || []).filter(x => now - x[0] <= 60 * 60e3 && x[1] > 0);
  if (h.length < 2 || now - h[0][0] < DZ.volMinMs) return { k: 1, range: null };
  const p = h.map(x => x[1]), r = (Math.max(...p) / Math.min(...p) - 1) * 100;
  return { k: lin(r, DZ.volA, DZ.volB, DZ.volLo), range: r2(r) };
}
export function dzCalc(o, now = Date.now()) {
  const a = dzRecent(o.trades || [], o.cfg, now), d = dzDay(o.dayPnl, o.dayLimit), v = dzVol(o.btcHist, now);
  const mul = r2(Math.min(1, Math.max(DZ.min, a.k * d.k * v.k))), why = [];
  if (a.k < 1) why.push(a.streak >= 2 ? `${a.streak}번 연속 손실` : `최근 승률 ${a.wr}%`);
  if (d.k < 1) why.push(`오늘 손실 한도 ${Math.round(d.used * 100)}% 씀`);
  if (v.k < 1) why.push(`비트코인 1시간 폭 ${v.range}%`);
  return { mul, why, a, d, v };
}
// 금액: 줄이기만 · 6,000원 바닥
export const dzKrw = (krw, mul) => (!(krw > DZ.floor) || !(mul < 1) ? krw : Math.min(krw, Math.max(DZ.floor, Math.floor(krw * Math.max(DZ.min, mul)))));

export function dzLoad() { const v = load(DZ.key, null); return v && typeof v === 'object' && !Array.isArray(v) ? { ...v, day: v.day && typeof v.day === 'object' ? v.day : {}, rows: Array.isArray(v.rows) ? v.rows : [] } : { day: {}, rows: [] }; }
const put = v => { try { if (v.rows.length > DZ.keep) v.rows.splice(0, v.rows.length - DZ.keep); save(DZ.key, v); } catch { /* 기록만 */ } };
export function dzNow(eng, trades, now = Date.now()) {
  let un = 0; try { un = +eng.dayUnreal?.() || 0; } catch { un = 0; }
  const c = eng.cfg || {}; let base = +eng.st?.day?.startEquity || 0; if (!base) try { base = +eng.equity?.() || 0; } catch { base = 0; } // orderNo 의 하루 손실 한도와 같은 바탕
  return dzCalc({ trades, cfg: c, dayPnl: (+eng.st?.day?.realized || 0) + un, dayLimit: base * (+c.dailyLossPct || 0) / 100, btcHist: eng.btcHist }, now);
}
export function dzInstall(eng, { on = () => true, trades = () => J.trades() } = {}) {
  if (!eng || eng.__dzOn || typeof eng.brdKrw !== 'function') return false;
  eng.__dzOn = true;
  const b0 = eng.brdKrw, last = new Map(), said = new Map();
  eng.brdKrw = function (m, krw, plan = {}) {
    const k = b0.call(this, m, krw, plan); // 사다리 · 쉼 · 30분 금지(던짐)는 그대로
    try {
      if (this.cfg?.mode !== 'live' || !dzOn(this.cfg) || !on() || !(k > 0)) return k;
      const now = Date.now(), z = dzNow(this, trades() || [], now), to = dzKrw(k, z.mul), v = dzLoad(), d = kstDay(now);
      if (v.day.d !== d) v.day = { d, n: 0, cut: 0 };
      v.day.n++; v.now = { at: now, mul: z.mul, why: z.why };
      if (to < k) {
        v.day.cut++; last.set(m, { at: now, from: k, to });
        if (plan && typeof plan === 'object') plan.ldCap = Math.min(+plan.ldCap > 0 ? +plan.ldCap : to, to); // 주문 직전 관문이 다시 키우지 못하게
        if (now - (said.get(m) || 0) > DZ.sayMs) { said.set(m, now); this.ui?.say?.('ACE', `📉 ${plan?.name || String(m).replace(/^KRW-/, '')}: ${f0(k)}원 → ${f0(to)}원으로 줄여 삽니다 (${z.why.join(' · ')})`); }
      }
      put(v);
      return to;
    } catch { return k; }
  };
  const w0 = eng.wallClose;
  eng.wallClose = function (pos, trade, ...a) {
    try {
      const L = last.get(pos?.market);
      if (L && Math.abs((+pos.openedAt || 0) - L.at) <= DZ.matchMs && fin(+trade?.pct)) { last.delete(pos.market); trade.dz = r2(L.to / L.from); const v = dzLoad(); v.rows.push({ at: Date.now(), f: L.from, t: L.to, p: +trade.pct }); put(v); }
    } catch { /* 기록만 */ }
    return typeof w0 === 'function' ? w0.call(this, pos, trade, ...a) : undefined;
  };
  return true;
}
// 줄인 덕 (원): 안 줄였다면 더 잃었을(+) / 더 벌었을(−) 돈
export const dzSaved = (rows = dzLoad().rows) => Math.round(rows.reduce((s, r) => s - (r.f - r.t) * r.p / 100, 0));
