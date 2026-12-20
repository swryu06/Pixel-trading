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

// ── 🛟 본전 보호 자동 조정
export const beSims = () => load('beSim', {});
// 거래 하나를 0.5R~1R 로 다시 돌림 (60분치 봉이 있어야 함: 엔진은 산 뒤 62분부터 부름)
export function beSimFor(t, bars, rtPct) {
  const start = Date.parse(t.opened);
  if (!start || !t.stopPct0 || !t.targetPct0) return null;
  const out = { m: BE.m };
  for (const r of BE.rs) { const v = simTrade(bars, t.entry, start, { stopPct: t.stopPct0, targetPct: t.targetPct0, rtPct, beR: r }); if (!v) return null; out[r] = v.pct; }
  return out;
}
export const beDone = v => v === 'x' || v?.m === BE.m; // 이미 계산함 (예전 방식 기록은 16시간 안이면 다시)
export function saveBeSim(key, v) { const m = beSims(); m[key] = v; const ks = Object.keys(m).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 300))) delete m[k]; save('beSim', m); }
export function beTune(m = beSims()) {
  const vs = Object.entries(m).sort(([a], [b]) => a < b ? -1 : 1).map(([, v]) => v).filter(v => v?.m === BE.m).slice(-BE.recent);
  const avg = r => +(vs.reduce((s, v) => s + v[r], 0) / (vs.length || 1)).toFixed(3);
  const rows = BE.rs.map(r => ({ r, avg: avg(r), win: vs.length ? Math.round(vs.filter(v => v[r] > 0).length / vs.length * 100) : null }));
  if (vs.length < BE.minN) return { r: 1, n: vs.length, rows, why: `채점 ${vs.length}/${BE.minN}건` };
  const base = rows.find(x => x.r === 1), best = rows.reduce((a, b) => b.avg > a.avg ? b : a);
  if (best.r === 1 || best.avg - base.avg < BE.minGain) return { r: 1, n: vs.length, rows, why: '1R(지금 방식)이 가장 나음' };
  return { r: best.r, n: vs.length, rows, why: `${best.r}R이 1R보다 평균 ${(best.avg - base.avg).toFixed(2)}%p 나음` };
}
