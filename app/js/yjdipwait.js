// ⏳ v228.230 '급락 때 기다렸다 사기' 연습 (기록만 · 진짜 매수는 하나도 안 바꿈 · AI 0원)
//  유진(📐 기술 · 🎯 데스크 · 🗜 히스토그램)이 실제로 산(또는 지정가를 걸었다 못 산) 순간마다:
//   ① 진행 중인 1분봉이 강한 음봉이거나 ② 최근 10초 체결강도(산 양 ÷ 판 양)가 100% 아래면 '나쁜 순간'
//   → 바로 산 것 vs 3분 안에 아래꼬리 봉이 닫히거나 직전 1분봉 고가를 넘을 때만 산 것 (안 나오면 안 산 것 = 0)
//  둘 다 같은 손절·목표·시간으로 1분봉에서 채점 (한 봉에 둘 다 닿으면 손절 · 어림)
import { load, save, roWatch } from './store.js';
import { isTkVia, tkCost } from './techlanes.js';
export const DW = Object.freeze({ key: 'yjDipSt', wait: 3, bodyPct: 0.1, bodyK: 0.5, wickK: 0.5, wickPct: 0.05, secs: 10, minTicks: 3, mm: 45, keep: 400, pend: 40, everyMs: 20e3, dropMs: 4 * 3600e3 });
const fin = Number.isFinite, r3 = x => Math.round(x * 1e3) / 1e3;
export const dwVia = via => via === 'desk' || via === 'sqzh' || isTkVia(via);
export const dwLoad = () => { let v; try { v = load(DW.key, null); } catch { v = null; } return { rows: Array.isArray(v?.rows) ? v.rows : [], pend: Array.isArray(v?.pend) ? v.pend : [] }; };
// 살 때 체결만 (그 뒤 체결은 안 봄) → { st 10초 체결강도 %|null, o·c 진행 중 1분봉 시작·지금 값 }
export function dwTicks(ticks, t0) {
  const X = (Array.isArray(ticks) ? ticks : []).filter(k => +k?.timestamp <= t0 && +k.trade_price > 0 && +k.trade_volume > 0).sort((a, b) => a.timestamp - b.timestamp), m0 = Math.floor(t0 / 60e3) * 60e3;
  const S = X.filter(k => t0 - k.timestamp <= DW.secs * 1e3), q = s => S.filter(k => k.ask_bid === s).reduce((a, k) => a + +k.trade_volume, 0), b = q('BID'), a = q('ASK'), M = X.filter(k => +k.timestamp >= m0);
  return { st: S.length < DW.minTicks ? null : a > 0 ? Math.min(999, Math.round(b / a * 100)) : 999, o: M.length ? +M[0].trade_price : null, c: M.length ? +M.at(-1).trade_price : null };
}
const barMs = b => Date.parse(String(b?.candle_date_time_kst ?? b?.t).slice(0, 19) + '+09:00');
export const dwBars = xs => (xs || []).map(b => ({ at: fin(b.at) ? b.at : barMs(b), o: +(b.opening_price ?? b.open ?? b.o), h: +(b.high_price ?? b.high ?? b.h), l: +(b.low_price ?? b.low ?? b.l), c: +(b.trade_price ?? b.close ?? b.c), v: +(b.candle_acc_trade_volume ?? b.volume ?? b.v ?? 0) })).filter(b => b.at > 0 && b.c > 0).sort((a, b) => a.at - b.at);
// 나쁜 순간? 0 아님 · 1 강한 음봉 · 2 체결강도 · 3 둘 다 (강한 음봉: 몸통이 0.1%↑ 이고 앞 14봉 평균 폭의 절반↑)
export function dwBad(p, B) {
  const i = Math.floor(p.t / 60e3) * 60e3, P = B.filter(b => b.at < i).slice(-14), av = P.length ? P.reduce((s, b) => s + (b.h / b.l - 1) * 100, 0) / P.length : 0, body = p.o > 0 && p.c > 0 ? (1 - p.c / p.o) * 100 : 0;
  return (body >= Math.max(DW.bodyPct, DW.bodyK * av) ? 1 : 0) + (p.st != null && p.st < 100 ? 2 : 0);
}
const wick = b => { const r = b.h - b.l; return r > 0 && (Math.min(b.o, b.c) - b.l) / r >= DW.wickK && r / b.l * 100 >= DW.wickPct; };
// 기다렸다 사는 자리 { j 봉 번호, e 값 } | null (안 삼) · k = 신호가 뜬 봉
export function dwEntry(B, k) {
  for (let j = k + 1; j <= k + DW.wait && j < B.length; j++) {
    if (wick(B[j - 1])) return { j, e: B[j].o, open: 1 };
    if (B[j].h > B[j - 1].h) return { j, e: Math.max(B[j].o, B[j - 1].h) };
  }
  return null;
}
// 1분봉 채점 (비용 뺀 %) · from 봉부터 · 모자라면 null · fee·slip 한쪽 %
export function dwSim(B, from, e, { sl, tg, mm }, { fee, slip }, inSlip = 0) {
  const end = from + mm - 1; if (!(e > 0) || from >= B.length) return null;
  for (let j = from; j <= end && j < B.length; j++) {
    if (B[j].l <= e * (1 - sl / 100)) return r3(-sl - 2 * fee - slip - inSlip);
    if (B[j].h > e * (1 + tg / 100)) return r3(tg - 2 * fee - inSlip);
    if (j === end) return r3((B[j].c / e - 1) * 100 - 2 * fee - slip - inSlip);
  }
  return null;
}
// 하나 채점 → [시각, 코인, 길, 나쁨 0~3, 바로(못 샀으면 null), 기다림(안 샀으면 null)] | null (봉이 아직·빠짐)
export function dwGrade(p, B, cost) {
  const i = Math.floor(p.t / 60e3) * 60e3, k = B.findIndex(b => b.at === i); if (k < 1) return null;
  const pl = { sl: p.sl, tg: p.tg, mm: p.mm }, bad = dwBad(p, B), now = p.f ? dwSim(B, k + 1, p.e, pl, cost) : null; if (p.f && now == null) return null;
  if (!bad) return [p.t, p.m, p.v, 0, now, now];
  const x = dwEntry(B, k); if (!x) return B.length > k + DW.wait ? [p.t, p.m, p.v, bad, now, null] : null;
  // 봉 중간에 샀으면 그 봉은 닫힌 값으로만 손절을 봄 (산 뒤에 닿은 저가인지 모름) · 시장가로 산 미끄러짐을 더 뺌
  const w = !x.open && B[x.j].c <= x.e * (1 - p.sl / 100) ? r3(-p.sl - 2 * (cost.fee + cost.slip)) : dwSim(B, x.open ? x.j : x.j + 1, x.e, pl, cost, cost.slip);
  return w == null ? null : [p.t, p.m, p.v, bad, now, w];
}
// 요약: 나쁜 순간만 · 신호 1번당 1만원 손익 (안 산 것은 0원)
export function dwStat(rows) {
  const X = (rows || []).filter(r => r[3] > 0), per = i => (X.length ? X.reduce((s, r) => s + (r[i] ?? 0), 0) / X.length * 100 : null), got = i => X.filter(r => r[i] != null), win = i => { const g = got(i); return g.length ? g.filter(r => r[i] > 0).length / g.length : null; };
  return { all: (rows || []).length, n: X.length, t0: rows?.[0]?.[0] || 0, now: { per: per(4), n: got(4).length, win: win(4) }, wait: { per: per(5), n: got(5).length, win: win(5) } };
}

