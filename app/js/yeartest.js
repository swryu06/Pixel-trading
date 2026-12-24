// 📈 v189 1년 시험 (AI 0원 · 빗썸 공개 봉만 · 폰에서 계산)
//  ① 🔎 시완 "비슷한 장면 1년 시험": 회의 후보마다 그 코인 자기 1년 15분봉에서 '지금과 비슷했던 순간'을 찾아
//     (그 코인 흔들림 기준 15분·1시간·4시간 수익 · RSI · 거래대금(평소 대비) · 4시간 범위 안 위치 · EMA20 거리 · 짧은 흔들림 · BTC 1시간 흐름)
//     겹치는 순간 빼고 · 최근 48시간 빼고(지금을 쓰지 않게) 가장 비슷한 40개 → 그 다음 봉 시가에 샀다면 우리 매도 규칙(그때 ATR 비율로 맞춘 손절·목표 ·
//     20분 점검은 15분봉이라 30분 · 60분 정리)으로 → 비용(수수료 2번 + 미끄러짐) 뺀 승률·평균
//     → 도현에게만 참고 한 줄 (n ≥ 20) · 점수판 줄에 yr:{n,w,m} 그림자 기록 (점수·관문은 안 바꿈 · 나중에 맞는지 증명용)
//  ② 🧪 이중 시험: 🔬 부검 방지 규칙 후보는 '최근 거래 시험'(예전 그대로)에 더해 '1년 차트 시험'도 붙어야 켬
//     1년 차트엔 우리 실제 매수가 없으니 대신 '우리 매수와 비슷한 모양의 순간'(대용 매수)을 씀 — 정직하게:
//       · 실제 거래 10건 이상이 1년 차트 안에 있으면: 그 매수 순간의 특징 평균(중심)에서 가까운 순간들 (실제 매수 60%가 들어가는 거리 안)
//       · 모자라면: 1시간 오름 + EMA20 위 + 거래대금 평소 이상인 순간 (회의가 고르는 '오르는 중인 코인'을 흉내 낸 것)
//         (EMA20 아래·1시간 하락·거래대금 적음 규칙은 그 칸만 안 거른 대용 매수로 · YR_FREE)
//       · AI가 실제로 골랐을 순간은 아님 · 체결·호가(호가 차이·시장가 매수 비율)는 과거 기록이 없어 그 규칙은 1년 시험 못 함
//     조건: 막은 수익 합계 < 막은 손실 합계 · 거래당 나아짐 > 0 (비용 뺌) · 1년을 앞·뒤 절반으로 나눠도 둘 다 나아짐
//           · 막기 규칙은 막힌 순간 < 남긴 순간 (Welch t ≥ 2 · 앞·뒤 절반 모두)
//     1년 차트가 아직 없으면 예전대로(최근 거래 시험만) + '1년 시험 대기' · 켠 규칙이 나중에 1년 시험에 떨어지면 내림(→ 📕)
//  ③ 🔭 미래 엿보기 검사 (Freqtrade lookahead-analysis 생각): 같은 계산을 전체 봉과 '그 순간까지 자른 봉'으로 두 번 → 그 순간 특징·신호가
//     하나라도 다르면 미래 봉을 쓴 것. 시험(unit)과 앱(하루 한 번 BTC 몇 군데 + BTC 붙인 코인 하나)에서 · 실패하면 1년 줄·1년 시험을 끄고 ⚠
//     매수는 늘 신호 봉이 끝난 '다음 봉 시가' · 만들어지는 중인 봉은 저장도 안 함
import { load, save, roWatch } from './store.js';
import { exitWalk } from './analog.js';
import { SCALP, scalpPlan } from './sim.js';
import { RULES, AUT, YR_NA, HONEST, welch } from './autopsy.js';
import { trades as jTrades } from './journal.js';
import { ChartCache, burst, CC, sliceS } from './chartcache.js';
import { openedOf } from './backtest.js';
import { roundTripPct } from './risk.js';

export const YR = { D: 9, warm: 100, volN: 96, k: 40, spread: 8, exclH: 48, minN: 20, maxBars: 4, freshMin: 30, sceneEveryMin: 15, ruleEveryH: 6, minCoins: 5, minDays: 300, cand: 600, minP: 300, minBlock: 30, realMin: 10, radQ: 0.6, lookEveryH: 24, lookN: 5, key: 'yearTest', keepScenes: 60 };
const W = [1, 1, 0.8, 0.8, 0.8, 0.8, 0.6, 0.8, 0.6]; // 특징별 무게
const fin = Number.isFinite;
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const r2 = x => +x.toFixed(2), r3 = x => +x.toFixed(3);

