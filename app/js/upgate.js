// 🚧 업비트 선행 문턱 (시완, 코드 판단 · AI 0원)
//  업비트가 먼저 올라 회의를 열기 전에, 이미 늦었거나 질 확률이 높은 신호는 걸러서 회의(AI 비용)도 안 엶.
//  막은 신호·통과한 신호 모두 30분 뒤 빗썸 가격으로 채점해서, 문턱이 진짜 나쁜 걸 걸렀는지 기록 탭에서 확인.
import { refLive } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { scalpPlan } from './sim.js';
import { bookImbalance } from './ta.js'; // 📡 넓힌 감시 호가 조사 (문턱과 같은 계산)

export const UPGATE = {
  gapCostX: 1.5,     // 남은 가격 차이가 왕복 비용의 이 배수보다 작으면 "이미 따라잡음"
  fadeShare: 0.4,    // 업비트가 1분 오른 폭의 이 비율 넘게 고점에서 꺾였으면 "되돌리는 중"
  fadeMin: 0.2,      //   (단, 최소 이만큼 %)
  rsiMax: 68,
  boRsiMax: 75,      // 박스 돌파는 원래 RSI가 높으니 75부터 과열        // 빗썸 5분봉 RSI 이상이면 과열
  preRunPct: 1,      // 신호 전 30분 새 이미 이만큼 올랐으면 과열 (이번 1분 움직임은 뺌)
  noiseWin: 20,      // 20분 안에
  noiseMax: 50,      //   손절선을 건드린 비율(%)이 이 이상이면 노이즈 손절 위험
  spreadMax: 0.25,   // 호가 차이 %
  askHeavy: -0.4,    // 호가 쏠림(−1 매도벽 ~ +1 매수벽)이 이 이하면 매도벽 두꺼움
  scoreMin: 30,      // 30분 뒤 채점
  keep: 300,
};

// 최근 1분봉에서 "아무 때나 사서 20분 안에 손절선(stopPct)을 건드린 비율" (%)
export function noisePct(c1, stopPct, win = UPGATE.noiseWin) {
  const bars = (c1 || []).filter(k => k && Number.isFinite(k.close) && Number.isFinite(k.low));
  if (bars.length < win + 10) return null;
  let n = 0, hit = 0;
  for (let i = 0; i + win < bars.length; i++) {
    const stop = bars[i].close * (1 - stopPct / 100);
    n++;
    for (let j = i + 1; j <= i + win; j++) if (bars[j].low <= stop) { hit++; break; }
  }
  return n ? Math.round(hit / n * 100) : null;
}

