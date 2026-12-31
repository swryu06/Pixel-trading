// ✂ v228.239 지훈 50% 분할 익절 (대표님 지시: 실전) — 처음 목표가에 닿으면 진짜로 반을 팔고, 남은 반은 본절 스탑 + 추적 스탑
//  대상: 산 금액 10,500원↑ 인 회의·하준 보유 (유진·🐘·📦·📈 3단계·직접 주문은 제 매도 계획 그대로)
//  ① 반 매도: 엔진 close 의 'partial' 길 그대로 → 실제 체결된 양만큼 남은 수량·산 돈을 줄임 (일부 체결도 맞음)
//  ② 남은 반: 손절선 ≥ 산 값 +0.15% (왕복 비용이 더 크면 그 값) · 최고가 따라 올림 (폭 = 처음 손절 폭, 0.8~3%) · 시간 한도는 그대로
//  ③ 반쪽 둘 중 하나라도 5,250원 밑이면 (빗썸 최소 5,000원 + 5%) 전부 익절 · 반 매도가 3번 실패해도 전부 익절
//  엔진의 '반쪽 6,000원' 기준은 다른 매도에 그대로 두고, 이 매도만 5,250원으로 봄 (engine.js 는 안 바꿈 · lots.js 가 jhHalf 로 감쌈)
//  손절·비상 정지·하루 한도·30분 쿨다운은 안 건드림 · ⚙ jhSplit 'on' | 'off' · AI 0원
import { roundTripPct, isDeskPos, isTkPos, isSqzhPos } from './risk.js';
import { laneTeam } from './codebuy.js';

export const JS = Object.freeze({ minCost: 10500, frac: 0.5, minLeg: 5250 /* 🧱 v228.240 5,050 → 5,250: 급락해도 5,000원 밑으로 안 남게 */, bePct: 0.15, tries: 3 });
export const jsOn = cfg => cfg?.jhSplit !== 'off';
const costOf = p => +p?.origCost || +p?.cost || 0;
// 이 보유가 분할 익절 대상인가 (금액 · 갈래 · 아직 안 나눔)
export const jsOk = (p, cfg) => jsOn(cfg) && !!p && +p.entry > 0 && +p.qty > 0 && p.mode !== 'hand' && !p.srv && !p.hodl && !p.jhs?.off && !p.ran && !p.partialDone && !p.halfDone
  && costOf(p) >= JS.minCost * 0.999 && laneTeam(p.via) !== 'yujin' && !isDeskPos(p) && !isTkPos(p) && !isSqzhPos(p) && !p.dk && !p.tk && !p.big4 && !p.dca && !p.tp3 && !p.grid && !p.scout;
export const jsBe = (p, cfg) => p.entry * (1 + Math.max(JS.bePct, roundTripPct(cfg) || 0) / 100);
// 지금 값 px 에서 나눌 수 있나: 파는 반 · 남는 반 (본절 값으로 떨어져도) 모두 5,250원↑
export const jsLegs = (p, px, cfg) => p.qty * JS.frac * px >= JS.minLeg && p.qty * (1 - JS.frac) * Math.min(px, jsBe(p, cfg)) >= JS.minLeg;
const say = (e, t) => { try { e.ui?.say?.('WATCH', t); } catch { /* 말만 */ } };
const f0 = n => Math.round(n).toLocaleString('ko-KR'), fp = n => (n >= 100 ? f0(n) : String(+(+n).toPrecision(5)));