// ── 특징 (한 번에 전부 · 봉 i 의 특징은 0..i 봉만 씀) ──
// btc: btcOf(BTC 15분봉) → 같은 시각 BTC 1시간 수익(%) · 없으면 0
export function btcOf(B) {
  if (!B?.n) return null;
  const map = new Map(), r1 = new Float64Array(B.n).fill(NaN), r4 = new Float64Array(B.n).fill(NaN);
  for (let i = 0; i < B.n; i++) { map.set(B.t[i], i); if (i >= 1) r1[i] = (B.c[i] / B.c[i - 1] - 1) * 100; if (i >= 4) r4[i] = (B.c[i] / B.c[i - 4] - 1) * 100; }
  return { map, r1, r4, last: B.t[B.n - 1] };
}
const btcAt = (btc, min, k = 'r4') => { const i = btc?.map.get(min); return i == null ? NaN : btc[k][i]; };
// 돌려줌: { D, f: Float64Array(n×D, 앞 warm 개는 NaN), atr(%), ema, rsi, nb(1 = 그 시각 BTC 값 없음 → f[7]=0) }
export function featAll(S, btc = null) {
  const { n, t, h, l, c, v } = S, D = YR.D, f = new Float64Array(n * D).fill(NaN), nb = new Uint8Array(n), atr = new Float64Array(n).fill(NaN), ema = new Float64Array(n), rsi = new Float64Array(n).fill(NaN);
  const lr = new Float64Array(n), N = YR.volN, a = 2 / 21;
  let e = c[0], s1 = 0, s2 = 0;
  ema[0] = e;
  for (let i = 1; i < n; i++) {
    e = c[i] * a + e * (1 - a); ema[i] = e;
    lr[i] = Math.log(c[i] / c[i - 1]) * 100; s1 += lr[i]; s2 += lr[i] * lr[i];
    if (i > N) { s1 -= lr[i - N]; s2 -= lr[i - N] * lr[i - N]; }
    if (i >= 14) { let up = 0, dn = 0; for (let k = i - 13; k <= i; k++) { const d = c[k] - c[k - 1]; if (d > 0) up += d; else dn -= d; } rsi[i] = up + dn > 0 ? up / (up + dn) * 100 : 50; let tr = 0; for (let k = i - 13; k <= i; k++) { const pc = c[k - 1]; tr += Math.max(h[k] - l[k], Math.abs(h[k] - pc), Math.abs(l[k] - pc)); } atr[i] = tr / 14 / c[i] * 100; }
    if (i < YR.warm) continue;
    const m = s1 / N, vol = Math.max(0.05, Math.sqrt(Math.max(0, s2 / N - m * m)));
    let av = 0; for (let k = i - 20; k < i; k++) av += v[k]; av /= 20;
    let hi = -Infinity, lo = Infinity; for (let k = i - 15; k <= i; k++) { if (h[k] > hi) hi = h[k]; if (l[k] < lo) lo = l[k]; }
    let v8 = 0; for (let k = i - 7; k <= i; k++) v8 += lr[k] * lr[k];
    v8 = Math.sqrt(v8 / 8);
    const bt = btc ? btcAt(btc, t[i]) : NaN, j = i * D;
    f[j] = clip((c[i] / c[i - 1] - 1) * 100 / vol, -4, 4);
    f[j + 1] = clip((c[i] / c[i - 4] - 1) * 100 / (vol * 2), -4, 4);
    f[j + 2] = (rsi[i] - 50) / 15;
    f[j + 3] = clip(Math.log((v[i] + 1) / (av + 1)), -2, 3);
    f[j + 4] = hi > lo ? ((c[i] - lo) / (hi - lo) - 0.5) * 2 : 0;
    f[j + 5] = clip((c[i] / e - 1) * 100 / vol, -4, 4);
    f[j + 6] = clip(Math.log(Math.max(v8, 0.01) / vol), -2, 2);
    f[j + 7] = fin(bt) ? clip(bt / 0.5, -4, 4) : 0; if (!fin(bt)) nb[i] = 1;
    f[j + 8] = clip((c[i] / c[i - 16] - 1) * 100 / (vol * 4), -4, 4);
  }
  return { D, f, atr, ema, rsi, nb };
}
const distRow = (f, i, q, w = W) => { let s = 0; const j = i * YR.D; for (let k = 0; k < YR.D; k++) { const d = f[j + k] - q[k]; s += w[k] * d * d; } return s; };
const rowOf = (F, i) => Array.from(F.f.subarray(i * YR.D, (i + 1) * YR.D));
// 신호 봉 i 가 끝난 뒤 '다음 봉 시가'에 삼 (i+1 이 없으면 못 삼)
export const entryOf = (S, i) => (i + 1 < S.n ? { k: i + 1, px: S.o[i + 1] } : null);
const nextBars = (S, k, m) => { const out = []; for (let j = k; j < Math.min(S.n, k + m); j++) out.push({ open: S.o[j], high: S.h[j], low: S.l[j], close: S.c[j] }); return out; };
// 봉이 빠짐없이 이어지나 (거래 없던 시간 건너뜀 방지) · 신호 봉 i 부터 재야 '다음 봉 시가'가 바로 다음 봉
const solid = (S, i, m) => i + m < S.n && S.t[i + m] - S.t[i] <= m * (S.u || 15);