// 문턱 판단. lead: 업비트 선행 정보 {up1m, bt1m, gapPct, usualGapPct}, fade: 업비트 고점 대비 꺾인 %,
// sf: 스캘핑 수치(scalpFeatures), c1: 빗썸 1분봉(오래된 것부터), book: {spreadPct, imbalance}, fake: 하준 가짜 돌파 결과, rtPct: 왕복 비용 %
// 돌려줌: { ok, why: [막은 이유들], info }
//  kind 'breakout'(박스 돌파 회의): 가격 차이·업비트 꺾임·이미 오름은 안 봄(돌파는 원래 오른 뒤), 과열 기준 RSI 75
export function upGateCheck({ lead, fade = null, sf = null, c1 = [], book = null, fake = null, rtPct = 0.2, kind = 'upbit', spreadMax = null, lim = {} }) {
  const why = [], info = {};
  // lim: 결과로 풀린 기준 (gateLimits). 없으면 기본값
  const L = { spreadMax: spreadMax ?? lim.spreadMax ?? UPGATE.spreadMax, rsiMax: lim.rsiMax ?? (kind === 'breakout' ? UPGATE.boRsiMax : UPGATE.rsiMax), preRunPct: lim.preRunPct ?? UPGATE.preRunPct, noiseMax: lim.noiseMax ?? UPGATE.noiseMax, askHeavy: lim.askHeavy ?? UPGATE.askHeavy, gapCostX: lim.gapCostX ?? UPGATE.gapCostX };
  spreadMax = L.spreadMax;
  if (book?.spreadPct != null) info.spread = book.spreadPct;
  if (book?.imbalance != null) info.imb = book.imbalance;
  if (kind === 'breakout') return boGate({ sf, c1, book, fake, rtPct, L, info });
  const gapLeft = +((lead?.usualGapPct ?? 0) - (lead?.gapPct ?? 0)).toFixed(2);
  info.gapLeft = gapLeft; if (rtPct > 0) info.gapX = +(gapLeft / rtPct).toFixed(2);
  if (gapLeft < rtPct * L.gapCostX) why.push(`빗썸이 거의 따라잡음 (남은 차이 ${gapLeft}% < 왕복 비용×${L.gapCostX})`);
  if (fade != null && lead?.up1m != null) {
    info.fade = fade;
    if (fade >= Math.max(UPGATE.fadeMin, lead.up1m * UPGATE.fadeShare)) why.push(`${kind === 'binance' ? '바이낸스' : '업비트'}가 고점에서 벌써 ${fade}% 꺾임`);
  }
  const rsi = sf?.m5?.rsi14;
  if (rsi != null) { info.rsi = rsi; if (rsi >= L.rsiMax) why.push(`과열 (5분봉 RSI ${rsi})`); }
  if (sf?.ret30m != null) {
    const pre = +(sf.ret30m - Math.max(0, lead?.bt1m || 0)).toFixed(2);
    info.preRun = pre;
    if (pre >= L.preRunPct) why.push(`신호 전 30분 새 이미 +${pre}%`);
  }
  const stopPct = scalpPlan(sf?.m5?.atrPct, rtPct).stopPct;
  const noise = noisePct(c1, stopPct);
  info.stopPct = +stopPct.toFixed(2); info.noise = noise;
  if (noise != null && noise >= L.noiseMax) why.push(`최근 2시간이면 ${noise}%가 20분 안에 손절선(−${info.stopPct}%)을 건드림`);
  if (book?.spreadPct != null && book.spreadPct > L.spreadMax) why.push(`호가 차이 넓음 (${book.spreadPct}%)`);
  if (book?.imbalance != null && book.imbalance <= L.askHeavy) why.push(`매도벽 두꺼움 (쏠림 ${book.imbalance})`);
  if (fake) why.push(`체결이 매도 쪽 (시장가 매수 ${fake.buyPct}%)`);
  return { ok: !why.length, why, info };
}

