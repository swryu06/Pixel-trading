// ⏳ 확인 매수 · 🛟 본전 보호 자동 조정 (모두 코드, AI 0원)
//
// ⏳ 확인 매수: ⚡스캘핑 자동 매수 때, 꼭대기 위험(급등 직후 · VWAP보다 많이 위 · 과열)이 있으면 바로 사지 않고
//   최대 3분 동안 1분봉을 봄. 양봉으로 버티면 사고, 결정 가격보다 밀리면 취소. 힘이 확실하면(⭐ · 매수 체결 강함 · 거래대금 몰림) 바로 삼.
//   그림자 채점: "그때 바로 샀다면"과 "확인 매수 결과"를 같은 규칙(손절·목표·60분)으로 1분봉에 돌려 비교.
//   15건 넘게 채점됐는데 확인 매수가 평균적으로 손해면 3일 쉼 (바로 사기로 돌아감).
//
// 🛟 본전 보호: 지금은 손절 폭만큼(1R) 오르면 손절선을 본전으로 올림. 끝난 거래마다 1분봉으로
//   0.5R·0.6R·0.7R·0.8R·1R 에 올렸다면 결과가 어땠을지 계산해서, 평균 수익이 가장 좋은 값을 씀 (15건부터, 0.03%p 넘게 나을 때만).
//   재시뮬은 실제 매도 규칙 그대로 (backtest.simTrade: 20분 점검 · 점검 뒤 추적 손절 · 손절 아래 시가 포함). 예전 방식(손절·목표·본전만) 기록은 안 섞음
import { refOk, refLive, refWhy, coinOfKey, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, isEvidenceTeam } from './store.js';
import { SCALP } from './sim.js';
import { simTrade } from './backtest.js';
import { beLevel } from './journal.js';
import { trades, measureStats, MEAS } from './journal.js'; // 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기
import { ghosts, SPR_GHOST } from './autopsy.js';
import { AUT } from './autopsy.js'; // 🪝 추격 매수 대기 채점: 부검 눌림과 같은 체결 기준(dipThru)
import { preds } from './journal.js'; // 🪝 회의 후보 기록(점수판 xr)으로 전제 확인
import { chaseWhy } from './meetgate.js';
import { riskChecks } from './codecrew.js';

export const CONFIRM = { maxMin: 3, everySec: 10, cancelR: 0.5, cancelMin: 0.3, goPct: 0.3, minN: 15, recent: 30, offDays: 3, scoreMin: 65, scoreMaxMin: 16 * 60, keep: 200 };
export const BE = { rs: [0.5, 0.6, 0.7, 0.8, 1], minN: 15, minGain: 0.03, recent: 60, maxAgeMin: 16 * 60, m: 2 }; // m: 재시뮬 방식 (2 = 실제 매도 규칙 그대로)
// 과거 1분봉 요청용 시각 (빗썸 'to' 는 한국 시간): 폰이 꺼져 있다 켜져도 그 시각 근처 봉을 받음
export const kstTo = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

// 꼭대기 위험이 있나 · 힘이 확실한가
export function needConfirm(pick, { strong = false, sit = [] } = {}) {
  const risky = sit.filter(s => ['surge', 'far_vwap', 'overheat'].includes(s));
  if (!risky.length) return null;
  const sf = pick?.sf || {}, tape = pick?.tape || {};
  const sure = strong ? '⭐ 압도적 점수' : tape.buyPct >= 65 ? `시장가 매수 체결 ${tape.buyPct}%` : sf.value5mVsAvg >= 2 ? `거래대금 평소의 ${sf.value5mVsAvg}배` : '';
  return sure ? { skip: sure, risky } : { risky };
}

// 1분봉(오래된 것부터, t: 'YYYY-MM-DDTHH:mm:ss' 한국 시간)으로 확인 판단. 돌려줌: 'buy' | 'cancel' | '' (계속 봄)
export const barMs = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export function confirmStep(c, bars, price, now = Date.now()) {
  const cancelAt = c.px0 * (1 - c.cancelPct / 100);
  if (price <= cancelAt) return { act: 'cancel', why: `결정 가격보다 ${(100 - price / c.px0 * 100).toFixed(2)}% 밀림` };
  if (price >= c.px0 * (1 + CONFIRM.goPct / 100)) return { act: 'buy', why: `밀리지 않고 +${((price / c.px0 - 1) * 100).toFixed(2)}% 더 감` };
  // 확인 시작 뒤 시작해서 다 끝난 1분봉 중 양봉이 있고, 그 봉 저점이 확인 중 최저점보다 높거나 같으면 (저점을 안 깸)
  const done = (bars || []).filter(b => barMs(b) >= c.since - 60e3 && barMs(b) + 60e3 <= now);
  const low = Math.min(c.px0, ...done.map(b => b.low));
  const green = done.find(b => b.close > b.open && b.low <= b.close && b.low >= low && b.close >= c.px0 * (1 - c.cancelPct / 200));
  if (green && price >= green.open) return { act: 'buy', why: '1분봉 양봉으로 버팀' };
  if (now - c.since >= CONFIRM.maxMin * 60e3) return price >= c.px0 ? { act: 'buy', why: `${CONFIRM.maxMin}분 동안 결정 가격을 지킴` } : { act: 'cancel', why: `${CONFIRM.maxMin}분 동안 힘이 안 붙음` };
  return { act: '' };
}

// 같은 규칙으로 결과 계산 (손절 먼저 · 목표 · 본전 보호 beR · 최대 60분). % (비용 뺀 값)
export function simExit(bars, entry, startMs, stopPct, targetPct, rtPct, beR = 1, maxBars = SCALP.maxMin) {
  if (!entry) return null;
  let stop = entry * (1 - stopPct / 100);
  const target = entry * (1 + targetPct / 100), be = entry * (1 + rtPct / 100), beAt = beR == null ? Infinity : entry * (1 + beR * stopPct / 100);
  const xs = (bars || []).filter(b => barMs(b) + 60e3 > startMs).slice(0, maxBars);
  if (!xs.length) return null;
  const out = px => +((px / entry - 1) * 100 - rtPct).toFixed(3);
  for (const b of xs) {
    if (b.low <= stop) return out(stop);
    if (b.high >= target) return out(target);
    if (b.high >= beAt && stop < be) stop = be;
  }
  return out(xs.at(-1).close);
}

