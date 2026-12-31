// 🧠 v228.76 1층 직원 모델 정리 (대표님 결정 · ⚙ stfPlan 'on' 기본 · 'off' = 예전 모델)
//  🗣 토론팀(강혁·동헌) · 🛡 리스크팀(태오·민호·서진) · 📰 기찬 · 🗣 영민: Haiku 5.5 보통 (effort 'medium' · 생각 adaptive)
//   ⚡ v228.87 대표님 "깊게는 다 보통으로": 깊게(high) → 보통(medium) · 8000 토큰·시간 제한은 그대로 (상한)
//     🤝 민재·재윤·헌재 코드+Haiku 해석(mixa.js) · 📝 다인 Haiku(DP.dhEffort) · 👔 승우 · 🧪 B1 연구는 그대로 (깊게)
//   ⏱ v228.85 대표님 "모든 하이쿠 깊게 애들 시간 줄여줘": (그땐 깊이 그대로) · 최대 토큰 8000 (생각 포함) · 시간 제한 짧게
//     토론 한 쪽 40초 (형식 답이 잘려 글로 다시 물을 때 25초) · 태오·민호 30초 · 서진 40초 (+ 시간 초과·오류면 20초 한 번 더 · 딱 한 번 · 잘림은 바로 기각) · 기찬·영민 30초 (기찬 웹 검색 길 40초 · 전체 검색 60초)
//     늦거나 잘리면 그 사람만 코드 길: 토론 '(답을 읽지 못함)' → 다인 코드 계획 · 리스크 그 사람 코드 판정 (서진 두 번 다 못 하면 위원회 기각) · 기찬 지난 뉴스·0점 · 영민 중립
//     (예전 v228.84: 16000 토큰 · 토론 120초 · 75/75/90초 · 서진 다시 묻기 없음 → 최악 약 5분 → 지금 최악 약 2분 · 보통 1분 안)
//  🔢 하준(체결) · 민재(차트) · 헌재(파생) · 재윤(수급): 코드만 (AI 0원 · 민재는 코드 점수 TARO_CODE 를 점수판에)
//  👀 지훈(보유 감시) · 🎯 유진 · 주문·손절·잔고: 코드 그대로 (안 건드림) · 👔 승우는 aceHk 그대로 (acehk.js 안 건드림) · 📝 다인 Haiku 계획은 그대로 (대표님: 다인은 빼기 · DP.dhMaxTokens 10000)
//  Haiku 5.5 엔 budget_tokens·temperature 를 안 보냄 (생각은 adaptive · 깊이는 output_config.effort) · 생각도 max_tokens 에 셈
//  ⏱ 직원별 걸린 시간·시간 초과·잘림은 hklat.js (📋 "⏱ Haiku 응답 시간" 줄 · 폰 보기)
//  ↩ v228.87 자동 복귀 (대표님 "나빠지면 깊게로 자동 복귀"): 묶음마다 (토론 · 리스크 · 분석=기찬·영민)
//     보통으로 바꾼 뒤(stfSt.med) 실전 닫힌 회의 거래 20건↑ 평균이 바꾸기 전 40건 평균보다 낮고 t < −1
//     → 그 묶음만 3일 깊게 (v228.86 설정: effort high · 8000 · 같은 시간 제한) → 다시 보통 (그 뒤 거래만 셈)
//     한 번에 한 묶음만 쉼 (토론 → 리스크 → 분석 순 · 마지막에 쉰 묶음은 다음엔 맨 뒤 · 쉬는 동안 다른 묶음은 판정 안 함 · 쉼이 끝나면 모두 그 뒤 거래만 셈)
//     쉬어도 길은 그대로 (민재·헌재·재윤 코드 · 리스크 위원회 Haiku) · 깊이만 깊게
//     v228.86 이전 쉼 기록(토론·리스크·분석 · cut)은 처음 점검 때 지움 (예전 쉼은 '예전 모델'이라 뜻이 다름)
import { load, save } from './store.js';
import { hlSlim, hlIn, hlLine } from './hklat.js'; // ⏱ v228.85 Haiku 응답 시간