function boGate({ sf, c1, book, fake, rtPct, L, info = {} }) {
  const why = [];
  const rsi = sf?.m5?.rsi14;
  if (rsi != null) { info.rsi = rsi; if (rsi >= L.rsiMax) why.push(`과열 (5분봉 RSI ${rsi})`); }
  const stopPct = scalpPlan(sf?.m5?.atrPct, rtPct).stopPct, noise = noisePct(c1, stopPct);
  info.stopPct = +stopPct.toFixed(2); info.noise = noise;
  if (noise != null && noise >= L.noiseMax) why.push(`최근 2시간이면 ${noise}%가 20분 안에 손절선(−${info.stopPct}%)을 건드림`);
  if (book?.spreadPct != null && book.spreadPct > L.spreadMax) why.push(`호가 차이 넓음 (${book.spreadPct}%)`);
  if (book?.imbalance != null && book.imbalance <= L.askHeavy) why.push(`매도벽 두꺼움 (쏠림 ${book.imbalance})`);
  if (fake) why.push(`체결이 매도 쪽 (시장가 매수 ${fake.buyPct}%)`);
  return { ok: !why.length, why, info };
}
// 💱 그 신호 때 호가 차이(%): 새 기록은 info.spread, 예전 기록은 막은 이유 문장에서 읽음
export const spOf = e => Number.isFinite(e?.info?.spread) ? e.info.spread : (s => s ? +s[1] : null)(String((e?.why || []).find(w => /호가 차이/.test(w)) || '').match(/\(([\d.]+)%\)/));
// 실제로 사고팔았다면: 30분 뒤 변화 − 호가 차이 (사는 쪽 · 파는 쪽 반씩. 체결가 기준 변화엔 이 비용이 안 들어 있음)
export const netOf = e => +(e.ret - (spOf(e) ?? 0)).toFixed(3);
// 💱 호가 차이 기준 자동: '호가 차이만으로' 막힌 신호(다른 이유 없음)가, 기준을 올렸으면 통과됐을 범위에서
//  호가 차이·왕복 비용까지 빼고도 평균 +0.05% 넘게 남았으면(15건 이상) 그만큼 기준을 올림. 아니면 기본 0.25%
export const SPREAD_STEPS = [0.3, 0.35, 0.4, 0.5];
export function spreadMaxOf(list = upGateLog(), rtPct = 0.2, kind = 'upbit') {
  const xs = list.filter(e => !e.w && (e.kind || 'upbit') === kind && typeof e.ret === 'number' && !e.ok && (e.tags || []).length === 1 && e.tags[0] === 'spread' && spOf(e) != null); // 📡 넓힌 감시(w) 신호는 기준 학습에 안 씀 (예전 목록 신호만)
  let best = { max: UPGATE.spreadMax, n: 0, avg: null }, prev = UPGATE.spreadMax;
  for (const t of SPREAD_STEPS) {
    // 한 칸씩만: 새로 열리는 구간(이전 기준 ~ t)에 실제 기록이 3건 이상 있어야 (기록 없는 구간까지 열지 않음)
    if (xs.filter(e => spOf(e) > prev && spOf(e) <= t).length < 3) break;
    prev = t;
    const ys = xs.filter(e => spOf(e) <= t), n = ys.length;
    if (n < 15) continue;
    const avg = +(ys.reduce((s, e) => s + netOf(e) - rtPct, 0) / n).toFixed(2);
    if (avg > 0.05) best = { max: t, n, avg };
  }
  return { ...best, why: best.max > UPGATE.spreadMax ? `호가 차이만으로 막힌 신호 중 ${best.max}% 이하 ${best.n}건이 호가·비용 빼고도 평균 +${best.avg}% → 기준 ${best.max}%` : `기본 ${UPGATE.spreadMax}% (호가 차이만으로 막힌 신호가 15건 넘게 호가·비용 빼고도 남아야 올림 · 지금 ${xs.length}건)` };
}
// 🔓 이유별 자동 완화 (호가 차이 방식을 모든 숫자 기준으로): 그 이유 하나만으로 막힌 신호가, 기준을 한 칸 풀었으면 통과됐을 범위에
//  3건 이상 있고 누적 15건 이상이 호가·왕복 비용 빼고도 평균 +0.05% 넘게 남았으면 그 칸까지 풂. 결과가 나빠지면 다음 계산 때 자동으로 되돌아감
export const LOOSE = {
  rsi: { key: 'rsi', lim: 'rsiMax', base: k => k === 'breakout' ? UPGATE.boRsiMax : UPGATE.rsiMax, steps: k => k === 'breakout' ? [78, 80, 82] : [70, 72, 75, 78], bad: (v, l) => v >= l, ko: '과열 RSI' },
  prerun: { key: 'preRun', lim: 'preRunPct', base: () => UPGATE.preRunPct, steps: () => [1.3, 1.6, 2], bad: (v, l) => v >= l, ko: '이미 오른 폭 %' },
  noise: { key: 'noise', lim: 'noiseMax', base: () => UPGATE.noiseMax, steps: () => [55, 60, 65, 70], bad: (v, l) => v >= l, ko: '노이즈 손절 %' },
  wall: { key: 'imb', lim: 'askHeavy', base: () => UPGATE.askHeavy, steps: () => [-0.5, -0.6, -0.7], bad: (v, l) => v <= l, ko: '매도벽 쏠림' },
  caught: { key: 'gapX', lim: 'gapCostX', base: () => UPGATE.gapCostX, steps: () => [1.2, 1, 0.8], bad: (v, l) => v < l, ko: '남은 차이(왕복 비용 배수)' },
};
export function looseOf(tag, list = upGateLog(), rtPct = 0.2, kind = 'upbit') {
  const K = LOOSE[tag], base = K.base(kind), val = e => e?.info?.[K.key];
  const xs = list.filter(e => !e.w && (e.kind || 'upbit') === kind && typeof e.ret === 'number' && !e.ok && (e.tags || []).length === 1 && e.tags[0] === tag && Number.isFinite(val(e)));
  let best = { v: base, n: 0, avg: null }, prev = base;
  for (const t of K.steps(kind)) {
    if (xs.filter(e => K.bad(val(e), prev) && !K.bad(val(e), t)).length < 3) break;
    prev = t;
    const ys = xs.filter(e => !K.bad(val(e), t)), n = ys.length;
    if (n < 15) continue;
    const avg = +(ys.reduce((s, e) => s + netOf(e) - rtPct, 0) / n).toFixed(2);
    if (avg > 0.05) best = { v: t, n, avg };
  }
  return { ...best, base, loosened: best.v !== base };
}
// 🔓 v228.89 노이즈 손절 위험 통째로 풀기 (🌏 바이낸스 선행만 · 거기서 재므로): 한 칸씩 푸는 방식은 막힌 신호의 노이즈 %가
//  보통 70%를 훌쩍 넘어 칸(55~70)에 3건씩 안 쌓여 사실상 안 풀렸음. 호가 차이와 같은 셈으로 이유 전체를 봄:
//  노이즈 손절 위험 하나로만 막힌 신호 + (풀린 뒤) 노이즈가 기본 기준 이상인데 통과한 신호, 최근 30건 중
//  15건↑ · 호가·왕복 비용 빼고도 평균 +0.05% 넘음 → 이 이유로는 안 막음. 결과가 나빠지면 다음 계산 때 자동으로 되돌아감 (통과 신호도 같이 셈)
export const NREL = { kinds: ['binance'], minN: 15, recent: 30, avgMin: 0.05, off: 101 };
// 🧪 v228.92 표본 더 빨리: 30분 뒤 채점을 5분마다 5건 → 12건 (1분봉 1번씩 · 5분에 최대 12번 · 오래된 것부터)
//  기록·기준·증명은 그대로: 신호마다 그 시각(at + 30분) 값으로만 채점 (앞을 미리 보지 않음) · 밀려서 16시간 뒤 버려지던 줄이 덜 버려짐
export const UG_GRADE = Object.freeze({ perRun: 12, was: 5 });
export function noiseRelOf(list = upGateLog(), rtPct = 0.2, kind = 'binance', P = NREL) {
  if (!P.kinds.includes(kind)) return null;
  const base = UPGATE.noiseMax;
  const xs = (list || []).filter(e => e && !e.w && (e.kind || 'upbit') === kind && typeof e.ret === 'number' && Number.isFinite(e?.info?.noise) && e.info.noise >= base
    && (e.ok || ((e.tags || []).length === 1 && e.tags[0] === 'noise'))).slice(-P.recent);
  const n = xs.length, avg = n ? +(xs.reduce((s, e) => s + netOf(e) - rtPct, 0) / n).toFixed(2) : null;
  return { n, avg, need: P.minN, on: n >= P.minN && avg > P.avgMin };
}
// 서버 → 폰 (📋 🚧 카드 줄): 숫자 4개만 · 모양 검사
export const nrIn = x => x && typeof x === 'object' && Number.isFinite(+x.n) && +x.n >= 0 ? { n: Math.min(Math.round(+x.n), 999), avg: Number.isFinite(x.avg) ? +(+x.avg).toFixed(2) : null, need: Number.isFinite(+x.need) && +x.need > 0 ? Math.min(Math.round(+x.need), 999) : NREL.minN, on: x.on === true } : null;
export const noiseRelLine = r => !r ? '' : r.on ? `🔓 노이즈 손절 위험 풀림 · 최근 ${r.n}건 평균 +${r.avg}% (비용 뺌 · 나빠지면 다시 막음)`
  : `노이즈 손절 위험만으로 막힘 ${Math.min(r.n, r.need)}/${r.need}${r.avg != null ? ` · 평균 ${r.avg > 0 ? '+' : ''}${r.avg}%` : ''}`;
