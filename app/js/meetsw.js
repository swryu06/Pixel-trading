// 🔎 v228.270 정기회의 시완 검문 (실전) ⚙ siwanGate 'on'(기본) | 'off' · AI 0원
//  정기 분석에만: 시완 재정렬 점수(sim.rr)가 최근 훑은 코인의 상위 20% 안인 후보만 회의에 올림 · 하나도 없으면 회의를 안 엶
//  급변·업비트·시완 장면 같은 신호 회의 · 재회의 · 대표님이 누른 분석 · 유진·하준 코드 매수는 그대로
//  채점 기록(simcal)은 빼기 전 후보로 남김 → 뺀 코인도 계속 채점 · engine.js 는 안 바꿈
import { isScalp } from './sim.js';
import { simcal } from './journal.js';
export const SW = Object.freeze({ top: 0.2, last: 3000, min: 200, fix: -0.03 });
const fin = v => typeof v === 'number' && Number.isFinite(v);
export const swOn = cfg => !moOn(cfg) && cfg?.siwanGate !== 'off' && isScalp(cfg || {});
export const swRegular = eng => eng?.via === 'meet' && !eng.surging; // 정기 분석만
// 상위 20% 선 (순수) · 기록이 모자라면 고정 값
export function swCut(rows) {
  const v = (Array.isArray(rows) ? rows : []).slice(-SW.last).map(r => r?.rr).filter(fin).sort((a, b) => a - b);
  return v.length >= SW.min ? v[Math.floor(v.length * (1 - SW.top))] : SW.fix;
}
// 후보 나누기 (순수) · 시완 점수가 하나도 없으면(시완 추천 끔 등) null = 안 거름
export function swSplit(snap, cut) {
  const by = new Map((snap?.sim || []).map(s => [s.market, s.rr])), of = p => p.sim?.rr ?? by.get(p.market), P = snap?.picks || [];
  if (!P.some(p => fin(of(p)))) return null;
  const keep = P.filter(p => fin(of(p)) && of(p) >= cut); return { keep, out: P.length - keep.length };
}
import { moOn } from './meetline.js'; // 🪑 v228.277 새 회의는 점수로 안 거름
export function swInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__swIn || typeof P.v175Picks !== 'function') return; P.__swIn = 1; const pk = P.v175Picks, im = P.imMark, bs = P.bsTick;
  // 검문에서 빠진 코인은 회의를 안 본 것 → '같은 코인 20분' 지킴에 안 넣음 (신호 회의가 안 막히게) · 남은 코인만 검문 뒤에 적음
  if (typeof im === 'function') P.imMark = function (...a) { if (this.busy && swRegular(this) && swOn(this.cfg)) { this.__swM = a[0]; return; } return im.apply(this, a); };
  P.v175Picks = function (...a) {
    const r = pk.apply(this, a), snap = a[0], held = this.__swM; this.__swM = null;
    const mark = L => { if (held && typeof im === 'function') im.call(this, L); };
    if (!snap || !swRegular(this) || !swOn(this.cfg) || !snap.scalpRef || !snap.picks?.length) { mark(held); return r; }
    // 채점 기록을 남긴 바로 뒤에 (journal.js recordSimScalp 끝) 부름
    Object.defineProperty(snap, 'swGate', { configurable: true, enumerable: false, value: () => {
      delete snap.swGate; let x = null; try { x = swSplit(snap, swCut(simcal())); } catch { x = null; } // 못 세면 안 거름
      if (!x) { mark(held); return; } const n = snap.picks.length; snap.picks = x.keep; if (!x.keep.length) snap.__sw0 = 1; mark(x.keep.map(p => p.market));
      if (x.out) this.ui?.say?.('SIM', x.keep.length ? `🔎 시완 검문: 후보 ${n}개 중 점수 좋은 ${x.keep.length}개만 정기회의에 올려요 (${x.keep.slice(0, 5).map(p => p.name).join(', ')}).` : `🔎 시완 검문: 후보 ${n}개가 모두 점수가 낮아 이번 정기회의는 건너뛰어요 (AI 0원). 급등 같은 신호가 오면 바로 회의해요.`);
    } });
    return r;
  };
  // 검문으로 건너뛴 회의는 '매수 가뭄'으로 안 셈 (기준이 저절로 느슨해지지 않게)
  if (typeof bs === 'function') P.bsTick = function (...a) { return bs.apply(this, a[0]?.__sw0 ? [a[0], a[1], a[2] ?? Date.now(), false] : a); };
}
