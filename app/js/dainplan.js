// 📝 v229 다인 계획 + 🛡 리스크 팀 Haiku (순수 함수 · 시험하기 쉽게 agents.js 밖에)
//  회의: 분석 → 강혁·동헌 토론 → 📝 다인(성안을 합침)이 성안 코드 계산표를 받아 확신·진입·손절·목표·크기를 정함
//   → 🛡 리스크 위원회 (TradingAgents 순서 · Haiku 보통 생각 · v228.87): 태오(공격형) → 민호(보수형 · 태오를 반박) → 서진(중립 · 둘을 보고 위원회 결론)
//   → 🧱 코드 리스크 팀 바닥(코드가 막으면 늘 막음) → 승우 최종 승인 (승인 · 수정승인 · 기각)
//  숫자는 늘 코드가 다시 검사·조임: 손절은 진입 아래 · 목표는 진입 위 · 범위 밖이면 범위 안으로 · 말이 안 되면 성안 코드 계획 그대로
import { aiTrueOut } from './aitrue.js'; // 💸 v228.41
import { SCALP } from './sim.js';
import { ZO } from './zenoff.js';

export const DP = Object.freeze({
  haiku: 'claude-haiku-5-5', effort: 'medium', /* ⚡ v228.87 토론·리스크 Haiku 보통 (⚙ 1층 모델 꺼짐 길도) */ think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, sideTimeoutMs: 30e3, retryMs: 20e3, /* 🚀③ 서진 한 번 더 (짧게 · 딱 한 번) */ // 🛡 리스크 위원회 (⚡ v228.87 보통 생각 · 차례로 · ⏱ v228.85 8000 토큰 · 태오·민호 30초 · 서진 40초 (+20초 한 번) 넘으면 그 사람만 코드 판정 → 최대 약 2분)
  dbtTimeoutMs: 40e3, dbtRetryMs: 25e3, // ⏱ v228.85 🗣 토론 한 쪽 40초 · 형식 답이 잘려 글로 다시 물으면 25초 (늦으면 그 쪽만 '(답을 읽지 못함)' → 다인 코드 계획)
  dhEffort: 'high', // 📝 v228.87 다인 Haiku 계획 깊이는 따로 (대표님: 다인은 빼기 → 깊게 그대로)
  dhMaxTokens: 10000, // 📝 다인 Haiku 계획만 (⏱ v228.85 대표님: 다인은 빼기 → 예전 10000 그대로 · 시간은 planTimeoutMs · 그림자 DH.timeoutMs)
  hardSize: 0.5, // 🛡 민호가 안전(유동성·뉴스·손절 폭) 때문에 반대하면 서진이 찬성해도 조건부: 크기 ×0.5 까지
  planTimeoutMs: 120e3, planMaxTokens: 6000, // 📝 다인 계획 (도현 모델·생각 깊이 그대로) · ⚙ dainAi 켰을 때만 (기본은 코드 계획 · 0원)
  sugMaxPct: 15, stopRtX: 2, capHold: true, // 📝 v228.20 토론 가격 제안: 지금 값에서 15% 넘게 먼 값은 버림 · 손절 폭은 왕복 비용 × 2 이상 (그리고 손절 범위 바닥 이상)
  swingStop: [0.6, 5], swingTgtX: 1.5, swingTgtMax: 15, sizeMin: 0.25, sizeMax: 1, waitMinPct: 0.1,
});
export const RISK_WHO = Object.freeze(['AGGR', 'NEUT', 'CONS']);
// 🛡 TradingAgents 리스크 토론 순서: RISKY(태오) → SAFE(민호) → NEUTRAL(서진 · 위원회 결론)
export const RISK_SEQ = Object.freeze(['AGGR', 'CONS', 'NEUT']);
export const ROLE_TAG = Object.freeze({ AGGR: '태오 (공격형)', CONS: '민호 (보수형)', NEUT: '서진 (중립 · 최종)' });
// 🛡 민호의 '안전 때문에 반대' (서진이 조건 없이 찬성 못 함): 유동성 · 뉴스 · 손절 폭
export const HARD_KINDS = Object.freeze(['liquidity', 'news', 'stop_width']);
export const HARD_KO = Object.freeze({ liquidity: '유동성', news: '뉴스·공지', stop_width: '손절 폭' });
export const HARD_CODE = Object.freeze({ thin_book: 'liquidity', no_volume: 'liquidity', notice: 'news' });
export const hardOf = v => (v?.verdict !== 'reject' ? '' : HARD_KINDS.includes(v.hard) ? v.hard : (v.risk_codes || []).map(k => HARD_CODE[k]).find(Boolean) || '');
export const VERDICTS = Object.freeze(['approve', 'modify', 'reject']);
export const VERDICT_KO2 = Object.freeze({ approve: '찬성', modify: '고쳐서 찬성', reject: '반대' });
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rp = x => +(+x).toPrecision(6);
const r2 = x => +(+x).toFixed(2);
const pct = x => clamp(x > 0 && x < 1 ? x * 100 : x, 0, 100); // 0.66 → 66 (agents pct100 과 같음)