const R = { at: 0, busy: false };
export const dwReset = () => { R.at = 0; R.busy = false; };
const off = eng => roWatch() || !!eng?.roOn;
export async function dwTick(eng, now = Date.now()) {
  if (R.busy || now - R.at < DW.everyMs || off(eng)) return; R.at = now;
  const p = dwLoad().pend.find(x => now >= x.t + (x.mm + DW.wait + 2) * 60e3); if (!p) return;
  R.busy = true; let row = null;
  try { row = dwGrade(p, dwBars(await eng.api.candles(`KRW-${p.m}`, 1, 200)), tkCost(eng.cfg)); } catch { row = null; } finally { R.busy = false; }
  if (off(eng) || (!row && now - p.t < DW.dropMs)) { if (!row) R.at = now + 60e3; return; }
  const s = dwLoad(); save(DW.key, { rows: (row ? [...s.rows, row] : s.rows).slice(-DW.keep), pend: s.pend.filter(x => !(x.t === p.t && x.m === p.m)) });
}
export function dwAdd(eng, o, r, x, t0) {
  if (off(eng) || !(r?.pos || r?.miss) || !x) return false;
  const sl = +(o.slAct ?? o.stopPct), tg = +o.targetPct, mm = Math.min(150, Math.round(+r.pos?.tk?.mm || DW.mm)), e = +r.pos?.entry || +o.px; if (!(sl > 0) || !(tg > 0) || !(e > 0)) return false;
  const s = dwLoad(); save(DW.key, { rows: s.rows, pend: [...s.pend, { t: t0, m: String(o.m).replace(/^KRW-/, ''), v: o.via, e, f: r.pos ? 1 : 0, sl, tg, mm, ...x }].slice(-DW.pend) }); return true;
}
// 엔진 옆에 붙임: 매수는 그대로 부르고 그대로 돌려줌 (체결만 따로 물어봄 · 매수가 기다리지 않음 · 실패해도 매매 그대로)
export function dwInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__dw) return; P.__dw = 1;
  const b0 = P.codeBuy, t1 = P.tick;
  if (typeof b0 === 'function') P.codeBuy = function (...a) {
    const o = a[0], t0 = Date.now(), out = b0.apply(this, a);
    try { if (o?.m && !o.add && dwVia(o.via) && !off(this) && this.api?.ticks) { const q = Promise.resolve(this.api.ticks(o.m, 200)).then(t => dwTicks(t, t0)).catch(() => null); Promise.all([out, q]).then(([r, x]) => dwAdd(this, o, r, x, t0)).catch(() => {}); } } catch { /* 기록만 */ }
    return out;
  };
  if (typeof t1 === 'function') P.tick = function (...a) { try { dwTick(this).catch(() => {}); } catch { /* 기록만 */ } return t1.apply(this, a); };
}