// ── ⏳ 확인 매수 기록
export const confirmLog = () => load('confirmLog', []);
export function logConfirm(e) { save('confirmLog', [...confirmLog(), e].slice(-CONFIRM.keep)); }
export const confirmDue = (now = Date.now()) => confirmLog().filter(e => e.diff == null && e.outcome && now - e.at >= CONFIRM.scoreMin * 60e3 && now - e.at <= CONFIRM.scoreMaxMin * 60e3);
// 1분봉으로 채점 (결정 시각부터 60분+). 16시간 넘게 못 하면 버림
export function scoreConfirm(e, bars, rtPct) {
  const now1 = simExit(bars, e.px0, e.at, e.stopPct, e.targetPct, rtPct);
  const mine = e.outcome === 'buy' ? simExit(bars, e.buyPx, e.buyAt, e.stopPct, e.targetPct, rtPct) : 0;
  if (now1 == null || mine == null) return null;
  return { now: now1, mine, diff: +(mine - now1).toFixed(3) };
}
export function saveConfirmScore(at, m, r) {
  const list = confirmLog();
  const e = list.find(x => x.at === at && x.m === m);
  if (e) { if (r) Object.assign(e, r); else e.diff = 'x'; save('confirmLog', list.filter(x => x.diff !== 'x')); }
}
export function confirmStats(list = confirmLog()) {
  const done = list.filter(e => typeof e.diff === 'number');
  const avg = xs => xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(2) : null;
  const buys = done.filter(e => e.outcome === 'buy'), cancels = done.filter(e => e.outcome === 'cancel');
  return { n: done.length, mine: avg(done.map(e => e.mine)), now: avg(done.map(e => e.now)), diff: avg(done.map(e => e.diff)),
    buys: buys.length, cancels: cancels.length, cancelSaved: cancels.filter(e => e.now < 0).length, skipped: list.filter(e => e.outcome === 'skip').length, wait: list.filter(e => e.diff == null && e.outcome !== 'skip').length };
}
// 확인 매수를 쉬나? (최근 30건 평균이 바로 사기보다 손해면 3일)
export function confirmOff(now = Date.now()) {
  const st = load('confirmOff', {});
  if (st.until > now) return st;
  const done = confirmLog().filter(e => typeof e.diff === 'number' && e.at > (st.reset || 0)).slice(-CONFIRM.recent);
  if (st.until) { save('confirmOff', { reset: st.until }); return null; }
  if (done.length < CONFIRM.minN) return null;
  const d = done.reduce((s, e) => s + e.diff, 0) / done.length;
  if (d >= 0) return null;
  const off = { until: now + CONFIRM.offDays * 86400e3, why: `최근 ${done.length}번 확인 매수가 바로 사기보다 평균 ${d.toFixed(2)}%p 손해` };
  save('confirmOff', off);
  return off;
}

// ── 📏 호가 차이 ÷ 손절 폭 막기 (⚙ sprSkip, AI 0원)
//  매수는 매도호가에 체결 · 손절은 다음 체결가로 판단 → 사자마자 호가 차이만큼 손절에 가까움 (실제 여유 = 손절 − 호가 차이)
//  켜는 조건(0일): 📏 카드 '0.25 넘음' 줄 10건 이상 · 평균이 '0.1 미만' 줄(10건 이상)보다 나쁨. 켜지면 기준 넘는 후보는 회의 전·매수 직전에 안 삼 (👻 유령)
//  자동 조정: 기준을 바꾼 뒤 채점된 유령(실제 호가 차이 비용) 20건부터 최근 30건 평균 ≥ 0 이거나 승률 ≥ 산 거래 승률이면 기준 +0.1 (0.5 = 끔)
//   산 거래 중 0.1~기준 구간이 0.1 미만 구간보다 확실히 나쁘면(t ≤ −1.5, 각 10건 이상) 기준 −0.1 (최소 0.15)
export const SPR = { cut: 0.25, min: 0.15, max: 0.5, step: 0.1, minN: 10, ghostN: 20, recent: 30, lowT: -1.5 };
const spFin = Number.isFinite, spMean = xs => xs.reduce((s, x) => s + x, 0) / xs.length, spWin = xs => Math.round(xs.filter(x => x > 0).length / xs.length * 100);
// 두 묶음 평균 차이 ÷ 표준오차 (Welch). 2건 미만이면 0
export function welchT(a, b) {
  if (a.length < 2 || b.length < 2) return 0;
  const v = (xs, m) => xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1), ma = spMean(a), mb = spMean(b), se = Math.sqrt(v(a, ma) / a.length + v(b, mb) / b.length);
  return se > 0 ? (ma - mb) / se : ma < mb ? -Infinity : ma > mb ? Infinity : 0;
}
const spMode = m => (m === 'live' ? 'live' : 'dry');
// 지금 켜졌나 · 기준 (판단할 때 상태를 저장). ts: 거래 일지 · gs: 📏 유령
export function sprGate(cfg, now = Date.now(), { ts = trades(), gs = ghosts(SPR_GHOST) } = {}) {
  const base = { on: false, cut: SPR.cut };
  if (cfg?.sprSkip === false) return { ...base, why: '⚙에서 꺼짐' };
  if (cfg?.mode === 'hand') return { ...base, why: '직접 주문 모드는 안 씀' };
  if (cfg?.autopsy === false) return { ...base, why: '🔬 부검이 꺼져 유령 채점이 안 돼 안 씀' };
  const m = spMode(cfg.mode), all = load('sprGate', {}), mine = ts.filter(t => t.mode === m && !t.gone && spFin(t.pct));
  let st = all[m];
  if (!st) {
    const [lo, , hi] = measureStats(m, mine).sp;
    if (!(hi.n >= SPR.minN && lo.n >= SPR.minN && hi.avg < lo.avg)) return { ...base, why: `📏 '0.25 넘음' ${hi.n}건(${hi.avg ?? '—'}%) · '0.1 미만' ${lo.n}건(${lo.avg ?? '—'}%): 각 ${SPR.minN}건 넘고 더 나빠야 켬` };
    st = all[m] = { cut: SPR.cut, at: now, why: `📏 '0.25 넘음' ${hi.n}건 평균 ${hi.avg}% < '0.1 미만' ${lo.avg}%` };
    save('sprGate', all);
  }
  const step = (d, why) => { st = all[m] = { cut: +Math.min(SPR.max, Math.max(SPR.min, st.cut + d)).toFixed(2), at: now, why }; save('sprGate', all); };
  // 회의 전 점검(pre) 유령은 뺌: AI가 사자고 한 적 없는 후보라 산 거래(AI가 고름)와 견주면 늘 나빠 보여 기준이 영영 안 올라감 → 4번에 1번 회의로 보낸 것(매수 직전에 막힘)만
  const gx = gs.filter(g => g.type === 'spr' && !g.pre && spMode(g.mode) === m && g.at > st.at && spFin(g.pct)).slice(-SPR.recent), gp = gx.map(g => g.pct);
  const g = gx.length ? { gN: gx.length, gAvg: +spMean(gp).toFixed(2), gWin: spWin(gp) } : { gN: 0 };
  if (gx.length >= SPR.ghostN && st.cut < SPR.max) {
    const k0 = mine.filter(t => Date.parse(t.at) > st.at).slice(-SPR.recent), kept = (k0.length >= SPR.minN ? k0 : mine.slice(-SPR.recent)).map(t => t.pct), kw = kept.length ? spWin(kept) : null;
    if (g.gAvg >= 0 || (kw != null && g.gWin >= kw)) step(SPR.step, `막힌 ${gx.length}건 샀다면 평균 ${g.gAvg}% · 승률 ${g.gWin}% (산 거래 ${kw ?? '—'}%) → 기준 올림`);
  } else if (st.cut > SPR.min) {
    const after = mine.filter(t => Date.parse(t.at) > st.at && spFin(t.spR)), [a] = MEAS.spCut;
    const lo = after.filter(t => t.spR < a).map(t => t.pct), mid = after.filter(t => t.spR >= a && t.spR <= st.cut).map(t => t.pct), tt = welchT(mid, lo);
    if (lo.length >= SPR.minN && mid.length >= SPR.minN && tt <= SPR.lowT) step(-SPR.step, `산 거래 호가÷손절 ${a}~${st.cut} ${mid.length}건이 ${a} 미만보다 나쁨 (t ${tt.toFixed(1)}) → 기준 내림`);
  }
  return { on: st.cut < SPR.max, cut: st.cut, at: st.at, why: st.why, ...g };
}