// 매수 때 숫자 흉내 (부검 규칙 skip 그대로 쓰려고): 15분봉으로 잰 값 · 실제는 5분봉·호가라 근사
export function snapAt(S, F, i, btc = null) {
  const c = S.c, e = F.ema[i];
  let hi4 = -Infinity, lo4 = Infinity, pv = 0, vv = 0; for (let k = i - 3; k <= i; k++) { hi4 = Math.max(hi4, S.h[k]); lo4 = Math.min(lo4, S.l[k]); const tp = (S.h[k] + S.l[k] + S.c[k]) / 3; pv += tp * S.v[k]; vv += S.v[k]; }
  let box = -Infinity; for (let k = i - 16; k < i; k++) box = Math.max(box, S.h[k]);
  let av = 0; for (let k = i - 20; k < i; k++) av += S.v[k]; av /= 20;
  const pos = hi4 > lo4 ? (c[i] - lo4) / (hi4 - lo4) * 100 : 50, vwap = vv > 0 ? pv / vv : c[i], bo = c[i] > box ? (c[i] > box * 1.01 ? 2 : 1) : 0;
  const ent = { btc: btc ? btcAt(btc, S.t[i], 'r1') : NaN, pos: r2(pos), rsi: r2(F.rsi[i]), ema: c[i] >= e, valX: av > 0 ? r2(S.v[i] / av) : NaN, bo };
  if (!fin(ent.btc)) delete ent.btc;
  const sit = [];
  if ((c[i] / c[i - 2] - 1) * 100 >= 1) sit.push('surge');
  if (F.rsi[i] >= 68) sit.push('overheat');
  if (c[i] > vwap * 1.008) sit.push('far_vwap');
  if (c[i] < c[i - 4] && e < F.ema[i - 4]) sit.push('trend_down_1h');
  if (bo === 1) sit.push('breakout');
  if (bo === 2) sit.push('late_breakout');
  return { ent, sit };
}

// ── ① 비슷한 장면 1년 시험 (코인 하나) ──
//  plan: { stopPct, targetPct, rtPct } (지금 후보 계획) · 마지막 봉 = 지금 (저장된 봉은 다 마감된 것)
export function sceneTest(S, F, { stopPct, targetPct, rtPct = 0.18 } = {}) {
  const L = S.n - 1, u = S.u || 15;
  if (L < YR.warm + 50 || !fin(F.f[L * YR.D])) return null;
  const q = rowOf(F, L), atrNow = F.atr[L];
  if (!(atrNow > 0)) return null;
  const sp = stopPct > 0 ? stopPct : scalpPlan(atrNow / Math.sqrt(u / 5), rtPct).stopPct;
  const tp = targetPct > 0 ? targetPct : scalpPlan(atrNow / Math.sqrt(u / 5), rtPct).targetPct;
  const w = F.nb?.[L] ? W.map((x, k) => (k === 7 ? 0 : x)) : W; // 지금 BTC 값이 없으면 BTC 칸은 안 봄 (0 = 'BTC 잠잠'으로 맞추지 않게)
  const sR = sp / atrNow, tR = tp / atrNow, excl = Math.round(YR.exclH * 60 / u);
  const hiI = Math.min(L - excl, S.n - 2 - YR.maxBars), ids = [], ds = [];
  for (let i = YR.warm; i <= hiI; i++) { if (!(F.atr[i] > 0)) continue; const d = distRow(F.f, i, q, w); if (fin(d)) { ids.push(i); ds.push(d); } }
  const ord = ids.map((_, j) => j).sort((a, b) => ds[a] - ds[b]), got = [];
  for (const j of ord) {
    if (got.length >= YR.k) break;
    const i = ids[j];
    if (got.some(g => Math.abs(g - i) < YR.spread)) continue; // 겹치는 순간 빼기
    if (!solid(S, i, YR.maxBars)) continue;
    got.push(i);
  }
  const vs = got.map(i => { const e = entryOf(S, i), sh = sR * F.atr[i], th = tR * F.atr[i]; return exitWalk(e.px, nextBars(S, e.k, YR.maxBars), sh, th, { bm: u }) / sh * sp - rtPct; }).filter(fin);
  if (!vs.length) return null;
  return { n: vs.length, w: Math.round(vs.filter(x => x > 0).length / vs.length * 100), m: r2(avg(vs)), ix: got }; // ix: 고른 순간 (시험용 · 저장 안 함)
}
export const sceneLine = r => (r && r.n >= YR.minN ? `📈 1년 비슷한 장면 ${r.n}번: 승률 ${r.w}% · 평균 ${r.m > 0 ? '+' : ''}${r.m}% (비용 뺌)` : '');

