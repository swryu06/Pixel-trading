// ⚡ 빠른 돌파 그림자 매수 → 확인되면 작게 바로 매수 (⚙ fastLane, AI 0원)
//  왜: 신호 확인(≤1분) + AI 회의(1~2분)가 끝나면 오름은 이미 끝나 추격이 됨. 코드만 보는 빠른 길로 시작을 잡되, 제 기록이 비용을 넘을 때만.
//  감지(요청 0): 이미 받는 1분 전체 시세(this.polls) + 📡 15초 빗썸 시세. 박스 = 지난 3분을 뺀 60분 1분 가격 최고·최저.
//   지금 가격이 박스 최고 ×1.001~×1.006 (늦지 않음) · 최근 2분 거래대금이 60분 동안의 2분 평균 ×3↑ · 500만 원↑
//   (빗썸 거래대금 상위 코인 바닥이 시간당 3천만 원 = 2분 100만 원 → 그 다섯 배: 체결 몇 건으로 ×3 이 되는 얇은 코인을 거르고, 빠른 매수(평소의 1/4, 약 7만 원 · 🚫 최소 크기 바닥 안 씀)가 2분 거래의 1.5% 아래)
//  확인(한 번에 한 코인 · 15초에 최대 요청 2개): 호가 1번(호가 차이 ≤ 🚧 박스 돌파 문턱 기준 · 매도호가도 박스 최고 ×1.001~×1.006 안 · 호가를 못 받으면 시세 × (1 + 호가/2))
//   · 체결 1번(최근 1분 시장가 매수 60%↑, 못 받으면 모름으로 기록하고 건너뜀)
//  그림자: 신호마다 fastLog 에 { at, m, px(매도호가), hi, valX, buy, sp, stopPct, targetPct, btc } (최근 300건) → 65분 뒤 1분봉으로
//   같은 재시뮬(backtest.simTrade = 실제 매도 규칙) · 그 코인 실제 왕복 비용(매도호가에 샀으니 호가 절반은 이미 냄) · 👻 유령과 같은 보정(costBias)
//  켜기(같은 코인 60분 안 = 한 묶음): 미리 정한 계획(손절 = 박스 위 거리 + 0.35%, 0.5~1.2% · 목표 = 손절 ×1.7)을 바꾸지 않고
//   묶음 20개↑ · 묶음 평균 ≥ +0.05% · 12시간 칸 8개↑(장 흐름이 몇 시간 이어져도 한 칸) · 칸 평균 ≥ +0.05% · 칸 t ≥ 3 (옆 칸 24시간까지 이어진 흐름을 뺀 t)
//   · 시간 순 앞·뒤 절반 모두 + → '확인 중' → 그 뒤 새 묶음 15개↑ · 96시간(4일)↑ 쌓여 새 묶음만으로도 평균 ≥ +0.05% · 칸 t ≥ 2 이고 위 시험도 그대로면 켬
//   확인 실패면 확인 전 기록은 버리고 새로 · 실패할수록 문턱을 올림(켜기 t +1 · 확인 t +0.5, 켜기 t 최대 5: 다시 볼수록 우연히 켜지지 않게)
//   켠 뒤엔 최근 40묶음 평균 > 0 · t ≥ 1 인 동안 유지, 아니면 끄고 그 뒤 기록으로 새로 (켜고 끄는 문턱을 달리해 오락가락 안 함)
//   (아무 이득 없는 세계 · 장 흐름 공유 30% · 매번 다시 봄 · 잘못 켜짐: 흐름 1시간 300~1000줄 0.5~1.5% · 6시간 1000줄 2.5% · 2000줄 4% · 24시간 300줄 0%,
//    24시간 1000줄은 약 10% (며칠 이어지는 흐름은 남는 힘과 구별이 안 됨 · 그 흐름이 이어지는 동안은 실제로도 +) · 진짜 +0.4%면 72~98% 켬)
//  켜지면 ⚡스캘핑 자동 매수에서 평소 크기의 1/4로 바로 삼 (🚫 최소 매수 크기 바닥은 안 씀 · 5,000원↑ · 빠른 돌파 보유 1개 · 하루 6번). 실제 거래는 매수 유형 'fast' → 🧭 성적이 나쁘면 쉼
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)
import { load, save } from './store.js';
import { SCALP } from './sim.js';
import { simTrade, openedOf } from './backtest.js';
import { barMs, nowBars } from './entry.js';
import { tOf } from './journal.js';
import { riskCrit } from './famcrit.js'; // 📋 v176
import { roundTripPct } from './risk.js';