// 문턱에 넘길 기준 묶음 + 풀린 것 설명
// 🧮 v228.92 증명 심판: 푸는 칸마다 그 근거(그 이유 하나로 막힌 신호 · 비용 뺀 30분 뒤 %)를 심판이 봄 · 보류면 기본 기준 그대로 (다시 조이는 것은 안 막음)
const gRow = rtPct => e => ({ m: e.m, at: e.at, v: netOf(e) - rtPct });
const gOne = (kind, tag) => e => !e.w && (e.kind || 'upbit') === kind && typeof e.ret === 'number' && !e.ok && (e.tags || []).length === 1 && e.tags[0] === tag;
export function gateLimits(list = upGateLog(), rtPct = 0.2, kind = 'upbit') {
  const sp0 = spreadMaxOf(list, rtPct, kind);
  const spOk = refLive(`up:${kind}:spread`, sp0.max > UPGATE.spreadMax, () => ({ rows: list.filter(e => gOne(kind, 'spread')(e) && spOf(e) != null && spOf(e) <= sp0.max).map(gRow(rtPct)) }), { ko: `🚧 ${kind} 호가 차이 풂` });
  const sp = spOk ? sp0 : { ...sp0, max: UPGATE.spreadMax };
  const lim = { spreadMax: sp.max }, why = sp.max > UPGATE.spreadMax ? [`호가 차이 ${UPGATE.spreadMax}→${sp.max}%`] : [];
  for (const [tag, K] of Object.entries(LOOSE)) {
    if (kind === 'breakout' && (tag === 'prerun' || tag === 'caught')) continue;
    let x = looseOf(tag, list, rtPct, kind);
    if (!refLive(`up:${kind}:${tag}`, x.loosened, () => ({ rows: list.filter(e => gOne(kind, tag)(e) && Number.isFinite(e?.info?.[K.key]) && !K.bad(e.info[K.key], x.v)).map(gRow(rtPct)) }), { ko: `🚧 ${kind} ${K.ko} 풂` })) x = { ...x, v: x.base, loosened: false };
    lim[K.lim] = x.v;
    if (x.loosened) why.push(`${K.ko} ${x.base}→${x.v} (${x.n}건 평균 +${x.avg}%)`);
  }
  const nr = noiseRelOf(list, rtPct, kind); // 🔓 v228.89 바이낸스 선행만
  const nrOk = nr ? refLive(`up:${kind}:noiseRel`, !!nr.on, () => ({ rows: (list || []).filter(e => e && !e.w && (e.kind || 'upbit') === kind && typeof e.ret === 'number' && Number.isFinite(e?.info?.noise) && e.info.noise >= UPGATE.noiseMax && (e.ok || ((e.tags || []).length === 1 && e.tags[0] === 'noise'))).slice(-NREL.recent).map(gRow(rtPct)) }), { ko: `🔓 ${kind} 노이즈 풂` }) : false;
  if (nr?.on && nrOk) { lim.noiseMax = NREL.off; why.push(`노이즈 손절 위험 풀림 (${nr.n}건 평균 +${nr.avg}%)`); }
  return { ...lim, why };
}
// 🔓 v228.89 서버 → 폰 (🚧 카드 💱 · 🔓 줄): 서버 문턱이 실제로 쓰는 기준 문장 (폰 기록은 서버와 안 맞을 수 있음) · 30초 묶음 · 짧은 문장만
export const GW_KINDS = Object.freeze(['upbit', 'binance', 'breakout']);
let gwC = null;
export function gwOut(list = null, rtPct = 0.2, now = Date.now()) {
  if (!list && gwC && now - gwC.at < 30e3 && gwC.rt === rtPct) return gwC.v;
  const L = list || upGateLog(), v = {};
  for (const k of GW_KINDS) { try { v[k] = { sp: String(spreadMaxOf(L, rtPct, k).why).slice(0, 160), why: gateLimits(L, rtPct, k).why.slice(0, 8).map(w => String(w).slice(0, 80)) }; } catch { /* 빼고 보냄 */ } }
  if (!list) gwC = { at: now, rt: rtPct, v };
  return v;
}
// 🔧 v228.92 서버 stSlice (250ms) 용 nr: 30초 묶음 (매번 문턱 기록 전체를 다시 읽지 않게)
let nrC = null;
export function nrOut(rtPct = 0.2, now = Date.now()) {
  if (nrC && now - nrC.at < 30e3 && now >= nrC.at && nrC.rt === rtPct) return nrC.v;
  const v = nrIn(noiseRelOf(upGateLog(), rtPct, 'binance'));
  nrC = { at: now, rt: rtPct, v };
  return v;
}
export const nrOutReset = () => { nrC = null; };
export function gwIn(x) {
  if (!x || typeof x !== 'object') return undefined;
  const o = {};
  for (const k of GW_KINDS) { const y = x[k]; if (y && typeof y === 'object' && typeof y.sp === 'string' && Array.isArray(y.why)) o[k] = { sp: y.sp.slice(0, 160), why: y.why.filter(w => typeof w === 'string').slice(0, 8).map(w => w.slice(0, 80)) }; }
  return Object.keys(o).length ? o : undefined;
}
// 채점 기록: 통과·막힘 모두 30분 뒤 빗썸 가격 변화
export const upGateLog = () => load('upGate', []);
//  📡 넓힌 감시(w) 기록은 따로 셈: 예전 목록 신호는 지금처럼 최근 300건 그대로 · w 는 통과 WIDE.keepPass · 막힘 WIDE.keepBlock 건까지 (예전 기록을 밀어내지 않게)
export function logUpGate(e) {
  const all = [...upGateLog(), e], keep = new Set([...all.filter(x => !x.w).slice(-UPGATE.keep), ...all.filter(x => x.w && x.ok).slice(-WIDE.keepPass), ...all.filter(x => x.w && !x.ok).slice(-WIDE.keepBlock)]);
  save('upGate', all.filter(x => keep.has(x)));
}
export function dueUpGate(now = Date.now()) { return upGateLog().filter(e => e.ret == null && now - e.at >= UPGATE.scoreMin * 60e3); }
// 정확히 30분 뒤 가격 (1분봉에서 그 시각이 들어 있는 봉의 종가). 폰이 몇 시간 꺼져 있다 켜져도 같은 시각으로 채점
export const barStart = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export function priceAt(bars, ms) {
  const xs = (bars || []).filter(b => barStart(b) <= ms).sort((x, y) => barStart(x) - barStart(y));
  const b = xs.at(-1);
  return b && ms - barStart(b) < 5 * 60e3 ? b.close : null;
}
// 한 건 채점: 돌려줌 true(채점됨) | false(아직/못 함). 16시간 지나도 못 하면 버림
export function scoreUpGateOne(at, m, bars, now = Date.now()) {
  const list = upGateLog(), e = list.find(x => x.at === at && x.m === m);
  if (!e || e.ret != null) return false;
  const px = e.px ? priceAt(bars, e.at + UPGATE.scoreMin * 60e3) : null;
  if (px) e.ret = +((px / e.px - 1) * 100).toFixed(2);
  else if (now - e.at > 16 * 3600e3) e.ret = 'x';
  save('upGate', list.filter(x => x.ret !== 'x'));
  return !!px;
}
// 기록 탭 카드: 통과 vs 막힘 30분 뒤 평균, 막은 이유별
//  o.w: 📡 넓힌 감시 신호만 (없으면 예전 목록 신호만 → 넓혀도 위 표·판단은 예전과 같은 신호)
export function upGateStats(list = upGateLog(), rtPct = 0.2, kind = 'upbit', o = {}) {
  list = list.filter(e => (e.kind || 'upbit') === kind && !e.w === !o.w);
  const done = list.filter(e => typeof e.ret === 'number');
  // avg: 호가 차이를 뺀 30분 뒤 (실제로 사고팔았을 때에 가까움) · raw: 체결가 그대로 · up: 호가·왕복 비용 빼고도 남은 비율
  const grp = x => ({ n: x.length, avg: x.length ? +(x.reduce((s, e) => s + netOf(e), 0) / x.length).toFixed(2) : null, raw: x.length ? +(x.reduce((s, e) => s + e.ret, 0) / x.length).toFixed(2) : null, up: x.length ? Math.round(x.filter(e => netOf(e) > rtPct).length / x.length * 100) : null });
  const reasons = {};
  for (const e of done.filter(e => !e.ok)) for (const w of e.tags || []) (reasons[w] ||= []).push(e);
  return { pass: grp(done.filter(e => e.ok)), block: grp(done.filter(e => !e.ok)), wait: list.filter(e => e.ret == null).length, reasons: Object.entries(reasons).map(([k, x]) => ({ k, ...grp(x) })).sort((a, b) => b.n - a.n) };
}
// 이유 문장 → 짧은 태그 (통계용)
export const reasonTag = w => /따라잡/.test(w) ? 'caught' : /꺾임/.test(w) ? 'fade' : /RSI/.test(w) ? 'rsi' : /신호 전/.test(w) ? 'prerun' : /손절선/.test(w) ? 'noise' : /호가 차이/.test(w) ? 'spread' : /매도벽/.test(w) ? 'wall' : /체결/.test(w) ? 'tape' : 'etc';
export const TAG_KO = { caught: '이미 따라잡음', fade: '업비트 꺾임', rsi: '과열(RSI)', prerun: '이미 오른 뒤', noise: '노이즈 손절 위험', spread: '호가 차이', wall: '매도벽', tape: '매도 체결', etc: '기타' };