// ── ⏱ 회의 중 오른 코인 기다리기 (⚙ driftWait, AI 0원)
//  ⚡스캘핑: 회의가 본 가격보다 손절 폭의 0.3배 넘게 올랐거나, 오른 만큼 더하면 추격 점검(🚪 회의 문턱 · 꼭대기 추격)에 새로 걸리면
//  쫓아 사지 않고 회의 가격으로 돌아오면 삼 (결재받은 대기 작전). 켜는 조건(0일): 📏 카드 '많이 올라서 삼' 줄이 '비슷' 줄보다 나쁨 (각 10건 이상)
//  짝 채점: 기다릴 때마다 '그때 오른 값에 바로 샀다면' vs '기다린 결과(샀으면 그 값 · 못 샀으면 0)' — 같은 손절·목표·실제 호가 비용으로 65분 뒤 1분봉
//  15건부터 최근 30건 평균(기다림 − 바로)이 마이너스면 3일 쉼 (예전처럼 오른 값에 삼)
export const DRIFT = { minN: 15, recent: 30, offDays: 3, scoreMin: 65, scoreMaxMin: 16 * 60, keep: 120 };
// 오른 만큼(move%) 더한 시세로 추격 점검을 다시. 돌려줌: { move, sp(계획 손절 %), R, why } | null
export function driftCheck(pick, plan, px, K) {
  const p0 = pick?.ticker?.price, s = plan?.stop_price;
  if (!(p0 > 0 && px > p0 && s > 0 && s < p0)) return null;
  const move = +((px / p0 - 1) * 100).toFixed(3), sp = +Math.min(SCALP.stopMax, Math.max(SCALP.stopMin, (1 - s / p0) * 100)).toFixed(2), R = +(move / sp).toFixed(2), out = { move, sp, R };
  if (R > MEAS.driftCut) return { ...out, why: `손절 폭 ${sp}%의 ${R}배` };
  const sf = pick.sf; if (!sf) return null;
  const sh = v => (v == null ? v : +(v + move).toFixed(2)), p2 = { ...pick, sf: { ...sf, ret30m: sh(sf.ret30m), vsVwap60mPct: sh(sf.vsVwap60mPct), ret5m: sh(sf.ret5m), ret15m: sh(sf.ret15m) } };
  const c1 = chaseWhy(p2);
  if (c1 && !chaseWhy(pick)) return { ...out, why: `오른 만큼 더하면 ${c1}` };
  const top = q => !!riskChecks(q, true, {}, K).find(r => r.code === 'chasing_top')?.on;
  if (top(p2) && !top(pick)) return { ...out, why: '오른 만큼 더하면 꼭대기 추격' };
  return null;
}
export const driftLog = () => load('driftLog', []);
export function logDrift(e) { save('driftLog', [...driftLog(), e].slice(-DRIFT.keep)); }
// 기다린 작전이 샀음 (id: 작전 dw) → 그 시각·시세
export function driftFill(id, at, px) { const l = driftLog(), e = l.find(x => x.id === id); if (!e || e.buyAt || !(px > 0)) return false; e.buyAt = at; e.buyPx = px; save('driftLog', l); return true; }
export const driftDue = (now = Date.now()) => driftLog().filter(e => e.diff == null && now - e.at >= DRIFT.scoreMin * 60e3 && now - (e.buyAt || e.at) >= DRIFT.scoreMin * 60e3 && now - e.at <= DRIFT.scoreMaxMin * 60e3);
// 같은 재시뮬(실제 매도 규칙) · 같은 손절·목표. 비용은 기록 때 그 코인 실제 왕복(rt) — 재시뮬 본전선은 예전 선(rtPct) 그대로
//  bias: 재시뮬이 실제보다 좋게 나오는 만큼 (👻 유령과 같은 보정 · 부검 기록이 없으면 0). 두 쪽 다 재시뮬이라 둘 다 뺌 — 못 산 쪽(0)은 재시뮬이 아니라 안 뺌
// '바로 샀다면' 쪽: 산 시각(at)이 들어 있는 1분봉의 고가·저가는 사기 전일 수 있음 (추격 매수는 바로 앞이 급등 → 그 봉 저점이 손절 아래면 바로 산 쪽만 손절로 셈)
//  → 그 봉은 시가 = 산 값, 고가·저가 = 산 값과 종가 사이로 자름 (기다린 쪽 체결 봉을 자르는 것과 같은 방식). 봉이 at 에 딱 시작하면 그대로
export const nowBars = (bars, px0, at) => (bars || []).map(b => { const t = barMs(b); return t < at && at < t + 60e3 ? { ...b, open: px0, high: Math.max(px0, b.close), low: Math.min(px0, b.close) } : b; });
export function scoreDrift(e, bars, rtPct, bias = 0) {
  const x = (px, at, bs = bars) => { const r = simTrade(bs, px, at, { stopPct: e.stopPct, targetPct: e.targetPct, rtPct }); return r ? +(r.pct - ((e.rt ?? rtPct) - rtPct) - bias).toFixed(3) : null; };
  const now1 = x(e.px, e.at, nowBars(bars, e.px, e.at)), mine = e.buyAt ? x(e.buyPx, e.buyAt) : 0;
  if (now1 == null || mine == null) return null;
  return { now: now1, mine, diff: +(mine - now1).toFixed(3) };
}
export function saveDriftScore(at, m, r) {
  const list = driftLog(), e = list.find(x => x.at === at && x.m === m);
  if (e) { if (r) Object.assign(e, r); else e.diff = 'x'; save('driftLog', list.filter(x => x.diff !== 'x')); }
}
// 🪝 추격 대기와 합쳐 더 낮은 값에서 기다린 것(ch)은 ⏱ 판단·표에서 뺌 (그 대기는 🪝 짝이 잼 · ⏱ 은 회의 가격 대기만)
export function driftStats(list = driftLog()) {
  const done = list.filter(e => typeof e.diff === 'number' && !e.ch), av = xs => (xs.length ? +spMean(xs).toFixed(2) : null);
  return { n: done.length, mine: av(done.map(e => e.mine)), now: av(done.map(e => e.now)), diff: av(done.map(e => e.diff)), buys: done.filter(e => e.buyAt).length, wait: list.filter(e => e.diff == null).length };
}
// 기다리기를 쉬나? (최근 30건 평균이 바로 사기보다 손해면 3일)
export function driftOff(now = Date.now(), list = driftLog()) {
  const st = load('driftOff', {});
  if (st.until > now) return st;
  if (st.until) { save('driftOff', { reset: st.until }); return null; }
  const done = list.filter(e => typeof e.diff === 'number' && !e.ch && e.at > (st.reset || 0)).slice(-DRIFT.recent);
  if (done.length < DRIFT.minN) return null;
  const d = spMean(done.map(e => e.diff));
  if (d >= 0) return null;
  const off = { until: now + DRIFT.offDays * 86400e3, why: `최근 ${done.length}번 기다린 결과가 바로 사기보다 평균 ${d.toFixed(2)}%p 손해` };
  save('driftOff', off);
  return off;
}
export function driftGate(cfg, now = Date.now(), ts = trades()) {
  if (cfg?.driftWait === false) return { on: false, why: '⚙에서 꺼짐' };
  if (cfg?.waitEntry === false) return { on: false, why: '⚙ 눌림 대기가 꺼져 있음' };
  if (cfg?.mode === 'hand') return { on: false, why: '직접 주문 모드는 안 씀' };
  const m = spMode(cfg.mode), all = load('driftGate', {});
  if (!all[m]) {
    const [, mid, up] = measureStats(m, ts).drift;
    if (!(up.n >= MEAS.minN && mid.n >= MEAS.minN && up.avg < mid.avg)) return { on: false, why: `📏 '많이 올라서 삼' ${up.n}건(${up.avg ?? '—'}%) · '비슷' ${mid.n}건(${mid.avg ?? '—'}%): 각 ${MEAS.minN}건 넘고 더 나빠야 켬` };
    all[m] = { at: now, why: `📏 '많이 올라서 삼' ${up.n}건 평균 ${up.avg}% < '비슷' ${mid.avg}%` };
    save('driftGate', all);
  }
  const off = driftOff(now);
  return off ? { on: false, off, why: off.why } : { on: true, why: all[m].why };
}