// 반 판 뒤: 남은 반을 본절 + 추적으로 (손절선은 올리기만)
export function jsDone(e, pos) {
  const j = pos?.jhs; if (!j || j.done || !pos.partialDone) return false;
  j.done = 1; j.q1 = +pos.qty; const o = (pos.outs || []).at(-1); if (o?.[1] > 0) j.px = +o[1];
  pos.stop = Math.max(+pos.stop || 0, jsBe(pos, e.cfg)); if (pos.scalp) { pos.ran = true; pos.checked = true; }
  e.save?.();
  say(e, `✂ ${pos.name || pos.market} 반(50%) 팔았어요 (약 ${f0((j.q0 - pos.qty) * (j.px || pos.entry))}원). 남은 약 ${f0(pos.qty * (j.px || pos.entry))}원은 손절선 ${fp(pos.stop)}원(본절 위)에 두고, 최고가에서 ${(+pos.trailPct || 0).toFixed(1)}% 빠지면 팔게요.`);
  return true;
}
// 엔진 close 감싸기 (lots.js 가 설치): 분할 익절 매도만 반을 팖 · 그 밖은 그대로 지나감
export function jhHalf(c) {
  return async function (pos, why, px, fraction = 1) {
    const j = pos?.jhs; if (why !== 'partial' || !j?.on || j.done || pos.mode === 'hand') return c.call(this, pos, why, px, fraction);
    if (!jsLegs(pos, px, this.cfg)) { j.off = 1; return c.call(this, pos, 'target', px, 1); } // 다시 파는 사이 값이 내려 반쪽이 최소 주문 밑 → 전부
    const b = this.broker, own = Object.prototype.hasOwnProperty.call(b, 'sell'), s0 = b.sell, q0 = +pos.qty; let job;
    b.sell = (st, p, pr, w, o) => s0.call(b, st, { ...p, qty: q0 * JS.frac }, pr, w, { ...o, whole: false }); // close 는 여기까지 기다리는 곳이 없음 (lots.js sellBoth 와 같은 방법)
    try { job = c.call(this, pos, why, px, 1); } finally { if (own) b.sell = s0; else delete b.sell; }
    await job;
    if (!(this.st.positions || []).includes(pos)) return;
    if (pos.qty < q0 * 0.999) { jsDone(this, pos); return; }
    if (pos.sellAgain?.why === 'partial') { // 안 팔림: 결과를 모르는 주문이 남았으면 반만 다시 확인 · 아니면 다음 목표가 도달 때 다시
      let open = false; try { open = (b.leftover?.(this.st) || []).some(x => x?.side === 'ask' && x.posId === pos.id); } catch { open = true; }
      if (open) pos.sellAgain.frac = JS.frac; else delete pos.sellAgain;
      j.f = (j.f || 0) + 1; this.save?.();
    }
  };
}
// 첫 목표가 → 반 팔기 · true = 이 신호를 처리함
async function first(e, pos, px) {
  if (!jsOk(pos, e.cfg) || !(px > jsBe(pos, e.cfg)) || !e.st.positions.includes(pos)) return false;
  if (e.closing?.has(pos.id) || e.sellBusy?.has(pos.id) || pos.adding || pos.sellAgain) return true; // 다른 매도·추가 매수가 도는 중 → 다음 점검
  if (pos.xw) return false; // ⚖ 5분 더 보는 중
  if ((pos.jhs?.f || 0) >= JS.tries || !jsLegs(pos, px, e.cfg)) {
    say(e, `✂ ${pos.name || pos.market} 목표가 도달: ${(pos.jhs?.f || 0) >= JS.tries ? '반 매도가 계속 안 돼서' : '반으로 나누면 빗썸 최소 5,000원이 안 돼서'} 전부 익절해요.`);
    pos.jhs = { ...pos.jhs, off: 1 }; pos.noteDone = Date.now(); await e.close(pos, 'target', px); return true;
  }
  if (Date.now() - (e.sellFailAt?.[pos.id] || 0) < 10e3) return true;
  pos.jhs = { ...pos.jhs, on: 1, at: Date.now(), q0: +pos.qty, px }; e.save?.(); // 보내기 전에 적음 (꺼져도 이어서 맞춤)
  await e.close(pos, 'partial', px, JS.frac); return true;
}
// 판 거래에 남기는 비교: 목표가에서 전부 팔았을 때보다 몇 원 · 몇 % (판 돈 기준)
export function jsCmp(pos, exit) { const j = pos?.jhs, c = costOf(pos); if (!j?.done || !(j.px > 0) || !(exit > 0) || !(c > 0)) return null; const k = +pos.qty * (exit - j.px); return { px: j.px, k: Math.round(k), d: Math.round(k / c * 1e5) / 1e3 }; }

export function jsInstall(e, { on = () => true } = {}) {
  if (!e || e.__jsOn || typeof e.sellMeeting !== 'function' || typeof e.exitAct !== 'function') return false; e.__jsOn = true;
  const ok = () => { try { return on() && !e.roOn; } catch { return false; } };
  const sm = e.sellMeeting, xa = e.exitAct, wc = e.wallClose, tk = e.tick, tl = e.tlOk;
  e.sellMeeting = async function (pos, sig, px, pre) { if (sig === 'target' && ok() && await first(this, pos, px)) return { act: 'code', code: true }; return sm.call(this, pos, sig, px, pre); };
  e.exitAct = async function (pos, why, px, was) { if ((why === 'target' || why === 'partial') && pos && !pos.scalp && ok() && await first(this, pos, px)) return undefined; return xa.call(this, pos, why, px, was); };
  if (typeof tl === 'function') e.tlOk = function (p) { return !(jsOk(p, this.cfg) && ok()) && tl.call(this, p); }; // 🎯 목표가에 전량을 미리 걸지 않음 (걸려 있으면 tplimit 가 취소·확인)
  e.wallClose = function (pos, trade, ...a) {
    try { const r = trade && jsCmp(pos, +trade.exit); if (r) { trade.jhs = r; say(this, `✂ ${pos.name || pos.market} 남은 반까지 다 팔았어요. 목표가에서 전부 판 것보다 ${r.k >= 0 ? '+' : '−'}${f0(Math.abs(r.k))}원.`); } } catch { /* 비교 기록만 */ }
    return typeof wc === 'function' ? wc.call(this, pos, trade, ...a) : undefined;
  };
  if (typeof tk === 'function') e.tick = async function (...a) { try { if (ok()) for (const p of this.st.positions) if (p.jhs?.on && !p.jhs.done && p.partialDone) jsDone(this, p); } catch { /* 다음 점검 */ } return tk.apply(this, a); }; // 반 판 직후 앱이 꺼졌으면 이어서
  return true;
}