// 💸 하루 AI 예산을 다 썼나 (예산 0·없음이면 막지 않음: 시험·옛 설정)
export const budgetOut = (day, cfg) => { const b = +cfg?.aiDailyBudgetKRW || 0; return b > 0 && ((+day?.aiKRW || 0) >= b || !!aiTrueOut(day, cfg)); }; // 💸 v228.41 진짜 하루 상한도 (예산 0 = 예전처럼 안 막음)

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
    ...(keep ? { ...(kn ? { kn, planSrc, rt: brt ?? null } : {}) } : { planSrc: 'INSP' }), ...(su ? { su, suRaw } : {}), // 📐 자리는 고친 계획에도 남김 (v196 관문)
    by: 'INSP',
  };
  return { ok: true, src: keep ? (src === 'BLITZ' ? 'BLITZ' : 'INSP') : 'INSP', decision, conf, size, entry: decision === 'WAIT' ? entry : px, sp: r2(sp), tp: r2(tp), plan, fixes };
}

// 📝 v228.20 다인 계획 (코드 · AI 0원): 성안 코드 계획에서 출발 · 강혁·동헌 숫자 토론의 가격 제안(같은 답 안 · 추가 AI 없음)으로
//  손절: 좁히기만 — 지금 값 아래 · 성안 손절 위 · 최소 손절 폭(손절 범위 바닥과 왕복 비용 × DP.stopRtX 중 큰 값) 이상인 제안 중 가장 높은 값
//  목표: 낮추기만 — min(성안 목표, 동헌 target_cap, 강혁 target_suggest) · 목표 바닥(손익 비율 · 비용 × 3) 아래로는 안 감 → 바닥 유지 + ⚠ 경고 (리스크 위원회가 봄)
//  버림: 숫자 아님 · 지금 값 반대쪽 · DP.sugMaxPct% 넘게 멂 · 그 쪽 숫자 근거(claims)가 대부분 ❌ 틀림
//  매수 결정은 안 함 (리스크 위원회 · 승우 · 코드 관문 · 다인 감사가 정함) · 관망은 하나만: 동헌 매도벽(근거 대부분 ❌ 아님)이 목표 바닥 아래면 hold (DP.capHold · 예전 AI 다인 관망 자리 · 0원)
//  📐 자리(su·suRaw)는 고친 계획에도 남김 → v196 '손절이 너무 멂'·쉬는 자리 관문이 그대로 봄
export const SUG_KEYS = Object.freeze({ BULL: ['stop_suggest', 'target_suggest'], BEAR: ['stop_suggest', 'target_cap'] });
export const SUG_KO = Object.freeze({ BULL: '강혁', BEAR: '동헌', stop_suggest: { BULL: '손절 제안', BEAR: '지지선' }, target_suggest: { BULL: '목표 제안', BEAR: '목표 제안' }, target_cap: { BULL: '매도벽', BEAR: '매도벽' } });
// 숫자 근거가 대부분 틀렸나 (❌ 가 ✅ 보다 많음 · ⚪ 는 안 셈)
export const claimsBad = claims => { const c = Array.isArray(claims) ? claims : []; const wr = c.filter(x => x?.ok === 'wrong').length, ok = c.filter(x => x?.ok === 'ok').length; return wr > 0 && wr > ok; };
// 토론 답 → 가격 제안만 (없거나 0 이면 안 적은 것)
export function sugPick(j, side) {
  const out = {};
  for (const k of SUG_KEYS[side] || []) { const v = j?.[k]; if (v == null || v === '' || typeof v === 'boolean') continue; const n = +v; if (Number.isFinite(n) && n > 0) out[k] = n; } // 숫자만 (글자는 지시문에 안 들어가게)
  return Object.keys(out).length ? out : null;
}
//  sides: { BULL: { sug: { stop_suggest, target_suggest }, claims }, BEAR: { sug: { stop_suggest, target_cap }, claims } } (numSide 모양 · 없어도 됨)
//  → { plan, sp, tp, changed, stopBy, tgtBy, warn[], dropped[], line }
//  wall(목표 가격) → 그 앞에 진짜 매도벽이 있나 (v228.218 코드 확인 · 안 주면 예전처럼 동헌 말대로 관망)
export function debatePlan(base, px, sc, rt = null, sides = {}, wall = null) {
  const warn = [], dropped = [];
  const ok0 = base && px > 0 && base.stop_price > 0 && base.stop_price < px && base.target_price > px;
  if (!ok0) return { plan: base, changed: false, sp: null, tp: null, stopBy: null, tgtBy: null, hold: null, warn, dropped, line: '(성안 계획이 이상해 토론 제안 안 봄 · 성안 계산 그대로)' };
  const B = bounds(sc, rt), minSp = Math.max(B.lo, fin(rt) && rt > 0 ? DP.stopRtX * rt : 0);
  const stops = [], tgts = [];
  for (const side of ['BEAR', 'BULL']) {
    const s = sides?.[side]; if (!s) continue;
    const sg = s.sug || {}, bad = claimsBad(s.claims);
    for (const k of SUG_KEYS[side]) {
      const raw = sg[k]; if (raw == null || raw === '' || raw === 0 || raw === '0') continue;
      const nm = `${SUG_KO[side]} ${SUG_KO[k][side]}`, v = +raw;
      if (!fin(v) || v <= 0) { dropped.push(`${nm} ${String(raw).slice(0, 12)} (숫자 아님)`); continue; }
      if (bad) { dropped.push(`${nm} ${v}원 (숫자 근거 대부분 ❌)`); continue; }
      (k === 'stop_suggest' ? stops : tgts).push({ side, k, v, nm });
    }
  }
  let stop = +base.stop_price, stopBy = null;
  for (const c of stops) {
    const d = (1 - c.v / px) * 100;
    if (c.v >= px) dropped.push(`${c.nm} ${c.v}원 (지금 값 위 · 손절은 아래)`);
    else if (d > DP.sugMaxPct) dropped.push(`${c.nm} ${c.v}원 (−${r2(d)}% · ${DP.sugMaxPct}% 넘게 멂)`);
    else if (c.v <= +base.stop_price) dropped.push(`${c.nm} ${c.v}원 (성안 손절보다 넓음 · 좁히기만)`);
    else if (d < minSp - 1e-9) dropped.push(`${c.nm} ${c.v}원 (손절 폭 −${r2(d)}% < 최소 ${r2(minSp)}%)`);
    else if (c.v > stop) { stop = c.v; stopBy = c; }
  }
  const sp = (1 - stop / px) * 100, fl = px * (1 + B.floor(sp) / 100);
  let target = +base.target_price, tgtBy = null;
  for (const c of tgts) {
    const u = (c.v / px - 1) * 100;
    if (c.v <= px) dropped.push(`${c.nm} ${c.v}원 (지금 값 아래 · 목표는 위)`);
    else if (u > DP.sugMaxPct) dropped.push(`${c.nm} ${c.v}원 (+${r2(u)}% · ${DP.sugMaxPct}% 넘게 멂)`);
    else if (c.v >= +base.target_price) dropped.push(`${c.nm} ${c.v}원 (성안 목표 이상 · 낮추기만)`);
    else if (c.v < target) { target = c.v; tgtBy = c; }
  }
  const capLow = tgts.filter(c => c.k === 'target_cap' && c.v > px && c.v < fl - 1e-9 && c.v < +base.target_price && (c.v / px - 1) * 100 <= DP.sugMaxPct).sort((a, b) => a.v - b.v)[0] || null;
  if (tgtBy && target < fl - 1e-9) {
    const t2 = Math.min(+base.target_price, fl);
    warn.push(`⚠ ${tgtBy.nm} ${tgtBy.v}원(+${r2((tgtBy.v / px - 1) * 100)}%)이 목표 바닥 ${rp(t2)}원(+${r2((t2 / px - 1) * 100)}%) 아래 → 바닥 유지 · 목표 전에 막힐 수 있음`);
    target = t2; tgtBy = { ...tgtBy, floor: 1 };
  }
  const real = !capLow || typeof wall !== 'function' || !!wall(fl);
  const hold = DP.capHold && capLow && real ? { side: capLow.side, v: capLow.v, fl: rp(fl) } : null;
  if (DP.capHold && capLow && !real) warn.push(`🧭 ${capLow.nm} ${capLow.v}원은 실제 호가에서 확인 안 됨 → 관망하지 않음`);
  if (hold) warn.push(`🛑 ${capLow.nm} ${capLow.v}원이 목표 바닥 ${rp(fl)}원 아래 → 다인 관망 (손익 비율이 안 나옴)`);
  const changed = rp(stop) !== rp(+base.stop_price) || rp(target) !== rp(+base.target_price);
  const spF = r2((1 - stop / px) * 100), tpF = r2((target / px - 1) * 100);
  const why = c => (c ? ` ← ${c.nm}${c.floor ? ' (바닥까지만)' : ''}` : ' (성안)');
  const line = stopBy || tgtBy ? `손절 ${rp(stop)}원(−${spF}%)${why(stopBy)} · 목표 ${rp(target)}원(+${tpF}%)${why(tgtBy)} · 크기 ×1${hold ? ' · 🛑 관망 (동헌 매도벽이 목표 바닥 아래)' : ''}`
    : `(토론 제안 ${dropped.length ? '안 받음' : '없음'} · 성안 계산 그대로: 손절 −${spF}% · 목표 +${tpF}%)`;
  const calcL = `📝 다인 (코드 · 0원): ${line}${dropped.length ? ` · 안 받음: ${dropped.join(' / ')}` : ''}${warn.length ? ` · ${warn.join(' / ')}` : ''}`;
  let plan;
  if (!changed) plan = { ...base, by: 'INSP', dsrc: 'code', calc: [...(base.calc || []), calcL] };
  else {
    const { kn, planSrc, rt: _r, ...rest } = base; // 고친 숫자로 성안 배수를 배우지 않음 · 📐 su·suRaw 는 남김 (withPlan 과 같음 · v196 관문)
    plan = { ...rest, stop_price: rp(stop), target_price: rp(target), planSrc: 'INSP', by: 'INSP', dsrc: 'code', calc: [...(base.calc || []), calcL],
      summary: `${String(base.summary || '').replace(/ \(코드 계산, AI 0원\)$/, '').split(':')[0] || '계획'}: 손절 ${rp(stop).toLocaleString()}원(-${spF}%) · 목표 ${rp(target).toLocaleString()}원(+${tpF}%) (다인 코드 · 토론 반영 · AI 0원)` };
  }
  return { plan, changed, sp: spF, tp: tpF, stopBy: stopBy ? { side: stopBy.side, v: stopBy.v } : null, tgtBy: tgtBy ? { side: tgtBy.side, v: tgtBy.v, ...(tgtBy.floor ? { floor: 1 } : {}) } : null, hold, warn, dropped, line };
}

