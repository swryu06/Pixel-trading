// 📝 v229 다인 계획 + 🛡 리스크 팀 Haiku (순수 함수 · 시험하기 쉽게 agents.js 밖에)
//  회의: 분석 → 강혁·동헌 토론 → 📝 다인(성안을 합침)이 성안 코드 계산표를 받아 확신·진입·손절·목표·크기를 정함
//   → 🛡 태오·서진·민호가 Haiku(깊게 생각)로 동시에 다인 계획을 검토 → 🧱 코드 리스크 팀 바닥(코드가 막으면 늘 막음) → 승우 결재
//  숫자는 늘 코드가 다시 검사·조임: 손절은 진입 아래 · 목표는 진입 위 · 범위 밖이면 범위 안으로 · 말이 안 되면 성안 코드 계획 그대로
import { SCALP } from './sim.js';
import { ZO } from './zenoff.js';

export const DP = Object.freeze({
  haiku: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 10000, timeoutMs: 75e3, // 🛡 리스크 팀 (깊게 생각 · 75초 넘으면 코드 판정)
  planTimeoutMs: 120e3, planMaxTokens: 6000, // 📝 다인 계획 (도현 모델·생각 깊이 그대로)
  swingStop: [0.6, 5], swingTgtX: 1.5, swingTgtMax: 15, sizeMin: 0.25, sizeMax: 1, waitMinPct: 0.1,
});
export const RISK_WHO = Object.freeze(['AGGR', 'NEUT', 'CONS']);
export const VERDICTS = Object.freeze(['approve', 'modify', 'reject']);
export const VERDICT_KO2 = Object.freeze({ approve: '찬성', modify: '고쳐서 찬성', reject: '반대' });
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rp = x => +(+x).toPrecision(6);
const r2 = x => +(+x).toFixed(2);
const pct = x => clamp(x > 0 && x < 1 ? x * 100 : x, 0, 100); // 0.66 → 66 (agents pct100 과 같음)

// 💸 하루 AI 예산을 다 썼나 (예산 0·없음이면 막지 않음: 시험·옛 설정)
export const budgetOut = (day, cfg) => { const b = +cfg?.aiDailyBudgetKRW || 0; return b > 0 && (+day?.aiKRW || 0) >= b; };

// ⏱ 늦은 답을 기다리지 않음 (늦게 온 답의 돈은 onCost 로 그대로 셈)
export function withTimeout(p, ms) {
  let t = null;
  const to = new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error(`시간 초과 (${Math.round(ms / 1000)}초)`), { timeout: true })), ms); });
  return Promise.race([Promise.resolve(p).finally(() => clearTimeout(t)), to]).finally(() => clearTimeout(t));
}

// 손절 % 범위 · 목표 바닥/상한 (risk.js sizePlan · 성안 blitzFloor 와 같은 줄)
export function bounds(sc, rt) {
  if (sc) return { lo: SCALP.stopMin, hi: SCALP.stopMax, floor: sp => Math.max(sp * SCALP.targetMult, fin(rt) && rt > 0 ? 3 * rt : 0), cap: f => Math.max(SCALP.targetMax, f) };
  return { lo: DP.swingStop[0], hi: DP.swingStop[1], floor: sp => sp * DP.swingTgtX, cap: f => Math.max(DP.swingTgtMax, f) };
}
const sizeOf = x => { const v = +x; if (!fin(v) || v <= 0) return null; return clamp(v > 1 ? v / 100 : v, DP.sizeMin, DP.sizeMax); };

