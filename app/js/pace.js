// ⏱ v204 바쁜 시간 회의 배분 + ⏳ 대기 작전 동시 여러 개
//  ① 정기 회의 간격을 시장 활동에 맞춤 (⚡스캘핑 · ⚙ meetPace): 1분 전체 시세로 5분 변동(코인 중앙값)·5분 거래대금을 재고
//     지난 7일 기록 안 백분위(둘의 평균 p)로 → 바쁨: 짧게(최소 5분) · 조용함: 길게(최대 30분)
//     하루 회의 수(=AI 예산)는 그대로: 오늘 회의가 열릴 수 있던 시간(매매 시간·앱이 돈 시간) ÷ 기본 간격보다 많으면 짧게 안 함 · 기록 50개 전엔 기본 그대로
//  ② 대기 작전 상한: 남은 현금 ÷ 작전 하나 몫(한 코인 최대 금액) → 3~6개 (현금을 모르면 예전 3개)
import { WAIT_MAX } from './engine-rules.js';
import { isScalp } from './sim.js';
import * as S from './store.js';

export const PACE = Object.freeze({ minMin: 5, maxMin: 30, everyMs: 5 * 60e3, keepN: 2016, minHist: 50, winMs: 5 * 60e3, minCoins: 10, overK: 1.0, key: 'meetPace' });
export const WAITCAP = Object.freeze({ max: 6, cashMs: 5 * 60e3 });
export const paceOn = cfg => !!cfg && cfg.meetPace !== 'off' && isScalp(cfg);
const fin = Number.isFinite;
const med = xs => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 1분 전체 시세 기록(polls: [{ at, px, acc }]) → { vol(5분 |등락| 중앙값 %), turn(5분 거래대금 원) } | null
export function actNow(polls, now = Date.now(), P = PACE) {
  const last = polls?.at?.(-1); if (!last || now - last.at > 3 * 60e3) return null;
  const prev = [...(polls || [])].reverse().find(x => last.at - x.at >= P.winMs - 30e3);
  if (!prev || last.at - prev.at > P.winMs + 90e3) return null;
  const vs = []; let turn = 0;
  for (const [m, p] of Object.entries(last.px || {})) {
    const q = prev.px?.[m]; if (!(p > 0) || !(q > 0)) continue;
    vs.push(Math.abs(p / q - 1) * 100);
    const d = (last.acc?.[m] ?? NaN) - (prev.acc?.[m] ?? NaN); if (fin(d) && d > 0) turn += d;
  }
  if (vs.length < P.minCoins) return null;
  return { vol: Math.round(med(vs) * 1000) / 1000, turn: Math.round(turn) };
}
// 백분위 (0~1): xs 안에서 x 보다 작은 비율
export const pctRank = (xs, x) => (xs.length ? xs.filter(v => v < x).length / xs.length : 0.5);
// 활동 p → 회의 빈도 배수 r (평균 ≈ 1 · 조용 0.5 · 보통 1 · 바쁨 최고 3)
export const rateOf = p => (p < 0.8 ? 0.5 + p : 1.3 + (p - 0.8) * 8.5);
// 간격 (분): base ÷ r → 5~30 · over(오늘 회의가 많음)면 짧게 안 함
export function paceMin(base, p, over = false, P = PACE) {
  if (!fin(base) || base <= 0) return base;
  if (!fin(p)) return base;
  let r = rateOf(Math.min(1, Math.max(0, p)));
  if (over) r = Math.min(r, 1);
  return Math.max(P.minMin, Math.min(P.maxMin, Math.round(base / r)));
}
// 대기 작전 상한: 남은 현금 ÷ 작전 하나 몫 → 3~6
export function waitCapOf(cash, per, P = WAITCAP) {
  if (!fin(cash) || !(per > 0)) return WAIT_MAX;
  return Math.max(WAIT_MAX, Math.min(P.max, Math.floor(cash / per)));
}
export function paceLoad() {
  let g; try { g = S.load(PACE.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = { h: [], day: '', n: 0, lc: 0 };
  g.h = Array.isArray(g.h) ? g.h : [];
  return g;
}
export function paceBoardText(info = {}, cfg = {}) {
  if (!paceOn(cfg)) return `⏱ 회의 간격: 활동 맞춤 꺼짐 · ⏳ 대기 작전 상한 ${info.cap ?? WAIT_MAX}개`;
  const p = fin(info.p) ? `활동 ${Math.round(info.p * 100)}%` : '활동 기록 모음 중';
  return `⏱ 회의 간격: 지금 ${info.min}분 (기본 ${info.base}분 · ${p}${info.over ? ' · 오늘 회의가 많아 짧게 안 함' : ''} · 오늘 ${info.n || 0}번) · ⏳ 대기 작전 상한 ${info.cap ?? WAIT_MAX}개`;
}

export const methods = {
  paceG() { return (this.paceSt ||= paceLoad()); },
  // 5분마다 (tick · 요청 0 · 현금은 5분에 한 번 · 기다리지 않음)
  paceTick(now = Date.now()) {
    try {
      const g = this.paceG();
      // 오늘 정기·앞당긴 회의 수 (lastCycle 이 바뀐 수)
      if (g.day !== kstDay(now)) { g.day = kstDay(now); g.n = 0; g.t0 = now; g.act = 0; }
      // 🔧 v204 검사: 회의가 열릴 수 있던 시간만 셈 (매매 시간 · 새 매수 안 멈춤 · 앱이 돈 시간: 틈은 1분까지만)
      const dt = Math.min(Math.max(0, now - (this.paceTl || now)), 60e3); this.paceTl = now;
      let ok = false; try { ok = this.ph?.().phase === 'trade' && !this.st?.kill; } catch { ok = false; }
      if (ok) g.act = (g.act || 0) + dt / 60e3;
      const lc = this.st?.lastCycle || 0; if (lc > (g.lc || 0)) { if (g.lc) g.n++; g.lc = lc; }
      if (now - (this.paceAt || 0) >= PACE.everyMs) {
        this.paceAt = now;
        const a = actNow(this.polls, now);
        if (a) {
          const hv = g.h.map(x => x[1]), ht = g.h.map(x => x[2]);
          this.paceP = g.h.length >= PACE.minHist ? (pctRank(hv, a.vol) + pctRank(ht, a.turn)) / 2 : null;
          g.h.push([now, a.vol, a.turn]); if (g.h.length > PACE.keepN) g.h.splice(0, g.h.length - PACE.keepN);
        }
        S.save(PACE.key, g);
      }
      if (now - (this.cashAt || 0) >= WAITCAP.cashMs && this.broker?.cashKRW) { this.cashAt = now; Promise.resolve(this.broker.cashKRW(this.st)).then(c => { if (fin(c)) this.freeCash = c; }).catch(() => {}); }
    } catch { /* 표시·간격만 (실패하면 기본 간격) */ }
  },
  // engine.everyMin 이 부름 (기본 간격 → 지금 간격)
  paceMin(base, now = Date.now()) {
    if (!paceOn(this.cfg) || !fin(this.paceP)) return base;
    const g = this.paceG(), elapsed = g.act || 0, want = elapsed / base; // 🔧 v204 검사: 벽시계 대신 회의가 열릴 수 있던 시간
    const over = g.day === kstDay(now) && g.n > want * PACE.overK + 1;
    this.paceOver = over;
    return paceMin(base, this.paceP, over);
  },
  // ⏳ 대기 작전 상한 (현금 ÷ 한 코인 최대 금액)
  waitCap() {
    try {
      const eq = Math.min(this.equity?.() ?? this.cfg.capitalKRW, (this.cfg.capitalKRW || 0) * 2), per = eq * (this.cfg.maxPositionPct || 30) / 100;
      return waitCapOf(this.freeCash, per);
    } catch { return WAIT_MAX; }
  },
  paceInfo(now = Date.now()) {
    const base = isScalp(this.cfg) ? Math.min(this.cfg.analysisEveryMin, 15) : this.cfg.analysisEveryMin;
    return { base, min: this.everyMin?.() ?? base, p: this.paceP, over: !!this.paceOver, n: this.paceG().n, cap: this.waitCap(), now };
  },
};