export const FAST = {
  everySec: 15, boxMin: 60, skipMin: 3, spanMin: 45, upLo: 1.001, upHi: 1.006, valX: 3, floorKRW: 5e6, buyPct: 60, btcMin: -0.3,
  coolMin: 30, recheckMin: 2, stopAdd: 0.35, size: 0.25, maxOpen: 1, maxDay: 6,
  keep: 300, scoreMin: 65, scoreMaxMin: 16 * 60, perScore: 3, linkMin: 15,
  epMin: 60, minC: 20, minMean: 0.05, blockH: 12, nwLag: 2, minM: 8, onT: 3, onStep: 1, onMax: 5, confN: 15, confH: 96, confT: 2, confStep: 0.5, holdN: 40, holdT: 1,
};
const fin = Number.isFinite, mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;

// ── 감지 (요청 0): h = 1분 전체 시세 기록 [{ at, acc: { m: 누적 거래대금 }, px: { m: 가격 } }] (오래된 것부터)
//  pxOf(m): 더 최근 빗썸 가격(15초 감시)이 있으면 그 값. 돌려줌 [{ m, px, hi, up(%), v2(최근 2분 거래대금), valX }] (거래대금 배수 큰 순)
export function fastCands(h, now = Date.now(), pxOf = null, P = FAST) {
  const last = h?.at?.(-1);
  if (!last || now - last.at > 90e3) return [];
  const box = h.filter(p => now - p.at > P.skipMin * 60e3 && now - p.at <= (P.boxMin + P.skipMin) * 60e3);
  if (box.length < 2 || box.at(-1).at - box[0].at < P.spanMin * 60e3) return [];
  let i2 = -1; for (let i = h.length - 1; i >= 0; i--) if (last.at - h[i].at >= 105e3) { i2 = i; break; } // 약 2분 전 기록
  const i0 = h.findIndex(p => last.at - p.at <= (P.boxMin + 2) * 60e3);
  if (i2 < 0 || last.at - h[i2].at > 210e3 || i0 < 0 || h[i2].at - h[i0].at < P.spanMin * 60e3) return [];
  const val = (m, a, b) => { let v = 0; for (let i = a + 1; i <= b; i++) { const x = h[i].acc?.[m], y = h[i - 1].acc?.[m]; if (x == null || y == null) continue; v += x >= y ? x - y : x; } return v; }; // 하루 기준 시각에 0으로 돌아감
  const out = [];
  for (const m of Object.keys(last.px || {})) {
    const px = (pxOf && pxOf(m)) || last.px[m];
    if (!(px > 0)) continue;
    let hi = 0, n = 0;
    for (const p of box) { const x = p.px?.[m]; if (x > 0) { n++; if (x > hi) hi = x; } }
    if (n < box.length * 0.8 || !(px >= hi * P.upLo) || !(px <= hi * P.upHi)) continue; // 박스 위로 막 넘음 (0.6% 넘게 지났으면 늦음)
    const v2 = val(m, i2, h.length - 1) * 120e3 / (last.at - h[i2].at), base = val(m, i0, i2) * 120e3 / (h[i2].at - h[i0].at);
    if (!(v2 >= P.floorKRW) || !(base > 0) || v2 / base < P.valX) continue;
    out.push({ m, px, hi, up: +((px / hi - 1) * 100).toFixed(2), v2: Math.round(v2), valX: +(v2 / base).toFixed(1) });
  }
  return out.sort((a, b) => b.valX - a.valX);
}
// 미리 정한 계획: 손절 = (매수가 − 박스 최고) % + 0.35 (박스 최고 바로 아래, 0.5~1.2%) · 목표 = 손절 ×1.7 (sizePlan 과 같은 하한·상한)
export function fastPlan(px, hi, cfg, P = FAST) {
  const rt = roundTripPct(cfg), sp = +Math.min(SCALP.stopMax, Math.max(SCALP.stopMin, (px - hi) / px * 100 + P.stopAdd)).toFixed(2);
  return { stopPct: sp, targetPct: +Math.min(Math.max(sp * SCALP.targetMult, rt * 3), Math.max(SCALP.targetMax, sp * SCALP.targetMult)).toFixed(2) };
}

