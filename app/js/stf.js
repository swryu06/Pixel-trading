// 🧠 v228.76 1층 직원 모델 정리 (대표님 결정 · ⚙ stfPlan 'on' 기본 · 'off' = 예전 모델)
//  🗣 토론팀(강혁·동헌) · 🛡 리스크팀(태오·민호·서진): Haiku 5.5 깊게 (effort 'high' · 생각 adaptive · 16000 토큰 · 기찬·영민과 같은 깊이)
//   ⚡ v228.84 대표님: 아주 깊게(32000 토큰)가 너무 느려서(서진 한 번 40초↑) 깊게로 (한 칸만 내리려던 계획은 취소)
//     ⏱ 시간: 토론 120초 (예전 180초) · 태오·민호 75초 · 서진 90초 (예전 90·90·120초 · 결론을 내는 서진만 조금 더)
//  📰 기찬(뉴스) · 🗣 영민(커뮤니티): Haiku 5.5 깊게 (effort 'high' · 생각 adaptive · 16000 토큰)
//  🔢 하준(체결) · 민재(차트) · 헌재(파생) · 재윤(수급): 코드만 (AI 0원 · 민재는 코드 점수 TARO_CODE 를 점수판에)
//  👀 지훈(보유 감시) · 📝 다인 · 🎯 유진 · 주문·손절·잔고: 코드 그대로 (안 건드림) · 👔 승우는 aceHk 그대로
//  Haiku 5.5 엔 budget_tokens·temperature 를 안 보냄 (생각은 adaptive · 깊이는 output_config.effort) · 생각도 max_tokens 에 셈
//  ⏱ 이미 깊게라서 시간 초과·잘림이면 같은 깊이로 또 안 부름 → 바로 예전 실패 길 (리스크는 그 사람만 코드 판정 · 서진은 위원회 기각 · 토론은 예전 토론 길)
//  ↩ 자동 복귀는 기찬·영민 묶음(분석)만: 바꾼 뒤 실전 닫힌 회의 거래 20건↑ 평균이 바꾸기 전 40건 평균보다 낮고 t < −1
//     → 3일 예전 모델 (기찬·영민 = Haiku 얕게 · 민재 = AI 민재 · 헌재·재윤 = ⚙ 코드 직원 설정) → 다시 1층 모델 (그 뒤 거래만 셈)
//     토론·리스크는 예전 모델도 Haiku 깊게(예전 실제 회의 설정)라 돌아가도 바뀌는 게 없음 → 복귀 점검 안 함 (저장된 쉼 기록은 무시하고 지움)
import { load, save } from './store.js';

