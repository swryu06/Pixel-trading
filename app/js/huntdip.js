// 🔥↘ v228.125 급등 사냥 → 첫 눌림 반등 (하준 TAPE · 코드 · AI 0원 · 새 주소 0 · 이미 받는 1분봉·호가·체결만)
//  왜: 급등 순간에 사는 길은 확인 0 · '안 삼' 200 · 급등 전 기준 그림자 평균 −0.656% · 연구 '거래대금 몰린 오름' t −4.32 → 빗썸에서 급등 추격은 짐
//  대표님 결정: 찾기(hunt.js ①)는 그대로 · 사는 '때'만 바꿈 → 급등 뒤 첫 눌림에서 반등이 확인될 때
//  ① 지켜보기: 찾은 급등 코인(h.at)을 최대 45분 · 급등 바닥 L0 = 찾기 전 10분 1분봉 저가 (없으면 찾을 때 값 ÷ (1 + 10분 %)) · 고점 H = 찾은 뒤 최고가
//  ② 눌림 자리: (H − L0)의 30~60% 되돌림 또는 급등 VWAP(찾은 뒤 1분봉) 닿음 (먼저 오는 것) · 70% 넘게 되돌림(실패한 급등) · L0 아래 → 지켜보기 끝
//  ③ 반등 확인 (닫힌 1분봉): 양봉 마감이 앞 봉 고가 위 (또는 저점 2번 연속 높아짐 + 60초 매수 체결 ≥ 55%) · 반등 봉 거래량 ≥ 눌림 평균 × 0.8
//     · 호가 차이 ≤ 0.15% · 매도호가 3칸 안 큰 매도벽 없음 (호가 5칸 · 버티는 벽 wallsNow) · 사는 값 ≤ H × 0.995
//  ④ 계획: 손절 = 눌림 저가 − 1호가 (1분 ATR × 2 보다 좁으면 ATR × 2 로 넓힘 · 1.2% 넘으면 안 삼) · 목표 = min(H − 1호가, 사는 값 + 손절 × 2)
//     · 목표 ≥ 왕복 비용(최소 0.18%) + 0.25% · 호가 3칸↑ · 시간 30분
//  ⑤ 그림자 먼저: 자리마다 '샀다면' 줄 (닫힌 다음 1분봉만 씀 · 미래 안 봄 · 같은 봉에서 손절·목표 둘 다 닿으면 손절 · 비용 뺌)
//  ⑥ 증명 → 실전: 20줄↑ · 3일↑ · 코인 8개↑ · 평균 > 0 · t > 1.5 · 앞·뒤 절반 + · 🧪 앞학습·뒤시험 → 🧮 심판 refOk('hu:dip') → 실전
//     실전 = 하준 공통 매수 길 (codeBuy via 'hunt' · 늘 ×0.5 · pos.hu.dip = 1) · 한도는 급등 사냥과 같이 씀 (보유 2 · 하루 20 · 코인 15분 쉼·오늘 연속 2번 쉼)
//     · 급등 성적 관문은 따로: 첫 눌림 실전 최근 15번(5번↑) 합계 < 0 → 3일 쉼 (그림자는 계속 · 쉼 뒤 다시 증명)
//  ⚙ huntDip 'auto'(기본: 그림자 → 증명되면 실전) | 'shadow'(그림자만) | 'off'
//  예전 급등 순간 매수 길(hunt.js huntEval)은 관문 그대로 둠 · 손절·하루 손실·브레이커·codeNo·전체 보유 수는 하나도 안 풂
import { load } from './store.js';
import { tickOf } from './tickfix.js';
import { tkAtrPct } from './tkbrk.js';
import { verdict as rbVerdict } from './robust.js';
import { refOk } from './labrf.js';
import { wallsNow } from './wall.js';
import { costOf } from './slippage.js';
import * as J from './journal.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const nm = m => String(m || '').replace(/^KRW-/, '');
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');