// ── 🛟 본전 보호 자동 조정
export const beSims = () => load('beSim', {});
// 거래 하나를 0.5R~1R 로 다시 돌림 (60분치 봉이 있어야 함: 엔진은 산 뒤 62분부터 부름)
//  o (🛟 BE+ 켬일 때만, 없으면 예전과 똑같음): { ov: 손절류 매도가 설정 미끄러짐보다 더 밀린 %, bl: BE+ 본전선 % }
//   ov 는 0.5R~1R 칸에도 넣음 (선에서 딱 팔린다고 치면 본전 정리가 0.000 으로 보여 이른 본전을 고름)
//   bl 이 왕복 비용보다 높으면 그 거래의 본전 시점(beR)으로 지금 선(cur) vs BE+ 선(plus) 짝도 남김 (같은 ov)
//   짝은 o.slip(설정 미끄러짐)을 한 번 되돌림: 산 값이 이미 실제 체결가라 재시뮬은 사는 쪽 미끄러짐을 두 번 뺌 →
//   그대로면 BE+ 본전 정리(실제 +0.03%)가 재시뮬에선 늘 −0.02%라 '이긴 거래'로 안 셈 (평균 차이는 그대로)
export function beSimFor(t, bars, rtPct, o = {}) {
  const start = Date.parse(t.opened);
  if (!start || !t.stopPct0 || !t.targetPct0) return null;
  const out = { m: BE.m }, p = { stopPct: t.stopPct0, targetPct: t.targetPct0, rtPct, ...(o.ov > 0 ? { ov: o.ov } : {}) };
  for (const r of BE.rs) { const v = simTrade(bars, t.entry, start, { ...p, beR: r }); if (!v) return null; out[r] = v.pct; }
  if (o.bl > rtPct + 1e-6) {
    const r = t.beR ?? 1, c = out[r] ?? simTrade(bars, t.entry, start, { ...p, beR: r })?.pct, q = simTrade(bars, t.entry, start, { ...p, beR: r, beLvl: o.bl });
    const sl = o.slip > 0 ? o.slip : 0;
    if (Number.isFinite(c) && q) Object.assign(out, { cur: +(c + sl).toFixed(3), plus: +(q.pct + sl).toFixed(3), bl: o.bl, ...(o.ov > 0 ? { ov: o.ov } : {}) });
  }
  return out;
}
export const beDone = v => v === 'x' || v?.m === BE.m; // 이미 계산함 (예전 방식 기록은 16시간 안이면 다시)
export function saveBeSim(key, v) { const m = beSims(); m[key] = v; const ks = Object.keys(m).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 300))) delete m[k]; save('beSim', m); }
// o.hold (🛟 BE+ 켬): 예전 시험(전체 평균이 1R보다 +minGain)을 통과한 시점만, 앞 2/3로 골라도 같은 시점(+minGain)이고 최근 1/3에서도 1R보다 못하지 않을 때 씀
//  (예전 시험에 더하는 조건 → 예전보다 느슨해지는 일은 없음 · 한쪽 운 방지)
export function beTune(m = beSims(), o = {}) {
  const vs = Object.entries(m).sort(([a], [b]) => a < b ? -1 : 1).map(([, v]) => v).filter(v => v?.m === BE.m).slice(-BE.recent);
  const rowsOf = xs => BE.rs.map(r => ({ r, avg: +(xs.reduce((s, v) => s + v[r], 0) / (xs.length || 1)).toFixed(3), win: xs.length ? Math.round(xs.filter(v => v[r] > 0).length / xs.length * 100) : null }));
  const rows = rowsOf(vs);
  if (vs.length < BE.minN) return { r: 1, n: vs.length, rows, why: `채점 ${vs.length}/${BE.minN}건` };
  const base = rows.find(x => x.r === 1), best = rows.reduce((a, b) => b.avg > a.avg ? b : a);
  if (best.r === 1 || best.avg - base.avg < BE.minGain) return { r: 1, n: vs.length, rows, why: '1R(지금 방식)이 가장 나음' };
  const why = `${best.r}R이 1R보다 평균 ${(best.avg - base.avg).toFixed(2)}%p 나음`;
  if (!o.hold) return { r: best.r, n: vs.length, rows, why };
  const [ra, rb] = beSplit3(vs).map(rowsOf), g = (rs, r) => +(rs.find(x => x.r === r).avg - rs.find(x => x.r === 1).avg).toFixed(3);
  const bestA = ra.reduce((a, b) => b.avg > a.avg ? b : a);
  if (bestA.r !== best.r || g(ra, best.r) < BE.minGain) return { r: 1, n: vs.length, rows, why: `${best.r}R이 전체로는 낫지만 앞 2/3만 보면 아니라 1R` };
  if (g(rb, best.r) < 0) return { r: 1, n: vs.length, rows, why: `${best.r}R이 앞 2/3엔 낫지만 최근 1/3엔 1R보다 못해 1R` };
  return { r: best.r, n: vs.length, rows, why: `${why} (앞 2/3 +${g(ra, best.r).toFixed(2)}%p · 최근 1/3 +${g(rb, best.r).toFixed(2)}%p)` };
}
// 🧮 v228.92 증명 심판: 1R 이 아닌 시점으로 옮길 때만 봄 (근거: 그 시점 − 1R 짝 · 코인은 beSim 열쇠) · 보류면 1R (예전) · 1R 로 돌아가는 것은 안 막음
const beRowsOf = (r, m = beSims()) => Object.entries(m).sort(([a], [b]) => (a < b ? -1 : 1)).filter(([, v]) => v?.m === BE.m).slice(-BE.recent).filter(([, v]) => Number.isFinite(v[r]) && Number.isFinite(v[1])).map(([k, v]) => ({ m: coinOfKey(k), at: Date.parse(k.replace(/KRW-[A-Z0-9]+$/, '')) || 0, v: v[r] - v[1] })); // 열쇠 = 코인|시각 (🛟 BE+ 와 같은 거래면 같은 열쇠 → 겹침 셈)
export const beTuneFor = cfg => { const b = beTune(undefined, { hold: true }), live = refLive('beTune', b.r !== 1, () => ({ rows: beRowsOf(b.r) }), { ko: '🛟 본전 보호 시점' }); return b.r === 1 || live ? b : { ...b, r: 1, why: `${RF_SAY} · ${b.why}` }; }; // 🔧 1R 그대로면 심판 말 안 붙임 · ✋ v228.x 검토: BE+ 를 꺼도 앞 2/3·최근 1/3 확인은 그대로 (BE+ 끔이 본전 시점 고르기를 느슨하게 하지 않게)