// 🛡 Haiku 리스크 의견 한 사람 → 검사한 모양 (말이 안 되면 null → 부른 쪽이 코드 판정)
export function riskVerdictOf(j, keys = null) {
  if (!j || typeof j !== 'object' || !VERDICTS.includes(j.verdict)) return null;
  const num = x => (fin(+x) && +x > 0 ? +x : null);
  return {
    verdict: j.verdict, reasons: String(j.reasons || '').slice(0, 300),
    risk_codes: [...new Set((Array.isArray(j.risk_codes) ? j.risk_codes : []).filter(k => typeof k === 'string' && (!keys || keys.includes(k))))],
    stop: num(j.stop), target: num(j.target), size: sizeOf(j.size), ...(j.premortem ? { premortem: String(j.premortem).slice(0, 200) } : {}),
    ...(HARD_KINDS.includes(j.hard) ? { hard: j.hard } : {}),
  };
}

// 손절 좁히기 · 목표 낮추기(바닥 위) 만 받는 고침 (riskCombine · 위원회 · 승우 수정승인이 같이 씀)
function tighten(plan, px, B, list) {
  let stop = +plan.stop_price, target = +plan.target_price; const changed = [], dropped = [];
  for (const [k, v] of list) {
    if (v.stop == null) continue;
    if (v.stop > stop && v.stop < px && (1 - v.stop / px) * 100 >= B.lo - 1e-9) { stop = v.stop; changed.push(`${k} 손절`); } else if (v.stop !== stop) dropped.push(`${k} 손절 ${v.stop} (넓히기·범위 밖은 안 받음)`);
  }
  const fl = px * (1 + B.floor((1 - stop / px) * 100) / 100);
  for (const [k, v] of list) {
    if (v.target == null) continue;
    if (v.target < target && v.target >= fl - 1e-9 && v.target > px) { target = v.target; changed.push(`${k} 목표`); } else if (v.target !== target) dropped.push(`${k} 목표 ${v.target} (올리기·바닥 아래는 안 받음)`);
  }
  if (target < fl) target = fl;
  return { stop, target, changed, dropped };
}
const withPlan = (plan, stop, target, tag) => {
  if (stop === +plan.stop_price && target === +plan.target_price) return plan;
  const { kn, planSrc, rt: _r, ...rest } = plan;
  return { ...rest, stop_price: rp(stop), target_price: rp(target), planSrc: 'INSP', calc: [...(plan.calc || []), `${tag}: 손절 ${rp(stop)}원 · 목표 ${rp(target)}원`] };
};

