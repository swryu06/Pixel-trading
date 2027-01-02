// 👥 v228.89 ⚙ "지금 실제 방식" 표 + 지금 매수 회의에 안 쓰는 모델 칸 회색
//  표를 손으로 적지 않음: 회의가 실제로 보는 설정(cfg)·상태(쉼·실전·연습)를 같은 함수로 읽어 줄을 만듦 → 나중에 바뀌어도 그대로 맞음
//   🧠 1층 모델(stf.js stfOn·stfEff·쉼) · 🤝 코드+Haiku 해석(mixa.js) · 👔 승우(acehk.js) · 📝 다인 계획(dainhk.js · dainplan DP) · 🔢 코드 직원(codeCrew)
//   🛡 리스크 위원회 = agents.js hkOn (zenOff · riskHaiku · 1층 모델) · 🗣 토론은 늘 Haiku (agents.js numDebateReq · 토론 라운드: 1층 칸 아니면 DP)
//   🧑‍💼 수빈 보고·연구 · 📡 지훈 매도 회의는 정해진 모델 (chief.js · research.js · agents.js SELL_MODEL)
//  ☁️ 서버 보기 폰: 상태는 서버 값 (engine.st.sf · mx · ah · dh) · 설정은 서버 설정
import { DEFAULT_SETTINGS, load } from './store.js';
import { PROMO_KEY } from './taropromo.js';
import { isScalp } from './sim.js';
import { STF, EFF_KO, stfOn, stfState, STF_REV } from './stf.js';
import { mtOn } from './mixcode.js'; // 💸 v228.213
import { MXA, MX_WHO, mxMode, mxState, mxPhase } from './mixa.js';
import { AH, AH_NAME, ahMode, ahState, ahRest } from './acehk.js';
import { DP } from './dainplan.js';
import { dhMode, dhState, dhPhase } from './dainhk.js';
import { REVIEW_MODEL } from './review.js';
import { CHIEF_MODEL } from './chief.js';
import { SELL_MODEL } from './agents.js';
import { nameOf } from './names.js';
import { moOn } from './meetline.js';
import { LM_WHO, LM_AB, LM_STEPS, lmMode, lmState } from './learnmore.js'; // 📐 v228.96 재윤·헌재·하준 학습 공식 (실전인가)
import { sgMode, sgState, sgPhase } from './strongslot.js'; // 💪 v228.93 강한 코인 AI 자리 · 유진 완화 (지금 실전인가)