// ── 🛟 BE+ 정직한 본전선 관문 (⚙ bePlus). 끄거나 관문이 닫히면 새 포지션은 예전 선(왕복 비용)
//  그림자: 끝난 거래마다 cur(지금 선) · plus(BE+ 선) 짝을 1분봉으로 (beSimFor). 15건부터, 앞 2/3 · 최근 1/3 둘 다
//   평균(plus − cur) ≥ 0 (수익 안 줄어듦) 이고 plus 승률 > cur 승률일 때 켬. 켠 뒤엔 새 짝마다 전체(최근 60건)로 다시 봄:
//   수익이 확실히 줄었거나(평균 < 0 · 짝 t ≤ −1) 승률이 안 오르면 끔 (켜고 끄는 문턱을 달리해 효과가 0 근처일 때 자꾸 바뀌지 않게)
//  실전 확인: BE+ 로 '본전 손절'(be:1)된 거래 최근 15번 중간값이 0 이하면(절반 넘게 손실) 3일 예전 선, 그 뒤엔 새로 셈
//   (선을 밀림 '중간값'으로 정하니 같은 중간값으로 봄. 평균은 큰 밀림 몇 번에 끌려 BE+ 가 예전 선보다 나을 때도 자꾸 꺼짐)
export const BEP = { minN: 15, recent: 60, liveN: 15, offDays: 3, offT: -1 };
// 🧪 v228.92 표본 더 빨리: 짝 채점(⏳ 확인 매수 · ⏱ 회의 중 오른 코인 · 🪝 추격 · 🛟 본전 보호 재시뮬)을 5분마다 3건 → 5건씩
//  같은 거래·같은 1분봉으로 짝을 만드는 건 그대로 (기록·기준·증명 안 바뀜) · 거래가 몰린 때 밀린 것만 빨리 채점
export const PAIR_GRADE = Object.freeze({ perRun: 5, was: 3 });
const beSplit3 = xs => { const cut = Math.round(xs.length * 2 / 3); return [xs.slice(0, cut), xs.slice(cut)]; };
const bePairStat = ps => { const n = ps.length, k = n || 1, wc = ps.filter(v => v.cur > 0).length, wp = ps.filter(v => v.plus > 0).length;
  return { n, d: +(ps.reduce((s, v) => s + v.plus - v.cur, 0) / k).toFixed(4), wc, wp, winC: Math.round(wc / k * 100), winP: Math.round(wp / k * 100) }; };
// 짝 차이(plus − cur)의 t (흩어짐이 0이면 ±99)
const bePairT = ps => { const n = ps.length; if (n < 2) return 0; const ds = ps.map(v => v.plus - v.cur), m = ds.reduce((s, x) => s + x, 0) / n, se = Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) / n);
  return se > 1e-9 ? +Math.max(-99, Math.min(99, m / se)).toFixed(2) : m < -1e-9 ? -99 : m > 1e-9 ? 99 : 0; };
