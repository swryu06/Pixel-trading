// 🪙 v228.232 회의: AI 반대·확신도 낮음 매수는 6,000원 (대표님 결정 · 안 막음 · AI 0원) ⚙ meetSmall 'on' | 'off'(예전 ×0.5)
//  대상: 🚀 AI 관망·확신 부족을 넘겨 산 것(bm) · 서진 기각을 넘긴 것(nc·riskEased) · 확신도 구제(cgr) — 합의 4점↑(압도적)은 예전 ×0.5 그대로
//  줄이기만 함: 이미 6,000원보다 작으면 그대로 · 한도·손절·코드 바닥(큰 악재·얇은 호가·매도벽)은 하나도 안 바꿈 · engine.js 안 바꿈
//  🧱 막힌 이유도 나눔: 매도벽 때문에 목표가 모자라 안 산 것은 'size'(금액 작음) 대신 'wallno'
import { MB_MIN } from './minbuy.js';
import { bmRow, bmCheck, bmOn } from './buymore.js';
import { cgOn } from './confgate.js';
import { roundTripPct, wtMissed } from './risk.js';
export const SB = Object.freeze({ krw: MB_MIN, strong: 4 });
export const EASE_AT = Date.parse('2026-12-31T15:39:00+09:00'); // 회의 완화(v228.214~219)가 다 올라간 시각 → 그 뒤만 따로 셈
export const sbOn = cfg => cfg?.meetSmall === 'on' && cfg.mode !== 'hand';
// ✅ v228.241 승우가 사자고 결재한 것은 '확신 부족'만으로 안 막음 → 6,000원 (합의 4점↑ ×0.5) · 예전엔 1등을 산 회의의 2등 코인(⭐·🧾)과 🚀 더 사기가 쉬는 때(같은 코인 2시간·하루 쉼)는 결재하고도 안 샀음
//  그대로 막는 것: 큰 악재·얇은 호가·매도벽·손익비 · 진짜 하락·손절 너무 멂 · 한도·하루 손실·손절 뒤 30분 쉼 · 가진 코인에 더 사기는 예전 그대로
export function okSmall(e, res) {
  if (!sbOn(e?.cfg) || !bmOn(e.cfg) || !(e.autoOn || e.scalpAuto) || res?.decision !== 'BUY' || !res.plan || !res.guard || res.s4 || res.bm || res.mf || res.wm || res.via === 'rescue' || e.heldOf?.(res.market)) return false;
  try { const c = bmCheck({ pick: res.pick, plan: res.plan, hv: bmRow(res)?.hv || res.pick?.hv || '', cfg: e.cfg, btc15: e.btc15?.() ?? null }); return !c.fatal && !c.rr; } catch { return false; }
}
const goSmall = (e, res, why) => {
  if (res.lc6) return; res.lc6 = 1; res.ai = { ...(res.ai || {}), lc6: 1 }; const st = strong(res);
  if (st) res.guard = { ...res.guard, size_multiplier: Math.min(0.5, +res.guard.size_multiplier || 0.5) };
  try { e.ui?.say?.('GUARD', `✅ ${res.name}: ${why} 승우가 결재했으니 이 이유로는 안 막습니다 (${st ? '절반 크기' : `${SB.krw.toLocaleString('ko-KR')}원`} · 남은 안전 점검 뒤 주문).`); } catch { /* 말만 */ }
};
const strong = res => { const s = bmRow(res)?.total ?? res?.meetTotal; return s != null && Math.round(+s * 100) / 100 >= SB.strong; };
export const sbWeak = res => !!res && (!!res.ai?.mc6 || (/^w(ait|break)$/.test(res.via || '') && res.pick?.nc6 === 2)) /* 🧮 v228.237 회의 코드: 경고 중간·민호 반대·손익비 낮음 → 점수와 상관없이 6,000원 */ || !!res && !strong(res) && !!(res.lc6 || res.bm || res.ai?.bm || res.ai?.nc || res.riskEased || res.cfd?.cgr || (/^w(ait|break)$/.test(res.via || '') && res.pick?.nc6)); // nc6: 대기 작전 결재
// 주문 직전 → 줄였으면 true (나눠 사기 계획은 합쳐서 6,000원 한 번)
export function sbFix(pd, cfg = {}) {
  if (!pd?.plan?.sm6 || !sbOn(cfg) || !(+pd.krw > 0)) return false;
  const tot = Math.max(+pd.krw + (+pd.split?.rest || 0), +pd.dca?.S || 0); if (tot <= SB.krw) return false;
  delete pd.split; delete pd.dca;
  pd.krw = SB.krw; pd.maxLossKRW = Math.round(SB.krw * ((+pd.stopPct || 0) + roundTripPct(cfg)) / 100); pd.ai = { ...(pd.ai || {}), sm6: 1 };
  return true;
}
export function sbInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.sbInst) return; P.sbInst = 1;
  const wrap = (k, f) => { const o = P[k]; if (typeof o === 'function') P[k] = Object.assign(function (...a) { return f.call(this, o, a); }, o); };
  const mark = (e, res) => { try { if (res?.plan && sbOn(e.cfg) && sbWeak(res)) res.plan = { ...res.plan, sm6: 1 }; } catch { /* 예전 크기 */ } };
  wrap('needConf', function (o, a) { return this.sbNc ? 0 : o.apply(this, a); });
  wrap('propose', function (o, a) {
    const res = a[0], k = this.sbNc; this.sbNc = 0;
    try { const c = +res?.ace?.confidence, need = this.needConf?.(); if (Number.isFinite(c) && c < need && !res.forceProbe && okSmall(this, res)) { goSmall(this, res, `승우 확신 ${c}%가 기준 ${need}%보다 낮지만`); this.sbNc = 1; } } catch { /* 예전 관문 */ }
    mark(this, res); try { return o.apply(this, a); } finally { this.sbNc = k; } // 확신 기준은 propose 첫 줄(동기)에서만 읽음
  });
  wrap('v196Pre', function (o, a) {
    const res = a[0]; let r;
    if (okSmall(this, res)) { // 먼저 막지 않는 눈으로 봄 (진짜 하락·쉼·손절 멂은 그대로) → 확신도만 모자라면 작게 · 안 막았으니 👻 '막힌 것' 기록도 안 남김
      try { const e = Object.create(this, { autoOn: { value: false }, scalpAuto: { value: false } }); r = o.apply(e, a); const c = res.cfd, v = c?.g ?? c?.v; if (r === '' && c && v < c.thr && cgOn(this.cfg)) goSmall(this, res, `확신도 ${v}점이 문턱 ${c.thr}점보다 낮지만`); else if (r === '' && !c) r = undefined; } catch { r = undefined; }
      if (r === '' && !res.lc6) r = undefined; // 확신도가 넉넉하면 예전 길 그대로
    }
    if (r === undefined) r = o.apply(this, a);
    mark(this, res); return r; // 확신도 구제는 여기서 정해짐
  });
  for (const [k, v] of [['inspVeto', null], ['feeMinFor', 0]]) wrap(k, function (o, a) { return a[0]?.lc6 || a[0]?.ai?.tt /* 🚦 v228.258 */ ? v : o.apply(this, a); }); // 다인 거부·배운 비용 문턱 (기본 비용 확인은 그대로)
  wrap('closeAsk', function (o, a) {
    try { const pd = this.st?.pending; if (pd && a[0] && a[0] !== '반려' && sbFix(pd, this.cfg)) this.ui?.say?.('GUARD', `🪙 ${pd.name}: AI 반대·확신도 낮음이라 막지 않고 ${SB.krw.toLocaleString('ko-KR')}원만 삽니다`); } catch { /* 주문 그대로 */ }
    return o.apply(this, a);
  });
  wrap('noAgain', function (o, a) { let w = false; try { w = a[1] === 'size' && wtMissed(); } catch { w = false; } return o.apply(this, w ? [a[0], 'wallno'] : a); });
}