// ── ② 대용 매수 + 규칙 1년 시험 ──
// 코인 하나의 대용 매수 후보 (겹치지 않게 spread 봉마다 · 최대 YR.cand): 특징 줄 · 결과(기본 · 손절 한 칸 넓힘) · 매수 때 숫자 흉내
export function candOf(S, F, btc, rtPct) {
  const out = [], u = S.u || 15, hiI = S.n - 2 - YR.maxBars;
  const step = Math.max(YR.spread, Math.ceil((hiI - YR.warm) / YR.cand));
  for (let i = YR.warm + 16; i <= hiI; i += step) {
    if (!(F.atr[i] > 0) || !fin(F.f[i * YR.D]) || !solid(S, i, YR.maxBars)) continue;
    const e = entryOf(S, i), { stopPct, targetPct } = scalpPlan(F.atr[i] / Math.sqrt(u / 5), rtPct), nb = nextBars(S, e.k, YR.maxBars);
    const net = exitWalk(e.px, nb, stopPct, targetPct, { bm: u }) - rtPct;
    const netW = exitWalk(e.px, nb, Math.min(SCALP.stopMax, +(stopPct * AUT.wideX).toFixed(2)), targetPct, { bm: u }) - rtPct;
    if (!fin(net) || !fin(netW)) continue;
    out.push({ at: S.t[i], m: S.m, f: rowOf(F, i), net: r3(net), netW: r3(netW), t: snapAt(S, F, i, btc) });
  }
  return out;
}
// 실제 매수 순간의 특징 (그 코인 1년 차트 안 · 산 시각 전에 끝난 봉)
export function realRows(S, F, trades) {
  const out = [], u = S.u || 15;
  for (const t of trades || []) {
    if (t.market !== S.m || t.ghost || t.gone) continue;
    const at = Math.floor(openedOf(t) / 60e3);
    if (!fin(at)) continue;
    let lo = 0, hi = S.n - 1, i = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (S.t[mid] + u <= at) { i = mid; lo = mid + 1; } else hi = mid - 1; }
    if (i >= YR.warm && fin(F.f[i * YR.D])) out.push(rowOf(F, i));
  }
  return out;
}
// 대용 매수 고르기: 실제 매수 중심에서 가까운 순간 (없으면 '오르는 중' 흉내)
//  free: '오르는 중' 거름에서 뺄 특징 칸 (시험할 규칙이 바로 그 칸을 보는 규칙이면 거름이 해당 순간을 다 없앰)
const UP = [[1, x => x > 0], [5, x => x > 0], [3, x => x >= 0]];
export const YR_FREE = { emaDn: [5], down1h: [1, 5], val1: [3] }; // EMA20 아래 · 1시간 하락 · 거래대금 평소 미만
export function pickProxies(cands, reals, free = []) {
  if (reals.length >= YR.realMin) {
    const mu = Array.from({ length: YR.D }, (_, k) => avg(reals.map(r => r[k])));
    const dd = reals.map(r => r.reduce((s, x, k) => s + W[k] * (x - mu[k]) ** 2, 0)).sort((a, b) => a - b), rad = dd[Math.min(dd.length - 1, Math.floor(dd.length * YR.radQ))];
    return { how: 'real', nReal: reals.length, ps: cands.filter(c => c.f.reduce((s, x, k) => s + W[k] * (x - mu[k]) ** 2, 0) <= rad) };
  }
  return { how: 'up', nReal: reals.length, ps: cands.filter(c => UP.every(([k, ok]) => free.includes(k) || ok(c.f[k]))) };
}
// 규칙 하나 1년 시험. ps: 대용 매수 (시각 순 아니어도 됨). 돌려줌: { st: pass|fail|wait, n, blocked, bWinN, bWinSum, bLossSum, gain, g1, g2, (막기) km, bm, t, why }
//  막기 규칙은 '막힌 순간 vs 남긴 순간'(Welch t ≥ HONEST.passT · 앞·뒤 절반 모두 남긴 쪽이 나음)도 봄
//  (막힌 비율 × −평균만 보면 대용 매수 평균이 비용 때문에 마이너스일 때 아무 규칙이나 통과)
export function yrRuleTest(rule, ps) {
  if (YR_NA.has(rule.id) || (!rule.skip && !rule.wide)) return { st: 'na', why: '1년 차트로 잴 수 없는 규칙 (체결·호가·우리 거래 기록이 필요)' };
  const n = ps.length;
  if (n < YR.minP) return { st: 'wait', n, why: `대용 매수 ${n}/${YR.minP}번` };
  const ts = ps.map(p => p.at), mid = (Math.min(...ts) + Math.max(...ts)) / 2;
  const hit = ps.map(p => (rule.wide ? p.netW !== p.net : !!rule.skip(p.t))), d = ps.map((p, j) => (rule.wide ? p.netW - p.net : hit[j] ? -p.net : 0));
  let bWinN = 0, bWinSum = 0, bLossSum = 0, blocked = 0;
  ps.forEach((p, j) => { if (!hit[j]) return; blocked++; const x = rule.wide ? -d[j] : p.net; if (x > 0) { bWinN++; bWinSum += x; } else bLossSum -= x; }); // 넓힘: '나빠진 만큼'이 막은 수익, '나아진 만큼'이 막은 손실
  const g = xs => (xs.length ? r3(avg(xs)) : 0), gain = g(d), g1 = g(d.filter((_, j) => ps[j].at < mid)), g2 = g(d.filter((_, j) => ps[j].at >= mid));
  const out = { n, blocked, bWinN, bWinSum: r2(bWinSum), bLossSum: r2(bLossSum), gain, g1, g2 };
  let hon = null;
  if (!rule.wide) {
    const kb = f => [ps.filter((p, j) => !hit[j] && f(p)).map(p => p.net), ps.filter((p, j) => hit[j] && f(p)).map(p => p.net)];
    const [k, b] = kb(() => true), [k1, b1] = kb(p => p.at < mid), [k2, b2] = kb(p => p.at >= mid), better = (k, b) => k.length > 0 && b.length > 0 && avg(k) > avg(b);
    hon = { t: welch(k, b), halves: better(k1, b1) && better(k2, b2) };
    Object.assign(out, { km: r3(avg(k)), bm: r3(avg(b)), t: hon.t });
  }
  if (blocked < YR.minBlock) return { ...out, st: 'wait', why: `해당 순간 ${blocked}/${YR.minBlock}번` };
  const why = !(bWinSum < bLossSum) ? `막은 수익 합계 ${r2(bWinSum)}% ≥ 막은 손실 합계 ${r2(bLossSum)}%` : !(gain > 0) ? `거래당 ${gain}%p (0 이하)` : !(g1 > 0 && g2 > 0) ? `1년 앞 절반 ${g1}%p · 뒤 절반 ${g2}%p (둘 다 나아져야)`
    : hon && !(hon.t >= HONEST.passT) ? `남긴 vs 막힌 순간 t ${hon.t ?? '—'} (기준 ${HONEST.passT} · 평균 ${out.km}% vs ${out.bm}%)` : hon && !hon.halves ? '1년 앞·뒤 절반 중 막힌 순간이 남긴 순간보다 안 나쁜 쪽이 있음' : '';
  return { ...out, st: why ? 'fail' : 'pass', why };
}
// alt { id: 대용 매수 }: 그 규칙만 다른 대용 매수로 (YR_FREE)
export function yrRules(ps, alt = {}) { const out = {}; for (const r of RULES) out[r.id] = { ...yrRuleTest(r, alt[r.id] || ps), ...(alt[r.id] ? { free: 1 } : {}) }; return out; }