export const HD = Object.freeze({
  watchMs: 45 * 60e3, preMs: 10 * 60e3, rngMin: 0.5, zLo: 0.3, zHi: 0.6, deep: 0.7, brMin: 0.55, volK: 0.8, flMs: 60e3,
  spMax: 0.15, wallTk: 3, wallK: 3, hiK: 0.995, cap: 1.2, atrN: 14, atrK: 2, rr: 2, cost0: 0.18, costAdd: 0.25, minTk: 3, maxMin: 30,
  staleMs: 120e3, baseMs: 3 * 60e3,
  minN: 20, minDays: 3, minCoins: 8, tMin: 1.5, minIs: 10, minOos: 6, liveN: 15, liveMin: 5, restMs: 3 * 86400e3,
  watchMax: 6, openMax: 12, keep: 300, seenKeep: 60, pidKeep: 100, sayMs: 60e3, tryMs: 15e3,
});
export const HUNT_DIP_MODES = ['auto', 'shadow', 'off'];
export const huntDipModeOf = cfg => (HUNT_DIP_MODES.includes(cfg?.huntDip) ? cfg.huntDip : 'auto');
export const DIP_TAG = '🔥↘';
export const isDipTr = (t, pids = null) => t?.via === 'hunt' && (String(t.thesis || '').startsWith(DIP_TAG) || !!t.hu?.dip || (Array.isArray(pids) && t.pid != null && pids.includes(t.pid)));

// ── ① 급등 바닥 L0 (찾기 전 10분 1분봉 저가) ───────────────────────────────
export function dipBase(bars = [], at = 0, o = {}, P = HD) {
  const s = Math.floor(at / 60e3) * 60e3, xs = (bars || []).filter(b => fin(b?.at) && b.at >= s - P.preMs && b.at < s && b.l > 0).map(b => +b.l);
  if (xs.length) return Math.min(...xs);
  return +o.px0 > 0 && fin(+o.r10) && +o.r10 > -99 ? +o.px0 / (1 + +o.r10 / 100) : null;
}

// ── ②③ 눌림 자리 · 반등 확인 (순수 · 닫힌 1분봉만) ─────────────────────────
//  bars [{at(시작), o, h, l, c, v}] · at 찾은 때 · L0 바닥 · br 지금 60초 매수 체결 비율 (마지막 닫힌 봉에만 씀)
//  → { st: 'wait'|'zone'|'cancel'|'trig', H, L0, vwap, rr(되돌림 0~1), pbLo, zAt, tAt(반등 봉 마감 시각), how, why }
export function dipScan({ bars = [], at = 0, L0 = 0, now = Date.now(), br = null } = {}, P = HD) {
  const s = Math.floor(at / 60e3) * 60e3, B = (bars || []).filter(b => fin(b?.at) && b.at >= s && b.at + 60e3 <= now && b.h > 0 && b.l > 0 && b.c > 0).sort((a, b) => a.at - b.at);
  const out = { st: 'wait', H: null, L0, vwap: null, rr: null, pbLo: null, zAt: null };
  if (!(L0 > 0)) return { ...out, why: '급등 바닥 모름' };
  if (!B.length) return { ...out, why: '닫힌 1분봉 없음' };
  let H = -Infinity, hi = -1, zone = -1, vN = 0, vD = 0, pbLo = Infinity;
  for (let i = 0; i < B.length; i++) {
    const b = B[i], v = +b.v > 0 ? +b.v : 0;
    if (v > 0) { vN += (b.h + b.l + b.c) / 3 * v; vD += v; }
    const vwap = vD > 0 ? vN / vD : null; out.vwap = vwap;
    if (b.h > H) { H = b.h; hi = i; zone = -1; pbLo = Infinity; out.H = H; out.rr = 0; out.zAt = null; continue; } // 새 고점 = 오름 다리 (눌림 다시 셈)
    pbLo = Math.min(pbLo, b.l); out.pbLo = pbLo;
    const rng = H - L0; if (!(rng > 0) || rng / L0 * 100 < P.rngMin) continue; // 급등 폭이 너무 작음 → 눌림 안 셈
    if (b.l < L0) return { ...out, st: 'cancel', why: '급등 바닥 아래로 내려감' };
    const rr = (H - b.l) / rng; out.rr = r3(Math.max(out.rr || 0, rr));
    if (rr > P.deep) return { ...out, st: 'cancel', why: `${Math.round(rr * 100)}% 되돌림 (실패한 급등)` };
    if (zone < 0 && (rr >= P.zLo || (vwap > 0 && b.l <= vwap))) { zone = i; out.zAt = b.at; }
    if (zone < 0 || i < hi + 2) continue;
    const pv = B.slice(hi + 1, i).map(x => +x.v || 0), avgV = pv.length ? pv.reduce((a, x) => a + x, 0) / pv.length : 0;
    const prev = B[i - 1], green = b.c > b.o && b.c > prev.h;
    const hl = i >= hi + 3 && B[i - 2].l < prev.l && prev.l < b.l && i === B.length - 1 && fin(br) && br >= P.brMin;
    if ((green || hl) && v >= P.volK * avgV) return { ...out, st: 'trig', H, pbLo: Math.min(pbLo, b.l), tAt: b.at + 60e3, bar: b, how: green ? '양봉이 앞 봉 고가 위 마감' : `저점 2번 높아짐 · 매수 체결 ${Math.round(br * 100)}%`, i };
  }
  return { ...out, st: zone >= 0 ? 'zone' : 'wait', H: fin(H) ? H : null };
}