const beMed = xs => { const a = [...xs].sort((x, y) => x - y), n = a.length; return n ? +((a[(n - 1) >> 1] + a[n >> 1]) / 2).toFixed(3) : null; };
export const bePlusPairs = (m = beSims()) => Object.entries(m).sort(([a], [b]) => a < b ? -1 : 1).map(([, v]) => v).filter(v => v?.m === BE.m && Number.isFinite(v.cur) && Number.isFinite(v.plus)).slice(-BEP.recent);
export function bePlusGate(cfg, list = [], m = beSims(), now = Date.now()) {
  const ps = bePlusPairs(m), base = { on: false, n: ps.length, all: bePairStat(ps) };
  const shut = () => { if (load('bePlusSt', {}).on) save('bePlusSt', {}); };
  if (cfg?.bePlus === false) { shut(); return { ...base, why: '⚙에서 꺼짐' }; }
  let st = load('bePlusOff', {});
  if (st.until > now) return { ...base, off: st, why: st.why };
  if (st.until) { st = { reset: st.until }; save('bePlusOff', st); }
  const live = (list || []).filter(t => t.mode === cfg?.mode && t.be && t.bl > 0 && Number.isFinite(t.pct) && Date.parse(t.at) > (st.reset || 0)).slice(-BEP.liveN), lp = live.map(t => t.pct);
  const lv = { liveN: live.length, liveAvg: live.length ? +(lp.reduce((s, x) => s + x, 0) / live.length).toFixed(3) : null, liveMed: beMed(lp) };
  if (live.length >= BEP.liveN && !(lv.liveMed > 0)) {
    const off = { until: now + BEP.offDays * 86400e3, why: `BE+ 본전 손절 ${live.length}번 중간값 ${lv.liveMed}%(절반 넘게 손실)라 ${BEP.offDays}일 예전 선` };
    save('bePlusOff', off); shut(); return { ...base, ...lv, off, why: off.why };
  }
  if (ps.length < BEP.minN) { shut(); return { ...base, ...lv, why: `그림자 ${ps.length}/${BEP.minN}건` }; }
  const [a, b] = beSplit3(ps).map(bePairStat), t = bePairT(ps), A = base.all;
  if (load('bePlusSt', {}).on) { // 켜져 있음: 전체로 확실히 나빠졌을 때만 끔
    const harm = A.d < 0 && t <= BEP.offT, noWin = !(A.wp > A.wc);
    if (!harm && !noWin) return { ...base, on: true, ...lv, a, b, t, why: `그림자 ${ps.length}건 승률 ${A.winC}→${A.winP}% · 수익 차 ${A.d >= 0 ? '+' : ''}${A.d}%p (켜짐 유지)` };
    shut();
    return { ...base, ...lv, a, b, t, why: harm ? `그림자 ${ps.length}건에서 BE+ 수익이 줄어 (평균 ${A.d}%p · t ${t}) 예전 선` : `그림자 ${ps.length}건에서 BE+ 승률이 안 올라 예전 선` };
  }
  const ok = s => s.d >= 0 && s.wp > s.wc, bad = !ok(a) ? a : !ok(b) ? b : null;
  if (bad) return { ...base, ...lv, a, b, t, why: `${bad === a ? '앞 2/3' : '최근 1/3'}에서 BE+ ${bad.d < 0 ? `수익 ${bad.d}%p 줄어` : '승률이 안 올라'} 예전 선` };
  if (!refOk('bePlus', () => ({ rows: Object.entries(m).filter(([, v]) => v?.m === BE.m && Number.isFinite(v.cur) && Number.isFinite(v.plus)).sort(([x], [y]) => (x < y ? -1 : 1)).slice(-BEP.recent).map(([k, v]) => ({ m: coinOfKey(k), at: Date.parse(k.replace(/KRW-[A-Z0-9]+$/, '')) || 0, v: v.plus - v.cur })) }), { ko: '🛟 BE+ 본전선', now })) return { ...base, ...lv, a, b, t, why: refWhy('bePlus') || RF_SAY }; // 🧮 v228.92 심판 보류 → 예전 선 (다음에 다시)
  save('bePlusSt', { on: 1, at: now });
  return { ...base, on: true, ...lv, a, b, t, why: `그림자 ${ps.length}건 앞 2/3·최근 1/3 모두 승률↑ 수익 같거나↑` };
}
// 새 ⚡스캘핑 포지션의 본전선: 관문이 열렸고 BE+ 선이 왕복 비용보다 높을 때만 { beLvl } (아니면 {} = 예전 그대로)
export function bePlusPos(cfg, list, g = bePlusGate(cfg, list)) {
  if (!g.on) return {};
  const bl = beLevel(cfg, list), rt = (cfg.feePct + cfg.slippagePct) * 2;
  return bl > rt + 1e-6 ? { beLvl: bl } : {};
}

