// ⏳⭐ v228.236 대기 중이어도 매수: 회의 1등이 '조금 아래에서 사기'·'확인하고 사기'로 기다리는 동안에도 같은 회의의 다음 코인을 삼 (AI 0원)
//  예전: 엔진 결재 자리(st.pending)가 하나라 1등이 기다리면 ⭐·🧾 다음 코인을 건너뜀
//  지금: 1등을 잠깐 st.wq 로 옮겨 두고 → 다음 코인을 엔진 propose 그대로 삼 → 1등을 제자리로 (기다리는 값·시각 그대로)
//   · 다음 코인도 기다리게 되면 st.wq 에 두고 따로 확인 (엔진 checkDip·checkConfirm 그대로)
//   · 한도는 기다리는 주문까지 산 것으로 치고 셈 (보유 수·하루 횟수·오토 횟수·하루 손실) · 주문 직전 확인도 엔진 approve 그대로
//   · 대표님 결재를 기다리는 카드(대기 값 없음)·직접 주문 모드는 예전처럼 건너뜀
import { CONFIRM } from './entry.js';
import * as J from './journal.js';

export const WB = { dipSec: 3, lockMs: 90e3 };
export const isWaiting = p => !!p && p.status !== 'done' && !!(p.dip || p.confirm);
const auto = e => e.cfg?.mode !== 'hand' && !!(e.autoOn || e.scalpAuto);
const list = e => (Array.isArray(e.st.wq) ? e.st.wq : []);
const put = (e, p) => { e.st.wq = [...list(e).filter(x => x.id !== p.id), p]; };
const drop = (e, p) => { e.st.wq = list(e).filter(x => x.id !== p.id); };

// 기다리는 주문(ms)을 다 샀다고 치고 하나 더 살 수 있나 ('' 이면 됨)
export function wbWhy(e, ms) {
  const c = e.cfg, held = new Set(e.st.positions.map(p => p.market)), add = new Set(ms.filter(m => !held.has(m))).size;
  if (held.size + add + 1 > c.maxOpen) return `동시 보유 한도(${c.maxOpen}개)`;
  if (e.st.day.trades + ms.length + 1 > c.maxTradesPerDay) return `오늘 매수 한도(${c.maxTradesPerDay}회)`;
  const aw = e.autoWhy(ms.length); if (aw) return aw;
  const eq = e.equity(), base = e.st.day.startEquity || eq, left = base * c.dailyLossPct / 100 + e.st.day.realized + e.dayUnreal();
  return left < eq * c.riskPerTradePct / 100 * (ms.length + 1) ? '오늘 손실 여유 부족' : '';
}

// 결재 자리를 q 로 바꿔 fn 을 하고, 원래 자리를 돌려놓음. 하고 난 뒤에도 기다리는 주문은 st.wq 에 남김
async function swap(e, q, fn) {
  const main = e.st.pending;
  if (main) put(e, main); // 도중에 앱이 꺼져도 1등 대기가 안 사라지게
  if (q) drop(e, q);
  e.st.pending = q; e.save();
  try { return await fn(); }
  finally {
    const rest = e.st.pending;
    if (main) {
      if (rest && rest !== main) { if (isWaiting(rest)) put(e, rest); else e.closeAsk(null, '다른 주문이 기다리는 중'); }
      drop(e, main); e.st.pending = main;
    }
    e.save();
  }
}

// 따로 둔 대기 주문 확인 (엔진 점검마다 · 눌림 3초 · 확인 10초)
export async function wqTick(e, now = Date.now()) {
  if (!list(e).length || e.wbL) return null;
  e.wbL = 1;
  try {
    if (!auto(e) || e.st.kill || e.ph().phase !== 'trade') {
      for (const q of list(e)) await swap(e, q, () => e.closeAsk(null, '새 매수를 멈춤'));
      return 'clear';
    }
    if (!e.st.pending && !e.busy && !(e.buyN > 0)) { const q = list(e)[0]; drop(e, q); e.st.pending = q; e.save(); return 'move'; } // 자리가 비면 엔진이 직접 확인
    if (!isWaiting(e.st.pending)) return null;
    e.wbAt ||= {};
    for (const q of list(e)) {
      if (now - (e.wbAt[q.id] || 0) < (q.dip ? WB.dipSec : CONFIRM.everySec) * 1e3) continue;
      e.wbAt[q.id] = now;
      if (q.dip) {
        const px = +(await e.api.ticker(q.market))?.[0]?.trade_price;
        if (!(px > 0 && px <= q.dip.px) && !(now > q.dip.until)) continue;
      }
      await swap(e, q, () => (q.dip ? e.wbDip() : e.wbConfirm()));
      if (!list(e).some(x => x.id === q.id)) delete e.wbAt[q.id];
    }
    return 'check';
  } finally { e.wbL = 0; }
}

export function wbInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.wbInst) return;
  if (['proposeExtra', 'checkDip', 'checkConfirm', 'tick'].some(k => typeof P[k] !== 'function')) return;
  P.wbInst = 1;
  const x0 = P.proposeExtra, t0 = P.tick;
  P.wbDip = P.checkDip; P.wbConfirm = P.checkConfirm;
  // 자리를 바꾸는 동안 엔진이 다른 코인을 1등으로 잘못 보지 않게 한 번에 하나만
  for (const [k, o] of [['checkDip', 'wbDip'], ['checkConfirm', 'wbConfirm']]) P[k] = async function (...a) {
    if (this.wbL) return null;
    this.wbL = 1;
    try { return await this[o](...a); } finally { this.wbL = 0; }
  };
  P.proposeExtra = async function (x, ...a) {
    if (!isWaiting(this.st.pending) || !auto(this)) return x0.call(this, x, ...a);
    for (const t = Date.now(); this.wbL && Date.now() - t < WB.lockMs;) await new Promise(r => setTimeout(r, 100));
    const p = this.st.pending, ms = [p, ...list(this)].filter(Boolean).map(q => q.market);
    if (this.wbL || !isWaiting(p) || ms.includes(x.market)) return x0.call(this, x, ...a);
    const why = wbWhy(this, ms);
    if (why) { this.ui.say('GUARD', `⭐ ${x.name} 추가 매수는 ${why} 때문에 건너뜁니다 (기다리는 주문 ${ms.length}개 포함).`); return 'block'; }
    this.wbL = 1;
    try {
      this.ui.say('GUARD', `⭐ ${p.name}은 계속 기다리고, ${x.name}은 따로 삽니다.`);
      return await swap(this, null, async () => {
        const no = x.mj ? this.mjWhy(ms) : this.extraWhy(p.market, true); // 엔진 proposeExtra 와 같은 확인
        if (no) { this.ui.say('GUARD', `⭐ ${x.name} 추가 매수는 ${no} 때문에 건너뜁니다.`); return 'block'; }
        const out = await this.propose({ ...x, via: x.via || this.viaFor(x.market) }), q = this.st.pending;
        if (isWaiting(q) && q.market === x.market) q.meet = a[0]; // 기다리면 지금 '샀음'으로 안 세고, 사거나 취소될 때 한 번만 (closeAsk)
        else if (out !== 'busy') J.addOutcome(out || 'buy', a[0]);
        return out || 'buy';
      });
    } finally { this.wbL = 0; }
  };
  P.tick = async function (...a) {
    try { await wqTick(this); } catch (e) { this.log?.(`대기 주문 확인 실패: ${e.message}`); }
    return t0.apply(this, a);
  };
}