// 📝 다인 답 → 검사·조인 계획
//  j: { decision BUY|HOLD|WAIT, confidence, entry, stop, target, size, summary, thesis, invalidation, risk_codes }
//  base: 성안 코드 계획 (blitzPlan) · px: 현재가 · sc: ⚡스캘핑 · rt: 왕복 비용 %
//  → { ok, src: 'INSP'|'BLITZ', decision, conf, size, entry, plan, fixes[] } · ok=false 면 부른 쪽이 예전 길(성안 코드 계획 · 승우가 토론을 직접 봄)
export function dainPlanOf(j, base, px, sc, rt = null) {
  const fixes = [];
  if (!j || typeof j !== 'object' || !(px > 0) || !base) return { ok: false, src: 'BLITZ', why: '답 없음', plan: base, fixes };
  const decision = ['BUY', 'HOLD', 'WAIT'].includes(j.decision) ? j.decision : null;
  if (!decision) return { ok: false, src: 'BLITZ', why: '결정이 없음', plan: base, fixes };
  const conf = fin(+j.confidence) ? Math.round(pct(+j.confidence)) : null;
  let size = sizeOf(j.size);
  if (size == null) { size = 1; fixes.push('크기 없음 → ×1'); } else if (+j.size !== size && !(+j.size > 1 && +j.size / 100 === size)) fixes.push(`크기 ${j.size} → ×${size}`);
  // 진입: 매수는 늘 지금 값(시장가 · 위로 쫓지 않음) · 대기는 지금 값 아래 ZO.pctMax% 안만 (밖이면 대기 가격 없음 → 코드 대기 작전)
  let entry = px;
  if (decision === 'WAIT') {
    const e = +j.entry, d = e > 0 ? (1 - e / px) * 100 : NaN;
    entry = fin(d) && d >= DP.waitMinPct && d <= ZO.pctMax ? rp(e) : null;
    if (entry == null) fixes.push(`대기 가격 ${j.entry || '없음'} 은 지금 값 아래 ${DP.waitMinPct}~${ZO.pctMax}% 밖 → 코드 대기 작전`);
  } else if (+j.entry > px) fixes.push(`진입 ${j.entry} 은 지금 값 위 → 지금 값 (쫓지 않음)`);
  const ref = entry || px, B = bounds(sc, rt);
  let s = +j.stop, g = +j.target, src = 'INSP';
  if (!(s > 0 && s < ref && g > ref)) {
    // 숫자가 말이 안 됨 → 성안 코드 계획 % 를 그 진입값에 그대로
    const bs = (1 - base.stop_price / px) * 100, bt = (base.target_price / px - 1) * 100;
    s = ref * (1 - bs / 100); g = ref * (1 + bt / 100); src = 'BLITZ';
    fixes.push(`손절 ${j.stop ?? '없음'}·목표 ${j.target ?? '없음'} 이 진입(${ref})과 안 맞음 → 성안 코드 계획`);
  }
  let sp = (1 - s / ref) * 100, tp = (g / ref - 1) * 100;
  if (src === 'INSP') {
    const sp2 = clamp(sp, B.lo, B.hi); if (Math.abs(sp2 - sp) > 1e-9) { fixes.push(`손절 −${r2(sp)}% → −${r2(sp2)}% (${B.lo}~${B.hi}%)`); sp = sp2; }
    const fl = B.floor(sp), cap = B.cap(fl), tp2 = clamp(tp, fl, cap); if (Math.abs(tp2 - tp) > 1e-9) { fixes.push(`목표 +${r2(tp)}% → +${r2(tp2)}% (바닥 ${r2(fl)}% · 최대 ${r2(cap)}%)`); tp = tp2; }
  }
  let stop_price = rp(ref * (1 - sp / 100)), target_price = rp(ref * (1 + tp / 100));
  // 성안 코드 계획과 숫자가 같으면(지금 값 매수) 성안 몫 그대로 → 🔧 성안 배수 학습·서진 다시 계획이 예전처럼 (다인이 고친 숫자로는 배우지 않음)
  const same = ref === px && Math.abs(stop_price - base.stop_price) <= px * 1e-6 && Math.abs(target_price - base.target_price) <= px * 1e-6;
  if (src === 'BLITZ' && ref === px) { stop_price = base.stop_price; target_price = base.target_price; }
  const keep = same || (src === 'BLITZ' && ref === px);
  const { kn, planSrc, rt: brt, su, suRaw, ...rest } = base;
  const plan = {
    ...rest, stop_price, target_price, size_pct: Math.round(size * 100), code: keep && !!base.code,
    calc: [...(base.calc || []), `📝 다인: ${decision} · 손절 ${stop_price}원(−${r2(sp)}%) · 목표 ${target_price}원(+${r2(tp)}%) · 크기 ×${size}${fixes.length ? ` · 코드 조임: ${fixes.join(' / ')}` : ''}`],
    rationale: String(j.thesis || j.summary || base.rationale || '').slice(0, 300),
    summary: String(j.summary || base.summary || '').slice(0, 200),
    ...(keep ? { ...(kn ? { kn, planSrc, rt: brt ?? null } : {}), ...(su ? { su, suRaw } : {}) } : { planSrc: 'INSP' }),
    by: 'INSP',
  };
  return { ok: true, src: keep ? (src === 'BLITZ' ? 'BLITZ' : 'INSP') : 'INSP', decision, conf, size, entry: decision === 'WAIT' ? entry : px, sp: r2(sp), tp: r2(tp), plan, fixes };
}

