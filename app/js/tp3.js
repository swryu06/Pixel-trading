// 📈 v204 분할 익절 3단계: 절반 익절 대신 T1 에서 1/3 · T2 에서 1/3 · 나머지는 최고가 추적 (T1 뒤 손절선은 본전+)
//  · T2 = 계획 목표가 · T1 = 목표의 절반 (왕복 비용 ×2 보다는 위) · 금액이 작으면 2단계(T1 절반 → 추적) · 더 작으면 1단계(T1 본전+ → T2 전부)
//  · 빗썸 최소 주문 5,000원 (앱은 나눠 팔 때 6,000원 기준) · 직접 주문 모드는 안 씀 · ⚙ tp3 'off' 면 예전 절반 익절 그대로
//  · own: 코드 매수(📢 상장 공지)는 이 계획만으로 팖 (매도 회의·약한 신호 회의 없음 · 최대 보유 시간)
//  손절은 늘 risk.checkExit 의 stopHit 이 먼저 봄 (이 계획은 손절선을 올리기만 함, 내리지 않음)
import { roundTripPct } from './risk.js';

export const TP3 = Object.freeze({ minKRW: 6000, t1K: 0.5, costK: 2, trailMin: 0.8, trailMax: 3 });
export const tp3On = cfg => !!cfg && cfg.tp3 !== 'off';
const fin = Number.isFinite;
const r3 = x => Math.round(x * 1000) / 1000;

// 계획: cost(원) · t1Pct · t2Pct · rt(왕복 비용 %) → { t1, t2, n, s:0, tr } | null (T1 ≥ T2 면 null = 예전 그대로)
export function tp3Plan({ cost, t1Pct = null, t2Pct, rt = 0.2, stopPct = 1, own = false, maxMin = 0 }, P = TP3) {
  if (!(cost > 0) || !(t2Pct > 0)) return null;
  const t1 = Math.max(fin(t1Pct) ? t1Pct : t2Pct * P.t1K, rt * P.costK);
  if (!(t1 < t2Pct - 1e-9)) return null;
  const n = cost >= 3 * P.minKRW ? 3 : cost >= 2 * P.minKRW ? 2 : 1;
  const tr = Math.min(P.trailMax, Math.max(P.trailMin, stopPct));
  return { t1: r3(t1), t2: r3(t2Pct), n, s: 0, tr: r3(tr), ...(own ? { own: 1 } : {}), ...(maxMin > 0 ? { maxMin } : {}) };
}
// 이번 단계에서 팔 몫 (남은 양 기준)
export const tp3Frac = (t, why) => (why === 'tp1' ? (t.n === 3 ? 1 / 3 : 0.5) : 0.5);
// 본전+ 선: 산 값 × (1 + max(BE+ %, 왕복 비용 %))
export const tp3Be = (pos, rt) => pos.entry * (1 + Math.max(fin(pos.beLvl) ? pos.beLvl : 0, rt) / 100);

// 매도 점검 (risk.checkExit 가 stopHit 다음에 부름): 처리했으면 글('' 포함) · 예전 규칙에 맡기면 null
export function tp3Exit(pos, price, rt, now = Date.now()) {
  const t = pos?.tp3;
  if (!t || !(price > 0) || !(pos.entry > 0)) return null;
  pos.peak = Math.max(pos.peak || price, price);
  if (t.maxMin && now - pos.openedAt >= t.maxMin * 60e3) return 'time';
  const up = (price / pos.entry - 1) * 100;
  if (t.s === 0) {
    if (up < t.t1 - 1e-9) return t.own ? '' : null;
    if (t.n >= 2) return 'tp1';
    t.s = 1; const be = tp3Be(pos, rt); if (be > pos.stop && be < price) { pos.stop = be; return 'trail'; } // 1단계: T1 에선 본전+ 만
    return '';
  }
  if (t.s === 1 && up >= t.t2 - 1e-9) {
    if (t.n === 3) return 'tp2';
    if (t.n === 1) return 'target';
  }
  if (t.s >= 2 || (t.s === 1 && t.n === 2)) { // 나머지 추적
    const ts = pos.peak * (1 - t.tr / 100);
    if (ts > pos.stop) { pos.stop = ts; return 'trail'; }
  }
  return '';
}

// 📦 박스 매매 보유 (pos.grid { sell, maxMin }): 위쪽 선이면 전부 팖 · 최대 시간이면 정리 · 손절(상자 깨짐)은 stopHit 이 먼저
export function gridExit(pos, price, now = Date.now()) {
  const g = pos?.grid; if (!g) return null;
  if (g.sell > 0 && price >= g.sell) return 'target';
  if (g.maxMin && now - pos.openedAt >= g.maxMin * 60e3) return 'time';
  return '';
}
// risk.checkExit 훅: 📦 박스 → 📈 3단계 순
export const ownExit = (pos, price, rt, now = Date.now()) => (pos?.grid ? gridExit(pos, price, now) : tp3Exit(pos, price, rt, now));

// ── 엔진 메서드 ───────────────────────────────────────────────────────
export const methods = {
  // 회의 매수 보유(스윙 · 절반 익절을 쓰는 보유)에 3단계 계획을 붙임
  tp3Init(pos) {
    try {
      if (!pos || pos.tp3 || pos.scalp || pos.big4 || pos.mode === 'hand' || !tp3On(this.cfg) || !(this.cfg.partialTakePct > 0 && this.cfg.partialTakePct < 100)) return null;
      const t2 = (pos.target / pos.entry - 1) * 100, sp = (1 - pos.initStop / pos.entry) * 100;
      const t = tp3Plan({ cost: pos.cost, t2Pct: t2, rt: roundTripPct(this.cfg), stopPct: sp });
      if (t) { pos.tp3 = t; this.save?.(); }
      return t;
    } catch { return null; }
  },
  // tp1 · tp2: 몫만 팔고 (close 의 'partial' 길 그대로) · 팔렸으면 단계 올림 + 본전+ 손절선
  async tp3Act(pos, why, px) {
    const t = pos.tp3; if (!t) return null;
    if (pos.mode === 'hand') return this.askSell?.(pos, 'target', px);
    const q0 = pos.qty;
    await this.close(pos, 'partial', px, tp3Frac(t, why));
    if (!this.st.positions.includes(pos) || !(pos.qty < q0 * 0.999)) return null; // 전부 팔렸거나(작은 금액) 실패 → 다음 점검
    t.s = why === 'tp1' ? 1 : 2; pos.peak = px;
    const be = tp3Be(pos, roundTripPct(this.cfg));
    if (be > pos.stop && be < px) pos.stop = be;
    pos.trailPct = t.tr;
    this.ui?.say?.('WATCH', `📈 ${pos.name} ${why === 'tp1' ? `T1 +${t.t1}%` : `T2 +${t.t2}%`} 도달 → ${why === 'tp1' && t.n === 3 ? '1/3' : '절반'} 팔았어요. 손절선 ${Math.round(pos.stop).toLocaleString()}원 (본전+)${t.s >= 2 || t.n === 2 ? ` · 나머지는 최고가 −${t.tr}% 추적` : ` · 다음 T2 +${t.t2}%`}.`);
    this.save?.();
    return t.s;
  },
};
