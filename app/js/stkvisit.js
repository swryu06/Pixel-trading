// 📡 v228.174 지훈(코인 보유 감시 직원 WATCH)이 주식 매도 역할도 함 → 주식 매도가 잡히거나 체결되면 B1 연구소 📈 주식 구석에 잠깐 들름 (그림만)
//  들어옴(입구 → 태민 책상 옆) → 말풍선 서 있기 → 나감 · 한 번에 30초 · 코인 지훈 코드(사무실 매도 회의 등)는 안 건드림
//  1층 사무실 자리 '📈 B1' 표시는 이번엔 안 함 (코인 사무실 그리기를 안 건드리려고 · 말풍선만)
export const VISIT = Object.freeze({ ms: 30e3, walkMs: 4e3 });
export const STK_VISIT_FROM = Object.freeze({ x: -7.6, z: 3.0 }); // 연구소 왼쪽 입구 쪽 길
export const STK_VISIT_AT = Object.freeze({ x: -3.0, z: 4.45 }); // 태민 책상 옆 (주식 깔개 뒤쪽)
let V = null;
export function stkVisitPing(text, now = Date.now()) { V = { text: String(text || '📡 지훈: 주식 매도').slice(0, 60), at: now, until: now + VISIT.ms }; return { ...V }; }
export function stkVisitClear() { V = null; }
// 지금 들른 상태 (없으면 null) · k: 0~1 (입구 → 자리) · 지나면 저절로 없어짐
export function stkVisitNow(now = Date.now()) {
  if (!V) return null;
  if (now >= V.until || now < V.at) { V = null; return null; }
  const e = now - V.at, left = V.until - now;
  const phase = e < VISIT.walkMs ? 'in' : left < VISIT.walkMs ? 'out' : 'stand';
  const k = phase === 'in' ? e / VISIT.walkMs : phase === 'out' ? left / VISIT.walkMs : 1;
  const x = STK_VISIT_FROM.x + (STK_VISIT_AT.x - STK_VISIT_FROM.x) * k, z = STK_VISIT_FROM.z + (STK_VISIT_AT.z - STK_VISIT_FROM.z) * k;
  return { text: V.text, phase, k, x, z, walking: phase !== 'stand' };
}
// 사건 → 들를지 (📡 지훈 매도 계획·체결만)
export function stkVisitText(evs) {
  for (const e of Array.isArray(evs) ? evs : []) {
    if (e?.kind === 'plan' && (e.act === 'sell' || e.act === 'trim')) return `📡 ${e.sym} ${e.act === 'trim' ? '🔒 줄이기' : '전량 매도'} 계획`;
    if (e?.kind === 'fill' && e.side === 'sell') return `📡 ${e.sym} 매도 체결`;
    if (typeof e === 'string' && e.startsWith('📡 지훈')) return e.replace(/^📡 지훈: ?/, '📡 ').slice(0, 40);
  }
  return '';
}