// 🛡 리스크 위원회 결론 (TradingAgents: 중립 분석가가 양쪽을 가르고 결론)
//  hv: { AGGR, CONS, NEUT: { verdict, stop, target, size, risk_codes, hard } | null }
//  서진(NEUT)의 판정이 위원회 결론 · 서진의 고침만 반영 (손절 좁히기 · 목표 낮추기 · 크기 줄이기)
//  민호가 안전(유동성·뉴스·손절 폭) 때문에 반대(hard)하면 서진이 조건 없이 찬성 못 함 → 수정 찬성: 민호 고침(좁히기만) + 크기 ×DP.hardSize 까지
//  서진 의견이 없으면(이상) 기각 (안전 쪽)
export function riskCommittee(hv, plan, px, sc, rt = null) {
  const rejects = RISK_WHO.filter(k => hv?.[k]?.verdict === 'reject');
  const n = hv?.NEUT, c = hv?.CONS, hard = hardOf(c);
  const base = { by: 'NEUT', rejects, hard, plan, size: null, changed: [], dropped: [] };
  if (!n || !VERDICTS.includes(n.verdict)) return { ...base, verdict: 'reject', why: '서진 결론 없음' };
  if (n.verdict === 'reject') return { ...base, verdict: 'reject', why: '서진 기각' };
  const B = bounds(sc, rt), list = [...(n.verdict === 'modify' ? [['NEUT', n]] : []), ...(hard ? [['CONS', c]] : [])];
  const t = tighten(plan, px, B, list);
  let size = 1; const changed = [...t.changed];
  for (const [k, v] of list) if (v.size != null && v.size < size) { size = v.size; changed.push(`${k} 크기`); }
  if (hard && size > DP.hardSize) { size = DP.hardSize; changed.push(`민호 ${HARD_KO[hard]} 반대 → 크기 ×${DP.hardSize}`); }
  const out = withPlan(plan, t.stop, t.target, '🛡 리스크 위원회(서진) 조건');
  const forced = hard && n.verdict === 'approve';
  return { ...base, verdict: changed.length ? 'modify' : 'approve', plan: out, size: size < 1 ? size : null, changed: [...new Set(changed)], dropped: t.dropped, ...(forced ? { forced: 1 } : {}) };
}

