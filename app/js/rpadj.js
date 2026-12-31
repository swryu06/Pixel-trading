// ⏩ v228.69 과거 기록 검사 결과 → 증명 관문 조정 (작은 공용 도우미 · 저장값만 읽음 · replay.js 가 씀)
//  과거 나쁨 (n≥100 · 평균<0 · t<−2): 그림자는 그대로 · 실전 증명 t 기준 +0.5 (더 엄하게)
//  과거 좋음 (n≥100 · t>2): 실전 그림자 최소 수만 반 (30→15) · 실전 증명(평균 > 0 · t > 1)은 절대 안 건너뜀
//  모름 · ⚙ replayChk 끔 · 결과가 3일↑ 낡음 → 조정 없음 (원래 관문 그대로)
import { load } from './store.js';

export const RPA = Object.freeze({ key: 'replayLog', staleMs: 3 * 864e5, minMul: 0.5, tAdd: 0.5, floorN: 10, liveT: 1 });
export const RP_NONE = Object.freeze({ minMul: 1, tAdd: 0, vd: '' });
const fin = Number.isFinite;

// 장치 key → { minMul, tAdd, vd }
export function replayAdj(key, now = Date.now(), v = null) {
  let x = v;
  if (!x) { try { x = load(RPA.key, null); } catch { x = null; } }
  if (!x || typeof x !== 'object' || x.off || !fin(+x.at) || !(now - +x.at <= RPA.staleMs) || now < +x.at - 60e3) return RP_NONE;
  const vd = x.res?.[key]?.vd;
  if (vd === 'bad') return Object.freeze({ minMul: 1, tAdd: RPA.tAdd, vd });
  if (vd === 'good') return Object.freeze({ minMul: RPA.minMul, tAdd: 0, vd });
  return RP_NONE;
}
// 최소 그림자 수 (줄여도 floorN 아래로는 안 감 · 늘리지는 않음)
export function rpMinN(n, a = RP_NONE) {
  const m = fin(+a?.minMul) && a.minMul > 0 && a.minMul <= 1 ? +a.minMul : 1;
  return Math.max(Math.min(+n || 0, RPA.floorN), Math.ceil((+n || 0) * m));
}
// t 기준: 나쁨 → +0.5 · 좋음 → 최소 1 (실전 증명은 늘 +)
export const rpT = (t, a = RP_NONE) => (a?.vd === 'good' ? Math.max(+t || 0, RPA.liveT) : +t || 0) + (fin(+a?.tAdd) && a.tAdd > 0 ? +a.tAdd : 0);