// ── 🪝 추격 매수 → 눌림 대기 (⚙ chaseWait, AI 0원)
//  ⚡스캘핑 자동 매수 때 급등(30분 +1%↑) · 1시간 평균가보다 0.8%↑ · RSI 68↑ 태그가 있으면 바로 안 사고 손절 폭의 f배 아래(0.15~0.8%)에서 5분 기다림
//   (⭐·체결 강함·거래대금 몰림도 예외 없음 — 그 이유는 짝에 기록만). 안 오면 안 삼
//  켜는 근거(하나라도): 회의 후보 기록(점수판 '규칙대로 팔았으면' xr)에서 추격 후보가 나머지보다 확실히 나쁨 (각 30건↑ · t ≤ −2 · 앞뒤 절반 모두) · 짝 15건↑
//   · 그다음 산 거래에서 추격 태그가 나머지보다 확실히 나쁨 (각 10건↑ · t ≤ −2 · 앞뒤 절반 모두). 근거가 없으면 예전 그대로
//  끔: 후보 기록에서 추격 후보가 안 나쁨(전제 틀림) · 짝(바로 샀다면 vs 깊이 0.25·0.5·0.75배로 기다렸다면, 못 사면 0) 최근 30건에서
//   가장 나은 깊이도 손해면 3일 쉼. 꺼져 있거나 쉬는 동안엔 예전 그대로(⏳ 확인 매수 켬이면 그것, 아니면 바로 삼) + 그림자 짝만 쌓음
export const CHASE = { tags: ['surge', 'far_vwap', 'overheat'], fs: [0.25, 0.5, 0.75], f0: 0.5, dMin: 0.15, dMax: 0.8, waitMin: 5, minN: 15, recent: 30, offDays: 3, minGain: 0.03, keep: 200, scoreMin: 75, scoreMaxMin: 16 * 60, premN: 30, tradeN: 10, sigT: 2, halfN: 3 };
const CH_CODE = { surge: 's', far_vwap: 'v', overheat: 'o' };
export const chaseTags = sit => (sit || []).filter(s => CHASE.tags.includes(s));
export const chaseCode = tags => chaseTags(tags).map(t => CH_CODE[t]).join(''); // 저장용 짧은 글자 (s 급등 · v VWAP 위 · o 과열)
export const chaseDepth = (f, stopPct) => +Math.min(CHASE.dMax, Math.max(CHASE.dMin, f * stopPct)).toFixed(2);
// 힘이 확실하다던 이유 (예전 ⏳ 확인 매수가 건너뛰던 조건). 🪝 는 예외로 안 쓰고 짝에 기록만 (나중에 따로 볼 수 있게)
export function chaseSure(pick, strong = false) { const sf = pick?.sf || {}, tp = pick?.tape || {}; return strong ? 'star' : tp.buyPct >= 65 ? 'tape' : sf.value5mVsAvg >= 2 ? 'val' : ''; }
// 회의 점수판 기록(rk)에 더함: 1시간 VWAP 대비 % · 30분 등락 % → 뒤 기록은 추격 태그 그대로 판단 (한 줄 약 20바이트)
export function chaseRk(sf) { const o = {}; if (spFin(sf?.vsVwap60mPct)) o.vw = +sf.vsVwap60mPct.toFixed(2); if (spFin(sf?.ret30m)) o.r30 = +sf.ret30m.toFixed(2); return o; }
// 후보 한 줄이 추격인가: vw·r30 이 있으면 태그 그대로, 없으면 대신 15분 +1%↑ · 1시간 범위 85%↑ · RSI 68↑ (없는 값은 건너뜀)
export const chaseRow = rk => (spFin(rk?.vw) || spFin(rk?.r30) ? rk.r30 > 1 || rk.vw > 0.8 || rk.rsi >= 68 : rk?.r15 >= 1 || rk?.pos >= 85 || rk?.rsi >= 68);
export const chaseLog = () => load('chaseLog', []);
const chaseDone = e => Array.isArray(e?.df) && e.df.length === CHASE.fs.length;
// 기록 (채점 못 한 채 16시간 지난 것은 버림)
export function logChase(e, now = e.at) { save('chaseLog', [...chaseLog().filter(x => x.df != null || now - x.at <= CHASE.scoreMaxMin * 60e3), e].slice(-CHASE.keep)); }
// 기다린 결과 (key: { at, m } · ⏱ 대기 작전과 합친 것은 { dw }). 'wait' 일 때만 바꿈
export function chaseSet(key, outcome) {
  const l = chaseLog(), e = l.find(x => (key.dw ? x.dw === key.dw : x.at === key.at && x.m === key.m));
  if (!e || e.outcome !== 'wait') return false;
  e.outcome = outcome; save('chaseLog', l); return true;
}
export const chaseDue = (now = Date.now()) => chaseLog().filter(e => e.df == null && now - e.at >= CHASE.scoreMin * 60e3 && now - e.at <= CHASE.scoreMaxMin * 60e3);
// 짝 채점 (75분 뒤 1분봉): 바로 샀다면(px0 · at) vs 깊이마다 기다렸다면 — 모든 쪽을 같은 재시뮬 하나로
//  (backtest.simTrade = 실제 매도 규칙: 손절 · 목표 · 본전 · 20분 점검 · 점검 뒤 추적 · 손절 아래 시가. ⏱ 짝·🛟 BE+ 와 같은 함수)
//  기다림: at 뒤에 시작한 1분봉 5개 중 저점이 그 값을 0.03% 넘게 뚫은 첫 봉에서 그 값에 삼 (🔬 부검 눌림과 같은 체결 기준) · 못 사면 정확히 0
//   체결 봉은 보수적으로: 그 봉 저점(체결 뒤일 수 있음)까지 손절을 보고, 고점은 체결 전일 수 있어 종가까지만 (같은 봉 목표가는 종가가 넘을 때만)
//  비용: 모든 쪽이 그 코인 실제 왕복(rt) · 같은 재시뮬 보정(bias) (⏱ 짝과 같음). df: 깊이마다 (기다림 − 바로) · fl: 체결된 깊이 (비트)
export function scoreChase(e, bars, rtPct, bias = 0) {
  const p = { stopPct: e.stopPct, targetPct: e.targetPct, rtPct }, net = r => r.pct - ((e.rt ?? rtPct) - rtPct) - bias;
  const r0 = simTrade(nowBars(bars, e.px0, e.at), e.px0, e.at, p); // 산 시각이 든 봉은 산 값~종가로 자름 (사기 전 저점으로 바로 산 쪽만 손절되지 않게)
  if (!r0) return null;
  const now = net(r0), end = e.at + CHASE.waitMin * 60e3, win = (bars || []).filter(b => barMs(b) >= e.at && barMs(b) < end).sort((a, b) => barMs(a) - barMs(b)), df = [];
  let fl = 0;
  for (const [i, f] of CHASE.fs.entries()) {
    const px = e.px0 * (1 - chaseDepth(f, e.stopPct) / 100), hit = win.find(b => b.low <= px * (1 - AUT.dipThru / 100));
    if (!hit) { df.push(+(0 - now).toFixed(3) || 0); continue; }
    const fb = { ...hit, open: px, high: Math.max(px, hit.close) }, r = simTrade(bars.map(b => (b === hit ? fb : b)), px, barMs(hit), p);
    if (!r) return null;
    fl |= 1 << i; df.push(+(net(r) - now).toFixed(3) || 0);
  }
  return { now: +now.toFixed(3), df, fl };
}
export function saveChaseScore(at, m, r) {
  const l = chaseLog(), e = l.find(x => x.at === at && x.m === m);
  if (!e) return;
  if (!r) { save('chaseLog', l.filter(x => x !== e)); return; } // 봉이 모자라 못 채점 → 버림
  Object.assign(e, r); if (e.outcome === 'wait') e.outcome = 'miss'; // 대기 작전과 합친 것: 안 샀으면 못 산 것
  save('chaseLog', l);
}
export function chaseStats(list = chaseLog()) {
  const done = list.filter(chaseDone), av = xs => (xs.length ? +spMean(xs).toFixed(2) : null), cnt = o => list.filter(e => e.outcome === o).length;
  return { n: done.length, buy: cnt('buy'), miss: cnt('miss'), shadow: cnt('shadow'), wait: list.filter(e => e.df == null).length, now: av(done.map(e => e.now)),
    rows: CHASE.fs.map((f, i) => ({ f, w: av(done.map(e => e.now + e.df[i])), d: av(done.map(e => e.df[i])), fill: done.length ? Math.round(done.filter(e => (e.fl >> i) & 1).length / done.length * 100) : null })) };
}
// 깊이 고르기: 최근 30건 중 15건↑ 채점되면 평균 (기다림 − 바로)가 가장 좋은 깊이. 0.5배보다 0.03%p 넘게 나을 때만 바꿈
export function chaseTune(list = chaseLog()) {
  const done = list.filter(chaseDone).slice(-CHASE.recent), n = done.length;
  const rows = CHASE.fs.map((f, i) => ({ f, avg: n ? spMean(done.map(e => e.df[i])) : null }));
  if (n < CHASE.minN) return { f: CHASE.f0, n, rows, best: null, why: `짝 ${n}/${CHASE.minN}건 → ${CHASE.f0}배` };
  const best = rows.reduce((a, b) => (b.avg > a.avg ? b : a)), base = rows.find(r => r.f === CHASE.f0), g = best.avg - base.avg;
  const f = best.f !== CHASE.f0 && g >= CHASE.minGain - 1e-9 ? best.f : CHASE.f0;
  return { f, n, rows, best, why: f === CHASE.f0 ? `${CHASE.f0}배 그대로 (다른 깊이가 ${CHASE.minGain}%p 넘게 낫지 않음)` : `${f}배가 ${CHASE.f0}배보다 평균 ${g.toFixed(2)}%p 나음` };
}
// 쉬나? 짝 15건↑인데 가장 나은 깊이도 평균 손해면 3일. 쉬는 동안 쌓인 그림자 짝까지 최근 30건으로 다시 봄 (안 바뀌었으면 3일 더)
//  저장은 숫자만 { until, n, f, avg } (작은 ASCII) · 문장은 보여 줄 때 만듦
export const chaseOffWhy = o => (o?.until ? `짝 ${o.n}건: 가장 나은 깊이(${o.f}배)로 기다려도 바로 사기보다 평균 ${(+o.avg).toFixed(2)}%p 손해` : '');
export function chaseOff(now = Date.now(), list = chaseLog()) {
  const st = load('chaseOff', {});
  if (st.until > now) return { ...st, why: chaseOffWhy(st) };
  const t = chaseTune(list);
  if (t.n < CHASE.minN || !(t.best.avg < 0)) { if (st.until) save('chaseOff', {}); return null; }
  const off = { until: now + CHASE.offDays * 86400e3, n: t.n, f: t.best.f, avg: +t.best.avg.toFixed(3) };
  save('chaseOff', off);
  return { ...off, why: chaseOffWhy(off) };
}
// ok: 추격 쪽 평균이 낮은가 (각 minN건↑, 아니면 null) · sig(켜는 근거): 그에 더해 Welch t ≤ −2 · 시간 순 앞·뒤 절반 모두 추격 쪽이 낮음 (각 절반 각 3건↑)
//  (10건 대 10건 평균만 보면 우연한 차이로도 켜짐 → 끄는 쪽(ok false)은 평균만, 켜는 쪽은 확실할 때만)
const chaseSplit = (xs, isC, val, minN) => {
  const c = xs.map(x => [!!isC(x), val(x)]), grp = (s, k) => s.filter(x => x[0] === k).map(x => x[1]), a = grp(c, true), b = grp(c, false), av = v => (v.length ? +spMean(v).toFixed(2) : null);
  const ok = a.length >= minN && b.length >= minN ? spMean(a) < spMean(b) : null, h = Math.floor(c.length / 2);
  const lower = s => { const p = grp(s, true), q = grp(s, false); return p.length >= CHASE.halfN && q.length >= CHASE.halfN && spMean(p) < spMean(q); };
  const t = ok == null ? null : Math.max(-99, Math.min(99, welchT(a, b)));
  return { n1: a.length, n0: b.length, a1: av(a), a0: av(b), ok, t: t == null ? null : +t.toFixed(2), sig: !!ok && t <= -CHASE.sigT && lower(c.slice(0, h)) && lower(c.slice(h)) };
};
// 전제: 회의 후보 기록(점수판 TEAM · 규칙대로 팔았으면 xr, 비용 뺌)에서 추격 후보가 나머지보다 나쁜가 (각 30건↑, 아니면 ok: null)
export const chasePremise = (ps = preds()) => chaseSplit(ps.filter(p => isEvidenceTeam(p) && p.rk && spFin(p.xr) && !p.expired), p => chaseRow(p.rk), p => p.xr, CHASE.premN);
// 후보 기록이 모자랄 때만: 산 거래(수수료 뺀 %)에서 추격 태그가 나머지보다 나쁜가 (각 10건↑). 눌림·추격 대기로 산 거래(px0)는 뺌 (제 효과가 제 근거를 지우지 않게)
export const chaseTradePrem = (ts = trades(), mode = 'dry') => chaseSplit(ts.filter(t => t.mode === spMode(mode) && !t.gone && t.scalp !== false && spFin(t.pct) && !(t.px0 > 0)).slice(-300), t => chaseTags(t.sit).length > 0, t => t.pct, CHASE.tradeN);
// 지금 켜졌나: { on, f(깊이 배수), why, off?(쉼), premise?(전제 틀림), none?(근거 없음), t(깊이 표), pr(후보 기록), tp?(산 거래) }
// 🧮 v228.92 증명 심판: 켜는 근거마다 (후보 기록 · 짝 · 산 거래) 심판이 봄 · 보류면 예전 그대로 (그림자 짝은 계속 쌓임) · 끄는 쪽은 안 막음
export function chaseGate(cfg, now = Date.now(), o = {}) {
  const g = chaseGate0(cfg, now, o);
  if (!g.on) { refLive('chase', false); return g; }
  const ev = () => {
    if (g.pr?.sig) { const ps = (o.preds || preds()).filter(p => isEvidenceTeam(p) && p.rk && spFin(p.xr) && !p.expired); return { t: -g.pr.t, df: g.pr.n1 + g.pr.n0 - 2, n: g.pr.n1, coins: ps.filter(p => chaseRow(p.rk)).map(p => p.market) }; }
    if (g.tp?.sig) { const ts = (o.ts || trades()).filter(t => t.mode === spMode(cfg?.mode) && !t.gone && spFin(t.pct) && chaseTags(t.sit).length); return { t: -g.tp.t, df: g.tp.n1 + g.tp.n0 - 2, n: g.tp.n1, coins: ts.map(t => t.market) }; }
    const i = CHASE.fs.indexOf(g.t?.best?.f); return { rows: (o.list || chaseLog()).filter(chaseDone).slice(-CHASE.recent).map(e => ({ m: e.m, at: e.at, v: e.df[i < 0 ? 1 : i] })) };
  };
  return refLive('chase', true, ev, { ko: '🪝 추격 대기', now }) ? g : { ...g, on: false, ref: 1, why: `${refWhy('chase') || RF_SAY} · ${g.why}` };
}
function chaseGate0(cfg, now = Date.now(), o = {}) {
  if (cfg?.chaseWait === false) return { on: false, sw: 0, f: CHASE.f0, why: '⚙에서 꺼짐' };
  if (cfg?.mode === 'hand') return { on: false, sw: 0, f: CHASE.f0, why: '직접 주문 모드는 안 씀' };
  const list = o.list || chaseLog(), t = chaseTune(list), off = chaseOff(now, list), pr = chasePremise(o.preds || preds()), base = { on: false, f: t.f, t, pr }, sg = v => `${v > 0 ? '+' : ''}${v}%`;
  if (off) return { ...base, off, why: off.why };
  if (pr.ok === false) return { ...base, premise: 1, why: `후보 기록상 추격 후보(${pr.n1}건 ${sg(pr.a1)})가 나머지(${pr.n0}건 ${sg(pr.a0)})보다 안 나빠 안 씀` };
  if (pr.sig) return { ...base, on: true, why: `후보 기록상 추격 후보 ${pr.n1}건 ${sg(pr.a1)} < 나머지 ${sg(pr.a0)} (t ${pr.t})` };
  if (t.n >= CHASE.minN) return { ...base, on: true, why: `짝 ${t.n}건: ${t.best.f}배로 기다리면 평균 ${sg(+t.best.avg.toFixed(2))}p` };
  const tp = chaseTradePrem(o.ts || trades(), cfg?.mode);
  if (tp.sig) return { ...base, tp, on: true, why: `산 거래 중 추격 ${tp.n1}건 ${sg(tp.a1)} < 나머지 ${tp.n0}건 ${sg(tp.a0)} (t ${tp.t})` };
  const unsure = x => (x.ok ? ` (더 나쁘지만 t ${x.t} · 앞뒤 절반 확인 전)` : '');
  return { ...base, tp, none: 1, why: `후보 기록 추격 ${pr.n1}·나머지 ${pr.n0}건 (각 ${CHASE.premN}건)${unsure(pr)} · 짝 ${t.n}/${CHASE.minN}건${tp.ok === false ? ' · 산 거래에선 추격이 안 나쁨' : ` · 산 거래 ${tp.n1}·${tp.n0}건 (각 ${CHASE.tradeN}건)${unsure(tp)}`}` };
}
