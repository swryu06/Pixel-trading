// 🏎 v228.260 시완 신호 패스트트랙 (대표님 결정 · 실전 · 코드 · AI 0원) ⚙ fastTrack 'on' | 'off'
//  승우가 소액(6,000원)으로 결재한 회의 매수는 승인 뒤에 또 기다리거나 막지 않고 바로 삼:
//   ⏱ 회의 가격 대기 · 🪝 추격 눌림 대기 · 🔬 0.3% 아래 대기 · ⏳ 1분봉 확인 · 📏 호가÷손절 · 🧨 진짜 하락 · 😴 자리 성적 쉼
//  그대로 막음: 서진 치명 위험 4개 · 가진 코인 · 손절이 한도보다 멂 · 목표가 비용보다 작음 · 회의 중 1% 넘게 움직임 · 비상 정지 · 하루 손실 · 보유 수 · 하루 횟수
//  engine.js 는 안 바꿈 (밖에서 감쌈)
import { ftOn, ftFull, ttEng, ttKo, TAG } from './twotier.js';
import { driftGate, driftCheck } from './entry.js';
import { suCapOf } from './setups.js';
const ttOf = r => r?.ai?.tt || (/^w(ait|break)$/.test(r?.via || '') ? r.pick?.tt : '') || '';
export const ftGo = (e, r) => { try { return ftOn(e?.cfg) && !!ttOf(r) && !r.forceProbe && !r.bigIn && (!e.heldOf?.(r.market) || ttOf(r).split(',').includes('add') /* ➕ v228.263 */); } catch { return false; } };
// 🏎 v228.261 평소 크기로 결재했는데 주문 직전 '조심' 점검(진짜 하락·자리 쉼·가격 대기·호가÷손절)에 걸린 것 → 안 사거나 기다리는 대신 6,000원 (1시간 5번을 채웠으면 예전 그대로)
export const ftSave = (e, r) => { try { return ftOn(e?.cfg) && !!(e.autoOn || e.scalpAuto) && r?.decision === 'BUY' && !!r.ace?.ks && !ttOf(r) && !!r.plan && !r.forceProbe && !r.probe && !r.bigIn && !r.extra && !e.heldOf?.(r.market) && !ftFull(); } catch { return false; } };
const soften = (e, r, k) => {
  r.ai = { ...(r.ai || {}), tt: k, mc6: 1, tag: TAG.ft }; r.plan = { ...r.plan, sm6: 1 }; // sm6: 주문 직전에 6,000원으로 (smallbuy.js)
  try { e.ui?.say?.('ACE', `🏎 ${r.name}: 결재는 났고 ${ttKo(k)}에만 걸려 → 막지 않고 6,000원만 삽니다.`); } catch { /* 말만 */ }
};
export function ftInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__ftIn) return; P.__ftIn = 1; const picks = new WeakSet(), full = new WeakMap();
  const wrap = (k, f) => { const o = P[k]; if (typeof o === 'function') P[k] = Object.assign(function (...a) { return f.call(this, o, a); }, o); };
  wrap('tick', function (o, a) { ttEng(this); return o.apply(this, a); });
  wrap('cycle', function (o, a) { ttEng(this); return o.apply(this, a); });
  wrap('v196Pre', function (o, a) {
    const r = a[0], sv = !ftGo(this, r) && ftSave(this, r); if (!sv && !ftGo(this, r)) return o.apply(this, a);
    try { // 말 없이 먼저 봄 (확신도 관문은 빼고)
      const had = r.cfd; delete r.cfd; const e = Object.create(this, { autoOn: { value: false }, scalpAuto: { value: false }, ui: { value: Object.create(this.ui || null, { say: { value() {} } }) } }), v = o.apply(e, a);
      const k = v === 'rdrop' ? 'rd' : v === 's2rest' ? 'rest' : '', raw = r.plan?.su ? +r.plan.suRaw : NaN;
      if (sv) { if (had) r.cfd = had; if (!k || raw > suCapOf(this.cfg) + 1e-9) return o.apply(this, a); soften(this, r, k); return ''; }
      if ((v === '' && r.cfd) || (k && !(raw > suCapOf(this.cfg) + 1e-9))) { if (k) r.ai = { ...(r.ai || {}), tt: [...new Set([...ttOf(r).split(','), k])].join(',') }; if (!r.cfd && had) r.cfd = had; return ''; }
      if (had) r.cfd = had;
    } catch { /* 예전 점검 */ }
    return o.apply(this, a);
  });
  wrap('lateCheck', function (o, a) { return ftGo(this, a[0]) ? o.call(this, a[0], a[1] ?? Date.now(), { ...(a[2] || {}), noWait: true }) : o.apply(this, a); });
  wrap('driftWait', function (o, a) {
    const r = a[0]; let d = null; try { d = ftSave(this, r) && driftGate(this.cfg, a[2] ?? Date.now()).on ? driftCheck(r.pick, r.plan, a[1]) : null; } catch { d = null; }
    if (d) { soften(this, r, 'wait'); return null; } return o.apply(this, a);
  });
  wrap('chaseStart', function (o, a) { return ftGo(this, a[0]) ? false : o.apply(this, a); });
  wrap('sprCheck', function (o, a) {
    if (a[0] && picks.has(a[0])) return null;
    const x = o.apply(this, a), r = x?.skip && a[0] ? full.get(a[0]) : null; if (r && ftSave(this, r)) { soften(this, r, 'spr'); return null; } return x;
  });
  wrap('propose', async function (o, a) {
    const r = a[0];
    if (!ftGo(this, r)) {
      if (!ftSave(this, r)) return o.apply(this, a);
      let out; if (r.pick) full.set(r.pick, r); try { out = await o.apply(this, a); } finally { if (r.pick) full.delete(r.pick); }
      const p = this.st?.pending; if (p?.market !== r.market || !(p.dip || p.confirm) || !p.ai?.ks || p.topUp) return out;
      if (!p.ai.tt) { if (!ftSave(this, r)) return out; soften(this, r, 'wait'); p.ai = { ...p.ai, tt: r.ai.tt, mc6: 1, tag: TAG.ft }; p.plan = { ...(p.plan || {}), sm6: 1 }; }
      delete p.dip; delete p.confirm; this.save?.(); await this.approve('자동 승인 (패스트트랙)'); return out;
    }
    r.ai = { ...(r.ai || {}), tt: ttOf(r), mc6: 1, tag: TAG.ft }; if (r.pick) picks.add(r.pick);
    let out; try { out = await o.apply(this, a); } finally { if (r.pick) picks.delete(r.pick); }
    const p = this.st?.pending; if (p?.market !== r.market || !(p.dip || p.confirm) || p.ai?.tag !== TAG.ft) return out;
    delete p.dip; delete p.confirm; this.save?.(); // 🔬⏳ 기다리지 않음
    try { this.ui?.say?.('ACE', `🏎 ${r.name}: 소액(6,000원) 패스트트랙이라 기다리지 않고 바로 삽니다.`); } catch { /* 말만 */ }
    await this.approve('자동 승인 (패스트트랙)'); return out;
  });
}
