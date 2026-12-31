// 승우(ACE) 코드 판정 그림자 시험 → 맞으면 대체
//  · 분명한 매수: 도현 판정 BUY + 확신 ≥ 기준 + 리스크 팀 셋 다 찬성 → BUY (확신 = 도현 확신, 크기 = 세 의견 중간값)
//  · 분명한 보류: 리스크 팀 둘 이상 반대 → HOLD
//  · 나머지는 애매 → 늘 진짜 승우가 판정
//  먼저 그림자로 비교만 하다가, 판정 종류(매수·보류)마다 따로 50번 이상 · 일치 90% 이상이면 그 종류만 코드가 판정 (5번 중 1번은 진짜 승우로 검산)
//  🎯 일치 = 실제로 살 것이 같음: 승우가 매수라 해도 확신이 기준 아래면 엔진이 안 사거나 🧪 맛보기(1/4)로 사니 코드 매수와 다름 · 크기가 0.25 넘게 달라도 다름
//   그래서 기록마다 확신 기준(need) · 맛보기 여부(probe) · 크기를 남김. 이 칸이 없는 예전 기록은 판단 못 해 셈에서 뺌 (예전 기록으로는 안 켜짐)
//  ⚡ 대기 작전 결재(via 'wait')는 회의와 따로 세고, 코드가 대신하지 않음 (확신이 아까 회의 값이라 지금 장면의 확신이 아님)
//  ⭐ 빠른 길(via 'fast')도 따로 세고 늘 진짜 승우: 도현 판정을 건너뛰어 코드가 쓸 확신이 없음 (기준값으로 채우면 근거 없는 확신이 됨)
//  🧠 v226.17 승우는 AI 로만 결재: 코드 판정은 기본 끔 (⚙ aceCode 를 직접 true 로 켜야만 대신함) · 끔이어도 코드 판정은 계속 계산해 그림자 비교 기록만
//   · 기록마다 승우 모델(model)을 남김 · 승우 모델이 바뀐 뒤(aceEra)에는 그 뒤 줄로만 비교를 셈 (Fable·Opus 줄을 섞지 않음 · 보수적으로 처음부터)
import { load, save, aceEraAt } from './store.js';

// 🔧 v226.16: win = 종류마다 일치 셈에 쓰는 진짜 승우 기록 수 (코드가 대신한 줄·다른 길 줄에 밀려나지 않게 따로 남김)
//  offN = 이미 켜져 있으면 이 수까지는 유지 (켜기 minN 50 · 끄기 35 · 일치 90%는 켜기·유지 같음)
//  🔧 v226.16 검사: 빨리 끄기 = 최근 진짜 승우 5번 중 2번 이상 다름 · 또는 최근 20번 일치 90% 아래 → 꺼짐 (켜기도 이 조건 통과해야)
//   켜진 뒤엔 진짜 승우가 5번에 1번만 나와 200번 창은 늦게 떨어짐 (어긋난 뒤 매수 135번을 코드가 대신하던 것)
export const ACE_CODE = { minN: 50, offN: 35, agree: 90, audit: 5, keep: 300, win: 200, sizeTol: 0.25, recent: 20, recentBad: 5 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, Number(x) || 0));
const median = xs => { const a = xs.slice().sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };
const fin = Number.isFinite;

// 🎯 v214 HOLD 확신 = 매수 확률 (도현이 관망·회피면 도현 확신을 뒤집어 씀 · 50 위로 안 감)
// z: 도현(ZEN) 판정, views: {AGGR, NEUT, CONS}, needConf: 확신 기준, upMax: 크기 위 한도
export function aceCode(z, views, needConf, upMax = 1) {
  const vs = views ? ['AGGR', 'NEUT', 'CONS'].map(k => views[k]).filter(Boolean) : [];
  if (vs.length < 3) return null;
  const no = vs.filter(v => v.approve === false);
  const conv = Math.round(Number(z?.conviction) || 0);
  if (no.length >= 2) {
    const codes = [...new Set(no.flatMap(v => v.risk_codes || []))];
    return { decision: 'HOLD', confidence: Math.min(z?.verdict === 'BUY' || !(conv > 0) ? conv : 100 - conv, 50), size_multiplier: 0.25, premortem: views.CONS?.premortem || '', risk_codes: codes, risk_evidence: no.map(v => v.risk_evidence).filter(Boolean).join(' / '), summary: `리스크 팀 ${no.length}명이 반대해 보류합니다 (코드 판정).`, code: true };
  }
  if (z?.verdict === 'BUY' && conv >= (needConf ?? 101) && !no.length) {
    const size = +clamp(median(vs.map(v => v.size_multiplier || 0.5)), 0.25, upMax).toFixed(2);
    return { decision: 'BUY', confidence: conv, size_multiplier: size, premortem: views.CONS?.premortem || '', risk_codes: [], risk_evidence: '', summary: `도현 매수 판정(확신 ${conv}%)에 리스크 팀 셋 다 찬성해 매수합니다 · 크기 ×${size} (코드 판정).`, code: true };
  }
  return null;
}

