// 🪶 v228.276 서버가 느릴 때 짐 덜기 (서버 페이지만)
//  · 화면: 서버엔 보는 사람이 없어서 10초에 한 번만 그림 (예전: 1초마다 + 저장할 때마다 · 폰에 보내는 숫자는 화면이 아니라 엔진에서 나감)
//  · 공부: 5초 점검이 5초 넘게 밀리면 차트 모으기·자리 1년 성적·유진 공부·점수 배우기를 미룸 → 보유 감시·손절이 먼저
//  · 아예 멈추지는 않음: 미루는 동안에도 일마다 10분에 한 번은 함 · 점검이 2분 동안 제때 돌면 저절로 풀림
export const LS = Object.freeze({ lagMs: 5e3, calmMs: 120e3, onceMs: 10 * 60e3, drawMs: 10e3 });
let lateAt = 0; const ran = new Map();
// 점검이 밀린 시간 (srvhealth.js 가 점검마다 알려 줌)
export function lsNote(lagMs, now = Date.now()) { if (lagMs >= LS.lagMs) lateAt = now; }
export const lsSlow = (now = Date.now()) => lateAt > 0 && now >= lateAt && now - lateAt < LS.calmMs;
// 이 공부를 지금 미룰까 (true = 이번은 건너뜀)
export function lsHold(key, now = Date.now()) {
  const was = ran.get(key);
  if (!lsSlow(now)) { ran.set(key, now); return false; }
  if (was == null || now - was >= LS.onceMs || now < was) { ran.set(key, now); return false; }
  return true;
}
export function _resetLs() { lateAt = 0; ran.clear(); }
// 그리기 줄이기: on() 이 참이면 every 에 한 번만 · 거짓(폰)이면 그대로
export function thinDraw(draw, { on = () => false, every = LS.drawMs, now = () => Date.now() } = {}) {
  let at = -Infinity;
  return (...a) => { if (on()) { const t = now(); if (t >= at && t - at < every) return; at = t; } return draw(...a); };
}
