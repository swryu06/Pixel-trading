// 🧪 코드 부분 백테스트 (AI 0원, 빗썸 공개 1분봉)
//  AI 판단(무엇을 살지)은 그대로 두고, 그 뒤 코드가 하는 출구 규칙(손절 · 목표 · 본전 보호 · 20분 점검 · 추적 익절 · 60분)만
//  지난 실제 매수 시점들에 대고 1분봉으로 다시 돌려서, 어떤 값이 나았는지 몇 분 만에 비교.
//  ⚔ 그림자 대결(duel.js)도 같은 계산을 씀.
import { SCALP, scalpTrail } from './sim.js';
import { load, save } from './store.js';

const barMs = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export const kstTo = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

// 스캘핑 출구 규칙 그대로 (risk.js scalpExit 와 같은 순서). 돌려줌: { pct(비용 뺀 %), why, min } | null
//  p: { stopPct, targetPct, rtPct, beR=1, check=true(20분에 손실이면 정리), checkMin, maxMin }
export function simTrade(bars, entry, startMs, p) {
  const { stopPct, targetPct, rtPct = 0.2, beR = 1, check = true, checkMin = SCALP.checkMin, maxMin = SCALP.maxMin } = p;
  if (!entry || !(stopPct > 0) || !(targetPct > 0)) return null;
  const xs = (bars || []).filter(b => barMs(b) + 60e3 > startMs).sort((a, b) => barMs(a) - barMs(b));
  if (xs.length < Math.min(maxMin, 30)) return null; // 봉이 모자라면 계산 안 함
  const be = entry * (1 + rtPct / 100), target = entry * (1 + targetPct / 100);
  let stop = entry * (1 - stopPct / 100), checked = false, peak = entry, trail = scalpTrail(stopPct);
  const out = (px, why, i) => ({ pct: +((px / entry - 1) * 100 - rtPct).toFixed(3), why, min: i + 1 });
  for (let i = 0; i < xs.length && i < maxMin; i++) {
    const b = xs[i];
    if (b.low <= stop) return out(stop, checked && stop > entry * (1 - stopPct / 100) ? 'trailstop' : 'stop', i);
    if (b.high >= target) return out(target, 'target', i);
    if (checked) { peak = Math.max(peak, b.high); stop = Math.max(stop, peak * (1 - trail / 100)); continue; }
    if (i + 1 >= checkMin) {
      if (check && b.close < entry) return out(b.close, 'scalptime', i);
      checked = true; peak = b.close;
      stop = Math.max(stop, b.close >= be ? be : stop, b.close * (1 - trail / 100));
      continue;
    }
    if (b.high >= entry * (1 + beR * stopPct / 100) && stop < be) stop = be;
  }
  const last = xs[Math.min(xs.length, maxMin) - 1];
  return out(last.close, 'scalpmax', Math.min(xs.length, maxMin) - 1);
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
