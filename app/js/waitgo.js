// 🟢 v228.x 👔 조건 닿으면 그냥 삼 (대표님: "첫번째 눌렸는데 안 삼 · 두번째 대기주문이 있어서 안 사는 게 뭐야 그냥 사라고")
//  예전: 👔 조건 주문(acemore 4·7)·⏳ 승우 조건부(acecond)가 닿아도 같은 코인에 ⏳ 대기 작전(엔진 st.waits · 그림자 눌림 포함)이 있으면 'wait' 로 조건 주문을 취소
//  지금 (⚙ waitGo 켬 · 기본 / 끄면 예전 그대로):
//   · 같은 코인 작전이 여럿이면 먼저 닿은 쪽이 삼 → 산 뒤(엔진 propose 가 'buy'·'probe') 그 코인의 다른 작전(⏳ 대기 · 👔 조건 · ⏳ 조건부)은 '정리'(merged)
//     → 같은 코인을 두 작전이 따로 두 번 사지 않음 (어느 길로 샀든 · 사고 있는 작전 자신은 x.going 으로 뺌)
//   · 막는 관문(하루 손실 · 브레이커 · 새 매수 멈춤 · 공지 · 한 코인 한도 · 손실 중 물타기 · 현금 · 손절 폭 · 스프레드 · 보유 수)은 propose 안에서 그대로
//  가벼운 모듈 (acemore wgOn · waitscore waitEnd) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈
import { wgOn } from './acemore.js';
import { waitEnd } from './waitscore.js';

export { wgOn };
// 그 코인의 다른 작전들 [{ k: 'wait'|'am'|'ac', o }] (self · 사고 있는 것 · 끝난 것 빼고)
export function wgOthers(eng, m, self = null) {
  if (!eng || !m || !wgOn(eng.cfg)) return [];
  const out = [];
  for (const w of eng.st?.waits || []) if (w && w.market === m && w !== self) out.push({ k: 'wait', o: w });
  for (const o of eng.amOn || []) if (o && o.m === m && o !== self && !o.done && !o.going) out.push({ k: 'am', o });
  for (const o of eng.acOn || []) if (o && o.m === m && o !== self && !o.done && !o.going) out.push({ k: 'ac', o });
  return out;
}
// 산 뒤: 그 코인의 다른 작전 정리 → 정리한 수
export function wgMerge(eng, m, self = null, now = Date.now()) {
  const L = wgOthers(eng, m, self); if (!L.length) return 0;
  let n = 0;
  const ws = L.filter(x => x.k === 'wait').map(x => x.o);
  if (ws.length) {
    try { eng.st.waits = (eng.st.waits || []).filter(w => !ws.includes(w)); for (const w of ws) { try { waitEnd(w.wl, 'merged', now); } catch { /* 채점만 */ } n++; } eng.save?.(); } catch { /* 작전은 그대로 */ }
  }
  try { if (Array.isArray(eng.nmW) && eng.nmW.some(w => w?.m === m)) eng.nmW = eng.nmW.filter(w => w?.m !== m); } catch { /* 기록만 */ } // ⏳ 한 봉 더 보기도 (🛎 바닥 매수와 같게)
  for (const { k, o } of L) {
    if (k === 'am') { try { eng.amEnd?.(o, 'merged', now); n++; } catch { /* 기록만 */ } }
    if (k === 'ac') { try { eng.acEnd?.(o, 'merged', now); n++; } catch { /* 기록만 */ } }
  }
  return n;
}
export function wgInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.wgInst) return;
  P.wgInst = 1;
  P.wgOthers = function (m, self = null) { try { return wgOthers(this, m, self); } catch { return []; } };
  const p0 = P.propose;
  if (typeof p0 === 'function') P.propose = async function (...a) {
    const out = await p0.apply(this, a);
    try {
      const res = a[0];
      if ((out === 'buy' || out === 'probe') && res?.market && wgOn(this.cfg) && !this.busyFloor) { // 🛎 바닥 매수는 자기가 같은 코인 작전을 'floor' 로 끝냄
        const n = wgMerge(this, res.market, null);
        if (n) this.ui?.say?.('ACE', `👔 ${res.name || res.market}: 샀으니 같은 코인 다른 작전 ${n}개는 정리해요 (두 번 안 삼)`);
      }
    } catch { /* 매매 그대로 */ }
    return out;
  };
}