// ── ③ 🔭 미래 엿보기 검사 ──
//  feat(S) → { f(n×D) } · sig(S, F, i) → 신호 객체 (매수 때 숫자 흉내) · 각 표본 i: 전체로 잰 값 == i 까지 자른 봉으로 잰 값 · 다음 봉 시가 매수
export function lookCheck(S, idxs, { feat = s => featAll(s), sig = (s, F, i) => snapAt(s, F, i) } = {}) {
  const full = feat(S), D = full.D || YR.D, bad = [];
  const same = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || a === b;
  for (const i of idxs) {
    if (!(i >= 0 && i < S.n)) continue;
    const tr = feat(sliceS(S, i + 1));
    for (let k = 0; k < D; k++) if (!same(full.f[i * D + k], tr.f[i * D + k])) { bad.push({ i, k, why: `특징 ${k}` }); break; }
    if (i >= YR.warm + 16 && JSON.stringify(sig(S, full, i)) !== JSON.stringify(sig(sliceS(S, i + 1), tr, i))) bad.push({ i, why: '신호' });
    const e = entryOf(S, i);
    if (e && (e.k !== i + 1 || e.px !== S.o[i + 1])) bad.push({ i, why: '다음 봉 시가가 아님' });
  }
  return { ok: !bad.length, bad, n: idxs.length };
}
// BTC 를 붙인 검사: 그 순간까지 자른 코인 봉에는 BTC 도 같은 시각까지만 (BTC 시각 맞추기가 어긋나 미래 BTC 를 쓰면 잡힘)
export const btcUpTo = (B, min) => { let lo = 0, hi = B.n; while (lo < hi) { const m = (lo + hi) >> 1; if (B.t[m] <= min) lo = m + 1; else hi = m; } return sliceS(B, lo); };
export function lookWithBtc(B, mk = btcOf) {
  const memo = new Map(), at = s => { const k = s.n ? s.t[s.n - 1] : -1; if (!memo.has(k)) memo.set(k, mk(btcUpTo(B, k))); return memo.get(k); };
  return { feat: s => featAll(s, at(s)), sig: (s, F, i) => snapAt(s, F, i, at(s)) };
}
export const lookIdx = (n, k = YR.lookN) => { const out = [], a = YR.warm + 20, b = n - 2; if (b <= a) return out; for (let j = 0; j < k; j++) out.push(Math.round(a + (b - a) * (j + 0.5) / k)); return out; };