// 🛡 Haiku 리스크 의견 한 사람 → 검사한 모양 (말이 안 되면 null → 부른 쪽이 코드 판정)
export function riskVerdictOf(j, keys = null) {
  if (!j || typeof j !== 'object' || !VERDICTS.includes(j.verdict)) return null;
  const num = x => (fin(+x) && +x > 0 ? +x : null);
  return {
    verdict: j.verdict, reasons: String(j.reasons || '').slice(0, 300),
    risk_codes: [...new Set((Array.isArray(j.risk_codes) ? j.risk_codes : []).filter(k => typeof k === 'string' && (!keys || keys.includes(k))))],
    stop: num(j.stop), target: num(j.target), size: sizeOf(j.size), ...(j.premortem ? { premortem: String(j.premortem).slice(0, 200) } : {}),
  };
}

// 🛡 셋 합치기: 둘 이상 반대 → 반대 · 고쳐서 찬성 → 가장 조심스러운 고침 (손절은 좁히기만 · 목표는 낮추기만(바닥 위) · 크기는 줄이기만)
//  hv: { AGGR: { verdict, stop, target, size } | null ... } · 말이 안 되는 고침은 버림
export function riskCombine(hv, plan, px, sc, rt = null) {
  const vs = RISK_WHO.map(k => [k, hv?.[k]]).filter(([, v]) => v && VERDICTS.includes(v.verdict));
  const rejects = vs.filter(([, v]) => v.verdict === 'reject').map(([k]) => k);
  if (rejects.length >= 2) return { verdict: 'reject', rejects, plan, size: null, changed: [] };
  const B = bounds(sc, rt), changed = [];
  let stop = +plan.stop_price, target = +plan.target_price, size = 1;
  const mods = vs.filter(([, v]) => v.verdict === 'modify');
  for (const [k, v] of mods) {
    if (v.stop > stop && v.stop < px && (1 - v.stop / px) * 100 >= B.lo - 1e-9) { stop = v.stop; changed.push(`${k} 손절`); }
    if (v.size != null && v.size < size) { size = v.size; changed.push(`${k} 크기`); }
  }
  const fl = px * (1 + B.floor((1 - stop / px) * 100) / 100);
  for (const [k, v] of mods) if (v.target != null && v.target < target && v.target >= fl - 1e-9 && v.target > px) { target = v.target; changed.push(`${k} 목표`); }
  if (target < fl) target = fl; // 손절을 좁혀도 바닥은 낮아지기만 하니 보통 안 일어남 (혹시를 대비)
  const moved = stop !== +plan.stop_price || target !== +plan.target_price;
  const out = moved ? (() => { const { kn, planSrc, rt: _r, ...rest } = plan; return { ...rest, stop_price: rp(stop), target_price: rp(target), planSrc: 'INSP', calc: [...(plan.calc || []), `🛡 리스크 팀 고침: 손절 ${rp(stop)}원 · 목표 ${rp(target)}원`] }; })() : plan;
  return { verdict: changed.length ? 'modify' : 'approve', rejects, plan: out, size: size < 1 ? size : null, changed: [...new Set(changed)] };
}

// 🧱 코드 리스크 팀 바닥: 코드가 막는 계획은 Haiku 가 찬성해도 막음 (작전 사전 검토 preRisk 와 같은 줄)
export function codeFloorOf(cv) {
  if (!cv) return '';
  if (cv.NEUT?.rrNo === 'hard') return `서진(코드): 손익 비율이 안 맞음 — ${String(cv.NEUT.view || '').slice(0, 60)}`;
  const no = RISK_WHO.filter(k => cv[k]?.approve === false);
  return no.length >= 2 ? `코드 리스크 팀 ${no.length}명 반대 (${no.join('·')})` : '';
}