// 매도호가 3칸 안 큰 매도벽 → '' | 이유 (호가 5칸: 매수 평균 금액 × 3↑ · 버티는 벽)
export function dipWallNo(units = [], W = null, ask = 0, P = HD) {
  if (!(ask > 0)) return '값 모름';
  const tk = tickOf(ask), lim = ask + P.wallTk * tk + 1e-9, U = (units || []).slice(0, 5), bidV = [];
  for (const u of U) { const bp = +(u?.bid_price ?? u?.bp), bs = +(u?.bid_size ?? u?.bs); if (bp > 0 && bs > 0) bidV.push(bp * bs); }
  const bAvg = bidV.length ? bidV.reduce((a, b) => a + b, 0) / bidV.length : 0;
  for (const u of U) { const ap = +(u?.ask_price ?? u?.ap), as = +(u?.ask_size ?? u?.as); if (ap > 0 && as > 0 && ap <= lim && bAvg > 0 && ap * as >= P.wallK * bAvg) return `매도호가 ${P.wallTk}칸 안 매도벽 (${Math.round(ap * as / 1e4).toLocaleString()}만 원)`; }
  for (const a of W?.fresh ? W.ask || [] : []) if (a.p >= ask * (1 - 1e-3) && a.p <= lim) return `버티는 매도벽 ${P.wallTk}칸 안`;
  return '';
}

// 1분 ATR % (tkbrk 와 같은 셈 · 봉이 모자라면 봉 범위 평균)
export function dipAtr(bars = [], P = HD) {
  const B = (bars || []).filter(b => b?.c > 0), S = { n: B.length, h: B.map(b => +b.h), l: B.map(b => +b.l), c: B.map(b => +b.c) };
  const a = tkAtrPct(S, P.atrN); if (fin(a)) return a;
  if (B.length < 5) return null;
  return r3(B.reduce((s, b) => s + (b.h - b.l) / b.c * 100, 0) / B.length);
}

// ── ④ 계획 (순수) ──────────────────────────────────────────────────────────
export function dipPlan({ entry = 0, pbLo = 0, H = 0, atr = null, rt = 0, cap = HD.cap } = {}, P = HD) {
  if (!(entry > 0) || !(pbLo > 0) || !(H > 0)) return { no: '값 모름' };
  const tk = tickOf(entry);
  let sPx = pbLo - tickOf(pbLo), stopPct = (entry - sPx) / entry * 100, wid = 0;
  if (!(stopPct > 0)) return { no: '사는 값이 눌림 저가 아래' };
  const need = fin(atr) && atr > 0 ? P.atrK * atr : 0;
  if (stopPct < need) { stopPct = need; sPx = entry * (1 - need / 100); wid = 1; }
  const c = Math.min(P.cap, +cap > 0 ? +cap : P.cap);
  if (stopPct > c + 1e-9) return { no: `손절 ${r3(stopPct)}% > ${c}%${wid ? ' (1분 흔들림 × 2)' : ''}`, stopPct: r3(stopPct) };
  const tPx = Math.min(H - tk, entry + P.rr * (entry - sPx)), tg = (tPx - entry) / entry * 100, floor = r3(Math.max(+rt || 0, P.cost0) + P.costAdd), ticks = (tPx - entry) / tk;
  if (!(tg >= floor - 1e-9)) return { no: `목표 +${r3(tg)}% < 비용 바닥 ${floor}%`, stopPct: r3(stopPct), tg: r3(tg) };
  if (!(ticks >= P.minTk - 1e-9)) return { no: `목표가 ${Math.floor(ticks)}호가뿐 (${P.minTk}칸↑)`, stopPct: r3(stopPct), tg: r3(tg) };
  return { stopPct: r3(stopPct), tg: r3(tg), sPx, tPx, tk, wid, floor, rr: r3(tg / stopPct) };
}