// ── 상태 (폰 저장소 · 작음) ──
export const yrState = () => load(YR.key, { scenes: {}, rules: null, leak: null });
const saveState = st => save(YR.key, st);
// 부검 이중 시험에 넘길 것: { rules } (준비 안 됨 → rules null → 모든 규칙 '1년 시험 대기') · 미래 엿보기 실패 · ⚙ 끔 → null (예전 그대로)
export function yrForAutopsy(cfg, st = yrState()) {
  if (cfg?.yearTest === false || st.leak) return null;
  return { rules: st.rules?.map || null };
}

// 화면 카드
export function yrCard(cfg = {}, now = Date.now(), use = null, st = yrState(), esc = s => String(s ?? '')) {
  const off = cfg.yearTest === false, u = use || null, sc = Object.entries(st.scenes || {}).sort((a, b) => b[1].at - a[1].at).slice(0, 8);
  const ago = ms => (fin(ms) ? `${Math.max(0, Math.round((now - ms) / 60e3))}분 전` : '—');
  const rl = st.rules, pass = rl ? Object.entries(rl.map || {}).filter(([, x]) => x.st === 'pass').map(([id]) => id) : [], fail = rl ? Object.entries(rl.map || {}).filter(([, x]) => x.st === 'fail').map(([id]) => id) : [];
  return (off ? '<p class="note">⚙에서 꺼짐 · 받기·계산·도현 한 줄·이중 시험 모두 쉼 (받아 둔 차트는 그대로)</p>' : '')
    + (st.leak ? `<p class="note">⚠ 🔭 미래 엿보기 검사 실패 (${esc(st.leak.why)}) → 1년 줄·1년 시험을 껐어요</p>` : '')
    + `<div class="grid3"><div><span>받은 코인</span><b>${u ? u.coins : 0}</b><span>다 받은 줄 ${u ? u.done : 0}/${u ? u.series : 0}</span></div><div><span>봉</span><b>${u ? (u.bars / 1000).toFixed(0) + '천' : '—'}</b><span>${u ? u.mb : 0}MB / ${CC.maxMB}MB</span></div><div><span>🔭 엿보기 검사</span><b>${st.look ? (st.look.ok ? '✓' : '⚠') : '—'}</b><span>${st.look ? ago(st.look.at) : '하루 한 번'}</span></div></div>`
    + (sc.length ? `<table class="sb"><tr><th>코인</th><th>비슷한 장면</th><th>승률</th><th>평균 (비용 뺌)</th></tr>${sc.map(([m, x]) => `<tr><td>${esc(m.slice(4))}<br><small class="muted">${ago(x.at)}</small></td><td>${x.n}번</td><td>${x.w}%</td><td class="${x.m > 0 ? 'up' : x.m < 0 ? 'dn' : ''}">${x.m > 0 ? '+' : ''}${x.m}%</td></tr>`).join('')}</table>` : '<p class="empty">아직 계산한 후보가 없어요 (차트를 받는 중이면 다 받은 코인부터).</p>')
    + `<p class="note">🧪 이중 시험: ${rl ? `대용 매수 ${rl.n}번 (${rl.how === 'real' ? `실제 매수 ${rl.nReal}건과 비슷한 순간` : '오르는 중 흉내 (실제 매수가 1년 차트에 아직 적음)'}) · 코인 ${rl.coins}개 · ${ago(rl.at)} · 통과 ${pass.length} · 불합격 ${fail.length}` : `1년 시험 대기 (15분봉 ${YR.minDays}일 넘게 다 받은 코인 ${YR.minCoins}개부터)`}</p>`
    + `<p class="note">${u?.err ? `받기 오류: ${esc(u.err)} · ` : ''}빗썸 공개 봉만 천천히 (요청 사이 쉼) · 읽기만 창·오프라인이면 안 받음 · 백업엔 안 들어감 · 도현에겐 비슷한 장면 ${YR.minN}번 넘을 때만 한 줄 (참고만 · 점수·관문은 그대로)</p>`;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 ──
const online = () => globalThis.navigator?.onLine !== false;
export const methods = {
  yrOn() { return this.cfg?.yearTest !== false; },
  yrTrades() { try { return jTrades(); } catch { return []; } },
  yrStop() { return !this.yrOn() || roWatch() || !!this.roOn || !!this.down || !online(); },
  // 받을 코인: BTC → 보유 → 회의 후보 → 최근 14일 거래 (최대 40)
  yrWant(now = Date.now()) {
    const out = ['KRW-BTC'], add = m => { if (m && /^KRW-/.test(m) && !out.includes(m)) out.push(m); };
    for (const p of this.st?.positions || []) add(p.market);
    try { for (const m of this.deskWant?.() || []) add(m); } catch { /* 🎯 v212 전담 데스크 코인 (보유 다음) */ }
    for (const p of this.yrPicks || []) add(p.market);
    try { for (const t of (this.yrTrades?.() || []).slice().reverse()) if (now - Date.parse(t.at) < 14 * 86400e3) add(t.market); } catch { /* 그대로 */ }
    for (const m of this.suWant || []) add(m); // 📐 v195 차트 자리가 연속으로 보인 코인 (자리 성적용 · 🔧 검사: 최근 거래 코인 뒤에)
    return out.slice(0, CC.maxCoins);
  },
  // 회의 때 후보를 알려 줌 (기다리지 않음): 다음 계산 때 이 후보부터
  yrSeen(picks = []) {
    this.yrPicks = (picks || []).slice(0, 12).map(p => ({ market: p.market, stopPct: p.sim?.stopPct, targetPct: p.sim?.targetPct }));
    this.yrSceneAt = 0;
  },
  // 틱마다 (겹치지 않게): 받기 몇 번 → 후보 장면 (15분마다) → 규칙 1년 시험 (6시간마다) → 엿보기 검사 (하루 한 번)
  async yrTick(now = Date.now()) {
    if (this.yrBusy || this.yrStop()) return null;
    this.yrBusy = true;
    try {
      const cc = (this.yrCache ||= new ChartCache());
      if (!(await cc.init())) return null;
      const want = this.yrWant(now);
      if (now - (this.yrEvictAt || 0) > 3600e3) { this.yrEvictAt = now; await cc.evict(want, now).catch(() => {}); }
      const t0 = Date.now();
      await burst(cc, this.api, want, { stop: () => this.yrStop(), now: () => now + Date.now() - t0 });
      const st = yrState(); let ch = false; // 바뀐 때만 저장 (틱마다 쓰지 않게 · 받기 현황은 카드가 엔진에서 바로 읽음)
      if (now - (st.look?.at || 0) >= YR.lookEveryH * 3600e3) { if (await this.yrLook(cc, st, now)) ch = true; }
      if (!st.leak && (this.yrPicks || []).length && now - (this.yrSceneAt || 0) >= YR.sceneEveryMin * 60e3) { this.yrSceneAt = now; await this.yrScenes(cc, st, now); ch = true; }
      if (!st.leak && now - (st.rules?.at || 0) >= YR.ruleEveryH * 3600e3 && cc.fullCoins(YR.minDays).length >= YR.minCoins) { await this.yrRuleRun(cc, st, now); ch = true; }
      if (ch) saveState(st);
      return st;
    } catch { return null; } finally { this.yrBusy = false; }
  },
  // need: 이 시각(분) 봉까지 있어야 함 (지금 장면의 BTC 칸이 빠지지 않게 · 없으면 다시 읽음)
  async yrBtc(cc, now, need = null) {
    if (this.yrBtcS && now - this.yrBtcAt < 3600e3 && !(need != null && !(this.yrBtcS.last >= need))) return this.yrBtcS;
    const B = await cc.load('KRW-BTC', 15, now);
    this.yrBtcS = btcOf(B); this.yrBtcAt = now;
    return this.yrBtcS;
  },
  async yrScenes(cc, st, now) {
    const rt = roundTripPct(this.cfg), sc = (st.scenes ||= {});
    for (const p of this.yrPicks || []) {
      const S = await cc.load(p.market, 15, now); if (!S || S.n < YR.warm + 200) continue;
      if (now / 60e3 - S.t[S.n - 1] > 15 + 30) continue; // 최근 봉이 아직 안 채워짐 → 지금 장면이 아님
      const btc = await this.yrBtc(cc, now, S.t[S.n - 1]);
      const r = sceneTest(S, featAll(S, btc), { stopPct: p.stopPct, targetPct: p.targetPct, rtPct: rt });
      if (r) sc[p.market] = { n: r.n, w: r.w, m: r.m, at: now };
      await new Promise(r => setTimeout(r, 0));
    }
    const ks = Object.keys(sc).sort((a, b) => sc[b].at - sc[a].at);
    for (const k of ks.slice(YR.keepScenes)) delete sc[k];
  },
  async yrRuleRun(cc, st, now) {
    const btc = await this.yrBtc(cc, now), rt = roundTripPct(this.cfg), trades = this.yrTrades?.() || [];
    let cands = [], reals = [];
    const coins = cc.fullCoins(YR.minDays);
    for (const m of coins) {
      const S = await cc.load(m, 15, now); if (!S) continue;
      const F = featAll(S, btc);
      cands = cands.concat(candOf(S, F, btc, rt)); reals = reals.concat(realRows(S, F, trades));
      await new Promise(r => setTimeout(r, 0));
    }
    const { how, nReal, ps } = pickProxies(cands, reals);
    const alt = how === 'up' ? Object.fromEntries(Object.entries(YR_FREE).map(([id, fr]) => [id, pickProxies(cands, reals, fr).ps])) : {}; // 그 규칙이 보는 칸은 거르지 않음
    st.rules = { at: now, n: ps.length, how, nReal, coins: coins.length, map: yrRules(ps, alt) };
  },
  async yrLook(cc, st, now) {
    const S = await cc.load('KRW-BTC', 15, now);
    if (!S || S.n < YR.warm + 100) return false; // BTC 15분봉을 아직 못 받음 → 다음 틱에
    const r = lookCheck(S, lookIdx(S.n));
    // BTC 를 붙인 계산도 (후보·다 받은 코인 하나 · 시각 맞추기 검사)
    const m = [...(this.yrPicks || []).map(p => p.market), ...cc.fullCoins(YR.minDays)].find(x => x !== 'KRW-BTC');
    const X = m ? await cc.load(m, 15, now) : null;
    if (X && X.n >= YR.warm + 100) { const b = lookCheck(X, lookIdx(X.n), lookWithBtc(S)); r.ok = r.ok && b.ok; r.bad = r.bad.concat(b.bad.map(x => ({ ...x, why: `BTC 붙인 ${x.why}` }))); r.n += b.n; }
    st.look = { at: now, ok: r.ok, n: r.n };
    if (!r.ok) { st.leak = { at: now, why: r.bad.map(b => b.why).slice(0, 2).join(' · ') }; st.lookOk = 0; }
    else { st.lookOk = (st.lookOk || 0) + 1; if (st.leak && st.lookOk >= 2) delete st.leak; } // 🔧 v226.15 다음 검사 2번 연속 통과하면 다시 켬 (예전엔 한 번 걸리면 영영 꺼짐 · setups 와 같게)
    return true;
  },
  // 도현 user 쪽 한 줄 (n ≥ 20 · 30분 안 계산 · ⚙ 켬 · 엿보기 검사 통과)
  yrLine(market, now = Date.now()) {
    if (!this.yrOn()) return '';
    const st = yrState(), r = st.scenes?.[market];
    if (st.leak || !r || now - r.at > YR.freshMin * 60e3) return '';
    return sceneLine(r);
  },
  // 점수판 줄 그림자 기록 yr:{n,w,m}
  yrTeam(market, now = Date.now()) {
    if (!this.yrOn()) return {};
    const st = yrState(), r = st.scenes?.[market];
    return !st.leak && r && now - r.at <= YR.freshMin * 60e3 ? { yr: { n: r.n, w: r.w, m: r.m } } : {};
  },
  yrRules() { try { return yrForAutopsy(this.cfg); } catch { return null; } },
};