// 📡 업비트·바이낸스 선행 감시 넓히기 (⚙ wideWatch, 코드 · AI 0원)
//  선행 신호는 줄어든 게 아니라 🚧 문턱의 '호가 차이'에서 죽음: 감시 목록이 '보유 + 지난 스캔 코인 + BTC'뿐이고 지난 스캔 코인은 대부분 거래가 얇고 호가가 넓은 급등 코인.
//  문턱은 그대로 두고, 무엇을 볼지만 넓힘:
//   1) 5분마다 1분 전체 시세(pollAll)의 최근 1시간 거래대금 상위 150개(시간당 3천만 원↑) 호가를 30개씩 받아 문턱과 같은 계산(bookImbalance)으로 호가 차이를 잼
//   2) 감시 목록 = 보유 → 지난 스캔 코인(지금처럼) → 호가가 그 종류의 지금 문턱 기준(spreadMaxOf) 이하인 코인(거래대금 순). 소스마다 최대 120개
//   3) 넓혀서 생긴 코인은 기록 20번(약 5분) 쌓인 뒤부터 신호 (처음 몇 번의 '평소 차이'로 쏘지 않게). 쿨다운·회의 간격은 그대로
//   4) 넓혀서 생긴 신호는 문턱 기록·거래에 w:1 → 🚧 카드에 따로. 통과 신호 15건↑ 30분 뒤 평균(호가·왕복 비용 뺌)이 마이너스면 3일 예전 목록 (wideOff)
//  꺼짐 · 쉼 · 조사 전(1분 시세 20분 전) · 조사가 15분 넘게 낡음 · 넓힌 요청이 3번 연속 실패 → 예전 목록 그대로