// ── ⑤ 그림자 채점 (순수 · 미래 안 봄) ──────────────────────────────────────
//  row { at, e(산 값), sPx, tPx, rt } · 산 때가 든 봉은 안 씀 (그 봉의 앞부분은 사기 전) · 닫힌 봉만 · 같은 봉 둘 다 닿으면 손절
export function dipSim(row, bars = [], now = Date.now(), P = HD) {
  if (!row || !(row.e > 0)) return { st: 'done', net: null, how: 'bad' };
  const s0 = Math.floor(row.at / 60e3) * 60e3 + 60e3, end = row.at + P.maxMin * 60e3;
  const B = (bars || []).filter(b => fin(b?.at) && b.at >= s0 && b.at + 60e3 <= now && b.c > 0).sort((a, b) => a.at - b.at);
  let ex = null, how = '', last = null;
  for (const b of B) {
    if (b.at >= end) break;
    last = b;
    if (b.l <= row.sPx) { ex = row.sPx; how = 'stop'; break; }
    if (b.h >= row.tPx) { ex = row.tPx; how = 'target'; break; }
    if (b.at + 60e3 >= end) { ex = b.c; how = 'time'; break; }
  }
  if (ex == null) {
    if (now < end + 15 * 60e3) return null; // 아직 열림
    if (!last) return { st: 'done', net: null, how: 'nodata' };
    ex = last.c; how = 'time';
  }
  const net = r3((ex / row.e - 1) * 100 - (+row.rt || 0));
  return { st: 'done', net, win: net > 0 ? 1 : 0, how };
}