// ── 그림자 기록 (최근 300건 · 숫자·짧은 ASCII). 채점 뒤: net(비용 뺀 %) · xw(판 이유) · mx(60분 안 최고 %) · nb(일반 길이 15분 안에 삼 1/0) · nbMin · nbPct · live(빠른 길로 실제로 삼)
export const fastLog = () => load('fastLog', []);
export function logFast(e) { save('fastLog', [...fastLog(), e].slice(-FAST.keep)); return e; }
export function fastMark(at, m, o) { const l = fastLog(), e = l.find(x => x.at === at && x.m === m); if (!e) return false; Object.assign(e, o); save('fastLog', l); return true; }
export const fastDue = (now = Date.now(), l = fastLog()) => l.filter(e => e.net == null && !e.x && now - e.at >= FAST.scoreMin * 60e3 && now - e.at <= FAST.scoreMaxMin * 60e3);
const XW = { stop: 's', trailstop: 'ts', target: 't', scalptime: 'c', scalpmax: 'm' };
// 채점: 매도호가(px)에 산 값부터 같은 재시뮬. 산 시각이 든 봉은 산 값~종가로 자름 (⏱·🪝 짝과 같음: 사기 전 저점으로 손절되지 않게)
//  비용: 그 코인 실제 왕복 rtOf(m, sp) 중 매수 쪽 호가 절반은 이미 매도호가로 냄 → 나머지만 (rtPct 는 재시뮬이 뺌) · bias: 👻 유령과 같은 재시뮬 보정
export function scoreFast(e, bars, rtPct, rtOf, bias = 0) {
  const b = nowBars(bars, e.px, e.at), r = simTrade(b, e.px, e.at, { stopPct: e.stopPct, targetPct: e.targetPct, rtPct });
  if (!r) return null;
  const sp = fin(e.sp) ? e.sp : 0, extra = (rtOf ? rtOf(e.m, sp) : rtPct + sp) - sp / 2 - rtPct;
  const after = b.filter(x => barMs(x) + 60e3 > e.at && barMs(x) < e.at + SCALP.maxMin * 60e3).map(x => x.high);
  return { net: +(r.pct - extra - bias).toFixed(3), xw: XW[r.why] || r.why, ...(after.length ? { mx: +((Math.max(...after) / e.px - 1) * 100).toFixed(2) } : {}) };
}
// 일반 길(회의·대기 작전 등)이 이 코인을 신호 뒤 15분 안에 샀나 · 그 결과 (거래 일지 · 아직 들고 있으면 nb 만)
export function fastLink(e, trades = [], positions = [], P = FAST) {
  const win = t => t >= e.at && t <= e.at + P.linkMin * 60e3;
  const tr = trades.find(t => t.market === e.m && t.via !== 'fast' && !t.gone && win(openedOf(t)));
  if (tr) return { nb: 1, nbMin: Math.round((openedOf(tr) - e.at) / 60e3), nbPct: tr.pct };
  const p = positions.find(x => x.market === e.m && x.via !== 'fast' && win(x.openedAt));
  return p ? { nb: 1, nbMin: Math.round((p.openedAt - e.at) / 60e3) } : { nb: 0 };
}