export const WIDE = {
  surveyMin: 5,       // 호가 조사 간격 (분)
  topN: 150,          // 최근 1시간 거래대금 상위 몇 개까지 조사
  obChunk: 30,        // 호가 요청 한 번에 코인 수 (스캔이 쓰는 크기와 같음)
  tkChunk: 100,       // 빗썸 시세 요청 한 번에 (1분 전체 시세·시장 폭과 같음)
  upChunk: 60,        // 업비트 시세 한 번에 (전달 서버 /upbit/ticker/* 가 60개까지만 받음)
  minValKRW: 3e7,     // 시간당 거래대금 바닥 (원): 1분에 약 50만 원 → 기본 크기 주문(30만 원)이 1분 거래보다 작음 · 스캔 바닥(하루 1억 ≈ 시간당 420만)의 7배
  maxMarkets: 120,    // 소스마다 감시 최대
  staleMin: 15,       // 조사가 이보다 낡으면 안 씀 (조사가 계속 실패하면 예전 목록)
  warmN: 20,          // 넓혀서 생긴 코인은 기록 이만큼(15초마다 → 약 5분) 쌓인 뒤부터 신호
  minN: 15, recent: 30, offDays: 3, // 자가 점검: 통과 신호 15건부터 최근 30건 평균(호가·왕복 비용 뺌) < 0 이면 3일 쉼
  keepPass: 40, keepBlock: 60, // 🚧 기록에 넓힌 감시 신호를 따로 이만큼 (예전 목록 신호 300건은 그대로)
  failMax: 3, backMin: 30, // 넓힌 요청이 3번 연속 실패하면 그 소스는 30분 예전 목록
};