// ── ⑥ 증명 (순수) ──────────────────────────────────────────────────────────
export function dipProof(hs = {}, P = HD) {
  const R = (hs?.drows || []).filter(r => fin(r?.net) && fin(r?.t)).sort((a, b) => a.t - b.t), n = R.length;
  const days = new Set(R.map(r => kstDay(r.t))).size, coins = new Set(R.map(r => r.m)).size;
  const mean = n ? R.reduce((a, r) => a + r.net, 0) / n : null, sd = n > 1 ? Math.sqrt(R.reduce((a, r) => a + (r.net - mean) ** 2, 0) / (n - 1)) : null;
  const t = n > 1 ? (sd > 0 ? r2(mean / (sd / Math.sqrt(n))) : mean > 0 ? 99 : 0) : null, k = Math.floor(n / 2);
  const avg = a => (a.length ? r3(a.reduce((x, r) => x + r.net, 0) / a.length) : null), h = [avg(R.slice(0, k)), avg(R.slice(k))];
  const base = { n, days, coins, mean: mean == null ? null : r3(mean), t, h };
  if (n < P.minN || days < P.minDays || coins < P.minCoins) return { ...base, st: 'few', ok: false, why: `표본 ${n}/${P.minN}줄 · ${days}/${P.minDays}일 · 코인 ${coins}/${P.minCoins}` };
  if (!(mean > 0)) return { ...base, st: 'fail', ok: false, why: `평균 ${pc(mean)} ≤ 0` };
  if (!(t > P.tMin)) return { ...base, st: 'fail', ok: false, why: `t ${t} ≤ ${P.tMin}` };
  if (!(h[0] > 0 && h[1] > 0)) return { ...base, st: 'fail', ok: false, why: `앞 ${pc(h[0])} · 뒤 ${pc(h[1])} (둘 다 + 아님)` };
  const v = rbVerdict(R.map(r => ({ t: r.t, net: r.net })), { minN: P.minN, minIs: P.minIs, minOos: P.minOos });
  if (!v.ok) return { ...base, st: v.st === 'few' ? 'few' : 'fail', ok: false, why: v.why };
  return { ...base, st: 'ok', ok: true, why: `평균 ${pc(mean)} · t ${t} · ${v.why}` };
}
// 첫 눌림 실전 성적 관문 (따로): 최근 15번(5번↑) 합계 < 0 → 마지막 거래부터 3일 쉼 · 없으면 null
export function dipRest(trades = [], now = Date.now(), mode = null, pids = null, P = HD) {
  const T = (trades || []).filter(t => isDipTr(t, pids) && !t.gone && fin(t.pct) && (!mode || t.mode === mode)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const L = T.slice(-P.liveN), sum = L.reduce((a, t) => a + t.pct, 0); if (L.length < P.liveMin || !(sum < 0)) return null;
  const until = Date.parse(L.at(-1).at) + P.restMs;
  return now < until ? { until, why: `🔥↘ 첫 눌림 실전 최근 ${L.length}번 합계 ${r2(sum)}% → 3일 쉼` } : null;
}
// 실전으로 갈지 (증명 + 🧮 심판 · 통과하면 쉼 전까지 기억 · 순수 아님: refOk 저장)
export function dipLiveGo(hs, cfg = {}, trades = [], now = Date.now()) {
  const L = (hs.dlv ||= {}), md = huntDipModeOf(cfg);
  if (md !== 'auto') return { on: false, ch: false };
  const rest = dipRest(trades, now, cfg.mode, hs.dpids);
  if (rest) { const ch = !!L.on || L.rest !== rest.until; if (ch) { L.on = 0; L.rest = rest.until; L.why = rest.why.slice(0, 60); } return { on: false, ch, rest, off: ch }; }
  if (L.rest && now >= L.rest) { delete L.rest; delete L.why; }
  if (L.on) return { on: true, ch: false };
  const p = dipProof(hs); if (!p.ok) return { on: false, ch: false, p };
  const R = (hs.drows || []).filter(r => fin(r?.net) && fin(r?.t));
  if (!refOk('hu:dip', { t: p.t, df: p.n - 1, n: p.n, rows: R.map(r => ({ m: r.m, at: r.t, v: r.net })) }, { ko: '🔥↘ 급등 첫 눌림', now })) return { on: false, ch: false, p, ref: 1 };
  L.on = 1; L.at = now; delete L.rest; delete L.why;
  return { on: true, ch: true, p, go: 1 };
}

// ── 저장 (hs = 'huntSt' 안 · 폰은 같은 기록을 받아 보여 주기만) ─────────────
export function dipTrim(v) {
  if (!v || typeof v !== 'object') return v;
  if (v.dw) v.dw = v.dw.slice(-HD.watchMax * 2); if (v.dopen) v.dopen = v.dopen.slice(-HD.openMax);
  if (v.drows) v.drows = v.drows.slice(-HD.keep); if (v.dseen) v.dseen = v.dseen.slice(-HD.seenKeep); if (v.dpids) v.dpids = v.dpids.slice(-HD.pidKeep);
  return v;
}
// 지켜보거나 그림자가 열린 코인 (체결·호가·저가·고가 메모 유지)
export const dipCoins = hs => [...(hs?.dw || []).filter(w => w && w.st !== 'done').map(w => w.m), ...(hs?.dopen || []).map(r => r.m)].filter(Boolean);
export function dipState(cfg = {}, hs = {}, now = Date.now()) {
  const md = huntDipModeOf(cfg); if (md === 'off') return 'off'; if (md === 'shadow') return 'shadow';
  const L = hs?.dlv || {}; if (L.rest > now) return 'rest'; return L.on ? 'live' : 'shadow';
}
export function dipProgress(hs = {}) { const p = dipProof(hs); return { n: Math.min(p.n, HD.minN), need: HD.minN, t: p.t, tNeed: HD.tMin }; }
// 하준 카드·직원 줄: '🔥↘ 첫 눌림: 지켜봄 n · 그림자 n줄 평균 x% · 상태'
export function huntDipText(cfg = {}, hs = {}, now = Date.now()) {
  const md = huntDipModeOf(cfg); if (md === 'off') return '🔥↘ 첫 눌림: ⚙ 끔';
  const w = (hs?.dw || []).filter(x => x && x.st !== 'done' && now - (x.at || 0) < HD.watchMs).length, R = (hs?.drows || []).filter(r => fin(r?.net));
  const mean = R.length ? R.reduce((a, r) => a + r.net, 0) / R.length : null, st = dipState(cfg, hs, now), p = dipProof(hs);
  const s = md === 'shadow' ? `⚙ 그림자만${p.ok ? ' (✓ 증명)' : ''}` : st === 'live' ? `✓ 실전 ×0.5` : st === 'rest' ? `😴 3일 쉼${hs.dlv?.why ? ` (${hs.dlv.why})` : ''}` : p.ok ? '✓ 증명 · 🧮 심판 대기' : `${p.st === 'few' ? '🧪 ' : '✗ '}${p.why}`;
  return `🔥↘ 첫 눌림: 지켜봄 ${w} · 그림자 ${R.length}줄 평균 ${pc(mean)} · ${s}${(hs?.dopen || []).length ? ` · 채점 중 ${(hs.dopen || []).length}` : ''}`;
}

// ── 엔진 메서드 (hunt.js methods 에 섞음 · 서버 엔진에서만 돎 · 폰은 보기만) ─────────
// ⚙ huntMode (hunt.js HUNT_MODES 와 같은 값 · 모르는 값은 'auto' 로 봄 · 서로 import 안 함)
const HUNT_LIVE = cfg => (['auto', 'shadow', 'off'].includes(cfg?.huntMode) ? cfg.huntMode : 'auto');
const brOf = (f = [], now = Date.now(), ms = HD.flMs) => { let b = 0, s = 0; for (const x of f || []) if (x.t > now - ms && x.t <= now && x.v > 0) { if (x.b === 1) b += x.v; else if (x.b === 0) s += x.v; } return b + s > 0 ? b / (b + s) : null; };
const topU = units => { const u = units?.[0], a = +u?.ask_price, b = +u?.bid_price; return a > 0 && b > 0 && a >= b ? { ask: a, bid: b, sp: (a - b) / ((a + b) / 2) * 100 } : null; };
export const dipMethods = {
  huntDipCodes(now = Date.now()) { try { return huntDipModeOf(this.cfg) === 'off' ? [] : dipCoins(this.huntS()); } catch { return []; } },
  // 5초마다 (huntTick 끝): 새 급등 → 지켜보기 · 지켜보기 판단 · 그림자 채점
  async huntDipTick(now = Date.now()) {
    const md = huntDipModeOf(this.cfg); if (md === 'off') return null;
    const hs = this.huntS(), dw = (hs.dw ||= []), seen = (hs.dseen ||= []);
    for (const h of this.huntHot?.(now) || []) {
      const k = `${h.m}|${h.at}`; if (!h?.m || !(now - (h.at || 0) < HD.watchMs) || seen.includes(k) || dw.some(w => w.m === h.m && w.st !== 'done')) continue;
      if (dw.filter(w => w.st !== 'done').length >= HD.watchMax) break;
      dw.push({ m: h.m, at: h.at, k, st: 'watch', ...(+h.px0 > 0 ? { px0: h.px0 } : {}), ...(fin(h.r10) ? { r10: h.r10 } : {}), x: h.x ?? null }); seen.push(k); this.huntDay?.('dw', now); this.huDirty = true;
      this.huSet?.add?.(h.m);
      this.ui?.say?.('TAPE', `🔥↘ ${this.names?.[h.m] || nm(h.m)}: 급등 뒤 첫 눌림 기다림 (최대 ${HD.watchMs / 60e3}분 · 추격 안 함)`);
    }
    for (const w of dw) { if (w.st === 'done') continue; try { await this.huntDipEval(w, now); } catch { /* 그 코인만 */ } }
    const gone = [...new Set(dw.filter(w => w.st === 'done').map(w => w.m))];
    if (gone.length) { hs.dw = dw.filter(w => w.st !== 'done'); this.huDirty = true; }
    const n0 = (hs.dopen || []).map(r => r.m);
    await this.huntDipStep(now).catch(() => 0);
    this.huntDipFree([...gone, ...n0.filter(m => !(hs.dopen || []).some(r => r.m === m))], now);
    dipTrim(hs);
    return hs.dw.length;
  },
  // 🔧 검사: 지켜보기·채점이 끝난 코인이 급등 목록·그림자에도 없으면 체결·호가·1분봉·저가고가 메모를 지움 (급등 목록에서 먼저 빠진 코인은 안 지우면 쌓임)
  huntDipFree(ms = [], now = Date.now()) {
    if (!ms.length) return 0;
    const hs = this.huntS(), keep = new Set([...(this.huntHot?.(now) || []).map(h => h.m), ...[...(hs.open || []), ...(hs.nopen || [])].map(s => s.m), ...dipCoins(hs)]);
    let n = 0;
    for (const m of new Set(ms)) {
      if (!m || keep.has(m)) continue;
      for (const k of ['huFl', 'huBk', 'huC', 'huBars', 'huTc', 'huPx']) if (this[k]) delete this[k][m];
      this.huSet?.delete?.(m); n++;
    }
    return n;
  },
  huntDipEnd(w, why, now = Date.now(), say = true) {
    w.st = 'done'; w.why = String(why || '').slice(0, 40); w.endAt = now; this.huDirty = true;
    if (say) this.ui?.say?.('TAPE', `🔥↘ ${this.names?.[w.m] || nm(w.m)}: 눌림 지켜보기 끝 (${w.why})`);
  },
  async huntDipEval(w, now = Date.now()) {
    if (now - w.at >= HD.watchMs) return this.huntDipEnd(w, `${HD.watchMs / 60e3}분 지남`, now, false);
    const all = await this.huntBars(w.m, now), bars = (all || []).slice(-120);
    if (!(w.L0 > 0)) { const L0 = dipBase(bars, w.at, w); if (L0 > 0) { w.L0 = L0; this.huDirty = true; } else { if (now - w.at > HD.baseMs) this.huntDipEnd(w, '급등 바닥 모름', now, false); return null; } }
    const px = this.huntPx?.(w.m, now) || 0;
    if (px > 0 && px < w.L0) return this.huntDipEnd(w, '값이 급등 바닥 아래', now);
    const sc = dipScan({ bars, at: w.at, L0: w.L0, now, br: brOf(this.huFl?.[w.m], now) });
    if (fin(sc.H)) w.H = sc.H; if (fin(sc.rr)) w.rr = sc.rr;
    if (sc.st === 'cancel') return this.huntDipEnd(w, sc.why, now);
    if (sc.st === 'zone' && w.st === 'watch') { w.st = 'zone'; w.zAt = sc.zAt; this.huDirty = true; this.ui?.say?.('TAPE', `🔥↘ ${this.names?.[w.m] || nm(w.m)}: 눌림 자리 (되돌림 ${Math.round((sc.rr || 0) * 100)}%) → 반등 봉 기다림`); }
    if (sc.st !== 'trig') return sc;
    if (now - sc.tAt > HD.staleMs) return this.huntDipEnd(w, '반등 봉 지나감 (놓침)', now, false);
    // 반등 확인 → 지금 호가로 마지막 확인 (안 맞으면 반등 봉 2분 안 다시)
    const units = await this.huntUnits(w.m, now), top = topU(units), no = why => { if (w.no !== why) { w.no = why; this.huDirty = true; } return { ...sc, no: why }; };
    if (!top) return no('호가 모름');
    if (top.sp > HD.spMax + 1e-9) return no(`호가 차이 ${r3(top.sp)}% > ${HD.spMax}%`);
    if (top.ask > sc.H * HD.hiK) return no(`사는 값이 고점 ${Math.round((1 - HD.hiK) * 1000) / 10}% 안 (추격)`);
    const wn = dipWallNo(units, wallsNow(w.m, now), top.ask); if (wn) return no(wn);
    const rt = costOf(w.m, this.cfg, { spreadPct: top.sp }), atr = dipAtr(bars.filter(b => b.at + 60e3 <= now).slice(-(HD.atrN + 1)));
    const plan = dipPlan({ entry: top.ask, pbLo: sc.pbLo, H: sc.H, atr, rt });
    if (plan.no) return no(plan.no);
    // 자리 ✓ → 그림자 줄 (늘) · 실전은 증명 뒤
    const row = { at: now, m: w.m, e: top.ask, sPx: plan.sPx, tPx: plan.tPx, s: plan.stopPct, tg: plan.tg, rt: r3(rt), L0: w.L0, H: sc.H, pb: sc.pbLo, how: sc.how === '양봉이 앞 봉 고가 위 마감' ? 'g' : 'hl', ...(plan.wid ? { wid: 1 } : {}) };
    const hs = this.huntS(); (hs.dopen ||= []).push(row); if (hs.dopen.length > HD.openMax) hs.dopen.splice(0, hs.dopen.length - HD.openMax);
    this.huntDay?.('dset', now); this.huntDipEnd(w, '반등 ✓', now, false);
    const name = this.names?.[w.m] || nm(w.m);
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const lv = dipLiveGo(hs, this.cfg, tr, now);
    if (lv.ch) { this.huDirty = true; if (lv.go) this.ui?.say?.('TAPE', `🔥↘ 첫 눌림 반등 증명 ✓ (${lv.p?.why || ''}) → 이제 하준이 ×0.5 로 삼`); else if (lv.off) this.ui?.say?.('TAPE', `${lv.rest?.why || '🔥↘ 첫 눌림 쉼'} (그림자는 계속)`); }
    const live = lv.on && huntDipModeOf(this.cfg) === 'auto' && ['auto', undefined, null].includes(HUNT_LIVE(this.cfg)); // 🔧 검사: ⚙ huntMode 가 그림자·끔이면 실전 시도 안 함 (안 삼 줄·길 기록만 쌓이던 것)
    this.ui?.say?.('TAPE', `🔥↘ ${name}: 첫 눌림 반등 ✓ (${sc.how}) · 손절 −${plan.stopPct}% · 목표 +${plan.tg}% → ${live ? '실전 시도' : '그림자 기록'}`);
    if (!live) return { ...sc, plan, row };
    row.try = 1;
    const r = await this.huntDipTry(w, { name, top, plan, sc, units }, now);
    if (r?.pos) row.buy = 1; else if (r?.no) row.no = String(r.no).slice(0, 40);
    return { ...sc, plan, row, r };
  },
  // 성안이 삼 (하준 공통 매수 길 · 늘 ×0.5 · 한도 같이)
  async huntDipTry(w, x, now = Date.now()) {
    if (this.huBuying) return { no: '다른 급등 매수 중' };
    this.huBuying = true; this.huDipM = w.m;
    try {
      const depth = (() => { try { return (x.units || []).slice(0, 3).reduce((a, q) => a + (+q.ask_price || 0) * (+q.ask_size || 0), 0) || undefined; } catch { return undefined; } })();
      const why = `급등 뒤 ${Math.round((w.rr || 0) * 100)}% 눌림 → ${x.sc.how}`;
      const r = await this.codeBuy({ noUp: 1, m: w.m, name: x.name, px: x.top.ask, last: x.top.ask, stopPct: x.plan.stopPct, targetPct: x.plan.tg, via: 'hunt', tag: '🔥', who: 'TAPE', sizeK: 0.5, spread: x.top.sp, depth,
        text: `${DIP_TAG} ${x.name}: ${why} → 하준이 삽니다 (첫 눌림 반등 · 늘 ×0.5)`, thesis: `${DIP_TAG} 첫 눌림 반등 (하준): ${why} · 손절 −${x.plan.stopPct}% · 목표 +${x.plan.tg}%`,
        extra: { maxMin: HD.maxMin, hu: { x: w.x ?? null, at: w.at, dip: 1 } } }, now);
      if (r?.pos) { const hs = this.huntS(); (hs.dpids ||= []).push(r.pos.id); this.huntDay?.('dbuy', now); this.huntDay?.('buy', now); this.huntSave?.(true, now); try { this.fnLaneHit?.('hunt', 'buy'); } catch { /* 기록만 */ } }
      else if (r?.no) { try { this.fnLaneHit?.('hunt', null, r.no); } catch { /* 기록만 */ } this.ui?.say?.('TAPE', `🔥↘ ${x.name}: 안 삼 (${r.no})`); }
      return r;
    } finally { this.huBuying = false; this.huDipM = null; }
  },
  // 그림자 채점 (1분봉 · 코인마다 1분에 한 번 받음)
  async huntDipStep(now = Date.now()) {
    const hs = this.huntS(), O = hs.dopen || []; if (!O.length) return 0;
    let n = 0;
    for (const r of [...O]) {
      let bars = []; try { bars = await this.huntBars(r.m, now); } catch { bars = []; }
      const v = dipSim(r, bars, now); if (!v) continue;
      hs.dopen = (hs.dopen || []).filter(x => x !== r); n++;
      if (fin(v.net)) (hs.drows ||= []).push({ t: r.at, m: r.m, net: v.net, win: v.win, how: v.how, s: r.s, tg: r.tg, ...(r.buy ? { buy: 1 } : {}) });
    }
    if (n) this.huDirty = true;
    return n;
  },
};
