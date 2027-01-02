// 🌊 v228.288 스윙 실전 (C안만 · AI 0번 · 15,000원 고정) ⚙ swingC 'on'(기본) | 'off'
//  사기: swing.js 가 신호를 찾으면 (거래대금 상위 8개 · 1시간봉이 20일 최고가 돌파 · 비트코인 50일 평균 위) 그 코인으로 회의를 바로 엶
//        → 회의(meetone.js)에서 4명 투표 → 승우가 살지 말지 → 이 신호면 스윙, 아니면 스캘핑 → 회의와 같은 주문 길 (여기서는 주문 안 함)
//  팔기: 손절 −1.2% · 24시간 뒤 +1% 가 안 되면 정리 · 아니면 72시간 · 고정 목표 없음 (+100% 는 숫자 칸 채우기) · 매도 회의 없음
//  파는 일은 엔진의 시간 정리 길이 함: 여기서는 24시간에 한 번 보고 '시간 다 됨' 표시만 (스스로 안 팖)
import { SWH, SW_ABC } from './swing.js';
import { roWatch } from './store.js';
import { nameOf } from './names.js';
const arr = v => (Array.isArray(v) ? v : []);
export const SWC = Object.freeze({ everyMs: 5e3, pxMs: 90e3 });
export const swcHeld = eng => arr(eng?.st?.positions).filter(p => p?.big4?.c24).length;
export const swcGot = (eng, r) => arr(eng?.st?.positions).find(p => p?.market === r.m && p.big4?.c24 && p.openedAt >= r.T) || null; // 이 신호로 산 것
// 신호 코인으로 회의 열기 → 까닭 글자 ('meet' 열었음)
export async function swcMeet(eng, r) {
  if (roWatch() || eng?.roOn || !eng?.timer) return 'off'; if (eng.busy || eng.waitIn || eng.st?.pending || eng.buyN > 0 || typeof eng.earlyMeet !== 'function') return 'busy'; if (eng.heldOf?.(r.m)) return 'held';
  if (eng.st.kill || eng.down || eng.ph()?.phase !== 'trade') return 'gate';
  const name = eng.names?.[r.m] || nameOf(r.m.slice(4));
  await eng.earlyMeet({ kind: 'meet', focus: [{ market: r.m, name }], who: 'SIM', text: `🌊 ${name} 20일 최고가 돌파! 비트코인도 50일 평균 위예요. 바로 회의를 열어요.` }); return 'meet';
}
// 24시간 점검: 한 번만 · 값을 못 읽으면 다음에
export function swcTick(eng, now = Date.now()) {
  if (roWatch() || eng?.roOn) return 0; const q = arr(eng?.polls).at(-1); if (!(q && now - q.at <= SWC.pxMs)) return 0; let n = 0;
  for (const p of arr(eng.st?.positions)) {
    if (p?.big4?.c24 !== 1 || !(now - p.openedAt >= SW_ABC.flatMs)) continue; const px = +q.px?.[p.market]; if (!(px > 0) || !(p.entry > 0)) continue;
    const flat = px < p.entry * (1 + SW_ABC.flat / 100), h = SW_ABC.flatMs / 60e3; p.big4 = { ...p.big4, c24: flat ? 3 : 2, ...(flat ? { maxMin: h } : {}) }; if (flat) p.maxMin = h; n++;
    eng.ui?.say?.('WATCH', flat ? `🌊 ${p.name}: 24시간 동안 +${SW_ABC.flat}%를 못 넘었어요. 정리해요.` : `🌊 ${p.name}: 24시간 점검 통과. 72시간까지 들고 가요.`);
  }
  if (n) eng.save?.(); return n;
}
export function swcInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__swcIn || typeof P.tick !== 'function') return; P.__swcIn = 1; SWH.live = swcMeet; SWH.held = swcHeld; SWH.got = swcGot; const tk = P.tick; let t0 = 0;
  P.tick = Object.assign(function (...a) { try { const n = Date.now(); if (n - t0 >= SWC.everyMs || n < t0) { t0 = n; swcTick(this, n); } } catch { /* 다음에 */ } return tk.apply(this, a); }, tk); // swingC 를 꺼도 이미 산 것은 끝까지 봄
}