export const CREW_KEYS = Object.freeze(['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'BULL', 'BEAR', 'INSP', 'WATCH', 'TAPE', 'AGGR', 'NEUT', 'CONS', 'ACE', 'CHIEF', 'DESK', 'BGRD']);
// 🧹 v228.284 새 회의(moOn)에서 할 일이 없어진 직원: 헌재(자료는 영민) → 사무실·직원 카드에서만 뺌 (예전 회의로 돌리면 다시 나옴 · 기록·계산은 그대로)
export const MO_GONE = Object.freeze(['LEVI', 'INSP'] /* ⚖ v228.288 서진은 회의로 돌아옴 · 📝 v228.294 다인 몫(스캘핑 계획)은 도윤이 */);
export const goneOf = cfg => { try { return moOn(cfg) ? MO_GONE : []; } catch { return []; } };
const fin = Number.isFinite;
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SHORT = { TARO: 'T', DIANA: 'D', LEVI: 'L' };
// 모델 이름 → 화면 이름 (예: Haiku 5.5)
export function modelKo(id) {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(String(id || ''));
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : String(id || '기본 모델');
}
const amOf = (cfg, k) => cfg?.agentModels?.[k] && !['hk', 'stf'].includes(cfg.agentModels[k]) ? cfg.agentModels[k] : DEFAULT_SETTINGS.agentModels[k] || cfg?.model || DEFAULT_SETTINGS.model;

// 지금 상태 (sv: ☁️ 서버 보기 폰이 받은 값 { sf, mx, ah, dh } · 없으면 이 기기 저장값)
export function crewState(sv = null, now = Date.now()) {
  const rest = {}, mx = {}, out = { now, rest, mx, ah: null, dh: null, tp: false, sg: { pick: 'shadow', desk: 'shadow' }, lm: {} };
  if (sv) {
    for (const g of STF_REV) if (fin(+sv.sf?.rest?.[g]) && +sv.sf.rest[g] > now) rest[g] = +sv.sf.rest[g];
    for (const w of MX_WHO) { const x = sv.mx?.s?.[SHORT[w]]; if (x) mx[w] = { p: x.p === 'rest' && fin(+x.u) && +x.u <= now ? 'shadow' : x.p, u: x.u }; }
    if (sv.ah) out.ah = { rest: sv.ah.ph === 'rest' && fin(+sv.ah.until) && +sv.ah.until > now, until: sv.ah.until }; // acehk ahRest 와 같음 (끝 시각이 있어야 쉼)
    out.sg = { pick: sv.sk?.B?.ph || 'shadow', desk: sv.sk?.D?.ph || 'shadow' }; // 💪 v228.93 (서버 값 st.sk)
    for (const w of LM_WHO) { const a = sv.lm?.[LM_AB[w]]; if (Array.isArray(a)) out.lm[w] = LM_STEPS[+a[0]] || 'wait'; } // 📐 v228.96 (서버 값 st.lm)
    out.tp = sv.tp === 1; // 📈 민재 코드 승격 (서버 값 · 예전 서버면 없음 → 아님)
    if (sv.dh) out.dh = { p: sv.dh.p === 'rest' && fin(+sv.dh.u) && +sv.dh.u <= now ? 'shadow' : sv.dh.p, u: sv.dh.u };
    return out;
  }
  try { const st = stfState(); for (const g of STF_REV) if (st?.[g]?.ph === 'rest' && fin(st[g].until) && now < st[g].until) rest[g] = st[g].until; } catch { /* 없음 */ }
  try { const st = mxState(); for (const w of MX_WHO) mx[w] = { p: mxPhase(w, now, st), u: st?.[w]?.until }; } catch { /* 없음 */ }
  try { const st = ahState(); out.ah = { rest: ahRest(now, st), until: st.until }; } catch { /* 없음 */ }
  try { const st = dhState(); out.dh = { p: dhPhase(st, now), u: st.until }; } catch { /* 없음 */ }
  try { out.tp = load(PROMO_KEY, null)?.on === true; } catch { /* 없음 */ }
  try { out.sg = { pick: sgPhase(now, sgState('pick')), desk: sgPhase(now, sgState('desk')) }; } catch { /* 없음 */ }
  try { const st = lmState(); for (const w of LM_WHO) if (st[w]?.step) out.lm[w] = st[w].step; } catch { /* 없음 */ }
  return out;
}

// 🧠 1층 묶음 깊이 (쉬는 중이면 깊게 + "↩ 깊게로 쉬는 중")
const stfHow = (g, S) => (S.rest[g] ? `Haiku ${EFF_KO[STF.deep]} (↩ ${EFF_KO[STF.deep]}로 쉬는 중 ~${md(S.rest[g])})` : `Haiku ${EFF_KO[STF[g].effort]}`);
// 🤝 해석 상태 (민재·재윤·헌재 · 코드 점수를 쓰는 때만)
function mxHow(cfg, who, S) {
  const m = mxMode(cfg); if (m === 'off' || mtOn(cfg)) return '코드'; // 💸 v228.213 해석도 코드
  const x = S.mx[who] || { p: 'shadow' };
  if (x.p === 'rest') return `코드 (해석 쉼${fin(+x.u) ? ` ~${md(+x.u)}` : ''})`;
  if (x.p === 'live' && m === 'auto') return `코드+Haiku ${EFF_KO[MXA.effort]} 해석`;
  return '코드 (Haiku 해석은 연습만)';
}
// 리스크 팀 길 (agents.js runResearch hkOn 과 같은 판정)
export const riskPath = cfg => (cfg?.riskTeam === false ? 'off' : cfg?.zenOff === true && (cfg?.riskHaiku !== false || stfOn(cfg)) ? 'hk' : cfg?.codeCrew !== false ? 'code' : 'ai');

// 직원 줄: [{ k, name, how, where, buy }] (buy: 매수 회의에서 하는 일인가)
export function crewRows(cfg = {}, S = crewState(null)) {
  const stf = stfOn(cfg), cc = cfg.codeCrew !== false, ccA = cc || stf, rp = riskPath(cfg);
  const taroCode = !!S.tp && cfg.taroPromote !== false && isScalp(cfg); // 📈 민재 코드 승격 (taropromo taroPromoNow use 와 같은 판정)
  const ana = k => (stf ? stfHow('ana', S) : `${modelKo(amOf(cfg, k))} (AI)`);
  const dbt = stf ? stfHow('dbt', S) : `Haiku ${EFF_KO[DP.effort]}`;
  const risk = rp === 'off' ? '안 부름 (리스크 팀 끔)' : rp === 'hk' ? `${stf ? stfHow('risk', S) : `Haiku ${EFF_KO[DP.effort]}`} (늦으면 코드)` : rp === 'code' ? '코드' : `${modelKo(amOf(cfg, 'AGGR'))} (옛 AI 길)`;
  const riskOf = k => (rp === 'ai' ? `${modelKo(amOf(cfg, k))} (옛 AI 길)` : risk);
  const dm = dhMode(cfg), dh = S.dh || { p: 'shadow' };
  const insp = dm === 'ai' ? `${modelKo(amOf(cfg, 'ZEN'))} 계획 (AI)` : dm === 'on' || (dm === 'shadow' && dh.p === 'promoted') ? `Haiku ${EFF_KO[DP.dhEffort]} 계획 · 감사는 코드` : dm === 'shadow' && dh.p === 'rest' ? `코드 (Haiku 계획 쉼${fin(+dh.u) ? ` ~${md(+dh.u)}` : ''})` : dm === 'shadow' ? '코드 (Haiku 계획은 그림자)' : '코드';
  const ahOn = ahMode(cfg) === 'on', ahR = !!S.ah?.rest;
  const ace = ahOn && !ahR ? cfg.aceOnly === 'hk' ? (cfg.aceFast === 'on' ? 'Haiku 빠르게 (5줄)' : 'Haiku 중간') : `${AH_NAME.x} · ${AH_NAME.s} (점수 ${AH.lo} 기준)` : `${modelKo(amOf(cfg, 'ACE'))} 점수별 깊이${ahOn && ahR ? ` (↩ 쉬는 중${fin(+S.ah?.until) ? ` ~${md(+S.ah.until)}` : ''})` : ''}`;
  const chief = [cfg.chiefReport !== false ? `보고 ${modelKo(CHIEF_MODEL)}` : '', cfg.research !== 'off' ? `연구 ${modelKo(REVIEW_MODEL)}` : ''].filter(Boolean).join(' · ') || '꺼짐';
  // 💪 v228.93 strongPick · deskStrong (strongslot sgLive 와 같은 판정: on 늘 · off 안 씀 · auto 는 증명된 실전일 때만)
  const sgOn = w => { const m = sgMode(cfg, w); return m === 'on' || (m === 'auto' && S.sg?.[w] === 'live'); };
  const sgNote = w => (sgMode(cfg, w) === 'off' ? '' : sgOn(w) ? ' · 💪 강한 코인' : ' · 💪 강한 코인 (연습만)');
  // 📐 v228.96 학습 공식 (learnmore lmUse 와 같은 판정: on·kept 일 때만 점수에 씀 · 고정 뒤 확인 중이면 연습 · 그 밖엔 기본 규칙이라 안 적음)
  const lmNote = w => { if (lmMode(cfg) === 'off') return ''; const p = S.lm?.[w]; return p === 'on' || p === 'kept' ? ' · 📐 학습 공식' : p === 'cand' ? ' · 📐 학습 공식 (연습만)' : ''; };
  const desk = cfg.deskMode === 'off' ? '꺼짐' : `${cfg.deskMode === 'shadow' ? '코드 (그림자만)' : '코드'}${sgNote('desk')}`;
  const R = {
    SIM: [`코드 (시뮬)${sgNote('pick')}`, '매수 회의 (후보)'],
    NOVA: [ana('NOVA'), '매수 회의'],
    TARO: [stf || taroCode ? mxHow(cfg, 'TARO', S) : `${modelKo(amOf(cfg, 'TARO'))} (AI)`, '매수 회의'],
    DIANA: [ccA ? mxHow(cfg, 'DIANA', S) + lmNote('DIANA') : `${modelKo(amOf(cfg, 'DIANA'))} (AI)`, '매수 회의'],
    VIBE: [ana('VIBE'), '매수 회의'],
    LEVI: [ccA ? mxHow(cfg, 'LEVI', S) + lmNote('LEVI') : `${modelKo(amOf(cfg, 'LEVI'))} (AI)`, '매수 회의'],
    BULL: [dbt, '매수 회의 (토론)'],
    BEAR: [dbt, '매수 회의 (토론)'],
    INSP: [cfg.inspectPanel === 'off' ? insp.replace(' · 감사는 코드', '') : insp, cfg.inspectPanel === 'off' ? '매수 회의 (계획만 · 감사 꺼짐)' : '매수 회의 (계획·감사)'], // 🔍 v228.103 ⚙ 다인 감사 끔(기본)이면 계획만
    WATCH: [`코드 감시${cfg.sellMeet !== false ? ` · 매도 회의 ${modelKo(SELL_MODEL)}` : ''}`, '다른 일 (보유·매도)'],
    TAPE: [`코드${lmNote('TAPE')}`, `매수 회의 (체결)${cfg.huntMode === 'shadow' ? ' · 급등 사냥 (기록만)' : cfg.huntMode !== 'off' ? ' · 급등 사냥' : ''}`],
    AGGR: [riskOf('AGGR'), '매수 회의 (리스크)'],
    NEUT: [riskOf('NEUT'), '매수 회의 (리스크)'],
    CONS: [riskOf('CONS'), '매수 회의 (리스크)'],
    ACE: [ace, '매수 회의 (결재)'],
    CHIEF: [chief, '다른 일 (보고·연구)'],
    DESK: [desk, '다른 일 (전담 데스크)'],
    BGRD: ['코드 (0원)', moOn(cfg) ? '매수 회의 (스캘핑 계획·안전검사) · 매도 회의' : '쉼 (새 회의 꺼짐)'],
  };
  if (cfg.meetCode === 'on' && isScalp(cfg)) { // 🧮 v228.237 회의 직원 코드 전환
    for (const k of ['TARO', 'DIANA', 'LEVI', 'BULL', 'BEAR', 'INSP', 'AGGR', 'NEUT']) R[k][0] = '코드 (0원)';
    R.NOVA[0] += ' · 최종 후보만'; R.VIBE[0] += ' · 6시간에 한 번';
  }
  if (moOn(cfg)) { // 🪑 v228.279 새 회의: 모두 코드 · 기찬만 애매한 기사에 AI
    for (const k of ['TARO', 'DIANA', 'VIBE', 'BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS', 'ACE']) R[k][0] = '코드 (0원)'; R.NOVA[0] = cfg.gichanAi === 'on' ? '코드 + 애매한 기사만 AI' : '코드 (0원)';
    R.LEVI = ['코드 (0원)', '다른 일 (선물 자료는 영민이 씀)']; R.INSP[1] = '다른 일 (새 회의 검사는 블리츠가드)'; R.AGGR[1] = R.NEUT[1] = R.CONS[1] = '매수 회의 (스윙 검사·감사)'; R.WATCH[0] = '코드 감시 · 매도 회의도 코드';
  }
  return CREW_KEYS.map(k => ({ k, name: nameOf(k), how: R[k][0], where: R[k][1], buy: /^매수 회의/.test(R[k][1]) }));
}

// 모델 칸이 지금 매수 회의 길에 쓰이나 (안 쓰이면 { why, other }) · 칸 값 'stf'·'hk' 는 1층 모델·승우 Haiku 켬/끔 칸이라 늘 씀
//  model: 기본 AI 모델 — agentModels 에 없는 직원 (다인 대기 가격 AI = 코드 직원 끔) · 🔌 AI 연결 확인
export function selUse(cfg = {}, vals = {}) {
  const out = {}, stf = stfOn(cfg), cc = cfg.codeCrew !== false, rp = riskPath(cfg);
  const off = (n, other) => { out[n] = { why: '지금 매수 회의엔 안 씀', other }; };
  const v = n => vals[n];
  if (cc) off('model', '옛 길·점검 일에만');
  if (dhMode(cfg) !== 'ai') off('am-ZEN', '다인 AI 계획 켤 때만');
  for (const k of ['BULL', 'BEAR']) if (v('am-' + k) !== 'stf') off('am-' + k, '토론은 늘 Haiku · 어디에도 안 씀');
  for (const k of ['DIANA', 'LEVI']) if (v('am-' + k) !== 'stf' && (stf || cc)) off('am-' + k, '코드 직원 끌 때만');
  for (const k of ['AGGR', 'NEUT', 'CONS']) if (v('am-' + k) !== 'stf' && rp !== 'ai') off('am-' + k, rp === 'off' ? '리스크 팀 켤 때만' : '옛 길에만');
  if (dhMode(cfg) === 'ai') off('dainHk', '다인 AI 계획 끌 때만');
  return out;
}

// 표 HTML (⚙ 👥 직원·AI 묶음 맨 위)
export function crewHtml(cfg, S) {
  let rows = []; try { rows = crewRows(cfg, S); } catch { return ''; }
  return `<div class="crewnow"><b>👥 지금 실제 방식</b><table><thead><tr><th>직원</th><th>지금 방식</th><th>어디서</th></tr></thead><tbody>${rows.map(r => `<tr data-k="${esc(r.k)}"><td>${esc(r.name)}</td><td>${esc(r.how)}</td><td>${esc(r.where)}</td></tr>`).join('')}</tbody></table><p class="note">설정과 지금 상태(쉼·실전·연습)로 계산 · 회색 칸은 지금 매수 회의에 안 쓰여요</p></div>`;
}

// ☁️ 서버 → 폰: 다인 계획 상태 아주 작게 (그림자면 null · 🔧 v228.92 빈 칸으로 보내야 폰이 옛 값을 지움)
export const dhSlim = (now = Date.now(), st = dhState()) => { const p = dhPhase(st, now); return p === 'shadow' ? null : { p, ...(p === 'rest' && fin(st?.until) ? { u: st.until } : {}) }; };
// ☁️ 서버 → 폰: 민재 코드 승격 (승격이면 1 · 아니면 0)
export const tpSlim = () => (load(PROMO_KEY, null)?.on === true ? 1 : 0); // 🔧 v228.92 아니면 0 (빈 칸이면 폰이 옛 1 을 계속 들고 있음)
export const dhIn = M => (M && typeof M === 'object' && ['promoted', 'rest'].includes(M.p) ? { p: M.p, ...(M.u != null && fin(+M.u) ? { u: +M.u } : {}) } : null);