// 조사할 코인: {market: 시간당 거래대금} 중 바닥 이상 · skip(m) 아닌 것, 거래대금 순 상위 topN → [[m, v]]
export function surveyPick(hv, skip = () => false, P = WIDE) {
  return Object.entries(hv || {}).filter(([m, v]) => v >= P.minValKRW && !skip(m)).sort((a, b) => b[1] - a[1]).slice(0, P.topN);
}
// 호가 조사: chunk 개씩 차례로 (한꺼번에 몰아 보내지 않음). 문턱과 같은 함수로 호가 차이 % → { market: sp }
export async function surveySpreads(api, ms, P = WIDE) {
  const out = {};
  for (let i = 0; i < ms.length; i += P.obChunk) {
    const obs = await api.orderbook(ms.slice(i, i + P.obChunk)).catch(() => []);
    for (const ob of obs || []) { const sp = bookImbalance(ob)?.spreadPct; if (ob?.market && Number.isFinite(sp)) out[ob.market] = sp; }
  }
  return out;
}
// 넓혀서 붙일 코인: full(예전 목록, 상한 전) 다음에 조사 결과 중 이 소스에 있고(has) 호가 ≤ lim 인 코인 (거래대금 순)
//  돌려줌 { base: 예전 목록 그대로(상한 cap0), extra: 더 볼 코인(상한 넘었던 예전 목록 코인 먼저), wide: extra 중 넓혀서만 생긴 코인 }
export function wideLists(full, sv, lim, has, cap0, P = WIDE) {
  const base = full.slice(0, cap0);
  if (!sv?.list?.length || !Number.isFinite(lim)) return { base, extra: [], wide: [] };
  const inFull = new Set(full);
  const sur = sv.list.filter(x => x.sp <= lim + 1e-9 && x.v >= P.minValKRW && has(x.m) && !inFull.has(x.m)).map(x => x.m);
  const extra = [...full.slice(cap0), ...sur].slice(0, Math.max(0, P.maxMarkets - base.length));
  return { base, extra, wide: extra.filter(m => !inFull.has(m)) };
}
// 여러 번에 나눠 받기 (각 조각 결과를 합침)
export async function chunked(ms, n, get) {
  const out = [];
  for (let i = 0; i < ms.length; i += n) out.push(...(await get(ms.slice(i, i + n)) || []));
  return out;
}

