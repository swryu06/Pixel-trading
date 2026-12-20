// 🧪 코드 부분 백테스트 (AI 0원, 빗썸 공개 1분봉)
//  AI 판단(무엇을 살지)은 그대로 두고, 그 뒤 코드가 하는 출구 규칙(손절 · 목표 · 본전 보호 · 20분 점검 · 추적 익절 · 60분)만
//  지난 실제 매수 시점들에 대고 1분봉으로 다시 돌려서, 어떤 값이 나았는지 몇 분 만에 비교.
//  ⚔ 그림자 대결(duel.js)도 같은 계산을 씀.
import { SCALP, scalpTrail } from './sim.js';
import { load, save } from './store.js';
import { BE_ARM } from './risk.js';
import { SELL } from './sellmeet.js'; // 🏃 더 들고 가기 잠금·추적 %

const barMs = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export const kstTo = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

// 스캘핑 출구 규칙 그대로 (risk.js scalpExit 와 같은 순서). 돌려줌: { pct(비용 뺀 %), why, min, px(판 값), cut?(봉이 끝나 아직 안 끝남) } | null
//  p: { stopPct, targetPct, rtPct, beR=1, check=true(20분에 손실이면 정리), checkMin, maxMin }
//  🛟 BE+ (없으면 예전과 똑같음): p.beLvl(본전선 %, 기본 rtPct — 높으면 risk.scalpExit 처럼 선 × BE_ARM 위에서만 검)
//   · p.ov(손절류 매도가 설정 미끄러짐보다 더 밀린 %, 기본 0): 손절·추적 손절 체결을 그만큼 낮춤 (시가가 더 낮으면 시가)
//  p.from (선택, 📡 매도 회의 채점): 보유 중간부터 { stop, checked, peak, trail, age(산 뒤 분), noTarget(목표가 안 봄), ext(이 분까지 점검 미룸), keep, ride } · 이때는 시작 시각 뒤 봉만
//  🏃 p.ride · from.ride: 목표가에서 팔지 않고 '더 들고 가기' (analog.exitWhy ride 와 같음: 목표가 −runLockPct% 잠금 · 최고가 −runTrailPct% 추적 · 그 봉 종가가 잠근 선 이하면 잠근 값)
//  손절: 산 뒤 시작한 봉이 손절선 아래에서 열리면 그 시가에 팔림 (엔진은 시세가 손절선 아래면 시장가로 팖 · analog.exitWhy 와 같음).
//   산 봉(시작 시각 전에 열린 봉 · 눌림 체결 봉)의 시가는 사기 전 값이라 손절선 그대로
export function simTrade(bars, entry, startMs, p) {
  const { stopPct, targetPct, rtPct = 0.2, beR = 1, check = true, checkMin = SCALP.checkMin, maxMin = SCALP.maxMin, from: f = null } = p;
  if (!entry || !(stopPct > 0) || !(targetPct > 0)) return null;
  const age = f?.age || 0, left = maxMin - age;
  const xs = (bars || []).filter(b => f ? barMs(b) >= startMs : barMs(b) + 60e3 > startMs).sort((a, b) => barMs(a) - barMs(b));
  if (!(left > 0) || xs.length < Math.min(left, 30)) return null; // 봉이 모자라면 계산 안 함
  const bl = Math.max(rtPct, p.beLvl ?? rtPct), plus = bl > rtPct + 1e-6, ovK = 1 - Math.max(0, p.ov || 0) / 100;
  const be = entry * (1 + bl / 100), arm = plus ? be * BE_ARM : be, target = entry * (1 + targetPct / 100), keep = entry * (1 + (f?.keep || 0) / 100);
  let stop = f?.stop > 0 ? f.stop : entry * (1 - stopPct / 100), checked = !!f?.checked, peak = f?.peak > 0 ? f.peak : entry, trail = f?.trail > 0 ? f.trail : scalpTrail(stopPct);
  const out = (px, why, i, cut) => ({ pct: +((px / entry - 1) * 100 - rtPct).toFixed(3), why, min: i + 1, px, ...(cut ? { cut: true } : {}) });
  const ride = !!(p.ride || f?.ride);
  let riding = false;
  for (let i = 0; i < xs.length && i < left; i++) {
    const b = xs[i], m = age + i + 1;
    if (b.low <= stop) return out((f || barMs(b) > startMs) && b.open > 0 ? Math.min(b.open, stop * ovK) : stop * ovK, checked && stop > entry * (1 - stopPct / 100) ? 'trailstop' : 'stop', i);
    if (!f?.noTarget && !riding && b.high >= target) {
      if (!ride) return out(target, 'target', i);
      riding = checked = true; trail = SELL.runTrailPct; peak = target; stop = Math.max(stop, target * (1 - SELL.runLockPct / 100));
      if (b.close <= stop) return out(stop * ovK, 'trailstop', i); // 같은 봉에 잠근 선 아래로 마감 → 잠근 값 (보수적)
      continue;
    }
    if (checked) { peak = Math.max(peak, b.high); stop = Math.max(stop, peak * (1 - trail / 100)); continue; }
    if (m >= checkMin && !(f?.ext && m < f.ext)) {
      if (check && b.close < keep) return out(b.close, 'scalptime', i);
      checked = true; peak = b.close;
      stop = Math.max(stop, b.close >= arm ? be : stop, b.close * (1 - trail / 100));
      continue;
    }
    if (b.high >= Math.max(entry * (1 + beR * stopPct / 100), plus ? arm : 0) && stop < be) stop = be;
  }
  const n = Math.min(xs.length, Math.ceil(left)), last = xs[n - 1];
  return out(last.close, 'scalpmax', n - 1, xs.length < left);
}