// 그림자 기록 한 줄. a = 실제로 쓸 승우 답 (규칙 보정 · 확신 0~100 · 크기 범위까지 거친 뒤, 코드가 대신했으면 코드 답)
//  need = 이 후보의 확신 기준 (엔진 매수 직전과 같은 값: ⭐면 완화 포함), probeBand = 맛보기 폭
export function aceRow({ market, code, a, skip = false, need, probeBand = 0, via = 'meet', model = null }) {
  const conf = Math.round(Number(a?.confidence) || 0), nd = fin(need) ? need : null;
  return {
    market, code: code?.decision || null, ace: skip ? null : a?.decision ?? null, ...(skip ? { skip: true } : {}), conf, codeConf: code?.confidence ?? null,
    ...(nd != null ? { need: nd, probe: !skip && a?.decision === 'BUY' && conf < nd && probeBand > 0 && conf >= nd - probeBand } : {}),
    size: fin(a?.size_multiplier) ? a.size_multiplier : null, codeSize: code?.size_multiplier ?? null, via,
    ...(!skip && model ? { model } : {}), // 🧠 v226.17 실제로 답한 승우 모델
  };
}

// 이 기록에서 코드와 승우가 실제로 살 것이 같았나: true/false. 판단 못 하면 null (승우 답 없음 · 확신 기준이 없는 예전 기록)
export function aceAgree(r) {
  if (!r?.code || !r.ace || !fin(r.need) || !fin(r.conf)) return null;
  const full = r.ace === 'BUY' && r.conf >= r.need, probe = r.ace === 'BUY' && !full && !!r.probe;
  if (r.code === 'HOLD') return !full && !probe; // 코드 보류 = 안 삼 → 승우도 안 사야 (맛보기도 사는 것)
  if (r.code === 'BUY') return full && fin(r.size) && fin(r.codeSize) && Math.abs(r.size - r.codeSize) <= ACE_CODE.sizeTol + 1e-9;
  return null;
}
const pathOf = via => r => (r?.via || 'meet') === via; // 회의(meet · via 없는 예전 기록) · ⭐ 빠른 길(fast) · 대기 작전 결재(wait)

// via: 'meet'(회의, 기본) · 'fast' · 'wait'. 판정 종류마다 따로 셈
//  🔧 v226.16 종류마다 최근 진짜 승우 기록 win(200)개로 셈 (코드가 대신한 줄은 셈에 안 들어가고 창도 안 차지함)
export function aceStats(log = load('aceShadow', []), via = 'meet', era = aceEraAt()) {
  const xs = log.filter(pathOf(via)).filter(r => !(era > 0) || r.at > era); // 🧠 v226.17 승우 모델 바뀐 뒤 줄만
  const one = k => { const a = xs.filter(r => r.code === k).map(aceAgree).filter(v => v != null).slice(-ACE_CODE.win), ok = a.filter(Boolean).length; return { n: a.length, ok, agree: a.length ? Math.round(ok / a.length * 100) : null }; };
  const buy = one('BUY'), hold = one('HOLD'), n = buy.n + hold.n;
  return { n, agree: n ? Math.round((buy.ok + hold.ok) / n * 100) : null, buy, hold, skipped: xs.filter(r => r.skip).length, old: xs.filter(r => r.code && r.ace && aceAgree(r) == null).length, ...(era > 0 ? { era } : {}) };
}