export const STF = Object.freeze({
  model: 'claude-haiku-5-5',
  dbt: Object.freeze({ effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, retryMs: 25e3 }), // ⏱ v228.85 한 쪽 40초 · 잘려서 글로 다시 물으면 25초
  risk: Object.freeze({ effort: 'medium', think: 'adaptive', maxTokens: 8000, tmo: Object.freeze({ AGGR: 30e3, CONS: 30e3, NEUT: 40e3 }), retryMs: 20e3 }), // ⏱ v228.85 태오·민호 30초 · 서진 40초 (+ 20초 한 번 더)
  ana: Object.freeze({ effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: 30e3, webTimeoutMs: 40e3, webFullTimeoutMs: 60e3 }), // ⏱ v228.85 기찬·영민 30초 (기찬 웹 검색 길은 검색 시간이 있어 40초 · 전체 검색(최대 6번)은 60초)
  deep: 'high', // ↩ v228.87 나빠지면 3일 이 깊이 (v228.86 깊게 · 토큰·시간 제한은 같은 값)
  n: 20, t: -1, base: 40, offDays: 3, st: 'stfSt',
});
export const EFF_KO = Object.freeze({ low: '얕게', medium: '보통', high: '깊게' });
export const STF_GROUPS = Object.freeze(['dbt', 'risk', 'ana']);
export const STF_KO = Object.freeze({ dbt: '토론', risk: '리스크', ana: '분석' });
// ↩ 자동 복귀를 보는 묶음 (⚡ v228.87 다시 셋 다: 돌아가는 곳 = v228.86 깊게)
export const STF_REV = Object.freeze(['dbt', 'risk', 'ana']);
// ⚙ 직원별 모델 칸: 이 칸들은 1층 모델이 켜져 있으면 'stf' 로 보임 (값 = 깊이 · code = AI 0원)
export const STF_AM = Object.freeze({ BULL: 'medium', BEAR: 'medium', AGGR: 'medium', NEUT: 'medium', CONS: 'medium', NOVA: 'medium', VIBE: 'medium', TARO: 'code', DIANA: 'code', LEVI: 'code' });
export const STF_LINE = '🧠 1층 모델: 토론·리스크·기찬·영민 Haiku 보통 (8000 토큰 · 30~40초) · 하준·민재·헌재·재윤 코드';
export const STF_SAY = '🧠 1층 직원 모델을 바꿨어요: 토론(강혁·동헌)·리스크(태오·민호·서진)·기찬·영민 Haiku 보통 (8000 토큰 · 30~40초 · 늦으면 그 사람만 코드) · 하준·민재·헌재·재윤 코드 (AI 0원) · 지훈·다인·유진·주문은 그대로 · 바꾼 뒤 20건↑ 결과가 전보다 나쁘면(t < −1) 그 묶음만 3일 깊게';
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 켬은 'on' 이 적혀 있을 때만 (저장된 설정은 옮기기·기본값이 늘 'on' 을 적음 · 칸이 없는 옛 설정 조각은 예전 길)
export const stfOn = cfg => cfg?.stfPlan === 'on';
export const stfState = () => { try { const s = load(STF.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const stfRest = (g, now = Date.now(), st = stfState()) => STF_REV.includes(g) && st?.[g]?.ph === 'rest' && fin(st[g].until) && now < st[g].until;
// 이 묶음이 지금 1층 모델 길로 도나 (⚙ 켬 · ⚡ v228.87 쉬는 중도 같은 길 · 깊이만 깊게)
export const stfLive = (cfg, g, now = Date.now(), st = stfState()) => stfOn(cfg) && STF_GROUPS.includes(g);
// 이 묶음의 지금 깊이 (보통 · 쉬는 중이면 깊게)
export const stfEff = (g, now = Date.now(), st = stfState()) => (stfRest(g, now, st) ? STF.deep : STF[g]?.effort);
// 이 묶음의 요청 칸 (꺼짐 → null = 예전 길) · risk 는 who 별 시간 초과 · 쉬는 중 → 깊게 (토큰·시간은 같은 값)
export function stfOpt(cfg, g, who = '', now = Date.now(), st = stfState()) {
  if (!STF_GROUPS.includes(g) || !stfLive(cfg, g, now, st)) return null;
  const o = STF[g], base = { model: STF.model, effort: stfEff(g, now, st), think: o.think, maxTokens: o.maxTokens };
  if (g === 'dbt') return { ...base, timeoutMs: o.timeoutMs, retryMs: o.retryMs };
  if (g === 'risk') return { ...base, timeoutMs: o.tmo[who] || o.tmo.NEUT, retryMs: o.retryMs };
  return { ...base, timeoutMs: o.timeoutMs }; // ⏱ v228.85 기찬·영민 30초
}
// 기찬·영민: 지금 요청 칸 위에 Haiku 보통 (쉬는 중 깊게) (max_tokens 는 원래 값보다 작게 안 함 · 생각도 셈 · ⏱ v228.85 8000 · 30초 · web: 기찬 웹 검색 길 40초 · 'full' 전체 검색 60초)
export const stfAna = (cfg, maxTokens = 0, now = Date.now(), st = stfState(), web = false) => { const o = stfOpt(cfg, 'ana', '', now, st); return o ? { ...o, maxTokens: Math.max(+maxTokens || 0, o.maxTokens), ...(web ? { timeoutMs: web === 'full' ? STF.ana.webFullTimeoutMs : STF.ana.webTimeoutMs } : {}) } : {}; };
// 시간 초과·잘림 (부른 쪽 withTimeout 의 timeout 표시 포함)
export const stfTimeout = e => !!e?.timeout || (!e?.status && (e?.name === 'APIConnectionTimeoutError' || /timed? ?out|시간 초과/i.test(e?.message || ''))) || /응답이 잘림/.test(String(e?.message || ''));
// 🧠 한 번 묻기 (⚡ v228.84): 1층 모델 칸으로 딱 한 번 · 시간 초과·잘림이어도 또 안 부름 → 오류는 그대로 위로 (부른 쪽의 코드 길)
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
// ⚡ v228.87 보통으로 바꾼 때 (복귀 판정의 기준 · 없으면 v228.76 처음 바꾼 때)
const medAt = st => (fin(st?.med) ? st.med : st?.at);
// 🔁 점검 (회의마다 · 승우 ahTick 옆): 묶음마다 나빠지면 3일 깊게 → { say: [...] } · 3일 지나면 다시 보통 (그 뒤 거래만)
export function stfTick(cfg, trades, now = Date.now()) {
  if (!stfOn(cfg)) return null;
  let st = stfState(), dirty = false;
  if (!fin(st.at)) { st = { ...st, at: now }; dirty = true; } // 옮기기 없이 새로 깐 폰: 지금부터
  // ⚡ v228.87 보통으로 바꾼 때를 한 번 적음 · 예전 쉼 기록(토론·리스크·분석)과 cut 은 지움 (예전 쉼 = 예전 모델 · 지금 쉼 = 깊게 · 뜻이 다름 → 그 뒤 거래로 새로 셈)
  if (!fin(st.med)) { st = { at: st.at, med: now }; dirty = true; }
  let T = null; const tr = () => { if (T) return T; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; } return T; };
  const say = [];
  // 쉼이 끝난 묶음 → 다시 보통 · 모든 묶음은 그 뒤 거래만 셈 (cut)
  for (const g of STF_REV) {
    const s = st[g];
    if (s?.ph !== 'rest' || stfRest(g, now, st)) continue;
    const end = fin(s.until) ? Math.min(s.until, now) : now;
    st = { ...st, cut: Math.max(fin(st.cut) ? st.cut : 0, end), [g]: { ph: 'on', from: end } }; dirty = true;
    say.push(`🧠 ${STF_KO[g]} 묶음 3일 깊게 끝 → 다시 보통 (그 뒤 거래만 셈)`);
  }
  // 한 번에 한 묶음만 쉼 (토론 → 리스크 → 분석 순): 어느 묶음이 깊게로 쉬는 동안엔 다른 묶음을 판정하지 않음 (그 거래엔 쉬는 묶음의 깊게가 섞여 있음)
  //  마지막에 쉰 묶음(last)은 다음 판정에서 맨 뒤로 (계속 나쁠 때 토론만 되풀이해 쉬고 리스크·분석은 한 번도 못 보는 일 없게)
  if (!STF_REV.some(g => stfRest(g, now, st))) {
    const k = STF_REV.indexOf(st.last), order = k < 0 ? STF_REV : [...STF_REV.slice(k + 1), ...STF_REV.slice(0, k + 1)];
    for (const g of order) {
      const s = st[g] || {}, m = medAt(st);
      const r = stfCompare(tr(), m, Math.max(m, fin(s.from) ? s.from : 0, fin(st.cut) ? st.cut : 0));
      if (!stfWorse(r)) continue;
      const until = now + STF.offDays * 86400e3;
      st = { ...st, cut: now, last: g, [g]: { ph: 'rest', until, offAt: now, n: r.n, mean: r.mean, base: r.base, t: r.t } }; dirty = true;
      say.push(`↩ 🧠 ${STF_KO[g]} 묶음: 보통으로 바꾼 뒤 회의 거래 ${r.n}건 평균 ${pc(r.mean)} < 전 ${r.bn}건 평균 ${pc(r.bn >= 2 ? r.base : 0)} (t ${r.t}) → ${STF.offDays}일 깊게 (${md(until)} 뒤 다시 보통)`);
      break;
    }
  }
  if (dirty) save(STF.st, st);
  return say.length ? { say } : null;
}

// ☁️ 서버 → 폰 (화면용 · 작은 칸)
export function stfSlim(trades = [], now = Date.now(), st = stfState()) {
  const out = {};
  for (const g of STF_REV) if (stfRest(g, now, st)) out[g] = st[g].until;
  let r = { n: 0, mean: null }; try { const m = medAt(st); if (fin(m)) r = stfCompare(trades, m, m); } catch { /* 숫자만 */ } // ⚡ v228.87 보통으로 바꾼 뒤
  const hl = hlSlim(now); // ⏱ v228.85 Haiku 응답 시간 (직원 7명 × 숫자 6개)
  return { ...(Object.keys(out).length ? { rest: out } : {}), n: r.n, ...(fin(r.mean) ? { mean: r.mean } : {}), ...(hl ? { hl } : {}) };
}
export const stfIn = M => {
  if (!M || typeof M !== 'object') return null;
  const rest = {}; for (const g of STF_REV) if (fin(+M.rest?.[g])) rest[g] = +M.rest[g];
  const hl = hlIn(M.hl);
  return { ...(Object.keys(rest).length ? { rest } : {}), n: Math.max(0, Math.round(+M.n || 0)), ...(fin(+M.mean) ? { mean: +M.mean } : {}), ...(hl ? { hl } : {}) };
};
// 📋 한 줄: "🧠 1층 모델: … · 보통으로 바꾼 뒤 회의 거래 n건 평균 x% · ↩ 토론 깊게로 쉬는 중 ~MM/DD"
export function stfLine(cfg, trades = [], now = Date.now(), sv = null) {
  if (!stfOn(cfg)) return '🧠 1층 모델: ⚙ 끔 (예전 모델: 토론·리스크 Haiku 보통 · 기찬·영민 얕게 · 민재 AI)';
  const s = sv ? stfIn(sv) || { n: 0 } : stfSlim(trades, now);
  const rest = STF_REV.filter(g => fin(s.rest?.[g]) && s.rest[g] > now).map(g => `↩ ${STF_KO[g]} 깊게로 쉬는 중 ~${md(s.rest[g])}`);
  return `${STF_LINE} · 보통으로 바꾼 뒤 회의 거래 ${s.n}건${fin(s.mean) ? ` 평균 ${pc(s.mean)}` : ''}${rest.length ? ` · ${rest.join(' · ')}` : ''} · ${STF.n}건↑ 전보다 나쁘면(t < ${STF.t}) 그 묶음만 ${STF.offDays}일 깊게`;
}
export const stfHtml = (cfg, trades, now = Date.now(), sv = null) => { try { return `<p class="note stf">${esc(stfLine(cfg, trades, now, sv))}</p>` + hlHtml(now, sv); } catch { return ''; } };
// ⏱ v228.85 📋 "⏱ Haiku 응답 시간" 줄 (폰 보기: 서버 값 sv.hl)
export const hlHtml = (now = Date.now(), sv = null) => { try { return `<p class="note stf hl">${esc(hlLine(now, sv ? sv.hl || {} : null))}</p>`; } catch { return ''; } };