// 👔 승우 최종 승인 (TradingAgents 포트폴리오 매니저): { verdict: approve|modify|reject, size, stop, target, reason }
//  approve·modify = 매수 · reject = 관망. 수정승인 숫자는 코드가 검사·조임: 손절은 좁히기만(범위 안) · 목표는 낮추기만(바닥 위) · 크기는 0.25~cap (위원회·태오 한도 위로 못 감)
//  예전 모양(decision BUY|HOLD · size_multiplier)도 읽음 · 말이 안 되면 null (부른 쪽이 기각)
//  ref: 진입 가격 (손절·목표 % 를 셀 기준) · 고친 게 없으면 approve
export function aceVerdictOf(j, plan, ref, sc, rt = null, cap = 1) {
  if (!j || typeof j !== 'object' || !plan || !(ref > 0)) return null;
  const v0 = VERDICTS.includes(j.verdict) ? j.verdict : j.decision === 'BUY' ? 'approve' : j.decision === 'HOLD' ? 'reject' : null;
  if (!v0) return null;
  const reason = String(j.reason || j.summary || '').slice(0, 300);
  const capS = Math.max(DP.sizeMin, fin(+cap) && +cap > 0 ? +cap : 1);
  const raw = +(j.size ?? j.size_multiplier), rs = fin(raw) && raw > 0 ? (raw > 2 ? raw / 100 : raw) : null;
  const def = Math.min(1, capS); // 크기를 안 적으면 ×1 (위원회 한도 안) · ×1 위는 승우가 직접 적어야 (태오가 권했을 때만 cap > 1)
  const size = r2(rs == null ? def : clamp(rs, DP.sizeMin, capS));
  if (v0 === 'reject') return { verdict: 'reject', size, plan, changes: [], dropped: [], reason };
  const num = x => (fin(+x) && +x > 0 ? +x : null);
  const t = v0 === 'modify' ? tighten(plan, ref, bounds(sc, rt), [['ACE', { stop: num(j.stop), target: num(j.target) }]]) : { stop: +plan.stop_price, target: +plan.target_price, changed: [], dropped: [] };
  const changes = [];
  if (Math.abs(size - def) > 1e-9) changes.push(`크기 ×${size}`);
  if (t.stop !== +plan.stop_price) changes.push(`손절 −${r2((1 - t.stop / ref) * 100)}%`);
  if (t.target !== +plan.target_price) changes.push(`목표 +${r2((t.target / ref - 1) * 100)}%`);
  const out = withPlan(plan, t.stop, t.target, '👔 승우 수정승인');
  return { verdict: changes.length ? 'modify' : 'approve', size, plan: out, changes, dropped: t.dropped, reason, ...(v0 !== (changes.length ? 'modify' : 'approve') ? { asked: v0 } : {}) };
}
// 👔 승우 한 줄: ✅ 승인 · ✏️ 수정승인 · ❌ 기각 (기각은 절대 매수 줄이 아님)
export function aceSayLine(av, a, bh = '') {
  const c = Math.round(+a?.confidence || 0), why = String(av?.reason || a?.summary || '').trim();
  if (bh || a?.decision !== 'BUY' || !av || av.verdict === 'reject') return `❌ 승우 기각: ${bh || why || '관망'}${!bh && Number.isFinite(+a?.confidence) ? ` (매수 확신 ${c}%)` : ''}`;
  if (av.avk) return `⚖ 승우 ${av.avk === 'low' ? '기준 아래 승인' : '기각'} → 거절권만 ×${a.size_multiplier} 매수${why ? ` (승우: ${why})` : ''}`; // 👔 v228.34 승우가 실제로는 안 사려 했음 (✅ 승인으로 안 보이게)
  if (av.verdict === 'modify') return `✏️ 승우 수정승인: ${av.changes.join(' · ')}${why ? ` — ${why}` : ''} (매수 확신 ${c}% · 크기 ×${a.size_multiplier})`;
  return `✅ 승우 승인: ${why || '계획 그대로'} (매수 확신 ${c}% · 크기 ×${a.size_multiplier})`;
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