// 실제 매수 시점: 새 거래는 opened, 예전 거래는 매도 시각 − 보유 분
export const openedOf = t => t.opened ? Date.parse(t.opened) : Date.parse(t.at) - (t.holdMin || 0) * 60e3;
export const btTrades = list => list.filter(t => t.mode !== 'hand' && t.entry > 0 && Number.isFinite(t.pct) && (t.holdMin ?? 0) <= SCALP.maxMin + 15 && t.stopPct0 > 0 && t.targetPct0 > 0 && Number.isFinite(openedOf(t)));

// 비교할 조합: 손절 폭 ×0.8/1/1.25 · 목표 ×0.75/1/1.3 · 본전 보호 0.5R~1R (🛟 자동 조정과 같은 칸) · 20분 점검(손실이면 정리) 켬/끔
export const GRID = { stopX: [0.8, 1, 1.25], tgtX: [0.75, 1, 1.3], beR: [0.5, 0.6, 0.7, 0.8, 1], check: [true, false] };
export const comboKey = c => `${c.stopX}|${c.tgtX}|${c.beR}|${c.check ? 1 : 0}`;
export function combos(g = GRID) {
  const out = [];
  for (const stopX of g.stopX) for (const tgtX of g.tgtX) for (const beR of g.beR) for (const check of g.check) out.push({ stopX, tgtX, beR, check });
  return out;
}
// 거래들 × 조합 계산 (봉은 미리 받아 둔 것). barsOf(t) → 1분봉 배열
export function runGrid(trades, barsOf, rtPct, g = GRID, curBeR = 1) {
  const cs = combos(g), rows = cs.map(c => ({ ...c, key: comboKey(c), xs: [] }));
  const actual = [];
  for (const t of trades) {
    const bars = barsOf(t); if (!bars?.length) continue;
    const start = openedOf(t);
    const rs = cs.map(c => simTrade(bars, t.entry, start, { stopPct: t.stopPct0 * c.stopX, targetPct: t.targetPct0 * c.tgtX, rtPct, beR: c.beR, check: c.check }));
    if (rs.some(r => !r)) continue;
    rs.forEach((r, i) => rows[i].xs.push(r.pct));
    actual.push(t.pct);
  }
  const stat = xs => ({ n: xs.length, avg: xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(3) : null, win: xs.length ? Math.round(xs.filter(x => x > 0).length / xs.length * 100) : null });
  const res = rows.map(r => ({ stopX: r.stopX, tgtX: r.tgtX, beR: r.beR, check: r.check, key: r.key, ...stat(r.xs) })).sort((a, b) => b.avg - a.avg);
  const base = res.find(r => r.stopX === 1 && r.tgtX === 1 && r.beR === curBeR && r.check) || res.find(r => r.stopX === 1 && r.tgtX === 1 && r.beR === 1 && r.check);
  return { n: base?.n || 0, base, actual: stat(actual), rows: res };
}
export const lastBacktest = () => load('backtest', null);
export const saveBacktest = r => save('backtest', { at: Date.now(), ...r, rows: r.rows });
