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
import { load, save } from './store.js';
import { SCALP } from './sim.js';
import { simTrade } from './backtest.js';
import { beLevel } from './journal.js';
import { trades, measureStats, MEAS } from './journal.js'; // 📏 호가÷손절 막기 · ⏱ 회의 중 오른 코인 기다리기
import { ghosts, SPR_GHOST } from './autopsy.js';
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
export function scoreDrift(e, bars, rtPct, bias = 0) {
  const x = (px, at) => { const r = simTrade(bars, px, at, { stopPct: e.stopPct, targetPct: e.targetPct, rtPct }); return r ? +(r.pct - ((e.rt ?? rtPct) - rtPct) - bias).toFixed(3) : null; };
  const now1 = x(e.px, e.at), mine = e.buyAt ? x(e.buyPx, e.buyAt) : 0;
  if (now1 == null || mine == null) return null;
  return { now: now1, mine, diff: +(mine - now1).toFixed(3) };
}
export function saveDriftScore(at, m, r) {
  const list = driftLog(), e = list.find(x => x.at === at && x.m === m);
  if (e) { if (r) Object.assign(e, r); else e.diff = 'x'; save('driftLog', list.filter(x => x.diff !== 'x')); }
}
export function driftStats(list = driftLog()) {
  const done = list.filter(e => typeof e.diff === 'number'), av = xs => (xs.length ? +spMean(xs).toFixed(2) : null);
  return { n: done.length, mine: av(done.map(e => e.mine)), now: av(done.map(e => e.now)), diff: av(done.map(e => e.diff)), buys: done.filter(e => e.buyAt).length, wait: list.filter(e => e.diff == null).length };
}
// 기다리기를 쉬나? (최근 30건 평균이 바로 사기보다 손해면 3일)
export function driftOff(now = Date.now(), list = driftLog()) {
  const st = load('driftOff', {});
  if (st.until > now) return st;
  if (st.until) { save('driftOff', { reset: st.until }); return null; }
  const done = list.filter(e => typeof e.diff === 'number' && e.at > (st.reset || 0)).slice(-DRIFT.recent);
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
export const beTuneFor = cfg => beTune(undefined, { hold: cfg?.bePlus !== false });

// ── 🛟 BE+ 정직한 본전선 관문 (⚙ bePlus). 끄거나 관문이 닫히면 새 포지션은 예전 선(왕복 비용)
//  그림자: 끝난 거래마다 cur(지금 선) · plus(BE+ 선) 짝을 1분봉으로 (beSimFor). 15건부터, 앞 2/3 · 최근 1/3 둘 다
//   평균(plus − cur) ≥ 0 (수익 안 줄어듦) 이고 plus 승률 > cur 승률일 때 켬. 켠 뒤엔 새 짝마다 전체(최근 60건)로 다시 봄:
//   수익이 확실히 줄었거나(평균 < 0 · 짝 t ≤ −1) 승률이 안 오르면 끔 (켜고 끄는 문턱을 달리해 효과가 0 근처일 때 자꾸 바뀌지 않게)
//  실전 확인: BE+ 로 '본전 손절'(be:1)된 거래 최근 15번 중간값이 0 이하면(절반 넘게 손실) 3일 예전 선, 그 뒤엔 새로 셈
//   (선을 밀림 '중간값'으로 정하니 같은 중간값으로 봄. 평균은 큰 밀림 몇 번에 끌려 BE+ 가 예전 선보다 나을 때도 자꾸 꺼짐)
export const BEP = { minN: 15, recent: 60, liveN: 15, offDays: 3, offT: -1 };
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
  save('bePlusSt', { on: 1, at: now });
  return { ...base, on: true, ...lv, a, b, t, why: `그림자 ${ps.length}건 앞 2/3·최근 1/3 모두 승률↑ 수익 같거나↑` };
}
// 새 ⚡스캘핑 포지션의 본전선: 관문이 열렸고 BE+ 선이 왕복 비용보다 높을 때만 { beLvl } (아니면 {} = 예전 그대로)
export function bePlusPos(cfg, list, g = bePlusGate(cfg, list)) {
  if (!g.on) return {};
  const bl = beLevel(cfg, list), rt = (cfg.feePct + cfg.slippagePct) * 2;
  return bl > rt + 1e-6 ? { beLvl: bl } : {};
}