// 넓혀서 생긴 신호 (업비트·바이낸스) 채점 결과: 30분 뒤 − 호가 차이 − 왕복 비용
const wLead = e => ['upbit', 'binance'].includes(e?.kind || 'upbit');
const wNet = (e, rt) => netOf(e) - rt;
const wAvg = xs => xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(2) : null;
export function wideStats(list = upGateLog(), rtPct = 0.2, kind = null) {
  const done = list.filter(e => e.w && wLead(e) && (!kind || (e.kind || 'upbit') === kind) && typeof e.ret === 'number');
  const g = xs => ({ n: xs.length, avg: wAvg(xs.map(e => wNet(e, rtPct))) });
  return { pass: g(done.filter(e => e.ok)), block: g(done.filter(e => !e.ok)), wait: list.filter(e => e.w && wLead(e) && (!kind || (e.kind || 'upbit') === kind) && e.ret == null).length };
}
// 넓히기를 쉬나? (confirmOff 와 같은 방식) 저장: { until, n, avg } | { reset } — 숫자만 (짧은 ASCII)
export function wideOff(now = Date.now(), rtPct = 0.2, list = upGateLog(), P = WIDE) {
  const st = load('wideOff', {});
  if (st.until > now) return st;
  if (st.until) { save('wideOff', { reset: st.until }); return null; } // 3일 지남: 그 뒤 신호로만 새로 채점
  const xs = list.filter(e => e.w && e.ok && wLead(e) && typeof e.ret === 'number' && e.at > (st.reset || 0)).slice(-P.recent);
  if (xs.length < P.minN) return null;
  const a = wAvg(xs.map(e => wNet(e, rtPct)));
  if (!(a < 0)) return null;
  const off = { until: now + P.offDays * 86400e3, n: xs.length, avg: a };
  save('wideOff', off);
  return off;
}
export const wideOffWhy = o => o?.until ? `넓힌 감시 통과 ${o.n}건 30분 뒤 평균 ${o.avg}% (호가·비용 뺌)` : '';
