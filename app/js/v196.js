// 🧨🛑🎚 v196 매수 직전 점검 (엔진 메서드 · 코드 · AI 0원 · 덜 사게만 함)
//  ① 🧨 진짜 하락: 그 코인이 지지 아래로 진짜 무너진 뒤 30분은 안 삼 (⚙ chartScalp 켬)
//  ② 🛑 손절이 너무 멂: 📐 자리 계획의 구조 손절(무효선) 거리 > 손실 한도(⚙ maxLossPct 1.5%) → 안 삼 · 주문 손절 폭이 한도를 넘어도 안 삼 (넓히지 않음)
//  ③ 🎚 확신도 관문: 자동 매수에서 확신도 < 문턱(처음 60 · 50~80 학습) → 안 삼 · 막은 것은 👻 '샀다면'으로 채점해 문턱 학습에 씀
import * as J from './journal.js';
import { addGhost, ghosts } from './autopsy.js';
import { rdBlocked, capOf, suOn, SU_KO } from './setups.js';
import { confOf, confLine, cgOn, cgThr, cgMaybe, cgReady, CG } from './confgate.js';

const fin = Number.isFinite;
// 이 후보 확신도 재료 (회의 점수판 줄 · 승우 · 다인 · 📐 자리)
export function confInput(res) {
  const b = res?.board?.find(x => x.market === res.market) || null, su = res?.pick?.su || null;
  return { su: su?.id ? su : null, cnK: fin(b?.cnK) ? b.cnK : fin(res?.cnK) ? res.cnK : null, ip: res?.ip || null, ace: fin(res?.ace?.confidence) ? res.ace.confidence : null, mtf: fin(b?.mtf) ? b.mtf : fin(res?.mtf) ? res.mtf : null };
}
export const methods = {
  // 돌려줌: '' (통과) · 'rdrop' · 'sufar' · 'lowconf' · res.cfd 에 확신도를 붙임
  v196Pre(res, price, scoutPos = null) {
    try {
      const now = Date.now(), auto = (this.autoOn || this.scalpAuto) && this.cfg.mode !== 'hand';
      if (suOn(this.cfg)) {
        const u = Math.max(rdBlocked(res.market, now) || 0, res.pick?.su?.rd?.until > now ? res.pick.su.rd.until : 0);
        if (u > now) { this.ui.say('GUARD', `🧨 ${res.name}: 지지 아래로 진짜 무너진 봉(거래대금 1.5배↑ · 아래쪽 마감)이 나와 ${Math.ceil((u - now) / 60e3)}분 동안 안 삽니다.`); return 'rdrop'; }
        const cap = capOf(this.cfg), raw = res.plan?.su ? res.plan.suRaw : null;
        if (fin(raw) && raw > cap + 1e-9) { this.ui.say('GUARD', `🛑 ${res.name}: 손절이 너무 멀어 안 삼 (📐 ${SU_KO[res.plan.su] || res.plan.su} 무효선까지 −${raw.toFixed(2)}% > 손실 한도 ${cap}%).`); return 'sufar'; }
      }
      const c = confOf(confInput(res)); res.cfd = { v: c.v, thr: cgThr(), line: confLine(c) };
      if (!cgReady(c) || !cgOn(this.cfg) || !auto || res.via === 'rescue') return ''; // 직접 결재는 보여만 줌 · 🔍 구조 매수는 승우 확신이 만든 값이라 안 봄 (따로 증명된 길)
      if (c.v < res.cfd.thr) {
        const g = this.ghostOf?.(res.pick, res.plan); if (g) addGhost({ ...g, kind: 'skip', type: 'lowconf', cfv: c.v }, now, CG.ghost);
        this.ui.say('GUARD', `🎚 ${res.name}: 확신도 ${c.v} < 문턱 ${res.cfd.thr} → 승우가 사자고 해도 안 삽니다 (${res.cfd.line}).`);
        return 'lowconf';
      }
      return '';
    } catch { return ''; }
  },
  // 🎚 문턱 학습 (10분마다 · 채점된 줄 20개 늘 때마다)
  cgTick(now = Date.now()) {
    if (now - (this.cgAt || 0) < 10 * 60e3) return null;
    this.cgAt = now;
    try { const r = cgMaybe(J.trades(), ghosts(CG.ghost), now); if (r?.changed) this.ui.say('ACE', `🎚 확신도 문턱 ${r.from} → ${r.to} (채점된 ${r.n}줄 · 날짜마다 평균이 가장 좋은 문턱 · 후보 30%↑ 남김)`); return r; } catch { return null; }
  },
};