// 코드 판정을 그대로 써도 되나: 켜짐 + 회의 + 같은 종류(매수·보류) 기록 50번 이상 · 일치 90% 이상 + 5번 중 1번은 검산
//  대기 작전 결재 · ⭐ 빠른 길은 늘 진짜 승우 (기록은 따로 남겨 비교만)
export function aceSkip(cfg, code, log = load('aceShadow', []), via = 'meet', era = aceEraAt()) {
  if (!code || cfg?.aceCode !== true || via !== 'meet') return false; // 🧠 v226.17 직접 켠 경우만 (기본·없음 = 끔 → 늘 진짜 승우)
  const k = code.decision === 'BUY' ? 'buy' : code.decision === 'HOLD' ? 'hold' : null;
  if (!k) return false;
  return aceGate(log, code.decision, via, era).skip;
}
// 🔧 v226.16 켜짐(히스테리시스) + 검산 주기 (기록에서 바로 셈 · 따로 저장 안 해도 같은 답)
//  wasOn: 이 종류 마지막 줄이 코드 대신(skip) 또는 켜진 상태의 검산(aud) · run: 마지막 진짜 승우 뒤 코드 대신 수
//  run 이 audit−1(4)이면 이번은 검산 (정확히 5번에 1번) · 켜짐 기준 50번·90% / 유지 35번·90%
//  🧠 v226.17 묶음: 승우 모델 바뀐 뒤(era) 줄만 셈 · 켜짐 여부는 기록만 봄 (⚙ aceCode 기본 끔이면 aceSkip 이 먼저 false)
export function aceGate(log, kind, via = 'meet', era = aceEraAt()) {
  const xs = log.filter(pathOf(via)).filter(r => !(era > 0) || r.at > era).filter(r => r.code === kind), last = xs.at(-1);
  const s = aceStats(log, via, era)[kind === 'BUY' ? 'buy' : 'hold'];
  const wasOn = !!(last && (last.skip || last.aud));
  const rec = xs.map(aceAgree).filter(v => v != null).slice(-ACE_CODE.recent), rOk = rec.filter(Boolean).length;
  const fresh = rec.slice(-ACE_CODE.recentBad).filter(v => !v).length < 2 && (!rec.length || rOk / rec.length * 100 >= ACE_CODE.agree);
  const on = fresh && s.agree != null && s.agree >= ACE_CODE.agree && s.n >= (wasOn ? ACE_CODE.offN : ACE_CODE.minN);
  let run = 0; for (let i = xs.length - 1; i >= 0 && xs[i].skip; i--) run++;
  return { on, wasOn, run, audit: on && run >= ACE_CODE.audit - 1, skip: on && run < ACE_CODE.audit - 1, s };
}

// 🔧 v226.16 남기기: 최근 keep(300)줄 + 회의 길 종류마다 최근 진짜 승우 비교 줄 win(200)개는 더 오래 남김 (일치 셈이 코드 대신 줄에 밀려 꺼지던 것)
export function aceTrim(log) {
  const keep = new Set(), cnt = {};
  for (let i = log.length - 1; i >= 0; i--) {
    const r = log[i]; if (i >= log.length - ACE_CODE.keep) { keep.add(i); continue; }
    if (!r?.code || !r.ace || (r.via || 'meet') !== 'meet' || aceAgree(r) == null) continue;
    const k = `${r.via || 'meet'}|${r.code}`; if ((cnt[k] = (cnt[k] || 0) + 1) <= ACE_CODE.win) keep.add(i);
  }
  return log.filter((_, i) => keep.has(i));
}
export function logAce(rec) {
  const log = load('aceShadow', []);
  // 켜진 상태에서 진짜 승우가 본 줄 = 검산 (aud) → 다음 판정도 켜짐 유지 기준(35번)으로 봄
  let aud = false; try { aud = !rec?.skip && (rec?.via || 'meet') === 'meet' && !!rec?.code && !!rec?.ace && aceGate(log, rec.code, 'meet').on; } catch { aud = false; }
  log.push({ at: Date.now(), ...rec, ...(aud ? { aud: true } : {}) });
  save('aceShadow', aceTrim(log));
}