// ── 켜기 시험
//  묶음: 같은 코인 · 그 코인 바로 앞 그림자와 60분 안 → 한 묶음 평균 (이어지면 계속). rows [{ at, m, net }] → [{ t0, n, x }] (시각 순)
export function fastEps(rows, min = FAST.epMin) {
  const open = {}, out = [];
  for (const r of [...rows].sort((a, b) => a.at - b.at)) {
    const c = open[r.m];
    if (c && r.at - c.t < min * 60e3) { c.xs.push(r.net); c.t = r.at; } else out.push(open[r.m] = { t0: r.at, t: r.at, xs: [r.net], m: r.m });
  }
  return out.map(c => ({ t0: c.t0, n: c.xs.length, x: mean(c.xs), m: c.m }));
}
// 시간 칸 통계: 묶음 → H시간 칸 평균(시간 순) → t. 옆 칸끼리 이어진 장 흐름(L칸까지)은 Newey-West(바틀렛)로 분산에 넣음 → 흐름이 길어도 t 가 부풀지 않게
//  돌려줌 { m(칸 수), mean, t, h1, h2(앞·뒤 절반 칸 평균) }
export function blockNW(eps, H = FAST.blockH, L = FAST.nwLag) {
  const b = new Map();
  for (const c of eps) { const k = Math.floor(c.t0 / (H * 3600e3)); if (!b.has(k)) b.set(k, []); b.get(k).push(c.x); }
  const ks = [...b.keys()].sort((x, y) => x - y), ms = ks.map(k => mean(b.get(k))), m = ms.length, r3 = x => +x.toFixed(3);
  if (!m) return { m: 0, mean: null, t: null, h1: null, h2: null };
  const mu = mean(ms), e = ms.map(x => x - mu), h = Math.floor(m / 2);
  let v = e.reduce((s, x) => s + x * x, 0) / m;
  for (let k = 1; k <= L && k < m; k++) { let g = 0; for (let i = k; i < m; i++) if (ks[i] - ks[i - k] <= L) g += e[i] * e[i - k]; v += 2 * (1 - k / (L + 1)) * g / m; }
  v = m > 1 ? Math.max(0, v) * m / (m - 1) : 0;
  const t = m < 2 ? 0 : v > 1e-12 ? Math.max(-99, Math.min(99, mu / Math.sqrt(v / m))) : mu > 1e-9 ? 99 : mu < -1e-9 ? -99 : 0;
  return { m, mean: r3(mu), t: +t.toFixed(2), h1: h ? r3(mean(ms.slice(0, h))) : null, h2: r3(mean(ms.slice(h))) };
}
// 켜기 문턱 t: 확인에 실패한 횟수(f)만큼 올림 (켜기 +1 · 최대 5)
export const onTOf = (f = 0, P = FAST) => Math.min(P.onMax, P.onT + P.onStep * (f || 0));
// 묶음 평균 · 12시간 칸 통계(blockNW) · 통과? (f: 확인 실패 횟수 → 문턱 올림)
export function fastTest(eps, P = FAST, f = 0) {
  const n = eps.length, cm = n ? mean(eps.map(c => c.x)) : null, b = blockNW(eps, P.blockH, P.nwLag), T = +riskCrit(b.m, onTOf(f, P)).toFixed(2); // 📋 v176 전체 기준 (12시간 칸 수로)
  const pass = n >= P.minC && b.m >= P.minM && cm >= P.minMean && b.mean >= P.minMean && b.t >= T && b.h1 > 0 && b.h2 > 0;
  return { n, mean: cm == null ? null : +cm.toFixed(3), m: b.m, bm: b.mean, t: b.t, h1: b.h1, h2: b.h2, onT: T, pass };
}
// 켜진 뒤 유지: 최근 40묶음 평균 > 0 · t ≥ 1
export function fastHold(eps, P = FAST) {
  const xs = eps.slice(-P.holdN).map(c => c.x), m = xs.length ? mean(xs) : null, t = xs.length >= 2 ? tOf(xs) : 0;
  return { n: xs.length, mean: m == null ? null : +m.toFixed(3), t: fin(t) ? +t.toFixed(2) : t, ok: m > 0 && t >= P.holdT };
}
// 확인: 후보가 된 뒤 새 묶음만으로 — 15개↑ · 마지막 새 묶음이 후보 시각에서 96시간↑ (여러 날의 장 흐름에 걸쳐야) → 평균 ≥ +0.05% · 칸 t ≥ 2 (+0.5 × 실패)
//  돌려줌 { n, span(시간), ready, mean, t, ok }
export function fastConf(eps, cand, f = 0, P = FAST) {
  const nw = eps.filter(c => c.t0 > cand), n = nw.length, span = n ? (nw.at(-1).t0 - cand) / 3600e3 : 0, ready = n >= P.confN && span >= P.confH;
  if (!n) return { n, span: 0, ready, mean: null, t: null, ok: false };
  const nm = +mean(nw.map(c => c.x)).toFixed(3), b = blockNW(nw, P.blockH, P.nwLag);
  return { n, span: +span.toFixed(1), ready, mean: nm, t: b.t, need: P.confT + P.confStep * (f || 0), ok: ready && nm >= P.minMean && b.t >= P.confT + P.confStep * (f || 0) };
}
// 상태 한 걸음 (새 채점 뒤에만 부름): st { s: 'sh' 그림자 | 'cand' 확인 중 | 'on', since(이 뒤 기록만), cand(확인 시작 시각), at, f(확인 실패 횟수) }
//  돌려줌 { st, changed?: 'cand' | 'on' | 'fail' | 'off', T?, h?, nw?, nm?, C? }
export function fastStep(st0, rows, now = Date.now(), P = FAST) {
  const st = { s: 'sh', since: 0, ...(st0 || {}) }, sc = rows.filter(r => fin(r.net)), f = st.f || 0, F = f ? { f } : {};
  if (st.s === 'on') {
    const h = fastHold(fastEps(sc), P);
    return h.ok ? { st, h } : { st: { s: 'sh', since: now, at: now, ...F }, changed: 'off', h };
  }
  const eps = fastEps(sc.filter(r => r.at > st.since)), T = fastTest(eps, P, f);
  if (st.s === 'cand') {
    const C = fastConf(eps, st.cand, f, P);
    if (!C.ready) return { st, T, C, nw: C.n };
    return C.ok && T.pass && refOk('fast', { t: C.t, df: C.n - 1, n: C.n, rows: eps.filter(c => c.t0 > st.cand).map(c => ({ m: c.m, at: c.t0, v: c.x })) }, { ko: '⚡ 빠른 돌파', now }) ? { st: { s: 'on', since: st.since, at: now, ...F }, changed: 'on', T, C, nw: C.n, nm: C.mean } : { st: { s: 'sh', since: st.cand, at: now, f: f + 1 }, changed: 'fail', T, C, nw: C.n, nm: C.mean };
  }
  return T.pass ? { st: { s: 'cand', since: st.since, cand: now, at: now, ...F }, changed: 'cand', T } : { st, T };
}
// 지금 상태 (step: 새 채점 뒤 엔진만 true → 상태를 저장). 화면은 step 없이 읽기만
export function fastGate(cfg, now = Date.now(), list = fastLog(), { step = false } = {}) {
  if (cfg?.fastLane === false) return { on: false, s: 'off', why: '⚙에서 꺼짐 (감시 안 함)' };
  if (cfg?.mode === 'hand') return { on: false, s: 'off', why: '직접 주문 모드는 안 씀' };
  const st0 = load('fastSt', {}), rows = list.filter(e => fin(e.net));
  const r = step ? fastStep(st0, rows, now) : { st: { s: 'sh', since: 0, ...st0 } };
  if (step && r.changed) save('fastSt', r.st);
  const st = r.st, f = st.f || 0, eps = fastEps(rows.filter(e => e.at > (st.s === 'on' ? 0 : st.since || 0))), T = r.T || fastTest(eps, FAST, f), h = r.h || (st.s === 'on' ? fastHold(fastEps(rows)) : null);
  const sg = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}%`), C = st.s === 'cand' ? r.C || fastConf(eps, st.cand, f) : null;
  const why = st.s === 'on' ? `최근 ${h.n}묶음 평균 ${sg(h.mean)} · t ${h.t} (평균 > 0 · t ≥ ${FAST.holdT} 인 동안 유지)`
    : st.s === 'cand' ? `그림자 ${T.n}묶음 평균 ${sg(T.mean)} · 12시간 칸 ${T.m}개 t ${T.t} 통과 → 새 신호로 한 번 더 확인 중 (${C.n}/${FAST.confN}묶음 · ${Math.floor(C.span)}/${FAST.confH}시간)`
    : `그림자 ${T.n}/${FAST.minC}묶음 · 평균 ${sg(T.mean)} (≥ +${FAST.minMean}%) · 12시간 칸 ${T.m}/${FAST.minM}개 · t ${T.t ?? '—'}/${T.onT} · 앞 ${sg(T.h1)} · 뒤 ${sg(T.h2)}${f ? ` · 확인 실패 ${f}번이라 문턱을 올림` : ''}`;
  return { on: st.s === 'on', s: st.s, st, T, h, why, changed: r.changed, nm: r.nm };
}
// 카드: 그림자 수 · 묶음 · 평균 · t · 앞뒤 · 채점 대기 · 일반 길 비교 · 실제 빠른 매수 (지금 모드)
//  대기: 아직 채점 안 했고 16시간 안 (그보다 오래된 건 채점 못 함 → 셈에서 뺌 · 엔진이 x 로 닫음)
export function fastStats(list = fastLog(), trades = [], mode = 'dry', now = Date.now()) {
  const sc = list.filter(e => fin(e.net)), av = xs => (xs.length ? +mean(xs).toFixed(2) : null);
  const live = trades.filter(t => t.via === 'fast' && t.mode === mode && !t.gone && fin(t.pct)), nb = sc.filter(e => e.nb && fin(e.nbPct));
  return { n: list.length, sc: sc.length, wait: list.filter(e => e.net == null && !e.x && now - e.at <= FAST.scoreMaxMin * 60e3).length, net: av(sc.map(e => e.net)), win: sc.length ? Math.round(sc.filter(e => e.net > 0).length / sc.length * 100) : null,
    T: fastTest(fastEps(sc)), live: { n: live.length, avg: av(live.map(t => t.pct)) }, nb: { n: nb.length, avg: av(nb.map(e => e.nbPct)), ghost: av(nb.map(e => e.net)) }, buys: list.filter(e => e.live).length };
}