export const STF = Object.freeze({
  model: 'claude-haiku-5-5',
  dbt: Object.freeze({ effort: 'high', think: 'adaptive', maxTokens: 16000, timeoutMs: 120e3 }),
  risk: Object.freeze({ effort: 'high', think: 'adaptive', maxTokens: 16000, tmo: Object.freeze({ AGGR: 75e3, CONS: 75e3, NEUT: 90e3 }) }),
  ana: Object.freeze({ effort: 'high', think: 'adaptive', maxTokens: 16000 }),
  n: 20, t: -1, base: 40, offDays: 3, st: 'stfSt',
});
export const STF_GROUPS = Object.freeze(['dbt', 'risk', 'ana']);
export const STF_KO = Object.freeze({ dbt: '토론', risk: '리스크', ana: '분석' });
// ↩ 자동 복귀를 보는 묶음 (⚡ v228.84: 토론·리스크는 예전 모델도 Haiku 깊게 → 돌아가도 같음 → 뺌)
export const STF_REV = Object.freeze(['ana']);
// ⚙ 직원별 모델 칸: 이 칸들은 1층 모델이 켜져 있으면 'stf' 로 보임 (값 = 깊이 · code = AI 0원)
export const STF_AM = Object.freeze({ BULL: 'high', BEAR: 'high', AGGR: 'high', NEUT: 'high', CONS: 'high', NOVA: 'high', VIBE: 'high', TARO: 'code', DIANA: 'code', LEVI: 'code' });
export const STF_LINE = '🧠 1층 모델: 토론·리스크·기찬·영민 Haiku 깊게 · 하준·민재·헌재·재윤 코드';
export const STF_SAY = '🧠 1층 직원 모델을 바꿨어요: 토론(강혁·동헌)·리스크(태오·민호·서진)·기찬·영민 Haiku 깊게 · 하준·민재·헌재·재윤 코드 (AI 0원) · 지훈·다인·유진·주문은 그대로 · 바꾼 뒤 20건↑ 결과가 전보다 나쁘면(t < −1) 기찬·영민 묶음만 3일 예전 모델';
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 켬은 'on' 이 적혀 있을 때만 (저장된 설정은 옮기기·기본값이 늘 'on' 을 적음 · 칸이 없는 옛 설정 조각은 예전 길)
export const stfOn = cfg => cfg?.stfPlan === 'on';
export const stfState = () => { try { const s = load(STF.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const stfRest = (g, now = Date.now(), st = stfState()) => STF_REV.includes(g) && st?.[g]?.ph === 'rest' && fin(st[g].until) && now < st[g].until;
// 이 묶음이 지금 1층 모델로 도나 (⚙ 켬 · 쉬는 중 아님)
export const stfLive = (cfg, g, now = Date.now(), st = stfState()) => stfOn(cfg) && !stfRest(g, now, st);
// 이 묶음의 요청 칸 (꺼짐·쉬는 중 → null = 예전 길) · risk 는 who 별 시간 초과
export function stfOpt(cfg, g, who = '', now = Date.now(), st = stfState()) {
  if (!STF_GROUPS.includes(g) || !stfLive(cfg, g, now, st)) return null;
  const o = STF[g], base = { model: STF.model, effort: o.effort, think: o.think, maxTokens: o.maxTokens };
  if (g === 'dbt') return { ...base, timeoutMs: o.timeoutMs };
  if (g === 'risk') return { ...base, timeoutMs: o.tmo[who] || o.tmo.NEUT };
  return base;
}
// 기찬·영민: 지금 요청 칸 위에 Haiku 깊게 (max_tokens 는 원래 값보다 작게 안 함 · 생각도 셈)
export const stfAna = (cfg, maxTokens = 0, now = Date.now(), st = stfState()) => { const o = stfOpt(cfg, 'ana', '', now, st); return o ? { ...o, maxTokens: Math.max(+maxTokens || 0, o.maxTokens) } : {}; };
// 시간 초과·잘림 (부른 쪽 withTimeout 의 timeout 표시 포함)
export const stfTimeout = e => !!e?.timeout || (!e?.status && (e?.name === 'APIConnectionTimeoutError' || /timed? ?out|시간 초과/i.test(e?.message || ''))) || /응답이 잘림/.test(String(e?.message || ''));
// 🧠 한 번 묻기 (⚡ v228.84): 1층 모델 칸으로 딱 한 번 · 이미 깊게라 시간 초과·잘림이어도 또 안 부름 → 오류는 그대로 위로 (부른 쪽의 예전 실패 길)
export async function stfAsk(llm, req, opt) {
  if (!opt) return llm.ask(req);
  const r = await llm.ask({ ...req, ...opt });
  return { ...r, stf: opt.effort };
}

// ↩ 복귀 판정에 쓰는 거래: 실전 · 닫힘 · 회의 번호 있음(회의가 결정한 매수) · 유진 데스크·사냥 등 회의 밖 길은 뺌
const tOpen = t => Date.parse(t?.opened || t?.at) || 0;
const meetT = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && Number.isInteger(t.mno) && !/^(desk|hunt)/.test(String(t.via || ''));
const stats = xs => { const n = xs.length, m = n ? xs.reduce((a, b) => a + b, 0) / n : null, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : null; return { n, mean: m == null ? null : r2(m), m, v }; };
// 바꾸기 전(at 앞) 최근 40건 · 바꾼 뒤(from 뒤) 거래 · Welch t (바꾸기 전이 2건 안 되면 0 과 비교)
export function stfCompare(trades = [], at = 0, from = 0, until = Infinity) {
  const T = (trades || []).filter(meetT);
  const B = T.filter(t => tOpen(t) < at).sort((a, b) => tOpen(a) - tOpen(b)).slice(-STF.base).map(t => +t.pct);
  const A = T.filter(t => tOpen(t) >= from && tOpen(t) < until).map(t => +t.pct);
  const a = stats(A), b = stats(B);
  let t = null;
  if (a.n >= 2) {
    const se = b.n >= 2 ? Math.sqrt(a.v / a.n + b.v / b.n) : Math.sqrt(a.v / a.n);
    const d = a.m - (b.n >= 2 ? b.m : 0);
    t = se > 0 ? r2(d / se) : d < 0 ? -Infinity : d > 0 ? Infinity : 0;
  }
  return { n: a.n, mean: a.mean, base: b.mean, bn: b.n, t };
}
export const stfWorse = r => !!r && r.n >= STF.n && fin(r.mean) && r.mean < (r.bn >= 2 && fin(r.base) ? r.base : 0) && r.t != null && r.t < STF.t;
// 🔁 점검 (회의마다 · 승우 ahTick 옆): 묶음마다 나빠지면 3일 예전 모델 → { say: [...] } · 3일 지나면 다시 (그 뒤 거래만)
export function stfTick(cfg, trades, now = Date.now()) {
  if (!stfOn(cfg)) return null;
  let st = stfState(), dirty = false;
  if (!fin(st.at)) { st = { ...st, at: now }; dirty = true; } // 옮기기 없이 새로 깐 폰: 지금부터
  let T = null; const tr = () => { if (T) return T; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; } return T; };
  // ⚡ v228.84 토론·리스크 옛 쉼 기록 지움 (복귀 안 함) · cut 은 분석이 이미 그 뒤부터 셀 때만 지움 (분석이 쉰 적 없으면 cut 을 남겨 예전에 뺀 거래로 다시 판정하지 않게)
  const old = STF_GROUPS.filter(g => !STF_REV.includes(g) && st[g]);
  if (old.length) {
    const a = st.ana || {}, dropCut = !fin(st.cut) || a.ph === 'rest' || (fin(a.from) && a.from >= st.cut);
    st = Object.fromEntries(Object.entries(st).filter(([k]) => !old.includes(k) && !(k === 'cut' && dropCut))); dirty = true;
  }
  const say = [];
  for (const g of STF_REV) {
    const s = st[g] || {};
    if (stfRest(g, now, st)) continue;
    if (s.ph === 'rest') { st = { ...st, [g]: { ph: 'on', from: s.until } }; dirty = true; say.push(`🧠 ${STF_KO[g]} 묶음 3일 쉼 끝 → 다시 1층 모델 (그 뒤 거래만 셈)`); continue; }
    // 🔧 v228.76 검사: 묶음들이 같은 회의 거래를 봄 (⚡ v228.84 지금은 분석 묶음만 봄 · 여러 묶음이 다시 생겨도 같은 규칙) → 한 번에 한 묶음만 쉼 (토론 → 리스크 → 분석 순) · 나머지는 그 쉼 시작(cut) 뒤 거래로 다시 봄
    //  (예전엔 같은 거래·같은 구간이라 나빠지면 세 묶음이 한꺼번에 쉬고 한꺼번에 돌아와 묶음마다가 이름뿐이었음)
    const r = stfCompare(tr(), st.at, Math.max(st.at, fin(s.from) ? s.from : 0, fin(st.cut) ? st.cut : 0));
    if (!stfWorse(r)) continue;
    const until = now + STF.offDays * 86400e3;
    st = { ...st, cut: now, [g]: { ph: 'rest', until, offAt: now, n: r.n, mean: r.mean, base: r.base, t: r.t } }; dirty = true;
    say.push(`↩ 🧠 ${STF_KO[g]} 묶음: 1층 모델로 바꾼 뒤 회의 거래 ${r.n}건 평균 ${pc(r.mean)} < 전 ${r.bn}건 평균 ${pc(r.bn >= 2 ? r.base : 0)} (t ${r.t}) → ${STF.offDays}일 예전 모델 (${md(until)} 뒤 다시)`);
    break;
  }
  if (dirty) save(STF.st, st);
  return say.length ? { say } : null;
}

// ☁️ 서버 → 폰 (화면용 · 작은 칸)
export function stfSlim(trades = [], now = Date.now(), st = stfState()) {
  const out = {};
  for (const g of STF_REV) if (stfRest(g, now, st)) out[g] = st[g].until;
  let r = { n: 0, mean: null }; try { if (fin(st.at)) r = stfCompare(trades, st.at, st.at); } catch { /* 숫자만 */ }
  return { ...(Object.keys(out).length ? { rest: out } : {}), n: r.n, ...(fin(r.mean) ? { mean: r.mean } : {}) };
}
export const stfIn = M => {
  if (!M || typeof M !== 'object') return null;
  const rest = {}; for (const g of STF_REV) if (fin(+M.rest?.[g])) rest[g] = +M.rest[g];
  return { ...(Object.keys(rest).length ? { rest } : {}), n: Math.max(0, Math.round(+M.n || 0)), ...(fin(+M.mean) ? { mean: +M.mean } : {}) };
};
// 📋 한 줄: "🧠 1층 모델: … · 바꾼 뒤 회의 거래 n건 평균 x% · ↩ 토론 쉬는 중 ~MM/DD"
export function stfLine(cfg, trades = [], now = Date.now(), sv = null) {
  if (!stfOn(cfg)) return '🧠 1층 모델: ⚙ 끔 (예전 모델: 토론·리스크 Haiku 깊게 · 기찬·영민 얕게 · 민재 AI)';
  const s = sv ? stfIn(sv) || { n: 0 } : stfSlim(trades, now);
  const rest = STF_REV.filter(g => fin(s.rest?.[g]) && s.rest[g] > now).map(g => `↩ ${STF_KO[g]} 예전 모델로 쉬는 중 ~${md(s.rest[g])}`);
  return `${STF_LINE} · 바꾼 뒤 회의 거래 ${s.n}건${fin(s.mean) ? ` 평균 ${pc(s.mean)}` : ''}${rest.length ? ` · ${rest.join(' · ')}` : ''} · ${STF.n}건↑ 전보다 나쁘면(t < ${STF.t}) 기찬·영민 ${STF.offDays}일 예전 모델`;
}
export const stfHtml = (cfg, trades, now = Date.now(), sv = null) => { try { return `<p class="note stf">${esc(stfLine(cfg, trades, now, sv))}</p>`; } catch { return ''; } };
