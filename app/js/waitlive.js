// 📈 v228.14 대표님 '대기 끝났으면 이거 없애줘': 차트 칩·선에 쓰는 대기가 아직 살아 있는지 (순수 · 엔진·서버·폰 같은 셈)
//  대기 작전 (st.waits): 끝난 시각(end)이 지났거나 · 이미 산 코인(보유 → 매수·손절·익절 선)이면 뺌
//   end = 서버가 보낸 end · 없으면 expiresAt · 눌림에 닿은 작전은 닿은 뒤 BOUNCE_MIN 분까지 (engine-rules BOUNCE.maxMin 과 같은 셈 · 닿은 시각을 모르면 expiresAt + 10분)
//   서버 st 가 묵어도(새 st 가 안 옴) 폰이 시각으로 버림
//  🐘 큰 코인 눌림·반등 대기 (bw): 보유 코인이면 뺌 · at(봉 받은 시각)이 40분 넘게 묵었으면 뺌 (biglane BIG_WAIT.freshMin 과 같음)
export const BOUNCE_MIN = 10;
export const BW_FRESH_MIN = 40;
const MKT_RE = /^KRW-[A-Z0-9]{1,20}$/;
const heldSet = h => (h instanceof Set ? h : new Set((Array.isArray(h) ? h : []).map(x => (typeof x === 'string' ? x : x?.market)).filter(Boolean)));
export function waitEndAt(w) {
  if (+w?.end > 0) return +w.end;
  const ex = +w?.expiresAt > 0 ? +w.expiresAt : Infinity;
  if (!w?.touch || typeof w.touch !== 'object') return ex;
  const t = +w.touch.at > 0 ? +w.touch.at + BOUNCE_MIN * 60e3 : ex + BOUNCE_MIN * 60e3;
  return Math.max(ex, t);
}
export const waitLive = (w, now = Date.now(), held = null) => !!w && !w.sh /* 🔧 v228.30 검사: 👻 그림자 눌림(주문 없음)은 칩·선·서버 보기에 안 그림 */ && typeof w.market === 'string' && MKT_RE.test(w.market) && +w.entry > 0 && !(now > waitEndAt(w)) && !heldSet(held).has(w.market);
export const liveWaits = (ws, { now = Date.now(), held = [] } = {}) => { const h = heldSet(held); return (Array.isArray(ws) ? ws : []).filter(w => waitLive(w, now, h)); };
export const liveBig = (bw, { now = Date.now(), held = [] } = {}) => { const h = heldSet(held); return (Array.isArray(bw) ? bw : []).filter(b => b && typeof b.m === 'string' && !h.has(b.m) && !(+b.at > 0 && now - +b.at > BW_FRESH_MIN * 60e3)); };
